import { CONFIG } from './config.js';

function computeScaledTarget(modeCfg, diffKey) {
  if (modeCfg.target == null || !Number.isFinite(modeCfg.target)) return null;
  const scale = CONFIG.DIFFICULTY?.[diffKey]?.targetScale ?? 1.0;
  return Math.max(6, Math.round(modeCfg.target * scale));
}

function createFreshStats() {
  return {
    fours: 0,
    sixes: 0,
    dots: 0,
    bestShotDist: 0,
    bestShotSpeed: 0,
    streak: 0,
    bestStreak: 0,
    maxCombo: 0,
    perfectHits: 0,
    bullseyeHits: 0,
    sixStreak: 0,
    bestSixStreak: 0,
    blazeCount: 0,
  };
}

/**
 * Create a fresh mutable game state object.
 */
export function createGameState(initialMode = 'two', initialDifficulty = 'chill') {
  const modeCfg = CONFIG.MODES[initialMode] || CONFIG.MODES.two;
  const diffKey = CONFIG.DIFFICULTY[initialDifficulty] ? initialDifficulty : 'chill';

  return {
    phase: CONFIG.STATES.TITLE,
    mode: modeCfg.id,
    difficulty: diffKey,

    score: 0,
    arcadeScore: 0,
    wickets: 0,
    maxWickets: modeCfg.maxWickets,
    ballsBowled: 0,
    totalBalls: modeCfg.totalBalls,
    target: computeScaledTarget(modeCfg, diffKey),

    currentOverHistory: [],
    allBallsHistory: [],

    shotType: 'drive',
    aimAngle: 0, // 0 = straight down pitch, + = off side (+X), - = leg side (-X)

    lastDelivery: null,
    lastOutcome: null,
    timingResult: null,

    // Dopamine & Competitive momentum state
    combo: 0,
    hype: 0, // 0..100
    blazeBallsLeft: 0, // >0 = BLAZE MODE active
    isClutch: false,
    bonusZone: {
      active: true,
      centerAngle: 0.42,
      halfWidth: CONFIG.BONUS_ZONE.halfWidthRad,
    },

    stats: createFreshStats(),

    cameraMode: 'broadcast', // 'broadcast' | 'close'
    muted: false,
    won: null, // null | true | false
  };
}

/**
 * Reset match-specific fields in place while preserving user preferences
 * (cameraMode, muted, chosen mode/difficulty unless overridden).
 */
export function resetMatchState(state, mode = state.mode, difficulty = state.difficulty) {
  const modeCfg = CONFIG.MODES[mode] || CONFIG.MODES.two;
  const diffKey = CONFIG.DIFFICULTY[difficulty] ? difficulty : 'chill';

  state.phase = CONFIG.STATES.READY;
  state.mode = modeCfg.id;
  state.difficulty = diffKey;

  state.score = 0;
  state.arcadeScore = 0;
  state.wickets = 0;
  state.maxWickets = modeCfg.maxWickets;
  state.ballsBowled = 0;
  state.totalBalls = modeCfg.totalBalls;
  state.target = computeScaledTarget(modeCfg, diffKey);

  state.currentOverHistory = [];
  state.allBallsHistory = [];

  state.shotType = 'drive';
  state.aimAngle = 0;

  state.lastDelivery = null;
  state.lastOutcome = null;
  state.timingResult = null;

  state.combo = 0;
  state.hype = 0;
  state.blazeBallsLeft = 0;
  state.isClutch = false;
  state.bonusZone = {
    active: true,
    centerAngle: (Math.random() < 0.5 ? -1 : 1) * (0.28 + Math.random() * 0.55),
    halfWidth: CONFIG.BONUS_ZONE.halfWidthRad,
  };

  state.stats = createFreshStats();

  state.won = null;
  return state;
}

/**
 * Updates target when user switches mode/difficulty on the menu.
 */
export function syncModeTarget(state) {
  const modeCfg = CONFIG.MODES[state.mode] || CONFIG.MODES.two;
  state.totalBalls = modeCfg.totalBalls;
  state.maxWickets = modeCfg.maxWickets;
  state.target = computeScaledTarget(modeCfg, state.difficulty);
}

