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
    mrSpeed: 'wayon_reading_speed',
    starred: 'wayon_vocab_starred_v1',
  };

  const DEFAULT_PUBLIC_CONFIG = {
    url: 'https://qcjyllyatiawkftwqfjf.supabase.co',
    key: 'sb_publishable_ljy3uwM1zNach70iWxqWdA_QYVGLvEo',
  };
  const DEFAULT_AUDIO_BASE =
    'https://qcjyllyatiawkftwqfjf.supabase.co/storage/v1/object/public/wayon-morning-audio';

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
  const MR_SPEED_OPTIONS = [0.75, 0.9, 1, 1.25];
  const REPEAT_GAP_MS = 450;
  const PAIR_GAP_MS = 260;
  const YOUDAO_MAX_LEN = 180;
  const AUDIO_LOAD_TIMEOUT_MS = 6000;
  const AUDIO_PLAY_MAX_MS = 22000;

  const SPEAKER_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6.5 9H3.5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h3L11 19V5z" fill="currentColor" fill-opacity="0.16"/><path d="M15.5 8.5a5 5 0 0 1 0 7" stroke="currentColor"/><path d="M18.8 5.8a9 9 0 0 1 0 12.4" stroke="currentColor" stroke-opacity="0.72"/></svg>';
  const setSpeakerIcon = (el) => { el.innerHTML = SPEAKER_SVG; };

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
    s = s
      .replace(/\bsb\.(?=\s|[,.;:!?/)]|$)|\bsb\b/gi, 'somebody')
      .replace(/\bsth\.(?=\s|[,.;:!?/)]|$)|\bsth\b/gi, 'something');
    return s;
  }

  function finishCleanSegment(str) {
    const s = String(str || '')
      .replace(/(?:\.{2,}|…+)/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/^[\s,;:.…-]+|[\s,;:…-]+$/g, '');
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
    if (raw.kind === 'reading') {
      const pid = Number(raw.passage_id);
      if (!Number.isInteger(pid) || pid < 1 || pid > 150) return null;
      const mode = raw.mode === '背诵' ? '背诵' : '朗读';
      return {
        kind: 'reading',
        passage_id: pid,
        mode,
        word: 'Passage ' + pid,
      };
    }
    const word = String(raw.word || '').trim().slice(0, 200);
    if (!word) return null;
    const subject = String(raw.subject || '').trim().slice(0, 24);
    const pos = String(raw.pos || '').trim().slice(0, 24);
    const meaning = String(raw.meaning || '').trim().slice(0, 400);
    const section = String(raw.section || '').trim().slice(0, 24);
    const heading = String(raw.heading || '').trim().slice(0, 60);
    const group = String(raw.group || '').trim().slice(0, 24);
    const notes = Array.isArray(raw.notes)
      ? raw.notes.map(n => String(n || '').trim().slice(0, 500)).filter(Boolean).slice(0, 10)
      : (typeof raw.extra === 'string' && raw.extra.trim() && !raw.extra.startsWith('wayon-feedback-v1:')
          ? [raw.extra.trim().slice(0, 500)]
          : []);
    const out = { word };
    if (raw.kind === 'vocab' || group) out.kind = 'vocab';
    if (group) out.group = group;
    if (subject) out.subject = subject;
    if (pos) out.pos = pos;
    if (meaning) out.meaning = meaning;
    if (section) out.section = section;
    if (heading) out.heading = heading;
    if (notes.length) out.notes = notes;
    return out;
  }

  function sanitizeSpeakingTopic(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const slug = String(raw.slug || '').trim().slice(0, 160);
    if (!slug) return null;
    const part = raw.part === 'part1' ? 'part1' : 'part2_3';
    const title_en = String(raw.title_en || '').trim().slice(0, 200);
    const title_zh = String(raw.title_zh || '').trim().slice(0, 200);
    if (!title_en && !title_zh) return null;
    const show_answers = Boolean(raw.show_answers);
    const answer_band = ['65', '80', 'both'].includes(raw.answer_band) ? raw.answer_band : 'both';
    const show_zh = raw.show_zh !== false;

    const cleanPhrases = (arr) => {
      if (!show_answers || !Array.isArray(arr)) return [];
      const out = [];
      for (const ph of arr) {
        if (!ph || typeof ph !== 'object') continue;
        const en = String(ph.en || '').trim().slice(0, 140);
        if (!en) continue;
        const entry = { en };
        if (show_zh) {
          const zh = String(ph.zh || '').trim().slice(0, 140);
          if (zh) entry.zh = zh;
        }
        out.push(entry);
        if (out.length >= 16) break;
      }
      return out;
    };

    const cleanQuestion = (q, idx, prefix) => {
      if (!q || typeof q !== 'object') return null;
      const text = String(q.q || '').trim().slice(0, 500);
      if (!text) return null;
      const item = {
        id: String(q.id || (prefix + (idx + 1))).trim().slice(0, 40),
        q: text,
      };
      if (show_zh) {
        const qz = String(q.q_zh || '').trim().slice(0, 500);
        if (qz) item.q_zh = qz;
      }
      if (show_answers) {
        if ((answer_band === '65' || answer_band === 'both') && typeof q.band65 === 'string' && q.band65.trim()) {
          item.band65 = q.band65.trim().slice(0, 3000);
          if (show_zh && typeof q.band65_zh === 'string' && q.band65_zh.trim()) {
            item.band65_zh = q.band65_zh.trim().slice(0, 3000);
          }
        }
        if ((answer_band === '80' || answer_band === 'both') && typeof q.band80 === 'string' && q.band80.trim()) {
          item.band80 = q.band80.trim().slice(0, 3000);
          if (show_zh && typeof q.band80_zh === 'string' && q.band80_zh.trim()) {
            item.band80_zh = q.band80_zh.trim().slice(0, 3000);
          }
        }
        const phrases = cleanPhrases(q.phrases);
        if (phrases.length) item.phrases = phrases;
      }
      return item;
    };

    const questions = part === 'part1' && Array.isArray(raw.questions)
      ? raw.questions.map((q, i) => cleanQuestion(q, i, 'q')).filter(Boolean).slice(0, 20)
      : [];

    let cue_card = {};
    if (part !== 'part1' && raw.cue_card && typeof raw.cue_card === 'object') {
      const prompt = String(raw.cue_card.prompt || title_en || '').trim().slice(0, 500);
      const bullets = Array.isArray(raw.cue_card.bullets)
        ? raw.cue_card.bullets.map(b => String(b || '').trim().slice(0, 300)).filter(Boolean).slice(0, 10)
        : [];
      cue_card = { prompt, bullets };
      if (show_zh) {
        const pz = String(raw.cue_card.prompt_zh || '').trim().slice(0, 500);
        if (pz) cue_card.prompt_zh = pz;
      }
    }

    const part2_answers = {};
    if (part !== 'part1' && show_answers && raw.part2_answers && typeof raw.part2_answers === 'object') {
      const p2 = raw.part2_answers;
      if ((answer_band === '65' || answer_band === 'both') && typeof p2.band65 === 'string' && p2.band65.trim()) {
        part2_answers.band65 = p2.band65.trim().slice(0, 3500);
        if (show_zh && typeof p2.band65_zh === 'string' && p2.band65_zh.trim()) {
          part2_answers.band65_zh = p2.band65_zh.trim().slice(0, 3500);
        }
      }
      if ((answer_band === '80' || answer_band === 'both') && typeof p2.band80 === 'string' && p2.band80.trim()) {
        part2_answers.band80 = p2.band80.trim().slice(0, 3500);
        if (show_zh && typeof p2.band80_zh === 'string' && p2.band80_zh.trim()) {
          part2_answers.band80_zh = p2.band80_zh.trim().slice(0, 3500);
        }
      }
      if (Array.isArray(p2.outline)) {
        const outline = p2.outline.map(x => String(x || '').trim().slice(0, 200)).filter(Boolean).slice(0, 10);
        if (outline.length) part2_answers.outline = outline;
      }
      const phrases = cleanPhrases(p2.phrases);
      if (phrases.length) part2_answers.phrases = phrases;
    }

    const part3_questions = part !== 'part1' && Array.isArray(raw.part3_questions)
      ? raw.part3_questions.map((q, i) => cleanQuestion(q, i, 'p3_')).filter(Boolean).slice(0, 20)
      : [];

    return {
      slug,
      part,
      category: String(raw.category || '').trim().slice(0, 40),
      season: String(raw.season || '').trim().slice(0, 40),
      is_new: Boolean(raw.is_new),
      is_evergreen: Boolean(raw.is_evergreen),
      title_en,
      title_zh,
      show_answers,
      answer_band,
      show_zh,
      teacher_note: String(raw.teacher_note || '').trim().slice(0, 1000),
      assigned_at: raw.assigned_at ? String(raw.assigned_at) : null,
      cue_card,
      questions,
      part2_answers,
      part3_questions,
    };
  }

  function splitSpeakingChunks(text, maxLen = 165) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    if (clean.length <= maxLen) return [clean];
    const rawSents = clean.match(/[^.!?]+[.!?]*/g) || [clean];
    const chunks = [];
    let cur = '';
    const pushPiece = (piece) => {
      const p = piece.trim();
      if (!p) return;
      if (p.length <= maxLen) {
        if (!cur) cur = p;
        else if (cur.length + 1 + p.length <= maxLen) cur += ' ' + p;
        else { chunks.push(cur); cur = p; }
        return;
      }
      if (cur) { chunks.push(cur); cur = ''; }
      const words = p.split(/\s+/);
      let line = '';
      for (const w of words) {
        if (!line) line = w;
        else if (line.length + 1 + w.length <= maxLen) line += ' ' + w;
        else { chunks.push(line); line = w; }
      }
      if (line) chunks.push(line);
    };
    for (const s of rawSents) pushPiece(s);
    if (cur) chunks.push(cur);
    return chunks.filter(Boolean);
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

    if (parsed.v === 2 && Array.isArray(parsed.i)) {
      const items = parsed.i.map(sanitizeIncomingItem).filter(Boolean).slice(0, 300);
      if (!items.length) return null;
      const title = String(typeof parsed.t === 'string' ? parsed.t : '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 120) || '今日读背';
      return { title, items };
    }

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
          subject: typeof r[6] === 'string' ? r[6] : '',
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

  /**
   * Splits loaded payload items into bundle tabs vs a single plain vocab list.
   * Plain vocab list: no kind:'reading' items, no speaking topics, AND <= 1 distinct vocab group.
   * Bundle: contains kind:'reading' items, speaking topics, and/or >= 2 distinct vocab groups.
   */
  function parseBundlePayload(items, speaking = []) {
    const list = Array.isArray(items) ? items : [];
    const speakingList = Array.isArray(speaking) ? speaking.filter(Boolean) : [];
    const readingMap = new Map();
    const vocabGroupMap = new Map();
    const vocabGroupOrder = [];

    for (const raw of list) {
      if (!raw || typeof raw !== 'object') continue;
      if (raw.kind === 'reading') {
        const pid = Number(raw.passage_id);
        if (!Number.isInteger(pid) || pid < 1 || pid > 150) continue;
        const mode = raw.mode === '背诵' ? '背诵' : '朗读';
        const prev = readingMap.get(pid);
        if (!prev || mode === '背诵') {
          readingMap.set(pid, { passage_id: pid, mode });
        }
        continue;
      }
      const groupKey = String(raw.group || '').trim();
      if (!vocabGroupMap.has(groupKey)) {
        vocabGroupMap.set(groupKey, []);
        vocabGroupOrder.push(groupKey);
      }
      vocabGroupMap.get(groupKey).push(raw);
    }

    const readingTabs = [...readingMap.values()]
      .sort((a, b) => a.passage_id - b.passage_id)
      .map(r => ({
        type: 'reading',
        id: 'reading:' + r.passage_id,
        label: '晨读 P' + r.passage_id,
        passage_id: r.passage_id,
        mode: r.mode,
      }));

    const vocabTabs = vocabGroupOrder.map((key, idx) => {
      const grpItems = vocabGroupMap.get(key) || [];
      return {
        type: 'vocab',
        id: 'vocab:' + idx,
        label: key || '词汇',
        count: grpItems.length,
        items: grpItems,
      };
    });

    const speakingTabs = speakingList.length
      ? [{
          type: 'speaking',
          id: 'speaking:all',
          label: '口语',
          count: speakingList.length,
          topics: speakingList,
        }]
      : [];

    const distinctNamedGroups = vocabGroupOrder.filter(Boolean);
    const isBundle =
      readingTabs.length > 0 ||
      speakingTabs.length > 0 ||
      distinctNamedGroups.length >= 2 ||
      vocabTabs.length >= 2;
    const tabs = [...vocabTabs, ...readingTabs, ...speakingTabs];
    const totalVocabCount = vocabTabs.reduce((acc, t) => acc + t.count, 0);
    const totalReadingCount = readingTabs.length;
    const totalSpeakingCount = speakingList.length;

    return {
      isBundle,
      vocabTabs,
      readingTabs,
      speakingTabs,
      tabs,
      totalVocabCount,
      totalReadingCount,
      totalSpeakingCount,
    };
  }

  // ---------- Inline Morning Reading Pure Helpers (parity with reading.js) ----------
  const MR_IRREGULAR_LEMMAS = {
    "won't": ['will'], "can't": ['can'], "shan't": ['shall'], "don't": ['do'],
    "doesn't": ['do', 'does'], "didn't": ['do', 'did'], "isn't": ['be', 'is'],
    "aren't": ['be', 'are'], "wasn't": ['be', 'was'], "weren't": ['be', 'were'],
    "haven't": ['have'], "hasn't": ['have', 'has'], "hadn't": ['have', 'had'],
    "wouldn't": ['would'], "couldn't": ['could'], "shouldn't": ['should'],
    "mustn't": ['must'], "i'm": ['i'], "it's": ['it'], "that's": ['that'],
    "there's": ['there'], "what's": ['what'], "who's": ['who'], "let's": ['let'],
  };

  function normalizeWordKey(raw) {
    if (typeof raw !== 'string') return '';
    return raw
      .replace(/[\u2018\u2019\u2032]/g, "'")
      .replace(/[\u2010\u2011\u2012\u2013]/g, '-')
      .trim()
      .replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, '')
      .toLowerCase();
  }

  function generateInflectionCandidates(key) {
    const k = normalizeWordKey(key);
    if (!k) return [];
    const out = [];
    const seen = new Set([k]);
    const push = (c) => {
      if (c && c.length >= 2 && !seen.has(c)) {
        seen.add(c);
        out.push(c);
      }
    };
    if (MR_IRREGULAR_LEMMAS[k]) {
      for (const c of MR_IRREGULAR_LEMMAS[k]) push(c);
    }
    if (/(?:'s|'d|'ll|'ve|'re|'m)$/.test(k)) push(k.replace(/(?:'s|'d|'ll|'ve|'re|'m)$/, ''));
    if (/n't$/.test(k) && k.length > 3) push(k.slice(0, -3));
    if (k.endsWith('ies') && k.length > 4) push(k.slice(0, -3) + 'y');
    if (k.endsWith('ves') && k.length > 4) { push(k.slice(0, -3) + 'f'); push(k.slice(0, -3) + 'fe'); }
    if (k.endsWith('es') && k.length > 3) { push(k.slice(0, -2)); push(k.slice(0, -1)); }
    else if (k.endsWith('s') && !k.endsWith('ss') && k.length > 3) push(k.slice(0, -1));
    if (k.endsWith('ied') && k.length > 4) push(k.slice(0, -3) + 'y');
    if (k.endsWith('ed') && k.length > 3) {
      const stemEd = k.slice(0, -2), stemD = k.slice(0, -1);
      push(stemD); push(stemEd);
      if (stemEd.length >= 3 && stemEd[stemEd.length - 1] === stemEd[stemEd.length - 2]) push(stemEd.slice(0, -1));
    }
    if (k.endsWith('ying') && k.length > 5) push(k.slice(0, -4) + 'ie');
    if (k.endsWith('ing') && k.length > 4) {
      const stemIng = k.slice(0, -3);
      push(stemIng); push(stemIng + 'e');
      if (stemIng.length >= 3 && stemIng[stemIng.length - 1] === stemIng[stemIng.length - 2]) push(stemIng.slice(0, -1));
    }
    if (k.endsWith('ier') && k.length > 4) push(k.slice(0, -3) + 'y');
    if (k.endsWith('iest') && k.length > 5) push(k.slice(0, -4) + 'y');
    if (k.endsWith('er') && k.length > 4) {
      const stemEr = k.slice(0, -2);
      push(stemEr); push(stemEr + 'e');
      if (stemEr.length >= 3 && stemEr[stemEr.length - 1] === stemEr[stemEr.length - 2]) push(stemEr.slice(0, -1));
    }
    if (k.endsWith('est') && k.length > 5) {
      const stemEst = k.slice(0, -3);
      push(stemEst); push(stemEst + 'e');
      if (stemEst.length >= 3 && stemEst[stemEst.length - 1] === stemEst[stemEst.length - 2]) push(stemEst.slice(0, -1));
    }
    if (k.endsWith('ily') && k.length > 5) push(k.slice(0, -3) + 'y');
    if (k.endsWith('ly') && k.length > 4) push(k.slice(0, -2));
    return out;
  }

  function lookupWordEntry(wordKey, wordText, dictEntries, passageVocab) {
    const key = normalizeWordKey(wordKey || wordText || '');
    const displayWord = String(wordText || wordKey || '').trim();
    const dict = dictEntries && typeof dictEntries === 'object' ? dictEntries : {};
    const vocabList = Array.isArray(passageVocab) ? passageVocab : [];
    const findVocab = (k) => vocabList.find(v => v && typeof v.word === 'string' && normalizeWordKey(v.word) === k) || null;
    const resolveKey = (cand) => {
      const d = Object.prototype.hasOwnProperty.call(dict, cand) ? dict[cand] : null;
      const v = findVocab(cand);
      if (!d && !v) return null;
      const us = (d && d.us) || (v && v.ipa) || '';
      const uk = (d && d.uk) || (d && d.us) || (v && v.ipa) || '';
      const pos = (d && d.pos) || (v && v.pos) || '';
      const zh = (d && d.zh) || (v && v.meaning) || '';
      if (!zh && !us && !uk) return null;
      return {
        word: displayWord || cand,
        key,
        matchedKey: cand,
        lemma: cand !== key ? cand : '',
        us,
        uk,
        pos,
        zh,
        found: true,
      };
    };
    const exact = resolveKey(key);
    if (exact) return exact;
    for (const cand of generateInflectionCandidates(key)) {
      const hit = resolveKey(cand);
      if (hit) return hit;
    }
    return { word: displayWord || key, key, matchedKey: '', lemma: '', us: '', uk: '', pos: '', zh: '', found: false };
  }

  function buildParagraphSegments(paragraphText, pIndex, sentences, words) {
    const text = typeof paragraphText === 'string' ? paragraphText : '';
    const pSentences = [];
    if (Array.isArray(sentences)) {
      for (let i = 0; i < sentences.length; i++) {
        const s = sentences[i];
        if (s && s.p === pIndex) {
          pSentences.push({
            si: typeof s.si === 'number' ? s.si : i,
            p: pIndex,
            start: Math.max(0, Math.min(text.length, Number(s.start) || 0)),
            end: Math.max(0, Math.min(text.length, Number(s.end) || 0)),
          });
        }
      }
    }
    if (!pSentences.length && text.length > 0) {
      pSentences.push({ si: pIndex, p: pIndex, start: 0, end: text.length });
    }
    pSentences.sort((a, b) => a.start - b.start || a.si - b.si);

    const pWords = (Array.isArray(words) ? words : [])
      .filter(w => w && w.p === pIndex)
      .sort((a, b) => a.start - b.start || a.i - b.i);

    const segments = [];
    let cursor = 0;
    for (const sent of pSentences) {
      const sStart = Math.max(cursor, sent.start);
      const sEnd = Math.max(sStart, sent.end);
      if (sStart > cursor) segments.push({ type: 'text', text: text.slice(cursor, sStart) });
      const tokens = [];
      let sCursor = sStart;
      for (const word of pWords) {
        if (word.end <= sStart || word.start >= sEnd) continue;
        const wStart = Math.max(sCursor, word.start);
        const wEnd = Math.min(sEnd, Math.max(wStart, word.end));
        if (wStart > sCursor) tokens.push({ type: 'text', text: text.slice(sCursor, wStart) });
        const sliceText = text.slice(wStart, wEnd);
        tokens.push({
          type: 'word',
          i: word.i,
          p: pIndex,
          si: typeof word.si === 'number' ? word.si : sent.si,
          key: word.key || normalizeWordKey(sliceText || word.text),
          text: sliceText || word.text || '',
        });
        sCursor = wEnd;
      }
      if (sCursor < sEnd) tokens.push({ type: 'text', text: text.slice(sCursor, sEnd) });
      segments.push({ type: 'sentence', si: sent.si, p: pIndex, tokens });
      cursor = sEnd;
    }
    if (cursor < text.length) segments.push({ type: 'text', text: text.slice(cursor) });
    return segments;
  }

  function findActiveTiming(timings, currentMs) {
    if (!timings || !Number.isFinite(currentMs) || currentMs < 0) {
      return { wordIndex: null, sentenceIndex: null };
    }
    const words = Array.isArray(timings.words) ? timings.words : [];
    const sentences = Array.isArray(timings.sentences) ? timings.sentences : [];
    let wordIndex = null;
    if (words.length > 0) {
      let lo = 0, hi = words.length - 1, idx = -1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (words[mid].s <= currentMs) { idx = mid; lo = mid + 1; }
        else hi = mid - 1;
      }
      if (idx >= 0) {
        const w = words[idx], next = words[idx + 1];
        if (currentMs <= w.e) wordIndex = w.i;
        else if (next && currentMs < next.s && next.s - w.e <= 220) wordIndex = w.i;
        else if (!next && currentMs - w.e <= 120) wordIndex = w.i;
      }
    }
    let sentenceIndex = null;
    for (let si = 0; si < sentences.length; si++) {
      const s = sentences[si];
      if (s && currentMs >= s.s && currentMs <= s.e + 60) {
        sentenceIndex = typeof s.si === 'number' ? s.si : si;
        break;
      }
    }
    if (sentenceIndex === null && wordIndex !== null && sentences.length > 0) {
      for (let sj = 0; sj < sentences.length; sj++) {
        const sc = sentences[sj];
        if (sc && wordIndex >= sc.wStart && wordIndex <= sc.wEnd) {
          sentenceIndex = typeof sc.si === 'number' ? sc.si : sj;
          break;
        }
      }
    }
    return { wordIndex, sentenceIndex };
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const total = Math.floor(seconds);
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return mins + ':' + (secs < 10 ? '0' : '') + secs;
  }

  function buildReadingAudioUrls(audioBase, accent, code) {
    const base = String(audioBase || DEFAULT_AUDIO_BASE).replace(/\/+$/, '');
    const acc = accent === 'uk' ? 'uk' : 'us';
    const safeCode = encodeURIComponent(String(code || ''));
    return {
      mp3: base + '/' + acc + '/' + safeCode + '.mp3',
      timings: base + '/timings/' + acc + '/' + safeCode + '.json',
    };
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

  const DEFAULT_VOCAB_HEADING_RE = /^(?:词汇句子补充|词汇补充|课堂核心生词|课堂生词|核心生词|生词|词汇|基础词汇)$/i;
  const SPECIAL_SECTION_HEADING = {
    '用法': '【用法】',
    '搭配': '【固定搭配】',
    '同义替换': '【同义替换】',
    '一词多义': '【一词多义】',
    '发音': '【发音】',
    '句子背诵': '【句子背诵】',
  };

  function normalizeMergedHeading(item) {
    const cleanBare = raw => String(raw || '')
      .replace(/^[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F\u200D\s]+/u, '')
      .replace(/^[【\[（(]+|[】\]）)]?\s*[:：]*$/g, '')
      .trim();
    const sec = String(item?.section || '').trim();
    if (sec && SPECIAL_SECTION_HEADING[sec]) return SPECIAL_SECTION_HEADING[sec];
    const rawHead = String(item?.heading || '').trim();
    if (rawHead) {
      const bare = cleanBare(rawHead);
      if (!bare || DEFAULT_VOCAB_HEADING_RE.test(bare)) return '';
      return '【' + bare + '】';
    }
    if (sec === '词汇') return '';
    if (sec) return '【' + sec + '】';
    return '';
  }

  /**
   * Groups vocab items by subject first (口语/阅读/听力...), putting plain vocabulary
   * directly under each subject (heading === '') and merging special 【...】 categories below.
   * Returns visual-order `orderedItems` so sequential audio playback flows top-to-bottom.
   */
  function groupItemsBySubjectAndSection(items) {
    const list = Array.isArray(items) ? items : [];
    const distinctSubjects = new Set(list.map(it => String(it?.subject || '').trim()).filter(Boolean));
    const hasSubjects = distinctSubjects.size >= 2;
    const subjectBuckets = new Map();
    const otherBucket = [];

    for (const item of list) {
      const subj = String(item?.subject || '').trim();
      if (!hasSubjects) {
        if (!subjectBuckets.has('')) subjectBuckets.set('', []);
        subjectBuckets.get('').push(item);
      } else if (subj) {
        if (!subjectBuckets.has(subj)) subjectBuckets.set(subj, []);
        subjectBuckets.get(subj).push(item);
      } else {
        otherBucket.push(item);
      }
    }
    if (hasSubjects && otherBucket.length) {
      subjectBuckets.set('其他', otherBucket);
    }

    const orderedItems = [];
    const subjects = [];
    for (const [subject, bucket] of subjectBuckets.entries()) {
      const plainItems = [];
      const specialMap = new Map();
      for (const item of bucket) {
        const heading = normalizeMergedHeading(item);
        if (!heading) {
          plainItems.push(item);
        } else {
          if (!specialMap.has(heading)) specialMap.set(heading, []);
          specialMap.get(heading).push(item);
        }
      }

      const sections = [];
      const pushSection = (heading, arr) => {
        const entries = arr.map(item => {
          const index = orderedItems.length;
          orderedItems.push(item);
          return { item, index };
        });
        sections.push({ heading, entries });
      };
      if (plainItems.length) pushSection('', plainItems);
      for (const [heading, arr] of specialMap.entries()) {
        pushSection(heading, arr);
      }
      subjects.push({
        subject,
        count: bucket.length,
        sections,
      });
    }

    return { hasSubjects, subjects, orderedItems };
  }

  function formatShortMonthDay(isoDay) {
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(isoDay || '').trim());
    if (!m) return '';
    return Number(m[2]) + '月' + Number(m[3]) + '日';
  }

  function formatDayChipLabel(isoDay, todayIso, isEmptyToday = false) {
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(isoDay || '').trim());
    if (!m) return String(isoDay || '');
    const mon = Number(m[2]);
    const day = Number(m[3]);
    if (isoDay === todayIso) {
      return isEmptyToday ? '今天 ' + mon + '/' + day + '（暂无）' : '今天 ' + mon + '/' + day;
    }
    return mon + '月' + day + '日';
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
    const portalCode = String(params.get('p') || '').trim();
    const dayRaw = String(params.get('d') || '').trim();
    const day = /^\d{4}-\d{2}-\d{2}$/.test(dayRaw) ? dayRaw : '';
    const tab = String(params.get('tab') || '').trim().toLowerCase();
    const rawHash = String(hash || '').trim();
    const hasHashData = /(?:^#|[#&])d=/.test(rawHash);
    return {
      code,
      validCode: /^[A-Za-z0-9]{8,16}$/.test(code),
      portalCode,
      validPortalCode: /^[A-Za-z0-9]{10,16}$/.test(portalCode),
      day,
      tab,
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

  async function fetchStudentPortalByCode(code, day = null, fetchFn = globalThis.fetch) {
    const cfg = await loadPublicConfig(fetchFn);
    const endpoint = cfg.url + '/rest/v1/rpc/wayon_get_student_portal';
    const cleanDay = typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day.trim()) ? day.trim() : null;
    const res = await fetchFn(endpoint, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'apikey': cfg.key,
        'Authorization': 'Bearer ' + cfg.key,
      },
      body: JSON.stringify({ p_code: code, p_day: cleanDay }),
    });
    if (!res.ok) {
      throw new Error('HTTP ' + res.status);
    }
    const data = await res.json();
    if (!data || typeof data !== 'object' || !Array.isArray(data.items)) {
      return null;
    }
    const items = data.items.map(sanitizeIncomingItem).filter(Boolean).slice(0, 300);
    const speaking = Array.isArray(data.speaking)
      ? data.speaking.map(sanitizeSpeakingTopic).filter(Boolean).slice(0, 60)
      : [];
    const rawTitle = String(data.title || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 120);
    const title = (!rawTitle || rawTitle === '每日读背') ? '每日积累' : rawTitle;
    const recentDays = Array.isArray(data.recent_days)
      ? data.recent_days.map(d => String(d || '').trim()).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(0, 14)
      : [];
    const today = /^\d{4}-\d{2}-\d{2}$/.test(String(data.today || '')) ? String(data.today) : '';
    const activeDay = /^\d{4}-\d{2}-\d{2}$/.test(String(data.active_day || '')) ? String(data.active_day) : today;
    return {
      portal: true,
      code: String(data.code || code),
      title,
      today,
      active_day: activeDay,
      has_today: Boolean(data.has_today),
      recent_days: recentDays,
      items,
      speaking,
      updated_at: data.updated_at || null,
    };
  }

  // Export pure helpers immediately for tests & inspection
  globalThis.wayonVocabList = {
    STORAGE_KEYS,
    PAUSE_MS,
    SPEED_OPTIONS,
    MR_SPEED_OPTIONS,
    YOUDAO_MAX_LEN,
    speakableWordText,
    splitSpeakableSegments,
    splitSpeakingChunks,
    sanitizeSpeakingTopic,
    youdaoVoiceUrl,
    decodeFallbackHash,
    parseBundlePayload,
    groupItemsBySection,
    groupItemsBySubjectAndSection,
    normalizeMergedHeading,
    isPurePronunciationItem,
    resolveQueryParams,
    pickNaturalVoice,
    fetchSharedListByCode,
    fetchStudentPortalByCode,
    normalizeWordKey,
    lookupWordEntry,
    buildParagraphSegments,
    findActiveTiming,
    formatTime,
    buildReadingAudioUrls,
    getPortalState: () => ({
      mode: 'none',
      portalCode: '',
      activeDay: '',
      activeTabType: 'vocab',
      title: '',
      items: [],
      accent: 'us',
      getStarredWords: () => [],
      playWordText: () => Promise.resolve(false),
      stopPlayback: () => {},
    }),
  };

  // ---------- Browser Runtime ----------
  if (typeof document === 'undefined' || !document.getElementById('vocab-list-root')) {
    return;
  }

  const els = {
    brandName: document.querySelector?.('.brand-name') || null,
    footerText: document.getElementById('site-footer-text'),
    portalRefreshBtn: document.getElementById('portal-refresh-btn'),
    themeBtn: document.getElementById('theme-toggle-btn'),
    headerCount: document.getElementById('header-count-badge'),
    accentUsBtn: document.getElementById('accent-us-btn'),
    accentUkBtn: document.getElementById('accent-uk-btn'),
    maskSwitch: document.querySelector?.('.mask-switch') || null,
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
    metaLive: document.getElementById('meta-live'),
    metaDate: document.getElementById('meta-date'),
    metaOffline: document.getElementById('meta-offline'),
    listTitle: document.getElementById('list-title'),
    listHint: document.getElementById('list-hint'),
    printHeader: document.getElementById('vl-print-header'),
    portalNotice: document.getElementById('portal-notice'),
    portalDaysWrap: document.getElementById('portal-days-wrap'),
    portalDateTrigger: document.getElementById('portal-date-trigger'),
    portalDateLabel: document.getElementById('portal-date-label'),
    portalDays: document.getElementById('portal-days'),
    portalEmptyState: document.getElementById('portal-empty-state'),
    portalEmptyTitle: document.getElementById('portal-empty-title'),
    portalEmptyMessage: document.getElementById('portal-empty-message'),
    portalEmptyRefreshBtn: document.getElementById('portal-empty-refresh-btn'),
    bundleTabsWrap: document.getElementById('bundle-tabs-wrap'),
    bundleTabs: document.getElementById('bundle-tabs'),
    starFilterBar: document.getElementById('star-filter-bar'),
    starFilterSummary: document.getElementById('star-filter-summary'),
    starOnlyBtn: document.getElementById('star-only-btn'),
    starPlayNowBtn: document.getElementById('star-play-now-btn'),
    starClearBtn: document.getElementById('star-clear-btn'),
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
    dockStarBtn: document.getElementById('dock-star-btn'),
    dockStarLabel: document.getElementById('dock-star-label'),
    loopBtn: document.getElementById('loop-btn'),
    // Inline Morning Reading elements
    readingView: document.getElementById('reading-view'),
    mrLoading: document.getElementById('mr-loading'),
    mrError: document.getElementById('mr-error'),
    mrErrorMsg: document.getElementById('mr-error-msg'),
    mrRetryBtn: document.getElementById('mr-retry-btn'),
    mrContent: document.getElementById('mr-content'),
    mrMetaId: document.getElementById('mr-meta-id'),
    mrMetaMode: document.getElementById('mr-meta-mode'),
    mrMetaSource: document.getElementById('mr-meta-source'),
    mrMetaWords: document.getElementById('mr-meta-words'),
    mrFullscreenLink: document.getElementById('mr-fullscreen-link'),
    mrTitle: document.getElementById('mr-title'),
    mrTitleZh: document.getElementById('mr-title-zh'),
    mrBody: document.getElementById('mr-body'),
    mrSecTranslation: document.getElementById('mr-sec-translation'),
    mrContentTranslation: document.getElementById('mr-content-translation'),
    mrSecVocab: document.getElementById('mr-sec-vocab'),
    mrVocabCount: document.getElementById('mr-vocab-count'),
    mrContentVocab: document.getElementById('mr-content-vocab'),
    mrSecPhrases: document.getElementById('mr-sec-phrases'),
    mrPhrasesCount: document.getElementById('mr-phrases-count'),
    mrContentPhrases: document.getElementById('mr-content-phrases'),
    mrSecNotes: document.getElementById('mr-sec-notes'),
    mrNotesCount: document.getElementById('mr-notes-count'),
    mrContentNotes: document.getElementById('mr-content-notes'),
    mrPlayerDock: document.getElementById('reading-player-dock'),
    mrAudio: document.getElementById('mr-audio'),
    mrLoopStrip: document.getElementById('mr-loop-strip'),
    mrLoopLabel: document.getElementById('mr-loop-label'),
    mrPrevSentBtn: document.getElementById('mr-prev-sent-btn'),
    mrNextSentBtn: document.getElementById('mr-next-sent-btn'),
    mrCloseLoopBtn: document.getElementById('mr-close-loop-btn'),
    mrTimeCurrent: document.getElementById('mr-time-current'),
    mrScrubber: document.getElementById('mr-scrubber'),
    mrTimeDuration: document.getElementById('mr-time-duration'),
    mrSpeedBtn: document.getElementById('mr-speed-btn'),
    mrSpeedLabel: document.getElementById('mr-speed-label'),
    mrSpeedMenu: document.getElementById('mr-speed-menu'),
    mrPlayPauseBtn: document.getElementById('mr-play-pause-btn'),
    mrLoopBtn: document.getElementById('mr-loop-btn'),
    mrPopover: document.getElementById('mr-word-popover'),
    mrWpWord: document.getElementById('mr-wp-word'),
    mrWpPos: document.getElementById('mr-wp-pos'),
    mrWpCloseBtn: document.getElementById('mr-wp-close-btn'),
    mrWpUsBtn: document.getElementById('mr-wp-us-btn'),
    mrWpUkBtn: document.getElementById('mr-wp-uk-btn'),
    mrWpIpaUs: document.getElementById('mr-wp-ipa-us'),
    mrWpIpaUk: document.getElementById('mr-wp-ipa-uk'),
    mrWpMeaning: document.getElementById('mr-wp-meaning'),
    mrWpLemma: document.getElementById('mr-wp-lemma'),
    mrWpPlaySentBtn: document.getElementById('mr-wp-play-sent-btn'),
    mrWpLoopSentBtn: document.getElementById('mr-wp-loop-sent-btn'),
    speakingView: document.getElementById('speaking-view'),
    toast: document.getElementById('toast'),
    liveStatus: document.getElementById('live-status'),
  };

  function loadStarredSet() {
    const raw = safeStorageGet(STORAGE_KEYS.starred);
    if (!raw) return new Set();
    try {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        return new Set(arr.map(v => String(v || '').trim().toLowerCase()).filter(Boolean));
      }
    } catch {}
    return new Set();
  }

  function saveStarredSet(set) {
    try {
      const arr = Array.from(set).slice(-1000);
      safeStorageSet(STORAGE_KEYS.starred, arr.length ? JSON.stringify(arr) : null);
    } catch {}
  }

  function itemStarKey(item) {
    const raw = String(item?.word || '').trim();
    if (!raw) return '';
    const base = cleanWordBase(raw).replace(/\s+/g, ' ').trim().toLowerCase();
    return base || raw.toLowerCase();
  }

  function createStarIcon() {
    if (typeof document.createElementNS === 'function') {
      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '1.85');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
      svg.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', 'M12 2.9l2.85 5.77 6.37.93-4.61 4.49 1.09 6.34L12 17.44l-5.7 2.99 1.09-6.34L2.78 9.6l6.37-.93L12 2.9z');
      svg.append(path);
      return svg;
    }
    const span = document.createElement('span');
    span.setAttribute('aria-hidden', 'true');
    span.textContent = '★';
    return span;
  }

  const state = {
    title: '重点词汇清单',
    sourceMode: 'none',
    isPortal: false,
    portalCode: '',
    portalToday: '',
    portalActiveDay: '',
    portalRecentDays: [],
    portalSpeaking: [],
    requestedTab: '',
    portalLastFetchAt: 0,
    portalLoading: false,
    isBundle: false,
    bundleTabs: [],
    activeTabId: '',
    activeTabType: 'vocab',
    items: [],
    itemEls: [],
    starredSet: loadStarredSet(),
    onlyStarred: false,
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

  const mrState = {
    dataPromise: null,
    dictPromise: null,
    audioBase: DEFAULT_AUDIO_BASE,
    passagesById: null,
    dictEntries: null,
    timingsCache: new Map(),
    activePassage: null,
    activeMode: '朗读',
    activeTimings: null,
    speed: MR_SPEED_OPTIONS.includes(Number(safeStorageGet(STORAGE_KEYS.mrSpeed))) ? Number(safeStorageGet(STORAGE_KEYS.mrSpeed)) : 1,
    loopSentenceIndex: null,
    activeWordIdx: null,
    activeSentIdx: null,
    selectedWordEl: null,
    popoverWord: null,
    wordElsByIdx: new Map(),
    sentElsByIdx: new Map(),
    rafId: 0,
    loadSeq: 0,
    scrubbing: false,
  };

  const spState = {
    audio: null,
    pubCfgPromise: null,
    blobCache: new Map(),
    activeBtn: null,
    seq: 0,
    abortCtrl: null,
    timers: new Set(),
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
    if (state.activeTabType === 'reading' && mrState.activePassage) {
      void switchReadingAccent(accent);
    } else if (state.activeTabType === 'speaking') {
      stopSpeakingAudio();
    }
    showToast(accent === 'uk' ? '已切换为英音 (UK)' : '已切换为美音 (US)', 1400);
    announce(accent === 'uk' ? '已切换为英音' : '已切换为美音');
    emitPortalReady();
  }

  els.accentUsBtn?.addEventListener('click', () => setAccent('us'));
  els.accentUkBtn?.addEventListener('click', () => setAccent('uk'));

  function isItemStarred(item) {
    const key = itemStarKey(item);
    return Boolean(key && state.starredSet.has(key));
  }

  function getPlayableIndices() {
    if (!state.items.length) return [];
    if (!state.onlyStarred) return state.items.map((_, i) => i);
    const out = [];
    for (let i = 0; i < state.items.length; i++) {
      if (isItemStarred(state.items[i])) out.push(i);
    }
    return out;
  }

  function syncPrintHeader() {
    if (!els.printHeader) return;
    els.printHeader.textContent = '';
    const left = document.createElement('span');
    const scopeSuffix = state.onlyStarred ? ' · 仅标星词' : '';
    const modeLabel = state.mask === 'en'
      ? '英文默写卷（遮英文）' + scopeSuffix
      : state.mask === 'zh'
        ? '词义默写卷（遮中文）' + scopeSuffix
        : '复习词单' + scopeSuffix;
    left.textContent = modeLabel;

    const right = document.createElement('span');
    right.textContent = (state.mask === 'en' || state.mask === 'zh')
      ? '姓名：____________   日期：____________'
      : 'Wayon 维安教育';
    els.printHeader.append(left, right);
  }

  function syncStarUi() {
    let starredCount = 0;
    for (let i = 0; i < state.items.length; i++) {
      const starred = isItemStarred(state.items[i]);
      if (starred) starredCount++;
      const li = state.itemEls[i];
      if (li) {
        li.classList.toggle('is-starred', starred);
        const btn = li.querySelector?.('.vl-star-btn');
        if (btn) {
          btn.setAttribute('aria-pressed', String(starred));
          btn.setAttribute('aria-label', (starred ? '取消标记：' : '标记还没记住：') + state.items[i].word);
          btn.setAttribute('title', starred ? '已标记还没记住（点击取消）' : '标记还没记住');
        }
      }
    }

    if (starredCount === 0 && state.onlyStarred) {
      state.onlyStarred = false;
    }

    if (els.listRoot) {
      els.listRoot.classList.toggle('is-star-only', state.onlyStarred);
      if (typeof els.listRoot.querySelectorAll === 'function') {
        for (const sec of els.listRoot.querySelectorAll('.vl-section')) {
          const hasStarred = Boolean(sec.querySelector?.('.vl-item.is-starred'));
          sec.classList.toggle('is-empty-filter', state.onlyStarred && !hasStarred);
        }
        for (const grp of els.listRoot.querySelectorAll('.vl-subject-group')) {
          const hasStarred = Boolean(grp.querySelector?.('.vl-item.is-starred'));
          grp.classList.toggle('is-empty-filter', state.onlyStarred && !hasStarred);
        }
      }
    }

    const showBar = state.activeTabType === 'vocab' && starredCount > 0;
    if (els.starFilterBar) els.starFilterBar.hidden = !showBar;
    if (els.starFilterSummary) {
      els.starFilterSummary.textContent = '⭐ 已标 ' + starredCount + ' 个还没记住';
    }
    if (els.starOnlyBtn) {
      els.starOnlyBtn.setAttribute('aria-pressed', String(state.onlyStarred));
      els.starOnlyBtn.textContent = state.onlyStarred ? '查看全部' : '只看标星';
    }
    if (els.dockStarBtn) {
      els.dockStarBtn.hidden = starredCount === 0;
      els.dockStarBtn.setAttribute('aria-pressed', String(state.onlyStarred));
    }
    if (els.dockStarLabel) {
      els.dockStarLabel.textContent = starredCount > 0 ? '标星 ' + starredCount : '标星';
    }

    syncPrintHeader();
    updateStatusBar(state.statusNote);
  }

  function setOnlyStarred(next, { autoPlay = false } = {}) {
    const starredIndices = [];
    for (let i = 0; i < state.items.length; i++) {
      if (isItemStarred(state.items[i])) starredIndices.push(i);
    }
    if (next && !starredIndices.length) {
      showToast('先点词条右侧 ⭐ 标记还没记住的词', 1800);
      return;
    }
    const changed = state.onlyStarred !== Boolean(next);
    state.onlyStarred = Boolean(next);
    if (changed && state.playing && !autoPlay) {
      stopPlayback({ keepActive: false });
    }
    syncStarUi();
    if (autoPlay) {
      startAutoRead(starredIndices[0]);
      showToast('开始连播 ' + starredIndices.length + ' 个标星词', 1600);
    } else if (changed) {
      showToast(state.onlyStarred ? '已筛选：只看 ' + starredIndices.length + ' 个标星词' : '已恢复显示全部词条', 1400);
    }
  }

  function toggleItemStar(idx) {
    const item = state.items[idx];
    if (!item) return;
    const key = itemStarKey(item);
    if (!key) return;
    const wasStarred = state.starredSet.has(key);
    if (wasStarred) state.starredSet.delete(key);
    else state.starredSet.add(key);
    saveStarredSet(state.starredSet);
    const wasOnly = state.onlyStarred;
    syncStarUi();
    if (wasOnly && !state.onlyStarred) {
      if (state.playing) stopPlayback({ keepActive: false });
      showToast('本单标星词已全部掌握，已恢复全部词条', 1800);
    } else {
      showToast(wasStarred ? '已取消标星' : '⭐ 已标记为还没记住', 1200);
    }
    emitPortalReady();
  }

  function clearCurrentListStars() {
    let removed = 0;
    for (const item of state.items) {
      const key = itemStarKey(item);
      if (key && state.starredSet.delete(key)) removed++;
    }
    if (!removed) return;
    saveStarredSet(state.starredSet);
    if (state.onlyStarred && state.playing) stopPlayback({ keepActive: false });
    state.onlyStarred = false;
    syncStarUi();
    showToast('已清空本单 ' + removed + ' 个标星', 1500);
    emitPortalReady();
  }

  els.starOnlyBtn?.addEventListener('click', () => setOnlyStarred(!state.onlyStarred));
  els.starPlayNowBtn?.addEventListener('click', () => setOnlyStarred(true, { autoPlay: true }));
  els.starClearBtn?.addEventListener('click', clearCurrentListStars);
  els.dockStarBtn?.addEventListener('click', () => {
    closeDockMenus();
    setOnlyStarred(!state.onlyStarred);
  });
  globalThis.addEventListener?.('beforeprint', syncPrintHeader);

  function syncMaskUi() {
    els.maskAllBtn?.setAttribute('aria-pressed', String(state.mask === 'all'));
    els.maskEnBtn?.setAttribute('aria-pressed', String(state.mask === 'en'));
    els.maskZhBtn?.setAttribute('aria-pressed', String(state.mask === 'zh'));
    if (els.listRoot) els.listRoot.dataset.mask = state.mask;
    if (els.listHint) {
      if (state.mask === 'en') {
        els.listHint.textContent = '遮英文自测：点击遮挡词条可偷看 · 点右侧喇叭只听发音不剧透 · 打印自动出默写横线卷';
      } else if (state.mask === 'zh') {
        els.listHint.textContent = '遮中文自测：看英文回忆释义，点击中文区域可揭晓 · 打印自动出写义默写卷';
      } else {
        els.listHint.textContent = '轻触任意词条立即听发音 · 点 ⭐ 标记还没记住的词 · 底部支持连播与跟读';
      }
    }
    syncPrintHeader();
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
    if (els.mrSpeedMenu) els.mrSpeedMenu.hidden = true;
    els.pauseBtn?.setAttribute('aria-expanded', 'false');
    els.speedBtn?.setAttribute('aria-expanded', 'false');
    els.mrSpeedBtn?.setAttribute('aria-expanded', 'false');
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
    const scope = getPlayableIndices();
    const total = scope.length;
    if (!total) {
      els.playerProgress.textContent = '暂无词条';
      els.playerCurrentWord.textContent = '';
      return;
    }
    const scopeTag = state.onlyStarred ? '标星 ' : '';
    if (state.currentIndex >= 0 && state.currentIndex < state.items.length) {
      const posInScope = scope.indexOf(state.currentIndex);
      const displayPos = posInScope >= 0 ? (posInScope + 1) : (state.currentIndex + 1);
      const displayTotal = posInScope >= 0 ? total : state.items.length;
      const idxLabel = scopeTag + displayPos + ' / ' + displayTotal;
      els.playerProgress.textContent = state.statusNote ? idxLabel + ' · ' + state.statusNote : idxLabel;
      const item = state.items[state.currentIndex];
      const hideCurrentWord =
        state.mask === 'en' &&
        !isPurePronunciationItem(item) &&
        !state.itemEls[state.currentIndex]?.classList.contains('is-peeked');
      els.playerCurrentWord.lang = hideCurrentWord ? 'zh-CN' : 'en';
      els.playerCurrentWord.textContent = hideCurrentWord ? '听音回忆（已遮英文）' : item.word;
    } else {
      els.playerProgress.textContent = state.onlyStarred ? ('标星 ' + total + ' 项') : ('共 ' + total + ' 项');
      els.playerCurrentWord.lang = 'zh-CN';
      els.playerCurrentWord.textContent = state.onlyStarred ? '点击播放连播标星词' : '点击播放开始顺序跟读';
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

  function speakWithWebSpeech(text, token, opts) {
    return new Promise(resolve => {
      if (token !== state.playToken) { resolve(false); return; }
      const synth = globalThis.speechSynthesis;
      const Utter = globalThis.SpeechSynthesisUtterance;
      if (!synth || typeof Utter !== 'function') { resolve(false); return; }
      if (!voicesReadyBound && 'onvoiceschanged' in synth) {
        voicesReadyBound = true;
        try { synth.addEventListener?.('voiceschanged', () => {}); } catch {}
      }
      const accent = opts?.accent || state.accent;
      const speed = opts?.speed || state.speed;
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
      const voice = pickNaturalVoice(accent, voices);
      if (voice) {
        utter.voice = voice;
        utter.lang = voice.lang || (accent === 'uk' ? 'en-GB' : 'en-US');
      } else {
        utter.lang = accent === 'uk' ? 'en-GB' : 'en-US';
      }
      utter.rate = speed;
      utter.pitch = 1;
      utter.onend = () => done(true);
      utter.onerror = () => done(false);
      // Guard against occasional WebKit bug where onend never fires
      const estMs = Math.max(4000, Math.min(20000, text.length * 140 / Math.max(0.5, speed)));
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
  function playYoudaoAudioSync(text, token, opts) {
    const audio = els.audio;
    const accent = opts?.accent || state.accent;
    const speed = opts?.speed || state.speed;
    if (!audio || text.length > YOUDAO_MAX_LEN) {
      return speakWithWebSpeech(text, token, { accent, speed });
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
        speakWithWebSpeech(text, token, { accent, speed }).then(resolve);
      };

      const finish = (ok) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(ok);
      };

      const applyRate = () => {
        try { audio.playbackRate = speed; } catch {}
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
        audio.src = youdaoVoiceUrl(text, accent);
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

  function playWordText(text, opts = {}) {
    const raw = typeof text === 'string' ? text : String(text?.word || '');
    const segments = splitSpeakableSegments(raw);
    if (!segments.length) return Promise.resolve(false);
    closeDockMenus();
    state.playToken++;
    const token = state.playToken;
    state.playing = false;
    cancelActiveAudioOnly();
    setSpeakingRow(-1);
    syncPlayerControlsUi();
    const accent = opts?.accent === 'uk' ? 'uk' : (opts?.accent === 'us' ? 'us' : state.accent);
    const speed = SPEED_OPTIONS.includes(Number(opts?.speed)) ? Number(opts?.speed) : state.speed;
    const firstPromise = playYoudaoAudioSync(segments[0], token, { accent, speed });
    if (segments.length === 1) return firstPromise;
    return firstPromise.then(async (ok) => {
      for (let i = 1; i < segments.length; i++) {
        if (token !== state.playToken) return false;
        await waitMs(PAIR_GAP_MS, token);
        if (token !== state.playToken) return false;
        const segOk = await playYoudaoAudioSync(segments[i], token, { accent, speed });
        ok = ok || segOk;
      }
      return ok;
    });
  }

  function getPortalState() {
    const mode = state.isPortal && state.portalCode ? 'portal' : state.sourceMode;
    const inVocabTab = state.activeTabType === 'vocab';
    const items = inVocabTab
      ? state.items.filter(it => it && it.kind !== 'reading').map(it => ({ ...it }))
      : [];
    return {
      mode,
      portalCode: state.isPortal ? state.portalCode : '',
      activeDay: state.isPortal ? (state.portalActiveDay || state.portalToday || '') : '',
      activeTabType: state.activeTabType,
      title: state.title,
      items,
      accent: state.accent,
      getStarredWords: () => (
        inVocabTab
          ? state.items.filter(it => it && it.kind !== 'reading' && isItemStarred(it)).map(it => it.word)
          : []
      ),
      playWordText,
      stopPlayback: () => stopPlayback({ keepActive: false }),
    };
  }

  function emitPortalReady() {
    try {
      const detail = getPortalState();
      const target = typeof window !== 'undefined' ? window : globalThis;
      if (target && typeof target.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        target.dispatchEvent(new CustomEvent('wayon:vocab-list-ready', { detail }));
      }
    } catch {}
  }

  globalThis.wayonVocabList.getPortalState = getPortalState;

  function startAutoRead(startIdx) {
    const scope = getPlayableIndices();
    if (!scope.length) {
      showToast(state.onlyStarred ? '当前没有标星词条' : '当前词单暂无可朗读英文', 1800);
      return;
    }
    closeDockMenus();
    state.playToken++;
    const token = state.playToken;
    cancelActiveAudioOnly();

    let pos = 0;
    if (Number.isInteger(startIdx)) {
      const hit = scope.indexOf(startIdx);
      if (hit >= 0) pos = hit;
    } else if (state.currentIndex >= 0) {
      const hit = scope.indexOf(state.currentIndex);
      if (hit >= 0) pos = hit;
    }

    state.playing = true;
    syncPlayerControlsUi();

    // Advance to the first speakable item synchronously so the Play click gesture unlocks <audio> on WeChat iOS
    let startPos = pos;
    for (let step = 0; step < scope.length; step++) {
      const candidatePos = (pos + step) % scope.length;
      if (splitSpeakableSegments(state.items[scope[candidatePos]]).length) {
        startPos = candidatePos;
        break;
      }
    }
    let idx = scope[startPos];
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
      let curPos = startPos;
      while (token === state.playToken && state.playing) {
        const activeScope = getPlayableIndices();
        if (!activeScope.length || !activeScope.some(i => splitSpeakableSegments(state.items[i]).length > 0)) {
          state.playing = false;
          setSpeakingRow(-1);
          syncPlayerControlsUi();
          updateStatusBar('已播完');
          return;
        }
        if (curPos >= activeScope.length) curPos = 0;
        idx = activeScope[curPos];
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
          const isLast = curPos >= activeScope.length - 1;
          if (!isLast || state.loop) {
            updateStatusBar('跟读停顿…');
            await waitMs(PAUSE_MS[state.pause] || PAUSE_MS.medium, token);
            if (token !== state.playToken) return;
          }
        }

        if (curPos + 1 < activeScope.length) {
          curPos++;
        } else if (state.loop) {
          curPos = 0;
        } else {
          state.playing = false;
          setSpeakingRow(-1);
          setActiveRow(activeScope[0]);
          syncPlayerControlsUi();
          updateStatusBar('已播完');
          announce(state.onlyStarred ? '标星词朗读已完成' : '整单朗读已完成');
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
    const scope = getPlayableIndices();
    if (!scope.length) return;
    const curPos = scope.indexOf(state.currentIndex);
    const prevIdx = curPos > 0 ? scope[curPos - 1] : scope[scope.length - 1];
    if (state.playing) startAutoRead(prevIdx);
    else {
      setActiveRow(prevIdx, { scroll: true });
      playSingleItem(prevIdx);
    }
  });

  els.nextBtn?.addEventListener('click', () => {
    const scope = getPlayableIndices();
    if (!scope.length) return;
    const curPos = scope.indexOf(state.currentIndex);
    const nextIdx = curPos >= 0 && curPos + 1 < scope.length ? scope[curPos + 1] : scope[0];
    if (state.playing) startAutoRead(nextIdx);
    else {
      setActiveRow(nextIdx, { scroll: true });
      playSingleItem(nextIdx);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeDockMenus();
      closeWordPopover();
      return;
    }
    const tag = String(e.target?.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'A') return;
    if (state.activeTabType === 'reading' && mrState.activePassage) {
      if (e.key === ' ') {
        e.preventDefault();
        toggleReadingPlayPause();
      }
      return;
    }
    if (!state.items.length) return;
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

  // ---------- Inline Morning Reading Controller (lazy-loaded on demand for bundle tabs) ----------
  function closeWordPopover() {
    if (els.mrPopover) els.mrPopover.hidden = true;
    if (mrState.selectedWordEl) {
      mrState.selectedWordEl.classList.remove('is-selected-word');
      mrState.selectedWordEl = null;
    }
    mrState.popoverWord = null;
  }

  function clearReadingHighlight() {
    if (mrState.activeWordIdx !== null) {
      mrState.wordElsByIdx.get(mrState.activeWordIdx)?.classList.remove('is-active-word');
      mrState.activeWordIdx = null;
    }
    if (mrState.activeSentIdx !== null) {
      mrState.sentElsByIdx.get(mrState.activeSentIdx)?.classList.remove('is-active-sentence');
      mrState.activeSentIdx = null;
    }
  }

  function stopReadingRaf() {
    if (mrState.rafId && typeof globalThis.cancelAnimationFrame === 'function') {
      globalThis.cancelAnimationFrame(mrState.rafId);
    }
    mrState.rafId = 0;
  }

  function syncReadingPlayerUi() {
    const playing = Boolean(els.mrAudio && !els.mrAudio.paused && !els.mrAudio.ended);
    if (els.mrPlayPauseBtn) {
      els.mrPlayPauseBtn.setAttribute('aria-pressed', String(playing));
      els.mrPlayPauseBtn.setAttribute('aria-label', playing ? '暂停晨读' : '播放晨读');
    }
    if (els.mrSpeedLabel) {
      els.mrSpeedLabel.textContent = (mrState.speed === 1 ? '1.0' : String(mrState.speed)) + 'x';
    }
    if (els.mrSpeedMenu) {
      for (const b of els.mrSpeedMenu.querySelectorAll('.dock-opt')) {
        b.setAttribute('aria-pressed', String(Number(b.dataset.mrSpeed) === mrState.speed));
      }
    }
    const looping = mrState.loopSentenceIndex !== null;
    if (els.mrLoopBtn) els.mrLoopBtn.setAttribute('aria-pressed', String(looping));
    if (els.mrLoopStrip) els.mrLoopStrip.hidden = !looping;
    if (looping && els.mrLoopLabel) {
      const totalSents = mrState.activeTimings?.sentences?.length || mrState.activePassage?.sentences?.length || 1;
      els.mrLoopLabel.textContent = '单句循环 · 第 ' + (mrState.loopSentenceIndex + 1) + ' / ' + totalSents + ' 句';
    }
  }

  function updateReadingScrubber() {
    const audio = els.mrAudio;
    if (!audio) return;
    const dur = Number.isFinite(audio.duration) && audio.duration > 0
      ? audio.duration
      : ((mrState.activeTimings?.durationMs || 0) / 1000);
    const cur = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    if (els.mrTimeCurrent) els.mrTimeCurrent.textContent = formatTime(cur);
    if (els.mrTimeDuration) els.mrTimeDuration.textContent = formatTime(dur);
    if (els.mrScrubber && !mrState.scrubbing) {
      const ratio = dur > 0 ? Math.max(0, Math.min(1, cur / dur)) : 0;
      els.mrScrubber.value = String(Math.round(ratio * 1000));
      els.mrScrubber.style?.setProperty?.('--progress', (ratio * 100).toFixed(1) + '%');
    }
  }

  function getSentenceTimingRange(si) {
    const sents = mrState.activeTimings?.sentences;
    if (!Array.isArray(sents) || !sents.length) return null;
    return sents.find(s => (typeof s.si === 'number' ? s.si : -1) === si) || sents[si] || null;
  }

  function tickReadingSync() {
    const audio = els.mrAudio;
    if (!audio) return;
    updateReadingScrubber();
    const currentMs = (audio.currentTime || 0) * 1000;

    if (mrState.loopSentenceIndex !== null && !audio.paused) {
      const range = getSentenceTimingRange(mrState.loopSentenceIndex);
      if (range && currentMs >= range.e + 80) {
        try { audio.currentTime = Math.max(0, range.s / 1000); } catch {}
      }
    }

    if (mrState.activeTimings) {
      const hit = findActiveTiming(mrState.activeTimings, currentMs);
      if (hit.sentenceIndex !== mrState.activeSentIdx) {
        if (mrState.activeSentIdx !== null) {
          mrState.sentElsByIdx.get(mrState.activeSentIdx)?.classList.remove('is-active-sentence');
        }
        mrState.activeSentIdx = hit.sentenceIndex;
        if (hit.sentenceIndex !== null) {
          mrState.sentElsByIdx.get(hit.sentenceIndex)?.classList.add('is-active-sentence');
        }
      }
      if (hit.wordIndex !== mrState.activeWordIdx) {
        if (mrState.activeWordIdx !== null) {
          mrState.wordElsByIdx.get(mrState.activeWordIdx)?.classList.remove('is-active-word');
        }
        mrState.activeWordIdx = hit.wordIndex;
        if (hit.wordIndex !== null) {
          mrState.wordElsByIdx.get(hit.wordIndex)?.classList.add('is-active-word');
        }
      }
    }

    if (!audio.paused && !audio.ended && typeof globalThis.requestAnimationFrame === 'function') {
      mrState.rafId = globalThis.requestAnimationFrame(tickReadingSync);
    } else {
      mrState.rafId = 0;
    }
  }

  function startReadingRaf() {
    stopReadingRaf();
    tickReadingSync();
  }

  function stopReadingAudio() {
    stopReadingRaf();
    if (els.mrAudio) {
      try { els.mrAudio.pause(); } catch {}
    }
    clearReadingHighlight();
    syncReadingPlayerUi();
  }

  function playReadingAtSync(startSec) {
    const audio = els.mrAudio;
    const passage = mrState.activePassage;
    if (!audio || !passage) return;
    stopPlayback({ keepActive: false });
    const urls = buildReadingAudioUrls(mrState.audioBase, state.accent, passage.code);
    if (audio.src !== urls.mp3) {
      audio.src = urls.mp3;
    }
    try { audio.playbackRate = mrState.speed; } catch {}
    if (typeof startSec === 'number' && Number.isFinite(startSec) && startSec >= 0) {
      try { audio.currentTime = startSec; } catch {}
    }
    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        try { audio.playbackRate = mrState.speed; } catch {}
        syncReadingPlayerUi();
        startReadingRaf();
      }).catch(() => {
        syncReadingPlayerUi();
        showToast('晨读音频播放受限，请轻点播放按钮重试', 2000);
      });
    } else {
      syncReadingPlayerUi();
      startReadingRaf();
    }
  }

  function playReadingFromSentence(si, { enableLoop = false } = {}) {
    if (enableLoop) mrState.loopSentenceIndex = si;
    else if (mrState.loopSentenceIndex !== null) mrState.loopSentenceIndex = si;
    syncReadingPlayerUi();
    const range = getSentenceTimingRange(si);
    playReadingAtSync(range ? Math.max(0, range.s / 1000) : 0);
  }

  function toggleReadingPlayPause() {
    const audio = els.mrAudio;
    if (!audio || !mrState.activePassage) return;
    closeDockMenus();
    if (!audio.paused && !audio.ended) {
      stopReadingRaf();
      try { audio.pause(); } catch {}
      syncReadingPlayerUi();
    } else if (mrState.loopSentenceIndex !== null) {
      playReadingFromSentence(mrState.loopSentenceIndex, { enableLoop: true });
    } else {
      playReadingAtSync();
    }
  }

  async function ensureReadingAssets() {
    if (!mrState.dataPromise) {
      mrState.dataPromise = (async () => {
        const res = await globalThis.fetch('./reading-data.json', { cache: 'default' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        mrState.audioBase = (data && typeof data.audioBase === 'string' && data.audioBase) || DEFAULT_AUDIO_BASE;
        const map = new Map();
        for (const p of (Array.isArray(data?.passages) ? data.passages : [])) {
          if (p && Number.isInteger(p.id)) map.set(p.id, p);
        }
        mrState.passagesById = map;
        return map;
      })().catch((err) => {
        mrState.dataPromise = null;
        throw err;
      });
    }
    if (!mrState.dictPromise) {
      mrState.dictPromise = (async () => {
        try {
          const res = await globalThis.fetch('./reading-dict.json', { cache: 'default' });
          if (!res.ok) return {};
          const dict = await res.json();
          mrState.dictEntries = (dict && typeof dict.entries === 'object' && dict.entries) || {};
          return mrState.dictEntries;
        } catch {
          mrState.dictEntries = {};
          return {};
        }
      })();
    }
    const [passagesById] = await Promise.all([mrState.dataPromise, mrState.dictPromise]);
    return passagesById;
  }

  async function loadReadingTimings(passage, accent) {
    if (!passage) return null;
    const key = accent + ':' + passage.code;
    if (mrState.timingsCache.has(key)) return mrState.timingsCache.get(key);
    try {
      const urls = buildReadingAudioUrls(mrState.audioBase, accent, passage.code);
      const res = await globalThis.fetch(urls.timings, { cache: 'default' });
      if (!res.ok) return null;
      const json = await res.json();
      mrState.timingsCache.set(key, json);
      return json;
    } catch {
      return null;
    }
  }

  async function switchReadingAccent(accent) {
    const passage = mrState.activePassage;
    if (!passage || !els.mrAudio) return;
    const wasPlaying = !els.mrAudio.paused && !els.mrAudio.ended;
    const prevTime = els.mrAudio.currentTime || 0;
    const urls = buildReadingAudioUrls(mrState.audioBase, accent, passage.code);
    els.mrAudio.src = urls.mp3;
    try { els.mrAudio.playbackRate = mrState.speed; } catch {}
    if (wasPlaying) {
      playReadingAtSync(prevTime);
    } else {
      updateReadingScrubber();
    }
    const timings = await loadReadingTimings(passage, accent);
    if (mrState.activePassage === passage && state.accent === accent) {
      mrState.activeTimings = timings;
      updateReadingScrubber();
      syncReadingPlayerUi();
    }
  }

  function speakReadingWordSync(wordText, accent) {
    const clean = speakableWordText(wordText);
    if (!clean) return;
    state.playToken++;
    const token = state.playToken;
    cancelActiveAudioOnly();
    void playYoudaoAudioSync(clean, token, { accent: accent === 'uk' ? 'uk' : 'us', speed: 1 });
  }

  function openWordPopover(wordEl, tokenInfo) {
    if (!els.mrPopover || !mrState.activePassage) return;
    closeDockMenus();
    if (mrState.selectedWordEl) mrState.selectedWordEl.classList.remove('is-selected-word');
    mrState.selectedWordEl = wordEl;
    wordEl.classList.add('is-selected-word');

    const entry = lookupWordEntry(tokenInfo.key, tokenInfo.text, mrState.dictEntries, mrState.activePassage.vocab);
    mrState.popoverWord = { ...entry, si: tokenInfo.si };

    if (els.mrWpWord) els.mrWpWord.textContent = entry.word || tokenInfo.text;
    if (els.mrWpPos) {
      els.mrWpPos.textContent = entry.pos || '';
      els.mrWpPos.hidden = !entry.pos;
    }
    if (els.mrWpIpaUs) els.mrWpIpaUs.textContent = entry.us || '美音';
    if (els.mrWpIpaUk) els.mrWpIpaUk.textContent = entry.uk || '英音';
    if (els.mrWpMeaning) els.mrWpMeaning.textContent = entry.zh || '暂未收录释义，可点击上方收听发音';
    if (els.mrWpLemma) {
      els.mrWpLemma.textContent = entry.lemma ? '原形：' + entry.lemma : '';
      els.mrWpLemma.hidden = !entry.lemma;
    }

    els.mrPopover.hidden = false;
    if (typeof wordEl.getBoundingClientRect === 'function' && typeof els.mrPopover.getBoundingClientRect === 'function') {
      const vw = globalThis.innerWidth || 1024;
      const vh = globalThis.innerHeight || 768;
      if (vw >= 640) {
        const aRect = wordEl.getBoundingClientRect();
        const pRect = els.mrPopover.getBoundingClientRect();
        const pw = pRect.width || 336;
        const ph = pRect.height || 210;
        const x = Math.max(12, Math.min(aRect.left + aRect.width / 2 - pw / 2, vw - pw - 12));
        const maxBottom = vh - 124;
        const yBelow = aRect.bottom + 10;
        const yAbove = aRect.top - ph - 10;
        const y = (yBelow + ph > maxBottom && yAbove >= 64) ? yAbove : Math.max(64, Math.min(yBelow, maxBottom - ph));
        els.mrPopover.style?.setProperty?.('--wp-x', Math.round(x) + 'px');
        els.mrPopover.style?.setProperty?.('--wp-y', Math.round(y) + 'px');
      }
    }

    // Play pronunciation synchronously inside tap gesture
    speakReadingWordSync(entry.word || tokenInfo.text, state.accent);
  }

  function renderReadingPassage(passage, mode) {
    mrState.activePassage = passage;
    mrState.activeMode = mode === '背诵' ? '背诵' : '朗读';
    mrState.loopSentenceIndex = null;
    mrState.wordElsByIdx.clear();
    mrState.sentElsByIdx.clear();
    clearReadingHighlight();
    closeWordPopover();

    if (els.mrMetaId) els.mrMetaId.textContent = 'Passage ' + passage.id;
    if (els.mrMetaMode) els.mrMetaMode.textContent = mrState.activeMode;
    if (els.mrMetaSource) {
      els.mrMetaSource.textContent = passage.source || '';
      els.mrMetaSource.hidden = !passage.source;
    }
    if (els.mrMetaWords) {
      const wCount = Array.isArray(passage.words) ? passage.words.length : 0;
      els.mrMetaWords.textContent = wCount ? wCount + ' 词' : '';
    }
    if (els.mrFullscreenLink) {
      els.mrFullscreenLink.href = './reading.html?p=' + encodeURIComponent(String(passage.id));
    }
    if (els.mrTitle) els.mrTitle.textContent = passage.title || ('Passage ' + passage.id);
    if (els.mrTitleZh) {
      els.mrTitleZh.textContent = passage.titleZh || '';
      els.mrTitleZh.hidden = !passage.titleZh;
    }

    if (els.mrBody) {
      els.mrBody.textContent = '';
      const paras = Array.isArray(passage.paragraphs) ? passage.paragraphs : [];
      for (let pIdx = 0; pIdx < paras.length; pIdx++) {
        const pEl = document.createElement('p');
        pEl.className = 'mr-para';
        const segs = buildParagraphSegments(paras[pIdx], pIdx, passage.sentences, passage.words);
        for (const seg of segs) {
          if (seg.type === 'text') {
            pEl.append(document.createTextNode(seg.text));
            continue;
          }
          const sEl = document.createElement('span');
          sEl.className = 'mr-sentence';
          sEl.dataset.si = String(seg.si);
          mrState.sentElsByIdx.set(seg.si, sEl);
          for (const tok of seg.tokens) {
            if (tok.type === 'text') {
              sEl.append(document.createTextNode(tok.text));
              continue;
            }
            const wEl = document.createElement('span');
            wEl.className = 'mr-word';
            wEl.dataset.wi = String(tok.i);
            wEl.dataset.si = String(tok.si);
            wEl.dataset.key = tok.key;
            wEl.setAttribute('role', 'button');
            wEl.setAttribute('tabindex', '0');
            wEl.textContent = tok.text;
            wEl.addEventListener('click', (e) => {
              e.stopPropagation();
              openWordPopover(wEl, tok);
            });
            wEl.addEventListener('keydown', (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openWordPopover(wEl, tok);
              }
            });
            mrState.wordElsByIdx.set(tok.i, wEl);
            sEl.append(wEl);
          }
          pEl.append(sEl);
        }
        els.mrBody.append(pEl);
      }
    }

    // Collapsible Study Aids
    if (els.mrContentTranslation && els.mrSecTranslation) {
      els.mrContentTranslation.textContent = '';
      const transText = String(passage.translation || '').trim();
      els.mrSecTranslation.hidden = !transText;
      els.mrSecTranslation.open = false;
      if (transText) {
        for (const line of transText.split(/\n+/).map(s => s.trim()).filter(Boolean)) {
          const tp = document.createElement('p');
          tp.className = 'mr-translation-para';
          tp.textContent = line;
          els.mrContentTranslation.append(tp);
        }
      }
    }

    if (els.mrContentVocab && els.mrSecVocab) {
      els.mrContentVocab.textContent = '';
      const vocabArr = Array.isArray(passage.vocab) ? passage.vocab : [];
      els.mrSecVocab.hidden = !vocabArr.length;
      els.mrSecVocab.open = false;
      if (els.mrVocabCount) els.mrVocabCount.textContent = vocabArr.length ? vocabArr.length + ' 词' : '';
      if (vocabArr.length) {
        const ul = document.createElement('ul');
        ul.className = 'mr-aid-list';
        for (const v of vocabArr) {
          const li = document.createElement('li');
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'mr-aid-btn';
          const main = document.createElement('div');
          main.className = 'mr-aid-main';
          const head = document.createElement('div');
          head.className = 'mr-aid-head';
          const en = document.createElement('span');
          en.className = 'mr-aid-en';
          en.lang = 'en';
          en.textContent = v.word || '';
          head.append(en);
          if (v.ipa) {
            const ipa = document.createElement('span');
            ipa.className = 'mr-aid-ipa';
            ipa.textContent = v.ipa;
            head.append(ipa);
          }
          if (v.pos) {
            const pos = document.createElement('span');
            pos.className = 'mr-aid-pos';
            pos.textContent = v.pos;
            head.append(pos);
          }
          main.append(head);
          if (v.meaning) {
            const zh = document.createElement('div');
            zh.className = 'mr-aid-zh';
            zh.textContent = v.meaning;
            main.append(zh);
          }
          const spk = document.createElement('span');
          spk.className = 'mr-aid-speaker';
          spk.setAttribute('aria-hidden', 'true');
          setSpeakerIcon(spk);
          b.append(main, spk);
          b.addEventListener('click', () => speakReadingWordSync(v.word || '', state.accent));
          li.append(b);
          ul.append(li);
        }
        els.mrContentVocab.append(ul);
      }
    }

    if (els.mrContentPhrases && els.mrSecPhrases) {
      els.mrContentPhrases.textContent = '';
      const phrasesArr = Array.isArray(passage.phrases) ? passage.phrases : [];
      els.mrSecPhrases.hidden = !phrasesArr.length;
      els.mrSecPhrases.open = false;
      if (els.mrPhrasesCount) els.mrPhrasesCount.textContent = phrasesArr.length ? phrasesArr.length + ' 条' : '';
      if (phrasesArr.length) {
        const ul = document.createElement('ul');
        ul.className = 'mr-aid-list';
        for (const ph of phrasesArr) {
          const li = document.createElement('li');
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'mr-aid-btn';
          const main = document.createElement('div');
          main.className = 'mr-aid-main';
          const en = document.createElement('div');
          en.className = 'mr-aid-en';
          en.lang = 'en';
          en.textContent = ph.en || '';
          main.append(en);
          if (ph.zh) {
            const zh = document.createElement('div');
            zh.className = 'mr-aid-zh';
            zh.textContent = ph.zh;
            main.append(zh);
          }
          const spk = document.createElement('span');
          spk.className = 'mr-aid-speaker';
          spk.setAttribute('aria-hidden', 'true');
          setSpeakerIcon(spk);
          b.append(main, spk);
          b.addEventListener('click', () => speakReadingWordSync(ph.en || '', state.accent));
          li.append(b);
          ul.append(li);
        }
        els.mrContentPhrases.append(ul);
      }
    }

    if (els.mrContentNotes && els.mrSecNotes) {
      els.mrContentNotes.textContent = '';
      const notesArr = Array.isArray(passage.notes) ? passage.notes : [];
      els.mrSecNotes.hidden = !notesArr.length;
      els.mrSecNotes.open = false;
      if (els.mrNotesCount) els.mrNotesCount.textContent = notesArr.length ? notesArr.length + ' 条' : '';
      if (notesArr.length) {
        const ul = document.createElement('ul');
        ul.className = 'mr-aid-list';
        for (const noteText of notesArr) {
          const li = document.createElement('li');
          li.className = 'mr-note-item';
          li.textContent = String(noteText || '');
          ul.append(li);
        }
        els.mrContentNotes.append(ul);
      }
    }

    // Prepare audio element without autoplaying
    if (els.mrAudio) {
      const urls = buildReadingAudioUrls(mrState.audioBase, state.accent, passage.code);
      try { els.mrAudio.pause(); } catch {}
      els.mrAudio.src = urls.mp3;
      try { els.mrAudio.playbackRate = mrState.speed; } catch {}
    }
    syncReadingPlayerUi();
    updateReadingScrubber();
  }

  async function loadAndRenderReadingTab(passageId, mode) {
    const seq = ++mrState.loadSeq;
    stopReadingAudio();
    if (els.mrLoading) els.mrLoading.hidden = false;
    if (els.mrError) els.mrError.hidden = true;
    if (els.mrContent) els.mrContent.hidden = true;

    try {
      const passagesById = await ensureReadingAssets();
      if (seq !== mrState.loadSeq) return;
      const passage = passagesById.get(Number(passageId));
      if (!passage) {
        if (els.mrLoading) els.mrLoading.hidden = true;
        if (els.mrError) els.mrError.hidden = false;
        if (els.mrErrorMsg) els.mrErrorMsg.textContent = '未找到 Passage ' + passageId + ' 的内容。';
        return;
      }
      renderReadingPassage(passage, mode);
      if (els.mrLoading) els.mrLoading.hidden = true;
      if (els.mrContent) els.mrContent.hidden = false;

      const timings = await loadReadingTimings(passage, state.accent);
      if (seq === mrState.loadSeq && mrState.activePassage === passage) {
        mrState.activeTimings = timings;
        updateReadingScrubber();
        syncReadingPlayerUi();
      }
    } catch {
      if (seq !== mrState.loadSeq) return;
      if (els.mrLoading) els.mrLoading.hidden = true;
      if (els.mrError) els.mrError.hidden = false;
      if (els.mrErrorMsg) els.mrErrorMsg.textContent = '网络波动或晨读数据暂不可用，请点击重试。';
    }
  }

  // Wire inline Morning Reading controls
  els.mrPlayPauseBtn?.addEventListener('click', toggleReadingPlayPause);
  els.mrRetryBtn?.addEventListener('click', () => {
    const tab = state.bundleTabs.find(t => t.id === state.activeTabId);
    if (tab && tab.type === 'reading') void loadAndRenderReadingTab(tab.passage_id, tab.mode);
  });
  els.mrSpeedBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const opening = Boolean(els.mrSpeedMenu?.hidden);
    closeDockMenus();
    if (opening && els.mrSpeedMenu) {
      els.mrSpeedMenu.hidden = false;
      els.mrSpeedBtn.setAttribute('aria-expanded', 'true');
    }
  });
  els.mrSpeedMenu?.addEventListener('click', (e) => {
    const opt = e.target.closest?.('.dock-opt');
    const val = Number(opt?.dataset.mrSpeed);
    if (!MR_SPEED_OPTIONS.includes(val)) return;
    mrState.speed = val;
    safeStorageSet(STORAGE_KEYS.mrSpeed, val);
    if (els.mrAudio) {
      try { els.mrAudio.playbackRate = val; } catch {}
    }
    closeDockMenus();
    syncReadingPlayerUi();
    showToast('晨读语速已调至 ' + val + 'x', 1200);
  });
  els.mrLoopBtn?.addEventListener('click', () => {
    closeDockMenus();
    if (mrState.loopSentenceIndex !== null) {
      mrState.loopSentenceIndex = null;
      syncReadingPlayerUi();
    } else {
      const targetSi = mrState.activeSentIdx !== null ? mrState.activeSentIdx : 0;
      playReadingFromSentence(targetSi, { enableLoop: true });
    }
  });
  els.mrCloseLoopBtn?.addEventListener('click', () => {
    mrState.loopSentenceIndex = null;
    syncReadingPlayerUi();
  });
  els.mrPrevSentBtn?.addEventListener('click', () => {
    const total = mrState.activeTimings?.sentences?.length || mrState.activePassage?.sentences?.length || 1;
    const nextSi = ((mrState.loopSentenceIndex || 0) - 1 + total) % total;
    playReadingFromSentence(nextSi, { enableLoop: true });
  });
  els.mrNextSentBtn?.addEventListener('click', () => {
    const total = mrState.activeTimings?.sentences?.length || mrState.activePassage?.sentences?.length || 1;
    const nextSi = ((mrState.loopSentenceIndex || 0) + 1) % total;
    playReadingFromSentence(nextSi, { enableLoop: true });
  });
  els.mrScrubber?.addEventListener('input', () => {
    mrState.scrubbing = true;
    const audio = els.mrAudio;
    const dur = audio && Number.isFinite(audio.duration) && audio.duration > 0
      ? audio.duration
      : ((mrState.activeTimings?.durationMs || 0) / 1000);
    const ratio = Math.max(0, Math.min(1, Number(els.mrScrubber.value || 0) / 1000));
    els.mrScrubber.style?.setProperty?.('--progress', (ratio * 100).toFixed(1) + '%');
    if (els.mrTimeCurrent) els.mrTimeCurrent.textContent = formatTime(ratio * dur);
  });
  els.mrScrubber?.addEventListener('change', () => {
    mrState.scrubbing = false;
    const audio = els.mrAudio;
    if (!audio) return;
    const dur = Number.isFinite(audio.duration) && audio.duration > 0
      ? audio.duration
      : ((mrState.activeTimings?.durationMs || 0) / 1000);
    const ratio = Math.max(0, Math.min(1, Number(els.mrScrubber.value || 0) / 1000));
    if (dur > 0) {
      try { audio.currentTime = ratio * dur; } catch {}
    }
    tickReadingSync();
  });
  if (els.mrAudio) {
    els.mrAudio.addEventListener?.('loadedmetadata', () => {
      try { els.mrAudio.playbackRate = mrState.speed; } catch {}
      updateReadingScrubber();
    });
    els.mrAudio.addEventListener?.('timeupdate', tickReadingSync);
    els.mrAudio.addEventListener?.('ended', () => {
      if (mrState.loopSentenceIndex !== null) {
        playReadingFromSentence(mrState.loopSentenceIndex, { enableLoop: true });
      } else {
        stopReadingRaf();
        clearReadingHighlight();
        syncReadingPlayerUi();
        updateReadingScrubber();
      }
    });
    els.mrAudio.addEventListener?.('pause', () => {
      stopReadingRaf();
      syncReadingPlayerUi();
    });
    els.mrAudio.addEventListener?.('play', () => {
      syncReadingPlayerUi();
      startReadingRaf();
    });
  }

  // Wire word lookup popover buttons
  els.mrWpCloseBtn?.addEventListener('click', closeWordPopover);
  els.mrWpUsBtn?.addEventListener('click', () => {
    if (mrState.popoverWord) speakReadingWordSync(mrState.popoverWord.word, 'us');
  });
  els.mrWpUkBtn?.addEventListener('click', () => {
    if (mrState.popoverWord) speakReadingWordSync(mrState.popoverWord.word, 'uk');
  });
  els.mrWpPlaySentBtn?.addEventListener('click', () => {
    if (mrState.popoverWord) {
      const si = Number.isInteger(mrState.popoverWord.si) ? mrState.popoverWord.si : 0;
      closeWordPopover();
      mrState.loopSentenceIndex = null;
      playReadingFromSentence(si, { enableLoop: false });
    }
  });
  els.mrWpLoopSentBtn?.addEventListener('click', () => {
    if (mrState.popoverWord) {
      const si = Number.isInteger(mrState.popoverWord.si) ? mrState.popoverWord.si : 0;
      closeWordPopover();
      playReadingFromSentence(si, { enableLoop: true });
    }
  });
  document.addEventListener('click', (e) => {
    if (els.mrPopover && !els.mrPopover.hidden) {
      if (!e.target.closest?.('.mr-word-popover, .mr-word')) closeWordPopover();
    }
  });

  // ---------- Student Portal Speaking Controller (Edge Neural TTS + Part 2 Timer) ----------
  function ensureSpeakingAudio() {
    if (!spState.audio) {
      const a = document.createElement('audio');
      a.preload = 'auto';
      a.playsInline = true;
      a.setAttribute?.('playsinline', '');
      a.setAttribute?.('webkit-playsinline', '');
      spState.audio = a;
    }
    return spState.audio;
  }

  function clearSpeakingBtnState() {
    if (spState.activeBtn) {
      spState.activeBtn.classList?.remove('is-loading', 'is-speaking');
      spState.activeBtn.setAttribute?.('aria-pressed', 'false');
      spState.activeBtn = null;
    }
  }

  function stopSpeakingAudio() {
    spState.seq += 1;
    if (spState.abortCtrl) {
      try { spState.abortCtrl.abort(); } catch {}
      spState.abortCtrl = null;
    }
    if (spState.audio) {
      spState.audio.onplaying = null;
      spState.audio.onended = null;
      spState.audio.onerror = null;
      try { spState.audio.pause(); } catch {}
    }
    try { globalThis.speechSynthesis?.cancel?.(); } catch {}
    clearSpeakingBtnState();
  }

  function stopSpeakingTimers() {
    for (const id of spState.timers) {
      clearInterval(id);
    }
    spState.timers.clear();
  }

  function getSpeakingPublicConfig() {
    if (!spState.pubCfgPromise) {
      spState.pubCfgPromise = loadPublicConfig(globalThis.fetch);
    }
    return spState.pubCfgPromise;
  }

  function cacheSpeakingBlobUrl(key, blob) {
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return '';
    const url = URL.createObjectURL(blob);
    if (spState.blobCache.size >= 80) {
      const oldestKey = spState.blobCache.keys().next().value;
      const oldestUrl = spState.blobCache.get(oldestKey);
      spState.blobCache.delete(oldestKey);
      try { URL.revokeObjectURL?.(oldestUrl); } catch {}
    }
    spState.blobCache.set(key, url);
    return url;
  }

  function playSpeakingAudioUrl(url, mySeq, btn) {
    const audio = ensureSpeakingAudio();
    return new Promise((resolve) => {
      if (mySeq !== spState.seq || !url) { resolve(false); return; }
      let settled = false;
      let started = false;
      const cleanup = () => {
        clearTimeout(loadGuard);
        clearTimeout(maxGuard);
        audio.onplaying = null;
        audio.onended = null;
        audio.onerror = null;
      };
      const done = (ok) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(ok);
      };
      const markPlaying = () => {
        started = true;
        clearTimeout(loadGuard);
        if (mySeq === spState.seq && btn) {
          btn.classList?.remove('is-loading');
          btn.classList?.add('is-speaking');
        }
      };
      audio.onplaying = markPlaying;
      audio.onended = () => done(true);
      audio.onerror = () => done(false);
      const loadGuard = setTimeout(() => { if (!started) done(false); }, 9000);
      const maxGuard = setTimeout(() => done(true), 120000);
      try {
        audio.pause();
        audio.src = url;
        const p = audio.play();
        if (p && typeof p.then === 'function') {
          p.then(markPlaying).catch(() => done(false));
        } else {
          markPlaying();
        }
      } catch {
        done(false);
      }
    });
  }

  async function playSpeakingAudio(btn, text, { preferYoudao = false } = {}) {
    if (spState.activeBtn === btn) {
      stopSpeakingAudio();
      return;
    }
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return;

    closeDockMenus();
    closeWordPopover();
    stopPlayback({ keepActive: false });
    stopReadingAudio();
    stopSpeakingAudio();

    const mySeq = ++spState.seq;
    spState.activeBtn = btn;
    btn.classList?.add('is-loading');
    btn.setAttribute?.('aria-pressed', 'true');

    const accent = state.accent === 'uk' ? 'uk' : 'us';

    // 1. Short phrase chips use direct Youdao dictvoice for instant playback
    if (preferYoudao && clean.length <= 55 && !/[.!?]/.test(clean)) {
      const ok = await playSpeakingAudioUrl(youdaoVoiceUrl(clean, accent), mySeq, btn);
      if (mySeq === spState.seq) clearSpeakingBtnState();
      if (ok || mySeq !== spState.seq) return;
      btn.classList?.add('is-loading');
      btn.setAttribute?.('aria-pressed', 'true');
      spState.activeBtn = btn;
    }

    // 2. Studio-grade Edge Neural TTS via verified portal_code
    if (state.portalCode && typeof globalThis.fetch === 'function') {
      const cacheKey = accent + '|' + clean;
      try {
        let blobUrl = spState.blobCache.get(cacheKey) || '';
        if (!blobUrl) {
          const cfg = await getSpeakingPublicConfig();
          if (mySeq !== spState.seq) return;
          const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
          spState.abortCtrl = ctrl;
          const res = await globalThis.fetch(cfg.url + '/functions/v1/wayon-speaking-tts', {
            method: 'POST',
            headers: {
              'apikey': cfg.key,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              text: clean.slice(0, 2400),
              accent,
              portal_code: state.portalCode,
            }),
            signal: ctrl?.signal,
          });
          if (mySeq !== spState.seq) return;
          if (res && res.ok && typeof res.blob === 'function') {
            const blob = await res.blob();
            if (mySeq !== spState.seq) return;
            if (blob && blob.size >= 128) {
              blobUrl = cacheSpeakingBlobUrl(cacheKey, blob);
            }
          }
        }
        if (blobUrl) {
          const ok = await playSpeakingAudioUrl(blobUrl, mySeq, btn);
          if (mySeq === spState.seq) clearSpeakingBtnState();
          if (ok || mySeq !== spState.seq) return;
        }
      } catch {
        if (mySeq !== spState.seq) return;
      } finally {
        if (mySeq === spState.seq) spState.abortCtrl = null;
      }
    }

    // 3. Fallback 1: sentence-chunked Youdao real-human audio
    const chunks = splitSpeakingChunks(clean, 165);
    let anyChunkOk = false;
    for (const chunk of chunks) {
      if (mySeq !== spState.seq) return;
      const ok = await playSpeakingAudioUrl(youdaoVoiceUrl(chunk, accent), mySeq, btn);
      if (ok) anyChunkOk = true;
      else break;
    }
    if (mySeq !== spState.seq) return;
    if (anyChunkOk) {
      clearSpeakingBtnState();
      return;
    }

    // 4. Fallback 2: Web Speech API
    btn.classList?.remove('is-loading');
    btn.classList?.add('is-speaking');
    const token = ++state.playToken;
    const spoken = await speakWithWebSpeech(clean, token, { accent, speed: 1 });
    if (mySeq === spState.seq) {
      clearSpeakingBtnState();
      if (!spoken) showToast('发音加载失败，请检查网络或浏览器语音权限', 2200);
    }
  }

  function createSpeakButton(text, ariaLabel, opts = {}) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sp-speak-btn';
    setSpeakerIcon(btn);
    btn.setAttribute('aria-label', ariaLabel);
    btn.setAttribute('aria-pressed', 'false');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      void playSpeakingAudio(btn, text, opts);
    });
    return btn;
  }

  function buildSpeakingTimerBar() {
    const bar = document.createElement('div');
    bar.className = 'sp-timer-bar';

    const clock = document.createElement('span');
    clock.className = 'sp-timer-clock';
    clock.textContent = '00:00';

    const btns = document.createElement('div');
    btns.className = 'sp-timer-btns';

    const prepBtn = document.createElement('button');
    prepBtn.type = 'button';
    prepBtn.className = 'sp-mini-btn';
    prepBtn.textContent = '准备 1:00';

    const speakBtn = document.createElement('button');
    speakBtn.type = 'button';
    speakBtn.className = 'sp-mini-btn';
    speakBtn.textContent = '口述 2:00';

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'sp-mini-btn';
    resetBtn.textContent = '重置';

    let timerId = 0;
    let remaining = 0;
    const fmt = (s) => {
      const n = Math.max(0, Math.floor(s));
      const m = Math.floor(n / 60);
      const r = n % 60;
      return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
    };
    const clearLocal = () => {
      if (timerId) {
        clearInterval(timerId);
        spState.timers.delete(timerId);
        timerId = 0;
      }
      prepBtn.classList.remove('is-active');
      speakBtn.classList.remove('is-active');
    };
    const startCountdown = (seconds, activeBtn, doneMsg) => {
      clearLocal();
      remaining = seconds;
      clock.textContent = fmt(remaining);
      activeBtn.classList.add('is-active');
      timerId = setInterval(() => {
        remaining -= 1;
        clock.textContent = fmt(remaining);
        if (remaining <= 0) {
          clearLocal();
          showToast(doneMsg, 2600);
        }
      }, 1000);
      spState.timers.add(timerId);
    };

    prepBtn.addEventListener('click', () => startCountdown(60, prepBtn, '1 分钟准备时间到，可以开始口述！'));
    speakBtn.addEventListener('click', () => startCountdown(120, speakBtn, '2 分钟口述时间到！'));
    resetBtn.addEventListener('click', () => {
      clearLocal();
      remaining = 0;
      clock.textContent = '00:00';
    });

    btns.append(prepBtn, speakBtn, resetBtn);
    bar.append(clock, btns);
    return bar;
  }

  function buildSpeakingAnswerDetails(ansObj, { showZh = true, isPart2 = false, label = '查看参考范文' } = {}) {
    if (!ansObj || typeof ansObj !== 'object') return null;
    const hasOutline = isPart2 && Array.isArray(ansObj.outline) && ansObj.outline.length > 0;
    const has65 = Boolean(ansObj.band65);
    const has80 = Boolean(ansObj.band80);
    const hasPhrases = Array.isArray(ansObj.phrases) && ansObj.phrases.length > 0;
    if (!hasOutline && !has65 && !has80 && !hasPhrases) return null;

    const details = document.createElement('details');
    details.className = 'sp-ans-details';
    details.open = false;

    const summary = document.createElement('summary');
    summary.className = 'sp-ans-summary';
    summary.textContent = label;
    details.append(summary);

    const body = document.createElement('div');
    body.className = 'sp-ans-body';

    if (hasOutline) {
      const row = document.createElement('div');
      row.className = 'sp-outline-row';
      for (const step of ansObj.outline) {
        const chip = document.createElement('span');
        chip.className = 'sp-outline-chip';
        chip.textContent = step;
        row.append(chip);
      }
      body.append(row);
    }

    const bands = [
      { key: '65', label: 'Band 6.5 参考', text: ansObj.band65, zh: ansObj.band65_zh, isHigh: false },
      { key: '80', label: 'Band 8.0 高分', text: ansObj.band80, zh: ansObj.band80_zh, isHigh: true },
    ];
    for (const b of bands) {
      if (!b.text) continue;
      const box = document.createElement('div');
      box.className = 'sp-ans-box';
      const head = document.createElement('div');
      head.className = 'sp-ans-head';
      const pill = document.createElement('span');
      pill.className = b.isHigh ? 'sp-band-pill b80' : 'sp-band-pill';
      pill.textContent = b.label;
      head.append(pill, createSpeakButton(b.text, '朗读 ' + b.label));
      box.append(head);

      const enP = document.createElement('p');
      enP.className = 'sp-ans-en';
      enP.lang = 'en';
      enP.textContent = b.text;
      box.append(enP);

      if (showZh && b.zh) {
        const zhP = document.createElement('p');
        zhP.className = 'sp-ans-zh';
        zhP.textContent = b.zh;
        box.append(zhP);
      }
      body.append(box);
    }

    if (hasPhrases) {
      const phWrap = document.createElement('div');
      phWrap.className = 'sp-phrases';
      for (const ph of ansObj.phrases) {
        const pBtn = document.createElement('button');
        pBtn.type = 'button';
        pBtn.className = 'sp-phrase-btn';
        pBtn.setAttribute('aria-pressed', 'false');
        const enSpan = document.createElement('span');
        enSpan.lang = 'en';
        enSpan.textContent = ph.en;
        pBtn.append(enSpan);
        if (showZh && ph.zh) {
          const zhSpan = document.createElement('span');
          zhSpan.className = 'sp-phrase-zh';
          zhSpan.textContent = ph.zh;
          pBtn.append(zhSpan);
        }
        pBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          void playSpeakingAudio(pBtn, ph.en, { preferYoudao: true });
        });
        phWrap.append(pBtn);
      }
      body.append(phWrap);
    }

    details.append(body);
    return details;
  }

  function buildSpeakingQaItem(q, idx, topic) {
    const item = document.createElement('div');
    item.className = 'sp-qa-item';

    const row = document.createElement('div');
    row.className = 'sp-qa-row';

    const textWrap = document.createElement('div');
    textWrap.className = 'sp-qa-text-wrap';

    const qDiv = document.createElement('div');
    qDiv.className = 'sp-qa-q';
    qDiv.lang = 'en';
    const qNo = document.createElement('span');
    qNo.className = 'sp-qa-qno';
    qNo.textContent = 'Q' + (idx + 1);
    qDiv.append(qNo, document.createTextNode(q.q));
    textWrap.append(qDiv);

    if (topic.show_zh && q.q_zh) {
      const zhDiv = document.createElement('div');
      zhDiv.className = 'sp-qa-zh';
      zhDiv.textContent = q.q_zh;
      textWrap.append(zhDiv);
    }

    row.append(textWrap, createSpeakButton(q.q, '朗读问题：' + q.q));
    item.append(row);

    if (topic.show_answers) {
      const ansDetails = buildSpeakingAnswerDetails(q, { showZh: topic.show_zh });
      if (ansDetails) item.append(ansDetails);
    }
    return item;
  }

  function renderSpeakingTopics(topics) {
    stopSpeakingAudio();
    stopSpeakingTimers();
    const root = els.speakingView;
    if (!root) return;
    root.textContent = '';

    for (const topic of (Array.isArray(topics) ? topics : [])) {
      const card = document.createElement('article');
      card.className = 'sp-topic-card';
      card.dataset.slug = topic.slug;
      card.dataset.part = topic.part;
      card.dataset.showAnswers = topic.show_answers ? '1' : '0';

      const head = document.createElement('div');
      head.className = 'sp-topic-head';

      const badges = document.createElement('div');
      badges.className = 'sp-badges';
      const partBadge = document.createElement('span');
      partBadge.className = 'sp-badge sp-badge-part';
      partBadge.textContent = topic.part === 'part1' ? 'Part 1' : 'Part 2 & 3';
      badges.append(partBadge);
      if (topic.category) {
        const catBadge = document.createElement('span');
        catBadge.className = 'sp-badge';
        catBadge.textContent = topic.category;
        badges.append(catBadge);
      }
      const ansBadge = document.createElement('span');
      ansBadge.className = topic.show_answers ? 'sp-badge sp-badge-ans' : 'sp-badge';
      ansBadge.textContent = topic.show_answers ? '含参考范文' : '仅题目练习';
      badges.append(ansBadge);
      head.append(badges);

      const titleH2 = document.createElement('h2');
      titleH2.className = 'sp-topic-title';
      if (topic.title_en) {
        const enSpan = document.createElement('span');
        enSpan.className = 'sp-topic-title-en';
        enSpan.lang = 'en';
        enSpan.textContent = topic.title_en;
        titleH2.append(enSpan);
      }
      if (topic.title_zh && (topic.show_zh || !topic.title_en)) {
        const zhSpan = document.createElement('span');
        zhSpan.className = 'sp-topic-title-zh';
        zhSpan.textContent = topic.title_zh;
        titleH2.append(zhSpan);
      }
      head.append(titleH2);
      card.append(head);

      if (topic.teacher_note) {
        const noteEl = document.createElement('div');
        noteEl.className = 'sp-teacher-note';
        noteEl.textContent = '老师提示：' + topic.teacher_note;
        card.append(noteEl);
      }

      if (topic.part === 'part1') {
        if (topic.questions.length) {
          const list = document.createElement('div');
          list.className = 'sp-qa-list';
          topic.questions.forEach((q, idx) => list.append(buildSpeakingQaItem(q, idx, topic)));
          card.append(list);
        }
      } else {
        const cue = topic.cue_card || {};
        const cuePrompt = cue.prompt || topic.title_en || '';
        const cueBullets = Array.isArray(cue.bullets) ? cue.bullets : [];
        const cueBox = document.createElement('div');
        cueBox.className = 'sp-cue-box';

        const cueHead = document.createElement('div');
        cueHead.className = 'sp-cue-head';
        const promptDiv = document.createElement('div');
        promptDiv.className = 'sp-cue-prompt';
        promptDiv.lang = 'en';
        promptDiv.textContent = cuePrompt;
        const cueSpeechText = cueBullets.length
          ? cuePrompt + '. You should say: ' + cueBullets.join('. ')
          : cuePrompt;
        cueHead.append(promptDiv, createSpeakButton(cueSpeechText, '朗读题卡提示'));
        cueBox.append(cueHead);

        if (topic.show_zh && cue.prompt_zh) {
          const pz = document.createElement('div');
          pz.className = 'sp-qa-zh';
          pz.textContent = cue.prompt_zh;
          cueBox.append(pz);
        }

        if (cueBullets.length) {
          const sub = document.createElement('div');
          sub.className = 'sp-cue-sub';
          sub.textContent = 'You should say:';
          cueBox.append(sub);

          const ul = document.createElement('ul');
          ul.className = 'sp-cue-bullets';
          for (const b of cueBullets) {
            const li = document.createElement('li');
            li.lang = 'en';
            li.textContent = b;
            ul.append(li);
          }
          cueBox.append(ul);
        }

        cueBox.append(buildSpeakingTimerBar());

        if (topic.show_answers) {
          const p2Details = buildSpeakingAnswerDetails(topic.part2_answers, {
            showZh: topic.show_zh,
            isPart2: true,
            label: '查看 Part 2 提纲与范文',
          });
          if (p2Details) cueBox.append(p2Details);
        }
        card.append(cueBox);

        if (topic.part3_questions.length) {
          const secLabel = document.createElement('div');
          secLabel.className = 'sp-sec-label';
          secLabel.textContent = 'Part 3 深入讨论';
          card.append(secLabel);

          const p3List = document.createElement('div');
          p3List.className = 'sp-qa-list';
          topic.part3_questions.forEach((q, idx) => p3List.append(buildSpeakingQaItem(q, idx, topic)));
          card.append(p3List);
        }
      }

      root.append(card);
    }
  }

  // ---------- Rendering ----------
  function showError(title, message, canRetry = false) {
    stopSpeakingAudio();
    stopSpeakingTimers();
    if (els.loadingState) els.loadingState.hidden = true;
    if (els.listView) els.listView.hidden = true;
    if (els.speakingView) els.speakingView.hidden = true;
    if (els.playerDock) els.playerDock.hidden = true;
    if (els.mrPlayerDock) els.mrPlayerDock.hidden = true;
    if (els.headerCount) els.headerCount.hidden = true;
    if (els.errorState) els.errorState.hidden = false;
    if (els.errorTitle) els.errorTitle.textContent = title;
    if (els.errorMessage) els.errorMessage.textContent = message;
    if (els.retryBtn) els.retryBtn.hidden = !canRetry;
  }

  function renderVocabItemsIntoRoot(items) {
    const grouped = groupItemsBySubjectAndSection(items);
    state.items = grouped.orderedItems;
    state.itemEls = new Array(grouped.orderedItems.length);
    state.currentIndex = -1;
    state.speakingIndex = -1;

    const root = els.listRoot;
    root.textContent = '';

    const buildSectionCard = (group, headingTag) => {
      const sectionEl = document.createElement('section');
      sectionEl.className = 'vl-section';
      if (group.heading) {
        const h = document.createElement(headingTag);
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

        const starBtn = document.createElement('button');
        starBtn.type = 'button';
        starBtn.className = 'vl-star-btn';
        starBtn.append(createStarIcon());
        const initiallyStarred = isItemStarred(item);
        starBtn.setAttribute('aria-pressed', String(initiallyStarred));
        starBtn.setAttribute('aria-label', (initiallyStarred ? '取消标记：' : '标记还没记住：') + item.word);
        starBtn.setAttribute('title', initiallyStarred ? '已标记还没记住（点击取消）' : '标记还没记住');
        starBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          toggleItemStar(index);
        });

        const speakBtn = document.createElement('button');
        speakBtn.type = 'button';
        speakBtn.className = 'vl-speak-btn';
        setSpeakerIcon(speakBtn);
        speakBtn.setAttribute('aria-label', '朗读：' + item.word);
        speakBtn.setAttribute('aria-pressed', 'false');
        speakBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          playSingleItem(index);
        });

        const actionsWrap = document.createElement('div');
        actionsWrap.className = 'vl-item-actions';
        actionsWrap.append(starBtn, speakBtn);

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

        li.append(idxEl, contentEl, actionsWrap);
        ul.append(li);
        state.itemEls[index] = li;
      }

      sectionEl.append(ul);
      return sectionEl;
    };

    if (grouped.hasSubjects) {
      for (const subjGroup of grouped.subjects) {
        const groupWrap = document.createElement('div');
        groupWrap.className = 'vl-subject-group';
        groupWrap.dataset.subject = subjGroup.subject;

        const head = document.createElement('h2');
        head.className = 'vl-subject-head';
        const titleSpan = document.createElement('span');
        titleSpan.className = 'vl-subject-title';
        titleSpan.textContent = subjGroup.subject + ' 👇';
        const countSpan = document.createElement('span');
        countSpan.className = 'vl-subject-count';
        countSpan.textContent = subjGroup.count + ' 项';
        head.append(titleSpan, countSpan);

        const sectionsWrap = document.createElement('div');
        sectionsWrap.className = 'vl-subject-sections';
        for (const sec of subjGroup.sections) {
          sectionsWrap.append(buildSectionCard(sec, 'h3'));
        }
        groupWrap.append(head, sectionsWrap);
        root.append(groupWrap);
      }
      syncStarUi();
      return;
    }

    for (const subjGroup of grouped.subjects) {
      for (const sec of subjGroup.sections) {
        root.append(buildSectionCard(sec, 'h2'));
      }
    }
    syncStarUi();
  }

  function selectBundleTab(tabId) {
    const tab = state.bundleTabs.find(t => t.id === tabId) || state.bundleTabs[0];
    if (!tab) return;
    closeDockMenus();
    closeWordPopover();
    stopPlayback({ keepActive: false });
    stopReadingAudio();
    stopSpeakingAudio();
    stopSpeakingTimers();

    state.activeTabId = tab.id;
    state.activeTabType = tab.type;

    if (els.bundleTabs) {
      for (const b of els.bundleTabs.querySelectorAll('.bundle-tab')) {
        b.setAttribute('aria-selected', String(b.dataset.tabId === tab.id));
      }
    }

    if (tab.type === 'speaking') {
      if (els.maskSwitch) els.maskSwitch.hidden = true;
      if (els.starFilterBar) els.starFilterBar.hidden = true;
      if (els.listRoot) els.listRoot.hidden = true;
      if (els.playerDock) els.playerDock.hidden = true;
      if (els.readingView) els.readingView.hidden = true;
      if (els.mrPlayerDock) els.mrPlayerDock.hidden = true;
      if (els.speakingView) els.speakingView.hidden = false;
      if (els.listHint) els.listHint.textContent = '轻触喇叭听标准英/美音真人朗读 · 顶部可随时切换英音或美音';
      renderSpeakingTopics(tab.topics);
    } else if (tab.type === 'reading') {
      if (els.maskSwitch) els.maskSwitch.hidden = true;
      if (els.starFilterBar) els.starFilterBar.hidden = true;
      if (els.listRoot) els.listRoot.hidden = true;
      if (els.playerDock) els.playerDock.hidden = true;
      if (els.speakingView) els.speakingView.hidden = true;
      if (els.readingView) els.readingView.hidden = false;
      if (els.mrPlayerDock) els.mrPlayerDock.hidden = false;
      if (els.listHint) els.listHint.textContent = '轻触任意单词可查音标与发音 · 底部支持美音/英音跟读与单句循环';
      void loadAndRenderReadingTab(tab.passage_id, tab.mode);
    } else {
      if (els.maskSwitch) els.maskSwitch.hidden = false;
      if (els.readingView) els.readingView.hidden = true;
      if (els.mrPlayerDock) els.mrPlayerDock.hidden = true;
      if (els.speakingView) els.speakingView.hidden = true;
      if (els.listRoot) els.listRoot.hidden = false;
      if (els.playerDock) els.playerDock.hidden = false;
      renderVocabItemsIntoRoot(tab.items);
      syncMaskUi();
      syncPlayerControlsUi();
      updateStatusBar();
    }
    emitPortalReady();
  }

  function renderVocabList({ title, items, speaking = [], created_at, offline = false, portal = false }) {
    const prevTabId = state.activeTabId;
    state.title = title;
    state.sourceMode = portal ? 'portal' : (offline ? 'offline' : 'shared');
    const bundle = parseBundlePayload(items, speaking);
    state.isBundle = bundle.isBundle;
    state.bundleTabs = bundle.tabs;

    if (portal) {
      document.title = title || '每日积累';
      if (els.brandName) els.brandName.textContent = '每日积累';
      if (els.footerText) els.footerText.textContent = 'Wayon 维安教育 · 每日积累';
    } else if (bundle.isBundle) {
      document.title = title + ' · 今日读背';
      if (els.brandName) els.brandName.textContent = '今日读背';
      if (els.footerText) els.footerText.textContent = 'Wayon 维安教育 · 今日读背';
    } else {
      document.title = title + ' · 词汇';
      if (els.brandName) els.brandName.textContent = '词汇';
      if (els.footerText) els.footerText.textContent = 'Wayon 维安教育 · 词汇';
    }

    if (els.listTitle) els.listTitle.textContent = title;
    if (bundle.isBundle) {
      const badgeParts = [];
      if (bundle.totalVocabCount > 0) badgeParts.push(bundle.totalVocabCount + ' 词');
      if (bundle.totalReadingCount > 0) badgeParts.push(bundle.totalReadingCount + ' 篇晨读');
      if (bundle.totalSpeakingCount > 0) badgeParts.push(bundle.totalSpeakingCount + ' 道口语');
      const countText = badgeParts.join(' · ') || (items.length + ' 项');
      if (els.metaCount) els.metaCount.textContent = countText;
      if (els.headerCount) {
        els.headerCount.textContent = countText;
        els.headerCount.hidden = false;
      }
    } else {
      if (els.metaCount) els.metaCount.textContent = '共 ' + items.length + ' 项';
      if (els.headerCount) {
        els.headerCount.textContent = items.length + ' 项';
        els.headerCount.hidden = false;
      }
    }

    const dateLabel = portal ? '' : formatCreatedDate(created_at);
    if (els.metaDate) {
      els.metaDate.textContent = dateLabel;
      els.metaDate.hidden = !dateLabel;
    }
    if (els.metaOffline) {
      els.metaOffline.hidden = !offline;
    }
    if (!portal) {
      closePortalDateMenu();
      if (els.portalRefreshBtn) els.portalRefreshBtn.hidden = true;
      if (els.metaLive) els.metaLive.hidden = true;
      if (els.portalNotice) els.portalNotice.hidden = true;
      if (els.portalDaysWrap) els.portalDaysWrap.hidden = true;
      if (els.portalEmptyState) els.portalEmptyState.hidden = true;
    }

    if (els.loadingState) els.loadingState.hidden = true;
    if (els.errorState) els.errorState.hidden = true;
    if (els.listView) els.listView.hidden = false;

    if (bundle.isBundle && bundle.tabs.length === 1 && bundle.tabs[0].type === 'speaking') {
      if (els.bundleTabsWrap) els.bundleTabsWrap.hidden = true;
      if (els.bundleTabs) els.bundleTabs.textContent = '';
      state.requestedTab = '';
      selectBundleTab(bundle.tabs[0].id);
    } else if (bundle.isBundle && els.bundleTabsWrap && els.bundleTabs) {
      els.bundleTabs.textContent = '';
      for (const tab of bundle.tabs) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bundle-tab';
        b.setAttribute('role', 'tab');
        b.dataset.tabId = tab.id;
        b.dataset.tabType = tab.type;
        b.setAttribute('aria-selected', 'false');

        const lbl = document.createElement('span');
        lbl.textContent = tab.label;
        b.append(lbl);
        if (tab.type === 'vocab' || tab.type === 'speaking') {
          const cnt = document.createElement('span');
          cnt.className = 'bundle-tab-count';
          cnt.textContent = '(' + tab.count + ')';
          b.append(cnt);
        } else if (tab.mode === '背诵') {
          const tag = document.createElement('span');
          tag.className = 'bundle-tab-badge';
          tag.textContent = '背诵';
          b.append(tag);
        }

        b.addEventListener('click', () => selectBundleTab(tab.id));
        els.bundleTabs.append(b);
      }
      els.bundleTabsWrap.hidden = false;
      const hasSpeakingTab = bundle.tabs.some(t => t.id === 'speaking:all');
      let initialTabId = bundle.tabs[0].id;
      if (state.requestedTab === 'speaking' && hasSpeakingTab) {
        initialTabId = 'speaking:all';
        state.requestedTab = '';
      } else if (prevTabId === 'speaking:all' && hasSpeakingTab) {
        initialTabId = 'speaking:all';
      }
      selectBundleTab(initialTabId);
    } else {
      state.activeTabType = 'vocab';
      state.activeTabId = '';
      if (els.bundleTabsWrap) els.bundleTabsWrap.hidden = true;
      if (els.readingView) els.readingView.hidden = true;
      if (els.mrPlayerDock) els.mrPlayerDock.hidden = true;
      if (els.speakingView) els.speakingView.hidden = true;
      if (els.maskSwitch) els.maskSwitch.hidden = false;
      if (els.listRoot) els.listRoot.hidden = false;
      if (els.playerDock) els.playerDock.hidden = false;
      renderVocabItemsIntoRoot(items);
      syncMaskUi();
      syncPlayerControlsUi();
      updateStatusBar();
    }

    syncAccentUi();
    emitPortalReady();
  }

  // ---------- Live Permanent Student Portal Runtime ----------
  function closePortalDateMenu() {
    if (els.portalDays) els.portalDays.hidden = true;
    if (els.portalDateTrigger) els.portalDateTrigger.setAttribute('aria-expanded', 'false');
  }

  function togglePortalDateMenu() {
    if (!els.portalDays || !els.portalDateTrigger) return;
    const nextOpen = Boolean(els.portalDays.hidden);
    els.portalDays.hidden = !nextOpen;
    els.portalDateTrigger.setAttribute('aria-expanded', String(nextOpen));
  }

  function renderPortalData(data) {
    state.isPortal = true;
    state.sourceMode = 'portal';
    state.portalToday = data.today || '';
    state.portalActiveDay = data.active_day || data.today || '';
    state.portalRecentDays = Array.isArray(data.recent_days) ? data.recent_days : [];
    const speakingList = Array.isArray(data.speaking) ? data.speaking : [];
    state.portalSpeaking = speakingList;

    if (els.portalRefreshBtn) els.portalRefreshBtn.hidden = false;
    if (els.metaLive) els.metaLive.hidden = false;
    if (els.metaDate) els.metaDate.hidden = true;
    if (els.metaOffline) els.metaOffline.hidden = true;

    // Build compact top-right date picker popover (always include today first)
    const chipDays = [];
    if (state.portalToday && !state.portalRecentDays.includes(state.portalToday)) {
      chipDays.push(state.portalToday);
    }
    for (const d of state.portalRecentDays) {
      if (d && !chipDays.includes(d)) chipDays.push(d);
    }
    if (state.portalActiveDay && !chipDays.includes(state.portalActiveDay)) {
      chipDays.unshift(state.portalActiveDay);
    }

    closePortalDateMenu();
    if (els.portalDateLabel && state.portalActiveDay) {
      els.portalDateLabel.textContent = formatDayChipLabel(state.portalActiveDay, state.portalToday, false);
    }

    const speakingOnlyPortal = data.items.length === 0 && state.portalRecentDays.length === 0 && speakingList.length > 0;
    if (els.portalDaysWrap && els.portalDays) {
      els.portalDays.textContent = '';
      if (chipDays.length > 0 && !speakingOnlyPortal) {
        for (const dayStr of chipDays) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'portal-day-btn';
          btn.setAttribute('role', 'option');
          btn.dataset.day = dayStr;
          const isSelected = dayStr === state.portalActiveDay;
          btn.setAttribute('aria-selected', String(isSelected));
          const isEmptyToday = dayStr === state.portalToday && !data.has_today && !isSelected;
          const lbl = document.createElement('span');
          lbl.textContent = formatDayChipLabel(dayStr, state.portalToday, isEmptyToday);
          btn.append(lbl);
          if (isSelected) {
            const chk = document.createElement('span');
            chk.className = 'portal-day-check';
            chk.setAttribute('aria-hidden', 'true');
            chk.textContent = '✓';
            btn.append(chk);
          }
          btn.addEventListener('click', () => {
            closePortalDateMenu();
            if (dayStr === state.portalActiveDay) {
              void loadPortalDay(dayStr, { manual: true });
            } else {
              state.activeTabId = '';
              void loadPortalDay(dayStr, { manual: false });
            }
          });
          els.portalDays.append(btn);
        }
        els.portalDaysWrap.hidden = false;
      } else {
        els.portalDaysWrap.hidden = true;
      }
    }

    const activeDayLabel = formatShortMonthDay(state.portalActiveDay);
    const showFallbackNotice = !data.has_today && Boolean(state.portalActiveDay) && state.portalActiveDay !== state.portalToday && data.items.length > 0;
    if (els.portalNotice) {
      if (showFallbackNotice) {
        els.portalNotice.textContent = '今日暂未布置新内容，当前展示最近一次（' + activeDayLabel + '）任务 · 老师添加后点右上角刷新即可查看';
        els.portalNotice.hidden = false;
      } else {
        els.portalNotice.textContent = '';
        els.portalNotice.hidden = true;
      }
    }

    const rawPortalTitle = String(data.title || '').trim();
    const displayTitle = (!rawPortalTitle || rawPortalTitle === '每日读背') ? '每日积累' : rawPortalTitle;

    if (data.items.length > 0 || speakingList.length > 0) {
      if (els.portalEmptyState) els.portalEmptyState.hidden = true;
      renderVocabList({
        title: displayTitle,
        items: data.items,
        speaking: speakingList,
        created_at: data.updated_at,
        offline: false,
        portal: true,
      });
      return;
    }

    // Calm empty state (selected day or brand-new portal has no items yet)
    stopPlayback({ keepActive: false });
    stopReadingAudio();
    stopSpeakingAudio();
    stopSpeakingTimers();
    state.title = displayTitle;
    state.items = [];
    state.itemEls = [];
    state.isBundle = false;
    state.bundleTabs = [];

    document.title = displayTitle;
    if (els.brandName) els.brandName.textContent = '每日积累';
    if (els.footerText) els.footerText.textContent = 'Wayon 维安教育 · 每日积累';
    if (els.listTitle) els.listTitle.textContent = displayTitle;
    if (els.listHint) els.listHint.textContent = '收藏本页后，每天刷新即可自动同步最新单词、晨读与口语';
    if (els.metaCount) els.metaCount.textContent = '暂无任务';
    if (els.headerCount) els.headerCount.hidden = true;
    if (els.loadingState) els.loadingState.hidden = true;
    if (els.errorState) els.errorState.hidden = true;
    if (els.listView) els.listView.hidden = false;
    if (els.bundleTabsWrap) els.bundleTabsWrap.hidden = true;
    if (els.starFilterBar) els.starFilterBar.hidden = true;
    if (els.vocabListRoot || els.listRoot) {
      if (els.listRoot) {
        els.listRoot.textContent = '';
        els.listRoot.hidden = true;
      }
    }
    if (els.readingView) els.readingView.hidden = true;
    if (els.speakingView) {
      els.speakingView.textContent = '';
      els.speakingView.hidden = true;
    }
    if (els.playerDock) els.playerDock.hidden = true;
    if (els.mrPlayerDock) els.mrPlayerDock.hidden = true;
    if (els.maskSwitch) els.maskSwitch.hidden = true;
    if (els.portalEmptyTitle) {
      els.portalEmptyTitle.textContent = state.portalActiveDay && state.portalActiveDay !== state.portalToday
        ? activeDayLabel + ' 暂无积累内容'
        : '今日暂未布置积累内容';
    }
    if (els.portalEmptyState) els.portalEmptyState.hidden = false;
    syncAccentUi();
    emitPortalReady();
  }

  async function loadPortalDay(targetDay = null, { manual = false, initial = false } = {}) {
    if (!state.portalCode || state.portalLoading) return;
    state.portalLoading = true;
    if (els.portalRefreshBtn) {
      els.portalRefreshBtn.disabled = true;
      els.portalRefreshBtn.classList.add('is-loading');
    }
    if (els.portalEmptyRefreshBtn) els.portalEmptyRefreshBtn.disabled = true;
    try {
      const result = await fetchStudentPortalByCode(state.portalCode, targetDay);
      if (!result) {
        if (initial) {
          showError('链接不存在或已重置', '未找到对应学习主页，请联系老师获取最新常驻链接。', false);
        } else {
          showToast('链接已失效，请联系老师获取新链接');
        }
        return;
      }
      if (!initial) {
        stopPlayback({ keepActive: false });
        stopReadingAudio();
        stopSpeakingAudio();
        stopSpeakingTimers();
      }
      state.portalLastFetchAt = Date.now();
      renderPortalData(result);
      if (manual) showToast('已刷新最新内容');
    } catch {
      if (initial) {
        showError('加载学习主页失败', '网络波动或服务暂不可用，请稍后重试。', true);
      } else {
        showToast('刷新失败，请稍后重试');
      }
    } finally {
      state.portalLoading = false;
      if (els.portalRefreshBtn) {
        els.portalRefreshBtn.disabled = false;
        els.portalRefreshBtn.classList.remove('is-loading');
      }
      if (els.portalEmptyRefreshBtn) els.portalEmptyRefreshBtn.disabled = false;
    }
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

    if (query.portalCode) {
      if (!query.validPortalCode) {
        showError('链接格式不正确', '请核对老师发送的完整常驻链接后重新打开。', false);
        return;
      }
      state.isPortal = true;
      state.portalCode = query.portalCode;
      state.requestedTab = query.tab || '';
      await loadPortalDay(query.day || null, { initial: true });
      return;
    }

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
  els.portalDateTrigger?.addEventListener('click', (e) => {
    e?.stopPropagation?.();
    togglePortalDateMenu();
  });
  document.addEventListener?.('click', (e) => {
    if (els.portalDays && !els.portalDays.hidden) {
      if (!e?.target?.closest?.('.portal-date-picker')) closePortalDateMenu();
    }
  });
  document.addEventListener?.('keydown', (e) => {
    if (e?.key === 'Escape' && els.portalDays && !els.portalDays.hidden) {
      closePortalDateMenu();
    }
  });
  els.portalRefreshBtn?.addEventListener('click', () => {
    void loadPortalDay(null, { manual: true });
  });
  els.portalEmptyRefreshBtn?.addEventListener('click', () => {
    void loadPortalDay(null, { manual: true });
  });
  document.addEventListener?.('visibilitychange', () => {
    if (!state.isPortal || !state.portalCode || state.portalLoading) return;
    if (document.visibilityState !== 'visible') return;
    const isReadingPlaying = Boolean(els.mrAudio && !els.mrAudio.paused);
    const isSpeakingPlaying = Boolean(spState.audio && !spState.audio.paused);
    if (state.playing || isReadingPlaying || isSpeakingPlaying) return;
    if (Date.now() - state.portalLastFetchAt > 60000) {
      void loadPortalDay(null, { manual: false });
    }
  });
  void boot();
})();
