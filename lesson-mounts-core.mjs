// Pure ESM core helpers for Wayon Fixed Lesson Codes, Lesson Mounts & Build-a-Sentence Grading.
// Zero DOM dependencies — directly imported by Node tests and mirrored 1:1 in lesson-mounts-ui.js.

export const MOUNT_TYPES = Object.freeze(['sentence_build', 'vocab_batch', 'recitation', 'note']);
export const MOUNT_STATUSES = Object.freeze(['pending', 'passed', 'needs_review']);
export const ATTEMPT_SOURCES = Object.freeze(['teacher_live', 'student_link']);

const LEGACY_LESSON_NO_RE = /(?:L|Lesson|反馈|第)\s*(\d{1,3})(?!\d)|(?:听说|听力|阅读|写作|口语|读写|托福阅读|能力提升)[^\d]{0,6}?(\d{1,3})\s*$/gi;
const BLANK_MARKER_RE = /^(?:_{2,}|__BLANK__|\[\[blank\]\]|\[\[\d+\]\]|\{\{blank\}\}|\{blank\}|\{\d+\})$/i;
const INLINE_BLANK_SPLIT_RE = /(\[\[[^\]]*\]\]|\{\{blank\}\}|\{blank\}|\{\d+\}|_{2,})/gi;

/**
 * Normalize an ISO date or YYYY-MM-DD value to YYYY-MM-DD, or '' if empty/invalid.
 */
export function normalizeDateIso(value) {
  const s = String(value ?? '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return '';
  return `${m[1]}-${m[2]}-${m[3]}`;
}

/**
 * Convert YYYY-MM-DD (or ISO string) to YYMMDD; returns '000000' when absent/invalid.
 */
export function formatDateYYMMDD(value) {
  const iso = normalizeDateIso(value);
  if (!iso) return '000000';
  return iso.slice(2, 4) + iso.slice(5, 7) + iso.slice(8, 10);
}

/**
 * Parse a positive integer fixed lesson number (>= 1), or null.
 */
export function normalizeFixedNo(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 1) return null;
  return n;
}

/**
 * Format a positive integer sequence with at least 2 digits (e.g. 5 -> '05', 12 -> '12', 105 -> '105').
 */
export function formatSeq2(fixedNo) {
  const n = normalizeFixedNo(fixedNo);
  if (n === null) return '00';
  return String(n).padStart(2, '0');
}

/**
 * Format canonical fixed traceable lesson code: {learner}-{YYMMDD}-{subject}-{seq2}.
 * Example: Leo-261230-写作-05 (or Leo-000000-写作-05 when lesson_date is absent).
 */
export function formatLessonCode({ learner, lesson_date, subject, fixed_no } = {}) {
  const cleanLearner = String(learner ?? '')
    .trim()
    .replace(/\s*[\/\\]+\s*/g, '、')
    .replace(/\s+/g, '-') || '未知';
  const yymmdd = formatDateYYMMDD(lesson_date);
  const cleanSubject = (String(subject ?? '').trim() || '其他')
    .replace(/\s*[\/\\]+\s*/g, '-')
    .replace(/\s+/g, '-')
    .slice(0, 40) || '其他';
  const seq = formatSeq2(fixed_no);
  return `${cleanLearner}-${yymmdd}-${cleanSubject}-${seq}`;
}

/**
 * Build zero-PII public display ref (NEVER includes student/learner name).
 * Example: '261230 · 写作 #05' (or '261230 · 写作' when fixed_no is missing).
 */
export function buildDisplayRef({ lesson_date, subject, fixed_no } = {}) {
  const yymmdd = formatDateYYMMDD(lesson_date);
  const cleanSubject = String(subject ?? '').trim() || '其他';
  const n = normalizeFixedNo(fixed_no);
  return n !== null ? `${yymmdd} · ${cleanSubject} #${String(n).padStart(2, '0')}` : `${yymmdd} · ${cleanSubject}`;
}

/**
 * Legacy fallback parser extracting L# from a teacher's title (never used for sorting).
 */
