import { CONFIG } from './config.js';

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
    wickets: 0,
    maxWickets: modeCfg.maxWickets,
    ballsBowled: 0,
    totalBalls: modeCfg.totalBalls,
    target: modeCfg.target,

    currentOverHistory: [],
    allBallsHistory: [],

    shotType: 'drive',
    aimAngle: 0, // 0 = straight down pitch, + = off side (+X), - = leg side (-X)

    lastDelivery: null,
    lastOutcome: null,
    timingResult: null,

    stats: {
      fours: 0,
      sixes: 0,
      dots: 0,
      bestShotDist: 0,
      bestShotSpeed: 0,
      streak: 0,
    },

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
  state.wickets = 0;
  state.maxWickets = modeCfg.maxWickets;
  state.ballsBowled = 0;
  state.totalBalls = modeCfg.totalBalls;
  state.target = modeCfg.target;

  state.currentOverHistory = [];
  state.allBallsHistory = [];

  state.shotType = 'drive';
  state.aimAngle = 0;

  state.lastDelivery = null;
  state.lastOutcome = null;
  state.timingResult = null;

  state.stats = {
    fours: 0,
    sixes: 0,
    dots: 0,
    bestShotDist: 0,
    bestShotSpeed: 0,
    streak: 0,
  };

  state.won = null;
  return state;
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
