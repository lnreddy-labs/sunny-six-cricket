import * as THREE from 'three';
import { createWoodPBRTextures } from '../world/textures.js';

const DEFAULT_PITCH = {
  batterStumpZ: 10.06,
  bowlerStumpZ: -10.06,
  stumpSpacing: 0.14,
  stumpHeight: 0.85,
  stumpRadius: 0.025,
  bailLength: 0.15,
};

const GRAVITY = -19.5;
const GROUND_RESTITUTION = 0.42;
const BAIL_RESTITUTION = 0.5;
const FLASH_DURATION = 1.45;
const STUMP_UNLIT_COLOR = 0x2b2520;
const STUMP_FLASH_CORAL = new THREE.Color(0xff4e2a);
const STUMP_FLASH_GOLD = new THREE.Color(0xffcf33);

/**
 * Creates a single wooden stump mesh centered at its geometric midpoint
 * so tumbling rotations pivot naturally around its center of mass.
 */
function buildStumpVisual(height, radius, woodMat, darkWoodMat, zingMat) {
  const pivot = new THREE.Group();

  // Main shaft
  const shaftGeom = new THREE.CylinderGeometry(radius * 0.96, radius, height * 0.95, 10, 1);
  const shaft = new THREE.Mesh(shaftGeom, woodMat);
  shaft.position.y = -height * 0.025;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  pivot.add(shaft);

  // Rounded dome top / spigot collar
  const capGeom = new THREE.SphereGeometry(radius * 0.96, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const cap = new THREE.Mesh(capGeom, woodMat);
  cap.position.y = height * 0.45;
  cap.castShadow = true;
  pivot.add(cap);

  // Subtle dark grip groove collar near bottom ground entry
  const baseBandGeom = new THREE.CylinderGeometry(radius * 1.03, radius * 1.05, height * 0.04, 10);
  const baseBand = new THREE.Mesh(baseBandGeom, darkWoodMat);
  baseBand.position.y = -height * 0.46;
  pivot.add(baseBand);

  // Crisp zing / LED band near the top of the stump
  const zingGeom = new THREE.CylinderGeometry(radius * 1.07, radius * 1.07, height * 0.068, 12);
  const zingBand = new THREE.Mesh(zingGeom, zingMat);
  zingBand.position.y = height * 0.305;
  pivot.add(zingBand);

  // Thin secondary upper accent ring
  const topRingGeom = new THREE.CylinderGeometry(radius * 1.05, radius * 1.05, height * 0.022, 12);
  const topRing = new THREE.Mesh(topRingGeom, zingMat);
  topRing.position.y = height * 0.39;
  pivot.add(topRing);

  return pivot;
}

/**
 * Creates a chamfered stylized cricket bail with glowing center zing ring.
 */
function buildBailVisual(length, bailRadius, woodMat, darkWoodMat, zingMat) {
  const pivot = new THREE.Group();

  const bodyLen = length * 0.62;
  const bodyGeom = new THREE.CylinderGeometry(bailRadius, bailRadius, bodyLen, 8);
  bodyGeom.rotateZ(Math.PI * 0.5);
  const body = new THREE.Mesh(bodyGeom, woodMat);
  body.castShadow = true;
  body.receiveShadow = true;
  pivot.add(body);

  // Tapered end spigots with chamfered caps
  const spigotGeom = new THREE.CylinderGeometry(bailRadius * 0.66, bailRadius * 0.96, length * 0.2, 8);
  spigotGeom.rotateZ(Math.PI * 0.5);

  const leftSpigot = new THREE.Mesh(spigotGeom, darkWoodMat);
  leftSpigot.position.x = -(bodyLen * 0.5 + length * 0.09);
  leftSpigot.castShadow = true;
  pivot.add(leftSpigot);

  const rightSpigot = new THREE.Mesh(spigotGeom, darkWoodMat);
  rightSpigot.position.x = bodyLen * 0.5 + length * 0.09;
  rightSpigot.rotation.y = Math.PI;
  rightSpigot.castShadow = true;
  pivot.add(rightSpigot);

  // Glowing zing core ring
  const zingGeom = new THREE.CylinderGeometry(bailRadius * 1.12, bailRadius * 1.12, length * 0.2, 10);
  zingGeom.rotateZ(Math.PI * 0.5);
  const zingRing = new THREE.Mesh(zingGeom, zingMat);
  pivot.add(zingRing);

  return pivot;
}

function createStumpSet(name, zPos, pitch, sharedMats) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(0, 0, zPos);

  const spacing = pitch.stumpSpacing;
  const height = pitch.stumpHeight;
  const radius = pitch.stumpRadius;
  const bailLength = pitch.bailLength;
  const bailRadius = radius * 0.62;

  // Individual zing material per set so batter & bowler stumps flash independently
  const zingMat = new THREE.MeshStandardMaterial({
    color: STUMP_UNLIT_COLOR,
    emissive: 0xff5a36,
    emissiveIntensity: 0.04,
    roughness: 0.28,
    metalness: 0.2,
  });

  // Subtle dark grounded socket rings painted slightly above the pitch surface
  const socketGeom = new THREE.CircleGeometry(radius * 1.75, 10);
  socketGeom.rotateX(-Math.PI * 0.5);

  const stumps = [];
  const xOffsets = [-spacing, 0, spacing];
  for (let i = 0; i < 3; i++) {
    const sx = xOffsets[i];
    const socket = new THREE.Mesh(socketGeom, sharedMats.socketMat);
    socket.position.set(sx, 0.011, 0);
    group.add(socket);

    const mesh = buildStumpVisual(height, radius, sharedMats.woodMat, sharedMats.darkWoodMat, zingMat);
    const restPos = new THREE.Vector3(sx, height * 0.5, 0);
    mesh.position.copy(restPos);
    group.add(mesh);

    stumps.push({
      mesh,
      restPos,
      vel: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
      broken: false,
      settled: true,
      index: i,
    });
  }

  // Two chamfered bails bridging the tops
  const bails = [];
  const bailXs = [-spacing * 0.5, spacing * 0.5];
  for (let i = 0; i < 2; i++) {
    const bx = bailXs[i];
    const mesh = buildBailVisual(bailLength, bailRadius, sharedMats.woodMat, sharedMats.darkWoodMat, zingMat);
    const restPos = new THREE.Vector3(bx, height + bailRadius * 0.68, 0);
    mesh.position.copy(restPos);
    group.add(mesh);

    bails.push({
      mesh,
      restPos,
      vel: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
      broken: false,
      settled: true,
      index: i,
    });
  }

  const state = {
    name,
    group,
    zingMat,
    stumps,
    bails,
    height,
    radius,
    bailRadius,
    isBroken: false,
    flashTimer: 0,
    flashElapsed: 0,
    defaultZDir: zPos >= 0 ? 1 : -1,
  };

  function update(dt) {
    // Zing LED coral-gold flash animation
    if (state.flashTimer > 0) {
      state.flashTimer = Math.max(0, state.flashTimer - dt);
      state.flashElapsed += dt;
      const t = state.flashTimer / FLASH_DURATION;
      const strobe = 0.5 + 0.5 * Math.sin(state.flashElapsed * 34);
      state.zingMat.emissive.copy(STUMP_FLASH_CORAL).lerp(STUMP_FLASH_GOLD, strobe * 0.72);
      state.zingMat.color.copy(STUMP_FLASH_CORAL).lerp(STUMP_FLASH_GOLD, strobe * 0.85);
      state.zingMat.emissiveIntensity = (1.1 + strobe * 2.6) * Math.min(1, t * 2.2);
    } else if (state.zingMat.emissiveIntensity > 0.045) {
      state.zingMat.color.setHex(STUMP_UNLIT_COLOR);
      state.zingMat.emissive.setHex(0xff5a36);
      state.zingMat.emissiveIntensity = 0.04;
    }

    if (!state.isBroken) return;

    // Stylized stump shatter kinematics
    const halfH = state.height * 0.5;
    for (let i = 0; i < state.stumps.length; i++) {
      const s = state.stumps[i];
      if (!s.broken || s.settled) continue;

      s.vel.y += GRAVITY * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.rotation.x += s.angVel.x * dt;
      s.mesh.rotation.y += s.angVel.y * dt;
      s.mesh.rotation.z += s.angVel.z * dt;

      // Approximate lowest point of rotated stump cylinder
      const uprightness = Math.abs(Math.cos(s.mesh.rotation.x) * Math.cos(s.mesh.rotation.z));
      const minY = uprightness * halfH + state.radius;

      if (s.mesh.position.y < minY) {
        s.mesh.position.y = minY;
        if (s.vel.y < 0) {
          s.vel.y = -s.vel.y * GROUND_RESTITUTION;
        }
        s.vel.x *= 0.74;
        s.vel.z *= 0.74;
        s.angVel.multiplyScalar(0.68);

        // Nudge toward lying flat on the pitch as momentum drops
        if (Math.abs(s.vel.y) < 0.75 && uprightness > 0.35) {
          const tipSign = s.mesh.rotation.x >= 0 ? 1 : -1;
          s.mesh.rotation.x += tipSign * dt * 4.5;
        }

        if (s.vel.lengthSq() < 0.08 && s.angVel.lengthSq() < 0.25 && uprightness < 0.25) {
          // Rest cleanly flat on pitch surface
          s.mesh.position.y = state.radius + 0.008;
          s.mesh.rotation.x = Math.sign(s.mesh.rotation.x || 1) * Math.PI * 0.5;
          s.vel.set(0, 0, 0);
          s.angVel.set(0, 0, 0);
          s.settled = true;
        }
      }
    }

    // Sky-high cartwheeling bails
    for (let i = 0; i < state.bails.length; i++) {
      const b = state.bails[i];
      if (!b.broken || b.settled) continue;

      b.vel.y += GRAVITY * 0.88 * dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      b.mesh.rotation.x += b.angVel.x * dt;
      b.mesh.rotation.y += b.angVel.y * dt;
      b.mesh.rotation.z += b.angVel.z * dt;

      const minY = state.bailRadius + 0.01;
      if (b.mesh.position.y < minY) {
        b.mesh.position.y = minY;
        if (b.vel.y < 0) {
          b.vel.y = -b.vel.y * BAIL_RESTITUTION;
        }
        b.vel.x *= 0.76;
        b.vel.z *= 0.76;
        b.angVel.multiplyScalar(0.72);

        if (b.vel.lengthSq() < 0.06 && b.angVel.lengthSq() < 0.25) {
          b.mesh.position.y = minY;
          b.mesh.rotation.x = 0;
          b.mesh.rotation.z = 0;
          b.vel.set(0, 0, 0);
          b.angVel.set(0, 0, 0);
          b.settled = true;
        }
      }
    }
  }

  function flash() {
    state.flashTimer = FLASH_DURATION;
    state.flashElapsed = 0;
  }

  function breakSet(impactVel) {
    flash();
    if (state.isBroken) return;
    state.isBroken = true;

    const ix = impactVel && Number.isFinite(impactVel.x) ? impactVel.x : 0.9;
    const iy = impactVel && Number.isFinite(impactVel.y) ? impactVel.y : 1.6;
    const iz = impactVel && Number.isFinite(impactVel.z) ? impactVel.z : state.defaultZDir * 8.5;

    // Normalize impact intensity for consistent chunky arcade shatter
    const baseZ = Math.sign(iz || state.defaultZDir) * Math.min(Math.max(Math.abs(iz) * 0.42, 2.2), 6.2);
    const baseX = THREE.MathUtils.clamp(ix * 0.45, -2.5, 2.5);
    const baseY = THREE.MathUtils.clamp(Math.abs(iy) * 0.35 + 1.8, 1.5, 3.8);

    // Middle stump launches hardest, outer stumps peel sideways dramatically
    const stumpConfigs = [
      { xMul: -1.45, yMul: 0.72, zMul: 0.62, tiltZ: 3.4, spinX: 6.2 },
      { xMul: 0.25, yMul: 1.12, zMul: 1.25, tiltZ: -1.8, spinX: 9.8 },
      { xMul: 1.55, yMul: 0.78, zMul: 0.72, tiltZ: -3.6, spinX: 6.8 },
    ];

    for (let i = 0; i < state.stumps.length; i++) {
      const s = state.stumps[i];
      const cfg = stumpConfigs[i];
      s.broken = true;
      s.settled = false;
      const spreadX = (i - 1) * 1.35;
      s.vel.set(
        baseX * 0.6 + spreadX + (Math.random() - 0.5) * 0.9,
        baseY * cfg.yMul + Math.random() * 0.7,
        baseZ * cfg.zMul + (Math.random() - 0.5) * 0.8
      );
      s.angVel.set(
        Math.sign(baseZ || 1) * (cfg.spinX + Math.random() * 3.2),
        (Math.random() - 0.5) * 7.5,
        cfg.tiltZ + (Math.random() - 0.5) * 2.2
      );
    }

    // Bails pop sky-high and cartwheel cleanly
    for (let i = 0; i < state.bails.length; i++) {
      const b = state.bails[i];
      b.broken = true;
      b.settled = false;
      const side = i === 0 ? -1 : 1;
      b.vel.set(
        baseX * 0.5 + side * (1.8 + Math.random() * 1.3),
        5.8 + Math.random() * 2.4,
        baseZ * 0.82 + (Math.random() - 0.5) * 1.5
      );
      b.angVel.set(
        (Math.random() > 0.5 ? 1 : -1) * (13 + Math.random() * 8),
        (Math.random() - 0.5) * 14,
        side * (16 + Math.random() * 9)
      );
    }
  }

  function reset() {
    state.isBroken = false;
    state.flashTimer = 0;
    state.flashElapsed = 0;
    state.zingMat.color.setHex(STUMP_UNLIT_COLOR);
    state.zingMat.emissive.setHex(0xff5a36);
    state.zingMat.emissiveIntensity = 0.04;

    for (let i = 0; i < state.stumps.length; i++) {
      const s = state.stumps[i];
      s.mesh.position.copy(s.restPos);
      s.mesh.rotation.set(0, 0, 0);
      s.vel.set(0, 0, 0);
      s.angVel.set(0, 0, 0);
      s.broken = false;
      s.settled = true;
    }

    for (let i = 0; i < state.bails.length; i++) {
      const b = state.bails[i];
      b.mesh.position.copy(b.restPos);
      b.mesh.rotation.set(0, 0, 0);
      b.vel.set(0, 0, 0);
      b.angVel.set(0, 0, 0);
      b.broken = false;
      b.settled = true;
    }
  }

  return { group, update, flash, breakSet, reset };
}

