/**
 * LocalStorage-backed career stats & shot history persistence for SUNNY SIX.
 * All storage access is wrapped safely in try/catch for private/restricted browsers.
 */

const STATS_KEY = 'sunnySix.careerStats.v1';
const SHOTS_KEY = 'sunnySix.careerShots.v1';
const MAX_CAREER_SHOTS = 160;

function createDefaultStats() {
  return {
    matches: 0,
    wins: 0,
    totalRuns: 0,
    totalFours: 0,
    totalSixes: 0,
    bestScore: 0,
    longestSix: 0,
    bestStrikeRate: 0,
  };
}

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof localStorage !== 'undefined' && localStorage) {
      return localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function toFiniteNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function sanitizeShot(shot) {
  if (!shot || typeof shot !== 'object') return null;
  return {
    angle: toFiniteNumber(shot.angle, 0),
    distance: Math.max(0, toFiniteNumber(shot.distance, 0)),
    runs: Math.max(0, Math.round(toFiniteNumber(shot.runs, 0))),
    outcome: typeof shot.outcome === 'string' ? shot.outcome : String(shot.outcome ?? ''),
    isWicket: Boolean(shot.isWicket),
  };
}

/**
 * Loads aggregate career stats, returning clean defaults if unavailable.
 */
export function loadCareerStats() {
  const defaults = createDefaultStats();
  const store = getStorage();
  if (!store) return defaults;

  try {
    const raw = store.getItem(STATS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;

    return {
      matches: Math.max(0, Math.round(toFiniteNumber(parsed.matches, 0))),
      wins: Math.max(0, Math.round(toFiniteNumber(parsed.wins, 0))),
      totalRuns: Math.max(0, Math.round(toFiniteNumber(parsed.totalRuns, 0))),
      totalFours: Math.max(0, Math.round(toFiniteNumber(parsed.totalFours, 0))),
      totalSixes: Math.max(0, Math.round(toFiniteNumber(parsed.totalSixes, 0))),
      bestScore: Math.max(0, Math.round(toFiniteNumber(parsed.bestScore, 0))),
      longestSix: Math.max(0, Math.round(toFiniteNumber(parsed.longestSix, 0))),
      bestStrikeRate: Math.max(0, Math.round(toFiniteNumber(parsed.bestStrikeRate, 0) * 10) / 10),
    };
  } catch {
    return defaults;
  }
}

/**
 * Records a completed match into career stats, persists to localStorage, and returns updated stats.
 */
export function recordMatchStats({
  score = 0,
  fours = 0,
  sixes = 0,
  won = false,
  longestSix = 0,
  strikeRate = 0,
} = {}) {
  const current = loadCareerStats();

  const matchScore = Math.max(0, Math.round(toFiniteNumber(score, 0)));
  const matchFours = Math.max(0, Math.round(toFiniteNumber(fours, 0)));
  const matchSixes = Math.max(0, Math.round(toFiniteNumber(sixes, 0)));
  const matchLongestSix = Math.max(0, Math.round(toFiniteNumber(longestSix, 0)));
  const matchStrikeRate = Math.max(0, Math.round(toFiniteNumber(strikeRate, 0) * 10) / 10);

  const updated = {
    matches: current.matches + 1,
    wins: current.wins + (won ? 1 : 0),
    totalRuns: current.totalRuns + matchScore,
    totalFours: current.totalFours + matchFours,
    totalSixes: current.totalSixes + matchSixes,
    bestScore: Math.max(current.bestScore, matchScore),
    longestSix: Math.max(current.longestSix, matchLongestSix),
    bestStrikeRate: Math.max(current.bestStrikeRate, matchStrikeRate),
  };

  const store = getStorage();
  if (store) {
    try {
      store.setItem(STATS_KEY, JSON.stringify(updated));
    } catch {
      // Ignore quota/security errors in restricted environments
    }
  }

  return updated;
}

/**
 * Loads saved career shot records (up to 160 most recent).
 */
export function loadCareerShots() {
  const store = getStorage();
  if (!store) return [];

  try {
    const raw = store.getItem(SHOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeShot).filter(Boolean).slice(-MAX_CAREER_SHOTS);
  } catch {
    return [];
  }
}

/**
 * Appends new shots to career history, caps at the 160 most recent, saves, and returns the array.
 */
export function saveCareerShots(shots = []) {
  const existing = loadCareerShots();
  const incoming = Array.isArray(shots) ? shots.map(sanitizeShot).filter(Boolean) : [];
  const combined = existing.concat(incoming).slice(-MAX_CAREER_SHOTS);

  const store = getStorage();
  if (store) {
    try {
      store.setItem(SHOTS_KEY, JSON.stringify(combined));
    } catch {
      // Ignore quota/security errors in restricted environments
    }
  }

  return combined;
}

/**
 * Clears stored career stats and shot history and returns fresh default stats.
 */
export function clearCareerStats() {
  const store = getStorage();
  if (store) {
    try {
      store.removeItem(STATS_KEY);
      store.removeItem(SHOTS_KEY);
    } catch {
      // Ignore security errors in restricted environments
    }
  }
  return createDefaultStats();
}
