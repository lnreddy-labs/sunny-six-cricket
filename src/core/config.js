/**
 * Central configuration for SUNNY SIX arcade cricket.
 *
 * Coordinate convention:
 * - Right-handed, Y-up.
 * - Pitch runs along the Z-axis.
 * - Looking from behind the batter (+Z) toward the bowler (-Z):
 *   +X = RIGHT (off side for a right-handed batter)
 *   -X = LEFT  (leg side for a right-handed batter)
 *   -Z = down the pitch toward the bowler
 *   +Z = behind the batter / wicketkeeper
 */
export const CONFIG = {
  PITCH: {
    length: 22,
    width: 3.4,
    creaseZ: 8.8,
    batterStumpZ: 10.06,
    bowlerStumpZ: -10.06,
    batterStandX: -0.35,
    batterStandZ: 9.0,
    bowlerRunupStartZ: -16.5,
    bowlerReleaseZ: -9.2,
    idealHitZ: 9.0,
    stumpSpacing: 0.14,
    stumpHeight: 0.85,
    stumpRadius: 0.025,
    bailLength: 0.15,
  },

  FIELD: {
    boundaryRadius: 52,
    innerCircleRadius: 22,
    groundRadius: 68,
    ballRadius: 0.065,
  },

  COLORS: {
    // Turf & terrain (authentic lush emerald stadium greens)
    turfLight: 0x3b7a36,
    turfDark: 0x2c6129,
    turfDeep: 0x1e471d,
    turfApron: 0x235221,
    pitchClay: 0xc8ae80,
    pitchWear: 0x9c8258,
    pitchCrease: 0xf4f2ea,
    innerRingLine: 0xf0eee4,

    // Boundary & stadium accents (broadcast navy, ivory, brushed gold)
    ropeCoral: 0x1b365d,
    ropeWhite: 0xebe6d9,
    stadiumCream: 0xd9d2c4,
    stadiumNavy: 0x132033,
    stadiumRoof: 0x1e2c40,
    stadiumAmber: 0xd49b2d,
    stadiumTeal: 0x1e5c6b,
    wood: 0xd2b07e,
    woodDark: 0x7d5830,

    // Teams & kit (rich authentic sportswear tones)
    batterPrimary: 0x173e91,   // Deep royal blue
    batterSecondary: 0x0e2861,
    batterGold: 0xe6b42c,      // Brushed gold trim
    batterPad: 0xf0ede6,
    bowlerPrimary: 0x9e1f24,   // Deep crimson
    bowlerSecondary: 0x691317,
    bowlerWhite: 0xeeece6,
    umpireCoat: 0x1c2738,
    umpireHat: 0xeeeae0,
    skinTones: [0xe6b58f, 0xc98c63, 0xa36640, 0x7a4822, 0xd9a784],

    // Ball (deep Dukes/Kookaburra cherry leather)
    ballCrimson: 0x8f121e,
    ballSeam: 0xede5cf,
    trailDefault: 0xffd970,
    trailSix: 0xff7b29,
    trailFour: 0x38d9ff,
    trailDefend: 0x9be5a8,

    // Sky & golden-hour atmospheric scattering
    skyTop: 0x1b4e8f,
    skyMid: 0x5694cf,
    skyHorizon: 0xf2c288,
    sunGlow: 0xffe8b0,
    sunColor: 0xffdaa0,
    hemiSky: 0x8ab8e6,
    hemiGround: 0x38572a,
    fogColor: 0xd9b892,

    // UI palette (CSS hex strings)
    UI: {
      navy: '#10203a',
      navyLight: '#1c345a',
      navyGlass: 'rgba(16, 32, 58, 0.84)',
      gold: '#ffc93c',
      goldBright: '#ffe17d',
      cream: '#fff9eb',
      coral: '#ff6b57',
      emerald: '#2ecc71',
      sky: '#56ccf2',
      crimson: '#e63946',
      muted: '#b5c7e3',
    },
  },

  STATES: {
    TITLE: 'TITLE',
    READY: 'READY',
    RUNUP: 'RUNUP',
    BALL_FLIGHT: 'BALL_FLIGHT',
    BALL_HIT: 'BALL_HIT',
    BALL_DEAD: 'BALL_DEAD',
    WICKET: 'WICKET',
    OVER_COMPLETE: 'OVER_COMPLETE',
    MATCH_OVER: 'MATCH_OVER',
  },

  MODES: {
    super: {
      id: 'super',
      label: 'Super Over',
      overs: 1,
      totalBalls: 6,
      target: 16,
      maxWickets: 2,
      freeHit: false,
      survival: false,
    },
    two: {
      id: 'two',
      label: '2 Overs',
      overs: 2,
      totalBalls: 12,
      target: 30,
      maxWickets: 5,
      freeHit: false,
      survival: false,
    },
    five: {
      id: 'five',
      label: '5 Overs',
      overs: 5,
      totalBalls: 30,
      target: 68,
      maxWickets: 5,
      freeHit: false,
      survival: false,
    },
    survival: {
      id: 'survival',
      label: 'Survival',
      overs: Infinity,
      totalBalls: Infinity,
      target: null,
      maxWickets: 1,
      freeHit: false,
      survival: true,
    },
    free: {
      id: 'free',
      label: 'Free Hit',
      overs: Infinity,
      totalBalls: Infinity,
      target: null,
      maxWickets: Infinity,
      freeHit: true,
      survival: false,
    },
  },

  DIFFICULTY: {
    rookie: {
      id: 'rookie',
      label: 'Rookie',
      tagline: 'Easy pace · Huge sweet spot · 0.8x PTS',
      color: '#2ecc71',
      speedScale: 0.78,
      swingScale: 0.40,
      timingWindowScale: 1.48,
      fielderSpeedScale: 0.75,
      pointsMult: 0.8,
      targetScale: 0.85,
    },
    chill: {
      id: 'chill',
      label: 'Chill',
      tagline: 'Smooth pace · Balanced swing · 1.0x PTS',
      color: '#38bdf8',
      speedScale: 0.88,
      swingScale: 0.65,
      timingWindowScale: 1.22,
      fielderSpeedScale: 0.86,
      pointsMult: 1.0,
      targetScale: 1.0,
    },
    pro: {
      id: 'pro',
      label: 'Pro',
      tagline: 'Quick pace · Sharp movement · 1.4x PTS',
      color: '#ffc83d',
      speedScale: 1.12,
      swingScale: 1.25,
      timingWindowScale: 0.84,
      fielderSpeedScale: 1.14,
      pointsMult: 1.4,
      targetScale: 1.15,
    },
    legend: {
      id: 'legend',
      label: 'Legend',
      tagline: 'Express pace · Razor sweet spot · 2.0x PTS',
      color: '#ff4d5a',
      speedScale: 1.26,
      swingScale: 1.62,
      timingWindowScale: 0.68,
      fielderSpeedScale: 1.28,
      pointsMult: 2.0,
      targetScale: 1.3,
    },
  },

  RANKS: [
    { id: 'rookie', title: 'Street Rookie', minTrophies: 0, color: '#94a3b8', icon: '★' },
    { id: 'club', title: 'Club Striker', minTrophies: 250, color: '#2ecc71', icon: '★★' },
    { id: 'state', title: 'State Star', minTrophies: 650, color: '#38bdf8', icon: '✦' },
    { id: 'captain', title: 'Pro Captain', minTrophies: 1300, color: '#ffc83d', icon: '♛' },
    { id: 'legend', title: 'World Legend', minTrophies: 2400, color: '#ff7b29', icon: '⚡' },
    { id: 'goat', title: 'Cricket GOAT', minTrophies: 4000, color: '#ff4d5a', icon: '👑' },
  ],

  BLAZE: {
    threshold: 100,
    durationBalls: 3,
    powerBoost: 1.065,
    sweetBoost: 1.16,
    pointsMult: 2.0,
  },

  BONUS_ZONE: {
    halfWidthRad: 0.28, // ~32 deg total glowing boundary arc
    minCenterRad: -0.92,
    maxCenterRad: 0.92,
    pointsMult: 2.0,
    hypeBonus: 28,
  },

  SHOT_TYPES: ['drive', 'loft', 'defend'],

  TIMING: {
    maxAimAngle: 1.15, // radians (~66 deg each side)
    readyDelay: 1.85,
    deadDelay: 1.65,
    wicketDelay: 2.05,
    overDelay: 2.1,
    hitStopPerfect: 0.072,
    hitStopWicket: 0.085,
    maxDt: 0.05,
  },

  PHYSICS: {
    gravity: 13.5,
    airDrag: 0.14,
    pitchRestitution: 0.62,
    turfRestitution: 0.42,
    turfRollingFriction: 2.1,
  },
};
