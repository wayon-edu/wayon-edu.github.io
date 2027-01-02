// Wayon multi-skin switcher & cross-frame synchronization engine.
// Zero external dependencies, pure DOM / SVG construction, zero HTML string sinks.
(() => {
  if (typeof document === 'undefined') return;
  if (globalThis.wayonSkins && typeof globalThis.wayonSkins.setSkin === 'function') return;

  const SKINS = Object.freeze([
    Object.freeze({ id: 'spatial',      name: '冰川磨砂',       desc: '通透磨砂 · 默认' }),
    Object.freeze({ id: 'retro-cobalt', name: '复古 OS · 钴蓝', desc: '点阵窗口 · 钴蓝卡盒' }),
    Object.freeze({ id: 'retro-zine',   name: '复古 OS · 明黄', desc: '珊瑚红 · 明黄词卡' }),
    Object.freeze({ id: 'retro-mono',   name: '复古 OS · 黑黄', desc: '黑白线框 · 胶片琥珀' }),
    Object.freeze({ id: 'editorial',    name: '黑白画廊',       desc: '极简发丝 · 零阴影' }),
    Object.freeze({ id: 'neobrutalist', name: '新粗野海报',     desc: '粗黑描边 · 波普色块' }),
  ]);

  const DEFAULT_SKIN = 'spatial';
  const STORAGE_KEY = 'wayon-skin';
  const THEME_KEY = 'wayon-theme';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const SWITCH_FLASH_MS = 60;

  const SKIN_MAP = Object.create(null);
  for (const item of SKINS) SKIN_MAP[item.id] = item;

  const SKIN_SHORT_NAMES = Object.freeze({
    spatial:      '冰川磨砂',
    'retro-cobalt': '复古钴蓝',
    'retro-zine':   '复古明黄',
    'retro-mono':   '复古黑黄',
    editorial:    '黑白画廊',
    neobrutalist: '新粗野',
  });

  const WAYON_LOGO_PATH = 'M0 0H11.26L110.63 191.83A28 28 0 0 0 160.35 166.07L74.33 0H153.83L221.26 130.18A28 28 0 0 0 270.98 104.42L216.89 0H349.68L279.86 134.78A38 38 0 0 1 212.38 134.78L206.77 123.96L169.23 196.43A38 38 0 0 1 101.75 196.43Z';
  const RETRO_CLOCK_MS = 30000;
  const RETRO_BODY_ATTRS = Object.freeze([
    'data-mode',
    'data-feedback-open',
    'data-library-open',
    'data-memo-open',
    'data-mocks-open',
    'data-ledger-open',
    'data-aircon-open',
  ]);
  const RETRO_MENU_ITEMS = Object.freeze([
    Object.freeze({ target: 'plan',     label: '安排', navId: 'nav-today',    tabId: 'tab-plan',    badgeTabId: 'tab-plan' }),
    Object.freeze({ target: 'done',     label: '完成', navId: 'nav-today',    tabId: 'tab-done',    badgeTabId: 'tab-done' }),
    Object.freeze({ target: 'chasing',  label: '待催', navId: 'nav-today',    tabId: 'tab-chasing', badgeTabId: 'tab-chasing' }),
    Object.freeze({ target: 'notice',   label: '通知', navId: 'nav-notice',   tabId: '',            badgeTabId: '' }),
    Object.freeze({ target: 'rooms',    label: '教室', navId: 'nav-rooms',    tabId: '',            badgeTabId: '' }),
    Object.freeze({ target: 'feedback', label: '考勤', navId: 'nav-feedback', tabId: '',            badgeTabId: '' }),
    Object.freeze({ target: 'library',  label: '资料', navId: 'nav-library',  tabId: '',            badgeTabId: '' }),
    Object.freeze({ target: 'memo',     label: '备忘', navId: 'nav-memo',     tabId: '',            badgeTabId: '' }),
    Object.freeze({ target: 'mocks',    label: '模考', navId: 'nav-mocks',    tabId: '',            badgeTabId: '' }),
  ]);

  const THEME_OPTIONS = Object.freeze([
    Object.freeze({ id: 'light', label: '浅色' }),
    Object.freeze({ id: 'dark',  label: '深色' }),
    Object.freeze({ id: 'auto',  label: '自动' }),
  ]);

  const switchTimers = typeof WeakMap === 'function' ? new WeakMap() : new Map();
  const boundFrames = typeof WeakSet === 'function' ? new WeakSet() : null;
  let dialogWasOpen = false;
  let listObserver = null;
  let mocksObserver = null;
  let mainObserver = null;
  let retroBodyObserver = null;
  let retroSubtabsObserver = null;
  let retroClockTimer = 0;
  let mountRetryTimer = 0;
  let mountRetries = 0;
  let listenersBound = false;
  let desktopMql = null;
  let desktopMqlBound = false;

  const normalizeSkin = (id) => {
    const key = typeof id === 'string' ? id.trim() : '';
    return Object.prototype.hasOwnProperty.call(SKIN_MAP, key) ? key : DEFAULT_SKIN;
  };

  const normalizeTheme = (mode) => {
    const key = typeof mode === 'string' ? mode.trim() : '';
    return key === 'light' || key === 'dark' ? key : 'auto';
  };

  const readStorage = (storageName, key) => {
    try {
      const store = globalThis[storageName];
      if (!store || typeof store.getItem !== 'function') return null;
      return store.getItem(key);
    } catch {
      return null;
    }
  };

  const writeStorage = (storageName, key, value) => {
    try {
      const store = globalThis[storageName];
      if (!store) return;
      if (value === null || value === undefined || value === '') {
        store.removeItem?.(key);
      } else {
        store.setItem?.(key, String(value));
      }
    } catch {}
  };

  const setRootAttr = (el, attr, value) => {
    if (!el) return;
    try {
      if (value === null || value === undefined || value === '') {
        if (typeof el.removeAttribute === 'function') {
          el.removeAttribute(attr);
        } else if (attr === 'data-skin' && el.dataset) {
          delete el.dataset.skin;
        } else if (attr === 'data-theme' && el.dataset) {
          delete el.dataset.theme;
        }
      } else if (typeof el.setAttribute === 'function') {
        el.setAttribute(attr, value);
      } else if (attr === 'data-skin' && el.dataset) {
        el.dataset.skin = value;
      } else if (attr === 'data-theme' && el.dataset) {
        el.dataset.theme = value;
      }
    } catch {}
  };

  const getRootAttr = (el, attr) => {
    if (!el) return '';
    try {
      if (typeof el.getAttribute === 'function') {
        const val = el.getAttribute(attr);
        if (val !== null && val !== undefined) return String(val);
      }
      if (el.dataset) {
        if (attr === 'data-skin' && el.dataset.skin) return String(el.dataset.skin);
        if (attr === 'data-theme' && el.dataset.theme) return String(el.dataset.theme);
      }
    } catch {}
    return '';
  };

  const readStoredSkin = () => normalizeSkin(readStorage('localStorage', STORAGE_KEY));

  const getSkin = () => {
    const attr = getRootAttr(document.documentElement, 'data-skin');
    if (attr && Object.prototype.hasOwnProperty.call(SKIN_MAP, attr)) return attr;
    return readStoredSkin();
  };

  const getTheme = () => {
    const attr = getRootAttr(document.documentElement, 'data-theme');
    if (attr === 'light' || attr === 'dark') return attr;
    const saved = readStorage('sessionStorage', THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    return 'auto';
  };

  const isWorkbench = () => {
    const body = document.body;
    if (!body) return false;
    try {
      if (body.classList && typeof body.classList.contains === 'function') {
        return body.classList.contains('wayon-workbench');
      }
      return String(body.className || '').split(/\s+/).includes('wayon-workbench');
    } catch {
      return false;
    }
  };

  const flashSwitch = (docEl) => {
    if (!docEl) return;
    setRootAttr(docEl, 'data-ux-theme-switching', '1');
    try { void docEl.offsetHeight; } catch {}
    const prev = switchTimers.get(docEl);
    if (prev) {
      try { clearTimeout(prev); } catch {}
    }
    const timer = setTimeout(() => {
      setRootAttr(docEl, 'data-ux-theme-switching', null);
      switchTimers.delete(docEl);
    }, SWITCH_FLASH_MS);
    if (timer && typeof timer.unref === 'function') timer.unref();
    switchTimers.set(docEl, timer);
  };

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  };

  const svgEl = (tag, attrs) => {
    const node = typeof document.createElementNS === 'function'
      ? document.createElementNS(SVG_NS, tag)
      : document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        node.setAttribute?.(k, String(v));
      }
    }
    return node;
  };

  const makePaletteIcon = () => {
    const svg = svgEl('svg', {
      viewBox: '0 0 24 24',
      width: '20',
      height: '20',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.65',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    });
    svg.append(
      svgEl('path', {
        d: 'M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z',
      }),
      svgEl('circle', { cx: '13.5', cy: '6.5', r: '1.1', fill: 'currentColor', stroke: 'none' }),
      svgEl('circle', { cx: '17.4', cy: '10.6', r: '1.1', fill: 'currentColor', stroke: 'none' }),
      svgEl('circle', { cx: '6.7', cy: '12.6', r: '1.1', fill: 'currentColor', stroke: 'none' }),
      svgEl('circle', { cx: '8.7', cy: '7.7', r: '1.1', fill: 'currentColor', stroke: 'none' }),
    );
    return svg;
  };

  const makeCloseIcon = () => {
    const svg = svgEl('svg', {
      viewBox: '0 0 24 24',
      width: '18',
      height: '18',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.85',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    });
    svg.append(svgEl('path', { d: 'M18 6 6 18M6 6l12 12' }));
    return svg;
  };

  const makeCheckIcon = () => {
    const svg = svgEl('svg', {
      viewBox: '0 0 24 24',
      width: '13',
      height: '13',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2.6',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    });
    svg.append(svgEl('path', { d: 'm5 12.5 4.5 4.5L19 7.5' }));
    return svg;
  };

  const setPressedClass = (node, active) => {
    if (!node) return;
    if (node.classList && typeof node.classList.toggle === 'function') {
      node.classList.toggle('is-active', Boolean(active));
    }
  };

  const syncFrameDoc = (frame, skin, theme, shouldSyncTheme, shouldFlash) => {
    if (!frame) return;
    let frameDoc = null;
    try {
      frameDoc = frame.contentDocument || frame.contentWindow?.document || null;
    } catch {
      return;
    }
    const frameRoot = frameDoc?.documentElement;
    if (!frameRoot) return;
    if (shouldFlash) flashSwitch(frameRoot);
    setRootAttr(frameRoot, 'data-skin', skin);
    if (shouldSyncTheme) {
      if (theme === 'light' || theme === 'dark') {
        setRootAttr(frameRoot, 'data-theme', theme);
      } else {
        setRootAttr(frameRoot, 'data-theme', null);
      }
    }
  };

  const bindFrameLoad = (frame) => {
    if (!frame || typeof frame.addEventListener !== 'function') return;
    if (boundFrames) {
      if (boundFrames.has(frame)) return;
      boundFrames.add(frame);
    } else {
      if (frame.__wayonSkinsBound) return;
      frame.__wayonSkinsBound = true;
    }
    try {
      frame.addEventListener('load', () => {
        syncFrameDoc(frame, getSkin(), getTheme(), isWorkbench(), false);
      });
    } catch {}
  };

  const syncFrames = (opts) => {
    if (typeof document.querySelectorAll !== 'function') return;
    const options = opts && typeof opts === 'object' ? opts : {};
    const skin = options.skin ? normalizeSkin(options.skin) : getSkin();
    const theme = options.theme !== undefined ? normalizeTheme(options.theme) : getTheme();
    const shouldSyncTheme = options.syncTheme !== undefined ? Boolean(options.syncTheme) : isWorkbench();
    const shouldFlash = Boolean(options.flash);
    let frames = [];
    try {
      frames = Array.from(document.querySelectorAll('iframe') || []);
    } catch {
      return;
    }
    for (const frame of frames) {
      bindFrameLoad(frame);
      syncFrameDoc(frame, skin, theme, shouldSyncTheme, shouldFlash);
    }
  };

  const getDialog = () => document.getElementById?.('wayon-skin-dialog') || null;
  const getTrigger = () => document.getElementById?.('wayon-skin-trigger') || null;

  const updateTriggerLabel = (skin) => {
    const trigger = getTrigger();
    if (!trigger) return;
    const meta = SKIN_MAP[skin] || SKIN_MAP[DEFAULT_SKIN];
    trigger.setAttribute?.('aria-label', `切换界面皮肤（当前：${meta.name}）`);
    trigger.setAttribute?.('data-skin-current', skin);
  };

  const syncDialogState = () => {
    const skin = getSkin();
    const theme = getTheme();
    const meta = SKIN_MAP[skin] || SKIN_MAP[DEFAULT_SKIN];
    updateTriggerLabel(skin);
    syncRetroSkinBtn(skin);

    const curName = document.getElementById?.('wayon-skin-current-name');
    if (curName) curName.textContent = meta.name;

    const dialog = getDialog();
    if (!dialog || typeof dialog.querySelectorAll !== 'function') return;

    const cards = Array.from(dialog.querySelectorAll('.ws-card') || []);
    for (const card of cards) {
      const active = card.getAttribute?.('data-skin-opt') === skin;
      card.setAttribute?.('aria-checked', active ? 'true' : 'false');
      card.setAttribute?.('tabindex', active ? '0' : '-1');
      setPressedClass(card, active);
    }

    const themeBtns = Array.from(dialog.querySelectorAll('.ws-theme-btn') || []);
    for (const btn of themeBtns) {
      const active = btn.getAttribute?.('data-theme-opt') === theme;
      btn.setAttribute?.('aria-pressed', active ? 'true' : 'false');
      setPressedClass(btn, active);
    }
  };

  const emitSkinChange = (skin) => {
    if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
    try {
      const ev = typeof CustomEvent === 'function'
        ? new CustomEvent('wayon-skin-change', { detail: { skin } })
        : { type: 'wayon-skin-change', detail: { skin } };
      window.dispatchEvent(ev);
    } catch {}
  };

  const applySkin = (id, opts) => {
    const options = opts && typeof opts === 'object' ? opts : {};
    const next = normalizeSkin(id);
    const docEl = document.documentElement;
    if (docEl) {
      if (options.flash !== false) flashSwitch(docEl);
      setRootAttr(docEl, 'data-skin', next);
    }
    if (options.persist !== false) {
      writeStorage('localStorage', STORAGE_KEY, next);
    }
    syncFrames({ skin: next, syncTheme: isWorkbench(), flash: options.flash !== false });
    syncDialogState();
    syncRetroMenubar({ skin: next });
    if (options.emit !== false) emitSkinChange(next);
    return next;
  };

  const setSkin = (id) => applySkin(id, { flash: true, persist: true, emit: true });

  const setTheme = (mode) => {
    const next = normalizeTheme(mode);
    const docEl = document.documentElement;
    if (docEl) {
      flashSwitch(docEl);
      if (next === 'light' || next === 'dark') {
        setRootAttr(docEl, 'data-theme', next);
      } else {
        setRootAttr(docEl, 'data-theme', null);
      }
    }
    writeStorage('sessionStorage', THEME_KEY, next === 'auto' ? null : next);
    syncFrames({ skin: getSkin(), theme: next, syncTheme: true, flash: true });
    syncDialogState();
    return next;
  };

  const handleDialogClose = () => {
    if (!dialogWasOpen) return;
    dialogWasOpen = false;
    const trigger = getTrigger();
    trigger?.setAttribute?.('aria-expanded', 'false');
    const rmSkinBtn = getRetroMenubar()?.querySelector?.('.ws-rm-skin-btn');
    rmSkinBtn?.setAttribute?.('aria-expanded', 'false');
    try {
      trigger?.focus?.({ preventScroll: true });
    } catch {
      try { trigger?.focus?.(); } catch {}
    }
  };

  const isDialogOpen = (dialog) => {
    if (!dialog) return false;
    return Boolean(dialog.open || dialog.hasAttribute?.('open'));
  };

  const closeDialog = () => {
    const dialog = getDialog();
    if (!dialog) return false;
    if (isDialogOpen(dialog)) {
      if (typeof dialog.close === 'function') {
        try { dialog.close(); } catch {
          dialog.removeAttribute?.('open');
          dialog.open = false;
        }
      } else {
        dialog.removeAttribute?.('open');
        try { dialog.open = false; } catch {}
      }
    }
    handleDialogClose();
    return true;
  };

  const getGridColumns = () => {
    try {
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        if (window.matchMedia('(max-width: 639px)').matches) return 2;
      }
    } catch {}
    return 3;
  };

  const buildThumb = () => {
    const thumb = el('span', 'ws-thumb');
    thumb.setAttribute?.('aria-hidden', 'true');

    const bar = el('span', 'ws-t-bar');
    const dots = el('span', 'ws-t-dots');
    dots.append(el('span', 'ws-t-dot'), el('span', 'ws-t-dot'), el('span', 'ws-t-dot'));
    bar.append(dots);

    const body = el('span', 'ws-t-body');
    const rail = el('span', 'ws-t-rail');
    const main = el('span', 'ws-t-main');
    main.append(el('span', 'ws-t-line'), el('span', 'ws-t-line is-short'), el('span', 'ws-t-cta'));
    const deck = el('span', 'ws-t-deck');
    body.append(rail, main, deck);

    thumb.append(bar, body);
    return thumb;
  };

  const buildDialog = () => {
    const existing = getDialog();
    if (existing) return existing;

    const dialog = el('dialog');
    dialog.id = 'wayon-skin-dialog';
    dialog.setAttribute?.('closedby', 'any');
    dialog.setAttribute?.('aria-labelledby', 'wayon-skin-dialog-title');

    const head = el('div', 'ws-head');
    const titleWrap = el('div', 'ws-head-title');
    const title = el('h2', 'ws-title', '界面风格');
    title.id = 'wayon-skin-dialog-title';
    const sub = el('p', 'ws-sub', '6 套主题 · 实时切换');
    titleWrap.append(title, sub);

    const headActs = el('div', 'ws-head-acts');
    const themeSeg = el('div', 'ws-theme-seg');
    themeSeg.setAttribute?.('role', 'group');
    themeSeg.setAttribute?.('aria-label', '明暗模式');
    for (const opt of THEME_OPTIONS) {
      const tBtn = el('button', 'ws-theme-btn', opt.label);
      tBtn.type = 'button';
      tBtn.setAttribute?.('data-theme-opt', opt.id);
      tBtn.setAttribute?.('aria-pressed', 'false');
      tBtn.addEventListener?.('click', () => {
        setTheme(opt.id);
      });
      themeSeg.append(tBtn);
    }

    const closeBtn = el('button', 'ws-close');
    closeBtn.type = 'button';
    closeBtn.setAttribute?.('aria-label', '关闭');
    closeBtn.append(makeCloseIcon());
    closeBtn.addEventListener?.('click', () => {
      closeDialog();
    });

    headActs.append(themeSeg, closeBtn);
    head.append(titleWrap, headActs);

    const grid = el('div', 'ws-grid');
    grid.setAttribute?.('role', 'radiogroup');
    grid.setAttribute?.('aria-label', '选择界面皮肤');

    for (const skin of SKINS) {
      const card = el('button', 'ws-card');
      card.type = 'button';
      card.setAttribute?.('role', 'radio');
      card.setAttribute?.('data-skin-opt', skin.id);
      card.setAttribute?.('aria-checked', 'false');
      card.setAttribute?.('tabindex', '-1');

      const meta = el('span', 'ws-meta');
      meta.append(el('span', 'ws-name', skin.name), el('span', 'ws-desc', skin.desc));

      const check = el('span', 'ws-check');
      check.setAttribute?.('aria-hidden', 'true');
      check.append(makeCheckIcon());

      card.append(buildThumb(), meta, check);
      card.addEventListener?.('click', () => {
        setSkin(skin.id);
      });
      grid.append(card);
    }

    grid.addEventListener?.('keydown', (e) => {
      if (!e) return;
      const key = e.key;
      if (
        key !== 'ArrowRight' &&
        key !== 'ArrowLeft' &&
        key !== 'ArrowDown' &&
        key !== 'ArrowUp' &&
        key !== 'Home' &&
        key !== 'End'
      ) {
        return;
      }
      const cards = typeof grid.querySelectorAll === 'function'
        ? Array.from(grid.querySelectorAll('.ws-card') || [])
        : [];
      if (!cards.length) return;
      let idx = cards.indexOf(document.activeElement);
      if (idx < 0) {
        idx = SKINS.findIndex((s) => s.id === getSkin());
        if (idx < 0) idx = 0;
      }
      const len = cards.length;
      const cols = getGridColumns();
      let next = idx;
      if (key === 'ArrowRight') next = (idx + 1) % len;
      else if (key === 'ArrowLeft') next = (idx - 1 + len) % len;
      else if (key === 'ArrowDown') next = (idx + cols) % len;
      else if (key === 'ArrowUp') next = (idx - cols + len) % len;
      else if (key === 'Home') next = 0;
      else if (key === 'End') next = len - 1;
      e.preventDefault?.();
      const targetCard = cards[next];
      const targetSkin = targetCard?.getAttribute?.('data-skin-opt');
      if (targetSkin) setSkin(targetSkin);
      try { targetCard?.focus?.({ preventScroll: true }); } catch {
        try { targetCard?.focus?.(); } catch {}
      }
    });

    dialog.addEventListener?.('close', () => {
      handleDialogClose();
    });

    dialog.addEventListener?.('cancel', () => {
      // Allow native Esc dismissal; close event handles state and focus return.
    });

    // Backdrop click fallback for browsers without native closedby="any" support.
    dialog.addEventListener?.('click', (e) => {
      if (!e || e.target !== dialog || e.detail === 0) return;
      const rect = typeof dialog.getBoundingClientRect === 'function'
        ? dialog.getBoundingClientRect()
        : null;
      if (rect && rect.width > 0 && rect.height > 0) {
        const inside = (
          e.clientX >= rect.left &&
          e.clientX <= rect.right &&
          e.clientY >= rect.top &&
          e.clientY <= rect.bottom
        );
        if (inside) return;
      }
      closeDialog();
    });

    dialog.append(head, grid);
    document.body?.append?.(dialog);
    syncDialogState();
    return dialog;
  };

  const openDialog = () => {
    if (!isWorkbench() || !document.body) return false;
    mountUI();
    const dialog = buildDialog();
    if (!dialog) return false;
    syncDialogState();
    dialogWasOpen = true;
    const trigger = getTrigger();
    trigger?.setAttribute?.('aria-expanded', 'true');
    const rmSkinBtn = getRetroMenubar()?.querySelector?.('.ws-rm-skin-btn');
    rmSkinBtn?.setAttribute?.('aria-expanded', 'true');
    if (!isDialogOpen(dialog)) {
      if (typeof dialog.showModal === 'function') {
        try {
          dialog.showModal();
        } catch {
          dialog.setAttribute?.('open', '');
          try { dialog.open = true; } catch {}
        }
      } else {
        dialog.setAttribute?.('open', '');
        try { dialog.open = true; } catch {}
      }
    }
    const activeSkin = getSkin();
    const activeCard = typeof dialog.querySelector === 'function'
      ? dialog.querySelector(`.ws-card[data-skin-opt="${activeSkin}"]`)
      : null;
    try { activeCard?.focus?.({ preventScroll: true }); } catch {
      try { activeCard?.focus?.(); } catch {}
    }
    return true;
  };

  const buildTrigger = () => {
    const btn = el('button', 'wayon-skin-trigger');
    btn.id = 'wayon-skin-trigger';
    btn.type = 'button';
    btn.title = '切换界面皮肤（6 套）';
    btn.setAttribute?.('title', '切换界面皮肤（6 套）');
    btn.setAttribute?.('data-tip', '切换界面皮肤（6 套）');
    btn.setAttribute?.('aria-haspopup', 'dialog');
    btn.setAttribute?.('aria-expanded', 'false');
    const meta = SKIN_MAP[getSkin()] || SKIN_MAP[DEFAULT_SKIN];
    btn.setAttribute?.('aria-label', `切换界面皮肤（当前：${meta.name}）`);
    btn.setAttribute?.('data-skin-current', meta.id);
    btn.append(makePaletteIcon(), el('span', 'ux-label', '换肤'));
    btn.addEventListener?.('click', () => {
      openDialog();
    });
    return btn;
  };

  const isDesktopViewport = () => {
    try {
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        const mql = window.matchMedia('(min-width: 1024px)');
        if (mql && typeof mql.matches === 'boolean') {
          if (typeof mql.addEventListener === 'function' || typeof mql.addListener === 'function' || typeof mql.media === 'string') {
            return mql.matches;
          }
          if (window.matchMedia('(max-width: 1023px)')?.matches) return false;
        }
      }
      if (typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth > 0) {
        return window.innerWidth >= 1024;
      }
    } catch {}
    return true;
  };

  const bindDesktopViewportListener = () => {
    if (desktopMqlBound || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    try {
      const mql = window.matchMedia('(min-width: 1024px)');
      if (!mql) return;
      const onChange = () => {
        if (!isWorkbench()) return;
        mountTriggerForViewport();
      };
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', onChange);
        desktopMql = mql;
        desktopMqlBound = true;
      } else if (typeof mql.addListener === 'function') {
        mql.addListener(onChange);
        desktopMql = mql;
        desktopMqlBound = true;
      }
    } catch {}
  };

  const mountTriggerForViewport = () => {
    bindDesktopViewportListener();
    const desktop = isDesktopViewport();
    const existing = getTrigger();
    if (!desktop) {
      if (!document.body) return false;
      const btn = existing || buildTrigger();
      btn.setAttribute?.('data-mobile-float', '1');
      if (btn.parentNode !== document.body) {
        document.body.append?.(btn);
      }
      return true;
    }

    const footer = document.querySelector?.('.sidebar-footer') || null;
    if (!footer) return false;
    const btn = existing || buildTrigger();
    btn.removeAttribute?.('data-mobile-float');
    const accountSettings = document.getElementById?.('account-settings') || null;
    const targetParent = (accountSettings && accountSettings.parentNode === footer)
      ? footer
      : (accountSettings && accountSettings.parentNode && typeof accountSettings.parentNode.insertBefore === 'function'
        ? accountSettings.parentNode
        : null);
    if (targetParent && typeof targetParent.insertBefore === 'function') {
      const children = targetParent.children;
      const idxBtn = children ? Array.prototype.indexOf.call(children, btn) : -1;
      const idxAcc = children ? Array.prototype.indexOf.call(children, accountSettings) : -1;
      if (btn.parentNode !== targetParent || (idxAcc >= 0 && (idxBtn < 0 || idxBtn > idxAcc))) {
        targetParent.insertBefore(btn, accountSettings);
      }
    } else if (btn.parentNode !== footer) {
      footer.append?.(btn);
    }
    return true;
  };

  const mountSettingsRow = () => {
    const accountSettings = document.getElementById?.('account-settings') || null;
    if (!accountSettings) return false;
    if (accountSettings.querySelector?.('.wayon-skin-settings-row')) return true;

    const row = el('div', 'wayon-skin-settings-row');
    const info = el('div', 'ws-settings-info');
    const label = el('span', 'ws-settings-label', '界面风格');
    const meta = SKIN_MAP[getSkin()] || SKIN_MAP[DEFAULT_SKIN];
    const current = el('strong', 'ws-settings-cur', meta.name);
    current.id = 'wayon-skin-current-name';
    info.append(label, current);

    const openBtn = el('button', 'ws-settings-btn', '更换皮肤');
    openBtn.type = 'button';
    openBtn.addEventListener?.('click', () => {
      try { accountSettings.open = false; } catch {}
      accountSettings.removeAttribute?.('open');
      openDialog();
    });

    row.append(info, openBtn);
    accountSettings.append?.(row);
    return true;
  };

  const nodeHasIframe = (node) => {
    if (!node || node.nodeType !== 1) return false;
    if (String(node.tagName || '').toUpperCase() === 'IFRAME') return true;
    try {
      return Boolean(node.querySelector?.('iframe'));
    } catch {
      return false;
    }
  };

  const handleContainerMutations = (records) => {
    if (!Array.isArray(records) || !records.length) return;
    for (const rec of records) {
      const added = rec?.addedNodes;
      if (!added || !added.length) continue;
      for (const node of added) {
        if (nodeHasIframe(node)) {
          syncFrames({ syncTheme: isWorkbench(), flash: false });
          return;
        }
      }
    }
  };

  const observeIframeContainers = () => {
    if (typeof MutationObserver !== 'function') return;

    const listEl = document.getElementById?.('list');
    if (listEl && !listObserver) {
      listObserver = new MutationObserver(handleContainerMutations);
      try { listObserver.observe(listEl, { childList: true }); } catch {}
    }

    const mocksEl = document.getElementById?.('mocks-panel');
    if (mocksEl && !mocksObserver) {
      mocksObserver = new MutationObserver(handleContainerMutations);
      try { mocksObserver.observe(mocksEl, { childList: true }); } catch {}
      if (mainObserver) {
        try { mainObserver.disconnect(); } catch {}
        mainObserver = null;
      }
    } else if (!mocksEl && !mainObserver) {
      const mainEl = document.querySelector?.('.main-content');
      if (mainEl) {
        mainObserver = new MutationObserver((records) => {
          for (const rec of records || []) {
            for (const node of rec?.addedNodes || []) {
              if (node && node.nodeType === 1 && (node.id === 'mocks-panel' || nodeHasIframe(node))) {
                const mounted = document.getElementById?.('mocks-panel');
                if (mounted && !mocksObserver) {
                  mocksObserver = new MutationObserver(handleContainerMutations);
                  try { mocksObserver.observe(mounted, { childList: true }); } catch {}
                  try { mainObserver?.disconnect(); } catch {}
                  mainObserver = null;
                }
                syncFrames({ syncTheme: isWorkbench(), flash: false });
                return;
              }
            }
          }
        });
        try { mainObserver.observe(mainEl, { childList: true }); } catch {}
      }
    }
  };

  const makeWayonLogo = () => {
    const svg = svgEl('svg', {
      class: 'ws-rm-logo',
      viewBox: '0 0 350 217',
      width: '22',
      height: '14',
      'aria-hidden': 'true',
    });
    svg.append(svgEl('path', { fill: 'currentColor', d: WAYON_LOGO_PATH }));
    return svg;
  };

  const makeWifiIcon = () => {
    const svg = svgEl('svg', {
      class: 'ws-rm-icon ws-rm-wifi',
      viewBox: '0 0 18 14',
      width: '15',
      height: '12',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.6',
      'stroke-linecap': 'round',
      'aria-hidden': 'true',
    });
    svg.append(
      svgEl('path', { d: 'M1.5 5.2a11.2 11.2 0 0 1 15 0' }),
      svgEl('path', { d: 'M4.4 8.2a7.1 7.1 0 0 1 9.2 0' }),
      svgEl('circle', { cx: '9', cy: '11.4', r: '1.15', fill: 'currentColor', stroke: 'none' }),
    );
    return svg;
  };

  const makeBatteryIcon = () => {
    const svg = svgEl('svg', {
      class: 'ws-rm-icon ws-rm-battery',
      viewBox: '0 0 24 12',
      width: '20',
      height: '11',
      fill: 'none',
      'aria-hidden': 'true',
    });
    svg.append(
      svgEl('rect', { x: '1', y: '1.5', width: '19', height: '9', rx: '1.8', stroke: 'currentColor', 'stroke-width': '1.4' }),
      svgEl('rect', { x: '3.2', y: '3.5', width: '13.2', height: '5', rx: '0.8', fill: 'currentColor' }),
      svgEl('path', { d: 'M21.4 4.2v3.6a1.1 1.1 0 0 0 1.1-1.1V5.3a1.1 1.1 0 0 0-1.1-1.1Z', fill: 'currentColor' }),
    );
    return svg;
  };

  const pad2 = (n) => (n < 10 ? `0${n}` : String(n));

  const formatRetroClock = (date) => {
    const now = date || new Date();
    const y = now.getFullYear();
    const m = pad2(now.getMonth() + 1);
    const d = pad2(now.getDate());
    const hh = pad2(now.getHours());
    const mm = pad2(now.getMinutes());
    return `${y}/${m}/${d} ${hh}:${mm}`;
  };

  const isRetroSkin = (skin) => String(skin || getSkin()).startsWith('retro-');

  const getRetroMenubar = () => document.getElementById?.('wayon-retro-menubar') || null;

  const hasBodyFlag = (body, attr, camel) => {
    if (!body) return false;
    try {
      if (typeof body.hasAttribute === 'function' && body.hasAttribute(attr)) return true;
      if (body.dataset && Object.prototype.hasOwnProperty.call(body.dataset, camel)) {
        const val = body.dataset[camel];
        return val !== undefined && val !== null && val !== 'false';
      }
    } catch {}
    return false;
  };

  const getBodyMode = (body) => {
    if (!body) return '';
    try {
      if (typeof body.getAttribute === 'function') {
        const attr = body.getAttribute('data-mode');
        if (attr !== null && attr !== undefined && attr !== '') return String(attr);
      }
      if (body.dataset && body.dataset.mode) return String(body.dataset.mode);
    } catch {}
    return '';
  };

  const getActiveRetroTarget = () => {
    const body = document.body;
    if (!body) return '';
    if (hasBodyFlag(body, 'data-feedback-open', 'feedbackOpen')) return 'feedback';
    if (hasBodyFlag(body, 'data-library-open', 'libraryOpen')) return 'library';
    if (hasBodyFlag(body, 'data-memo-open', 'memoOpen')) return 'memo';
    if (hasBodyFlag(body, 'data-mocks-open', 'mocksOpen')) return 'mocks';
    if (hasBodyFlag(body, 'data-aircon-open', 'airconOpen')) return 'notice';
    if (hasBodyFlag(body, 'data-ledger-open', 'ledgerOpen')) return '';
    const mode = getBodyMode(body);
    if (mode === 'plan' || mode === 'done' || mode === 'chasing' || mode === 'notice') return mode;
    if (mode === 'classroom') return 'rooms';
    return '';
  };

  const readSubtabCount = (tabId) => {
    if (!tabId) return '';
    const tab = document.getElementById?.(tabId);
    if (!tab) return '';
    const badge = tab.querySelector?.('.ux-badge');
    if (!badge) return '';
    if (badge.hasAttribute?.('data-zero')) return '';
    const txt = String(badge.textContent || '').trim();
    if (!txt || txt === '0') return '';
    return txt;
  };

  const stopRetroClock = () => {
    if (!retroClockTimer) return;
    try {
      if (typeof window !== 'undefined' && typeof window.clearInterval === 'function') {
        window.clearInterval(retroClockTimer);
      }
    } catch {}
    retroClockTimer = 0;
  };

  const updateRetroClock = () => {
    const bar = getRetroMenubar();
    const clock = bar?.querySelector?.('.ws-rm-clock');
    if (!clock) return;
    const next = formatRetroClock();
    if (clock.textContent !== next) clock.textContent = next;
  };

  const syncRetroClockTimer = (skin) => {
    if (!isWorkbench() || !isRetroSkin(skin)) {
      stopRetroClock();
      return;
    }
    if (retroClockTimer) return;
    if (typeof window === 'undefined' || typeof window.setInterval !== 'function') return;
    try {
      const handle = window.setInterval(() => {
        if (!isWorkbench() || !isRetroSkin()) {
          stopRetroClock();
          return;
        }
        updateRetroClock();
      }, RETRO_CLOCK_MS);
      if (handle && typeof handle.unref === 'function') handle.unref();
      retroClockTimer = handle || 0;
    } catch {}
  };

  const syncRetroSkinBtn = (skin) => {
    const bar = getRetroMenubar();
    const btn = bar?.querySelector?.('.ws-rm-skin-btn');
    if (!btn) return;
    const cur = skin ? normalizeSkin(skin) : getSkin();
    const meta = SKIN_MAP[cur] || SKIN_MAP[DEFAULT_SKIN];
    const shortName = SKIN_SHORT_NAMES[cur] || meta.name;
    if (btn.textContent !== shortName) btn.textContent = shortName;
    const label = `切换界面皮肤（当前：${meta.name}）`;
    btn.setAttribute?.('aria-label', label);
    btn.setAttribute?.('title', label);
    btn.setAttribute?.('data-skin-current', cur);
  };

  const syncRetroMenuItems = () => {
    const bar = getRetroMenubar();
    if (!bar || typeof bar.querySelectorAll !== 'function') return;
    const activeTarget = getActiveRetroTarget();
    const buttons = Array.from(bar.querySelectorAll('.ws-rm-item') || []);
    for (const btn of buttons) {
      const target = btn.getAttribute?.('data-rm-target') || '';
      const item = RETRO_MENU_ITEMS.find((entry) => entry.target === target);
      const isActive = Boolean(target && target === activeTarget);
      setPressedClass(btn, isActive);
      if (isActive) btn.setAttribute?.('aria-current', 'page');
      else btn.removeAttribute?.('aria-current');
      if (item) {
        const count = item.badgeTabId ? readSubtabCount(item.badgeTabId) : '';
        const nextText = count ? `${item.label} (${count})` : item.label;
        const lbl = btn.querySelector?.('.ws-rm-lbl') || btn;
        if (lbl.textContent !== nextText) lbl.textContent = nextText;
      }
    }
  };

  const observeSubtabs = () => {
    if (typeof MutationObserver !== 'function') return;
    const subtabs = document.getElementById?.('subtabs');
    if (!subtabs || retroSubtabsObserver) return;
    retroSubtabsObserver = new MutationObserver(() => {
      if (!isWorkbench() || !isRetroSkin()) return;
      syncRetroMenuItems();
    });
    try {
      retroSubtabsObserver.observe(subtabs, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['data-zero'],
      });
    } catch {}
  };

  const observeRetroMenubarState = () => {
    if (typeof MutationObserver !== 'function') return;
    if (document.body && !retroBodyObserver) {
      retroBodyObserver = new MutationObserver(() => {
        if (!isWorkbench() || !isRetroSkin()) return;
        observeSubtabs();
        syncRetroMenuItems();
      });
      try {
        retroBodyObserver.observe(document.body, {
          attributes: true,
          attributeFilter: Array.from(RETRO_BODY_ATTRS),
        });
      } catch {}
    }
    observeSubtabs();
  };

  const syncRetroMenubar = (opts) => {
    if (!isWorkbench()) {
      stopRetroClock();
      return;
    }
    const options = opts && typeof opts === 'object' ? opts : {};
    const skin = options.skin ? normalizeSkin(options.skin) : getSkin();
    const bar = getRetroMenubar();
    if (!bar) {
      stopRetroClock();
      return;
    }
    syncRetroSkinBtn(skin);
    if (options.force || isRetroSkin(skin)) {
      observeSubtabs();
      syncRetroMenuItems();
      updateRetroClock();
    }
    syncRetroClockTimer(skin);
  };

  const buildRetroMenubar = () => {
    const bar = el('header', 'ws-retro-menubar');
    bar.id = 'wayon-retro-menubar';
    bar.setAttribute?.('aria-label', 'Wayon OS 菜单栏');
    bar.setAttribute?.('data-icon-lock', '1');

    const left = el('div', 'ws-rm-left');
    const brand = el('span', 'ws-rm-brand', 'leo · Wayon OS');
    const sep = el('span', 'ws-rm-sep', '|');
    sep.setAttribute?.('aria-hidden', 'true');

    const nav = el('nav', 'ws-rm-nav');
    nav.setAttribute?.('aria-label', '系统菜单导航');
    for (const item of RETRO_MENU_ITEMS) {
      const btn = el('button', 'ws-rm-item');
      btn.type = 'button';
      btn.setAttribute?.('data-rm-target', item.target);
      btn.setAttribute?.('data-icon-lock', '1');
      btn.append(el('span', 'ws-rm-lbl', item.label));
      btn.addEventListener?.('click', () => {
        if (item.navId) document.getElementById?.(item.navId)?.click?.();
        if (item.tabId) document.getElementById?.(item.tabId)?.click?.();
      });
      nav.append(btn);
    }
    left.append(makeWayonLogo(), brand, sep, nav);

    const right = el('div', 'ws-rm-right');
    const skinBtn = el('button', 'ws-rm-skin-btn');
    skinBtn.type = 'button';
    skinBtn.setAttribute?.('aria-haspopup', 'dialog');
    skinBtn.setAttribute?.('aria-expanded', 'false');
    skinBtn.addEventListener?.('click', () => {
      openDialog();
    });

    const clock = el('span', 'ws-rm-clock');
    right.append(skinBtn, makeWifiIcon(), makeBatteryIcon(), clock);

    bar.append(left, right);
    return bar;
  };

  const mountRetroMenubar = () => {
    if (!isWorkbench() || !document.body) return false;
    let bar = getRetroMenubar();
    if (!bar) {
      bar = buildRetroMenubar();
      if (typeof document.body.insertBefore === 'function') {
        document.body.insertBefore(bar, document.body.firstChild || null);
      } else {
        document.body.append?.(bar);
      }
      syncRetroMenubar({ force: true });
    }
    return true;
  };

  const mountUI = () => {
    if (!isWorkbench()) return false;
    const triggerOk = mountTriggerForViewport();
    const settingsOk = mountSettingsRow();
    mountRetroMenubar();
    buildDialog();
    observeIframeContainers();
    observeRetroMenubarState();
    syncDialogState();
    syncRetroMenubar();
    return triggerOk && settingsOk;
  };

  const scheduleMountRetry = () => {
    if (!isWorkbench() || mountRetryTimer || mountRetries >= 5) return;
    const delay = 80 * (2 ** mountRetries);
    mountRetries += 1;
    mountRetryTimer = setTimeout(() => {
      mountRetryTimer = 0;
      const done = mountUI();
      syncFrames({ syncTheme: isWorkbench(), flash: false });
      if (!done) scheduleMountRetry();
    }, delay);
    if (mountRetryTimer && typeof mountRetryTimer.unref === 'function') mountRetryTimer.unref();
  };

  const bindGlobalListeners = () => {
    if (listenersBound || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    listenersBound = true;
    try {
      window.addEventListener('storage', (e) => {
        if (!e || (e.key !== null && e.key !== STORAGE_KEY)) return;
        const next = 'newValue' in e
          ? normalizeSkin(e.newValue)
          : readStoredSkin();
        applySkin(next, { flash: true, persist: false, emit: true });
      });
    } catch {}
    try {
      window.addEventListener('load', () => {
        mountUI();
        syncFrames({ syncTheme: isWorkbench(), flash: false });
      });
    } catch {}
    try {
      window.addEventListener('pagehide', stopRetroClock);
      window.addEventListener('beforeunload', stopRetroClock);
      window.addEventListener('pageshow', () => {
        if (isWorkbench() && isRetroSkin()) syncRetroMenubar();
      });
    } catch {}
  };

  // Apply persisted skin synchronously before first paint.
  const initialSkin = readStoredSkin();
  setRootAttr(document.documentElement, 'data-skin', initialSkin);

  bindGlobalListeners();

  const init = () => {
    const done = mountUI();
    syncFrames({ skin: getSkin(), theme: getTheme(), syncTheme: isWorkbench(), flash: false });
    if (isWorkbench() && !done) scheduleMountRetry();
  };

  if (document.readyState === 'loading' && typeof document.addEventListener === 'function') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }

  globalThis.wayonSkins = {
    SKINS,
    getSkin,
    setSkin,
    getTheme,
    setTheme,
    openDialog,
    closeDialog,
    syncFrames,
  };
})();
