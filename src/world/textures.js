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
export function createOutfieldTexture(config) {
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

  // Base vibrant emerald fill
  ctx.fillStyle = '#2d8d3e';
  ctx.fillRect(0, 0, size, size);

  // Concentric mowed rings
  const ringStepM = 4.0;
  const maxRings = Math.ceil(outfieldR / ringStepM);
  for (let i = maxRings; i >= 1; i--) {
    const r = i * ringStepM * pxPerMeter;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? '#3aa84c' : '#2f9341';
    ctx.fill();
  }

  // Subtle cross-mowed sun bands along pitch axis (semi-transparent sheen)
  ctx.save();
  ctx.globalAlpha = 0.14;
  const stripeW = 3.6 * pxPerMeter;
  const count = Math.ceil(size / stripeW);
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#89e266' : '#185b25';
    ctx.fillRect(i * stripeW, 0, stripeW, size);
  }
  ctx.restore();

  // Slightly darker turf apron outside the boundary rope
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, size / 2 + 2, 0, Math.PI * 2);
  ctx.arc(cx, cy, boundaryR * pxPerMeter, 0, Math.PI * 2, true);
  ctx.fillStyle = 'rgba(20, 72, 31, 0.42)';
  ctx.fill('evenodd');
  ctx.restore();

  // Warm sun-kissed center glow around the cricket square
  const centerGlow = ctx.createRadialGradient(cx, cy, 4 * pxPerMeter, cx, cy, 18 * pxPerMeter);
  centerGlow.addColorStop(0, 'rgba(130, 214, 96, 0.25)');
  centerGlow.addColorStop(1, 'rgba(130, 214, 96, 0)');
  ctx.fillStyle = centerGlow;
  ctx.beginPath();
  ctx.arc(cx, cy, 18 * pxPerMeter, 0, Math.PI * 2);
  ctx.fill();

  // Subtle stylized grass blades / stipple grain
  ctx.save();
  for (let i = 0; i < 6000; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.sqrt(rng()) * (size * 0.495);
    const gx = cx + Math.cos(a) * rad;
    const gy = cy + Math.sin(a) * rad;
    ctx.fillStyle = rng() > 0.45 ? 'rgba(125, 224, 98, 0.14)' : 'rgba(20, 75, 28, 0.14)';
    ctx.fillRect(gx, gy, 2 + rng() * 2, 1.5);
  }
  ctx.restore();

  // Soft outer golden vignette edge
  const edgeGrad = ctx.createRadialGradient(cx, cy, boundaryR * pxPerMeter * 0.85, cx, cy, outfieldR * pxPerMeter);
  edgeGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  edgeGrad.addColorStop(1, 'rgba(14, 48, 22, 0.30)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle boundary chalk halo right under the pillow rope
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 249, 232, 0.82)';
  ctx.lineWidth = Math.max(3, 0.28 * pxPerMeter);
  ctx.beginPath();
  ctx.arc(cx, cy, boundaryR * pxPerMeter, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp dashed 30-yard / inner fielding circle
  ctx.strokeStyle = 'rgba(248, 246, 234, 0.92)';
  ctx.lineWidth = Math.max(3.5, 0.22 * pxPerMeter);
  ctx.setLineDash([Math.round(1.6 * pxPerMeter), Math.round(1.1 * pxPerMeter)]);
  ctx.beginPath();
  ctx.arc(cx, cy, innerR * pxPerMeter, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Inner faint solid accent line inside square for extra crisp arcade depth
  ctx.strokeStyle = 'rgba(255, 250, 230, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, (innerR - 0.6) * pxPerMeter, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  return finalizeTexture(canvas);
}

/**
 * Warm clay cricket pitch texture with popping, bowling, and return crease
 * white chalk markings, subtle darker bowler footmarks, and seam scuffs.
 */
export function createPitchTexture(config) {
  const w = 512;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = createRng(9091);

  const pitchW = config.PITCH.width;
  const pitchL = config.PITCH.length;
  const halfL = pitchL / 2;

  // Map pitch coordinates (x in [-pitchW/2, pitchW/2], z in [-halfL, halfL]) to canvas pixels
  const toX = (x) => (0.5 + x / pitchW) * w;
  const toY = (z) => (0.5 + z / pitchL) * h;

  // Warm sandy clay base gradient
  const baseGrad = ctx.createLinearGradient(0, 0, w, 0);
  baseGrad.addColorStop(0, '#c8ac76');
  baseGrad.addColorStop(0.14, '#dbc18d');
  baseGrad.addColorStop(0.5, '#e3cb98');
  baseGrad.addColorStop(0.86, '#dbc18d');
  baseGrad.addColorStop(1, '#c8ac76');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle green grass verge blended along outer left/right edges
  const leftVerge = ctx.createLinearGradient(0, 0, w * 0.08, 0);
  leftVerge.addColorStop(0, 'rgba(62, 160, 74, 0.55)');
  leftVerge.addColorStop(1, 'rgba(62, 160, 74, 0)');
  ctx.fillStyle = leftVerge;
  ctx.fillRect(0, 0, w * 0.08, h);

  const rightVerge = ctx.createLinearGradient(w, 0, w * 0.92, 0);
  rightVerge.addColorStop(0, 'rgba(62, 160, 74, 0.55)');
  rightVerge.addColorStop(1, 'rgba(62, 160, 74, 0)');
  ctx.fillStyle = rightVerge;
  ctx.fillRect(w * 0.92, 0, w * 0.08, h);

  // Subtle horizontal roller sheen bands
  ctx.save();
  ctx.globalAlpha = 0.08;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#fff5dc' : '#8c6e3b';
    ctx.fillRect(0, (i / 16) * h, w, h / 16);
  }
  ctx.restore();

  // Organic sandy clay grain speckles
  for (let i = 0; i < 3600; i++) {
    const gx = rng() * w;
    const gy = rng() * h;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255, 244, 214, 0.22)' : 'rgba(138, 106, 59, 0.18)';
    const s = 1.5 + rng() * 2.5;
    ctx.fillRect(gx, gy, s, s * (0.7 + rng() * 0.7));
  }

  // Subtle darker bowler landing footmarks at both ends (just outside popping crease)
  const drawFootmarkCluster = (cxM, czM, spreadX, spreadZ, alpha = 0.22) => {
    for (let i = 0; i < 14; i++) {
      const fx = toX(cxM + (rng() - 0.5) * spreadX);
      const fy = toY(czM + (rng() - 0.5) * spreadZ);
      const rx = 10 + rng() * 16;
      const ry = 18 + rng() * 28;
      const grad = ctx.createRadialGradient(fx, fy, 2, fx, fy, Math.max(rx, ry));
      grad.addColorStop(0, `rgba(125, 92, 48, ${alpha})`);
      grad.addColorStop(1, 'rgba(125, 92, 48, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(fx, fy, rx, ry, (rng() - 0.5) * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  drawFootmarkCluster(-0.42, -config.PITCH.creaseZ + 0.35, 0.55, 1.3, 0.20);
  drawFootmarkCluster(0.45, -config.PITCH.creaseZ + 0.55, 0.45, 1.1, 0.14);
  drawFootmarkCluster(0.42, config.PITCH.creaseZ - 0.35, 0.55, 1.3, 0.20);
  drawFootmarkCluster(-0.42, config.PITCH.creaseZ - 0.55, 0.45, 1.1, 0.14);

  // Faint seam scuff / good-length bounce wear corridor
  for (let i = 0; i < 48; i++) {
    const sx = toX((rng() - 0.5) * 0.85);
    const sy = toY(-4.5 + rng() * 10.5);
    ctx.strokeStyle = `rgba(130, 96, 52, ${0.08 + rng() * 0.12})`;
    ctx.lineWidth = 2 + rng() * 3;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (rng() - 0.5) * 8, sy + 6 + rng() * 16);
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

  return finalizeTexture(canvas);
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
export function createSkyMaterial(config, sunDirection = new THREE.Vector3(-0.48, 0.34, -0.81)) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(config.COLORS.skyTop) },
      uMidColor: { value: new THREE.Color(config.COLORS.skyMid) },
      uHorizonColor: { value: new THREE.Color(config.COLORS.skyHorizon) },
      uBottomColor: { value: new THREE.Color(0x528246) },
      uSunColor: { value: new THREE.Color(config.COLORS.sunGlow) },
      uSunDir: { value: sunDirection.clone().normalize() },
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
      varying vec3 vWorldDir;

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = dir.y;

        // Sky dome vertical gradient
        vec3 col;
        if (h >= 0.0) {
          float tMid = smoothstep(0.0, 0.28, h);
          float tTop = smoothstep(0.22, 0.85, h);
          col = mix(uHorizonColor, uMidColor, tMid);
          col = mix(col, uTopColor, tTop);
        } else {
          col = mix(uHorizonColor, uBottomColor, smoothstep(0.0, -0.22, h));
        }

        // Warm golden horizon band
        float horizonGlow = pow(1.0 - clamp(abs(h), 0.0, 1.0), 6.0);
        col = mix(col, uHorizonColor * 1.06, horizonGlow * 0.48);

        // Atmospheric sun halo around uSunDir (softened so UI stays razor sharp)
        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunAmt, 14.0) * 0.25;
        col += vec3(1.0, 0.96, 0.86) * pow(sunAmt, 220.0) * 0.48;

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
