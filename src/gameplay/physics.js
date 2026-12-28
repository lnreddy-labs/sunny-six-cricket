import * as THREE from 'three';

/**
 * Shared physics tuning constants so bowling ballistic solving matches
 * step() integration precisely.
 */
export const PHYSICS_CONSTANTS = {
  gravity: 18.5,
  airDragDelivery: 0.03,
  airDragHit: 0.032,
  pitchRestitution: 0.65,
  turfRestitution: 0.44,
  pitchBounceFriction: 0.96,
  turfBounceFriction: 0.82,
  turfRollingFriction: 3.15,
  pitchRollingFriction: 1.7,
  visualScale: 1.42,
};

/**
 * Creates a procedural glossy crimson leather cricket ball texture
 * with a raised stitched white seam around the equator.
 */
function createCricketBallTextures() {
  const width = 512;
  const height = 256;

  // Albedo canvas
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const ctx = colorCanvas.getContext('2d');

  // Rich glossy red leather base gradient (slightly deeper near poles)
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0.0, '#9e1320');
  grad.addColorStop(0.32, '#c81e2f');
  grad.addColorStop(0.5, '#d82636');
  grad.addColorStop(0.68, '#c41c2d');
  grad.addColorStop(1.0, '#8d101b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle leather grain speckles
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = Math.random() * 1.6 + 0.3;
    const shade = Math.random() > 0.5 ? 'rgba(255,215,205,0.06)' : 'rgba(60,5,10,0.08)';
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft sheen highlight bands for stylized arcade pop
  const sheen = ctx.createLinearGradient(0, height * 0.14, 0, height * 0.36);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,235,230,0.12)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, height * 0.14, width, height * 0.22);

  // Central dark leather seam groove
  const midY = height / 2;
  ctx.fillStyle = '#6f0b14';
  ctx.fillRect(0, midY - 12, width, 24);

  // Raised cream seam ridge
  ctx.fillStyle = '#f2e8cf';
  ctx.fillRect(0, midY - 3, width, 6);

  // Inner dark shadow borders beside primary seam
  ctx.fillStyle = 'rgba(40, 2, 6, 0.45)';
  ctx.fillRect(0, midY - 5, width, 2);
  ctx.fillRect(0, midY + 3, width, 2);

  // Crisp white triple-row stitches flanking the seam
  const stitchCount = 34;
  const stepX = width / stitchCount;
  ctx.lineCap = 'round';
  for (let i = 0; i < stitchCount; i++) {
    const sx = i * stepX + stepX * 0.5;
    // Slight chevron tilt for authentic hand-stitched look
    const rows = [-13, -7, 7, 13];
    for (const ry of rows) {
      const tilt = ry < 0 ? -1.8 : 1.8;
      // Tiny dark thread shadow
      ctx.strokeStyle = 'rgba(40, 4, 8, 0.5)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(sx - stepX * 0.22, midY + ry + 1.2);
      ctx.lineTo(sx + stepX * 0.22, midY + ry + tilt * 0.25 + 1.2);
      ctx.stroke();

      // Bright crisp white-cream stitch
      ctx.strokeStyle = '#fff9ec';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(sx - stepX * 0.22, midY + ry);
      ctx.lineTo(sx + stepX * 0.22, midY + ry + tilt * 0.25);
      ctx.stroke();
    }
  }

  // Bump canvas for raised seam tactile highlights
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bctx = bumpCanvas.getContext('2d');
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, width, height);
  bctx.fillStyle = '#c8c8c8';
  bctx.fillRect(0, midY - 12, width, 24);
  bctx.fillStyle = '#ffffff';
  bctx.fillRect(0, midY - 3, width, 6);
  for (let i = 0; i < stitchCount; i++) {
    const sx = i * stepX + stepX * 0.5;
    for (const ry of [-13, -7, 7, 13]) {
      bctx.strokeStyle = '#f5f5f5';
      bctx.lineWidth = 3;
      bctx.beginPath();
      bctx.moveTo(sx - stepX * 0.22, midY + ry);
      bctx.lineTo(sx + stepX * 0.22, midY + ry);
      bctx.stroke();
    }
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.ClampToEdgeWrapping;
  colorMap.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;

  return { colorMap, bumpMap };
}

/**
 * Creates a soft crisp ground contact shadow texture with subtle outer ring
 * so ball height & pitch bounce point read instantly.
 */
function createShadowTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const c = size / 2;
  const grad = ctx.createRadialGradient(c, c, size * 0.04, c, c, size * 0.48);
  grad.addColorStop(0.0, 'rgba(10, 18, 12, 0.72)');
  grad.addColorStop(0.45, 'rgba(10, 18, 12, 0.38)');
  grad.addColorStop(0.75, 'rgba(10, 18, 12, 0.08)');
  grad.addColorStop(1.0, 'rgba(10, 18, 12, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle crisp locator ring around the contact spot
  ctx.strokeStyle = 'rgba(255, 250, 230, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c, c, size * 0.36, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates the cricket ball mesh, ground contact shadow ring, and physics stepper.
 */
export function createBallSystem(scene, config) {
  const physicsRadius = config.FIELD.ballRadius;
  const visualRadius = physicsRadius * PHYSICS_CONSTANTS.visualScale;

  const { colorMap, bumpMap } = createCricketBallTextures();
  const ballGeo = new THREE.SphereGeometry(visualRadius, 28, 20);
  const ballMat = new THREE.MeshPhysicalMaterial({
    map: colorMap,
    bumpMap,
    bumpScale: 0.022,
    roughness: 0.22,
    metalness: 0.05,
    clearcoat: 0.85,
    clearcoatRoughness: 0.16,
    reflectivity: 0.8,
    emissive: new THREE.Color(0x3a050b),
    emissiveIntensity: 0.14,
  });

  const mesh = new THREE.Mesh(ballGeo, ballMat);
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  mesh.visible = false;
  scene.add(mesh);

  // Crisp ground contact shadow ring directly underneath ball (y = 0.025)
  const shadowGeo = new THREE.PlaneGeometry(0.46, 0.46);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: createShadowTexture(),
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.025;
  shadowMesh.visible = false;
  scene.add(shadowMesh);

  const state = {
    pos: new THREE.Vector3(0, physicsRadius, config.PITCH.bowlerReleaseZ),
    vel: new THREE.Vector3(),
    spin: new THREE.Vector3(),
    active: false,
    bounced: false,
    bounceCount: 0,
    pitchBouncePos: null,
    wasHit: false,
    passedBatter: false,
    maxHeight: 0,
    peakHeight: 0,
    travelDist: 0,
    hitSpeed: 0,
    hitOrigin: null,
  };

  // Scratch vectors to avoid per-frame allocations
  const _axis = new THREE.Vector3();
  const _q = new THREE.Quaternion();

  function isOnPitch(x, z) {
    const halfW = config.PITCH.width * 0.5 + 0.15;
    const halfL = config.PITCH.length * 0.5 + 0.4;
    return Math.abs(x) <= halfW && Math.abs(z) <= halfL;
  }

  function syncVisuals() {
    // Keep visual sphere bottom cleanly aligned with contact plane
    mesh.position.set(
      state.pos.x,
      Math.max(visualRadius * 0.96, state.pos.y + (visualRadius - physicsRadius)),
      state.pos.z
    );

    const h = Math.max(0, state.pos.y - physicsRadius);
    const scale = THREE.MathUtils.clamp(0.85 + h * 0.24, 0.85, 2.35);
    shadowMesh.position.set(state.pos.x, 0.025, state.pos.z);
    shadowMesh.scale.set(scale, 1, scale);
    shadowMat.opacity = THREE.MathUtils.clamp(0.82 - h * 0.065, 0.18, 0.82);
  }

  function launch(pos, vel, spin) {
    state.pos.copy(pos);
    state.vel.copy(vel);
    if (spin) {
      state.spin.copy(spin);
    } else {
      state.spin.set(0, 0, 0);
    }
    state.active = true;
    state.bounced = false;
    state.bounceCount = 0;
    state.pitchBouncePos = null;
    state.wasHit = false;
    state.passedBatter = false;
    state.maxHeight = pos.y;
    state.peakHeight = pos.y;
    state.travelDist = 0;
    state.hitSpeed = 0;
    state.hitOrigin = null;

    // Slight upright seam orientation down the pitch
    mesh.rotation.set(0.15, Math.PI * 0.5, 0.2);
    syncVisuals();
    setVisible(true);
  }

  function step(dt) {
    const result = { bouncedNow: false, bouncePos: null };
    if (!state.active || dt <= 0) {
      return result;
    }

    const subSteps = dt > 0.02 ? 3 : 2;
    const h = dt / subSteps;
    const g = PHYSICS_CONSTANTS.gravity;
    const radius = physicsRadius;

    for (let s = 0; s < subSteps; s++) {
      // Gravity
      state.vel.y -= g * h;

      // Air drag (gentler during bowled flight for crisp exact marker landing)
      const drag = state.wasHit ? PHYSICS_CONSTANTS.airDragHit : PHYSICS_CONSTANTS.airDragDelivery;
      const inAir = state.pos.y > radius + 0.04;
      if (inAir) {
        const dragFactor = Math.max(0, 1 - drag * h);
        state.vel.x *= dragFactor;
        state.vel.y *= dragFactor;
        state.vel.z *= dragFactor;

        // Magnus lateral swing during bowled air flight (before first pitch bounce)
        if (!state.wasHit && !state.bounced && state.spin.y !== 0) {
          state.vel.x += state.spin.y * h;
        }
      }

      // Integrate position
      state.pos.x += state.vel.x * h;
      state.pos.y += state.vel.y * h;
      state.pos.z += state.vel.z * h;

      // Ground bounce & rolling physics
      if (state.pos.y <= radius) {
        state.pos.y = radius;
        const onPitch = isOnPitch(state.pos.x, state.pos.z);

        if (state.vel.y < -0.55) {
          const restitution = onPitch
            ? PHYSICS_CONSTANTS.pitchRestitution
            : PHYSICS_CONSTANTS.turfRestitution;

          // Subtle bouncer/backspin kick if spin.x > 0 before hit
          const extraBounce = !state.wasHit && !state.bounced && state.spin.x > 0
            ? Math.min(0.14, state.spin.x * 0.02)
            : 0;

          state.vel.y = -state.vel.y * (restitution + extraBounce);

          const surfaceFriction = onPitch
            ? PHYSICS_CONSTANTS.pitchBounceFriction
            : PHYSICS_CONSTANTS.turfBounceFriction;
          state.vel.x *= surfaceFriction;
          state.vel.z *= surfaceFriction;

          // Off-pitch seam / spin lateral deflection on first bounce!
          if (!state.wasHit && !state.bounced) {
            state.pitchBouncePos = state.pos.clone();
            if (state.spin.z !== 0) {
              state.vel.x += state.spin.z;
            }
          }

          state.bounced = true;
          state.bounceCount += 1;
          result.bouncedNow = true;
          result.bouncePos = state.pos.clone();
        } else {
          // Rolling smoothly across pitch or grass outfield
          state.vel.y = 0;
          const rollDecel = onPitch
            ? PHYSICS_CONSTANTS.pitchRollingFriction
            : PHYSICS_CONSTANTS.turfRollingFriction;
          const horizSpeed = Math.hypot(state.vel.x, state.vel.z);
          if (horizSpeed > 0.001) {
            const newSpeed = Math.max(0, horizSpeed - rollDecel * h);
            const ratio = newSpeed / horizSpeed;
            state.vel.x *= ratio;
            state.vel.z *= ratio;
          } else {
            state.vel.x = 0;
            state.vel.z = 0;
          }
          if (!state.bounced) {
            state.bounced = true;
            state.bounceCount += 1;
            if (!state.wasHit && !state.pitchBouncePos) {
              state.pitchBouncePos = state.pos.clone();
            }
            result.bouncedNow = true;
            result.bouncePos = state.pos.clone();
          }
        }
      }
    }

    // Track flight & hit metrics
    if (state.pos.y > state.maxHeight) {
      state.maxHeight = state.pos.y;
      state.peakHeight = state.pos.y;
    }
    if (state.wasHit && state.hitOrigin) {
      state.travelDist = Math.hypot(
        state.pos.x - state.hitOrigin.x,
        state.pos.z - state.hitOrigin.z
      );
    }
    if (!state.wasHit && state.pos.z > config.PITCH.batterStumpZ) {
      state.passedBatter = true;
    }

    // Visual tumbling seam spin (authentic rolling axis + dramatic delivery spin)
    const speed = state.vel.length();
    if (speed > 0.15) {
      _axis.set(state.vel.z, 0, -state.vel.x);
      if (_axis.lengthSq() > 0.0001) {
        _axis.normalize();
        const spinAngle = (speed / Math.max(0.05, visualRadius)) * dt * 0.42;
        _q.setFromAxisAngle(_axis, spinAngle);
        mesh.quaternion.premultiply(_q);
      }
      if (!state.wasHit) {
        // Extra visible seam wobble/revolution for swing & spin
        const extraSpinY = (state.spin.z * 2.2 + state.spin.y * 1.4) * dt;
        if (Math.abs(extraSpinY) > 0.0001) {
          _axis.set(0, 1, 0);
          _q.setFromAxisAngle(_axis, extraSpinY);
          mesh.quaternion.premultiply(_q);
        }
      }
    }

    syncVisuals();
    return result;
  }

  function setVisible(v) {
    mesh.visible = Boolean(v);
    shadowMesh.visible = Boolean(v);
  }

  function reset() {
    state.active = false;
    state.bounced = false;
    state.bounceCount = 0;
    state.pitchBouncePos = null;
    state.wasHit = false;
    state.passedBatter = false;
    state.maxHeight = 0;
    state.peakHeight = 0;
    state.travelDist = 0;
    state.hitSpeed = 0;
    state.hitOrigin = null;
    state.pos.set(0, physicsRadius, config.PITCH.bowlerReleaseZ);
    state.vel.set(0, 0, 0);
    state.spin.set(0, 0, 0);
    syncVisuals();
    setVisible(false);
  }

  return {
    mesh,
    shadowMesh,
    state,
    launch,
    step,
    reset,
    setVisible,
  };
}
