/**
 * LocalStorage-backed career stats & shot history persistence for SUNNY SIX.
 * All storage access is wrapped safely in try/catch for private/restricted browsers.
 */

import { CONFIG } from './config.js';

const STATS_KEY = 'sunnySix.careerStats.v1';
const SHOTS_KEY = 'sunnySix.careerShots.v1';
const BOARD_KEY = 'sunnySix.leaderboard.v1';
const MAX_CAREER_SHOTS = 160;
const MAX_BOARD_ENTRIES = 8;

const SEEDED_RIVALS = {
  super: [
    { name: 'SKY-360', runs: 28, points: 540, sr: 466.7, diff: 'legend', isRival: true },
    { name: 'ABD-MR360', runs: 24, points: 420, sr: 400.0, diff: 'pro', isRival: true },
    { name: 'MAXI-SHOW', runs: 20, points: 310, sr: 333.3, diff: 'pro', isRival: true },
    { name: 'HITMAN-45', runs: 16, points: 220, sr: 266.7, diff: 'chill', isRival: true },
  ],
  two: [
    { name: 'VK-CHASE', runs: 54, points: 1180, sr: 450.0, diff: 'legend', isRival: true },
    { name: 'SKY-360', runs: 46, points: 890, sr: 383.3, diff: 'pro', isRival: true },
    { name: 'RUSSELL-M', runs: 38, points: 640, sr: 316.7, diff: 'pro', isRival: true },
    { name: 'GILL-77', runs: 30, points: 430, sr: 250.0, diff: 'chill', isRival: true },
  ],
  five: [
    { name: 'ABD-MR360', runs: 122, points: 2640, sr: 406.7, diff: 'legend', isRival: true },
    { name: 'HITMAN-45', runs: 104, points: 1920, sr: 346.7, diff: 'pro', isRival: true },
    { name: 'BUTTLER', runs: 86, points: 1380, sr: 286.7, diff: 'pro', isRival: true },
    { name: 'KL-CLASS', runs: 68, points: 920, sr: 226.7, diff: 'chill', isRival: true },
  ],
  survival: [
    { name: 'VK-CHASE', runs: 76, points: 1850, sr: 345.5, diff: 'legend', isRival: true },
    { name: 'DHONI-07', runs: 58, points: 1220, sr: 290.0, diff: 'pro', isRival: true },
    { name: 'HEAD-62', runs: 42, points: 780, sr: 262.5, diff: 'pro', isRival: true },
    { name: 'PANT-17', runs: 26, points: 410, sr: 216.7, diff: 'chill', isRival: true },
  ],
  free: [
    { name: 'GAYLE-333', runs: 96, points: 2100, sr: 380.0, diff: 'pro', isRival: true },
    { name: 'POLLARD', runs: 64, points: 1180, sr: 320.0, diff: 'chill', isRival: true },
    { name: 'POORAN', runs: 40, points: 620, sr: 266.7, diff: 'chill', isRival: true },
  ],
};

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
    trophies: 0,
    bestArcadeScore: 0,
    bestSurvivalScore: 0,
    totalBullseyes: 0,
    totalPerfects: 0,
    winStreak: 0,
    bestWinStreak: 0,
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
 * Returns rank tier and progress toward next tier for a given trophy count.
 */
export function getRankInfo(trophies = 0) {
  const ranks = CONFIG.RANKS || [
    { id: 'rookie', title: 'Street Rookie', minTrophies: 0, color: '#94a3b8', icon: '★' },
  ];
  const t = Math.max(0, Math.round(toFiniteNumber(trophies, 0)));
  let current = ranks[0];
  let next = null;
  for (let i = 0; i < ranks.length; i++) {
    if (t >= ranks[i].minTrophies) {
      current = ranks[i];
      next = ranks[i + 1] || null;
    }
  }
  const progress = next
    ? Math.max(0, Math.min(1, (t - current.minTrophies) / Math.max(1, next.minTrophies - current.minTrophies)))
    : 1;
  return { current, next, trophies: t, progress };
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
      trophies: Math.max(0, Math.round(toFiniteNumber(parsed.trophies, 0))),
      bestArcadeScore: Math.max(0, Math.round(toFiniteNumber(parsed.bestArcadeScore, 0))),
      bestSurvivalScore: Math.max(0, Math.round(toFiniteNumber(parsed.bestSurvivalScore, 0))),
      totalBullseyes: Math.max(0, Math.round(toFiniteNumber(parsed.totalBullseyes, 0))),
      totalPerfects: Math.max(0, Math.round(toFiniteNumber(parsed.totalPerfects, 0))),
      winStreak: Math.max(0, Math.round(toFiniteNumber(parsed.winStreak, 0))),
      bestWinStreak: Math.max(0, Math.round(toFiniteNumber(parsed.bestWinStreak, 0))),
    };
  } catch {
    return defaults;
  }
}

/**
 * Records a completed match into career stats, persists to localStorage, and returns updated stats + trophy delta.
 */
