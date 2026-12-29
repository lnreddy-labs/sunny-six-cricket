/**
 * HAWK-EYE — Self-contained Broadcast Pitch Map & 360° Wagon Wheel module.
 *
 * Exports `createHawkEye(rootEl)` with scoped `<style>` injection so it
 * requires zero CSS edits elsewhere.
 *
 * Coordinate conventions (matching src/core/config.js):
 * - Pitch runs along Z: -Z = bowler end (top of canvas), +Z = batter end (bottom).
 * - +X = off side (right), -X = leg side (left).
 * - Shot angle 0 = straight down the pitch (-Z, up on canvas);
 *   +angle = off side (clockwise / right), -angle = leg side (counter-clockwise / left).
 */

const STYLE_ID = 'ss-hawkeye-styles';
const PITCH_AUTO_HIDE_MS = 3500;

// Pitch geometry matching CONFIG.PITCH & CONFIG.FIELD
const PITCH_WIDTH = 3.4;
const PITCH_MIN_Z = -11.0;
const PITCH_MAX_Z = 11.2;
const BOWLER_CREASE_Z = -8.8;
const BATTER_CREASE_Z = 8.8;
const BOWLER_STUMP_Z = -10.06;
const BATTER_STUMP_Z = 10.06;
const RELEASE_Z = -9.2;
const BOUNDARY_RADIUS = 52;
const INNER_CIRCLE_RADIUS = 22;

const DELIVERY_COLORS = {
  FAST: '#ff4d4f',
  SWING: '#ff9f1c',
  SPIN: '#00d2d3',
  BOUNCER: '#a55eea',
  YORKER: '#ffd43b',
};

const SHOT_COLORS = {
  run: '#2ecc71',
  four: '#38d9ff',
  six: '#ff9f1c',
  wicket: '#ff5a5f',
  dot: 'rgba(181, 199, 227, 0.55)',
};

