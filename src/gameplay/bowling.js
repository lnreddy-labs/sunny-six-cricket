import * as THREE from 'three';
import { PHYSICS_CONSTANTS } from './physics.js';

export const DELIVERY_TYPES = {
  FAST: {
    type: 'FAST',
    label: 'FAST',
    color: '#ff4d4f',
    speedRange: [140, 152],
    flightVzRange: [20.5, 22.8],
    bounceZRange: [2.8, 5.2],
    runupDuration: 1.05,
  },
  SWING: {
    type: 'SWING',
    label: 'SWING',
    color: '#ff9f1c',
    speedRange: [132, 142],
    flightVzRange: [19.0, 21.0],
    bounceZRange: [3.2, 5.6],
    runupDuration: 1.12,
  },
  SPIN: {
    type: 'SPIN',
    label: 'SPIN',
    color: '#00d2d3',
    speedRange: [86, 98],
    flightVzRange: [14.8, 16.6],
    bounceZRange: [5.4, 7.0],
    runupDuration: 0.92,
  },
  BOUNCER: {
    type: 'BOUNCER',
    label: 'BOUNCER',
    color: '#a55eea',
    speedRange: [138, 146],
    flightVzRange: [20.2, 22.2],
    bounceZRange: [-0.8, 1.8],
    runupDuration: 1.1,
  },
  YORKER: {
    type: 'YORKER',
    label: 'YORKER',
    color: '#ffd43b',
    speedRange: [142, 150],
    flightVzRange: [20.8, 22.6],
    bounceZRange: [7.6, 8.65],
    runupDuration: 1.08,
  },
};

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

/**
 * Solves exact initial velocity (under gravity + linear air drag + constant lateral accel)
 * so the ball leaves releasePos and touches ground at (targetBounceX, ballRadius, targetBounceZ)
 * in flightTime seconds.
 */
function solveBallisticVelocity(releasePos, targetPos, flightTime, swingAccelX, gravity, drag) {
  const t = Math.max(0.18, flightTime);
  const k = Math.max(0.0001, drag);
  const expTerm = 1 - Math.exp(-k * t);

  // Z: dv/dt = -k*v
  const vz = ((targetPos.z - releasePos.z) * k) / expTerm;

  // X: dv/dt = swingAccelX - k*v
  const vx =
    (((targetPos.x - releasePos.x) - (swingAccelX / k) * t) * k) / expTerm +
    swingAccelX / k;

  // Y: dv/dt = -g - k*v
  const vy =
    (((targetPos.y - releasePos.y) + (gravity / k) * t) * k) / expTerm -
    gravity / k;

  return new THREE.Vector3(vx, vy, vz);
}

/**
 * Builds the crisp pulsing pitch bounce marker shown on the turf
 * so players can read line & length intuitively before the ball arrives.
 */
function createBounceMarker(scene) {
  const group = new THREE.Group();
  group.position.set(0, 0.052, 4.0);
  group.visible = false;

  // Solid translucent target dot
  const dotGeo = new THREE.CircleGeometry(0.19, 28);
  dotGeo.rotateX(-Math.PI / 2);
  const dotMat = new THREE.MeshBasicMaterial({
    color: 0xff4d4f,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -8,
  });
  const dot = new THREE.Mesh(dotGeo, dotMat);
  dot.position.y = 0.002;
  dot.renderOrder = 13;
  group.add(dot);

  // Dark contrast halo ring so yellow/cyan markers pop cleanly over pitch & aim arrow
  const contrastRingGeo = new THREE.RingGeometry(0.19, 0.27, 32);
  contrastRingGeo.rotateX(-Math.PI / 2);
  const contrastRingMat = new THREE.MeshBasicMaterial({
    color: 0x0b1628,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -7,
  });
  const contrastRing = new THREE.Mesh(contrastRingGeo, contrastRingMat);
  contrastRing.position.y = 0.001;
  contrastRing.renderOrder = 12;
  group.add(contrastRing);

  // Inner crisp white ring
  const innerRingGeo = new THREE.RingGeometry(0.27, 0.36, 36);
  innerRingGeo.rotateX(-Math.PI / 2);
  const innerRingMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -9,
  });
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  innerRing.position.y = 0.003;
  innerRing.renderOrder = 14;
  group.add(innerRing);

  // Outer pulsing concentric colored ring
  const outerRingGeo = new THREE.RingGeometry(0.41, 0.54, 40);
  outerRingGeo.rotateX(-Math.PI / 2);
  const outerRingMat = new THREE.MeshBasicMaterial({
    color: 0xff4d4f,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -10,
  });
  const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
  outerRing.position.y = 0.004;
  outerRing.renderOrder = 15;
  group.add(outerRing);

  scene.add(group);
  return {
    group,
    dot,
    dotMat,
    contrastRing,
    contrastRingMat,
    innerRing,
    innerRingMat,
    outerRing,
    outerRingMat,
  };
}

