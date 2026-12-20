// Pure logic core for Wayon IELTS Academic Reading (browser + Node unit-testable, zero DOM).

export const HIGHLIGHT_COLORS = [
  { id: 'yellow', label: '柠黄', isVocab: false },
  { id: 'sky', label: '天蓝', isVocab: false },
  { id: 'mint', label: '薄荷', isVocab: false },
  { id: 'pink', label: '樱粉', isVocab: false },
  { id: 'lavender', label: '浅紫', isVocab: false },
  { id: 'peach', label: '杏橙', isVocab: false },
  { id: 'gray', label: '生词灰', isVocab: true },
];

export const GROUP_COLOR_IDS = HIGHLIGHT_COLORS.filter((c) => !c.isVocab).map((c) => c.id);

export const QUESTION_DEFAULT_COLOR = 'red-underline';

export function normalizeHighlightColor(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (s === QUESTION_DEFAULT_COLOR) return QUESTION_DEFAULT_COLOR;
  return HIGHLIGHT_COLORS.some((c) => c.id === s) ? s : 'yellow';
}

/**
 * Assign highlight colors to each question group of a passage strictly in ascending question-number order.
 * Returns { byGroupId: Map<string, string>, byQuestionNum: Map<number, string>, orderedGroups: Array }
 */
export function assignPassageGroupColors(passage) {
  const groups = Array.isArray(passage?.groups) ? passage.groups : [];
  const withOrder = groups.map((g, idx) => {
    const qNums = (g.questions || []).map((q) => Number(q.num)).filter(Number.isFinite);
    const firstQ = qNums.length
      ? Math.min(...qNums)
      : (Array.isArray(g.range) && Number.isFinite(Number(g.range[0])) ? Number(g.range[0]) : idx + 1);
    return { group: g, firstQ, idx };
  });
  withOrder.sort((a, b) => (a.firstQ - b.firstQ) || (a.idx - b.idx));

  const byGroupId = new Map();
  const byQuestionNum = new Map();
  const orderedGroups = [];

  withOrder.forEach((entry, orderIdx) => {
    const colorId = GROUP_COLOR_IDS[orderIdx % GROUP_COLOR_IDS.length];
    const gid = String(entry.group.id || `g-${orderIdx}`);
    byGroupId.set(gid, colorId);
    for (const q of entry.group.questions || []) {
      const qn = Number(q.num);
      if (Number.isFinite(qn)) byQuestionNum.set(qn, colorId);
    }
    orderedGroups.push({
      id: gid,
      color: colorId,
      title: String(entry.group.title || ''),
      type: String(entry.group.type || ''),
      range: entry.group.range || [],
    });
  });

  return { byGroupId, byQuestionNum, orderedGroups };
}

export const ERROR_TAGS = [
  { code: 'V', label: '[V] 生词与同义替换', short: '生词/替换' },
  { code: 'L', label: '[L] 定位词失效/盲区', short: '定位盲区' },
  { code: 'S', label: '[S] 长难句/从句混淆', short: '长难句' },
  { code: 'T', label: '[T] 题型策略失误', short: '题型策略' },
];

export const QUESTION_TYPE_LABELS = {
  tfng: '判断题 TFNG',
  ynng: '判断题 YNNG',
  mcq_single: '单选题',
  mcq_multi: '多选题',
  matching_info: '段落信息匹配',
  matching_headings: 'Heading 匹配',
  matching_features: '特征/人名配对',
  matching_endings: '句首配句尾',
  fill_sentence: '句子填空',
  fill_summary: '摘要填空',
  fill_summary_bank: '选词库填空',
  fill_table: '表格填空',
  fill_diagram: '流程图填空',
  short_answer: '简答题',
};

export function formatQuestionTypeLabel(type) {
  return QUESTION_TYPE_LABELS[String(type || '')] || String(type || '阅读题');
}

export function clampSplitRatio(ratio) {
  const n = Number(ratio);
  if (!Number.isFinite(n)) return 50;
  return Math.round(Math.min(74, Math.max(26, n)) * 10) / 10;
}

