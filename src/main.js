import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CONFIG } from './core/config.js';
import { createEventBus } from './core/events.js';
import {
  createGameState,
  resetMatchState,
  syncModeTarget,
  getComboMultiplier,
  isClutchSituation,
} from './core/state.js';
import { createStadium } from './world/stadium.js';
import { createStumpsPair } from './entities/stumps.js';
import { createCharacters } from './entities/characters.js';
import { createBallSystem } from './gameplay/physics.js';
import { createBowlingController } from './gameplay/bowling.js';
import { createBattingController } from './gameplay/batting.js';
import { createFieldingController } from './gameplay/fielding.js';
import { createCameraController } from './fx/camera.js';
import { createParticleSystem } from './fx/particles.js';
import { createAudioEngine } from './fx/audio.js';
import { createHUD } from './ui/hud.js';
import { createHawkEye } from './ui/hawkeye.js';
import {
  loadCareerStats,
  recordMatchStats,
  loadCareerShots,
  saveCareerShots,
  loadLeaderboard,
  recordLeaderboardEntry,
} from './core/storage.js';

const { STATES, TIMING } = CONFIG;

const COMMENTARY = {
  six: [
    'INTO THE SECOND TIER — WHAT A STRIKE!',
    'THAT ONE HAS LANDED IN THE NEXT POSTCODE!',
    'CLEAN AS A WHISTLE — MAXIMUM SIX!',
    'ABSOLUTE ROCKET OFF THE MIDDLE OF THE BAT!',
    'STAND AND DELIVER — CROWD GOES WILD!',
  ],
  sixStreak: [
    'BACK-TO-BACK MAXIMUMS — BOWLER UNDER SIEGE!',
    'HE IS SEEING IT LIKE A BEACH BALL!',
    'CARNAGE AT THE STADIUM — UNSTOPPABLE!',
  ],
  bullseye: [
    'THREADED THE 2X POWER ZONE — PURE SURGICAL POWER!',
    'BULLSEYE DEMOLISHED — DOUBLE POINTS!',
    'PINPOINT PRECISION RIGHT INTO THE GOLD ARC!',
  ],
  four: [
    'CRACKING COVER DRIVE — RACING TO THE ROPE!',
    'PIERCED THE GAP LIKE A LASER!',
    'PURE TIMING — NO FIELDER HAD A CHANCE!',
    'ONE BOUNCE AND OVER THE CUSHION!',
  ],
  bowled: [
    'TIMBER! MIDDLE STUMP CARTWHEELING!',
    'CLEANED HIM UP — ZING BAILS LIT!',
    'ABSOLUTE JAFFA — THROUGH THE GATE!',
  ],
  caught: [
    'SCREAMER IN THE OUTFIELD — WHAT A GRAB!',
    'STRAIGHT DOWN HIS THROAT — HEARTBREAK!',
    'SAFE PAIR OF HANDS — BIG WICKET!',
  ],
};

function pickLine(list) {
  return list[(Math.random() * list.length) | 0] || '';
}

