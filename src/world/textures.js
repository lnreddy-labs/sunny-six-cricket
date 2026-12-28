import * as THREE from 'three';

/**
 * Deterministic fast PRNG for crisp, repeatable procedural surface detail.
 */
function createRng(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Configure standard color texture settings.
 */
function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, wrapS = THREE.ClampToEdgeWrapping, wrapT = THREE.ClampToEdgeWrapping, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Mowed outfield turf texture mapped to a circular ground disc of radius
 * `outfieldRadius = config.FIELD.boundaryRadius + 3`.
 *
 * Includes:
 * - Concentric & subtle straight-mowed vibrant emerald/lime stripes
 * - Subtle stylized grass grain
 * - Slightly deeper apron outside the boundary rope
 * - Crisp white dashed 30-yard / inner circle ring
 * - Subtle boundary chalk line & soft inner halo around the square
 */
export function createOutfieldPBRTextures(config) {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const boundaryR = config.FIELD.boundaryRadius;
  const innerR = config.FIELD.innerCircleRadius;
  const outfieldR = boundaryR + 3;
  const pxPerMeter = (size / 2) / outfieldR;
  const rng = createRng(4242);

  // Roughness & bump canvases
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');
  rCtx.fillStyle = '#cfcfcf';
  rCtx.fillRect(0, 0, size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Base authentic deep stadium emerald fill
  ctx.fillStyle = '#295d28';
  ctx.fillRect(0, 0, size, size);

  // Authentic concentric mowed rings (subtle, photorealistic contrast)
  const ringStepM = 4.2;
  const maxRings = Math.ceil(outfieldR / ringStepM);
  for (let i = maxRings; i >= 1; i--) {
    const r = i * ringStepM * pxPerMeter;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? '#367432' : '#2a6028';
    ctx.fill();

    // Alternating grass nap sheen in roughness map
    rCtx.beginPath();
    rCtx.arc(cx, cy, r, 0, Math.PI * 2);
    rCtx.fillStyle = i % 2 === 0 ? '#bdbdbd' : '#dadada';
    rCtx.fill();
  }

  // Authentic cross-mowed pitch-axis bands (classic Test match square sheen)
  ctx.save();
  ctx.globalAlpha = 0.16;
  const stripeW = 3.5 * pxPerMeter;
  const count = Math.ceil(size / stripeW);
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#78b85c' : '#163816';
    ctx.fillRect(i * stripeW, 0, stripeW, size);
  }
  ctx.restore();

  rCtx.save();
  rCtx.globalAlpha = 0.18;
  for (let i = 0; i < count; i++) {
    rCtx.fillStyle = i % 2 === 0 ? '#9e9e9e' : '#e4e4e4';
    rCtx.fillRect(i * stripeW, 0, stripeW, size);
  }
  rCtx.restore();

  // Subtle organic patchiness (real stadium turf has slight sun/moisture variation)
  for (let i = 0; i < 42; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const pr = 24 + rng() * 68;
    const grad = ctx.createRadialGradient(px, py, 2, px, py, pr);
    const warm = rng() > 0.5;
    grad.addColorStop(0, warm ? 'rgba(110, 145, 58, 0.10)' : 'rgba(20, 52, 22, 0.12)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Slightly darker turf apron outside the boundary cushion
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, size / 2 + 2, 0, Math.PI * 2);
  ctx.arc(cx, cy, boundaryR * pxPerMeter, 0, Math.PI * 2, true);
  ctx.fillStyle = 'rgba(16, 44, 18, 0.48)';
  ctx.fill('evenodd');
  ctx.restore();

  // Warm natural grass tone around the central square
  const centerGlow = ctx.createRadialGradient(cx, cy, 4 * pxPerMeter, cx, cy, 19 * pxPerMeter);
  centerGlow.addColorStop(0, 'rgba(128, 168, 80, 0.16)');
  centerGlow.addColorStop(1, 'rgba(128, 168, 80, 0)');
  ctx.fillStyle = centerGlow;
  ctx.beginPath();
  ctx.arc(cx, cy, 19 * pxPerMeter, 0, Math.PI * 2);
  ctx.fill();

  // Fine organic grass-blade micro-noise (albedo + bump)
  ctx.save();
  bCtx.save();
  for (let i = 0; i < 24000; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.sqrt(rng()) * (size * 0.498);
    const gx = cx + Math.cos(a) * rad;
    const gy = cy + Math.sin(a) * rad;
    const bright = rng() > 0.48;
    ctx.fillStyle = bright ? 'rgba(126, 178, 82, 0.14)' : 'rgba(14, 42, 16, 0.16)';
    const w = 1.2 + rng() * 1.8;
    const h = 1.0 + rng() * 1.6;
    ctx.fillRect(gx, gy, w, h);

    bCtx.fillStyle = bright ? 'rgba(215, 215, 215, 0.35)' : 'rgba(48, 48, 48, 0.35)';
    bCtx.fillRect(gx, gy, w, h);
  }
  ctx.restore();
  bCtx.restore();

  // Soft outer vignette shadow near stadium bowl
  const edgeGrad = ctx.createRadialGradient(cx, cy, boundaryR * pxPerMeter * 0.80, cx, cy, outfieldR * pxPerMeter);
  edgeGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  edgeGrad.addColorStop(1, 'rgba(8, 26, 10, 0.42)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle boundary chalk line under the cushion
  ctx.save();
  ctx.strokeStyle = 'rgba(242, 240, 230, 0.72)';
  ctx.lineWidth = Math.max(2.5, 0.24 * pxPerMeter);
  ctx.beginPath();
  ctx.arc(cx, cy, boundaryR * pxPerMeter, 0, Math.PI * 2);
  ctx.stroke();

  // Authentic white chalk 30-yard circle (soft slightly weathered paint)
  ctx.strokeStyle = 'rgba(242, 240, 230, 0.86)';
  ctx.lineWidth = Math.max(3, 0.2 * pxPerMeter);
  ctx.setLineDash([Math.round(1.5 * pxPerMeter), Math.round(1.1 * pxPerMeter)]);
  ctx.beginPath();
  ctx.arc(cx, cy, innerR * pxPerMeter, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  const map = finalizeTexture(canvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 8;
  bumpMap.needsUpdate = true;
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 8;
  roughnessMap.needsUpdate = true;
  return { map, bumpMap, roughnessMap };
}

export function createOutfieldTexture(config) {
  return createOutfieldPBRTextures(config).map;
}

/**
 * Warm clay cricket pitch texture with popping, bowling, and return crease
 * white chalk markings, subtle darker bowler footmarks, and seam scuffs.
 */
export function createPitchPBRTextures(config) {
  const w = 512;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = createRng(9091);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d');
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d');
  rCtx.fillStyle = '#cccccc';
  rCtx.fillRect(0, 0, w, h);

  const pitchW = config.PITCH.width;
  const pitchL = config.PITCH.length;
  const halfL = pitchL / 2;

  const toX = (x) => (0.5 + x / pitchW) * w;
  const toY = (z) => (0.5 + z / pitchL) * h;

  // Authentic compacted sandy-loam clay base
  const baseGrad = ctx.createLinearGradient(0, 0, w, 0);
  baseGrad.addColorStop(0, '#a68d63');
  baseGrad.addColorStop(0.12, '#bfa578');
  baseGrad.addColorStop(0.5, '#cbb184');
  baseGrad.addColorStop(0.88, '#bfa578');
  baseGrad.addColorStop(1, '#a68d63');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle green grass verge blended along outer edges
  const leftVerge = ctx.createLinearGradient(0, 0, w * 0.11, 0);
  leftVerge.addColorStop(0, 'rgba(46, 98, 42, 0.72)');
  leftVerge.addColorStop(1, 'rgba(46, 98, 42, 0)');
  ctx.fillStyle = leftVerge;
  ctx.fillRect(0, 0, w * 0.11, h);

  const rightVerge = ctx.createLinearGradient(w, 0, w * 0.89, 0);
  rightVerge.addColorStop(0, 'rgba(46, 98, 42, 0.72)');
  rightVerge.addColorStop(1, 'rgba(46, 98, 42, 0)');
  ctx.fillStyle = rightVerge;
  ctx.fillRect(w * 0.89, 0, w * 0.11, h);

  // Subtle heavy-roller sheen bands along pitch
  ctx.save();
  rCtx.save();
  ctx.globalAlpha = 0.08;
  rCtx.globalAlpha = 0.16;
  for (let i = 0; i < 20; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#f5ebd1' : '#6e5630';
    ctx.fillRect(0, (i / 20) * h, w, h / 20);
    rCtx.fillStyle = i % 2 === 0 ? '#a8a8a8' : '#e0e0e0';
    rCtx.fillRect(0, (i / 20) * h, w, h / 20);
  }
  ctx.restore();
  rCtx.restore();

  // Fine compacted soil grain & bump micro-texture
  for (let i = 0; i < 9500; i++) {
    const gx = rng() * w;
    const gy = rng() * h;
    const bright = rng() > 0.5;
    ctx.fillStyle = bright ? 'rgba(240, 224, 188, 0.18)' : 'rgba(102, 76, 42, 0.22)';
    const s = 1.0 + rng() * 2.2;
    ctx.fillRect(gx, gy, s, s * (0.65 + rng() * 0.75));
    bCtx.fillStyle = bright ? 'rgba(195,195,195,0.28)' : 'rgba(55,55,55,0.32)';
    bCtx.fillRect(gx, gy, s, s);
  }

  // Authentic fine drying hairline cracks in the clay
  ctx.save();
  bCtx.save();
  for (let i = 0; i < 65; i++) {
    let cx = toX((rng() - 0.5) * 2.2);
    let cy = toY((rng() - 0.5) * 16.5);
    const segs = 3 + Math.floor(rng() * 5);
    ctx.strokeStyle = `rgba(74, 54, 28, ${0.14 + rng() * 0.18})`;
    ctx.lineWidth = 0.8 + rng() * 1.1;
    bCtx.strokeStyle = 'rgba(24, 24, 24, 0.55)';
    bCtx.lineWidth = 1.4;
    ctx.beginPath();
    bCtx.beginPath();
    ctx.moveTo(cx, cy);
    bCtx.moveTo(cx, cy);
    for (let s = 0; s < segs; s++) {
      cx += (rng() - 0.5) * 16;
      cy += (rng() - 0.5) * 22;
      ctx.lineTo(cx, cy);
      bCtx.lineTo(cx, cy);
    }
    ctx.stroke();
    bCtx.stroke();
  }
  ctx.restore();
  bCtx.restore();

  // Subtle darker bowler landing footmarks & rough patches at both ends
  const drawFootmarkCluster = (cxM, czM, spreadX, spreadZ, alpha = 0.28) => {
    for (let i = 0; i < 18; i++) {
      const fx = toX(cxM + (rng() - 0.5) * spreadX);
      const fy = toY(czM + (rng() - 0.5) * spreadZ);
      const rx = 10 + rng() * 16;
      const ry = 18 + rng() * 28;
      const grad = ctx.createRadialGradient(fx, fy, 2, fx, fy, Math.max(rx, ry));
      grad.addColorStop(0, `rgba(92, 66, 34, ${alpha})`);
      grad.addColorStop(1, 'rgba(92, 66, 34, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(fx, fy, rx, ry, (rng() - 0.5) * 0.35, 0, Math.PI * 2);
      ctx.fill();

      // Rough matte dirt in footmarks
      const rGrad = rCtx.createRadialGradient(fx, fy, 2, fx, fy, Math.max(rx, ry));
      rGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      rGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      rCtx.fillStyle = rGrad;
      rCtx.beginPath();
      rCtx.ellipse(fx, fy, rx, ry, 0, 0, Math.PI * 2);
      rCtx.fill();
    }
  };
  drawFootmarkCluster(-0.42, -config.PITCH.creaseZ + 0.35, 0.58, 1.35, 0.26);
  drawFootmarkCluster(0.45, -config.PITCH.creaseZ + 0.55, 0.48, 1.15, 0.18);
  drawFootmarkCluster(0.42, config.PITCH.creaseZ - 0.35, 0.58, 1.35, 0.26);
  drawFootmarkCluster(-0.42, config.PITCH.creaseZ - 0.55, 0.48, 1.15, 0.18);

  // Seam scuff / good-length bounce wear corridor
  for (let i = 0; i < 64; i++) {
    const sx = toX((rng() - 0.5) * 0.9);
    const sy = toY(-4.8 + rng() * 11.0);
    ctx.strokeStyle = `rgba(98, 70, 36, ${0.10 + rng() * 0.16})`;
    ctx.lineWidth = 1.5 + rng() * 2.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (rng() - 0.5) * 8, sy + 6 + rng() * 18);
    ctx.stroke();
  }

  // Slight worn dirt patch right in the popping-crease batting guard strip
  for (const endSign of [-1, 1]) {
    const gx = toX(0);
    const gy = toY(endSign * (config.PITCH.creaseZ + 0.35));
    const g = ctx.createRadialGradient(gx, gy, 4, gx, gy, 58);
    g.addColorStop(0, 'rgba(155, 121, 70, 0.28)');
    g.addColorStop(1, 'rgba(155, 121, 70, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(gx, gy, 58, 36, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp white chalk crease markings matching CONFIG.PITCH coordinates
  ctx.save();
  ctx.strokeStyle = '#fbf9f0';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawCreaseSet = (endSign) => {
    const popZ = endSign * config.PITCH.creaseZ; // ±8.8
    const bowlZ = endSign * Math.abs(config.PITCH.batterStumpZ); // ±10.06
    const returnBackZ = endSign * Math.min(halfL - 0.12, Math.abs(config.PITCH.batterStumpZ) + 0.72);
    const returnHalfW = 1.32; // standard return crease width (2.64m total)
    const popHalfW = 1.56;    // popping crease extends generously across strip

    // Subtle chalk feather glow
    ctx.shadowColor = 'rgba(255, 252, 238, 0.35)';
    ctx.shadowBlur = 3;

    // Popping crease (slightly bolder for arcade clarity)
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(toX(-popHalfW), toY(popZ));
    ctx.lineTo(toX(popHalfW), toY(popZ));
    ctx.stroke();

    // Bowling crease (through the stumps)
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(toX(-returnHalfW), toY(bowlZ));
    ctx.lineTo(toX(returnHalfW), toY(bowlZ));
    ctx.stroke();

    // Return creases (left & right vertical chalk marks)
    ctx.lineWidth = 8;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(toX(side * returnHalfW), toY(popZ));
      ctx.lineTo(toX(side * returnHalfW), toY(returnBackZ));
      ctx.stroke();
    }

    // Small stump base circles on bowling crease for grounded visual polish
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(85, 62, 34, 0.32)';
    for (const offset of [-config.PITCH.stumpSpacing, 0, config.PITCH.stumpSpacing]) {
      ctx.beginPath();
      ctx.arc(toX(offset), toY(bowlZ), 6, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  drawCreaseSet(-1);
  drawCreaseSet(1);
  ctx.restore();

  const map = finalizeTexture(canvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 8;
  bumpMap.needsUpdate = true;
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 8;
  roughnessMap.needsUpdate = true;
  return { map, bumpMap, roughnessMap };
}

export function createPitchTexture(config) {
  return createPitchPBRTextures(config).map;
}

/**
 * Bold repeating geometric sponsor strip for perimeter advertising boards.
 */
export function createAdBoardTexture(repeatX = 6) {
  const w = 2048;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const panels = [
    {
      title: 'SUNNY SIX',
      bg: '#ff6b57',
      accent: '#ffc93c',
      accent2: '#fff5e0',
      text: '#fff9eb',
      icon: 'sun',
    },
    {
      title: 'WILLOW PRO',
      bg: '#162744',
      accent: '#ffc93c',
      accent2: '#254375',
      text: '#fff9eb',
      icon: 'bat',
    },
    {
      title: 'GLORY CUP',
      bg: '#1b8ea3',
      accent: '#ffffff',
      accent2: '#ffc93c',
      text: '#ffffff',
      icon: 'chevron',
    },
    {
      title: 'APEX',
      bg: '#ffc93c',
      accent: '#162744',
      accent2: '#ff6b57',
      text: '#10203a',
      icon: 'peak',
    },
  ];

  const pw = w / panels.length;

  panels.forEach((p, idx) => {
    const x0 = idx * pw;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, 0, pw, h);
    ctx.clip();

    // Base fill
    ctx.fillStyle = p.bg;
    ctx.fillRect(x0, 0, pw, h);

    // Bold diagonal geometric slash
    ctx.fillStyle = p.accent2;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.moveTo(x0 + pw * 0.62, 0);
    ctx.lineTo(x0 + pw * 0.88, 0);
    ctx.lineTo(x0 + pw * 0.72, h);
    ctx.lineTo(x0 + pw * 0.46, h);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // Accent strip along bottom & top
    ctx.fillStyle = p.accent;
    ctx.fillRect(x0, 0, pw, 14);
    ctx.fillRect(x0, h - 18, pw, 18);

    // Small crisp geometric emblem on left
    const ex = x0 + 68;
    const ey = h / 2 - 2;
    ctx.fillStyle = p.accent;
    if (p.icon === 'sun') {
      ctx.beginPath();
      ctx.arc(ex, ey, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.bg;
      ctx.beginPath();
      ctx.arc(ex, ey, 16, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.icon === 'bat') {
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(-0.42);
      ctx.fillRect(-10, -34, 20, 48);
      ctx.fillStyle = p.text;
      ctx.fillRect(-4, 14, 8, 24);
      ctx.restore();
    } else if (p.icon === 'chevron') {
      ctx.beginPath();
      ctx.moveTo(ex - 28, ey + 26);
      ctx.lineTo(ex, ey - 30);
      ctx.lineTo(ex + 28, ey + 26);
      ctx.lineTo(ex + 12, ey + 26);
      ctx.lineTo(ex, ey - 2);
      ctx.lineTo(ex - 12, ey + 26);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(ex - 32, ey + 28);
      ctx.lineTo(ex, ey - 34);
      ctx.lineTo(ex + 32, ey + 28);
      ctx.closePath();
      ctx.fill();
    }

    // Bold sponsor wordmark
    ctx.font = '900 64px "Trebuchet MS", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tx = x0 + pw * 0.56;
    const ty = h / 2 + 2;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.fillText(p.title, tx + 3, ty + 4);
    ctx.fillStyle = p.text;
    ctx.fillText(p.title, tx, ty);

    // Subtle divider border between panels
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(x0, 0, 6, h);

    ctx.restore();
  });

  // Subtle top-down plastic sheen shading
  const sheen = ctx.createLinearGradient(0, 0, 0, h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  return finalizeTexture(canvas, {
    repeatX,
    repeatY: 1,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
  });
}

/**
 * Dynamic canvas texture helper for the stadium scoreboard.
 * Call `draw(state)` whenever score/wickets/overs/target update.
 */
export function createScoreboardCanvas() {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  const drawRoundRect = (x, y, rw, rh, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + rw - r, y);
    ctx.quadraticCurveTo(x + rw, y, x + rw, y + r);
    ctx.lineTo(x + rw, y + rh - r);
    ctx.quadraticCurveTo(x + rw, y + rh, x + rw - r, y + rh);
    ctx.lineTo(x + r, y + rh);
    ctx.quadraticCurveTo(x, y + rh, x, y + rh - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  const formatOversLocal = (balls = 0) => `${Math.floor(balls / 6)}.${balls % 6}`;

  const getPipColor = (token) => {
    const t = String(token ?? '').toUpperCase();
    if (t === '6') return { bg: '#ff7b29', fg: '#fff9eb' };
    if (t === '4') return { bg: '#26c6ff', fg: '#0c213b' };
    if (t === 'W') return { bg: '#e63946', fg: '#fff9eb' };
    if (t === '0' || t === '•') return { bg: '#2a4168', fg: '#9ab4dc' };
    return { bg: '#2ecc71', fg: '#0d2618' };
  };

  function draw(state = null) {
    const score = state?.score ?? 0;
    const wickets = state?.wickets ?? 0;
    const ballsBowled = state?.ballsBowled ?? 0;
    const totalBalls = state?.totalBalls;
    const target = state?.target;
    const isFree = state?.mode === 'free' || !Number.isFinite(totalBalls);
    const overHistory = Array.isArray(state?.currentOverHistory) ? state.currentOverHistory : [];

    // Background deep navy stadium LED board
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#0f1e38');
    bgGrad.addColorStop(1, '#091224');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle LED scanline grid
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    for (let y = 0; y < h; y += 8) {
      ctx.fillRect(0, y, w, 2);
    }

    // Outer gold accent frame
    drawRoundRect(16, 16, w - 32, h - 32, 22);
    ctx.strokeStyle = '#ffc93c';
    ctx.lineWidth = 8;
    ctx.stroke();

    // Header banner
    drawRoundRect(36, 34, w - 72, 72, 14);
    ctx.fillStyle = '#1b3560';
    ctx.fill();

    ctx.fillStyle = '#ffc93c';
    ctx.font = '900 40px "Trebuchet MS", "Arial Black", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SUNNY SIX ARENA', 64, 72);

    const badgeText = isFree
      ? 'FREE HIT'
      : `${Math.round(totalBalls / 6)} OVERS`;
    drawRoundRect(w - 270, 48, 208, 44, 10);
    ctx.fillStyle = '#ff6b57';
    ctx.fill();
    ctx.fillStyle = '#fff9eb';
    ctx.font = '900 26px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(badgeText, w - 166, 71);

    // Center-left big RUNS / WKTS panel
    drawRoundRect(36, 128, 520, 240, 18);
    ctx.fillStyle = '#0c182d';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 201, 60, 0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#9db7df';
    ctx.font = '800 28px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('RUNS / WKTS', 64, 166);

    ctx.fillStyle = '#ffd659';
    ctx.font = '900 132px "Trebuchet MS", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${score}/${wickets}`, 296, 272);

    // Right column: OVERS card
    drawRoundRect(580, 128, 408, 110, 16);
    ctx.fillStyle = '#122443';
    ctx.fill();
    ctx.strokeStyle = 'rgba(86, 204, 242, 0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#8cc9f0';
    ctx.font = '800 24px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('OVERS', 608, 162);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 62px "Trebuchet MS", "Arial Black", sans-serif';
    ctx.textAlign = 'right';
    const oversText = isFree
      ? formatOversLocal(ballsBowled)
      : `${formatOversLocal(ballsBowled)} / ${formatOversLocal(totalBalls)}`;
    ctx.fillText(oversText, 960, 200);

    // Right column: TARGET card
    drawRoundRect(580, 258, 408, 110, 16);
    ctx.fillStyle = '#122443';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 107, 87, 0.4)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#ff9c8e';
    ctx.font = '800 24px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(isFree ? 'MODE' : 'TARGET', 608, 292);

    ctx.textAlign = 'right';
    if (isFree || target == null || !Number.isFinite(target)) {
      ctx.fillStyle = '#2ecc71';
      ctx.font = '900 50px "Trebuchet MS", "Arial Black", sans-serif';
      ctx.fillText('PRACTICE', 960, 326);
    } else {
      const need = Math.max(0, target - score);
      ctx.fillStyle = need === 0 ? '#2ecc71' : '#ffc93c';
      ctx.font = '900 62px "Trebuchet MS", "Arial Black", sans-serif';
      ctx.fillText(need === 0 ? 'WON!' : `${target}`, 960, 330);
      if (need > 0) {
        ctx.fillStyle = '#d4e2f7';
        ctx.font = '700 22px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`NEED ${need}`, 608, 336);
      }
    }

    // Bottom bar: THIS OVER pips
    drawRoundRect(36, 390, w - 72, 84, 16);
    ctx.fillStyle = '#10203a';
    ctx.fill();

    ctx.fillStyle = '#b5c7e3';
    ctx.font = '800 28px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('THIS OVER', 64, 434);

    for (let i = 0; i < 6; i++) {
      const px = 310 + i * 108;
      const py = 432;
      ctx.beginPath();
      ctx.arc(px, py, 29, 0, Math.PI * 2);

      if (i < overHistory.length) {
        const entry = overHistory[i];
        const token = typeof entry === 'object' && entry !== null ? (entry.label ?? entry.runs ?? '0') : entry;
        const short = String(token).toUpperCase().startsWith('W') || String(token).toUpperCase() === 'OUT' || String(token).toUpperCase() === 'BOWLED' || String(token).toUpperCase() === 'CAUGHT'
          ? 'W'
          : (String(token) === '0' ? '•' : String(token).replace('!', '').slice(0, 2));
        const col = getPipColor(short === '•' ? '0' : short);
        ctx.fillStyle = col.bg;
        ctx.fill();
        ctx.fillStyle = col.fg;
        ctx.font = '900 30px "Trebuchet MS", "Arial Black", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(short, px, py + 2);
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }

    texture.needsUpdate = true;
  }

  draw(null);
  return { canvas, ctx, texture, draw };
}

/**
 * Custom ShaderMaterial sky dome blending cerulean zenith into golden-peach
 * horizon with a soft atmospheric sun halo.
 */
export function createSkyMaterial(config, sunDirection = new THREE.Vector3(0.17, 0.30, -0.94)) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(config.COLORS.skyTop) },
      uMidColor: { value: new THREE.Color(config.COLORS.skyMid) },
      uHorizonColor: { value: new THREE.Color(config.COLORS.skyHorizon) },
      uBottomColor: { value: new THREE.Color(0x283d24) },
      uSunColor: { value: new THREE.Color(config.COLORS.sunGlow) },
      uSunDir: { value: sunDirection.clone().normalize() },
      uTime: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uTime;
      varying vec3 vWorldDir;

      // Fast smooth 2D value noise & FBM for realistic wispy golden-hour clouds
      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
        for (int i = 0; i < 5; i++) {
          v += a * noise2(p);
          p = rot * p * 2.04 + vec2(1.7, 9.2);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        vec3 sunDir = normalize(uSunDir);
        float h = dir.y;
        float sunAmt = max(dot(dir, sunDir), 0.0);

        // Rayleigh atmospheric scattering gradient
        vec3 col;
        if (h >= 0.0) {
          float optical = pow(1.0 - clamp(h, 0.0, 1.0), 2.1);
          float tMid = smoothstep(0.0, 0.32, h);
          float tTop = smoothstep(0.24, 0.88, h);
          col = mix(uHorizonColor, uMidColor, tMid);
          col = mix(col, uTopColor, tTop);
          // Horizon golden haze thickening near sun azimuth
          float azGlow = 0.45 + 0.55 * pow(sunAmt, 3.0);
          col = mix(col, uHorizonColor * vec3(1.08, 0.96, 0.82), optical * 0.42 * azGlow);
        } else {
          col = mix(uHorizonColor, uBottomColor, smoothstep(0.0, -0.22, h));
        }

        // Mie forward scattering halo & realistic glowing solar disc
        col += uSunColor * pow(sunAmt, 8.0) * 0.22;
        col += vec3(1.0, 0.91, 0.72) * pow(sunAmt, 42.0) * 0.38;
        col += vec3(1.0, 0.97, 0.88) * smoothstep(0.9985, 0.9996, sunAmt) * 1.4;

        // Procedural volumetric cloud layer projected onto sky plane
        if (h > 0.03) {
          vec2 uv = dir.xz / (h + 0.18);
          vec2 wind1 = uv * 1.15 + vec2(uTime * 0.0085, uTime * 0.003);
          vec2 wind2 = uv * 2.45 + vec2(uTime * 0.014, -uTime * 0.004);

          float c1 = fbm(wind1);
          float c2 = fbm(wind2 + c1 * 0.65);
          float density = smoothstep(0.46, 0.78, c1 * 0.72 + c2 * 0.38);

          // Fade clouds gracefully toward horizon haze
          float horizonFade = smoothstep(0.03, 0.22, h);
          density *= horizonFade * 0.78;

          // Silver-lining & sunlit cloud shading
          float sunEdge = fbm(wind1 + sunDir.xz * 0.14);
          float lit = clamp((c1 - sunEdge) * 2.2 + 0.68, 0.25, 1.0);
          vec3 cloudShadow = mix(vec3(0.46, 0.54, 0.68), uHorizonColor * 0.78, 0.35);
          vec3 cloudLit = mix(vec3(0.98, 0.95, 0.90), vec3(1.0, 0.86, 0.62), pow(sunAmt, 2.0) * 0.75);
          vec3 cloudCol = mix(cloudShadow, cloudLit, lit);
          // Warm forward scattering rim through thin cloud edges near sun
          cloudCol += uSunColor * pow(sunAmt, 5.0) * (1.0 - density * 0.55) * 0.32;

          col = mix(col, cloudCol, density);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Clean off-white slatted sight-screen texture for maximum crimson ball contrast.
 */
export function createSightScreenTexture() {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#fbfaf5';
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal slatted louvre lines
  for (let y = 0; y < h; y += 16) {
    ctx.fillStyle = 'rgba(20, 35, 58, 0.06)';
    ctx.fillRect(0, y, w, 3);
  }

  // Subtle vertical framing seams
  ctx.fillStyle = 'rgba(20, 35, 58, 0.08)';
  for (let x = 1; x < 4; x++) {
    ctx.fillRect((x * w) / 4 - 2, 0, 4, h);
  }

  return finalizeTexture(canvas);
}

/**
 * Soft radial-gradient glow texture for the golden-hour sun billboard sprite.
 * Fades cleanly to alpha 0 before the canvas edge to eliminate hard cutouts.
 */
export function createSunGlowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
  grad.addColorStop(0.0, 'rgba(255, 252, 232, 0.92)');
  grad.addColorStop(0.12, 'rgba(255, 240, 186, 0.72)');
  grad.addColorStop(0.28, 'rgba(255, 214, 132, 0.34)');
  grad.addColorStop(0.52, 'rgba(255, 190, 102, 0.11)');
  grad.addColorStop(0.78, 'rgba(255, 174, 88, 0.02)');
  grad.addColorStop(1.0, 'rgba(255, 168, 84, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return finalizeTexture(canvas);
}

/**
 * Crisp stylized boundary distance marker texture (e.g. "52M") placed on
 * angled wedge blocks around the rope so players visually feel the SIX target.
 */
export function createBoundaryMarkerTexture(label = '52M') {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Deep navy stadium badge backing
  ctx.fillStyle = '#122443';
  ctx.fillRect(0, 0, w, h);

  // Warm gold & cream accent bands top/bottom
  ctx.fillStyle = '#ffc93c';
  ctx.fillRect(0, 0, w, 16);
  ctx.fillStyle = '#ff6b57';
  ctx.fillRect(0, h - 14, w, 14);

  // Crisp subtle corner chevrons
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.moveTo(0, 16);
  ctx.lineTo(38, 16);
  ctx.lineTo(14, h - 14);
  ctx.lineTo(0, h - 14);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(w, 16);
  ctx.lineTo(w - 38, 16);
  ctx.lineTo(w - 14, h - 14);
  ctx.lineTo(w, h - 14);
  ctx.closePath();
  ctx.fill();

  // Bold distance label
  ctx.font = '900 72px "Trebuchet MS", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillText(label, w / 2 + 2, h / 2 + 4);
  ctx.fillStyle = '#fff9eb';
  ctx.fillText(label, w / 2, h / 2 + 1);

  return finalizeTexture(canvas);
}

/**
 * Weathered architectural concrete PBR texture pair for stadium bowl & footings.
 */
export function createConcretePBRTextures() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const rng = createRng(5511);

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bCtx = b.getContext('2d');

  ctx.fillStyle = '#cfc9bc';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle architectural panel seams
  ctx.strokeStyle = 'rgba(60, 56, 50, 0.20)';
  ctx.lineWidth = 2;
  bCtx.strokeStyle = 'rgba(35, 35, 35, 0.6)';
  bCtx.lineWidth = 3;
  for (let i = 1; i < 4; i++) {
    const p = (i / 4) * size;
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
    bCtx.beginPath(); bCtx.moveTo(0, p); bCtx.lineTo(size, p); bCtx.stroke();
    bCtx.beginPath(); bCtx.moveTo(p, 0); bCtx.lineTo(p, size); bCtx.stroke();
  }

  // Fine mineral grain & weathering blotches
  for (let i = 0; i < 8000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const bright = rng() > 0.5;
    const s = 1 + rng() * 3;
    ctx.fillStyle = bright ? 'rgba(245, 240, 232, 0.14)' : 'rgba(72, 68, 60, 0.12)';
    ctx.fillRect(x, y, s, s);
    bCtx.fillStyle = bright ? 'rgba(185,185,185,0.22)' : 'rgba(65,65,65,0.25)';
    bCtx.fillRect(x, y, s, s);
  }

  const map = finalizeTexture(c, { repeatX: 2, repeatY: 2, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.needsUpdate = true;
  return { map, bumpMap };
}

/**
 * Natural English ash / willow wood grain PBR textures for bat & stumps.
 */
export function createWoodPBRTextures(baseColor = '#dcc296', grainColor = '#a88450', seed = 3133) {
  const w = 256;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const rng = createRng(seed);

  const b = document.createElement('canvas');
  b.width = w;
  b.height = h;
  const bCtx = b.getContext('2d');

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // Authentic vertical straight-grain willow/ash lines
  for (let i = 0; i < 160; i++) {
    const x = rng() * w;
    const lw = 0.8 + rng() * 2.2;
    ctx.strokeStyle = grainColor;
    ctx.globalAlpha = 0.12 + rng() * 0.24;
    ctx.lineWidth = lw;
    bCtx.strokeStyle = rng() > 0.5 ? '#555555' : '#9c9c9c';
    bCtx.globalAlpha = 0.35;
    bCtx.lineWidth = lw;
    ctx.beginPath();
    bCtx.beginPath();
    let cx = x;
    ctx.moveTo(cx, 0);
    bCtx.moveTo(cx, 0);
    for (let y = 0; y <= h; y += 32) {
      cx += Math.sin(y * 0.025 + i) * 1.1;
      ctx.lineTo(cx, y);
      bCtx.lineTo(cx, y);
    }
    ctx.stroke();
    bCtx.stroke();
  }
  ctx.globalAlpha = 1;
  bCtx.globalAlpha = 1;

  const map = finalizeTexture(c, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.needsUpdate = true;
  return { map, bumpMap };
}

/**
 * Soft Gaussian radial texture for realistic dust puffs and atmospheric pollen motes.
 */
export function createSoftParticleTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size / 2;
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.32, 'rgba(255, 252, 244, 0.72)');
  grad.addColorStop(0.68, 'rgba(255, 248, 232, 0.18)');
  grad.addColorStop(1.0, 'rgba(255, 248, 232, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return finalizeTexture(canvas);
}

/**
 * Crisp star-halo glow sprite texture for stadium floodlight towers.
 */
export function createFloodlightGlowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size / 2;
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0.0, 'rgba(255, 253, 240, 0.95)');
  grad.addColorStop(0.16, 'rgba(255, 242, 210, 0.55)');
  grad.addColorStop(0.45, 'rgba(255, 224, 165, 0.14)');
  grad.addColorStop(1.0, 'rgba(255, 210, 140, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return finalizeTexture(canvas);
}

/**
 * Soft circular radial strobe texture for twinkling crowd camera flashes.
 * Bright pinpoint center tapering smoothly to transparent edges.
 */
export function createCameraFlashTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size / 2;
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.18, 'rgba(255, 252, 240, 0.92)');
  grad.addColorStop(0.42, 'rgba(220, 236, 255, 0.36)');
  grad.addColorStop(0.72, 'rgba(200, 224, 255, 0.08)');
  grad.addColorStop(1.0, 'rgba(200, 224, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return finalizeTexture(canvas);
}

/**
 * Organic dusty clay scuff / seam mark texture for dynamic pitch bounce wear.
 */
export function createPitchScuffTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = createRng(6263);
  const c = size / 2;

  // Soft elongated clay depression base
  ctx.save();
  ctx.translate(c, c);
  ctx.scale(0.68, 1.0);
  const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, c * 0.88);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.82)');
  grad.addColorStop(0.35, 'rgba(235, 220, 198, 0.52)');
  grad.addColorStop(0.72, 'rgba(210, 192, 166, 0.16)');
  grad.addColorStop(1.0, 'rgba(210, 192, 166, 0.0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, c * 0.88, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Subtle seam scratch striations
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2.0;
  for (let i = 0; i < 4; i++) {
    const sx = c + (rng() - 0.5) * 20;
    const sy = c - 32 + rng() * 14;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (rng() - 0.5) * 8, sy + 36 + rng() * 20);
    ctx.stroke();
  }
  ctx.restore();

  // Fine dusty grit speckles around scuff perimeter
  for (let i = 0; i < 90; i++) {
    const a = rng() * Math.PI * 2;
    const r = rng() * c * 0.78;
    const x = c + Math.cos(a) * r * 0.72;
    const y = c + Math.sin(a) * r;
    const s = 1.2 + rng() * 2.4;
    ctx.fillStyle = `rgba(255, 250, 240, ${0.15 + rng() * 0.35})`;
    ctx.fillRect(x, y, s, s);
  }

  return finalizeTexture(canvas);
}

/**
 * Dense photorealistic stadium crowd texture simulating thousands of seated spectators
 * across stepped concrete rows with realistic aisles, railings, and team color mix.
 */
export function createCrowdTierTexture(repeatX = 12) {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = createRng(8842);

  // Deep shaded concrete stadium bowl backing
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0.0, '#101824');
  bg.addColorStop(0.5, '#192434');
  bg.addColorStop(1.0, '#111926');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal stepped seating rows
  const rows = 14;
  const rowH = h / rows;
  const palette = [
    '#1f4ea3', '#163878', '#e8edf5', '#c8343a', '#8c1d22',
    '#d9a12b', '#2b6cb0', '#4a5568', '#f1f5f9', '#204051',
    '#3b6b8c', '#b88628', '#334155', '#e2e8f0',
  ];
  const skins = ['#e2b28b', '#c68a62', '#9e623d', '#d6a47f', '#7d4b27'];

  for (let r = 0; r < rows; r++) {
    const ry = r * rowH;
    // Shadow line under seat row
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fillRect(0, ry + rowH - 3, w, 3);

    // Draw dense seated spectators along the row
    for (let x = 0; x < w; x += 6) {
      // Leave crisp vertical concrete stair aisles every ~128px
      const mod = x % 128;
      if (mod > 114) {
        if (rng() < 0.85) {
          ctx.fillStyle = 'rgba(130, 140, 155, 0.32)';
          ctx.fillRect(x, ry + 2, 5, rowH - 4);
          continue;
        }
      }
      // Small occasional empty seat gap for organic realism
      if (rng() < 0.08) {
        ctx.fillStyle = '#203048';
        ctx.fillRect(x, ry + 6, 4.5, rowH - 7);
        continue;
      }

      const ox = (rng() - 0.5) * 1.6;
      const oy = (rng() - 0.5) * 1.4;
      const shirt = palette[Math.floor(rng() * palette.length)];
      const skin = skins[Math.floor(rng() * skins.length)];

      // Torso / jersey
      ctx.fillStyle = shirt;
      ctx.fillRect(x + ox, ry + 7 + oy, 5.2, rowH - 7);

      // Subtle shaded head
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(x + 2.6 + ox, ry + 4.8 + oy, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Crisp subtle top concrete safety handrail
  ctx.fillStyle = 'rgba(220, 226, 235, 0.5)';
  ctx.fillRect(0, 0, w, 3);
  ctx.fillRect(0, h - 4, w, 4);

  return finalizeTexture(canvas, {
    repeatX,
    repeatY: 1,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
  });
}

/**
 * Glowing continuous mid-tier LED broadcast ribbon texture encircling the stadium bowl.
 */
export function createRibbonLEDTexture(repeatX = 10) {
  const w = 1024;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0.0, '#0d2240');
  grad.addColorStop(0.25, '#194a8f');
  grad.addColorStop(0.5, '#0b1930');
  grad.addColorStop(0.75, '#a3282e');
  grad.addColorStop(1.0, '#0d2240');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle gold hairline borders
  ctx.fillStyle = '#e6b42c';
  ctx.fillRect(0, 0, w, 4);
  ctx.fillRect(0, h - 4, w, 4);

  ctx.font = '800 28px "Inter", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  const labels = ['WORLD SERIES', 'LIVE 4K', 'SUNNY SIX', 'CHAMPIONS'];
  for (let i = 0; i < labels.length; i++) {
    ctx.fillText(labels[i], (i + 0.5) * (w / labels.length), h / 2 + 1);
  }

  return finalizeTexture(canvas, {
    repeatX,
    repeatY: 1,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
  });
}