export function normalizeAnswerText(raw, type = '') {
  let s = String(raw ?? '')
    .replace(/[\u2018\u2019\u2032]/g, "'")
    .replace(/[\u2010\u2011\u2012\u2013\u2014]/g, '-')
    .trim()
    .replace(/\.+$/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
  if (!s) return '';

  if (type === 'tfng') {
    if (s === 't' || s === 'true') return 'true';
    if (s === 'f' || s === 'false') return 'false';
    if (s === 'ng' || s === 'not given' || s === 'notgiven') return 'not given';
  }
  if (type === 'ynng') {
    if (s === 'y' || s === 'yes') return 'yes';
    if (s === 'n' || s === 'no') return 'no';
    if (s === 'ng' || s === 'not given' || s === 'notgiven') return 'not given';
  }
  if (
    type === 'mcq_single' ||
    type === 'mcq_multi' ||
    type === 'matching_info' ||
    type === 'matching_headings' ||
    type === 'matching_features' ||
    type === 'matching_endings' ||
    type === 'fill_summary_bank'
  ) {
    return s.replace(/^([a-z]|[ivx]+)\.?$/, '$1');
  }
  return s;
}

function numericSpaceLoose(s) {
  return s.replace(/(\d),(?=\d{3}\b)/g, '$1').replace(/(\d)\s+([a-z%€$£])/g, '$1$2');
}

/**
 * Expand official Cambridge IELTS answer patterns such as:
 * - "(food) consumption" -> ["consumption", "food consumption"]
 * - "flavour / flavor" -> ["flavour", "flavor"]
 * - "1,000 kg" -> ["1,000 kg", "1000 kg", "1000kg"]
 */
export function expandAnswerVariants(rawAnswers, type = '') {
  const list = Array.isArray(rawAnswers) ? rawAnswers : [rawAnswers];
  const out = new Set();

  const expandOptionalParens = (text) => {
    const match = text.match(/\(([^()]+)\)/);
    if (!match) return [text];
    const without = (text.slice(0, match.index) + text.slice(match.index + match[0].length)).replace(/\s+/g, ' ').trim();
    const withInner = (text.slice(0, match.index) + match[1] + text.slice(match.index + match[0].length)).replace(/\s+/g, ' ').trim();
    return [...expandOptionalParens(without), ...expandOptionalParens(withInner)];
  };

  for (const item of list) {
    const raw = String(item ?? '').trim();
    if (!raw) continue;
    const slashParts = raw.includes(' / ') ? raw.split(' / ') : [raw];
    for (const part of slashParts) {
      for (const expanded of expandOptionalParens(part)) {
        const norm = normalizeAnswerText(expanded, type);
        if (!norm) continue;
        out.add(norm);
        const loose = numericSpaceLoose(norm);
        if (loose) out.add(loose);
      }
    }
  }
  return out;
}

export function extractQuestionIndex(test) {
  const map = new Map();
  const ordered = [];
  const passages = Array.isArray(test?.passages) ? test.passages : [];
  for (const p of passages) {
    const pnum = Number(p.passage_num) || 1;
    for (const g of p.groups || []) {
      const qNumsInGroup = (g.questions || []).map((q) => Number(q.num)).filter(Number.isFinite);
      for (const q of g.questions || []) {
        const num = Number(q.num);
        if (!Number.isFinite(num)) continue;
        const entry = {
          num,
          passage_num: pnum,
          passage_title: String(p.title || ''),
          group_id: String(g.id || `p${pnum}-g`),
          group_type: String(g.type || ''),
          group_title: String(g.title || ''),
          group_instruction: String(g.instruction || ''),
          word_limit: String(g.word_limit || ''),
          stem: String(q.stem || ''),
          options: Array.isArray(q.options) ? q.options : null,
          group_options: Array.isArray(g.options) ? g.options : null,
          options_title: String(g.options_title || ''),
          shared_stem: String(g.shared_stem || ''),
          multi_answers: Array.isArray(g.multi_answers) ? g.multi_answers : null,
          group_qnums: qNumsInGroup,
          answers: Array.isArray(q.answers) ? q.answers : [],
          display_answer: String(q.display_answer || (Array.isArray(q.answers) ? q.answers[0] : '') || ''),
        };
        map.set(num, entry);
        ordered.push(entry);
      }
    }
  }
  ordered.sort((a, b) => a.num - b.num);
  return { map, ordered };
}

export function scoreToAcademicBand(score, total = 40) {
  if (!total || total <= 0) return 0;
  const scaled = total === 40 ? Number(score) : Math.round((Number(score) / total) * 40);
  if (scaled >= 39) return 9.0;
  if (scaled >= 37) return 8.5;
  if (scaled >= 35) return 8.0;
  if (scaled >= 33) return 7.5;
  if (scaled >= 30) return 7.0;
  if (scaled >= 27) return 6.5;
  if (scaled >= 23) return 6.0;
  if (scaled >= 19) return 5.5;
  if (scaled >= 15) return 5.0;
  if (scaled >= 13) return 4.5;
  if (scaled >= 10) return 4.0;
  if (scaled >= 8) return 3.5;
  if (scaled >= 6) return 3.0;
  if (scaled >= 4) return 2.5;
  if (scaled >= 2) return 2.0;
  return scaled >= 1 ? 1.0 : 0.0;
}

export function gradeTest(test, userAnswers = {}, scope = 'full', wrongFilterNums = null) {
  const { ordered } = extractQuestionIndex(test);
  const filterSet = Array.isArray(wrongFilterNums) && wrongFilterNums.length
    ? new Set(wrongFilterNums.map(Number))
    : null;

  const targetQuestions = ordered.filter((q) => {
    if (scope === 'P1') return q.passage_num === 1;
    if (scope === 'P2') return q.passage_num === 2;
    if (scope === 'P3') return q.passage_num === 3;
    if (scope === 'wrong_only' && filterSet) return filterSet.has(q.num);
    return true;
  });

  const byQuestion = {};
  const wrongNums = [];
  let score = 0;

  // Track mcq_multi and unordered fill ("in either order") pools so duplicate entries cannot claim credit twice
  const multiConsumed = new Map();
  const unorderedFillPools = new Map();
  for (const q of ordered) {
    if (q.group_type === 'mcq_multi' || /^(?:tfng|ynng|mcq_|matching_)/.test(q.group_type)) continue;
    const canon = [...expandAnswerVariants(q.answers, q.group_type)].sort();
    if (canon.length < 2) continue;
    const poolKey = `${q.group_id}::${canon.join('||')}`;
    const list = unorderedFillPools.get(poolKey) || [];
    list.push(q);
    unorderedFillPools.set(poolKey, list);
  }
  const qToFillBuckets = new Map();
  for (const [poolKey, poolQs] of unorderedFillPools.entries()) {
    if (poolQs.length < 2) continue;
    // Cluster each answer variant into disjoint synonym buckets (e.g. "(outright) fraud" -> {'outright fraud', 'fraud'})
    const buckets = [];
    for (const rawAns of (poolQs[0].answers || [])) {
      const vars = expandAnswerVariants([rawAns], poolQs[0].group_type);
      if (!vars.size) continue;
      let merged = buckets.find((b) => {
        for (const v of vars) {
          if (b.has(v)) return true;
          for (const existing of b) {
            if (existing.length >= 4 && v.length >= 4 && (existing.includes(v) || v.includes(existing))) return true;
          }
        }
        return false;
      });
      if (merged) {
        for (const v of vars) merged.add(v);
      } else {
        buckets.push(new Set(vars));
      }
    }
    if (buckets.length >= 2) {
      for (const pq of poolQs) qToFillBuckets.set(pq.num, { poolKey, buckets });
    }
  }
  const fillPoolConsumed = new Map();

  for (const q of targetQuestions) {
    const rawUser = String(userAnswers?.[String(q.num)] ?? userAnswers?.[q.num] ?? '').trim();
    const normUser = normalizeAnswerText(rawUser, q.group_type);
    const looseUser = numericSpaceLoose(normUser);
    let correct = false;

    if (q.group_type === 'mcq_multi') {
      const expectedSet = expandAnswerVariants(q.multi_answers || q.answers, 'mcq_multi');
      const used = multiConsumed.get(q.group_id) || new Set();
      if (normUser && expectedSet.has(normUser) && !used.has(normUser)) {
        correct = true;
        used.add(normUser);
      }
      multiConsumed.set(q.group_id, used);
    } else if (qToFillBuckets.has(q.num)) {
      const { poolKey, buckets } = qToFillBuckets.get(q.num);
      const used = fillPoolConsumed.get(poolKey) || new Set();
      let hitBucket = -1;
      for (let bi = 0; bi < buckets.length; bi++) {
        if (used.has(bi)) continue;
        if (normUser && (buckets[bi].has(normUser) || buckets[bi].has(looseUser))) {
          hitBucket = bi;
          break;
        }
      }
      if (hitBucket !== -1) {
        correct = true;
        used.add(hitBucket);
        fillPoolConsumed.set(poolKey, used);
      }
    } else {
      const accepted = expandAnswerVariants(q.answers, q.group_type);
      if (normUser && (accepted.has(normUser) || accepted.has(looseUser))) {
        correct = true;
      }
    }

    if (correct) score += 1;
    else wrongNums.push(q.num);

    byQuestion[String(q.num)] = {
      num: q.num,
      passage_num: q.passage_num,
      group_type: q.group_type,
      user_answer: rawUser,
      official_answer: q.display_answer,
      correct,
    };
  }

  const total = targetQuestions.length;
  const band = scoreToAcademicBand(score, total);
  return { score, total, band, byQuestion, wrongNums };
}

const isLatinWordChar = (ch) => /[A-Za-z0-9]/.test(ch || '');
const isInnerWordJoiner = (ch) => ch === "'" || ch === '\u2019' || ch === '-';

/**
 * Trim edge whitespace and expand selection boundaries outward if they cut through
 * the middle of an English word, contraction (shouldn't), hyphenated compound (soil-free),
 * or comma-formatted number (14,000). Chinese / non-Latin text is left exact.
 */
export function expandRangeToWordBoundaries(text, rawStart, rawEnd) {
  const src = String(text ?? '');
  const len = src.length;
  let start = Math.max(0, Math.min(len, Number(rawStart) || 0));
  let end = Math.max(start, Math.min(len, Number(rawEnd) || 0));

  while (start < end && /\s/.test(src[start])) start += 1;
  while (end > start && /\s/.test(src[end - 1])) end -= 1;
  if (end <= start) return { start, end };

  const isJoinerBetween = (idx) => {
    if (idx <= 0 || idx >= len - 1) return false;
    const ch = src[idx];
    if (isInnerWordJoiner(ch)) return isLatinWordChar(src[idx - 1]) && isLatinWordChar(src[idx + 1]);
    if (ch === ',') return /\d/.test(src[idx - 1]) && /\d/.test(src[idx + 1]);
    return false;
  };

  const startsMidWord = start > 0 && (
    (isLatinWordChar(src[start - 1]) && isLatinWordChar(src[start])) ||
    (isJoinerBetween(start - 1) && isLatinWordChar(src[start])) ||
    (isLatinWordChar(src[start - 1]) && isJoinerBetween(start))
  );
  if (startsMidWord) {
    while (start > 0) {
      if (isLatinWordChar(src[start - 1]) || isJoinerBetween(start - 1)) start -= 1;
      else break;
    }
  }

  const endsMidWord = end < len && (
    (isLatinWordChar(src[end - 1]) && isLatinWordChar(src[end])) ||
    (isLatinWordChar(src[end - 1]) && isJoinerBetween(end)) ||
    (isJoinerBetween(end - 1) && isLatinWordChar(src[end]))
  );
  if (endsMidWord) {
    while (end < len) {
      if (isLatinWordChar(src[end]) || isJoinerBetween(end)) end += 1;
      else break;
    }
  }

  return { start, end };
}

function highlightContainerKey(h) {
  if (h?.target === 'question') return `q:${Number(h.passage_num) || 0}:${String(h.scope_key || '')}`;
  return `p:${Number(h?.passage_num) || 0}:${Number(h?.para_idx) ?? -1}`;
}

/**
 * Insert a new highlight into an attempt's highlight list, merging overlapping/adjacent
 * ranges that share the exact same container, color, and linked question number.
 */
export function coalesceHighlightRanges(existingList = [], incoming, fullContainerText = '') {
  const list = Array.isArray(existingList) ? existingList : [];
  if (!incoming || !(Number(incoming.end) > Number(incoming.start))) {
    return { highlights: [...list], activeId: null };
  }
  const incColor = normalizeHighlightColor(incoming.color);
  const incKey = highlightContainerKey(incoming);
  const incQ = incoming.q ?? null;

  let mergedStart = Number(incoming.start);
  let mergedEnd = Number(incoming.end);
  const kept = [];

  for (const h of list) {
    const sameBucket = highlightContainerKey(h) === incKey
      && normalizeHighlightColor(h.color) === incColor
      && (h.q ?? null) === incQ;
    const hStart = Number(h.start) || 0;
    const hEnd = Number(h.end) || 0;
    if (sameBucket && hStart <= mergedEnd && hEnd >= mergedStart) {
      mergedStart = Math.min(mergedStart, hStart);
      mergedEnd = Math.max(mergedEnd, hEnd);
    } else {
      kept.push(h);
    }
  }

  const mergedText = fullContainerText
    ? String(fullContainerText).slice(mergedStart, mergedEnd).slice(0, 600)
    : String(incoming.text || '').slice(0, 600);

  const mergedEntry = {
    ...incoming,
    color: incColor,
    start: mergedStart,
    end: mergedEnd,
    text: mergedText,
  };
  kept.push(mergedEntry);
  return { highlights: kept, activeId: mergedEntry.id || null };
}

function segmentVisualSignature(marks) {
  if (!marks || !marks.length) return '';
  const chromatic = [...marks].reverse().find((m) => m.color && m.color !== 'gray');
  const hasGray = marks.some((m) => m.color === 'gray');
  const primary = chromatic ? normalizeHighlightColor(chromatic.color) : 'gray';
  const qMark = marks.find((m) => m.q);
  return `${primary}|${hasGray ? 'g' : ''}|${qMark ? qMark.q : ''}`;
}

/**
 * Split a text string into non-overlapping segments for highlights, coalescing adjacent
 * segments with identical visual presentation so overlapping same-color marks never split words.
 */
export function applyParagraphHighlights(text, highlights = []) {
  const src = String(text ?? '');
  if (!src || !Array.isArray(highlights) || !highlights.length) {
    return [{ start: 0, end: src.length, text: src, marks: [] }];
  }
  const clean = highlights
    .map((h) => ({
      ...h,
      start: Math.max(0, Math.min(src.length, Number(h.start) || 0)),
      end: Math.max(0, Math.min(src.length, Number(h.end) || 0)),
    }))
    .filter((h) => h.end > h.start);

  if (!clean.length) return [{ start: 0, end: src.length, text: src, marks: [] }];

  const pts = new Set([0, src.length]);
  for (const h of clean) {
    pts.add(h.start);
    pts.add(h.end);
  }
  const sorted = [...pts].sort((a, b) => a - b);
  const segs = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (b <= a) continue;
    const marks = clean.filter((h) => h.start <= a && h.end >= b);
    const sig = segmentVisualSignature(marks);
    const prev = segs[segs.length - 1];
    if (prev && prev._sig === sig) {
      prev.end = b;
      prev.text = src.slice(prev.start, b);
      const seenIds = new Set(prev.marks.map((m) => m.id));
      for (const m of marks) {
        if (!seenIds.has(m.id)) {
          prev.marks.push(m);
          seenIds.add(m.id);
        }
      }
    } else {
      segs.push({ start: a, end: b, text: src.slice(a, b), marks: [...marks], _sig: sig });
    }
  }
  return segs.map(({ _sig, ...rest }) => rest);
}

