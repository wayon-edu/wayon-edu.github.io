// Wayon 词汇发音单 · Standalone public student pronunciation player & self-test page.
// Zero student PII, zero external CDNs, WeChat iOS/Android direct-gesture compatible.
(() => {
  const STORAGE_KEYS = {
    theme: 'wayon_vocab_list_theme',
    accent: 'wayon_vocab_accent',
    mask: 'wayon_vocab_mask',
    repeat: 'wayon_vocab_repeat',
    pause: 'wayon_vocab_pause',
    speed: 'wayon_vocab_speed',
    loop: 'wayon_vocab_loop',
  };

  const DEFAULT_PUBLIC_CONFIG = {
    url: 'https://qcjyllyatiawkftwqfjf.supabase.co',
    key: 'sb_publishable_ljy3uwM1zNach70iWxqWdA_QYVGLvEo',
  };

  const PAUSE_MS = {
    short: 700,
    medium: 1500,
    long: 2600,
  };
  const PAUSE_LABELS = {
    short: '停顿·短',
    medium: '停顿·中',
    long: '停顿·长',
  };
  const SPEED_OPTIONS = [0.8, 1, 1.2];
  const REPEAT_GAP_MS = 450;
  const PAIR_GAP_MS = 260;
  const YOUDAO_MAX_LEN = 160;
  const AUDIO_LOAD_TIMEOUT_MS = 6000;
  const AUDIO_PLAY_MAX_MS = 22000;

  const SPEAKER_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6.5 9H3.5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h3L11 19V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.8a9 9 0 0 1 0 12.4"/></svg>';

  // ---------- Pure Helpers (exported on globalThis.wayonVocabList for testing) ----------

  function safeStorageGet(key) {
    try { return globalThis.localStorage?.getItem(key) ?? null; } catch { return null; }
  }

  function safeStorageSet(key, value) {
    try {
      if (value === null || value === undefined) globalThis.localStorage?.removeItem(key);
      else globalThis.localStorage?.setItem(key, String(value));
    } catch {}
  }

  function cleanWordBase(raw) {
    const input = typeof raw === 'string' ? raw : String(raw?.word || '');
    if (!input) return '';
    let s = input.replace(/[‘’`´]/g, "'").replace(/[“”]/g, '"');
    s = s.replace(
      /\s*(?:\/(?=[^/\n]*[əˈˌɪʃʊʌæɑɒɔɜːθðŋʒɡɛɾ])[^/\n]{1,45}\/|\[(?=[^\]\n]*[əˈˌɪʃʊʌæɑɒɔɜːθðŋʒɡɛɾ])[^\]\n]{1,45}\])/g,
      ' '
    );
    s = s.replace(/\s+(?:\/[^\s/\n][^/\n]{0,38}\/|\[[^\]\n]{1,40}\])(?=[\s,.;:!?)]|$)/g, ' ');
    s = s.replace(/[ˈˌ]/g, '');
    s = s.replace(/[+＋]\s*[\u4e00-\u9fffA-Za-z.\s]*/gu, ' ');
    s = s.replace(/[（(][^）)]*[\u4e00-\u9fff][^）)]*[）)]/gu, ' ');
    s = s.replace(/[\u4e00-\u9fff]+/gu, ' ');
    s = s.replace(/(^|[\s/("-])'+([A-Za-z])/g, '$1$2');
    s = s.replace(/([A-Za-z])'([A-Za-z]+)/g, (m, pre, post) =>
      /^(?:s|d|m|t|re|ve|ll|clock)$/i.test(post) ? pre + "'" + post : pre + post
    );
    s = s.replace(/[*~]+/g, '').replace(/[\^_]+/g, ' ');
    s = s.replace(/\bsb\.(?=\s|$)/gi, 'somebody').replace(/\bsth\.(?=\s|$)/gi, 'something');
    return s;
  }

  function finishCleanSegment(str) {
    const s = String(str || '')
      .replace(/\.{2,}/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/^[\s,;:.-]+|[\s,;:-]+$/g, '');
    return /[A-Za-z]/.test(s) ? s : '';
  }

  function speakableWordText(raw) {
    let s = cleanWordBase(raw);
    if (!s) return '';
    s = s.replace(/\s*[/／]\s*/g, ', ');
    s = s.replace(/\s*(?:=|＝|≈|→|↔|->|<->)\s*/g, ', ');
    return finishCleanSegment(s);
  }

  /**
   * Splits slash pairs (e.g. "were/where", "*polite/politeness", "big = huge") into
   * crisp sequential pronunciation segments; falls back to [speakableWordText(raw)].
   */
  function splitSpeakableSegments(raw) {
    const base = cleanWordBase(raw);
    if (!base) return [];
    const sepRe = /\s*(?:[/／]|=|＝|≈|→|↔|->|<->)\s*/;
    if (sepRe.test(base)) {
      const parts = base.split(sepRe).map(finishCleanSegment).filter(Boolean);
      const isShortPairList =
        parts.length >= 2 &&
        parts.length <= 4 &&
        parts.every(p => p.split(/\s+/).length <= 5 && p.length <= 48);
      if (isShortPairList) return parts;
    }
    const single = speakableWordText(raw);
    return single ? [single] : [];
  }

  function youdaoVoiceUrl(text, accent) {
    const type = accent === 'uk' ? 1 : 2;
    return 'https://dict.youdao.com/dictvoice?audio=' + encodeURIComponent(text) + '&type=' + type;
  }

  function base64UrlToBytes(str) {
    const clean = String(str || '').replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '');
    if (!clean || /[^A-Za-z0-9+/=]/.test(clean)) return null;
    const pad = clean.length % 4 ? '='.repeat(4 - (clean.length % 4)) : '';
    if (typeof Buffer === 'function' && typeof Buffer.from === 'function') {
      return new Uint8Array(Buffer.from(clean + pad, 'base64'));
    }
    const bin = globalThis.atob(clean + pad);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function decodeUtf8(bytes) {
    if (typeof TextDecoder === 'function') return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return decodeURIComponent(escape(bin));
  }

  function sanitizeIncomingItem(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const word = String(raw.word || '').trim().slice(0, 200);
    if (!word) return null;
    const pos = String(raw.pos || '').trim().slice(0, 24);
    const meaning = String(raw.meaning || '').trim().slice(0, 400);
    const section = String(raw.section || '').trim().slice(0, 24);
    const heading = String(raw.heading || '').trim().slice(0, 60);
    const notes = Array.isArray(raw.notes)
      ? raw.notes.map(n => String(n || '').trim().slice(0, 500)).filter(Boolean).slice(0, 10)
      : (typeof raw.extra === 'string' && raw.extra.trim() && !raw.extra.startsWith('wayon-feedback-v1:')
          ? [raw.extra.trim().slice(0, 500)]
          : []);
    const out = { word };
    if (pos) out.pos = pos;
    if (meaning) out.meaning = meaning;
    if (section) out.section = section;
    if (heading) out.heading = heading;
    if (notes.length) out.notes = notes;
    return out;
  }

  function decodeFallbackHash(hash) {
    const raw = String(hash || '').trim();
    if (!raw) return null;
    let token = raw;
    if (token.startsWith('#')) token = token.slice(1);
    if (token.startsWith('d=')) token = token.slice(2);
    else if (token.includes('&')) {
      const m = /(?:^|&)d=([^&]+)/.exec(token);
      if (!m) return null;
      token = m[1];
    }
    try { token = decodeURIComponent(token); } catch { return null; }
    const bytes = base64UrlToBytes(token);
    if (!bytes || !bytes.length) return null;
    let parsed;
    try { parsed = JSON.parse(decodeUtf8(bytes)); } catch { return null; }
    if (!parsed || typeof parsed !== 'object') return null;

    let rawTitle = '';
    let rawItems = [];
    if (Array.isArray(parsed.i)) {
      rawTitle = typeof parsed.t === 'string' ? parsed.t : '';
      rawItems = parsed.i
        .filter(r => Array.isArray(r) && typeof r[0] === 'string')
        .map(r => ({
          word: r[0],
          pos: typeof r[1] === 'string' ? r[1] : '',
          meaning: typeof r[2] === 'string' ? r[2] : '',
          section: typeof r[3] === 'string' ? r[3] : '',
          heading: typeof r[4] === 'string' ? r[4] : '',
          notes: Array.isArray(r[5]) ? r[5] : [],
        }));
    } else if (Array.isArray(parsed.items)) {
      rawTitle = typeof parsed.title === 'string' ? parsed.title : '';
      rawItems = parsed.items;
    } else {
      return null;
    }

    const items = rawItems.map(sanitizeIncomingItem).filter(Boolean).slice(0, 300);
    if (!items.length) return null;
    const title = String(rawTitle || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 120) || '重点词汇清单';
    return { title, items };
  }

  const SECTION_HEADING_FALLBACK = {
    '词汇': '【词汇补充】',
    '用法': '【用法】',
    '搭配': '【固定搭配】',
    '同义替换': '【同义替换】',
    '一词多义': '【一词多义】',
    '发音': '【发音】',
    '句子背诵': '【句子背诵】',
  };

  function resolveItemHeading(item) {
    if (item?.heading) return item.heading;
    if (item?.section) return SECTION_HEADING_FALLBACK[item.section] || ('【' + item.section + '】');
    return '';
  }

  /**
   * Groups consecutive items sharing the same heading while strictly preserving original order.
   */
  function groupItemsBySection(items) {
    const groups = [];
    const list = Array.isArray(items) ? items : [];
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      const heading = resolveItemHeading(item);
      const last = groups[groups.length - 1];
      if (last && last.heading === heading) {
        last.entries.push({ item, index: i });
      } else {
        groups.push({ heading, entries: [{ item, index: i }] });
      }
    }
    return groups;
  }

  function isPurePronunciationItem(item) {
    return item?.section === '发音' && !item?.meaning;
  }

  function formatCreatedDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    try {
      const parts = new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai',
        month: 'numeric',
        day: 'numeric',
      }).formatToParts(d);
      const mon = parts.find(p => p.type === 'month')?.value;
      const day = parts.find(p => p.type === 'day')?.value;
      if (mon && day) return mon + '月' + day + '日生成';
    } catch {}
    return '';
  }

  function resolveQueryParams(search, hash) {
    const params = new URLSearchParams(String(search || ''));
    const code = String(params.get('s') || '').trim();
    const rawHash = String(hash || '').trim();
    const hasHashData = /(?:^#|[#&])d=/.test(rawHash);
    return {
      code,
      validCode: /^[A-Za-z0-9]{8,16}$/.test(code),
      hasHashData,
      rawHash,
    };
  }

  function pickNaturalVoice(accent, voicesList) {
    const voices = Array.isArray(voicesList) ? voicesList : [];
    const en = voices.filter(v => /^en(?:[-_]|$)/i.test(String(v?.lang || '')));
    if (!en.length) return null;
    const wantUk = accent === 'uk';
    const novelty = /Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Deranged|Good News|Hysterical|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Ralph|Fred|Junior|Kathy/i;
    const score = v => {
      const name = String(v?.name || '');
      const lang = String(v?.lang || '');
      let pts = 0;
      if (novelty.test(name)) pts -= 100;
      if (/Premium|Enhanced|Natural/i.test(name)) pts += 40;
      if (wantUk) {
        if (/^en[-_]GB$/i.test(lang)) pts += 35;
        else if (/^en[-_](?:AU|IE|NZ)$/i.test(lang)) pts += 12;
        if (/Daniel|Serena|Martha|Arthur|Google UK English/i.test(name)) pts += 28;
      } else {
        if (/^en[-_]US$/i.test(lang)) pts += 35;
        else if (/^en[-_]CA$/i.test(lang)) pts += 12;
        if (/Samantha|Ava|Allison|Alex|Nicky|Google US English/i.test(name)) pts += 28;
      }
      if (v?.localService) pts += 4;
      if (v?.default) pts += 2;
      return pts;
    };
    return [...en].sort((a, b) => score(b) - score(a))[0] || null;
  }

  async function loadPublicConfig(fetchFn = globalThis.fetch) {
    if (typeof fetchFn === 'function') {
      try {
        const res = await fetchFn('./checks-public-config.json', { cache: 'default' });
        if (res && res.ok) {
          const json = await res.json();
          if (json && typeof json.url === 'string' && typeof json.key === 'string') {
            return { url: json.url.replace(/\/+$/, ''), key: json.key };
          }
        }
      } catch {}
    }
    return { ...DEFAULT_PUBLIC_CONFIG };
  }

  async function fetchSharedListByCode(code, fetchFn = globalThis.fetch) {
    const cfg = await loadPublicConfig(fetchFn);
    const endpoint = cfg.url + '/rest/v1/rpc/wayon_get_shared_vocab_list';
    const res = await fetchFn(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'apikey': cfg.key,
        'Authorization': 'Bearer ' + cfg.key,
      },
      body: JSON.stringify({ p_code: code }),
    });
    if (!res.ok) {
      throw new Error('HTTP ' + res.status);
    }
    const data = await res.json();
    if (!data || typeof data !== 'object' || !Array.isArray(data.items)) {
      return null;
    }
    const items = data.items.map(sanitizeIncomingItem).filter(Boolean).slice(0, 300);
    if (!items.length) return null;
    const title = String(data.title || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 120) || '重点词汇清单';
    return {
      code: String(data.code || code),
      title,
      items,
      created_at: data.created_at || null,
    };
  }

  // Export pure helpers immediately for tests & inspection
  globalThis.wayonVocabList = {
    STORAGE_KEYS,
    PAUSE_MS,
    SPEED_OPTIONS,
    speakableWordText,
    splitSpeakableSegments,
    youdaoVoiceUrl,
    decodeFallbackHash,
    groupItemsBySection,
    isPurePronunciationItem,
    resolveQueryParams,
    pickNaturalVoice,
    fetchSharedListByCode,
  };

  // ---------- Browser Runtime ----------
  if (typeof document === 'undefined' || !document.getElementById('vocab-list-root')) {
    return;
  }

  const els = {
    themeBtn: document.getElementById('theme-toggle-btn'),
    headerCount: document.getElementById('header-count-badge'),
    accentUsBtn: document.getElementById('accent-us-btn'),
    accentUkBtn: document.getElementById('accent-uk-btn'),
    maskAllBtn: document.getElementById('mask-all-btn'),
    maskEnBtn: document.getElementById('mask-en-btn'),
    maskZhBtn: document.getElementById('mask-zh-btn'),
    loadingState: document.getElementById('loading-state'),
    errorState: document.getElementById('error-state'),
    errorTitle: document.getElementById('error-title'),
    errorMessage: document.getElementById('error-message'),
    retryBtn: document.getElementById('retry-btn'),
    listView: document.getElementById('list-view'),
    metaCount: document.getElementById('meta-count'),
    metaDate: document.getElementById('meta-date'),
    metaOffline: document.getElementById('meta-offline'),
    listTitle: document.getElementById('list-title'),
    listHint: document.getElementById('list-hint'),
    listRoot: document.getElementById('vocab-list-root'),
    playerDock: document.getElementById('player-dock'),
    audio: document.getElementById('vl-audio'),
    playerProgress: document.getElementById('player-progress'),
    playerCurrentWord: document.getElementById('player-current-word'),
    prevBtn: document.getElementById('prev-word-btn'),
    playPauseBtn: document.getElementById('play-pause-btn'),
    nextBtn: document.getElementById('next-word-btn'),
    repeatBtn: document.getElementById('repeat-btn'),
    repeatBtnLabel: document.getElementById('repeat-btn-label'),
    pauseBtn: document.getElementById('pause-btn'),
    pauseBtnLabel: document.getElementById('pause-btn-label'),
    pauseMenu: document.getElementById('pause-menu'),
    speedBtn: document.getElementById('speed-btn'),
    speedBtnLabel: document.getElementById('speed-btn-label'),
    speedMenu: document.getElementById('speed-menu'),
    loopBtn: document.getElementById('loop-btn'),
    toast: document.getElementById('toast'),
    liveStatus: document.getElementById('live-status'),
  };

  const state = {
    title: '重点词汇清单',
    items: [],
    itemEls: [],
    accent: safeStorageGet(STORAGE_KEYS.accent) === 'uk' ? 'uk' : 'us',
    mask: ['all', 'en', 'zh'].includes(safeStorageGet(STORAGE_KEYS.mask)) ? safeStorageGet(STORAGE_KEYS.mask) : 'all',
    repeat: safeStorageGet(STORAGE_KEYS.repeat) === '2' ? 2 : 1,
    pause: PAUSE_MS[safeStorageGet(STORAGE_KEYS.pause)] ? safeStorageGet(STORAGE_KEYS.pause) : 'medium',
    speed: SPEED_OPTIONS.includes(Number(safeStorageGet(STORAGE_KEYS.speed))) ? Number(safeStorageGet(STORAGE_KEYS.speed)) : 1,
    loop: safeStorageGet(STORAGE_KEYS.loop) === '1',
    playing: false,
    currentIndex: -1,
    speakingIndex: -1,
    statusNote: '',
    playToken: 0,
    pendingTimer: 0,
    toastTimer: 0,
    lastLiveText: '',
  };

  function showToast(msg, duration = 2000) {
    if (!els.toast) return;
    clearTimeout(state.toastTimer);
    els.toast.textContent = msg;
    els.toast.hidden = false;
    state.toastTimer = setTimeout(() => { els.toast.hidden = true; }, duration);
  }

  function announce(msg) {
    if (!els.liveStatus || !msg) return;
    let next = msg;
    if (next === state.lastLiveText) next += '\u00A0';
    state.lastLiveText = next;
    els.liveStatus.textContent = next;
  }

  // ---------- Theme Toggle (Modern Web Guidance: 2-state revert-to-system model) ----------
  function systemPrefersDark() {
    return Boolean(globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches);
  }

  function applyStoredTheme(stored) {
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (stored === 'light' || stored === 'dark') {
      if (meta) meta.content = stored;
      document.documentElement.setAttribute('data-theme', stored);
    } else {
      if (meta) meta.content = 'light dark';
      document.documentElement.removeAttribute('data-theme');
    }
  }

  function toggleTheme() {
    const stored = safeStorageGet(STORAGE_KEYS.theme);
    const sysDark = systemPrefersDark();
    const currentlyDark = stored ? stored === 'dark' : sysDark;
    const target = currentlyDark ? 'light' : 'dark';
    const matchesSystem = (target === 'dark') === sysDark;
    if (matchesSystem) {
      safeStorageSet(STORAGE_KEYS.theme, null);
      applyStoredTheme(null);
    } else {
      safeStorageSet(STORAGE_KEYS.theme, target);
      applyStoredTheme(target);
    }
  }

  els.themeBtn?.addEventListener('click', toggleTheme);
  globalThis.addEventListener?.('storage', e => {
    if (e.key === STORAGE_KEYS.theme) {
      applyStoredTheme(e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : null);
    }
  });

  // ---------- Accent & Self-Test Mask Controls ----------
  function syncAccentUi() {
    els.accentUsBtn?.setAttribute('aria-pressed', String(state.accent === 'us'));
    els.accentUkBtn?.setAttribute('aria-pressed', String(state.accent === 'uk'));
  }

  function setAccent(next) {
    const accent = next === 'uk' ? 'uk' : 'us';
    if (state.accent === accent) return;
    state.accent = accent;
    safeStorageSet(STORAGE_KEYS.accent, accent);
    syncAccentUi();
    showToast(accent === 'uk' ? '已切换为英音 (UK)' : '已切换为美音 (US)', 1400);
    announce(accent === 'uk' ? '已切换为英音' : '已切换为美音');
  }

  els.accentUsBtn?.addEventListener('click', () => setAccent('us'));
  els.accentUkBtn?.addEventListener('click', () => setAccent('uk'));

  function syncMaskUi() {
    els.maskAllBtn?.setAttribute('aria-pressed', String(state.mask === 'all'));
    els.maskEnBtn?.setAttribute('aria-pressed', String(state.mask === 'en'));
    els.maskZhBtn?.setAttribute('aria-pressed', String(state.mask === 'zh'));
    if (els.listRoot) els.listRoot.dataset.mask = state.mask;
    if (els.listHint) {
      if (state.mask === 'en') {
        els.listHint.textContent = '遮英文自测：点击遮挡词条可偷看 · 点右侧喇叭只听发音不剧透';
      } else if (state.mask === 'zh') {
        els.listHint.textContent = '遮中文自测：看英文回忆释义，点击中文区域可揭晓 · 点词条听发音';
      } else {
        els.listHint.textContent = '轻触任意词条立即听发音 · 底部支持顺序连播与跟读停顿';
      }
    }
  }

  function setMask(next) {
    if (!['all', 'en', 'zh'].includes(next)) return;
    state.mask = next;
    safeStorageSet(STORAGE_KEYS.mask, next);
    // Reset peek states when switching mask mode
    for (const el of state.itemEls) el.classList.remove('is-peeked');
    syncMaskUi();
    updateStatusBar(state.statusNote);
  }

  els.maskAllBtn?.addEventListener('click', () => setMask('all'));
  els.maskEnBtn?.addEventListener('click', () => setMask('en'));
  els.maskZhBtn?.addEventListener('click', () => setMask('zh'));

  // ---------- Player Dock Menus & Controls ----------
  function closeDockMenus() {
    if (els.pauseMenu) els.pauseMenu.hidden = true;
    if (els.speedMenu) els.speedMenu.hidden = true;
    els.pauseBtn?.setAttribute('aria-expanded', 'false');
    els.speedBtn?.setAttribute('aria-expanded', 'false');
  }

  function syncPlayerControlsUi() {
    if (els.repeatBtn && els.repeatBtnLabel) {
      els.repeatBtnLabel.textContent = state.repeat + '遍';
      els.repeatBtn.setAttribute('aria-pressed', String(state.repeat === 2));
    }
    if (els.pauseBtnLabel) {
      els.pauseBtnLabel.textContent = PAUSE_LABELS[state.pause] || '停顿·中';
    }
    if (els.pauseMenu) {
      for (const b of els.pauseMenu.querySelectorAll('.dock-opt')) {
        b.setAttribute('aria-pressed', String(b.dataset.pause === state.pause));
      }
    }
    if (els.speedBtnLabel) {
      els.speedBtnLabel.textContent = state.speed.toFixed(1) + 'x';
    }
    if (els.speedMenu) {
      for (const b of els.speedMenu.querySelectorAll('.dock-opt')) {
        b.setAttribute('aria-pressed', String(Number(b.dataset.speed) === state.speed));
      }
    }
    if (els.loopBtn) {
      els.loopBtn.setAttribute('aria-pressed', String(state.loop));
    }
    if (els.playPauseBtn) {
      els.playPauseBtn.setAttribute('aria-pressed', String(state.playing));
      els.playPauseBtn.setAttribute('aria-label', state.playing ? '暂停连播' : '顺序连播');
    }
    els.playerDock?.classList.toggle('is-playing', state.playing);
    const hasItems = state.items.length > 0;
    if (els.prevBtn) els.prevBtn.disabled = !hasItems;
    if (els.nextBtn) els.nextBtn.disabled = !hasItems;
    if (els.playPauseBtn) els.playPauseBtn.disabled = !hasItems;
  }

  els.repeatBtn?.addEventListener('click', () => {
    closeDockMenus();
    state.repeat = state.repeat === 1 ? 2 : 1;
    safeStorageSet(STORAGE_KEYS.repeat, state.repeat);
    syncPlayerControlsUi();
    showToast('每词朗读 ' + state.repeat + ' 遍', 1200);
  });

  els.pauseBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const opening = Boolean(els.pauseMenu?.hidden);
    closeDockMenus();
    if (opening && els.pauseMenu) {
      els.pauseMenu.hidden = false;
      els.pauseBtn.setAttribute('aria-expanded', 'true');
    }
  });

  els.pauseMenu?.addEventListener('click', (e) => {
    const opt = e.target.closest?.('.dock-opt');
    if (!opt || !PAUSE_MS[opt.dataset.pause]) return;
    state.pause = opt.dataset.pause;
    safeStorageSet(STORAGE_KEYS.pause, state.pause);
    closeDockMenus();
    syncPlayerControlsUi();
    showToast('跟读停顿：' + opt.textContent + '（' + (PAUSE_MS[state.pause] / 1000).toFixed(1) + '秒）', 1300);
  });

  els.speedBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const opening = Boolean(els.speedMenu?.hidden);
    closeDockMenus();
    if (opening && els.speedMenu) {
      els.speedMenu.hidden = false;
      els.speedBtn.setAttribute('aria-expanded', 'true');
    }
  });

  els.speedMenu?.addEventListener('click', (e) => {
    const opt = e.target.closest?.('.dock-opt');
    const val = Number(opt?.dataset.speed);
    if (!SPEED_OPTIONS.includes(val)) return;
    state.speed = val;
    safeStorageSet(STORAGE_KEYS.speed, val);
    if (els.audio) {
      try { els.audio.playbackRate = val; } catch {}
    }
    closeDockMenus();
    syncPlayerControlsUi();
    showToast('语速已调至 ' + val.toFixed(1) + 'x', 1200);
  });

  els.loopBtn?.addEventListener('click', () => {
    closeDockMenus();
    state.loop = !state.loop;
    safeStorageSet(STORAGE_KEYS.loop, state.loop ? '1' : '0');
    syncPlayerControlsUi();
    showToast(state.loop ? '已开启整单循环' : '已关闭整单循环', 1200);
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('.dock-menu-wrap')) closeDockMenus();
  });

  // ---------- Audio Engine (Single reusable <audio> + Web Speech API fallback) ----------
  let voicesReadyBound = false;

  function cancelActiveAudioOnly() {
    clearTimeout(state.pendingTimer);
    state.pendingTimer = 0;
    if (els.audio) {
      els.audio.onended = null;
      els.audio.onerror = null;
      els.audio.onloadedmetadata = null;
      els.audio.onplaying = null;
      try { els.audio.pause(); } catch {}
    }
    try { globalThis.speechSynthesis?.cancel?.(); } catch {}
  }

  function stopPlayback({ keepActive = true } = {}) {
    state.playToken++;
    state.playing = false;
    cancelActiveAudioOnly();
    setSpeakingRow(-1);
    if (!keepActive) setActiveRow(-1);
    syncPlayerControlsUi();
    updateStatusBar();
  }

  function setActiveRow(idx, { scroll = false } = {}) {
    if (state.currentIndex >= 0 && state.itemEls[state.currentIndex]) {
      state.itemEls[state.currentIndex].classList.remove('is-active');
    }
    state.currentIndex = idx;
    if (idx >= 0 && state.itemEls[idx]) {
      state.itemEls[idx].classList.add('is-active');
      if (scroll) {
        const reduced = Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
        try {
          state.itemEls[idx].scrollIntoView({
            behavior: reduced ? 'auto' : 'smooth',
            block: 'center',
          });
        } catch {}
      }
    }
  }

  function setSpeakingRow(idx) {
    if (state.speakingIndex >= 0 && state.itemEls[state.speakingIndex]) {
      state.itemEls[state.speakingIndex].classList.remove('is-speaking');
      state.itemEls[state.speakingIndex].querySelector('.vl-speak-btn')?.setAttribute('aria-pressed', 'false');
    }
    state.speakingIndex = idx;
    if (idx >= 0 && state.itemEls[idx]) {
      state.itemEls[idx].classList.add('is-speaking');
      state.itemEls[idx].querySelector('.vl-speak-btn')?.setAttribute('aria-pressed', 'true');
    }
  }

  function updateStatusBar(subNote) {
    state.statusNote = subNote || '';
    if (!els.playerProgress || !els.playerCurrentWord) return;
    const total = state.items.length;
    if (!total) {
      els.playerProgress.textContent = '暂无词条';
      els.playerCurrentWord.textContent = '';
      return;
    }
    if (state.currentIndex >= 0 && state.currentIndex < total) {
      const idxLabel = (state.currentIndex + 1) + ' / ' + total;
      els.playerProgress.textContent = state.statusNote ? idxLabel + ' · ' + state.statusNote : idxLabel;
      const item = state.items[state.currentIndex];
      const hideCurrentWord =
        state.mask === 'en' &&
        !isPurePronunciationItem(item) &&
        !state.itemEls[state.currentIndex]?.classList.contains('is-peeked');
      els.playerCurrentWord.lang = hideCurrentWord ? 'zh-CN' : 'en';
      els.playerCurrentWord.textContent = hideCurrentWord ? '听音回忆（已遮英文）' : item.word;
    } else {
      els.playerProgress.textContent = '共 ' + total + ' 项';
      els.playerCurrentWord.lang = 'zh-CN';
      els.playerCurrentWord.textContent = '点击播放开始顺序跟读';
    }
  }

  function waitMs(ms, token) {
    return new Promise(resolve => {
      if (token !== state.playToken || ms <= 0) { resolve(); return; }
      clearTimeout(state.pendingTimer);
      state.pendingTimer = setTimeout(() => {
        state.pendingTimer = 0;
        resolve();
      }, ms);
    });
  }

  function speakWithWebSpeech(text, token) {
    return new Promise(resolve => {
      if (token !== state.playToken) { resolve(false); return; }
      const synth = globalThis.speechSynthesis;
      const Utter = globalThis.SpeechSynthesisUtterance;
      if (!synth || typeof Utter !== 'function') { resolve(false); return; }
      if (!voicesReadyBound && 'onvoiceschanged' in synth) {
        voicesReadyBound = true;
        try { synth.addEventListener?.('voiceschanged', () => {}); } catch {}
      }
      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        clearTimeout(guard);
        resolve(ok);
      };
      const utter = new Utter(text);
      let voices = [];
      try { voices = synth.getVoices() || []; } catch {}
      const voice = pickNaturalVoice(state.accent, voices);
      if (voice) {
        utter.voice = voice;
        utter.lang = voice.lang || (state.accent === 'uk' ? 'en-GB' : 'en-US');
      } else {
        utter.lang = state.accent === 'uk' ? 'en-GB' : 'en-US';
      }
      utter.rate = state.speed;
      utter.pitch = 1;
      utter.onend = () => done(true);
      utter.onerror = () => done(false);
      // Guard against occasional WebKit bug where onend never fires
      const estMs = Math.max(4000, Math.min(20000, text.length * 140 / Math.max(0.5, state.speed)));
      const guard = setTimeout(() => done(true), estMs);
      try {
        synth.cancel();
        synth.speak(utter);
      } catch {
        done(false);
      }
    });
  }

  /**
   * Starts playback on the single reusable <audio> element SYNCHRONOUSLY inside
   * the calling stack (required for WeChat iOS/Safari user gesture unlock).
   */
  function playYoudaoAudioSync(text, token) {
    const audio = els.audio;
    if (!audio || text.length > YOUDAO_MAX_LEN) {
      return speakWithWebSpeech(text, token);
    }
    return new Promise(resolve => {
      if (token !== state.playToken) { resolve(false); return; }
      let settled = false;
      let started = false;

      const cleanup = () => {
        clearTimeout(loadGuard);
        clearTimeout(maxGuard);
        audio.onended = null;
        audio.onerror = null;
        audio.onloadedmetadata = null;
        audio.onplaying = null;
      };

      const fallback = () => {
        if (settled) return;
        settled = true;
        cleanup();
        try { audio.pause(); } catch {}
        if (token !== state.playToken) { resolve(false); return; }
        speakWithWebSpeech(text, token).then(resolve);
      };

      const finish = (ok) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(ok);
      };

      const applyRate = () => {
        try { audio.playbackRate = state.speed; } catch {}
      };

      audio.onloadedmetadata = applyRate;
      audio.onplaying = () => {
        started = true;
        clearTimeout(loadGuard);
        applyRate();
      };
      audio.onended = () => finish(true);
      audio.onerror = fallback;

      const loadGuard = setTimeout(() => {
        if (!started) fallback();
      }, AUDIO_LOAD_TIMEOUT_MS);
      const maxGuard = setTimeout(() => finish(true), AUDIO_PLAY_MAX_MS);

      try {
        audio.pause();
        audio.src = youdaoVoiceUrl(text, state.accent);
        applyRate();
        const p = audio.play();
        if (p && typeof p.then === 'function') {
          p.catch(fallback);
        }
      } catch {
        fallback();
      }
    });
  }

  /**
   * Plays all speakable segments of an item. The FIRST segment starts synchronously
   * in the caller's stack to satisfy WeChat/iOS gesture requirements.
   */
  function playItemOnceSync(item, token) {
    const segments = splitSpeakableSegments(item);
    if (!segments.length) return Promise.resolve(false);

    // Start first segment synchronously before any await!
    const firstPromise = playYoudaoAudioSync(segments[0], token);
    if (segments.length === 1) return firstPromise;

    return firstPromise.then(async (ok) => {
      for (let i = 1; i < segments.length; i++) {
        if (token !== state.playToken) return false;
        await waitMs(PAIR_GAP_MS, token);
        if (token !== state.playToken) return false;
        const segOk = await playYoudaoAudioSync(segments[i], token);
        ok = ok || segOk;
      }
      return ok;
    });
  }

  function playSingleItem(idx) {
    if (idx < 0 || idx >= state.items.length) return;
    closeDockMenus();
    state.playToken++;
    const token = state.playToken;
    state.playing = false;
    cancelActiveAudioOnly();
    setActiveRow(idx);
    setSpeakingRow(idx);
    syncPlayerControlsUi();
    updateStatusBar('朗读中');

    const item = state.items[idx];
    if (!splitSpeakableSegments(item).length) {
      setSpeakingRow(-1);
      updateStatusBar();
      showToast('该词条暂无可朗读英文', 1500);
      return;
    }

    // Synchronous launch inside user click gesture!
    playItemOnceSync(item, token).then((ok) => {
      if (token !== state.playToken) return;
      setSpeakingRow(-1);
      updateStatusBar();
      if (!ok) showToast('发音加载失败，请检查网络或浏览器语音权限', 2200);
    });
  }

  function startAutoRead(startIdx) {
    if (!state.items.length) return;
    closeDockMenus();
    state.playToken++;
    const token = state.playToken;
    cancelActiveAudioOnly();

    const firstIdx = Number.isInteger(startIdx) && startIdx >= 0 && startIdx < state.items.length
      ? startIdx
      : (state.currentIndex >= 0 && state.currentIndex < state.items.length ? state.currentIndex : 0);

    state.playing = true;
    syncPlayerControlsUi();

    // Advance to the first speakable item synchronously so the Play click gesture unlocks <audio> on WeChat iOS
    let idx = firstIdx;
    for (let step = 0; step < state.items.length; step++) {
      const candidate = (firstIdx + step) % state.items.length;
      if (splitSpeakableSegments(state.items[candidate]).length) {
        idx = candidate;
        break;
      }
    }
    let firstLaunched = null;
    if (splitSpeakableSegments(state.items[idx]).length) {
      setActiveRow(idx, { scroll: true });
      setSpeakingRow(idx);
      updateStatusBar(state.repeat === 2 ? '第 1/2 遍' : '跟读中');
      // Synchronous first playback inside Play click gesture unlocks <audio> on WeChat iOS!
      firstLaunched = playItemOnceSync(state.items[idx], token);
    } else {
      state.playing = false;
      syncPlayerControlsUi();
      showToast('当前词单暂无可朗读英文', 1800);
      return;
    }

    (async () => {
      while (token === state.playToken && state.playing) {
        const item = state.items[idx];
        const hasAudio = splitSpeakableSegments(item).length > 0;
        if (hasAudio) {
          if (firstLaunched) {
            await firstLaunched;
            firstLaunched = null;
          } else {
            setActiveRow(idx, { scroll: true });
            setSpeakingRow(idx);
            updateStatusBar(state.repeat === 2 ? '第 1/2 遍' : '跟读中');
            await playItemOnceSync(item, token);
          }
          if (token !== state.playToken) return;

          if (state.repeat === 2) {
            await waitMs(REPEAT_GAP_MS, token);
            if (token !== state.playToken) return;
            updateStatusBar('第 2/2 遍');
            await playItemOnceSync(item, token);
            if (token !== state.playToken) return;
          }

          setSpeakingRow(-1);
          const isLast = idx >= state.items.length - 1;
          if (!isLast || state.loop) {
            updateStatusBar('跟读停顿…');
            await waitMs(PAUSE_MS[state.pause] || PAUSE_MS.medium, token);
            if (token !== state.playToken) return;
          }
        }

        if (idx + 1 < state.items.length) {
          idx++;
        } else if (state.loop) {
          idx = 0;
        } else {
          state.playing = false;
          setSpeakingRow(-1);
          setActiveRow(0);
          syncPlayerControlsUi();
          updateStatusBar('已播完');
          announce('整单朗读已完成');
          return;
        }
      }
    })();
  }

  els.playPauseBtn?.addEventListener('click', () => {
    if (state.playing) {
      stopPlayback({ keepActive: true });
      updateStatusBar('已暂停');
    } else {
      startAutoRead();
    }
  });

  els.prevBtn?.addEventListener('click', () => {
    if (!state.items.length) return;
    const prevIdx = state.currentIndex > 0 ? state.currentIndex - 1 : state.items.length - 1;
    if (state.playing) startAutoRead(prevIdx);
    else {
      setActiveRow(prevIdx, { scroll: true });
      playSingleItem(prevIdx);
    }
  });

  els.nextBtn?.addEventListener('click', () => {
    if (!state.items.length) return;
    const nextIdx = state.currentIndex >= 0 && state.currentIndex + 1 < state.items.length ? state.currentIndex + 1 : 0;
    if (state.playing) startAutoRead(nextIdx);
    else {
      setActiveRow(nextIdx, { scroll: true });
      playSingleItem(nextIdx);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeDockMenus();
      return;
    }
    if (!state.items.length) return;
    const tag = String(e.target?.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'A') return;
    if (e.key === ' ') {
      e.preventDefault();
      if (state.playing) { stopPlayback({ keepActive: true }); updateStatusBar('已暂停'); }
      else startAutoRead();
    } else if (e.key === 'ArrowLeft') {
      els.prevBtn?.click();
    } else if (e.key === 'ArrowRight') {
      els.nextBtn?.click();
    }
  });

  // ---------- Rendering ----------
  function showError(title, message, canRetry = false) {
    if (els.loadingState) els.loadingState.hidden = true;
    if (els.listView) els.listView.hidden = true;
    if (els.playerDock) els.playerDock.hidden = true;
    if (els.headerCount) els.headerCount.hidden = true;
    if (els.errorState) els.errorState.hidden = false;
    if (els.errorTitle) els.errorTitle.textContent = title;
    if (els.errorMessage) els.errorMessage.textContent = message;
    if (els.retryBtn) els.retryBtn.hidden = !canRetry;
  }

  function renderVocabList({ title, items, created_at, offline = false }) {
    state.title = title;
    state.items = items;
    state.itemEls = new Array(items.length);
    state.currentIndex = -1;
    state.speakingIndex = -1;

    document.title = title + ' · Wayon 词汇发音单';
    if (els.listTitle) els.listTitle.textContent = title;
    if (els.metaCount) els.metaCount.textContent = '共 ' + items.length + ' 项';
    if (els.headerCount) {
      els.headerCount.textContent = items.length + ' 项';
      els.headerCount.hidden = false;
    }
    const dateLabel = formatCreatedDate(created_at);
    if (els.metaDate) {
      els.metaDate.textContent = dateLabel;
      els.metaDate.hidden = !dateLabel;
    }
    if (els.metaOffline) {
      els.metaOffline.hidden = !offline;
    }

    const root = els.listRoot;
    root.textContent = '';
    const groups = groupItemsBySection(items);

    for (const group of groups) {
      const sectionEl = document.createElement('section');
      sectionEl.className = 'vl-section';
      if (group.heading) {
        const h = document.createElement('h2');
        h.className = 'vl-section-head';
        const labelSpan = document.createElement('span');
        labelSpan.textContent = group.heading;
        const countSpan = document.createElement('span');
        countSpan.className = 'vl-section-count';
        countSpan.textContent = group.entries.length + ' 项';
        h.append(labelSpan, countSpan);
        sectionEl.append(h);
      }

      const ul = document.createElement('ol');
      ul.className = 'vl-items';

      for (const { item, index } of group.entries) {
        const li = document.createElement('li');
        li.className = 'vl-item';
        li.dataset.index = String(index);
        li.dataset.hasMeaning = item.meaning ? '1' : '0';
        if (item.section === '句子背诵') li.dataset.kind = 'sentence';
        else if (isPurePronunciationItem(item)) li.dataset.kind = 'pronunciation';

        const idxEl = document.createElement('span');
        idxEl.className = 'vl-idx';
        idxEl.textContent = String(index + 1);
        idxEl.setAttribute('aria-hidden', 'true');

        const contentEl = document.createElement('div');
        contentEl.className = 'vl-content';

        const wordLine = document.createElement('div');
        wordLine.className = 'vl-word-line';
        const wordSpan = document.createElement('span');
        wordSpan.className = 'vl-word';
        wordSpan.lang = 'en';
        wordSpan.textContent = item.word;
        wordLine.append(wordSpan);
        if (item.pos) {
          const posSpan = document.createElement('span');
          posSpan.className = 'vl-pos';
          posSpan.textContent = item.pos.endsWith('.') ? item.pos : item.pos + '.';
          wordLine.append(posSpan);
        }
        contentEl.append(wordLine);

        if (item.meaning) {
          const meaningEl = document.createElement('div');
          meaningEl.className = 'vl-meaning';
          meaningEl.textContent = item.meaning;
          contentEl.append(meaningEl);
        }

        const peekChip = document.createElement('span');
        peekChip.className = 'vl-peek-chip';
        peekChip.textContent = '轻点揭晓';
        contentEl.append(peekChip);

        if (Array.isArray(item.notes) && item.notes.length) {
          const notesWrap = document.createElement('div');
          notesWrap.className = 'vl-notes';
          for (const noteText of item.notes) {
            const noteEl = document.createElement('div');
            noteEl.className = 'vl-note';
            noteEl.textContent = noteText;
            notesWrap.append(noteEl);
          }
          contentEl.append(notesWrap);
        }

        const speakBtn = document.createElement('button');
        speakBtn.type = 'button';
        speakBtn.className = 'vl-speak-btn';
        speakBtn.innerHTML = SPEAKER_SVG;
        speakBtn.setAttribute('aria-label', '朗读：' + item.word);
        speakBtn.setAttribute('aria-pressed', 'false');
        speakBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          playSingleItem(index);
        });

        li.addEventListener('click', (e) => {
          const maskedEn = state.mask === 'en' && !isPurePronunciationItem(item);
          const maskedZh = state.mask === 'zh' && Boolean(item.meaning);
          if (maskedEn) {
            const wasPeeked = li.classList.contains('is-peeked');
            li.classList.toggle('is-peeked');
            if (!wasPeeked) {
              playSingleItem(index);
            } else if (state.currentIndex === index) {
              updateStatusBar(state.statusNote);
            }
            return;
          }
          if (maskedZh) {
            const clickedMeaningOrChip = Boolean(e.target.closest?.('.vl-meaning, .vl-peek-chip'));
            if (clickedMeaningOrChip) {
              li.classList.toggle('is-peeked');
              return;
            }
            if (!li.classList.contains('is-peeked')) {
              playSingleItem(index);
              return;
            }
          }
          playSingleItem(index);
        });

        li.append(idxEl, contentEl, speakBtn);
        ul.append(li);
        state.itemEls[index] = li;
      }

      sectionEl.append(ul);
      root.append(sectionEl);
    }

    if (els.loadingState) els.loadingState.hidden = true;
    if (els.errorState) els.errorState.hidden = true;
    if (els.listView) els.listView.hidden = false;
    if (els.playerDock) els.playerDock.hidden = false;

    syncAccentUi();
    syncMaskUi();
    syncPlayerControlsUi();
    updateStatusBar();
  }

  // ---------- Boot ----------
  async function boot() {
    syncAccentUi();
    syncMaskUi();
    syncPlayerControlsUi();

    if (els.loadingState) els.loadingState.hidden = false;
    if (els.errorState) els.errorState.hidden = true;
    if (els.listView) els.listView.hidden = true;

    const query = resolveQueryParams(globalThis.location?.search, globalThis.location?.hash);

    if (query.code) {
      if (!query.validCode) {
        showError('词单链接格式不正确', '请核对老师发送的完整链接后重新打开。', false);
        return;
      }
      try {
        const result = await fetchSharedListByCode(query.code);
        if (result) {
          renderVocabList({ ...result, offline: false });
          return;
        }
        if (query.hasHashData) {
          const decoded = decodeFallbackHash(query.rawHash);
          if (decoded) {
            renderVocabList({ ...decoded, offline: true });
            return;
          }
        }
        showError('词单不存在或已失效', '未找到对应词单，请联系老师重新生成发音链接。', false);
        return;
      } catch {
        if (query.hasHashData) {
          const decoded = decodeFallbackHash(query.rawHash);
          if (decoded) {
            renderVocabList({ ...decoded, offline: true });
            return;
          }
        }
        showError('加载词单失败', '网络波动或服务暂不可用，请稍后重试。', true);
        return;
      }
    }

    if (query.hasHashData) {
      const decoded = decodeFallbackHash(query.rawHash);
      if (decoded) {
        renderVocabList({ ...decoded, offline: true });
        return;
      }
      showError('离线词单数据无效', '该链接中的词单数据已损坏，请联系老师重新发送。', false);
      return;
    }

    showError('请通过词单链接打开', '本页面展示老师分享的词汇发音清单，请从微信或课堂通知中打开完整链接。', false);
  }

  els.retryBtn?.addEventListener('click', () => { void boot(); });
  void boot();
})();
