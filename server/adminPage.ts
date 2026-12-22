import { BOARD_THEMES, GAME_MODES } from '../shared/constants';

function safeJsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function renderAdminPage(): string {
  const modesMeta = GAME_MODES.map((m) => ({
    id: m.id,
    name: m.name,
    shortName: m.shortName,
    accentHex: m.accentHex,
  }));

  const themesMeta = Object.fromEntries(BOARD_THEMES.map((t) => [t.id, t.name]));

  const modesJson = safeJsonForScript(modesMeta);
  const themesJson = safeJsonForScript(themesMeta);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="robots" content="noindex, nofollow" />
  <meta name="theme-color" content="#120829" />
  <title>Ludo Queen — Admin Stats</title>
  <style>
    :root {
      --bg: #0c061d;
      --bg-grad-1: rgba(124, 58, 237, 0.22);
      --bg-grad-2: rgba(245, 158, 11, 0.12);
      --card: rgba(26, 15, 56, 0.88);
      --card-strong: rgba(31, 18, 66, 0.96);
      --border: rgba(196, 181, 253, 0.14);
      --border-strong: rgba(251, 191, 36, 0.34);
      --text: #f8fafc;
      --muted: #9ca3af;
      --muted-2: #cbd5e1;
      --gold: #fbbf24;
      --emerald: #34d399;
      --rose: #fb7185;
      --sky: #38bdf8;
      --purple: #c084fc;
      --radius: 14px;
    }

    * { box-sizing: border-box; }

    html, body {
      margin: 0;
      padding: 0;
      min-height: 100%;
      background:
        radial-gradient(900px 420px at 10% -10%, var(--bg-grad-1), transparent 60%),
        radial-gradient(760px 360px at 92% 0%, var(--bg-grad-2), transparent 60%),
        var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, system-ui, sans-serif;
      -webkit-font-smoothing: antialiased;
    }

    .mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }

    .hidden { display: none !important; }

    /* Auth Gate */
    .auth-shell {
      min-height: 100dvh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }

    .auth-card {
      width: 100%;
      max-width: 400px;
      background: var(--card-strong);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 28px 24px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
    }

    .brand-row {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .brand-icon {
      width: 36px;
      height: 36px;
      border-radius: 10px;
      background: linear-gradient(135deg, #f59e0b, #d97706);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #1a0f38;
      box-shadow: 0 6px 18px rgba(245, 158, 11, 0.3);
      flex-shrink: 0;
    }

    .brand-title {
      font-size: 18px;
      font-weight: 800;
      letter-spacing: -0.02em;
      margin: 0;
    }

    .brand-sub {
      font-size: 12px;
      color: var(--muted);
      margin: 2px 0 0;
    }

    .auth-desc {
      margin: 18px 0 16px;
      font-size: 13px;
      line-height: 1.5;
      color: var(--muted-2);
    }

    .input-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }

    input[type="password"], input[type="text"] {
      width: 100%;
      padding: 12px 44px 12px 14px;
      border-radius: 11px;
      border: 1px solid var(--border);
      background: rgba(12, 6, 29, 0.8);
      color: var(--text);
      font-size: 14px;
      outline: none;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }

    input:focus {
      border-color: var(--gold);
      box-shadow: 0 0 0 3px rgba(251, 191, 36, 0.15);
    }

    .toggle-pw {
      position: absolute;
      right: 8px;
      background: transparent;
      border: 0;
      color: var(--muted);
      padding: 6px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 7px;
    }

    .toggle-pw:hover { color: var(--text); background: rgba(255, 255, 255, 0.06); }

    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      border: 1px solid var(--border);
      background: rgba(255, 255, 255, 0.05);
      color: var(--text);
      font-size: 13px;
      font-weight: 600;
      padding: 8px 12px;
      border-radius: 10px;
      cursor: pointer;
      transition: background 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
      white-space: nowrap;
    }

    .btn:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.1);
      border-color: rgba(255, 255, 255, 0.24);
    }

    .btn:disabled { opacity: 0.55; cursor: not-allowed; }

    .btn-primary {
      width: 100%;
      margin-top: 12px;
      padding: 11px 16px;
      border: 0;
      background: linear-gradient(135deg, #fbbf24, #d97706);
      color: #160a2f;
      font-weight: 800;
      font-size: 14px;
    }

    .btn-primary:hover:not(:disabled) {
      background: linear-gradient(135deg, #fcd34d, #f59e0b);
    }

    .btn-danger:hover:not(:disabled) {
      border-color: rgba(251, 113, 133, 0.5);
      color: #fda4af;
      background: rgba(244, 63, 94, 0.12);
    }

    .auth-error {
      margin-top: 12px;
      padding: 10px 12px;
      border-radius: 10px;
      font-size: 12.5px;
      line-height: 1.45;
      background: rgba(244, 63, 94, 0.12);
      border: 1px solid rgba(251, 113, 133, 0.35);
      color: #fecdd3;
    }

    .auth-warn {
      background: rgba(245, 158, 11, 0.12);
      border-color: rgba(251, 191, 36, 0.38);
      color: #fde68a;
    }

    .auth-note {
      margin: 14px 0 0;
      font-size: 11.5px;
      color: var(--muted);
      text-align: center;
    }

    /* Dashboard */
    .container {
      width: 100%;
      max-width: 1220px;
      margin: 0 auto;
      padding: 16px 14px 40px;
    }

    @media (min-width: 640px) {
      .container { padding: 22px 24px 48px; }
    }

    .topbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-bottom: 16px;
      border-bottom: 1px solid var(--border);
      margin-bottom: 18px;
    }

    .controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    .status-pill {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 6px 11px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
      border: 1px solid rgba(52, 211, 153, 0.32);
      background: rgba(16, 185, 129, 0.1);
      color: #6ee7b7;
    }

    .status-pill.paused {
      border-color: rgba(251, 191, 36, 0.32);
      background: rgba(245, 158, 11, 0.1);
      color: #fde68a;
    }

    .status-pill.error {
      border-color: rgba(251, 113, 133, 0.36);
      background: rgba(244, 63, 94, 0.12);
      color: #fecdd3;
    }

    .dot {
      width: 8px;
      height: 8px;
      border-radius: 999px;
      background: var(--emerald);
      box-shadow: 0 0 10px var(--emerald);
    }

    .dot.pulse {
      animation: pulse 1.6s ease-in-out infinite;
    }

    .status-pill.paused .dot { background: var(--gold); box-shadow: none; }
    .status-pill.error .dot { background: var(--rose); box-shadow: none; }

    @keyframes pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.45; transform: scale(0.85); }
    }

    .subline {
      font-size: 12px;
      color: var(--muted);
      margin: -10px 0 16px;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 6px;
    }

    .banner-error {
      margin-bottom: 14px;
      padding: 10px 14px;
      border-radius: 11px;
      background: rgba(244, 63, 94, 0.12);
      border: 1px solid rgba(251, 113, 133, 0.35);
      color: #fecdd3;
      font-size: 12.5px;
    }

    /* Stat Cards */
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
      margin-bottom: 18px;
    }

    @media (min-width: 720px) {
      .stats-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 12px;
      }
    }

    @media (min-width: 1080px) {
      .stats-grid {
        grid-template-columns: repeat(6, minmax(0, 1fr));
      }
    }

    .stat-card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 14px 14px 12px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-width: 0;
    }

    .stat-label {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--muted);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }

    .stat-value {
      font-size: 24px;
      font-weight: 800;
      letter-spacing: -0.02em;
      line-height: 1.1;
      font-variant-numeric: tabular-nums;
      overflow-wrap: anywhere;
    }

    .stat-value.sm { font-size: 19px; }

    .stat-foot {
      font-size: 11.5px;
      color: var(--muted);
      font-variant-numeric: tabular-nums;
    }

    /* Sections */
    .panel {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      overflow: hidden;
    }

    .panel-head {
      padding: 13px 16px;
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .panel-title {
      margin: 0;
      font-size: 14px;
      font-weight: 700;
      letter-spacing: -0.01em;
    }

    .panel-meta {
      font-size: 12px;
      color: var(--muted);
      font-variant-numeric: tabular-nums;
    }

    .main-stack {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .lower-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 16px;
    }

    @media (min-width: 920px) {
      .lower-grid {
        grid-template-columns: 1fr 1.2fr;
      }
    }

    /* Active Rooms Table */
    .table-scroll {
      width: 100%;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      min-width: 580px;
      font-size: 13px;
    }

    th {
      text-align: left;
      padding: 10px 14px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--muted);
      background: rgba(12, 6, 29, 0.45);
      border-bottom: 1px solid var(--border);
    }

    td {
      padding: 11px 14px;
      border-bottom: 1px solid rgba(196, 181, 253, 0.08);
      vertical-align: middle;
    }

    tr:last-child td { border-bottom: 0; }

    .code-chip {
      display: inline-block;
      padding: 3px 8px;
      border-radius: 7px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid var(--border);
      font-weight: 700;
      font-size: 12.5px;
      letter-spacing: 0.08em;
    }

    .mode-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 11.5px;
      font-weight: 700;
      border: 1px solid transparent;
      white-space: nowrap;
    }

    .mode-dot {
      width: 7px;
      height: 7px;
      border-radius: 999px;
      flex-shrink: 0;
    }

    .room-status {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 11.5px;
      font-weight: 700;
      text-transform: capitalize;
    }

    .room-status.playing {
      background: rgba(16, 185, 129, 0.14);
      color: #6ee7b7;
      border: 1px solid rgba(52, 211, 153, 0.35);
    }

    .room-status.lobby {
      background: rgba(56, 189, 248, 0.12);
      color: #7dd3fc;
      border: 1px solid rgba(56, 189, 248, 0.32);
    }

    .room-status.finished {
      background: rgba(251, 191, 36, 0.12);
      color: #fde68a;
      border: 1px solid rgba(251, 191, 36, 0.32);
    }

    .lock-cell {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      color: var(--muted-2);
      font-size: 12px;
    }

    .lock-cell.locked { color: var(--gold); }

    .empty-state {
      padding: 28px 16px;
      text-align: center;
      color: var(--muted);
      font-size: 13px;
    }

    /* Mode Breakdown Bars */
    .modes-list {
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 11px;
    }

    .mode-row {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .mode-row-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 12.5px;
    }

    .mode-name-wrap {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-weight: 600;
      min-width: 0;
    }

    .mode-count {
      color: var(--muted-2);
      font-variant-numeric: tabular-nums;
      font-size: 12px;
      white-space: nowrap;
    }

    .bar-track {
      width: 100%;
      height: 8px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.06);
      overflow: hidden;
    }

    .bar-fill {
      height: 100%;
      border-radius: 999px;
      transition: width 0.3s ease;
    }

    /* Activity Feed */
    .feed-list {
      max-height: 360px;
      overflow-y: auto;
      padding: 6px 0;
    }

    .feed-item {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 9px 16px;
      border-bottom: 1px solid rgba(196, 181, 253, 0.07);
      font-size: 12.5px;
      line-height: 1.4;
    }

    .feed-item:last-child { border-bottom: 0; }

    .ev-tag {
      flex-shrink: 0;
      margin-top: 1px;
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      padding: 2px 6px;
      border-radius: 5px;
      min-width: 60px;
      text-align: center;
    }

    .ev-player_connected { background: rgba(52, 211, 153, 0.14); color: #6ee7b7; }
    .ev-player_disconnected { background: rgba(148, 163, 184, 0.14); color: #cbd5e1; }
    .ev-room_created { background: rgba(251, 191, 36, 0.16); color: #fde68a; }
    .ev-room_joined { background: rgba(56, 189, 248, 0.14); color: #7dd3fc; }
    .ev-match_started { background: rgba(192, 132, 252, 0.18); color: #e9d5ff; }
    .ev-match_completed { background: rgba(52, 211, 153, 0.2); color: #a7f3d0; }
    .ev-room_closed { background: rgba(251, 113, 133, 0.14); color: #fecdd3; }
    .ev-room_returned_lobby { background: rgba(148, 163, 184, 0.16); color: #e2e8f0; }

    .feed-msg {
      flex: 1;
      min-width: 0;
      color: var(--text);
      overflow-wrap: anywhere;
    }

    .feed-time {
      flex-shrink: 0;
      color: var(--muted);
      font-size: 11px;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
  </style>
</head>
<body>
  <section id="auth-view" class="auth-shell">
    <div class="auth-card">
      <div class="brand-row">
        <div class="brand-icon" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <path d="M5 16L3 6l5.5 4L12 4l3.5 6L21 6l-2 10H5zm0 2h14v2H5v-2z"/>
          </svg>
        </div>
        <div>
          <h1 class="brand-title">Ludo Queen Admin</h1>
          <p class="brand-sub">Live Server Observability</p>
        </div>
      </div>

      <p class="auth-desc">
        Enter the server <code class="mono">ADMIN_KEY</code> to view live players, open rooms, mode usage, and recent events.
      </p>

      <form id="auth-form" autocomplete="on">
        <div class="input-wrap">
          <input
            id="admin-key-input"
            type="password"
            placeholder="Admin password"
            autocomplete="current-password"
            required
          />
          <button type="button" id="toggle-pw-btn" class="toggle-pw" aria-label="Show password">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/>
              <circle cx="12" cy="12" r="3"/>
            </svg>
          </button>
        </div>
        <button id="login-btn" type="submit" class="btn btn-primary">Unlock Dashboard</button>
      </form>

      <div id="auth-error" class="auth-error hidden" role="alert"></div>
      <p class="auth-note">Stored in sessionStorage only — never sent in URL query params.</p>
    </div>
  </section>

  <main id="dashboard-view" class="container hidden">
    <header class="topbar">
      <div class="brand-row">
        <div class="brand-icon" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <path d="M5 16L3 6l5.5 4L12 4l3.5 6L21 6l-2 10H5zm0 2h14v2H5v-2z"/>
          </svg>
        </div>
        <div>
          <h1 class="brand-title">Ludo Queen Admin</h1>
          <p class="brand-sub">Auto-refreshes every 3s</p>
        </div>
      </div>

      <div class="controls">
        <span id="live-pill" class="status-pill">
          <span class="dot pulse"></span>
          <span id="live-pill-text">Live</span>
        </span>
        <button id="pause-btn" type="button" class="btn">Pause</button>
        <button id="refresh-btn" type="button" class="btn">Refresh</button>
        <button id="logout-btn" type="button" class="btn btn-danger">Logout</button>
      </div>
    </header>

    <div class="subline">
      <span id="last-updated">Waiting for first snapshot...</span>
      <span id="total-conns">Total connections: 0</span>
    </div>

    <div id="dash-error" class="banner-error hidden" role="alert"></div>

    <section class="stats-grid" aria-label="Summary metrics">
      <div class="stat-card">
        <span class="stat-label">
          <span>Online Now</span>
          <span id="online-dot" class="dot" style="opacity:0.35"></span>
        </span>
        <span id="stat-online" class="stat-value">0</span>
        <span class="stat-foot">Live sockets</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Peak Online</span>
        <span id="stat-peak" class="stat-value" style="color: var(--gold)">0</span>
        <span class="stat-foot">Since restart</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Active Rooms</span>
        <span id="stat-rooms" class="stat-value" style="color: var(--sky)">0</span>
        <span class="stat-foot">Open in memory</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Playing Now</span>
        <span id="stat-playing" class="stat-value" style="color: var(--emerald)">0</span>
        <span class="stat-foot">Live matches</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Matches</span>
        <span id="stat-matches" class="stat-value">0 / 0</span>
        <span class="stat-foot">Started / Completed</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Uptime</span>
        <span id="stat-uptime" class="stat-value sm">—</span>
        <span id="stat-started" class="stat-foot">Started —</span>
      </div>
    </section>

    <div class="main-stack">
      <section class="panel" aria-label="Active rooms">
        <div class="panel-head">
          <h2 class="panel-title">Active Rooms</h2>
          <span id="rooms-count-meta" class="panel-meta">0 rooms</span>
        </div>
        <div id="rooms-container" class="table-scroll">
          <div class="empty-state">No open rooms right now.</div>
        </div>
      </section>

      <div class="lower-grid">
        <section class="panel" aria-label="Popular game modes">
          <div class="panel-head">
            <h2 class="panel-title">Popular Modes</h2>
            <span id="modes-total-meta" class="panel-meta">0 started</span>
          </div>
          <div id="modes-container" class="modes-list"></div>
        </section>

        <section class="panel" aria-label="Recent activity">
          <div class="panel-head">
            <h2 class="panel-title">Recent Activity</h2>
            <span id="events-count-meta" class="panel-meta">0 / 50</span>
          </div>
          <div id="feed-container" class="feed-list">
            <div class="empty-state">No events recorded yet.</div>
          </div>
        </section>
      </div>
    </div>
  </main>

  <script>
    (function () {
      const STORAGE_KEY = 'ludoqueen_admin_key';
      const POLL_MS = 3000;
      const MODES = ${modesJson};
      const THEMES = ${themesJson};

      const MODE_MAP = Object.create(null);
      for (const m of MODES) MODE_MAP[m.id] = m;

      const EVENT_LABELS = {
        player_connected: 'JOIN',
        player_disconnected: 'LEAVE',
        room_created: 'ROOM',
        room_joined: 'SEAT',
        match_started: 'START',
        match_completed: 'DONE',
        room_closed: 'CLOSE',
        room_returned_lobby: 'LOBBY',
      };

      const authView = document.getElementById('auth-view');
      const dashView = document.getElementById('dashboard-view');
      const authForm = document.getElementById('auth-form');
      const keyInput = document.getElementById('admin-key-input');
      const togglePwBtn = document.getElementById('toggle-pw-btn');
      const loginBtn = document.getElementById('login-btn');
      const authError = document.getElementById('auth-error');

      const livePill = document.getElementById('live-pill');
      const livePillText = document.getElementById('live-pill-text');
      const pauseBtn = document.getElementById('pause-btn');
      const refreshBtn = document.getElementById('refresh-btn');
      const logoutBtn = document.getElementById('logout-btn');
      const dashError = document.getElementById('dash-error');
      const lastUpdated = document.getElementById('last-updated');
      const totalConns = document.getElementById('total-conns');

      const onlineDot = document.getElementById('online-dot');
      const statOnline = document.getElementById('stat-online');
      const statPeak = document.getElementById('stat-peak');
      const statRooms = document.getElementById('stat-rooms');
      const statPlaying = document.getElementById('stat-playing');
      const statMatches = document.getElementById('stat-matches');
      const statUptime = document.getElementById('stat-uptime');
      const statStarted = document.getElementById('stat-started');

      const roomsCountMeta = document.getElementById('rooms-count-meta');
      const roomsContainer = document.getElementById('rooms-container');
      const modesTotalMeta = document.getElementById('modes-total-meta');
      const modesContainer = document.getElementById('modes-container');
      const eventsCountMeta = document.getElementById('events-count-meta');
      const feedContainer = document.getElementById('feed-container');

      let adminKey = '';
      let isPaused = false;
      let pollTimer = null;
      let activeController = null;
      let sessionEpoch = 0;

      function readStoredKey() {
        try {
          return sessionStorage.getItem(STORAGE_KEY) || '';
        } catch {
          return '';
        }
      }

      function saveStoredKey(value) {
        try {
          sessionStorage.setItem(STORAGE_KEY, value);
        } catch {
          // ignore storage errors
        }
      }

      function clearStoredKey() {
        try {
          sessionStorage.removeItem(STORAGE_KEY);
        } catch {
          // ignore storage errors
        }
      }

      function escapeHtml(raw) {
        return String(raw ?? '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      }

      function hexToAlpha(hex, alpha) {
        const clean = String(hex || '#94a3b8').replace('#', '');
        if (clean.length !== 6) return 'rgba(148,163,184,' + alpha + ')';
        const r = parseInt(clean.slice(0, 2), 16);
        const g = parseInt(clean.slice(2, 4), 16);
        const b = parseInt(clean.slice(4, 6), 16);
        return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
      }

      function formatClock(ts) {
        try {
          return new Date(ts).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          });
        } catch {
          return '';
        }
      }

      function formatDateTimeShort(ts) {
        try {
          return new Date(ts).toLocaleString([], {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          });
        } catch {
          return '—';
        }
      }

      function showAuthError(message, isWarn) {
        authError.textContent = message;
        authError.classList.remove('hidden');
        authError.classList.toggle('auth-warn', Boolean(isWarn));
      }

      function hideAuthError() {
        authError.classList.add('hidden');
        authError.textContent = '';
      }

      function setStatusPill(state, text) {
        livePill.classList.remove('paused', 'error');
        const dot = livePill.querySelector('.dot');
        if (state === 'live') {
          dot.classList.add('pulse');
        } else {
          livePill.classList.add(state);
          dot.classList.remove('pulse');
        }
        livePillText.textContent = text;
      }

      function stopPolling() {
        if (pollTimer !== null) {
          clearInterval(pollTimer);
          pollTimer = null;
        }
      }

      function startPolling() {
        stopPolling();
        if (!isPaused && adminKey) {
          pollTimer = setInterval(() => {
            if (!isPaused && adminKey) fetchStats(false);
          }, POLL_MS);
        }
      }

      function showAuthView(errorMessage, isWarn) {
        sessionEpoch++;
        stopPolling();
        if (activeController) {
          activeController.abort();
          activeController = null;
        }
        dashView.classList.add('hidden');
        authView.classList.remove('hidden');
        dashError.classList.add('hidden');
        if (errorMessage) {
          showAuthError(errorMessage, isWarn);
        } else {
          hideAuthError();
        }
        keyInput.focus();
      }

      function showDashboardView() {
        authView.classList.add('hidden');
        dashView.classList.remove('hidden');
        hideAuthError();
      }

      function renderRooms(rooms) {
        roomsCountMeta.textContent = rooms.length + (rooms.length === 1 ? ' room' : ' rooms');
        if (!rooms.length) {
          roomsContainer.innerHTML = '<div class="empty-state">No open rooms right now.</div>';
          return;
        }

        const lockSvg =
          '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
        const unlockSvg =
          '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>';

        const rows = rooms.map((r) => {
          const mode = MODE_MAP[r.mode] || { shortName: r.mode, name: r.mode, accentHex: '#94a3b8' };
          const themeName = THEMES[r.theme] || r.theme;
          const badgeBg = hexToAlpha(mode.accentHex, 0.14);
          const badgeBorder = hexToAlpha(mode.accentHex, 0.36);
          const safeStatus = r.status === 'playing' || r.status === 'finished' ? r.status : 'lobby';
          const statusDot = safeStatus === 'playing' ? '<span class="dot pulse" style="width:6px;height:6px"></span>' : '';

          return (
            '<tr>' +
              '<td><span class="code-chip mono">' + escapeHtml(r.roomCode) + '</span></td>' +
              '<td><span class="mode-badge" style="background:' + badgeBg + ';border-color:' + badgeBorder + ';color:' + escapeHtml(mode.accentHex) + '">' +
                '<span class="mode-dot" style="background:' + escapeHtml(mode.accentHex) + '"></span>' +
                escapeHtml(mode.shortName) +
              '</span></td>' +
              '<td class="mono">' + escapeHtml(r.playerCount) + '/' + escapeHtml(r.maxPlayers) + '</td>' +
              '<td><span class="lock-cell ' + (r.isLocked ? 'locked' : '') + '">' +
                (r.isLocked ? lockSvg + 'Locked' : unlockSvg + 'Open') +
              '</span></td>' +
              '<td>' + escapeHtml(themeName) + '</td>' +
              '<td><span class="room-status ' + safeStatus + '">' + statusDot + escapeHtml(safeStatus) + '</span></td>' +
            '</tr>'
          );
        }).join('');

        roomsContainer.innerHTML =
          '<table>' +
            '<thead><tr>' +
              '<th>Code</th><th>Mode</th><th>Players</th><th>Access</th><th>Theme</th><th>Status</th>' +
            '</tr></thead>' +
            '<tbody>' + rows + '</tbody>' +
          '</table>';
      }

      function renderModes(modeCounts) {
        const items = MODES.map((m) => ({
          id: m.id,
          name: m.name,
          accentHex: m.accentHex,
          count: Number(modeCounts && modeCounts[m.id]) || 0,
        }));
        items.sort((a, b) => b.count - a.count);

        const total = items.reduce((sum, x) => sum + x.count, 0);
        const maxCount = items.reduce((max, x) => Math.max(max, x.count), 0);
        modesTotalMeta.textContent = total + ' started';

        modesContainer.innerHTML = items.map((item) => {
          const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
          const barWidth = maxCount > 0 ? Math.max(item.count > 0 ? 4 : 0, Math.round((item.count / maxCount) * 100)) : 0;
          return (
            '<div class="mode-row">' +
              '<div class="mode-row-top">' +
                '<span class="mode-name-wrap">' +
                  '<span class="mode-dot" style="background:' + escapeHtml(item.accentHex) + '"></span>' +
                  '<span>' + escapeHtml(item.name) + '</span>' +
                '</span>' +
                '<span class="mode-count">' + item.count + (total > 0 ? ' (' + pct + '%)' : '') + '</span>' +
              '</div>' +
              '<div class="bar-track">' +
                '<div class="bar-fill" style="width:' + barWidth + '%;background:' + escapeHtml(item.accentHex) + '"></div>' +
              '</div>' +
            '</div>'
          );
        }).join('');
      }

      function renderFeed(events) {
        eventsCountMeta.textContent = events.length + ' / 50';
        if (!events.length) {
          feedContainer.innerHTML = '<div class="empty-state">No events recorded yet.</div>';
          return;
        }
        feedContainer.innerHTML = events.map((ev) => {
          const tag = EVENT_LABELS[ev.type] || 'EVENT';
          const safeType = EVENT_LABELS[ev.type] ? ev.type : 'room_returned_lobby';
          return (
            '<div class="feed-item">' +
              '<span class="ev-tag ev-' + safeType + '">' + escapeHtml(tag) + '</span>' +
              '<span class="feed-msg">' + escapeHtml(ev.message) + '</span>' +
              '<span class="feed-time mono">' + escapeHtml(formatClock(ev.timestamp)) + '</span>' +
            '</div>'
          );
        }).join('');
      }

      function renderSnapshot(data) {
        const online = Number(data.onlinePlayers) || 0;
        statOnline.textContent = String(online);
        onlineDot.classList.toggle('pulse', online > 0);
        onlineDot.style.opacity = online > 0 ? '1' : '0.35';

        statPeak.textContent = String(Number(data.peakOnlinePlayers) || 0);
        statRooms.textContent = String(Number(data.activeRooms) || 0);
        statPlaying.textContent = String(Number(data.playingRooms) || 0);
        statMatches.textContent = (Number(data.totalMatchesStarted) || 0) + ' / ' + (Number(data.totalMatchesCompleted) || 0);
        statUptime.textContent = String(data.uptime || '0s');
        statStarted.textContent = 'Since ' + formatDateTimeShort(data.serverStartedAt);

        totalConns.textContent = 'Total connections: ' + (Number(data.totalConnections) || 0);
        lastUpdated.textContent = 'Updated ' + formatClock(data.serverTime || Date.now());

        renderRooms(Array.isArray(data.rooms) ? data.rooms : []);
        renderModes(data.modeCounts || {});
        renderFeed(Array.isArray(data.recentEvents) ? data.recentEvents : []);
      }

      async function fetchStats(isManualLogin) {
        if (!adminKey) return false;
        const myEpoch = sessionEpoch;
        if (activeController) activeController.abort();
        activeController = new AbortController();

        try {
          const res = await fetch('/api/admin/stats', {
            method: 'GET',
            headers: { 'x-admin-key': adminKey },
            cache: 'no-store',
            signal: activeController.signal,
          });

          if (myEpoch !== sessionEpoch) return false;

          if (res.status === 503) {
            const body = await res.json().catch(() => ({}));
            adminKey = '';
            clearStoredKey();
            showAuthView(
              body.error || 'ADMIN_KEY is not configured on the server. Set ADMIN_KEY in Render Environment Variables.',
              true
            );
            return false;
          }

          if (res.status === 401) {
            adminKey = '';
            clearStoredKey();
            showAuthView(isManualLogin ? 'Incorrect admin key. Please try again.' : 'Session expired or key changed. Please log in again.', false);
            return false;
          }

          if (!res.ok) {
            throw new Error('HTTP ' + res.status);
          }

          const data = await res.json();
          if (myEpoch !== sessionEpoch) return false;

          dashError.classList.add('hidden');
          renderSnapshot(data);
          setStatusPill(isPaused ? 'paused' : 'live', isPaused ? 'Paused' : 'Live');
          return true;
        } catch (err) {
          if (err && err.name === 'AbortError') return false;
          if (myEpoch !== sessionEpoch) return false;
          const msg = 'Failed to reach /api/admin/stats (' + (err && err.message ? err.message : 'network error') + ').';
          if (isManualLogin) {
            showAuthError(msg, false);
          } else {
            dashError.textContent = msg;
            dashError.classList.remove('hidden');
            setStatusPill('error', 'Offline');
          }
          return false;
        }
      }

      authForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const entered = keyInput.value;
        if (!entered) return;
        hideAuthError();
        loginBtn.disabled = true;
        loginBtn.textContent = 'Checking...';
        adminKey = entered;
        const ok = await fetchStats(true);
        loginBtn.disabled = false;
        loginBtn.textContent = 'Unlock Dashboard';
        if (ok) {
          saveStoredKey(entered);
          keyInput.value = '';
          isPaused = false;
          pauseBtn.textContent = 'Pause';
          showDashboardView();
          startPolling();
        }
      });

      togglePwBtn.addEventListener('click', () => {
        const showing = keyInput.type === 'text';
        keyInput.type = showing ? 'password' : 'text';
        togglePwBtn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
      });

      pauseBtn.addEventListener('click', () => {
        isPaused = !isPaused;
        pauseBtn.textContent = isPaused ? 'Resume' : 'Pause';
        setStatusPill(isPaused ? 'paused' : 'live', isPaused ? 'Paused' : 'Live');
        if (isPaused) {
          stopPolling();
        } else {
          fetchStats(false);
          startPolling();
        }
      });

      refreshBtn.addEventListener('click', () => {
        fetchStats(false);
      });

      logoutBtn.addEventListener('click', () => {
        adminKey = '';
        isPaused = false;
        clearStoredKey();
        pauseBtn.textContent = 'Pause';
        roomsContainer.innerHTML = '<div class="empty-state">No open rooms right now.</div>';
        feedContainer.innerHTML = '<div class="empty-state">No events recorded yet.</div>';
        modesContainer.innerHTML = '';
        showAuthView('', false);
      });

      // Boot: resume session if ADMIN_KEY is already in sessionStorage
      const existing = readStoredKey();
      if (existing) {
        adminKey = existing;
        fetchStats(true).then((ok) => {
          if (ok) {
            showDashboardView();
            startPolling();
          }
        });
      }
    })();
  </script>
</body>
</html>`;
}
