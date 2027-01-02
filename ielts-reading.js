// Wayon IELTS Reading Bank · Embedded in「资料 › 题库」& Standalone Fullscreen (ielts-reading.html).
// Owner-only private tables: public.wayon_ielts_tests, wayon_ielts_attempts, wayon_ielts_error_notes.
// Local-first zero-latency editing in localStorage + unified milestone cloud sync.
(() => {
  if (globalThis.wayonIeltsReading || typeof document === 'undefined') return;

  const ASSET_VER = '20270102-06';
  const STANDALONE_URL = './ielts-reading.html';
  const SPLIT_STORAGE_KEY = 'wayon-ielts-split-ratio';
  const LOCAL_DRAFT_PREFIX = 'wayon-ielts-local-v1:';
  const PDF_BUCKET = 'wayon-ielts-pdfs';
  const CLOUD_TIMEOUT_MS = 25000;

  const SVG = {
    external: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 5h5v5"/><path d="M10 14L19 5"/><path d="M19 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10.5L12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-4v-5.5a1 1 0 0 0-1-1h-3a1 1 0 0 0-1 1v5.5h-4A1.5 1.5 0 0 1 4 19z"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M18 6l-1 14H7L6 6"/><path d="M10 11v5M14 11v5"/></svg>',
    cloud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18h10a4 4 0 0 0 .5-7.97A5.5 5.5 0 0 0 6.8 8.7 3.8 3.8 0 0 0 7 18z"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4"/><path d="M7.5 8.5L12 4l4.5 4.5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="M7.5 10.5L12 15l4.5-4.5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6a.9.9 0 0 0 1.38.76l10.6-6.8a.9.9 0 0 0 0-1.52L9.38 4.44A.9.9 0 0 0 8 5.2z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.1"/><rect x="13.5" y="5" width="4" height="14" rx="1.1"/></svg>',
    eraser: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M14.6 4.4a2 2 0 0 1 2.83 0l2.17 2.17a2 2 0 0 1 0 2.83L9.5 19.5H5.2l-1.8-1.8a2 2 0 0 1 0-2.83z" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/><path d="M8.5 10.5l5 5" stroke="currentColor" stroke-width="1.65"/><path d="M9.5 19.5H20" stroke="currentColor" stroke-opacity=".75" stroke-width="1.65" stroke-linecap="round"/></svg>',
    highlighter: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M14.8 3.6l5.6 5.6-8.4 8.4-5.6-5.6z" fill="#FACC15" fill-opacity=".55" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M6.4 12l-2.4 5.4 3.6 3.6L13 18.6" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M4 21h5.5" stroke="#EAB308" stroke-width="2" stroke-linecap="round"/></svg>',
    checkCircle: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity=".14" stroke="currentColor" stroke-width="1.7"/><path d="M8 12.2l2.7 2.7L16.3 9" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    xCircle: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity=".14" stroke="currentColor" stroke-width="1.7"/><path d="M9 9l6 6M15 9l-6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    gradCap: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 4L2.5 9l9.5 5 9.5-5L12 4z" fill="var(--ir-blue)" fill-opacity=".18" stroke="var(--ir-blue)" stroke-width="1.65" stroke-linejoin="round"/><path d="M6 11v5c0 1.8 2.7 3.2 6 3.2s6-1.4 6-3.2v-5" stroke="var(--ir-blue)" stroke-width="1.65" stroke-linecap="round"/></svg>',
    target: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8.5" stroke="var(--ir-blue)" stroke-width="1.65"/><circle cx="12" cy="12" r="4.5" stroke="var(--ir-blue)" stroke-width="1.65"/><circle cx="12" cy="12" r="1.5" fill="var(--ir-blue)"/></svg>',
    alertDot: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="7.5" fill="var(--ir-bad-fg)" fill-opacity=".18" stroke="var(--ir-bad-fg)" stroke-width="1.7"/><circle cx="12" cy="12" r="2.8" fill="var(--ir-bad-fg)"/></svg>',
    swap: '<svg viewBox="0 0 24 24" fill="none" stroke="var(--ir-blue)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3l3.5 3.5L17 10"/><path d="M3.5 6.5h17"/><path d="M7 14l-3.5 3.5L7 21"/><path d="M20.5 17.5h-17"/></svg>',
    teacher: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="8" r="3.5" fill="var(--ir-blue)" fill-opacity=".16" stroke="var(--ir-blue)" stroke-width="1.65"/><path d="M5 19.5c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" stroke="var(--ir-blue)" stroke-width="1.65" stroke-linecap="round"/></svg>',
    docPage: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4" y="2.5" width="16" height="19" rx="2.5" fill="var(--ir-blue)" fill-opacity=".12" stroke="var(--ir-blue)" stroke-width="1.6"/><path d="M8 7.5h8M8 11.5h8M8 15.5h5" stroke="var(--ir-blue)" stroke-width="1.6" stroke-linecap="round"/></svg>',
  };

  let corePromise = null;
  let coreMod = null;
  function loadCore() {
    if (coreMod) return Promise.resolve(coreMod);
    if (!corePromise) {
      corePromise = import(`./ielts-reading-core.mjs?v=${ASSET_VER}`)
        .catch(() => import('./ielts-reading-core.mjs'))
        .then((m) => { coreMod = m; return m; });
    }
    return corePromise;
  }

  function ensureStyles() {
    if (document.getElementById('wayon-ielts-reading-css')) return;
    const link = document.createElement('link');
    link.id = 'wayon-ielts-reading-css';
    link.rel = 'stylesheet';
    link.href = `./ielts-reading.css?v=${ASSET_VER}`;
    document.head?.append(link);
  }

  const genUuid = () => (globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      return (c === 'x' ? r : ((r & 3) | 8)).toString(16);
    }));

  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  };

  // Wrap button label in <span class="ir-btn-txt"> so legacy workbench button translator skips it.
  const makeBtn = (cls, text, onclick, { svg, tip, label, pressed, disabled } = {}) => {
    const b = make('button', cls);
    b.type = 'button';
    if (svg) {
      const ic = make('span', 'ir-ic');
      ic.innerHTML = svg;
      b.append(ic);
    }
    if (text !== undefined && text !== '') b.append(make('span', 'ir-btn-txt', text));
    if (onclick) b.addEventListener('click', onclick);
    if (label) b.setAttribute('aria-label', label);
    if (pressed !== undefined) b.setAttribute('aria-pressed', String(Boolean(pressed)));
    if (disabled) b.disabled = true;
    const t = tip || (text ? '' : label) || '';
    if (t) { b.dataset.tip = t; b.title = t; }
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
    if (typeof globalThis.wayonVocab?.flash === 'function' && !document.body?.classList.contains('ir-standalone-page')) {
      globalThis.wayonVocab.flash(msg, bad);
      return;
    }
    if (!toastEl) {
      toastEl = make('div', 'ir-toast');
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body?.append(toastEl);
    }
    toastEl.textContent = String(msg || '');
    toastEl.classList.toggle('bad', Boolean(bad));
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { if (toastEl) toastEl.hidden = true; }, 2200);
  }

  async function copyPlain(text) {
    const val = String(text || '');
    if (!val) return false;
    if (typeof globalThis.wayonVocab?.copyPlain === 'function') {
      try { return await globalThis.wayonVocab.copyPlain(val); } catch {}
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(val);
        return true;
      }
    } catch {}
    try {
      const ta = make('textarea');
      ta.value = val;
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.append(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch { return false; }
  }

  function readSplitRatio() {
    try {
      const raw = globalThis.localStorage?.getItem(SPLIT_STORAGE_KEY);
      return coreMod ? coreMod.clampSplitRatio(raw || 50) : 50;
    } catch { return 50; }
  }
  function saveSplitRatio(ratio) {
    try { globalThis.localStorage?.setItem(SPLIT_STORAGE_KEY, String(ratio)); } catch {}
  }

  function wireSafariLightDismiss(dialog) {
    if (!dialog || ('closedBy' in HTMLDialogElement.prototype)) return;
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e); });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e)) dialog.close();
      pressedOutside = false;
    });
  }

  function openConfirmDialog(title, message, confirmLabel = '确认') {
    return new Promise((resolve) => {
      const dlg = make('dialog', 'ir-dialog');
      dlg.setAttribute('closedby', 'any');
      dlg.setAttribute('aria-label', title);
      const head = make('div', 'ir-dialog-head');
      head.append(make('h1', '', title), makeBtn('ir-icon-btn', '', () => dlg.close('cancel'), { svg: SVG.close, label: '关闭' }));
      const body = make('div', 'ir-dialog-body');
      body.append(make('p', '', message));
      const foot = make('div', 'ir-dialog-foot');
      const cancelBtn = makeBtn('ir-btn', '取消', () => dlg.close('cancel'));
      cancelBtn.setAttribute('autofocus', '');
      const okBtn = makeBtn('ir-btn pri', confirmLabel, () => dlg.close('ok'));
      foot.append(cancelBtn, okBtn);
      dlg.append(head, body, foot);
      wireSafariLightDismiss(dlg);
      dlg.addEventListener('close', () => {
        const rv = dlg.returnValue;
        dlg.returnValue = '';
        dlg.remove();
        resolve(rv === 'ok');
      });
      document.body.append(dlg);
      dlg.showModal();
    });
  }

  // ---------- Local-First Storage Helpers (instant 0ms writes, survives refresh/offline) ----------
  function draftKey(ownerId) {
    return LOCAL_DRAFT_PREFIX + String(ownerId || 'anon');
  }
  function readLocalStore(ownerId) {
    try {
      const raw = globalThis.localStorage?.getItem(draftKey(ownerId));
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === 'object') {
        return {
          attempts: parsed.attempts && typeof parsed.attempts === 'object' ? parsed.attempts : {},
          notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
        };
      }
    } catch {}
    return { attempts: {}, notes: {} };
  }
  function writeLocalStore(ownerId, store) {
    try {
      globalThis.localStorage?.setItem(draftKey(ownerId), JSON.stringify(store));
    } catch {}
  }

  // ---------- Floating 7-Color Text-Selection Popover ----------
  let selPopEl = null;
  function hideSelectionPopover() {
    if (selPopEl) { selPopEl.remove(); selPopEl = null; }
  }

  // ---------- App Controller (instantiated per mount: embedded or standalone) ----------
  function createController({ container, topbarRight, clientGetter, isStandalone }) {
    const state = {
      ownerId: null,
      loading: false,
      error: '',
      tests: [],
      attempts: [],
      notes: [],
      query: '',
      bookFilter: 'all',

      activeTestCode: null,
      viewMode: 'catalog', // 'catalog' | 'practice' | 'analysis'
      passageNum: 1,
      activeAttempt: null,
      postSubmitPicked: new Set(),
      pickerOpen: false,
      analysisFilter: 'all', // 'all' | 'passage'
      activeNoteQ: null,
      timerRunning: false,
      timerHandle: 0,
      splitRatio: 50,
      syncing: false,
      importingText: '',
    };

    let lastDragHighlightTs = 0;

    const noteKey = (testCode, qNum) => `${testCode}:${Number(qNum)}`;

    const stopTimer = () => {
      if (state.timerHandle) {
        clearInterval(state.timerHandle);
        state.timerHandle = 0;
      }
      state.timerRunning = false;
    };

    const getTestByCode = (code) => state.tests.find((t) => t.test_code === code) || null;
    const getAttemptsForTest = (code) => state.attempts
      .filter((a) => a.test_code === code)
      .sort((a, b) => (Number(b.round_no) || 0) - (Number(a.round_no) || 0));
    const getNotesForTest = (code) => state.notes
      .filter((n) => n.test_code === code)
      .sort((a, b) => (Number(a.question_num) || 0) - (Number(b.question_num) || 0));

    function hasDirtyDrafts(testCode = null) {
      const store = readLocalStore(state.ownerId);
      for (const a of Object.values(store.attempts)) {
        if (a?._dirty && (!testCode || a.test_code === testCode)) return true;
      }
      for (const n of Object.values(store.notes)) {
        if (n?._dirty && (!testCode || n.test_code === testCode)) return true;
      }
      return false;
    }

    function updateSyncDotUI() {
      const dirty = hasDirtyDrafts(state.activeTestCode);
      container.querySelectorAll('.ir-sync-btn').forEach((btn) => {
        btn.classList.toggle('has-dirty', dirty);
        const dot = btn.querySelector('.ir-sync-dot');
        if (dot) dot.hidden = !dirty;
      });
    }

    function saveAttemptLocal(att) {
      if (!att || !att.id || !state.ownerId) return;
      att._dirty = true;
      att._localAt = new Date().toISOString();
      const store = readLocalStore(state.ownerId);
      store.attempts[att.id] = {
        id: att.id,
        owner_id: state.ownerId,
        test_code: att.test_code,
        round_no: att.round_no,
        scope: att.scope || 'full',
        status: att.status || 'in_progress',
        answers: att.answers || {},
        results: att.results || {},
        highlights: att.highlights || [],
        score: att.score ?? null,
        total: att.total ?? null,
        band: att.band ?? null,
        elapsed_sec: Math.max(0, Math.floor(Number(att.elapsed_sec) || 0)),
        started_at: att.started_at || att._localAt,
        submitted_at: att.submitted_at || null,
        _inCloud: Boolean(att._inCloud),
        _dirty: true,
        _localAt: att._localAt,
      };
      writeLocalStore(state.ownerId, store);
      updateSyncDotUI();
    }

    function clearAttemptLocal(attemptId) {
      if (!attemptId || !state.ownerId) return;
      const store = readLocalStore(state.ownerId);
      if (store.attempts[attemptId]) {
        delete store.attempts[attemptId];
        writeLocalStore(state.ownerId, store);
      }
      updateSyncDotUI();
    }

    function saveNoteLocal(note) {
      if (!note || !state.ownerId) return;
      const k = noteKey(note.test_code, note.question_num);
      note._dirty = true;
      note._localAt = new Date().toISOString();
      const store = readLocalStore(state.ownerId);
      store.notes[k] = {
        id: note.id || genUuid(),
        owner_id: state.ownerId,
        test_code: note.test_code,
        passage_num: note.passage_num,
        question_num: Number(note.question_num),
        question_type: note.question_type || '',
        attempt_id: note.attempt_id || null,
        source_mode: note.source_mode || 'manual_pick',
        user_answer: note.user_answer ?? '',
        official_answer: note.official_answer ?? '',
        question_stem: note.question_stem ?? '',
        evidence_sentence: note.evidence_sentence ?? '',
        question_translation: note.question_translation ?? '',
        evidence_translation: note.evidence_translation ?? '',
        error_tags: Array.isArray(note.error_tags) ? note.error_tags : [],
        vocab_marks: Array.isArray(note.vocab_marks) ? note.vocab_marks : [],
        self_note: note.self_note ?? '',
        status: note.status || 'draft',
        ai_review: note.ai_review && typeof note.ai_review === 'object' ? note.ai_review : {},
        _dirty: true,
        _localAt: note._localAt,
      };
      writeLocalStore(state.ownerId, store);
      updateSyncDotUI();
    }

    function clearNoteLocal(testCode, qNum) {
      if (!state.ownerId) return;
      const k = noteKey(testCode, qNum);
      const store = readLocalStore(state.ownerId);
      if (store.notes[k]) {
        delete store.notes[k];
        writeLocalStore(state.ownerId, store);
      }
      updateSyncDotUI();
    }

    function updateUrlIfStandalone() {
      if (!isStandalone || !globalThis.history?.replaceState) return;
      const u = new URL(window.location.href);
      if (state.activeTestCode && state.viewMode !== 'catalog') {
        u.searchParams.set('test', state.activeTestCode);
        u.searchParams.set('mode', state.viewMode);
        u.searchParams.set('p', String(state.passageNum));
      } else {
        u.searchParams.delete('test');
        u.searchParams.delete('mode');
        u.searchParams.delete('p');
      }
      window.history.replaceState(null, '', u.toString());
    }

    // ---------- Unified Milestone Cloud Sync (silent by default) ----------
    async function syncDirtyToCloud({ silent = true, testCode = null } = {}) {
      if (state.syncing || !state.ownerId) return true;
      const client = clientGetter();
      if (!client) return false;
      const store = readLocalStore(state.ownerId);
      const dirtyAttempts = Object.values(store.attempts).filter((a) => {
        if (!a?._dirty) return false;
        if (testCode && a.test_code !== testCode) return false;
        // Skip pushing completely untouched local draft rounds unless already submitted or already in cloud
        const hasContent = a.status === 'submitted'
          || a._inCloud
          || Object.values(a.answers || {}).some((v) => String(v || '').trim() !== '')
          || (Array.isArray(a.highlights) && a.highlights.length > 0);
        return hasContent;
      });
      const dirtyNotes = Object.values(store.notes).filter((n) => n?._dirty && (!testCode || n.test_code === testCode));
      if (!dirtyAttempts.length && !dirtyNotes.length) return true;

      state.syncing = true;
      try {
        // 1. Upsert dirty attempts first (so error_notes.attempt_id FK resolves cleanly)
        for (const a of dirtyAttempts) {
          const payload = {
            id: a.id,
            owner_id: state.ownerId,
            test_code: a.test_code,
            round_no: a.round_no,
            scope: a.scope || 'full',
            status: a.status || 'in_progress',
            answers: a.answers || {},
            results: a.results || {},
            highlights: a.highlights || [],
            score: a.score ?? null,
            total: a.total ?? null,
            band: a.band ?? null,
            elapsed_sec: Math.max(0, Math.floor(Number(a.elapsed_sec) || 0)),
            started_at: a.started_at || new Date().toISOString(),
            submitted_at: a.submitted_at || null,
          };
          const { data, error } = await withTimeout(
            client.from('wayon_ielts_attempts').upsert(payload, { onConflict: 'id' }).select('*').single()
          );
          if (error) throw error;
          const live = state.attempts.find((x) => x.id === data.id);
          if (live) Object.assign(live, data, { _inCloud: true, _dirty: false });
          delete store.attempts[a.id];
        }

        // 2. Upsert dirty error notes
        const cloudAttemptIds = new Set(state.attempts.filter((x) => x._inCloud).map((x) => x.id));
        for (const n of dirtyNotes) {
          const payload = {
            owner_id: state.ownerId,
            test_code: n.test_code,
            passage_num: n.passage_num,
            question_num: Number(n.question_num),
            question_type: n.question_type || '',
            attempt_id: n.attempt_id && cloudAttemptIds.has(n.attempt_id) ? n.attempt_id : null,
            source_mode: n.source_mode || 'manual_pick',
            user_answer: n.user_answer ?? '',
            official_answer: n.official_answer ?? '',
            question_stem: n.question_stem ?? '',
            evidence_sentence: n.evidence_sentence ?? '',
            question_translation: n.question_translation ?? '',
            evidence_translation: n.evidence_translation ?? '',
            error_tags: Array.isArray(n.error_tags) ? n.error_tags : [],
            vocab_marks: Array.isArray(n.vocab_marks) ? n.vocab_marks : [],
            self_note: n.self_note ?? '',
            status: n.status || 'draft',
          };
          const { data, error } = await withTimeout(
            client.from('wayon_ielts_error_notes').upsert(payload, { onConflict: 'owner_id,test_code,question_num' }).select('*').single()
          );
          if (error) throw error;
          const idx = state.notes.findIndex((x) => x.test_code === data.test_code && Number(x.question_num) === Number(data.question_num));
          if (idx >= 0) Object.assign(state.notes[idx], data, { _dirty: false });
          else state.notes.push({ ...data, _dirty: false });
          delete store.notes[noteKey(n.test_code, n.question_num)];
        }

        writeLocalStore(state.ownerId, store);
        updateSyncDotUI();
        if (!silent) showToast('已同步至云端');
        return true;
      } catch (err) {
        if (!silent) showToast('云端同步失败，改动已安全留在本地浏览器：' + (err?.message || err), true);
        return false;
      } finally {
        state.syncing = false;
      }
    }

    async function loadAllData(force = false) {
      await loadCore();
      state.splitRatio = readSplitRatio();
      const client = clientGetter();
      if (!client) {
        state.ownerId = null;
        state.error = '请先登录工作台后查看私人题库';
        render();
        return false;
      }
      state.loading = true;
      state.error = '';
      if (!state.tests.length || force) render();

      try {
        const { data: sessData } = await withTimeout(client.auth.getSession());
        const uid = sessData?.session?.user?.id || null;
        if (!uid) {
          state.ownerId = null;
          state.loading = false;
          state.error = '请先登录管理员账号后访问私人题库';
          render();
          return false;
        }
        state.ownerId = uid;

        const [tRes, aRes, nRes] = await Promise.all([
          withTimeout(client.from('wayon_ielts_tests').select('*').order('book', { ascending: false }).order('test_num', { ascending: true })),
          withTimeout(client.from('wayon_ielts_attempts').select('*').order('round_no', { ascending: false })),
          withTimeout(client.from('wayon_ielts_error_notes').select('*').order('question_num', { ascending: true })),
        ]);
        if (tRes.error) throw new Error(tRes.error.message || '读取题库失败');
        if (aRes.error) throw new Error(aRes.error.message || '读取刷题记录失败');
        if (nRes.error) throw new Error(nRes.error.message || '读取错题记录失败');

        state.tests = Array.isArray(tRes.data) ? tRes.data : [];
        const cloudAttempts = (Array.isArray(aRes.data) ? aRes.data : []).map((a) => ({ ...a, _inCloud: true, _dirty: false }));
        const cloudNotes = (Array.isArray(nRes.data) ? nRes.data : []).map((n) => ({ ...n, _dirty: false }));

        // Merge any newer unsynced local drafts so zero local work is ever lost across refreshes
        const local = readLocalStore(uid);
        const attMap = new Map(cloudAttempts.map((a) => [a.id, a]));
        for (const la of Object.values(local.attempts)) {
          if (!la?.id || !la._dirty) continue;
          const ca = attMap.get(la.id);
          if (!ca || String(la._localAt || '') > String(ca.updated_at || '')) {
            attMap.set(la.id, { ...(ca || {}), ...la, _inCloud: Boolean(ca || la._inCloud), _dirty: true });
          }
        }
        const noteMap = new Map(cloudNotes.map((n) => [noteKey(n.test_code, n.question_num), n]));
        for (const ln of Object.values(local.notes)) {
          if (!ln?.test_code || !ln._dirty) continue;
          const k = noteKey(ln.test_code, ln.question_num);
          const cn = noteMap.get(k);
          if (!cn || String(ln._localAt || '') > String(cn.updated_at || '')) {
            noteMap.set(k, { ...(cn || {}), ...ln, ai_review: cn?.ai_review && Object.keys(cn.ai_review).length ? cn.ai_review : (ln.ai_review || {}), _dirty: true });
          }
        }

        state.attempts = [...attMap.values()].sort((a, b) => (Number(b.round_no) || 0) - (Number(a.round_no) || 0));
        state.notes = [...noteMap.values()].sort((a, b) => (Number(a.question_num) || 0) - (Number(b.question_num) || 0));

        // Keep activeAttempt reference aligned if currently inside a workspace
        if (state.activeAttempt?.id) {
          state.activeAttempt = state.attempts.find((a) => a.id === state.activeAttempt.id) || state.activeAttempt;
        }

        state.loading = false;
        state.error = '';
        render();
        return true;
      } catch (err) {
        state.loading = false;
        state.error = String(err?.message || err || '加载失败');
        render();
        return false;
      }
    }

    // ---------- Local-First Attempt & Note Operations ----------
    function createLocalAttempt(testCode, scope = 'full') {
      const existing = getAttemptsForTest(testCode);
      const nextRound = existing.length ? Math.max(...existing.map((a) => Number(a.round_no) || 0)) + 1 : 1;
      const nowIso = new Date().toISOString();
      const draft = {
        id: genUuid(),
        owner_id: state.ownerId,
        test_code: testCode,
        round_no: nextRound,
        scope,
        status: 'in_progress',
        answers: {},
        results: {},
        highlights: [],
        score: null,
        total: null,
        band: null,
        elapsed_sec: 0,
        started_at: nowIso,
        submitted_at: null,
        _inCloud: false,
        _dirty: false,
      };
      state.attempts.unshift(draft);
      state.activeAttempt = draft;
      return draft;
    }

    function ensureActiveAttemptLocal(testCode, { createNew = false, scope = 'full' } = {}) {
      const existing = getAttemptsForTest(testCode);
      if (!createNew && existing.length) {
        state.activeAttempt = existing[0];
        return state.activeAttempt;
      }
      return createLocalAttempt(testCode, scope);
    }

    async function deleteAttemptRound(test, att) {
      if (!att || !test) return;
      const label = att.status === 'submitted'
        ? `第 ${att.round_no} 刷（${att.score ?? 0}/${att.total ?? test.question_count}）`
        : `第 ${att.round_no} 刷（进行中）`;
      const ok = await openConfirmDialog(
        '删除刷题轮次',
        `确定删除 ${test.test_code} 的「${label}」吗？删除后无法恢复，你已建立的错题分析卡片会保留。`,
        '确认删除'
      );
      if (!ok) return;

      stopTimer();
      if (att._inCloud) {
        const client = clientGetter();
        if (client) {
          const { error } = await withTimeout(client.from('wayon_ielts_attempts').delete().eq('id', att.id));
          if (error) {
            showToast('删除失败：' + error.message, true);
            return;
          }
        }
      }
      clearAttemptLocal(att.id);
      state.attempts = state.attempts.filter((a) => a.id !== att.id);
      const remaining = getAttemptsForTest(test.test_code);
      state.postSubmitPicked.clear();
      if (remaining.length) {
        state.activeAttempt = remaining[0];
        if (state.activeAttempt.status === 'submitted') {
          (state.activeAttempt.results?.wrongNums || []).forEach((n) => state.postSubmitPicked.add(Number(n)));
        }
      } else {
        createLocalAttempt(test.test_code);
      }
      showToast(`已删除${label}`);
      render();
    }

    function ensureErrorNoteLocal(test, qNum, { sourceMode = 'manual_pick', attempt = null, patch = null } = {}) {
      if (!test || !state.ownerId) return null;
      const { map } = coreMod.extractQuestionIndex(test);
      const qInfo = map.get(Number(qNum));
      if (!qInfo) return null;

      const existing = state.notes.find((n) => n.test_code === test.test_code && Number(n.question_num) === Number(qNum));
      const attemptAnswer = attempt?.answers?.[String(qNum)] ?? attempt?.results?.byQuestion?.[String(qNum)]?.user_answer ?? '';
      const passageGrayVocab = (attempt?.highlights || [])
        .filter((h) => h.color === 'gray' && Number(h.passage_num) === qInfo.passage_num && h.text)
        .map((h) => String(h.text).trim())
        .filter(Boolean);
      const linkedEvidence = (attempt?.highlights || [])
        .filter((h) => h.color !== 'gray' && Number(h.q) === Number(qNum) && h.text)
        .map((h) => String(h.text).trim())
        .join(' ');

      const note = existing || {
        id: genUuid(),
        owner_id: state.ownerId,
        test_code: test.test_code,
        passage_num: qInfo.passage_num,
        question_num: qInfo.num,
        question_type: qInfo.group_type,
        attempt_id: attempt?.id || null,
        source_mode: sourceMode,
        user_answer: String(attemptAnswer || ''),
        official_answer: qInfo.display_answer,
        question_stem: qInfo.stem,
        evidence_sentence: linkedEvidence || '',
        question_translation: '',
        evidence_translation: '',
        error_tags: [],
        vocab_marks: [...new Set(passageGrayVocab)].slice(0, 30),
        self_note: '',
        status: 'draft',
        ai_review: {},
      };
      if (existing) {
        if (!existing.user_answer && attemptAnswer) existing.user_answer = String(attemptAnswer);
        if (!existing.evidence_sentence && linkedEvidence) existing.evidence_sentence = linkedEvidence;
      } else {
        state.notes.push(note);
        state.notes.sort((a, b) => (Number(a.question_num) || 0) - (Number(b.question_num) || 0));
      }
      if (patch) Object.assign(note, patch);
      saveNoteLocal(note);
      return note;
    }

    async function deleteErrorNote(note) {
      const hasInput = Boolean(
        (note.question_translation || '').trim() ||
        (note.evidence_translation || '').trim() ||
        (note.evidence_sentence || '').trim() ||
        (note.self_note || '').trim()
      );
      if (hasInput) {
        const ok = await openConfirmDialog('移除错题分析', `确定移除 Q${note.question_num} 的错题分析记录吗？你已填写的翻译和笔记会一并删除。`, '确认移除');
        if (!ok) return;
      }
      const client = clientGetter();
      if (client) {
        const { error } = await withTimeout(
          client.from('wayon_ielts_error_notes')
            .delete()
            .eq('test_code', note.test_code)
            .eq('question_num', Number(note.question_num))
        );
        if (error) { showToast('移除失败：' + error.message, true); return; }
      }
      clearNoteLocal(note.test_code, note.question_num);
      state.notes = state.notes.filter((n) => !(n.test_code === note.test_code && Number(n.question_num) === Number(note.question_num)));
      if (state.activeNoteQ === Number(note.question_num)) state.activeNoteQ = null;
      showToast(`已移除 Q${note.question_num} 错题分析`);
      render();
    }

    // ---------- Navigation Actions ----------
    async function openTestWorkspace(testCode, mode = 'practice', passageNum = 1, { newRound = false } = {}) {
      stopTimer();
      hideSelectionPopover();
      if (state.activeTestCode && state.activeTestCode !== testCode) {
        void syncDirtyToCloud({ silent: true, testCode: state.activeTestCode });
      }
      const test = getTestByCode(testCode);
      if (!test) return;
      state.activeTestCode = testCode;
      state.viewMode = mode === 'analysis' ? 'analysis' : 'practice';
      state.passageNum = Math.min(test.passages.length, Math.max(1, Number(passageNum) || 1));
      state.postSubmitPicked.clear();

      if (state.viewMode === 'practice') {
        ensureActiveAttemptLocal(testCode, { createNew: newRound });
        if (state.activeAttempt?.status === 'submitted') {
          const wrongs = state.activeAttempt.results?.wrongNums || [];
          wrongs.forEach((n) => state.postSubmitPicked.add(Number(n)));
          getNotesForTest(testCode).forEach((n) => state.postSubmitPicked.add(Number(n.question_num)));
        }
      } else {
        const existingAtts = getAttemptsForTest(testCode);
        state.activeAttempt = existingAtts[0] || null;
        const notes = getNotesForTest(testCode);
        state.pickerOpen = notes.length === 0;
        if (notes.length && !state.activeNoteQ) {
          state.activeNoteQ = Number(notes[0].question_num);
          state.passageNum = Number(notes[0].passage_num) || 1;
        }
      }
      updateUrlIfStandalone();
      render();
    }

    function backToCatalog() {
      stopTimer();
      hideSelectionPopover();
      const prevCode = state.activeTestCode;
      state.activeTestCode = null;
      state.viewMode = 'catalog';
      state.activeAttempt = null;
      state.activeNoteQ = null;
      updateUrlIfStandalone();
      render();
      if (prevCode) void syncDirtyToCloud({ silent: true, testCode: prevCode });
    }

    // ---------- Resizable Split Divider Wiring ----------
    function wireSplitter(splitEl, splitterEl) {
      const applyRatio = (r) => {
        const clamped = coreMod.clampSplitRatio(r);
        state.splitRatio = clamped;
        splitEl.style.setProperty('--ir-left', `${clamped}%`);
        splitterEl.setAttribute('aria-valuenow', String(Math.round(clamped)));
      };
      applyRatio(state.splitRatio);

      let dragging = false;
      const updateFromClientX = (clientX) => {
        const rect = splitEl.getBoundingClientRect();
        if (!rect.width) return;
        const pct = ((clientX - rect.left) / rect.width) * 100;
        applyRatio(pct);
      };

      splitterEl.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        e.preventDefault();
        dragging = true;
        splitEl.classList.add('is-dragging');
        try { splitterEl.setPointerCapture(e.pointerId); } catch {}
        updateFromClientX(e.clientX);
      });
      splitterEl.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        updateFromClientX(e.clientX);
      });
      const endDrag = (e) => {
        if (!dragging) return;
        dragging = false;
        splitEl.classList.remove('is-dragging');
        try { splitterEl.releasePointerCapture(e.pointerId); } catch {}
        saveSplitRatio(state.splitRatio);
      };
      splitterEl.addEventListener('pointerup', endDrag);
      splitterEl.addEventListener('pointercancel', endDrag);
      splitterEl.addEventListener('dblclick', () => {
        applyRatio(50);
        saveSplitRatio(50);
        showToast('已重置为 50% / 50% 分栏');
      });
      splitterEl.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') { e.preventDefault(); applyRatio(state.splitRatio - 3); saveSplitRatio(state.splitRatio); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); applyRatio(state.splitRatio + 3); saveSplitRatio(state.splitRatio); }
        else if (e.key === 'Home') { e.preventDefault(); applyRatio(50); saveSplitRatio(50); }
      });
    }

    // ---------- Shared Highlight Renderer & Word-Safe Selection Helpers ----------
    function appendHighlightedSegments(targetEl, rawText, marksList) {
      const segs = coreMod.applyParagraphHighlights(rawText, marksList);
      for (const seg of segs) {
        if (!seg.marks.length) {
          targetEl.append(document.createTextNode(seg.text));
        } else {
          const chromatic = [...seg.marks].reverse().find((m) => m.color && m.color !== 'gray');
          const hasGray = seg.marks.some((m) => m.color === 'gray');
          const primaryColor = chromatic ? coreMod.normalizeHighlightColor(chromatic.color) : 'gray';
          const cls = `ir-mark ir-mark-${primaryColor}` + (chromatic && hasGray ? ' ir-mark-has-gray' : '');
          const span = make('mark', cls, seg.text);
          span.title = primaryColor === coreMod.QUESTION_DEFAULT_COLOR ? '点击移除此下划线' : '点击移除此高亮';
          span.addEventListener('click', (ev) => {
            ev.stopPropagation();
            hideSelectionPopover();
            if (!state.activeAttempt) return;
            const dropIds = new Set(seg.marks.map((m) => m.id));
            state.activeAttempt.highlights = (state.activeAttempt.highlights || []).filter((h) => !dropIds.has(h.id));
            saveAttemptLocal(state.activeAttempt);
            render();
          });
          const qMark = seg.marks.find((m) => m.q);
          if (qMark) span.append(make('span', 'ir-mark-q', `Q${qMark.q}`));
          targetEl.append(span);
        }
      }
    }

    function buildQuestionMarksMap(passageNum) {
      const map = new Map();
      const all = Array.isArray(state.activeAttempt?.highlights) ? state.activeAttempt.highlights : [];
      for (const h of all) {
        if (h?.target !== 'question') continue;
        if (passageNum != null && Number(h.passage_num) !== Number(passageNum)) continue;
        const key = String(h.scope_key || '');
        if (!key) continue;
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(h);
      }
      return map;
    }

    function makeHighlightableText(text, scopeKey, qMarksByScope, tag = 'span', extraClass = '') {
      const raw = String(text ?? '');
      const el = make(tag, extraClass ? `ir-qtxt ${extraClass}` : 'ir-qtxt');
      el.dataset.qscope = scopeKey;
      el.dataset.rawText = raw;
      appendHighlightedSegments(el, raw, qMarksByScope.get(scopeKey) || []);
      return el;
    }

    // ---------- Left Pane: Passage + 7-Color Highlights (zero hint clutter!) ----------
    function renderLeftPassagePane(test, passage, groupColors) {
      const pane = make('section', 'ir-pane ir-pane-left');
      pane.setAttribute('aria-label', `Passage ${passage.passage_num} 原文`);

      const highlights = Array.isArray(state.activeAttempt?.highlights)
        ? state.activeAttempt.highlights
        : [];
      const passageAllHighlights = highlights.filter((h) => Number(h.passage_num) === Number(passage.passage_num));
      const passageHighlights = passageAllHighlights.filter((h) => h.target !== 'question');

      const meta = make('div', 'ir-passage-meta');
      meta.append(make('span', 'ir-passage-kicker', `READING PASSAGE ${passage.passage_num}`));

      if (passageAllHighlights.length) {
        const hlTools = make('div', 'ir-hl-tools');
        hlTools.append(makeBtn('ir-btn sm ghost ir-eraser-btn', `清除高亮 (${passageAllHighlights.length})`, () => {
          if (!state.activeAttempt) return;
          state.activeAttempt.highlights = (state.activeAttempt.highlights || [])
            .filter((h) => Number(h.passage_num) !== Number(passage.passage_num));
          saveAttemptLocal(state.activeAttempt);
          render();
        }, { svg: SVG.eraser, tip: '擦除本篇所有高亮批注', label: '清除本篇高亮' }));
        meta.append(hlTools);
      }
      pane.append(meta);

      if (passage.instruction) pane.append(make('p', 'ir-passage-inst', passage.instruction));
      pane.append(make('h2', 'ir-passage-title', passage.title));
      if (passage.subtitle) pane.append(make('p', 'ir-passage-sub', passage.subtitle));

      const parasWrap = make('div', 'ir-paras-wrap');
      (passage.paragraphs || []).forEach((para, paraIdx) => {
        const pEl = make('div', 'ir-para');
        pEl.dataset.paraIdx = String(paraIdx);
        if (para.label) pEl.append(make('span', 'ir-para-lbl', para.label));

        const txtEl = make('div', 'ir-para-txt');
        txtEl.dataset.paraIdx = String(paraIdx);

        const paraHls = passageHighlights.filter((h) => Number(h.para_idx) === paraIdx);
        appendHighlightedSegments(txtEl, para.text, paraHls);
        pEl.append(txtEl);
        parasWrap.append(pEl);
      });

      parasWrap.addEventListener('mouseup', () => {
        setTimeout(() => showPassageSelectionTools(test, passage, parasWrap, groupColors), 10);
      });
      pane.addEventListener('scroll', hideSelectionPopover, { passive: true });
      pane.append(parasWrap);

      // Gray-highlighted vocab strip at bottom of passage
      const grayWords = [...new Set(
        passageHighlights.filter((h) => h.color === 'gray' && h.text).map((h) => String(h.text).trim())
      )];
      if (grayWords.length) {
        const strip = make('div', 'ir-vocab-strip');
        const head = make('div', 'ir-vocab-strip-head');
        head.append(
          make('span', '', `本篇标灰生词 (${grayWords.length})`),
          makeBtn('ir-btn sm', '复制词表', async () => {
            const ok = await copyPlain(grayWords.join('\n'));
            if (ok) showToast(`已复制 ${grayWords.length} 个标灰生词`);
          }, { svg: SVG.copy })
        );
        const chips = make('div', 'ir-chip-list');
        grayWords.forEach((w) => {
          const c = make('span', 'ir-chip', w);
          const del = make('button', '', '×');
          del.type = 'button';
          del.title = '移除该生词高亮';
          del.addEventListener('click', () => {
            if (!state.activeAttempt) return;
            state.activeAttempt.highlights = (state.activeAttempt.highlights || [])
              .filter((h) => !(h.target !== 'question' && h.color === 'gray' && Number(h.passage_num) === Number(passage.passage_num) && String(h.text).trim() === w));
            saveAttemptLocal(state.activeAttempt);
            render();
          });
          c.append(del);
          chips.append(c);
        });
        strip.append(head, chips);
        pane.append(strip);
      }

      return pane;
    }

    function computeOffsetInPara(txtContainer, node, offset) {
      const range = document.createRange();
      range.setStart(txtContainer, 0);
      range.setEnd(node, offset);
      const frag = range.cloneContents();
      frag.querySelectorAll?.('.ir-mark-q').forEach((n) => n.remove());
      return frag.textContent.length;
    }

    function positionPopoverAboveRect(pop, rect) {
      document.body.append(pop);
      const popRect = pop.getBoundingClientRect();
      const top = rect.top - popRect.height - 8 >= 10
        ? rect.top - popRect.height - 8
        : Math.min(window.innerHeight - popRect.height - 10, rect.bottom + 8);
      const left = Math.min(window.innerWidth - popRect.width - 10, Math.max(10, rect.left + rect.width / 2 - popRect.width / 2));
      pop.style.top = `${top}px`;
      pop.style.left = `${left}px`;
      selPopEl = pop;
    }

    function showPassageSelectionTools(test, passage, parasWrap, groupColors) {
      hideSelectionPopover();
      const sel = window.getSelection?.();
      if (!sel || sel.isCollapsed || !sel.rangeCount) return;
      const range = sel.getRangeAt(0);
      const selectedText = String(sel.toString() || '').trim();
      if (!selectedText) return;
      if (!parasWrap.contains(range.commonAncestorContainer)) return;

      const startEl = (range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement)?.closest?.('.ir-para-txt');
      const endEl = (range.endContainer.nodeType === 1 ? range.endContainer : range.endContainer.parentElement)?.closest?.('.ir-para-txt');

      const rect = range.getBoundingClientRect();
      const pop = make('div', 'ir-sel-pop');

      const computeSnappedParaRange = () => {
        if (!startEl || startEl !== endEl) return null;
        const paraIdx = Number(startEl.dataset.paraIdx);
        const rawParaText = String((passage.paragraphs || [])[paraIdx]?.text ?? '');
        const rawStart = computeOffsetInPara(startEl, range.startContainer, range.startOffset);
        const rawEnd = computeOffsetInPara(startEl, range.endContainer, range.endOffset);
        const { start, end } = coreMod.expandRangeToWordBoundaries(rawParaText, rawStart, rawEnd);
        if (end <= start) return null;
        return { paraIdx, rawParaText, start, end, text: rawParaText.slice(start, end) };
      };

      const addHighlightInstant = (color, linkQ = null) => {
        hideSelectionPopover();
        if (!startEl || startEl !== endEl) {
          showToast('高亮请在同一自然段内划选', true);
          return null;
        }
        const snapped = computeSnappedParaRange();
        if (!snapped) return null;
        const att = state.activeAttempt || ensureActiveAttemptLocal(test.test_code);
        if (!att) return null;
        const { highlights: nextHls } = coreMod.coalesceHighlightRanges(
          att.highlights || [],
          {
            id: genUuid(),
            target: 'passage',
            passage_num: passage.passage_num,
            para_idx: snapped.paraIdx,
            start: snapped.start,
            end: snapped.end,
            color: coreMod.normalizeHighlightColor(color),
            q: linkQ,
            text: snapped.text.slice(0, 600),
          },
          snapped.rawParaText
        );
        att.highlights = nextHls;
        sel.removeAllRanges();
        saveAttemptLocal(att);
        render();
        return snapped.text;
      };

      // Build map of color -> question group info on this passage for tooltips
      const colorToGroup = new Map();
      for (const og of groupColors.orderedGroups) {
        if (!colorToGroup.has(og.color)) colorToGroup.set(og.color, og);
      }

      for (const c of coreMod.HIGHLIGHT_COLORS) {
        const mapped = colorToGroup.get(c.id);
        const sw = make('button', mapped ? 'ir-sel-swatch is-group-mapped' : 'ir-sel-swatch');
        sw.type = 'button';
        sw.dataset.color = c.id;
        const tip = c.isVocab
          ? `${c.label}（标灰记生词）`
          : (mapped ? `${c.label} · ${mapped.title || ''} ${coreMod.formatQuestionTypeLabel(mapped.type)}`.trim() : c.label);
        sw.title = tip;
        sw.setAttribute('aria-label', tip);
        sw.addEventListener('click', () => {
          const linkQ = (!c.isVocab && state.viewMode === 'analysis') ? state.activeNoteQ : null;
          const snappedText = addHighlightInstant(c.id, linkQ) || selectedText;
          if (c.isVocab && state.viewMode === 'analysis' && state.activeNoteQ) {
            const activeNote = state.notes.find((n) => n.test_code === test.test_code && Number(n.question_num) === Number(state.activeNoteQ));
            if (activeNote) {
              const cur = Array.isArray(activeNote.vocab_marks) ? [...activeNote.vocab_marks] : [];
              if (!cur.includes(snappedText)) {
                cur.push(snappedText);
                activeNote.vocab_marks = cur;
                saveNoteLocal(activeNote);
                render();
              }
            }
          }
        });
        pop.append(sw);
      }

      if (state.viewMode === 'analysis' && state.activeNoteQ) {
        const activeNote = state.notes.find((n) => n.test_code === test.test_code && Number(n.question_num) === Number(state.activeNoteQ));
        if (activeNote) {
          pop.append(make('span', 'ir-sel-sep'));
          const qColor = groupColors.byQuestionNum.get(Number(activeNote.question_num)) || 'yellow';
          const actBtn = make('button', 'ir-sel-act');
          actBtn.type = 'button';
          actBtn.append(make('span', 'ir-btn-txt', `填入 Q${activeNote.question_num} 答案句`));
          actBtn.addEventListener('click', () => {
            const snapped = computeSnappedParaRange();
            const chosen = snapped?.text || selectedText;
            activeNote.evidence_sentence = activeNote.evidence_sentence
              ? `${activeNote.evidence_sentence}\n${chosen}`
              : chosen;
            saveNoteLocal(activeNote);
            if (startEl && startEl === endEl) {
              addHighlightInstant(qColor, activeNote.question_num);
            } else {
              hideSelectionPopover();
              sel.removeAllRanges();
              render();
            }
            showToast(`已填入 Q${activeNote.question_num} 原文答案句`);
          });
          pop.append(actBtn);
        }
      }

      positionPopoverAboveRect(pop, rect);
    }

    // ---------- Right Pane Selection: Instant Red Underline + Optional Color Switcher ----------
    function showQuestionColorSwitcher(rect, att, prevHighlights, chunks) {
      hideSelectionPopover();
      if (!rect || !att || !chunks.length) return;
      const pop = make('div', 'ir-sel-pop');

      const recolor = (newColor) => {
        hideSelectionPopover();
        const normColor = coreMod.normalizeHighlightColor(newColor);
        let nextHls = prevHighlights.map((h) => ({ ...h }));
        for (const ch of chunks) {
          const res = coreMod.coalesceHighlightRanges(
            nextHls,
            {
              id: genUuid(),
              target: 'question',
              passage_num: ch.passageNum,
              scope_key: ch.scopeKey,
              start: ch.start,
              end: ch.end,
              color: normColor,
              q: null,
              text: ch.rawText.slice(ch.start, ch.end).slice(0, 600),
            },
            ch.rawText
          );
          nextHls = res.highlights;
        }
        att.highlights = nextHls;
        saveAttemptLocal(att);
        render();
      };

      const ulBtn = make('button', 'ir-sel-swatch is-active-color', 'A');
      ulBtn.type = 'button';
      ulBtn.dataset.color = coreMod.QUESTION_DEFAULT_COLOR;
      ulBtn.title = '红线下划线（默认）';
      ulBtn.setAttribute('aria-label', '红线下划线（默认）');
      ulBtn.addEventListener('click', () => hideSelectionPopover());
      pop.append(ulBtn, make('span', 'ir-sel-sep'));

      for (const c of coreMod.HIGHLIGHT_COLORS) {
        const sw = make('button', 'ir-sel-swatch');
        sw.type = 'button';
        sw.dataset.color = c.id;
        sw.title = `改为${c.label}高亮`;
        sw.setAttribute('aria-label', `改为${c.label}高亮`);
        sw.addEventListener('click', () => recolor(c.id));
        pop.append(sw);
      }

      pop.append(make('span', 'ir-sel-sep'));
      const undoBtn = make('button', 'ir-sel-undo');
      undoBtn.type = 'button';
      undoBtn.append(make('span', 'ir-btn-txt', '撤销'));
      undoBtn.addEventListener('click', () => {
        hideSelectionPopover();
        att.highlights = prevHighlights.map((h) => ({ ...h }));
        saveAttemptLocal(att);
        render();
      });
      pop.append(undoBtn);

      positionPopoverAboveRect(pop, rect);
    }

    function wireRightPaneHighlighting(pane, test, passage) {
      pane.addEventListener('scroll', hideSelectionPopover, { passive: true });
      pane.addEventListener('mouseup', (ev) => {
        if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
        if (ev.target?.closest?.('input, textarea, select, .ir-pick-chk, .ir-sel-pop, .ir-choice-btn, .ir-btn')) return;
        setTimeout(() => {
          const sel = window.getSelection?.();
          if (!sel || sel.isCollapsed || !sel.rangeCount) return;
          const range = sel.getRangeAt(0);
          if (!pane.contains(range.commonAncestorContainer)) return;
          const rawSel = String(sel.toString() || '').trim();
          if (!rawSel) return;

          const qtxtEls = [...pane.querySelectorAll('.ir-qtxt')].filter((el) => {
            try { return range.intersectsNode(el); } catch { return false; }
          });
          if (!qtxtEls.length) return;

          const rect = range.getBoundingClientRect();
          const chunks = [];
          for (const el of qtxtEls) {
            const scopeKey = el.dataset.qscope;
            const rawText = el.dataset.rawText ?? el.textContent ?? '';
            if (!scopeKey || !rawText) continue;
            const rawStart = el.contains(range.startContainer)
              ? computeOffsetInPara(el, range.startContainer, range.startOffset)
              : 0;
            const rawEnd = el.contains(range.endContainer)
              ? computeOffsetInPara(el, range.endContainer, range.endOffset)
              : rawText.length;
            const { start, end } = coreMod.expandRangeToWordBoundaries(rawText, rawStart, rawEnd);
            if (end > start) {
              const pNum = Number(el.dataset.passageNum || passage.passage_num) || Number(passage.passage_num);
              chunks.push({ scopeKey, rawText, start, end, passageNum: pNum });
            }
          }
          if (!chunks.length) return;

          const att = state.activeAttempt || ensureActiveAttemptLocal(test.test_code);
          if (!att) return;
          const prevHighlights = (Array.isArray(att.highlights) ? att.highlights : []).map((h) => ({ ...h }));
          let nextHls = prevHighlights.map((h) => ({ ...h }));
          for (const ch of chunks) {
            const res = coreMod.coalesceHighlightRanges(
              nextHls,
              {
                id: genUuid(),
                target: 'question',
                passage_num: ch.passageNum,
                scope_key: ch.scopeKey,
                start: ch.start,
                end: ch.end,
                color: coreMod.QUESTION_DEFAULT_COLOR,
                q: null,
                text: ch.rawText.slice(ch.start, ch.end).slice(0, 600),
              },
              ch.rawText
            );
            nextHls = res.highlights;
          }
          att.highlights = nextHls;
          lastDragHighlightTs = Date.now();
          sel.removeAllRanges();
          saveAttemptLocal(att);
          render();
          showQuestionColorSwitcher(rect, att, prevHighlights, chunks);
        }, 10);
      });
    }

    // ---------- Right Pane: Practice / Second-Pass Mode ----------
    function renderInlineBlanksText(text, scopePrefix, qMarksByScope, answers, resultMap, locked, onAnswerChange) {
      const frag = document.createDocumentFragment();
      const re = /\{\{(\d+)\}\}/g;
      let last = 0;
      let segIdx = 0;
      let m;
      while ((m = re.exec(text)) !== null) {
        if (m.index > last) {
          frag.append(makeHighlightableText(text.slice(last, m.index), `${scopePrefix}:${segIdx}`, qMarksByScope));
          segIdx += 1;
        }
        const qNum = Number(m[1]);
        const res = resultMap?.[String(qNum)];
        const inp = make('input', 'ir-inline-input');
        inp.type = 'text';
        inp.dataset.qnum = String(qNum);
        inp.placeholder = `Q${qNum}`;
        inp.setAttribute('aria-label', `第 ${qNum} 题答案`);
        inp.value = String(answers?.[String(qNum)] ?? '');
        inp.disabled = locked;
        if (res) inp.classList.add(res.correct ? 'is-ok' : 'is-bad');
        inp.addEventListener('input', () => onAnswerChange(qNum, inp.value));
        frag.append(inp);
        last = re.lastIndex;
      }
      if (last < text.length) {
        frag.append(makeHighlightableText(text.slice(last), `${scopePrefix}:${segIdx}`, qMarksByScope));
      }
      return frag;
    }

    function renderPostSubmitFeedback(qNum, res, compact = false) {
      if (!res) return null;
      const bar = make('div', compact ? 'ir-qfeedback compact' : 'ir-qfeedback');
      const status = make('span', res.correct ? 'ir-ans-ok' : 'ir-ans-bad');
      const fbIc = make('span', 'ir-ic ir-fb-ic');
      fbIc.innerHTML = res.correct ? SVG.checkCircle : SVG.xCircle;
      status.append(fbIc, make('span', '', res.correct
        ? `Q${qNum} 正确（${res.official_answer}）`
        : `Q${qNum} 你的答案：${res.user_answer || '未填'} ｜ 官方正解：${res.official_answer}`));
      const picked = state.postSubmitPicked.has(Number(qNum));
      const lbl = make('label', picked ? 'ir-pick-chk is-picked' : 'ir-pick-chk');
      const chk = make('input');
      chk.type = 'checkbox';
      chk.checked = picked;
      chk.addEventListener('change', () => {
        if (chk.checked) state.postSubmitPicked.add(Number(qNum));
        else state.postSubmitPicked.delete(Number(qNum));
        lbl.classList.toggle('is-picked', chk.checked);
        const btn = container.querySelector('.ir-enter-analysis-btn .ir-btn-txt');
        if (btn) btn.textContent = `进入错题分析（已选 ${state.postSubmitPicked.size} 题）`;
      });
      lbl.append(chk, make('span', '', '加入错题分析'));
      bar.append(status, lbl);
      return bar;
    }

    function renderRightPracticePane(test, passage, groupColors) {
      const pane = make('section', 'ir-pane ir-pane-right');
      pane.setAttribute('aria-label', `Passage ${passage.passage_num} 题目区`);

      const att = state.activeAttempt;
      const answers = att?.answers || {};
      const submitted = att?.status === 'submitted';
      const resultMap = submitted ? (att?.results?.byQuestion || {}) : null;

      // Local-first 0ms save on every input/click (no cloud stutter!)
      const setAns = (qNum, val) => {
        if (!state.activeAttempt || state.activeAttempt.status === 'submitted') return;
        state.activeAttempt.answers = { ...(state.activeAttempt.answers || {}), [String(qNum)]: val };
        saveAttemptLocal(state.activeAttempt);
        const jumpBtn = container.querySelector('.ir-sb-jump');
        if (jumpBtn) {
          const totalQ = Number(jumpBtn.dataset.total || 0);
          const ansCount = Object.values(state.activeAttempt.answers || {}).filter((v) => v !== undefined && v !== null && String(v).trim() !== '').length;
          const remaining = Math.max(0, totalQ - ansCount);
          jumpBtn.textContent = remaining > 0 ? `已答 ${ansCount}/${totalQ} · 跳下一未答 ↗` : `已答 ${ansCount}/${totalQ} · 全部完成`;
          jumpBtn.classList.toggle('is-complete', remaining === 0 && totalQ > 0);
        }
      };

      if (submitted && att) {
        const banner = make('div', 'ir-result-banner');
        const left = make('div', 'ir-result-score');
        left.append(
          make('strong', '', `${att.score ?? 0} / ${att.total ?? test.question_count}`),
          make('span', 'ir-meta-badge ok', `预估 Band ${Number(att.band || 0).toFixed(1)}`),
          make('span', 'ir-meta-badge', `第 ${att.round_no} 刷 · 用时 ${coreMod.formatDuration(att.elapsed_sec)}`)
        );
        const right = make('div', 'ir-ws-group');
        const goBtn = makeBtn(
          'ir-btn blue ir-enter-analysis-btn',
          `进入错题分析（已选 ${state.postSubmitPicked.size} 题）`,
          async () => {
            const nums = [...state.postSubmitPicked].sort((a, b) => a - b);
            if (!nums.length) {
              showToast('请先勾选至少 1 道需要分析的题目', true);
              return;
            }
            for (const qn of nums) {
              ensureErrorNoteLocal(test, qn, { sourceMode: 'from_attempt', attempt: att });
            }
            state.activeNoteQ = nums[0];
            state.viewMode = 'analysis';
            state.pickerOpen = false;
            const firstInfo = coreMod.extractQuestionIndex(test).map.get(nums[0]);
            if (firstInfo) state.passageNum = firstInfo.passage_num;
            updateUrlIfStandalone();
            render();
            void syncDirtyToCloud({ silent: true, testCode: test.test_code });
            showToast(`已生成 ${nums.length} 道错题分析卡`);
          },
          { svg: SVG.edit }
        );
        const secondPassBtn = makeBtn('ir-btn', '再开一轮二刷', () => void openTestWorkspace(test.test_code, 'practice', state.passageNum, { newRound: true }), { svg: SVG.plus });
        right.append(goBtn, secondPassBtn);
        banner.append(left, right);
        pane.append(banner);
      }

      const qMarksByScope = buildQuestionMarksMap(passage.passage_num);

      for (const group of passage.groups || []) {
        const gid = String(group.id || '');
        const gColor = groupColors.byGroupId.get(gid) || 'yellow';

        const box = make('article', 'ir-qgroup');
        box.dataset.gcolor = gColor;
        const gHead = make('div', 'ir-qgroup-head');
        gHead.append(
          make('h3', 'ir-qgroup-title', group.title || `Questions ${group.range?.[0]}–${group.range?.[1]}`),
          make('span', 'ir-qgroup-type', coreMod.formatQuestionTypeLabel(group.type))
        );
        box.append(gHead);

        if (group.instruction) {
          box.append(makeHighlightableText(group.instruction, `qinst:${gid}`, qMarksByScope, 'p', 'ir-qgroup-inst'));
        }
        if (group.nb_reuse) box.append(make('div', 'ir-nb', 'NB  You may use any letter more than once.'));

        if (Array.isArray(group.options) && ['matching_headings', 'matching_features', 'matching_endings', 'fill_summary_bank'].includes(group.type)) {
          const ref = make('div', 'ir-opt-ref');
          if (group.options_title) ref.append(make('div', 'ir-opt-ref-title', group.options_title));
          const ul = make('ul', 'ir-opt-ref-list');
          for (const opt of group.options) {
            const li = make('li');
            li.append(make('b', '', opt.key), makeHighlightableText(opt.text, `qopt:${gid}:${opt.key}`, qMarksByScope));
            ul.append(li);
          }
          ref.append(ul);
          box.append(ref);
        }

        const gtype = group.type;
        if (gtype === 'fill_table' && group.table) {
          if (group.table.caption) box.append(make('div', 'ir-summary-title', group.table.caption));
          const wrap = make('div', 'ir-qtable-wrap');
          const tbl = make('table', 'ir-qtable');
          if (Array.isArray(group.table.headers) && group.table.headers.length) {
            const thead = make('thead');
            const tr = make('tr');
            group.table.headers.forEach((h, ci) => {
              const th = make('th');
              th.append(makeHighlightableText(String(h), `qth:${gid}:${ci}`, qMarksByScope));
              tr.append(th);
            });
            thead.append(tr);
            tbl.append(thead);
          }
          const tbody = make('tbody');
          (group.table.rows || []).forEach((row, ri) => {
            const tr = make('tr');
            row.forEach((cell, ci) => {
              const td = make('td');
              td.append(renderInlineBlanksText(String(cell), `qcell:${gid}:${ri}:${ci}`, qMarksByScope, answers, resultMap, submitted, setAns));
              tr.append(td);
            });
            tbody.append(tr);
          });
          tbl.append(tbody);
          wrap.append(tbl);
          box.append(wrap);
          if (submitted) {
            for (const q of group.questions || []) {
              const fb = renderPostSubmitFeedback(q.num, resultMap?.[String(q.num)], true);
              if (fb) box.append(fb);
            }
          }
        } else if (gtype === 'fill_summary' || gtype === 'fill_summary_bank') {
          const sumBox = make('div', 'ir-summary-box');
          if (group.content_title) sumBox.append(make('div', 'ir-summary-title', group.content_title));
          String(group.content || '').split('\n\n').forEach((paraSeg, pi) => {
            const p = make('p');
            p.style.margin = '0 0 8px';
            p.append(renderInlineBlanksText(paraSeg.trim(), `qsum:${gid}:${pi}`, qMarksByScope, answers, resultMap, submitted, setAns));
            sumBox.append(p);
          });
          box.append(sumBox);
          if (submitted) {
            for (const q of group.questions || []) {
              const fb = renderPostSubmitFeedback(q.num, resultMap?.[String(q.num)], true);
              if (fb) box.append(fb);
            }
          }
        } else if (gtype === 'mcq_multi') {
          const qNums = (group.questions || []).map((q) => Number(q.num));
          box.dataset.qnums = qNums.join(',');
          const maxPick = qNums.length || 2;
          if (group.shared_stem) box.append(makeHighlightableText(group.shared_stem, `qshared:${gid}`, qMarksByScope, 'p'));
          const selectedLetters = new Set(qNums.map((n) => String(answers[String(n)] || '').trim().toUpperCase()).filter(Boolean));
          const optWrap = make('div', 'ir-mcq-opts');
          for (const opt of group.options || []) {
            const key = String(opt.key).toUpperCase();
            const isOn = selectedLetters.has(key);
            const b = make('div', isOn ? 'ir-mcq-opt on' : 'ir-mcq-opt');
            b.setAttribute('role', 'button');
            b.setAttribute('tabindex', submitted ? '-1' : '0');
            b.setAttribute('aria-pressed', String(isOn));
            if (submitted) b.setAttribute('aria-disabled', 'true');
            b.append(make('b', '', `${opt.key}.`), makeHighlightableText(opt.text, `qmcq:${gid}:${opt.key}`, qMarksByScope, 'span', 'ir-btn-txt'));
            const togglePick = () => {
              if (submitted) return;
              if (selectedLetters.has(key)) selectedLetters.delete(key);
              else {
                if (selectedLetters.size >= maxPick) {
                  showToast(`本题最多选择 ${maxPick} 项`);
                  return;
                }
                selectedLetters.add(key);
              }
              const arr = [...selectedLetters];
              qNums.forEach((n, idx) => setAns(n, arr[idx] || ''));
              render();
            };
            b.addEventListener('click', () => {
              if (Date.now() - lastDragHighlightTs < 250) return;
              if (String(window.getSelection?.()?.toString() || '').trim()) return;
              togglePick();
            });
            b.addEventListener('keydown', (e) => {
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); togglePick(); }
            });
            optWrap.append(b);
          }
          box.append(optWrap);
          if (submitted) {
            for (const q of group.questions || []) {
              const fb = renderPostSubmitFeedback(q.num, resultMap?.[String(q.num)], true);
              if (fb) box.append(fb);
            }
          }
        } else {
          if (group.content_title) box.append(make('div', 'ir-summary-title', group.content_title));
          for (const q of group.questions || []) {
            const res = resultMap?.[String(q.num)];
            const row = make('div', 'ir-qrow' + (res ? (res.correct ? ' is-ok' : ' is-bad') : ''));
            row.dataset.qnum = String(q.num);
            const main = make('div', 'ir-qrow-main');
            main.append(make('span', 'ir-qnum', String(q.num)));
            const stemWrap = make('div', 'ir-qstem');
            const hasInlineBlank = /\{\{\d+\}\}/.test(String(q.stem || ''));
            if (hasInlineBlank) {
              stemWrap.append(renderInlineBlanksText(String(q.stem), `qstem:${q.num}`, qMarksByScope, answers, resultMap, submitted, setAns));
            } else {
              stemWrap.append(makeHighlightableText(String(q.stem || ''), `qstem:${q.num}`, qMarksByScope));
            }
            main.append(stemWrap);
            row.append(main);

            const curVal = String(answers[String(q.num)] ?? '');

            if (gtype === 'tfng' || gtype === 'ynng') {
              const choices = gtype === 'tfng' ? ['TRUE', 'FALSE', 'NOT GIVEN'] : ['YES', 'NO', 'NOT GIVEN'];
              const bar = make('div', 'ir-choice-bar');
              for (const ch of choices) {
                const isOn = curVal.toUpperCase() === ch;
                const b = makeBtn(isOn ? 'ir-choice-btn on' : 'ir-choice-btn', ch, () => {
                  setAns(q.num, isOn ? '' : ch);
                  render();
                }, { disabled: submitted, pressed: isOn });
                bar.append(b);
              }
              row.append(bar);
            } else if (gtype === 'mcq_single') {
              const wrap = make('div', 'ir-mcq-opts');
              for (const opt of q.options || []) {
                const isOn = curVal.toUpperCase() === String(opt.key).toUpperCase();
                const b = make('div', isOn ? 'ir-mcq-opt on' : 'ir-mcq-opt');
                b.setAttribute('role', 'button');
                b.setAttribute('tabindex', submitted ? '-1' : '0');
                b.setAttribute('aria-pressed', String(isOn));
                if (submitted) b.setAttribute('aria-disabled', 'true');
                b.append(make('b', '', `${opt.key}.`), makeHighlightableText(opt.text, `qmcq:${q.num}:${opt.key}`, qMarksByScope, 'span', 'ir-btn-txt'));
                const togglePick = () => {
                  if (submitted) return;
                  setAns(q.num, isOn ? '' : opt.key);
                  render();
                };
                b.addEventListener('click', () => {
                  if (Date.now() - lastDragHighlightTs < 250) return;
                  if (String(window.getSelection?.()?.toString() || '').trim()) return;
                  togglePick();
                });
                b.addEventListener('keydown', (e) => {
                  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); togglePick(); }
                });
                wrap.append(b);
              }
              row.append(wrap);
            } else if (['matching_info', 'matching_headings', 'matching_features', 'matching_endings'].includes(gtype)) {
              const bar = make('div', 'ir-choice-bar');
              for (const opt of group.options || []) {
                const isOn = curVal.toUpperCase() === String(opt.key).toUpperCase();
                const b = makeBtn(isOn ? 'ir-choice-btn on' : 'ir-choice-btn', opt.key, () => {
                  setAns(q.num, isOn ? '' : opt.key);
                  render();
                }, { disabled: submitted, pressed: isOn, tip: opt.text });
                bar.append(b);
              }
              row.append(bar);
            } else if (!hasInlineBlank) {
              const bar = make('div', 'ir-choice-bar');
              const inp = make('input', 'ir-inline-input');
              inp.type = 'text';
              inp.placeholder = `输入 Q${q.num} 答案`;
              inp.value = curVal;
              inp.disabled = submitted;
              if (res) inp.classList.add(res.correct ? 'is-ok' : 'is-bad');
              inp.addEventListener('input', () => setAns(q.num, inp.value));
              bar.append(inp);
              row.append(bar);
            }

            if (res) {
              const fb = renderPostSubmitFeedback(q.num, res, false);
              if (fb) row.append(fb);
            }
            box.append(row);
          }
        }
        pane.append(box);
      }

      wireRightPaneHighlighting(pane, test, passage);
      return pane;
    }

    // ---------- Right Pane: Error Analysis Mode (Pick Q1–40 + Local-First Translation Blanks) ----------
    function renderRightAnalysisPane(test, passage) {
      const pane = make('section', 'ir-pane ir-pane-right');
      pane.setAttribute('aria-label', '错题分析与翻译自测区');

      const { map: qMap, ordered } = coreMod.extractQuestionIndex(test);
      const testNotes = getNotesForTest(test.test_code);
      const noteByQ = new Map(testNotes.map((n) => [Number(n.question_num), n]));

      const picker = make('div', 'ir-picker-panel');
      const pHead = make('div', 'ir-picker-head');
      pHead.append(
        make('span', 'ir-picker-title', `自由挑选题号加入错题分析（已选 ${testNotes.length} 题 · 不做题也可直接点选）`),
        makeBtn('ir-btn sm ghost', state.pickerOpen ? '收起题号板' : '展开全部 1–40 题号', () => {
          state.pickerOpen = !state.pickerOpen;
          render();
        })
      );
      picker.append(pHead);

      if (state.pickerOpen) {
        const rows = make('div', 'ir-picker-rows');
        for (const p of test.passages || []) {
          const pQuestions = ordered.filter((q) => q.passage_num === p.passage_num);
          const r = make('div', 'ir-picker-row');
          r.append(make('span', 'ir-picker-plbl', `P${p.passage_num}`));
          const grid = make('div', 'ir-picker-grid');
          for (const q of pQuestions) {
            const existing = noteByQ.get(q.num);
            const cls = [
              'ir-qpick-btn',
              existing ? 'is-selected' : '',
              existing ? (existing.status === 'reviewed' ? 'st-reviewed' : existing.status === 'ready_for_review' ? 'st-ready' : 'st-draft') : '',
            ].filter(Boolean).join(' ');
            const b = makeBtn(cls, String(q.num), () => {
              if (existing) {
                state.activeNoteQ = q.num;
                state.passageNum = q.passage_num;
                updateUrlIfStandalone();
                render();
                const cardEl = container.querySelector(`.ir-ecard[data-q="${q.num}"]`);
                cardEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
              } else {
                const created = ensureErrorNoteLocal(test, q.num, {
                  sourceMode: state.activeAttempt?.status === 'submitted' ? 'from_attempt' : 'manual_pick',
                  attempt: state.activeAttempt,
                });
                if (created) {
                  state.activeNoteQ = q.num;
                  state.passageNum = q.passage_num;
                  updateUrlIfStandalone();
                  render();
                }
              }
            }, { tip: `Q${q.num} · ${coreMod.formatQuestionTypeLabel(q.group_type)}` });
            grid.append(b);
          }
          r.append(grid);
          rows.append(r);
        }
        picker.append(rows);
      }
      pane.append(picker);

      // Action bar with unified milestone Sync + Copy Review Prompt + Obsidian Export
      const bar = make('div', 'ir-analysis-bar');
      const filtSeg = make('div', 'ir-seg');
      [
        ['all', `本套全部 (${testNotes.length})`],
        ['passage', `仅 P${passage.passage_num} (${testNotes.filter((n) => Number(n.passage_num) === Number(passage.passage_num)).length})`],
      ].forEach(([k, lbl]) => {
        const b = makeBtn(state.analysisFilter === k ? 'on' : '', lbl, () => {
          state.analysisFilter = k;
          render();
        });
        filtSeg.append(b);
      });

      const actions = make('div', 'ir-ws-group');
      const dirty = hasDirtyDrafts(test.test_code);
      const syncBtn = make('button', dirty ? 'ir-sync-btn has-dirty' : 'ir-sync-btn');
      syncBtn.type = 'button';
      const dot = make('span', 'ir-sync-dot');
      dot.hidden = !dirty;
      const ic = make('span', 'ir-ic');
      ic.innerHTML = SVG.cloud;
      syncBtn.append(dot, ic, make('span', 'ir-btn-txt', '同步云端'));
      syncBtn.title = '把当前全部错题翻译与高亮统一同步到云端';
      syncBtn.addEventListener('click', () => void syncDirtyToCloud({ silent: false, testCode: test.test_code }));

      actions.append(
        syncBtn,
        makeBtn('ir-btn sm pri', '复制批改口令', async () => {
          // Milestone sync before handing off to Antigravity so Supabase has the exact latest translations!
          await syncDirtyToCloud({ silent: true, testCode: test.test_code });
          const cmd = coreMod.buildReviewPromptCommand(test.test_code, testNotes);
          const ok = await copyPlain(cmd);
          if (ok) showToast('已同步云端并复制批改口令，直接粘贴叫我批改即可');
        }, { svg: SVG.copy, disabled: !testNotes.length }),
        makeBtn('ir-btn sm', '导出 Obsidian 卡', async () => {
          await syncDirtyToCloud({ silent: true, testCode: test.test_code });
          const md = coreMod.buildObsidianErrorCardMarkdown(test, testNotes);
          const ok = await copyPlain(md);
          if (ok) showToast('已复制 Obsidian 错题精析卡 Markdown');
        }, { svg: SVG.book, disabled: !testNotes.length })
      );
      bar.append(filtSeg, actions);
      pane.append(bar);

      const shownNotes = state.analysisFilter === 'passage'
        ? testNotes.filter((n) => Number(n.passage_num) === Number(passage.passage_num))
        : testNotes;

      if (!shownNotes.length) {
        const empty = make('div', 'ir-empty-card');
        empty.style.margin = '18px auto';
        empty.append(
          make('h3', '', '还没有选中要分析的错题'),
          make('p', '', '你可以点击上方任意题号（1–40）直接开始做错题分析，也可以先切到「做题 / 二刷」完成一套后再批量勾选错题。')
        );
        pane.append(empty);
        return pane;
      }

      const statusTextMap = {
        draft: ['待填翻译', 'warn'],
        ready_for_review: ['已填 · 待批改', ''],
        reviewed: ['已完成复盘', 'ok'],
      };

      for (const note of shownNotes) {
        const qInfo = qMap.get(Number(note.question_num));
        const isActive = Number(state.activeNoteQ) === Number(note.question_num);
        const card = make('article', isActive ? 'ir-ecard is-active' : 'ir-ecard');
        card.dataset.q = String(note.question_num);
        card.addEventListener('focusin', () => {
          if (Number(state.activeNoteQ) !== Number(note.question_num)) {
            state.activeNoteQ = Number(note.question_num);
            container.querySelectorAll('.ir-ecard').forEach((el) => el.classList.toggle('is-active', el === card));
            if (Number(note.passage_num) !== Number(state.passageNum)) {
              state.passageNum = Number(note.passage_num);
              updateUrlIfStandalone();
              render();
            }
          }
        });

        const head = make('div', 'ir-ecard-head');
        const titleWrap = make('div', 'ir-ecard-title');
        const [stLabel, stTone] = statusTextMap[note.status] || statusTextMap.draft;
        titleWrap.append(
          make('span', 'ir-code-badge', `Q${note.question_num}`),
          make('span', 'ir-ecard-qtype', coreMod.formatQuestionTypeLabel(note.question_type || qInfo?.group_type)),
          make('span', 'ir-ecard-meta-dot', '·'),
          make('span', '', `Passage ${note.passage_num}`),
          make('span', `ir-meta-badge ${stTone}`.trim(), stLabel)
        );
        const headBtns = make('div', 'ir-ws-group');
        if (Number(note.passage_num) !== Number(state.passageNum)) {
          headBtns.append(makeBtn('ir-btn sm ghost', `看 P${note.passage_num} 原文`, () => {
            state.activeNoteQ = Number(note.question_num);
            state.passageNum = Number(note.passage_num);
            updateUrlIfStandalone();
            render();
          }));
        }
        headBtns.append(makeBtn('ir-btn sm ghost', '移除', () => void deleteErrorNote(note)));
        head.append(titleWrap, headBtns);
        card.append(head);

        // Tier 1: Question Hero (Enlarged Bold English Stem + Minimalist Answer Compare)
        const hero = make('div', 'ir-ecard-hero');
        const allQMarksByScope = buildQuestionMarksMap(null);
        const stemBox = make('div', 'ir-ecard-stem');
        stemBox.append(make('span', 'ir-ecard-qprefix', `Q${note.question_num}.`));
        const rawStem = String(note.question_stem || qInfo?.stem || '');
        if (/\{\{\d+\}\}/.test(rawStem)) {
          const re = /\{\{(\d+)\}\}/g;
          let last = 0;
          let segIdx = 0;
          let m;
          while ((m = re.exec(rawStem)) !== null) {
            if (m.index > last) {
              const sp = makeHighlightableText(rawStem.slice(last, m.index), `qstem:${note.question_num}:${segIdx}`, allQMarksByScope);
              sp.dataset.passageNum = String(note.passage_num);
              stemBox.append(sp);
              segIdx += 1;
            }
            const blankSlot = make('span', 'ir-ecard-blank');
            blankSlot.setAttribute('aria-label', '填空处');
            stemBox.append(blankSlot);
            last = re.lastIndex;
          }
          if (last < rawStem.length) {
            const sp = makeHighlightableText(rawStem.slice(last), `qstem:${note.question_num}:${segIdx}`, allQMarksByScope);
            sp.dataset.passageNum = String(note.passage_num);
            stemBox.append(sp);
          }
        } else {
          const sp = makeHighlightableText(rawStem, `qstem:${note.question_num}`, allQMarksByScope);
          sp.dataset.passageNum = String(note.passage_num);
          stemBox.append(sp);
        }
        if (qInfo?.options?.length) {
          const ul = make('ul', 'ir-opt-ref-list');
          for (const o of qInfo.options) {
            const li = make('li');
            const sp = makeHighlightableText(o.text, `qmcq:${note.question_num}:${o.key}`, allQMarksByScope);
            sp.dataset.passageNum = String(note.passage_num);
            li.append(make('b', '', `${o.key}.`), sp);
            ul.append(li);
          }
          stemBox.append(ul);
        } else if (qInfo?.group_options?.length && ['matching_features', 'matching_headings', 'matching_endings', 'fill_summary_bank'].includes(qInfo.group_type)) {
          const optLine = make('div', '');
          optLine.style.cssText = 'margin-top:8px;font-size:12.5px;font-weight:450;color:var(--ir-fg2)';
          optLine.textContent = (qInfo.options_title ? `${qInfo.options_title}: ` : '选项: ') +
            qInfo.group_options.map((o) => `${o.key} ${o.text}`).join(' ｜ ');
          stemBox.append(optLine);
        }
        hero.append(stemBox);

        const ansRow = make('div', 'ir-ecard-ansrow');
        const wrongWrap = make('label', 'ir-wrong-wrap');
        wrongWrap.title = '当时错答（可选）';
        const uaInp = make('input');
        uaInp.type = 'text';
        uaInp.placeholder = '输入当时错答（可选）';
        uaInp.setAttribute('aria-label', `Q${note.question_num} 当时错答`);
        uaInp.value = note.user_answer || '';
        uaInp.addEventListener('input', () => { note.user_answer = uaInp.value; saveNoteLocal(note); });
        wrongWrap.append(make('span', 'ir-wrong-x', '×'), uaInp);

        const officialPill = make('span', 'ir-official-pill');
        officialPill.title = '正确答案';
        officialPill.append(
          make('span', 'ir-official-dot'),
          document.createTextNode(String(note.official_answer || qInfo?.display_answer || ''))
        );
        ansRow.append(wrongWrap, make('span', 'ir-ans-arrow', '→'), officialPill);
        hero.append(ansRow);
        card.append(hero);

        // Tier 2: Passage Evidence Quote (Distinct Editorial Georgia Serif Surface)
        const evWrap = make('div', 'ir-ecard-evidence');
        const evField = make('div', 'ir-field');
        const evHead = make('div', 'ir-field-head');
        const evId = `ir-ev-${note.question_num}`;
        const evLbl = make('label', 'ir-field-lbl is-quote', '原文答案句');
        evLbl.setAttribute('for', evId);
        const evBtn = makeBtn('ir-btn sm ghost', '← 填入左侧选中文字', () => {
          const selText = String(window.getSelection?.()?.toString() || '').trim();
          if (!selText) {
            showToast('请先在左侧文章里鼠标拖选答案句，再点此填入');
            return;
          }
          evTa.value = evTa.value.trim() ? `${evTa.value.trim()}\n${selText}` : selText;
          note.evidence_sentence = evTa.value;
          saveNoteLocal(note);
          showToast(`已填入 Q${note.question_num} 原文答案句`);
        });
        evHead.append(evLbl, evBtn);
        const evTa = make('textarea', 'ir-textarea is-evidence');
        evTa.id = evId;
        evTa.placeholder = '划选左侧原句点击填入，或直接粘贴原文答案句…';
        evTa.value = note.evidence_sentence || '';
        evTa.addEventListener('input', () => { note.evidence_sentence = evTa.value; saveNoteLocal(note); });
        evField.append(evHead, evTa);
        evWrap.append(evField);
        card.append(evWrap);

        // Tier 3: Grouped Chinese Translation Workbench
        const transGroup = make('div', 'ir-trans-group');

        const qtField = make('div', 'ir-field');
        const qtId = `ir-qt-${note.question_num}`;
        const qtHead = make('div', 'ir-field-head');
        const qtLbl = make('label', 'ir-field-lbl', '题目翻译');
        qtLbl.setAttribute('for', qtId);
        qtHead.append(qtLbl);
        const qtTa = make('textarea', 'ir-textarea');
        qtTa.id = qtId;
        qtTa.placeholder = '翻译英文题干…';
        qtTa.value = note.question_translation || '';
        qtTa.addEventListener('input', () => { note.question_translation = qtTa.value; saveNoteLocal(note); });
        qtField.append(qtHead, qtTa);
        transGroup.append(qtField);

        const etField = make('div', 'ir-field');
        const etId = `ir-et-${note.question_num}`;
        const etHead = make('div', 'ir-field-head');
        const etLbl = make('label', 'ir-field-lbl', '答案句翻译');
        etLbl.setAttribute('for', etId);
        etHead.append(etLbl);
        const etTa = make('textarea', 'ir-textarea');
        etTa.id = etId;
        etTa.placeholder = '翻译原文答案句（不会翻的词可直接保留英文）…';
        etTa.value = note.evidence_translation || '';
        etTa.addEventListener('input', () => { note.evidence_translation = etTa.value; saveNoteLocal(note); });
        etField.append(etHead, etTa);
        transGroup.append(etField);

        card.append(transGroup);

        // Tier 4: Quiet Reflection Metadata (Error Tags + 生词积累 + 备注)
        const metaZone = make('div', 'ir-ecard-meta-zone');

        const tagField = make('div', 'ir-field');
        const tagHead = make('div', 'ir-field-head');
        tagHead.append(make('span', 'ir-field-lbl', '错因标签'));
        const tagRow = make('div', 'ir-tag-row');
        const activeTags = new Set(Array.isArray(note.error_tags) ? note.error_tags : []);
        for (const t of coreMod.ERROR_TAGS) {
          const isOn = activeTags.has(t.code);
          const tb = makeBtn(isOn ? 'ir-tag-btn on' : 'ir-tag-btn', t.label, () => {
            if (activeTags.has(t.code)) activeTags.delete(t.code);
            else activeTags.add(t.code);
            note.error_tags = [...activeTags];
            saveNoteLocal(note);
            render();
          }, { pressed: isOn });
          tagRow.append(tb);
        }
        tagField.append(tagHead, tagRow);
        metaZone.append(tagField);

        const vField = make('div', 'ir-field');
        const vHead = make('div', 'ir-field-head');
        vHead.append(make('label', 'ir-field-lbl', '生词积累'));
        vField.append(vHead);
        const vChips = make('div', 'ir-chip-list');
        const vList = Array.isArray(note.vocab_marks) ? note.vocab_marks : [];
        vList.forEach((word, wi) => {
          const label = typeof word === 'string' ? word : String(word?.word || '');
          if (!label) return;
          const chip = make('span', 'ir-chip', label);
          const rm = make('button', '', '×');
          rm.type = 'button';
          rm.addEventListener('click', () => {
            note.vocab_marks = vList.filter((_, idx) => idx !== wi);
            saveNoteLocal(note);
            render();
          });
          chip.append(rm);
          vChips.append(chip);
        });
        const vAddRow = make('div', 'ir-vocab-add-row');
        const vInp = make('input');
        vInp.type = 'text';
        vInp.placeholder = '输入生词或短语按回车添加（如 radiocarbon dating）';
        const doAddVocab = () => {
          const val = vInp.value.trim();
          if (!val) return;
          note.vocab_marks = [...vList, val];
          vInp.value = '';
          saveNoteLocal(note);
          render();
        };
        vInp.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (e.isComposing || e.keyCode === 229) return;
            doAddVocab();
          }
        });
        vAddRow.append(vInp, makeBtn('ir-btn sm', '添加', doAddVocab));
        if (vList.length) vField.append(vChips);
        vField.append(vAddRow);
        metaZone.append(vField);

        const snField = make('div', 'ir-field');
        const snTa = make('textarea', 'ir-textarea is-note');
        snTa.placeholder = '个人思路 / 备注（可选）…';
        snTa.value = note.self_note || '';
        snTa.addEventListener('input', () => { note.self_note = snTa.value; saveNoteLocal(note); });
        snField.append(snTa);
        metaZone.append(snField);

        card.append(metaZone);

        const foot = make('div', 'ir-ecard-foot');
        const nextStatus = note.status === 'ready_for_review' ? 'draft' : 'ready_for_review';
        const toggleBtn = makeBtn(
          note.status === 'ready_for_review' ? 'ir-btn sm ok' : 'ir-btn sm pri',
          note.status === 'ready_for_review' ? '已填好 · 等待批改（点击改回草稿）' : '填好了 · 标记待批改并同步',
          async () => {
            note.status = nextStatus;
            saveNoteLocal(note);
            render();
            await syncDirtyToCloud({ silent: true, testCode: test.test_code });
            showToast(nextStatus === 'ready_for_review' ? `Q${note.question_num} 已标为待批改并同步云端` : `Q${note.question_num} 已改回待填`);
          },
          { svg: SVG.check }
        );
        foot.append(toggleBtn, make('span', 'ir-ecard-source', note.source_mode === 'manual_pick' ? '手挑题号' : '来自做题记录'));
        card.append(foot);

        const rev = note.ai_review && typeof note.ai_review === 'object' ? note.ai_review : null;
        if (rev && Object.keys(rev).length) {
          const revBox = make('div', 'ir-review-box');
          const revHead = make('strong', 'ir-rev-head');
          const revHeadIc = make('span', 'ir-ic');
          revHeadIc.innerHTML = SVG.gradCap;
          revHead.append(revHeadIc, make('span', '', '导师精批回写记录'));
          revBox.append(revHead);
          const addSec = (iconSvg, title, bodyText, open = false) => {
            if (!bodyText) return;
            const d = make('details', 'ir-review-details');
            if (open) d.open = true;
            const sum = make('summary', 'ir-rev-sum');
            const sic = make('span', 'ir-ic');
            sic.innerHTML = iconSvg;
            sum.append(sic, make('span', '', title));
            d.append(sum, make('div', 'ir-review-details-body', bodyText));
            revBox.append(d);
          };
          const qRev = [
            rev.question_optimal_translation ? `导师最优翻译：${rev.question_optimal_translation}` : '',
            rev.question_critique ? `红笔纠偏：${rev.question_critique}` : '',
          ].filter(Boolean).join('\n\n');
          const eRev = [
            rev.evidence_optimal_translation ? `导师最优翻译：${rev.evidence_optimal_translation}` : '',
            rev.evidence_critique ? `红笔纠偏：${rev.evidence_critique}` : '',
          ].filter(Boolean).join('\n\n');
          addSec(SVG.alertDot, '题目翻译 · 导师精批与最优翻译', qRev, true);
          addSec(SVG.target, '答案句翻译 · 导师精批与最优翻译', eRev, true);
          addSec(SVG.swap, '同义替换与考点对齐', rev.paraphrase_alignment);
          addSec(SVG.gradCap, '考点剖析与 4 步推导过程', rev.derivation);
          addSec(SVG.teacher, '教学资产 · 备课点穴语', rev.teaching_tip);
          card.append(revBox);
        }

        pane.append(card);
      }

      wireRightPaneHighlighting(pane, test, passage);
      return pane;
    }

    // ---------- Workspace View (Toolbar + Resizable Split Pane) ----------
    function renderWorkspace(test) {
      const passage = (test.passages || []).find((p) => Number(p.passage_num) === Number(state.passageNum)) || test.passages[0];
      const groupColors = coreMod.assignPassageGroupColors(passage);
      const testAttempts = getAttemptsForTest(test.test_code);
      const testNotes = getNotesForTest(test.test_code);

      const bar = make('div', 'ir-ws-bar');
      const leftGrp = make('div', 'ir-ws-group');
      leftGrp.append(
        makeBtn('ir-btn sm ghost', '题库', backToCatalog, { svg: SVG.back, tip: '返回题库列表' }),
        make('span', 'ir-code-badge', `C${test.book} T${test.test_num}`)
      );

      const modeSeg = make('div', 'ir-seg');
      modeSeg.append(
        makeBtn(state.viewMode === 'practice' ? 'on' : '', '做题 / 二刷', () => void openTestWorkspace(test.test_code, 'practice', state.passageNum)),
        makeBtn(state.viewMode === 'analysis' ? 'on' : '', `错题分析 (${testNotes.length})`, () => void openTestWorkspace(test.test_code, 'analysis', state.passageNum))
      );
      leftGrp.append(modeSeg);

      const pSeg = make('div', 'ir-seg');
      for (const p of test.passages || []) {
        const pn = Number(p.passage_num);
        pSeg.append(makeBtn(pn === Number(passage.passage_num) ? 'on' : '', `P${pn}`, () => {
          state.passageNum = pn;
          updateUrlIfStandalone();
          render();
        }, { tip: p.title }));
      }
      leftGrp.append(pSeg);

      const rightGrp = make('div', 'ir-ws-group');

      if (state.viewMode === 'practice' && state.activeAttempt) {
        // Round selector + Delete Round button (works for both 1 round and multi-rounds!)
        const roundCtrl = make('div', 'ir-round-ctrl');
        if (testAttempts.length > 1) {
          const sel = make('select', 'ir-pill');
          sel.setAttribute('aria-label', '切换刷题轮次');
          for (const a of testAttempts) {
            const opt = make('option', '', `第 ${a.round_no} 刷${a.status === 'submitted' ? ` (${a.score}/${a.total})` : ' · 进行中'}`);
            opt.value = a.id;
            if (a.id === state.activeAttempt.id) opt.selected = true;
            sel.append(opt);
          }
          sel.addEventListener('change', () => {
            const found = testAttempts.find((a) => a.id === sel.value);
            if (!found) return;
            stopTimer();
            void syncDirtyToCloud({ silent: true, testCode: test.test_code });
            state.activeAttempt = found;
            state.postSubmitPicked.clear();
            if (found.status === 'submitted') {
              (found.results?.wrongNums || []).forEach((n) => state.postSubmitPicked.add(Number(n)));
            }
            render();
          });
          roundCtrl.append(sel);
        } else {
          const label = `第 ${state.activeAttempt.round_no} 刷${state.activeAttempt.status === 'submitted' ? ` (${state.activeAttempt.score}/${state.activeAttempt.total})` : ''}`;
          roundCtrl.append(make('span', 'ir-meta-badge', label));
        }
        roundCtrl.append(makeBtn(
          'ir-icon-btn sm danger',
          '',
          () => void deleteAttemptRound(test, state.activeAttempt),
          { svg: SVG.trash, label: '删除当前刷题轮次', tip: '删除当前刷题轮次' }
        ));
        rightGrp.append(roundCtrl);

        if (state.activeAttempt.status !== 'submitted') {
          const timerBtn = make('button', 'ir-timer');
          timerBtn.type = 'button';
          timerBtn.title = '点击开始或暂停计时';
          timerBtn.setAttribute('aria-label', '点击开始或暂停计时');
          const timerIc = make('span', 'ir-ic ir-timer-ic');
          const timerTx = make('span', 'ir-timer-txt', coreMod.formatDuration(state.activeAttempt.elapsed_sec));
          let renderedRunning = null;
          timerBtn.append(timerIc, timerTx);
          const syncTimerUI = () => {
            if (renderedRunning !== state.timerRunning) {
              renderedRunning = state.timerRunning;
              timerIc.innerHTML = state.timerRunning ? SVG.pause : SVG.play;
              timerBtn.classList.toggle('is-running', state.timerRunning);
            }
            timerTx.textContent = coreMod.formatDuration(state.activeAttempt?.elapsed_sec || 0);
          };
          syncTimerUI();
          timerBtn.addEventListener('click', () => {
            if (state.timerRunning) {
              stopTimer();
              saveAttemptLocal(state.activeAttempt);
              syncTimerUI();
            } else {
              state.timerRunning = true;
              syncTimerUI();
              state.timerHandle = setInterval(() => {
                if (!state.activeAttempt || state.activeAttempt.status === 'submitted') { stopTimer(); return; }
                state.activeAttempt.elapsed_sec = (Number(state.activeAttempt.elapsed_sec) || 0) + 1;
                timerTx.textContent = coreMod.formatDuration(state.activeAttempt.elapsed_sec);
              }, 1000);
            }
          });
          rightGrp.append(timerBtn);

          rightGrp.append(makeBtn('ir-btn sm pri', '交卷判分', async () => {
            stopTimer();
            const graded = coreMod.gradeTest(test, state.activeAttempt.answers || {}, 'full');
            state.activeAttempt.status = 'submitted';
            state.activeAttempt.results = graded;
            state.activeAttempt.score = graded.score;
            state.activeAttempt.total = graded.total;
            state.activeAttempt.band = graded.band;
            state.activeAttempt.submitted_at = new Date().toISOString();
            state.postSubmitPicked.clear();
            graded.wrongNums.forEach((n) => state.postSubmitPicked.add(Number(n)));
            saveAttemptLocal(state.activeAttempt);
            render();
            const synced = await syncDirtyToCloud({ silent: true, testCode: test.test_code });
            showToast(synced
              ? `得分 ${graded.score}/${graded.total}（Band ${graded.band.toFixed(1)}），已同步云端`
              : `得分 ${graded.score}/${graded.total}（Band ${graded.band.toFixed(1)}），暂存本地`);
          }, { svg: SVG.check }));
        } else {
          rightGrp.append(makeBtn('ir-btn sm', '新建二刷', () => void openTestWorkspace(test.test_code, 'practice', state.passageNum, { newRound: true }), { svg: SVG.plus }));
        }
      }

      if (!isStandalone) {
        const popUrl = `${STANDALONE_URL}?test=${encodeURIComponent(test.test_code)}&mode=${encodeURIComponent(state.viewMode)}&p=${passage.passage_num}`;
        rightGrp.append(makeIconLink('ir-icon-btn', popUrl, SVG.external, '新窗口全屏打开当前试卷'));
      }

      bar.append(leftGrp, rightGrp);

      const split = make('div', 'ir-split');
      const leftPane = renderLeftPassagePane(test, passage, groupColors);
      const splitter = make('div', 'ir-splitter');
      splitter.setAttribute('role', 'separator');
      splitter.setAttribute('aria-orientation', 'vertical');
      splitter.setAttribute('aria-label', '拖动调整左右栏宽度（双击重置 50/50）');
      splitter.setAttribute('aria-valuemin', '26');
      splitter.setAttribute('aria-valuemax', '74');
      splitter.setAttribute('tabindex', '0');
      splitter.title = '左右拖动调整分栏比例（双击重置）';
      const rightPane = state.viewMode === 'analysis'
        ? renderRightAnalysisPane(test, passage)
        : renderRightPracticePane(test, passage, groupColors);

      split.append(leftPane, splitter, rightPane);
      wireSplitter(split, splitter);

      const wordCount = (passage.paragraphs || []).reduce((acc, p) => acc + String(p?.text || '').trim().split(/\s+/).filter(Boolean).length, 0);
      const qIndex = coreMod.extractQuestionIndex(test);
      const allQList = [...qIndex.map.values()].sort((a, b) => Number(a.num) - Number(b.num));
      const totalQs = allQList.length || Number(state.activeAttempt?.total || 40);
      const answersObj = state.activeAttempt?.answers || {};
      const answeredCount = allQList.length
        ? allQList.filter((q) => String(answersObj[String(q.num)] ?? '').trim() !== '').length
        : Object.values(answersObj).filter((v) => v !== undefined && v !== null && String(v).trim() !== '').length;
      const remainingQs = Math.max(0, totalQs - answeredCount);

      const jumpToNextUnanswered = () => {
        if (!state.activeAttempt) return;
        const curAnswers = state.activeAttempt.answers || {};
        const unanswered = allQList.filter((q) => String(curAnswers[String(q.num)] ?? '').trim() === '');
        if (!unanswered.length) {
          showToast('全部题目已作答完成，可以交卷判分');
          return;
        }
        const afterCursor = unanswered.find((q) => Number(q.num) > Number(state.lastUnansweredJumpQ || 0));
        const target = afterCursor || unanswered[0];
        state.lastUnansweredJumpQ = Number(target.num);

        const focusTargetQuestion = () => {
          const paneEl = container.querySelector('.ir-pane-right');
          if (!paneEl) return;
          let targetEl = paneEl.querySelector(`[data-qnum="${target.num}"]`);
          if (!targetEl) {
            for (const grp of paneEl.querySelectorAll('.ir-qgroup[data-qnums]')) {
              const nums = String(grp.dataset.qnums || '').split(',').map((s) => Number(s.trim()));
              if (nums.includes(Number(target.num))) {
                targetEl = grp;
                break;
              }
            }
          }
          if (!targetEl) return;
          const reduced = Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
          targetEl.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
          targetEl.classList.remove('is-jump-flash');
          void targetEl.offsetWidth;
          targetEl.classList.add('is-jump-flash');
          setTimeout(() => targetEl?.classList.remove('is-jump-flash'), 1200);
          const focusable = targetEl.matches?.('input, button, [tabindex]')
            ? targetEl
            : targetEl.querySelector?.('input:not(:disabled), button:not(:disabled), [tabindex="0"]');
          focusable?.focus?.({ preventScroll: true });
        };

        const needSwitchView = state.viewMode !== 'practice' || Number(state.passageNum) !== Number(target.passage_num);
        if (needSwitchView) {
          state.viewMode = 'practice';
          state.passageNum = Number(target.passage_num);
          updateUrlIfStandalone();
          render();
          requestAnimationFrame(focusTargetQuestion);
        } else {
          focusTargetQuestion();
        }
      };

      const statusBar = make('div', 'ir-statusbar');
      statusBar.setAttribute('aria-label', '文档状态栏');
      const sbLeft = make('div', 'ir-sb-left');
      const jumpBtn = make(
        'button',
        'ir-sb-item ir-sb-jump' + (remainingQs === 0 && totalQs > 0 ? ' is-complete' : ''),
        remainingQs > 0 ? `已答 ${answeredCount}/${totalQs} · 跳下一未答 ↗` : `已答 ${answeredCount}/${totalQs} · 全部完成`
      );
      jumpBtn.type = 'button';
      jumpBtn.dataset.total = String(totalQs);
      jumpBtn.title = remainingQs > 0 ? '点击跳转到下一道未作答题目' : '全部题目已作答';
      jumpBtn.addEventListener('click', jumpToNextUnanswered);

      sbLeft.append(
        make('span', 'ir-sb-item', `Passage ${passage.passage_num} / ${(test.passages || []).length || 3}`),
        make('span', 'ir-sb-sep'),
        make('span', 'ir-sb-item', `${wordCount} 词`),
        make('span', 'ir-sb-sep'),
        jumpBtn
      );
      const sbRight = make('div', 'ir-sb-right');
      sbRight.append(
        make('span', 'ir-sb-item', state.viewMode === 'analysis' ? '错题精析' : '双栏做题')
      );
      statusBar.append(sbLeft, sbRight);

      container.append(bar, split, statusBar);
    }

    // ---------- Batch JSON / PDF Import (Direct Browser Upload via Owner RLS) ----------
    async function importJsonFiles(fileList) {
      const files = [...(fileList || [])].filter(Boolean);
      if (!files.length || state.importingText) return;
      const client = clientGetter();
      if (!client || !state.ownerId) {
        showToast('请先登录管理员账号后再导入题库', true);
        return;
      }

      const jsonFiles = files.filter((f) => /\.json$/i.test(f.name));
      const exportFiles = files.filter((f) => /\.(pdf|docx)$/i.test(f.name));
      const validByCode = new Map();
      const failed = [];
      state.importingText = `解析 0/${files.length}…`;
      renderBodyOnly();

      try {
        for (let i = 0; i < jsonFiles.length; i++) {
          const f = jsonFiles[i];
          try {
            const text = await f.text();
            const parsed = JSON.parse(text);
            const items = Array.isArray(parsed) ? parsed : [parsed];
            for (const item of items) {
              const res = coreMod.prepareTestImportPayload(item, state.ownerId);
              if (res.ok) validByCode.set(res.payload.test_code, res.payload);
              else failed.push(`${f.name}: ${res.error}`);
            }
          } catch (err) {
            failed.push(`${f.name}: JSON 解析失败`);
          }
        }

        const payloads = [...validByCode.values()].sort((a, b) => (a.book - b.book) || (a.test_num - b.test_num));
        let uploadedJson = 0;
        const BATCH_SIZE = 5;
        for (let i = 0; i < payloads.length; i += BATCH_SIZE) {
          const chunk = payloads.slice(i, i + BATCH_SIZE);
          state.importingText = `导入 ${Math.min(i + chunk.length, payloads.length)}/${payloads.length}…`;
          renderBodyOnly();
          const { error } = await withTimeout(
            client.from('wayon_ielts_tests').upsert(chunk, { onConflict: 'owner_id,test_code' }),
            30000
          );
          if (error) throw new Error(error.message || '写入云端失败');
          uploadedJson += chunk.length;
        }

        let uploadedFiles = 0;
        const validExports = [];
        for (const f of exportFiles) {
          const norm = coreMod.normalizeExportStorageName(f.name);
          if (norm) validExports.push({ name: norm, file: f });
          else failed.push(`${f.name}: 文件名须为 CXXTX.pdf 或 CXXTX.docx`);
        }
        const EXP_BATCH = 4;
        for (let i = 0; i < validExports.length; i += EXP_BATCH) {
          const chunk = validExports.slice(i, i + EXP_BATCH);
          state.importingText = `上传文件 ${Math.min(i + chunk.length, validExports.length)}/${validExports.length}…`;
          renderBodyOnly();
          await Promise.all(chunk.map(async ({ name, file }) => {
            const contentType = name.endsWith('.docx')
              ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
              : 'application/pdf';
            const { error } = await withTimeout(
              client.storage.from(PDF_BUCKET).upload(name, file, { upsert: true, contentType }),
              30000
            );
            if (error) throw new Error(`${name}: ${error.message || '文件上传失败'}`);
          }));
          uploadedFiles += chunk.length;
        }

        if (!uploadedJson && !uploadedFiles) {
          state.importingText = '';
          renderBodyOnly();
          showToast(failed[0] || '未找到合法的 JSON / PDF / Word 文件', true);
          return;
        }

        state.importingText = '';
        if (uploadedJson) await loadAllData(true);
        else renderBodyOnly();
        const parts = [];
        if (uploadedJson) parts.push(`${uploadedJson} 套真题`);
        if (uploadedFiles) parts.push(`${uploadedFiles} 份文档`);
        showToast(failed.length ? `已导入 ${parts.join(' + ')}（跳过 ${failed.length} 个）` : `已成功导入 ${parts.join(' + ')}！`);
      } catch (err) {
        state.importingText = '';
        renderBodyOnly();
        showToast('批量导入中断：' + (err?.message || err), true);
      }
    }

    function openPrintablePdfFallback(test) {
      const html = coreMod.buildPrintableTestHtml(test);
      const iframe = document.createElement('iframe');
      iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
      document.body.append(iframe);
      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!doc) { iframe.remove(); return; }
      doc.open();
      doc.write(html);
      doc.close();
      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } finally {
          setTimeout(() => iframe.remove(), 1500);
        }
      }, 220);
    }

    async function downloadTestFile(test, ext, btnEl) {
      if (!test?.test_code) return;
      const client = clientGetter();
      const fileName = `${String(test.test_code).toUpperCase()}.${ext}`;
      const txtEl = btnEl?.querySelector?.('.ir-btn-txt');
      const prevLabel = txtEl ? txtEl.textContent : '';
      if (btnEl) btnEl.disabled = true;
      if (txtEl) txtEl.textContent = '…';
      try {
        if (client?.storage) {
          const { data, error } = await withTimeout(
            client.storage.from(PDF_BUCKET).download(fileName),
            20000
          );
          if (!error && data) {
            const url = URL.createObjectURL(data);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.append(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 4000);
            showToast(`已下载 ${fileName}`);
            return;
          }
        }
        if (ext === 'pdf') {
          showToast(`未找到云端 ${fileName}，已打开打印 / 另存 PDF`);
          openPrintablePdfFallback(test);
        } else {
          showToast(`暂未上传 ${fileName}，可先下载 PDF 或用导出工具生成`, true);
        }
      } catch (err) {
        if (ext === 'pdf') {
          showToast('下载失败，已切换打印 / 另存 PDF');
          openPrintablePdfFallback(test);
        } else {
          showToast(`下载 ${fileName} 失败：` + (err?.message || err), true);
        }
      } finally {
        if (btnEl) btnEl.disabled = false;
        if (txtEl) txtEl.textContent = prevLabel || (ext === 'docx' ? 'Word' : 'PDF');
      }
    }

    // ---------- Catalog View ----------
    function renderCatalog() {
      const books = [...new Set(state.tests.map((t) => Number(t.book)).filter(Boolean))].sort((a, b) => b - a);
      const q = state.query.trim().toLowerCase();
      const filtered = state.tests.filter((t) => {
        if (state.bookFilter !== 'all' && Number(t.book) !== Number(state.bookFilter)) return false;
        if (!q) return true;
        const hay = `${t.test_code} c${t.book} t${t.test_num} ${t.title || ''}`.toLowerCase();
        return hay.includes(q);
      });

      const topBar = make('div', 'ir-catalog-bar');
      const pills = make('div', 'ir-book-pills');
      pills.append(makeBtn(state.bookFilter === 'all' ? 'ir-pill on' : 'ir-pill', '全部', () => { state.bookFilter = 'all'; render(); }));
      for (const b of books) {
        pills.append(makeBtn(Number(state.bookFilter) === b ? 'ir-pill on' : 'ir-pill', `C${b}`, () => { state.bookFilter = b; render(); }));
      }

      const tools = make('div', 'ir-catalog-tools');
      const fileInp = make('input');
      fileInp.type = 'file';
      fileInp.accept = '.json,application/json,.pdf,application/pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      fileInp.multiple = true;
      fileInp.hidden = true;
      fileInp.addEventListener('change', () => {
        // Snapshot the live FileList BEFORE resetting fileInp.value, otherwise clearing value empties it in place.
        const picked = [...(fileInp.files || [])];
        fileInp.value = '';
        void importJsonFiles(picked);
      });
      const importBtn = makeBtn(
        'ir-btn sm',
        state.importingText || '导入 JSON',
        () => fileInp.click(),
        { svg: SVG.upload, disabled: Boolean(state.importingText), tip: '支持一次多选真题 JSON（或文字版 PDF）批量导入云端' }
      );
      tools.append(fileInp, importBtn);

      topBar.append(pills, tools);
      container.append(topBar);

      if (!filtered.length) {
        const empty = make('div', 'ir-empty-card');
        empty.append(
          make('h3', '', state.tests.length ? '没有匹配的真题' : '题库暂未导入真题'),
          make('p', '', state.tests.length
            ? '试试清空搜索词或切换册数筛选。'
            : '使用 Manager/scripts/ielts_reading_tools.py 导入 C14–C21 JSON 后会自动出现在这里。')
        );
        container.append(empty);
        return;
      }

      const grid = make('div', 'ir-grid');
      for (const test of filtered) {
        const atts = getAttemptsForTest(test.test_code);
        const submittedAtts = atts.filter((a) => a.status === 'submitted');
        const notes = getNotesForTest(test.test_code);
        const bestAtt = submittedAtts.length
          ? submittedAtts.reduce((best, cur) => ((cur.score || 0) >= (best.score || 0) ? cur : best), submittedAtts[0])
          : null;

        const card = make('article', 'ir-card');
        const cTop = make('div', 'ir-card-top');
        const badges = make('div', 'ir-card-badges');
        badges.append(
          make('span', 'ir-code-badge', `C${test.book} T${test.test_num}`),
          make('span', 'ir-meta-badge', `${test.question_count || 40} 题`)
        );
        if (bestAtt) {
          badges.append(make('span', 'ir-meta-badge ok', `已刷 ${submittedAtts.length} 次 · 最高 ${bestAtt.score}/${bestAtt.total} (B${Number(bestAtt.band || 0).toFixed(1)})`));
        } else if (atts.length) {
          badges.append(make('span', 'ir-meta-badge warn', `第 ${atts[0].round_no} 刷进行中`));
        }
        if (notes.length) {
          const readyCnt = notes.filter((n) => n.status === 'ready_for_review').length;
          badges.append(make('span', readyCnt ? 'ir-meta-badge warn' : 'ir-meta-badge', `错题 ${notes.length}${readyCnt ? ` · 待批 ${readyCnt}` : ''}`));
        }
        cTop.append(badges);
        if (!isStandalone) {
          cTop.append(makeIconLink('ir-icon-btn', `${STANDALONE_URL}?test=${encodeURIComponent(test.test_code)}`, SVG.external, `新窗口全屏打开 ${test.test_code}`));
        }
        card.append(cTop);

        const ul = make('ul', 'ir-card-passages');
        for (const p of test.passages || []) {
          const li = make('li');
          li.append(make('span', 'ir-pnum', `P${p.passage_num}`), make('span', '', p.title));
          ul.append(li);
        }
        card.append(ul);

        const acts = make('div', 'ir-card-actions');
        const dlGrp = make('div', 'ir-card-dl-group');
        const pdfBtn = makeBtn(
          'ir-btn sm ghost ir-card-pdf-btn',
          'PDF',
          () => void downloadTestFile(test, 'pdf', pdfBtn),
          { svg: SVG.download, tip: `下载 ${test.test_code}.pdf（~120KB 可选文字版 PDF）`, label: `下载 ${test.test_code} PDF` }
        );
        const wordBtn = makeBtn(
          'ir-btn sm ghost ir-card-pdf-btn',
          'Word',
          () => void downloadTestFile(test, 'docx', wordBtn),
          { svg: SVG.download, tip: `下载 ${test.test_code}.docx（~45KB 可编辑 Word）`, label: `下载 ${test.test_code} Word` }
        );
        dlGrp.append(pdfBtn, wordBtn);
        acts.append(
          makeBtn('ir-btn sm pri', atts.length ? '继续 / 二刷' : '开始做题', () => void openTestWorkspace(test.test_code, 'practice', 1)),
          makeBtn('ir-btn sm', notes.length ? `错题分析 (${notes.length})` : '直接错题分析', () => void openTestWorkspace(test.test_code, 'analysis', 1)),
          ...(typeof globalThis.wayonDailyMounts?.openQuickDispatch === 'function' ? [
            makeBtn('ir-btn sm ghost', '挂到抽背', () => {
              const draft = globalThis.wayonDailyMounts.buildDraftFromReadingTest?.(test, null);
              if (!draft) return;
              globalThis.wayonDailyMounts.openQuickDispatch([draft], { flash: showToast });
            }, { tip: '将这套雅思阅读挂到学生当天抽背' })
          ] : []),
          dlGrp
        );
        card.append(acts);
        grid.append(card);
      }
      container.append(grid);
    }

    function syncTopbarControls() {
      if (!topbarRight) return;
      topbarRight.textContent = '';
      topbarRight.classList?.add('fb-search-group');
      topbarRight.setAttribute?.('role', 'search');

      const search = make('input', 'fb-search fb-top-search ir-lib-search');
      search.type = 'search';
      search.placeholder = '搜册号 / C18T1 / 文章标题';
      search.setAttribute('aria-label', '搜索雅思阅读题库');
      search.value = state.query;
      search.addEventListener('input', () => {
        state.query = search.value;
        if (state.viewMode === 'catalog') renderBodyOnly();
      });
      search.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (e.isComposing || e.keyCode === 229) return;
          search.blur();
        }
      });

      const refreshBtn = makeBtn('wayon-icon-btn fb-icon-btn', '', () => void loadAllData(true), { svg: SVG.refresh, label: '刷新题库', tip: '刷新云端题库与错题记录' });
      const openHref = state.activeTestCode && state.viewMode !== 'catalog'
        ? `${STANDALONE_URL}?test=${encodeURIComponent(state.activeTestCode)}&mode=${encodeURIComponent(state.viewMode)}&p=${state.passageNum}`
        : STANDALONE_URL;
      const openLink = makeIconLink('wayon-icon-btn fb-icon-btn mr-lib-open-student', openHref, SVG.external, '新窗口独立全屏打开题库');
      topbarRight.append(search, refreshBtn, openLink);
    }

    function renderBodyOnly() {
      const prevKey = container.dataset.irViewKey || '';
      const nextKey = `${state.activeTestCode || ''}:${state.viewMode}:${state.passageNum}`;
      const preserveScroll = prevKey && prevKey === nextKey;
      const prevLeftScroll = preserveScroll ? (container.querySelector('.ir-pane-left')?.scrollTop || 0) : 0;
      const prevRightScroll = preserveScroll ? (container.querySelector('.ir-pane-right')?.scrollTop || 0) : 0;

      container.textContent = '';
      container.dataset.irViewKey = nextKey;
      container.classList.toggle('is-workspace', state.viewMode !== 'catalog' && Boolean(state.activeTestCode));
      if (isStandalone) {
        const shell = container.closest('.ir-standalone-shell');
        shell?.classList.toggle('is-catalog', state.viewMode === 'catalog' || !state.activeTestCode);
      }

      if (state.loading && !state.tests.length) {
        const card = make('div', 'ir-empty-card');
        card.append(make('h3', '', '正在读取私有题库…'), make('p', '', '正在从 Supabase 拉取你的真题、二刷进度与错题记录。'));
        container.append(card);
        return;
      }
      if (state.error) {
        const card = make('div', 'ir-empty-card');
        card.append(
          make('h3', '', '无法载入题库'),
          make('p', '', state.error),
          makeBtn('ir-btn pri', '重试', () => void loadAllData(true))
        );
        container.append(card);
        return;
      }

      if (state.viewMode !== 'catalog' && state.activeTestCode) {
        const test = getTestByCode(state.activeTestCode);
        if (test) {
          renderWorkspace(test);
          if (preserveScroll) {
            const lp = container.querySelector('.ir-pane-left');
            const rp = container.querySelector('.ir-pane-right');
            if (lp) lp.scrollTop = prevLeftScroll;
            if (rp) rp.scrollTop = prevRightScroll;
          }
          return;
        }
      }
      renderCatalog();
    }

    function render() {
      if (!isStandalone) syncTopbarControls();
      renderBodyOnly();
    }

    // Quiet background sync when user leaves tab / closes window
    const onHideFlush = () => {
      if (document.visibilityState === 'hidden') {
        void syncDirtyToCloud({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', onHideFlush);
    window.addEventListener('pagehide', () => { stopTimer(); void syncDirtyToCloud({ silent: true }); });

    return {
      state,
      loadAllData,
      openTestWorkspace,
      backToCatalog,
      syncDirtyToCloud,
      render,
    };
  }

  // ---------- Embedded Workbench Entry: 资料 › 题库 ----------
  function renderLibraryBank(container, topbarRight) {
    ensureStyles();
    container.className = 'ir-embed-root';
    const ctrl = createController({
      container,
      topbarRight,
      clientGetter: () => globalThis.wayonSupabaseClient?.client || null,
      isStandalone: false,
    });
    void ctrl.loadAllData(false);
    return ctrl;
  }

  // ---------- Standalone Page Entry: ielts-reading.html ----------
  async function mountStandalone({ container, client, headerRight }) {
    ensureStyles();
    await loadCore();

    const showSignIn = (msg = '') => {
      container.textContent = '';
      const card = make('form', 'ir-auth-card');
      card.append(
        make('h2', '', '登录私人题库'),
        make('p', '', '剑桥阅读真题与错题记录仅存储在你的私人云端表，请使用工作台管理员账号登录。')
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
      errP.style.color = 'var(--ir-bad-fg)';
      errP.hidden = !msg;
      const subBtn = make('button', 'ir-btn pri');
      subBtn.type = 'submit';
      subBtn.style.width = '100%';
      subBtn.append(make('span', 'ir-btn-txt', '登录进入题库'));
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
      const ctrl = createController({
        container,
        topbarRight: null,
        clientGetter: () => client,
        isStandalone: true,
      });
      if (headerRight) {
        const existingBack = headerRight.querySelector?.('.ir-back-home') || null;
        headerRight.textContent = '';
        const search = make('input', 'ir-pill ir-head-search');
        search.type = 'search';
        search.placeholder = '搜册号 / C18T1 / 标题';
        search.setAttribute('aria-label', '搜索雅思阅读试卷');
        const refreshBtn = makeBtn('ir-icon-btn', '', () => void ctrl.loadAllData(true), { svg: SVG.refresh, label: '刷新' });
        let backBtn = existingBack;
        if (!backBtn) {
          backBtn = make('a', 'ir-btn sm ir-back-home');
          backBtn.href = './';
          backBtn.title = '返回工作台';
          backBtn.setAttribute('aria-label', '返回工作台');
          const ic = make('span', 'ir-ic');
          ic.setAttribute('aria-hidden', 'true');
          ic.innerHTML = SVG.home;
          backBtn.append(ic, make('span', 'ir-btn-txt', '工作台'));
        }
        headerRight.append(search, refreshBtn, backBtn);

        search.addEventListener('input', () => {
          ctrl.state.query = search.value;
          if (ctrl.state.viewMode === 'catalog') ctrl.render();
        });
      }

      const ok = await ctrl.loadAllData(true);
      if (!ok) return;

      const params = new URLSearchParams(window.location.search);
      const tCode = (params.get('test') || '').trim().toUpperCase();
      const mode = (params.get('mode') || 'practice').trim();
      const pNum = Number(params.get('p') || 1) || 1;
      if (tCode && ctrl.state.tests.some((t) => t.test_code === tCode)) {
        await ctrl.openTestWorkspace(tCode, mode === 'analysis' ? 'analysis' : 'practice', pNum);
      }
    };

    await bootAuthed();
  }

  document.addEventListener('mousedown', (e) => {
    if (selPopEl && !selPopEl.contains(e.target)) hideSelectionPopover();
  });

  globalThis.wayonIeltsReading = {
    renderLibraryBank,
    mountStandalone,
    loadCore,
  };
})();
