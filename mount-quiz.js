// Wayon 完成句子专项练习 · Standalone public student interactive Build-a-Sentence quiz page.
// Zero student PII, zero credentials, zero external CDNs.
(() => {
  const STORAGE_KEYS = {
    theme: 'wayon_mount_quiz_theme',
    checkPrefix: 'wayon_mount_recite_v1_',
  };

  const DEFAULT_PUBLIC_CONFIG = {
    url: 'https://qcjyllyatiawkftwqfjf.supabase.co',
    key: 'sb_publishable_ljy3uwM1zNach70iWxqWdA_QYVGLvEo',
  };

  const VALID_CODE_RE = /^[A-Za-z0-9]{10,16}$/;
  const MAX_ITEMS = 200;

  // English-only zero-PII demo fixtures for ?demo=1 (and ?demo=multi) offline preview / testing.
  const DEMO_SINGLE_MOUNT = {
    code: 'DEMO00000001',
    title: '完成句子专项练习',
    display_ref: '261230 · 写作 #05',
    subject: '写作',
    lesson_date: '2026-12-30',
    mount_type: 'sentence_build',
    items: [
      {
        id: 'q1',
        prompt: 'Did you like the coffee shop that just opened on campus?',
        template: '___ was not ___ ___ ___ ___ ___',
        blanks: ['', '', '', '', '', ''],
        punctuation: '.',
        answer_tokens: ['the ambiance', 'as inviting', 'as', 'I', 'had', 'hoped'],
        distractor_tokens: [],
        full_sentence: 'The ambiance was not as inviting as I had hoped.',
        zh_hint: '用 not as + 形容词 + as + 过去完成时 表达“不如我原本期待的那样”。',
        grammar_note: 'not as + adj. + as + I had hoped（不如我原本期待的那样……）',
        source_tag: 'TOEFL 完成句子',
      },
    ],
  };

  const DEMO_MULTI_MOUNT = {
    code: 'DEMO00000002',
    title: '完成句子专项练习（3题示例）',
    display_ref: '261230 · 写作 #05',
    subject: '写作',
    lesson_date: '2026-12-30',
    mount_type: 'sentence_build',
    items: [
      DEMO_SINGLE_MOUNT.items[0],
      {
        id: 'q2',
        prompt: "Why didn't you join the study group yesterday?",
        template: 'I had ___ ___ ___ before ___',
        blanks: ['', '', '', ''],
        punctuation: '.',
        answer_tokens: ['already', 'finished', 'the reading', 'class started'],
        distractor_tokens: [],
        full_sentence: 'I had already finished the reading before class started.',
        zh_hint: '注意“在课堂开始之前就已经完成”需要过去完成时。',
        grammar_note: 'had already + done ... before + 一般过去时',
        source_tag: 'TOEFL 完成句子',
      },
      {
        id: 'q3',
        prompt: 'What did the professor say about our final project?',
        template: 'She ___ ___ ___ ___ earlier',
        blanks: ['', '', '', ''],
        punctuation: '.',
        answer_tokens: ['suggested', 'that we', 'submit', 'the outline'],
        distractor_tokens: [],
        full_sentence: 'She suggested that we submit the outline earlier.',
        zh_hint: 'suggest that sb. (should) do sth. 宾语从句中动词用原形。',
        grammar_note: 'suggested that + 主语 + 动词原形（虚拟语气）',
        source_tag: 'TOEFL 完成句子',
      },
    ],
  };

  const MOUNT_TYPE_LABELS = {
    sentence_build: '完成句子',
    recitation: '背诵任务',
    vocab_batch: '词表自查',
    note: '课后要点',
  };

  // ---------- Pure Helpers (exported on globalThis.wayonMountQuiz for testing) ----------

  function safeStorageGet(key) {
    try { return globalThis.localStorage?.getItem(key) ?? null; } catch { return null; }
  }

  function safeStorageSet(key, value) {
    try {
      if (value === null || value === undefined) globalThis.localStorage?.removeItem(key);
      else globalThis.localStorage?.setItem(key, String(value));
    } catch {}
  }

  function cleanText(raw, maxLen = 400) {
    return String(raw ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
  }

  function normalizeToken(raw) {
    return String(raw ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  }

  function resolveQueryParams(search) {
    const params = new URLSearchParams(String(search || ''));
    const code = String(params.get('c') || '').trim();
    const demoRaw = String(params.get('demo') || '').trim().toLowerCase();
    const demo = demoRaw === '1' || demoRaw === 'true' || demoRaw === 'multi';
    const demoMode = demoRaw === 'multi' ? 'multi' : (demo ? 'single' : '');
    return {
      code,
      validCode: VALID_CODE_RE.test(code),
      demo,
      demoMode,
    };
  }

  function hashStringFNV1a(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffleChipsDeterministic(tokens, seed) {
    const input = Array.isArray(tokens) ? tokens.map(t => String(t ?? '')) : [];
    const out = input.slice();
    if (out.length <= 1) return out;
    const rand = mulberry32(hashStringFNV1a(String(seed || 'wayon')));
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    const allSame = out.every(v => normalizeToken(v) === normalizeToken(out[0]));
    const identicalOrder = out.every((v, idx) => v === input[idx]);
    if (!allSame && identicalOrder) {
      // Deterministic single rotation guarantees scrambled chips never expose answer order.
      out.push(out.shift());
    }
    return out;
  }

  const BLANK_MARKER_ONLY_RE = /^(?:_{2,}|\{\d+\}|\{\{blank\}\}|\{blank\}|\[\[blank\]\])$/i;
  const BLANK_MARKER_SPLIT_RE = /(_{2,}|\{\d+\}|\{\{blank\}\}|\{blank\}|\[\[blank\]\])/i;

  function isBlankSlotMarker(slot) {
    if (slot === null || slot === undefined) return true;
    if (typeof slot === 'object' && slot.blank === true) return true;
    if (typeof slot === 'string') {
      const trimmed = slot.trim();
      return trimmed === '' || BLANK_MARKER_ONLY_RE.test(trimmed);
    }
    return false;
  }

  function tryParseJsonArrayString(raw) {
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (!trimmed.startsWith('[') || !trimmed.endsWith(']')) return null;
    try {
      const parsed = JSON.parse(trimmed);
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  function parseBlanksCount(rawBlanks) {
    if (Array.isArray(rawBlanks)) return rawBlanks.length;
    if (typeof rawBlanks === 'number' && Number.isFinite(rawBlanks)) return Math.floor(rawBlanks);
    if (typeof rawBlanks === 'string') return Number.parseInt(rawBlanks, 10) || 0;
    return 0;
  }

  function stripTrailingDuplicatePunct(template, punctuation) {
    const out = Array.isArray(template) ? template.slice() : [];
    const punc = cleanText(punctuation, 8);
    if (!punc || !out.length) return out;
    const lastIdx = out.length - 1;
    const last = out[lastIdx];
    if (typeof last !== 'string') return out;
    const trimmed = last.trim();
    if (trimmed === punc) {
      out.pop();
    } else if (trimmed.endsWith(punc)) {
      const stripped = trimmed.slice(0, -punc.length).trimEnd();
      if (stripped) out[lastIdx] = stripped;
      else out.pop();
    }
    return out;
  }

  function normalizeTemplate(rawTemplate, fallbackBlanks = 0, punctuation = '') {
    const jsonArr = tryParseJsonArrayString(rawTemplate);
    const src = jsonArr !== null ? jsonArr : rawTemplate;

    if (Array.isArray(src) && src.length > 0) {
      return stripTrailingDuplicatePunct(
        src.map(slot => (isBlankSlotMarker(slot) ? null : cleanText(slot, 120))),
        punctuation
      );
    }

    if (typeof src === 'string') {
      const trimmed = src.trim();
      if (trimmed) {
        const parts = trimmed.split(BLANK_MARKER_SPLIT_RE);
        const out = [];
        let foundBlank = false;
        for (const part of parts) {
          const piece = part.trim();
          if (!piece) continue;
          if (BLANK_MARKER_ONLY_RE.test(piece)) {
            out.push(null);
            foundBlank = true;
          } else {
            out.push(cleanText(piece, 120));
          }
        }
        if (foundBlank && out.length > 0) {
          return stripTrailingDuplicatePunct(out, punctuation);
        }
      }
    }

    const count = Math.max(0, Math.min(40, parseBlanksCount(fallbackBlanks)));
    return Array.from({ length: count }, () => null);
  }

  function blankSlotIndices(template) {
    const out = [];
    const tpl = Array.isArray(template) ? template : [];
    for (let i = 0; i < tpl.length; i += 1) {
      if (tpl[i] === null) out.push(i);
    }
    return out;
  }

  function countBlanks(template) {
    return blankSlotIndices(template).length;
  }

  function buildFullSentence(template, tokens, punctuation) {
    const parts = [];
    let bi = 0;
    const tpl = Array.isArray(template) ? template : [];
    for (const slot of tpl) {
      if (slot === null) {
        const tok = cleanText(tokens?.[bi] ?? '', 120);
        if (tok) parts.push(tok);
        bi += 1;
      } else {
        parts.push(cleanText(slot, 120));
      }
    }
    let joined = parts.join(' ').replace(/\s+/g, ' ').trim();
    if (joined) joined = joined[0].toUpperCase() + joined.slice(1);
    const punc = cleanText(punctuation, 8);
    if (punc && !/[.!?。！？]$/.test(joined)) joined += punc;
    return joined;
  }

  function sanitizeSentenceItem(raw, index, codeSeed) {
    if (!raw || typeof raw !== 'object') return null;
    const id = cleanText(raw.id || `q${index + 1}`, 64) || `q${index + 1}`;
    const prompt = cleanText(raw.prompt || '', 400);
    const chipsInput = Array.isArray(raw.chips)
      ? raw.chips.map(c => cleanText(c, 120)).filter(Boolean)
      : [];
    const punctuation = cleanText(raw.punctuation ?? '.', 8) || '';
    const fallbackBlanks = parseBlanksCount(raw.blanks) || chipsInput.length;
    const template = normalizeTemplate(raw.template, fallbackBlanks, punctuation);
    const blanks = countBlanks(template);
    if (blanks <= 0) return null;
    const chips = chipsInput.length > 0
      ? chipsInput.slice(0, 60)
      : [];
    const zh_hint = cleanText(raw.zh_hint || '', 300);
    const source_tag = cleanText(raw.source_tag || 'TOEFL 完成句子', 80);
    return {
      id,
      prompt,
      template,
      blanks,
      punctuation,
      chips: chips.length > 0
        ? chips
        : shuffleChipsDeterministic([], `${codeSeed}:${id}`),
      zh_hint,
      source_tag,
    };
  }

  function sanitizeGenericItem(raw, index) {
    if (typeof raw === 'string') {
      const text = cleanText(raw, 400);
      if (!text) return null;
      return { id: `r${index + 1}`, title: text, detail: '', hint: '' };
    }
    if (!raw || typeof raw !== 'object') return null;
    const id = cleanText(raw.id || `r${index + 1}`, 64) || `r${index + 1}`;
    const title = cleanText(
      raw.title || raw.text || raw.prompt || raw.word || raw.en || raw.sentence || '',
      400
    );
    const pos = cleanText(raw.pos || '', 24);
    const rawDetail = cleanText(
      raw.detail || raw.meaning || raw.zh || raw.note || raw.content || raw.full_sentence || '',
      600
    );
    const detail = pos && rawDetail ? `${pos} ${rawDetail}` : rawDetail;
    const hint = cleanText(raw.zh_hint || raw.source_tag || '', 200);
    if (!title && !detail) return null;
    return { id, title: title || detail, detail: title ? detail : '', hint };
  }

  // Defense-in-depth: strip any learner / lesson_code / pre-submission answer fields.
  function sanitizeSharedMount(data, fallbackCode) {
    if (!data || typeof data !== 'object' || !Array.isArray(data.items)) {
      return null;
    }
    const code = cleanText(data.code || fallbackCode, 32);
    const mount_type = cleanText(data.mount_type || 'sentence_build', 40) || 'sentence_build';
    const title = cleanText(data.title || '', 160) || (mount_type === 'sentence_build' ? '完成句子专项练习' : '背诵与自查清单');
    const display_ref = cleanText(data.display_ref || '', 120);
    const subject = cleanText(data.subject || '', 40);
    const lesson_date = /^\d{4}-\d{2}-\d{2}$/.test(String(data.lesson_date || '').trim())
      ? String(data.lesson_date).trim()
      : '';

    const items = mount_type === 'sentence_build'
      ? data.items.slice(0, MAX_ITEMS).map((it, i) => sanitizeSentenceItem(it, i, code)).filter(Boolean)
      : data.items.slice(0, MAX_ITEMS).map((it, i) => sanitizeGenericItem(it, i)).filter(Boolean);

    if (!items.length) return null;

    return {
      code,
      title,
      display_ref,
      subject,
      lesson_date,
      mount_type,
      items,
    };
  }

  function buildDemoBundle(mode) {
    const src = mode === 'multi' ? DEMO_MULTI_MOUNT : DEMO_SINGLE_MOUNT;
    const publicPayload = {
      code: src.code,
      title: src.title,
      display_ref: src.display_ref,
      subject: src.subject,
      lesson_date: src.lesson_date,
      mount_type: src.mount_type,
      items: src.items.map(it => {
        const pool = [...it.answer_tokens, ...(it.distractor_tokens || [])];
        return {
          id: it.id,
          prompt: it.prompt,
          template: Array.isArray(it.template) ? it.template.slice() : String(it.template ?? ''),
          blanks: Array.isArray(it.blanks) ? it.blanks.slice() : it.blanks,
          punctuation: it.punctuation,
          chips: shuffleChipsDeterministic(pool, `${src.code}:${it.id}`),
          zh_hint: it.zh_hint,
          source_tag: it.source_tag,
        };
      }),
    };
    return {
      mount: sanitizeSharedMount(publicPayload, src.code),
      answerKey: src.items.map(it => ({
        ...it,
        template: Array.isArray(it.template) ? it.template.slice() : String(it.template ?? ''),
        blanks: Array.isArray(it.blanks) ? it.blanks.slice() : it.blanks,
        answer_tokens: it.answer_tokens.slice(),
      })),
    };
  }

  // Exact 1:1 mirror of SQL grading in public.wayon_submit_shared_mount.
  function gradeItemsLocally(answerKeyItems, answers, meta = {}) {
    const map = new Map();
    if (Array.isArray(answers)) {
      for (const a of answers) {
        if (a && a.id !== undefined) {
          map.set(String(a.id), Array.isArray(a.tokens) ? a.tokens.map(t => String(t ?? '')) : []);
        }
      }
    }
    const results = answerKeyItems.map(item => {
      const punctuation = cleanText(item.punctuation ?? '.', 8);
      const tpl = normalizeTemplate(item.template, item.blanks, punctuation);
      const ansTokens = Array.isArray(item.answer_tokens)
        ? item.answer_tokens.map(t => String(t ?? ''))
        : [];
      const userRaw = map.get(String(item.id)) || [];
      const userTokens = Array.from({ length: ansTokens.length }, (_, idx) => String(userRaw[idx] ?? ''));
      const lengthMatches = userRaw.length === ansTokens.length;
      const slot_correct = ansTokens.map((expected, idx) => {
        const actual = userRaw[idx] ?? '';
        return normalizeToken(actual) !== '' && normalizeToken(actual) === normalizeToken(expected);
      });
      const is_correct = lengthMatches && ansTokens.length > 0 && slot_correct.every(Boolean);
      const full_sentence = cleanText(item.full_sentence || '', 400) || buildFullSentence(tpl, ansTokens, punctuation);
      return {
        id: item.id,
        prompt: cleanText(item.prompt || '', 400),
        template: tpl,
        blanks: countBlanks(tpl),
        punctuation,
        user_tokens: userTokens,
        answer_tokens: ansTokens,
        slot_correct,
        is_correct,
        full_sentence,
        grammar_note: cleanText(item.grammar_note || '', 400),
        zh_hint: cleanText(item.zh_hint || '', 300),
        source_tag: cleanText(item.source_tag || 'TOEFL 完成句子', 80),
      };
    });
    const total_count = results.length;
    const correct_count = results.filter(r => r.is_correct).length;
    const status = (correct_count === total_count && total_count > 0) ? 'passed' : 'needs_review';
    return {
      attempt_id: 'demo-local',
      total_count,
      correct_count,
      status,
      display_ref: cleanText(meta.display_ref || '', 120),
      title: cleanText(meta.title || '', 160),
      results,
    };
  }

  // ---------- Pure Quiz State Machine ----------

  function cloneSlotMap(src) {
    const out = {};
    for (const [k, v] of Object.entries(src || {})) {
      out[k] = Array.isArray(v) ? v.slice() : [];
    }
    return out;
  }

  function createQuizState(mount, options = {}) {
    const items = Array.isArray(mount?.items) ? mount.items : [];
    const retrySubsetIds = Array.isArray(options.retrySubsetIds) && options.retrySubsetIds.length > 0
      ? options.retrySubsetIds.filter(id => items.some(it => it.id === id))
      : null;

    const slotChipIdxById = cloneSlotMap(options.seedSlotChipIdxById);
    const historyById = {};
    const activeSlotById = {};

    for (const item of items) {
      const blanks = item.blanks || countBlanks(item.template);
      const isRetried = !retrySubsetIds || retrySubsetIds.includes(item.id);
      if (isRetried || !Array.isArray(slotChipIdxById[item.id]) || slotChipIdxById[item.id].length !== blanks) {
        slotChipIdxById[item.id] = Array.from({ length: blanks }, () => null);
      }
      historyById[item.id] = [];
      activeSlotById[item.id] = firstEmptySlot(slotChipIdxById[item.id]);
    }

    return {
      code: mount?.code || '',
      items,
      activeIndex: 0,
      slotChipIdxById,
      historyById,
      activeSlotById,
      retrySubsetIds,
      retriedIdsLastRound: null,
      submittedResult: null,
      isSubmitting: false,
      submitError: '',
    };
  }

  function getActiveItems(state) {
    if (!state || !Array.isArray(state.items)) return [];
    if (!Array.isArray(state.retrySubsetIds) || !state.retrySubsetIds.length) {
      return state.items;
    }
    const allow = new Set(state.retrySubsetIds);
    return state.items.filter(it => allow.has(it.id));
  }

  function firstEmptySlot(slots) {
    if (!Array.isArray(slots)) return null;
    for (let i = 0; i < slots.length; i += 1) {
      if (slots[i] === null || slots[i] === undefined) return i;
    }
    return null;
  }

  function findNextEmptyAfter(slots, startAfter) {
    if (!Array.isArray(slots) || !slots.length) return null;
    for (let i = startAfter + 1; i < slots.length; i += 1) {
      if (slots[i] === null || slots[i] === undefined) return i;
    }
    return firstEmptySlot(slots);
  }

  function getItemById(state, itemId) {
    return (state?.items || []).find(it => it.id === itemId) || null;
  }

  function getUsedChipIndices(state, itemId) {
    const slots = state?.slotChipIdxById?.[itemId] || [];
    const set = new Set();
    for (const ci of slots) {
      if (typeof ci === 'number' && ci >= 0) set.add(ci);
    }
    return set;
  }

  function getActiveSlot(state, itemId) {
    const slots = state?.slotChipIdxById?.[itemId] || [];
    const cur = state?.activeSlotById?.[itemId];
    if (typeof cur === 'number' && cur >= 0 && cur < slots.length && (slots[cur] === null || slots[cur] === undefined)) {
      return cur;
    }
    return firstEmptySlot(slots);
  }

  function placeChip(state, itemId, chipIdx) {
    const item = getItemById(state, itemId);
    if (!item) return { state, changed: false, reason: 'missing_item' };
    if (typeof chipIdx !== 'number' || chipIdx < 0 || chipIdx >= item.chips.length) {
      return { state, changed: false, reason: 'invalid_chip' };
    }
    const used = getUsedChipIndices(state, itemId);
    if (used.has(chipIdx)) {
      return { state, changed: false, reason: 'chip_used' };
    }
    const targetSlot = getActiveSlot(state, itemId);
    if (targetSlot === null) {
      return { state, changed: false, reason: 'no_empty_slot' };
    }

    const nextSlots = state.slotChipIdxById[itemId].slice();
    nextSlots[targetSlot] = chipIdx;
    const nextHistory = (state.historyById[itemId] || []).slice();
    nextHistory.push({ blankPos: targetSlot, chipIdx });
    const nextActive = findNextEmptyAfter(nextSlots, targetSlot);

    return {
      changed: true,
      placedSlot: targetSlot,
      token: item.chips[chipIdx],
      state: {
        ...state,
        slotChipIdxById: { ...state.slotChipIdxById, [itemId]: nextSlots },
        historyById: { ...state.historyById, [itemId]: nextHistory },
        activeSlotById: { ...state.activeSlotById, [itemId]: nextActive },
        submitError: '',
      },
    };
  }

  function selectSlot(state, itemId, blankPos) {
    const item = getItemById(state, itemId);
    if (!item) return { state, changed: false, action: 'none' };
    const slots = state.slotChipIdxById[itemId] || [];
    if (typeof blankPos !== 'number' || blankPos < 0 || blankPos >= slots.length) {
      return { state, changed: false, action: 'none' };
    }

    const currentChip = slots[blankPos];
    if (typeof currentChip === 'number') {
      // Clicking a filled blank bounces its word chip cleanly back to the word bank.
      const nextSlots = slots.slice();
      nextSlots[blankPos] = null;
      const nextHistory = (state.historyById[itemId] || []).filter(h => h.blankPos !== blankPos);
      return {
        changed: true,
        action: 'bounced',
        returnedToken: item.chips[currentChip],
        state: {
          ...state,
          slotChipIdxById: { ...state.slotChipIdxById, [itemId]: nextSlots },
          historyById: { ...state.historyById, [itemId]: nextHistory },
          activeSlotById: { ...state.activeSlotById, [itemId]: blankPos },
          submitError: '',
        },
      };
    }

    return {
      changed: state.activeSlotById[itemId] !== blankPos,
      action: 'focused',
      state: {
        ...state,
        activeSlotById: { ...state.activeSlotById, [itemId]: blankPos },
      },
    };
  }

  function undoLast(state, itemId) {
    const item = getItemById(state, itemId);
    if (!item) return { state, changed: false };
    const history = state.historyById[itemId] || [];
    if (!history.length) return { state, changed: false };
    const nextHistory = history.slice(0, -1);
    const last = history[history.length - 1];
    const nextSlots = state.slotChipIdxById[itemId].slice();
    const removedIdx = nextSlots[last.blankPos];
    nextSlots[last.blankPos] = null;
    return {
      changed: true,
      returnedToken: typeof removedIdx === 'number' ? item.chips[removedIdx] : '',
      blankPos: last.blankPos,
      state: {
        ...state,
        slotChipIdxById: { ...state.slotChipIdxById, [itemId]: nextSlots },
        historyById: { ...state.historyById, [itemId]: nextHistory },
        activeSlotById: { ...state.activeSlotById, [itemId]: last.blankPos },
        submitError: '',
      },
    };
  }

  function clearItem(state, itemId) {
    const item = getItemById(state, itemId);
    if (!item) return { state, changed: false };
    const slots = state.slotChipIdxById[itemId] || [];
    const hadAny = slots.some(ci => typeof ci === 'number');
    if (!hadAny) return { state, changed: false };
    const nextSlots = Array.from({ length: slots.length }, () => null);
    return {
      changed: true,
      state: {
        ...state,
        slotChipIdxById: { ...state.slotChipIdxById, [itemId]: nextSlots },
        historyById: { ...state.historyById, [itemId]: [] },
        activeSlotById: { ...state.activeSlotById, [itemId]: 0 },
        submitError: '',
      },
    };
  }

  function isItemComplete(state, item) {
    if (!item) return false;
    const slots = state?.slotChipIdxById?.[item.id] || [];
    return slots.length > 0 && slots.every(ci => typeof ci === 'number' && ci >= 0);
  }

  function getItemFillStats(state, item) {
    const slots = state?.slotChipIdxById?.[item?.id] || [];
    const filled = slots.filter(ci => typeof ci === 'number' && ci >= 0).length;
    return { filled, total: slots.length };
  }

  function getBatchProgress(state) {
    const activeItems = getActiveItems(state);
    let totalBlanks = 0;
    let filledBlanks = 0;
    let completedItems = 0;
    let firstIncompleteIndex = -1;

    activeItems.forEach((item, idx) => {
      const { filled, total } = getItemFillStats(state, item);
      totalBlanks += total;
      filledBlanks += filled;
      if (total > 0 && filled === total) {
        completedItems += 1;
      } else if (firstIncompleteIndex === -1) {
        firstIncompleteIndex = idx;
      }
    });

    return {
      totalItems: activeItems.length,
      completedItems,
      totalBlanks,
      filledBlanks,
      firstIncompleteIndex,
      allFilled: activeItems.length > 0 && firstIncompleteIndex === -1,
    };
  }

  function buildSubmitPayload(state) {
    const p_answers = (state?.items || []).map(item => {
      const slots = state.slotChipIdxById[item.id] || [];
      const tokens = slots.map(ci => (typeof ci === 'number' && item.chips[ci] !== undefined ? item.chips[ci] : ''));
      return { id: item.id, tokens };
    });
    return {
      p_code: state?.code || '',
      p_answers,
    };
  }

  function startRetryWrong(mount, previousState, result) {
    const wrongIds = (result?.results || [])
      .filter(r => !r.is_correct)
      .map(r => String(r.id));
    if (!wrongIds.length) {
      return startRestartAll(mount);
    }
    return createQuizState(mount, {
      retrySubsetIds: wrongIds,
      seedSlotChipIdxById: previousState?.slotChipIdxById || {},
    });
  }

  function startRestartAll(mount) {
    return createQuizState(mount);
  }

  // ---------- Supabase Anon RPC Client ----------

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

  async function fetchSharedMountByCode(code, fetchFn = globalThis.fetch) {
    if (!VALID_CODE_RE.test(String(code || '').trim())) {
      const err = new Error('INVALID_CODE');
      err.code = 'INVALID_CODE';
      throw err;
    }
    const cleanCode = String(code).trim();
    const cfg = await loadPublicConfig(fetchFn);
    const endpoint = cfg.url + '/rest/v1/rpc/wayon_get_shared_mount';
    const res = await fetchFn(endpoint, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'apikey': cfg.key,
        'Authorization': 'Bearer ' + cfg.key,
      },
      body: JSON.stringify({ p_code: cleanCode }),
    });
    if (!res.ok) {
      const err = new Error('HTTP ' + res.status);
      err.status = res.status;
      throw err;
    }
    const data = await res.json();
    if (!data || typeof data !== 'object') {
      return null;
    }
    return sanitizeSharedMount(data, cleanCode);
  }

  async function submitSharedMountByCode(code, answers, fetchFn = globalThis.fetch) {
    const cleanCode = String(code || '').trim();
    if (!VALID_CODE_RE.test(cleanCode)) {
      const err = new Error('INVALID_CODE');
      err.code = 'INVALID_CODE';
      throw err;
    }
    const cfg = await loadPublicConfig(fetchFn);
    const endpoint = cfg.url + '/rest/v1/rpc/wayon_submit_shared_mount';
    const res = await fetchFn(endpoint, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'apikey': cfg.key,
        'Authorization': 'Bearer ' + cfg.key,
      },
      body: JSON.stringify({ p_code: cleanCode, p_answers: answers }),
    });
    if (!res.ok) {
      const err = new Error('HTTP ' + res.status);
      err.status = res.status;
      throw err;
    }
    const data = await res.json();
    if (!data || typeof data !== 'object' || !Array.isArray(data.results)) {
      throw new Error('MALFORMED_RESULT');
    }
    // Strip any stray PII fields defensibly before returning.
    return {
      attempt_id: cleanText(data.attempt_id || '', 80),
      total_count: Number(data.total_count) || data.results.length,
      correct_count: Number(data.correct_count) || 0,
      status: data.status === 'passed' ? 'passed' : 'needs_review',
      display_ref: cleanText(data.display_ref || '', 120),
      title: cleanText(data.title || '', 160),
      results: data.results.map((r, idx) => {
        const answerTokens = Array.isArray(r?.answer_tokens) ? r.answer_tokens.map(t => cleanText(t, 120)) : [];
        const punctuation = cleanText(r?.punctuation ?? '.', 8);
        const tpl = normalizeTemplate(r?.template, parseBlanksCount(r?.blanks) || answerTokens.length, punctuation);
        return {
          id: cleanText(r?.id || `q${idx + 1}`, 64),
          prompt: cleanText(r?.prompt || '', 400),
          template: tpl,
          blanks: countBlanks(tpl),
          punctuation,
          user_tokens: Array.isArray(r?.user_tokens) ? r.user_tokens.map(t => cleanText(t, 120)) : [],
          answer_tokens: answerTokens,
          slot_correct: Array.isArray(r?.slot_correct) ? r.slot_correct.map(Boolean) : [],
          is_correct: Boolean(r?.is_correct),
          full_sentence: cleanText(r?.full_sentence || '', 400),
          grammar_note: cleanText(r?.grammar_note || '', 400),
          zh_hint: cleanText(r?.zh_hint || '', 300),
          source_tag: cleanText(r?.source_tag || 'TOEFL 完成句子', 80),
        };
      }),
    };
  }

  // Export pure helpers immediately for Node unit tests & inspection.
  globalThis.wayonMountQuiz = {
    STORAGE_KEYS,
    DEFAULT_PUBLIC_CONFIG,
    VALID_CODE_RE,
    DEMO_SINGLE_MOUNT,
    DEMO_MULTI_MOUNT,
    resolveQueryParams,
    shuffleChipsDeterministic,
    normalizeTemplate,
    blankSlotIndices,
    countBlanks,
    buildFullSentence,
    sanitizeSharedMount,
    buildDemoBundle,
    gradeItemsLocally,
    createQuizState,
    getActiveItems,
    getUsedChipIndices,
    getActiveSlot,
    placeChip,
    selectSlot,
    undoLast,
    clearItem,
    isItemComplete,
    getItemFillStats,
    getBatchProgress,
    buildSubmitPayload,
    startRetryWrong,
    startRestartAll,
    loadPublicConfig,
    fetchSharedMountByCode,
    submitSharedMountByCode,
  };

  // ---------- Browser Runtime ----------
  if (typeof document === 'undefined' || !document.getElementById('quiz-root')) {
    return;
  }

  const els = {
    headerBrandLabel: document.getElementById('header-brand-label'),
    headerRefPill: document.getElementById('header-ref-pill'),
    headerProgressPill: document.getElementById('header-progress-pill'),
    themeBtn: document.getElementById('theme-toggle-btn'),
    loadingState: document.getElementById('loading-state'),
    errorState: document.getElementById('error-state'),
    errorTitle: document.getElementById('error-title'),
    errorMessage: document.getElementById('error-message'),
    retryLoadBtn: document.getElementById('retry-load-btn'),
    quizRoot: document.getElementById('quiz-root'),
    heroRefPill: document.getElementById('hero-ref-pill'),
    heroTypePill: document.getElementById('hero-type-pill'),
    heroDemoPill: document.getElementById('hero-demo-pill'),
    heroRetryPill: document.getElementById('hero-retry-pill'),
    quizTitle: document.getElementById('quiz-title'),
    quizSubtitle: document.getElementById('quiz-subtitle'),
    questionNavWrap: document.getElementById('question-nav-wrap'),
    questionNav: document.getElementById('question-nav'),
    quizStage: document.getElementById('quiz-stage'),
    printAllStage: document.getElementById('print-all-stage'),
    submitErrorBanner: document.getElementById('submit-error-banner'),
    submitErrorText: document.getElementById('submit-error-text'),
    submitRetryBtn: document.getElementById('submit-retry-btn'),
    resultStage: document.getElementById('result-stage'),
    recitationStage: document.getElementById('recitation-stage'),
    actionDock: document.getElementById('action-dock'),
    dockStatusMain: document.getElementById('dock-status-main'),
    dockStatusSub: document.getElementById('dock-status-sub'),
    dockJumpBtn: document.getElementById('dock-jump-btn'),
    dockSubmitBtn: document.getElementById('dock-submit-btn'),
    toast: document.getElementById('toast'),
    liveStatus: document.getElementById('live-status'),
  };

  let toastTimer = null;
  let runtime = {
    params: resolveQueryParams(window.location?.search || ''),
    mount: null,
    demoAnswerKey: null,
    quizState: null,
    reciteChecked: new Set(),
    kbdBuffer: '',
    kbdMatchOffset: 0,
    kbdTimer: null,
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = String(msg || '');
    els.toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (els.toast) els.toast.hidden = true;
    }, 2100);
  }

  function announce(msg) {
    if (!els.liveStatus) return;
    els.liveStatus.textContent = '';
    setTimeout(() => {
      if (els.liveStatus) els.liveStatus.textContent = String(msg || '');
    }, 20);
  }

  function setDockVisible(visible) {
    if (els.actionDock) els.actionDock.hidden = !visible;
    document.body.classList.toggle('no-dock', !visible);
  }

  // Two-state color-scheme toggle matching modern-web-guidance dark-mode-toggle.
  function applyThemeMeta(scheme) {
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (scheme === 'light' || scheme === 'dark') {
      if (meta) meta.content = scheme;
      document.documentElement.setAttribute('data-theme', scheme);
    } else {
      if (meta) meta.content = 'light dark';
      document.documentElement.removeAttribute('data-theme');
    }
  }

  function getSystemScheme() {
    try {
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  }

  function toggleTheme() {
    const stored = safeStorageGet(STORAGE_KEYS.theme);
    const system = getSystemScheme();
    const rendered = (stored === 'light' || stored === 'dark') ? stored : system;
    const target = rendered === 'dark' ? 'light' : 'dark';
    if (target === system) {
      safeStorageSet(STORAGE_KEYS.theme, null);
      applyThemeMeta(null);
    } else {
      safeStorageSet(STORAGE_KEYS.theme, target);
      applyThemeMeta(target);
    }
  }

  window.addEventListener?.('storage', (e) => {
    if (e.key === STORAGE_KEYS.theme) {
      const next = (e.newValue === 'light' || e.newValue === 'dark') ? e.newValue : null;
      applyThemeMeta(next);
    }
  });

  function showError(title, message, allowRetry) {
    els.loadingState.hidden = true;
    els.quizRoot.hidden = true;
    setDockVisible(false);
    els.errorTitle.textContent = title;
    els.errorMessage.textContent = message;
    els.retryLoadBtn.hidden = !allowRetry;
    els.errorState.hidden = false;
  }

  function createChevronSvg() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'hint-chevron');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2.2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'm9 18 6-6-6-6');
    svg.appendChild(path);
    return svg;
  }

  function renderHeaderAndHero(mount, extraProgressText) {
    const typeLabel = MOUNT_TYPE_LABELS[mount.mount_type] || '专项练习';
    document.title = `${mount.title} · Wayon`;
    els.headerBrandLabel.textContent = typeLabel;
    els.quizTitle.textContent = mount.title;
    els.heroTypePill.textContent = typeLabel;

    if (mount.display_ref) {
      els.headerRefPill.textContent = mount.display_ref;
      els.headerRefPill.hidden = false;
      els.heroRefPill.textContent = mount.display_ref;
      els.heroRefPill.hidden = false;
    } else {
      els.headerRefPill.hidden = true;
      els.heroRefPill.hidden = true;
    }

    els.heroDemoPill.hidden = !runtime.params.demo;

    if (extraProgressText) {
      els.headerProgressPill.textContent = extraProgressText;
      els.headerProgressPill.hidden = false;
    } else {
      els.headerProgressPill.hidden = true;
    }
  }

  function renderQuestionNav(state, activeItems) {
    if (activeItems.length <= 1) {
      els.questionNavWrap.hidden = true;
      els.questionNav.replaceChildren();
      return;
    }
    els.questionNavWrap.hidden = false;
    const frag = document.createDocumentFragment();
    activeItems.forEach((item, idx) => {
      const li = el('li', 'q-nav-item');
      const done = isItemComplete(state, item);
      const btn = el('button', `q-nav-btn${done ? ' is-complete' : ''}`);
      btn.type = 'button';
      if (idx === state.activeIndex) {
        btn.setAttribute('aria-current', 'step');
      }
      const dot = el('span', 'q-nav-dot');
      dot.setAttribute('aria-hidden', 'true');
      btn.appendChild(dot);
      btn.appendChild(document.createTextNode(`${idx + 1}`));
      btn.setAttribute('aria-label', `第 ${idx + 1} 题${done ? '（已填完）' : '（未填完）'}`);
      btn.addEventListener('click', () => {
        if (!runtime.quizState || runtime.quizState.activeIndex === idx) return;
        runtime.quizState = { ...runtime.quizState, activeIndex: idx };
        renderSentenceQuiz(true);
      });
      li.appendChild(btn);
      frag.appendChild(li);
    });
    els.questionNav.replaceChildren(frag);
  }

  function renderSentenceFrame(state, item) {
    const frame = el('div', 'sentence-frame');
    frame.setAttribute('lang', 'en');
    frame.setAttribute('role', 'group');
    frame.setAttribute('aria-label', '目标句子填空区');

    const slots = state.slotChipIdxById[item.id] || [];
    const activeSlot = getActiveSlot(state, item.id);
    const tpl = item.template;
    let bi = 0;

    const buildSlotButton = (blankIdx) => {
      const placedIdx = slots[blankIdx];
      const isFilled = typeof placedIdx === 'number' && placedIdx >= 0;
      const isActive = !isFilled && blankIdx === activeSlot;
      const btn = el('button', `slot-btn${isFilled ? ' is-filled' : ''}${isActive ? ' is-active' : ''}`);
      btn.type = 'button';
      btn.dataset.blankIndex = String(blankIdx);

      if (isFilled) {
        btn.textContent = item.chips[placedIdx] || '';
        btn.setAttribute('aria-label', `第 ${blankIdx + 1} 空已填 ${item.chips[placedIdx]}，点击退回词块`);
      } else {
        const placeholder = el('span', 'slot-placeholder', '_____');
        placeholder.setAttribute('aria-hidden', 'true');
        btn.appendChild(placeholder);
        btn.setAttribute('aria-label', `第 ${blankIdx + 1} 个空格${isActive ? '（当前待填）' : '（点击选中）'}`);
        if (isActive) btn.setAttribute('aria-current', 'true');
      }

      btn.addEventListener('click', () => {
        const res = selectSlot(runtime.quizState, item.id, blankIdx);
        runtime.quizState = res.state;
        if (res.action === 'bounced') {
          announce(`已退回词块 ${res.returnedToken}`);
        } else if (res.action === 'focused') {
          announce(`已选中第 ${blankIdx + 1} 个空格`);
        }
        renderSentenceQuiz(false);
      });
      return btn;
    };

    for (let i = 0; i < tpl.length; i += 1) {
      const isLast = i === tpl.length - 1;
      const chunk = tpl[i];
      if (chunk === null) {
        const slotBtn = buildSlotButton(bi);
        bi += 1;
        if (isLast && item.punctuation) {
          const tail = el('span', 'slot-tail-group');
          tail.appendChild(slotBtn);
          const punct = el('span', 'slot-punct', item.punctuation);
          punct.setAttribute('aria-hidden', 'true');
          tail.appendChild(punct);
          frame.appendChild(tail);
        } else {
          frame.appendChild(slotBtn);
        }
      } else {
        const fixedEl = el('span', 'slot-fixed', chunk);
        if (isLast && item.punctuation) {
          const tail = el('span', 'slot-tail-group');
          tail.appendChild(fixedEl);
          const punct = el('span', 'slot-punct', item.punctuation);
          punct.setAttribute('aria-hidden', 'true');
          tail.appendChild(punct);
          frame.appendChild(tail);
        } else {
          frame.appendChild(fixedEl);
        }
      }
    }

    return frame;
  }

  function renderSentenceQuiz(animateEnter = false) {
    const mount = runtime.mount;
    const state = runtime.quizState;
    if (!mount || !state) return;

    const activeItems = getActiveItems(state);
    if (!activeItems.length) return;
    const clampedIdx = Math.max(0, Math.min(activeItems.length - 1, state.activeIndex));
    if (clampedIdx !== state.activeIndex) {
      state.activeIndex = clampedIdx;
    }
    const item = activeItems[clampedIdx];
    const progress = getBatchProgress(state);
    const { filled, total } = getItemFillStats(state, item);

    const headerProgress = activeItems.length === 1
      ? `已填 ${progress.filledBlanks} / ${progress.totalBlanks}`
      : `${clampedIdx + 1} / ${activeItems.length}`;
    renderHeaderAndHero(mount, headerProgress);
    els.heroRetryPill.hidden = !state.retrySubsetIds;
    els.quizSubtitle.textContent = state.retrySubsetIds
      ? `当前仅订正错题（共 ${activeItems.length} 题），提交后自动更新完整成绩。`
      : '轻触词块填入空格 · 点击已填空格退回重排 · 支持键盘 Backspace 撤回';

    els.resultStage.hidden = true;
    els.recitationStage.hidden = true;
    els.quizStage.hidden = false;
    setDockVisible(true);

    if (state.submitError) {
      els.submitErrorText.textContent = state.submitError;
      els.submitErrorBanner.hidden = false;
    } else {
      els.submitErrorBanner.hidden = true;
    }

    renderQuestionNav(state, activeItems);

    const card = el('div', `question-card${animateEnter ? ' is-entering' : ''}`);
    card.dataset.questionId = item.id;

    // Question header
    const qHeader = el('div', 'q-header');
    const qLeft = el('div', 'q-header-left');
    qLeft.appendChild(el('span', 'q-index-badge', `Q${clampedIdx + 1}`));
    if (item.source_tag) {
      qLeft.appendChild(el('span', 'q-source-tag', item.source_tag));
    }
    qHeader.appendChild(qLeft);
    const fillBadge = el(
      'span',
      `q-fill-counter${filled === total && total > 0 ? ' is-done' : ''}`,
      filled === total && total > 0 ? `已填满 (${filled}/${total})` : `已填 ${filled} / ${total} 空`
    );
    qHeader.appendChild(fillBadge);
    card.appendChild(qHeader);

    // Context prompt speech bubble + optional collapsible zh_hint
    const bubble = el('div', 'prompt-bubble');
    bubble.appendChild(el('div', 'prompt-label', 'Context'));
    const promptText = el('p', 'prompt-text', item.prompt || 'Arrange the words to complete the sentence.');
    promptText.setAttribute('lang', 'en');
    bubble.appendChild(promptText);

    if (item.zh_hint) {
      const details = el('details', 'hint-disclosure');
      const summary = el('summary', 'hint-summary');
      summary.appendChild(createChevronSvg());
      summary.appendChild(document.createTextNode('中文提示'));
      details.appendChild(summary);
      details.appendChild(el('p', 'hint-body', item.zh_hint));
      bubble.appendChild(details);
    }
    card.appendChild(bubble);

    // Sentence frame
    const frameSection = el('div', 'frame-section');
    frameSection.appendChild(el('div', 'section-label', '完成句子'));
    frameSection.appendChild(renderSentenceFrame(state, item));
    card.appendChild(frameSection);

    // Word bank
    const bankSection = el('div', 'bank-section');
    const bankHead = el('div', 'bank-head');
    bankHead.appendChild(el('div', 'section-label', '备选词块'));

    const actions = el('div', 'bank-actions');
    const hasHistory = (state.historyById[item.id] || []).length > 0;
    const undoBtn = el('button', 'ghost-btn', '撤回一步');
    undoBtn.type = 'button';
    undoBtn.disabled = !hasHistory;
    undoBtn.addEventListener('click', () => handleUndo(item.id));
    actions.appendChild(undoBtn);

    const clearBtn = el('button', 'ghost-btn', '清空本句');
    clearBtn.type = 'button';
    clearBtn.disabled = filled === 0;
    clearBtn.addEventListener('click', () => {
      const res = clearItem(runtime.quizState, item.id);
      if (!res.changed) return;
      runtime.quizState = res.state;
      announce('已清空本句所有空格');
      renderSentenceQuiz(false);
    });
    actions.appendChild(clearBtn);
    bankHead.appendChild(actions);
    bankSection.appendChild(bankHead);

    const bank = el('div', 'word-bank');
    bank.setAttribute('lang', 'en');
    bank.setAttribute('role', 'group');
    bank.setAttribute('aria-label', '备选词块');
    const usedSet = getUsedChipIndices(state, item.id);
    const allSlotsFull = getActiveSlot(state, item.id) === null;

    item.chips.forEach((chipText, chipIdx) => {
      const isUsed = usedSet.has(chipIdx);
      const chipBtn = el('button', `chip-btn${isUsed ? ' is-used' : ''}`, chipText);
      chipBtn.type = 'button';
      chipBtn.disabled = isUsed || allSlotsFull;
      chipBtn.dataset.chipIndex = String(chipIdx);
      chipBtn.setAttribute('aria-pressed', isUsed ? 'true' : 'false');
      if (isUsed) {
        chipBtn.setAttribute('aria-label', `${chipText}（已填入）`);
      } else {
        chipBtn.addEventListener('click', () => {
          const res = placeChip(runtime.quizState, item.id, chipIdx);
          if (!res.changed) return;
          runtime.quizState = res.state;
          announce(`已填入第 ${res.placedSlot + 1} 空：${res.token}`);
          renderSentenceQuiz(false);
        });
      }
      bank.appendChild(chipBtn);
    });
    bankSection.appendChild(bank);

    const kbdBar = el('div', 'kbd-type-bar');
    kbdBar.id = 'kbd-type-bar';
    kbdBar.hidden = true;
    bankSection.appendChild(kbdBar);

    card.appendChild(bankSection);

    // Multi-question prev/next footer inside card
    if (activeItems.length > 1) {
      const footerNav = el('div', 'q-footer-nav');
      const prevBtn = el('button', 'secondary-btn', '上一题');
      prevBtn.type = 'button';
      prevBtn.disabled = clampedIdx === 0;
      prevBtn.addEventListener('click', () => {
        clearKbdBuffer();
        runtime.quizState = { ...runtime.quizState, activeIndex: clampedIdx - 1 };
        renderSentenceQuiz(true);
      });

      const nextBtn = el('button', 'secondary-btn', '下一题');
      nextBtn.type = 'button';
      nextBtn.disabled = clampedIdx >= activeItems.length - 1;
      nextBtn.addEventListener('click', () => {
        clearKbdBuffer();
        runtime.quizState = { ...runtime.quizState, activeIndex: clampedIdx + 1 };
        renderSentenceQuiz(true);
      });

      footerNav.appendChild(prevBtn);
      footerNav.appendChild(nextBtn);
      card.appendChild(footerNav);
    }

    els.quizStage.replaceChildren(card);
    clearKbdBuffer();
    renderPrintAllQuestions();

    // Sticky action dock update
    if (activeItems.length === 1) {
      els.dockStatusMain.textContent = `已填 ${progress.filledBlanks} / ${progress.totalBlanks} 空`;
      els.dockStatusSub.textContent = progress.allFilled
        ? '全部空格已填好，点击提交判分'
        : `还剩 ${progress.totalBlanks - progress.filledBlanks} 个空未填`;
      els.dockJumpBtn.hidden = true;
    } else {
      els.dockStatusMain.textContent = `已完成 ${progress.completedItems} / ${progress.totalItems} 题`;
      if (progress.allFilled) {
        els.dockStatusSub.textContent = `共 ${progress.totalBlanks} 个空已全部填完`;
        els.dockJumpBtn.hidden = true;
      } else {
        const missNum = progress.firstIncompleteIndex + 1;
        els.dockStatusSub.textContent = `第 ${missNum} 题还有空格未填`;
        if (progress.firstIncompleteIndex !== clampedIdx) {
          els.dockJumpBtn.textContent = `前往第 ${missNum} 题`;
          els.dockJumpBtn.hidden = false;
        } else {
          els.dockJumpBtn.hidden = true;
        }
      }
    }

    els.dockSubmitBtn.disabled = !progress.allFilled || state.isSubmitting;
    els.dockSubmitBtn.textContent = state.isSubmitting ? '正在判分…' : '提交判分';
  }

  function handleUndo(itemId) {
    if (!runtime.quizState) return;
    const res = undoLast(runtime.quizState, itemId);
    if (!res.changed) return;
    runtime.quizState = res.state;
    announce(`已撤回 ${res.returnedToken || '上一步'}`);
    renderSentenceQuiz(false);
  }

  async function handleSubmit() {
    const state = runtime.quizState;
    const mount = runtime.mount;
    if (!state || !mount || state.isSubmitting) return;
    const progress = getBatchProgress(state);
    if (!progress.allFilled) {
      if (progress.firstIncompleteIndex >= 0) {
        runtime.quizState = { ...state, activeIndex: progress.firstIncompleteIndex };
        renderSentenceQuiz(true);
        showToast(`第 ${progress.firstIncompleteIndex + 1} 题还有空格未填`);
      }
      return;
    }

    const retriedIds = state.retrySubsetIds ? new Set(state.retrySubsetIds) : null;
    runtime.quizState = { ...state, isSubmitting: true, submitError: '' };
    renderSentenceQuiz(false);

    const { p_code, p_answers } = buildSubmitPayload(runtime.quizState);

    try {
      let result;
      if (runtime.params.demo && runtime.demoAnswerKey) {
        result = gradeItemsLocally(runtime.demoAnswerKey, p_answers, {
          display_ref: mount.display_ref,
          title: mount.title,
        });
      } else {
        result = await submitSharedMountByCode(p_code, p_answers);
      }

      runtime.quizState = {
        ...runtime.quizState,
        isSubmitting: false,
        submitError: '',
        submittedResult: result,
        retriedIdsLastRound: retriedIds,
      };
      renderResultView(result);
    } catch (err) {
      console.error('Submit failed:', err);
      runtime.quizState = {
        ...runtime.quizState,
        isSubmitting: false,
        submitError: '网络波动或服务暂不可用，答案已完整保留，请点击重试。',
      };
      renderSentenceQuiz(false);
      showToast('提交失败，请重试');
    }
  }

  function renderGradedSentenceLine(result, mode) {
    const line = el('div', 'review-sentence');
    line.setAttribute('lang', 'en');
    const tpl = result.template || [];
    const tokens = mode === 'answer' ? result.answer_tokens : result.user_tokens;
    let bi = 0;

    for (let i = 0; i < tpl.length; i += 1) {
      const chunk = tpl[i];
      if (chunk === null) {
        const text = String(tokens[bi] ?? '').trim();
        let cls = 'rev-slot';
        let srText = '';
        if (mode === 'answer') {
          cls += ' is-answer';
        } else if (!text) {
          cls += ' is-empty';
          srText = '（未填）';
        } else if (result.slot_correct[bi]) {
          cls += ' is-right';
          srText = '（正确）';
        } else {
          cls += ' is-wrong';
          srText = '（有误）';
        }
        const span = el('span', cls, text || '_____');
        if (srText) {
          span.appendChild(el('span', 'visually-hidden', srText));
        }
        line.appendChild(span);
        bi += 1;
      } else {
        line.appendChild(el('span', 'rev-fixed', chunk));
      }
    }
    if (result.punctuation) {
      line.appendChild(el('span', 'rev-punct', result.punctuation));
    }
    return line;
  }

  function renderResultView(result) {
    const mount = runtime.mount;
    const state = runtime.quizState;
    if (!mount || !result) return;

    const total = result.total_count;
    const correct = result.correct_count;
    const wrongCount = Math.max(0, total - correct);
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
    const tierClass = correct === total && total > 0
      ? 'is-passed'
      : (correct > 0 ? 'is-partial' : 'is-zero');

    renderHeaderAndHero(mount, `得分 ${correct} / ${total}`);
    els.heroRetryPill.hidden = true;
    els.quizSubtitle.textContent = wrongCount > 0
      ? '对照下方红绿标记订正错题，点击「只重做错题」即可快速巩固。'
      : '全部空格拼装正确，干得漂亮！';

    els.questionNavWrap.hidden = true;
    els.quizStage.hidden = true;
    if (els.printAllStage) els.printAllStage.replaceChildren();
    els.submitErrorBanner.hidden = true;
    els.recitationStage.hidden = true;
    els.resultStage.hidden = false;
    setDockVisible(false);

    const frag = document.createDocumentFragment();

    // Banner
    const banner = el('div', `result-banner ${tierClass}`);
    const ring = el('div', 'score-ring');
    ring.setAttribute('aria-hidden', 'true');
    ring.appendChild(el('span', 'score-ring-value', `${pct}%`));
    ring.appendChild(el('span', 'score-ring-label', correct === total ? '满分' : `${correct}/${total}`));
    banner.appendChild(ring);

    const summaryBody = el('div', 'result-summary-body');
    const headingText = correct === total && total > 0
      ? `全对！${correct} / ${total}`
      : `得分 ${correct} / ${total}`;
    summaryBody.appendChild(el('h2', 'result-heading', headingText));
    const syncNote = runtime.params.demo
      ? '当前为离线预览模式，成绩仅在本地计算，不会同步到工作台。'
      : '成绩已自动同步回老师工作台';
    summaryBody.appendChild(el('p', 'result-sync-note', syncNote));
    banner.appendChild(summaryBody);

    const actions = el('div', 'result-actions');
    if (wrongCount > 0) {
      const retryWrongBtn = el('button', 'primary-btn', `只重做错题 (${wrongCount})`);
      retryWrongBtn.type = 'button';
      retryWrongBtn.addEventListener('click', () => {
        runtime.quizState = startRetryWrong(mount, state, result);
        renderSentenceQuiz(true);
        els.quizTitle.focus?.();
      });
      actions.appendChild(retryWrongBtn);
    }
    const restartBtn = el('button', wrongCount > 0 ? 'secondary-btn' : 'primary-btn', '全部重练');
    restartBtn.type = 'button';
    restartBtn.addEventListener('click', () => {
      runtime.quizState = startRestartAll(mount);
      renderSentenceQuiz(true);
      els.quizTitle.focus?.();
    });
    actions.appendChild(restartBtn);
    banner.appendChild(actions);
    frag.appendChild(banner);

    // Per-question comparison list
    const list = el('ol', 'review-list');
    const retriedSet = state?.retriedIdsLastRound || null;

    result.results.forEach((item, idx) => {
      const li = el('li', `review-card ${item.is_correct ? 'is-right' : 'is-wrong'}`);
      const head = el('div', 'review-head');
      const left = el('div', 'review-head-left');
      left.appendChild(el('span', 'q-index-badge', `Q${idx + 1}`));
      if (item.source_tag) left.appendChild(el('span', 'q-source-tag', item.source_tag));
      if (retriedSet && retriedSet.has(item.id)) {
        left.appendChild(el('span', 'status-badge is-retried', '本次订正'));
      }
      head.appendChild(left);
      head.appendChild(el('span', `status-badge ${item.is_correct ? 'is-right' : 'is-wrong'}`, item.is_correct ? '完全正确' : '需订正'));
      li.appendChild(head);

      if (item.prompt) {
        const p = el('p', 'review-prompt', item.prompt);
        p.setAttribute('lang', 'en');
        li.appendChild(p);
      }

      const yourRow = el('div', 'review-row');
      yourRow.appendChild(el('div', 'review-row-label', '你的答案'));
      yourRow.appendChild(renderGradedSentenceLine(item, 'user'));
      li.appendChild(yourRow);

      if (!item.is_correct) {
        const ansRow = el('div', 'review-row');
        ansRow.appendChild(el('div', 'review-row-label', '正确答案'));
        ansRow.appendChild(renderGradedSentenceLine(item, 'answer'));
        li.appendChild(ansRow);
      }

      if (item.grammar_note) {
        const noteBox = el('div', 'grammar-note-box');
        noteBox.appendChild(el('strong', '', '结构解析：'));
        noteBox.appendChild(document.createTextNode(item.grammar_note));
        li.appendChild(noteBox);
      }

      if (item.zh_hint && !item.is_correct) {
        li.appendChild(el('p', 'review-zh-hint', `提示：${item.zh_hint}`));
      }

      list.appendChild(li);
    });

    frag.appendChild(list);
    els.resultStage.replaceChildren(frag);
    announce(`判分完成，${headingText}`);
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  }

  // Non-sentence_build (recitation / note / vocab_batch) read-and-check view
  function loadReciteChecks(code) {
    try {
      const raw = safeStorageGet(STORAGE_KEYS.checkPrefix + code);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
    } catch {
      return new Set();
    }
  }

  function saveReciteChecks(code, set) {
    safeStorageSet(STORAGE_KEYS.checkPrefix + code, JSON.stringify([...set]));
  }

  function renderRecitationView() {
    const mount = runtime.mount;
    if (!mount) return;
    const total = mount.items.length;
    const checked = runtime.reciteChecked.size;

    renderHeaderAndHero(mount, `已核对 ${checked} / ${total}`);
    els.heroRetryPill.hidden = true;
    els.quizSubtitle.textContent = '逐条朗读或默念核对，勾选已掌握条目（进度保存在当前设备）。';
    els.questionNavWrap.hidden = true;
    els.quizStage.hidden = true;
    if (els.printAllStage) els.printAllStage.replaceChildren();
    els.resultStage.hidden = true;
    els.submitErrorBanner.hidden = true;
    els.recitationStage.hidden = false;
    setDockVisible(false);

    const card = el('div', 'recitation-card');
    const toolbar = el('div', 'recitation-toolbar');
    toolbar.appendChild(el('span', `q-fill-counter${checked === total && total > 0 ? ' is-done' : ''}`, checked === total ? `全部完成 (${checked}/${total})` : `已完成 ${checked} / ${total} 项`));

    const resetBtn = el('button', 'ghost-btn', '重置勾选');
    resetBtn.type = 'button';
    resetBtn.disabled = checked === 0;
    resetBtn.addEventListener('click', () => {
      runtime.reciteChecked = new Set();
      saveReciteChecks(mount.code, runtime.reciteChecked);
      renderRecitationView();
    });
    toolbar.appendChild(resetBtn);
    card.appendChild(toolbar);

    const ul = el('ul', 'recitation-list');
    mount.items.forEach((item, idx) => {
      const isChecked = runtime.reciteChecked.has(item.id);
      const li = el('li', `recitation-item${isChecked ? ' is-checked' : ''}`);
      const cbId = `recite-cb-${idx}`;
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.id = cbId;
      cb.className = 'recitation-checkbox';
      cb.checked = isChecked;
      cb.addEventListener('change', () => {
        if (cb.checked) runtime.reciteChecked.add(item.id);
        else runtime.reciteChecked.delete(item.id);
        saveReciteChecks(mount.code, runtime.reciteChecked);
        renderRecitationView();
      });

      const label = el('label', 'recitation-item-label');
      label.setAttribute('for', cbId);
      label.appendChild(el('span', 'recitation-item-main', item.title));
      if (item.detail) {
        label.appendChild(el('span', 'recitation-item-sub', item.detail));
      }
      if (item.hint) {
        label.appendChild(el('span', 'review-zh-hint', item.hint));
      }

      li.appendChild(cb);
      li.appendChild(label);
      ul.appendChild(li);
    });
    card.appendChild(ul);

    els.recitationStage.replaceChildren(card);
  }

  async function boot() {
    runtime.params = resolveQueryParams(window.location?.search || '');
    els.errorState.hidden = true;
    els.quizRoot.hidden = true;
    els.loadingState.hidden = false;
    setDockVisible(false);

    if (runtime.params.demo) {
      const bundle = buildDemoBundle(runtime.params.demoMode);
      runtime.mount = bundle.mount;
      runtime.demoAnswerKey = bundle.answerKey;
      runtime.quizState = createQuizState(bundle.mount);
      els.loadingState.hidden = true;
      els.quizRoot.hidden = false;
      renderSentenceQuiz(true);
      return;
    }

    if (!runtime.params.validCode) {
      showError(
        '链接无效',
        '当前练习链接缺少有效的访问码，请联系老师重新发送最新链接。',
        false
      );
      return;
    }

    try {
      const mount = await fetchSharedMountByCode(runtime.params.code);
      if (!mount) {
        showError(
          '练习链接已失效',
          '该练习可能已归档或链接已过期，请联系老师获取新的练习链接。',
          false
        );
        return;
      }
      runtime.mount = mount;
      runtime.demoAnswerKey = null;
      els.loadingState.hidden = true;
      els.quizRoot.hidden = false;

      if (mount.mount_type === 'sentence_build') {
        runtime.quizState = createQuizState(mount);
        renderSentenceQuiz(true);
      } else {
        runtime.reciteChecked = loadReciteChecks(mount.code);
        renderRecitationView();
      }
    } catch (err) {
      console.error('Failed to load shared mount:', err);
      const isNotFound = err && (err.status === 404 || err.code === 'INVALID_CODE');
      if (isNotFound) {
        showError(
          '练习链接已失效',
          '未找到对应的练习内容，请联系老师核对或重新生成链接。',
          false
        );
      } else {
        showError(
          '加载失败',
          '网络连接异常或服务暂时繁忙，请检查网络后点击重试。',
          true
        );
      }
    }
  }

  function renderPrintAllQuestions() {
    if (!els.printAllStage) return;
    const state = runtime.quizState;
    if (!state || !runtime.mount || runtime.mount.mount_type !== 'sentence_build' || state.submittedResult) {
      els.printAllStage.replaceChildren();
      return;
    }
    const activeItems = getActiveItems(state);
    if (activeItems.length <= 1) {
      els.printAllStage.replaceChildren();
      return;
    }
    const frag = document.createDocumentFragment();
    activeItems.forEach((item, idx) => {
      const card = el('div', 'print-q-card');
      const qHeader = el('div', 'q-header');
      const qLeft = el('div', 'q-header-left');
      qLeft.appendChild(el('span', 'q-index-badge', `Q${idx + 1}`));
      if (item.source_tag) qLeft.appendChild(el('span', 'q-source-tag', item.source_tag));
      qHeader.appendChild(qLeft);
      card.appendChild(qHeader);

      const bubble = el('div', 'prompt-bubble');
      bubble.appendChild(el('div', 'prompt-label', 'Context'));
      const promptText = el('p', 'prompt-text', item.prompt || 'Arrange the words to complete the sentence.');
      promptText.setAttribute('lang', 'en');
      bubble.appendChild(promptText);
      card.appendChild(bubble);

      const frameSection = el('div', 'frame-section');
      frameSection.appendChild(el('div', 'section-label', '完成句子'));
      const frame = el('div', 'sentence-frame');
      frame.setAttribute('lang', 'en');
      const slotsArr = state.slotChipIdxById?.[item.id] || [];
      const tpl = Array.isArray(item.template) ? item.template : [];
      let blankIdx = 0;
      for (let i = 0; i < tpl.length; i += 1) {
        const isLast = i === tpl.length - 1;
        const seg = tpl[i];
        let node;
        if (seg === null) {
          const filledChipIdx = slotsArr[blankIdx];
          const filledTxt = typeof filledChipIdx === 'number' && filledChipIdx >= 0 ? (item.chips[filledChipIdx] || '') : '';
          node = el('span', 'print-slot', filledTxt || '\u00A0');
          blankIdx += 1;
        } else {
          node = el('span', 'slot-fixed', seg);
        }
        if (isLast && item.punctuation) {
          const tail = el('span', 'slot-tail-group');
          tail.appendChild(node);
          tail.appendChild(el('span', 'slot-punct', item.punctuation));
          frame.appendChild(tail);
        } else {
          frame.appendChild(node);
        }
      }
      frameSection.appendChild(frame);
      card.appendChild(frameSection);

      const bankSection = el('div', 'bank-section');
      const bankHead = el('div', 'bank-head');
      bankHead.appendChild(el('div', 'section-label', '备选词块'));
      bankSection.appendChild(bankHead);
      const bank = el('div', 'word-bank');
      bank.setAttribute('lang', 'en');
      item.chips.forEach((chipText) => {
        bank.appendChild(el('span', 'print-chip', chipText));
      });
      bankSection.appendChild(bank);
      card.appendChild(bankSection);
      frag.appendChild(card);
    });
    els.printAllStage.replaceChildren(frag);
  }

  function findMatchingChipIndices(item, usedSet, query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q || !item || !Array.isArray(item.chips)) return [];
    const prefixHits = [];
    const initialHits = [];
    const wordHits = [];
    item.chips.forEach((chipText, idx) => {
      if (usedSet.has(idx)) return;
      const clean = String(chipText || '').trim().toLowerCase();
      if (!clean) return;
      if (clean.startsWith(q)) {
        prefixHits.push(idx);
        return;
      }
      const words = clean.split(/\s+/).filter(Boolean);
      const initials = words.map((w) => w[0] || '').join('');
      if (initials.startsWith(q)) {
        initialHits.push(idx);
        return;
      }
      if (words.some((w) => w.startsWith(q))) {
        wordHits.push(idx);
      }
    });
    return [...prefixHits, ...initialHits, ...wordHits];
  }

  function clearKbdBuffer() {
    runtime.kbdBuffer = '';
    runtime.kbdMatchOffset = 0;
    if (runtime.kbdTimer) {
      clearTimeout(runtime.kbdTimer);
      runtime.kbdTimer = null;
    }
    syncKbdMatchUi();
  }

  function scheduleKbdBufferReset() {
    if (runtime.kbdTimer) clearTimeout(runtime.kbdTimer);
    runtime.kbdTimer = setTimeout(() => {
      runtime.kbdTimer = null;
      runtime.kbdBuffer = '';
      runtime.kbdMatchOffset = 0;
      syncKbdMatchUi();
    }, 2400);
  }

  function getCurrentKbdMatches() {
    if (!runtime.quizState || !runtime.kbdBuffer) return { current: null, matches: [], chosenIdx: -1 };
    const activeItems = getActiveItems(runtime.quizState);
    const current = activeItems[runtime.quizState.activeIndex];
    if (!current) return { current: null, matches: [], chosenIdx: -1 };
    const usedSet = getUsedChipIndices(runtime.quizState, current.id);
    const matches = findMatchingChipIndices(current, usedSet, runtime.kbdBuffer);
    if (!matches.length) return { current, matches: [], chosenIdx: -1 };
    const chosenIdx = matches[((runtime.kbdMatchOffset % matches.length) + matches.length) % matches.length];
    return { current, matches, chosenIdx };
  }

  function syncKbdMatchUi() {
    const stage = els.quizStage;
    if (!stage) return;
    const chipBtns = stage.querySelectorAll?.('.chip-btn') || [];
    for (const btn of chipBtns) btn.classList.remove('is-kbd-match');
    const bar = document.getElementById('kbd-type-bar');
    if (!bar) return;
    if (!runtime.kbdBuffer) {
      bar.hidden = true;
      bar.replaceChildren();
      return;
    }
    const { current, matches, chosenIdx } = getCurrentKbdMatches();
    bar.replaceChildren();
    const queryWrap = el('span', 'kbd-type-query');
    queryWrap.appendChild(document.createTextNode('键盘速填 '));
    queryWrap.appendChild(el('span', 'kbd-type-code', runtime.kbdBuffer));
    if (chosenIdx >= 0 && current) {
      queryWrap.appendChild(document.createTextNode(` → ${current.chips[chosenIdx]}`));
      const targetBtn = stage.querySelector?.(`.chip-btn[data-chip-index="${chosenIdx}"]`);
      if (targetBtn) targetBtn.classList.add('is-kbd-match');
      const hintText = matches.length > 1
        ? `Enter 填入并跳下一空 · Tab 切换 (${(runtime.kbdMatchOffset % matches.length) + 1}/${matches.length}) · Esc 取消`
        : 'Enter 填入并跳下一空 · Esc 取消';
      bar.appendChild(queryWrap);
      bar.appendChild(el('span', 'kbd-type-hint', hintText));
    } else {
      queryWrap.appendChild(document.createTextNode(' · 无匹配剩余词块'));
      bar.appendChild(queryWrap);
      bar.appendChild(el('span', 'kbd-type-hint', 'Backspace 删除 · Esc 取消'));
    }
    bar.hidden = false;
  }

  // Event bindings
  els.themeBtn?.addEventListener('click', toggleTheme);
  els.retryLoadBtn?.addEventListener('click', boot);
  els.dockSubmitBtn?.addEventListener('click', handleSubmit);
  els.submitRetryBtn?.addEventListener('click', handleSubmit);
  els.dockJumpBtn?.addEventListener('click', () => {
    if (!runtime.quizState) return;
    const progress = getBatchProgress(runtime.quizState);
    if (progress.firstIncompleteIndex >= 0) {
      clearKbdBuffer();
      runtime.quizState = { ...runtime.quizState, activeIndex: progress.firstIncompleteIndex };
      renderSentenceQuiz(true);
    }
  });
  window.addEventListener?.('beforeprint', renderPrintAllQuestions);

  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    const tag = String(e.target?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) return;
    if (!runtime.mount || runtime.mount.mount_type !== 'sentence_build') return;
    if (!runtime.quizState || runtime.quizState.submittedResult || runtime.quizState.isSubmitting) return;
    if (els.quizStage.hidden) return;
    const activeItems = getActiveItems(runtime.quizState);
    const current = activeItems[runtime.quizState.activeIndex];
    if (!current) return;

    if (e.key === 'Escape') {
      if (runtime.kbdBuffer) {
        e.preventDefault();
        clearKbdBuffer();
      }
      return;
    }

    if (e.key === 'Backspace') {
      if (runtime.kbdBuffer) {
        e.preventDefault();
        runtime.kbdBuffer = runtime.kbdBuffer.slice(0, -1);
        runtime.kbdMatchOffset = 0;
        if (runtime.kbdBuffer) scheduleKbdBufferReset();
        else if (runtime.kbdTimer) { clearTimeout(runtime.kbdTimer); runtime.kbdTimer = null; }
        syncKbdMatchUi();
        return;
      }
      const hasHistory = (runtime.quizState.historyById[current.id] || []).length > 0;
      if (hasHistory) {
        e.preventDefault();
        handleUndo(current.id);
      }
      return;
    }

    if (e.key === 'Tab' && runtime.kbdBuffer) {
      const { matches } = getCurrentKbdMatches();
      if (matches.length > 1) {
        e.preventDefault();
        runtime.kbdMatchOffset = (runtime.kbdMatchOffset + (e.shiftKey ? -1 : 1) + matches.length) % matches.length;
        scheduleKbdBufferReset();
        syncKbdMatchUi();
      }
      return;
    }

    if (e.key === 'Enter' && runtime.kbdBuffer) {
      const { matches, chosenIdx } = getCurrentKbdMatches();
      if (matches.length > 0 && chosenIdx >= 0 && getActiveSlot(runtime.quizState, current.id) !== null) {
        e.preventDefault();
        const res = placeChip(runtime.quizState, current.id, chosenIdx);
        clearKbdBuffer();
        if (res.changed) {
          runtime.quizState = res.state;
          announce(`已填入第 ${res.placedSlot + 1} 空：${res.token}`);
          renderSentenceQuiz(false);
        }
      }
      return;
    }

    if (e.key.length === 1 && /^[a-zA-Z0-9'-]$/.test(e.key)) {
      if (getActiveSlot(runtime.quizState, current.id) === null) return;
      e.preventDefault();
      const ch = e.key.toLowerCase();
      const usedSet = getUsedChipIndices(runtime.quizState, current.id);
      const nextBuf = runtime.kbdBuffer + ch;
      const nextMatches = findMatchingChipIndices(current, usedSet, nextBuf);
      if (nextMatches.length > 0) {
        runtime.kbdBuffer = nextBuf;
        runtime.kbdMatchOffset = 0;
      } else {
        const freshMatches = findMatchingChipIndices(current, usedSet, ch);
        runtime.kbdBuffer = freshMatches.length > 0 ? ch : nextBuf;
        runtime.kbdMatchOffset = 0;
      }
      scheduleKbdBufferReset();
      syncKbdMatchUi();
    }
  });

  boot();
})();
