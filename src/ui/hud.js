/**
 * SUNNY SIX — Competitive Broadcast Arcade Cricket HUD
 * Pure vanilla DOM/SVG, zero frameworks, dirty-checked for 60fps performance.
 *
 * Exports: createHUD(rootEl, bus, config)
 */

import {
  getComboMultiplier,
  getRequiredRunRate,
  getWinProbability,
  computeMatchGrade,
} from '../core/state.js';
import { getRankInfo, loadLeaderboard } from '../core/storage.js';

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
      <path d="M32 6v6M32 52v6M6 32h6M52 32h6M13.6 13.6l4.2 4.2M46.2 46.2l4.2 4.2M50.4 13.6l-4.2 4.2M17.8 46.2l-4.2 4.2" stroke="#ffe17d" stroke-width="2" stroke-linecap="round" opacity="0.65"/>
      <g transform="rotate(38 30 32)">
        <rect x="27.5" y="10" width="5" height="16" rx="2" fill="#0b1830" stroke="#ffe17d" stroke-width="1.4"/>
        <rect x="28" y="11" width="4" height="5" rx="1" fill="#20c997"/>
        <path d="M23 26.5C23 25.1 24.1 24 25.5 24h9c1.4 0 2.5 1.1 2.5 2.5v22c0 2.8-2.2 5-5 5h-4c-2.8 0-5-2.2-5-5v-22z" fill="url(#batGrad)" stroke="#0b1830" stroke-width="2"/>
        <path d="M30 26v24" stroke="#fff7d1" stroke-width="1.8" stroke-linecap="round" opacity="0.75"/>
      </g>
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
  trophy: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/>
      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/>
      <path d="M6 4h12v5a6 6 0 0 1-12 0V4z" fill="currentColor" fill-opacity="0.2"/>
      <path d="M12 15v5"/>
      <path d="M8 20h8"/>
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
  more: `
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="5" cy="12" r="2.2"/>
      <circle cx="12" cy="12" r="2.2"/>
      <circle cx="19" cy="12" r="2.2"/>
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

const BOARD_MODES = [
  { id: 'super', label: 'Super Over' },
  { id: 'two', label: '2 Overs' },
  { id: 'five', label: '5 Overs' },
  { id: 'survival', label: 'Survival' },
  { id: 'free', label: 'Free Hit' },
];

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

function formatNumber(n) {
  return Math.max(0, Math.round(Number(n) || 0)).toLocaleString('en-US');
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
  if (a > 0.24) return 'OFF';
  if (a < -0.24) return 'LEG';
  return 'MID';
}

function getZoneSectorLabel(angle) {
  const a = Number(angle) || 0;
  if (a > 0.52) return 'DEEP COVER';
  if (a > 0.20) return 'LONG OFF';
  if (a < -0.52) return 'MID-WICKET';
  if (a < -0.20) return 'LONG ON';
  return 'STRAIGHT';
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
  if (['six', 'four', 'wicket', 'run', 'dot', 'info', 'blaze', 'bullseye'].includes(v)) return v;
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
    <!-- 0. Screen-Edge Dopamine Flash & Blaze Aura -->
    <div class="ss-screen-fx" data-role="screen-fx" aria-hidden="true"></div>
    <div class="ss-blaze-aura" data-role="blaze-aura" aria-hidden="true"></div>

    <!-- 1. Frameless Title Overlay -->
    <section class="ss-title-overlay" data-role="title-overlay" aria-label="Title screen">
      <div class="ss-title-header-bar">
        <div class="ss-rank-pill ss-glass" data-role="title-rank-pill" title="Competitive Career Rank">
          <span class="ss-rank-icon" data-role="title-rank-icon">★</span>
          <div class="ss-rank-meta">
            <div class="ss-rank-top">
              <span class="ss-rank-name" data-role="title-rank-name">STREET ROOKIE</span>
              <span class="ss-rank-trophies ss-tabular" data-role="title-rank-trophies">0 🏆</span>
            </div>
            <div class="ss-rank-track">
              <div class="ss-rank-fill" data-role="title-rank-fill"></div>
            </div>
          </div>
        </div>

        <button type="button" class="ss-btn ss-board-trigger ss-glass" data-role="title-board-btn" aria-label="Open Leaderboard">
          ${SVG.trophy}
          <span>RIVALS</span>
        </button>
      </div>

      <div class="ss-title-top">
        <div class="ss-emblem">
          ${SVG.emblem}
          <div class="ss-emblem-text">
            <span class="ss-emblem-kicker">Championship Stadium Edition</span>
            <h1 class="ss-emblem-title">SUNNY SIX</h1>
          </div>
        </div>
        <div class="ss-title-subrow">
          <p class="ss-tagline">Blaze Mode · 2X Target Zones · Live Rivals</p>
        </div>
      </div>

      <div class="ss-title-actions">
        <div class="ss-selectors-row">
          <div class="ss-pill-group" role="group" aria-label="Match mode">
            <button type="button" class="ss-btn ss-pill is-mode" data-mode="super">Super Over</button>
            <button type="button" class="ss-btn ss-pill is-mode" data-mode="two">2 Overs</button>
            <button type="button" class="ss-btn ss-pill is-mode" data-mode="five">5 Overs</button>
            <button type="button" class="ss-btn ss-pill is-mode" data-mode="survival">Survival</button>
            <button type="button" class="ss-btn ss-pill is-mode" data-mode="free">Free Hit</button>
          </div>
          <div class="ss-pill-group" role="group" aria-label="Difficulty">
            <button type="button" class="ss-btn ss-pill is-diff" data-diff="rookie">Rookie</button>
            <button type="button" class="ss-btn ss-pill is-diff" data-diff="chill">Chill</button>
            <button type="button" class="ss-btn ss-pill is-diff" data-diff="pro">Pro</button>
            <button type="button" class="ss-btn ss-pill is-diff" data-diff="legend">Legend</button>
          </div>
        </div>

        <div class="ss-diff-tagline" data-role="diff-tagline">Smooth pace · Balanced swing · 1.0x PTS</div>

        <button type="button" class="ss-btn ss-play-btn" data-role="play-btn">
          ${SVG.play}
          <span>PLAY MATCH</span>
        </button>

        <div class="ss-hint-strip ss-hint-desktop" aria-label="Controls">
          <span><kbd>A</kbd>/<kbd>D</kbd> Aim</span>
          <span class="ss-hint-dot">·</span>
          <span><kbd>SPACE</kbd> Drive</span>
          <span class="ss-hint-dot">·</span>
          <span><kbd>W</kbd> Loft SIX</span>
          <span class="ss-hint-dot">·</span>
          <span><kbd>S</kbd> Defend</span>
          <span class="ss-hint-dot">·</span>
          <span>Gold Arc = 2X PTS</span>
        </div>
        <div class="ss-hint-strip ss-hint-mobile" aria-label="Touch Controls">
          <span>Slide to Aim</span>
          <span class="ss-hint-dot">·</span>
          <span>Pick Shot</span>
          <span class="ss-hint-dot">·</span>
          <span>Tap SWING</span>
          <span class="ss-hint-dot">·</span>
          <span>Gold Arc = 2X</span>
        </div>
      </div>
    </section>

    <!-- 2. In-Game Broadcast HUD -->
    <section class="ss-game-hud is-hidden" data-role="game-hud" aria-label="Match HUD">
      <div class="ss-top-bar">
        <!-- Left Broadcast Stack: Scorebug + Momentum / Hype Dock -->
        <div class="ss-left-stack">
          <div class="ss-scorebug ss-glass" data-role="scorebug">
            <div class="ss-score-main-row">
              <div class="ss-score-left">
                <div class="ss-score-value ss-tabular" data-role="score">0<span class="ss-score-slash">/</span>0</div>
                <div class="ss-arcade-pts ss-tabular" data-role="arcade-pts">0 PTS</div>
              </div>
              <div class="ss-score-meta">
                <div class="ss-meta-line ss-tabular">
                  <span class="ss-meta-label">OV</span>
                  <span data-role="overs">0.0 / 2</span>
                </div>
                <div class="ss-meta-rates ss-tabular">
                  <span class="ss-meta-crr">CRR <b data-role="crr">0.00</b></span>
                  <span class="ss-meta-rrr is-hidden" data-role="rrr-wrap">RRR <b data-role="rrr">0.00</b></span>
                </div>
              </div>
            </div>

            <div class="ss-target-row">
              <div class="ss-target-pill ss-tabular" data-role="target-pill">NEED 30 OFF 12</div>
              <button type="button" class="ss-diff-chip" data-role="diff-chip" title="Cycle Difficulty [K]" aria-label="Cycle Difficulty">CHILL</button>
            </div>

            <!-- Live Win Probability / Rival Pace Bar -->
            <div class="ss-prob-row" data-role="prob-row">
              <div class="ss-prob-head">
                <span class="ss-prob-label" data-role="prob-label">WIN PROB</span>
                <span class="ss-prob-val ss-tabular" data-role="prob-val">54%</span>
              </div>
              <div class="ss-prob-track">
                <div class="ss-prob-fill" data-role="prob-fill"></div>
              </div>
            </div>

            <div class="ss-over-row" data-role="over-row" aria-label="Current over"></div>
          </div>

          <!-- Momentum: Combo Multiplier, Blaze Hype Meter, & 2X Bonus Zone Radar -->
          <div class="ss-momentum-dock ss-glass" data-role="momentum-dock">
            <div class="ss-hype-head">
              <div class="ss-hype-title-wrap">
                <span class="ss-hype-flame" aria-hidden="true">🔥</span>
                <span class="ss-hype-label" data-role="hype-label">BLAZE METER</span>
              </div>
              <span class="ss-combo-pill ss-tabular" data-role="combo-pill">x1</span>
            </div>
            <div class="ss-hype-track">
              <div class="ss-hype-fill" data-role="hype-fill"></div>
            </div>
            <div class="ss-zone-row" data-role="zone-row">
              <span class="ss-zone-dot"></span>
              <span class="ss-zone-text" data-role="zone-text">2X ZONE · LONG OFF</span>
            </div>
          </div>
        </div>

        <!-- Top-Right Icon Controls (desktop full row, mobile Mute + More popover) -->
        <div class="ss-top-actions-wrap">
          <div class="ss-top-actions" data-role="top-actions">
            <button type="button" class="ss-btn ss-icon-btn is-primary-mobile" data-role="btn-mute" title="Toggle Sound [M]" aria-label="Toggle Sound">
              ${SVG.soundOn}
            </button>
            <button type="button" class="ss-btn ss-icon-btn ss-more-btn" data-role="btn-more" title="More Options" aria-label="More Options" aria-expanded="false">
              ${SVG.more}
            </button>
            <div class="ss-actions-drawer" data-role="actions-drawer">
              <button type="button" class="ss-btn ss-icon-btn" data-role="btn-camera" title="Toggle Camera [C]" aria-label="Toggle Camera">
                ${SVG.camera}
                <span class="ss-drawer-lbl">Camera</span>
              </button>
              <button type="button" class="ss-btn ss-icon-btn" data-role="btn-wagon" title="Wagon Wheel [H]" aria-label="Toggle Wagon Wheel">
                ${SVG.wagon}
                <span class="ss-drawer-lbl">Wagon</span>
              </button>
              <button type="button" class="ss-btn ss-icon-btn" data-role="btn-board" title="Leaderboard [B]" aria-label="Leaderboard">
                ${SVG.trophy}
                <span class="ss-drawer-lbl">Rivals</span>
              </button>
              <button type="button" class="ss-btn ss-icon-btn" data-role="btn-lighting" title="Time of Day [L]" aria-label="Cycle Time of Day">
                ${SVG.lighting}
                <span class="ss-drawer-lbl">Sky</span>
              </button>
              <button type="button" class="ss-btn ss-icon-btn" data-role="btn-restart" title="Restart [R]" aria-label="Restart Match">
                ${SVG.restart}
                <span class="ss-drawer-lbl">Restart</span>
              </button>
              <button type="button" class="ss-btn ss-icon-btn" data-role="btn-menu" title="Main Menu" aria-label="Main Menu">
                ${SVG.menu}
                <span class="ss-drawer-lbl">Menu</span>
              </button>
            </div>
          </div>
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

      <!-- Celebratory Arcade Banner + Commentary -->
      <div class="ss-banner-layer" aria-live="polite">
        <div class="ss-banner variant-info" data-role="banner">
          <div class="ss-banner-main" data-role="banner-main"></div>
          <div class="ss-banner-sub" data-role="banner-sub"></div>
        </div>
        <div class="ss-commentary-pill" data-role="commentary"></div>
      </div>

      <!-- Floating Dopamine Score Popups -->
      <div class="ss-popup-layer" data-role="popup-layer" aria-hidden="true"></div>

      <!-- Bottom-Center Dock -->
      <div class="ss-bottom-dock">
        <div class="ss-timing-pop" aria-live="polite">
          <div class="ss-timing-badge" data-role="timing-badge"></div>
        </div>

        <div class="ss-meter-slot">
          <div class="ss-ready-pill is-hidden" data-role="ready-pill" aria-live="polite">
            <div class="ss-ready-row">
              <span class="ss-ready-dot"></span>
              <span class="ss-ready-label" data-role="ready-label">AIM FOR GOLD ZONE &amp; PICK SHOT</span>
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

        <!-- Mobile Touch Pad: Tactile Aim Slider (with 2X Gold Target) + Dedicated Thumb SWING CTA -->
        <div class="ss-touch-pad" data-role="touch-pad">
          <div class="ss-aim-slider-box ss-glass" data-role="aim-slider-box" aria-label="Slide to aim shot">
            <span class="ss-slider-edge">LEG</span>
            <div class="ss-aim-slider-track" data-role="aim-slider-track">
              <div class="ss-aim-slider-zone" data-role="aim-slider-zone"></div>
              <div class="ss-aim-slider-thumb" data-role="aim-slider-thumb"></div>
            </div>
            <span class="ss-slider-edge">OFF</span>
          </div>
          <button type="button" class="ss-btn ss-swing-btn shot-drive" data-role="mobile-swing-btn" aria-label="Swing Bat">
            <span class="ss-swing-main" data-role="mobile-swing-label">DRIVE</span>
            <span class="ss-swing-sub" data-role="mobile-swing-sub">TAP TO HIT</span>
          </button>
        </div>
      </div>
    </section>

    <!-- 3. Match Over Summary Card -->
    <div class="ss-modal-backdrop is-hidden" data-role="match-over-backdrop" role="dialog" aria-modal="true" aria-label="Match Summary">
      <div class="ss-summary-card" data-role="summary-card">
        <div class="ss-summary-top-row">
          <div class="ss-summary-ribbon" data-role="summary-ribbon">INNINGS COMPLETE</div>
          <div class="ss-grade-stamp" data-role="grade-stamp">S</div>
        </div>

        <h2 class="ss-summary-title" data-role="summary-title">VICTORY!</h2>
        <p class="ss-summary-sub" data-role="summary-sub"></p>

        <div class="ss-summary-rewards" data-role="summary-rewards">
          <div class="ss-reward-chip is-pts ss-tabular" data-role="reward-pts">0 PTS</div>
          <div class="ss-reward-chip is-trophy ss-tabular" data-role="reward-trophy">+0 🏆</div>
          <div class="ss-reward-chip is-record is-hidden" data-role="reward-record">NEW RECORD!</div>
        </div>

        <div class="ss-summary-rank-bar" data-role="summary-rank-bar">
          <div class="ss-rank-bar-head">
            <span data-role="summary-rank-name">STREET ROOKIE</span>
            <span class="ss-tabular" data-role="summary-rank-next">0 / 250 🏆</span>
          </div>
          <div class="ss-rank-track is-lg">
            <div class="ss-rank-fill" data-role="summary-rank-fill"></div>
          </div>
        </div>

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
            <span class="ss-stat-label" data-role="stat-extra-label">2X Zones</span>
            <span class="ss-stat-val ss-tabular" data-role="stat-extra">0</span>
          </div>
        </div>

        <div class="ss-summary-actions">
          <button type="button" class="ss-btn ss-action-btn is-primary" data-role="summary-play-btn">Play Again</button>
          <button type="button" class="ss-btn ss-action-btn is-board" data-role="summary-board-btn">Rivals</button>
          <button type="button" class="ss-btn ss-action-btn is-secondary" data-role="summary-menu-btn">Menu</button>
        </div>
      </div>
    </div>

    <!-- 4. Competitive Rival Leaderboard Modal -->
    <div class="ss-modal-backdrop is-hidden" data-role="board-backdrop" role="dialog" aria-modal="true" aria-label="Rival Leaderboard">
      <div class="ss-board-card">
        <div class="ss-board-head">
          <div>
            <div class="ss-board-kicker">COMPETITIVE RANKINGS</div>
            <h2 class="ss-board-title">STADIUM RIVALS</h2>
          </div>
          <button type="button" class="ss-btn ss-board-close" data-role="board-close" aria-label="Close Leaderboard">×</button>
        </div>

        <div class="ss-board-tabs" data-role="board-tabs" role="tablist">
          ${BOARD_MODES.map((m) => `<button type="button" class="ss-btn ss-board-tab" data-board-mode="${m.id}" role="tab">${m.label}</button>`).join('')}
        </div>

        <div class="ss-board-list" data-role="board-list"></div>

        <div class="ss-board-foot" data-role="board-foot">
          Beat rivals by chaining combos, hitting 2X Bonus Zones, and playing Pro/Legend!
        </div>
      </div>
    </div>
  `;

  // Query cached refs
  const q = (sel) => rootEl.querySelector(sel);
  const el = {
    screenFx: q('[data-role="screen-fx"]'),
    blazeAura: q('[data-role="blaze-aura"]'),

    titleOverlay: q('[data-role="title-overlay"]'),
    titleRankIcon: q('[data-role="title-rank-icon"]'),
    titleRankName: q('[data-role="title-rank-name"]'),
    titleRankTrophies: q('[data-role="title-rank-trophies"]'),
    titleRankFill: q('[data-role="title-rank-fill"]'),
    titleBoardBtn: q('[data-role="title-board-btn"]'),

    gameHud: q('[data-role="game-hud"]'),
    playBtn: q('[data-role="play-btn"]'),
    modeBtns: Array.from(rootEl.querySelectorAll('.ss-pill.is-mode')),
    diffBtns: Array.from(rootEl.querySelectorAll('.ss-pill.is-diff')),
    diffTagline: q('[data-role="diff-tagline"]'),
    diffChip: q('[data-role="diff-chip"]'),

    scorebug: q('[data-role="scorebug"]'),
    score: q('[data-role="score"]'),
    arcadePts: q('[data-role="arcade-pts"]'),
    overs: q('[data-role="overs"]'),
    crr: q('[data-role="crr"]'),
    rrrWrap: q('[data-role="rrr-wrap"]'),
    rrr: q('[data-role="rrr"]'),
    targetPill: q('[data-role="target-pill"]'),
    probRow: q('[data-role="prob-row"]'),
    probLabel: q('[data-role="prob-label"]'),
    probVal: q('[data-role="prob-val"]'),
    probFill: q('[data-role="prob-fill"]'),
    overRow: q('[data-role="over-row"]'),

    momentumDock: q('[data-role="momentum-dock"]'),
    hypeLabel: q('[data-role="hype-label"]'),
    comboPill: q('[data-role="combo-pill"]'),
    hypeFill: q('[data-role="hype-fill"]'),
    zoneRow: q('[data-role="zone-row"]'),
    zoneText: q('[data-role="zone-text"]'),

    btnMute: q('[data-role="btn-mute"]'),
    btnMore: q('[data-role="btn-more"]'),
    actionsDrawer: q('[data-role="actions-drawer"]'),
    btnCamera: q('[data-role="btn-camera"]'),
    btnWagon: q('[data-role="btn-wagon"]'),
    btnBoard: q('[data-role="btn-board"]'),
    btnLighting: q('[data-role="btn-lighting"]'),
    btnRestart: q('[data-role="btn-restart"]'),
    btnMenu: q('[data-role="btn-menu"]'),

    deliveryPill: q('[data-role="delivery-pill"]'),
    deliveryType: q('[data-role="delivery-type"]'),
    deliverySpeed: q('[data-role="delivery-speed"]'),

    banner: q('[data-role="banner"]'),
    bannerMain: q('[data-role="banner-main"]'),
    bannerSub: q('[data-role="banner-sub"]'),
    commentary: q('[data-role="commentary"]'),
    popupLayer: q('[data-role="popup-layer"]'),

    timingBadge: q('[data-role="timing-badge"]'),
    readyPill: q('[data-role="ready-pill"]'),
    readyLabel: q('[data-role="ready-label"]'),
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
    touchPad: q('[data-role="touch-pad"]'),
    aimSliderBox: q('[data-role="aim-slider-box"]'),
    aimSliderTrack: q('[data-role="aim-slider-track"]'),
    aimSliderZone: q('[data-role="aim-slider-zone"]'),
    aimSliderThumb: q('[data-role="aim-slider-thumb"]'),
    mobileSwingBtn: q('[data-role="mobile-swing-btn"]'),
    mobileSwingLabel: q('[data-role="mobile-swing-label"]'),
    mobileSwingSub: q('[data-role="mobile-swing-sub"]'),

    matchOverBackdrop: q('[data-role="match-over-backdrop"]'),
    summaryCard: q('[data-role="summary-card"]'),
    summaryRibbon: q('[data-role="summary-ribbon"]'),
    gradeStamp: q('[data-role="grade-stamp"]'),
    summaryTitle: q('[data-role="summary-title"]'),
    summarySub: q('[data-role="summary-sub"]'),
    rewardPts: q('[data-role="reward-pts"]'),
    rewardTrophy: q('[data-role="reward-trophy"]'),
    rewardRecord: q('[data-role="reward-record"]'),
    summaryRankName: q('[data-role="summary-rank-name"]'),
    summaryRankNext: q('[data-role="summary-rank-next"]'),
    summaryRankFill: q('[data-role="summary-rank-fill"]'),
    statScore: q('[data-role="stat-score"]'),
    statOvers: q('[data-role="stat-overs"]'),
    statSr: q('[data-role="stat-sr"]'),
    statBoundaries: q('[data-role="stat-boundaries"]'),
    statBest: q('[data-role="stat-best"]'),
    statExtraLabel: q('[data-role="stat-extra-label"]'),
    statExtra: q('[data-role="stat-extra"]'),
    summaryPlayBtn: q('[data-role="summary-play-btn"]'),
    summaryBoardBtn: q('[data-role="summary-board-btn"]'),
    summaryMenuBtn: q('[data-role="summary-menu-btn"]'),

    boardBackdrop: q('[data-role="board-backdrop"]'),
    boardClose: q('[data-role="board-close"]'),
    boardTabs: Array.from(rootEl.querySelectorAll('.ss-board-tab')),
    boardList: q('[data-role="board-list"]'),
  };

  function closeActionsDrawer() {
    if (!el.actionsDrawer) return;
    el.actionsDrawer.classList.remove('is-open');
    if (el.btnMore) {
      el.btnMore.classList.remove('is-active');
      el.btnMore.setAttribute('aria-expanded', 'false');
    }
  }

  function drawerAction(event, payload) {
    return (ev) => {
      ev.stopPropagation();
      closeActionsDrawer();
      bus?.emit?.(event, payload);
    };
  }

  // Wire interactive events
  el.playBtn.addEventListener('click', stopAndEmit(bus, 'ui:play'));
  el.summaryPlayBtn.addEventListener('click', stopAndEmit(bus, 'ui:play'));
  el.summaryMenuBtn.addEventListener('click', stopAndEmit(bus, 'ui:menu'));
  el.summaryBoardBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    showLeaderboard(activeBoardMode);
  });
  el.titleBoardBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    showLeaderboard(activeBoardMode);
  });
  el.btnBoard.addEventListener('click', drawerAction('ui:toggleLeaderboard'));

  el.boardClose.addEventListener('click', (ev) => {
    ev.stopPropagation();
    hideLeaderboard();
  });
  el.boardBackdrop.addEventListener('click', (ev) => {
    if (ev.target === el.boardBackdrop) hideLeaderboard();
  });
  el.boardTabs.forEach((tab) => {
    tab.addEventListener('click', (ev) => {
      ev.stopPropagation();
      renderLeaderboardMode(tab.dataset.boardMode);
    });
  });

  el.btnMute.addEventListener('click', stopAndEmit(bus, 'ui:toggleMute'));
  if (el.btnMore && el.actionsDrawer) {
    el.btnMore.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const open = el.actionsDrawer.classList.toggle('is-open');
      el.btnMore.classList.toggle('is-active', open);
      el.btnMore.setAttribute('aria-expanded', String(open));
    });
  }
  el.btnCamera.addEventListener('click', drawerAction('ui:toggleCamera'));
  if (el.btnWagon) el.btnWagon.addEventListener('click', drawerAction('ui:toggleWagonWheel'));
  if (el.btnLighting) el.btnLighting.addEventListener('click', drawerAction('ui:toggleLighting'));
  el.btnRestart.addEventListener('click', drawerAction('ui:restart'));
  el.btnMenu.addEventListener('click', drawerAction('ui:menu'));

  el.modeBtns.forEach((btn) => {
    btn.addEventListener('click', stopAndEmit(bus, 'ui:mode', btn.dataset.mode));
  });
  el.diffBtns.forEach((btn) => {
    btn.addEventListener('click', stopAndEmit(bus, 'ui:difficulty', btn.dataset.diff));
  });
  if (el.diffChip) el.diffChip.addEventListener('click', stopAndEmit(bus, 'ui:cycleDifficulty'));
  el.shotBtns.forEach((btn) => {
    btn.addEventListener('click', stopAndEmit(bus, 'ui:shotType', btn.dataset.shot));
  });

  // Mobile tactile Aim Slider (pointer drag/tap maps directly to -maxAim..+maxAim)
  if (el.aimSliderBox && el.aimSliderTrack) {
    let sliderDragging = false;
    const emitSliderAim = (clientX) => {
      const rect = el.aimSliderTrack.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;
      const norm = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const maxAim = config?.TIMING?.maxAimAngle || 1.15;
      const angle = (norm * 2 - 1) * maxAim;
      bus?.emit?.('ui:aim', angle);
    };
    el.aimSliderBox.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation();
      sliderDragging = true;
      try { el.aimSliderBox.setPointerCapture?.(ev.pointerId); } catch {}
      emitSliderAim(ev.clientX);
    });
    el.aimSliderBox.addEventListener('pointermove', (ev) => {
      if (!sliderDragging) return;
      ev.stopPropagation();
      emitSliderAim(ev.clientX);
    });
    el.aimSliderBox.addEventListener('pointerup', (ev) => {
      sliderDragging = false;
      try { el.aimSliderBox.releasePointerCapture?.(ev.pointerId); } catch {}
    });
    el.aimSliderBox.addEventListener('pointercancel', () => {
      sliderDragging = false;
    });
  }

  // Mobile dedicated thumb SWING button (fires on pointerdown for zero-latency timing!)
  if (el.mobileSwingBtn) {
    el.mobileSwingBtn.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
      bus?.emit?.('ui:swing');
    });
  }

  rootEl.addEventListener('pointerdown', (ev) => {
    if (el.actionsDrawer && el.actionsDrawer.classList.contains('is-open')) {
      if (!ev.target.closest('.ss-top-actions')) {
        closeActionsDrawer();
      }
    }
    if (ev.target.closest('.ss-btn, .ss-summary-card, .ss-board-card, .ss-pill-group, .ss-controls-bar, .ss-touch-pad, .ss-actions-drawer')) {
      ev.stopPropagation();
    }
  });

  // Dirty-check caches
  let lastScoreKey = '';
  let lastScoreNum = 0;
  let lastArcadePts = -1;
  let lastOversKey = '';
  let lastCrrKey = '';
  let lastRrrKey = '';
  let lastTargetKey = '';
  let lastProbKey = '';
  let lastSwingBtnKey = '';
  let lastSliderZoneKey = '';
  let lastOverHistoryKey = '';
  let lastHypeKey = '';
  let lastComboVal = 1;
  let lastZoneKey = '';
  let lastBlazeActive = false;
  let lastClutchActive = false;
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
  let activeBoardMode = 'two';
  let boardVisible = false;
  let bannerTimer = null;
  let timingTimer = null;
  let flashTimer = null;
  let matchOverVisible = false;

  function setCareerProfile(careerStats) {
    const info = getRankInfo(careerStats?.trophies || 0);
    el.titleRankIcon.textContent = info.current.icon;
    el.titleRankIcon.style.color = info.current.color;
    el.titleRankName.textContent = info.current.title.toUpperCase();
    el.titleRankTrophies.textContent = `${formatNumber(info.trophies)} 🏆`;
    el.titleRankFill.style.transform = `scaleX(${info.progress.toFixed(4)})`;
    el.titleRankFill.style.background = `linear-gradient(90deg, ${info.current.color}, #ffe17d)`;
  }

  function renderLeaderboardMode(mode = 'two') {
    activeBoardMode = mode || 'two';
    el.boardTabs.forEach((tab) => {
      const active = tab.dataset.boardMode === activeBoardMode;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    const list = loadLeaderboard(activeBoardMode);
    el.boardList.textContent = '';

    list.forEach((row, idx) => {
      const item = document.createElement('div');
      item.className = `ss-board-row ${row.isPlayer ? 'is-player' : ''} ${idx < 3 ? `is-top-${idx + 1}` : ''}`;
      item.innerHTML = `
        <span class="ss-board-rank ss-tabular">#${idx + 1}</span>
        <div class="ss-board-name-wrap">
          <span class="ss-board-name">${row.name}</span>
          <span class="ss-board-diff d-${row.diff}">${String(row.diff || 'chill').toUpperCase()}</span>
        </div>
        <span class="ss-board-runs ss-tabular">${row.runs} <small>R</small></span>
        <span class="ss-board-sr ss-tabular">SR ${Number(row.sr || 0).toFixed(0)}</span>
        <span class="ss-board-pts ss-tabular">${formatNumber(row.points)} <small>PTS</small></span>
      `;
      el.boardList.appendChild(item);
    });
  }

  function showLeaderboard(mode) {
    renderLeaderboardMode(mode || activeBoardMode);
    boardVisible = true;
    el.boardBackdrop.classList.remove('is-hidden');
  }

  function hideLeaderboard() {
    boardVisible = false;
    el.boardBackdrop.classList.add('is-hidden');
  }

  function toggleLeaderboard(mode) {
    if (boardVisible) hideLeaderboard();
    else showLeaderboard(mode);
  }

  function flashScreen(variant = 'six') {
    if (flashTimer) {
      clearTimeout(flashTimer);
      flashTimer = null;
    }
    el.screenFx.className = `ss-screen-fx fx-${variant}`;
    void el.screenFx.offsetWidth;
    el.screenFx.classList.add('is-active');
    flashTimer = setTimeout(() => {
      el.screenFx.classList.remove('is-active');
      flashTimer = null;
    }, 680);
  }

  function showPopup(text, variant = 'gold') {
    if (!text) return;
    const node = document.createElement('div');
    node.className = `ss-float-popup pop-${variant}`;
    node.textContent = String(text);
    // Slight horizontal jitter so stacked popups don't overlap identically
    const jitterX = Math.round((Math.random() - 0.5) * 86);
    node.style.setProperty('--pop-x', `${jitterX}px`);
    el.popupLayer.appendChild(node);
    setTimeout(() => {
      node.remove();
    }, 1350);
  }

  function hideMatchOver() {
    matchOverVisible = false;
    el.matchOverBackdrop.classList.add('is-hidden');
  }

  function showMatchOver(state = {}, meta = {}) {
    const score = state.score ?? 0;
    const arcadeScore = state.arcadeScore ?? 0;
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
    const gradeInfo = computeMatchGrade(state);
    activeBoardMode = mode;

    el.summaryCard.classList.remove('is-win', 'is-loss', 'is-free');
    el.gradeStamp.textContent = gradeInfo.grade;
    el.gradeStamp.style.color = gradeInfo.color;
    el.gradeStamp.style.borderColor = `${gradeInfo.color}99`;

    if (mode === 'free') {
      el.summaryCard.classList.add('is-free');
      el.summaryRibbon.textContent = 'FREE HIT SESSION';
      el.summaryTitle.textContent = `${score} RUNS!`;
      el.summarySub.textContent = balls > 0
        ? `${gradeInfo.label} · ${formatOvers(balls)} overs`
        : 'Ready for another net session';
    } else if (mode === 'survival') {
      el.summaryCard.classList.add(score >= 30 ? 'is-win' : 'is-free');
      el.summaryRibbon.textContent = 'SURVIVAL KNOCK';
      el.summaryTitle.textContent = `${score} RUNS!`;
      el.summarySub.textContent = `${gradeInfo.label} · Survived ${balls} ball${balls === 1 ? '' : 's'}`;
    } else if (state.won === true || (target > 0 && score >= target)) {
      el.summaryCard.classList.add('is-win');
      const wktsLeft = Number.isFinite(state.maxWickets) ? Math.max(0, state.maxWickets - wickets) : Math.max(0, 5 - wickets);
      const ballsLeft = Number.isFinite(totalBalls) ? Math.max(0, totalBalls - balls) : 0;
      el.summaryRibbon.textContent = `VICTORY · ${gradeInfo.label}`;
      el.summaryTitle.textContent = 'CHASE COMPLETE!';
      el.summarySub.textContent = `Chased ${target} with ${wktsLeft} wkt${wktsLeft === 1 ? '' : 's'} & ${ballsLeft} ball${ballsLeft === 1 ? '' : 's'} left`;
    } else {
      el.summaryCard.classList.add('is-loss');
      const shortBy = target > 0 ? Math.max(1, target - score) : 0;
      el.summaryRibbon.textContent = `MATCH OVER · ${gradeInfo.label}`;
      el.summaryTitle.textContent = shortBy <= 4 && shortBy > 0 ? 'HEARTBREAKER!' : 'INNINGS OVER';
      el.summarySub.textContent = shortBy > 0
        ? `Fell short of ${target} by ${shortBy} run${shortBy === 1 ? '' : 's'}`
        : `Finished on ${score}/${wickets}`;
    }

    el.rewardPts.textContent = `${formatNumber(arcadeScore)} PTS`;
    el.rewardTrophy.textContent = `+${formatNumber(meta.trophyGain ?? 0)} 🏆`;

    let badgeText = '';
    if (meta.boardRank === 1) badgeText = '#1 ON BOARD!';
    else if (meta.rankUp) badgeText = 'RANK UP!';
    else if (meta.isNewBestScore || meta.isNewBestArcade) badgeText = 'NEW RECORD!';
    else if (meta.boardRank && meta.boardRank <= 3) badgeText = `TOP #${meta.boardRank} FINISH!`;

    el.rewardRecord.textContent = badgeText;
    el.rewardRecord.classList.toggle('is-hidden', !badgeText);

    const career = meta.careerStats || {};
    const rankInfo = getRankInfo(career.trophies || 0);
    el.summaryRankName.textContent = `${rankInfo.current.icon} ${rankInfo.current.title.toUpperCase()}`;
    el.summaryRankNext.textContent = rankInfo.next
      ? `${formatNumber(rankInfo.trophies)} / ${formatNumber(rankInfo.next.minTrophies)} 🏆`
      : `${formatNumber(rankInfo.trophies)} 🏆 MAX RANK`;
    el.summaryRankFill.style.transform = `scaleX(${rankInfo.progress.toFixed(4)})`;
    el.summaryRankFill.style.background = `linear-gradient(90deg, ${rankInfo.current.color}, #ffe17d)`;

    el.statScore.textContent = `${score}/${wickets}`;
    el.statOvers.textContent = totalBalls > 0 && Number.isFinite(totalBalls)
      ? `${formatOvers(balls)} / ${formatTotalOvers(totalBalls)}`
      : formatOvers(balls);
    el.statSr.textContent = strikeRate;
    el.statBoundaries.textContent = `${fours} / ${sixes}`;
    el.statBest.textContent = bestDist > 0
      ? `${bestDist}m`
      : (bestSpeed > 0 ? `${bestSpeed} kph` : '—');
    el.statExtraLabel.textContent = '2X Zones';
    el.statExtra.textContent = String(stats.bullseyeHits ?? 0);

    matchOverVisible = true;
    el.matchOverBackdrop.classList.remove('is-hidden');
  }

  function showBanner(text, variant = 'info', subtext = '', commentary = '') {
    const cleanVariant = normalizeBannerVariant(variant);
    if (bannerTimer) {
      clearTimeout(bannerTimer);
      bannerTimer = null;
    }
    el.bannerMain.textContent = String(text ?? '');
    el.bannerSub.textContent = subtext ? String(subtext) : '';
    el.banner.className = `ss-banner variant-${cleanVariant}`;
    void el.banner.offsetWidth;
    el.banner.classList.add('is-visible');

    if (commentary) {
      el.commentary.textContent = String(commentary);
      el.commentary.classList.remove('is-visible');
      void el.commentary.offsetWidth;
      el.commentary.classList.add('is-visible');
    } else {
      el.commentary.classList.remove('is-visible');
      el.commentary.textContent = '';
    }

    bannerTimer = setTimeout(() => {
      el.banner.classList.remove('is-visible');
      el.commentary.classList.remove('is-visible');
      bannerTimer = null;
    }, 2150);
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
      const isNewest = i === list.length - 1;
      chip.className = `ss-ball-chip ss-tabular ${cls}${isNewest ? ' is-fresh' : ''}`;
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

    const mode = state.mode || 'two';
    const difficulty = state.difficulty || 'chill';
    activeBoardMode = mode;

    el.modeBtns.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.mode === mode);
    });
    el.diffBtns.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.diff === difficulty);
    });
    const diffCfg = config?.DIFFICULTY?.[difficulty];
    if (el.diffTagline && diffCfg) {
      const modeTarget = state.target && Number.isFinite(state.target) ? `TARGET ${state.target} · ` : mode === 'survival' ? '1 WKT · ENDLESS · ' : '';
      el.diffTagline.textContent = `${modeTarget}${diffCfg.tagline || diffCfg.label || difficulty}`;
      el.diffTagline.style.borderColor = `${diffCfg.color || '#38bdf8'}66`;
    }
    if (el.diffChip && diffCfg) {
      el.diffChip.textContent = (diffCfg.label || difficulty).toUpperCase();
      el.diffChip.style.setProperty('--diff-dot', diffCfg.color || '#38bdf8');
      el.diffChip.style.borderColor = `${diffCfg.color || '#38bdf8'}66`;
    }

    // Blaze screen aura (hidden on title)
    const isBlaze = !isTitle && (state.blazeBallsLeft || 0) > 0;
    if (isBlaze !== lastBlazeActive) {
      lastBlazeActive = isBlaze;
      el.blazeAura.classList.toggle('is-active', isBlaze);
      el.momentumDock.classList.toggle('is-blaze', isBlaze);
    }

    if (isTitle) return;

    // Scorebug updates
    const score = state.score ?? 0;
    const wickets = state.wickets ?? 0;
    const scoreKey = `${score}/${wickets}`;
    if (scoreKey !== lastScoreKey) {
      const scored = score > lastScoreNum;
      lastScoreNum = score;
      lastScoreKey = scoreKey;
      el.score.innerHTML = `${score}<span class="ss-score-slash">/</span>${wickets}`;
      if (scored) {
        el.score.classList.remove('is-bump');
        void el.score.offsetWidth;
        el.score.classList.add('is-bump');
      }
    }

    const pts = Math.round(state.arcadeScore ?? 0);
    if (pts !== lastArcadePts) {
      lastArcadePts = pts;
      el.arcadePts.textContent = `${formatNumber(pts)} PTS`;
    }

    const balls = state.ballsBowled ?? 0;
    const totalBalls = state.totalBalls ?? 0;
    const oversText = totalBalls > 0 && Number.isFinite(totalBalls)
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

    const rrrNum = getRequiredRunRate(state);
    const rrrKey = rrrNum != null ? rrrNum.toFixed(2) : '';
    if (rrrKey !== lastRrrKey) {
      lastRrrKey = rrrKey;
      el.rrrWrap.classList.toggle('is-hidden', !rrrKey);
      if (rrrKey) el.rrr.textContent = rrrKey;
    }

    const isClutch = Boolean(state.isClutch);
    if (isClutch !== lastClutchActive) {
      lastClutchActive = isClutch;
      el.scorebug.classList.toggle('is-clutch', isClutch);
    }

    const target = state.target ?? 0;
    let targetText = '';
    let targetCls = 'ss-target-pill ss-tabular';
    if (mode === 'free') {
      const streak = state.stats?.streak ?? 0;
      targetText = streak > 1 ? `FREE HIT · ${streak} STREAK` : 'FREE HIT MODE';
      targetCls += ' is-free';
    } else if (mode === 'survival') {
      targetText = isClutch ? 'SURVIVAL · ON FIRE!' : 'SURVIVAL · 1 WICKET';
      targetCls += isClutch ? ' is-clutch' : ' is-free';
    } else if (target > 0 && score >= target) {
      targetText = 'TARGET CHASED!';
      targetCls += ' is-won';
    } else {
      const needRuns = Math.max(0, target - score);
      const ballsLeft = Math.max(0, totalBalls - balls);
      targetText = isClutch
        ? `CLUTCH · NEED ${needRuns} OFF ${ballsLeft}`
        : `NEED ${needRuns} OFF ${ballsLeft}`;
      if (isClutch) targetCls += ' is-clutch';
    }
    const targetKey = `${targetCls}|${targetText}`;
    if (targetKey !== lastTargetKey) {
      lastTargetKey = targetKey;
      el.targetPill.className = targetCls;
      el.targetPill.textContent = targetText;
    }

    // Win probability (chase modes) or Next Rival Pace (Survival/Free Hit)
    const winProb = getWinProbability(state);
    if (winProb != null) {
      const pKey = `prob|${winProb}`;
      if (pKey !== lastProbKey) {
        lastProbKey = pKey;
        el.probRow.classList.remove('is-hidden');
        el.probLabel.textContent = 'WIN PROB';
        el.probVal.textContent = `${winProb}%`;
        el.probFill.style.transform = `scaleX(${(winProb / 100).toFixed(3)})`;
        el.probFill.className = `ss-prob-fill ${winProb >= 62 ? 'is-high' : winProb <= 34 ? 'is-low' : 'is-mid'}`;
      }
    } else {
      const rival = extra?.nextRival || null;
      const pKey = rival ? `rival|${rival.name}|${rival.points}|${pts}` : 'rival|top';
      if (pKey !== lastProbKey) {
        lastProbKey = pKey;
        el.probRow.classList.remove('is-hidden');
        if (rival) {
          const pct = Math.max(0.05, Math.min(1, pts / Math.max(1, rival.points)));
          el.probLabel.textContent = `NEXT: ${rival.name}`;
          el.probVal.textContent = `${formatNumber(Math.max(0, rival.points - pts))} PTS`;
          el.probFill.style.transform = `scaleX(${pct.toFixed(3)})`;
          el.probFill.className = 'ss-prob-fill is-rival';
        } else {
          el.probLabel.textContent = 'LEADERBOARD';
          el.probVal.textContent = '#1 PACE 👑';
          el.probFill.style.transform = 'scaleX(1)';
          el.probFill.className = 'ss-prob-fill is-high';
        }
      }
    }

    renderOverChips(state.currentOverHistory);

    // Hype / Blaze Meter & Combo Multiplier
    const hypeVal = isBlaze ? 100 : Math.max(0, Math.min(100, Math.round(state.hype || 0)));
    const mult = getComboMultiplier(state) * (isBlaze ? 2 : 1);
    const blazeLeft = state.blazeBallsLeft || 0;
    const hypeKey = `${hypeVal}|${mult}|${blazeLeft}`;
    if (hypeKey !== lastHypeKey) {
      lastHypeKey = hypeKey;
      el.hypeFill.style.transform = `scaleX(${(hypeVal / 100).toFixed(3)})`;
      el.hypeLabel.textContent = isBlaze
        ? `BLAZE MODE · ${blazeLeft} BALL${blazeLeft === 1 ? '' : 'S'}`
        : `BLAZE ${hypeVal}%`;
      el.comboPill.textContent = `x${mult}`;
      el.comboPill.className = `ss-combo-pill ss-tabular ${mult >= 4 ? 'is-max' : mult >= 2 ? 'is-hot' : ''}`;
      if (mult > lastComboVal) {
        el.comboPill.classList.remove('is-pop');
        void el.comboPill.offsetWidth;
        el.comboPill.classList.add('is-pop');
      }
      lastComboVal = mult;
    }

    // 2X Bonus Zone lock indicator
    const bz = state.bonusZone;
    const zoneActive = Boolean(bz && bz.active);
    const zoneAimTarget = typeof bz?.aimCenter === 'number' ? bz.aimCenter : (bz?.centerAngle || 0);
    const lockedOn = zoneActive && Math.abs((state.aimAngle || 0) - zoneAimTarget) <= (bz.halfWidth || 0.28);
    const sectorName = zoneActive ? getZoneSectorLabel(bz.centerAngle) : '';
    const zKey = `${zoneActive}|${lockedOn}|${sectorName}`;
    if (zKey !== lastZoneKey) {
      lastZoneKey = zKey;
      el.zoneRow.classList.toggle('is-hidden', !zoneActive);
      el.zoneRow.classList.toggle('is-locked', lockedOn);
      el.zoneText.textContent = lockedOn
        ? `LOCKED ON 2X · ${sectorName}!`
        : `2X ZONE · ${sectorName}`;
    }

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

    // Aim indicator needle + mobile aim slider thumb & 2X gold zone band
    const maxAim = config?.TIMING?.maxAimAngle || 1.15;
    const aimAngle = Number(state.aimAngle) || 0;
    const deg = Math.max(-68, Math.min(68, (aimAngle / maxAim) * 65));
    const aimLabel = getAimLabel(aimAngle);
    const aimNorm = Math.max(0, Math.min(1, (aimAngle / maxAim + 1) * 0.5));
    const aimKey = `${deg.toFixed(1)}|${aimLabel}`;
    if (aimKey !== lastAimKey) {
      lastAimKey = aimKey;
      el.aimNeedle.style.transform = `rotate(${deg.toFixed(1)}deg)`;
      el.aimText.textContent = aimLabel;
      if (el.aimSliderThumb) {
        el.aimSliderThumb.style.left = `${(aimNorm * 100).toFixed(1)}%`;
      }
    }

    if (el.aimSliderZone) {
      const zCenterNorm = zoneActive ? Math.max(0, Math.min(1, (zoneAimTarget / maxAim + 1) * 0.5)) : 0.5;
      const zHalfPct = zoneActive ? Math.min(28, ((bz.halfWidth || 0.28) / maxAim) * 50) : 0;
      const szKey = `${zoneActive}|${lockedOn}|${zCenterNorm.toFixed(3)}|${zHalfPct.toFixed(1)}`;
      if (szKey !== lastSliderZoneKey) {
        lastSliderZoneKey = szKey;
        el.aimSliderZone.classList.toggle('is-hidden', !zoneActive);
        el.aimSliderZone.classList.toggle('is-locked', lockedOn);
        if (zoneActive) {
          const leftPct = Math.max(0, zCenterNorm * 100 - zHalfPct);
          const rightPct = Math.min(100, zCenterNorm * 100 + zHalfPct);
          el.aimSliderZone.style.left = `${leftPct.toFixed(1)}%`;
          el.aimSliderZone.style.width = `${Math.max(8, rightPct - leftPct).toFixed(1)}%`;
        }
      }
    }

    if (el.mobileSwingBtn) {
      const liveFlight = phase === STATES.BALL_FLIGHT;
      const swingKey = `${shotType}|${liveFlight}`;
      if (swingKey !== lastSwingBtnKey) {
        lastSwingBtnKey = swingKey;
        el.mobileSwingBtn.className = `ss-btn ss-swing-btn shot-${shotType}${liveFlight ? ' is-live' : ''}`;
        const labels = { defend: 'DEFEND', drive: 'DRIVE', loft: 'LOFT SIX' };
        if (el.mobileSwingLabel) el.mobileSwingLabel.textContent = labels[shotType] || 'SWING';
        if (el.mobileSwingSub) el.mobileSwingSub.textContent = liveFlight ? 'HIT NOW!' : 'TAP TO HIT';
      }
    }

    // READY pre-ball setup pill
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

    // Timing meter sync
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
    showPopup,
    flashScreen,
    updateTimingMeter,
    showMatchOver,
    hideMatchOver,
    showLeaderboard,
    hideLeaderboard,
    toggleLeaderboard,
    setCareerProfile,
  };
}