export function extractLegacyLessonNo(title) {
  let n = null;
  for (const m of String(title ?? '').matchAll(LEGACY_LESSON_NO_RE)) {
    n = Number(m[1] || m[2]);
  }
  return n && n >= 1 && n <= 150 ? n : null;
}

const LESSON_RANGE_CODE_RE = /-(\d{1,3})-(\d{1,3})$/;
const LESSON_RANGE_TITLE_RE = /\bL\s*(\d{1,3})\s*[-–—~～]\s*(\d{1,3})(?!\d)/i;

function extractLessonRangeLabel(lessonCode, title) {
  for (const [raw, re] of [[lessonCode, LESSON_RANGE_CODE_RE], [title, LESSON_RANGE_TITLE_RE]]) {
    const m = re.exec(String(raw ?? '').trim());
    if (!m) continue;
    const start = Number(m[1]), end = Number(m[2]);
    if (Number.isInteger(start) && Number.isInteger(end) && start >= 1 && end > start && end <= 150) {
      return `${start}-${end}`;
    }
  }
  return '';
}

/**
 * Build display badge metadata for a lesson row, strictly preferring fixed_no over title L#.
 */
export function displayLessonBadge(lesson) {
  const src = lesson && typeof lesson === 'object' ? lesson : {};
  const fixedNo = normalizeFixedNo(src.fixed_no);
  const hasFixed = fixedNo !== null;
  const legacyNo = hasFixed ? null : extractLegacyLessonNo(src.title);
  const rawCode = String(src.lesson_code ?? '').trim();
  const code = rawCode || (hasFixed ? formatLessonCode(src) : '');
  const rangeLabel = extractLessonRangeLabel(rawCode, src.title);
  const short = hasFixed
    ? `#${rangeLabel || fixedNo}`
    : (rangeLabel ? `L${rangeLabel}` : (legacyNo !== null ? `L${legacyNo}` : '—'));
  const saasTag = String(src.saas_course_tag ?? '').trim();
  return { short, fixedNo, code, saasTag, hasFixed };
}

function cmpStrDesc(a, b) {
  const sa = String(a ?? '').trim();
  const sb = String(b ?? '').trim();
  if (sa === sb) return 0;
  if (!sa) return 1;
  if (!sb) return -1;
  return sb > sa ? 1 : -1;
}

/**
 * Deterministic newest-first comparator by fixed lesson code metadata.
 * Order:
 *   1. lesson_date DESC (non-empty before null/empty)
 *   2. fixed_no DESC (present before absent)
 *   3. lesson_code DESC
 *   4. created_at DESC
 *   5. id DESC
 * NEVER relies on teacher feedback title L#.
 */
export function compareLessonsByFixedCode(a, b) {
  const la = a && typeof a === 'object' ? a : {};
  const lb = b && typeof b === 'object' ? b : {};

  const da = normalizeDateIso(la.lesson_date);
  const db = normalizeDateIso(lb.lesson_date);
  if (da !== db) {
    if (!da) return 1;
    if (!db) return -1;
    return db > da ? 1 : -1;
  }

  const fa = normalizeFixedNo(la.fixed_no);
  const fb = normalizeFixedNo(lb.fixed_no);
  if (fa !== fb) {
    if (fa === null) return 1;
    if (fb === null) return -1;
    return fb - fa;
  }

  const codeCmp = cmpStrDesc(la.lesson_code, lb.lesson_code);
  if (codeCmp !== 0) return codeCmp;

  const createdCmp = cmpStrDesc(la.created_at, lb.created_at);
  if (createdCmp !== 0) return createdCmp;

  return cmpStrDesc(la.id, lb.id);
}

/**
 * FNV-1a 32-bit hash returning an unsigned 32-bit integer.
 */
