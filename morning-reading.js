// 晨读抽查教师端模块 (2026-12-03).
// Owner-only private table: public.wayon_morning_readings.
// Integrates as the 4th tab (「晨读」) inside each student card on the「抽背」page:
//   - Day-scoped morning reading assignments + next-passage recommendation from history
//   - One-click「复制晨读链接」(https://wayon-edu.github.io/reading.html)
//   - Word-style live check modal: click word -> red highlight + IPA/audio tray;
//     drag-select (or touch「选段批注」) -> interval-based span underline + circled badge popover
//   - Vertical mobile-friendly zero-button report card + 3x HD Canvas PNG export (#2855a3 Wayon blue)
//   - Optional「＋ 加入生词库（发音）」with canonicalLearner & dedup safety
(() => {
  if (globalThis.wayonMorningReading || typeof document === 'undefined') return;

  const STUDENT_READING_URL = 'https://wayon-edu.github.io/reading.html';
  const DEFAULT_AUDIO_BASE = 'https://qcjyllyatiawkftwqfjf.supabase.co/storage/v1/object/public/wayon-morning-audio';
  const READING_DATA_URL = './reading-data.json';
  const READING_DICT_URL = './reading-dict.json';
  const PREVIEW_STORAGE_KEY = 'wayon-morning-readings-preview-v1';
  const TOTAL_PASSAGES = 150;
  const CIRCLED_NUMS = ['①','②','③','④','⑤','⑥','⑦','⑧','⑨','⑩','⑪','⑫','⑬','⑭','⑮','⑯','⑰','⑱','⑲','⑳'];

  function singlePassageUrl(passageId) {
    const pid = Math.max(1, Math.min(TOTAL_PASSAGES, Number(passageId) || 1));
    return `${STUDENT_READING_URL}?p=${pid}`;
  }

  const SVG = {
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="#107C41" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.10" stroke="none"/><path d="M12 5v14M5 12h14"/></svg>',
    history: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity="0.09"/><path d="M12 7.5V12l3 2"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><path d="M8.5 6.2c0-.9.98-1.45 1.75-.98l8.6 5.3a1.15 1.15 0 0 1 0 1.96l-8.6 5.3c-.77.47-1.75-.08-1.75-.98V6.2z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>',
    external: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 5h5v5"/><path d="M10 14L19 5"/><path d="M19 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" fill="currentColor" fill-opacity="0.10"/></svg>',
    view: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z" fill="currentColor" fill-opacity="0.09"/><circle cx="12" cy="12" r="2.8" fill="currentColor" fill-opacity="0.2"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M18 6l-1 14H7L6 6" fill="currentColor" fill-opacity="0.08"/><path d="M10 11v5M14 11v5"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    speaker: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6.5 9H3.5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h3L11 19V5z" fill="currentColor" fill-opacity="0.11"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2" fill="currentColor" fill-opacity="0.10"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0l-4-4m4 4l4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z" fill="currentColor" fill-opacity="0.10"/><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/></svg>',
    bookPlus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v16H6.5A2.5 2.5 0 0 0 4 21.5z" fill="currentColor" fill-opacity="0.09"/><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H19"/><path d="M12 7.5v5M9.5 10h5"/></svg>',
    save: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4.5A1.5 1.5 0 0 1 6.5 3h9.4a1.5 1.5 0 0 1 1.06.44l2.6 2.6a1.5 1.5 0 0 1 .44 1.06V19.5a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 5 19.5z"/><path d="M8.5 3v5h6.5V3"/><path d="M8.5 21v-6.5h7V21"/></svg>',
    note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8A2.5 2.5 0 0 1 17.5 16H10l-4.5 4v-4H6.5A2.5 2.5 0 0 1 4 13.5z" fill="currentColor" fill-opacity="0.10"/><path d="M12 7v4.5M9.75 9.25h4.5"/></svg>',
    sparkle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.7 5L19 9.7l-5.3 1.7L12 16.5l-1.7-5.1L5 9.7 10.3 8z" fill="currentColor" fill-opacity="0.14"/></svg>',
  };

  // ---------- Basic DOM & String Utilities ----------
  const make = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  // Always wrap button text inside <span class="mr-btn-txt"> so TASK_PAGE_TEMPLATE's
  // legacy English button translator (which skips buttons with child elements) never alters Chinese labels.
  const makeBtn = (cls, text, onclick, { label, tip, svg, pressed } = {}) => {
    const b = make('button', cls);
    b.type = 'button';
    if (svg) {
      const ic = make('span', 'mr-ic');
      ic.setAttribute('aria-hidden', 'true');
      ic.innerHTML = svg;
      b.append(ic);
    }
    if (text !== undefined && text !== '') b.append(make('span', 'mr-btn-txt', text));
    if (onclick) b.onclick = onclick;
    if (label) b.setAttribute('aria-label', label);
    if (pressed !== undefined) b.setAttribute('aria-pressed', String(Boolean(pressed)));
    const t = tip || (text ? '' : label) || '';
    if (t) { b.dataset.tip = t; b.title = t; }
    return b;
  };
  const makeIconBtn = (cls, svg, onclick, label, tip) => {
    const b = make('button', ('wayon-icon-btn fb-icon-btn ' + (cls || '')).trim());
    b.type = 'button';
    b.innerHTML = svg;
    if (onclick) b.onclick = onclick;
    if (label) b.setAttribute('aria-label', label);
    const t = tip || label || '';
    if (t) { b.dataset.tip = t; b.title = t; }
    return b;
  };
  const bjToday = () => {
    try { return new Date(new Date().getTime() + 8 * 3600000).toISOString().slice(0, 10); }
    catch { return new Date().toISOString().slice(0, 10); }
  };
  const curDay = () => { try { return globalThis.cur || bjToday(); } catch { return bjToday(); } };
  const mdDash = d => {
    const s = String(d || '');
    return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(5, 10) : s;
  };
  const mmddCompact = d => {
    const s = String(d || '');
    return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(5, 7) + s.slice(8, 10) : bjToday().slice(5, 10).replace('-', '');
  };
  const uuid = () => globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    });
  const circledNum = n => (n >= 1 && n <= CIRCLED_NUMS.length ? CIRCLED_NUMS[n - 1] : `(${n})`);
  const plainName = v => String(v || '').replace(/[【】「」]/g, '').trim();
  function stripCourseSuffix(raw) {
    let t = plainName(raw).replace(/[()（）]/g, '').trim();
    for (;;) {
      const next = t
        .replace(/(?:[-\s]*(?:雅思|托福|新托福|SAT|ACT|MAP|AP|IB|GRE|校内英语|校内|能力提升|强化|基础|冲刺|听说|语法阅读|听力|阅读|写作|口语|读写|语法|数学|词汇)?\s*(?:1\s*v\s*1|一对一|1对1|班课|课程|自习|暂停))+$/i, '')
        .replace(/(?:[-\s]+(?:雅思|托福|新托福|SAT|ACT|MAP)(?:基础|强化|冲刺)?|(?:雅思|托福|新托福|SAT|ACT|MAP)(?:基础|强化|冲刺)?)$/i, '')
        .trim();
      if (next === t) break;
      t = next;
    }
    return t;
  }
  function displayStudent(raw) {
    if (typeof globalThis.wayonVocab?.displayStudent === 'function') {
      return globalThis.wayonVocab.displayStudent(raw);
    }
    const shown = globalThis.wayonDisplayName?.(raw);
    return plainName(stripCourseSuffix(shown || raw) || shown || raw);
  }
  const normStudentKey = raw => displayStudent(raw).toLowerCase().replace(/\s+/g, '');
  const sameStudent = (a, b) => {
    const ka = normStudentKey(a), kb = normStudentKey(b);
    return Boolean(ka && ka === kb);
  };
  const normWordKey = w => String(w || '')
    .replace(/[’‘`´]/g, "'")
    .replace(/^[^A-Za-z0-9$]+|[^A-Za-z0-9%]+$/g, '')
    .toLowerCase();

  let lastLiveMsg = '';
  let globalLiveRegion = null;
  function announceStatus(msg, targetRegion) {
    const text = String(msg || '').trim();
    if (!text) return;
    let region = targetRegion || globalLiveRegion;
    if (!region && document.body) {
      region = make('span', 'mr-sr-only');
      region.setAttribute('role', 'status');
      region.setAttribute('aria-live', 'polite');
      document.body.append(region);
      globalLiveRegion = region;
    }
    if (!region) return;
    // Append \u00A0 on identical repeated announcements so VoiceOver announces repeats reliably.
    let out = text;
    if (out === lastLiveMsg) out += '\u00A0';
    lastLiveMsg = out;
    region.textContent = '';
    const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn => fn());
    raf(() => { if (region.isConnected !== false) region.textContent = out; });
  }
  function toast(msg, bad = false) {
    if (typeof globalThis.wayonVocab?.flash === 'function') {
      globalThis.wayonVocab.flash(msg, bad);
    }
    announceStatus(msg);
  }

  // ---------- Clipboard & File Save Helpers (Safari/WebKit safe, mirrors ledger.js) ----------
  async function copyText(text) {
    const val = String(text || '');
    if (!val) return false;
    if (typeof globalThis.wayonVocab?.copyPlain === 'function') {
      try { return await globalThis.wayonVocab.copyPlain(val); } catch {}
    }
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(val);
        return true;
      }
    } catch {}
    try {
      const prev = document.activeElement;
      const ta = make('textarea');
      ta.value = val;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.append(ta);
      ta.select();
      const ok = Boolean(document.execCommand?.('copy'));
      ta.remove();
      prev?.focus?.({ preventScroll: true });
      return ok;
    } catch {
      return false;
    }
  }

  function b64ToBytes(b64) {
    const bin = typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary');
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function canvasToPngBlob(canvas) {
    if (canvas && typeof canvas.toBlob === 'function') {
      const b = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (b) return b;
    }
    if (canvas && typeof canvas.toDataURL === 'function') {
      const dataUrl = canvas.toDataURL('image/png');
      const b64 = String(dataUrl || '').split(',')[1] || '';
      const bytes = b64 ? b64ToBytes(b64) : new Uint8Array([137, 80, 78, 71]);
      if (typeof globalThis.Blob === 'function') return new globalThis.Blob([bytes], { type: 'image/png' });
      return { size: bytes.length, type: 'image/png', async arrayBuffer() { return bytes.buffer; } };
    }
    const fallback = new Uint8Array([137, 80, 78, 71]);
    if (typeof globalThis.Blob === 'function') return new globalThis.Blob([fallback], { type: 'image/png' });
    return { size: fallback.length, type: 'image/png', async arrayBuffer() { return fallback.buffer; } };
  }

  async function writePngBlobToClipboard(blobFactory) {
    const clip = globalThis.navigator?.clipboard;
    const ItemCtor = globalThis.ClipboardItem;
    if (!clip || typeof clip.write !== 'function' || typeof ItemCtor !== 'function') {
      throw new Error('当前浏览器不支持直接复制图片，请点击「保存图片」或直接截图');
    }
    const blobPromise = Promise.resolve().then(blobFactory);
    try {
      // Synchronously pass Promise<Blob> to ClipboardItem on click gesture (required by Safari/WebKit).
      const item = new ItemCtor({ 'image/png': blobPromise });
      await clip.write([item]);
      return;
    } catch (err) {
      if (err instanceof TypeError || String(err?.name || '') === 'TypeError') {
        const resolvedBlob = await blobPromise;
        const fallbackItem = new ItemCtor({ 'image/png': resolvedBlob });
        await clip.write([fallbackItem]);
        return;
      }
      throw err;
    }
  }

  function triggerBlobDownload(blob, filename) {
    const url = globalThis.URL?.createObjectURL?.(blob);
    if (!url) return false;
    const a = make('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.append(a);
    a.click?.();
    a.remove();
    setTimeout(() => { try { globalThis.URL?.revokeObjectURL?.(url); } catch {} }, 1500);
    return true;
  }

  async function savePngBlob(blob, filename) {
    const safeName = String(filename || 'morning-reading.png').trim() || 'morning-reading.png';
    if (typeof globalThis.wayonLedger?.saveBlobToDesktop === 'function') {
      return globalThis.wayonLedger.saveBlobToDesktop(blob, safeName, 'image/png');
    }
    if (typeof globalThis.showSaveFilePicker === 'function') {
      try {
        const handle = await globalThis.showSaveFilePicker({
          suggestedName: safeName,
          startIn: 'desktop',
          types: [{ description: 'PNG 图片', accept: { 'image/png': ['.png'] } }],
        });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        return { saved: true, cancelled: false, method: 'picker' };
      } catch (err) {
        if (err?.name === 'AbortError') return { saved: false, cancelled: true, method: 'picker' };
      }
    }
    triggerBlobDownload(blob, safeName);
    return { saved: true, cancelled: false, method: 'download' };
  }

  // ---------- Word Pronunciation Audio (Youdao US/UK -> Web Speech fallback) ----------
  let activeAudio = null;
  function stopSpeech() {
    if (activeAudio) {
      try { activeAudio.pause(); activeAudio.src = ''; } catch {}
      activeAudio = null;
    }
    try { globalThis.speechSynthesis?.cancel?.(); } catch {}
  }
  function speakWithWebSpeech(word, accent = 'us') {
    const synth = globalThis.speechSynthesis;
    const Utter = globalThis.SpeechSynthesisUtterance;
    if (!synth || typeof Utter !== 'function') return false;
    try {
      synth.cancel?.();
      const u = new Utter(String(word || ''));
      u.lang = accent === 'uk' ? 'en-GB' : 'en-US';
      u.rate = 0.92;
      synth.speak(u);
      return true;
    } catch { return false; }
  }
  function speakWord(word, accent = 'us') {
    const clean = String(word || '').replace(/[’‘]/g, "'").trim();
    if (!clean) return;
    stopSpeech();
    if (typeof globalThis.Audio === 'function') {
      try {
        const type = accent === 'uk' ? 1 : 2;
        const audio = new globalThis.Audio('https://dict.youdao.com/dictvoice?audio=' + encodeURIComponent(clean) + '&type=' + type);
        activeAudio = audio;
        audio.onerror = () => { if (activeAudio === audio) { activeAudio = null; speakWithWebSpeech(clean, accent); } };
        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => { if (activeAudio === audio) { activeAudio = null; speakWithWebSpeech(clean, accent); } });
        }
        return;
      } catch {}
    }
    speakWithWebSpeech(clean, accent);
  }

  // ---------- Static Dataset Loading (reading-data.json & reading-dict.json) ----------
  let readingData = null;
  let readingDataPromise = null;
  let passagesById = new Map();
  let readingDict = null;
  let readingDictPromise = null;

  function indexReadingData(data) {
    readingData = data && Array.isArray(data.passages) ? data : { version: 1, audioBase: '', passages: [] };
    passagesById = new Map();
    for (const p of readingData.passages) {
      if (p && Number.isFinite(Number(p.id))) passagesById.set(Number(p.id), p);
    }
    return readingData;
  }

  async function loadReadingData() {
    if (globalThis.__wayonReadingData) return indexReadingData(globalThis.__wayonReadingData);
    if (readingData) return readingData;
    if (readingDataPromise) return readingDataPromise;
    readingDataPromise = (async () => {
      try {
        const r = await fetch(READING_DATA_URL, { cache: 'default' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const json = await r.json();
        return indexReadingData(json);
      } catch (err) {
        readingDataPromise = null;
        throw err;
      }
    })();
    return readingDataPromise;
  }

  async function loadReadingDict() {
    if (globalThis.__wayonReadingDict) {
      readingDict = globalThis.__wayonReadingDict;
      return readingDict;
    }
    if (readingDict) return readingDict;
    if (readingDictPromise) return readingDictPromise;
    readingDictPromise = (async () => {
      try {
        const r = await fetch(READING_DICT_URL, { cache: 'default' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        readingDict = await r.json();
        return readingDict;
      } catch {
        readingDictPromise = null;
        return { version: 1, entries: {} };
      }
    })();
    return readingDictPromise;
  }

  function lookupDict(wordOrObj, passage) {
    const rawText = typeof wordOrObj === 'string' ? wordOrObj : (wordOrObj?.text || wordOrObj?.word || '');
    const key = normWordKey(typeof wordOrObj === 'string' ? wordOrObj : (wordOrObj?.key || rawText));
    const entries = readingDict?.entries || {};
    const candidates = [key];
    if (key.endsWith('ies') && key.length > 4) candidates.push(key.slice(0, -3) + 'y');
    if (key.endsWith('es') && key.length > 3) candidates.push(key.slice(0, -2));
    if (key.endsWith('s') && !key.endsWith('ss') && key.length > 2) candidates.push(key.slice(0, -1));
    if (key.endsWith('ied') && key.length > 4) candidates.push(key.slice(0, -3) + 'y');
    if (key.endsWith('ed') && key.length > 3) {
      candidates.push(key.slice(0, -2), key.slice(0, -1));
      if (key.length > 4 && key[key.length - 3] === key[key.length - 4]) candidates.push(key.slice(0, -3));
    }
    if (key.endsWith('ing') && key.length > 5) {
      candidates.push(key.slice(0, -3), key.slice(0, -3) + 'e');
      if (key[key.length - 4] === key[key.length - 5]) candidates.push(key.slice(0, -4));
    }
    for (const c of candidates) {
      const hit = entries[c];
      if (hit) {
        return {
          us: String(hit.us || ''),
          uk: String(hit.uk || ''),
          pos: String(hit.pos || ''),
          zh: String(hit.zh || ''),
        };
      }
    }
    const pVocab = Array.isArray(passage?.vocab) ? passage.vocab : [];
    for (const c of candidates) {
      const vHit = pVocab.find(v => normWordKey(v?.word) === c);
      if (vHit) {
        return {
          us: String(vHit.us || vHit.ipa || ''),
          uk: String(vHit.uk || ''),
          pos: String(vHit.pos || ''),
          zh: String(vHit.meaning || vHit.zh || ''),
        };
      }
    }
    return { us: '', uk: '', pos: '', zh: '' };
  }

  function formatIpaLine(item) {
    const us = String(item?.us || '').trim();
    const uk = String(item?.uk || '').trim();
    if (us && uk && us !== uk) return `美 ${us}  英 ${uk}`;
    if (us) return `美 ${us}`;
    if (uk) return `英 ${uk}`;
    return '';
  }

  // ---------- Cloud & Preview Storage Layer (public.wayon_morning_readings) ----------
  const sbClient = () => globalThis.wayonSupabaseClient?.client || null;
  const isLocalHost = () => /^(127\.0\.0\.1|localhost)$/.test(String(globalThis.location?.hostname || ''));
  let storeMode = 'pending'; // 'cloud' | 'preview' | 'signedout' | 'none'
  let activeOwner = null;
  const dayRowsCache = new Map();      // day -> row[]
  const dayLoadedTag = new Map();      // day -> owner|mode
  const dayInFlight = new Map();       // day -> Promise<row[]>
  const historyCache = new Map();      // normStudentKey -> { rows, at }
  let allHistoryCache = null;          // { rows, at, tag }
  let allHistoryInFlight = null;

  function readPreviewStore() {
    try {
      const raw = globalThis.localStorage?.getItem(PREVIEW_STORAGE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  }
  function writePreviewStore(rows) {
    try {
      globalThis.localStorage?.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(rows));
    } catch {}
  }

  function normalizeRow(raw) {
    return {
      id: String(raw?.id || uuid()),
      owner_id: raw?.owner_id || activeOwner || null,
      day: String(raw?.day || curDay()),
      student: displayStudent(raw?.student || ''),
      passage_id: Number(raw?.passage_id) || 1,
      mode: raw?.mode === '背诵' ? '背诵' : '朗读',
      status: raw?.status === 'completed' ? 'completed' : 'assigned',
      mispronounced: Array.isArray(raw?.mispronounced) ? raw.mispronounced.map(m => ({
        i: Number(m.i),
        word: String(m.word || ''),
        key: normWordKey(m.key || m.word),
        us: String(m.us || ''),
        uk: String(m.uk || ''),
      })).filter(m => Number.isFinite(m.i) && m.word) : [],
      annotations: Array.isArray(raw?.annotations) ? raw.annotations.map(a => ({
        id: String(a.id || uuid()),
        startW: Number(a.startW),
        endW: Number(a.endW),
        excerpt: String(a.excerpt || ''),
        comment: String(a.comment || ''),
      })).filter(a => Number.isFinite(a.startW) && Number.isFinite(a.endW) && a.comment.trim()) : [],
      overall_comment: String(raw?.overall_comment || ''),
      added_to_vocab: Array.isArray(raw?.added_to_vocab)
        ? [...new Set(raw.added_to_vocab.map(normWordKey).filter(Boolean))]
        : [],
      checked_at: raw?.checked_at || null,
      created_at: raw?.created_at || new Date().toISOString(),
      updated_at: raw?.updated_at || new Date().toISOString(),
    };
  }

  async function ensureMode(force = false) {
    if (!force && (storeMode === 'cloud' || storeMode === 'preview')) return storeMode;
    const c = sbClient();
    if (c) {
      try {
        const { data } = await c.auth.getSession();
        if (data?.session?.user?.id) {
          const nextOwner = data.session.user.id;
          if (activeOwner && activeOwner !== nextOwner) clearCaches();
          activeOwner = nextOwner;
          storeMode = 'cloud';
          return storeMode;
        }
      } catch {}
    }
    if (isLocalHost() || globalThis.__wayonMorningReadingPreview) {
      activeOwner = 'preview';
      storeMode = 'preview';
      return storeMode;
    }
    activeOwner = null;
    storeMode = c ? 'signedout' : 'none';
    return storeMode;
  }

  function clearCaches() {
    dayRowsCache.clear();
    dayLoadedTag.clear();
    dayInFlight.clear();
    historyCache.clear();
    allHistoryCache = null;
    allHistoryInFlight = null;
  }

  async function ensureDayLoaded(day, force = false) {
    const d = String(day || curDay());
    const m = await ensureMode();
    if (m !== 'cloud' && m !== 'preview') return [];
    const tag = (activeOwner || 'preview') + '|' + m;
    if (!force && dayLoadedTag.get(d) === tag && dayRowsCache.has(d)) {
      return dayRowsCache.get(d);
    }
    if (!force && dayInFlight.has(d)) return dayInFlight.get(d);
    const p = (async () => {
      let rows = [];
      if (m === 'preview') {
        rows = readPreviewStore().filter(r => r && r.day === d).map(normalizeRow);
      } else {
        const { data, error } = await sbClient()
          .from('wayon_morning_readings')
          .select('*')
          .eq('day', d)
          .order('created_at', { ascending: true });
        if (error) throw error;
        rows = (Array.isArray(data) ? data : []).map(normalizeRow);
      }
      dayRowsCache.set(d, rows);
      dayLoadedTag.set(d, tag);
      return rows;
    })();
    dayInFlight.set(d, p);
    p.finally(() => { if (dayInFlight.get(d) === p) dayInFlight.delete(d); });
    return p;
  }

  function rowsForDay(day) {
    return dayRowsCache.get(String(day || curDay())) || [];
  }

  function rowsForDayStudent(day, student) {
    return rowsForDay(day)
      .filter(r => sameStudent(r.student, student))
      .sort((a, b) => (a.created_at || '').localeCompare(b.created_at || '') || a.passage_id - b.passage_id);
  }

  async function getStudentDayRows(day, student) {
    const d = String(day || curDay());
    await ensureDayLoaded(d).catch(() => []);
    return rowsForDayStudent(d, student);
  }

  function activeStudentsForDay(day) {
    const seen = new Set();
    const out = [];
    for (const r of rowsForDay(day)) {
      const name = displayStudent(r.student);
      const k = normStudentKey(name);
      if (k && !seen.has(k)) { seen.add(k); out.push(name); }
    }
    return out;
  }

  // Returns Set of normalized student display names who have >= 1 assigned (uncompleted) morning reading on `day`.
  // Students with NO morning reading assigned today are NEVER in this set (0 impact).
  function pendingStudentsForDay(day) {
    const out = [];
    const seen = new Set();
    for (const r of rowsForDay(day)) {
      if (r.status !== 'assigned') continue;
      const name = displayStudent(r.student);
      const k = normStudentKey(name);
      if (k && !seen.has(k)) { seen.add(k); out.push(name); }
    }
    return out;
  }

  function hasPendingForStudent(day, student) {
    return rowsForDayStudent(day, student).some(r => r.status === 'assigned');
  }

  function allCompletedForStudent(day, student) {
    const rows = rowsForDayStudent(day, student);
    return rows.length > 0 && rows.every(r => r.status === 'completed');
  }

  function tabLabel(day, student) {
    const rows = rowsForDayStudent(day, student);
    if (!rows.length) return '晨读';
    const pending = rows.filter(r => r.status !== 'completed');
    if (!pending.length) return '晨读 ✓';
    if (pending.length === 1) return '晨读 P' + pending[0].passage_id;
    return '晨读 ' + pending.length;
  }

  function tabState(day, student) {
    const rows = rowsForDayStudent(day, student);
    if (!rows.length) return 'empty';
    return rows.every(r => r.status === 'completed') ? 'done' : 'pending';
  }

  async function loadStudentHistory(student, force = false) {
    const clean = displayStudent(student);
    const k = normStudentKey(clean);
    const cached = historyCache.get(k);
    if (!force && cached && Date.now() - cached.at < 30000) return cached.rows;
    const m = await ensureMode();
    if (m !== 'cloud' && m !== 'preview') return [];
    let rows = [];
    if (m === 'preview') {
      rows = readPreviewStore()
        .filter(r => r && sameStudent(r.student, clean))
        .map(normalizeRow)
        .sort((a, b) => b.day.localeCompare(a.day) || b.passage_id - a.passage_id);
    } else {
      const { data, error } = await sbClient()
        .from('wayon_morning_readings')
        .select('*')
        .eq('student', clean)
        .order('day', { ascending: false })
        .order('passage_id', { ascending: false })
        .limit(200);
      if (error) throw error;
      rows = (Array.isArray(data) ? data : []).map(normalizeRow);
    }
    historyCache.set(k, { rows, at: Date.now() });
    return rows;
  }

  async function loadAllHistory(force = false) {
    const m = await ensureMode();
    if (m !== 'cloud' && m !== 'preview') return [];
    const tag = (activeOwner || 'preview') + '|' + m;
    if (!force && allHistoryCache && allHistoryCache.tag === tag && Date.now() - allHistoryCache.at < 30000) {
      return allHistoryCache.rows;
    }
    if (!force && allHistoryInFlight) return allHistoryInFlight;
    const p = (async () => {
      let rows = [];
      if (m === 'preview') {
        rows = readPreviewStore()
          .filter(Boolean)
          .map(normalizeRow)
          .sort((a, b) => b.day.localeCompare(a.day) || (b.created_at || '').localeCompare(a.created_at || '') || b.passage_id - a.passage_id);
      } else {
        const { data, error } = await sbClient()
          .from('wayon_morning_readings')
          .select('*')
          .order('day', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(2000);
        if (error) throw error;
        rows = (Array.isArray(data) ? data : []).map(normalizeRow);
      }
      allHistoryCache = { rows, at: Date.now(), tag };
      return rows;
    })();
    allHistoryInFlight = p;
    p.finally(() => { if (allHistoryInFlight === p) allHistoryInFlight = null; });
    return p;
  }

  function summarizePassageHistory(rows) {
    const byPassage = new Map();
    const studentMap = new Map();
    let totalCompletedCount = 0;
    for (const r of (Array.isArray(rows) ? rows : [])) {
      const pid = Number(r.passage_id);
      if (!Number.isFinite(pid)) continue;
      let entry = byPassage.get(pid);
      if (!entry) {
        entry = { completedCount: 0, assignedCount: 0, totalCount: 0, rows: [] };
        byPassage.set(pid, entry);
      }
      entry.totalCount += 1;
      if (r.status === 'completed') {
        entry.completedCount += 1;
        totalCompletedCount += 1;
      } else {
        entry.assignedCount += 1;
      }
      entry.rows.push(r);
      const stu = displayStudent(r.student);
      const k = normStudentKey(stu);
      if (k && !studentMap.has(k)) studentMap.set(k, stu);
    }
    let checkedPassagesCount = 0;
    for (const entry of byPassage.values()) {
      if (entry.completedCount > 0) checkedPassagesCount += 1;
    }
    return {
      byPassage,
      checkedPassagesCount,
      totalCompletedCount,
      historicalStudents: [...studentMap.values()],
    };
  }

  function filterLibraryPassages(passages, query) {
    const list = Array.isArray(passages) ? passages : [];
    const raw = String(query || '').trim().toLowerCase();
    if (!raw) return list.slice();
    const numMatch = raw.match(/^(?:passage\s*|p\s*)?0*(\d{1,3})$/i);
    const exactNum = numMatch ? Number(numMatch[1]) : null;
    const exact = [];
    const rest = [];
    for (const p of list) {
      if (!p) continue;
      const pid = Number(p.id);
      if (exactNum !== null && pid === exactNum) {
        exact.push(p);
        continue;
      }
      const hay = `${pid} p${pid} ${p.code || ''} passage ${pid} ${p.title || ''} ${p.titleZh || ''} ${p.source || ''}`.toLowerCase();
      if (hay.includes(raw) || (exactNum !== null && String(pid).includes(String(exactNum)))) {
        rest.push(p);
      }
    }
    return exact.concat(rest);
  }

  function computeNextRecommendation(historyRows, todayRows, total = TOTAL_PASSAGES) {
    const hist = Array.isArray(historyRows) ? historyRows : [];
    const todaySet = new Set((Array.isArray(todayRows) ? todayRows : []).map(r => Number(r.passage_id)));
    const historyByPassage = new Map();
    for (const r of hist) {
      const pid = Number(r.passage_id);
      if (!Number.isFinite(pid)) continue;
      const cur = historyByPassage.get(pid);
      if (!cur || r.day > cur.lastDay || (r.day === cur.lastDay && r.status === 'completed')) {
        historyByPassage.set(pid, { lastDay: r.day, status: r.status, mode: r.mode, row: r });
      }
    }
    const sortedCompleted = hist
      .filter(r => r.status === 'completed')
      .sort((a, b) => b.day.localeCompare(a.day) || b.passage_id - a.passage_id);
    const sortedAll = hist
      .slice()
      .sort((a, b) => b.day.localeCompare(a.day) || b.passage_id - a.passage_id);
    const lastRow = sortedCompleted[0] || sortedAll[0] || null;
    const defaultMode = lastRow?.mode === '背诵' ? '背诵' : '朗读';
    let candidate = lastRow ? ((Number(lastRow.passage_id) % total) + 1) : 1;
    let guard = 0;
    while (todaySet.has(candidate) && guard < total) {
      candidate = (candidate % total) + 1;
      guard++;
    }
    return { recommendedId: candidate, lastRow, defaultMode, historyByPassage };
  }

  function upsertCacheRow(row) {
    const norm = normalizeRow(row);
    const list = (dayRowsCache.get(norm.day) || []).slice();
    const idx = list.findIndex(r => r.id === norm.id || (sameStudent(r.student, norm.student) && r.passage_id === norm.passage_id));
    if (idx >= 0) list[idx] = norm; else list.push(norm);
    dayRowsCache.set(norm.day, list);
    historyCache.delete(normStudentKey(norm.student));
    allHistoryCache = null;
    return norm;
  }

  function removeCacheRow(row) {
    const list = (dayRowsCache.get(row.day) || []).filter(r => r.id !== row.id);
    dayRowsCache.set(row.day, list);
    historyCache.delete(normStudentKey(row.student));
    allHistoryCache = null;
  }

  function unfoldStudentCard(day, student) {
    try {
      const folds = JSON.parse(globalThis.localStorage?.getItem('wayon-vq-folds') || '{}') || {};
      const target = displayStudent(student);
      let changed = false;
      for (const k of Object.keys(folds)) {
        if (!k.startsWith(day + '|')) continue;
        if (sameStudent(k.slice(day.length + 1), target)) { delete folds[k]; changed = true; }
      }
      if (changed) {
        globalThis.localStorage?.setItem('wayon-vq-folds', JSON.stringify(folds));
        globalThis.wayonVocab?.syncQuizFolds?.();
      }
    } catch {}
  }

  function notifyChanged(day) {
    updateAllTabLabels(day);
    try { globalThis.wayonVocab?.syncExtraQuizCards?.(); } catch {}
    try { globalThis.wayonVocabSync?.(); } catch {}
    try {
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        window.dispatchEvent(new CustomEvent('wayon-morning-reading-changed', { detail: { day } }));
        window.dispatchEvent(new CustomEvent('wayon-checks-applied', { detail: { day } }));
      }
    } catch {}
  }

  async function assignPassages(day, student, passageIds, mode = '朗读') {
    const m = await ensureMode();
    if (m !== 'cloud' && m !== 'preview') throw new Error('请先登录云端后再派发晨读');
    const cleanStudent = displayStudent(student);
    const cleanMode = mode === '背诵' ? '背诵' : '朗读';
    const existing = rowsForDayStudent(day, cleanStudent);
    const existingIds = new Set(existing.map(r => Number(r.passage_id)));
    const ids = [...new Set((passageIds || []).map(Number).filter(id => id >= 1 && id <= TOTAL_PASSAGES && !existingIds.has(id)))];
    if (!ids.length) return [];
    const nowIso = new Date().toISOString();
    const toInsert = ids.map(pid => ({
      id: uuid(),
      day,
      student: cleanStudent,
      passage_id: pid,
      mode: cleanMode,
      status: 'assigned',
      mispronounced: [],
      annotations: [],
      overall_comment: '',
      added_to_vocab: [],
      checked_at: null,
      created_at: nowIso,
      updated_at: nowIso,
    }));
    let saved = [];
    if (m === 'preview') {
      const all = readPreviewStore();
      for (const r of toInsert) {
        if (!all.some(x => x.day === r.day && sameStudent(x.student, r.student) && Number(x.passage_id) === r.passage_id)) {
          all.push(r);
          saved.push(upsertCacheRow(r));
        }
      }
      writePreviewStore(all);
    } else {
      const payload = toInsert.map(({ created_at, updated_at, ...rest }) => rest);
      const { data, error } = await sbClient()
        .from('wayon_morning_readings')
        .upsert(payload, { onConflict: 'owner_id,day,student,passage_id', ignoreDuplicates: true })
        .select('*');
      if (error) throw error;
      if (Array.isArray(data) && data.length === ids.length) {
        saved = data.map(upsertCacheRow);
      } else {
        if (Array.isArray(data)) data.map(upsertCacheRow);
        await ensureDayLoaded(day, true);
        const wanted = new Set(ids);
        saved = rowsForDayStudent(day, cleanStudent).filter(r => wanted.has(Number(r.passage_id)));
      }
    }
    unfoldStudentCard(day, cleanStudent);
    notifyChanged(day);
    return saved;
  }

  async function updateRow(row, patch) {
    const m = await ensureMode();
    if (m !== 'cloud' && m !== 'preview') throw new Error('请先登录云端');
    const nowIso = new Date().toISOString();
    const next = normalizeRow({ ...row, ...patch, updated_at: nowIso });
    if (m === 'preview') {
      const all = readPreviewStore();
      const i = all.findIndex(x => x.id === row.id);
      if (i >= 0) all[i] = next; else all.push(next);
      writePreviewStore(all);
      upsertCacheRow(next);
    } else {
      const dbPatch = {};
      for (const k of ['mode', 'status', 'mispronounced', 'annotations', 'overall_comment', 'added_to_vocab', 'checked_at']) {
        if (Object.hasOwn(patch, k)) dbPatch[k] = next[k];
      }
      const { data, error } = await sbClient()
        .from('wayon_morning_readings')
        .update(dbPatch)
        .eq('id', row.id)
        .select('*')
        .single();
      if (error) throw error;
      upsertCacheRow(data || next);
    }
    notifyChanged(next.day);
    return rowsForDay(next.day).find(r => r.id === next.id) || next;
  }

  async function deleteRow(row) {
    const m = await ensureMode();
    if (m !== 'cloud' && m !== 'preview') throw new Error('请先登录云端');
    if (m === 'preview') {
      writePreviewStore(readPreviewStore().filter(x => x.id !== row.id));
    } else {
      const { error } = await sbClient().from('wayon_morning_readings').delete().eq('id', row.id);
      if (error) throw error;
    }
    removeCacheRow(row);
    notifyChanged(row.day);
  }

  // ---------- Pure Helpers for Word-Index Annotations & Mispronounced Deduplication ----------
  function dedupeMispronounced(list, passage) {
    const seen = new Set();
    const out = [];
    for (const item of (Array.isArray(list) ? list : [])) {
      const key = normWordKey(item?.key || item?.word);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const looked = (!item.us && !item.uk) ? lookupDict(item, passage) : null;
      out.push({
        i: Number(item.i),
        word: String(item.word || ''),
        key,
        us: String(item.us || looked?.us || ''),
        uk: String(item.uk || looked?.uk || ''),
      });
    }
    return out;
  }

  function buildExcerptForSpan(passage, startW, endW) {
    const words = Array.isArray(passage?.words) ? passage.words : [];
    const a = words.find(w => w.i === startW);
    const b = words.find(w => w.i === endW);
    if (!a || !b) return '';
    if (a.p === b.p && typeof passage.paragraphs?.[a.p] === 'string') {
      return passage.paragraphs[a.p].slice(a.start, b.end).trim();
    }
    return words.filter(w => w.i >= startW && w.i <= endW).map(w => w.text).join(' ').trim();
  }

  function normalizeAnnotations(anns, passage) {
    const list = (Array.isArray(anns) ? anns : [])
      .map(a => {
        const s = Math.min(Number(a.startW), Number(a.endW));
        const e = Math.max(Number(a.startW), Number(a.endW));
        return {
          id: String(a.id || uuid()),
          startW: s,
          endW: e,
          excerpt: String(a.excerpt || buildExcerptForSpan(passage, s, e) || '').trim(),
          comment: String(a.comment || '').trim(),
        };
      })
      .filter(a => Number.isFinite(a.startW) && Number.isFinite(a.endW) && a.comment);
    list.sort((x, y) => x.startW - y.startW || x.endW - y.endW || x.id.localeCompare(y.id));
    return list;
  }

  // ---------- Native <dialog> Helper (follows Modern Web Guidance) ----------
  const supportsClosedBy = typeof HTMLDialogElement !== 'undefined' && ('closedBy' in HTMLDialogElement.prototype);
  function createModalDialog(cls, titleText, { closedBy = 'any', onRequestClose } = {}) {
    const dlg = make('dialog', ('mr-dialog ' + (cls || '')).trim());
    const titleId = 'mr-dlg-title-' + uuid().slice(0, 8);
    dlg.setAttribute('aria-labelledby', titleId);
    dlg.setAttribute('closedby', closedBy);

    const shell = make('div', 'mr-dlg-shell');
    const head = make('div', 'mr-dlg-head');
    const h = make('h1', 'mr-dlg-title', titleText);
    h.id = titleId;
    const headRight = make('div', 'mr-dlg-head-right');
    const body = make('div', 'mr-dlg-body');
    const foot = make('div', 'mr-dlg-foot');

    const closeModal = () => {
      stopSpeech();
      if (typeof dlg.close === 'function' && dlg.open) {
        try { dlg.close(); } catch {}
      }
      dlg.remove();
    };
    const requestClose = () => {
      if (onRequestClose && onRequestClose() === false) return false;
      closeModal();
      return true;
    };

    const closeBtn = makeIconBtn('mr-dlg-close', SVG.close, () => requestClose(), '关闭', '关闭');
    headRight.append(closeBtn);
    head.append(h, headRight);
    shell.append(head, body, foot);
    dlg.append(shell);

    dlg.addEventListener('cancel', e => {
      if (onRequestClose && onRequestClose() === false) {
        e.preventDefault();
        return;
      }
      stopSpeech();
    });
    dlg.addEventListener('close', () => {
      stopSpeech();
      if (dlg.isConnected) dlg.remove();
    });

    // Fallback light-dismiss for browsers without <dialog closedby="any"> (e.g., Safari)
    if (closedBy === 'any' && !supportsClosedBy) {
      let pressedOutside = false;
      const isOutside = e => {
        const r = dlg.getBoundingClientRect?.();
        if (!r || (!r.width && !r.height)) return e.target === dlg;
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      dlg.addEventListener('pointerdown', e => { pressedOutside = isOutside(e); });
      dlg.addEventListener('pointerup', e => { if (pressedOutside && isOutside(e)) requestClose(); });
    }

    document.body.append(dlg);
    if (typeof dlg.showModal === 'function') {
      try { dlg.showModal(); } catch { dlg.setAttribute('open', ''); }
    } else {
      dlg.setAttribute('open', '');
    }

    return { dlg, shell, head, h, headRight, body, foot, close: closeModal, requestClose };
  }

  // ---------- Passage Paragraph Rendering (Exact char slices, ZERO DOM nesting conflicts!) ----------
  function renderPassageParagraphs(container, passage, { badIndices, annotations, anchorW = null, interactive = false, onWordClick, onBadgeClick } = {}) {
    container.textContent = '';
    const badSet = badIndices instanceof Set ? badIndices : new Set(badIndices || []);
    const anns = normalizeAnnotations(annotations, passage);
    const badgesAfterWord = new Map(); // wordIndex -> Array<{ num, ann }>
    anns.forEach((ann, idx) => {
      const list = badgesAfterWord.get(ann.endW) || [];
      list.push({ num: idx + 1, ann });
      badgesAfterWord.set(ann.endW, list);
    });
    const isInAnnotation = wi => anns.some(a => wi >= a.startW && wi <= a.endW);

    const paragraphs = Array.isArray(passage?.paragraphs) ? passage.paragraphs : [];
    const wordsByPara = new Map();
    for (const w of (Array.isArray(passage?.words) ? passage.words : [])) {
      const list = wordsByPara.get(w.p) || [];
      list.push(w);
      wordsByPara.set(w.p, list);
    }

    paragraphs.forEach((paraText, pIdx) => {
      const pEl = make('p', 'mr-para');
      pEl.dataset.p = String(pIdx);
      const pWords = (wordsByPara.get(pIdx) || []).slice().sort((a, b) => a.start - b.start);
      let cursor = 0;
      for (const w of pWords) {
        if (w.start > cursor) {
          pEl.append(document.createTextNode(paraText.slice(cursor, w.start)));
        }
        const span = make('span', 'mr-w', paraText.slice(w.start, w.end) || w.text);
        span.dataset.w = String(w.i);
        span.dataset.p = String(pIdx);
        span.dataset.key = w.key || normWordKey(w.text);
        if (badSet.has(w.i)) span.classList.add('mr-word-bad');
        if (isInAnnotation(w.i)) span.classList.add('mr-word-note');
        if (anchorW !== null && anchorW === w.i) span.classList.add('mr-word-anchor');
        if (interactive) {
          span.setAttribute('data-interactive', '1');
          if (onWordClick) span.onclick = e => onWordClick(w, span, e);
        }
        pEl.append(span);

        const afterBadges = badgesAfterWord.get(w.i);
        if (afterBadges?.length) {
          for (const { num, ann } of afterBadges) {
            if (interactive) {
              const badge = make('button', 'mr-ann-badge', circledNum(num));
              badge.type = 'button';
              badge.dataset.annId = ann.id;
              badge.setAttribute('aria-label', `编辑批注 ${num}`);
              badge.dataset.tip = `编辑批注 ${circledNum(num)}`;
              badge.onclick = e => { e?.stopPropagation?.(); onBadgeClick?.(ann, badge, e); };
              pEl.append(badge);
            } else {
              // Inside report card preview: ZERO buttons (non-interactive clean badge for screenshots!)
              const badge = make('span', 'mr-ann-badge-static', circledNum(num));
              pEl.append(badge);
            }
          }
        }
        cursor = w.end;
      }
      if (cursor < paraText.length) {
        pEl.append(document.createTextNode(paraText.slice(cursor)));
      }
      container.append(pEl);
    });
  }

  // ---------- 3x HD Canvas 2D Report Card Renderer (matches ledger.js #2855a3 style) ----------
  function canvasRoundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function measureTextWidth(ctx, str, fallbackPx = 8) {
    if (!str) return 0;
    const m = ctx?.measureText?.(str);
    if (m && Number.isFinite(m.width) && m.width > 0) return m.width;
    let w = 0;
    for (const ch of str) w += /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/.test(ch) ? fallbackPx * 1.45 : fallbackPx * 0.62;
    return w;
  }

  function wrapPlainText(ctx, text, maxW, font, fallbackPx = 12) {
    ctx.font = font;
    const lines = [];
    const paras = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    for (const para of paras) {
      if (!para.trim()) { lines.push(''); continue; }
      let cur = '';
      // Tokenize into words/CJK chars so Latin words don't split mid-word when avoidable
      const tokens = para.match(/[A-Za-z0-9'’\-\/.,:;!?]+|\s+|./gu) || [];
      for (const tok of tokens) {
        if (!cur && /^\s+$/.test(tok)) continue;
        const next = cur + tok;
        if (measureTextWidth(ctx, next, fallbackPx) <= maxW || !cur) {
          cur = next;
        } else {
          lines.push(cur.trimEnd());
          cur = tok.trimStart();
        }
      }
      if (cur.trimEnd()) lines.push(cur.trimEnd());
    }
    return lines.length ? lines : [''];
  }

  function tokenizePassageForCanvas(passage, badIndices, annotations) {
    const badSet = badIndices instanceof Set ? badIndices : new Set(badIndices || []);
    const anns = normalizeAnnotations(annotations, passage);
    const badgesAfterWord = new Map();
    anns.forEach((ann, idx) => {
      const arr = badgesAfterWord.get(ann.endW) || [];
      arr.push(circledNum(idx + 1));
      badgesAfterWord.set(ann.endW, arr);
    });
    const inAnn = wi => anns.some(a => wi >= a.startW && wi <= a.endW);
    const wordsByPara = new Map();
    for (const w of (Array.isArray(passage?.words) ? passage.words : [])) {
      const list = wordsByPara.get(w.p) || [];
      list.push(w);
      wordsByPara.set(w.p, list);
    }
    const paragraphs = Array.isArray(passage?.paragraphs) ? passage.paragraphs : [];
    return paragraphs.map((paraText, pIdx) => {
      const pWords = (wordsByPara.get(pIdx) || []).slice().sort((a, b) => a.start - b.start);
      const segs = [];
      let cursor = 0;
      for (const w of pWords) {
        if (w.start > cursor) {
          const gap = paraText.slice(cursor, w.start);
          const parts = gap.match(/\s+|\S+/g) || [gap];
          for (const part of parts) segs.push({ kind: /^\s+$/.test(part) ? 'space' : 'punct', text: part, bad: false, note: false });
        }
        const wordTxt = paraText.slice(w.start, w.end) || w.text;
        segs.push({ kind: 'word', text: wordTxt, bad: badSet.has(w.i), note: inAnn(w.i) });
        const bList = badgesAfterWord.get(w.i);
        if (bList?.length) {
          for (const bTxt of bList) segs.push({ kind: 'badge', text: bTxt, bad: false, note: false });
        }
        cursor = w.end;
      }
      if (cursor < paraText.length) {
        const tail = paraText.slice(cursor);
        const parts = tail.match(/\s+|\S+/g) || [tail];
        for (const part of parts) segs.push({ kind: /^\s+$/.test(part) ? 'space' : 'punct', text: part, bad: false, note: false });
      }
      return segs;
    });
  }

  function layoutRichParagraphLines(ctx, segs, maxW, fontRegular, fontBold, fontBadge, fontSize = 16) {
    const lines = [];
    let curLine = [];
    let curX = 0;
    // Group adjacent non-space segments (e.g., word + punctuation + badge) into indivisible clusters
    const clusters = [];
    for (const seg of segs) {
      if (seg.kind === 'space') {
        clusters.push([seg]);
      } else {
        const prev = clusters[clusters.length - 1];
        if (prev && prev[0].kind !== 'space' && (seg.kind === 'punct' || seg.kind === 'badge' || prev[prev.length - 1].kind === 'punct')) {
          prev.push(seg);
        } else {
          clusters.push([seg]);
        }
      }
    }
    const segWidth = s => {
      if (s.kind === 'badge') {
        ctx.font = fontBadge;
        return measureTextWidth(ctx, s.text, 11) + 4;
      }
      ctx.font = s.bad ? fontBold : fontRegular;
      return measureTextWidth(ctx, s.text, fontSize) + (s.bad ? 8 : 0);
    };
    for (const cluster of clusters) {
      if (cluster.length === 1 && cluster[0].kind === 'space') {
        if (!curLine.length) continue;
        const w = segWidth(cluster[0]);
        if (curX + w <= maxW) {
          curLine.push({ ...cluster[0], x: curX, w });
          curX += w;
        }
        continue;
      }
      const cWidths = cluster.map(segWidth);
      const cTotal = cWidths.reduce((a, b) => a + b, 0);
      if (curLine.length && curX + cTotal > maxW) {
        // Trim trailing space
        while (curLine.length && curLine[curLine.length - 1].kind === 'space') curLine.pop();
        lines.push(curLine);
        curLine = [];
        curX = 0;
      }
      cluster.forEach((s, idx) => {
        const w = cWidths[idx];
        curLine.push({ ...s, x: curX, w });
        curX += w;
      });
    }
    while (curLine.length && curLine[curLine.length - 1].kind === 'space') curLine.pop();
    if (curLine.length) lines.push(curLine);
    return lines;
  }

  function renderMorningReadingCardCanvas(canvas, spec) {
    const SCALE = 3;
    const W = 720;
    const PAD = 24;
    const CARD_W = W - PAD * 2; // 672
    const INNER_PAD = 28;
    const CONTENT_W = CARD_W - INNER_PAD * 2; // 616
    const PASSAGE_PAD_X = 18;
    const PASSAGE_PAD_Y = 16;
    const PASSAGE_TEXT_W = CONTENT_W - PASSAGE_PAD_X * 2; // 580 (~13-15 words/line, matching live check modal!)
    const RADIUS = 18;
    const FONT = '"PingFang SC", "Noto Sans CJK SC", "Source Han Sans SC", -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
    const FONT_EN = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", "PingFang SC", sans-serif';

    const student = displayStudent(spec?.student || '') || '学员';
    const passage = spec?.passage || { id: spec?.passageId || 1, title: '', titleZh: '', source: '', paragraphs: [], words: [] };
    const mode = spec?.mode === '背诵' ? '背诵' : '朗读';
    const badList = Array.isArray(spec?.mispronounced) ? spec.mispronounced : [];
    const badIndices = new Set(badList.map(m => Number(m.i)).filter(Number.isFinite));
    const uniqueBad = dedupeMispronounced(badList, passage);
    const anns = normalizeAnnotations(spec?.annotations, passage);
    const overall = String(spec?.overall_comment || '').trim();

    const ctx = canvas?.getContext?.('2d') || null;
    const measureCtx = ctx || {
      font: '',
      measureText(str) {
        let w = 0;
        for (const ch of String(str || '')) w += /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/.test(ch) ? 14 : 8.2;
        return { width: w };
      }
    };

    const HEAD_H = 100;
    const titleEnLines = wrapPlainText(measureCtx, passage.title || `Passage ${passage.id}`, CONTENT_W, `700 17px ${FONT_EN}`, 17);
    const titleZhStr = [passage.titleZh, passage.source].filter(Boolean).join(' · ');
    const titleZhLines = titleZhStr ? wrapPlainText(measureCtx, titleZhStr, CONTENT_W, `400 12.5px ${FONT}`, 12.5) : [];

    const paraSegs = tokenizePassageForCanvas(passage, badIndices, anns);
    const paraLinesList = paraSegs.map(segs => layoutRichParagraphLines(
      measureCtx, segs, PASSAGE_TEXT_W, `400 16px ${FONT_EN}`, `600 16px ${FONT_EN}`, `700 11px ${FONT}`, 16
    ));
    const PARA_LINE_H = 30;
    const PARA_GAP = 12;

    // Pass 1: exact vertical height measurement
    let bodyY = 20; // top padding below header
    bodyY += titleEnLines.length * 24;
    if (titleZhLines.length) bodyY += 4 + titleZhLines.length * 18;
    bodyY += 16; // divider + gap

    // English passage box (spacious wide measure matching live check modal)
    const totalParaLines = paraLinesList.reduce((acc, ls) => acc + ls.length, 0);
    const passageBoxH = PASSAGE_PAD_Y * 2 + totalParaLines * PARA_LINE_H + Math.max(0, paraLinesList.length - 1) * PARA_GAP;
    bodyY += passageBoxH + 18;

    // Section: 需纠正读音 (compact 2-column grid on wide 616px canvas; 1 full column if only 1 item)
    let pronSectionH = 0;
    const PRON_COLS = uniqueBad.length === 1 ? 1 : 2;
    const PRON_GAP = 8;
    const PRON_COL_W = PRON_COLS === 1 ? CONTENT_W : (CONTENT_W - PRON_GAP) / 2;
    const pronLayouts = uniqueBad.map(item => {
      const ipa = formatIpaLine(item);
      const ipaLines = ipa ? wrapPlainText(measureCtx, ipa, PRON_COL_W - 22, `400 12px ${FONT_EN}`, 12) : [];
      const rowH = 19 + (ipaLines.length ? 3 + ipaLines.length * 17 : 0) + 14;
      return { item, ipa, ipaLines, rowH };
    });
    const pronRowPairs = [];
    if (pronLayouts.length) {
      pronSectionH = 28; // section title
      for (let i = 0; i < pronLayouts.length; i += PRON_COLS) {
        const pair = pronLayouts.slice(i, i + PRON_COLS);
        const h = Math.max(...pair.map(p => p.rowH));
        pronRowPairs.push({ items: pair, height: h });
        pronSectionH += h + PRON_GAP;
      }
      bodyY += pronSectionH + 10;
    }

    // Section: 片段批注
    let annSectionH = 0;
    const annLayouts = anns.map((ann, idx) => {
      const exLines = wrapPlainText(measureCtx, `“${ann.excerpt}”`, CONTENT_W - 42, `500 12.5px ${FONT_EN}`, 12.5);
      const cmtLines = wrapPlainText(measureCtx, ann.comment, CONTENT_W - 42, `400 13px ${FONT}`, 13);
      const boxH = 10 + exLines.length * 18 + 5 + cmtLines.length * 19 + 10;
      return { num: idx + 1, ann, exLines, cmtLines, boxH };
    });
    if (annLayouts.length) {
      annSectionH = 28;
      for (const al of annLayouts) annSectionH += al.boxH + 8;
      bodyY += annSectionH + 10;
    }

    // Section: 整篇总评
    let overallLines = [];
    let overallBoxH = 0;
    if (overall) {
      overallLines = wrapPlainText(measureCtx, overall, CONTENT_W - 28, `400 13.5px ${FONT}`, 13.5);
      overallBoxH = 22 + overallLines.length * 21;
      bodyY += 28 + overallBoxH + 14;
    }

    const FOOT_H = 38;
    const cardH = HEAD_H + bodyY + FOOT_H;
    const H = cardH + PAD * 2;

    if (canvas) {
      canvas.width = W * SCALE;
      canvas.height = H * SCALE;
    }
    if (!ctx) return { width: W * SCALE, height: H * SCALE, cardHeight: cardH };

    // Pass 2: paint 3x HD card
    ctx.save();
    ctx.scale(SCALE, SCALE);

    ctx.fillStyle = '#f4f5f7';
    ctx.fillRect(0, 0, W, H);

    // Card drop shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.08)';
    ctx.shadowBlur = 18 * SCALE;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 4 * SCALE;
    canvasRoundRectPath(ctx, PAD, PAD, CARD_W, cardH, RADIUS);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    // Clip to rounded card
    ctx.save();
    canvasRoundRectPath(ctx, PAD, PAD, CARD_W, cardH, RADIUS);
    ctx.clip();

    // Clean Apple monochrome light-gray banner (#f5f5f7) with subtle bottom divider
    ctx.fillStyle = '#f5f5f7';
    ctx.fillRect(PAD, PAD, CARD_W, HEAD_H);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.07)';
    ctx.fillRect(PAD, PAD + HEAD_H - 1, CARD_W, 1);

    // Left student name (pure display name, crisp charcoal)
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#18181b';
    const nameSize = student.length > 6 ? 21 : 24;
    ctx.font = `700 ${nameSize}px ${FONT}`;
    ctx.fillText(student, PAD + INNER_PAD, PAD + 32);

    // Passage + Mode pill (soft neutral gray fill)
    const pillTxt = `晨读 Passage ${passage.id} · ${mode}`;
    ctx.font = `500 12px ${FONT}`;
    const pillW = Math.ceil(measureTextWidth(ctx, pillTxt, 12) + 22);
    const pillX = PAD + INNER_PAD;
    const pillY = PAD + 56;
    const pillH = 26;
    canvasRoundRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.06)';
    ctx.fill();
    ctx.fillStyle = '#3a3a3c';
    ctx.fillText(pillTxt, pillX + 11, pillY + pillH / 2);

    // Main white card body
    let curY = PAD + HEAD_H;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(PAD, curY, CARD_W, cardH - HEAD_H);

    // Passage title
    curY += 20;
    const x0 = PAD + INNER_PAD;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#18181b';
    ctx.font = `700 17px ${FONT_EN}`;
    titleEnLines.forEach(line => {
      ctx.fillText(line, x0, curY);
      curY += 24;
    });
    if (titleZhLines.length) {
      curY += 4;
      ctx.fillStyle = '#6e6e73';
      ctx.font = `400 12.5px ${FONT}`;
      titleZhLines.forEach(line => {
        ctx.fillText(line, x0, curY);
        curY += 18;
      });
    }
    curY += 7;
    ctx.fillStyle = '#eef0f4';
    ctx.fillRect(x0, curY, CONTENT_W, 1);
    curY += 9;

    // English passage box (matching live check modal clean sans-serif & soft surface)
    canvasRoundRectPath(ctx, x0, curY, CONTENT_W, passageBoxH, 14);
    ctx.fillStyle = '#f8f9fb';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const px0 = x0 + PASSAGE_PAD_X;
    let py = curY + PASSAGE_PAD_Y;
    paraLinesList.forEach((lines, pIdx) => {
      lines.forEach(lineSegs => {
        const baseY = py + 19.5;
        for (const seg of lineSegs) {
          const sx = px0 + seg.x;
          if (seg.note) {
            ctx.fillStyle = 'rgba(245, 158, 11, 0.15)';
            ctx.fillRect(sx, py + 2, seg.w, 23);
            ctx.fillStyle = '#d97706';
            ctx.fillRect(sx, py + 24.5, seg.w, 2);
          }
          if (seg.bad) {
            canvasRoundRectPath(ctx, sx, py + 1.5, seg.w, 24, 5);
            ctx.fillStyle = '#fee4e2';
            ctx.fill();
          }
          if (seg.kind === 'badge') {
            ctx.font = `700 11px ${FONT}`;
            ctx.fillStyle = '#b45309';
            ctx.textBaseline = 'alphabetic';
            ctx.fillText(seg.text, sx + 2, baseY - 5);
          } else {
            ctx.font = seg.bad ? `600 16px ${FONT_EN}` : `400 16px ${FONT_EN}`;
            ctx.fillStyle = seg.bad ? '#b42318' : '#1d1d1f';
            ctx.textBaseline = 'alphabetic';
            ctx.fillText(seg.text, sx + (seg.bad ? 4 : 0), baseY);
          }
        }
        py += PARA_LINE_H;
      });
      if (pIdx < paraLinesList.length - 1) py += PARA_GAP;
    });
    curY += passageBoxH + 18;

    const drawSectionHead = (label, dotColor) => {
      ctx.fillStyle = dotColor;
      ctx.beginPath();
      ctx.arc(x0 + 4, curY + 8.5, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181b';
      ctx.font = `700 14px ${FONT}`;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.fillText(label, x0 + 14, curY);
      curY += 28;
    };

    // Section: 需纠正读音 (compact 2-column grid matching DOM .mr-card-pron-list)
    if (pronRowPairs.length) {
      drawSectionHead(`需纠正读音（${pronLayouts.length}）`, '#d93025');
      for (const pair of pronRowPairs) {
        pair.items.forEach((pl, colIdx) => {
          const cx = x0 + colIdx * (PRON_COL_W + PRON_GAP);
          canvasRoundRectPath(ctx, cx, curY, PRON_COL_W, pair.height, 10);
          ctx.fillStyle = '#fff5f4';
          ctx.fill();
          ctx.strokeStyle = '#f9d5d2';
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.textBaseline = 'top';
          ctx.fillStyle = '#b42318';
          ctx.font = `700 14px ${FONT_EN}`;
          ctx.fillText(pl.item.word, cx + 11, curY + 7);
          if (pl.ipaLines.length) {
            ctx.fillStyle = '#6e6e73';
            ctx.font = `400 12px ${FONT_EN}`;
            pl.ipaLines.forEach((il, i) => ctx.fillText(il, cx + 11, curY + 26 + i * 17));
          }
        });
        curY += pair.height + PRON_GAP;
      }
      curY += 10;
    }

    // Section: 片段批注
    if (annLayouts.length) {
      drawSectionHead(`片段批注（${annLayouts.length}）`, '#d97706');
      for (const al of annLayouts) {
        canvasRoundRectPath(ctx, x0, curY, CONTENT_W, al.boxH, 10);
        ctx.fillStyle = '#fffbeb';
        ctx.fill();
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.textBaseline = 'top';
        ctx.fillStyle = '#b45309';
        ctx.font = `700 13.5px ${FONT}`;
        ctx.fillText(circledNum(al.num), x0 + 11, curY + 10);

        let ay = curY + 10;
        ctx.fillStyle = '#78350f';
        ctx.font = `500 12.5px ${FONT_EN}`;
        al.exLines.forEach(line => { ctx.fillText(line, x0 + 30, ay); ay += 18; });
        ay += 5;
        ctx.fillStyle = '#1d1d1f';
        ctx.font = `400 13px ${FONT}`;
        al.cmtLines.forEach(line => { ctx.fillText(line, x0 + 30, ay); ay += 19; });
        curY += al.boxH + 8;
      }
      curY += 10;
    }

    // Section: 整篇总评
    if (overall) {
      drawSectionHead('整篇总评', '#2855a3');
      canvasRoundRectPath(ctx, x0, curY, CONTENT_W, overallBoxH, 10);
      ctx.fillStyle = '#f5f8fc';
      ctx.fill();
      ctx.strokeStyle = '#dbe5f4';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#1d1d1f';
      ctx.font = `400 13.5px ${FONT}`;
      overallLines.forEach((line, i) => ctx.fillText(line, x0 + 14, curY + 11 + i * 21));
      curY += overallBoxH + 14;
    }

    // Subtle footer
    const footY = PAD + cardH - FOOT_H;
    ctx.fillStyle = '#f5f5f7';
    ctx.fillRect(PAD, footY, CARD_W, FOOT_H);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.06)';
    ctx.fillRect(PAD, footY, CARD_W, 1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#86868b';
    ctx.font = `400 11.5px ${FONT}`;
    ctx.fillText('晨读抽查反馈', PAD + CARD_W / 2, footY + FOOT_H / 2);

    ctx.restore();
    ctx.restore();
    return { width: W * SCALE, height: H * SCALE, cardHeight: cardH };
  }

  async function buildMorningReadingCardPngBlob(spec) {
    const canvas = make('canvas');
    renderMorningReadingCardCanvas(canvas, spec);
    const rawBlob = await canvasToPngBlob(canvas);
    if (rawBlob && rawBlob.type === 'image/png' && typeof globalThis.Blob === 'function' && rawBlob instanceof globalThis.Blob) {
      return rawBlob;
    }
    const buf = typeof rawBlob?.arrayBuffer === 'function'
      ? await rawBlob.arrayBuffer()
      : new Uint8Array([137, 80, 78, 71]).buffer;
    if (typeof globalThis.Blob === 'function') {
      return new globalThis.Blob([new Uint8Array(buf)], { type: 'image/png' });
    }
    return { size: buf.byteLength, type: 'image/png', async arrayBuffer() { return buf; } };
  }

  // ---------- Modal 1: Passage Picker (选篇弹窗) ----------
  async function openPassagePicker(day, student, onAssigned) {
    const cleanStudent = displayStudent(student);
    const dlgApi = createModalDialog('mr-picker-dialog', `选择晨读篇目 · ${cleanStudent}`, { closedBy: 'any' });
    dlgApi.body.append(make('div', 'mr-loading', '读取篇目与历史记录…'));

    let data, historyRows;
    try {
      [data, historyRows] = await Promise.all([loadReadingData(), loadStudentHistory(cleanStudent)]);
    } catch (err) {
      dlgApi.body.textContent = '';
      dlgApi.body.append(make('div', 'mr-empty', '读取失败：' + (err?.message || err)));
      dlgApi.foot.append(makeBtn('mr-btn', '关闭', () => dlgApi.close()));
      return dlgApi;
    }
    if (!dlgApi.dlg.isConnected) return dlgApi;
    dlgApi.body.textContent = '';

    const todayRows = rowsForDayStudent(day, cleanStudent);
    const todaySet = new Set(todayRows.map(r => Number(r.passage_id)));
    const passages = Array.isArray(data?.passages) ? data.passages : [];
    const rec = computeNextRecommendation(historyRows, todayRows, passages.length || TOTAL_PASSAGES);
    let chosenMode = rec.defaultMode;
    const selectedIds = new Set();

    // Top「一键推荐下一篇」banner
    const recPassage = passagesById.get(rec.recommendedId) || passages[0];
    if (recPassage) {
      const banner = make('div', 'mr-rec-banner');
      const info = make('div', 'mr-rec-info');
      const eyebrow = rec.lastRow
        ? `上次 P${rec.lastRow.passage_id} (${mdDash(rec.lastRow.day)} · ${rec.lastRow.mode}) → 推荐下一篇`
        : '首次晨读 → 推荐从头开始';
      info.append(
        make('div', 'mr-rec-eyebrow', eyebrow),
        make('div', 'mr-rec-title', `Passage ${recPassage.id} · ${recPassage.title}`),
        recPassage.titleZh ? make('div', 'mr-rec-sub', [recPassage.titleZh, recPassage.source].filter(Boolean).join(' · ')) : make('span')
      );
      const quickBtn = makeBtn('mr-btn pri mr-rec-go', `一键派发 P${recPassage.id}`, async () => {
        quickBtn.disabled = true;
        try {
          await assignPassages(day, cleanStudent, [recPassage.id], chosenMode);
          dlgApi.close();
          toast(`已派发 Passage ${recPassage.id}（${chosenMode}）`);
          onAssigned?.();
        } catch (err) {
          toast('派发失败：' + (err?.message || err), true);
          quickBtn.disabled = false;
        }
      }, { svg: SVG.sparkle });
      if (todaySet.has(recPassage.id)) quickBtn.disabled = true;
      banner.append(info, quickBtn);
      dlgApi.body.append(banner);
    }

    // Controls: Mode toggle + Search
    const controls = make('div', 'mr-picker-controls');
    const modeSeg = make('div', 'mr-seg');
    modeSeg.setAttribute('role', 'group');
    modeSeg.setAttribute('aria-label', '晨读方式');
    const modeBtns = ['朗读', '背诵'].map(mVal => {
      const b = makeBtn('mr-seg-btn' + (chosenMode === mVal ? ' on' : ''), mVal, () => {
        chosenMode = mVal;
        modeBtns.forEach(x => {
          const on = x.dataset.mode === mVal;
          x.classList.toggle('on', on);
          x.setAttribute('aria-pressed', String(on));
        });
      }, { pressed: chosenMode === mVal });
      b.dataset.mode = mVal;
      return b;
    });
    modeSeg.append(...modeBtns);

    const search = make('input', 'mr-search');
    search.type = 'search';
    search.placeholder = '搜篇号 / 英文标题 / 中文标题 / TPO…';
    search.setAttribute('aria-label', '搜索晨读篇目');
    search.setAttribute('autofocus', '');
    controls.append(modeSeg, search);
    dlgApi.body.append(controls);

    const listEl = make('div', 'mr-picker-list');
    dlgApi.body.append(listEl);

    const selCount = make('span', 'mr-foot-meta', '已选 0 篇');
    const confirmBtn = makeIconBtn('mr-foot-icon pri mr-pick-confirm', SVG.check, async () => {
      if (!selectedIds.size) return;
      confirmBtn.disabled = true;
      try {
        const added = await assignPassages(day, cleanStudent, [...selectedIds].sort((a, b) => a - b), chosenMode);
        dlgApi.close();
        toast(`已添加 ${added.length} 篇晨读（${chosenMode}）`);
        onAssigned?.();
      } catch (err) {
        toast('添加失败：' + (err?.message || err), true);
        confirmBtn.disabled = false;
      }
    }, '确认添加', '确认添加');
    confirmBtn.disabled = true;

    const updateSelectionUi = () => {
      selCount.textContent = `已选 ${selectedIds.size} 篇`;
      confirmBtn.disabled = selectedIds.size === 0;
    };

    const paintList = () => {
      listEl.textContent = '';
      const q = search.value.trim().toLowerCase();
      const numMatch = q.match(/^p?\s*(\d{1,3})$/i);
      const filtered = passages.filter(p => {
        if (!q) return true;
        if (numMatch && Number(p.id) === Number(numMatch[1])) return true;
        const hay = `${p.id} p${p.id} ${p.code || ''} ${p.title || ''} ${p.titleZh || ''} ${p.source || ''}`.toLowerCase();
        return hay.includes(q);
      });
      if (!filtered.length) {
        listEl.append(make('div', 'mr-empty', '没有匹配的篇目'));
        return;
      }
      const frag = document.createDocumentFragment ? document.createDocumentFragment() : listEl;
      for (const p of filtered) {
        const pid = Number(p.id);
        const alreadyToday = todaySet.has(pid);
        const hist = rec.historyByPassage.get(pid);
        const row = make('label', 'mr-pick-row' + (alreadyToday ? ' is-today' : '') + (selectedIds.has(pid) ? ' is-sel' : ''));
        row.dataset.pid = String(pid);
        const cb = make('input');
        cb.type = 'checkbox';
        cb.checked = alreadyToday || selectedIds.has(pid);
        cb.disabled = alreadyToday;
        cb.onchange = () => {
          if (cb.checked) selectedIds.add(pid); else selectedIds.delete(pid);
          row.classList.toggle('is-sel', cb.checked);
          updateSelectionUi();
        };
        const numBadge = make('span', 'mr-pick-no', 'P' + pid);
        const main = make('div', 'mr-pick-main');
        main.append(make('div', 'mr-pick-en', p.title || `Passage ${pid}`));
        const subText = [p.titleZh, p.source].filter(Boolean).join(' · ');
        if (subText) main.append(make('div', 'mr-pick-zh', subText));
        const tag = alreadyToday
          ? make('span', 'mr-pill today', '今日已派')
          : hist
            ? make('span', 'mr-pill done', (hist.status === 'completed' ? '已抽 ' : '已派 ') + mdDash(hist.lastDay))
            : null;
        row.append(cb, numBadge, main);
        if (tag) row.append(tag);
        frag.append(row);
      }
      if (frag !== listEl) listEl.append(frag);
    };

    search.oninput = search.onsearch = paintList;
    paintList();
    dlgApi.foot.append(selCount, makeIconBtn('mr-foot-icon mr-pick-cancel', SVG.close, () => dlgApi.close(), '取消', '取消'), confirmBtn);
    search.focus?.();
    return dlgApi;
  }

  // ---------- Modal 2: Word-Style Live Check Modal (核心抽查交互) ----------
  async function openCheckModal(row, { onSaved } = {}) {
    const cleanStudent = displayStudent(row.student);
    let dirty = false;
    const dlgApi = createModalDialog('mr-check-dialog', `${cleanStudent} · 晨读 P${row.passage_id}`, {
      closedBy: 'none',
      onRequestClose: () => {
        if (!dirty) return true;
        return Boolean(globalThis.confirm?.('当前有未保存的发音标记或批注，确定放弃关闭吗？'));
      }
    });
    dlgApi.body.append(make('div', 'mr-loading', '正在加载课文与词典…'));

    let passage;
    try {
      await Promise.all([loadReadingData(), loadReadingDict()]);
      passage = passagesById.get(Number(row.passage_id));
      if (!passage) throw new Error('未找到 Passage ' + row.passage_id);
    } catch (err) {
      dlgApi.body.textContent = '';
      dlgApi.body.append(make('div', 'mr-empty', '加载课文失败：' + (err?.message || err)));
      dlgApi.foot.append(makeBtn('mr-btn', '关闭', () => { dirty = false; dlgApi.close(); }));
      return dlgApi;
    }
    if (!dlgApi.dlg.isConnected) return dlgApi;
    dlgApi.body.textContent = '';

    // State
    let curMode = row.mode === '背诵' ? '背诵' : '朗读';
    const badMap = new Map(); // wordIndex -> { i, word, key, us, uk }
    for (const m of (Array.isArray(row.mispronounced) ? row.mispronounced : [])) {
      if (Number.isFinite(Number(m.i))) {
        const looked = (!m.us && !m.uk) ? lookupDict(m, passage) : null;
        badMap.set(Number(m.i), {
          i: Number(m.i),
          word: String(m.word || ''),
          key: normWordKey(m.key || m.word),
          us: String(m.us || looked?.us || ''),
          uk: String(m.uk || looked?.uk || ''),
        });
      }
    }
    let annotations = normalizeAnnotations(row.annotations, passage);
    let overallComment = String(row.overall_comment || '');
    let touchSpanMode = false;
    let rangeAnchorW = null;
    let activePopover = null;

    // Header extras: mode toggle pill + touch/mobile「选段批注」toggle
    const modeBtn = makeBtn('mr-head-pill', curMode, () => {
      curMode = curMode === '朗读' ? '背诵' : '朗读';
      modeBtn.querySelector('.mr-btn-txt').textContent = curMode;
      dirty = true;
    }, { tip: '点击切换朗读/背诵' });

    const spanToggleBtn = makeBtn('mr-head-pill mr-span-toggle', '选段批注', () => {
      touchSpanMode = !touchSpanMode;
      rangeAnchorW = null;
      spanToggleBtn.classList.toggle('on', touchSpanMode);
      spanToggleBtn.setAttribute('aria-pressed', String(touchSpanMode));
      updateHintBanner();
      repaintPassage();
    }, { svg: SVG.note, pressed: false, tip: '移动端/触屏：依次点起点词和终点词添加批注' });

    dlgApi.headRight.insertBefore(spanToggleBtn, dlgApi.headRight.firstChild);
    dlgApi.headRight.insertBefore(modeBtn, dlgApi.headRight.firstChild);

    // Title + interactive tip bar
    const titleBlock = make('div', 'mr-check-title');
    titleBlock.append(
      make('div', 'mr-check-en', `Passage ${passage.id} · ${passage.title}`),
      make('div', 'mr-check-zh', [passage.titleZh, passage.source].filter(Boolean).join(' · '))
    );
    const hintBar = make('div', 'mr-hint-bar');
    const updateHintBanner = () => {
      if (touchSpanMode) {
        if (rangeAnchorW === null) {
          hintBar.textContent = '选段批注已开启：先点一个起点词，再点终点词添加批注';
        } else {
          const anchorWord = (passage.words || []).find(w => w.i === rangeAnchorW)?.text || '';
          hintBar.textContent = `已选起点「${anchorWord}」，请点终点词添加批注（再点起点词可取消）`;
        }
        hintBar.classList.add('is-active');
      } else {
        hintBar.textContent = '单击单词标红读音 · 拖动划选任意片段添加批注';
        hintBar.classList.remove('is-active');
      }
    };
    updateHintBanner();

    // Passage container
    const passageWrap = make('div', 'mr-passage-wrap');
    const passageBox = make('div', 'mr-passage-box');
    passageBox.setAttribute('lang', 'en');
    passageWrap.append(passageBox);

    // Trays below passage
    const pronTray = make('section', 'mr-tray mr-pron-tray');
    const annTray = make('section', 'mr-tray mr-ann-tray');
    const overallWrap = make('section', 'mr-tray mr-overall-tray');
    const overallLabel = make('label', 'mr-tray-head', '整篇总评（可选）');
    const overallId = 'mr-overall-' + uuid().slice(0, 8);
    overallLabel.setAttribute('for', overallId);
    const overallTa = make('textarea', 'mr-textarea');
    overallTa.id = overallId;
    overallTa.rows = 2;
    overallTa.placeholder = '例如：整体流利度不错，注意重音、连读和停顿节奏…';
    overallTa.value = overallComment;
    overallTa.oninput = () => { overallComment = overallTa.value; dirty = true; };
    overallWrap.append(overallLabel, overallTa);

    dlgApi.body.append(titleBlock, hintBar, passageWrap, pronTray, annTray, overallWrap);

    const statusMeta = make('span', 'mr-foot-meta');
    const closePopover = () => {
      if (activePopover) { activePopover.remove(); activePopover = null; }
    };

    function openAnnotationPopover({ startW, endW, existing = null, anchorRect = null }) {
      closePopover();
      const s = Math.min(startW, endW);
      const e = Math.max(startW, endW);
      const excerpt = existing?.excerpt || buildExcerptForSpan(passage, s, e);

      const pop = make('div', 'mr-popover');
      pop.dataset.startW = String(s);
      pop.dataset.endW = String(e);
      const popHead = make('div', 'mr-pop-head');
      popHead.append(
        make('span', 'mr-pop-label', existing ? '编辑批注' : '添加批注'),
        make('span', 'mr-pop-excerpt', `“${excerpt.length > 56 ? excerpt.slice(0, 56) + '…' : excerpt}”`)
      );
      const ta = make('textarea', 'mr-pop-ta');
      ta.rows = 3;
      ta.placeholder = '输入批注内容，如：此处连读、重音位置、停顿提示…（⌘Enter 保存）';
      ta.value = existing?.comment || '';
      ta.setAttribute('aria-label', '批注内容');

      const popActions = make('div', 'mr-pop-actions');
      const savePop = () => {
        const comment = ta.value.trim();
        if (!comment) { ta.focus(); return; }
        if (existing) {
          annotations = normalizeAnnotations(
            annotations.map(a => a.id === existing.id ? { ...a, comment } : a),
            passage
          );
        } else {
          annotations = normalizeAnnotations(
            [...annotations, { id: uuid(), startW: s, endW: e, excerpt, comment }],
            passage
          );
        }
        dirty = true;
        closePopover();
        try { globalThis.getSelection?.()?.removeAllRanges?.(); } catch {}
        repaintAll();
      };

      if (existing) {
        popActions.append(makeBtn('mr-btn danger mr-pop-del', '删除', () => {
          annotations = annotations.filter(a => a.id !== existing.id);
          dirty = true;
          closePopover();
          repaintAll();
        }));
      }
      popActions.append(
        makeBtn('mr-btn mr-pop-cancel', '取消', () => closePopover()),
        makeBtn('mr-btn pri mr-pop-save', '保存', savePop)
      );

      ta.onkeydown = ev => {
        if ((ev.metaKey || ev.ctrlKey) && ev.key === 'Enter') {
          ev.preventDefault();
          savePop();
        } else if (ev.key === 'Escape') {
          ev.preventDefault();
          ev.stopPropagation();
          closePopover();
        }
      };

      pop.append(popHead, ta, popActions);
      passageWrap.append(pop);
      activePopover = pop;

      // Position near selection rect clamped within passageWrap
      if (anchorRect && typeof passageWrap.getBoundingClientRect === 'function') {
        const wr = passageWrap.getBoundingClientRect();
        if (wr.width > 0) {
          const popW = Math.min(340, Math.max(240, wr.width - 16));
          let left = anchorRect.left - wr.left + (anchorRect.width - popW) / 2;
          left = Math.max(8, Math.min(wr.width - popW - 8, left));
          let top = anchorRect.bottom - wr.top + 8;
          pop.style.width = Math.round(popW) + 'px';
          pop.style.left = Math.round(left) + 'px';
          pop.style.top = Math.round(Math.max(8, top)) + 'px';
        }
      }
      ta.focus?.();
    }

    function toggleWordBad(w) {
      if (badMap.has(w.i)) {
        badMap.delete(w.i);
      } else {
        const dictInfo = lookupDict(w, passage);
        badMap.set(w.i, {
          i: w.i,
          word: w.text,
          key: w.key || normWordKey(w.text),
          us: dictInfo.us,
          uk: dictInfo.uk,
        });
      }
      dirty = true;
      repaintAll();
    }

    let downPos = null;
    let suppressNextClick = false;
    passageBox.addEventListener('pointerdown', e => {
      downPos = { x: e.clientX || 0, y: e.clientY || 0 };
      suppressNextClick = false;
    });

    function resolveSelectedWordSpan() {
      const sel = globalThis.getSelection?.();
      if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
      const selectedStr = String(sel.toString() || '').trim();
      if (!selectedStr) return null;
      const range = sel.getRangeAt(0);
      const wordEls = [...passageBox.querySelectorAll('.mr-w[data-w]')];
      let firstW = null, lastW = null;
      for (const el of wordEls) {
        let hit = false;
        try {
          if (typeof range.intersectsNode === 'function') hit = range.intersectsNode(el);
        } catch {}
        if (!hit && range.startContainer && range.endContainer) {
          const sc = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentNode;
          const ec = range.endContainer.nodeType === 1 ? range.endContainer : range.endContainer.parentNode;
          const sw = sc?.closest?.('.mr-w[data-w]');
          const ew = ec?.closest?.('.mr-w[data-w]');
          if (sw && ew) {
            const wi = Number(el.dataset.w);
            const a = Math.min(Number(sw.dataset.w), Number(ew.dataset.w));
            const b = Math.max(Number(sw.dataset.w), Number(ew.dataset.w));
            hit = wi >= a && wi <= b;
          }
        }
        if (hit) {
          const wi = Number(el.dataset.w);
          if (firstW === null || wi < firstW) firstW = wi;
          if (lastW === null || wi > lastW) lastW = wi;
        }
      }
      if (firstW === null || lastW === null) return null;
      const rect = typeof range.getBoundingClientRect === 'function' ? range.getBoundingClientRect() : null;
      return { startW: firstW, endW: lastW, rect };
    }

    function handleSelectionEnd(e) {
      if (touchSpanMode) return;
      if (e?.target?.closest?.('.mr-popover, .mr-ann-badge')) return;
      const moved = downPos ? Math.hypot((e?.clientX || 0) - downPos.x, (e?.clientY || 0) - downPos.y) : 99;
      const span = resolveSelectedWordSpan();
      if (!span) return;
      // Treat as drag-select annotation (not a plain click) when user dragged or selected >= 2 words
      if (span.startW === span.endW && moved < 6) return;
      suppressNextClick = true;
      openAnnotationPopover({ startW: span.startW, endW: span.endW, anchorRect: span.rect });
    }
    passageBox.addEventListener('mouseup', handleSelectionEnd);

    function repaintPassage() {
      renderPassageParagraphs(passageBox, passage, {
        badIndices: new Set(badMap.keys()),
        annotations,
        anchorW: rangeAnchorW,
        interactive: true,
        onWordClick: (w, spanEl, ev) => {
          if (suppressNextClick) { suppressNextClick = false; return; }
          if (touchSpanMode) {
            if (rangeAnchorW === null) {
              rangeAnchorW = w.i;
              updateHintBanner();
              repaintPassage();
            } else if (rangeAnchorW === w.i) {
              rangeAnchorW = null;
              updateHintBanner();
              repaintPassage();
            } else {
              const s = Math.min(rangeAnchorW, w.i);
              const e = Math.max(rangeAnchorW, w.i);
              rangeAnchorW = null;
              updateHintBanner();
              repaintPassage();
              openAnnotationPopover({ startW: s, endW: e, anchorRect: spanEl.getBoundingClientRect?.() });
            }
            return;
          }
          closePopover();
          toggleWordBad(w);
        },
        onBadgeClick: (ann, badgeEl) => {
          openAnnotationPopover({ startW: ann.startW, endW: ann.endW, existing: ann, anchorRect: badgeEl.getBoundingClientRect?.() });
        }
      });
    }

    function repaintTrays() {
      // 1. Mispronounced tray
      const uniqueBad = dedupeMispronounced([...badMap.values()], passage);
      pronTray.textContent = '';
      pronTray.append(make('div', 'mr-tray-head', `需纠正读音（${uniqueBad.length}）`));
      if (!uniqueBad.length) {
        pronTray.append(make('div', 'mr-tray-empty', '点击上方正文中的单词即可标红并听示范读音'));
      } else {
        const list = make('div', 'mr-pron-chips');
        for (const item of uniqueBad) {
          const chip = make('div', 'mr-pron-chip');
          chip.dataset.key = item.key;
          const textWrap = make('div', 'mr-pron-chip-txt');
          textWrap.append(make('b', '', item.word));
          const ipa = formatIpaLine(item);
          if (ipa) textWrap.append(make('span', 'mr-ipa', ipa));
          const spkUs = makeBtn('mr-mini-spk', '美', () => speakWord(item.word, 'us'), { svg: SVG.speaker, label: `播放 ${item.word} 美音` });
          const spkUk = makeBtn('mr-mini-spk', '英', () => speakWord(item.word, 'uk'), { svg: SVG.speaker, label: `播放 ${item.word} 英音` });
          const del = makeIconBtn('mr-chip-del', SVG.close, () => {
            for (const [idx, val] of [...badMap.entries()]) {
              if (val.key === item.key) badMap.delete(idx);
            }
            dirty = true;
            repaintAll();
          }, `移除 ${item.word}`, '取消标记');
          chip.append(textWrap, spkUs, spkUk, del);
          list.append(chip);
        }
        pronTray.append(list);
      }

      // 2. Annotations tray
      annTray.textContent = '';
      annTray.append(make('div', 'mr-tray-head', `片段批注（${annotations.length}）`));
      if (!annotations.length) {
        annTray.append(make('div', 'mr-tray-empty', '划选文章任意片段（或点右上角「选段批注」）即可添加批注'));
      } else {
        const list = make('div', 'mr-ann-list');
        annotations.forEach((ann, idx) => {
          const card = make('div', 'mr-ann-item');
          card.dataset.annId = ann.id;
          const num = make('span', 'mr-ann-num', circledNum(idx + 1));
          const content = make('div', 'mr-ann-content');
          content.append(
            make('div', 'mr-ann-excerpt', `“${ann.excerpt}”`),
            make('div', 'mr-ann-comment', ann.comment)
          );
          content.onclick = () => openAnnotationPopover({ startW: ann.startW, endW: ann.endW, existing: ann });
          const acts = make('div', 'mr-ann-acts');
          acts.append(
            makeIconBtn('mr-ann-edit', SVG.edit, () => openAnnotationPopover({ startW: ann.startW, endW: ann.endW, existing: ann }), '编辑批注', '编辑'),
            makeIconBtn('danger mr-ann-del', SVG.trash, () => {
              annotations = annotations.filter(a => a.id !== ann.id);
              dirty = true;
              repaintAll();
            }, '删除批注', '删除')
          );
          card.append(num, content, acts);
          list.append(card);
        });
        annTray.append(list);
      }

      statusMeta.textContent = `发音 ${uniqueBad.length} 词 · 批注 ${annotations.length} 处`;
    }

    function repaintAll() {
      repaintPassage();
      repaintTrays();
    }
    repaintAll();

    // Footer save actions
    let saving = false;
    const persist = async (targetStatus) => {
      if (saving) return;
      saving = true;
      draftBtn.disabled = true;
      doneBtn.disabled = true;
      try {
        const mispronounced = [...badMap.values()].sort((a, b) => a.i - b.i);
        const patch = {
          mode: curMode,
          status: targetStatus,
          mispronounced,
          annotations,
          overall_comment: overallComment.trim(),
          checked_at: targetStatus === 'completed' ? new Date().toISOString() : row.checked_at,
        };
        const updated = await updateRow(row, patch);
        dirty = false;
        dlgApi.close();
        onSaved?.(updated);
        if (targetStatus === 'completed') {
          toast('已完成并保存晨读抽查');
          void openReportCardModal(updated, { onEdit: r => openCheckModal(r, { onSaved }), onUpdated: onSaved });
        } else {
          toast('已暂存晨读草稿');
        }
      } catch (err) {
        toast('保存失败：' + (err?.message || err), true);
        draftBtn.disabled = false;
        doneBtn.disabled = false;
      } finally {
        saving = false;
      }
    };

    const draftBtn = makeIconBtn('mr-foot-icon mr-save-draft', SVG.save, () => void persist('assigned'), '暂存草稿', '暂存草稿');
    const doneBtn = makeIconBtn('mr-foot-icon pri mr-save-done', SVG.check, () => void persist('completed'), '完成并保存', '完成并保存');
    dlgApi.foot.append(statusMeta, draftBtn, doneBtn);

    // Expose programmatic test hook on dialog element
    dlgApi._testApi = {
      openAnnotationPopover,
      addAnnotation(startW, endW, comment) {
        annotations = normalizeAnnotations([...annotations, { id: uuid(), startW, endW, excerpt: buildExcerptForSpan(passage, startW, endW), comment }], passage);
        dirty = true;
        repaintAll();
      },
      toggleWord(i) {
        const w = (passage.words || []).find(x => x.i === i);
        if (w) toggleWordBad(w);
      },
      setOverall(text) { overallComment = String(text || ''); overallTa.value = overallComment; dirty = true; },
      save: persist,
    };
    return dlgApi;
  }

  // ---------- Modal 3: Vertical Zero-Button Report Card + 3x HD Canvas PNG Export ----------
  async function openReportCardModal(row, { onEdit, onUpdated } = {}) {
    const cleanStudent = displayStudent(row.student);
    const dlgApi = createModalDialog('mr-card-dialog', `晨读批注卡 · ${cleanStudent}`, { closedBy: 'any' });
    dlgApi.body.append(make('div', 'mr-loading', '正在生成批注卡…'));

    let passage;
    try {
      await Promise.all([loadReadingData(), loadReadingDict()]);
      passage = passagesById.get(Number(row.passage_id));
      if (!passage) throw new Error('未找到 Passage ' + row.passage_id);
    } catch (err) {
      dlgApi.body.textContent = '';
      dlgApi.body.append(make('div', 'mr-empty', '加载失败：' + (err?.message || err)));
      dlgApi.foot.append(makeIconBtn('mr-foot-icon', SVG.close, () => dlgApi.close(), '关闭', '关闭'));
      return dlgApi;
    }
    if (!dlgApi.dlg.isConnected) return dlgApi;
    dlgApi.body.textContent = '';

    let curRow = normalizeRow(row);
    const uniqueBad = dedupeMispronounced(curRow.mispronounced, passage);
    const badIndices = new Set(curRow.mispronounced.map(m => Number(m.i)).filter(Number.isFinite));
    const anns = normalizeAnnotations(curRow.annotations, passage);
    const overall = String(curRow.overall_comment || '').trim();

    // Clean vertical phone-friendly card frame — ZERO buttons inside (screenshot ready!)
    const frame = make('div', 'mr-card-frame');
    const card = make('article', 'mr-report-card');

    // Clean Apple monochrome light-gray banner (#f5f5f7) — student name + passage/mode pill only
    const banner = make('header', 'mr-card-banner');
    const bLeft = make('div', 'mr-card-banner-left');
    bLeft.append(
      make('div', 'mr-card-student', cleanStudent),
      make('div', 'mr-card-pill', `晨读 Passage ${passage.id} · ${curRow.mode}`)
    );
    banner.append(bLeft);

    const cardBody = make('div', 'mr-card-body');
    const titleBlock = make('div', 'mr-card-title-block');
    titleBlock.append(make('div', 'mr-card-title-en', passage.title || `Passage ${passage.id}`));
    const subStr = [passage.titleZh, passage.source].filter(Boolean).join(' · ');
    if (subStr) titleBlock.append(make('div', 'mr-card-title-zh', subStr));
    cardBody.append(titleBlock);

    // Full original English paragraph(s) with non-interactive highlights & badges
    const textWrap = make('div', 'mr-card-passage');
    textWrap.setAttribute('lang', 'en');
    renderPassageParagraphs(textWrap, passage, { badIndices, annotations: anns, interactive: false });
    cardBody.append(textWrap);

    // Section: 需纠正读音 (only if >= 1)
    if (uniqueBad.length) {
      const sec = make('section', 'mr-card-sec');
      const sh = make('div', 'mr-card-sec-head');
      sh.append(make('span', 'mr-dot bad'), make('span', '', `需纠正读音（${uniqueBad.length}）`));
      const list = make('div', 'mr-card-pron-list' + (uniqueBad.length === 1 ? ' is-single' : ''));
      for (const item of uniqueBad) {
        const rowEl = make('div', 'mr-card-pron-row');
        rowEl.append(make('span', 'mr-card-pron-w', item.word));
        const ipa = formatIpaLine(item);
        if (ipa) rowEl.append(make('span', 'mr-card-pron-ipa', ipa));
        list.append(rowEl);
      }
      sec.append(sh, list);
      cardBody.append(sec);
    }

    // Section: 片段批注 (only if >= 1)
    if (anns.length) {
      const sec = make('section', 'mr-card-sec');
      const sh = make('div', 'mr-card-sec-head');
      sh.append(make('span', 'mr-dot note'), make('span', '', `片段批注（${anns.length}）`));
      const list = make('div', 'mr-card-ann-list');
      anns.forEach((ann, idx) => {
        const item = make('div', 'mr-card-ann-item');
        item.append(make('span', 'mr-card-ann-no', circledNum(idx + 1)));
        const col = make('div', 'mr-card-ann-col');
        col.append(
          make('div', 'mr-card-ann-ex', `“${ann.excerpt}”`),
          make('div', 'mr-card-ann-cmt', ann.comment)
        );
        item.append(col);
        list.append(item);
      });
      sec.append(sh, list);
      cardBody.append(sec);
    }

    // Section: 整篇总评 (only if non-empty)
    if (overall) {
      const sec = make('section', 'mr-card-sec');
      const sh = make('div', 'mr-card-sec-head');
      sh.append(make('span', 'mr-dot blue'), make('span', '', '整篇总评'));
      sec.append(sh, make('div', 'mr-card-overall', overall));
      cardBody.append(sec);
    }

    const cardFoot = make('footer', 'mr-card-footer', '晨读抽查反馈');
    card.append(banner, cardBody, cardFoot);
    frame.append(card);
    dlgApi.body.append(frame);

    const cardSpec = {
      student: cleanStudent,
      passageId: passage.id,
      passage,
      mode: curRow.mode,
      day: curRow.day,
      mispronounced: curRow.mispronounced,
      annotations: anns,
      overall_comment: overall,
    };
    const fileName = `${cleanStudent}_晨读P${passage.id}_${mmddCompact(curRow.day)}.png`;

    // Footer controls (OUTSIDE the clean card — unified pure SVG circular .wayon-icon-btn controls!)
    const liveMsg = make('span', 'mr-sr-only');
    liveMsg.setAttribute('role', 'status');
    liveMsg.setAttribute('aria-live', 'polite');

    let copyTimer = 0;
    const copyImgBtn = makeIconBtn('mr-foot-icon pri mr-copy-img', SVG.copy, async () => {
      try {
        // Synchronously invoke writePngBlobToClipboard inside gesture for Safari/WebKit
        await writePngBlobToClipboard(() => buildMorningReadingCardPngBlob(cardSpec));
        copyImgBtn.dataset.copied = '1';
        copyImgBtn.innerHTML = SVG.check;
        copyImgBtn.dataset.tip = '已复制图片';
        copyImgBtn.title = '已复制图片';
        copyImgBtn.setAttribute('aria-label', '已复制图片');
        announceStatus('已复制批注卡高清图片，可直接粘贴发给家长', liveMsg);
        toast('已复制批注卡图片');
        clearTimeout(copyTimer);
        copyTimer = setTimeout(() => {
          if (!copyImgBtn.isConnected) return;
          delete copyImgBtn.dataset.copied;
          copyImgBtn.innerHTML = SVG.copy;
          copyImgBtn.dataset.tip = '复制图片';
          copyImgBtn.title = '复制图片';
          copyImgBtn.setAttribute('aria-label', '复制图片');
        }, 1200);
      } catch (err) {
        const msg = err?.message || '复制图片失败，请点击保存图片或直接截图';
        announceStatus(msg, liveMsg);
        toast(msg, true);
      }
    }, '复制图片', '复制图片');

    const saveImgBtn = makeIconBtn('mr-foot-icon mr-save-img', SVG.download, async () => {
      saveImgBtn.disabled = true;
      try {
        const blob = await buildMorningReadingCardPngBlob(cardSpec);
        const res = await savePngBlob(blob, fileName);
        if (!res?.cancelled) {
          announceStatus(`已保存 ${fileName}`, liveMsg);
          toast(`已保存 ${fileName}`);
        }
      } catch (err) {
        toast('保存图片失败：' + (err?.message || err), true);
      } finally {
        saveImgBtn.disabled = false;
      }
    }, '保存图片', '保存图片');

    dlgApi.foot.append(liveMsg);

    // Optional「加入生词库（发音）」circular SVG icon button (only if >= 1 mispronounced word)
    if (uniqueBad.length) {
      const addedSet = new Set(curRow.added_to_vocab.map(normWordKey));
      const pendingWords = () => uniqueBad.filter(w => !addedSet.has(w.key));
      const alreadyDone = pendingWords().length === 0;
      const initTip = alreadyDone ? '已加入生词库（发音）' : '加入生词库（发音）';
      const vocabBtn = makeIconBtn(
        'mr-foot-icon mr-add-vocab' + (alreadyDone ? ' is-done' : ''),
        alreadyDone ? SVG.check : SVG.bookPlus,
        async () => {
          const toAdd = pendingWords();
          if (!toAdd.length) {
            toast('这些读音词已加入生词库');
            return;
          }
          vocabBtn.disabled = true;
          try {
            const enriched = toAdd.map(w => {
              const info = lookupDict(w, passage);
              return {
                word: w.word,
                key: w.key,
                us: w.us || info.us,
                uk: w.uk || info.uk,
                pos: info.pos || '',
                meaning: info.zh || '',
              };
            });
            if (typeof globalThis.wayonVocab?.addPronunciationWords !== 'function') {
              throw new Error('生词库模块未就绪');
            }
            const res = await globalThis.wayonVocab.addPronunciationWords(cleanStudent, enriched, {
              day: curRow.day,
              passageId: passage.id,
            });
            for (const w of toAdd) addedSet.add(w.key);
            const nextAdded = [...addedSet];
            curRow = await updateRow(curRow, { added_to_vocab: nextAdded });
            vocabBtn.classList.add('is-done');
            vocabBtn.innerHTML = SVG.check;
            vocabBtn.dataset.tip = '已加入生词库（发音）';
            vocabBtn.title = '已加入生词库（发音）';
            vocabBtn.setAttribute('aria-label', '已加入生词库（发音）');
            vocabBtn.setAttribute('aria-disabled', 'true');
            const summary = `已加入「${res.learner}」生词库（发音）：新增 ${res.addedCount} 词` + (res.reusedCount ? `，合并 ${res.reusedCount} 词` : '');
            announceStatus(summary, liveMsg);
            toast(summary);
            onUpdated?.(curRow);
          } catch (err) {
            toast('加入生词库失败：' + (err?.message || err), true);
            vocabBtn.disabled = false;
          }
        },
        initTip,
        initTip
      );
      if (alreadyDone) vocabBtn.setAttribute('aria-disabled', 'true');
      dlgApi.foot.append(vocabBtn);
    }

    if (onEdit) {
      dlgApi.foot.append(makeIconBtn('mr-foot-icon mr-edit-card', SVG.edit, () => {
        dlgApi.close();
        onEdit(curRow);
      }, '继续编辑', '继续编辑'));
    }
    dlgApi.foot.append(saveImgBtn, copyImgBtn);
    return dlgApi;
  }

  // ---------- Modal 4: Student Morning Reading History ----------
  async function openHistoryModal(student, { onUpdated } = {}) {
    const cleanStudent = displayStudent(student);
    const dlgApi = createModalDialog('mr-history-dialog', `晨读历史 · ${cleanStudent}`, { closedBy: 'any' });
    dlgApi.body.append(make('div', 'mr-loading', '读取历史记录…'));

    let rows = [];
    try {
      await loadReadingData();
      rows = await loadStudentHistory(cleanStudent, true);
    } catch (err) {
      dlgApi.body.textContent = '';
      dlgApi.body.append(make('div', 'mr-empty', '读取失败：' + (err?.message || err)));
      dlgApi.foot.append(makeBtn('mr-btn', '关闭', () => dlgApi.close()));
      return dlgApi;
    }
    if (!dlgApi.dlg.isConnected) return dlgApi;
    dlgApi.body.textContent = '';

    if (!rows.length) {
      dlgApi.body.append(make('div', 'mr-empty', '暂无晨读抽查历史'));
    } else {
      const list = make('div', 'mr-hist-list');
      for (const r of rows) {
        const p = passagesById.get(Number(r.passage_id));
        const item = make('div', 'mr-hist-row');
        const info = make('div', 'mr-hist-info');
        const title = `P${r.passage_id} · ${p?.title || 'Passage ' + r.passage_id}`;
        const pronCnt = dedupeMispronounced(r.mispronounced, p).length;
        const annCnt = (r.annotations || []).length;
        const metaParts = [
          r.day,
          r.mode,
          r.status === 'completed' ? '✓ 已抽' : '待抽',
          pronCnt ? `发音 ${pronCnt}` : '',
          annCnt ? `批注 ${annCnt}` : '',
        ].filter(Boolean);
        info.append(make('div', 'mr-hist-title', title), make('div', 'mr-hist-meta', metaParts.join(' · ')));
        const acts = make('div', 'mr-hist-acts');
        if (r.status === 'completed') {
          acts.append(makeIconBtn('mr-foot-icon pri', SVG.view, () => {
            void openReportCardModal(r, {
              onEdit: rowToEdit => void openCheckModal(rowToEdit, { onSaved: () => { onUpdated?.(); dlgApi.close(); } }),
              onUpdated
            });
          }, '查看批注卡', '查看批注卡'));
        }
        const editTip = r.status === 'completed' ? '继续编辑' : '开始抽查';
        acts.append(makeIconBtn('mr-foot-icon', r.status === 'completed' ? SVG.edit : SVG.play, () => {
          dlgApi.close();
          void openCheckModal(r, { onSaved: onUpdated });
        }, editTip, editTip));
        item.append(info, acts);
        list.append(item);
      }
      dlgApi.body.append(list);
    }
    dlgApi.foot.append(makeIconBtn('mr-foot-icon', SVG.close, () => dlgApi.close(), '关闭', '关闭'));
    return dlgApi;
  }

  // ---------- Copy Morning Reading Student Link Button Factory ----------
  function wireCopyReadingLink(button, url = STUDENT_READING_URL, okMsg = '已复制晨读链接') {
    let resetTimer = 0;
    const targetUrl = String(url || STUDENT_READING_URL);
    const icSpan = button.querySelector?.('.mr-ic') || null;
    const origSvg = icSpan ? icSpan.innerHTML : button.innerHTML;
    const txtSpan = button.querySelector?.('.mr-btn-txt') || null;
    const origTxt = txtSpan ? txtSpan.textContent : '';
    button.onclick = async e => {
      e?.stopPropagation?.();
      const ok = await copyText(targetUrl);
      if (ok) {
        button.dataset.copied = '1';
        if (icSpan) icSpan.innerHTML = SVG.check;
        else button.innerHTML = SVG.check;
        if (txtSpan) txtSpan.textContent = '已复制链接';
        toast(okMsg);
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          if (!button.isConnected) return;
          delete button.dataset.copied;
          if (icSpan) icSpan.innerHTML = origSvg;
          else button.innerHTML = origSvg;
          if (txtSpan) txtSpan.textContent = origTxt;
        }, 1200);
      } else {
        toast('复制失败，链接：' + targetUrl, true);
      }
    };
    return button;
  }

  // ---------- Render Student Card「晨读」Pane (called by vocab.js fillLists) ----------
  function renderPane(vq, bar, actions, { day, student, redraw, onShareDailyBundle } = {}) {
    const cleanStudent = displayStudent(student);
    const d = String(day || curDay());

    // Circular 34px right-aligned actions inside .vq-bar: [🔗 今日整合链接, 🕒 历史, ＋ 选篇 (black circle)]
    actions.classList?.add('mr-bar-actions');
    const bundleTip = '复制学生常驻链接（收藏后每天刷新自动更新）';
    const bundleBtn = makeIconBtn('vq-bundle-share mr-pane-bundle', SVG.link, async e => {
      e?.stopPropagation?.();
      if (typeof onShareDailyBundle === 'function') {
        await onShareDailyBundle(bundleBtn);
        return;
      }
      const shareApi = globalThis.wayonVocabShare;
      if (typeof shareApi?.shareDailyBundle !== 'function') {
        toast('分享模块尚未加载，请刷新后重试', true);
        return;
      }
      const rows = await getStudentDayRows(d, cleanStudent);
      const res = await shareApi.shareDailyBundle({
        vocabGroups: [],
        readingPassages: rows,
        day: d,
        client: sbClient(),
      });
      if (res && !res.empty && res.copied !== false) {
        bundleBtn.dataset.copied = '1';
        clearTimeout(bundleBtn._mrCopiedTimer);
        bundleBtn._mrCopiedTimer = setTimeout(() => { delete bundleBtn.dataset.copied; }, 1200);
      }
    }, bundleTip, bundleTip);

    const histBtn = makeIconBtn('mr-pane-hist', SVG.history, () => {
      void openHistoryModal(cleanStudent, { onUpdated: redraw });
    }, '晨读历史', '晨读历史');

    const pickBtn = makeIconBtn('pri mr-pane-pick vq-primary-add', SVG.plus, () => {
      void openPassagePicker(d, cleanStudent, redraw);
    }, '选择晨读篇目', '选篇');

    actions.append(histBtn, bundleBtn, pickBtn);
    bar.append(actions);
    vq.append(bar);

    const container = make('div', 'mr-pane');
    vq.append(container);

    const paintPane = () => {
      if (!container.isConnected) return;
      container.textContent = '';
      const rows = rowsForDayStudent(d, cleanStudent);
      if (!rows.length) {
        const empty = make('div', 'mr-pane-empty');
        empty.append(
          make('span', 'mr-pane-empty-txt', '今日暂未安排晨读'),
          makeIconBtn('pri mr-empty-pick', SVG.plus, () => void openPassagePicker(d, cleanStudent, redraw), '选择今日篇目', '选择今日晨读篇目')
        );
        container.append(empty);
        return;
      }

      const list = make('div', 'mr-rows');
      for (const row of rows) {
        const p = passagesById.get(Number(row.passage_id));
        const isDone = row.status === 'completed';
        const hasDraft = !isDone && ((row.mispronounced || []).length > 0 || (row.annotations || []).length > 0 || Boolean(row.overall_comment));
        const pronCnt = dedupeMispronounced(row.mispronounced, p).length;
        const annCnt = (row.annotations || []).length;

        const rowEl = make('div', 'mr-row mr-item-row' + (isDone ? ' is-done' : ''));
        rowEl.dataset.rowId = row.id;
        rowEl.dataset.pid = String(row.passage_id);

        const info = make('div', 'mr-row-info');
        const headLine = make('div', 'mr-row-head');
        headLine.append(
          make('span', 'mr-row-title', `P${row.passage_id} · ${p?.title || 'Passage ' + row.passage_id}`)
        );
        const subLine = make('div', 'mr-row-sub');
        const modePill = make('button', 'mr-mode-pill', row.mode);
        modePill.type = 'button';
        modePill.dataset.tip = '点击切换朗读/背诵';
        modePill.title = '点击切换朗读/背诵';
        modePill.setAttribute('aria-label', `当前${row.mode}，点击切换`);
        modePill.onclick = async e => {
          e?.stopPropagation?.();
          const nextMode = row.mode === '朗读' ? '背诵' : '朗读';
          modePill.disabled = true;
          try {
            await updateRow(row, { mode: nextMode });
            paintPane();
          } catch (err) {
            toast('切换失败：' + (err?.message || err), true);
            modePill.disabled = false;
          }
        };
        const statusPill = make('span', 'mr-status-pill' + (isDone ? ' done' : hasDraft ? ' draft' : ''), isDone ? '✓ 已抽' : hasDraft ? '草稿' : '待抽');
        subLine.append(modePill, statusPill);
        if (pronCnt || annCnt) {
          const stats = [];
          if (pronCnt) stats.push(`发音 ${pronCnt}`);
          if (annCnt) stats.push(`批注 ${annCnt}`);
          subLine.append(make('span', 'mr-row-tally', stats.join(' · ')));
        }
        info.append(headLine, subLine);

        const rowActs = make('div', 'mr-row-acts mr-item-acts');
        const rowLinkBtn = wireCopyReadingLink(
          makeIconBtn('mr-row-link', SVG.link, null, '复制本篇晨读链接', '复制本篇晨读链接'),
          singlePassageUrl(row.passage_id),
          `已复制 P${row.passage_id} 晨读链接`
        );
        const rmBtn = makeIconBtn('danger mr-row-rm', SVG.trash, async e => {
          e?.stopPropagation?.();
          const ok = globalThis.confirm ? globalThis.confirm(`移除今日晨读 P${row.passage_id}？`) : true;
          if (!ok) return;
          try {
            await deleteRow(row);
            toast(`已移除 P${row.passage_id}`);
            redraw?.();
          } catch (err) {
            toast('移除失败：' + (err?.message || err), true);
          }
        }, '移除晨读篇目', '移除');

        if (isDone) {
          const viewBtn = makeIconBtn('pri mr-row-card', SVG.view, () => {
            void openReportCardModal(row, {
              onEdit: r => void openCheckModal(r, { onSaved: redraw }),
              onUpdated: redraw
            });
          }, '查看批注卡', '查看批注卡');
          const editBtn = makeIconBtn('mr-row-edit', SVG.edit, () => {
            void openCheckModal(row, { onSaved: redraw });
          }, '继续编辑', '继续编辑');
          rowActs.append(rowLinkBtn, viewBtn, editBtn, rmBtn);
        } else {
          const startTip = hasDraft ? '继续编辑' : '开始抽查';
          const startBtn = makeIconBtn('pri mr-row-start', SVG.play, () => {
            void openCheckModal(row, { onSaved: redraw });
          }, startTip, startTip);
          rowActs.append(rowLinkBtn, rmBtn, startBtn);
        }

        rowEl.append(info, rowActs);
        list.append(rowEl);
      }
      container.append(list);
    };

    // Ensure both day rows and passage titles are loaded, then paint
    const needsLoad = !dayRowsCache.has(d) || !readingData;
    if (needsLoad) {
      container.append(make('div', 'mr-loading', '读取中…'));
      void Promise.all([
        ensureDayLoaded(d).catch(() => []),
        loadReadingData().catch(() => null),
      ]).then(() => {
        if (!container.isConnected) return;
        updateAllTabLabels(d);
        paintPane();
      });
    } else {
      paintPane();
    }
  }

  // ---------- Sidebar Page「资料 › 美文」: Reader/Management Modal + Full-Width Grid ----------
  function formatMediaTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const total = Math.floor(sec);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function collectStudentCandidates(day, opts, historicalStudents) {
    const seen = new Set();
    const out = [];
    const add = raw => {
      const clean = displayStudent(raw);
      const k = normStudentKey(clean);
      if (k && !seen.has(k)) { seen.add(k); out.push(clean); }
    };
    try {
      const fromOpts = typeof opts?.getStudents === 'function' ? opts.getStudents() : [];
      if (Array.isArray(fromOpts)) fromOpts.forEach(add);
    } catch {}
    try {
      const rows = globalThis.window?.DATA?.[day] || globalThis.DATA?.[day] || [];
      if (Array.isArray(rows)) rows.forEach(r => add(Array.isArray(r) ? r[0] : r));
    } catch {}
    for (const h of (Array.isArray(historicalStudents) ? historicalStudents : [])) add(h);
    return out;
  }

  async function openLibraryPassageModal(passageOrId, opts = {}) {
    await Promise.all([loadReadingData().catch(() => null), loadReadingDict().catch(() => null)]);
    const passage = typeof passageOrId === 'object' && passageOrId
      ? passageOrId
      : passagesById.get(Number(passageOrId));
    if (!passage) {
      toast('未找到该晨读篇目', true);
      return null;
    }

    const targetDay = String(opts.day || curDay());
    const dlgApi = createModalDialog('mr-lib-dialog', `Passage ${passage.id} · ${passage.title || ''}`, { closedBy: 'any' });

    // Local preview audio player (synchronous play inside click gesture, cleaned up on dialog close)
    const audioBase = String(readingData?.audioBase || DEFAULT_AUDIO_BASE).replace(/\/+$/, '');
    let previewAccent = 'us';
    let loadedAudioSrc = '';
    const previewAudio = typeof globalThis.Audio === 'function' ? new globalThis.Audio() : null;
    if (previewAudio) {
      previewAudio.preload = 'none';
      previewAudio.playsInline = true;
    }
    const audioUrlFor = acc => `${audioBase}/${acc === 'uk' ? 'uk' : 'us'}/${encodeURIComponent(String(passage.code || ''))}.mp3`;
    const stopPreviewAudio = () => {
      if (!previewAudio) return;
      try { previewAudio.pause(); } catch {}
    };
    dlgApi.dlg.addEventListener('close', stopPreviewAudio);
    dlgApi.dlg.addEventListener('cancel', stopPreviewAudio);

    // Header meta block
    const titleWrap = make('div', 'mr-lib-modal-head');
    const metaRow = make('div', 'mr-lib-modal-meta');
    metaRow.append(make('span', 'mr-lib-badge', `P${passage.id}`));
    if (passage.source) metaRow.append(make('span', 'mr-lib-src', passage.source));
    const wc = Array.isArray(passage.words) ? passage.words.length : 0;
    if (wc) metaRow.append(make('span', 'mr-lib-wc', `${wc} 词`));
    titleWrap.append(metaRow);
    if (passage.titleZh) titleWrap.append(make('div', 'mr-lib-modal-zh', passage.titleZh));

    // US / UK Audio Preview Bar
    const audioBar = make('div', 'mr-lib-audio-bar');
    const accSeg = make('div', 'mr-seg');
    accSeg.setAttribute('role', 'group');
    accSeg.setAttribute('aria-label', '音频口音');
    const playBtn = makeBtn('mr-btn pri sm mr-lib-play-btn', '试听', null, { svg: SVG.play, label: '试听课文音频' });
    const timeLabel = make('span', 'mr-lib-time', '0:00 / 0:00');
    const scrubber = make('input', 'mr-lib-scrubber');
    scrubber.type = 'range';
    scrubber.min = '0';
    scrubber.max = '1000';
    scrubber.value = '0';
    scrubber.setAttribute('aria-label', '试听进度');

    const syncPlayUi = () => {
      const playing = Boolean(previewAudio && !previewAudio.paused && !previewAudio.ended);
      const ic = playBtn.querySelector('.mr-ic');
      const txt = playBtn.querySelector('.mr-btn-txt');
      if (ic) ic.innerHTML = playing ? SVG.pause : SVG.play;
      if (txt) txt.textContent = playing ? '暂停' : '试听';
      playBtn.setAttribute('aria-pressed', String(playing));
    };

    const startAudioSync = acc => {
      if (!previewAudio) {
        toast('当前环境不支持音频试听', true);
        return;
      }
      stopSpeech();
      const url = audioUrlFor(acc);
      if (loadedAudioSrc !== url) {
        previewAudio.src = url;
        loadedAudioSrc = url;
      }
      const p = previewAudio.play();
      syncPlayUi();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          syncPlayUi();
          toast('音频加载失败，请稍后重试', true);
        });
      }
    };

    const accBtns = [['us', '美音'], ['uk', '英音']].map(([code, label]) => {
      const b = makeBtn('mr-seg-btn' + (previewAccent === code ? ' on' : ''), label, () => {
        if (previewAccent === code) return;
        const wasPlaying = Boolean(previewAudio && !previewAudio.paused && !previewAudio.ended);
        previewAccent = code;
        accBtns.forEach(x => {
          const on = x.dataset.accent === code;
          x.classList.toggle('on', on);
          x.setAttribute('aria-pressed', String(on));
        });
        if (previewAudio) {
          const nextUrl = audioUrlFor(code);
          previewAudio.src = nextUrl;
          loadedAudioSrc = nextUrl;
          timeLabel.textContent = '0:00 / 0:00';
          scrubber.value = '0';
          if (wasPlaying) startAudioSync(code);
          else syncPlayUi();
        }
      }, { pressed: previewAccent === code });
      b.dataset.accent = code;
      return b;
    });
    accSeg.append(...accBtns);

    playBtn.onclick = () => {
      if (!previewAudio) return;
      if (previewAudio.paused || previewAudio.ended) {
        startAudioSync(previewAccent);
      } else {
        previewAudio.pause();
        syncPlayUi();
      }
    };

    if (previewAudio) {
      const syncTime = () => {
        const cur = Number(previewAudio.currentTime) || 0;
        const dur = Number(previewAudio.duration) || 0;
        timeLabel.textContent = `${formatMediaTime(cur)} / ${formatMediaTime(dur)}`;
        if (dur > 0) scrubber.value = String(Math.round((cur / dur) * 1000));
      };
      previewAudio.addEventListener?.('play', syncPlayUi);
      previewAudio.addEventListener?.('pause', syncPlayUi);
      previewAudio.addEventListener?.('ended', () => { syncPlayUi(); syncTime(); });
      previewAudio.addEventListener?.('loadedmetadata', syncTime);
      previewAudio.addEventListener?.('timeupdate', syncTime);
      scrubber.onchange = () => {
        const dur = Number(previewAudio.duration) || 0;
        if (dur > 0) previewAudio.currentTime = (Number(scrubber.value) / 1000) * dur;
      };
    }

    audioBar.append(accSeg, playBtn, scrubber, timeLabel);

    // Full verbatim English text
    const proseBox = make('div', 'mr-passage-box mr-lib-prose');
    proseBox.setAttribute('lang', 'en');
    for (const para of (Array.isArray(passage.paragraphs) ? passage.paragraphs : [])) {
      proseBox.append(make('p', 'mr-para', para));
    }

    // 4 Collapsible Study Aids (native <details>/<summary>, collapsed by default)
    const aidsWrap = make('div', 'mr-lib-aids');
    const makeAidDetails = (titleText, bodyNode) => {
      const det = make('details', 'mr-lib-aid');
      const sum = make('summary', 'mr-lib-aid-sum', titleText);
      const inner = make('div', 'mr-lib-aid-body');
      inner.append(bodyNode);
      det.append(sum, inner);
      return det;
    };

    if (typeof passage.translation === 'string' && passage.translation.trim()) {
      const trWrap = make('div', 'mr-lib-aid-tr');
      for (const line of passage.translation.trim().split(/\n+/)) {
        if (line.trim()) trWrap.append(make('p', '', line.trim()));
      }
      aidsWrap.append(makeAidDetails('【美文翻译】', trWrap));
    }

    if (Array.isArray(passage.vocab) && passage.vocab.length) {
      const vList = make('div', 'mr-lib-aid-list');
      for (const v of passage.vocab) {
        if (!v?.word) continue;
        const row = make('button', 'mr-lib-aid-item');
        row.type = 'button';
        row.onclick = () => { stopPreviewAudio(); syncPlayUi(); speakWord(v.word, previewAccent); };
        const left = make('span', 'mr-lib-aid-item-main');
        left.append(
          make('b', '', v.word),
          v.ipa ? make('span', 'mr-lib-aid-ipa', v.ipa) : make('span'),
          v.pos ? make('span', 'mr-lib-aid-pos', v.pos) : make('span'),
          v.meaning ? make('span', 'mr-lib-aid-zh', v.meaning) : make('span')
        );
        const spk = make('span', 'mr-ic');
        spk.setAttribute('aria-hidden', 'true');
        spk.innerHTML = SVG.speaker;
        row.append(left, spk);
        vList.append(row);
      }
      aidsWrap.append(makeAidDetails(`【重点词汇】（${passage.vocab.length}）`, vList));
    }

    if (Array.isArray(passage.phrases) && passage.phrases.length) {
      const pList = make('div', 'mr-lib-aid-list');
      for (const ph of passage.phrases) {
        if (!ph?.en) continue;
        const row = make('button', 'mr-lib-aid-item');
        row.type = 'button';
        row.onclick = () => { stopPreviewAudio(); syncPlayUi(); speakWord(ph.en, previewAccent); };
        const left = make('span', 'mr-lib-aid-item-main');
        left.append(make('b', '', ph.en), ph.zh ? make('span', 'mr-lib-aid-zh', ph.zh) : make('span'));
        const spk = make('span', 'mr-ic');
        spk.setAttribute('aria-hidden', 'true');
        spk.innerHTML = SVG.speaker;
        row.append(left, spk);
        pList.append(row);
      }
      aidsWrap.append(makeAidDetails(`【妙语连珠】（${passage.phrases.length}）`, pList));
    }

    if (Array.isArray(passage.notes) && passage.notes.length) {
      const nList = make('div', 'mr-lib-aid-notes');
      for (const nt of passage.notes) {
        if (String(nt || '').trim()) nList.append(make('p', '', String(nt).trim()));
      }
      aidsWrap.append(makeAidDetails(`【名师点睛】（${passage.notes.length}）`, nList));
    }

    // Student usage records for this passage
    const recordsSec = make('section', 'mr-lib-records');
    const recordsHead = make('div', 'mr-tray-head', '学员抽查记录');
    const recordsBody = make('div', 'mr-lib-records-body');
    recordsBody.append(make('div', 'mr-tray-empty', '读取记录中…'));
    recordsSec.append(recordsHead, recordsBody);

    // Inline quick-assign composer (toggled by footer button or opened directly via card「＋」)
    const assignBox = make('section', 'mr-lib-assign-box');
    assignBox.hidden = !opts.openAssign;
    let assignMode = '朗读';
    const assignHead = make('div', 'mr-tray-head', `派发今日晨读（${targetDay} · P${passage.id}）`);
    const assignRow = make('div', 'mr-lib-assign-row');
    const stuSelect = make('select', 'fb-search mr-lib-stu-select');
    stuSelect.setAttribute('aria-label', '选择学员');
    const stuInput = make('input', 'fb-search mr-lib-stu-input');
    stuInput.type = 'text';
    stuInput.placeholder = '或输入学员姓名…';
    stuInput.setAttribute('aria-label', '输入学员姓名');

    const modeSeg = make('div', 'mr-seg');
    modeSeg.setAttribute('role', 'group');
    modeSeg.setAttribute('aria-label', '晨读方式');
    const assignModeBtns = ['朗读', '背诵'].map(mVal => {
      const b = makeBtn('mr-seg-btn' + (assignMode === mVal ? ' on' : ''), mVal, () => {
        assignMode = mVal;
        assignModeBtns.forEach(x => {
          const on = x.dataset.mode === mVal;
          x.classList.toggle('on', on);
          x.setAttribute('aria-pressed', String(on));
        });
      }, { pressed: assignMode === mVal });
      b.dataset.mode = mVal;
      return b;
    });
    modeSeg.append(...assignModeBtns);

    const doAssignBtn = makeBtn('mr-btn pri mr-lib-assign-go', '确认派发', async () => {
      const picked = stuInput.value.trim() || stuSelect.value.trim();
      if (!picked) {
        toast('请先选择或输入学员姓名', true);
        stuInput.focus?.();
        return;
      }
      doAssignBtn.disabled = true;
      try {
        await ensureDayLoaded(targetDay).catch(() => []);
        const added = await assignPassages(targetDay, picked, [passage.id], assignMode);
        if (added.length) {
          toast(`已为 ${displayStudent(picked)} 派发 P${passage.id}（${assignMode}）`);
        } else {
          toast(`${displayStudent(picked)} 今日已派发过 P${passage.id}`);
        }
        stuInput.value = '';
        opts.onAssigned?.(displayStudent(picked));
        await refreshPassageHistory();
        opts._refreshLibrary?.();
      } catch (err) {
        toast('派发失败：' + (err?.message || err), true);
      } finally {
        doAssignBtn.disabled = false;
      }
    });

    assignRow.append(stuSelect, stuInput, modeSeg, doAssignBtn);
    assignBox.append(assignHead, assignRow);

    dlgApi.body.append(titleWrap, audioBar, proseBox, aidsWrap, recordsSec, assignBox);

    // Footer actions: 复制本篇链接 (?p=N) + 派发今日晨读 (pure SVG circular icon buttons)
    const copySingleBtn = wireCopyReadingLink(
      makeIconBtn('mr-foot-icon mr-lib-modal-copy', SVG.link, null, `复制本篇链接 (?p=${passage.id})`, `复制本篇链接 (?p=${passage.id})`),
      singlePassageUrl(passage.id),
      `已复制 P${passage.id} 晨读链接`
    );
    const toggleAssignBtn = makeIconBtn('mr-foot-icon pri mr-lib-modal-assign-toggle', SVG.plus, () => {
      assignBox.hidden = !assignBox.hidden;
      if (!assignBox.hidden) (stuSelect.options?.length > 1 ? stuSelect : stuInput).focus?.();
    }, '派发今日晨读', '派发今日晨读');

    dlgApi.foot.append(copySingleBtn, toggleAssignBtn);

    async function refreshPassageHistory() {
      const allRows = await loadAllHistory(false).catch(() => []);
      if (!dlgApi.dlg.isConnected) return;
      const summary = summarizePassageHistory(allRows);
      const pEntry = summary.byPassage.get(Number(passage.id));
      const pRows = pEntry?.rows || [];

      // Populate student selector cleanly
      const students = collectStudentCandidates(targetDay, opts, summary.historicalStudents);
      const prevVal = stuSelect.value;
      stuSelect.textContent = '';
      const placeholderOpt = make('option', '', students.length ? '选择学员…' : '暂无可选学员（请在右侧输入）');
      placeholderOpt.value = '';
      stuSelect.append(placeholderOpt);
      for (const stu of students) {
        const opt = make('option', '', stu);
        opt.value = stu;
        stuSelect.append(opt);
      }
      if (prevVal && students.includes(prevVal)) stuSelect.value = prevVal;
      else if (students.length === 1) stuSelect.value = students[0];

      // Paint student records for this passage
      recordsBody.textContent = '';
      if (!pRows.length) {
        recordsBody.append(make('div', 'mr-tray-empty', '暂无学员抽查或派发记录'));
        return;
      }
      const list = make('div', 'mr-lib-rec-list');
      for (const r of pRows) {
        const isDone = r.status === 'completed';
        const rowEl = make('div', 'mr-lib-rec-row');
        const info = make('div', 'mr-lib-rec-info');
        info.append(
          make('b', '', displayStudent(r.student)),
          make('span', 'mr-lib-rec-meta', `${r.day} · ${r.mode}`),
          make('span', 'mr-status-pill' + (isDone ? ' done' : ''), isDone ? '✓ 已抽' : '待抽')
        );
        rowEl.append(info);
        if (isDone) {
          rowEl.append(makeBtn('mr-btn sm', '查看批注卡', () => {
            void openReportCardModal(r, {
              onEdit: rowToEdit => void openCheckModal(rowToEdit, {
                onSaved: () => { void refreshPassageHistory(); opts._refreshLibrary?.(); }
              }),
              onUpdated: () => { void refreshPassageHistory(); opts._refreshLibrary?.(); }
            });
          }));
        }
        list.append(rowEl);
      }
      recordsBody.append(list);
    }

    await refreshPassageHistory();
    if (opts.openAssign) (stuSelect.options?.length > 1 ? stuSelect : stuInput).focus?.();
    return dlgApi;
  }

  let libQuery = '';
  let libRenderToken = 0;

  function renderLibraryPassages(container, topbarRight, opts = {}) {
    if (!container) return;
    const token = ++libRenderToken;
    const targetDay = String(opts.day || curDay());

    container.textContent = '';

    // Mount topbar controls: Apple pill search + 复制全书总链接 + 新窗口打开学生端
    const search = make('input', 'fb-search fb-top-search mr-lib-search');
    search.type = 'search';
    search.placeholder = '搜篇号 / 标题 / TPO';
    search.setAttribute('aria-label', '搜索晨读美文');
    search.value = libQuery;

    const copyAllBtn = wireCopyReadingLink(
      makeIconBtn('mr-lib-copy-all', SVG.link, null, '复制全书晨读总链接', '复制全书晨读总链接'),
      STUDENT_READING_URL,
      '已复制全书晨读总链接'
    );

    const openStudentLink = make('a', 'wayon-icon-btn fb-icon-btn mr-lib-open-student');
    openStudentLink.href = STUDENT_READING_URL;
    openStudentLink.target = '_blank';
    openStudentLink.rel = 'noopener noreferrer';
    openStudentLink.innerHTML = SVG.external;
    openStudentLink.setAttribute('aria-label', '新窗口打开学生端晨读页');
    openStudentLink.dataset.tip = '新窗口打开学生端晨读页';
    openStudentLink.title = '新窗口打开学生端晨读页';

    if (topbarRight) {
      topbarRight.textContent = '';
      topbarRight.classList?.add('fb-search-group');
      topbarRight.setAttribute?.('role', 'search');
      topbarRight.append(search, copyAllBtn, openStudentLink);
    } else {
      const bar = make('div', 'mr-lib-topbar-fallback');
      bar.setAttribute('role', 'search');
      bar.append(search, copyAllBtn, openStudentLink);
      container.append(bar);
    }

    const statsBar = make('div', 'fb-vocab-stats mr-lib-stats');
    const grid = make('div', 'mr-lib-grid');
    container.append(statsBar, grid);

    let passages = Array.isArray(readingData?.passages) ? readingData.passages : [];
    let historySummary = summarizePassageHistory(allHistoryCache?.rows || []);
    let historyLoaded = Boolean(allHistoryCache);

    const refreshAll = async () => {
      const rows = await loadAllHistory(true).catch(() => []);
      if (token !== libRenderToken || !container.isConnected) return;
      historySummary = summarizePassageHistory(rows);
      historyLoaded = true;
      paintGrid();
    };

    const paintGrid = () => {
      if (token !== libRenderToken || !container.isConnected) return;
      libQuery = search.value;
      const filtered = filterLibraryPassages(passages, libQuery);

      // Summary bar
      statsBar.textContent = '';
      const addStat = (label, val) => {
        const s = make('span', 'fb-vocab-stat');
        s.append(document.createTextNode(label + ' '), make('b', '', String(val)));
        statsBar.append(s);
      };
      addStat('全书', `${passages.length || TOTAL_PASSAGES} 篇`);
      if (libQuery.trim()) addStat('匹配', `${filtered.length} 篇`);
      if (historyLoaded) {
        addStat('已抽过', `${historySummary.checkedPassagesCount} 篇`);
        addStat('累计抽查', `${historySummary.totalCompletedCount} 次`);
      }

      grid.textContent = '';
      if (!passages.length) {
        grid.append(make('div', 'mr-empty', '正在加载 150 篇晨读美文…'));
        return;
      }
      if (!filtered.length) {
        grid.append(make('div', 'mr-empty', '没有匹配的晨读篇目'));
        return;
      }

      const frag = document.createDocumentFragment ? document.createDocumentFragment() : grid;
      for (const p of filtered) {
        const pid = Number(p.id);
        const hist = historySummary.byPassage.get(pid);
        const card = make('article', 'mr-lib-card' + (hist?.completedCount ? ' is-checked' : ''));
        card.dataset.pid = String(pid);

        const top = make('div', 'mr-lib-card-top');
        const badges = make('div', 'mr-lib-card-badges');
        badges.append(make('span', 'mr-lib-badge', `P${pid}`));
        if (p.source) badges.append(make('span', 'mr-lib-src', p.source));
        if (hist?.completedCount) {
          badges.append(make('span', 'mr-lib-hist done', `已抽 ${hist.completedCount} 次`));
        } else if (hist?.assignedCount) {
          badges.append(make('span', 'mr-lib-hist assigned', '已派发'));
        }

        const acts = make('div', 'mr-lib-card-acts');
        const linkBtn = wireCopyReadingLink(
          makeIconBtn('mr-lib-card-link', SVG.link, null, `复制 P${pid} 晨读链接`, '复制本篇晨读链接'),
          singlePassageUrl(pid),
          `已复制 P${pid} 晨读链接`
        );
        const assignBtn = makeIconBtn('mr-lib-card-assign', SVG.plus, e => {
          e?.stopPropagation?.();
          void openLibraryPassageModal(p, { ...opts, day: targetDay, openAssign: true, _refreshLibrary: () => void refreshAll() });
        }, `派发 P${pid} 今日晨读`, '派发今日晨读');
        acts.append(linkBtn, assignBtn);

        top.append(badges, acts);

        const titleBtn = make('button', 'mr-lib-title-btn');
        titleBtn.type = 'button';
        titleBtn.append(make('span', 'mr-lib-en', p.title || `Passage ${pid}`));
        if (p.titleZh) titleBtn.append(make('span', 'mr-lib-zh', p.titleZh));
        titleBtn.onclick = e => {
          e?.stopPropagation?.();
          void openLibraryPassageModal(p, { ...opts, day: targetDay, _refreshLibrary: () => void refreshAll() });
        };

        card.onclick = e => {
          if (e?.target?.closest?.('.mr-lib-card-acts, .mr-lib-title-btn')) return;
          void openLibraryPassageModal(p, { ...opts, day: targetDay, _refreshLibrary: () => void refreshAll() });
        };

        card.append(top, titleBtn);
        frag.append(card);
      }
      if (frag !== grid) grid.append(frag);
    };

    search.oninput = search.onsearch = paintGrid;

    if (passages.length) {
      paintGrid();
    } else {
      grid.append(make('div', 'mr-loading', '正在加载 150 篇晨读美文…'));
    }

    return Promise.all([
      loadReadingData().catch(() => null),
      loadAllHistory(false).catch(() => []),
    ]).then(([data, rows]) => {
      if (token !== libRenderToken || !container.isConnected) return;
      if (data && Array.isArray(data.passages)) passages = data.passages;
      historySummary = summarizePassageHistory(rows);
      historyLoaded = true;
      paintGrid();
    });
  }

  // ---------- Live Tab Label Sync & Topbar「复制晨读链接」Mount ----------
  function updateAllTabLabels(day) {
    const d = String(day || curDay());
    document.querySelectorAll('.vq').forEach(vq => {
      const student = vq.dataset?.student;
      if (!student) return;
      const btn = vq.querySelector('.vq-tabs button[data-phase="晨读"]');
      if (btn) {
        const next = tabLabel(d, student);
        if (btn.textContent !== next) btn.textContent = next;
        const st = tabState(d, student);
        if (btn.dataset) btn.dataset.quizState = st;
        const tip = '切换至晨读抽查' + (st === 'done' ? '（今日已完成）' : st === 'pending' ? '（待抽查）' : '');
        if (btn.title !== tip) btn.title = tip;
      }
    });
  }

  // ---------- Styles (Spatial Frosted Glass + light/dark mode + 0px flush right-edge alignment) ----------
  function injectStyles() {
    if (document.getElementById('wayon-morning-reading-style')) return;
    const style = make('style');
    style.id = 'wayon-morning-reading-style';
    style.textContent = `
      .mr-sr-only{position:absolute!important;clip-path:inset(50%)!important;overflow:hidden!important;width:1px!important;height:1px!important;margin:-1px!important;padding:0!important;border:0!important;white-space:nowrap!important}
      .mr-row-link[data-copied="1"],
      .vq-bundle-share[data-copied="1"],.mr-pane-bundle[data-copied="1"],
      .mr-lib-copy-all[data-copied="1"],.mr-lib-card-link[data-copied="1"]{color:var(--done-dark,#15803D)!important;background:var(--done-bg,rgba(21,128,61,.12))!important}

      /* Inside student card 晨读 pane (flush 0px right-edge alignment matching .vq-ready:not(.vq-done)) */
      .mr-pane{width:100%;margin-top:2px;padding:0;box-sizing:border-box}
      .mr-pane-empty{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;margin-top:6px;padding:9px 9px 9px 12px;border:1px dashed var(--wayon-skin-hairline,rgba(15,23,42,.16));border-radius:var(--wayon-r-inner,12px);background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.52));box-sizing:border-box}
      .mr-pane-empty-txt{font-size:12.5px;color:var(--wayon-skin-muted,var(--muted,#636E82))}
      .mr-pane-empty .mr-empty-pick.fb-icon-btn{width:28px!important;min-width:28px!important;height:28px!important;min-height:28px!important;border-radius:999px!important}
      .mr-rows{display:flex;flex-direction:column;gap:0;width:100%;margin:0;padding:0;box-sizing:border-box}
      .mr-row,.mr-item-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;width:100%;padding:10px 0 2px 0;border:0;border-top:1px solid var(--wayon-skin-hairline,var(--line,rgba(15,23,42,.08)));border-radius:0;background:transparent;box-shadow:none;box-sizing:border-box}
      .mr-row+.mr-row,.mr-item-row+.mr-item-row{margin-top:8px}
      .mr-row.is-done,.mr-item-row.is-done{border-top-color:var(--done-border,rgba(21,128,61,.28));background:transparent}
      .mr-row-info{min-width:0;display:flex;flex-direction:column;gap:5px}
      .mr-row-title{font-size:14px;font-weight:600;color:var(--wayon-skin-ink,var(--fg,#14171F));line-height:1.35;overflow-wrap:anywhere}
      .mr-row-sub{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
      .mr-mode-pill{min-height:24px;padding:0 10px;border-radius:999px;border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.12));background:var(--wayon-skin-glass-bg,rgba(255,255,255,.72));color:var(--wayon-skin-ink-2,#3A4252);font:550 11.5px/22px inherit;cursor:pointer;transition:background-color .15s ease,border-color .15s ease,color .15s ease}
      .mr-mode-pill:hover{border-color:rgba(15,23,42,.22);background:var(--wayon-skin-glass-strong,rgba(255,255,255,.92));color:var(--wayon-skin-ink,#14171F)}
      .mr-status-pill{display:inline-flex;align-items:center;min-height:22px;padding:0 8px;border-radius:999px;font-size:11.5px;font-weight:600;background:var(--wayon-skin-accent-soft,rgba(20,23,31,.065));color:var(--wayon-skin-muted,#636E82)}
      .mr-status-pill.done{background:var(--done-bg,rgba(21,128,61,.11));color:var(--done-dark,#15803D)}
      .mr-status-pill.draft{background:var(--warning-bg,rgba(180,83,9,.10));color:var(--warning-fg,#B45309)}
      .mr-row-tally{font-size:11.5px;color:var(--wayon-skin-muted,#636E82)}
      .mr-bar-actions{display:flex;align-items:center;justify-content:flex-end;gap:6px;flex-wrap:nowrap;margin-left:auto;padding:0}
      .mr-row-acts,.mr-item-acts{display:flex;align-items:center;justify-content:flex-end;gap:6px;flex-wrap:nowrap;margin:0;padding:0}
      body.wayon-workbench[data-mode=quiz] #list .quiz .mr-bar-actions button.fb-icon-btn.wayon-icon-btn,
      body.wayon-workbench[data-mode=quiz] #list .quiz .mr-row-acts button.fb-icon-btn.wayon-icon-btn{width:34px!important;min-width:34px!important;height:34px!important;min-height:34px!important;margin:0!important;padding:0!important;border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.09))!important;border-radius:999px!important;background:var(--wayon-skin-glass-bg,rgba(255,255,255,.74))!important;box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.90)),0 1px 2px rgba(15,23,42,.04)!important}
      body.wayon-workbench[data-mode=quiz] #list .quiz .mr-bar-actions button.fb-icon-btn.wayon-icon-btn.pri,
      body.wayon-workbench[data-mode=quiz] #list .quiz .mr-row-acts button.fb-icon-btn.wayon-icon-btn.pri{background:var(--wayon-skin-cta-bg,#181C24)!important;border-color:transparent!important;color:var(--wayon-skin-cta-fg,#FFFFFF)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 4px 12px -4px rgba(15,23,42,.28)!important}
      @media(pointer:coarse){
        body.wayon-workbench[data-mode=quiz] #list .quiz .mr-bar-actions button.fb-icon-btn.wayon-icon-btn,
        body.wayon-workbench[data-mode=quiz] #list .quiz .mr-row-acts button.fb-icon-btn.wayon-icon-btn{width:38px!important;min-width:38px!important;height:38px!important;min-height:38px!important}
      }

      /* Sidebar Page「资料 › 美文」Full-Width Spatial Frosted Glass Card Grid & Reader Modal */
      .mr-lib-topbar-fallback{display:flex;align-items:center;gap:8px;margin-bottom:12px}
      .mr-lib-topbar-fallback .mr-lib-search{flex:1 1 auto;min-width:0}
      .mr-lib-open-student{text-decoration:none!important;color:var(--wayon-skin-ink-2,var(--fg))}
      .mr-lib-stats{margin:0 0 12px}
      .mr-lib-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:10px;width:100%}
      .mr-lib-card{display:flex;flex-direction:column;gap:8px;padding:13px 14px;border:1px solid var(--wayon-skin-border,rgba(255,255,255,.72));border-radius:var(--wayon-r-card,18px);background:var(--wayon-skin-glass-bg,rgba(255,255,255,.74));backdrop-filter:var(--wayon-skin-glass-blur,blur(22px) saturate(170%));-webkit-backdrop-filter:var(--wayon-skin-glass-blur,blur(22px) saturate(170%));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94)),var(--wayon-skin-shadow-panel,0 10px 32px -12px rgba(15,23,42,.08),0 2px 8px -2px rgba(15,23,42,.04));cursor:pointer;transition:border-color .16s ease,box-shadow .16s ease,background-color .16s ease,transform .14s ease;min-width:0}
      .mr-lib-card:hover{background:var(--wayon-skin-glass-strong,rgba(255,255,255,.88));border-color:rgba(15,23,42,.12);box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.96)),var(--wayon-skin-shadow-float,0 16px 44px -14px rgba(15,23,42,.11),0 4px 12px -4px rgba(15,23,42,.05))}
      .mr-lib-card.is-checked{border-color:var(--done-border,rgba(21,128,61,.28))}
      .mr-lib-card-top{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}
      .mr-lib-card-badges{display:flex;align-items:center;gap:5px;flex-wrap:wrap;min-width:0;flex:1 1 auto}
      .mr-lib-badge{display:inline-flex;align-items:center;justify-content:center;min-height:22px;padding:0 8px;border-radius:999px;background:var(--wayon-skin-accent-soft,rgba(20,23,31,.075));color:var(--wayon-skin-ink,#14171F);font-size:11.5px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
      .mr-lib-src{display:inline-flex;align-items:center;min-height:22px;padding:0 7px;border-radius:999px;background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.55));border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.07));color:var(--wayon-skin-ink-2,#3A4252);font-size:11px;font-weight:500;max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .mr-lib-hist{display:inline-flex;align-items:center;min-height:22px;padding:0 7px;border-radius:999px;font-size:11px;font-weight:600;white-space:nowrap}
      .mr-lib-hist.done{background:var(--done-bg,rgba(21,128,61,.11));color:var(--done-dark,#15803D)}
      .mr-lib-hist.assigned{background:var(--wayon-skin-accent-soft,rgba(20,23,31,.075));color:var(--wayon-skin-ink,#14171F)}
      .mr-lib-wc{font-size:11.5px;color:var(--wayon-skin-muted,#636E82);font-variant-numeric:tabular-nums}
      .mr-lib-card-acts{display:inline-flex;align-items:center;gap:5px;flex:none}
      @media(hover:hover) and (pointer:fine){
        .mr-lib-card .mr-lib-card-acts{opacity:0;transition:opacity .16s ease}
        .mr-lib-card:hover .mr-lib-card-acts,.mr-lib-card:focus-within .mr-lib-card-acts,.mr-lib-card-acts:has([data-copied="1"],[data-speaking="1"]){opacity:1}
        .mr-row .mr-row-acts,.mr-item-row .mr-item-acts{opacity:0;transition:opacity .15s ease}
        .mr-row:hover .mr-row-acts,.mr-row:focus-within .mr-row-acts,.mr-item-row:hover .mr-item-acts,.mr-item-row:focus-within .mr-item-acts,:is(.mr-row-acts,.mr-item-acts):has([data-copied="1"]){opacity:1}
        .vq-bar .mr-bar-actions,.mr-pane .mr-bar-actions{opacity:0;transition:opacity .15s ease}
        .vq-bar:hover .mr-bar-actions,.vq-bar:focus-within .mr-bar-actions,.mr-bar-actions:hover,.mr-bar-actions:focus-within,.mr-bar-actions:has([data-copied="1"]){opacity:1}
        .mr-lib-aid-item button{opacity:0;transition:opacity .14s ease}
        .mr-lib-aid-item:hover button,.mr-lib-aid-item:focus-within button{opacity:1}
      }
      .mr-lib-card-acts .fb-icon-btn.wayon-icon-btn{width:30px!important;min-width:30px!important;height:30px!important;min-height:30px!important;border-radius:999px!important}
      .mr-lib-card-acts .fb-icon-btn.wayon-icon-btn svg{width:14px!important;height:14px!important}
      @media(pointer:coarse){.mr-lib-card-acts .fb-icon-btn.wayon-icon-btn{width:36px!important;min-width:36px!important;height:36px!important;min-height:36px!important}}
      .mr-lib-title-btn{display:flex;flex-direction:column;align-items:flex-start;gap:3px;width:100%;padding:0;border:0;background:transparent;text-align:left;color:inherit;cursor:pointer;min-width:0}
      .mr-lib-en{font-size:14.5px;font-weight:650;color:var(--wayon-skin-ink,#14171F);line-height:1.38;overflow-wrap:anywhere}
      .mr-lib-zh{font-size:12.5px;color:var(--wayon-skin-muted,#636E82);line-height:1.4;overflow-wrap:anywhere}

      /* Library Passage Reader & Management Modal */
      .mr-lib-modal-head{margin-bottom:12px}
      .mr-lib-modal-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px}
      .mr-lib-modal-zh{font-size:13.5px;color:var(--wayon-skin-muted,#636E82)}
      .mr-lib-audio-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 12px;margin-bottom:12px;border-radius:var(--wayon-r-inner,12px);background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.58));border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.08))}
      .mr-lib-scrubber{flex:1 1 120px;min-width:80px;accent-color:var(--wayon-skin-ink,#14171F);cursor:pointer;margin:0}
      .mr-lib-time{font-size:12px;color:var(--wayon-skin-muted,#636E82);font-variant-numeric:tabular-nums;white-space:nowrap}
      .mr-lib-prose{margin-bottom:14px;font-size:16px;line-height:1.88}
      .mr-lib-aids{display:flex;flex-direction:column;gap:8px;margin-bottom:14px}
      .mr-lib-aid{border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.08));border-radius:var(--wayon-r-inner,12px);background:var(--wayon-skin-glass-bg,rgba(255,255,255,.74));overflow:hidden}
      .mr-lib-aid-sum{list-style:none;cursor:pointer;display:flex;align-items:center;gap:6px;padding:10px 13px;font-size:13.5px;font-weight:650;color:var(--wayon-skin-ink,#14171F)}
      .mr-lib-aid-sum::-webkit-details-marker{display:none}
      .mr-lib-aid-sum::before{content:"▸";color:var(--wayon-skin-muted,#636E82);font-size:12px}
      .mr-lib-aid[open]>.mr-lib-aid-sum::before{content:"▾"}
      .mr-lib-aid-body{padding:0 13px 12px;border-top:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.07));font-size:13.5px;line-height:1.7;color:var(--wayon-skin-ink-2,#3A4252)}
      .mr-lib-aid-tr p,.mr-lib-aid-notes p{margin:8px 0 0}
      .mr-lib-aid-list{display:flex;flex-direction:column;gap:6px;margin-top:8px}
      .mr-lib-aid-item{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;padding:8px 10px;border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.08));border-radius:10px;background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.55));color:var(--wayon-skin-ink,#14171F);font:inherit;text-align:left;cursor:pointer;transition:border-color .14s ease,background-color .14s ease}
      .mr-lib-aid-item:hover{border-color:rgba(15,23,42,.20);background:var(--wayon-skin-glass-strong,rgba(255,255,255,.90))}
      .mr-lib-aid-item-main{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 8px;min-width:0}
      .mr-lib-aid-ipa{font-size:12px;color:var(--wayon-skin-muted,#636E82)}
      .mr-lib-aid-pos{font-size:11.5px;font-style:italic;color:var(--wayon-skin-ink-2,#3A4252);font-weight:600}
      .mr-lib-aid-zh{font-size:13px;color:var(--wayon-skin-ink-2,#3A4252)}
      .mr-lib-records{margin-bottom:14px}
      .mr-lib-rec-list{display:flex;flex-direction:column;gap:6px}
      .mr-lib-rec-row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:8px 10px;border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.08));border-radius:10px;background:var(--wayon-skin-glass-bg,rgba(255,255,255,.72))}
      .mr-lib-rec-info{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px}
      .mr-lib-rec-meta{font-size:12px;color:var(--wayon-skin-muted,#636E82);font-variant-numeric:tabular-nums}
      .mr-lib-assign-box{padding:12px 14px;border-radius:var(--wayon-r-card,18px);background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.60));border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.10))}
      .mr-lib-assign-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
      .mr-lib-stu-select{flex:1 1 150px;min-width:130px}
      .mr-lib-stu-input{flex:1 1 130px;min-width:120px}

      /* Native <dialog> modals — Spatial Frosted Glass */
      dialog.mr-dialog{padding:0;border:1px solid var(--wayon-skin-border,rgba(255,255,255,.72));border-radius:var(--wayon-r-panel,22px);background:var(--wayon-skin-glass-strong,rgba(244,246,250,.88));backdrop-filter:blur(26px) saturate(180%);-webkit-backdrop-filter:blur(26px) saturate(180%);color:var(--wayon-skin-ink,#14171F);box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94)),0 24px 72px -12px rgba(15,23,42,.22),0 4px 16px rgba(15,23,42,.08);width:min(780px,calc(100vw - 24px));max-height:min(90dvh,900px);margin:auto;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC",sans-serif}
      dialog.mr-dialog[open]{display:flex;flex-direction:column}
      dialog.mr-dialog.mr-card-dialog,.mr-card-dialog{width:min(740px,calc(100vw - 24px))}
      dialog.mr-dialog:modal{overscroll-behavior:contain}
      dialog.mr-dialog::backdrop{background:rgba(15,23,42,.28);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);overflow:hidden;overscroll-behavior:contain}
      .mr-dlg-shell{display:flex;flex-direction:column;min-height:0;max-height:inherit;width:100%}
      .mr-dlg-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:10px 12px 0;padding:10px 14px;border:1px solid var(--wayon-skin-border,rgba(255,255,255,.72));border-radius:var(--wayon-r-bar,18px);background:var(--wayon-skin-glass-bg,rgba(255,255,255,.74));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94)),var(--wayon-skin-shadow-panel,0 8px 24px -10px rgba(15,23,42,.08));flex:none}
      .mr-dlg-title{margin:0 auto 0 0;font-size:16px;font-weight:700;letter-spacing:-.015em;line-height:1.3;color:var(--wayon-skin-ink,#14171F)}
      .mr-dlg-head-right{display:flex;align-items:center;gap:6px;margin-left:auto;padding-left:10px;border-left:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.09))}
      .mr-dlg-body{padding:14px 16px;overflow:auto;overscroll-behavior:contain;flex:1 1 auto;min-height:0}
      .mr-dlg-foot{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;padding:10px 16px;background:var(--wayon-skin-glass-bg,rgba(255,255,255,.74));border-top:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.075));flex:none}
      .mr-foot-meta{margin-right:auto;font-size:12.5px;color:var(--wayon-skin-muted,#636E82)}
      .mr-dlg-head .fb-icon-btn.wayon-icon-btn,
      .mr-dlg-foot .fb-icon-btn.wayon-icon-btn.mr-foot-icon,
      .mr-hist-acts .fb-icon-btn.wayon-icon-btn.mr-foot-icon{
        display:inline-flex;align-items:center;justify-content:center;flex:none;
        width:34px!important;min-width:34px!important;height:34px!important;min-height:34px!important;padding:0!important;margin:0!important;
        border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.10))!important;border-radius:999px!important;
        background:var(--wayon-skin-glass-bg,rgba(255,255,255,.78))!important;box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.92)),0 1px 3px rgba(15,23,42,.05)!important;
        color:var(--wayon-skin-ink,#14171F)!important;cursor:pointer;
        transition:background-color .15s,border-color .15s,color .15s,box-shadow .15s,opacity .15s,transform .12s cubic-bezier(.23,1,.32,1)
      }
      .mr-dlg-head .fb-icon-btn.wayon-icon-btn svg,
      .mr-dlg-foot .fb-icon-btn.wayon-icon-btn.mr-foot-icon svg,
      .mr-hist-acts .fb-icon-btn.wayon-icon-btn.mr-foot-icon svg{display:block!important;width:15.5px!important;height:15.5px!important;pointer-events:none}
      .mr-dlg-head .fb-icon-btn.wayon-icon-btn:hover:not(:disabled),
      .mr-dlg-foot .fb-icon-btn.wayon-icon-btn.mr-foot-icon:hover:not(:disabled),
      .mr-hist-acts .fb-icon-btn.wayon-icon-btn.mr-foot-icon:hover:not(:disabled){background:var(--wayon-skin-glass-strong,rgba(255,255,255,.96))!important;border-color:rgba(15,23,42,.16)!important}
      .mr-dlg-foot .fb-icon-btn.wayon-icon-btn.mr-foot-icon:disabled,
      .mr-hist-acts .fb-icon-btn.wayon-icon-btn.mr-foot-icon:disabled{opacity:.48;cursor:default}
      .mr-dlg-foot .fb-icon-btn.wayon-icon-btn.mr-foot-icon.pri,
      .mr-hist-acts .fb-icon-btn.wayon-icon-btn.mr-foot-icon.pri{
        background:var(--wayon-skin-cta-bg,#181C24)!important;border-color:transparent!important;
        color:var(--wayon-skin-cta-fg,#FFFFFF)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 4px 12px -4px rgba(15,23,42,.28)!important
      }
      .mr-dlg-foot .fb-icon-btn.wayon-icon-btn.mr-foot-icon.pri:hover:not(:disabled),
      .mr-hist-acts .fb-icon-btn.wayon-icon-btn.mr-foot-icon.pri:hover:not(:disabled){background:var(--wayon-skin-cta-hover,#252B37)!important}
      .mr-dlg-foot .fb-icon-btn.wayon-icon-btn.mr-foot-icon.is-done,
      .mr-dlg-foot .fb-icon-btn.wayon-icon-btn.mr-foot-icon[data-copied="1"]{
        background:var(--done-bg,rgba(21,128,61,.12))!important;
        border-color:var(--done-border,rgba(21,128,61,.28))!important;
        color:var(--done-dark,#15803D)!important;box-shadow:none!important
      }
      @media(pointer:coarse){
        .mr-dlg-foot .fb-icon-btn.wayon-icon-btn.mr-foot-icon,
        .mr-hist-acts .fb-icon-btn.wayon-icon-btn.mr-foot-icon{width:38px!important;min-width:38px!important;height:38px!important;min-height:38px!important}
      }

      /* Buttons & pills inside modals */
      .mr-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:34px;height:34px;padding:0 14px;border-radius:999px;border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.10));background:var(--wayon-skin-glass-bg,rgba(255,255,255,.78));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.92));color:var(--wayon-skin-ink,#14171F);font:550 13px/1 inherit;cursor:pointer;white-space:nowrap;transition:background-color .15s,border-color .15s,opacity .15s,transform .12s cubic-bezier(.23,1,.32,1)}
      .mr-btn:hover:not(:disabled){background:var(--wayon-skin-glass-strong,rgba(255,255,255,.96));border-color:rgba(15,23,42,.16)}
      .mr-btn:active:not(:disabled),.mr-head-pill:active,.mr-mode-pill:active{transform:scale(.96)}
      .mr-btn:disabled{opacity:.48;cursor:default}
      .mr-btn.sm{min-height:30px;height:30px;padding:0 12px;font-size:12.5px;border-radius:999px}
      .mr-btn.pri{background:var(--wayon-skin-cta-bg,#181C24);border-color:transparent;color:var(--wayon-skin-cta-fg,#FFFFFF);font-weight:600;box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 4px 12px -4px rgba(15,23,42,.26)}
      .mr-btn.pri:hover:not(:disabled){background:var(--wayon-skin-cta-hover,#252B37);border-color:transparent}
      .mr-btn.danger{color:var(--bad-dark,#DC2626);border-color:rgba(220,38,38,.26);background:rgba(220,38,38,.06);box-shadow:none}
      .mr-btn.danger:hover:not(:disabled){background:rgba(220,38,38,.12)}
      .mr-btn.is-done,.mr-btn[data-copied="1"]{background:rgba(21,128,61,.12);border-color:rgba(21,128,61,.28);color:#15803D;box-shadow:none}
      .mr-ic{display:inline-flex;align-items:center;justify-content:center;flex:none}
      .mr-ic svg{width:15px;height:15px}
      .mr-head-pill{display:inline-flex;align-items:center;gap:4px;min-height:30px;height:30px;padding:0 12px;border-radius:999px;border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.10));background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.58));color:var(--wayon-skin-ink-2,#3A4252);font:550 12.5px/1 inherit;cursor:pointer;transition:background-color .15s,border-color .15s,color .15s,transform .12s cubic-bezier(.23,1,.32,1)}
      .mr-head-pill.on{background:var(--wayon-skin-cta-bg,#181C24);border-color:transparent;color:var(--wayon-skin-cta-fg,#FFFFFF);box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 3px 10px -3px rgba(15,23,42,.24)}
      :is(.mr-btn.pri,.mr-head-pill.on,.mr-foot-icon.pri,.mr-bar-actions .fb-icon-btn.pri,.mr-row-acts .fb-icon-btn.pri) svg[stroke]:not([stroke="none"]),
      :is(.mr-btn.pri,.mr-head-pill.on,.mr-foot-icon.pri,.mr-bar-actions .fb-icon-btn.pri,.mr-row-acts .fb-icon-btn.pri) svg:not([stroke="none"]) [stroke]:not([stroke="none"]){stroke:currentColor}
      :is(.mr-btn.pri,.mr-head-pill.on,.mr-foot-icon.pri,.mr-bar-actions .fb-icon-btn.pri,.mr-row-acts .fb-icon-btn.pri) svg[fill]:not([fill="none"]),
      :is(.mr-btn.pri,.mr-head-pill.on,.mr-foot-icon.pri,.mr-bar-actions .fb-icon-btn.pri,.mr-row-acts .fb-icon-btn.pri) svg [fill]:not([fill="none"]):not([fill-opacity]){fill:currentColor}
      :is(.mr-btn.pri,.mr-head-pill.on,.mr-foot-icon.pri,.mr-bar-actions .fb-icon-btn.pri,.mr-row-acts .fb-icon-btn.pri) svg [fill-opacity]{fill:currentColor}
      .mr-loading,.mr-empty{padding:24px 12px;text-align:center;color:var(--wayon-skin-muted,#636E82);font-size:13.5px}

      /* Passage picker */
      .mr-rec-banner{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 14px;margin-bottom:12px;border-radius:var(--wayon-r-card,18px);background:var(--wayon-skin-glass-bg,rgba(255,255,255,.74));border:1px solid var(--wayon-skin-border,rgba(255,255,255,.72));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94)),var(--wayon-skin-shadow-panel,0 8px 24px -12px rgba(15,23,42,.08))}
      .mr-rec-info{min-width:0;flex:1 1 220px}
      .mr-rec-eyebrow{font-size:11.5px;font-weight:650;color:var(--wayon-skin-muted,#636E82);margin-bottom:2px}
      .mr-rec-title{font-size:14.5px;font-weight:650;color:var(--wayon-skin-ink,#14171F);line-height:1.35}
      .mr-rec-sub{font-size:12px;color:var(--wayon-skin-muted,#636E82);margin-top:2px}
      .mr-picker-controls{display:flex;align-items:center;gap:10px;margin-bottom:10px;flex-wrap:wrap;padding:8px 10px;border-radius:var(--wayon-r-bar,18px);background:var(--wayon-skin-glass-bg,rgba(255,255,255,.74));border:1px solid var(--wayon-skin-border,rgba(255,255,255,.72));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94)),var(--wayon-skin-shadow-panel,0 6px 20px -10px rgba(15,23,42,.06))}
      .mr-seg{display:inline-flex;gap:2px;padding:3px;border-radius:999px;background:rgba(15,23,42,.05);border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.06))}
      .mr-seg-btn{position:relative;min-height:28px;height:28px;padding:0 12px;border:0;border-radius:999px;background:transparent;color:var(--wayon-skin-muted,#636E82);font:550 12.5px/1 inherit;cursor:pointer;transition:background-color .15s ease,color .15s ease,box-shadow .15s ease}
      .mr-seg-btn::after{content:none;display:none}
      .mr-seg-btn.on{background:rgba(255,255,255,.94);color:var(--wayon-skin-ink,#14171F);font-weight:650;box-shadow:0 1px 3px rgba(15,23,42,.10)}
      .mr-search{flex:1 1 200px;min-width:0;height:34px;padding:0 14px;border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.10));border-radius:999px;background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.64));color:var(--wayon-skin-ink,#14171F);font:inherit;font-size:13px;transition:border-color .15s ease,background-color .15s ease,box-shadow .15s ease}
      .mr-search:focus{outline:none;border-color:var(--wayon-skin-ink,#14171F);background:var(--wayon-skin-glass-strong,rgba(255,255,255,.96));box-shadow:0 0 0 3px var(--wayon-skin-accent-soft,rgba(20,23,31,.075))}
      .mr-picker-list{display:flex;flex-direction:column;gap:0;max-height:48dvh;overflow:auto;overscroll-behavior:contain;padding:4px;border-radius:var(--wayon-r-card,18px);background:var(--wayon-skin-glass-bg,rgba(255,255,255,.74));border:1px solid var(--wayon-skin-border,rgba(255,255,255,.72));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94)),var(--wayon-skin-shadow-panel,0 8px 24px -12px rgba(15,23,42,.08))}
      .mr-pick-row{display:grid;grid-template-columns:20px 44px minmax(0,1fr) auto;gap:8px;align-items:center;padding:9px 12px;border:0;border-bottom:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.065));border-radius:10px;background:transparent;cursor:pointer;transition:background-color .13s ease}
      .mr-pick-row:last-child{border-bottom:0}
      .mr-pick-row:hover:not(.is-today){background:var(--wayon-skin-accent-soft,rgba(20,23,31,.045))}
      .mr-pick-row.is-sel{background:var(--wayon-skin-accent-soft,rgba(20,23,31,.075))!important;box-shadow:inset 3px 0 0 var(--wayon-skin-ink,#14171F)}
      .mr-pick-row.is-today{opacity:.66;cursor:default}
      .mr-pick-row input{width:17px;height:17px;margin:0;accent-color:var(--wayon-skin-cta-bg,#181C24)}
      .mr-pick-no{font-size:12.5px;font-weight:700;color:var(--wayon-skin-ink-2,#3A4252);font-variant-numeric:tabular-nums}
      .mr-pick-main{min-width:0}
      .mr-pick-en{font-size:13.5px;font-weight:600;color:var(--wayon-skin-ink,#14171F);line-height:1.35}
      .mr-pick-zh{font-size:11.5px;color:var(--wayon-skin-muted,#636E82);margin-top:1px}
      .mr-pill{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600;white-space:nowrap}
      .mr-pill.today{background:var(--wayon-skin-accent-soft,rgba(20,23,31,.08));color:var(--wayon-skin-ink,#14171F)}
      .mr-pill.done{background:var(--done-bg,rgba(21,128,61,.11));color:var(--done-dark,#15803D)}

      /* Live Check Modal */
      .mr-check-title{margin-bottom:8px}
      .mr-check-en{font-size:16px;font-weight:700;color:var(--wayon-skin-ink,#14171F);line-height:1.35}
      .mr-check-zh{font-size:12.5px;color:var(--wayon-skin-muted,#636E82);margin-top:2px}
      .mr-hint-bar{padding:7px 11px;margin-bottom:10px;border-radius:10px;background:var(--wayon-skin-accent-soft,rgba(20,23,31,.055));color:var(--wayon-skin-muted,#636E82);font-size:12px;line-height:1.45}
      .mr-hint-bar.is-active{background:rgba(20,23,31,.09);color:var(--wayon-skin-ink,#14171F);font-weight:580}
      .mr-passage-wrap{position:relative;margin-bottom:14px}
      .mr-passage-box{padding:18px 22px;border:1px solid var(--wayon-skin-border,rgba(255,255,255,.72));border-radius:var(--wayon-r-card,18px);background:var(--wayon-skin-glass-strong,rgba(255,255,255,.88));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94)),var(--wayon-skin-shadow-panel,0 8px 24px -12px rgba(15,23,42,.08));font-size:17px;line-height:1.95;color:var(--wayon-skin-ink,#14171F);user-select:text;-webkit-user-select:text}
      .mr-para{margin:0 0 12px}.mr-para:last-child{margin-bottom:0}
      .mr-w{cursor:pointer;border-radius:4px;padding:1px 1px;transition:background-color .12s,color .12s}
      @media(hover:hover){.mr-w[data-interactive="1"]:hover{background:rgba(20,23,31,.08)}}
      .mr-w.mr-word-note{background:rgba(245,158,11,.15);border-bottom:2px solid #d97706;border-radius:3px 3px 0 0}
      .mr-w.mr-word-bad{background:#fee4e2!important;color:#b42318!important;font-weight:600;padding:1px 4px;border-radius:5px}
      .mr-w.mr-word-bad.mr-word-note{box-shadow:inset 0 -2px 0 #d97706}
      .mr-w.mr-word-anchor{outline:2px solid var(--wayon-skin-ink,#14171F);outline-offset:1px;background:rgba(20,23,31,.09)}
      .mr-ann-badge{display:inline-flex;align-items:center;justify-content:center;border:0;background:transparent;padding:0 1px;margin:0 1px;color:#b45309;font:700 12px/1 inherit;vertical-align:super;cursor:pointer;user-select:none}
      .mr-ann-badge:hover{transform:scale(1.15)}
      .mr-ann-badge-static{display:inline;margin-left:1px;color:#b45309;font-size:11px;font-weight:700;vertical-align:super}

      /* Floating annotation composer popover */
      .mr-popover{position:absolute;z-index:20;left:12px;top:12px;width:min(340px,calc(100% - 24px));padding:12px;border-radius:var(--wayon-r-card,18px);background:var(--wayon-skin-glass-strong,rgba(255,255,255,.92));backdrop-filter:blur(22px) saturate(170%);-webkit-backdrop-filter:blur(22px) saturate(170%);border:1px solid var(--wayon-skin-border,rgba(255,255,255,.78));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.96)),0 18px 40px -10px rgba(15,23,42,.20)}
      .mr-pop-head{display:flex;flex-direction:column;gap:2px;margin-bottom:8px}
      .mr-pop-label{font-size:12.5px;font-weight:700;color:var(--wayon-skin-ink,#14171F)}
      .mr-pop-excerpt{font-size:12px;color:#b45309;overflow-wrap:anywhere}
      .mr-pop-ta{width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.12));border-radius:10px;background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.64));color:var(--wayon-skin-ink,#14171F);font:inherit;font-size:13.5px;resize:vertical;min-height:64px}
      .mr-pop-actions{display:flex;align-items:center;justify-content:flex-end;gap:6px;margin-top:8px}
      .mr-pop-actions .mr-pop-del{margin-right:auto}

      /* Trays */
      .mr-tray{margin-bottom:14px}
      .mr-tray-head{display:block;font-size:13px;font-weight:650;color:var(--wayon-skin-ink,#14171F);margin-bottom:6px}
      .mr-tray-empty{font-size:12.5px;color:var(--wayon-skin-muted,#636E82);padding:4px 0}
      .mr-pron-chips{display:flex;flex-wrap:wrap;gap:6px}
      .mr-pron-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 6px 5px 10px;border-radius:10px;background:#fff5f4;border:1px solid #f5c6c2;color:#b42318}
      .mr-pron-chip-txt{display:flex;flex-direction:column;gap:1px}
      .mr-pron-chip-txt b{font-size:13.5px;line-height:1.2}
      .mr-pron-chip-txt .mr-ipa{font-size:11px;color:#636E82}
      .mr-mini-spk{display:inline-flex;align-items:center;gap:2px;min-height:24px;padding:0 6px;border-radius:7px;border:1px solid rgba(180,35,24,.2);background:rgba(255,255,255,.75);color:#b42318;font:600 11px/1 inherit;cursor:pointer}
      .mr-mini-spk .mr-ic svg{width:12px;height:12px}
      .mr-chip-del.fb-icon-btn{width:24px!important;min-width:24px!important;height:24px!important;min-height:24px!important;color:#b42318}
      .mr-chip-del.fb-icon-btn svg{width:13px;height:13px}
      .mr-ann-list{display:flex;flex-direction:column;gap:6px}
      .mr-ann-item{display:grid;grid-template-columns:22px minmax(0,1fr) auto;gap:8px;align-items:start;padding:8px 10px;border-radius:10px;background:color-mix(in srgb,#f59e0b 9%,var(--card,#fff));border:1px solid color-mix(in srgb,#f59e0b 28%,transparent)}
      .mr-ann-num{font-weight:700;color:#b45309;font-size:13px;line-height:1.4}
      .mr-ann-content{min-width:0;cursor:pointer}
      .mr-ann-excerpt{font-size:12px;color:#92400e;margin-bottom:2px;overflow-wrap:anywhere}
      .mr-ann-comment{font-size:13px;color:var(--wayon-skin-ink,#14171F);line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}
      .mr-ann-acts{display:flex;gap:4px}
      .mr-ann-acts .fb-icon-btn{width:28px!important;min-width:28px!important;height:28px!important;min-height:28px!important}
      .mr-textarea{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.12));border-radius:var(--wayon-r-inner,12px);background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.64));color:var(--wayon-skin-ink,#14171F);font:inherit;font-size:13.5px;resize:vertical;min-height:62px}

      /* Wide Editorial Report Card (ZERO buttons inside; clean Apple sans-serif matching live check modal!) */
      .mr-card-frame{background:var(--wayon-skin-glass-subtle,rgba(235,240,246,.72));padding:14px;border-radius:var(--wayon-r-card,18px);display:flex;justify-content:center}
      .mr-report-card{width:100%;max-width:680px;background:#ffffff;color:#14171F;border-radius:18px;overflow:hidden;box-shadow:0 8px 28px -8px rgba(15,23,42,.10);font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Helvetica Neue",sans-serif}
      .mr-card-banner{background:#f5f5f7;color:#18181b;padding:20px 28px 18px;border-bottom:1px solid rgba(15,23,42,.07);display:flex;align-items:flex-start;justify-content:flex-start}
      .mr-card-student{font-size:24px;font-weight:700;color:#14171F;line-height:1.25;letter-spacing:-.015em}
      .mr-card-pill{display:inline-flex;align-items:center;margin-top:8px;padding:4px 11px;border-radius:999px;background:rgba(15,23,42,.06);color:#3a4252;font-size:12px;font-weight:500}
      .mr-card-body{padding:20px 28px 18px}
      .mr-card-title-block{padding-bottom:10px;margin-bottom:14px;border-bottom:1px solid #eef0f4}
      .mr-card-title-en{font-size:17px;font-weight:700;color:#14171F;line-height:1.35}
      .mr-card-title-zh{font-size:12.5px;color:#636E82;margin-top:3px}
      .mr-card-passage{padding:16px 18px;border-radius:14px;background:#f8f9fb;border:1px solid rgba(15,23,42,.08);font-size:16px;line-height:1.9;color:#14171F;margin-bottom:16px}
      .mr-card-passage .mr-w{cursor:default;padding:0}
      .mr-card-passage .mr-w.mr-word-bad{padding:1px 4px;border-radius:5px;background:#fee4e2!important;color:#b42318!important;font-weight:600}
      .mr-card-sec{margin-top:16px}
      .mr-card-sec-head{display:flex;align-items:center;gap:7px;font-size:14px;font-weight:700;color:#14171F;margin-bottom:10px}
      .mr-dot{width:7px;height:7px;border-radius:50%;flex:none}
      .mr-dot.bad{background:#dc2626}.mr-dot.note{background:#d97706}.mr-dot.blue{background:#181C24}
      .mr-card-pron-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
      .mr-card-pron-list.is-single{grid-template-columns:1fr}
      .mr-card-pron-row{display:flex;flex-direction:column;gap:3px;padding:8px 11px;border-radius:10px;background:#fff5f4;border:1px solid #f9d5d2;min-width:0}
      .mr-card-pron-w{font-size:14px;font-weight:700;color:#b42318;overflow-wrap:anywhere}
      .mr-card-pron-ipa{font-size:12px;color:#636E82;overflow-wrap:anywhere}
      @media(max-width:520px){
        .mr-card-banner{padding:16px 18px 14px}
        .mr-card-body{padding:16px 18px 14px}
        .mr-card-passage{padding:13px 14px;font-size:15px;line-height:1.85}
        .mr-card-pron-list{grid-template-columns:1fr}
      }
      .mr-card-ann-list{display:flex;flex-direction:column;gap:7px}
      .mr-card-ann-item{display:grid;grid-template-columns:20px minmax(0,1fr);gap:6px;padding:9px 11px;border-radius:10px;background:#fffbeb;border:1px solid #fde68a}
      .mr-card-ann-no{font-size:13px;font-weight:700;color:#b45309;line-height:1.4}
      .mr-card-ann-ex{font-size:12px;font-weight:500;color:#78350f;margin-bottom:3px;overflow-wrap:anywhere}
      .mr-card-ann-cmt{font-size:12.5px;color:#14171F;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}
      .mr-card-overall{padding:10px 12px;border-radius:10px;background:#f4f6fa;border:1px solid rgba(15,23,42,.08);font-size:13px;line-height:1.6;color:#14171F;white-space:pre-wrap;overflow-wrap:anywhere}
      .mr-card-footer{padding:11px 16px;background:#f5f5f7;border-top:1px solid rgba(15,23,42,.06);color:#636E82;font-size:11.5px;text-align:center}

      /* History modal */
      .mr-hist-list{display:flex;flex-direction:column;gap:6px}
      .mr-hist-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 12px;border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.08));border-radius:var(--wayon-r-inner,12px);background:var(--wayon-skin-glass-bg,rgba(255,255,255,.74));box-shadow:inset 0 1px 0 rgba(255,255,255,.75)}
      .mr-hist-info{min-width:0;flex:1 1 220px}
      .mr-hist-title{font-size:14px;font-weight:600;color:var(--wayon-skin-ink,#14171F)}
      .mr-hist-meta{font-size:12px;color:var(--wayon-skin-muted,#636E82);margin-top:2px}
      .mr-hist-acts{display:flex;gap:6px;flex:none}

      /* Dark mode adjustments for Spatial Frosted Glass (dual-mode: system dark & explicit data-theme="dark") */
      @media(prefers-color-scheme:dark){
        :root:not([data-theme="light"]) .mr-pane-empty{border-color:rgba(255,255,255,.14);background:rgba(24,29,39,.56)}
        :root:not([data-theme="light"]) .mr-row,:root:not([data-theme="light"]) .mr-item-row{border-top-color:rgba(255,255,255,.085)}
        :root:not([data-theme="light"]) .mr-mode-pill{background:rgba(255,255,255,.07);border-color:rgba(255,255,255,.12);color:#C8D1DF}
        :root:not([data-theme="light"]) .mr-mode-pill:hover{background:rgba(255,255,255,.13);color:#F2F5F9}
        :root:not([data-theme="light"]) .mr-status-pill{background:rgba(232,238,248,.09);color:#C8D1DF}
        :root:not([data-theme="light"]) .mr-status-pill.done,:root:not([data-theme="light"]) .mr-lib-hist.done,:root:not([data-theme="light"]) .mr-pill.done{background:rgba(74,222,128,.14);color:#4ADE80}
        :root:not([data-theme="light"]) body.wayon-workbench[data-mode=quiz] #list .quiz .mr-bar-actions button.fb-icon-btn.wayon-icon-btn,
        :root:not([data-theme="light"]) body.wayon-workbench[data-mode=quiz] #list .quiz .mr-row-acts button.fb-icon-btn.wayon-icon-btn{background:rgba(255,255,255,.08)!important;border-color:rgba(255,255,255,.12)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.10)!important;color:#F2F5F9!important}
        :root:not([data-theme="light"]) body.wayon-workbench[data-mode=quiz] #list .quiz .mr-bar-actions button.fb-icon-btn.wayon-icon-btn.pri,
        :root:not([data-theme="light"]) body.wayon-workbench[data-mode=quiz] #list .quiz .mr-row-acts button.fb-icon-btn.wayon-icon-btn.pri{background:#F2F5F9!important;border-color:transparent!important;color:#11151D!important}
        :root:not([data-theme="light"]) .mr-lib-card,:root:not([data-theme="light"]) .mr-lib-aid,:root:not([data-theme="light"]) .mr-lib-rec-row,:root:not([data-theme="light"]) .mr-lib-assign-box{background:rgba(24,29,39,.76);border-color:rgba(255,255,255,.10);box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 10px 28px -12px rgba(0,0,0,.45)}
        :root:not([data-theme="light"]) .mr-lib-card:hover{background:rgba(31,38,50,.88);border-color:rgba(255,255,255,.16)}
        :root:not([data-theme="light"]) .mr-lib-src,:root:not([data-theme="light"]) .mr-lib-audio-bar,:root:not([data-theme="light"]) .mr-lib-aid-item{background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.10);color:#C8D1DF}
        :root:not([data-theme="light"]) .mr-lib-badge,:root:not([data-theme="light"]) .mr-lib-hist.assigned,:root:not([data-theme="light"]) .mr-pill.today,:root:not([data-theme="light"]) .mr-hint-bar.is-active{background:rgba(232,238,248,.12);color:#E8EEF8}
        :root:not([data-theme="light"]) .mr-lib-en,:root:not([data-theme="light"]) .mr-lib-aid-sum,:root:not([data-theme="light"]) .mr-pick-en,:root:not([data-theme="light"]) .mr-hist-title,:root:not([data-theme="light"]) .mr-rec-title,:root:not([data-theme="light"]) .mr-check-en,:root:not([data-theme="light"]) .mr-tray-head{color:#F2F5F9}
        :root:not([data-theme="light"]) .mr-lib-aid-pos,:root:not([data-theme="light"]) .mr-pick-no,:root:not([data-theme="light"]) .mr-rec-eyebrow,:root:not([data-theme="light"]) .mr-lib-aid-sum::before{color:#C8D1DF}
        :root:not([data-theme="light"]) .mr-pron-chip{background:rgba(248,113,113,.15);border-color:rgba(248,113,113,.32);color:#FCA5A5}
        :root:not([data-theme="light"]) .mr-pron-chip-txt .mr-ipa{color:#C8D1DF}
        :root:not([data-theme="light"]) .mr-mini-spk{background:rgba(255,255,255,.08);border-color:rgba(252,165,165,.30);color:#FCA5A5}
        :root:not([data-theme="light"]) .mr-ann-excerpt,:root:not([data-theme="light"]) .mr-ann-badge,:root:not([data-theme="light"]) .mr-ann-num,:root:not([data-theme="light"]) .mr-pop-excerpt{color:#FCD34D}
        :root:not([data-theme="light"]) dialog.mr-dialog{background:rgba(18,22,30,.90);color:#F2F5F9;border-color:rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.13),0 24px 72px rgba(0,0,0,.62)}
        :root:not([data-theme="light"]) .mr-dlg-head,:root:not([data-theme="light"]) .mr-dlg-foot,:root:not([data-theme="light"]) .mr-rec-banner,:root:not([data-theme="light"]) .mr-picker-controls,:root:not([data-theme="light"]) .mr-picker-list,:root:not([data-theme="light"]) .mr-passage-box,:root:not([data-theme="light"]) .mr-popover{background:rgba(28,34,46,.86);border-color:rgba(255,255,255,.10);box-shadow:inset 0 1px 0 rgba(255,255,255,.12);color:#F2F5F9}
        :root:not([data-theme="light"]) .mr-dlg-head-right{border-left-color:rgba(255,255,255,.12)}
        :root:not([data-theme="light"]) .mr-dlg-title{color:#F2F5F9}
        :root:not([data-theme="light"]) .mr-dlg-head .fb-icon-btn.wayon-icon-btn,
        :root:not([data-theme="light"]) .mr-dlg-foot .fb-icon-btn.wayon-icon-btn.mr-foot-icon,
        :root:not([data-theme="light"]) .mr-hist-acts .fb-icon-btn.wayon-icon-btn.mr-foot-icon{background:rgba(255,255,255,.08)!important;border-color:rgba(255,255,255,.12)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.10)!important;color:#F2F5F9!important}
        :root:not([data-theme="light"]) .mr-dlg-foot .fb-icon-btn.wayon-icon-btn.mr-foot-icon.pri,
        :root:not([data-theme="light"]) .mr-hist-acts .fb-icon-btn.wayon-icon-btn.mr-foot-icon.pri{background:#F2F5F9!important;border-color:transparent!important;color:#11151D!important}
        :root:not([data-theme="light"]) .mr-seg{background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.10)}
        :root:not([data-theme="light"]) .mr-seg-btn{color:#9BA7BC}
        :root:not([data-theme="light"]) .mr-seg-btn.on{background:rgba(255,255,255,.15);color:#F2F5F9;box-shadow:0 1px 3px rgba(0,0,0,.35)}
        :root:not([data-theme="light"]) .mr-pick-row{border-bottom-color:rgba(255,255,255,.075)}
        :root:not([data-theme="light"]) .mr-hist-row{background:rgba(28,34,46,.76);border-color:rgba(255,255,255,.09);box-shadow:inset 0 1px 0 rgba(255,255,255,.09)}
        :root:not([data-theme="light"]) .mr-pick-row:hover:not(.is-today){background:rgba(232,238,248,.07)}
        :root:not([data-theme="light"]) .mr-pick-row.is-sel{background:rgba(232,238,248,.11)!important;box-shadow:inset 3px 0 0 #E8EEF8}
        :root:not([data-theme="light"]) .mr-search,:root:not([data-theme="light"]) .mr-pop-ta,:root:not([data-theme="light"]) .mr-textarea{background:rgba(15,19,27,.62);color:#F2F5F9;border-color:rgba(255,255,255,.14)}
        :root:not([data-theme="light"]) .mr-search:focus,:root:not([data-theme="light"]) .mr-pop-ta:focus,:root:not([data-theme="light"]) .mr-textarea:focus{background:rgba(20,25,35,.90);border-color:#E8EEF8;box-shadow:0 0 0 3px rgba(232,238,248,.12)}
        :root:not([data-theme="light"]) .mr-btn,:root:not([data-theme="light"]) .mr-head-pill{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.09);color:#F2F5F9}
        :root:not([data-theme="light"]) .mr-btn:hover:not(:disabled){background:rgba(255,255,255,.14)}
        :root:not([data-theme="light"]) .mr-btn.pri,:root:not([data-theme="light"]) .mr-head-pill.on{background:#F2F5F9;border-color:transparent;color:#11151D;box-shadow:0 2px 10px rgba(0,0,0,.35)}
        :root:not([data-theme="light"]) .mr-btn.pri:hover:not(:disabled){background:#FFFFFF;color:#11151D}
        :root:not([data-theme="light"]) .mr-btn.danger{background:rgba(248,113,113,.12);color:#FCA5A5;border-color:rgba(248,113,113,.32)}
        :root:not([data-theme="light"]) .mr-btn.danger:hover:not(:disabled){background:rgba(248,113,113,.20)}
        :root:not([data-theme="light"]) .mr-w.mr-word-bad{background:rgba(248,113,113,.24)!important;color:#FCA5A5!important}
        :root:not([data-theme="light"]) .mr-w.mr-word-anchor{outline-color:#E8EEF8;background:rgba(232,238,248,.14)}
        :root:not([data-theme="light"]) .mr-card-frame{background:rgba(13,17,23,.85)}
        :root:not([data-theme="light"]) :is(dialog.mr-dialog,.mr-pane,.mr-lib-card,.mr-lib-aid-item) svg[stroke="#0F6CBD"],
        :root:not([data-theme="light"]) :is(dialog.mr-dialog,.mr-pane,.mr-lib-card,.mr-lib-aid-item) svg [stroke="#0F6CBD"]{stroke:#E8EEF8}
        :root:not([data-theme="light"]) :is(dialog.mr-dialog,.mr-pane,.mr-lib-card,.mr-lib-aid-item) svg[fill="#0F6CBD"],
        :root:not([data-theme="light"]) :is(dialog.mr-dialog,.mr-pane,.mr-lib-card,.mr-lib-aid-item) svg [fill="#0F6CBD"]:not([fill-opacity]){fill:#E8EEF8}
        :root:not([data-theme="light"]) :is(dialog.mr-dialog,.mr-pane,.mr-lib-card,.mr-lib-aid-item) svg[stroke="#107C41"],
        :root:not([data-theme="light"]) :is(dialog.mr-dialog,.mr-pane,.mr-lib-card,.mr-lib-aid-item) svg [stroke="#107C41"]{stroke:#4ADE80}
        :root:not([data-theme="light"]) :is(dialog.mr-dialog,.mr-pane,.mr-lib-card,.mr-lib-aid-item) svg [stroke="#C4314B"]{stroke:#FF8B8B}
        :root:not([data-theme="light"]) :is(dialog.mr-dialog,.mr-pane,.mr-lib-card,.mr-lib-aid-item) svg [stroke="#B45309"]{stroke:#FBBF24}
        :root:not([data-theme="light"]) :is(.mr-btn.pri,.mr-head-pill.on,.mr-foot-icon.pri,.mr-bar-actions .fb-icon-btn.pri,.mr-row-acts .fb-icon-btn.pri) svg[stroke]:not([stroke="none"]),
        :root:not([data-theme="light"]) :is(.mr-btn.pri,.mr-head-pill.on,.mr-foot-icon.pri,.mr-bar-actions .fb-icon-btn.pri,.mr-row-acts .fb-icon-btn.pri) svg:not([stroke="none"]) [stroke]:not([stroke="none"]){stroke:currentColor}
        :root:not([data-theme="light"]) :is(.mr-btn.pri,.mr-head-pill.on,.mr-foot-icon.pri,.mr-bar-actions .fb-icon-btn.pri,.mr-row-acts .fb-icon-btn.pri) svg[fill]:not([fill="none"]),
        :root:not([data-theme="light"]) :is(.mr-btn.pri,.mr-head-pill.on,.mr-foot-icon.pri,.mr-bar-actions .fb-icon-btn.pri,.mr-row-acts .fb-icon-btn.pri) svg [fill]:not([fill="none"]):not([fill-opacity]){fill:currentColor}
      }
      :root[data-theme="dark"] .mr-pane-empty{border-color:rgba(255,255,255,.14);background:rgba(24,29,39,.56)}
      :root[data-theme="dark"] .mr-row,:root[data-theme="dark"] .mr-item-row{border-top-color:rgba(255,255,255,.085)}
      :root[data-theme="dark"] .mr-mode-pill{background:rgba(255,255,255,.07);border-color:rgba(255,255,255,.12);color:#C8D1DF}
      :root[data-theme="dark"] .mr-mode-pill:hover{background:rgba(255,255,255,.13);color:#F2F5F9}
      :root[data-theme="dark"] .mr-status-pill{background:rgba(232,238,248,.09);color:#C8D1DF}
      :root[data-theme="dark"] .mr-status-pill.done,:root[data-theme="dark"] .mr-lib-hist.done,:root[data-theme="dark"] .mr-pill.done{background:rgba(74,222,128,.14);color:#4ADE80}
      :root[data-theme="dark"] body.wayon-workbench[data-mode=quiz] #list .quiz .mr-bar-actions button.fb-icon-btn.wayon-icon-btn,
      :root[data-theme="dark"] body.wayon-workbench[data-mode=quiz] #list .quiz .mr-row-acts button.fb-icon-btn.wayon-icon-btn{background:rgba(255,255,255,.08)!important;border-color:rgba(255,255,255,.12)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.10)!important;color:#F2F5F9!important}
      :root[data-theme="dark"] body.wayon-workbench[data-mode=quiz] #list .quiz .mr-bar-actions button.fb-icon-btn.wayon-icon-btn.pri,
      :root[data-theme="dark"] body.wayon-workbench[data-mode=quiz] #list .quiz .mr-row-acts button.fb-icon-btn.wayon-icon-btn.pri{background:#F2F5F9!important;border-color:transparent!important;color:#11151D!important}
      :root[data-theme="dark"] .mr-lib-card,:root[data-theme="dark"] .mr-lib-aid,:root[data-theme="dark"] .mr-lib-rec-row,:root[data-theme="dark"] .mr-lib-assign-box{background:rgba(24,29,39,.76);border-color:rgba(255,255,255,.10);box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 10px 28px -12px rgba(0,0,0,.45)}
      :root[data-theme="dark"] .mr-lib-card:hover{background:rgba(31,38,50,.88);border-color:rgba(255,255,255,.16)}
      :root[data-theme="dark"] .mr-lib-src,:root[data-theme="dark"] .mr-lib-audio-bar,:root[data-theme="dark"] .mr-lib-aid-item{background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.10);color:#C8D1DF}
      :root[data-theme="dark"] .mr-lib-badge,:root[data-theme="dark"] .mr-lib-hist.assigned,:root[data-theme="dark"] .mr-pill.today,:root[data-theme="dark"] .mr-hint-bar.is-active{background:rgba(232,238,248,.12);color:#E8EEF8}
      :root[data-theme="dark"] .mr-lib-en,:root[data-theme="dark"] .mr-lib-aid-sum,:root[data-theme="dark"] .mr-pick-en,:root[data-theme="dark"] .mr-hist-title,:root[data-theme="dark"] .mr-rec-title,:root[data-theme="dark"] .mr-check-en,:root[data-theme="dark"] .mr-tray-head{color:#F2F5F9}
      :root[data-theme="dark"] .mr-lib-aid-pos,:root[data-theme="dark"] .mr-pick-no,:root[data-theme="dark"] .mr-rec-eyebrow,:root[data-theme="dark"] .mr-lib-aid-sum::before{color:#C8D1DF}
      :root[data-theme="dark"] .mr-pron-chip{background:rgba(248,113,113,.15);border-color:rgba(248,113,113,.32);color:#FCA5A5}
      :root[data-theme="dark"] .mr-pron-chip-txt .mr-ipa{color:#C8D1DF}
      :root[data-theme="dark"] .mr-mini-spk{background:rgba(255,255,255,.08);border-color:rgba(252,165,165,.30);color:#FCA5A5}
      :root[data-theme="dark"] .mr-ann-excerpt,:root[data-theme="dark"] .mr-ann-badge,:root[data-theme="dark"] .mr-ann-num,:root[data-theme="dark"] .mr-pop-excerpt{color:#FCD34D}
      :root[data-theme="dark"] dialog.mr-dialog{background:rgba(18,22,30,.90);color:#F2F5F9;border-color:rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.13),0 24px 72px rgba(0,0,0,.62)}
      :root[data-theme="dark"] .mr-dlg-head,:root[data-theme="dark"] .mr-dlg-foot,:root[data-theme="dark"] .mr-rec-banner,:root[data-theme="dark"] .mr-picker-controls,:root[data-theme="dark"] .mr-picker-list,:root[data-theme="dark"] .mr-passage-box,:root[data-theme="dark"] .mr-popover{background:rgba(28,34,46,.86);border-color:rgba(255,255,255,.10);box-shadow:inset 0 1px 0 rgba(255,255,255,.12);color:#F2F5F9}
      :root[data-theme="dark"] .mr-dlg-head-right{border-left-color:rgba(255,255,255,.12)}
      :root[data-theme="dark"] .mr-dlg-title{color:#F2F5F9}
      :root[data-theme="dark"] .mr-dlg-head .fb-icon-btn.wayon-icon-btn,
      :root[data-theme="dark"] .mr-dlg-foot .fb-icon-btn.wayon-icon-btn.mr-foot-icon,
      :root[data-theme="dark"] .mr-hist-acts .fb-icon-btn.wayon-icon-btn.mr-foot-icon{background:rgba(255,255,255,.08)!important;border-color:rgba(255,255,255,.12)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.10)!important;color:#F2F5F9!important}
      :root[data-theme="dark"] .mr-dlg-foot .fb-icon-btn.wayon-icon-btn.mr-foot-icon.pri,
      :root[data-theme="dark"] .mr-hist-acts .fb-icon-btn.wayon-icon-btn.mr-foot-icon.pri{background:#F2F5F9!important;border-color:transparent!important;color:#11151D!important}
      :root[data-theme="dark"] .mr-seg{background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.10)}
      :root[data-theme="dark"] .mr-seg-btn{color:#9BA7BC}
      :root[data-theme="dark"] .mr-seg-btn.on{background:rgba(255,255,255,.15);color:#F2F5F9;box-shadow:0 1px 3px rgba(0,0,0,.35)}
      :root[data-theme="dark"] .mr-pick-row{border-bottom-color:rgba(255,255,255,.075)}
      :root[data-theme="dark"] .mr-hist-row{background:rgba(28,34,46,.76);border-color:rgba(255,255,255,.09);box-shadow:inset 0 1px 0 rgba(255,255,255,.09)}
      :root[data-theme="dark"] .mr-pick-row:hover:not(.is-today){background:rgba(232,238,248,.07)}
      :root[data-theme="dark"] .mr-pick-row.is-sel{background:rgba(232,238,248,.11)!important;box-shadow:inset 3px 0 0 #E8EEF8}
      :root[data-theme="dark"] .mr-search,:root[data-theme="dark"] .mr-pop-ta,:root[data-theme="dark"] .mr-textarea{background:rgba(15,19,27,.62);color:#F2F5F9;border-color:rgba(255,255,255,.14)}
      :root[data-theme="dark"] .mr-search:focus,:root[data-theme="dark"] .mr-pop-ta:focus,:root[data-theme="dark"] .mr-textarea:focus{background:rgba(20,25,35,.90);border-color:#E8EEF8;box-shadow:0 0 0 3px rgba(232,238,248,.12)}
      :root[data-theme="dark"] .mr-btn,:root[data-theme="dark"] .mr-head-pill{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.09);color:#F2F5F9}
      :root[data-theme="dark"] .mr-btn:hover:not(:disabled){background:rgba(255,255,255,.14)}
      :root[data-theme="dark"] .mr-btn.pri,:root[data-theme="dark"] .mr-head-pill.on{background:#F2F5F9;border-color:transparent;color:#11151D;box-shadow:0 2px 10px rgba(0,0,0,.35)}
      :root[data-theme="dark"] .mr-btn.pri:hover:not(:disabled){background:#FFFFFF;color:#11151D}
      :root[data-theme="dark"] .mr-btn.danger{background:rgba(248,113,113,.12);color:#FCA5A5;border-color:rgba(248,113,113,.32)}
      :root[data-theme="dark"] .mr-btn.danger:hover:not(:disabled){background:rgba(248,113,113,.20)}
      :root[data-theme="dark"] .mr-w.mr-word-bad{background:rgba(248,113,113,.24)!important;color:#FCA5A5!important}
      :root[data-theme="dark"] .mr-w.mr-word-anchor{outline-color:#E8EEF8;background:rgba(232,238,248,.14)}
      :root[data-theme="dark"] .mr-card-frame{background:rgba(13,17,23,.85)}
      :root[data-theme="dark"] :is(dialog.mr-dialog,.mr-pane,.mr-lib-card,.mr-lib-aid-item) svg[stroke="#0F6CBD"],
      :root[data-theme="dark"] :is(dialog.mr-dialog,.mr-pane,.mr-lib-card,.mr-lib-aid-item) svg [stroke="#0F6CBD"]{stroke:#E8EEF8}
      :root[data-theme="dark"] :is(dialog.mr-dialog,.mr-pane,.mr-lib-card,.mr-lib-aid-item) svg[fill="#0F6CBD"],
      :root[data-theme="dark"] :is(dialog.mr-dialog,.mr-pane,.mr-lib-card,.mr-lib-aid-item) svg [fill="#0F6CBD"]:not([fill-opacity]){fill:#E8EEF8}
      :root[data-theme="dark"] :is(dialog.mr-dialog,.mr-pane,.mr-lib-card,.mr-lib-aid-item) svg[stroke="#107C41"],
      :root[data-theme="dark"] :is(dialog.mr-dialog,.mr-pane,.mr-lib-card,.mr-lib-aid-item) svg [stroke="#107C41"]{stroke:#4ADE80}
      :root[data-theme="dark"] :is(dialog.mr-dialog,.mr-pane,.mr-lib-card,.mr-lib-aid-item) svg [stroke="#C4314B"]{stroke:#FF8B8B}
      :root[data-theme="dark"] :is(dialog.mr-dialog,.mr-pane,.mr-lib-card,.mr-lib-aid-item) svg [stroke="#B45309"]{stroke:#FBBF24}
      :root[data-theme="dark"] :is(.mr-btn.pri,.mr-head-pill.on,.mr-foot-icon.pri,.mr-bar-actions .fb-icon-btn.pri,.mr-row-acts .fb-icon-btn.pri) svg[stroke]:not([stroke="none"]),
      :root[data-theme="dark"] :is(.mr-btn.pri,.mr-head-pill.on,.mr-foot-icon.pri,.mr-bar-actions .fb-icon-btn.pri,.mr-row-acts .fb-icon-btn.pri) svg:not([stroke="none"]) [stroke]:not([stroke="none"]){stroke:currentColor}
      :root[data-theme="dark"] :is(.mr-btn.pri,.mr-head-pill.on,.mr-foot-icon.pri,.mr-bar-actions .fb-icon-btn.pri,.mr-row-acts .fb-icon-btn.pri) svg[fill]:not([fill="none"]),
      :root[data-theme="dark"] :is(.mr-btn.pri,.mr-head-pill.on,.mr-foot-icon.pri,.mr-bar-actions .fb-icon-btn.pri,.mr-row-acts .fb-icon-btn.pri) svg [fill]:not([fill="none"]):not([fill-opacity]){fill:currentColor}

      @media(max-width:599px){
        dialog.mr-dialog{width:calc(100vw - 12px);max-height:94dvh;border-radius:18px}
        .mr-dlg-head,.mr-dlg-body,.mr-dlg-foot{padding-left:14px;padding-right:14px}
        .mr-passage-box{padding:13px 14px;font-size:16.5px}
        .mr-card-frame{padding:8px}
      }
      @media(prefers-reduced-motion:reduce){.mr-w,.mr-btn,.mr-head-pill,.mr-mode-pill,.mr-ann-badge,.mr-seg-btn,.mr-search,.mr-pick-row,.mr-lib-card,.mr-lib-aid-item{transition:none!important}}
    `;
    document.head?.append(style);
  }

  // ---------- Boot & Lifecycle Observers ----------
  function boot() {
    injectStyles();
    void ensureDayLoaded(curDay()).then(() => {
      updateAllTabLabels(curDay());
      try { globalThis.wayonVocab?.syncExtraQuizCards?.(); } catch {}
      try {
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
          window.dispatchEvent(new CustomEvent('wayon-checks-applied', { detail: { day: curDay() } }));
        }
      } catch {}
    }).catch(() => {});

    window.addEventListener?.('wayon-refresh-ready', () => {
      storeMode = 'pending';
      clearCaches();
      void ensureDayLoaded(curDay(), true).then(() => notifyChanged(curDay())).catch(() => {});
    });
    window.addEventListener?.('wayon-refresh-updated', () => {
      void ensureDayLoaded(curDay(), true).then(() => notifyChanged(curDay())).catch(() => {});
    });
  }

  const api = {
    STUDENT_READING_URL,
    singlePassageUrl,
    // Rendering & UI entry points
    renderPane,
    renderLibraryPassages,
    openLibraryPassageModal,
    tabLabel,
    tabState,
    openPassagePicker,
    openCheckModal,
    openReportCardModal,
    openHistoryModal,
    updateAllTabLabels,
    // State & Badge queries
    ensureDayLoaded,
    rowsForDay,
    rowsForDayStudent,
    getStudentDayRows,
    activeStudentsForDay,
    pendingStudentsForDay,
    hasPendingForStudent,
    allCompletedForStudent,
    loadStudentHistory,
    loadAllHistory,
    loadReadingData,
    summarizePassageHistory,
    filterLibraryPassages,
    computeNextRecommendation,
    assignPassages,
    updateRow,
    deleteRow,
    // Canvas PNG export & pure helpers
    renderMorningReadingCardCanvas,
    buildMorningReadingCardPngBlob,
    writePngBlobToClipboard,
    renderPassageParagraphs,
    dedupeMispronounced,
    normalizeAnnotations,
    buildExcerptForSpan,
    lookupDict,
    displayStudent,
    clearCaches,
    // Test helpers
    setDataForTest(data, dict) {
      if (data) indexReadingData(data);
      if (dict) readingDict = dict;
    },
    setPreviewMode(on = true) {
      globalThis.__wayonMorningReadingPreview = Boolean(on);
      storeMode = on ? 'preview' : 'pending';
      activeOwner = on ? 'preview' : null;
      clearCaches();
    },
  };

  globalThis.wayonMorningReading = api;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