/**
 * Derived match helpers safe to call from HUD or game loop.
 */
export function getBallsRemaining(state) {
  if (!Number.isFinite(state.totalBalls)) return Infinity;
  return Math.max(0, state.totalBalls - state.ballsBowled);
}

export function getRunsNeeded(state) {
  if (state.target == null || !Number.isFinite(state.target)) return null;
  return Math.max(0, state.target - state.score);
}

export function formatOvers(ballsBowled) {
  const completed = Math.floor(ballsBowled / 6);
  const rem = ballsBowled % 6;
  return `${completed}.${rem}`;
}

export function getComboMultiplier(state) {
  const c = Math.max(0, state?.combo || 0);
  if (c >= 7) return 5;
  if (c >= 5) return 4;
  if (c >= 3) return 3;
  if (c >= 2) return 2;
  return 1;
}

export function getRequiredRunRate(state) {
  const needed = getRunsNeeded(state);
  const rem = getBallsRemaining(state);
  if (needed == null || !Number.isFinite(rem) || rem <= 0) return null;
  return (needed / rem) * 6;
}

export function getWinProbability(state) {
  const needed = getRunsNeeded(state);
  const rem = getBallsRemaining(state);
  if (needed == null || !Number.isFinite(rem)) return null;
  if (needed <= 0) return 100;
  if (rem <= 0 || state.wickets >= state.maxWickets) return 0;

  const rrr = (needed / rem) * 6;
  const wktsLeft = Math.max(0, state.maxWickets - state.wickets);
  const wktRatio = state.maxWickets > 0 ? wktsLeft / state.maxWickets : 1;
  // Benchmark comfortable scoring rate ~14 RPO in arcade cricket
  const rateScore = (15.5 - rrr) * 5.2;
  const wktBoost = (wktRatio - 0.45) * 28;
  const blazeBoost = (state.blazeBallsLeft || 0) > 0 ? 12 : 0;
  const raw = 54 + rateScore + wktBoost + blazeBoost;
  return Math.max(4, Math.min(97, Math.round(raw)));
}

export function isClutchSituation(state) {
  if (state.mode === 'free') return false;
  if (state.mode === 'survival') {
    return state.score >= 24 || (state.blazeBallsLeft || 0) > 0;
  }
  const needed = getRunsNeeded(state);
  const rem = getBallsRemaining(state);
  if (needed == null || needed <= 0) return false;
  const lastWicket = Number.isFinite(state.maxWickets) && state.maxWickets - state.wickets <= 1;
  const finalBalls = Number.isFinite(rem) && rem <= 4;
  const tightFinish = needed <= 12 && Number.isFinite(rem) && rem <= 5;
  return lastWicket || finalBalls || tightFinish;
}

export function computeMatchGrade(state) {
  const balls = Math.max(1, state.ballsBowled || 0);
  const sr = (state.score / balls) * 100;
  const boundaries = (state.stats?.fours || 0) + (state.stats?.sixes || 0);
  const bullseyes = state.stats?.bullseyeHits || 0;
  const perfects = state.stats?.perfectHits || 0;
  const won = state.won === true;

  let pts = 0;
  if (won) pts += 40;
  if (state.mode === 'survival' || state.mode === 'free') {
    pts += Math.min(50, state.score * 0.9);
  }
  pts += Math.min(35, sr * 0.14);
  pts += Math.min(18, boundaries * 3.2);
  pts += Math.min(12, bullseyes * 6);
  pts += Math.min(12, perfects * 2.5);

  if (pts >= 92) return { grade: 'S+', color: '#ffe17d', label: 'UNREAL KNOCK' };
  if (pts >= 78) return { grade: 'S', color: '#ffc83d', label: 'WORLD CLASS' };
  if (pts >= 62) return { grade: 'A', color: '#20c997', label: 'CLUTCH FORM' };
  if (pts >= 45) return { grade: 'B', color: '#38bdf8', label: 'SOLID KNOCK' };
  return { grade: 'C', color: '#cbd5e1', label: 'WARMING UP' };
}