export function recordMatchStats({
  score = 0,
  arcadeScore = 0,
  fours = 0,
  sixes = 0,
  won = false,
  longestSix = 0,
  strikeRate = 0,
  mode = 'two',
  difficulty = 'chill',
  bullseyes = 0,
  perfects = 0,
} = {}) {
  const current = loadCareerStats();

  const matchScore = Math.max(0, Math.round(toFiniteNumber(score, 0)));
  const matchArcade = Math.max(0, Math.round(toFiniteNumber(arcadeScore, 0)));
  const matchFours = Math.max(0, Math.round(toFiniteNumber(fours, 0)));
  const matchSixes = Math.max(0, Math.round(toFiniteNumber(sixes, 0)));
  const matchLongestSix = Math.max(0, Math.round(toFiniteNumber(longestSix, 0)));
  const matchStrikeRate = Math.max(0, Math.round(toFiniteNumber(strikeRate, 0) * 10) / 10);
  const matchBullseyes = Math.max(0, Math.round(toFiniteNumber(bullseyes, 0)));
  const matchPerfects = Math.max(0, Math.round(toFiniteNumber(perfects, 0)));

  const diffMult = CONFIG.DIFFICULTY?.[difficulty]?.pointsMult ?? 1.0;
  const trophyGain = Math.max(
    10,
    Math.round(
      ((won ? 85 : 22) + matchScore * 1.4 + matchSixes * 12 + matchBullseyes * 18 + matchPerfects * 5) *
        diffMult
    )
  );

  const nextWinStreak = won ? current.winStreak + 1 : 0;
  const isNewBestScore = matchScore > current.bestScore && matchScore > 0;
  const isNewBestArcade = matchArcade > current.bestArcadeScore && matchArcade > 0;

  const updated = {
    matches: current.matches + 1,
    wins: current.wins + (won ? 1 : 0),
    totalRuns: current.totalRuns + matchScore,
    totalFours: current.totalFours + matchFours,
    totalSixes: current.totalSixes + matchSixes,
    bestScore: Math.max(current.bestScore, matchScore),
    longestSix: Math.max(current.longestSix, matchLongestSix),
    bestStrikeRate: Math.max(current.bestStrikeRate, matchStrikeRate),
    trophies: current.trophies + trophyGain,
    bestArcadeScore: Math.max(current.bestArcadeScore, matchArcade),
    bestSurvivalScore: mode === 'survival'
      ? Math.max(current.bestSurvivalScore, matchScore)
      : current.bestSurvivalScore,
    totalBullseyes: current.totalBullseyes + matchBullseyes,
    totalPerfects: current.totalPerfects + matchPerfects,
    winStreak: nextWinStreak,
    bestWinStreak: Math.max(current.bestWinStreak, nextWinStreak),
  };

  const store = getStorage();
  if (store) {
    try {
      store.setItem(STATS_KEY, JSON.stringify(updated));
    } catch {
      // Ignore quota/security errors in restricted environments
    }
  }

  return {
    stats: updated,
    trophyGain,
    isNewBestScore,
    isNewBestArcade,
    prevRank: getRankInfo(current.trophies).current,
    newRank: getRankInfo(updated.trophies).current,
  };
}

/**
 * Loads combined rival + player leaderboard for a mode, sorted by arcade points then runs.
 */
export function loadLeaderboard(mode = 'two') {
  const modeKey = SEEDED_RIVALS[mode] ? mode : 'two';
  const rivals = (SEEDED_RIVALS[modeKey] || []).map((r) => ({ ...r, isPlayer: false }));
  const store = getStorage();
  let saved = [];
  if (store) {
    try {
      const raw = store.getItem(BOARD_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed[modeKey])) {
          saved = parsed[modeKey].map((e) => ({
            name: String(e.name || 'YOU'),
            runs: Math.max(0, Math.round(toFiniteNumber(e.runs, 0))),
            points: Math.max(0, Math.round(toFiniteNumber(e.points, 0))),
            sr: Math.max(0, Math.round(toFiniteNumber(e.sr, 0) * 10) / 10),
            diff: String(e.diff || 'chill'),
            isRival: false,
            isPlayer: true,
            ts: toFiniteNumber(e.ts, 0),
          }));
        }
      }
    } catch {
      saved = [];
    }
  }

  return rivals
    .concat(saved)
    .sort((a, b) => (b.points - a.points) || (b.runs - a.runs))
    .slice(0, MAX_BOARD_ENTRIES);
}

/**
 * Records a player match score onto the mode's leaderboard and returns the new board + rank position (1-based or null).
 */
export function recordLeaderboardEntry(mode = 'two', { runs = 0, points = 0, sr = 0, diff = 'chill' } = {}) {
  const modeKey = SEEDED_RIVALS[mode] ? mode : 'two';
  const entry = {
    name: 'YOU',
    runs: Math.max(0, Math.round(toFiniteNumber(runs, 0))),
    points: Math.max(0, Math.round(toFiniteNumber(points, 0))),
    sr: Math.max(0, Math.round(toFiniteNumber(sr, 0) * 10) / 10),
    diff: String(diff || 'chill'),
    isRival: false,
    isPlayer: true,
    ts: Date.now(),
  };

  const store = getStorage();
  if (store && (entry.runs > 0 || entry.points > 0)) {
    try {
      const raw = store.getItem(BOARD_KEY);
      const all = raw ? JSON.parse(raw) : {};
      const list = Array.isArray(all[modeKey]) ? all[modeKey] : [];
      list.push(entry);
      list.sort((a, b) => (b.points - a.points) || (b.runs - a.runs));
      all[modeKey] = list.slice(0, 6);
      store.setItem(BOARD_KEY, JSON.stringify(all));
    } catch {
      // Ignore storage errors
    }
  }

  const board = loadLeaderboard(modeKey);
  const rankIdx = board.findIndex((item) => item.isPlayer && item.ts === entry.ts);
  return {
    board,
    rank: rankIdx >= 0 ? rankIdx + 1 : null,
    entry,
  };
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
      store.removeItem(BOARD_KEY);
    } catch {
      // Ignore security errors in restricted environments
    }
  }
  return createDefaultStats();
}