const HAWKEYE_CSS = `
/* ── Hawk-Eye Pitch Map (top-right corner card) ─────────────────────── */
.ss-he-pitch {
  position: fixed;
  top: 66px;
  right: 16px;
  z-index: 26;
  width: 166px;
  padding: 8px 9px 9px;
  border-radius: 14px;
  background: linear-gradient(165deg, rgba(11, 24, 48, 0.90) 0%, rgba(8, 17, 34, 0.92) 100%);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow: 0 12px 28px rgba(4, 10, 24, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.08);
  color: #ffffff;
  font-family: 'Inter', 'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
  pointer-events: none;
  user-select: none;
  -webkit-user-select: none;
  opacity: 0;
  transform: translateY(-8px) scale(0.97);
  transition: opacity 0.28s ease, transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
  will-change: opacity, transform;
}

.ss-he-pitch.is-visible {
  opacity: 1;
  transform: translateY(0) scale(1);
}

.ss-he-pitch::before {
  content: '';
  position: absolute;
  top: 0;
  left: 14px;
  right: 14px;
  height: 2px;
  border-radius: 2px;
  background: linear-gradient(90deg, transparent 0%, #ffc83d 50%, transparent 100%);
  opacity: 0.78;
}

.ss-he-pitch-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 6px;
}

.ss-he-brand {
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #ffc83d;
  line-height: 1;
}

.ss-he-type-pill {
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  padding: 2px 6px;
  border-radius: 999px;
  color: #081122;
  background: #ffc83d;
  line-height: 1.15;
  white-space: nowrap;
}

.ss-he-pitch-canvas-wrap {
  position: relative;
  width: 100%;
  border-radius: 9px;
  overflow: hidden;
  background: #173a1d;
  border: 1px solid rgba(255, 255, 255, 0.10);
  box-shadow: inset 0 2px 8px rgba(0, 0, 0, 0.35);
}

.ss-he-pitch-canvas {
  display: block;
  width: 148px;
  height: 186px;
}

.ss-he-pitch-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-top: 7px;
}

.ss-he-speed {
  font-size: 11px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.03em;
  color: #f1f5f9;
  white-space: nowrap;
}

.ss-he-speed span {
  font-size: 8.5px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.56);
  margin-left: 2px;
}

.ss-he-outcome {
  font-size: 9.5px;
  font-weight: 900;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  padding: 2px 7px;
  border-radius: 6px;
  color: #ffffff;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.18);
  line-height: 1.2;
  white-space: nowrap;
  max-width: 78px;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ── 360° Wagon Wheel Overlay ───────────────────────────────────────── */
.ss-he-wheel-backdrop {
  position: fixed;
  inset: 0;
  z-index: 42;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
  background: rgba(5, 11, 24, 0.58);
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
  font-family: 'Inter', 'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
  color: #ffffff;
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.24s ease, visibility 0.24s ease;
}

.ss-he-wheel-backdrop.is-visible {
  pointer-events: auto;
  opacity: 1;
  visibility: visible;
}

.ss-he-wheel-card {
  position: relative;
  width: min(392px, calc(100vw - 24px));
  max-height: calc(100dvh - 24px);
  overflow-y: auto;
  padding: 16px 18px 16px;
  border-radius: 20px;
  background: linear-gradient(170deg, rgba(11, 24, 48, 0.94) 0%, rgba(7, 16, 32, 0.96) 100%);
  border: 1px solid rgba(255, 255, 255, 0.18);
  box-shadow: 0 24px 60px rgba(2, 6, 18, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.10);
  transform: scale(0.95) translateY(8px);
  transition: transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
  user-select: none;
  -webkit-user-select: none;
}

.ss-he-wheel-backdrop.is-visible .ss-he-wheel-card {
  transform: scale(1) translateY(0);
}

.ss-he-wheel-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 28px;
  right: 28px;
  height: 2px;
  border-radius: 2px;
  background: linear-gradient(90deg, transparent 0%, #ffc83d 50%, transparent 100%);
}

.ss-he-wheel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.ss-he-wheel-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.ss-he-wheel-title {
  font-size: 14px;
  font-weight: 900;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #ffc83d;
  line-height: 1.1;
}

.ss-he-wheel-sub {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.56);
}

.ss-he-wheel-controls {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ss-he-mode-toggle {
  display: inline-flex;
  align-items: center;
  padding: 2px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.14);
}

.ss-he-mode-toggle.is-hidden {
  display: none;
}

.ss-he-mode-btn {
  appearance: none;
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.64);
  font-family: inherit;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  padding: 4px 8px;
  border-radius: 999px;
  cursor: pointer;
  line-height: 1;
  transition: background 0.15s ease, color 0.15s ease;
}

.ss-he-mode-btn:hover {
  color: #ffffff;
}

.ss-he-mode-btn.is-active {
  background: #ffc83d;
  color: #081122;
}

.ss-he-wheel-close {
  appearance: none;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.08);
  color: #ffffff;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  font-size: 18px;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.ss-he-wheel-close:hover {
  background: rgba(255, 200, 61, 0.18);
  border-color: #ffc83d;
  color: #ffe17d;
}

.ss-he-wheel-canvas-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2px 0 4px;
}

.ss-he-wheel-canvas {
  display: block;
  width: min(312px, calc(100vw - 72px));
  height: min(312px, calc(100vw - 72px));
}

.ss-he-wheel-legend {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  margin-top: 6px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: rgba(255, 255, 255, 0.78);
}

.ss-he-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.ss-he-legend-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  box-shadow: 0 0 6px currentColor;
}

.ss-he-wheel-pills {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 7px;
  margin-top: 12px;
}

.ss-he-pill {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 7px 4px;
  border-radius: 11px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.10);
  gap: 2px;
}

.ss-he-pill-val {
  font-size: 15px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  color: #ffffff;
  line-height: 1.05;
}

.ss-he-pill-lbl {
  font-size: 8.5px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.56);
}

.ss-he-pill.is-gold .ss-he-pill-val { color: #ff9f1c; }
.ss-he-pill.is-cyan .ss-he-pill-val { color: #38d9ff; }
.ss-he-pill.is-runs .ss-he-pill-val { color: #ffc83d; }

@media (max-width: 640px) {
  .ss-he-pitch {
    top: calc(env(safe-area-inset-top, 0px) + 56px);
    right: 10px;
    width: 114px;
    padding: 5px 6px 6px;
    border-radius: 11px;
  }

  .ss-he-pitch-head {
    gap: 3px;
    margin-bottom: 4px;
  }

  .ss-he-pitch-canvas {
    width: 100px;
    height: 122px;
  }

  .ss-he-brand {
    font-size: 7px;
    letter-spacing: 0.04em;
    white-space: nowrap;
  }

  .ss-he-type-pill {
    font-size: 7px;
    letter-spacing: 0.04em;
    padding: 1.5px 4px;
  }

  .ss-he-speed {
    font-size: 9.5px;
  }

  .ss-he-outcome {
    font-size: 8px;
    padding: 1px 5px;
    max-width: 54px;
  }

  .ss-he-wheel-card {
    padding: 14px 14px 13px;
  }

  .ss-he-wheel-pills {
    gap: 5px;
  }

  .ss-he-pill-val {
    font-size: 13.5px;
  }
}

@media (max-height: 480px) and (orientation: landscape) {
  .ss-he-pitch {
    top: 52px;
    right: 10px;
    width: 112px;
    padding: 5px 6px;
  }

  .ss-he-pitch-canvas {
    width: 98px;
    height: 114px;
  }

  .ss-he-wheel-card {
    padding: 10px 14px;
  }

  .ss-he-wheel-canvas {
    width: min(200px, calc(100dvh - 165px));
    height: min(200px, calc(100dvh - 165px));
  }
}
`;

function injectStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = HAWKEYE_CSS;
  document.head.appendChild(style);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function setupCanvas(canvas, cssWidth, cssHeight) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(cssWidth * dpr));
  const h = Math.max(1, Math.round(cssHeight * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function getOutcomeBadgeStyle(outcome, isWicket) {
  const text = String(outcome || '').trim().toUpperCase();
  if (isWicket || text === 'BOWLED' || text === 'CAUGHT' || text === 'OUT' || text === 'WICKET' || text === 'LBW') {
    return {
      text: text || 'OUT',
      bg: 'rgba(255, 90, 95, 0.28)',
      border: 'rgba(255, 90, 95, 0.72)',
      color: '#ffd6d8',
    };
  }
  if (text === 'SIX' || text === '6') {
    return {
      text: text === '6' ? 'SIX' : text,
      bg: 'rgba(255, 159, 28, 0.28)',
      border: 'rgba(255, 159, 28, 0.80)',
      color: '#ffe3a8',
    };
  }
  if (text === 'FOUR' || text === '4') {
    return {
      text: text === '4' ? 'FOUR' : text,
      bg: 'rgba(56, 217, 255, 0.24)',
      border: 'rgba(56, 217, 255, 0.75)',
      color: '#c9f5ff',
    };
  }
  if (text === '1' || text === '2' || text === '3' || text.includes('RUN')) {
    return {
      text: text.length === 1 ? `${text} RUN${text === '1' ? '' : 'S'}` : text,
      bg: 'rgba(46, 204, 113, 0.24)',
      border: 'rgba(46, 204, 113, 0.65)',
      color: '#c8f7dc',
    };
  }
  return {
    text: text || 'DOT',
    bg: 'rgba(255, 255, 255, 0.12)',
    border: 'rgba(255, 255, 255, 0.22)',
    color: 'rgba(255, 255, 255, 0.85)',
  };
}

function getShotColor(shot) {
  if (shot?.isWicket) return SHOT_COLORS.wicket;
  const runs = Number(shot?.runs) || 0;
  if (runs >= 6) return SHOT_COLORS.six;
  if (runs === 4) return SHOT_COLORS.four;
  if (runs > 0) return SHOT_COLORS.run;
  return SHOT_COLORS.dot;
}

/**
 * Creates and mounts the Hawk-Eye Pitch Map & 360° Wagon Wheel overlay controller.
 * @param {HTMLElement} [rootEl] Optional mount element (defaults to document.body).
 */
export function createHawkEye(rootEl) {
  injectStyles();

  const mountTarget = rootEl || document.body;

  // ── Pitch Map DOM ──────────────────────────────────────────────────────────
  const pitchCard = document.createElement('div');
  pitchCard.className = 'ss-he-pitch';
  pitchCard.setAttribute('aria-live', 'polite');

  const pitchHead = document.createElement('div');
  pitchHead.className = 'ss-he-pitch-head';

  const brandEl = document.createElement('span');
  brandEl.className = 'ss-he-brand';
  brandEl.textContent = 'HAWK-EYE';

  const typePillEl = document.createElement('span');
  typePillEl.className = 'ss-he-type-pill';
  typePillEl.textContent = 'FAST';

  pitchHead.append(brandEl, typePillEl);

  const pitchCanvasWrap = document.createElement('div');
  pitchCanvasWrap.className = 'ss-he-pitch-canvas-wrap';

  const pitchCanvas = document.createElement('canvas');
  pitchCanvas.className = 'ss-he-pitch-canvas';
  pitchCanvasWrap.appendChild(pitchCanvas);

  const pitchFoot = document.createElement('div');
  pitchFoot.className = 'ss-he-pitch-foot';

  const speedEl = document.createElement('span');
  speedEl.className = 'ss-he-speed';
  speedEl.innerHTML = '0<span>KPH</span>';

  const outcomeEl = document.createElement('span');
  outcomeEl.className = 'ss-he-outcome';
  outcomeEl.textContent = 'DOT';

  pitchFoot.append(speedEl, outcomeEl);
  pitchCard.append(pitchHead, pitchCanvasWrap, pitchFoot);

  // ── Wagon Wheel DOM ────────────────────────────────────────────────────────
  const wheelBackdrop = document.createElement('div');
  wheelBackdrop.className = 'ss-he-wheel-backdrop';
  wheelBackdrop.setAttribute('role', 'dialog');
  wheelBackdrop.setAttribute('aria-label', 'Wagon Wheel shot distribution');

  const wheelCard = document.createElement('div');
  wheelCard.className = 'ss-he-wheel-card';

  const wheelHead = document.createElement('div');
  wheelHead.className = 'ss-he-wheel-head';

  const wheelTitleWrap = document.createElement('div');
  wheelTitleWrap.className = 'ss-he-wheel-title-wrap';

  const wheelTitle = document.createElement('span');
  wheelTitle.className = 'ss-he-wheel-title';
  wheelTitle.textContent = 'Wagon Wheel';

  const wheelSub = document.createElement('span');
  wheelSub.className = 'ss-he-wheel-sub';
  wheelSub.textContent = '360° Shot Distribution';

  wheelTitleWrap.append(wheelTitle, wheelSub);

  const wheelControls = document.createElement('div');
  wheelControls.className = 'ss-he-wheel-controls';

  const modeToggleEl = document.createElement('div');
  modeToggleEl.className = 'ss-he-mode-toggle is-hidden';
  modeToggleEl.setAttribute('role', 'tablist');
  modeToggleEl.setAttribute('aria-label', 'Wagon Wheel dataset');

  const matchModeBtn = document.createElement('button');
  matchModeBtn.type = 'button';
  matchModeBtn.className = 'ss-he-mode-btn is-active';
  matchModeBtn.dataset.wheelMode = 'match';
  matchModeBtn.setAttribute('role', 'tab');
  matchModeBtn.setAttribute('aria-selected', 'true');
  matchModeBtn.textContent = 'MATCH';

  const careerModeBtn = document.createElement('button');
  careerModeBtn.type = 'button';
  careerModeBtn.className = 'ss-he-mode-btn';
  careerModeBtn.dataset.wheelMode = 'career';
  careerModeBtn.setAttribute('role', 'tab');
  careerModeBtn.setAttribute('aria-selected', 'false');
  careerModeBtn.textContent = 'CAREER';

  modeToggleEl.append(matchModeBtn, careerModeBtn);

  const wheelCloseBtn = document.createElement('button');
  wheelCloseBtn.type = 'button';
  wheelCloseBtn.className = 'ss-he-wheel-close';
  wheelCloseBtn.setAttribute('aria-label', 'Close Wagon Wheel');
  wheelCloseBtn.textContent = '×';

  wheelControls.append(modeToggleEl, wheelCloseBtn);
  wheelHead.append(wheelTitleWrap, wheelControls);

  const wheelCanvasWrap = document.createElement('div');
  wheelCanvasWrap.className = 'ss-he-wheel-canvas-wrap';

  const wheelCanvas = document.createElement('canvas');
  wheelCanvas.className = 'ss-he-wheel-canvas';
  wheelCanvasWrap.appendChild(wheelCanvas);

  const legendEl = document.createElement('div');
  legendEl.className = 'ss-he-wheel-legend';
  legendEl.innerHTML = [
    `<span class="ss-he-legend-item"><span class="ss-he-legend-dot" style="background:${SHOT_COLORS.run};color:${SHOT_COLORS.run}"></span>1–3</span>`,
    `<span class="ss-he-legend-item"><span class="ss-he-legend-dot" style="background:${SHOT_COLORS.four};color:${SHOT_COLORS.four}"></span>4</span>`,
    `<span class="ss-he-legend-item"><span class="ss-he-legend-dot" style="background:${SHOT_COLORS.six};color:${SHOT_COLORS.six}"></span>6</span>`,
    `<span class="ss-he-legend-item"><span class="ss-he-legend-dot" style="background:${SHOT_COLORS.wicket};color:${SHOT_COLORS.wicket}"></span>W</span>`,
  ].join('');

  const pillsEl = document.createElement('div');
  pillsEl.className = 'ss-he-wheel-pills';

  const pillDefs = [
    { key: 'runs', label: 'RUNS', cls: 'is-runs' },
    { key: 'fours', label: '4s', cls: 'is-cyan' },
    { key: 'sixes', label: '6s', cls: 'is-gold' },
    { key: 'avgDist', label: 'AVG DIST', cls: '' },
  ];
  const pillValues = {};
  for (const def of pillDefs) {
    const pill = document.createElement('div');
    pill.className = `ss-he-pill ${def.cls}`.trim();
    const val = document.createElement('span');
    val.className = 'ss-he-pill-val';
    val.textContent = def.key === 'avgDist' ? '0m' : '0';
    const lbl = document.createElement('span');
    lbl.className = 'ss-he-pill-lbl';
    lbl.textContent = def.label;
    pill.append(val, lbl);
    pillsEl.appendChild(pill);
    pillValues[def.key] = val;
  }

  wheelCard.append(wheelHead, wheelCanvasWrap, legendEl, pillsEl);
  wheelBackdrop.appendChild(wheelCard);

  mountTarget.append(pitchCard, wheelBackdrop);

  let hideTimer = null;
  let wheelVisible = false;
  let wheelMode = 'match';
  let currentMatchShots = [];
  let careerShots = [];

  function syncModeToggle() {
    const hasCareer = careerShots.length > 0;
    modeToggleEl.classList.toggle('is-hidden', !hasCareer);
    careerModeBtn.disabled = !hasCareer;
    if (!hasCareer && wheelMode === 'career') {
      wheelMode = 'match';
    }
    const isCareer = wheelMode === 'career';
    matchModeBtn.classList.toggle('is-active', !isCareer);
    matchModeBtn.setAttribute('aria-selected', String(!isCareer));
    careerModeBtn.classList.toggle('is-active', isCareer);
    careerModeBtn.setAttribute('aria-selected', String(isCareer));
    wheelSub.textContent = isCareer ? 'Lifetime 360° Shot Map' : '360° Shot Distribution';
  }

  function renderActiveWheel() {
    syncModeToggle();
    const activeShots = wheelMode === 'career' ? careerShots : currentMatchShots;
    updateSummaryPills(activeShots);
    drawWagonWheel(activeShots);
  }

  matchModeBtn.addEventListener('click', () => {
    if (wheelMode === 'match') return;
    wheelMode = 'match';
    renderActiveWheel();
  });

  careerModeBtn.addEventListener('click', () => {
    if (wheelMode === 'career' || careerShots.length === 0) return;
    wheelMode = 'career';
    renderActiveWheel();
  });

  // Close interactions for Wagon Wheel
  wheelCloseBtn.addEventListener('click', () => hideWagonWheel());
  wheelBackdrop.addEventListener('click', (e) => {
    if (e.target === wheelBackdrop) hideWagonWheel();
  });

  // ── Pitch Map Renderer ─────────────────────────────────────────────────────
  function drawPitchMap({
    bounceX = 0,
    bounceZ = 4.2,
    color = '#ff4d4f',
    swingX = 0,
    isWicket = false,
  }) {
    const cssW = pitchCanvas.clientWidth || 148;
    const cssH = pitchCanvas.clientHeight || 186;
    const ctx = setupCanvas(pitchCanvas, cssW, cssH);

    // Outfield grass background with faint alternating mow bands
    const grassGrad = ctx.createLinearGradient(0, 0, cssW, 0);
    grassGrad.addColorStop(0, '#183f1e');
    grassGrad.addColorStop(0.5, '#215426');
    grassGrad.addColorStop(1, '#183f1e');
    ctx.fillStyle = grassGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    const padX = 24;
    const padY = 12;
    const stripW = cssW - padX * 2;
    const stripH = cssH - padY * 2;

    const toX = (worldX) => {
      const norm = (worldX + PITCH_WIDTH * 0.5) / PITCH_WIDTH;
      return padX + clamp(norm, -0.35, 1.35) * stripW;
    };
    const toY = (worldZ) => {
      const norm = (worldZ - PITCH_MIN_Z) / (PITCH_MAX_Z - PITCH_MIN_Z);
      return padY + clamp(norm, 0, 1) * stripH;
    };

    // Clay pitch strip
    const stripGrad = ctx.createLinearGradient(padX, 0, padX + stripW, 0);
    stripGrad.addColorStop(0, '#9e855c');
    stripGrad.addColorStop(0.22, '#c8ae80');
    stripGrad.addColorStop(0.5, '#d4bc90');
    stripGrad.addColorStop(0.78, '#c8ae80');
    stripGrad.addColorStop(1, '#9e855c');
    ctx.fillStyle = stripGrad;
    ctx.fillRect(padX, padY, stripW, stripH);

    // Subtle pitch border
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(padX + 0.5, padY + 0.5, stripW - 1, stripH - 1);

    // Length reference bands (subtle broadcast tints)
    const zones = [
      { z0: -2.0, z1: 2.2, fill: 'rgba(165, 94, 234, 0.14)', label: 'SHORT' },
      { z0: 2.2, z1: 5.8, fill: 'rgba(46, 204, 113, 0.16)', label: 'GOOD' },
      { z0: 5.8, z1: 7.6, fill: 'rgba(56, 217, 255, 0.16)', label: 'FULL' },
      { z0: 7.6, z1: 8.8, fill: 'rgba(255, 212, 59, 0.22)', label: 'YORK' },
    ];
    ctx.font = '700 6.5px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const z of zones) {
      const y0 = toY(z.z0);
      const y1 = toY(z.z1);
      ctx.fillStyle = z.fill;
      ctx.fillRect(padX + 1, y0, stripW - 2, y1 - y0);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(padX + 1, y0);
      ctx.lineTo(padX + stripW - 1, y0);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(14, 24, 18, 0.62)';
      ctx.fillText(z.label, padX + 4, (y0 + y1) * 0.5);
    }

    // Center line (middle stump line)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.20)';
    ctx.lineWidth = 0.8;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(toX(0), toY(BOWLER_STUMP_Z));
    ctx.lineTo(toX(0), toY(BATTER_STUMP_Z));
    ctx.stroke();
    ctx.setLineDash([]);

    // Popping, bowling & return creases
    const drawEndCreases = (popZ, stumpZ) => {
      const py = toY(popZ);
      const sy = toY(stumpZ);
      ctx.strokeStyle = 'rgba(248, 247, 240, 0.92)';
      ctx.lineWidth = 1.25;

      // Popping crease
      ctx.beginPath();
      ctx.moveTo(padX - 4, py);
      ctx.lineTo(padX + stripW + 4, py);
      ctx.stroke();

      // Bowling crease
      ctx.beginPath();
      ctx.moveTo(padX + 4, sy);
      ctx.lineTo(padX + stripW - 4, sy);
      ctx.stroke();

      // Return creases
      const dir = stumpZ > popZ ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(padX + 4, py);
      ctx.lineTo(padX + 4, sy + dir * 4);
      ctx.moveTo(padX + stripW - 4, py);
      ctx.lineTo(padX + stripW - 4, sy + dir * 4);
      ctx.stroke();

      // Three stumps
      const stumpXs = [-0.14, 0, 0.14];
      for (const sx of stumpXs) {
        ctx.fillStyle = '#0b1830';
        ctx.beginPath();
        ctx.arc(toX(sx), sy, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe599';
        ctx.beginPath();
        ctx.arc(toX(sx), sy, 1.45, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    drawEndCreases(BOWLER_CREASE_Z, BOWLER_STUMP_Z);
    drawEndCreases(BATTER_CREASE_Z, BATTER_STUMP_Z);

    // Side labels (LEG / OFF)
    ctx.font = '800 7px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.50)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('LEG', padX * 0.5, cssH - 6);
    ctx.fillText('OFF', cssW - padX * 0.5, cssH - 6);

    // Incoming trajectory arc from bowler release to bounce point
    const safeBounceX = clamp(Number(bounceX) || 0, -1.65, 1.65);
    const safeBounceZ = clamp(Number(bounceZ) || 4.2, -3.5, 9.6);
    const safeSwing = clamp(Number(swingX) || 0, -2.5, 2.5);

    const startX = toX(clamp(safeBounceX * 0.25 - safeSwing * 0.18, -0.9, 0.9));
    const startY = toY(RELEASE_Z);
    const endX = toX(safeBounceX);
    const endY = toY(safeBounceZ);

    // Quadratic bezier control point bent opposite to swing for realistic arc
    const ctrlX = (startX + endX) * 0.5 - safeSwing * 14;
    const ctrlY = (startY + endY) * 0.5;

    // Soft trajectory glow
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.stroke();
    ctx.restore();

    // Crisp incoming ball path
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.stroke();

    // Projected post-bounce path toward batter stumps
    const projTargetX = isWicket
      ? toX(0)
      : toX(clamp(safeBounceX + safeSwing * 0.16, -1.4, 1.4));
    const projTargetY = toY(BATTER_STUMP_Z);
    ctx.save();
    ctx.strokeStyle = isWicket ? '#ff5a5f' : color;
    ctx.globalAlpha = isWicket ? 0.9 : 0.72;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(endX, endY);
    ctx.lineTo(projTargetX, projTargetY);
    ctx.stroke();
    ctx.restore();

    // Release origin dot
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(startX, startY, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Bounce marker (outer glow + dark contrast ring + colored core)
    ctx.save();
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.24;
    ctx.beginPath();
    ctx.arc(endX, endY, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(8, 17, 34, 0.85)';
    ctx.beginPath();
    ctx.arc(endX, endY, 7.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(endX, endY, 5.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.beginPath();
    ctx.arc(endX - 1.4, endY - 1.4, 1.7, 0, Math.PI * 2);
    ctx.fill();

    // Wicket impact ring on stumps if out
    if (isWicket) {
      ctx.strokeStyle = '#ff5a5f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(toX(0), toY(BATTER_STUMP_Z), 7, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // ── Wagon Wheel Renderer ───────────────────────────────────────────────────
  function drawWagonWheel(shots = []) {
    const rect = wheelCanvas.getBoundingClientRect();
    const size = Math.max(220, Math.round(rect.width || 312));
    const ctx = setupCanvas(wheelCanvas, size, size);

    const cx = size * 0.5;
    const cy = size * 0.5;
    const outerR = size * 0.388;
    const innerR = outerR * (INNER_CIRCLE_RADIUS / BOUNDARY_RADIUS);

    ctx.clearRect(0, 0, size, size);

    // Subtle outer atmosphere halo
    const haloGrad = ctx.createRadialGradient(cx, cy, outerR * 0.85, cx, cy, outerR * 1.12);
    haloGrad.addColorStop(0, 'rgba(56, 217, 255, 0.08)');
    haloGrad.addColorStop(1, 'rgba(56, 217, 255, 0)');
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR * 1.12, 0, Math.PI * 2);
    ctx.fill();

    // Stadium turf disc
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.clip();

    const turfGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, outerR);
    turfGrad.addColorStop(0, '#2a6b31');
    turfGrad.addColorStop(0.55, '#1d4f24');
    turfGrad.addColorStop(1, '#123518');
    ctx.fillStyle = turfGrad;
    ctx.fillRect(0, 0, size, size);

    // Subtle alternating mowed stripes
    const stripeCount = 14;
    const stripeW = (outerR * 2) / stripeCount;
    for (let i = 0; i < stripeCount; i += 2) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
      ctx.fillRect(cx - outerR + i * stripeW, cy - outerR, stripeW, outerR * 2);
    }

    // Radial radar spokes (8 compass lines)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.sin(a) * outerR, cy - Math.cos(a) * outerR);
      ctx.stroke();
    }

    // Inner 30-yard circle
    ctx.strokeStyle = 'rgba(244, 242, 234, 0.34)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Miniature central pitch strip
    const pW = size * 0.036;
    const pH = size * 0.13;
    ctx.fillStyle = '#c8ae80';
    ctx.fillRect(cx - pW * 0.5, cy - pH * 0.5, pW, pH);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(cx - pW * 0.7, cy - pH * 0.34);
    ctx.lineTo(cx + pW * 0.7, cy - pH * 0.34);
    ctx.moveTo(cx - pW * 0.7, cy + pH * 0.34);
    ctx.lineTo(cx + pW * 0.7, cy + pH * 0.34);
    ctx.stroke();

    // Shot rays from batter crease
    const list = Array.isArray(shots) ? shots : [];
    const originX = cx;
    const originY = cy + pH * 0.34;

    for (const shot of list) {
      if (!shot) continue;
      const angle = Number(shot.angle) || 0;
      const rawDist = Math.max(0, Number(shot.distance) || 0);
      const runs = Number(shot.runs) || 0;
      const isWicket = Boolean(shot.isWicket);
      const color = getShotColor(shot);

      // Scale shot distance to radar radius; let sixes kiss/slightly exceed rope inside clip
      const distNorm =
        runs >= 6
          ? Math.max(0.95, Math.min(1.0, rawDist / BOUNDARY_RADIUS))
          : runs === 4
            ? Math.max(0.90, Math.min(0.98, rawDist / BOUNDARY_RADIUS))
            : Math.max(0.14, Math.min(0.88, rawDist / BOUNDARY_RADIUS));

      const rayLen = distNorm * outerR;
      const endX = originX + Math.sin(angle) * rayLen;
      const endY = originY - Math.cos(angle) * rayLen;

      // Soft glow
      if (runs >= 4 || isWicket) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = runs >= 6 ? 6.5 : 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(originX, originY);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        ctx.restore();
      }

      // Main ray
      ctx.strokeStyle = color;
      ctx.lineWidth = runs >= 6 ? 2.6 : runs === 4 ? 2.2 : isWicket ? 2.0 : 1.7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      // Endpoint marker
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(endX, endY, runs >= 6 ? 4.2 : runs === 4 ? 3.5 : 2.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(endX, endY, runs >= 6 ? 1.6 : 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center batter dot
    ctx.fillStyle = '#0b1830';
    ctx.beginPath();
    ctx.arc(originX, originY, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffc83d';
    ctx.beginPath();
    ctx.arc(originX, originY, 2.7, 0, Math.PI * 2);
    ctx.fill();

    // Empty state hint
    if (list.length === 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('No shots recorded yet', cx, cy + outerR * 0.42);
    }

    ctx.restore();

    // Crisp outer boundary rope ring
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 200, 61, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR + 3, 0, Math.PI * 2);
    ctx.stroke();

    // Cardinal zone labels outside boundary rope
    ctx.font = '800 8.5px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('STRAIGHT', cx, cy - outerR - 11);
    ctx.fillText('BEHIND', cx, cy + outerR + 12);

    ctx.textAlign = 'right';
    ctx.fillText('LEG', cx - outerR - 8, cy);
    ctx.textAlign = 'left';
    ctx.fillText('OFF', cx + outerR + 8, cy);
  }

  function updateSummaryPills(shots = []) {
    const list = Array.isArray(shots) ? shots : [];
    let runs = 0;
    let fours = 0;
    let sixes = 0;
    let distSum = 0;
    let distCount = 0;

    for (const s of list) {
      if (!s) continue;
      const r = Number(s.runs) || 0;
      const d = Number(s.distance) || 0;
      runs += r;
      if (r === 4) fours += 1;
      if (r >= 6) sixes += 1;
      if (d > 0) {
        distSum += d;
        distCount += 1;
      }
    }

    const avgDist = distCount > 0 ? Math.round(distSum / distCount) : 0;
    pillValues.runs.textContent = String(runs);
    pillValues.fours.textContent = String(fours);
    pillValues.sixes.textContent = String(sixes);
    pillValues.avgDist.textContent = `${avgDist}m`;
  }

  // ── Public API ─────────────────────────────────────────────────────────────
  function showPitchMap(data = {}) {
    const typeKey = String(data.type || 'FAST').toUpperCase();
    const labelText = String(data.label || typeKey).toUpperCase();
    const color = data.color || DELIVERY_COLORS[typeKey] || '#ff4d4f';
    const speed = Math.round(Number(data.speedKph) || 0);
    const isWicket = Boolean(data.isWicket);

    typePillEl.textContent = labelText;
    typePillEl.style.background = color;
    typePillEl.style.color = typeKey === 'YORKER' || typeKey === 'SPIN' ? '#081122' : '#ffffff';

    speedEl.innerHTML = `${speed}<span>KPH</span>`;

    const badge = getOutcomeBadgeStyle(data.outcome, isWicket);
    outcomeEl.textContent = badge.text;
    outcomeEl.style.background = badge.bg;
    outcomeEl.style.borderColor = badge.border;
    outcomeEl.style.color = badge.color;

    drawPitchMap({
      bounceX: data.bounceX,
      bounceZ: data.bounceZ,
      color,
      swingX: data.swingX,
      isWicket,
    });

    pitchCard.classList.add('is-visible');

    if (hideTimer) clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      hidePitchMap();
    }, PITCH_AUTO_HIDE_MS);
  }

  function hidePitchMap() {
    if (hideTimer) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
    pitchCard.classList.remove('is-visible');
  }

  function setCareerShots(shots = []) {
    careerShots = Array.isArray(shots) ? shots.slice() : [];
    syncModeToggle();
    if (wheelVisible && wheelMode === 'career') {
      renderActiveWheel();
    }
  }

  function showWagonWheel(shots = []) {
    currentMatchShots = Array.isArray(shots) ? shots.slice() : [];
    wheelVisible = true;
    wheelBackdrop.classList.add('is-visible');
    renderActiveWheel();
  }

  function hideWagonWheel() {
    wheelVisible = false;
    wheelBackdrop.classList.remove('is-visible');
  }

  function toggleWagonWheel(shots = []) {
    if (wheelVisible) {
      hideWagonWheel();
      return false;
    }
    showWagonWheel(shots);
    return true;
  }

  function reset() {
    hidePitchMap();
    hideWagonWheel();
    currentMatchShots = [];
    wheelMode = 'match';
    syncModeToggle();
    updateSummaryPills([]);
  }

  return {
    showPitchMap,
    hidePitchMap,
    showWagonWheel,
    hideWagonWheel,
    toggleWagonWheel,
    setCareerShots,
    reset,
  };
}
