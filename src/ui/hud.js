/**
 * SUNNY SIX — Stylized Arcade Cricket Broadcast HUD
 * Pure vanilla DOM/SVG, zero frameworks, zero per-frame allocations on unchanged fields.
 *
 * Exports: createHUD(rootEl, bus, config)
 * Returns: {
 *   render(state, extra),
 *   showBanner(text, variant, subtext),
 *   showTiming(label, quality),
 *   updateTimingMeter(progress, active, deliveryLabel),
 *   showMatchOver(state),
 *   hideMatchOver()
 * }
 */

const SVG = {
  defend: `
    <svg class="ss-shot-icon" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">
      <path d="M9 1.8L3 4.2v4.6c0 3.7 2.5 6.4 6 7.5 3.5-1.1 6-3.8 6-7.5V4.2L9 1.8z" fill="currentColor" fill-opacity="0.18"/>
      <path d="M6.8 9.2l1.6 1.6 3-3.2" stroke-linecap="round"/>
    </svg>
  `,
  drive: `
    <svg class="ss-shot-icon" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M2.5 9h12.2"/>
      <path d="M10.4 4.8L14.9 9l-4.5 4.2"/>
    </svg>
  `,
  loft: `
    <svg class="ss-shot-icon" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M2.5 14C4.2 6.8 9.2 4.2 14.5 4.8"/>
      <path d="M11.6 2.2l3.4 2.7-2.6 3.5"/>
    </svg>
  `,
  emblem: `
    <svg class="ss-emblem-badge" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#ffc83d" fill-opacity="0.18" stroke="#ffc83d" stroke-width="2.5"/>
      <!-- Sunburst rays -->
      <path d="M32 6v6M32 52v6M6 32h6M52 32h6M13.6 13.6l4.2 4.2M46.2 46.2l4.2 4.2M50.4 13.6l-4.2 4.2M17.8 46.2l-4.2 4.2" stroke="#ffe17d" stroke-width="2" stroke-linecap="round" opacity="0.65"/>
      <!-- Stylized golden cricket bat -->
      <g transform="rotate(38 30 32)">
        <rect x="27.5" y="10" width="5" height="16" rx="2" fill="#0b1830" stroke="#ffe17d" stroke-width="1.4"/>
        <rect x="28" y="11" width="4" height="5" rx="1" fill="#20c997"/>
        <path d="M23 26.5C23 25.1 24.1 24 25.5 24h9c1.4 0 2.5 1.1 2.5 2.5v22c0 2.8-2.2 5-5 5h-4c-2.8 0-5-2.2-5-5v-22z" fill="url(#batGrad)" stroke="#0b1830" stroke-width="2"/>
        <path d="M30 26v24" stroke="#fff7d1" stroke-width="1.8" stroke-linecap="round" opacity="0.75"/>
      </g>
      <!-- Stitched crimson arcade ball -->
      <circle cx="43" cy="21" r="9.5" fill="url(#ballGrad)" stroke="#fff6d6" stroke-width="1.8"/>
      <path d="M36.5 15.5c3.2 2.4 5.8 5 7.5 11.2" stroke="#ffffff" stroke-width="1.5" stroke-dasharray="2 2" stroke-linecap="round"/>
      <defs>
        <linearGradient id="batGrad" x1="23" y1="24" x2="37" y2="53" gradientUnits="userSpaceOnUse">
          <stop stop-color="#fff4b8"/>
          <stop offset="0.55" stop-color="#ffc83d"/>
          <stop offset="1" stop-color="#f59e0b"/>
        </linearGradient>
        <radialGradient id="ballGrad" cx="0.35" cy="0.3" r="0.75">
          <stop stop-color="#ff8589"/>
          <stop offset="0.55" stop-color="#ff4d4f"/>
          <stop offset="1" stop-color="#a61e26"/>
        </radialGradient>
      </defs>
    </svg>
  `,
  play: `
    <svg class="ss-play-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M7 4.8v14.4c0 1.2 1.3 1.9 2.3 1.3l11.2-7.2c.9-.6.9-2 0-2.6L9.3 3.5C8.3 2.9 7 3.6 7 4.8z"/>
    </svg>
  `,
  soundOn: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" fill-opacity="0.22"/>
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
    </svg>
  `,
  soundOff: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" fill-opacity="0.18"/>
      <line x1="23" y1="9" x2="17" y2="15"/>
      <line x1="17" y1="9" x2="23" y2="15"/>
    </svg>
  `,
  camera: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M23 7l-7 5 7 5V7z" fill="currentColor" fill-opacity="0.22"/>
      <rect x="1" y="5" width="15" height="14" rx="3" fill="currentColor" fill-opacity="0.15"/>
    </svg>
  `,
  restart: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8"/>
      <path d="M3 3v5h5"/>
    </svg>
  `,
  lighting: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4.5" fill="currentColor" fill-opacity="0.22"/>
      <path d="M12 2.5v2.5M12 19v2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M2.5 12H5M19 12h2.5M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"/>
    </svg>
  `,
  wagon: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.16"/>
      <circle cx="12" cy="12" r="3.6" stroke-dasharray="2 2"/>
      <line x1="12" y1="12" x2="12" y2="3"/>
      <line x1="12" y1="12" x2="19.5" y2="7.5"/>
      <line x1="12" y1="12" x2="6.2" y2="18.2"/>
    </svg>
  `,
  menu: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M3 10.5L12 3l9 7.5"/>
      <path d="M5 9.5V20h5v-6h4v6h5V9.5"/>
    </svg>
  `,
};

const DELIVERY_COLORS = {
  FAST: '#ff5a5f',
  SWING: '#ff9f1c',
  SPIN: '#38bdf8',
  BOUNCER: '#a55eea',
  YORKER: '#ffc83d',
};

function formatOvers(ballsBowled) {
  const b = Math.max(0, Math.floor(ballsBowled || 0));
  const completed = Math.floor(b / 6);
  const rem = b % 6;
  return `${completed}.${rem}`;
}

function formatTotalOvers(totalBalls) {
  if (!totalBalls || totalBalls <= 0 || !Number.isFinite(totalBalls)) return '∞';
  const overs = totalBalls / 6;
  return Number.isInteger(overs) ? String(overs) : overs.toFixed(1);
}

function classifyBallEntry(entry) {
  if (entry === null || entry === undefined) return { text: '', cls: 'is-empty' };

  const raw = typeof entry === 'object'
    ? String(entry.symbol ?? entry.label ?? entry.outcome ?? entry.runs ?? '')
    : String(entry);
  const upper = raw.trim().toUpperCase();

  if (upper === 'W' || upper === 'OUT' || upper === 'BOWLED' || upper === 'CAUGHT' || upper === 'WICKET') {
    return { text: 'W', cls: 'is-wicket' };
  }
  if (upper === '6' || upper === 'SIX') {
    return { text: '6', cls: 'is-six' };
  }
  if (upper === '4' || upper === 'FOUR') {
    return { text: '4', cls: 'is-four' };
  }
  if (upper === '0' || upper === '•' || upper === '.' || upper === 'DOT' || upper === '') {
    return { text: '•', cls: 'is-dot' };
  }
  const n = Number(upper);
  if (!Number.isNaN(n) && n > 0) {
    return { text: String(n), cls: 'is-run' };
  }
  return { text: upper.slice(0, 2), cls: 'is-run' };
}

function getAimLabel(angle) {
  const a = Number(angle) || 0;
  if (a > 0.22) return 'OFF';
  if (a < -0.22) return 'LEG';
  return 'MID';
}

function normalizeQuality(quality) {
  const q = String(quality || '').toUpperCase();
  if (q === 'PERFECT') return 'perfect';
  if (q === 'GOOD') return 'good';
  if (q === 'EARLY') return 'early';
  if (q === 'LATE') return 'late';
  return 'miss';
}

function normalizeBannerVariant(variant) {
  const v = String(variant || 'info').toLowerCase();
  if (['six', 'four', 'wicket', 'run', 'dot', 'info'].includes(v)) return v;
  return 'info';
}

function stopAndEmit(bus, event, payload) {
  return (ev) => {
    ev.stopPropagation();
    bus?.emit?.(event, payload);
  };
}

export function createHUD(rootEl, bus, config) {
  if (!rootEl) {
    throw new Error('createHUD requires a valid rootEl');
  }

  const STATES = config?.STATES || {
    TITLE: 'TITLE',
    READY: 'READY',
    RUNUP: 'RUNUP',
    BALL_FLIGHT: 'BALL_FLIGHT',
    BALL_HIT: 'BALL_HIT',
    BALL_DEAD: 'BALL_DEAD',
    WICKET: 'WICKET',
    OVER_COMPLETE: 'OVER_COMPLETE',
    MATCH_OVER: 'MATCH_OVER',
  };

  rootEl.innerHTML = `
    <!-- 1. Frameless Title Overlay -->
    <section class="ss-title-overlay" data-role="title-overlay" aria-label="Title screen">
      <div class="ss-title-top">
        <div class="ss-emblem">
          ${SVG.emblem}
          <div class="ss-emblem-text">
            <span class="ss-emblem-kicker">Pro Stadium Edition</span>
            <h1 class="ss-emblem-title">SUNNY SIX</h1>
          </div>
        </div>
        <p class="ss-tagline">Live 3D International Cricket</p>
      </div>

      <div class="ss-title-actions">
        <div class="ss-selectors-row">
          <div class="ss-pill-group" role="group" aria-label="Match mode">
            <button type="button" class="ss-btn ss-pill is-mode" data-mode="super">Super Over</button>
            <button type="button" class="ss-btn ss-pill is-mode" data-mode="two">2 Overs</button>
            <button type="button" class="ss-btn ss-pill is-mode" data-mode="five">5 Overs</button>
            <button type="button" class="ss-btn ss-pill is-mode" data-mode="free">Free Hit</button>
          </div>
          <div class="ss-pill-group" role="group" aria-label="Difficulty">
            <button type="button" class="ss-btn ss-pill is-diff" data-diff="rookie">Rookie</button>
            <button type="button" class="ss-btn ss-pill is-diff" data-diff="chill">Chill</button>
            <button type="button" class="ss-btn ss-pill is-diff" data-diff="pro">Pro</button>
            <button type="button" class="ss-btn ss-pill is-diff" data-diff="legend">Legend</button>
          </div>
        </div>

        <div class="ss-diff-tagline" data-role="diff-tagline">Smooth pace · Balanced swing</div>

        <button type="button" class="ss-btn ss-play-btn" data-role="play-btn">
          ${SVG.play}
          <span>PLAY</span>
        </button>

        <div class="ss-hint-strip" aria-label="Controls">
          <span>A/D Aim</span>
          <span class="ss-hint-dot">·</span>
          <span>SPACE Drive</span>
          <span class="ss-hint-dot">·</span>
          <span>W Loft</span>
          <span class="ss-hint-dot">·</span>
          <span>S Defend</span>
          <span class="ss-hint-dot">·</span>
          <span>Click to Swing</span>
        </div>
      </div>
    </section>

    <!-- 2. In-Game Broadcast HUD -->
    <section class="ss-game-hud is-hidden" data-role="game-hud" aria-label="Match HUD">
      <div class="ss-top-bar">
        <!-- Scorebug -->
        <div class="ss-scorebug ss-glass">
          <div class="ss-score-main-row">
            <div class="ss-score-left">
              <div class="ss-score-value ss-tabular" data-role="score">0<span class="ss-score-slash">/</span>0</div>
            </div>
            <div class="ss-score-meta">
              <div class="ss-meta-line ss-tabular">
                <span class="ss-meta-label">OV</span>
                <span data-role="overs">0.0 / 2</span>
              </div>
              <div class="ss-meta-line ss-meta-crr ss-tabular">
                <span class="ss-meta-label">CRR</span>
                <span data-role="crr">0.00</span>
              </div>
            </div>
          </div>
          <div class="ss-target-row" style="display:flex;align-items:center;gap:6px;">
            <div class="ss-target-pill ss-tabular" data-role="target-pill">NEED 28 OFF 12</div>
            <button type="button" class="ss-diff-chip" data-role="diff-chip" title="Cycle Difficulty [K]" aria-label="Cycle Difficulty">CHILL</button>
          </div>
          <div class="ss-over-row" data-role="over-row" aria-label="Current over"></div>
        </div>

        <!-- Top-Right Icon Controls -->
        <div class="ss-top-actions">
          <button type="button" class="ss-btn ss-icon-btn" data-role="btn-mute" title="Toggle Sound [M]" aria-label="Toggle Sound">
            ${SVG.soundOn}
          </button>
          <button type="button" class="ss-btn ss-icon-btn" data-role="btn-camera" title="Toggle Camera [C]" aria-label="Toggle Camera">
            ${SVG.camera}
          </button>
          <button type="button" class="ss-btn ss-icon-btn" data-role="btn-wagon" title="Wagon Wheel [H]" aria-label="Toggle Wagon Wheel">
            ${SVG.wagon}
          </button>
          <button type="button" class="ss-btn ss-icon-btn" data-role="btn-lighting" title="Time of Day [L]" aria-label="Cycle Time of Day">
            ${SVG.lighting}
          </button>
          <button type="button" class="ss-btn ss-icon-btn" data-role="btn-restart" title="Restart [R]" aria-label="Restart Match">
            ${SVG.restart}
          </button>
          <button type="button" class="ss-btn ss-icon-btn" data-role="btn-menu" title="Main Menu" aria-label="Main Menu">
            ${SVG.menu}
          </button>
        </div>
      </div>

      <!-- Incoming Delivery Pill -->
      <div class="ss-delivery-wrap">
        <div class="ss-delivery-pill ss-glass is-idle" data-role="delivery-pill">
          <span class="ss-delivery-dot"></span>
          <span data-role="delivery-type">FAST</span>
          <span class="ss-delivery-sep">·</span>
          <span class="ss-delivery-speed ss-tabular" data-role="delivery-speed">144 KPH</span>
        </div>
      </div>

      <!-- Celebratory Arcade Banner -->
      <div class="ss-banner-layer" aria-live="polite">
        <div class="ss-banner variant-info" data-role="banner">
          <div class="ss-banner-main" data-role="banner-main"></div>
          <div class="ss-banner-sub" data-role="banner-sub"></div>
        </div>
      </div>

      <!-- Bottom-Center Dock -->
      <div class="ss-bottom-dock">
        <div class="ss-timing-pop" aria-live="polite">
          <div class="ss-timing-badge" data-role="timing-badge"></div>
        </div>

        <div class="ss-meter-slot">
          <div class="ss-ready-pill is-hidden" data-role="ready-pill" aria-live="polite">
            <div class="ss-ready-row">
              <span class="ss-ready-dot"></span>
              <span class="ss-ready-label">AIM &amp; SELECT SHOT</span>
              <span class="ss-ready-time ss-tabular" data-role="ready-time"></span>
            </div>
            <div class="ss-ready-track">
              <div class="ss-ready-fill" data-role="ready-fill"></div>
            </div>
          </div>

          <div class="ss-timing-meter" data-role="timing-meter">
            <div class="ss-meter-header">
              <span data-role="meter-label">TIMING</span>
              <span class="ss-meter-sweet-label" data-role="meter-hint">SWING AT GOLD</span>
            </div>
            <div class="ss-meter-track">
              <div class="ss-meter-zone-early" data-role="meter-zone-early"></div>
              <div class="ss-meter-zone-late" data-role="meter-zone-late"></div>
              <div class="ss-meter-zone-good" data-role="meter-zone-good"></div>
              <div class="ss-meter-zone-sweet" data-role="meter-zone-sweet"></div>
              <div class="ss-meter-fill" data-role="meter-fill"></div>
              <div class="ss-meter-ghost is-hidden" data-role="meter-ghost" title="Last swing">
                <div class="ss-meter-ghost-pin"></div>
              </div>
              <div class="ss-meter-cursor-track" data-role="meter-cursor">
                <div class="ss-meter-cursor"></div>
              </div>
            </div>
            <div class="ss-meter-axis">
              <span class="ss-axis-early">EARLY</span>
              <span class="ss-axis-perfect" data-role="meter-axis-perfect">PERFECT</span>
              <span class="ss-axis-late">LATE</span>
            </div>
          </div>
        </div>

        <div class="ss-controls-bar ss-glass" role="group" aria-label="Shot selection">
          <button type="button" class="ss-btn ss-shot-btn" data-shot="defend">
            ${SVG.defend}
            <span>Defend</span>
            <span class="ss-shot-key">S</span>
          </button>
          <button type="button" class="ss-btn ss-shot-btn is-active" data-shot="drive">
            ${SVG.drive}
            <span>Drive</span>
            <span class="ss-shot-key">SPACE</span>
          </button>
          <button type="button" class="ss-btn ss-shot-btn" data-shot="loft">
            ${SVG.loft}
            <span>Loft</span>
            <span class="ss-shot-key">W</span>
          </button>
          <div class="ss-aim-badge" title="Aim direction">
            <span class="ss-aim-dial">
              <span class="ss-aim-base"></span>
              <span class="ss-aim-needle" data-role="aim-needle"></span>
            </span>
            <span class="ss-aim-text" data-role="aim-text">MID</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 3. Match Over Summary Card -->
    <div class="ss-modal-backdrop is-hidden" data-role="match-over-backdrop" role="dialog" aria-modal="true" aria-label="Match Summary">
      <div class="ss-summary-card" data-role="summary-card">
        <div class="ss-summary-ribbon" data-role="summary-ribbon">INNINGS COMPLETE</div>
        <h2 class="ss-summary-title" data-role="summary-title">VICTORY!</h2>
        <p class="ss-summary-sub" data-role="summary-sub"></p>

        <div class="ss-stats-grid">
          <div class="ss-stat-box">
            <span class="ss-stat-label">Score</span>
            <span class="ss-stat-val ss-tabular is-gold" data-role="stat-score">0/0</span>
          </div>
          <div class="ss-stat-box">
            <span class="ss-stat-label">Overs</span>
            <span class="ss-stat-val ss-tabular" data-role="stat-overs">0.0</span>
          </div>
          <div class="ss-stat-box">
            <span class="ss-stat-label">Strike Rate</span>
            <span class="ss-stat-val ss-tabular is-cyan" data-role="stat-sr">0.0</span>
          </div>
          <div class="ss-stat-box">
            <span class="ss-stat-label">4s / 6s</span>
            <span class="ss-stat-val ss-tabular is-emerald" data-role="stat-boundaries">0 / 0</span>
          </div>
          <div class="ss-stat-box">
            <span class="ss-stat-label">Best Shot</span>
            <span class="ss-stat-val ss-tabular is-gold" data-role="stat-best">—</span>
          </div>
          <div class="ss-stat-box">
            <span class="ss-stat-label" data-role="stat-extra-label">Run Rate</span>
            <span class="ss-stat-val ss-tabular" data-role="stat-extra">0.00</span>
          </div>
        </div>

        <div class="ss-summary-actions">
          <button type="button" class="ss-btn ss-action-btn is-primary" data-role="summary-play-btn">Play Again</button>
          <button type="button" class="ss-btn ss-action-btn is-secondary" data-role="summary-menu-btn">Menu</button>
        </div>
      </div>
    </div>
  `;

  // Query cached refs
  const q = (sel) => rootEl.querySelector(sel);
  const el = {
    titleOverlay: q('[data-role="title-overlay"]'),
    gameHud: q('[data-role="game-hud"]'),
    playBtn: q('[data-role="play-btn"]'),
    modeBtns: Array.from(rootEl.querySelectorAll('.ss-pill.is-mode')),
    diffBtns: Array.from(rootEl.querySelectorAll('.ss-pill.is-diff')),
    diffTagline: q('[data-role="diff-tagline"]'),
    diffChip: q('[data-role="diff-chip"]'),

    score: q('[data-role="score"]'),
    overs: q('[data-role="overs"]'),
    crr: q('[data-role="crr"]'),
    targetPill: q('[data-role="target-pill"]'),
    overRow: q('[data-role="over-row"]'),

    btnMute: q('[data-role="btn-mute"]'),
    btnCamera: q('[data-role="btn-camera"]'),
    btnWagon: q('[data-role="btn-wagon"]'),
    btnLighting: q('[data-role="btn-lighting"]'),
    btnRestart: q('[data-role="btn-restart"]'),
    btnMenu: q('[data-role="btn-menu"]'),

    deliveryPill: q('[data-role="delivery-pill"]'),
    deliveryType: q('[data-role="delivery-type"]'),
    deliverySpeed: q('[data-role="delivery-speed"]'),

    banner: q('[data-role="banner"]'),
    bannerMain: q('[data-role="banner-main"]'),
    bannerSub: q('[data-role="banner-sub"]'),

    timingBadge: q('[data-role="timing-badge"]'),
    readyPill: q('[data-role="ready-pill"]'),
    readyTime: q('[data-role="ready-time"]'),
    readyFill: q('[data-role="ready-fill"]'),
    timingMeter: q('[data-role="timing-meter"]'),
    meterLabel: q('[data-role="meter-label"]'),
    meterZoneEarly: q('[data-role="meter-zone-early"]'),
    meterZoneLate: q('[data-role="meter-zone-late"]'),
    meterZoneGood: q('[data-role="meter-zone-good"]'),
    meterZoneSweet: q('[data-role="meter-zone-sweet"]'),
    meterFill: q('[data-role="meter-fill"]'),
    meterGhost: q('[data-role="meter-ghost"]'),
    meterCursor: q('[data-role="meter-cursor"]'),
    meterAxisPerfect: q('[data-role="meter-axis-perfect"]'),

    shotBtns: Array.from(rootEl.querySelectorAll('.ss-shot-btn')),
    aimNeedle: q('[data-role="aim-needle"]'),
    aimText: q('[data-role="aim-text"]'),

    matchOverBackdrop: q('[data-role="match-over-backdrop"]'),
    summaryCard: q('[data-role="summary-card"]'),
    summaryRibbon: q('[data-role="summary-ribbon"]'),
    summaryTitle: q('[data-role="summary-title"]'),
    summarySub: q('[data-role="summary-sub"]'),
    statScore: q('[data-role="stat-score"]'),
    statOvers: q('[data-role="stat-overs"]'),
    statSr: q('[data-role="stat-sr"]'),
    statBoundaries: q('[data-role="stat-boundaries"]'),
    statBest: q('[data-role="stat-best"]'),
    statExtraLabel: q('[data-role="stat-extra-label"]'),
    statExtra: q('[data-role="stat-extra"]'),
    summaryPlayBtn: q('[data-role="summary-play-btn"]'),
    summaryMenuBtn: q('[data-role="summary-menu-btn"]'),
  };

  // Wire interactive events
  el.playBtn.addEventListener('click', stopAndEmit(bus, 'ui:play'));
  el.summaryPlayBtn.addEventListener('click', stopAndEmit(bus, 'ui:play'));
  el.summaryMenuBtn.addEventListener('click', stopAndEmit(bus, 'ui:menu'));

  el.btnMute.addEventListener('click', stopAndEmit(bus, 'ui:toggleMute'));
  el.btnCamera.addEventListener('click', stopAndEmit(bus, 'ui:toggleCamera'));
  if (el.btnWagon) {
    el.btnWagon.addEventListener('click', stopAndEmit(bus, 'ui:toggleWagonWheel'));
  }
  if (el.btnLighting) {
    el.btnLighting.addEventListener('click', stopAndEmit(bus, 'ui:toggleLighting'));
  }
  el.btnRestart.addEventListener('click', stopAndEmit(bus, 'ui:restart'));
  el.btnMenu.addEventListener('click', stopAndEmit(bus, 'ui:menu'));

  el.modeBtns.forEach((btn) => {
    btn.addEventListener('click', stopAndEmit(bus, 'ui:mode', btn.dataset.mode));
  });

  el.diffBtns.forEach((btn) => {
    btn.addEventListener('click', stopAndEmit(bus, 'ui:difficulty', btn.dataset.diff));
  });
  if (el.diffChip) {
    el.diffChip.addEventListener('click', stopAndEmit(bus, 'ui:cycleDifficulty'));
  }

  el.shotBtns.forEach((btn) => {
    btn.addEventListener('click', stopAndEmit(bus, 'ui:shotType', btn.dataset.shot));
  });

  // Prevent pointerdown on buttons/cards from bubbling to canvas swing listeners
  rootEl.addEventListener('pointerdown', (ev) => {
    if (ev.target.closest('.ss-btn, .ss-summary-card, .ss-pill-group, .ss-controls-bar')) {
      ev.stopPropagation();
    }
  });

  // Dirty-check caches for zero-thrash 60fps render()
  let lastScoreKey = '';
  let lastOversKey = '';
  let lastCrrKey = '';
  let lastTargetKey = '';
  let lastOverHistoryKey = '';
  let lastMuted = null;
  let lastCameraMode = null;
  let lastDeliveryKey = '';
  let lastShotType = null;
  let lastAimKey = '';
  let lastMeterActive = null;
  let lastMeterLabel = '';
  let lastZonesKey = '';
  let lastGhostKey = '';
  let lastReadyVisible = null;
  let lastReadyTimeText = '';
  let bannerTimer = null;
  let timingTimer = null;
  let matchOverVisible = false;

  function hideMatchOver() {
    matchOverVisible = false;
    el.matchOverBackdrop.classList.add('is-hidden');
  }

  function showMatchOver(state = {}) {
    const score = state.score ?? 0;
    const wickets = state.wickets ?? 0;
    const balls = state.ballsBowled ?? 0;
    const totalBalls = state.totalBalls ?? 0;
    const target = state.target ?? 0;
    const mode = state.mode ?? 'two';
    const stats = state.stats || {};
    const fours = stats.fours ?? 0;
    const sixes = stats.sixes ?? 0;
    const bestDist = Math.round(stats.bestShotDist ?? 0);
    const bestSpeed = Math.round(stats.bestShotSpeed ?? 0);

    const strikeRate = balls > 0 ? ((score / balls) * 100).toFixed(1) : '0.0';
    const runRate = balls > 0 ? ((score / balls) * 6).toFixed(2) : '0.00';

    el.summaryCard.classList.remove('is-win', 'is-loss', 'is-free');

    if (mode === 'free') {
      el.summaryCard.classList.add('is-free');
      el.summaryRibbon.textContent = 'FREE HIT SESSION';
      el.summaryTitle.textContent = `${score} RUNS!`;
      el.summarySub.textContent = balls > 0
        ? `Smoked across ${formatOvers(balls)} overs`
        : 'Ready for another net session';
      el.statExtraLabel.textContent = 'Best Streak';
      el.statExtra.textContent = String(stats.bestStreak ?? stats.streak ?? 0);
    } else if (state.won === true || (target > 0 && score >= target)) {
      el.summaryCard.classList.add('is-win');
      const wktsLeft = Number.isFinite(state.maxWickets) ? Math.max(0, state.maxWickets - wickets) : Math.max(0, 5 - wickets);
      const ballsLeft = Number.isFinite(totalBalls) ? Math.max(0, totalBalls - balls) : 0;
      el.summaryRibbon.textContent = 'MATCH WON';
      el.summaryTitle.textContent = 'VICTORY!';
      el.summarySub.textContent = `Chased ${target} with ${wktsLeft} wkt${wktsLeft === 1 ? '' : 's'} & ${ballsLeft} ball${ballsLeft === 1 ? '' : 's'} left`;
      el.statExtraLabel.textContent = 'Run Rate';
      el.statExtra.textContent = runRate;
    } else {
      el.summaryCard.classList.add('is-loss');
      const shortBy = target > 0 ? Math.max(1, target - score) : 0;
      el.summaryRibbon.textContent = 'MATCH OVER';
      el.summaryTitle.textContent = shortBy > 0 ? 'SO CLOSE!' : 'INNINGS OVER';
      el.summarySub.textContent = shortBy > 0
        ? `Fell short of ${target} by ${shortBy} run${shortBy === 1 ? '' : 's'}`
        : `Finished on ${score}/${wickets}`;
      el.statExtraLabel.textContent = 'Target';
      el.statExtra.textContent = target > 0 ? String(target) : runRate;
    }

    el.statScore.textContent = `${score}/${wickets}`;
    el.statOvers.textContent = totalBalls > 0 && mode !== 'free'
      ? `${formatOvers(balls)} / ${formatTotalOvers(totalBalls)}`
      : formatOvers(balls);
    el.statSr.textContent = strikeRate;
    el.statBoundaries.textContent = `${fours} / ${sixes}`;
    el.statBest.textContent = bestDist > 0
      ? `${bestDist}m`
      : (bestSpeed > 0 ? `${bestSpeed} kph` : '—');

    matchOverVisible = true;
    el.matchOverBackdrop.classList.remove('is-hidden');
  }

  function showBanner(text, variant = 'info', subtext = '') {
    const cleanVariant = normalizeBannerVariant(variant);
    if (bannerTimer) {
      clearTimeout(bannerTimer);
      bannerTimer = null;
    }
    el.bannerMain.textContent = String(text ?? '');
    el.bannerSub.textContent = subtext ? String(subtext) : '';
    el.banner.className = `ss-banner variant-${cleanVariant}`;
    // Force reflow so rapid consecutive banners replay their pop animation
    void el.banner.offsetWidth;
    el.banner.classList.add('is-visible');
    bannerTimer = setTimeout(() => {
      el.banner.classList.remove('is-visible');
      bannerTimer = null;
    }, 2050);
  }

  function showTiming(label, quality, offsetMs) {
    const qCls = normalizeQuality(quality);
    if (timingTimer) {
      clearTimeout(timingTimer);
      timingTimer = null;
    }

    const baseText = String(label ?? quality ?? '').toUpperCase();
    const hasOffset = typeof offsetMs === 'number' && Number.isFinite(offsetMs);
    el.timingBadge.textContent = '';

    const mainSpan = document.createElement('span');
    mainSpan.textContent = baseText;
    el.timingBadge.appendChild(mainSpan);

    if (hasOffset && !baseText.includes('MS')) {
      const rounded = Math.round(offsetMs);
      const show = qCls === 'early' || qCls === 'late' || Math.abs(rounded) >= 1;
      if (show) {
        const sign = rounded > 0 ? '+' : '';
        const msSpan = document.createElement('span');
        msSpan.className = 'ss-timing-ms ss-tabular';
        msSpan.textContent = `${sign}${rounded}ms`;
        el.timingBadge.appendChild(msSpan);
      }
    }

    el.timingBadge.className = `ss-timing-badge q-${qCls}`;
    void el.timingBadge.offsetWidth;
    el.timingBadge.classList.add('is-visible');
    timingTimer = setTimeout(() => {
      el.timingBadge.classList.remove('is-visible');
      timingTimer = null;
    }, 1350);
  }

  function applyMeterZones(sweetSpot, sweetHalf, goodHalf) {
    const s = Math.max(0.18, Math.min(0.92, sweetSpot));
    const sw = Math.max(0.02, Math.min(0.14, sweetHalf));
    const gw = Math.max(sw + 0.03, Math.min(0.24, goodHalf));

    const sweetStart = Math.max(0, s - sw);
    const sweetEnd = Math.min(1, s + sw);
    const goodStart = Math.max(0, s - gw);
    const goodEnd = Math.min(1, s + gw);

    const key = `${s.toFixed(3)}|${sw.toFixed(3)}|${gw.toFixed(3)}`;
    if (key === lastZonesKey) return;
    lastZonesKey = key;

    el.meterZoneEarly.style.width = `${(goodStart * 100).toFixed(2)}%`;
    el.meterZoneLate.style.left = `${(goodEnd * 100).toFixed(2)}%`;
    el.meterZoneLate.style.width = `${((1 - goodEnd) * 100).toFixed(2)}%`;

    el.meterZoneGood.style.left = `${(goodStart * 100).toFixed(2)}%`;
    el.meterZoneGood.style.width = `${((goodEnd - goodStart) * 100).toFixed(2)}%`;

    el.meterZoneSweet.style.left = `${(sweetStart * 100).toFixed(2)}%`;
    el.meterZoneSweet.style.width = `${((sweetEnd - sweetStart) * 100).toFixed(2)}%`;

    el.meterAxisPerfect.style.left = `${(s * 100).toFixed(2)}%`;
  }

  function updateTimingMeter(progress, active, deliveryLabel, options = {}) {
    const clamped = Math.max(0, Math.min(1, Number(progress) || 0));
    const isActive = Boolean(active);
    const opts = options && typeof options === 'object' ? options : {};

    if (isActive !== lastMeterActive) {
      lastMeterActive = isActive;
      el.timingMeter.classList.toggle('is-active', isActive);
    }

    const nextLabel = deliveryLabel ? String(deliveryLabel) : 'TIMING';
    if (nextLabel !== lastMeterLabel) {
      lastMeterLabel = nextLabel;
      el.meterLabel.textContent = nextLabel;
    }

    const sweetSpot = typeof opts.sweetSpot === 'number' && Number.isFinite(opts.sweetSpot)
      ? opts.sweetSpot
      : 0.78;
    const sweetHalf = typeof opts.sweetHalfWidth === 'number' && Number.isFinite(opts.sweetHalfWidth)
      ? opts.sweetHalfWidth
      : 0.055;
    const goodHalf = typeof opts.goodHalfWidth === 'number' && Number.isFinite(opts.goodHalfWidth)
      ? opts.goodHalfWidth
      : 0.145;
    applyMeterZones(sweetSpot, sweetHalf, goodHalf);

    const hasGhost = typeof opts.lastSwingProgress === 'number' && Number.isFinite(opts.lastSwingProgress);
    const gPos = hasGhost ? Math.max(0, Math.min(1, opts.lastSwingProgress)) : 0;
    const gQual = hasGhost && opts.lastSwingQuality ? normalizeQuality(opts.lastSwingQuality) : 'miss';
    const ghostKey = `${hasGhost}|${gPos.toFixed(3)}|${gQual}`;
    if (ghostKey !== lastGhostKey) {
      lastGhostKey = ghostKey;
      el.meterGhost.classList.toggle('is-hidden', !hasGhost);
      if (hasGhost) {
        el.meterGhost.className = `ss-meter-ghost g-${gQual}`;
        el.meterGhost.style.left = `${(gPos * 100).toFixed(2)}%`;
      }
    }

    el.meterFill.style.transform = `scaleX(${clamped.toFixed(4)})`;
    el.meterCursor.style.transform = `translateX(${(clamped * 100).toFixed(2)}%)`;
  }

  function renderOverChips(history) {
    const list = Array.isArray(history) ? history : [];
    const slotCount = Math.max(6, list.length);
    const sig = `${slotCount}:${list.map((e) => (typeof e === 'object' ? `${e?.symbol ?? e?.outcome ?? e?.runs}` : String(e))).join(',')}`;
    if (sig === lastOverHistoryKey) return;
    lastOverHistoryKey = sig;

    const frag = document.createDocumentFragment();
    const lbl = document.createElement('span');
    lbl.className = 'ss-over-label';
    lbl.textContent = 'OVER';
    frag.appendChild(lbl);

    for (let i = 0; i < slotCount; i++) {
      const chip = document.createElement('span');
      const { text, cls } = i < list.length ? classifyBallEntry(list[i]) : { text: '', cls: 'is-empty' };
      chip.className = `ss-ball-chip ss-tabular ${cls}`;
      chip.textContent = text;
      frag.appendChild(chip);
    }

    el.overRow.textContent = '';
    el.overRow.appendChild(frag);
  }

  function render(state = {}, extra = {}) {
    const phase = state.phase || STATES.TITLE;
    const isTitle = phase === STATES.TITLE;

    el.titleOverlay.classList.toggle('is-hidden', !isTitle);
    el.gameHud.classList.toggle('is-hidden', isTitle);

    if (phase !== STATES.MATCH_OVER && matchOverVisible) {
      hideMatchOver();
    }

    // Mode & Difficulty pill active states
    const mode = state.mode || 'two';
    const difficulty = state.difficulty || 'chill';
    el.modeBtns.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.mode === mode);
    });
    el.diffBtns.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.diff === difficulty);
    });
    const diffCfg = config?.DIFFICULTY?.[difficulty];
    if (el.diffTagline && diffCfg) {
      el.diffTagline.textContent = diffCfg.tagline || diffCfg.label || difficulty;
      el.diffTagline.style.borderColor = `${diffCfg.color || '#38bdf8'}66`;
    }
    if (el.diffChip && diffCfg) {
      el.diffChip.textContent = (diffCfg.label || difficulty).toUpperCase();
      el.diffChip.style.setProperty('--diff-dot', diffCfg.color || '#38bdf8');
      el.diffChip.style.borderColor = `${diffCfg.color || '#38bdf8'}66`;
    }

    if (isTitle) return;

    // Scorebug updates
    const score = state.score ?? 0;
    const wickets = state.wickets ?? 0;
    const scoreKey = `${score}/${wickets}`;
    if (scoreKey !== lastScoreKey) {
      lastScoreKey = scoreKey;
      el.score.innerHTML = `${score}<span class="ss-score-slash">/</span>${wickets}`;
    }

    const balls = state.ballsBowled ?? 0;
    const totalBalls = state.totalBalls ?? 0;
    const oversText = totalBalls > 0 && mode !== 'free'
      ? `${formatOvers(balls)} / ${formatTotalOvers(totalBalls)}`
      : formatOvers(balls);
    if (oversText !== lastOversKey) {
      lastOversKey = oversText;
      el.overs.textContent = oversText;
    }

    const crrText = balls > 0 ? ((score / balls) * 6).toFixed(2) : '0.00';
    if (crrText !== lastCrrKey) {
      lastCrrKey = crrText;
      el.crr.textContent = crrText;
    }

    const target = state.target ?? 0;
    let targetText = '';
    let targetCls = 'ss-target-pill ss-tabular';
    if (mode === 'free' || target <= 0) {
      const streak = state.stats?.streak ?? 0;
      targetText = streak > 1 ? `FREE HIT · STREAK ${streak}` : 'FREE HIT MODE';
      targetCls += ' is-free';
    } else if (score >= target) {
      targetText = 'TARGET CHASED!';
      targetCls += ' is-won';
    } else {
      const needRuns = Math.max(0, target - score);
      const ballsLeft = Math.max(0, totalBalls - balls);
      targetText = `NEED ${needRuns} OFF ${ballsLeft}`;
    }
    const targetKey = `${targetCls}|${targetText}`;
    if (targetKey !== lastTargetKey) {
      lastTargetKey = targetKey;
      el.targetPill.className = targetCls;
      el.targetPill.textContent = targetText;
    }

    renderOverChips(state.currentOverHistory);

    // Top-right mute & camera icon states
    const muted = Boolean(state.muted);
    if (muted !== lastMuted) {
      lastMuted = muted;
      el.btnMute.innerHTML = muted ? SVG.soundOff : SVG.soundOn;
      el.btnMute.classList.toggle('is-muted', muted);
    }

    const cameraMode = state.cameraMode || 'broadcast';
    if (cameraMode !== lastCameraMode) {
      lastCameraMode = cameraMode;
      el.btnCamera.classList.toggle('is-active', cameraMode === 'close');
      el.btnCamera.title = cameraMode === 'close' ? 'Camera: Close [C]' : 'Camera: Broadcast [C]';
    }

    // Incoming Delivery Pill
    const delivery = extra?.delivery || state.lastDelivery;
    const showDelivery = Boolean(
      delivery &&
      (phase === STATES.READY || phase === STATES.RUNUP || phase === STATES.BALL_FLIGHT || phase === STATES.BALL_HIT)
    );
    const dType = String(delivery?.type || delivery?.label || '').toUpperCase();
    const dSpeed = Math.round(delivery?.speedKph ?? 0);
    const dColor = delivery?.color || DELIVERY_COLORS[dType] || '#ffc83d';
    const dKey = `${showDelivery}|${dType}|${dSpeed}|${dColor}`;
    if (dKey !== lastDeliveryKey) {
      lastDeliveryKey = dKey;
      el.deliveryPill.classList.toggle('is-idle', !showDelivery);
      if (delivery) {
        el.deliveryPill.style.setProperty('--delivery-color', dColor);
        el.deliveryType.textContent = String(delivery.label || dType || 'DELIVERY').toUpperCase();
        el.deliverySpeed.textContent = dSpeed > 0 ? `${dSpeed} KPH` : 'LIVE';
      }
    }

    // Shot type highlight
    const shotType = state.shotType || 'drive';
    if (shotType !== lastShotType) {
      lastShotType = shotType;
      el.shotBtns.forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.shot === shotType);
      });
    }

    // Aim indicator needle (-maxAimAngle..+maxAimAngle rad mapped to -65..+65 deg)
    const maxAim = config?.TIMING?.maxAimAngle || 1.15;
    const aimAngle = Number(state.aimAngle) || 0;
    const deg = Math.max(-68, Math.min(68, (aimAngle / maxAim) * 65));
    const aimLabel = getAimLabel(aimAngle);
    const aimKey = `${deg.toFixed(1)}|${aimLabel}`;
    if (aimKey !== lastAimKey) {
      lastAimKey = aimKey;
      el.aimNeedle.style.transform = `rotate(${deg.toFixed(1)}deg)`;
      el.aimText.textContent = aimLabel;
    }

    // READY pre-ball setup pill (shows breathing room to aim & pick shot)
    const showReady = phase === STATES.READY;
    if (showReady !== lastReadyVisible) {
      lastReadyVisible = showReady;
      el.readyPill.classList.toggle('is-hidden', !showReady);
    }
    if (showReady) {
      const hasRem = typeof extra?.readyRemaining === 'number' && Number.isFinite(extra.readyRemaining);
      const timeText = hasRem ? `${Math.max(0, extra.readyRemaining).toFixed(1)}s` : '';
      if (timeText !== lastReadyTimeText) {
        lastReadyTimeText = timeText;
        el.readyTime.textContent = timeText;
      }
      const prog = typeof extra?.readyProgress === 'number' && Number.isFinite(extra.readyProgress)
        ? Math.max(0, Math.min(1, extra.readyProgress))
        : 0;
      el.readyFill.style.transform = `scaleX(${(1 - prog).toFixed(4)})`;
    }

    // Hide timing meter cleanly outside active delivery phases when not driven by extra
    if (phase !== STATES.RUNUP && phase !== STATES.BALL_FLIGHT && lastMeterActive) {
      updateTimingMeter(0, false, '');
    } else if (typeof extra?.timingProgress === 'number') {
      const meterLabel = delivery ? `${String(delivery.label || delivery.type || '').toUpperCase()}` : 'TIMING';
      updateTimingMeter(
        extra.timingProgress,
        phase === STATES.RUNUP || phase === STATES.BALL_FLIGHT,
        meterLabel,
        extra.timingOptions || {
          sweetSpot: extra.sweetSpot ?? extra.timingWindow?.sweetSpotProgress ?? delivery?.sweetSpotProgress,
          sweetHalfWidth: extra.sweetHalfWidth ?? extra.timingWindow?.perfectHalfProgress,
          goodHalfWidth: extra.goodHalfWidth ?? extra.timingWindow?.goodHalfProgress,
          lastSwingProgress: extra.lastSwingProgress,
          lastSwingQuality: extra.lastSwingQuality,
        },
      );
    }
  }

  return {
    render,
    showBanner,
    showTiming,
    updateTimingMeter,
    showMatchOver,
    hideMatchOver,
  };
}
