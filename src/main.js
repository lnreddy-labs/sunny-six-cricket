import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CONFIG } from './core/config.js';
import { createEventBus } from './core/events.js';
import { createGameState, resetMatchState } from './core/state.js';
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
} from './core/storage.js';

const { STATES, TIMING } = CONFIG;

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
  renderer.toneMappingExposure = 0.94;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  // --- Scene, IBL Environment & Camera ---
  const scene = new THREE.Scene();

  // Image-Based Lighting (IBL) for realistic metallic grilles, clearcoat ball, & willow sheen
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.24;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(
    48,
    Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight),
    0.2,
    420
  );

  // --- Post-Processing Pipeline (subtle cinematic golden-hour bloom) ---
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, window.innerWidth), Math.max(1, window.innerHeight)),
    0.20, // subtle natural bloom strength
    0.52, // soft atmospheric radius
    0.92  // only brightest sun glint, floodlights & LED bails bloom
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // --- Core Bus & State ---
  const bus = createEventBus();
  const state = createGameState('two', 'chill');
  state.stats.bestStreak = 0;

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
  loadCareerStats();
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

  function buildHudExtra() {
    const win = batting.getTimingWindow(state);
    const isReady = state.phase === STATES.READY;
    return {
      delivery: currentDelivery,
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
    state.stats.bestStreak = 0;
    lastSwingProgress = null;
    lastSwingQuality = null;
    pendingClearOver = false;
    shotLog = [];
    aimHistory = [];
    hawkeye.reset();
    cameraCtrl.setReplayMode(null);
    particles.reset();
    stumps.reset();
    bowling.reset();
    batting.reset();
    fielding.reset();
    characters.reset();
    clearBallVisuals();
    hud.hideMatchOver();
    cameraCtrl.setMode(state.cameraMode);
    prepareNextDelivery();
  }

  function goToMenu() {
    audio.unlock();
    audio.playClick();
    hud.hideMatchOver();
    shotLog = [];
    aimHistory = [];
    hawkeye.reset();
    cameraCtrl.setReplayMode(null);
    particles.reset();
    stumps.reset();
    bowling.reset();
    batting.reset();
    fielding.reset();
    characters.reset();
    clearBallVisuals();
    currentDelivery = null;
    state.lastDelivery = null;
    state.lastOutcome = null;
    lastSwingProgress = null;
    lastSwingQuality = null;
    trailComet = false;
    umpireSignal = 'idle';
    setPhase(STATES.TITLE);
    stadium.updateScoreboard(state);
    hud.render(state, { delivery: null });
  }

  function recordBallResult({ symbol, runs, isWicket, outcome, isBoundary = false }) {
    state.ballsBowled += 1;
    state.lastOutcome = outcome;

    if (isWicket) {
      state.wickets += 1;
      state.stats.streak = 0;
    } else {
      state.score += runs;
      if (runs === 0) {
        state.stats.dots += 1;
        state.stats.streak = 0;
      } else {
        state.stats.streak += 1;
        if (state.stats.streak > (state.stats.bestStreak || 0)) {
          state.stats.bestStreak = state.stats.streak;
        }
      }
      if (runs === 4) state.stats.fours += 1;
      if (runs === 6) state.stats.sixes += 1;
    }

    const entry = { symbol, runs, outcome, isWicket, isBoundary };
    state.currentOverHistory.push(entry);
    state.allBallsHistory.push(entry);
    stadium.updateScoreboard(state);
    hud.render(state, { delivery: currentDelivery });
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
    slowMoTimer = 1.15;
    slowMoTarget = 0.32;
    audio.playGasp();
    if (outcome === 'BOWLED') {
      cameraCtrl.setReplayMode('stump');
    }
    cameraCtrl.shake(0.55);
    hud.showBanner(label, 'wicket', subtext);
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
      recordBallResult({ symbol: '6', runs: 6, isWicket: false, outcome: 'SIX', isBoundary: true });
      recordShotEntry('SIX', 6, false, lastShotDistance);
      showDeliveryPitchMap('SIX', false);
      umpireSignal = 'six';
      trailColor = CONFIG.COLORS.trailSix;
      trailComet = true;
      stadium.triggerCrowdCheer(1.0);
      audio.playCrowdCheer(1.15);
      audio.playStadiumHorn();
      cameraCtrl.setReplayMode('bowler');
      cameraCtrl.shake(0.45);
      cameraCtrl.punchFov(7.5);
      particles.emitConfetti(new THREE.Vector3(ballPos.x * 0.5, 8.5, Math.min(2, ballPos.z * 0.5)), 85, camera.position);
      particles.emitConfetti(new THREE.Vector3(0, 6.2, -10), 45, camera.position);
      particles.emitHitSparks(new THREE.Vector3(-12, 9.5, -24), 'PERFECT');
      particles.emitHitSparks(new THREE.Vector3(12, 9.5, -24), 'PERFECT');
      const sub = peakHeight > 0
        ? `${lastShotDistance}M · ${peakHeight}M HIGH · ${lastShotSpeedKph} KPH`
        : `${lastShotDistance}M · ${lastShotSpeedKph} KPH`;
      hud.showBanner('SIX!', 'six', sub);
      setPhase(STATES.BALL_DEAD);
      return;
    }

    if (res.outcome === 'FOUR') {
      recordBallResult({ symbol: '4', runs: 4, isWicket: false, outcome: 'FOUR', isBoundary: true });
      recordShotEntry('FOUR', 4, false, lastShotDistance);
      showDeliveryPitchMap('FOUR', false);
      umpireSignal = 'four';
      trailColor = CONFIG.COLORS.trailFour;
      trailComet = false;
      stadium.triggerCrowdCheer(0.75);
      audio.playCrowdCheer(0.75);
      cameraCtrl.shake(0.28);
      cameraCtrl.punchFov(4.2);
      particles.emitConfetti(new THREE.Vector3(ballPos.x * 0.65, 6.0, Math.min(2, ballPos.z * 0.65)), 50, camera.position);
      hud.showBanner('FOUR!', 'four', `${lastShotDistance}M · ${lastShotSpeedKph} KPH`);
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
      recordBallResult({ symbol: String(runs), runs, isWicket: false, outcome: 'RUN' });
      recordShotEntry('RUN', runs, false, lastShotDistance);
      showDeliveryPitchMap(String(runs), false);
      stadium.triggerCrowdCheer(runs >= 2 ? 0.45 : 0.25);
      if (runs >= 2) audio.playCrowdCheer(0.4);
      const label = runs === 1 ? '1 RUN' : `${runs} RUNS`;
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
        state.won = targetMet;
        setPhase(STATES.MATCH_OVER);
        clearBallVisuals();
        bowling.reset();
        const strikeRate = state.ballsBowled > 0 ? (state.score / state.ballsBowled) * 100 : 0;
        const longestSix = shotLog.reduce(
          (maxDist, s) => (s.outcome === 'SIX' && s.distance > maxDist ? s.distance : maxDist),
          0
        );
        recordMatchStats({
          score: state.score,
          fours: state.stats.fours || 0,
          sixes: state.stats.sixes || 0,
          won: targetMet,
          longestSix,
          strikeRate,
        });
        const updatedCareerShots = saveCareerShots(shotLog);
        hawkeye.setCareerShots(updatedCareerShots);
        stadium.updateScoreboard(state);
        hud.render(state, { delivery: null });
        hud.showMatchOver(state);
        if (targetMet) {
          stadium.triggerCrowdCheer(1.0);
          audio.playCrowdCheer(1.0);
          audio.playOverChime();
          particles.emitConfetti(new THREE.Vector3(0, 7.5, -2), 100, camera.position);
          particles.emitConfetti(new THREE.Vector3(-10, 6.5, -8), 55, camera.position);
          particles.emitConfetti(new THREE.Vector3(10, 6.5, -8), 55, camera.position);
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
      const timingLabel = result.isEdge ? `${q} · EDGE` : (q === 'PERFECT' ? 'PERFECT!' : q);
      hud.showTiming(timingLabel, q, result.timingErrorMs);
      if (result.isEdge) {
        audio.playEdgeSnick();
      }
      audio.playBatCrack(q);
      particles.emitHitSparks(result.impactPos, q);

      const isLoft = state.shotType === 'loft';
      if (q === 'PERFECT') {
        hitStopTimer = TIMING.hitStopPerfect;
        if (isLoft) {
          slowMoTimer = 0.65;
          slowMoTarget = 0.55;
        }
        cameraCtrl.shake(isLoft ? 0.36 : 0.28);
        cameraCtrl.punchFov(isLoft ? 6.5 : 4.5);
        trailColor = isLoft ? CONFIG.COLORS.trailSix : CONFIG.COLORS.trailFour;
        trailComet = isLoft;
      } else if (q === 'GOOD') {
        cameraCtrl.shake(isLoft ? 0.22 : 0.16);
        cameraCtrl.punchFov(isLoft ? 3.5 : 2.2);
        trailColor = state.shotType === 'defend' ? CONFIG.COLORS.trailDefend : (isLoft ? CONFIG.COLORS.trailSix : CONFIG.COLORS.trailDefault);
        trailComet = isLoft;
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
  bus.on('ui:toggleLighting', () => cycleTimeOfDay());
  bus.on('ui:shotType', (type) => setShotType(type));
  bus.on('ui:mode', (mode) => {
    if (!CONFIG.MODES[mode]) return;
    audio.unlock();
    audio.playClick();
    state.mode = mode;
    const modeCfg = CONFIG.MODES[mode];
    state.totalBalls = modeCfg.totalBalls;
    state.target = modeCfg.target;
    state.maxWickets = modeCfg.maxWickets;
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
    const cfg = CONFIG.DIFFICULTY[next];
    hud.showBanner(`${cfg.label.toUpperCase()} MODE`, 'info', cfg.tagline || 'DIFFICULTY [K]');
    hud.render(state, buildHudExtra());
  }

  bus.on('ui:difficulty', (diff) => {
    if (!CONFIG.DIFFICULTY[diff]) return;
    audio.unlock();
    audio.playClick();
    state.difficulty = diff;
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

    if (code === 'KeyA' || code === 'ArrowLeft') {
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

  // --- Pointer Controls on Canvas ---
  canvas.addEventListener('pointerdown', (e) => {
    audio.unlock();
    if (state.phase === STATES.TITLE || state.phase === STATES.MATCH_OVER) return;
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
  }
  window.addEventListener('resize', handleResize);

  // --- Main Animation Loop ---
  function tick(now) {
    requestAnimationFrame(tick);

    const rawDt = Math.min((now - lastFrameTime) / 1000, TIMING.maxDt);
    lastFrameTime = now;
    const safeDt = Math.max(0.0001, rawDt);

    // Hit-stop freeze frame (still shake & render for maximum crunch!)
    let simDt = safeDt;
    if (hitStopTimer > 0) {
      hitStopTimer -= safeDt;
      simDt = 0;
    } else {
      elapsed += safeDt;
    }

    // Smooth Aim updates
    if (getAimArrowVisible() && simDt > 0) {
      if (keys.left) {
        state.aimAngle = Math.max(-TIMING.maxAimAngle, state.aimAngle - AIM_SPEED * simDt);
      } else if (keys.right) {
        state.aimAngle = Math.min(TIMING.maxAimAngle, state.aimAngle + AIM_SPEED * simDt);
      } else if (pointerMovedRecently) {
        state.aimAngle += (pointerAimTarget - state.aimAngle) * Math.min(1, simDt * 8);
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
      phaseTimer += simDt;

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
          comet: trailComet || (state.shotType === 'loft' && ballSystem.state.vel.y > 7.2),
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
    batting.updateAimArrow(state.aimAngle, state.shotType, getAimArrowVisible(), elapsed, state.phase);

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
