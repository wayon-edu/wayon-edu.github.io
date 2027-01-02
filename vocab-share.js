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
  // Unambiguous lowercase alphanumeric alphabet (31 chars, ~49.5 bits at len=10, ~59.4 bits at len=12)
  const CODE_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';
  const CODE_LEN = 10;
  const PORTAL_CODE_LEN = 12;
  const DEFAULT_PORTAL_TITLE = '每日积累';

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

      const subject = extractNeutralSubject(raw.subject || meta?.subject || '');
      const entry = { word };
      if (subject) entry.subject = subject;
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

  function resolveBaseTargetUrl(baseUrl) {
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
    return target;
  }

  function buildShareUrl(code, baseUrl) {
    const target = resolveBaseTargetUrl(baseUrl);
    const cleanCode = String(code || '').trim();
    if (cleanCode) {
      target.searchParams.set('s', cleanCode);
    }
    return target.toString();
  }

  function buildPortalUrl(code, baseUrl) {
    const target = resolveBaseTargetUrl(baseUrl);
    const cleanCode = String(code || '').trim();
    if (cleanCode) {
      target.searchParams.set('p', cleanCode);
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
          const key = (it.section || '词汇') + '\x00' + it.word.toLowerCase();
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
        if (it.subject) entry.subject = it.subject;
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
        it.subject || '',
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
          subject: typeof r[6] === 'string' ? r[6] : '',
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

  // ---------- Apple Liquid Glass Teacher Floating Share Banner ----------
  let bannerTimer = 0;
  let bannerEl = null;

  const VSHARE_SVG = {
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#107C41" fill-opacity=".14" stroke="none"/><path d="M5.5 12.5l4.2 4.2L19 7"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l2.5-2.5a5 5 0 0 0-7.07-7.07l-1.42 1.41" stroke="#0F6CBD"/><path d="M14 11a5 5 0 0 0-7.54-.54l-2.5 2.5a5 5 0 0 0 7.07 7.07l1.41-1.41"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5" fill="#0F6CBD" fill-opacity=".14"/><path d="M5 15H4.5A2.5 2.5 0 0 1 2 12.5v-8A2.5 2.5 0 0 1 4.5 2h8A2.5 2.5 0 0 1 15 4.5V5"/></svg>',
    preview: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5" fill="#0F6CBD" fill-opacity=".08"/><path d="M14 4h6v6M10 14L20 4" stroke="#0F6CBD"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" fill="#0F6CBD" fill-opacity=".14"/></svg>',
    reset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="#D97706" fill-opacity=".10" stroke="none"/><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#0F6CBD" fill-opacity=".12"/><path d="M12 11v5M12 8h.01" stroke="#0F6CBD"/></svg>',
  };

  function ensureBannerStyle() {
    if (typeof document === 'undefined' || !document.head) return;
    if (document.getElementById('wayon-vocab-share-style')) return;
    const style = document.createElement('style');
    style.id = 'wayon-vocab-share-style';
    style.textContent = `
      @keyframes wayonVshareIn {
        from { opacity: 0; transform: translate(-50%, 10px) scale(0.97); }
        to { opacity: 1; transform: translate(-50%, 0) scale(1); }
      }
      .wayon-vshare-toast {
        position: fixed;
        left: 50%;
        bottom: max(20px, env(safe-area-inset-bottom, 0px) + 12px);
        transform: translateX(-50%);
        z-index: 9999;
        width: min(540px, calc(100vw - 24px));
        padding: 10px 12px 10px 13px;
        border-radius: 24px;
        background: linear-gradient(180deg, var(--apple-glass-bar-top, rgba(255, 255, 255, 0.90)) 0%, var(--apple-glass-bar-bot, rgba(255, 255, 255, 0.80)) 100%);
        backdrop-filter: blur(26px) saturate(190%);
        -webkit-backdrop-filter: blur(26px) saturate(190%);
        color: var(--fg, #18181b);
        border: 1px solid var(--wayon-panel-border, rgba(24, 24, 27, 0.10));
        box-shadow: 0 16px 40px -8px rgba(15, 23, 42, 0.18), 0 2px 10px rgba(15, 23, 42, 0.06), inset 0 1px 0 var(--apple-card-rim, rgba(255, 255, 255, 0.92));
        font-family: var(--sans, -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif);
        font-size: 13px;
        line-height: 1.4;
        box-sizing: border-box;
        animation: wayonVshareIn 0.22s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .wayon-vshare-toast.is-notice {
        width: auto;
        max-width: min(440px, calc(100vw - 24px));
        border-radius: 999px;
        padding: 8px 10px 8px 13px;
      }
      @media (min-width: 900px) {
        body.wayon-workbench .wayon-vshare-toast {
          left: calc(50% + 36px);
        }
      }
      body:has(.fb-vocab-dock:not([hidden])) .wayon-vshare-toast {
        bottom: 86px;
      }
      @media (prefers-reduced-motion: reduce) {
        .wayon-vshare-toast { animation: none; }
      }
      .wayon-vshare-main {
        display: flex;
        align-items: center;
        gap: 11px;
        min-width: 0;
      }
      .wayon-vshare-badge {
        flex: none;
        width: 30px;
        height: 30px;
        border-radius: 999px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: var(--done-bg, rgba(31, 122, 58, 0.12));
        color: var(--done-dark, #1f7a3a);
      }
      .wayon-vshare-badge.is-neutral {
        background: var(--code-bg, rgba(24, 24, 27, 0.07));
        color: var(--fg, #18181b);
      }
      .wayon-vshare-badge svg {
        width: 15px;
        height: 15px;
        display: block;
      }
      .wayon-vshare-copy {
        flex: 1;
        min-width: 0;
      }
      .wayon-vshare-head {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
      }
      .wayon-vshare-title {
        font-size: 13.5px;
        font-weight: 620;
        letter-spacing: -0.01em;
        color: var(--fg, #18181b);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .wayon-vshare-pill {
        flex: none;
        display: inline-flex;
        align-items: center;
        height: 18px;
        padding: 0 7px;
        border-radius: 999px;
        font-size: 10.5px;
        font-weight: 620;
        letter-spacing: 0.01em;
        background: var(--done-bg, rgba(31, 122, 58, 0.12));
        color: var(--done-dark, #1f7a3a);
      }
      .wayon-vshare-pill.is-muted {
        background: var(--code-bg, rgba(24, 24, 27, 0.07));
        color: var(--muted, #6e6e73);
      }
      .wayon-vshare-sub {
        margin-top: 1px;
        font-size: 12px;
        color: var(--muted, #6e6e73);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .wayon-vshare-actions {
        flex: none;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .wayon-vshare-sep {
        width: 1px;
        height: 18px;
        margin: 0 1px;
        background: var(--line-strong, rgba(24, 24, 27, 0.12));
        flex: none;
      }
      .wayon-vshare-icon {
        position: relative;
        flex: none;
        width: 34px;
        height: 34px;
        padding: 0;
        border-radius: 999px;
        border: 1px solid var(--line, rgba(24, 24, 27, 0.10));
        background: var(--apple-surface, rgba(255, 255, 255, 0.72));
        color: var(--fg, #18181b);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        text-decoration: none;
        cursor: pointer;
        transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease, transform 0.14s ease;
      }
      .wayon-vshare-icon svg {
        width: 15px;
        height: 15px;
        display: block;
        pointer-events: none;
      }
      .wayon-vshare-icon:hover {
        background: var(--wayon-btn-hover, rgba(24, 24, 27, 0.08));
        border-color: var(--line-strong, rgba(24, 24, 27, 0.18));
      }
      .wayon-vshare-icon:active {
        transform: scale(0.94);
      }
      .wayon-vshare-icon:focus-visible {
        outline: 2px solid var(--wayon-ink, #18181b);
        outline-offset: 2px;
      }
      .wayon-vshare-icon.pri {
        background: var(--wayon-ink, #18181b);
        color: var(--wayon-ink-fg, #ffffff);
        border-color: transparent;
        box-shadow: 0 2px 8px rgba(15, 23, 42, 0.18);
      }
      .wayon-vshare-icon.pri:hover {
        opacity: 0.9;
        background: var(--wayon-ink, #18181b);
        border-color: transparent;
      }
      .wayon-vshare-icon[data-copied="1"] {
        background: var(--done-bg, #edf7ef);
        color: var(--done-dark, #1f7a3a);
        border-color: var(--done-border, rgba(31, 122, 58, 0.24));
        box-shadow: none;
      }
      .wayon-vshare-icon.wayon-vshare-close {
        width: 30px;
        height: 30px;
        border-color: transparent;
        background: transparent;
        color: var(--muted, #6e6e73);
      }
      .wayon-vshare-icon.wayon-vshare-close:hover {
        background: var(--code-bg, rgba(24, 24, 27, 0.08));
        color: var(--fg, #18181b);
        border-color: transparent;
      }
      .wayon-vshare-icon[data-tip]::after {
        content: attr(data-tip);
        position: absolute;
        left: 50%;
        bottom: calc(100% + 8px);
        transform: translateX(-50%) translateY(3px);
        padding: 4px 9px;
        border-radius: 8px;
        background: rgba(24, 24, 27, 0.92);
        color: #ffffff;
        font-size: 11.5px;
        font-weight: 500;
        line-height: 1.3;
        white-space: nowrap;
        pointer-events: none;
        opacity: 0;
        transition: opacity 0.14s ease, transform 0.14s ease;
        box-shadow: 0 6px 16px rgba(0, 0, 0, 0.18);
        z-index: 2;
      }
      .wayon-vshare-icon[data-tip]:hover::after,
      .wayon-vshare-icon[data-tip]:focus-visible::after {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }
      .wayon-vshare-edit,
      .wayon-vshare-confirm {
        margin-top: 9px;
        padding-top: 9px;
        border-top: 1px solid var(--line, rgba(24, 24, 27, 0.09));
        display: flex;
        gap: 7px;
        align-items: center;
      }
      .wayon-vshare-edit[hidden],
      .wayon-vshare-confirm[hidden] {
        display: none !important;
      }
      .wayon-vshare-input {
        flex: 1;
        min-width: 0;
        height: 34px;
        padding: 0 13px;
        border-radius: 999px;
        border: 1px solid var(--line-strong, rgba(24, 24, 27, 0.16));
        background: var(--code-bg, rgba(24, 24, 27, 0.05));
        color: var(--fg, #18181b);
        font-family: inherit;
        font-size: 13px;
        outline: none;
        transition: border-color 0.15s ease, box-shadow 0.15s ease;
      }
      .wayon-vshare-input:focus {
        border-color: var(--wayon-ink, #18181b);
        box-shadow: 0 0 0 2.5px rgba(24, 24, 27, 0.10);
      }
      .wayon-vshare-pill-btn {
        flex: none;
        height: 34px;
        padding: 0 14px;
        border-radius: 999px;
        border: 1px solid var(--line-strong, rgba(24, 24, 27, 0.14));
        background: var(--apple-surface, rgba(255, 255, 255, 0.72));
        color: var(--fg, #18181b);
        font-family: inherit;
        font-size: 12.5px;
        font-weight: 560;
        cursor: pointer;
        white-space: nowrap;
        transition: background-color 0.15s ease, opacity 0.15s ease;
      }
      .wayon-vshare-pill-btn:hover {
        background: var(--wayon-btn-hover, rgba(24, 24, 27, 0.08));
      }
      .wayon-vshare-pill-btn.pri {
        background: var(--wayon-ink, #18181b);
        color: var(--wayon-ink-fg, #ffffff);
        border-color: transparent;
      }
      .wayon-vshare-pill-btn.pri:hover {
        opacity: 0.9;
        background: var(--wayon-ink, #18181b);
      }
      .wayon-vshare-pill-btn.danger {
        background: #d93025;
        color: #ffffff;
        border-color: transparent;
      }
      .wayon-vshare-pill-btn.danger:hover {
        opacity: 0.92;
      }
      .wayon-vshare-confirm-text {
        flex: 1;
        min-width: 0;
        font-size: 12.5px;
        color: var(--muted, #6e6e73);
      }
      @media (max-width: 599px) {
        .wayon-vshare-toast {
          padding: 10px 11px;
          border-radius: 22px;
        }
        .wayon-vshare-main {
          flex-wrap: wrap;
          row-gap: 8px;
        }
        .wayon-vshare-copy {
          flex: 1 1 180px;
        }
        .wayon-vshare-actions {
          margin-left: auto;
        }
        .wayon-vshare-icon {
          width: 38px;
          height: 38px;
        }
        .wayon-vshare-icon[data-tip]::after {
          display: none;
        }
      }
      :root[data-theme="dark"] .wayon-vshare-toast {
        background: linear-gradient(180deg, rgba(36, 37, 43, 0.90) 0%, rgba(24, 25, 30, 0.84) 100%);
        border-color: rgba(255, 255, 255, 0.14);
        box-shadow: 0 18px 44px -8px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.12);
        color: #f4f4f5;
      }
      :root[data-theme="dark"] .wayon-vshare-icon {
        background: rgba(255, 255, 255, 0.08);
        border-color: rgba(255, 255, 255, 0.12);
        color: #f4f4f5;
      }
      :root[data-theme="dark"] .wayon-vshare-icon.pri,
      :root[data-theme="dark"] .wayon-vshare-pill-btn.pri {
        background: #f4f4f5;
        color: #18181b;
      }
      :root[data-theme="dark"] .wayon-vshare-icon[data-tip]::after {
        background: rgba(244, 244, 245, 0.95);
        color: #18181b;
      }
      @media (prefers-color-scheme: dark) {
        :root:not([data-theme="light"]) .wayon-vshare-toast {
          background: linear-gradient(180deg, rgba(36, 37, 43, 0.90) 0%, rgba(24, 25, 30, 0.84) 100%);
          border-color: rgba(255, 255, 255, 0.14);
          box-shadow: 0 18px 44px -8px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.12);
          color: #f4f4f5;
        }
        :root:not([data-theme="light"]) .wayon-vshare-icon {
          background: rgba(255, 255, 255, 0.08);
          border-color: rgba(255, 255, 255, 0.12);
          color: #f4f4f5;
        }
        :root:not([data-theme="light"]) .wayon-vshare-icon.pri,
        :root:not([data-theme="light"]) .wayon-vshare-pill-btn.pri {
          background: #f4f4f5;
          color: #18181b;
        }
        :root:not([data-theme="light"]) .wayon-vshare-icon[data-tip]::after {
          background: rgba(244, 244, 245, 0.95);
          color: #18181b;
        }
      }

      /* === Microsoft Word for Mac (Fluent 2 Office Ribbon Share Dialog) — Track 4 === */
      .wayon-vshare-toast {
        border-radius: 14px;
        background: #FFFFFF;
        border: 1px solid rgba(15, 35, 65, 0.08);
        box-shadow: 0 3px 10px rgba(15, 35, 65, 0.06), 0 14px 32px -10px rgba(15, 35, 65, 0.16);
        backdrop-filter: none;
        -webkit-backdrop-filter: none;
        color: #111827;
      }
      .wayon-vshare-toast.is-notice {
        border-radius: 12px;
      }
      .wayon-vshare-sep {
        background: #DCE2EC;
      }
      .wayon-vshare-badge {
        background: rgba(16, 124, 65, 0.12);
        color: #107C41;
      }
      .wayon-vshare-pill {
        background: rgba(16, 124, 65, 0.12);
        color: #107C41;
      }
      .wayon-vshare-icon {
        border-radius: 8px;
        border-color: rgba(15, 35, 65, 0.10);
        background: #FFFFFF;
        color: #111827;
      }
      .wayon-vshare-icon:hover {
        background: #EBF3FC;
        border-color: rgba(15, 108, 189, 0.25);
        color: #0F6CBD;
      }
      .wayon-vshare-icon:active {
        transform: scale(0.98);
      }
      .wayon-vshare-icon.pri,
      .wayon-vshare-pill-btn.pri {
        background: #0F6CBD;
        color: #FFFFFF;
        border-color: transparent;
        box-shadow: 0 2px 6px rgba(15, 108, 189, 0.22);
      }
      .wayon-vshare-icon.pri:hover,
      .wayon-vshare-pill-btn.pri:hover {
        background: #115EA3;
        opacity: 1;
      }
      .wayon-vshare-icon.pri svg:not([stroke="none"]) :not([stroke="none"]),
      .wayon-vshare-pill-btn.pri svg:not([stroke="none"]) :not([stroke="none"]) {
        stroke: currentColor;
      }
      .wayon-vshare-icon.pri svg [fill-opacity],
      .wayon-vshare-pill-btn.pri svg [fill-opacity] {
        fill: currentColor;
      }
      .wayon-vshare-icon[data-copied="1"] {
        background: rgba(16, 124, 65, 0.12);
        color: #107C41;
        border-color: rgba(16, 124, 65, 0.26);
      }
      .wayon-vshare-pill-btn {
        border-radius: 8px;
        border-color: rgba(15, 35, 65, 0.14);
      }
      .wayon-vshare-pill-btn:hover {
        background: #EBF3FC;
        color: #0F6CBD;
      }
      .wayon-vshare-pill-btn:active {
        transform: scale(0.98);
      }
      .wayon-vshare-pill-btn.danger {
        background: #D13438;
        color: #FFFFFF;
      }
      .wayon-vshare-input {
        border-radius: 8px;
        background: #F7F9FC;
        border-color: rgba(15, 35, 65, 0.14);
      }
      .wayon-vshare-input:focus {
        border-color: #0F6CBD;
        box-shadow: 0 0 0 2.5px rgba(15, 108, 189, 0.16);
      }
      :root[data-theme="dark"] .wayon-vshare-toast {
        background: #252C37;
        border-color: rgba(255, 255, 255, 0.12);
        box-shadow: 0 18px 44px -8px rgba(0, 0, 0, 0.65), 0 3px 10px rgba(0, 0, 0, 0.36);
        color: #F3F4F6;
      }
      :root[data-theme="dark"] .wayon-vshare-sep {
        background: rgba(255, 255, 255, 0.14);
      }
      :root[data-theme="dark"] .wayon-vshare-badge,
      :root[data-theme="dark"] .wayon-vshare-pill {
        background: rgba(92, 224, 146, 0.16);
        color: #6CE9A6;
      }
      :root[data-theme="dark"] .wayon-vshare-toast svg [stroke="#0F6CBD"] {
        stroke: #62ABF5;
      }
      :root[data-theme="dark"] .wayon-vshare-icon {
        background: #2E3643;
        border-color: rgba(255, 255, 255, 0.12);
        color: #F3F4F6;
      }
      :root[data-theme="dark"] .wayon-vshare-icon:hover {
        background: rgba(98, 171, 245, 0.18);
        border-color: rgba(98, 171, 245, 0.36);
        color: #93C5FD;
      }
      :root[data-theme="dark"] .wayon-vshare-icon.pri,
      :root[data-theme="dark"] .wayon-vshare-pill-btn.pri {
        background: #62ABF5;
        color: #0B1220;
        border-color: transparent;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.36);
      }
      :root[data-theme="dark"] .wayon-vshare-icon.pri:hover,
      :root[data-theme="dark"] .wayon-vshare-pill-btn.pri:hover {
        background: #7CC0FF;
        color: #0B1220;
      }
      :root[data-theme="dark"] .wayon-vshare-icon.pri svg:not([stroke="none"]) :not([stroke="none"]),
      :root[data-theme="dark"] .wayon-vshare-pill-btn.pri svg:not([stroke="none"]) :not([stroke="none"]) {
        stroke: currentColor;
      }
      :root[data-theme="dark"] .wayon-vshare-icon[data-copied="1"] {
        background: rgba(92, 224, 146, 0.18);
        color: #6CE9A6;
        border-color: rgba(92, 224, 146, 0.34);
      }
      :root[data-theme="dark"] .wayon-vshare-pill-btn {
        background: #2E3643;
        border-color: rgba(255, 255, 255, 0.14);
        color: #F3F4F6;
      }
      :root[data-theme="dark"] .wayon-vshare-pill-btn:hover {
        background: rgba(98, 171, 245, 0.18);
        color: #93C5FD;
      }
      :root[data-theme="dark"] .wayon-vshare-pill-btn.danger {
        background: #DC3545;
        color: #FFFFFF;
      }
      :root[data-theme="dark"] .wayon-vshare-input {
        background: #1C222B;
        border-color: rgba(255, 255, 255, 0.16);
        color: #F3F4F6;
      }
      :root[data-theme="dark"] .wayon-vshare-input:focus {
        border-color: #62ABF5;
        box-shadow: 0 0 0 2.5px rgba(98, 171, 245, 0.22);
      }
      :root[data-theme="dark"] .wayon-vshare-confirm-text {
        color: #CBD5E1;
      }
      @media (prefers-color-scheme: dark) {
        :root:not([data-theme="light"]) .wayon-vshare-toast {
          background: #252C37;
          border-color: rgba(255, 255, 255, 0.12);
          box-shadow: 0 18px 44px -8px rgba(0, 0, 0, 0.65), 0 3px 10px rgba(0, 0, 0, 0.36);
          color: #F3F4F6;
        }
        :root:not([data-theme="light"]) .wayon-vshare-sep {
          background: rgba(255, 255, 255, 0.14);
        }
        :root:not([data-theme="light"]) .wayon-vshare-badge,
        :root:not([data-theme="light"]) .wayon-vshare-pill {
          background: rgba(92, 224, 146, 0.16);
          color: #6CE9A6;
        }
        :root:not([data-theme="light"]) .wayon-vshare-toast svg [stroke="#0F6CBD"] {
          stroke: #62ABF5;
        }
        :root:not([data-theme="light"]) .wayon-vshare-icon {
          background: #2E3643;
          border-color: rgba(255, 255, 255, 0.12);
          color: #F3F4F6;
        }
        :root:not([data-theme="light"]) .wayon-vshare-icon:hover {
          background: rgba(98, 171, 245, 0.18);
          border-color: rgba(98, 171, 245, 0.36);
          color: #93C5FD;
        }
        :root:not([data-theme="light"]) .wayon-vshare-icon.pri,
        :root:not([data-theme="light"]) .wayon-vshare-pill-btn.pri {
          background: #62ABF5;
          color: #0B1220;
          border-color: transparent;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.36);
        }
        :root:not([data-theme="light"]) .wayon-vshare-icon.pri:hover,
        :root:not([data-theme="light"]) .wayon-vshare-pill-btn.pri:hover {
          background: #7CC0FF;
          color: #0B1220;
        }
        :root:not([data-theme="light"]) .wayon-vshare-icon.pri svg:not([stroke="none"]) :not([stroke="none"]),
        :root:not([data-theme="light"]) .wayon-vshare-pill-btn.pri svg:not([stroke="none"]) :not([stroke="none"]) {
          stroke: currentColor;
        }
        :root:not([data-theme="light"]) .wayon-vshare-icon[data-copied="1"] {
          background: rgba(92, 224, 146, 0.18);
          color: #6CE9A6;
          border-color: rgba(92, 224, 146, 0.34);
        }
        :root:not([data-theme="light"]) .wayon-vshare-pill-btn {
          background: #2E3643;
          border-color: rgba(255, 255, 255, 0.14);
          color: #F3F4F6;
        }
        :root:not([data-theme="light"]) .wayon-vshare-pill-btn:hover {
          background: rgba(98, 171, 245, 0.18);
          color: #93C5FD;
        }
        :root:not([data-theme="light"]) .wayon-vshare-pill-btn.danger {
          background: #DC3545;
          color: #FFFFFF;
        }
        :root:not([data-theme="light"]) .wayon-vshare-input {
          background: #1C222B;
          border-color: rgba(255, 255, 255, 0.16);
          color: #F3F4F6;
        }
        :root:not([data-theme="light"]) .wayon-vshare-input:focus {
          border-color: #62ABF5;
          box-shadow: 0 0 0 2.5px rgba(98, 171, 245, 0.22);
        }
        :root:not([data-theme="light"]) .wayon-vshare-confirm-text {
          color: #CBD5E1;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .wayon-vshare-toast,
        .wayon-vshare-icon,
        .wayon-vshare-pill-btn,
        .wayon-vshare-input {
          transition: none !important;
          animation: none !important;
        }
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
    wrap.className = 'wayon-vshare-toast is-notice';
    wrap.setAttribute('role', 'status');
    wrap.setAttribute('aria-live', 'polite');

    const main = document.createElement('div');
    main.className = 'wayon-vshare-main';

    const badge = document.createElement('span');
    badge.className = 'wayon-vshare-badge is-neutral';
    badge.innerHTML = VSHARE_SVG.info;

    const copyCol = document.createElement('div');
    copyCol.className = 'wayon-vshare-copy';
    const heading = document.createElement('div');
    heading.className = 'wayon-vshare-title';
    heading.textContent = message;
    copyCol.append(heading);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'wayon-vshare-icon wayon-vshare-close wayon-icon-btn';
    closeBtn.innerHTML = VSHARE_SVG.close;
    closeBtn.setAttribute('aria-label', '关闭提示');
    closeBtn.dataset.tip = '关闭';
    closeBtn.onclick = dismissShareBanner;

    main.append(badge, copyCol, closeBtn);
    wrap.append(main);
    document.body.append(wrap);
    bannerEl = wrap;

    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => {
      if (bannerEl === wrap) dismissShareBanner();
    }, 3200);
  }

  function showShareBanner({
    url,
    title,
    count,
    copied,
    fallback,
    portal = false,
    badgeText = '',
    headingText = '',
    subtitleText = '',
    previewLabel = '',
    onRename,
    onResetLink,
  }) {
    if (typeof document === 'undefined' || !document.body) return;
    ensureBannerStyle();
    dismissShareBanner();

    const wrap = document.createElement('div');
    wrap.className = 'wayon-vshare-toast';
    wrap.setAttribute('role', 'status');
    wrap.setAttribute('aria-live', 'polite');

    const main = document.createElement('div');
    main.className = 'wayon-vshare-main';

    const badge = document.createElement('span');
    badge.className = copied ? 'wayon-vshare-badge' : 'wayon-vshare-badge is-neutral';
    badge.innerHTML = copied ? VSHARE_SVG.check : VSHARE_SVG.link;

    const textWrap = document.createElement('div');
    textWrap.className = 'wayon-vshare-copy';

    const headRow = document.createElement('div');
    headRow.className = 'wayon-vshare-head';
    const heading = document.createElement('div');
    heading.className = 'wayon-vshare-title';
    heading.textContent = headingText || (copied
      ? (fallback ? '已复制离线发音链接' : '已复制发音链接') + ' · ' + count + ' 项'
      : '发音链接已生成 · ' + count + ' 项');
    headRow.append(heading);

    const pillLabel = badgeText || (portal ? '常驻' : (fallback ? '离线' : ''));
    if (pillLabel) {
      const pill = document.createElement('span');
      pill.className = portal ? 'wayon-vshare-pill' : 'wayon-vshare-pill is-muted';
      pill.textContent = pillLabel;
      headRow.append(pill);
    }

    const sub = document.createElement('div');
    sub.className = 'wayon-vshare-sub';
    const resolvedSub = subtitleText || title || '';
    sub.textContent = resolvedSub;
    if (resolvedSub) sub.title = resolvedSub;
    textWrap.append(headRow, sub);

    const actions = document.createElement('div');
    actions.className = 'wayon-vshare-actions';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'wayon-vshare-icon pri wayon-icon-btn';
    copyBtn.innerHTML = VSHARE_SVG.copy;
    const copyTip = copied ? '再次复制链接' : '复制链接';
    copyBtn.setAttribute('aria-label', copyTip);
    copyBtn.dataset.tip = copyTip;

    const previewLink = document.createElement('a');
    previewLink.className = 'wayon-vshare-icon wayon-icon-btn';
    previewLink.href = url;
    previewLink.target = '_blank';
    previewLink.rel = 'noopener noreferrer';
    previewLink.innerHTML = VSHARE_SVG.preview;
    const resolvedPreviewTip = previewLabel || (portal ? '预览学生主页' : '预览词单');
    previewLink.setAttribute('aria-label', resolvedPreviewTip);
    previewLink.dataset.tip = resolvedPreviewTip;

    const renameBtn = document.createElement('button');
    renameBtn.type = 'button';
    renameBtn.className = 'wayon-vshare-icon wayon-icon-btn';
    renameBtn.innerHTML = VSHARE_SVG.edit;
    renameBtn.setAttribute('aria-label', portal ? '修改页面标题' : '修改词单标题');
    renameBtn.dataset.tip = portal ? '改标题（不改链接）' : '修改标题';

    const editRow = document.createElement('form');
    editRow.className = 'wayon-vshare-edit';
    editRow.hidden = true;
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'wayon-vshare-input';
    input.maxLength = MAX_TITLE_LEN;
    input.value = title || '';
    input.placeholder = '输入不含学生姓名的中性标题';
    input.setAttribute('aria-label', '页面标题');
    const saveBtn = document.createElement('button');
    saveBtn.type = 'submit';
    saveBtn.className = 'wayon-vshare-pill-btn pri';
    saveBtn.textContent = portal ? '保存标题' : '更新链接';
    editRow.append(input, saveBtn);

    let confirmRow = null;
    let resetBtn = null;
    if (typeof onResetLink === 'function') {
      resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'wayon-vshare-icon wayon-icon-btn';
      resetBtn.innerHTML = VSHARE_SVG.reset;
      resetBtn.setAttribute('aria-label', '重置常驻链接');
      resetBtn.dataset.tip = '重置链接';

      confirmRow = document.createElement('div');
      confirmRow.className = 'wayon-vshare-confirm';
      confirmRow.hidden = true;
      const cText = document.createElement('span');
      cText.className = 'wayon-vshare-confirm-text';
      cText.textContent = '重置后，学生此前收藏的旧链接将立即失效';
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'wayon-vshare-pill-btn';
      cancelBtn.textContent = '取消';
      const confirmBtn = document.createElement('button');
      confirmBtn.type = 'button';
      confirmBtn.className = 'wayon-vshare-pill-btn danger';
      confirmBtn.textContent = '确认重置';
      confirmRow.append(cText, cancelBtn, confirmBtn);

      resetBtn.onclick = () => {
        clearTimeout(bannerTimer);
        editRow.hidden = true;
        confirmRow.hidden = !confirmRow.hidden;
      };
      cancelBtn.onclick = () => {
        confirmRow.hidden = true;
        scheduleAutoHide(5000);
      };
      confirmBtn.onclick = async () => {
        confirmBtn.disabled = true;
        confirmBtn.textContent = '重置中…';
        try {
          await onResetLink();
        } finally {
          confirmBtn.disabled = false;
          confirmBtn.textContent = '确认重置';
        }
      };
    }

    const sep = document.createElement('span');
    sep.className = 'wayon-vshare-sep';
    sep.setAttribute('aria-hidden', 'true');

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'wayon-vshare-icon wayon-vshare-close wayon-icon-btn';
    closeBtn.innerHTML = VSHARE_SVG.close;
    closeBtn.setAttribute('aria-label', '关闭提示');
    closeBtn.dataset.tip = '关闭';
    closeBtn.onclick = dismissShareBanner;

    const isSubPanelOpen = () => !editRow.hidden || Boolean(confirmRow && !confirmRow.hidden);

    const scheduleAutoHide = (ms) => {
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => {
        if (bannerEl === wrap && !isSubPanelOpen()) dismissShareBanner();
      }, ms);
    };

    copyBtn.onclick = async () => {
      const ok = await copyText(url);
      copyBtn.innerHTML = ok ? VSHARE_SVG.check : VSHARE_SVG.copy;
      if (ok) {
        copyBtn.dataset.copied = '1';
        copyBtn.dataset.tip = '已复制';
      } else {
        delete copyBtn.dataset.copied;
        copyBtn.dataset.tip = '复制失败，请重试';
      }
      clearTimeout(copyBtn._restoreTimer);
      copyBtn._restoreTimer = setTimeout(() => {
        if (!copyBtn.isConnected) return;
        copyBtn.innerHTML = VSHARE_SVG.copy;
        delete copyBtn.dataset.copied;
        copyBtn.dataset.tip = copyTip;
      }, 1600);
      scheduleAutoHide(4800);
    };

    renameBtn.onclick = () => {
      clearTimeout(bannerTimer);
      if (confirmRow) confirmRow.hidden = true;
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
      saveBtn.textContent = portal ? '保存中…' : '生成中…';
      try {
        await onRename?.(nextTitle);
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = portal ? '保存标题' : '更新链接';
      }
    };

    actions.append(copyBtn, previewLink, renameBtn);
    if (resetBtn) actions.append(resetBtn);
    actions.append(sep, closeBtn);

    main.append(badge, textWrap, actions);
    wrap.append(main, editRow);
    if (confirmRow) wrap.append(confirmRow);
    document.body.append(wrap);
    bannerEl = wrap;

    wrap.addEventListener('pointerenter', () => clearTimeout(bannerTimer));
    wrap.addEventListener('pointerleave', () => {
      if (!isSubPanelOpen()) scheduleAutoHide(4200);
    });
    scheduleAutoHide(copied ? 7000 : 12000);
  }

  async function persistStudentPortal(sb, { student, title }) {
    const cleanStudent = String(student || '').trim().slice(0, 80);
    if (!cleanStudent) throw new Error('缺少学生标识');
    const cleanTitle = sanitizeTitle(title) || DEFAULT_PORTAL_TITLE;

    const found = await sb
      .from('wayon_student_portals')
      .select('code, title')
      .eq('student', cleanStudent)
      .maybeSingle();
    if (!found.error && found.data?.code) {
      return {
        code: found.data.code,
        title: sanitizeTitle(found.data.title) || DEFAULT_PORTAL_TITLE,
        reused: true,
      };
    }

    let lastError = found.error || null;
    for (let attempt = 0; attempt < 4; attempt++) {
      const candidate = generateShareCode(PORTAL_CODE_LEN);
      const res = await sb
        .from('wayon_student_portals')
        .insert({ student: cleanStudent, code: candidate, title: cleanTitle })
        .select('code, title')
        .single();
      if (!res.error && res.data?.code) {
        return {
          code: res.data.code,
          title: sanitizeTitle(res.data.title) || cleanTitle,
          reused: false,
        };
      }
      lastError = res.error;
      if (isDuplicateError(res.error)) {
        const raced = await sb
          .from('wayon_student_portals')
          .select('code, title')
          .eq('student', cleanStudent)
          .maybeSingle();
        if (!raced.error && raced.data?.code) {
          return {
            code: raced.data.code,
            title: sanitizeTitle(raced.data.title) || DEFAULT_PORTAL_TITLE,
            reused: true,
          };
        }
        continue;
      }
      break;
    }
    throw lastError || new Error('创建学生常驻链接失败');
  }

  async function updateStudentPortalTitle(sb, { student, title }) {
    const cleanStudent = String(student || '').trim().slice(0, 80);
    const cleanTitle = sanitizeTitle(title) || DEFAULT_PORTAL_TITLE;
    if (!cleanStudent) throw new Error('缺少学生标识');
    const res = await sb
      .from('wayon_student_portals')
      .update({ title: cleanTitle })
      .eq('student', cleanStudent)
      .select('code, title')
      .single();
    if (res.error || !res.data?.code) {
      throw res.error || new Error('更新常驻页面标题失败');
    }
    return {
      code: res.data.code,
      title: sanitizeTitle(res.data.title) || cleanTitle,
    };
  }

  async function resetStudentPortalCode(sb, { student }) {
    const cleanStudent = String(student || '').trim().slice(0, 80);
    if (!cleanStudent) throw new Error('缺少学生标识');
    let lastError = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      const candidate = generateShareCode(PORTAL_CODE_LEN);
      const res = await sb
        .from('wayon_student_portals')
        .update({ code: candidate })
        .eq('student', cleanStudent)
        .select('code, title')
        .single();
      if (!res.error && res.data?.code) {
        return {
          code: res.data.code,
          title: sanitizeTitle(res.data.title) || DEFAULT_PORTAL_TITLE,
        };
      }
      lastError = res.error;
      if (isDuplicateError(res.error)) continue;
      break;
    }
    throw lastError || new Error('重置常驻链接失败');
  }

  /**
   * Creates or reuses ONE permanent fixed zero-PII webpage URL per student.
   * Students bookmark this single link once; refreshing it any day dynamically fetches
   * all words (课前/课后/补充/错词) and 晨读 passages added by the teacher.
   */
  async function shareStudentPortal(opts = {}) {
    const cleanStudent = String(opts?.student || '').trim().slice(0, 80);
    if (!cleanStudent) throw new Error('缺少学生标识');
    const sb = opts?.client || globalThis.wayonSupabaseClient?.client || null;
    if (!sb || typeof sb.from !== 'function') {
      throw new Error('常驻链接需要登录云端后使用');
    }

    const saved = await persistStudentPortal(sb, {
      student: cleanStudent,
      title: opts?.title,
    });
    const url = buildPortalUrl(saved.code, opts?.baseUrl);
    const payload = buildDailyBundlePayload({
      vocabGroups: opts?.vocabGroups,
      readingPassages: opts?.readingPassages,
      day: opts?.day,
    });
    const copied = opts?.copy === false ? false : await copyText(url);
    const subText = payload.empty
      ? '今日暂未添加内容 · 添加后学生刷新即见'
      : '今日 ' + payload.partsSummary + ' · 收藏后刷新自动更新';

    if (opts?.showUi !== false && typeof document !== 'undefined' && document.body) {
      const renderPortalBanner = ({ curUrl, curTitle, curCopied, curHeading }) => {
        showShareBanner({
          url: curUrl,
          title: curTitle,
          count: payload.items.length,
          copied: curCopied,
          portal: true,
          badgeText: '常驻',
          headingText: curHeading || (curCopied ? '已复制常驻链接' : '常驻链接已生成'),
          subtitleText: subText,
          previewLabel: '预览学生主页',
          onRename: async (nextTitle) => {
            const updated = await updateStudentPortalTitle(sb, { student: cleanStudent, title: nextTitle });
            const sameUrl = buildPortalUrl(updated.code, opts?.baseUrl);
            const recopied = opts?.copy === false ? false : await copyText(sameUrl);
            renderPortalBanner({
              curUrl: sameUrl,
              curTitle: updated.title,
              curCopied: recopied,
              curHeading: '已更新标题（链接不变）',
            });
          },
          onResetLink: async () => {
            const rotated = await resetStudentPortalCode(sb, { student: cleanStudent });
            const nextUrl = buildPortalUrl(rotated.code, opts?.baseUrl);
            const recopied = opts?.copy === false ? false : await copyText(nextUrl);
            renderPortalBanner({
              curUrl: nextUrl,
              curTitle: rotated.title,
              curCopied: recopied,
              curHeading: recopied ? '已重置并复制新链接' : '已重置常驻链接',
            });
          },
        });
      };
      renderPortalBanner({ curUrl: url, curTitle: saved.title, curCopied: copied, curHeading: '' });
    }

    return {
      portal: true,
      empty: false,
      url,
      code: saved.code,
      copied,
      title: saved.title,
      reused: saved.reused,
      count: payload.items.length,
      vocabCount: payload.vocabCount,
      readingCount: payload.readingCount,
      partsSummary: payload.partsSummary,
    };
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
    shareStudentPortal,
    updateStudentPortalTitle,
    resetStudentPortalCode,
    buildDailyBundlePayload,
    normalizeShareItems,
    buildDefaultTitle,
    speakableWordText,
    buildShareUrl,
    buildPortalUrl,
    encodeFallbackHash,
    decodeFallbackHash,
    computeContentHash,
    generateShareCode,
  };
})();
