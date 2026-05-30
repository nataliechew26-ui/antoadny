/* ===========================================================================
   Antoady Brownie Points — core logic
   GOLDEN RULE: code can change freely, but accumulated points, the day counter,
   and the event log must ALWAYS be preserved. We only ever merge into existing
   data, never overwrite or clear it.
   =========================================================================== */
(() => {
  'use strict';

  const STORAGE_KEY = 'antoady_data_v1';
  const SCHEMA_VERSION = 1;

  // Default shape. On load we MERGE saved data over these — missing fields get
  // filled in, existing fields are always kept untouched.
  function defaults() {
    return {
      schemaVersion: SCHEMA_VERSION,
      allTimeTotal: 0,
      dailyScore: 0,
      dayCounter: 1,
      lastResetDate: todayKey(),
      eventLog: [] // { timestamp, label, xp }
    };
  }

  // ---- date helpers (local-day based) ----
  function todayKey(d = new Date()) {
    // YYYY-MM-DD in local time
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  // ---- safe load + merge + migrate (never destroys existing values) ----
  function load() {
    let saved = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) saved = JSON.parse(raw);
    } catch (e) {
      console.warn('Could not parse saved data, keeping raw backup.', e);
      // Don't wipe corrupt data — stash it so it can be recovered manually.
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) localStorage.setItem(STORAGE_KEY + '_corrupt_backup', raw);
      } catch (_) {}
      saved = null;
    }

    const data = defaults();
    if (saved && typeof saved === 'object') {
      // Merge: keep every existing field, only fill missing ones from defaults.
      for (const k of Object.keys(data)) {
        if (saved[k] !== undefined && saved[k] !== null) data[k] = saved[k];
      }
      // Preserve any extra/future fields we don't know about yet.
      for (const k of Object.keys(saved)) {
        if (!(k in data)) data[k] = saved[k];
      }
    }

    migrate(data);
    return data;
  }

  // Add new fields here in future versions WITHOUT touching old values.
  function migrate(data) {
    if (typeof data.schemaVersion !== 'number') data.schemaVersion = 0;
    // Example future migration pattern:
    // if (data.schemaVersion < 2) { data.someNewField = data.someNewField ?? []; }
    if (!Array.isArray(data.eventLog)) data.eventLog = [];
    if (typeof data.allTimeTotal !== 'number') data.allTimeTotal = 0;
    if (typeof data.dailyScore !== 'number') data.dailyScore = 0;
    if (typeof data.dayCounter !== 'number' || data.dayCounter < 1) data.dayCounter = 1;
    if (!data.lastResetDate) data.lastResetDate = todayKey();
    data.schemaVersion = SCHEMA_VERSION;
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error('Save failed', e);
    }
  }

  // ---- daily reset (works even if the app wasn't opened for days) ----
  function applyDailyReset() {
    const today = todayKey();
    if (state.lastResetDate !== today) {
      state.dailyScore = 0;
      state.lastResetDate = today;
      save();
    }
  }

  // =========================================================================
  // STATE
  // =========================================================================
  const state = load();
  applyDailyReset();
  save();

  // =========================================================================
  // RANKS
  // =========================================================================
  const RANKS = [
    { min: 0,    name: 'Pebble Tier',       icon: '🪨' },
    { min: 200,  name: 'Sprouting',         icon: '🌱' },
    { min: 500,  name: 'Star Boy',          icon: '⭐' },
    { min: 1000, name: 'Golden Boy',        icon: '💛' },
    { min: 2000, name: 'Legendary Antoady', icon: '👑' }
  ];

  function rankFor(total) {
    let r = RANKS[0], idx = 0;
    for (let i = 0; i < RANKS.length; i++) {
      if (total >= RANKS[i].min) { r = RANKS[i]; idx = i; }
    }
    const next = RANKS[idx + 1] || null;
    return { rank: r, next, idx };
  }

  // =========================================================================
  // DOM
  // =========================================================================
  const $ = (id) => document.getElementById(id);
  const el = {
    daily: $('dailyScore'),
    allTime: $('allTimeTotal'),
    rankBadge: $('rankBadge'),
    rankNow: $('rankNow'),
    rankNext: $('rankNext'),
    rankFill: $('rankFill'),
    rankSub: $('rankSub'),
    dayCounter: $('dayCounter'),
    logDayCounter: $('logDayCounter'),
    logList: $('logList'),
    logEmpty: $('logEmpty'),
    antoady: $('antoady'),
    sprite: $('sprite'),
    ouch: $('ouch'),
    fxLayer: $('fxLayer'),
    customLabel: $('customLabel'),
    customXp: $('customXp'),
    dataBox: $('dataBox'),
    dataMsg: $('dataMsg')
  };

  // =========================================================================
  // PIXEL BOY SPRITE (box-shadow art) — "Antoady"
  // =========================================================================
  function buildSprite() {
    const UNIT = 5;
    const COL = {
      H: '#6b4423', // hair
      S: '#ffce9e', // skin
      E: '#1a1228', // eyes
      G: '#3aa838', // shirt
      P: '#3e2713', // pants
      B: '#241a14'  // shoes
    };
    const ROWS = [
      '   HHHHH   ',
      '  HHHHHHH  ',
      '  HSSSSSH  ',
      '  HSESESH  ',
      '  HSSSSSH  ',
      '   SSSSS   ',
      '  GGGGGGG  ',
      ' GGGGGGGGG ',
      ' GSGGGGGSG ',
      '  GGGGGGG  ',
      '  PPP PPP  ',
      '  PPP PPP  ',
      '  BBB BBB  '
    ];
    const shadows = [];
    for (let y = 0; y < ROWS.length; y++) {
      for (let x = 0; x < ROWS[y].length; x++) {
        const c = ROWS[y][x];
        if (c === ' ') continue;
        shadows.push(`${x * UNIT}px ${y * UNIT}px 0 0 ${COL[c]}`);
      }
    }
    el.sprite.style.width = UNIT + 'px';
    el.sprite.style.height = UNIT + 'px';
    el.sprite.style.background = 'transparent';
    el.sprite.style.boxShadow = shadows.join(',');
    // center it within the stage (sprite is 11*UNIT wide, 13*UNIT tall)
    const w = 11 * UNIT, h = 13 * UNIT;
    el.sprite.style.transform = `translate(${-w / 2}px, ${-h + UNIT}px)`;
    el.sprite.style.marginLeft = '0';
  }

  // =========================================================================
  // RENDER
  // =========================================================================
  function render() {
    el.daily.textContent = state.dailyScore;
    el.allTime.textContent = state.allTimeTotal;

    const { rank, next } = rankFor(state.allTimeTotal);
    el.rankBadge.textContent = `${rank.icon} ${rank.name}`;
    el.rankNow.textContent = rank.name;

    if (next) {
      el.rankNext.textContent = `→ ${next.name}`;
      const span = next.min - rank.min;
      const into = Math.max(0, state.allTimeTotal - rank.min);
      const pct = Math.max(0, Math.min(100, Math.round((into / span) * 100)));
      el.rankFill.style.width = pct + '%';
      el.rankSub.textContent = `${state.allTimeTotal} / ${next.min} XP`;
    } else {
      el.rankNext.textContent = '★ MAX';
      el.rankFill.style.width = '100%';
      el.rankSub.textContent = `${state.allTimeTotal} XP · MAXED`;
    }

    const dayText = `Day ${state.dayCounter} of Antoady being my boyfriend`;
    el.dayCounter.textContent = dayText + ' 💚';
    el.logDayCounter.textContent = dayText;

    renderLog();
  }

  function fmtTime(ts) {
    const d = new Date(ts);
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (sameDay) return `Today · ${time}`;
    const date = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    return `${date} · ${time}`;
  }

  function renderLog() {
    const log = state.eventLog;
    el.logList.innerHTML = '';
    if (!log.length) {
      el.logEmpty.style.display = 'block';
      return;
    }
    el.logEmpty.style.display = 'none';
    // newest first
    for (let i = log.length - 1; i >= 0; i--) {
      const ev = log[i];
      const li = document.createElement('li');
      li.className = 'log-item';
      const pos = ev.xp >= 0;
      li.innerHTML =
        `<div class="li-main">` +
          `<div class="li-label"></div>` +
          `<div class="li-time"></div>` +
        `</div>` +
        `<div class="li-xp ${pos ? 'pos' : 'neg'}">${pos ? '+' : '−'}${Math.abs(ev.xp)}</div>`;
      li.querySelector('.li-label').textContent = ev.label;
      li.querySelector('.li-time').textContent = fmtTime(ev.timestamp);
      el.logList.appendChild(li);
    }
  }

  // =========================================================================
  // CORE: apply an XP event
  // =========================================================================
  function addXp(xp, label, opts = {}) {
    xp = Math.round(Number(xp) || 0);
    if (!xp && !opts.allowZero) return;
    label = String(label || 'Action').slice(0, 80);

    applyDailyReset(); // make sure we didn't roll over midnight mid-session

    state.allTimeTotal += xp;
    state.dailyScore += xp;
    state.eventLog.push({ timestamp: Date.now(), label, xp });
    // keep the log from growing without bound, but keep it generous
    if (state.eventLog.length > 2000) state.eventLog = state.eventLog.slice(-2000);

    save();
    render();

    // celebrate / punish
    bumpScores();
    if (xp >= 0) celebrate(xp);
    else punish(xp);
  }

  // =========================================================================
  // FX
  // =========================================================================
  function bumpScores() {
    [el.daily, el.allTime].forEach((n) => {
      n.classList.remove('bump');
      void n.offsetWidth;
      n.classList.add('bump');
    });
  }

  function spriteRect() {
    return el.antoady.getBoundingClientRect();
  }

  function floatText(text, cls) {
    const r = spriteRect();
    const node = document.createElement('div');
    node.className = `fx ${cls}`;
    node.textContent = text;
    node.style.left = (r.left + r.width / 2 - 18 + (Math.random() * 20 - 10)) + 'px';
    node.style.top = (r.top + 10) + 'px';
    el.fxLayer.appendChild(node);
    setTimeout(() => node.remove(), 1200);
  }

  function celebrate(xp) {
    floatText('+' + xp, 'pos');
    const r = spriteRect();
    const icons = ['💛', '⭐', '🪙', '✨'];
    const n = Math.min(8, 3 + Math.floor(xp / 30));
    for (let i = 0; i < n; i++) {
      const h = document.createElement('div');
      h.className = 'heart';
      h.textContent = icons[Math.floor(Math.random() * icons.length)];
      h.style.left = (r.left + r.width / 2 - 9 + (Math.random() * 80 - 40)) + 'px';
      h.style.top = (r.top + r.height / 2 + (Math.random() * 20 - 10)) + 'px';
      h.style.animationDelay = (Math.random() * 0.25) + 's';
      el.fxLayer.appendChild(h);
      setTimeout(() => h.remove(), 1600);
    }
  }

  function punish(xp) {
    floatText('−' + Math.abs(xp), 'neg');
    // shake + OUCH
    el.antoady.classList.remove('shake');
    void el.antoady.offsetWidth;
    el.antoady.classList.add('shake');
    el.ouch.classList.remove('show');
    void el.ouch.offsetWidth;
    el.ouch.classList.add('show');
    setTimeout(() => {
      el.antoady.classList.remove('shake');
      el.ouch.classList.remove('show');
    }, 1000);
  }

  // =========================================================================
  // EVENTS
  // =========================================================================
  // preset actions
  document.getElementById('presetActions').addEventListener('click', (e) => {
    const btn = e.target.closest('.act');
    if (!btn) return;
    addXp(parseInt(btn.dataset.xp, 10), btn.dataset.label);
  });

  // custom action
  document.getElementById('addCustom').addEventListener('click', () => {
    const label = el.customLabel.value.trim();
    const xp = parseInt(el.customXp.value, 10);
    if (!label) { flashInput(el.customLabel); return; }
    if (!Number.isFinite(xp) || xp === 0) { flashInput(el.customXp); return; }
    addXp(xp, label);
    el.customLabel.value = '';
    el.customXp.value = '';
  });

  function flashInput(node) {
    node.style.boxShadow = 'inset 0 0 0 2px var(--red)';
    node.focus();
    setTimeout(() => { node.style.boxShadow = ''; }, 600);
  }

  // end day
  document.getElementById('endDay').addEventListener('click', () => {
    addXp(100, `End of Day ${state.dayCounter} — being my boyfriend ✅`);
    state.dayCounter += 1;
    // a fresh day begins
    state.dailyScore = 0;
    state.lastResetDate = todayKey();
    save();
    render();
  });

  // tabs
  document.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
      document.querySelectorAll('.tabpanel').forEach((p) => p.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById('tab-' + tab.dataset.tab).classList.add('active');
    });
  });

  // ---- export / import ----
  function showMsg(text, isErr) {
    el.dataMsg.textContent = text;
    el.dataMsg.classList.toggle('err', !!isErr);
  }

  document.getElementById('exportBtn').addEventListener('click', async () => {
    const json = JSON.stringify(state, null, 2);
    el.dataBox.value = json;
    try {
      await navigator.clipboard.writeText(json);
      showMsg('✅ Backup copied to clipboard!', false);
    } catch (e) {
      el.dataBox.select();
      showMsg('Select-all + copy the text above to back up.', false);
    }
  });

  document.getElementById('importBtn').addEventListener('click', () => {
    const raw = el.dataBox.value.trim();
    if (!raw) { showMsg('Paste a backup into the box first.', true); return; }
    let incoming;
    try {
      incoming = JSON.parse(raw);
    } catch (e) {
      showMsg('❌ That is not valid backup JSON.', true);
      return;
    }
    if (!incoming || typeof incoming !== 'object') {
      showMsg('❌ Backup is empty or invalid.', true);
      return;
    }
    // Merge incoming over current state — never lose what we cannot read.
    const merged = Object.assign({}, state, incoming);
    if (!Array.isArray(merged.eventLog)) merged.eventLog = state.eventLog || [];
    Object.assign(state, merged);
    migrate(state);
    applyDailyReset();
    save();
    render();
    showMsg('✅ Backup imported & saved!', false);
  });

  document.getElementById('resetDay').addEventListener('click', () => {
    state.dailyScore = 0;
    state.lastResetDate = todayKey();
    save();
    render();
    showMsg('Today reset (all-time & log untouched).', false);
  });

  // =========================================================================
  // BOOT
  // =========================================================================
  buildSprite();
  render();

  // Refresh daily reset if the tab is left open across midnight.
  setInterval(applyDailyReset, 60 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { applyDailyReset(); render(); }
  });

  // PWA service worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW failed', e));
    });
  }
})();