function hashSeed(seed) {
  const s = String(seed ?? 'wayon');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Mulberry32 deterministic PRNG in [0, 1).
 */
function mulberry32(state) {
  let a = state >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function arraysEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Deterministic Fisher-Yates scramble. Never mutates input.
 * Guarantees scrambled order differs from original when tokens.length >= 2 and tokens are not all identical.
 */
export function shuffleTokensDeterministic(tokens, seed = 'wayon') {
  if (!Array.isArray(tokens)) return [];
  const src = tokens.map((t) => String(t ?? ''));
  const out = src.slice();
  if (out.length < 2) return out;

  const hasDistinct = out.some((t) => t !== out[0]);
  const initialHash = hashSeed(seed);
  const rand = mulberry32(initialHash);

  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }

  if (hasDistinct && arraysEqual(out, src)) {
    const startShift = (initialHash % (out.length - 1)) + 1;
    for (let step = 0; step < out.length - 1; step++) {
      const shift = ((startShift - 1 + step) % (out.length - 1)) + 1;
      const rotated = src.slice(shift).concat(src.slice(0, shift));
      if (!arraysEqual(rotated, src)) return rotated;
    }
  }
  return out;
}

function isBlankSlotValue(v) {
  if (v === null || v === undefined) return true;
  const s = String(v).trim();
  return s === '' || BLANK_MARKER_RE.test(s);
}

function tryParseJsonArrayString(raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.trim();
  if (!s.startsWith('[') || !s.endsWith(']')) return null;
  try {
    const parsed = JSON.parse(s);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function stripTrailingPunctSlot(template, blanks, punctuation) {
  const punct = String(punctuation ?? '').trim();
  if (!punct || !template.length) return;
  const blankSet = new Set(blanks);
  const lastIdx = template.length - 1;
  if (blankSet.has(lastIdx)) return;
  const lastStr = String(template[lastIdx] ?? '').trim();
  if (lastStr === punct) {
    template.pop();
  } else if (lastStr.endsWith(punct)) {
    const trimmed = lastStr.slice(0, -punct.length).trim();
    if (!trimmed) template.pop();
    else template[lastIdx] = trimmed;
  }
}

function effectiveTrailingPunctuation(texts, punctuation) {
  const punct = String(punctuation ?? '').trim();
  if (!punct) return '';
  for (let i = (Array.isArray(texts) ? texts.length : 0) - 1; i >= 0; i--) {
    const t = String(texts[i] ?? '').trim();
    if (!t) continue;
    if (t.endsWith(punct) || /[.?!。？！]$/.test(t)) return '';
    return punct;
  }
  return punct;
}

/**
 * Normalize any supported template/blanks encoding into { template: string[], blanks: number[] }.
 * Accepts:
 *   - string template: "___ was not ___ ___" (supports ___, {{blank}}, {blank}, {0}, [[...]])
 *   - JSON-encoded array string: '["___","was not","___"]' (from SQL ->>'template')
 *   - array template: [null | '' | '___', 'was not', ...]
 *   - blanks as: integer index array, string/object metadata array (from lesson_mount.py), integer count, or omitted
 */
export function parseTemplateSlots(rawTemplate, rawBlanks, punctuation = '') {
  const jsonArr = tryParseJsonArrayString(rawTemplate);
  const srcTemplate = jsonArr !== null ? jsonArr : rawTemplate;

  let template = [];
  let detected = [];

  if (Array.isArray(srcTemplate)) {
    template = srcTemplate.map((s) => (s === null || s === undefined ? '' : String(s)));
    template.forEach((tok, idx) => {
      if (isBlankSlotValue(tok)) detected.push(idx);
    });
  } else if (typeof srcTemplate === 'string') {
    const trimmed = srcTemplate.trim();
    if (!trimmed) return { template: [], blanks: [] };
    const parts = trimmed.split(INLINE_BLANK_SPLIT_RE).map((p) => p.trim()).filter(Boolean);
    for (const part of parts) {
      if (isBlankSlotValue(part) || /^\[\[[^\]]*\]\]$/.test(part)) {
        detected.push(template.length);
        template.push('_____');
      } else {
        template.push(part);
      }
    }
  } else {
    return { template: [], blanks: [] };
  }

  let blanks = detected;
  if (Array.isArray(rawBlanks) && rawBlanks.length > 0) {
    const allNumeric = rawBlanks.every(
      (v) => v !== null && v !== undefined && v !== '' && (typeof v === 'number' || /^\d+$/.test(String(v).trim()))
    );
    if (allNumeric && Array.isArray(srcTemplate)) {
      blanks = rawBlanks.map((v) => Number(v));
    }
  }
  stripTrailingPunctSlot(template, blanks, punctuation);
  return { template, blanks };
}

/**
 * Normalize template + blanks into { template: string[], blanks: number[] }.
 * Accepts either array template + index/string blanks, or string template matching lesson_mount.py.
 */
export function normalizeSentenceStructure(item) {
  if (!item || typeof item !== 'object') {
    throw new Error('题目数据无效');
  }
  const rawTemplate = item.template;
  const rawBlanks = item.blanks;
  const rawAnswers = item.answer_tokens;

  if (!Array.isArray(rawAnswers) || rawAnswers.length === 0) {
    throw new Error('缺少有效的 answer_tokens 数组');
  }
  const answer_tokens = rawAnswers.map((t) => String(t ?? '').trim());
  if (answer_tokens.some((t) => !t)) {
    throw new Error('answer_tokens 不能包含空词块');
  }

  const punctuation = item.punctuation === undefined || item.punctuation === null
    ? '.'
    : String(item.punctuation);

  const jsonArr = tryParseJsonArrayString(rawTemplate);
  const srcTemplate = jsonArr !== null ? jsonArr : rawTemplate;

  let template = [];
  let blanks = [];

  if (Array.isArray(srcTemplate)) {
    if (srcTemplate.length === 0) {
      throw new Error('template 不能为空');
    }
    template = srcTemplate.map((s) => (s === null || s === undefined ? '' : String(s)));
    const detected = [];
    template.forEach((tok, idx) => {
      if (isBlankSlotValue(tok)) detected.push(idx);
    });

    if (Array.isArray(rawBlanks)) {
      if (rawBlanks.length !== answer_tokens.length) {
        throw new Error(`blanks 长度（${rawBlanks.length}）与 answer_tokens 长度（${answer_tokens.length}）不一致`);
      }
      const allNumeric = rawBlanks.length > 0 && rawBlanks.every(
        (v) => v !== null && v !== undefined && v !== '' && (typeof v === 'number' || /^\d+$/.test(String(v).trim()))
      );
      if (allNumeric) {
        const seen = new Set();
        blanks = rawBlanks.map((idx) => {
          const n = Number(idx);
          if (!Number.isInteger(n) || n < 0 || n >= template.length) {
            throw new Error(`blanks 索引越界：${idx}`);
          }
          if (seen.has(n)) {
            throw new Error(`blanks 索引重复：${idx}`);
          }
          seen.add(n);
          return n;
        });
      } else {
        if (detected.length !== answer_tokens.length) {
          throw new Error(`识别到 ${detected.length} 个空格，但 answer_tokens 有 ${answer_tokens.length} 项`);
        }
        blanks = detected;
      }
    } else if (typeof rawBlanks === 'number') {
      if (rawBlanks !== detected.length || rawBlanks !== answer_tokens.length) {
        throw new Error(`识别到 ${detected.length} 个空格，与 blanks（${rawBlanks}）或 answer_tokens（${answer_tokens.length}）不一致`);
      }
      blanks = detected;
    } else if (rawBlanks === undefined || rawBlanks === null) {
      blanks = detected;
      if (blanks.length !== answer_tokens.length) {
        throw new Error(`识别到 ${blanks.length} 个空格，但 answer_tokens 有 ${answer_tokens.length} 项`);
      }
    } else {
      throw new Error('blanks 必须是索引数组');
    }
    stripTrailingPunctSlot(template, blanks, punctuation);
  } else if (typeof srcTemplate === 'string') {
    const trimmed = srcTemplate.trim();
    if (!trimmed) throw new Error('template 不能为空');
    const parsed = parseTemplateSlots(trimmed, rawBlanks, punctuation);
    template = parsed.template;
    const detected = parsed.blanks;
    if (Array.isArray(rawBlanks)) {
      if (rawBlanks.length !== answer_tokens.length) {
        throw new Error(`blanks 长度（${rawBlanks.length}）与 answer_tokens 长度（${answer_tokens.length}）不一致`);
      }
      blanks = detected;
    } else if (typeof rawBlanks === 'number') {
      if (rawBlanks !== detected.length || rawBlanks !== answer_tokens.length) {
        throw new Error(`template 空格数（${detected.length}）与 blanks（${rawBlanks}）或 answer_tokens（${answer_tokens.length}）不一致`);
      }
      blanks = detected;
    } else {
      blanks = detected;
    }
    if (blanks.length !== answer_tokens.length) {
      throw new Error(`template 空格数（${blanks.length}）与 answer_tokens 长度（${answer_tokens.length}）不一致`);
    }
  } else {
    throw new Error('缺少有效的 template');
  }

  return { template, blanks, answer_tokens, punctuation };
}

/**
 * Assemble a readable sentence from template slots, blank indices, filled tokens, and trailing punctuation.
 */
export function assembleSentence(template, blanks, fillTokens, punctuation = '.') {
  const blankOrder = new Map();
  blanks.forEach((slotIdx, bi) => blankOrder.set(slotIdx, bi));
  const tokens = [];
  for (let i = 0; i < template.length; i++) {
    if (blankOrder.has(i)) {
      const bi = blankOrder.get(i);
      const val = String(fillTokens?.[bi] ?? '').trim();
      tokens.push(val || '_____');
    } else {
      const fixed = String(template[i] ?? '').trim();
      if (fixed) tokens.push(fixed);
    }
  }
  const joined = tokens.join(' ').replace(/\s+([,.;:!?])/g, '$1').trim();
  if (!joined) return '';
  if (!punctuation) return joined;
  if (/[.?!。？！]$/.test(joined)) return joined;
  return joined + punctuation;
}

/**
 * Parse teacher's shorthand markup like `[[The ambiance]] was not [[as inviting]] [[as]] [[I]] [[had]] [[hoped]].`
 * into a validated sentence_build item matching Manager/lesson_mount.py's canonical string template format.
 */
export function parseMarkedSentenceToItem(markedSentence, extra = {}) {
  const raw = String(markedSentence ?? '').trim();
  if (!raw) throw new Error('请输入包含 [[词块]] 标记的目标句子');

  let body = raw;
  let punctuation = '';
  const tailMatch = body.match(/([.?!。？！]+)$/);
  if (tailMatch && !tailMatch[1].includes(']]')) {
    punctuation = tailMatch[1];
    body = body.slice(0, -punctuation.length).trim();
  }

  const slots = [];
  const blankIndices = [];
  const answer_tokens = [];
  const re = /\[\[([^\]]+)\]\]/g;
  let last = 0;
  let m;
  while ((m = re.exec(body)) !== null) {
    const before = body.slice(last, m.index).trim();
    if (before) slots.push(before);
    const ans = m[1].trim();
    if (ans) {
      blankIndices.push(slots.length);
      slots.push('___');
      answer_tokens.push(ans);
    }
    last = re.lastIndex;
  }
  const after = body.slice(last).trim();
  if (after) slots.push(after);

  if (!answer_tokens.length) {
    throw new Error('请至少用 [[...]] 标出一个需要拼装的词块');
  }

  const finalPunct = extra.punctuation !== undefined ? String(extra.punctuation) : (punctuation || '.');
  const templateStr = slots.join(' ');
  const blanksMeta = answer_tokens.map(() => '');
  const full_sentence = String(extra.full_sentence ?? '').trim() || assembleSentence(slots, blankIndices, answer_tokens, finalPunct);
  const distractors = Array.isArray(extra.distractor_tokens)
    ? extra.distractor_tokens.map((d) => String(d ?? '').trim()).filter(Boolean)
    : [];

  return {
    id: String(extra.id ?? '').trim() || 'q1',
    prompt: String(extra.prompt ?? '').trim(),
    template: templateStr,
    blanks: blanksMeta,
    answer_tokens,
    distractor_tokens: distractors,
    punctuation: finalPunct,
    full_sentence,
    grammar_note: String(extra.grammar_note ?? '').trim(),
    zh_hint: String(extra.zh_hint ?? '').trim(),
    source_tag: String(extra.source_tag ?? '').trim() || '完成句子',
  };
}

/**
 * Grade a single sentence_build item against userTokens (mirrors SQL lower(btrim(u)) = lower(btrim(a))).
 */
export function gradeSentenceItem(item, userTokens) {
  const { template, blanks, answer_tokens, punctuation } = normalizeSentenceStructure(item);
  const rawUser = Array.isArray(userTokens) ? userTokens : [];
  const norm = (s) => String(s ?? '').trim().toLowerCase();

  const user_tokens = answer_tokens.map((_, idx) => String(rawUser[idx] ?? '').trim());
  const slot_correct = answer_tokens.map((ans, idx) => norm(rawUser[idx]) === norm(ans));
  const exactLen = rawUser.length === answer_tokens.length;
  const is_correct = exactLen && slot_correct.every(Boolean);

  const full_sentence = String(item.full_sentence ?? '').trim() || assembleSentence(template, blanks, answer_tokens, punctuation);

  return {
    id: String(item.id ?? ''),
    prompt: String(item.prompt ?? ''),
    template,
    blanks,
    punctuation,
    user_tokens,
    answer_tokens,
    slot_correct,
    is_correct,
    full_sentence,
    grammar_note: String(item.grammar_note ?? ''),
    zh_hint: String(item.zh_hint ?? ''),
    source_tag: String(item.source_tag ?? ''),
  };
}

/**
 * Grade an entire mount attempt.
 * `answersMapOrArray` can be:
 *   - Array of `{ id, tokens }`
 *   - Array of `string[]` (positional)
 *   - Plain object map `{ [itemId]: string[] }`
 *   - Map<string, string[]>
 */
export function gradeMountAttempt(items, answersMapOrArray) {
  const list = Array.isArray(items) ? items : [];
  const lookup = (item, idx) => {
    if (answersMapOrArray instanceof Map) {
      return answersMapOrArray.has(item.id) ? answersMapOrArray.get(item.id) : [];
    }
    if (Array.isArray(answersMapOrArray)) {
      const byId = answersMapOrArray.find(
        (entry) => entry && typeof entry === 'object' && !Array.isArray(entry) && String(entry.id ?? '') === String(item.id ?? '')
      );
      if (byId) return Array.isArray(byId.tokens) ? byId.tokens : [];
      const atIdx = answersMapOrArray[idx];
      if (Array.isArray(atIdx)) return atIdx;
      if (atIdx && typeof atIdx === 'object' && Array.isArray(atIdx.tokens)) return atIdx.tokens;
      return [];
    }
    if (answersMapOrArray && typeof answersMapOrArray === 'object') {
      const val = answersMapOrArray[item.id];
      return Array.isArray(val) ? val : [];
    }
    return [];
  };

  const results = list.map((item, idx) => gradeSentenceItem(item, lookup(item, idx)));
  const total_count = results.length;
  const correct_count = results.filter((r) => r.is_correct).length;
  const status = total_count > 0 && correct_count === total_count ? 'passed' : 'needs_review';
  return { total_count, correct_count, status, results };
}

function buildAnnotatedSlots(template, blanks, tokens, slotCorrect, mode) {
  const blankIndexMap = new Map();
  blanks.forEach((slotIdx, bi) => blankIndexMap.set(slotIdx, bi));
  const out = [];
  for (let i = 0; i < template.length; i++) {
    if (blankIndexMap.has(i)) {
      const bi = blankIndexMap.get(i);
      const rawText = String(tokens?.[bi] ?? '').trim();
      if (mode === 'answer') {
        out.push({ text: rawText, kind: 'right' });
      } else if (!rawText) {
        out.push({ text: '（未填）', kind: 'empty' });
      } else {
        out.push({ text: rawText, kind: slotCorrect?.[bi] ? 'right' : 'wrong' });
      }
    } else {
      const fixed = String(template[i] ?? '').trim();
      if (fixed) out.push({ text: fixed, kind: 'fixed' });
    }
  }
  return out;
}

/**
 * Format timestamp nicely for cards/reports in YYYY-MM-DD HH:mm (Beijing UTC+8 when ISO).
 */
export function formatTimestampLabel(value) {
  if (!value) return '';
  const raw = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(raw)) return raw.slice(0, 16);
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw.slice(0, 16);
  const bj = new Date(d.getTime() + 8 * 3600000);
  return bj.toISOString().slice(0, 16).replace('T', ' ');
}

