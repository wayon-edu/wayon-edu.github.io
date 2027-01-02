// Wayon IELTS Speaking Topic Bank · Embedded in「资料 › 口语」& Standalone Fullscreen (ielts-speaking.html).
// Owner-only private tables: public.wayon_ielts_speaking_topics, public.wayon_ielts_speaking_sync_runs.
(() => {
  if (globalThis.wayonIeltsSpeaking || typeof document === 'undefined') return;

  const ASSET_VER = '20270102-06';
  const STANDALONE_URL = './ielts-speaking.html';
  const CLOUD_TIMEOUT_MS = 25000;
  const PREFS_KEY = 'wayon-ielts-speaking-prefs-v1';

  const SVG = {
    external: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 5h5v5"/><path d="M10 14L19 5"/><path d="M19 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10.5L12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-4v-5.5a1 1 0 0 0-1-1h-3a1 1 0 0 0-1 1v5.5h-4A1.5 1.5 0 0 1 4 19z"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
    spinner: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3.2-6.9"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4"/><path d="M7.5 8.5L12 4l4.5 4.5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
    print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V4h12v5"/><rect x="6" y="14" width="12" height="6" rx="1" fill="currentColor" fill-opacity=".14"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/></svg>',
    imageCard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="9.5" r="1.4"/><path d="M20.5 15.5l-4.5-4.5-6.5 6.5"/><path d="M13.5 14l-2-2-4.5 4.5"/></svg>',
    assign: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6"/><path d="M16 11h6"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
    copyDoc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" fill="currentColor" fill-opacity=".10"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 3 14.9 8.9 21.4 9.8 16.7 14.4 17.8 20.8 12 17.7 6.2 20.8 7.3 14.4 2.6 9.8 9.1 8.9 12 3"/></svg>',
    starFill: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 3 14.9 8.9 21.4 9.8 16.7 14.4 17.8 20.8 12 17.7 6.2 20.8 7.3 14.4 2.6 9.8 9.1 8.9 12 3"/></svg>',
    flame: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.8c2.2 3.1 6 5.4 6 10.2a6 6 0 1 1-12 0c0-2.4 1.1-4.5 2.4-6.1.3 1.6 1.2 2.5 2.2 2.8C10.2 7.1 10.9 4.7 12 2.8z"/></svg>',
    speaker: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4V5z" fill="currentColor" fill-opacity=".14"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 6a8.5 8.5 0 0 1 0 12"/></svg>',
    stop: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="2"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></svg>',
    reset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M18 6l-1 14H7L6 6"/></svg>',
  };

  let corePromise = null;
  let coreMod = null;
  function loadCore() {
    if (coreMod) return Promise.resolve(coreMod);
    if (!corePromise) {
      corePromise = import(`./ielts-speaking-core.mjs?v=${ASSET_VER}`)
        .catch(() => import('./ielts-speaking-core.mjs'))
        .then((m) => { coreMod = m; return m; });
    }
    return corePromise;
  }

  function ensureStyles() {
    if (document.getElementById('wayon-ielts-speaking-css')) return;
    const link = document.createElement('link');
    link.id = 'wayon-ielts-speaking-css';
    link.rel = 'stylesheet';
    link.href = `./ielts-speaking.css?v=${ASSET_VER}`;
    document.head?.append(link);
  }

  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  };

  const makeBtn = (cls, text, onclick, { svg, tip, label, pressed, disabled, type = 'button' } = {}) => {
    const b = make('button', cls);
    b.type = type;
    if (svg) {
      const ic = make('span', 'is-ic');
      ic.innerHTML = svg;
      b.append(ic);
    }
    if (text !== undefined && text !== '') b.append(make('span', 'is-btn-txt', text));
    if (onclick) b.addEventListener('click', onclick);
    if (label) b.setAttribute('aria-label', label);
    if (pressed !== undefined) b.setAttribute('aria-pressed', String(Boolean(pressed)));
    if (disabled) b.disabled = true;
    const t = tip || (text ? '' : label) || '';
    if (t) { b.dataset.tip = t; b.title = t; }
    return b;
  };

  const makeIconBtn = (cls, svg, onclick, tip, { pressed, disabled } = {}) => {
    const b = make('button', cls);
    b.type = 'button';
    b.innerHTML = svg;
    if (onclick) b.addEventListener('click', onclick);
    if (tip) {
      b.dataset.tip = tip;
      b.title = tip;
      b.setAttribute('aria-label', tip);
    }
    if (pressed !== undefined) b.setAttribute('aria-pressed', String(Boolean(pressed)));
    if (disabled) b.disabled = true;
    return b;
  };

  const makeIconLink = (cls, href, svg, label) => {
    const a = make('a', cls);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.innerHTML = svg;
    a.setAttribute('aria-label', label);
    a.dataset.tip = label;
    a.title = label;
    return a;
  };

  const withTimeout = (p, ms = CLOUD_TIMEOUT_MS) => Promise.race([
    p,
    new Promise((_, rej) => setTimeout(() => rej(new Error('云端连接超时，请点击重试')), ms)),
  ]);

  let toastTimer = 0;
  let toastEl = null;
  function showToast(msg, bad = false) {
    if (typeof globalThis.wayonVocab?.flash === 'function' && !document.body?.classList.contains('is-standalone-page')) {
      globalThis.wayonVocab.flash(msg, bad);
      return;
    }
    if (!toastEl) {
      toastEl = make('div', 'is-toast');
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body?.append(toastEl);
    }
    toastEl.textContent = String(msg || '');
    toastEl.classList.toggle('bad', Boolean(bad));
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { if (toastEl) toastEl.hidden = true; }, bad ? 3400 : 2200);
  }

  function loadPrefs() {
    try {
      const parsed = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      return {
        band: ['65', '80', 'both'].includes(parsed.band) ? parsed.band : '80',
        showZh: parsed.showZh !== false,
        accent: parsed.accent === 'en-US' ? 'en-US' : 'en-GB',
        rate: [0.85, 1.0, 1.15].includes(Number(parsed.rate)) ? Number(parsed.rate) : 1.0,
      };
    } catch {
      return { band: '80', showZh: true, accent: 'en-GB', rate: 1.0 };
    }
  }

  function savePrefs(prefs) {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (_) {}
  }

  function attachLightDismiss(dialog) {
    dialog.setAttribute('closedby', 'any');
    if (typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype) return;
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close();
    });
  }

  async function copyText(text, label = '已复制到剪贴板') {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = make('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;opacity:0';
        document.body.append(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      showToast(label);
    } catch {
      showToast('复制失败，请手动选中复制', true);
    }
  }

  function canvasToPngBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('导出 PNG 失败'));
      }, 'image/png');
    });
  }

  function renderQuestionCardCanvas(topic) {
    const model = coreMod.buildQuestionCardModel(topic);
    const FONT_STACK = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Hiragino Sans GB", "Helvetica Neue", "Microsoft YaHei", sans-serif';
    const BLUE = '#0077d4';
    const INK = '#222226';
    const SUB = '#6e6e73';
    const LINE = '#e5e7eb';

    const W = 700;
    const DPR = 3;
    const PAD_X = 48;
    const PAD_TOP = 42;
    const PAD_BOTTOM = 44;
    const CONTENT_W = W - PAD_X * 2;

    const scratch = document.createElement('canvas');
    const mctx = scratch.getContext('2d');
    const measure = (font, str) => {
      mctx.font = font;
      return mctx.measureText(str).width;
    };

    const FONT_TITLE = `italic 700 24px ${FONT_STACK}`;
    const FONT_Q = `400 19.5px ${FONT_STACK}`;
    const FONT_PROMPT = `600 19.5px ${FONT_STACK}`;
    const FONT_SUB = `500 16.5px ${FONT_STACK}`;
    const FONT_BULLET = `400 18.5px ${FONT_STACK}`;
    const FONT_SEC = `italic 700 18.5px ${FONT_STACK}`;

    const ops = [];
    let y = PAD_TOP;

    if (model.titleLine) {
      const tLines = coreMod.wrapCardText(model.titleLine, CONTENT_W - 8, (s) => measure(FONT_TITLE, s));
      tLines.forEach((ln) => {
        ops.push({ type: 'text', x: PAD_X, y, font: FONT_TITLE, color: BLUE, text: ln });
        y += 34;
      });
      if (model.blocks.length) y += 20;
    }

    const blocks = model.blocks || [];
    blocks.forEach((blk, idx) => {
      const isLast = idx === blocks.length - 1;
      if (blk.kind === 'question') {
        const lines = coreMod.wrapCardText(blk.text, CONTENT_W, (s) => measure(FONT_Q, s));
        lines.forEach((ln) => {
          ops.push({ type: 'text', x: PAD_X, y, font: FONT_Q, color: INK, text: ln });
          y += 29;
        });
        if (!isLast) y += 18;
      } else if (blk.kind === 'prompt') {
        const lines = coreMod.wrapCardText(blk.text, CONTENT_W, (s) => measure(FONT_PROMPT, s));
        lines.forEach((ln) => {
          ops.push({ type: 'text', x: PAD_X, y, font: FONT_PROMPT, color: '#18181b', text: ln });
          y += 29;
        });
        if (!isLast) y += 14;
      } else if (blk.kind === 'sublabel') {
        ops.push({ type: 'text', x: PAD_X, y, font: FONT_SUB, color: SUB, text: blk.text });
        y += 24;
        if (!isLast) y += 8;
      } else if (blk.kind === 'bullet') {
        const lines = coreMod.wrapCardText(blk.text, CONTENT_W - 20, (s) => measure(FONT_BULLET, s));
        lines.forEach((ln, li) => {
          if (li === 0) ops.push({ type: 'text', x: PAD_X + 2, y, font: FONT_BULLET, color: SUB, text: '•' });
          ops.push({ type: 'text', x: PAD_X + 20, y, font: FONT_BULLET, color: INK, text: ln });
          y += 27;
        });
        if (!isLast) y += 8;
      } else if (blk.kind === 'section') {
        y += 12;
        ops.push({ type: 'line', x1: PAD_X, x2: W - PAD_X, y, color: LINE });
        y += 18;
        ops.push({ type: 'text', x: PAD_X, y, font: FONT_SEC, color: BLUE, text: blk.text });
        y += 28;
        if (!isLast) y += 10;
      }
    });

    const totalH = Math.max(160, Math.ceil(y + PAD_BOTTOM));
    const canvas = document.createElement('canvas');
    canvas.width = W * DPR;
    canvas.height = totalH * DPR;
    const ctx = canvas.getContext('2d');
    ctx.scale(DPR, DPR);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, totalH);
    ctx.textBaseline = 'top';

    for (const op of ops) {
      if (op.type === 'line') {
        ctx.strokeStyle = op.color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(op.x1, op.y + 0.5);
        ctx.lineTo(op.x2, op.y + 0.5);
        ctx.stroke();
      } else {
        ctx.font = op.font;
        ctx.fillStyle = op.color;
        ctx.fillText(op.text, op.x, op.y);
      }
    }
    return { canvas, filenameBase: model.filenameBase };
  }

  async function copyQuestionCardImage(topic, btn = null) {
    if (!topic) return;
    if (btn) btn.disabled = true;
    try {
      const { canvas, filenameBase } = renderQuestionCardCanvas(topic);
      const blobPromise = canvasToPngBlob(canvas);
      if (navigator.clipboard && typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobPromise })]);
          showToast('已复制高清题卡图，可直接粘贴发微信！');
          return;
        } catch (_) {
          try {
            const blob = await blobPromise;
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
            showToast('已复制高清题卡图，可直接粘贴发微信！');
            return;
          } catch (_err2) {
            // Fall through to automatic PNG download
          }
        }
      }
      const blob = await blobPromise;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filenameBase}.png`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 20000);
      showToast('当前浏览器不支持直接复制图片，已为您自动下载题卡 PNG');
    } catch (err) {
      showToast(`生成题卡图失败：${err?.message || '请稍后重试'}`, true);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function playGentleChime() {
    try {
      const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.16);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.onended = () => { try { void ctx.close?.(); } catch (_) {} };
      osc.start();
      osc.stop(ctx.currentTime + 0.44);
    } catch (_) {}
  }

  function formatMmSs(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function formatSyncDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${m}-${day} ${hh}:${mm}`;
  }

  function createNaturalAudioEngine({ getPrefs, getClient, getCore, onStateChange }) {
    let activeId = null;
    let phase = 'idle'; // 'idle' | 'loading' | 'playing'
    let seq = 0;
    let abortCtrl = null;
    let pubCfgPromise = null;
    const blobCache = new Map();
    const MAX_CACHE = 120;
    const player = typeof Audio !== 'undefined' ? new Audio() : null;
    if (player) player.preload = 'auto';

    const notify = () => onStateChange({ id: activeId, phase });

    const clearAudioHandlers = () => {
      if (!player) return;
      player.onplaying = null;
      player.onended = null;
      player.onerror = null;
    };

    const stop = () => {
      seq += 1;
      activeId = null;
      phase = 'idle';
      if (abortCtrl) {
        try { abortCtrl.abort(); } catch (_) {}
        abortCtrl = null;
      }
      if (player) {
        clearAudioHandlers();
        try { player.pause(); } catch (_) {}
        try { player.currentTime = 0; } catch (_) {}
      }
      try { globalThis.speechSynthesis?.cancel?.(); } catch (_) {}
      notify();
    };

    const setRate = (rate) => {
      const r = Number(rate) || 1.0;
      if (player && !player.paused) {
        try { player.playbackRate = r; } catch (_) {}
      }
    };

    const loadPublicConfig = async () => {
      if (!pubCfgPromise) {
        pubCfgPromise = fetch('./checks-public-config.json', { cache: 'force-cache' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
      }
      return pubCfgPromise;
    };

    const cacheBlobUrl = (cacheKey, blob) => {
      const url = URL.createObjectURL(blob);
      if (blobCache.size >= MAX_CACHE) {
        const oldestKey = blobCache.keys().next().value;
        const oldestUrl = blobCache.get(oldestKey);
        blobCache.delete(oldestKey);
        try { URL.revokeObjectURL(oldestUrl); } catch (_) {}
      }
      blobCache.set(cacheKey, url);
      return url;
    };

    const fetchNeuralAudioUrl = async (cleanText, accentKey, signal) => {
      const cacheKey = `${accentKey}|${cleanText}`;
      const hit = blobCache.get(cacheKey);
      if (hit) return hit;

      const client = getClient?.();
      if (!client) throw new Error('NO_CLIENT');
      const { data: sess } = await withTimeout(client.auth.getSession(), 10000);
      const accessToken = sess?.session?.access_token;
      if (!accessToken) throw new Error('NO_SESSION');

      let baseUrl = String(client.supabaseUrl || '').replace(/\/+$/, '');
      let anonKey = String(client.supabaseKey || '');
      if (!baseUrl || !anonKey) {
        const cfg = await loadPublicConfig();
        baseUrl = String(cfg?.url || '').replace(/\/+$/, '');
        anonKey = String(cfg?.key || '');
      }
      if (!baseUrl || !anonKey) throw new Error('NO_CONFIG');

      const res = await fetch(`${baseUrl}/functions/v1/wayon-speaking-tts`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          apikey: anonKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text: cleanText, accent: accentKey }),
        signal,
      });
      if (!res.ok) throw new Error(`TTS_HTTP_${res.status}`);
      const blob = await res.blob();
      if (!blob || blob.size < 128) throw new Error('TTS_EMPTY_AUDIO');
      return cacheBlobUrl(cacheKey, blob);
    };

    const playUrl = (url, mySeq) => new Promise((resolve, reject) => {
      if (!player || seq !== mySeq) return resolve(false);
      clearAudioHandlers();
      let settled = false;
      const done = (ok, err) => {
        if (settled) return;
        settled = true;
        clearAudioHandlers();
        if (err) reject(err);
        else resolve(ok);
      };
      player.onplaying = () => {
        if (seq !== mySeq) return;
        phase = 'playing';
        notify();
      };
      player.onended = () => done(true);
      player.onerror = () => done(false, new Error('AUDIO_PLAY_ERROR'));
      player.src = url;
      player.playbackRate = Number(getPrefs()?.rate) || 1.0;
      const p = player.play();
      if (p && typeof p.catch === 'function') {
        p.catch((err) => done(false, err));
      }
    });

    const playYoudaoChunks = async (cleanText, accentKey, mySeq) => {
      const ydType = accentKey === 'us' ? 2 : 1;
      const core = getCore?.();
      const chunks = core?.splitSpeechChunks ? core.splitSpeechChunks(cleanText, 165) : [cleanText];
      for (const chunk of chunks) {
        if (seq !== mySeq) return false;
        const url = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(chunk)}&type=${ydType}`;
        await playUrl(url, mySeq);
      }
      return true;
    };

    const playOfflineFallback = (cleanText, accentKey, mySeq) => new Promise((resolve, reject) => {
      if (!globalThis.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') {
        return reject(new Error('NO_SPEECH_SYNTHESIS'));
      }
      if (seq !== mySeq) return resolve(false);
      const lang = accentKey === 'us' ? 'en-US' : 'en-GB';
      const voices = globalThis.speechSynthesis.getVoices?.() || [];
      const exact = voices.filter((v) => (v.lang || '').replace('_', '-').toLowerCase().startsWith(lang.toLowerCase()));
      const pick = exact.find((v) => /natural|neural|enhanced|premium|siri|serena|daniel|samantha|martha|google/i.test(v.name))
        || exact[0]
        || voices.find((v) => /^en[-_]/i.test(v.lang || ''))
        || null;
      const utt = new SpeechSynthesisUtterance(cleanText);
      utt.lang = lang;
      utt.rate = Number(getPrefs()?.rate) || 1.0;
      if (pick) utt.voice = pick;
      utt.onstart = () => {
        if (seq === mySeq) {
          phase = 'playing';
          notify();
        }
      };
      utt.onend = () => resolve(true);
      utt.onerror = () => reject(new Error('SPEECH_SYNTHESIS_ERROR'));
      globalThis.speechSynthesis.speak(utt);
    });

    const toggle = (id, text, opts = {}) => {
      if (activeId === id && phase !== 'idle') {
        stop();
        return;
      }
      const clean = String(text || '').replace(/\s+/g, ' ').trim();
      if (!clean) return;

      stop();
      const mySeq = seq;
      activeId = id;
      phase = 'loading';
      abortCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      notify();

      const prefs = getPrefs() || {};
      const accentKey = prefs.accent === 'en-US' ? 'us' : 'uk';
      const ydType = accentKey === 'us' ? 2 : 1;

      void (async () => {
        let played = false;

        // 1. Short vocabulary / phrase chips: instant Youdao real-human pronunciation first
        if (opts.preferYoudao && clean.length <= 55 && !/[.!?]/.test(clean) && player) {
          try {
            const url = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(clean)}&type=${ydType}`;
            await playUrl(url, mySeq);
            played = true;
          } catch (_) {
            if (seq !== mySeq) return;
          }
        }

        // 2. Primary path: studio-grade Microsoft Edge Neural TTS via wayon-speaking-tts (cached in Supabase Storage)
        if (!played && player) {
          try {
            const timer = setTimeout(() => { try { abortCtrl?.abort(); } catch (_) {} }, 22000);
            let objUrl;
            try {
              objUrl = await fetchNeuralAudioUrl(clean, accentKey, abortCtrl?.signal);
            } finally {
              clearTimeout(timer);
            }
            if (seq !== mySeq) return;
            await playUrl(objUrl, mySeq);
            played = true;
          } catch (_) {
            if (seq !== mySeq) return;
          }
        }

        // 3. Secondary real-human fallback: sentence-chunked Youdao dictvoice
        if (!played && player) {
          try {
            await playYoudaoChunks(clean, accentKey, mySeq);
            played = true;
          } catch (_) {
            if (seq !== mySeq) return;
          }
        }

        // 4. Last-resort offline fallback
        if (!played) {
          try {
            await playOfflineFallback(clean, accentKey, mySeq);
            played = true;
          } catch (_) {
            if (seq === mySeq) showToast('音频暂时无法播放，请检查网络后重试', true);
          }
        }

        if (seq === mySeq) {
          activeId = null;
          phase = 'idle';
          abortCtrl = null;
          notify();
        }
      })();
    };

    const syncDom = (root) => {
      if (!root) return;
      root.querySelectorAll('[data-tts-id]').forEach((el) => {
        const match = Boolean(activeId && el.dataset.ttsId === activeId);
        const isLoading = match && phase === 'loading';
        const isPlaying = match && phase === 'playing';
        if (el.classList.contains('is-phrase-chip')) {
          el.classList.toggle('speaking', isLoading || isPlaying);
          return;
        }
        el.classList.toggle('loading', isLoading);
        el.classList.toggle('speaking', isPlaying);
        el.innerHTML = isLoading ? SVG.spinner : (isPlaying ? SVG.stop : SVG.speaker);
      });
    };

    return {
      toggle,
      stop,
      setRate,
      syncDom,
      currentId: () => activeId,
      currentPhase: () => phase,
    };
  }

  function createController({ container, topbarRight, headerSeason, clientGetter, isStandalone }) {
    const prefs = loadPrefs();
    const state = {
      topics: [],
      syncRuns: [],
      assignments: [],
      studentPortals: new Map(),
      rosterStudents: [],
      loading: false,
      error: '',
      ownerId: null,
      season: 'all',
      part: 'all',
      category: 'all',
      freshness: 'all',
      tagFilter: 'all',
      storyTag: '',
      assignedStudent: '',
      query: '',
      activeSlug: null,
      expandedKeys: new Set(),
      outlineOpen: false,
      openCustomKeys: new Set(),
      band: prefs.band,
      showZh: prefs.showZh,
      accent: prefs.accent,
      rate: prefs.rate,
      speakingId: null,
      audioPhase: 'idle',
      // Part 2 simulator timer state
      timerMode: 'full', // 'prep' | 'speak' | 'full'
      timerPhase: 'idle', // 'idle' | 'prep' | 'speak' | 'done'
      timerRemaining: 60,
      timerTotal: 60,
      timerRunning: false,
      timerHandle: 0,
    };

    const tts = createNaturalAudioEngine({
      getPrefs: () => ({ accent: state.accent, rate: state.rate }),
      getClient: () => getClient(),
      getCore: () => coreMod,
      onStateChange: ({ id, phase }) => {
        state.speakingId = id;
        state.audioPhase = phase;
        tts.syncDom(container);
      },
    });

    function stopTimer() {
      if (state.timerHandle) {
        clearInterval(state.timerHandle);
        state.timerHandle = 0;
      }
      state.timerRunning = false;
    }

    function resetTimer(mode = state.timerMode) {
      stopTimer();
      state.timerMode = mode;
      state.timerPhase = 'idle';
      state.timerTotal = mode === 'speak' ? 120 : 60;
      state.timerRemaining = state.timerTotal;
    }

    function updateTimerDom() {
      const clock = container.querySelector('.is-timer-clock');
      const phaseTitle = container.querySelector('.is-timer-phase strong');
      const phaseSub = container.querySelector('.is-timer-phase span');
      const bar = container.querySelector('.is-timer-progress > i');
      if (!clock) return;
      clock.textContent = formatMmSs(state.timerRemaining);
      clock.classList.toggle('prep', state.timerPhase === 'prep');
      clock.classList.toggle('speak', state.timerPhase === 'speak');
      clock.classList.toggle('urgent', state.timerRunning && state.timerRemaining <= 10);
      if (phaseTitle && phaseSub) {
        if (state.timerPhase === 'prep') {
          phaseTitle.textContent = '准备阶段 · 快速列 4 点关键词';
          phaseSub.textContent = state.timerMode === 'full' ? '倒计时结束后自动切换 2 分钟口述' : '1 分钟审题构思';
        } else if (state.timerPhase === 'speak') {
          phaseTitle.textContent = '口述阶段 · 保持流利表达';
          phaseSub.textContent = '目标覆盖全部 4 条 Cue Card 要点（1.5–2 分钟）';
        } else if (state.timerPhase === 'done') {
          phaseTitle.textContent = '本轮模拟已完成';
          phaseSub.textContent = '已自动计入练习次数，可点击重置再来一轮';
        } else {
          phaseTitle.textContent = 'Part 2 考场计时模拟';
          phaseSub.textContent = state.timerMode === 'full'
            ? '1 分钟准备 → 自动进入 2 分钟口述'
            : (state.timerMode === 'prep' ? '1 分钟审题列提纲' : '直接 2 分钟连续陈述');
        }
      }
      if (bar) {
        const pct = state.timerTotal > 0 ? Math.max(0, Math.min(100, ((state.timerTotal - state.timerRemaining) / state.timerTotal) * 100)) : 0;
        bar.style.width = `${pct}%`;
      }
    }

    function startOrPauseTimer(topic) {
      if (state.timerRunning) {
        stopTimer();
        renderBodyOnly();
        return;
      }
      if (state.timerPhase === 'idle' || state.timerPhase === 'done') {
        if (state.timerMode === 'speak') {
          state.timerPhase = 'speak';
          state.timerTotal = 120;
          state.timerRemaining = 120;
        } else {
          state.timerPhase = 'prep';
          state.timerTotal = 60;
          state.timerRemaining = 60;
        }
      }
      state.timerRunning = true;
      state.timerHandle = setInterval(() => {
        state.timerRemaining -= 1;
        if (state.timerRemaining <= 0) {
          if (state.timerMode === 'full' && state.timerPhase === 'prep') {
            playGentleChime();
            state.timerPhase = 'speak';
            state.timerTotal = 120;
            state.timerRemaining = 120;
            updateTimerDom();
            return;
          }
          playGentleChime();
          stopTimer();
          state.timerRemaining = 0;
          state.timerPhase = 'done';
          if (topic) {
            void savePersonalPatch(topic.slug, {
              practice_count: (Number(topic.practice_count) || 0) + 1,
              last_practiced_at: new Date().toISOString(),
            }, { silent: true });
          }
          renderBodyOnly();
          return;
        }
        updateTimerDom();
      }, 1000);
      renderBodyOnly();
    }

    function getClient() {
      return typeof clientGetter === 'function' ? clientGetter() : null;
    }

    function getTopicBySlug(slug) {
      return state.topics.find((t) => t.slug === slug) || null;
    }

    function getAssignmentsForTopic(slug) {
      return state.assignments.filter((a) => a.topic_slug === slug);
    }

    function getAssignmentsForStudent(student) {
      return state.assignments.filter((a) => a.student === student);
    }

    function getAllAssignedSlugSet(student = '') {
      const set = new Set();
      for (const a of state.assignments) {
        if (student && a.student !== student) continue;
        if (a.topic_slug) set.add(a.topic_slug);
      }
      return set;
    }

    function rebuildRosterStudents(profileNames = []) {
      const seen = new Set();
      const out = [];
      const add = (n) => {
        const clean = String(n || '').trim();
        if (!clean || seen.has(clean)) return;
        seen.add(clean);
        out.push(clean);
      };
      for (const a of state.assignments) add(a.student);
      for (const name of state.studentPortals.keys()) add(name);
      for (const n of profileNames) add(n);
      state.rosterStudents = out;
    }

    function getFilteredList() {
      if (!coreMod) return state.topics;
      const assignedSlugs = (state.tagFilter === 'assigned' || state.assignedStudent)
        ? getAllAssignedSlugSet(state.assignedStudent)
        : null;
      return coreMod.filterTopics(state.topics, {
        season: state.season,
        part: state.part,
        category: state.category,
        freshness: state.freshness,
        tagFilter: state.tagFilter,
        storyTag: state.storyTag,
        assignedStudent: state.assignedStudent,
        assignedSlugs,
        onlyActive: state.season === 'all',
        query: state.query,
      });
    }

    async function loadAllData(force = false) {
      if (state.loading && !force) return false;
      await loadCore();
      const client = getClient();
      if (!client) {
        state.error = '请先登录管理员账号后访问私有雅思口语题库。';
        render();
        return false;
      }
      state.loading = true;
      state.error = '';
      if (!state.topics.length) render();
      try {
        const { data: sess } = await withTimeout(client.auth.getSession());
        const uid = sess?.session?.user?.id || null;
        if (!uid) {
          state.error = '请先在左下角登录管理员账号后查看雅思口语题库。';
          state.loading = false;
          render();
          return false;
        }
        state.ownerId = uid;

        const [topicsRes, runsRes, assignsRes, portalsRes, profilesRes] = await Promise.all([
          withTimeout(
            client.from('wayon_ielts_speaking_topics')
              .select('*')
              .order('part', { ascending: true })
              .order('sort_order', { ascending: true })
              .order('slug', { ascending: true })
          ),
          withTimeout(
            client.from('wayon_ielts_speaking_sync_runs')
              .select('*')
              .order('synced_at', { ascending: false })
              .limit(5)
          ),
          withTimeout(
            client.from('wayon_speaking_assignments')
              .select('*')
              .order('assigned_at', { ascending: false })
          ).catch(() => ({ data: [], error: null })),
          withTimeout(
            client.from('wayon_student_portals')
              .select('student, code, title')
              .order('student', { ascending: true })
          ).catch(() => ({ data: [], error: null })),
          withTimeout(
            client.from('wayon_student_profiles')
              .select('name, status')
              .order('name', { ascending: true })
          ).catch(() => ({ data: [], error: null })),
        ]);
        if (topicsRes.error) throw new Error(topicsRes.error.message || '读取口语题库失败');
        state.topics = Array.isArray(topicsRes.data) ? topicsRes.data : [];
        state.syncRuns = Array.isArray(runsRes.data) ? runsRes.data : [];
        state.assignments = Array.isArray(assignsRes?.data) ? assignsRes.data : [];

        state.studentPortals = new Map();
        for (const row of (Array.isArray(portalsRes?.data) ? portalsRes.data : [])) {
          if (row?.student && row?.code) {
            state.studentPortals.set(String(row.student).trim(), {
              code: String(row.code).trim(),
              title: String(row.title || '每日积累').trim(),
            });
          }
        }
        const profileNames = (Array.isArray(profilesRes?.data) ? profilesRes.data : [])
          .filter((r) => !r?.status || r.status === 'active')
          .map((r) => r?.name);
        rebuildRosterStudents(profileNames);

        // Default season to the latest available season on first load
        const seasons = coreMod.extractSeasons(state.topics);
        if (state.season === 'all' && seasons.length && !force) {
          state.season = seasons[0];
        }
        if (headerSeason) {
          headerSeason.textContent = seasons.length
            ? `${coreMod.formatSeasonLabel(seasons[0])} · 共 ${state.topics.filter((t) => t.is_active !== false).length} 题`
            : '';
        }
        state.loading = false;
        render();
        return true;
      } catch (err) {
        state.loading = false;
        state.error = String(err?.message || err || '读取口语题库失败');
        render();
        return false;
      }
    }

    async function ensureStudentPortal(student) {
      const cleanStudent = String(student || '').trim().slice(0, 80);
      if (!cleanStudent) throw new Error('请输入学生姓名');
      const cached = state.studentPortals.get(cleanStudent);
      if (cached?.code) return cached;

      const client = getClient();
      if (!client) throw new Error('请先登录管理员账号');

      const found = await withTimeout(
        client.from('wayon_student_portals')
          .select('code, title')
          .eq('student', cleanStudent)
          .maybeSingle()
      );
      if (!found.error && found.data?.code) {
        const entry = { code: found.data.code, title: found.data.title || '每日积累' };
        state.studentPortals.set(cleanStudent, entry);
        return entry;
      }

      let lastErr = found.error;
      for (let attempt = 0; attempt < 4; attempt++) {
        const candidate = coreMod.generatePortalCode(12);
        const ins = await withTimeout(
          client.from('wayon_student_portals')
            .insert({ student: cleanStudent, code: candidate, title: '每日积累' })
            .select('code, title')
            .single()
        );
        if (!ins.error && ins.data?.code) {
          const entry = { code: ins.data.code, title: ins.data.title || '每日积累' };
          state.studentPortals.set(cleanStudent, entry);
          return entry;
        }
        lastErr = ins.error;
        if (String(ins.error?.code || '') === '23505') {
          const raced = await withTimeout(
            client.from('wayon_student_portals')
              .select('code, title')
              .eq('student', cleanStudent)
              .maybeSingle()
          );
          if (!raced.error && raced.data?.code) {
            const entry = { code: raced.data.code, title: raced.data.title || '每日积累' };
            state.studentPortals.set(cleanStudent, entry);
            return entry;
          }
        }
      }
      throw new Error(lastErr?.message || '生成学生常驻链接失败');
    }

    async function copyStudentSpeakingLink(student) {
      try {
        const portal = await ensureStudentPortal(student);
        const url = coreMod.buildStudentSpeakingPortalUrl(portal.code);
        await copyText(url, `已复制「${student}」的口语学习链接，直接发微信即可！`);
        return url;
      } catch (err) {
        showToast('获取学生链接失败：' + (err?.message || err), true);
        return '';
      }
    }

    async function assignTopicToStudent({ slug, student, show_answers = false, answer_band = 'both', show_zh = true, teacher_note = '' }) {
      const cleanStudent = String(student || '').trim().slice(0, 80);
      if (!cleanStudent) throw new Error('请选择或输入学生姓名');
      const client = getClient();
      if (!client || !state.ownerId) throw new Error('请先登录管理员账号');

      const portal = await ensureStudentPortal(cleanStudent);
      const row = {
        owner_id: state.ownerId,
        student: cleanStudent,
        topic_slug: slug,
        show_answers: Boolean(show_answers),
        answer_band: ['65', '80', 'both'].includes(answer_band) ? answer_band : 'both',
        show_zh: show_zh !== false,
        teacher_note: String(teacher_note || '').trim().slice(0, 1000),
      };
      const { data, error } = await withTimeout(
        client.from('wayon_speaking_assignments')
          .upsert(row, { onConflict: 'owner_id,student,topic_slug' })
          .select('*')
          .single()
      );
      if (error || !data) throw new Error(error?.message || '分配失败');

      const idx = state.assignments.findIndex((a) => a.student === cleanStudent && a.topic_slug === slug);
      if (idx >= 0) state.assignments[idx] = data;
      else state.assignments.unshift(data);
      rebuildRosterStudents(state.rosterStudents);
      renderBodyOnly();
      return { assignment: data, portalUrl: coreMod.buildStudentSpeakingPortalUrl(portal.code) };
    }

    async function updateSpeakingAssignment(id, patch, { silent = false } = {}) {
      const idx = state.assignments.findIndex((a) => a.id === id);
      if (idx < 0) return false;
      const prev = state.assignments[idx];
      const next = { ...prev, ...patch };
      state.assignments[idx] = next;
      renderBodyOnly();

      const client = getClient();
      if (!client) return false;
      try {
        const dbPatch = {};
        for (const k of ['show_answers', 'answer_band', 'show_zh', 'teacher_note']) {
          if (patch[k] !== undefined) dbPatch[k] = next[k];
        }
        const { data, error } = await withTimeout(
          client.from('wayon_speaking_assignments')
            .update(dbPatch)
            .eq('id', id)
            .select('*')
            .single()
        );
        if (error) throw new Error(error.message || '更新开关失败');
        if (data) state.assignments[idx] = data;
        if (!silent) {
          if (patch.show_answers !== undefined) {
            showToast(patch.show_answers ? `已为「${prev.student}」开启参考范文` : `已为「${prev.student}」关闭参考范文（仅显示题目）`);
          } else {
            showToast('已更新学生口语设置');
          }
        }
        return true;
      } catch (err) {
        state.assignments[idx] = prev;
        renderBodyOnly();
        showToast('更新失败：' + (err?.message || err), true);
        return false;
      }
    }

    async function removeSpeakingAssignment(id) {
      const idx = state.assignments.findIndex((a) => a.id === id);
      if (idx < 0) return false;
      const prev = state.assignments[idx];
      state.assignments.splice(idx, 1);
      if (state.assignedStudent && !state.assignments.some((a) => a.student === state.assignedStudent)) {
        state.assignedStudent = '';
      }
      renderBodyOnly();

      const client = getClient();
      if (!client) return false;
      try {
        const { error } = await withTimeout(
          client.from('wayon_speaking_assignments').delete().eq('id', id)
        );
        if (error) throw new Error(error.message || '取消分配失败');
        showToast(`已取消「${prev.student}」的该口语分配`);
        return true;
      } catch (err) {
        state.assignments.splice(idx, 0, prev);
        renderBodyOnly();
        showToast('取消分配失败：' + (err?.message || err), true);
        return false;
      }
    }

    function openAssignTopicDialog(topic) {
      if (!topic) return;
      document.querySelectorAll('dialog.is-dialog').forEach((d) => d.remove());
      const dlg = make('dialog', 'is-dialog');
      attachLightDismiss(dlg);

      const head = make('div', 'is-dialog-head');
      head.append(
        make('h3', '', `分配口语给学生 · ${topic.title_zh || topic.title_en}`),
        makeIconBtn('is-icon-btn sm', SVG.close, () => dlg.close(), '关闭')
      );

      const body = make('div', 'is-dialog-body');
      let draftShowAnswers = false;
      let draftBand = 'both';
      let draftShowZh = true;

      const renderDialogContent = () => {
        body.textContent = '';
        const existing = getAssignmentsForTopic(topic.slug);
        const assignedSet = new Set(existing.map((a) => a.student));

        // 1. Add / Assign form box
        const box = make('div', 'is-assign-card-box');
        const subTitle = make('div', 'is-sec-title');
        subTitle.style.margin = '0';
        subTitle.append(
          make('span', '', '新增分配'),
          make('small', '', '自动同步进学生「每日积累」常驻链接的「口语」分栏')
        );
        box.append(subTitle);

        const stuInput = make('input', 'is-input');
        stuInput.placeholder = '输入或点选下方学生姓名（如：汪梓培）';
        stuInput.autocomplete = 'off';
        const dlId = 'is-assign-students-datalist';
        let dl = document.getElementById(dlId);
        if (!dl) {
          dl = make('datalist');
          dl.id = dlId;
          document.body.append(dl);
        }
        dl.textContent = '';
        state.rosterStudents.forEach((name) => {
          const o = make('option');
          o.value = name;
          dl.append(o);
        });
        stuInput.setAttribute('list', dlId);
        box.append(stuInput);

        const candidates = state.rosterStudents.filter((n) => !assignedSet.has(n)).slice(0, 14);
        if (candidates.length) {
          const qPills = make('div', 'is-assign-quick-pills');
          candidates.forEach((name) => {
            const p = make('button', 'is-pill sub', name);
            p.type = 'button';
            p.addEventListener('click', () => {
              stuInput.value = name;
              stuInput.focus();
            });
            qPills.append(p);
          });
          box.append(qPills);
        }

        // Answer toggle switch + band selector
        const optRow = make('div', 'is-assign-row-inline');
        const swWrap = make('label', 'is-switch-label');
        const swBtn = make('button', `is-switch${draftShowAnswers ? ' on' : ''}`);
        swBtn.type = 'button';
        swBtn.setAttribute('role', 'switch');
        swBtn.setAttribute('aria-checked', String(draftShowAnswers));
        const swTxt = make('span', '', draftShowAnswers ? '显示参考范文：开' : '显示参考范文：关（仅给题目）');
        swBtn.addEventListener('click', () => {
          draftShowAnswers = !draftShowAnswers;
          swBtn.classList.toggle('on', draftShowAnswers);
          swBtn.setAttribute('aria-checked', String(draftShowAnswers));
          swTxt.textContent = draftShowAnswers ? '显示参考范文：开' : '显示参考范文：关（仅给题目）';
          bandSel.hidden = !draftShowAnswers;
        });
        swWrap.append(swBtn, swTxt);

        const rightOpts = make('div', 'is-bar-right');
        const bandSel = make('select', 'is-select');
        bandSel.style.height = '28px';
        bandSel.style.fontSize = '12px';
        bandSel.hidden = !draftShowAnswers;
        [['both', '6.5 / 8.0 双档'], ['65', '仅 Band 6.5'], ['80', '仅 Band 8.0']].forEach(([v, lbl]) => {
          const o = make('option', '', lbl);
          o.value = v;
          if (draftBand === v) o.selected = true;
          bandSel.append(o);
        });
        bandSel.addEventListener('change', () => { draftBand = bandSel.value; });

        const zhToggle = make('button', `is-pill sub${draftShowZh ? ' on' : ''}`, draftShowZh ? '含中文大意' : '纯英文');
        zhToggle.type = 'button';
        zhToggle.addEventListener('click', () => {
          draftShowZh = !draftShowZh;
          zhToggle.classList.toggle('on', draftShowZh);
          zhToggle.textContent = draftShowZh ? '含中文大意' : '纯英文';
        });
        rightOpts.append(bandSel, zhToggle);
        optRow.append(swWrap, rightOpts);
        box.append(optRow);

        const noteInp = make('input', 'is-input');
        noteInp.placeholder = '给该生的可选提示（如：先脱稿录音再看范文，可留空）';
        box.append(noteInp);

        const submitRow = make('div', 'is-assign-row-inline');
        submitRow.style.justifyContent = 'flex-end';
        const assignBtn = makeBtn('is-btn sm pri', '分配并复制学生链接', async () => {
          const targetName = stuInput.value.trim();
          if (!targetName) {
            showToast('请先输入或点选学生姓名', true);
            stuInput.focus();
            return;
          }
          assignBtn.disabled = true;
          try {
            const { portalUrl } = await assignTopicToStudent({
              slug: topic.slug,
              student: targetName,
              show_answers: draftShowAnswers,
              answer_band: draftBand,
              show_zh: draftShowZh,
              teacher_note: noteInp.value,
            });
            await copyText(portalUrl, `已分配给「${targetName}」并复制其口语链接！`);
            renderDialogContent();
          } catch (err) {
            assignBtn.disabled = false;
            showToast('分配失败：' + (err?.message || err), true);
          }
        });
        const assignOnlyBtn = makeBtn('is-btn sm', '仅分配', async () => {
          const targetName = stuInput.value.trim();
          if (!targetName) {
            showToast('请先输入或点选学生姓名', true);
            stuInput.focus();
            return;
          }
          assignOnlyBtn.disabled = true;
          try {
            await assignTopicToStudent({
              slug: topic.slug,
              student: targetName,
              show_answers: draftShowAnswers,
              answer_band: draftBand,
              show_zh: draftShowZh,
              teacher_note: noteInp.value,
            });
            showToast(`已将本话题分配给「${targetName}」`);
            renderDialogContent();
          } catch (err) {
            assignOnlyBtn.disabled = false;
            showToast('分配失败：' + (err?.message || err), true);
          }
        });
        submitRow.append(assignOnlyBtn, assignBtn);
        box.append(submitRow);
        body.append(box);

        // 2. Currently assigned students list with live ON/OFF answer switches
        const listHd = make('div', 'is-sec-title');
        listHd.append(
          make('span', '', `已分配学生（${existing.length} 人）`),
          make('small', '', '随时切换「有范文 / 仅题目」，学生刷新链接即时生效')
        );
        body.append(listHd);

        if (!existing.length) {
          const hint = make('div', 'is-header-sub', '暂未分配给任何学生。上方选定学生即可分配并获取直达口语分栏的链接。');
          hint.style.padding = '6px 2px';
          body.append(hint);
        } else {
          const listEl = make('div', 'is-assign-list');
          existing.forEach((a) => {
            const row = make('div', 'is-assign-item');
            const info = make('div', 'is-assign-item-info');
            info.append(
              make('strong', '', a.student),
              make('span', '', a.show_answers
                ? `有范文（${a.answer_band === '65' ? '仅 6.5' : (a.answer_band === '80' ? '仅 8.0' : '6.5/8.0 双档')}）${a.teacher_note ? ' · ' + a.teacher_note : ''}`
                : `仅显示题目（学生不可见范文）${a.teacher_note ? ' · ' + a.teacher_note : ''}`)
            );

            const ctrls = make('div', 'is-assign-item-ctrls');
            const swLbl = make('label', 'is-switch-label');
            const rowSw = make('button', `is-switch${a.show_answers ? ' on' : ''}`);
            rowSw.type = 'button';
            rowSw.setAttribute('role', 'switch');
            rowSw.setAttribute('aria-checked', String(Boolean(a.show_answers)));
            rowSw.title = a.show_answers ? '点击关闭参考范文（仅给题目）' : '点击开启参考范文';
            rowSw.addEventListener('click', async () => {
              await updateSpeakingAssignment(a.id, { show_answers: !a.show_answers });
              renderDialogContent();
            });
            swLbl.append(rowSw, make('span', '', a.show_answers ? '有范文' : '无范文'));
            ctrls.append(swLbl);

            if (a.show_answers) {
              const bSel = make('select', 'is-select');
              bSel.style.height = '26px';
              bSel.style.fontSize = '11.5px';
              [['both', '双档'], ['65', '仅6.5'], ['80', '仅8.0']].forEach(([v, lbl]) => {
                const o = make('option', '', lbl);
                o.value = v;
                if ((a.answer_band || 'both') === v) o.selected = true;
                bSel.append(o);
              });
              bSel.addEventListener('change', async () => {
                await updateSpeakingAssignment(a.id, { answer_band: bSel.value });
                renderDialogContent();
              });
              ctrls.append(bSel);
            }

            ctrls.append(
              makeIconBtn('is-icon-btn sm', SVG.link, () => void copyStudentSpeakingLink(a.student), `复制「${a.student}」的口语学习链接`),
              makeIconBtn('is-icon-btn sm', SVG.trash, async () => {
                await removeSpeakingAssignment(a.id);
                renderDialogContent();
              }, `取消分配给「${a.student}」`)
            );

            row.append(info, ctrls);
            listEl.append(row);
          });
          body.append(listEl);
        }
      };

      renderDialogContent();

      const foot = make('div', 'is-dialog-foot');
      foot.append(makeBtn('is-btn sm pri', '完成', () => dlg.close()));
      dlg.append(head, body, foot);
      document.body.append(dlg);
      dlg.showModal();
    }

    function openStudentManagerDialog(student) {
      if (!student) return;
      document.querySelectorAll('dialog.is-dialog').forEach((d) => d.remove());
      const dlg = make('dialog', 'is-dialog');
      attachLightDismiss(dlg);

      const head = make('div', 'is-dialog-head');
      head.append(
        make('h3', '', `管理学生口语清单 · ${student}`),
        makeIconBtn('is-icon-btn sm', SVG.close, () => dlg.close(), '关闭')
      );

      const body = make('div', 'is-dialog-body');

      const renderMgr = () => {
        body.textContent = '';
        const list = getAssignmentsForStudent(student);
        const portal = state.studentPortals.get(student);
        const portalUrl = portal?.code ? coreMod.buildStudentSpeakingPortalUrl(portal.code) : '';

        const linkBar = make('div', 'is-assign-link-bar');
        linkBar.append(
          make('span', 'is-assign-link-url', portalUrl || '点击右侧自动生成该生「每日积累 · 口语」常驻链接')
        );
        const lActs = make('div', 'is-bar-right');
        lActs.append(makeBtn('is-btn sm pri', '复制学生链接', async () => {
          const url = await copyStudentSpeakingLink(student);
          if (url && !portalUrl) renderMgr();
        }));
        if (portalUrl) {
          lActs.append(makeIconLink('is-icon-btn sm', portalUrl, SVG.external, '新窗口预览学生看到的口语页面'));
        }
        linkBar.append(lActs);
        body.append(linkBar);

        const bulkRow = make('div', 'is-assign-row-inline');
        bulkRow.append(make('span', 'is-sec-title', `已分配 ${list.length} 道口语话题`));
        if (list.length) {
          const bulkBtns = make('div', 'is-bar-right');
          bulkBtns.append(
            makeBtn('is-btn sm ghost', '全部开范文', async () => {
              await Promise.all(list.filter((a) => !a.show_answers).map((a) => updateSpeakingAssignment(a.id, { show_answers: true }, { silent: true })));
              showToast(`已为「${student}」全部开启参考范文`);
              renderMgr();
            }),
            makeBtn('is-btn sm ghost', '全部仅题目', async () => {
              await Promise.all(list.filter((a) => a.show_answers).map((a) => updateSpeakingAssignment(a.id, { show_answers: false }, { silent: true })));
              showToast(`已为「${student}」全部关闭参考范文`);
              renderMgr();
            })
          );
          bulkRow.append(bulkBtns);
        }
        body.append(bulkRow);

        if (!list.length) {
          body.append(make('div', 'is-header-sub', '该生当前没有已分配的口语话题。'));
        } else {
          const listEl = make('div', 'is-assign-list');
          list.forEach((a) => {
            const topic = getTopicBySlug(a.topic_slug);
            const row = make('div', 'is-assign-item');
            const info = make('div', 'is-assign-item-info');
            info.append(
              make('strong', '', topic ? `${topic.title_en} ${topic.title_zh}` : a.topic_slug),
              make('span', '', topic ? `${topic.part === 'part1' ? 'Part 1' : 'Part 2 & 3'} · ${topic.category}` : '')
            );

            const ctrls = make('div', 'is-assign-item-ctrls');
            const swLbl = make('label', 'is-switch-label');
            const rowSw = make('button', `is-switch${a.show_answers ? ' on' : ''}`);
            rowSw.type = 'button';
            rowSw.setAttribute('role', 'switch');
            rowSw.setAttribute('aria-checked', String(Boolean(a.show_answers)));
            rowSw.addEventListener('click', async () => {
              await updateSpeakingAssignment(a.id, { show_answers: !a.show_answers });
              renderMgr();
            });
            swLbl.append(rowSw, make('span', '', a.show_answers ? '有范文' : '无范文'));
            ctrls.append(swLbl);

            if (a.show_answers) {
              const bSel = make('select', 'is-select');
              bSel.style.height = '26px';
              bSel.style.fontSize = '11.5px';
              [['both', '双档'], ['65', '仅6.5'], ['80', '仅8.0']].forEach(([v, lbl]) => {
                const o = make('option', '', lbl);
                o.value = v;
                if ((a.answer_band || 'both') === v) o.selected = true;
                bSel.append(o);
              });
              bSel.addEventListener('change', async () => {
                await updateSpeakingAssignment(a.id, { answer_band: bSel.value });
                renderMgr();
              });
              ctrls.append(bSel);
            }

            ctrls.append(
              makeIconBtn('is-icon-btn sm', SVG.trash, async () => {
                await removeSpeakingAssignment(a.id);
                renderMgr();
              }, '取消分配')
            );
            row.append(info, ctrls);
            listEl.append(row);
          });
          body.append(listEl);
        }
      };

      renderMgr();

      const foot = make('div', 'is-dialog-foot');
      foot.append(makeBtn('is-btn sm pri', '完成', () => dlg.close()));
      dlg.append(head, body, foot);
      document.body.append(dlg);
      dlg.showModal();
    }

    async function savePersonalPatch(slug, patch, { silent = false } = {}) {
      const idx = state.topics.findIndex((t) => t.slug === slug);
      if (idx < 0) return false;
      const prev = state.topics[idx];
      const next = coreMod.mergePersonalPatch(prev, patch);
      state.topics[idx] = next;
      renderBodyOnly();

      const client = getClient();
      if (!client) return false;
      try {
        const dbPayload = {};
        for (const k of ['study_status', 'is_starred', 'is_high_freq', 'story_tags', 'custom_answers', 'teaching_notes', 'practice_count', 'last_practiced_at']) {
          if (patch[k] !== undefined) dbPayload[k] = next[k];
        }
        const { error } = await withTimeout(
          client.from('wayon_ielts_speaking_topics')
            .update(dbPayload)
            .eq('slug', slug)
        );
        if (error) throw new Error(error.message || '保存失败');
        if (!silent) showToast('已保存到云端');
        return true;
      } catch (err) {
        state.topics[idx] = prev;
        renderBodyOnly();
        showToast('云端保存失败：' + (err?.message || err), true);
        return false;
      }
    }

    async function upsertTopicsToCloud(rawList) {
      const client = getClient();
      if (!client || !state.ownerId) {
        showToast('请先登录管理员账号', true);
        return;
      }
      const seasons = coreMod.extractSeasons(state.topics);
      const defSeason = seasons[0] || '2026-09-12';
      const rows = rawList.map((item) => ({
        ...coreMod.normalizeTopicDraft(item, defSeason),
        owner_id: state.ownerId,
        last_synced_at: new Date().toISOString(),
      }));
      for (let i = 0; i < rows.length; i += 20) {
        const chunk = rows.slice(i, i + 20);
        const { error } = await withTimeout(
          client.from('wayon_ielts_speaking_topics').upsert(chunk, { onConflict: 'owner_id,slug' })
        );
        if (error) throw new Error(error.message || '写入云端失败');
      }
      await loadAllData(true);
    }

    async function deleteTopic(topic) {
      if (!topic) return;
      if (!globalThis.confirm(`确定删除话题「${topic.title_zh || topic.title_en}」吗？此操作不可撤销。`)) return;
      const client = getClient();
      if (!client) return;
      try {
        const { error } = await withTimeout(
          client.from('wayon_ielts_speaking_topics').delete().eq('slug', topic.slug)
        );
        if (error) throw new Error(error.message);
        state.topics = state.topics.filter((t) => t.slug !== topic.slug);
        if (state.activeSlug === topic.slug) state.activeSlug = null;
        showToast('已删除话题');
        render();
      } catch (err) {
        showToast('删除失败：' + (err?.message || err), true);
      }
    }

    function openPrintWindow(topics, title) {
      const html = coreMod.buildPrintableCardHtml(topics, {
        band: state.band,
        includeZh: state.showZh,
        includeNotes: true,
        docTitle: title,
      });
      const win = globalThis.open('', '_blank');
      if (!win) {
        showToast('浏览器拦截了打印窗口，请允许弹窗后重试', true);
        return;
      }
      win.document.open();
      win.document.write(html);
      win.document.close();
    }

    function openTopicEditorDialog(existingTopic = null) {
      document.querySelectorAll('dialog.is-dialog').forEach((d) => d.remove());
      const dlg = make('dialog', 'is-dialog');
      attachLightDismiss(dlg);

      const isEdit = Boolean(existingTopic);
      const seasons = coreMod.extractSeasons(state.topics);
      const defaultSeason = existingTopic?.season || seasons[0] || '2026-09-12';

      const head = make('div', 'is-dialog-head');
      head.append(
        make('h3', '', isEdit ? `编辑话题 · ${existingTopic.title_zh || existingTopic.title_en}` : '新增雅思口语话题'),
        makeIconBtn('is-icon-btn sm', SVG.close, () => dlg.close(), '关闭')
      );

      const body = make('div', 'is-dialog-body');
      const formGrid = make('div', 'is-form-grid');

      const partSel = make('select', 'is-input');
      [['part2_3', 'Part 2 & 3 话题卡'], ['part1', 'Part 1 日常话题']].forEach(([v, lbl]) => {
        const o = make('option', '', lbl);
        o.value = v;
        if ((existingTopic?.part || 'part2_3') === v) o.selected = true;
        partSel.append(o);
      });

      const catSel = make('select', 'is-input');
      const fillCats = (part, selectedCat) => {
        catSel.textContent = '';
        const list = part === 'part1' ? coreMod.PART1_CATEGORIES : coreMod.PART2_CATEGORIES;
        list.forEach((c) => {
          const o = make('option', '', c);
          o.value = c;
          if (c === selectedCat) o.selected = true;
          catSel.append(o);
        });
      };
      fillCats(partSel.value, existingTopic?.category);
      partSel.addEventListener('change', () => fillCats(partSel.value, ''));

      const seasonInp = make('input', 'is-input');
      seasonInp.value = defaultSeason;
      seasonInp.placeholder = '2026-09-12';

      const tagSel = make('select', 'is-input');
      [['new', '本季新题'], ['retained', '保留旧题'], ['evergreen', '万年必考']].forEach(([v, lbl]) => {
        const o = make('option', '', lbl);
        o.value = v;
        const cur = existingTopic?.is_evergreen ? 'evergreen' : (existingTopic?.is_new ? 'new' : 'retained');
        if (v === (isEdit ? cur : 'new')) o.selected = true;
        tagSel.append(o);
      });

      const titleZhInp = make('input', 'is-input');
      titleZhInp.value = existingTopic?.title_zh || '';
      titleZhInp.placeholder = '如：有条理的人';

      const titleEnInp = make('input', 'is-input');
      titleEnInp.value = existingTopic?.title_en || '';
      titleEnInp.placeholder = 'e.g. A very organized person';

      const jsonArea = make('textarea', 'is-textarea');
      jsonArea.style.minHeight = '210px';
      jsonArea.style.fontFamily = 'ui-monospace, SFMono-Regular, Menlo, monospace';
      jsonArea.style.fontSize = '12px';
      const initialContent = isEdit
        ? (existingTopic.part === 'part1'
          ? { questions: existingTopic.questions || [] }
          : {
            cue_card: existingTopic.cue_card || { prompt: '', prompt_zh: '', bullets: [] },
            part2_answers: existingTopic.part2_answers || { band65: '', band65_zh: '', band80: '', band80_zh: '', outline: [], phrases: [] },
            part3_questions: existingTopic.part3_questions || [],
          })
        : {
          cue_card: {
            prompt: 'Describe ...',
            prompt_zh: '描述……',
            bullets: ['What/Who it is', 'When/Where ...', 'What happened', 'And explain how you felt about it'],
          },
          part2_answers: {
            band65: '',
            band65_zh: '',
            band80: '',
            band80_zh: '',
            outline: ['开场定位', '核心细节', '具体感受'],
            phrases: [{ en: '', zh: '' }],
          },
          part3_questions: [
            { id: 'p3-1', q: '', q_zh: '', band65: '', band65_zh: '', band80: '', band80_zh: '', phrases: [] },
          ],
        };
      jsonArea.value = JSON.stringify(initialContent, null, 2);

      const mkField = (label, el, full = false) => {
        const f = make('div', `is-field${full ? ' full' : ''}`);
        f.append(make('label', '', label), el);
        return f;
      };
      formGrid.append(
        mkField('部分 (Part)', partSel),
        mkField('分类', catSel),
        mkField('题季 (YYYY-01-04 / 05-08 / 09-12)', seasonInp),
        mkField('题型标记', tagSel),
        mkField('中文标题', titleZhInp),
        mkField('英文标题', titleEnInp),
        mkField('题面与双档范文 JSON（Part 1 含 questions；Part 2&3 含 cue_card / part2_answers / part3_questions）', jsonArea, true)
      );
      body.append(formGrid);

      const foot = make('div', 'is-dialog-foot');
      if (isEdit) {
        foot.append(makeBtn('is-btn sm danger', '删除话题', () => {
          dlg.close();
          void deleteTopic(existingTopic);
        }));
      }
      const saveBtn = makeBtn('is-btn sm pri', '保存到云端', async () => {
        try {
          const parsed = JSON.parse(jsonArea.value);
          const draft = {
            ...(existingTopic || {}),
            slug: existingTopic?.slug || coreMod.slugifyTopic(partSel.value, titleEnInp.value),
            part: partSel.value,
            category: catSel.value,
            season: seasonInp.value.trim(),
            is_new: tagSel.value === 'new',
            is_evergreen: tagSel.value === 'evergreen',
            title_zh: titleZhInp.value.trim(),
            title_en: titleEnInp.value.trim(),
            ...parsed,
          };
          saveBtn.disabled = true;
          await upsertTopicsToCloud([draft]);
          dlg.close();
          showToast(isEdit ? '话题已更新' : '新话题已入库');
        } catch (err) {
          saveBtn.disabled = false;
          showToast('保存失败：' + (err?.message || err), true);
        }
      });
      foot.append(makeBtn('is-btn sm ghost', '取消', () => dlg.close()), saveBtn);
      dlg.append(head, body, foot);
      document.body.append(dlg);
      dlg.showModal();
    }

    async function handleJsonImport(files) {
      if (!files?.length) return;
      try {
        const merged = [];
        for (const f of files) {
          const parsed = JSON.parse(await f.text());
          const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.topics) ? parsed.topics : [parsed]);
          merged.push(...list);
        }
        await upsertTopicsToCloud(merged);
        showToast(`已成功导入 ${merged.length} 个口语话题`);
      } catch (err) {
        showToast('导入失败：' + (err?.message || err), true);
      }
    }

    function openTopic(slug) {
      tts.stop();
      stopTimer();
      resetTimer('full');
      state.activeSlug = slug;
      state.expandedKeys.clear();
      state.outlineOpen = false;
      state.openCustomKeys.clear();
      render();
      if (isStandalone) {
        const url = new URL(window.location.href);
        url.searchParams.set('topic', slug);
        history.replaceState(null, '', url.toString());
      }
    }

    function backToCatalog() {
      tts.stop();
      stopTimer();
      state.activeSlug = null;
      state.expandedKeys.clear();
      state.outlineOpen = false;
      render();
      if (isStandalone) {
        const url = new URL(window.location.href);
        url.searchParams.delete('topic');
        history.replaceState(null, '', url.toString());
      }
    }

    function getAllExpandableKeys(topic) {
      if (!topic) return [];
      if (topic.part === 'part1') {
        return (topic.questions || []).map((q) => `p1:${q.id}`);
      }
      return ['part2', ...(topic.part3_questions || []).map((q) => `p3:${q.id}`)];
    }

    function makeAudioBtn(ttsId, text, tip, opts = {}) {
      const isMatch = state.speakingId === ttsId;
      const isLoading = isMatch && state.audioPhase === 'loading';
      const isPlaying = isMatch && state.audioPhase === 'playing';
      const cls = `is-icon-btn sm${isLoading ? ' loading' : (isPlaying ? ' speaking' : '')}`;
      const svg = isLoading ? SVG.spinner : (isPlaying ? SVG.stop : SVG.speaker);
      const btn = makeIconBtn(cls, svg, () => tts.toggle(ttsId, text, opts), tip);
      btn.dataset.ttsId = ttsId;
      return btn;
    }

    function makeExpandBtn(isOpen, openLabel, closeLabel, onClick) {
      const btn = make('button', `is-expand-btn${isOpen ? ' open' : ''}`);
      btn.type = 'button';
      btn.setAttribute('aria-expanded', String(Boolean(isOpen)));
      btn.append(make('span', '', isOpen ? closeLabel : openLabel));
      const ic = make('span', 'is-ic');
      ic.innerHTML = SVG.chevron;
      btn.append(ic);
      btn.addEventListener('click', onClick);
      return btn;
    }

    function renderDualBandAnswerBlock({ answerObj, ttsPrefix, customKey, topic, labelSuffix = '' }) {
      const wrap = make('div', 'is-qa-body-inner');
      wrap.style.cssText = 'display:flex;flex-direction:column;gap:10px';

      const grid = make('div', `is-ans-grid${state.band === 'both' ? ' dual' : ''}`);
      const makeBandBox = (bandKey, title, badgeCls, text, zhText) => {
        if (!text) return null;
        const box = make('div', `is-ans-box ${badgeCls}`);
        const hd = make('div', 'is-ans-box-head');
        hd.append(make('span', `is-band-badge ${badgeCls}`, title));

        const acts = make('div', 'is-card-quick');
        const ttsId = `${ttsPrefix}:${bandKey}`;
        const speakBtn = makeAudioBtn(ttsId, text, `真人朗读 ${title}${labelSuffix}`);
        const copyBtn = makeIconBtn('is-icon-btn sm', SVG.copy, () => void copyText(text, `已复制 ${title}`), `复制 ${title}`);
        acts.append(speakBtn, copyBtn);
        hd.append(acts);

        box.append(hd, make('p', 'is-ans-text', text));
        if (state.showZh && zhText) {
          box.append(make('p', 'is-ans-zh', zhText));
        }
        return box;
      };

      if (state.band === '65' || state.band === 'both') {
        const b65 = makeBandBox('65', 'Band 6.5 稳妥版', 'b65', answerObj?.band65, answerObj?.band65_zh);
        if (b65) grid.append(b65);
      }
      if (state.band === '80' || state.band === 'both') {
        const b80 = makeBandBox('80', 'Band 8.0 高分版', 'b80', answerObj?.band80, answerObj?.band80_zh);
        if (b80) grid.append(b80);
      }
      wrap.append(grid);

      // Highlight phrases (instant real-human pronunciation)
      const phrases = Array.isArray(answerObj?.phrases) ? answerObj.phrases : [];
      if (phrases.length) {
        const pRow = make('div', 'is-phrases');
        phrases.forEach((ph, pi) => {
          const phId = `${ttsPrefix}:ph:${pi}`;
          const active = state.speakingId === phId && state.audioPhase !== 'idle';
          const chip = make('button', `is-phrase-chip${active ? ' speaking' : ''}`);
          chip.type = 'button';
          chip.dataset.ttsId = phId;
          chip.dataset.tip = '点击标准朗读该高分表达';
          chip.title = '点击标准朗读该高分表达';
          chip.append(make('b', '', ph.en));
          if (ph.zh) chip.append(make('span', '', ph.zh));
          chip.addEventListener('click', () => tts.toggle(phId, ph.en, { preferYoudao: true }));
          pRow.append(chip);
        });
        wrap.append(pRow);
      }

      // Compact personal custom answer toggle / editor
      const savedCustom = String(topic.custom_answers?.[customKey] || '');
      const isEditing = state.openCustomKeys.has(customKey);
      if (!savedCustom && !isEditing) {
        const row = make('div', 'is-custom-toggle-row');
        row.append(makeBtn('is-btn sm ghost', '+ 写自定义答案', () => {
          state.openCustomKeys.add(customKey);
          renderBodyOnly();
        }));
        wrap.append(row);
      } else {
        const customBox = make('div', 'is-custom-box');
        const cHead = make('div', 'is-custom-head');
        cHead.append(make('span', '', '我的自定义答案 / 课堂改写版'));
        const cActs = make('div', 'is-card-quick');
        if (savedCustom && !isEditing) {
          cActs.append(
            makeAudioBtn(`${ttsPrefix}:custom`, savedCustom, '真人朗读我的自定义答案'),
            makeIconBtn('is-icon-btn sm', SVG.copy, () => void copyText(savedCustom, '已复制自定义答案'), '复制自定义答案')
          );
        }
        cActs.append(makeBtn('is-btn sm ghost', isEditing ? '收起' : '编辑', () => {
          if (isEditing) state.openCustomKeys.delete(customKey);
          else state.openCustomKeys.add(customKey);
          renderBodyOnly();
        }));
        cHead.append(cActs);
        customBox.append(cHead);

        if (isEditing) {
          const ta = make('textarea', 'is-textarea');
          ta.value = savedCustom;
          ta.placeholder = '输入你自己的英文参考稿、学生定制版素材或课堂改写句…';
          const saveRow = make('div', 'is-bar-right');
          saveRow.style.justifyContent = 'flex-end';
          saveRow.append(
            makeBtn('is-btn sm ghost', '取消', () => {
              state.openCustomKeys.delete(customKey);
              renderBodyOnly();
            }),
            makeBtn('is-btn sm pri', '保存自定义答案', async () => {
              const val = ta.value.trim();
              state.openCustomKeys.delete(customKey);
              await savePersonalPatch(topic.slug, { custom_answers: { [customKey]: val } });
            })
          );
          customBox.append(ta, saveRow);
        } else if (savedCustom) {
          customBox.append(make('p', 'is-ans-text', savedCustom));
        }
        wrap.append(customBox);
      }

      return wrap;
    }

    function renderDetail(topic) {
      const list = getFilteredList();
      const pos = list.findIndex((t) => t.slug === topic.slug);
      const prevTopic = pos > 0 ? list[pos - 1] : null;
      const nextTopic = pos >= 0 && pos < list.length - 1 ? list[pos + 1] : null;

      const wrap = make('div', 'is-detail');

      // 1. Sticky detail header
      const head = make('div', 'is-detail-head');
      const left = make('div', 'is-detail-nav');
      left.append(makeIconBtn('is-icon-btn', SVG.back, backToCatalog, '返回话题列表'));
      if (prevTopic || nextTopic) {
        left.append(
          makeIconBtn('is-icon-btn sm', SVG.prev, () => prevTopic && openTopic(prevTopic.slug), '上一题', { disabled: !prevTopic }),
          makeIconBtn('is-icon-btn sm', SVG.next, () => nextTopic && openTopic(nextTopic.slug), '下一题', { disabled: !nextTopic })
        );
      }
      const tWrap = make('div', 'is-detail-title-wrap');
      tWrap.append(
        make('h2', '', topic.title_zh || topic.title_en),
        make('div', 'sub', `${topic.title_en} · ${topic.part === 'part1' ? 'Part 1' : 'Part 2 & 3'} · ${topic.category} · ${coreMod.formatSeasonLabel(topic.season)}`)
      );
      left.append(tWrap);

      const right = make('div', 'is-detail-actions');
      // Study status segmented control
      const statusSeg = make('div', 'is-seg');
      Object.values(coreMod.STUDY_STATUS_META).forEach((st) => {
        const cur = (topic.study_status || 'unseen') === st.key;
        const b = make('button', cur ? 'on' : '', st.label);
        b.type = 'button';
        b.addEventListener('click', () => void savePersonalPatch(topic.slug, { study_status: st.key }));
        statusSeg.append(b);
      });
      const topicAssigns = getAssignmentsForTopic(topic.slug);
      right.append(
        statusSeg,
        makeIconBtn(
          `is-icon-btn${topicAssigns.length ? ' assign-on' : ''}`,
          SVG.assign,
          () => openAssignTopicDialog(topic),
          topicAssigns.length ? `已分配给 ${topicAssigns.length} 位学生（点击管理有无范文与链接）` : '分配给学生（可开关有无范文）',
          { pressed: topicAssigns.length > 0 }
        ),
        makeIconBtn(
          `is-icon-btn${topic.is_starred ? ' star-on' : ''}`,
          topic.is_starred ? SVG.starFill : SVG.star,
          () => void savePersonalPatch(topic.slug, { is_starred: !topic.is_starred }),
          topic.is_starred ? '取消收藏' : '收藏话题',
          { pressed: topic.is_starred }
        ),
        makeIconBtn(
          `is-icon-btn${topic.is_high_freq ? ' hot-on' : ''}`,
          SVG.flame,
          () => void savePersonalPatch(topic.slug, { is_high_freq: !topic.is_high_freq }),
          topic.is_high_freq ? '取消高频标记' : '标为考场高频',
          { pressed: topic.is_high_freq }
        ),
        makeIconBtn('is-icon-btn', SVG.copy, () => {
          const txt = coreMod.formatQuestionsForCopy(topic);
          void copyText(txt, '已复制完整题目');
        }, '复制纯文字题目（标题+问题）'),
        makeIconBtn('is-icon-btn', SVG.imageCard, (e) => {
          void copyQuestionCardImage(topic, e.currentTarget);
        }, '复制高清题卡图（⌘+V 发微信）'),
        makeIconBtn('is-icon-btn', SVG.copyDoc, () => {
          const txt = coreMod.formatTopicForCopy(topic, { band: state.band, includeZh: state.showZh });
          void copyText(txt, '已复制题面与参考答案');
        }, '复制题面与参考范文'),
        makeIconBtn('is-icon-btn', SVG.print, () => openPrintWindow([topic], `${topic.title_zh || topic.title_en} · 雅思口语练习卡`), '打印本话题练习卡 / 另存 PDF'),
        makeIconBtn('is-icon-btn', SVG.edit, () => openTopicEditorDialog(topic), '编辑话题题面与标准范文')
      );
      if (!isStandalone) {
        right.append(makeIconLink('is-icon-btn', `${STANDALONE_URL}?topic=${encodeURIComponent(topic.slug)}`, SVG.external, '新窗口全屏打开本话题'));
      }
      head.append(left, right);
      wrap.append(head);

      // 2. Band switch + Expand/Collapse All + Natural Audio controls bar
      const toolbar = make('div', 'is-detail-toolbar');
      const toolbarLeft = make('div', 'is-toolbar-left');

      const bandSeg = make('div', 'is-seg');
      [
        ['65', 'Band 6.5 稳妥版'],
        ['80', 'Band 8.0 高分版'],
        ['both', '6.5 / 8.0 双档对照'],
      ].forEach(([k, lbl]) => {
        const b = make('button', state.band === k ? 'on' : '', lbl);
        b.type = 'button';
        b.addEventListener('click', () => {
          state.band = k;
          savePrefs({ band: state.band, showZh: state.showZh, accent: state.accent, rate: state.rate });
          renderBodyOnly();
        });
        bandSeg.append(b);
      });

      const allKeys = getAllExpandableKeys(topic);
      const allOpen = allKeys.length > 0 && allKeys.every((k) => state.expandedKeys.has(k));
      const expandAllBtn = make('button', `is-pill${allOpen ? ' on' : ''}`, allOpen ? '全部收起' : '全部展开');
      expandAllBtn.type = 'button';
      expandAllBtn.addEventListener('click', () => {
        if (allOpen) {
          state.expandedKeys.clear();
        } else {
          allKeys.forEach((k) => state.expandedKeys.add(k));
        }
        renderBodyOnly();
      });
      toolbarLeft.append(bandSeg, expandAllBtn);

      const zhBtn = make('button', `is-pill${state.showZh ? ' on' : ''}`, state.showZh ? '中文大意：开' : '中文大意：关');
      zhBtn.type = 'button';
      zhBtn.addEventListener('click', () => {
        state.showZh = !state.showZh;
        savePrefs({ band: state.band, showZh: state.showZh, accent: state.accent, rate: state.rate });
        renderBodyOnly();
      });

      const ttsBar = make('div', 'is-tts-bar');
      ttsBar.append(make('span', 'is-tts-label', '真人朗读'));
      const accSeg = make('div', 'is-seg');
      [
        ['en-GB', '英音', '英音标准朗读 · en-GB-SoniaNeural'],
        ['en-US', '美音', '美音标准朗读 · en-US-AndrewNeural'],
      ].forEach(([acc, lbl, tip]) => {
        const b = make('button', state.accent === acc ? 'on' : '', lbl);
        b.type = 'button';
        b.title = tip;
        b.addEventListener('click', () => {
          if (state.accent !== acc) tts.stop();
          state.accent = acc;
          savePrefs({ band: state.band, showZh: state.showZh, accent: state.accent, rate: state.rate });
          renderBodyOnly();
        });
        accSeg.append(b);
      });
      const rateSeg = make('div', 'is-seg');
      [[0.85, '0.85×'], [1.0, '1.0×'], [1.15, '1.15×']].forEach(([r, lbl]) => {
        const b = make('button', Number(state.rate) === r ? 'on' : '', lbl);
        b.type = 'button';
        b.addEventListener('click', () => {
          state.rate = r;
          savePrefs({ band: state.band, showZh: state.showZh, accent: state.accent, rate: state.rate });
          tts.setRate(r);
          renderBodyOnly();
        });
        rateSeg.append(b);
      });
      ttsBar.append(accSeg, rateSeg, zhBtn);
      toolbar.append(toolbarLeft, ttsBar);
      wrap.append(toolbar);

      // 3. Part 1 vs Part 2 & 3 main content (answers collapsed by default)
      if (topic.part === 'part1') {
        const qaList = make('div', 'is-qa-list');
        (topic.questions || []).forEach((q, qi) => {
          const expKey = `p1:${q.id}`;
          const isOpen = state.expandedKeys.has(expKey);
          const card = make('article', `is-qa-card${isOpen ? ' is-open' : ''}`);
          const qHead = make('div', 'is-qa-head');
          const qWrap = make('div', 'is-qa-qwrap');
          const qLine = make('div', 'is-qa-q');
          qLine.append(make('span', 'is-qa-qno', `Q${qi + 1}`), make('span', '', q.q));
          qWrap.append(qLine);
          if (state.showZh && q.q_zh) qWrap.append(make('div', 'is-qa-qzh', q.q_zh));

          const ctrls = make('div', 'is-qa-ctrls');
          ctrls.append(
            makeAudioBtn(`p1:${q.id}:q`, q.q, '真人朗读考官问题'),
            makeExpandBtn(isOpen, '展开答案', '收起答案', () => {
              if (state.expandedKeys.has(expKey)) state.expandedKeys.delete(expKey);
              else state.expandedKeys.add(expKey);
              renderBodyOnly();
            })
          );
          qHead.append(qWrap, ctrls);
          card.append(qHead);

          if (isOpen) {
            const drawer = make('div', 'is-qa-drawer');
            drawer.append(renderDualBandAnswerBlock({
              answerObj: q,
              ttsPrefix: `p1:${q.id}`,
              customKey: q.id,
              topic,
            }));
            card.append(drawer);
          }
          qaList.append(card);
        });
        wrap.append(qaList);
      } else {
        // Part 2 Simulator Timer Card
        const timerCard = make('div', 'is-timer-card');
        const tLeft = make('div', 'is-timer-left');
        const clock = make('div', `is-timer-clock${state.timerPhase === 'prep' ? ' prep' : (state.timerPhase === 'speak' ? ' speak' : '')}`, formatMmSs(state.timerRemaining));
        const pInfo = make('div', 'is-timer-phase');
        pInfo.append(make('strong', '', ''), make('span', '', ''));
        tLeft.append(clock, pInfo);

        const tRight = make('div', 'is-bar-right');
        const modeSeg = make('div', 'is-seg');
        [['full', '1\'+2\' 完整'], ['prep', '1 分钟准备'], ['speak', '2 分钟口述']].forEach(([m, lbl]) => {
          const b = make('button', state.timerMode === m ? 'on' : '', lbl);
          b.type = 'button';
          b.addEventListener('click', () => {
            resetTimer(m);
            renderBodyOnly();
          });
          modeSeg.append(b);
        });
        tRight.append(
          modeSeg,
          makeIconBtn('is-icon-btn pri', state.timerRunning ? SVG.pause : SVG.play, () => startOrPauseTimer(topic), state.timerRunning ? '暂停计时' : '开始模拟计时'),
          makeIconBtn('is-icon-btn', SVG.reset, () => { resetTimer(state.timerMode); renderBodyOnly(); }, '重置计时')
        );
        if (topic.practice_count > 0) {
          tRight.append(make('span', 'is-sync-pill', `已模拟 ${topic.practice_count} 次`));
        }
        const prog = make('div', 'is-timer-progress');
        prog.append(make('i'));
        timerCard.append(tLeft, tRight, prog);
        wrap.append(timerCard);

        // Part 2 Cue Card with collapsible Outline & collapsible Monologue Drawer
        const cc = topic.cue_card || {};
        const p2 = topic.part2_answers || {};
        const p2Open = state.expandedKeys.has('part2');
        const cueCard = make('section', 'is-cue-card');
        const cueTop = make('div', 'is-qa-head');
        const cueLeft = make('div', 'is-qa-qwrap');
        cueLeft.append(make('div', 'is-cue-prompt', cc.prompt || topic.title_en));
        if (state.showZh && cc.prompt_zh) cueLeft.append(make('div', 'is-cue-zh', cc.prompt_zh));
        const cueCtrls = make('div', 'is-qa-ctrls');
        cueCtrls.append(
          makeAudioBtn(
            'p2:cue',
            `${cc.prompt || ''}. You should say: ${(cc.bullets || []).join('. ')}`,
            '真人朗读 Part 2 题卡'
          )
        );
        cueTop.append(cueLeft, cueCtrls);
        cueCard.append(cueTop);

        if (Array.isArray(cc.bullets) && cc.bullets.length) {
          cueCard.append(make('div', 'is-tts-label', 'You should say:'));
          const ul = make('ul', 'is-cue-bullets');
          cc.bullets.forEach((b) => ul.append(make('li', '', b)));
          cueCard.append(ul);
        }

        if (state.outlineOpen && Array.isArray(p2.outline) && p2.outline.length) {
          const outBox = make('div', 'is-outline-box');
          outBox.append(make('h4', '', '1 分钟审题思路提纲'));
          const steps = make('div', 'is-outline-list');
          p2.outline.forEach((o, oi) => steps.append(make('span', 'is-outline-step', `${oi + 1}. ${o}`)));
          outBox.append(steps);
          cueCard.append(outBox);
        }

        const cueFoot = make('div', 'is-cue-foot');
        const cueFootLeft = make('div', 'is-bar-left');
        if (Array.isArray(p2.outline) && p2.outline.length) {
          cueFootLeft.append(makeBtn('is-btn sm ghost', state.outlineOpen ? '收起思路提纲' : '1 分钟思路提纲', () => {
            state.outlineOpen = !state.outlineOpen;
            renderBodyOnly();
          }));
        }
        cueFoot.append(
          cueFootLeft,
          makeExpandBtn(p2Open, '展开 Part 2 范文', '收起 Part 2 范文', () => {
            if (state.expandedKeys.has('part2')) state.expandedKeys.delete('part2');
            else state.expandedKeys.add('part2');
            renderBodyOnly();
          })
        );
        cueCard.append(cueFoot);

        if (p2Open) {
          const p2Drawer = make('div', 'is-qa-drawer');
          p2Drawer.style.marginTop = '4px';
          p2Drawer.append(renderDualBandAnswerBlock({
            answerObj: p2,
            ttsPrefix: 'p2:main',
            customKey: 'part2',
            topic,
          }));
          cueCard.append(p2Drawer);
        }
        wrap.append(cueCard);

        // Part 3 Discussion questions (collapsed by default)
        const p3List = Array.isArray(topic.part3_questions) ? topic.part3_questions : [];
        if (p3List.length) {
          const secHd = make('div', 'is-sec-title');
          secHd.append(make('span', '', 'Part 3 深度追问'), make('small', '', `共 ${p3List.length} 问 · 点击右侧展开范文`));
          wrap.append(secHd);

          const qaList = make('div', 'is-qa-list');
          p3List.forEach((q, qi) => {
            const expKey = `p3:${q.id}`;
            const isOpen = state.expandedKeys.has(expKey);
            const card = make('article', `is-qa-card${isOpen ? ' is-open' : ''}`);
            const qHead = make('div', 'is-qa-head');
            const qWrap = make('div', 'is-qa-qwrap');
            const qLine = make('div', 'is-qa-q');
            qLine.append(make('span', 'is-qa-qno', `Q${qi + 1}`), make('span', '', q.q));
            qWrap.append(qLine);
            if (state.showZh && q.q_zh) qWrap.append(make('div', 'is-qa-qzh', q.q_zh));

            const ctrls = make('div', 'is-qa-ctrls');
            ctrls.append(
              makeAudioBtn(`p3:${q.id}:q`, q.q, '真人朗读 Part 3 问题'),
              makeExpandBtn(isOpen, '展开答案', '收起答案', () => {
                if (state.expandedKeys.has(expKey)) state.expandedKeys.delete(expKey);
                else state.expandedKeys.add(expKey);
                renderBodyOnly();
              })
            );
            qHead.append(qWrap, ctrls);
            card.append(qHead);

            if (isOpen) {
              const drawer = make('div', 'is-qa-drawer');
              drawer.append(renderDualBandAnswerBlock({
                answerObj: q,
                ttsPrefix: `p3:${q.id}`,
                customKey: q.id,
                topic,
              }));
              card.append(drawer);
            }
            qaList.append(card);
          });
          wrap.append(qaList);
        }
      }

      // 4. Story-linking tags & Teaching Notes card
      const notesCard = make('section', 'is-notes-card');
      const nTitle = make('div', 'is-sec-title');
      nTitle.append(make('span', '', '串题素材标签与教学笔记'), make('small', '', '云端自动保留，题库更新绝不覆盖'));
      notesCard.append(nTitle);

      const storyRow = make('div', 'is-story-editor');
      const curTags = Array.isArray(topic.story_tags) ? topic.story_tags : [];
      curTags.forEach((tag) => {
        const chip = make('span', 'is-story-chip');
        chip.append(make('span', '', `#${tag}`));
        const del = make('button', '', '×');
        del.type = 'button';
        del.setAttribute('aria-label', `移除标签 ${tag}`);
        del.addEventListener('click', () => {
          void savePersonalPatch(topic.slug, { story_tags: curTags.filter((x) => x !== tag) });
        });
        chip.append(del);
        storyRow.append(chip);
      });
      const tagInp = make('input', 'is-input');
      tagInp.placeholder = '加串题标签（如：外公素材 / 云南旅行）回车添加';
      tagInp.style.minWidth = '230px';
      const allStoryTags = coreMod.collectStoryTags(state.topics);
      if (allStoryTags.length) {
        const dlId = 'is-story-tags-datalist';
        let dl = document.getElementById(dlId);
        if (!dl) {
          dl = make('datalist');
          dl.id = dlId;
          document.body.append(dl);
        }
        dl.textContent = '';
        allStoryTags.forEach(({ tag }) => {
          const o = make('option');
          o.value = tag;
          dl.append(o);
        });
        tagInp.setAttribute('list', dlId);
      }
      const addStoryTag = () => {
        const v = tagInp.value.trim().replace(/^#+/, '');
        if (!v) return;
        tagInp.value = '';
        if (!curTags.includes(v)) {
          void savePersonalPatch(topic.slug, { story_tags: [...curTags, v] });
        }
      };
      tagInp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (e.isComposing || e.keyCode === 229) return;
          addStoryTag();
        }
      });
      storyRow.append(tagInp, makeBtn('is-btn sm', '添加标签', addStoryTag));
      notesCard.append(storyRow);

      const notesTa = make('textarea', 'is-textarea');
      notesTa.value = topic.teaching_notes || '';
      notesTa.placeholder = '记录这道题的串题迁移思路、学生常犯错误或课堂点评要点…';
      const notesFoot = make('div', 'is-bar-right');
      notesFoot.style.justifyContent = 'flex-end';
      notesFoot.append(makeBtn('is-btn sm pri', '保存笔记', () => {
        void savePersonalPatch(topic.slug, { teaching_notes: notesTa.value.trim() });
      }));
      notesCard.append(notesTa, notesFoot);
      wrap.append(notesCard);

      container.append(wrap);
      updateTimerDom();
    }

    function renderCatalog() {
      const seasons = coreMod.extractSeasons(state.topics);
      const stats = coreMod.computeStats(state.topics, state.season);
      const seasonTopics = state.topics.filter((t) => (
        state.season === 'all' ? t.is_active !== false : coreMod.topicMatchesSeason(t, state.season)
      ));
      const categories = coreMod.categoryListForPart(state.part, seasonTopics);
      const storyTags = coreMod.collectStoryTags(seasonTopics);
      const filtered = getFilteredList();

      const controls = make('div', 'is-controls');

      // Row 1: Part switcher + Season selector + Sync badge + Action icons
      const row1 = make('div', 'is-bar-row');
      const left1 = make('div', 'is-bar-left');

      const partSeg = make('div', 'is-seg is-top-tabs');
      [
        ['all', `全部 ${stats.total}`],
        ['part1', `Part 1 (${stats.part1})`],
        ['part2_3', `Part 2&3 (${stats.part2_3})`],
      ].forEach(([k, lbl]) => {
        const b = make('button', state.part === k ? 'on' : '', lbl);
        b.type = 'button';
        b.addEventListener('click', () => {
          state.part = k;
          state.category = 'all';
          renderBodyOnly();
        });
        partSeg.append(b);
      });
      left1.append(partSeg);

      if (seasons.length) {
        const sSel = make('select', 'is-select');
        sSel.setAttribute('aria-label', '选择雅思口语题季');
        seasons.forEach((s) => {
          const o = make('option', '', coreMod.formatSeasonLabel(s));
          o.value = s;
          if (state.season === s) o.selected = true;
          sSel.append(o);
        });
        const allOpt = make('option', '', '全部题季（含历史）');
        allOpt.value = 'all';
        if (state.season === 'all') allOpt.selected = true;
        sSel.append(allOpt);
        sSel.addEventListener('change', () => {
          state.season = sSel.value;
          state.category = 'all';
          renderBodyOnly();
        });
        left1.append(sSel);
      }

      const latestRun = state.syncRuns[0];
      if (latestRun) {
        const pill = make('span', 'is-sync-pill');
        pill.append(make('span', 'is-sync-dot'));
        pill.append(document.createTextNode(`已同步 ${formatSyncDate(latestRun.synced_at)}`));
        pill.title = `${latestRun.source_summary || '云端自动同步'}（${latestRun.notes || '正常'}）`;
        left1.append(pill);
      }

      const right1 = make('div', 'is-bar-right');
      const fileInp = make('input');
      fileInp.type = 'file';
      fileInp.accept = '.json,application/json';
      fileInp.multiple = true;
      fileInp.hidden = true;
      fileInp.addEventListener('change', () => {
        const picked = [...(fileInp.files || [])];
        fileInp.value = '';
        void handleJsonImport(picked);
      });
      right1.append(
        fileInp,
        makeIconBtn('is-icon-btn pri', SVG.plus, () => openTopicEditorDialog(null), '新增口语话题'),
        makeIconBtn('is-icon-btn', SVG.upload, () => fileInp.click(), '导入题库 JSON'),
        makeIconBtn('is-icon-btn', SVG.print, () => {
          if (!filtered.length) return showToast('当前筛选结果为空', true);
          openPrintWindow(filtered, `雅思口语练习卡（${filtered.length} 题）`);
        }, `打印当前筛选结果（${filtered.length} 题）`)
      );
      row1.append(left1, right1);
      controls.append(row1);

      // Row 2: Category pills
      const row2 = make('div', 'is-pills');
      const allCatBtn = make('button', `is-pill${state.category === 'all' ? ' on' : ''}`);
      allCatBtn.type = 'button';
      allCatBtn.append(document.createTextNode('全部分类'));
      allCatBtn.addEventListener('click', () => { state.category = 'all'; renderBodyOnly(); });
      row2.append(allCatBtn);
      categories.forEach(({ name, count }) => {
        const b = make('button', `is-pill${state.category === name ? ' on' : ''}`);
        b.type = 'button';
        b.append(document.createTextNode(name), make('span', 'cnt', String(count)));
        b.addEventListener('click', () => {
          state.category = state.category === name ? 'all' : name;
          renderBodyOnly();
        });
        row2.append(b);
      });
      controls.append(row2);

      // Row 3: Freshness + Personal tag/status filters
      const row3 = make('div', 'is-pills');
      [
        ['all', '全部新旧'],
        ['new', `新题 ${stats.newCount}`],
        ['retained', `保留题 ${stats.retainedCount}`],
        ['evergreen', `必考 ${stats.evergreenCount}`],
      ].forEach(([k, lbl]) => {
        const b = make('button', `is-pill sub${state.freshness === k ? ' on' : ''}`, lbl);
        b.type = 'button';
        b.addEventListener('click', () => { state.freshness = k; renderBodyOnly(); });
        row3.append(b);
      });

      const divider = make('span', '', '·');
      divider.style.cssText = 'color:var(--is-muted);padding:0 2px';
      row3.append(divider);

      const assignedSlugsAll = getAllAssignedSlugSet('');
      const assignedStudents = coreMod.collectAssignedStudents(state.assignments);

      [
        ['all', '全部状态'],
        ['assigned', `已分配 ${assignedSlugsAll.size}`],
        ['starred', `收藏 ${stats.starred}`],
        ['high_freq', `高频 ${stats.highFreq}`],
        ['prepared', `已备课 ${stats.prepared}`],
        ['mastered', `已掌握 ${stats.mastered}`],
        ['customized', `自编笔记 ${stats.customized}`],
      ].forEach(([k, lbl]) => {
        const b = make('button', `is-pill sub${state.tagFilter === k ? ' on' : ''}`, lbl);
        b.type = 'button';
        b.addEventListener('click', () => {
          state.tagFilter = state.tagFilter === k ? 'all' : k;
          renderBodyOnly();
        });
        row3.append(b);
      });
      controls.append(row3);

      // Optional Row: Assigned Students quick-filter & link management strip
      if (assignedStudents.length) {
        const aStrip = make('div', 'is-assign-strip');
        const aLeft = make('div', 'is-assign-strip-left');
        aLeft.append(make('span', 'is-story-label', '已分配学生'));
        assignedStudents.forEach(({ student, count }) => {
          const on = state.assignedStudent === student;
          const b = make('button', `is-pill sub${on ? ' on' : ''}`);
          b.type = 'button';
          b.append(document.createTextNode(student), make('span', 'cnt', String(count)));
          b.addEventListener('click', () => {
            state.assignedStudent = on ? '' : student;
            renderBodyOnly();
          });
          aLeft.append(b);
        });
        const aRight = make('div', 'is-assign-strip-right');
        if (state.assignedStudent) {
          aRight.append(
            makeBtn('is-btn sm', `复制「${state.assignedStudent}」口语链接`, () => void copyStudentSpeakingLink(state.assignedStudent), { svg: SVG.link }),
            makeBtn('is-btn sm pri', '开关范文 / 管理', () => openStudentManagerDialog(state.assignedStudent))
          );
        }
        aStrip.append(aLeft, aRight);
        controls.append(aStrip);
      }

      // Optional Row 4: Story-linking tag strip (shows once user tags >=1 topic)
      if (storyTags.length) {
        const strip = make('div', 'is-story-strip');
        strip.append(make('span', 'is-story-label', '串题素材'));
        storyTags.forEach(({ tag, count }) => {
          const b = make('button', `is-pill sub${state.storyTag === tag ? ' on' : ''}`);
          b.type = 'button';
          b.append(document.createTextNode(`#${tag}`), make('span', 'cnt', String(count)));
          b.addEventListener('click', () => {
            state.storyTag = state.storyTag === tag ? '' : tag;
            renderBodyOnly();
          });
          strip.append(b);
        });
        controls.append(strip);
      }

      container.append(controls);

      // Summary strip
      const summary = make('div', 'is-summary-strip');
      const nums = make('div', 'is-summary-nums');
      const mSpan = make('span');
      mSpan.innerHTML = `当前显示 <b>${filtered.length}</b> / ${stats.total} 题 · 已掌握 <b>${stats.mastered}</b> · 已备课 <b>${stats.prepared}</b>`;
      nums.append(mSpan);
      summary.append(nums);
      if (state.part !== 'all' || state.category !== 'all' || state.freshness !== 'all' || state.tagFilter !== 'all' || state.storyTag || state.assignedStudent || state.query.trim()) {
        summary.append(makeBtn('is-btn sm ghost', '清空筛选', () => {
          state.part = 'all';
          state.category = 'all';
          state.freshness = 'all';
          state.tagFilter = 'all';
          state.storyTag = '';
          state.assignedStudent = '';
          state.query = '';
          syncTopbarControls();
          renderBodyOnly();
        }));
      }
      container.append(summary);

      if (!filtered.length) {
        const empty = make('div', 'is-empty-card');
        empty.append(
          make('h3', '', state.topics.length ? '没有匹配的口语话题' : '口语题库暂为空'),
          make('p', '', state.topics.length
            ? '试试切换分类、状态或清空搜索关键词。'
            : '点右上角「+」手工新增或导入当季实考 JSON，云端定时任务也会自动增量同步。')
        );
        container.append(empty);
        return;
      }

      // Topic cards grid (full selectable questions + one-click copy + assign to student)
      const grid = make('div', 'is-grid');
      for (const topic of filtered) {
        const card = make('article', 'is-card');
        const topicAssigns = getAssignmentsForTopic(topic.slug);

        const top = make('div', 'is-card-top');
        const badges = make('div', 'is-badges');
        badges.append(
          make('span', 'is-tag part', topic.part === 'part1' ? 'P1' : 'P2&3'),
          make('span', 'is-tag', topic.category)
        );
        if (topic.is_evergreen) badges.append(make('span', 'is-tag evergreen', '必考'));
        else if (topic.is_new) badges.append(make('span', 'is-tag new', 'NEW'));
        if (topic.study_status === 'mastered') badges.append(make('span', 'is-tag status-mastered', '已掌握'));
        else if (topic.study_status === 'prepared') badges.append(make('span', 'is-tag status-prepared', '已备课'));
        if (coreMod.hasCustomContent(topic)) badges.append(make('span', 'is-tag custom', '已笔记'));
        if (topicAssigns.length) {
          const labelTxt = topicAssigns.length === 1
            ? `已分 ${topicAssigns[0].student}${topicAssigns[0].show_answers ? '·有范文' : '·仅题'}`
            : `已分 ${topicAssigns.length} 人`;
          const aTag = make('span', 'is-tag assigned', labelTxt);
          aTag.title = '点击管理已分配学生与有无范文开关';
          aTag.addEventListener('click', (e) => {
            e.stopPropagation();
            openAssignTopicDialog(topic);
          });
          badges.append(aTag);
        }

        const quick = make('div', 'is-card-quick');
        const assignBtn = makeIconBtn(
          `is-icon-btn sm${topicAssigns.length ? ' assign-on' : ''}`,
          SVG.assign,
          (e) => {
            e.stopPropagation();
            openAssignTopicDialog(topic);
          },
          topicAssigns.length ? `已分配给 ${topicAssigns.length} 人（管理有无范文与链接）` : '分配给学生（可开关有无范文）',
          { pressed: topicAssigns.length > 0 }
        );
        const copyQBtn = makeIconBtn(
          'is-icon-btn sm',
          SVG.copy,
          (e) => {
            e.stopPropagation();
            void copyText(coreMod.formatQuestionsForCopy(topic), '已复制完整题目');
          },
          '复制纯文字题目（标题+问题）'
        );
        const copyImgBtn = makeIconBtn(
          'is-icon-btn sm',
          SVG.imageCard,
          (e) => {
            e.stopPropagation();
            void copyQuestionCardImage(topic, e.currentTarget);
          },
          '复制高清题卡图（⌘+V 发微信）'
        );
        const starBtn = makeIconBtn(
          `is-icon-btn sm${topic.is_starred ? ' star-on' : ''}`,
          topic.is_starred ? SVG.starFill : SVG.star,
          (e) => { e.stopPropagation(); void savePersonalPatch(topic.slug, { is_starred: !topic.is_starred }, { silent: true }); },
          topic.is_starred ? '取消收藏' : '收藏',
          { pressed: topic.is_starred }
        );
        const hotBtn = makeIconBtn(
          `is-icon-btn sm${topic.is_high_freq ? ' hot-on' : ''}`,
          SVG.flame,
          (e) => { e.stopPropagation(); void savePersonalPatch(topic.slug, { is_high_freq: !topic.is_high_freq }, { silent: true }); },
          topic.is_high_freq ? '取消高频' : '标高频',
          { pressed: topic.is_high_freq }
        );
        quick.append(assignBtn, copyQBtn, copyImgBtn, starBtn, hotBtn);
        top.append(badges, quick);

        // Selectable bilingual title row (matches reference screenshot: English Title + 中文标题)
        const headLink = make('div', 'is-card-head-link');
        headLink.addEventListener('click', () => {
          if (globalThis.getSelection?.()?.toString?.()?.trim()) return;
          openTopic(topic.slug);
        });
        const titleEl = make('h3', 'is-card-title');
        if (topic.title_en) titleEl.append(make('span', 'en', topic.title_en));
        if (topic.title_zh) titleEl.append(make('span', 'zh', topic.title_zh));
        headLink.append(titleEl);

        // Complete, untruncated, selectable questions box
        const qListEl = make('div', 'is-card-qlist');
        if (topic.part === 'part1') {
          const qs = Array.isArray(topic.questions) ? topic.questions : [];
          qs.forEach((q) => {
            const qt = String(q?.q || '').trim();
            if (qt) qListEl.append(make('div', 'is-card-qitem', qt));
          });
        } else {
          const cc = topic.cue_card || {};
          const prompt = String(cc.prompt || '').trim();
          if (prompt) qListEl.append(make('div', 'is-card-cue-prompt', prompt));
          const bullets = Array.isArray(cc.bullets) ? cc.bullets.map((b) => String(b || '').trim()).filter(Boolean) : [];
          if (bullets.length) {
            qListEl.append(make('div', 'is-card-cue-sub', 'You should say:'));
            const ul = make('ul', 'is-card-cue-bullets');
            bullets.forEach((b) => ul.append(make('li', '', b)));
            qListEl.append(ul);
          }
          const p3 = Array.isArray(topic.part3_questions) ? topic.part3_questions : [];
          if (p3.length) {
            qListEl.append(make('div', 'is-card-p3-sep', 'Part 3'));
            p3.forEach((q) => {
              const qt = String(q?.q || '').trim();
              if (qt) qListEl.append(make('div', 'is-card-qitem', qt));
            });
          }
        }

        const foot = make('div', 'is-card-foot');
        const fLeft = make('div', 'is-card-foot-left');
        const qCountLabel = topic.part === 'part1'
          ? `${(topic.questions || []).length} 问 · 6.5 / 8.0`
          : `Cue Card + ${(topic.part3_questions || []).length} 道 P3`;
        fLeft.append(make('span', '', qCountLabel));
        (topic.story_tags || []).slice(0, 2).forEach((st) => {
          fLeft.append(make('span', 'is-mini-story', `#${st}`));
        });
        const fActs = make('div', 'is-card-foot-acts');
        if (typeof globalThis.wayonDailyMounts?.openQuickDispatch === 'function') {
          fActs.append(makeBtn('is-btn sm ghost', '挂到抽背', (e) => {
            e?.stopPropagation?.();
            const draft = globalThis.wayonDailyMounts.buildDraftFromSpeakingTopic?.(topic);
            if (!draft) return;
            globalThis.wayonDailyMounts.openQuickDispatch([draft], { flash: showToast });
          }));
        }
        fActs.append(makeBtn('is-btn sm ghost', '查看范文 ›', () => openTopic(topic.slug)));
        foot.append(fLeft, fActs);

        card.append(top, headLink, qListEl, foot);
        grid.append(card);
      }
      container.append(grid);
    }

    function syncTopbarControls() {
      if (!topbarRight) return;
      topbarRight.textContent = '';
      topbarRight.classList?.add('fb-search-group');
      topbarRight.setAttribute?.('role', 'search');

      const search = make('input', 'fb-search fb-top-search is-lib-search');
      search.type = 'search';
      search.placeholder = '搜中英文话题 / 题面 / 亮点词 / 串题标签';
      search.setAttribute('aria-label', '搜索雅思口语题库');
      search.value = state.query;
      search.addEventListener('input', () => {
        state.query = search.value;
        if (!state.activeSlug) renderBodyOnly();
      });
      search.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (e.isComposing || e.keyCode === 229) return;
          search.blur();
        }
      });

      const refreshBtn = makeIconBtn('wayon-icon-btn fb-icon-btn', SVG.refresh, () => void loadAllData(true), '刷新云端口语题库');
      const openHref = state.activeSlug
        ? `${STANDALONE_URL}?topic=${encodeURIComponent(state.activeSlug)}`
        : STANDALONE_URL;
      const openLink = makeIconLink('wayon-icon-btn fb-icon-btn mr-lib-open-student', openHref, SVG.external, '新窗口独立全屏打开口语题库');
      topbarRight.append(search, refreshBtn, openLink);
    }

    function renderBodyOnly() {
      container.textContent = '';
      if (state.loading && !state.topics.length) {
        const card = make('div', 'is-empty-card');
        card.append(make('h3', '', '正在读取雅思口语实考题库…'), make('p', '', '正在从 Supabase 同步当季话题卡与你的串题笔记。'));
        container.append(card);
        return;
      }
      if (state.error) {
        const card = make('div', 'is-empty-card');
        card.append(
          make('h3', '', '无法载入口语题库'),
          make('p', '', state.error),
          makeBtn('is-btn pri', '重试', () => void loadAllData(true))
        );
        container.append(card);
        return;
      }
      if (state.activeSlug) {
        const topic = getTopicBySlug(state.activeSlug);
        if (topic) {
          renderDetail(topic);
          tts.syncDom(container);
          return;
        }
      }
      renderCatalog();
    }

    function render() {
      if (!isStandalone) syncTopbarControls();
      renderBodyOnly();
    }

    return {
      state,
      loadAllData,
      openTopic,
      backToCatalog,
      render,
    };
  }

  // ---------- Embedded Workbench Entry: 资料 › 口语 ----------
  function renderLibrarySpeaking(container, topbarRight) {
    ensureStyles();
    container.className = 'is-embed-root';
    const ctrl = createController({
      container,
      topbarRight,
      headerSeason: null,
      clientGetter: () => globalThis.wayonSupabaseClient?.client || null,
      isStandalone: false,
    });
    void ctrl.loadAllData(false);
    return ctrl;
  }

  // ---------- Standalone Page Entry: ielts-speaking.html ----------
  async function mountStandalone({ container, client, headerRight, headerSeason }) {
    ensureStyles();
    await loadCore();

    const showSignIn = (msg = '') => {
      container.textContent = '';
      const card = make('form', 'is-auth-card');
      card.append(
        make('h2', '', '登录雅思口语题库'),
        make('p', '', '当季实考话题、双档参考范文与串题笔记存储在你的私有云端表，请使用工作台管理员账号登录。')
      );
      const emailInp = make('input');
      emailInp.type = 'email';
      emailInp.placeholder = '管理员邮箱';
      emailInp.autocomplete = 'username';
      emailInp.required = true;
      const pwdInp = make('input');
      pwdInp.type = 'password';
      pwdInp.placeholder = '密码';
      pwdInp.autocomplete = 'current-password';
      pwdInp.required = true;
      const errP = make('p', '', msg);
      errP.style.color = 'var(--is-bad-fg)';
      errP.hidden = !msg;
      const subBtn = makeBtn('is-btn pri', '登录进入口语题库', null, { type: 'submit' });
      subBtn.style.width = '100%';
      card.append(emailInp, pwdInp, errP, subBtn);
      card.addEventListener('submit', async (e) => {
        e.preventDefault();
        subBtn.disabled = true;
        errP.hidden = true;
        const { error } = await client.auth.signInWithPassword({
          email: emailInp.value.trim(),
          password: pwdInp.value,
        });
        if (error) {
          subBtn.disabled = false;
          errP.textContent = '登录失败：' + error.message;
          errP.hidden = false;
          return;
        }
        await bootAuthed();
      });
      container.append(card);
    };

    const bootAuthed = async () => {
      const { data } = await client.auth.getSession();
      if (!data?.session?.user?.id) {
        showSignIn();
        return;
      }
      container.className = 'is-embed-root';
      const ctrl = createController({
        container,
        topbarRight: null,
        headerSeason,
        clientGetter: () => client,
        isStandalone: true,
      });

      if (headerRight) {
        const existingBack = headerRight.querySelector?.('.is-back-home') || null;
        headerRight.textContent = '';
        const search = make('input', 'is-input is-head-search');
        search.type = 'search';
        search.placeholder = '搜话题 / 题面 / 词组 / 串题标签';
        search.setAttribute('aria-label', '搜索雅思口语话题');
        search.addEventListener('input', () => {
          ctrl.state.query = search.value;
          if (!ctrl.state.activeSlug) ctrl.render();
        });
        const refreshBtn = makeIconBtn('is-icon-btn', SVG.refresh, () => void ctrl.loadAllData(true), '刷新题库');
        let backLink = existingBack;
        if (!backLink) {
          backLink = make('a', 'is-btn sm is-back-home');
          backLink.href = './';
          backLink.title = '返回工作台';
          backLink.setAttribute('aria-label', '返回工作台');
          const ic = make('span', 'is-ic');
          ic.setAttribute('aria-hidden', 'true');
          ic.innerHTML = SVG.home;
          backLink.append(ic, make('span', 'is-btn-txt', '工作台'));
        }
        headerRight.append(search, refreshBtn, backLink);
      }

      const ok = await ctrl.loadAllData(true);
      if (!ok) return;

      const params = new URLSearchParams(window.location.search);
      const slug = (params.get('topic') || '').trim().toLowerCase();
      const band = (params.get('band') || '').trim();
      if (['65', '80', 'both'].includes(band)) ctrl.state.band = band;
      if (slug && ctrl.state.topics.some((t) => t.slug === slug)) {
        ctrl.openTopic(slug);
      }
    };

    await bootAuthed();
  }

  globalThis.wayonIeltsSpeaking = {
    renderLibrarySpeaking,
    mountStandalone,
    loadCore,
  };
})();
