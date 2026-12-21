import * as THREE from 'three';

const SHOT_VISUALS = {
  defend: {
    color: 0x38d9a9, // soft teal
    lengthScale: 0.62,
    opacity: 0.78,
  },
  drive: {
    color: 0x2ecc71, // bright emerald
    lengthScale: 1.0,
    opacity: 0.88,
  },
  loft: {
    color: 0xffb703, // fiery gold
    lengthScale: 1.38,
    opacity: 0.94,
  },
};

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

/**
 * Builds the sleek diegetic shot-aim arrow ribbon on the ground near the batter.
 * Origin sits at batter's stance; local -Z points straight down the pitch toward the bowler.
 */
function createAimArrowMesh(scene, config) {
  const group = new THREE.Group();
  group.position.set(0, 0.032, config.PITCH.idealHitZ - 0.15);

  // Tapered ribbon shaft pointing along -Z
  const shaftShape = new THREE.Shape();
  shaftShape.moveTo(-0.11, 0.45);
  shaftShape.lineTo(0.11, 0.45);
  shaftShape.lineTo(0.08, 2.35);
  shaftShape.lineTo(0.27, 2.35);
  shaftShape.lineTo(0.0, 2.95);
  shaftShape.lineTo(-0.27, 2.35);
  shaftShape.lineTo(-0.08, 2.35);
  shaftShape.closePath();

  const arrowGeo = new THREE.ShapeGeometry(shaftShape);
  // Rotate so 2D +Y maps to 3D -Z (straight down pitch toward bowler)
  arrowGeo.rotateX(-Math.PI / 2);

  const arrowMat = new THREE.MeshBasicMaterial({
    color: 0x2ecc71,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  });
  const arrowMesh = new THREE.Mesh(arrowGeo, arrowMat);
  arrowMesh.renderOrder = 2;
  group.add(arrowMesh);

  // Secondary stylized chevron tucked inside the tip for extra crisp readability
  const chevShape = new THREE.Shape();
  chevShape.moveTo(-0.28, 1.55);
  chevShape.lineTo(0.0, 2.02);
  chevShape.lineTo(0.28, 1.55);
  chevShape.lineTo(0.21, 1.43);
  chevShape.lineTo(0.0, 1.79);
  chevShape.lineTo(-0.21, 1.43);
  chevShape.closePath();

  const chevGeo = new THREE.ShapeGeometry(chevShape);
  chevGeo.rotateX(-Math.PI / 2);
  const chevMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -5,
  });
  const chevMesh = new THREE.Mesh(chevGeo, chevMat);
  chevMesh.position.y = 0.005;
  chevMesh.renderOrder = 3;
  group.add(chevMesh);

  // Subtle curved arc strip at batter's feet showing available aim fan
  const arcGeo = new THREE.RingGeometry(0.62, 0.72, 32, 1, Math.PI * 0.5 - 1.15, 2.3);
  arcGeo.rotateX(-Math.PI / 2);
  const arcMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.25,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const arcMesh = new THREE.Mesh(arcGeo, arcMat);
  arcMesh.position.y = 0.001;
  arcMesh.renderOrder = 1;
  group.add(arcMesh);

  scene.add(group);
  return { group, arrowMesh, arrowMat, chevMesh, chevMat, arcMesh, arcMat };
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

  function updateAimArrow(aimAngle, shotType, visible, elapsed) {
    if (typeof aimAngle === 'number') {
      currentAim = THREE.MathUtils.clamp(aimAngle, -maxAim, maxAim);
    }
    if (shotType && SHOT_VISUALS[shotType]) {
      currentShotType = shotType;
    }

    arrow.group.visible = Boolean(visible);
    if (!visible) return;

    // Smooth angle & scale interpolation
    displayAim += (currentAim - displayAim) * 0.24;
    const visual = SHOT_VISUALS[currentShotType] || SHOT_VISUALS.drive;
    displayLenScale += (visual.lengthScale - displayLenScale) * 0.2;

    // Positive aimAngle = off side (+X, RIGHT when facing -Z).
    // Around +Y in right-handed coords, rotating local -Z toward +X is a NEGATIVE Y rotation.
    arrow.arrowMesh.rotation.y = -displayAim;
    arrow.chevMesh.rotation.y = -displayAim;

    const pulse = 1.0 + 0.045 * Math.sin(elapsed * 5.2);
    arrow.arrowMesh.scale.set(1, 1, displayLenScale * pulse);
    arrow.chevMesh.scale.set(1, 1, displayLenScale * pulse);
    arrow.chevMesh.position.z = -0.1 * Math.sin(elapsed * 6.5);

    arrow.arrowMat.color.setHex(visual.color);
    arrow.arrowMat.opacity = visual.opacity * (0.88 + 0.12 * Math.sin(elapsed * 4.5));
  }

  /**
   * Evaluates a swing attempt against the current ball state and delivery.
   * Returns { hit, quality, launchVel, impactPos }.
   */
  function attemptSwing(ballState, delivery, state) {
    if (!ballState || !ballState.active || ballState.wasHit) {
      return {
        hit: false,
        quality: 'MISS',
        launchVel: null,
        impactPos: null,
      };
    }

    const idealZ = config.PITCH.idealHitZ;
    const dz = idealZ - ballState.pos.z; // >0 = ball hasn't arrived (EARLY), <0 = past batter (LATE)
    const vz = Math.max(8, ballState.vel.z);
    const dtTiming = dz / vz; // seconds away from sweet spot

    const diffKey = state?.difficulty === 'pro' ? 'pro' : 'chill';
    const windowScale = config.DIFFICULTY?.[diffKey]?.timingWindowScale ?? 1.0;

    const perfectWin = 0.072 * windowScale;
    const goodWin = 0.155 * windowScale;
    const edgeWin = 0.265 * windowScale;

    // Too far away down pitch or already behind stumps
    const tooEarly = ballState.pos.z < 2.2;
    const tooLate = ballState.pos.z > config.PITCH.batterStumpZ + 0.32;
    const absDt = Math.abs(dtTiming);
    const lateralMiss = Math.abs(ballState.pos.x) > 1.75;

    let quality = 'MISS';
    if (!tooEarly && !tooLate && !lateralMiss) {
      if (absDt <= perfectWin) {
        quality = Math.abs(ballState.pos.x) > 1.05 ? 'GOOD' : 'PERFECT';
      } else if (absDt <= goodWin) {
        quality = 'GOOD';
      } else if (absDt <= edgeWin) {
        quality = dtTiming > 0 ? 'EARLY' : 'LATE';
      }
    }

    if (quality === 'MISS') {
      return {
        hit: false,
        quality: 'MISS',
        launchVel: null,
        impactPos: ballState.pos.clone(),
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
      shotAngle += randRange(-0.07, 0.07);
    } else {
      shotAngle += randRange(-0.025, 0.025);
    }

    // Clamp softly inside wide cricket shot arc (so edges can go behind square)
    shotAngle = THREE.MathUtils.clamp(shotAngle, -1.42, 1.42);

    // Slight bonus exit velocity against faster deliveries
    const ballSpeedBonus = THREE.MathUtils.clamp((vz - 15) * 0.18, -0.5, 1.5);

    if (shotType === 'loft') {
      if (quality === 'PERFECT') {
        speed = randRange(36.2, 39.2) + ballSpeedBonus;
        elevDeg = randRange(33, 39);
      } else if (quality === 'GOOD') {
        speed = randRange(31.5, 34.8) + ballSpeedBonus * 0.7;
        elevDeg = randRange(30, 36);
      } else {
        // Mistimed loft pops up into a dramatic catchable skier!
        speed = randRange(19.5, 25.5);
        elevDeg = randRange(44, 56);
      }
    } else if (shotType === 'drive') {
      if (quality === 'PERFECT') {
        speed = randRange(33.2, 36.8) + ballSpeedBonus;
        elevDeg = randRange(7, 12);
      } else if (quality === 'GOOD') {
        speed = randRange(25.8, 29.8) + ballSpeedBonus * 0.7;
        elevDeg = randRange(6, 12);
      } else {
        // Mistimed drive gives a playable grounder or subtle pop
        speed = randRange(15.5, 21.0);
        elevDeg = Math.random() < 0.35 ? randRange(22, 32) : randRange(3, 9);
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
        elevDeg = Math.random() < 0.25 ? randRange(18, 28) : randRange(2, 7);
      }
    }

    // Extra bouncer penalty if player plays a flat drive without timing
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

    // Update ball state cleanly so bounce count & travel dist track the hit ONLY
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

    return {
      hit: true,
      quality,
      launchVel,
      impactPos,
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
    reset,
  };
}
