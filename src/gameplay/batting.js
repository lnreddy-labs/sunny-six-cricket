import * as THREE from 'three';

/**
 * Shared timing geometry so the HUD sweet-spot meter aligns 1:1 with physics.
 * - Release (z = bowlerReleaseZ) -> idealContactZ maps to [0.16 .. 0.78]
 * - idealContactZ -> pastStumpZ (stumps + 1.35m) maps to [0.78 .. 1.00]
 */
export const TIMING_CONSTANTS = {
  sweetSpotProgress: 0.78,
  releaseProgress: 0.16,
  idealContactZ: 8.75,
  maxPerfectZ: 9.25, // Hard cutoff: ball past batter crease can NEVER be PERFECT
  maxGoodZ: 9.75,    // Ball near stumps can at best be LATE
  maxHitZ: 10.18,    // Behind stumps = strict MISS
  meterPastZ: 11.45, // Right end of meter bar
  chill: {
    perfectHalfSec: 0.06,
    goodHalfSec: 0.13,
    edgeHalfSec: 0.215,
  },
  pro: {
    perfectHalfSec: 0.045,
    goodHalfSec: 0.1,
    edgeHalfSec: 0.175,
  },
};

const SHOT_VISUALS = {
  defend: {
    color: 0x38d9a9, // soft teal
    lengthScale: 0.6,
    opacity: 0.82,
    fanOpacity: 0.18,
  },
  drive: {
    color: 0x2ecc71, // bright emerald
    lengthScale: 1.02,
    opacity: 0.9,
    fanOpacity: 0.28,
  },
  loft: {
    color: 0xffb703, // fiery gold
    lengthScale: 1.44,
    opacity: 0.96,
    fanOpacity: 0.56,
  },
};

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

/**
 * Returns the exact timing window config for the current difficulty & Blaze state.
 */
export function getTimingWindow(state, config) {
  const diffKey = state?.difficulty && config?.DIFFICULTY?.[state.difficulty] ? state.difficulty : 'chill';
  const diffScale = config?.DIFFICULTY?.[diffKey]?.timingWindowScale ?? 1.0;
  const isBlaze = (state?.blazeBallsLeft || 0) > 0;
  const blazeBoost = isBlaze ? (config?.BLAZE?.sweetBoost ?? 1.16) : 1.0;

  // Base windows calibrated around 1.0 (chill = 1.22x, rookie = 1.48x, pro = 0.84x, legend = 0.68x)
  const perfectHalfSec = 0.052 * diffScale * blazeBoost;
  const goodHalfSec = 0.112 * diffScale * (isBlaze ? 1.08 : 1.0);
  const edgeHalfSec = 0.192 * Math.max(0.76, Math.min(1.3, diffScale));

  const releaseZ = config?.PITCH?.bowlerReleaseZ ?? -9.2;
  const distToIdeal = TIMING_CONSTANTS.idealContactZ - releaseZ;
  const spanProgress = TIMING_CONSTANTS.sweetSpotProgress - TIMING_CONSTANTS.releaseProgress;
  // Approximate progress delta using representative ball speed (~18 m/s) for meter band display
  const refSpeed = 18.0;
  return {
    sweetSpotProgress: TIMING_CONSTANTS.sweetSpotProgress,
    releaseProgress: TIMING_CONSTANTS.releaseProgress,
    idealContactZ: TIMING_CONSTANTS.idealContactZ,
    perfectHalfSec,
    goodHalfSec,
    edgeHalfSec,
    perfectHalfProgress: Math.min(0.135, (perfectHalfSec * refSpeed / distToIdeal) * spanProgress),
    goodHalfProgress: Math.min(0.235, (goodHalfSec * refSpeed / distToIdeal) * spanProgress),
  };
}

/**
 * Maps ball position along the pitch onto normalized meter progress [0..1],
 * matching SWEET_SPOT_PROGRESS (0.78) at idealContactZ (8.75m) 1:1.
 */