export function formatDuration(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function buildReviewPromptCommand(testCode, notes = []) {
  const sorted = [...(notes || [])].sort((a, b) => (Number(a.question_num) || 0) - (Number(b.question_num) || 0));
  const pending = sorted.filter((n) => n.status !== 'reviewed');
  const target = pending.length ? pending : sorted;
  const nums = target.map((n) => `Q${n.question_num}`).join('、');
  if (!nums) return `帮我批改网页里的 ${testCode} 阅读错题分析`;
  return `帮我批改网页里的 ${testCode} 阅读错题分析（共 ${target.length} 题：${nums}），批改后写回网页并同步生词与复盘记录`;
}

/**
 * Generate Obsidian Markdown card matching ielts-error-analysis SOP Phase 2 / Phase 3 format.
 */
export function buildObsidianErrorCardMarkdown(test, notes = [], { today = '' } = {}) {
  const code = String(test?.test_code || '').trim() || 'IELTS';
  const dateStr = today || new Date().toISOString().slice(0, 10);
  const { map: qMap } = extractQuestionIndex(test || { passages: [] });
  const sorted = [...(notes || [])].sort((a, b) => (Number(a.question_num) || 0) - (Number(b.question_num) || 0));
  const allReviewed = sorted.length > 0 && sorted.every((n) => n.status === 'reviewed');

  const lines = [
    '---',
    'type: 阅读错题精析',
    `test: ${code}`,
    `date: ${dateStr}`,
    'wrong_questions:',
    ...sorted.map((n) => `  - "P${n.passage_num} Q${n.question_num}"`),
    `status: ${allReviewed ? '🟢已完成复盘' : '⬜待复盘'}`,
    '---',
    '',
    `# 📖 「${code}」阅读错题深度自测与精析卡`,
    '',
  ];

  sorted.forEach((note, idx) => {
    const qInfo = qMap.get(Number(note.question_num));
    const qType = formatQuestionTypeLabel(note.question_type || qInfo?.group_type);
    const stem = String(note.question_stem || qInfo?.stem || '').trim();
    const userAns = String(note.user_answer || '').trim() || '（未填）';
    const officialAns = String(note.official_answer || qInfo?.display_answer || '').trim();
    const evidence = String(note.evidence_sentence || '').trim() || '（待补充完整原文答案句）';
    const qTrans = String(note.question_translation || '').trim() || '（请在此填写）';
    const eTrans = String(note.evidence_translation || '').trim() || '（请在此填写）';
    const tags = Array.isArray(note.error_tags) && note.error_tags.length
      ? note.error_tags.map((t) => `\`[${t}]\``).join(' ')
      : '';
    const vocabList = Array.isArray(note.vocab_marks) ? note.vocab_marks.filter(Boolean) : [];
    const rev = note.ai_review && typeof note.ai_review === 'object' ? note.ai_review : null;

    lines.push('---', '');
    lines.push(`## 🚨 错题 ${idx + 1}：Q${note.question_num} ${qType} (Passage ${note.passage_num})`);
    lines.push('');
    lines.push('> [!question] 英文题干还原');
    lines.push(`> > **Q${note.question_num}**: ${stem}`);
    if (qInfo?.options?.length) {
      for (const o of qInfo.options) lines.push(`> > - **${o.key}**. ${o.text}`);
    } else if (qInfo?.group_options?.length && ['matching_features', 'matching_headings', 'matching_endings', 'fill_summary_bank'].includes(qInfo.group_type)) {
      const optSummary = qInfo.group_options.map((o) => `${o.key}: ${o.text}`).join(' ｜ ');
      lines.push(`> > - 选项：${optSummary}`);
    }
    lines.push(`> - **你的作答**：\`${userAns}\` ❌ ｜ **官方正解**：\`${officialAns}\` 🟢`);
    if (tags) lines.push(`> - **错因标签**：${tags}`);
    lines.push('');
    lines.push(`> [!quote] 🔍 原文答案句准星（Passage ${note.passage_num} · 完整无删节上下文原句）`);
    lines.push(`> > *"${evidence}"*`);
    lines.push('');
    lines.push(rev && (rev.question_optimal_translation || rev.evidence_optimal_translation)
      ? '> [!pencil] ✍️ 学员实战翻译与导师精批'
      : '> [!pencil] ✍️ 学员实战解析（请在此作答）');
    lines.push(`> - **【题目翻译】：** ${qTrans}`);
    if (rev?.question_optimal_translation || rev?.question_critique) {
      lines.push('> > [!danger]- 🔴 题目翻译 · 导师精批与最优翻译（点击展开）');
      if (rev.question_optimal_translation) lines.push(`> > - 🎯 **【导师最优翻译】：** ${rev.question_optimal_translation}`);
      if (rev.question_critique) lines.push(`> > - 🔴 **【红笔纠偏】：** ${rev.question_critique}`);
    }
    lines.push(`> - **【答案句翻译】：** ${eTrans}`);
    if (rev?.evidence_optimal_translation || rev?.evidence_critique) {
      lines.push('> > [!danger]- 🔴 答案句翻译 · 导师精批与最优翻译（点击展开）');
      if (rev.evidence_optimal_translation) lines.push(`> > - 🎯 **【导师最优翻译】：** ${rev.evidence_optimal_translation}`);
      if (rev.evidence_critique) lines.push(`> > - 🔴 **【红笔纠偏】：** ${rev.evidence_critique}`);
    }
    if (note.self_note) {
      lines.push(`> - **【个人备注】：** ${note.self_note}`);
    }
    if (vocabList.length) {
      lines.push(`> - **【标灰生词】：** ${vocabList.map((v) => `\`${typeof v === 'string' ? v : v.word}\``).join('、')}`);
    }
    if (rev?.paraphrase_alignment) {
      lines.push('', '> [!quote] 🔁 同义替换与考点对齐', `> ${String(rev.paraphrase_alignment).replace(/\n/g, '\n> ')}`);
    }
    if (rev?.derivation) {
      lines.push('', '> [!tip] 🎓 考点剖析与结果推导过程', `> ${String(rev.derivation).replace(/\n/g, '\n> ')}`);
    }
    if (rev?.teaching_tip) {
      lines.push('', '> [!summary] 👨‍🏫 教学资产归档（未来授课切片）', `> - **备课点穴语**：*“${rev.teaching_tip}”*`);
    }
    lines.push('');
  });

  return lines.join('\n');
}

/**
 * Validate and normalize a single IELTS Reading JSON file into a Supabase
 * `wayon_ielts_tests` upsert payload (used by browser multi-file batch import).
 */
export function prepareTestImportPayload(raw, ownerId) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'JSON 根节点必须是对象' };
  }
  const code = String(raw.test_code || '').trim().toUpperCase();
  const book = Number(raw.book);
  const testNum = Number(raw.test_num);
  if (!/^C\d+T\d+$/.test(code)) {
    return { ok: false, error: `test_code 无效（${code || '空'}）` };
  }
  if (!Number.isInteger(book) || book < 1 || !Number.isInteger(testNum) || testNum < 1) {
    return { ok: false, error: `${code} 缺少有效 book / test_num` };
  }
  const passages = Array.isArray(raw.passages) ? raw.passages : [];
  if (!passages.length) {
    return { ok: false, error: `${code} passages 为空` };
  }
  let qCount = 0;
  for (const p of passages) {
    if (!Array.isArray(p?.paragraphs) || !p.paragraphs.length) {
      return { ok: false, error: `${code} P${p?.passage_num || '?'} 缺少正文段落` };
    }
    for (const g of p.groups || []) {
      qCount += Array.isArray(g?.questions) ? g.questions.length : 0;
    }
  }
  if (qCount <= 0) {
    return { ok: false, error: `${code} 未检测到题目` };
  }
  const title = passages
    .map((p) => String(p?.title || '').trim())
    .filter(Boolean)
    .join(' / ')
    .slice(0, 180) || code;
  const sourceNote = String(raw.source_note || '').trim().slice(0, 200);
  return {
    ok: true,
    payload: {
      owner_id: String(ownerId || '').trim(),
      test_code: code,
      book,
      test_num: testNum,
      title,
      passages,
      question_count: qCount,
      source_note: sourceNote,
    },
  };
}

/**
 * Normalize an exported PDF or Word filename ("c21t2.pdf" -> "C21T2.pdf", "c21t2.docx" -> "C21T2.docx").
 */
export function normalizeExportStorageName(fileName) {
  const base = String(fileName || '').trim().split(/[\\/]/).pop() || '';
  const m = base.match(/^(C\d+T\d+)\.(pdf|docx)$/i);
  return m ? `${m[1].toUpperCase()}.${m[2].toLowerCase()}` : null;
}

export function normalizePdfStorageName(fileName) {
  const norm = normalizeExportStorageName(fileName);
  return norm && norm.endsWith('.pdf') ? norm : null;
}

function escapeHtmlBasic(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Fallback clean printable HTML (for future tests whose pre-rendered PDF is not yet in Storage).
 */
export function buildPrintableTestHtml(test) {
  const code = escapeHtmlBasic(test?.test_code || 'IELTS');
  const passages = Array.isArray(test?.passages) ? test.passages : [];
  const body = passages.map((p, idx) => {
    const paras = (p.paragraphs || []).map((para) => {
      const lbl = para.label ? `<b>${escapeHtmlBasic(para.label)}</b> ` : '';
      return `<p class="para">${lbl}${escapeHtmlBasic(para.text)}</p>`;
    }).join('');
    const groups = (p.groups || []).map((g) => {
      const inst = g.instruction ? `<p class="inst">${escapeHtmlBasic(g.instruction).replace(/\n/g, '<br>')}</p>` : '';
      const opts = Array.isArray(g.options) && g.options.length
        ? `<ul class="opts">${g.options.map((o) => `<li><b>${escapeHtmlBasic(o.key)}</b> ${escapeHtmlBasic(o.text)}</li>`).join('')}</ul>`
        : '';
      let qHtml = '';
      if (g.type === 'fill_table' && g.table) {
        const ths = (g.table.headers || []).map((h) => `<th>${escapeHtmlBasic(h)}</th>`).join('');
        const trs = (g.table.rows || []).map((row) =>
          `<tr>${row.map((c) => `<td>${escapeHtmlBasic(c).replace(/\{\{(\d+)\}\}/g, ' <b>($1)</b> ________ ')}</td>`).join('')}</tr>`
        ).join('');
        qHtml = `<table>${ths ? `<thead><tr>${ths}</tr></thead>` : ''}<tbody>${trs}</tbody></table>`;
      } else if (g.type === 'fill_summary' || g.type === 'fill_summary_bank') {
        qHtml = `<div class="sum">${escapeHtmlBasic(g.content || '').replace(/\{\{(\d+)\}\}/g, ' <b>($1)</b> ________ ').replace(/\n/g, '<br>')}</div>`;
      } else {
        qHtml = (g.questions || []).map((q) => {
          const stem = escapeHtmlBasic(q.stem || '').replace(/\{\{(\d+)\}\}/g, ' ________ ');
          const qOpts = Array.isArray(q.options) && q.options.length
            ? `<ul class="opts">${q.options.map((o) => `<li><b>${escapeHtmlBasic(o.key)}.</b> ${escapeHtmlBasic(o.text)}</li>`).join('')}</ul>`
            : '';
          return `<div class="q"><b>${q.num}.</b> ${stem}${qOpts}</div>`;
        }).join('');
      }
      return `<section class="grp"><h3>${escapeHtmlBasic(g.title || '')}</h3>${inst}${opts}${qHtml}</section>`;
    }).join('');
    return `<article class="${idx > 0 ? 'brk' : ''}"><div class="kicker">${code} · READING PASSAGE ${p.passage_num}</div><h1>${escapeHtmlBasic(p.title || '')}</h1>${p.subtitle ? `<p class="sub">${escapeHtmlBasic(p.subtitle)}</p>` : ''}${paras}${groups}</article>`;
  }).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${code}</title><style>@page{margin:16mm}body{font:11pt/1.55 Georgia,serif;color:#111}h1{font-size:16pt;margin:4px 0 8px}h3{font:700 11pt/1.3 -apple-system,sans-serif;margin:14px 0 4px}.kicker{font:700 9pt/1 -apple-system,sans-serif;color:#2855a3;letter-spacing:.05em}.sub,.inst{font-style:italic;color:#444;margin:4px 0 10px}.para{margin:0 0 9px;text-align:justify}.q{margin:6px 0;font-family:-apple-system,sans-serif;font-size:10.5pt}.opts{margin:4px 0 8px 18px;padding:0;font-family:-apple-system,sans-serif;font-size:10pt}.sum{padding:8px 10px;border:1px solid #ccc;font-family:-apple-system,sans-serif;font-size:10.5pt}table{width:100%;border-collapse:collapse;font:10pt/1.4 -apple-system,sans-serif;margin:6px 0}th,td{border:1px solid #bbb;padding:5px 7px;vertical-align:top}.brk{page-break-before:always}</style></head><body>${body}</body></html>`;
}