function sourceLabelOf(source) {
  return source === 'student_link' ? '学生自测' : '当面考察';
}

/**
 * Build structured view-model for both the 2x Retina Canvas PNG Battle Card and WeChat text report.
 */
export function buildBattleCardModel(mount, attempt, meta = {}) {
  const m = mount && typeof mount === 'object' ? mount : {};
  const a = attempt && typeof attempt === 'object' ? attempt : {};
  const mt = meta && typeof meta === 'object' ? meta : {};

  const student = String(mt.student || mt.learner || m.learner || a.learner || '未命名学员').trim();
  const subject = String(mt.subject || m.subject || '其他').trim();
  const lessonDate = normalizeDateIso(mt.lessonDate || mt.lesson_date || m.lesson_date || '');
  const fixedNo = normalizeFixedNo(mt.fixedNo ?? mt.fixed_no ?? m.fixed_no ?? null);
  const lessonCode = String(
    mt.lessonCode || mt.lesson_code || m.lesson_code || a.lesson_code
    || formatLessonCode({ learner: student, lesson_date: lessonDate, subject, fixed_no: fixedNo })
  ).trim();
  const displayRef = String(
    mt.displayRef || mt.display_ref || buildDisplayRef({ lesson_date: lessonDate, subject, fixed_no: fixedNo })
  ).trim();
  const title = String(mt.title || m.title || '挂载考察').trim();
  const mountType = String(m.mount_type || mt.mount_type || 'sentence_build').trim();
  const source = a.source === 'student_link' ? 'student_link' : 'teacher_live';
  const sourceLabel = sourceLabelOf(source);
  const testedAt = formatTimestampLabel(a.created_at || mt.testedAt || new Date().toISOString());

  const mountItems = Array.isArray(m.items) ? m.items : [];
  const rawResults = Array.isArray(a.results) ? a.results : [];

  const items = rawResults.map((res, idx) => {
    const fallbackItem = mountItems.find((it) => it && String(it.id ?? '') === String(res?.id ?? '')) || mountItems[idx] || {};
    const rawTpl = res?.template !== undefined && res?.template !== null && res?.template !== ''
      ? res.template
      : fallbackItem.template;
    const rawBlanks = res?.blanks !== undefined && res?.blanks !== null
      ? res.blanks
      : fallbackItem.blanks;
    const punctuation = res?.punctuation !== undefined ? String(res.punctuation) : (fallbackItem.punctuation !== undefined ? String(fallbackItem.punctuation) : '.');
    const parsedTpl = parseTemplateSlots(rawTpl, rawBlanks, punctuation);
    const template = parsedTpl.template;
    const blanks = parsedTpl.blanks;
    const answerTokensRaw = Array.isArray(res?.answer_tokens) ? res.answer_tokens : (Array.isArray(fallbackItem.answer_tokens) ? fallbackItem.answer_tokens : []);
    const userTokensRaw = Array.isArray(res?.user_tokens) ? res.user_tokens : [];
    const slotCorrect = Array.isArray(res?.slot_correct) ? res.slot_correct.map(Boolean) : [];
    const isCorrect = Boolean(res?.is_correct);
    const fullSentence = String(res?.full_sentence || fallbackItem.full_sentence || (template.length && blanks.length ? assembleSentence(template, blanks, answerTokensRaw, punctuation) : '')).trim();
    const userSlots = template.length && blanks.length
      ? buildAnnotatedSlots(template, blanks, userTokensRaw, slotCorrect, 'user')
      : userTokensRaw.map((t, bi) => ({ text: String(t || '（未填）'), kind: !t ? 'empty' : (slotCorrect[bi] ? 'right' : 'wrong') }));
    const answerSlots = template.length && blanks.length
      ? buildAnnotatedSlots(template, blanks, answerTokensRaw, slotCorrect, 'answer')
      : answerTokensRaw.map((t) => ({ text: String(t || ''), kind: 'right' }));

    return {
      index: idx + 1,
      id: String(res?.id || fallbackItem.id || `q${idx + 1}`),
      prompt: String(res?.prompt || fallbackItem.prompt || ''),
      sourceTag: String(res?.source_tag || fallbackItem.source_tag || (mountType === 'sentence_build' ? '完成句子' : '背诵任务')),
      zhHint: String(res?.zh_hint || fallbackItem.zh_hint || ''),
      grammarNote: String(res?.grammar_note || fallbackItem.grammar_note || ''),
      punctuation,
      isCorrect,
      fullSentence,
      userSlots,
      answerSlots,
      userTokens: userTokensRaw.map((t) => String(t ?? '')),
      answerTokens: answerTokensRaw.map((t) => String(t ?? '')),
      slotCorrect,
    };
  });

  const totalCount = Number.isInteger(Number(a.total_count)) && Number(a.total_count) >= 0 ? Number(a.total_count) : items.length;
  const correctCount = Number.isInteger(Number(a.correct_count)) && Number(a.correct_count) >= 0
    ? Number(a.correct_count)
    : items.filter((it) => it.isCorrect).length;
  const wrongCount = Math.max(0, totalCount - correctCount);
  const status = totalCount > 0 && correctCount === totalCount ? 'passed' : 'needs_review';
  const accuracyPct = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const scoreText = totalCount > 0 && correctCount === totalCount ? '全对' : `${correctCount}/${totalCount}`;

  return {
    student,
    subject,
    lessonCode,
    displayRef,
    fixedNo,
    lessonDate,
    testedAt,
    title,
    mountType,
    source,
    sourceLabel,
    totalCount,
    correctCount,
    wrongCount,
    status,
    accuracyPct,
    scoreText,
    items,
  };
}