function init() {
  const canvas = document.getElementById('game-canvas');
  const hudRoot = document.getElementById('hud-root');

  // --- Renderer ---
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  // --- Scene, IBL Environment & Camera ---
  const scene = new THREE.Scene();

  // Image-Based Lighting (IBL) for realistic metallic grilles, clearcoat ball, & willow sheen
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.28;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(
    48,
    Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight),
    0.2,
    420
  );

  // --- Post-Processing Pipeline (dynamic golden-hour & fireworks bloom) ---
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const BASE_BLOOM = 0.22;
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, window.innerWidth), Math.max(1, window.innerHeight)),
    BASE_BLOOM,
    0.54,
    0.88
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // --- Core Bus & State ---
  const bus = createEventBus();
  const state = createGameState('two', 'chill');

  // --- Subsystems ---
  const stadium = createStadium(scene, CONFIG);
  const stumps = createStumpsPair(scene, CONFIG);
  const characters = createCharacters(scene, CONFIG);
  const ballSystem = createBallSystem(scene, CONFIG);
  const bowling = createBowlingController(scene, CONFIG, ballSystem);
  const batting = createBattingController(scene, CONFIG);
  const fielding = createFieldingController(CONFIG, characters.fielders, characters.keeper);
  const cameraCtrl = createCameraController(camera, CONFIG);
  const particles = createParticleSystem(scene, CONFIG);
  const audio = createAudioEngine();
  const hud = createHUD(hudRoot, bus, CONFIG);
  const hawkeye = createHawkEye(hudRoot);
  const initialCareerStats = loadCareerStats();
  hud.setCareerProfile(initialCareerStats);
  const initialCareerShots = loadCareerShots();
  hawkeye.setCareerShots(initialCareerShots);

  cameraCtrl.setMode(state.cameraMode);
  stadium.updateScoreboard(state);
  hud.render(state, { delivery: null });

  // --- Runtime Loop State ---
  let elapsed = 0;
  let lastFrameTime = performance.now();
  let phaseTimer = 0;
  let hitStopTimer = 0;
  let slowMoTimer = 0;
  let slowMoTarget = 1.0;
  let timeScale = 1.0;
  let bloomPulse = 0;
  const TIME_MODES = ['golden', 'day', 'night'];
  let timeModeIdx = 0;
  let runupProgress = 0;
  let swingActive = false;
  let swingTimer = 0;
  const SWING_DURATION = 0.40;
  let swungThisBall = false;
  let ballFlightTimer = 0;
  let currentDelivery = null;
  let umpireSignal = 'idle';
  let trailColor = CONFIG.COLORS.trailDefault;
  let trailComet = false;
  let lastShotDistance = 0;
  let lastShotSpeedKph = 0;
  let lastSwingProgress = null;
  let lastSwingQuality = null;
  let pendingClearOver = false;
  let stepDustTimer = 0;
  let shotLog = [];
  let aimHistory = [];
  let activeRivals = [];
  let passedRivalNames = new Set();

  // Scratch vectors (zero per-frame alloc)
  const prevBallPos = new THREE.Vector3();
  const tmpVec = new THREE.Vector3();

  // Input state
  const keys = {
    left: false,
    right: false,
  };
  const AIM_SPEED = 1.85; // rad/s
  let pointerMovedRecently = false;
  let pointerAimTarget = 0;

  function setPhase(nextPhase) {
    state.phase = nextPhase;
    phaseTimer = 0;
  }

  function clearBallVisuals() {
    ballSystem.reset();
    particles.clearTrail();
  }

  function getAimArrowVisible() {
    return (
      state.phase === STATES.READY ||
      state.phase === STATES.RUNUP ||
      state.phase === STATES.BALL_FLIGHT
    );
  }

  function computeTimingProgress() {
    const win = batting.getTimingWindow(state);
    if (state.phase === STATES.RUNUP) {
      return THREE.MathUtils.clamp(runupProgress * win.releaseProgress, 0, win.releaseProgress);
    }
    if (state.phase === STATES.BALL_FLIGHT) {
      return batting.getTimingProgress(ballSystem.state, currentDelivery);
    }
    return 0;
  }

  function getNextRivalToPass() {
    if (!activeRivals.length) return null;
    // Rivals sorted high -> low; pick the lowest-scoring rival still ahead of player's arcadeScore
    for (let i = activeRivals.length - 1; i >= 0; i--) {
      const r = activeRivals[i];
      if (!r.isPlayer && r.points > state.arcadeScore) {
        return r;
      }
    }
    return null;
  }

  function checkRivalOvertakes() {
    for (let i = activeRivals.length - 1; i >= 0; i--) {
      const r = activeRivals[i];
      if (!r.isPlayer && state.arcadeScore >= r.points && !passedRivalNames.has(r.name)) {
        passedRivalNames.add(r.name);
        hud.showPopup(`🏆 PASSED ${r.name}!`, 'emerald');
        audio.playOverChime();
      }
    }
  }

  function rollNextBonusZone() {
    const prev = state.bonusZone?.centerAngle ?? 0;
    const minC = CONFIG.BONUS_ZONE.minCenterRad;
    const maxC = CONFIG.BONUS_ZONE.maxCenterRad;
    let next = prev;
    for (let tries = 0; tries < 6; tries++) {
      const cand = minC + Math.random() * (maxC - minC);
      if (Math.abs(cand - prev) >= 0.42) {
        next = cand;
        break;
      }
    }
    const R = CONFIG.FIELD.boundaryRadius;
    const wallX = Math.sin(next) * R;
    const wallZ = -Math.cos(next) * R;
    const aimCenter = Math.atan2(wallX, -(wallZ - CONFIG.PITCH.idealHitZ));
    state.bonusZone = {
      active: true,
      centerAngle: next,
      aimCenter,
      halfWidth: CONFIG.BONUS_ZONE.halfWidthRad,
    };
    stadium.setBonusZone(next, true);
  }

  function buildHudExtra() {
    const win = batting.getTimingWindow(state);
    const isReady = state.phase === STATES.READY;
    return {
      delivery: currentDelivery,
      nextRival: getNextRivalToPass(),
      timingProgress: computeTimingProgress(),
      timingWindow: win,
      timingOptions: {
        sweetSpot: win.sweetSpotProgress,
        sweetHalfWidth: win.perfectHalfProgress,
        goodHalfWidth: win.goodHalfProgress,
        lastSwingProgress,
        lastSwingQuality,
      },
      readyRemaining: isReady ? Math.max(0, TIMING.readyDelay - phaseTimer) : 0,
      readyProgress: isReady ? THREE.MathUtils.clamp(phaseTimer / TIMING.readyDelay, 0, 1) : 0,
    };
  }

  function prepareNextDelivery() {
    if (pendingClearOver) {
      state.currentOverHistory = [];
      pendingClearOver = false;
    }
    stumps.reset();
    fielding.reset();
    cameraCtrl.setReplayMode(null);
    if (aimHistory.length >= 2) {
      const avgAimAngle = aimHistory.reduce((sum, a) => sum + a, 0) / aimHistory.length;
      fielding.shiftFieldForTendency(avgAimAngle);
    }
    clearBallVisuals();
    swungThisBall = false;
    swingActive = false;
    swingTimer = 0;
    runupProgress = 0;
    ballFlightTimer = 0;
    stepDustTimer = 0;
    umpireSignal = 'idle';
    state.timingResult = null;
    trailColor = CONFIG.COLORS.trailDefault;
    trailComet = false;

    state.isClutch = isClutchSituation(state);
    rollNextBonusZone();

    currentDelivery = bowling.planDelivery(state);
    state.lastDelivery = currentDelivery;
    setPhase(STATES.READY);
    stadium.updateScoreboard(state);
    hud.render(state, buildHudExtra());
  }

  function startMatch() {
    audio.unlock();
    audio.playClick();
    resetMatchState(state, state.mode, state.difficulty);
    lastSwingProgress = null;
    lastSwingQuality = null;
    pendingClearOver = false;
    shotLog = [];
    aimHistory = [];
    activeRivals = loadLeaderboard(state.mode);
    passedRivalNames = new Set();
    slowMoTimer = 0;
    timeScale = 1.0;
    bloomPulse = 0;
    hawkeye.reset();
    cameraCtrl.setReplayMode(null);
    particles.reset();
    stumps.reset();
    bowling.reset();
    batting.reset();
    fielding.reset();
    characters.reset();
    stadium.setBlazeVisual(false);
    clearBallVisuals();
    hud.hideMatchOver();
    hud.hideLeaderboard();
    cameraCtrl.setMode(state.cameraMode);
    prepareNextDelivery();
  }

  function goToMenu() {
    audio.unlock();
    audio.playClick();
    hud.hideMatchOver();
    hud.hideLeaderboard();
    shotLog = [];
    aimHistory = [];
    slowMoTimer = 0;
    timeScale = 1.0;
    bloomPulse = 0;
    hawkeye.reset();
    cameraCtrl.setReplayMode(null);
    particles.reset();
    stumps.reset();
    bowling.reset();
    batting.reset();
    fielding.reset();
    characters.reset();
    stadium.setBlazeVisual(false);
    stadium.setBonusZone(0, false);
    clearBallVisuals();
    currentDelivery = null;
    state.lastDelivery = null;
    state.lastOutcome = null;
    lastSwingProgress = null;
    lastSwingQuality = null;
    trailComet = false;
    umpireSignal = 'idle';
    setPhase(STATES.TITLE);
    hud.setCareerProfile(loadCareerStats());
    stadium.updateScoreboard(state);
    hud.render(state, { delivery: null });
  }

  function addHypeAndCheckBlaze(delta) {
    if (state.blazeBallsLeft > 0) return false;
    state.hype = Math.max(0, Math.min(CONFIG.BLAZE.threshold, state.hype + delta));
    if (state.hype >= CONFIG.BLAZE.threshold) {
      state.blazeBallsLeft = CONFIG.BLAZE.durationBalls;
      state.stats.blazeCount = (state.stats.blazeCount || 0) + 1;
      stadium.setBlazeVisual(true);
      audio.playBlazeActivate();
      particles.emitFireworks(3);
      audio.playFireworkBurst(2);
      hud.flashScreen('blaze');
      hud.showPopup('🔥 BLAZE MODE · 2X PTS!', 'blaze');
      bloomPulse = Math.max(bloomPulse, 0.52);
      return true;
    }
    return false;
  }

  function consumeBlazeBallIfActive(wasWicket) {
    if (wasWicket) {
      state.blazeBallsLeft = 0;
      state.hype = Math.max(0, state.hype - 40);
      stadium.setBlazeVisual(false);
      return;
    }
    if (state.blazeBallsLeft > 0) {
      state.blazeBallsLeft -= 1;
      if (state.blazeBallsLeft <= 0) {
        state.blazeBallsLeft = 0;
        state.hype = 0;
        stadium.setBlazeVisual(false);
      }
    }
  }

  function recordBallResult({ symbol, runs, isWicket, outcome, isBoundary = false, isBullseye = false }) {
    const wasBlazeBeforeBall = state.blazeBallsLeft > 0;
    state.ballsBowled += 1;
    state.lastOutcome = outcome;

    let earnedPts = 0;
    let triggeredBlaze = false;

    if (isWicket) {
      state.wickets += 1;
      state.stats.streak = 0;
      state.stats.sixStreak = 0;
      state.combo = 0;
      consumeBlazeBallIfActive(true);
    } else {
      state.score += runs;
      if (runs === 0) {
        state.stats.dots += 1;
        state.stats.streak = 0;
        state.stats.sixStreak = 0;
        state.combo = 0;
        consumeBlazeBallIfActive(false);
      } else {
        state.stats.streak += 1;
        state.combo += 1;
        if (state.stats.streak > (state.stats.bestStreak || 0)) {
          state.stats.bestStreak = state.stats.streak;
        }
        if (state.combo > (state.stats.maxCombo || 0)) {
          state.stats.maxCombo = state.combo;
        }

        if (runs === 6) {
          state.stats.sixes += 1;
          state.stats.sixStreak = (state.stats.sixStreak || 0) + 1;
          if (state.stats.sixStreak > (state.stats.bestSixStreak || 0)) {
            state.stats.bestSixStreak = state.stats.sixStreak;
          }
        } else {
          state.stats.sixStreak = 0;
          if (runs === 4) state.stats.fours += 1;
        }

        if (isBullseye) {
          state.stats.bullseyeHits = (state.stats.bullseyeHits || 0) + 1;
        }

        // Compute Arcade Points with Combo + Difficulty + Blaze + Bullseye + Perfect multipliers
        const basePts = runs === 6 ? 120 : runs === 4 ? 75 : runs * 22;
        const comboMult = getComboMultiplier(state);
        const diffMult = CONFIG.DIFFICULTY?.[state.difficulty]?.pointsMult ?? 1.0;
        const blazeMult = wasBlazeBeforeBall ? CONFIG.BLAZE.pointsMult : 1.0;
        const bullseyeMult = isBullseye ? CONFIG.BONUS_ZONE.pointsMult : 1.0;
        const perfectMult = state.timingResult === 'PERFECT' ? 1.25 : 1.0;
        earnedPts = Math.round(basePts * comboMult * diffMult * blazeMult * bullseyeMult * perfectMult);
        state.arcadeScore += earnedPts;

        if (state.combo >= 2) {
          audio.playComboStinger(state.combo);
        }

        // Hype accumulation (or consume 1 Blaze ball if already blazing)
        if (wasBlazeBeforeBall) {
          consumeBlazeBallIfActive(false);
        } else {
          const baseHype = runs === 6 ? 38 : runs === 4 ? 26 : runs >= 2 ? 16 : 10;
          const perfectHype = state.timingResult === 'PERFECT' ? 10 : 0;
          const bullseyeHype = isBullseye ? CONFIG.BONUS_ZONE.hypeBonus : 0;
          triggeredBlaze = addHypeAndCheckBlaze(baseHype + perfectHype + bullseyeHype);
        }

        checkRivalOvertakes();
      }
    }

    state.isClutch = isClutchSituation(state);

    const entry = { symbol, runs, outcome, isWicket, isBoundary };
    state.currentOverHistory.push(entry);
    state.allBallsHistory.push(entry);
    stadium.updateScoreboard(state);
    hud.render(state, buildHudExtra());

    return { earnedPts, triggeredBlaze };
  }

  function showDeliveryPitchMap(outcome, isWicket = false) {
    if (!currentDelivery) return;
    const bp = ballSystem.state.pitchBouncePos;
    hawkeye.showPitchMap({
      bounceX: bp ? bp.x : (currentDelivery.targetBounceX ?? 0),
      bounceZ: bp ? bp.z : (currentDelivery.targetBounceZ ?? 2.0),
      type: currentDelivery.type,
      label: currentDelivery.label,
      speedKph: currentDelivery.speedKph,
      color: currentDelivery.color,
      outcome,
      isWicket,
      swingX: currentDelivery.swingAccelX ?? 0,
    });
  }

  function recordShotEntry(outcome, runs, isWicket, distance) {
    const ballPos = ballSystem.state.pos;
    const dx = ballPos.x;
    const dz = ballPos.z - CONFIG.PITCH.idealHitZ;
    const angle = Math.atan2(dx, -dz);
    shotLog.push({
      angle,
      distance: Math.max(0, Number(distance) || 0),
      runs: Math.max(0, Number(runs) || 0),
      outcome,
      isWicket: Boolean(isWicket),
    });
    if (!isWicket && runs > 0) {
      aimHistory.push(angle);
    }
  }

  function resolveWicket(outcome, label, subtext) {
    recordBallResult({ symbol: 'W', runs: 0, isWicket: true, outcome });
    showDeliveryPitchMap(outcome, true);
    umpireSignal = 'out';
    hitStopTimer = TIMING.hitStopWicket;
    slowMoTimer = 1.05;
    slowMoTarget = 0.36;
    audio.playGasp();
    if (outcome === 'BOWLED') {
      cameraCtrl.setReplayMode('stump');
    }
    cameraCtrl.shake(0.58);
    hud.flashScreen('wicket');
    const comm = outcome === 'BOWLED' ? pickLine(COMMENTARY.bowled) : pickLine(COMMENTARY.caught);
    hud.showBanner(label, 'wicket', subtext, comm);
    setPhase(STATES.WICKET);
  }

  function resolveDotBall(subtext = '') {
    recordBallResult({ symbol: '•', runs: 0, isWicket: false, outcome: 'DOT' });
    showDeliveryPitchMap('DOT', false);
    audio.playGloveThwack();
    umpireSignal = 'idle';
    hud.showBanner('DOT BALL', 'dot', subtext);
    setPhase(STATES.BALL_DEAD);
  }

  function isCrossingInsideBonusZone(crossingAngle) {
    const bz = state.bonusZone;
    if (!bz || !bz.active || typeof crossingAngle !== 'number' || !Number.isFinite(crossingAngle)) {
      return false;
    }
    return Math.abs(crossingAngle - bz.centerAngle) <= (bz.halfWidth || 0.28) + 0.08;
  }

  function resolveHitOutcome(res) {
    const ballPos = ballSystem.state.pos;
    const hitOrigin = ballSystem.state.hitOrigin;
    const rawDist = hitOrigin
      ? Math.hypot(ballPos.x - hitOrigin.x, ballPos.z - hitOrigin.z)
      : ballSystem.state.travelDist;
    lastShotDistance = Math.max(0, Math.round(rawDist));
    lastShotSpeedKph = Math.round((ballSystem.state.hitSpeed || 0) * 3.6);
    const peakHeight = Math.max(0, Math.round(res.peakHeight ?? ballSystem.state.peakHeight ?? 0));

    const isFree = Boolean(CONFIG.MODES[state.mode]?.freeHit);

    if (res.runs > 0 || res.outcome === 'SIX' || res.outcome === 'FOUR') {
      if (lastShotDistance > state.stats.bestShotDist) {
        state.stats.bestShotDist = lastShotDistance;
      }
      if (lastShotSpeedKph > state.stats.bestShotSpeed) {
        state.stats.bestShotSpeed = lastShotSpeedKph;
      }
    }

    if (res.outcome === 'SIX') {
      const bullseye = isCrossingInsideBonusZone(res.crossingAngle);
      const { earnedPts } = recordBallResult({
        symbol: '6',
        runs: 6,
        isWicket: false,
        outcome: 'SIX',
        isBoundary: true,
        isBullseye: bullseye,
      });
      recordShotEntry('SIX', 6, false, lastShotDistance);
      showDeliveryPitchMap('SIX', false);
      umpireSignal = 'six';
      trailColor = CONFIG.COLORS.trailSix;
      trailComet = true;
      stadium.triggerCrowdCheer(bullseye ? 1.4 : 1.05);
      audio.playCrowdCheer(bullseye ? 1.35 : 1.18);
      audio.playStadiumHorn();
      particles.emitFireworks(bullseye ? 5 : state.stats.sixStreak >= 2 ? 4 : 3);
      audio.playFireworkBurst(bullseye ? 3 : 2);
      bloomPulse = Math.max(bloomPulse, bullseye ? 0.56 : 0.42);
      cameraCtrl.setReplayMode('bowler');
      cameraCtrl.shake(bullseye ? 0.56 : 0.46);
      cameraCtrl.punchFov(bullseye ? 8.5 : 7.5);
      particles.emitConfetti(new THREE.Vector3(ballPos.x * 0.5, 8.5, Math.min(2, ballPos.z * 0.5)), 95, camera.position);
      particles.emitConfetti(new THREE.Vector3(0, 6.2, -10), 50, camera.position);
      particles.emitHitSparks(new THREE.Vector3(-12, 9.5, -24), 'PERFECT');
      particles.emitHitSparks(new THREE.Vector3(12, 9.5, -24), 'PERFECT');

      if (bullseye) {
        stadium.flashBonusZone();
        audio.playBullseyeDing();
        hud.flashScreen('bullseye');
        hud.showPopup(`🎯 2X BULLSEYE · +${earnedPts} PTS`, 'gold');
      } else {
        hud.flashScreen('six');
        hud.showPopup(`+${earnedPts} PTS`, 'gold');
      }

      const sub = peakHeight > 0
        ? `${lastShotDistance}M · ${peakHeight}M HIGH · ${lastShotSpeedKph} KPH`
        : `${lastShotDistance}M · ${lastShotSpeedKph} KPH`;

      let bannerTitle = 'SIX!';
      let bannerVariant = bullseye ? 'bullseye' : 'six';
      let comm = bullseye ? pickLine(COMMENTARY.bullseye) : pickLine(COMMENTARY.six);

      if (state.stats.sixStreak >= 3) {
        bannerTitle = 'HAT-TRICK SIX!';
        comm = pickLine(COMMENTARY.sixStreak);
        hud.showPopup('🔥 3X SIX STREAK!', 'blaze');
      } else if (state.stats.sixStreak === 2) {
        bannerTitle = 'BACK-TO-BACK SIX!';
        comm = pickLine(COMMENTARY.sixStreak);
      } else if (bullseye) {
        bannerTitle = '2X BULLSEYE SIX!';
      }

      hud.showBanner(bannerTitle, bannerVariant, sub, comm);
      setPhase(STATES.BALL_DEAD);
      return;
    }

    if (res.outcome === 'FOUR') {
      const bullseye = isCrossingInsideBonusZone(res.crossingAngle);
      const { earnedPts } = recordBallResult({
        symbol: '4',
        runs: 4,
        isWicket: false,
        outcome: 'FOUR',
        isBoundary: true,
        isBullseye: bullseye,
      });
      recordShotEntry('FOUR', 4, false, lastShotDistance);
      showDeliveryPitchMap('FOUR', false);
      umpireSignal = 'four';
      trailColor = CONFIG.COLORS.trailFour;
      trailComet = bullseye;
      stadium.triggerCrowdCheer(bullseye ? 1.1 : 0.78);
      audio.playCrowdCheer(bullseye ? 1.0 : 0.78);
      cameraCtrl.shake(bullseye ? 0.36 : 0.28);
      cameraCtrl.punchFov(bullseye ? 5.6 : 4.2);
      particles.emitConfetti(new THREE.Vector3(ballPos.x * 0.65, 6.0, Math.min(2, ballPos.z * 0.65)), 55, camera.position);
      bloomPulse = Math.max(bloomPulse, bullseye ? 0.44 : 0.26);

      if (bullseye) {
        stadium.flashBonusZone();
        audio.playBullseyeDing();
        particles.emitFireworks(2);
        audio.playFireworkBurst(2);
        hud.flashScreen('bullseye');
        hud.showPopup(`🎯 2X ZONE FOUR · +${earnedPts} PTS`, 'gold');
        hud.showBanner('2X BULLSEYE FOUR!', 'bullseye', `${lastShotDistance}M · ${lastShotSpeedKph} KPH`, pickLine(COMMENTARY.bullseye));
      } else {
        hud.flashScreen('four');
        hud.showPopup(`+${earnedPts} PTS`, 'cyan');
        hud.showBanner('FOUR!', 'four', `${lastShotDistance}M · ${lastShotSpeedKph} KPH`, pickLine(COMMENTARY.four));
      }
      setPhase(STATES.BALL_DEAD);
      return;
    }

    if (res.outcome === 'CAUGHT') {
      if (isFree) {
        recordBallResult({ symbol: '•', runs: 0, isWicket: false, outcome: 'DOT' });
        showDeliveryPitchMap('DOT', false);
        audio.playGloveThwack();
        audio.playGasp();
        hud.showBanner('CAUGHT!', 'info', 'FREE HIT — NOT OUT');
        setPhase(STATES.BALL_DEAD);
      } else {
        recordShotEntry('CAUGHT', 0, true, lastShotDistance);
        resolveWicket('CAUGHT', 'CAUGHT!', `GREAT TAKE · ${lastShotSpeedKph} KPH`);
      }
      return;
    }

    const runs = Math.max(0, res.runs || 0);
    if (runs === 0) {
      resolveDotBall(lastShotDistance > 0 ? `${lastShotDistance}m` : '');
    } else {
      const { earnedPts } = recordBallResult({ symbol: String(runs), runs, isWicket: false, outcome: 'RUN' });
      recordShotEntry('RUN', runs, false, lastShotDistance);
      showDeliveryPitchMap(String(runs), false);
      stadium.triggerCrowdCheer(runs >= 2 ? 0.45 : 0.25);
      if (runs >= 2) audio.playCrowdCheer(0.4);
      const label = runs === 1 ? '1 RUN' : `${runs} RUNS`;
      hud.showPopup(`+${earnedPts} PTS`, 'emerald');
      hud.showBanner(label, 'run', lastShotDistance > 0 ? `${lastShotDistance}m` : '');
      setPhase(STATES.BALL_DEAD);
    }
  }

  function advanceAfterBall() {
    const modeCfg = CONFIG.MODES[state.mode] || CONFIG.MODES.two;
    const isFree = Boolean(modeCfg.freeHit);

    if (!isFree) {
      const targetMet = state.target != null && state.score >= state.target;
      const allOut = state.wickets >= state.maxWickets;
      const outOfBalls = Number.isFinite(state.totalBalls) && state.ballsBowled >= state.totalBalls;

      if (targetMet || allOut || outOfBalls) {
        state.won = modeCfg.survival ? state.score >= 25 : targetMet;
        setPhase(STATES.MATCH_OVER);
        clearBallVisuals();
        bowling.reset();
        stadium.setBlazeVisual(false);
        stadium.setBonusZone(0, false);
        const strikeRate = state.ballsBowled > 0 ? (state.score / state.ballsBowled) * 100 : 0;
        const longestSix = shotLog.reduce(
          (maxDist, s) => (s.outcome === 'SIX' && s.distance > maxDist ? s.distance : maxDist),
          0
        );
        const careerRes = recordMatchStats({
          score: state.score,
          arcadeScore: state.arcadeScore,
          fours: state.stats.fours || 0,
          sixes: state.stats.sixes || 0,
          won: state.won,
          longestSix,
          strikeRate,
          mode: state.mode,
          difficulty: state.difficulty,
          bullseyes: state.stats.bullseyeHits || 0,
          perfects: state.stats.perfectHits || 0,
        });
        const boardRes = recordLeaderboardEntry(state.mode, {
          runs: state.score,
          points: state.arcadeScore,
          sr: strikeRate,
          diff: state.difficulty,
        });
        const updatedCareerShots = saveCareerShots(shotLog);
        hawkeye.setCareerShots(updatedCareerShots);
        hud.setCareerProfile(careerRes.stats);
        stadium.updateScoreboard(state);
        hud.render(state, { delivery: null });
        hud.showMatchOver(state, {
          trophyGain: careerRes.trophyGain,
          careerStats: careerRes.stats,
          isNewBestScore: careerRes.isNewBestScore,
          isNewBestArcade: careerRes.isNewBestArcade,
          rankUp: careerRes.newRank.id !== careerRes.prevRank.id,
          boardRank: boardRes.rank,
        });
        if (state.won || boardRes.rank === 1) {
          stadium.triggerCrowdCheer(1.3);
          audio.playCrowdCheer(1.25);
          audio.playVictoryFanfare();
          particles.emitFireworks(6);
          audio.playFireworkBurst(4);
          bloomPulse = 0.52;
          particles.emitConfetti(new THREE.Vector3(0, 7.5, -2), 110, camera.position);
          particles.emitConfetti(new THREE.Vector3(-10, 6.5, -8), 60, camera.position);
          particles.emitConfetti(new THREE.Vector3(10, 6.5, -8), 60, camera.position);
        } else {
          audio.playGasp();
        }
        return;
      }
    }

    if (state.ballsBowled > 0 && state.ballsBowled % 6 === 0 && !pendingClearOver) {
      pendingClearOver = true;
      setPhase(STATES.OVER_COMPLETE);
      audio.playOverChime();
      const overNum = Math.floor(state.ballsBowled / 6);
      hud.showBanner('OVER UP', 'info', `END OF OVER ${overNum}`);
      stadium.updateScoreboard(state);
      hud.render(state, { delivery: null });
      return;
    }

    prepareNextDelivery();
  }

  function triggerSwing(overrideShotType) {
    audio.unlock();
    if (overrideShotType && CONFIG.SHOT_TYPES.includes(overrideShotType)) {
      state.shotType = overrideShotType;
      batting.setShotType(overrideShotType);
    }

    if (state.phase === STATES.READY || state.phase === STATES.RUNUP) {
      // Allow responsive practice swing feedback even slightly early
      if (!swingActive) {
        swingActive = true;
        swingTimer = 0;
        audio.playWhoosh();
      }
      hud.render(state, buildHudExtra());
      return;
    }

    if (state.phase !== STATES.BALL_FLIGHT || swungThisBall) {
      return;
    }

    swungThisBall = true;
    swingActive = true;

    const result = batting.attemptSwing(ballSystem.state, currentDelivery, state);
    state.timingResult = result.quality;
    lastSwingProgress = typeof result.swingProgressAtHit === 'number'
      ? result.swingProgressAtHit
      : computeTimingProgress();
    lastSwingQuality = result.quality;

    const win = batting.getTimingWindow(state);
    const meterOpts = {
      sweetSpot: win.sweetSpotProgress,
      sweetHalfWidth: win.perfectHalfProgress,
      goodHalfWidth: win.goodHalfProgress,
      lastSwingProgress,
      lastSwingQuality,
    };

    if (result.hit) {
      // Snap slight lead-in so bat crosses ball contact squarely right as hit-stop releases
      swingTimer = SWING_DURATION * 0.24;
      const q = result.quality;
      const isBlaze = state.blazeBallsLeft > 0;
      const timingLabel = result.isEdge ? `${q} · EDGE` : (q === 'PERFECT' ? (isBlaze ? 'BLAZE PERFECT!' : 'PERFECT!') : q);
      hud.showTiming(timingLabel, q, result.timingErrorMs);
      if (result.isEdge) {
        audio.playEdgeSnick();
      }
      audio.playBatCrack(q);
      particles.emitHitSparks(result.impactPos, q);

      const isLoft = state.shotType === 'loft';
      if (q === 'PERFECT') {
        state.stats.perfectHits = (state.stats.perfectHits || 0) + 1;
        hitStopTimer = TIMING.hitStopPerfect;
        bloomPulse = Math.max(bloomPulse, isLoft ? 0.42 : 0.28);
        if (isLoft) {
          slowMoTimer = 0.58;
          slowMoTarget = 0.48;
        }
        cameraCtrl.shake(isLoft ? 0.38 : 0.28);
        cameraCtrl.punchFov(isLoft ? 6.8 : 4.5);
        trailColor = isLoft || isBlaze ? CONFIG.COLORS.trailSix : CONFIG.COLORS.trailFour;
        trailComet = isLoft || isBlaze;
      } else if (q === 'GOOD') {
        cameraCtrl.shake(isLoft ? 0.22 : 0.16);
        cameraCtrl.punchFov(isLoft ? 3.5 : 2.2);
        trailColor = state.shotType === 'defend' ? CONFIG.COLORS.trailDefend : (isLoft || isBlaze ? CONFIG.COLORS.trailSix : CONFIG.COLORS.trailDefault);
        trailComet = isLoft || isBlaze;
      } else {
        cameraCtrl.shake(0.1);
        trailColor = CONFIG.COLORS.trailDefend;
        trailComet = false;
      }

      particles.clearTrail();
      setPhase(STATES.BALL_HIT);
      hud.updateTimingMeter(lastSwingProgress, false, '', meterOpts);
    } else {
      swingTimer = 0;
      audio.playWhoosh();
      audio.playGloveThwack();
      hud.showTiming('MISS', 'miss', result.timingErrorMs);
      hud.updateTimingMeter(lastSwingProgress, true, currentDelivery?.label || '', meterOpts);
    }
  }

  function setShotType(type) {
    if (!CONFIG.SHOT_TYPES.includes(type)) return;
    audio.unlock();
    audio.playClick();
    state.shotType = type;
    batting.setShotType(type);
    hud.render(state, buildHudExtra());
  }

  function toggleCamera() {
    audio.unlock();
    audio.playClick();
    state.cameraMode = state.cameraMode === 'broadcast' ? 'close' : 'broadcast';
    cameraCtrl.setMode(state.cameraMode);
    hud.render(state, buildHudExtra());
  }

  function toggleMute() {
    audio.unlock();
    state.muted = !state.muted;
    audio.setMuted(state.muted);
    if (!state.muted) audio.playClick();
    hud.render(state, buildHudExtra());
  }

  // --- HUD Events ---
  bus.on('ui:play', () => startMatch());
  bus.on('ui:restart', () => startMatch());
  bus.on('ui:menu', () => goToMenu());
  bus.on('ui:toggleMute', () => toggleMute());
  function cycleTimeOfDay() {
    audio.unlock();
    audio.playClick();
    timeModeIdx = (timeModeIdx + 1) % TIME_MODES.length;
    const mode = TIME_MODES[timeModeIdx];
    const preset = stadium.setTimeOfDay(mode);
    if (preset && typeof preset.exposure === 'number') {
      renderer.toneMappingExposure = preset.exposure;
    }
    const labels = {
      golden: 'GOLDEN HOUR',
      day: 'DAY MATCH',
      night: 'NIGHT FLOODLIGHTS',
    };
    hud.showBanner(labels[mode] || mode.toUpperCase(), 'info', 'LIGHTING [L]');
  }

  bus.on('ui:toggleCamera', () => toggleCamera());
  bus.on('ui:toggleWagonWheel', () => {
    audio.unlock();
    audio.playClick();
    hawkeye.toggleWagonWheel(shotLog);
  });
  bus.on('ui:toggleLeaderboard', () => {
    audio.unlock();
    audio.playClick();
    hud.toggleLeaderboard(state.mode);
  });
  bus.on('ui:toggleLighting', () => cycleTimeOfDay());
  bus.on('ui:shotType', (type) => setShotType(type));
  bus.on('ui:swing', () => {
    audio.unlock();
    if (state.phase === STATES.BALL_FLIGHT) {
      triggerSwing();
    } else if (state.phase === STATES.READY || state.phase === STATES.RUNUP) {
      triggerSwing();
    }
  });
  bus.on('ui:aim', (angle) => {
    if (typeof angle !== 'number' || !Number.isFinite(angle)) return;
    state.aimAngle = THREE.MathUtils.clamp(angle, -TIMING.maxAimAngle, TIMING.maxAimAngle);
    pointerMovedRecently = false;
    batting.setAim(state.aimAngle);
    hud.render(state, buildHudExtra());
  });
  bus.on('ui:mode', (mode) => {
    if (!CONFIG.MODES[mode]) return;
    audio.unlock();
    audio.playClick();
    state.mode = mode;
    syncModeTarget(state);
    stadium.updateScoreboard(state);
    hud.render(state, { delivery: currentDelivery });
  });
  const DIFF_ORDER = ['rookie', 'chill', 'pro', 'legend'];
  function cycleDifficulty() {
    audio.unlock();
    audio.playClick();
    const cur = DIFF_ORDER.indexOf(state.difficulty);
    const next = DIFF_ORDER[(cur + 1) % DIFF_ORDER.length];
    state.difficulty = next;
    if (state.phase === STATES.TITLE) syncModeTarget(state);
    const cfg = CONFIG.DIFFICULTY[next];
    hud.showBanner(`${cfg.label.toUpperCase()} MODE`, 'info', cfg.tagline || 'DIFFICULTY [K]');
    hud.render(state, buildHudExtra());
  }

  bus.on('ui:difficulty', (diff) => {
    if (!CONFIG.DIFFICULTY[diff]) return;
    audio.unlock();
    audio.playClick();
    state.difficulty = diff;
    if (state.phase === STATES.TITLE) syncModeTarget(state);
    stadium.updateScoreboard(state);
    hud.render(state, buildHudExtra());
  });
  bus.on('ui:cycleDifficulty', () => cycleDifficulty());

  // --- Keyboard Controls ---
  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(code)) {
      e.preventDefault();
    }
    if (e.repeat) return;

    audio.unlock();

    if (code === 'Escape') {
      hud.hideLeaderboard();
    } else if (code === 'KeyA' || code === 'ArrowLeft') {
      keys.left = true;
      pointerMovedRecently = false;
    } else if (code === 'KeyD' || code === 'ArrowRight') {
      keys.right = true;
      pointerMovedRecently = false;
    } else if (code === 'KeyW' || code === 'ArrowUp') {
      if (state.phase === STATES.BALL_FLIGHT) {
        triggerSwing('loft');
      } else {
        setShotType('loft');
      }
    } else if (code === 'KeyS' || code === 'ArrowDown') {
      if (state.phase === STATES.BALL_FLIGHT) {
        triggerSwing('defend');
      } else {
        setShotType('defend');
      }
    } else if (code === 'Space') {
      if (state.phase === STATES.TITLE || state.phase === STATES.MATCH_OVER) {
        startMatch();
      } else if (state.phase === STATES.BALL_FLIGHT) {
        triggerSwing();
      }
      // During READY/RUNUP, Space is ignored so it never overwrites a selected LOFT/DEFEND shot.
    } else if (code === 'Digit1') {
      setShotType('defend');
    } else if (code === 'Digit2') {
      setShotType('drive');
    } else if (code === 'Digit3') {
      setShotType('loft');
    } else if (code === 'KeyR') {
      if (state.phase !== STATES.TITLE) startMatch();
    } else if (code === 'KeyC') {
      toggleCamera();
    } else if (code === 'KeyH') {
      if (state.phase !== STATES.TITLE) {
        hawkeye.toggleWagonWheel(shotLog);
      }
    } else if (code === 'KeyB') {
      hud.toggleLeaderboard(state.mode);
    } else if (code === 'KeyL') {
      cycleTimeOfDay();
    } else if (code === 'KeyK') {
      cycleDifficulty();
    } else if (code === 'KeyM') {
      toggleMute();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = false;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = false;
  });

  // --- Pointer & Touch Controls on Canvas ---
  let touchDragActive = false;
  let touchStartX = 0;
  let touchStartAim = 0;
  let touchDragged = false;

  canvas.addEventListener('pointerdown', (e) => {
    audio.unlock();
    if (state.phase === STATES.TITLE || state.phase === STATES.MATCH_OVER) return;

    if (e.pointerType === 'touch') {
      touchDragActive = true;
      touchStartX = e.clientX;
      touchStartAim = state.aimAngle;
      touchDragged = false;
      // During BALL_FLIGHT, tap triggers immediate zero-latency swing!
      if (state.phase === STATES.BALL_FLIGHT) {
        triggerSwing();
      }
      return;
    }

    if (e.button === 2) {
      if (state.phase === STATES.BALL_FLIGHT) {
        triggerSwing('loft');
      } else {
        setShotType('loft');
      }
    } else if (e.button === 0) {
      if (state.phase === STATES.BALL_FLIGHT) {
        triggerSwing();
      }
    }
  });

  canvas.addEventListener('pointerup', () => {
    touchDragActive = false;
  });
  canvas.addEventListener('pointercancel', () => {
    touchDragActive = false;
  });

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (keys.left || keys.right) return;
    if (
      state.phase !== STATES.READY &&
      state.phase !== STATES.RUNUP &&
      state.phase !== STATES.BALL_FLIGHT
    ) {
      return;
    }
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;

    if (e.pointerType === 'touch') {
      if (!touchDragActive) return;
      const dx = e.clientX - touchStartX;
      if (Math.abs(dx) > 6) touchDragged = true;
      if (touchDragged) {
        const deltaAngle = (dx / Math.max(180, rect.width * 0.65)) * (TIMING.maxAimAngle * 2);
        state.aimAngle = THREE.MathUtils.clamp(
          touchStartAim + deltaAngle,
          -TIMING.maxAimAngle,
          TIMING.maxAimAngle
        );
        pointerMovedRecently = false;
        batting.setAim(state.aimAngle);
      }
      return;
    }

    const normX = ((e.clientX - rect.left) / rect.width) * 2 - 1; // -1..+1
    pointerAimTarget = THREE.MathUtils.clamp(normX * TIMING.maxAimAngle, -TIMING.maxAimAngle, TIMING.maxAimAngle);
    pointerMovedRecently = true;
  });

  // --- Responsive Resize ---
  function handleResize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
  }
  window.addEventListener('resize', handleResize);

  // --- Main Animation Loop ---
  function tick(now) {
    requestAnimationFrame(tick);

    const rawDt = Math.min((now - lastFrameTime) / 1000, TIMING.maxDt);
    lastFrameTime = now;
    const safeDt = Math.max(0.0001, rawDt);

    // Smooth cinematic slow-motion on massive lofted PERFECT hits & shattered wickets
    if (slowMoTimer > 0) {
      slowMoTimer = Math.max(0, slowMoTimer - safeDt);
      timeScale += (slowMoTarget - timeScale) * Math.min(1, safeDt * 14);
    } else if (timeScale < 0.999) {
      timeScale += (1.0 - timeScale) * Math.min(1, safeDt * 7);
      if (Math.abs(1.0 - timeScale) < 0.004) timeScale = 1.0;
    }

    // Dynamic post-processing bloom pulse on PERFECT strikes, SIXES, Fireworks & Blaze Mode
    if (bloomPulse > 0.002) {
      bloomPulse = Math.max(0, bloomPulse - safeDt * 0.78);
    }
    const blazeBloom = state.blazeBallsLeft > 0 ? 0.11 : 0;
    bloomPass.strength = BASE_BLOOM + blazeBloom + bloomPulse;

    // Hit-stop freeze frame (still shake & render for maximum crunch!)
    let simDt = safeDt * timeScale;
    if (hitStopTimer > 0) {
      hitStopTimer -= safeDt;
      simDt = 0;
    } else {
      elapsed += safeDt;
    }

    // Smooth Aim updates
    if (getAimArrowVisible() && simDt > 0) {
      if (keys.left) {
        state.aimAngle = Math.max(-TIMING.maxAimAngle, state.aimAngle - AIM_SPEED * safeDt);
      } else if (keys.right) {
        state.aimAngle = Math.min(TIMING.maxAimAngle, state.aimAngle + AIM_SPEED * safeDt);
      } else if (pointerMovedRecently) {
        state.aimAngle += (pointerAimTarget - state.aimAngle) * Math.min(1, safeDt * 8);
      }
      batting.setAim(state.aimAngle);
    }

    // Swing animation clock
    if (swingActive && simDt > 0) {
      swingTimer += simDt;
      if (swingTimer >= SWING_DURATION) {
        swingTimer = SWING_DURATION;
        swingActive = false;
      }
    }
    const swingProgress = swingActive ? swingTimer / SWING_DURATION : 0;

    // Phase state machine
    if (simDt > 0) {
      phaseTimer += state.phase === STATES.WICKET || state.phase === STATES.BALL_DEAD ? safeDt : simDt;

      if (state.phase === STATES.READY) {
        if (phaseTimer >= TIMING.readyDelay) {
          bowling.startRunup(currentDelivery);
          runupProgress = 0;
          stepDustTimer = 0;
          setPhase(STATES.RUNUP);
        }
      } else if (state.phase === STATES.RUNUP) {
        const dur = currentDelivery?.runupDuration || 1.05;
        runupProgress = Math.min(1, phaseTimer / dur);

        stepDustTimer += simDt;
        if (stepDustTimer >= 0.22 && runupProgress < 0.85) {
          stepDustTimer = 0;
          tmpVec.set(characters.bowler.pos.x, 0.08, characters.bowler.pos.z);
          particles.emitDust(tmpVec, 5);
        }

        if (runupProgress >= 0.85) {
          bowling.release(currentDelivery);
          ballFlightTimer = 0;
          audio.playWhoosh();
          tmpVec.set(characters.bowler.pos.x, 0.08, CONFIG.PITCH.bowlerReleaseZ);
          particles.emitDust(tmpVec, 8);
          setPhase(STATES.BALL_FLIGHT);
        }
      } else if (state.phase === STATES.BALL_FLIGHT) {
        ballFlightTimer += simDt;
        prevBallPos.copy(ballSystem.state.pos);
        const stepRes = ballSystem.step(simDt);

        if (stepRes.bouncedNow && stepRes.bouncePos) {
          audio.playBounce();
          particles.emitDust(stepRes.bouncePos, 11);
          stadium.addPitchWear(stepRes.bouncePos.x, stepRes.bouncePos.z, currentDelivery?.type || 'FAST');
        }

        particles.updateTrail(ballSystem.state.pos, true, currentDelivery?.color || CONFIG.COLORS.trailDefault);

        // Bowled check (swept segment test)
        if (fielding.checkBowled(ballSystem.state, prevBallPos)) {
          const isFree = Boolean(CONFIG.MODES[state.mode]?.freeHit);
          const stumpPos = new THREE.Vector3(0, 0.45, CONFIG.PITCH.batterStumpZ);
          if (isFree) {
            stumps.flashStumps('batter');
            particles.emitWoodSplinters(stumpPos);
            audio.playStumpCrash();
            cameraCtrl.shake(0.3);
            resolveDotBall('FREE HIT — SAFE!');
          } else {
            stumps.breakStumps('batter', ballSystem.state.vel);
            particles.emitWoodSplinters(stumpPos);
            audio.playStumpCrash();
            ballSystem.state.active = false;
            resolveWicket('BOWLED', 'BOWLED!', 'TIMBER! STUMPS SHATTERED');
          }
        } else if (
          ballSystem.state.pos.z > CONFIG.PITCH.batterStumpZ + 2.85 ||
          ballFlightTimer > 3.2
        ) {
          ballSystem.state.active = false;
          resolveDotBall(swungThisBall ? 'SWING & MISS' : 'LEFT ALONE');
        }
      } else if (state.phase === STATES.BALL_HIT) {
        prevBallPos.copy(ballSystem.state.pos);
        const stepRes = ballSystem.step(simDt);

        if (stepRes.bouncedNow && stepRes.bouncePos) {
          audio.playBounce();
          particles.emitDust(stepRes.bouncePos, 7);
        }

        particles.updateTrail(ballSystem.state.pos, true, trailColor, {
          comet: trailComet || state.blazeBallsLeft > 0 || (state.shotType === 'loft' && ballSystem.state.vel.y > 7.2),
        });

        const fieldRes = fielding.evaluateHit(ballSystem.state, prevBallPos, simDt, state);
        if (fieldRes && fieldRes.resolved) {
          resolveHitOutcome(fieldRes);
        }
      } else if (state.phase === STATES.BALL_DEAD) {
        if (phaseTimer >= TIMING.deadDelay) {
          advanceAfterBall();
        }
      } else if (state.phase === STATES.WICKET) {
        if (phaseTimer >= TIMING.wicketDelay) {
          advanceAfterBall();
        }
      } else if (state.phase === STATES.OVER_COMPLETE) {
        if (phaseTimer >= TIMING.overDelay) {
          prepareNextDelivery();
        }
      }
    }

    // Visual subsystem updates
    stadium.update(safeDt, elapsed);
    stumps.update(simDt);
    bowling.updateMarker(safeDt, elapsed, currentDelivery, state.phase);
    batting.updateAimArrow(
      state.aimAngle,
      state.shotType,
      getAimArrowVisible(),
      elapsed,
      state.phase,
      state.bonusZone,
      state.blazeBallsLeft > 0
    );

    const bowlerReleased =
      state.phase !== STATES.TITLE &&
      state.phase !== STATES.READY &&
      state.phase !== STATES.RUNUP;

    characters.update(simDt, elapsed, {
      phase: state.phase,
      runupProgress,
      bowlerReleased,
      swingProgress,
      shotType: state.shotType,
      aimAngle: state.aimAngle,
      ballPos: ballSystem.state.active ? ballSystem.state.pos : null,
      ballVel: ballSystem.state.active ? ballSystem.state.vel : null,
      lastOutcome: state.lastOutcome,
      umpireSignal,
      elapsed,
    });

    particles.update(safeDt);

    cameraCtrl.update(safeDt, elapsed, {
      phase: state.phase,
      shotType: state.shotType,
      ballPos: ballSystem.state.pos,
      ballVel: ballSystem.state.vel,
      aimAngle: state.aimAngle,
    });

    // Lightweight HUD sync (dirty-checked internally)
    if (state.phase !== STATES.TITLE) {
      hud.render(state, buildHudExtra());
    }

    composer.render();
  }

  requestAnimationFrame(tick);
}

init();
