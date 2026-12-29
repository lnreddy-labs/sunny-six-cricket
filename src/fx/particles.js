import * as THREE from 'three';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const randRange = (min, max) => min + Math.random() * (max - min);

export function createParticleSystem(scene, config = {}) {
  const group = new THREE.Group();
  group.name = 'fx-particles';
  scene.add(group);

  const dustPalette = [
    new THREE.Color('#efe0c2'),
    new THREE.Color('#e3c99f'),
    new THREE.Color('#d2b07d'),
    new THREE.Color('#f6ecda'),
  ];

  const confettiPalette = [
    new THREE.Color('#ffc83d'), // championship gold
    new THREE.Color('#ff5a5f'), // coral
    new THREE.Color('#38bdf8'), // sky cyan
    new THREE.Color('#20c997'), // emerald
    new THREE.Color('#ffffff'), // crisp white
    new THREE.Color('#fb7185'), // rose
  ];

  const woodPalette = [
    new THREE.Color('#d9a066'),
    new THREE.Color('#c28447'),
    new THREE.Color('#edd0a1'),
    new THREE.Color('#a86b33'),
  ];

  const sparkPalettes = {
    PERFECT: [new THREE.Color('#ffe45e'), new THREE.Color('#fffbe6'), new THREE.Color('#ff9f1c')],
    GOOD: [new THREE.Color('#ffffff'), new THREE.Color('#20c997'), new THREE.Color('#ffe58f')],
    EARLY: [new THREE.Color('#f8fafc'), new THREE.Color('#ffb085'), new THREE.Color('#f6ad55')],
    LATE: [new THREE.Color('#f8fafc'), new THREE.Color('#ffb085'), new THREE.Color('#f6ad55')],
    MISS: [new THREE.Color('#cbd5e1'), new THREE.Color('#94a3b8')],
    ZING: [new THREE.Color('#ff5a5f'), new THREE.Color('#ffd43b'), new THREE.Color('#ffffff')],
  };

  // Pre-allocated scratch objects (zero per-frame allocations)
  const _matrix = new THREE.Matrix4();
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _scale = new THREE.Vector3();
  const _euler = new THREE.Euler();
  const _dir = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  const _color = new THREE.Color();
  const _hideScale = new THREE.Vector3(0, 0, 0);

  function createPool(maxCount, geometry, material) {
    const mesh = new THREE.InstancedMesh(geometry, material, maxCount);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;

    const px = new Float32Array(maxCount);
    const py = new Float32Array(maxCount);
    const pz = new Float32Array(maxCount);
    const vx = new Float32Array(maxCount);
    const vy = new Float32Array(maxCount);
    const vz = new Float32Array(maxCount);
    const rx = new Float32Array(maxCount);
    const ry = new Float32Array(maxCount);
    const rz = new Float32Array(maxCount);
    const avx = new Float32Array(maxCount);
    const avy = new Float32Array(maxCount);
    const avz = new Float32Array(maxCount);
    const age = new Float32Array(maxCount);
    const life = new Float32Array(maxCount);
    const baseScale = new Float32Array(maxCount);
    const gravity = new Float32Array(maxCount);
    const drag = new Float32Array(maxCount);
    const phase = new Float32Array(maxCount);
    const active = new Uint8Array(maxCount);

    _pos.set(0, -100, 0);
    _quat.identity();
    _matrix.compose(_pos, _quat, _hideScale);
    _color.setRGB(1, 1, 1);

    for (let i = 0; i < maxCount; i++) {
      mesh.setMatrixAt(i, _matrix);
      mesh.setColorAt(i, _color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

    group.add(mesh);

    return {
      max: maxCount,
      cursor: 0,
      mesh,
      px, py, pz,
      vx, vy, vz,
      rx, ry, rz,
      avx, avy, avz,
      age, life,
      baseScale,
      gravity,
      drag,
      phase,
      active,
      matrixDirty: false,
      colorDirty: false,
    };
  }

  function spawnFromPool(pool, opts) {
    const i = pool.cursor;
    pool.cursor = (pool.cursor + 1) % pool.max;

    pool.active[i] = 1;
    pool.age[i] = 0;
    pool.life[i] = opts.life;
    pool.px[i] = opts.x;
    pool.py[i] = opts.y;
    pool.pz[i] = opts.z;
    pool.vx[i] = opts.vx;
    pool.vy[i] = opts.vy;
    pool.vz[i] = opts.vz;
    pool.rx[i] = opts.rx ?? randRange(0, Math.PI * 2);
    pool.ry[i] = opts.ry ?? randRange(0, Math.PI * 2);
    pool.rz[i] = opts.rz ?? randRange(0, Math.PI * 2);
    pool.avx[i] = opts.avx ?? 0;
    pool.avy[i] = opts.avy ?? 0;
    pool.avz[i] = opts.avz ?? 0;
    pool.baseScale[i] = opts.scale;
    pool.gravity[i] = opts.gravity;
    pool.drag[i] = opts.drag;
    pool.phase[i] = opts.phase ?? randRange(0, Math.PI * 2);

    pool.mesh.setColorAt(i, opts.color);
    pool.colorDirty = true;
    pool.matrixDirty = true;
  }

  function clearPool(pool) {
    _pos.set(0, -100, 0);
    _quat.identity();
    _matrix.compose(_pos, _quat, _hideScale);
    for (let i = 0; i < pool.max; i++) {
      pool.active[i] = 0;
      pool.age[i] = 0;
      pool.mesh.setMatrixAt(i, _matrix);
    }
    pool.matrixDirty = true;
    pool.mesh.instanceMatrix.needsUpdate = true;
  }

  // 1. Soft textured dust/chalk puffs (replaces hard-edged icosahedrons)
  const softDustTex = (() => {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0.0, 'rgba(255, 250, 240, 0.85)');
    g.addColorStop(0.45, 'rgba(235, 218, 188, 0.42)');
    g.addColorStop(1.0, 'rgba(235, 218, 188, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();
  const dustGeo = new THREE.SphereGeometry(0.16, 10, 8);
  const dustMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    map: softDustTex,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  const dustPool = createPool(96, dustGeo, dustMat);

  // 2. Hit sparks (elongated unlit diamond shards oriented along velocity)
  const sparkGeo = new THREE.OctahedronGeometry(0.06, 0);
  sparkGeo.scale(0.55, 2.4, 0.55);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const sparkPool = createPool(140, sparkGeo, sparkMat);

  // 3. Confetti (fluttering double-sided paper planes with camera-near fade so quads NEVER block the lens!)
  const confettiGeo = new THREE.PlaneGeometry(0.18, 0.10);
  const confettiMat = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 vColor;
      varying float vCamDist;
      void main() {
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vCamDist = -mvPos.z;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vCamDist;
      void main() {
        // Cleanly fade & discard any confetti piece close to the camera lens
        float nearFade = smoothstep(2.2, 6.2, vCamDist);
        if (nearFade < 0.02) discard;
        gl_FragColor = vec4(vColor, nearFade * 0.94);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const confettiPool = createPool(240, confettiGeo, confettiMat);

  // 4. Wood splinters (stylized timber chips)
  const woodGeo = new THREE.BoxGeometry(0.045, 0.22, 0.032);
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.68,
    metalness: 0.05,
  });
  const woodPool = createPool(64, woodGeo, woodMat);

  // 5. Stadium Fireworks (luminous HDR skyburst streaks that catch bloom)
  const fireworkGeo = new THREE.OctahedronGeometry(0.16, 0);
  fireworkGeo.scale(0.55, 2.8, 0.55);
  const fireworkMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireworkPool = createPool(260, fireworkGeo, fireworkMat);

  const fireworkPalettes = [
    [new THREE.Color(1.9, 1.45, 0.35), new THREE.Color(2.0, 1.85, 0.85), new THREE.Color(1.9, 0.72, 0.2)],
    [new THREE.Color(0.35, 1.65, 2.0), new THREE.Color(1.7, 1.95, 2.0), new THREE.Color(0.25, 1.85, 1.2)],
    [new THREE.Color(2.0, 0.45, 0.55), new THREE.Color(2.0, 1.45, 0.4), new THREE.Color(1.95, 1.85, 1.9)],
    [new THREE.Color(0.4, 1.95, 1.15), new THREE.Color(1.9, 1.75, 0.45), new THREE.Color(1.8, 2.0, 1.85)],
  ];

  // Crisp expanding impact ring for sweet-spot bat hits
  const ringGeo = new THREE.RingGeometry(0.18, 0.34, 24);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffd94a,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const impactRing = new THREE.Mesh(ringGeo, ringMat);
  impactRing.visible = false;
  impactRing.frustumCulled = false;
  group.add(impactRing);
  let ringAge = 0;
  let ringLife = 0.32;
  let ringMaxScale = 3.2;

  function triggerImpactRing(pos, colorHex, maxScale, life) {
    impactRing.position.set(pos.x, pos.y, pos.z);
    // Slightly face up-back toward broadcast camera
    impactRing.rotation.set(-0.22, 0, 0);
    ringMat.color.set(colorHex);
    ringMat.opacity = 0.92;
    ringAge = 0;
    ringLife = life;
    ringMaxScale = maxScale;
    impactRing.scale.setScalar(0.35);
    impactRing.visible = true;
  }

  // ===== Dynamic Crossed Ribbon Trail =====
  const MAX_TRAIL = 68;
  // 2 perpendicular ribbons (horizontal + vertical) => 4 vertices per sample point
  const trailPositions = new Float32Array(MAX_TRAIL * 4 * 3);
  const trailAlphas = new Float32Array(MAX_TRAIL * 4);
  const trailIndices = new Uint16Array((MAX_TRAIL - 1) * 12);

  for (let i = 0; i < MAX_TRAIL - 1; i++) {
    const r1Base = i * 4;
    const r1Next = (i + 1) * 4;
    const idx = i * 12;

    // Horizontal strip: (r1Base + 0, r1Base + 1) -> (r1Next + 0, r1Next + 1)
    trailIndices[idx + 0] = r1Base + 0;
    trailIndices[idx + 1] = r1Base + 1;
    trailIndices[idx + 2] = r1Next + 0;
    trailIndices[idx + 3] = r1Base + 1;
    trailIndices[idx + 4] = r1Next + 1;
    trailIndices[idx + 5] = r1Next + 0;

    // Vertical strip: (r1Base + 2, r1Base + 3) -> (r1Next + 2, r1Next + 3)
    trailIndices[idx + 6] = r1Base + 2;
    trailIndices[idx + 7] = r1Base + 3;
    trailIndices[idx + 8] = r1Next + 2;
    trailIndices[idx + 9] = r1Base + 3;
    trailIndices[idx + 10] = r1Next + 3;
    trailIndices[idx + 11] = r1Next + 2;
  }

  const trailGeo = new THREE.BufferGeometry();
  const trailPosAttr = new THREE.BufferAttribute(trailPositions, 3);
  trailPosAttr.setUsage(THREE.DynamicDrawUsage);
  const trailAlphaAttr = new THREE.BufferAttribute(trailAlphas, 1);
  trailAlphaAttr.setUsage(THREE.DynamicDrawUsage);
  trailGeo.setAttribute('position', trailPosAttr);
  trailGeo.setAttribute('aAlpha', trailAlphaAttr);
  trailGeo.setIndex(new THREE.BufferAttribute(trailIndices, 1));
  trailGeo.setDrawRange(0, 0);

  const trailColor = new THREE.Color('#ffffff');
  const trailHotColor = new THREE.Color('#fff5c0');
  const trailMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: trailColor },
      uHotColor: { value: trailHotColor },
      uOpacity: { value: 0.85 },
      uGlow: { value: 0.45 },
    },
    vertexShader: `
      attribute float aAlpha;
      varying float vAlpha;
      void main() {
        vAlpha = aAlpha;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uHotColor;
      uniform float uOpacity;
      uniform float uGlow;
      varying float vAlpha;
      void main() {
        float a = vAlpha * uOpacity;
        if (a < 0.01) discard;
        vec3 col = mix(uColor, uHotColor, smoothstep(0.48, 1.0, vAlpha) * uGlow);
        gl_FragColor = vec4(col, a);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const trailMesh = new THREE.Mesh(trailGeo, trailMat);
  trailMesh.frustumCulled = false;
  trailMesh.renderOrder = 4;
  group.add(trailMesh);

  // Pre-allocated trail point buffer (oldest at 0, newest at trailCount - 1)
  const trailPts = new Float32Array(MAX_TRAIL * 3);
  let trailCount = 0;
  let trailFade = 1.0;
  let trailActiveLast = false;
  let trailBaseWidth = 0.088;
  let trailIsComet = false;
  let cometEmberTimer = 0;
  const _tan = new THREE.Vector3();
  const _sideA = new THREE.Vector3();
  const _sideB = new THREE.Vector3();
  const _worldAlt = new THREE.Vector3(0, 0, 1);

  function rebuildTrailGeometry() {
    if (trailCount < 2) {
      trailGeo.setDrawRange(0, 0);
      return;
    }

    const baseHalfWidth = trailBaseWidth;
    for (let i = 0; i < trailCount; i++) {
      const t = i / (trailCount - 1); // 0 = tail, 1 = ball head
      const halfW = baseHalfWidth * (0.08 + 0.92 * Math.pow(t, trailIsComet ? 0.72 : 0.85));
      const alpha = Math.pow(t, trailIsComet ? 1.25 : 1.55);

      const pi = i * 3;
      const cx = trailPts[pi];
      const cy = trailPts[pi + 1];
      const cz = trailPts[pi + 2];

      if (i === 0) {
        _tan.set(trailPts[3] - cx, trailPts[4] - cy, trailPts[5] - cz);
      } else if (i === trailCount - 1) {
        _tan.set(cx - trailPts[pi - 3], cy - trailPts[pi - 2], cz - trailPts[pi - 1]);
      } else {
        _tan.set(trailPts[pi + 3] - trailPts[pi - 3], trailPts[pi + 4] - trailPts[pi - 2], trailPts[pi + 5] - trailPts[pi - 1]);
      }

      if (_tan.lengthSq() < 1e-6) {
        _tan.set(0, 0, -1);
      } else {
        _tan.normalize();
      }

      if (Math.abs(_tan.y) > 0.92) {
        _sideA.crossVectors(_tan, _worldAlt).normalize();
      } else {
        _sideA.crossVectors(_tan, _up).normalize();
      }
      _sideB.crossVectors(_tan, _sideA).normalize();

      const vi = i * 4 * 3;
      // Ribbon 1 (horizontal)
      trailPositions[vi + 0] = cx - _sideA.x * halfW;
      trailPositions[vi + 1] = cy - _sideA.y * halfW;
      trailPositions[vi + 2] = cz - _sideA.z * halfW;

      trailPositions[vi + 3] = cx + _sideA.x * halfW;
      trailPositions[vi + 4] = cy + _sideA.y * halfW;
      trailPositions[vi + 5] = cz + _sideA.z * halfW;

      // Ribbon 2 (vertical)
      trailPositions[vi + 6] = cx - _sideB.x * halfW;
      trailPositions[vi + 7] = cy - _sideB.y * halfW;
      trailPositions[vi + 8] = cz - _sideB.z * halfW;

      trailPositions[vi + 9] = cx + _sideB.x * halfW;
      trailPositions[vi + 10] = cy + _sideB.y * halfW;
      trailPositions[vi + 11] = cz + _sideB.z * halfW;

      const ai = i * 4;
      trailAlphas[ai + 0] = alpha;
      trailAlphas[ai + 1] = alpha;
      trailAlphas[ai + 2] = alpha;
      trailAlphas[ai + 3] = alpha;
    }

    trailPosAttr.needsUpdate = true;
    trailAlphaAttr.needsUpdate = true;
    trailGeo.setDrawRange(0, (trailCount - 1) * 12);
  }

  function emitCometEmber(bx, by, bz) {
    const pal = sparkPalettes.PERFECT;
    spawnFromPool(sparkPool, {
      x: bx + randRange(-0.08, 0.08),
      y: by + randRange(-0.08, 0.08),
      z: bz + randRange(-0.08, 0.08),
      vx: randRange(-1.4, 1.4),
      vy: randRange(-0.6, 1.8),
      vz: randRange(-1.4, 1.4),
      scale: randRange(0.55, 1.15),
      life: randRange(0.22, 0.42),
      gravity: 4.5,
      drag: 2.8,
      color: pal[(Math.random() * pal.length) | 0],
    });
  }

  function updateTrail(ballPos, active = false, colorHex, options) {
    if (colorHex !== undefined && colorHex !== null) {
      trailColor.set(colorHex);
    }

    if (!active || !ballPos) {
      trailActiveLast = false;
      trailIsComet = false;
      return;
    }

    // Automatically upgrade soaring orange/gold SIX trajectories to glowing comet ribbon
    const hexNum = trailColor.getHex();
    const isFieryHex = hexNum === 0xff7b29 || hexNum === 0xff9f1c || hexNum === 0xff6b2b || hexNum === 0xffaa00;
    const isComet = Boolean(
      (options && (options.comet || options.style === 'comet' || (options.intensity ?? 1) > 1.15)) ||
      isFieryHex
    );
    trailIsComet = isComet;
    trailBaseWidth = isComet ? 0.165 : 0.092;
    trailMat.uniforms.uGlow.value = isComet ? 0.72 : 0.45;
    if (isComet) {
      trailHotColor.setHex(0xfff6b8);
    } else {
      trailHotColor.setHex(0xfffff5);
    }

    trailFade = 1.0;
    trailMat.uniforms.uOpacity.value = isComet ? 0.94 : 0.86;

    const bx = ballPos.x;
    const by = ballPos.y;
    const bz = ballPos.z;

    if (!trailActiveLast || trailCount === 0) {
      trailActiveLast = true;
      trailPts[0] = bx;
      trailPts[1] = by;
      trailPts[2] = bz;
      trailCount = 1;
      cometEmberTimer = 0;
      rebuildTrailGeometry();
      return;
    }

    const lastIdx = (trailCount - 1) * 3;
    const dx = bx - trailPts[lastIdx];
    const dy = by - trailPts[lastIdx + 1];
    const dz = bz - trailPts[lastIdx + 2];
    const distSq = dx * dx + dy * dy + dz * dz;

    if (distSq >= 0.015) {
      if (trailCount < MAX_TRAIL) {
        const ni = trailCount * 3;
        trailPts[ni] = bx;
        trailPts[ni + 1] = by;
        trailPts[ni + 2] = bz;
        trailCount++;
      } else {
        // Shift left in-place (zero allocation)
        trailPts.copyWithin(0, 3);
        const ni = (MAX_TRAIL - 1) * 3;
        trailPts[ni] = bx;
        trailPts[ni + 1] = by;
        trailPts[ni + 2] = bz;
      }

      if (isComet) {
        cometEmberTimer++;
        if (cometEmberTimer % 2 === 0) {
          emitCometEmber(bx, by, bz);
        }
      }
    } else {
      // Glue tip smoothly to live ball position
      trailPts[lastIdx] = bx;
      trailPts[lastIdx + 1] = by;
      trailPts[lastIdx + 2] = bz;
    }

    rebuildTrailGeometry();
  }

  function clearTrail() {
    trailCount = 0;
    trailActiveLast = false;
    trailIsComet = false;
    trailFade = 0;
    trailGeo.setDrawRange(0, 0);
  }

  // ===== Emitters =====
  function emitDust(pos, count = 10) {
    if (!pos) return;
    const n = clamp(Math.round(count), 1, 32);
    for (let i = 0; i < n; i++) {
      const ang = randRange(0, Math.PI * 2);
      const spd = randRange(0.7, 2.8);
      spawnFromPool(dustPool, {
        x: pos.x + Math.cos(ang) * randRange(0, 0.14),
        y: Math.max(0.05, pos.y + randRange(0, 0.08)),
        z: pos.z + Math.sin(ang) * randRange(0, 0.14),
        vx: Math.cos(ang) * spd,
        vy: randRange(0.9, 2.7),
        vz: Math.sin(ang) * spd,
        avx: randRange(-3, 3),
        avy: randRange(-3, 3),
        avz: randRange(-3, 3),
        scale: randRange(0.65, 1.55),
        life: randRange(0.38, 0.72),
        gravity: 3.2,
        drag: 3.8,
        color: dustPalette[i % dustPalette.length],
      });
    }
  }

  function emitHitSparks(pos, quality = 'GOOD') {
    if (!pos) return;
    const q = String(quality || 'GOOD').toUpperCase();
    const palette = sparkPalettes[q] || sparkPalettes.GOOD;

    let count = 18;
    let speedMin = 4.5;
    let speedMax = 11.5;
    let scaleMin = 0.85;
    let scaleMax = 1.65;
    let lifeMin = 0.25;
    let lifeMax = 0.5;

    if (q === 'PERFECT') {
      count = 46;
      speedMin = 7.0;
      speedMax = 19.0;
      scaleMin = 1.15;
      scaleMax = 2.55;
      lifeMin = 0.36;
      lifeMax = 0.72;
      triggerImpactRing(pos, '#ffd94a', 4.4, 0.38);
    } else if (q === 'GOOD') {
      count = 22;
      speedMin = 5.0;
      speedMax = 12.5;
      scaleMin = 0.9;
      scaleMax = 1.7;
      lifeMin = 0.24;
      lifeMax = 0.48;
      triggerImpactRing(pos, '#20c997', 2.6, 0.26);
    } else if (q === 'EARLY' || q === 'LATE') {
      count = 12;
      speedMin = 3.2;
      speedMax = 8.0;
      scaleMin = 0.65;
      scaleMax = 1.2;
      lifeMin = 0.18;
      lifeMax = 0.36;
    } else {
      count = 6;
      speedMin = 2.0;
      speedMax = 4.5;
      scaleMin = 0.45;
      scaleMax = 0.8;
      lifeMin = 0.15;
      lifeMax = 0.28;
    }

    for (let i = 0; i < count; i++) {
      // Starburst spherical distribution with slight bias toward pitch forward (-Z)
      const theta = randRange(0, Math.PI * 2);
      const phi = Math.acos(randRange(-0.85, 0.98));
      const spd = randRange(speedMin, speedMax);
      const sinP = Math.sin(phi);
      spawnFromPool(sparkPool, {
        x: pos.x,
        y: pos.y,
        z: pos.z,
        vx: Math.cos(theta) * sinP * spd,
        vy: Math.cos(phi) * spd * 0.85 + 2.2,
        vz: Math.sin(theta) * sinP * spd,
        scale: randRange(scaleMin, scaleMax),
        life: randRange(lifeMin, lifeMax),
        gravity: q === 'PERFECT' ? 12.5 : 14.0,
        drag: 2.2,
        color: palette[i % palette.length],
      });
    }
  }

  function emitConfetti(pos, count = 70, avoidPos) {
    // Keep celebratory confetti centered around pitch/outfield sky — never in front of the camera lens
    const rawX = pos ? pos.x : 0;
    const rawZ = pos ? pos.z : 2.0;
    const cx = clamp(rawX, -28, 28);
    const cy = pos ? clamp(pos.y, 4.8, 10.5) : 7.5;
    const cz = rawZ > 7.5 ? 2.5 : clamp(rawZ, -28, 6.0);
    const n = clamp(Math.round(count), 1, 160);

    for (let i = 0; i < n; i++) {
      const ang = randRange(0, Math.PI * 2);
      const rOff = randRange(0.8, 4.6);
      let sx = cx + Math.cos(ang) * rOff;
      let sy = cy + randRange(-0.8, 4.8);
      let sz = cz + Math.sin(ang) * rOff;

      // Push clear of caller-provided avoidPos (camera position) if supplied
      if (avoidPos) {
        const dx = sx - avoidPos.x;
        const dy = sy - avoidPos.y;
        const dz = sz - avoidPos.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq < 64) {
          const inv = 8.5 / Math.sqrt(Math.max(0.01, dSq));
          sx = avoidPos.x + dx * inv;
          sy = Math.max(4.0, avoidPos.y + dy * inv);
          sz = avoidPos.z + dz * inv;
        }
      }

      const spread = randRange(1.5, 9.5);
      spawnFromPool(confettiPool, {
        x: sx,
        y: sy,
        z: sz,
        vx: Math.cos(ang) * spread * 0.52,
        vy: randRange(2.4, 7.8),
        vz: Math.sin(ang) * spread * 0.52,
        avx: randRange(-9, 9),
        avy: randRange(-7, 7),
        avz: randRange(-9, 9),
        scale: randRange(0.68, 1.15),
        life: randRange(2.1, 3.8),
        gravity: 3.6,
        drag: 1.65,
        color: confettiPalette[i % confettiPalette.length],
      });
    }
  }

  function emitWoodSplinters(pos) {
    if (!pos) return;
    // Wooden stump/bail chips
    for (let i = 0; i < 18; i++) {
      const ang = randRange(0, Math.PI * 2);
      const spd = randRange(2.8, 7.8);
      spawnFromPool(woodPool, {
        x: pos.x + randRange(-0.18, 0.18),
        y: pos.y + randRange(0.1, 0.65),
        z: pos.z + randRange(-0.08, 0.08),
        vx: Math.cos(ang) * spd,
        vy: randRange(3.2, 8.2),
        vz: Math.abs(Math.sin(ang)) * spd * 0.8 + randRange(0.6, 2.8),
        avx: randRange(-16, 16),
        avy: randRange(-14, 14),
        avz: randRange(-16, 16),
        scale: randRange(0.65, 1.35),
        life: randRange(0.65, 1.15),
        gravity: 16.5,
        drag: 0.7,
        color: woodPalette[i % woodPalette.length],
      });
    }

    // Zing LED sparks from shattered stumps
    const zingPal = sparkPalettes.ZING;
    for (let i = 0; i < 20; i++) {
      const ang = randRange(0, Math.PI * 2);
      const spd = randRange(3.5, 10.5);
      spawnFromPool(sparkPool, {
        x: pos.x + randRange(-0.16, 0.16),
        y: pos.y + randRange(0.35, 0.85),
        z: pos.z,
        vx: Math.cos(ang) * spd,
        vy: randRange(2.5, 7.8),
        vz: Math.sin(ang) * spd * 0.7 + 1.5,
        scale: randRange(0.85, 1.65),
        life: randRange(0.28, 0.56),
        gravity: 13.5,
        drag: 2.0,
        color: zingPal[i % zingPal.length],
      });
    }

    triggerImpactRing({ x: pos.x, y: pos.y + 0.55, z: pos.z }, '#ff5a5f', 2.4, 0.28);
  }

  // ===== Pool Simulation =====
  function stepDust(dt) {
    let any = false;
    for (let i = 0; i < dustPool.max; i++) {
      if (!dustPool.active[i]) continue;
      any = true;
      dustPool.age[i] += dt;
      const t = dustPool.age[i] / dustPool.life[i];
      if (t >= 1) {
        dustPool.active[i] = 0;
        _pos.set(0, -100, 0);
        _quat.identity();
        _matrix.compose(_pos, _quat, _hideScale);
        dustPool.mesh.setMatrixAt(i, _matrix);
        dustPool.matrixDirty = true;
        continue;
      }

      const d = Math.exp(-dustPool.drag[i] * dt);
      dustPool.vx[i] *= d;
      dustPool.vy[i] = dustPool.vy[i] * d - dustPool.gravity[i] * dt * 0.25;
      dustPool.vz[i] *= d;

      dustPool.px[i] += dustPool.vx[i] * dt;
      dustPool.py[i] = Math.max(0.05, dustPool.py[i] + dustPool.vy[i] * dt);
      dustPool.pz[i] += dustPool.vz[i] * dt;

      dustPool.rx[i] += dustPool.avx[i] * dt;
      dustPool.ry[i] += dustPool.avy[i] * dt;
      dustPool.rz[i] += dustPool.avz[i] * dt;

      // Puff grows rapidly then softly shrinks out
      const grow = t < 0.28 ? lerpScalar(0.35, 1.35, t / 0.28) : lerpScalar(1.35, 0.0, (t - 0.28) / 0.72);
      const s = dustPool.baseScale[i] * Math.max(0.001, grow);

      _pos.set(dustPool.px[i], dustPool.py[i], dustPool.pz[i]);
      _euler.set(dustPool.rx[i], dustPool.ry[i], dustPool.rz[i]);
      _quat.setFromEuler(_euler);
      _scale.set(s, s * 0.75, s);
      _matrix.compose(_pos, _quat, _scale);
      dustPool.mesh.setMatrixAt(i, _matrix);
    }
    if (any || dustPool.matrixDirty) {
      dustPool.mesh.instanceMatrix.needsUpdate = true;
      dustPool.matrixDirty = false;
    }
    if (dustPool.colorDirty && dustPool.mesh.instanceColor) {
      dustPool.mesh.instanceColor.needsUpdate = true;
      dustPool.colorDirty = false;
    }
  }

  function stepSparks(dt) {
    let any = false;
    for (let i = 0; i < sparkPool.max; i++) {
      if (!sparkPool.active[i]) continue;
      any = true;
      sparkPool.age[i] += dt;
      const t = sparkPool.age[i] / sparkPool.life[i];
      if (t >= 1) {
        sparkPool.active[i] = 0;
        _pos.set(0, -100, 0);
        _quat.identity();
        _matrix.compose(_pos, _quat, _hideScale);
        sparkPool.mesh.setMatrixAt(i, _matrix);
        sparkPool.matrixDirty = true;
        continue;
      }

      const d = Math.exp(-sparkPool.drag[i] * dt);
      sparkPool.vx[i] *= d;
      sparkPool.vy[i] = sparkPool.vy[i] * d - sparkPool.gravity[i] * dt;
      sparkPool.vz[i] *= d;

      sparkPool.px[i] += sparkPool.vx[i] * dt;
      sparkPool.py[i] += sparkPool.vy[i] * dt;
      sparkPool.pz[i] += sparkPool.vz[i] * dt;

      if (sparkPool.py[i] < 0.03) {
        sparkPool.py[i] = 0.03;
        sparkPool.vy[i] = Math.abs(sparkPool.vy[i]) * 0.35;
      }

      // Align streak along velocity vector
      _dir.set(sparkPool.vx[i], sparkPool.vy[i], sparkPool.vz[i]);
      const speed = _dir.length();
      if (speed > 0.05) {
        _dir.multiplyScalar(1 / speed);
        _quat.setFromUnitVectors(_up, _dir);
      } else {
        _quat.identity();
      }

      const fade = 1 - t * t;
      const stretch = clamp(0.6 + speed * 0.14, 0.5, 2.8);
      const s = sparkPool.baseScale[i] * fade;

      _pos.set(sparkPool.px[i], sparkPool.py[i], sparkPool.pz[i]);
      _scale.set(s * 0.85, s * stretch, s * 0.85);
      _matrix.compose(_pos, _quat, _scale);
      sparkPool.mesh.setMatrixAt(i, _matrix);
    }
    if (any || sparkPool.matrixDirty) {
      sparkPool.mesh.instanceMatrix.needsUpdate = true;
      sparkPool.matrixDirty = false;
    }
    if (sparkPool.colorDirty && sparkPool.mesh.instanceColor) {
      sparkPool.mesh.instanceColor.needsUpdate = true;
      sparkPool.colorDirty = false;
    }
  }

  function stepConfetti(dt, tNow) {
    let any = false;
    for (let i = 0; i < confettiPool.max; i++) {
      if (!confettiPool.active[i]) continue;
      any = true;
      confettiPool.age[i] += dt;
      const t = confettiPool.age[i] / confettiPool.life[i];
      if (t >= 1) {
        confettiPool.active[i] = 0;
        _pos.set(0, -100, 0);
        _quat.identity();
        _matrix.compose(_pos, _quat, _hideScale);
        confettiPool.mesh.setMatrixAt(i, _matrix);
        confettiPool.matrixDirty = true;
        continue;
      }

      const d = Math.exp(-confettiPool.drag[i] * dt);
      const ph = confettiPool.phase[i];
      const sway = Math.sin(tNow * 5.2 + ph) * 2.1;

      confettiPool.vx[i] = confettiPool.vx[i] * d + sway * dt;
      confettiPool.vy[i] = Math.max(-2.7, confettiPool.vy[i] * d - confettiPool.gravity[i] * dt);
      confettiPool.vz[i] = confettiPool.vz[i] * d + Math.cos(tNow * 4.1 + ph) * 1.4 * dt;

      confettiPool.px[i] += confettiPool.vx[i] * dt;
      confettiPool.py[i] += confettiPool.vy[i] * dt;
      confettiPool.pz[i] += confettiPool.vz[i] * dt;

      if (confettiPool.py[i] < 0.04) {
        confettiPool.py[i] = 0.04;
        confettiPool.vy[i] = 0;
        confettiPool.vx[i] *= 0.6;
        confettiPool.vz[i] *= 0.6;
        confettiPool.avx[i] *= 0.5;
        confettiPool.avy[i] *= 0.5;
        confettiPool.avz[i] *= 0.5;
      } else {
        confettiPool.rx[i] += confettiPool.avx[i] * dt;
        confettiPool.ry[i] += confettiPool.avy[i] * dt;
        confettiPool.rz[i] += confettiPool.avz[i] * dt;
      }

      const shrink = t > 0.78 ? (1 - t) / 0.22 : 1.0;
      const s = confettiPool.baseScale[i] * Math.max(0.001, shrink);

      _pos.set(confettiPool.px[i], confettiPool.py[i], confettiPool.pz[i]);
      _euler.set(confettiPool.rx[i], confettiPool.ry[i], confettiPool.rz[i]);
      _quat.setFromEuler(_euler);
      _scale.set(s, s, s);
      _matrix.compose(_pos, _quat, _scale);
      confettiPool.mesh.setMatrixAt(i, _matrix);
    }
    if (any || confettiPool.matrixDirty) {
      confettiPool.mesh.instanceMatrix.needsUpdate = true;
      confettiPool.matrixDirty = false;
    }
    if (confettiPool.colorDirty && confettiPool.mesh.instanceColor) {
      confettiPool.mesh.instanceColor.needsUpdate = true;
      confettiPool.colorDirty = false;
    }
  }

  function stepWood(dt) {
    let any = false;
    for (let i = 0; i < woodPool.max; i++) {
      if (!woodPool.active[i]) continue;
      any = true;
      woodPool.age[i] += dt;
      const t = woodPool.age[i] / woodPool.life[i];
      if (t >= 1) {
        woodPool.active[i] = 0;
        _pos.set(0, -100, 0);
        _quat.identity();
        _matrix.compose(_pos, _quat, _hideScale);
        woodPool.mesh.setMatrixAt(i, _matrix);
        woodPool.matrixDirty = true;
        continue;
      }

      const d = Math.exp(-woodPool.drag[i] * dt);
      woodPool.vx[i] *= d;
      woodPool.vy[i] = woodPool.vy[i] * d - woodPool.gravity[i] * dt;
      woodPool.vz[i] *= d;

      woodPool.px[i] += woodPool.vx[i] * dt;
      woodPool.py[i] += woodPool.vy[i] * dt;
      woodPool.pz[i] += woodPool.vz[i] * dt;

      if (woodPool.py[i] < 0.04) {
        woodPool.py[i] = 0.04;
        woodPool.vy[i] = Math.abs(woodPool.vy[i]) * 0.42;
        woodPool.vx[i] *= 0.72;
        woodPool.vz[i] *= 0.72;
      }

      woodPool.rx[i] += woodPool.avx[i] * dt;
      woodPool.ry[i] += woodPool.avy[i] * dt;
      woodPool.rz[i] += woodPool.avz[i] * dt;

      const shrink = t > 0.72 ? (1 - t) / 0.28 : 1.0;
      const s = woodPool.baseScale[i] * Math.max(0.001, shrink);

      _pos.set(woodPool.px[i], woodPool.py[i], woodPool.pz[i]);
      _euler.set(woodPool.rx[i], woodPool.ry[i], woodPool.rz[i]);
      _quat.setFromEuler(_euler);
      _scale.set(s, s, s);
      _matrix.compose(_pos, _quat, _scale);
      woodPool.mesh.setMatrixAt(i, _matrix);
    }
    if (any || woodPool.matrixDirty) {
      woodPool.mesh.instanceMatrix.needsUpdate = true;
      woodPool.matrixDirty = false;
    }
    if (woodPool.colorDirty && woodPool.mesh.instanceColor) {
      woodPool.mesh.instanceColor.needsUpdate = true;
      woodPool.colorDirty = false;
    }
  }

  function emitFireworks(burstCount = 3) {
    const count = clamp(Math.round(burstCount), 1, 6);
    for (let b = 0; b < count; b++) {
      // Spread bursts around the forward stadium sky above the stands
      const arcAngle = randRange(-1.18, 1.18);
      const radius = randRange(46, 58);
      const bx = Math.sin(arcAngle) * radius;
      const by = randRange(21, 32);
      const bz = -Math.cos(arcAngle) * radius;
      const pal = fireworkPalettes[(Math.random() * fireworkPalettes.length) | 0];
      const sparksPerBurst = 44;

      for (let i = 0; i < sparksPerBurst; i++) {
        const theta = randRange(0, Math.PI * 2);
        const phi = Math.acos(randRange(-1, 1));
        const spd = randRange(7.5, 19.5);
        const sinP = Math.sin(phi);
        spawnFromPool(fireworkPool, {
          x: bx + randRange(-0.4, 0.4),
          y: by + randRange(-0.4, 0.4),
          z: bz + randRange(-0.4, 0.4),
          vx: Math.cos(theta) * sinP * spd,
          vy: Math.cos(phi) * spd + 2.8,
          vz: Math.sin(theta) * sinP * spd,
          scale: randRange(1.0, 2.2),
          life: randRange(0.95, 1.65),
          gravity: 7.4,
          drag: 1.55,
          color: pal[i % pal.length],
        });
      }
    }
  }

  function stepFireworks(dt) {
    let any = false;
    for (let i = 0; i < fireworkPool.max; i++) {
      if (!fireworkPool.active[i]) continue;
      any = true;
      fireworkPool.age[i] += dt;
      const t = fireworkPool.age[i] / fireworkPool.life[i];
      if (t >= 1) {
        fireworkPool.active[i] = 0;
        _pos.set(0, -100, 0);
        _quat.identity();
        _matrix.compose(_pos, _quat, _hideScale);
        fireworkPool.mesh.setMatrixAt(i, _matrix);
        fireworkPool.matrixDirty = true;
        continue;
      }

      const d = Math.exp(-fireworkPool.drag[i] * dt);
      fireworkPool.vx[i] *= d;
      fireworkPool.vy[i] = fireworkPool.vy[i] * d - fireworkPool.gravity[i] * dt;
      fireworkPool.vz[i] *= d;

      fireworkPool.px[i] += fireworkPool.vx[i] * dt;
      fireworkPool.py[i] += fireworkPool.vy[i] * dt;
      fireworkPool.pz[i] += fireworkPool.vz[i] * dt;

      _dir.set(fireworkPool.vx[i], fireworkPool.vy[i], fireworkPool.vz[i]);
      const speed = _dir.length();
      if (speed > 0.05) {
        _dir.multiplyScalar(1 / speed);
        _quat.setFromUnitVectors(_up, _dir);
      } else {
        _quat.identity();
      }

      const twinkle = 0.72 + 0.28 * Math.sin(clock * 28 + fireworkPool.phase[i]);
      const fade = (1 - t) * (1 - t * 0.45) * twinkle;
      const stretch = clamp(0.8 + speed * 0.16, 0.7, 3.2);
      const s = fireworkPool.baseScale[i] * Math.max(0.001, fade);

      _pos.set(fireworkPool.px[i], fireworkPool.py[i], fireworkPool.pz[i]);
      _scale.set(s * 0.75, s * stretch, s * 0.75);
      _matrix.compose(_pos, _quat, _scale);
      fireworkPool.mesh.setMatrixAt(i, _matrix);
    }
    if (any || fireworkPool.matrixDirty) {
      fireworkPool.mesh.instanceMatrix.needsUpdate = true;
      fireworkPool.matrixDirty = false;
    }
    if (fireworkPool.colorDirty && fireworkPool.mesh.instanceColor) {
      fireworkPool.mesh.instanceColor.needsUpdate = true;
      fireworkPool.colorDirty = false;
    }
  }

  function lerpScalar(a, b, t) {
    return a + (b - a) * t;
  }

  let clock = 0;

  function update(dt) {
    const safeDt = clamp(dt || 0.016, 0.0001, 0.05);
    clock += safeDt;

    stepDust(safeDt);
    stepSparks(safeDt);
    stepConfetti(safeDt, clock);
    stepWood(safeDt);
    stepFireworks(safeDt);

    if (impactRing.visible) {
      ringAge += safeDt;
      const t = ringAge / ringLife;
      if (t >= 1) {
        impactRing.visible = false;
      } else {
        const ease = 1 - Math.pow(1 - t, 3);
        impactRing.scale.setScalar(lerpScalar(0.35, ringMaxScale, ease));
        ringMat.opacity = (1 - t) * (1 - t) * 0.9;
      }
    }

    // Smooth fade-out when trail is no longer actively fed
    if (!trailActiveLast && trailCount > 0) {
      trailFade = Math.max(0, trailFade - safeDt * 2.4);
      trailMat.uniforms.uOpacity.value = trailFade * 0.86;
      if (trailFade <= 0.01) {
        clearTrail();
      }
    }
  }

  function reset() {
    clearPool(dustPool);
    clearPool(sparkPool);
    clearPool(confettiPool);
    clearPool(woodPool);
    clearPool(fireworkPool);
    clearTrail();
    impactRing.visible = false;
  }

  return {
    emitDust,
    emitHitSparks,
    emitConfetti,
    emitWoodSplinters,
    emitFireworks,
    updateTrail,
    clearTrail,
    update,
    reset,
  };
}
