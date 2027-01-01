// Wayon Lesson Mounts & Build-a-Sentence Interactive Assessment UI (classic browser script).
// Exposes globalThis.wayonLessonMounts synchronously for vocab.js with zero bundler required.
// Pure helper section is mirrored 1:1 with Manager/web/lesson-mounts-core.mjs and verified in test_lesson_mounts.mjs.
(() => {
  if (globalThis.wayonLessonMounts) return;

  const ASSET_VER = '20261231-03';
  const DEFAULT_PUBLIC_BASE = 'https://wayon-edu.github.io';
  const CLOUD_TIMEOUT_MS = 20000;
  const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const REPORT_FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", "Microsoft YaHei", sans-serif';
  const MONO_FONT = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

  // ==================== PURE CORE HELPERS (1:1 parity with lesson-mounts-core.mjs) ====================
  const LEGACY_LESSON_NO_RE = /(?:L|Lesson|反馈|第)\s*(\d{1,3})(?!\d)|(?:听说|听力|阅读|写作|口语|读写|托福阅读|能力提升)[^\d]{0,6}?(\d{1,3})\s*$/gi;
  const BLANK_MARKER_RE = /^(?:_{2,}|__BLANK__|\[\[blank\]\]|\[\[\d+\]\]|\{\{blank\}\}|\{blank\}|\{\d+\})$/i;
  const INLINE_BLANK_SPLIT_RE = /(\[\[[^\]]*\]\]|\{\{blank\}\}|\{blank\}|\{\d+\}|_{2,})/gi;

  function normalizeDateIso(value) {
    const s = String(value ?? '').trim();
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return '';
    return `${m[1]}-${m[2]}-${m[3]}`;
  }

  function formatDateYYMMDD(value) {
    const iso = normalizeDateIso(value);
    if (!iso) return '000000';
    return iso.slice(2, 4) + iso.slice(5, 7) + iso.slice(8, 10);
  }

  function normalizeFixedNo(value) {
    if (value === null || value === undefined || value === '') return null;
    const n = typeof value === 'number' ? value : Number(String(value).trim());
    if (!Number.isFinite(n) || !Number.isInteger(n) || n < 1) return null;
    return n;
  }

  function formatSeq2(fixedNo) {
    const n = normalizeFixedNo(fixedNo);
    if (n === null) return '00';
    return String(n).padStart(2, '0');
  }

  function formatLessonCode({ learner, lesson_date, subject, fixed_no } = {}) {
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

  function buildDisplayRef({ lesson_date, subject, fixed_no } = {}) {
    const yymmdd = formatDateYYMMDD(lesson_date);
    const cleanSubject = String(subject ?? '').trim() || '其他';
    const n = normalizeFixedNo(fixed_no);
    return n !== null ? `${yymmdd} · ${cleanSubject} #${String(n).padStart(2, '0')}` : `${yymmdd} · ${cleanSubject}`;
  }

  function extractLegacyLessonNo(title) {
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

  function displayLessonBadge(lesson) {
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

  function compareLessonsByFixedCode(a, b) {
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

  function hashSeed(seed) {
    const s = String(seed ?? 'wayon');
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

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

  function shuffleTokensDeterministic(tokens, seed = 'wayon') {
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

  function parseTemplateSlots(rawTemplate, rawBlanks, punctuation = '') {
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

  function normalizeSentenceStructure(item) {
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

  function assembleSentence(template, blanks, fillTokens, punctuation = '.') {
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

  function parseMarkedSentenceToItem(markedSentence, extra = {}) {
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

  function gradeSentenceItem(item, userTokens) {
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

  function gradeMountAttempt(items, answersMapOrArray) {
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

  function formatTimestampLabel(value) {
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

  function buildBattleCardModel(mount, attempt, meta = {}) {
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

  function buildBattleCardText(mount, attempt, meta = {}) {
    const model = buildBattleCardModel(mount, attempt, meta);
    const scoreLine = model.status === 'passed' && model.totalCount > 0
      ? `全对（${model.correctCount}/${model.totalCount}）`
      : `${model.correctCount}/${model.totalCount}（待巩固 ${model.wrongCount} 题）`;
    const lines = [
      '【维安督学 · 挂载考察战报】',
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

  // ==================== UI ICONS & CONSTANTS ====================
  /* Fluent 2 Duotone Office SVG Icons */
  const SVG = {
    play: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="#0F6CBD" fill-opacity="0.16" stroke="currentColor" stroke-width="1.65"/><path d="M10.2 8.4c0-.6.66-.96 1.17-.64l5.4 3.4a.78.78 0 0 1 0 1.32l-5.4 3.4a.76.76 0 0 1-1.17-.64V8.4z" fill="#0F6CBD" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="9" height="8" rx="4" fill="#0F6CBD" fill-opacity="0.14" stroke="none"/><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" stroke="#0F6CBD"/></svg>',
    image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" fill="#2B7CD3" fill-opacity="0.12"/><circle cx="9" cy="10" r="1.6" fill="#0F6CBD" stroke="none"/><path d="M20.5 15.5l-4.5-4.5-6.5 6.5" stroke="#0F6CBD"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6h12l-1 14H7L6 6z" fill="#C42B1C" fill-opacity="0.14"/><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M10 11v5M14 11v5" stroke="#C42B1C"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4" fill="#107C41" fill-opacity="0.14" stroke="none"/><path d="M12 5.5v13M5.5 12h13" stroke="#107C41"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#107C41" fill-opacity="0.15" stroke="none"/><path d="M5.5 12.5l4.2 4.2L18.5 7.8"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="15.5" width="15" height="4" rx="1.5" fill="#0F6CBD" fill-opacity="0.16" stroke="none"/><path d="M12 4v11m0 0l-4-4m4 4l4-4" stroke="#0F6CBD"/><path d="M5 19h14"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2" fill="#0F6CBD" fill-opacity="0.14"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/></svg>',
    undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5" stroke="#0F6CBD"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="#0F6CBD" fill-opacity="0.1" stroke="none"/><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5" stroke="#0F6CBD"/></svg>',
  };

  const TYPE_LABELS = {
    sentence_build: '完成句子',
    recitation: '背诵任务',
    vocab_batch: '词表挂载',
    note: '课堂备注',
  };

  // ==================== STATE & CONTEXT ====================
  const state = {
    ctx: {
      client: null,
      mode: 'cloud',
      getOwnerId: null,
      flash: null,
      formatDate: null,
      onLessonChanged: null,
      getPublicBaseUrl: null,
    },
    cache: new Map(),      // lessonId -> { loadedAt, mounts: [], attemptsByMount: Map<mountId, []> }
    inflight: new Map(),   // lessonId -> Promise
    previewStore: new Map(), // lessonId -> { mounts: [], attemptsByMount: Map<mountId, []>, links: Map<mountId, obj> }
    sharedLinks: new Map(), // mountId -> { code, display_ref }
  };

  function resolveClient(override) {
    const raw = override !== undefined ? override : state.ctx.client;
    if (typeof raw === 'function') return raw();
    return raw || globalThis.wayonSupabaseClient?.client || null;
  }

  function resolveMode(override) {
    const m = override !== undefined ? override : state.ctx.mode;
    return typeof m === 'function' ? m() : (m || 'cloud');
  }

  function resolvePublicBase() {
    const fn = state.ctx.getPublicBaseUrl;
    const raw = typeof fn === 'function' ? fn() : (typeof fn === 'string' ? fn : DEFAULT_PUBLIC_BASE);
    return String(raw || DEFAULT_PUBLIC_BASE).replace(/\/+$/, '');
  }

  async function resolveOwnerId(client, override) {
    const fn = override !== undefined ? override : state.ctx.getOwnerId;
    if (typeof fn === 'function') {
      const v = await fn();
      if (v) return String(v);
    } else if (typeof fn === 'string' && fn) {
      return fn;
    }
    if (client?.auth?.getSession) {
      try {
        const { data } = await client.auth.getSession();
        return data?.session?.user?.id || '';
      } catch {}
    }
    return '';
  }

  let toastTimer = null;
  function notify(msg, isErr = false) {
    if (typeof state.ctx.flash === 'function') {
      try { state.ctx.flash(msg, isErr); return; } catch {}
    }
    if (typeof document === 'undefined' || !document.body) return;
    document.querySelectorAll('.lm-toast').forEach((n) => n.remove());
    const t = document.createElement('div');
    t.className = `lm-toast${isErr ? ' err' : ''}`;
    t.textContent = String(msg ?? '');
    t.setAttribute('role', 'status');
    document.body.appendChild(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), isErr ? 4000 : 2400);
  }

  function make(tag, cls = '', text = '') {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== '' && text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }

  function makeIconBtn(cls, svg, onClick, tip, { disabled = false } = {}) {
    const b = make('button', `wayon-icon-btn lm-icon-btn ${cls || ''}`.trim());
    b.type = 'button';
    b.innerHTML = svg;
    b.disabled = Boolean(disabled);
    if (tip) {
      b.setAttribute('aria-label', tip);
      b.dataset.tip = tip;
      b.title = tip;
    }
    if (typeof onClick === 'function') {
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick(e, b);
      });
    }
    return b;
  }

  function ensureStyles() {
    if (typeof document === 'undefined' || !document.head) return;
    if (document.getElementById('wayon-lesson-mounts-css')) return;
    const link = document.createElement('link');
    link.id = 'wayon-lesson-mounts-css';
    link.rel = 'stylesheet';
    link.href = `./lesson-mounts.css?v=${ASSET_VER}`;
    document.head.appendChild(link);
  }

  function attachLightDismiss(dialog) {
    dialog.setAttribute('closedby', 'any');
    if (typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype) return;
    const outside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e); });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e)) dialog.close();
      pressedOutside = false;
    });
  }

  function createModal(titleText, subNodes = [], extraClass = '') {
    const dlg = make('dialog', `lm-dialog ${extraClass}`.trim());
    const headingId = `lm-dlg-h-${Math.random().toString(36).slice(2, 9)}`;
    dlg.setAttribute('aria-labelledby', headingId);
    attachLightDismiss(dlg);

    const head = make('div', 'lm-dlg-head');
    const headText = make('div', 'lm-dlg-head-text');
    const h1 = make('h1', '', titleText);
    h1.id = headingId;
    headText.appendChild(h1);
    if (subNodes.length) {
      const sub = make('div', 'lm-dlg-sub');
      subNodes.forEach((n) => sub.appendChild(typeof n === 'string' ? make('span', '', n) : n));
      headText.appendChild(sub);
    }
    const closeBtn = makeIconBtn('', SVG.close, () => dlg.close(), '关闭弹窗');
    head.append(headText, closeBtn);

    const body = make('div', 'lm-dlg-body');
    const foot = make('div', 'lm-dlg-foot');
    dlg.append(head, body, foot);

    dlg.addEventListener('close', () => {
      dlg.returnValue = '';
      setTimeout(() => { try { dlg.remove(); } catch {} }, 40);
    });

    document.body.appendChild(dlg);
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
    return { dlg, head, body, foot, closeBtn };
  }

  function randomCode(len = 12) {
    const arr = new Uint8Array(len);
    if (globalThis.crypto?.getRandomValues) {
      globalThis.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < len; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    let out = '';
    for (let i = 0; i < len; i++) out += CODE_ALPHABET[arr[i] % CODE_ALPHABET.length];
    return out;
  }

  function genId(prefix = 'lm') {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  async function withTimeout(promise, ms = CLOUD_TIMEOUT_MS, label = '云端请求超时') {
    let timer;
    try {
      return await Promise.race([
        promise,
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(label)), ms); }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  }

  async function copyPlainText(text) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return Boolean(ok);
    } catch {
      return false;
    }
  }

  function flashCopiedBtn(btn) {
    if (!btn) return;
    btn.dataset.copied = '1';
    const prev = btn.innerHTML;
    btn.innerHTML = SVG.check;
    setTimeout(() => {
      if (btn.isConnected) {
        btn.innerHTML = prev;
        delete btn.dataset.copied;
      }
    }, 1500);
  }

  // ==================== 2x RETINA CANVAS BATTLE CARD RENDERER ====================
  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function wrapCanvasText(ctx, text, maxWidth) {
    const raw = String(text ?? '');
    if (!raw) return [''];
    if (ctx.measureText(raw).width <= maxWidth) return [raw];
    const lines = [];
    let cur = '';
    for (const ch of raw) {
      if (ch === '\n') {
        lines.push(cur);
        cur = '';
        continue;
      }
      const next = cur + ch;
      if (cur && ctx.measureText(next).width > maxWidth) {
        const lastSpace = cur.lastIndexOf(' ');
        if (lastSpace > 4 && /[A-Za-z0-9]/.test(ch)) {
          lines.push(cur.slice(0, lastSpace));
          cur = cur.slice(lastSpace + 1) + ch;
        } else {
          lines.push(cur);
          cur = ch;
        }
      } else {
        cur = next;
      }
    }
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }

  function layoutTokenFlow(ctx, slots, punctuation, maxWidth, fontSize = 14) {
    const list = Array.isArray(slots) ? slots : [];
    const lines = [];
    let curLine = [];
    let curX = 0;
    const gap = 6;
    const punct = effectiveTrailingPunctuation(list.map((s) => s?.text), punctuation);

    for (let i = 0; i < list.length; i++) {
      const slot = list[i] || { text: '', kind: 'fixed' };
      const isLast = i === list.length - 1;
      const isBlank = slot.kind !== 'fixed';
      const padX = isBlank ? 8 : 0;
      const text = String(slot.text ?? '');
      ctx.font = `${isBlank ? '700' : '500'} ${fontSize}px ${REPORT_FONT}`;
      const textW = ctx.measureText(text).width;
      const pillW = Math.min(maxWidth, textW + padX * 2);
      const punctW = isLast && punct ? ctx.measureText(punct).width + 3 : 0;
      const neededW = pillW + punctW;

      if (curLine.length > 0 && curX + gap + neededW > maxWidth) {
        lines.push(curLine);
        curLine = [];
        curX = 0;
      }
      if (curLine.length > 0) curX += gap;

      curLine.push({
        text,
        kind: slot.kind || 'fixed',
        x: curX,
        pillW,
        textW,
        padX,
        punct: isLast ? punct : '',
        punctW,
      });
      curX += pillW + punctW;
    }
    if (curLine.length > 0) lines.push(curLine);
    return lines;
  }

  function renderMountBattleCardCanvas(model) {
    const m = model && typeof model === 'object' ? model : buildBattleCardModel({}, {});
    const W = 780;
    const DPR = 2;
    const OUTER = 20;
    const CARD_X = OUTER;
    const CARD_Y = OUTER;
    const CARD_W = W - OUTER * 2;
    const PAD_X = 28;
    const INNER_W = CARD_W - PAD_X * 2;

    const measureCanvas = document.createElement('canvas');
    const mctx = measureCanvas.getContext('2d');
    const setFont = (ctx, weight, size, family = REPORT_FONT) => {
      ctx.font = `${weight} ${size}px ${family}`;
    };

    // --- Pass 1: Dynamic height measurement ---
    let y = CARD_Y + 26;

    // Header row
    const headerTopY = y;
    const headLeftW = INNER_W - 168;
    setFont(mctx, '700', 22);
    const titleStr = `${m.student} · ${m.subject}`;
    const stuLines = wrapCanvasText(mctx, titleStr, headLeftW);
    const leftBlockH = 20 + stuLines.length * 29 + 4 + 19;
    const headerH = Math.max(leftBlockH, 74);
    y += headerH + 14;

    // Fixed Lesson Code Pill strip
    const codeStripY = y;
    const codeStripH = 34;
    y += codeStripH + 18;

    // Divider
    const divY = y;
    y += 18;

    // Items measurement
    const itemLayouts = [];
    const FLOW_LABEL_W = 74;
    const FLOW_W = INNER_W - 32 - FLOW_LABEL_W;
    const LINE_H = 30;

    for (const it of m.items || []) {
      const boxY = y;
      let iy = 14; // top pad inside item card
      iy += 24; // Q# + source tag + pass/fail badge

      // Prompt
      let promptLines = [];
      if (it.prompt) {
        setFont(mctx, '600', 14.5);
        promptLines = wrapCanvasText(mctx, it.prompt, INNER_W - 32);
        iy += 4 + promptLines.length * 21 + 6;
      }

      // Chinese hint (subtle)
      let zhLines = [];
      if (it.zhHint) {
        setFont(mctx, '400', 12);
        zhLines = wrapCanvasText(mctx, it.zhHint, INNER_W - 32);
        iy += zhLines.length * 17 + 6;
      }

      // Student Answer inline flow
      const userFlow = layoutTokenFlow(mctx, it.userSlots, it.punctuation, FLOW_W, 13.8);
      const userFlowH = Math.max(1, userFlow.length) * LINE_H;
      const userRowRelY = iy;
      iy += userFlowH + 8;

      // Correct Answer inline flow (shown cleanly when wrong)
      let ansFlow = null;
      let ansRowRelY = 0;
      if (!it.isCorrect && (it.answerSlots?.length || it.fullSentence)) {
        const slots = it.answerSlots?.length ? it.answerSlots : [{ text: it.fullSentence, kind: 'right' }];
        ansFlow = layoutTokenFlow(mctx, slots, it.answerSlots?.length ? it.punctuation : '', FLOW_W, 13.8);
        ansRowRelY = iy;
        iy += Math.max(1, ansFlow.length) * LINE_H + 8;
      }

      // Grammar note box
      let noteLines = [];
      let noteRelY = 0;
      let noteBoxH = 0;
      if (it.grammarNote) {
        setFont(mctx, '500', 12.2);
        noteLines = wrapCanvasText(mctx, `结构提示：${it.grammarNote}`, INNER_W - 56);
        noteRelY = iy + 2;
        noteBoxH = noteLines.length * 18 + 16;
        iy += noteBoxH + 4;
      }

      const boxH = iy + 12;
      itemLayouts.push({
        it,
        boxY,
        boxH,
        promptLines,
        zhLines,
        userFlow,
        userRowRelY,
        ansFlow,
        ansRowRelY,
        noteLines,
        noteRelY,
        noteBoxH,
      });
      y += boxH + 12;
    }

    if (!itemLayouts.length) {
      y += 64;
    }

    const footerY = y + 8;
    const footerH = 38;
    const CARD_H = footerY + footerH - CARD_Y;
    const TOTAL_H = CARD_H + OUTER * 2;

    // --- Pass 2: Paint crisp 2x Retina Canvas ---
    const canvas = document.createElement('canvas');
    canvas.width = W * DPR;
    canvas.height = TOTAL_H * DPR;
    const ctx = canvas.getContext('2d');
    ctx.scale(DPR, DPR);
    ctx.textBaseline = 'top';

    // Warm outer paper canvas
    ctx.fillStyle = '#f5f4f0';
    ctx.fillRect(0, 0, W, TOTAL_H);

    // Subtle card shadow
    ctx.save();
    ctx.shadowColor = 'rgba(20, 20, 30, 0.08)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    drawRoundedRect(ctx, CARD_X, CARD_Y, CARD_W, CARD_H, 20);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    // Card hairline border
    drawRoundedRect(ctx, CARD_X + 0.5, CARD_Y + 0.5, CARD_W - 1, CARD_H - 1, 20);
    ctx.strokeStyle = '#e6e4dd';
    ctx.lineWidth = 1;
    ctx.stroke();

    const LX = CARD_X + PAD_X;
    const RX = CARD_X + CARD_W - PAD_X;

    // Wayon badge mark + eyebrow
    drawRoundedRect(ctx, LX, headerTopY, 20, 20, 6);
    ctx.fillStyle = '#18181b';
    ctx.fill();
    setFont(ctx, '700', 12);
    ctx.fillStyle = '#ffffff';
    const wMarkW = ctx.measureText('W').width;
    ctx.fillText('W', LX + (20 - wMarkW) / 2, headerTopY + 3.5);

    setFont(ctx, '600', 12);
    ctx.fillStyle = '#71717a';
    const eyebrow = `维安督学 · ${TYPE_LABELS[m.mountType] || '挂载考察'}战报`;
    ctx.fillText(eyebrow, LX + 28, headerTopY + 3.5);

    // Student + Subject heading
    let cy = headerTopY + 26;
    setFont(ctx, '700', 22);
    ctx.fillStyle = '#18181b';
    for (const ln of stuLines) {
      ctx.fillText(ln, LX, cy);
      cy += 29;
    }

    // Source & timestamp line
    cy += 2;
    setFont(ctx, '500', 12.2);
    ctx.fillStyle = '#71717a';
    const metaLine = [m.title, m.sourceLabel, m.testedAt].filter(Boolean).join('  ·  ');
    ctx.fillText(metaLine, LX, cy);

    // Right Score Pill
    const isPassed = m.status === 'passed' && m.totalCount > 0;
    const pillW = 148;
    const pillH = 68;
    const pillX = RX - pillW;
    const pillY = headerTopY + 2;
    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 16);
    ctx.fillStyle = isPassed ? '#ecfdf5' : '#fef2f2';
    ctx.fill();
    ctx.strokeStyle = isPassed ? '#bbf7d0' : '#fecaca';
    ctx.lineWidth = 1;
    ctx.stroke();

    const bigScore = isPassed ? '全对' : `${m.correctCount} / ${m.totalCount}`;
    setFont(ctx, '700', 24);
    ctx.fillStyle = isPassed ? '#15803d' : '#b91c1c';
    const bigW = ctx.measureText(bigScore).width;
    ctx.fillText(bigScore, pillX + (pillW - bigW) / 2, pillY + 12);

    const subScore = isPassed ? `${m.correctCount}/${m.totalCount} · 100%` : `正确率 ${m.accuracyPct}% · 错 ${m.wrongCount} 题`;
    setFont(ctx, '600', 11.2);
    ctx.fillStyle = isPassed ? '#166534' : '#991b1b';
    const subW = ctx.measureText(subScore).width;
    ctx.fillText(subScore, pillX + (pillW - subW) / 2, pillY + 44);

    // Prominent Fixed Lesson Code Pill
    const codeLabel = '固定课号';
    setFont(ctx, '600', 11.5);
    const codeLblW = ctx.measureText(codeLabel).width;
    setFont(ctx, '600', 12.2, MONO_FONT);
    const codeValW = ctx.measureText(m.lessonCode).width;
    const codePillW = Math.min(INNER_W, codeLblW + 14 + codeValW + 24);
    drawRoundedRect(ctx, LX, codeStripY, codePillW, codeStripH, 10);
    ctx.fillStyle = '#f5f5f3';
    ctx.fill();
    ctx.strokeStyle = '#e4e4df';
    ctx.lineWidth = 1;
    ctx.stroke();

    setFont(ctx, '600', 11.5);
    ctx.fillStyle = '#71717a';
    ctx.fillText(codeLabel, LX + 12, codeStripY + 10.5);

    setFont(ctx, '600', 12.2, MONO_FONT);
    ctx.fillStyle = '#18181b';
    ctx.fillText(m.lessonCode, LX + 12 + codeLblW + 12, codeStripY + 10);

    // Divider
    ctx.strokeStyle = '#eceae4';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(LX, divY);
    ctx.lineTo(RX, divY);
    ctx.stroke();

    // Helper for drawing inline slot tokens
    const drawFlowLines = (flowLines, startX, startY) => {
      flowLines.forEach((line, lIdx) => {
        const ly = startY + lIdx * LINE_H;
        for (const tok of line) {
          const tx = startX + tok.x;
          if (tok.kind === 'fixed') {
            setFont(ctx, '500', 13.8);
            ctx.fillStyle = '#52525b';
            ctx.fillText(tok.text, tx, ly + 4);
          } else {
            const bg = tok.kind === 'right' ? '#ecfdf5' : (tok.kind === 'wrong' ? '#fef2f2' : '#fffbeb');
            const fg = tok.kind === 'right' ? '#15803d' : (tok.kind === 'wrong' ? '#dc2626' : '#b45309');
            const ul = tok.kind === 'right' ? '#16a34a' : (tok.kind === 'wrong' ? '#dc2626' : '#d97706');
            drawRoundedRect(ctx, tx, ly + 1, tok.pillW, 23, 6);
            ctx.fillStyle = bg;
            ctx.fill();
            // Crisp bottom underline
            ctx.fillStyle = ul;
            ctx.fillRect(tx + 3, ly + 22, Math.max(4, tok.pillW - 6), 2);
            setFont(ctx, '700', 13.8);
            ctx.fillStyle = fg;
            ctx.fillText(tok.text, tx + tok.padX, ly + 4);
          }
          if (tok.punct) {
            setFont(ctx, '600', 14.5);
            ctx.fillStyle = '#3f3f46';
            ctx.fillText(tok.punct, tx + tok.pillW + 2, ly + 3.5);
          }
        }
      });
    };

    // Question cards
    for (const blk of itemLayouts) {
      const { it, boxY, boxH } = blk;
      drawRoundedRect(ctx, LX, boxY, INNER_W, boxH, 14);
      ctx.fillStyle = it.isCorrect ? '#fbfefd' : '#fffcfc';
      ctx.fill();
      ctx.strokeStyle = it.isCorrect ? '#d1fae5' : '#fee2e2';
      ctx.lineWidth = 1;
      ctx.stroke();

      const bx = LX + 16;
      const brx = LX + INNER_W - 16;
      let by = boxY + 14;

      // Q# chip
      const qTag = `Q${it.index} · ${it.sourceTag || '完成句子'}`;
      setFont(ctx, '600', 11.2);
      const qTagW = ctx.measureText(qTag).width + 16;
      drawRoundedRect(ctx, bx, by, qTagW, 20, 999);
      ctx.fillStyle = '#f4f4f2';
      ctx.fill();
      ctx.fillStyle = '#52525b';
      ctx.fillText(qTag, bx + 8, by + 4);

      // Right result chip
      const stTxt = it.isCorrect ? '✓ 拼装正确' : '✗ 需要巩固';
      setFont(ctx, '700', 11.2);
      const stW = ctx.measureText(stTxt).width + 16;
      drawRoundedRect(ctx, brx - stW, by, stW, 20, 999);
      ctx.fillStyle = it.isCorrect ? '#dcfce7' : '#fee2e2';
      ctx.fill();
      ctx.fillStyle = it.isCorrect ? '#15803d' : '#dc2626';
      ctx.fillText(stTxt, brx - stW + 8, by + 4);

      by += 28;

      if (blk.promptLines.length) {
        setFont(ctx, '600', 14.5);
        ctx.fillStyle = '#18181b';
        for (const pl of blk.promptLines) {
          ctx.fillText(pl, bx, by);
          by += 21;
        }
        by += 2;
      }

      if (blk.zhLines.length) {
        setFont(ctx, '400', 12);
        ctx.fillStyle = '#71717a';
        for (const zl of blk.zhLines) {
          ctx.fillText(zl, bx, by);
          by += 17;
        }
      }

      // Student Answer row
      const uY = boxY + blk.userRowRelY;
      setFont(ctx, '600', 11.8);
      ctx.fillStyle = '#71717a';
      ctx.fillText('学生作答', bx, uY + 5.5);
      drawFlowLines(blk.userFlow, bx + FLOW_LABEL_W, uY);

      // Correct Answer row (when wrong)
      if (blk.ansFlow) {
        const aY = boxY + blk.ansRowRelY;
        setFont(ctx, '600', 11.8);
        ctx.fillStyle = '#15803d';
        ctx.fillText('正确答案', bx, aY + 5.5);
        drawFlowLines(blk.ansFlow, bx + FLOW_LABEL_W, aY);
      }

      // Grammar Note callout
      if (blk.noteLines.length) {
        const nY = boxY + blk.noteRelY;
        drawRoundedRect(ctx, bx, nY, INNER_W - 32, blk.noteBoxH, 10);
        ctx.fillStyle = '#f8f7f3';
        ctx.fill();
        ctx.strokeStyle = '#eceae2';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Accent bar
        ctx.fillStyle = '#d4a359';
        drawRoundedRect(ctx, bx + 8, nY + 9, 3, Math.max(12, blk.noteBoxH - 18), 2);
        ctx.fill();

        setFont(ctx, '500', 12.2);
        ctx.fillStyle = '#52525b';
        blk.noteLines.forEach((nl, ni) => {
          ctx.fillText(nl, bx + 18, nY + 8 + ni * 18);
        });
      }
    }

    if (!itemLayouts.length) {
      setFont(ctx, '500', 13.5);
      ctx.fillStyle = '#71717a';
      ctx.fillText('暂无作答明细', LX, y - 40);
    }

    // Bottom Traceability Strip
    ctx.strokeStyle = '#eceae4';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(LX, footerY);
    ctx.lineTo(RX, footerY);
    ctx.stroke();

    setFont(ctx, '500', 11.2, MONO_FONT);
    ctx.fillStyle = '#71717a';
    ctx.fillText(`溯源课号：${m.lessonCode} · 维安督学`, LX, footerY + 12);

    setFont(ctx, '600', 11.2);
    ctx.fillStyle = '#a1a1aa';
    const rightBrand = 'Wayon Study Studio';
    ctx.fillText(rightBrand, RX - ctx.measureText(rightBrand).width, footerY + 12);

    return canvas;
  }

  function canvasToPngBlob(canvas) {
    return new Promise((resolve, reject) => {
      if (!canvas || typeof canvas.toBlob !== 'function') {
        reject(new Error('当前环境不支持生成 PNG'));
        return;
      }
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('生成 PNG 失败'));
      }, 'image/png');
    });
  }

  function sanitizeFilename(s) {
    return String(s || 'wayon-mount').replace(/[\/\\:*?"<>|\s]+/g, '_').slice(0, 80);
  }

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch {} }, 30000);
  }

  async function downloadMountBattleCardPng(model, filename) {
    const canvas = renderMountBattleCardCanvas(model);
    const blob = await canvasToPngBlob(canvas);
    const name = filename || `战报_${sanitizeFilename(model?.lessonCode || 'lesson')}.png`;
    triggerBlobDownload(blob, name);
    notify('已下载 2x 战报图 PNG');
    return true;
  }

  async function copyMountBattleCardPng(model) {
    const canvas = renderMountBattleCardCanvas(model);
    const blobPromise = canvasToPngBlob(canvas);
    const clip = globalThis.navigator?.clipboard;
    const ItemCtor = globalThis.ClipboardItem;
    if (clip && typeof clip.write === 'function' && typeof ItemCtor === 'function') {
      try {
        // Pass Promise<Blob> synchronously inside user gesture for Safari/WebKit compatibility.
        await clip.write([new ItemCtor({ 'image/png': blobPromise })]);
        notify('已复制 2x 战报图 PNG，可直接粘贴发微信');
        return true;
      } catch (err) {
        if (err instanceof TypeError || String(err?.name || '') === 'TypeError') {
          try {
            const blob = await blobPromise;
            await clip.write([new ItemCtor({ 'image/png': blob })]);
            notify('已复制 2x 战报图 PNG，可直接粘贴发微信');
            return true;
          } catch {}
        }
      }
    }
    const blob = await blobPromise;
    const name = `战报_${sanitizeFilename(model?.lessonCode || 'lesson')}.png`;
    triggerBlobDownload(blob, name);
    notify('当前浏览器限制图片写入剪贴板，已自动下载 PNG');
    return false;
  }

  // ==================== PREVIEW FIXTURE (includes Leo's exact sentence) ====================
  function ensurePreviewEntry(lesson) {
    const key = String(lesson?.id || 'preview');
    if (state.previewStore.has(key)) return state.previewStore.get(key);
    const mounts = [];
    const attemptsByMount = new Map();
    const links = new Map();

    if (/leo/i.test(String(lesson?.learner || ''))) {
      const code = lesson?.lesson_code || formatLessonCode({
        learner: lesson?.learner || 'Leo',
        lesson_date: lesson?.lesson_date || '2026-12-30',
        subject: lesson?.subject || '写作',
        fixed_no: lesson?.fixed_no || 5,
      });
      const mountId = `preview-leo-mount-${key}`;
      const leoItem = {
        id: 'leo-q1',
        prompt: 'Did you like the coffee shop that just opened on campus?',
        template: '___ was not ___ ___ ___ ___ ___',
        blanks: ['', '', '', '', '', ''],
        answer_tokens: ['The ambiance', 'as inviting', 'as', 'I', 'had', 'hoped'],
        distractor_tokens: [],
        punctuation: '.',
        full_sentence: 'The ambiance was not as inviting as I had hoped.',
        grammar_note: 'not as + adj. + as + I had hoped',
        zh_hint: '氛围没有我希望的那么吸引人。',
        source_tag: '完成句子',
      };
      const wrongGraded = gradeMountAttempt([leoItem], { 'leo-q1': ['the ambiance', 'had', 'as inviting', 'as', 'I', 'hoped'] });
      mounts.push({
        id: mountId,
        lesson_id: key,
        lesson_code: code,
        learner: lesson?.learner || 'Leo',
        subject: lesson?.subject || '写作',
        lesson_date: lesson?.lesson_date || '2026-12-30',
        mount_type: 'sentence_build',
        title: '完成句子 · 比较结构专项',
        items: [leoItem],
        status: wrongGraded.status,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      attemptsByMount.set(mountId, [{
        id: `preview-att-${key}`,
        mount_id: mountId,
        lesson_id: key,
        lesson_code: code,
        learner: lesson?.learner || 'Leo',
        source: 'teacher_live',
        total_count: wrongGraded.total_count,
        correct_count: wrongGraded.correct_count,
        results: wrongGraded.results,
        created_at: '2026-12-30T11:30:00Z',
      }]);
    }

    const entry = { mounts, attemptsByMount, links };
    state.previewStore.set(key, entry);
    return entry;
  }

  // ==================== DATA LAYER (Supabase + Cache) ====================
  function invalidateCache(lessonId) {
    if (lessonId) state.cache.delete(String(lessonId));
    else state.cache.clear();
  }

  async function loadLessonMounts(lesson, opts = {}) {
    const lessonId = String(lesson?.id || '');
    if (!lessonId) return { mounts: [], attemptsByMount: new Map() };
    const mode = resolveMode(opts.mode);
    if (mode === 'preview') {
      const p = ensurePreviewEntry(lesson);
      return { mounts: p.mounts, attemptsByMount: p.attemptsByMount };
    }
    if (!opts.force && state.cache.has(lessonId)) {
      return state.cache.get(lessonId);
    }
    if (state.inflight.has(lessonId)) return state.inflight.get(lessonId);

    const client = resolveClient(opts.client);
    if (!client) return { mounts: [], attemptsByMount: new Map(), unauthenticated: true };

    const task = (async () => {
      const mountRes = await withTimeout(
        client
          .from('wayon_lesson_mounts')
          .select('id,lesson_id,lesson_code,learner,subject,lesson_date,mount_type,title,items,status,archived_at,created_at,updated_at')
          .eq('lesson_id', lessonId)
          .is('archived_at', null)
          .order('created_at', { ascending: false }),
        CLOUD_TIMEOUT_MS,
        '读取挂载任务超时'
      );
      if (mountRes.error) throw new Error(mountRes.error.message || '读取挂载任务失败');
      const mounts = Array.isArray(mountRes.data) ? mountRes.data : [];
      const attemptsByMount = new Map();

      if (mounts.length) {
        const attRes = await withTimeout(
          client
            .from('wayon_mount_attempts')
            .select('id,mount_id,lesson_id,lesson_code,learner,source,total_count,correct_count,results,created_at')
            .eq('lesson_id', lessonId)
            .order('created_at', { ascending: false })
            .limit(100),
          CLOUD_TIMEOUT_MS,
          '读取考察记录超时'
        );
        if (!attRes.error && Array.isArray(attRes.data)) {
          for (const row of attRes.data) {
            const arr = attemptsByMount.get(row.mount_id) || [];
            arr.push(row);
            attemptsByMount.set(row.mount_id, arr);
          }
        }
      }

      const payload = { loadedAt: Date.now(), mounts, attemptsByMount };
      state.cache.set(lessonId, payload);
      return payload;
    })();

    state.inflight.set(lessonId, task);
    try {
      return await task;
    } finally {
      state.inflight.delete(lessonId);
    }
  }

  function lessonMetaOf(lesson, mount = null) {
    const badge = displayLessonBadge(lesson);
    const learner = String(lesson?.learner || mount?.learner || '未命名学员').trim();
    const subject = String(lesson?.subject || mount?.subject || '其他').trim();
    const lessonDate = normalizeDateIso(lesson?.lesson_date || mount?.lesson_date || '');
    const fixedNo = badge.fixedNo;
    const lessonCode = String(mount?.lesson_code || badge.code || formatLessonCode({ learner, lesson_date: lessonDate, subject, fixed_no: fixedNo })).trim();
    const displayRef = buildDisplayRef({ lesson_date: lessonDate, subject, fixed_no: fixedNo });
    return {
      student: learner,
      learner,
      subject,
      lessonDate,
      fixedNo,
      lessonCode,
      displayRef,
      title: String(mount?.title || ''),
      mount_type: String(mount?.mount_type || 'sentence_build'),
    };
  }

  async function saveAttempt(mount, lesson, graded, source = 'teacher_live', opts = {}) {
    const mode = resolveMode(opts.mode);
    const meta = lessonMetaOf(lesson, mount);
    const nowIso = new Date().toISOString();

    if (mode === 'preview') {
      const p = ensurePreviewEntry(lesson);
      const attempt = {
        id: genId('att'),
        mount_id: mount.id,
        lesson_id: String(lesson.id),
        lesson_code: meta.lessonCode,
        learner: meta.learner,
        source,
        total_count: graded.total_count,
        correct_count: graded.correct_count,
        results: graded.results,
        created_at: nowIso,
      };
      const prev = p.attemptsByMount.get(mount.id) || [];
      p.attemptsByMount.set(mount.id, [attempt, ...prev]);
      const target = p.mounts.find((m) => m.id === mount.id);
      if (target) {
        target.status = graded.status;
        target.updated_at = nowIso;
      }
      return attempt;
    }

    const client = resolveClient(opts.client);
    if (!client) throw new Error('未连接云端数据库');
    const ownerId = await resolveOwnerId(client, opts.getOwnerId);
    if (!ownerId) throw new Error('请先登录后再提交考察结果');

    const insertPayload = {
      owner_id: ownerId,
      mount_id: mount.id,
      lesson_id: String(lesson.id),
      lesson_code: meta.lessonCode,
      learner: meta.learner,
      source,
      total_count: graded.total_count,
      correct_count: graded.correct_count,
      results: graded.results,
    };
    const { data: attData, error: attErr } = await withTimeout(
      client.from('wayon_mount_attempts').insert(insertPayload).select('*').single(),
      CLOUD_TIMEOUT_MS,
      '保存考察记录超时'
    );
    if (attErr) throw new Error(attErr.message || '保存考察记录失败');

    const { error: upErr } = await withTimeout(
      client.from('wayon_lesson_mounts').update({ status: graded.status, updated_at: nowIso }).eq('id', mount.id),
      CLOUD_TIMEOUT_MS,
      '更新挂载状态超时'
    );
    if (upErr) throw new Error(upErr.message || '更新挂载状态失败');

    invalidateCache(lesson.id);
    if (typeof opts.onLessonChanged === 'function') opts.onLessonChanged();
    else if (typeof state.ctx.onLessonChanged === 'function') state.ctx.onLessonChanged();
    return attData;
  }

  async function ensureSharedLink(mount, lesson, opts = {}) {
    const mode = resolveMode(opts.mode);
    const meta = lessonMetaOf(lesson, mount);
    const baseUrl = resolvePublicBase();

    if (mode === 'preview') {
      const p = ensurePreviewEntry(lesson);
      let row = p.links.get(mount.id);
      if (!row) {
        row = { code: randomCode(12), display_ref: meta.displayRef };
        p.links.set(mount.id, row);
      }
      return `${baseUrl}/mount-quiz.html?c=${encodeURIComponent(row.code)}`;
    }

    const client = resolveClient(opts.client);
    if (!client) throw new Error('未连接云端数据库');
    const ownerId = await resolveOwnerId(client, opts.getOwnerId);
    if (!ownerId) throw new Error('请先登录后再生成练习链接');

    // Check existing shared link for this mount first so links stay stable
    const existing = await withTimeout(
      client.from('wayon_shared_mounts').select('code,display_ref').eq('mount_id', mount.id).maybeSingle(),
      CLOUD_TIMEOUT_MS,
      '读取练习链接超时'
    );
    if (!existing.error && existing.data?.code) {
      state.sharedLinks.set(mount.id, existing.data);
      return `${baseUrl}/mount-quiz.html?c=${encodeURIComponent(existing.data.code)}`;
    }

    const code = randomCode(12);
    const payload = {
      owner_id: ownerId,
      mount_id: mount.id,
      code,
      title: String(mount.title || '完成句子练习').slice(0, 160),
      lesson_code: meta.lessonCode,
      display_ref: meta.displayRef,
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await withTimeout(
      client.from('wayon_shared_mounts').upsert(payload, { onConflict: 'mount_id' }).select('code,display_ref').single(),
      CLOUD_TIMEOUT_MS,
      '生成练习链接超时'
    );
    if (error || !data?.code) throw new Error(error?.message || '生成练习链接失败');
    state.sharedLinks.set(mount.id, data);
    return `${baseUrl}/mount-quiz.html?c=${encodeURIComponent(data.code)}`;
  }

  async function archiveMount(mount, lesson, opts = {}) {
    const mode = resolveMode(opts.mode);
    const nowIso = new Date().toISOString();
    if (mode === 'preview') {
      const p = ensurePreviewEntry(lesson);
      const idx = p.mounts.findIndex((m) => m.id === mount.id);
      if (idx >= 0) p.mounts.splice(idx, 1);
      return true;
    }
    const client = resolveClient(opts.client);
    if (!client) throw new Error('未连接云端数据库');
    const { error } = await withTimeout(
      client.from('wayon_lesson_mounts').update({ archived_at: nowIso, updated_at: nowIso }).eq('id', mount.id),
      CLOUD_TIMEOUT_MS,
      '归档挂载失败'
    );
    if (error) throw new Error(error.message || '归档挂载失败');
    invalidateCache(lesson.id);
    if (typeof opts.onLessonChanged === 'function') opts.onLessonChanged();
    else if (typeof state.ctx.onLessonChanged === 'function') state.ctx.onLessonChanged();
    return true;
  }

  async function createMount(lesson, { mount_type, title, items }, opts = {}) {
    const mode = resolveMode(opts.mode);
    const meta = lessonMetaOf(lesson);
    const nowIso = new Date().toISOString();

    if (mode === 'preview') {
      const p = ensurePreviewEntry(lesson);
      const row = {
        id: genId('mnt'),
        lesson_id: String(lesson.id),
        lesson_code: meta.lessonCode,
        learner: meta.learner,
        subject: meta.subject,
        lesson_date: meta.lessonDate || null,
        mount_type,
        title,
        items,
        status: 'pending',
        archived_at: null,
        created_at: nowIso,
        updated_at: nowIso,
      };
      p.mounts.unshift(row);
      return row;
    }

    const client = resolveClient(opts.client);
    if (!client) throw new Error('未连接云端数据库');
    const ownerId = await resolveOwnerId(client, opts.getOwnerId);
    if (!ownerId) throw new Error('请先登录后再添加挂载任务');

    const payload = {
      owner_id: ownerId,
      lesson_id: String(lesson.id),
      lesson_code: meta.lessonCode,
      learner: meta.learner,
      subject: meta.subject,
      lesson_date: meta.lessonDate || null,
      mount_type,
      title: String(title || '').trim().slice(0, 160),
      items,
      status: 'pending',
    };
    const { data, error } = await withTimeout(
      client.from('wayon_lesson_mounts').insert(payload).select('*').single(),
      CLOUD_TIMEOUT_MS,
      '保存挂载任务超时'
    );
    if (error) throw new Error(error.message || '保存挂载任务失败');
    invalidateCache(lesson.id);
    if (typeof opts.onLessonChanged === 'function') opts.onLessonChanged();
    else if (typeof state.ctx.onLessonChanged === 'function') state.ctx.onLessonChanged();
    return data;
  }

  // ==================== MODALS ====================
  function openBattleCardModal(mount, attempt, meta = {}) {
    ensureStyles();
    const model = buildBattleCardModel(mount, attempt, meta);
    const { body, foot } = createModal(
      '考察战报图（2x 高清 PNG）',
      [
        make('span', 'lm-pill code', model.lessonCode),
        make('span', `lm-src-tag is-${model.source}`, model.sourceLabel),
        model.testedAt ? make('span', '', model.testedAt) : null,
      ].filter(Boolean),
      'lm-card-dlg'
    );

    const wrap = make('div', 'lm-card-preview-wrap');
    const canvas = renderMountBattleCardCanvas(model);
    wrap.appendChild(canvas);
    body.appendChild(wrap);

    const left = make('div', 'lm-foot-group');
    const copyImgBtn = make('button', 'lm-btn pri');
    copyImgBtn.type = 'button';
    copyImgBtn.innerHTML = `${SVG.copy}<span>复制战报图 PNG</span>`;
    copyImgBtn.addEventListener('click', () => {
      copyMountBattleCardPng(model).catch((err) => notify(err?.message || '复制战报图失败', true));
    });

    const dlBtn = make('button', 'lm-btn');
    dlBtn.type = 'button';
    dlBtn.innerHTML = `${SVG.download}<span>下载 PNG</span>`;
    dlBtn.addEventListener('click', () => {
      downloadMountBattleCardPng(model).catch((err) => notify(err?.message || '下载 PNG 失败', true));
    });

    const copyTxtBtn = make('button', 'lm-btn');
    copyTxtBtn.type = 'button';
    copyTxtBtn.textContent = '复制文字';
    copyTxtBtn.addEventListener('click', async () => {
      const ok = await copyPlainText(buildBattleCardText(mount, attempt, meta));
      notify(ok ? '已复制战报文字，可直接发微信' : '复制文字失败', !ok);
    });
    left.append(copyImgBtn, dlBtn, copyTxtBtn);

    const right = make('div', 'lm-foot-group');
    const closeBtn = make('button', 'lm-btn', '关闭弹窗');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', () => foot.closest('dialog')?.close());
    right.appendChild(closeBtn);
    foot.append(left, right);
  }

  function renderGradedResultInto(container, model, mount, attempt, meta) {
    container.textContent = '';
    const banner = make('div', `lm-score-banner ${model.status}`);
    const main = make('div', 'lm-score-main');
    const bigText = model.status === 'passed' && model.totalCount > 0
      ? `全对！${model.correctCount} / ${model.totalCount}`
      : `得分 ${model.correctCount} / ${model.totalCount}（待巩固 ${model.wrongCount} 题）`;
    main.append(
      make('div', 'lm-score-big', bigText),
      make('div', 'lm-score-sub', `溯源课号：${model.lessonCode} · 已保存至考察记录`)
    );
    banner.appendChild(main);
    container.appendChild(banner);

    for (const it of model.items) {
      const card = make('div', `lm-res-card ${it.isCorrect ? 'is-right' : 'is-wrong'}`);
      const head = make('div', 'lm-res-head');
      head.append(
        make('span', 'lm-pill code', `Q${it.index} · ${it.sourceTag || '完成句子'}`),
        make('span', `lm-pill status-${it.isCorrect ? 'passed' : 'needs_review'}`, it.isCorrect ? '✓ 正确' : '✗ 有误')
      );
      card.appendChild(head);

      if (it.prompt) card.appendChild(make('div', 'lm-prompt-text', it.prompt));

      const userLine = make('div', 'lm-res-line');
      userLine.appendChild(make('span', 'lm-res-lbl', '学生作答'));
      for (const sl of it.userSlots) {
        userLine.appendChild(make('span', `lm-tok ${sl.kind}`, sl.text));
      }
      const userPunct = effectiveTrailingPunctuation(it.userSlots.map((sl) => sl.text), it.punctuation);
      if (userPunct) userLine.appendChild(make('span', 'lm-punct', userPunct));
      card.appendChild(userLine);

      if (!it.isCorrect) {
        const ansLine = make('div', 'lm-res-line');
        ansLine.appendChild(make('span', 'lm-res-lbl', '正确答案'));
        for (const sl of it.answerSlots) {
          ansLine.appendChild(make('span', `lm-tok ${sl.kind}`, sl.text));
        }
        const ansPunct = effectiveTrailingPunctuation(it.answerSlots.map((sl) => sl.text), it.punctuation);
        if (ansPunct) ansLine.appendChild(make('span', 'lm-punct', ansPunct));
        card.appendChild(ansLine);
      }

      if (it.grammarNote) {
        card.appendChild(make('div', 'lm-note-box', `结构提示：${it.grammarNote}`));
      }
      container.appendChild(card);
    }

    const previewWrap = make('div', 'lm-card-preview-wrap');
    previewWrap.appendChild(renderMountBattleCardCanvas(model));
    container.appendChild(previewWrap);
  }

  function openRecitationModal(mount, lesson, opts = {}) {
    ensureStyles();
    const meta = lessonMetaOf(lesson, mount);
    const items = Array.isArray(mount.items) ? mount.items : [];
    const { dlg, body, foot } = createModal(
      mount.title || '背诵任务核查',
      [make('span', 'lm-pill type-recitation', '背诵任务'), make('span', 'lm-pill code', meta.lessonCode)],
      'lm-quiz-dlg'
    );

    const checks = items.map(() => false);
    const listWrap = make('div', 'lm-list');
    items.forEach((it, idx) => {
      const label = make('label', 'lm-rec-item');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.addEventListener('change', () => { checks[idx] = cb.checked; });
      const text = typeof it === 'string' ? it : String(it?.prompt || it?.text || it?.title || `条目 ${idx + 1}`);
      label.append(cb, make('span', '', text));
      listWrap.appendChild(label);
    });
    if (!items.length) {
      listWrap.appendChild(make('div', 'lm-note-box', '暂无子条目，可直接标记完成状态。'));
    }
    body.appendChild(listWrap);

    const left = make('div', 'lm-foot-group');
    const submitBtn = make('button', 'lm-btn pri', '提交判分');
    submitBtn.type = 'button';
    submitBtn.addEventListener('click', async () => {
      submitBtn.disabled = true;
      try {
        const results = (items.length ? items : [{ id: 'r1', prompt: mount.title }]).map((it, idx) => {
          const ok = items.length ? Boolean(checks[idx]) : true;
          const label = typeof it === 'string' ? it : String(it?.prompt || it?.text || it?.title || `条目 ${idx + 1}`);
          return {
            id: String((typeof it === 'object' && it?.id) || `r${idx + 1}`),
            prompt: label,
            template: [],
            blanks: [],
            punctuation: '',
            user_tokens: [ok ? '已背诵' : '未通过'],
            answer_tokens: ['已背诵'],
            slot_correct: [ok],
            is_correct: ok,
            full_sentence: label,
            grammar_note: '',
            zh_hint: '',
            source_tag: '背诵任务',
          };
        });
        const correct = results.filter((r) => r.is_correct).length;
        const graded = {
          total_count: results.length,
          correct_count: correct,
          status: results.length > 0 && correct === results.length ? 'passed' : 'needs_review',
          results,
        };
        const attempt = await saveAttempt(mount, lesson, graded, 'teacher_live', opts);
        if (typeof opts.onUpdated === 'function') opts.onUpdated();
        notify(graded.status === 'passed' ? '背诵已全部通过 ✓' : `已记录：${correct}/${results.length}`);
        dlg.close();
        openBattleCardModal(mount, attempt, meta);
      } catch (err) {
        notify(err?.message || '提交失败', true);
        submitBtn.disabled = false;
      }
    });
    left.appendChild(submitBtn);

    const right = make('div', 'lm-foot-group');
    const closeBtn = make('button', 'lm-btn', '关闭弹窗');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', () => dlg.close());
    right.appendChild(closeBtn);
    foot.append(left, right);
  }

  function openAssessmentModal(mount, lesson, opts = {}) {
    ensureStyles();
    if (mount.mount_type !== 'sentence_build') {
      openRecitationModal(mount, lesson, opts);
      return;
    }
    const items = Array.isArray(mount.items) ? mount.items : [];
    if (!items.length) {
      notify('该挂载下暂无题目', true);
      return;
    }

    const meta = lessonMetaOf(lesson, mount);
    const { dlg, body, foot } = createModal(
      mount.title || '当面考察 · 完成句子',
      [
        make('span', 'lm-pill type', '完成句子'),
        make('span', 'lm-pill code', meta.lessonCode),
        make('span', '', `${items.length} 题`),
      ],
      'lm-quiz-dlg'
    );

    const sessionSeed = `${mount.id || 'm'}-${Date.now()}`;
    const qStates = items.map((item, idx) => {
      const struct = normalizeSentenceStructure(item);
      const rawBank = struct.answer_tokens.concat(
        Array.isArray(item.distractor_tokens) ? item.distractor_tokens.map((d) => String(d ?? '').trim()).filter(Boolean) : []
      );
      const chips = shuffleTokensDeterministic(rawBank, `${sessionSeed}:${item.id || idx}`);
      return {
        item,
        struct,
        chips,
        filled: struct.blanks.map(() => null), // chipIndex or null
        history: [], // stack of blank indices placed
        activeBlank: 0,
      };
    });

    let currentIdx = 0;
    let submitted = false;
    let submittedAttempt = null;
    let submittedModel = null;

    function nextEmptyBlank(qs, preferFrom = 0) {
      for (let i = preferFrom; i < qs.filled.length; i++) if (qs.filled[i] === null) return i;
      for (let i = 0; i < preferFrom; i++) if (qs.filled[i] === null) return i;
      return -1;
    }

    function placeChip(chipIdx) {
      if (submitted) return;
      const qs = qStates[currentIdx];
      if (qs.filled.includes(chipIdx)) return;
      let target = qs.activeBlank;
      if (target < 0 || target >= qs.filled.length || qs.filled[target] !== null) {
        target = nextEmptyBlank(qs, 0);
      }
      if (target < 0) return;
      qs.filled[target] = chipIdx;
      qs.history.push(target);
      qs.activeBlank = nextEmptyBlank(qs, target + 1);
      render();
    }

    function clearBlank(blankIdx) {
      if (submitted) return;
      const qs = qStates[currentIdx];
      if (qs.filled[blankIdx] === null) {
        qs.activeBlank = blankIdx;
      } else {
        qs.filled[blankIdx] = null;
        qs.history = qs.history.filter((b) => b !== blankIdx);
        qs.activeBlank = blankIdx;
      }
      render();
    }

    function undoLast() {
      if (submitted) return;
      const qs = qStates[currentIdx];
      if (!qs.history.length) return;
      const lastBlank = qs.history.pop();
      qs.filled[lastBlank] = null;
      qs.activeBlank = lastBlank;
      render();
    }

    function clearCurrent() {
      if (submitted) return;
      const qs = qStates[currentIdx];
      qs.filled = qs.struct.blanks.map(() => null);
      qs.history = [];
      qs.activeBlank = 0;
      render();
    }

    function resetAll() {
      submitted = false;
      submittedAttempt = null;
      submittedModel = null;
      currentIdx = 0;
      qStates.forEach((qs) => {
        qs.filled = qs.struct.blanks.map(() => null);
        qs.history = [];
        qs.activeBlank = 0;
      });
      render();
    }

    dlg.addEventListener('keydown', (e) => {
      if (submitted) return;
      if (e.key === 'Backspace' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        const qs = qStates[currentIdx];
        if (qs.history.length) {
          e.preventDefault();
          undoLast();
        }
      }
    });

    function render() {
      body.textContent = '';
      foot.textContent = '';

      if (submitted && submittedModel) {
        renderGradedResultInto(body, submittedModel, mount, submittedAttempt, meta);

        const left = make('div', 'lm-foot-group');
        const copyImgBtn = make('button', 'lm-btn pri');
        copyImgBtn.type = 'button';
        copyImgBtn.innerHTML = `${SVG.copy}<span>复制战报图 PNG</span>`;
        copyImgBtn.addEventListener('click', () => {
          copyMountBattleCardPng(submittedModel).catch((err) => notify(err?.message || '复制失败', true));
        });

        const dlBtn = make('button', 'lm-btn');
        dlBtn.type = 'button';
        dlBtn.innerHTML = `${SVG.download}<span>下载 PNG</span>`;
        dlBtn.addEventListener('click', () => {
          downloadMountBattleCardPng(submittedModel).catch((err) => notify(err?.message || '下载失败', true));
        });

        const copyTxtBtn = make('button', 'lm-btn');
        copyTxtBtn.type = 'button';
        copyTxtBtn.textContent = '复制文字';
        copyTxtBtn.addEventListener('click', async () => {
          const ok = await copyPlainText(buildBattleCardText(mount, submittedAttempt, meta));
          notify(ok ? '已复制战报文字' : '复制失败', !ok);
        });
        left.append(copyImgBtn, dlBtn, copyTxtBtn);

        const right = make('div', 'lm-foot-group');
        const retryBtn = make('button', 'lm-btn');
        retryBtn.type = 'button';
        retryBtn.innerHTML = `${SVG.refresh}<span>重新考察</span>`;
        retryBtn.addEventListener('click', resetAll);

        const closeBtn = make('button', 'lm-btn', '关闭弹窗');
        closeBtn.type = 'button';
        closeBtn.addEventListener('click', () => dlg.close());
        right.append(retryBtn, closeBtn);
        foot.append(left, right);
        return;
      }

      // Multi-question navigation pills
      if (qStates.length > 1) {
        const nav = make('div', 'lm-qnav');
        qStates.forEach((qs, idx) => {
          const full = qs.filled.every((v) => v !== null);
          const dot = make('button', `lm-qdot${idx === currentIdx ? ' active' : ''}${full ? ' filled' : ''}`, `Q${idx + 1}`);
          dot.type = 'button';
          dot.addEventListener('click', () => { currentIdx = idx; render(); });
          nav.appendChild(dot);
        });
        body.appendChild(nav);
      }

      const qs = qStates[currentIdx];
      const promptCard = make('div', 'lm-prompt-card');
      promptCard.appendChild(make('div', 'lm-prompt-label', `Q${currentIdx + 1} / ${qStates.length} · 请点击下方词块完成句子`));
      promptCard.appendChild(make('div', 'lm-prompt-text', qs.item.prompt || '请按正确语序拼装句子：'));
      if (qs.item.zh_hint) {
        const hintDetails = make('details', 'lm-hint-details');
        hintDetails.append(make('summary', '', '中文提示'), make('div', 'lm-hint-body', qs.item.zh_hint));
        promptCard.appendChild(hintDetails);
      }
      body.appendChild(promptCard);

      // Interactive sentence frame
      const frame = make('div', 'lm-frame');
      const blankMap = new Map();
      qs.struct.blanks.forEach((slotIdx, bi) => blankMap.set(slotIdx, bi));
      qs.struct.template.forEach((tok, slotIdx) => {
        if (blankMap.has(slotIdx)) {
          const bi = blankMap.get(slotIdx);
          const chipIdx = qs.filled[bi];
          const isFilled = chipIdx !== null;
          const isActive = qs.activeBlank === bi;
          const b = make(
            'button',
            `lm-blank${isFilled ? ' is-filled' : ''}${isActive ? ' is-active' : ''}`,
            isFilled ? qs.chips[chipIdx] : '_____'
          );
          b.type = 'button';
          b.setAttribute('aria-label', isFilled ? `第 ${bi + 1} 空已填 ${qs.chips[chipIdx]}，点击退回词块` : `第 ${bi + 1} 空待填`);
          b.addEventListener('click', () => clearBlank(bi));
          frame.appendChild(b);
        } else {
          const fixed = String(tok ?? '').trim();
          if (fixed) frame.appendChild(make('span', 'lm-fixed-tok', fixed));
        }
      });
      const framePunct = effectiveTrailingPunctuation(
        qs.struct.template.map((tok, slotIdx) => (blankMap.has(slotIdx) ? '_____' : tok)),
        qs.struct.punctuation
      );
      if (framePunct) {
        frame.appendChild(make('span', 'lm-punct', framePunct));
      }
      body.appendChild(frame);

      // Word bank controls
      const bankHead = make('div', 'lm-bank-head');
      const usedCount = qs.filled.filter((v) => v !== null).length;
      bankHead.appendChild(make('span', 'lm-bank-label', `词块池（已填 ${usedCount} / ${qs.filled.length}）`));
      const bankTools = make('div', 'lm-foot-group');
      const undoBtn = make('button', 'lm-btn sm');
      undoBtn.type = 'button';
      undoBtn.disabled = !qs.history.length;
      undoBtn.innerHTML = `${SVG.undo}<span>撤销一步</span>`;
      undoBtn.addEventListener('click', undoLast);

      const clrBtn = make('button', 'lm-btn sm', '清空本句');
      clrBtn.type = 'button';
      clrBtn.disabled = usedCount === 0;
      clrBtn.addEventListener('click', clearCurrent);
      bankTools.append(undoBtn, clrBtn);
      bankHead.appendChild(bankTools);
      body.appendChild(bankHead);

      const bank = make('div', 'lm-bank');
      qs.chips.forEach((chipText, chipIdx) => {
        const used = qs.filled.includes(chipIdx);
        const chip = make('button', 'lm-chip', chipText);
        chip.type = 'button';
        chip.disabled = used;
        chip.setAttribute('aria-pressed', used ? 'true' : 'false');
        chip.addEventListener('click', () => placeChip(chipIdx));
        bank.appendChild(chip);
      });
      body.appendChild(bank);

      // Footer
      const left = make('div', 'lm-foot-group');
      if (qStates.length > 1) {
        const prevBtn = make('button', 'lm-btn sm', '上一题');
        prevBtn.type = 'button';
        prevBtn.disabled = currentIdx === 0;
        prevBtn.addEventListener('click', () => { currentIdx--; render(); });

        const nextBtn = make('button', 'lm-btn sm', '下一题');
        nextBtn.type = 'button';
        nextBtn.disabled = currentIdx === qStates.length - 1;
        nextBtn.addEventListener('click', () => { currentIdx++; render(); });
        left.append(prevBtn, nextBtn);
      }

      const right = make('div', 'lm-foot-group');
      const allFilled = qStates.every((q) => q.filled.every((v) => v !== null));
      const submitBtn = make('button', 'lm-btn pri', allFilled ? '提交判分' : '提交判分（含未填）');
      submitBtn.type = 'button';
      submitBtn.addEventListener('click', async () => {
        submitBtn.disabled = true;
        try {
          const answers = qStates.map((q) => ({
            id: q.item.id,
            tokens: q.filled.map((ci) => (ci === null ? '' : q.chips[ci])),
          }));
          const graded = gradeMountAttempt(items, answers);
          const attempt = await saveAttempt(mount, lesson, graded, 'teacher_live', opts);
          submitted = true;
          submittedAttempt = attempt;
          submittedModel = buildBattleCardModel(mount, attempt, meta);
          if (typeof opts.onUpdated === 'function') opts.onUpdated();
          notify(graded.status === 'passed' ? '全部拼装正确 ✓ 已生成战报' : `判分完成：${graded.correct_count}/${graded.total_count}`);
          render();
        } catch (err) {
          notify(err?.message || '提交判分失败', true);
          submitBtn.disabled = false;
        }
      });

      const closeBtn = make('button', 'lm-btn', '关闭弹窗');
      closeBtn.type = 'button';
      closeBtn.addEventListener('click', () => dlg.close());
      right.append(closeBtn, submitBtn);
      foot.append(left, right);
    }

    render();
  }

  function openConfirmArchiveModal(mount, lesson, opts = {}) {
    ensureStyles();
    const meta = lessonMetaOf(lesson, mount);
    const { dlg, body, foot } = createModal(
      '归档移除挂载？',
      [make('span', 'lm-pill code', meta.lessonCode)],
      'lm-confirm-dlg'
    );
    body.appendChild(make('div', '', `确定归档「${mount.title}」吗？系统仅做软删除（设置 archived_at），历史考察记录保留可查。`));

    const left = make('div', 'lm-foot-group');
    const keepBtn = make('button', 'lm-btn', '暂不归档');
    keepBtn.type = 'button';
    keepBtn.autofocus = true;
    keepBtn.addEventListener('click', () => dlg.close());

    const delBtn = make('button', 'lm-btn danger', '确认归档');
    delBtn.type = 'button';
    delBtn.addEventListener('click', async () => {
      delBtn.disabled = true;
      try {
        await archiveMount(mount, lesson, opts);
        if (typeof opts.onUpdated === 'function') opts.onUpdated();
        notify('已归档该挂载任务');
        dlg.close();
      } catch (err) {
        notify(err?.message || '归档失败', true);
        delBtn.disabled = false;
      }
    });
    const right = make('div', 'lm-foot-group');
    right.append(keepBtn, delBtn);
    foot.append(left, right);
  }

  function openAddMountModal(lesson, opts = {}) {
    ensureStyles();
    const lessonOptions = Array.isArray(opts.lessons)
      ? opts.lessons.filter((l) => l && !l.archived_at)
      : [];
    let selectedLesson = lesson;
    if (lessonOptions.length && selectedLesson?.id && !lessonOptions.some((l) => l.id === selectedLesson.id)) {
      lessonOptions.unshift(selectedLesson);
    }
    const formatLessonOptLabel = (l) => {
      const b = displayLessonBadge(l);
      const shortNo = b.hasFixed ? `#${String(b.fixedNo).padStart(2, '0')}` : (b.short !== '—' ? b.short : '');
      const dStr = normalizeDateIso(l?.lesson_date);
      const mdStr = dStr ? `${Number(dStr.slice(5, 7))}/${Number(dStr.slice(8, 10))}` : '';
      const subj = String(l?.subject || '').trim();
      const parts = [shortNo, [mdStr, subj].filter(Boolean).join(' ')].filter(Boolean);
      return parts.join(' · ') || b.code || String(l?.title || '未命名课次');
    };
    const meta = lessonMetaOf(selectedLesson);
    const subWho = make('span', '', `${meta.learner} · ${meta.subject}`);
    const subCode = make('span', 'lm-pill code', meta.lessonCode);
    const syncSubMeta = () => {
      const nextMeta = lessonMetaOf(selectedLesson);
      subWho.textContent = `${nextMeta.learner} · ${nextMeta.subject}`;
      subCode.textContent = nextMeta.lessonCode;
    };
    const { dlg, body, foot } = createModal(
      '新增挂载背诵 / 完成句子',
      [subWho, subCode],
      'lm-add-dlg'
    );

    let mountType = 'sentence_build';
    let draftTitle = '';
    let recText = '';
    const drafts = [{
      prompt: '',
      marked: '',
      distractors: '',
      zh_hint: '',
      grammar_note: '',
    }];

    function render() {
      body.textContent = '';
      foot.textContent = '';

      const tabs = make('div', 'lm-type-tabs');
      [
        ['sentence_build', '完成句子'],
        ['recitation', '背诵任务'],
        ['note', '课堂备注'],
      ].forEach(([val, lbl]) => {
        const b = make('button', `lm-type-tab${mountType === val ? ' on' : ''}`, lbl);
        b.type = 'button';
        b.addEventListener('click', () => { mountType = val; render(); });
        tabs.appendChild(b);
      });
      body.appendChild(tabs);

      if (lessonOptions.length > 1) {
        const lessonField = make('div', 'lm-field');
        lessonField.appendChild(make('label', '', '挂载到课次'));
        const lessonSel = make('select', 'lm-input lm-lesson-select');
        lessonSel.setAttribute('aria-label', '挂载到课次');
        lessonOptions.forEach((l) => {
          const opt = make('option', '', formatLessonOptLabel(l));
          opt.value = String(l.id || '');
          const b = displayLessonBadge(l);
          if (b.code) opt.title = b.code;
          lessonSel.appendChild(opt);
        });
        lessonSel.value = String(selectedLesson?.id || lessonOptions[0]?.id || '');
        lessonSel.addEventListener('change', () => {
          const picked = lessonOptions.find((l) => String(l.id || '') === String(lessonSel.value));
          if (picked) {
            selectedLesson = picked;
            syncSubMeta();
          }
        });
        lessonField.appendChild(lessonSel);
        body.appendChild(lessonField);
      }

      const titleField = make('div', 'lm-field');
      titleField.appendChild(make('label', '', '挂载标题（可选）'));
      const titleInput = make('input', 'lm-input');
      titleInput.type = 'text';
      titleInput.placeholder = mountType === 'sentence_build' ? '例如：完成句子 · 比较结构专项' : (mountType === 'recitation' ? '例如：课后句型背诵' : '例如：下节课关注点');
      titleInput.value = draftTitle;
      titleInput.addEventListener('input', () => { draftTitle = titleInput.value; });
      titleField.appendChild(titleInput);
      body.appendChild(titleField);

      if (mountType === 'sentence_build') {
        drafts.forEach((d, idx) => {
          const card = make('div', 'lm-draft-item');
          const head = make('div', 'lm-draft-head');
          head.appendChild(make('span', 'lm-pill code', `Q${idx + 1}`));
          if (drafts.length > 1) {
            const rm = makeIconBtn('danger', SVG.trash, () => { drafts.splice(idx, 1); render(); }, `移除第 ${idx + 1} 题`);
            head.appendChild(rm);
          }
          card.appendChild(head);

          const pField = make('div', 'lm-field');
          pField.appendChild(make('label', '', '情境问题（Prompt）'));
          const pInput = make('input', 'lm-input');
          pInput.type = 'text';
          pInput.placeholder = 'Did you like the coffee shop that just opened on campus?';
          pInput.value = d.prompt;
          pInput.addEventListener('input', () => { d.prompt = pInput.value; });
          pField.appendChild(pInput);
          card.appendChild(pField);

          const sField = make('div', 'lm-field');
          sField.appendChild(make('label', '', '目标句子（用 [[词块]] 标注需要拼装的空格）'));
          const sInput = make('textarea', 'lm-textarea');
          sInput.placeholder = '[[The ambiance]] was not [[as inviting]] [[as]] [[I]] [[had]] [[hoped]].';
          sInput.value = d.marked;
          const preview = make('div', 'lm-parse-preview');
          const updatePreview = () => {
            if (!d.marked.trim()) {
              preview.className = 'lm-parse-preview';
              preview.textContent = '示例：[[The ambiance]] was not [[as inviting]] [[as]] [[I]] [[had]] [[hoped]].';
              return;
            }
            try {
              const parsed = parseMarkedSentenceToItem(d.marked, { id: `q${idx + 1}`, prompt: d.prompt });
              const tplSlots = parseTemplateSlots(parsed.template, parsed.blanks, parsed.punctuation);
              preview.className = 'lm-parse-preview';
              preview.textContent = `预览：${assembleSentence(tplSlots.template, tplSlots.blanks, tplSlots.blanks.map(() => '_____'), parsed.punctuation)}  |  词块（${parsed.answer_tokens.length}）：${parsed.answer_tokens.join(' / ')}`;
            } catch (err) {
              preview.className = 'lm-parse-preview err';
              preview.textContent = err?.message || '格式待完善';
            }
          };
          sInput.addEventListener('input', () => { d.marked = sInput.value; updatePreview(); });
          updatePreview();
          sField.append(sInput, preview);
          card.appendChild(sField);

          const distField = make('div', 'lm-field');
          distField.appendChild(make('label', '', '干扰词块（可选，英文逗号分隔）'));
          const distInput = make('input', 'lm-input');
          distInput.type = 'text';
          distInput.placeholder = '例如：more, than';
          distInput.value = d.distractors;
          distInput.addEventListener('input', () => { d.distractors = distInput.value; });
          distField.appendChild(distInput);
          card.appendChild(distField);

          const zhField = make('div', 'lm-field');
          zhField.appendChild(make('label', '', '中文提示（可选）'));
          const zhInput = make('input', 'lm-input');
          zhInput.type = 'text';
          zhInput.placeholder = '氛围没有我希望的那么吸引人。';
          zhInput.value = d.zh_hint;
          zhInput.addEventListener('input', () => { d.zh_hint = zhInput.value; });
          zhField.appendChild(zhInput);
          card.appendChild(zhField);

          const gField = make('div', 'lm-field');
          gField.appendChild(make('label', '', '结构提示 / 解析（可选）'));
          const gInput = make('input', 'lm-input');
          gInput.type = 'text';
          gInput.placeholder = 'not as + adj. + as + I had hoped';
          gInput.value = d.grammar_note;
          gInput.addEventListener('input', () => { d.grammar_note = gInput.value; });
          gField.appendChild(gInput);
          card.appendChild(gField);

          body.appendChild(card);
        });

        const addMore = make('button', 'lm-btn sm');
        addMore.type = 'button';
        addMore.innerHTML = `${SVG.plus}<span>添加一题</span>`;
        addMore.addEventListener('click', () => {
          drafts.push({ prompt: '', marked: '', distractors: '', zh_hint: '', grammar_note: '' });
          render();
        });
        body.appendChild(addMore);
      } else {
        const areaField = make('div', 'lm-field');
        areaField.appendChild(make('label', '', mountType === 'recitation' ? '背诵条目（每行一条）' : '备注内容（每行一条）'));
        const ta = make('textarea', 'lm-textarea');
        ta.style.minHeight = '140px';
        ta.placeholder = mountType === 'recitation' ? 'The ambiance was not as inviting as I had hoped.\nDespite the initial setback, the team persevered.' : '下节课优先复查比较结构语序';
        ta.value = recText;
        ta.addEventListener('input', () => { recText = ta.value; });
        areaField.appendChild(ta);
        body.appendChild(areaField);
      }

      const left = make('div', 'lm-foot-group');
      const closeBtn = make('button', 'lm-btn', '关闭弹窗');
      closeBtn.type = 'button';
      closeBtn.addEventListener('click', () => dlg.close());
      left.appendChild(closeBtn);

      const saveBtn = make('button', 'lm-btn pri', '保存挂载');
      saveBtn.type = 'button';
      saveBtn.addEventListener('click', async () => {
        try {
          let items = [];
          if (mountType === 'sentence_build') {
            items = drafts.map((d, i) => parseMarkedSentenceToItem(d.marked, {
              id: `q${i + 1}`,
              prompt: d.prompt,
              distractor_tokens: d.distractors.split(/[,，]/).map((s) => s.trim()).filter(Boolean),
              zh_hint: d.zh_hint,
              grammar_note: d.grammar_note,
              source_tag: '完成句子',
            }));
          } else {
            items = recText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line, i) => ({
              id: `r${i + 1}`,
              prompt: line,
              text: line,
            }));
            if (!items.length) throw new Error('请至少输入一行内容');
          }
          const finalTitle = draftTitle.trim() || (TYPE_LABELS[mountType] || '课堂挂载');
          saveBtn.disabled = true;
          const targetLesson = (selectedLesson && selectedLesson._virtualMountLesson && typeof opts.ensureLesson === 'function')
            ? await opts.ensureLesson(selectedLesson)
            : selectedLesson;
          await createMount(targetLesson, { mount_type: mountType, title: finalTitle, items }, opts);
          if (typeof opts.onUpdated === 'function') opts.onUpdated();
          notify('已添加挂载任务');
          dlg.close();
        } catch (err) {
          notify(err?.message || '保存挂载失败', true);
          saveBtn.disabled = false;
        }
      });
      foot.append(left, saveBtn);
    }

    render();
  }

  // ==================== LESSON INLINE MOUNT SECTION ====================
  function statusPillInfo(mount, latestAttempt) {
    const status = String(mount?.status || 'pending');
    if (status === 'passed') {
      return { cls: 'status-passed', text: '已通过 ✓' };
    }
    if (status === 'needs_review') {
      if (latestAttempt) {
        const wrong = Math.max(0, Number(latestAttempt.total_count || 0) - Number(latestAttempt.correct_count || 0));
        return { cls: 'status-needs_review', text: `错 ${wrong} 题 · 待复查` };
      }
      return { cls: 'status-needs_review', text: '待复查' };
    }
    return { cls: 'status-pending', text: '待考察' };
  }

  function buildSentenceItemsPreview(mount) {
    const items = Array.isArray(mount?.items) ? mount.items : [];
    if (!items.length) return null;
    const wrap = make('div', 'lm-items-preview');
    items.forEach((item, idx) => {
      const row = make('div', 'lm-item-preview-row');
      row.appendChild(make('span', 'lm-item-qno', `Q${idx + 1}`));
      const body = make('div', 'lm-item-preview-body');
      if (item?.prompt) body.appendChild(make('div', 'lm-item-prompt', String(item.prompt)));

      const parsed = parseTemplateSlots(item?.template, item?.blanks, item?.punctuation);
      if (parsed.template.length) {
        const blankSet = new Set(parsed.blanks);
        const tplEl = make('div', 'lm-item-template');
        parsed.template.forEach((tok, ti) => {
          if (blankSet.has(ti)) {
            const b = make('span', 'lm-item-blank');
            b.setAttribute('aria-label', '填空');
            tplEl.appendChild(b);
          } else if (tok) {
            tplEl.appendChild(make('span', '', String(tok)));
          }
        });
        const punct = effectiveTrailingPunctuation(parsed.template, item?.punctuation);
        if (punct) tplEl.appendChild(make('span', 'lm-item-punct', punct));
        body.appendChild(tplEl);
      }

      const fullText = String(item?.full_sentence || '').trim()
        || (parsed.template.length && Array.isArray(item?.answer_tokens) ? assembleSentence(parsed.template, parsed.blanks, item.answer_tokens, item?.punctuation) : '');
      const hasAnsDetail = Boolean(fullText || item?.zh_hint || item?.grammar_note);
      if (hasAnsDetail) {
        const ans = make('details', 'lm-item-ans');
        ans.appendChild(make('summary', '', '参考答案与解析'));
        const ansBody = make('div', 'lm-item-ans-body');
        if (fullText) ansBody.appendChild(make('div', 'lm-item-full', fullText));
        if (item?.zh_hint) ansBody.appendChild(make('div', 'lm-item-hint', `释义：${item.zh_hint}`));
        if (item?.grammar_note) ansBody.appendChild(make('div', 'lm-item-note', `要点：${item.grammar_note}`));
        ans.appendChild(ansBody);
        body.appendChild(ans);
      }
      row.appendChild(body);
      wrap.appendChild(row);
    });
    return wrap;
  }

  function renderSection(containerEl, lesson, payload, opts = {}) {
    containerEl.textContent = '';
    const rawMounts = Array.isArray(payload?.mounts) ? payload.mounts : [];
    const filterTypes = Array.isArray(opts.filterTypes) && opts.filterTypes.length ? new Set(opts.filterTypes) : null;
    const filterMountIds = Array.isArray(opts.filterMountIds) ? new Set(opts.filterMountIds.map((id) => String(id))) : null;
    const mounts = rawMounts.filter((m) => {
      if (!m) return false;
      if (filterTypes && !filterTypes.has(m.mount_type)) return false;
      if (filterMountIds && !filterMountIds.has(String(m.id || ''))) return false;
      return true;
    });
    if (!mounts.length && opts.hideWhenEmpty) return;

    const attemptsByMount = payload?.attemptsByMount instanceof Map ? payload.attemptsByMount : new Map();
    const badge = displayLessonBadge(lesson);
    const meta = lessonMetaOf(lesson);
    const hideTrigger = Boolean(opts.hideTrigger);
    const showItemPreview = Boolean(opts.showItemPreview);

    const section = make('div', `lm-section${mounts.length ? '' : ' is-empty'}`);
    const rerender = () => mountIntoLesson(containerEl, lesson, { ...opts, preloadedMounts: undefined, force: true });

    const headTitle = opts.sectionTitle !== undefined
      ? String(opts.sectionTitle || '')
      : (filterTypes && filterTypes.size === 1 && filterTypes.has('sentence_build') ? '写作造句题' : '挂载背诵与考察');
    const shouldRenderHead = !hideTrigger || (mounts.length && headTitle);
    if (shouldRenderHead) {
      const head = make('div', 'lm-head');
      const headLeft = make('div', 'lm-head-left');
      if (mounts.length && headTitle) {
        headLeft.append(make('span', 'lm-title', headTitle), make('span', 'lm-count', String(mounts.length)));
      }
      head.appendChild(headLeft);
      if (!hideTrigger) {
        const addTrigger = make('button', 'lm-trigger');
        addTrigger.type = 'button';
        addTrigger.innerHTML = SVG.plus;
        addTrigger.appendChild(make('span', '', mounts.length ? '新增挂载' : '挂载背诵/连词成句'));
        addTrigger.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          openAddMountModal(lesson, { ...opts, onUpdated: rerender });
        });
        head.appendChild(addTrigger);
      }
      section.appendChild(head);
    }

    if (mounts.length) {
      const list = make('div', 'lm-list');
      for (const mount of mounts) {
        const attempts = attemptsByMount.get(mount.id) || [];
        const latest = attempts[0] || null;
        const stInfo = statusPillInfo(mount, latest);
        const card = make('div', `lm-card is-${mount.status || 'pending'}`);

        const row = make('div', 'lm-card-row');
        const main = make('div', 'lm-card-main');

        const chips = make('div', 'lm-chips');
        const typeCls = mount.mount_type === 'sentence_build' ? 'type' : `type-${mount.mount_type}`;
        chips.appendChild(make('span', `lm-pill ${typeCls}`, TYPE_LABELS[mount.mount_type] || '挂载任务'));
        const codeLabel = `${badge.hasFixed ? `#${String(badge.fixedNo).padStart(2, '0')} · ` : ''}${mount.lesson_code || meta.lessonCode}`;
        chips.appendChild(make('span', 'lm-pill code', codeLabel));
        chips.appendChild(make('span', `lm-pill ${stInfo.cls}`, stInfo.text));
        main.appendChild(chips);

        const titleRow = make('div', 'lm-card-title-row');
        titleRow.appendChild(make('span', 'lm-card-title', mount.title || '未命名挂载'));
        const itemCount = Array.isArray(mount.items) ? mount.items.length : 0;
        const unit = mount.mount_type === 'sentence_build' ? '题' : '项';
        titleRow.appendChild(make('span', 'lm-card-meta', `${itemCount} ${unit}`));
        main.appendChild(titleRow);

        const acts = make('div', 'lm-card-acts');
        const quizTip = mount.mount_type === 'sentence_build' ? '当面考察（交互拼词块）' : '当面核查';
        acts.appendChild(makeIconBtn('pri', mount.mount_type === 'sentence_build' ? SVG.play : SVG.check, () => {
          openAssessmentModal(mount, lesson, { ...opts, onUpdated: rerender });
        }, quizTip));

        acts.appendChild(makeIconBtn('', SVG.link, async (_, b) => {
          b.disabled = true;
          try {
            const url = await ensureSharedLink(mount, lesson, opts);
            const ok = await copyPlainText(url);
            if (ok) flashCopiedBtn(b);
            notify(ok ? '已生成并复制学生练习链接（不含学生姓名）' : `练习链接：${url}`, !ok);
          } catch (err) {
            notify(err?.message || '生成练习链接失败', true);
          } finally {
            b.disabled = false;
          }
        }, '生成/复制学生练习链接'));

        acts.appendChild(makeIconBtn('', SVG.image, () => {
          if (!latest) {
            notify('尚无考察记录，请先完成一次考察', true);
            return;
          }
          openBattleCardModal(mount, latest, lessonMetaOf(lesson, mount));
        }, latest ? '查看/导出 2x 战报图 PNG' : '暂无战报图（需先完成一次考察）', { disabled: !latest }));

        if (typeof globalThis.wayonDailyMounts?.openQuickDispatch === 'function') {
          const pinSvg = globalThis.wayonDailyMounts.SVG?.pin || SVG.plus;
          acts.appendChild(makeIconBtn('', pinSvg, () => {
            const draft = globalThis.wayonDailyMounts.buildDraftFromLessonMount?.(mount, lesson);
            if (!draft) return;
            globalThis.wayonDailyMounts.openQuickDispatch([draft], {
              defaultStudents: [mount.learner || lesson?.learner || ''].filter(Boolean),
              client: opts.client,
              mode: opts.mode,
              getOwnerId: opts.getOwnerId,
              flash: opts.flash,
            });
          }, '挂到学生当天抽背'));
        }

        acts.appendChild(makeIconBtn('danger', SVG.trash, () => {
          openConfirmArchiveModal(mount, lesson, { ...opts, onUpdated: rerender });
        }, '归档移除挂载'));

        row.append(main, acts);
        card.appendChild(row);

        if (showItemPreview && mount.mount_type === 'sentence_build') {
          const previewEl = buildSentenceItemsPreview(mount);
          if (previewEl) card.appendChild(previewEl);
        }

        // Collapsible History Drawer (<details>)
        if (attempts.length) {
          const hist = make('details', 'lm-history');
          hist.appendChild(make('summary', '', `历次考察记录（${attempts.length}）`));
          const hList = make('div', 'lm-history-list');
          for (const att of attempts) {
            const hRow = make('div', 'lm-history-row');
            const hInfo = make('div', 'lm-history-info');
            hInfo.append(
              make('span', `lm-src-tag is-${att.source}`, sourceLabelOf(att.source)),
              make('span', '', formatTimestampLabel(att.created_at)),
              make('span', `lm-pill ${att.correct_count === att.total_count && att.total_count > 0 ? 'status-passed' : 'status-needs_review'}`, `${att.correct_count}/${att.total_count}`)
            );
            const viewBtn = makeIconBtn('', SVG.image, () => {
              openBattleCardModal(mount, att, lessonMetaOf(lesson, mount));
            }, '查看此次 2x 战报图 PNG');
            hRow.append(hInfo, viewBtn);
            hList.appendChild(hRow);
          }
          hist.appendChild(hList);
          card.appendChild(hist);
        }

        list.appendChild(card);
      }
      section.appendChild(list);
    }

    containerEl.appendChild(section);
  }

  function mountIntoLesson(containerEl, lesson, opts = {}) {
    if (!containerEl || !lesson) return Promise.resolve();
    ensureStyles();
    const token = String((Number(containerEl.dataset?.lmRenderSeq || 0) || 0) + 1);
    if (containerEl.dataset) containerEl.dataset.lmRenderSeq = token;

    const mode = resolveMode(opts.mode);
    const lessonId = String(lesson.id || '');
    const hasPreloaded = Array.isArray(opts.preloadedMounts);

    if (mode !== 'preview' && !opts.force && state.cache.has(lessonId)) {
      renderSection(containerEl, lesson, state.cache.get(lessonId), opts);
      return Promise.resolve();
    }

    if (mode === 'preview') {
      if (hasPreloaded) {
        const attemptsByMount = opts.preloadedAttemptsByMount instanceof Map ? opts.preloadedAttemptsByMount : new Map();
        if (!state.previewStore.has(lessonId)) {
          state.previewStore.set(lessonId, { mounts: opts.preloadedMounts.map((m) => ({ ...m })), attemptsByMount: new Map(attemptsByMount), links: new Map() });
        } else {
          const existing = state.previewStore.get(lessonId);
          const seenIds = new Set(existing.mounts.map((x) => String(x?.id || '')));
          for (const m of opts.preloadedMounts) {
            if (!m) continue;
            const mid = String(m.id || '');
            if (!seenIds.has(mid)) {
              existing.mounts.push({ ...m });
              seenIds.add(mid);
            }
          }
          if (!(existing.attemptsByMount instanceof Map)) existing.attemptsByMount = new Map();
          for (const [k, v] of attemptsByMount.entries()) {
            if (!existing.attemptsByMount.has(k)) existing.attemptsByMount.set(k, v);
          }
        }
        const p = state.previewStore.get(lessonId);
        renderSection(containerEl, lesson, { mounts: p.mounts, attemptsByMount: p.attemptsByMount }, opts);
        return Promise.resolve();
      }
      const p = ensurePreviewEntry(lesson);
      renderSection(containerEl, lesson, { mounts: p.mounts, attemptsByMount: p.attemptsByMount }, opts);
      return Promise.resolve();
    }

    if (hasPreloaded) {
      renderSection(containerEl, lesson, { mounts: opts.preloadedMounts, attemptsByMount: new Map() }, opts);
    }

    return loadLessonMounts(lesson, opts)
      .then((payload) => {
        if (containerEl.dataset && containerEl.dataset.lmRenderSeq !== token) return;
        if (payload?.unauthenticated) {
          if (!hasPreloaded) containerEl.textContent = '';
          return;
        }
        renderSection(containerEl, lesson, payload, opts);
      })
      .catch((err) => {
        if (containerEl.dataset && containerEl.dataset.lmRenderSeq !== token) return;
        if (hasPreloaded) return;
        containerEl.textContent = '';
        const errDiv = make('div', 'lm-section is-empty');
        errDiv.appendChild(make('div', 'lm-error', `挂载加载失败：${err?.message || err}`));
        containerEl.appendChild(errDiv);
      });
  }

  function init(ctx = {}) {
    state.ctx = { ...state.ctx, ...ctx };
    ensureStyles();
    return globalThis.wayonLessonMounts;
  }

  globalThis.wayonLessonMounts = {
    // Lifecycle & UI
    init,
    loadLessonMounts,
    mountIntoLesson,
    openAddMountModal,
    openAssessmentModal,
    openBattleCardModal,
    invalidateCache,
    // 2x Retina Canvas PNG Battle Card
    renderMountBattleCardCanvas,
    copyMountBattleCardPng,
    downloadMountBattleCardPng,
    // Pure shared utilities (1:1 with lesson-mounts-core.mjs)
    formatLessonCode,
    buildDisplayRef,
    displayLessonBadge,
    compareLessonsByFixedCode,
    shuffleTokensDeterministic,
    gradeSentenceItem,
    gradeMountAttempt,
    buildBattleCardModel,
    buildBattleCardText,
    parseMarkedSentenceToItem,
    parseTemplateSlots,
    assembleSentence,
    formatTimestampLabel,
  };
})();