export function getTimingProgress(ballState, delivery, config) {
  if (!ballState || !ballState.active) return 0;
  const releaseZ = config?.PITCH?.bowlerReleaseZ ?? -9.2;
  const idealZ = TIMING_CONSTANTS.idealContactZ;
  const z = ballState.pos.z;

  if (z <= idealZ) {
    const t = THREE.MathUtils.clamp((z - releaseZ) / Math.max(0.01, idealZ - releaseZ), 0, 1);
    return TIMING_CONSTANTS.releaseProgress + t * (TIMING_CONSTANTS.sweetSpotProgress - TIMING_CONSTANTS.releaseProgress);
  }
  const past = THREE.MathUtils.clamp(
    (z - idealZ) / Math.max(0.01, TIMING_CONSTANTS.meterPastZ - idealZ),
    0,
    1
  );
  return TIMING_CONSTANTS.sweetSpotProgress + past * (1 - TIMING_CONSTANTS.sweetSpotProgress);
}

/**
 * Builds the sleek diegetic shot-aim arrow ribbon, chevron, and loft power-arc fan
 * on the ground near the batter.
 */
function createAimArrowMesh(scene, config) {
  const group = new THREE.Group();
  group.position.set(0, 0.032, config.PITCH.idealHitZ - 0.15);

  // Tapered ribbon shaft pointing along -Z
  const shaftShape = new THREE.Shape();
  shaftShape.moveTo(-0.11, 0.45);
  shaftShape.lineTo(0.11, 0.45);
  shaftShape.lineTo(0.085, 2.38);
  shaftShape.lineTo(0.28, 2.38);
  shaftShape.lineTo(0.0, 3.0);
  shaftShape.lineTo(-0.28, 2.38);
  shaftShape.lineTo(-0.085, 2.38);
  shaftShape.closePath();

  const arrowGeo = new THREE.ShapeGeometry(shaftShape);
  arrowGeo.rotateX(-Math.PI / 2);

  const arrowMat = new THREE.MeshBasicMaterial({
    color: 0x2ecc71,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  });
  const arrowMesh = new THREE.Mesh(arrowGeo, arrowMat);
  arrowMesh.renderOrder = 2;
  group.add(arrowMesh);

  // Secondary stylized chevron tucked inside the arrow for crisp readability
  const chevShape = new THREE.Shape();
  chevShape.moveTo(-0.28, 1.55);
  chevShape.lineTo(0.0, 2.04);
  chevShape.lineTo(0.28, 1.55);
  chevShape.lineTo(0.2, 1.42);
  chevShape.lineTo(0.0, 1.79);
  chevShape.lineTo(-0.2, 1.42);
  chevShape.closePath();

  const chevGeo = new THREE.ShapeGeometry(chevShape);
  chevGeo.rotateX(-Math.PI / 2);
  const chevMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -5,
  });
  const chevMesh = new THREE.Mesh(chevGeo, chevMat);
  chevMesh.position.y = 0.005;
  chevMesh.renderOrder = 3;
  group.add(chevMesh);

  // Subtle curved aim fan strip at batter's feet showing full shot arc
  const arcGeo = new THREE.RingGeometry(0.62, 0.74, 36, 1, Math.PI * 0.5 - 1.15, 2.3);
  arcGeo.rotateX(-Math.PI / 2);
  const arcMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const arcMesh = new THREE.Mesh(arcGeo, arcMat);
  arcMesh.position.y = 0.001;
  arcMesh.renderOrder = 1;
  group.add(arcMesh);

  // Outer golden LOFT power-arc ribbon (sweeps smoothly along aim angle)
  const powerArcGeo = new THREE.RingGeometry(3.55, 3.85, 24, 1, Math.PI * 0.5 - 0.36, 0.72);
  powerArcGeo.rotateX(-Math.PI / 2);
  const powerArcMat = new THREE.MeshBasicMaterial({
    color: 0xffc93c,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const powerArc = new THREE.Mesh(powerArcGeo, powerArcMat);
  powerArc.position.y = 0.002;
  powerArc.renderOrder = 1;
  group.add(powerArc);

  scene.add(group);
  return {
    group,
    arrowMesh,
    arrowMat,
    chevMesh,
    chevMat,
    arcMesh,
    arcMat,
    powerArc,
    powerArcMat,
  };
}

/**
 * Creates the batting timing & shot aim controller.
 */
export function createBattingController(scene, config) {
  const maxAim = config.TIMING?.maxAimAngle ?? 1.15;
  const arrow = createAimArrowMesh(scene, config);

  let currentAim = 0;
  let displayAim = 0;
  let currentShotType = 'drive';
  let displayLenScale = 1.0;

  function setAim(angle) {
    currentAim = THREE.MathUtils.clamp(angle, -maxAim, maxAim);
  }

  function setShotType(type) {
    if (SHOT_VISUALS[type]) {
      currentShotType = type;
    }
  }

  function updateAimArrow(aimAngle, shotType, visible, elapsed, phase = null, bonusZone = null, isBlaze = false) {
    if (typeof aimAngle === 'number') {
      currentAim = THREE.MathUtils.clamp(aimAngle, -maxAim, maxAim);
    }
    if (shotType && SHOT_VISUALS[shotType]) {
      currentShotType = shotType;
    }

    arrow.group.visible = Boolean(visible);
    if (!visible) return;

    // Smooth angle & scale interpolation
    displayAim += (currentAim - displayAim) * 0.28;
    const visual = SHOT_VISUALS[currentShotType] || SHOT_VISUALS.drive;
    displayLenScale += (visual.lengthScale - displayLenScale) * 0.22;

    // Positive aimAngle = off side (+X, RIGHT when facing -Z).
    arrow.arrowMesh.rotation.y = -displayAim;
    arrow.chevMesh.rotation.y = -displayAim;
    arrow.powerArc.rotation.y = -displayAim;

    const zoneTarget = typeof bonusZone?.aimCenter === 'number' ? bonusZone.aimCenter : bonusZone?.centerAngle;
    const inBonusZone = Boolean(
      bonusZone &&
      bonusZone.active &&
      Math.abs(currentAim - zoneTarget) <= (bonusZone.halfWidth || 0.28)
    );

    const isReady = phase === config.STATES?.READY;
    const pulseSpeed = inBonusZone ? 9.5 : isReady ? 6.2 : 4.8;
    const pulse = 1.0 + (inBonusZone ? 0.085 : isReady ? 0.065 : 0.04) * Math.sin(elapsed * pulseSpeed);
    const blazeLen = isBlaze ? 1.12 : 1.0;
    arrow.arrowMesh.scale.set(inBonusZone ? 1.16 : 1, 1, displayLenScale * blazeLen * pulse);
    arrow.chevMesh.scale.set(inBonusZone ? 1.16 : 1, 1, displayLenScale * blazeLen * pulse);
    arrow.chevMesh.position.z = -0.1 * Math.sin(elapsed * 6.5);

    const activeColor = isBlaze ? 0xff7b29 : inBonusZone ? 0xffe14d : visual.color;
    arrow.arrowMat.color.setHex(activeColor);
    arrow.arrowMat.opacity = Math.min(1, visual.opacity * (isReady ? 0.94 + 0.06 * Math.sin(elapsed * 6.2) : 0.88 + 0.12 * Math.sin(elapsed * 4.5)));
    arrow.arcMat.color.setHex(inBonusZone ? 0xffd43b : isReady ? activeColor : 0xffffff);
    arrow.arcMat.opacity = visual.fanOpacity * (inBonusZone ? 1.45 : isReady ? 1.15 : 0.85);

    // Show sweeping golden power arc on LOFT, Blaze Mode, or Bonus Zone lock
    if (currentShotType === 'loft' || isBlaze || inBonusZone) {
      const arcPulse = (inBonusZone ? 0.72 : 0.55) + 0.25 * Math.sin(elapsed * 7.2);
      arrow.powerArcMat.color.setHex(isBlaze ? 0xff6b2b : 0xffd43b);
      arrow.powerArcMat.opacity = arcPulse;
      arrow.powerArc.scale.setScalar(1.0 + 0.06 * Math.sin(elapsed * 7.2));
    } else {
      arrow.powerArcMat.opacity *= 0.78;
    }
  }

  /**
   * Evaluates a swing attempt against the current ball state and delivery.
   * Returns { hit, quality, isEdge, launchVel, impactPos, timingErrorMs, sweetSpotProgress, swingProgressAtHit }.
   *
   * timingErrorMs: negative = EARLY, positive = LATE, 0 = dead center at idealContactZ.
   */
  function attemptSwing(ballState, delivery, state) {
    const sweetSpotProgress = TIMING_CONSTANTS.sweetSpotProgress;
    if (!ballState || !ballState.active || ballState.wasHit) {
      return {
        hit: false,
        quality: 'MISS',
        isEdge: false,
        launchVel: null,
        impactPos: null,
        timingErrorMs: null,
        sweetSpotProgress,
        swingProgressAtHit: null,
      };
    }

    const idealZ = TIMING_CONSTANTS.idealContactZ;
    const vz = Math.max(8, ballState.vel.z);
    // Positive = LATE (past idealContactZ), Negative = EARLY (still short of idealContactZ)
    const timingErrorSec = (ballState.pos.z - idealZ) / vz;
    const timingErrorMs = Math.round(timingErrorSec * 1000);
    const swingProgressAtHit = getTimingProgress(ballState, delivery, config);

    const spec = getTimingWindow(state, config);

    const tooEarly = ballState.pos.z < 3.4;
    const tooLate = ballState.pos.z > TIMING_CONSTANTS.maxHitZ;
    const absErr = Math.abs(timingErrorSec);
    const lateralMiss = Math.abs(ballState.pos.x) > 1.75;

    let quality = 'MISS';
    if (!tooEarly && !tooLate && !lateralMiss) {
      if (absErr <= spec.perfectHalfSec && ballState.pos.z <= TIMING_CONSTANTS.maxPerfectZ) {
        // Strict: ball past batter crease or way outside off cannot be PERFECT
        quality = Math.abs(ballState.pos.x) > 1.05 ? 'GOOD' : 'PERFECT';
      } else if (absErr <= spec.goodHalfSec && ballState.pos.z <= TIMING_CONSTANTS.maxGoodZ) {
        quality = 'GOOD';
      } else if (absErr <= spec.edgeHalfSec) {
        quality = timingErrorSec < 0 ? 'EARLY' : 'LATE';
      }
    }

    if (quality === 'MISS') {
      return {
        hit: false,
        quality: 'MISS',
        isEdge: false,
        launchVel: null,
        impactPos: ballState.pos.clone(),
        timingErrorMs,
        sweetSpotProgress,
        swingProgressAtHit,
      };
    }

    const shotType = state?.shotType && SHOT_VISUALS[state.shotType]
      ? state.shotType
      : currentShotType;
    const baseAim = typeof state?.aimAngle === 'number' ? state.aimAngle : currentAim;

    // Apply natural mistiming deviation
    let shotAngle = THREE.MathUtils.clamp(baseAim, -maxAim, maxAim);
    let speed = 24;
    let elevDeg = 12;

    if (quality === 'EARLY') {
      // Early swing drags slightly leg-side (-X)
      shotAngle -= randRange(0.16, 0.34);
    } else if (quality === 'LATE') {
      // Late swing slices slightly off-side (+X)
      shotAngle += randRange(0.18, 0.38);
    } else if (quality === 'GOOD') {
      shotAngle += randRange(-0.06, 0.06);
    } else {
      shotAngle += randRange(-0.022, 0.022);
    }

    shotAngle = THREE.MathUtils.clamp(shotAngle, -1.42, 1.42);

    // Subtle exit speed bonus on pace vs spin (never penalize slow spin into missing the rope!)
    const paceBonus = THREE.MathUtils.clamp((vz - 16) * 0.14, 0, 1.2);
    const isHardBall = delivery?.type === 'BOUNCER' || delivery?.type === 'YORKER';
    const isBlaze = (state?.blazeBallsLeft || 0) > 0;
    const blazePower = isBlaze ? (config?.BLAZE?.powerBoost ?? 1.065) : 1.0;

    if (shotType === 'loft') {
      if (quality === 'PERFECT') {
        // Guaranteed towering SIX across ALL 5 delivery types (70–95m carry, 15–24m apex)
        speed = (randRange(38.2, 41.8) + paceBonus) * blazePower;
        elevDeg = randRange(37, 43);
      } else if (quality === 'GOOD') {
        // Clean SIX on FAST/SWING/SPIN; edge-of-the-rope thriller on BOUNCER/YORKER
        const hardScale = isHardBall ? 0.945 : 1.0;
        speed = (randRange(35.2, 38.0) * hardScale + paceBonus * 0.5) * blazePower;
        elevDeg = randRange(35, 41);
      } else {
        // EARLY / LATE mistimed loft drops inside the rope (38–50m carry) -> caught / 2 / 4
        speed = randRange(27.5, 31.0);
        elevDeg = randRange(44, 52);
      }
    } else if (shotType === 'drive') {
      if (quality === 'PERFECT') {
        // Blistering flat rocket across the grass for FOUR!
        speed = (randRange(33.8, 37.0) + paceBonus) * blazePower;
        elevDeg = randRange(7, 11);
      } else if (quality === 'GOOD') {
        speed = (randRange(26.4, 30.0) + paceBonus * 0.6) * blazePower;
        elevDeg = randRange(6, 11);
      } else {
        speed = randRange(15.5, 21.0);
        elevDeg = Math.random() < 0.35 ? randRange(22, 30) : randRange(3, 9);
      }
    } else {
      // defend
      if (quality === 'PERFECT') {
        speed = randRange(10.5, 13.5);
        elevDeg = randRange(2, 6);
      } else if (quality === 'GOOD') {
        speed = randRange(8.2, 11.2);
        elevDeg = randRange(1, 5);
      } else {
        speed = randRange(5.5, 8.8);
        elevDeg = Math.random() < 0.25 ? randRange(18, 26) : randRange(2, 7);
      }
    }

    // Extra bouncer kick if player drives off the front foot with poor timing
    if (delivery?.type === 'BOUNCER' && shotType === 'drive' && (quality === 'EARLY' || quality === 'LATE')) {
      elevDeg += 10;
      speed *= 0.9;
    }

    const elevRad = THREE.MathUtils.degToRad(elevDeg);
    const hSpeed = speed * Math.cos(elevRad);
    const launchVel = new THREE.Vector3(
      Math.sin(shotAngle) * hSpeed,
      speed * Math.sin(elevRad),
      -Math.cos(shotAngle) * hSpeed
    );

    const impactPos = ballState.pos.clone();
    impactPos.y = Math.max(0.28, impactPos.y);

    // Update ball state cleanly so bounceCount, travelDist & peakHeight track the hit ONLY
    ballState.pos.copy(impactPos);
    ballState.vel.copy(launchVel);
    ballState.spin.set(0, 0, 0);
    ballState.wasHit = true;
    ballState.bounced = false;
    ballState.bounceCount = 0;
    ballState.passedBatter = false;
    ballState.hitSpeed = speed;
    ballState.hitOrigin = impactPos.clone();
    ballState.travelDist = 0;
    ballState.maxHeight = impactPos.y;
    ballState.peakHeight = impactPos.y;

    const isEdge = quality === 'EARLY' || quality === 'LATE';

    return {
      hit: true,
      quality,
      isEdge,
      launchVel,
      impactPos,
      timingErrorMs,
      sweetSpotProgress,
      swingProgressAtHit,
    };
  }

  function reset() {
    currentAim = 0;
    displayAim = 0;
    currentShotType = 'drive';
    displayLenScale = 1.0;
    arrow.group.visible = false;
  }

  return {
    setAim,
    setShotType,
    attemptSwing,
    updateAimArrow,
    getTimingProgress: (ballState, delivery) => getTimingProgress(ballState, delivery, config),
    getTimingWindow: (state) => getTimingWindow(state, config),
    sweetSpotProgress: TIMING_CONSTANTS.sweetSpotProgress,
    reset,
  };
}
