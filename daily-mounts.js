// Wayon Daily Mounts — Unified 5-Library Picker & In-Place Quiz Mount Surface.
// Classic browser script exposing globalThis.wayonDailyMounts synchronously (zero bundler, zero external CDN).
// Per-day index is persisted in owner-only public.wayon_reference_docs (`slug = daily-mounts-v1-YYYY-MM-DD`, `category = system`).
(() => {
  if (globalThis.wayonDailyMounts) return;

  const ASSET_VER = '20270102-06';
  const DOC_SLUG_PREFIX = 'daily-mounts-v1-';
  const LOCAL_KEY_PREFIX = 'wayon-daily-mounts-v1:';
  const CLOUD_TIMEOUT_MS = 20000;
  const CATALOG_TTL_MS = 45000;

  /* Fluent 2 Duotone Office SVG Icons (theme-adaptive currentColor + translucent tint) */
  const SVG = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4" fill="currentColor" fill-opacity="0.14" stroke="none"/><path d="M12 5.5v13M5.5 12h13"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="6.8" fill="currentColor" fill-opacity="0.12"/><path d="M20 20l-3.5-3.5"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.65"/><path d="M9.6 7.8l7.2 4.2-7.2 4.2V7.8z" fill="currentColor" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.15" stroke="none"/><path d="M19.5 6.5L9.2 16.8l-4.7-4.7"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6h12l-1 14H7L6 6z" fill="currentColor" fill-opacity="0.14"/><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M10 11v5M14 11v5"/></svg>',
    print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V4h12v5" fill="currentColor" fill-opacity="0.14"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="6" rx="1" fill="currentColor" fill-opacity="0.18"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" fill="currentColor" fill-opacity="0.12"/><circle cx="12" cy="12" r="3" fill="currentColor" fill-opacity="0.24"/></svg>',
    clipboardCheck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" fill="currentColor" fill-opacity="0.1"/><path d="M9 4h6a1 1 0 0 1 1 1v2H8V5a1 1 0 0 1 1-1z" fill="currentColor" fill-opacity="0.22"/><path d="M9 14l2 2 4-4"/></svg>',
    image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" fill="currentColor" fill-opacity="0.12"/><circle cx="8.5" cy="9.5" r="1.5" fill="currentColor" stroke="none"/><path d="M21 15l-5-5L5 20"/></svg>',
    external: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="6" width="12" height="12" rx="2" fill="currentColor" fill-opacity="0.1" stroke="none"/><path d="M14 4h6v6"/><path d="M10 14L20 4"/><path d="M19 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h6"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2l-7 20-4-9-9-4 20-7z" fill="currentColor" fill-opacity="0.16"/><path d="M22 2L11 13"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6l-1 6 3 3v2H7v-2l3-3-1-6z" fill="currentColor" fill-opacity="0.16"/><path d="M12 14v8"/></svg>',
    chevronDown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
  };

  const SOURCE_TABS = [
    { key: 'supplement', label: '补充' },
    { key: 'lesson_mount', label: '随课背诵' },
    { key: 'ielts_speaking', label: '口语' },
    { key: 'ielts_reading', label: '题库' },
    { key: 'passage', label: '美文' },
  ];

  const SOURCE_BADGE = {
    supplement: '补充',
    lesson_mount: '随课',
    ielts_speaking: '口语',
    ielts_reading: '题库',
    passage: '美文',
  };

  const LESSON_MOUNT_TYPE_LABEL = {
    sentence_build: '写作造句',
    reading_cloze: '阅读完型',
    recitation: '随课背诵',
    note: '课堂备注',
  };

  // ==================== Pure Helpers ====================

  function normDay(raw) {
    const s = String(raw || '').trim();
    const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
    if (m) return m[1];
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function addDaysIso(isoDay, delta) {
    const base = normDay(isoDay);
    const [y, m, d] = base.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + (Number(delta) || 0)));
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
  }

  function shortMd(isoDay) {
    const m = String(isoDay || '').match(/^\d{4}-0?(\d{1,2})-0?(\d{1,2})/);
    return m ? `${Number(m[1])}/${Number(m[2])}` : String(isoDay || '');
  }

  function todayIso() {
    if (typeof globalThis.curDay === 'function') {
      const c = globalThis.curDay();
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(c || ''))) return String(c);
    }
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function normStudentKey(name) {
    return String(name || '').trim().replace(/\s+/g, '');
  }

  function sameStudentName(a, b) {
    const ka = normStudentKey(a).toLowerCase();
    const kb = normStudentKey(b).toLowerCase();
    if (!ka || !kb) return false;
    if (ka === kb) return true;
    const ca = ka.replace(/[a-z0-9._-]+$/g, '');
    const cb = kb.replace(/[a-z0-9._-]+$/g, '');
    return Boolean(ca && cb && ca.length >= 2 && (ca === cb || ka === cb || kb === ca));
  }

  function itemKey(item) {
    if (!item) return '';
    return `${String(item.source_kind || '').trim()}:${String(item.ref_id || '').trim()}`;
  }

  function genId() {
    try {
      if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
        return 'dm-' + globalThis.crypto.randomUUID().slice(0, 12);
      }
    } catch {}
    return 'dm-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function normalizeMountItem(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const sourceKind = String(raw.source_kind || '').trim();
    const refId = String(raw.ref_id || '').trim();
    if (!sourceKind || !refId) return null;
    const rawStatus = String(raw.status || 'pending').trim();
    const status = (rawStatus === 'done' || rawStatus === 'passed')
      ? 'done'
      : (rawStatus === 'needs_review' ? 'needs_review' : 'pending');
    const now = new Date().toISOString();
    return {
      id: String(raw.id || genId()).trim(),
      source_kind: sourceKind,
      ref_id: refId,
      ref_slug: String(raw.ref_slug || '').trim(),
      title: String(raw.title || '挂载任务').trim().slice(0, 160),
      subtitle: String(raw.subtitle || '').trim().slice(0, 220),
      meta: raw.meta && typeof raw.meta === 'object' ? { ...raw.meta } : {},
      status,
      result_text: String(raw.result_text || '').trim().slice(0, 120),
      created_at: String(raw.created_at || now),
      updated_at: String(raw.updated_at || now),
    };
  }

  function parseDayDoc(rawBody, day) {
    const cleanDay = normDay(day);
    const out = { version: 1, day: cleanDay, by_student: {} };
    if (!rawBody) return out;
    let parsed = null;
    if (typeof rawBody === 'string') {
      try { parsed = JSON.parse(rawBody); } catch { return out; }
    } else if (typeof rawBody === 'object') {
      parsed = rawBody;
    }
    const map = parsed?.by_student && typeof parsed.by_student === 'object' ? parsed.by_student : {};
    for (const [stu, arr] of Object.entries(map)) {
      const cleanStu = String(stu || '').trim();
      if (!cleanStu || !Array.isArray(arr)) continue;
      const seen = new Set();
      const cleaned = [];
      for (const it of arr) {
        const norm = normalizeMountItem(it);
        if (!norm) continue;
        const k = itemKey(norm);
        if (seen.has(k)) continue;
        seen.add(k);
        cleaned.push(norm);
      }
      if (cleaned.length) out.by_student[cleanStu] = cleaned;
    }
    return out;
  }

  function readStudentBucket(dayDoc, student) {
    if (!dayDoc?.by_student || !student) return [];
    const exact = dayDoc.by_student[String(student).trim()];
    if (Array.isArray(exact)) return exact.slice();
    const merged = [];
    const seen = new Set();
    for (const [k, arr] of Object.entries(dayDoc.by_student)) {
      if (!sameStudentName(k, student) || !Array.isArray(arr)) continue;
      for (const it of arr) {
        const ik = itemKey(it);
        if (seen.has(ik)) continue;
        seen.add(ik);
        merged.push(it);
      }
    }
    return merged;
  }

  function writeStudentBucket(dayDoc, student, nextItems) {
    const cleanStu = String(student || '').trim();
    if (!cleanStu) return;
    if (!dayDoc.by_student || typeof dayDoc.by_student !== 'object') dayDoc.by_student = {};
    // Consolidate any alias bucket into canonical key
    for (const k of Object.keys(dayDoc.by_student)) {
      if (k !== cleanStu && sameStudentName(k, cleanStu)) {
        delete dayDoc.by_student[k];
      }
    }
    if (Array.isArray(nextItems) && nextItems.length) {
      dayDoc.by_student[cleanStu] = nextItems;
    } else {
      delete dayDoc.by_student[cleanStu];
    }
  }

  function summarizeMounts(items) {
    const list = Array.isArray(items) ? items : [];
    if (!list.length) {
      return { total: 0, pendingCount: 0, doneCount: 0, state: 'empty', badge: '', label: '挂载' };
    }
    const doneCount = list.filter((it) => it && (it.status === 'done' || it.status === 'passed')).length;
    const pendingCount = list.length - doneCount;
    if (pendingCount > 0) {
      return { total: list.length, pendingCount, doneCount, state: 'pending', badge: String(pendingCount), label: `挂载 ${pendingCount}` };
    }
    return { total: list.length, pendingCount: 0, doneCount, state: 'done', badge: '✓', label: '挂载 ✓' };
  }

  // ==================== Draft Builders for All 5 Sources ====================

  function buildDraftFromSupplement(sheet) {
    if (!sheet) return null;
    const isChoice = Boolean(
      sheet.payload?.quiz_mode === 'choice'
      || (Array.isArray(sheet.payload?.questions) && sheet.payload.questions.length > 0)
    );
    const unit = isChoice ? `${sheet.item_count || 0} 题`
      : sheet.kind === 'vocab_sheet' ? `${sheet.item_count || 0} 词`
      : sheet.kind === 'cloze_sheet' ? `${sheet.item_count || 0} 空`
      : 'PDF 附件';
    const subParts = [sheet.series || sheet.category || '', isChoice ? '选择题' : '', unit, sheet.subtitle || ''].filter(Boolean);
    return {
      source_kind: 'supplement',
      ref_id: String(sheet.id || sheet.slug || ''),
      ref_slug: String(sheet.slug || ''),
      title: String(sheet.title || '补充抽查卷'),
      subtitle: subParts.join(' · '),
      meta: {
        sheet_kind: sheet.kind || 'vocab_sheet',
        is_choice: isChoice,
        category: sheet.category || '',
        series: sheet.series || '',
        item_count: Number(sheet.item_count) || 0,
        default_students: Array.isArray(sheet.payload?.default_students) ? sheet.payload.default_students.slice(0, 12) : [],
      },
    };
  }

  function buildDraftFromLessonMount(m, lesson = null) {
    if (!m) return null;
    const mType = String(m.mount_type || 'sentence_build');
    const typeLbl = LESSON_MOUNT_TYPE_LABEL[mType] || '随课任务';
    const cnt = Array.isArray(m.items) ? m.items.length : 0;
    const unit = mType === 'sentence_build' || mType === 'reading_cloze' ? `${cnt} 题` : `${cnt} 项`;
    const datePart = m.lesson_date || lesson?.lesson_date || '';
    const subParts = [typeLbl, m.learner || lesson?.learner || '', datePart, unit].filter(Boolean);
    return {
      source_kind: 'lesson_mount',
      ref_id: String(m.id || ''),
      ref_slug: String(m.lesson_code || lesson?.lesson_code || ''),
      title: String(m.title || typeLbl),
      subtitle: subParts.join(' · '),
      meta: {
        mount_type: mType,
        lesson_id: m.lesson_id || lesson?.id || '',
        lesson_code: m.lesson_code || lesson?.lesson_code || '',
        learner: m.learner || lesson?.learner || '',
        subject: m.subject || lesson?.subject || '',
        lesson_date: datePart,
        item_count: cnt,
      },
    };
  }

  function buildDraftFromSpeakingTopic(topic) {
    if (!topic) return null;
    const partLbl = topic.part === 'part1' ? 'Part 1' : 'Part 2&3';
    const titleZh = String(topic.title_zh || '').trim();
    const titleEn = String(topic.title_en || topic.slug || '').trim();
    const title = titleZh && titleEn && titleZh !== titleEn ? `${titleEn} · ${titleZh}` : (titleEn || titleZh || '口语话题');
    const subParts = [partLbl, topic.season || '', topic.category || ''].filter(Boolean);
    return {
      source_kind: 'ielts_speaking',
      ref_id: String(topic.slug || topic.id || ''),
      ref_slug: String(topic.slug || ''),
      title,
      subtitle: subParts.join(' · '),
      meta: {
        part: topic.part || 'part23',
        season: topic.season || '',
        category: topic.category || '',
        title_en: titleEn,
        title_zh: titleZh,
      },
    };
  }

  function buildDraftFromReadingTest(test, passageNum = null) {
    if (!test) return null;
    const code = String(test.test_code || '').trim();
    const passages = Array.isArray(test.passages) ? test.passages : [];
    const pNum = Number.isFinite(Number(passageNum)) && Number(passageNum) >= 1 ? Number(passageNum) : null;
    const pObj = pNum ? passages.find((p, idx) => Number(p?.num || idx + 1) === pNum) : null;
    const pTitle = String(pObj?.title || '').trim();
    const refId = pNum ? `${code}:P${pNum}` : code;
    const title = pNum
      ? `${code} · Passage ${pNum}${pTitle ? ` · ${pTitle}` : ''}`
      : `${code}${test.title ? ` · ${test.title}` : ''}`;
    const subParts = [
      test.book ? `剑雅 ${test.book}` : '',
      pNum ? `Passage ${pNum}` : `${passages.length || 3} 篇`,
      !pNum && passages.length ? passages.map((p) => p?.title).filter(Boolean).slice(0, 2).join(' / ') : '',
    ].filter(Boolean);
    return {
      source_kind: 'ielts_reading',
      ref_id: refId,
      ref_slug: code,
      title,
      subtitle: subParts.join(' · '),
      meta: {
        test_code: code,
        book: test.book || null,
        test_num: test.test_num || null,
        passage_num: pNum || 1,
        passage_title: pTitle,
      },
    };
  }

  function buildDraftFromPassage(passage) {
    if (!passage) return null;
    const pid = Number(passage.id);
    return {
      source_kind: 'passage',
      ref_id: String(pid),
      ref_slug: String(pid),
      title: `#${pid} ${String(passage.title || '').trim()}`,
      subtitle: [passage.category || '托福晨读', passage.wordCount ? `${passage.wordCount} 词` : ''].filter(Boolean).join(' · '),
      meta: {
        passage_id: pid,
        category: passage.category || '',
      },
    };
  }

  function clipText(raw, maxLen = 88) {
    const s = String(raw || '').replace(/\s+/g, ' ').trim();
    if (!s) return '';
    return s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s;
  }

  function buildPreviewSummary(sourceKind, rawItem, opts = {}) {
    const lines = [];
    let totalCount = 0;
    let metaNote = '';
    if (!rawItem || typeof rawItem !== 'object') {
      return { lines: [{ lead: '·', text: '暂无可预览摘要' }], totalCount: 0, metaNote: '' };
    }

    if (sourceKind === 'supplement') {
      const payload = rawItem.payload && typeof rawItem.payload === 'object' ? rawItem.payload : {};
      if (Array.isArray(payload.questions) && payload.questions.length) {
        totalCount = payload.questions.length;
        for (let i = 0; i < Math.min(5, payload.questions.length); i++) {
          const q = payload.questions[i] || {};
          const head = [q.word || '', q.pos ? `(${q.pos})` : '', q.zh || ''].filter(Boolean).join(' ');
          const stem = clipText(q.stem || q.prompt || '', head ? 54 : 88);
          const text = head && stem ? `${head} · ${stem}` : (head || stem || `第 ${q.num || i + 1} 题`);
          lines.push({ lead: `#${q.num || i + 1}`, text });
        }
      } else if (Array.isArray(payload.sections) || Array.isArray(payload.items)) {
        const flat = [];
        if (Array.isArray(payload.sections)) {
          for (const sec of payload.sections) {
            for (const it of (Array.isArray(sec?.items) ? sec.items : [])) flat.push(it);
          }
        } else {
          flat.push(...payload.items);
        }
        totalCount = flat.length;
        for (let i = 0; i < Math.min(5, flat.length); i++) {
          const it = flat[i] || {};
          const en = String(it.en || it.word || '').trim();
          const pos = String(it.pos || '').trim();
          const zh = String(it.zh || it.meaning || '').trim();
          const text = [en, pos, zh ? `— ${zh}` : ''].filter(Boolean).join(' ');
          if (text) lines.push({ lead: `${i + 1}.`, text: clipText(text, 92) });
        }
      } else if (Array.isArray(payload.blocks) && payload.blocks.length) {
        const flat = [];
        for (const blk of payload.blocks) {
          for (const ln of (Array.isArray(blk?.lines) ? blk.lines : [])) flat.push(ln);
        }
        totalCount = flat.length;
        for (let i = 0; i < Math.min(5, flat.length); i++) {
          const ln = flat[i] || {};
          const rawTxt = typeof ln === 'string' ? ln : (ln.text || ln.raw || '');
          const clean = String(rawTxt).replace(/\[\[([^\]]+)\]\]/g, '[$1]');
          const prefix = ln.label ? `【${ln.label}】` : '';
          lines.push({ lead: `${i + 1}.`, text: clipText(`${prefix}${clean}`, 92) });
        }
      }
      if (!lines.length) {
        const flags = [];
        if (rawItem.student_file_path) flags.push('含学生卷 PDF');
        if (rawItem.answer_file_path) flags.push('含答案 PDF');
        if (rawItem.docx_file_path) flags.push('含 Word 原稿');
        if (rawItem.subtitle) lines.push({ lead: '说明', text: clipText(rawItem.subtitle, 92) });
        if (flags.length) lines.push({ lead: '附件', text: flags.join(' · ') });
        if (!lines.length) lines.push({ lead: '资料', text: [rawItem.series || rawItem.category, rawItem.item_count ? `${rawItem.item_count} 项` : 'PDF 补充资料'].filter(Boolean).join(' · ') });
      }
    } else if (sourceKind === 'lesson_mount') {
      const items = Array.isArray(rawItem.items) ? rawItem.items : [];
      totalCount = items.length;
      const isQ = rawItem.mount_type === 'sentence_build' || rawItem.mount_type === 'reading_cloze';
      for (let i = 0; i < Math.min(5, items.length); i++) {
        const it = items[i];
        let text = '';
        if (typeof it === 'string') {
          text = clipText(it, 92);
        } else if (it && typeof it === 'object') {
          const prompt = clipText(it.prompt || '', 54);
          const full = clipText(it.full_sentence || '', 54);
          const zh = clipText(it.zh_hint || it.zh || '', 36);
          if (prompt && full) text = `${prompt} → ${full}`;
          else if (prompt && zh) text = `${prompt}（${zh}）`;
          else text = clipText(it.prompt || it.full_sentence || it.text || it.sentence || it.content || (Array.isArray(it.answer_tokens) ? it.answer_tokens.join(' / ') : ''), 92);
        }
        if (text) lines.push({ lead: isQ ? `Q${i + 1}` : `${i + 1}.`, text });
      }
      metaNote = [rawItem.lesson_code, rawItem.learner, rawItem.lesson_date].filter(Boolean).join(' · ');
      if (!lines.length) lines.push({ lead: '题面', text: metaNote || '点击开始抽背后查看详情' });
    } else if (sourceKind === 'ielts_speaking') {
      if (rawItem.part === 'part1' && Array.isArray(rawItem.questions) && rawItem.questions.length) {
        totalCount = rawItem.questions.length;
        for (let i = 0; i < Math.min(5, rawItem.questions.length); i++) {
          const q = rawItem.questions[i];
          const txt = typeof q === 'string' ? q : (q?.q || q?.question || q?.en || q?.text || '');
          if (txt) lines.push({ lead: `Q${i + 1}`, text: clipText(txt, 92) });
        }
      } else {
        const cc = rawItem.cue_card && typeof rawItem.cue_card === 'object' ? rawItem.cue_card : null;
        if (cc?.prompt) lines.push({ lead: 'P2', text: clipText(cc.prompt, 92) });
        const bullets = Array.isArray(cc?.bullets) ? cc.bullets : [];
        for (const b of bullets.slice(0, 2)) {
          if (lines.length < 5 && b) lines.push({ lead: '•', text: clipText(b, 84) });
        }
        const p3 = Array.isArray(rawItem.part3_questions) ? rawItem.part3_questions : [];
        totalCount = (cc?.prompt ? 1 : 0) + p3.length;
        for (let i = 0; i < p3.length && lines.length < 5; i++) {
          const q = p3[i];
          const txt = typeof q === 'string' ? q : (q?.q || q?.question || q?.en || q?.text || '');
          if (txt) lines.push({ lead: `P3`, text: clipText(txt, 90) });
        }
      }
      if (!lines.length) {
        const fallback = [rawItem.title_en, rawItem.title_zh].filter(Boolean).join(' · ');
        lines.push({ lead: rawItem.part === 'part1' ? 'P1' : 'P2', text: clipText(fallback || rawItem.slug || '口语话题', 92) });
        metaNote = [rawItem.season, rawItem.category].filter(Boolean).join(' · ');
      }
    } else if (sourceKind === 'ielts_reading') {
      const passages = Array.isArray(rawItem.passages) ? rawItem.passages : [];
      const pNum = Number.isFinite(Number(opts.passageNum)) && Number(opts.passageNum) >= 1 ? Number(opts.passageNum) : null;
      if (pNum) {
        const pObj = passages.find((p, idx) => Number(p?.passage_num || p?.num || idx + 1) === pNum) || passages[pNum - 1];
        if (pObj?.title) lines.push({ lead: `P${pNum}`, text: clipText(pObj.title, 92) });
        const groups = Array.isArray(pObj?.question_groups) ? pObj.question_groups : [];
        totalCount = groups.length;
        for (let i = 0; i < groups.length && lines.length < 5; i++) {
          const g = groups[i] || {};
          const nums = Array.isArray(g.questions) && g.questions.length
            ? `Q${g.questions[0]?.num || ''}${g.questions.length > 1 ? '-' + (g.questions[g.questions.length - 1]?.num || '') : ''}`
            : `G${i + 1}`;
          const desc = clipText(g.type || g.heading || g.instruction || '', 72);
          lines.push({ lead: nums, text: desc || '题组' });
        }
        if (lines.length < 2 && Array.isArray(pObj?.paragraphs) && pObj.paragraphs[0]) {
          const firstP = typeof pObj.paragraphs[0] === 'string' ? pObj.paragraphs[0] : (pObj.paragraphs[0]?.text || '');
          if (firstP) lines.push({ lead: '首段', text: clipText(firstP, 96) });
        }
      } else {
        totalCount = passages.length;
        for (let i = 0; i < Math.min(5, passages.length); i++) {
          const p = passages[i] || {};
          const num = Number(p.passage_num || p.num || i + 1);
          const qCnt = Array.isArray(p.question_groups)
            ? p.question_groups.reduce((acc, g) => acc + (Array.isArray(g?.questions) ? g.questions.length : 0), 0)
            : 0;
          const desc = [p.title || `Passage ${num}`, qCnt ? `${qCnt} 题` : ''].filter(Boolean).join(' · ');
          lines.push({ lead: `P${num}`, text: clipText(desc, 92) });
        }
      }
      if (!lines.length) lines.push({ lead: '题库', text: clipText(rawItem.title || rawItem.test_code || '雅思阅读套题', 92) });
    } else if (sourceKind === 'passage') {
      metaNote = [rawItem.titleZh, rawItem.source].filter(Boolean).join(' · ');
      const vocab = Array.isArray(rawItem.vocab) ? rawItem.vocab : [];
      if (vocab.length) {
        totalCount = vocab.length;
        for (let i = 0; i < Math.min(5, vocab.length); i++) {
          const v = vocab[i] || {};
          const text = [v.word || v.en || '', v.pos || '', (v.meaning || v.zh) ? `— ${v.meaning || v.zh}` : ''].filter(Boolean).join(' ');
          if (text) lines.push({ lead: `${i + 1}.`, text: clipText(text, 90) });
        }
      } else if (Array.isArray(rawItem.paragraphs) && rawItem.paragraphs.length) {
        totalCount = rawItem.paragraphs.length;
        for (let i = 0; i < Math.min(5, rawItem.paragraphs.length); i++) {
          const p = typeof rawItem.paragraphs[i] === 'string' ? rawItem.paragraphs[i] : (rawItem.paragraphs[i]?.text || '');
          if (p) lines.push({ lead: `P${i + 1}`, text: clipText(p, 96) });
        }
      } else {
        lines.push({ lead: '美文', text: clipText([rawItem.title, rawItem.category, rawItem.wordCount ? `${rawItem.wordCount} 词` : ''].filter(Boolean).join(' · '), 92) });
      }
    }

    return { lines, totalCount, metaNote };
  }

  // ==================== Store & Cloud Sync Layer ====================

  const dayCache = new Map();       // day -> { doc, docId, loadedAt }
  const dayInflight = new Map();    // day -> Promise
  const previewStore = new Map();   // day -> parsed doc (preview/test mode)
  const changeListeners = new Set();
  let recentDaysLoadedAt = 0;
  let recentDaysOwner = '';
  const catalogCache = {
    supplements: { list: null, at: 0 },
    speaking: { list: null, at: 0 },
    reading: { list: null, at: 0 },
    passages: { list: null, at: 0 },
  };
  let previewCatalog = null;

  function emitChanged(day, student = '') {
    for (const fn of Array.from(changeListeners)) {
      try { fn({ day, student }); } catch {}
    }
  }

  function onChanged(fn) {
    if (typeof fn !== 'function') return () => {};
    changeListeners.add(fn);
    return () => changeListeners.delete(fn);
  }

  function resolveClient(opts = {}) {
    return opts.client || globalThis.wayonSupabaseClient || null;
  }

  function resolveMode(opts = {}) {
    if (opts.mode) return opts.mode;
    if (previewCatalog || previewStore.size > 0) return 'preview';
    return resolveClient(opts) ? 'cloud' : 'offline';
  }

  async function resolveOwnerId(opts = {}) {
    if (typeof opts.getOwnerId === 'function') {
      const v = opts.getOwnerId();
      if (v) return v;
    }
    if (opts.ownerId) return opts.ownerId;
    const c = resolveClient(opts);
    if (!c?.auth?.getSession) return null;
    try {
      const { data } = await c.auth.getSession();
      return data?.session?.user?.id || null;
    } catch {
      return null;
    }
  }

  async function withTimeout(promise, ms = CLOUD_TIMEOUT_MS, msg = '请求超时') {
    let t = 0;
    try {
      return await Promise.race([
        promise,
        new Promise((_, rej) => { t = setTimeout(() => rej(new Error(msg)), ms); }),
      ]);
    } finally {
      clearTimeout(t);
    }
  }

  function readLocalDay(ownerId, day) {
    try {
      const raw = localStorage.getItem(LOCAL_KEY_PREFIX + (ownerId || 'anon') + ':' + day);
      return raw ? parseDayDoc(raw, day) : null;
    } catch {
      return null;
    }
  }

  function writeLocalDay(ownerId, day, doc) {
    try {
      localStorage.setItem(LOCAL_KEY_PREFIX + (ownerId || 'anon') + ':' + day, JSON.stringify(doc));
    } catch {}
  }

  async function loadDay(day, opts = {}) {
    const cleanDay = normDay(day);
    const force = Boolean(opts.force);
    const mode = resolveMode(opts);
    if (mode === 'preview') {
      const existing = previewStore.get(cleanDay) || parseDayDoc(null, cleanDay);
      previewStore.set(cleanDay, existing);
      dayCache.set(cleanDay, { doc: existing, docId: null, loadedAt: Date.now() });
      return existing;
    }
    const cached = dayCache.get(cleanDay);
    if (cached && !force && (Date.now() - cached.loadedAt < 30000)) {
      return cached.doc;
    }
    if (!force && dayInflight.has(cleanDay)) {
      return dayInflight.get(cleanDay);
    }
    const p = (async () => {
      const c = resolveClient(opts);
      const ownerId = await resolveOwnerId(opts);
      const localFallback = readLocalDay(ownerId, cleanDay);
      if (!c || !ownerId) {
        const doc = localFallback || parseDayDoc(null, cleanDay);
        dayCache.set(cleanDay, { doc, docId: null, loadedAt: Date.now() });
        return doc;
      }
      try {
        const slug = DOC_SLUG_PREFIX + cleanDay;
        const res = await withTimeout(
          c.from('wayon_reference_docs')
            .select('id,body_md,updated_at')
            .eq('owner_id', ownerId)
            .eq('slug', slug)
            .maybeSingle(),
          CLOUD_TIMEOUT_MS,
          '读取每日挂载超时'
        );
        if (res?.error) throw res.error;
        const doc = res?.data?.body_md ? parseDayDoc(res.data.body_md, cleanDay) : (localFallback || parseDayDoc(null, cleanDay));
        const docId = res?.data?.id || null;
        dayCache.set(cleanDay, { doc, docId, loadedAt: Date.now() });
        writeLocalDay(ownerId, cleanDay, doc);
        return doc;
      } catch {
        const doc = cached?.doc || localFallback || parseDayDoc(null, cleanDay);
        dayCache.set(cleanDay, { doc, docId: cached?.docId || null, loadedAt: Date.now() });
        return doc;
      }
    })();
    dayInflight.set(cleanDay, p);
    try {
      return await p;
    } finally {
      if (dayInflight.get(cleanDay) === p) dayInflight.delete(cleanDay);
    }
  }

  async function saveDay(day, doc, opts = {}) {
    const cleanDay = normDay(day);
    const mode = resolveMode(opts);
    const serialized = JSON.stringify(doc);
    if (mode === 'preview') {
      const cloned = parseDayDoc(serialized, cleanDay);
      previewStore.set(cleanDay, cloned);
      dayCache.set(cleanDay, { doc: cloned, docId: null, loadedAt: Date.now() });
      return true;
    }
    const ownerId = await resolveOwnerId(opts);
    writeLocalDay(ownerId, cleanDay, doc);
    const cached = dayCache.get(cleanDay);
    dayCache.set(cleanDay, { doc, docId: cached?.docId || null, loadedAt: Date.now() });
    const c = resolveClient(opts);
    if (!c || !ownerId) return true;
    const slug = DOC_SLUG_PREFIX + cleanDay;
    const nowIso = new Date().toISOString();
    const payload = {
      owner_id: ownerId,
      slug,
      title: `每日挂载任务 ${cleanDay}`,
      category: 'system',
      body_md: serialized,
      updated_at: nowIso,
    };
    const res = await withTimeout(
      cached?.docId
        ? c.from('wayon_reference_docs').update({ body_md: serialized, category: 'system', updated_at: nowIso }).eq('id', cached.docId).select('id').single()
        : c.from('wayon_reference_docs').upsert(payload, { onConflict: 'owner_id,slug' }).select('id').single(),
      CLOUD_TIMEOUT_MS,
      '保存每日挂载超时'
    );
    if (res?.error) throw res.error;
    if (res?.data?.id) {
      dayCache.set(cleanDay, { doc, docId: res.data.id, loadedAt: Date.now() });
    }
    return true;
  }

  async function getStudentMounts(day, student, opts = {}) {
    const doc = await loadDay(day, opts);
    return readStudentBucket(doc, student);
  }

  function getCachedStudentMounts(day, student) {
    const cleanDay = normDay(day);
    const cached = dayCache.get(cleanDay);
    if (cached?.doc) return readStudentBucket(cached.doc, student);
    if (previewStore.has(cleanDay)) return readStudentBucket(previewStore.get(cleanDay), student);
    return null;
  }

  function collectRecentStudentMounts(student, excludeDay = '') {
    const out = new Map(); // itemKey -> { lastDay, count, status, resultText }
    const cleanStu = String(student || '').trim();
    if (!cleanStu) return out;
    const skipDay = excludeDay ? normDay(excludeDay) : '';
    const docsByDay = new Map();

    // 1. Persisted local cache (covers days loaded in recent sessions)
    try {
      if (typeof localStorage !== 'undefined' && typeof localStorage.length === 'number' && typeof localStorage.key === 'function') {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (!key || !key.startsWith(LOCAL_KEY_PREFIX)) continue;
          const m = key.match(/:(\d{4}-\d{2}-\d{2})$/);
          if (!m) continue;
          const d = m[1];
          if (d === skipDay || docsByDay.has(d)) continue;
          const raw = localStorage.getItem(key);
          if (raw) docsByDay.set(d, parseDayDoc(raw, d));
        }
      }
    } catch {}

    // 2. Preview store
    for (const [d, doc] of previewStore.entries()) {
      if (d && d !== skipDay && doc) docsByDay.set(d, doc);
    }

    // 3. In-memory freshest day cache
    for (const [d, entry] of dayCache.entries()) {
      if (d && d !== skipDay && entry?.doc) docsByDay.set(d, entry.doc);
    }

    for (const [d, doc] of docsByDay.entries()) {
      const items = readStudentBucket(doc, cleanStu);
      for (const it of items) {
        const k = itemKey(it);
        if (!k) continue;
        const prev = out.get(k);
        if (!prev) {
          out.set(k, { lastDay: d, count: 1, status: it.status || 'pending', resultText: it.result_text || '' });
        } else {
          prev.count += 1;
          if (d > prev.lastDay) {
            prev.lastDay = d;
            prev.status = it.status || 'pending';
            prev.resultText = it.result_text || '';
          }
        }
      }
    }
    return out;
  }

  async function loadRecentDays(opts = {}, baseDay = todayIso()) {
    if (resolveMode(opts) !== 'cloud') return;
    const c = resolveClient(opts);
    const ownerId = await resolveOwnerId(opts);
    if (!c || !ownerId) return;
    if (recentDaysOwner === ownerId && (Date.now() - recentDaysLoadedAt < CATALOG_TTL_MS)) return;
    try {
      const sinceDay = addDaysIso(baseDay, -30);
      const q = c.from('wayon_reference_docs')
        .select('id,slug,body_md,updated_at')
        .eq('owner_id', ownerId);
      if (typeof q?.like !== 'function' || typeof q?.gte !== 'function') return;
      const res = await withTimeout(
        q.like('slug', `${DOC_SLUG_PREFIX}%`)
          .gte('slug', `${DOC_SLUG_PREFIX}${sinceDay}`)
          .order('slug', { ascending: false })
          .limit(31),
        CLOUD_TIMEOUT_MS,
        '读取近期挂载记录超时'
      );
      if (res?.error || !Array.isArray(res?.data)) return;
      const now = Date.now();
      for (const row of res.data) {
        const slug = String(row?.slug || '');
        if (!slug.startsWith(DOC_SLUG_PREFIX)) continue;
        const d = slug.slice(DOC_SLUG_PREFIX.length);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
        if (dayCache.has(d)) continue;
        const doc = parseDayDoc(row.body_md, d);
        dayCache.set(d, { doc, docId: row.id || null, loadedAt: now });
        writeLocalDay(ownerId, d, doc);
      }
      recentDaysOwner = ownerId;
      recentDaysLoadedAt = now;
    } catch {}
  }

  async function addMountsForStudent(day, student, draftItems, opts = {}) {
    const cleanDay = normDay(day);
    const cleanStu = String(student || '').trim();
    if (!cleanStu || !Array.isArray(draftItems) || !draftItems.length) return { added: [], total: 0 };
    const doc = await loadDay(cleanDay, opts);
    const cur = readStudentBucket(doc, cleanStu);
    const existingKeys = new Set(cur.map(itemKey));
    const added = [];
    for (const raw of draftItems) {
      const norm = normalizeMountItem(raw);
      if (!norm) continue;
      const k = itemKey(norm);
      if (existingKeys.has(k)) continue;
      existingKeys.add(k);
      cur.push(norm);
      added.push(norm);
    }
    if (added.length) {
      writeStudentBucket(doc, cleanStu, cur);
      await saveDay(cleanDay, doc, opts);
      emitChanged(cleanDay, cleanStu);
    }
    return { added, total: cur.length };
  }

  async function removeMountItem(day, student, itemId, opts = {}) {
    const cleanDay = normDay(day);
    const cleanStu = String(student || '').trim();
    const doc = await loadDay(cleanDay, opts);
    const cur = readStudentBucket(doc, cleanStu);
    const next = cur.filter((it) => it.id !== itemId && itemKey(it) !== itemId);
    if (next.length === cur.length) return false;
    writeStudentBucket(doc, cleanStu, next);
    await saveDay(cleanDay, doc, opts);
    emitChanged(cleanDay, cleanStu);
    return true;
  }

  async function updateMountStatus(day, student, itemId, status, resultText = undefined, opts = {}) {
    const cleanDay = normDay(day);
    const cleanStu = String(student || '').trim();
    const doc = await loadDay(cleanDay, opts);
    const cur = readStudentBucket(doc, cleanStu);
    let hit = false;
    const now = new Date().toISOString();
    const next = cur.map((it) => {
      if (it.id !== itemId && itemKey(it) !== itemId) return it;
      hit = true;
      return {
        ...it,
        status: status === 'passed' ? 'done' : status,
        ...(resultText !== undefined ? { result_text: String(resultText || '').trim().slice(0, 120) } : {}),
        updated_at: now,
      };
    });
    if (!hit) return false;
    writeStudentBucket(doc, cleanStu, next);
    await saveDay(cleanDay, doc, opts);
    emitChanged(cleanDay, cleanStu);
    return true;
  }

  // ==================== 5-Library Catalog Loaders ====================

  async function loadSupplementsCatalog(opts = {}, force = false) {
    if (previewCatalog && Array.isArray(previewCatalog.supplements)) return previewCatalog.supplements;
    const sp = globalThis.wayonSupplements;
    if (typeof sp?.ensureLoaded === 'function') {
      try {
        const list = await sp.ensureLoaded(force);
        if (Array.isArray(list)) {
          catalogCache.supplements = { list, at: Date.now() };
          return list;
        }
      } catch {}
    }
    if (!force && catalogCache.supplements.list && (Date.now() - catalogCache.supplements.at < CATALOG_TTL_MS)) {
      return catalogCache.supplements.list;
    }
    const c = resolveClient(opts);
    if (!c) return catalogCache.supplements.list || [];
    const res = await withTimeout(
      c.from('wayon_supplements')
        .select('id,slug,title,category,series,kind,item_count,subtitle,payload,student_file_path,answer_file_path,docx_file_path,byte_size,sort_order,updated_at')
        .order('sort_order', { ascending: true })
        .order('updated_at', { ascending: false }),
      CLOUD_TIMEOUT_MS,
      '读取补充库超时'
    );
    if (res?.error) throw res.error;
    const list = Array.isArray(res?.data) ? res.data : [];
    catalogCache.supplements = { list, at: Date.now() };
    return list;
  }

  async function loadLessonMountsCatalog(opts = {}, force = false) {
    if (previewCatalog && Array.isArray(previewCatalog.lessonMounts)) {
      return previewCatalog.lessonMounts.filter((m) => m && !m.archived_at && m.mount_type !== 'vocab_batch');
    }
    if (typeof opts.getLessonMounts === 'function') {
      const list = await opts.getLessonMounts(force);
      if (Array.isArray(list)) {
        return list.filter((m) => m && !m.archived_at && m.mount_type !== 'vocab_batch');
      }
    }
    const c = resolveClient(opts);
    if (!c) return [];
    const res = await withTimeout(
      c.from('wayon_lesson_mounts')
        .select('id,lesson_id,lesson_code,learner,subject,lesson_date,mount_type,title,items,status,archived_at,created_at,updated_at')
        .is('archived_at', null)
        .order('lesson_date', { ascending: false, nullsFirst: false })
        .order('id', { ascending: true }),
      CLOUD_TIMEOUT_MS,
      '读取随课背诵任务超时'
    );
    if (res?.error) throw res.error;
    return (Array.isArray(res?.data) ? res.data : []).filter((m) => m && !m.archived_at && m.mount_type !== 'vocab_batch');
  }

  async function loadSpeakingCatalog(opts = {}, force = false) {
    if (previewCatalog && Array.isArray(previewCatalog.speaking)) return previewCatalog.speaking;
    const isApi = globalThis.wayonIeltsSpeaking;
    if (typeof isApi?.ensureLoaded === 'function') {
      try {
        const list = await isApi.ensureLoaded(force);
        if (Array.isArray(list)) {
          catalogCache.speaking = { list, at: Date.now() };
          return list;
        }
      } catch {}
    }
    if (!force && catalogCache.speaking.list && (Date.now() - catalogCache.speaking.at < CATALOG_TTL_MS)) {
      return catalogCache.speaking.list;
    }
    const c = resolveClient(opts);
    if (!c) return catalogCache.speaking.list || [];
    const res = await withTimeout(
      c.from('wayon_ielts_speaking_topics')
        .select('slug,part,season,category,title_en,title_zh,sort_order,questions,cue_card,part3_questions')
        .order('part', { ascending: true })
        .order('sort_order', { ascending: true })
        .order('slug', { ascending: true }),
      CLOUD_TIMEOUT_MS,
      '读取口语题库超时'
    );
    if (res?.error) throw res.error;
    const list = Array.isArray(res?.data) ? res.data : [];
    catalogCache.speaking = { list, at: Date.now() };
    return list;
  }

  async function loadReadingCatalog(opts = {}, force = false) {
    if (previewCatalog && Array.isArray(previewCatalog.reading)) return previewCatalog.reading;
    const irApi = globalThis.wayonIeltsReading;
    if (typeof irApi?.ensureLoaded === 'function') {
      try {
        const list = await irApi.ensureLoaded(force);
        if (Array.isArray(list)) {
          catalogCache.reading = { list, at: Date.now() };
          return list;
        }
      } catch {}
    }
    if (!force && catalogCache.reading.list && (Date.now() - catalogCache.reading.at < CATALOG_TTL_MS)) {
      return catalogCache.reading.list;
    }
    const c = resolveClient(opts);
    if (!c) return catalogCache.reading.list || [];
    const res = await withTimeout(
      c.from('wayon_ielts_tests')
        .select('test_code,book,test_num,title,passages')
        .order('book', { ascending: false })
        .order('test_num', { ascending: true }),
      CLOUD_TIMEOUT_MS,
      '读取雅思题库超时'
    );
    if (res?.error) throw res.error;
    const list = Array.isArray(res?.data) ? res.data : [];
    catalogCache.reading = { list, at: Date.now() };
    return list;
  }

  async function loadPassagesCatalog(force = false) {
    if (previewCatalog && Array.isArray(previewCatalog.passages)) return previewCatalog.passages;
    if (!force && catalogCache.passages.list && (Date.now() - catalogCache.passages.at < 300000)) {
      return catalogCache.passages.list;
    }
    const mr = globalThis.wayonMorningReading;
    if (typeof mr?.loadReadingData === 'function') {
      try {
        const data = await mr.loadReadingData();
        const list = Array.isArray(data?.passages) ? data.passages : [];
        catalogCache.passages = { list, at: Date.now() };
        return list;
      } catch {}
    }
    if (typeof fetch === 'function') {
      try {
        const r = await fetch('./reading-data.json', { cache: 'default' });
        if (r.ok) {
          const data = await r.json();
          const list = Array.isArray(data?.passages) ? data.passages : [];
          catalogCache.passages = { list, at: Date.now() };
          return list;
        }
      } catch {}
    }
    return catalogCache.passages.list || [];
  }

  // ==================== DOM Utilities ====================

  function ensureStyles() {
    if (typeof document === 'undefined' || !document.head) return;
    if (document.getElementById('wayon-daily-mounts-css')) return;
    const link = document.createElement('link');
    link.id = 'wayon-daily-mounts-css';
    link.rel = 'stylesheet';
    link.href = `./daily-mounts.css?v=${ASSET_VER}`;
    document.head.appendChild(link);
  }

  function make(tag, cls = '', text = '') {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  }

  function attachLightDismiss(dialog) {
    dialog.setAttribute('closedby', 'any');
    if (typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype) return;
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let downOut = false;
    dialog.addEventListener('pointerdown', (e) => { downOut = isOutside(e); });
    dialog.addEventListener('pointerup', (e) => {
      if (downOut && isOutside(e)) dialog.close();
      downOut = false;
    });
  }

  function notify(flashFn, msg, isErr = false) {
    if (typeof flashFn === 'function') {
      flashFn(msg, isErr);
      return;
    }
    if (typeof globalThis.wayonFlash === 'function') {
      globalThis.wayonFlash(msg, isErr);
    }
  }

  function makeActionBtn(cls, label, onClick, { svg = '', tip = '' } = {}) {
    const b = make('button', cls);
    b.type = 'button';
    if (svg) b.insertAdjacentHTML('beforeend', svg);
    if (label) b.appendChild(make('span', '', label));
    if (tip) {
      b.title = tip;
      b.dataset.tip = tip;
    }
    if (!label && tip) b.setAttribute('aria-label', tip);
    b.onclick = (e) => {
      e?.preventDefault?.();
      e?.stopPropagation?.();
      return onClick?.(e);
    };
    return b;
  }

  // ==================== In-Place Execution Handlers ====================

  async function assignSpeakingToStudent(student, topicSlug, opts = {}) {
    const cleanStu = String(student || '').trim();
    const cleanSlug = String(topicSlug || '').trim();
    if (!cleanStu || !cleanSlug) return false;
    const isApi = globalThis.wayonIeltsSpeaking;
    if (typeof isApi?.assignTopicToStudent === 'function') {
      return isApi.assignTopicToStudent(cleanStu, cleanSlug);
    }
    const c = resolveClient(opts);
    const ownerId = await resolveOwnerId(opts);
    if (!c || !ownerId) throw new Error('请先登录后再推送口语话题');
    const now = new Date().toISOString();
    const res = await withTimeout(
      c.from('wayon_speaking_assignments').upsert({
        owner_id: ownerId,
        student: cleanStu,
        topic_slug: cleanSlug,
        show_answers: false,
        answer_band: 'both',
        show_zh: true,
        updated_at: now,
      }, { onConflict: 'owner_id,student,topic_slug' }),
      CLOUD_TIMEOUT_MS,
      '推送口语话题超时'
    );
    if (res?.error) throw res.error;
    return true;
  }

  // ==================== Unified 5-Source Picker Dialog ====================

  let lastPickedSourceTab = '';

  function openPicker(opts = {}) {
    ensureStyles();
    const student = String(opts.student || '').trim();
    const initialDay = normDay(opts.day || todayIso());
    const flash = opts.flash;
    const todayStr = todayIso();
    const tomorrowStr = addDaysIso(todayStr, 1);

    const dlg = make('dialog', 'dm-dialog dm-picker');
    dlg.setAttribute('aria-label', '选择挂载任务');
    attachLightDismiss(dlg);

    let targetDay = initialDay;
    let activeTab = lastPickedSourceTab || 'supplement';
    let searchQuery = '';
    let suppCat = '全部';
    let suppSeries = '全部';
    let lmScope = 'student'; // 'student' | 'all'
    let lmType = '全部';
    let spPart = '全部';
    let rdBook = '全部';
    let rdGranularity = 'test'; // 'test' | 'passage'
    let mrCat = '全部';
    let mrMode = '朗读';
    let busy = false;
    let autoInitialized = false;

    const pickedMap = new Map(); // itemKey -> draft
    const expandedPreviewKeys = new Set(); // itemKey
    let existingKeys = new Set();
    let recentMountMap = collectRecentStudentMounts(student, targetDay);

    const dataState = {
      supplement: { loading: false, loaded: false, items: [], error: '' },
      lesson_mount: { loading: false, loaded: false, items: [], error: '' },
      ielts_speaking: { loading: false, loaded: false, items: [], error: '' },
      ielts_reading: { loading: false, loaded: false, items: [], error: '' },
      passage: { loading: false, loaded: false, items: [], error: '' },
    };

    // Header
    const head = make('div', 'dm-dlg-head');
    const titleGrp = make('div', 'dm-dlg-title-grp');
    const titleEl = make('h3', 'dm-dlg-title', '选择挂载任务');
    const ctxPill = make('span', 'dm-dlg-ctx-pill', `${student} · ${shortMd(targetDay)}`);
    titleGrp.append(titleEl, ctxPill);
    const closeBtn = makeActionBtn('dm-dlg-close', '', () => dlg.close(), { svg: SVG.close, tip: '关闭' });
    head.append(titleGrp, closeBtn);

    // Controls (tabs + search + subfilters)
    const controls = make('div', 'dm-picker-controls');
    const topRow = make('div', 'dm-picker-top-row');
    const tabBar = make('div', 'dm-src-tabs');
    tabBar.setAttribute('role', 'tablist');

    const searchWrap = make('div', 'dm-search-box');
    searchWrap.insertAdjacentHTML('beforeend', SVG.search);
    const searchInput = make('input', 'dm-search-input');
    searchInput.type = 'search';
    searchInput.autofocus = true;
    searchInput.placeholder = '搜标题 / 系列 / 话题 / 剑雅号…';
    searchInput.setAttribute('aria-label', '搜索资料库任务');
    const searchClear = makeActionBtn('dm-search-clear', '', () => {
      searchQuery = '';
      searchInput.value = '';
      searchClear.hidden = true;
      renderBody();
      searchInput.focus();
    }, { svg: SVG.close, tip: '清空搜索' });
    searchClear.hidden = true;
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value;
      searchClear.hidden = !searchQuery;
      renderBody();
    });
    searchWrap.append(searchInput, searchClear);
    topRow.append(tabBar, searchWrap);

    const subfilters = make('div', 'dm-subfilters');
    controls.append(topRow, subfilters);

    // Body
    const body = make('div', 'dm-picker-body');

    // Footer
    const foot = make('div', 'dm-dlg-foot');
    const footLeft = make('div', 'dm-foot-left');
    const countEl = make('span', 'dm-foot-count', '已选 0 项');
    const clearPickBtn = makeActionBtn('dm-btn ghost', '清空', () => {
      pickedMap.clear();
      renderTabs();
      renderBody();
      renderFooter();
    }, { tip: '清空所有已选任务' });
    clearPickBtn.hidden = true;
    footLeft.append(countEl, clearPickBtn);

    const footRight = make('div', 'dm-foot-right');
    const daySeg = make('div', 'dm-day-seg');
    const btnToday = make('button', 'dm-day-btn', `今天 ${shortMd(todayStr)}`);
    btnToday.type = 'button';
    const btnTomorrow = make('button', 'dm-day-btn', `明天 ${shortMd(tomorrowStr)}`);
    btnTomorrow.type = 'button';
    const dateInput = make('input', 'dm-date-input');
    dateInput.type = 'date';
    dateInput.value = targetDay;
    dateInput.setAttribute('aria-label', '挂载日期');

    const setTargetDay = async (nextDay) => {
      targetDay = normDay(nextDay);
      dateInput.value = targetDay;
      ctxPill.textContent = `${student} · ${shortMd(targetDay)}`;
      await refreshExistingKeys();
      renderBody();
      renderFooter();
    };

    btnToday.onclick = () => { void setTargetDay(todayStr); };
    btnTomorrow.onclick = () => { void setTargetDay(tomorrowStr); };
    dateInput.onchange = () => { if (dateInput.value) void setTargetDay(dateInput.value); };
    daySeg.append(btnToday, btnTomorrow);

    const submitBtn = make('button', 'dm-btn pri', '挂载');
    submitBtn.type = 'button';
    submitBtn.disabled = true;
    submitBtn.onclick = async () => {
      if (busy || !pickedMap.size) return;
      busy = true;
      submitBtn.disabled = true;
      submitBtn.textContent = '挂载中…';
      try {
        const allPicked = [...pickedMap.values()];
        const passageDrafts = allPicked.filter((d) => d.source_kind === 'passage');
        const mountDrafts = allPicked.filter((d) => d.source_kind !== 'passage');

        let mountAdded = 0;
        let passageAdded = 0;
        if (mountDrafts.length) {
          const res = await addMountsForStudent(targetDay, student, mountDrafts, opts);
          mountAdded = res.added.length;
        }
        if (passageDrafts.length) {
          const mr = globalThis.wayonMorningReading;
          const pIds = passageDrafts.map((d) => Number(d.meta?.passage_id || d.ref_id)).filter((n) => Number.isFinite(n));
          if (typeof mr?.assignPassages === 'function' && pIds.length) {
            const assigned = await mr.assignPassages(targetDay, student, pIds, mrMode);
            passageAdded = Array.isArray(assigned) ? assigned.length : pIds.length;
          } else {
            throw new Error('晨读模块尚未就绪，请稍候重试');
          }
        }
        const parts = [];
        if (mountAdded) parts.push(`已挂载 ${mountAdded} 项到 ${shortMd(targetDay)}`);
        if (passageAdded) parts.push(`已派发 ${passageAdded} 篇晨读美文`);
        notify(flash, parts.length ? parts.join('，') : '所选任务均已存在');
        if (mountAdded && typeof opts.onMounted === 'function') opts.onMounted(targetDay, student);
        if (passageAdded && typeof opts.onMorningAssigned === 'function') opts.onMorningAssigned(targetDay, student);
        dlg.close();
      } catch (err) {
        notify(flash, '挂载失败：' + (err?.message || err), true);
        busy = false;
        renderFooter();
      }
    };

    footRight.append(daySeg, dateInput, submitBtn);
    foot.append(footLeft, footRight);

    dlg.append(head, controls, body, foot);
    dlg.addEventListener('close', () => dlg.remove(), { once: true });
    document.body.appendChild(dlg);
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');

    async function refreshExistingKeys() {
      try {
        const cur = await getStudentMounts(targetDay, student, opts);
        existingKeys = new Set(cur.map(itemKey));
      } catch {
        existingKeys = new Set();
      }
      recentMountMap = collectRecentStudentMounts(student, targetDay);
    }

    function countPickedForTab(tabKey) {
      let n = 0;
      for (const d of pickedMap.values()) {
        if (d.source_kind === tabKey) n++;
      }
      return n;
    }

    function renderTabs() {
      tabBar.textContent = '';
      for (const t of SOURCE_TABS) {
        const b = make('button', `dm-src-tab${activeTab === t.key ? ' on' : ''}`);
        b.type = 'button';
        b.dataset.sourceTab = t.key;
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', activeTab === t.key ? 'true' : 'false');
        b.appendChild(make('span', '', t.label));
        if (countPickedForTab(t.key) > 0) {
          b.appendChild(make('span', 'dm-src-tab-dot'));
        }
        b.onclick = () => {
          if (activeTab === t.key) return;
          activeTab = t.key;
          lastPickedSourceTab = t.key;
          renderTabs();
          void ensureTabLoaded(t.key);
          renderSubfilters();
          renderBody();
        };
        tabBar.appendChild(b);
      }
    }

    function renderSubfilters() {
      subfilters.textContent = '';
      const st = dataState[activeTab];
      const mkPill = (label, active, onClick) => {
        const p = make('button', `dm-filter-pill${active ? ' on' : ''}`, label);
        p.type = 'button';
        p.onclick = () => { onClick(); renderSubfilters(); renderBody(); };
        return p;
      };
      if (activeTab === 'supplement') {
        const sheets = st.items || [];
        const cats = ['全部', ...new Set(sheets.map((s) => s.category).filter(Boolean))];
        if (!cats.includes(suppCat)) suppCat = '全部';
        for (const c of cats) {
          subfilters.appendChild(mkPill(c, suppCat === c, () => { suppCat = c; suppSeries = '全部'; }));
        }
        const catPool = suppCat === '全部' ? sheets : sheets.filter((s) => s.category === suppCat);
        const seriesList = [...new Set(catPool.map((s) => s.series).filter(Boolean))];
        if (seriesList.length > 1) {
          if (suppSeries !== '全部' && !seriesList.includes(suppSeries)) suppSeries = '全部';
          for (const sr of ['全部', ...seriesList]) {
            if (sr === '全部' && suppSeries === '全部') continue;
            subfilters.appendChild(mkPill(sr === '全部' ? '全系列' : sr, suppSeries === sr, () => { suppSeries = sr; }));
          }
        }
      } else if (activeTab === 'lesson_mount') {
        subfilters.appendChild(mkPill(`仅看 ${student}`, lmScope === 'student', () => { lmScope = 'student'; }));
        subfilters.appendChild(mkPill('全部学员', lmScope === 'all', () => { lmScope = 'all'; }));
        for (const [k, lbl] of [['全部', '全部类型'], ['sentence_build', '写作造句'], ['reading_cloze', '阅读完型'], ['recitation', '随课背诵']]) {
          subfilters.appendChild(mkPill(lbl, lmType === k, () => { lmType = k; }));
        }
      } else if (activeTab === 'ielts_speaking') {
        for (const [k, lbl] of [['全部', '全部'], ['part1', 'Part 1'], ['part23', 'Part 2&3']]) {
          subfilters.appendChild(mkPill(lbl, spPart === k, () => { spPart = k; }));
        }
      } else if (activeTab === 'ielts_reading') {
        const tests = st.items || [];
        const books = ['全部', ...new Set(tests.map((t) => t.book).filter(Boolean))];
        if (!books.includes(rdBook)) rdBook = '全部';
        for (const b of books) {
          subfilters.appendChild(mkPill(b === '全部' ? '全部剑雅' : `C${b}`, rdBook === b, () => { rdBook = b; }));
        }
        subfilters.appendChild(mkPill('整套', rdGranularity === 'test', () => { rdGranularity = 'test'; }));
        subfilters.appendChild(mkPill('按篇 P1-P3', rdGranularity === 'passage', () => { rdGranularity = 'passage'; }));
      } else if (activeTab === 'passage') {
        const ps = st.items || [];
        const cats = ['全部', ...new Set(ps.map((p) => p.category).filter(Boolean))];
        if (!cats.includes(mrCat)) mrCat = '全部';
        for (const c of cats.slice(0, 8)) {
          subfilters.appendChild(mkPill(c, mrCat === c, () => { mrCat = c; }));
        }
        subfilters.appendChild(mkPill('朗读', mrMode === '朗读', () => { mrMode = '朗读'; }));
        subfilters.appendChild(mkPill('精读', mrMode === '精读', () => { mrMode = '精读'; }));
        subfilters.appendChild(make('span', 'dm-filter-hint', '选入后自动落至该生「晨读」'));
      }
    }

    function getFilteredDrafts() {
      const st = dataState[activeTab];
      const q = searchQuery.trim().toLowerCase();
      const raw = st.items || [];
      let drafts = [];

      if (activeTab === 'supplement') {
        drafts = raw
          .filter((s) => (suppCat === '全部' || s.category === suppCat) && (suppSeries === '全部' || s.series === suppSeries))
          .map((s) => ({
            draft: buildDraftFromSupplement(s),
            rawItem: s,
            passageNum: null,
            tag: s.series || s.category || '补充',
            extraBadge: s.payload?.quiz_mode === 'choice' ? '选择题' : '',
          }));
      } else if (activeTab === 'lesson_mount') {
        drafts = raw
          .filter((m) => {
            if (lmScope === 'student' && !sameStudentName(m.learner, student)) return false;
            if (lmType !== '全部' && m.mount_type !== lmType) return false;
            return true;
          })
          .map((m) => ({
            draft: buildDraftFromLessonMount(m),
            rawItem: m,
            passageNum: null,
            tag: LESSON_MOUNT_TYPE_LABEL[m.mount_type] || '随课',
            extraBadge: m.status === 'passed' ? '已通过' : (m.status === 'needs_review' ? '需复盘' : '待抽背'),
          }));
      } else if (activeTab === 'ielts_speaking') {
        drafts = raw
          .filter((t) => spPart === '全部' || t.part === spPart)
          .map((t) => ({
            draft: buildDraftFromSpeakingTopic(t),
            rawItem: t,
            passageNum: null,
            tag: t.part === 'part1' ? 'Part 1' : 'Part 2&3',
            extraBadge: t.season || '',
          }));
      } else if (activeTab === 'ielts_reading') {
        const filteredTests = raw.filter((t) => rdBook === '全部' || t.book === rdBook);
        for (const t of filteredTests) {
          if (rdGranularity === 'passage' && Array.isArray(t.passages) && t.passages.length) {
            for (let i = 0; i < t.passages.length; i++) {
              const pNum = Number(t.passages[i]?.passage_num || t.passages[i]?.num || i + 1);
              drafts.push({
                draft: buildDraftFromReadingTest(t, pNum),
                rawItem: t,
                passageNum: pNum,
                tag: t.test_code,
                extraBadge: `P${pNum}`,
              });
            }
          } else {
            drafts.push({
              draft: buildDraftFromReadingTest(t, null),
              rawItem: t,
              passageNum: null,
              tag: t.book ? `C${t.book}` : '题库',
              extraBadge: '',
            });
          }
        }
      } else if (activeTab === 'passage') {
        drafts = raw
          .filter((p) => mrCat === '全部' || p.category === mrCat)
          .map((p) => ({
            draft: buildDraftFromPassage(p),
            rawItem: p,
            passageNum: null,
            tag: p.category || '美文',
            extraBadge: mrMode,
          }));
      }

      if (q) {
        drafts = drafts.filter(({ draft, tag }) => {
          const hay = `${draft?.title || ''} ${draft?.subtitle || ''} ${tag || ''}`.toLowerCase();
          return hay.includes(q);
        });
      }
      return drafts.filter((x) => x.draft);
    }

    function buildPreviewPanel(draft, rawItem, passageNum) {
      const summary = buildPreviewSummary(draft.source_kind, rawItem, { passageNum });
      const panel = make('div', 'dm-pick-preview');
      panel.onclick = (e) => { e?.stopPropagation?.(); };
      const ul = make('ul', 'dm-preview-list');
      for (const ln of summary.lines) {
        const li = make('li', 'dm-preview-item');
        if (ln.lead) li.appendChild(make('span', 'dm-preview-lead', ln.lead));
        li.appendChild(make('span', 'dm-preview-txt', ln.text));
        ul.appendChild(li);
      }
      panel.appendChild(ul);
      const footNotes = [];
      if (summary.totalCount > summary.lines.length) {
        footNotes.push(`共 ${summary.totalCount} 条，展示前 ${summary.lines.length} 条`);
      }
      if (summary.metaNote) footNotes.push(summary.metaNote);
      if (footNotes.length) {
        panel.appendChild(make('div', 'dm-preview-more', footNotes.join(' · ')));
      }
      return panel;
    }

    function renderBody() {
      body.textContent = '';
      const st = dataState[activeTab];
      if (st.loading && !st.loaded) {
        body.appendChild(make('div', 'dm-picker-empty', '正在读取资料库…'));
        return;
      }
      if (st.error) {
        body.appendChild(make('div', 'dm-picker-empty', st.error));
        return;
      }
      const rows = getFilteredDrafts();
      if (!rows.length) {
        const emptyText = activeTab === 'lesson_mount' && lmScope === 'student'
          ? `「${student}」暂无随课背诵挂载题，可切到「全部学员」或其他资料库选择`
          : '没有匹配的任务';
        body.appendChild(make('div', 'dm-picker-empty', emptyText));
        return;
      }

      const limit = Math.min(rows.length, 150);
      for (let i = 0; i < limit; i++) {
        const { draft, rawItem, passageNum, tag, extraBadge } = rows[i];
        const k = itemKey(draft);
        const alreadyMounted = draft.source_kind !== 'passage' && existingKeys.has(k);
        const recentInfo = (!alreadyMounted && draft.source_kind !== 'passage') ? recentMountMap.get(k) : null;
        const isPicked = pickedMap.has(k);
        const isPreviewOpen = expandedPreviewKeys.has(k);

        const row = make('div', `dm-pick-row${isPicked ? ' is-picked' : ''}${alreadyMounted ? ' is-mounted' : ''}`);
        const rowTop = make('div', 'dm-pick-row-top');
        const chk = make('input', 'dm-pick-chk');
        chk.type = 'checkbox';
        chk.checked = alreadyMounted || isPicked;
        chk.disabled = alreadyMounted;
        chk.setAttribute('aria-label', draft.title);

        const main = make('div', 'dm-pick-main');
        const titleLine = make('div', 'dm-pick-title-line');
        titleLine.appendChild(make('span', 'dm-pick-title', draft.title));
        if (tag) titleLine.appendChild(make('span', `dm-tag kind-${draft.source_kind}`, tag));
        if (extraBadge) titleLine.appendChild(make('span', 'dm-tag', extraBadge));
        main.appendChild(titleLine);
        if (draft.subtitle) main.appendChild(make('div', 'dm-pick-sub', draft.subtitle));

        const right = make('div', 'dm-pick-right');
        if (alreadyMounted) {
          right.appendChild(make('span', 'dm-status is-done', '当日已挂'));
        } else if (recentInfo) {
          const badge = make('span', 'dm-recent-badge', `已挂 ${shortMd(recentInfo.lastDay)}`);
          const statusNote = recentInfo.status === 'done'
            ? (recentInfo.resultText ? `已完成 · ${recentInfo.resultText}` : '已完成')
            : (recentInfo.status === 'needs_review' ? '需复盘' : '待查');
          const tip = `近期已给 ${student} 挂载（${recentInfo.lastDay} · ${statusNote}${recentInfo.count > 1 ? ` · 共 ${recentInfo.count} 次` : ''}）`;
          badge.title = tip;
          badge.dataset.tip = tip;
          right.appendChild(badge);
        }

        let previewPanel = null;
        const previewBtn = make('button', 'dm-preview-btn');
        previewBtn.type = 'button';
        previewBtn.setAttribute('aria-expanded', isPreviewOpen ? 'true' : 'false');
        previewBtn.setAttribute('aria-label', `预览「${draft.title}」内容摘要`);
        const previewLbl = make('span', '', isPreviewOpen ? '收起' : '预览');
        previewBtn.appendChild(previewLbl);
        previewBtn.insertAdjacentHTML('beforeend', SVG.chevronDown);
        previewBtn.onclick = (e) => {
          e?.preventDefault?.();
          e?.stopPropagation?.();
          if (expandedPreviewKeys.has(k)) {
            expandedPreviewKeys.delete(k);
            previewBtn.setAttribute('aria-expanded', 'false');
            previewLbl.textContent = '预览';
            if (previewPanel) {
              previewPanel.remove();
              previewPanel = null;
            }
          } else {
            expandedPreviewKeys.add(k);
            previewBtn.setAttribute('aria-expanded', 'true');
            previewLbl.textContent = '收起';
            if (!previewPanel) {
              previewPanel = buildPreviewPanel(draft, rawItem, passageNum);
              row.appendChild(previewPanel);
            }
          }
        };
        right.appendChild(previewBtn);

        const toggle = () => {
          if (alreadyMounted) return;
          if (pickedMap.has(k)) pickedMap.delete(k);
          else pickedMap.set(k, draft);
          renderTabs();
          renderBody();
          renderFooter();
        };
        chk.onchange = toggle;
        row.onclick = (e) => {
          const t = e?.target;
          if (t === chk || t === previewBtn) return;
          if (typeof t?.closest === 'function' && t.closest('.dm-preview-btn, .dm-pick-preview')) return;
          toggle();
        };

        rowTop.append(chk, main, right);
        row.appendChild(rowTop);
        if (isPreviewOpen) {
          previewPanel = buildPreviewPanel(draft, rawItem, passageNum);
          row.appendChild(previewPanel);
        }
        body.appendChild(row);
      }
      if (rows.length > limit) {
        body.appendChild(make('div', 'dm-picker-empty', `已显示前 ${limit} 项，输入关键词可快速精筛`));
      }
    }

    function renderFooter() {
      const n = pickedMap.size;
      countEl.textContent = `已选 ${n} 项`;
      clearPickBtn.hidden = n === 0;
      btnToday.classList.toggle('on', targetDay === todayStr);
      btnTomorrow.classList.toggle('on', targetDay === tomorrowStr);
      const dayTag = targetDay === todayStr ? '今天' : (targetDay === tomorrowStr ? '明天' : shortMd(targetDay));
      submitBtn.disabled = busy || n === 0;
      submitBtn.textContent = n > 0 ? `挂载到${dayTag} (${n})` : `挂载到${dayTag}`;
    }

    async function ensureTabLoaded(tabKey) {
      const st = dataState[tabKey];
      if (!st || st.loaded || st.loading) return;
      st.loading = true;
      st.error = '';
      if (activeTab === tabKey) renderBody();
      try {
        if (tabKey === 'supplement') st.items = await loadSupplementsCatalog(opts);
        else if (tabKey === 'lesson_mount') st.items = await loadLessonMountsCatalog(opts);
        else if (tabKey === 'ielts_speaking') st.items = await loadSpeakingCatalog(opts);
        else if (tabKey === 'ielts_reading') st.items = await loadReadingCatalog(opts);
        else if (tabKey === 'passage') st.items = await loadPassagesCatalog();
        st.loaded = true;
      } catch (err) {
        st.error = '读取失败：' + (err?.message || err);
      } finally {
        st.loading = false;
        if (activeTab === tabKey) {
          renderSubfilters();
          renderBody();
        }
      }
    }

    // Smart initial tab + exclusive series auto-select + recent mount history hydration
    (async () => {
      await Promise.all([
        refreshExistingKeys(),
        loadRecentDays(opts, targetDay),
        ensureTabLoaded('supplement'),
        ensureTabLoaded('lesson_mount'),
      ]);
      recentMountMap = collectRecentStudentMounts(student, targetDay);
      if (!autoInitialized) {
        autoInitialized = true;
        const supps = dataState.supplement.items || [];
        const matchedSupp = supps.find((s) => {
          const ds = Array.isArray(s.payload?.default_students) ? s.payload.default_students : [];
          if (ds.some((n) => sameStudentName(n, student))) return true;
          return Boolean(s.series && student && String(s.series).includes(student.replace(/[A-Za-z\s]+$/g, '')));
        });
        const matchedLm = (dataState.lesson_mount.items || []).some((m) => sameStudentName(m.learner, student));
        if (!lastPickedSourceTab) {
          if (matchedSupp) {
            activeTab = 'supplement';
            if (matchedSupp.series) suppSeries = matchedSupp.series;
          } else if (matchedLm) {
            activeTab = 'lesson_mount';
          } else {
            activeTab = 'supplement';
          }
        } else if (activeTab === 'supplement' && matchedSupp?.series) {
          suppSeries = matchedSupp.series;
        }
      }
      renderTabs();
      renderSubfilters();
      renderBody();
      renderFooter();
      if (!dataState[activeTab].loaded) void ensureTabLoaded(activeTab);
    })();

    renderTabs();
    renderFooter();
    return dlg;
  }

  // ==================== Reverse Quick-Dispatch Modal (from 资料 → 学生当天抽背) ====================

  function openQuickDispatch(draftItems, opts = {}) {
    ensureStyles();
    const list = (Array.isArray(draftItems) ? draftItems : [draftItems]).map(normalizeMountItem).filter(Boolean);
    if (!list.length) {
      notify(opts.flash, '请先选择要挂载的任务', true);
      return null;
    }
    const todayStr = todayIso();
    const tomorrowStr = addDaysIso(todayStr, 1);
    let targetDay = normDay(opts.defaultDay || todayStr);

    const suggested = new Set();
    for (const s of (Array.isArray(opts.defaultStudents) ? opts.defaultStudents : [])) {
      if (String(s || '').trim()) suggested.add(String(s).trim());
    }
    for (const it of list) {
      for (const s of (Array.isArray(it.meta?.default_students) ? it.meta.default_students : [])) {
        if (String(s || '').trim()) suggested.add(String(s).trim());
      }
      if (it.meta?.learner) suggested.add(String(it.meta.learner).trim());
    }

    const rosterRaw = [];
    if (typeof opts.getStudents === 'function') {
      try { rosterRaw.push(...(opts.getStudents() || [])); } catch {}
    } else if (typeof globalThis.wayonVocab?.getActiveStudents === 'function') {
      try { rosterRaw.push(...(globalThis.wayonVocab.getActiveStudents() || [])); } catch {}
    }
    const studentPool = [];
    const seenStu = new Set();
    for (const name of [...suggested, ...rosterRaw]) {
      const clean = String(name || '').trim();
      if (!clean || seenStu.has(clean)) continue;
      seenStu.add(clean);
      studentPool.push(clean);
    }

    const pickedStudents = new Set();
    if (suggested.size === 1) pickedStudents.add([...suggested][0]);

    const dlg = make('dialog', 'dm-dialog dm-dispatch');
    dlg.setAttribute('aria-label', '挂载到学生当天抽背');
    attachLightDismiss(dlg);

    const head = make('div', 'dm-dlg-head');
    const titleGrp = make('div', 'dm-dlg-title-grp');
    titleGrp.append(make('h3', 'dm-dlg-title', '挂到学生抽背'), make('span', 'dm-dlg-ctx-pill', `${list.length} 项`));
    head.append(titleGrp, makeActionBtn('dm-dlg-close', '', () => dlg.close(), { svg: SVG.close, tip: '关闭' }));

    const body = make('div', 'dm-dispatch-body');
    const sumBox = make('div', 'dm-dispatch-summary');
    sumBox.textContent = list.length === 1
      ? list[0].title
      : `${list[0].title} 等 ${list.length} 项`;
    body.appendChild(sumBox);

    // Student picker section
    const stuSec = make('div', 'dm-dispatch-sec');
    stuSec.appendChild(make('div', 'dm-dispatch-label', '选择学生（可多选）'));
    const stuSearch = make('input', 'dm-search-input');
    stuSearch.type = 'search';
    stuSearch.placeholder = '搜学生姓名，或直接输入新姓名后按回车…';
    stuSearch.style.paddingLeft = '12px';
    const stuGrid = make('div', 'dm-stu-grid');

    const renderStudents = () => {
      stuGrid.textContent = '';
      const q = stuSearch.value.trim().toLowerCase();
      const filtered = studentPool.filter((n) => !q || n.toLowerCase().includes(q));
      for (const name of filtered) {
        const chip = make('button', `dm-stu-chip${pickedStudents.has(name) ? ' on' : ''}${suggested.has(name) ? ' is-suggested' : ''}`, name);
        chip.type = 'button';
        chip.onclick = () => {
          if (pickedStudents.has(name)) pickedStudents.delete(name);
          else pickedStudents.add(name);
          renderStudents();
          syncSubmit();
        };
        stuGrid.appendChild(chip);
      }
      if (!filtered.length && q) {
        const addCustom = make('button', 'dm-stu-chip is-suggested', `+ 添加「${stuSearch.value.trim()}」`);
        addCustom.type = 'button';
        addCustom.onclick = () => {
          const clean = stuSearch.value.trim();
          if (!studentPool.includes(clean)) studentPool.unshift(clean);
          pickedStudents.add(clean);
          stuSearch.value = '';
          renderStudents();
          syncSubmit();
        };
        stuGrid.appendChild(addCustom);
      }
    };
    stuSearch.addEventListener('input', renderStudents);
    stuSearch.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && stuSearch.value.trim()) {
        e.preventDefault();
        const clean = stuSearch.value.trim();
        const hit = studentPool.find((n) => n.toLowerCase() === clean.toLowerCase()) || clean;
        if (!studentPool.includes(hit)) studentPool.unshift(hit);
        pickedStudents.add(hit);
        stuSearch.value = '';
        renderStudents();
        syncSubmit();
      }
    });
    stuSec.append(stuSearch, stuGrid);
    body.appendChild(stuSec);

    // Day picker section
    const daySec = make('div', 'dm-dispatch-sec');
    daySec.appendChild(make('div', 'dm-dispatch-label', '挂载日期'));
    const dayRow = make('div', 'dm-foot-right');
    dayRow.style.marginLeft = '0';
    const daySeg = make('div', 'dm-day-seg');
    const bToday = make('button', 'dm-day-btn', `今天 ${shortMd(todayStr)}`);
    bToday.type = 'button';
    const bTomorrow = make('button', 'dm-day-btn', `明天 ${shortMd(tomorrowStr)}`);
    bTomorrow.type = 'button';
    const dInp = make('input', 'dm-date-input');
    dInp.type = 'date';
    dInp.value = targetDay;
    const syncDayUi = () => {
      bToday.classList.toggle('on', targetDay === todayStr);
      bTomorrow.classList.toggle('on', targetDay === tomorrowStr);
      dInp.value = targetDay;
      syncSubmit();
    };
    bToday.onclick = () => { targetDay = todayStr; syncDayUi(); };
    bTomorrow.onclick = () => { targetDay = tomorrowStr; syncDayUi(); };
    dInp.onchange = () => { if (dInp.value) { targetDay = normDay(dInp.value); syncDayUi(); } };
    daySeg.append(bToday, bTomorrow);
    dayRow.append(daySeg, dInp);
    daySec.appendChild(dayRow);
    body.appendChild(daySec);

    // Footer
    const foot = make('div', 'dm-dlg-foot');
    const cancelBtn = makeActionBtn('dm-btn', '取消', () => dlg.close());
    const confirmBtn = make('button', 'dm-btn pri', '确认挂载');
    confirmBtn.type = 'button';
    let saving = false;
    const syncSubmit = () => {
      const cnt = pickedStudents.size;
      const dayLbl = targetDay === todayStr ? '今天' : (targetDay === tomorrowStr ? '明天' : shortMd(targetDay));
      confirmBtn.disabled = saving || cnt === 0;
      confirmBtn.textContent = cnt > 0 ? `挂到${dayLbl}抽背 (${cnt} 人)` : '请先选学生';
    };
    confirmBtn.onclick = async () => {
      if (saving || !pickedStudents.size) return;
      saving = true;
      syncSubmit();
      try {
        let totalAdded = 0;
        for (const stu of pickedStudents) {
          const res = await addMountsForStudent(targetDay, stu, list, opts);
          totalAdded += res.added.length;
        }
        const stuList = [...pickedStudents].join('、');
        notify(opts.flash, totalAdded > 0
          ? `已挂载 ${totalAdded} 项到 ${stuList}（${shortMd(targetDay)} 抽背）`
          : `${stuList} 在 ${shortMd(targetDay)} 已挂载过所选任务`);
        if (typeof opts.onMounted === 'function') opts.onMounted(targetDay, [...pickedStudents]);
        dlg.close();
      } catch (err) {
        notify(opts.flash, '挂载失败：' + (err?.message || err), true);
        saving = false;
        syncSubmit();
      }
    };
    foot.append(cancelBtn, confirmBtn);

    dlg.append(head, body, foot);
    dlg.addEventListener('close', () => dlg.remove(), { once: true });
    document.body.appendChild(dlg);
    renderStudents();
    syncDayUi();
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
    return dlg;
  }

  // ==================== In-Place Quiz Panel Renderer (`抽背 › 挂载`) ====================

  async function renderMountPane(paneEl, ctx = {}) {
    ensureStyles();
    if (!paneEl) return [];
    const student = String(ctx.student || '').trim();
    const day = normDay(ctx.day || todayIso());
    const flash = ctx.flash;
    const isStale = () => typeof ctx.stale === 'function' && ctx.stale();

    const redraw = async (force = false) => {
      await renderMountPane(paneEl, { ...ctx, force });
    };

    const cachedList = !ctx.force ? getCachedStudentMounts(day, student) : null;
    if (!cachedList) {
      paneEl.textContent = '';
      paneEl.appendChild(make('div', 'vq-empty', '加载挂载任务中…'));
    }

    let items = [];
    let liveLessonMounts = [];
    try {
      const [dayItems, lms] = await Promise.all([
        getStudentMounts(day, student, ctx),
        typeof ctx.getLessonMounts === 'function' ? Promise.resolve(ctx.getLessonMounts(false)).catch(() => []) : Promise.resolve([]),
      ]);
      items = dayItems;
      liveLessonMounts = Array.isArray(lms) ? lms : [];
    } catch {
      items = cachedList || [];
    }
    if (isStale()) return items;

    // Reflect live status from wayon_lesson_mounts for lesson_mount references
    const lmById = new Map(liveLessonMounts.filter((m) => m?.id).map((m) => [m.id, m]));
    const resolvedItems = items.map((it) => {
      if (it.source_kind === 'lesson_mount' && lmById.has(it.ref_id)) {
        const live = lmById.get(it.ref_id);
        const liveStatus = live.status === 'passed' ? 'done' : (live.status === 'needs_review' ? 'needs_review' : it.status);
        return { ...it, status: liveStatus, _liveMount: live };
      }
      return it;
    });

    if (typeof ctx.onSummary === 'function') {
      ctx.onSummary(summarizeMounts(resolvedItems));
    }

    paneEl.textContent = '';
    paneEl.className = 'vq-mount-pane dm-pane';

    const openPickerForDay = () => openPicker({
      ...ctx,
      student,
      day,
      onMounted: (mountedDay) => {
        if (mountedDay === day) void redraw(true);
        if (typeof ctx.onChanged === 'function') ctx.onChanged(mountedDay, student);
      },
      onMorningAssigned: (mountedDay) => {
        if (typeof ctx.onMorningAssigned === 'function') ctx.onMorningAssigned(mountedDay, student);
      },
    });

    // Header row (omitted when unified parent 抽背 toolbar already mounts +)
    if (!ctx.hideHeader) {
      const headRow = make('div', 'vq-mount-head dm-head');
      headRow.appendChild(make('span', 'vq-mount-meta dm-meta', resolvedItems.length ? `${resolvedItems.length} 项挂载` : '暂无挂载'));
      const headActs = make('div', 'vq-mount-head-acts dm-head-acts');
      const addBtn = makeActionBtn('fb-btn vq-mount-add-btn is-icon', '', openPickerForDay, {
        svg: SVG.plus,
        tip: '从资料库选择挂载任务',
      });
      addBtn.setAttribute('aria-label', '选择挂载任务');
      headActs.appendChild(addBtn);
      headRow.appendChild(headActs);
      paneEl.appendChild(headRow);
    }

    if (!resolvedItems.length) {
      const empty = make('div', 'vq-mount-empty dm-empty');
      empty.appendChild(make('span', 'dm-empty-txt', '今日暂未安排挂载任务'));
      empty.appendChild(makeActionBtn('dm-empty-btn vq-mount-pick-btn is-icon', '', openPickerForDay, {
        svg: SVG.plus,
        tip: '从资料库选择挂载任务',
      }));
      paneEl.appendChild(empty);
      return resolvedItems;
    }

    const listEl = make('div', 'vq-mount-list dm-list');
    for (const item of resolvedItems) {
      const isDone = item.status === 'done';
      const isReview = item.status === 'needs_review';
      const card = make('div', `dm-card vq-mount-card is-${item.status || 'pending'}`);
      card.dataset.mountKind = item.source_kind;
      card.dataset.refId = item.ref_id;

      // Row 1: source pill + status pill + subtle right tools
      const top = make('div', 'dm-card-top');
      const badges = make('div', 'dm-card-badges');
      const kindLabel = item.source_kind === 'lesson_mount'
        ? (LESSON_MOUNT_TYPE_LABEL[item.meta?.mount_type] || '随课')
        : (SOURCE_BADGE[item.source_kind] || '资料');
      badges.appendChild(make('span', `dm-tag kind-${item.source_kind}`, kindLabel));

      const stText = isDone
        ? (item.result_text ? `✓ ${item.result_text}` : '✓ 已完成')
        : (isReview ? '需复盘' : '待查');
      const stCls = isDone ? 'is-done' : (isReview ? 'is-needs-review' : 'is-pending');
      badges.appendChild(make('span', `dm-status ${stCls}`, stText));

      const tools = make('div', 'dm-card-tools');
      if (item.source_kind !== 'lesson_mount') {
        const doneToggle = makeActionBtn(`dm-icon-btn${isDone ? ' is-done' : ''}`, '', async () => {
          await updateMountStatus(day, student, item.id, isDone ? 'pending' : 'done', isDone ? '' : undefined, ctx);
          await redraw(false);
        }, { svg: SVG.check, tip: isDone ? '标回待查' : '标为已完成' });
        tools.appendChild(doneToggle);
      }
      const rmBtn = makeActionBtn('dm-icon-btn danger dm-remove-btn', '', async () => {
        await removeMountItem(day, student, item.id, ctx);
        notify(flash, `已从当天抽背移除「${item.title}」`);
        await redraw(false);
      }, { svg: SVG.trash, tip: '从当天移除（不删除资料库原件）' });
      tools.appendChild(rmBtn);
      top.append(badges, tools);

      // Row 2: title (with hover tooltip for full subtitle/metadata)
      const titleEl = make('div', 'dm-card-title', item.title);
      if (item.subtitle) {
        titleEl.title = item.subtitle;
        titleEl.dataset.tip = item.subtitle;
      }

      // Row 3: in-place actions per source kind
      const acts = make('div', 'dm-card-acts');

      if (item.source_kind === 'supplement') {
        const resolveSheet = async () => {
          const sheets = await loadSupplementsCatalog(ctx);
          return sheets.find((s) => String(s.id) === item.ref_id || (item.ref_slug && s.slug === item.ref_slug)) || null;
        };
        const isChoice = Boolean(item.meta?.is_choice);
        const isPlainPdf = item.meta?.sheet_kind === 'file_sheet' && !isChoice;

        acts.appendChild(makeActionBtn('dm-act-btn pri dm-act-print is-icon', '', async () => {
          const sheet = await resolveSheet();
          if (!sheet) { notify(flash, '未在补充库中找到该卷子', true); return; }
          if (typeof globalThis.wayonSupplements?.printSheet === 'function') {
            await globalThis.wayonSupplements.printSheet(sheet, { mode: 'student' });
          } else {
            notify(flash, '补充资料模块加载中，请稍候重试', true);
          }
        }, { svg: SVG.print, tip: '一键打印学生空白页' }));

        if (!isPlainPdf) {
          acts.appendChild(makeActionBtn('dm-act-btn check dm-act-check is-icon', '', async () => {
            const sheet = await resolveSheet();
            if (!sheet) { notify(flash, '未在补充库中找到该卷子', true); return; }
            if (typeof globalThis.wayonSupplements?.openCheckDialog === 'function') {
              await globalThis.wayonSupplements.openCheckDialog(sheet, {
                studentName: student,
                dateStr: day,
                onCompleted: async (model) => {
                  const sum = model?.summary || {};
                  const scoreTxt = sum.total ? `${sum.correctCount}/${sum.total} · ${sum.accuracyText || `${sum.accuracyPct}%`}` : '';
                  await updateMountStatus(day, student, item.id, 'done', scoreTxt, ctx);
                  await redraw(false);
                },
              });
            } else {
              notify(flash, '补充资料模块加载中，请稍候重试', true);
            }
          }, { svg: SVG.clipboardCheck, tip: isChoice ? '打开点选批改并自动填入该生姓名' : '打开在线检查并自动填入该生姓名' }));
        }

        acts.appendChild(makeActionBtn('dm-act-btn dm-act-answer is-icon', '', async () => {
          const sheet = await resolveSheet();
          if (!sheet) { notify(flash, '未在补充库中找到该卷子', true); return; }
          if (typeof globalThis.wayonSupplements?.openAnswerDialog === 'function') {
            await globalThis.wayonSupplements.openAnswerDialog(sheet);
          } else {
            notify(flash, '补充资料模块加载中，请稍候重试', true);
          }
        }, { svg: SVG.eye, tip: '速查教师标准答案' }));

      } else if (item.source_kind === 'lesson_mount') {
        const resolveLm = async () => {
          if (item._liveMount) return item._liveMount;
          const all = await loadLessonMountsCatalog(ctx);
          return all.find((m) => String(m.id) === item.ref_id) || null;
        };
        const buildTargetLesson = (m) => {
          const lessons = typeof ctx.getLessons === 'function' ? (ctx.getLessons() || []) : [];
          return lessons.find((l) => l.id === m.lesson_id) || {
            id: m.lesson_id || ('mount-' + m.id),
            learner: m.learner || student,
            subject: m.subject || item.meta?.subject || '写作',
            lesson_date: m.lesson_date || item.meta?.lesson_date || day,
            lesson_code: m.lesson_code || item.meta?.lesson_code || '',
            title: m.title || item.title,
          };
        };
        const isSentence = (item.meta?.mount_type || 'sentence_build') === 'sentence_build';

        acts.appendChild(makeActionBtn('dm-act-btn pri vq-mount-start-btn is-icon', '', async () => {
          const m = await resolveLm();
          if (!m) { notify(flash, '未在随课背诵中找到该题', true); return; }
          const lmApi = globalThis.wayonLessonMounts;
          if (typeof lmApi?.openAssessmentModal === 'function') {
            lmApi.openAssessmentModal(m, buildTargetLesson(m), {
              client: resolveClient(ctx),
              mode: resolveMode(ctx),
              getOwnerId: () => (typeof ctx.getOwnerId === 'function' ? ctx.getOwnerId() : null),
              flash,
              onUpdated: async () => {
                if (typeof ctx.onLessonMountUpdated === 'function') ctx.onLessonMountUpdated();
                const fresh = await loadLessonMountsCatalog(ctx, true).catch(() => []);
                const hit = fresh.find((x) => x.id === m.id);
                if (hit?.status) {
                  await updateMountStatus(day, student, item.id, hit.status === 'passed' ? 'done' : hit.status, undefined, ctx);
                }
                await redraw(true);
              },
            });
          } else {
            notify(flash, '挂载考察组件加载中，请稍候重试', true);
          }
        }, { svg: isSentence ? SVG.play : SVG.check, tip: isSentence ? '开始抽背' : '核查背诵情况' }));

        acts.appendChild(makeActionBtn('dm-act-btn vq-mount-card-btn is-icon', '', async () => {
          const m = await resolveLm();
          if (!m) { notify(flash, '未在随课背诵中找到该题', true); return; }
          const lmApi = globalThis.wayonLessonMounts;
          if (typeof lmApi?.openBattleCardModal !== 'function') {
            notify(flash, '战报卡组件加载中，请稍候重试', true);
            return;
          }
          const targetLesson = buildTargetLesson(m);
          let latestAtt = null;
          if (typeof lmApi.loadLessonMounts === 'function') {
            try {
              const payload = await lmApi.loadLessonMounts(targetLesson, {
                client: resolveClient(ctx),
                mode: resolveMode(ctx),
                getOwnerId: () => (typeof ctx.getOwnerId === 'function' ? ctx.getOwnerId() : null),
                preloadedMounts: [m],
              });
              latestAtt = (payload?.attemptsByMount?.get?.(m.id) || [])[0] || null;
            } catch {}
          }
          if (!latestAtt) {
            notify(flash, '尚无考察记录，请先完成一次抽背', true);
            return;
          }
          lmApi.openBattleCardModal(m, latestAtt, {
            student: targetLesson.learner || student,
            learner: targetLesson.learner || student,
            subject: targetLesson.subject || '',
            lessonDate: targetLesson.lesson_date || '',
            lessonCode: m.lesson_code || targetLesson.lesson_code || '',
            flash,
          });
        }, { svg: SVG.image, tip: '查看战报卡' }));

      } else if (item.source_kind === 'ielts_speaking') {
        const slug = item.ref_slug || item.ref_id;
        acts.appendChild(makeActionBtn('dm-act-btn pri dm-act-speaking-open is-icon', '', () => {
          const url = `./ielts-speaking.html?topic=${encodeURIComponent(slug)}`;
          if (typeof window !== 'undefined' && typeof window.open === 'function') {
            window.open(url, '_blank', 'noopener');
          }
        }, { svg: SVG.external, tip: '新标签打开该口语话题（含范文、计时与朗读）' }));

        acts.appendChild(makeActionBtn('dm-act-btn dm-act-speaking-assign is-icon', '', async () => {
          try {
            await assignSpeakingToStudent(student, slug, ctx);
            notify(flash, `已推送口语话题至「${student}」学生端`);
          } catch (err) {
            notify(flash, '推送失败：' + (err?.message || err), true);
          }
        }, { svg: SVG.send, tip: '同步加入该生永久链接的口语板块' }));

      } else if (item.source_kind === 'ielts_reading') {
        const code = item.meta?.test_code || item.ref_slug || item.ref_id.split(':')[0];
        const pNum = Number(item.meta?.passage_num || 1) || 1;
        acts.appendChild(makeActionBtn('dm-act-btn pri dm-act-reading-practice is-icon', '', () => {
          const url = `./ielts-reading.html?test=${encodeURIComponent(code)}&mode=practice&p=${pNum}`;
          if (typeof window !== 'undefined' && typeof window.open === 'function') {
            window.open(url, '_blank', 'noopener');
          }
        }, { svg: SVG.external, tip: '新标签打开雅思阅读刷题模式' }));

        acts.appendChild(makeActionBtn('dm-act-btn dm-act-reading-analysis is-icon', '', () => {
          const url = `./ielts-reading.html?test=${encodeURIComponent(code)}&mode=analysis&p=${pNum}`;
          if (typeof window !== 'undefined' && typeof window.open === 'function') {
            window.open(url, '_blank', 'noopener');
          }
        }, { svg: SVG.eye, tip: '新标签打开雅思阅读错题分析' }));
      }

      card.append(top, titleEl, acts);
      listEl.appendChild(card);
    }

    paneEl.appendChild(listEl);
    return resolvedItems;
  }

  // ==================== Preview / Test Helpers ====================

  function setPreviewData({ dayDocs = {}, catalog = null } = {}) {
    previewStore.clear();
    dayCache.clear();
    recentDaysLoadedAt = 0;
    recentDaysOwner = '';
    for (const [d, doc] of Object.entries(dayDocs)) {
      const cleanDay = normDay(d);
      const parsed = parseDayDoc(doc, cleanDay);
      previewStore.set(cleanDay, parsed);
      dayCache.set(cleanDay, { doc: parsed, docId: null, loadedAt: Date.now() });
    }
    previewCatalog = catalog;
    lastPickedSourceTab = '';
  }

  function clearCaches() {
    dayCache.clear();
    dayInflight.clear();
    previewStore.clear();
    previewCatalog = null;
    recentDaysLoadedAt = 0;
    recentDaysOwner = '';
    catalogCache.supplements = { list: null, at: 0 };
    catalogCache.speaking = { list: null, at: 0 };
    catalogCache.reading = { list: null, at: 0 };
    catalogCache.passages = { list: null, at: 0 };
    lastPickedSourceTab = '';
  }

  globalThis.wayonDailyMounts = {
    ASSET_VER,
    DOC_SLUG_PREFIX,
    SVG,
    SOURCE_TABS,
    // Pure helpers
    normDay,
    addDaysIso,
    shortMd,
    sameStudentName,
    itemKey,
    normalizeMountItem,
    parseDayDoc,
    summarizeMounts,
    buildDraftFromSupplement,
    buildDraftFromLessonMount,
    buildDraftFromSpeakingTopic,
    buildDraftFromReadingTest,
    buildDraftFromPassage,
    buildPreviewSummary,
    // Store operations
    loadDay,
    getStudentMounts,
    getCachedStudentMounts,
    collectRecentStudentMounts,
    addMountsForStudent,
    removeMountItem,
    updateMountStatus,
    onChanged,
    // UI surfaces
    openPicker,
    openQuickDispatch,
    renderMountPane,
    // Test helpers
    setPreviewData,
    clearCaches,
  };
})();