/**
 * Creates the bowling AI controller and pitch bounce indicator.
 */
export function createBowlingController(scene, config, ballSystem) {
  const marker = createBounceMarker(scene);
  let lastType = null;
  let currentColor = new THREE.Color('#ff4d4f');

  function pickDeliveryType(state) {
    const diffKey = state?.difficulty && config.DIFFICULTY?.[state.difficulty] ? state.difficulty : 'chill';
    const isFree = state?.mode === 'free';
    const isSurvivalHot = state?.mode === 'survival' && (state?.score || 0) >= 30;

    let pool;
    if (isFree) {
      pool = ['FAST', 'FAST', 'SWING', 'SPIN', 'BOUNCER', 'YORKER'];
    } else if (diffKey === 'rookie') {
      pool = ['FAST', 'FAST', 'FAST', 'FAST', 'SWING', 'SWING', 'SPIN'];
    } else if (diffKey === 'legend' || isSurvivalHot) {
      pool = ['FAST', 'SWING', 'SWING', 'SPIN', 'SPIN', 'BOUNCER', 'BOUNCER', 'YORKER', 'YORKER'];
    } else if (diffKey === 'pro') {
      pool = ['FAST', 'SWING', 'SWING', 'SPIN', 'SPIN', 'BOUNCER', 'BOUNCER', 'YORKER'];
    } else {
      pool = ['FAST', 'FAST', 'FAST', 'SWING', 'SWING', 'SPIN', 'BOUNCER', 'YORKER'];
    }

    // Avoid repeating the exact same delivery three times in a row feel
    const filtered = lastType ? pool.filter((t) => t !== lastType || Math.random() < 0.25) : pool;
    const chosen = filtered[Math.floor(Math.random() * filtered.length)] || 'FAST';
    lastType = chosen;
    return DELIVERY_TYPES[chosen];
  }

  function planDelivery(state) {
    const diffKey = state?.difficulty && config.DIFFICULTY?.[state.difficulty] ? state.difficulty : 'chill';
    const diffCfg = config.DIFFICULTY?.[diffKey] ?? { speedScale: 1, swingScale: 1 };
    const spec = pickDeliveryType(state);

    const isHardDiff = diffKey === 'pro' || diffKey === 'legend';
    const survivalHeat = state?.mode === 'survival'
      ? Math.min(0.14, Math.floor((state?.score || 0) / 18) * 0.025)
      : 0;
    const effectiveSpeedScale = diffCfg.speedScale + survivalHeat;
    const effectiveSwingScale = diffCfg.swingScale + survivalHeat * 1.4;

    const releaseZ = config.PITCH.bowlerReleaseZ;
    // Right-arm over-the-wicket release slightly outside bowler's body
    const releasePos = new THREE.Vector3(
      randRange(0.26, 0.42),
      spec.type === 'SPIN' ? randRange(1.88, 2.02) : randRange(2.12, 2.28),
      releaseZ
    );

    const targetBounceZ = randRange(spec.bounceZRange[0], spec.bounceZRange[1]);

    // Aim mostly at stumps / fair hittable off-stump corridor
    const stumpSpread = diffKey === 'legend' ? 0.38 : isHardDiff ? 0.32 : diffKey === 'rookie' ? 0.16 : 0.22;
    const targetStumpX = randRange(-stumpSpread * 0.75, stumpSpread * 1.15);

    // Base Z speed adjusted cleanly across all 4 difficulty tiers
    const baseVz = randRange(spec.flightVzRange[0], spec.flightVzRange[1]) * (0.94 + (effectiveSpeedScale - 0.88) * 0.48);
    const flightVz = THREE.MathUtils.clamp(
      baseVz,
      spec.type === 'SPIN' ? 12.6 : 15.2,
      spec.type === 'SPIN' ? 18.6 : 25.4
    );
    const distToBounce = targetBounceZ - releasePos.z;
    const timeToBounce = distToBounce / flightVz;
    const timeAfterBounce = Math.max(0.05, (config.PITCH.idealHitZ - targetBounceZ) / (flightVz * 0.96));

    // Lateral swing (pre-bounce Magnus accel) & spin turn (first-bounce lateral kick)
    let swingAccelX = 0;
    let spinTurnVelX = 0;
    let label = spec.label;
    let extraBackspin = 0;

    if (spec.type === 'SWING') {
      const dir = Math.random() < 0.5 ? 1 : -1;
      label = dir > 0 ? 'OUTSWING' : 'INSWING';
      swingAccelX = dir * randRange(3.2, 4.9) * effectiveSwingScale;
      spinTurnVelX = dir * randRange(0.25, 0.6) * effectiveSwingScale;
    } else if (spec.type === 'SPIN') {
      const dir = Math.random() < 0.5 ? -1 : 1;
      label = dir < 0 ? 'OFF SPIN' : 'LEG SPIN';
      swingAccelX = -dir * randRange(0.6, 1.3) * effectiveSwingScale;
      spinTurnVelX = dir * randRange(3.2, 4.8) * effectiveSwingScale;
    } else if (spec.type === 'FAST') {
      swingAccelX = randRange(-0.5, 0.5) * effectiveSwingScale;
      spinTurnVelX = randRange(-0.4, 0.4) * effectiveSwingScale;
    } else if (spec.type === 'BOUNCER') {
      swingAccelX = randRange(-0.35, 0.35) * effectiveSwingScale;
      extraBackspin = 7.0; // Extra lively bounce kick via physics.js
    } else if (spec.type === 'YORKER') {
      swingAccelX = randRange(-1.0, 1.0) * effectiveSwingScale;
    }

    // Back-calculate targetBounceX so after spinTurnVelX the ball arrives near targetStumpX
    const lateralAfterBounce = spinTurnVelX * timeAfterBounce;
    const rawTargetBounceX = targetStumpX - lateralAfterBounce * 0.85;
    const targetBounceX = THREE.MathUtils.clamp(
      rawTargetBounceX,
      -config.PITCH.width * 0.38,
      config.PITCH.width * 0.38
    );

    const targetPos = new THREE.Vector3(targetBounceX, config.FIELD.ballRadius, targetBounceZ);
    const initialVel = solveBallisticVelocity(
      releasePos,
      targetPos,
      timeToBounce,
      swingAccelX,
      PHYSICS_CONSTANTS.gravity,
      PHYSICS_CONSTANTS.airDragDelivery
    );

    // Ensure ball bounces through a clean playable height on bouncers vs yorkers
    const spinVec = new THREE.Vector3(extraBackspin, swingAccelX, spinTurnVelX);
    const speedKph = Math.round(randRange(spec.speedRange[0], spec.speedRange[1]) * (0.94 + (effectiveSpeedScale - 0.88) * 0.35));

    return {
      type: spec.type,
      label,
      color: spec.color,
      speedKph,
      targetBounceZ,
      targetBounceX,
      targetStumpX,
      swingAccelX,
      spinTurnVelX,
      releasePos,
      initialVel,
      spinVec,
      runupDuration: spec.runupDuration / (0.96 + (effectiveSpeedScale - 1) * 0.25),
    };
  }

  function applyMarkerStyle(delivery) {
    if (!delivery) return;
    currentColor.set(delivery.color || '#ff4d4f');
    marker.dotMat.color.copy(currentColor);
    marker.outerRingMat.color.copy(currentColor);
    marker.group.position.set(delivery.targetBounceX, 0.052, delivery.targetBounceZ);
  }

  function startRunup(delivery) {
    applyMarkerStyle(delivery);
    marker.group.visible = true;
  }

  function updateMarker(dt, elapsed, delivery, phase) {
    const STATES = config.STATES;
    const show =
      delivery &&
      (phase === STATES.READY || phase === STATES.RUNUP || phase === STATES.BALL_FLIGHT);

    if (!show) {
      marker.group.visible = false;
      return;
    }

    marker.group.visible = true;
    applyMarkerStyle(delivery);

    const pulseSpeed = phase === STATES.BALL_FLIGHT ? 9.0 : 5.2;
    const wave = 0.5 + 0.5 * Math.sin(elapsed * pulseSpeed);
    const outerScale = 0.92 + wave * 0.42;
    marker.outerRing.scale.set(outerScale, 1, outerScale);

    const baseOpacity = phase === STATES.BALL_FLIGHT ? 0.96 : phase === STATES.RUNUP ? 0.88 : 0.62;
    marker.dotMat.opacity = baseOpacity * (0.88 + wave * 0.12);
    marker.contrastRingMat.opacity = baseOpacity * 0.78;
    marker.innerRingMat.opacity = baseOpacity;
    marker.outerRingMat.opacity = baseOpacity * (0.86 - wave * 0.34);

    const dotScale = 0.9 + wave * 0.14;
    marker.dot.scale.set(dotScale, 1, dotScale);
  }

  function release(delivery) {
    if (!delivery) return;
    ballSystem.launch(delivery.releasePos, delivery.initialVel, delivery.spinVec);
  }

  function getDeliveryMarker() {
    return marker.group;
  }

  function reset() {
    marker.group.visible = false;
    lastType = null;
  }

  return {
    planDelivery,
    startRunup,
    getDeliveryMarker,
    updateMarker,
    release,
    reset,
  };
}
