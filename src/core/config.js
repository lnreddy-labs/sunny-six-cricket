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
    // Turf & terrain
    turfLight: 0x3ea84f,
    turfDark: 0x2f8f3f,
    turfDeep: 0x236f32,
    turfApron: 0x297c38,
    pitchClay: 0xd9be8a,
    pitchWear: 0xc4a46e,
    pitchCrease: 0xf8f6ed,
    innerRingLine: 0xf5f5e9,

    // Boundary & stadium accents
    ropeCoral: 0xff6b57,
    ropeWhite: 0xfdf8ee,
    stadiumCream: 0xf4ead4,
    stadiumNavy: 0x162744,
    stadiumRoof: 0x223b63,
    stadiumAmber: 0xf5a623,
    stadiumTeal: 0x1e8fa3,
    wood: 0xe6c38d,
    woodDark: 0x9c6d3b,

    // Teams & kit
    batterPrimary: 0x1e56d9,   // Royal blue
    batterSecondary: 0x143891,
    batterGold: 0xffc93c,      // Gold trim
    batterPad: 0xfaf7f0,
    bowlerPrimary: 0xd9383a,   // Crimson
    bowlerSecondary: 0x961f22,
    bowlerWhite: 0xf7f5f0,
    umpireCoat: 0x223047,
    umpireHat: 0xfaf6ec,
    skinTones: [0xf1c29b, 0xd99b72, 0xb5744c, 0x8d5524, 0xe8b896],

    // Ball
    ballCrimson: 0xc82333,
    ballSeam: 0xfaf3e0,
    trailDefault: 0xffdf7a,
    trailSix: 0xff7b29,
    trailFour: 0x38d9ff,
    trailDefend: 0x9be5a8,

    // Sky & golden-hour atmosphere
    skyTop: 0x2b85d9,
    skyMid: 0x73c2f5,
    skyHorizon: 0xffd18d,
    sunGlow: 0xfff0b5,
    sunColor: 0xffe4a8,
    hemiSky: 0x9bd3ff,
    hemiGround: 0x4b7f36,
    fogColor: 0xf2cfa0,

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
    two: {
      id: 'two',
      label: '2 Overs',
      overs: 2,
      totalBalls: 12,
      target: 28,
      maxWickets: 5,
      freeHit: false,
    },
    five: {
      id: 'five',
      label: '5 Overs',
      overs: 5,
      totalBalls: 30,
      target: 64,
      maxWickets: 5,
      freeHit: false,
    },
    free: {
      id: 'free',
      label: 'Free Hit',
      overs: Infinity,
      totalBalls: Infinity,
      target: null,
      maxWickets: Infinity,
      freeHit: true,
    },
  },

  DIFFICULTY: {
    chill: {
      id: 'chill',
      label: 'Chill',
      speedScale: 0.88,
      swingScale: 0.65,
      timingWindowScale: 1.25,
      fielderSpeedScale: 0.85,
    },
    pro: {
      id: 'pro',
      label: 'Pro',
      speedScale: 1.12,
      swingScale: 1.25,
      timingWindowScale: 0.82,
      fielderSpeedScale: 1.15,
    },
  },

  SHOT_TYPES: ['drive', 'loft', 'defend'],

  TIMING: {
    maxAimAngle: 1.15, // radians (~66 deg each side)
    readyDelay: 0.95,
    deadDelay: 1.45,
    wicketDelay: 1.9,
    overDelay: 2.1,
    hitStopPerfect: 0.06,
    hitStopWicket: 0.09,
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