function slotsToText(slots, punctuation, bracketMarked = false) {
  const parts = (Array.isArray(slots) ? slots : []).map((slot) => {
    const t = String(slot?.text ?? '');
    if (!bracketMarked || slot?.kind === 'fixed') return t;
    return `[${t}]`;
  });
  const s = parts.join(' ').replace(/\s+([,.;:!?])/g, '$1').trim();
  if (!s) return '';
  if (!punctuation || /[.?!。？！]$/.test(s)) return s;
  return s + punctuation;
}

/**
 * Build a clean WeChat-ready text summary with fixed lesson_code traceability and ✅/❌ comparison.
 */
export function buildBattleCardText(mount, attempt, meta = {}) {
  const model = buildBattleCardModel(mount, attempt, meta);
  const scoreLine = model.status === 'passed' && model.totalCount > 0
    ? `全对（${model.correctCount}/${model.totalCount}）`
    : `${model.correctCount}/${model.totalCount}（待巩固 ${model.wrongCount} 题）`;
  const lines = [
    `【维安督学 · 挂载考察战报】`,
    `学员：${model.student} · ${model.subject}`,
    `固定课号：${model.lessonCode}`,
    `任务：${model.title}（${model.totalCount}题）`,
    `来源：${model.sourceLabel}${model.testedAt ? ' · ' + model.testedAt : ''}`,
    `成绩：${scoreLine}`,
  ];

  for (const it of model.items) {
    lines.push('');
    lines.push(`Q${it.index}${it.prompt ? ' · ' + it.prompt : ''}`);
    const userSent = slotsToText(it.userSlots, it.punctuation, !it.isCorrect);
    if (it.isCorrect) {
      lines.push(`✅ 学生作答：${userSent || it.fullSentence}`);
    } else {
      lines.push(`❌ 学生作答：${userSent || '（未作答）'}`);
      const ansSent = it.fullSentence || slotsToText(it.answerSlots, it.punctuation, false);
      if (ansSent) lines.push(`✅ 正确答案：${ansSent}`);
    }
    if (it.grammarNote) {
      lines.push(`💡 解析：${it.grammarNote}`);
    }
  }

  lines.push('');
  lines.push(`溯源课号：${model.lessonCode}`);
  return lines.join('\n');
}
