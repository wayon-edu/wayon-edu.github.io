// Teacher-side shareable pronunciation vocab list generator.
// Exposes globalThis.wayonVocabShare for vocab.js to generate zero-PII short links
// pointing to https://wayon-edu.github.io/vocab-list.html?s=<code> (with offline #d= fallback).
(() => {
  if (globalThis.wayonVocabShare) return;

  const PUBLIC_BASE_URL = 'https://wayon-edu.github.io/';
  const META_PREFIX = 'wayon-feedback-v1:';
  const MAX_SHARE_ITEMS = 300;
  const MAX_TITLE_LEN = 120;
  const MAX_WORD_LEN = 200;
  const MAX_MEANING_LEN = 400;
  const MAX_NOTES_PER_ITEM = 10;
  const MAX_NOTE_LEN = 500;
  // Unambiguous lowercase alphanumeric alphabet (31 chars, ~49.5 bits of entropy at len=10)
  const CODE_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';
  const CODE_LEN = 10;

  const POS_ALIAS = { j: 'adj', a: 'adj', ad: 'adv', pp: 'phr' };
  const KNOWN_SUBJECTS = [
    ['听力', /听力|listening|听说/i],
    ['阅读', /阅读|reading/i],
    ['写作', /写作|writing/i],
    ['口语', /口语|speaking/i],
    ['读写', /读写/],
    ['托福', /托福|toefl/i],
    ['雅思', /雅思|ielts/i],
    ['SAT', /\bsat\b/i],
    ['ACT', /\bact\b/i],
    ['语法', /语法|grammar/i],
    ['词汇', /词汇|生词|单词|vocab/i],
    ['发音', /发音|纠音|语音|phonetic/i],
    ['晨读', /晨读/],
    ['校内', /校内|高考|中考/],
  ];
  const SECTION_DEFAULT_HEADING = {
    '词汇': '【词汇补充】',
    '用法': '【用法】',
    '搭配': '【固定搭配】',
    '同义替换': '【同义替换】',
    '一词多义': '【一词多义】',
    '发音': '【发音】',
    '句子背诵': '【句子背诵】',
  };
  const PHASE_LABELS = {
    '课前': '课前词单',
    '课后': '课后词单',
    '补充': '补充词单',
    '错词': '错词巩固清单',
    '重抽错词': '错词巩固清单',
    '词库': '自选词汇清单',
    '自选': '自选词汇清单',
  };

  function capText(raw, maxLen) {
    const s = String(raw ?? '')
      .replace(/\r\n?/g, '\n')
      .replace(/[\u200b-\u200d\ufeff]/g, '')
      .trim();
    if (!s) return '';
    if (s.length <= maxLen) return s;
    return s.slice(0, maxLen - 1).trimEnd() + '…';
  }

  function sanitizeTitle(raw) {
    const s = String(raw ?? '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (!s) return '';
    return s.length <= MAX_TITLE_LEN ? s : s.slice(0, MAX_TITLE_LEN).trimEnd();
  }

  function normPos(raw) {
    const clean = String(raw || '')
      .trim()
      .replace(/[()（）]/g, '')
      .replace(/\.$/, '')
      .replace(/\s+/g, '');
    if (!clean) return '';
    return clean
      .split('/')
      .map(part => {
        const p = part.replace(/\./g, '').toLowerCase();
        return POS_ALIAS[p] || p;
      })
      .filter(Boolean)
      .slice(0, 3)
      .join('/')
      .slice(0, 24);
  }

  function inferSectionFromText(raw) {
    const bare = String(raw || '')
      .trim()
      .replace(/^[^\w\u4e00-\u9fff【\[]+/u, '')
      .replace(/^[【\[]|[】\]]?\s*[:：]?$/g, '')
      .trim();
    if (!bare) return '';
    if (/发音|纠音/.test(bare)) return '发音';
    if (/句子背诵|背诵句子|句型背诵|高分句型|句子/.test(bare)) return '句子背诵';
    if (/同[义意]|近义/.test(bare)) return '同义替换';
    if (/多义|熟词/.test(bare)) return '一词多义';
    if (/搭配|短语|词组|表达|结构|介词|固定|方位词/.test(bare)) return '搭配';
    if (/用法/.test(bare)) return '用法';
    if (/词汇|生词|单词|重点词|高频词|vocab|words/i.test(bare)) return '词汇';
    return '';
  }

  function normalizeHeading(heading, section, customHeading) {
    const h = capText(heading, 60);
    if (h) {
      if (!customHeading && section === '句子背诵' && h === '句子背诵') return '【句子背诵】';
      if (/^(?:词汇补充|词汇句子补充|重点词汇|核心词汇|用法|固定搭配|同义替换|一词多义|发音|句子背诵)$/.test(h)) {
        return '【' + h + '】';
      }
      return h;
    }
    return section ? (SECTION_DEFAULT_HEADING[section] || '') : '';
  }

  function parseFeedbackMeta(extra) {
    if (typeof extra !== 'string' || !extra.startsWith(META_PREFIX)) return null;
    try {
      const m = JSON.parse(extra.slice(META_PREFIX.length));
      if (!m || typeof m !== 'object') return null;
      return m;
    } catch {
      return null;
    }
  }

  function normalizeNotes(rawNotes) {
    const arr = Array.isArray(rawNotes)
      ? rawNotes
      : (typeof rawNotes === 'string' && rawNotes.trim() ? [rawNotes] : []);
    const seen = new Set();
    const out = [];
    for (const n of arr) {
      const clean = capText(n, MAX_NOTE_LEN);
      if (!clean || seen.has(clean)) continue;
      seen.add(clean);
      out.push(clean);
      if (out.length >= MAX_NOTES_PER_ITEM) break;
    }
    return out;
  }

  /**
   * Strips ALL student PII and internal metadata, preserving exact original order
   * and public study fields only: { word, pos?, meaning?, section?, heading?, notes? }.
   */
  function normalizeShareItems(items) {
    const list = Array.isArray(items) ? items : [];
    const out = [];
    for (const raw of list) {
      if (!raw || typeof raw !== 'object') continue;
      const word = capText(raw.word, MAX_WORD_LEN);
      if (!word) continue;

      const meta = parseFeedbackMeta(raw.extra);
      const pos = normPos(raw.pos !== undefined && raw.pos !== '' ? raw.pos : (meta?.pos || ''));
      const rawMeaning = raw.meaning !== undefined && raw.meaning !== null
        ? raw.meaning
        : (meta?.meaning || '');
      const meaning = capText(
        String(rawMeaning).replace(/\s*[⭕◯○]\uFE0F?\s*$/u, ''),
        MAX_MEANING_LEN
      );

      let rawSection = typeof raw.section === 'string' ? raw.section.trim() : '';
      let rawHeading = typeof raw.heading === 'string' ? raw.heading.trim() : '';
      const customHeading = Boolean(meta?.custom_heading);

      if (!rawHeading && /^[【\[][^】\]]+[】\]]$/.test(rawSection)) {
        rawHeading = rawSection;
      }
      if (!rawHeading && typeof meta?.heading === 'string' && meta.heading.trim()) {
        rawHeading = meta.heading.trim();
      }
      const section = inferSectionFromText(rawSection)
        || inferSectionFromText(meta?.section)
        || inferSectionFromText(rawHeading)
        || '';
      const heading = normalizeHeading(rawHeading, section, customHeading);

      let notesSource = [];
      if (Array.isArray(raw.notes) && raw.notes.length) {
        notesSource = raw.notes;
      } else if (meta && Array.isArray(meta.notes)) {
        notesSource = meta.notes;
      } else if (typeof raw.extra === 'string' && raw.extra.trim() && !raw.extra.startsWith(META_PREFIX)) {
        notesSource = [raw.extra];
      }
      const notes = normalizeNotes(notesSource);

      const entry = { word };
      if (pos) entry.pos = pos;
      if (meaning) entry.meaning = meaning;
      if (section) entry.section = section;
      if (heading) entry.heading = heading;
      if (notes.length) entry.notes = notes;

      out.push(entry);
      if (out.length >= MAX_SHARE_ITEMS) break;
    }
    return out;
  }

  function extractNeutralSubject(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    for (const [label, re] of KNOWN_SUBJECTS) {
      if (re.test(s)) return label;
    }
    return '';
  }

  function parseLessonNumber(raw) {
    if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 1 && raw <= 150) return raw;
    const s = String(raw || '').trim();
    if (!s) return null;
    const m = /(?:^|L|Lesson\s*|第)(\d{1,3})$/i.exec(s);
    if (!m) return null;
    const n = Number(m[1]);
    return Number.isInteger(n) && n >= 1 && n <= 150 ? n : null;
  }

  function formatMonthDay(day) {
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(day || '').trim());
    if (!m) return '';
    const mon = Number(m[2]), d = Number(m[3]);
    if (mon < 1 || mon > 12 || d < 1 || d > 31) return '';
    return mon + '月' + d + '日';
  }

  function formatLessonNumbers(nums) {
    const uniq = [...new Set(nums.filter(n => Number.isInteger(n) && n >= 1 && n <= 150))].sort((a, b) => a - b);
    if (!uniq.length) return '';
    if (uniq.length === 1) return 'L' + uniq[0];
    if (uniq.length <= 3) return uniq.map(n => 'L' + n).join('+');
    return 'L' + uniq[0] + '-L' + uniq[uniq.length - 1];
  }

  /**
   * Builds a strictly neutral, zero-PII title (NEVER includes student/learner names).
   * Examples: "12月3日 课前词单", "听力 L5 词汇清单", "重点词汇清单".
   */
  function buildDefaultTitle(opts = {}) {
    const explicit = sanitizeTitle(opts?.title);
    if (explicit) return explicit;

    const dayText = formatMonthDay(opts?.day);
    const phaseRaw = String(opts?.phase || '').trim();
    const phaseLabel = PHASE_LABELS[phaseRaw] || '';

    const bySubject = new Map();
    const looseNos = [];
    const registerMeta = (subjRaw, noRaw) => {
      const subj = extractNeutralSubject(subjRaw);
      const no = parseLessonNumber(noRaw);
      if (subj) {
        if (!bySubject.has(subj)) bySubject.set(subj, []);
        if (no !== null) bySubject.get(subj).push(no);
      } else if (no !== null) {
        looseNos.push(no);
      }
    };

    registerMeta(opts?.subject, opts?.lesson_no);
    if (Array.isArray(opts?.lessons)) {
      for (const l of opts.lessons) {
        if (l && typeof l === 'object') registerMeta(l.subject, l.no ?? l.lesson_no);
      }
    }
    if (Array.isArray(opts?.items)) {
      for (const it of opts.items) {
        if (it && typeof it === 'object') registerMeta(it.subject, it.lesson_no ?? it.no);
      }
    }

    const subjectParts = [];
    let hasLessonNo = false;
    for (const [subj, nos] of bySubject.entries()) {
      const numText = formatLessonNumbers(nos);
      if (numText) {
        hasLessonNo = true;
        subjectParts.push(subj + ' ' + numText);
      } else {
        subjectParts.push(subj);
      }
      if (subjectParts.length >= 2) break;
    }
    if (!subjectParts.length && looseNos.length) {
      hasLessonNo = true;
      subjectParts.push(formatLessonNumbers(looseNos));
    }
    const lessonSummary = subjectParts.join(' · ');

    if (hasLessonNo && lessonSummary) {
      if (phaseLabel) return sanitizeTitle(lessonSummary + ' ' + phaseLabel);
      return sanitizeTitle(lessonSummary + ' 词汇清单');
    }
    if (dayText && phaseLabel) {
      return sanitizeTitle(dayText + ' ' + phaseLabel);
    }
    if (lessonSummary) {
      if (phaseLabel) return sanitizeTitle(lessonSummary + ' ' + phaseLabel);
      if (dayText) return sanitizeTitle(dayText + ' ' + lessonSummary + '词汇清单');
      return sanitizeTitle(lessonSummary + '词汇清单');
    }
    if (dayText) {
      return sanitizeTitle(dayText + ' 重点词汇清单');
    }
    if (phaseLabel) {
      return sanitizeTitle(phaseLabel);
    }
    return '重点词汇清单';
  }

  /**
   * Cleans teacher shorthand/annotations into natural English for TTS / dictionary audio.
   * Mirrors vocab.js speakableQuizText: strips stress marks, liaison carets, IPA,
   * "+句子" placeholders, Chinese parentheticals, and normalizes slash pairs.
   */
  function speakableWordText(raw) {
    const input = typeof raw === 'string' ? raw : String(raw?.word || '');
    if (!input) return '';
    let s = input.replace(/[‘’`´]/g, "'").replace(/[“”]/g, '"');
    // 1. Strip IPA containing phonetic characters before removing stress markers
    s = s.replace(
      /\s*(?:\/(?=[^/\n]*[əˈˌɪʃʊʌæɑɒɔɜːθðŋʒɡɛɾ])[^/\n]{1,45}\/|\[(?=[^\]\n]*[əˈˌɪʃʊʌæɑɒɔɜːθðŋʒɡɛɾ])[^\]\n]{1,45}\])/g,
      ' '
    );
    // 2. Strip ASCII phonetic brackets or space-delimited IPA like "cat /kaet/"
    s = s.replace(/\s+(?:\/[^\s/\n][^/\n]{0,38}\/|\[[^\]\n]{1,40}\])(?=[\s,.;:!?)]|$)/g, ' ');
    s = s.replace(/[ˈˌ]/g, '');
    // 3. Strip "+句子" / "+ doing" pattern suffixes and Chinese annotations
    s = s.replace(/[+＋]\s*[\u4e00-\u9fffA-Za-z.\s]*/gu, ' ');
    s = s.replace(/[（(][^）)]*[\u4e00-\u9fff][^）)]*[）)]/gu, ' ');
    s = s.replace(/[\u4e00-\u9fff]+/gu, ' ');
    // 4. Strip leading stress apostrophes ('physically) and mid-word stress marks (ma'ture)
    //    while keeping valid English contractions/possessives (it's, one's, don't, o'clock)
    s = s.replace(/(^|[\s/("-])'+([A-Za-z])/g, '$1$2');
    s = s.replace(/([A-Za-z])'([A-Za-z]+)/g, (m, pre, post) =>
      /^(?:s|d|m|t|re|ve|ll|clock)$/i.test(post) ? pre + "'" + post : pre + post
    );
    // 5. Strip teacher markers (*, ~), liaison markers (^, _)
    s = s.replace(/[*~]+/g, '').replace(/[\^_]+/g, ' ');
    // 6. Expand standalone sb / sb. / sth / sth.
    s = s
      .replace(/\bsb\.(?=\s|[,.;:!?/)]|$)|\bsb\b/gi, 'somebody')
      .replace(/\bsth\.(?=\s|[,.;:!?/)]|$)|\bsth\b/gi, 'something');
    // 7. Convert slash pairs and synonym arrows/equals into clean spoken pauses
    s = s.replace(/\s*[/／]\s*/g, ', ');
    s = s.replace(/\s*(?:=|＝|≈|→|↔|->|<->)\s*/g, ', ');
    // 8. Collapse ASCII/Unicode ellipses, whitespace, and stray edge punctuation
    s = s.replace(/(?:\.{2,}|…+)/g, ' ').replace(/\s+/g, ' ').replace(/^[\s,;:.…-]+|[\s,;:…-]+$/g, '');
    return /[A-Za-z]/.test(s) ? s : '';
  }

  function buildShareUrl(code, baseUrl) {
    let base = String(baseUrl || '').trim();
    if (!base) {
      const origin = typeof globalThis.location === 'object' ? String(globalThis.location.origin || '') : '';
      if (/^https:\/\/wayon-edu\.github\.io$/i.test(origin)) {
        base = origin + '/';
      } else {
        base = PUBLIC_BASE_URL;
      }
    }
    const target = /vocab-list\.html(?:$|[?#])/i.test(base)
      ? new URL(base)
      : new URL('vocab-list.html', base.endsWith('/') ? base : base + '/');
    target.search = '';
    target.hash = '';
    const cleanCode = String(code || '').trim();
    if (cleanCode) {
      target.searchParams.set('s', cleanCode);
    }
    return target.toString();
  }

  function bytesToBase64Url(bytes) {
    if (typeof Buffer === 'function' && typeof Buffer.from === 'function') {
      return Buffer.from(bytes).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return globalThis.btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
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

  function encodeUtf8(str) {
    if (typeof TextEncoder === 'function') return new TextEncoder().encode(str);
    const esc = unescape(encodeURIComponent(str));
    const bytes = new Uint8Array(esc.length);
    for (let i = 0; i < esc.length; i++) bytes[i] = esc.charCodeAt(i);
    return bytes;
  }

  function decodeUtf8(bytes) {
    if (typeof TextDecoder === 'function') return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return decodeURIComponent(escape(bin));
  }

  function normalizeBundleEntry(raw) {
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
    const base = normalizeShareItems([raw])[0];
    if (!base) return null;
    const group = capText(raw.group, 24);
    if (raw.kind === 'vocab' || group) {
      return {
        kind: 'vocab',
        ...(group ? { group } : {}),
        ...base,
      };
    }
    return base;
  }

  function hasBundleMarkers(items) {
    return Array.isArray(items) && items.some(it => it && (it.kind === 'reading' || it.kind === 'vocab' || Boolean(it.group)));
  }

  /**
   * Builds a strictly zero-PII daily study bundle payload packing reading passages
   * first (never dropped) followed by grouped vocab items, staying <= 300 total items.
   */
  function buildDailyBundlePayload(opts = {}) {
    const rawReadings = Array.isArray(opts?.readingPassages) ? opts.readingPassages : [];
    const readingMap = new Map();
    for (const r of rawReadings) {
      if (!r || typeof r !== 'object') continue;
      const pid = Number(r.passage_id ?? r.id);
      if (!Number.isInteger(pid) || pid < 1 || pid > 150) continue;
      const mode = r.mode === '背诵' ? '背诵' : '朗读';
      const prev = readingMap.get(pid);
      if (!prev || mode === '背诵') {
        readingMap.set(pid, {
          kind: 'reading',
          passage_id: pid,
          mode,
          word: 'Passage ' + pid,
        });
      }
    }
    const readingEntries = [...readingMap.values()].sort((a, b) => a.passage_id - b.passage_id);

    const rawGroups = Array.isArray(opts?.vocabGroups) ? opts.vocabGroups : [];
    const normalizedGroups = [];
    for (const g of rawGroups) {
      if (!g || typeof g !== 'object') continue;
      const label = capText(g.label, 24) || '词汇';
      const cleanItems = normalizeShareItems(g.items);
      if (!cleanItems.length) continue;
      normalizedGroups.push({ label, items: cleanItems });
    }

    if (!readingEntries.length && !normalizedGroups.length) {
      return {
        empty: true,
        title: '',
        items: [],
        summaryParts: [],
        partsSummary: '',
        vocabCount: 0,
        readingCount: 0,
        vocabGroups: [],
        readingPassages: [],
      };
    }

    const vocabBudget = Math.max(0, MAX_SHARE_ITEMS - readingEntries.length);
    const totalRawVocab = normalizedGroups.reduce((acc, g) => acc + g.items.length, 0);

    let packedGroups = normalizedGroups;
    if (totalRawVocab > vocabBudget) {
      // First deduplicate repeated words across later groups while keeping earlier groups intact
      const seenWords = new Set();
      const deduped = [];
      for (const g of normalizedGroups) {
        const kept = [];
        for (const it of g.items) {
          const key = it.word.toLowerCase();
          if (seenWords.has(key)) continue;
          seenWords.add(key);
          kept.push(it);
        }
        if (kept.length) deduped.push({ label: g.label, items: kept });
      }
      // Then cleanly cap at remaining vocabBudget preserving group order
      let remaining = vocabBudget;
      packedGroups = [];
      for (const g of deduped) {
        if (remaining <= 0) break;
        const slice = g.items.slice(0, remaining);
        if (slice.length) {
          packedGroups.push({ label: g.label, items: slice });
          remaining -= slice.length;
        }
      }
    }

    const vocabEntries = [];
    const finalGroupMeta = [];
    for (const g of packedGroups) {
      if (!g.items.length) continue;
      finalGroupMeta.push({ label: g.label, count: g.items.length });
      for (const it of g.items) {
        const entry = { kind: 'vocab', group: g.label, word: it.word };
        if (it.pos) entry.pos = it.pos;
        if (it.meaning) entry.meaning = it.meaning;
        if (it.section) entry.section = it.section;
        if (it.heading) entry.heading = it.heading;
        if (it.notes) entry.notes = it.notes;
        vocabEntries.push(entry);
      }
    }

    const items = [...readingEntries, ...vocabEntries].slice(0, MAX_SHARE_ITEMS);
    const hasVocab = vocabEntries.length > 0;
    const hasReading = readingEntries.length > 0;

    const dayText = formatMonthDay(opts?.day);
    let title = sanitizeTitle(opts?.title);
    if (!title) {
      if (hasVocab && hasReading) title = dayText ? dayText + ' 今日读背' : '今日读背';
      else if (hasVocab) title = dayText ? dayText + ' 词汇清单' : '词汇清单';
      else title = dayText ? dayText + ' 晨读任务' : '晨读任务';
    }

    const summaryParts = finalGroupMeta.map(g => g.label + ' ' + g.count + ' 词');
    if (hasReading) {
      summaryParts.push('晨读 ' + readingEntries.map(r => 'P' + r.passage_id).join('+'));
    }

    return {
      empty: false,
      title,
      items,
      summaryParts,
      partsSummary: summaryParts.join(' · '),
      vocabCount: vocabEntries.length,
      readingCount: readingEntries.length,
      vocabGroups: finalGroupMeta,
      readingPassages: readingEntries.map(r => ({ passage_id: r.passage_id, mode: r.mode })),
    };
  }

  /**
   * Encodes { title, items } into a compact, zero-PII offline URL hash `#d=<base64url>`.
   * Uses v1 tuple encoding for plain vocab lists and v2 object encoding for daily bundles.
   */
  function encodeFallbackHash(payload) {
    const rawItems = Array.isArray(payload?.items) ? payload.items : [];
    const isBundle = hasBundleMarkers(rawItems);
    if (isBundle) {
      const bundleItems = rawItems.map(normalizeBundleEntry).filter(Boolean).slice(0, MAX_SHARE_ITEMS);
      const title = sanitizeTitle(payload?.title) || '今日读背';
      const compact = JSON.stringify({ v: 2, t: title, i: bundleItems });
      return '#d=' + bytesToBase64Url(encodeUtf8(compact));
    }
    const items = normalizeShareItems(rawItems);
    const title = buildDefaultTitle(payload || {});
    const rows = items.map(it => {
      const tuple = [
        it.word,
        it.pos || '',
        it.meaning || '',
        it.section || '',
        it.heading || '',
        Array.isArray(it.notes) && it.notes.length ? it.notes : null,
      ];
      while (tuple.length > 1) {
        const last = tuple[tuple.length - 1];
        if (last === '' || last === null) tuple.pop();
        else break;
      }
      return tuple;
    });
    const compact = JSON.stringify({ v: 1, t: title, i: rows });
    return '#d=' + bytesToBase64Url(encodeUtf8(compact));
  }

  /**
   * Decodes `#d=<base64url>` (or raw token) back into `{ title, items }` or `null`.
   */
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
    try {
      token = decodeURIComponent(token);
    } catch {
      return null;
    }
    const bytes = base64UrlToBytes(token);
    if (!bytes || !bytes.length) return null;
    let parsed;
    try {
      parsed = JSON.parse(decodeUtf8(bytes));
    } catch {
      return null;
    }
    if (!parsed || typeof parsed !== 'object') return null;

    if (parsed.v === 2 && Array.isArray(parsed.i)) {
      const bundleItems = parsed.i.map(normalizeBundleEntry).filter(Boolean).slice(0, MAX_SHARE_ITEMS);
      if (!bundleItems.length) return null;
      const title = sanitizeTitle(typeof parsed.t === 'string' ? parsed.t : '') || '今日读背';
      return { title, items: bundleItems };
    }

    let rawItems = [];
    let rawTitle = '';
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

    if (hasBundleMarkers(rawItems)) {
      const bundleItems = rawItems.map(normalizeBundleEntry).filter(Boolean).slice(0, MAX_SHARE_ITEMS);
      if (!bundleItems.length) return null;
      const title = sanitizeTitle(rawTitle) || '今日读背';
      return { title, items: bundleItems };
    }

    const items = normalizeShareItems(rawItems);
    if (!items.length) return null;
    const title = sanitizeTitle(rawTitle) || '重点词汇清单';
    return { title, items };
  }

  // Pure-JS SHA-256 fallback (for environments without crypto.subtle, e.g. HTTP non-localhost WebView)
  function sha256HexSync(str) {
    const bytes = encodeUtf8(str);
    const K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;

    const bitLen = bytes.length * 8;
    const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
    const buf = new Uint8Array(paddedLen);
    buf.set(bytes);
    buf[bytes.length] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(paddedLen - 4, bitLen >>> 0, false);

    const w = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let offset = 0; offset < paddedLen; offset += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }
    return [h0, h1, h2, h3, h4, h5, h6, h7].map(n => n.toString(16).padStart(8, '0')).join('');
  }

  async function computeContentHash({ title, items }) {
    const canonical = JSON.stringify({ title, items });
    if (globalThis.crypto?.subtle?.digest) {
      try {
        const digest = await globalThis.crypto.subtle.digest('SHA-256', encodeUtf8(canonical));
        return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
      } catch {}
    }
    return sha256HexSync(canonical);
  }

  function generateShareCode(len = CODE_LEN) {
    const n = Math.max(8, Math.min(16, Number(len) || CODE_LEN));
    const alphabetLen = CODE_ALPHABET.length;
    const maxByte = Math.floor(256 / alphabetLen) * alphabetLen;
    let out = '';
    if (globalThis.crypto?.getRandomValues) {
      while (out.length < n) {
        const buf = new Uint8Array(n * 2);
        globalThis.crypto.getRandomValues(buf);
        for (let i = 0; i < buf.length && out.length < n; i++) {
          if (buf[i] < maxByte) out += CODE_ALPHABET[buf[i] % alphabetLen];
        }
      }
      return out;
    }
    while (out.length < n) {
      out += CODE_ALPHABET[Math.floor(Math.random() * alphabetLen)];
    }
    return out;
  }

  function isDuplicateError(err) {
    return String(err?.code || '') === '23505' || /duplicate|unique/i.test(String(err?.message || ''));
  }

  async function copyText(text) {
    if (!text) return false;
    try {
      if (globalThis.navigator?.clipboard?.writeText) {
        await globalThis.navigator.clipboard.writeText(text);
        return true;
      }
    } catch {}
    if (typeof document === 'undefined' || !document.body) return false;
    const prevFocus = document.activeElement;
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
    document.body.append(ta);
    try {
      ta.focus?.({ preventScroll: true });
    } catch {
      try { ta.focus?.(); } catch {}
    }
    ta.select?.();
    try { ta.setSelectionRange?.(0, text.length); } catch {}
    let ok = false;
    try { ok = document.execCommand?.('copy') === true; } catch {}
    ta.remove();
    try { prevFocus?.focus?.({ preventScroll: true }); } catch {}
    return ok;
  }

  // ---------- Lightweight Teacher Floating Share Banner (with optional title edit) ----------
  let bannerTimer = 0;
  let bannerEl = null;

  function ensureBannerStyle() {
    if (typeof document === 'undefined' || !document.head) return;
    if (document.getElementById('wayon-vocab-share-style')) return;
    const style = document.createElement('style');
    style.id = 'wayon-vocab-share-style';
    style.textContent = `
      .wayon-vshare-toast {
        position: fixed;
        left: 50%;
        bottom: max(20px, env(safe-area-inset-bottom, 0px) + 12px);
        transform: translateX(-50%);
        z-index: 9999;
        width: min(460px, calc(100vw - 28px));
        padding: 12px 14px;
        border-radius: 16px;
        background: var(--card-elevated, var(--card, #ffffff));
        color: var(--fg, #18181b);
        border: 1px solid var(--line-strong, rgba(24, 24, 27, 0.14));
        box-shadow: 0 14px 36px -8px rgba(15, 23, 42, 0.22), 0 2px 8px rgba(15, 23, 42, 0.08);
        font-family: var(--sans, -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif);
        font-size: 13px;
        line-height: 1.45;
      }
      .wayon-vshare-top {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 10px;
      }
      .wayon-vshare-title {
        font-weight: 600;
        color: var(--fg, #18181b);
      }
      .wayon-vshare-sub {
        margin-top: 2px;
        font-size: 12px;
        color: var(--muted, #6e6e73);
        overflow-wrap: anywhere;
      }
      .wayon-vshare-close {
        flex: none;
        width: 26px;
        height: 26px;
        border: 0;
        border-radius: 999px;
        background: transparent;
        color: var(--muted, #6e6e73);
        font-size: 16px;
        line-height: 1;
        cursor: pointer;
      }
      .wayon-vshare-close:hover { background: var(--line, rgba(24, 24, 27, 0.08)); color: var(--fg, #18181b); }
      .wayon-vshare-actions {
        margin-top: 10px;
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 7px;
      }
      .wayon-vshare-btn {
        min-height: 30px;
        padding: 4px 11px;
        border-radius: 999px;
        border: 1px solid var(--line-strong, rgba(24, 24, 27, 0.14));
        background: var(--code-bg, #f5f5f7);
        color: var(--fg, #18181b);
        font-size: 12px;
        font-weight: 550;
        text-decoration: none;
        display: inline-flex;
        align-items: center;
        cursor: pointer;
      }
      .wayon-vshare-btn.pri {
        background: #2855a3;
        color: #ffffff;
        border-color: transparent;
      }
      .wayon-vshare-btn.pri:hover { background: #1f4587; }
      .wayon-vshare-edit {
        margin-top: 10px;
        display: flex;
        gap: 6px;
        align-items: center;
      }
      .wayon-vshare-input {
        flex: 1;
        min-width: 0;
        height: 34px;
        padding: 4px 10px;
        border-radius: 10px;
        border: 1px solid var(--line-strong, rgba(24, 24, 27, 0.18));
        background: var(--code-bg, #f5f5f7);
        color: var(--fg, #18181b);
        font-size: 13px;
      }
    `;
    document.head.append(style);
  }

  function dismissShareBanner() {
    clearTimeout(bannerTimer);
    if (bannerEl) {
      bannerEl.remove();
      bannerEl = null;
    }
  }

  function showNoticeToast(message) {
    if (typeof document === 'undefined' || !document.body) return;
    ensureBannerStyle();
    dismissShareBanner();

    const wrap = document.createElement('div');
    wrap.className = 'wayon-vshare-toast';
    wrap.setAttribute('role', 'status');
    wrap.setAttribute('aria-live', 'polite');

    const top = document.createElement('div');
    top.className = 'wayon-vshare-top';
    const textWrap = document.createElement('div');
    const heading = document.createElement('div');
    heading.className = 'wayon-vshare-title';
    heading.textContent = message;
    textWrap.append(heading);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'wayon-vshare-close';
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', '关闭提示');
    closeBtn.onclick = dismissShareBanner;
    top.append(textWrap, closeBtn);
    wrap.append(top);
    document.body.append(wrap);
    bannerEl = wrap;

    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => {
      if (bannerEl === wrap) dismissShareBanner();
    }, 3200);
  }

  function showShareBanner({ url, title, count, copied, fallback, headingText, previewLabel, onRename }) {
    if (typeof document === 'undefined' || !document.body) return;
    ensureBannerStyle();
    dismissShareBanner();

    const wrap = document.createElement('div');
    wrap.className = 'wayon-vshare-toast';
    wrap.setAttribute('role', 'status');
    wrap.setAttribute('aria-live', 'polite');

    const top = document.createElement('div');
    top.className = 'wayon-vshare-top';
    const textWrap = document.createElement('div');
    const heading = document.createElement('div');
    heading.className = 'wayon-vshare-title';
    heading.textContent = headingText || (copied
      ? (fallback ? '已复制离线发音链接' : '已复制发音链接') + ' · ' + count + ' 项'
      : '发音链接已生成 · ' + count + ' 项（点下方按钮复制）');
    const sub = document.createElement('div');
    sub.className = 'wayon-vshare-sub';
    sub.textContent = title;
    textWrap.append(heading, sub);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'wayon-vshare-close';
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', '关闭提示');
    closeBtn.onclick = dismissShareBanner;
    top.append(textWrap, closeBtn);

    const actions = document.createElement('div');
    actions.className = 'wayon-vshare-actions';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'wayon-vshare-btn pri';
    copyBtn.textContent = copied ? '再次复制' : '复制链接';
    copyBtn.onclick = async () => {
      const ok = await copyText(url);
      copyBtn.textContent = ok ? '已复制 ✓' : '复制失败';
      scheduleAutoHide(4500);
    };

    const previewLink = document.createElement('a');
    previewLink.className = 'wayon-vshare-btn';
    previewLink.href = url;
    previewLink.target = '_blank';
    previewLink.rel = 'noopener noreferrer';
    previewLink.textContent = previewLabel || '预览词单';

    const renameBtn = document.createElement('button');
    renameBtn.type = 'button';
    renameBtn.className = 'wayon-vshare-btn';
    renameBtn.textContent = '改标题';

    const editRow = document.createElement('form');
    editRow.className = 'wayon-vshare-edit';
    editRow.hidden = true;
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'wayon-vshare-input';
    input.maxLength = MAX_TITLE_LEN;
    input.value = title;
    input.placeholder = '输入不含学生姓名的中性标题';
    input.setAttribute('aria-label', '词单标题');
    const saveBtn = document.createElement('button');
    saveBtn.type = 'submit';
    saveBtn.className = 'wayon-vshare-btn pri';
    saveBtn.textContent = '更新链接';
    editRow.append(input, saveBtn);

    renameBtn.onclick = () => {
      clearTimeout(bannerTimer);
      editRow.hidden = !editRow.hidden;
      if (!editRow.hidden) {
        input.focus();
        input.select?.();
      }
    };
    editRow.onsubmit = async (e) => {
      e.preventDefault();
      const nextTitle = sanitizeTitle(input.value);
      if (!nextTitle) return;
      saveBtn.disabled = true;
      saveBtn.textContent = '生成中…';
      try {
        await onRename?.(nextTitle);
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = '更新链接';
      }
    };

    actions.append(copyBtn, previewLink, renameBtn);
    wrap.append(top, actions, editRow);
    document.body.append(wrap);
    bannerEl = wrap;

    const scheduleAutoHide = (ms) => {
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => {
        if (bannerEl === wrap && editRow.hidden) dismissShareBanner();
      }, ms);
    };
    wrap.addEventListener('pointerenter', () => clearTimeout(bannerTimer));
    wrap.addEventListener('pointerleave', () => {
      if (editRow.hidden) scheduleAutoHide(4000);
    });
    scheduleAutoHide(copied ? 6500 : 12000);
  }

  async function persistShareCloud(sb, { title, items, sha }) {
    // 1. Check idempotent dedup by (owner_id via RLS, content_sha256)
    const found = await sb
      .from('wayon_shared_vocab_lists')
      .select('code')
      .eq('content_sha256', sha)
      .maybeSingle();
    if (!found.error && found.data?.code) {
      return { code: found.data.code, reused: true };
    }

    // 2. Insert with short random code; handle concurrent race or code collision cleanly
    let lastError = found.error || null;
    for (let attempt = 0; attempt < 4; attempt++) {
      const candidate = generateShareCode(CODE_LEN);
      const res = await sb
        .from('wayon_shared_vocab_lists')
        .insert({ code: candidate, title, items, content_sha256: sha })
        .select('code')
        .single();
      if (!res.error && res.data?.code) {
        return { code: res.data.code, reused: false };
      }
      lastError = res.error;
      if (isDuplicateError(res.error)) {
        const raced = await sb
          .from('wayon_shared_vocab_lists')
          .select('code')
          .eq('content_sha256', sha)
          .maybeSingle();
        if (!raced.error && raced.data?.code) {
          return { code: raced.data.code, reused: true };
        }
        continue;
      }
      break;
    }
    throw lastError || new Error('保存发音词单失败');
  }

  /**
   * Creates or reuses a short shareable link for any selected vocabulary list,
   * strips all student PII, copies URL to clipboard, and shows a compact banner.
   */
  async function shareList(opts = {}) {
    const items = normalizeShareItems(opts?.items);
    if (!items.length) {
      throw new Error('当前词单没有可分享的词条');
    }

    const title = sanitizeTitle(opts?.title) || buildDefaultTitle(opts);
    const sha = await computeContentHash({ title, items });
    const sb = opts?.client || globalThis.wayonSupabaseClient?.client || null;

    let code = '';
    let url = '';
    let reused = false;
    let fallback = false;

    if (sb && typeof sb.from === 'function') {
      try {
        const saved = await persistShareCloud(sb, { title, items, sha });
        code = saved.code;
        reused = saved.reused;
        url = buildShareUrl(code, opts?.baseUrl);
      } catch (err) {
        if (opts?.strictCloud) throw err;
        fallback = true;
      }
    } else {
      fallback = true;
    }

    if (fallback) {
      url = buildShareUrl('', opts?.baseUrl) + encodeFallbackHash({ title, items });
    }

    const copied = opts?.copy === false ? false : await copyText(url);

    if (opts?.showUi !== false && typeof document !== 'undefined' && document.body) {
      showShareBanner({
        url,
        title,
        count: items.length,
        copied,
        fallback,
        onRename: (nextTitle) => shareList({ ...opts, title: nextTitle }),
      });
    }

    return { url, code, copied, title, count: items.length, reused, fallback };
  }

  /**
   * Creates or reuses a single unified daily study bundle link combining ALL assigned
   * vocabulary groups (课前/课后/补充/错词) plus ALL assigned 晨读 passages (zero student PII).
   */
  async function shareDailyBundle(opts = {}) {
    const payload = buildDailyBundlePayload(opts);
    if (payload.empty) {
      if (opts?.showUi !== false && typeof document !== 'undefined' && document.body) {
        showNoticeToast('今日暂无已选单词或晨读');
      }
      return {
        empty: true,
        copied: false,
        url: '',
        code: '',
        title: '',
        count: 0,
        vocabCount: 0,
        readingCount: 0,
        partsSummary: '',
      };
    }

    const { title, items, partsSummary, vocabCount, readingCount } = payload;
    const sha = await computeContentHash({ title, items });
    const sb = opts?.client || globalThis.wayonSupabaseClient?.client || null;

    let code = '';
    let url = '';
    let reused = false;
    let fallback = false;

    if (sb && typeof sb.from === 'function') {
      try {
        const saved = await persistShareCloud(sb, { title, items, sha });
        code = saved.code;
        reused = saved.reused;
        url = buildShareUrl(code, opts?.baseUrl);
      } catch (err) {
        if (opts?.strictCloud) throw err;
        fallback = true;
      }
    } else {
      fallback = true;
    }

    if (fallback) {
      url = buildShareUrl('', opts?.baseUrl) + encodeFallbackHash({ title, items });
    }

    const copied = opts?.copy === false ? false : await copyText(url);
    const summaryParen = partsSummary ? '（' + partsSummary + '）' : '';
    const headingText = copied
      ? (fallback ? '已复制离线整合链接' : '已复制今日整合链接') + summaryParen
      : '今日整合链接已生成' + summaryParen;

    if (opts?.showUi !== false && typeof document !== 'undefined' && document.body) {
      showShareBanner({
        url,
        title,
        count: items.length,
        copied,
        fallback,
        headingText,
        previewLabel: '预览链接',
        onRename: (nextTitle) => shareDailyBundle({ ...opts, title: nextTitle }),
      });
    }

    return {
      empty: false,
      url,
      code,
      copied,
      title,
      count: items.length,
      vocabCount,
      readingCount,
      partsSummary,
      reused,
      fallback,
    };
  }

  globalThis.wayonVocabShare = {
    shareList,
    shareDailyBundle,
    buildDailyBundlePayload,
    normalizeShareItems,
    buildDefaultTitle,
    speakableWordText,
    buildShareUrl,
    encodeFallbackHash,
    decodeFallbackHash,
    computeContentHash,
    generateShareCode,
  };
})();