/**
 * Creates both sets of stylized interactive cricket stumps with zing LEDs and flying bails.
 * @param {THREE.Scene} scene
 * @param {object} config
 */
export function createStumpsPair(scene, config = {}) {
  const pitch = { ...DEFAULT_PITCH, ...(config.PITCH || {}) };

  const colors = config.COLORS || {};
  const ashPBR = createWoodPBRTextures('#dec496', '#9e7a48', 7171);
  const sharedMats = {
    woodMat: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ashPBR.map,
      bumpMap: ashPBR.bumpMap,
      bumpScale: 0.014,
      roughness: 0.52,
      metalness: 0.03,
    }),
    darkWoodMat: new THREE.MeshStandardMaterial({
      color: colors.woodDark ?? 0x7d5830,
      map: ashPBR.map,
      bumpMap: ashPBR.bumpMap,
      bumpScale: 0.012,
      roughness: 0.72,
      metalness: 0.04,
    }),
    socketMat: new THREE.MeshBasicMaterial({
      color: 0x3d2c19,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  };

  const batterSet = createStumpSet('batterStumps', pitch.batterStumpZ, pitch, sharedMats);
  const bowlerSet = createStumpSet('bowlerStumps', pitch.bowlerStumpZ, pitch, sharedMats);

  scene.add(batterSet.group);
  scene.add(bowlerSet.group);

  function resolveTargets(which) {
    if (which === 'bowler') return [bowlerSet];
    if (which === 'both') return [batterSet, bowlerSet];
    return [batterSet];
  }

  function update(dt) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.05);
    batterSet.update(safeDt);
    bowlerSet.update(safeDt);
  }

  function breakStumps(which = 'batter', impactVel) {
    const targets = resolveTargets(which);
    for (let i = 0; i < targets.length; i++) {
      targets[i].breakSet(impactVel);
    }
  }

  function flashStumps(which = 'batter') {
    const targets = resolveTargets(which);
    for (let i = 0; i < targets.length; i++) {
      targets[i].flash();
    }
  }

  function reset() {
    batterSet.reset();
    bowlerSet.reset();
  }

  return {
    batterStumps: batterSet.group,
    bowlerStumps: bowlerSet.group,
    update,
    breakStumps,
    flashStumps,
    reset,
  };
}
