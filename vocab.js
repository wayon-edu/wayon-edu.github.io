// 课堂反馈 + 生词本 + 单词抽背.
// Owner-only cloud tables: wayon_lessons (feedback text), wayon_vocab (words), wayon_vocab_lists (课前/课后/补充 lists),
// wayon_vocab_reviews (every answer). Words are picked out of the pasted feedback with the same rules as Manager/vocab_import.py.
// Nothing here assigns homework, edits schedules or sends messages.
(() => {
  if (globalThis.wayonVocab || typeof document === 'undefined') return;
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const btn = (cls, text, onclick, label, tip) => { const b = make('button', cls, text); b.type = 'button'; if (onclick) b.onclick = onclick; if (label) b.setAttribute('aria-label', label); if (tip) { b.dataset.tip = tip; b.title = tip; } return b; };
  const btnSpan = (cls, text, onclick, label, tip) => { const b = make('button', cls); b.type = 'button'; b.append(make('span', '', text)); if (onclick) b.onclick = onclick; if (label) b.setAttribute('aria-label', label); if (tip) { b.dataset.tip = tip; b.title = tip; } return b; };
  let isDragSelectingWords = false;
  const isMultiBatchPhase = p => p === '补充' || p === '错词';
  const SVG_ICON = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    import: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0l-4-4m4 4l4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    paste: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="2.5" width="8" height="4" rx="1"/><path d="M16 4.5h2a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2h2"/><path d="M12 10.5v6m-2.5-2.5L12 16.5l2.5-2.5"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    checkAll: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 13l4 4L15 8.5"/><path d="M10.5 13l4 4L22 9.5"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    sparkle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/></svg>',
    reparse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
    undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
    batch: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M4 12h11M4 18h14"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M18 6l-1 14H7L6 6"/><path d="M10 11v5M14 11v5"/></svg>',
    folderPlus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 10.5v5M9.5 13h5"/></svg>',
    notePlus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8A2.5 2.5 0 0 1 17.5 16H10l-4.5 4v-4H6.5A2.5 2.5 0 0 1 4 13.5z"/><path d="M12 7v5M9.5 9.5h5"/></svg>',
    move: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h6l2 2h10v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M12 14h6M15 11l3 3-3 3"/></svg>',
    organize: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h7M15 7h5M11 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0zM4 17h3M11 17h9M7 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0z"/></svg>',
    userMove: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><path d="M15.5 12h5.5m-2.5-2.5L21 12l-2.5 2.5"/></svg>',
    quizAdd: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h6M4 6l1.2 1.2L7 5M4 12l1.2 1.2L7 11"/><path d="M18.5 15.5v5M16 18h5"/></svg>',
    pick: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l1.5 1.5L8.5 4.5M11 6h9M4 12l1.5 1.5L8.5 10.5M11 12h9M4 18l1.5 1.5L8.5 16.5M11 18h9"/></svg>',
    rec: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.6 4.8L18.5 9.5l-4.9 1.7L12 16l-1.6-4.8-4.9-1.7 4.9-1.7z"/><path d="M19 15l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/></svg>',
    bookAll: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4L3 8.5 12 13l9-4.5z"/><path d="M3 13l9 4.5 9-4.5"/><path d="M3 17.5L12 22l9-4.5"/></svg>',
    history: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><path d="M8.5 6.2c0-.9.98-1.45 1.75-.98l8.6 5.3a1.15 1.15 0 0 1 0 1.96l-8.6 5.3c-.77.47-1.75-.08-1.75-.98V6.2z"/></svg>',
    retryWrong: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/><path d="M12 8v4.5M12 16h.01"/></svg>',
    again: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
    view: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/></svg>',
    skip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M6.2 6.2l11.6 11.6"/></svg>',
    dropDraft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M9.5 9.5l5 5M14.5 9.5l-5 5"/></svg>',
    speaker: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6.5 9H3.5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h3L11 19V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.8a9 9 0 0 1 0 12.4"/></svg>',
    shareLink: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
    portalLink: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14.5 14.5 0 0 1 0 18"/><path d="M12 3a14.5 14.5 0 0 0 0 18"/></svg>',
    library: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H10a2 2 0 0 1 2 2v15a2.5 2.5 0 0 0-2.5-2.5H2z"/><path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H14a2 2 0 0 0-2 2v15a2.5 2.5 0 0 1 2.5-2.5H22z"/></svg>',
    chevronDown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
    copyEn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 7.5h5.2M4.5 12h4.2M4.5 16.5h5.2M4.5 7.5v9M13.3 16.5v-9l6.2 9v-9"/></svg>',
    copyZh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="8" width="14" height="7.5" rx="1.5"/><path d="M12 4.5v15"/></svg>',
    hideEn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.2 17.5L12 6.2l4.8 11.3M8.9 13.8h6.2" opacity=".42"/><path d="M4.5 4.5l15 15"/></svg>',
    hideZh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4.8v2.4M6 7.2h12M15.4 7.2c-.9 4.2-3.9 7.6-8.4 9.9M8.6 7.2c1.2 3.7 4.2 7.1 8.6 9.7" opacity=".42"/><path d="M4.5 4.5l15 15"/></svg>',
    saveDraft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 4.5h10.5l3.5 3.5v11a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1v-13.5a1 1 0 0 1 1-1z"/><path d="M8.5 4.5v4.5h6V4.5"/><path d="M8 20v-5.5h8V20"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11m0 0l-4-4m4 4l4-4"/><path d="M5 19h14"/></svg>',
    expand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4H5a1 1 0 0 0-1 1v3m12-4h3a1 1 0 0 1 1 1v3M4 16v3a1 1 0 0 0 1 1h3m12-4v3a1 1 0 0 1-1 1h-3"/></svg>',
    image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.5"/><path d="M20.5 15.5l-4.5-4.5-6.5 6.5"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
  };
  const iconBtn = (cls, svg, onclick, label, tip) => {
    const b = make('button', ('wayon-icon-btn fb-icon-btn ' + (cls || '')).trim());
    b.type = 'button';
    b.innerHTML = svg;
    if (onclick) b.onclick = onclick;
    if (label) b.setAttribute('aria-label', label);
    const t = tip || label || '';
    if (t) { b.dataset.tip = t; b.title = t; }
    return b;
  };
  const bjDay = (d = new Date()) => new Date((d instanceof Date ? d : new Date(d)).getTime() + 8 * 3600000).toISOString().slice(0, 10);
  const today = () => bjDay();
  const addDays = (d, n) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
  const md = d => d ? Number(d.slice(5, 7)) + '/' + Number(d.slice(8, 10)) : '日期未知';
  const uuid = () => globalThis.crypto?.randomUUID ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  const orderedUuid = (seq = 0, baseMs = Date.now()) => {
    const t = Math.floor(baseMs).toString(16).padStart(12, '0').slice(-12);
    const s = (seq & 0xfff).toString(16).padStart(3, '0');
    const rnd = uuid().replace(/-/g, '');
    const variant = ((parseInt(rnd[16], 16) & 3) | 8).toString(16);
    return t.slice(0, 8) + '-' + t.slice(8, 12) + '-4' + s + '-' + variant + rnd.slice(17, 20) + '-' + rnd.slice(20, 32);
  };
  const plainName = v => String(v || '').replace(/[【】「」]/g, '').trim();
  const parts = v => plainName(v).split(/[&＆/／、,，\s]+/).map(x => x.trim()).filter(Boolean);
  const keyOf = v => parts(v).join('/');
  const samePerson = (p, q) => p === q || (p.length >= 2 && q.length >= 2 && (p.includes(q) || q.includes(p)));   // 彦如 = 聂彦如, Amy = Amy徐畅
  const sameGroup = (a, b) => {   // every student on one side matches a different student on the other
    const x = parts(a), y = parts(b);
    if (x.length !== y.length) return false;
    const left = [...y];
    return x.every(p => { const i = left.findIndex(q => samePerson(p, q)); if (i < 0) return false; left.splice(i, 1); return true; });
  };
  const COURSE_ACRONYM = /^(?:sat|act|map|ap|ib|gre|gmat|toefl|ielts|esl|ket|pet|fce|cet|vip|tpo|cam)$/i;
  function stripCourseSuffix(raw) {
    let t = plainName(raw).replace(/[()（）]/g, '').trim();
    for (;;) {
      const next = t
        .replace(/(?:[-－—\s]*(?:雅思|托福|新托福|SAT|ACT|MAP|AP|IB|GRE|校内英语|校内|能力提升|强化|基础|冲刺|听说|语法阅读|听力|阅读|写作|口语|读写|语法|数学|词汇)?\s*(?:1\s*v\s*1|一对一|1对1|班课|课程|自习|暂停)(?:课程|班)?)+$/i, '')
        .replace(/(?:[-－—\s]+(?:雅思|托福|新托福|SAT|ACT|MAP)(?:基础|强化|冲刺)?(?:课程|班)?|(?:雅思|托福|新托福|SAT|ACT|MAP)(?:基础|强化|冲刺)?(?:课程|班)?)$/i, '')
        .trim();
      if (next === t) break;
      t = next;
    }
    return t;
  }
  const displayStudent = s => {
    const shown = globalThis.wayonDisplayName?.(s) || globalThis.wayonBaseDisplayName?.(s);
    return plainName(stripCourseSuffix(shown || s) || shown || s);
  };
  // ---------- Canonical Learner Normalization (1:1 parity with Manager/vocab_import.py) ----------
  const CANONICAL_MEMBER_ALIAS = {
    ivan: 'Iven', iven: 'Iven',
    leo: 'Leo',
    tiger: 'Tiger', '卢泰戈': 'Tiger', '泰戈': 'Tiger', '卢泰戈tiger': 'Tiger', 'tiger卢泰戈': 'Tiger',
    amy: 'Amy', 'amy徐畅': 'Amy', '徐畅': 'Amy', '徐畅amy': 'Amy',
    '彦如': '聂彦如', '书进': '陈书进', '子珊': '黄子珊', '嘉宝': '丁嘉宝',
    '晨曦': '赖晨曦', '培生': '李培生', '梓培': '汪梓培',
  };
  const LEARNER_SPLIT_RE = /[&＆/／、,，+＋·]|\s+and\s+/i;
  const isPureAsciiStr = s => /^[\x00-\x7F]+$/.test(s);
  function cmpCodePoints(a, b) {
    const pa = [...String(a)], pb = [...String(b)];
    const len = Math.min(pa.length, pb.length);
    for (let i = 0; i < len; i++) {
      const ca = pa[i].codePointAt(0), cb = pb[i].codePointAt(0);
      if (ca !== cb) return ca - cb;
    }
    return pa.length - pb.length;
  }
  function cmpCanonicalMember(a, b) {
    const aa = isPureAsciiStr(a) ? 0 : 1, bb = isPureAsciiStr(b) ? 0 : 1;
    if (aa !== bb) return aa - bb;
    const lc = cmpCodePoints(a.toLowerCase(), b.toLowerCase());
    if (lc !== 0) return lc;
    return cmpCodePoints(a, b);
  }
  function learnerMembers(raw) {
    const stripped = stripCourseSuffix(raw) || plainName(raw);
    if (!stripped) return [];
    return stripped
      .split(LEARNER_SPLIT_RE)
      .map(tok => stripCourseSuffix(tok) || plainName(tok))
      .map(tok => tok.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
  }
  function canonicalMemberName(token) {
    const cleaned = (stripCourseSuffix(token) || plainName(token)).replace(/\s+/g, ' ').trim();
    if (!cleaned) return '';
    const compact = cleaned.toLowerCase().replace(/\s+/g, '');
    return CANONICAL_MEMBER_ALIAS[cleaned.toLowerCase()] || CANONICAL_MEMBER_ALIAS[compact] || cleaned;
  }
  function canonicalMemberList(raw, {sort = true} = {}) {
    const seen = new Set(), out = [];
    for (const m of learnerMembers(raw)) {
      const c = canonicalMemberName(m);
      if (!c) continue;
      const k = c.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(c);
    }
    return sort ? out.sort(cmpCanonicalMember) : out;
  }
  const canonicalGroupSig = raw => canonicalMemberList(raw, {sort: true}).map(m => m.toLowerCase()).join('|');
  function canonicalLearner(input, existingLearners = []) {
    const mems = canonicalMemberList(input, {sort: true});
    if (!mems.length) return plainName(input);
    const sig = mems.map(m => m.toLowerCase()).join('|');
    const existing = Array.isArray(existingLearners) ? existingLearners : [...(existingLearners || [])];
    const candidates = [...new Set(existing.filter(Boolean))].filter(c => {
      const cm = canonicalMemberList(c, {sort: true});
      return cm.length === mems.length && cm.map(m => m.toLowerCase()).join('|') === sig;
    });
    if (candidates.length) {
      if (mems.length >= 2) {
        const joined = mems.join('&');
        candidates.sort((a, b) => {
          const sa = (!a.includes('/') && a.includes('&')) ? 0 : (!a.includes('/') ? 1 : 2);
          const sb = (!b.includes('/') && b.includes('&')) ? 0 : (!b.includes('/') ? 1 : 2);
          if (sa !== sb) return sa - sb;
          const ja = a === joined ? 0 : 1, jb = b === joined ? 0 : 1;
          if (ja !== jb) return ja - jb;
          return cmpCodePoints(a, b);
        });
        return candidates[0];
      }
      const canon = mems[0];
      candidates.sort((a, b) => {
        const ea = a === canon ? 0 : (a.toLowerCase() === canon.toLowerCase() ? 1 : 2);
        const eb = b === canon ? 0 : (b.toLowerCase() === canon.toLowerCase() ? 1 : 2);
        if (ea !== eb) return ea - eb;
        const pa = stripCourseSuffix(a) === a ? 0 : 1;
        const pb = stripCourseSuffix(b) === b ? 0 : 1;
        if (pa !== pb) return pa - pb;
        if (b.length !== a.length) return b.length - a.length;
        return cmpCodePoints(a, b);
      });
      return candidates[0];
    }
    return mems.length === 1 ? mems[0] : mems.join('&');
  }
  function formatLearnerDisplay(raw) {
    const mems = canonicalMemberList(raw, {sort: false});
    return mems.length ? mems.join(' · ') : plainName(raw);
  }
  function isSameCanonicalBucket(a, b) {
    const sa = canonicalGroupSig(a), sb = canonicalGroupSig(b);
    return Boolean(sa && sa === sb);
  }
  function isRelatedBucket(a, b) {
    const ma = canonicalMemberList(a, {sort: true}).map(x => x.toLowerCase());
    const mb = canonicalMemberList(b, {sort: true}).map(x => x.toLowerCase());
    if (!ma.length || !mb.length) return false;
    const setB = new Set(mb);
    return ma.some(x => setB.has(x));
  }
  function findCrossBucketDuplicate(candidate, existingLessons, {sha = '', includeArchived = true} = {}) {
    const list = Array.isArray(existingLessons) ? existingLessons : [];
    const candLearner = candidate?.learner || '';
    const candSha = sha || candidate?.body_sha256 || '';
    const candDate = candidate?.lesson_date || '';
    const candSubj = candidate?.subject ? subjectOf(candidate.subject) : '';
    const candNo = lessonNo(candidate?.title || '');
    const sameBucket = l => isSameCanonicalBucket(candLearner, l.learner);
    const related = l => l.learner === candLearner || isRelatedBucket(candLearner, l.learner);
    // 1. Exact body_sha256 match across same/related buckets (active preferred over archived)
    if (candSha) {
      const shaHits = list.filter(l => l && l.id !== candidate?.id && l.body_sha256 && l.body_sha256 === candSha && related(l) && (includeArchived || !l.archived_at));
      if (shaHits.length) {
        shaHits.sort((a, b) => (a.archived_at ? 1 : 0) - (b.archived_at ? 1 : 0) || (sameBucket(a) ? 0 : 1) - (sameBucket(b) ? 0 : 1));
        return {existing: shaHits[0], matchType: 'sha', crossBucket: shaHits[0].learner !== candLearner};
      }
    }
    // 2. Active (lesson_date, normalized_subject, lesson_no) match across same/related buckets (skip origin='mount' placeholders)
    if (candDate && candSubj && candNo) {
      const slotHits = list.filter(l => l && !l.archived_at && l.origin !== 'mount' && l.id !== candidate?.id && related(l)
        && l.lesson_date === candDate && subjectOf(l.subject) === candSubj && lessonNo(l.title) === candNo);
      if (slotHits.length) {
        slotHits.sort((a, b) => (sameBucket(a) ? 0 : 1) - (sameBucket(b) ? 0 : 1));
        return {existing: slotHits[0], matchType: 'slot', crossBucket: slotHits[0].learner !== candLearner};
      }
    }
    return null;
  }
  const MAX_QUIZ_ITEMS = 300;
  const capWord = w => {
    const t = String(w || '').trim();
    if (t.length <= 200) return t;
    const cut = t.slice(0, 199), sp = cut.lastIndexOf(' ');
    return ((sp >= 150 ? cut.slice(0, sp) : cut).trimEnd() + '…').slice(0, 200);
  };
  const normCopyCmp = s => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const isDuplicatePgError = e => String(e?.code || '') === '23505' || /duplicate|unique/i.test(String(e?.message || ''));
  const isPermanentPgError = e => {
    const code = String(e?.code || '');
    if (/^(?:22|23)/.test(code)) return true;
    return /check constraint|violates.*constraint|invalid input syntax|wayon_vocab_sessions_final/i.test(String(e?.message || ''));
  };
  const SUBJECTS = [['数学', /数学|math/i], ['SAT', /\bsat\b|sat\s*(?:阅读|语法|词汇|写作|预备|强化|基础|冲刺)/i], ['听力', /听力|listening|听说/i], ['阅读', /阅读|reading/i], ['写作', /写作|writing/i], ['口语', /口语|speaking/i], ['读写', /读写/], ['托福', /托福|toefl/i], ['语法', /语法|grammar/i], ['校内', /校内|高考|中考/]];
  // 用户手动建的类别（wayon_feedback_kinds）原样保留，不再被上面的关键词并进「阅读」等大类，例如「高考阅读」「新托福阅读」。
  const kindNames = new Set();
  const baseSubjectOf = v => { const s = String(v || ''); const hit = SUBJECTS.find(([, re]) => re.test(s)); return hit ? hit[0] : (s.trim() || '其他'); };
  const subjectOf = v => { const s = String(v || ''); if (kindNames.has(s.trim())) return s.trim(); return baseSubjectOf(s); };
  const LESSON_NO = /(?:L|Lesson|反馈|第)\s*(\d{1,3})(?!\d)|(?:听说|听力|阅读|写作|口语|读写|托福阅读|能力提升)[^\d]{0,6}?(\d{1,3})\s*$/gi;
  // Titles: 学生名_课程_日期 on the feedback page; quiz titles add the teacher's lesson number, e.g. "陈书进_阅读L3_11/7".
  const lessonLabel = (learner, course, no, day) => String(learner || '').replace(/\//g, '、') + '_' + (course || '课程') + (no ? 'L' + no : '') + '_' + md(day);
  const lessonNo = title => { let n = null; for (const m of String(title || '').matchAll(LESSON_NO)) n = Number(m[1] || m[2]); return n && n <= 150 ? n : null; };
  const parseLessonNoInput = raw => {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed || /^[-—–无]+$/.test(trimmed)) return {ok: true, value: null};
    const stripped = trimmed.replace(/^(?:Lesson|L|#|反馈|第)\s*/i, '').replace(/\s*[节课讲]$/, '').trim();
    if (!/^\d{1,3}$/.test(stripped)) return {ok: false, error: '请输入 1–150 的课次数字（如 5 或 #5），留空可清除'};
    const n = Number(stripped);
    if (n < 1 || n > 150) return {ok: false, error: '课次需在 1–150 之间'};
    return {ok: true, value: n};
  };
  const setTitleLessonNo = (title, nextNo, fallback = '') => {
    const orig = String(title || '').trim();
    const cleanNo = (nextNo === null || nextNo === undefined || nextNo === '') ? null : Number(nextNo);
    const stripOneMatch = (str, m) => {
      const full = m[0], idx = m.index, end = idx + full.length;
      let rep = '';
      if (/^反馈/i.test(full)) rep = '反馈';
      else if (/^(?:听说|听力|阅读|写作|口语|读写|托福阅读|能力提升)/.test(full)) {
        rep = /反馈\s*\d{1,3}\s*$/.test(full)
          ? full.replace(/\d{1,3}\s*$/, '').trimEnd()
          : full.replace(/(?:\s*(?:Lesson|L|第)\s*)?\d{1,3}\s*$/i, '').trimEnd();
      } else if (/^第/.test(full)) {
        const tailUnit = str.slice(end).match(/^\s*[节课讲]/);
        return (str.slice(0, idx) + str.slice(end + (tailUnit ? tailUnit[0].length : 0))).replace(/\s{2,}/g, ' ').trim();
      }
      return (str.slice(0, idx) + rep + str.slice(end)).replace(/\s{2,}/g, ' ').trim();
    };
    if (cleanNo === null) {
      let out = orig;
      for (let guard = 0; guard < 6; guard++) {
        const matches = [...out.matchAll(LESSON_NO)];
        if (!matches.length) break;
        out = stripOneMatch(out, matches[matches.length - 1]);
      }
      return (out || String(fallback || '').trim()).slice(0, 120);
    }
    const matches = [...orig.matchAll(LESSON_NO)];
    if (matches.length) {
      const last = matches[matches.length - 1];
      const full = last[0], numStr = last[1] || last[2];
      const numPos = full.lastIndexOf(numStr);
      const replaced = full.slice(0, numPos) + String(cleanNo) + full.slice(numPos + numStr.length);
      const cand = (orig.slice(0, last.index) + replaced + orig.slice(last.index + full.length)).replace(/\s{2,}/g, ' ').trim().slice(0, 120);
      if (lessonNo(cand) === cleanNo) return cand;
    }
    const suffix = 'L' + cleanNo;
    if (!orig) return suffix;
    const base = orig.length + 1 + suffix.length <= 120 ? orig : orig.slice(0, 120 - 1 - suffix.length).trimEnd();
    return base + ' ' + suffix;
  };
  // Fixed lesson code helpers: delegate to window.wayonLessonMounts when loaded, with identical pure fallback
  // so standalone VM tests and pre-script renders keep the exact same contract.
  const validFixedNo = v => {
    const n = Number(v);
    return Number.isInteger(n) && n >= 1 && n <= 9999 ? n : null;
  };
  const fallbackFormatLessonCode = ({learner, lesson_date, subject, fixed_no} = {}) => {
    const n = validFixedNo(fixed_no);
    if (!n) return '';
    const cleanLearner = String(learner ?? '').trim().replace(/\s*[\/\\]+\s*/g, '、').replace(/\s+/g, '-') || '未知';
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(lesson_date ?? '').trim());
    const yymmdd = m ? (m[1].slice(2) + m[2] + m[3]) : '000000';
    const cleanSubject = (String(subject ?? '').trim() || '其他').replace(/\s*[\/\\]+\s*/g, '-').replace(/\s+/g, '-').slice(0, 40) || '其他';
    return `${cleanLearner}-${yymmdd}-${cleanSubject}-${String(n).padStart(2, '0')}`;
  };
  const formatLessonCode = args => {
    if (typeof globalThis.wayonLessonMounts?.formatLessonCode === 'function') {
      return globalThis.wayonLessonMounts.formatLessonCode(args);
    }
    return fallbackFormatLessonCode(args);
  };
  const fallbackExtractRange = (lessonCode, title) => {
    for (const [raw, re] of [[lessonCode, /-(\d{1,3})-(\d{1,3})$/], [title, /\bL\s*(\d{1,3})\s*[-–—~～]\s*(\d{1,3})(?!\d)/i]]) {
      const m = re.exec(String(raw ?? '').trim());
      if (!m) continue;
      const start = Number(m[1]), end = Number(m[2]);
      if (Number.isInteger(start) && Number.isInteger(end) && start >= 1 && end > start && end <= 150) return `${start}-${end}`;
    }
    return '';
  };
  const fallbackDisplayLessonBadge = l => {
    const fixedNo = validFixedNo(l?.fixed_no);
    const titleNo = l ? lessonNo(l.title) : null;
    const rawCode = String(l?.lesson_code || '').trim();
    const code = rawCode || (fixedNo ? fallbackFormatLessonCode({learner: l.learner, lesson_date: l.lesson_date, subject: l.subject, fixed_no: fixedNo}) : '');
    const rangeLabel = fallbackExtractRange(rawCode, l?.title);
    const saasTag = String(l?.saas_course_tag || '').trim();
    if (fixedNo) return {short: '#' + (rangeLabel || fixedNo), fixedNo, code, saasTag, hasFixed: true};
    if (rangeLabel) return {short: 'L' + rangeLabel, fixedNo: null, code, saasTag, hasFixed: false};
    if (titleNo) return {short: 'L' + titleNo, fixedNo: null, code, saasTag, hasFixed: false};
    return {short: '—', fixedNo: null, code, saasTag, hasFixed: false};
  };
  const displayLessonBadge = l => {
    if (typeof globalThis.wayonLessonMounts?.displayLessonBadge === 'function') {
      const res = globalThis.wayonLessonMounts.displayLessonBadge(l);
      if (res && typeof res === 'object') return res;
    }
    return fallbackDisplayLessonBadge(l);
  };
  const cmpStrDesc = (a, b) => {
    const sa = String(a ?? '').trim(), sb = String(b ?? '').trim();
    if (sa === sb) return 0;
    if (!sa) return 1;
    if (!sb) return -1;
    return sb > sa ? 1 : -1;
  };
  const fallbackCompareLessonsByFixedCode = (a, b) => {
    const dm = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(a?.lesson_date ?? '').trim());
    const em = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(b?.lesson_date ?? '').trim());
    const da = dm ? `${dm[1]}-${dm[2]}-${dm[3]}` : '', db = em ? `${em[1]}-${em[2]}-${em[3]}` : '';
    if (da !== db) {
      if (!da) return 1;
      if (!db) return -1;
      return db > da ? 1 : -1;
    }
    const fa = validFixedNo(a?.fixed_no), fb = validFixedNo(b?.fixed_no);
    if (fa !== fb) {
      if (fa === null) return 1;
      if (fb === null) return -1;
      return fb - fa;
    }
    return cmpStrDesc(a?.lesson_code, b?.lesson_code)
      || cmpStrDesc(a?.created_at, b?.created_at)
      || cmpStrDesc(a?.id, b?.id);
  };
  const compareLessonsByFixedCode = (a, b) => {
    if (typeof globalThis.wayonLessonMounts?.compareLessonsByFixedCode === 'function') {
      return globalThis.wayonLessonMounts.compareLessonsByFixedCode(a, b);
    }
    return fallbackCompareLessonsByFixedCode(a, b);
  };
  const lessonBadgeTip = (l, info = displayLessonBadge(l)) => {
    const parts = [];
    if (info.code) parts.push('固定课号：' + info.code);
    else if (info.hasFixed) parts.push('固定课号：#' + info.fixedNo);
    else if (info.short && info.short !== '—') parts.push('标题课次：' + info.short + '（暂无固定课号）');
    if (info.saasTag) parts.push('SaaS：' + info.saasTag);
    return parts.join(' · ');
  };
  const parseSaasCourseIndex = course => {
    const m = /[（(]\s*(\d{1,3})\s*[)）]/.exec(String(course || ''));
    return m ? validFixedNo(m[1]) : null;
  };
  const computeNextFixedLessonMeta = (pool, learner, subject, lesson_date, saasCourseTag = '', preferredFixedNo = null) => {
    const subj = subjectOf(subject || '其他');
    let maxNo = 0;
    const usedCodes = new Set();
    for (const x of (pool || [])) {
      if (!x || x.archived_at) continue;
      if (x.lesson_code) usedCodes.add(String(x.lesson_code));
      if (x.learner !== learner && !isSameCanonicalBucket(learner, x.learner)) continue;
      if (subjectOf(x.subject || '其他') !== subj) continue;
      const fn = validFixedNo(x.fixed_no);
      if (fn && fn > maxNo) maxNo = fn;
    }
    const prefNo = validFixedNo(preferredFixedNo);
    const saasNo = parseSaasCourseIndex(saasCourseTag);
    let fixed_no = prefNo || (saasNo && saasNo > maxNo ? saasNo : (maxNo + 1));
    let lesson_code = formatLessonCode({learner, lesson_date, subject, fixed_no});
    while (lesson_code && usedCodes.has(lesson_code) && fixed_no < 9999) {
      fixed_no++;
      lesson_code = formatLessonCode({learner, lesson_date, subject, fixed_no});
    }
    return {fixed_no, lesson_code};
  };
  const findMountPlaceholder = (pool, learner, lesson_date, subject, saasScheduleId = null) => {
    const targetSubj = subjectOf(subject || '其他');
    const cands = (pool || []).filter(l => l && !l.archived_at && l.origin === 'mount'
      && (l.learner === learner || isSameCanonicalBucket(learner, l.learner)));
    if (!cands.length) return null;
    if (saasScheduleId != null && String(saasScheduleId) !== '') {
      const bySid = cands.find(l => l.saas_schedule_id != null && String(l.saas_schedule_id) === String(saasScheduleId));
      if (bySid) return bySid;
    }
    if (!lesson_date) return null;
    const mountSubjCompat = (a, b) => a === b
      || (a === 'SAT' && (b === '阅读' || b === '语法'))
      || ((a === '阅读' || a === '语法') && b === 'SAT');
    const bySlot = cands.filter(l => l.lesson_date === lesson_date && mountSubjCompat(subjectOf(l.subject || '其他'), targetSubj));
    if (!bySlot.length) return null;
    bySlot.sort((a, b) => (a.learner === learner ? 0 : 1) - (b.learner === learner ? 0 : 1));
    return bySlot[0];
  };
  async function ensureMountPlaceholderLesson(virtualLesson) {
    const existingLearners = allLearners();
    const targetLearner = canonicalLearner(virtualLesson?.learner || '', existingLearners) || String(virtualLesson?.learner || '').trim();
    const subject = subjectOf(virtualLesson?.subject || '写作');
    const lesson_date = virtualLesson?.lesson_date || today();
    const title = String(virtualLesson?.title || '课次挂载任务').trim() || '课次挂载任务';
    const pool = mode === 'preview' ? (preview.lessons || (preview.lessons = [])) : (index || []);
    const hit = findMountPlaceholder(pool, targetLearner, lesson_date, subject);
    if (hit) return hit;
    const id = uuid();
    const sha = await sha256('mount|' + targetLearner + '|' + lesson_date + '|' + subject + '|' + id);
    const meta = computeNextFixedLessonMeta(pool, targetLearner, subject, lesson_date);
    const row = {
      id,
      learner: targetLearner,
      subject,
      lesson_date,
      title,
      body: '',
      body_sha256: sha,
      origin: 'mount',
      words: null,
      fixed_no: meta.fixed_no,
      lesson_code: meta.lesson_code,
    };
    if (mode === 'preview') {
      preview.lessons.push(row);
      if (Array.isArray(index) && !index.some(x => x.id === row.id)) index.push(row);
      return row;
    }
    let usedPool = pool.slice();
    for (let attempt = 0; attempt < 3; attempt++) {
      const {error} = await client().from('wayon_lessons').insert(row);
      if (!error) {
        index = null;
        return row;
      }
      if (!/duplicate|unique/i.test(error.message || '')) throw error;
      if (/lesson_code/i.test(error.message || '') && attempt < 2) {
        usedPool.push({learner: targetLearner, subject, lesson_date, fixed_no: row.fixed_no, lesson_code: row.lesson_code});
        const nextMeta = computeNextFixedLessonMeta(usedPool, targetLearner, subject, lesson_date);
        row.fixed_no = nextMeta.fixed_no;
        row.lesson_code = nextMeta.lesson_code;
        continue;
      }
      throw error;
    }
    throw new Error('固定课号生成冲突，请重试');
  }
  const byCourseOrder = (a, b) => compareLessonsByFixedCode(a, b);
  const normSpan = v => { const m = /^(\d{1,2}):(\d{2})\s*[-–—~～至]\s*(\d{1,2}):(\d{2})/.exec(String(v || '').trim()); return m ? m[1].padStart(2, '0') + ':' + m[2] + '-' + m[3].padStart(2, '0') + ':' + m[4] : ''; };
  const INTERVALS = [1, 3, 7, 14, 30];
  // Part-of-speech choices for the word editor; teachers' shorthand (j = adj, ad = adv) is shown as the full form.
  const POS_OPTIONS = ['n', 'v', 'vt', 'vi', 'adj', 'adv', 'prep', 'conj', 'pron', 'num', 'art', 'int', 'aux', 'phr', 'abbr', 'n/v', 'adj/adv', 'v/n'];
  const normPos = p => { const x = String(p || '').trim().replace(/\.$/, '').replace(/\s+/g, '').replace(/\./g, ''); return ({j: 'adj', a: 'adj', ad: 'adv', pp: 'phr'})[x] || x; };
  function mergePos(a, b) {
    if (!a) return b || '';
    if (!b) return a;
    const list = a.split('/').filter(Boolean);
    const seen = new Set(list.map(normPos));
    for (const p of b.split('/').filter(Boolean)) {
      const np = normPos(p);
      if (!seen.has(np)) { list.push(p); seen.add(np); }
    }
    return list.join('/');
  }

  // ---------- Feedback parser (keep in step with Manager/vocab_import.py) ----------
  const IPA_CHARS = 'əˈˌɪʃʊʌæɑɒɔɜːθðŋʒɡɛɾ';
  const IPA_RE = new RegExp(
    '\\s*/(?=[^/\\n]*[' + IPA_CHARS + '])[^/\\n]{1,50}/'
    + '|\\s*\\[(?=[^\\]\\n]*[' + IPA_CHARS + '])[^\\]\\n]{1,50}\\]'
    + "|\\s+/[A-Za-z.'\\-]{2,24}/(?=\\s*(?:\\(|（|\\[|(?<![A-Za-z])(?:n|v|vt|vi|adj|adv|j|prep|pp|conj|pron|phr)\\.?[\\s\\u4e00-\\u9fff]|[\\u4e00-\\u9fff]))",
    'g'
  );
  const stripIpa = line => (line.includes('/') || line.includes('[')) ? line.replace(IPA_RE, '').replace(/\s{2,}/g, ' ').trim() : line;
  const normBody = body => String(body || '')
    .replace(/\r\n?/g, '\n').replace(/[\u2028\u2029]/g, '\n')
    .replace(/\u00a0/g, ' ').replace(/\u2011/g, '-')
    .replace(/[\u2002-\u200a\x00-\x08\x0b-\x1f\x7f]/g, ' ')
    .replace(/[\u200b-\u200d\ufeff]/g, '');
  const POS_CORE = '(?:vt|vi|v|adj|adv|abbr|art|aux|prep|pron|pp|phr|conj|num|int|n|j)(?:\\.?\\s*/\\s*(?:vt|vi|v|adj|adv|prep|pron|pp|phr|conj|n|j))*\\.?';
  const POS = '(?:\\(\\s*' + POS_CORE + '\\s*\\)|（\\s*' + POS_CORE + '\\s*）|(?<![A-Za-z])' + POS_CORE + ')';
  const GRAMMAR_TAG = '(?:\\s*(?:[\\[【(（](?:U|C|T|I|pl|sing|cn|un|C/U|U/C|可数|不可数)[\\]】)）]))*';
  const MEANING_TAG_PREFIX = '(?:[\\[【](?:U|C|T|I|pl|sing|cn|un|C/U|U/C|可数|不可数)[\\]】]\\s*)?';
  const ASCII_CJK_COMPOUND = "(?<![A-Za-z0-9'’-])(?:[iIeE]人|[0-9]{1,2}[DdGgKk][\\u4e00-\\u9fff]|[AaBbCcTtUuXx][恤盘光类面超区号型]|AA制)";
  const WORD_LINE = new RegExp('^\\s*(?:[-–•·*]\\s*|\\d{1,3}[.、)）]\\s*|[‘\'’]\\s*)?(?<word>[A-Za-z][A-Za-z\'‘’\\-/().=,…&?!+＋\\s^]{0,95}?)(?:' +
    '\\s*(?<pos>' + POS + '(?=[\\s\\u4e00-\\u9fff,，;；(（\\[【《〈「『]|$|(?<=[.)）])[A-Za-z0-9]{1,4}[\\u4e00-\\u9fff]))' + GRAMMAR_TAG +
    '\\s*[,，:：]?\\s*(?<m1>' + MEANING_TAG_PREFIX + '(?:[\\u4e00-\\u9fff（(“"《〈「『]|[.…]+(?=[\\u4e00-\\u9fff（(“"《〈「『])|[A-Za-z0-9]{1,4}(?=[\\u4e00-\\u9fff])).*)' +
    '|' + GRAMMAR_TAG +
    '\\s*[,，:：]?\\s*(?<m2>' + MEANING_TAG_PREFIX + '(?:[\\u4e00-\\u9fff（(“"《〈「『]|[.…]+(?=[\\u4e00-\\u9fff（(“"《〈「『])|' + ASCII_CJK_COMPOUND + ').*)' +
    ')$');
  const wlMeaning = m => m.groups.m1 ?? m.groups.m2 ?? '';
  const SUB_LINE = /^\s*[-–•·]\s+/, NUMBERED = /^\s*(?:\d{1,3}[.、)）]|[一二三四五六七八九十百]+[、.．])\s*/;
  const CN_MAJOR_HEAD = /^\s*[一二三四五六七八九十]+[、.．]\s*\S/;
  const VOCAB_HEAD = /词汇|生词|单词|混词|易混/;
  const LIST_INTRO = /(?:比如|例如)\s*[:：👇⬇️]?\s*$|以下|如下|[:：👇⬇️]\s*$/u;
  const LEADING_I_TYPO = /^l(?=\s+(?:am|['’]m)\b)/;
  const RAW_LINE_I_TYPO = /^(\s*(?:(?:\d\uFE0F?\u20E3|\d+[.、)）])\s*|[-–•·*]\s*)?)l(?=\s+(?:am|['’]m)\b)/u;
  const WRONG_REASON_PAT = '(?:\\s*(?:[（(]\\s*(?:拼写?|意思|发音|音|词性)(?:\\s*[、,，+/＋]\\s*(?:拼写?|意思|发音|音|词性))*\\s*[）)]|(?:拼写?|意思|发音|音|词性))(?:\\s*[+＋/、]?\\s*(?:[（(]\\s*(?:拼写?|意思|发音|音|词性)\\s*[）)]|(?:拼写?|意思|发音|音|词性)))*)?';
  const WRONG = new RegExp('❌' + WRONG_REASON_PAT, 'g');
  const SECTION_END = /^\s*(?:📌|📚|🙋|👨|🌟|⚠|💡|【用法】|【纠错】|【发音】|【句子|课后作业|\d️⃣|作业[:：]|📝课后)/u;
  const SENTENCE_SECTION_LABEL = /^(?:(?:(?:生词|词汇|单词)\s*[+＋/、&和与]\s*)?(?:句子|句型|例句)背诵|(?:句子|句型|例句)\s*[+＋/、&和与]\s*(?:生词|词汇|单词)背诵|(?:词汇|生词|单词)(?:句子|句型)背诵|背诵(?:以下|如下|下列)?(?:句子|句型|例句)|(?:重点|核心|高频|必背)(?:句子|例句)(?:背诵|补充)?|(?:句子|例句)补充)$/;
  const SECTION_HEADER = /^(?:【|\[)?(词汇句子补充|词汇补充|核心词汇|重点词汇|核心生词|重点生词|重要词汇|课堂核心生词|课堂重点生词|课堂生词|其他重点词|其它重点词|重点单词|高频词汇|高频词|单词积累|词汇积累|单词短语背诵|词汇与表达|词汇|生词|单词|用法|固定搭配|同义替换|同意替换|同义词|近义词|一词多义|熟词生义|多义词|发音|纠音|(?:(?:生词|词汇|单词)\s*[+＋/、&和与]\s*)?(?:句子|句型|例句)背诵|(?:句子|句型|例句)\s*[+＋/、&和与]\s*(?:生词|词汇|单词)背诵|(?:词汇|生词|单词)(?:句子|句型)背诵|背诵(?:以下|如下|下列)?(?:句子|句型|例句)|(?:重点|核心|高频|必背)(?:句子|例句)(?:背诵|补充)?|(?:句子|例句)补充|高分句型|方位词|Vocabulary\s*(?:&|and)\s*Expressions?|Key\s*Words?|Vocabulary|Words)(?:】|\])?\s*[:：]?$/i;
  const STRICT_META_SECTION = /^(?:课后(?:作业|练习|任务)|今日作业|今天作业|本次(?:课后)?作业|作业与要求|作业和要求|作业|课堂内容|教学内容|课程内容|授课内容|结课报告.*|结课反馈|写作结课反馈|阅读结课反馈|听力结课反馈|口语结课反馈|考试复盘|高频语法避坑|语法重点|语法难点|语法知识|语法总结|句型语法知识点|语法|避免错误|常见错误|易错点|核心审题.*|审题|两段分工|段落训练|段落结构|考场时间.*|课堂要点|练习建议|写作技巧|写作原则|Academic\s*Discussion.*|听写|纠错)\s*[:：]?$/;
  const SOFT_META_SECTION = /^(?:课堂反馈|课堂状态|课堂表现|课堂评价|课堂建议|提升建议|学习建议|问题总结|目前问题|当前问题|描写技巧)\s*[:：]?$/;
  const ENTRY_QUIZ_HEAD = /^(?:入门考|课前测|词汇检测)(?:[+＋、，,\s].*)?[:：]?$/;
  const DOC_META_TITLE = /结课报告|结课反馈|考试复盘/;
  const GRAMMAR_HEAD = /高频语法|语法重点|语法难点|语法知识|语法总结|句型语法|^语法[:：]?$|避免错误|常见错误|易错点/;
  const NOT_VOCAB_HEAD = /抽查|检测|复习|背诵|默写|巩固|打卡|完成|错题|练习|整理|词测|影响|问题|不足|抽背|作业|任务/;
  const LABELLED_COLON = /^(?<zh>[\u4e00-\u9fff][^:：A-Za-z]{0,12})[:：]\s*(?<en>[A-Za-z].*)$/u;
  const LABELLED_HYPHEN = /^(?<zh>[\u4e00-\u9fff]{1,8})\s*[-–—]\s*(?<en>[A-Za-z].*)$/u;
  const NON_WORD_ZH_LABEL = /^(?:不要只?写|比如|例如|注意|首|尾|题目|篇目|链接|开头|结尾|结尾定调|结构|要求|提交物?|主题|练习|作业|建议|写作建议|提升建议|学习建议|练习建议|目标|正确率|估分|分词作状语|分词结果状语|独立主格|强调句|倒装|虚拟语气|让步与转折|平行结构|悬垂分词|第.+[步阶段篇])(?:$|[:：\s])|专项练习|真题练习|文章精读|解题训练|做题/;
  const PROSE_EVAL_HINT = /^(?:同学|在发言|表现不?俗|词汇量(?:较|不足|不够|不错|好)|优势没|容易没|写作框架|核心解题|不是并列|无被动|部分我们|非学术背景|学术背景|专项训练)|课堂状态|模仿能力|注意力没集中|短板|评分标准|解题思路|框架回顾|写作练习|过去进行时|现在完成时|一般过去时|背景\s*[（(]\d+\s*sec|这种题型|重点考察|要与题目|对原题|车轱辘话|是错误的|逻辑主语|置句首|部分倒装|主句倒装|后只接|后面跟|不能接|情态动词|动词原形|大概率用于|在英文中理解为|而不是[“"「]/;
  const HOMEWORK_TASK_HINT = /(?:\d+\s*套|真题练习|专项练习|计时答题|错题更正|录音打卡|精听|精读|写作\s*[x×]\s*\d)/i;
  const cleanPos = p => String(p || '').replace(/[\s.()（）]+/g, '');
  const TRAILING_POS = /^(.*?[A-Za-z].*?)\s+([\(（]?(?:n|v|vt|vi|adj|adv|j|prep|pp|conj|pron|phr|ad)\.?[\)）]?)(?:\s+(.*))?$/;
  const POS_TOKEN = '[\\(（]?(?:n|v|vt|vi|adj|adv|j|prep|pp|conj|pron|phr|ad)\\.?(?:\\s*\\/\\s*(?:n|v|vt|vi|adj|adv|j|prep|pp|conj|pron))*\\.?[\\)）]?';
  const MULTI_POS_FORM = new RegExp('[A-Za-z]\\s+' + POS_TOKEN + '\\s*[/=＝;；]\\s*(?=[A-Za-z])');
  const HAS_SECOND_POS_IN_WORD = new RegExp('[/=＝;；]\\s*[A-Za-z][^/=＝;；]*?\\s+' + POS_TOKEN + '(?:\\s*$|\\s*[/=＝;；])');
  const PAIRED_MEANING_POS = new RegExp('^(' + POS_TOKEN + '(?:\\s*[/=＝;；]\\s*[A-Za-z][A-Za-z\'‘’\\-]*\\s+' + POS_TOKEN + ')+)\\s+(.+)$');
  const DANGLING_POS = /^(.*?[A-Za-z].*?\s(?:n|v|vt|vi|adj|adv|j|prep|pp|conj|pron|phr|ad))\.?\s*\/$/;   // "repair v/" — a slash with nothing after it
  const PLUS_TAIL = /^([\u4e00-\u9fff]{1,6})[.。]?(?:\s+(?![\/／])(.*))?$/;   // "it's a shame that+" + "句子 ...很可惜": 句子 belongs to the pattern
  const SECOND_POS = /^((?=.*?[\u4e00-\u9fff]).*?[\u4e00-\u9fff）)】」』》〉"”’…])(?:[\s；;，,]*(n|v|vt|vi|adj|j|adv|prep)\.\s*(\S.*)|[；;]\s*(n|v|vt|vi|adj|j|adv|prep)\s+([\u4e00-\u9fff（(].*))$/;
  const LEADING_POS_RE = /^(?:n|v|vt|vi|adj|adv|prep|conj|pron|phr|j|a|ad|pp)\.\s*/i;
  function splitSecondPos(pos, meaning) {   // same rule as split_second_pos in Manager/vocab_import.py
    const m = pos && SECOND_POS.exec(meaning || '');
    if (!m) return {pos, meaning};
    const rawP = m[2] || m[4];
    const rawB = m[3] ?? m[5];
    const second = rawP === 'j' ? 'adj' : rawP;
    let partA = m[1].trim();
    const tail = splitSecondPos(second, rawB.trim());
    const existing = pos.split('/').map(normPos).filter(Boolean);
    const nextPos = mergePos(pos, tail.pos);
    const secondNorm = normPos(second);
    if (!existing.includes(secondNorm) || (nextPos.includes('/') && !pos.includes('/'))) {
      if (!pos.includes('/') && !LEADING_POS_RE.test(partA)) partA = (normPos(pos) || pos) + '. ' + partA;
      const partB = LEADING_POS_RE.test(tail.meaning) ? tail.meaning : (second + '. ' + tail.meaning);
      return {pos: nextPos, meaning: partA + '；' + partB};
    }
    if (existing.length === 1 && !tail.pos.includes('/') && !LEADING_POS_RE.test(tail.meaning)) {
      return {pos: nextPos, meaning: partA + '；' + tail.meaning};
    }
    const partB = LEADING_POS_RE.test(tail.meaning) ? tail.meaning : (second + '. ' + tail.meaning);
    return {pos: nextPos, meaning: partA + '；' + partB};
  }
  function mergeSameSectionMeaning(oldPos, oldMeaning, newPos, newMeaning) {
    const om = String(oldMeaning || '').trim(), nm = String(newMeaning || '').trim();
    if (!nm) return om;
    if (!om) return nm;
    if (om.includes(nm)) return om;
    const oldNorms = String(oldPos || '').split('/').map(normPos).filter(Boolean);
    const newNorms = String(newPos || '').split('/').map(normPos).filter(Boolean);
    const addsNewPos = oldNorms.length > 0 && newNorms.some(p => !oldNorms.includes(p));
    if (addsNewPos) {
      const a = (!String(oldPos || '').includes('/') && !LEADING_POS_RE.test(om)) ? ((normPos(oldPos) || oldPos) + '. ' + om) : om;
      const b = (!String(newPos || '').includes('/') && !LEADING_POS_RE.test(nm)) ? ((normPos(newPos) || newPos) + '. ' + nm) : nm;
      return a + '；' + b;
    }
    return om + '；' + nm;
  }
  function splitPos(word, pos, meaning) {   // same rule as split_pos in Manager/vocab_import.py
    const rawPos = String(pos || '').trim();
    word = word.replace(DANGLING_POS, '$1');
    const plus = /[+＋]$/.test(word) && PLUS_TAIL.exec(meaning || '');
    if (plus) { word += plus[1]; meaning = plus[2] || ''; }
    if (!rawPos && meaning) {
      const pm = meaning.match(PAIRED_MEANING_POS);
      if (pm) return {word: (word + ' ' + pm[1]).trim(), pos: '', meaning: pm[2].trim(), extra: ''};
    }
    if (MULTI_POS_FORM.test(word) && (cleanPos(rawPos) || HAS_SECOND_POS_IN_WORD.test(word))) {
      const fullWord = (word + (rawPos ? ' ' + rawPos : '')).trim();
      return {word: fullWord, pos: '', meaning, extra: ''};
    }
    const m = TRAILING_POS.exec(word); if (!m) return {word, pos: cleanPos(rawPos), meaning, extra: ''};
    const head = m[1].trim().replace(/\s+[-–—]+$/, '');
    const rest = (m[3] || '').trim();
    if (rest) {
      const restFull = (rest + (rawPos ? ' ' + rawPos : '')).trim();
      const posOut = cleanPos(m[2]);
      if ('/=(（'.includes(restFull[0] || 'x')) return {word: head, pos: posOut, meaning, extra: restFull};
      return {word: head, pos: posOut, meaning: meaning ? restFull + ' ' + meaning : restFull, extra: ''};
    }
    return {word: head, pos: cleanPos(rawPos) || cleanPos(m[2]), meaning, extra: ''};
  }
  function feedbackHeading(line) {
    return line.trim().replace(/^[^\w\u4e00-\u9fff【\[]+/u, '')
      .replace(/^(?:\d\uFE0F?\u20E3|[①②③④⑤⑥⑦⑧⑨⑩]|[一二三四五六七八九十百]+[、.．]|\d+[.、)）])\s*/u, '')
      .replace(/^[^\w\u4e00-\u9fff【\[]+/u, '');
  }
  const PHRASE_SECTION = /搭配|短语|词组|句型|句式|表达|结构|介词|动词用法|固定|方位词/;
  function feedbackSection(line, inGrammar = false) {   // same rules as feedback_section in Manager/vocab_import.py
    const title = feedbackHeading(line);
    const m = SECTION_HEADER.exec(title);
    const label = m ? m[1] : title.replace(/^[【\[]|[】\]]?\s*[:：]?$/g, '');
    const plainHeading = /^[\u4e00-\u9fff0-9]{2,12}\s*[:：]?$/.test(title);   // 「五大类邮件句型库」 without brackets
    const bracketHeading = /^[【\[][^】\]]{1,12}[】\]]\s*[:：]?$/.test(title);
    if (!m) {
      if (!((bracketHeading || (plainHeading && !inGrammar)) && PHRASE_SECTION.test(label))) return '';
      if (inGrammar && NUMBERED.test(line) && !bracketHeading) return '';
    }
    if (SENTENCE_SECTION_LABEL.test(label)) return '句子背诵';
    if (PHRASE_SECTION.test(label) && !/词汇|生词|单词|Vocabulary|Words/i.test(label)) return '搭配';   // every English line is an item, with or without a Chinese meaning
    if (/词汇|生词|单词|重点词|Vocabulary|Words/i.test(label)) return '词汇';
    if (/同[义意]|近义/.test(label)) return '同义替换';
    if (/多义|熟词/.test(label)) return '一词多义';
    if (/^(?:发音|纠音)$/.test(label)) return '发音';
    if (/句/.test(label)) return '句子背诵';
    return '用法';
  }
  const META_PREFIX = 'wayon-feedback-v1:';
  function entryMeta(w) {
    try {
      if (String(w.extra || '').startsWith(META_PREFIX)) {
        const m = JSON.parse(w.extra.slice(META_PREFIX.length));
        if (m && ['section', 'heading', 'line', 'word', 'pos', 'meaning'].every(k => typeof m[k] === 'string') && Array.isArray(m.notes) && m.notes.every(n => typeof n === 'string')) return m;
      }
    } catch {}
    return null;
  }
  const wordKey = word => String(word || '').replace(/\u00a0/g, ' ').replace(/\u2011/g, '-').trim().toLowerCase();
  const entrySection = w => entryMeta(w)?.section || '';
  const entrySectionKey = w => entrySection(w) || '词汇';
  const entryKey = w => { const k = wordKey(w?.word); return k ? entrySectionKey(w) + '\x00' + k : ''; };
  const entryHeading = w => {
    const m = entryMeta(w);
    if (!m) return '';
    if (m.custom_heading) return m.heading || '';
    return m.section === '句子背诵' ? '句子背诵' : m.heading || '';
  };
  const entryNotes = w => {
    const m = entryMeta(w);
    if (m) return m.notes;
    const ex = String(w?.extra || '');
    if (!ex || ex.startsWith(META_PREFIX)) return [];
    return [ex];
  };
  function sectionFromHeading(heading, fallback = '') {
    const t = String(heading || '').trim();
    if (!t) return '';
    const detected = feedbackSection(t);
    if (detected) return detected;
    const bare = feedbackHeading(t).replace(/^[【\[]|[】\]]?\s*[:：]?$/g, '').trim();
    if (/发音|纠音/.test(bare)) return '发音';
    if (/句/.test(bare)) return '句子背诵';
    if (/同[义意]|近义/.test(bare)) return '同义替换';
    if (/多义|熟词/.test(bare)) return '一词多义';
    if (PHRASE_SECTION.test(bare) || /用法/.test(bare)) return '用法';
    return fallback || '词汇';
  }
  function setEntryMeta(w, {heading, customHeading, notes} = {}) {
    const cur = entryMeta(w);
    const nextNotes = (notes !== undefined ? notes : entryNotes(w))
      .map(x => String(x ?? '').replace(/\r\n?/g, '\n').trim())
      .filter(Boolean);
    const nextHeading = heading !== undefined ? String(heading || '').trim() : entryHeading(w);
    const isCustom = customHeading !== undefined ? Boolean(customHeading) : Boolean(cur?.custom_heading || heading !== undefined);
    const nextSection = nextHeading ? sectionFromHeading(nextHeading, cur?.section || '') : '';
    const meta = {
      section: nextSection,
      heading: nextHeading,
      line: cur ? cur.line : '',
      word: cur ? cur.word : (w.word || ''),
      pos: cur ? cur.pos : (w.pos || ''),
      meaning: cur ? cur.meaning : (w.meaning || ''),
      notes: nextNotes,
      ...(isCustom ? {custom_heading: true} : {}),
    };
    return {...w, extra: META_PREFIX + JSON.stringify(meta)};
  }
  function dedupeEditedWords(ws) {
    const unique = new Map();
    for (const raw of (ws || [])) {
      const word = capWord(raw?.word || '');
      const item = {...raw, word, pos: raw.pos || '', meaning: raw.meaning || '', extra: raw.extra || ''};
      const k = entryKey(item);
      if (!k) continue;
      const old = unique.get(k);
      if (!old) { unique.set(k, item); continue; }
      const prevMeaning = old.meaning, prevPos = old.pos;
      old.meaning = mergeSameSectionMeaning(old.pos, old.meaning, item.pos, item.meaning);
      old.pos = mergePos(old.pos, item.pos);
      const changed = old.meaning !== prevMeaning || old.pos !== prevPos;
      const mergedNotes = [...entryNotes(old)];
      const seen = new Set(mergedNotes.map(normCopyCmp));
      for (const n of entryNotes(item)) {
        const t = String(n || '').trim(), cmp = normCopyCmp(t);
        if (cmp && !seen.has(cmp)) { mergedNotes.push(t); seen.add(cmp); }
      }
      if (entryMeta(old) || entryMeta(item) || mergedNotes.length) {
        const oldMeta = entryMeta(old);
        const keepHeading = entryHeading(old) || entryHeading(item);
        const keepCustom = Boolean(oldMeta?.custom_heading || (!entryHeading(old) && entryMeta(item)?.custom_heading));
        const updated = setEntryMeta(old, {heading: keepHeading, customHeading: keepCustom, notes: mergedNotes});
        if (changed) {
          const um = entryMeta(updated);
          if (um) { um.line = ''; um.pos = old.pos || ''; um.meaning = old.meaning || ''; updated.extra = META_PREFIX + JSON.stringify(um); }
        }
        Object.assign(old, updated);
      }
    }
    return [...unique.values()];
  }
  function copyNotes(w, line) {
    const notes = entryNotes(w);
    if (!notes.length) return [];
    const base = normCopyCmp(line), baseNoSpace = base.replace(/\s+/g, '');
    const seen = new Set(), out = [];
    for (const n of notes) {
      const trimmed = String(n || '').trim();
      if (!trimmed) continue;
      const cmp = normCopyCmp(trimmed);
      if (seen.has(cmp)) continue;
      seen.add(cmp);
      const cmpNoSpace = cmp.replace(/\s+/g, '');
      if ((cmp.length >= 3 || /^[/=(（]/.test(trimmed)) && (base.includes(cmp) || (cmpNoSpace.length >= 3 && baseNoSpace.includes(cmpNoSpace)))) continue;
      out.push(n);
    }
    return out;
  }
  function appendEntryNote(w, note) { const m = entryMeta(w); if (m) { m.notes.push(note); w.extra = META_PREFIX + JSON.stringify(m); } else w.extra = [w.extra, note].filter(Boolean).join('\n'); }
  function orderLessons(lessons) {
    const bySubj = new Map();
    lessons.forEach((l, i) => {
      const subj = subjectOf(l.subject || '');
      const item = {lesson_id: l.lesson_id, subject: subj, no: l.no ?? null, lesson_date: l.lesson_date || null, count: l.count || 0, _first: i};
      if (!bySubj.has(subj)) bySubj.set(subj, {subject: subj, earliest: '', first: i, list: []});
      const g = bySubj.get(subj);
      if (item.lesson_date && (!g.earliest || item.lesson_date < g.earliest)) g.earliest = item.lesson_date;
      g.list.push(item);
    });
    const groups = [...bySubj.values()].sort((a, b) => {
      if (a.earliest && b.earliest && a.earliest !== b.earliest) return a.earliest.localeCompare(b.earliest);
      if (a.earliest !== b.earliest) return a.earliest ? -1 : 1;
      return a.first - b.first;
    });
    const out = [];
    for (const g of groups) {
      g.list.sort((a, b) => {
        const na = a.no ?? Infinity, nb = b.no ?? Infinity;
        if (na !== nb) return na - nb;
        const da = a.lesson_date || '', db = b.lesson_date || '';
        if (da !== db) return da ? (db ? da.localeCompare(db) : -1) : 1;
        return a._first - b._first;
      });
      g.list.forEach(({_first, ...clean}) => out.push(clean));
    }
    return out;
  }
  const isInCourseExtra = (items, phase) => {
    if (phase !== '补充') return false;
    const list = Array.isArray(items) ? items : [];
    return list.length > 0 && list.every(it => Boolean(it?.lesson_id));
  };
  const extraCourseLessons = (items, phase, fallbackLessons = null) => (
    isInCourseExtra(items, phase) ? resolveLessons(items, {fallbackLessons}) : []
  );
  function resolveLessons(items, opts = {}) {
    if (Array.isArray(opts?.lessons) && opts.lessons.length) return orderLessons(opts.lessons);
    if (isMultiBatchPhase(opts?.phase) && !isInCourseExtra(items, opts?.phase)) return [];
    const fallbackById = new Map((Array.isArray(opts?.fallbackLessons) ? opts.fallbackLessons : []).filter(x => x?.lesson_id).map(x => [x.lesson_id, x]));
    const counts = new Map();
    for (const it of (items || [])) {
      if (!it?.lesson_id) continue;
      const cur = counts.get(it.lesson_id);
      if (cur) cur.count++;
      else counts.set(it.lesson_id, {lesson_id: it.lesson_id, count: 1, item: it});
    }
    const raw = [];
    for (const [id, info] of counts.entries()) {
      const l = (index || []).find(x => x.id === id);
      const fb = fallbackById.get(id);
      if (l) raw.push({lesson_id: id, subject: subjectOf(l.subject), no: lessonNo(l.title), lesson_date: l.lesson_date || null, count: info.count});
      else if (fb) raw.push({lesson_id: id, subject: subjectOf(fb.subject), no: fb.no ?? null, lesson_date: fb.lesson_date || null, count: info.count});
      else if (info.item.subject || info.item.lesson_date) raw.push({lesson_id: id, subject: subjectOf(info.item.subject || ''), no: null, lesson_date: info.item.lesson_date || null, count: info.count});
    }
    return orderLessons(raw);
  }
  function formatLessonsTitle(lessons) {
    const ordered = orderLessons(lessons || []);
    if (!ordered.length) return '';
    const bySubj = new Map();
    for (const l of ordered) {
      const s = subjectOf(l.subject || '');
      if (!bySubj.has(s)) bySubj.set(s, []);
      bySubj.get(s).push(l);
    }
    const partsOut = [];
    for (const [subj, list] of bySubj.entries()) {
      const nums = [...new Set(list.map(l => l.no).filter(n => Number.isFinite(n)))].sort((a, b) => a - b);
      const tokens = [];
      let i = 0;
      while (i < nums.length) {
        let j = i;
        while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j++;
        const runLen = j - i + 1;
        if (runLen >= 3) tokens.push('L' + nums[i] + '-L' + nums[j]);
        else { for (let k = i; k <= j; k++) tokens.push('L' + nums[k]); }
        i = j + 1;
      }
      const unnumberedDates = [];
      let hasUndated = false;
      for (const l of list) {
        if (Number.isFinite(l.no)) continue;
        if (l.lesson_date) { const d = '(' + md(l.lesson_date) + ')'; if (!unnumberedDates.includes(d)) unnumberedDates.push(d); }
        else hasUndated = true;
      }
      tokens.push(...unnumberedDates);
      if (hasUndated && tokens.length) tokens.push('其他');
      if (tokens.length) {
        const sep = /[A-Za-z0-9]$/.test(subj) && /^L\d/.test(tokens[0] || '') ? '-' : '';
        partsOut.push(subj + sep + tokens.join('+'));
      }
      else if (hasUndated || subj) partsOut.push(subj);
    }
    return partsOut.join('+');
  }
  function formatShortLessonLabel(subject, no, lessonDate) {
    const subj = subjectOf(subject || '');
    if (Number.isFinite(no)) {
      const base = subj || '课程';
      const sep = /[A-Za-z0-9]$/.test(base) ? '-' : '';
      return base + sep + 'L' + no;
    }
    if (lessonDate) return (subj || '课程') + ' ' + md(lessonDate);
    return subj || '其他';
  }
  function lessonTag(l) {
    return formatShortLessonLabel(l?.subject || '', l?.no, l?.lesson_date);
  }
  function groupItemsByLesson(items, opts = {}) {
    const list = Array.isArray(items) ? items : [];
    const lessons = opts?.groupByLesson === false || (isMultiBatchPhase(opts?.phase) && !isInCourseExtra(list, opts?.phase)) ? [] : resolveLessons(list, opts);
    if (lessons.length < 2) {
      return {
        grouped: false,
        lessons,
        groups: [{lesson: lessons[0] || null, tag: lessons[0] ? lessonTag(lessons[0]) : '', entries: list.map((it, origIdx) => ({it, origIdx}))}],
      };
    }
    const buckets = new Map(lessons.map(l => [l.lesson_id, {lesson: l, tag: lessonTag(l), entries: []}]));
    const other = [];
    list.forEach((it, origIdx) => {
      const b = it?.lesson_id && buckets.get(it.lesson_id);
      if (b) b.entries.push({it, origIdx});
      else other.push({it, origIdx});
    });
    const groups = [...buckets.values()].filter(g => g.entries.length);
    if (other.length) groups.push({lesson: null, tag: '其他', entries: other});
    return {grouped: true, lessons, groups};
  }
  function flattenGroupedItems(items, opts = {}) {
    const {grouped, groups} = groupItemsByLesson(items, opts);
    if (!grouped) return Array.isArray(items) ? items.slice() : [];
    const out = [];
    for (const g of groups) for (const {it} of g.entries) out.push(it);
    return out;
  }
  function formatItemLine(it) {
    const meta = entryMeta(it);
    const original = meta && meta.line && meta.word === it.word && meta.pos === (it.pos || '') && meta.meaning === (it.meaning || '');
    if (original) return meta.line;
    const np = normPos(it.pos);
    if (np && LEADING_POS_RE.test(it.meaning || '')) return it.word + ' ' + it.meaning;
    return it.word + (np ? ' ' + np + '.' : '') + (it.meaning ? (np ? '' : ' ') + it.meaning : '');
  }
  const QUIZ_REASON_ORDER = ['拼写', '意思', '发音', '词性'];
  const RPC_SAFE_QUIZ_REASONS = new Set(['拼写', '意思', '发音', '其他']);
  function rpcSafeQuizReason(rs) {
    if (!Array.isArray(rs) || !rs.length) return null;
    return rs.find(r => RPC_SAFE_QUIZ_REASONS.has(r)) || '其他';
  }
  function normQuizReasons(m) {
    if (!m || m.result !== 'wrong') return [];
    const raw = Array.isArray(m.reasons)
      ? m.reasons
      : (typeof m.reason === 'string' && m.reason ? m.reason.split(/[、,，+/＋\s]+/) : []);
    const mapShort = {拼: '拼写', 意: '意思', 音: '发音'};
    const set = new Set();
    for (const r of raw) {
      const clean = String(r || '').replace(/^[（(]|[）)]$/g, '').trim();
      const norm = mapShort[clean] || clean;
      if (norm) set.add(norm);
    }
    const ordered = QUIZ_REASON_ORDER.filter(r => set.has(r));
    for (const r of set) if (!QUIZ_REASON_ORDER.includes(r)) ordered.push(r);
    return ordered;
  }
  function formatQuizMarkSuffix(mark) {
    if (!mark) return '';
    if (mark.result === 'right') return '✅';
    if (mark.result === 'wrong') return '❌' + normQuizReasons(mark).map(r => '（' + r + '）').join('');
    return '';
  }
  function quizAllEnglishText(list) {
    return (Array.isArray(list) ? list : []).map(it => String(it?.word || '').trim()).filter(Boolean).join('\n');
  }
  function quizAllChineseText(list) {
    return (Array.isArray(list) ? list : []).map(it => String(it?.meaning || '').trim()).filter(Boolean).join('\n');
  }
  function cleanQuizSpeakBase(item) {
    const raw = typeof item === 'string' ? item : String(item?.word || '');
    if (!raw) return '';
    let s = raw.replace(/[‘’`´]/g, "'").replace(/[“”]/g, '"');
    s = s.replace(/[ˈˌ]/g, '');
    s = s.replace(/\s*(?:\/[^\/\n]{1,40}\/|\[[^\]\n]{1,40}\])(?=[\s,.;:!?)]|$)/g, ' ');
    s = s.replace(/\+\s*[\u4e00-\u9fffA-Za-z.\s]*/gu, ' ');
    s = s.replace(/[（(][^）)]*[\u4e00-\u9fff][^）)]*[）)]/gu, ' ');
    s = s.replace(/[\u4e00-\u9fff]+/gu, ' ');
    s = s.replace(/(^|[\s/("-])'+([A-Za-z])/g, '$1$2');
    s = s.replace(/([A-Za-z])'([A-Za-z]+)/g, (m, pre, post) => /^(?:s|d|m|t|re|ve|ll|clock)$/i.test(post) ? pre + "'" + post : pre + post);
    s = s.replace(/[*~]+/g, '').replace(/[\^_]+/g, ' ');
    s = s.replace(/…+/g, ' ').replace(/\.{2,}/g, ' ');
    s = s.replace(/\bsb\.?(?=\s|$|[,;:!?)/'])/gi, 'somebody').replace(/\bsth\.?(?=\s|$|[,;:!?)/'])/gi, 'something');
    return s;
  }
  function finishQuizSpeakSegment(str) {
    const s = String(str || '')
      .replace(/…+/g, ' ')
      .replace(/\.{2,}/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/^[\s,;:.\-…]+|[\s,;:\-…]+$/g, '');
    return /[A-Za-z]/.test(s) ? s : '';
  }
  function speakableQuizText(item) {
    let s = cleanQuizSpeakBase(item);
    if (!s) return '';
    s = s.replace(/\s*[/／]\s*/g, ', ');
    s = s.replace(/\s*(?:=|＝|≈|→|↔|->|<->)\s*/g, ', ');
    return finishQuizSpeakSegment(s);
  }
  function splitQuizSpeakSegments(item) {
    const base = cleanQuizSpeakBase(item);
    if (!base) return [];
    const sepRe = /\s*(?:[/／]|=|＝|≈|→|↔|->|<->)\s*/;
    if (sepRe.test(base)) {
      const segs = base.split(sepRe).map(finishQuizSpeakSegment).filter(Boolean);
      const isShortPairList =
        segs.length >= 2 &&
        segs.length <= 4 &&
        segs.every(p => p.split(/\s+/).length <= 5 && p.length <= 48);
      if (isShortPairList) return segs;
    }
    const single = speakableQuizText(item);
    return single ? [single] : [];
  }
  const VOCAB_ACCENT_KEY = 'wayon_vocab_accent';
  const QUIZ_YOUDAO_MAX_LEN = 180;
  const QUIZ_AUDIO_LOAD_TIMEOUT_MS = 4500;
  const QUIZ_AUDIO_PLAY_MAX_MS = 22000;
  const QUIZ_PAIR_GAP_MS = 240;
  function getVocabAccent() {
    try { return localStorage.getItem(VOCAB_ACCENT_KEY) === 'uk' ? 'uk' : 'us'; } catch { return 'us'; }
  }
  function setVocabAccent(next) {
    const val = next === 'uk' ? 'uk' : 'us';
    try { localStorage.setItem(VOCAB_ACCENT_KEY, val); } catch {}
    return val;
  }
  function youdaoDictVoiceUrl(text, accent = getVocabAccent()) {
    const type = accent === 'uk' ? 1 : 2;
    return 'https://dict.youdao.com/dictvoice?audio=' + encodeURIComponent(text) + '&type=' + type;
  }
  let activeSpeechBtn = null, speechSeq = 0, speechPairTimer = 0, quizAudioEl = null, activeAudioCleanup = null;
  const cachedEnglishVoice = new Map();
  let speechVoicesBound = false;
  function ensureQuizAudio() {
    if (quizAudioEl) return quizAudioEl;
    let a = null;
    try { a = document.createElement('audio'); } catch {}
    if (!a || typeof a.play !== 'function') {
      try { if (typeof globalThis.Audio === 'function') a = new globalThis.Audio(); } catch {}
    }
    if (!a || typeof a.play !== 'function') return null;
    try {
      a.preload = 'none';
      a.setAttribute?.('playsinline', '');
      a.setAttribute?.('webkit-playsinline', '');
      a.hidden = true;
    } catch {}
    quizAudioEl = a;
    return quizAudioEl;
  }
  function clearSpeechBtnState(b) {
    if (!b) return;
    delete b.dataset.speaking;
    b.setAttribute('aria-pressed', 'false');
  }
  function stopQuizSpeech() {
    speechSeq++;
    if (speechPairTimer) { clearTimeout(speechPairTimer); speechPairTimer = 0; }
    if (activeAudioCleanup) { try { activeAudioCleanup(); } catch {} activeAudioCleanup = null; }
    if (quizAudioEl) { try { quizAudioEl.pause?.(); } catch {} }
    if (activeSpeechBtn) { clearSpeechBtnState(activeSpeechBtn); activeSpeechBtn = null; }
    try { globalThis.speechSynthesis?.cancel?.(); } catch {}
  }
  function pickEnglishVoice(accent = 'us') {
    const key = accent === 'uk' ? 'uk' : 'us';
    const synth = globalThis.speechSynthesis;
    if (!synth || typeof synth.getVoices !== 'function') return null;
    if (!speechVoicesBound && 'onvoiceschanged' in synth) {
      speechVoicesBound = true;
      try { synth.addEventListener?.('voiceschanged', () => { cachedEnglishVoice.clear(); }); } catch {}
    }
    if (cachedEnglishVoice.has(key)) return cachedEnglishVoice.get(key);
    let voices = [];
    try { voices = synth.getVoices() || []; } catch { return null; }
    const en = voices.filter(v => /^en(?:[-_]|$)/i.test(String(v?.lang || '')));
    if (!en.length) return null;
    const novelty = /Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Deranged|Good News|Hysterical|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Ralph|Fred|Junior|Kathy/i;
    const score = v => {
      const name = String(v?.name || ''), lang = String(v?.lang || '');
      let pts = 0;
      if (novelty.test(name)) pts -= 100;
      if (/Premium|Enhanced|Natural/i.test(name)) pts += 40;
      if (/Samantha|Ava|Allison|Alex|Daniel|Karen|Moira|Google US English|Google UK English/i.test(name)) pts += 28;
      if (key === 'uk') {
        if (/^en[-_]GB$/i.test(lang)) pts += 18;
        else if (/^en[-_]US$/i.test(lang)) pts += 10;
        else pts += 6;
      } else {
        if (/^en[-_]US$/i.test(lang)) pts += 14;
        else if (/^en[-_]GB$/i.test(lang)) pts += 12;
        else pts += 6;
      }
      if (v?.localService) pts += 4;
      if (v?.default) pts += 2;
      return pts;
    };
    const picked = [...en].sort((a, b) => score(b) - score(a))[0] || null;
    cachedEnglishVoice.set(key, picked);
    return picked;
  }
  function speakViaWebSpeech(text, seq, accent) {
    return new Promise(resolve => {
      if (seq !== speechSeq) { resolve(false); return; }
      const synth = globalThis.speechSynthesis, Utter = globalThis.SpeechSynthesisUtterance;
      if (!synth || typeof Utter !== 'function') { resolve(false); return; }
      let settled = false;
      const done = ok => {
        if (settled) return;
        settled = true;
        clearTimeout(guard);
        resolve(ok);
      };
      const utter = new Utter(text);
      const voice = pickEnglishVoice(accent);
      if (voice) { utter.voice = voice; utter.lang = voice.lang || (accent === 'uk' ? 'en-GB' : 'en-US'); }
      else utter.lang = accent === 'uk' ? 'en-GB' : 'en-US';
      utter.rate = text.split(/\s+/).length > 4 ? 0.96 : 0.92;
      utter.pitch = 1;
      utter.onend = () => done(true);
      utter.onerror = () => done(false);
      const estMs = Math.max(4000, Math.min(20000, text.length * 140));
      const guard = setTimeout(() => done(true), estMs);
      try {
        synth.cancel?.();
        synth.speak(utter);
      } catch {
        done(false);
      }
    });
  }
  function playYoudaoSegmentSync(text, seq, accent) {
    const audio = ensureQuizAudio();
    if (!audio || text.length > QUIZ_YOUDAO_MAX_LEN) {
      return speakViaWebSpeech(text, seq, accent);
    }
    return new Promise(resolve => {
      if (seq !== speechSeq) { resolve(false); return; }
      let settled = false, started = false;
      let loadGuard = 0, maxGuard = 0;
      const cleanup = () => {
        clearTimeout(loadGuard);
        clearTimeout(maxGuard);
        audio.onended = null;
        audio.onerror = null;
        audio.onplaying = null;
        if (activeAudioCleanup === cleanup) activeAudioCleanup = null;
      };
      activeAudioCleanup = cleanup;
      const finish = ok => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(ok);
      };
      const fallback = () => {
        if (settled) return;
        settled = true;
        cleanup();
        try { audio.pause?.(); } catch {}
        if (seq !== speechSeq) { resolve(false); return; }
        speakViaWebSpeech(text, seq, accent).then(resolve);
      };
      audio.onplaying = () => {
        started = true;
        clearTimeout(loadGuard);
      };
      audio.onended = () => finish(true);
      audio.onerror = fallback;
      loadGuard = setTimeout(() => { if (!started) fallback(); }, QUIZ_AUDIO_LOAD_TIMEOUT_MS);
      maxGuard = setTimeout(() => finish(true), QUIZ_AUDIO_PLAY_MAX_MS);
      try {
        audio.pause?.();
        audio.src = youdaoDictVoiceUrl(text, accent);
        const p = audio.play();
        if (p && typeof p.then === 'function') p.catch(fallback);
      } catch {
        fallback();
      }
    });
  }
  function speakQuizItem(item, btnEl) {
    if (btnEl && activeSpeechBtn === btnEl && btnEl.dataset.speaking === '1') { stopQuizSpeech(); return false; }
    const hasAudio = Boolean(ensureQuizAudio());
    const hasSynth = Boolean(globalThis.speechSynthesis && typeof globalThis.SpeechSynthesisUtterance === 'function');
    if (!hasAudio && !hasSynth) { flash('当前浏览器暂不支持语音朗读', true); return false; }
    const segments = splitQuizSpeakSegments(item);
    if (!segments.length) { flash('该词条暂无可朗读英文', true); return false; }
    stopQuizSpeech();
    const seq = ++speechSeq;
    const accent = getVocabAccent();
    if (btnEl) {
      activeSpeechBtn = btnEl;
      btnEl.dataset.speaking = '1';
      btnEl.setAttribute('aria-pressed', 'true');
    }
    const firstPromise = playYoudaoSegmentSync(segments[0], seq, accent);
    const doneAll = segments.length === 1
      ? firstPromise
      : firstPromise.then(async ok => {
          for (let i = 1; i < segments.length; i++) {
            if (seq !== speechSeq) return false;
            await new Promise(r => {
              speechPairTimer = setTimeout(() => { speechPairTimer = 0; r(); }, QUIZ_PAIR_GAP_MS);
            });
            if (seq !== speechSeq) return false;
            const segOk = await playYoudaoSegmentSync(segments[i], seq, accent);
            ok = ok || segOk;
          }
          return ok;
        });
    doneAll.then(ok => {
      if (seq !== speechSeq) return;
      if (activeSpeechBtn) { clearSpeechBtnState(activeSpeechBtn); activeSpeechBtn = null; }
      if (!ok) flash('朗读启动失败，请重试', true);
    });
    return true;
  }
  function quizCopyText(student, course, no, day, items, marks, opts = {}) {
    const name = displayStudent(student).replace(/^([A-Za-z][A-Za-z0-9 .’'-]*?)[\u4e00-\u9fff]+$/, '$1').trim();
    const dateTail = day.slice(5).replace('-', '') + '抽背情况👇';
    const {grouped, lessons, groups} = groupItemsByLesson(items, opts);
    if (grouped) {
      const total = items.length;
      let right = 0, wrong = 0;
      marks.forEach(m => { if (m?.result === 'right') right++; else if (m?.result === 'wrong') wrong++; });
      const unmarked = Math.max(0, total - right - wrong);
      const summary = marks.size === 0
        ? '共 ' + total + ' 项'
        : unmarked === 0
          ? '共 ' + total + ' 项：✅' + right + ' · ❌' + wrong
          : '共 ' + total + ' 项：✅' + right + ' · ❌' + wrong + ' · 未标' + unmarked;
      const lines = [[name, formatLessonsTitle(lessons), dateTail].filter(Boolean).join('_'), summary, ''];
      for (const group of groups) {
        if (lines[lines.length - 1] !== '') lines.push('');
        const grpHead = '【' + (group.tag || '其他') + '】';
        lines.push(grpHead);
        for (const sec of bucketEntriesByQuizHeading(group.entries)) {
          if (sec.heading) {
            if (lines[lines.length - 1] !== '' && lines[lines.length - 1] !== grpHead) lines.push('');
            lines.push(sec.heading);
          }
          for (const {it, origIdx} of sec.entries) {
            const line = formatItemLine(it);
            const mark = marks.get(origIdx);
            lines.push(line + formatQuizMarkSuffix(mark), ...copyNotes(it, line));
          }
        }
      }
      return lines.join('\n').trim();
    }
    const titlePart = course ? course + (no ? 'L' + no : '') : (no ? 'L' + no : (opts?.phase || ''));
    const lines = [[name, titlePart, dateTail].filter(Boolean).join('_'), ''];
    for (const sec of bucketEntriesByQuizHeading(items.map((it, origIdx) => ({it, origIdx})))) {
      if (sec.heading) {
        if (lines[lines.length - 1] !== '') lines.push('');
        lines.push(sec.heading);
      }
      for (const {it, origIdx} of sec.entries) {
        const line = formatItemLine(it);
        const mark = marks.get(origIdx);
        lines.push(line + formatQuizMarkSuffix(mark), ...copyNotes(it, line));
      }
    }
    return lines.join('\n').trim();
  }
  // A saved result is re-rendered from its items and marks, so results saved in an older copy format copy in the current one.
  function resultText(p) {
    if (!p || !Array.isArray(p.items) || !Array.isArray(p.marks) || !p.student || !p.day) return p?.text || '';
    try {
      const extraLs = p.phase === '补充' ? extraCourseLessons(p.items, p.phase, p.course_lessons) : [];
      const hasLegacyExtraCourse = p.phase === '补充' && extraLs.length > 0 && (!p.course || p.course === '补充') && p.course_no == null;
      const lessons = Array.isArray(p.course_lessons) && p.course_lessons.length ? p.course_lessons : (hasLegacyExtraCourse ? extraLs : []);
      const course = hasLegacyExtraCourse && extraLs.length === 1 ? (extraLs[0].subject || p.course || '') : (p.course || p.phase || '');
      const courseNo = hasLegacyExtraCourse && extraLs.length === 1 ? (extraLs[0].no ?? null) : p.course_no;
      const opts = {phase: p.phase, ...(lessons.length ? {lessons} : {})};
      return quizCopyText(p.student, course, courseNo, p.day, p.items, new Map(p.marks.map(m => {
        const rs = normQuizReasons(m);
        return [m.index, m.result === 'wrong' ? {result: 'wrong', reasons: rs, reason: rpcSafeQuizReason(rs) || ''} : {result: m.result}];
      })), opts);
    } catch { return p.text || ''; }
  }
  const DEFAULT_VOCAB_HEAD_RE = /^(?:词汇句子补充|词汇补充|课堂核心生词|课堂生词|核心生词|生词|词汇|基础词汇)$/i;
  const COPY_SPECIAL_HEADING = {
    '发音': '【发音】',
    '一词多义': '【一词多义】',
    '用法': '【用法】',
    '搭配': '【固定搭配】',
    '同义替换': '【同义替换】',
    '句子背诵': '【句子背诵】',
  };
  const QUIZ_SHARE_KNOWN_SUBJECTS = [
    ['数学', /数学|math/i],
    ['SAT', /\bsat\b|sat\s*(?:阅读|语法|词汇|写作)/i],
    ['听力', /听力|listening|听说/i],
    ['阅读', /阅读|reading/i],
    ['写作', /写作|writing/i],
    ['口语', /口语|speaking/i],
    ['读写', /读写/],
    ['托福', /托福|toefl/i],
    ['雅思', /雅思|ielts/i],
    ['ACT', /\bact\b/i],
    ['语法', /语法|grammar/i],
    ['词汇', /词汇|生词|单词|vocab/i],
    ['发音', /发音|纠音|语音|phonetic/i],
    ['晨读', /晨读/],
    ['校内', /校内|高考|中考/],
  ];
  function itemSubject(w) {
    const raw = w?.subject || (w?.lesson_id ? (index || []).find(l => l.id === w.lesson_id)?.subject : '') || '';
    return raw ? subjectOf(raw) : '';
  }
  function quizStudentSubject(w) {
    const meta = entryMeta(w);
    const raw = String(
      w?.subject || meta?.subject || (w?.lesson_id ? (index || []).find(l => l.id === w.lesson_id)?.subject : '') || ''
    ).trim();
    if (!raw) return '';
    for (const [label, re] of QUIZ_SHARE_KNOWN_SUBJECTS) {
      if (re.test(raw)) return label;
    }
    return '';
  }
  function inferQuizStudentSection(raw) {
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
  function quizStudentSection(w) {
    const meta = entryMeta(w);
    const rawSection = typeof w?.section === 'string' ? w.section.trim() : '';
    let rawHeading = typeof w?.heading === 'string' ? w.heading.trim() : '';
    if (!rawHeading && /^[【\[][^】\]]+[】\]]$/.test(rawSection)) rawHeading = rawSection;
    if (!rawHeading && typeof meta?.heading === 'string' && meta.heading.trim()) rawHeading = meta.heading.trim();
    return inferQuizStudentSection(rawSection)
      || inferQuizStudentSection(meta?.section)
      || inferQuizStudentSection(rawHeading)
      || '';
  }
  function quizStudentHeading(w) {
    const cleanBare = raw => String(raw || '')
      .replace(/^[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F\u200D\s]+/u, '')
      .replace(/^[【\[（(]+|[】\]）)]?\s*[:：]*$/g, '')
      .trim();
    const meta = entryMeta(w);
    let rawHead = typeof w?.heading === 'string' ? w.heading.trim() : '';
    if (!rawHead && typeof meta?.heading === 'string' && meta.heading.trim()) rawHead = meta.heading.trim();
    if (meta?.custom_heading && rawHead) {
      const bare = cleanBare(rawHead);
      if (!bare || DEFAULT_VOCAB_HEAD_RE.test(bare)) return '';
      return '【' + bare + '】';
    }
    const sec = quizStudentSection(w);
    if (sec && COPY_SPECIAL_HEADING[sec]) return COPY_SPECIAL_HEADING[sec];
    if (rawHead) {
      const bare = cleanBare(rawHead);
      if (!bare || DEFAULT_VOCAB_HEAD_RE.test(bare)) return '';
      return '【' + bare + '】';
    }
    if (sec === '词汇') return '';
    if (sec) return '【' + sec + '】';
    return '';
  }
  function bucketEntriesByQuizHeading(entries) {
    const plain = [];
    const specialMap = new Map();
    for (const entry of entries) {
      const h = quizStudentHeading(entry.it);
      if (!h) {
        plain.push(entry);
      } else {
        if (!specialMap.has(h)) specialMap.set(h, []);
        specialMap.get(h).push(entry);
      }
    }
    const sections = [];
    if (plain.length) sections.push({heading: '', entries: plain});
    for (const [heading, list] of specialMap.entries()) {
      sections.push({heading, entries: list});
    }
    return sections;
  }
  function quizStudentNotes(w) {
    const rawArr = Array.isArray(w?.notes) && w.notes.length ? w.notes : entryNotes(w);
    const seen = new Set(), out = [];
    for (const n of rawArr) {
      const clean = String(n ?? '').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
      if (!clean || seen.has(clean)) continue;
      seen.add(clean);
      out.push(clean);
      if (out.length >= 8) break;
    }
    return out;
  }
  // Exact 1:1 ordering & section grouping parity with vocab-list.js groupItemsBySubjectAndSection:
  // - Only splits into subject groups when >= 2 distinct subjects exist.
  // - Within each subject, plain vocabulary (heading === '') comes FIRST, followed by merged 【...】 sections.
  function groupQuizItemsLikeStudentPage(ws) {
    const list = Array.isArray(ws) ? ws : [];
    const prepared = list.map((it, origIdx) => ({
      it,
      origIdx,
      subject: quizStudentSubject(it),
      heading: quizStudentHeading(it),
    }));
    const distinctSubjects = new Set(prepared.map(x => x.subject).filter(Boolean));
    const hasSubjects = distinctSubjects.size >= 2;
    const subjectBuckets = new Map();
    const otherEntries = [];
    for (const entry of prepared) {
      if (!hasSubjects) {
        if (!subjectBuckets.has('')) subjectBuckets.set('', []);
        subjectBuckets.get('').push(entry);
      } else if (entry.subject) {
        if (!subjectBuckets.has(entry.subject)) subjectBuckets.set(entry.subject, []);
        subjectBuckets.get(entry.subject).push(entry);
      } else {
        otherEntries.push(entry);
      }
    }
    if (hasSubjects && otherEntries.length) {
      subjectBuckets.set('其他', otherEntries);
    }
    const orderedEntries = [];
    const orderedItems = [];
    const subjects = [];
    for (const [subject, bucket] of subjectBuckets.entries()) {
      const plainEntries = [];
      const specialMap = new Map();
      for (const entry of bucket) {
        if (!entry.heading) {
          plainEntries.push(entry);
        } else {
          if (!specialMap.has(entry.heading)) specialMap.set(entry.heading, []);
          specialMap.get(entry.heading).push(entry);
        }
      }
      const sections = [];
      const pushSection = (heading, arr) => {
        const entries = arr.map(e => {
          const displayIdx = orderedEntries.length;
          const rec = {it: e.it, origIdx: e.origIdx, displayIdx};
          orderedEntries.push(rec);
          orderedItems.push(e.it);
          return rec;
        });
        sections.push({heading, entries});
      };
      if (plainEntries.length) pushSection('', plainEntries);
      for (const [heading, arr] of specialMap.entries()) {
        pushSection(heading, arr);
      }
      subjects.push({subject, count: bucket.length, sections});
    }
    return {hasSubjects, subjects, orderedEntries, orderedItems};
  }
  function normalizeCopyHeading(w) {
    const meta = entryMeta(w);
    const sec = entrySection(w);
    const rawHead = entryHeading(w);
    const cleanBare = raw => String(raw || '')
      .replace(/^[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F\u200D\s]+/u, '')
      .replace(/^[【\[（(]+|[】\]）)]?\s*[:：]*$/g, '')
      .trim();
    if (meta?.custom_heading && rawHead) {
      const bare = cleanBare(rawHead);
      if (!bare || DEFAULT_VOCAB_HEAD_RE.test(bare)) return '';
      return '【' + bare + '】';
    }
    if (sec && COPY_SPECIAL_HEADING[sec]) return COPY_SPECIAL_HEADING[sec];
    if (sec === '词汇') return '';
    if (rawHead) {
      const bare = cleanBare(rawHead);
      if (!bare || DEFAULT_VOCAB_HEAD_RE.test(bare)) return '';
      return '【' + bare + '】';
    }
    return '';
  }
  function groupWordsBySubjectAndSection(ws) {
    const list = Array.isArray(ws) ? ws : [];
    const prepared = list.map(w => ({
      w,
      subject: itemSubject(w),
      heading: normalizeCopyHeading(w),
    }));
    const hasSubjects = prepared.some(x => Boolean(x.subject));
    const subjectBuckets = new Map();
    const otherEntries = [];
    for (const entry of prepared) {
      if (!hasSubjects) {
        if (!subjectBuckets.has('')) subjectBuckets.set('', []);
        subjectBuckets.get('').push(entry);
      } else if (entry.subject) {
        if (!subjectBuckets.has(entry.subject)) subjectBuckets.set(entry.subject, []);
        subjectBuckets.get(entry.subject).push(entry);
      } else {
        otherEntries.push(entry);
      }
    }
    if (hasSubjects && otherEntries.length) {
      subjectBuckets.set('其他', otherEntries);
    }
    const subjects = [];
    for (const [subject, entries] of subjectBuckets.entries()) {
      const plainItems = [];
      const specialMap = new Map();
      for (const entry of entries) {
        if (!entry.heading) {
          plainItems.push(entry.w);
        } else {
          if (!specialMap.has(entry.heading)) specialMap.set(entry.heading, []);
          specialMap.get(entry.heading).push(entry.w);
        }
      }
      const sections = [];
      if (plainItems.length) sections.push({heading: '', items: plainItems});
      for (const [heading, items] of specialMap.entries()) {
        sections.push({heading, items});
      }
      subjects.push({subject, sections});
    }
    return {hasSubjects, subjects};
  }
  // Single-lesson lists keep their original teacher order/headings with zero redundant subject header.
  // Multi-lesson / multi-subject combined lists group by subject first (e.g. "口语👇", "阅读👇"),
  // with plain vocab directly under each subject and merged special 【...】 categories below.
  function wordsCopyText(title, ws, opts = {}) {
    const list = Array.isArray(ws) ? ws : [];
    const rawLine = w => {
      const m = entryMeta(w);
      return m && m.line && m.word === w.word && m.pos === (w.pos || '') && m.meaning === (w.meaning || '')
        ? m.line
        : [w.word, (w.pos ? (/[（(]/.test(String(w.pos)) ? formatSatPos(w.pos) : normPos(w.pos) + '.') : '') + (w.meaning || '')].filter(Boolean).join(' ');
    };
    const distinctLessonIds = new Set(list.map(w => w?.lesson_id).filter(Boolean));
    const distinctSubjects = new Set(list.map(itemSubject).filter(Boolean));
    const allowGroup = opts?.groupByLesson !== false && (!isMultiBatchPhase(opts?.phase) || isInCourseExtra(list, opts?.phase));
    const isCombined = allowGroup && (distinctLessonIds.size >= 2 || distinctSubjects.size >= 2);

    if (!isCombined) {
      const sections = bucketEntriesByQuizHeading(list.map((it, origIdx) => ({it, origIdx})));
      const lines = [title, ''];
      for (const sec of sections) {
        if (sec.heading) {
          if (lines[lines.length - 1] !== '') lines.push('');
          lines.push(sec.heading);
        }
        for (const {it: w} of sec.entries) {
          const outLine = rawLine(w);
          lines.push(outLine, ...copyNotes(w, outLine));
        }
      }
      return lines.join('\n').trim();
    }

    const stripKeycap = s => String(s || '').replace(/^(?:[0-9#*]\uFE0F?\u20E3|🔟)+\s*/u, '');
    const line = w => stripKeycap(rawLine(w));
    const {hasSubjects, subjects} = groupWordsBySubjectAndSection(list);
    const titleStr = String(title || '');
    const showSubjectHeaders = hasSubjects && (
      distinctSubjects.size >= 2 ||
      (subjects.length === 1 && Boolean(subjects[0].subject) && !titleStr.includes(subjects[0].subject))
    );
    const lines = showSubjectHeaders ? [title] : [title, ''];
    for (const subjGroup of subjects) {
      if (showSubjectHeaders && subjGroup.subject) {
        lines.push('', '', subjGroup.subject + '👇', '');
      }
      for (const sec of subjGroup.sections) {
        if (sec.heading) {
          if (lines[lines.length - 1] !== '') lines.push('');
          lines.push(sec.heading);
        }
        for (const w of sec.items) {
          const outLine = line(w);
          lines.push(outLine, ...copyNotes(w, outLine));
        }
      }
    }
    return lines.join('\n').trim();
  }

  // SAT & image-mounted vocab 3-column table formatting, rich HTML + TSV clipboard copy, Retina Canvas PNG export, and lesson sync.
  const isSatSubject = subj => {
    const s = String(subj || '').trim();
    return !/数学|math/i.test(s) && /^sat(?:$|[\s\-_/·]|[\u4e00-\u9fff])/i.test(s);
  };
  function satRowSubject(row, lessonMap) {
    const lObj = row?.lesson_id
      ? (lessonMap?.get?.(row.lesson_id) || (index || []).find(l => l.id === row.lesson_id))
      : null;
    const raw = lObj?.subject || row?.subject || itemSubject(row) || '';
    return raw ? subjectOf(raw) : '';
  }
  function isAllSatRows(rows, lessonMap) {
    const list = Array.isArray(rows) ? rows.filter(Boolean) : [];
    return list.length > 0 && list.every(r => isSatSubject(satRowSubject(r, lessonMap)));
  }
  function isMountedVocabTitle(title) {
    const t = String(title || '').trim();
    if (!t) return false;
    if (/反馈|小结|^\d{1,2}:\d{2}\s*[-–~]\s*\d{1,2}:\d{2}/.test(t)) return false;
    return /(?:课堂生词|挂载生词|图片生词|词汇表|生词表)$/.test(t);
  }
  function isMountedTableLesson(lObj) {
    if (!lObj || typeof lObj !== 'object') return false;
    if (isSatSubject(lObj.subject)) return true;
    const origin = String(lObj.origin || '').trim();
    if (origin === 'mount') return true;
    if (origin && origin !== 'paste') return false;
    return isMountedVocabTitle(lObj.title);
  }
  function isTableImageVocabRows(rows, lessonMap) {
    const list = Array.isArray(rows) ? rows.filter(Boolean) : [];
    if (!list.length) return false;
    return list.every(r => {
      const lObj = r?.lesson_id
        ? (lessonMap?.get?.(r.lesson_id) || (index || []).find(l => l.id === r.lesson_id))
        : null;
      if (lObj) return isMountedTableLesson(lObj);
      return isSatSubject(satRowSubject(r, lessonMap));
    });
  }
  function vocabTableImageOpts(title, count = 0) {
    const cleanTitle = String(title || '词汇表').trim() || '词汇表';
    const safeName = cleanTitle.replace(/[·\s/\\:*?"<>|]+/g, '_').replace(/^_+|_+$/g, '') || ('词汇表_' + today());
    return {
      title: cleanTitle,
      filename: safeName + '.png',
      copiedMsg: '已复制表格图' + (count ? ' · ' + count + ' 词' : '') + '（可直接粘贴发微信）',
    };
  }
  function formatSatPos(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    const m = /^([^（(]+?)(\s*[（(].*)$/.exec(s);
    if (m) {
      const head = formatSatPos(m[1]);
      return head + m[2].trim();
    }
    if (/^[A-Za-z.\s/]+$/.test(s)) {
      const sep = /\s\/\s/.test(s) ? ' / ' : '/';
      return s.split(/\s*\/\s*/).map(part => {
        const np = normPos(part);
        return np ? np + '.' : part.trim();
      }).filter(Boolean).join(sep);
    }
    return s;
  }
  function satTableRows(rows) {
    return (Array.isArray(rows) ? rows : []).filter(Boolean).map(r => {
      const notes = entryNotes(r);
      const baseMean = String(r.meaning || '').trim();
      const meaning = notes.length ? [baseMean, ...notes].filter(Boolean).join('；') : baseMean;
      return {
        word: String(r.word || '').trim(),
        pos: formatSatPos(r.pos),
        meaning,
      };
    }).filter(r => r.word);
  }
  const escHtmlCell = s => String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  function satTableTsv(rows) {
    const cleanCell = s => String(s || '').replace(/[\t\r\n]+/g, ' ').trim();
    const lines = ['英文单词\t词性\t中文意思'];
    for (const r of satTableRows(rows)) {
      lines.push([cleanCell(r.word), cleanCell(r.pos), cleanCell(r.meaning)].join('\t'));
    }
    return lines.join('\n');
  }
  function satTableHtml(rows) {
    const thStyle = 'border:1px solid #e5e7eb;padding:10px 14px;text-align:left;font-weight:600;background:#ffffff;color:#111827;';
    const tdStyle = 'border:1px solid #e5e7eb;padding:10px 14px;text-align:left;vertical-align:top;color:#111827;background:#ffffff;';
    const bodyRows = satTableRows(rows).map(r =>
      '<tr>'
      + '<td style="' + tdStyle + '">' + escHtmlCell(r.word) + '</td>'
      + '<td style="' + tdStyle + '">' + escHtmlCell(r.pos) + '</td>'
      + '<td style="' + tdStyle + '">' + escHtmlCell(r.meaning) + '</td>'
      + '</tr>'
    ).join('');
    return '<table style="border-collapse:collapse;width:100%;font-family:-apple-system,BlinkMacSystemFont,\'PingFang SC\',\'Hiragino Sans GB\',\'Microsoft YaHei\',sans-serif;font-size:14px;line-height:1.5;color:#111827;background:#ffffff;border:1px solid #e5e7eb;">'
      + '<thead><tr>'
      + '<th style="' + thStyle + '">英文单词</th>'
      + '<th style="' + thStyle + '">词性</th>'
      + '<th style="' + thStyle + '">中文意思</th>'
      + '</tr></thead>'
      + '<tbody>' + bodyRows + '</tbody></table>';
  }
  async function copySatTable(rows) {
    const tsv = satTableTsv(rows);
    const html = satTableHtml(rows);
    if (!satTableRows(rows).length) return {ok: false, mode: 'empty', tsv: '', html: ''};
    if (typeof navigator !== 'undefined' && navigator.clipboard?.write && typeof ClipboardItem === 'function' && typeof Blob === 'function') {
      try {
        await navigator.clipboard.write([new ClipboardItem({
          'text/html': new Blob([html], {type: 'text/html'}),
          'text/plain': new Blob([tsv], {type: 'text/plain'}),
        })]);
        return {ok: true, mode: 'rich', tsv, html};
      } catch {}
    }
    if (typeof document !== 'undefined' && typeof document.createRange === 'function' && typeof getSelection === 'function' && typeof document.execCommand === 'function') {
      const host = make('div');
      host.style.cssText = 'position:fixed;left:-99999px;top:0;opacity:0;pointer-events:none';
      host.innerHTML = html;
      document.body?.append?.(host);
      try {
        const range = document.createRange();
        range.selectNodeContents(host);
        const sel = getSelection();
        sel?.removeAllRanges?.();
        sel?.addRange?.(range);
        const ok = document.execCommand('copy') === true;
        sel?.removeAllRanges?.();
        host.remove();
        if (ok) return {ok: true, mode: 'dom-rich', tsv, html};
      } catch {
        try { host.remove(); } catch {}
      }
    }
    const ok = await copyPlain(tsv);
    return {ok, mode: ok ? 'tsv' : 'failed', tsv, html};
  }
  function wrapSatCanvasText(ctx, text, maxWidth) {
    const s = String(text || '');
    if (!s) return [''];
    const lines = [];
    for (const para of s.split(/\r?\n/)) {
      if (!para) { lines.push(''); continue; }
      let cur = '';
      // Tokenize into English words/runs + CJK chars so English wraps at word boundaries and Chinese wraps smoothly.
      const tokens = para.match(/[A-Za-z0-9'’\-\/]+|\s+|[^\sA-Za-z0-9'’\-\/]/g) || [para];
      for (const tok of tokens) {
        const next = cur + tok;
        if (!cur || ctx.measureText(next).width <= maxWidth) {
          cur = next;
        } else if (ctx.measureText(tok).width > maxWidth) {
          if (cur.trim()) lines.push(cur.trimEnd());
          cur = '';
          for (const ch of tok) {
            if (cur && ctx.measureText(cur + ch).width > maxWidth) {
              lines.push(cur);
              cur = ch;
            } else cur += ch;
          }
        } else {
          lines.push(cur.trimEnd());
          cur = tok.trimStart();
        }
      }
      if (cur || !lines.length) lines.push(cur.trimEnd());
    }
    return lines.length ? lines : [''];
  }
  function renderSatTableCanvas(rows, opts = {}) {
    const items = satTableRows(rows);
    if (!items.length || typeof document === 'undefined') return null;
    const dpr = Number(opts.scale) || 2;
    const outerPad = 18;
    const cardW = Number(opts.width) || 820;
    const radius = 12;
    const padX = 18, padY = 13, lineH = 24;
    const fontFamily = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
    const titleBarH = opts.hideTopBar ? 0 : 44;

    const canvas = make('canvas');
    const ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return null;

    // Measure actual word/POS widths so short POS (n./adj.) doesn't waste horizontal space while long parenthetical POS still fits cleanly.
    const measureW = (font, str) => {
      ctx.font = font;
      return Number(ctx.measureText(String(str || '')).width) || 0;
    };
    const wordFont = '500 15px ' + fontFamily;
    const posFont = '400 14.5px ' + fontFamily;
    const meanFont = '400 15px ' + fontFamily;
    const headFont = '600 14px ' + fontFamily;
    const maxWordW = Math.max(measureW(headFont, '英文单词'), ...items.map(it => measureW(wordFont, it.word)));
    const maxPosW = Math.max(measureW(headFont, '词性'), ...items.map(it => measureW(posFont, it.pos)));
    const wordW = Math.max(Math.round(cardW * 0.24), Math.min(Math.round(cardW * 0.34), Math.ceil(maxWordW + padX * 2 + 8)));
    const posW = Math.max(Math.round(cardW * 0.13), Math.min(Math.round(cardW * 0.28), Math.ceil(maxPosW + padX * 2 + 8)));
    const colW = [wordW, posW, cardW - wordW - posW];

    const headerRow = {cells: [['英文单词'], ['词性'], ['中文意思']], h: 46, isHead: true};
    const dataRows = items.map(it => {
      ctx.font = wordFont;
      const c0 = wrapSatCanvasText(ctx, it.word, colW[0] - padX * 2);
      ctx.font = posFont;
      const c1 = wrapSatCanvasText(ctx, it.pos, colW[1] - padX * 2);
      ctx.font = meanFont;
      const c2 = wrapSatCanvasText(ctx, it.meaning, colW[2] - padX * 2);
      const maxLines = Math.max(c0.length, c1.length, c2.length, 1);
      return {cells: [c0, c1, c2], h: Math.max(48, maxLines * lineH + padY * 2), isHead: false};
    });
    const allRows = [headerRow, ...dataRows];
    const tableH = allRows.reduce((acc, r) => acc + r.h, 0);
    const cardH = titleBarH + tableH;
    const totalW = cardW + outerPad * 2;
    const totalH = cardH + outerPad * 2;

    canvas.width = Math.round(totalW * dpr);
    canvas.height = Math.round(totalH * dpr);
    ctx.scale(dpr, dpr);

    // Clean white canvas background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, totalW, totalH);

    const drawRoundedPath = (x, y, w, h, r) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    };

    ctx.save();
    drawRoundedPath(outerPad, outerPad, cardW, cardH, radius);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.clip();

    // Subtle top bar with lesson title + right-aligned word count
    let y = outerPad;
    if (titleBarH > 0) {
      ctx.fillStyle = '#f7f7f8';
      ctx.fillRect(outerPad, y, cardW, titleBarH);
      ctx.fillStyle = '#18181b';
      ctx.font = '600 14px ' + fontFamily;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(String(opts.title || '词汇表'), outerPad + padX, y + titleBarH / 2);
      if (!opts.hideCount) {
        ctx.fillStyle = '#71717a';
        ctx.font = '500 13px ' + fontFamily;
        ctx.textAlign = 'right';
        ctx.fillText(items.length + ' 词', outerPad + cardW - padX, y + titleBarH / 2);
        ctx.textAlign = 'left';
      }
      ctx.strokeStyle = '#e5e7eb';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(outerPad, y + titleBarH - 0.5);
      ctx.lineTo(outerPad + cardW, y + titleBarH - 0.5);
      ctx.stroke();
      y += titleBarH;
    }

    // Subtle header row background before drawing vertical column lines
    ctx.fillStyle = '#fafafa';
    ctx.fillRect(outerPad, y, cardW, headerRow.h);

    // Table rows & crisp cell borders
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1;
    const x1 = outerPad + colW[0];
    const x2 = outerPad + colW[0] + colW[1];
    ctx.beginPath();
    ctx.moveTo(x1 + 0.5, y);
    ctx.lineTo(x1 + 0.5, outerPad + cardH);
    ctx.moveTo(x2 + 0.5, y);
    ctx.lineTo(x2 + 0.5, outerPad + cardH);
    ctx.stroke();

    const colFonts = [wordFont, posFont, meanFont];
    const colColors = ['#111827', '#52525b', '#18181b'];
    allRows.forEach((row, idx) => {
      if (idx > 0) {
        ctx.beginPath();
        ctx.moveTo(outerPad, y + 0.5);
        ctx.lineTo(outerPad + cardW, y + 0.5);
        ctx.stroke();
      }
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      let cx = outerPad;
      row.cells.forEach((lines, ci) => {
        ctx.fillStyle = row.isHead ? '#3f3f46' : colColors[ci];
        ctx.font = row.isHead ? headFont : colFonts[ci];
        const blockH = lines.length * lineH;
        const startY = y + (row.h - blockH) / 2 + lineH / 2;
        lines.forEach((ln, li) => {
          ctx.fillText(ln, cx + padX, startY + li * lineH);
        });
        cx += colW[ci];
      });
      y += row.h;
    });
    ctx.restore();

    // Outer rounded border
    drawRoundedPath(outerPad + 0.5, outerPad + 0.5, cardW - 1, cardH - 1, radius);
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1;
    ctx.stroke();
    return canvas;
  }
  function triggerSatCanvasDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = make('a');
    a.href = url;
    a.download = filename || ('词汇表_' + today() + '.png');
    document.body?.append?.(a);
    a.click();
    setTimeout(() => { a.remove(); try { URL.revokeObjectURL(url); } catch {} }, 400);
  }
  async function copySatTableImage(rows, opts = {}) {
    const items = satTableRows(rows);
    if (!items.length) {
      if (!opts.silent) flash('当前清单没有可复制的单词', true);
      return false;
    }
    const canvas = renderSatTableCanvas(rows, opts);
    if (!canvas || typeof canvas.toBlob !== 'function') {
      if (!opts.silent) flash('生成表格图失败', true);
      return false;
    }
    const makeBlob = () => new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    const copiedMsg = opts.copiedMsg || ('已复制表格图 · ' + items.length + ' 词（可直接粘贴发微信）');
    const dlMsg = opts.downloadedMsg || '已下载表格图 PNG（当前浏览器限制图片直接写入剪贴板）';
    let blob = null;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.write && typeof ClipboardItem === 'function') {
      // Pass Blob promise synchronously in the click gesture so Safari/WebKit keeps user activation alive.
      const blobPromise = makeBlob().then(b => {
        blob = b;
        if (!b) throw new Error('empty png blob');
        return b;
      });
      try {
        await navigator.clipboard.write([new ClipboardItem({'image/png': blobPromise})]);
        if (!opts.silent) flash(copiedMsg);
        return true;
      } catch {
        try {
          if (!blob) blob = await blobPromise.catch(() => null);
          if (blob) {
            await navigator.clipboard.write([new ClipboardItem({'image/png': blob})]);
            if (!opts.silent) flash(copiedMsg);
            return true;
          }
        } catch {}
      }
    }
    if (!blob) blob = await makeBlob();
    if (!blob) {
      if (!opts.silent) flash('生成表格图失败', true);
      return false;
    }
    triggerSatCanvasDownload(blob, opts.filename);
    if (!opts.silent) flash(dlMsg);
    return true;
  }
  async function downloadSatTableImage(rows, opts = {}) {
    const canvas = renderSatTableCanvas(rows, opts);
    if (!canvas || typeof canvas.toBlob !== 'function') { flash('生成表格图失败', true); return false; }
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) { flash('生成表格图失败', true); return false; }
    triggerSatCanvasDownload(blob, opts.filename);
    flash('已下载表格图 PNG');
    return true;
  }
  function buildSatLessonBody(title, rows) {
    const head = String(title || '').trim() || (today() + ' SAT 课堂生词');
    const items = satTableRows(rows);
    const lines = [head, ''];
    items.forEach((it, idx) => {
      lines.push((idx + 1) + '. ' + [it.word, it.pos, it.meaning].filter(Boolean).join(' '));
    });
    return lines.join('\n');
  }
  async function syncSatLessonSnapshot(lessonId, rows, lessonObj = null) {
    if (!lessonId) return;
    const activeRows = (Array.isArray(rows) ? rows : []).filter(r => r && !r.archived && String(r.word || '').trim());
    const meta = lessonObj || (index || []).find(l => l.id === lessonId);
    if (!meta) return;
    const body = buildSatLessonBody(meta.title, activeRows);
    const words = slimWords(activeRows.map(r => ({word: r.word, pos: r.pos || null, meaning: r.meaning || '', extra: r.extra || null})));
    const sha = await sha256(body);
    bodies.set(lessonId, body);
    customWords.set(lessonId, words);
    if (mode === 'preview') {
      const target = (preview?.lessons || []).find(l => l.id === lessonId);
      if (target) Object.assign(target, {body, body_sha256: sha, words});
      return;
    }
    if (mode === 'cloud') {
      try {
        await client().from('wayon_lessons').update({body, body_sha256: sha, words, notion_synced_at: null}).eq('id', lessonId);
      } catch {}
    }
  }

  // Teachers sometimes list words with no heading and no Chinese (e.g. after 「课后：…词汇，句型」). A contiguous
  // block of 3+ bare/mixed English vocabulary lines outside recognised sections is read as a 词汇 section
  // (same rule as mark_bare_lists in Manager/vocab_import.py).
  const HARD_META_HEAD = /听写|纠错|结课|考试复盘|语法|避免错误|常见错误/;
  const HOMEWORK_INLINE = /^\s*(?:(?:课后|課後)(?:作业|作業|练习|練習|任务|任務)?|作业|作業)\s*[:：]\s*\S/;
  const BARE_WORD_BEFORE = /词|詞|生字|单字|單字|vocab|words/i;
  const BARE_LINE = /^\s*(?:[-–•·*]\s*|\d{1,3}[.、)）]\s*)?(?:[.…]{2,}\s*)?[A-Za-z][A-Za-z0-9'‘’\-\s,./()&?!+=…–—]*$/;
  const EG_LINE = /^(?:e\.?\s*g\.?|eg)(?:[:：,，]|\s+)(?!\s*[=＝/])/i;
  const INLINE_EG = /\s+(e\.?\s*g\.?(?:[:：,，]|\s+)(?!\s*[=＝/]).*)$/i;
  const ELLIPSIS_ZH_PATTERN = /^\s*(?:[-–•·*]\s*|\d{1,3}[.、)）]\s*)?[.…]{2,}\s*[A-Za-z][A-Za-z'‘’\-/().=,…&?!+＋\s]{0,60}[\u4e00-\u9fff]/;
  const STRIP_MARKS_RE = new RegExp('❌' + WRONG_REASON_PAT + '|✅|✔️|✔|⭕️?|◯|○', 'g');
  const ITEM_PREFIX_RE = /^\s*(?:(?:\d\uFE0F?\u20E3|\d+[.、)）])\s*|[-–•·*]\s*)/u;
  const BARE_END = '\x00WAYON_BARE_END\x00';
  const stripTeacherMarks = line => String(line || '').replace(STRIP_MARKS_RE, '').trim();
  const isPureBareLine = line => {
    const t = stripTeacherMarks(line);
    if (!t || t.includes('http') || t.includes('___') || /^\s*(?:[A-Z]\d+|C\d+T\d+)/.test(t)) return false;
    if (!BARE_LINE.test(t) || !/[A-Za-z]{2}/.test(t)) return false;
    const head = t.replace(INLINE_EG, '').trim();
    return head.split(/\s+/).filter(Boolean).length <= 8;
  };
  const isMixedWordLine = line => {
    const t = stripIpa(stripTeacherMarks(line));
    if (!t || t.includes('http') || t.length > 160) return false;
    if (ELLIPSIS_ZH_PATTERN.test(t)) return true;
    const m = WORD_LINE.exec(t);
    if (!m) return false;
    const w = m.groups.word.replace(/\s*\^\s*/g, ' ').replace(/\s+/g, ' ').replace(/^[\s\-–,.，:：'‘’]+|[\s\-–,.，:：'‘’]+$/g, '');
    if (!w || w.split(' ').length > 8 || !/[A-Za-z]{2}/.test(w) || /^(?:[A-Z]\d+|C\d+T\d+)/.test(w)) return false;
    const meaning = wlMeaning(m).replace(WRONG, '').replace(/✅|✔️|✔|⭕️?|◯|○/g, '').replace(/\s+/g, ' ').replace(/^[\s;；,，]+|[\s;；,，]+$/g, '');
    if (!meaning || !/[\u4e00-\u9fff]/.test(meaning) || PROSE_EVAL_HINT.test(meaning)) return false;
    if (!m.groups.pos) {
      const cjkLen = (meaning.match(/[\u4e00-\u9fff]/g) || []).length;
      const isExplain = /^(?:表示|相当于|意思是|可[以]?理解|区分|注意)/.test(meaning);
      if ((/^[A-Z]{2,5}$/.test(w) && cjkLen >= 6) || (!isExplain && (/。/.test(meaning) || (cjkLen >= 20 && !meaning.includes('；') && !meaning.includes(';')))) || (cjkLen >= 14 && /[。！!?]$/.test(meaning))) return false;
    }
    return true;
  };
  const isEgLine = line => {
    const t = String(line || '').trim().replace(ITEM_PREFIX_RE, '').trim();
    return !!(t && !t.includes('http') && EG_LINE.test(t));
  };
  const isBareListItem = (line, hasPrev) => {
    if (!String(line || '').trim()) return false;
    const title = feedbackHeading(line);
    if (feedbackSection(line) || STRICT_META_SECTION.test(title) || SOFT_META_SECTION.test(title)) return false;
    if (/^\s*[【\[][^】\]]+[】\]]\s*[:：]?\s*$/.test(line)) return false;
    if (isPureBareLine(line) || isMixedWordLine(line)) return true;
    return !!(hasPrev && isEgLine(line));
  };
  function markBareLists(lines) {
    const firstNonEmpty = lines.find(l => l.trim())?.trim() || '';
    const docStrict = DOC_META_TITLE.test(firstNonEmpty);
    let strict = docStrict, hard = docStrict, inside = strict, i = 0;
    const out = [];
    while (i < lines.length) {
      const line = lines[i], text = line.trim(), title = feedbackHeading(line);
      if (feedbackSection(line) || (VOCAB_HEAD.test(line) && !NOT_VOCAB_HEAD.test(line) && (line.replace(/[^\w\u4e00-\u9fff]/g, '').length <= 12 || LIST_INTRO.test(line)) && !WORD_LINE.test(stripIpa(line)))) { inside = true; strict = false; hard = false; }
      else if (/^\s*[【\[][^】\]]+[】\]]\s*[:：]?\s*$/.test(line)) { inside = true; strict = /听写|纠错|结课|作业|语法|错误/.test(line); hard = HARD_META_HEAD.test(line); }
      else if (STRICT_META_SECTION.test(title) || (text && /^课后(?:作业|练习|任务)\s*[:：]?$/.test(title)) || CN_MAJOR_HEAD.test(line)) { inside = true; strict = true; hard = docStrict || HARD_META_HEAD.test(title); }
      else if (SOFT_META_SECTION.test(title)) { inside = false; strict = false; hard = false; }
      else if (!docStrict && !hard && (HOMEWORK_INLINE.test(title) || (BARE_WORD_BEFORE.test(line) && /以下|如下/.test(line)))) { inside = false; strict = false; }
      else if (SECTION_END.test(line) && !strict) inside = false;
      let j = i; while (j < lines.length && isBareListItem(lines[j], j > i)) j++;
      const before = lines.slice(Math.max(0, i - 6), i).reverse().find(x => x.trim()) || '';
      if (!inside && !strict && j - i >= 3 && (i === 0 || !lines[i - 1].trim() || !isBareListItem(lines[i - 1], true))) {
        const blk = lines.slice(i, j);
        const bareCnt = blk.filter(x => isPureBareLine(x) || ELLIPSIS_ZH_PATTERN.test(stripTeacherMarks(x))).length;
        if (bareCnt >= 1 && (bareCnt >= 6 || (BARE_WORD_BEFORE.test(before) && bareCnt >= 1) || (blk.length >= 6 && bareCnt >= 2))) {
          out.push('词汇', ...blk, BARE_END); i = j; continue;
        }
      }
      out.push(line); i++;
    }
    return out;
  }
  function splitMultiItems(line, allowZhFirst = false) {
    const inlineM = /^\s*(?:[-–•·*]\s*)?[\u4e00-\u9fff]{2,10}[:：]\s*([A-Za-z].*)$/.exec(line);
    if (inlineM && inlineM[1].includes('、')) {
      const cparts = inlineM[1].split('、').map(x => x.replace(/(?:等|等等)\s*$/, '').trim());
      if (cparts.length >= 2 && cparts.every(x => WORD_LINE.test(stripIpa(x)))) return cparts;
    }
    if (!line.includes(';') && !line.includes('；')) return [line];
    const parts = []; let depth = 0, start = 0;
    for (let idx = 0; idx < line.length; idx++) {
      const ch = line[idx];
      if ('(（[【'.includes(ch)) depth++;
      else if (')）]】'.includes(ch) && depth > 0) depth--;
      else if ((ch === ';' || ch === '；') && depth === 0) { const s = line.slice(start, idx).trim(); if (s) parts.push(s); start = idx + 1; }
    }
    const tail = line.slice(start).trim(); if (tail) parts.push(tail);
    if (parts.length < 2) return [line];
    const isPair = seg => {
      const s = stripIpa(seg);
      if (/^\s*(?:n|v|vt|vi|adj|adv|j|prep|pp|conj|pron)\.?\s*(?:[\u4e00-\u9fff(（\[【]|$)/.test(s)) return false;
      if (/^\s*[A-Za-z\-]+\s*（(?:单数|复数|过去式|过去分词|现在分词|比较级|最高级|简称|abbr\.?)）\s*$/.test(s)) return false;
      const m = WORD_LINE.exec(s);
      if (m) {
        const wd = m.groups.word.replace(/\s+/g, ' ').replace(/^[\s\-–,.，:：'‘’]+|[\s\-–,.，:：'‘’]+$/g, '');
        if (m.groups.pos || wd.split(' ').length >= 2 || (wlMeaning(m).match(/[\u4e00-\u9fff]/g) || []).length >= 2) return true;
      }
      if (allowZhFirst) {
        const m2 = LABELLED_COLON.exec(s) || LABELLED_HYPHEN.exec(s);
        if (m2 && !NON_WORD_ZH_LABEL.test(m2.groups.zh.trim())) return true;
      }
      return false;
    };
    if (parts.filter(isPair).length >= 2) {
      const merged = [];
      for (const p of parts) {
        if (!isPair(p) && merged.length && /^[A-Za-z]/.test(p) && !/[\u4e00-\u9fff]/.test(p)) merged[merged.length - 1] += ' / ' + p;
        else if (isPair(p)) merged.push(p);
        else return [line];
      }
      return merged;
    }
    return [line];
  }
  function parseFeedback(body, opts = {}) {
    const cleanText = normBody(body);
    const words = []; let parent = null, inVocab = false, strictMeta = false, softMeta = false, inGrammar = false, inEntryQuiz = false, inlineVocabIntro = false;
    let section = '', heading = '', plain = 0, dashed = false;
    const firstNonEmpty = cleanText.split('\n').find(l => l.trim())?.trim() || '';
    if (DOC_META_TITLE.test(firstNonEmpty)) strictMeta = true;
    const add = (item, raw) => {
      item.word = capWord(String(item.word || '').replace(LEADING_I_TYPO, 'I'));
      if (!item.word) return null;
      if (section) {
        const sourceLine = raw.trim().replace(STRIP_MARKS_RE, '').trimEnd().replace(RAW_LINE_I_TYPO, '$1I');
        item.extra = META_PREFIX + JSON.stringify({section, heading, line: sourceLine, word: item.word, pos: item.pos || '', meaning: item.meaning || '', notes: item.extra ? [item.extra] : []});
      }
      words.push(item); return item;
    };
    const itemPrefix = /^\s*(?:(?:(?:\d\uFE0F?\u20E3|\u{1F51F})|\d+[.、)）])\s*|[-–•·*]\s*)/u;
    for (const raw of markBareLists(cleanText.split('\n'))) {
      if (raw === BARE_END) { section = ''; heading = ''; parent = null; inVocab = inlineVocabIntro = false; continue; }
      let line = raw.replace(/\s+$/, '');
      if (!line.trim()) continue;
      const title = feedbackHeading(line), header = feedbackSection(line, inGrammar);
      if (header) { section = header; heading = line.trim(); parent = null; inVocab = section === '词汇' || section === '发音'; strictMeta = softMeta = inGrammar = inEntryQuiz = inlineVocabIntro = false; plain = 0; dashed = false; continue; }
      if (ENTRY_QUIZ_HEAD.test(title)) { inEntryQuiz = true; strictMeta = softMeta = inlineVocabIntro = false; continue; }
      if (inEntryQuiz && NUMBERED.test(line)) { inEntryQuiz = false; strictMeta = true; }
      if (STRICT_META_SECTION.test(title) || /^课后(?:作业|练习|任务)\s*[:：]?$/.test(title) || CN_MAJOR_HEAD.test(line)) { section = ''; heading = ''; parent = null; inVocab = inEntryQuiz = softMeta = inlineVocabIntro = false; strictMeta = true; inGrammar = GRAMMAR_HEAD.test(title); continue; }
      if (SOFT_META_SECTION.test(title)) { section = ''; heading = ''; parent = null; inVocab = inEntryQuiz = strictMeta = inGrammar = inlineVocabIntro = false; softMeta = true; continue; }
      if (/^\s*【[^】]+】\s*$/.test(line)) { section = ''; heading = ''; parent = null; inVocab = inEntryQuiz = inlineVocabIntro = false; strictMeta = /听写|纠错|结课|作业|语法|错误/.test(line); inGrammar = GRAMMAR_HEAD.test(line); continue; }
      if (SECTION_END.test(line) && !(section && /^[A-Za-z]/.test(line.replace(itemPrefix, '').trim()))) { section = ''; heading = ''; parent = null; inVocab = inEntryQuiz = inlineVocabIntro = false; softMeta = true; inGrammar = GRAMMAR_HEAD.test(title); continue; }
      const alnumLen = line.replace(/[^\w\u4e00-\u9fff]/g, '').length;
      if (VOCAB_HEAD.test(line) && !NOT_VOCAB_HEAD.test(line) && (alnumLen <= 12 || LIST_INTRO.test(line)) && !WORD_LINE.test(stripIpa(line))) {
        const isIntro = alnumLen > 12 || /比如|例如|以下|如下|积累/.test(line);
        section = '词汇'; heading = isIntro ? '' : line.trim(); inVocab = true; inlineVocabIntro = isIntro; strictMeta = softMeta = inGrammar = inEntryQuiz = false; plain = 0; dashed = false; continue;
      }   // a heading, or a sentence that introduces a list — not one that merely mentions 单词
      if (inlineVocabIntro) {
        const strippedItem = line.replace(itemPrefix, '').trim();
        if (/^[\u4e00-\u9fff]/.test(strippedItem) && !(LABELLED_COLON.test(strippedItem) || LABELLED_HYPHEN.test(strippedItem))) {
          section = ''; heading = ''; parent = null; inVocab = inlineVocabIntro = false; softMeta = true; continue;
        }
      }
      // "-looking j.看上去…样的" in a list without dash bullets is a suffix, not a bullet: keep its hyphen.
      const suffix = section === '词汇' && plain > 0 && !dashed && /^\s*-[a-z]{2,}/.test(line);
      if (section) { if (/^\s*[-–•·*]/.test(line) && !suffix) dashed = true; else plain++; }
      const entry = section ? line.replace(itemPrefix, '').trim() : line;
      const pieces = (section === '搭配' || section === '词汇' || (!strictMeta && !softMeta)) ? splitMultiItems(entry, section === '搭配' || section === '词汇') : [entry];
      const multi = pieces.length > 1;
      for (const rawPiece of pieces) {
        const piece = section ? rawPiece.replace(itemPrefix, '').trim() : rawPiece.trim();
        const pieceRaw = multi ? rawPiece : raw;
        if (/https?:\/\//i.test(piece) || piece.includes('http')) { parent = null; continue; }
        if ((section === '词汇' || section === '搭配' || section === '用法') && parent && EG_LINE.test(piece)) { appendEntryNote(parent, piece); continue; }
        const labelled = (section === '搭配' || section === '词汇') && (LABELLED_COLON.exec(piece) || LABELLED_HYPHEN.exec(piece));
        if (labelled && !NON_WORD_ZH_LABEL.test(labelled.groups.zh.trim())) {
          const en = labelled.groups.en.trim().replace(/[\s.…；;]+$/, '') || labelled.groups.en.trim();
          if (!/^(?:[A-Z]\d+|C\d+T\d+)/.test(en)) { parent = add({word: en, pos: '', meaning: labelled.groups.zh.trim(), extra: '', wrong: /❌/.test(piece)}, pieceRaw); continue; }
        }
        if (section && /^[A-Za-z]/.test(piece) && !piece.includes('http')) {
          if (section === '用法' && !WORD_LINE.test(stripIpa(piece))) {
            const hasPrefix = itemPrefix.test(pieceRaw);
            const normPiece = piece.replace(LEADING_I_TYPO, 'I');
            const isPattern = /\b(?:sb|sth|oneself|one['’]s|v-ing)\b|\+/i.test(normPiece) || /^[a-z]/.test(normPiece);
            if (parent && !hasPrefix && !isPattern) { appendEntryNote(parent, piece); continue; }
          }
          if (section === '同义替换' || section === '句子背诵' || section === '搭配' || section === '用法') {
            const clean = piece.replace(WRONG, '').replace(/✅|✔️|✔|⭕️?|◯|○/g, '').replace(/\s+/g, ' ').trim().replace(LEADING_I_TYPO, 'I');
            if (section === '句子背诵' && clean.split(' ').filter(Boolean).length < 2 && !/[.?!…\u4e00-\u9fff]/.test(clean)) continue;
            const cut = clean.search(/[（(《〈「『【]*[\u4e00-\u9fff]/);
            let word = cut >= 0 ? clean.slice(0, cut).trim() : clean, meaning = cut >= 0 ? clean.slice(cut) : '', pos = '', extra = '';
            if ((section === '搭配' || section === '用法') && /^(?:或者?|和|及|\+)\s*[A-Za-z+]/.test(meaning)) { word = clean; meaning = ''; }   // "inform sb. of sth.或者that + 句子" is one pattern
            if (section !== '句子背诵') { word = word.replace(/[\s.…:：]+$/, ''); const sp = splitPos(word, '', meaning); word = sp.word; pos = sp.pos || ''; meaning = sp.meaning; extra = sp.extra || ''; }   // whole sentences keep their full stop
            if (word && !PROSE_EVAL_HINT.test(meaning) && !(section === '句子背诵' && HOMEWORK_TASK_HINT.test(meaning))) parent = add({word, pos, meaning, extra, wrong: /❌/.test(piece)}, pieceRaw);
            continue;
          }
        }
        const candidate = stripIpa(piece);
        const loose = inVocab && /^\s*(?:[-–•·*]\s*|\d{1,3}[.、)）]\s*)?(?:[.…]{2,}\s*)?(['‘’ˈˌ]?[A-Za-z].*)$/.exec(candidate);
        if (loose && !(WORD_LINE.test(candidate) && /[\u4e00-\u9fff]/.test(candidate))) {
          // Inside a vocabulary section every English line is a word (same rule as vocab_import.py).
          let text = loose[1].replace(STRIP_MARKS_RE, ' ').trim().replace(LEADING_I_TYPO, 'I');
          if (text.includes('___') || /,\s*[A-Z]\.$/.test(text) || (text.includes('; ') && !/[\u4e00-\u9fff]/.test(text))) continue;
          let egNote = '';
          const egM = !/[\u4e00-\u9fff]/.test(text) ? INLINE_EG.exec(text) : null;
          if (egM && egM.index > 0) { egNote = egM[1].trim(); text = text.slice(0, egM.index).trim(); }
          const cut = text.search(/[（(《〈「『【]*[\u4e00-\u9fff]/);
          let word = cut >= 0 ? text.slice(0, cut) : text.split('=')[0], meaning = cut >= 0 ? text.slice(cut) : (text.includes('=') ? '= ' + text.split('=').slice(1).join('=').trim() : '');
          const isExplicitSentence = section === '词汇' && heading !== '' && heading !== '词汇' && cut < 0 && !text.includes('=')
            && /^['‘’"]?[A-Z]/.test(text) && /[.?!]$/.test(text) && !/[.…]{2,}$/.test(text) && !/\b(?:submit|worksheet|homework|assignment)\b/i.test(text);
          word = word.replace(/\s+/g, ' ').replace(/^[\s\-–,.，:：^]+|[\s\-–,.，:：^]+$/g, '');
          if (!word.replace(/[\s.…]+$/, '').includes('…')) word = word.replace(/[\s.…]+$/, '');
          const maxLoose = isExplicitSentence ? 24 : 8;
          if (isExplicitSentence && word.split(' ').length > 8 && text.endsWith('.')) word += '.';
          if (word && word.split(' ').length <= maxLoose && /[A-Za-z]{2}/.test(word) && !/^(?:[A-Z]\d+|C\d+T\d+)/.test(word)) {
            const sp = splitPos(word, '', meaning.replace(WRONG, '').replace(/✅|✔️|✔|⭕️?|◯|○/g, '').trim());
            if (section === '发音' && !sp.pos && !sp.meaning.includes('=') && /^[\u4e00-\u9fff]$/.test(sp.meaning)) sp.meaning = '';
            const extra = [sp.extra || '', egNote].filter(Boolean).join('\n');
            parent = add({word: (suffix ? '-' : '') + sp.word, pos: sp.pos || '', meaning: sp.meaning, extra, wrong: /❌/.test(piece)}, pieceRaw);
          }
          continue;
        }
        if (candidate.includes('http') || candidate.length > 160) { parent = null; continue; }
        const m = WORD_LINE.exec(candidate);
        if (!m) { if (!SUB_LINE.test(candidate)) parent = null; continue; }
        const word = m.groups.word.replace(/\s*\^\s*/g, ' ').replace(/\s+/g, ' ').replace(/^[\s\-–,.，:：'‘’]+|[\s\-–,.，:：'‘’]+$/g, '').replace(LEADING_I_TYPO, 'I');
        const maxWords = (section === '搭配' || section === '用法' || (section === '词汇' && heading !== '' && heading !== '词汇')) ? 20 : (section || inVocab) ? 8 : 7;
        if (!word || word.split(' ').length > maxWords || !/[A-Za-z]{2}/.test(word) || /^(?:[A-Z]\d+|C\d+T\d+)/.test(word)) continue;
        const meaning = wlMeaning(m).replace(WRONG, '').replace(/✅|✔️|✔|⭕️?|◯|○/g, '').replace(/\s+/g, ' ').replace(/^[\s;；,，]+|[\s;；,，]+$/g, '');
        if (!meaning || !/[\u4e00-\u9fff]/.test(meaning)) continue;
        const wrong = [...piece.matchAll(WRONG)].length > 0;
        const split = splitPos(word, m.groups.pos || '', meaning);
        const multiPos = splitSecondPos(split.pos, split.meaning);   // "特点 v.以…为特点" or "姿势；v 打手势"
        split.pos = multiPos.pos;
        split.meaning = multiPos.meaning;
        if (PROSE_EVAL_HINT.test(split.meaning)) continue;
        if (section === '发音' && !split.pos && !split.meaning.includes('=') && /^[\u4e00-\u9fff]$/.test(split.meaning)) split.meaning = '';
        if (!section && !inVocab && !split.pos) {
          if (strictMeta) continue;
          const cjkLen = (split.meaning.match(/[\u4e00-\u9fff]/g) || []).length;
          const isExplain = /^(?:表示|相当于|意思是|可[以]?理解|区分|注意)/.test(split.meaning);
          if ((/^[A-Z]{2,5}$/.test(split.word) && cjkLen >= 6) || (!isExplain && (/。/.test(split.meaning) || (cjkLen >= 20 && !split.meaning.includes('；') && !split.meaning.includes(';')))) || (cjkLen >= 14 && /[。！!?]$/.test(split.meaning))) continue;
        }
        if (suffix) split.word = '-' + split.word;
        const item = {...split, wrong};
        parent = add(item, pieceRaw);
      }
    }
    const unique = new Map();
    words.forEach(item => {
      const key = entryKey(item), old = unique.get(key);
      if (!old) { unique.set(key, item); return; }
      const prevMeaning = old.meaning, prevPos = old.pos;
      old.meaning = mergeSameSectionMeaning(old.pos, old.meaning, item.pos, item.meaning);
      old.pos = mergePos(old.pos, item.pos);
      const meaningOrPosChanged = old.meaning !== prevMeaning || old.pos !== prevPos;
      const oldMeta = entryMeta(old), nextMeta = entryMeta(item);
      const candidates = [];
      if (nextMeta) candidates.push(...(nextMeta.notes || []));
      else if (item.extra) candidates.push(item.extra);
      if (oldMeta) {
        if (meaningOrPosChanged) oldMeta.line = '';
        oldMeta.meaning = old.meaning || '';
        oldMeta.pos = old.pos || '';
        const seenNotes = new Set(oldMeta.notes.map(normCopyCmp));
        seenNotes.add(normCopyCmp((oldMeta.heading ? oldMeta.heading + '\n' + oldMeta.line : oldMeta.line).trim()));
        seenNotes.add(normCopyCmp(oldMeta.line));
        for (const cn of candidates) {
          const nc = normCopyCmp(cn);
          if (nc && !seenNotes.has(nc)) { oldMeta.notes.push(cn); seenNotes.add(nc); }
        }
        old.extra = META_PREFIX + JSON.stringify(oldMeta);
      } else {
        let existingExtra = normCopyCmp(old.extra);
        for (const cn of candidates) {
          const nc = normCopyCmp(cn);
          if (nc && !existingExtra.includes(nc)) { appendEntryNote(old, cn); existingExtra = normCopyCmp(old.extra); }
        }
      }
      old.wrong = old.wrong || item.wrong;
    });
    return [...unique.values()];
  }
  const PASTE_QUIZ_HEADER_RE = /(?:抽背情况|默写情况|单词抽背)(?:\s*[👇⬇️:：]*)?$/u;
  const PASTE_SUMMARY_RE = /^共\s*\d+\s*项(?:[:：].*)?$/;
  const PASTE_WRONG_LEAD_RE = /^(\s*(?:(?:\d\uFE0F?\u20E3|\d+[.、)）])\s*|[-–•·*]\s*)?)(❌|✖️?|✗|✘|⭕️?|◯|○)\s*(.+)$/u;
  const PASTE_WRONG_INLINE_RE = /^(.*?)(❌|✖️?|✗|✘|⭕️?|◯|○)(.*)$/u;
  const PASTE_WRONG_TAIL_X_RE = /^(.*?[^\d\s])\s*×\s*$/u;
  const PASTE_RIGHT_MARK_RE = /✅|✔️?|☑️|✓/u;
  const PASTE_RIGHT_STRIP_RE = /✅|✔️?|☑️|✓/gu;
  const PASTE_ALL_MARKS_RE = /❌|✖️?|✗|✘|⭕️?|◯|○|✅|✔️?|☑️|✓/gu;
  const PASTE_WRONG_REASON_LEAD_RE = /^(?:[（(]\s*(?:拼写?|意思?|发音|音|词性)(?:\s*[、,，+/＋]\s*(?:拼写?|意思?|发音|音|词性))*\s*[）)]|(?:拼写?|意思?|发音|音|词性)(?=$|[\s,，、;；+/＋(（]))+/;
  function extractPastedLineMark(rawLine) {
    const line = String(rawLine || '').trim();
    if (!line) return {cleaned: '', mark: 'unmarked', markSymbol: '', note: ''};
    const normWrongSym = s => (/^[⭕◯○]/u.test(s) ? '⭕' : '❌');
    const cleanTrailingNote = rawAfter => {
      let s = String(rawAfter || '').replace(PASTE_ALL_MARKS_RE, ' ').trim();
      let prev = '';
      while (s && s !== prev) {
        prev = s;
        s = s.replace(PASTE_WRONG_REASON_LEAD_RE, '').replace(/^[\s:：,，;；\-–—/]+/, '').trim();
      }
      return s;
    };
    const leadWrong = PASTE_WRONG_LEAD_RE.exec(line);
    if (leadWrong) {
      const sym = normWrongSym(leadWrong[2]);
      let rest = leadWrong[3].trim();
      let note = '';
      const inner = PASTE_WRONG_INLINE_RE.exec(rest);
      if (inner && inner[1].trim()) {
        rest = inner[1].trim();
        note = cleanTrailingNote(inner[3]);
      }
      const cleaned = ((leadWrong[1] || '') + rest.replace(PASTE_ALL_MARKS_RE, ' ')).replace(/\s+/g, ' ').trim();
      return {cleaned, mark: 'wrong', markSymbol: sym, note};
    }
    const inlineWrong = PASTE_WRONG_INLINE_RE.exec(line);
    if (inlineWrong) {
      const sym = normWrongSym(inlineWrong[2]);
      const before = inlineWrong[1].replace(PASTE_ALL_MARKS_RE, ' ').replace(/\s+/g, ' ').trim();
      const note = cleanTrailingNote(inlineWrong[3]);
      return {cleaned: before, mark: 'wrong', markSymbol: sym, note};
    }
    const tailX = PASTE_WRONG_TAIL_X_RE.exec(line);
    if (tailX) {
      return {cleaned: tailX[1].replace(PASTE_ALL_MARKS_RE, ' ').replace(/\s+/g, ' ').trim(), mark: 'wrong', markSymbol: '❌', note: ''};
    }
    if (PASTE_RIGHT_MARK_RE.test(line)) {
      const cleaned = line.replace(PASTE_RIGHT_STRIP_RE, ' ').replace(/\s+/g, ' ').trim();
      return {cleaned, mark: 'right', markSymbol: '✅', note: ''};
    }
    return {cleaned: line, mark: 'unmarked', markSymbol: '', note: ''};
  }
  function parsePastedVocab(rawText) {
    const cleanText = normBody(rawText);
    const rawLines = cleanText.split('\n');
    const items = [];
    let activeHeading = '';
    const attachNote = (it, noteText) => {
      if (!noteText) return it;
      const m = entryMeta(it);
      if (m) {
        const seen = new Set((m.notes || []).map(normCopyCmp));
        if (!seen.has(normCopyCmp(noteText))) m.notes.push(noteText);
        return {...it, extra: META_PREFIX + JSON.stringify(m)};
      }
      const cur = String(it.extra || '').trim();
      if (!cur) return {...it, extra: noteText};
      if (normCopyCmp(cur).includes(normCopyCmp(noteText))) return it;
      return {...it, extra: cur + '\n' + noteText};
    };
    const stripSyntheticPasteMeta = (it, isSynthetic) => {
      if (!isSynthetic) return it;
      const m = entryMeta(it);
      if (!m) return it;
      return {...it, extra: (m.notes || []).join('\n')};
    };
    const parseSingleBlock = (blockText, headingLine, fallbackClean) => {
      const isSynthetic = !headingLine;
      const effectiveHeading = headingLine || '词汇补充';
      let out = parseFeedback(effectiveHeading + '\n' + blockText, {allowPronunciation: true})
        .map(w => stripSyntheticPasteMeta(w, isSynthetic));
      if (!out.length && fallbackClean) {
        const t = fallbackClean.replace(ITEM_PREFIX_RE, '').trim();
        if (t && !/https?:\/\//i.test(t) && !t.includes('http') && /[A-Za-z]/.test(t) && !/^[\u4e00-\u9fff]/.test(t)) {
          const cut = t.search(/[\u4e00-\u9fff]/);
          const w = capWord(cut >= 0 ? t.slice(0, cut).trim() : t);
          const m = cut >= 0 ? t.slice(cut).trim() : '';
          if (w && /[A-Za-z]/.test(w) && (!m || !PROSE_EVAL_HINT.test(m))) {
            const item = {word: w, pos: '', meaning: m, extra: ''};
            if (!isSynthetic) {
              const sec = feedbackSection(effectiveHeading) || '词汇';
              item.extra = META_PREFIX + JSON.stringify({section: sec, heading: effectiveHeading, line: t, word: w, pos: '', meaning: m, notes: []});
            }
            out = [item];
          }
        }
      }
      return out;
    };
    let i = 0;
    while (i < rawLines.length) {
      const trimmed = rawLines[i].trim();
      i++;
      if (!trimmed) continue;
      if (PASTE_QUIZ_HEADER_RE.test(trimmed) || PASTE_SUMMARY_RE.test(trimmed)) continue;
      if (/https?:\/\//i.test(trimmed) || trimmed.includes('http')) continue;
      const title = feedbackHeading(trimmed);
      const secHeader = feedbackSection(trimmed);
      if (secHeader) { activeHeading = trimmed; continue; }
      const alnumLen = trimmed.replace(/[^\w\u4e00-\u9fff]/g, '').length;
      if (VOCAB_HEAD.test(trimmed) && !NOT_VOCAB_HEAD.test(trimmed) && (alnumLen <= 12 || LIST_INTRO.test(trimmed)) && !WORD_LINE.test(stripIpa(trimmed))) {
        activeHeading = alnumLen > 12 || /比如|例如|以下|如下|积累/.test(trimmed) ? '' : trimmed;
        continue;
      }
      if (/^\s*【[^】]+】\s*$/.test(trimmed)) { activeHeading = ''; continue; }
      if (STRICT_META_SECTION.test(title) || SOFT_META_SECTION.test(title) || (SECTION_END.test(trimmed) && !/^[A-Za-z]/.test(trimmed.replace(ITEM_PREFIX_RE, '').trim()))) {
        continue;
      }
      const egLines = [];
      while (i < rawLines.length) {
        const nextTrim = rawLines[i].trim();
        if (nextTrim && EG_LINE.test(nextTrim.replace(ITEM_PREFIX_RE, '').trim())) {
          egLines.push(nextTrim);
          i++;
        } else break;
      }
      const pieces = splitMultiItems(trimmed, true);
      for (const piece of pieces) {
        const {cleaned, mark, markSymbol, note} = extractPastedLineMark(piece);
        if (!cleaned) continue;
        const block = egLines.length ? cleaned + '\n' + egLines.join('\n') : cleaned;
        const parsedList = parseSingleBlock(block, activeHeading, cleaned);
        for (const p of parsedList) {
          let enriched = attachNote(p, note);
          if (mark === 'wrong') enriched = {...enriched, wrong: true};
          items.push({item: enriched, mark, markSymbol, note, raw: piece});
        }
      }
    }
    const counts = {
      total: items.length,
      wrong: items.filter(x => x.mark === 'wrong').length,
      right: items.filter(x => x.mark === 'right').length,
      unmarked: items.filter(x => x.mark === 'unmarked').length,
    };
    const hasMarks = counts.wrong > 0 || counts.right > 0;
    let defaultMode = 'all';
    if (counts.wrong > 0) defaultMode = 'wrong';
    else if (counts.right > 0 && counts.unmarked > 0) defaultMode = 'unmarked';
    return {items, counts, hasMarks, defaultMode};
  }

  // ---------- Store: owner cloud tables, or local preview data on this computer only ----------
  const client = () => globalThis.wayonSupabaseClient?.client || null;
  const isLocal = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  let mode = 'pending', preview = null, index = null, activeOwner = null;
  const bodies = new Map(), vocabCache = new Map(), listCache = new Map();
  const capMap = (m, limit) => { while (m.size > limit) m.delete(m.keys().next().value); };
  async function ready() {
    if (mode === 'cloud' || mode === 'preview') return mode;
    const c = client();
    if (c) { try { const {data} = await vocabDeadline(c.auth.getSession()); if (data?.session) { activeOwner = data.session.user.id; setTimeout(() => void flushVocabBackups(activeOwner), 0); return (mode = 'cloud'); } } catch {} }
    if (isLocal) {
      try { const r = await fetch('./vocab-preview-local.json', {cache: 'no-store'}); if (r.ok) { preview = await r.json(); preview.lists = {}; preview.reviews = []; activeOwner = 'preview'; return (mode = 'preview'); } } catch {}
    }
    return (mode = c ? 'signedout' : 'none');
  }
  function cloudDeadline(work, ms) {
    const limitMs = Number(globalThis.__wayonCloudTimeoutMs) > 0 ? Number(globalThis.__wayonCloudTimeoutMs) : (ms || 12000);
    return new Promise((resolve, reject) => {
      let settled = false, armed = false;
      const startedAt = Date.now();
      const timer = setTimeout(() => {
        if (!armed || settled) return;
        if (limitMs >= 1000 && Date.now() - startedAt < limitMs * 0.5) return;
        settled = true;
        reject(new Error('云端连接超时，请点击重试'));
      }, limitMs);
      armed = true;
      if (typeof timer === 'object' && timer?.unref) timer.unref();
      Promise.resolve().then(work).then(
        v => { if (!settled) { settled = true; clearTimeout(timer); resolve(v); } },
        e => { if (!settled) { settled = true; clearTimeout(timer); reject(e); } }
      );
    });
  }
  async function cloudRetry(work, ms) {
    try { return await cloudDeadline(work, ms); }
    catch { return await cloudDeadline(work, ms); }
  }
  async function pageRange(build, from) {
    return cloudRetry(async () => {
      const res = await build().range(from, from + 999);
      if (res?.error) throw res.error;
      return res || {data: []};
    });
  }
  async function pageAll(build, opts) {
    const first = await pageRange(build, 0);
    const firstData = Array.isArray(first.data) ? first.data : [];
    const out = [...firstData];
    if (firstData.length < 1000) return out;
    if (opts?.parallel && typeof first.count === 'number' && first.count > 1000) {
      const offsets = [];
      for (let from = 1000; from < first.count; from += 1000) offsets.push(from);
      for (let i = 0; i < offsets.length; i += 5) {
        const batch = offsets.slice(i, i + 5);
        const pages = await Promise.all(batch.map(off => pageRange(build, off)));
        for (const p of pages) { if (Array.isArray(p.data)) out.push(...p.data); }
      }
      return out;
    }
    for (let from = 1000; ; from += 1000) {
      const res = await pageRange(build, from);
      const data = Array.isArray(res.data) ? res.data : [];
      out.push(...data);
      if (data.length < 1000) return out;
    }
  }
  let lessonIndexLoading = null;
  async function lessonIndex(force) {
    if (index && !force) { await loadIgnored(); await loadKinds(); return index; }
    if (mode !== 'cloud') {
      await loadIgnored(!!force); await loadKinds(!!force);
      if (mode === 'preview') index = preview.lessons.filter(l => !l.archived_at).map(({body, ...rest}) => rest);
      return index;
    }
    if (lessonIndexLoading && !force) return lessonIndexLoading;
    const p = (async () => {
      try {
        await Promise.all([loadIgnored(!!force), loadKinds(!!force)]);
        const rows = await pageAll(() => client().from('wayon_lessons').select('id,learner,subject,lesson_date,title,origin,created_at,lesson_code,fixed_no,saas_schedule_id,saas_course_tag', {count: 'exact'}).is('archived_at', null).order('lesson_date', {ascending: false, nullsFirst: false}).order('id', {ascending: true}), {parallel: true});
        if (mode === 'cloud') index = rows;
        return rows;
      } finally {
        if (lessonIndexLoading === p) lessonIndexLoading = null;
      }
    })();
    lessonIndexLoading = p;
    return p;
  }
  const lessonBodyInFlight = new Map();
  async function lessonBody(id) {
    if (bodies.has(id)) return bodies.get(id);
    if (lessonBodyInFlight.has(id)) return lessonBodyInFlight.get(id);
    const p = (async () => {
      let body = '';
      let custom = null;
      if (mode === 'preview') { const l = preview.lessons.find(x => x.id === id); body = l?.body || ''; custom = l?.words || null; }
      else { const {data, error} = await client().from('wayon_lessons').select('body,words').eq('id', id).single(); if (error) throw error; body = data.body; custom = data.words; }
      bodies.set(id, body); capMap(bodies, 80); customWords.set(id, Array.isArray(custom) ? custom : null); capMap(customWords, 80); return body;
    })();
    lessonBodyInFlight.set(id, p);
    try { return await p; }
    finally { if (lessonBodyInFlight.get(id) === p) lessonBodyInFlight.delete(id); }
  }
  // A lesson's words: the list you edited by hand if there is one, otherwise what the parser finds in its text.
  const customWords = new Map();
  function mergeCustomWords(custom, parsed) {
    if (!custom) return parsed;
    const byEntry = new Map(), byWord = new Map();
    for (const w of parsed) {
      const ek = entryKey(w), wk = wordKey(w.word);
      if (ek && !byEntry.has(ek)) byEntry.set(ek, w);
      if (wk && !byWord.has(wk)) byWord.set(wk, w);
    }
    return custom.map(w => ({...w, extra: w.extra || byEntry.get(entryKey(w))?.extra || byWord.get(wordKey(w.word))?.extra || ''}));
  }
  async function lessonWords(id) {
    const body = await lessonBody(id);
    return mergeCustomWords(customWords.get(id), parseFeedback(body));
  }
  // Database rows have no word-position field. Recover each lesson's order from
  // its feedback (or edited word list), keeping other lessons and free words in place.
  // A word saved under an older reading of the same feedback line ("repair v/" from "repair v/ 修复") is the same word.
  // Only rows nobody has edited by hand follow the new reading; the library row keeps its id and review history.
  const sourceLine = r => { const m = entryMeta(r); return m && m.line && m.word === r.word ? m.line : null; };
  const isUneditedFrom = (stored, fresh) => {
    const sm = entryMeta(stored), fm = entryMeta(fresh);
    return !!(sm && fm && sm.line && sm.line === fm.line && sm.word === stored.word && sm.pos === (stored.pos || '') && sm.meaning === (stored.meaning || ''));
  };
  const reread = w => ({word: w.word, pos: w.pos || '', meaning: w.meaning || '', extra: w.extra || ''});
  const healed = new Set();
  function healVocab(id, w) {
    if (!id || healed.has(id)) return;
    healed.add(id);
    updateVocab(id, {word: capWord(w.word), pos: w.pos || null, meaning: w.meaning || '', extra: w.extra || null}).catch(() => {});   // the new spelling may already be another row: then leave both
  }
  const linesOf = words => { const m = new Map(); words.forEach(w => { const line = entryMeta(w)?.line; if (line && !m.has(line)) m.set(line, w); }); return m; };
  async function feedbackOrder(items) {
    const groups = new Map();
    for (const item of items) {
      if (!item.lesson_id || !(index || []).some(l => l.id === item.lesson_id)) continue;
      if (!groups.has(item.lesson_id)) groups.set(item.lesson_id, []);
      groups.get(item.lesson_id).push(item);
    }
    const ordered = new Map(await Promise.all([...groups].map(async ([id, rows]) => {
      const ranks = new Map(), byKey = new Map(), ranksByWord = new Map(), byWord = new Map();
      const words = await lessonWords(id), byLine = linesOf(words), wordCounts = new Map();
      const hasCustom = Boolean(customWords.get(id));
      words.forEach((w, i) => {
        const ek = entryKey(w), wk = wordKey(w.word);
        if (ek && !ranks.has(ek)) { ranks.set(ek, i); byKey.set(ek, w); }
        if (wk) {
          wordCounts.set(wk, (wordCounts.get(wk) || 0) + 1);
          if (!ranksByWord.has(wk)) { ranksByWord.set(wk, i); byWord.set(wk, w); }
        }
      });
      const rankOf = x => {
        const ek = entryKey(x);
        if (ranks.has(ek)) return ranks.get(ek);
        return ranksByWord.get(wordKey(x.word)) ?? Infinity;
      };
      rows.forEach(it => {
        const ek = entryKey(it), wk = wordKey(it.word);
        const fresh = byKey.get(ek) || (!entryMeta(it) ? byWord.get(wk) : null) || (wordCounts.get(wk) === 1 ? byWord.get(wk) : null);
        if (fresh) {
          const changed = it.word !== fresh.word || (it.pos || '') !== (fresh.pos || '') || (it.meaning || '') !== (fresh.meaning || '') || (it.extra || '') !== (fresh.extra || '');
          if (changed && (hasCustom || isUneditedFrom(it, fresh))) {
            Object.assign(it, reread(fresh));
            if ((wordCounts.get(wk) || 0) <= 1 || byWord.get(wk) === fresh) healVocab(it.vocab_id, fresh);
          }
          return;
        }
        const line = sourceLine(it), w = line && byLine.get(line);
        if (!w || rows.some(o => o !== it && entryKey(o) === entryKey(w))) return;
        Object.assign(it, reread(w));
        if ((wordCounts.get(wordKey(w.word)) || 0) <= 1 || byWord.get(wordKey(w.word)) === w) healVocab(it.vocab_id, w);
      });
      return [id, rows.slice().sort((a, b) => rankOf(a) - rankOf(b))];
    })));
    const offsets = new Map();
    return items.map(item => {
      if (!ordered.has(item.lesson_id)) return item;
      const offset = offsets.get(item.lesson_id) || 0;
      offsets.set(item.lesson_id, offset + 1);
      return ordered.get(item.lesson_id)[offset];
    });
  }
  async function rowsForLesson(lesson, lib) {
    const ownWords = new Map(lib.filter(r => r.learner === lesson.learner).map(r => [wordKey(r.word), r]));
    const words = dedupeEditedWords(await lessonWords(lesson.id)), keys = new Set(words.map(w => wordKey(w.word)));
    const stale = linesOf(lib.filter(r => r.learner === lesson.learner && !keys.has(wordKey(r.word)) && sourceLine(r)));
    // When a word appears in 2+ sections of one lesson, bind the single wayon_vocab row to the section-matching
    // (or first) occurrence and give secondary occurrences distinct row IDs that still reference vocab_id.
    const primaryIdxByWord = new Map();
    words.forEach((w, i) => {
      const wk = wordKey(w.word);
      if (!wk) return;
      const stored = ownWords.get(wk);
      if (!primaryIdxByWord.has(wk)) primaryIdxByWord.set(wk, i);
      else if (stored && entrySectionKey(w) === entrySectionKey(stored) && entrySectionKey(words[primaryIdxByWord.get(wk)]) !== entrySectionKey(stored)) {
        primaryIdxByWord.set(wk, i);
      }
    });
    return words.map((w, i) => {
      const wk = wordKey(w.word), ek = entryKey(w);
      let stored = ownWords.get(wk);
      const isPrimary = primaryIdxByWord.get(wk) === i;
      const line = !stored && entryMeta(w)?.line, old = line && stale.get(line);
      if (old) { stale.delete(line); Object.assign(old, reread(w), {pos: w.pos || null}); healVocab(old.id, w); stored = old; }
      else if (stored && isPrimary && isUneditedFrom(stored, w) && (stored.word !== w.word || (stored.pos || '') !== (w.pos || '') || (stored.meaning || '') !== (w.meaning || '') || (stored.extra || '') !== (w.extra || ''))) {
        Object.assign(stored, reread(w), {pos: w.pos || null}); healVocab(stored.id, w);
      }
      const rowId = stored
        ? (isPrimary ? stored.id : (stored.id + '::' + entrySectionKey(w)))
        : (isPrimary ? ('pending:' + lesson.id + ':' + wk) : ('pending:' + lesson.id + ':' + wk + '::' + entrySectionKey(w)));
      return {...stored, ...w, id: rowId, vocab_id: stored?.id || null, learner: lesson.learner,
        lesson_id: lesson.id, lesson_date: lesson.lesson_date, subject: lesson.subject, _pending: !stored};
    });
  }
  const slimWords = ws => ws.map(w => ({word: w.word, pos: w.pos || '', meaning: w.meaning || '', extra: w.extra || ''}));
  async function insertOrReuseVocabRows(learner, rows) {
    if (!rows.length) return [];
    const uniqueRows = [], seenKeys = new Set();
    for (const r of rows) {
      const k = wordKey(r.word);
      if (!k || seenKeys.has(k)) continue;
      seenKeys.add(k);
      uniqueRows.push(r);
    }
    if (mode === 'preview') {
      const resolvedByKey = new Map();
      for (const row of uniqueRows) {
        const k = wordKey(row.word);
        const existing = preview.words.find(w => w.learner === learner && wordKey(w.word) === k);
        if (existing) {
          if (existing.archived) Object.assign(existing, {archived: false, pos: row.pos ?? existing.pos, meaning: row.meaning || existing.meaning, extra: row.extra ?? existing.extra});
          resolvedByKey.set(k, existing);
        } else { preview.words.push(row); resolvedByKey.set(k, row); }
      }
      return rows.map(r => resolvedByKey.get(wordKey(r.word)) || r);
    }
    const {error} = await client().from('wayon_vocab').insert(uniqueRows);
    if (!error) {
      const byK = new Map(uniqueRows.map(r => [wordKey(r.word), r]));
      return rows.map(r => byK.get(wordKey(r.word)) || r);
    }
    if (!isDuplicatePgError(error)) throw error;
    let allForLearner = null;
    const findExisting = async k => {
      if (!allForLearner) {
        const list = await pageAll(() => client().from('wayon_vocab').select('id,learner,word,archived').eq('learner', learner).order('id', {ascending: true}));
        allForLearner = new Map(list.map(r => [wordKey(r.word), r]));
      }
      return allForLearner.get(k) || null;
    };
    const resolvedByKey = new Map();
    for (const row of uniqueRows) {
      const k = wordKey(row.word);
      const {error: oneErr} = await client().from('wayon_vocab').insert(row);
      if (!oneErr) { resolvedByKey.set(k, row); continue; }
      if (!isDuplicatePgError(oneErr)) throw oneErr;
      const existing = await findExisting(k);
      if (!existing) throw oneErr;
      if (existing.archived) {
        const {error: unErr} = await client().from('wayon_vocab').update({
          archived: false, pos: row.pos, meaning: row.meaning, extra: row.extra,
          subject: row.subject, lesson_id: row.lesson_id, lesson_date: row.lesson_date
        }).eq('id', existing.id);
        if (unErr) throw unErr;
        existing.archived = false;
      }
      resolvedByKey.set(k, {...row, id: existing.id});
    }
    return rows.map(r => resolvedByKey.get(wordKey(r.word)) || r);
  }
  // Newly recognized sections in an old feedback are inserted only after an explicit
  // selection action. Re-read before inserting so an uncertain prior save is reused.
  async function materializeItems(items) {
    const learners = [...new Set(items.filter(it => it._pending && it.learner).map(it => it.learner))];
    for (const learner of learners) {
      dropVocabCache(learner);
      const lib = await vocabFor([learner]), byWord = new Map(lib.map(r => [wordKey(r.word), r])), fresh = [];
      for (const it of items.filter(x => x._pending && x.learner === learner)) {
        it.word = capWord(it.word);
        const k = wordKey(it.word);
        if (!k || byWord.has(k)) continue;
        const row = {id: uuid(), learner, word: it.word, pos: it.pos || null, meaning: it.meaning || '', extra: it.extra || null,
          subject: it.subject || null, lesson_id: it.lesson_id || null, lesson_date: it.lesson_date || today(),
          box: 0, wrong_count: 0, right_count: 0, archived: false};
        byWord.set(k, row); fresh.push(row);
      }
      if (fresh.length) {
        try {
          const resolved = await insertOrReuseVocabRows(learner, fresh);
          resolved.forEach(r => byWord.set(wordKey(r.word), r));
        } catch (err) { dropVocabCache(learner); throw err; }
      }
      items.filter(x => x._pending && x.learner === learner).forEach(it => {
        const hit = byWord.get(wordKey(it.word));
        if (hit) { it.vocab_id = hit.id; delete it._pending; }
      });
      dropVocabCache(learner);
    }
  }
  let allVocabCache = null, allVocabLoading = null;
  async function loadAllVocab(force = false) {
    if (allVocabCache && !force) return allVocabCache;
    if (mode !== 'cloud') {
      const rows = mode === 'preview' ? (preview?.words || []).filter(w => !w.archived) : [];
      allVocabCache = rows;
      return rows;
    }
    if (allVocabLoading && !force) return allVocabLoading;
    const p = (async () => {
      try {
        const rows = await pageAll(() => client().from('wayon_vocab').select('id,learner,word,pos,meaning,extra,subject,lesson_id,lesson_date,box,right_count,wrong_count,last_result,last_quizzed_at,due_date,archived', {count: 'exact'}).eq('archived', false).order('lesson_date', {ascending: false, nullsFirst: false}).order('id', {ascending: true}), {parallel: true});
        if (mode === 'cloud') allVocabCache = rows;
        return rows;
      } finally {
        if (allVocabLoading === p) allVocabLoading = null;
      }
    })();
    allVocabLoading = p;
    return p;
  }
  async function vocabFor(learners) {
    const key = [...learners].sort().join('|');
    if (vocabCache.has(key)) return vocabCache.get(key);
    let rows;
    if (mode === 'preview') rows = preview.words.filter(w => !w.archived && learners.includes(w.learner));
    else rows = learners.length ? await pageAll(() => client().from('wayon_vocab').select('*', {count: 'exact'}).in('learner', learners).eq('archived', false).order('lesson_date', {ascending: false, nullsFirst: false}).order('id', {ascending: true}), {parallel: true}) : [];
    vocabCache.set(key, rows); capMap(vocabCache, 30); return rows;
  }
  const dropVocabCache = learner => { allVocabCache = null; allVocabLoading = null; for (const k of [...vocabCache.keys()]) if (!learner || k.split('|').includes(learner)) vocabCache.delete(k); };
  let allMountsCache = null, allMountsLoading = null;
  const dropMountsCache = () => { allMountsCache = null; allMountsLoading = null; };
  async function loadAllLessonMounts(force = false) {
    if (allMountsCache && !force) return allMountsCache;
    if (mode !== 'cloud') {
      const rows = mode === 'preview'
        ? (Array.isArray(preview?.mounts) ? preview.mounts.filter(m => m && !m.archived_at) : [])
        : [];
      allMountsCache = rows;
      return rows;
    }
    if (allMountsLoading && !force) return allMountsLoading;
    const p = (async () => {
      try {
        const c = client();
        if (!c || typeof c.from !== 'function') return [];
        const rows = await pageAll(() => c.from('wayon_lesson_mounts').select('id,lesson_id,lesson_code,learner,subject,lesson_date,mount_type,title,items,status,archived_at,created_at,updated_at', {count: 'exact'}).is('archived_at', null).order('lesson_date', {ascending: false, nullsFirst: false}).order('id', {ascending: true}), {parallel: true});
        if (mode === 'cloud') allMountsCache = rows;
        return rows;
      } catch (err) {
        if (err?.message === 'REQUEST_TIMEOUT') throw err;
        return [];
      } finally {
        if (allMountsLoading === p) allMountsLoading = null;
      }
    })();
    allMountsLoading = p;
    return p;
  }
  // New words for a learner's library: one row per word (the database key is lower(trim(word)) per learner, archived
  // rows included). Duplicates inside the list or against active rows are skipped; when reviveArchived is set,
  // previously archived rows re-introduced by a saved/edited lesson are restored cleanly with updated metadata.
  async function insertNewWords(learner, words, base, opts = {}) {
    const reviveArchived = Boolean(opts?.reviveArchived);
    const activeKeys = new Set();
    const archivedByKey = new Map();
    if (mode === 'preview') {
      for (const w of preview.words) {
        if (w.learner !== learner) continue;
        const k = wordKey(w.word);
        if (!k) continue;
        if (w.archived) { if (!archivedByKey.has(k)) archivedByKey.set(k, w); }
        else activeKeys.add(k);
      }
    } else {
      const existing = await vocabFor([learner]);
      existing.forEach(w => activeKeys.add(wordKey(w.word)));
      if (mode === 'cloud') {
        try {
          const all = await pageAll(() => client().from('wayon_vocab').select('id,word,archived').eq('learner', learner).order('id', {ascending: true}));
          for (const w of all) {
            const k = wordKey(w.word);
            if (!k) continue;
            if (w.archived) { if (!archivedByKey.has(k)) archivedByKey.set(k, w); }
            else activeKeys.add(k);
          }
        } catch {}
      }
    }
    const fresh = [];
    const toRevive = [];
    const batchTs = Date.now();
    let seq = 0;
    for (const w of words) {
      const capped = capWord(w.word), k = wordKey(capped);
      if (!k || activeKeys.has(k)) continue;
      if (archivedByKey.has(k)) {
        if (reviveArchived) {
          activeKeys.add(k);
          toRevive.push({
            row: archivedByKey.get(k),
            patch: {archived: false, word: capped, pos: w.pos || null, meaning: w.meaning || '', extra: w.extra || null, ...base},
          });
        }
        continue;
      }
      activeKeys.add(k);
      fresh.push({id: orderedUuid(seq++, batchTs), learner, word: capped, pos: w.pos || null, meaning: w.meaning || '', extra: w.extra || null, ...base,
        wrong_count: w.wrong ? 1 : 0, last_result: w.wrong ? 'wrong' : null, box: 0, due_date: null, right_count: 0, archived: false});
    }
    let added = 0;
    if (mode === 'preview') {
      for (const {row, patch} of toRevive) { Object.assign(row, patch); added++; }
      preview.words.push(...fresh);
      return added + fresh.length;
    }
    for (const {row, patch} of toRevive) {
      const {error} = await client().from('wayon_vocab').update(patch).eq('id', row.id);
      if (error) throw error;
      added++;
    }
    for (let i = 0; i < fresh.length; i += 500) {
      const chunk = fresh.slice(i, i + 500), {error} = await client().from('wayon_vocab').insert(chunk);
      if (!error) { added += chunk.length; continue; }
      if (!isDuplicatePgError(error)) throw error;
      for (const one of chunk) { const {error: e} = await client().from('wayon_vocab').insert(one); if (!e) added++; else if (!isDuplicatePgError(e)) throw e; }   // someone else added it meanwhile
    }
    return added;
  }
  async function saveLesson(lesson, words, custom) {
    const body = lesson.body, sha = await sha256(body);
    const existingLearners = allLearners();
    const targetLearner = canonicalLearner(lesson.learner, existingLearners) || lesson.learner;
    const pool = mode === 'preview' ? (preview.lessons || []) : (index || []);
    const saasCourseTag = lesson.saas_course_tag ? String(lesson.saas_course_tag).trim() : null;
    const saasScheduleId = lesson.saas_schedule_id != null && String(lesson.saas_schedule_id).trim() !== '' ? lesson.saas_schedule_id : null;
    const row = {id: uuid(), learner: targetLearner, subject: lesson.subject, lesson_date: lesson.lesson_date, title: lesson.title, body, body_sha256: sha, origin: 'paste', words: custom ? slimWords(words) : null};
    const localDup = findCrossBucketDuplicate(row, pool, {sha});
    if (localDup) return {duplicate: true, added: 0, existing: localDup.existing, matchType: localDup.matchType, crossBucket: localDup.crossBucket};
    let placeholder = findMountPlaceholder(pool, targetLearner, lesson.lesson_date, lesson.subject, saasScheduleId);
    const relatedNames = [...new Set([targetLearner, lesson.learner, ...existingLearners.filter(l => isRelatedBucket(targetLearner, l))])].filter(Boolean);
    if (mode !== 'cloud') {
      // Preview mode merges directly into preview.lessons below.
    } else {
      if (relatedNames.length) {
        try {
          const {data: shaRows} = await client().from('wayon_lessons').select('id,learner,subject,lesson_date,title,archived_at,body_sha256,origin,lesson_code,fixed_no,saas_schedule_id,saas_course_tag').in('learner', relatedNames).eq('body_sha256', sha).limit(5);
          if (shaRows && shaRows.length) {
            const hit = findCrossBucketDuplicate(row, shaRows, {sha});
            if (hit) return {duplicate: true, added: 0, existing: hit.existing, matchType: hit.matchType, crossBucket: hit.crossBucket};
          }
        } catch {}
        if (!placeholder) {
          try {
            let q = client().from('wayon_lessons').select('id,learner,subject,lesson_date,title,origin,archived_at,lesson_code,fixed_no,saas_schedule_id,saas_course_tag').in('learner', relatedNames).eq('origin', 'mount').is('archived_at', null);
            if (lesson.lesson_date && saasScheduleId == null) q = q.eq('lesson_date', lesson.lesson_date);
            const {data: mountRows} = await q.limit(20);
            if (Array.isArray(mountRows) && mountRows.length) {
              placeholder = findMountPlaceholder(mountRows, targetLearner, lesson.lesson_date, lesson.subject, saasScheduleId);
            }
          } catch {}
        }
      }
    }
    if (placeholder) {
      const mergePatch = {
        title: lesson.title || placeholder.title,
        body,
        body_sha256: sha,
        origin: 'paste',
        words: custom ? slimWords(words) : null,
        notion_synced_at: null,
      };
      const effLearner = placeholder.learner || targetLearner;
      const effSubj = placeholder.subject || lesson.subject;
      const effDate = placeholder.lesson_date || lesson.lesson_date;
      if (!validFixedNo(placeholder.fixed_no) || !placeholder.lesson_code) {
        const meta = computeNextFixedLessonMeta(pool.filter(x => x?.id !== placeholder.id), effLearner, effSubj, effDate, saasCourseTag || placeholder.saas_course_tag || '');
        if (!validFixedNo(placeholder.fixed_no)) mergePatch.fixed_no = meta.fixed_no;
        if (!placeholder.lesson_code) {
          const effFixed = validFixedNo(placeholder.fixed_no) || meta.fixed_no;
          mergePatch.lesson_code = formatLessonCode({learner: effLearner, lesson_date: effDate, subject: effSubj, fixed_no: effFixed}) || meta.lesson_code;
        }
      }
      if (placeholder.saas_schedule_id == null && saasScheduleId != null) mergePatch.saas_schedule_id = saasScheduleId;
      if (!placeholder.saas_course_tag && saasCourseTag) mergePatch.saas_course_tag = saasCourseTag;
      if (mode === 'preview') {
        const pTarget = preview.lessons.find(x => x.id === placeholder.id);
        if (pTarget) Object.assign(pTarget, mergePatch);
      } else {
        const {error} = await client().from('wayon_lessons').update(mergePatch).eq('id', placeholder.id);
        if (error) {
          if (!/duplicate|unique/i.test(error.message)) throw error;
          const {data} = await client().from('wayon_lessons').select('id,learner,subject,lesson_date,title,archived_at,origin,lesson_code,fixed_no,saas_schedule_id,saas_course_tag').eq('learner', effLearner).eq('body_sha256', sha).limit(1);
          return {duplicate: true, added: 0, existing: data && data[0]};
        }
      }
      const added = await insertNewWords(effLearner, words, {subject: effSubj, lesson_date: effDate, lesson_id: placeholder.id});
      index = null; bodies.delete(placeholder.id); customWords.delete(placeholder.id); dropVocabCache(effLearner);
      return {
        added,
        total: words.length,
        learner: effLearner,
        id: placeholder.id,
        mergedMount: true,
        fixed_no: mergePatch.fixed_no ?? placeholder.fixed_no ?? null,
        lesson_code: mergePatch.lesson_code ?? placeholder.lesson_code ?? null,
      };
    }
    const preferredFixedNo = validFixedNo(lesson.fixed_no);
    const fixedMeta = computeNextFixedLessonMeta(pool, targetLearner, lesson.subject, lesson.lesson_date, saasCourseTag || '', preferredFixedNo);
    row.fixed_no = fixedMeta.fixed_no;
    row.lesson_code = fixedMeta.lesson_code;
    if (saasScheduleId != null) row.saas_schedule_id = saasScheduleId;
    if (saasCourseTag) row.saas_course_tag = saasCourseTag;
    if (mode === 'preview') {
      preview.lessons.push(row);
    } else {
      let inserted = false;
      let usedPool = pool.slice();
      for (let attempt = 0; attempt < 3; attempt++) {
        const {error} = await client().from('wayon_lessons').insert(row);
        if (!error) { inserted = true; break; }
        if (!/duplicate|unique/i.test(error.message)) throw error;
        if (/lesson_code/i.test(error.message) && !/body_sha256/i.test(error.message) && attempt < 2) {
          usedPool.push({learner: targetLearner, subject: lesson.subject, lesson_date: lesson.lesson_date, fixed_no: row.fixed_no, lesson_code: row.lesson_code});
          const nextMeta = computeNextFixedLessonMeta(usedPool, targetLearner, lesson.subject, lesson.lesson_date, saasCourseTag || '', preferredFixedNo);
          row.fixed_no = nextMeta.fixed_no;
          row.lesson_code = nextMeta.lesson_code;
          continue;
        }
        const {data} = await client().from('wayon_lessons').select('id,learner,subject,lesson_date,title,archived_at,origin,lesson_code,fixed_no,saas_schedule_id,saas_course_tag').eq('learner', row.learner).eq('body_sha256', sha).limit(1);
        return {duplicate: true, added: 0, existing: data && data[0]};
      }
      if (!inserted) throw new Error('固定课号生成冲突，请重试');
    }
    const added = await insertNewWords(targetLearner, words, {subject: lesson.subject, lesson_date: lesson.lesson_date, lesson_id: row.id}, {reviveArchived: true});
    index = null; dropVocabCache(targetLearner);
    return {added, total: words.length, learner: targetLearner, id: row.id, fixed_no: row.fixed_no, lesson_code: row.lesson_code};
  }
  // Edit a saved lesson: sync new text/date/subject and reconcile this lesson's wayon_vocab rows
  // (update kept words, soft-archive words removed from this lesson, insert or revive new words).
  // notion_synced_at is cleared so the evening backup replaces the archived copy.
  async function editLesson(id, patch) {
    const body = patch.body, sha = await sha256(body), words = patch.words || parseFeedback(body);
    const old = (index || []).find(l => l.id === id) || {};
    const learner = patch.learner || old.learner, subject = patch.subject || old.subject, lesson_date = patch.lesson_date === undefined ? old.lesson_date : patch.lesson_date;
    let title = (body.split('\n').find(x => x.trim()) || '').trim().slice(0, 120) || old.title;
    const oldNo = lessonNo(old.title); if (oldNo && !lessonNo(title)) title += ' L' + oldNo;   // the first line may not carry the lesson number; keep it
    const oldSpan = normSpan(old.title); if (oldSpan && !normSpan(title)) title = oldSpan + ' ' + title;
    const row = {body, body_sha256: sha, title, subject, lesson_date, notion_synced_at: null, words: patch.custom ? slimWords(words) : null};
    if (validFixedNo(old.fixed_no) && (subject !== old.subject || lesson_date !== old.lesson_date)) {
      const nextCode = formatLessonCode({learner, lesson_date, subject, fixed_no: old.fixed_no});
      if (nextCode) row.lesson_code = nextCode;
    }
    if (mode === 'preview') {
      if (preview.lessons.some(l => l.id !== id && l.learner === learner && l.body_sha256 === sha)) throw new Error('这段内容和另一节完全相同');
      const target = preview.lessons.find(l => l.id === id);
      if (target) Object.assign(target, row);
    } else {
      const {error} = await client().from('wayon_lessons').update(row).eq('id', id);
      if (error) throw /duplicate|unique/i.test(error.message) ? new Error('这段内容和另一节完全相同') : error;
    }
    if (subject !== old.subject) {   // the lesson's own words follow it into the corrected category
      if (mode === 'preview') preview.words.filter(w => w.lesson_id === id).forEach(w => { w.subject = subject; });
      else { const {error} = await client().from('wayon_vocab').update({subject}).eq('lesson_id', id).eq('learner', learner); if (error) throw error; }
    }
    if (lesson_date !== old.lesson_date) {
      if (mode === 'preview') preview.words.filter(w => w.lesson_id === id).forEach(w => { w.lesson_date = lesson_date; });
      else if (learner) { const {error} = await client().from('wayon_vocab').update({lesson_date}).eq('lesson_id', id).eq('learner', learner); if (error) throw error; }
    }
    let removedCount = 0;
    if (learner) {
      const byEntry = new Map(), byWordFirst = new Map();
      for (const w of words) {
        const ek = entryKey(w), wk = wordKey(w.word);
        if (ek && !byEntry.has(ek)) byEntry.set(ek, w);
        if (wk && !byWordFirst.has(wk)) byWordFirst.set(wk, w);
      }
      const existing = (await vocabFor([learner])).filter(r => r.lesson_id === id);
      const removed = [];
      for (const r of existing) {
        const w = byEntry.get(entryKey(r)) || byWordFirst.get(wordKey(r.word));
        if (!w) { removed.push(r); continue; }
        const nextPos = w.pos || null, nextMeaning = w.meaning || '', nextExtra = w.extra || null;
        if ((r.pos || null) !== nextPos || (r.meaning || '') !== nextMeaning || (r.extra || null) !== nextExtra) {
          await updateVocab(r.id, {pos: nextPos, meaning: nextMeaning, extra: nextExtra});
        }
      }
      if (removed.length) {
        if (mode === 'preview') {
          removed.forEach(r => { r.archived = true; });
        } else {
          const ids = removed.map(r => r.id).filter(Boolean);
          for (let i = 0; i < ids.length; i += 500) {
            const {error} = await client().from('wayon_vocab').update({archived: true}).in('id', ids.slice(i, i + 500));
            if (error) throw error;
          }
        }
        removedCount = removed.length;
        dropVocabCache(learner);
      }
    }
    const added = learner ? await insertNewWords(learner, words, {subject, lesson_date, lesson_id: id}, {reviveArchived: true}) : 0;
    const oldPatch = {title, subject, lesson_date};
    if (Object.hasOwn(row, 'lesson_code')) oldPatch.lesson_code = row.lesson_code;
    bodies.set(id, body); customWords.set(id, row.words); Object.assign(old, oldPatch); if (learner) dropVocabCache(learner);
    return {total: words.length, added, removed: removedCount};
  }
  async function updateLessonMeta(lessonOrList, patch = {}) {
    const targets = (Array.isArray(lessonOrList) ? lessonOrList : [lessonOrList]).filter(Boolean);
    if (!targets.length) return {changed: false, fixedUpdated: false, lesson_code: null};
    const hasNo = Object.hasOwn(patch, 'fixed_no') || Object.hasOwn(patch, 'lesson_no');
    const rawNo = Object.hasOwn(patch, 'fixed_no') ? patch.fixed_no : patch.lesson_no;
    const nextNo = hasNo ? validFixedNo(rawNo) : undefined;
    const hasDate = Object.hasOwn(patch, 'lesson_date');
    const nextDate = hasDate ? (patch.lesson_date || null) : undefined;
    let changed = false, fixedUpdated = false, lastCode = null;
    const touchedLearners = new Set();
    const seenIds = new Set();
    for (const l of targets) {
      if (!l?.id || seenIds.has(l.id)) continue;
      seenIds.add(l.id);
      const ref = (index || []).find(x => x.id === l.id) || l;
      const curFixed = validFixedNo(ref.fixed_no);
      const effectiveDate = hasDate ? nextDate : (ref.lesson_date || null);
      const effectiveFixed = hasNo ? nextNo : curFixed;
      const dateChanged = hasDate && nextDate !== (ref.lesson_date || null);
      const nextCode = effectiveFixed ? formatLessonCode({learner: ref.learner, lesson_date: effectiveDate, subject: ref.subject, fixed_no: effectiveFixed}) : null;
      const fixedChanged = hasNo && nextNo !== curFixed;
      const codeChanged = (hasNo || (dateChanged && effectiveFixed != null)) && nextCode !== (ref.lesson_code || null);
      if (!fixedChanged && !codeChanged && !dateChanged) continue;
      // Preserve the teacher's raw title verbatim; fixed sequence lives in fixed_no + lesson_code.
      const dbPatch = {notion_synced_at: null};
      if (fixedChanged) dbPatch.fixed_no = nextNo;
      if (codeChanged) dbPatch.lesson_code = nextCode;
      if (dateChanged) dbPatch.lesson_date = nextDate;
      if (mode === 'preview') {
        const pTarget = preview.lessons.find(x => x.id === l.id);
        if (pTarget) Object.assign(pTarget, dbPatch);
        if (dateChanged) preview.words.filter(w => w.lesson_id === l.id).forEach(w => { w.lesson_date = nextDate; });
      } else {
        const {error} = await client().from('wayon_lessons').update(dbPatch).eq('id', l.id);
        if (error) throw error;
        if (dateChanged) {
          const {error: wErr} = await client().from('wayon_vocab').update({lesson_date: nextDate}).eq('lesson_id', l.id);
          if (wErr) throw wErr;
        }
      }
      if (fixedChanged) { ref.fixed_no = nextNo; l.fixed_no = nextNo; fixedUpdated = true; }
      if (codeChanged) { ref.lesson_code = nextCode; l.lesson_code = nextCode; lastCode = nextCode; }
      if (dateChanged) {
        ref.lesson_date = nextDate; l.lesson_date = nextDate;
        if (Array.isArray(allVocabCache)) allVocabCache.filter(w => w.lesson_id === l.id).forEach(w => { w.lesson_date = nextDate; });
        for (const arr of vocabCache.values()) {
          if (Array.isArray(arr)) arr.filter(w => w.lesson_id === l.id).forEach(w => { w.lesson_date = nextDate; });
        }
      }
      if (ref.learner) touchedLearners.add(ref.learner);
      changed = true;
    }
    if (changed && hasDate) {
      touchedLearners.forEach(lr => dropVocabCache(lr));
    }
    return {changed, fixedUpdated, lesson_code: lastCode};
  }
  async function updateOrphanVocabDate(rows, nextDate) {
    const dateVal = nextDate || null;
    const ids = new Set();
    const touched = [];
    const learners = new Set();
    for (const r of (rows || [])) {
      const list = Array.isArray(r?._aliases) && r._aliases.length ? r._aliases : [r];
      for (const item of list) {
        if (!item?.id || ids.has(item.id)) continue;
        if ((item.lesson_date || null) === dateVal) continue;
        ids.add(item.id);
        touched.push(item);
        if (item.learner) learners.add(item.learner);
      }
    }
    if (!touched.length) return {changed: false};
    const idList = [...ids];
    if (mode === 'preview') {
      preview.words.filter(w => ids.has(w.id)).forEach(w => { w.lesson_date = dateVal; });
    } else {
      const {error} = await client().from('wayon_vocab').update({lesson_date: dateVal}).in('id', idList);
      if (error) throw error;
    }
    touched.forEach(item => { item.lesson_date = dateVal; });
    for (const r of (rows || [])) { if (r) r.lesson_date = dateVal; }
    learners.forEach(lr => dropVocabCache(lr));
    return {changed: true};
  }
  function bindLessonMetaEditors({summary, badge, when, getNo, getDate, onSaveNo, onSaveDate, canEditNo = true, canEditDate = true, badgeTip = ''}) {
    if (summary && !summary.dataset.vxMetaGuard) {
      summary.dataset.vxMetaGuard = '1';
      summary.addEventListener('click', e => {
        if (e.target?.closest?.('.vx-inline-edit')) {
          e.stopPropagation();
          if (e.target.tagName !== 'INPUT' || e.target.type !== 'date') e.preventDefault();
        }
      });
    }
    const guardInput = inp => {
      inp.addEventListener('click', e => {
        e.stopPropagation();
        e.preventDefault();
        if (inp.type === 'date') { try { inp.showPicker?.(); } catch {} }
      });
      inp.addEventListener('mousedown', e => e.stopPropagation());
      inp.addEventListener('pointerdown', e => e.stopPropagation());
      inp.addEventListener('dblclick', e => e.stopPropagation());
      inp.addEventListener('keyup', e => {
        if (e.key === ' ') { e.preventDefault(); e.stopPropagation(); }
      });
    };
    const getDetails = () => (summary?.tagName === 'SUMMARY' && summary.parentElement?.tagName === 'DETAILS') ? summary.parentElement : null;
    const guardEditableTarget = el => {
      let clickTimer = 0;
      const clearClickTimer = () => { if (clickTimer) { clearTimeout(clickTimer); clickTimer = 0; } };
      el.addEventListener('click', e => {
        if (el.classList.contains('vx-inline-edit')) return;
        const detailsEl = getDetails();
        if (!detailsEl) {
          if (summary?.tagName === 'LABEL') { e.preventDefault(); e.stopPropagation(); }
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        if (e.detail >= 2) { clearClickTimer(); return; }
        clearClickTimer();
        clickTimer = setTimeout(() => {
          clickTimer = 0;
          if (!el.classList.contains('vx-inline-edit')) detailsEl.open = !detailsEl.open;
        }, 220);
      });
      return clearClickTimer;
    };
    if (badge && canEditNo && typeof onSaveNo === 'function') {
      badge.classList.add('vx-editable');
      const editHint = badge.dataset?.fixedCode ? '双击修改固定课号' : '双击修改课号';
      const fullBadgeTip = [badgeTip, editHint].filter(Boolean).join(' · ');
      badge.title = fullBadgeTip;
      badge.dataset.tip = fullBadgeTip;
      const clearBadgeClick = guardEditableTarget(badge);
      badge.addEventListener('dblclick', e => {
        clearBadgeClick();
        e.preventDefault();
        e.stopPropagation();
        try { getSelection()?.removeAllRanges?.(); } catch {}
        if (badge.classList.contains('vx-inline-edit')) return;
        const origNo = getNo();
        const origText = badge.textContent;
        const origHadNone = badge.classList.contains('none');
        badge.classList.add('vx-inline-edit');
        badge.classList.remove('none');
        badge.textContent = '';
        const inp = make('input', 'vx-inline-no');
        inp.type = 'text';
        inp.inputMode = 'numeric';
        inp.maxLength = 8;
        inp.value = origNo ? String(origNo) : '';
        inp.placeholder = 'L?';
        inp.setAttribute('aria-label', '修改课次编号');
        guardInput(inp);
        badge.append(inp);
        let finished = false;
        const restore = () => {
          badge.classList.remove('vx-inline-edit');
          badge.classList.toggle('none', origHadNone);
          badge.textContent = origText;
        };
        const cancel = () => {
          if (finished) return;
          finished = true;
          restore();
        };
        const commit = async () => {
          if (finished) return;
          const parsed = parseLessonNoInput(inp.value);
          if (!parsed.ok) {
            finished = true;
            restore();
            flash(parsed.error, true);
            return;
          }
          if (parsed.value === (origNo || null)) {
            cancel();
            return;
          }
          finished = true;
          inp.disabled = true;
          try {
            await onSaveNo(parsed.value);
            if (badge.contains(inp)) restore();
          } catch (err) {
            restore();
            flash('修改课次失败：' + (err?.message || err), true);
          }
        };
        inp.addEventListener('keydown', ev => {
          ev.stopPropagation();
          if (ev.key === 'Enter') { ev.preventDefault(); void commit(); }
          else if (ev.key === 'Escape') { ev.preventDefault(); cancel(); }
        });
        inp.addEventListener('blur', () => { void commit(); });
        inp.focus();
        try { inp.select?.(); } catch {}
      });
    }
    if (when && canEditDate && typeof onSaveDate === 'function') {
      when.classList.add('vx-editable');
      when.title = '双击修改日期';
      when.dataset.tip = '双击修改日期';
      const clearWhenClick = guardEditableTarget(when);
      when.addEventListener('dblclick', e => {
        clearWhenClick();
        e.preventDefault();
        e.stopPropagation();
        try { getSelection()?.removeAllRanges?.(); } catch {}
        if (when.classList.contains('vx-inline-edit')) return;
        const origDate = getDate() || '';
        const origNodes = [...when.childNodes];
        when.classList.add('vx-inline-edit');
        when.textContent = '';
        const inp = make('input', 'vx-inline-date');
        inp.type = 'date';
        inp.value = /^\d{4}-\d{2}-\d{2}$/.test(origDate) ? origDate : '';
        inp.setAttribute('aria-label', '修改课程日期');
        guardInput(inp);
        when.append(inp);
        let finished = false, lastKeyAt = 0;
        const restore = () => {
          when.classList.remove('vx-inline-edit');
          when.textContent = '';
          origNodes.forEach(n => when.append(n));
        };
        const cancel = () => {
          if (finished) return;
          finished = true;
          restore();
        };
        const commit = async () => {
          if (finished) return;
          const nextVal = inp.value ? inp.value.trim() : '';
          if (nextVal && !/^\d{4}-\d{2}-\d{2}$/.test(nextVal)) {
            finished = true;
            restore();
            flash('日期格式无效', true);
            return;
          }
          if (nextVal === origDate) {
            cancel();
            return;
          }
          finished = true;
          inp.disabled = true;
          try {
            await onSaveDate(nextVal || null);
            if (when.contains(inp)) restore();
          } catch (err) {
            restore();
            flash('修改日期失败：' + (err?.message || err), true);
          }
        };
        inp.addEventListener('keydown', ev => {
          ev.stopPropagation();
          if (/^[0-9]$/.test(ev.key) || ev.key === 'ArrowUp' || ev.key === 'ArrowDown' || ev.key === 'Backspace') lastKeyAt = Date.now();
          if (ev.key === 'Enter') { ev.preventDefault(); void commit(); }
          else if (ev.key === 'Escape') { ev.preventDefault(); cancel(); }
        });
        inp.addEventListener('change', () => {
          if (Date.now() - lastKeyAt < 120) return;
          if (inp.value && /^\d{4}-\d{2}-\d{2}$/.test(inp.value) && inp.value !== origDate) void commit();
        });
        inp.addEventListener('blur', () => { void commit(); });
        inp.focus();
        try { inp.showPicker?.(); } catch {}
      });
    }
  }
  // 「不算缺课」：老师可能本来就跳过了某些课次编号；用户确认后记下，不再显示虚线缺课行。
  let ignored = null;
  const gapKey = (learner, subject, no) => learner + '|' + subject + '|' + no;
  let ignoredLoading = null;
  async function loadIgnored(force = false) {
    if (ignored && !force) return ignored;
    if (mode !== 'cloud') {
      const next = new Set();
      if (mode === 'preview') {
        try { JSON.parse(localStorage.getItem('wayon-feedback-gaps') || '[]').forEach(k => next.add(k)); } catch {}
        ignored = next;
      } else if (!ignored) {
        ignored = next;
      }
      return ignored;
    }
    if (ignoredLoading && !force) return ignoredLoading;
    const p = (async () => {
      try {
        const next = new Set();
        if (client()) {
          try {
            const {data} = await cloudRetry(async () => { const res = await client().from('wayon_feedback_gaps').select('learner,subject,lesson_no'); if (res?.error) throw res.error; return res || {}; });
            if (Array.isArray(data)) { data.forEach(r => next.add(gapKey(r.learner, r.subject, r.lesson_no))); ignored = next; }
            else if (!ignored) ignored = next;
          } catch { if (!ignored) ignored = next; }
        } else if (!ignored) {
          ignored = next;
        }
        return ignored;
      } finally {
        if (ignoredLoading === p) ignoredLoading = null;
      }
    })();
    ignoredLoading = p;
    return p;
  }
  async function setIgnored(learner, subject, nos, on) {
    if (mode === 'preview') {
      nos.forEach(n => on ? ignored.add(gapKey(learner, subject, n)) : ignored.delete(gapKey(learner, subject, n)));
      try { localStorage.setItem('wayon-feedback-gaps', JSON.stringify([...ignored])); } catch {}
      return;
    }
    if (on) { const {error} = await client().from('wayon_feedback_gaps').upsert(nos.map(n => ({learner, subject, lesson_no: n})), {onConflict: 'owner_id,learner,subject,lesson_no', ignoreDuplicates: true}); if (error) throw error; }
    else { const {error} = await client().from('wayon_feedback_gaps').delete().eq('learner', learner).eq('subject', subject).in('lesson_no', nos); if (error) throw error; }
    nos.forEach(n => on ? ignored.add(gapKey(learner, subject, n)) : ignored.delete(gapKey(learner, subject, n)));
  }
  // 课程类别（手动）：每个学生自己的类别名单，含还没有课的空类别。各节课属于哪个类别仍看 wayon_lessons.subject。
  let kinds = null, kindsLoading = null;   // learner -> [name]
  const KIND_LOCAL = 'wayon-feedback-kinds';
  const cleanKind = v => String(v || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  const kindsOf = learner => (kinds && kinds.get(learner)) || [];
  function rebuildKindNames() { kindNames.clear(); (kinds || new Map()).forEach(list => list.forEach(n => kindNames.add(n))); }
  async function loadKinds(force = false) {
    if (kinds && !force) return kinds;
    if (mode !== 'cloud') {
      const rows = [];
      if (mode === 'preview') { try { rows.push(...JSON.parse(localStorage.getItem(KIND_LOCAL) || '[]')); } catch {} }
      kinds = new Map();
      rows.forEach(r => { if (!kinds.has(r.learner)) kinds.set(r.learner, []); if (!kinds.get(r.learner).includes(r.name)) kinds.get(r.learner).push(r.name); });
      rebuildKindNames();
      return kinds;
    }
    if (kindsLoading && !force) return kindsLoading;
    const p = (async () => {
      try {
        const rows = [];
        let ok = true;
        if (client()) {
          try {
            const {data} = await cloudRetry(async () => { const res = await client().from('wayon_feedback_kinds').select('learner,name').order('created_at'); if (res?.error) throw res.error; return res || {}; });
            if (Array.isArray(data)) rows.push(...data);
            else ok = false;
          } catch { ok = false; }
        }
        if (ok || !kinds) {
          kinds = new Map();
          rows.forEach(r => { if (!kinds.has(r.learner)) kinds.set(r.learner, []); if (!kinds.get(r.learner).includes(r.name)) kinds.get(r.learner).push(r.name); });
          rebuildKindNames();
        }
        return kinds;
      } finally {
        if (kindsLoading === p) kindsLoading = null;
      }
    })();
    kindsLoading = p;
    return p;
  }
  function saveLocalKinds() { const out = []; kinds.forEach((list, learner) => list.forEach(name => out.push({learner, name}))); try { localStorage.setItem(KIND_LOCAL, JSON.stringify(out)); } catch {} }
  async function addKind(learner, name) {
    name = cleanKind(name); if (!name) throw new Error('类别名不能为空');
    await loadKinds(); if (kindsOf(learner).includes(name)) return;
    if (mode !== 'preview') { const {error} = await client().from('wayon_feedback_kinds').upsert({learner, name}, {onConflict: 'owner_id,learner,name', ignoreDuplicates: true}); if (error) throw /relation|does not exist|schema cache/i.test(error.message) ? new Error('云端还没开通「课程类别」表，请稍后再试') : error; }
    if (!kinds.has(learner)) kinds.set(learner, []); kinds.get(learner).push(name);
    if (mode === 'preview') saveLocalKinds(); rebuildKindNames();
  }
  async function removeKind(learner, name) {
    await loadKinds(); if (!kindsOf(learner).includes(name)) return;
    if (mode !== 'preview') { const {error} = await client().from('wayon_feedback_kinds').delete().eq('learner', learner).eq('name', name); if (error) throw error; }
    kinds.set(learner, kindsOf(learner).filter(n => n !== name));
    if (mode === 'preview') saveLocalKinds(); rebuildKindNames();
  }
  // Move lessons (and the words that came from them) into another category. Nothing is deleted; the evening backup re-syncs them.
  async function moveLessons(learner, ids, subject) {
    if (!ids.length) return;
    if (mode === 'preview') {
      preview.lessons.filter(l => ids.includes(l.id)).forEach(l => { l.subject = subject; l.notion_synced_at = null; });
      preview.words.filter(w => ids.includes(w.lesson_id)).forEach(w => { w.subject = subject; });
    } else {
      for (let i = 0; i < ids.length; i += 200) {
        const part = ids.slice(i, i + 200);
        const {error} = await client().from('wayon_lessons').update({subject, notion_synced_at: null}).in('id', part); if (error) throw error;
        const {error: e2} = await client().from('wayon_vocab').update({subject}).eq('learner', learner).in('lesson_id', part); if (e2) throw e2;
      }
    }
    (index || []).forEach(l => { if (ids.includes(l.id)) l.subject = subject; });
    dropVocabCache(learner);
  }
  // Rename (or merge into an existing) category for one student: its lessons, their words, loose quiz words and「不算缺课」marks follow.
  async function renameCategory(learner, from, to) {
    to = cleanKind(to); if (!to || to === from) return 0;
    const ids = (index || []).filter(l => l.learner === learner && subjectOf(l.subject) === from).map(l => l.id);
    if (ids.length) await keepKind(learner, to); else await addKind(learner, to);
    await moveLessons(learner, ids, to);
    if (mode === 'preview') preview.words.filter(w => w.learner === learner && !w.lesson_id && subjectOf(w.subject) === from).forEach(w => { w.subject = to; });
    else {
      const {data, error} = await client().from('wayon_vocab').select('id,subject').eq('learner', learner).is('lesson_id', null); if (error) throw error;
      const loose = (data || []).filter(w => subjectOf(w.subject) === from).map(w => w.id);
      for (let i = 0; i < loose.length; i += 200) { const {error: e} = await client().from('wayon_vocab').update({subject: to}).in('id', loose.slice(i, i + 200)); if (e) throw e; }
    }
    const marks = [...(ignored || [])].filter(k => k.startsWith(learner + '|' + from + '|')).map(k => Number(k.split('|').pop()));
    if (marks.length) { await setIgnored(learner, to, marks, true); await setIgnored(learner, from, marks, false); }
    await removeKind(learner, from);
    dropVocabCache(learner);
    return ids.length;
  }
  // A typed category that the keyword rules would fold into another one (e.g.「高考阅读」→「阅读」) is remembered so it stays itself.
  async function keepKind(learner, name) { name = cleanKind(name); if (name && subjectOf(name) !== name) await addKind(learner, name); }
  // All categories this student has: those with lessons plus the ones added by hand (possibly still empty).
  function categoriesOf(learner) { const out = new Set((index || []).filter(l => l.learner === learner).map(l => subjectOf(l.subject))); kindsOf(learner).forEach(n => out.add(n)); return [...out]; }
  // Small dialog: pick an existing category or type a new one. Resolves to the name, '' when cancelled, or {remove:true}.
  function askKind({title, detail, value = '', options = [], okText = '确定', removeText = ''}) {
    return new Promise(resolve => {
      const ov = make('div', 'vx-overlay fb-confirm'), box = make('div', 'vx-box fb-confirm-box');
      const done = v => { ov.remove(); document.removeEventListener('keydown', key, true); resolve(v); };
      const key = e => {
        const ovs = document.querySelectorAll('.vx-overlay'); if (ovs[ovs.length - 1] !== ov) return;
        if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); done(''); }
        if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.stopImmediatePropagation(); submit(); }
      };
      box.append(make('h3', '', title)); if (detail) box.append(make('p', 'fb-meta', detail));
      const input = make('input'); input.type = 'text'; input.className = 'fb-search fb-kind-input'; input.maxLength = 40; input.value = value; input.placeholder = '类别名，如 高考阅读'; input.setAttribute('aria-label', '类别名');
      const err = make('div', 'fb-meta fb-warn');
      const chips = make('div', 'fb-kind-chips');
      options.forEach(o => { const c = btn('fb-kind-chip' + (o === value ? ' on' : ''), o, () => { input.value = o; chips.querySelectorAll('.on').forEach(x => x.classList.remove('on')); c.classList.add('on'); input.focus(); }); chips.append(c); });
      const submit = () => { const v = cleanKind(input.value); if (!v) { err.textContent = '请输入类别名'; input.focus(); return; } done(v); };
      const row = make('div', 'fb-row'); row.style.justifyContent = 'flex-end'; row.style.marginTop = '14px';
      if (removeText) { const rm = btnSpan('fb-btn danger', removeText, () => done({remove: true})); rm.style.marginRight = 'auto'; row.append(rm); }
      row.append(btnSpan('fb-btn', '取消', () => done('')), btnSpan('fb-btn pri', okText, submit));
      box.append(input); if (options.length) box.append(chips); box.append(err, row); ov.append(box); document.body.append(ov);
      ov.addEventListener('click', e => { if (e.target === ov) done(''); }); document.addEventListener('keydown', key, true);
      input.focus(); input.select();
    });
  }
  // High-risk destructive/structural confirmation dialog (focuses safe Cancel on destructive actions).
  function askConfirm(title, detail, okText, danger) {
    return new Promise(resolve => {
      const ov = make('div', 'vx-overlay fb-confirm'), box = make('div', 'vx-box fb-confirm-box');
      const done = v => { ov.remove(); document.removeEventListener('keydown', key); resolve(v); };
      const key = e => {
        const ovs = document.querySelectorAll('.vx-overlay');
        if (ovs[ovs.length - 1] !== ov) return;
        if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); done(false); }
        if (e.key === 'Enter' && !danger) { e.preventDefault(); e.stopImmediatePropagation(); done(true); }
      };
      box.append(make('h3', '', title)); if (detail) box.append(make('p', 'fb-meta', detail));
      const row = make('div', 'fb-row'); row.style.justifyContent = 'flex-end';
      const cancelBtn = btnSpan('fb-btn', '取消', () => done(false));
      const ok = btnSpan('fb-btn ' + (danger ? 'danger' : 'pri'), okText || '确认', () => done(true));
      row.append(cancelBtn, ok); box.append(row); ov.append(box); document.body.append(ov);
      ov.addEventListener('click', e => { if (e.target === ov) done(false); }); document.addEventListener('keydown', key);
      (danger ? cancelBtn : ok).focus();
    });
  }
  // Option A finish prompt when unmarked items remain: explicit 3-way choice with no global Enter hijack.
  function askFinishChoice({unmarked, right, wrong}) {
    return new Promise(resolve => {
      const ov = make('div', 'vx-overlay fb-confirm'), box = make('div', 'vx-box fb-confirm-box');
      let settled = false;
      const done = v => { if (settled) return; settled = true; ov.remove(); document.removeEventListener('keydown', key); resolve(v); };
      const key = e => {
        const ovs = document.querySelectorAll('.vx-overlay');
        if (ovs[ovs.length - 1] !== ov) return;
        if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); done('cancel'); }
      };
      const title = (right + wrong === 0) ? ('全部 ' + unmarked + ' 项未标') : ('还有 ' + unmarked + ' 项未标');
      const detail = '✅ ' + right + ' · ❌ ' + wrong + ' · 未标 ' + unmarked;
      box.append(make('h3', '', title), make('p', 'fb-meta', detail));
      const row = make('div', 'fb-row fb-choice-actions');
      const cancelBtn = btnSpan('fb-btn', '返回', () => done('cancel'), '返回继续');
      const keepBtn = btnSpan('fb-btn', '留空', () => done('keep_unmarked'), '保留未标直接保存');
      keepBtn.dataset.tip = keepBtn.title = '保留未标直接保存';
      const markAllBtn = btnSpan('fb-btn pri', '标对', () => done('mark_all'), '其余 ' + unmarked + ' 项标对并保存');
      markAllBtn.dataset.tip = markAllBtn.title = '其余 ' + unmarked + ' 项标对并保存';
      row.append(cancelBtn, keepBtn, markAllBtn);
      box.append(row); ov.append(box); document.body.append(ov);
      ov.addEventListener('click', e => { if (e.target === ov) done('cancel'); });
      document.addEventListener('keydown', key);
      markAllBtn.focus();
    });
  }
  let busyBar = null;
  async function busy(text, work) {
    busyBar = busyBar || make('div', 'fb-busy'); busyBar.textContent = text; document.body.append(busyBar);
    try { return await work(); } finally { busyBar.remove(); }
  }
  // 左滑删除：只标记 archived_at，页面不再显示；原文、生词和 Notion 备份都保留。
  async function archiveLesson(id) {
    const at = new Date().toISOString();
    if (mode === 'preview') { const l = preview.lessons.find(x => x.id === id); if (l) l.archived_at = at; }
    else { const {error} = await client().from('wayon_lessons').update({archived_at: at}).eq('id', id); if (error) throw error; }
    index = null; bodies.delete(id);
  }
  async function restoreLesson(id, learner, subject) {
    if (mode === 'preview') {
      const l = preview.lessons.find(x => x.id === id);
      if (l) { l.archived_at = null; if (subject) l.subject = subject; l.notion_synced_at = null; }
      if (subject) preview.words.filter(w => w.lesson_id === id).forEach(w => { w.subject = subject; });
    } else {
      const patch = {archived_at: null, notion_synced_at: null};
      if (subject) patch.subject = subject;
      const {error} = await client().from('wayon_lessons').update(patch).eq('id', id);
      if (error) throw error;
      if (subject && learner) {
        const {error: e2} = await client().from('wayon_vocab').update({subject}).eq('learner', learner).eq('lesson_id', id);
        if (e2) throw e2;
      }
    }
    index = null; bodies.delete(id); if (learner) dropVocabCache(learner);
  }
  function resolvePasteSubject(baseSubject, firstLine, isManual) {
    const base = subjectOf(baseSubject);
    if (isManual || !firstLine) return base;
    if (base === '读写') {
      const hasRead = /阅读|reading/i.test(firstLine);
      const hasWrite = /写作|writing/i.test(firstLine);
      if (hasRead && !hasWrite) return '阅读';
    }
    return base;
  }
  // "和 10/31 听力 L16 那节内容完全一样" — so a wrong clipboard is obvious instead of a silent "already saved".
  const dupText = e => !e ? '这段内容之前已经保存过' : '这段内容和已保存的「' + [md(e.lesson_date) + weekday(e.lesson_date), subjectOf(e.subject), lessonNo(e.title) ? 'L' + lessonNo(e.title) : ''].filter(Boolean).join(' ') + '」完全一样' + (e.archived_at ? '（那节已删除）' : '') + '，没有重复保存。请检查剪贴板里是不是这节课的反馈。';
  function renderDupNotice(status, existing, {learner, targetSubject, onResolved, allowJump = false} = {}) {
    status.textContent = '';
    status.classList.add('fb-warn');
    status.dataset.dup = '1';
    if (!existing) { status.textContent = dupText(existing); return; }
    const existSubj = subjectOf(existing.subject);
    const wantSubj = targetSubject ? subjectOf(targetSubject) : '';
    const label = [md(existing.lesson_date) + weekday(existing.lesson_date), existSubj, lessonNo(existing.title) ? 'L' + lessonNo(existing.title) : ''].filter(Boolean).join(' ');
    if (existing.learner && learner && existing.learner !== learner && !existing.archived_at) {
      status.append(make('span', '', '这节课已保存在「' + formatLearnerDisplay(existing.learner) + '」里（' + label + '），未重复保存。'));
      if (allowJump) {
        status.append(btn('fb-btn fb-dup-act', '去「' + formatLearnerDisplay(existing.learner) + '」查看', async () => {
          learnerOpen = existing.learner; learnerSubject = existSubj; view = 'all'; highlightLessonId = existing.id;
          if (onResolved) await onResolved(existSubj);
          else renderPanel();
        }));
      }
      return;
    }
    if (existing.archived_at) {
      const dest = wantSubj || existSubj;
      const ownerBucket = existing.learner || learner;
      status.append(make('span', '', '这段内容和已删除的「' + label + '」完全一样。'));
      const restoreBtn = btn('fb-btn fb-dup-act pri', '恢复到「' + dest + '」', async () => {
        restoreBtn.disabled = true;
        try {
          await busy('正在恢复…', async () => {
            if (dest) await keepKind(ownerBucket, dest);
            await restoreLesson(existing.id, ownerBucket, dest);
          });
          flash('已恢复到「' + dest + '」');
          if (onResolved) await onResolved(dest);
        } catch (e) { flash('恢复失败：' + (e.message || e), true); restoreBtn.disabled = false; }
      });
      status.append(restoreBtn);
      return;
    }
    if (wantSubj && existSubj !== wantSubj) {
      status.append(make('span', '', '这节课已保存在「' + existSubj + '」里（' + label + '），所以在「' + wantSubj + '」里看不到。'));
      const moveBtn = btn('fb-btn fb-dup-act pri', '移到「' + wantSubj + '」', async () => {
        moveBtn.disabled = true;
        try {
          await busy('正在移动…', async () => {
            await keepKind(learner, wantSubj);
            await moveLessons(learner, [existing.id], wantSubj);
          });
          flash('已移到「' + wantSubj + '」');
          if (onResolved) await onResolved(wantSubj);
        } catch (e) { flash('移动失败：' + (e.message || e), true); moveBtn.disabled = false; }
      });
      status.append(moveBtn);
      if (allowJump) {
        status.append(btn('fb-btn fb-dup-act', '去「' + existSubj + '」查看', async () => {
          if (onResolved) await onResolved(existSubj);
        }));
      }
      return;
    }
    status.textContent = dupText(existing);
  }
  async function updateVocab(id, patch) {
    const clean = patch && 'word' in patch ? {...patch, word: capWord(patch.word)} : patch;
    if (mode === 'preview') { const w = preview.words.find(x => x.id === id); if (w) Object.assign(w, clean); return; }
    const {error} = await client().from('wayon_vocab').update(clean).eq('id', id); if (error) throw error;
  }
  async function addVocab(learner, items) {
    const batchTs = Date.now();
    const rows = items.map((w, idx) => ({id: orderedUuid(idx, batchTs), learner, word: capWord(w.word), pos: w.pos || null, meaning: w.meaning || '', extra: w.extra || null, subject: w.subject || null, lesson_id: w.lesson_id || null, lesson_date: w.lesson_date || today(), box: 0, wrong_count: 0, right_count: 0, archived: false})).filter(r => r.word);
    if (!rows.length) return rows;
    const resolved = await insertOrReuseVocabRows(learner, rows);
    dropVocabCache(learner); return resolved;
  }
  async function addPronunciationWords(student, words, opts = {}) {
    await ready();
    if (mode !== 'cloud' && mode !== 'preview') throw new Error('请先登录云端后再加入生词库');
    try { await lessonIndex(); } catch {}
    const existingLearners = allLearners();
    const targetLearner = canonicalLearner(student, existingLearners) || displayStudent(student);
    if (!targetLearner) throw new Error('无效学生姓名');
    const dayStr = opts?.day || today();
    const passageTag = opts?.passageId ? ('晨读 Passage ' + opts.passageId) : '晨读纠音';
    const existingActive = await vocabFor([targetLearner]);
    let allForLearner = existingActive;
    if (mode === 'cloud') {
      try {
        allForLearner = await pageAll(() => client().from('wayon_vocab').select('id,learner,word,pos,meaning,extra,subject,lesson_id,lesson_date,archived').eq('learner', targetLearner));
      } catch {}
    } else if (mode === 'preview') {
      allForLearner = (preview?.words || []).filter(w => w.learner === targetLearner);
    }
    const byKey = new Map(allForLearner.map(r => [wordKey(r.word), r]));
    const freshRows = [];
    const seenInput = new Set();
    const addedKeys = [];
    let addedCount = 0, reusedCount = 0;

    for (const raw of (Array.isArray(words) ? words : [])) {
      const capped = capWord(raw?.word || '');
      const k = wordKey(capped);
      if (!k || seenInput.has(k)) continue;
      seenInput.add(k);
      const posClean = normPos(raw?.pos || '');
      const meaningClean = String(raw?.meaning || '').trim();
      const ipaLine = [raw?.us ? '美 ' + raw.us : '', raw?.uk ? '英 ' + raw.uk : ''].filter(Boolean).join(' · ');
      const notes = [ipaLine, passageTag].filter(Boolean);
      const lineText = [capped, (posClean ? posClean + '.' : '') + meaningClean].filter(Boolean).join(' ');
      const pronExtra = META_PREFIX + JSON.stringify({
        section: '发音',
        heading: '发音',
        line: lineText,
        word: capped,
        pos: posClean,
        meaning: meaningClean,
        notes,
        custom_heading: true,
      });

      const hit = byKey.get(k);
      if (!hit) {
        const row = {
          id: uuid(),
          learner: targetLearner,
          word: capped,
          pos: posClean || null,
          meaning: meaningClean,
          extra: pronExtra,
          subject: '晨读',
          lesson_id: null,
          lesson_date: dayStr,
          box: 0,
          wrong_count: 0,
          right_count: 0,
          archived: false,
        };
        freshRows.push(row);
        byKey.set(k, row);
        addedKeys.push(k);
      } else {
        const mergedNotes = [...entryNotes(hit)];
        const seenNotes = new Set(mergedNotes.map(normCopyCmp));
        for (const n of notes) {
          const nc = normCopyCmp(n);
          if (nc && !seenNotes.has(nc)) { mergedNotes.push(n); seenNotes.add(nc); }
        }
        const curHeading = entryHeading(hit) || '发音';
        const nextWithMeta = setEntryMeta(hit, { heading: curHeading, notes: mergedNotes });
        const patch = {};
        if (hit.archived) patch.archived = false;
        if (!hit.pos && posClean) patch.pos = posClean;
        if (!hit.meaning && meaningClean) patch.meaning = meaningClean;
        if (nextWithMeta.extra !== hit.extra) patch.extra = nextWithMeta.extra;
        if (Object.keys(patch).length) {
          await updateVocab(hit.id, patch);
          Object.assign(hit, patch);
        }
        reusedCount++;
        addedKeys.push(k);
      }
    }
    if (freshRows.length) {
      await insertOrReuseVocabRows(targetLearner, freshRows);
      addedCount = freshRows.length;
    }
    dropVocabCache(targetLearner);
    return { learner: targetLearner, addedCount, reusedCount, keys: addedKeys };
  }
  async function addReview(row) {
    if (mode === 'preview') { preview.reviews.push(row); return; }
    const {error} = await client().from('wayon_vocab_reviews').insert(row); if (error) throw error;
  }
  // ---------- Lossless Vocab Bucket Reorganization (zero physical DELETE on lessons/vocab/reviews) ----------
  function mergeVocabStatsPatch(target, source) {
    const right_count = (target.right_count || 0) + (source.right_count || 0);
    const wrong_count = (target.wrong_count || 0) + (source.wrong_count || 0);
    const box = Math.max(target.box || 0, source.box || 0);
    const tAt = target.last_quizzed_at || '', sAt = source.last_quizzed_at || '';
    const srcNewer = sAt && (!tAt || sAt > tAt);
    const last_quizzed_at = srcNewer ? source.last_quizzed_at : (target.last_quizzed_at || source.last_quizzed_at || null);
    const last_result = srcNewer ? (source.last_result || target.last_result || null) : (target.last_result || source.last_result || null);
    const tDue = target.due_date || '', sDue = source.due_date || '';
    const due_date = (tDue && sDue) ? (tDue < sDue ? tDue : sDue) : (tDue || sDue || null);
    const archived = Boolean(target.archived && source.archived);
    const patch = {right_count, wrong_count, box, last_quizzed_at, last_result, due_date, archived};
    if (!target.meaning && source.meaning) patch.meaning = source.meaning;
    if (!target.pos && source.pos) patch.pos = source.pos;
    if (!target.extra && source.extra) patch.extra = source.extra;
    return patch;
  }
  async function mergeVocabBuckets(sourceLearner, targetLearner) {
    const src = plainName(sourceLearner), dst = plainName(targetLearner);
    if (!src || !dst) throw new Error('请选择源词库和目标词库');
    if (src === dst) throw new Error('源词库和目标词库相同');
    const nowIso = new Date().toISOString();
    let movedLessons = 0, archivedLessons = 0, movedWords = 0, mergedWords = 0;
    const lessonRemap = new Map();
    if (mode === 'preview') {
      const dstLessons = (preview.lessons || []).filter(l => !l.archived_at && l.learner === dst);
      const srcLessons = (preview.lessons || []).filter(l => !l.archived_at && l.learner === src);
      for (const sl of srcLessons) {
        const slNo = lessonNo(sl.title), slSubj = subjectOf(sl.subject);
        const dup = dstLessons.find(dl => (sl.body_sha256 && dl.body_sha256 && sl.body_sha256 === dl.body_sha256)
          || (sl.lesson_date && sl.lesson_date === dl.lesson_date && slSubj === subjectOf(dl.subject) && slNo && slNo === lessonNo(dl.title)));
        if (dup) { sl.archived_at = nowIso; lessonRemap.set(sl.id, dup.id); archivedLessons++; }
        else { sl.learner = dst; sl.notion_synced_at = null; dstLessons.push(sl); movedLessons++; }
      }
      const dstWords = (preview.words || []).filter(w => w.learner === dst);
      const dstByKey = new Map(dstWords.map(w => [wordKey(w.word), w]));
      const srcWords = (preview.words || []).filter(w => w.learner === src);
      for (const sw of srcWords) {
        const k = wordKey(sw.word);
        const tw = dstByKey.get(k);
        if (tw) {
          Object.assign(tw, mergeVocabStatsPatch(tw, sw));
          (preview.reviews || []).forEach(rv => { if (rv.vocab_id === sw.id) rv.vocab_id = tw.id; });
          sw.archived = true;
          mergedWords++;
        } else {
          sw.learner = dst;
          if (sw.lesson_id && lessonRemap.has(sw.lesson_id)) sw.lesson_id = lessonRemap.get(sw.lesson_id);
          dstByKey.set(k, sw);
          movedWords++;
        }
      }
    } else {
      const dstLessons = await pageAll(() => client().from('wayon_lessons').select('id,learner,subject,lesson_date,title,body_sha256,archived_at,origin,lesson_code,fixed_no,saas_schedule_id,saas_course_tag').eq('learner', dst).is('archived_at', null));
      const srcLessons = await pageAll(() => client().from('wayon_lessons').select('id,learner,subject,lesson_date,title,body_sha256,archived_at,origin,lesson_code,fixed_no,saas_schedule_id,saas_course_tag').eq('learner', src).is('archived_at', null));
      for (const sl of srcLessons) {
        const slNo = lessonNo(sl.title), slSubj = subjectOf(sl.subject);
        const dup = dstLessons.find(dl => (sl.body_sha256 && dl.body_sha256 && sl.body_sha256 === dl.body_sha256)
          || (sl.lesson_date && sl.lesson_date === dl.lesson_date && slSubj === subjectOf(dl.subject) && slNo && slNo === lessonNo(dl.title)));
        if (dup) {
          const {error} = await client().from('wayon_lessons').update({archived_at: nowIso}).eq('id', sl.id);
          if (error) throw error;
          lessonRemap.set(sl.id, dup.id);
          archivedLessons++;
        } else {
          const {error} = await client().from('wayon_lessons').update({learner: dst, notion_synced_at: null}).eq('id', sl.id);
          if (error) {
            if (isDuplicatePgError(error)) {
              const {error: e2} = await client().from('wayon_lessons').update({archived_at: nowIso}).eq('id', sl.id);
              if (e2) throw e2;
              archivedLessons++;
            } else throw error;
          } else {
            dstLessons.push({...sl, learner: dst});
            movedLessons++;
          }
        }
      }
      const dstWords = await pageAll(() => client().from('wayon_vocab').select('*').eq('learner', dst));
      const dstByKey = new Map(dstWords.map(w => [wordKey(w.word), w]));
      const srcWords = await pageAll(() => client().from('wayon_vocab').select('*').eq('learner', src));
      for (const sw of srcWords) {
        const k = wordKey(sw.word);
        const tw = dstByKey.get(k);
        if (tw) {
          const patch = mergeVocabStatsPatch(tw, sw);
          const {error: e1} = await client().from('wayon_vocab').update(patch).eq('id', tw.id);
          if (e1) throw e1;
          const {error: e2} = await client().from('wayon_vocab_reviews').update({vocab_id: tw.id}).eq('vocab_id', sw.id);
          if (e2) throw e2;
          const {error: e3} = await client().from('wayon_vocab').update({archived: true}).eq('id', sw.id);
          if (e3) throw e3;
          Object.assign(tw, patch);
          mergedWords++;
        } else {
          const patch = {learner: dst};
          if (sw.lesson_id && lessonRemap.has(sw.lesson_id)) patch.lesson_id = lessonRemap.get(sw.lesson_id);
          const {error} = await client().from('wayon_vocab').update(patch).eq('id', sw.id);
          if (error) throw error;
          dstByKey.set(k, {...sw, ...patch});
          movedWords++;
        }
      }
    }
    // Sync custom kinds & ignored gap markers from source to target
    await Promise.all([loadKinds(), loadIgnored()]);
    for (const kindName of [...kindsOf(src)]) {
      await addKind(dst, kindName);
      await removeKind(src, kindName);
    }
    const srcGaps = [...(ignored || [])].filter(g => g.startsWith(src + '|'));
    const gapsBySubj = new Map();
    for (const gk of srcGaps) {
      const segs = gk.split('|'), subj = segs[1], no = Number(segs[2]);
      if (!subj || !Number.isFinite(no)) continue;
      if (!gapsBySubj.has(subj)) gapsBySubj.set(subj, []);
      gapsBySubj.get(subj).push(no);
    }
    for (const [subj, nos] of gapsBySubj.entries()) {
      await setIgnored(dst, subj, nos, true);
      await setIgnored(src, subj, nos, false);
    }
    index = null; bodies.clear(); customWords.clear();
    dropVocabCache(src); dropVocabCache(dst);
    return {movedLessons, archivedLessons, movedWords, mergedWords, target: dst};
  }
  async function renameVocabBucket(oldLearner, newLearner) {
    const oldName = plainName(oldLearner), nextName = plainName(newLearner);
    if (!oldName || !nextName) throw new Error('词库名称不能为空');
    if (oldName === nextName) return {movedLessons: 0, archivedLessons: 0, movedWords: 0, mergedWords: 0, target: nextName};
    return mergeVocabBuckets(oldName, nextName);
  }
  async function moveLessonToLearner(lessonId, targetLearner) {
    const dst = canonicalLearner(targetLearner, allLearners()) || plainName(targetLearner);
    if (!lessonId || !dst) throw new Error('请选择课程和目标学生');
    const nowIso = new Date().toISOString();
    let srcLearner = '', archivedDuplicate = false, movedWords = 0, mergedWords = 0;
    if (mode === 'preview') {
      const sl = (preview.lessons || []).find(l => l.id === lessonId);
      if (!sl) throw new Error('未找到该节课');
      srcLearner = sl.learner;
      if (srcLearner === dst) return {archivedDuplicate: false, movedWords: 0, mergedWords: 0, target: dst};
      const slNo = lessonNo(sl.title), slSubj = subjectOf(sl.subject);
      const dup = (preview.lessons || []).find(dl => !dl.archived_at && dl.learner === dst && dl.id !== sl.id
        && ((sl.body_sha256 && dl.body_sha256 && sl.body_sha256 === dl.body_sha256)
          || (sl.lesson_date && sl.lesson_date === dl.lesson_date && slSubj === subjectOf(dl.subject) && slNo && slNo === lessonNo(dl.title))));
      if (dup) { sl.archived_at = nowIso; archivedDuplicate = true; }
      else { sl.learner = dst; sl.notion_synced_at = null; }
      const dstWords = (preview.words || []).filter(w => w.learner === dst);
      const dstByKey = new Map(dstWords.map(w => [wordKey(w.word), w]));
      const lessonWs = (preview.words || []).filter(w => w.lesson_id === lessonId && w.learner === srcLearner);
      for (const sw of lessonWs) {
        const k = wordKey(sw.word), tw = dstByKey.get(k);
        if (tw) {
          Object.assign(tw, mergeVocabStatsPatch(tw, sw));
          (preview.reviews || []).forEach(rv => { if (rv.vocab_id === sw.id) rv.vocab_id = tw.id; });
          sw.archived = true;
          mergedWords++;
        } else {
          sw.learner = dst;
          if (dup) sw.lesson_id = dup.id;
          dstByKey.set(k, sw);
          movedWords++;
        }
      }
    } else {
      const {data: sl, error: fetchErr} = await client().from('wayon_lessons').select('*').eq('id', lessonId).single();
      if (fetchErr || !sl) throw fetchErr || new Error('未找到该节课');
      srcLearner = sl.learner;
      if (srcLearner === dst) return {archivedDuplicate: false, movedWords: 0, mergedWords: 0, target: dst};
      const dstLessons = await pageAll(() => client().from('wayon_lessons').select('id,learner,subject,lesson_date,title,body_sha256,origin,lesson_code,fixed_no,saas_schedule_id,saas_course_tag').eq('learner', dst).is('archived_at', null));
      const slNo = lessonNo(sl.title), slSubj = subjectOf(sl.subject);
      const dup = dstLessons.find(dl => (sl.body_sha256 && dl.body_sha256 && sl.body_sha256 === dl.body_sha256)
        || (sl.lesson_date && sl.lesson_date === dl.lesson_date && slSubj === subjectOf(dl.subject) && slNo && slNo === lessonNo(dl.title)));
      if (dup) {
        const {error} = await client().from('wayon_lessons').update({archived_at: nowIso}).eq('id', lessonId);
        if (error) throw error;
        archivedDuplicate = true;
      } else {
        const {error} = await client().from('wayon_lessons').update({learner: dst, notion_synced_at: null}).eq('id', lessonId);
        if (error) throw error;
      }
      const dstWords = await pageAll(() => client().from('wayon_vocab').select('*').eq('learner', dst));
      const dstByKey = new Map(dstWords.map(w => [wordKey(w.word), w]));
      const lessonWs = await pageAll(() => client().from('wayon_vocab').select('*').eq('lesson_id', lessonId).eq('learner', srcLearner));
      for (const sw of lessonWs) {
        const k = wordKey(sw.word), tw = dstByKey.get(k);
        if (tw) {
          const patch = mergeVocabStatsPatch(tw, sw);
          const {error: e1} = await client().from('wayon_vocab').update(patch).eq('id', tw.id);
          if (e1) throw e1;
          const {error: e2} = await client().from('wayon_vocab_reviews').update({vocab_id: tw.id}).eq('vocab_id', sw.id);
          if (e2) throw e2;
          const {error: e3} = await client().from('wayon_vocab').update({archived: true}).eq('id', sw.id);
          if (e3) throw e3;
          mergedWords++;
        } else {
          const patch = {learner: dst};
          if (dup) patch.lesson_id = dup.id;
          const {error} = await client().from('wayon_vocab').update(patch).eq('id', sw.id);
          if (error) throw error;
          dstByKey.set(k, {...sw, ...patch});
          movedWords++;
        }
      }
    }
    index = null; bodies.delete(lessonId); customWords.delete(lessonId);
    dropVocabCache(srcLearner); dropVocabCache(dst);
    return {archivedDuplicate, movedWords, mergedWords, target: dst};
  }
  const listInFlight = new Map();
  async function getLists(day, student) {
    const k = day + '|' + student;
    if (listCache.has(k)) {
      const hit = listCache.get(k);
      for (const p of ['课前', '课后', '补充', '错词']) if (!Array.isArray(hit[p])) hit[p] = [];
      return hit;
    }
    if (listInFlight.has(k)) return listInFlight.get(k);
    const reqOwner = activeOwner, reqMode = mode;
    const loadPromise = (async () => {
      const lists = {课前: [], 课后: [], 补充: [], 错词: []};
      if (reqMode === 'preview') Object.assign(lists, JSON.parse(localStorage.getItem('wayon-vocab-lists-' + k) || '{}'));
      else if (reqMode === 'cloud') {
        const {data, error} = await client().from('wayon_vocab_lists').select('phase,items').eq('day', day).eq('student', student);
        if (error) throw error; for (const r of data) lists[r.phase] = r.items || [];
      }
      for (const p of ['课前', '课后', '补充', '错词']) if (!Array.isArray(lists[p])) lists[p] = [];
      if (activeOwner !== reqOwner || mode !== reqMode) return lists;
      const existing = listCache.get(k);
      if (existing) {
        for (const p of ['课前', '课后', '补充', '错词']) {
          const pk = k + '|' + p;
          if (!pendingSaves.has(pk) && !savingListKeys.has(pk) && (!Array.isArray(existing[p]) || !existing[p].length) && lists[p].length) {
            existing[p] = lists[p];
          }
        }
        return existing;
      }
      listCache.set(k, lists);
      return lists;
    })();
    listInFlight.set(k, loadPromise);
    try { return await loadPromise; }
    finally { if (listInFlight.get(k) === loadPromise) listInFlight.delete(k); }
  }
  const saveTimers = new Map();
  const pendingSaves = new Map();
  const savingListKeys = new Set();
  const flushingByKey = new Map();
  const isTypingInVq = v => {
    const ae = document.activeElement;
    return Boolean(ae && v?.contains?.(ae) && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName || ''));
  };
  async function flushSaveKey(k) {
    const t = saveTimers.get(k);
    if (t !== undefined) { clearTimeout(t); saveTimers.delete(k); }
    while (flushingByKey.has(k)) {
      await flushingByKey.get(k).catch(() => {});
    }
    const t2 = saveTimers.get(k);
    if (t2 !== undefined) { clearTimeout(t2); saveTimers.delete(k); }
    const entry = pendingSaves.get(k);
    if (!entry) return;
    pendingSaves.delete(k);
    const {day, student, phase} = entry;
    const cacheKey = day + '|' + student;
    let resolveGate;
    const gate = new Promise(r => { resolveGate = r; });
    flushingByKey.set(k, gate);
    savingListKeys.add(k);
    try {
      const cached = listCache.get(cacheKey);
      const liveItems = cached?.[phase];
      const items = Array.isArray(liveItems) ? liveItems.slice() : (Array.isArray(entry.items) ? entry.items.slice() : null);
      if (!Array.isArray(items)) return;
      if (mode === 'preview') {
        const toStore = cached ? {...cached, [phase]: items} : {课前: [], 课后: [], 补充: [], 错词: [], [phase]: items};
        localStorage.setItem('wayon-vocab-lists-' + cacheKey, JSON.stringify(toStore));
      } else if (mode === 'cloud') {
        const {error} = await client().from('wayon_vocab_lists').upsert({day, student, phase, items}, {onConflict: 'owner_id,day,student,phase'});
        if (error) throw error;
      }
      flash('已保存');
    } catch (e) { flash('保存失败：' + (e.message || e), true); }
    finally {
      savingListKeys.delete(k);
      if (flushingByKey.get(k) === gate) flushingByKey.delete(k);
      resolveGate();
    }
  }
  function flushAllPendingSaves() {
    for (const k of [...pendingSaves.keys()]) void flushSaveKey(k);
  }
  function saveList(day, student, phase, opts = {}) {
    const cacheKey = day + '|' + student;
    const k = cacheKey + '|' + phase;
    let items = Array.isArray(opts?.items) ? opts.items : listCache.get(cacheKey)?.[phase];
    if (Array.isArray(opts?.items)) {
      let cachedObj = listCache.get(cacheKey);
      if (!cachedObj) {
        cachedObj = {课前: [], 课后: [], 补充: [], 错词: []};
        listCache.set(cacheKey, cachedObj);
      }
      if (cachedObj[phase] !== opts.items) cachedObj[phase] = opts.items;
      items = opts.items;
    }
    try {
      const st = displayStudent(student);
      if (Array.isArray(items) && st) {
        if (items.length && typeof dayActiveQuiz !== 'undefined' && dayActiveQuiz.has(day)) {
          dayActiveQuiz.get(day).add(st);
        }
        if (phase === '课前' && typeof preQuizCountCache !== 'undefined') {
          let m = preQuizCountCache.get(day);
          if (!m) { m = new Map(); preQuizCountCache.set(day, m); }
          m.set(keyOf(st), items.length);
          if (typeof preQuizSigCache !== 'undefined') {
            let sm = preQuizSigCache.get(day);
            if (!sm) { sm = new Map(); preQuizSigCache.set(day, sm); }
            sm.set(keyOf(st), preQuizListSig(items));
          }
        }
      }
    } catch {}
    clearTimeout(saveTimers.get(k));
    saveTimers.delete(k);
    pendingSaves.set(k, {day, student, phase, items: Array.isArray(items) ? items.slice() : null});
    if (opts?.immediate) {
      void flushSaveKey(k);
    } else {
      saveTimers.set(k, setTimeout(() => void flushSaveKey(k), 500));
    }
  }
  async function sha256(text) {
    if (globalThis.crypto?.subtle?.digest && typeof TextEncoder !== 'undefined') {
      const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
    }
    if (typeof globalThis.wayonVocabShare?.sha256HexSync === 'function') {
      return globalThis.wayonVocabShare.sha256HexSync(text);
    }
    const K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    const utf8 = unescape(encodeURIComponent(String(text ?? '')));
    const bitLen = utf8.length * 8;
    const words = [];
    for (let i = 0; i < utf8.length; i++) words[i >> 2] |= (utf8.charCodeAt(i) & 0xff) << (24 - (i % 4) * 8);
    words[bitLen >> 5] |= 0x80 << (24 - (bitLen % 32));
    words[(((bitLen + 64) >> 9) << 4) + 14] = Math.floor(bitLen / 0x100000000);
    words[(((bitLen + 64) >> 9) << 4) + 15] = bitLen >>> 0;
    let h0=0x6a09e667,h1=0xbb67ae85,h2=0x3c6ef372,h3=0xa54ff53a,h4=0x510e527f,h5=0x9b05688c,h6=0x1f83d9ab,h7=0x5be0cd19;
    const w = new Array(64), rr = (v, n) => (v >>> n) | (v << (32 - n));
    for (let i = 0; i < words.length; i += 16) {
      for (let t = 0; t < 16; t++) w[t] = words[i + t] | 0;
      for (let t = 16; t < 64; t++) {
        const s0 = rr(w[t-15],7) ^ rr(w[t-15],18) ^ (w[t-15]>>>3);
        const s1 = rr(w[t-2],17) ^ rr(w[t-2],19) ^ (w[t-2]>>>10);
        w[t] = (w[t-16] + s0 + w[t-7] + s1) | 0;
      }
      let a=h0,b=h1,c=h2,d=h3,e=h4,f=h5,g=h6,h=h7;
      for (let t = 0; t < 64; t++) {
        const S1 = rr(e,6) ^ rr(e,11) ^ rr(e,25), ch = (e & f) ^ (~e & g), t1 = (h + S1 + ch + K[t] + w[t]) | 0;
        const S0 = rr(a,2) ^ rr(a,13) ^ rr(a,22), maj = (a & b) ^ (a & c) ^ (b & c), t2 = (S0 + maj) | 0;
        h=g; g=f; f=e; e=(d+t1)|0; d=c; c=b; b=a; a=(t1+t2)|0;
      }
      h0=(h0+a)|0; h1=(h1+b)|0; h2=(h2+c)|0; h3=(h3+d)|0; h4=(h4+e)|0; h5=(h5+f)|0; h6=(h6+g)|0; h7=(h7+h)|0;
    }
    return [h0,h1,h2,h3,h4,h5,h6,h7].map(v => (v >>> 0).toString(16).padStart(8, '0')).join('');
  }

  // Local transactions finish before the UI reports saved. Cloud backups run separately.
  let localDB = null;
  const LOCAL_PREFIX = 'wayon-vocab-local-v1:';
  function openLocalDB() {
    if (!globalThis.indexedDB) return Promise.resolve(null);
    if (!localDB) localDB = new Promise((resolve, reject) => {
      const request = indexedDB.open('wayon-vocab-local-v1', 1);
      request.onupgradeneeded = () => { const s = request.result.createObjectStore('records', {keyPath: 'key'}); s.createIndex('pendingOwner', ['owner', 'status']); };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => { localDB = null; reject(Error('本机存储不可用')); };
      request.onblocked = () => { localDB = null; reject(Error('请关闭旧工作台窗口后重试保存')); };
    });
    return localDB;
  }
  async function localRecord(key) {
    const db = await openLocalDB();
    if (!db) { const raw = localStorage.getItem(LOCAL_PREFIX + key); return raw ? JSON.parse(raw) : null; }
    return new Promise((resolve, reject) => { const r = db.transaction('records').objectStore('records').get(key); r.onsuccess = () => resolve(r.result || null); r.onerror = () => reject(Error('本机记录读取失败')); });
  }
  async function localRecords(records) {
    const db = await openLocalDB();
    if (!db) { for (const r of records) localStorage.setItem(LOCAL_PREFIX + r.key, JSON.stringify(r)); return; }
    await new Promise((resolve, reject) => { const tx = db.transaction('records', 'readwrite'); records.forEach(r => tx.objectStore('records').put(r)); tx.oncomplete = resolve; tx.onerror = tx.onabort = () => reject(Error('本机保存失败，请保留当前窗口重试')); });
  }
  async function pendingBackups(owner) {
    const db = await openLocalDB();
    if (!db) {
      const rows = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!k?.startsWith(LOCAL_PREFIX)) continue; const r = JSON.parse(localStorage.getItem(k)); if (r.owner === owner && r.status === 'pending') rows.push(r); }
      return rows;
    }
    return new Promise((resolve, reject) => { const r = db.transaction('records').objectStore('records').index('pendingOwner').getAll(IDBKeyRange.only([owner, 'pending'])); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(Error('本机待备份记录读取失败')); });
  }
  function vocabDeadline(work, ms = 10000) {
    let timer; return Promise.race([work, new Promise((_, reject) => { timer = setTimeout(() => reject(Error('备份暂未完成')), ms); })]).finally(() => clearTimeout(timer));
  }
  const backupRunning = new Set(), backupListeners = new Map(), backupRetry = new Map(), backupRetryStep = new Map();
  function backupStatus(key, text) {
    const fn = backupListeners.get(key);
    if (!fn) return;
    if (fn(text) === false) backupListeners.delete(key);
  }
  function retryVocabBackup(owner) {
    if (backupRetry.has(owner)) return;
    const step = Math.min(4, backupRetryStep.get(owner) || 0);
    backupRetryStep.set(owner, step + 1);
    const delay = Math.min(300000, 30000 * (2 ** step));
    const t = setTimeout(() => { backupRetry.delete(owner); void flushVocabBackups(owner); }, delay);
    if (typeof t === 'object' && t?.unref) t.unref();
    backupRetry.set(owner, t);
  }
  async function pendingStatus(owner, text) { for (const r of await pendingBackups(owner)) backupStatus(r.key, text); }
  async function flushVocabBackups(owner) {
    if (!owner || owner === 'preview' || backupRunning.has(owner)) return;
    backupRunning.add(owner);
    try {
      const c = client(); if (!c) { await pendingStatus(owner, '已存本机 · 登录后备份'); return; }
      const {data, error} = await vocabDeadline(c.auth.getSession());
      if (error || data?.session?.user?.id !== owner) { await pendingStatus(owner, '已存本机 · 原账号登录后备份'); return; }
      for (const record of await pendingBackups(owner)) {
        const row = record.value;
        try {
          const {data: saved, error: e} = await vocabDeadline(c.from('wayon_vocab_sessions').upsert(row, {onConflict: 'id', ignoreDuplicates: true}).select('id,owner_id,payload_hash'));
          if (e) throw e;
          let ack = saved?.[0];
          if (!ack) { const check = await vocabDeadline(c.from('wayon_vocab_sessions').select('id,owner_id,payload_hash').eq('id', row.id).eq('owner_id', owner).single()); if (check.error) throw check.error; ack = check.data; }
          if (ack?.id !== row.id || ack?.owner_id !== owner || ack?.payload_hash !== row.payload_hash) throw Error('备份内容不一致');
          await localRecords([{...record, status: 'backed_up'}]);
          backupRetryStep.delete(owner);
          backupStatus(record.key, '已备份 · 下班统一处理');
        } catch (err) {
          if (isPermanentPgError(err)) {
            try { await localRecords([{...record, status: 'failed_permanent', error: String(err?.code || '') + ' ' + String(err?.message || err)}]); } catch {}
            backupStatus(record.key, '备份格式异常 · 本机保留');
            if (typeof flash === 'function') flash('有一条旧抽背备份无法上传（已跳过，不影响后续备份）', true);
            continue;
          }
          backupStatus(record.key, '已存本机 · 备份待重试');
          retryVocabBackup(owner);
          break;
        }
      }
    } catch { try { await pendingStatus(owner, '已存本机 · 备份待重试'); } catch {} retryVocabBackup(owner); }
    finally { backupRunning.delete(owner); }
  }
  const draftKey = (owner, day, student, phase, batchKey = '') => batchKey
    ? 'draft:' + JSON.stringify([owner, student, phase, batchKey])
    : 'draft:' + JSON.stringify([owner, student, phase]);
  const phaseHistoryKey = (owner, day, student, phase) => 'results:' + JSON.stringify([owner, day, student, phase]);
  const suppHistoryKey = (owner, day, student) => phaseHistoryKey(owner, day, student, '补充');
  const wrongHistoryKey = (owner, day, student) => phaseHistoryKey(owner, day, student, '错词');
  const sessionKey = r => r?.session_id || r?.payload?.session_id || r?.id || '';
  const sessionTime = r => String(r?.payload?.saved_at || r?.created_at || '');
  function mergeCompletedSessions(localList, singleLocal, cloudRows, day) {
    const byKey = new Map();
    const put = r => {
      if (!r || r.state !== 'completed' || r.payload?.day !== day || r.payload?.re_quiz) return;
      const k = sessionKey(r); if (!k) return;
      const prev = byKey.get(k);
      if (!prev || sessionTime(r) > sessionTime(prev) || ((r.payload?.items?.length || 0) > (prev.payload?.items?.length || 0))) byKey.set(k, r);
    };
    (Array.isArray(localList) ? localList : []).forEach(put);
    put(singleLocal);
    (Array.isArray(cloudRows) ? cloudRows : []).forEach(put);
    return [...byKey.values()].sort((a, b) => sessionTime(a).localeCompare(sessionTime(b)));
  }
  const suppCloudCache = new Map(), wrongCloudCache = new Map(), sessionCloudCache = new Map(), freshSuppLists = new Set(), freshWrongLists = new Set(), wrongSourceCache = new Map();
  async function allLocalCompletedSessions(owner, student) {
    const out = [], targetDisp = displayStudent(student);
    const accept = val => {
      if (!val || val.state !== 'completed' || val.payload?.re_quiz) return;
      const st = val.student || val.payload?.student || '';
      if (displayStudent(st) === targetDisp || isSameCanonicalBucket(st, student)) out.push(val);
    };
    try {
      const db = await openLocalDB();
      if (!db) {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (!k?.startsWith(LOCAL_PREFIX)) continue;
          try {
            const rec = JSON.parse(localStorage.getItem(k) || 'null');
            if (owner && rec?.owner && rec.owner !== owner) continue;
            if (Array.isArray(rec?.value)) rec.value.forEach(accept);
            else accept(rec?.value);
          } catch {}
        }
        return out;
      }
      const allRecs = await new Promise(resolve => {
        const req = db.transaction('records').objectStore('records').getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve([]);
      });
      for (const rec of allRecs) {
        if (owner && rec?.owner && rec.owner !== owner) continue;
        if (Array.isArray(rec?.value)) rec.value.forEach(accept);
        else accept(rec?.value);
      }
    } catch {}
    return out;
  }
  async function retireDraft(key) {
    if (!key) return;
    try {
      const existing = await localRecord(key);
      if (existing?.value?.state === 'draft') {
        await localRecords([{...existing, status: 'discarded', value: {...existing.value, state: 'discarded', discarded_at: new Date().toISOString()}}]);
      }
    } catch {}
  }

  // ---------- Learner mapping: a student's words live in their own folder and in their class folders ----------
  const PERSON_ALIAS_GROUPS = [
    ['卢泰戈', 'Tiger', '泰戈'],
    ['郭璟', 'Jack', 'guojing'],
    ['叶雅蕙', 'Amber'],
    ['徐畅', 'Amy'],
    ['吴洋亿', 'George'],
    ['何昊隆', 'Dino'],
    ['Iven', 'Ivan'],
    ['李洪睿', '朱洪睿', 'John'],
    ['胡博文', 'Ares'],
    ['陈昭卓', 'James'],
    ['丁嘉宝', '嘉宝'],
    ['聂彦如', '彦如'],
    ['陈书进', '书进'],
    ['潘韬薄', '韬薄'],
    ['陈芊妤', '芊妤'],
    ['朱宸萱', '宸萱'],
    ['陈雨轩', '雨轩'],
    ['汪梓培', '梓培'],
    ['曾俊皓', '俊皓'],
    ['曾钰轩', '钰轩'],
    ['潘俊杰', '俊杰'],
    ['陈若晨', '若晨'],
    ['王佳乐', '佳乐', '王子'],
    ['王浩东', '浩东'],
    ['黄小雅', '小雅'],
    ['张依辰', '依辰'],
    ['余俊林', '俊林'],
  ];
  function expandPersonAliases(raw) {
    const base = stripCourseSuffix(raw);
    const out = new Set();
    const add = v => { const s = String(v || '').trim(); if (s && !COURSE_ACRONYM.test(s)) out.add(s); };
    add(base);
    for (const m of base.matchAll(/[A-Za-z][A-Za-z0-9'.-]*/g)) {
      if (m[0].length >= 2) add(m[0]);
    }
    const zh = base.replace(/[A-Za-z0-9_.\-\s'’]+/g, '').trim();
    if (zh.length >= 2) add(zh);
    const curLower = new Set([...out].map(x => x.toLowerCase()));
    for (const grp of PERSON_ALIAS_GROUPS) {
      if (grp.some(g => curLower.has(g.toLowerCase()))) grp.forEach(add);
    }
    return [...out];
  }
  const PY_BOUNDARIES = [
    ['a', '阿'], ['b', '八'], ['c', '嚓'], ['d', '哒'], ['e', '妸'], ['f', '发'], ['g', '旮'],
    ['h', '哈'], ['j', '讥'], ['k', '咔'], ['l', '垃'], ['m', '妈'], ['n', '拿'], ['o', '噢'],
    ['p', '啪'], ['q', '期'], ['r', '然'], ['s', '撒'], ['t', '塌'], ['w', '挖'], ['x', '昔'],
    ['y', '压'], ['z', '匝']
  ];
  const PY_POLY = { 曾: 'z', 沈: 's', 仇: 'q', 单: 's', 查: 'z', 解: 'x', 区: 'o', 覃: 'q', 翟: 'z', 褚: 'c', 朴: 'p', 阚: 'k', 缪: 'm', 盛: 's', 藏: 'z' };
  let pyCollator;
  function pyCharInitial(ch) {
    if (PY_POLY[ch]) return PY_POLY[ch];
    if (!/[\u4e00-\u9fff]/.test(ch)) return '';
    if (pyCollator === undefined) {
      try { pyCollator = new Intl.Collator('zh-CN-u-co-pinyin'); } catch { pyCollator = null; }
    }
    if (!pyCollator || pyCollator.compare(ch, PY_BOUNDARIES[0][1]) < 0) return '';
    for (let i = PY_BOUNDARIES.length - 1; i >= 0; i--) {
      if (pyCollator.compare(ch, PY_BOUNDARIES[i][1]) >= 0) return PY_BOUNDARIES[i][0];
    }
    return '';
  }
  const normSearch = v => String(v ?? '').normalize('NFKC').toLowerCase().trim();
  function pinyinInitials(v) {
    let out = '';
    for (const ch of normSearch(v)) {
      if (/[a-z0-9]/.test(ch)) out += ch;
      else out += pyCharInitial(ch);
    }
    return out;
  }
  function buildDataAliasMap() {
    const map = new Map();
    const link = tokens => {
      const clean = [...new Set(tokens.map(normSearch).filter(Boolean))];
      if (clean.length < 2) return;
      for (const a of clean) {
        let s = map.get(a);
        if (!s) { s = new Set(); map.set(a, s); }
        for (const b of clean) if (b !== a) s.add(b);
      }
    };
    PERSON_ALIAS_GROUPS.forEach(link);
    try {
      const raw = pageData();
      const visit = v => {
        if (typeof v !== 'string' || !v.trim() || parts(v).length !== 1) return;
        link(expandPersonAliases(v));
      };
      for (const [k, val] of Object.entries(raw || {})) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Array.isArray(val)) val.forEach(r => { visit(r?.[0]); visit(r?.[4]); });
      }
      Object.values(raw?._plan || {}).forEach(arr => Array.isArray(arr) && arr.forEach(r => { visit(r?.[0]); visit(r?.[4]); }));
      Object.values(raw?._notice || {}).forEach(arr => Array.isArray(arr) && arr.forEach(r => visit(r?.[0])));
      (raw?._chasing || []).forEach(r => { visit(r?.name); visit(r?.task_title); });
    } catch {}
    return map;
  }
  function buildLearnerSearchEntry(label, extraTexts = [], aliasMap = null) {
    const map = aliasMap || buildDataAliasMap();
    const primary = new Set(), all = new Set();
    const pushToken = (tok, isPrimary = false) => {
      const n = normSearch(tok);
      if (!n) return;
      all.add(n);
      const py = pinyinInitials(n);
      if (py) all.add(py);
      if (isPrimary) { primary.add(n); if (py) primary.add(py); }
    };
    const members = parts(label);
    const single = members.length <= 1;
    pushToken(label, true);
    pushToken(String(label || '').replace(/\//g, '、'), true);
    for (const m of members) {
      for (const a of expandPersonAliases(m)) {
        pushToken(a, single);
        for (const sib of (map.get(normSearch(a)) || [])) pushToken(sib, single);
      }
    }
    for (const ex of extraTexts) pushToken(ex, false);
    return { rawLower: normSearch(label), primary, haystack: [...all].join('\n') };
  }
  function matchStudentSearch(entry, rawQuery) {
    const q = normSearch(rawQuery);
    if (!q) return true;
    if (entry.haystack.includes(q)) return true;
    const tokens = q.split(/[\s&＆/／、,，]+/).filter(Boolean);
    return tokens.length > 0 && tokens.every(t => entry.haystack.includes(t));
  }
  function rankStudentSearch(entry, rawQuery) {
    const q = normSearch(rawQuery);
    if (!q) return 0;
    if (entry.rawLower === q || entry.primary.has(q)) return 0;
    if (entry.rawLower.includes(q)) return 1;
    return 2;
  }
  function matchLessonQuery(l, rawQuery) {
    const q = normSearch(rawQuery);
    if (!q) return true;
    const no = lessonNo(l.title);
    const fixedNo = validFixedNo(l.fixed_no);
    const d = String(l.lesson_date || ''), mdSlash = md(d);
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
    const dateVariants = m ? [d, mdSlash, `${+m[2]}-${+m[3]}`, `${+m[2]}.${+m[3]}`, `${m[2]}${m[3]}`, `${+m[2]}月${+m[3]}日`] : [mdSlash];
    const subj = String(l.subject || ''), subjNorm = subjectOf(subj);
    const hay = normSearch([l.title || '', subj, subjNorm, l.learner || '', l.lesson_code || '', l.saas_course_tag || '', fixedNo ? `#${fixedNo}` : '', no ? `l${no}` : '', ...dateVariants].join('\n'))
      + '\n' + pinyinInitials([l.title || '', subj, subjNorm, l.learner || ''].join(' '));
    if (hay.includes(q)) return true;
    const tokens = q.split(/\s+/).filter(Boolean);
    return tokens.length > 0 && tokens.every(t => hay.includes(t));
  }
  function matchWordQuery(r, rawQuery) {
    const q = normSearch(rawQuery);
    if (!q) return true;
    const hay = normSearch([r.word || '', r.pos || '', r.meaning || '', r.extra || '', r.subject || '', subjectOf(r.subject), r.learner || ''].join('\n'));
    if (hay.includes(q)) return true;
    const tokens = q.split(/\s+/).filter(Boolean);
    return tokens.length > 0 && tokens.every(t => hay.includes(t));
  }
  function prepSearchInput(el, placeholder, ariaLabel) {
    el.type = 'search';
    el.placeholder = placeholder;
    el.setAttribute('aria-label', ariaLabel || placeholder);
    el.setAttribute('autocorrect', 'off');
    el.setAttribute('autocapitalize', 'none');
    el.setAttribute('autocomplete', 'off');
    el.spellcheck = false;
    return el;
  }
  const isImeComposing = e => !!(e?.isComposing || e?.keyCode === 229);
  const isAsciiToken = s => /^[\x00-\x7F]+$/.test(s);
  function aliasMatch(a, b) {
    const x = String(a || '').trim(), y = String(b || '').trim();
    if (!x || !y) return false;
    const lx = x.toLowerCase(), ly = y.toLowerCase();
    if (lx === ly) return true;
    if (isAsciiToken(x) || isAsciiToken(y)) return false;
    const zx = x.replace(/[A-Za-z0-9_.\-\s'’]+/g, ''), zy = y.replace(/[A-Za-z0-9_.\-\s'’]+/g, '');
    return zx.length >= 2 && zy.length >= 2 && (zx.includes(zy) || zy.includes(zx));
  }
  function studentRawAliases(student) {
    const out = [student];
    try {
      let raw = null;
      try { raw = DATA; } catch {}
      if (!raw) raw = globalThis.DATA || (typeof window !== 'undefined' ? window.DATA : null);
      if (!raw) return out;
      const target = expandPersonAliases(student);
      const consider = v => {
        if (typeof v !== 'string' || !v.trim() || parts(v).length !== 1) return;
        const disp = plainName(globalThis.wayonDisplayName?.(v) || v);
        if (plainName(student) === disp || expandPersonAliases(v).some(a => target.some(t => aliasMatch(a, t)))) out.push(v);
      };
      for (const [k, val] of Object.entries(raw)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Array.isArray(val)) val.forEach(r => { consider(r?.[0]); consider(r?.[4]); });
      }
      Object.values(raw._plan || {}).forEach(arr => Array.isArray(arr) && arr.forEach(r => { consider(r?.[0]); consider(r?.[4]); }));
      Object.values(raw._notice || {}).forEach(arr => Array.isArray(arr) && arr.forEach(r => consider(r?.[0])));
      (raw._chasing || []).forEach(r => { consider(r?.name); consider(r?.task_title); });
    } catch {}
    return [...new Set(out)];
  }
  function learnersFor(student, all, extraRaw = []) {
    const aliases = [...new Set([...studentRawAliases(student), ...extraRaw].flatMap(expandPersonAliases))];
    const latest = new Map();
    (index || []).forEach(l => {
      const d = String(l.lesson_date || '');
      if (d > (latest.get(l.learner) || '')) latest.set(l.learner, d);
    });
    return all
      .filter(l => parts(l).some(p => expandPersonAliases(p).some(px => aliases.some(a => aliasMatch(px, a)))))
      .sort((a, b) => (parts(a).length > 1 ? 1 : 0) - (parts(b).length > 1 ? 1 : 0)
        || (latest.get(b) || '').localeCompare(latest.get(a) || '')
        || a.localeCompare(b, 'zh'));
  }
  const allLearners = () => {
    const names = new Set((index || []).map(l => l.learner));
    if (mode === 'preview' && Array.isArray(preview?.words)) preview.words.forEach(w => { if (!w.archived && w.learner) names.add(w.learner); });
    return [...names].filter(Boolean).sort((a, b) => a.localeCompare(b, 'zh'));
  };

  // ---------- Styles ----------
  const style = make('style'); style.id = 'wayon-vocab-style'; style.textContent = `
    #nav-feedback:before,#nav-library:before{display:none!important}#nav-feedback,#nav-library{position:relative}#nav-feedback[data-todo]:after{content:attr(data-todo);position:absolute;top:-3px;right:-5px;min-width:16px;height:16px;padding:0 4px;box-sizing:border-box;border-radius:8px;background:var(--bad,#d93025);color:#fff;font:600 10px/16px -apple-system,BlinkMacSystemFont,sans-serif;text-align:center;pointer-events:none}#nav-feedback svg,#nav-library svg{width:19px;height:19px;flex:none}
    body[data-feedback-open] #tabs button:not(#nav-feedback),body[data-library-open] #tabs button:not(#nav-library){background:transparent!important;color:var(--fg-secondary)!important}
    body[data-feedback-open] #list,body[data-feedback-open] .workspace-top-bar,body[data-feedback-open] .workspace-sub-bar,body[data-feedback-open] #aircon-panel,body[data-feedback-open] #memo-panel,body[data-feedback-open] #mocks-panel,body[data-feedback-open] #ledger-panel,body[data-feedback-open] #library-panel,body[data-feedback-open] .sidebar-footer .bar,body[data-library-open] #list,body[data-library-open] .workspace-top-bar,body[data-library-open] .workspace-sub-bar,body[data-library-open] .ux-topbar-panel,body[data-library-open] #aircon-panel,body[data-library-open] #memo-panel,body[data-library-open] #memo-today-banner,body[data-library-open] #schedule-change-banner,body[data-library-open] #mocks-panel,body[data-library-open] #ledger-panel,body[data-library-open] #feedback-panel,body[data-library-open] #schedule-refresh,body[data-library-open] #reset,body[data-library-open] #workflow-tools,body[data-library-open] .sidebar-footer .bar{display:none!important}
    #feedback-panel,#library-panel{width:100%}#feedback-panel[hidden],#library-panel[hidden]{display:none!important}
    .lib-passages-body{width:100%}
    .fb-head{display:flex;align-items:center;gap:10px;flex-wrap:nowrap;margin-bottom:14px}
    .fb-head.fb-topbar{position:relative;z-index:30;min-height:52px;padding:8px 10px;border-radius:var(--wayon-r-bar,26px);background:var(--wayon-panel-bg,var(--card));border:1px solid var(--wayon-panel-border,var(--line));box-shadow:var(--wayon-panel-shadow,var(--shadow-card));backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);box-sizing:border-box}
    .fb-topbar-right{margin-left:auto;display:inline-flex;align-items:center;gap:8px;flex:0 0 auto;min-width:0}
    .fb-topbar-right.fb-search-group{flex:1 1 auto;justify-content:flex-end}
    .fb-topbar .fb-today-bar{margin:0 0 0 auto;padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;display:inline-flex;align-items:center;gap:8px;flex:0 0 auto}
    .fb-topbar .fb-top-search{height:36px;min-height:36px;padding:0 14px;border:0;border-radius:var(--wayon-r-pill,999px);background:var(--apple-surface,var(--card));color:var(--fg);box-shadow:inset 0 1px 0 var(--apple-card-rim,rgba(255,255,255,.9)),0 1px 3px var(--apple-glass-shadow-tight,rgba(0,0,0,.04)),0 0 0 .5px var(--apple-input-ring,var(--line-strong,rgba(0,0,0,.1)));flex:0 1 220px;min-width:110px;width:min(220px,100%);font-size:13.5px}
    .fb-topbar .fb-top-search:focus{outline:none;box-shadow:0 0 0 2.5px color-mix(in srgb,var(--wayon-ink,#18181b) 12%,transparent),0 0 0 1px color-mix(in srgb,var(--wayon-ink,#18181b) 28%,transparent)}
    .fb-learner-name{font-size:16px;font-weight:700;letter-spacing:-.015em;color:var(--fg);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .fb-tabs{display:inline-flex;gap:2px;padding:3px;border-radius:var(--wayon-r-pill,999px);background:var(--apple-seg-track,var(--code-bg));border:1px solid var(--line);flex:0 0 auto}
    .fb-tabs button{min-height:32px;height:32px;padding:0 14px;border:0;border-radius:var(--wayon-r-pill,999px);background:transparent;color:var(--muted);font:inherit;font-size:13px;font-weight:550;cursor:pointer;white-space:nowrap;flex:none}
    .fb-tabs button.on{background:var(--card);color:var(--fg);box-shadow:0 1px 3px rgba(0,0,0,.12)}
    .fb-icon-btn{width:36px;min-width:36px;height:36px;min-height:36px;padding:0;margin-block:0;border:0;border-radius:var(--wayon-r-pill,999px);background:var(--apple-surface,var(--card));color:var(--fg-secondary,var(--fg));box-shadow:inset 0 1px 0 var(--apple-card-rim,rgba(255,255,255,.92)),0 1px 3px var(--apple-glass-shadow-tight,rgba(0,0,0,.05)),0 0 0 .5px var(--apple-input-ring,var(--line-strong,rgba(0,0,0,.1)));display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:none;transition:background-color .16s ease,color .16s ease,box-shadow .16s ease,transform .12s ease}
    .fb-icon-btn svg{width:16px;height:16px;display:block;flex:none;pointer-events:none}
    .fb-icon-btn:hover:not(:disabled){background:var(--wayon-btn-hover,var(--code-bg));color:var(--fg);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--wayon-ink,#18181b) 18%,transparent)}
    .fb-icon-btn:active:not(:disabled){transform:scale(.93)}
    .fb-icon-btn:focus-visible,.fb-btn:focus-visible{outline:2px solid var(--wayon-ink,#18181b);outline-offset:2px}
    .fb-icon-btn:disabled{opacity:.45;cursor:default}
    .fb-icon-btn.pri{background:var(--wayon-ink,#18181b);color:var(--wayon-ink-fg,#fff);box-shadow:0 2px 8px -2px rgba(15,23,42,.24)}
    .fb-icon-btn.pri:hover:not(:disabled){background:var(--wayon-ink-hover,#27272a);color:var(--wayon-ink-fg,#fff);box-shadow:0 4px 12px -2px rgba(15,23,42,.3)}
    .fb-icon-btn.danger:hover:not(:disabled){background:var(--bad-bg,#fdecec);color:var(--bad-dark,#b42318);box-shadow:inset 0 0 0 1px var(--bad-border,rgba(217,48,37,.24))}
    .fb-icon-btn.vq-retry-wrong{color:var(--bad-dark,#b42318);background:var(--bad-bg,#fdecec);box-shadow:inset 0 0 0 1px var(--bad-border,rgba(217,48,37,.22))}
    .fb-icon-btn.vq-retry-wrong:hover:not(:disabled){background:color-mix(in srgb,var(--bad,#d93025) 18%,var(--card));color:var(--bad-dark,#b42318)}
    .fb-icon-btn.fb-ai-btn.is-busy svg{animation:fbspin 1s linear infinite}
    .fb-card{border:1px solid var(--line);border-radius:var(--wayon-r-card,18px);background:var(--card);box-shadow:var(--shadow-card);padding:14px 16px;margin-bottom:12px}
    .fb-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.fb-title{font-weight:600;font-size:15px}.fb-meta{font-size:12px;color:var(--muted)}
    .fb-pill{font-size:12px;font-weight:600;padding:3px 9px;border-radius:999px;background:var(--code-bg);color:var(--muted);white-space:nowrap;flex:none}
    .fb-pill.ok{background:var(--done-bg);color:var(--done-dark)}.fb-pill.todo{background:var(--warning-bg,#fff8e8);color:var(--warning-fg,#805300)}.fb-pill.bad{background:var(--bad-bg);color:var(--bad-dark)}
    .fb-card textarea{width:100%;min-height:150px;margin-top:10px;padding:10px 12px;border:1px solid var(--line-strong);border-radius:var(--wayon-r-inner,12px);background:var(--code-bg);color:var(--fg);font:inherit;font-size:14px;line-height:1.6;resize:vertical;box-sizing:border-box}
    .fb-card select,.fb-card input[type=search],.fb-card input[type=text],.fb-search{min-height:36px;padding:6px 12px;border:1px solid var(--line-strong);border-radius:var(--wayon-r-inner,12px);background:var(--card);color:var(--fg);font:inherit;font-size:14px}
    .fb-card textarea:not(.w):not(.fb-note-input):focus,.fb-card select:not(.p):focus,.fb-card input:not(.w):not(.m):not(.fb-sec-input):focus,.fb-bulk-text:focus,.vq textarea:focus,.fb-wedit-batch:focus,.fb-search:focus{outline:none;border-color:var(--wayon-ink,#18181b);box-shadow:0 0 0 2px color-mix(in srgb,var(--wayon-ink,#18181b) 14%,transparent)}
    .fb-btn{min-height:36px;padding:0 16px;border:1px solid var(--line);border-radius:var(--wayon-r-pill,999px);background:var(--code-bg);color:var(--fg-secondary);font:inherit;font-size:13px;font-weight:550;cursor:pointer;white-space:nowrap}
    .fb-btn:hover:not(:disabled){background:var(--wayon-btn-hover,var(--code-bg));color:var(--fg)}
    .fb-btn.pri{background:var(--wayon-ink,#18181b);border-color:var(--wayon-ink,#18181b);color:var(--wayon-ink-fg,#fff)}
    .fb-btn.pri:hover:not(:disabled){background:var(--wayon-ink-hover,#27272a);border-color:var(--wayon-ink-hover,#27272a)}
    .fb-btn:disabled{opacity:.5;cursor:default}
    .fb-learners{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:10px}
    .fb-learner{text-align:left;padding:12px 14px;border:1px solid var(--line);border-radius:var(--wayon-r-card,18px);background:var(--card);color:var(--fg);font:inherit;cursor:pointer;min-height:56px;transition:border-color .16s ease,box-shadow .16s ease}
    .fb-learner:hover{border-color:var(--wayon-ink,#18181b)}.fb-learner b{display:block;font-size:14px}.fb-learner span{font-size:12px;color:var(--muted)}
    .fb-learner .gap{color:var(--warning-fg,#9a6700)}
    .fb-subject{margin-bottom:14px}.fb-subject>summary{cursor:pointer;list-style:none;display:flex;align-items:center;gap:10px;padding:10px 4px;font-weight:650;font-size:16px}
    .fb-subject>summary::-webkit-details-marker{display:none}.fb-subject>summary:before{content:"▸";color:var(--muted);font-size:12px}.fb-subject[open]>summary:before{content:"▾"}
    .fb-gap{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12.5px;color:var(--warning-fg,#805300);background:var(--warning-bg,#fff8e8);border:1px solid transparent;border-radius:var(--wayon-r-inner,12px);padding:6px 10px 6px 14px;margin:0 0 10px;box-sizing:border-box}
    .fb-gap .fb-gap-restore.fb-icon-btn{width:36px;min-width:36px;height:36px;min-height:36px;margin-left:auto}
    .fb-lesson{border:1px solid var(--line);border-radius:var(--wayon-r-card,18px);background:var(--card);margin-bottom:8px;box-sizing:border-box}
    .fb-lesson>summary{cursor:pointer;list-style:none;padding:11px 14px;display:flex;gap:10px;align-items:center;font-size:14px;font-weight:550}
    .fb-entry.fb-lesson>summary{padding:10px 10px 10px 14px}
    .fb-lesson>summary::-webkit-details-marker{display:none}.fb-lesson>summary small{color:var(--muted);font-weight:400}
    .fb-body{margin:0;padding:0 16px 14px;white-space:pre-wrap;font:14px/1.75 var(--sans);color:var(--fg-secondary);overflow-wrap:anywhere;max-height:60vh;overflow:auto}
    .fb-folded{padding:10px 16px}.fb-folded>summary{list-style:none;cursor:pointer}.fb-folded>summary::-webkit-details-marker{display:none}
    .fb-folded[open]>summary .fb-open{display:none}.fb-folded .fb-open{margin-left:auto;color:var(--wayon-ink,#18181b)}
    .fb-folded[open]>summary{margin-bottom:8px}
    .vq-ready{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px;padding:8px 10px 8px 12px;border-radius:var(--wayon-r-inner,12px);background:var(--code-bg)}
    .vq-label{font-weight:650;font-size:14px;font-variant-numeric:tabular-nums}.vq-n{font-size:13px;color:var(--muted);margin-right:auto}
    .vq-ready>.fb-meta{flex-basis:100%;margin-top:-2px}
    .vq-done{background:color-mix(in srgb,var(--done-bg,#e8f5ec) 70%,transparent)}.vq-done-mark{font-weight:650;font-size:13.5px;color:var(--done-dark,#1f7a3a)}
    .vq-tally{display:inline-flex;gap:10px;font-size:13px;color:var(--muted);font-variant-numeric:tabular-nums}.vq-tally .ok{color:var(--done-dark,#1f7a3a);font-weight:600}.vq-tally .bad{color:var(--bad-dark,#b42318);font-weight:600}
    .fb-orphan{border-style:dashed}
    .fb-link{border:0;background:none;padding:0;font:inherit;font-size:13px;color:var(--wayon-ink,#18181b);cursor:pointer}
    .fb-kind-bar{display:flex;align-items:center;gap:8px;flex-wrap:nowrap;margin:0 0 12px;padding:0 11px 0 0;min-width:0;box-sizing:border-box}
    .fb-kind-bar .fb-subject-tabs{margin:0;display:flex;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;min-width:0;flex:0 1 auto}
    .fb-kind-bar .fb-subject-tabs::-webkit-scrollbar{display:none}
    .fb-kind-bar .fb-subject-tabs button{flex:none;white-space:nowrap}
    .fb-kind-tools{display:inline-flex;align-items:center;gap:8px;margin-left:auto;flex:none}
    .fb-kind-input{width:100%;box-sizing:border-box;margin-top:2px}.fb-kind-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.fb-kind-chip{border:1px solid var(--line);background:var(--code-bg);color:var(--fg);border-radius:999px;padding:4px 11px;font:inherit;font-size:12.5px;cursor:pointer}.fb-kind-chip.on,.fb-kind-chip:hover{border-color:var(--wayon-ink,#18181b);background:var(--wayon-ink,#18181b);color:var(--wayon-ink-fg,#fff)}
    .fb-wedit .fb-words-head+.fb-wrow{border-top:0}.fb-wedit .fb-words-head{position:sticky;top:-10px;margin:-10px -12px 0;padding:8px 12px;background:var(--card);z-index:2;border-bottom:1px solid var(--line);gap:6px}
    .fb-words-head .fb-icon-btn{width:30px;min-width:30px;height:30px;min-height:30px}.fb-words-head .fb-icon-btn svg{width:15px;height:15px}
    .fb-wrow{border-top:1px solid var(--line);padding:8px 0 7px}.fb-wtop{display:flex;align-items:flex-start;gap:6px;min-width:0}
    .fb-wrow input{border:0;border-bottom:1px solid transparent;border-radius:0;background:transparent;font:inherit;color:var(--fg);padding:1px 0;min-width:0;transition:border-color .15s}
    .fb-wrow input:focus{outline:none;border-bottom-color:var(--wayon-ink,#18181b)}.fb-wrow input::placeholder{color:var(--muted);opacity:.6}
    .fb-wtop select.p{margin-top:2px}.fb-wrow textarea.w{border:0;border-bottom:1px solid transparent;border-radius:0;background:transparent;color:var(--fg);padding:1px 0;resize:none;overflow:hidden;line-height:1.35;font-family:inherit;white-space:pre-wrap;overflow-wrap:anywhere}.fb-wrow textarea.w:focus{outline:none;border-bottom-color:var(--wayon-ink,#18181b)}.fb-wrow input.w,.fb-wrow textarea.w{flex:none;max-width:calc(100% - 110px);font-size:16px;font-weight:600;letter-spacing:-.01em}
    .fb-wrow input.m{display:block;width:100%;margin-top:2px;font-size:13px;color:var(--fg-secondary,var(--muted))}
    .fb-wrow select.p{flex:none;margin-left:auto;appearance:none;-webkit-appearance:none;border:0;border-radius:999px;background:var(--code-bg) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='5'%3E%3Cpath d='M0 0l4 5 4-5z' fill='%238e8e93'/%3E%3C/svg%3E") no-repeat right 7px center;padding:2px 18px 2px 9px;font:inherit;font-size:12px;font-weight:550;color:var(--fg-secondary,var(--muted));cursor:pointer;line-height:18px}
    .fb-wrow select.p.empty{color:var(--muted);font-weight:400;background-color:transparent;box-shadow:inset 0 0 0 1px var(--line)}
    .fb-wrow select.p:focus-visible{outline:2px solid var(--wayon-ink,#18181b);outline-offset:1px}
    .fb-wtop .fb-icon-btn{width:28px;min-width:28px;height:28px;min-height:28px;opacity:0;transition:opacity .15s,background-color .15s,color .15s}.fb-wtop .fb-icon-btn svg{width:14px;height:14px}
    .fb-wrow:hover .fb-wdel,.fb-wrow:focus-within .fb-wdel,.fb-wrow:hover .fb-wnote-add,.fb-wrow:focus-within .fb-wnote-add{opacity:1}
    .fb-sec-row{display:flex;align-items:center;gap:6px;margin:16px 0 4px;padding:0 2px 6px;border-bottom:1px solid var(--line)}
    .fb-words-head+.fb-sec-row{margin-top:8px}
    .fb-sec-row+.fb-wrow{border-top:0}
    .fb-sec-input{flex:1;min-width:0;border:0;border-bottom:1px solid transparent;border-radius:0;background:transparent;padding:2px 0;font:inherit;font-size:12.5px;font-weight:600;color:var(--fg-secondary,var(--muted));letter-spacing:.01em;transition:border-color .15s,color .15s}
    .fb-sec-input:hover{border-bottom-color:var(--line-strong,var(--line))}.fb-sec-input:focus{outline:none;border-bottom-color:var(--wayon-ink,#18181b);color:var(--fg)}
    .fb-sec-input::placeholder{color:var(--muted);font-weight:450;opacity:.75}
    .fb-sec-row .fb-icon-btn{width:26px;min-width:26px;height:26px;min-height:26px}.fb-sec-row .fb-icon-btn svg{width:14px;height:14px}
    .fb-sec-del{opacity:0}.fb-sec-row:hover .fb-sec-del,.fb-sec-row:focus-within .fb-sec-del{opacity:1}
    .fb-sec-presets{display:flex;flex-wrap:wrap;gap:5px;padding:6px 0 4px}
    .fb-sec-chip{border:1px solid var(--line);border-radius:999px;background:var(--code-bg);color:var(--fg-secondary,var(--muted));font:inherit;font-size:11.5px;padding:2px 9px;line-height:18px;cursor:pointer;transition:border-color .15s,color .15s,background .15s}
    .fb-sec-chip:hover{border-color:var(--wayon-ink,#18181b);color:var(--wayon-ink,#18181b);background:color-mix(in srgb,var(--wayon-ink,#18181b) 8%,transparent)}
    .fb-sec-empty{padding:6px 2px 8px;font-size:12px;color:var(--muted)}
    .fb-note-row{display:flex;align-items:flex-start;gap:6px;margin-top:5px;padding:4px 6px 4px 8px;border-radius:8px;background:color-mix(in srgb,var(--line) 42%,transparent);border:1px solid transparent;transition:border-color .15s,background .15s}
    .fb-note-row:focus-within{border-color:var(--wayon-ink,#18181b);background:var(--card)}
    .fb-note-input{flex:1;min-width:0;border:0;background:transparent;padding:0;margin:0;resize:none;overflow:hidden;font:inherit;font-size:12px;line-height:1.5;color:var(--fg-secondary,var(--muted));white-space:pre-wrap;overflow-wrap:anywhere}
    .fb-note-input:focus{outline:none;color:var(--fg)}.fb-note-input::placeholder{color:var(--muted);opacity:.7}
    .fb-note-row .fb-note-del{width:24px;min-width:24px;height:24px;min-height:24px;opacity:.55}.fb-note-row .fb-note-del svg{width:13px;height:13px}
    .fb-note-row:hover .fb-note-del,.fb-note-row:focus-within .fb-note-del{opacity:1}
    .fb-wfoot{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px}.fb-wfoot .fb-icon-btn{width:32px;min-width:32px;height:32px;min-height:32px}
    .fb-row-note{display:block;width:100%;box-sizing:border-box;margin-top:6px;min-height:54px;font-size:12.5px;line-height:1.5;resize:vertical}
    @media not ((hover:hover) and (pointer:fine)){.fb-wdel,.fb-wnote-add,.fb-sec-del,.fb-note-del{opacity:1}}
    .fb-wedit{position:relative;user-select:none;-webkit-user-select:none}.fb-wedit:focus{outline:none}.fb-wedit input,.fb-wedit textarea{user-select:text;-webkit-user-select:text}
    .fb-wrow{transition:background .12s}.fb-wrow.picked{background:color-mix(in srgb,var(--wayon-ink,#18181b) 10%,transparent);border-radius:8px;box-shadow:0 0 0 4px color-mix(in srgb,var(--wayon-ink,#18181b) 10%,transparent)}
    .fb-marquee{position:absolute;z-index:3;border:1px solid var(--wayon-ink,#18181b);background:color-mix(in srgb,var(--wayon-ink,#18181b) 8%,transparent);border-radius:3px;pointer-events:none}
    .fb-link.danger{color:#d93036}.fb-meta.fb-warn{color:#b42318;font-weight:550;flex-basis:100%;order:-1;display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap}.fb-dup-act{min-height:28px;height:28px;padding:0 10px;font-size:12px}
    .fb-wedit-batch{width:100%;box-sizing:border-box;font:13px/1.8 var(--mono,ui-monospace,monospace);padding:8px 10px;border:1px solid color-mix(in srgb,var(--wayon-ink,#18181b) 40%,transparent);border-radius:var(--wayon-r-inner,12px);background:var(--card);color:var(--fg);resize:vertical}
    .fb-collect{border:0.5px solid var(--line);border-radius:var(--wayon-r-card,18px);background:var(--card);margin-bottom:10px;overflow:hidden;transition:border-color .2s}
    .fb-collect.editing{border-color:color-mix(in srgb,var(--wayon-ink,#18181b) 40%,transparent)}
    .fb-collect-top,.fb-collect>summary{display:flex;align-items:stretch;list-style:none;cursor:default}.fb-collect>summary{cursor:pointer}.fb-collect>summary::-webkit-details-marker{display:none}
    .fb-time{width:68px;flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:12px 0;border-right:0.5px solid var(--line)}
    .fb-time b{font-size:15px;font-weight:600;font-variant-numeric:tabular-nums}.fb-time small{font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums}
    .fb-collect-head{flex:1;min-width:0;display:flex;align-items:center;gap:10px;padding:10px 16px}.fb-collect-head>*{flex:none}.fb-collect-head .fb-who{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fb-collect-head .fb-teacher{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .fb-who{font-size:16px;font-weight:600}.fb-teacher{font-size:13px;color:var(--muted)}
    .fb-wait{margin-left:auto;font-size:12.5px;color:var(--warning-fg,#9a6700)}.fb-wait:empty{display:none}.fb-done-note{margin-left:auto;font-size:12.5px;color:var(--done-dark,#1f7a3a);font-weight:550}
    .fb-collect-acts{margin-left:auto;display:inline-flex;align-items:center;gap:6px;flex:none}
    .fb-wait:not(:empty)+.fb-collect-acts{margin-left:0}
    .fb-collect-head>.fb-att-btn{margin-left:auto}
    .fb-att-btn+.fb-done-note,.fb-collect-acts .fb-done-note{margin-left:0}
    .fb-group-tag{display:inline-flex;align-items:center;padding:2px 7px;border-radius:999px;background:var(--code-bg,#f2f2f7);color:var(--fg-secondary,var(--muted));font-size:11px;font-weight:600;font-variant-numeric:tabular-nums;line-height:1.35;white-space:nowrap;flex:none}
    .fb-att-btn{display:inline-flex;align-items:center;gap:5px;height:30px;min-height:30px;padding:0 10px;border-radius:var(--wayon-r-pill,999px);border:1px solid var(--line);background:var(--apple-surface,var(--card));color:var(--fg);font:600 12px/1 inherit;font-variant-numeric:tabular-nums;cursor:pointer;white-space:nowrap;flex:none;transition:background-color .16s ease,border-color .16s ease,color .16s ease,box-shadow .16s ease}
    .fb-att-btn svg{width:13.5px;height:13.5px;flex:none;pointer-events:none}
    .fb-att-btn.todo{background:var(--warning-bg,#fff7e6);border-color:color-mix(in srgb,var(--warning-fg,#9a6700) 28%,transparent);color:var(--warning-fg,#9a6700)}
    .fb-att-btn.todo:hover{background:color-mix(in srgb,var(--warning-fg,#9a6700) 14%,var(--card))}
    .fb-att-btn.ok{background:var(--done-bg,#edf7ef);border-color:var(--done-border,#cce6d2);color:var(--done-dark,#1f7a3a)}
    .fb-att-btn.ok:hover{background:color-mix(in srgb,var(--done-dark,#1f7a3a) 14%,var(--card))}
    .fb-att-btn.changed{background:color-mix(in srgb,var(--wayon-ink,#18181b) 7%,var(--card));border-color:color-mix(in srgb,var(--wayon-ink,#18181b) 24%,transparent);color:var(--fg)}
    .fb-att-btn.changed:hover{background:color-mix(in srgb,var(--wayon-ink,#18181b) 12%,var(--card))}
    .fb-att-btn:focus-visible{outline:2px solid var(--wayon-ink,#18181b);outline-offset:2px}
    .fb-att-slot[hidden]{display:none!important}
    .fb-att-panel{margin:0 16px 12px 84px;padding:12px 14px;border-radius:var(--wayon-r-inner,14px);background:var(--code-bg,#f5f5f7);border:1px solid var(--line);display:flex;flex-direction:column;gap:10px}
    .fb-collect-body>.fb-att-slot>.fb-att-panel,.fb-audit-item .fb-att-panel{margin:6px 0 8px}
    .fb-att-top{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
    .fb-att-title{font-size:12.5px;font-weight:600;color:var(--fg);display:inline-flex;align-items:center;gap:6px}
    .fb-att-summary{font-size:12px;font-weight:600;color:var(--fg-secondary,var(--muted));font-variant-numeric:tabular-nums}
    .fb-att-roster{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
    .fb-att-chip{display:inline-flex;align-items:center;gap:7px;min-block-size:36px;padding:0 12px 0 10px;border-radius:999px;border:1px dashed var(--line-strong,rgba(0,0,0,.2));background:var(--card);color:var(--muted);font-size:13px;font-weight:550;cursor:pointer;user-select:none;transition:background-color .15s ease,border-color .15s ease,color .15s ease,box-shadow .15s ease}
    .fb-att-chip:has(.fb-att-cb:checked){border-style:solid;border-color:color-mix(in srgb,var(--wayon-ink,#18181b) 26%,transparent);color:var(--fg);box-shadow:0 1px 3px rgba(0,0,0,.05)}
    .fb-att-chip:has(.fb-att-cb:checked) .fb-att-absent{display:none}
    .fb-att-chip:not(:has(.fb-att-cb:checked)) .fb-att-name{text-decoration:line-through;opacity:.75}
    @supports not selector(:has(*)){.fb-att-chip.is-present{border-style:solid;border-color:color-mix(in srgb,var(--wayon-ink,#18181b) 26%,transparent);color:var(--fg);box-shadow:0 1px 3px rgba(0,0,0,.05)}.fb-att-chip.is-present .fb-att-absent{display:none}.fb-att-chip:not(.is-present) .fb-att-name{text-decoration:line-through;opacity:.75}}
    .fb-att-absent{font-style:normal;font-size:11px;font-weight:600;padding:1px 5px;border-radius:999px;background:var(--bad-bg,#fdecec);color:var(--bad-dark,#b42318)}
    .fb-att-cb{appearance:none;-webkit-appearance:none;inline-size:16px;block-size:16px;aspect-ratio:1;margin:0;border-radius:5px;border:1.5px solid var(--line-strong,rgba(0,0,0,.28));background:transparent;display:inline-grid;place-content:center;cursor:pointer;flex:none;color:var(--wayon-ink-fg,#fff)}
    .fb-att-cb::before{content:"";inline-size:10px;block-size:10px;background-color:currentColor;-webkit-mask:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='3.5' stroke-linecap='round' stroke-linejoin='round'><polyline points='20 6 9 17 4 12'/></svg>") no-repeat center / contain;mask:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='3.5' stroke-linecap='round' stroke-linejoin='round'><polyline points='20 6 9 17 4 12'/></svg>") no-repeat center / contain;transform:scale(0)}
    @media (prefers-reduced-motion:no-preference){.fb-att-cb::before{transition:transform .14s ease}}
    .fb-att-cb:checked{background:var(--wayon-ink,#18181b);border-color:var(--wayon-ink,#18181b)}
    .fb-att-cb:checked::before{transform:scale(1)}
    .fb-att-cb:focus-visible{outline:2px solid var(--wayon-ink,#18181b);outline-offset:2px}
    @media (pointer:coarse){.fb-att-chip{min-block-size:44px}}
    .fb-att-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .fb-att-stepper{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:999px;background:var(--card);border:1px solid var(--line)}
    .fb-att-stepper button{width:28px;height:28px;min-height:28px;padding:0;border:0;border-radius:999px;background:transparent;color:var(--fg);font-size:15px;font-weight:600;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
    .fb-att-stepper button:hover:not(:disabled){background:var(--code-bg)}
    .fb-att-stepper button:disabled{opacity:.35;cursor:default}
    .fb-att-count-val{min-width:44px;text-align:center;font-size:12.5px;font-weight:650;color:var(--fg);font-variant-numeric:tabular-nums}
    .fb-att-note{flex:1 1 150px;min-width:120px;height:32px;min-height:32px;padding:0 11px;border-radius:999px;border:1px solid var(--line);background:var(--card);color:var(--fg);font-size:12.5px;box-sizing:border-box}
    .fb-att-actions{margin-left:auto;display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap}
    .fb-att-actions .fb-btn{height:32px;min-height:32px;padding:0 12px;font-size:12.5px}
    .fb-audit-subhead{font-size:12px;font-weight:650;color:var(--fg-secondary,var(--muted));margin:10px 0 4px;padding-top:8px;border-top:1px solid var(--line);display:flex;align-items:center;gap:6px}
    .fb-audit-subhead:first-child{margin-top:0;padding-top:0;border-top:0}
    @media (max-width:640px){.fb-att-panel{margin:0 12px 12px}}
    .fb-collect.done .fb-who,.fb-collect.done .fb-time b{color:var(--fg-secondary,var(--muted))}
    .fb-chev{width:8px;height:8px;border-right:1.5px solid var(--muted);border-bottom:1.5px solid var(--muted);transform:rotate(45deg);margin:0 2px 3px 4px;transition:transform .2s}.fb-collect[open] .fb-chev{transform:rotate(-135deg);margin-bottom:-3px}
    .fb-collect-body{padding:0 16px 12px 84px}.fb-collect-body:empty{display:none}.fb-collect-body>.fb-lesson{margin-top:4px}.fb-collect-body>.fb-icon-btn{margin-top:8px}
    .fb-paste .fb-entry-body{padding:0}.fb-paste .fb-edit-bar{padding:10px 0 0}.fb-grow{flex:1}
    .fb-collect.manual .fb-time b{font-size:20px;color:var(--muted)}
    .fb-topbar .fb-date-wrap{position:relative;display:inline-flex;align-items:center;flex:0 1 auto}
    .fb-topbar .fb-date-pill{height:36px;min-height:36px;padding:0 13px;border:0;border-radius:999px;background:var(--apple-surface,var(--card));color:var(--fg);box-shadow:inset 0 1px 0 var(--apple-card-rim,rgba(255,255,255,.96)),0 1px 3px var(--apple-glass-shadow-tight,rgba(0,0,0,.04)),0 0 0 .5px var(--apple-input-ring,rgba(0,0,0,.085));font:500 13.5px/1 inherit;font-variant-numeric:tabular-nums;cursor:pointer;display:inline-flex;align-items:center;gap:8px;flex:0 1 auto;min-width:0;max-width:100%;transition:background-color .16s ease,box-shadow .16s ease;white-space:nowrap}
    .fb-topbar .fb-date-pill:hover,.fb-topbar .fb-date-pill[aria-expanded="true"]{background:var(--wayon-btn-hover,var(--code-bg));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--wayon-ink,#18181b) 18%,transparent)}
    .fb-topbar .fb-date-pill:focus{outline:none;box-shadow:0 0 0 2.5px color-mix(in srgb,var(--wayon-ink,#18181b) 12%,transparent),0 0 0 1px color-mix(in srgb,var(--wayon-ink,#18181b) 24%,transparent)}
    .fb-date-pill .fb-cal-ico{width:15px;height:15px;display:block;flex:none;opacity:.82;pointer-events:none}
    .fb-date-pill .fb-date-dot{width:7px;height:7px;border-radius:50%;background:#ff3b30;box-shadow:0 0 0 1.5px var(--apple-surface,var(--card));flex:none;margin-left:-3px}
    .fb-manual-slot[hidden]{display:none!important}
    .fb-manual-panel{padding:16px 18px!important;margin-bottom:12px}
    .fb-manual-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
    .fb-manual-head b{font-size:15px;font-weight:650;color:var(--fg)}
    @media (max-width:640px){.fb-collect-body{padding-left:16px}.fb-time{width:56px}.fb-collect-head{gap:8px;padding:10px 12px}.fb-collect-head .fb-teacher{display:none}}
    @media (max-width:540px){.fb-head.fb-topbar{gap:6px;padding:6px 8px}.fb-kind-bar{padding-right:9px}.fb-entry.fb-lesson>summary,.fb-gap{padding-right:8px}.fb-tabs button{padding:0 10px;font-size:12.5px}.fb-topbar .fb-date-pill{padding:0 10px;font-size:12.5px;gap:5px}}
    @media (max-width:370px){.fb-head.fb-topbar{flex-wrap:wrap}}
    .fb-chip{font-size:12px;font-weight:550;padding:3px 8px;border-radius:6px;line-height:1.3}
    .tone-blue{background:#e6f1fb;color:#0c447c}.tone-green{background:#eaf3de;color:#27500a}.tone-amber{background:#faeeda;color:#633806}.tone-purple{background:#eeedfe;color:#3c3489}
    .tone-teal{background:#e1f5ee;color:#085041}.tone-pink{background:#fbeaf0;color:#72243e}.tone-coral{background:#faece7;color:#712b13}.tone-gray{background:#f1efe8;color:#444441}
    @media (prefers-color-scheme:dark){.tone-blue{background:#0c447c;color:#e6f1fb}.tone-green{background:#27500a;color:#eaf3de}.tone-amber{background:#633806;color:#faeeda}.tone-purple{background:#3c3489;color:#eeedfe}.tone-teal{background:#085041;color:#e1f5ee}.tone-pink{background:#72243e;color:#fbeaf0}.tone-coral{background:#712b13;color:#faece7}.tone-gray{background:#444441;color:#f1efe8}}
    .vx-overlay.fb-confirm{z-index:2147483600;padding:16px!important;align-items:center!important}.vx-box.fb-confirm-box{width:min(400px,100%);height:auto;max-height:none;border-radius:var(--wayon-r-panel,24px)!important;padding:20px 22px}
    .fb-btn.danger{background:#e5484d;border-color:#e5484d;color:#fff}.fb-btn.danger:hover:not(:disabled){background:#d93036;border-color:#d93036;color:#fff}
    .fb-confirm-box h3{margin:0 0 8px;font-size:17px;font-weight:650}.fb-confirm-box p{white-space:pre-line;margin:0 0 16px;line-height:1.55}
    .fb-choice-actions{justify-content:flex-end;gap:8px;flex-wrap:wrap}
    @media(max-width:599px){.fb-choice-actions{flex-direction:column-reverse;align-items:stretch}.fb-choice-actions .fb-btn{width:100%}}
    .fb-busy{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483601;padding:10px 18px 10px 38px;border-radius:999px;background:#1d1d1f;color:#fff;font-size:13px;box-shadow:0 8px 24px rgba(0,0,0,.25)}
    .fb-busy:before{content:'';position:absolute;left:14px;top:50%;width:14px;height:14px;margin-top:-7px;border:2px solid rgba(255,255,255,.35);border-top-color:#fff;border-radius:50%;animation:fbspin .8s linear infinite}
    @keyframes fbspin{to{transform:rotate(360deg)}}
    .fb-swipe{position:relative;border-radius:var(--wayon-r-card,18px);margin-bottom:8px;--p:0}
    .fb-swipe-inner{position:relative;transition:transform .3s cubic-bezier(.32,.72,0,1)}.fb-swipe.dragging .fb-swipe-inner{transition:none}
    .fb-swipe-inner>.fb-lesson{margin-bottom:0}
    .fb-swipe-act{width:36px;height:36px;border:0;border-radius:999px;color:#fff;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:filter .15s,transform .15s}
    .fb-swipe-act svg{width:17px;height:17px}.fb-swipe-act:hover{filter:brightness(1.08)}.fb-swipe-act:active{transform:scale(.94)}
    .fb-swipe-act.red{background:#e5484d}.fb-swipe-act.blue{background:var(--wayon-ink,#18181b);color:var(--wayon-ink-fg,#fff)}.fb-swipe-act:focus-visible{outline:2px solid var(--fg);outline-offset:2px}
    /* mouse / trackpad: icons fade in immediately to the left of the pinned right-edge copy button */
    @media (hover:hover) and (pointer:fine){
      .fb-swipe-tray{position:absolute;right:11px;top:var(--tray-top,12px);display:flex;align-items:center;gap:4px;padding:1px 4px;border-radius:999px;background:color-mix(in srgb,var(--card,#fff) 92%,transparent);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);opacity:0;transition:opacity .16s ease;pointer-events:none;z-index:2}
      .fb-swipe:has(.vx-copy) .fb-swipe-tray{right:55px}
      .fb-swipe-tray .fb-swipe-act{background:transparent;color:var(--muted);width:34px;height:34px}.fb-swipe-tray .fb-swipe-act.blue:hover{background:var(--code-bg);color:var(--wayon-ink,#18181b);filter:none}.fb-swipe-tray .fb-swipe-act.red:hover{background:#fdecec;color:#d93036;filter:none}
      .fb-swipe:hover .fb-swipe-tray,.fb-swipe:focus-within .fb-swipe-tray{opacity:1;pointer-events:auto}
      .fb-swipe:hover .vx-tags,.fb-swipe:focus-within .vx-tags{visibility:hidden}
      .fb-swipe.slim .fb-swipe-tray{top:50%;transform:translateY(-50%)}.fb-swipe.slim .fb-swipe-act{width:30px;height:30px}.fb-swipe.slim .fb-swipe-act svg{width:16px;height:16px}
    }
    /* touch: the row slides left over full-height buttons */
    @media not ((hover:hover) and (pointer:fine)){
      .fb-swipe{overflow:hidden}.fb-swipe-inner{z-index:1;background:var(--bg,#f5f5f7)}
      .fb-swipe-tray{position:absolute;right:0;top:0;bottom:0;display:flex;gap:5px;padding-left:5px;opacity:var(--p)}
      .fb-swipe-act{width:52px;height:auto;border-radius:12px}.fb-swipe-act svg{width:19px;height:19px}
    }
    @keyframes fbFade{from{opacity:0}to{opacity:1}}@keyframes fbPop{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:none}}
    @keyframes fbRise{from{opacity:0;transform:translate(-50%,12px)}to{opacity:1;transform:translate(-50%,0)}}
    .vx-overlay.fb-confirm{animation:fbFade .18s ease}.vx-box.fb-confirm-box{animation:fbPop .28s cubic-bezier(.32,.72,0,1)}
    .fb-busy{animation:fbRise .28s cubic-bezier(.32,.72,0,1)}
    @media (prefers-reduced-motion: reduce){.fb-swipe-inner,.fb-swipe-act{transition:none}.vx-overlay.fb-confirm,.vx-box.fb-confirm-box,.fb-busy,.fb-vocab-dock{animation:none}.fb-icon-btn.fb-ai-btn.is-busy svg{animation:none}}
    .fb-no-input{width:72px}.fb-add-bottom-wrap{display:flex;justify-content:center;padding:6px 0}
    .fb-adding:empty{display:none}.fb-adding{padding:12px 0 0;border-style:dashed}
    .fb-edit-text{width:100%;box-sizing:border-box;min-height:220px;font:14px/1.75 var(--sans);padding:12px 14px;border:1px solid color-mix(in srgb,var(--wayon-ink,#18181b) 35%,transparent);border-radius:var(--wayon-r-inner,12px);background:var(--card);color:var(--fg);resize:vertical}
    .fb-edit-text:focus{outline:none;border-color:var(--wayon-ink,#18181b);box-shadow:0 0 0 2px color-mix(in srgb,var(--wayon-ink,#18181b) 14%,transparent)}
    .fb-edit-bar{padding:0 14px 14px;gap:8px}.fb-edit-bar:empty{display:none}
    .fb-missing{border-style:dashed;background:transparent;display:flex;gap:10px;align-items:center;padding:8px 14px}.fb-missing .vx-no{flex:none;min-width:52px;height:30px;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;font-size:15px;font-weight:700;border:1px dashed var(--line);color:var(--muted)}
    .fb-entry>summary .vx-sub{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:60vw}
    .fb-entry-body{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(220px,1fr);gap:14px;padding:0 14px 14px}
    @media (max-width:760px){.fb-entry-body{grid-template-columns:1fr}}
    .fb-entry-body .fb-body{margin:0;padding:12px 14px;border-radius:var(--wayon-r-inner,12px);background:var(--code-bg);max-height:520px;overflow:auto}
    .fb-words{border:1px solid var(--line);border-radius:var(--wayon-r-inner,12px);padding:10px 12px;max-height:520px;overflow:auto;background:var(--card)}
    .fb-words-head{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px}.fb-words-head .fb-words-copy.fb-icon-btn{margin-left:auto}
    .fb-word{display:flex;flex-direction:column;padding:5px 0;border-top:1px solid var(--line)}.fb-word[title]{cursor:text}.fb-word-edit .fb-row{gap:6px;flex-wrap:wrap;align-items:center}.fb-word-edit input{flex:1 1 120px;min-width:0;width:auto}.fb-word-edit input.p{flex:0 0 64px}.fb-word b{font-size:15px}.fb-word b small{font-weight:400;color:var(--muted)}.fb-word span{font-size:12.5px;color:var(--muted)}
    .fb-bulk-text{width:100%;min-height:180px;margin:10px 0 6px;box-sizing:border-box;font:inherit;font-size:13px;padding:10px 12px;border:1px solid var(--line);border-radius:var(--wayon-r-inner,12px);background:var(--code-bg);color:var(--fg)}
    .fb-bulk-sum{display:flex;gap:10px;align-items:center;padding:10px 14px}.fb-bulk-sum .fb-pill{white-space:nowrap}.fb-bulk-row{display:block;cursor:pointer}
    .fb-bulk-date{font:inherit;font-size:14px;font-weight:600;border:0;background:transparent;color:var(--fg);padding:0}
    :is(.fb-lesson>summary,.fb-bulk-sum) .vx-no{flex:none;min-width:52px;height:38px;padding:0 8px;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;font-size:17px;font-weight:700;letter-spacing:-.01em;background:var(--code-bg);color:var(--fg)}
    :is(.fb-lesson>summary,.fb-bulk-sum) .vx-no.vx-quiz{font-size:13px;background:var(--warning-bg,#fff8e8);color:var(--warning-fg,#805300)}:is(.fb-lesson>summary,.fb-bulk-sum) .vx-no.none{color:var(--muted)}
    .vx-info{display:flex;flex-direction:column;gap:1px;min-width:0}:is(.fb-lesson>summary,.fb-bulk-sum) .vx-when{font-size:15px;font-weight:600;color:var(--fg);align-self:flex-start}:is(.fb-lesson>summary,.fb-bulk-sum) .vx-when small{font-weight:400;color:var(--muted);font-size:12px}
    :is(.fb-lesson>summary,.fb-bulk-sum) .vx-no.vx-editable{cursor:text;transition:background .14s ease,box-shadow .14s ease}
    :is(.fb-lesson>summary,.fb-bulk-sum) .vx-no.vx-editable:hover{box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--fg) 22%,transparent)}
    :is(.fb-lesson>summary,.fb-bulk-sum) .vx-no.vx-inline-edit{padding:0;background:transparent;box-shadow:none}
    :is(.fb-lesson>summary,.fb-bulk-sum) .vx-when.vx-editable{cursor:text;border-radius:6px;padding:1px 5px;margin:-1px -5px;transition:background .14s ease}
    :is(.fb-lesson>summary,.fb-bulk-sum) .vx-when.vx-editable:hover{background:var(--code-bg)}
    :is(.fb-lesson>summary,.fb-bulk-sum) .vx-when.vx-inline-edit{padding:0;margin:0;background:transparent}
    .vx-inline-no{width:52px;height:36px;box-sizing:border-box;padding:0 4px;border:1.5px solid var(--wayon-ink,#18181b);border-radius:9px;background:var(--card);color:var(--fg);font:700 15px/1 var(--sans,inherit);text-align:center;outline:none;box-shadow:0 0 0 2px color-mix(in srgb,var(--wayon-ink,#18181b) 14%,transparent)}
    .vx-inline-date{height:28px;box-sizing:border-box;padding:0 6px;border:1.5px solid var(--wayon-ink,#18181b);border-radius:7px;background:var(--card);color:var(--fg);font:600 13.5px/1.2 var(--sans,inherit);outline:none;box-shadow:0 0 0 2px color-mix(in srgb,var(--wayon-ink,#18181b) 14%,transparent)}
    :is(.fb-lesson>summary,.fb-bulk-sum) .vx-sub{font-size:12px}.vx-code-tag{display:inline-flex;align-items:center;padding:1px 6px;margin-right:6px;border-radius:6px;background:var(--code-bg);color:var(--muted);font:500 11px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.01em;vertical-align:middle}.fb-mounts-slot{padding:0 14px 12px}.fb-mounts-slot:empty{display:none;padding:0}.vx-tags{margin-left:auto;display:flex;align-items:center;gap:6px}.vx-tags:empty{display:none}
    .fb-lesson>summary .vx-copy.fb-icon-btn,.vx-copy{margin-left:auto}.vx-tags:not(:empty)+.vx-copy{margin-left:8px}
    @media (hover:hover) and (pointer:fine){.fb-swipe:hover summary .vx-tags,.fb-swipe:focus-within summary .vx-tags{position:absolute}}
    .vq{margin:6px 0 10px;padding:10px 12px;border:1px solid var(--line);border-radius:var(--wayon-r-inner,12px);background:var(--code-bg)}
    .vq-tabs{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px}
    .vq-tabs button{min-height:32px;padding:0 12px;border:1px solid var(--line);border-radius:999px;background:var(--card);color:var(--fg-secondary);font:inherit;font-size:13px;cursor:pointer}
    .vq-tabs button.on{border-color:var(--wayon-ink,#18181b);color:var(--fg);background:var(--card);font-weight:600}
    .vq-learners{font-size:11px;color:var(--muted);margin-left:auto}
    .vq-items{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}
    .vq-item{display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:4px 4px 4px 10px;border-radius:8px;background:var(--card);border:1px solid var(--line);font-size:13px}
    .vq-item b{font-weight:600}.vq-item span{color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:14em}
    .vq-item.wrong{border-color:var(--bad-border)}.vq-item.wrong b{color:var(--bad-dark)}
    .vq-item button{border:0;background:transparent;color:var(--muted);cursor:pointer;font-size:15px;min-width:24px;min-height:24px;border-radius:6px}
    .vq-item button:hover{background:var(--bad-bg);color:var(--bad)}
    .vq-empty{font-size:13px;color:var(--muted);margin-bottom:8px}
    .vq-actions{display:flex;gap:6px;flex-wrap:nowrap;align-items:center}
    .vq-actions button.pri{background:var(--wayon-ink,#18181b);border-color:var(--wayon-ink,#18181b);color:var(--wayon-ink-fg,#fff);font-weight:600}
    .vq textarea{width:100%;min-height:72px;margin-bottom:8px;padding:8px 10px;border:1px solid var(--line-strong);border-radius:var(--wayon-r-inner,12px);background:var(--card);color:var(--fg);font:inherit;font-size:14px;box-sizing:border-box}
    .vx-overlay{position:fixed;inset:0;z-index:200;background:rgba(0,0,0,.32);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);overscroll-behavior:contain;display:flex;align-items:center;justify-content:center;padding:16px}
    .vx-box{width:min(760px,100%);max-height:92dvh;display:flex;flex-direction:column;background:var(--card);color:var(--fg);border-radius:var(--wayon-r-panel,24px);box-shadow:0 24px 80px rgba(0,0,0,.32);overflow:hidden}
    .vx-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:14px 18px;border-bottom:1px solid var(--line)}.vx-head h3{margin:0 auto 0 0;font-size:17px;font-weight:650;letter-spacing:-.01em}
    .vx-head .vx-close.fb-icon-btn{margin-left:auto}
    .vx-body{padding:14px 18px;overflow:auto;overscroll-behavior:contain;flex:1}
    .vx-foot{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:12px 18px;border-top:1px solid var(--line)}
    .vx-foot>.fb-meta:first-child{margin-right:auto}
    .vx-filters{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
    .vx-filters button.on{border-color:var(--wayon-ink,#18181b);color:var(--wayon-ink-fg,#fff);background:var(--wayon-ink,#18181b)}
    .vx-banks{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;padding:8px 10px;border:1px solid var(--line);border-radius:var(--wayon-r-inner,12px);background:var(--code-bg)}
    .vx-banks-label{font-size:12px;font-weight:600;color:var(--muted);flex:none}
    .vx-bank-pills{display:flex;align-items:center;gap:6px;flex-wrap:wrap;flex:1 1 auto;min-width:0}
    .vx-bank-pill{min-height:30px;padding:0 10px;border:1px solid var(--line);border-radius:999px;background:var(--card);color:var(--fg-secondary);font:inherit;font-size:12.5px;font-weight:550;cursor:pointer;white-space:nowrap}
    .vx-bank-pill:hover{border-color:var(--wayon-ink,#18181b);color:var(--fg)}
    .vx-bank-pill.on{border-color:var(--wayon-ink,#18181b);background:var(--wayon-ink,#18181b);color:var(--wayon-ink-fg,#fff);font-weight:600}
    .vx-bank-select{min-height:32px!important;height:32px;padding:4px 10px!important;font-size:12.5px!important;margin-left:auto;max-width:100%}
    .vx-word-bank{margin-left:6px;font-size:11px;font-weight:500;color:var(--muted)}
    @media(max-width:599px){.vx-bank-select{width:100%;margin-left:0}}
    .vx-row{display:grid;grid-template-columns:24px minmax(0,1fr) auto;gap:4px 10px;align-items:center;padding:8px 4px;border-bottom:1px solid var(--line);cursor:pointer}
    .vx-row input{width:18px;height:18px;margin:0}.vx-row b{font-size:14px}.vx-row .m{color:var(--fg-secondary);font-size:13px}
    .vx-row b .pos{font-weight:400;color:var(--muted);font-size:12px}
    .vx-row .x{font-size:11px;color:var(--muted);white-space:nowrap}.vx-row .x.bad{color:var(--bad-dark)}
    .qgroup.vq-card{border:1px solid var(--line);border-radius:var(--wayon-r-card,18px);padding:12px 14px!important;margin:0 0 10px;background:var(--card)}
    .qgroup.vq-card>.qrow{display:none!important}
    .qgroup.vq-card>.qhead{display:flex;align-items:center;gap:6px 12px;flex-wrap:wrap;margin:0 0 8px;font-size:16px}
    .vq-meta{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13px;font-weight:400;color:var(--muted);margin-left:auto}
    .qgroup.vq-card{position:relative}.qgroup.vq-card>.qhead{padding-right:40px}
    .vq-fold{position:absolute;top:10px;right:10px;width:30px;height:30px;border:0;border-radius:8px;background:transparent;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;color:var(--muted)}
    .vq-fold:hover{background:var(--code-bg);color:var(--fg)}.vq-fold svg{width:16px;height:16px;transition:transform .2s}.vq-collapsed .vq-fold svg{transform:rotate(-90deg)}
    .vq-fold-note{display:none;font-size:13px;font-weight:450;color:var(--muted)}
    .qgroup.vq-card.vq-collapsed{background:var(--code-bg);padding:9px 14px!important;cursor:pointer}
    .qgroup.vq-card.vq-collapsed>:not(.qhead){display:none!important}.qgroup.vq-card.vq-collapsed>.qhead{margin:0;padding-right:0;gap:6px;flex-wrap:nowrap}
    .qgroup.vq-card.vq-collapsed .vq-meta{display:none}.qgroup.vq-card.vq-collapsed .vq-fold-note{display:inline}
    .qgroup.vq-card.vq-collapsed .vq-fold{position:static;width:auto;height:auto;padding:0 2px;background:none}.qgroup.vq-card.vq-collapsed .vq-fold svg{display:none}.qgroup.vq-card.vq-collapsed .vq-fold:after{content:'▸';font-size:11px;color:var(--muted)}
    .vq-session{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap}
    .vq-check{min-height:26px;height:26px;padding:0 9px;border:1px solid var(--line-strong);border-radius:999px;background:transparent;color:var(--muted);font:inherit;font-size:12px;font-weight:550;cursor:pointer;white-space:nowrap;font-variant-numeric:tabular-nums}
    .vq-check.on{background:var(--done-bg);border-color:var(--done-border);color:var(--done-dark);font-weight:600}
    .vq{margin:0;padding:0;border:0;background:transparent}
    .vq-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .vq-bar .vq-tabs{margin:0;display:inline-flex;gap:3px;padding:2px;border-radius:999px;background:var(--code-bg);border:1px solid var(--line)}
    .vq-bar .vq-tabs button{min-height:30px;border:0;border-radius:999px;background:transparent;color:var(--muted);padding:0 12px;font-size:13px;transition:background-color .16s cubic-bezier(.23,1,.32,1),color .16s cubic-bezier(.23,1,.32,1),box-shadow .16s cubic-bezier(.23,1,.32,1)}
    .vq-bar .vq-tabs button .vq-tab-cnt{font-size:10.5px;font-weight:600;opacity:.78;font-variant-numeric:tabular-nums}
    .vq-bar .vq-tabs button[data-quiz-state="pending"]{background:var(--vq-pending-bg,rgba(255,59,48,.11));color:var(--vq-pending-fg,#D70015);font-weight:550}
    .vq-bar .vq-tabs button[data-quiz-state="done"]{background:var(--done-bg,rgba(52,199,89,.13));color:var(--done-dark,#1B7F37);font-weight:550}
    .vq-bar .vq-tabs button.on{background:var(--card);color:var(--fg);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.12)}
    .vq-bar .vq-tabs button.on[data-quiz-state="pending"]{background:var(--card);color:var(--vq-pending-fg,#D70015);box-shadow:inset 0 0 0 1px var(--vq-pending-border,rgba(255,59,48,.34)),0 1px 3px rgba(0,0,0,.1)}
    .vq-bar .vq-tabs button.on[data-quiz-state="done"]{background:var(--card);color:var(--done-dark,#1B7F37);box-shadow:inset 0 0 0 1px var(--done-border,rgba(52,199,89,.32)),0 1px 3px rgba(0,0,0,.1)}
    .vq-bar .vq-actions{margin-left:auto}
    .vq-result-info{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;min-width:0}
    .vq-result-info .vq-label{overflow-wrap:anywhere}
    .vq-done{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;padding:10px 12px;align-items:center}
    .vq-result-actions{display:flex;align-items:center;justify-content:flex-end;gap:6px;flex-wrap:nowrap}
    .vx-foot .vq-retry-wrong{color:var(--bad-dark,#b42318);border-color:var(--bad-border,color-mix(in srgb,var(--bad-dark,#b42318) 32%,transparent));background:var(--card)}
    .vx-foot .vq-retry-wrong:hover{background:var(--bad-bg,#fdecec)}
    .qgroup.vq-card>.qhead{display:grid;grid-template-columns:minmax(100px,1fr) auto;align-items:center;gap:10px 16px}
    .qgroup.vq-card.vq-collapsed>.qhead{display:flex}
    .vq-collapsed .vq-student-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .vq-meta{margin:0;justify-content:flex-end}
    .vq-session{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:6px;align-items:center}
    .vq-session>span:first-child{min-width:0;overflow-wrap:anywhere;margin-right:4px}
    @media(max-width:699px){
      .qgroup.vq-card>.qhead{grid-template-columns:minmax(0,1fr);gap:8px}
      .vq-meta{width:100%;justify-content:flex-start}.vq-session{width:100%}
      .vq-bar{align-items:center;gap:8px}.vq-bar .vq-actions{margin-left:auto}
      .vq-done{grid-template-columns:minmax(0,1fr);gap:10px}.vq-result-actions{justify-content:flex-end;flex-wrap:wrap}
      .vq-result-info{gap:6px 10px}.vq-result-info .vq-tally{flex-basis:100%}
    }
    .vq-items{margin:10px 0 0}
    .vq-add-student{order:5}
    .vq-extra-source{font-size:12.5px;color:var(--muted)}
    .vq-extra-status{display:inline-flex;align-items:center;cursor:default}
    .vq-remove-extra.fb-icon-btn{width:28px;min-width:28px;height:28px;min-height:28px}.vq-remove-extra.fb-icon-btn svg{width:14px;height:14px}
    .vx-add-list{display:flex;flex-direction:column;gap:8px;margin-top:10px}
    .vx-add-item{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;text-align:left;padding:11px 14px;border:1px solid var(--line);border-radius:var(--wayon-r-inner,12px);background:var(--card);color:var(--fg);font:inherit;cursor:pointer}
    .vx-add-item:hover:not(:disabled){border-color:var(--wayon-ink,#18181b)}
    .vx-add-item:disabled{opacity:.6;cursor:default}
    .vx-add-item b{font-size:15px;font-weight:600}
    .vx-add-item span{font-size:12px;color:var(--muted)}
    .vx-add-create{width:100%;margin-top:8px}
    .vq-wrong-panel[hidden]{display:none!important}
    .vq-wrong-toggle svg{transition:transform .18s ease}
    .vq-wrong-toggle.is-open svg{transform:rotate(180deg)}
    @media (prefers-reduced-motion: reduce){.vq-wrong-toggle svg{transition:none}}
    .vq-label-toggle{cursor:pointer;display:inline-flex;align-items:center;gap:4px;border-radius:6px;padding:1px 4px;margin:-1px -4px;transition:background-color .14s ease}
    .vq-label-toggle:hover{background:color-mix(in srgb,var(--wayon-ink,#18181b) 7%,transparent)}
    .vq-label-toggle:focus-visible{outline:2px solid var(--wayon-ink,#18181b);outline-offset:2px}
    .vq-n-toggle{cursor:pointer}
    .vq-wrong-panel{margin-top:8px;display:flex;flex-direction:column;gap:8px}
    .ux-plan-quiz .vq-wrong-panel{margin-top:0}
    .vq-wrong-panel[hidden]{display:none!important}
    .vq-wrong-panel>.vq-wrong-bar,.vq-wrong-panel>.vq-wrong-editor,.vq-wrong-panel>.vq-paste-wrap{margin-top:0}
    .vq-wrong-bar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:8px}
    .vq-wrong-pill{min-height:28px;height:28px;padding:0 11px;border:1px solid var(--line-strong);border-radius:999px;background:var(--card);color:var(--fg-secondary);font-size:12.5px;font-weight:500;display:inline-flex;align-items:center;gap:5px;white-space:nowrap;cursor:pointer;transition:background .15s,border-color .15s,color .15s}
    .vq-wrong-pill:hover:not(:disabled){border-color:var(--wayon-ink,#18181b);color:var(--fg);background:var(--code-bg)}
    .vq-wrong-pill .cnt{font-size:11.5px;font-weight:650;color:var(--bad-dark,#b42318);font-variant-numeric:tabular-nums}
    body.wayon-workbench .vq-wrong-pill.pick-more.wayon-icon-btn,
    .vq-wrong-pill.pick-more{margin-left:auto;width:28px;min-width:28px;height:28px;min-height:28px;padding:0;border:1px solid var(--line-strong);border-radius:999px;background:var(--card);color:var(--fg-secondary);justify-content:center;flex:none;box-shadow:none}
    body.wayon-workbench .vq-wrong-pill.pick-more.wayon-icon-btn:hover:not(:disabled),
    .vq-wrong-pill.pick-more:hover:not(:disabled){border-color:var(--wayon-ink,#18181b);color:var(--fg);background:var(--code-bg);box-shadow:none}
    body.wayon-workbench .vq-wrong-pill.pick-more.wayon-icon-btn svg,
    .vq-wrong-pill.pick-more svg{width:14px;height:14px;flex:none;pointer-events:none}
    .vq-wrong-pill:active:not(:disabled){transform:scale(.96)}
    .vq-wrong-editor{margin-top:8px;border:1px solid var(--apple-hairline,var(--line));border-radius:12px;background:var(--card);overflow:hidden}
    .vq-wrong-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px 6px 11px;background:var(--wayon-btn-surface,var(--code-bg));border-bottom:1px solid var(--apple-hairline,var(--line));font-size:12px;font-weight:500;color:var(--muted)}
    .vq-wrong-head>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-variant-numeric:tabular-nums}
    .vq-wrong-head-btns{display:inline-flex;align-items:center;gap:6px;flex:none}
    .vq-wrong-mode-btn{flex:none;white-space:nowrap;min-height:24px;height:24px;padding:0 9px;border:1px solid var(--apple-hairline,var(--line-strong));border-radius:999px;background:var(--card);color:var(--fg-secondary);font-size:11.5px;font-weight:550;line-height:1;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:background-color .14s ease,border-color .14s ease,color .14s ease}
    .vq-wrong-mode-btn:hover{border-color:var(--wayon-ink,#18181b);color:var(--fg);background:var(--code-bg)}
    .vq-wrong-mode-btn.pri{background:var(--wayon-ink,#18181b);border-color:var(--wayon-ink,#18181b);color:var(--wayon-ink-fg,#fff)}
    .vq-wrong-mode-btn.pri:hover{background:var(--wayon-ink-hover,#27272a);color:var(--wayon-ink-fg,#fff)}
    .vq-wrong-list{max-height:232px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;padding:2px 0}
    .vq-wrong-row{position:relative;display:grid;grid-template-columns:20px minmax(0,1fr);align-items:baseline;gap:6px;padding:7px 11px 7px 10px;border-bottom:1px solid var(--apple-hairline,var(--line));font-size:13px;line-height:1.45;transition:background-color .12s ease}
    .vq-wrong-row:last-child{border-bottom:0}
    @media(hover:hover){.vq-wrong-row:hover{background:color-mix(in srgb,var(--fg,#18181b) 3%,transparent)}}
    .vq-wrong-idx{font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums;text-align:right;user-select:none}
    .vq-wrong-main{display:flex;align-items:baseline;column-gap:5px;row-gap:1px;flex-wrap:wrap;min-width:0}
    .vq-wrong-main b{font-weight:600;color:var(--fg);font-size:13px;overflow-wrap:anywhere}
    .vq-wrong-main .pos{font-size:11.5px;color:var(--muted);flex:none}
    .vq-wrong-main .m{font-size:12.5px;color:var(--fg-secondary);overflow-wrap:anywhere}
    .vq-wrong-tag{font-size:11px;padding:1px 6px;border-radius:999px;background:var(--bad-bg,#fdecec);color:var(--bad-dark,#b42318);font-weight:500}
    .vq-wrong-row-acts{position:absolute;right:6px;top:50%;transform:translateY(-50%);display:inline-flex;align-items:center;gap:3px;padding:2px 2px 2px 18px;border-radius:999px;background:linear-gradient(90deg,transparent 0%,var(--card) 34%)}
    body.wayon-workbench .vq-wrong-row-acts button.fb-icon-btn.wayon-icon-btn,
    .vq-wrong-row-acts button.fb-icon-btn{width:24px;min-width:24px;height:24px;min-height:24px;padding:0;border:0;border-radius:999px;background:var(--card);color:var(--fg-secondary);box-shadow:inset 0 0 0 1px var(--apple-hairline,var(--line-strong))}
    body.wayon-workbench .vq-wrong-row-acts button.fb-icon-btn.wayon-icon-btn:hover:not(:disabled),
    .vq-wrong-row-acts button.fb-icon-btn:hover:not(:disabled){background:var(--code-bg);color:var(--fg)}
    body.wayon-workbench .vq-wrong-row-acts button.fb-icon-btn.wayon-icon-btn.danger:hover:not(:disabled),
    .vq-wrong-row-acts button.fb-icon-btn.danger:hover:not(:disabled){background:var(--bad-bg,#fdecec);color:var(--bad-dark,#b42318);box-shadow:inset 0 0 0 1px var(--bad-border,rgba(217,48,37,.24))}
    body.wayon-workbench .vq-wrong-row-acts button.fb-icon-btn.wayon-icon-btn svg,
    .vq-wrong-row-acts button.fb-icon-btn svg{width:12.5px;height:12.5px}
    @media(hover:none),(pointer:coarse){.vq-wrong-row{padding-right:62px}}
    .vq-wrong-inline{grid-column:1/-1;display:flex;align-items:center;gap:5px;flex-wrap:wrap;padding:2px 0}
    .vq-wrong-inline input{height:27px;min-height:27px;padding:0 8px;border:1px solid var(--apple-hairline,var(--line-strong));border-radius:7px;background:var(--code-bg);color:var(--fg);font-size:12.5px}
    .vq-wrong-inline input.w-in{flex:1 1 110px;min-width:90px}
    .vq-wrong-inline input.p-in{width:54px;flex:none}
    .vq-wrong-inline input.m-in{flex:2 1 130px;min-width:110px}
    .vq-wrong-batch{padding:8px 10px;display:flex;flex-direction:column;gap:8px;background:var(--card)}
    .vq-wrong-batch textarea{width:100%;padding:8px 10px;border:1px solid var(--apple-hairline,var(--line-strong));border-radius:8px;background:var(--code-bg);color:var(--fg);font:inherit;font-size:12.5px;line-height:1.55;resize:vertical;min-height:108px}
    .vq-wrong-batch textarea:focus{outline:none;border-color:var(--wayon-ink,#18181b)}
    .vq-wrong-batch-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:11.5px;color:var(--muted)}
    .vq-paste-wrap{display:flex;flex-direction:column;gap:8px;margin-top:8px;width:100%;min-width:0;box-sizing:border-box}
    .vq-paste{display:flex;align-items:center;gap:8px;margin-top:8px;width:100%;min-width:0;box-sizing:border-box}.vq-paste-wrap>.vq-paste{margin-top:0}.vq-paste textarea{flex:1 1 0%;width:auto;min-width:0;max-width:100%;min-height:0!important;margin:0!important;resize:vertical}
    .vq-paste-filter{display:flex;flex-direction:column;gap:6px;width:100%;min-width:0;box-sizing:border-box}
    .vq-paste-filter[hidden]{display:none!important}
    .vq-paste-pills{display:flex;align-items:center;gap:6px;flex-wrap:wrap;width:100%;min-width:0}
    .vq-paste-pill{min-height:27px;height:27px;padding:0 10px;border:1px solid var(--line-strong);border-radius:999px;background:var(--card);color:var(--fg-secondary);font-size:12px;font-weight:500;display:inline-flex;align-items:center;gap:5px;cursor:pointer;white-space:nowrap;transition:background .15s,border-color .15s,color .15s}
    .vq-paste-pill:hover:not(:disabled){border-color:var(--wayon-ink,#18181b);color:var(--fg);background:var(--code-bg)}
    .vq-paste-pill .cnt{font-size:11.5px;font-weight:650;font-variant-numeric:tabular-nums;color:var(--muted)}
    .vq-paste-pill.is-wrong .cnt{color:var(--bad-dark,#b42318)}
    .vq-paste-pill.is-active{background:var(--wayon-ink,#18181b);border-color:var(--wayon-ink,#18181b);color:var(--wayon-ink-fg,#fff)}
    .vq-paste-pill.is-active:hover:not(:disabled){background:var(--wayon-ink-hover,#27272a);border-color:var(--wayon-ink-hover,#27272a);color:var(--wayon-ink-fg,#fff)}
    .vq-paste-pill.is-active .cnt{color:rgba(255,255,255,.85)}
    .vq-paste-pill.vq-paste-pick-toggle{margin-left:auto}
    .vq-paste-hint{font-size:12px;color:var(--muted);padding:0 2px}
    .vq-paste-preview{border:1px solid var(--line);border-radius:12px;background:var(--card);overflow:hidden}
    .vq-paste-preview[hidden]{display:none!important}
    .vq-paste-preview-list{max-height:216px;overflow-y:auto}
    .vq-paste-item{display:grid;grid-template-columns:16px minmax(0,1fr) auto;align-items:start;gap:8px;padding:7px 10px;border-bottom:1px solid var(--line);font-size:13px;cursor:pointer;transition:background .12s,opacity .12s}
    .vq-paste-item:last-child{border-bottom:0}
    .vq-paste-item:hover{background:var(--code-bg);opacity:1}
    .vq-paste-item.is-dim{opacity:.58}
    .vq-paste-item input{margin:2px 0 0;width:15px;height:15px;accent-color:var(--wayon-ink,#18181b);cursor:pointer}
    .vq-paste-item-body{display:flex;align-items:baseline;gap:5px;flex-wrap:wrap;min-width:0;line-height:1.45}
    .vq-paste-item-body b{font-weight:600;color:var(--fg);overflow-wrap:anywhere}
    .vq-paste-item-body .pos{font-size:11.5px;color:var(--muted)}
    .vq-paste-item-body .m{font-size:12.5px;color:var(--fg-secondary);overflow-wrap:anywhere}
    .vq-paste-item-body .n{font-size:11px;padding:0 6px;border-radius:999px;background:var(--code-bg);color:var(--muted)}
    .vq-paste-badge{font-size:11px;line-height:18px;padding:0 6px;border-radius:999px;font-weight:600;white-space:nowrap}
    .vq-paste-badge.is-wrong{background:var(--bad-bg,#fdecec);color:var(--bad-dark,#b42318)}
    .vq-paste-badge.is-right{background:var(--done-bg,#edf7ef);color:var(--done-dark,#1f7a3a)}
    .vq-paste-badge.is-unmarked{background:var(--code-bg);color:var(--muted)}
    /* High-specificity icon-only overrides for workbench quiz mode (prevents legacy ux.js pill padding or ::before double icons) */
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar .vq-actions button.fb-icon-btn.wayon-icon-btn,
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-paste .vq-paste-add.fb-icon-btn.wayon-icon-btn,
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-result-actions button.fb-icon-btn.wayon-icon-btn{width:34px!important;min-width:34px!important;height:34px!important;min-height:34px!important;padding:0!important;border:0!important;border-radius:999px!important;margin:0!important}
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar .vq-actions button.fb-icon-btn.wayon-icon-btn.vq-primary-add,
    .vq-bar .vq-actions button.vq-primary-add{background:var(--wayon-ink,#18181b)!important;color:var(--wayon-ink-fg,#fff)!important;box-shadow:0 2px 8px -2px rgba(15,23,42,.24)!important}
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar .vq-actions button.fb-icon-btn.wayon-icon-btn.vq-primary-add:hover:not(:disabled),
    .vq-bar .vq-actions button.vq-primary-add:hover:not(:disabled){background:var(--wayon-ink-hover,#27272a)!important;color:var(--wayon-ink-fg,#fff)!important;box-shadow:0 4px 12px -2px rgba(15,23,42,.32)!important}
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar .vq-actions button.fb-icon-btn.wayon-icon-btn.vq-bundle-share[data-copied="1"],
    .vq-bundle-share[data-copied="1"]{background:var(--done-bg,#edf7ef)!important;color:var(--done-dark,#1f7a3a)!important;box-shadow:inset 0 0 0 1px var(--done-border,rgba(31,122,58,.24))!important}
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-result-actions button.fb-icon-btn.wayon-icon-btn.pri{background:var(--wayon-ink,#18181b)!important;color:var(--wayon-ink-fg,#fff)!important;box-shadow:0 2px 8px -2px rgba(15,23,42,.24)!important}
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-result-actions button.fb-icon-btn.wayon-icon-btn.pri:hover{background:var(--wayon-ink-hover,#27272a)!important}
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-result-actions button.fb-icon-btn.wayon-icon-btn.vq-retry-wrong{background:var(--bad-bg,#fdecec)!important;color:var(--bad-dark,#b42318)!important;box-shadow:inset 0 0 0 1px var(--bad-border,rgba(217,48,37,.22))!important}
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done)>.vq-clear.fb-icon-btn.wayon-icon-btn{width:34px!important;min-width:34px!important;height:34px!important;min-height:34px!important;padding:0!important;border:0!important;border-radius:999px!important;background:var(--wayon-panel-bg,#fff)!important;box-shadow:inset 0 0 0 1px var(--wayon-panel-border,rgba(24,24,27,.09))!important}
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-start.fb-icon-btn.wayon-icon-btn{background:var(--wayon-ink,#18181b)!important;color:var(--wayon-ink-fg,#fff)!important;font-size:inherit!important;line-height:1!important}
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-start.fb-icon-btn.wayon-icon-btn:hover{background:var(--wayon-ink-hover,#27272a)!important}
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-start.fb-icon-btn.wayon-icon-btn::before{content:none!important;display:none!important}
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-copy.fb-icon-btn.wayon-icon-btn[data-copied="1"] svg,
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-share.fb-icon-btn.wayon-icon-btn[data-copied="1"] svg{display:block!important}
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-copy.fb-icon-btn.wayon-icon-btn[data-copied="1"]::before,
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-share.fb-icon-btn.wayon-icon-btn[data-copied="1"]::before{content:none!important;display:none!important}
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-share.fb-icon-btn.wayon-icon-btn{width:34px!important;min-width:34px!important;height:34px!important;min-height:34px!important;padding:0!important;border:0!important;border-radius:999px!important;background:var(--wayon-panel-bg,#fff)!important;box-shadow:inset 0 0 0 1px var(--wayon-panel-border,rgba(24,24,27,.09))!important}
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-share.fb-icon-btn.wayon-icon-btn[data-copied="1"],
    .fb-vocab-share-sel[data-copied="1"],.vq-share-done[data-copied="1"]{background:var(--done-bg,#edf7ef)!important;color:var(--done-dark,#1f7a3a)!important}
    .vx-list{display:flex;flex-direction:column}
    .vx-section{margin:20px 0 6px;padding:0 4px 7px;border-bottom:1px solid var(--line);font-size:12.5px;font-weight:600;color:var(--muted);letter-spacing:.01em}
    .vx-section:first-child{margin-top:0}.fb-entry-notes,.vx-note{white-space:pre-wrap;overflow-wrap:anywhere}.vx-note{font-size:12px;color:var(--muted);line-height:1.65;margin-top:7px}
    .vx-list[data-hide="en"] .vx-note{visibility:hidden}.vx-q.peek .vx-note{visibility:visible}
    .fb-wtop .w{max-width:100%;min-width:0}.vx-text{min-width:0;overflow-wrap:anywhere}
    .vx-q{display:grid;grid-template-columns:28px minmax(0,1fr) 32px 44px 44px;align-items:center;gap:4px 8px;padding:10px 4px;border-bottom:1px solid var(--line);cursor:default}
    .vx-text{min-width:0;cursor:pointer}.vx-text .vx-en{margin-bottom:2px}
    .vx-speak{width:30px;height:30px;min-width:30px;min-height:30px;padding:0;border:0;border-radius:999px;background:transparent;color:var(--muted);opacity:.72;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;justify-self:center;transition:background-color .15s ease,color .15s ease,opacity .15s ease,transform .12s ease}
    .vx-speak svg{width:15.5px;height:15.5px;flex:none;pointer-events:none}
    @media(hover:hover){.vx-q:hover .vx-speak{opacity:.95}.vx-speak:hover{background:var(--code-bg);color:var(--fg);opacity:1}}
    .vx-speak:active{transform:scale(.92)}
    .vx-speak[data-speaking="1"],.fb-vrow-speak-btn[data-speaking="1"]{background:var(--wayon-ink,#18181b)!important;color:var(--wayon-ink-fg,#fff)!important;opacity:1!important;box-shadow:0 2px 8px -2px rgba(15,23,42,.26)}
    .vx-ok{width:40px;height:40px;border:1px solid var(--line-strong);border-radius:10px;background:transparent;color:var(--muted);font-size:18px;cursor:pointer}
    .vx-q.right .vx-ok{background:var(--done);border-color:var(--done);color:#fff}.vx-q.right{background:var(--done-bg)}
    .vx-allright{margin-left:auto}
    .vx-q.was-wrong .vx-no{color:var(--bad)}
    .vx-no{font-size:12px;color:var(--muted);text-align:right;font-variant-numeric:tabular-nums}
    .vx-zh{font-size:13px;line-height:1.45;color:var(--fg-secondary);overflow-wrap:anywhere}
    .vx-en b{font-size:20px;font-weight:650;letter-spacing:-.01em}.vx-en small{color:var(--muted);font-size:12px}
    .vx-q[data-kind="sentence"] .vx-en{line-height:1.65}
    .vx-q[data-kind="sentence"] .vx-en b{font-size:16px;font-weight:400;letter-spacing:0}
    .vx-x{width:40px;height:40px;border:1px solid var(--line-strong);border-radius:10px;background:transparent;color:var(--muted);font-size:18px;cursor:pointer}
    .vx-q.wrong{background:var(--bad-bg)}.vx-q.wrong .vx-x{background:var(--bad);border-color:var(--bad);color:#fff}
    .vx-q.wrong .vx-en b{color:var(--bad-dark)}
    .vx-main{display:flex;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;gap:6px 12px;min-width:0}
    .vx-main>.vx-text{flex:1 1 190px;min-width:0}
    .vx-why{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-left:auto;flex:0 0 auto}.vx-why:empty{display:none}
    .vx-why button{min-height:28px;padding:0 10px;border:1px solid var(--bad-border);border-radius:999px;background:var(--card);color:var(--bad-dark);font:inherit;font-size:12px;white-space:nowrap;cursor:pointer;transition:background-color 120ms ease,border-color 120ms ease,color 120ms ease}
    .vx-why button.on{background:var(--bad);color:#fff;border-color:var(--bad)}
    .vx-list[data-hide="en"] .vx-q:not([data-kind="pronunciation"]):not(.peek) .vx-en,.vx-list[data-hide="zh"] .vx-q:not(.peek) .vx-zh{filter:blur(7px);opacity:.32;user-select:none}
    .vx-quizov{--vl-brand:#2855a3;--vl-brand-subtle:rgba(40,85,163,.08);--vl-canvas:#f5f6f8;--vl-card:#ffffff;--vl-subtle:#f1f3f7;--vl-line:rgba(15,23,42,.08);--vl-line-soft:rgba(15,23,42,.06);--vl-fg:#18181b;--vl-fg-sec:#52525b;--vl-muted:#86868b}
    @media(prefers-color-scheme:dark){:root:not([data-theme="light"]) .vx-quizov{--vl-brand:#7ea8f8;--vl-brand-subtle:rgba(126,168,248,.14);--vl-canvas:#0b0c0e;--vl-card:#16171a;--vl-subtle:#1e2025;--vl-line:rgba(255,255,255,.09);--vl-line-soft:rgba(255,255,255,.06);--vl-fg:#f4f4f6;--vl-fg-sec:#b4b4bc;--vl-muted:#7c7c86}}
    :root[data-theme="dark"] .vx-quizov{--vl-brand:#7ea8f8;--vl-brand-subtle:rgba(126,168,248,.14);--vl-canvas:#0b0c0e;--vl-card:#16171a;--vl-subtle:#1e2025;--vl-line:rgba(255,255,255,.09);--vl-line-soft:rgba(255,255,255,.06);--vl-fg:#f4f4f6;--vl-fg-sec:#b4b4bc;--vl-muted:#7c7c86}
    .vx-quizov .vx-box{width:min(880px,100%);background:var(--vl-canvas)}
    .vx-quizov .vx-head{padding:12px 18px;gap:6px;flex-wrap:nowrap;background:var(--vl-card);border-bottom:1px solid var(--vl-line)}.vx-quizov .vx-head h3{flex:1 1 auto;min-width:0;font-size:15.5px;font-weight:650;margin-right:auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .vx-quizov .vx-head .vx-head-sep{width:1px;height:18px;background:var(--vl-line);flex:none;margin:0 2px}
    .vx-quizov .vx-head .vx-copy-pair{display:inline-flex;align-items:center;gap:5px;flex:none}
    .vx-quizov .vx-head button.fb-icon-btn{width:34px;min-width:34px;height:34px;min-height:34px;padding:0;border-radius:999px;flex:none}
    .vx-quizov .vx-head button.fb-icon-btn svg{width:16.5px;height:16.5px;flex:none;pointer-events:none}
    .vx-quizov .vx-head .vx-copy-pair button.fb-icon-btn[data-copied="1"]{background:var(--done-bg,#edf7ef);border-color:var(--done-border,#cce6d2);color:var(--done-dark,#1f7a3a)}
    .vx-quizov .vx-head .vx-accent{height:34px;padding:3px;gap:1px;flex:none;align-items:center}
    .vx-quizov .vx-head .vx-accent button{min-height:28px;height:28px;padding:0 9px;font-size:12px}
    .vx-quizov .vx-head .vx-hide{height:34px;padding:3px;gap:2px;flex:none;align-items:center}
    .vx-quizov .vx-head .vx-hide button{width:30px;min-width:30px;min-height:28px;height:28px;padding:0;display:inline-flex;align-items:center;justify-content:center;border-radius:999px}
    .vx-quizov .vx-head .vx-hide button svg{width:16px;height:16px;flex:none;pointer-events:none}
    .vx-quizov .vx-head .vx-allright.fb-icon-btn{margin-left:0}.vx-quizov .vx-head .vx-close.fb-icon-btn{margin-left:0}
    @media(max-width:679px){.vx-quizov .vx-head{flex-wrap:wrap;padding:10px 14px}.vx-quizov .vx-head .vx-head-sep{display:none}}
    .vx-quizov .vx-body{padding:18px 20px 26px;background:var(--vl-canvas)}
    .vx-quizov .vx-list{display:flex;flex-direction:column;width:min(760px,100%);margin:0 auto}
    .vx-quizov .vx-subject-head{margin:10px 0 8px;padding:2px 6px;display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:16px;font-weight:700;letter-spacing:-.01em;color:var(--vl-fg)}
    .vx-quizov .vx-subject-head:first-child{margin-top:0}
    .vx-quizov .vx-subject-title{display:inline-flex;align-items:center;gap:4px}
    .vx-quizov .vx-subject-count{padding:2px 9px;border-radius:999px;background:var(--vl-subtle);border:1px solid var(--vl-line);font-size:12px;font-weight:600;color:var(--vl-muted);font-variant-numeric:tabular-nums}
    .vx-quizov .vx-section{margin:0;padding:12px 16px;background:var(--vl-subtle);border:1px solid var(--vl-line);border-radius:18px 18px 0 0;font-size:14px;font-weight:650;color:var(--vl-brand);letter-spacing:-.01em;display:flex;align-items:center;justify-content:space-between;gap:8px}
    .vx-quizov .vx-section-count{font-size:12px;font-weight:500;color:var(--vl-muted);font-variant-numeric:tabular-nums}
    .vx-quizov .vx-q{display:grid;grid-template-columns:24px minmax(0,1fr) 36px 36px 36px;align-items:start;gap:4px 10px;padding:13px 16px;background:var(--vl-card);border-left:1px solid var(--vl-line);border-right:1px solid var(--vl-line);border-top:1px solid var(--vl-line-soft);border-bottom:0;border-radius:0;transition:background-color 140ms ease}
    .vx-quizov .vx-q[data-sec-unheaded-first="1"]{border-top:1px solid var(--vl-line);border-top-left-radius:18px;border-top-right-radius:18px}
    .vx-quizov .vx-q[data-sec-headed-first="1"]{border-top:0}
    .vx-quizov .vx-q[data-sec-last="1"]{border-bottom:1px solid var(--vl-line);border-bottom-left-radius:18px;border-bottom-right-radius:18px;margin-bottom:14px;box-shadow:0 6px 18px -12px rgba(15,23,42,.08)}
    .vx-quizov .vx-q[data-sec-last="1"]:last-child{margin-bottom:2px}
    @media(hover:hover){.vx-quizov .vx-q:not(.right):not(.wrong):hover{background:rgba(40,85,163,.025)}}
    .vx-quizov .vx-q.right{background:var(--done-bg)}.vx-quizov .vx-q.wrong{background:var(--bad-bg)}
    .vx-quizov .vx-no{width:24px;height:24px;margin-top:2px;border-radius:999px;background:var(--vl-subtle);color:var(--vl-muted);font-size:11.5px;font-weight:600;display:inline-flex;align-items:center;justify-content:center;text-align:center;font-variant-numeric:tabular-nums}
    .vx-quizov .vx-q.was-wrong .vx-no{background:var(--bad-bg);color:var(--bad)}
    .vx-quizov .vx-main{display:flex;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;gap:6px 14px;min-width:0;min-height:36px}
    .vx-quizov .vx-text{flex:1 1 190px;display:flex;flex-direction:column;gap:4px;min-width:0;cursor:pointer}
    .vx-quizov .vx-text .vx-en{margin:0;display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 8px}
    .vx-quizov .vx-en b{font-size:16.5px;font-weight:650;line-height:1.38;letter-spacing:-.01em;color:var(--vl-fg);overflow-wrap:anywhere}
    .vx-quizov .vx-en small.vx-pos{display:inline-flex;align-items:center;padding:1px 7px;border-radius:999px;font-size:11.5px;font-weight:600;font-style:italic;color:var(--vl-brand);background:var(--vl-brand-subtle);letter-spacing:0}
    .vx-quizov .vx-q[data-kind="sentence"] .vx-en b{font-size:15.5px;font-weight:560;line-height:1.5;letter-spacing:0}
    .vx-quizov .vx-zh{font-size:14px;line-height:1.5;color:var(--vl-fg-sec);overflow-wrap:anywhere}
    .vx-quizov .vx-notes{display:flex;flex-direction:column;gap:3px;margin-top:3px}
    .vx-quizov .vx-note{margin:0;padding:5px 9px;border-radius:9px;background:var(--vl-subtle);border-left:2.5px solid rgba(40,85,163,.35);font-size:12.5px;line-height:1.5;color:var(--vl-muted)}
    .vx-quizov .vx-speak{width:36px;height:36px;min-width:36px;min-height:36px;border-radius:999px;background:var(--vl-subtle);color:var(--vl-fg-sec);opacity:1}
    .vx-quizov .vx-speak svg{width:17px;height:17px}
    @media(hover:hover){.vx-quizov .vx-speak:hover{background:var(--vl-brand-subtle);color:var(--vl-brand)}}
    .vx-quizov .vx-speak[data-speaking="1"]{background:var(--vl-brand)!important;color:#fff!important;box-shadow:0 4px 12px -4px rgba(40,85,163,.45)}
    .vx-quizov :is(.vx-ok,.vx-x){width:36px;height:36px;border-radius:10px;font-size:16px;background:var(--vl-card);border-color:var(--vl-line)}
    .vx-quizov .vx-why{margin:5px 8px 0 auto;flex:0 0 auto;display:flex;align-items:center;gap:6px;flex-wrap:nowrap}.vx-quizov .vx-why button{min-height:26px;height:26px;padding:0 10px}
    @media(hover:hover){.vx-quizov .vx-why button:not(.on):hover{background:var(--bad-bg);border-color:var(--bad)}}
    .vx-quizov .vx-foot{align-items:center;justify-content:flex-end;padding:10px 18px;gap:8px;background:var(--vl-card);border-top:1px solid var(--vl-line)}.vx-quizov .vx-foot .fb-meta{margin-right:auto}
    .vx-quizov .vx-foot .fb-btn{min-width:72px}
    .vx-quizov .vx-foot button.fb-icon-btn{width:36px;min-width:36px;height:36px;min-height:36px;padding:0;border-radius:999px}
    .vx-quizov .vx-foot button.fb-icon-btn svg{width:17px;height:17px;flex:none;pointer-events:none}
    .vx-quizov .vx-foot button.fb-icon-btn.pri{background:var(--wayon-ink,#18181b);color:var(--wayon-ink-fg,#fff);border-color:transparent;box-shadow:0 2px 8px -2px rgba(15,23,42,.24)}
    .vx-quizov .vx-foot button.fb-icon-btn.pri:hover:not(:disabled){background:var(--wayon-ink-hover,#27272a);color:var(--wayon-ink-fg,#fff)}
    .vx-quizov .vx-foot button.fb-icon-btn.vq-retry-wrong{background:var(--bad-bg,#fdecec);color:var(--bad-dark,#b42318);border-color:var(--bad-border,rgba(217,48,37,.22))}
    .vx-quizov .vx-foot button.fb-icon-btn[data-copied="1"]{background:var(--done-bg,#edf7ef);border-color:var(--done-border,#cce6d2);color:var(--done-dark,#1f7a3a);box-shadow:none}
    .vx-quizov .vx-summary{background:var(--vl-card);border:1px solid var(--vl-line);border-radius:18px;padding:16px}
    @media (pointer:coarse){.vx-quizov .vx-speak{width:38px;height:38px;min-width:38px;min-height:38px}.vx-quizov :is(.vx-ok,.vx-x){width:40px;height:40px}.vx-quizov .vx-q{grid-template-columns:24px minmax(0,1fr) 38px 40px 40px}.vx-quizov .vx-main{min-height:40px}.vx-quizov .vx-why{margin-top:7px}}
    @media(max-width:599px){.vx-quizov .vx-body{padding:12px 12px 20px}.vx-quizov .vx-q{padding:12px 12px;gap:4px 7px;grid-template-columns:22px minmax(0,1fr) 34px 36px 36px}.vx-quizov .vx-main{flex-direction:column;align-items:stretch;gap:6px;min-height:0}.vx-quizov .vx-text{flex:none;width:100%}.vx-quizov .vx-why{margin:0;flex-wrap:wrap}}
    .vx-score{font-size:40px;font-weight:700;text-align:center;margin:10px 0}
    @media(max-width:599px){.vx-q{grid-template-columns:20px minmax(0,1fr) 36px 44px 44px}.vx-main{flex-direction:column;align-items:stretch;gap:6px}.vx-why{margin-left:0}.vq-meta{margin-left:0}}
    .vx-card{text-align:center;padding:30px 10px}
    .vx-count{font-size:13px;color:var(--muted);margin-bottom:12px}
    .vx-prompt{font-size:clamp(26px,5vw,40px);font-weight:650;line-height:1.3;overflow-wrap:anywhere}
    .vx-hint{font-size:14px;color:var(--muted);margin-top:8px;white-space:pre-wrap}
    .vx-answer{margin-top:22px;font-size:clamp(22px,4vw,32px);color:var(--wayon-ink,#18181b);font-weight:600;overflow-wrap:anywhere;min-height:1.4em}
    .vx-reasons{display:flex;gap:6px;justify-content:center;margin-top:12px;flex-wrap:wrap}
    .vx-reasons button.on{background:var(--bad-bg);border-color:var(--bad);color:var(--bad-dark)}
    .vx-big{flex:1;min-height:56px;font-size:17px!important;font-weight:650!important}
    .vx-big.right{background:var(--done-bg)!important;border-color:var(--done-border)!important;color:var(--done-dark)!important}
    .vx-big.wrong{background:var(--bad-bg)!important;border-color:var(--bad-border)!important;color:var(--bad-dark)!important}
    .vx-summary pre{white-space:pre-wrap;background:var(--code-bg);padding:12px;border-radius:var(--wayon-r-inner,12px);font:14px/1.7 var(--sans)}
    .vx-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483602;padding:8px 14px;border-radius:999px;background:var(--fg);color:var(--card);font-size:13px;opacity:.92;pointer-events:none}
    .vx-toast.bad{background:var(--bad);color:#fff}
    .fb-cal-pop{position:absolute;top:calc(100% + 8px);right:0;z-index:2100;width:272px;padding:12px 12px 10px;border-radius:var(--wayon-r-card,18px);background:var(--card,#fff);color:var(--fg,#1d1d1f);border:1px solid var(--line-strong,rgba(0,0,0,.1));box-shadow:0 16px 40px rgba(0,0,0,.16),0 2px 8px rgba(0,0,0,.06);user-select:none}
    .fb-cal-head{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:8px;padding:0 2px}
    .fb-cal-title{font-size:13.5px;font-weight:650;letter-spacing:-.01em;color:var(--fg)}
    .fb-cal-nav{display:inline-flex;align-items:center;gap:2px}
    .fb-cal-nav button{width:28px;height:28px;min-height:28px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--fg-secondary,var(--muted));cursor:pointer;display:inline-flex;align-items:center;justify-content:center;font-size:15px;line-height:1}
    .fb-cal-nav button:hover{background:var(--code-bg);color:var(--fg)}
    .fb-cal-week{display:grid;grid-template-columns:repeat(7,1fr);margin-bottom:4px;text-align:center;font-size:11.5px;font-weight:600;color:var(--muted)}
    .fb-cal-week span{padding:3px 0}
    .fb-cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:2px}
    .fb-cal-day{position:relative;height:34px;min-height:34px;padding:2px 0 6px;border:0;border-radius:8px;background:transparent;color:var(--fg);font:500 13px/1 inherit;font-variant-numeric:tabular-nums;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}
    .fb-cal-day:hover{background:var(--code-bg)}
    .fb-cal-day.other{color:var(--muted);opacity:.5}
    .fb-cal-day.is-today{box-shadow:inset 0 0 0 1.2px var(--wayon-ink,#18181b);background:color-mix(in srgb,var(--wayon-ink,#18181b) 10%,transparent);font-weight:650}
    .fb-cal-day.is-selected{background:var(--wayon-ink,#18181b)!important;color:var(--wayon-ink-fg,#fff)!important;font-weight:650;opacity:1}
    .fb-cal-dot{position:absolute;bottom:3px;left:50%;transform:translateX(-50%);width:5.5px;height:5.5px;border-radius:50%;background:#ff3b30}
    .fb-cal-day.is-selected .fb-cal-dot{background:#ff6961;box-shadow:0 0 0 1.2px var(--wayon-ink-fg,#fff)}
    .fb-cal-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;padding-top:8px;border-top:1px solid var(--line)}
    .fb-cal-foot-btn{border:0;background:transparent;padding:4px 6px;border-radius:6px;font:550 12px/1.2 inherit;cursor:pointer;color:var(--wayon-ink,#18181b)}
    .fb-cal-foot-btn:hover{background:var(--code-bg)}
    .fb-cal-foot-btn.warn{color:#d93025;display:inline-flex;align-items:center;gap:5px}
    .fb-cal-foot-note{font-size:11.5px;color:var(--muted);padding:2px 4px}
    .fb-cal-foot-note.ok{color:var(--done,#1e8e3e)}
    .fb-pill.month-audit{cursor:pointer;border:1px solid color-mix(in srgb,#ff3b30 28%,transparent);background:color-mix(in srgb,#ff3b30 10%,var(--card,#fff));color:#c5221f;display:inline-flex;align-items:center;gap:5px}
    .fb-pill.month-audit:hover{background:color-mix(in srgb,#ff3b30 15%,var(--card,#fff))}
    .fb-pill-dot{width:6px;height:6px;border-radius:50%;background:#ff3b30;flex:none}
    .fb-audit-card{padding:14px 16px!important;margin-bottom:12px;border:1px solid color-mix(in srgb,#ff3b30 26%,var(--line))!important;background:color-mix(in srgb,#ff3b30 4%,var(--card))!important}
    .fb-audit-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
    .fb-audit-title{display:flex;align-items:center;gap:7px;font-size:14.5px;font-weight:650;color:#b3261e}
    .fb-audit-list{display:flex;flex-direction:column;gap:6px}
    .fb-audit-item{border-radius:var(--wayon-r-inner,12px);border:1px solid var(--line);background:var(--card);padding:8px 11px}
    .fb-audit-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .fb-audit-date{border:0;border-radius:6px;padding:3px 7px;background:var(--code-bg);color:var(--fg);font:600 12px/1.3 inherit;font-variant-numeric:tabular-nums;cursor:pointer;white-space:nowrap}
    .fb-audit-date:hover{color:var(--wayon-ink,#18181b)}
    .fb-audit-time{font-size:12.5px;color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap}
    .fb-audit-who{font-size:13.5px;font-weight:600;color:var(--fg)}
    .fb-audit-teacher{font-size:12.5px;color:var(--muted)}
    .fb-audit-acts{margin-left:auto;display:inline-flex;align-items:center;gap:6px}
    .fb-audit-paste{margin-top:8px;padding-top:8px;border-top:1px dashed var(--line)}
    .fb-audit-foot{margin-top:10px;padding-top:8px;border-top:1px dashed var(--line);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12px;color:var(--muted)}
    .fb-collect.exempt{opacity:.76}
    /* Vocab Center (随课背诵) — Plan A Master-Detail Split Workspace */
    .fb-seg-sm{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:var(--wayon-r-pill,999px);background:var(--apple-seg-track,var(--code-bg));border:1px solid var(--line);flex:none}
    .fb-seg-sm button{min-height:28px;height:28px;padding:0 10px;border:0;border-radius:999px;background:transparent;color:var(--muted);font:inherit;font-size:12px;font-weight:550;cursor:pointer;white-space:nowrap;flex:none;display:inline-flex;align-items:center;gap:4px;transition:background-color .15s ease,color .15s ease,box-shadow .15s ease}
    .fb-seg-sm button:hover:not(.on){color:var(--fg)}
    .fb-seg-sm button.on{background:var(--card);color:var(--fg);box-shadow:0 1px 2px rgba(0,0,0,.1)}
    .fb-seg-sm .fb-seg-cnt{font-size:11px;font-weight:600;opacity:.68;font-variant-numeric:tabular-nums}
    .fb-seg-sm button.on .fb-seg-cnt{opacity:.88}
    .fb-vocab-stats{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:0 0 12px;padding:8px 14px;border-radius:var(--wayon-r-card,18px);border:1px solid var(--line);background:var(--card);font-size:13px;color:var(--fg-secondary);font-variant-numeric:tabular-nums}
    .fb-vocab-stat{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}.fb-vocab-stat b{color:var(--fg);font-weight:650}.fb-vocab-stat.bad b{color:var(--bad-dark,#b42318)}.fb-vocab-stat.warn b{color:var(--warning-fg,#805300)}
    .fb-vocab-card{display:flex;flex-direction:column;gap:6px}
    .fb-vocab-card-pills{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:2px}
    /* Quick student switcher popover inside detail topbar */
    .fb-student-switcher{position:relative;display:inline-flex;align-items:center;flex:none;min-width:0}
    .fb-student-switcher-btn{appearance:none;border:0;background:transparent;color:var(--fg,#1d1d1f);display:inline-flex;align-items:center;gap:4px;padding:4px 8px 4px 10px;border-radius:999px;font:650 15px/1.25 var(--sans);letter-spacing:-.01em;cursor:pointer;max-width:210px;transition:background-color .15s ease}
    .fb-student-switcher-btn:hover,.fb-student-switcher-btn[aria-expanded="true"]{background:color-mix(in srgb,var(--fg,#18181b) 7%,transparent)}
    .fb-student-switcher-btn span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .fb-student-switcher-btn svg{width:14px;height:14px;opacity:.6;flex:none;transition:transform .16s ease}
    .fb-student-switcher-btn[aria-expanded="true"] svg{transform:rotate(180deg);opacity:.9}
    .fb-student-menu{position:absolute;top:calc(100% + 8px);left:0;z-index:1200;width:270px;max-height:360px;display:flex;flex-direction:column;border-radius:16px;border:1px solid var(--line-strong,rgba(24,24,27,.14));background:linear-gradient(180deg,var(--apple-glass-bar-top,rgba(255,255,255,.94)) 0%,var(--apple-glass-bar-bot,rgba(255,255,255,.88)) 100%);backdrop-filter:blur(24px) saturate(190%);-webkit-backdrop-filter:blur(24px) saturate(190%);box-shadow:0 16px 40px rgba(15,23,42,.18),0 2px 8px rgba(15,23,42,.08);overflow:hidden}
    .fb-student-menu[hidden]{display:none!important}
    .fb-student-menu-search{padding:8px;border-bottom:1px solid var(--line)}
    .fb-student-menu-search input{width:100%;height:32px;min-height:32px;padding:0 10px;box-sizing:border-box;border:1px solid var(--line-strong,rgba(24,24,27,.14));border-radius:10px;background:var(--card);color:var(--fg);font:13px var(--sans)}
    .fb-student-menu-list{overflow-y:auto;padding:5px;display:flex;flex-direction:column;gap:2px;max-height:300px}
    .fb-student-menu-opt{appearance:none;border:0;background:transparent;color:var(--fg);display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:10px;cursor:pointer;font:inherit;text-align:left;transition:background-color .12s ease}
    .fb-student-menu-opt:hover{background:color-mix(in srgb,var(--fg,#18181b) 6%,transparent)}
    .fb-student-menu-opt.on{background:color-mix(in srgb,var(--wayon-ink,#18181b) 10%,transparent);font-weight:650}
    .fb-student-menu-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}
    .fb-student-menu-meta{font-size:11px;color:var(--muted);white-space:nowrap;font-variant-numeric:tabular-nums;display:inline-flex;align-items:center;gap:5px}
    .fb-student-menu-empty{padding:16px 10px;text-align:center;font-size:12.5px;color:var(--muted)}
    /* Sources pill track embedded inside detail topbar */
    .fb-seg-sm.fb-vocab-sources{gap:2px;flex:0 1 auto;min-width:0;max-width:100%;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;-webkit-overflow-scrolling:touch;margin:0}
    .fb-seg-sm.fb-vocab-sources::-webkit-scrollbar{display:none}
    .fb-sel-acts[hidden]{display:none!important}
    .fb-sel-acts .fb-sel-count{white-space:nowrap;flex:none}
    body.wayon-workbench #library-panel .fb-head.fb-topbar:has(.fb-student-switcher) .fb-topbar-right,
    .fb-head.fb-topbar:has(.fb-student-switcher) .fb-topbar-right{flex:0 0 auto;min-width:0}
    body.wayon-workbench #library-panel .fb-head.fb-topbar:has(.fb-student-switcher) .fb-search.fb-top-search:not(button),
    .fb-head.fb-topbar:has(.fb-student-switcher) .fb-top-search{flex:0 1 180px;min-width:136px!important;width:180px}
    /* Single-row compact flat primary toolbar */
    .fb-recite-toolbar{display:flex;align-items:center;justify-content:space-between;gap:8px 12px;flex-wrap:nowrap;margin:0 0 12px;padding:0 2px 8px;border:0;border-bottom:1px solid var(--line);border-radius:0;background:transparent;box-shadow:none;min-width:0}
    .fb-recite-toolbar-left{display:flex;align-items:center;gap:6px;flex:1 1 auto;min-width:0;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}
    .fb-recite-toolbar-left::-webkit-scrollbar{display:none}
    .fb-recite-toolbar-right{display:flex;align-items:center;gap:8px;flex:none;margin-left:auto;min-width:0;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}
    .fb-recite-toolbar-right::-webkit-scrollbar{display:none}
    .fb-vocab-subjects,.fb-vocab-filters{display:flex;align-items:center;gap:4px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;margin:0;padding-bottom:0;min-width:0}
    .fb-vocab-subjects::-webkit-scrollbar,.fb-vocab-filters::-webkit-scrollbar{display:none}
    .fb-vocab-subjects[hidden],.fb-vocab-filters[hidden],.fb-stage-scope-toggle[hidden]{display:none!important}
    .fb-vocab-subjects button,.fb-vocab-filters button{flex:none;white-space:nowrap}
    .fb-vocab-subjects .fb-btn{min-height:28px;height:28px;padding:0 11px;font-size:12.5px;display:inline-flex;align-items:center;border-radius:999px;font-weight:550;border:1px solid transparent;background:transparent;color:var(--muted);transition:background-color .16s cubic-bezier(.23,1,.32,1),color .16s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
    .fb-vocab-subjects .fb-btn:active{transform:scale(.97)}
    .fb-vocab-subjects .fb-btn.on{background:var(--wayon-ink,#18181b);border-color:var(--wayon-ink,#18181b);color:var(--wayon-ink-fg,#fff);font-weight:600}
    .fb-subj-sep{flex:none;width:1px;height:14px;margin:0 4px;background:var(--line-strong,rgba(24,24,27,.14))}
    .fb-vocab-filters{gap:14px}
    .fb-vocab-filters .fb-btn{position:relative;min-height:30px;height:30px;padding:0 2px;font-size:12.5px;display:inline-flex;align-items:center;gap:4px;border:0!important;border-radius:0!important;background:transparent!important;color:var(--muted);font-weight:550;box-shadow:none!important;font-variant-numeric:tabular-nums;transition:color .16s cubic-bezier(.23,1,.32,1)}
    .fb-vocab-filters .fb-btn.on{background:transparent!important;border-color:transparent!important;color:var(--fg)!important;font-weight:650;box-shadow:none!important}
    .fb-vocab-filters .fb-btn.on::after{content:'';position:absolute;left:0;right:0;bottom:0;height:2px;border-radius:2px;background:var(--wayon-ink,#18181b)}
    /* Master-Detail Split Workspace */
    .fb-recite-split{display:grid;grid-template-columns:268px minmax(0,1fr);gap:14px;align-items:start;min-width:0}
    .fb-recite-split.is-flat{grid-template-columns:minmax(0,1fr)}
    .fb-recite-split.is-flat .fb-recite-rail{display:none!important}
    .fb-recite-rail{display:flex;flex-direction:column;gap:4px;padding:6px;border-radius:16px;border:1px solid var(--line);background:color-mix(in srgb,var(--card) 70%,var(--bg,#f5f5f7));max-height:calc(100dvh - 178px);overflow-y:auto;position:sticky;top:12px;box-sizing:border-box;min-width:0;scrollbar-width:thin}
    .fb-rail-item{position:relative;display:flex;flex-direction:column;gap:6px;padding:9px 10px;border-radius:11px;border:1px solid transparent;background:transparent;cursor:pointer;text-align:left;min-width:0;transition:background-color .14s cubic-bezier(.23,1,.32,1),border-color .14s cubic-bezier(.23,1,.32,1);outline:none}
    .fb-rail-item:focus-visible{box-shadow:0 0 0 2px var(--wayon-ink,#18181b)}
    .fb-rail-item.is-active{background:var(--card);border-color:var(--line-strong,rgba(24,24,27,.14));box-shadow:0 1px 4px rgba(15,23,42,.06)}
    .fb-rail-item.fb-rail-all-mounts{flex-direction:row;align-items:center;justify-content:space-between;padding:9px 11px;margin-bottom:2px;border:1px dashed var(--line-strong,rgba(24,24,27,.16));background:transparent}
    .fb-rail-item.fb-rail-all-mounts.is-active{border-style:solid;border-color:var(--line-strong,rgba(24,24,27,.22));background:var(--card)}
    .fb-rail-all-label{font-size:12.5px;font-weight:650;color:var(--fg)}
    .fb-rail-row1{display:flex;align-items:center;gap:6px;min-width:0}
    .fb-rail-row1 input[type=checkbox]{width:14.5px;height:14.5px;margin:0;accent-color:var(--wayon-ink,#18181b);cursor:pointer;flex:none}
    .fb-rail-row1 .vx-no{min-width:26px;height:20px;padding:0 5px;font-size:11px;font-weight:650;border-radius:6px;flex:none;display:inline-flex;align-items:center;justify-content:center}
    .fb-rail-row1 .fb-chip{font-size:10.5px;padding:1px 6px;line-height:1.35;flex:none}
    .fb-rail-row1 .vx-when{margin-left:auto;font-size:11.5px;color:var(--muted);white-space:nowrap;font-variant-numeric:tabular-nums}
    .fb-rail-row1 .vx-when small{font-size:10.5px;margin-left:3px;opacity:.82}
    .fb-rail-row2{display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0;min-height:22px}
    .fb-rail-counts{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;color:var(--muted);font-variant-numeric:tabular-nums;min-width:0;white-space:nowrap}
    .fb-rail-tags{display:inline-flex;align-items:center;gap:4px;margin-left:auto;flex:none}
    .fb-rail-counts .fb-pill,.fb-rail-tags .fb-pill{font-size:10.5px;padding:1px 6px;line-height:1.4}
    .fb-rail-tags .vx-pick-wrong-btn{height:22px;padding:0 7px;font-size:10.5px;border-radius:6px}
    .fb-rail-tags .fb-vlesson-copy.fb-icon-btn,.fb-rail-tags .fb-vlesson-dispatch.fb-icon-btn{width:24px;min-width:24px;height:24px;min-height:24px;border-radius:7px;background:transparent;box-shadow:none}
    .fb-rail-tags .fb-vlesson-copy.fb-icon-btn svg,.fb-rail-tags .fb-vlesson-dispatch.fb-icon-btn svg{width:13px;height:13px}
    @media (hover:hover) and (pointer:fine){
      .fb-vocab-subjects .fb-btn:not(.on):hover{background:color-mix(in srgb,var(--fg,#18181b) 6%,transparent);color:var(--fg)}
      .fb-vocab-filters .fb-btn:not(.on):hover{color:var(--fg)}
      .fb-rail-item:not(.is-active):hover{background:color-mix(in srgb,var(--card) 82%,transparent)}
      .fb-rail-item:not(.is-active) .fb-rail-tags :is(.fb-vlesson-copy,.fb-vlesson-dispatch){opacity:0;transition:opacity .14s ease}
      .fb-rail-item:hover .fb-rail-tags :is(.fb-vlesson-copy,.fb-vlesson-dispatch),.fb-rail-item:focus-within .fb-rail-tags :is(.fb-vlesson-copy,.fb-vlesson-dispatch),.fb-rail-item .fb-vlesson-copy[data-copied="1"]{opacity:1}
      .fb-rail-item.is-active .fb-rail-tags :is(.fb-vlesson-copy,.fb-vlesson-dispatch){opacity:.86}
      .fb-rail-tags :is(.fb-vlesson-copy,.fb-vlesson-dispatch):hover{background:color-mix(in srgb,var(--fg,#18181b) 7%,transparent);color:var(--fg)}
      .fb-stage-mount-link:hover{background:color-mix(in srgb,var(--fg,#18181b) 9%,transparent);color:var(--fg)}
    }
    /* Right stage canvas */
    .fb-recite-stage{display:flex;flex-direction:column;border-radius:16px;border:1px solid var(--line);background:var(--card);box-shadow:none;min-width:0;overflow:hidden;container-type:inline-size}
    .fb-stage-head{display:flex;flex-direction:column;gap:8px;padding:12px 16px 0;border-bottom:1px solid var(--line);background:var(--card);min-width:0}
    .fb-stage-head:not(:has(.fb-stage-head-sub:not([hidden]))){padding-bottom:12px}
    .fb-stage-head-top{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;min-width:0}
    .fb-stage-title-group{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;flex:1 1 220px}
    .fb-stage-title{margin:0;font-size:15.5px;font-weight:680;color:var(--fg);letter-spacing:-.015em;line-height:1.3;overflow-wrap:anywhere}
    .fb-stage-meta{font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap}
    .fb-stage-mount-link{appearance:none;display:inline-flex;align-items:center;gap:3px;height:22px;padding:0 8px;border:1px solid var(--line);border-radius:999px;background:color-mix(in srgb,var(--code-bg) 70%,transparent);color:var(--fg-secondary,var(--muted));font:550 11px/1 var(--sans);cursor:pointer;white-space:nowrap;font-variant-numeric:tabular-nums;transition:background-color .14s cubic-bezier(.23,1,.32,1),color .14s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
    .fb-stage-mount-link:active{transform:scale(.97)}
    .fb-stage-acts{display:inline-flex;align-items:center;gap:6px;flex:none;flex-wrap:wrap}
    .fb-stage-acts .fb-btn{min-height:30px;height:30px;padding:0 11px;font-size:12px;font-weight:600;border-radius:999px;display:inline-flex;align-items:center;gap:5px;white-space:nowrap;transition:background-color .15s cubic-bezier(.23,1,.32,1),color .15s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
    .fb-stage-acts .fb-btn:active{transform:scale(.97)}
    .fb-stage-acts .fb-btn svg{width:14px;height:14px;flex:none}
    .fb-stage-acts .fb-btn.pri{background:var(--wayon-ink,#18181b);border-color:var(--wayon-ink,#18181b);color:var(--wayon-ink-fg,#fff)}
    .fb-stage-acts .fb-icon-btn{width:30px;min-width:30px;height:30px;min-height:30px;background:transparent;box-shadow:none;color:var(--muted)}
    .fb-stage-acts .fb-icon-btn svg{width:15px;height:15px}
    .fb-stage-head-sub{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;min-width:0;padding-top:2px}
    .fb-stage-head-sub[hidden]{display:none!important}
    .fb-stage-scope-toggle{margin-left:auto;margin-bottom:6px;flex:none}
    .fb-stage-body{display:flex;flex-direction:column;min-width:0;background:var(--card)}
    .fb-stage-body.has-dock{padding-bottom:76px}
    .fb-stage-body .fb-sat-card{margin:12px 14px 14px}
    .fb-stage-body .fb-vocab-list{border:0;border-radius:0;background:transparent}
    .fb-stage-empty{padding:38px 20px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:8px;color:var(--muted);font-size:13px}
    .fb-stage-empty-sub{font-size:12px;color:var(--muted);opacity:.78;line-height:1.45}
    .fb-stage-empty .fb-btn{min-height:32px;height:32px;padding:0 14px;font-size:12.5px;border-radius:999px;margin-top:4px}
    .fb-pill.lm-count-pill{background:var(--code-bg);color:var(--fg-secondary,var(--muted));border:1px solid var(--line);font-size:11px;padding:2px 7px;white-space:nowrap}
    .fb-vlesson-mounts{padding:12px 14px 14px}
    .fb-vlesson-mounts>.lm-section{margin-top:0;padding-top:0;border-top:0}
    .fb-vocab-mounts-flat{display:flex;flex-direction:column;gap:10px;padding:14px}
    .fb-vocab-mounts-flat-head{display:flex;align-items:center;gap:6px;padding:0 2px;font-size:12.5px;font-weight:650;color:var(--fg-secondary,var(--muted))}
    .fb-vocab-mounts-flat>.lm-section,.fb-vocab-mount-flat-item>.lm-section{margin-top:0;padding-top:0;border-top:0}
    /* Quiz panel 挂载 tab (compact 3-row cards) */
    .vq-mount-pane{display:flex;flex-direction:column;gap:8px;min-width:0}
    .vq-mount-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:2px 2px 0}
    .vq-mount-meta{font-size:12px;font-weight:580;color:var(--muted);font-variant-numeric:tabular-nums}
    .vq-mount-head-acts{display:inline-flex;align-items:center;gap:6px;margin-left:auto}
    .vq-mount-add-btn{min-height:28px;height:28px;padding:0 10px;border-radius:999px;font-size:12px;font-weight:600;display:inline-flex;align-items:center;gap:4px;white-space:nowrap;transition:background-color .15s cubic-bezier(.23,1,.32,1),color .15s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
    .vq-mount-add-btn.is-icon{width:28px;min-width:28px;height:28px;padding:0;justify-content:center;gap:0}
    .vq-mount-add-btn:active{transform:scale(.97)}
    .vq-mount-add-btn svg{width:13px;height:13px;flex:none}
    .vq-mount-list{display:flex;flex-direction:column;gap:8px}
    .vq-mount-card{padding:11px 12px;gap:7px;box-shadow:none}
    .vq-mount-card .lm-card-row{flex-direction:column;align-items:stretch;gap:7px}
    .vq-mount-card .lm-card-main{flex:none;gap:5px}
    .vq-mount-card-acts{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding-top:2px}
    .vq-mount-card-acts .fb-btn{min-height:28px;height:28px;padding:0 11px;font-size:12px;font-weight:600;border-radius:999px;display:inline-flex;align-items:center;gap:4px;white-space:nowrap;transition:background-color .15s cubic-bezier(.23,1,.32,1),color .15s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
    .vq-mount-card-acts .fb-btn:active{transform:scale(.97)}
    .vq-mount-card-acts .fb-btn svg{width:13px;height:13px;flex:none}
    .vq-mount-card-acts .fb-btn.pri{background:var(--wayon-ink,#18181b);border-color:var(--wayon-ink,#18181b);color:var(--wayon-ink-fg,#fff)}
    .vq-mount-empty{display:flex;flex-direction:column;align-items:center;gap:8px;padding:22px 14px;border:1px dashed var(--line-strong,rgba(24,24,27,.16));border-radius:12px;color:var(--muted);font-size:12.5px;text-align:center}
    @media(prefers-color-scheme:dark){
      :root:not([data-theme="light"]) .fb-pill.lm-count-pill{background:rgba(255,255,255,.08);color:rgba(255,255,255,.78);border-color:rgba(255,255,255,.12)}
      :root:not([data-theme="light"]) .fb-recite-rail{background:color-mix(in srgb,var(--card) 58%,var(--bg,#000))}
      :root:not([data-theme="light"]) .fb-student-menu{background:rgba(36,36,38,.94);border-color:rgba(255,255,255,.16)}
      :root:not([data-theme="light"]) .fb-stage-mount-link{background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.12);color:rgba(255,255,255,.78)}
    }
    :root[data-theme="dark"] .fb-pill.lm-count-pill{background:rgba(255,255,255,.08);color:rgba(255,255,255,.78);border-color:rgba(255,255,255,.12)}
    :root[data-theme="dark"] .fb-recite-rail{background:color-mix(in srgb,var(--card) 58%,var(--bg,#000))}
    :root[data-theme="dark"] .fb-student-menu{background:rgba(36,36,38,.94);border-color:rgba(255,255,255,.16)}
    :root[data-theme="dark"] .fb-stage-mount-link{background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.12);color:rgba(255,255,255,.78)}
    @media(prefers-reduced-motion:reduce){
      .fb-vocab-subjects .fb-btn,.fb-vocab-filters .fb-btn,.fb-rail-item,.fb-stage-mount-link,.fb-stage-acts .fb-btn,.vq-mount-add-btn,.vq-mount-card-acts .fb-btn{transition:none!important}
    }
    @media(max-width:899px){
      body.wayon-workbench #library-panel .fb-head.fb-topbar:has(.fb-student-switcher),
      .fb-head.fb-topbar:has(.fb-student-switcher){flex-wrap:wrap!important;row-gap:8px;padding:8px 10px;border-radius:18px}
      body.wayon-workbench #library-panel .fb-head.fb-topbar:has(.fb-student-switcher) .fb-topbar-right,
      .fb-head.fb-topbar:has(.fb-student-switcher) .fb-topbar-right{width:100%;margin-left:0}
      body.wayon-workbench #library-panel .fb-head.fb-topbar:has(.fb-student-switcher) .fb-search.fb-top-search:not(button),
      .fb-head.fb-topbar:has(.fb-student-switcher) .fb-top-search{flex:1 1 auto;min-width:0!important;width:auto!important;max-width:none!important}
      .fb-recite-toolbar{flex-wrap:wrap;padding:0 2px 8px;gap:8px}
      .fb-recite-toolbar-left{width:100%}
      .fb-recite-toolbar-right{width:100%;margin-left:0;justify-content:flex-end}
      .fb-recite-split{display:flex;flex-direction:column;align-items:stretch;gap:10px}
      .fb-recite-rail{position:static;max-height:none;width:100%;flex:none;flex-direction:row;overflow-x:auto;overflow-y:hidden;padding:6px;gap:7px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
      .fb-recite-rail::-webkit-scrollbar{display:none}
      .fb-recite-stage{width:100%;flex:none}
      .fb-rail-item{flex:0 0 198px;min-width:186px;padding:8px 10px;background:var(--card);border-color:var(--line)}
      .fb-rail-item.fb-rail-all-mounts{flex:0 0 auto;min-width:124px;margin-bottom:0;flex-direction:column;align-items:flex-start;justify-content:center;gap:4px}
      .fb-stage-head{padding:10px 12px 0}
      .fb-stage-head:not(:has(.fb-stage-head-sub:not([hidden]))){padding-bottom:10px}
      .fb-stage-scope-toggle{margin-left:0}
    }
    .fb-vocab-addbar{margin-bottom:10px;padding:12px 14px;border:1px dashed var(--line-strong);border-radius:var(--wayon-r-card,18px);background:var(--card);display:flex;flex-direction:column;gap:10px}
    .fb-vocab-addbar .fb-row{gap:8px}
    .fb-addbar-top{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
    .fb-mount-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .fb-mount-ta{width:100%;min-height:110px;padding:9px 12px;border:1px solid var(--line-strong);border-radius:12px;background:var(--code-bg);color:var(--fg);font:13px/1.55 var(--sans);resize:vertical;box-sizing:border-box}
    .fb-mount-ta:focus{outline:none;border-color:var(--wayon-ink,#18181b);background:var(--card)}
    .fb-vocab-list{border:1px solid var(--line);border-radius:var(--wayon-r-card,18px);background:var(--card);overflow:hidden;container-type:inline-size}
    .fb-vrow{display:grid;grid-template-columns:24px minmax(0,1fr) auto auto auto;align-items:center;gap:6px 10px;padding:10px 14px;border-top:1px solid var(--line);transition:background-color .14s ease}
    .fb-vrow:first-child{border-top:0}.fb-vrow:hover{background:color-mix(in srgb,var(--code-bg) 55%,transparent)}
    .fb-vrow.is-picked{background:color-mix(in srgb,var(--wayon-ink,#18181b) 6%,transparent)}
    .fb-vrow input[type=checkbox]{width:17px;height:17px;margin:0;accent-color:var(--wayon-ink,#18181b);cursor:pointer;touch-action:none}
    .vx-row input[type=checkbox]{touch-action:none}
    .fb-vrow-main{min-width:0;display:flex;flex-direction:column;gap:2px;cursor:pointer}
    .is-drag-selecting,.is-drag-selecting *{user-select:none!important;-webkit-user-select:none!important;cursor:ns-resize!important}
    .vx-drag-hud{position:fixed;top:0;left:0;z-index:2147483605;pointer-events:none;padding:6px 12px;border-radius:999px;background:var(--wayon-ink,#18181b);color:var(--wayon-ink-fg,#fff);font:620 13px/1.2 var(--sans);font-variant-numeric:tabular-nums;white-space:nowrap;box-shadow:0 10px 28px rgba(0,0,0,.22),0 2px 6px rgba(0,0,0,.12);will-change:transform}
    .vx-drag-hud[hidden]{display:none!important}
    .fb-sel-count{background:var(--wayon-ink,#18181b);color:var(--wayon-ink-fg,#fff);font-weight:620;font-variant-numeric:tabular-nums;white-space:nowrap}
    .fb-vocab-dock{position:fixed;left:50%;bottom:max(18px,env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:90;display:inline-flex;align-items:center;gap:10px;max-width:calc(100vw - 24px);padding:7px 10px 7px 16px;border-radius:999px;border:1px solid var(--wayon-panel-border,var(--line,rgba(24,24,27,.1)));background:linear-gradient(180deg,var(--apple-glass-bar-top,rgba(255,255,255,.88)) 0%,var(--apple-glass-bar-bot,rgba(255,255,255,.78)) 100%);backdrop-filter:blur(24px) saturate(190%);-webkit-backdrop-filter:blur(24px) saturate(190%);box-shadow:0 12px 34px rgba(15,23,42,.16),0 2px 8px rgba(15,23,42,.08);animation:fbPop .18s cubic-bezier(.32,.72,0,1)}
    @media(min-width:900px){body.wayon-workbench .fb-vocab-dock{left:calc(50% + 36px)}}
    .fb-vocab-dock[hidden]{display:none!important}
    .fb-vocab-dock-count{font-size:13.5px;font-weight:650;color:var(--fg,#18181b);font-variant-numeric:tabular-nums;white-space:nowrap}
    .fb-vocab-dock-sep{width:1px;height:18px;background:var(--line-strong,rgba(24,24,27,.14));flex:none}
    .fb-vocab-dock-acts{display:inline-flex;align-items:center;gap:6px;flex:none}
    .fb-vocab-list.has-dock,.fb-vocab-groups.has-dock{margin-bottom:76px}
    .fb-vocab-view-seg{margin-right:2px}
    .fb-vlesson>summary{padding:10px 12px;gap:10px}
    .fb-vlesson>summary input[type=checkbox]{width:17px;height:17px;margin:0;accent-color:var(--wayon-ink,#18181b);cursor:pointer;flex:none}
    .fb-vlesson>summary .vx-sub{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:46vw}
    .fb-vlesson-tags{margin-left:auto;display:inline-flex;align-items:center;gap:6px;flex:none}
    .fb-vlesson-dispatch.fb-icon-btn,.fb-vlesson-copy.fb-icon-btn{width:32px;min-width:32px;height:32px;min-height:32px}
    .fb-vlesson-dispatch.fb-icon-btn svg,.fb-vlesson-copy.fb-icon-btn svg{width:16px;height:16px}
    .fb-vlesson-body{border-top:1px solid var(--line);container-type:inline-size}
    .fb-vtable-head{display:grid;grid-template-columns:24px 30px minmax(115px,1.1fr) 68px minmax(160px,2.3fr) 74px 98px;align-items:center;gap:0 10px;padding:7px 14px;background:var(--code-bg);border-bottom:1px solid var(--line);font-size:11.5px;font-weight:650;color:var(--muted);letter-spacing:.01em}
    .fb-vtable-head .th-no{text-align:center}
    .fb-vtable-head .th-prof{text-align:right}
    .fb-vtable-head .th-acts{text-align:right}
    .fb-vrow.fb-vrow-table{grid-template-columns:24px 30px minmax(115px,1.1fr) 68px minmax(160px,2.3fr) 74px 98px;gap:6px 10px;padding:9px 14px}
    .fb-vrow.fb-vrow-table:nth-child(even):not(.is-picked):not(:hover){background:color-mix(in srgb,var(--code-bg) 28%,transparent)}
    .fb-vrow-no{font-size:12px;font-weight:550;color:var(--muted);text-align:center;font-variant-numeric:tabular-nums;user-select:none}
    .fb-vrow-pos-cell{display:flex;align-items:center;min-width:0}
    .fb-vrow-pos-empty{font-size:12px;color:var(--muted);opacity:.45}
    .fb-vrow-mean-cell{min-width:0;display:flex;flex-direction:column;gap:2px}
    .fb-vrow.fb-vrow-table.is-sentence{align-items:center}
    .fb-vrow.fb-vrow-table.is-sentence>.fb-vrow-prof{justify-content:flex-end}
    .fb-vrow.fb-vrow-table.is-sentence>.fb-vrow-acts{justify-content:flex-end}
    .fb-vrow-sentence-cell{grid-column:3 / 6;min-width:0;display:flex;flex-direction:column;gap:4px;padding:1px 0 1px 10px;border-left:2px solid var(--line-strong,rgba(24,24,27,.14))}
    .fb-vrow-sentence-main{display:flex;align-items:baseline;gap:7px;flex-wrap:wrap;min-width:0}
    .fb-vrow-sentence-tag{flex:none;display:inline-flex;align-items:center;height:18px;padding:0 6px;border-radius:5px;background:var(--code-bg);color:var(--muted);font-size:10.5px;font-weight:600;line-height:1;letter-spacing:.01em}
    .fb-vrow-sentence-text{font-size:13.5px;font-weight:560;line-height:1.55;color:var(--fg);overflow-wrap:anywhere;min-width:0;flex:1 1 200px}
    .fb-vrow-sentence-sub{display:flex;flex-direction:column;gap:2px}
    .fb-vrow.fb-vrow-table .fb-vrow-prof{justify-content:flex-end}
    .fb-vrow.fb-vrow-table .fb-vrow-acts{justify-content:flex-end}
    .vx-dispatch-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px}
    .vx-dispatch-bar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:10px 0 8px}
    .vx-dispatch-bar .fb-search{flex:1 1 170px;min-width:140px;height:32px;min-height:32px;padding:0 11px;font-size:13px}
    .vx-dispatch-list{display:flex;flex-direction:column;gap:4px;max-height:min(46vh,360px);overflow:auto;padding:2px 1px}
    .vx-dispatch-sec{font-size:11.5px;font-weight:650;color:var(--muted);padding:6px 4px 2px;letter-spacing:.01em}
    .vx-dispatch-row{display:flex;align-items:center;gap:10px;padding:8px 11px;border:1px solid var(--line);border-radius:var(--wayon-r-inner,12px);background:var(--card);cursor:pointer;transition:border-color .14s,background-color .14s}
    .vx-dispatch-row:hover{border-color:color-mix(in srgb,var(--wayon-ink,#18181b) 32%,var(--line))}
    .vx-dispatch-row.is-picked{border-color:var(--wayon-ink,#18181b);background:color-mix(in srgb,var(--wayon-ink,#18181b) 5%,var(--card))}
    .vx-dispatch-row input[type=checkbox]{width:17px;height:17px;margin:0;accent-color:var(--wayon-ink,#18181b);cursor:pointer;flex:none}
    .vx-dispatch-name{font-size:14px;font-weight:600;color:var(--fg);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .vx-dispatch-badges{margin-left:auto;display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap;justify-content:flex-end}
    .vx-dispatch-badges .fb-pill{font-size:11px;padding:2px 7px}
    .fb-pill.cur{background:color-mix(in srgb,var(--wayon-ink,#18181b) 10%,var(--code-bg));color:var(--fg)}
    .vx-dispatch-date{height:32px;min-height:32px;padding:0 10px;font-size:12.5px;width:136px;flex:none}
    .vx-dispatch-sync-wrap{display:flex;align-items:center;gap:8px;padding:8px 11px;margin:2px 0 8px;border:1px solid var(--line);border-radius:var(--wayon-r-inner,12px);background:color-mix(in srgb,var(--code-bg) 52%,var(--card));font-size:12.5px;color:var(--fg);cursor:pointer;user-select:none}
    .vx-dispatch-sync-wrap input[type=checkbox]{width:16px;height:16px;margin:0;accent-color:var(--wayon-ink,#18181b);cursor:pointer;flex:none}
    .vx-dispatch-sync-hint{color:var(--muted);font-size:11.5px;margin-left:auto}
    .vx-dispatch-add-custom{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;padding:9px 12px;margin-top:4px;border:1px dashed var(--line-strong);border-radius:var(--wayon-r-inner,12px);background:transparent;color:var(--fg);font:inherit;font-size:13px;font-weight:550;cursor:pointer;transition:border-color .15s,background-color .15s}
    .vx-dispatch-add-custom:hover{border-color:var(--wayon-ink,#18181b);background:color-mix(in srgb,var(--wayon-ink,#18181b) 4%,transparent)}
    .fb-stage-sample{display:inline-flex;align-items:center;gap:5px}
    .fb-stage-sample svg{width:14px;height:14px;flex:none}
    .vx-sample-row,.vx-sample-lessons{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:9px}
    .vx-sample-label{font-size:12px;font-weight:600;color:var(--muted);min-width:54px;flex:none}
    .vx-sample-num{width:68px;height:28px;min-height:28px;padding:0 8px;font-size:12.5px;text-align:center;flex:none}
    .vx-sample-pool-pill{margin-left:auto;font-size:11.5px}
    .vx-sample-preview-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:10px 0 6px;padding-top:8px;border-top:1px solid var(--line)}
    .vx-sample-preview-title{font-size:12.5px;font-weight:650;color:var(--fg)}
    .vx-sample-reroll{display:inline-flex;align-items:center;gap:5px;height:28px;min-height:28px;padding:0 10px;font-size:12px}
    .vx-sample-reroll svg{width:13px;height:13px;flex:none}
    .vx-sample-list{display:flex;flex-direction:column;gap:4px;max-height:min(38vh,290px);overflow:auto;padding:2px 1px}
    .vx-sample-item{display:flex;align-items:center;gap:8px;padding:6px 9px;border:1px solid var(--line);border-radius:var(--wayon-r-inner,10px);background:var(--card);font-size:13px;min-width:0}
    .vx-sample-idx{font-size:11.5px;color:var(--muted);min-width:20px;text-align:right;font-variant-numeric:tabular-nums;flex:none}
    .vx-sample-word{font-weight:650;color:var(--fg);flex:none;max-width:34%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .vx-sample-pos{font-size:11.5px;color:var(--muted);flex:none}
    .vx-sample-meaning{color:var(--muted);font-size:12.5px;flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .vx-sample-src{font-size:10.5px;padding:1px 6px;flex:none}
    .vx-sample-swap{width:24px;min-width:24px;height:24px;min-height:24px;border-radius:7px;background:transparent;box-shadow:none;color:var(--muted);flex:none}
    .vx-sample-swap svg{width:13px;height:13px}
    .vx-sample-swap:hover{background:color-mix(in srgb,var(--fg,#18181b) 7%,transparent);color:var(--fg)}
    .fb-sat-card{margin:10px 12px 12px;border:1px solid var(--line-strong,#e5e7eb);border-radius:12px;background:var(--card,#fff);overflow:hidden}
    .vx-sat-expand-box{width:min(920px,94vw)!important;max-width:94vw!important}
    .vx-sat-expand-box .fb-sat-card{margin:0}
    .fb-sat-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;background:var(--code-bg,#f7f7f8);border-bottom:1px solid var(--line-strong,#e5e7eb)}
    .fb-sat-bar-left{display:inline-flex;align-items:center;gap:8px;min-width:0}
    .fb-sat-bar-title{font-size:13px;font-weight:600;color:var(--fg,#18181b);white-space:nowrap}
    .fb-sat-save-state{font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .fb-sat-save-state.saved{color:var(--done-dark,#1f7a3a);font-weight:550}
    .fb-sat-bar-acts{display:inline-flex;align-items:center;gap:4px;flex:none}
    body.wayon-workbench .fb-sat-bar-acts .fb-icon-btn.wayon-icon-btn,
    .fb-sat-bar-acts .fb-icon-btn{width:30px;min-width:30px;height:30px;min-height:30px;border-radius:8px;background:transparent;box-shadow:none;color:var(--muted)}
    body.wayon-workbench .fb-sat-bar-acts .fb-icon-btn.wayon-icon-btn svg,
    .fb-sat-bar-acts .fb-icon-btn svg{width:15px;height:15px}
    body.wayon-workbench .fb-sat-bar-acts .fb-icon-btn.wayon-icon-btn:hover:not(:disabled),
    .fb-sat-bar-acts .fb-icon-btn:hover{background:color-mix(in srgb,var(--fg,#18181b) 7%,transparent);color:var(--fg);box-shadow:none}
    body.wayon-workbench .fb-sat-bar-acts .fb-icon-btn.wayon-icon-btn[data-copied="1"],
    .fb-sat-bar-acts .fb-icon-btn[data-copied="1"]{color:var(--done-dark,#1f7a3a)}
    .fb-sat-table-wrap{overflow-x:auto}
    .fb-sat-table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:14px;line-height:1.5;background:var(--card,#fff);min-width:540px}
    .fb-sat-table th,.fb-sat-table td{border-bottom:1px solid var(--line-strong,#e5e7eb);border-right:1px solid var(--line-strong,#e5e7eb);padding:0;vertical-align:middle;text-align:left}
    .fb-sat-table tr:last-child td{border-bottom:0}
    .fb-sat-table th:last-child,.fb-sat-table td:last-child{border-right:0}
    .fb-sat-table thead th{padding:11px 14px;font-size:14px;font-weight:650;color:var(--fg,#111827);background:var(--card,#fff)}
    .fb-sat-table th.col-pick,.fb-sat-table td.col-pick{width:38px;padding:0;text-align:center}
    .fb-sat-table td.col-pick{cursor:pointer}
    .fb-sat-table th.col-word,.fb-sat-table td.col-word{width:25%}
    .fb-sat-table th.col-pos,.fb-sat-table td.col-pos{width:26%}
    .fb-sat-table th.col-mean,.fb-sat-table td.col-mean{border-right:0}
    .fb-sat-table th.col-ops,.fb-sat-table td.col-ops{width:68px;padding:0 6px;text-align:right}
    .fb-sat-table input[type=checkbox]{width:16px;height:16px;margin:0;accent-color:var(--wayon-ink,#18181b);cursor:pointer;vertical-align:middle;touch-action:none}
    .fb-sat-inp,.fb-sat-ta{width:100%;box-sizing:border-box;border:0;border-radius:0;background:transparent;color:var(--fg,#111827);font:inherit;line-height:1.5;padding:11px 14px;margin:0;outline:none;display:block;transition:background-color .12s ease}
    .fb-sat-ta{resize:none;overflow:hidden;min-height:44px;white-space:pre-wrap;overflow-wrap:anywhere}
    .fb-sat-inp:hover,.fb-sat-ta:hover{background:color-mix(in srgb,var(--code-bg) 42%,transparent)}
    .fb-sat-inp:focus,.fb-sat-ta:focus{background:color-mix(in srgb,var(--wayon-ink,#18181b) 3%,var(--card,#fff));box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--wayon-ink,#18181b) 34%,transparent)}
    .fb-sat-row.is-picked td{background:color-mix(in srgb,var(--wayon-ink,#18181b) 5%,transparent)}
    .fb-sat-row.is-draft td{background:color-mix(in srgb,var(--code-bg) 35%,var(--card))}
    .fb-sat-ops{display:inline-flex;align-items:center;justify-content:center;gap:2px;opacity:0;transition:opacity .15s ease}
    .fb-sat-row:hover .fb-sat-ops,.fb-sat-row:focus-within .fb-sat-ops,.fb-sat-row.is-draft .fb-sat-ops{opacity:1}
    body.wayon-workbench .fb-sat-ops .fb-icon-btn.wayon-icon-btn,
    .fb-sat-ops .fb-icon-btn{width:28px;min-width:28px;height:28px;min-height:28px;border-radius:7px;background:transparent;box-shadow:none}
    body.wayon-workbench .fb-sat-ops .fb-icon-btn.wayon-icon-btn svg,
    .fb-sat-ops .fb-icon-btn svg{width:14px;height:14px}
    body.wayon-workbench .fb-sat-ops .fb-icon-btn.wayon-icon-btn:hover:not(:disabled),
    .fb-sat-ops .fb-icon-btn:hover{background:color-mix(in srgb,var(--fg,#18181b) 7%,transparent);box-shadow:none}
    .fb-sat-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 12px;border-top:1px solid var(--line-strong,#e5e7eb);background:color-mix(in srgb,var(--code-bg,#f7f7f8) 55%,var(--card,#fff))}
    .fb-sat-add-btn{min-height:28px;height:28px;padding:0 11px;font-size:12.5px}
    body:has(.fb-vocab-dock:not([hidden])) .vx-toast{bottom:82px}
    .fb-vrow-head{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap;min-width:0}
    .fb-vrow-head b{font-size:15px;font-weight:650;color:var(--fg);overflow-wrap:anywhere}
    .fb-vrow-pos{font-size:11px;font-weight:600;padding:1px 6px;border-radius:999px;background:var(--code-bg);color:var(--muted)}
    .fb-vrow-mean{font-size:13px;color:var(--fg-secondary);overflow-wrap:anywhere}
    .fb-vrow-notes{font-size:12px;color:var(--muted);white-space:pre-wrap;overflow-wrap:anywhere}
    .fb-vrow-prof{display:inline-flex;align-items:center;gap:8px;flex:none;font-variant-numeric:tabular-nums}
    .fb-box-dots{display:inline-flex;align-items:center;gap:3px}
    .fb-box-dot{width:6px;height:6px;border-radius:50%;background:var(--line-strong,rgba(0,0,0,.15))}
    .fb-box-dot.on{background:var(--wayon-ink,#18181b)}
    .fb-box-dot.master{background:var(--done,#1e8e3e)}
    .fb-vrow-cnt{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;white-space:nowrap}
    .fb-vrow-cnt .ok{color:var(--done-dark,#1f7a3a)}.fb-vrow-cnt .bad{color:var(--bad-dark,#b42318)}
    .fb-vrow-src{border:0;background:var(--code-bg);color:var(--fg-secondary);border-radius:999px;padding:3px 9px;font:inherit;font-size:11.5px;font-weight:550;cursor:pointer;white-space:nowrap;max-width:160px;overflow:hidden;text-overflow:ellipsis;transition:background-color .15s,color .15s}
    .fb-vrow-src:hover{background:var(--wayon-ink,#18181b);color:var(--wayon-ink-fg,#fff)}
    .fb-vrow-acts{display:inline-flex;align-items:center;gap:4px;opacity:0;transition:opacity .15s ease}
    .fb-vrow:hover .fb-vrow-acts,.fb-vrow:focus-within .fb-vrow-acts{opacity:1}
    .fb-vrow-acts .fb-icon-btn{width:30px;min-width:30px;height:30px;min-height:30px}.fb-vrow-acts .fb-icon-btn svg{width:14px;height:14px}
    .fb-vrow-edit{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding-top:4px}
    .fb-vrow-edit input,.fb-vrow-edit select{min-height:32px;height:32px;padding:4px 10px;font-size:13px}
    .fb-vrow-edit .ve-w{flex:1 1 130px;min-width:110px}.fb-vrow-edit .ve-p{flex:0 0 76px}.fb-vrow-edit .ve-m{flex:2 1 180px;min-width:140px}.fb-vrow-edit .ve-n{flex:1 1 100%}
    .fb-load-more-wrap{display:flex;justify-content:center;padding:12px}
    .fb-org-tabs{margin-bottom:12px}
    .fb-org-form{display:flex;flex-direction:column;gap:10px}
    .fb-org-field{display:flex;flex-direction:column;gap:4px}.fb-org-field label{font-size:12px;font-weight:600;color:var(--muted)}
    .fb-org-field select,.fb-org-field input{width:100%;box-sizing:border-box}
    .fb-org-suggest{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:4px}
    /* Master-Detail Vocab Picker Modal (.vx-picker-ov / .vx-picker-box) */
    .vx-overlay.vx-picker-ov{padding:18px}
    .vx-box.vx-picker-box{width:min(940px,calc(100vw - 36px));height:min(740px,88dvh);max-height:88dvh;border:1px solid var(--line);box-shadow:0 24px 64px rgba(15,23,42,.22),0 4px 16px rgba(15,23,42,.08)}
    .vx-picker-box>.vx-head{padding:12px 16px 12px 20px;gap:10px;flex-wrap:nowrap}
    .vx-picker-box>.vx-head h3{font-size:16px;font-weight:660;letter-spacing:-.015em;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .vx-picker-head-right{display:inline-flex;align-items:center;gap:8px;margin-left:auto;flex:none;min-width:0}
    .vx-picker-head-right:empty{display:none}
    .vx-picker-box>.vx-head .vx-close.fb-icon-btn{margin-left:0;flex:none}
    .vx-picker-box>.vx-body{padding:0;overflow:hidden;display:flex;flex-direction:column;min-height:0;background:var(--card)}
    .vx-picker-box>.vx-foot{padding:11px 18px;gap:10px;background:var(--card);border-top:1px solid var(--line);flex-wrap:nowrap}
    .vx-picker-chrome{display:flex;flex-direction:column;gap:8px;padding:10px 16px;border-bottom:1px solid var(--line);background:var(--card);flex:none;min-width:0}
    .vx-picker-box .vx-banks{margin:0;padding:0 0 8px;border:0;border-bottom:1px solid var(--line);border-radius:0;background:transparent;gap:6px 8px}
    .vx-picker-box .vx-banks[hidden]{display:none!important}
    .vx-picker-box .vx-bank-pill{min-height:26px;height:26px;padding:0 10px;font-size:12px;transition:background-color .15s cubic-bezier(.23,1,.32,1),border-color .15s cubic-bezier(.23,1,.32,1),color .15s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
    .vx-picker-box .vx-bank-pill:active{transform:scale(.97)}
    .vx-picker-bar{display:flex;align-items:center;gap:10px;flex-wrap:nowrap;margin:0;min-width:0}
    .vx-picker-bar .fb-tabs{margin:0!important;flex:none;padding:2px;border-radius:999px;background:var(--code-bg);border:1px solid var(--line)}
    .vx-picker-bar .fb-tabs button{min-height:28px;height:28px;padding:0 12px;font-size:12.5px;border-radius:999px;transition:background-color .15s cubic-bezier(.23,1,.32,1),color .15s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
    .vx-picker-bar .fb-tabs button:active{transform:scale(.97)}
    .vx-picker-box .vx-bank-select{min-height:30px!important;height:30px!important;padding:0 26px 0 11px!important;font-size:12px!important;font-weight:540;border-radius:999px!important;border:1px solid var(--line-strong,rgba(24,24,27,.14))!important;background:var(--code-bg)!important;color:var(--fg-secondary)!important;margin-left:0;max-width:196px;cursor:pointer;appearance:none;-webkit-appearance:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2371717a' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")!important;background-repeat:no-repeat!important;background-position:right 9px center!important;transition:border-color .15s ease,background-color .15s ease,color .15s ease}
    .vx-picker-box .vx-bank-select:hover{border-color:color-mix(in srgb,var(--wayon-ink,#18181b) 34%,transparent)!important;color:var(--fg)!important}
    .vx-picker-search-wrap{position:relative;flex:1 1 auto;min-width:0;display:flex;align-items:center}
    .vx-picker-search-ico{position:absolute;left:11px;width:14px;height:14px;color:var(--muted);pointer-events:none;display:inline-flex;align-items:center;justify-content:center}
    .vx-picker-search-ico svg{width:14px;height:14px;display:block}
    .vx-picker-search-wrap .fb-search{width:100%!important;height:32px!important;min-height:32px!important;margin:0!important;padding:0 30px 0 32px!important;border:1px solid transparent!important;border-radius:10px!important;background:var(--code-bg)!important;color:var(--fg)!important;font-size:13px!important;box-sizing:border-box;transition:background-color .15s ease,border-color .15s ease,box-shadow .15s ease}
    .vx-picker-search-wrap .fb-search:focus{background:var(--card)!important;border-color:color-mix(in srgb,var(--wayon-ink,#18181b) 32%,transparent)!important;box-shadow:0 0 0 3px color-mix(in srgb,var(--wayon-ink,#18181b) 8%,transparent)!important}
    .vx-picker-search-clear{position:absolute;right:5px;width:22px;height:22px;border:0;border-radius:999px;background:transparent;color:var(--muted);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0;transition:background-color .14s ease,color .14s ease}
    .vx-picker-search-clear[hidden]{display:none!important}
    .vx-picker-search-clear svg{width:13px;height:13px}
    .vx-picker-sub{display:flex;align-items:center;justify-content:space-between;gap:8px 12px;flex-wrap:nowrap;min-width:0}
    .vx-picker-sub-left{display:flex;align-items:center;gap:4px;flex:1 1 auto;min-width:0;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}
    .vx-picker-sub-left::-webkit-scrollbar{display:none}
    .vx-subj-pills{display:inline-flex;align-items:center;gap:3px;min-width:0}
    .vx-subj-pill{flex:none;display:inline-flex;align-items:center;gap:5px;height:27px;min-height:27px;padding:0 10px;border:1px solid transparent;border-radius:999px;background:transparent;color:var(--muted);font:550 12px/1 var(--sans);cursor:pointer;white-space:nowrap;font-variant-numeric:tabular-nums;transition:background-color .15s cubic-bezier(.23,1,.32,1),color .15s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
    .vx-subj-pill:active{transform:scale(.97)}
    .vx-subj-pill .cnt{font-size:11px;opacity:.68}
    .vx-subj-pill .dot{width:6px;height:6px;border-radius:50%;background:var(--done,#1e8e3e);flex:none}
    .vx-subj-pill.on{background:var(--wayon-ink,#18181b);color:var(--wayon-ink-fg,#fff);font-weight:600}
    .vx-subj-pill.on .cnt{opacity:.82}
    .vx-subj-pill.on .dot{background:#6ee7b7}
    .vx-picker-box .vx-filters{margin:0;gap:4px;flex-wrap:nowrap;align-items:center}
    .vx-picker-box .vx-filters .fb-btn{min-height:27px;height:27px;padding:0 10px;font-size:12px;border-radius:999px;white-space:nowrap;flex:none}
    .vx-picker-box .vx-filters select.fb-search{min-height:27px!important;height:27px!important;padding:0 10px!important;font-size:12px!important;border-radius:999px!important;flex:none}
    .vx-quick-picks{display:flex;align-items:center;gap:5px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin:0;padding:0;flex:none}
    .vx-quick-picks::-webkit-scrollbar{display:none}
    .vx-quick-pill{flex:none;white-space:nowrap;min-height:26px;height:26px;padding:0 10px;border:1px solid var(--line);border-radius:999px;background:var(--card);color:var(--fg-secondary);font:550 11.5px/1 var(--sans);cursor:pointer;font-variant-numeric:tabular-nums;transition:border-color .15s cubic-bezier(.23,1,.32,1),background-color .15s cubic-bezier(.23,1,.32,1),color .15s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
    .vx-quick-pill:active:not(:disabled){transform:scale(.97)}
    .vx-quick-pill.on{background:var(--wayon-ink,#18181b);border-color:var(--wayon-ink,#18181b);color:var(--wayon-ink-fg,#fff)}
    .vx-quick-pill:disabled{opacity:.4;cursor:default}
    /* Split body */
    .vx-picker-main{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:292px minmax(0,1fr);overflow:hidden;background:var(--card)}
    .vx-picker-main.is-flat{grid-template-columns:minmax(0,1fr)}
    .vx-picker-main.is-flat .vx-picker-rail{display:none!important}
    .vx-picker-rail{display:flex;flex-direction:column;gap:4px;padding:8px;overflow-y:auto;overscroll-behavior:contain;min-width:0;min-height:0;border-right:1px solid var(--line);background:color-mix(in srgb,var(--code-bg,#f4f4f5) 62%,var(--card,#fff));scrollbar-width:thin}
    .vx-rail-item.fb-lesson{position:relative;display:flex;flex-direction:column;gap:5px;margin:0;padding:9px 10px;border-radius:11px;border:1px solid transparent;background:transparent;cursor:pointer;text-align:left;min-width:0;box-shadow:none;transition:background-color .14s cubic-bezier(.23,1,.32,1),border-color .14s cubic-bezier(.23,1,.32,1);outline:none}
    .vx-rail-item.fb-lesson:focus-visible{box-shadow:0 0 0 2px var(--wayon-ink,#18181b)}
    .vx-rail-item.fb-lesson.is-active{background:var(--card);border-color:var(--line-strong,rgba(24,24,27,.14));box-shadow:0 1px 4px rgba(15,23,42,.06)}
    .vx-rail-item.fb-lesson.fb-orphan{border-style:dashed;border-color:var(--line)}
    .vx-rail-item.fb-lesson.fb-orphan.is-active{border-style:solid;border-color:var(--line-strong,rgba(24,24,27,.18));background:var(--card)}
    .vx-rail-item.fb-lesson.has-picked:not(.is-active){background:color-mix(in srgb,var(--wayon-ink,#18181b) 3.5%,transparent)}
    .vx-rail-row1{display:flex;align-items:center;gap:6px;min-width:0}
    .vx-rail-row1 input[type=checkbox]{width:15px;height:15px;margin:0;accent-color:var(--wayon-ink,#18181b);cursor:pointer;flex:none}
    .vx-rail-row1 .vx-no{min-width:28px;height:21px;padding:0 6px;border-radius:6px;display:inline-flex;align-items:center;justify-content:center;font-size:11.5px;font-weight:680;letter-spacing:-.01em;background:var(--code-bg);color:var(--fg);flex:none}
    .vx-rail-row1 .vx-no.vx-quiz{background:var(--warning-bg,#fff8e8);color:var(--warning-fg,#805300);font-size:11px}
    .vx-rail-row1 .vx-no.none{color:var(--muted)}
    .vx-rail-row1 .fb-chip{font-size:10.5px;padding:1px 6px;line-height:1.35;border-radius:6px;flex:none}
    .vx-rail-row1 .vx-when{margin-left:auto;font-size:12px;font-weight:560;color:var(--fg-secondary);white-space:nowrap;font-variant-numeric:tabular-nums}
    .vx-rail-row1 .vx-when small{font-size:10.5px;font-weight:450;color:var(--muted);margin-left:3px}
    .vx-rail-row2{display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0;min-height:22px;padding-left:21px}
    .vx-rail-row2 .vx-sub{font-size:11.5px;color:var(--muted);font-variant-numeric:tabular-nums;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .vx-rail-row2 .vx-sub.has-picked{color:var(--fg);font-weight:580}
    .vx-rail-row2 .vx-tags{margin-left:auto;display:inline-flex;align-items:center;gap:4px;flex:none}
    .vx-rail-row2 .fb-pill{font-size:10.5px;padding:1px 6px;line-height:1.4}
    .vx-rail-row2 .vx-pick-wrong-btn{height:21px;padding:0 7px;font-size:10.5px;border-radius:6px}
    .vx-picker-stage{display:flex;flex-direction:column;min-width:0;min-height:0;overflow:hidden;background:var(--card)}
    .vx-stage-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 16px;border-bottom:1px solid var(--line);background:var(--card);flex:none;min-width:0}
    .vx-stage-head[hidden]{display:none!important}
    .vx-stage-head-info{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
    .vx-stage-title{font-size:14px;font-weight:660;color:var(--fg);letter-spacing:-.01em;white-space:nowrap}
    .vx-stage-meta{font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap}
    .vx-stage-acts{display:inline-flex;align-items:center;gap:6px;flex:none}
    .vx-stage-act{height:27px;min-height:27px;padding:0 10px;border:1px solid var(--line-strong,rgba(24,24,27,.14));border-radius:999px;background:var(--card);color:var(--fg-secondary);font:580 12px/1 var(--sans);cursor:pointer;white-space:nowrap;transition:background-color .15s cubic-bezier(.23,1,.32,1),border-color .15s cubic-bezier(.23,1,.32,1),color .15s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
    .vx-stage-act:active{transform:scale(.97)}
    .vx-stage-act.on{background:var(--wayon-ink,#18181b);border-color:var(--wayon-ink,#18181b);color:var(--wayon-ink-fg,#fff)}
    .vx-stage-act.bad{border-color:var(--bad-border,rgba(217,48,37,.3));color:var(--bad-dark,#b42318)}
    .vx-stage-act.bad.on{background:var(--bad-dark,#b42318);border-color:var(--bad-dark,#b42318);color:#fff}
    .vx-stage-body{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:8px 14px 16px;scrollbar-width:thin}
    .vx-picker-stage .vx-section{margin:12px 6px 4px;font-size:11.5px;font-weight:650;color:var(--muted);letter-spacing:.01em}
    .vx-picker-stage .vx-section:first-child{margin-top:4px}
    .vx-picker-stage .vx-row{padding:8px 10px;border-radius:9px;border-bottom:0;margin-bottom:2px;transition:background-color .12s ease}
    .vx-picker-stage .vx-row input[type=checkbox]{width:16px;height:16px;accent-color:var(--wayon-ink,#18181b)}
    .vx-picker-stage .vx-row.is-picked{background:color-mix(in srgb,var(--wayon-ink,#18181b) 5.5%,transparent)}
    .vx-picker-stage .vx-row b{font-size:13.5px;font-weight:620}
    .vx-picker-stage .vx-row .m{font-size:12.5px}
    .vx-picker-stage .vx-empty-state{padding:44px 20px;text-align:center;color:var(--muted);font-size:13px;display:flex;flex-direction:column;align-items:center;gap:6px}
    /* Footer picked toggle + clear */
    .vx-foot-left{display:inline-flex;align-items:center;gap:8px;margin-right:auto;min-width:0}
    .vx-picker-sub[hidden]{display:none!important}
    .vx-picked-toggle{appearance:none;display:inline-flex;align-items:center;gap:5px;height:30px;padding:0 11px;border:1px solid var(--line);border-radius:999px;background:var(--code-bg);color:var(--fg);font:580 12.5px/1 var(--sans);cursor:pointer;font-variant-numeric:tabular-nums;white-space:nowrap;transition:background-color .15s cubic-bezier(.23,1,.32,1),border-color .15s cubic-bezier(.23,1,.32,1),color .15s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
    .vx-picked-toggle:active{transform:scale(.97)}
    body .vx-picker-box .vx-picked-toggle.on,.vx-picked-toggle.on{background:var(--wayon-ink,#18181b)!important;border-color:var(--wayon-ink,#18181b)!important;color:var(--wayon-ink-fg,#fff)!important}
    .vx-picked-toggle:disabled{opacity:.55;cursor:default}
    .vx-picked-toggle svg{width:13px;height:13px;flex:none;transition:transform .16s cubic-bezier(.23,1,.32,1)}
    .vx-picked-toggle.on svg{transform:rotate(180deg)}
    .vx-clear-all{appearance:none;border:0;background:transparent;color:var(--muted);font:540 12px/1 var(--sans);padding:5px 8px;border-radius:8px;cursor:pointer;white-space:nowrap;transition:background-color .14s ease,color .14s ease}
    .vx-clear-all[hidden]{display:none!important}
    .vx-picker-box>.vx-foot .fb-btn{min-height:34px;height:34px;padding:0 16px;font-size:13px;border-radius:999px;transition:background-color .15s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
    .vx-picker-box>.vx-foot .fb-btn:active{transform:scale(.97)}
    .vx-qstat{font-size:11.5px;padding:2px 8px}
    .vx-pick-wrong-btn{height:24px;padding:0 9px;border:1px solid var(--bad-border,rgba(217,48,37,.3));border-radius:8px;background:var(--card,#fff);color:var(--bad-dark,#b42318);font:600 11.5px/1 inherit;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;gap:4px;transition:opacity .16s ease,transform .16s ease,background-color .15s ease,color .15s ease,border-color .15s ease}
    .vx-pick-wrong-btn:hover:not(:disabled){background:var(--bad-bg,#fdecec);border-color:var(--bad,#d93025);color:var(--bad-dark,#b42318)}
    .vx-pick-wrong-btn:active:not(:disabled){transform:scale(.95)}
    .vx-pick-wrong-btn.on{background:var(--bad-dark,#b42318);border-color:var(--bad-dark,#b42318);color:#fff}
    .vx-pick-wrong-btn.on:hover:not(:disabled){background:var(--bad,#d93025);border-color:var(--bad,#d93025);color:#fff}
    @media (hover:hover) and (pointer:fine){
      .vx-pick-wrong-btn:not(.on){opacity:0;pointer-events:none;transform:translateX(4px)}
      .vx-pick-lesson>summary:hover .vx-pick-wrong-btn,
      .vx-pick-lesson>summary:focus-within .vx-pick-wrong-btn,
      .vx-pick-lesson.vx-rail-item:hover .vx-pick-wrong-btn,
      .vx-pick-lesson.vx-rail-item:focus-within .vx-pick-wrong-btn{opacity:1;pointer-events:auto;transform:none}
      .vx-subj-pill:not(.on):hover{background:color-mix(in srgb,var(--fg,#18181b) 6%,transparent);color:var(--fg)}
      .vx-quick-pill:hover:not(:disabled):not(.on){border-color:var(--wayon-ink,#18181b);color:var(--fg)}
      .vx-rail-item.fb-lesson:not(.is-active):hover{background:color-mix(in srgb,var(--card) 82%,transparent)}
      .vx-picker-stage .vx-row:not(.is-picked):hover{background:color-mix(in srgb,var(--code-bg) 65%,transparent)}
      .vx-stage-act:not(.on):hover{border-color:var(--wayon-ink,#18181b);color:var(--fg)}
      .vx-stage-act.bad:not(.on):hover{background:var(--bad-bg,#fdecec);border-color:var(--bad,#d93025);color:var(--bad-dark,#b42318)}
      .vx-picked-toggle:not(:disabled):not(.on):hover{border-color:var(--line-strong,rgba(24,24,27,.22));background:color-mix(in srgb,var(--fg,#18181b) 7%,transparent)}
      .vx-clear-all:hover{background:var(--bad-bg,#fdecec);color:var(--bad-dark,#b42318)}
      .vx-picker-search-clear:hover{background:color-mix(in srgb,var(--fg,#18181b) 8%,transparent);color:var(--fg)}
    }
    @media (prefers-color-scheme:dark){
      :root:not([data-theme="light"]) .vx-picker-rail{background:color-mix(in srgb,var(--card) 58%,var(--bg,#000))}
      :root:not([data-theme="light"]) .vx-picker-box .vx-bank-select{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23a1a1aa' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")!important}
    }
    :root[data-theme="dark"] .vx-picker-rail{background:color-mix(in srgb,var(--card) 58%,var(--bg,#000))}
    :root[data-theme="dark"] .vx-picker-box .vx-bank-select{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23a1a1aa' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")!important}
    @media (max-width:759px){
      .vx-overlay.vx-picker-ov{align-items:flex-end;padding:0}
      .vx-box.vx-picker-box{width:100%;height:92dvh;max-height:92dvh;border-radius:20px 20px 0 0;border-bottom:0}
      .vx-picker-box>.vx-head{padding:11px 12px 11px 16px;gap:6px}
      .vx-picker-box .vx-bank-select{max-width:142px;font-size:11.5px!important}
      .vx-picker-chrome{padding:8px 12px;gap:7px}
      .vx-picker-bar{flex-wrap:wrap;gap:6px}
      .vx-picker-search-wrap{flex:1 1 160px}
      .vx-picker-sub{flex-direction:column;align-items:stretch;gap:6px}
      .vx-picker-main:not(.is-flat){display:flex;flex-direction:column}
      .vx-picker-rail{flex:none;flex-direction:row;overflow-x:auto;overflow-y:hidden;border-right:0;border-bottom:1px solid var(--line);padding:7px 10px;gap:7px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
      .vx-picker-rail::-webkit-scrollbar{display:none}
      .vx-rail-item.fb-lesson{flex:0 0 252px;min-width:240px;background:var(--card);border-color:var(--line)}
      .vx-rail-row2{padding-left:0}
      .vx-stage-head{padding:9px 12px;flex-wrap:wrap;gap:6px}
      .vx-stage-body{padding:6px 10px 14px}
      .vx-picker-box>.vx-foot{padding:10px 12px}
    }
    @media (prefers-reduced-motion:reduce){
      .vx-picker-box .vx-bank-pill,.vx-picker-bar .fb-tabs button,.vx-subj-pill,.vx-quick-pill,.vx-rail-item.fb-lesson,.vx-stage-act,.vx-picked-toggle,.vx-picked-toggle svg,.vx-picker-box>.vx-foot .fb-btn,.vx-pick-wrong-btn{transition:none!important}
    }
    @container (width < 580px){
      .fb-vtable-head{display:none}
      .fb-vrow{grid-template-columns:22px minmax(0,1fr) auto;gap:4px 8px;padding:10px 12px}
      .fb-vrow.fb-vrow-table{grid-template-columns:22px 24px minmax(0,1fr) auto;gap:4px 8px;padding:9px 12px}
      .fb-vrow.fb-vrow-table .fb-vrow-no{grid-column:2;grid-row:1}
      .fb-vrow.fb-vrow-table .fb-vrow-head{grid-column:3;grid-row:1}
      .fb-vrow.fb-vrow-table .fb-vrow-pos-cell{grid-column:3;grid-row:2}
      .fb-vrow.fb-vrow-table .fb-vrow-mean-cell{grid-column:2/4;grid-row:3}
      .fb-vrow.fb-vrow-table .fb-vrow-prof{grid-column:2/4;grid-row:4;justify-content:flex-start}
      .fb-vrow.fb-vrow-table .fb-vrow-acts{grid-column:4;grid-row:1/3;opacity:1}
      .fb-vrow.fb-vrow-table.is-sentence .fb-vrow-sentence-cell{grid-column:2/5;grid-row:2;margin-top:2px}
      .fb-vrow.fb-vrow-table.is-sentence .fb-vrow-prof{grid-column:2/5;grid-row:3;justify-content:flex-start;margin-top:2px}
      .fb-vrow.fb-vrow-table.is-sentence .fb-vrow-acts{grid-column:4;grid-row:1;opacity:1}
      .fb-vrow-prof{grid-column:2;justify-self:start}.fb-vrow-src{grid-column:2;justify-self:start}
      .fb-vrow-acts{grid-column:3;grid-row:1/3;opacity:1}
    }
    @media not ((hover:hover) and (pointer:fine)){.fb-vrow-acts{opacity:1}}
    @media(max-width:599px),(pointer:coarse){
      .fb-vrow-acts .fb-icon-btn{width:34px;min-width:34px;height:34px;min-height:34px}
      .vx-picker-bar{flex-wrap:wrap}.vx-picker-bar .vx-bank-select{max-width:100%}
      .fb-icon-btn{width:40px;min-width:40px;height:40px;min-height:40px}
      .fb-icon-btn svg{width:18px;height:18px}
      .fb-wtop .fb-icon-btn,.fb-note-row .fb-icon-btn,.fb-sec-row .fb-icon-btn,.fb-words-head .fb-icon-btn{width:34px;min-width:34px;height:34px;min-height:34px}
      .vq-remove-extra.fb-icon-btn{width:34px;min-width:34px;height:34px;min-height:34px}
      body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar .vq-actions button.fb-icon-btn.wayon-icon-btn,
      body.wayon-workbench[data-mode=quiz] #list .quiz .vq-paste .vq-paste-add.fb-icon-btn.wayon-icon-btn,
      body.wayon-workbench[data-mode=quiz] #list .quiz .vq-result-actions button.fb-icon-btn.wayon-icon-btn,
      body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done)>.vq-clear.fb-icon-btn.wayon-icon-btn,
      body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-copy.fb-icon-btn.wayon-icon-btn,
      body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-share.fb-icon-btn.wayon-icon-btn,
      body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-start.fb-icon-btn.wayon-icon-btn{width:40px!important;min-width:40px!important;height:40px!important;min-height:40px!important}
    }
    @media (hover:hover) and (pointer:fine){
      .fb-topbar .fb-topbar-right :is(button.fb-icon-btn,a.fb-icon-btn,.ir-icon-btn,.ir-sync-btn){opacity:0;transition:opacity .16s ease,background-color .16s ease,color .16s ease,box-shadow .16s ease}
      .fb-topbar:has(.fb-student-switcher) .fb-topbar-right button.fb-icon-btn{opacity:1}
      .fb-topbar:hover .fb-topbar-right :is(button.fb-icon-btn,a.fb-icon-btn,.ir-icon-btn,.ir-sync-btn),.fb-topbar:focus-within .fb-topbar-right :is(button.fb-icon-btn,a.fb-icon-btn,.ir-icon-btn,.ir-sync-btn),.fb-topbar .fb-topbar-right :is(button.fb-icon-btn,a.fb-icon-btn,.ir-icon-btn,.ir-sync-btn):is([aria-expanded="true"],[data-copied="1"],[aria-busy="true"],:disabled){opacity:1}
      .fb-vrow:has([data-speaking="1"]) .fb-vrow-acts,.fb-vrow:has(.fb-vrow-edit) .fb-vrow-acts{opacity:1}
      .fb-vlesson-dispatch{opacity:0;transition:opacity .15s ease,background-color .15s ease,color .15s ease,border-color .15s ease}
      .fb-vlesson-copy{opacity:0;transition:opacity .15s ease,background-color .15s ease,color .15s ease,border-color .15s ease}
      .fb-vlesson>summary:hover .fb-vlesson-dispatch,.fb-vlesson>summary:focus-within .fb-vlesson-dispatch,.fb-vlesson>summary:hover .fb-vlesson-copy,.fb-vlesson>summary:focus-within .fb-vlesson-copy,.fb-vlesson-copy[data-copied="1"]{opacity:1}
      .fb-lesson>summary .vx-copy{opacity:0;transition:opacity .15s ease,background-color .15s ease,color .15s ease,border-color .15s ease}
      .fb-lesson>summary:hover .vx-copy,.fb-lesson>summary:focus-within .vx-copy,.fb-swipe:not(:has(.fb-lesson[open])):hover .vx-copy,.fb-swipe:not(:has(.fb-lesson[open])):focus-within .vx-copy,.fb-swipe:has(.fb-swipe-tray:hover) .vx-copy,.fb-swipe:has(.fb-swipe-tray:focus-within) .vx-copy,.fb-lesson>summary .vx-copy[data-copied="1"]{opacity:1}
      .fb-swipe:has(.fb-lesson[open]):not(:has(.fb-lesson[open]>summary:hover,.fb-lesson[open]>summary:focus-within,.fb-swipe-tray:hover,.fb-swipe-tray:focus-within)) .fb-swipe-tray{opacity:0;pointer-events:none}
      .fb-swipe:has(.fb-lesson[open]):not(:has(.fb-lesson[open]>summary:hover,.fb-lesson[open]>summary:focus-within,.fb-swipe-tray:hover,.fb-swipe-tray:focus-within)) summary .vx-tags{visibility:visible;position:static}
      .fb-gap .fb-gap-restore{opacity:0;transition:opacity .15s ease,background-color .15s ease,color .15s ease}
      .fb-gap:hover .fb-gap-restore,.fb-gap:focus-within .fb-gap-restore{opacity:1}
      .fb-kind-bar .fb-icon-btn{opacity:0;transition:opacity .15s ease,background-color .15s ease,color .15s ease}
      .fb-kind-bar:hover .fb-icon-btn,.fb-kind-bar:focus-within .fb-icon-btn{opacity:1}
      .fb-words .fb-words-copy{opacity:0;transition:opacity .15s ease,background-color .15s ease,color .15s ease}
      .fb-words-head:hover .fb-words-copy,.fb-words-head:focus-within .fb-words-copy,.fb-words .fb-words-copy[data-copied="1"]{opacity:1}
      .fb-collect .fb-collect-acts,.fb-collect-head>.fb-att-btn:not(.todo){opacity:0;transition:opacity .15s ease}
      .fb-collect-top:hover .fb-collect-acts,.fb-collect-top:focus-within .fb-collect-acts,.fb-collect>summary:hover .fb-collect-acts,.fb-collect>summary:focus-within .fb-collect-acts,.fb-collect-top:hover .fb-collect-head>.fb-att-btn:not(.todo),.fb-collect-top:focus-within .fb-collect-head>.fb-att-btn:not(.todo),.fb-collect>summary:hover .fb-collect-head>.fb-att-btn:not(.todo),.fb-collect>summary:focus-within .fb-collect-head>.fb-att-btn:not(.todo){opacity:1}
      .fb-audit-item .fb-audit-acts{opacity:0;transition:opacity .15s ease}
      .fb-audit-row:hover .fb-audit-acts,.fb-audit-row:focus-within .fb-audit-acts{opacity:1}
      .vq-card:not(.vq-collapsed)>.qhead .vq-fold,.vq-card:not(.vq-collapsed) .vq-remove-extra,.vq-card:not(.vq-collapsed) button.vq-check:not(.on),.vq-card .vq-bar .vq-actions,.vq-card .vq-ready:not(.vq-done)>button,.vq-card .vq-result-actions,.vq-card .vq-paste .vq-paste-add{opacity:0;transition:opacity .15s ease}
      .vq-card:not(.vq-collapsed)>.qhead:hover .vq-fold,.vq-card:not(.vq-collapsed)>.qhead:focus-within .vq-fold,.vq-card:not(.vq-collapsed)>.qhead:hover .vq-remove-extra,.vq-card:not(.vq-collapsed)>.qhead:focus-within .vq-remove-extra,.vq-card:not(.vq-collapsed)>.qhead:hover button.vq-check:not(.on),.vq-card:not(.vq-collapsed)>.qhead:focus-within button.vq-check:not(.on){opacity:1}
      .vq-card .vq-bar:hover .vq-actions,.vq-card .vq-bar:focus-within .vq-actions,.vq-card .vq-bar .vq-actions:has([data-copied="1"]){opacity:1}
      .vq-card .vq-ready:not(.vq-done):hover>button,.vq-card .vq-ready:not(.vq-done):focus-within>button,.vq-card .vq-ready:not(.vq-done)>button[data-copied="1"]{opacity:1}
      .vq-card .vq-done:hover .vq-result-actions,.vq-card .vq-done:focus-within .vq-result-actions,.vq-card .vq-done .vq-result-actions:has([data-copied="1"]){opacity:1}
      .vq-card .vq-paste:hover .vq-paste-add,.vq-card .vq-paste:focus-within .vq-paste-add,.vq-card .vq-paste-wrap:hover .vq-paste-add,.vq-card .vq-paste-wrap:focus-within .vq-paste-add,.vq-card .vq-paste-wrap[data-has-text="1"] .vq-paste-add{opacity:1}
      .vq-item>button{opacity:0;transition:opacity .14s ease,background-color .14s ease,color .14s ease}
      .vq-item:hover>button,.vq-item:focus-within>button{opacity:1}
      .vq-wrong-row .vq-wrong-row-acts{opacity:0;pointer-events:none;transition:opacity .14s ease}
      .vq-wrong-row:hover .vq-wrong-row-acts,.vq-wrong-row:focus-within .vq-wrong-row-acts,.vq-wrong-row:has([data-speaking="1"]) .vq-wrong-row-acts{opacity:1;pointer-events:auto}
    }
    @media(max-width:599px){.vx-overlay{padding:0;align-items:stretch}.vx-box{max-height:100dvh;border-radius:0}.vq-item span{max-width:8em}.fb-cal-pop{right:0;width:min(280px,calc(100vw - 32px))}}
  `; document.head.append(style);
  let toastTimer = 0;
  function flash(text, bad) {
    let t = document.querySelector('.vx-toast'); if (!t) { t = make('div', 'vx-toast'); document.body.append(t); }
    t.textContent = text; t.classList.toggle('bad', !!bad); t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, bad ? 4000 : 1200);
  }
  function overlay(title, opts) {
    const ov = make('div', 'vx-overlay'), box = make('div', 'vx-box'), head = make('div', 'vx-head'), body = make('div', 'vx-body'), foot = make('div', 'vx-foot');
    let closed = false;
    const closeNow = () => {
      if (closed) return;
      closed = true;
      stopQuizSpeech();
      document.removeEventListener('keydown', esc);
      ov.remove();
    };
    const requestClose = () => {
      if (closed) return true;
      if (opts?.onClose && opts.onClose() === false) return false;
      closeNow();
      return true;
    };
    head.append(make('h3', '', title));
    const close = iconBtn('vx-close', SVG_ICON.close, () => requestClose(), '关闭', '关闭');
    head.append(close);
    box.append(head, body, foot); ov.append(box); document.body.append(ov);
    ov.addEventListener('click', e => { if (e.target === ov) requestClose(); });
    function esc(e) {
      if (e.key !== 'Escape' || !document.body.contains(ov)) return;
      const ovs = document.querySelectorAll('.vx-overlay');
      if (ovs[ovs.length - 1] !== ov) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      requestClose();
    }
    document.addEventListener('keydown', esc);
    return {ov, head, body, foot, close: closeNow, requestClose};
  }

  // ---------- Splitting a long paste into lessons (same rules as split_lessons / classify in Manager/vocab_import.py) ----------
  const DATE_RULES = [
    [/(20\d{2})\s*[·.\-/年]\s*(\d{1,2})\s*[·.\-/月]\s*(\d{1,2})/, m => [+m[1], +m[2], +m[3]]],
    [/(?<!\d)(2\d)[-.·](\d{1,2})[-.·](\d{1,2})(?!\d)/, m => [2000 + +m[1], +m[2], +m[3]]],
    [/(?<!\d)(2\d)(\d{2})(\d{2})(?!\d)/, m => [2000 + +m[1], +m[2], +m[3]]],
    [/(?<![\d.\-])(\d{1,2})\s*[./月]\s*(\d{1,2})(?![\d.\-倍分])/, (m, y) => [y, +m[1], +m[2]]],
  ];
  function findDate(line, year) {
    for (const [re, build] of DATE_RULES) {
      const m = re.exec(line); if (!m) continue;
      const [y, mo, d] = build(m, year), dt = new Date(Date.UTC(y, mo - 1, d));
      if (mo >= 1 && mo <= 12 && dt.getUTCDate() === d) return dt.toISOString().slice(0, 10);
    }
    return null;
  }
  const HEADER_HINT = /课|反馈|小结|L\s*\d+|Lesson|听说|听力|阅读|写作|口语|读写|托福|雅思|SAT|【|「/;
  const NOT_HEADER = /估分|目标分|分数|倍速|跟读|朗读|段落|Activity|Paragraph|Passage|Section|正确率|第.篇|阶段|👉|\d️⃣/u;
  const isHeader = (line, year) => { const t = line.trim(); return t.length > 0 && t.length <= 48 && !NOT_HEADER.test(t) && !/^\s*[-–•]/.test(t) && !!findDate(t, year) && (HEADER_HINT.test(t) || t.length <= 16) && !WORD_LINE.test(t); };
  function splitLessons(body, year) {
    const blocks = []; let cur = null;
    for (const line of String(body || '').split('\n')) {
      if (isHeader(line, year)) { if (cur && cur.lines.some(l => l.trim())) blocks.push(cur); cur = {title: line.trim(), date: findDate(line, year), lines: [line]}; }
      else if (cur) cur.lines.push(line);
    }
    if (cur && cur.lines.some(l => l.trim())) blocks.push(cur);
    if (!blocks.length) blocks.push({title: '', date: null, lines: String(body || '').split('\n')});
    const now = today();
    blocks.forEach(b => { b.body = b.lines.join('\n').trim(); if (b.date && b.date > now) b.date = (Number(b.date.slice(0, 4)) - 1) + b.date.slice(4); });
    return blocks;
  }
  const FEEDBACK_MARK = /课堂|反馈|作业|入门考|讲解|教学内容|小结|📌|📚|👨|🙋/u;
  const FEEDBACK_TITLE = /反馈|小结|课堂|能力提升|雅思|托福|SAT|「|【|Lesson|class/i;
  const QUIZ_TITLE = /^\s*(?:[\w&‘’'一-鿿]{0,8})?\s*(?:\d{6}|\d{1,4}[./\-·年]\d{1,2}(?:[./\-·]\d{1,2})?)\s*[\w&‘’'一-鿿/👇\s]{0,16}$/u;
  function blockKind(b) {   // your own quiz records ("嘉宝10/24 听说53" with ✅/❌) are not lessons
    if (/抽背|背诵|默写/.test(b.title)) return 'quiz';
    if (!FEEDBACK_TITLE.test(b.title) && b.title.length <= 24 && QUIZ_TITLE.test(b.title)) return 'quiz';
    if (FEEDBACK_TITLE.test(b.title) || FEEDBACK_MARK.test(b.body)) return 'lesson';
    const lines = b.body.split('\n').filter(x => x.trim()).length, words = parseFeedback(b.body).length;
    return words && words >= 0.4 * Math.max(1, lines - 2) ? 'quiz' : 'lesson';
  }

  // ---------- 批量导入：一次粘贴某个学生很多节课的反馈（比如整条备忘录、聊天记录），自动按日期标题拆成一节一节 ----------
  function openBulk(learnerName) {
    const o = overlay('批量导入反馈');
    const row = make('div', 'fb-row');
    const who = make('input'); who.type = 'text'; who.className = 'fb-search'; who.value = learnerName || ''; who.placeholder = '学生 / 班级'; who.setAttribute('list', 'fb-learner-list');
    const subj = make('input'); subj.type = 'text'; subj.className = 'fb-search'; subj.placeholder = '学科（可选）'; subj.size = 10;
    row.append(who, subj);
    const ta = make('textarea'); ta.className = 'fb-bulk-text'; ta.placeholder = '粘贴多节反馈（按日期标题自动拆分）';
    const hint = make('div', 'fb-meta'), list = make('div');
    o.body.append(row, ta, hint, list);
    if (!document.getElementById('fb-learner-list')) { const dl = make('datalist'); dl.id = 'fb-learner-list'; allLearners().forEach(l => { const op = make('option'); op.value = l; dl.append(op); }); document.body.append(dl); }
    let blocks = [];
    const count = make('span', 'fb-meta');
    const recount = () => { const n = blocks.filter(b => b.pick).length; count.textContent = '已选 ' + n + ' 节'; go.disabled = !n; };
    const paint = () => {
      list.textContent = '';
      const year = Number(today().slice(0, 4)), learner = canonicalLearner(who.value, allLearners());
      const have = (index || []).filter(l => l.learner === learner || isRelatedBucket(learner, l.learner));
      blocks = ta.value.trim() ? splitLessons(ta.value, year) : [];
      const known = v => { const hit = SUBJECTS.find(([, re]) => re.test(String(v || ''))); return hit ? hit[0] : ''; };
      const noteSubject = known(subj.value) || known((ta.value.split('\n').find(x => x.trim()) || '').slice(0, 20));   // 整条备忘录粘贴时第一行就是学科
      hint.textContent = blocks.length ? blocks.filter(b => blockKind(b) === 'lesson').length + ' 节反馈 · ' + blocks.filter(b => blockKind(b) === 'quiz').length + ' 段抽背' : '';
      blocks.forEach((b, i) => {
        b.kind = blockKind(b); b.words = parseFeedback(b.body); b.subject = known(subj.value) || known(b.title) || noteSubject || subjectOf(subj.value) || '其他';
        b.same = have.some(l => l.lesson_date === b.date && subjectOf(l.subject) === b.subject && (lessonNo(l.title) || 0) === (lessonNo(b.title) || 0));
        b.twin = b.kind === 'lesson' && blocks.slice(0, i).some(x => x.kind === 'lesson' && x.date === b.date && x.subject === b.subject && (lessonNo(x.title) || 0) === (lessonNo(b.title) || 0));
        b.pick = b.kind === 'lesson' && !b.same && !b.twin;
        const card = make('label', 'fb-lesson fb-bulk-row' + (b.kind === 'quiz' ? ' fb-orphan' : '')), sum = make('span', 'fb-bulk-sum');
        const cb = make('input'); cb.type = 'checkbox'; cb.checked = b.pick; cb.disabled = b.kind === 'quiz'; cb.onchange = () => { b.pick = cb.checked; recount(); };
        const no = lessonNo(b.title), badge = make('span', 'vx-no' + (b.kind === 'quiz' ? ' vx-quiz' : no ? '' : ' none'), b.kind === 'quiz' ? '抽背' : no ? 'L' + no : '—');
        const info = make('span', 'vx-info'), when = make('span', 'vx-when');
        const date = make('input'); date.type = 'date'; date.value = b.date || ''; date.className = 'fb-bulk-date'; date.onclick = e => e.preventDefault(); date.onchange = () => { b.date = date.value || null; };
        date.addEventListener('click', e => { e.stopPropagation(); date.showPicker?.(); });
        when.append(date, make('small', '', ' ' + b.subject));
        const subEl = make('small', 'vx-sub', (b.title || '无标题').slice(0, 60) + ' · ' + b.words.length + ' 词');
        info.append(when, subEl);
        const tags = make('span', 'vx-tags');
        if (b.kind === 'quiz') tags.append(make('span', 'fb-pill todo', '抽背'));
        else if (b.same) tags.append(make('span', 'fb-pill', '已有'));
        else if (b.twin) tags.append(make('span', 'fb-pill', '重复'));
        if (b.kind === 'lesson' && !b.date) tags.append(make('span', 'fb-pill bad', '缺日期'));
        sum.append(cb, badge, info, tags); card.append(sum); list.append(card);
        if (b.kind !== 'quiz') {
          bindLessonMetaEditors({
            summary: card, badge, when: null,
            canEditNo: true, canEditDate: false,
            getNo: () => lessonNo(b.title),
            getDate: () => b.date || '',
            onSaveNo: async nextNo => {
              b.title = setTitleLessonNo(b.title || b.subject || '', nextNo, b.subject || '');
              badge.classList.remove('vx-inline-edit');
              badge.classList.toggle('none', !nextNo);
              badge.textContent = nextNo ? 'L' + nextNo : '—';
              subEl.textContent = (b.title || '无标题').slice(0, 60) + ' · ' + b.words.length + ' 词';
              flash(nextNo ? '已修改课次为 L' + nextNo : '已清除课次编号');
            },
          });
        }
      });
      recount();
    };
    let timer; const later = () => { clearTimeout(timer); timer = setTimeout(paint, 250); };
    ta.oninput = later; who.oninput = later; subj.oninput = later;
    const go = btnSpan('fb-btn pri', '导入', async () => {
      const learner = canonicalLearner(who.value, allLearners()), picked = blocks.filter(b => b.pick);
      if (!learner) { flash('请填写学生或班级'); who.focus(); return; }
      if (picked.some(b => !b.date) && !confirm('有 ' + picked.filter(b => !b.date).length + ' 节缺少日期，仍要导入吗？')) return;
      go.disabled = true; let saved = 0, dup = 0, added = 0;
      try {
        for (const b of picked) {
          count.textContent = '导入中 ' + (saved + dup + 1) + '/' + picked.length + '…';
          const r = await saveLesson({learner, subject: b.subject, lesson_date: b.date, title: (b.title || b.subject).slice(0, 120), body: b.body}, b.words);
          if (r.duplicate) dup++; else { saved++; added += r.added; }
        }
        o.close(); flash('已导入 ' + saved + ' 节，新增 ' + added + ' 个生词' + (dup ? '；跳过 ' + dup + ' 节重复' : ''));
        learnerOpen = learner; view = 'all'; renderPanel();
      } catch (e) { count.textContent = '导入失败（已导入 ' + saved + ' 节）：' + (e.message || e); go.disabled = false; }
    });
    o.foot.append(count, btnSpan('fb-btn', '取消', () => o.close()), go); recount();
  }

  // ---------- 课堂反馈 & 资料（词库 / 美文）panel ----------
  let open = false, root = null, view = 'today', learnerOpen = null, collectDay = '', learnerSubject = '', learnerQuery = '', panelRenderSeq = 0;
  let libraryOpen = false, libraryRoot = null, libraryView = 'vocab', libraryRenderSeq = 0;
  let vocabGroupOpen = null, vocabScope = 'active', vocabScopeTouched = false, vocabQuery = '', vocabDetailQuery = '', vocabDetailSource = '__ALL__', vocabDetailMode = 'lesson', vocabDetailFilter = 'all', vocabDetailContentType = 'word', vocabDetailActiveSlot = '', vocabDetailStatusScope = 'lesson', vocabDetailSubject = '', vocabDetailLimit = 150, highlightLessonId = '';
  let calOpen = false, calMonth = '', auditChecklistOpen = null, auditTargetYm = '';
  const FEEDBACK_AUDIT_EFFECTIVE_YM = '2026-12';
  const FEEDBACK_AUDIT_EFFECTIVE_DAY = '2026-12-01';
  const EXEMPT_LS_KEY = 'wayon-feedback-exempt-v1';
  const ATTENDANCE_LS_KEY = 'wayon-attendance-checks-v1';
  const BILLING_TEACHER_NAME_MAP = {damon: '王仕亮'};
  const BILLING_SPLIT_TEACHERS = new Set(['王银屏', '徐梓淞']);
  const BILLING_BASE_PAY_DAYS = {1: 22, 2: 20, 3: 22, 4: 22, 5: 21, 6: 22, 7: 23, 8: 21, 9: 23, 10: 21, 11: 21, 12: 23};
  let billingMonthsCache = null, billingMonthsLoading = null;
  const exemptLocalByYm = new Map();
  const attendanceLocalByYm = new Map();
  const attendanceClearedByYm = new Map();

  const resolveBillingTeacherName = raw => {
    const text = plainName(raw || '').replace(/\s*老师$/, '').trim();
    if (!text) return '';
    return BILLING_TEACHER_NAME_MAP[text.toLowerCase()] || text;
  };
  const normalizeSlotKey = raw => {
    const s = String(raw || '').trim();
    if (!s) return '';
    const segs = s.split('|');
    if (segs.length >= 4) {
      segs[2] = resolveBillingTeacherName(segs[2]);
      return segs.join('|');
    }
    return s;
  };

  const isAuditEffectiveYm = ym => typeof ym === 'string' && /^\d{4}-\d{2}$/.test(ym) && ym >= FEEDBACK_AUDIT_EFFECTIVE_YM;
  const isAuditEffectiveDay = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= FEEDBACK_AUDIT_EFFECTIVE_DAY;
  const isMonthEndWindow = (d = today()) => isAuditEffectiveDay(d) && (addDays(d, 2).slice(8, 10) === '01' || addDays(d, 1).slice(8, 10) === '01');
  const shiftYm = (ym, delta) => {
    const m = /^(\d{4})-(\d{2})$/.exec(String(ym || ''));
    if (!m) return today().slice(0, 7);
    const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1 + delta, 1));
    return dt.getUTCFullYear() + '-' + String(dt.getUTCMonth() + 1).padStart(2, '0');
  };
  function readLocalExempt(ym) {
    if (exemptLocalByYm.has(ym)) return exemptLocalByYm.get(ym);
    const set = new Set();
    try {
      const raw = JSON.parse(localStorage.getItem(EXEMPT_LS_KEY) || '{}');
      const arr = raw?.[activeOwner || 'default']?.[ym];
      if (Array.isArray(arr)) arr.forEach(k => { if (k) set.add(String(k)); });
    } catch {}
    exemptLocalByYm.set(ym, set);
    return set;
  }
  function writeLocalExempt(ym, set) {
    exemptLocalByYm.set(ym, new Set(set));
    try {
      const raw = JSON.parse(localStorage.getItem(EXEMPT_LS_KEY) || '{}') || {};
      const bucket = (raw[activeOwner || 'default'] ||= {});
      bucket[ym] = [...set];
      localStorage.setItem(EXEMPT_LS_KEY, JSON.stringify(raw));
    } catch {}
  }
  const canonicalPersonToken = raw => {
    const aliases = expandPersonAliases(raw);
    const lowSet = new Set(aliases.map(a => a.toLowerCase()));
    for (const grp of PERSON_ALIAS_GROUPS) {
      if (grp.some(g => lowSet.has(g.toLowerCase()))) return grp[0].toLowerCase();
    }
    const cleaned = stripCourseSuffix(raw) || plainName(raw);
    return cleaned.toLowerCase();
  };
  function makeScheduleSlotKey(rec) {
    if (!rec || typeof rec !== 'object') return '';
    if (rec.slot_key) return normalizeSlotKey(rec.slot_key);
    const d = String(rec.date || rec.lessonDate || '').trim().slice(0, 10);
    const tm = /(\d{1,2}):(\d{2})/.exec(String(rec.time || ''));
    const st = tm ? tm[1].padStart(2, '0') + ':' + tm[2] : '';
    const teacher = resolveBillingTeacherName(rec.teacher || '');
    const rawStudent = plainName(rec.scheduled_student || rec.scheduledWho || rec.student || rec.who || rec.learner || '');
    const pTokens = parts(rawStudent).map(canonicalPersonToken).filter(Boolean).sort();
    const stuKey = pTokens.length ? pTokens.join('&') : stripCourseSuffix(rec.subject || rec.course || rec.kind || '').toLowerCase();
    return `${d}|${st}|${teacher}|${stuKey}`;
  }
  function sessionRoster(s) {
    const raw = plainName(s?.scheduled_student || s?.scheduledWho || s?.student || s?.who || s?.learner || '');
    const seen = new Set();
    const out = [];
    for (const p of parts(raw)) {
      const k = p.toLowerCase();
      if (!p || seen.has(k)) continue;
      seen.add(k);
      out.push(p);
    }
    return out;
  }
  function sessionScheduledCount(s) {
    const roster = sessionRoster(s);
    const rawCnt = Number(s?.scheduled_count ?? s?.scheduledCount ?? s?.count ?? 0);
    const cnt = Number.isFinite(rawCnt) && rawCnt > 0 ? Math.round(rawCnt) : 0;
    return Math.max(cnt, roster.length, 1);
  }
  const isGroupSession = s => sessionScheduledCount(s) >= 2 || sessionRoster(s).length >= 2;
  function readLocalAttendance(ym) {
    if (attendanceLocalByYm.has(ym)) return attendanceLocalByYm.get(ym);
    const map = new Map();
    try {
      const raw = JSON.parse(localStorage.getItem(ATTENDANCE_LS_KEY) || '{}');
      const obj = raw?.[activeOwner || 'default']?.[ym];
      if (obj && typeof obj === 'object') {
        Object.entries(obj).forEach(([k, v]) => {
          const nk = normalizeSlotKey(k);
          if (nk && v && typeof v === 'object') map.set(nk, {...v, slot_key: nk});
        });
      }
    } catch {}
    attendanceLocalByYm.set(ym, map);
    return map;
  }
  function writeLocalAttendance(ym, map) {
    const next = new Map();
    map.forEach((v, k) => {
      const nk = normalizeSlotKey(k);
      if (nk && v && typeof v === 'object') next.set(nk, {...v, slot_key: nk});
    });
    attendanceLocalByYm.set(ym, next);
    try {
      const raw = JSON.parse(localStorage.getItem(ATTENDANCE_LS_KEY) || '{}') || {};
      const bucket = (raw[activeOwner || 'default'] ||= {});
      bucket[ym] = Object.fromEntries(next.entries());
      localStorage.setItem(ATTENDANCE_LS_KEY, JSON.stringify(raw));
    } catch {}
  }
  function getAttendanceMapForYm(ym) {
    const merged = new Map();
    const cleared = attendanceClearedByYm.get(ym);
    const row = billingMonthsCache?.get(ym);
    const cloudObj = row?.meta?.attendance_checks;
    if (cloudObj && typeof cloudObj === 'object') {
      Object.entries(cloudObj).forEach(([k, v]) => {
        const nk = normalizeSlotKey(k);
        if (nk && v && typeof v === 'object' && !cleared?.has(nk)) merged.set(nk, {...v, slot_key: nk});
      });
    }
    readLocalAttendance(ym).forEach((v, k) => {
      const nk = normalizeSlotKey(k);
      if (nk && !cleared?.has(nk) && (!merged.has(nk) || String(v.verified_at || '') >= String(merged.get(nk)?.verified_at || ''))) {
        merged.set(nk, {...v, slot_key: nk});
      }
    });
    return merged;
  }
  const getAttendanceCheck = (ym, slotKey) => {
    const nk = normalizeSlotKey(slotKey);
    if (!ym || !nk) return null;
    return getAttendanceMapForYm(ym).get(nk) || null;
  };
  function formatAttendanceNote(existingNote, check) {
    const baseParts = String(existingNote || '')
      .split(/[；;]/)
      .map(s => s.trim())
      .filter(s => s && !/^考勤[：:]/.test(s));
    if (!check) return baseParts.join('；');
    const actual = Math.max(0, Math.round(Number(check.actual_count ?? 0)));
    const scheduled = Math.max(1, Math.round(Number(check.scheduled_count ?? 1)));
    const absent = Array.isArray(check.absent) ? check.absent.map(x => String(x || '').trim()).filter(Boolean) : [];
    const present = Array.isArray(check.present) ? check.present.map(x => String(x || '').trim()).filter(Boolean) : [];
    const customNote = String(check.note || '').trim();
    const extra = Math.max(0, actual - present.length);
    if (actual === scheduled && absent.length === 0 && extra === 0 && !customNote) {
      return baseParts.join('；');
    }
    const details = [];
    if (absent.length) details.push(`缺：${absent.join('、')}`);
    if (extra > 0 && present.length > 0) details.push(`临时+${extra}`);
    if (customNote) details.push(customNote);
    const suffix = details.length ? `（${details.join('，')}）` : '';
    baseParts.push(`考勤：实到 ${actual}/${scheduled}人${suffix}`);
    return baseParts.join('；');
  }
  function applyAttendanceToRecord(rec, check, slotKey) {
    if (!rec || typeof rec !== 'object') return rec;
    const next = {...rec};
    const nk = normalizeSlotKey(slotKey || makeScheduleSlotKey(next));
    if (!check) {
      if (next.scheduled_count != null) next.count = Math.max(1, Math.round(Number(next.scheduled_count) || 1));
      if (next.original_hours != null && Number(next.original_hours) > 0) {
        next.hours = Number(next.original_hours);
        delete next.original_hours;
      }
      next.note = formatAttendanceNote(next.note, null);
      delete next.present_students;
      delete next.absent_students;
      delete next.attendance_verified;
      return next;
    }
    const scheduledCount = Math.max(1, Math.round(Number(next.scheduled_count || check.scheduled_count || next.count || 1)));
    const actual = Math.max(0, Math.round(Number(check.actual_count ?? scheduledCount)));
    next.slot_key = nk;
    next.scheduled_student = next.scheduled_student || check.scheduled_student || next.student || '';
    next.scheduled_count = scheduledCount;
    next.count = actual;
    next.present_students = Array.isArray(check.present) ? [...check.present] : [];
    next.absent_students = Array.isArray(check.absent) ? [...check.absent] : [];
    next.attendance_verified = true;
    if (actual === 0) {
      if (Number(next.hours) > 0 && next.original_hours == null) next.original_hours = Number(next.hours);
      next.hours = 0;
    } else if (next.original_hours != null && Number(next.original_hours) > 0 && Number(next.hours) === 0) {
      next.hours = Number(next.original_hours);
      delete next.original_hours;
    }
    next.note = formatAttendanceNote(next.note, {...check, scheduled_count: scheduledCount, actual_count: actual});
    return next;
  }
  function recomputeBillingMetaFromRecords(records, ym) {
    if (typeof globalThis.wayonLedger?.recomputeMonthMetaFromRecords === 'function') {
      return globalThis.wayonLedger.recomputeMonthMetaFromRecords(records, ym);
    }
    const toNum = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
    const tMap = new Map(), sMap = new Map();
    let validRows = 0, totalHours = 0, completedRows = 0, completedHours = 0, upcomingRows = 0, upcomingHours = 0;
    const validList = [], doneList = [];
    for (const r of (Array.isArray(records) ? records : [])) {
      const teacher = String(r?.teacher || '').trim();
      const hrs = Math.max(0, Math.round(toNum(r?.hours) * 100) / 100);
      if (!teacher || hrs <= 0) continue;
      validRows += 1;
      totalHours = Math.round((totalHours + hrs) * 100) / 100;
      const isDone = r.phase === 'done';
      const isUpcoming = r.phase === 'upcoming';
      validList.push(r);
      if (isDone) { completedRows += 1; completedHours = Math.round((completedHours + hrs) * 100) / 100; doneList.push(r); }
      else if (isUpcoming) { upcomingRows += 1; upcomingHours = Math.round((upcomingHours + hrs) * 100) / 100; }
      const cnt = Math.max(1, Math.round(toNum(r.count || 1)));
      let te = tMap.get(teacher);
      if (!te) { te = {teacher, total: 0, classes: 0, done_hours: 0, upcoming_hours: 0, done_classes: 0, upcoming_classes: 0, buckets: {}}; tMap.set(teacher, te); }
      te.total = Math.round((te.total + hrs) * 100) / 100;
      te.classes += 1;
      if (isDone) { te.done_hours = Math.round((te.done_hours + hrs) * 100) / 100; te.done_classes += 1; }
      else if (isUpcoming) { te.upcoming_hours = Math.round((te.upcoming_hours + hrs) * 100) / 100; te.upcoming_classes += 1; }
      const bkey = BILLING_SPLIT_TEACHERS.has(teacher) ? `1对${cnt}` : (cnt === 1 ? '1对1' : '1对多');
      te.buckets[bkey] = Math.round((toNum(te.buckets[bkey]) + hrs) * 100) / 100;
      const st = String(r.student || '').trim() || '未注明';
      let se = sMap.get(st);
      if (!se) { se = {student: st, hours: 0, done_hours: 0, upcoming_hours: 0, classes: 0, teachers: new Set()}; sMap.set(st, se); }
      se.hours = Math.round((se.hours + hrs) * 100) / 100;
      if (isDone) se.done_hours = Math.round((se.done_hours + hrs) * 100) / 100;
      else if (isUpcoming) se.upcoming_hours = Math.round((se.upcoming_hours + hrs) * 100) / 100;
      se.classes += 1;
      se.teachers.add(teacher);
    }
    const calcComm = list => {
      const mo = Number(String(ym || '').split('-')[1]) || 0;
      const pay_days = BILLING_BASE_PAY_DAYS[mo] || 21;
      const base = pay_days * 4;
      let h12 = 0, h3 = 0, classes = 0;
      for (const r of list) {
        const hrs = Math.max(0, Math.round(toNum(r.hours) * 100) / 100);
        if (!String(r.teacher || '').trim() || hrs <= 0) continue;
        classes += 1;
        const cnt = Math.max(1, Math.round(toNum(r.count || 1)));
        if (cnt <= 2) h12 = Math.round((h12 + hrs) * 100) / 100;
        else h3 = Math.round((h3 + hrs) * 100) / 100;
      }
      const total = Math.round((h12 + h3 * 2) * 100) / 100;
      const extra = Math.round(Math.max(0, total - base) * 100) / 100;
      const tiers = Math.floor(extra / 20);
      const rem = Math.round((extra % 20) * 100) / 100;
      const gap = rem > 0 ? Math.round((20 - rem) * 100) / 100 : 0;
      return {pay_days, base, classes, h12, h3, total, extra, tiers, rem, gap};
    };
    const teacher_breakdown = [...tMap.values()].sort((a, b) => (b.total - a.total) || a.teacher.localeCompare(b.teacher, 'zh'));
    const student_breakdown = [...sMap.values()]
      .map(v => ({student: v.student, hours: v.hours, done_hours: v.done_hours, upcoming_hours: v.upcoming_hours, classes: v.classes, teachers: [...v.teachers].sort((a, b) => a.localeCompare(b, 'zh'))}))
      .sort((a, b) => (b.hours - a.hours) || a.student.localeCompare(b.student, 'zh'));
    const out = {rows: validRows, hours: totalHours, completed_rows: completedRows, completed_hours: completedHours, upcoming_rows: upcomingRows, upcoming_hours: upcomingHours, teachers: teacher_breakdown.map(t => t.teacher), teacher_breakdown, student_breakdown};
    if (ym) { out.commission = calcComm(validList); out.completed_commission = calcComm(doneList); }
    return out;
  }
  async function saveAttendanceCheck(ym, slotKey, payload) {
    const nk = normalizeSlotKey(slotKey);
    if (!ym || !nk) return {syncedBilling: false, archivedSkipped: false, cloudError: ''};
    const nextMap = getAttendanceMapForYm(ym);
    const cleared = attendanceClearedByYm.get(ym) || new Set();
    let entry = null;
    if (payload) {
      const roster = Array.isArray(payload.roster) ? payload.roster.map(x => String(x || '').trim()).filter(Boolean) : [];
      const present = Array.isArray(payload.present) ? payload.present.map(x => String(x || '').trim()).filter(Boolean) : [];
      const absent = Array.isArray(payload.absent) ? payload.absent.map(x => String(x || '').trim()).filter(Boolean) : roster.filter(n => !present.includes(n));
      const scheduledCount = Math.max(1, Math.round(Number(payload.scheduled_count || roster.length || 1)));
      const actualCount = Math.max(0, Math.min(20, Math.round(Number(payload.actual_count ?? present.length))));
      entry = {
        slot_key: nk,
        date: String(payload.date || '').slice(0, 10),
        time: String(payload.time || '').trim(),
        teacher: resolveBillingTeacherName(payload.teacher || ''),
        scheduled_student: String(payload.scheduled_student || roster.join('&')).trim(),
        scheduled_count: scheduledCount,
        roster,
        present,
        absent,
        actual_count: actualCount,
        note: String(payload.note || '').trim().slice(0, 120),
        verified_at: new Date().toISOString(),
      };
      nextMap.set(nk, entry);
      cleared.delete(nk);
    } else {
      nextMap.delete(nk);
      cleared.add(nk);
    }
    attendanceClearedByYm.set(ym, cleared);
    writeLocalAttendance(ym, nextMap);

    const applyToMeta = metaObj => {
      const meta = (metaObj && typeof metaObj === 'object') ? {...metaObj} : {};
      const checksObj = (meta.attendance_checks && typeof meta.attendance_checks === 'object') ? {...meta.attendance_checks} : {};
      for (const k of Object.keys(checksObj)) {
        if (normalizeSlotKey(k) === nk && k !== nk) delete checksObj[k];
      }
      if (entry) checksObj[nk] = entry; else delete checksObj[nk];
      meta.attendance_checks = checksObj;
      let syncedBilling = false;
      let archivedSkipped = false;
      if (meta.is_forecast === false) {
        archivedSkipped = true;
      } else if (Array.isArray(meta.records)) {
        let matched = false;
        const nextRecords = meta.records.map(r => {
          if (makeScheduleSlotKey(r) === nk) {
            matched = true;
            return applyAttendanceToRecord(r, entry, nk);
          }
          return r;
        });
        if (matched) {
          meta.records = nextRecords;
          Object.assign(meta, recomputeBillingMetaFromRecords(nextRecords, ym));
          syncedBilling = true;
        }
      }
      if (meta.feedback_audit && typeof meta.feedback_audit === 'object' && Array.isArray(index)) {
        const summary = auditScheduleFeedback(Array.isArray(meta.records) ? meta.records : [], index, {yearMonth: ym, attendanceChecks: checksObj});
        meta.feedback_audit = {
          ...meta.feedback_audit,
          missing_rows: summary.missing_rows,
          missing_hours: summary.missing_hours,
          exempt_rows: summary.exempt_rows,
          by_date: summary.missing_by_day,
          missing_by_day: summary.missing_by_day,
          missing: summary.missing_items,
          missing_items: summary.missing_items,
          unverified_attendance_rows: summary.unverified_attendance_rows,
          unverified_attendance_by_day: summary.unverified_attendance_by_day,
          unverified_attendance_items: summary.unverified_attendance_items,
          pending_rows: summary.pending_rows,
          pending_by_day: summary.pending_by_day,
        };
      }
      return {meta, syncedBilling, archivedSkipped};
    };

    let syncedBilling = false, archivedSkipped = false, cloudError = '';
    const cachedRow = billingMonthsCache?.get(ym);
    if (cachedRow && cachedRow.meta && typeof cachedRow.meta === 'object') {
      const applied = applyToMeta(cachedRow.meta);
      cachedRow.meta = applied.meta;
      syncedBilling = applied.syncedBilling;
      archivedSkipped = applied.archivedSkipped;
    }

    if (mode === 'cloud' && client() && activeOwner) {
      try {
        const {data} = await client().from('wayon_billing_months').select('id,meta').eq('year_month', ym).maybeSingle();
        if (data?.id) {
          const applied = applyToMeta(data.meta);
          syncedBilling = applied.syncedBilling;
          archivedSkipped = applied.archivedSkipped;
          const upd = await client().from('wayon_billing_months').update({meta: applied.meta, verified_at: new Date().toISOString()}).eq('id', data.id);
          if (upd?.error) throw upd.error;
          if (billingMonthsCache?.has(ym)) billingMonthsCache.get(ym).meta = applied.meta;
          if (syncedBilling) {
            try { void globalThis.wayonLedger?.loadAcademic?.({force: true}); } catch {}
          }
        }
      } catch (e) {
        cloudError = String(e?.message || e || '同步失败');
      }
    }
    return {syncedBilling, archivedSkipped, cloudError, entry};
  }
  function getExemptSetForYm(ym) {
    const merged = new Set();
    readLocalExempt(ym).forEach(k => { const nk = normalizeSlotKey(k); if (nk) merged.add(nk); });
    const row = billingMonthsCache?.get(ym);
    const cloudKeys = row?.meta?.feedback_exempt_keys;
    if (Array.isArray(cloudKeys)) cloudKeys.forEach(k => { const nk = normalizeSlotKey(k); if (nk) merged.add(nk); });
    return merged;
  }
  const isSlotExempt = (ym, slotKey) => Boolean(slotKey && isAuditEffectiveYm(ym) && getExemptSetForYm(ym).has(normalizeSlotKey(slotKey)));
  async function setSlotExempt(ym, slotKey, exempt) {
    const nk = normalizeSlotKey(slotKey);
    if (!ym || !nk) return;
    const next = getExemptSetForYm(ym);
    if (exempt) next.add(nk); else next.delete(nk);
    writeLocalExempt(ym, next);
    const row = billingMonthsCache?.get(ym);
    if (row && row.meta && typeof row.meta === 'object') {
      row.meta.feedback_exempt_keys = [...next];
    }
    if (mode === 'cloud' && client() && activeOwner) {
      try {
        const {data} = await client().from('wayon_billing_months').select('id,meta').eq('year_month', ym).maybeSingle();
        if (data?.id) {
          const meta = (data.meta && typeof data.meta === 'object') ? {...data.meta} : {};
          meta.feedback_exempt_keys = [...next];
          if (meta.feedback_audit && typeof meta.feedback_audit === 'object' && index) {
            const summary = auditScheduleFeedback(Array.isArray(meta.records) ? meta.records : [], index, {yearMonth: ym, exemptKeys: [...next]});
            meta.feedback_audit = {
              ...meta.feedback_audit,
              missing_rows: summary.missing_rows,
              missing_hours: summary.missing_hours,
              exempt_rows: summary.exempt_rows,
              by_date: summary.missing_by_day,
              missing_by_day: summary.missing_by_day,
              missing: summary.missing_items,
              missing_items: summary.missing_items,
              unverified_attendance_rows: summary.unverified_attendance_rows,
              unverified_attendance_by_day: summary.unverified_attendance_by_day,
              unverified_attendance_items: summary.unverified_attendance_items,
              pending_rows: summary.pending_rows,
              pending_by_day: summary.pending_by_day,
            };
          }
          await client().from('wayon_billing_months').update({meta}).eq('id', data.id);
          if (billingMonthsCache?.has(ym)) billingMonthsCache.get(ym).meta = meta;
        }
      } catch {}
    }
    void updateBadge();
  }
  async function loadBillingSchedules(force = false) {
    if (billingMonthsCache && !force) return billingMonthsCache;
    if (billingMonthsLoading && !force) return billingMonthsLoading;
    if (mode !== 'cloud' || !client()) {
      if (!billingMonthsCache) billingMonthsCache = new Map();
      return billingMonthsCache;
    }
    billingMonthsLoading = (async () => {
      const map = new Map();
      let ok = false;
      try {
        const {data} = await cloudRetry(async () => { const res = await client().from('wayon_billing_months').select('year_month,title,meta,verified_at').gte('year_month', FEEDBACK_AUDIT_EFFECTIVE_YM).order('year_month', {ascending: false}); if (res?.error) throw res.error; return res || {}; });
        if (Array.isArray(data)) {
          ok = true;
          data.forEach(r => { if (r?.year_month) map.set(String(r.year_month), r); });
        }
      } catch {}
      if (ok || !billingMonthsCache) billingMonthsCache = map;
      billingMonthsLoading = null;
      return billingMonthsCache;
    })();
    return billingMonthsLoading;
  }
  const personAliasSet = raw => {
    const s = new Set();
    const base = plainName(raw);
    if (!base) return s;
    expandPersonAliases(base).forEach(a => s.add(a.toLowerCase()));
    parts(base).forEach(p => { s.add(p.toLowerCase()); expandPersonAliases(p).forEach(a => s.add(a.toLowerCase())); });
    return s;
  };
  const personAliasMatch = (a, b) => {
    if (samePerson(a, b)) return true;
    const sa = personAliasSet(a), sb = personAliasSet(b);
    for (const x of sa) { if (sb.has(x)) return true; }
    return false;
  };
  const groupAliasMatch = (a, b) => {
    const xa = parts(a), xb = parts(b);
    if (!xa.length || !xb.length || xa.length !== xb.length) return false;
    const pool = [...xb];
    return xa.every(p => {
      const idx = pool.findIndex(q => personAliasMatch(p, q));
      if (idx < 0) return false;
      pool.splice(idx, 1);
      return true;
    });
  };
  const groupSubsetAliasMatch = (subRaw, groupRaw) => {
    const xs = parts(subRaw), xg = parts(groupRaw);
    if (!xs.length || !xg.length || xs.length > xg.length) return false;
    const pool = [...xg];
    return xs.every(p => {
      const idx = pool.findIndex(q => personAliasMatch(p, q));
      if (idx < 0) return false;
      pool.splice(idx, 1);
      return true;
    });
  };
  const isMathText = raw => /数学|math/i.test(String(raw || ''));
  const courseSubtrack = raw => {
    const s = String(raw || '').trim();
    if (!s) return '';
    if (isMathText(s)) return '数学';
    if (/读写/.test(s)) return '读写';
    if (/听力|listening|听说/i.test(s)) return '听力';
    if (/阅读|reading/i.test(s)) return '阅读';
    if (/语法|grammar/i.test(s)) return '语法';
    if (/写作|writing/i.test(s)) return '写作';
    if (/口语|speaking/i.test(s)) return '口语';
    return '';
  };
  const lessonIsMath = l => baseSubjectOf(l?.subject) === '数学' || isMathText(l?.title) || isMathText(l?.saas_course_tag);
  const lessonConflictsWithMath = (schedSubj, courseRaw, l) => {
    const schedMath = baseSubjectOf(schedSubj) === '数学' || isMathText(courseRaw);
    const lMath = lessonIsMath(l);
    if (schedMath && !lMath) {
      if (baseSubjectOf(l?.subject) === '其他' && !l?.saas_course_tag && !/SAT|阅读|语法|词汇|生词|写作|听力|口语/i.test(String(l?.title || ''))) {
        return false;
      }
      return true;
    }
    if (lMath && !schedMath) return true;
    return false;
  };
  const auditSubjectCompatible = (schedSubj, courseRaw, lessonSubjRaw, lessonTitle, lessonCourseTag = '') => {
    const ss = baseSubjectOf(schedSubj);
    const ls = baseSubjectOf(lessonSubjRaw);
    const schedMath = ss === '数学' || isMathText(courseRaw);
    const lMath = ls === '数学' || isMathText(lessonTitle) || isMathText(lessonCourseTag);
    if (schedMath || lMath) return schedMath && lMath;
    if (ls === ss) return true;
    if (((ss === '阅读' || ss === '语法') && ls === 'SAT') || (ss === 'SAT' && (ls === '阅读' || ls === '语法'))) return true;
    if (ss === '读写' && (ls === '阅读' || ls === '写作')) return true;
    if ((ss === '阅读' || ss === '写作') && (ls === '读写' || /读写/.test(String(lessonTitle || '')))) return true;
    if (/听说/.test(String(courseRaw || '')) && (ls === '听力' || ls === '口语')) return true;
    return false;
  };
  const isUmbrellaCourse = (schedSubj, courseRaw) => {
    if (baseSubjectOf(schedSubj) === '数学' || isMathText(courseRaw)) return false;
    return schedSubj === '其他' || schedSubj === '托福' || schedSubj === 'SAT' || schedSubj === '校内'
      || /^(?:雅思|托福|新托福|SAT|ACT|MAP|课程)?(?:[-\s]*(?:一对一|1对1|1\s*v\s*1|班课|课程|强化|基础|冲刺))*$/i.test(String(courseRaw || '').trim());
  };
  function auditScheduleFeedback(records, lessons, opts = {}) {
    const ym = String(opts.yearMonth || (Array.isArray(records) && records[0]?.date ? String(records[0].date).slice(0, 7) : '') || '');
    if (!isAuditEffectiveYm(ym)) {
      return {effective: false, year_month: ym, scheduled_rows: 0, matched_rows: 0, exempt_rows: 0, missing_rows: 0, missing_hours: 0, missing_by_day: {}, missing_items: [], exempt_items: [], unverified_attendance_rows: 0, unverified_attendance_by_day: {}, unverified_attendance_items: [], pending_rows: 0, pending_by_day: {}};
    }
    const refDay = opts.refDay || today();
    const nowHHMM = opts.nowHHMM || new Date().toLocaleTimeString('en-GB', {timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit'});
    const onlyCompleted = opts.onlyCompleted !== false;
    const exemptSet = new Set((Array.isArray(opts.exemptKeys) ? opts.exemptKeys : [...getExemptSetForYm(ym)]).map(normalizeSlotKey).filter(Boolean));
    const attMap = new Map();
    if (opts.attendanceChecks && typeof opts.attendanceChecks === 'object') {
      const entries = opts.attendanceChecks instanceof Map ? [...opts.attendanceChecks.entries()] : Object.entries(opts.attendanceChecks);
      entries.forEach(([k, v]) => { const nk = normalizeSlotKey(k); if (nk && v && typeof v === 'object') attMap.set(nk, v); });
    } else {
      getAttendanceMapForYm(ym).forEach((v, k) => attMap.set(k, v));
    }
    const byDayLessons = new Map();
    (Array.isArray(lessons) ? lessons : []).forEach((l, idx) => {
      const d = String(l?.lesson_date || '');
      if (!d.startsWith(ym) || !isAuditEffectiveDay(d)) return;
      if (!byDayLessons.has(d)) byDayLessons.set(d, []);
      byDayLessons.get(d).push({...l, _idx: idx});
    });
    const activeRows = [];
    (Array.isArray(records) ? records : []).forEach(r => {
      const d = String(r?.date || '').trim();
      if (!d.startsWith(ym) || !isAuditEffectiveDay(d)) return;
      if (/取消|已取消|请假取消/.test(String(r?.status || ''))) return;
      const end = sessionEnd(r?.time || '');
      if (onlyCompleted) {
        if (d > refDay) return;
        if (d === refDay && end && end > nowHHMM) return;
      }
      const slotKey = makeScheduleSlotKey(r);
      const attEntry = attMap.get(slotKey);
      if (attEntry && Number(attEntry.actual_count) <= 0) return;
      const who = plainName(r?.scheduled_student || r?.student || stripCourseSuffix(r?.subject || '') || r?.subject || '');
      const course = String(r?.kind || r?.course || r?.subject || '').trim();
      const schedSubj = baseSubjectOf(course);
      const scheduledCount = sessionScheduledCount({who, scheduled_count: r?.scheduled_count, count: r?.count});
      const recSidRaw = r?.saas_schedule_id ?? r?.schedule_id;
      const saasScheduleId = recSidRaw != null && String(recSidRaw).trim() !== '' ? String(recSidRaw).trim() : '';
      activeRows.push({
        raw: r, date: d, time: String(r?.time || '').trim(), span: normSpan(r?.time || ''),
        who, course, schedSubj, teacher: plainName(r?.teacher || ''), saasScheduleId,
        hours: Number(r?.original_hours || r?.hours) > 0 ? Number(r.original_hours || r.hours) : 2,
        slotKey, scheduledCount, isGroup: scheduledCount >= 2 || parts(who).length >= 2
      });
    });
    activeRows.sort((a, b) => (a.date + ' ' + a.time).localeCompare(b.date + ' ' + b.time));
    const usedLessonIds = new Set();
    const matchedIdx = new Set();
    const exemptItems = [];
    const sidOf = l => (l?.saas_schedule_id != null && String(l.saas_schedule_id).trim() !== '' ? String(l.saas_schedule_id).trim() : '');
    const sidConflicts = (row, l) => Boolean(row.saasScheduleId && sidOf(l) && row.saasScheduleId !== sidOf(l));
    activeRows.forEach((row, i) => {
      if (exemptSet.has(row.slotKey)) {
        matchedIdx.add(i);
        exemptItems.push({date: row.date, time: row.time, student: row.who, subject: row.schedSubj, course: row.course, teacher: row.teacher, hours: row.hours, slot_key: row.slotKey});
      }
    });
    // Pass 0: exact saas_schedule_id binding
    activeRows.forEach((row, i) => {
      if (matchedIdx.has(i) || !row.saasScheduleId) return;
      const pool = (byDayLessons.get(row.date) || []).filter(l => !usedLessonIds.has(l.id ?? l._idx));
      const sidHits = pool.filter(l => sidOf(l) === row.saasScheduleId && (groupAliasMatch(row.who, l.learner) || groupSubsetAliasMatch(l.learner, row.who)));
      if (sidHits.length > 0) {
        sidHits.forEach(h => usedLessonIds.add(h.id ?? h._idx));
        matchedIdx.add(i);
      }
    });
    // Pass 1a: exact time span + student/group + compatible/umbrella subject
    activeRows.forEach((row, i) => {
      if (matchedIdx.has(i) || !row.span) return;
      const pool = (byDayLessons.get(row.date) || []).filter(l => !usedLessonIds.has(l.id ?? l._idx) && !sidConflicts(row, l) && !lessonConflictsWithMath(row.schedSubj, row.course, l));
      const hit = pool.find(l => normSpan(l.title) === row.span && groupAliasMatch(row.who, l.learner) && (auditSubjectCompatible(row.schedSubj, row.course, l.subject, l.title, l.saas_course_tag) || isUmbrellaCourse(row.schedSubj, row.course)));
      if (hit) { usedLessonIds.add(hit.id ?? hit._idx); matchedIdx.add(i); }
    });
    // Pass 1b: exact time span + student/group (parity with collected() & billing_feedback_audit.py when teacher swapped subject on that slot)
    activeRows.forEach((row, i) => {
      if (matchedIdx.has(i) || !row.span) return;
      const pool = (byDayLessons.get(row.date) || []).filter(l => !usedLessonIds.has(l.id ?? l._idx) && !sidConflicts(row, l));
      const hit = pool.find(l => normSpan(l.title) === row.span && groupAliasMatch(row.who, l.learner));
      if (hit) { usedLessonIds.add(hit.id ?? hit._idx); matchedIdx.add(i); }
    });
    // Pass 2: student/group + compatible subject
    activeRows.forEach((row, i) => {
      if (matchedIdx.has(i)) return;
      const pool = (byDayLessons.get(row.date) || []).filter(l => !usedLessonIds.has(l.id ?? l._idx) && !sidConflicts(row, l) && !lessonConflictsWithMath(row.schedSubj, row.course, l));
      const hit = pool.find(l => groupAliasMatch(row.who, l.learner) && auditSubjectCompatible(row.schedSubj, row.course, l.subject, l.title, l.saas_course_tag));
      if (hit) { usedLessonIds.add(hit.id ?? hit._idx); matchedIdx.add(i); }
    });
    // Pass 3: student/group + umbrella course or generic feedback subject
    activeRows.forEach((row, i) => {
      if (matchedIdx.has(i)) return;
      const pool = (byDayLessons.get(row.date) || []).filter(l => !usedLessonIds.has(l.id ?? l._idx) && !sidConflicts(row, l) && !lessonConflictsWithMath(row.schedSubj, row.course, l));
      const hit = pool.find(l => groupAliasMatch(row.who, l.learner) && (isUmbrellaCourse(row.schedSubj, row.course) || baseSubjectOf(l.subject) === '其他'));
      if (hit) { usedLessonIds.add(hit.id ?? hit._idx); matchedIdx.add(i); }
    });
    // Pass 4: multi-student class matched against individual or present-subset student feedback folders on the same day
    activeRows.forEach((row, i) => {
      if (matchedIdx.has(i)) return;
      const members = parts(row.who);
      if (members.length < 2) return;
      const pool = (byDayLessons.get(row.date) || []).filter(l => !usedLessonIds.has(l.id ?? l._idx) && !sidConflicts(row, l) && !lessonConflictsWithMath(row.schedSubj, row.course, l));
      const subsetHits = pool.filter(l => {
        if (!groupSubsetAliasMatch(l.learner, row.who)) return false;
        const lSpan = normSpan(l.title);
        if (row.span && lSpan) return lSpan === row.span;
        return auditSubjectCompatible(row.schedSubj, row.course, l.subject, l.title, l.saas_course_tag) || isUmbrellaCourse(row.schedSubj, row.course) || baseSubjectOf(l.subject) === '其他';
      });
      if (subsetHits.length > 0) {
        subsetHits.forEach(h => usedLessonIds.add(h.id ?? h._idx));
        matchedIdx.add(i);
      }
    });
    const missingItems = [];
    const missingByDay = {};
    const unverifiedAttItems = [];
    const unverifiedAttByDay = {};
    const pendingByDay = {};
    let missingHours = 0;
    let pendingRows = 0;
    activeRows.forEach((row, i) => {
      const missingFb = !matchedIdx.has(i);
      const missingAtt = row.isGroup && !attMap.has(row.slotKey);
      if (missingFb) {
        missingItems.push({
          date: row.date, time: row.time, student: row.who, subject: row.schedSubj,
          course: row.course, teacher: row.teacher, hours: row.hours, slot_key: row.slotKey,
          scheduled_count: row.scheduledCount
        });
        missingByDay[row.date] = (missingByDay[row.date] || 0) + 1;
        missingHours += row.hours;
      }
      if (missingAtt) {
        unverifiedAttItems.push({
          date: row.date, time: row.time, student: row.who, subject: row.schedSubj,
          course: row.course, teacher: row.teacher, hours: row.hours, slot_key: row.slotKey,
          scheduled_count: row.scheduledCount
        });
        unverifiedAttByDay[row.date] = (unverifiedAttByDay[row.date] || 0) + 1;
      }
      if (missingFb || missingAtt) {
        pendingRows += 1;
        pendingByDay[row.date] = (pendingByDay[row.date] || 0) + 1;
      }
    });
    return {
      effective: true,
      year_month: ym,
      scheduled_rows: activeRows.length,
      matched_rows: matchedIdx.size - exemptItems.length,
      exempt_rows: exemptItems.length,
      missing_rows: missingItems.length,
      missing_hours: Math.round(missingHours * 100) / 100,
      missing_by_day: missingByDay,
      missing_items: missingItems,
      exempt_items: exemptItems,
      unverified_attendance_rows: unverifiedAttItems.length,
      unverified_attendance_by_day: unverifiedAttByDay,
      unverified_attendance_items: unverifiedAttItems,
      pending_rows: pendingRows,
      pending_by_day: pendingByDay
    };
  }
  function monthScheduleRecords(ym) {
    if (!isAuditEffectiveYm(ym)) return [];
    const out = [];
    const coveredDays = new Set();
    const row = billingMonthsCache?.get(ym);
    const cloudRecs = Array.isArray(row?.meta?.records) ? row.meta.records : [];
    cloudRecs.forEach(r => {
      if (r?.date && String(r.date).startsWith(ym)) {
        out.push(r);
        coveredDays.add(String(r.date));
      }
    });
    let localSess = {};
    try { localSess = DATA._sess || {}; } catch {}
    Object.keys(localSess).forEach(d => {
      if (!d.startsWith(ym) || coveredDays.has(d)) return;
      (localSess[d] || []).forEach(s => {
        out.push({date: d, student: plainName(s[0]), time: s[1] || '', subject: s[2] || '', kind: s[2] || '', teacher: s[3] || '', location: s[4] || ''});
      });
    });
    return out;
  }
  function getMonthAuditSummary(ym, overrideRecords = null) {
    if (!isAuditEffectiveYm(ym)) return {ready: true, effective: false, year_month: ym, missing_rows: 0, missing_hours: 0, missing_by_day: {}, missing_items: [], exempt_rows: 0, unverified_attendance_rows: 0, unverified_attendance_by_day: {}, unverified_attendance_items: [], pending_rows: 0, pending_by_day: {}};
    if (!Array.isArray(index)) return {ready: false, effective: true, year_month: ym, missing_rows: 0, missing_hours: 0, missing_by_day: {}, missing_items: [], exempt_rows: 0, unverified_attendance_rows: 0, unverified_attendance_by_day: {}, unverified_attendance_items: [], pending_rows: 0, pending_by_day: {}};
    const recs = Array.isArray(overrideRecords) ? overrideRecords : monthScheduleRecords(ym);
    const res = auditScheduleFeedback(recs, index, {yearMonth: ym, onlyCompleted: true});
    return {...res, ready: true};
  }

  const stateWarnText = () => ({signedout: '未登录', none: '离线'}[mode] || '离线');
  function sessionsFor(day) {
    const ym = String(day || '').slice(0, 7);
    const row = billingMonthsCache?.get(ym);
    const cloudRecs = Array.isArray(row?.meta?.records) ? row.meta.records.filter(r => r?.date === day && !/取消|已取消|请假取消/.test(String(r?.status || ''))) : [];
    const cloudByKey = new Map();
    cloudRecs.forEach(r => {
      const k = makeScheduleSlotKey(r);
      if (k && !cloudByKey.has(k)) cloudByKey.set(k, r);
    });
    let all = {}; try { all = DATA._sess || {}; } catch {}
    const direct = all[day] || [];
    const dedupSessions = list => {
      const seen = new Set();
      return list.filter(item => {
        const k = item.slotKey || [day, item.time, item.teacher, item.who, item.course].join('|');
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    };
    if (direct.length) {
      return dedupSessions(direct.map(s => {
        const item = {who: plainName(s[0]), time: s[1] || '', course: s[2] || '', teacher: s[3] || '', way: s[4] || ''};
        item.slotKey = makeScheduleSlotKey({date: day, student: item.who, time: item.time, kind: item.course, teacher: item.teacher});
        const matchedRec = cloudByKey.get(item.slotKey);
        if (matchedRec) {
          item.scheduledWho = plainName(matchedRec.scheduled_student || matchedRec.student || item.who);
          item.scheduledCount = sessionScheduledCount({who: item.scheduledWho, scheduled_count: matchedRec.scheduled_count, count: matchedRec.count});
          if (matchedRec.saas_schedule_id != null || matchedRec.schedule_id != null) {
            item.saas_schedule_id = matchedRec.saas_schedule_id ?? matchedRec.schedule_id;
          }
        } else {
          item.scheduledWho = item.who;
          item.scheduledCount = sessionScheduledCount({who: item.who, count: s[5]});
        }
        return item;
      }));
    }
    return dedupSessions(cloudRecs.map(r => {
      const scheduledWho = plainName(r.scheduled_student || r.student || stripCourseSuffix(r.subject || '') || r.subject || '');
      const course = String(r.kind || r.subject || '').trim();
      const teacher = plainName(r.teacher || '');
      const way = /线上/.test(String(r.location || '')) ? '线上' : '线下';
      const scheduledCount = sessionScheduledCount({who: scheduledWho, scheduled_count: r.scheduled_count, count: r.count});
      const out = {who: scheduledWho, scheduledWho, scheduledCount, time: String(r.time || '').trim(), course, teacher, way, slotKey: makeScheduleSlotKey(r)};
      if (r.saas_schedule_id != null || r.schedule_id != null) out.saas_schedule_id = r.saas_schedule_id ?? r.schedule_id;
      return out;
    }));
  }
  async function renderPanel() {
    if (!root) return;
    if (view === 'vocab') view = 'today';
    const seq = ++panelRenderSeq;
    const wasSearchFocused = !!(document.activeElement && root.contains?.(document.activeElement) && document.activeElement.type === 'search');
    root.textContent = '';
    const head = make('div', 'fb-head fb-topbar');
    const tabs = make('div', 'fb-tabs');
    const topTabTips = {today: '查看今日班课人数核实与课堂反馈收集进度', all: '按学生查看历史课堂反馈'};
    [['today', '今日考勤'], ['all', '全部反馈']].forEach(([k, label]) => {
      const b = btn(view === k ? 'on' : '', label, () => {
        if (view !== k) learnerQuery = '';
        calOpen = false; view = k; learnerOpen = null; renderPanel();
      }, undefined, topTabTips[k]);
      tabs.append(b);
    });
    if (!learnerOpen) {
      head.append(tabs);
    } else {
      head.append(
        iconBtn('fb-back-btn', SVG_ICON.back, () => { learnerOpen = null; renderPanel(); }, '返回学生列表', '返回学生列表'),
        make('span', 'fb-learner-name', formatLearnerDisplay(learnerOpen))
      );
    }
    root.append(head);
    const loadingCard = (!index || mode === 'pending') ? make('div', 'fb-card fb-meta', '加载中…') : null;
    if (loadingCard) root.append(loadingCard);
    await ready();
    if (seq !== panelRenderSeq || !root) return;
    if (mode !== 'cloud' && mode !== 'preview') {
      loadingCard?.remove();
      head.textContent = '';
      head.append(tabs, make('span', 'fb-pill todo', stateWarnText()));
      root.append(make('div', 'fb-card fb-meta', '请先登录工作台'));
      return;
    }
    try {
      await Promise.all([lessonIndex(), loadBillingSchedules()]);
    } catch (e) {
      loadingCard?.remove();
      if (seq === panelRenderSeq && root) {
        const errCard = make('div', 'fb-card fb-row');
        errCard.style.justifyContent = 'space-between';
        errCard.append(make('span', 'fb-meta', '读取失败：' + (e.message || e)), btn('fb-btn', '重试', () => { void Promise.all([lessonIndex(true), loadBillingSchedules(true)]).catch(() => {}); renderPanel(); }, '重新加载', '重新加载'));
        root.append(errCard);
      }
      return;
    }
    loadingCard?.remove();
    if (seq !== panelRenderSeq || !root) return;
    if (view === 'today') renderToday(head);
    else if (learnerOpen) renderLearner(learnerOpen, head);
    else renderLearners(wasSearchFocused, head);
    void updateBadge();
  }
  function getLibraryStudents() {
    const day = curDay();
    const seen = new Set();
    const primary = [];
    const others = [];
    const add = (raw, bucket) => {
      for (const seg of String(raw || '').split(LEARNER_SPLIT_RE)) {
        const name = displayStudent(seg);
        if (!name) continue;
        const k = normSearch(name);
        if (!k || seen.has(k)) continue;
        seen.add(k);
        bucket.push(name);
      }
    };
    const data = pageData();
    for (const r of (data?.[day] || [])) add(Array.isArray(r) ? r[0] : r?.student, primary);
    for (const s of (data?._sess?.[day] || [])) add(Array.isArray(s) ? s[0] : s?.student, primary);
    try {
      for (const st of (extraQuizStudents(day) || [])) add(st?.name || st, primary);
    } catch {}
    for (const l of allLearners()) {
      const mems = parts(l);
      if (mems.length === 1) add(mems[0], others);
      else mems.forEach(m => add(m, others));
    }
    others.sort((a, b) => a.localeCompare(b, 'zh'));
    return [...primary, ...others];
  }
  async function renderLibraryPanel() {
    if (!libraryRoot) return;
    const seq = ++libraryRenderSeq;
    const wasSearchFocused = !!(document.activeElement && libraryRoot.contains?.(document.activeElement) && document.activeElement.type === 'search');
    libraryRoot.textContent = '';
    const head = make('div', 'fb-head fb-topbar');
    const tabs = make('div', 'fb-tabs');
    const libTabTips = {
      vocab: '查看学生随课生词与写作造句题',
      passages: '浏览 150 篇托福晨读美文并派发给学生',
      ielts: '个人雅思阅读题库：二刷做题、左右分栏拖动与错题分析',
      speaking: '雅思实考口语当季话题卡：按 Part 1 / Part 2&3 分类，含 6.5/8.0 双档标准范文、计时模拟、朗读与串题笔记',
      supplements: '轻量化补充抽查与默写卷库：一键打印学生卷、乱序重测与答案速查',
    };
    [['vocab', '随课背诵'], ['passages', '美文'], ['ielts', '题库'], ['speaking', '口语'], ['supplements', '补充']].forEach(([k, label]) => {
      const b = btnSpan(libraryView === k ? 'on' : '', label, () => {
        if (libraryView !== k) vocabQuery = '';
        libraryView = k;
        vocabGroupOpen = null;
        void renderLibraryPanel();
      }, undefined, libTabTips[k]);
      b.dataset.libTab = k;
      tabs.append(b);
    });
    if (libraryView === 'vocab' && vocabGroupOpen) {
      head.append(
        iconBtn('fb-back-btn', SVG_ICON.back, () => { vocabGroupOpen = null; void renderLibraryPanel(); }, '返回随课背诵', '随课背诵总览'),
        make('span', 'fb-learner-name', formatLearnerDisplay(vocabGroupOpen))
      );
    } else {
      head.append(tabs);
    }
    libraryRoot.append(head);

    if (libraryView === 'supplements') {
      const topbarRight = make('div', 'fb-topbar-right fb-search-group');
      head.append(topbarRight);
      const body = make('div', 'lib-supplements-body');
      libraryRoot.append(body);
      const spApi = globalThis.wayonSupplements;
      if (typeof spApi?.renderLibrarySupplements === 'function') {
        spApi.renderLibrarySupplements(body, topbarRight);
      } else {
        body.append(make('div', 'fb-card fb-meta', '补充抽查模块加载中，请稍候刷新重试'));
      }
      return;
    }

    if (libraryView === 'speaking') {
      const topbarRight = make('div', 'fb-topbar-right fb-search-group');
      head.append(topbarRight);
      const body = make('div', 'lib-speaking-body');
      libraryRoot.append(body);
      const isApi = globalThis.wayonIeltsSpeaking;
      if (typeof isApi?.renderLibrarySpeaking === 'function') {
        isApi.renderLibrarySpeaking(body, topbarRight);
      } else {
        body.append(make('div', 'fb-card fb-meta', '雅思口语题库模块加载中，请稍候刷新重试'));
      }
      return;
    }

    if (libraryView === 'ielts') {
      const topbarRight = make('div', 'fb-topbar-right fb-search-group');
      head.append(topbarRight);
      const body = make('div', 'lib-ielts-body');
      libraryRoot.append(body);
      const irApi = globalThis.wayonIeltsReading;
      if (typeof irApi?.renderLibraryBank === 'function') {
        irApi.renderLibraryBank(body, topbarRight);
      } else {
        body.append(make('div', 'fb-card fb-meta', '雅思阅读题库模块加载中，请稍候刷新重试'));
      }
      return;
    }

    if (libraryView === 'passages') {
      const topbarRight = make('div', 'fb-topbar-right fb-search-group');
      head.append(topbarRight);
      const body = make('div', 'lib-passages-body');
      libraryRoot.append(body);
      void ready().then(() => (mode === 'cloud' || mode === 'preview') ? lessonIndex().catch(() => {}) : null);
      const mrApi = globalThis.wayonMorningReading;
      if (typeof mrApi?.renderLibraryPassages === 'function') {
        mrApi.renderLibraryPassages(body, topbarRight, {
          getStudents: getLibraryStudents,
          day: curDay(),
          onAssigned: () => {
            decorateQuiz();
            syncExtraQuizCards();
            document.querySelectorAll('.vq').forEach(v => {
              if (!v.dataset.student || isTypingInVq(v)) return;
              const paste = v.querySelector('.vq-paste textarea');
              if (paste && paste.value && paste.value.trim()) return;
              void fillLists(v, v.dataset.student);
            });
          },
        });
      } else {
        body.append(make('div', 'fb-card fb-meta', '晨读美文模块加载中，请稍候刷新重试'));
      }
      return;
    }

    const loadingCard = (!index || mode === 'pending') ? make('div', 'fb-card fb-meta', '加载中…') : null;
    if (loadingCard) libraryRoot.append(loadingCard);
    await ready();
    if (seq !== libraryRenderSeq || !libraryRoot) return;
    if (mode !== 'cloud' && mode !== 'preview') {
      loadingCard?.remove();
      head.textContent = '';
      head.append(tabs, make('span', 'fb-pill todo', stateWarnText()));
      libraryRoot.append(make('div', 'fb-card fb-meta', '请先登录工作台'));
      return;
    }
    try {
      await Promise.all([lessonIndex(), loadBillingSchedules()]);
    } catch (e) {
      loadingCard?.remove();
      if (seq === libraryRenderSeq && libraryRoot) {
        const errCard = make('div', 'fb-card fb-row');
        errCard.style.justifyContent = 'space-between';
        errCard.append(make('span', 'fb-meta', '读取失败：' + (e.message || e)), btnSpan('fb-btn', '重试', () => { void Promise.all([lessonIndex(true), loadBillingSchedules(true)]).catch(() => {}); void renderLibraryPanel(); }, '重新加载', '重新加载'));
        libraryRoot.append(errCard);
      }
      return;
    }
    loadingCard?.remove();
    if (seq !== libraryRenderSeq || !libraryRoot) return;
    await renderVocabCenter(head, wasSearchFocused, seq, libraryRoot);
  }
  function resolveLearner(who, learners) {
    const arr = Array.isArray(learners) ? learners : [];
    const exact = arr.find(l => keyOf(l) === keyOf(who)) || arr.find(l => sameGroup(l, who)) || arr.find(l => groupAliasMatch(l, who));
    if (exact) return canonicalLearner(exact, arr);
    return canonicalLearner(who, arr);   // only a folder with exactly these students; never a look-alike class
  }
  function collected(s, got, learners, allSessions = null) {
    const learner = resolveLearner(s.who, learners);
    const subject = subjectOf(s.course);
    const baseSubj = baseSubjectOf(s.course);
    const sSpan = normSpan(s.time);
    const sSid = s.saas_schedule_id != null && String(s.saas_schedule_id).trim() !== '' ? String(s.saas_schedule_id).trim() : '';
    const sidOf = l => (l?.saas_schedule_id != null && String(l.saas_schedule_id).trim() !== '' ? String(l.saas_schedule_id).trim() : '');
    const sidMatches = l => Boolean(sSid && sidOf(l) === sSid);
    const sidConflicts = l => Boolean(sSid && sidOf(l) && sidOf(l) !== sSid);
    const peers = Array.isArray(allSessions)
      ? allSessions.filter(p => resolveLearner(p.who, learners) === learner && baseSubjectOf(p.course) === baseSubj)
      : [s];
    const lessonOwnedByOtherPeer = (l, sess) => {
      const lSid = sidOf(l);
      const sessSid = sess.saas_schedule_id != null && String(sess.saas_schedule_id).trim() !== '' ? String(sess.saas_schedule_id).trim() : '';
      if (lSid && sessSid && lSid !== sessSid) return true;
      if (lSid && peers.length > 1 && peers.some(p => p !== sess && p.saas_schedule_id != null && String(p.saas_schedule_id).trim() === lSid)) return true;
      if (peers.length > 1) {
        const lTrack = courseSubtrack(l?.saas_course_tag);
        const pTrack = courseSubtrack(sess.course);
        if (lTrack && pTrack && lTrack !== pTrack && peers.some(p => courseSubtrack(p.course) === lTrack)) return true;
      }
      return false;
    };
    if (sSid) {
      const sidOwn = got.filter(l => sidMatches(l) && (l.learner === learner || groupAliasMatch(s.who, l.learner)));
      const sidSub = parts(s.who).length >= 2
        ? got.filter(l => sidMatches(l) && !sidOwn.includes(l) && groupSubsetAliasMatch(l.learner, s.who))
        : [];
      if (sidOwn.length || sidSub.length) return {learner, subject, done: [...sidOwn, ...sidSub]};
    }
    const own = got.filter(l => !sidConflicts(l) && (l.learner === learner || groupAliasMatch(s.who, l.learner)));
    const timed = sSpan ? own.filter(l => normSpan(l.title) === sSpan) : [];
    const untimed = own.filter(l => !normSpan(l.title) && !lessonConflictsWithMath(baseSubj, s.course, l) && !lessonOwnedByOtherPeer(l, s) && (subjectOf(l.subject) === subject || baseSubjectOf(l.subject) === baseSubj || auditSubjectCompatible(baseSubj, s.course, l.subject, l.title, l.saas_course_tag) || isUmbrellaCourse(baseSubj, s.course)));
    const rawSubsetFor = sess => {
      if (parts(sess.who).length < 2) return [];
      const sp = normSpan(sess.time);
      const sub = subjectOf(sess.course);
      const bSub = baseSubjectOf(sess.course);
      return got.filter(l => {
        if (own.includes(l) || !groupSubsetAliasMatch(l.learner, sess.who)) return false;
        if (lessonOwnedByOtherPeer(l, sess)) return false;
        const lSpan = normSpan(l.title);
        if (sp && lSpan) return lSpan === sp;
        if (lSpan) return false;
        if (lessonConflictsWithMath(bSub, sess.course, l)) return false;
        return subjectOf(l.subject) === sub || baseSubjectOf(l.subject) === bSub || auditSubjectCompatible(bSub, sess.course, l.subject, l.title, l.saas_course_tag) || isUmbrellaCourse(bSub, sess.course);
      });
    };
    const subsetFallback = () => {
      const mine = rawSubsetFor(s);
      if (!mine.length || peers.length <= 1) return mine;
      const myPeerIdx = peers.findIndex(p => p === s || (sSpan && normSpan(p.time) === sSpan));
      if (myPeerIdx <= 0) return mine;
      const claimed = new Set();
      for (let i = 0; i < myPeerIdx; i++) {
        const p = peers[i];
        const pSpan = normSpan(p.time);
        if (pSpan && own.some(l => normSpan(l.title) === pSpan)) continue;
        rawSubsetFor(p).forEach(l => claimed.add(l));
      }
      return mine.filter(l => !claimed.has(l));
    };
    if (peers.length <= 1) {
      const directDone = [...timed, ...untimed];
      return {learner, subject, done: directDone.length ? directDone : subsetFallback()};
    }
    if (timed.length) return {learner, subject, done: timed};
    const unmatched = peers.filter(p => { const sp = normSpan(p.time); return !sp || !own.some(l => normSpan(l.title) === sp); });
    const idx = unmatched.findIndex(p => p === s || (sSpan && normSpan(p.time) === sSpan));
    if (idx < 0 || idx >= untimed.length) return {learner, subject, done: subsetFallback()};
    return {learner, subject, done: idx === unmatched.length - 1 ? untimed.slice(idx) : [untimed[idx]]};
  }
  // Red count on the sidebar button: today's lessons that still need feedback or group-class headcount verification.
  let badgeBusy = false, badgePending = false, badgePendingForce = false, lastBadgeTodo = '';
  const sessionEnd = time => {
    const m = /[-–—~～至]\s*(\d{1,2}):(\d{2})/.exec(String(time || ''));
    return m ? m[1].padStart(2, '0') + ':' + m[2] : '';
  };
  async function updateBadge({force = false} = {}) {
    if (!document.getElementById('nav-feedback')) return;
    if (badgeBusy) { badgePending = true; badgePendingForce = badgePendingForce || Boolean(force); return; }
    badgeBusy = true;
    let n = 0;
    try {
      await ready();
      if (mode === 'cloud' || mode === 'preview') {
        const day = today(), ym = day.slice(0, 7);
        if (mode === 'cloud') await loadBillingSchedules(Boolean(force));
        const got = (await lessonIndex(Boolean(force && mode === 'cloud'))).filter(l => l.lesson_date === day), learners = allLearners(), sess = sessionsFor(day);
        n = sess.filter(s => {
          const isGrp = isGroupSession(s);
          const attChk = isGrp ? getAttendanceCheck(ym, s.slotKey) : null;
          const allAbsent = Boolean(isGrp && attChk && Number(attChk.actual_count) <= 0);
          const needsFb = !allAbsent && !isSlotExempt(ym, s.slotKey) && !collected(s, got, learners, sess).done.length;
          const needsAtt = isAuditEffectiveDay(day) && isGrp && !attChk;
          return needsFb || needsAtt;
        }).length;
      }
    } catch { n = 0; } finally { badgeBusy = false; }
    const text = n ? String(n) : '';
    lastBadgeTodo = text;
    const b = document.getElementById('nav-feedback');
    if (b && (b.dataset.todo || '') !== text) { if (text) b.dataset.todo = text; else delete b.dataset.todo; }
    if (badgePending) {
      const nextForce = badgePendingForce;
      badgePending = false; badgePendingForce = false;
      void updateBadge({force: nextForce});
    }
  }
  function buildAttendancePanel(info, existing, onClose) {
    const dayIso = info.lessonDate || info.date || collectDay || today();
    const ym = dayIso.slice(0, 7);
    const slotKey = normalizeSlotKey(info.slotKey || info.slot_key || makeScheduleSlotKey(info));
    const roster = sessionRoster(info);
    const scheduledCount = sessionScheduledCount(info);
    const presentSet = new Set(
      existing && Array.isArray(existing.present)
        ? existing.present
        : roster
    );
    let actualCount = existing && Number.isFinite(Number(existing.actual_count))
      ? Math.max(0, Math.min(20, Math.round(Number(existing.actual_count))))
      : (roster.length ? presentSet.size : scheduledCount);

    const panel = make('div', 'fb-att-panel');
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-label', '核实班课实到人数');

    const top = make('div', 'fb-att-top');
    const title = make('span', 'fb-att-title', `班课考勤核实（排课 1对${scheduledCount}）`);
    const summaryEl = make('span', 'fb-att-summary', '');
    top.append(title, summaryEl);
    panel.append(top);

    const countVal = make('span', 'fb-att-count-val', '');
    const minusBtn = btn('', '−', null, '减少实到人数', '减少实到人数');
    const plusBtn = btn('', '+', null, '增加实到人数', '增加实到人数');
    const saveBtn = btn('fb-btn pri', '', null, '确认实到人数');

    const syncUi = () => {
      const absentNames = roster.filter(n => !presentSet.has(n));
      const extra = roster.length ? Math.max(0, actualCount - presentSet.size) : 0;
      countVal.textContent = `${actualCount} 人`;
      minusBtn.disabled = actualCount <= 0;
      plusBtn.disabled = actualCount >= 20;
      const partsNote = [`实到 ${actualCount}/${scheduledCount} 人`];
      if (absentNames.length) partsNote.push(`缺席：${absentNames.join('、')}`);
      if (extra > 0) partsNote.push(`含临时 +${extra}`);
      if (actualCount === 0) partsNote.push('全员缺席（课时计 0）');
      summaryEl.textContent = partsNote.join(' · ');
      saveBtn.textContent = actualCount === scheduledCount && absentNames.length === 0
        ? `确认全到（${actualCount}人）`
        : `确认实到 ${actualCount} 人`;
    };

    if (roster.length) {
      const rosterRow = make('div', 'fb-att-roster');
      const supportsHas = (() => { try { return typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('selector(:has(*))'); } catch { return true; } })();
      roster.forEach(name => {
        const chip = make('label', 'fb-att-chip' + (presentSet.has(name) ? ' is-present' : ''));
        const cb = make('input', 'fb-att-cb');
        cb.type = 'checkbox';
        cb.checked = presentSet.has(name);
        cb.value = name;
        const nameEl = make('span', 'fb-att-name', name);
        const absEl = make('em', 'fb-att-absent', '缺');
        cb.onchange = () => {
          if (cb.checked) presentSet.add(name);
          else presentSet.delete(name);
          if (!supportsHas) chip.classList.toggle('is-present', cb.checked);
          else chip.classList.toggle('is-present', cb.checked);
          actualCount = presentSet.size;
          syncUi();
        };
        chip.append(cb, nameEl, absEl);
        rosterRow.append(chip);
      });
      panel.append(rosterRow);
    }

    const bar = make('div', 'fb-att-bar');
    const stepper = make('div', 'fb-att-stepper');
    minusBtn.onclick = e => { e.stopPropagation(); if (actualCount > 0) { actualCount -= 1; syncUi(); } };
    plusBtn.onclick = e => { e.stopPropagation(); if (actualCount < 20) { actualCount += 1; syncUi(); } };
    stepper.append(minusBtn, countVal, plusBtn);

    const noteInp = make('input', 'fb-att-note');
    noteInp.type = 'text';
    noteInp.maxLength = 120;
    noteInp.placeholder = '备注（选填，如请假/插班）';
    noteInp.value = existing?.note || '';
    noteInp.setAttribute('aria-label', '考勤备注');

    const actions = make('div', 'fb-att-actions');
    if (existing) {
      const clearBtn = btn('fb-btn', '清除核实', async e => {
        e.stopPropagation();
        clearBtn.disabled = true; saveBtn.disabled = true;
        const res = await saveAttendanceCheck(ym, slotKey, null);
        if (res.cloudError) flash('清除失败：' + res.cloudError, true);
        else flash(res.syncedBilling ? '已清除人数核实并恢复原排课人数' : '已清除人数核实');
        onClose?.();
        renderPanel();
        void updateBadge();
      }, '清除人数核实');
      actions.append(clearBtn);
    }
    const cancelBtn = btn('fb-btn', '取消', e => { e.stopPropagation(); onClose?.(); });
    saveBtn.onclick = async e => {
      e.stopPropagation();
      saveBtn.disabled = true;
      const present = roster.filter(n => presentSet.has(n));
      const absent = roster.filter(n => !presentSet.has(n));
      const res = await saveAttendanceCheck(ym, slotKey, {
        date: dayIso,
        time: info.time || '',
        teacher: info.teacher || '',
        scheduled_student: info.scheduledWho || info.student || info.who || info.learner || roster.join('&'),
        scheduled_count: scheduledCount,
        roster,
        present,
        absent,
        actual_count: actualCount,
        note: noteInp.value.trim(),
      });
      if (res.cloudError) {
        flash('云端保存失败，已暂存本机：' + res.cloudError, true);
      } else if (res.archivedSkipped) {
        flash(`已记录实到 ${actualCount}/${scheduledCount} 人（已归档月份不自动改写总表）`);
      } else if (res.syncedBilling) {
        flash(`已核实实到 ${actualCount}/${scheduledCount} 人，已同步教务课时`);
      } else {
        flash(`已核实实到 ${actualCount}/${scheduledCount} 人`);
      }
      onClose?.();
      renderPanel();
      void updateBadge();
    };
    actions.append(cancelBtn, saveBtn);
    bar.append(stepper, noteInp, actions);
    panel.append(bar);
    syncUi();
    return panel;
  }
  function makeAttendanceTriggerBtn(s, attCheck, onToggle) {
    const scheduledCount = sessionScheduledCount(s);
    const b = make('button', 'fb-att-btn ' + (!attCheck ? 'todo' : (attCheck.actual_count === scheduledCount && !(attCheck.absent?.length) ? 'ok' : 'changed')));
    b.type = 'button';
    b.setAttribute('aria-expanded', 'false');
    if (!attCheck) {
      const ico = make('span', '');
      ico.innerHTML = SVG_ICON.users;
      b.append(ico, document.createTextNode('核实人数'));
      b.setAttribute('aria-label', `核实班课人数（排课 1对${scheduledCount}）`);
      b.dataset.tip = b.title = `班课 1对${scheduledCount} · 点击核实实到人数并同步教务课时`;
    } else {
      const actual = Math.max(0, Math.round(Number(attCheck.actual_count ?? scheduledCount)));
      const absent = Array.isArray(attCheck.absent) ? attCheck.absent : [];
      const full = actual === scheduledCount && absent.length === 0;
      const label = full ? `✓ 实到 ${actual}人` : `✓ 实到 ${actual}/${scheduledCount}人`;
      b.append(document.createTextNode(label));
      const tipParts = [`已核实实到 ${actual}/${scheduledCount} 人`];
      if (Array.isArray(attCheck.present) && attCheck.present.length) tipParts.push(`到课：${attCheck.present.join('、')}`);
      if (absent.length) tipParts.push(`缺席：${absent.join('、')}`);
      if (attCheck.note) tipParts.push(`备注：${attCheck.note}`);
      tipParts.push('点击修改');
      b.setAttribute('aria-label', label);
      b.dataset.tip = b.title = tipParts.join(' · ');
    }
    b.onclick = e => {
      e.preventDefault();
      e.stopPropagation();
      onToggle(b);
    };
    return b;
  }
  function buildCalendarPopover(viewedDay, onClose) {
    const activeYm = calMonth || viewedDay.slice(0, 7);
    const audit = getMonthAuditSummary(activeYm);
    const auditByYm = new Map([[activeYm, audit]]);
    const auditForYm = ym => {
      if (!auditByYm.has(ym)) auditByYm.set(ym, getMonthAuditSummary(ym));
      return auditByYm.get(ym);
    };
    const pop = make('div', 'fb-cal-pop');
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', '选择考勤日期');
    const head = make('div', 'fb-cal-head');
    const [yrStr, moStr] = activeYm.split('-');
    head.append(make('span', 'fb-cal-title', `${Number(yrStr)}年${Number(moStr)}月`));
    const nav = make('div', 'fb-cal-nav');
    const prevBtn = btn('', '‹', e => { e.stopPropagation(); calMonth = shiftYm(activeYm, -1); renderPanel(); }, '上个月', '上个月');
    const nextBtn = btn('', '›', e => { e.stopPropagation(); calMonth = shiftYm(activeYm, 1); renderPanel(); }, '下个月', '下个月');
    nav.append(prevBtn, nextBtn);
    head.append(nav);
    pop.append(head);

    const wk = make('div', 'fb-cal-week');
    ['一', '二', '三', '四', '五', '六', '日'].forEach(w => wk.append(make('span', '', w)));
    pop.append(wk);

    const grid = make('div', 'fb-cal-grid');
    const firstDate = new Date(Date.UTC(Number(yrStr), Number(moStr) - 1, 1));
    const startOffset = (firstDate.getUTCDay() + 6) % 7; // Monday = 0
    const startCursor = new Date(Date.UTC(Number(yrStr), Number(moStr) - 1, 1 - startOffset));
    const todayStr = today();
    for (let i = 0; i < 42; i++) {
      const cellDt = new Date(startCursor.getTime() + i * 86400000);
      const iso = cellDt.toISOString().slice(0, 10);
      const inMonth = iso.slice(0, 7) === activeYm;
      const cell = make('button', 'fb-cal-day' + (inMonth ? '' : ' other') + (iso === todayStr ? ' is-today' : '') + (iso === viewedDay ? ' is-selected' : ''));
      cell.type = 'button';
      cell.dataset.date = iso;
      cell.append(make('span', '', String(cellDt.getUTCDate())));
      const dayAudit = inMonth ? audit : auditForYm(iso.slice(0, 7));
      const missFb = dayAudit.missing_by_day?.[iso] || 0;
      const missAtt = dayAudit.unverified_attendance_by_day?.[iso] || 0;
      const pendCnt = dayAudit.pending_by_day?.[iso] ?? missFb;
      if (pendCnt > 0 && isAuditEffectiveDay(iso)) {
        const dot = make('span', 'fb-cal-dot');
        dot.setAttribute('aria-hidden', 'true');
        cell.append(dot);
        const tips = [];
        if (missFb > 0) tips.push(`差 ${missFb} 节反馈`);
        if (missAtt > 0) tips.push(`${missAtt} 节班课待核人数`);
        cell.title = `${md(iso)} · ${tips.join(' · ') || ('差 ' + pendCnt + ' 节')}`;
      } else {
        cell.title = iso;
      }
      cell.onclick = e => {
        e.stopPropagation();
        collectDay = iso;
        calMonth = iso.slice(0, 7);
        calOpen = false;
        renderPanel();
      };
      grid.append(cell);
    }
    pop.append(grid);

    const foot = make('div', 'fb-cal-foot');
    const monthPend = audit.pending_rows ?? audit.missing_rows;
    if (!isAuditEffectiveYm(activeYm)) {
      foot.append(make('span', 'fb-cal-foot-note', '12月起标红点'));
    } else if (monthPend > 0) {
      const listBtn = make('button', 'fb-cal-foot-btn warn');
      listBtn.type = 'button';
      const dot = make('span', 'fb-pill-dot');
      listBtn.append(dot, document.createTextNode(`本月差 ${monthPend} 节`));
      listBtn.onclick = e => {
        e.stopPropagation();
        auditTargetYm = activeYm;
        auditChecklistOpen = true;
        calOpen = false;
        renderPanel();
      };
      foot.append(listBtn);
    } else {
      foot.append(make('span', 'fb-cal-foot-note ok', '✓ 本月已收齐'));
    }
    const todayBtn = btn('fb-cal-foot-btn', '今天', e => {
      e.stopPropagation();
      collectDay = today();
      calMonth = collectDay.slice(0, 7);
      calOpen = false;
      onClose?.();
      renderPanel();
    });
    foot.append(todayBtn);
    pop.append(foot);
    return pop;
  }
  function buildAuditChecklistCard(ym, audit) {
    const card = make('div', 'fb-card fb-audit-card');
    const head = make('div', 'fb-audit-head');
    const titleRow = make('div', 'fb-audit-title');
    const pendCount = audit.pending_rows ?? audit.missing_rows;
    const summaryBits = [];
    if (audit.missing_rows > 0) summaryBits.push(`缺反馈 ${audit.missing_rows} 节`);
    if (audit.unverified_attendance_rows > 0) summaryBits.push(`班课待核人数 ${audit.unverified_attendance_rows} 节`);
    const headingText = summaryBits.length
      ? `考勤待核对（${ym} · ${summaryBits.join(' · ')}）`
      : `考勤待核对（${ym} · 差 ${pendCount} 节）`;
    titleRow.append(make('span', 'fb-pill-dot'), document.createTextNode(headingText));
    const hideBtn = iconBtn('fb-audit-close', SVG_ICON.close, () => { auditChecklistOpen = false; renderPanel(); }, '收起核对清单', '收起');
    head.append(titleRow, hideBtn);
    card.append(head);

    const list = make('div', 'fb-audit-list');
    const learners = allLearners();
    if (audit.missing_items.length > 0) {
      if (audit.unverified_attendance_rows > 0) {
        list.append(make('div', 'fb-audit-subhead', `未收课堂反馈（${audit.missing_items.length} 节）`));
      }
      audit.missing_items.forEach(it => {
        const itemWrap = make('div', 'fb-audit-item');
        const row = make('div', 'fb-audit-row');
        const dateBtn = btn('fb-audit-date', md(it.date) + weekday(it.date), () => {
          collectDay = it.date;
          calMonth = it.date.slice(0, 7);
          calOpen = false;
          renderPanel();
        });
        dateBtn.title = '切换到该日';
        row.append(
          dateBtn,
          make('span', 'fb-audit-time', it.time || '—'),
          subjectChip(it.course || it.subject),
          make('span', 'fb-audit-who', String(it.student || '').replace(/\//g, '、')),
          make('span', 'fb-audit-teacher', it.teacher || '')
        );
        const acts = make('div', 'fb-audit-acts');
        const pasteSlot = make('div', 'fb-audit-paste');
        pasteSlot.hidden = true;
        const pasteBtn = iconBtn('fb-paste-btn', SVG_ICON.paste, () => {
          if (!pasteSlot.hidden) { pasteSlot.hidden = true; pasteSlot.textContent = ''; return; }
          const learner = resolveLearner(it.student, learners);
          pasteSlot.replaceChildren(pasteForm(
            {learner, subject: it.subject, course: it.course, time: it.time, lessonDate: it.date},
            null,
            () => { pasteSlot.hidden = true; pasteSlot.textContent = ''; },
            true
          ));
          pasteSlot.hidden = false;
        }, '粘贴反馈', '粘贴反馈');
        const exBtn = iconBtn('fb-exempt-btn', SVG_ICON.skip, async () => {
          exBtn.disabled = true;
          await setSlotExempt(ym, it.slot_key, true);
          flash('已标免收');
          renderPanel();
        }, '标记免收', '免收');
        acts.append(pasteBtn, exBtn);
        row.append(acts);
        itemWrap.append(row, pasteSlot);
        list.append(itemWrap);
      });
    }
    if (Array.isArray(audit.unverified_attendance_items) && audit.unverified_attendance_items.length > 0) {
      list.append(make('div', 'fb-audit-subhead', `班课待核实人数（${audit.unverified_attendance_items.length} 节）`));
      audit.unverified_attendance_items.forEach(it => {
        const itemWrap = make('div', 'fb-audit-item');
        const row = make('div', 'fb-audit-row');
        const dateBtn = btn('fb-audit-date', md(it.date) + weekday(it.date), () => {
          collectDay = it.date;
          calMonth = it.date.slice(0, 7);
          calOpen = false;
          renderPanel();
        });
        dateBtn.title = '切换到该日';
        const cnt = Math.max(2, Number(it.scheduled_count || parts(it.student).length || 2));
        row.append(
          dateBtn,
          make('span', 'fb-audit-time', it.time || '—'),
          subjectChip(it.course || it.subject),
          make('span', 'fb-audit-who', String(it.student || '').replace(/\//g, '、')),
          make('span', 'fb-group-tag', `1对${cnt}`),
          make('span', 'fb-audit-teacher', it.teacher || '')
        );
        const acts = make('div', 'fb-audit-acts');
        const attSlot = make('div', 'fb-att-slot');
        attSlot.hidden = true;
        const attBtn = makeAttendanceTriggerBtn(
          {who: it.student, scheduledWho: it.student, scheduledCount: cnt, time: it.time, teacher: it.teacher, slotKey: it.slot_key, lessonDate: it.date},
          null,
          trigger => {
            if (!attSlot.hidden) { attSlot.hidden = true; attSlot.textContent = ''; trigger.setAttribute('aria-expanded', 'false'); return; }
            attSlot.replaceChildren(buildAttendancePanel(
              {who: it.student, scheduledWho: it.student, scheduledCount: cnt, time: it.time, teacher: it.teacher, slotKey: it.slot_key, lessonDate: it.date},
              null,
              () => { attSlot.hidden = true; attSlot.textContent = ''; trigger.setAttribute('aria-expanded', 'false'); }
            ));
            attSlot.hidden = false;
            trigger.setAttribute('aria-expanded', 'true');
          }
        );
        acts.append(attBtn);
        row.append(acts);
        itemWrap.append(row, attSlot);
        list.append(itemWrap);
      });
    }
    card.append(list);

    if (audit.exempt_rows > 0) {
      const foot = make('div', 'fb-audit-foot');
      foot.append(make('span', '', `已免收 ${audit.exempt_rows} 节`));
      const resetWrap = make('span');
      audit.exempt_items.forEach(ex => {
        const b = btn('fb-cal-foot-btn', `撤销 ${md(ex.date)} ${ex.student}`, async () => {
          await setSlotExempt(ym, ex.slot_key, false);
          renderPanel();
        });
        resetWrap.append(b);
      });
      foot.append(resetWrap);
      card.append(foot);
    }
    return card;
  }
  function renderToday(headEl) {
    collectDay = collectDay || today();
    const viewedYm = collectDay.slice(0, 7);
    const todayYm = today().slice(0, 7);
    const checkYm = auditTargetYm && isAuditEffectiveYm(auditTargetYm) ? auditTargetYm : (isAuditEffectiveYm(viewedYm) ? viewedYm : todayYm);
    const viewedMonthAudit = getMonthAuditSummary(viewedYm);
    const pillAudit = isAuditEffectiveYm(viewedYm) ? viewedMonthAudit : getMonthAuditSummary(todayYm);

    const head = headEl || root.querySelector('.fb-head');
    const bar = make('div', 'fb-topbar-right fb-today-bar');
    const manualSlot = make('div', 'fb-manual-slot');
    manualSlot.hidden = true;
    const addBtn = iconBtn('fb-manual-add', SVG_ICON.plus, null, '手动添加一节课的反馈', '手动添加反馈');
    addBtn.setAttribute('aria-expanded', 'false');
    const closeManual = () => {
      manualSlot.hidden = true;
      manualSlot.textContent = '';
      addBtn.setAttribute('aria-expanded', 'false');
    };
    addBtn.onclick = () => {
      if (!manualSlot.hidden) { closeManual(); return; }
      calOpen = false;
      const panel = make('div', 'fb-card fb-manual-panel');
      const mHead = make('div', 'fb-manual-head');
      mHead.append(make('b', '', '添加反馈'));
      panel.append(mHead, pasteForm({learner: '', subject: '', course: '', manual: true}, () => {}, closeManual));
      manualSlot.replaceChildren(panel);
      manualSlot.hidden = false;
      addBtn.setAttribute('aria-expanded', 'true');
    };

    const dateWrap = make('div', 'fb-date-wrap');
    const day = make('button', 'fb-search fb-date-pill');
    day.type = 'button';
    day.value = collectDay;
    day.setAttribute('aria-label', '考勤日期');
    day.setAttribute('aria-expanded', String(calOpen));
    const pillPend = pillAudit.pending_rows ?? pillAudit.missing_rows;
    const hasPillRedDot = Boolean(pillAudit.effective && pillPend > 0);
    day.title = hasPillRedDot ? `${pillAudit.year_month} 差 ${pillPend} 节待处理` : '考勤日期';
    day.dataset.tip = day.title;
    day.append(make('span', 'fb-date-text', collectDay.replace(/-/g, '/')));
    if (hasPillRedDot) {
      const dot = make('span', 'fb-date-dot');
      dot.setAttribute('aria-hidden', 'true');
      day.append(dot);
    }
    const calSvg = make('span', 'fb-cal-ico');
    calSvg.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="16" rx="2.5"/><path d="M8 2.8v3.4M16 2.8v3.4M3.5 9.5h17"/></svg>';
    day.append(calSvg);
    day.onclick = e => {
      e.stopPropagation();
      calOpen = !calOpen;
      if (calOpen) calMonth = collectDay.slice(0, 7);
      renderPanel();
    };
    dateWrap.append(day);
    if (calOpen) {
      dateWrap.append(buildCalendarPopover(collectDay, () => { calOpen = false; }));
    }
    bar.append(addBtn, dateWrap);
    root.append(manualSlot);

    const activeAudit = checkYm === viewedYm ? viewedMonthAudit : getMonthAuditSummary(checkYm);
    const activePend = activeAudit.pending_rows ?? activeAudit.missing_rows;
    const shouldAutoOpenChecklist = auditChecklistOpen === null && isMonthEndWindow(today()) && activeAudit.effective && activePend > 0;
    if ((auditChecklistOpen || shouldAutoOpenChecklist) && activeAudit.effective && activePend > 0) {
      root.append(buildAuditChecklistCard(checkYm, activeAudit));
    }

    const sess = sessionsFor(collectDay), learners = allLearners();
    const got = index.filter(l => l.lesson_date === collectDay);
    let missingFb = 0, missingAtt = 0, pendingTotal = 0;
    if (!sess.length) root.append(make('div', 'fb-card fb-meta', '今日暂无排课'));
    sess.forEach(s => {
      const exempt = isSlotExempt(viewedYm, s.slotKey);
      const {learner, subject, done} = collected(s, got, learners, sess);
      const isGroup = isGroupSession(s);
      const attCheck = isGroup ? getAttendanceCheck(viewedYm, s.slotKey) : null;
      const allAbsent = Boolean(isGroup && attCheck && Number(attCheck.actual_count) <= 0);
      const hasRealFeedback = done.some(l => l.origin !== 'mount');
      const needsFb = !hasRealFeedback && !exempt && !allAbsent;
      const needsAtt = isGroup && isAuditEffectiveDay(collectDay) && !attCheck;
      if (needsFb) missingFb++;
      if (needsAtt) missingAtt++;
      if (needsFb || needsAtt) pendingTotal++;
      root.append(collectCard({
        learner, subject, who: s.who, scheduledWho: s.scheduledWho || s.who, scheduledCount: s.scheduledCount,
        time: s.time, course: s.course, teacher: s.teacher, done, exempt, slotKey: s.slotKey,
        lessonDate: collectDay, isGroup, attCheck, saas_schedule_id: s.saas_schedule_id
      }));
    });
    if (head) {
      if (sess.length) {
        const pillText = pendingTotal === 0
          ? '✓ 已收齐'
          : (missingFb === 0 && missingAtt > 0 ? `待核人数 ${missingAtt} 节` : `差 ${pendingTotal} 节`);
        const p = make('span', 'fb-pill ' + (pendingTotal ? 'todo' : 'ok'), pillText);
        if (missingFb > 0 && missingAtt > 0) {
          p.title = p.dataset.tip = `待收反馈 ${missingFb} 节 · 班课待核人数 ${missingAtt} 节`;
        } else if (missingAtt > 0) {
          p.title = p.dataset.tip = `有 ${missingAtt} 节班课待核实实到人数`;
        }
        head.append(p);
      }
      const viewedPend = viewedMonthAudit.pending_rows ?? viewedMonthAudit.missing_rows;
      if (viewedMonthAudit.effective && viewedPend > 0) {
        const mPill = make('button', 'fb-pill month-audit');
        mPill.type = 'button';
        mPill.append(make('span', 'fb-pill-dot'), document.createTextNode(`本月差 ${viewedPend}`));
        const tipParts = [];
        if (viewedMonthAudit.missing_rows > 0) tipParts.push(`未收反馈 ${viewedMonthAudit.missing_rows} 节`);
        if (viewedMonthAudit.unverified_attendance_rows > 0) tipParts.push(`班课待核人数 ${viewedMonthAudit.unverified_attendance_rows} 节`);
        const mTip = tipParts.length ? `本月考勤核对：${tipParts.join(' · ')}` : '本月考勤核对清单';
        mPill.setAttribute('aria-label', mTip);
        mPill.dataset.tip = mPill.title = mTip;
        mPill.onclick = () => {
          auditTargetYm = viewedYm;
          auditChecklistOpen = !(auditChecklistOpen || shouldAutoOpenChecklist);
          renderPanel();
        };
        head.append(mPill);
      }
      head.append(bar);
    }
  }
  // Subject colour chips (same hue per subject everywhere on the feedback pages).
  const SUBJECT_TONE = {数学: 'teal', 听力: 'blue', 阅读: 'green', 写作: 'amber', 口语: 'purple', 读写: 'teal', 托福: 'pink', SAT: 'coral', SAT阅读: 'coral', SAT语法: 'coral', 语法: 'gray', 校内: 'gray'};
  const subjectChip = name => make('span', 'fb-chip tone-' + (SUBJECT_TONE[subjectOf(name)] || 'gray'), subjectOf(name));
  // One card per scheduled lesson: time column on left, subject chip · student · [1对N] · teacher, attendance + feedback actions on right.
  function collectCard(s) {
    const dayIso = s.lessonDate || collectDay || today();
    const ym = dayIso.slice(0, 7);
    const isGroup = s.isGroup != null ? Boolean(s.isGroup) : isGroupSession(s);
    const scheduledCount = sessionScheduledCount(s);
    const attCheck = isGroup ? (s.attCheck !== undefined ? s.attCheck : getAttendanceCheck(ym, s.slotKey)) : null;
    const [t1, t2] = String(s.time || '').split(/\s*[-–—~～至]\s*/);
    const timeCol = () => { const c = make('div', 'fb-time'); c.append(make('b', '', t1 || '—'), make('small', '', t2 || '')); return c; };
    const headLine = right => {
      const h = make('div', 'fb-collect-head');
      h.append(subjectChip(s.course || s.subject), make('span', 'fb-who', String(s.learner || '').replace(/\//g, '、')));
      if (isGroup) h.append(make('span', 'fb-group-tag', `1对${scheduledCount}`));
      h.append(make('span', 'fb-teacher', s.teacher || ''), ...right);
      return h;
    };
    const buildAttControl = (attSlot, onOpenCard, onCloseCard) => {
      if (!isGroup) return null;
      return makeAttendanceTriggerBtn(s, attCheck, trigger => {
        if (!attSlot.hidden) {
          attSlot.hidden = true;
          attSlot.textContent = '';
          trigger.setAttribute('aria-expanded', 'false');
          onCloseCard?.();
          return;
        }
        attSlot.replaceChildren(buildAttendancePanel(s, attCheck, () => {
          attSlot.hidden = true;
          attSlot.textContent = '';
          trigger.setAttribute('aria-expanded', 'false');
          onCloseCard?.();
        }));
        attSlot.hidden = false;
        trigger.setAttribute('aria-expanded', 'true');
        onOpenCard?.();
      });
    };
    if (s.done.length) {
      const mountOnly = s.done.every(l => l.origin === 'mount');
      const card = make('details', 'fb-collect ' + (mountOnly ? 'has-mount' : 'done')), sum = make('summary');
      const words = make('span', 'fb-done-note');
      const badgeInfo = s.done.map(l => displayLessonBadge(l)).find(x => x.hasFixed || x.short !== '—') || {short: ''};
      const noLabel = badgeInfo.short && badgeInfo.short !== '—' ? badgeInfo.short + ' · ' : '';
      words.append(make('span', '', mountOnly ? '◎' : '✓'), document.createTextNode(' ' + noLabel + (mountOnly ? '已挂载 · 待补反馈' : '已收集')));
      if (badgeInfo.code) { words.title = '固定课号：' + badgeInfo.code; words.dataset.tip = words.title; }
      const attSlot = make('div', 'fb-att-slot');
      attSlot.hidden = true;
      let openedByAtt = false;
      const attBtn = buildAttControl(
        attSlot,
        () => { if (!card.open) { openedByAtt = true; card.open = true; } },
        () => { if (openedByAtt) { openedByAtt = false; card.open = false; } }
      );
      sum.append(timeCol(), headLine([...(attBtn ? [attBtn] : []), words, make('span', 'fb-chev', '')]));
      card.append(sum);
      const body = make('div', 'fb-collect-body');
      body.append(attSlot);
      const syncWordsSummary = () => {
        const curBadge = s.done.map(l => displayLessonBadge(l)).find(x => x.hasFixed || x.short !== '—') || {short: ''};
        const curNoLabel = curBadge.short && curBadge.short !== '—' ? curBadge.short + ' · ' : '';
        Promise.all(s.done.map(l => lessonWords(l.id))).then(ls => {
          const n = ls.reduce((k, w) => k + w.length, 0);
          words.lastChild.textContent = ' ' + curNoLabel + (mountOnly ? ('已挂载' + (n ? ' · ' + n + ' 词' : ' · 待补反馈')) : (n + ' 词'));
        }).catch(() => {});
      };
      s.done.forEach(l => body.append(lessonDetails(l, syncWordsSummary)));
      const moreLabel = mountOnly ? '粘贴反馈' : '再补一段';
      const more = iconBtn('fb-more-btn', mountOnly ? SVG_ICON.paste : SVG_ICON.plus, () => { more.remove(); body.append(pasteForm(s, () => {}, null, true)); }, moreLabel, moreLabel);
      body.append(more);
      card.append(body);
      // fill in the word count once (cheap: parse the saved text)
      syncWordsSummary();
      return card;
    }
    if (isGroup && attCheck && Number(attCheck.actual_count) <= 0 && isAuditEffectiveDay(dayIso)) {
      const card = make('div', 'fb-collect done exempt'), top = make('div', 'fb-collect-top');
      const attSlot = make('div', 'fb-att-slot');
      attSlot.hidden = true;
      const attBtn = buildAttControl(attSlot);
      const note = make('span', 'fb-done-note', '✓ 全员缺席');
      const acts = make('div', 'fb-collect-acts');
      if (attBtn) acts.append(attBtn);
      acts.append(note);
      top.append(timeCol(), headLine([acts]));
      card.append(top, attSlot);
      return card;
    }
    if (s.exempt && isAuditEffectiveDay(dayIso)) {
      const card = make('div', 'fb-collect done exempt'), top = make('div', 'fb-collect-top');
      const attSlot = make('div', 'fb-att-slot');
      attSlot.hidden = true;
      const attBtn = buildAttControl(attSlot);
      const note = make('span', 'fb-done-note', '✓ 免收');
      const undo = iconBtn('fb-exempt-btn', SVG_ICON.undo, async () => {
        undo.disabled = true;
        await setSlotExempt(ym, s.slotKey, false);
        renderPanel();
      }, '取消免收', '取消免收');
      const acts = make('div', 'fb-collect-acts');
      if (attBtn) acts.append(attBtn);
      acts.append(note, undo);
      top.append(timeCol(), headLine([acts]));
      card.append(top, attSlot);
      return card;
    }
    const card = make('div', 'fb-collect'), top = make('div', 'fb-collect-top');
    const attSlot = make('div', 'fb-att-slot');
    attSlot.hidden = true;
    const slot = make('div', 'fb-collect-body');
    const status = make('span', 'fb-wait', '');
    const acts = make('div', 'fb-collect-acts');
    const attBtn = buildAttControl(attSlot);
    const canExempt = Boolean(s.slotKey && isAuditEffectiveDay(dayIso));
    const exBtn = canExempt ? iconBtn('fb-exempt-btn', SVG_ICON.skip, async () => {
      exBtn.disabled = true;
      await setSlotExempt(ym, s.slotKey, true);
      flash('已标免收');
      renderPanel();
    }, '标记免收', '免收') : null;
    const openBtn = iconBtn('fb-paste-btn', SVG_ICON.paste, () => {
      openBtn.remove();
      exBtn?.remove();
      card.classList.add('editing');
      slot.append(pasteForm(s, info => { status.textContent = info || ''; }, () => {
        slot.textContent = '';
        card.classList.remove('editing');
        status.textContent = '';
        if (exBtn) acts.append(exBtn);
        acts.append(openBtn);
      }, true));
    }, '粘贴反馈', '粘贴反馈');
    if (attBtn) acts.append(attBtn);
    if (exBtn) acts.append(exBtn);
    acts.append(openBtn);
    const headRow = headLine([status, acts]);
    top.append(timeCol(), headRow); card.append(top, attSlot, slot);
    return card;
  }
  function manualCard() {
    const card = make('details', 'fb-collect manual'), sum = make('summary');
    const t = make('div', 'fb-time'); t.append(make('b', '', '＋'));
    const h = make('div', 'fb-collect-head'); h.append(make('span', 'fb-who', '添加反馈'));
    sum.append(t, h); card.append(sum);
    const body = make('div', 'fb-collect-body'); card.append(body);
    card.addEventListener('toggle', () => { if (card.open && !body.childElementCount) body.append(pasteForm({learner: '', subject: '', course: '', manual: true}, () => {})); });
    return card;
  }
  // The paste buttons read the clipboard themselves (one click, no second paste). Browsers may ask once for permission;
  // if reading is refused or unsupported the box opens empty and says ⌘V.
  async function clipText() {
    try { const t = await navigator.clipboard.readText(); return (t || '').trim(); } catch { return null; }
  }
  async function fillFromClipboard(ta, hint) {
    const t = await clipText();
    if (t) { ta.value = t; ta.dispatchEvent(new Event('input')); ta.setSelectionRange(0, 0); ta.scrollTop = 0; return true; }
    if (hint) hint.textContent = t === '' ? '剪贴板为空' : '请按 ⌘V 粘贴';
    ta.focus(); return false;
  }
  // Paste box: text left, live words right. Direct save without askConfirm (shows busy + flash).
  function pasteForm(s, onInfo, onCancel, fromClipboard) {
    const box = make('div', 'fb-paste'), grid = make('div', 'fb-entry-body'), ta = make('textarea', 'fb-edit-text'), words = make('div', 'fb-words');
    ta.placeholder = '粘贴反馈';
    grid.append(ta, words); growArea(ta); const ed = wordEditor(words, () => ta.value);
    const bar = make('div', 'fb-row fb-edit-bar');
    const learner = make('input'); learner.type = 'text'; learner.className = 'fb-search'; learner.value = s.learner || ''; learner.placeholder = '学生 / 班级'; learner.setAttribute('list', 'fb-learner-list');
    const subject = make('input'); subject.type = 'text'; subject.className = 'fb-search'; subject.value = s.subject || ''; subject.placeholder = '学科'; subject.size = 8;
    const status = make('span', 'fb-meta');
    const targetDay = () => s.lessonDate || collectDay || today();
    const info = () => {
      const first = (ta.value.split('\n').find(x => x.trim()) || ''), no = lessonNo(first), d = targetDay();
      return ta.value.trim() ? [no ? 'L' + no : '', md(d) + weekday(d), ed.words().length + ' 词'].filter(Boolean).join(' · ') : '';
    };
    let timer; ta.addEventListener('input', () => { status.classList.remove('fb-warn'); if (status.dataset.dup || status.textContent.includes('完全一样')) { status.textContent = ''; delete status.dataset.dup; } clearTimeout(timer); timer = setTimeout(() => { ed.refresh(); onInfo && onInfo(info()); }, 150); });
    words.addEventListener('input', () => onInfo && onInfo(info()));
    const save = btn('fb-btn pri', '保存', async () => {
      const body = ta.value.trim(), who = canonicalLearner(learner.value, allLearners());
      if (!body) { status.textContent = '先粘贴反馈'; ta.focus(); return; }
      if (!who) { status.textContent = '填写学生或班级'; learner.focus(); return; }
      clearTimeout(timer); ed.refresh();
      const ws = ed.words(), firstLine = (body.split('\n').find(x => x.trim()) || '').trim().slice(0, 120), d = targetDay();
      const subj = resolvePasteSubject(subject.value || s.course, firstLine, s.manual);
      save.disabled = true; status.textContent = ''; delete status.dataset.dup;
      try {
        // The teacher's own first line (e.g. "26-11-01 雅思听力 L3") is the title, so the lesson number is the teacher's.
        const rawTitle = firstLine || (s.course || subj);
        const spanPrefix = !s.manual && normSpan(s.time) && !normSpan(rawTitle) ? normSpan(s.time) + ' ' : '';
        const r = await busy('正在保存…', () => saveLesson({
          learner: who,
          subject: subj,
          lesson_date: d,
          title: spanPrefix + rawTitle,
          body,
          saas_course_tag: !s.manual && s.course ? String(s.course).trim() : null,
          saas_schedule_id: !s.manual && s.saas_schedule_id != null ? s.saas_schedule_id : null,
        }, ws, ed.edited));
        if (r.duplicate) { renderDupNotice(status, r.existing, {learner: who, targetSubject: subj, onResolved: () => { renderPanel(); }}); save.disabled = false; ta.focus(); return; }   // keep the box open to paste the right text
        const codeText = r.lesson_code || (r.fixed_no ? '#' + r.fixed_no : '');
        flash(r.mergedMount
          ? ('已合并至固定课号 ' + (codeText || '原挂载课') + '（保留挂载），新增 ' + r.added + ' 个生词')
          : ('已保存' + (codeText ? ' · ' + codeText : '') + '，新增 ' + r.added + ' 个生词'));
        renderPanel();
      } catch (e) { status.textContent = '保存失败：' + (e.message || e); save.disabled = false; }
    });
    if (s.manual) bar.append(learner, subject);
    bar.append(make('span', 'fb-grow'), status);
    if (onCancel) bar.append(btn('fb-btn', '取消', onCancel));
    bar.append(save); box.append(grid, bar);
    if (!document.getElementById('fb-learner-list')) { const dl = make('datalist'); dl.id = 'fb-learner-list'; allLearners().forEach(l => { const o = make('option'); o.value = l; dl.append(o); }); document.body.append(dl); }
    if (fromClipboard) fillFromClipboard(ta, status); else setTimeout(() => ta.focus(), 0);
    return box;
  }
  function hiddenGaps(lessons) { if (!lessons.length || !ignored) return []; const who = lessons[0].learner, subject = subjectOf(lessons[0].subject); return [...ignored].filter(k => k.startsWith(who + '|' + subject + '|')).map(k => Number(k.split('|')[2])).sort((a, b) => b - a); }
  function gapsOf(lessons) {
    const nums = [...new Set(lessons.map(l => lessonNo(l.title)).filter(Boolean))].sort((a, b) => a - b);
    if (nums.length < 3) return [];
    const who = lessons[0].learner, subject = subjectOf(lessons[0].subject);
    const missing = []; for (let n = nums[0]; n <= nums[nums.length - 1]; n++) if (!nums.includes(n) && !(ignored && ignored.has(gapKey(who, subject, n)))) missing.push(n);
    return missing;
  }
  const latestOf = ls => ls.map(l => l.lesson_date || '').sort().pop() || '';
  function renderLearners(restoreFocus = false, headEl) {
    const head = headEl || root.querySelector('.fb-head');
    const right = make('div', 'fb-topbar-right fb-search-group');
    const search = prepSearchInput(make('input'), '搜索学生', '搜索学生');
    search.className = 'fb-search fb-top-search';
    search.value = learnerQuery;
    const bulk = iconBtn('fb-import-btn', SVG_ICON.import, () => openBulk(''), '批量导入反馈', '批量导入反馈');
    right.append(search, bulk);
    if (head) head.append(right); else root.append(right);
    const grid = make('div', 'fb-learners'); root.append(grid);
    const groups = new Map(); index.forEach(l => { if (!groups.has(l.learner)) groups.set(l.learner, []); groups.get(l.learner).push(l); });
    const aliasMap = buildDataAliasMap();
    const searchIndex = new Map([...groups.keys()].map(k => [k, buildLearnerSearchEntry(k, [], aliasMap)]));
    const paint = () => {
      learnerQuery = search.value;
      grid.textContent = ''; const rawQ = search.value.trim();
      const matched = [...groups.entries()]
        .filter(([k]) => matchStudentSearch(searchIndex.get(k), rawQ))
        .sort((a, b) => (rawQ ? rankStudentSearch(searchIndex.get(a[0]), rawQ) - rankStudentSearch(searchIndex.get(b[0]), rawQ) : 0)
          || latestOf(b[1]).localeCompare(latestOf(a[1])));
      if (!matched.length) {
        grid.append(make('div', 'vq-empty', rawQ ? '无匹配学生' : '暂无反馈'));
        return;
      }
      matched.forEach(([k, ls]) => {
        const bySubject = new Map(); ls.forEach(l => { const s = subjectOf(l.subject); if (!bySubject.has(s)) bySubject.set(s, []); bySubject.get(s).push(l); });
        const gaps = [...bySubject.values()].reduce((n, x) => n + gapsOf(x).length, 0);
        const card = btn('fb-learner', '', () => { learnerOpen = k; learnerSubject = ''; renderPanel(); });
        card.append(make('b', '', k.replace(/\//g, '、')), make('span', '', ls.length + ' 节 · ' + md(latestOf(ls))));
        if (gaps) card.append(make('span', 'gap', ' · 缺 ' + gaps));
        grid.append(card);
      });
    };
    search.oninput = search.onsearch = paint; paint();
    if (restoreFocus) {
      search.focus();
      try { search.setSelectionRange?.(search.value.length, search.value.length); } catch {}
    }
  }
  const weekday = d => d ? ' 周' + '日一二三四五六'[new Date(d + 'T12:00:00').getDay()] : '';
  // Words panel shared by view, edit and add: recognised live from the text.
  async function invokeVocabShare(items, opts = {}, triggerBtn = null) {
    const shareApi = globalThis.wayonVocabShare;
    if (typeof shareApi?.shareList !== 'function') { flash('发音链接模块未就绪', true); return null; }
    const list = (Array.isArray(items) ? items : []).map(it => {
      if (!it || typeof it !== 'object' || it.subject) return it;
      const subj = itemSubject(it);
      return subj ? { ...it, subject: subj } : it;
    });
    if (!list.length) { flash('当前词单没有可分享的词条', true); return null; }
    if (triggerBtn) triggerBtn.disabled = true;
    try {
      const payload = { ...opts, items: list, client: mode === 'cloud' ? client() : null };
      const res = await shareApi.shareList(payload);
      if (triggerBtn && res?.url) {
        if (triggerBtn.classList?.contains('fb-icon-btn')) {
          triggerBtn.innerHTML = SVG_ICON.check;
          triggerBtn.dataset.copied = '1';
          clearTimeout(triggerBtn._shareTimer);
          triggerBtn._shareTimer = setTimeout(() => {
            if (triggerBtn.isConnected) triggerBtn.innerHTML = SVG_ICON.shareLink;
            delete triggerBtn.dataset.copied;
          }, 1600);
        }
      }
      if (res?.copied) flash('已生成并复制发音链接（' + (res.count || list.length) + ' 词）');
      else if (res?.url) flash('已生成发音链接（' + (res.count || list.length) + ' 词）');
      return res;
    } catch (e) {
      flash('生成发音链接失败：' + (e?.message || e), true);
      return null;
    } finally {
      if (triggerBtn) triggerBtn.disabled = false;
    }
  }
  const shareOptsForList = (sourceItems, phase, day) => {
    const lessons = (isMultiBatchPhase(phase) && !isInCourseExtra(sourceItems, phase)) ? [] : resolveLessons(sourceItems, { phase });
    const neutralLessons = lessons.map(l => ({ subject: l.subject || '', no: l.no ?? null }));
    if (neutralLessons.length === 1) {
      return { phase, day, subject: neutralLessons[0].subject, lesson_no: neutralLessons[0].no, lessons: neutralLessons };
    }
    if (neutralLessons.length > 1) {
      return { phase, day, lessons: neutralLessons };
    }
    return { phase, day };
  };
  async function shareDailyBundleForStudent(student, day, cachedLists = null, triggerBtn = null) {
    const shareApi = globalThis.wayonVocabShare;
    const usePortal = mode === 'cloud' && typeof shareApi?.shareStudentPortal === 'function';
    if (!usePortal && typeof shareApi?.shareDailyBundle !== 'function') {
      flash('链接分享模块未就绪', true);
      return null;
    }
    if (triggerBtn) triggerBtn.disabled = true;
    try {
      if (mode === 'cloud') {
        try { await flushAllPendingSaves(); } catch {}
      }
      const cleanStudent = displayStudent(student) || String(student || '').trim();
      let liveLists = null;
      try { liveLists = await getLists(day, student); } catch {}
      const curLists = {
        ...(cachedLists && typeof cachedLists === 'object' ? cachedLists : {}),
        ...(liveLists && typeof liveLists === 'object' ? liveLists : {}),
      };
      const vocabGroups = [];
      const dirtySharePhases = [];
      for (const p of ['课前', '课后', '补充', '错词']) {
        const rawArr = Array.isArray(curLists?.[p]) ? curLists[p] : [];
        if (!rawArr.length) continue;
        let normArr = rawArr.map(it => {
          if (!it || typeof it !== 'object' || it.subject) return it;
          const subj = itemSubject(it);
          return subj ? { ...it, subject: subj } : it;
        });
        if (!isMultiBatchPhase(p)) {
          try { normArr = flattenGroupedItems(await feedbackOrder(normArr), {phase: p}); } catch {}
        }
        const orderOrSubjChanged = normArr.length === rawArr.length && normArr.some((it, idx) =>
          entryKey(it) !== entryKey(rawArr[idx]) || String(it?.subject || '') !== String(rawArr[idx]?.subject || '')
        );
        if (orderOrSubjChanged) {
          const cacheKey = day + '|' + student;
          const cachedObj = listCache.get(cacheKey);
          if (cachedObj && Array.isArray(cachedObj[p])) cachedObj[p].splice(0, cachedObj[p].length, ...normArr);
          else curLists[p] = normArr;
          saveList(day, student, p);
          dirtySharePhases.push(day + '|' + student + '|' + p);
        }
        vocabGroups.push({ label: p, items: normArr });
      }
      if (mode === 'cloud' && dirtySharePhases.length) {
        try { await Promise.all(dirtySharePhases.map(k => flushSaveKey(k))); } catch {}
      }
      let readingPassages = [];
      try {
        const rows = await globalThis.wayonMorningReading?.getStudentDayRows?.(day, student);
        if (Array.isArray(rows)) {
          readingPassages = rows
            .map(r => ({ passage_id: Number(r?.passage_id), mode: r?.mode === '背诵' ? '背诵' : '朗读' }))
            .filter(r => Number.isInteger(r.passage_id) && r.passage_id >= 1 && r.passage_id <= 150);
        }
      } catch {}
      const res = usePortal
        ? await shareApi.shareStudentPortal({
            student: cleanStudent,
            day,
            vocabGroups,
            readingPassages,
            client: client(),
          })
        : await shareApi.shareDailyBundle({
            vocabGroups,
            readingPassages,
            day,
            client: mode === 'cloud' ? client() : null,
          });
      if (triggerBtn && res?.url) {
        triggerBtn.innerHTML = SVG_ICON.check;
        triggerBtn.dataset.copied = '1';
        clearTimeout(triggerBtn._bundleShareTimer);
        triggerBtn._bundleShareTimer = setTimeout(() => {
          if (triggerBtn.isConnected) triggerBtn.innerHTML = SVG_ICON.portalLink;
          delete triggerBtn.dataset.copied;
        }, 1200);
      }
      return res;
    } catch (e) {
      flash('生成常驻链接失败：' + (e?.message || e), true);
      return null;
    } finally {
      if (triggerBtn) triggerBtn.disabled = false;
    }
  }
  async function copyPlain(text) {
    const t = make('textarea'); t.value = text; t.setAttribute('readonly', '');
    t.style.cssText = 'position:fixed;opacity:0;top:0;left:0'; document.body.append(t);
    try { t.focus({preventScroll: true}); } catch { try { t.focus(); } catch {} }
    t.select();
    try { t.setSelectionRange?.(0, text.length); } catch {}
    let ok = false; try { ok = document.execCommand('copy') === true; } catch {} t.remove();
    if (ok) return true;
    try { await navigator.clipboard.writeText(text); return true; } catch {}
    return false;
  }
  function paintWords(box, ws, note, copyTitle, onEdit, opts = {}) {
    box.textContent = '';
    const head = make('div', 'fb-words-head'); head.append(make('b', '', note || '生词'), make('span', 'fb-pill', ws.length + ' 项'));
    if (copyTitle && ws.length) {
      const useTableImg = Boolean(opts.tableImage);
      const copyTip = useTableImg ? '复制表格图（可直接粘贴发微信）' : '复制本节生词';
      const c = iconBtn('fb-words-copy', SVG_ICON.copy, async () => {
        if (useTableImg) {
          const ok = await copySatTableImage(ws, vocabTableImageOpts(opts.tableTitle || copyTitle, ws.length));
          if (ok) { c.dataset.copied = '1'; setTimeout(() => { delete c.dataset.copied; }, 1600); }
          return;
        }
        const ok = await copyPlain(wordsCopyText(copyTitle, ws));
        flash(ok ? '已复制 ' + ws.length + ' 个单词' : '复制失败', !ok);
      }, copyTip, useTableImg ? '复制表格图' : '复制生词');
      head.append(c);
    }
    box.append(head);
    if (!ws.length) box.append(make('div', 'fb-meta', '暂无生词'));
    let previous = '';
    ws.forEach(w => { const heading = entryHeading(w); if (heading && heading !== previous) box.append(make('h4', 'vx-section', heading)); previous = heading; const r = make('div', 'fb-word'), en = make('b', '', w.word); if (w.pos) en.append(make('small', '', ' ' + normPos(w.pos) + '.')); r.append(en, make('span', '', w.meaning || '')); entryNotes(w).forEach(t => r.append(make('div', 'fb-meta fb-entry-notes', t))); box.append(r);
      if (onEdit) { r.title = '双击修改'; r.ondblclick = e => { e.preventDefault(); getSelection()?.removeAllRanges(); editWordRow(r, w, patch => onEdit(ws.indexOf(w), patch)); }; } });
  }
  // Double-click one word in a saved lesson: fix its spelling, part of speech, meaning or notes in place (Enter saves, Esc cancels).
  function editWordRow(row, w, save) {
    if (row.classList.contains('editing')) return;
    const form = make('div', 'fb-word fb-word-edit editing'), word = make('input'), pos = make('input'), mean = make('input'), status = make('span', 'fb-meta');
    [[word, w.word, '单词'], [pos, normPos(w.pos), '词性'], [mean, w.meaning || '', '中文']].forEach(([i, v, label]) => { i.type = 'text'; i.value = v; i.placeholder = label; i.setAttribute('aria-label', label); i.className = 'fb-search'; });
    pos.classList.add('p');
    const origNotes = entryNotes(w);
    const noteTa = origNotes.length ? make('textarea', 'fb-search fb-row-note') : null;
    if (noteTa) {
      noteTa.rows = Math.min(Math.max(origNotes.join('\n\n').split('\n').length, 2), 6);
      noteTa.value = origNotes.join('\n\n');
      noteTa.placeholder = '补充说明（清空即删除）';
      noteTa.setAttribute('aria-label', '补充说明');
    }
    const cancel = () => form.replaceWith(row);
    const ok = btn('fb-btn pri', '保存', async () => {
      const nextNotes = noteTa ? noteTa.value.replace(/\r\n?/g, '\n').split(/\n{2,}/).map(x => x.trim()).filter(Boolean) : origNotes;
      const notesChanged = Boolean(noteTa) && (nextNotes.length !== origNotes.length || nextNotes.some((n, idx) => n !== origNotes[idx]));
      const patch = {word: word.value.trim(), pos: normPos(pos.value), meaning: mean.value.trim()};
      if (notesChanged) patch.extra = setEntryMeta(w, {notes: nextNotes}).extra;
      if (!patch.word) { status.textContent = '单词不能为空'; return; }
      if (patch.word === w.word && patch.pos === normPos(w.pos) && patch.meaning === (w.meaning || '') && !notesChanged) { cancel(); return; }
      ok.disabled = true; status.textContent = '保存中…';
      try { await save(patch); } catch (e) { status.textContent = '保存失败：' + (e.message || e); ok.disabled = false; }
    });
    form.onkeydown = e => {
      if (e.key === 'Escape') { e.preventDefault(); cancel(); return; }
      if (e.key === 'Enter') {
        if (e.target === noteTa) { if (e.metaKey || e.ctrlKey) { e.preventDefault(); ok.click(); } return; }
        e.preventDefault();
        if (e.isComposing || e.keyCode === 229) return;
        ok.click();
      }
    };
    const line = make('div', 'fb-row'); line.append(word, pos, mean, ok, btn('fb-btn', '取消', cancel), status);
    form.append(line);
    if (noteTa) form.append(noteTa);
    row.replaceWith(form); word.focus();
  }
  function stripSyntheticVocabMeta(w, rawInput) {
    const m = entryMeta(w);
    if (!m || m.heading !== '词汇' || /^词汇[:：]?$/m.test(String(rawInput || ''))) return w;
    return {...w, extra: (m.notes || []).join('\n')};
  }
  // One word of a saved lesson changed by hand: the lesson keeps its own word list, and this student's library row is
  // corrected in place (no second row for the fixed spelling) unless the new spelling is already there.
  async function editLessonWord(l, i, patch) {
    const cleanPatch = {...patch, word: capWord(patch.word)};
    const raw = await lessonBody(l.id), list = (await lessonWords(l.id)).map(w => ({...w})), before = list[i];
    if (!before) throw new Error('这个词已经变了，请重新展开这节');
    const sameWordCount = list.filter(w => wordKey(w.word) === wordKey(before.word)).length;
    const lib = await vocabFor([l.learner]), row = lib.find(r => wordKey(r.word) === wordKey(before.word)), taken = lib.find(r => wordKey(r.word) === wordKey(cleanPatch.word));
    const archivedTaken = mode === 'preview' && row && preview.words.some(r => r.learner === l.learner && r.id !== row.id && wordKey(r.word) === wordKey(cleanPatch.word));
    const shouldSyncVocab = row && (!taken || taken.id === row.id) && !archivedTaken && (sameWordCount <= 1 || entrySectionKey(before) === entrySectionKey(row));
    if (shouldSyncVocab) {
      const vocabPatch = {word: cleanPatch.word, pos: cleanPatch.pos || null, meaning: cleanPatch.meaning};
      if ('extra' in cleanPatch) vocabPatch.extra = cleanPatch.extra || null;
      try { await updateVocab(row.id, vocabPatch); }
      catch (e) { if (!isDuplicatePgError(e)) throw e; }
      dropVocabCache(l.learner);
    }
    list[i] = {...before, ...cleanPatch};
    return editLesson(l.id, {body: raw, words: list, custom: true, learner: l.learner});
  }
  // Owner-only AI fallback parser (Gemini Free Tier via Supabase Edge Function `wayon-vocab-parse`).
  // Default parsing remains 100% local regex; this is called only when the user explicitly clicks 「✨ AI 识别」.
  async function aiParseFeedback(rawText) {
    const text = String(rawText || '').trim();
    if (!text) throw new Error('请先粘贴课堂反馈内容');
    const c = client();
    if (!c || typeof c.functions?.invoke !== 'function') throw new Error('请先登录工作台后再使用 AI 识别');
    const {data: sess} = await vocabDeadline(c.auth.getSession());
    if (!sess?.session) throw new Error('请先登录工作台后再使用 AI 识别');
    let timer;
    const res = await Promise.race([
      c.functions.invoke('wayon-vocab-parse', {body: {body: text}}),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('AI 识别超时，请重试')), 45000); }),
    ]).finally(() => clearTimeout(timer));
    const {data, error} = res || {};
    if (error || !data || !Array.isArray(data.items)) {
      const status = error?.context?.status || error?.status || 0;
      if (status === 429) throw new Error('AI 免费额度暂时繁忙，请稍后再试');
      if (status === 401 || status === 403) throw new Error('请先登录管理员账号后再使用 AI 识别');
      if (status === 503) throw new Error('AI 识别服务暂未配置');
      throw new Error('AI 识别失败，请稍后重试或继续使用程序识别');
    }
    return data;
  }
  // Editable word list beside a feedback text. It follows the text until you change a word or run AI parse; then your list is kept
  // (「按原文重新识别」 goes back to local program parsing). 「批量编辑」 turns it into one word per line: "word pos. 意思".
  const SECTION_PRESETS = ['【词汇补充】', '【用法】', '【固定搭配】', '【同义替换】', '【一词多义】', '【发音】', '【句子背诵】'];
  function wordEditor(box, getText, initial) {
    let gid = 0;
    const toItem = w => ({
      word: w.word || '', pos: w.pos || '', meaning: w.meaning || '', extra: w.extra || '',
      _draftNotes: [...entryNotes(w)], _notesTouched: false,
    });
    const toGroups = ws => {
      const gs = [];
      for (const raw of (ws || [])) {
        const w = toItem(raw);
        const h = entryHeading(w);
        const ch = Boolean(entryMeta(w)?.custom_heading);
        const last = gs[gs.length - 1];
        if (!last || last.heading !== h) {
          gs.push({id: ++gid, heading: h, customHeading: ch, showHeader: Boolean(h), items: [w]});
        } else {
          if (ch) last.customHeading = true;
          last.items.push(w);
        }
      }
      return gs;
    };
    const snapshot = () => groups.map(g => ({
      ...g,
      items: g.items.map(w => ({...w, _draftNotes: [...(w._draftNotes || [])]})),
    }));
    const initialParsed = initial ? slimWords(parseFeedback(getText())) : null;
    let baseParsedSig = initial ? JSON.stringify(initialParsed) : '';
    let groups = toGroups(initial ? slimWords(initial) : slimWords(parseFeedback(getText())));
    let edited = !!initial, touchedHere = false, batch = false;
    let sourceTag = initial ? 'manual' : 'auto', aiBusy = false, aiSeq = 0;
    let picked = new Set(), undo = null;   // marquee selection (flat row indices) and the last undoable snapshot
    const totalCount = () => groups.reduce((n, g) => n + g.items.length, 0);
    const materializeItem = (w, g) => {
      const base = {word: String(w.word || '').trim(), pos: w.pos || '', meaning: String(w.meaning || '').trim(), extra: w.extra || ''};
      if (!edited) return base;
      const notes = Array.isArray(w._draftNotes) ? w._draftNotes : entryNotes(w);
      const hasNotes = notes.some(x => String(x || '').trim());
      if (g.heading || g.customHeading || w._notesTouched || entryMeta(base) || hasNotes) {
        const updated = setEntryMeta(base, {heading: g.heading, customHeading: g.customHeading, notes});
        return {word: updated.word, pos: updated.pos, meaning: updated.meaning, extra: updated.extra};
      }
      return base;
    };
    const materializeList = () => {
      const out = [];
      for (const g of groups) for (const w of g.items) out.push(materializeItem(w, g));
      return out;
    };
    const line = w => (w.pos && LEADING_POS_RE.test(w.meaning || ''))
      ? [w.word, w.meaning].filter(Boolean).join(' ')
      : [w.word, w.pos ? normPos(w.pos) + '.' : '', w.meaning].filter(Boolean).join(' ');
    const lookupPrev = (prevMaps, word, heading) => {
      const wk = wordKey(word);
      if (!wk) return null;
      const sec = sectionFromHeading(heading, '') || '词汇';
      return prevMaps.byEntry.get(sec + '\x00' + wk) || prevMaps.byWord.get(wk) || null;
    };
    const fromLine = (raw, prevMaps, heading = '') => {
      const t = raw.replace(/^\s*(?:\d{1,3}[.、)）]|[①-⑳]|[-–•·*])\s*/u, '');
      const lab = /^([\u4e00-\u9fff][^:：A-Za-z]{0,10})[:：]\s*([A-Za-z].*)$/u.exec(t);
      if (lab) {
        const w = capWord(lab[2]), prev = lookupPrev(prevMaps, w, heading);
        return {word: w, pos: '', meaning: lab[1].trim(), extra: prev?.extra || ''};
      }
      const prefix = heading && feedbackSection(heading) ? heading : '词汇';
      const parsed = parseFeedback(prefix + '\n' + t)[0];
      const p = parsed && (prefix === '词汇' ? stripSyntheticVocabMeta(parsed, t) : parsed);
      if (p) {
        const prev = lookupPrev(prevMaps, p.word, heading);
        return {...p, extra: prev?.extra || p.extra || ''};
      }
      const cut = t.search(/[\u4e00-\u9fff]/), word = capWord(cut >= 0 ? t.slice(0, cut) : t);
      const prev = lookupPrev(prevMaps, word, heading);
      return {word, pos: '', meaning: cut >= 0 ? t.slice(cut).trim() : '', extra: prev?.extra || ''};
    };
    const isBatchHeading = s => /^\s*[【\[][^】\]]{1,24}[】\]]\s*[:：]?\s*$/.test(s)
      || (Boolean(feedbackSection(s)) && !WORD_LINE.test(stripIpa(s)));
    const notifyChange = () => { try { box.dispatchEvent(new Event('input', {bubbles: true})); } catch {} };
    const touch = () => { aiSeq++; edited = true; touchedHere = true; sourceTag = 'manual'; };
    const updateHeadLabel = () => {
      const h = box.querySelector('.fb-words-head')?.querySelector('b');
      if (h) h.textContent = '生词（已改）';
    };
    const addCategory = () => {
      undo = snapshot();
      const g = {id: ++gid, heading: '', customHeading: true, showHeader: true, items: []};
      groups.push(g);
      touch(); draw(); notifyChange();
      const inputs = [...box.querySelectorAll('.fb-sec-input')];
      const inp = inputs[inputs.length - 1];
      inp?.scrollIntoView?.({block: 'nearest'});
      inp?.focus?.();
    };
    const addWordInGroup = g => {
      undo = snapshot();
      let targetGroup = g;
      if (!targetGroup) {
        if (!groups.length) groups.push({id: ++gid, heading: '', customHeading: false, showHeader: false, items: []});
        targetGroup = groups[groups.length - 1];
      }
      targetGroup.items.push({word: '', pos: '', meaning: '', extra: '', _draftNotes: [], _notesTouched: false});
      touch(); draw(); notifyChange();
      const rows = [...box.querySelectorAll('.fb-wrow')].filter(r => r.dataset.gid === String(targetGroup.id));
      const target = rows[rows.length - 1]?.querySelector('.w');
      target?.scrollIntoView?.({block: 'nearest'});
      target?.focus?.();
    };
    const runAiParse = async () => {
      if (aiBusy) return;
      const text = String(getText() || '').trim();
      if (!text) { flash('请先粘贴课堂反馈内容', true); return; }
      const reqSeq = ++aiSeq;
      aiBusy = true; draw();
      try {
        const res = await aiParseFeedback(text);
        if (reqSeq !== aiSeq || !box.isConnected) return;
        undo = snapshot();
        groups = toGroups(slimWords(res.items));
        edited = true; touchedHere = true; sourceTag = 'ai'; batch = false; picked.clear();
        aiBusy = false; draw(); notifyChange();
        const cnt = totalCount();
        const modelLabel = ({'gemini-4-hydrogen': '4 Hydrogen', 'gemini-3.8-flash': '3.8 Flash', 'gemini-3.6-flash': '3.6 Flash'})[res.model] || (res.model || '');
        flash(cnt ? 'AI 识别完成：共 ' + cnt + ' 项' + (modelLabel ? ' · ' + modelLabel : '') : '未识别到生词');
      } catch (e) {
        if (reqSeq !== aiSeq) return;
        aiBusy = false; if (box.isConnected) draw();
        flash(e?.message || 'AI 识别失败', true);
      }
    };
    const datalistId = 'fb-sec-presets-' + uuid().slice(0, 8);
    const draw = () => {
      box.textContent = ''; box.classList.add('fb-wedit');
      const cnt = totalCount();
      const head = make('div', 'fb-words-head');
      const headLabel = sourceTag === 'ai' ? '生词（AI）' : edited ? '生词（已改）' : '生词';
      head.append(make('b', '', headLabel), make('span', 'fb-pill', picked.size ? '已选 ' + picked.size : cnt + ' 项'), make('span', 'fb-grow'));
      if (picked.size && !batch) head.append(iconBtn('danger fb-del-picked', SVG_ICON.trash, removePicked, '删除所选', '删除所选 (' + picked.size + ')'));
      else if (undo && !batch) head.append(iconBtn('fb-undo-btn', SVG_ICON.undo, () => { aiSeq++; groups = undo; undo = null; picked.clear(); draw(); notifyChange(); }, '撤销', '撤销'));
      if (edited && !batch) head.append(iconBtn('fb-reparse-btn', SVG_ICON.reparse, () => { aiSeq++; groups = toGroups(slimWords(parseFeedback(getText()))); edited = false; touchedHere = false; baseParsedSig = ''; sourceTag = 'auto'; batch = false; picked.clear(); draw(); notifyChange(); }, '按原文重新识别', '按原文重新识别'));
      if (!batch) {
        const aiBtn = iconBtn('fb-ai-btn' + (aiBusy ? ' is-busy' : ''), SVG_ICON.sparkle, () => void runAiParse(), 'AI 识别', aiBusy ? 'AI 识别中…' : 'AI 识别');
        aiBtn.disabled = aiBusy;
        head.append(aiBtn);
        const addSecTop = iconBtn('fb-add-sec', SVG_ICON.folderPlus, addCategory, '添加分类', '添加分类');
        addSecTop.disabled = aiBusy;
        head.append(addSecTop);
      }
      const batchBtn = iconBtn('fb-batch-btn' + (batch ? ' pri' : ''), batch ? SVG_ICON.check : SVG_ICON.batch, () => {
        if (batch) {
          undo = snapshot();
          const prevMaps = {byEntry: new Map(), byWord: new Map()};
          for (const w of materializeList()) {
            const ek = entryKey(w), wk = wordKey(w.word);
            if (ek && !prevMaps.byEntry.has(ek)) prevMaps.byEntry.set(ek, w);
            if (wk && !prevMaps.byWord.has(wk)) prevMaps.byWord.set(wk, w);
          }
          const nextGroups = [];
          let cur = null;
          for (const rawLine of ta.value.split('\n').map(x => x.trim()).filter(Boolean)) {
            if (isBatchHeading(rawLine)) {
              cur = {id: ++gid, heading: rawLine, customHeading: true, showHeader: true, items: []};
              nextGroups.push(cur);
              continue;
            }
            const parsed = fromLine(rawLine, prevMaps, cur?.heading || '');
            if (!parsed.word) continue;
            if (!cur) {
              cur = {id: ++gid, heading: '', customHeading: false, showHeader: false, items: []};
              nextGroups.push(cur);
            }
            const prev = lookupPrev(prevMaps, parsed.word, cur.heading || '');
            const item = toItem(parsed);
            if (prev) { item._draftNotes = [...entryNotes(prev)]; item._notesTouched = true; }
            cur.items.push(item);
          }
          groups = nextGroups;
          picked.clear();
          touch(); notifyChange();
        }
        batch = !batch; draw();
      }, batch ? '完成批量编辑' : '批量编辑', batch ? '完成' : '批量编辑');
      batchBtn.disabled = aiBusy;
      head.append(batchBtn);
      box.append(head);
      let ta = null;
      if (batch) {
        const linesOut = [];
        groups.forEach((g, gi) => {
          if (g.heading) {
            if (linesOut.length) linesOut.push('');
            linesOut.push(g.heading);
          } else if (gi > 0 && linesOut.length && g.items.length) {
            linesOut.push('');
          }
          g.items.forEach(w => linesOut.push(line(w)));
        });
        ta = make('textarea', 'fb-wedit-batch'); ta.value = linesOut.join('\n'); ta.spellcheck = false;
        ta.placeholder = 'word pos. 中文（一行一个）';
        ta.rows = Math.min(Math.max(linesOut.length + 2, 8), 30);
        box.append(ta);
        setTimeout(() => ta.focus(), 0); return;
      }
      const presetList = make('datalist'); presetList.id = datalistId;
      SECTION_PRESETS.forEach(p => { const o = make('option'); o.value = p; presetList.append(o); });
      box.append(presetList);
      if (!groups.length || (cnt === 0 && !groups.some(g => g.showHeader || g.heading))) {
        box.append(make('div', 'fb-meta', '暂无生词'));
      }
      const showAllHeaders = groups.length > 1 || groups.some(g => g.showHeader || g.heading);
      let flatIdx = 0;
      groups.forEach((g, gi) => {
        if (showAllHeaders || g.showHeader || g.heading) {
          const secRow = make('div', 'fb-sec-row');
          secRow.dataset.gid = String(g.id);
          const secInput = make('input', 'fb-sec-input');
          secInput.type = 'text';
          secInput.value = g.heading;
          secInput.placeholder = g.items.length && !g.heading ? '未分类' : '分类名';
          secInput.setAttribute('aria-label', '分类名称');
          secInput.setAttribute('list', datalistId);
          secInput.oninput = () => {
            g.heading = secInput.value.trim();
            g.customHeading = true;
            g.showHeader = true;
            touch(); updateHeadLabel(); notifyChange();
          };
          secInput.addEventListener('keydown', e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (e.isComposing || e.keyCode === 229) return;
              if (!g.items.length) addWordInGroup(g);
              else secInput.blur?.();
            }
          });
          const secAdd = iconBtn('fb-sec-add', SVG_ICON.plus, () => addWordInGroup(g), '在此分类下添加单词', '加词');
          const secDel = iconBtn('danger fb-sec-del', SVG_ICON.close, () => {
            undo = snapshot();
            if (!g.items.length) {
              groups.splice(gi, 1);
            } else {
              g.heading = ''; g.customHeading = true; g.showHeader = false;
              g.items.forEach(it => { it._notesTouched = true; });
              if (gi > 0 && !groups[gi - 1].heading) {
                groups[gi - 1].items.push(...g.items);
                groups.splice(gi, 1);
              }
            }
            picked.clear(); touch(); draw(); notifyChange();
          }, g.items.length ? '移除分类标题' : '删除空分类', g.items.length ? '移除分类' : '删除空分类');
          secRow.append(secInput, secAdd, secDel);
          box.append(secRow);
          if (g.showHeader && !g.heading && !g.items.length) {
            const presets = make('div', 'fb-sec-presets');
            SECTION_PRESETS.forEach(p => {
              presets.append(btn('fb-sec-chip', p, () => {
                undo = snapshot();
                g.heading = p; g.customHeading = true; g.showHeader = true;
                g.items.push({word: '', pos: '', meaning: '', extra: '', _draftNotes: [], _notesTouched: false});
                touch(); draw(); notifyChange();
                const rows = [...box.querySelectorAll('.fb-wrow')].filter(r => r.dataset.gid === String(g.id));
                const target = rows[rows.length - 1]?.querySelector('.w');
                target?.scrollIntoView?.({block: 'nearest'});
                target?.focus?.();
              }));
            });
            box.append(presets);
          } else if (!g.items.length) {
            box.append(make('div', 'fb-sec-empty', '暂无生词'));
          }
        }
        g.items.forEach((w, wi) => {
          const idx = flatIdx++;
          const row = make('div', 'fb-wrow');
          row.dataset.i = idx;
          row.dataset.gid = String(g.id);
          const word = make('textarea', 'w'); word.rows = 1; word.value = w.word; word.placeholder = '单词'; word.spellcheck = false;
          word.addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });   // one item per row
          const pos = make('select', 'p'); pos.title = '词性'; pos.setAttribute('aria-label', '词性');
          const cur = normPos(w.pos);
          [['', '词性'], ...POS_OPTIONS.map(x => [x, x + '.'])].concat(cur && !POS_OPTIONS.includes(cur) ? [[cur, cur + '.']] : []).forEach(([v, t]) => { const o = make('option', '', t); o.value = v; pos.append(o); });
          pos.value = cur; pos.classList.toggle('empty', !cur);
          const mean = make('input', 'm'); mean.value = w.meaning; mean.placeholder = '释义'; mean.spellcheck = false;
          const fitPos = () => { const ctx = (fitCanvas.c ||= document.createElement('canvas')?.getContext?.('2d')); if (!ctx) return; ctx.font = getComputedStyle(pos).font; pos.style.width = Math.ceil(ctx.measureText(pos.options[pos.selectedIndex]?.text || '').width + 27) + 'px'; };
          requestAnimationFrame(fitPos);
          const sync = () => {
            w.word = word.value.trim(); w.pos = pos.value; w.meaning = mean.value.trim();
            pos.classList.toggle('empty', !pos.value); fitPos(); touch(); updateHeadLabel(); notifyChange();
          };
          word.oninput = sync; mean.oninput = sync; pos.onchange = sync;
          const addNoteBtn = iconBtn('fb-wnote-add', SVG_ICON.notePlus, () => {
            undo = snapshot();
            w._draftNotes = [...(w._draftNotes || []), ''];
            w._notesTouched = true;
            touch(); draw(); notifyChange();
            const targetRow = [...box.querySelectorAll('.fb-wrow')].find(r => r.dataset.i === String(idx));
            const noteInputs = targetRow ? [...targetRow.querySelectorAll('.fb-note-input')] : [];
            noteInputs[noteInputs.length - 1]?.focus?.();
          }, '添加补充说明', '加说明');
          const del = iconBtn('danger fb-wdel', SVG_ICON.trash, () => {
            undo = snapshot();
            g.items.splice(wi, 1);
            if (!g.items.length && !g.showHeader && !g.heading) groups.splice(gi, 1);
            picked.clear(); touch(); draw(); notifyChange();
          }, '去掉 ' + (w.word || '这个词'), '删除');
          const top = make('div', 'fb-wtop'); top.append(word, pos, addNoteBtn, del);
          row.append(top, mean);
          (w._draftNotes || []).forEach((noteText, ni) => {
            const nRow = make('div', 'fb-note-row');
            const nTa = make('textarea', 'fb-note-input');
            nTa.rows = 1;
            nTa.value = noteText;
            nTa.placeholder = '例句 / 说明';
            nTa.setAttribute('aria-label', '补充说明');
            nTa.spellcheck = false;
            const fitNote = () => { nTa.style.height = 'auto'; if (nTa.scrollHeight) nTa.style.height = nTa.scrollHeight + 'px'; };
            requestAnimationFrame(fitNote);
            nTa.oninput = () => {
              w._draftNotes[ni] = nTa.value;
              w._notesTouched = true;
              fitNote(); touch(); updateHeadLabel(); notifyChange();
            };
            const nDel = iconBtn('danger fb-note-del', SVG_ICON.close, () => {
              undo = snapshot();
              w._draftNotes.splice(ni, 1);
              w._notesTouched = true;
              touch(); draw(); notifyChange();
            }, '删除补充说明', '删除说明');
            nRow.append(nTa, nDel);
            row.append(nRow);
          });
          row.classList.toggle('picked', picked.has(idx)); box.append(row);
          row.addEventListener('mousedown', e => { if ((e.metaKey || e.ctrlKey) && !e.target.closest('input,textarea,select,button')) { e.preventDefault(); picked.has(idx) ? picked.delete(idx) : picked.add(idx); box.focus({preventScroll: true}); draw(); } });
          const fit = () => { const ctx = (fitCanvas.c ||= document.createElement('canvas')?.getContext?.('2d')); if (!ctx) return; ctx.font = getComputedStyle(word).font; word.style.width = Math.ceil(Math.max(ctx.measureText(word.value || word.placeholder).width + 8, 40)) + 'px'; word.style.height = 'auto'; word.style.height = word.scrollHeight + 'px'; };
          requestAnimationFrame(fit); word.addEventListener('input', fit);
        });
      });
      const foot = make('div', 'fb-wfoot');
      foot.append(
        iconBtn('fb-wadd', SVG_ICON.plus, () => addWordInGroup(null), '加一个词', '加词'),
        iconBtn('fb-add-sec', SVG_ICON.folderPlus, addCategory, '添加分类', '加分类')
      );
      box.append(foot);
    };
    function removePicked() {
      if (!picked.size) return;
      undo = snapshot();
      let flat = 0;
      groups.forEach(g => {
        g.items = g.items.filter(() => !picked.has(flat++));
      });
      groups = groups.filter(g => g.items.length || g.showHeader || g.heading);
      picked.clear(); touch(); draw(); notifyChange(); box.focus({preventScroll: true});
    }
    // Drag a box over the list (start on blank space, not in a field) to select words; Delete/⌫ removes them.
    box.tabIndex = -1;
    box.addEventListener('keydown', e => {
      if (e.target !== box) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && picked.size) { e.preventDefault(); removePicked(); }
      if (e.key === 'Escape' && picked.size) { picked.clear(); draw(); }
      if ((e.metaKey || e.ctrlKey) && e.key === 'a' && !batch) { e.preventDefault(); for (let i = 0; i < totalCount(); i++) picked.add(i); draw(); }
      if ((e.metaKey || e.ctrlKey) && e.key === 'z' && undo) { e.preventDefault(); groups = undo; undo = null; picked.clear(); draw(); notifyChange(); }
    });
    box.addEventListener('pointerdown', e => {
      if (batch || e.button !== 0 || e.pointerType === 'touch' || e.metaKey || e.ctrlKey || e.target.closest('input,select,button,textarea,a')) return;
      e.preventDefault(); box.focus({preventScroll: true});
      const r0 = box.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, s0 = box.scrollTop, base = e.shiftKey ? new Set(picked) : new Set();
      const band = make('div', 'fb-marquee'); let moved = false;
      const move = ev => {
        const dx = ev.clientX - x0, dy = ev.clientY - y0 + (box.scrollTop - s0);
        if (!moved && Math.hypot(dx, dy) < 4) return;
        if (!moved) { moved = true; box.append(band); }
        if (ev.clientY > r0.bottom - 24) box.scrollTop += 12; else if (ev.clientY < r0.top + 24) box.scrollTop -= 12;   // auto-scroll at the edges
        const top0 = y0 - r0.top + s0, top1 = ev.clientY - r0.top + box.scrollTop, left0 = x0 - r0.left, left1 = ev.clientX - r0.left;
        Object.assign(band.style, {left: Math.min(left0, left1) + 'px', top: Math.min(top0, top1) + 'px', width: Math.abs(left1 - left0) + 'px', height: Math.abs(top1 - top0) + 'px'});
        const lo = Math.min(top0, top1), hi = Math.max(top0, top1);
        picked = new Set(base);
        box.querySelectorAll('.fb-wrow').forEach(row => { const t = row.offsetTop, b = t + row.offsetHeight; const i = Number(row.dataset.i); if (b > lo && t < hi) picked.add(i); row.classList.toggle('picked', picked.has(i)); });
        const h = box.querySelector('.fb-words-head'); h.querySelector('.fb-pill').textContent = picked.size ? '已选 ' + picked.size : totalCount() + ' 项';
      };
      const up = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); band.remove(); if (!moved) picked.clear(); draw(); box.focus({preventScroll: true}); };
      document.addEventListener('pointermove', move); document.addEventListener('pointerup', up);
    });
    draw();
    return {
      refresh() {
        if (touchedHere) return;
        const nextParsed = slimWords(parseFeedback(getText()));
        if (edited) {
          if (JSON.stringify(nextParsed) === baseParsedSig) return;
          edited = false;
          sourceTag = 'auto';
          baseParsedSig = '';
        }
        groups = toGroups(nextParsed); picked.clear(); undo = null; draw();
      },   // the text changed
      words: () => dedupeEditedWords(materializeList().filter(w => w.word)),
      get edited() { return edited; },
    };
  }
  const fitCanvas = {};
  const growArea = ta => { const fit = () => { ta.style.height = 'auto'; ta.style.height = Math.min(Math.max(ta.scrollHeight + 2, 220), 640) + 'px'; }; ta.addEventListener('input', fit); requestAnimationFrame(fit); };
  // Paste box for a lesson that is not saved yet (direct save without askConfirm).
  function addBox({learner, subject, no, onDone, onCancel, fromClipboard = true}) {
    const wrap = make('div', 'fb-edit'), grid = make('div', 'fb-entry-body'), ta = make('textarea', 'fb-edit-text'), words = make('div', 'fb-words');
    ta.placeholder = '粘贴反馈' + (no ? '（L' + no + '）' : '');
    grid.append(ta, words); growArea(ta); const ed = wordEditor(words, () => ta.value);
    const bar = make('div', 'fb-row fb-edit-bar'), date = make('input'); date.type = 'date'; date.className = 'fb-search';
    const num = make('input'); num.type = 'number'; num.min = '1'; num.max = '999'; num.className = 'fb-search fb-no-input'; num.placeholder = '课次'; if (no) { num.value = no; num.disabled = true; }
    const status = make('span', 'fb-meta');
    let timer;
    ta.addEventListener('input', () => { status.classList.remove('fb-warn'); if (status.dataset.dup || status.textContent.includes('完全一样')) { status.textContent = ''; delete status.dataset.dup; } clearTimeout(timer); timer = setTimeout(() => {
      ed.refresh();
      const first = (ta.value.split('\n').find(x => x.trim()) || ''); const d = findDate(first, Number(today().slice(0, 4)));
      if (d && !date.dataset.touched) date.value = d > today() ? (Number(d.slice(0, 4)) - 1) + d.slice(4) : d;
      const n = lessonNo(first); if (n && !no && !num.dataset.touched) num.value = n;
    }, 200); });
    date.onchange = () => { date.dataset.touched = '1'; }; num.oninput = () => { num.dataset.touched = '1'; };
    const save = btn('fb-btn pri', '保存', async () => {
      const body = ta.value.trim(); if (!body) { status.textContent = '先粘贴反馈'; ta.focus(); return; }
      clearTimeout(timer); ed.refresh();
      const n = Number(num.value) || null, ws = ed.words();
      save.disabled = true; status.textContent = '保存中…'; delete status.dataset.dup;
      try {
        let title = (body.split('\n').find(x => x.trim()) || '').trim().slice(0, 120);
        if (n && lessonNo(title) !== n) title = (title ? title + ' ' : subject + ' ') + 'L' + n;   // the list sorts by this number
        const targetBucket = canonicalLearner(learner, allLearners()) || learner;
        const r = await busy('正在保存 ' + (n ? 'L' + n : '这节') + '…', () => saveLesson({learner: targetBucket, subject, lesson_date: date.value || null, title, body}, ws, ed.edited));
        if (r.duplicate) { renderDupNotice(status, r.existing, {learner: targetBucket, targetSubject: subject, allowJump: true, onResolved: async nextSubj => { await lessonIndex(true); if (nextSubj) learnerSubject = nextSubj; onDone && onDone(); }}); save.disabled = false; ta.focus(); return; }
        flash('已保存，新增 ' + r.added + ' 个生词'); await lessonIndex(true); onDone && onDone();
      } catch (e) { status.textContent = '保存失败：' + (e.message || e); save.disabled = false; }
    });
    bar.append(make('span', 'fb-meta', '课次'), num, make('span', 'fb-meta', '日期'), date, save, btn('fb-btn', '取消', () => onCancel && onCancel()), status);
    wrap.append(grid, bar); fillFromClipboard(ta, status);
    return wrap;
  }
  // One lesson = one row: lesson-number badge, date + weekday, the teacher's own title; open → feedback text beside its words, with 编辑.
  function lessonDetails(l, refresh) {
    const d = make('details', 'fb-lesson fb-entry'), s = make('summary');
    const drawHead = () => {
      s.textContent = '';
      const badgeInfo = displayLessonBadge(l);
      const badge = make('span', 'vx-no' + (badgeInfo.short === '—' ? ' none' : ''), badgeInfo.short);
      badge.dataset.fixedCode = badgeInfo.hasFixed ? '1' : '';
      if (badgeInfo.code) badge.dataset.lessonCode = badgeInfo.code;
      const info = make('span', 'vx-info'), when = make('span', 'vx-when', md(l.lesson_date));
      if (l.lesson_date) when.append(make('small', '', weekday(l.lesson_date)));
      const subEl = make('small', 'vx-sub');
      if (badgeInfo.code) subEl.append(make('span', 'vx-code-tag', badgeInfo.code));
      if (l.title) subEl.append(document.createTextNode(l.title));
      info.append(when, subEl);
      const tags = make('span', 'vx-tags');
      if (l.origin === 'mount') tags.append(make('span', 'fb-pill todo', '挂载待补'));
      const isTableLesson = isMountedTableLesson(l);
      const copyTip = isTableLesson ? '复制表格图（可直接粘贴发微信）' : '复制本节生词';
      const copy = iconBtn('vx-copy', SVG_ICON.copy, async e => {
        e.preventDefault(); e.stopPropagation();   // inside <summary>: do not open or close the lesson
        const cached = bodies.has(l.id);
        try {
          const ws = await lessonWords(l.id);
          if (!ws.length) { flash('这节没有识别到生词', true); return; }
          if (isTableLesson || isMountedTableLesson(l)) {
            const ok = await copySatTableImage(ws, vocabTableImageOpts(displayStudent(l.learner) + ' · ' + lessonTag(l), ws.length));
            if (ok) { copy.dataset.copied = '1'; setTimeout(() => { delete copy.dataset.copied; }, 1600); }
            return;
          }
          const ok = await copyPlain(wordsCopyText(subjectOf(l.subject) + (lessonNo(l.title) ? 'L' + lessonNo(l.title) : ''), ws));
          // A browser may refuse the clipboard once the tap is followed by a network read; the words are cached now.
          flash(ok ? '已复制 ' + ws.length + ' 个单词' : cached ? '复制失败，请展开这节手动复制' : '生词已读取，请再点一次复制', !ok);
        } catch (err) { flash('读取本节生词失败：' + (err.message || err), true); }
      }, copyTip, copyTip);
      s.append(badge, info, copy, tags);
      bindLessonMetaEditors({
        summary: s, badge, when,
        badgeTip: lessonBadgeTip(l, badgeInfo),
        getNo: () => badgeInfo.hasFixed ? badgeInfo.fixedNo : lessonNo(l.title),
        getDate: () => l.lesson_date || '',
        onSaveNo: async nextNo => {
          const r = await busy('正在保存固定课号…', () => updateLessonMeta(l, {lesson_no: nextNo}));
          if (r.changed) {
            flash(nextNo ? ('已修改固定课号为 #' + nextNo + (r.lesson_code ? '（' + r.lesson_code + '）' : '')) : '已清除固定课号');
            drawHead();
            refresh && refresh();
          }
        },
        onSaveDate: async nextDate => {
          const r = await busy('正在保存日期…', () => updateLessonMeta(l, {lesson_date: nextDate}));
          if (r.changed) {
            flash(nextDate ? ('已修改日期为 ' + md(nextDate) + (r.lesson_code ? '（' + r.lesson_code + '）' : '')) : '已清除课程日期');
            drawHead();
            refresh && refresh();
          }
        },
      });
    };
    drawHead();
    const body = make('div', 'fb-entry-body'), text = make('pre', 'fb-body', '读取中…'), words = make('div', 'fb-words');
    const tools = make('div', 'fb-row fb-edit-bar');
    const mountsSlot = make('div', 'fb-mounts-slot');
    body.append(text, words); d.append(s, body, tools, mountsSlot);
    const mountLessonTasks = () => {
      ensureLessonMountsInit();
      mountsSlot.hidden = false;
      if (typeof globalThis.wayonLessonMounts?.mountIntoLesson === 'function') {
        mountsSlot.textContent = '';
        globalThis.wayonLessonMounts.mountIntoLesson(mountsSlot, l, {
          client: client(),
          mode,
          getOwnerId: () => activeOwner,
          flash,
          hideTrigger: true,
          hideWhenEmpty: true,
          onLessonChanged: () => refresh && refresh(),
        });
      }
    };
    const view = raw => {
      body.textContent = ''; tools.textContent = '';
      const safeRaw = raw || '';
      text.textContent = safeRaw || (l.origin === 'mount' ? '（本节课为挂载占位课，老师粘贴课堂反馈后将自动合并至此固定课号并保留下方全部挂载任务）' : '');
      body.append(text, words);
      const useTableImg = isMountedTableLesson({...l, body: safeRaw});
      paintWords(words, mergeCustomWords(customWords.get(l.id), parseFeedback(safeRaw)), customWords.get(l.id) ? '生词（已改）' : '生词', subjectOf(l.subject) + (lessonNo(l.title) ? 'L' + lessonNo(l.title) : ''),
        async (i, patch) => { await editLessonWord(l, i, patch); flash('已保存'); view(safeRaw); },
        useTableImg ? {tableImage: true, tableTitle: displayStudent(l.learner) + ' · ' + lessonTag(l)} : {});
      tools.append(iconBtn('fb-lesson-edit', SVG_ICON.edit, () => edit(safeRaw), '编辑', '编辑'));
      mountLessonTasks();
    };
    const edit = (raw, fresh) => {
      body.textContent = ''; tools.textContent = ''; mountsSlot.hidden = true;
      const hadCustom = Boolean(!fresh && customWords.get(l.id));
      const ta = make('textarea', 'fb-edit-text'); ta.value = fresh ? '' : raw; if (fresh) ta.placeholder = '粘贴新反馈'; growArea(ta);
      body.append(ta, words); const ed = wordEditor(words, () => ta.value, fresh ? null : customWords.get(l.id));
      let timer; ta.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => ed.refresh(), 200); });
      const date = make('input'); date.type = 'date'; date.className = 'fb-search'; date.value = l.lesson_date || '';
      // 课程类别：导入时认错了（如「读写」应为「新托福阅读」）可在这里改，下拉给出这个学生已用过的类别。
      const kind = make('input'); kind.type = 'text'; kind.className = 'fb-search fb-kind'; kind.value = l.subject || ''; kind.size = 10; kind.maxLength = 40;
      kind.placeholder = '课程类别'; kind.setAttribute('aria-label', '课程类别');
      const kinds = make('datalist'); kinds.id = 'fb-kinds-' + l.id; kind.setAttribute('list', kinds.id);
      [...new Set([...categoriesOf(l.learner), ...(index || []).filter(x => x.learner === l.learner && x.subject).map(x => x.subject)])].sort().forEach(v => { const o = make('option'); o.value = v; kinds.append(o); });
      const status = make('span', 'fb-meta');
      const save = btn('fb-btn pri', '保存', async () => {
        const next = ta.value.trim(); if (!next) { status.textContent = '内容不能为空'; return; }
        clearTimeout(timer); ed.refresh();
        const subject = cleanKind(kind.value) || l.subject, moved = subject !== l.subject;
        if (next === raw.trim() && (date.value || null) === (l.lesson_date || null) && !ed.edited && !hadCustom && !moved) { view(raw); return; }
        const ws = ed.words();
        save.disabled = true; status.textContent = '保存中…';
        try { if (moved) await keepKind(l.learner, subject); const r = await busy('正在保存…', () => editLesson(l.id, {body: next, lesson_date: date.value || null, words: ws, custom: ed.edited, subject})); raw0 = next; const delta = [r.added ? '新增 ' + r.added : '', r.removed ? '移除 ' + r.removed : ''].filter(Boolean).join(' · '); flash('已保存，共 ' + r.total + ' 词' + (delta ? '（' + delta + '）' : '') + (moved ? ' · 已移到「' + subjectOf(subject) + '」' : '')); drawHead(); view(next); refresh && refresh(); if (moved && open) renderPanel(); }
        catch (e) { status.textContent = '保存失败：' + (e.message || e); save.disabled = false; }
      });
      tools.append(make('span', 'fb-meta', '类别'), kind, kinds, make('span', 'fb-meta', '日期'), date, save, btn('fb-btn', '取消', () => view(raw)), status);
      if (fresh) fillFromClipboard(ta, status); else ta.focus();
    };
    let raw0 = null;
    const load = async () => { if (raw0 === null) { raw0 = (await lessonBody(l.id)) || ''; d.dataset.loaded = '1'; } return raw0; };
    d.addEventListener('toggle', async () => {
      if (!d.open || d.dataset.loaded === '1') return;
      try { view(await load()); } catch (e) { text.textContent = '读取失败：' + (e.message || e); }
    });
    // 左滑「重新导入」：打开编辑，清空正文等你粘贴新的反馈（取消则保持原文）。
    d.addEventListener('fb-reimport', async () => { try { const raw = await load(); edit(raw, true); d.scrollIntoView({block: 'nearest', behavior: 'smooth'}); } catch (e) { flash('读取失败：' + (e.message || e), true); } });
    return d;
  }
  const ICON = {
    quizAdd: SVG_ICON.quizAdd,
    move: SVG_ICON.move,
    userMove: SVG_ICON.userMove,
    trash: SVG_ICON.trash,
    paste: SVG_ICON.paste,
  };
  // Row actions. With a mouse or trackpad (Mac) the icon buttons fade in on the right when the pointer is over the row:
  // a browser cannot tell a finger on the trackpad from momentum, so a two-finger swipe can never feel attached.
  // On touch screens the row follows the finger (touchstart/move/end are exact) and snaps open or closed.
  // canSwipe() lets an opened lesson ignore touch swipes so its text can be read and scrolled.
  let activeSwipe = null, swipeOutsideBound = false;
  function ensureSwipeOutsideClose() {
    if (swipeOutsideBound || typeof document === 'undefined' || !document.addEventListener) return;
    swipeOutsideBound = true;
    document.addEventListener('click', e => {
      if (!activeSwipe) return;
      if (!activeSwipe.wrap.isConnected) { activeSwipe = null; return; }
      if (!activeSwipe.wrap.contains(e.target) && activeSwipe.wrap.classList.contains('open')) activeSwipe.settle(0);
    });
  }
  function swipeable(el, actions, canSwipe) {
    ensureSwipeOutsideClose();
    const wrap = make('div', 'fb-swipe'), inner = make('div', 'fb-swipe-inner'), tray = make('div', 'fb-swipe-tray');
    inner.append(el); wrap.append(inner, tray);
    actions.forEach(a => { const b = make('button', 'fb-swipe-act ' + a.cls); b.type = 'button'; b.innerHTML = ICON[a.icon]; b.title = a.label; b.dataset.tip = a.label; b.setAttribute('aria-label', a.label); b.onclick = e => { e.stopPropagation(); settle(0); a.run(wrap); }; tray.append(b); });
    const width = actions.length * 57;
    wrap.style.setProperty('--tray-w', (actions.length * 38 + 8) + 'px');   // the copy button makes room for every hover icon
    let x = 0, base = 0, x0 = null, y0 = 0, startX = 0, axis = null, lastT = 0, lastX = 0, v = 0;
    const paint = to => { x = to; inner.style.transform = to ? 'translate3d(' + to + 'px,0,0)' : ''; wrap.style.setProperty('--p', Math.min(1, -to / width).toFixed(3)); };
    const settle = to => {
      wrap.classList.remove('dragging'); wrap.classList.toggle('open', to !== 0); paint(to); base = to;
      if (to !== 0) {
        if (activeSwipe && activeSwipe.wrap !== wrap && activeSwipe.wrap.isConnected) activeSwipe.settle(0);
        activeSwipe = {wrap, settle};
      } else if (activeSwipe?.wrap === wrap) {
        activeSwipe = null;
      }
    };
    wrap.addEventListener('touchstart', e => { if (canSwipe && !canSwipe()) { x0 = null; return; } x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; startX = base; axis = null; lastT = 0; v = 0; }, {passive: true});
    wrap.addEventListener('touchmove', e => {
      if (x0 === null) return;
      const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0;
      if (!axis && Math.hypot(dx, dy) > 6) axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';   // vertical = page scroll, leave it alone
      if (axis !== 'x') return;
      wrap.classList.add('dragging'); paint(Math.max(-width, Math.min(0, startX + dx)));
      const t = performance.now(); if (lastT) v = (x - lastX) / Math.max(1, t - lastT); lastT = t; lastX = x;
    }, {passive: true});
    wrap.addEventListener('touchend', () => { if (x0 === null) return; x0 = null; if (axis !== 'x') return; settle((v < -0.3 && x < -width * 0.2) || (x < -width * 0.5 && v <= 0.3) ? -width : 0); });
    return wrap;
  }
  // Collapse a row smoothly before the list is redrawn without it.
  const collapse = el => new Promise(res => {
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return res();
    el.style.height = el.offsetHeight + 'px'; el.style.overflow = 'hidden'; el.getBoundingClientRect();
    el.style.transition = 'height .28s cubic-bezier(.4,0,.2,1), opacity .2s ease, margin .28s ease'; el.style.height = '0px'; el.style.opacity = '0'; el.style.marginBottom = '0px';
    setTimeout(res, 290);
  });
  function renderLearner(k, headEl) {
    const ls = index.filter(l => l.learner === k);
    const bySubject = new Map(); ls.forEach(l => { const s = subjectOf(l.subject); if (!bySubject.has(s)) bySubject.set(s, []); bySubject.get(s).push(l); });
    const subjects = [...bySubject.entries()].sort((a, b) => latestOf(b[1]).localeCompare(latestOf(a[1])));
    kindsOf(k).forEach(n => { if (!bySubject.has(n)) { bySubject.set(n, []); subjects.push([n, bySubject.get(n)]); } });   // hand-added, still empty
    let pick = subjects.some(([n]) => n === learnerSubject) ? learnerSubject : (subjects[0] ? subjects[0][0] : '其他');
    const who = k.replace(/\//g, '、');
    const gapsTotal = subjects.reduce((n, [, list]) => n + gapsOf(list).length, 0);
    const addSlot = make('div', 'fb-lesson fb-adding');
    const openAdd = slot => { if (slot.childElementCount) return; slot.append(addBox({learner: k, subject: pick, no: null, onDone: () => renderPanel(), onCancel: () => { slot.textContent = ''; }})); slot.scrollIntoView({block: 'nearest', behavior: 'smooth'}); };
    // Consolidate student detail header into the single-row .fb-head.fb-topbar
    const head = headEl || root.querySelector('.fb-head') || make('div', 'fb-head fb-topbar');
    head.textContent = '';
    const backBtn = iconBtn('fb-back-btn', SVG_ICON.back, () => { learnerOpen = null; renderPanel(); }, '返回全部学生', '全部学生');
    head.append(backBtn, make('span', 'fb-learner-name', who), make('span', 'fb-pill', ls.length + ' 节'));
    if (gapsTotal) head.append(make('span', 'fb-pill todo', '缺 ' + gapsTotal));
    const acts = make('div', 'fb-topbar-right');
    acts.append(
      iconBtn('fb-add-lesson-btn', SVG_ICON.plus, () => openAdd(addSlot), '添加一节', '添加一节'),
      iconBtn('pri fb-import-btn', SVG_ICON.import, () => openBulk(k), '批量导入反馈', '批量导入反馈')
    );
    head.append(acts);
    root.append(addSlot);
    if (!ls.length && !subjects.length) { root.append(make('div', 'fb-card fb-meta', '暂无反馈')); return; }
    const kindBar = make('div', 'fb-kind-bar'), tabs = make('div', 'fb-tabs fb-subject-tabs'), kindTools = make('div', 'fb-kind-tools'), list = make('div');
    kindBar.append(tabs, kindTools);
    root.append(kindBar, list);
    // ＋ 类别：给这个学生加一个课程类别
    const newKind = async () => {
      const name = await askKind({title: '添加类别', detail: who, okText: '添加'});
      if (!name) return;
      if (bySubject.has(name)) { pick = learnerSubject = name; paint(); flash('「' + name + '」已存在'); return; }
      try { await busy('正在添加类别…', () => addKind(k, name)); pick = learnerSubject = name; flash('已添加「' + name + '」'); renderPanel(); } catch (e) { flash('添加失败：' + (e.message || e), true); }
    };
    // ✎：修改当前类别（改名 / 合并 / 删除空类别）
    const manageKind = async name => {
      const items = bySubject.get(name) || [], others = subjects.map(([n]) => n).filter(n => n !== name);
      const r = await askKind({title: '修改类别「' + name + '」', detail: who + ' · ' + items.length + ' 节', value: name, options: others, okText: '保存', removeText: items.length ? '' : '删除'});
      if (!r) return;
      if (r.remove) {
        if (!await askConfirm('删除类别？', who + ' · 移除空类别「' + name + '」。', '删除', true)) return;
        try { await busy('正在删除类别…', () => removeKind(k, name)); if (pick === name) learnerSubject = null; flash('已删除「' + name + '」'); renderPanel(); } catch (e) { flash('删除失败：' + (e.message || e), true); }
        return;
      }
      if (r === name) return;
      const merge = bySubject.has(r);
      if (!await askConfirm(merge ? '合并类别？' : '改名类别？', who + ' · 「' + name + '」' + items.length + ' 节 → 「' + r + '」。', merge ? '合并' : '保存')) return;
      try { const n = await busy('正在修改类别…', () => renameCategory(k, name, r)); pick = learnerSubject = r; flash((merge ? '已合并到「' : '已改名为「') + r + '」' + (n ? '，' + n + ' 节' : '')); renderPanel(); } catch (e) { flash('修改失败：' + (e.message || e), true); }
    };
    // 单节移动：把这一节放到别的类别（可新建）。
    const moveOne = async (l, label) => {
      const from = subjectOf(l.subject), others = subjects.map(([n]) => n).filter(n => n !== from);
      const to = await askKind({title: '移到其他类别', detail: who + ' · ' + label, options: others, okText: '移动'});
      if (!to || to === from) return;
      try { await busy('正在移动…', async () => { await keepKind(k, to); await moveLessons(k, [l.id], to); }); pick = learnerSubject = subjectOf(to); flash('已移到「' + subjectOf(to) + '」'); renderPanel(); } catch (e) { flash('移动失败：' + (e.message || e), true); }
    };
    const paint = () => {
      tabs.textContent = ''; list.textContent = ''; kindTools.textContent = '';
      subjects.forEach(([name, items]) => { const b = btn(name === pick ? 'on' : '', name + ' ' + items.length, () => { pick = learnerSubject = name; addSlot.textContent = ''; paint(); }); b.title = '双击修改类别'; b.addEventListener('dblclick', () => manageKind(name)); tabs.append(b); });
      kindTools.append(
        iconBtn('fb-kind-edit', SVG_ICON.edit, () => manageKind(pick), '修改当前类别', '修改类别'),
        iconBtn('fb-kind-add', SVG_ICON.plus, newKind, '添加课程类别', '添加类别')
      );
      const items = bySubject.get(pick) || [], gaps = gapsOf(items), hidden = hiddenGaps(items);
      if (!items.length) list.append(make('div', 'fb-card fb-meta', '暂无课程'));
      if (gaps.length || hidden.length) {
        const note = make('div', 'fb-gap');
        if (gaps.length) note.append(make('span', '', '缺 ' + gaps.length + ' 节'));
        if (hidden.length) {
          note.append(make('span', 'fb-gap-hidden', '已略 ' + hidden.map(n => 'L' + n).join('、')));
          note.append(iconBtn('fb-gap-restore', SVG_ICON.reparse, async () => {
            try { await busy('正在恢复…', () => setIgnored(k, pick, hidden, false)); flash('已恢复'); paint(); } catch (e) { flash('恢复失败：' + (e.message || e), true); }
          }, '恢复缺课提示', '恢复缺课提示'));
        }
        list.append(note);
      }
      let prev = null;   // missing lesson numbers sit where they belong, as dashed rows
      const dispatchLesson = async (l, label) => {
        try {
          const lib = await busy('正在读取本节生词…', () => vocabFor([l.learner]));
          const rows = await rowsForLesson(l, lib);
          if (!rows.length) { flash('这节没有识别到生词', true); return; }
          await openAddToTodayQuizModal(who, k, rows, {lessonLabel: label});
        } catch (e) { flash('读取本节生词失败：' + (e.message || e), true); }
      };
      items.slice().sort(byCourseOrder).forEach(l => {
        const bInfo = displayLessonBadge(l);
        const n = bInfo.hasFixed ? null : lessonNo(l.title);
        if (n && prev && prev - n > 1 && prev - n <= 20) for (let m = prev - 1; m > n; m--) if (gaps.includes(m)) list.append(missingRow(m));
        if (n) prev = n;
        const d = lessonDetails(l, () => paint());
        const label = [subjectOf(l.subject), bInfo.short !== '—' ? bInfo.short : '', bInfo.code || md(l.lesson_date)].filter(Boolean).join(' · ');
        const wrapped = swipeable(d, [
          {icon: 'quizAdd', cls: 'blue fb-act-dispatch', label: '派发单词给学生', run: () => dispatchLesson(l, label)},
          {icon: 'move', cls: 'blue', label: '移到其他类别', run: () => moveOne(l, label)},
          {icon: 'userMove', cls: 'blue', label: '移给其他学生', run: () => openOrganizeVocab(k, {tab: 'move', lessonId: l.id})},
          {icon: 'paste', cls: 'blue', label: '重新导入', run: () => { d.open = true; d.dispatchEvent(new CustomEvent('fb-reimport')); }},
          {icon: 'trash', cls: 'red', label: '删除这节反馈', run: async row => {
            if (!await askConfirm('删除这节反馈？', who + ' · ' + label + ' 将从列表隐藏，原文与词库保留。', '删除', true)) return;
            try { await busy('正在删除 ' + label + '…', () => archiveLesson(l.id)); await collapse(row); flash('已删除 ' + label); renderPanel(); } catch (e) { flash('删除失败：' + (e.message || e), true); }
          }},
        ], () => !d.open);
        list.append(wrapped);
        if (highlightLessonId && highlightLessonId === l.id) {
          highlightLessonId = '';
          d.open = true;
          d.dispatchEvent(new Event('toggle'));
          setTimeout(() => d.scrollIntoView?.({block: 'nearest', behavior: 'smooth'}), 0);
        }
      });
      const bottom = make('div', 'fb-lesson fb-adding'), bottomWrap = make('div', 'fb-add-bottom-wrap');
      bottomWrap.append(iconBtn('fb-add-bottom', SVG_ICON.plus, () => openAdd(bottom), '添加一节', '添加一节'));
      list.append(bottomWrap, bottom);
    };
    function missingRow(m) {
      const row = make('div', 'fb-lesson fb-missing'), slot = make('div', 'fb-lesson fb-adding');
      const fill = {click: () => {}};   // opened by the swipe button or by clicking the row
      row.append(make('span', 'vx-no none', 'L' + m), make('span', 'fb-meta', '缺失'));
      row.style.cursor = 'pointer';
      row.addEventListener('click', () => { if (!row.closest('.fb-swipe.open')) fill.onclick(); });
      const wrap = swipeable(row, [
        {icon: 'paste', cls: 'blue', label: '导入这节反馈', run: () => fill.click()},
        {icon: 'trash', cls: 'red', label: '清除缺课行', run: async row => {
          if (!await askConfirm('清除缺课行？', who + ' · ' + pick + ' 将不再提示 L' + m + ' 缺课。', '清除', true)) return;
          try { await busy('正在清除 L' + m + '…', () => setIgnored(k, pick, [m], true)); await collapse(row); flash('L' + m + ' 已清除'); paint(); } catch (e) { flash('清除失败：' + (e.message || e), true); }
        }},
      ]);
      fill.onclick = fill.click = () => { wrap.replaceWith(slot); slot.append(addBox({learner: k, subject: pick, no: m, onDone: () => renderPanel(), onCancel: () => { slot.textContent = ''; slot.replaceWith(wrap); }})); };
      wrap.classList.add('slim');
      return wrap;
    }
    paint();
  }

  // ---------- 全新「词库」中心（Apple Ink 单色极简 + 纯图标 + 零说明） ----------
  function detectActiveMemberSet() {
    const active = new Set();
    const addRaw = v => {
      if (typeof v !== 'string' || !v.trim()) return;
      for (const m of canonicalMemberList(v, {sort: false})) active.add(m.toLowerCase());
    };
    try {
      const raw = pageData();
      for (const [k, val] of Object.entries(raw || {})) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Array.isArray(val)) val.forEach(r => { addRaw(r?.[0]); addRaw(r?.[4]); });
      }
      Object.values(raw?._sess || {}).forEach(arr => Array.isArray(arr) && arr.forEach(r => addRaw(r?.[0])));
      Object.values(raw?._plan || {}).forEach(arr => Array.isArray(arr) && arr.forEach(r => { addRaw(r?.[0]); addRaw(r?.[4]); }));
      Object.values(raw?._notice || {}).forEach(arr => Array.isArray(arr) && arr.forEach(r => addRaw(r?.[0])));
      (raw?._chasing || []).forEach(r => { addRaw(r?.name); });
    } catch {}
    const recentCutoff = addDays(today(), -60);
    (index || []).forEach(l => {
      if (l?.lesson_date && l.lesson_date >= recentCutoff) addRaw(l.learner);
    });
    return active;
  }
  function buildVocabGroups(allLessons, allWords, allMounts = []) {
    const rawNames = new Set();
    (allLessons || []).forEach(l => { if (l?.learner) rawNames.add(l.learner); });
    (allWords || []).forEach(w => { if (w && !w.archived && w.learner) rawNames.add(w.learner); });
    const sentenceMounts = (allMounts || []).filter(m => m && !m.archived_at && String(m.mount_type || '') === 'sentence_build');
    sentenceMounts.forEach(m => { if (m?.learner) rawNames.add(m.learner); });
    const allArr = [...rawNames].filter(Boolean);
    const bySig = new Map();
    for (const raw of allArr) {
      const mems = canonicalMemberList(raw, {sort: true});
      const sig = mems.map(m => m.toLowerCase()).join('|') || raw.toLowerCase();
      if (!bySig.has(sig)) bySig.set(sig, {sig, members: mems, isGroup: mems.length > 1, buckets: [], lessons: [], words: [], mounts: [], mountCount: 0, sentenceCount: 0, latest: ''});
      bySig.get(sig).buckets.push(raw);
    }
    const activeMembers = detectActiveMemberSet();
    const dayStr = today();
    const lessonsByLearner = new Map();
    (allLessons || []).forEach(l => {
      if (!l?.learner) return;
      if (!lessonsByLearner.has(l.learner)) lessonsByLearner.set(l.learner, []);
      lessonsByLearner.get(l.learner).push(l);
    });
    const wordsByLearner = new Map();
    (allWords || []).forEach(w => {
      if (!w || w.archived || !w.learner) return;
      if (!wordsByLearner.has(w.learner)) wordsByLearner.set(w.learner, []);
      wordsByLearner.get(w.learner).push(w);
    });
    const groups = [];
    for (const g of bySig.values()) {
      g.primary = canonicalLearner(g.buckets[0], g.buckets) || g.buckets[0];
      g.display = formatLearnerDisplay(g.primary);
      // Collect lessons & deduplicate cross-alias visual duplicates for accurate lesson count
      const rawLessons = g.buckets.flatMap(b => lessonsByLearner.get(b) || []);
      const seenSlot = new Set();
      g.lessons = [];
      for (const l of rawLessons) {
        const no = lessonNo(l.title), subj = subjectOf(l.subject);
        const slotKey = (l.lesson_date && no) ? (l.lesson_date + '|' + subj + '|' + no) : (l.body_sha256 || l.id);
        if (seenSlot.has(slotKey)) continue;
        seenSlot.add(slotKey);
        g.lessons.push(l);
        if (l.lesson_date && l.lesson_date > g.latest) g.latest = l.lesson_date;
      }
      // Attach sentence_build mounts matching this group's lessons or learner buckets
      const lessonIdSet = new Set(rawLessons.map(l => l.id).filter(Boolean));
      const bucketSet = new Set(g.buckets);
      const seenMount = new Set();
      g.mounts = [];
      for (const m of sentenceMounts) {
        if (!m || seenMount.has(m.id)) continue;
        const hit = (m.lesson_id && lessonIdSet.has(m.lesson_id)) || (m.learner && bucketSet.has(m.learner));
        if (!hit) continue;
        seenMount.add(m.id);
        g.mounts.push(m);
        if (m.lesson_date && m.lesson_date > g.latest) g.latest = m.lesson_date;
      }
      g.mountCount = g.mounts.length;
      g.sentenceCount = g.mounts.reduce((s, m) => s + (Array.isArray(m.items) && m.items.length ? m.items.length : 1), 0);
      // Collect words & deduplicate across alias buckets by wordKey for clean overview counts
      const wordMap = new Map();
      for (const b of g.buckets) {
        for (const w of (wordsByLearner.get(b) || [])) {
          const k = wordKey(w.word);
          if (!k) continue;
          const prev = wordMap.get(k);
          if (!prev) {
            wordMap.set(k, {...w, _aliases: [w]});
          } else {
            const merged = {...prev, ...mergeVocabStatsPatch(prev, w), _aliases: [...prev._aliases, w]};
            if (b === g.primary) { merged.id = w.id; merged.learner = w.learner; merged.lesson_id = w.lesson_id || prev.lesson_id; }
            wordMap.set(k, merged);
          }
          if (w.lesson_date && w.lesson_date > g.latest) g.latest = w.lesson_date;
        }
      }
      g.words = [...wordMap.values()];
      g.wrongCount = g.words.filter(w => (w.wrong_count || 0) > 0).length;
      g.dueCount = g.words.filter(w => w.due_date && w.due_date <= dayStr).length;
      g.isActive = g.members.some(m => activeMembers.has(m.toLowerCase()));
      groups.push(g);
    }
    return groups.sort((a, b) => (b.latest || '').localeCompare(a.latest || '') || b.words.length - a.words.length || a.display.localeCompare(b.display, 'zh'));
  }
  function detectDuplicatePairs(allLessons, allWords) {
    const groups = buildVocabGroups(allLessons, allWords);
    const pairs = [];
    for (const g of groups) {
      if (g.buckets.length < 2) continue;
      for (const b of g.buckets) {
        if (b !== g.primary) pairs.push({source: b, target: g.primary, display: g.display});
      }
    }
    return pairs;
  }
  function collectTodayDispatchCandidates(day, primaryLearner, studentDisplay) {
    const data = pageData();
    const scheduled = scheduledQuizSet(day);
    const extraMap = readQuizExtra(day);
    const aliasMap = buildDataAliasMap();
    const byKey = new Map();
    const ensure = rawName => {
      const clean = canonicalQuizStudent(rawName, scheduled, extraMap) || displayStudent(rawName);
      if (!clean) return null;
      const k = normSearch(clean);
      let hit = byKey.get(k);
      if (!hit) {
        const dup = [...byKey.values()].find(e => sameSinglePerson(e.name, clean));
        if (dup) return dup;
        hit = {
          key: k,
          name: clean,
          isCurrent: false,
          isClass: false,
          isStudy: false,
          isExtra: false,
          currentRank: 9999,
          classTimes: new Set(),
          extraReason: '',
          searchEntry: buildLearnerSearchEntry(clean, [], aliasMap),
        };
        byKey.set(k, hit);
      } else if (hit.name === hit.name.toLowerCase() && clean !== clean.toLowerCase()) {
        hit.name = clean;
      }
      return hit;
    };
    const splitNames = raw => {
      const mems = canonicalMemberList(raw, {sort: false});
      if (mems.length) return mems;
      return String(raw || '').split(LEARNER_SPLIT_RE).map(x => displayStudent(x)).filter(Boolean);
    };
    // 1. Current folder's students (prioritized at top, preserving folder display order)
    splitNames(studentDisplay || primaryLearner).forEach((m, idx) => {
      const e = ensure(m);
      if (e) { e.isCurrent = true; if (idx < e.currentRank) e.currentRank = idx; }
    });
    splitNames(primaryLearner || studentDisplay).forEach((m, idx) => {
      const e = ensure(m);
      if (e) { e.isCurrent = true; if (idx + 100 < e.currentRank) e.currentRank = idx + 100; }
    });
    // 2. Today's scheduled classes & self-study rows in DATA[day] / _sess[day] / quizRows / studyCardsFor
    try {
      if (typeof quizRows === 'function') {
        for (const r of (quizRows(data?.[day] || []) || [])) {
          const slot = String(r?.[1] || '').trim();
          const isSt = /自习/.test(slot);
          splitNames(r?.[0]).forEach(m => {
            const e = ensure(m);
            if (!e) return;
            if (isSt) e.isStudy = true;
            else { e.isClass = true; if (slot) e.classTimes.add(slot); }
          });
        }
      }
    } catch {}
    for (const r of (Array.isArray(data?.[day]) ? data[day] : [])) {
      const slot = String(r?.[1] || '').trim();
      const isSt = /自习/.test(slot);
      splitNames(r?.[0]).forEach(m => {
        const e = ensure(m);
        if (!e) return;
        if (isSt) e.isStudy = true;
        else { e.isClass = true; if (slot) e.classTimes.add(slot); }
      });
    }
    for (const s of (Array.isArray(data?._sess?.[day]) ? data._sess[day] : [])) {
      if (!Array.isArray(s) || !s[0]) continue;
      if (s[4] === '线上') continue;
      const slot = String(s[1] || '').trim();
      const isSt = /自习/.test(slot) || /自习/.test(String(s[2] || ''));
      splitNames(s[0]).forEach(m => {
        const e = ensure(m);
        if (!e) return;
        if (isSt) e.isStudy = true;
        else { e.isClass = true; if (slot) e.classTimes.add(slot); }
      });
    }
    for (const card of studyCardsFor(day)) {
      splitNames(card?.studentName).forEach(m => {
        const e = ensure(m);
        if (e) e.isStudy = true;
      });
    }
    for (const ex of extraQuizStudents(day)) {
      const e = ensure(ex.student);
      if (e && !e.isClass && !e.isStudy) { e.isExtra = true; e.extraReason = ex.reason || '今日抽背'; }
    }
    // 3. Remaining learners across vocab bank, cached words, and all scheduled days in DATA
    for (const b of allLearners()) {
      splitNames(b).forEach(m => ensure(m));
    }
    if (Array.isArray(allVocabCache)) {
      for (const w of allVocabCache) {
        if (w && !w.archived && w.learner) splitNames(w.learner).forEach(m => ensure(m));
      }
    }
    for (const [k, rows] of Object.entries(data || {})) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !Array.isArray(rows)) continue;
      rows.forEach(r => splitNames(r?.[0]).forEach(m => ensure(m)));
    }
    for (const rows of Object.values(data?._sess || {})) {
      if (!Array.isArray(rows)) continue;
      rows.forEach(s => { if (Array.isArray(s) && s[0]) splitNames(s[0]).forEach(m => ensure(m)); });
    }
    const all = [...byKey.values()];
    all.sort((a, b) => {
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
      const aToday = a.isClass || a.isStudy || a.isExtra;
      const bToday = b.isClass || b.isStudy || b.isExtra;
      if (aToday !== bToday) return aToday ? -1 : 1;
      if (a.isCurrent && b.isCurrent && a.currentRank !== b.currentRank) return a.currentRank - b.currentRank;
      if (a.isClass !== b.isClass) return a.isClass ? -1 : 1;
      if (a.isStudy !== b.isStudy) return a.isStudy ? -1 : 1;
      return a.name.localeCompare(b.name, 'zh');
    });
    return all;
  }
  async function openAddToTodayQuizModal(studentDisplay, primaryLearner, selectedRows, opts = {}) {
    if (!selectedRows.length) return;
    let targetDay = opts.day || curDay();
    const titleSuffix = opts.lessonLabel ? (' · ' + opts.lessonLabel) : (studentDisplay ? (' · ' + studentDisplay) : '');
    const o = overlay('派发今日抽背' + titleSuffix);
    if (!index && (mode === 'cloud' || mode === 'preview' || mode === 'pending')) {
      try { await ready(); if ((mode === 'cloud' || mode === 'preview') && !index) await lessonIndex(); } catch {}
    }
    const customAdded = [];
    const buildCandidatesForDay = d => {
      const base = collectTodayDispatchCandidates(d, primaryLearner, studentDisplay);
      const seen = new Set(base.map(c => c.key));
      for (const ca of customAdded) {
        if (!seen.has(ca.key)) { base.push(ca); seen.add(ca.key); }
      }
      return base;
    };
    let candidates = buildCandidatesForDay(targetDay);
    const getCurCandidates = () => candidates.filter(c => c.isCurrent);
    const getTodayCandidates = () => candidates.filter(c => c.isClass || c.isStudy);
    const curCandidatesInit = getCurCandidates();
    const curActiveToday = curCandidatesInit.filter(c => c.isClass || c.isStudy || c.isExtra);
    const chosenKeys = new Set((curActiveToday.length ? curActiveToday : curCandidatesInit).map(c => c.key));
    if (!chosenKeys.size && candidates[0]) chosenKeys.add(candidates[0].key);
    const firstPickedName = candidates.find(c => chosenKeys.has(c.key))?.name || displayStudent(primaryLearner) || studentDisplay;
    let phase = opts.defaultPhase || vqTab.get(firstPickedName) || '课前';
    let showAllStudents = Boolean(opts.showAllStudents);

    const topRow = make('div', 'vx-dispatch-top');
    const tabs = make('div', 'fb-tabs');
    const paintTabs = () => {
      tabs.textContent = '';
      ['课前', '课后', '补充', '错词'].forEach(p => tabs.append(btn(phase === p ? 'on' : '', p, () => { phase = p; paintTabs(); })));
    };
    paintTabs();
    const dayIn = make('input');
    dayIn.type = 'date';
    dayIn.className = 'fb-search vx-dispatch-date';
    dayIn.value = targetDay;
    dayIn.setAttribute('aria-label', '派发日期');
    dayIn.dataset.tip = '选择派发到哪一天的抽背清单';
    dayIn.title = '选择派发到哪一天的抽背清单';
    const wordInfo = make('span', 'fb-pill', '共 ' + selectedRows.length + ' 词');
    topRow.append(tabs, dayIn, wordInfo);

    const bar = make('div', 'vx-dispatch-bar');
    const search = prepSearchInput(make('input'), '搜任意同学（姓名 / 拼音首字母）', '搜索派发学生');
    search.className = 'fb-search';
    const quickCurBtn = curCandidatesInit.length ? btnSpan('vx-quick-pill', '当前学生' + (curCandidatesInit.length > 1 ? ' · ' + curCandidatesInit.length : ''), () => {
      const curList = getCurCandidates();
      const allOn = curList.every(c => chosenKeys.has(c.key)) && chosenKeys.size === curList.length;
      chosenKeys.clear();
      if (!allOn) curList.forEach(c => chosenKeys.add(c.key));
      paintList();
    }) : null;
    const quickTodayBtn = btnSpan('vx-quick-pill vx-quick-today', '', () => {
      const todayList = getTodayCandidates();
      if (!todayList.length) return;
      const allOn = todayList.every(c => chosenKeys.has(c.key)) && chosenKeys.size === todayList.length;
      chosenKeys.clear();
      if (!allOn) todayList.forEach(c => chosenKeys.add(c.key));
      paintList();
    });
    const quickAllBtn = btnSpan('vx-quick-pill vx-quick-all', '', () => {
      showAllStudents = !showAllStudents;
      paintList();
    });
    quickAllBtn.dataset.tip = '展开全部同学，可派发给任意学生';
    quickAllBtn.title = '展开全部同学，可派发给任意学生';
    if (quickCurBtn) bar.append(quickCurBtn);
    bar.append(quickTodayBtn, quickAllBtn, search);

    const syncWrap = make('label', 'vx-dispatch-sync-wrap');
    const syncToBankCb = make('input');
    syncToBankCb.type = 'checkbox';
    syncToBankCb.checked = Boolean(opts.syncToBank);
    syncToBankCb.setAttribute('aria-label', '同时写入对方词库');
    syncWrap.append(
      syncToBankCb,
      make('span', '', '同时写入对方词库'),
      make('span', 'vx-dispatch-sync-hint', '派发给其他同学时同步建表归档')
    );

    const listWrap = make('div', 'vx-dispatch-list');
    const footMeta = make('span', 'fb-meta');
    const sourceNamesSet = new Set([
      ...canonicalMemberList(primaryLearner || '', {sort: false}),
      ...canonicalMemberList(studentDisplay || '', {sort: false}),
    ].map(x => String(x || '').trim().toLowerCase()).filter(Boolean));

    const go = btnSpan('fb-btn pri', '加入', async () => {
      const targets = candidates.filter(c => chosenKeys.has(c.key));
      if (!targets.length) { flash('请至少选择 1 名学生', true); return; }
      go.disabled = true;
      try {
        const stagedItems = selectedRows.map(r => (r.vocab_id !== undefined && !r.id) ? {...r} : fromRow(r, r.lesson_id || null));
        if (stagedItems.some(it => it._pending)) {
          await materializeItems(stagedItems);
          allVocabCache = null;
        }
        let schedRows = [];
        try { if (typeof quizRows === 'function') schedRows = quizRows(pageData()?.[targetDay] || []) || []; } catch {}
        let maxAdded = 0;
        let syncedBankCount = 0;
        const wantBankSync = Boolean(syncToBankCb.checked);
        const srcLesson = opts.lessonObj || null;
        const srcSubj = srcLesson?.subject || (isAllSatRows(selectedRows) ? 'SAT' : (stagedItems[0]?.subject || itemSubject(stagedItems[0]) || null));
        const srcDate = srcLesson?.lesson_date || selectedRows[0]?.lesson_date || targetDay;
        const srcTitle = srcLesson?.title || (opts.lessonLabel ? (srcDate + ' ' + opts.lessonLabel + ' 课堂生词') : (srcDate + ' ' + (srcSubj || '生词') + ' 课堂生词'));
        for (const t of targets) {
          const targetStudent = t.name;
          let itemsForTarget = stagedItems;
          const isOtherStudent = !sourceNamesSet.has(String(targetStudent || '').trim().toLowerCase());
          if (wantBankSync && isOtherStudent) {
            const targetLearner = canonicalLearner(targetStudent, allLearners()) || targetStudent;
            const bankWords = stagedItems.map(it => ({
              word: it.word,
              pos: it.pos || null,
              meaning: it.meaning || '',
              extra: it.extra || null,
              subject: it.subject || srcSubj || null,
              lesson_date: srcDate,
            }));
            let clonedLessonId = null;
            if (srcLesson || isSatSubject(srcSubj)) {
              const body = isSatSubject(srcSubj)
                ? buildSatLessonBody(srcTitle, bankWords)
                : [srcTitle, '', ...bankWords.map((w, i) => (i + 1) + '. ' + w.word + (w.pos ? ' ' + formatSatPos(w.pos) : '') + (w.meaning ? ' ' + w.meaning : ''))].join('\n');
              const saved = await saveLesson({learner: targetLearner, subject: srcSubj || 'SAT', lesson_date: srcDate, title: srcTitle, body}, bankWords, true);
              clonedLessonId = saved?.id || saved?.existing?.id || null;
              if (saved?.duplicate) {
                await addVocab(targetLearner, bankWords.map(w => ({...w, lesson_id: clonedLessonId})));
              }
            } else {
              await addVocab(targetLearner, bankWords);
            }
            allVocabCache = null;
            dropVocabCache(targetLearner);
            syncedBankCount++;
            try {
              const recipientRows = await vocabFor([targetLearner]);
              const byWord = new Map(recipientRows.map(r => [wordKey(r.word), r]));
              itemsForTarget = stagedItems.map(it => {
                const match = byWord.get(wordKey(it.word));
                return match ? fromRow(match, match.lesson_id || clonedLessonId || null) : {...it};
              });
            } catch {}
          }

          const lists = await getLists(targetDay, targetStudent);
          const curItems = lists[phase] || (lists[phase] = []);
          const haveKey = new Set(curItems.map(x => entryKey(x)));
          let added = 0;
          for (const it of itemsForTarget) {
            const k = entryKey(it);
            if (!k || haveKey.has(k)) continue;
            if (curItems.length >= MAX_QUIZ_ITEMS) { flash('单份抽背清单最多 ' + MAX_QUIZ_ITEMS + ' 项', true); break; }
            haveKey.add(k);
            const subj = it.subject || itemSubject(it);
            curItems.push(subj ? {...it, subject: subj} : {...it});
            added++;
          }
          if (added > 0 && !isMultiBatchPhase(phase)) {
            try {
              const normCur = flattenGroupedItems(await feedbackOrder(curItems), {phase});
              curItems.splice(0, curItems.length, ...normCur);
            } catch {}
          }
          if (added > maxAdded) maxAdded = added;
          if (phase === '补充') freshSuppLists.add(targetDay + '|' + targetStudent);
          if (phase === '错词') freshWrongLists.add(targetDay + '|' + targetStudent);
          const targetCacheKey = targetDay + '|' + targetStudent;
          let cachedTarget = listCache.get(targetCacheKey);
          if (!cachedTarget) {
            cachedTarget = lists;
            listCache.set(targetCacheKey, cachedTarget);
          } else if (cachedTarget[phase] !== curItems) {
            cachedTarget[phase] = curItems;
          }
          vqTab.set(targetStudent, phase);
          saveList(targetDay, targetStudent, phase, {items: curItems});
          await flushSaveKey(targetDay + '|' + targetStudent + '|' + phase);
          const inDefaultQuizRows = schedRows.some(r => displayStudent(r?.[0]) === targetStudent || sameSinglePerson(r?.[0], targetStudent));
          if (!inDefaultQuizRows) saveQuizExtra(targetDay, targetStudent, true);
        }
        o.close();
        const namesLabel = targets.map(t => t.name).join('、');
        const dayLabel = targetDay === curDay() ? '今日' : (md(targetDay) + ' ');
        const syncNote = syncedBankCount ? '，已同步写入词库' : '';
        flash(maxAdded
          ? ('已加入' + dayLabel + phase + '抽背 · ' + namesLabel + '（' + maxAdded + ' 词' + syncNote + '）')
          : ('所选单词已在 ' + namesLabel + ' ' + dayLabel + phase + '清单中' + (syncedBankCount ? '（已同步写入词库）' : '')));
        decorateQuiz();
        syncExtraQuizCards();
        syncNoticePreQuizChips(targetDay);
        syncPlanQuizHost();
        refreshVocabLists();
      } catch (e) { flash('加入失败：' + (e.message || e), true); go.disabled = false; }
    });

    const syncQuickPills = () => {
      const curList = getCurCandidates();
      const todayList = getTodayCandidates();
      quickTodayBtn.hidden = todayList.length === 0;
      quickTodayBtn.textContent = (targetDay === curDay() ? '今日上课/自习 · ' : md(targetDay) + ' 上课/自习 · ') + todayList.length;
      quickAllBtn.textContent = '全部学生 · ' + candidates.length;
      quickAllBtn.classList.toggle('on', showAllStudents);
      if (quickCurBtn) quickCurBtn.classList.toggle('on', curList.length > 0 && curList.every(c => chosenKeys.has(c.key)) && chosenKeys.size === curList.length);
      quickTodayBtn.classList.toggle('on', todayList.length > 0 && todayList.every(c => chosenKeys.has(c.key)) && chosenKeys.size === todayList.length);
    };

    const syncFooter = () => {
      const picked = candidates.filter(c => chosenKeys.has(c.key));
      footMeta.textContent = picked.length ? ('已选 ' + picked.length + ' 人：' + picked.slice(0, 3).map(c => c.name).join('、') + (picked.length > 3 ? ' 等' : '')) : '未选择学生';
      go.disabled = picked.length === 0;
      syncQuickPills();
    };

    const makeRow = c => {
      const on = chosenKeys.has(c.key);
      const row = make('label', 'vx-dispatch-row' + (on ? ' is-picked' : ''));
      row.dataset.student = c.name;
      const cb = make('input'); cb.type = 'checkbox'; cb.checked = on; cb.value = c.name;
      cb.setAttribute('aria-label', '选择 ' + c.name);
      cb.onchange = () => {
        if (cb.checked) chosenKeys.add(c.key);
        else chosenKeys.delete(c.key);
        row.classList.toggle('is-picked', cb.checked);
        syncFooter();
      };
      const nameEl = make('span', 'vx-dispatch-name', c.name);
      const badges = make('span', 'vx-dispatch-badges');
      const dayTag = targetDay === curDay() ? '今日' : (md(targetDay) + ' ');
      if (c.isCurrent) badges.append(make('span', 'fb-pill cur', '当前学生'));
      if (c.isClass) {
        const tm = [...c.classTimes][0] || '';
        badges.append(make('span', 'fb-pill ok', tm ? dayTag + '上课 ' + tm : dayTag + '上课'));
      }
      if (c.isStudy) badges.append(make('span', 'fb-pill todo', dayTag + '自习'));
      if (!c.isClass && !c.isStudy && c.isExtra) badges.append(make('span', 'fb-pill', c.extraReason || (dayTag + '抽背')));
      row.append(cb, nameEl, badges);
      return row;
    };

    const addCustomStudent = rawName => {
      const clean = displayStudent(rawName);
      if (!clean) return;
      const key = normSearch(clean);
      if (!candidates.some(c => c.key === key)) {
        const aliasMap = buildDataAliasMap();
        const entry = {
          key,
          name: clean,
          isCurrent: false,
          currentRank: 9999,
          isClass: false,
          isStudy: false,
          isExtra: false,
          classTimes: new Set(),
          extraReason: '',
          searchEntry: buildLearnerSearchEntry(clean, [], aliasMap),
        };
        customAdded.push(entry);
        candidates.push(entry);
      }
      chosenKeys.add(key);
      search.value = '';
      paintList();
    };

    const paintList = () => {
      listWrap.textContent = '';
      const rawQ = search.value.trim();
      if (rawQ) {
        const matches = candidates
          .filter(c => matchStudentSearch(c.searchEntry, rawQ))
          .sort((a, b) => (a.isCurrent !== b.isCurrent ? (a.isCurrent ? -1 : 1) : rankStudentSearch(a.searchEntry, rawQ) - rankStudentSearch(b.searchEntry, rawQ)));
        if (!matches.length) listWrap.append(make('div', 'vq-empty', '词库中未找到「' + rawQ + '」'));
        else matches.slice(0, 50).forEach(c => listWrap.append(makeRow(c)));
        const hasExact = matches.some(c => c.name.toLowerCase() === rawQ.toLowerCase());
        if (!hasExact && rawQ.length <= 32) {
          listWrap.append(btnSpan('vx-dispatch-add-custom', '+ 添加并勾选「' + rawQ + '」', () => addCustomStudent(rawQ)));
        }
        syncFooter();
        return;
      }
      const curList = candidates.filter(c => c.isCurrent);
      const todayOtherList = candidates.filter(c => !c.isCurrent && (c.isClass || c.isStudy || c.isExtra));
      const extraPickedList = candidates.filter(c => !c.isCurrent && !c.isClass && !c.isStudy && !c.isExtra && chosenKeys.has(c.key));
      const restAllList = showAllStudents
        ? candidates.filter(c => !c.isCurrent && !c.isClass && !c.isStudy && !c.isExtra && !chosenKeys.has(c.key))
        : [];
      if (curList.length) {
        listWrap.append(make('div', 'vx-dispatch-sec', '当前学生'));
        curList.forEach(c => listWrap.append(makeRow(c)));
      }
      if (todayOtherList.length) {
        listWrap.append(make('div', 'vx-dispatch-sec', targetDay === curDay() ? '今日上课 / 自习学生' : (md(targetDay) + ' 上课 / 自习学生')));
        todayOtherList.forEach(c => listWrap.append(makeRow(c)));
      }
      if (extraPickedList.length) {
        listWrap.append(make('div', 'vx-dispatch-sec', '已选其他学生'));
        extraPickedList.forEach(c => listWrap.append(makeRow(c)));
      }
      if (restAllList.length) {
        listWrap.append(make('div', 'vx-dispatch-sec', '其他同学'));
        restAllList.forEach(c => listWrap.append(makeRow(c)));
      }
      if (!curList.length && !todayOtherList.length && !extraPickedList.length && !restAllList.length) {
        const fallback = candidates.slice(0, 20);
        if (!fallback.length) listWrap.append(make('div', 'vq-empty', '暂无可选学生'));
        else fallback.forEach(c => listWrap.append(makeRow(c)));
      }
      syncFooter();
    };
    dayIn.onchange = () => {
      targetDay = dayIn.value || curDay();
      candidates = buildCandidatesForDay(targetDay);
      paintList();
    };
    search.oninput = search.onsearch = paintList;
    o.body.append(topRow, bar, syncWrap, listWrap);
    o.foot.append(footMeta, btnSpan('fb-btn', '取消', () => o.close()), go);
    paintList();
  }
  function sampleVocabRows(pool, opts = {}) {
    const src = Array.isArray(pool) ? pool : [];
    const rng = typeof opts.rng === 'function' ? opts.rng : Math.random;
    const dayStr = String(opts.day || today());
    const strategy = String(opts.strategy || 'random');
    const lessonIdSet = opts.lessonIds instanceof Set
      ? (opts.lessonIds.size ? opts.lessonIds : null)
      : (Array.isArray(opts.lessonIds) && opts.lessonIds.length ? new Set(opts.lessonIds) : null);
    const seen = new Set();
    const eligible = [];
    for (const r of src) {
      if (!r || r.archived) continue;
      if (lessonIdSet) {
        const lid = r.lesson_id || '__NO_LESSON__';
        if (!lessonIdSet.has(lid)) continue;
      }
      const k = wordKey(r.word);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      eligible.push(r);
    }
    const isWrong = r => (r.wrong_count || 0) > 0;
    const isDue = r => Boolean(r.due_date && r.due_date <= dayStr);
    const isUnq = r => !(r.right_count || 0) && !(r.wrong_count || 0) && !r.last_quizzed_at;
    const shuffleCopy = arr => {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.min(i, Math.max(0, Math.floor(rng() * (i + 1))));
        const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
      }
      return a;
    };
    let ordered;
    if (strategy === 'wrong') {
      ordered = shuffleCopy(eligible.filter(isWrong));
    } else if (strategy === 'unquizzed') {
      ordered = shuffleCopy(eligible.filter(isUnq));
    } else if (strategy === 'priority') {
      const bWrong = [], bDue = [], bUnq = [], bRest = [];
      for (const r of eligible) {
        if (isWrong(r)) bWrong.push(r);
        else if (isDue(r)) bDue.push(r);
        else if (isUnq(r)) bUnq.push(r);
        else bRest.push(r);
      }
      ordered = [...shuffleCopy(bWrong), ...shuffleCopy(bDue), ...shuffleCopy(bUnq), ...shuffleCopy(bRest)];
    } else {
      ordered = shuffleCopy(eligible);
    }
    const rawCount = Number(opts.count);
    const target = Number.isFinite(rawCount) && rawCount > 0 ? Math.min(Math.floor(rawCount), ordered.length) : Math.min(20, ordered.length);
    return ordered.slice(0, target);
  }
  function openVocabSampleModal(studentDisplay, primaryLearner, poolRows, opts = {}) {
    const cleanPool = (Array.isArray(poolRows) ? poolRows : []).filter(r => r && !r.archived && wordKey(r.word));
    if (!cleanPool.length) { flash('当前词库暂无可抽取的单词', true); return; }
    const subjectLabel = String(opts.subjectLabel || '').trim();
    const lessonMap = opts.lessonById instanceof Map ? opts.lessonById : new Map((index || []).map(l => [l.id, l]));
    const scopeName = subjectLabel || '全部词库';
    const o = overlay('随机抽词 · ' + (studentDisplay || primaryLearner) + ' · ' + scopeName);
    const dayStr = today();

    // Group pool by lesson so user can optionally toggle individual lessons (all included by default)
    const lessonGroupsMap = new Map();
    for (const r of cleanPool) {
      const lid = r.lesson_id || '__NO_LESSON__';
      let g = lessonGroupsMap.get(lid);
      if (!g) {
        const lObj = r.lesson_id ? lessonMap.get(r.lesson_id) : null;
        const bInfo = lObj ? displayLessonBadge(lObj) : null;
        const label = lObj
          ? ((bInfo && bInfo.short && bInfo.short !== '—' ? bInfo.short : (lObj.lesson_date ? md(lObj.lesson_date) : '课次')) + (lObj.lesson_date ? ' ' + md(lObj.lesson_date) : ''))
          : '其他生词';
        g = {id: lid, label, lObj, count: 0};
        lessonGroupsMap.set(lid, g);
      }
      g.count++;
    }
    const lessonGroups = [...lessonGroupsMap.values()].sort((a, b) => compareLessonsByFixedCode(
      a.lObj || {lesson_date: '', id: a.id},
      b.lObj || {lesson_date: '', id: b.id}
    ));

    let strategy = 'random';
    const activeLessonIds = new Set(lessonGroups.map(g => g.id));
    let desiredCount = Math.min(20, cleanPool.length);
    let drawn = [];

    const isWrongRow = r => (r.wrong_count || 0) > 0;
    const isUnqRow = r => !(r.right_count || 0) && !(r.wrong_count || 0) && !r.last_quizzed_at;
    const scopedPool = () => cleanPool.filter(r => activeLessonIds.has(r.lesson_id || '__NO_LESSON__'));
    const strategyPool = () => {
      const base = scopedPool();
      if (strategy === 'wrong') return base.filter(isWrongRow);
      if (strategy === 'unquizzed') return base.filter(isUnqRow);
      return base;
    };

    const countRow = make('div', 'vx-sample-row');
    const stratRow = make('div', 'vx-sample-row');
    const lessonRow = make('div', 'vx-sample-lessons');
    const previewHead = make('div', 'vx-sample-preview-head');
    const previewList = make('div', 'vx-sample-list');
    const footMeta = make('span', 'fb-meta');

    const countInput = make('input');
    countInput.type = 'number';
    countInput.min = '1';
    countInput.max = String(cleanPool.length);
    countInput.className = 'fb-search vx-sample-num';
    countInput.setAttribute('aria-label', '自定义抽词数量');

    const reroll = () => {
      const sp = strategyPool();
      const clamped = sp.length ? Math.max(1, Math.min(desiredCount || 1, sp.length)) : 0;
      drawn = clamped ? sampleVocabRows(cleanPool, {count: clamped, strategy, lessonIds: activeLessonIds, day: dayStr}) : [];
      paint();
    };

    const swapOutAt = idx => {
      const curKeys = new Set(drawn.map(r => wordKey(r.word)));
      const rest = strategyPool().filter(r => !curKeys.has(wordKey(r.word)));
      if (rest.length) {
        const pick = rest[Math.floor(Math.random() * rest.length)];
        drawn = drawn.map((r, i) => (i === idx ? pick : r));
      } else {
        drawn = drawn.filter((_, i) => i !== idx);
      }
      paint();
    };

    const paint = () => {
      const base = scopedPool();
      const effPool = strategyPool();
      const maxN = effPool.length;
      countInput.max = String(Math.max(1, maxN));
      countInput.value = String(maxN ? Math.min(desiredCount, maxN) : 0);

      // Count presets + custom input
      countRow.textContent = '';
      countRow.append(make('span', 'vx-sample-label', '抽取数量'));
      const presets = [10, 15, 20, 30, 50];
      presets.forEach(n => {
        const eff = Math.min(n, maxN);
        const on = maxN > 0 && desiredCount === n;
        const b = btnSpan('vx-quick-pill' + (on ? ' on' : ''), n + ' 词', () => {
          desiredCount = n;
          reroll();
        });
        if (maxN < n && n > 10 && maxN > 0 && eff === maxN && presets.some(p => p < n && p >= maxN)) {
          b.hidden = true;
        }
        b.disabled = maxN === 0;
        countRow.append(b);
      });
      countRow.append(countInput, make('span', 'fb-pill vx-sample-pool-pill', '池内 ' + maxN + ' 词'));

      // Strategy pills
      const wrongN = base.filter(isWrongRow).length;
      const unqN = base.filter(isUnqRow).length;
      stratRow.textContent = '';
      stratRow.append(make('span', 'vx-sample-label', '抽词方式'));
      const stratDefs = [
        ['random', '全部随机'],
        ['priority', '优先错词 / 未抽'],
      ];
      if (wrongN > 0) stratDefs.push(['wrong', '仅错词 · ' + wrongN]);
      if (unqN > 0) stratDefs.push(['unquizzed', '仅未抽 · ' + unqN]);
      if ((strategy === 'wrong' && wrongN === 0) || (strategy === 'unquizzed' && unqN === 0)) {
        strategy = 'random';
      }
      stratDefs.forEach(([k, label]) => {
        stratRow.append(btnSpan('vx-quick-pill' + (strategy === k ? ' on' : ''), label, () => {
          strategy = k;
          reroll();
        }));
      });

      // Optional lesson range toggles when >= 2 lessons
      lessonRow.textContent = '';
      lessonRow.hidden = lessonGroups.length < 2;
      if (lessonGroups.length >= 2) {
        lessonRow.append(make('span', 'vx-sample-label', '课次范围'));
        const allOn = activeLessonIds.size === lessonGroups.length;
        lessonRow.append(btnSpan('vx-quick-pill' + (allOn ? ' on' : ''), '全部课次', () => {
          lessonGroups.forEach(g => activeLessonIds.add(g.id));
          reroll();
        }));
        lessonGroups.forEach(g => {
          const on = activeLessonIds.has(g.id);
          lessonRow.append(btnSpan('vx-quick-pill' + (on ? ' on' : ''), g.label + ' (' + g.count + ')', () => {
            if (on && activeLessonIds.size === 1) return;
            if (on) activeLessonIds.delete(g.id);
            else activeLessonIds.add(g.id);
            reroll();
          }));
        });
      }

      // Preview header + reroll
      previewHead.textContent = '';
      previewHead.append(make('span', 'vx-sample-preview-title', '已抽取 ' + drawn.length + ' 词'));
      const rerollBtn = make('button', 'fb-btn vx-sample-reroll');
      rerollBtn.type = 'button';
      rerollBtn.innerHTML = SVG_ICON.shuffle;
      rerollBtn.append(make('span', '', '换一批'));
      rerollBtn.disabled = maxN <= 1;
      rerollBtn.onclick = reroll;
      previewHead.append(rerollBtn);

      // Preview list
      previewList.textContent = '';
      if (!drawn.length) {
        previewList.append(make('div', 'vq-empty', '当前筛选池内暂无单词'));
      } else {
        drawn.forEach((r, idx) => {
          const row = make('div', 'vx-sample-item');
          const lObj = r.lesson_id ? lessonMap.get(r.lesson_id) : null;
          const bShort = lObj ? displayLessonBadge(lObj).short : '';
          row.append(
            make('span', 'vx-sample-idx', String(idx + 1)),
            make('span', 'vx-sample-word', r.word || ''),
            make('span', 'vx-sample-pos', r.pos ? formatSatPos(r.pos) : ''),
            make('span', 'vx-sample-meaning', r.meaning || '')
          );
          if (bShort && bShort !== '—') row.append(make('span', 'fb-pill vx-sample-src', bShort));
          const swapBtn = iconBtn('vx-sample-swap', SVG_ICON.close, () => swapOutAt(idx), '换掉这个词', '换掉该词（或移除）');
          row.append(swapBtn);
          previewList.append(row);
        });
      }

      // Footer
      footMeta.textContent = drawn.length ? ('共 ' + drawn.length + ' / ' + cleanPool.length + ' 词') : '未抽取';
      o.foot.textContent = '';
      const actsRight = [];
      if (typeof opts.onSelectRows === 'function') {
        const selBtn = btnSpan('fb-btn', '选中这批词', () => {
          if (!drawn.length) return;
          const snap = drawn.slice();
          o.close();
          opts.onSelectRows(snap);
        });
        selBtn.disabled = !drawn.length;
        actsRight.push(selBtn);
      }
      if (drawn.length && isTableImageVocabRows(drawn, lessonMap)) {
        actsRight.push(btnSpan('fb-btn', '复制表格图', async () => {
          await copySatTableImage(drawn, vocabTableImageOpts((studentDisplay || primaryLearner) + ' · ' + scopeName + ' 随机' + drawn.length + '词', drawn.length));
        }));
      }
      const goBtn = btnSpan('fb-btn pri', '派发抽背 (' + drawn.length + ')', () => {
        if (!drawn.length) return;
        const snap = drawn.slice();
        o.close();
        void openAddToTodayQuizModal(studentDisplay, primaryLearner, snap, {
          lessonLabel: scopeName + ' 随机' + snap.length + '词',
        });
      });
      goBtn.disabled = !drawn.length;
      actsRight.push(goBtn);
      o.foot.append(footMeta, ...actsRight);
    };

    countInput.onchange = () => {
      const n = Math.floor(Number(countInput.value));
      if (Number.isFinite(n) && n >= 1) {
        desiredCount = n;
        reroll();
      } else {
        paint();
      }
    };

    o.body.append(countRow, stratRow, lessonRow, previewHead, previewList);
    reroll();
  }
  function openOrganizeVocab(defaultLearner = '', opts = {}) {
    const o = overlay('整理词库');
    let tab = opts.tab || 'merge';
    const learners = allLearners();
    const dupPairs = detectDuplicatePairs(index || [], allVocabCache || []);
    const tabBar = make('div', 'fb-tabs fb-org-tabs');
    const panel = make('div', 'fb-org-form');
    const footStatus = make('span', 'fb-meta');
    o.body.append(tabBar, panel);
    let submitAction = null, submitLabel = '合并';
    const paint = () => {
      tabBar.textContent = '';
      panel.textContent = '';
      o.foot.textContent = '';
      [['merge', '合并词库'], ['rename', '重命名词库'], ['move', '移课给其他学生']].forEach(([k, label]) => {
        tabBar.append(btn(tab === k ? 'on' : '', label, () => { tab = k; paint(); }));
      });
      if (tab === 'merge') {
        if (dupPairs.length) {
          const sug = make('div', 'fb-org-suggest');
          dupPairs.forEach(p => {
            sug.append(btn('fb-kind-chip', p.source + ' → ' + p.target, () => { srcSel.value = p.source; dstSel.value = p.target; }));
          });
          panel.append(sug);
        }
        const f1 = make('div', 'fb-org-field'), l1 = make('label', '', '源词库');
        const srcSel = make('select'); srcSel.className = 'fb-search'; srcSel.setAttribute('aria-label', '源词库');
        const f2 = make('div', 'fb-org-field'), l2 = make('label', '', '目标词库');
        const dstSel = make('select'); dstSel.className = 'fb-search'; dstSel.setAttribute('aria-label', '目标词库');
        learners.forEach(name => {
          const o1 = make('option', '', name); o1.value = name; srcSel.append(o1);
          const o2 = make('option', '', name); o2.value = name; dstSel.append(o2);
        });
        if (defaultLearner && learners.includes(defaultLearner)) srcSel.value = defaultLearner;
        else if (dupPairs.length) { srcSel.value = dupPairs[0].source; dstSel.value = dupPairs[0].target; }
        if (dstSel.value === srcSel.value && learners.length > 1) dstSel.value = learners.find(x => x !== srcSel.value) || '';
        f1.append(l1, srcSel); f2.append(l2, dstSel);
        panel.append(f1, f2);
        submitLabel = '合并';
        submitAction = async () => {
          const src = srcSel.value, dst = dstSel.value;
          if (!src || !dst || src === dst) { flash('请选择两个不同的词库', true); return; }
          if (!await askConfirm('合并词库？', '将「' + src + '」的全部课程、生词与抽背历史无损并入「' + dst + '」？', '合并', true)) return;
          const r = await busy('正在合并词库…', () => mergeVocabBuckets(src, dst));
          o.close();
          flash('已合并至「' + r.target + '」：迁 ' + r.movedLessons + ' 节、归档重复 ' + r.archivedLessons + ' 节、合并 ' + r.mergedWords + ' 词');
          if (learnerOpen === src) learnerOpen = r.target;
          if (vocabGroupOpen) vocabGroupOpen = canonicalGroupSig(r.target);
          if (libraryOpen) await renderLibraryPanel();
          if (open) await renderPanel();
        };
      } else if (tab === 'rename') {
        const f1 = make('div', 'fb-org-field'), l1 = make('label', '', '当前词库');
        const oldSel = make('select'); oldSel.className = 'fb-search'; oldSel.setAttribute('aria-label', '当前词库');
        learners.forEach(name => { const op = make('option', '', name); op.value = name; oldSel.append(op); });
        if (defaultLearner && learners.includes(defaultLearner)) oldSel.value = defaultLearner;
        const f2 = make('div', 'fb-org-field'), l2 = make('label', '', '新名称');
        const nextInput = make('input'); nextInput.type = 'text'; nextInput.className = 'fb-search'; nextInput.placeholder = '输入新词库名'; nextInput.setAttribute('aria-label', '新词库名');
        nextInput.value = oldSel.value ? canonicalLearner(oldSel.value, []) : '';
        oldSel.onchange = () => { nextInput.value = oldSel.value ? canonicalLearner(oldSel.value, []) : ''; };
        f1.append(l1, oldSel); f2.append(l2, nextInput);
        panel.append(f1, f2);
        submitLabel = '保存';
        submitAction = async () => {
          const oldName = oldSel.value, nextName = plainName(nextInput.value);
          if (!oldName || !nextName || oldName === nextName) { flash('请输入不同的新名称', true); return; }
          const willMerge = learners.includes(nextName);
          const msg = willMerge ? ('「' + nextName + '」已存在，将把「' + oldName + '」无损合并过去？') : ('将「' + oldName + '」改名为「' + nextName + '」？');
          if (!await askConfirm(willMerge ? '合并词库？' : '重命名词库？', msg, willMerge ? '合并' : '保存', willMerge)) return;
          const r = await busy('正在重命名…', () => renameVocabBucket(oldName, nextName));
          o.close();
          flash('已更新为「' + r.target + '」');
          if (learnerOpen === oldName) learnerOpen = r.target;
          if (vocabGroupOpen) vocabGroupOpen = canonicalGroupSig(r.target);
          if (libraryOpen) await renderLibraryPanel();
          if (open) await renderPanel();
        };
      } else {
        const f1 = make('div', 'fb-org-field'), l1 = make('label', '', '来源词库');
        const fromSel = make('select'); fromSel.className = 'fb-search'; fromSel.setAttribute('aria-label', '来源词库');
        learners.forEach(name => { const op = make('option', '', name); op.value = name; fromSel.append(op); });
        if (defaultLearner && learners.includes(defaultLearner)) fromSel.value = defaultLearner;
        const f2 = make('div', 'fb-org-field'), l2 = make('label', '', '选择课程');
        const lessonSel = make('select'); lessonSel.className = 'fb-search'; lessonSel.setAttribute('aria-label', '选择课程');
        const fillLessonOptions = () => {
          lessonSel.textContent = '';
          const ls = (index || []).filter(l => l.learner === fromSel.value).slice().sort((a, b) => String(b.lesson_date || '').localeCompare(String(a.lesson_date || '')));
          ls.forEach(l => {
            const no = lessonNo(l.title);
            const lbl = [md(l.lesson_date), subjectOf(l.subject), no ? 'L' + no : '', (l.title || '').slice(0, 28)].filter(Boolean).join(' · ');
            const op = make('option', '', lbl); op.value = l.id; lessonSel.append(op);
          });
          if (opts.lessonId && ls.some(l => l.id === opts.lessonId)) lessonSel.value = opts.lessonId;
        };
        if (opts.lessonId) {
          const hit = (index || []).find(l => l.id === opts.lessonId);
          if (hit && learners.includes(hit.learner)) fromSel.value = hit.learner;
        }
        fillLessonOptions();
        fromSel.onchange = fillLessonOptions;
        const f3 = make('div', 'fb-org-field'), l3 = make('label', '', '目标学生 / 词库');
        const toInput = make('input'); toInput.type = 'text'; toInput.className = 'fb-search'; toInput.placeholder = '输入或选择目标词库'; toInput.setAttribute('aria-label', '目标学生');
        toInput.setAttribute('list', 'fb-learner-list');
        if (!document.getElementById('fb-learner-list')) {
          const dl = make('datalist'); dl.id = 'fb-learner-list';
          learners.forEach(n => { const op = make('option'); op.value = n; dl.append(op); });
          document.body.append(dl);
        }
        f1.append(l1, fromSel); f2.append(l2, lessonSel); f3.append(l3, toInput);
        panel.append(f1, f2, f3);
        submitLabel = '移动';
        submitAction = async () => {
          const lid = lessonSel.value, dst = canonicalLearner(toInput.value, learners) || plainName(toInput.value);
          if (!lid || !dst) { flash('请选择课程和目标词库', true); return; }
          if (dst === fromSel.value) { flash('目标词库与当前相同', true); return; }
          const lObj = (index || []).find(l => l.id === lid);
          const lbl = lObj ? [md(lObj.lesson_date), subjectOf(lObj.subject), lessonNo(lObj.title) ? 'L' + lessonNo(lObj.title) : ''].filter(Boolean).join(' ') : '这节课';
          if (!await askConfirm('移动课程？', '将「' + lbl + '」及本节生词移给「' + dst + '」？', '移动', true)) return;
          const r = await busy('正在移动课程…', () => moveLessonToLearner(lid, dst));
          o.close();
          flash(r.archivedDuplicate ? ('目标已有同课，已归档重复并合并 ' + r.mergedWords + ' 词') : ('已移至「' + r.target + '」'));
          if (libraryOpen) await renderLibraryPanel();
          if (open) await renderPanel();
        };
      }
      const goBtn = btnSpan('fb-btn pri', submitLabel, async () => {
        if (!submitAction) return;
        goBtn.disabled = true;
        try { await submitAction(); } catch (e) { flash('操作失败：' + (e.message || e), true); } finally { goBtn.disabled = false; }
      });
      o.foot.append(footStatus, btnSpan('fb-btn', '取消', () => o.close()), goBtn);
    };
    paint();
  }
  async function renderVocabCenter(headEl, restoreFocus, seq, hostEl = null) {
    const host = hostEl || libraryRoot || root;
    if (!host) return;
    const isLibHost = host === libraryRoot;
    const isStale = () => (isLibHost ? seq !== libraryRenderSeq : seq !== panelRenderSeq) || !host;
    const redrawHost = () => (isLibHost ? renderLibraryPanel() : renderPanel());
    const loading = !allVocabCache ? make('div', 'fb-card fb-meta', '加载中…') : null;
    if (loading) host.append(loading);
    let allWords = [], allMounts = [];
    try { [allWords, allMounts] = await Promise.all([loadAllVocab(), loadAllLessonMounts()]); }
    catch (e) {
      loading?.remove();
      if (!isStale()) {
        const errCard = make('div', 'fb-card fb-row');
        errCard.style.justifyContent = 'space-between';
        errCard.append(make('span', 'fb-meta', '读取随课背诵失败：' + (e.message || e)), btnSpan('fb-btn', '重试', () => { void Promise.all([loadAllVocab(true), loadAllLessonMounts(true)]).catch(() => {}); void redrawHost(); }, '重新加载随课背诵', '重新加载随课背诵'));
        host.append(errCard);
      }
      return;
    }
    if (isStale()) return;
    loading?.remove();
    const groups = buildVocabGroups(index || [], allWords, allMounts);
    if (vocabGroupOpen) {
      const target = groups.find(g => g.sig === vocabGroupOpen);
      if (target) { renderVocabDetail(target, groups, headEl, allWords, restoreFocus, host, redrawHost, allMounts); return; }
      vocabGroupOpen = null;
    }
    renderVocabOverview(groups, headEl, restoreFocus, host, redrawHost);
  }
  function renderVocabOverview(groups, headEl, restoreFocus, hostEl = null, redrawHost = renderLibraryPanel) {
    const host = hostEl || libraryRoot || root;
    const head = headEl || host.querySelector('.fb-head');
    if (!vocabScopeTouched && vocabScope === 'active' && groups.length && !groups.some(g => g.isActive)) {
      vocabScope = 'all';
    }
    const right = make('div', 'fb-topbar-right fb-search-group');
    right.setAttribute('role', 'search');
    const seg = make('div', 'fb-seg-sm');
    const search = prepSearchInput(make('input'), '搜索学生', '搜索学生');
    search.className = 'fb-search fb-top-search';
    search.value = vocabQuery;
    const orgBtn = iconBtn('fb-organize-btn', SVG_ICON.organize, () => openOrganizeVocab(''), '整理词库', '整理词库');
    right.append(seg, search, orgBtn);
    if (head) head.append(right); else host.append(right);

    const statsBar = make('div', 'fb-vocab-stats');
    const grid = make('div', 'fb-learners fb-vocab-grid');
    host.append(statsBar, grid);

    const aliasMap = buildDataAliasMap();
    const searchIndex = new Map(groups.map(g => [g.sig, buildLearnerSearchEntry(g.primary, [g.display, ...g.buckets], aliasMap)]));

    const paint = () => {
      vocabQuery = search.value;
      seg.textContent = '';
      [['active', '在读', '仅看当前在读学生随课背诵'], ['all', '全部', '查看全部学生与班课随课背诵'], ['group', '班课', '仅看班课随课背诵']].forEach(([k, label, tip]) => {
        seg.append(btnSpan(vocabScope === k ? 'on' : '', label, () => { vocabScopeTouched = true; vocabScope = k; paint(); }, undefined, tip));
      });
      const rawQ = search.value.trim();
      const scoped = groups.filter(g => {
        if (vocabScope === 'active' && !g.isActive) return false;
        if (vocabScope === 'group' && !g.isGroup) return false;
        return matchStudentSearch(searchIndex.get(g.sig), rawQ);
      }).sort((a, b) => (rawQ ? rankStudentSearch(searchIndex.get(a.sig), rawQ) - rankStudentSearch(searchIndex.get(b.sig), rawQ) : 0)
        || (b.latest || '').localeCompare(a.latest || '') || b.words.length - a.words.length);

      const totalWords = scoped.reduce((s, g) => s + g.words.length, 0);
      const totalDue = scoped.reduce((s, g) => s + g.dueCount, 0);
      const totalWrong = scoped.reduce((s, g) => s + g.wrongCount, 0);
      const totalSentences = scoped.reduce((s, g) => s + (g.sentenceCount || 0), 0);
      statsBar.textContent = '';
      const addStat = (label, val, cls = '') => {
        const s = make('span', ('fb-vocab-stat ' + cls).trim());
        s.append(document.createTextNode(label + ' '), make('b', '', String(val)));
        statsBar.append(s);
      };
      addStat('词条', totalWords);
      addStat('到期', totalDue, totalDue ? 'warn' : '');
      addStat('错词', totalWrong, totalWrong ? 'bad' : '');
      if (totalSentences > 0) addStat('造句题', totalSentences);
      addStat('词库', scoped.length);

      grid.textContent = '';
      if (!scoped.length) {
        grid.append(make('div', 'vq-empty', rawQ ? '无匹配学生' : '暂无随课背诵'));
        return;
      }
      scoped.forEach(g => {
        const card = btn('fb-learner fb-vocab-card', '', () => {
          vocabGroupOpen = g.sig;
          vocabDetailQuery = '';
          vocabDetailSource = '__ALL__';
          vocabDetailContentType = (g.words.length === 0 && (g.sentenceCount || 0) > 0) ? 'sentence_build' : 'word';
          vocabDetailActiveSlot = '';
          vocabDetailStatusScope = 'lesson';
          vocabDetailMode = (g.lessons.length || g.mountCount) ? 'lesson' : 'flat';
          vocabDetailFilter = 'all';
          vocabDetailSubject = '';
          vocabDetailLimit = 150;
          void redrawHost();
        });
        const metaText = g.lessons.length + ' 节 · ' + g.words.length + ' 词' + (g.sentenceCount ? ' · ' + g.sentenceCount + ' 造句题' : '');
        card.append(make('b', '', g.display), make('span', '', metaText));
        if (g.wrongCount || g.dueCount) {
          const pills = make('div', 'fb-vocab-card-pills');
          if (g.wrongCount) pills.append(make('span', 'fb-pill bad', '错 ' + g.wrongCount));
          if (g.dueCount) pills.append(make('span', 'fb-pill todo', '到期 ' + g.dueCount));
          card.append(pills);
        }
        grid.append(card);
      });
    };
    search.oninput = search.onsearch = paint;
    paint();
    if (restoreFocus) {
      search.focus();
      try { search.setSelectionRange?.(search.value.length, search.value.length); } catch {}
    }
  }
  function bindDragWordSelect(container, {rowSelector, ignoreSelector, getRowChecked, setRowChecked, getSelectedCount, onFinish}) {
    let active = null, lastAnchorRow = null, suppressClick = false, suppressClickTimer = 0, rafId = 0, syncGuard = false;
    const clearSuppressClick = () => {
      suppressClick = false;
      if (suppressClickTimer) { clearTimeout(suppressClickTimer); suppressClickTimer = 0; }
    };
    const armSuppressClick = pointerType => {
      suppressClick = true;
      if (suppressClickTimer) clearTimeout(suppressClickTimer);
      suppressClickTimer = setTimeout(() => { suppressClick = false; suppressClickTimer = 0; }, pointerType === 'touch' ? 360 : 120);
    };
    const getRows = () => [...(container.querySelectorAll?.(rowSelector) || [])];
    const readSelectedTotal = rows => typeof getSelectedCount === 'function'
      ? getSelectedCount()
      : (rows || getRows()).filter(r => getRowChecked(r)).length;
    const ensureDragHud = () => {
      if (!document.body) return null;
      let hud = document.getElementById?.('wayon-drag-hud');
      if (!hud) {
        hud = make('div', 'vx-drag-hud');
        hud.id = 'wayon-drag-hud';
        hud.hidden = true;
        hud.setAttribute('aria-hidden', 'true');
        document.body.append(hud);
      }
      return hud;
    };
    const updateDragHud = st => {
      const hud = ensureDragHud();
      if (!hud || !st) return;
      const total = readSelectedTotal(st.rows);
      const delta = total - st.beforeCount;
      let label = '已选 ' + total + ' 词';
      if (st.beforeCount > 0 && delta > 0) label += ' · +' + delta;
      else if (st.beforeCount > 0 && delta < 0) label += ' · ' + delta;
      hud.textContent = label;
      hud.dataset.mode = st.targetVal ? 'add' : 'remove';
      hud.hidden = false;
      const vw = globalThis.innerWidth || 1200;
      const vh = globalThis.innerHeight || 800;
      const hw = hud.offsetWidth || 104;
      const hh = hud.offsetHeight || 30;
      const tx = Math.max(8, Math.min(vw - hw - 8, (st.lastX || 0) + 18));
      const ty = (st.lastY || 0) < 52 ? Math.min(vh - hh - 8, (st.lastY || 0) + 22) : Math.max(8, (st.lastY || 0) - 40);
      if (hud.style) hud.style.transform = 'translate3d(' + Math.round(tx) + 'px,' + Math.round(ty) + 'px,0)';
    };
    const hideDragHud = () => {
      const hud = document.getElementById?.('wayon-drag-hud');
      if (hud) hud.hidden = true;
    };
    const findRowFromTarget = t => t?.closest ? t.closest(rowSelector) : null;
    const findRowAtPoint = (x, y, rows) => {
      if (typeof document.elementFromPoint === 'function') {
        const hit = document.elementFromPoint(x, y);
        const r = findRowFromTarget(hit);
        if (r && container.contains?.(r)) return r;
      }
      for (const r of rows) {
        const rect = r.getBoundingClientRect?.();
        if (rect && y >= rect.top && y <= rect.bottom) return r;
      }
      return null;
    };
    const applyRange = (rows, aIdx, bIdx, targetVal, snapshot) => {
      const lo = Math.min(aIdx, bIdx), hi = Math.max(aIdx, bIdx);
      let changed = false;
      rows.forEach((r, idx) => {
        const want = (idx >= lo && idx <= hi) ? targetVal : (snapshot ? snapshot.get(r) : getRowChecked(r));
        if (getRowChecked(r) !== want) { setRowChecked(r, want); changed = true; }
      });
      if (changed) onFinish?.();
    };
    const stopAutoScroll = () => {
      if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
      rafId = 0;
    };
    const runAutoScrollStep = () => {
      if (!active || !active.moved) return false;
      const scroller = container.closest?.('.vx-body') || document.scrollingElement || document.documentElement;
      if (!scroller) return false;
      const isRoot = scroller === document.scrollingElement || scroller === document.documentElement || scroller === document.body;
      const viewTop = isRoot ? 0 : (scroller.getBoundingClientRect?.().top || 0);
      const viewBottom = isRoot ? (globalThis.innerHeight || 800) : (scroller.getBoundingClientRect?.().bottom || 800);
      const edge = 56;
      let delta = 0;
      if (active.lastY < viewTop + edge) delta = -Math.ceil(((viewTop + edge - active.lastY) / edge) * 12);
      else if (active.lastY > viewBottom - edge) delta = Math.ceil(((active.lastY - (viewBottom - edge)) / edge) * 12);
      if (!delta) return false;
      scroller.scrollTop = (scroller.scrollTop || 0) + delta;
      const rows = getRows();
      const over = findRowAtPoint(active.lastX, active.lastY, rows);
      if (over) {
        const idx = rows.indexOf(over);
        if (idx >= 0 && idx !== active.curIdx) {
          active.curIdx = idx;
          applyRange(rows, active.startIdx, idx, active.targetVal, active.snapshot);
          updateDragHud(active);
        }
      }
      return true;
    };
    const scheduleAutoScroll = () => {
      if (rafId || syncGuard || typeof requestAnimationFrame !== 'function') return;
      syncGuard = true;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const keep = runAutoScrollStep();
        if (keep && !syncGuard) scheduleAutoScroll();
      });
      syncGuard = false;
    };
    const onMove = e => {
      if (!active || (e.pointerId !== undefined && active.pointerId !== undefined && e.pointerId !== active.pointerId)) return;
      active.lastX = e.clientX || 0;
      active.lastY = e.clientY || 0;
      const rows = active.rows.length ? active.rows : getRows();
      const over = findRowFromTarget(e.target) || findRowAtPoint(active.lastX, active.lastY, rows);
      const idx = over ? rows.indexOf(over) : -1;
      if (!active.moved && (idx >= 0 && idx !== active.startIdx || Math.abs(active.lastY - active.startY) > 5)) {
        active.moved = true;
        try { globalThis.getSelection?.()?.removeAllRanges?.(); } catch {}
      }
      if (idx >= 0 && idx !== active.curIdx) {
        active.curIdx = idx;
        applyRange(rows, active.startIdx, idx, active.targetVal, active.snapshot);
      }
      if (active.moved) {
        updateDragHud(active);
        scheduleAutoScroll();
      }
    };
    const endDrag = e => {
      if (!active || (e?.pointerId !== undefined && active.pointerId !== undefined && e.pointerId !== active.pointerId)) return;
      const finished = active;
      active = null;
      stopAutoScroll();
      hideDragHud();
      isDragSelectingWords = false;
      document.body?.classList?.remove('is-drag-selecting');
      globalThis.window?.removeEventListener?.('pointermove', onMove, true);
      globalThis.window?.removeEventListener?.('pointerup', endDrag, true);
      globalThis.window?.removeEventListener?.('pointercancel', endDrag, true);
      lastAnchorRow = finished.rows[finished.curIdx] || finished.startRow;
      armSuppressClick(e?.pointerType || finished.pointerType);
    };
    container.addEventListener?.('pointerdown', e => {
      if (e.button !== undefined && e.button !== 0) return;
      const t = e.target;
      if (!t || (ignoreSelector && t.closest?.(ignoreSelector))) return;
      const row = findRowFromTarget(t);
      if (!row || !container.contains?.(row)) return;
      const isCheckbox = t.tagName === 'INPUT' && t.type === 'checkbox';
      if (e.pointerType === 'touch' && !isCheckbox) return;
      const rows = getRows();
      const startIdx = rows.indexOf(row);
      if (startIdx < 0) return;
      const targetVal = !getRowChecked(row);
      if (e.shiftKey && lastAnchorRow) {
        const anchorIdx = rows.indexOf(lastAnchorRow);
        if (anchorIdx >= 0) {
          e.preventDefault?.();
          applyRange(rows, anchorIdx, startIdx, targetVal, null);
          lastAnchorRow = row;
          armSuppressClick(e.pointerType);
          return;
        }
      }
      e.preventDefault?.();
      clearSuppressClick();
      const beforeCount = readSelectedTotal(rows);
      const snapshot = new Map(rows.map(r => [r, getRowChecked(r)]));
      active = {
        pointerId: e.pointerId,
        pointerType: e.pointerType,
        rows,
        startRow: row,
        startIdx,
        curIdx: startIdx,
        targetVal,
        snapshot,
        beforeCount,
        startY: e.clientY || 0,
        lastX: e.clientX || 0,
        lastY: e.clientY || 0,
        moved: false,
      };
      isDragSelectingWords = true;
      document.body?.classList?.add('is-drag-selecting');
      setRowChecked(row, targetVal);
      onFinish?.();
      globalThis.window?.addEventListener?.('pointermove', onMove, true);
      globalThis.window?.addEventListener?.('pointerup', endDrag, true);
      globalThis.window?.addEventListener?.('pointercancel', endDrag, true);
    });
    container.addEventListener?.('click', e => {
      if (!suppressClick) return;
      const row = findRowFromTarget(e.target);
      if (!row || (ignoreSelector && e.target?.closest?.(ignoreSelector))) {
        clearSuppressClick();
        return;
      }
      clearSuppressClick();
      e.preventDefault?.();
      e.stopPropagation?.();
      const want = getRowChecked(row);
      setRowChecked(row, want);
      Promise.resolve().then(() => setRowChecked(row, want));
    }, true);
  }
  const isSentenceVocabRow = r => {
    if (!r) return false;
    const meta = entryMeta(r);
    if (meta?.section === '句子' || /句子/.test(String(meta?.section || '')) || /句子/.test(String(meta?.heading || ''))) return true;
    if (normPos(r.pos)) return false;
    const txt = String(r.word || '').trim();
    if (txt.length >= 34) return true;
    const enWords = txt.split(/\s+/).filter(tok => /[A-Za-z]/.test(tok));
    return enWords.length >= 6;
  };
  function renderVocabDetail(group, allGroups, headEl, allWords, restoreFocus, hostEl = null, redrawHost = renderLibraryPanel, allMounts = []) {
    const host = hostEl || libraryRoot || root;
    // Find related group classes if this is a single-student view (e.g. Tiger personal + Tiger&王明泽)
    const sources = [{key: 'self', label: group.isGroup ? '班课' : '个人', group}];
    if (!group.isGroup && group.members.length === 1) {
      const mLow = group.members[0].toLowerCase();
      allGroups.filter(g => g.isGroup && g.members.some(m => m.toLowerCase() === mLow)).forEach(cg => {
        sources.push({key: cg.sig, label: '班课 · ' + cg.display, group: cg});
      });
      if (sources.length === 2) sources[1].label = '班课';
    }
    const multiSource = sources.length > 1;
    if (!multiSource) vocabDetailSource = 'self';
    else if (vocabDetailSource !== '__ALL__' && !sources.some(s => s.key === vocabDetailSource)) vocabDetailSource = '__ALL__';

    const lessonById = new Map((index || []).map(l => [l.id, l]));
    const selectedIds = new Set();
    const selectedRowById = new Map();
    let lastVisibleRows = [];
    let addBarOpen = false;
    let addBarMode = 'single';
    let editingWordId = '';
    const openLessonSlots = new Set();
    const userClosedSlots = new Set();
    const syncLessonHeaders = [];

    const head = headEl || host.querySelector('.fb-head') || make('div', 'fb-head fb-topbar');
    head.textContent = '';
    const backBtn = iconBtn('fb-back-btn', SVG_ICON.back, () => { vocabGroupOpen = null; void redrawHost(); }, '返回随课背诵', '随课背诵总览');

    // Quick student switcher dropdown (eliminates round-trips back to overview)
    const switcher = make('div', 'fb-student-switcher');
    const switcherBtn = make('button', 'fb-student-switcher-btn');
    switcherBtn.type = 'button';
    switcherBtn.setAttribute('aria-haspopup', 'listbox');
    switcherBtn.setAttribute('aria-expanded', 'false');
    switcherBtn.setAttribute('aria-label', '切换学生：' + group.display);
    switcherBtn.dataset.tip = '点击快速切换其他学生';
    switcherBtn.append(make('span', 'fb-learner-name', group.display));
    const chev = make('span', '');
    chev.innerHTML = SVG_ICON.chevronDown;
    switcherBtn.append(chev);

    const switcherMenu = make('div', 'fb-student-menu');
    switcherMenu.hidden = true;
    const swSearchWrap = make('div', 'fb-student-menu-search');
    const swSearch = make('input');
    swSearch.type = 'search';
    swSearch.placeholder = '搜学生 / 拼音首字母…';
    swSearch.setAttribute('aria-label', '搜索切换学生');
    swSearchWrap.append(swSearch);
    const swList = make('div', 'fb-student-menu-list');
    swList.setAttribute('role', 'listbox');
    switcherMenu.append(swSearchWrap, swList);
    switcher.append(switcherBtn, switcherMenu);

    const swAliasMap = buildDataAliasMap();
    const swSearchIndex = new Map((allGroups || []).map(g => [g.sig, buildLearnerSearchEntry(g.primary, [g.display, ...g.buckets], swAliasMap)]));
    const closeSwitcher = () => {
      switcherMenu.hidden = true;
      switcherBtn.setAttribute('aria-expanded', 'false');
      document.removeEventListener?.('pointerdown', onOutsideSwitcher, true);
      document.removeEventListener?.('keydown', onSwitcherKey, true);
    };
    const onOutsideSwitcher = e => {
      if (!switcher.contains?.(e.target)) closeSwitcher();
    };
    const onSwitcherKey = e => {
      if (e.key === 'Escape') { e.preventDefault?.(); closeSwitcher(); switcherBtn.focus?.(); }
    };
    const paintSwitcherList = () => {
      swList.textContent = '';
      const q = swSearch.value.trim();
      const sorted = [...(allGroups || [])].filter(g => matchStudentSearch(swSearchIndex.get(g.sig), q))
        .sort((a, b) => (q ? rankStudentSearch(swSearchIndex.get(a.sig), q) - rankStudentSearch(swSearchIndex.get(b.sig), q) : 0)
          || (a.sig === group.sig ? -1 : b.sig === group.sig ? 1 : 0)
          || (b.latest || '').localeCompare(a.latest || '') || b.words.length - a.words.length);
      if (!sorted.length) {
        swList.append(make('div', 'fb-student-menu-empty', '无匹配学生'));
        return;
      }
      sorted.forEach(g => {
        const opt = make('button', 'fb-student-menu-opt' + (g.sig === group.sig ? ' on' : ''));
        opt.type = 'button';
        opt.setAttribute('role', 'option');
        opt.setAttribute('aria-selected', g.sig === group.sig ? 'true' : 'false');
        opt.dataset.studentSig = g.sig;
        const meta = make('span', 'fb-student-menu-meta');
        meta.textContent = g.words.length + ' 词' + (g.sentenceCount ? ' · ' + g.sentenceCount + ' 造句题' : '');
        if (g.sig === group.sig) meta.append(make('span', '', '✓'));
        opt.append(make('span', 'fb-student-menu-name', g.display), meta);
        opt.onclick = e => {
          e?.stopPropagation?.();
          closeSwitcher();
          if (g.sig === group.sig) return;
          vocabGroupOpen = g.sig;
          vocabDetailQuery = '';
          vocabDetailSource = '__ALL__';
          vocabDetailContentType = (g.words.length === 0 && (g.sentenceCount || 0) > 0) ? 'sentence_build' : 'word';
          vocabDetailActiveSlot = '';
          vocabDetailStatusScope = 'lesson';
          vocabDetailFilter = 'all';
          vocabDetailSubject = '';
          vocabDetailLimit = 150;
          vocabDetailMode = (g.lessons.length || g.mountCount) ? 'lesson' : 'flat';
          void redrawHost();
        };
        swList.append(opt);
      });
    };
    switcherBtn.onclick = e => {
      e?.stopPropagation?.();
      const willOpen = switcherMenu.hidden;
      if (!willOpen) { closeSwitcher(); return; }
      swSearch.value = '';
      paintSwitcherList();
      switcherMenu.hidden = false;
      switcherBtn.setAttribute('aria-expanded', 'true');
      document.addEventListener?.('pointerdown', onOutsideSwitcher, true);
      document.addEventListener?.('keydown', onSwitcherKey, true);
      swSearch.focus?.();
    };
    swSearch.oninput = swSearch.onsearch = paintSwitcherList;

    // Detached reference kept so SAT inline add-row updates stay safe without cluttering topbar
    const totalPill = make('span', 'fb-pill', '');
    const sourceBar = make('div', 'fb-seg-sm fb-vocab-sources');
    sourceBar.setAttribute('role', 'group');
    sourceBar.setAttribute('aria-label', '来源筛选');
    const right = make('div', 'fb-topbar-right fb-search-group');
    right.setAttribute('role', 'search');
    const selActs = make('span', 'fb-row fb-sel-acts'); selActs.style.gap = '6px'; selActs.style.flexWrap = 'nowrap'; selActs.hidden = true;
    const search = prepSearchInput(make('input'), '搜单词 / 释义', '搜单词 / 释义');
    search.className = 'fb-search fb-top-search';
    search.value = vocabDetailQuery;
    const addBtn = iconBtn('fb-vocab-add-btn', SVG_ICON.plus, () => { addBarOpen = !addBarOpen; paintAddBar(); }, '新增生词 / 挂载课次', '新增生词 / 挂载课次');
    const orgBtn = iconBtn('fb-organize-btn', SVG_ICON.organize, () => openOrganizeVocab(group.primary), '整理词库', '整理词库');
    right.append(selActs, search, addBtn, orgBtn);
    head.append(backBtn, switcher);
    if (multiSource) head.append(sourceBar);
    head.append(right);

    // Single-row compact horizontal primary toolbar (disciplines + 写作造句 / 阅读完型 + view switch)
    const toolbar = make('div', 'fb-recite-toolbar');
    const toolbarLeft = make('div', 'fb-recite-toolbar-left');
    const toolbarRight = make('div', 'fb-recite-toolbar-right');
    const subjectBar = make('div', 'fb-vocab-subjects');
    const viewSlot = make('div');
    viewSlot.style.display = 'contents';
    toolbarLeft.append(subjectBar);
    toolbarRight.append(viewSlot);
    toolbar.append(toolbarLeft, toolbarRight);

    // Master-Detail Split Workspace
    const splitWrap = make('div', 'fb-recite-split');
    const rail = make('div', 'fb-recite-rail');
    rail.setAttribute('role', 'listbox');
    rail.setAttribute('aria-label', '课次目录');
    const stage = make('div', 'fb-recite-stage');
    const stageHead = make('div', 'fb-stage-head');
    const stageBody = make('div', 'fb-stage-body');
    const filterBar = make('div', 'fb-vocab-filters');
    const scopeToggle = make('div', 'fb-seg-sm fb-stage-scope-toggle');
    scopeToggle.setAttribute('role', 'group');
    scopeToggle.setAttribute('aria-label', '筛选范围');
    scopeToggle.hidden = true;
    const listWrap = make('div', 'fb-vocab-list');
    const moreWrap = make('div', 'fb-load-more-wrap');
    stageBody.append(listWrap, moreWrap);
    stage.append(stageHead, stageBody);
    splitWrap.append(rail, stage);

    const addSlot = make('div');
    const dock = make('div', 'fb-vocab-dock');
    dock.hidden = true;
    dock.setAttribute('role', 'region');
    dock.setAttribute('aria-label', '批量选词操作');
    host.append(toolbar, addSlot, splitWrap, dock);

    const mountQuestionCount = m => (Array.isArray(m?.items) && m.items.length ? m.items.length : 1);
    const mountSubjectOf = m => {
      const lObj = m?.lesson_id ? lessonById.get(m.lesson_id) : null;
      return subjectOf(lObj?.subject || m?.subject || '其他');
    };
    const matchMountQuery = (m, qRaw) => {
      const q = String(qRaw || '').trim().toLowerCase();
      if (!q) return true;
      const lObj = m?.lesson_id ? lessonById.get(m.lesson_id) : null;
      const parts = [
        m?.title,
        m?.lesson_code,
        lObj?.title,
        lObj?.lesson_code,
        m?.subject,
        ...(Array.isArray(m?.items) ? m.items.flatMap(it => [
          it?.prompt, it?.full_sentence, it?.zh_hint, it?.grammar_note, it?.source_tag,
          ...(Array.isArray(it?.answer_tokens) ? it.answer_tokens : []),
        ]) : []),
      ];
      return parts.some(p => String(p || '').toLowerCase().includes(q));
    };
    const currentMountsByType = mountTypeKey => {
      const pickedSources = vocabDetailSource === '__ALL__' ? sources : sources.filter(s => s.key === vocabDetailSource);
      const lessonIdSet = new Set();
      const bucketSet = new Set();
      for (const s of pickedSources) {
        (s.group.lessons || []).forEach(l => { if (l?.id) lessonIdSet.add(l.id); });
        (s.group.buckets || []).forEach(b => { if (b) bucketSet.add(b); });
      }
      const seen = new Set();
      const out = [];
      for (const m of (allMounts || [])) {
        if (!m || m.archived_at || String(m.mount_type || '') !== mountTypeKey || seen.has(m.id)) continue;
        const hit = (m.lesson_id && lessonIdSet.has(m.lesson_id)) || (m.learner && bucketSet.has(m.learner));
        if (!hit) continue;
        seen.add(m.id);
        out.push(m);
      }
      return out.sort((a, b) => compareLessonsByFixedCode(
        lessonById.get(a.lesson_id) || {lesson_date: a.lesson_date, lesson_code: a.lesson_code, id: a.id},
        lessonById.get(b.lesson_id) || {lesson_date: b.lesson_date, lesson_code: b.lesson_code, id: b.id}
      ));
    };
    const currentSentenceMounts = () => currentMountsByType('sentence_build');
    const mountStatusBadge = mountsList => {
      if (!mountsList.length) return {cls: '', text: '待考察'};
      if (mountsList.some(m => m.status === 'needs_review')) return {cls: 'bad', text: '待复查'};
      if (mountsList.every(m => m.status === 'passed')) return {cls: 'ok', text: '已通过 ✓'};
      return {cls: '', text: '待考察'};
    };
    const renderFallbackMountCards = (containerEl, mountsList, {showItemPreview = true} = {}) => {
      containerEl.textContent = '';
      if (!mountsList.length) return;
      const section = make('div', 'lm-section');
      const headRow = make('div', 'lm-head');
      const hl = make('div', 'lm-head-left');
      hl.append(make('span', 'lm-title', '写作造句题'), make('span', 'lm-count', String(mountsList.length)));
      headRow.append(hl);
      const list = make('div', 'lm-list');
      for (const m of mountsList) {
        const st = m.status === 'passed' ? {cls: 'status-passed', text: '已通过 ✓'}
          : m.status === 'needs_review' ? {cls: 'status-needs_review', text: '待复查'}
          : {cls: 'status-pending', text: '待考察'};
        const card = make('div', 'lm-card is-' + (m.status || 'pending'));
        const row = make('div', 'lm-card-row');
        const main = make('div', 'lm-card-main');
        const chips = make('div', 'lm-chips');
        chips.append(make('span', 'lm-pill type', '完成句子'));
        if (m.lesson_code) chips.append(make('span', 'lm-pill code', m.lesson_code));
        chips.append(make('span', 'lm-pill ' + st.cls, st.text));
        const tRow = make('div', 'lm-card-title-row');
        const items = Array.isArray(m.items) ? m.items : [];
        tRow.append(make('span', 'lm-card-title', m.title || '完成句子'), make('span', 'lm-card-meta', items.length + ' 题'));
        main.append(chips, tRow);
        row.append(main);
        card.append(row);
        if (showItemPreview && items.length) {
          const pv = make('div', 'lm-items-preview');
          items.forEach((it, idx) => {
            const pRow = make('div', 'lm-item-preview-row');
            pRow.append(make('span', 'lm-item-qno', 'Q' + (idx + 1)));
            const pBody = make('div', 'lm-item-preview-body');
            if (it?.prompt) pBody.append(make('div', 'lm-item-prompt', String(it.prompt)));
            if (it?.template) pBody.append(make('div', 'lm-item-template', Array.isArray(it.template) ? it.template.join(' ') : String(it.template)));
            if (it?.full_sentence || it?.zh_hint || it?.grammar_note) {
              const ans = make('details', 'lm-item-ans');
              ans.append(make('summary', '', '参考答案与解析'));
              const ab = make('div', 'lm-item-ans-body');
              if (it.full_sentence) ab.append(make('div', 'lm-item-full', String(it.full_sentence)));
              if (it.zh_hint) ab.append(make('div', 'lm-item-hint', '释义：' + it.zh_hint));
              if (it.grammar_note) ab.append(make('div', 'lm-item-note', '要点：' + it.grammar_note));
              ans.append(ab);
              pBody.append(ans);
            }
            pRow.append(pBody);
            pv.append(pRow);
          });
          card.append(pv);
        }
        list.append(card);
      }
      section.append(headRow, list);
      containerEl.append(section);
    };
    const renderLessonSentenceMounts = (containerEl, lessonObj, mountsList, {showItemPreview = true, sectionTitle = '写作造句题', filterMountIds = null} = {}) => {
      if (!mountsList.length) { containerEl.textContent = ''; return; }
      ensureLessonMountsInit();
      const targetLesson = lessonObj || {
        id: mountsList[0].lesson_id || ('mount-' + mountsList[0].id),
        learner: mountsList[0].learner || group.primary,
        subject: mountsList[0].subject || '写作',
        lesson_date: mountsList[0].lesson_date || '',
        lesson_code: mountsList[0].lesson_code || '',
        title: mountsList[0].title || '',
      };
      const scopedIds = Array.isArray(filterMountIds) ? filterMountIds : mountsList.map(m => m.id).filter(Boolean);
      const mountTypes = [...new Set(mountsList.map(m => String(m?.mount_type || '')).filter(Boolean))];
      if (typeof globalThis.wayonLessonMounts?.mountIntoLesson === 'function') {
        void globalThis.wayonLessonMounts.mountIntoLesson(containerEl, targetLesson, {
          client: client(),
          mode,
          getOwnerId: () => activeOwner,
          flash,
          filterTypes: mountTypes.length ? mountTypes : ['sentence_build'],
          filterMountIds: scopedIds.length ? scopedIds : undefined,
          hideTrigger: true,
          hideWhenEmpty: true,
          showItemPreview,
          sectionTitle,
          preloadedMounts: mountsList,
          onLessonChanged: () => { dropMountsCache(); if (libraryOpen && libraryView === 'vocab') void redrawHost(); },
        });
      } else {
        renderFallbackMountCards(containerEl, mountsList, {showItemPreview});
      }
    };

    const currentRows = () => {
      const pickedSources = vocabDetailSource === '__ALL__' ? sources : sources.filter(s => s.key === vocabDetailSource);
      const map = new Map();
      for (const s of pickedSources) {
        for (const w of s.group.words) {
          if (w.archived) continue;
          const k = wordKey(w.word);
          if (!k) continue;
          if (!map.has(k)) map.set(k, w);
          else map.set(k, {...map.get(k), ...mergeVocabStatsPatch(map.get(k), w)});
        }
      }
      return [...map.values()].sort((a, b) => String(b.lesson_date || '').localeCompare(String(a.lesson_date || '')) || (b.wrong_count || 0) - (a.wrong_count || 0));
    };

    const syncAllVisibleDom = () => {
      (listWrap.querySelectorAll?.('.fb-vrow, .fb-sat-row') || []).forEach(el => {
        const id = el.dataset?.wordId;
        if (!id) return;
        const on = selectedIds.has(id);
        el.classList.toggle('is-picked', on);
        const input = el.querySelector?.('input[type="checkbox"]');
        if (input) input.checked = on;
      });
      syncLessonHeaders.forEach(fn => fn());
    };

    const formatLessonRanges = nums => {
      const sorted = [...nums].sort((a, b) => a - b);
      if (!sorted.length) return '';
      const ranges = [];
      let start = sorted[0], end = sorted[0];
      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i] === end + 1) {
          end = sorted[i];
        } else {
          ranges.push(start === end ? 'L' + start : 'L' + start + '-L' + end);
          start = end = sorted[i];
        }
      }
      ranges.push(start === end ? 'L' + start : 'L' + start + '-L' + end);
      return ranges.length <= 3 ? ranges.join('、') : 'L' + sorted[0] + '-L' + sorted[sorted.length - 1];
    };

    const vocabSelectionCopyTitle = (displayName, rows) => {
      const list = Array.isArray(rows) ? rows : [];
      const subjSet = new Set();
      const lNoBySubj = new Map();
      for (const r of list) {
        const lObj = r?.lesson_id ? lessonById.get(r.lesson_id) : null;
        const rawSubj = lObj?.subject || r?.subject || '';
        const subj = rawSubj ? subjectOf(rawSubj) : '';
        if (subj) {
          subjSet.add(subj);
          if (!lNoBySubj.has(subj)) lNoBySubj.set(subj, new Set());
        }
        const lNo = lObj ? lessonNo(lObj.title) : null;
        if (subj && lNo) lNoBySubj.get(subj).add(lNo);
      }
      const subjects = [...subjSet];
      const formatSubjPart = subj => {
        const rangeStr = formatLessonRanges(lNoBySubj.get(subj) || []);
        return rangeStr ? (subj + rangeStr) : subj;
      };
      if (subjects.length >= 1) {
        return displayName + '-' + subjects.map(formatSubjPart).join('+');
      }
      return displayName + '-' + md(today()) + '选词';
    };

    const warmLessonBodies = list => {
      const ids = [...new Set((list || []).map(r => r?.lesson_id).filter(id => id && !bodies.has(id) && lessonById.has(id)))];
      ids.slice(0, 6).forEach(id => { void lessonBody(id).catch(() => {}); });
    };

    const buildSelectionButtons = (rows, allVisPicked) => {
      const lessonIdsForDispatch = [...new Set(rows.map(r => r?.lesson_id).filter(id => id && lessonById.has(id)))];
      const singleLessonObj = lessonIdsForDispatch.length === 1 ? lessonById.get(lessonIdsForDispatch[0]) : null;
      const selIsTableImg = isTableImageVocabRows(rows, lessonById);
      const selTableTitle = () => group.display + ' · ' + (singleLessonObj ? lessonTag(singleLessonObj) : ((vocabDetailSubject || satRowSubject(rows[0], lessonById) || '词汇表') + ' ' + md(today())));
      const selList = [
        iconBtn('pri fb-vocab-to-quiz', SVG_ICON.quizAdd, () => openAddToTodayQuizModal(group.display, group.primary, rows, singleLessonObj ? {lessonObj: singleLessonObj} : {}), '加入今日抽背', '加入今日抽背 (' + rows.length + ')'),
        iconBtn('fb-vocab-copy-sel', SVG_ICON.copy, async () => {
          if (isTableImageVocabRows(rows, lessonById)) {
            await copySatTableImage(rows, vocabTableImageOpts(selTableTitle(), rows.length));
            return;
          }
          const lessonIds = [...new Set(rows.map(r => r?.lesson_id).filter(id => id && lessonById.has(id)))];
          const allCached = lessonIds.every(id => bodies.has(id));
          let orderedRows = rows;
          try { orderedRows = await feedbackOrder(rows.map(r => ({...r}))); } catch {}
          const ok = await copyPlain(wordsCopyText(vocabSelectionCopyTitle(group.display, orderedRows), orderedRows));
          flash(ok ? '已复制 ' + orderedRows.length + ' 词' : allCached ? '复制失败' : '词序已同步，请再点一次复制', !ok);
        }, selIsTableImg ? '复制表格图（可直接粘贴发微信）' : '复制所选', (selIsTableImg ? '复制表格图' : '复制所选') + ' (' + rows.length + ')'),
      ];
      if (typeof globalThis.wayonVocabShare?.shareList === 'function') {
        const shareSelBtn = iconBtn('fb-vocab-share-sel', SVG_ICON.shareLink, () => invokeVocabShare(rows, { phase: '词库', day: today() }, shareSelBtn), '生成发音链接', '生成发音链接 (' + rows.length + ')');
        selList.push(shareSelBtn);
      }
      selList.push(
        iconBtn('fb-vocab-sel-all' + (allVisPicked ? ' on' : ''), SVG_ICON.checkAll, () => {
          if (allVisPicked) {
            lastVisibleRows.forEach(r => { selectedIds.delete(r.id); selectedRowById.delete(r.id); });
          } else {
            lastVisibleRows.forEach(r => { selectedIds.add(r.id); selectedRowById.set(r.id, r); });
          }
          syncAllVisibleDom();
          paintSelectionBar();
        }, allVisPicked ? '取消全选当前列表' : '全选当前列表', allVisPicked ? '取消全选当前列表' : '全选当前列表 (' + lastVisibleRows.length + ')'),
        iconBtn('fb-vocab-clear-sel', SVG_ICON.close, () => {
          selectedIds.clear();
          selectedRowById.clear();
          syncAllVisibleDom();
          paintSelectionBar();
        }, '清空已选', '清空已选 (' + rows.length + ')')
      );
      return selList;
    };

    const paintSelectionBar = () => {
      selActs.textContent = '';
      dock.textContent = '';
      if (!selectedIds.size) {
        selActs.hidden = true;
        dock.hidden = true;
        listWrap.classList.remove('has-dock');
        return;
      }
      const rows = [...selectedIds].map(id => selectedRowById.get(id)).filter(Boolean);
      warmLessonBodies(rows);
      const allVisPicked = lastVisibleRows.length > 0 && lastVisibleRows.every(r => selectedIds.has(r.id));
      selActs.hidden = false;
      selActs.append(make('span', 'fb-pill fb-sel-count', '已选 ' + rows.length));
      const dockActs = make('div', 'fb-vocab-dock-acts');
      dockActs.append(...buildSelectionButtons(rows, allVisPicked));
      dock.append(make('span', 'fb-vocab-dock-count', '已选 ' + rows.length + ' 词'), make('span', 'fb-vocab-dock-sep'), dockActs);
      dock.hidden = false;
      listWrap.classList.add('has-dock');
    };

    bindDragWordSelect(listWrap, {
      rowSelector: '.fb-vrow, .fb-sat-row',
      ignoreSelector: '.fb-vrow-acts, .fb-vrow-src, .fb-vrow-edit, .fb-sat-ops, .fb-sat-bar, .fb-sat-foot, button, a, select, textarea, input:not([type="checkbox"])',
      getRowChecked: rowEl => Boolean(rowEl?.dataset?.wordId && selectedIds.has(rowEl.dataset.wordId)),
      setRowChecked: (rowEl, on) => {
        const id = rowEl?.dataset?.wordId;
        if (!id) return;
        const dataRow = rowEl._vocabRow;
        if (on) { selectedIds.add(id); if (dataRow) selectedRowById.set(id, dataRow); rowEl.classList.add('is-picked'); }
        else { selectedIds.delete(id); selectedRowById.delete(id); rowEl.classList.remove('is-picked'); }
        const cb = rowEl.querySelector?.('input[type="checkbox"]');
        if (cb) cb.checked = on;
      },
      getSelectedCount: () => selectedIds.size,
      onFinish: () => { syncLessonHeaders.forEach(fn => fn()); paintSelectionBar(); },
    });

    const parseTableOrLines = rawText => {
      const out = [], seen = new Set();
      const pushOne = (w, p, m) => {
        const cleanW = capWord(String(w || '').replace(/^\s*(?:\d{1,3}[\.\)、\)]\s*|[-•*·★☆]+\s*)/, '').trim());
        if (!cleanW || /^(?:no\.?|#|word|单词|英文单词)$/i.test(cleanW)) return;
        const k = wordKey(cleanW);
        if (!k || seen.has(k)) return;
        seen.add(k);
        const rawP = String(p || '').trim();
        const cleanP = /[（(]/.test(rawP) ? formatSatPos(rawP) : normPos(rawP);
        const cleanM = String(m || '').trim();
        out.push({word: cleanW, pos: cleanP || null, meaning: cleanM, extra: null});
      };
      for (const rawLine of String(rawText || '').split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || /^[\|\s:\-—–]+$/.test(line)) continue;
        if (line.includes('|') || line.includes('\t')) {
          let cells = (line.includes('|') ? line.replace(/^\||\|$/g, '').split('|') : line.split('\t'))
            .map(c => c.trim()).filter(c => c && !/^[★☆*]+$/.test(c));
          if (cells.length >= 2 && /^\d{1,3}$/.test(cells[0])) cells = cells.slice(1);
          if (cells.length >= 3 && normPos(cells[1].replace(/[（(][^）)]*[）)]/g, ''))) {
            pushOne(cells[0], cells[1], cells.slice(2).join(' '));
            continue;
          }
          if (cells.length >= 2) {
            pushOne(cells[0], '', cells.slice(1).join(' '));
            continue;
          }
        }
        const parsed = parsePastedVocab(line);
        if (parsed.length) parsed.forEach(x => pushOne(x.word, x.pos, x.meaning));
      }
      return out;
    };

    const paintAddBar = () => {
      addSlot.textContent = '';
      if (!addBarOpen) return;
      const box = make('div', 'fb-vocab-addbar');
      const topRow = make('div', 'fb-addbar-top');
      const modeSeg = make('div', 'fb-seg-sm fb-addbar-seg');
      modeSeg.append(
        btn(addBarMode === 'single' ? 'on' : '', '单条添加', () => { addBarMode = 'single'; paintAddBar(); }, undefined, '快速添加 1 个生词'),
        btn(addBarMode === 'batch' ? 'on' : '', '批量挂载课次', () => { addBarMode = 'batch'; paintAddBar(); }, undefined, '粘贴表格/清单按课次（如 SAT L5）批量挂载到词库')
      );
      const cancelTop = btnSpan('fb-btn', '收起', () => { addBarOpen = false; paintAddBar(); });
      topRow.append(modeSeg, cancelTop);
      box.append(topRow);

      const targetBucket = (vocabDetailSource !== '__ALL__' && sources.find(s => s.key === vocabDetailSource)?.group.primary) || group.primary;

      if (addBarMode === 'single') {
        const row = make('div', 'fb-row');
        const wIn = make('input'); wIn.type = 'text'; wIn.className = 'fb-search'; wIn.placeholder = '单词 / 短语'; wIn.setAttribute('aria-label', '单词'); wIn.style.flex = '1 1 140px';
        const pSel = make('select'); pSel.className = 'fb-search'; pSel.setAttribute('aria-label', '词性');
        ['', ...POS_OPTIONS].forEach(p => { const op = make('option', '', p ? p + '.' : '词性'); op.value = p; pSel.append(op); });
        const mIn = make('input'); mIn.type = 'text'; mIn.className = 'fb-search'; mIn.placeholder = '中文释义'; mIn.setAttribute('aria-label', '释义'); mIn.style.flex = '2 1 180px';
        const sIn = make('input'); sIn.type = 'text'; sIn.className = 'fb-search'; sIn.placeholder = '学科（如 SAT）'; sIn.setAttribute('aria-label', '学科'); sIn.size = 8; sIn.value = vocabDetailSubject || '';
        const saveBtn = btnSpan('fb-btn pri', '保存', async () => {
          const wText = wIn.value.trim();
          if (!wText) { wIn.focus(); return; }
          saveBtn.disabled = true;
          try {
            const added = await addVocab(targetBucket, [{word: wText, pos: pSel.value || null, meaning: mIn.value.trim(), subject: sIn.value.trim() || null}]);
            addBarOpen = false;
            flash('已添加 ' + wText);
            if (added?.[0]) {
              allWords.unshift(added[0]);
              group.words.unshift(added[0]);
            }
            await redrawHost();
          } catch (e) { flash('添加失败：' + (e.message || e), true); saveBtn.disabled = false; }
        });
        row.append(wIn, pSel, mIn, sIn, saveBtn);
        box.append(row);
        addSlot.append(box);
        wIn.focus();
        return;
      }

      const metaRow = make('div', 'fb-mount-meta');
      const sIn = make('input'); sIn.type = 'text'; sIn.className = 'fb-search'; sIn.placeholder = '学科（如 SAT）'; sIn.setAttribute('aria-label', '挂载学科'); sIn.value = vocabDetailSubject || 'SAT'; sIn.style.width = '112px';
      const lIn = make('input'); lIn.type = 'number'; lIn.min = '1'; lIn.max = '150'; lIn.className = 'fb-search'; lIn.placeholder = '课次（如 5）'; lIn.setAttribute('aria-label', '挂载课次'); lIn.style.width = '102px';
      const dIn = make('input'); dIn.type = 'date'; dIn.className = 'fb-search'; dIn.value = today(); dIn.setAttribute('aria-label', '课次日期');
      metaRow.append(sIn, lIn, dIn);
      const ta = make('textarea', 'fb-mount-ta');
      ta.placeholder = '粘贴生词表格或清单（支持 Markdown 表格、制表符、或每行「单词 词性 释义」）';
      ta.setAttribute('aria-label', '粘贴课次生词');
      const foot = make('div', 'fb-row');
      foot.style.justifyContent = 'space-between';
      const hint = make('span', 'fb-meta', '输入后按「学科 + L课次」以表格形式归档到本学生词库');
      const mountBtn = btnSpan('fb-btn pri', '挂载到词库', async () => {
        const subj = sIn.value.trim() || 'SAT';
        const lNoVal = Number(lIn.value) || null;
        const lDate = dIn.value || today();
        const words = parseTableOrLines(ta.value);
        if (!words.length) { flash('未识别到生词，请检查粘贴格式', true); ta.focus(); return; }
        mountBtn.disabled = true;
        try {
          const title = lDate + ' ' + subj + (lNoVal ? ' L' + lNoVal : '') + ' 课堂生词';
          const body = [title, '', ...words.map((w, i) => (i + 1) + '. ' + w.word + (w.pos ? ' ' + w.pos + '.' : '') + (w.meaning ? ' ' + w.meaning : ''))].join('\n');
          const res = await saveLesson({learner: targetBucket, subject: subj, lesson_date: lDate, title, body, fixed_no: lNoVal}, words, true);
          if (res?.duplicate) { flash('该课次内容已存在，未重复挂载'); mountBtn.disabled = false; return; }
          addBarOpen = false;
          vocabDetailSubject = subjectOf(subj);
          vocabDetailMode = 'lesson';
          flash('已挂载 ' + subj + (lNoVal ? ' L' + lNoVal : '') + ' · ' + words.length + ' 词');
          await redrawHost();
        } catch (e) { flash('挂载失败：' + (e.message || e), true); mountBtn.disabled = false; }
      });
      foot.append(hint, mountBtn);
      box.append(metaRow, ta, foot);
      addSlot.append(box);
      ta.focus();
    };

    const isMastered = r => (r.box || 0) >= 3 && r.last_result !== 'wrong';
    const isUnquizzed = r => !(r.right_count || 0) && !(r.wrong_count || 0) && !r.last_quizzed_at;

    const paint = () => {
      vocabDetailQuery = search.value;
      const isSentenceView = vocabDetailContentType === 'sentence_build';
      const isClozeView = vocabDetailContentType === 'reading_cloze';
      const isSpecialMountView = isSentenceView || isClozeView;
      const baseRows = currentRows();
      const baseSentenceMounts = currentMountsByType('sentence_build');
      const baseClozeMounts = currentMountsByType('reading_cloze');
      const baseActiveMounts = isClozeView ? baseClozeMounts : baseSentenceMounts;
      totalPill.textContent = baseRows.length + ' 词';
      const nextPlaceholder = isSentenceView
        ? '搜题目 / 句型 / 课号'
        : isClozeView
          ? '搜完型题目 / 课号'
          : '搜单词 / 释义';
      search.placeholder = nextPlaceholder;
      search.setAttribute('aria-label', nextPlaceholder);

      if (multiSource) {
        sourceBar.textContent = '';
        sourceBar.append(btn(vocabDetailSource === '__ALL__' ? 'on' : '', '全部', () => { vocabDetailSource = '__ALL__'; vocabDetailActiveSlot = ''; vocabDetailLimit = 150; paint(); }, undefined, '合并查看个人与班课内容'));
        sources.forEach(s => {
          sourceBar.append(btn(vocabDetailSource === s.key ? 'on' : '', s.label, () => { vocabDetailSource = s.key; vocabDetailActiveSlot = ''; vocabDetailLimit = 150; paint(); }, undefined, '仅看「' + s.label + '」来源内容'));
        });
      }

      const dayStr = today();
      const subjStats = new Map();
      for (const r of baseRows) {
        const lObj = r.lesson_id ? lessonById.get(r.lesson_id) : null;
        const sName = subjectOf(lObj?.subject || r.subject || '其他');
        const lDay = String(lObj?.lesson_date || r.lesson_date || '');
        let st = subjStats.get(sName);
        if (!st) { st = {name: sName, count: 0, latest: ''}; subjStats.set(sName, st); }
        st.count++;
        if (lDay > st.latest) st.latest = lDay;
      }
      const sortedSubjects = [...subjStats.values()]
        .filter(st => st.count > 0)
        .sort((a, b) => b.latest.localeCompare(a.latest) || b.count - a.count || a.name.localeCompare(b.name, 'zh'));
      const subjects = sortedSubjects.map(s => s.name);
      if (!isSpecialMountView && vocabDetailSubject && !subjects.includes(vocabDetailSubject)) vocabDetailSubject = '';

      subjectBar.textContent = '';
      subjectBar.hidden = false;
      const mkWordSubjBtn = (val, label, tip) => {
        const active = !isSpecialMountView && vocabDetailSubject === val;
        const b = btn('fb-btn' + (active ? ' on' : ''), label, () => {
          vocabDetailContentType = 'word';
          vocabDetailSubject = val;
          vocabDetailActiveSlot = '';
          vocabDetailLimit = 150;
          paint();
        }, undefined, tip);
        b.dataset.subject = val;
        b.dataset.kind = 'word';
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
        return b;
      };
      if (sortedSubjects.length >= 1) {
        subjectBar.append(mkWordSubjBtn('', '全部学科', '查看该学生全部学科单词'));
        sortedSubjects.forEach(s => {
          subjectBar.append(mkWordSubjBtn(s.name, s.name, '仅看「' + s.name + '」单词'));
        });
        const sep = make('span', 'fb-subj-sep');
        sep.setAttribute('aria-hidden', 'true');
        subjectBar.append(sep);
      }
      const mkMountTabBtn = (subjKey, kindKey, label, tip) => {
        const active = vocabDetailContentType === kindKey;
        const b = btn('fb-btn' + (active ? ' on' : ''), label, () => {
          if (vocabDetailContentType === kindKey) return;
          vocabDetailContentType = kindKey;
          vocabDetailSubject = '';
          vocabDetailActiveSlot = '';
          vocabDetailFilter = 'all';
          vocabDetailLimit = 150;
          paint();
        }, undefined, tip);
        b.dataset.subject = subjKey;
        b.dataset.kind = kindKey;
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
        return b;
      };
      subjectBar.append(
        mkMountTabBtn('__SENTENCE__', 'sentence_build', '写作造句', '查看写作造句题与解析'),
        mkMountTabBtn('__CLOZE__', 'reading_cloze', '阅读完型', '查看阅读完型题目')
      );

      const subjectRows = (!isSpecialMountView && vocabDetailSubject)
        ? baseRows.filter(r => {
            const lObj = r.lesson_id ? lessonById.get(r.lesson_id) : null;
            return subjectOf(lObj?.subject || r.subject || '其他') === vocabDetailSubject;
          })
        : baseRows;

      const hasAnyLesson = isSentenceView
        ? baseSentenceMounts.some(m => m.lesson_id && lessonById.has(m.lesson_id))
        : isClozeView
          ? baseClozeMounts.some(m => m.lesson_id && lessonById.has(m.lesson_id))
          : baseRows.some(r => r.lesson_id && lessonById.has(r.lesson_id));
      const activeMode = (vocabDetailMode === 'lesson' && hasAnyLesson) ? 'lesson' : 'flat';

      viewSlot.textContent = '';
      if (hasAnyLesson) {
        const viewSeg = make('div', 'fb-seg-sm fb-vocab-view-seg');
        viewSeg.append(
          btn(activeMode === 'lesson' ? 'on' : '', '按课次', () => { vocabDetailMode = 'lesson'; paint(); }, undefined, '双栏课次目录与直达画布'),
          btn(activeMode === 'flat' ? 'on' : '', '列表', () => { vocabDetailMode = 'flat'; vocabDetailLimit = 150; paint(); }, undefined, '平铺展示全部内容')
        );
        viewSlot.append(viewSeg);
      }

      const matchStatus = r => {
        if (vocabDetailFilter === 'wrong') return (r.wrong_count || 0) > 0;
        if (vocabDetailFilter === 'due') return Boolean(r.due_date && r.due_date <= dayStr);
        if (vocabDetailFilter === 'unquizzed') return isUnquizzed(r);
        if (vocabDetailFilter === 'mastered') return isMastered(r);
        return true;
      };
      const rawQ = search.value.trim();
      const searchMatchedWords = isSpecialMountView
        ? []
        : subjectRows.filter(r => matchWordQuery(r, rawQ));
      const filtered = searchMatchedWords.filter(matchStatus);
      const filteredMounts = isSpecialMountView
        ? baseActiveMounts.filter(m => matchMountQuery(m, rawQ))
        : [];
      const railMounts = isSpecialMountView ? filteredMounts : [];

      const linkedMountsForBucket = b => {
        if (!b || !baseSentenceMounts.length) return [];
        const lIds = new Set((b.lessons || []).map(l => l?.id).filter(Boolean));
        if (b.lessonObj?.id) lIds.add(b.lessonObj.id);
        const code = b.lessonObj ? displayLessonBadge(b.lessonObj).code : (b.badgeInfo?.code || '');
        const seen = new Set();
        return baseSentenceMounts.filter(m => {
          if (!m || seen.has(m.id)) return false;
          const hit = (m.lesson_id && lIds.has(m.lesson_id)) || (code && m.lesson_code === code);
          if (!hit) return false;
          seen.add(m.id);
          return true;
        });
      };

      const buildVocabRow = (r, onSelectionChange, opts = {}) => {
        const isTable = Boolean(opts.tableMode);
        const isSentRow = isTable && isSentenceVocabRow(r);
        const row = make('div', 'fb-vrow' + (isTable ? ' fb-vrow-table' : '') + (isSentRow ? ' is-sentence' : '') + (selectedIds.has(r.id) ? ' is-picked' : ''));
        row.dataset.wordId = r.id;
        row._vocabRow = r;
        const cb = make('input'); cb.type = 'checkbox'; cb.checked = selectedIds.has(r.id); cb.setAttribute('aria-label', '选择 ' + r.word);
        cb.dataset.tip = '点击或上下拖动连选（Shift 连选区间）';
        cb.title = '点击或上下拖动连选（Shift 连选区间）';
        cb.onchange = () => {
          if (cb.checked) { selectedIds.add(r.id); selectedRowById.set(r.id, r); row.classList.add('is-picked'); }
          else { selectedIds.delete(r.id); selectedRowById.delete(r.id); row.classList.remove('is-picked'); }
          if (onSelectionChange) onSelectionChange();
          paintSelectionBar();
        };
        const np = normPos(r.pos);
        const notes = entryNotes(r);

        const prof = make('div', 'fb-vrow-prof');
        const boxLevel = Math.min(5, Math.max(0, Number(r.box) || 0));
        const dots = make('span', 'fb-box-dots');
        dots.setAttribute('aria-label', '熟练度 ' + boxLevel + '/5');
        dots.dataset.tip = '熟练度 ' + boxLevel + '/5';
        dots.title = '熟练度 ' + boxLevel + '/5';
        for (let i = 0; i < 5; i++) dots.append(make('span', 'fb-box-dot' + (i < boxLevel ? (boxLevel >= 4 ? ' master' : ' on') : '')));
        prof.append(dots);
        const rc = Number(r.right_count) || 0, wc = Number(r.wrong_count) || 0;
        if (rc || wc) {
          const cnt = make('span', 'fb-vrow-cnt');
          cnt.dataset.tip = '历史抽背：对 ' + rc + ' 次 · 错 ' + wc + ' 次';
          cnt.title = cnt.dataset.tip;
          if (rc) cnt.append(make('span', 'ok', '✓' + rc));
          if (wc) cnt.append(make('span', 'bad', '✗' + wc));
          prof.append(cnt);
        }

        const acts = make('div', 'fb-vrow-acts');
        const vSpeakBtn = iconBtn('fb-vrow-speak-btn', SVG_ICON.speaker, e => { e?.stopPropagation?.(); speakQuizItem(r, vSpeakBtn); }, '朗读：' + r.word, '朗读发音');
        vSpeakBtn.setAttribute('aria-pressed', 'false');
        acts.append(
          vSpeakBtn,
          iconBtn('fb-vrow-edit-btn', SVG_ICON.edit, () => { editingWordId = editingWordId === r.id ? '' : r.id; paint(); }, '编辑生词', '编辑词条'),
          iconBtn('danger fb-vrow-del-btn', SVG_ICON.trash, async () => {
            if (!await askConfirm('归档生词？', '「' + r.word + '」将从词库隐藏，历史抽背记录保留。', '归档', true)) return;
            try {
              await busy('正在归档…', async () => {
                const targets = Array.isArray(r._aliases) && r._aliases.length ? r._aliases : [r];
                for (const t of targets) {
                  await updateVocab(t.id, {archived: true});
                  t.archived = true;
                }
                r.archived = true;
                dropVocabCache(r.learner);
              });
              selectedIds.delete(r.id); selectedRowById.delete(r.id);
              paintSelectionBar();
              flash('已归档');
              paint();
            } catch (e) { flash('归档失败：' + (e.message || e), true); }
          }, '归档生词', '归档隐藏此词')
        );

        if (isSentRow) {
          const noCell = make('span', 'fb-vrow-no', String(opts.index || ''));
          const sentCell = make('div', 'fb-vrow-sentence-cell');
          const sentMain = make('div', 'fb-vrow-sentence-main');
          sentMain.append(make('span', 'fb-vrow-sentence-tag', '例句'), make('span', 'fb-vrow-sentence-text', r.word));
          sentCell.append(sentMain);
          if (r.meaning || notes.length) {
            const sub = make('div', 'fb-vrow-sentence-sub');
            if (r.meaning) sub.append(make('div', 'fb-vrow-mean', r.meaning));
            if (notes.length) sub.append(make('div', 'fb-vrow-notes', notes.join('\n')));
            sentCell.append(sub);
          }
          row.append(cb, noCell, sentCell, prof, acts);
        } else if (isTable) {
          const noCell = make('span', 'fb-vrow-no', String(opts.index || ''));
          const wHead = make('div', 'fb-vrow-head');
          wHead.append(make('b', '', r.word));
          const posCell = make('div', 'fb-vrow-pos-cell');
          const posDisp = /[（(]/.test(String(r.pos || '')) ? formatSatPos(r.pos) : (np ? np + '.' : '');
          if (posDisp) posCell.append(make('span', 'fb-vrow-pos', posDisp));
          else posCell.append(make('span', 'fb-vrow-pos-empty', '—'));
          const meanCell = make('div', 'fb-vrow-mean-cell');
          if (r.meaning) meanCell.append(make('div', 'fb-vrow-mean', r.meaning));
          if (notes.length) meanCell.append(make('div', 'fb-vrow-notes', notes.join('\n')));
          row.append(cb, noCell, wHead, posCell, meanCell, prof, acts);
        } else {
          const main = make('div', 'fb-vrow-main');
          const wHead = make('div', 'fb-vrow-head');
          wHead.append(make('b', '', r.word));
          const posDisp = /[（(]/.test(String(r.pos || '')) ? formatSatPos(r.pos) : (np ? np + '.' : '');
          if (posDisp) wHead.append(make('span', 'fb-vrow-pos', posDisp));
          main.append(wHead);
          if (r.meaning) main.append(make('div', 'fb-vrow-mean', r.meaning));
          if (notes.length) main.append(make('div', 'fb-vrow-notes', notes.join('\n')));

          const lessonObj = r.lesson_id ? lessonById.get(r.lesson_id) : null;
          let srcEl = make('span', '');
          if (lessonObj) {
            const bInfo = displayLessonBadge(lessonObj);
            const srcLabel = subjectOf(lessonObj.subject) + (bInfo.hasFixed ? ' #' + bInfo.fixedNo : (bInfo.short !== '—' ? ' ' + bInfo.short : (lessonObj.lesson_date ? ' ' + md(lessonObj.lesson_date) : '')));
            const srcTip = lessonBadgeTip(lessonObj, bInfo);
            srcEl = btnSpan('fb-vrow-src', srcLabel, () => {
              closeLibrary();
              open = true;
              document.body.dataset.feedbackOpen = 'true';
              if (root) root.hidden = false;
              const fbBtn = document.getElementById('nav-feedback');
              fbBtn?.classList.add('on');
              fbBtn?.setAttribute('aria-pressed', 'true');
              view = 'all';
              learnerOpen = lessonObj.learner;
              learnerSubject = subjectOf(lessonObj.subject);
              vocabGroupOpen = null;
              highlightLessonId = lessonObj.id;
              renderPanel();
            }, '查看来源课 ' + (bInfo.code || srcLabel), '跳转查看来源课堂反馈（' + (srcTip || srcLabel) + '）');
            if (bInfo.code) srcEl.dataset.lessonCode = bInfo.code;
          } else if (r.subject || r.lesson_date) {
            srcEl = make('span', 'fb-meta', [subjectOf(r.subject), r.lesson_date ? md(r.lesson_date) : ''].filter(Boolean).join(' '));
          }
          row.append(cb, main, prof, srcEl, acts);
        }

        if (editingWordId === r.id) {
          const edRow = make('div', 'fb-vrow-edit');
          const ew = make('input'); ew.type = 'text'; ew.className = 'fb-search ve-w'; ew.value = r.word || ''; ew.placeholder = '单词'; ew.setAttribute('aria-label', '编辑单词');
          const ep = make('select'); ep.className = 'fb-search ve-p'; ep.setAttribute('aria-label', '编辑词性');
          const curP = /[（(]/.test(String(r.pos || '')) ? formatSatPos(r.pos) : normPos(r.pos);
          ['', ...POS_OPTIONS, ...(curP && !POS_OPTIONS.includes(curP) ? [curP] : [])].forEach(p => { const op = make('option', '', p ? (/[（(]/.test(p) ? p : p + '.') : '词性'); op.value = p; ep.append(op); });
          ep.value = curP;
          const em = make('input'); em.type = 'text'; em.className = 'fb-search ve-m'; em.value = r.meaning || ''; em.placeholder = '释义'; em.setAttribute('aria-label', '编辑释义');
          const en = make('input'); en.type = 'text'; en.className = 'fb-search ve-n'; en.value = entryNotes(r).join('\n'); en.placeholder = '备注（可选）'; en.setAttribute('aria-label', '编辑备注');
          const saveEd = btnSpan('fb-btn pri', '保存', async () => {
            const nextW = capWord(ew.value.trim());
            if (!nextW) { ew.focus(); return; }
            saveEd.disabled = true;
            try {
              const nextNotes = en.value.split('\n').map(x => x.trim()).filter(Boolean);
              const nextMeta = setEntryMeta({...r, word: nextW, pos: ep.value || '', meaning: em.value.trim()}, {notes: nextNotes});
              const patch = {word: nextW, pos: ep.value || null, meaning: em.value.trim(), extra: nextNotes.length || entryMeta(r) ? nextMeta.extra : null};
              await updateVocab(r.id, patch);
              Object.assign(r, patch);
              dropVocabCache(r.learner);
              editingWordId = '';
              flash('已保存');
              paint();
            } catch (e) { flash('保存失败：' + (e.message || e), true); saveEd.disabled = false; }
          });
          const cancelEd = btnSpan('fb-btn', '取消', () => { editingWordId = ''; paint(); });
          edRow.append(ew, ep, em, en, saveEd, cancelEd);
          row.append(edRow);
        }
        return row;
      };

      syncLessonHeaders.length = 0;
      listWrap.textContent = '';
      moreWrap.textContent = '';
      rail.textContent = '';
      stageHead.textContent = '';
      stageBody.classList.toggle('has-dock', selectedIds.size > 0);
      const isLessonSplit = activeMode === 'lesson';
      splitWrap.classList.toggle('is-flat', !isLessonSplit);

      const cntWrong = searchMatchedWords.filter(r => (r.wrong_count || 0) > 0).length;
      const cntDue = searchMatchedWords.filter(r => r.due_date && r.due_date <= dayStr).length;
      const cntUnq = searchMatchedWords.filter(isUnquizzed).length;
      const cntMast = searchMatchedWords.filter(isMastered).length;

      const buildLessonBuckets = (wordRows, mountRows) => {
        const map = new Map();
        const ensure = (lObj, fallbackSubj, fallbackDate, fallbackTitle, fallbackCode = '') => {
          let slotKey, subj, lessonDate, title, lNo, badgeInfo, pseudo;
          if (lObj) {
            subj = subjectOf(lObj.subject || fallbackSubj || '其他');
            badgeInfo = displayLessonBadge(lObj);
            lNo = badgeInfo.hasFixed ? badgeInfo.fixedNo : lessonNo(lObj.title);
            lessonDate = lObj.lesson_date || fallbackDate || '';
            title = lObj.title || fallbackTitle || '';
            const grpSig = canonicalGroupSig(lObj.learner);
            slotKey = (lessonDate && badgeInfo.hasFixed) ? (grpSig + '|' + lessonDate + '|' + subj + '|F' + badgeInfo.fixedNo)
              : (lessonDate && lNo) ? (grpSig + '|' + lessonDate + '|' + subj + '|' + lNo)
              : ('lesson|' + lObj.id);
            pseudo = false;
          } else {
            subj = subjectOf(fallbackSubj || '其他');
            badgeInfo = {short: fallbackCode ? '造句' : '生词', fixedNo: null, code: fallbackCode, saasTag: '', hasFixed: false};
            lNo = null;
            lessonDate = fallbackDate || '';
            title = fallbackTitle || (lessonDate ? '散落生词' : '手动添加 / 其他');
            slotKey = fallbackCode ? ('mount|' + fallbackCode) : ('orphan|' + subj + '|' + lessonDate);
            pseudo = true;
          }
          let bucket = map.get(slotKey);
          if (!bucket) {
            bucket = {slotKey, subj, lessonDate, title, lNo, badgeInfo, pseudo, lessonObj: lObj, lessons: lObj ? [lObj] : [], rows: [], mounts: []};
            map.set(slotKey, bucket);
          } else if (lObj && !bucket.lessons.some(x => x.id === lObj.id)) {
            bucket.lessons.push(lObj);
          }
          return bucket;
        };
        for (const r of wordRows) {
          const lObj = r.lesson_id ? lessonById.get(r.lesson_id) : null;
          ensure(lObj, r.subject, r.lesson_date, '').rows.push(r);
        }
        for (const m of mountRows) {
          const lObj = m.lesson_id ? lessonById.get(m.lesson_id) : null;
          const bk = ensure(lObj, m.subject, m.lesson_date, m.title || '完成句子', m.lesson_code || m.id || 'mount');
          if (!bk.mounts.some(x => x.id === m.id)) bk.mounts.push(m);
        }
        return [...map.values()].sort((a, b) => {
          if (a.pseudo !== b.pseudo) return a.pseudo ? 1 : -1;
          return compareLessonsByFixedCode(
            a.lessonObj || {lesson_date: a.lessonDate, id: a.slotKey},
            b.lessonObj || {lesson_date: b.lessonDate, id: b.slotKey}
          );
        });
      };

      const latestStudentLessonObj = () => {
        const picked = vocabDetailSource === '__ALL__' ? sources : sources.filter(s => s.key === vocabDetailSource);
        const allLs = picked.flatMap(s => s.group.lessons || []).filter(Boolean);
        if (!allLs.length) return null;
        return [...allLs].sort(compareLessonsByFixedCode)[0];
      };

      const renderStageStatusControls = (activeBucketRows = []) => {
        const subRow = make('div', 'fb-stage-head-sub');
        const showStatusPills = !isSpecialMountView;
        filterBar.textContent = '';
        filterBar.hidden = !showStatusPills;
        scopeToggle.textContent = '';
        scopeToggle.hidden = true;
        if (showStatusPills) {
          const isLessonScoped = isLessonSplit && vocabDetailStatusScope === 'lesson';
          const countBase = isLessonScoped ? activeBucketRows : searchMatchedWords;
          const cAll = countBase.length;
          const cWrong = countBase.filter(r => (r.wrong_count || 0) > 0).length;
          const cDue = countBase.filter(r => r.due_date && r.due_date <= dayStr).length;
          const cUnq = countBase.filter(isUnquizzed).length;
          const cMast = countBase.filter(isMastered).length;
          const fmtTab = (base, n, alwaysCount = false) => (alwaysCount || n > 0) ? (base + ' ' + n) : base;
          [
            ['all', fmtTab('全部', cAll, cAll > 0), isLessonScoped ? '显示本节全部生词' : '显示全部生词'],
            ['wrong', fmtTab('错词', cWrong), '查看历史答错过的生词（自动跨课次聚合）'],
            ['due', fmtTab('到期', cDue), '查看到期需复习的生词（自动跨课次聚合）'],
            ['unquizzed', fmtTab('未抽', cUnq), '查看尚未抽背过的新词（自动跨课次聚合）'],
            ['mastered', fmtTab('已掌握', cMast), '查看熟练度 ≥ 3 且最近未错的生词'],
          ].forEach(([k, label, tip]) => {
            filterBar.append(btnSpan('fb-btn' + (vocabDetailFilter === k ? ' on' : ''), label, () => {
              vocabDetailFilter = k;
              vocabDetailStatusScope = k === 'all' ? 'lesson' : 'all';
              vocabDetailLimit = 150;
              paint();
            }, undefined, tip));
          });
          subRow.append(filterBar);
          if (isLessonSplit && vocabDetailFilter !== 'all') {
            const lessonMatchCnt = activeBucketRows.filter(matchStatus).length;
            scopeToggle.hidden = false;
            scopeToggle.append(
              btn(vocabDetailStatusScope === 'all' ? 'on' : '', '跨课次全部 ' + filtered.length, () => { vocabDetailStatusScope = 'all'; vocabDetailLimit = 150; paint(); }, undefined, '聚合该学生所有课次符合条件的生词'),
              btn(vocabDetailStatusScope === 'lesson' ? 'on' : '', '仅本节 ' + lessonMatchCnt, () => { vocabDetailStatusScope = 'lesson'; paint(); }, undefined, '仅筛选左侧当前选中课次')
            );
            subRow.append(scopeToggle);
          }
        }
        subRow.hidden = !showStatusPills;
        if (!subRow.hidden) stageHead.append(subRow);
      };

      const buildFlatMountsSection = () => {
        if (!filteredMounts.length) return null;
        const wrap = make('div', 'fb-vocab-mounts-flat');
        for (const m of filteredMounts) {
          const slot = make('div', 'fb-vocab-mount-flat-item');
          const targetLesson = m.lesson_id ? lessonById.get(m.lesson_id) : null;
          renderLessonSentenceMounts(slot, targetLesson, [m], {showItemPreview: true, sectionTitle: '', filterMountIds: [m.id]});
          wrap.append(slot);
        }
        return wrap;
      };

      const renderStageEmpty = (msg, {subMsg = '', showAllScopeBtn = false} = {}) => {
        listWrap.className = 'fb-vocab-groups';
        const empty = make('div', 'fb-stage-empty fb-vocab-empty');
        empty.append(make('div', '', msg));
        if (subMsg) empty.append(make('div', 'fb-stage-empty-sub', subMsg));
        if (showAllScopeBtn) {
          empty.append(btnSpan('fb-btn', '查看跨课次全部（' + filtered.length + '）', () => { vocabDetailStatusScope = 'all'; paint(); }));
        }
        listWrap.append(empty);
      };

      const renderStageTopbar = ({title, code = '', metaText = '', words = [], lessonLabel = '', lessonObj = null, isSatLesson = false, showWordActs = true, linkedMountCount = 0, onOpenLinkedMounts = null}) => {
        const top = make('div', 'fb-stage-head-top');
        const tGrp = make('div', 'fb-stage-title-group');
        const titleEl = make('h4', 'fb-stage-title', title);
        if (code) {
          titleEl.title = code;
          titleEl.dataset.lessonCode = code;
        }
        tGrp.append(titleEl);
        if (metaText) tGrp.append(make('span', 'fb-stage-meta', metaText));
        if (linkedMountCount > 0 && typeof onOpenLinkedMounts === 'function') {
          const linkBtn = make('button', 'fb-stage-mount-link', '含 ' + linkedMountCount + ' 造句题 →');
          linkBtn.type = 'button';
          linkBtn.title = '切换至写作造句栏目并定位该课次';
          linkBtn.onclick = e => {
            e?.preventDefault?.(); e?.stopPropagation?.();
            onOpenLinkedMounts();
          };
          tGrp.append(linkBtn);
        }
        const acts = make('div', 'fb-stage-acts');
        const getTargets = () => {
          const picked = words.filter(r => selectedIds.has(r.id));
          return picked.length ? picked : words;
        };
        if (!isSpecialMountView && subjectRows.length > 1) {
          const sampleScope = vocabDetailSubject || '全部';
          const sampleBtn = make('button', 'fb-btn fb-stage-sample');
          sampleBtn.type = 'button';
          sampleBtn.innerHTML = SVG_ICON.shuffle;
          sampleBtn.append(make('span', '', '随机抽词'));
          const sampleTip = '从整个' + sampleScope + '词库（' + subjectRows.length + ' 词）随机抽选指定数量单词去抽背';
          sampleBtn.title = sampleTip;
          sampleBtn.dataset.tip = sampleTip;
          sampleBtn.onclick = e => {
            e?.preventDefault?.(); e?.stopPropagation?.();
            openVocabSampleModal(group.display, group.primary, subjectRows, {
              subjectLabel: vocabDetailSubject || '',
              lessonById,
              onSelectRows: pickedRows => {
                selectedIds.clear();
                selectedRowById.clear();
                pickedRows.forEach(r => { if (r?.id) { selectedIds.add(r.id); selectedRowById.set(r.id, r); } });
                syncAllVisibleDom();
                paintSelectionBar();
                flash('已选中随机抽取的 ' + pickedRows.length + ' 词（可复制表格图 / 生成发音链接 / 派发抽背）');
              },
            });
          };
          acts.append(sampleBtn);
        }
        if (showWordActs && words.length > 0) {
          const dispBtn = make('button', 'fb-btn pri fb-stage-dispatch');
          dispBtn.type = 'button';
          dispBtn.innerHTML = SVG_ICON.quizAdd;
          dispBtn.append(make('span', '', '派发抽背'));
          dispBtn.onclick = e => {
            e?.preventDefault?.(); e?.stopPropagation?.();
            void openAddToTodayQuizModal(group.display, group.primary, getTargets(), {lessonLabel, lessonObj});
          };
          const stageIsTableImg = Boolean(isSatLesson || isTableImageVocabRows(words, lessonById));
          const stageCopyTip = stageIsTableImg ? '复制表格图（可直接粘贴发微信）' : '复制本节词表';
          const copyBtn = iconBtn('fb-stage-copy', SVG_ICON.copy, async e => {
            e?.preventDefault?.(); e?.stopPropagation?.();
            const targetRows = getTargets();
            if (isSatLesson || isTableImageVocabRows(targetRows, lessonById)) {
              const sameLesson = lessonObj && targetRows.every(r => !r?.lesson_id || r.lesson_id === lessonObj.id);
              const tag = sameLesson ? lessonTag(lessonObj) : (lessonLabel || title || '词汇表');
              const ok = await copySatTableImage(targetRows, vocabTableImageOpts(group.display + ' · ' + tag, targetRows.length));
              if (ok) { copyBtn.dataset.copied = '1'; setTimeout(() => { delete copyBtn.dataset.copied; }, 1600); }
              return;
            }
            let orderedRows = targetRows;
            try { orderedRows = await feedbackOrder(targetRows.map(r => ({...r}))); } catch {}
            const ok = await copyPlain(wordsCopyText(group.display + '-' + (lessonLabel || title), orderedRows));
            if (ok) { copyBtn.dataset.copied = '1'; setTimeout(() => { delete copyBtn.dataset.copied; }, 1600); }
            flash(ok ? '已复制 ' + orderedRows.length + ' 词' : '复制失败', !ok);
          }, stageCopyTip, stageCopyTip);
          acts.append(dispBtn, copyBtn);
          if (typeof globalThis.wayonVocabShare?.shareList === 'function') {
            const shareBtn = iconBtn('fb-stage-share', SVG_ICON.shareLink, () => invokeVocabShare(
              getTargets(),
              shareOptsForList(getTargets(), '词库', lessonObj?.lesson_date || today()),
              shareBtn
            ), '生成发音练习链接', '生成发音链接');
            acts.append(shareBtn);
          }
        }
        if (acts.children.length) top.append(tGrp, acts);
        else top.append(tGrp);
        stageHead.append(top);
      };

      const renderFlatStage = () => {
        const hasAny = isSpecialMountView ? filteredMounts.length > 0 : filtered.length > 0;
        const totalQ = filteredMounts.reduce((s, m) => s + mountQuestionCount(m), 0);
        const title = isClozeView
          ? '阅读完型'
          : isSentenceView
            ? '全部造句题'
            : (vocabDetailSubject ? (vocabDetailSubject + ' · 列表') : '全部生词');
        const metaText = isClozeView
          ? (totalQ ? totalQ + ' 题' : '')
          : isSentenceView
            ? (totalQ + ' 题')
            : (filtered.length + ' 词');
        renderStageTopbar({
          title,
          metaText,
          words: filtered,
          lessonLabel: vocabDetailSubject || '列表',
          lessonObj: latestStudentLessonObj(),
          showWordActs: !isSpecialMountView && filtered.length > 0,
          showMountBtn: !isClozeView,
        });
        renderStageStatusControls(searchMatchedWords);
        if (!hasAny) {
          lastVisibleRows = [];
          if (isClozeView) {
            renderStageEmpty('暂无阅读完型题目', {subMsg: '后续添加阅读完型题后将自动展示在这里'});
          } else {
            const emptyMsg = isSentenceView
              ? (rawQ ? '未找到匹配的写作造句题' : '暂无写作造句题')
              : '暂无生词';
            renderStageEmpty(emptyMsg, {showMountCta: isSentenceView && !rawQ});
          }
          paintSelectionBar();
          return;
        }
        if (isSpecialMountView) {
          lastVisibleRows = [];
          listWrap.className = 'fb-vocab-groups';
          const fm = buildFlatMountsSection();
          if (fm) listWrap.append(fm);
          paintSelectionBar();
          return;
        }
        const visible = filtered.slice(0, vocabDetailLimit);
        lastVisibleRows = visible;
        listWrap.className = 'fb-vocab-list';
        visible.forEach(r => listWrap.append(buildVocabRow(r, null)));
        if (filtered.length > visible.length) {
          const rem = filtered.length - visible.length;
          moreWrap.append(btnSpan('fb-btn fb-load-more', '加载更多（剩余 ' + rem + ' 词）', () => { vocabDetailLimit += 150; paint(); }));
        }
        paintSelectionBar();
      };

      if (isClozeView && !filteredMounts.length) {
        splitWrap.classList.add('is-flat');
        viewSlot.textContent = '';
        renderFlatStage();
        return;
      }

      if (!isLessonSplit) {
        renderFlatStage();
        return;
      }

      // Master-Detail left rail buckets (flat, no nested <details class="fb-subject">!)
      const railBuckets = buildLessonBuckets(searchMatchedWords, railMounts);
      const isGlobalAggregate = !isSpecialMountView && vocabDetailFilter !== 'all' && vocabDetailStatusScope === 'all';
      if (isSentenceView && !railBuckets.length) {
        vocabDetailActiveSlot = '';
        splitWrap.classList.add('is-flat');
        renderStageTopbar({
          title: '写作造句',
          metaText: '',
          lessonObj: latestStudentLessonObj(),
          showWordActs: false,
          showMountBtn: true,
        });
        renderStageStatusControls([]);
        renderStageEmpty(rawQ ? '未找到匹配的写作造句题' : '暂无写作造句题', {showMountCta: !rawQ});
        paintSelectionBar();
        return;
      }
      if (!railBuckets.length) {
        vocabDetailActiveSlot = '';
        renderStageTopbar({
          title: vocabDetailSubject || group.display,
          metaText: '0 词',
          showWordActs: false,
          showMountBtn: !isClozeView,
        });
        renderStageStatusControls([]);
        renderStageEmpty('暂无生词', {showMountCta: false});
        paintSelectionBar();
        return;
      }

      // Ensure valid active slot selection (default to first/newest lesson!)
      const allowAllMountsSlot = isSentenceView && railMounts.length > 0;
      const validSlots = new Set(railBuckets.map(b => b.slotKey));
      if (allowAllMountsSlot) validSlots.add('__ALL_MOUNTS__');
      if (!vocabDetailActiveSlot || !validSlots.has(vocabDetailActiveSlot)) {
        vocabDetailActiveSlot = railBuckets[0].slotKey;
      }

      const railCardNodes = [];
      const selectSlot = nextKey => {
        if (!validSlots.has(nextKey)) return;
        vocabDetailActiveSlot = nextKey;
        if (!isSpecialMountView && vocabDetailFilter !== 'all' && vocabDetailStatusScope === 'all') {
          vocabDetailStatusScope = 'lesson';
        }
        railCardNodes.forEach(({key, el}) => {
          const on = key === vocabDetailActiveSlot;
          el.classList.toggle('is-active', on);
          el.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        renderActiveStage();
      };

      // Optional pinned "全部造句题" entry at top of rail in sentence_build mode
      if (allowAllMountsSlot) {
        const allQ = railMounts.reduce((s, m) => s + mountQuestionCount(m), 0);
        const allItem = make('div', 'fb-rail-item fb-rail-all-mounts' + (vocabDetailActiveSlot === '__ALL_MOUNTS__' ? ' is-active' : ''));
        allItem.tabIndex = 0;
        allItem.setAttribute('role', 'option');
        allItem.setAttribute('aria-selected', vocabDetailActiveSlot === '__ALL_MOUNTS__' ? 'true' : 'false');
        allItem.dataset.slotKey = '__ALL_MOUNTS__';
        allItem.append(make('span', 'fb-rail-all-label', '全部造句题'), make('span', 'fb-pill lm-count-pill', allQ + ' 题'));
        allItem.onclick = () => selectSlot('__ALL_MOUNTS__');
        rail.append(allItem);
        railCardNodes.push({key: '__ALL_MOUNTS__', el: allItem});
      }

      const bindRailItemKeys = el => {
        el.addEventListener('keydown', e => {
          if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) return;
          if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
          const idx = railCardNodes.findIndex(x => x.el === el);
          if (idx < 0) return;
          const nextIdx = e.key === 'ArrowDown' ? Math.min(railCardNodes.length - 1, idx + 1) : Math.max(0, idx - 1);
          if (nextIdx === idx) return;
          e.preventDefault?.();
          const target = railCardNodes[nextIdx];
          target.el.focus?.();
          target.el.scrollIntoView?.({block: 'nearest'});
          selectSlot(target.key);
        });
      };

      // Build restrained 2-row left rail cards
      const showSubjChipInRail = !isSpecialMountView && !vocabDetailSubject;
      railBuckets.forEach(b => {
        const isSatLesson = isSatSubject(b.subj);
        const lRows = [...b.rows].sort((a, c) => (isSatLesson ? 0 : ((c.wrong_count || 0) - (a.wrong_count || 0))) || String(a.id || '').localeCompare(String(c.id || '')));
        const lMounts = b.mounts || [];
        const lMountQCount = lMounts.reduce((s, m) => s + mountQuestionCount(m), 0);
        const hasWords = lRows.length > 0 && !isSpecialMountView;
        const hasMounts = lMounts.length > 0 && isSpecialMountView;
        const wrongRows = lRows.filter(r => (r.wrong_count || 0) > 0);
        const quizzedN = lRows.filter(r => (r.right_count || 0) > 0 || (r.wrong_count || 0) > 0 || r.last_quizzed_at).length;
        const bInfo = b.lessonObj ? displayLessonBadge(b.lessonObj) : b.badgeInfo;
        const lessonLabel = [b.subj, (!b.pseudo && bInfo.short !== '—') ? bInfo.short : '', bInfo.code || (b.lessonDate ? md(b.lessonDate) : '')].filter(Boolean).join(' ');

        const card = make('div', 'fb-lesson fb-vlesson vx-pick-lesson fb-rail-item' + (!hasWords && hasMounts ? ' is-mount-only' : '') + (b.slotKey === vocabDetailActiveSlot && !isGlobalAggregate ? ' is-active' : ''));
        card.tabIndex = 0;
        card.setAttribute('role', 'option');
        card.setAttribute('aria-selected', (b.slotKey === vocabDetailActiveSlot && !isGlobalAggregate) ? 'true' : 'false');
        card.dataset.slotKey = b.slotKey;
        const fullTip = [bInfo.code || '', b.title && b.title !== b.subj ? b.title : ''].filter(Boolean).join(' · ');
        if (fullTip) card.title = fullTip;

        const row1 = make('div', 'fb-rail-row1');
        const cb = make('input');
        cb.type = 'checkbox';
        cb.setAttribute('aria-label', '全选本节生词');
        cb.addEventListener('click', e => e.stopPropagation());
        if (!hasWords) cb.hidden = true;
        const badgeText = b.pseudo ? (hasWords ? '生词' : '造句') : bInfo.short;
        const badge = make('span', 'vx-no' + (b.pseudo ? ' vx-quiz' : bInfo.short === '—' ? ' none' : ''), badgeText);
        if (!b.pseudo) {
          badge.dataset.fixedCode = bInfo.hasFixed ? '1' : '';
          if (bInfo.code) badge.dataset.lessonCode = bInfo.code;
        }
        row1.append(cb, badge);
        if (showSubjChipInRail) {
          const subjTone = 'tone-' + (['blue', 'green', 'amber', 'purple', 'teal', 'pink', 'coral', 'gray'][Math.abs([...String(b.subj)].reduce((h, c) => h + c.charCodeAt(0), 0)) % 8]);
          row1.append(make('span', 'fb-chip ' + subjTone, b.subj));
        }
        const when = make('span', 'vx-when', b.lessonDate ? md(b.lessonDate) : b.subj);
        if (b.lessonDate) when.append(make('small', '', weekday(b.lessonDate)));
        row1.append(when);

        const row2 = make('div', 'fb-rail-row2');
        const counts = make('span', 'fb-rail-counts');
        const countsText = make('span', 'fb-rail-count-txt');
        const tags = make('span', 'fb-rail-tags');
        counts.append(countsText);
        let wrongBtn = null;
        if (hasWords) {
          if (wrongRows.length > 0) {
            counts.append(make('span', 'fb-pill bad vx-qstat', '错 ' + wrongRows.length));
            wrongBtn = make('button', 'vx-pick-wrong-btn', '选错词');
            wrongBtn.type = 'button';
            wrongBtn.dataset.tip = '仅选本节错词';
            wrongBtn.title = '仅选本节错词';
            wrongBtn.setAttribute('aria-label', '选择本节 ' + wrongRows.length + ' 个错词');
            tags.append(wrongBtn);
          } else if (quizzedN > 0) {
            counts.append(make('span', 'fb-pill ok vx-qstat', '已抽 ✓'));
          } else {
            counts.append(make('span', 'fb-pill vx-qstat', '未抽'));
          }
          const isTableLesson = Boolean(isSatLesson || isMountedTableLesson(b.lessonObj) || isTableImageVocabRows(lRows, lessonById));
          const vlessonCopyTip = isTableLesson ? '复制表格图（可直接粘贴发微信）' : '复制本节词表';
          const copyLessonBtn = iconBtn('fb-vlesson-copy', SVG_ICON.copy, async e => {
            e?.preventDefault?.(); e?.stopPropagation?.();
            const pickedInLesson = lRows.filter(r => selectedIds.has(r.id));
            const targetRows = pickedInLesson.length ? pickedInLesson : lRows;
            if (isTableLesson) {
              const tag = b.lessonObj ? lessonTag(b.lessonObj) : (lessonLabel || b.subj);
              const ok = await copySatTableImage(targetRows, vocabTableImageOpts(group.display + ' · ' + tag, targetRows.length));
              if (ok) { copyLessonBtn.dataset.copied = '1'; setTimeout(() => { delete copyLessonBtn.dataset.copied; }, 1600); }
              return;
            }
            let orderedRows = targetRows;
            try { orderedRows = await feedbackOrder(targetRows.map(r => ({...r}))); } catch {}
            const ok = await copyPlain(wordsCopyText(group.display + '-' + (lessonLabel || b.subj), orderedRows));
            if (ok) { copyLessonBtn.dataset.copied = '1'; setTimeout(() => { delete copyLessonBtn.dataset.copied; }, 1600); }
            flash(ok ? '已复制 ' + orderedRows.length + ' 词' : '复制失败', !ok);
          }, vlessonCopyTip, vlessonCopyTip);
          const dispatchBtn = iconBtn('fb-vlesson-dispatch', SVG_ICON.quizAdd, e => {
            e?.preventDefault?.(); e?.stopPropagation?.();
            const pickedInLesson = lRows.filter(r => selectedIds.has(r.id));
            void openAddToTodayQuizModal(group.display, group.primary, pickedInLesson.length ? pickedInLesson : lRows, {lessonLabel, lessonObj: b.lessonObj});
          }, '派发本节单词给任意同学', '派发给学生');
          tags.append(copyLessonBtn, dispatchBtn);
        } else if (hasMounts) {
          const mSt = mountStatusBadge(lMounts);
          counts.append(make('span', ('fb-pill ' + mSt.cls + ' vx-qstat').trim(), mSt.text));
        }
        row2.append(counts, tags);
        card.append(row1, row2);

        bindLessonMetaEditors({
          summary: row1, badge, when,
          badgeTip: !b.pseudo && b.lessonObj ? lessonBadgeTip(b.lessonObj, bInfo) : '',
          canEditNo: !b.pseudo && b.lessons.length > 0,
          canEditDate: hasWords || (!b.pseudo && b.lessons.length > 0),
          getNo: () => bInfo.hasFixed ? bInfo.fixedNo : b.lNo,
          getDate: () => b.lessonDate || '',
          onSaveNo: async nextNo => {
            const wasActive = vocabDetailActiveSlot === b.slotKey;
            const r = await busy('正在保存固定课号…', () => updateLessonMeta(b.lessons, {lesson_no: nextNo}));
            if (r.changed) {
              if (wasActive && b.lessonObj) {
                vocabDetailActiveSlot = (b.lessonDate && nextNo) ? (canonicalGroupSig(b.lessonObj.learner) + '|' + b.lessonDate + '|' + b.subj + '|F' + nextNo) : ('lesson|' + b.lessonObj.id);
              }
              flash(nextNo ? ('已修改固定课号为 #' + nextNo + (r.lesson_code ? '（' + r.lesson_code + '）' : '')) : '已清除固定课号');
              paint();
            }
          },
          onSaveDate: async nextDate => {
            const wasActive = vocabDetailActiveSlot === b.slotKey;
            const r = await busy('正在保存日期…', () => b.pseudo ? updateOrphanVocabDate(b.rows, nextDate) : updateLessonMeta(b.lessons, {lesson_date: nextDate}));
            if (r.changed) {
              if (!b.pseudo) {
                b.rows.forEach(w => {
                  w.lesson_date = nextDate;
                  if (Array.isArray(w._aliases)) w._aliases.forEach(a => { a.lesson_date = nextDate; });
                });
                if (wasActive && b.lessonObj) {
                  vocabDetailActiveSlot = (nextDate && bInfo.hasFixed) ? (canonicalGroupSig(b.lessonObj.learner) + '|' + nextDate + '|' + b.subj + '|F' + bInfo.fixedNo)
                    : (nextDate && b.lNo) ? (canonicalGroupSig(b.lessonObj.learner) + '|' + nextDate + '|' + b.subj + '|' + b.lNo)
                    : ('lesson|' + b.lessonObj.id);
                }
              } else if (wasActive) {
                vocabDetailActiveSlot = 'orphan|' + b.subj + '|' + (nextDate || '');
              }
              flash(nextDate ? ('已修改日期为 ' + md(nextDate) + (r.lesson_code ? '（' + r.lesson_code + '）' : '')) : '已清除日期');
              paint();
            }
          },
        });

        const syncHead = () => {
          const pickedN = lRows.filter(r => selectedIds.has(r.id)).length;
          cb.checked = lRows.length > 0 && pickedN === lRows.length;
          cb.indeterminate = pickedN > 0 && pickedN < lRows.length;
          if (vocabDetailActiveSlot === b.slotKey) {
            const satHeadCbs = stageBody.querySelectorAll?.('.fb-sat-head-cb') || [];
            satHeadCbs.forEach(hcb => { hcb.checked = cb.checked; hcb.indeterminate = cb.indeterminate; });
          }
          if (hasWords) countsText.textContent = lRows.length + ' 词' + (pickedN ? ' · 选 ' + pickedN : '');
          else if (hasMounts) countsText.textContent = lMountQCount + ' 造句题';
          else countsText.textContent = '';
          if (wrongBtn) {
            const wrongIds = new Set(wrongRows.map(r => r.id));
            const allWrongOn = wrongRows.length > 0 && wrongRows.every(r => selectedIds.has(r.id));
            const extraOn = lRows.some(r => !wrongIds.has(r.id) && selectedIds.has(r.id));
            const onlyWrong = allWrongOn && !extraOn;
            wrongBtn.classList.toggle('on', onlyWrong);
            wrongBtn.setAttribute('aria-pressed', onlyWrong ? 'true' : 'false');
            wrongBtn.textContent = onlyWrong ? '已选错词' : '选错词';
          }
        };
        syncLessonHeaders.push(syncHead);
        syncHead();

        cb.onchange = () => {
          const want = cb.checked;
          lRows.forEach(r => {
            if (want) { selectedIds.add(r.id); selectedRowById.set(r.id, r); }
            else { selectedIds.delete(r.id); selectedRowById.delete(r.id); }
          });
          syncAllVisibleDom();
          paintSelectionBar();
        };
        if (wrongBtn) {
          wrongBtn.onclick = e => {
            e.preventDefault(); e.stopPropagation();
            const wrongIds = new Set(wrongRows.map(r => r.id));
            const allWrongOn = wrongRows.every(r => selectedIds.has(r.id));
            const extraOn = lRows.some(r => !wrongIds.has(r.id) && selectedIds.has(r.id));
            if (allWrongOn && !extraOn) {
              wrongRows.forEach(r => { selectedIds.delete(r.id); selectedRowById.delete(r.id); });
            } else {
              lRows.forEach(r => {
                if (wrongIds.has(r.id)) { selectedIds.add(r.id); selectedRowById.set(r.id, r); }
                else { selectedIds.delete(r.id); selectedRowById.delete(r.id); }
              });
            }
            syncAllVisibleDom();
            paintSelectionBar();
          };
        }

        const linkedMounts = hasWords ? linkedMountsForBucket(b) : [];
        b._ctx = {isSatLesson, lRows, lMounts, lMountQCount, hasWords, hasMounts, bInfo, lessonLabel, syncHead, linkedMounts};
        card.onclick = e => {
          if (e?.target?.closest?.('input,button')) return;
          selectSlot(b.slotKey);
        };
        bindRailItemKeys(card);
        rail.append(card);
        railCardNodes.push({key: b.slotKey, el: card});
      });

      const renderBucketWordsAndMounts = (b, hostContainer) => {
        const bodyEl = hostContainer;
        const {isSatLesson, lRows, lMounts, hasWords, hasMounts, lessonLabel, syncHead} = b._ctx;
        const mountSatTableCard = (hostContainer, {expanded = false} = {}) => {
              hostContainer.textContent = '';
              const card = make('div', 'fb-sat-card');
              const bar = make('div', 'fb-sat-bar');
              const barLeft = make('div', 'fb-sat-bar-left');
              const barTitle = make('span', 'fb-sat-bar-title', '表格');
              const saveState = make('span', 'fb-sat-save-state', '点击单元格可直接编辑');
              let saveStateTimer = 0;
              const setSaveState = (text, saved = false) => {
                clearTimeout(saveStateTimer);
                saveState.textContent = text;
                saveState.classList.toggle('saved', Boolean(saved));
                if (saved) {
                  saveStateTimer = setTimeout(() => {
                    if (saveState.isConnected) {
                      saveState.textContent = '点击单元格可直接编辑';
                      saveState.classList.remove('saved');
                    }
                  }, 2200);
                }
              };
              barLeft.append(barTitle, saveState);

              const getTargetRows = () => {
                const picked = lRows.filter(r => selectedIds.has(r.id));
                return picked.length ? picked : lRows;
              };
              const imgOpts = () => ({
                title: group.display + ' · ' + (lessonLabel || 'SAT 词汇表'),
                filename: (group.display + '_' + (lessonLabel || 'SAT') + '.png').replace(/[\s/\\:*?"<>|]+/g, '_'),
              });

              const barActs = make('div', 'fb-sat-bar-acts');
              const satCopyBtn = iconBtn('fb-sat-copy-table', SVG_ICON.copy, async e => {
                e?.preventDefault?.(); e?.stopPropagation?.();
                const targets = getTargetRows();
                const res = await copySatTable(targets);
                if (res.ok) {
                  satCopyBtn.dataset.copied = '1';
                  satCopyBtn.innerHTML = SVG_ICON.check;
                  setTimeout(() => { if (satCopyBtn.isConnected) satCopyBtn.innerHTML = SVG_ICON.copy; delete satCopyBtn.dataset.copied; }, 1500);
                }
                flash(res.ok ? ('已复制 SAT 表格 · ' + targets.length + ' 词（可粘贴为表格）') : '复制失败', !res.ok);
              }, '复制表格', '复制表格（备忘录 / Word / Notion / 表格可直接粘贴编辑）');
              const satImgBtn = iconBtn('fb-sat-copy-img', SVG_ICON.image, async e => {
                e?.preventDefault?.(); e?.stopPropagation?.();
                const targets = getTargetRows();
                const ok = await copySatTableImage(targets, imgOpts());
                if (ok) {
                  satImgBtn.dataset.copied = '1';
                  setTimeout(() => { delete satImgBtn.dataset.copied; }, 1500);
                }
              }, '复制表格图', '复制表格图（可直接粘贴发微信）');
              const satDlBtn = iconBtn('fb-sat-dl-img', SVG_ICON.download, async e => {
                e?.preventDefault?.(); e?.stopPropagation?.();
                await downloadSatTableImage(getTargetRows(), imgOpts());
              }, '下载表格图 PNG', '下载表格图 PNG');
              const satDispBtn = iconBtn('fb-sat-dispatch', SVG_ICON.quizAdd, e => {
                e?.preventDefault?.(); e?.stopPropagation?.();
                void openAddToTodayQuizModal(group.display, group.primary, getTargetRows(), {lessonLabel, lessonObj: b.lessonObj});
              }, '派发给任意同学', '派发给任意同学（抽背 / 写入词库）');
              barActs.append(satCopyBtn, satImgBtn, satDlBtn);
              if (!expanded) {
                const satExpBtn = iconBtn('fb-sat-expand', SVG_ICON.expand, e => {
                  e?.preventDefault?.(); e?.stopPropagation?.();
                  const expOv = overlay('SAT 词汇表 · ' + (lessonLabel || group.display), {
                    onClose: () => {
                      bodyEl.dataset.loaded = '';
                      populateBody();
                    },
                  });
                  const boxEl = expOv.ov.querySelector?.('.vx-box');
                  if (boxEl) boxEl.classList.add('vx-sat-expand-box');
                  mountSatTableCard(expOv.body, {expanded: true});
                  expOv.foot.append(btnSpan('fb-btn', '完成', () => expOv.requestClose()));
                }, '放大编辑表格', '放大编辑表格');
                barActs.append(satExpBtn);
              }
              barActs.append(satDispBtn);
              bar.append(barLeft, barActs);

              const wrap = make('div', 'fb-sat-table-wrap');
              const table = make('table', 'fb-sat-table');
              const thead = make('thead');
              const headTr = make('tr');
              const thPick = make('th', 'col-pick');
              const headCb = make('input');
              headCb.type = 'checkbox';
              headCb.className = 'fb-sat-head-cb';
              headCb.setAttribute('aria-label', '全选本表 SAT 单词');
              const initPicked = lRows.filter(r => selectedIds.has(r.id)).length;
              headCb.checked = lRows.length > 0 && initPicked === lRows.length;
              headCb.indeterminate = initPicked > 0 && initPicked < lRows.length;
              headCb.onchange = () => {
                const want = headCb.checked;
                lRows.forEach(r => {
                  if (want) { selectedIds.add(r.id); selectedRowById.set(r.id, r); }
                  else { selectedIds.delete(r.id); selectedRowById.delete(r.id); }
                });
                syncAllVisibleDom();
                (hostContainer.querySelectorAll?.('.fb-sat-row') || []).forEach(tr => {
                  const id = tr.dataset?.wordId;
                  if (!id) return;
                  const on = selectedIds.has(id);
                  tr.classList.toggle('is-picked', on);
                  const rcb = tr.querySelector?.('input[type="checkbox"]');
                  if (rcb) rcb.checked = on;
                });
                paintSelectionBar();
              };
              thPick.append(headCb);
              headTr.append(
                thPick,
                make('th', 'col-word', '英文单词'),
                make('th', 'col-pos', '词性'),
                make('th', 'col-mean', '中文意思'),
                make('th', 'col-ops', '')
              );
              thead.append(headTr);
              const tbody = make('tbody');

              const autoSizeTa = ta => {
                try {
                  ta.style.height = 'auto';
                  if (ta.scrollHeight) ta.style.height = Math.max(44, ta.scrollHeight) + 'px';
                } catch {}
              };

              const footCount = make('span', 'fb-meta', '共 ' + lRows.length + ' 词 · 失焦自动保存');

              const buildSatRow = r => {
                const tr = make('tr', 'fb-sat-row' + (selectedIds.has(r.id) ? ' is-picked' : ''));
                tr.dataset.wordId = r.id;
                tr._vocabRow = r;

                const tdPick = make('td', 'col-pick');
                const rcb = make('input');
                rcb.type = 'checkbox';
                rcb.checked = selectedIds.has(r.id);
                rcb.setAttribute('aria-label', '选择 ' + r.word);
                rcb.onchange = () => {
                  if (rcb.checked) { selectedIds.add(r.id); selectedRowById.set(r.id, r); tr.classList.add('is-picked'); }
                  else { selectedIds.delete(r.id); selectedRowById.delete(r.id); tr.classList.remove('is-picked'); }
                  syncHead();
                  paintSelectionBar();
                };
                tdPick.append(rcb);

                const tdWord = make('td', 'col-word');
                const wordInp = make('input');
                wordInp.type = 'text';
                wordInp.className = 'fb-sat-inp fb-sat-inp-word';
                wordInp.value = r.word || '';
                wordInp.placeholder = '英文单词';
                wordInp.setAttribute('aria-label', '英文单词');
                tdWord.append(wordInp);

                const tdPos = make('td', 'col-pos');
                const posInp = make('input');
                posInp.type = 'text';
                posInp.className = 'fb-sat-inp fb-sat-inp-pos';
                posInp.value = formatSatPos(r.pos);
                posInp.placeholder = '词性，如 adj. / vt.（过去式）';
                posInp.setAttribute('aria-label', '词性');
                tdPos.append(posInp);

                const tdMean = make('td', 'col-mean');
                const meanInp = make('textarea', 'fb-sat-ta fb-sat-inp-mean');
                meanInp.rows = 1;
                meanInp.value = r.meaning || '';
                meanInp.placeholder = '中文意思';
                meanInp.setAttribute('aria-label', '中文意思');
                meanInp.oninput = () => autoSizeTa(meanInp);
                if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => autoSizeTa(meanInp));
                tdMean.append(meanInp);

                let saving = false;
                const commitEdit = async () => {
                  if (saving) return;
                  const rawW = wordInp.value.trim();
                  if (!rawW) {
                    wordInp.value = r.word || '';
                    flash('英文单词不能为空', true);
                    return;
                  }
                  const nextW = capWord(rawW);
                  const rawP = posInp.value.trim();
                  const nextP = rawP ? formatSatPos(rawP) : null;
                  const nextM = meanInp.value.trim();
                  if (nextW === (r.word || '') && (nextP || '') === formatSatPos(r.pos) && nextM === (r.meaning || '')) {
                    wordInp.value = nextW;
                    posInp.value = nextP || '';
                    return;
                  }
                  saving = true;
                  setSaveState('保存中…');
                  try {
                    const patch = {word: nextW, pos: nextP, meaning: nextM};
                    const targets = Array.isArray(r._aliases) && r._aliases.length ? r._aliases : [r];
                    for (const t of targets) {
                      await updateVocab(t.id, patch);
                      Object.assign(t, patch);
                    }
                    Object.assign(r, patch);
                    wordInp.value = nextW;
                    posInp.value = nextP || '';
                    meanInp.value = nextM;
                    autoSizeTa(meanInp);
                    dropVocabCache(r.learner);
                    await syncSatLessonSnapshot(b.lessonObj?.id || r.lesson_id, lRows, b.lessonObj);
                    setSaveState('已保存 ✓', true);
                  } catch (err) {
                    setSaveState('保存失败');
                    flash('保存失败：' + (err.message || err), true);
                  } finally {
                    saving = false;
                  }
                };
                const onKeySave = e => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault?.();
                    void commitEdit();
                  }
                };
                wordInp.onblur = posInp.onblur = meanInp.onblur = commitEdit;
                wordInp.onkeydown = posInp.onkeydown = meanInp.onkeydown = onKeySave;

                const tdOps = make('td', 'col-ops');
                const ops = make('div', 'fb-sat-ops');
                const spkBtn = iconBtn('fb-vrow-speak-btn', SVG_ICON.speaker, e => { e?.stopPropagation?.(); speakQuizItem(r, spkBtn); }, '朗读：' + r.word, '朗读发音');
                spkBtn.setAttribute('aria-pressed', 'false');
                const delBtn = iconBtn('danger fb-vrow-del-btn', SVG_ICON.trash, async e => {
                  e?.stopPropagation?.();
                  if (!await askConfirm('归档生词？', '「' + r.word + '」将从此 SAT 表格移除，历史抽背记录保留。', '移除', true)) return;
                  try {
                    const targets = Array.isArray(r._aliases) && r._aliases.length ? r._aliases : [r];
                    for (const t of targets) {
                      await updateVocab(t.id, {archived: true});
                      t.archived = true;
                    }
                    r.archived = true;
                    dropVocabCache(r.learner);
                    const idx = lRows.indexOf(r);
                    if (idx >= 0) lRows.splice(idx, 1);
                    const bIdx = b.rows.indexOf(r);
                    if (bIdx >= 0) b.rows.splice(bIdx, 1);
                    selectedIds.delete(r.id); selectedRowById.delete(r.id);
                    await syncSatLessonSnapshot(b.lessonObj?.id || r.lesson_id, lRows, b.lessonObj);
                    tr.remove();
                    footCount.textContent = '共 ' + lRows.length + ' 词 · 失焦自动保存';
                    syncHead();
                    paintSelectionBar();
                    flash('已移除 ' + r.word);
                  } catch (err) { flash('移除失败：' + (err.message || err), true); }
                }, '移除此词', '从表格移除此词');
                ops.append(spkBtn, delBtn);
                tdOps.append(ops);

                tr.append(tdPick, tdWord, tdPos, tdMean, tdOps);
                return tr;
              };

              lRows.forEach(r => tbody.append(buildSatRow(r)));
              table.append(thead, tbody);
              wrap.append(table);

              const foot = make('div', 'fb-sat-foot');
              const addRowBtn = btnSpan('fb-btn fb-sat-add-btn', '+ 新增词条', () => {
                const existingDraft = tbody.querySelector?.('.fb-sat-row.is-draft');
                if (existingDraft) { existingDraft.querySelector?.('.fb-sat-inp-word')?.focus?.(); return; }
                const draftTr = make('tr', 'fb-sat-row is-draft');
                const tdP = make('td', 'col-pick');
                const tdW = make('td', 'col-word');
                const dW = make('input'); dW.type = 'text'; dW.className = 'fb-sat-inp fb-sat-inp-word'; dW.placeholder = '输入英文单词'; dW.setAttribute('aria-label', '新增英文单词');
                tdW.append(dW);
                const tdPos = make('td', 'col-pos');
                const dP = make('input'); dP.type = 'text'; dP.className = 'fb-sat-inp fb-sat-inp-pos'; dP.placeholder = '词性，如 vt.'; dP.setAttribute('aria-label', '新增词性');
                tdPos.append(dP);
                const tdM = make('td', 'col-mean');
                const dM = make('input'); dM.type = 'text'; dM.className = 'fb-sat-inp fb-sat-inp-mean'; dM.placeholder = '输入中文意思（回车保存）'; dM.setAttribute('aria-label', '新增中文意思');
                tdM.append(dM);
                const tdO = make('td', 'col-ops');
                const dOps = make('div', 'fb-sat-ops');
                let committingDraft = false;
                const commitDraft = async () => {
                  if (committingDraft) return;
                  const cleanW = capWord(dW.value.trim());
                  if (!cleanW) { dW.focus(); flash('请先输入英文单词', true); return; }
                  committingDraft = true;
                  setSaveState('正在新增…');
                  try {
                    const targetLearner = b.lessonObj?.learner || lRows[0]?.learner || group.primary;
                    const cleanP = dP.value.trim() ? formatSatPos(dP.value.trim()) : null;
                    const cleanM = dM.value.trim();
                    const added = await addVocab(targetLearner, [{
                      word: cleanW,
                      pos: cleanP,
                      meaning: cleanM,
                      subject: b.subj,
                      lesson_id: b.lessonObj?.id || null,
                      lesson_date: b.lessonDate || today(),
                    }]);
                    const newRow = added?.[0] || {
                      id: uuid(), learner: targetLearner, word: cleanW, pos: cleanP, meaning: cleanM,
                      subject: b.subj, lesson_id: b.lessonObj?.id || null, lesson_date: b.lessonDate || today(),
                      box: 0, right_count: 0, wrong_count: 0, archived: false,
                    };
                    if (!newRow.lesson_id && b.lessonObj?.id) newRow.lesson_id = b.lessonObj.id;
                    if (!newRow.lesson_date && b.lessonDate) newRow.lesson_date = b.lessonDate;
                    if (!lRows.some(x => x.id === newRow.id)) lRows.push(newRow);
                    if (!b.rows.some(x => x.id === newRow.id)) b.rows.push(newRow);
                    if (!allWords.some(x => x.id === newRow.id)) allWords.push(newRow);
                    if (!group.words.some(x => x.id === newRow.id)) group.words.push(newRow);
                    await syncSatLessonSnapshot(b.lessonObj?.id || newRow.lesson_id, lRows, b.lessonObj);
                    draftTr.remove();
                    tbody.append(buildSatRow(newRow));
                    footCount.textContent = '共 ' + lRows.length + ' 词 · 失焦自动保存';
                    totalPill.textContent = currentRows().length + ' 词';
                    syncHead();
                    setSaveState('已新增 ✓', true);
                  } catch (err) {
                    setSaveState('新增失败');
                    flash('新增失败：' + (err.message || err), true);
                    committingDraft = false;
                  }
                };
                const onDraftKey = e => {
                  if (e.key === 'Enter') { e.preventDefault?.(); void commitDraft(); }
                  if (e.key === 'Escape') { e.preventDefault?.(); draftTr.remove(); }
                };
                dW.onkeydown = dP.onkeydown = dM.onkeydown = onDraftKey;
                const okDraftBtn = iconBtn('fb-sat-draft-save', SVG_ICON.check, () => void commitDraft(), '保存新词条', '保存新词条');
                const cancelDraftBtn = iconBtn('fb-sat-draft-cancel', SVG_ICON.close, () => draftTr.remove(), '取消新增', '取消新增');
                dOps.append(okDraftBtn, cancelDraftBtn);
                tdO.append(dOps);
                draftTr.append(tdP, tdW, tdPos, tdM, tdO);
                tbody.append(draftTr);
                dW.focus();
              });
              foot.append(addRowBtn, footCount);

              card.append(bar, wrap, foot);
              hostContainer.append(card);
            };

        const populateBody = () => {
          bodyEl.textContent = '';
          const visibleWords = vocabDetailFilter === 'all' ? lRows : lRows.filter(matchStatus);
          if (hasMounts && isSpecialMountView) {
            const mountsHost = make('div', 'fb-vlesson-mounts');
            bodyEl.append(mountsHost);
            renderLessonSentenceMounts(mountsHost, b.lessonObj, lMounts, {showItemPreview: true, sectionTitle: ''});
          }
          if (hasWords) {
            if (!visibleWords.length) {
              const empty = make('div', 'fb-stage-empty fb-vocab-empty');
              empty.append(make('div', '', '当前课次暂无符合条件的生词'));
              if (filtered.length > 0) {
                empty.append(btnSpan('fb-btn', '查看跨课次全部（' + filtered.length + '）', () => { vocabDetailStatusScope = 'all'; paint(); }));
              }
              bodyEl.append(empty);
              return;
            }
            const wordsHost = make('div', 'fb-stage-words');
            if (isSatLesson && vocabDetailFilter === 'all') {
              mountSatTableCard(wordsHost, {expanded: false});
            } else {
              const thead = make('div', 'fb-vtable-head');
              thead.setAttribute('aria-hidden', 'true');
              thead.append(
                make('span', '', ''),
                make('span', 'th-no', '#'),
                make('span', '', '单词'),
                make('span', '', '词性'),
                make('span', '', '中文释义'),
                make('span', 'th-prof', '熟练度'),
                make('span', 'th-acts', '操作')
              );
              wordsHost.append(thead);
              visibleWords.forEach((r, idx) => wordsHost.append(buildVocabRow(r, syncHead, {tableMode: true, index: idx + 1})));
            }
            bodyEl.append(wordsHost);
          }
        };
        populateBody();
      };

      const renderActiveStage = () => {
        stageHead.textContent = '';
        listWrap.textContent = '';
        moreWrap.textContent = '';
        stageBody.classList.toggle('has-dock', selectedIds.size > 0);
        const activeBucket = railBuckets.find(b => b.slotKey === vocabDetailActiveSlot) || railBuckets[0];

        if (isSentenceView && vocabDetailActiveSlot === '__ALL_MOUNTS__') {
          lastVisibleRows = [];
          const totalQ = railMounts.reduce((s, m) => s + mountQuestionCount(m), 0);
          renderStageTopbar({
            title: '全部造句题',
            metaText: totalQ + ' 题 · ' + railBuckets.length + ' 节课',
            lessonObj: latestStudentLessonObj(),
            showWordActs: false,
            showMountBtn: true,
          });
          renderStageStatusControls([]);
          listWrap.className = 'fb-vocab-groups';
          const fm = buildFlatMountsSection();
          if (fm) listWrap.append(fm);
          paintSelectionBar();
          return;
        }

        if (!isSpecialMountView && vocabDetailFilter !== 'all' && vocabDetailStatusScope === 'all') {
          const filterLabelMap = {wrong: '错词聚合', due: '到期复习', unquizzed: '未抽新词', mastered: '已掌握'};
          const title = (filterLabelMap[vocabDetailFilter] || '筛选结果') + (vocabDetailSubject ? (' · ' + vocabDetailSubject) : '');
          renderStageTopbar({
            title,
            metaText: '跨课次 · ' + filtered.length + ' 词',
            words: filtered,
            lessonLabel: filterLabelMap[vocabDetailFilter] || '筛选',
            lessonObj: latestStudentLessonObj(),
            showWordActs: filtered.length > 0,
            showMountBtn: true,
          });
          renderStageStatusControls(activeBucket._ctx.lRows);
          if (!filtered.length) {
            lastVisibleRows = [];
            renderStageEmpty('当前筛选条件下暂无生词');
            paintSelectionBar();
            return;
          }
          const visible = filtered.slice(0, vocabDetailLimit);
          lastVisibleRows = visible;
          listWrap.className = 'fb-vocab-list';
          visible.forEach(r => listWrap.append(buildVocabRow(r, null)));
          if (filtered.length > visible.length) {
            const rem = filtered.length - visible.length;
            moreWrap.append(btnSpan('fb-btn fb-load-more', '加载更多（剩余 ' + rem + ' 词）', () => { vocabDetailLimit += 150; renderActiveStage(); }));
          }
          paintSelectionBar();
          return;
        }

        const {isSatLesson, lRows, lMountQCount, hasWords, hasMounts, bInfo, lessonLabel, linkedMounts} = activeBucket._ctx;
        const visibleWords = vocabDetailFilter === 'all' ? lRows : lRows.filter(matchStatus);
        lastVisibleRows = hasWords ? visibleWords : [];
        const stageMeta = [];
        if (hasWords) stageMeta.push(visibleWords.length + ' 词');
        if (hasMounts) stageMeta.push(lMountQCount + (isClozeView ? ' 完型题' : ' 造句题'));
        const shortPrefix = !activeBucket.pseudo && bInfo.short !== '—' ? bInfo.short : (activeBucket.pseudo ? (hasWords ? '生词' : (isClozeView ? '完型' : '造句')) : '');
        const dateSubj = [activeBucket.lessonDate ? md(activeBucket.lessonDate) : '', activeBucket.subj].filter(Boolean).join(' ');
        const headingTitle = activeBucket.pseudo && !activeBucket.lessonDate && activeBucket.title
          ? activeBucket.title
          : ([shortPrefix, dateSubj].filter(Boolean).join(' · ') || activeBucket.subj);
        const linkedMountCount = (!isSpecialMountView && linkedMounts?.length)
          ? linkedMounts.reduce((s, m) => s + mountQuestionCount(m), 0)
          : 0;
        renderStageTopbar({
          title: headingTitle,
          code: !activeBucket.pseudo ? (bInfo.code || '') : '',
          metaText: stageMeta.join(' · '),
          words: visibleWords,
          lessonLabel,
          lessonObj: activeBucket.lessonObj,
          isSatLesson,
          showWordActs: hasWords && visibleWords.length > 0,
          showMountBtn: !isClozeView,
          linkedMountCount,
          onOpenLinkedMounts: linkedMountCount > 0 ? () => {
            vocabDetailContentType = 'sentence_build';
            vocabDetailSubject = '';
            vocabDetailFilter = 'all';
            vocabDetailActiveSlot = activeBucket.slotKey;
            vocabDetailLimit = 150;
            paint();
          } : null,
        });
        renderStageStatusControls(lRows);
        listWrap.className = 'fb-vocab-groups';
        renderBucketWordsAndMounts(activeBucket, listWrap);
        paintSelectionBar();
      };

      renderActiveStage();
    };
    search.oninput = search.onsearch = () => { vocabDetailLimit = 150; paint(); };
    paintAddBar();
    paint();
    if (restoreFocus) {
      search.focus();
      try { search.setSelectionRange?.(search.value.length, search.value.length); } catch {}
    }
  }

  // ---------- 单词抽背: three editable lists per student inside the existing quiz view ----------
  const vqTab = new Map();   // student -> selected phase (presentation only)
  const wrongPanelOpen = new Map();   // day|student -> boolean open/collapsed state for 错词 editor panel
  const curDay = () => { try { return cur; } catch { return today(); } };
  const pageMode = () => document.body?.getAttribute?.('data-mode') || '';
  const pageData = () => {
    try { if (typeof DATA !== 'undefined' && DATA) return DATA; } catch {}
    return (typeof window !== 'undefined' ? window.DATA : null) || globalThis.DATA || {};
  };
  const pageDoneState = day => {
    try { if (day === curDay() && typeof st === 'object' && st) return st; } catch {}
    try { return JSON.parse(localStorage.getItem('wayon-done-' + day) || '{}') || {}; } catch { return {}; }
  };
  const rememberChecks = day => {
    try { if (typeof checkCloud !== 'undefined' && checkCloud?.remember) { checkCloud.remember(day); return; } } catch {}
    try { globalThis.checkCloud?.remember?.(day); } catch {}
  };
  const notifyChecks = day => {
    try { if (typeof checkCloud !== 'undefined' && checkCloud?.observe) { checkCloud.observe(day); return; } } catch {}
    try { if (typeof push === 'function' && day === curDay()) { push(); return; } } catch {}
    try { globalThis.checkCloud?.observe?.(day); } catch {}
  };
  const quizExtraKey = day => 'wayon-quiz-extra-' + day;
  const readQuizExtra = day => {
    try {
      const raw = JSON.parse(localStorage.getItem(quizExtraKey(day)) || '{}');
      return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    } catch { return {}; }
  };
  const writeQuizExtra = (day, map) => {
    try { localStorage.setItem(quizExtraKey(day), JSON.stringify(map || {})); } catch {}
  };
  function saveQuizExtra(day, student, value) {
    const name = displayStudent(student);
    if (!name) return;
    rememberChecks(day);
    const map = readQuizExtra(day);
    map[name] = value;
    writeQuizExtra(day, map);
    notifyChecks(day);
  }
  function captureQuizExtra(day) {
    const out = {};
    for (const [name, val] of Object.entries(readQuizExtra(day))) {
      if (name && (val === true || val === false)) out[JSON.stringify(['quiz-extra', name])] = val;
    }
    return out;
  }
  function applyQuizExtra(day, fields) {
    const map = {};
    for (const [raw, val] of Object.entries(fields || {})) {
      let k; try { k = JSON.parse(raw); } catch { continue; }
      if (Array.isArray(k) && k.length === 2 && k[0] === 'quiz-extra' && typeof k[1] === 'string' && (val === true || val === false)) {
        map[k[1]] = val;
      }
    }
    writeQuizExtra(day, map);
    if (day === curDay()) syncExtraQuizCards();
  }
  const dayActiveQuiz = new Map();       // day -> Set<student>
  const dayActiveLoaded = new Map();     // day -> owner|mode key
  async function loadDayActiveQuizStudents(day) {
    const earlyTag = (mode === 'cloud' || mode === 'preview') ? (activeOwner || 'preview') + '|' + mode : '';
    if (earlyTag && dayActiveLoaded.get(day) === earlyTag) return;
    await ready();
    if (mode !== 'cloud' && mode !== 'preview') return;
    const tag = (activeOwner || 'preview') + '|' + mode;
    if (dayActiveLoaded.get(day) === tag) return;
    dayActiveLoaded.set(day, tag);
    const active = new Set();
    try {
      if (mode === 'preview') {
        const prefix = 'wayon-vocab-lists-' + day + '|';
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (!k?.startsWith(prefix)) continue;
          const stName = displayStudent(k.slice(prefix.length));
          const obj = JSON.parse(localStorage.getItem(k) || '{}') || {};
          if (stName && ['课前', '课后', '补充', '错词'].some(p => Array.isArray(obj[p]) && obj[p].length)) active.add(stName);
        }
      } else {
        const [listsRes, sessRes] = await vocabDeadline(Promise.all([
          client().from('wayon_vocab_lists').select('student,items').eq('day', day),
          client().from('wayon_vocab_sessions').select('student,state').eq('day', day).in('state', ['draft', 'completed'])
        ]));
        if (listsRes?.error || sessRes?.error) throw (listsRes?.error || sessRes?.error);
        for (const r of (listsRes?.data || [])) {
          if (r?.student && Array.isArray(r.items) && r.items.length) active.add(displayStudent(r.student));
        }
        for (const r of (sessRes?.data || [])) {
          if (r?.student) active.add(displayStudent(r.student));
        }
      }
      const prev = dayActiveQuiz.get(day);
      const changed = !prev || prev.size !== active.size || [...active].some(x => !prev.has(x));
      dayActiveQuiz.set(day, active);
      if (changed && day === curDay()) syncExtraQuizCards();
    } catch { dayActiveLoaded.delete(day); }
  }
  function scheduledQuizSet(day) {
    const set = new Set();
    try {
      if (day === curDay() && typeof quizRows === 'function') {
        for (const r of quizRows(pageData()?.[day] || [])) {
          const name = displayStudent(r[0]);
          if (name) set.add(name);
        }
      } else {
        for (const s of (pageData()?._sess?.[day] || [])) {
          if (!Array.isArray(s) || s.length < 5 || s[4] !== '线下') continue;
          String(s[0] || '').split(LEARNER_SPLIT_RE).map(x => displayStudent(x)).filter(Boolean).forEach(n => set.add(n));
        }
      }
    } catch {}
    return set;
  }
  function studyCardsFor(day) {
    try { if (typeof study !== 'undefined' && typeof study?.cards === 'function') return study.cards(day) || []; } catch {}
    try {
      const fields = JSON.parse(localStorage.getItem('wayon-study-v1:' + day) || '{}') || {};
      const cards = [];
      for (const [raw, meta] of Object.entries(fields)) {
        let k; try { k = JSON.parse(raw); } catch { continue; }
        if (!Array.isArray(k) || k[0] !== 'study-card' || k.length !== 2 || !meta || meta.archivedAt || typeof meta.studentName !== 'string') continue;
        const tasks = [];
        for (const [tr, task] of Object.entries(fields)) {
          let tk; try { tk = JSON.parse(tr); } catch { continue; }
          if (Array.isArray(tk) && tk[0] === 'study-task' && tk.length === 3 && tk[1] === k[1] && typeof task?.text === 'string') tasks.push(task);
        }
        cards.push({ id: k[1], studentName: meta.studentName, tasks });
      }
      return cards;
    } catch { return []; }
  }
  function taskHasVisibleQuiz(data, day, rowName, tasks) {
    const targetNames = parts(displayStudent(rowName));
    const sessions = (data?._sess?.[day] || []).filter(s =>
      String(s[0] || '').split(LEARNER_SPLIT_RE).some(n => {
        const dn = displayStudent(n);
        return dn && targetNames.some(t => aliasMatch(dn, t));
      })
    );
    return (tasks || []).some(t => {
      const label = typeof t === 'string' ? t : t?.[0] || '';
      if (!/抽背|默写/.test(label)) return false;
      if (label === '课堂生词抽背' && sessions.length && !sessions.some(s => s[4] !== '线上')) return false;
      return true;
    });
  }
  function sameSinglePerson(a, b) {
    const da = displayStudent(a), db = displayStudent(b);
    if (!da || !db) return false;
    if (normSearch(da) === normSearch(db)) return true;
    if (parts(da).length !== 1 || parts(db).length !== 1) return false;
    const ea = expandPersonAliases(da), eb = expandPersonAliases(db);
    return ea.some(x => eb.some(y => aliasMatch(x, y)));
  }
  function canonicalQuizStudent(raw, scheduledSet, extraMap) {
    const name = displayStudent(raw);
    if (!name) return '';
    const q = normSearch(name);
    const schedList = [...(scheduledSet || [])];
    const schedExact = schedList.find(s => normSearch(s) === q);
    if (schedExact) return schedExact;
    const schedAlias = schedList.find(s => sameSinglePerson(s, name));
    if (schedAlias) return schedAlias;
    const extraKeys = Object.keys(extraMap || {});
    const extraExact = extraKeys.find(k => normSearch(displayStudent(k)) === q);
    if (extraExact) return displayStudent(extraExact);
    const learnerSingles = allLearners().filter(l => parts(l).length === 1).map(displayStudent).filter(Boolean);
    const learnerExact = learnerSingles.find(l => normSearch(l) === q);
    if (learnerExact) return learnerExact;
    return name;
  }
  function extraQuizStudents(day) {
    const scheduled = scheduledQuizSet(day);
    const schedList = [...scheduled];
    const extraMap = readQuizExtra(day);
    const extraEntries = Object.entries(extraMap);
    const data = pageData();
    const doneState = pageDoneState(day);
    const picked = [];
    const isScheduled = name => schedList.some(s => normSearch(s) === normSearch(name) || sameSinglePerson(s, name));
    const isSuppressed = name => extraEntries.some(([k, v]) => v === false && (normSearch(displayStudent(k)) === normSearch(name) || sameSinglePerson(k, name)));
    const add = (rawName, reason, force = false) => {
      const name = canonicalQuizStudent(rawName, scheduled, extraMap);
      if (!name || isScheduled(name)) return;
      if (!force && isSuppressed(name)) return;
      if (!picked.some(e => normSearch(e.student) === normSearch(name) || sameSinglePerson(e.student, name))) {
        picked.push({ student: name, reason });
      }
    };
    for (const [name, val] of extraEntries) {
      if (val === true) add(name, '手动添加抽背', true);
    }
    for (const row of (Array.isArray(data?.[day]) ? data[day] : [])) {
      const rName = row?.[0];
      if (!rName) continue;
      const rState = doneState?.[rName];
      const rawBase = data?._task_base?.[day]?.[rName];
      const hasTaskBase = Array.isArray(rawBase) && rawBase.every(t => typeof t === 'string');
      const baseTasks = hasTaskBase ? rawBase : (Array.isArray(row?.[3]) ? row[3] : []);
      const hasTd = globalThis.wayonTaskDiffTools?.normalizeTaskDiff ? Boolean(globalThis.wayonTaskDiffTools.normalizeTaskDiff(rState?.td)) : Boolean(rState?.td);
      const tasks = (hasTd || Array.isArray(rState?.tk)) && typeof globalThis.wayonResolveTasks === 'function'
        ? globalThis.wayonResolveTasks(baseTasks.map(t => typeof t === 'string' ? t : t[0]), rState)
        : (Array.isArray(rState?.tk) ? rState.tk : baseTasks);
      if (taskHasVisibleQuiz(data, day, rName, tasks)) {
        String(rName).split(LEARNER_SPLIT_RE).forEach(part => add(part, '今日任务含抽背'));
      }
    }
    for (const card of studyCardsFor(day)) {
      if ((card.tasks || []).some(t => /抽背|默写/.test(t?.text || ''))) {
        String(card.studentName || '').split(LEARNER_SPLIT_RE).forEach(part => add(part, '今日自习含抽背'));
      }
    }
    for (const stName of (dayActiveQuiz.get(day) || [])) {
      add(stName, '今日已有词单');
    }
    for (const stName of (globalThis.wayonMorningReading?.activeStudentsForDay?.(day) || [])) {
      add(stName, '今日有晨读');
    }
    return picked;
  }
  function attachFoldAndLists(g, head, student, note, meta, readFoldsFn, onRemove) {
    const day = curDay();
    const foldKey = day + '|' + student, folded = readFoldsFn();
    const fold = make('button', 'vq-fold'); fold.type = 'button'; fold.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    const setFold = on => { g.classList.toggle('vq-collapsed', on); fold.setAttribute('aria-expanded', String(!on)); const tip = on ? '展开抽背卡片' : '收起抽背卡片'; fold.title = tip; fold.dataset.tip = tip; fold.setAttribute('aria-label', (on ? '展开 ' : '收起 ') + student); };
    fold.onclick = e => {
      e.stopPropagation();
      const on = !g.classList.contains('vq-collapsed');
      setFold(on);
      rememberChecks(day);
      const f = readFoldsFn();
      if (on) f[foldKey] = 1; else delete f[foldKey];
      try { localStorage.setItem('wayon-vq-folds', JSON.stringify(f)); } catch {}
      notifyChecks(day);
    };
    head.append(note, meta, fold); setFold(!!folded[foldKey]);
    head.addEventListener('click', e => { if (g.classList.contains('vq-collapsed') && !e.target.closest('button:not(.vq-fold)')) fold.click(); });
    const vq = make('div', 'vq'); vq.dataset.student = student;
    if (onRemove) vq.dataset.extra = '1';
    head.after(vq);
    void fillLists(vq, student);
    return g;
  }
  // One compact card per student: name · course · time and the existing 课前/课后 checks as text pills,
  // then the three lists as tabs with their actions, then the chosen words.
  const readFolds = () => { try { return JSON.parse(localStorage.getItem('wayon-vq-folds') || '{}') || {}; } catch { return {}; } };
  function createExtraQuizCard(entry) {
    const { student, reason } = entry;
    const g = make('div', 'qgroup vq-card vq-extra');
    g.dataset.extraStudent = student;
    const head = make('div', 'qhead');
    head.append(make('span', 'vq-student-name', student));
    const note = make('span', 'vq-fold-note', '· 未抽背');
    const meta = make('div', 'vq-meta');
    const line = make('span', 'vq-session');
    const srcSpan = make('span', 'vq-extra-source', reason);
    const stPill = make('span', 'vq-check vq-extra-status', '待抽');
    const rmBtn = iconBtn('danger vq-remove-extra', SVG_ICON.close, e => {
      e?.stopPropagation?.();
      saveQuizExtra(curDay(), student, false);
      syncExtraQuizCards();
      flash('已移出 ' + student);
    }, '移出今日抽背', '移出列表');
    line.append(srcSpan, stPill, rmBtn);
    meta.append(line);
    g.append(head);
    return attachFoldAndLists(g, head, student, note, meta, readFolds, true);
  }
  function syncExtraQuizCards() {
    let box = document.querySelector('#list .quiz');
    if (!box && pageMode() === 'quiz') {
      box = ensureQuizBox();
      const quizHead = box?.querySelector(':scope > .head');
      if (quizHead && !quizHead.querySelector('.vq-add-student')) {
        const addBtn = iconBtn('vq-add-student', SVG_ICON.plus, () => void openAddQuizStudent(), '添加抽背学生', '添加学生');
        addBtn.id = 'vq-add-student';
        quizHead.append(addBtn);
      }
    }
    if (!box) return;
    const day = box.dataset?.day || curDay();
    const desired = extraQuizStudents(day);
    const byName = new Map(desired.map(e => [e.student, e]));
    box.querySelectorAll('.vq-extra').forEach(el => {
      const name = el.dataset?.extraStudent || el.querySelector(':scope > .vq')?.dataset?.student;
      if (!name || !byName.has(name)) {
        el.remove();
        return;
      }
      const src = el.querySelector('.vq-extra-source');
      const nextReason = byName.get(name).reason;
      if (src && src.textContent !== nextReason) src.textContent = nextReason;
    });
    const existing = new Set([...box.querySelectorAll('.vq-extra')].map(el => el.dataset?.extraStudent || el.querySelector(':scope > .vq')?.dataset?.student).filter(Boolean));
    for (const entry of desired) {
      if (existing.has(entry.student)) continue;
      box.append(createExtraQuizCard(entry));
    }
  }
  async function openAddQuizStudent() {
    const day = curDay();
    const o = overlay('添加抽背学生');
    const search = prepSearchInput(make('input'), '搜索学生', '搜索学生'); search.className = 'fb-search'; search.style.width = '100%';
    const listWrap = make('div', 'vx-add-list');
    o.body.append(search, listWrap);
    o.foot.append(btn('fb-btn', '关闭', () => o.close()));
    try { await ready(); if (mode === 'cloud' || mode === 'preview') await lessonIndex(); } catch {}
    const scheduled = scheduledQuizSet(day);
    const schedList = [...scheduled];
    const extraShown = extraQuizStudents(day).map(e => e.student);
    const shownList = [...schedList, ...extraShown];
    const isShown = name => shownList.some(s => normSearch(s) === normSearch(name) || sameSinglePerson(s, name));
    const isSched = name => schedList.some(s => normSearch(s) === normSearch(name) || sameSinglePerson(s, name));
    const data = pageData();
    const stats = new Map();   // normSearch(name) -> entry
    const noteStudent = (raw, cnt = 0, date = '', src = '') => {
      const name = displayStudent(raw);
      if (!name) return;
      const k = normSearch(name);
      let curStats = stats.get(k);
      if (!curStats) {
        curStats = { name, count: 0, latest: '', sources: new Set() };
        stats.set(k, curStats);
      } else if (curStats.name === curStats.name.toLowerCase() && name !== name.toLowerCase()) {
        curStats.name = name;
      }
      curStats.count += cnt;
      if (date && date > curStats.latest) curStats.latest = date;
      if (src) curStats.sources.add(src);
    };
    const byBankCount = new Map(), byBankLatest = new Map();
    for (const l of (index || [])) {
      if (!l?.learner) continue;
      byBankCount.set(l.learner, (byBankCount.get(l.learner) || 0) + 1);
      const d = String(l.lesson_date || '');
      if (d > (byBankLatest.get(l.learner) || '')) byBankLatest.set(l.learner, d);
    }
    for (const l of allLearners()) {
      const c = byBankCount.get(l) || 0, d = byBankLatest.get(l) || '';
      const members = parts(l);
      if (members.length <= 1) noteStudent(l, c, d, '反馈词库');
      else members.forEach(m => noteStudent(m, c, d, '班课 · ' + l.replace(/\//g, '、')));
    }
    for (const row of (Array.isArray(data?.[day]) ? data[day] : [])) {
      const members = parts(row?.[0]);
      if (members.length === 1) noteStudent(row[0], 0, '', '今日任务');
    }
    for (const card of studyCardsFor(day)) {
      String(card.studentName || '').split(LEARNER_SPLIT_RE).forEach(p => noteStudent(p, 0, '', '今日自习'));
    }
    const aliasMap = buildDataAliasMap();
    const allEntries = [...stats.values()].map(entry => ({
      ...entry,
      searchEntry: buildLearnerSearchEntry(entry.name, [], aliasMap)
    })).sort((a, b) => {
      const sa = isShown(a.name) ? 1 : 0, sb = isShown(b.name) ? 1 : 0;
      if (sa !== sb) return sa - sb;
      if (b.latest !== a.latest) return b.latest.localeCompare(a.latest);
      if (b.count !== a.count) return b.count - a.count;
      return a.name.localeCompare(b.name, 'zh');
    });
    const pickStudent = studentName => {
      const extraMap = readQuizExtra(day);
      const cleanName = canonicalQuizStudent(studentName, scheduled, extraMap);
      if (!cleanName) return;
      const inSched = isSched(cleanName);
      if (!inSched) saveQuizExtra(day, cleanName, true);
      o.close();
      decorateQuiz();
      syncExtraQuizCards();
      const targetCard = [...document.querySelectorAll('#list .quiz .vq-card')].find(c => {
        const s = c.dataset?.extraStudent || c.querySelector(':scope > .vq')?.dataset?.student;
        return s && (normSearch(s) === normSearch(cleanName) || sameSinglePerson(s, cleanName));
      });
      targetCard?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
      flash(inSched ? cleanName + ' 已在列表' : '已添加 ' + cleanName);
    };
    const paint = () => {
      listWrap.textContent = '';
      const rawQ = search.value.trim();
      const matches = allEntries
        .filter(e => matchStudentSearch(e.searchEntry, rawQ))
        .sort((a, b) => (rawQ ? rankStudentSearch(a.searchEntry, rawQ) - rankStudentSearch(b.searchEntry, rawQ) : 0));
      if (!matches.length && !rawQ) {
        listWrap.append(make('div', 'vq-empty', '输入姓名添加'));
        return;
      }
      matches.slice(0, 60).forEach(entry => {
        const already = isShown(entry.name);
        const item = make('button', 'vx-add-item'); item.type = 'button';
        const left = make('div');
        left.append(make('b', '', entry.name));
        const subParts = [];
        if (entry.count) subParts.push(entry.count + ' 节');
        if (entry.latest) subParts.push(md(entry.latest));
        if (!subParts.length && entry.sources.size) subParts.push([...entry.sources][0]);
        if (subParts.length) left.append(make('div', 'fb-meta', subParts.join(' · ')));
        const right = make('span', already ? 'fb-pill' : 'fb-pill ok', already ? '已在列表' : '添加');
        item.append(left, right);
        item.onclick = () => pickStudent(entry.name);
        listWrap.append(item);
      });
      if (rawQ && !allEntries.some(e => normSearch(e.name) === normSearch(displayStudent(rawQ)))) {
        listWrap.append(btn('fb-btn pri vx-add-create', '＋ 添加「' + displayStudent(rawQ) + '」', () => pickStudent(rawQ)));
      }
    };
    search.oninput = search.onsearch = paint;
    search.onkeydown = e => {
      if (e.key === 'Enter' && !isImeComposing(e) && search.value.trim()) {
        e.preventDefault();
        const firstBtn = listWrap.querySelector('button.vx-add-item, button.vx-add-create');
        if (firstBtn) firstBtn.click(); else pickStudent(search.value.trim());
      }
    };
    paint();
    search.focus();
  }
  function ensureQuizBox() {
    let box = document.querySelector('#list .quiz');
    if (!box) {
      if (pageMode() !== 'quiz') return null;
      const host = document.getElementById('list');
      if (!host || host.querySelector('.sub')) return null;
      box = make('div', 'quiz');
      box.dataset.day = curDay();
      const head = make('div', 'head');
      head.append(make('h2', '', '单词抽背'), make('div', 'meta', '暂无排课'));
      box.append(head);
      host.append(box);
    }
    return box;
  }
  function refreshVocabLists() {
    (document.querySelectorAll?.('.vq') || []).forEach(v => {
      if (!v?.dataset?.student || isTypingInVq(v)) return;
      const paste = v.querySelector?.('.vq-paste textarea');
      if (paste && paste.value && paste.value.trim()) return;
      void fillLists(v, v.dataset.student);
    });
  }
  function decorateQuiz() {
    const box = ensureQuizBox(); if (!box) return;
    if (!box.dataset.day) box.dataset.day = curDay();
    const quizHead = box.querySelector(':scope > .head');
    if (quizHead && !quizHead.querySelector('.vq-add-student')) {
      const addBtn = iconBtn('vq-add-student', SVG_ICON.plus, () => void openAddQuizStudent(), '添加抽背学生', '添加学生');
      addBtn.id = 'vq-add-student';
      quizHead.append(addBtn);
    }
    box.querySelectorAll('.qgroup:not(.vq-extra)').forEach(g => {
      if (g.querySelector(':scope > .vq')) return;
      const head = g.querySelector('.qhead'), rows = [...g.querySelectorAll(':scope > .qrow')];
      if (!head || !rows.length) return;   // a finished, folded student stays folded
      head.onclick = null;
      head.removeAttribute('role');
      head.removeAttribute('tabindex');
      g.classList.remove('qfold');
      const student = displayStudent(head.childNodes[0]?.textContent || head.textContent);
      if (!student) return;
      g.classList.add('vq-card');
      const title = make('span', 'vq-student-name');
      while (head.firstChild) title.append(head.firstChild);
      title.childNodes.forEach(node => { if (node.nodeType === 3) node.textContent = displayStudent(node.textContent); });
      head.append(title);
      const meta = make('div', 'vq-meta');

      const updateCardNote = () => {
        const allChecks = [...meta.querySelectorAll('.vq-check')];
        const doneN = allChecks.filter(b => b.classList.contains('on')).length;
        note.textContent = '· ' + (doneN === 0 ? '未抽背' : doneN === allChecks.length ? '已抽背' : allChecks.map(b => b.textContent).join(' · '));
      };
      const updateQuizProgress = () => {
        try {
          if (typeof quizRows === "function" && typeof qget === "function" && typeof qk === "function") {
            const qr = quizRows(pageData()?.[curDay()] || []);
            const n = qr.filter(r => qget(qk(r)).pre && qget(qk(r)).post).length;
            const countEl = document.getElementById("count");
            if (countEl) countEl.textContent = n + " / " + qr.length + " 课前课后都抽了";
            const fillEl = document.getElementById("fill");
            if (fillEl) fillEl.style.width = (qr.length ? (n / qr.length * 100) : 0) + "%";
            const metaEl = document.querySelector(".quiz .head .meta");
            if (metaEl) {
              if (qr.length) {
                const pre = qr.filter(r => qget(qk(r)).pre).length, post = qr.filter(r => qget(qk(r)).post).length;
                metaEl.textContent = "课前 " + pre + " / " + qr.length + " · 课后 " + post + " / " + qr.length;
              } else {
                metaEl.textContent = "暂无排课";
              }
            }
          }
        } catch {}
      };

      rows.forEach(r => {
        const line = make("span", "vq-session");
        line.append(make("span", "", [r.querySelector(".qcourse")?.textContent, r.querySelector(".qrange")?.textContent].filter(Boolean).join(" · ")));
        r.querySelectorAll("button.qchk").forEach(b => {
          const done = b.getAttribute("aria-pressed") === "true", isPre = /pre/.test(b.id), k = isPre ? "pre" : "post";
          const label = isPre ? "课前" : "课后", shortLabel = isPre ? "前" : "后";
          const chkText = on => shortLabel + (on ? " ✓" : " ○");
          const chkAria = on => label + "抽背状态：" + (on ? "已抽" : "未抽");
          const chkBtn = btn("vq-check" + (done ? " on" : ""), chkText(done), e => {
            if (e) { e.preventDefault(); e.stopPropagation(); }
            let q = null;
            if (typeof quizRows === "function" && typeof qget === "function" && typeof qk === "function") {
              const rTime = (r.querySelector(".qrange")?.textContent || "").trim();
              const matched = quizRows([]).filter(row => displayStudent(row[0]) === student);
              const targetRow = matched.find(row => (row[1] || "").trim() === rTime) || matched[0];
              if (targetRow) q = qget(qk(targetRow));
            }
            if (q) {
              q[k] = !q[k];
              if (typeof qsave === "function") qsave();
              const isDone = Boolean(q[k]);
              b.setAttribute("aria-pressed", String(isDone));
              b.className = "mark qchk" + (isDone ? " on" : "");
              b.textContent = (isDone ? "✅ " : "☐ ") + label;
              chkBtn.className = "vq-check" + (isDone ? " on" : "");
              chkBtn.textContent = chkText(isDone);
              chkBtn.setAttribute("aria-label", chkAria(isDone));
              chkBtn.dataset.tip = chkBtn.title = label + "抽背状态";
              updateCardNote();
              updateQuizProgress();
            } else {
              globalThis._wayonSuppressRender = true;
              try { b.click(); } finally { globalThis._wayonSuppressRender = false; }
              const isDone = b.getAttribute("aria-pressed") === "true";
              chkBtn.className = "vq-check" + (isDone ? " on" : "");
              chkBtn.textContent = chkText(isDone);
              chkBtn.setAttribute("aria-label", chkAria(isDone));
              chkBtn.dataset.tip = chkBtn.title = label + "抽背状态";
              updateCardNote();
              updateQuizProgress();
            }
          }, chkAria(done));
          chkBtn.dataset.phase = k;
          chkBtn.dataset.tip = chkBtn.title = label + "抽背状态";
          line.append(chkBtn);
        });
        meta.append(line);
      });
      const checks = [...meta.querySelectorAll('.vq-check')], doneN = checks.filter(b => b.classList.contains('on')).length;
      const note = make('span', 'vq-fold-note', '· ' + (doneN === 0 ? '未抽背' : doneN === checks.length ? '已抽背' : checks.map(b => b.textContent).join(' · ')));
      attachFoldAndLists(g, head, student, note, meta, readFolds, false);
    });
    syncExtraQuizCards();
    void loadDayActiveQuizStudents(curDay());
  }
  const planQuizMember = new Map();
  function planQuizDayLabel(day) {
    const d = String(day || curDay() || '');
    if (!d) return '';
    try {
      if (typeof globalThis.rel === 'function' && typeof globalThis.mdOf === 'function') {
        return String(globalThis.rel(d) || '') + String(globalThis.mdOf(d) || md(d));
      }
    } catch {}
    return md(d);
  }
  function planQuizRowsFor(day, student) {
    const target = displayStudent(student);
    if (!target) return [];
    try {
      if (day === curDay() && typeof quizRows === 'function') {
        return (quizRows(pageData()?.[day] || []) || []).filter(r => displayStudent(r[0]) === target);
      }
      const src = ((pageData()?._sess || {})[day] || []).filter(s => Array.isArray(s) && s.length >= 5 && s[4] === '线下');
      const out = [];
      src.slice().sort((a, b) => String(a[1] || '').localeCompare(String(b[1] || ''))).forEach(s => {
        String(s[0] || '').split(LEARNER_SPLIT_RE).map(x => x.trim()).filter(Boolean).forEach(n => {
          if (displayStudent(n) === target) out.push([n, s[1], s[2] || '', s[3] || '', s[0]]);
        });
      });
      return out;
    } catch { return []; }
  }
  function syncPlanQuizChecks(host = document.querySelector?.('.ux-plan-quiz')) {
    if (!host || typeof qget !== 'function' || typeof qk !== 'function') return;
    const day = host.dataset?.uxDay || curDay();
    if (day !== curDay()) return;
    const student = host.dataset?.uxActiveStudent || '';
    if (!student) return;
    const matched = planQuizRowsFor(day, student);
    host.querySelectorAll?.('.ux-plan-quiz-session').forEach((sess, si) => {
      const targetRow = matched[si] || matched[0];
      if (!targetRow) return;
      const q = qget(qk(targetRow));
      sess.querySelectorAll?.('.vq-check').forEach(chkBtn => {
        const isPre = chkBtn.dataset?.phase === 'pre' || /^前|课前/.test(chkBtn.textContent || '');
        const k = isPre ? 'pre' : 'post';
        const label = isPre ? '课前' : '课后';
        const shortLabel = isPre ? '前' : '后';
        const isDone = Boolean(q[k]);
        const nextCls = 'vq-check' + (isDone ? ' on' : '');
        const nextTxt = shortLabel + (isDone ? ' ✓' : ' ○');
        const nextAria = label + '抽背状态：' + (isDone ? '已抽' : '未抽');
        if (chkBtn.className !== nextCls) chkBtn.className = nextCls;
        if (chkBtn.textContent !== nextTxt) chkBtn.textContent = nextTxt;
        if (chkBtn.getAttribute?.('aria-label') !== nextAria) chkBtn.setAttribute?.('aria-label', nextAria);
      });
    });
  }
  function syncPlanQuiz(host, rawStudents, targetDay, cardKey = '', {force = false} = {}) {
    if (!host) return;
    const day = String(targetDay || host.dataset?.uxDay || curDay() || '');
    const seen = new Set();
    const students = [];
    for (const raw of (Array.isArray(rawStudents) ? rawStudents : [])) {
      const name = displayStudent(raw);
      if (!name || seen.has(name)) continue;
      seen.add(name);
      students.push(name);
    }
    if (!students.length) {
      host.textContent = '';
      if (host.dataset) {
        delete host.dataset.uxActiveStudent;
        delete host.dataset.planQuizRendered;
      }
      return;
    }
    const memberKey = day + '|' + (cardKey || students.join('\u0000'));
    const savedMember = planQuizMember.get(memberKey);
    const activeStudent = savedMember && students.includes(savedMember) ? savedMember : students[0];
    const renderSig = day + '|' + cardKey + '|' + activeStudent + '|' + students.join('\u0000');
    const existingVq = host.querySelector?.(':scope > .vq');
    if (!force && host.dataset?.planQuizRendered === renderSig && existingVq) {
      syncPlanQuizChecks(host);
      return;
    }
    if (host.dataset) {
      host.dataset.uxDay = day;
      host.dataset.uxCardKey = cardKey;
      host.dataset.uxStudents = JSON.stringify(students);
      host.dataset.uxActiveStudent = activeStudent;
      host.dataset.planQuizRendered = renderSig;
    }
    const head = make('div', 'ux-plan-quiz-head');
    const titleWrap = make('div', 'ux-plan-quiz-title');
    titleWrap.append(make('b', '', '抽背'));
    if (students.length > 1) {
      const members = make('div', 'ux-plan-quiz-members');
      members.setAttribute('role', 'group');
      members.setAttribute('aria-label', '选择抽背学生');
      students.forEach(name => {
        const mb = btn(name === activeStudent ? 'on' : '', name, () => {
          if (name === activeStudent) return;
          planQuizMember.set(memberKey, name);
          syncPlanQuiz(host, students, day, cardKey, {force: true});
        }, '切换至 ' + name + ' 抽背');
        mb.setAttribute('aria-pressed', String(name === activeStudent));
        members.append(mb);
      });
      titleWrap.append(members);
    }
    const headActs = make('div', 'ux-plan-quiz-head-acts');
    head.append(titleWrap, headActs);
    const vq = make('div', 'vq');
    vq.dataset.student = activeStudent;
    vq.dataset.planEmbed = '1';
    vq.dataset.day = day;
    host.textContent = '';
    host.append(head, vq);
    void fillLists(vq, activeStudent);
  }
  const isEmbedQuizMode = () => pageMode() === 'plan' || pageMode() === 'done';
  function syncPlanQuizHost({force = false} = {}) {
    if (!isEmbedQuizMode()) return;
    const activeHosts = [...(document.querySelectorAll?.('.ux-plan-quiz[data-ux-active="1"], .ux-plan-quiz-body[data-ux-active="1"]') || [])];
    const hosts = activeHosts.length ? activeHosts : (() => {
      const single = document.querySelector?.('.ux-plan-quiz');
      return single && !single.classList?.contains('is-mobile') ? [single] : [];
    })();
    for (const host of hosts) {
      let students = [];
      try { students = JSON.parse(host.dataset?.uxStudents || '[]'); } catch { students = []; }
      if (!Array.isArray(students) || !students.length) continue;
      syncPlanQuiz(host, students, host.dataset?.uxDay || curDay(), host.dataset?.uxCardKey || '', {force});
    }
  }
  const noticeDay = () => { try { return typeof curN === 'string' && curN ? curN : curDay(); } catch { return curDay(); } };
  const preQuizCountCache = new Map();
  const preQuizSigCache = new Map();
  const preQuizCountLoaded = new Map();
  const preQuizHoldRerendered = new Set();
  const preQuizListSig = items => {
    const arr = Array.isArray(items) ? items : [];
    if (!arr.length) return '';
    return arr.length + ':' + arr.map(x => String(x?.word || x?.id || '').trim().toLowerCase()).join('|');
  };
  const noticePreQuizCopyKey = day => 'wayon-notice-prequiz-copy-' + day;
  const readNoticePreQuizCopy = day => {
    try {
      const raw = JSON.parse(localStorage.getItem(noticePreQuizCopyKey(day)) || '{}');
      return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    } catch { return {}; }
  };
  const writeNoticePreQuizCopy = (day, map) => {
    try { localStorage.setItem(noticePreQuizCopyKey(day), JSON.stringify(map || {})); } catch {}
  };
  function preQuizCountFor(day, student) {
    const st = displayStudent(student);
    if (!st) return 0;
    const cached = listCache.get(day + '|' + st);
    if (cached && Array.isArray(cached['课前'])) return cached['课前'].length;
    const map = preQuizCountCache.get(day);
    if (!map) return 0;
    if (map.has(keyOf(st))) return map.get(keyOf(st)) || 0;
    for (const [k, cnt] of map) {
      if (sameSinglePerson(k, st)) return cnt || 0;
    }
    return 0;
  }
  function preQuizSigFor(day, student) {
    const st = displayStudent(student);
    if (!st) return '';
    const cached = listCache.get(day + '|' + st);
    if (cached && Array.isArray(cached['课前'])) return preQuizListSig(cached['课前']);
    const map = preQuizSigCache.get(day);
    if (!map) return '';
    if (map.has(keyOf(st))) return map.get(keyOf(st)) || '';
    for (const [k, sig] of map) {
      if (sameSinglePerson(k, st)) return sig || '';
    }
    return '';
  }
  function isPreQuizListCopied(day, student) {
    const st = displayStudent(student);
    if (!st) return false;
    const sig = preQuizSigFor(day, st);
    if (!sig) return false;
    const rec = readNoticePreQuizCopy(day)[keyOf(st)];
    return Boolean(rec && rec.sig === sig);
  }
  function offlineStudentsFromNoticeRow(row) {
    if (!Array.isArray(row)) return [];
    const text = String(row[2] || '');
    const modeMatch = text.match(/形式[：:]\s*([^\n]+)/);
    if (modeMatch && /线上/.test(modeMatch[1])) return [];
    if (!modeMatch || !/线下/.test(modeMatch[1])) return [];
    const stuMatch = text.match(/^\s*学生[：:]\s*(.+)$/m);
    const rawName = stuMatch ? stuMatch[1].trim() : String(row[0] || '').replace(/[【】「」]/g, '').trim();
    const seen = new Set(), out = [];
    for (const part of rawName.split(LEARNER_SPLIT_RE)) {
      const name = displayStudent(part);
      if (!name || seen.has(name)) continue;
      seen.add(name);
      out.push(name);
    }
    return out;
  }
  function shouldHoldNoticeOpen(day, row) {
    const d = String(day || noticeDay() || '');
    if (!d) return false;
    const students = offlineStudentsFromNoticeRow(row);
    if (!students.length) return false;
    for (const st of students) {
      if (preQuizCountFor(d, st) > 0 && !isPreQuizListCopied(d, st)) return true;
    }
    return false;
  }
  function syncNoticePreQuizChips(targetDay) {
    const day = String(targetDay || noticeDay() || '');
    if (!day) return;
    document.querySelectorAll?.('.ux-notice-prequiz').forEach(wrap => {
      if (wrap.dataset?.uxDay && wrap.dataset.uxDay !== day) return;
      wrap.querySelectorAll?.('.ux-notice-prequiz-btn').forEach(b => {
        const st = b.dataset?.student || '';
        const cnt = preQuizCountFor(day, st);
        const on = cnt > 0;
        b.classList.toggle('is-set', on);
        const val = b.querySelector?.('.cnt');
        const nextTxt = on ? String(cnt) : '';
        if (val && val.textContent !== nextTxt) val.textContent = nextTxt;
      });
      wrap.querySelectorAll?.('.ux-notice-prequiz-copy').forEach(cp => {
        const st = cp.dataset?.student || '';
        const cnt = preQuizCountFor(day, st);
        const on = cnt > 0;
        const copied = on && isPreQuizListCopied(day, st);
        cp.hidden = !on;
        cp.classList.toggle('is-copied', copied);
        const nextIcon = copied ? SVG_ICON.check : SVG_ICON.copy;
        if (cp.dataset?.iconState !== (copied ? '1' : '0')) {
          cp.innerHTML = nextIcon;
          if (cp.dataset) cp.dataset.iconState = copied ? '1' : '0';
        }
        const tip = copied ? '课前词单已复制 · 点击再复制' : (cp.dataset?.student ? '复制 ' + cp.dataset.student + ' 课前词单' : '复制课前词单');
        if (cp.dataset && cp.dataset.tip !== tip) cp.dataset.tip = tip;
        cp.setAttribute?.('aria-label', tip);
      });
    });
  }
  async function ensureNoticePreQuizCounts(targetDay, force = false) {
    const day = String(targetDay || noticeDay() || '');
    if (!day) return;
    const earlyTag = (mode === 'cloud' || mode === 'preview') ? (activeOwner || 'preview') + '|' + mode : '';
    if (!force && earlyTag && preQuizCountLoaded.get(day) === earlyTag) {
      syncNoticePreQuizChips(day);
      return;
    }
    await ready();
    if (mode !== 'cloud' && mode !== 'preview') return;
    const tag = (activeOwner || 'preview') + '|' + mode;
    if (!force && preQuizCountLoaded.get(day) === tag) {
      syncNoticePreQuizChips(day);
      return;
    }
    preQuizCountLoaded.set(day, tag);
    try {
      const next = new Map();
      const nextSigs = new Map();
      if (mode === 'preview') {
        const prefix = 'wayon-vocab-lists-' + day + '|';
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (!k?.startsWith(prefix)) continue;
          const st = displayStudent(k.slice(prefix.length));
          const obj = JSON.parse(localStorage.getItem(k) || '{}') || {};
          const items = Array.isArray(obj['课前']) ? obj['课前'] : [];
          if (st) {
            next.set(keyOf(st), items.length);
            nextSigs.set(keyOf(st), preQuizListSig(items));
          }
        }
      } else {
        const {data, error} = await vocabDeadline(client().from('wayon_vocab_lists').select('student,items').eq('day', day).eq('phase', '课前'));
        if (error) throw error;
        for (const r of (data || [])) {
          const st = displayStudent(r?.student || '');
          const items = Array.isArray(r?.items) ? r.items : [];
          if (st) {
            next.set(keyOf(st), items.length);
            nextSigs.set(keyOf(st), preQuizListSig(items));
          }
        }
      }
      preQuizCountCache.set(day, next);
      preQuizSigCache.set(day, nextSigs);
      syncNoticePreQuizChips(day);
      if (pageMode() === 'notice' && day === noticeDay() && typeof globalThis.render === 'function' && !preQuizHoldRerendered.has(day)) {
        const hasFoldedNeedingHold = (() => {
          try {
            const rows = (typeof NOTICE !== 'undefined' ? NOTICE[day] : null) || pageData()?._notice?.[day] || [];
            if (!rows.length || !document.querySelector?.('#list .folded')) return false;
            return rows.some(r => typeof noticeCopied === 'function' && noticeCopied(r) && shouldHoldNoticeOpen(day, r));
          } catch { return false; }
        })();
        if (hasFoldedNeedingHold) {
          preQuizHoldRerendered.add(day);
          globalThis.render();
        }
      }
    } catch {
      preQuizCountLoaded.delete(day);
    }
  }
  async function copyNoticePreQuiz(student, targetDay) {
    const day = String(targetDay || noticeDay() || '');
    const st = displayStudent(student);
    if (!day || !st) return;
    await ready();
    if (mode !== 'cloud' && mode !== 'preview') { flash('请先登录', true); return; }
    let lists;
    try {
      const [gotLists] = await Promise.all([
        getLists(day, st),
        index ? Promise.resolve(index) : lessonIndex().catch(() => []),
      ]);
      lists = gotLists;
    } catch (e) {
      flash('读取失败：' + (e.message || e), true);
      return;
    }
    const items = Array.isArray(lists?.['课前']) ? lists['课前'] : [];
    if (!items.length) { flash('当前清单没有可复制的单词', true); return; }
    const tableImg = isTableImageVocabRows(items);
    if (tableImg) {
      const tblTitle = st + ' · ' + displayListLabel(items, '课前');
      const ok = await copySatTableImage(items, vocabTableImageOpts(tblTitle, items.length));
      if (!ok) {
        const pop = overlay('复制课前词单 · ' + st);
        pop.body.append(make('pre', 'fb-body', satTableTsv(items)));
        pop.foot.append(btn('fb-btn', '关闭', pop.close));
        return;
      }
    } else {
      const text = selectedListCopyText(st, '课前', items, day);
      if (!text) { flash('当前清单没有可复制的单词', true); return; }
      const ok = await copyPlain(text);
      if (!ok) {
        const pop = overlay('复制课前词单 · ' + st);
        pop.body.append(make('pre', 'fb-body', text));
        pop.foot.append(btn('fb-btn', '关闭', pop.close));
        return;
      }
    }
    const map = readNoticePreQuizCopy(day);
    map[keyOf(st)] = {copied_at: typeof hhmm === 'function' ? hhmm() : new Date().toTimeString().slice(0, 5), sig: preQuizListSig(items)};
    writeNoticePreQuizCopy(day, map);
    syncNoticePreQuizChips(day);
    if (!tableImg) flash('已复制 ' + items.length + ' 项');
    if (pageMode() === 'notice' && day === noticeDay() && typeof globalThis.render === 'function') {
      globalThis.render();
    }
  }
  async function openNoticePreQuiz(student, targetDay) {
    const day = String(targetDay || noticeDay() || '');
    const st = displayStudent(student);
    if (!day || !st) return;
    await ready();
    if (mode !== 'cloud' && mode !== 'preview') { flash('请先登录', true); return; }
    let lists, learners;
    try {
      await lessonIndex();
      lists = await getLists(day, st);
      learners = learnersFor(st, allLearners());
    } catch (e) {
      flash('读取失败：' + (e.message || e), true);
      return;
    }
    if (!Array.isArray(lists['课前'])) lists['课前'] = [];
    const items = lists['课前'];
    openPicker(st, learners, items, () => {
      const ck = day + '|' + st;
      let cachedObj = listCache.get(ck);
      if (!cachedObj) {
        cachedObj = lists;
        listCache.set(ck, cachedObj);
      } else if (cachedObj['课前'] !== items) {
        cachedObj['课前'] = items;
      }
      saveList(day, st, '课前', {items, immediate: true});
      syncNoticePreQuizChips(day);
      syncPlanQuizHost({force: true});
      if (pageMode() === 'notice' && day === noticeDay() && typeof globalThis.render === 'function') {
        globalThis.render();
      }
    }, {phase: '课前', day});
  }
  function syncQuizFolds() {
    const box = document.querySelector('#list .quiz');
    if (!box) return;
    const day = box.dataset?.day || curDay();
    const folds = readFolds();
    box.querySelectorAll('.vq-card').forEach(g => {
      const head = g.querySelector('.qhead');
      const student = displayStudent(g.dataset?.extraStudent || g.querySelector(':scope > .vq')?.dataset?.student || g.querySelector('.vq-student-name')?.textContent || head?.childNodes[0]?.textContent || head?.textContent || '');
      if (!student) return;
      const on = Boolean(folds[day + '|' + student]);
      if (g.classList.contains('vq-collapsed') !== on) g.classList.toggle('vq-collapsed', on);
      const fold = g.querySelector(':scope > .qhead > .vq-fold') || g.querySelector('.vq-fold');
      if (fold) {
        const exp = String(!on), title = on ? '展开' : '收起', aria = (on ? '展开 ' : '收起 ') + student;
        if (fold.getAttribute('aria-expanded') !== exp) fold.setAttribute('aria-expanded', exp);
        if (fold.title !== title) fold.title = title;
        if (fold.getAttribute('aria-label') !== aria) fold.setAttribute('aria-label', aria);
      }
    });
  }
  globalThis.wayonVocabSync = function() {
    syncPlanQuizChecks();
    if (typeof quizRows !== "function" || typeof qget !== "function" || typeof qk !== "function") {
      syncExtraQuizCards();
      syncQuizFolds();
      return;
    }
    const qr = quizRows(pageData()?.[curDay()] || []);
    const box = document.querySelector("#list .quiz");
    if (!box) {
      syncExtraQuizCards();
      syncQuizFolds();
      return;
    }
    box.querySelectorAll(".vq-card:not(.vq-extra)").forEach(g => {
      const head = g.querySelector(".qhead");
      const student = displayStudent(g.querySelector(":scope > .vq")?.dataset.student || head?.childNodes[0]?.textContent || head?.textContent || "");
      if (!student) return;
      const matched = qr.filter(row => displayStudent(row[0]) === student);
      const qrows = [...g.querySelectorAll(":scope > .qrow")];
      g.querySelectorAll(".vq-session").forEach((sess, si) => {
        const timeEl = sess.querySelector("span:first-child");
        const rTime = (timeEl?.textContent || "").split("·").pop().trim();
        const targetRow = matched.find(row => (row[1] || "").trim() === rTime) || matched[si] || matched[0];
        if (!targetRow) return;
        const q = qget(qk(targetRow));
        const qrow = qrows.find(r => (r.querySelector(".qrange")?.textContent || "").trim() === rTime) || qrows[si] || qrows[0];
        sess.querySelectorAll(".vq-check").forEach(chkBtn => {
          const isPre = chkBtn.dataset?.phase === "pre" || /^前|课前/.test(chkBtn.textContent);
          const k = isPre ? "pre" : "post";
          const label = isPre ? "课前" : "课后";
          const shortLabel = isPre ? "前" : "后";
          const isDone = Boolean(q[k]);
          const nextCls = "vq-check" + (isDone ? " on" : "");
          const nextTxt = shortLabel + (isDone ? " ✓" : " ○");
          const nextAria = label + "抽背状态：" + (isDone ? "已抽" : "未抽");
          const nextTip = label + "抽背状态";
          if (chkBtn.className !== nextCls) chkBtn.className = nextCls;
          if (chkBtn.textContent !== nextTxt) chkBtn.textContent = nextTxt;
          if (chkBtn.title !== nextTip) chkBtn.title = nextTip;
          if (chkBtn.dataset) chkBtn.dataset.tip = nextTip;
          if (chkBtn.getAttribute("aria-label") !== nextAria) chkBtn.setAttribute("aria-label", nextAria);
          const rawBtn = qrow && [...qrow.querySelectorAll("button.qchk")].find(b => /pre/.test(b.id) === isPre);
          if (rawBtn) {
            const nextRawCls = "mark qchk" + (isDone ? " on" : "");
            const nextRawTxt = (isDone ? "✅ " : "☐ ") + label;
            if (rawBtn.getAttribute("aria-pressed") !== String(isDone)) rawBtn.setAttribute("aria-pressed", String(isDone));
            if (rawBtn.className !== nextRawCls) rawBtn.className = nextRawCls;
            if (rawBtn.textContent !== nextRawTxt) rawBtn.textContent = nextRawTxt;
          }
        });
      });
      const note = g.querySelector(".vq-fold-note");
      if (note) {
        const allChecks = [...g.querySelectorAll(".vq-check")];
        const doneN = allChecks.filter(b => b.classList.contains("on")).length;
        const nextNote = "· " + (doneN === 0 ? "未抽背" : doneN === allChecks.length ? "已抽背" : allChecks.map(b => b.textContent).join(" · "));
        if (note.textContent !== nextNote) note.textContent = nextNote;
      }
    });
    syncExtraQuizCards();
    syncQuizFolds();
    const n = qr.filter(r => qget(qk(r)).pre && qget(qk(r)).post).length;
    const countEl = document.getElementById("count");
    const nextCount = n + " / " + qr.length + " 课前课后都抽了";
    if (countEl && countEl.textContent !== nextCount) countEl.textContent = nextCount;
    const fillEl = document.getElementById("fill");
    const nextWidth = (qr.length ? (n / qr.length * 100) : 0) + "%";
    if (fillEl && fillEl.style.width !== nextWidth) fillEl.style.width = nextWidth;
    const metaEl = document.querySelector(".quiz .head .meta");
    if (metaEl) {
      const nextMeta = qr.length
        ? (() => { const pre = qr.filter(r => qget(qk(r)).pre).length, post = qr.filter(r => qget(qk(r)).post).length; return "课前 " + pre + " / " + qr.length + " · 课后 " + post + " / " + qr.length; })()
        : "暂无排课";
      if (metaEl.textContent !== nextMeta) metaEl.textContent = nextMeta;
    }
  };
  async function fillLists(vq, student, cachedLists) {
    const seq = (vq._fillSeq = (vq._fillSeq || 0) + 1);
    const stale = () => vq._fillSeq !== seq || !vq.isConnected;
    if (!vq.childElementCount) vq.append(make('div', 'vq-empty', '读取中…'));
    await ready();
    if (stale()) return;
    if (mode !== 'cloud' && mode !== 'preview') { vq.textContent = ''; vq.append(make('div', 'vq-empty', '请先登录')); return; }
    const day = vq.dataset?.day || curDay();
    const staleDay = () => stale() || (vq.dataset?.day ? vq.dataset.day !== day : curDay() !== day);
    const phase = vqTab.get(student) || '课前';
    const isMorning = phase === '晨读';
    const isMountPhase = phase === '挂载';
    const mrApi = globalThis.wayonMorningReading;
    const localKey = !isMorning && !isMountPhase && activeOwner ? draftKey(activeOwner, day, student, phase) : null;
    const preKey = activeOwner ? draftKey(activeOwner, day, student, '课前') : null;
    const postKey = activeOwner ? draftKey(activeOwner, day, student, '课后') : null;
    const suppDraftKey = activeOwner ? draftKey(activeOwner, day, student, '补充') : null;
    const wrongDraftKey = activeOwner ? draftKey(activeOwner, day, student, '错词') : null;
    const preHistKey = activeOwner ? phaseHistoryKey(activeOwner, day, student, '课前') : null;
    const postHistKey = activeOwner ? phaseHistoryKey(activeOwner, day, student, '课后') : null;
    const suppKey = activeOwner ? suppHistoryKey(activeOwner, day, student) : null;
    const wrongKey = activeOwner ? wrongHistoryKey(activeOwner, day, student) : null;
    let preLocalDraft = null, preLocalResult = null, postLocalDraft = null, postLocalResult = null;
    let suppLocalDraft = null, suppLocalResult = null, wrongLocalDraft = null, wrongLocalResult = null;
    let localPreHistory = null, localPostHistory = null, localSuppHistory = null, localWrongHistory = null;
    try {
      [
        preLocalDraft, preLocalResult,
        postLocalDraft, postLocalResult,
        suppLocalDraft, suppLocalResult,
        wrongLocalDraft, wrongLocalResult,
        localPreHistory, localPostHistory,
        localSuppHistory, localWrongHistory,
      ] = await Promise.all([
        preKey ? localRecord(preKey) : null,
        preKey ? localRecord('result:' + preKey) : null,
        postKey ? localRecord(postKey) : null,
        postKey ? localRecord('result:' + postKey) : null,
        suppDraftKey ? localRecord(suppDraftKey) : null,
        suppDraftKey ? localRecord('result:' + suppDraftKey) : null,
        wrongDraftKey ? localRecord(wrongDraftKey) : null,
        wrongDraftKey ? localRecord('result:' + wrongDraftKey) : null,
        preHistKey ? localRecord(preHistKey) : null,
        postHistKey ? localRecord(postHistKey) : null,
        suppKey ? localRecord(suppKey) : null,
        wrongKey ? localRecord(wrongKey) : null,
      ]);
    } catch (e) { flash(e.message, true); }
    const localDraftByPhase = {
      '课前': preLocalDraft,
      '课后': postLocalDraft,
      '补充': suppLocalDraft,
      '错词': wrongLocalDraft,
    };
    const localResultByPhase = {
      '课前': preLocalResult,
      '课后': postLocalResult,
      '补充': suppLocalResult,
      '错词': wrongLocalResult,
    };
    const isNonVocabPhase = isMorning || isMountPhase;
    const localDraft = isNonVocabPhase ? null : (localDraftByPhase[phase] || null);
    const previousResult = isNonVocabPhase ? null : (localResultByPhase[phase] || null);
    if (staleDay()) return;
    let lists = cachedLists, learners, listsLoadFailed = false;
    if (!lists) {
      try { await lessonIndex(); lists = await getLists(day, student); learners = learnersFor(student, allLearners()); }
      catch (e) {
        if (staleDay()) return;
        if (!isNonVocabPhase && !localDraft && !previousResult && !localPreHistory?.value?.length && !localPostHistory?.value?.length && !localSuppHistory?.value?.length && !localWrongHistory?.value?.length) { vq.textContent = ''; vq.append(make('div', 'vq-empty', '读取失败：' + (e.message || e))); return; }
        listsLoadFailed = true;
        lists = {课前: [], 课后: [], 补充: [], 错词: []}; learners = [];
        if (localDraft?.value?.state === 'draft') lists[localDraft.value.phase] = localDraft.value.payload.items;
      }
      if (staleDay()) return;
    } else {
      learners = learnersFor(student, allLearners());
    }
    for (const p of ['课前', '课后', '补充', '错词']) if (!Array.isArray(lists[p])) lists[p] = [];
    if (!lists._hydrated) Object.defineProperty(lists, '_hydrated', {value: new Set(), enumerable: false});
    const hydrated = lists._hydrated;
    const items = isNonVocabPhase ? [] : (lists[phase] || (lists[phase] = []));
    // Repair the display of lists saved by older clients without a cloud write.
    // Supplemental pasted words and picked wrong-word lists keep the user's own input order.
    if (!isNonVocabPhase && !hydrated.has(phase) && !isMultiBatchPhase(phase)) {
      if (!items.length) {
        hydrated.add(phase);
      } else {
        try {
          const prevOrderSig = JSON.stringify(items.map(x => [entryKey(x), String(x.subject || '')]));
          const ordered = flattenGroupedItems(await feedbackOrder(items), {phase});
          if (staleDay()) return;
          items.splice(0, items.length, ...ordered);
          const lessonIds = [...new Set(items.map(x => x.lesson_id).filter(Boolean))].filter(id => (index || []).some(l => l.id === id));
          const loaded = await Promise.all(lessonIds.map(async id => {
            const ws = await lessonWords(id), byEntry = new Map(), byWord = new Map(), counts = new Map();
            for (const w of ws) {
              const ek = entryKey(w), wk = wordKey(w.word);
              if (ek && !byEntry.has(ek)) byEntry.set(ek, w);
              if (wk) {
                counts.set(wk, (counts.get(wk) || 0) + 1);
                if (!byWord.has(wk)) byWord.set(wk, w);
              }
            }
            return [id, {byEntry, byWord, counts}];
          }));
          if (staleDay()) return;
          for (const [id, {byEntry, byWord, counts}] of loaded) {
            items.filter(x => x.lesson_id === id).forEach(it => {
              const ek = entryKey(it), wk = wordKey(it.word);
              const fresh = byEntry.get(ek) || (!entryMeta(it) ? byWord.get(wk) : null) || (counts.get(wk) === 1 ? byWord.get(wk) : null);
              if (!fresh) return;
              if (!it.extra) it.extra = fresh.extra || '';
              else if (isUneditedFrom(it, fresh) && (it.word !== fresh.word || (it.pos || '') !== (fresh.pos || '') || (it.meaning || '') !== (fresh.meaning || '') || (it.extra || '') !== (fresh.extra || ''))) {
                Object.assign(it, reread(fresh));
                if ((counts.get(wk) || 0) <= 1 || byWord.get(wk) === fresh) healVocab(it.vocab_id, fresh);
              }
            });
          }
          items.forEach(it => { if (!it.subject) { const s = itemSubject(it); if (s) it.subject = s; } });
          hydrated.add(phase);
          const nextOrderSig = JSON.stringify(items.map(x => [entryKey(x), String(x.subject || '')]));
          if (nextOrderSig !== prevOrderSig) saveList(day, student, phase);
        }
        catch (e) { if (!staleDay()) { vq.textContent = ''; vq.append(make('div', 'vq-empty', '读取反馈词序失败：' + (e.message || e))); } return; }
      }
    }
    const wordsOf = list => JSON.stringify((list || []).map(x => entryKey(x) || String(x.word || '').trim().toLowerCase()));
    const wordSetSig = list => JSON.stringify((list || []).map(x => entryKey(x) || String(x.word || '').trim().toLowerCase()).sort());
    const sameList = (a, b) => isMultiBatchPhase(phase) ? wordsOf(a) === wordsOf(b) : wordSetSig(a) === wordSetSig(b);
    const splitLessonGroupsForPhase = p => {
      const pItems = lists[p] || [];
      if ((p !== '课前' && p !== '课后' && p !== '补充') || !pItems.length) return [];
      const lessons = resolveLessons(pItems, p === '补充' ? {} : { phase: p });
      const buckets = new Map(lessons.map(l => [l.lesson_id, { lesson: l, tag: lessonTag(l), items: [], key: 'L:' + l.lesson_id }]));
      const other = [];
      for (const it of pItems) {
        const b = it?.lesson_id && buckets.get(it.lesson_id);
        if (b) b.items.push(it);
        else other.push(it);
      }
      const groups = [...buckets.values()].filter(g => g.items.length);
      if (other.length) {
        groups.push({
          lesson: null,
          tag: p === '补充' ? '补充单词' : '其他',
          items: other,
          key: p === '补充' ? 'pasted' : 'other',
        });
      }
      return groups.length >= 2 ? groups : [];
    };
    const splitGroupsByPhase = {
      '课前': splitLessonGroupsForPhase('课前'),
      '课后': splitLessonGroupsForPhase('课后'),
      '补充': splitLessonGroupsForPhase('补充'),
    };
    const groupDraftMap = new Map();
    if (activeOwner) {
      const draftReads = [];
      for (const p of ['课前', '课后', '补充']) {
        for (const g of splitGroupsByPhase[p]) {
          const dk = draftKey(activeOwner, day, student, p, g.key);
          draftReads.push(localRecord(dk).then(rec => {
            if (rec?.value?.state === 'draft') groupDraftMap.set(p + '|' + g.key, rec.value);
          }).catch(() => {}));
        }
      }
      if (draftReads.length) {
        await Promise.all(draftReads);
        if (staleDay()) return;
      }
    }
    const phaseDraftMap = {
      '课前': preLocalDraft?.value?.state === 'draft' ? preLocalDraft.value : null,
      '课后': postLocalDraft?.value?.state === 'draft' ? postLocalDraft.value : null,
      '补充': suppLocalDraft?.value?.state === 'draft' ? suppLocalDraft.value : null,
      '错词': wrongLocalDraft?.value?.state === 'draft' ? wrongLocalDraft.value : null,
    };
    const draft = isNonVocabPhase ? null : (phaseDraftMap[phase] || null);
    const suppCacheKey = day + '|' + student;
    const redraw = (redrawOpts = {}) => {
      if (!redrawOpts?.keepSessionCache) sessionCloudCache.delete(suppCacheKey);
      wrongSourceCache.delete(suppCacheKey);
      const liveLists = listCache.get(suppCacheKey) || lists;
      const seen = new Set();
      if (vq?.isConnected) {
        seen.add(vq);
        void fillLists(vq, student, liveLists);
      }
      const targetKey = keyOf(student);
      (document.querySelectorAll?.('.vq') || []).forEach(v => {
        if (!v || seen.has(v) || !v.isConnected) return;
        const vDay = v.dataset?.day || curDay();
        if (vDay !== day) return;
        if (keyOf(v.dataset?.student) !== targetKey) return;
        seen.add(v);
        void fillLists(v, v.dataset.student || student, liveLists);
      });
    };
    const keep = async (keepOpts = {}) => {
      let cachedObj = listCache.get(suppCacheKey);
      if (!cachedObj) {
        cachedObj = lists;
        listCache.set(suppCacheKey, cachedObj);
      } else if (cachedObj[phase] !== items) {
        cachedObj[phase] = items;
      }
      hydrated.delete(phase);
      saveList(day, student, phase, {items, immediate: Boolean(keepOpts?.immediate)});
      if (phase === '课前') syncNoticePreQuizChips(day);
      let clearedDraft = false;
      if (draft && localKey && !sameList(draft.payload?.items, items)) {
        try { await retireDraft(localKey); flash('清单已更新，已清除旧抽背暂存'); clearedDraft = true; } catch {}
      }
      if (activeOwner && (phase === '课前' || phase === '课后' || phase === '补充')) {
        const nextGroups = splitLessonGroupsForPhase(phase);
        const nextByKey = new Map(nextGroups.map(g => [g.key, g]));
        let clearedGroup = false;
        for (const g of (splitGroupsByPhase[phase] || [])) {
          const gd = groupDraftMap.get(phase + '|' + g.key);
          if (!gd) continue;
          const ng = nextByKey.get(g.key);
          if (!ng || wordSetSig(gd.payload?.items) !== wordSetSig(ng.items)) {
            try { await retireDraft(draftKey(activeOwner, day, student, phase, g.key)); clearedGroup = true; } catch {}
          }
        }
        if (clearedGroup && !clearedDraft) flash('清单已更新，已清除旧抽背暂存');
      }
      redraw({keepSessionCache: true});
    };
    const validCompletedRec = rec => (
      rec?.value?.state === 'completed' && rec.value.payload?.day === day && !rec.value.payload?.re_quiz
        ? rec.value : null
    );
    const phaseFinishedMap = {
      '课前': validCompletedRec(preLocalResult),
      '课后': validCompletedRec(postLocalResult),
    };
    let finished = validCompletedRec(previousResult);
    let cloudPreRows = [], cloudPostRows = [];
    let cloudSuppRows = suppCloudCache.get(suppCacheKey) || [];
    let cloudWrongRows = wrongCloudCache.get(suppCacheKey) || [];
    let cloudRows = [];
    if (mode === 'cloud') {
      const cachedSess = cachedLists ? sessionCloudCache.get(suppCacheKey) : null;
      if (cachedSess && Date.now() - cachedSess.at < 60000) {
        cloudRows = cachedSess.rows;
        const cloudMatch = cloudRows.find(r => (r.phase || r.payload?.phase) === phase && !r.payload?.re_quiz) || null;
        if (cloudMatch && (!finished || sessionTime(cloudMatch) > sessionTime(finished))) finished = cloudMatch;
        cloudPreRows = cloudRows.filter(r => (r.phase || r.payload?.phase) === '课前' && !r.payload?.re_quiz);
        cloudPostRows = cloudRows.filter(r => (r.phase || r.payload?.phase) === '课后' && !r.payload?.re_quiz);
        cloudSuppRows = cloudRows.filter(r => (r.phase || r.payload?.phase) === '补充' && !r.payload?.re_quiz);
        cloudWrongRows = cloudRows.filter(r => (r.phase || r.payload?.phase) === '错词' && !r.payload?.re_quiz);
      } else {
        try {
          const {data, error} = await vocabDeadline(client().from('wayon_vocab_sessions').select('id,session_id,phase,state,payload,created_at').eq('day', day).eq('student', student).eq('state', 'completed').order('created_at', {ascending: false}).limit(50));
          if (staleDay()) return;
          if (!error && Array.isArray(data)) {
            cloudRows = data;
            sessionCloudCache.set(suppCacheKey, {rows: data, at: Date.now()});
            const cloudMatch = data.find(r => (r.phase || r.payload?.phase) === phase && !r.payload?.re_quiz) || null;
            if (cloudMatch && (!finished || sessionTime(cloudMatch) > sessionTime(finished))) finished = cloudMatch;
            cloudPreRows = data.filter(r => (r.phase || r.payload?.phase) === '课前' && !r.payload?.re_quiz);
            cloudPostRows = data.filter(r => (r.phase || r.payload?.phase) === '课后' && !r.payload?.re_quiz);
            cloudSuppRows = data.filter(r => (r.phase || r.payload?.phase) === '补充' && !r.payload?.re_quiz);
            cloudWrongRows = data.filter(r => (r.phase || r.payload?.phase) === '错词' && !r.payload?.re_quiz);
            suppCloudCache.set(suppCacheKey, cloudSuppRows);
            wrongCloudCache.set(suppCacheKey, cloudWrongRows);
          }
        } catch {}
        if (staleDay()) return;
      }
    }
    for (const p of ['课前', '课后']) {
      const cm = cloudRows.find(r => (r.phase || r.payload?.phase) === p && !r.payload?.re_quiz) || null;
      if (cm && (!phaseFinishedMap[p] || sessionTime(cm) > sessionTime(phaseFinishedMap[p]))) {
        phaseFinishedMap[p] = cm;
      }
    }
    const preCompleted = mergeCompletedSessions(localPreHistory?.value, preLocalResult?.value, cloudPreRows, day);
    const postCompleted = mergeCompletedSessions(localPostHistory?.value, postLocalResult?.value, cloudPostRows, day);
    const suppCompleted = mergeCompletedSessions(localSuppHistory?.value, suppLocalResult?.value, cloudSuppRows, day);
    const wrongCompleted = mergeCompletedSessions(localWrongHistory?.value, wrongLocalResult?.value, cloudWrongRows, day);
    const phaseCompletedMap = {
      '课前': preCompleted,
      '课后': postCompleted,
      '补充': suppCompleted,
      '错词': wrongCompleted,
    };
    const matchCompletedForItems = (completedList, targetItems) => {
      if (!targetItems?.length || !completedList?.length) return null;
      const sig = wordSetSig(targetItems);
      for (let i = completedList.length - 1; i >= 0; i--) {
        const r = completedList[i];
        if (r?.state === 'completed' && r.payload?.day === day && wordSetSig(r.payload?.items) === sig) return r;
      }
      return null;
    };
    const phaseSplitSummary = p => {
      const pItems = lists[p] || [];
      const groups = splitGroupsByPhase[p] || [];
      const completed = phaseCompletedMap[p] || [];
      const wholeFin = !phaseDraftMap[p] ? matchCompletedForItems(completed, pItems) : null;
      if (groups.length < 2 || wholeFin || phaseDraftMap[p]) {
        return { split: false, groups: [], wholeFin, allDone: Boolean(wholeFin), pendingCount: wholeFin ? 0 : pItems.length, doneCount: wholeFin ? 1 : 0, latestFin: wholeFin };
      }
      const resolved = groups.map(g => {
        const gDraft = groupDraftMap.get(p + '|' + g.key) || null;
        const gDone = !gDraft ? matchCompletedForItems(completed, g.items) : null;
        return { ...g, draft: gDraft, done: gDone };
      });
      const doneList = resolved.filter(g => g.done && !g.draft);
      const pendingList = resolved.filter(g => !g.done || g.draft);
      const latestFin = doneList.map(g => g.done).sort((a, b) => sessionTime(b).localeCompare(sessionTime(a)))[0] || null;
      return {
        split: true,
        groups: resolved,
        wholeFin: null,
        allDone: resolved.length > 0 && pendingList.length === 0,
        pendingGroups: pendingList.length,
        pendingCount: pendingList.reduce((n, g) => n + g.items.length, 0),
        doneCount: doneList.length,
        latestFin,
      };
    };
    const splitSummaryByPhase = {
      '课前': phaseSplitSummary('课前'),
      '课后': phaseSplitSummary('课后'),
    };
    const curSplit = !isNonVocabPhase && !isMultiBatchPhase(phase) ? splitSummaryByPhase[phase] : null;
    if (curSplit?.split && curSplit.allDone && curSplit.latestFin && !finished) finished = curSplit.latestFin;
    else if (curSplit?.split && curSplit.allDone && curSplit.latestFin && sessionTime(curSplit.latestFin) > sessionTime(finished)) finished = curSplit.latestFin;
    else if (curSplit?.wholeFin) finished = curSplit.wholeFin;
    const hasSuppGroupDraft = (splitGroupsByPhase['补充'] || []).some(g => groupDraftMap.has('补充|' + g.key));
    const legacyDoneSupp = !!(suppCompleted.length && lists['补充'].length && !freshSuppLists.has(suppCacheKey)
      && !phaseDraftMap['补充'] && !hasSuppGroupDraft && suppCompleted.some(r => wordsOf(r.payload?.items) === wordsOf(lists['补充'])));
    const legacyDoneWrong = !!(wrongCompleted.length && lists['错词'].length && !freshWrongLists.has(suppCacheKey)
      && !phaseDraftMap['错词'] && wrongCompleted.some(r => wordsOf(r.payload?.items) === wordsOf(lists['错词'])));
    // Finished today and the list is unchanged since: the card shows the result instead of 「开始抽背」.
    const doneNow = phase === '补充'
      ? (suppCompleted.length > 0 && (!lists['补充'].length || legacyDoneSupp))
      : phase === '错词'
        ? (wrongCompleted.length > 0 && (!lists['错词'].length || legacyDoneWrong))
        : curSplit?.split
          ? curSplit.allDone
          : !!(finished?.state === 'completed' && finished.payload?.day === day && items.length && sameList(finished.payload?.items, items));
    const phaseQuizState = p => {
      if (p === '补充') {
        const pendingCnt = legacyDoneSupp ? 0 : lists[p].length;
        if (pendingCnt > 0 || Boolean(phaseDraftMap[p]) || hasSuppGroupDraft) return 'pending';
        return suppCompleted.length > 0 ? 'done' : 'empty';
      }
      if (p === '错词') {
        const pendingCnt = legacyDoneWrong ? 0 : lists[p].length;
        if (pendingCnt > 0 || Boolean(phaseDraftMap[p])) return 'pending';
        return wrongCompleted.length > 0 ? 'done' : 'empty';
      }
      const pItems = lists[p] || [];
      if (phaseDraftMap[p]) return 'pending';
      const ps = splitSummaryByPhase[p];
      if (ps?.split) return ps.allDone ? 'done' : 'pending';
      const pFin = ps?.wholeFin || (p === phase ? finished : phaseFinishedMap[p]);
      if (pFin?.state === 'completed' && pFin.payload?.day === day && pItems.length > 0 && wordSetSig(pFin.payload?.items) === wordSetSig(pItems)) {
        return 'done';
      }
      return pItems.length > 0 ? 'pending' : 'empty';
    };
    const extraCard = vq.closest?.('.vq-card');
    let anyPhaseDone = doneNow || preCompleted.length > 0 || postCompleted.length > 0 || suppCompleted.length > 0 || wrongCompleted.length > 0;
    if (!anyPhaseDone && extraCard?.classList?.contains('vq-extra')) {
      if (cloudRows.some(r => !r.payload?.re_quiz) || phaseFinishedMap['课前'] || phaseFinishedMap['课后']) anyPhaseDone = true;
    }
    if (staleDay()) return;
    vq.textContent = '';
    const isPlanEmbed = vq.dataset?.planEmbed === '1';
    const embedHeadActs = isPlanEmbed
      ? (vq.parentElement?.querySelector?.('.ux-plan-quiz-head-acts') || null)
      : null;
    const setTabContent = (el, baseLabel, badgeText) => {
      if (badgeText !== '' && badgeText !== null && badgeText !== undefined && String(badgeText) !== '0') {
        el.textContent = '';
        const lblNode = typeof document.createTextNode === 'function'
          ? document.createTextNode(baseLabel + ' ')
          : make('span', '', baseLabel + ' ');
        el.append(lblNode, make('span', 'vq-tab-cnt', String(badgeText)));
      } else {
        el.textContent = baseLabel;
      }
    };
    const splitTabLabel = raw => {
      const s = String(raw || '').trim();
      const sp = s.indexOf(' ');
      if (sp < 0) return [s, ''];
      return [s.slice(0, sp), s.slice(sp + 1).trim()];
    };
    const bar = make('div', 'vq-bar'), tabs = make('div', 'vq-tabs');
    tabs.title = learners.length ? '词库：' + learners.map(l => l.replace(/\//g, '、')).join('，') : '暂无词库';
    ['课前', '课后', '补充', '错词'].forEach(p => {
      let badgeVal = lists[p].length > 0 ? lists[p].length : null;
      let doneBatches = 0;
      if (p === '补充' && suppCompleted.length) {
        doneBatches = suppCompleted.length;
        const pendingCnt = legacyDoneSupp ? 0 : lists[p].length;
        const doneWords = suppCompleted.reduce((n, r) => n + (Array.isArray(r?.payload?.items) ? r.payload.items.length : 0), 0);
        badgeVal = pendingCnt > 0 ? pendingCnt : (doneWords > 0 ? doneWords : null);
      } else if (p === '错词' && wrongCompleted.length) {
        doneBatches = wrongCompleted.length;
        const pendingCnt = legacyDoneWrong ? 0 : lists[p].length;
        const doneWords = wrongCompleted.reduce((n, r) => n + (Array.isArray(r?.payload?.items) ? r.payload.items.length : 0), 0);
        badgeVal = pendingCnt > 0 ? pendingCnt : (doneWords > 0 ? doneWords : null);
      } else if ((p === '课前' || p === '课后') && splitSummaryByPhase[p]?.split) {
        const ps = splitSummaryByPhase[p];
        doneBatches = ps.doneCount;
        badgeVal = ps.pendingCount > 0 ? ps.pendingCount : (lists[p].length > 0 ? lists[p].length : null);
      }
      const qState = phaseQuizState(p);
      const batchNote = doneBatches > 0 ? ' · 今日已抽 ' + doneBatches + ' 份' : '';
      const stateSuffix = qState === 'done'
        ? (doneBatches > 0 ? '（今日已抽 ' + doneBatches + ' 份）' : '（今日已抽）')
        : qState === 'pending'
          ? '（待抽背' + batchNote + '）'
          : '（暂无词条）';
      const tabBtn = btn(p === phase ? 'on' : '', '', () => {
        if (p === phase) return;
        for (const sib of tabs.children || []) sib.classList?.toggle('on', sib === tabBtn);
        vqTab.set(student, p);
        fillLists(vq, student, listsLoadFailed ? null : lists);
      }, undefined, '切换至' + p + '抽背清单' + stateSuffix);
      setTabContent(tabBtn, p, badgeVal);
      tabBtn.dataset.phase = p;
      tabBtn.dataset.quizState = qState;
      tabs.append(tabBtn);
    });
    if (typeof mrApi?.renderPane === 'function') {
      const mrLabel = typeof mrApi.tabLabel === 'function' ? mrApi.tabLabel(day, student) : '晨读';
      const [mrBase, mrBadge] = splitTabLabel(mrLabel);
      const mrState = typeof mrApi.tabState === 'function' ? mrApi.tabState(day, student) : 'empty';
      const mrTabBtn = btn(phase === '晨读' ? 'on' : '', '', () => {
        if (phase === '晨读') return;
        for (const sib of tabs.children || []) sib.classList?.toggle('on', sib === mrTabBtn);
        vqTab.set(student, '晨读');
        fillLists(vq, student, listsLoadFailed ? null : lists);
      }, undefined, '切换至晨读抽查' + (mrState === 'done' ? '（今日已完成）' : mrState === 'pending' ? '（待抽查）' : ''));
      setTabContent(mrTabBtn, mrBase || '晨读', mrBadge);
      mrTabBtn.dataset.phase = '晨读';
      mrTabBtn.dataset.quizState = mrState;
      tabs.append(mrTabBtn);
      void mrApi.ensureDayLoaded?.(day).then(() => mrApi.updateAllTabLabels?.(day)).catch(() => {});
    }
    const lmApi = globalThis.wayonLessonMounts;
    const dmApi = globalThis.wayonDailyMounts;
    const hasDailyMounts = Boolean(typeof dmApi?.renderMountPane === 'function');
    const hasMountSurface = hasDailyMounts || Boolean(
      typeof lmApi?.mountIntoLesson === 'function'
      || typeof lmApi?.openAssessmentModal === 'function'
      || (mode === 'preview' && Array.isArray(preview?.mounts))
    );
    const matchStudentLessons = () => {
      const targetNames = new Set([student, ...learners].filter(Boolean));
      const allLs = (index || (mode === 'preview' ? (preview?.lessons || []) : [])).filter(l => l && !l.archived_at);
      return allLs.filter(l => l.learner && (targetNames.has(l.learner) || sameSinglePerson(l.learner, student))).sort(compareLessonsByFixedCode);
    };
    const matchStudentMounts = (allMs, lessonsList) => {
      const targetNames = new Set([student, ...learners].filter(Boolean));
      const lIds = new Set(lessonsList.map(l => l.id).filter(Boolean));
      const seen = new Set();
      return (allMs || []).filter(m => {
        if (!m || m.archived_at || m.mount_type === 'vocab_batch' || seen.has(m.id)) return false;
        const hit = (m.lesson_id && lIds.has(m.lesson_id)) || (m.learner && (targetNames.has(m.learner) || sameSinglePerson(m.learner, student)));
        if (!hit) return false;
        seen.add(m.id);
        return true;
      }).sort((a, b) => compareLessonsByFixedCode(
        lessonsList.find(l => l.id === a.lesson_id) || {lesson_date: a.lesson_date, lesson_code: a.lesson_code, id: a.id},
        lessonsList.find(l => l.id === b.lesson_id) || {lesson_date: b.lesson_date, lesson_code: b.lesson_code, id: b.id}
      ));
    };
    const mountTabMeta = ms => {
      if (!ms || !ms.length) return {label: '挂载', badge: '', state: 'empty', pendingCount: 0};
      const pendingCount = ms.filter(m => m.status !== 'passed' && m.status !== 'done').length;
      if (pendingCount > 0) return {label: '挂载 ' + pendingCount, badge: String(pendingCount), state: 'pending', pendingCount};
      return {label: '挂载 ✓', badge: '✓', state: 'done', pendingCount: 0};
    };
    let mountTabBtn = null;
    const applyMountSummary = info => {
      if (!mountTabBtn || !info) return;
      setTabContent(mountTabBtn, '挂载', info.badge || '');
      mountTabBtn.dataset.quizState = info.state || 'empty';
      mountTabBtn.dataset.tip = '切换至当天挂载任务' + (info.state === 'done' ? '（已全部完成）' : info.state === 'pending' ? '（' + info.pendingCount + ' 项待查）' : '（暂无挂载）');
      mountTabBtn.title = mountTabBtn.dataset.tip;
    };
    const syncMountTabBtn = ms => applyMountSummary(mountTabMeta(ms));
    if (hasMountSurface) {
      let initInfo;
      if (hasDailyMounts) {
        const cachedDaily = dmApi.getCachedStudentMounts?.(day, student);
        initInfo = dmApi.summarizeMounts ? dmApi.summarizeMounts(cachedDaily || []) : mountTabMeta(cachedDaily || []);
      } else {
        const initLessons = matchStudentLessons();
        const initMounts = Array.isArray(allMountsCache)
          ? matchStudentMounts(allMountsCache, initLessons)
          : (mode === 'preview' ? matchStudentMounts(preview?.mounts || [], initLessons) : []);
        initInfo = mountTabMeta(initMounts);
      }
      mountTabBtn = btn(phase === '挂载' ? 'on' : '', '', () => {
        if (phase === '挂载') return;
        for (const sib of tabs.children || []) sib.classList?.toggle('on', sib === mountTabBtn);
        vqTab.set(student, '挂载');
        fillLists(vq, student, listsLoadFailed ? null : lists);
      }, undefined, '切换至当天挂载任务' + (initInfo.state === 'done' ? '（已全部完成）' : initInfo.state === 'pending' ? '（' + initInfo.pendingCount + ' 项待查）' : '（暂无挂载）'));
      setTabContent(mountTabBtn, '挂载', initInfo.badge);
      mountTabBtn.dataset.phase = '挂载';
      mountTabBtn.dataset.quizState = initInfo.state;
      tabs.append(mountTabBtn);
      if (hasDailyMounts && !isMountPhase) {
        void dmApi.getStudentMounts?.(day, student, {client: client(), mode, getOwnerId: () => activeOwner})
          .then(ms => {
            if (stale()) return;
            applyMountSummary(dmApi.summarizeMounts ? dmApi.summarizeMounts(ms) : mountTabMeta(ms));
          })
          .catch(() => {});
      } else if (!hasDailyMounts && !Array.isArray(allMountsCache) && !isMountPhase) {
        void Promise.all([index ? Promise.resolve(index) : lessonIndex().catch(() => []), loadAllLessonMounts()]).then(([, ms]) => {
          if (stale()) return;
          syncMountTabBtn(matchStudentMounts(ms, matchStudentLessons()));
        }).catch(() => {});
      }
    }
    if (doneNow && !draft && !isMorning && !isMountPhase && !isMultiBatchPhase(phase)) {
      globalThis._wayonSuppressRender = true;
      try {
        markChecked(student, phase, finished);
      } finally {
        globalThis._wayonSuppressRender = false;
      }
    }
    if (extraCard?.classList?.contains('vq-extra')) {
      const mrPending = Boolean(mrApi?.hasPendingForStudent?.(day, student));
      const mrAllDone = Boolean(mrApi?.allCompletedForStudent?.(day, student));
      const badgeDone = mrPending ? false : (anyPhaseDone || mrAllDone);
      const totalMulti = suppCompleted.length + wrongCompleted.length;
      const multiSupp = totalMulti > 1 && (isMultiBatchPhase(phase) || !doneNow);
      const stPill = extraCard.querySelector('.vq-extra-status');
      const nextSt = badgeDone ? (multiSupp ? '✓ 已抽 ' + totalMulti + ' 份' : '✓ 今日已抽') : '待抽';
      if (stPill) {
        stPill.classList.toggle('on', badgeDone);
        if (stPill.textContent !== nextSt) stPill.textContent = nextSt;
      }
      const foldNote = extraCard.querySelector('.vq-fold-note');
      const nextNote = badgeDone ? (multiSupp ? '· 已抽 ' + totalMulti + ' 份' : '· 今日已抽') : '· 未抽背';
      if (foldNote && foldNote.textContent !== nextNote) foldNote.textContent = nextNote;
    }
    if (isMorning && typeof mrApi?.renderPane === 'function') {
      const mrActions = make('div', 'vq-actions');
      bar.append(tabs);
      mrApi.renderPane(vq, bar, mrActions, {
        day,
        student,
        redraw,
        card: extraCard,
        onShareDailyBundle: btnEl => shareDailyBundleForStudent(student, day, listsLoadFailed ? null : lists, btnEl),
      });
      if (embedHeadActs) {
        embedHeadActs.textContent = '';
        if (typeof mrActions.remove === 'function') mrActions.remove();
        const mrBundle = mrActions.querySelector?.('.vq-bundle-share');
        if (mrBundle) mrBundle.innerHTML = SVG_ICON.portalLink;
        embedHeadActs.append(mrActions);
      }
      return;
    }
    if (isMountPhase && hasMountSurface) {
      const mountActions = make('div', 'vq-actions');
      if (embedHeadActs) {
        embedHeadActs.textContent = '';
        bar.append(tabs);
      } else {
        bar.append(tabs, mountActions);
      }
      const pane = make('div', 'vq-mount-pane');
      vq.append(bar, pane);
      if (hasDailyMounts) {
        void dmApi.renderMountPane(pane, {
          student,
          day,
          client: client(),
          mode,
          getOwnerId: () => activeOwner,
          flash,
          stale,
          getLessons: matchStudentLessons,
          getLessonMounts: async (force = false) => {
            try {
              if (!index) await lessonIndex().catch(() => []);
              return await loadAllLessonMounts(force);
            } catch {
              return mode === 'preview' ? (preview?.mounts || []) : [];
            }
          },
          onLessonMountUpdated: () => { dropMountsCache(); },
          onSummary: info => applyMountSummary(info),
          onMorningAssigned: () => {
            decorateQuiz();
            syncExtraQuizCards();
            void fillLists(vq, student);
          },
        });
        return;
      }
      const refreshMountsPane = async (force = false) => {
        if (force) dropMountsCache();
        pane.textContent = '';
        if (!Array.isArray(allMountsCache) && mode === 'cloud') {
          pane.append(make('div', 'vq-empty', '加载挂载任务中…'));
        }
        let lessonsList = [], allMs = [];
        try {
          [, allMs] = await Promise.all([
            index ? Promise.resolve(index) : lessonIndex().catch(() => []),
            loadAllLessonMounts(force),
          ]);
          lessonsList = matchStudentLessons();
        } catch {
          lessonsList = matchStudentLessons();
          allMs = mode === 'preview' ? (preview?.mounts || []) : [];
        }
        if (stale()) return;
        const studentMounts = matchStudentMounts(allMs, lessonsList);
        syncMountTabBtn(studentMounts);
        pane.textContent = '';

        const openPick = () => {
          if (typeof globalThis.wayonDailyMounts?.openPicker === 'function') {
            globalThis.wayonDailyMounts.openPicker({
              student,
              day,
              client: client(),
              mode,
              getOwnerId: () => activeOwner,
              flash,
              getLessons: matchStudentLessons,
              getLessonMounts: () => loadAllLessonMounts(false),
              onMounted: () => { void fillLists(vq, student); },
            });
            return;
          }
          flash('挂载选择器加载中，请稍候重试', true);
        };

        const headRow = make('div', 'vq-mount-head');
        const metaText = studentMounts.length ? (studentMounts.length + ' 项挂载') : '暂无挂载';
        headRow.append(make('span', 'vq-mount-meta', metaText));
        const headActs = make('div', 'vq-mount-head-acts');
        const addMountBtn = make('button', 'fb-btn vq-mount-add-btn is-icon');
        addMountBtn.type = 'button';
        addMountBtn.innerHTML = SVG_ICON.plus;
        addMountBtn.setAttribute('aria-label', '选择挂载任务');
        addMountBtn.dataset.tip = '从资料库选择挂载任务';
        addMountBtn.title = '从资料库选择挂载任务';
        addMountBtn.onclick = openPick;
        headActs.append(addMountBtn);
        headRow.append(headActs);
        pane.append(headRow);

        if (!studentMounts.length) {
          const empty = make('div', 'vq-mount-empty');
          empty.append(make('span', '', '当天暂无挂载任务，可从资料库选择。'));
          const emptyBtn = make('button', 'fb-btn pri vq-mount-add-btn');
          emptyBtn.type = 'button';
          emptyBtn.innerHTML = SVG_ICON.plus;
          emptyBtn.append(make('span', '', '选择任务'));
          emptyBtn.onclick = openPick;
          empty.append(emptyBtn);
          pane.append(empty);
          return;
        }

        const typeLabelMap = {sentence_build: '完成句子', reading_cloze: '阅读完型', recitation: '随课背诵', note: '课堂备注'};
        const statusLabelMap = {pending: ['status-pending', '待抽背'], needs_review: ['status-needs_review', '需复盘'], passed: ['status-passed', '已通过']};
        const listEl = make('div', 'vq-mount-list');
        for (const m of studentMounts) {
          const targetLesson = lessonsList.find(l => l.id === m.lesson_id) || {
            id: m.lesson_id || ('mount-' + m.id),
            learner: m.learner || student,
            subject: m.subject || '写作',
            lesson_date: m.lesson_date || '',
            lesson_code: m.lesson_code || '',
            title: m.title || '',
          };
          const b = displayLessonBadge(targetLesson);
          const card = make('div', 'lm-card vq-mount-card is-' + (m.status || 'pending'));
          const row = make('div', 'lm-card-row');
          const main = make('div', 'lm-card-main');
          const chips = make('div', 'lm-chips');
          const tCls = m.mount_type === 'sentence_build' ? 'type' : ('type-' + (m.mount_type || 'note'));
          chips.append(make('span', 'lm-pill ' + tCls, typeLabelMap[m.mount_type] || '挂载任务'));
          const fullCode = m.lesson_code || b.code || '';
          const shortCode = b.hasFixed ? ('#' + String(b.fixedNo).padStart(2, '0')) : (b.short && b.short !== '—' ? b.short : fullCode);
          if (shortCode) {
            const codeChip = make('span', 'lm-pill code', shortCode);
            if (fullCode) {
              codeChip.title = fullCode;
              codeChip.dataset.lessonCode = fullCode;
            }
            chips.append(codeChip);
          }
          const [stCls, stText] = statusLabelMap[m.status] || statusLabelMap.pending;
          chips.append(make('span', 'lm-pill ' + stCls, stText));
          const tRow = make('div', 'lm-card-title-row');
          const itemsLen = Array.isArray(m.items) ? m.items.length : 0;
          tRow.append(make('span', 'lm-card-title', m.title || (typeLabelMap[m.mount_type] || '挂载任务')), make('span', 'lm-card-meta', itemsLen + (m.mount_type === 'sentence_build' ? ' 题' : ' 项')));
          main.append(chips, tRow);

          const acts = make('div', 'vq-mount-card-acts');
          const startBtn = make('button', 'fb-btn pri vq-mount-start-btn');
          startBtn.type = 'button';
          startBtn.innerHTML = m.mount_type === 'sentence_build' ? SVG_ICON.play : SVG_ICON.check;
          startBtn.append(make('span', '', m.mount_type === 'sentence_build' ? '开始抽背' : '核查'));
          startBtn.onclick = () => {
            ensureLessonMountsInit();
            if (typeof globalThis.wayonLessonMounts?.openAssessmentModal === 'function') {
              globalThis.wayonLessonMounts.openAssessmentModal(m, targetLesson, {
                client: client(),
                mode,
                getOwnerId: () => activeOwner,
                flash,
                onUpdated: () => { void refreshMountsPane(true); },
              });
            } else {
              flash('挂载考察组件加载中，请稍候重试', true);
            }
          };
          const cardBtn = make('button', 'fb-btn vq-mount-card-btn');
          cardBtn.type = 'button';
          cardBtn.innerHTML = SVG_ICON.image;
          cardBtn.append(make('span', '', '战报卡'));
          cardBtn.onclick = async () => {
            ensureLessonMountsInit();
            const apiObj = globalThis.wayonLessonMounts;
            if (typeof apiObj?.openBattleCardModal !== 'function') {
              flash('战报卡组件加载中，请稍候重试', true);
              return;
            }
            let latestAtt = null;
            if (typeof apiObj.loadLessonMounts === 'function') {
              try {
                const payload = await apiObj.loadLessonMounts(targetLesson, {client: client(), mode, getOwnerId: () => activeOwner, preloadedMounts: [m]});
                const atts = payload?.attemptsByMount?.get?.(m.id) || [];
                latestAtt = atts[0] || null;
              } catch {}
            }
            if (!latestAtt) {
              flash('尚无考察记录，请先完成一次抽背', true);
              return;
            }
            apiObj.openBattleCardModal(m, latestAtt, {
              student: targetLesson.learner || student,
              learner: targetLesson.learner || student,
              subject: targetLesson.subject || m.subject || '',
              lessonDate: targetLesson.lesson_date || m.lesson_date || '',
              fixedNo: b.hasFixed ? b.fixedNo : null,
              lessonCode: m.lesson_code || b.code || '',
            });
          };
          acts.append(startBtn, cardBtn);
          row.append(main, acts);
          card.append(row);
          listEl.append(card);
        }
        pane.append(listEl);
      };
      void refreshMountsPane(false);
      return;
    }
    const wrongItemsOf = (res, fallbackItems = []) => {
      const batchItems = res?.payload?.items || fallbackItems || [];
      const wrongIdx = new Set((res?.payload?.marks || []).filter(m => m.result === 'wrong').map(m => m.index));
      return batchItems.filter((_, i) => wrongIdx.has(i));
    };
    const showResult = (res, title = '抽背结果') => {
      const last = overlay(title); last.body.append(make('pre', 'fb-body', resultText(res.payload)));
      const batchItems = res?.payload?.items || [];
      const wrongItems = wrongItemsOf(res);
      last.foot.append(btn('fb-btn pri', '复制', async () => { const ok = await copyPlain(resultText(res.payload)); flash(ok ? '已复制' : '复制失败', !ok); }));
      if (typeof globalThis.wayonVocabShare?.shareList === 'function' && batchItems.length) {
        const shareResBtn = btn('fb-btn vq-share-res', '生成发音链接', () => invokeVocabShare(batchItems, {
          phase: res?.payload?.phase || phase,
          day: res?.payload?.day || day,
          subject: res?.payload?.course || '',
          lesson_no: res?.payload?.course_no ?? null,
        }, shareResBtn), '生成发音链接', '生成可播放发音链接');
        last.foot.append(shareResBtn);
      }
      if (wrongItems.length) last.foot.append(btn('fb-btn vq-retry-wrong', '重抽', () => { last.close(); startQuiz(student, phase, JSON.parse(JSON.stringify(wrongItems)), redraw, {reQuiz: true}); }, '重抽错词'));
      last.foot.append(btn('fb-btn', '关闭', last.close));
    };
    const hasPendingSupp = phase === '补充' && !legacyDoneSupp && (items.length > 0 || !!draft || hasSuppGroupDraft);
    const hasPendingWrong = phase === '错词' && !legacyDoneWrong && (items.length > 0 || !!draft);
    const wrongPanelKey = suppCacheKey;
    let isWrongPanelOpen = phase === '错词'
      ? (wrongPanelOpen.has(wrongPanelKey) ? Boolean(wrongPanelOpen.get(wrongPanelKey)) : !(hasPendingWrong && items.length > 0))
      : false;
    let wrongPanelEl = null, wrongToggleBtn = null, wrongReadyLabelEl = null, wrongReadyCountEl = null;
    const syncWrongPanelUi = () => {
      if (phase !== '错词') return;
      const tip = isWrongPanelOpen ? '收起错词编辑' : '展开错词筛选与编辑';
      if (wrongPanelEl) wrongPanelEl.hidden = !isWrongPanelOpen;
      if (wrongToggleBtn) {
        wrongToggleBtn.setAttribute('aria-expanded', String(isWrongPanelOpen));
        wrongToggleBtn.setAttribute('aria-label', tip);
        wrongToggleBtn.dataset.tip = tip;
        wrongToggleBtn.title = tip;
        wrongToggleBtn.classList.toggle('is-open', isWrongPanelOpen);
      }
      if (wrongReadyLabelEl) {
        wrongReadyLabelEl.setAttribute('aria-expanded', String(isWrongPanelOpen));
        wrongReadyLabelEl.dataset.tip = tip;
        wrongReadyLabelEl.title = tip;
      }
      if (wrongReadyCountEl) {
        wrongReadyCountEl.dataset.tip = tip;
        wrongReadyCountEl.title = tip;
      }
    };
    const toggleWrongPanel = () => {
      isWrongPanelOpen = !isWrongPanelOpen;
      wrongPanelOpen.set(wrongPanelKey, isWrongPanelOpen);
      syncWrongPanelUi();
    };
    const actions = make('div', 'vq-actions');
    const bundleShareBtn = iconBtn(
      'vq-bundle-share',
      SVG_ICON.portalLink,
      () => shareDailyBundleForStudent(student, day, listsLoadFailed ? null : lists, bundleShareBtn),
      '复制学生常驻链接',
      '复制学生常驻链接（收藏后每天刷新自动更新）'
    );
    actions.append(bundleShareBtn);
    const prevShownInMulti = (phase === '补充' && previousResult?.value && suppCompleted.some(r => sessionKey(r) === sessionKey(previousResult.value)))
      || (phase === '错词' && previousResult?.value && wrongCompleted.some(r => sessionKey(r) === sessionKey(previousResult.value)));
    if (previousResult && !(isMultiBatchPhase(phase) ? prevShownInMulti : doneNow)) {
      actions.append(iconBtn('vq-prev', SVG_ICON.history, () => showResult(previousResult.value, '上次抽背结果'), '上次结果', '上次结果'));
    }
    if (phase === '课前') {
      const recBtn = iconBtn('vq-rec', SVG_ICON.rec, async () => {
        recBtn.disabled = true;
        try {
          const lib = await vocabFor(learners);
          const recs = await recommend(lib, learners, day, todaysCourse(student));
          const staged = items.map(x => ({...x}));
          let capped = false;
          for (const r of recs) {
            if (staged.some(x => entryKey(x) === entryKey(r))) continue;
            if (staged.length >= MAX_QUIZ_ITEMS) { capped = true; break; }
            staged.push(fromRow(r, r._from));
          }
          await materializeItems(staged);
          const ordered = flattenGroupedItems(await feedbackOrder(staged), {phase});
          if (capped) flash('单份抽背清单最多 ' + MAX_QUIZ_ITEMS + ' 项，已截取前 ' + MAX_QUIZ_ITEMS + ' 项', true);
          items.splice(0, items.length, ...ordered);
          await keep();
        } catch (e) { flash('推荐未能保存：' + (e.message || e), true); }
        finally { recBtn.disabled = false; }
      }, '推荐', '推荐生词');
      actions.append(recBtn);
    }
    if (phase === '课后') {
      const allBtn = iconBtn('vq-all', SVG_ICON.bookAll, async () => {
        allBtn.disabled = true;
        try {
          const lib = await vocabFor(learners);
          const lessons = (index || []).filter(l => learners.includes(l.learner) && l.lesson_date === day);
          const staged = items.map(x => ({...x}));
          let count = 0, capped = false;
          for (const lesson of lessons) {
            const rows = await rowsForLesson(lesson, lib); count += rows.length;
            for (const r of rows) {
              const existing = staged.find(x => entryKey(x) === entryKey(r));
              if (!existing) {
                if (staged.length >= MAX_QUIZ_ITEMS) { capped = true; continue; }
                staged.push(fromRow(r, lesson.id));
              } else if (existing.vocab_id === (r.vocab_id || r.id) || existing._pending) Object.assign(existing, fromRow(r, lesson.id));
            }
          }
          if (!count) { flash('今日尚未收集该课反馈'); return; }
          await materializeItems(staged);
          const ordered = flattenGroupedItems(await feedbackOrder(staged), {phase});
          if (capped) flash('单份抽背清单最多 ' + MAX_QUIZ_ITEMS + ' 项，已截取前 ' + MAX_QUIZ_ITEMS + ' 项', true);
          items.splice(0, items.length, ...ordered); await keep();
        } catch (e) { flash('读取本节生词失败：' + (e.message || e), true); }
        finally { allBtn.disabled = false; }
      }, '本节全部内容', '本节全部生词');
      actions.append(allBtn);
    }
    if (phase === '错词') {
      const tip = isWrongPanelOpen ? '收起错词编辑' : '展开错词筛选与编辑';
      wrongToggleBtn = iconBtn('vq-wrong-toggle' + (isWrongPanelOpen ? ' is-open' : ''), SVG_ICON.chevronDown, toggleWrongPanel, tip, tip);
      wrongToggleBtn.setAttribute('aria-expanded', String(isWrongPanelOpen));
      actions.append(wrongToggleBtn);
    }
    const primaryPickBtn = iconBtn(
      phase === '错词' ? 'pri vq-pick vq-wrong-pick vq-primary-add' : 'pri vq-pick vq-primary-add',
      SVG_ICON.plus,
      () => {
        if (phase === '错词') {
          const baseItems = legacyDoneWrong ? [] : items;
          openWrongPicker(student, learners, day, baseItems, nextItems => {
            items.splice(0, items.length, ...nextItems);
            if (items.length) freshWrongLists.add(suppCacheKey);
            else { freshWrongLists.delete(suppCacheKey); wrongPanelOpen.delete(wrongPanelKey); }
            return keep({immediate: true});
          });
          return;
        }
        if (phase === '补充' && legacyDoneSupp) {
          const nextItems = [];
          openPicker(student, learners, nextItems, () => {
            if (!nextItems.length) return;
            items.splice(0, items.length, ...nextItems);
            freshSuppLists.add(suppCacheKey);
            return keep({immediate: true});
          }, {phase, day});
          return;
        }
        openPicker(student, learners, items, () => {
          if (phase === '补充' && items.length) freshSuppLists.add(suppCacheKey);
          return keep({immediate: true});
        }, {phase, day});
      },
      phase === '错词' ? '挑选错词' : '选词',
      phase === '错词' ? '挑选错词' : '选词'
    );
    actions.append(primaryPickBtn);
    if (embedHeadActs) {
      embedHeadActs.textContent = '';
      embedHeadActs.append(actions);
      bar.append(tabs);
    } else {
      bar.append(tabs, actions);
    }
    vq.append(bar);
    const parseLinesIntoItems = async (rawText, seedItems = [], {replaceAll = false, preParsed = null} = {}) => {
      const parsed = Array.isArray(preParsed) ? preParsed : parsePastedVocab(rawText).items.map(x => x.item);
      if (!parsed.length) return {parsedCount: 0, next: [], capped: false};
      const lib = await vocabFor(learners);
      const byWord = new Map(lib.map(r => [wordKey(r.word), r]));
      const bySeed = new Map(seedItems.map(x => [entryKey(x), x]));
      const targetLearner = learners.find(l => keyOf(l) === keyOf(student)) || learners[0] || student;
      const next = replaceAll ? [] : seedItems.map(x => ({...x}));
      const unknown = [];
      let capped = false;
      for (const p of parsed) {
        const ek = entryKey(p), wk = wordKey(p.word);
        if (!wk || next.some(x => entryKey(x) === ek)) continue;
        if (next.length >= MAX_QUIZ_ITEMS) { capped = true; break; }
        const prevSeed = bySeed.get(ek);
        const hit = byWord.get(wk);
        if (replaceAll && prevSeed) {
          next.push({...prevSeed, word: capWord(p.word), pos: p.pos || prevSeed.pos || '', meaning: p.meaning !== undefined ? p.meaning : (prevSeed.meaning || '')});
        } else if (hit) {
          const base = {...fromRow(hit), lesson_id: prevSeed?.lesson_id || null, ...(phase === '补充' ? {subject: ''} : {})};
          const pMeta = entryMeta(p);
          const keepPasted = Boolean(p.meaning || p.pos || pMeta?.section === '发音');
          if (keepPasted) {
            next.push({...base, word: capWord(p.word), pos: p.pos || '', meaning: p.meaning || '', extra: p.extra || ''});
          } else if (pMeta?.heading) {
            const mergedNotes = [...entryNotes(base)];
            for (const n of entryNotes(p)) {
              if (!mergedNotes.some(x => normCopyCmp(x) === normCopyCmp(n))) mergedNotes.push(n);
            }
            const mergedLine = [base.word, (base.pos ? normPos(base.pos) + '.' : '') + (base.meaning || '')].filter(Boolean).join(' ');
            const mergedExtra = META_PREFIX + JSON.stringify({section: pMeta.section || '词汇', heading: pMeta.heading, line: mergedLine, word: base.word, pos: base.pos || '', meaning: base.meaning || '', notes: mergedNotes});
            next.push({...base, extra: mergedExtra});
          } else if (p.extra) {
            const mergedNotes = [...entryNotes(base)];
            for (const n of entryNotes(p)) {
              if (!mergedNotes.some(x => normCopyCmp(x) === normCopyCmp(n))) mergedNotes.push(n);
            }
            next.push(entryMeta(base) ? setEntryMeta(base, {notes: mergedNotes}) : {...base, extra: mergedNotes.join('\n')});
          } else {
            next.push(base);
          }
        } else {
          const it = {learner: targetLearner, word: capWord(p.word), meaning: p.meaning || '', pos: p.pos || '', extra: p.extra || '', lesson_id: null};
          next.push(it); unknown.push(it);
        }
      }
      if (unknown.length) {
        try {
          const rows = await addVocab(targetLearner, unknown);
          const byNewKey = new Map(rows.map(r => [wordKey(r.word), r]));
          unknown.forEach((u, i) => { const r = byNewKey.get(wordKey(u.word)) || rows[i]; if (r) { u.vocab_id = r.id; u.learner = r.learner || targetLearner; } });
        } catch (e) { flash('新词未能加入单词库：' + (e.message || e), true); }
      }
      return {parsedCount: parsed.length, next, capped};
    };
    const buildPasteBox = (placeholderText, tipText, isLegacyDone, freshSet) => {
      const wrap = make('div', 'vq-paste-wrap');
      wrap.dataset.hasText = '0';
      const add = make('div', 'vq-paste'), ta = make('textarea'); ta.rows = 1;
      ta.placeholder = placeholderText;
      const filterBox = make('div', 'vq-paste-filter'); filterBox.hidden = true;
      const pillsRow = make('div', 'vq-paste-pills');
      pillsRow.setAttribute('role', 'group');
      pillsRow.setAttribute('aria-label', '粘贴筛选');
      const previewBox = make('div', 'vq-paste-preview'); previewBox.hidden = true;
      const previewList = make('div', 'vq-paste-preview-list');
      previewBox.append(previewList);
      filterBox.append(pillsRow, previewBox);

      let analyzedText = '';
      let analysis = null;
      let activeMode = 'all';
      let userPickedMode = null;
      let selectedIdx = new Set();
      let previewOpen = false;

      const indicesForMode = (an, modeKey) => {
        if (!an) return [];
        const out = [];
        an.items.forEach((entry, idx) => {
          if (modeKey === 'wrong' && entry.mark === 'wrong') out.push(idx);
          else if (modeKey === 'wrong_unmarked' && (entry.mark === 'wrong' || entry.mark === 'unmarked')) out.push(idx);
          else if (modeKey === 'unmarked' && entry.mark === 'unmarked') out.push(idx);
          else if (modeKey === 'all') out.push(idx);
        });
        return out;
      };
      const modeIsAvailable = (an, modeKey) => {
        if (!an || !an.counts.total) return false;
        if (modeKey === 'wrong') return an.counts.wrong > 0;
        if (modeKey === 'wrong_unmarked') return an.counts.wrong > 0 && an.counts.unmarked > 0;
        if (modeKey === 'unmarked') return an.counts.wrong === 0 && an.counts.right > 0 && an.counts.unmarked > 0;
        return modeKey === 'all';
      };
      const updateGoTip = () => {
        let nextTip = tipText;
        if (analysis?.hasMarks && analysis.counts.total) {
          const n = selectedIdx.size;
          if (activeMode === 'wrong') nextTip = '加入 ' + n + ' 项错词';
          else if (activeMode === 'wrong_unmarked') nextTip = '加入 ' + n + ' 项（错词+未标）';
          else if (activeMode === 'unmarked') nextTip = '加入 ' + n + ' 项未标词';
          else if (activeMode === 'custom') nextTip = '加入已勾选的 ' + n + ' 项';
          else nextTip = '加入全部 ' + n + ' 项';
        }
        go.dataset.tip = nextTip;
        go.title = nextTip;
      };
      const paintFilterUi = () => {
        updateGoTip();
        if (!analysis || !analysis.hasMarks || !analysis.counts.total) {
          filterBox.hidden = true;
          previewBox.hidden = true;
          return;
        }
        filterBox.hidden = false;
        pillsRow.textContent = '';
        const addPill = (cls, label, countVal, modeKey, tip) => {
          const isOn = activeMode === modeKey;
          const b = make('button', 'vq-paste-pill' + (cls ? ' ' + cls : '') + (isOn ? ' is-active' : ''));
          b.type = 'button';
          b.dataset.mode = modeKey;
          b.setAttribute('aria-pressed', String(isOn));
          b.append(make('span', '', label), make('span', 'cnt', String(countVal)));
          if (tip) { b.title = tip; b.dataset.tip = tip; }
          b.onclick = () => {
            activeMode = modeKey;
            userPickedMode = modeKey;
            selectedIdx = new Set(indicesForMode(analysis, modeKey));
            paintFilterUi();
          };
          pillsRow.append(b);
        };
        if (analysis.counts.wrong > 0) {
          addPill('is-wrong', '仅错词', analysis.counts.wrong, 'wrong', '只加入标有 ⭕ / ❌ 的错词');
          if (analysis.counts.unmarked > 0) {
            addPill('', '错+未标', analysis.counts.wrong + analysis.counts.unmarked, 'wrong_unmarked', '加入错词和未标词');
          }
        } else if (analysis.counts.right > 0 && analysis.counts.unmarked > 0) {
          addPill('', '仅未标', analysis.counts.unmarked, 'unmarked', '只加入未标 ✅ 的词');
        } else if (analysis.counts.right > 0 && analysis.counts.unmarked === 0) {
          pillsRow.append(make('span', 'vq-paste-hint', '均为 ✅'));
        }
        addPill('', '全部', analysis.counts.total, 'all', '加入粘贴的全部词条');

        const pickBtn = make('button', 'vq-paste-pill vq-paste-pick-toggle' + (activeMode === 'custom' || previewOpen ? ' is-active' : ''));
        pickBtn.type = 'button';
        pickBtn.setAttribute('aria-expanded', String(previewOpen));
        pickBtn.append(make('span', '', previewOpen ? '收起' : '自选'), make('span', 'cnt', selectedIdx.size + '/' + analysis.counts.total));
        const pickTip = previewOpen ? '收起逐词勾选清单' : '展开预览并逐个勾选要加入的词';
        pickBtn.title = pickTip;
        pickBtn.dataset.tip = pickTip;
        pickBtn.onclick = () => {
          previewOpen = !previewOpen;
          paintFilterUi();
        };
        pillsRow.append(pickBtn);

        previewBox.hidden = !previewOpen;
        if (previewOpen) {
          const prevScroll = previewList.scrollTop || 0;
          previewList.textContent = '';
          analysis.items.forEach((entry, idx) => {
            const isChecked = selectedIdx.has(idx);
            const row = make('label', 'vq-paste-item' + (isChecked ? '' : ' is-dim'));
            row.dataset.pasteIdx = String(idx);
            const cb = make('input');
            cb.type = 'checkbox';
            cb.checked = isChecked;
            cb.onchange = () => {
              if (cb.checked) selectedIdx.add(idx);
              else selectedIdx.delete(idx);
              activeMode = 'custom';
              userPickedMode = null;
              paintFilterUi();
            };
            const body = make('div', 'vq-paste-item-body');
            body.append(make('b', '', entry.item.word));
            const np = normPos(entry.item.pos);
            if (np) body.append(make('span', 'pos', np + '.'));
            if (entry.item.meaning) body.append(make('span', 'm', entry.item.meaning));
            if (entry.note) body.append(make('span', 'n', entry.note));
            const badgeCls = entry.mark === 'wrong' ? 'is-wrong' : entry.mark === 'right' ? 'is-right' : 'is-unmarked';
            const badgeTxt = entry.mark === 'wrong' ? (entry.markSymbol === '⭕' ? '错 ⭕' : '错 ❌') : entry.mark === 'right' ? '对 ✅' : '未标';
            row.append(cb, body, make('span', 'vq-paste-badge ' + badgeCls, badgeTxt));
            previewList.append(row);
          });
          previewList.scrollTop = prevScroll;
        }
      };
      const syncPasteAnalysis = ({resetMode = false} = {}) => {
        const raw = ta.value || '';
        analyzedText = raw;
        wrap.dataset.hasText = raw.trim() ? '1' : '0';
        if (!raw.trim()) {
          analysis = null;
          activeMode = 'all';
          userPickedMode = null;
          selectedIdx = new Set();
          previewOpen = false;
          filterBox.hidden = true;
          previewBox.hidden = true;
          updateGoTip();
          return;
        }
        analysis = parsePastedVocab(raw);
        if (resetMode || !analysis.hasMarks) {
          userPickedMode = null;
          activeMode = analysis.defaultMode;
        } else if (userPickedMode && modeIsAvailable(analysis, userPickedMode)) {
          activeMode = userPickedMode;
        } else {
          activeMode = analysis.defaultMode;
        }
        selectedIdx = new Set(indicesForMode(analysis, activeMode === 'custom' ? analysis.defaultMode : activeMode));
        if (!analysis.hasMarks) previewOpen = false;
        paintFilterUi();
      };

      const go = iconBtn('pri vq-paste-add', SVG_ICON.plus, async () => {
        const rawText = ta.value.trim();
        if (!rawText) { ta.focus(); return; }
        if (analyzedText !== ta.value) syncPasteAnalysis();
        if (!analysis || !analysis.items.length) { flash('没有识别到可加入的单词', true); ta.focus(); return; }
        const chosen = analysis.hasMarks
          ? analysis.items.filter((_, idx) => selectedIdx.has(idx)).map(x => x.item)
          : analysis.items.map(x => x.item);
        if (!chosen.length) { flash('请至少勾选 1 个单词', true); return; }
        const hadMarks = analysis.hasMarks;
        const usedMode = activeMode;
        go.disabled = true;
        try {
          const base = isLegacyDone ? [] : items;
          const {parsedCount, next, capped} = await parseLinesIntoItems(rawText, base, {replaceAll: false, preParsed: chosen});
          if (!parsedCount) { flash('没有识别到可加入的单词', true); ta.focus(); return; }
          const addedCount = Math.max(0, next.length - base.length);
          if (capped) flash('单份抽背清单最多 ' + MAX_QUIZ_ITEMS + ' 项，已截取前 ' + MAX_QUIZ_ITEMS + ' 项', true);
          else if (hadMarks) {
            if (!addedCount) flash('所选 ' + chosen.length + ' 项已在当前清单中');
            else if (usedMode === 'wrong') flash('已加入 ' + addedCount + ' 项错词');
            else if (usedMode === 'wrong_unmarked') flash('已加入 ' + addedCount + ' 项（错词+未标）');
            else if (usedMode === 'unmarked') flash('已加入 ' + addedCount + ' 项未标词');
            else if (usedMode === 'custom') flash('已加入 ' + addedCount + ' 项所选词');
            else flash('已加入全部 ' + addedCount + ' 项');
          }
          items.splice(0, items.length, ...next);
          freshSet.add(suppCacheKey);
          if (phase === '错词') wrongPanelOpen.set(wrongPanelKey, true);
          ta.value = '';
          syncPasteAnalysis({resetMode: true});
          await keep();
        } catch (e) { flash('加入失败：' + (e.message || e), true); }
        finally { go.disabled = false; }
      }, '加入', tipText);

      ta.addEventListener('paste', () => {
        const allSel = !ta.value.trim() || (ta.selectionStart === 0 && ta.selectionEnd === ta.value.length);
        if (allSel) { userPickedMode = null; previewOpen = false; }
      });
      ta.oninput = () => syncPasteAnalysis();

      add.append(ta, go);
      wrap.append(add, filterBox);
      return wrap;
    };
    if (phase === '补充') {
      vq.append(buildPasteBox('粘贴单词，一行一个', '加入补充清单', legacyDoneSupp, freshSuppLists));
    }
    if (phase === '错词') {
      wrongPanelEl = make('div', 'vq-wrong-panel');
      wrongPanelEl.hidden = !isWrongPanelOpen;
      const wrongBar = make('div', 'vq-wrong-bar');
      const yestDay = addDays(day, -1);
      const applyQuickWrong = async (entries, emptyMsg, okLabel) => {
        if (!entries.length) { flash(emptyMsg, true); return; }
        const base = legacyDoneWrong ? [] : items.map(x => ({...x}));
        const have = new Set(base.map(x => entryKey(x)));
        let added = 0, capped = false;
        for (const e of entries) {
          const k = entryKey(e);
          if (!k || have.has(k)) continue;
          if (base.length >= MAX_QUIZ_ITEMS) { capped = true; break; }
          have.add(k);
          const clone = {...e};
          delete clone._reasons;
          delete clone._sessionDay;
          base.push(clone);
          added++;
        }
        if (!added) { flash(okLabel + '已在当前待抽清单中'); return; }
        try { await materializeItems(base); } catch {}
        if (capped) flash('单份抽背清单最多 ' + MAX_QUIZ_ITEMS + ' 项，已截取前 ' + MAX_QUIZ_ITEMS + ' 项', true);
        items.splice(0, items.length, ...base);
        freshWrongLists.add(suppCacheKey);
        wrongPanelOpen.set(wrongPanelKey, true);
        flash('已载入' + okLabel + ' ' + added + ' 项');
        await keep();
      };
      const yestBtn = make('button', 'vq-wrong-pill'); yestBtn.type = 'button';
      yestBtn.append(make('span', '', '昨天'));
      yestBtn.dataset.tip = '一键载入昨天（' + md(yestDay) + '）抽背答错的单词';
      yestBtn.title = yestBtn.dataset.tip;
      const lastBtn = make('button', 'vq-wrong-pill'); lastBtn.type = 'button';
      lastBtn.hidden = true;
      const weekBtn = make('button', 'vq-wrong-pill'); weekBtn.type = 'button';
      weekBtn.append(make('span', '', '近7天'));
      weekBtn.dataset.tip = '一键载入近 7 天抽背答错的单词';
      weekBtn.title = weekBtn.dataset.tip;
      const todayWrongBtn = make('button', 'vq-wrong-pill'); todayWrongBtn.type = 'button';
      todayWrongBtn.hidden = true;
      const pickMoreBtn = iconBtn('vq-wrong-pill pick-more', SVG_ICON.pick, () => {
        const baseItems = legacyDoneWrong ? [] : items;
        openWrongPicker(student, learners, day, baseItems, nextItems => {
          items.splice(0, items.length, ...nextItems);
          if (items.length) { freshWrongLists.add(suppCacheKey); wrongPanelOpen.set(wrongPanelKey, true); }
          else { freshWrongLists.delete(suppCacheKey); wrongPanelOpen.delete(wrongPanelKey); }
          void keep();
        });
      }, '挑选历史错词', '按日期或场次勾选、框选历史错词');
      wrongBar.append(yestBtn, lastBtn, weekBtn, todayWrongBtn, pickMoreBtn);
      wrongPanelEl.append(wrongBar);
      void (async () => {
        const hist = await fetchStudentWrongHistory(student, learners, day);
        if (staleDay() || !wrongBar.isConnected) return;
        if (hist.yesterdayItems.length) {
          yestBtn.append(make('span', 'cnt', String(hist.yesterdayItems.length)));
        }
        yestBtn.onclick = () => applyQuickWrong(hist.yesterdayItems, '昨天（' + md(yestDay) + '）暂无错词记录，可点「上次」或右上挑选按钮', '昨天错词');
        if (hist.lastPastDay && hist.lastPastDay !== yestDay && hist.lastPastItems.length) {
          lastBtn.textContent = '';
          lastBtn.append(make('span', '', '上次 ' + md(hist.lastPastDay)), make('span', 'cnt', String(hist.lastPastItems.length)));
          lastBtn.dataset.tip = '一键载入最近一次（' + md(hist.lastPastDay) + '）抽背错词';
          lastBtn.title = lastBtn.dataset.tip;
          lastBtn.hidden = false;
          lastBtn.onclick = () => applyQuickWrong(hist.lastPastItems, '暂无上次错词记录', md(hist.lastPastDay) + ' 错词');
        }
        if (hist.weekItems.length) {
          weekBtn.append(make('span', 'cnt', String(hist.weekItems.length)));
        }
        weekBtn.onclick = () => applyQuickWrong(hist.weekItems, '近 7 天暂无抽背错词记录，可点挑选按钮查看词库错词', '近7天错词');
        if (hist.todayItems.length) {
          todayWrongBtn.textContent = '';
          todayWrongBtn.append(make('span', '', '今日'), make('span', 'cnt', String(hist.todayItems.length)));
          todayWrongBtn.dataset.tip = '载入今天已完成抽背中答错的单词';
          todayWrongBtn.title = todayWrongBtn.dataset.tip;
          todayWrongBtn.hidden = false;
          todayWrongBtn.onclick = () => applyQuickWrong(hist.todayItems, '今日暂无错词', '今日错词');
        }
      })();
      if (!yestBtn.onclick) {
        yestBtn.onclick = async () => {
          const hist = await fetchStudentWrongHistory(student, learners, day);
          await applyQuickWrong(hist.yesterdayItems, '昨天（' + md(yestDay) + '）暂无错词记录，可点「上次」或右上挑选按钮', '昨天错词');
        };
        weekBtn.onclick = async () => {
          const hist = await fetchStudentWrongHistory(student, learners, day);
          await applyQuickWrong(hist.weekItems, '近 7 天暂无抽背错词记录，可点挑选按钮查看词库错词', '近7天错词');
        };
      }
      if (hasPendingWrong && items.length) {
        const editor = make('div', 'vq-wrong-editor');
        let batchMode = false;
        const paintEditor = () => {
          editor.textContent = '';
          const head = make('div', 'vq-wrong-head');
          head.append(make('span', '', '错词清单 · ' + items.length + ' 项'));
          const headBtns = make('div', 'vq-wrong-head-btns');
          const modeBtn = btn('vq-wrong-mode-btn', batchMode ? '返回列表' : '批量编辑', () => { batchMode = !batchMode; paintEditor(); }, undefined, batchMode ? '切换回逐词列表视图' : '以多行文本批量编辑、增删错词');
          headBtns.append(modeBtn);
          head.append(headBtns);
          editor.append(head);
          if (batchMode) {
            const batchWrap = make('div', 'vq-wrong-batch');
            const bta = make('textarea');
            bta.value = items.map(it => [it.word, (it.pos ? normPos(it.pos) + '.' : '') + (it.meaning || '')].filter(Boolean).join(' ')).join('\n');
            bta.setAttribute('aria-label', '批量编辑错词清单');
            const foot = make('div', 'vq-wrong-batch-foot');
            foot.append(make('span', '', '每行一词，删行即移除'));
            const actRight = make('div', 'vq-wrong-head-btns');
            const cancelB = btn('vq-wrong-mode-btn', '取消', () => { batchMode = false; paintEditor(); });
            const saveB = btn('vq-wrong-mode-btn pri', '保存修改', async () => {
              const raw = bta.value.trim();
              saveB.disabled = true;
              try {
                if (!raw) {
                  items.splice(0);
                  freshWrongLists.delete(suppCacheKey);
                  wrongPanelOpen.delete(wrongPanelKey);
                  await keep();
                  return;
                }
                const {parsedCount, next, capped} = await parseLinesIntoItems(raw, items, {replaceAll: true});
                if (!parsedCount) { flash('未识别到有效单词行', true); saveB.disabled = false; return; }
                if (capped) flash('单份抽背清单最多 ' + MAX_QUIZ_ITEMS + ' 项，已截取前 ' + MAX_QUIZ_ITEMS + ' 项', true);
                items.splice(0, items.length, ...next);
                freshWrongLists.add(suppCacheKey);
                wrongPanelOpen.set(wrongPanelKey, true);
                await keep();
              } catch (e) { flash('保存失败：' + (e.message || e), true); saveB.disabled = false; }
            });
            actRight.append(cancelB, saveB);
            foot.append(actRight);
            batchWrap.append(bta, foot);
            editor.append(batchWrap);
            requestAnimationFrame(() => bta.focus());
            return;
          }
          const listEl = make('div', 'vq-wrong-list');
          items.forEach((it, idx) => {
            const row = make('div', 'vq-wrong-row');
            row.append(make('span', 'vq-wrong-idx', String(idx + 1)));
            const main = make('div', 'vq-wrong-main');
            main.append(make('b', '', it.word));
            const np = normPos(it.pos);
            if (np) main.append(make('span', 'pos', np + '.'));
            if (it.meaning) main.append(make('span', 'm', it.meaning));
            const acts = make('div', 'vq-wrong-row-acts');
            const openInline = () => {
              if (row.querySelector('.vq-wrong-inline')) return;
              main.hidden = true; acts.hidden = true;
              const inline = make('div', 'vq-wrong-inline');
              const wIn = make('input', 'w-in'); wIn.type = 'text'; wIn.value = it.word || ''; wIn.placeholder = '英文';
              const pIn = make('input', 'p-in'); pIn.type = 'text'; pIn.value = normPos(it.pos); pIn.placeholder = '词性';
              const mIn = make('input', 'm-in'); mIn.type = 'text'; mIn.value = it.meaning || ''; mIn.placeholder = '中文释义';
              const applyRow = async () => {
                const nw = capWord(wIn.value.trim());
                if (!nw) { flash('单词不能为空', true); wIn.focus(); return; }
                it.word = nw;
                it.pos = normPos(pIn.value);
                it.meaning = mIn.value.trim();
                freshWrongLists.add(suppCacheKey);
                wrongPanelOpen.set(wrongPanelKey, true);
                await keep();
              };
              const okB = btn('vq-wrong-mode-btn pri', '保存', applyRow);
              const noB = btn('vq-wrong-mode-btn', '取消', () => { inline.remove(); main.hidden = false; acts.hidden = false; });
              inline.onkeydown = ev => {
                if (ev.key === 'Enter') { ev.preventDefault(); void applyRow(); }
                else if (ev.key === 'Escape') { ev.preventDefault(); noB.click(); }
              };
              inline.append(wIn, pIn, mIn, okB, noB);
              row.append(inline);
              wIn.focus();
            };
            main.style.cursor = 'pointer';
            main.title = '点击编辑该词';
            main.onclick = openInline;
            acts.append(
              iconBtn('vq-w-edit', SVG_ICON.edit, openInline, '编辑', '修改该词'),
              iconBtn('danger vq-w-del', SVG_ICON.close, async () => {
                items.splice(idx, 1);
                if (!items.length) { freshWrongLists.delete(suppCacheKey); wrongPanelOpen.delete(wrongPanelKey); }
                else wrongPanelOpen.set(wrongPanelKey, true);
                await keep();
              }, '移除', '从本次错词清单移除')
            );
            row.append(main, acts);
            listEl.append(row);
          });
          editor.append(listEl);
        };
        paintEditor();
        wrongPanelEl.append(editor);
      }
      wrongPanelEl.append(buildPasteBox('补充错词，一行一个', '加入错词清单', legacyDoneWrong, freshWrongLists));
    }
    const renderDoneRow = (res, labelText, fallbackItems, doneOpts = {}) => {
      const batchItems = res.payload?.items || fallbackItems || [];
      const marks = res.payload?.marks || [], right = marks.filter(m => m.result === 'right').length, wrong = marks.filter(m => m.result === 'wrong').length, unmarked = Math.max(0, batchItems.length - marks.length);
      const wrongItems = wrongItemsOf(res, fallbackItems);
      const row = make('div', 'vq-ready vq-done');
      if (doneOpts.batchKey) row.dataset.batchKey = doneOpts.batchKey;
      const tally = make('span', 'vq-tally'); tally.append(make('span', 'ok', '对 ' + right), make('span', 'bad', '错 ' + wrong)); if (unmarked > 0) tally.append(make('span', '', '未标 ' + unmarked));
      const info = make('div', 'vq-result-info'), rowActions = make('div', 'vq-result-actions');
      const doneLabelEl = make('span', 'vq-label', labelText);
      if (doneOpts.tooltip) {
        doneLabelEl.dataset.tip = doneOpts.tooltip;
        doneLabelEl.title = doneOpts.tooltip;
      }
      info.append(make('span', 'vq-done-mark', '✓ 已完成'), doneLabelEl, tally);
      if (wrongItems.length) {
        rowActions.append(iconBtn('vq-retry-wrong', SVG_ICON.retryWrong, () => startQuiz(student, phase, JSON.parse(JSON.stringify(wrongItems)), redraw, {reQuiz: true}), '重抽错词', '重抽错词'));
      }
      const keepPendingDraft = Boolean(doneOpts.keepDraft) || (phase === '补充' && (draft || hasPendingSupp)) || (phase === '错词' && (draft || hasPendingWrong));
      const againOpts = {
        ...(keepPendingDraft ? {keepDraft: true} : {}),
        ...(doneOpts.batchKey ? {batchKey: doneOpts.batchKey} : {}),
        ...(doneOpts.partialGroup ? {partialGroup: true} : {}),
      };
      rowActions.append(
        iconBtn('vq-again', SVG_ICON.again, () => startQuiz(student, phase, JSON.parse(JSON.stringify(batchItems)), redraw, againOpts), '再抽一次', '再抽一次'),
        iconBtn('vq-view', SVG_ICON.view, () => showResult(res), '查看', '查看结果'),
        ...(typeof globalThis.wayonVocabShare?.shareList === 'function' && batchItems.length ? [(() => {
          const sb = iconBtn('vq-share-done', SVG_ICON.shareLink, () => invokeVocabShare(batchItems, {
            phase: res?.payload?.phase || phase,
            day: res?.payload?.day || day,
            subject: res?.payload?.course || '',
            lesson_no: res?.payload?.course_no ?? null,
          }, sb), '生成发音链接', '生成发音链接');
          return sb;
        })()] : []),
        iconBtn('pri vq-copy-res', SVG_ICON.copy, async () => { const ok = await copyPlain(resultText(res.payload)); if (ok) flash('已复制'); else showResult(res); }, '复制结果', '复制结果')
      );
      row.append(info, rowActions);
      return row;
    };
    const renderReadyRow = async (rowOpts = {}) => {
      const rowItems = Array.isArray(rowOpts.rowItems) ? rowOpts.rowItems : items;
      const rowDraft = 'rowDraft' in rowOpts ? rowOpts.rowDraft : draft;
      const rowDraftKey = 'rowDraftKey' in rowOpts ? rowOpts.rowDraftKey : localKey;
      const rowBatchKey = rowOpts.batchKey || '';
      const removeGroup = rowOpts.removeGroup || null;
      const sourceItems = rowDraft?.payload?.items?.length ? rowDraft.payload.items : rowItems;
      const ready = make('div', 'vq-ready');
      if (rowBatchKey) ready.dataset.batchKey = rowBatchKey;
      const draftLessons = rowDraft?.payload?.course_lessons;
      const draftExtraLs = rowDraft && phase === '补充' ? extraCourseLessons(sourceItems, phase, draftLessons) : [];
      const draftTitle = rowOpts.rowLabel || (draftExtraLs.length > 1
        ? formatLessonsTitle(draftExtraLs)
        : (draftExtraLs.length === 1
          ? lessonTag(draftExtraLs[0])
          : (Array.isArray(draftLessons) && draftLessons.length >= 2
            ? formatLessonsTitle(draftLessons)
            : formatShortLessonLabel(rowDraft?.payload?.course || phase, rowDraft?.payload?.course_no, rowDraft?.payload?.lesson_date))));
      const pendingLabel = rowDraft
        ? '已暂存 · ' + draftTitle
        : (rowOpts.rowLabel
          ? rowOpts.rowLabel
          : (phase === '补充' && suppCompleted.length && !extraCourseLessons(rowItems, phase).length
            ? '补充 #' + (suppCompleted.length + 1)
            : phase === '错词' && wrongCompleted.length
              ? '错词复抽 #' + (wrongCompleted.length + 1)
              : displayListLabel(rowItems, phase)));
      const labelEl = make('span', phase === '错词' ? 'vq-label vq-label-toggle' : 'vq-label', pendingLabel);
      const countEl = make('span', phase === '错词' ? 'vq-n vq-n-toggle' : 'vq-n', sourceItems.length + ' 项');
      if (phase === '错词') {
        labelEl.setAttribute('role', 'button');
        labelEl.tabIndex = 0;
        labelEl.onclick = toggleWrongPanel;
        labelEl.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleWrongPanel(); } };
        countEl.onclick = toggleWrongPanel;
        wrongReadyLabelEl = labelEl;
        wrongReadyCountEl = countEl;
        syncWrongPanelUi();
      } else {
        const labelTip = rowOpts.rowTooltip || displayListTooltip(sourceItems, phase, rowOpts.rowLesson || null);
        if (labelTip) {
          labelEl.dataset.tip = labelTip;
          labelEl.title = labelTip;
        }
      }
      ready.append(labelEl, countEl);
      if (rowDraft && rowItems.length) {
        ready.append(iconBtn('danger vq-clear vq-drop-draft', SVG_ICON.dropDraft, async () => {
          if (confirm('放弃这次暂存进度？（已选词单保留）')) { await retireDraft(rowDraftKey); redraw(); }
        }, '放弃暂存', '放弃暂存'));
      }
      const isTableImg = isTableImageVocabRows(sourceItems);
      const copyTip = isTableImg ? '复制表格图（可直接粘贴发微信）' : '复制词单';
      const copyBtn = iconBtn('vq-copy', SVG_ICON.copy, null, copyTip, copyTip);
      let copyResetTimer = 0;
      copyBtn.onclick = async () => {
        if (!sourceItems.length) { flash('当前清单没有可复制的单词', true); return; }
        const tableImg = isTableImageVocabRows(sourceItems);
        let ok = false, fallbackText = '';
        if (tableImg) {
          const tblLabel = rowOpts.rowLabel || displayListLabel(sourceItems, phase);
          ok = await copySatTableImage(sourceItems, vocabTableImageOpts(displayStudent(student) + ' · ' + tblLabel, sourceItems.length));
          fallbackText = satTableTsv(sourceItems);
        } else {
          const text = selectedListCopyText(student, phase, sourceItems, day);
          if (!text) { flash('当前清单没有可复制的单词', true); return; }
          fallbackText = text;
          ok = await copyPlain(text);
        }
        if (ok) {
          if (!tableImg) flash('已复制 ' + sourceItems.length + ' 项');
          copyBtn.innerHTML = SVG_ICON.check;
          copyBtn.dataset.copied = '1';
          clearTimeout(copyResetTimer);
          copyResetTimer = setTimeout(() => { if (copyBtn.isConnected) copyBtn.innerHTML = SVG_ICON.copy; delete copyBtn.dataset.copied; }, 1200);
          return;
        }
        const pop = overlay('复制词单 · ' + displayStudent(student));
        pop.body.append(make('pre', 'fb-body', fallbackText));
        pop.foot.append(btn('fb-btn', '关闭', pop.close));
      };
      const shareBtn = typeof globalThis.wayonVocabShare?.shareList === 'function'
        ? iconBtn('vq-share', SVG_ICON.shareLink, () => invokeVocabShare(sourceItems, shareOptsForList(sourceItems, phase, day), shareBtn), '生成发音链接', '生成发音链接')
        : null;
      const clearTip = removeGroup ? ('移除「' + removeGroup.tag + '」') : '清空';
      const clearBtn = iconBtn('danger vq-clear', SVG_ICON.trash, async () => {
        if (removeGroup) {
          const msg = rowDraft
            ? ('移除「' + removeGroup.tag + '」并放弃暂存？')
            : ('移除「' + removeGroup.tag + '」（' + rowItems.length + ' 项）？');
          if (!confirm(msg)) return;
          if (rowDraftKey) await retireDraft(rowDraftKey);
          const removeSet = new Set(rowItems);
          const remaining = items.filter(it => !removeSet.has(it));
          items.splice(0, items.length, ...remaining);
          await keep();
          return;
        }
        const msg = rowDraft ? '清空词单并放弃暂存？' : '清空词单？';
        if (confirm(msg)) {
          await retireDraft(rowDraftKey);
          freshSuppLists.delete(suppCacheKey);
          freshWrongLists.delete(suppCacheKey);
          if (phase === '错词') wrongPanelOpen.delete(wrongPanelKey);
          if (items.length) { items.splice(0); await keep(); } else redraw();
        }
      }, clearTip, removeGroup ? ('移除「' + removeGroup.tag + '」') : '清空词单');
      const startLabel = (draft => { const startLabel = draft ? '继续抽背' : '开始抽背'; return startLabel; })(rowDraft);
      const startOpts = {
        ...(rowBatchKey ? {batchKey: rowBatchKey} : {}),
        ...(rowOpts.partialGroup ? {partialGroup: true} : {}),
      };
      const startBtn = iconBtn('pri vq-start', SVG_ICON.play, () => startQuiz(student, phase, rowBatchKey ? rowItems.slice() : items, redraw, startOpts), startLabel, startLabel);
      startBtn.title = startLabel;
      ready.append(copyBtn, ...(shareBtn ? [shareBtn] : []), clearBtn, startBtn);
      vq.append(ready);
      if (rowDraft) {
        const pendingKey = 'snapshot:' + activeOwner + ':' + rowDraft.id, backup = await localRecord(pendingKey);
        if (staleDay() || !ready.isConnected) return;
        const status = make('span', 'fb-meta', backup?.status === 'backed_up' ? '暂存已备份' : '暂存已存本机 · 待备份');
        backupListeners.set(pendingKey, value => { if (!status.isConnected) return false; status.textContent = value; });
        ready.append(status);
      }
    };
    if (phase === '补充') {
      const suppGroups = !draft ? (splitGroupsByPhase['补充'] || []) : [];
      if (hasPendingSupp && suppGroups.length >= 2) {
        for (const g of suppGroups) {
          const gDraftKey = activeOwner ? draftKey(activeOwner, day, student, '补充', g.key) : null;
          const gDraft = groupDraftMap.get('补充|' + g.key) || null;
          const gLabel = g.key === 'pasted' && suppCompleted.length ? ('补充 #' + (suppCompleted.length + 1)) : g.tag;
          const gTip = g.lesson ? displayListTooltip(g.items, '补充', g.lesson) : '';
          await renderReadyRow({
            rowItems: g.items,
            rowLabel: gLabel,
            rowLesson: g.lesson,
            rowTooltip: gTip,
            rowDraft: gDraft,
            rowDraftKey: gDraftKey,
            batchKey: g.key,
            removeGroup: g,
            partialGroup: suppGroups.length > 1,
          });
        }
      } else if (hasPendingSupp) {
        await renderReadyRow();
      }
      for (let i = suppCompleted.length - 1; i >= 0; i--) {
        const res = suppCompleted[i], resItems = res.payload?.items || [], cnt = resItems.length;
        const resLessons = extraCourseLessons(resItems, '补充', res.payload?.course_lessons);
        const doneName = resLessons.length > 1
          ? formatLessonsTitle(resLessons)
          : (resLessons.length === 1 ? lessonTag(resLessons[0]) : ('补充 #' + (i + 1)));
        const doneTip = resLessons.length ? displayListTooltip(resItems, '补充', resLessons.length === 1 ? resLessons[0] : null) : '';
        const row = renderDoneRow(res, doneName + ' · ' + cnt + ' 项', resItems, doneTip ? {tooltip: doneTip} : {});
        vq.append(row);
      }
    } else if (phase === '错词') {
      if (hasPendingWrong) await renderReadyRow();
      if (wrongPanelEl) vq.append(wrongPanelEl);
      for (let i = wrongCompleted.length - 1; i >= 0; i--) {
        const res = wrongCompleted[i], cnt = (res.payload?.items || []).length;
        const row = renderDoneRow(res, '错词 #' + (i + 1) + ' · ' + cnt + ' 项', res.payload?.items || []);
        vq.append(row);
      }
    } else if (curSplit?.split) {
      for (const g of curSplit.groups) {
        const gDraftKey = activeOwner ? draftKey(activeOwner, day, student, phase, g.key) : null;
        const gTip = displayListTooltip(g.items, phase, g.lesson);
        if (g.done && !g.draft) {
          vq.append(renderDoneRow(g.done, g.tag, g.items, {
            batchKey: g.key,
            partialGroup: curSplit.pendingGroups > 0,
            tooltip: gTip,
          }));
        } else {
          await renderReadyRow({
            rowItems: g.items,
            rowLabel: g.tag,
            rowLesson: g.lesson,
            rowTooltip: gTip,
            rowDraft: g.draft,
            rowDraftKey: gDraftKey,
            batchKey: g.key,
            removeGroup: g,
            partialGroup: curSplit.pendingGroups > 1,
          });
        }
      }
    } else if (doneNow && !draft) {
      const row = renderDoneRow(finished, displayListLabel(items, phase), items, {
        tooltip: displayListTooltip(items, phase),
      });
      vq.append(row);
    } else if (items.length || draft) {
      await renderReadyRow();
    }
  }
  const selectedListCopyText = (student, phase, sourceItems, day) => {
    const copyDay = day || curDay();
    const inCourseExtra = extraCourseLessons(sourceItems, phase).length > 0;
    const dateSuffix = phase === '补充' && !inCourseExtra && copyDay ? ' ' + md(copyDay) : '';
    return wordsCopyText('【' + displayStudent(student) + '】' + listLabel(sourceItems, phase) + dateSuffix, sourceItems, {groupByLesson: !isMultiBatchPhase(phase) || inCourseExtra, phase});
  };
  function displayListLabel(items, phase) {
    if (phase === '错词') return '错词复抽';
    if (phase === '补充') {
      const extraLs = extraCourseLessons(items, phase);
      if (extraLs.length > 1) return formatLessonsTitle(extraLs);
      if (extraLs.length === 1) return lessonTag(extraLs[0]);
      return '补充单词';
    }
    const lessons = resolveLessons(items, {phase});
    if (lessons.length > 1) return formatLessonsTitle(lessons);
    if (lessons.length === 1) return lessonTag(lessons[0]);
    const counts = new Map(); (items || []).forEach(it => { if (it?.lesson_id) counts.set(it.lesson_id, (counts.get(it.lesson_id) || 0) + 1); });
    const main = [...counts.entries()].sort((a, b) => b[1] - a[1])[0], l = main && (index || []).find(x => x.id === main[0]);
    if (!l) return phase === '补充' ? '补充单词' : phase + '单词';
    return formatShortLessonLabel(l.subject, lessonNo(l.title), l.lesson_date);
  }
  function displayListTooltip(items, phase, lessonHint = null) {
    if (phase === '错词') return '';
    if (phase === '补充' && !lessonHint && !extraCourseLessons(items, phase).length) return '';
    const lessons = lessonHint ? [lessonHint] : resolveLessons(items, {phase});
    if (!lessons.length) return '';
    const fmtOne = l => {
      const full = l?.lesson_id ? (index || []).find(x => x.id === l.lesson_id) : null;
      const date = full?.lesson_date || l?.lesson_date || '';
      const shortTag = lessonTag(l);
      const title = String(full?.title || '').trim();
      const code = String(full?.lesson_code || '').trim();
      const parts = [];
      if (date) parts.push(date);
      if (title && title !== shortTag) parts.push(title);
      else if (shortTag) parts.push(shortTag);
      if (code && !parts.includes(code)) parts.push(code);
      return parts.join(' · ');
    };
    if (lessons.length === 1) {
      const base = fmtOne(lessons[0]);
      const cnt = Array.isArray(items) ? items.length : 0;
      return base ? (cnt ? base + ' · ' + cnt + ' 项' : base) : '';
    }
    return lessons.map(fmtOne).filter(Boolean).join(' / ');
  }
  function listLabel(items, phase) {
    if (phase === '错词') return '错词复抽';
    if (phase === '补充' && !extraCourseLessons(items, phase).length) return '补充单词';
    const lessons = resolveLessons(items, {phase});
    if (lessons.length > 1) return formatLessonsTitle(lessons);
    const counts = new Map(); items.forEach(it => { if (it.lesson_id) counts.set(it.lesson_id, (counts.get(it.lesson_id) || 0) + 1); });
    const main = [...counts.entries()].sort((a, b) => b[1] - a[1])[0], l = main && (index || []).find(x => x.id === main[0]);
    if (!l) return phase === '补充' ? '补充单词' : phase + '单词';
    const no = lessonNo(l.title);
    return (l.lesson_date || '').replace(/-/g, '') + '-' + subjectOf(l.subject) + (no ? 'L' + no : '');
  }
  const fromRow = (r, from) => ({vocab_id: r._pending ? null : (r.vocab_id || r.id), learner: r.learner, word: r.word, meaning: String(r.meaning || '').replace(/\s*[⭕◯○]\uFE0F?\s*$/u, '') /* a teacher's ⭕ is a mark, not meaning */, pos: r.pos || '', extra: r.extra || '', wrong: (r.wrong_count || 0) > 0, lesson_id: from || r.lesson_id || null, lesson_date: r.lesson_date || null, subject: r.subject || '', ...(r._pending ? {_pending: true} : {})});
  // Today's course for this student, from the published schedule (e.g. "阅读").
  const todaysCourse = student => { try { const target = displayStudent(student); const r = quizRows([]).find(x => displayStudent(x[0]) === target); return r ? r[2] || '' : ''; } catch { return ''; } };
  // The previous lesson's own word list first, then words answered wrong, then words due for review.
  async function recommend(lib, learners, day, course, limit = 20) {
    const before = (index || []).filter(l => learners.includes(l.learner) && l.lesson_date && l.lesson_date < day).sort((a, b) => b.lesson_date.localeCompare(a.lesson_date));
    const want = course ? subjectOf(course) : '';
    const prev = (want && before.find(l => subjectOf(l.subject) === want)) || before[0];   // the last lesson of today's subject first
    const last = prev ? await rowsForLesson(prev, lib) : [];
    const seen = new Set(last.map(r => r.id)), seenWords = new Set(last.map(r => wordKey(r.word)));
    const rest = lib.filter(r => !seen.has(r.id) && !seenWords.has(wordKey(r.word)) && (r.last_result === 'wrong' || (r.due_date && r.due_date <= day)))
      .sort((a, b) => (a.last_result === 'wrong' ? 0 : 1) - (b.last_result === 'wrong' ? 0 : 1) || (b.wrong_count || 0) - (a.wrong_count || 0));
    return [...last.map(r => ({...r, _from: prev.id})), ...rest].slice(0, Math.max(limit, last.length));
  }
  function editItem(it, done, listCtx) {
    const o = overlay('修改单词'), word = make('input'), pos = make('input'), meaning = make('input');
    [word, pos, meaning].forEach(i => { i.type = 'text'; i.className = 'fb-search'; i.style.width = '100%'; i.style.marginBottom = '8px'; });
    word.value = it.word; pos.value = normPos(it.pos); meaning.value = it.meaning || '';
    const lesson = it.lesson_id && (index || []).find(l => l.id === it.lesson_id);
    o.body.append(make('div', 'fb-meta', '单词'), word, make('div', 'fb-meta', '词性'), pos, make('div', 'fb-meta', '中文'), meaning);
    const save = btn('fb-btn pri', '保存', async () => {
      const beforeWord = it.word;
      const beforeKey = entryKey(it);
      const patch = {word: capWord(word.value.trim() || it.word), pos: normPos(pos.value), meaning: meaning.value.trim()};
      save.disabled = true;
      try {
        let saved = false;
        const targetLesson = lesson || (it.lesson_id && (await lessonIndex().catch(() => [])).find(l => l.id === it.lesson_id));
        if (targetLesson) {
          const ws = await lessonWords(targetLesson.id);
          let i = ws.findIndex(w => entryKey(w) === beforeKey);
          if (i < 0) i = ws.findIndex(w => wordKey(w.word) === wordKey(beforeWord));
          if (i >= 0) { await editLessonWord(targetLesson, i, patch); saved = true; }
        }
        if (!saved && it.vocab_id) { await updateVocab(it.vocab_id, {...patch, pos: patch.pos || null}); if (it.learner) dropVocabCache(it.learner); }
      } catch (e) { flash('单词库未能更新：' + (e.message || e), true); save.disabled = false; return; }
      try {
        Object.assign(it, patch);
        if (listCtx?.day && listCtx?.student && ['课前', '课后', '补充', '错词'].includes(listCtx.phase)) {
          const cached = listCache.get(listCtx.day + '|' + listCtx.student)?.[listCtx.phase];
          if (Array.isArray(cached)) {
            const hit = cached.find(x => x === it || entryKey(x) === beforeKey) || cached.find(x => (it.vocab_id && x.vocab_id === it.vocab_id) || wordKey(x.word) === wordKey(beforeWord));
            if (hit) {
              if (hit !== it) Object.assign(hit, patch);
              saveList(listCtx.day, listCtx.student, listCtx.phase);
            }
          }
        }
        o.close(); done(); flash('已保存修改');
      } catch (e) { flash('保存失败：' + (e.message || e), true); save.disabled = false; }
    }), close = btn('fb-btn', '取消', () => o.close());
    o.foot.append(close, save);
    o.body.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); save.click(); } };
    word.focus();
  }
  async function fetchStudentWrongHistory(student, learners, day) {
    const cacheKey = day + '|' + student;
    const cached = wrongSourceCache.get(cacheKey);
    if (cached && Date.now() - cached.at < 25000) return cached.data;
    const owner = activeOwner || (mode === 'preview' ? 'preview' : null);
    let lib = [];
    try {
      await lessonIndex();
      const targetLearners = learners?.length ? learners : learnersFor(student, allLearners());
      if (targetLearners.length) lib = await vocabFor(targetLearners);
    } catch {}
    const byWord = new Map(lib.map(r => [wordKey(r.word), r]));
    const localRows = await allLocalCompletedSessions(owner, student);
    let cloudRows = [];
    if (mode === 'cloud') {
      try {
        const aliases = [...new Set([student, displayStudent(student), ...studentRawAliases(student)].filter(Boolean))];
        const minDay = addDays(day, -45);
        const {data, error} = await vocabDeadline(
          client().from('wayon_vocab_sessions')
            .select('id,session_id,day,student,phase,state,payload,created_at')
            .eq('state', 'completed')
            .lte('day', day)
            .gte('day', minDay)
            .in('student', aliases)
            .order('day', {ascending: false})
            .order('created_at', {ascending: false})
            .limit(120)
        );
        if (!error && Array.isArray(data)) cloudRows = data;
      } catch {}
    }
    const bySess = new Map();
    const putSess = r => {
      if (!r || r.state !== 'completed' || r.payload?.re_quiz) return;
      const sDay = r.day || r.payload?.day || '';
      if (!sDay || sDay > day) return;
      const k = sessionKey(r);
      if (!k) return;
      const prev = bySess.get(k);
      if (!prev || sessionTime(r) > sessionTime(prev)) bySess.set(k, r);
    };
    localRows.forEach(putSess);
    cloudRows.forEach(putSess);
    const sessions = [];
    const seenInSessions = new Set();
    const sortedSess = [...bySess.values()].sort((a, b) => {
      const da = a.day || a.payload?.day || '', db = b.day || b.payload?.day || '';
      if (da !== db) return db.localeCompare(da);
      return sessionTime(b).localeCompare(sessionTime(a));
    });
    for (const s of sortedSess) {
      const sDay = s.day || s.payload?.day || '';
      const sPhase = s.phase || s.payload?.phase || '抽背';
      const pItems = Array.isArray(s.payload?.items) ? s.payload.items : [];
      const pMarks = Array.isArray(s.payload?.marks) ? s.payload.marks : [];
      const wrongMarks = pMarks.filter(m => m && m.result === 'wrong' && Number.isInteger(m.index) && pItems[m.index]);
      if (!wrongMarks.length) continue;
      const entries = [];
      for (const m of wrongMarks) {
        const rawIt = pItems[m.index];
        const k = wordKey(rawIt?.word);
        if (!k) continue;
        seenInSessions.add(k);
        const hit = byWord.get(k);
        const base = hit ? fromRow(hit, rawIt.lesson_id || hit.lesson_id || null) : {
          vocab_id: rawIt.vocab_id || null,
          learner: rawIt.learner || learners?.[0] || student,
          word: capWord(rawIt.word),
          pos: rawIt.pos || '',
          meaning: rawIt.meaning || '',
          extra: rawIt.extra || '',
          wrong: true,
          lesson_id: rawIt.lesson_id || null,
          lesson_date: rawIt.lesson_date || null,
          subject: rawIt.subject || '',
        };
        entries.push({
          ...base,
          word: capWord(rawIt.word || base.word),
          pos: rawIt.pos || base.pos || '',
          meaning: rawIt.meaning || base.meaning || '',
          extra: rawIt.extra || base.extra || '',
          wrong: true,
          _reasons: normQuizReasons(m),
          _sessionDay: sDay,
        });
      }
      if (!entries.length) continue;
      const cTitle = s.payload?.course
        ? s.payload.course + (s.payload.course_no ? 'L' + s.payload.course_no : '')
        : sPhase;
      sessions.push({
        key: sessionKey(s),
        day: sDay,
        phase: sPhase,
        title: md(sDay) + ' · ' + sPhase + (cTitle && cTitle !== sPhase ? '（' + cTitle + '）' : ''),
        entries,
      });
    }
    const dedupEntries = list => {
      const seen = new Set(), out = [];
      for (const e of list) {
        const k = entryKey(e);
        if (!k || seen.has(k)) continue;
        seen.add(k);
        out.push(e);
      }
      return out;
    };
    const yesterday = addDays(day, -1);
    const weekStart = addDays(day, -7);
    const yesterdayItems = dedupEntries(sessions.filter(s => s.day === yesterday).flatMap(s => s.entries));
    const pastSessions = sessions.filter(s => s.day < day);
    const lastPastDay = pastSessions[0]?.day || '';
    const lastPastItems = lastPastDay ? dedupEntries(pastSessions.filter(s => s.day === lastPastDay).flatMap(s => s.entries)) : [];
    const weekItems = dedupEntries(pastSessions.filter(s => s.day >= weekStart).flatMap(s => s.entries));
    const todayItems = dedupEntries(sessions.filter(s => s.day === day).flatMap(s => s.entries));
    const libExtraEntries = lib
      .filter(r => ((r.wrong_count || 0) > 0 || r.last_result === 'wrong') && !seenInSessions.has(wordKey(r.word)))
      .sort((a, b) => (b.wrong_count || 0) - (a.wrong_count || 0) || String(b.lesson_date || '').localeCompare(String(a.lesson_date || '')))
      .map(r => ({...fromRow(r), wrong: true, _reasons: [], _sessionDay: r.lesson_date || ''}));
    const result = {sessions, yesterday, yesterdayItems, lastPastDay, lastPastItems, weekItems, todayItems, libExtraEntries};
    wrongSourceCache.set(cacheKey, {at: Date.now(), data: result});
    return result;
  }
  async function openWrongPicker(student, learners, day, items, done) {
    const o = overlay('挑选历史错词 · ' + displayStudent(student));
    o.body.append(make('div', 'vq-empty', '读取错词记录中…'));
    let hist;
    try { hist = await fetchStudentWrongHistory(student, learners, day); }
    catch (e) { o.body.textContent = '读取失败：' + (e.message || e); return; }
    o.body.textContent = '';
    const chosenByKey = new Map();
    for (const it of (items || [])) {
      const k = entryKey(it);
      if (k && !chosenByKey.has(k)) chosenByKey.set(k, {...it});
    }
    const allGroups = [
      ...hist.sessions,
      ...(hist.libExtraEntries.length ? [{key: '__lib_wrong__', day: '', phase: '词库', title: '词库累计错词（较早课次）', entries: hist.libExtraEntries}] : []),
    ];
    let scope = hist.yesterdayItems.length ? 'yesterday' : (hist.lastPastDay ? 'last' : (hist.weekItems.length ? 'week' : 'all'));
    const filterBar = make('div', 'vx-filters');
    const search = prepSearchInput(make('input'), '搜错词 / 释义 / 日期', '搜错词 / 释义 / 日期');
    search.className = 'fb-search'; search.style.width = '100%'; search.style.marginBottom = '8px';
    const listWrap = make('div');
    const countSpan = make('span', 'fb-meta');
    const recount = () => { countSpan.textContent = '已选 ' + chosenByKey.size + ' 项'; };
    const toCleanItem = e => {
      const clone = {...e};
      delete clone._reasons;
      delete clone._sessionDay;
      return clone;
    };
    bindDragWordSelect(listWrap, {
      rowSelector: '.vx-row',
      ignoreSelector: 'button, a, select, textarea, input:not([type="checkbox"])',
      getRowChecked: rowEl => Boolean(rowEl?.dataset?.wordKey && chosenByKey.has(rowEl.dataset.wordKey)),
      setRowChecked: (rowEl, on) => {
        const wk = rowEl?.dataset?.wordKey;
        const entry = rowEl?._wrongEntry;
        if (!wk || !entry) return;
        if (on) chosenByKey.set(wk, toCleanItem(entry));
        else chosenByKey.delete(wk);
        listWrap.querySelectorAll('.vx-row').forEach(r => {
          if (r.dataset?.wordKey === wk) {
            const cb = r.querySelector('input[type="checkbox"]');
            if (cb) cb.checked = on;
          }
        });
        rowEl.dispatchEvent?.(new Event('wordchange', {bubbles: true}));
      },
      getSelectedCount: () => chosenByKey.size,
      onFinish: () => { recount(); },
    });
    let lastClickedKey = null;
    const visibleGroups = () => {
      const weekStart = addDays(day, -7);
      if (scope === 'yesterday') return allGroups.filter(g => g.day === hist.yesterday);
      if (scope === 'last') return hist.lastPastDay ? allGroups.filter(g => g.day === hist.lastPastDay) : [];
      if (scope === 'week') return allGroups.filter(g => g.day && g.day < day && g.day >= weekStart);
      if (scope === 'today') return allGroups.filter(g => g.day === day);
      return allGroups;
    };
    const paint = () => {
      filterBar.textContent = '';
      listWrap.textContent = '';
      const mkScope = (id, text, cnt) => {
        const b = btn('fb-btn' + (scope === id ? ' on' : ''), cnt !== undefined ? (text + ' ' + cnt) : text, () => { scope = id; paint(); });
        filterBar.append(b);
      };
      mkScope('yesterday', '昨天', hist.yesterdayItems.length);
      if (hist.lastPastDay && hist.lastPastDay !== hist.yesterday) mkScope('last', '上次 ' + md(hist.lastPastDay), hist.lastPastItems.length);
      mkScope('week', '近7天', hist.weekItems.length);
      if (hist.todayItems.length) mkScope('today', '今日', hist.todayItems.length);
      const totalUnique = new Set(allGroups.flatMap(g => g.entries.map(e => entryKey(e)))).size;
      mkScope('all', '全部错词', totalUnique);
      const fullLibBtn = btn('fb-btn', '全词库选词…', () => {
        const bridge = [...chosenByKey.values()];
        o.close();
        openPicker(student, learners, bridge, () => done(bridge), {phase: '错词'});
      }, undefined, '打开完整课次/生词库挑选任意单词');
      fullLibBtn.style.marginLeft = 'auto';
      filterBar.append(fullLibBtn);
      const q = normSearch(search.value);
      const groups = visibleGroups();
      let shownCount = 0;
      groups.forEach((g, gi) => {
        const entries = q ? g.entries.filter(e => matchWordQuery(e, search.value) || normSearch(g.title).includes(q)) : g.entries;
        if (!entries.length) return;
        shownCount += entries.length;
        const box = make('details', 'fb-lesson');
        box.open = gi < 3 || Boolean(q) || scope !== 'all';
        const sum = make('summary');
        const gcb = make('input'); gcb.type = 'checkbox';
        const syncGroupCb = () => {
          const pickedN = entries.filter(e => chosenByKey.has(entryKey(e))).length;
          gcb.checked = entries.length > 0 && pickedN === entries.length;
          gcb.indeterminate = pickedN > 0 && pickedN < entries.length;
        };
        syncGroupCb();
        gcb.onclick = ev => ev.stopPropagation();
        gcb.onchange = () => {
          for (const e of entries) {
            const wk = entryKey(e);
            if (!wk) continue;
            if (gcb.checked) chosenByKey.set(wk, toCleanItem(e));
            else chosenByKey.delete(wk);
          }
          recount();
          paint();
        };
        sum.append(gcb, make('span', 'fb-lesson-title', g.title), make('span', 'fb-pill', '错 ' + entries.length));
        box.append(sum);
        const rowsWrap = make('div');
        entries.forEach(e => {
          const wk = entryKey(e);
          const row = make('label', 'vx-row');
          row.dataset.wordKey = wk;
          row._wrongEntry = e;
          const cb = make('input'); cb.type = 'checkbox'; cb.checked = chosenByKey.has(wk);
          cb.onclick = ev => {
            if (ev.shiftKey && lastClickedKey && lastClickedKey !== wk) {
              const visibleRows = [...listWrap.querySelectorAll('.vx-row')];
              const a = visibleRows.findIndex(r => r.dataset.wordKey === lastClickedKey);
              const b = visibleRows.findIndex(r => r.dataset.wordKey === wk);
              if (a >= 0 && b >= 0) {
                const [lo, hi] = a < b ? [a, b] : [b, a];
                for (let k = lo; k <= hi; k++) {
                  const rEl = visibleRows[k], rk = rEl.dataset.wordKey, re = rEl._wrongEntry;
                  if (!rk || !re) continue;
                  if (cb.checked) chosenByKey.set(rk, toCleanItem(re));
                  else chosenByKey.delete(rk);
                  const rcb = rEl.querySelector('input[type="checkbox"]');
                  if (rcb) rcb.checked = cb.checked;
                }
                lastClickedKey = wk;
                recount();
                syncGroupCb();
                return;
              }
            }
            lastClickedKey = wk;
          };
          cb.onchange = () => {
            if (cb.checked) chosenByKey.set(wk, toCleanItem(e));
            else chosenByKey.delete(wk);
            recount();
            syncGroupCb();
          };
          const mid = make('div');
          const w = make('b', '', e.word), np = normPos(e.pos);
          if (np) w.append(make('small', 'pos', ' ' + np));
          mid.append(w, make('div', 'm', e.meaning || ''));
          const tagText = Array.isArray(e._reasons) && e._reasons.length ? e._reasons.join('·') : '答错';
          row.append(cb, mid, make('span', 'x bad', tagText));
          rowsWrap.append(row);
        });
        box.addEventListener('wordchange', syncGroupCb);
        box.append(rowsWrap);
        listWrap.append(box);
      });
      if (!shownCount) {
        const msg = scope === 'yesterday'
          ? '昨天暂无抽背错词记录，可切换上方「上次」或「全部错词」查看'
          : '当前筛选下暂无错词记录';
        listWrap.append(make('div', 'vq-empty', msg));
      }
    };
    search.oninput = search.onsearch = paint;
    o.body.append(filterBar, search, listWrap);
    paint();
    recount();
    let saving = false;
    const confirmBtn = btnSpan('fb-btn pri', '确认选择', async () => {
      if (saving) return;
      const picked = [...chosenByKey.values()];
      if (picked.length > MAX_QUIZ_ITEMS) {
        flash('单份抽背清单最多 ' + MAX_QUIZ_ITEMS + ' 项，当前已选 ' + picked.length + ' 项', true);
        return;
      }
      saving = true; confirmBtn.disabled = true;
      try {
        await materializeItems(picked);
        const doneRes = done(picked);
        o.close();
        if (doneRes && typeof doneRes.then === 'function') await doneRes;
      } catch (e) {
        flash('保存错词失败：' + (e.message || e), true);
      } finally {
        saving = false; confirmBtn.disabled = false;
      }
    }, '确认加入错词清单');
    o.foot.append(countSpan, btnSpan('fb-btn', '取消', () => o.close()), confirmBtn);
  }
  async function openPicker(student, learners, items, done, opts = {}) {
    const o = overlay('选抽背单词 · ' + displayStudent(student));
    const boxEl = o.ov.children?.[0];
    o.ov.classList.add('vx-picker-ov');
    boxEl?.classList?.add('vx-picker-box');
    const headRight = make('div', 'vx-picker-head-right');
    const closeBtnEl = o.head.querySelector?.('.vx-close') || o.head.children?.[o.head.children.length - 1];
    if (closeBtnEl && typeof o.head.insertBefore === 'function') o.head.insertBefore(headRight, closeBtnEl);
    else if (closeBtnEl && typeof closeBtnEl.remove === 'function') { closeBtnEl.remove(); o.head.append(headRight, closeBtnEl); }
    else o.head.append(headRight);

    const loadingBox = make('div', 'vx-empty-state', '读取中…');
    o.body.append(loadingBox);
    let all = [], matched = [], extraBanks = [], lib = [];
    try {
      await lessonIndex();
      all = allLearners();
      matched = learners?.length ? [...learners] : learnersFor(student, all);
      extraBanks = [...new Set(items.map(x => x.learner).filter(x => x && all.includes(x) && !matched.includes(x)))];
      const initBanks = [...new Set([...matched, ...extraBanks])];
      lib = initBanks.length ? await vocabFor(initBanks) : [];
    } catch (e) { o.body.textContent = '读取失败：' + (e.message || e); return; }
    o.body.textContent = '';
    if (!lib.length && !all.length) { o.body.append(make('div', 'vq-empty', '暂无词库')); return; }

    const selectable = new Map(), loadedBanks = new Set([...matched, ...extraBanks]), allLoadedRows = [];
    const addRows = rows => { for (const r of rows) if (r?.id && !selectable.has(r.id)) { selectable.set(r.id, r); allLoadedRows.push(r); } };
    addRows(lib);
    const chosen = new Set(), chosenFrom = new Map(), chosenRow = new Map();
    const itemPickIds = new Map();
    {
      const byVocabId = new Map();
      items.forEach(x => { if (x.vocab_id) { if (!byVocabId.has(x.vocab_id)) byVocabId.set(x.vocab_id, []); byVocabId.get(x.vocab_id).push(x); } });
      for (const [vid, grp] of byVocabId) {
        const baseRow = selectable.get(vid);
        let primary = grp[0];
        if (grp.length > 1 && baseRow) {
          primary = grp.find(x => entrySectionKey(x) === entrySectionKey(baseRow)) || grp[0];
        }
        grp.forEach(x => {
          const pid = x === primary ? vid : (vid + '::' + entrySectionKey(x));
          itemPickIds.set(x, pid);
          chosen.add(pid);
        });
      }
    }
    const pickIdOf = x => itemPickIds.get(x) || x.vocab_id || '';
    const unlinkedItems = items.filter(x => !x.vocab_id);
    const unlinkedCount = unlinkedItems.length;
    let pinnedBanks = [...new Set([...matched, ...extraBanks])];
    const studentSig = canonicalGroupSig(student);
    const buildSemanticGroups = () => {
      const bySig = new Map();
      for (const b of pinnedBanks) {
        const mems = canonicalMemberList(b, {sort: true});
        const sig = mems.map(m => m.toLowerCase()).join('|') || b.toLowerCase();
        if (!bySig.has(sig)) bySig.set(sig, {sig, members: mems, isGroup: mems.length > 1, isSelf: sig === studentSig, buckets: []});
        bySig.get(sig).buckets.push(b);
      }
      const list = [...bySig.values()];
      const groupCount = list.filter(g => g.isGroup).length;
      list.forEach(g => {
        g.primary = canonicalLearner(g.buckets[0], g.buckets) || g.buckets[0];
        g.display = formatLearnerDisplay(g.primary);
        if (g.isSelf && !g.isGroup) g.label = '个人';
        else if (g.isGroup) g.label = groupCount === 1 ? '班课' : ('班课 · ' + g.display);
        else g.label = g.display;
      });
      return list;
    };
    let activeGroupSig = buildSemanticGroups().length > 1 ? '__ALL__' : (buildSemanticGroups()[0]?.sig || '');
    async function ensureBank(bank) {
      if (!bank || bank === '__ALL__' || loadedBanks.has(bank)) return;
      const more = await vocabFor([bank]);
      loadedBanks.add(bank);
      addRows(more);
    }
    const lessonCountByBank = new Map();
    (index || []).forEach(l => lessonCountByBank.set(l.learner, (lessonCountByBank.get(l.learner) || 0) + 1));
    const subjectTone = name => 'tone-' + (['blue', 'green', 'amber', 'purple', 'teal', 'pink', 'coral', 'gray'][Math.abs([...String(name || '')].reduce((h, c) => h + c.charCodeAt(0), 0)) % 8]);

    let mode = 'lesson', pickedView = false, filter = 'all', lessonSubject = '', subject = '', pickerWordLimit = 150;
    let activeLessonId = null, stageLoadSeq = 0;

    // Top chrome (compact 2-row controls)
    const chrome = make('div', 'vx-picker-chrome');
    const bankBar = make('div', 'vx-banks');
    const pickerBar = make('div', 'vx-picker-bar');
    const modes = make('div', 'fb-tabs');
    const searchWrap = make('div', 'vx-picker-search-wrap');
    const searchIco = make('span', 'vx-picker-search-ico');
    searchIco.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
    const search = prepSearchInput(make('input'), '搜课次 / 日期', '搜课次 / 日期');
    search.className = 'fb-search';
    const clearSearchBtn = make('button', 'vx-picker-search-clear');
    clearSearchBtn.type = 'button';
    clearSearchBtn.hidden = true;
    clearSearchBtn.setAttribute('aria-label', '清空搜索');
    clearSearchBtn.innerHTML = SVG_ICON.close;
    searchWrap.append(searchIco, search, clearSearchBtn);
    pickerBar.append(modes, searchWrap);

    const subBar = make('div', 'vx-picker-sub');
    const subLeft = make('div', 'vx-picker-sub-left');
    const subjBar = make('div', 'vx-subj-pills');
    const filters = make('div', 'vx-filters');
    const sel = make('select'); sel.className = 'fb-search'; sel.onchange = () => { subject = sel.value; pickerWordLimit = 150; paint(); };
    const quickBar = make('div', 'vx-quick-picks');
    subBar.append(subLeft, quickBar);
    chrome.append(bankBar, pickerBar, subBar);

    // Master-Detail workspace
    const main = make('div', 'vx-picker-main');
    const rail = make('div', 'vx-picker-rail');
    rail.setAttribute('role', 'listbox');
    rail.setAttribute('aria-label', '课次列表');
    const stage = make('div', 'vx-picker-stage');
    const stageHead = make('div', 'vx-stage-head');
    const stageBody = make('div', 'vx-stage-body');
    stage.append(stageHead, stageBody);
    main.append(rail, stage);
    o.body.append(chrome, main);

    // Footer: interactive picked summary toggle + clear + cancel + confirm
    const footLeft = make('div', 'vx-foot-left');
    const countBtn = make('button', 'fb-meta vx-picked-toggle');
    countBtn.type = 'button';
    const clearAllBtn = make('button', 'vx-clear-all', '清空');
    clearAllBtn.type = 'button';
    clearAllBtn.hidden = true;
    footLeft.append(countBtn, clearAllBtn);

    const recount = () => {
      const total = chosen.size + unlinkedCount;
      countBtn.textContent = '';
      countBtn.append(document.createTextNode('已选 ' + total));
      if (total > 0) {
        const chev = make('span', '');
        chev.innerHTML = SVG_ICON.chevronDown;
        countBtn.append(chev);
      }
      countBtn.disabled = total === 0 && !pickedView;
      countBtn.classList.toggle('on', pickedView);
      countBtn.setAttribute('aria-expanded', pickedView ? 'true' : 'false');
      countBtn.title = total > 0 ? (pickedView ? '返回选词' : '查看当前已选的 ' + total + ' 项') : '尚未选择单词';
      clearAllBtn.hidden = chosen.size === 0;
    };

    const activeScope = () => {
      const sGroups = buildSemanticGroups();
      const picked = activeGroupSig === '__ALL__' ? sGroups : sGroups.filter(g => g.sig === activeGroupSig);
      const activeLearners = picked.flatMap(g => g.buckets);
      const activeLib = allLoadedRows.filter(r => activeLearners.includes(r.learner));
      return {activeLearners, activeLib, sGroups};
    };

    let pickerSlotLessons = new WeakMap();
    const buildScopedLessons = (activeLearners, activeLib, rawQ = '') => {
      const orphans = new Map();
      activeLib.filter(r => !r.lesson_id).forEach(r => {
        const k = r.learner + '|' + subjectOf(r.subject) + '|' + (r.lesson_date || '');
        if (!orphans.has(k)) orphans.set(k, {id: 'quiz:' + k, pseudo: true, learner: r.learner, subject: r.subject, lesson_date: r.lesson_date, title: '', rows: []});
        orphans.get(k).rows.push(r);
      });
      const rawLessons = [...(index || []).filter(l => activeLearners.includes(l.learner)), ...orphans.values()];
      // Deduplicate cross-alias identical lessons in UI (prefer canonical primary bucket / quizzed lesson)
      const bySlot = new Map();
      const deduped = [];
      const slotMembers = [];
      for (const l of rawLessons) {
        if (l.pseudo) { deduped.push(l); slotMembers.push([l]); continue; }
        const bInfo = displayLessonBadge(l), no = bInfo.hasFixed ? bInfo.fixedNo : lessonNo(l.title), subj = subjectOf(l.subject);
        const grpSig = canonicalGroupSig(l.learner);
        const slotKey = (l.lesson_date && bInfo.hasFixed) ? (grpSig + '|' + l.lesson_date + '|' + subj + '|F' + bInfo.fixedNo)
          : (l.lesson_date && no) ? (grpSig + '|' + l.lesson_date + '|' + subj + '|' + no)
          : (l.body_sha256 ? (grpSig + '|sha|' + l.body_sha256) : l.id);
        const prevIdx = bySlot.get(slotKey);
        if (prevIdx === undefined) { bySlot.set(slotKey, deduped.length); deduped.push(l); slotMembers.push([l]); }
        else {
          slotMembers[prevIdx].push(l);
          const prev = deduped[prevIdx];
          const prevQ = activeLib.filter(r => r.lesson_id === prev.id && ((r.right_count || 0) + (r.wrong_count || 0) > 0)).length;
          const curQ = activeLib.filter(r => r.lesson_id === l.id && ((r.right_count || 0) + (r.wrong_count || 0) > 0)).length;
          const canon = canonicalLearner(l.learner, activeLearners);
          if (curQ > prevQ || (curQ === prevQ && l.learner === canon && prev.learner !== canon)) deduped[prevIdx] = l;
        }
      }
      pickerSlotLessons = new WeakMap();
      deduped.forEach((l, i) => { if (!l.pseudo) pickerSlotLessons.set(l, slotMembers[i]); });
      return deduped
        .filter(l => matchLessonQuery(l, rawQ))
        .sort((a, b) => {
          if (Boolean(a.pseudo) !== Boolean(b.pseudo)) return a.pseudo ? 1 : -1;
          return compareLessonsByFixedCode(a, b);
        });
    };

    const lessonWordCache = new Map();
    const lessonWordInFlight = new Map();
    const pendingSelectionOps = new Set();
    const pendingToggleLessons = new Map();
    let failedSelectionOps = 0;
    const enterPendingToggle = id => pendingToggleLessons.set(id, (pendingToggleLessons.get(id) || 0) + 1);
    const leavePendingToggle = id => {
      const next = (pendingToggleLessons.get(id) || 0) - 1;
      if (next <= 0) pendingToggleLessons.delete(id);
      else pendingToggleLessons.set(id, next);
    };
    const trackSelectionOp = promise => {
      const p = Promise.resolve(promise).catch(err => {
        failedSelectionOps++;
        throw err;
      });
      const settled = p.catch(() => {});
      pendingSelectionOps.add(settled);
      settled.finally(() => pendingSelectionOps.delete(settled));
      return p;
    };
    async function wordsOf(l) {
      if (l.pseudo) return l.rows;
      if (lessonWordCache.has(l.id)) return lessonWordCache.get(l.id);
      if (lessonWordInFlight.has(l.id)) return lessonWordInFlight.get(l.id);
      const p = (async () => {
        const rows = await rowsForLesson(l, allLoadedRows);
        rows.forEach(r => { if (!selectable.has(r.id) || r._pending) selectable.set(r.id, r); });
        // If an existing item in this lesson only picked a secondary cross-section occurrence, align its picker ID.
        for (const r of rows) {
          if (!r.id.includes('::') || !r.vocab_id) continue;
          const match = items.find(x => x.lesson_id === l.id && x.vocab_id === r.vocab_id && entryKey(x) === entryKey(r));
          if (match && itemPickIds.get(match) === r.vocab_id && !items.some(x => x !== match && itemPickIds.get(x) === r.vocab_id)) {
            if (chosen.delete(r.vocab_id)) chosen.add(r.id);
            itemPickIds.set(match, r.id);
          }
        }
        lessonWordCache.set(l.id, rows);
        return rows;
      })();
      lessonWordInFlight.set(l.id, p);
      try { return await p; }
      finally { if (lessonWordInFlight.get(l.id) === p) lessonWordInFlight.delete(l.id); }
    }

    const railRegistry = new Map();
    let currentStageLesson = null;
    let currentStageWords = [];
    let syncStageHeader = () => {};
    let refreshSubjectPickedDots = () => {};

    const lessonPickedCountEstimate = l => {
      const known = l.pseudo ? l.rows : lessonWordCache.get(l.id);
      if (known) {
        const pickedSet = new Set(known.filter(r => chosen.has(r.id)).map(r => r.id));
        if (!l.pseudo) allLoadedRows.forEach(r => { if (r.lesson_id === l.id && chosen.has(r.id)) pickedSet.add(r.id); });
        return pickedSet.size;
      }
      let cnt = 0;
      const seen = new Set();
      allLoadedRows.forEach(r => { if (r.lesson_id === l.id && chosen.has(r.id) && !seen.has(r.id)) { seen.add(r.id); cnt++; } });
      items.forEach(x => { const pid = pickIdOf(x); if (x.lesson_id === l.id && pid && chosen.has(pid) && !seen.has(pid)) { seen.add(pid); cnt++; } });
      return cnt;
    };

    const syncAfterWordMutation = () => {
      recount();
      paintQuickPicks();
      refreshSubjectPickedDots();
      if (currentStageLesson) {
        const ws = currentStageLesson.pseudo ? currentStageLesson.rows : (lessonWordCache.get(currentStageLesson.id) || currentStageWords);
        railRegistry.get(currentStageLesson.id)?.sync(ws);
        syncStageHeader(currentStageLesson, ws);
      }
    };

    const wordRow = (r, from, rowOpts = {}) => {
      const pickedNow = chosen.has(r.id);
      const row = make('label', 'vx-row' + (pickedNow ? ' is-picked' : ''));
      const cb = make('input'); cb.type = 'checkbox'; cb.checked = pickedNow; cb.dataset.id = r.id;
      row.dataset.wordId = r.id; row._vocabRow = r; row._vocabFrom = from;
      cb.dataset.tip = '点击或上下拖动连选（Shift 连选区间）'; cb.title = '点击或上下拖动连选（Shift 连选区间）';
      cb.onchange = () => {
        if (cb.checked) { chosen.add(r.id); chosenRow.set(r.id, r); if (from) chosenFrom.set(r.id, from); }
        else { chosen.delete(r.id); chosenRow.delete(r.id); chosenFrom.delete(r.id); }
        row.classList.toggle('is-picked', cb.checked);
        if (typeof rowOpts.onToggle === 'function') rowOpts.onToggle(cb.checked);
        else syncAfterWordMutation();
      };
      const mid = make('div'), w = make('b', '', r.word), np = normPos(r.pos); if (np) w.append(make('small', 'pos', ' ' + np));
      const {sGroups} = activeScope();
      if (!from && r.learner && sGroups.length > 1) w.append(make('small', 'vx-word-bank', formatLearnerDisplay(r.learner)));
      mid.append(w, make('div', 'm', r.meaning || ''));
      row.append(cb, mid, make('span', 'x' + ((r.wrong_count || 0) > 0 ? ' bad' : ''), (r.wrong_count || 0) > 0 ? '错 ' + r.wrong_count : ''));
      return row;
    };

    bindDragWordSelect(stageBody, {
      rowSelector: '.vx-row',
      ignoreSelector: 'button, a, select, textarea, input:not([type="checkbox"])',
      getRowChecked: rowEl => Boolean(rowEl?.dataset?.wordId && chosen.has(rowEl.dataset.wordId)),
      setRowChecked: (rowEl, on) => {
        const id = rowEl?.dataset?.wordId;
        if (!id) return;
        const dataRow = rowEl._vocabRow;
        const from = rowEl._vocabFrom;
        if (on) { chosen.add(id); if (dataRow) chosenRow.set(id, dataRow); if (from) chosenFrom.set(id, from); }
        else { chosen.delete(id); chosenRow.delete(id); chosenFrom.delete(id); }
        const cb = rowEl.querySelector?.('input[type="checkbox"]');
        if (cb) cb.checked = on;
        rowEl.classList?.toggle('is-picked', on);
      },
      getSelectedCount: () => chosen.size + unlinkedCount,
      onFinish: () => {
        if (pickedView) { recount(); paintPickedView(); }
        else syncAfterWordMutation();
      },
    });

    const lessonWrongRowsOf = (l, ws) => {
      const seen = new Set(), out = [];
      for (const r of (ws || [])) {
        if ((r.wrong_count || 0) > 0 && r.id && !seen.has(r.id)) { seen.add(r.id); out.push(r); }
      }
      if (!l.pseudo) {
        for (const r of allLoadedRows) {
          if (r.lesson_id === l.id && (r.wrong_count || 0) > 0 && r.id && !seen.has(r.id)) { seen.add(r.id); out.push(r); }
        }
      }
      return out;
    };
    const lessonOtherSelectedOf = (l, ws, wIds) => {
      const lessonPool = [...(ws || []), ...(l.pseudo ? [] : allLoadedRows.filter(r => r.lesson_id === l.id))];
      const seenOther = new Set(), out = [];
      for (const r of lessonPool) {
        if (r?.id && !wIds.has(r.id) && chosen.has(r.id) && !seenOther.has(r.id)) { seenOther.add(r.id); out.push(r); }
      }
      return out;
    };

    const toggleLessonAll = async (l, want) => {
      enterPendingToggle(l.id);
      try {
        const ws = await wordsOf(l), validIds = new Set(ws.map(r => r.id));
        ws.forEach(r => {
          if (want) { chosen.delete(r.id); chosen.add(r.id); chosenRow.set(r.id, r); if (!l.pseudo) chosenFrom.set(r.id, l.id); }
          else { chosen.delete(r.id); chosenRow.delete(r.id); chosenFrom.delete(r.id); }
        });
        if (!l.pseudo) items.forEach(x => { const pid = pickIdOf(x); if (x.lesson_id === l.id && pid && (!want || !validIds.has(pid))) { chosen.delete(pid); chosenRow.delete(pid); chosenFrom.delete(pid); } });
        recount();
        railRegistry.get(l.id)?.sync(ws);
        paintQuickPicks();
        refreshSubjectPickedDots();
        if (currentStageLesson && currentStageLesson.id === l.id) {
          currentStageWords = ws;
          stageBody.querySelectorAll('input[data-id]').forEach(i => {
            const on = chosen.has(i.dataset.id);
            i.checked = on;
            i.closest?.('.vx-row')?.classList?.toggle('is-picked', on);
          });
          syncStageHeader(l, ws);
        }
      } finally {
        leavePendingToggle(l.id);
      }
    };

    const toggleLessonWrong = async l => {
      enterPendingToggle(l.id);
      try {
        const ws = await wordsOf(l);
        const wRows = lessonWrongRowsOf(l, ws);
        if (!wRows.length) return;
        const wIds = new Set(wRows.map(r => r.id));
        const allWrongOn = wRows.every(r => chosen.has(r.id));
        const otherLessonSelected = lessonOtherSelectedOf(l, ws, wIds);
        if (allWrongOn && otherLessonSelected.length === 0) {
          wRows.forEach(r => { chosen.delete(r.id); chosenRow.delete(r.id); chosenFrom.delete(r.id); });
        } else {
          otherLessonSelected.forEach(r => { chosen.delete(r.id); chosenRow.delete(r.id); chosenFrom.delete(r.id); });
          wRows.forEach(r => { chosen.delete(r.id); chosen.add(r.id); chosenRow.set(r.id, r); if (!l.pseudo) chosenFrom.set(r.id, l.id); });
        }
        recount();
        railRegistry.get(l.id)?.sync(ws);
        paintQuickPicks();
        refreshSubjectPickedDots();
        if (currentStageLesson && currentStageLesson.id === l.id) {
          currentStageWords = ws;
          stageBody.querySelectorAll('input[data-id]').forEach(i => {
            const on = chosen.has(i.dataset.id);
            i.checked = on;
            i.closest?.('.vx-row')?.classList?.toggle('is-picked', on);
          });
          syncStageHeader(l, ws);
        }
      } finally {
        leavePendingToggle(l.id);
      }
    };

    async function loadStageForLesson(l) {
      const seq = ++stageLoadSeq;
      currentStageLesson = l;
      currentStageWords = [];
      stageHead.hidden = false;
      stageHead.textContent = '';
      stageBody.textContent = '';
      if (!l) {
        stageHead.hidden = true;
        stageBody.append(make('div', 'vx-empty-state', '选择左侧课次查看生词'));
        return;
      }
      const bInfo = l.pseudo ? {short: '抽背', fixedNo: null, code: '', hasFixed: false} : displayLessonBadge(l);
      const subj = subjectOf(l.subject);
      const titleText = l.pseudo ? (subj + ' · 抽背') : ([subj, bInfo.short !== '—' ? bInfo.short : ''].filter(Boolean).join(' ') || subj);
      const infoWrap = make('div', 'vx-stage-head-info');
      const titleEl = make('span', 'vx-stage-title', titleText);
      const metaEl = make('span', 'vx-stage-meta', l.lesson_date ? (md(l.lesson_date) + ' 周' + '日一二三四五六'[new Date(l.lesson_date + 'T12:00:00').getDay()]) : '');
      const countMetaEl = make('span', 'vx-stage-meta', '');
      infoWrap.append(titleEl);
      if (metaEl.textContent) infoWrap.append(metaEl);
      if (!l.pseudo && bInfo.code) infoWrap.append(make('span', 'vx-code-tag', bInfo.code));
      infoWrap.append(countMetaEl);

      const actsWrap = make('div', 'vx-stage-acts');
      const allBtn = make('button', 'vx-stage-act', '全选本节');
      allBtn.type = 'button';
      let wrongStageBtn = null;
      actsWrap.append(allBtn);
      stageHead.append(infoWrap, actsWrap);

      syncStageHeader = (targetL, ws) => {
        if (!targetL || targetL.id !== l.id) return;
        const pickedN = ws.filter(r => chosen.has(r.id)).length;
        const allOn = ws.length > 0 && pickedN === ws.length;
        countMetaEl.textContent = ws.length + ' 词' + (pickedN ? ' · 已选 ' + pickedN : '');
        allBtn.classList.toggle('on', allOn);
        allBtn.textContent = allOn ? '取消本节' : '全选本节';
        allBtn.disabled = ws.length === 0;
        const wRows = lessonWrongRowsOf(l, ws);
        if (wRows.length > 0) {
          if (!wrongStageBtn) {
            wrongStageBtn = make('button', 'vx-stage-act bad', '');
            wrongStageBtn.type = 'button';
            let busyW = false;
            wrongStageBtn.onclick = async () => {
              if (busyW) return;
              busyW = true;
              try { await trackSelectionOp(toggleLessonWrong(l)); }
              catch (err) { flash('读取本节错词失败：' + (err.message || err), true); }
              finally { busyW = false; }
            };
            actsWrap.append(wrongStageBtn);
          }
          const wIds = new Set(wRows.map(r => r.id));
          const onlyWrongOn = wRows.every(r => chosen.has(r.id)) && lessonOtherSelectedOf(l, ws, wIds).length === 0;
          wrongStageBtn.classList.toggle('on', onlyWrongOn);
          wrongStageBtn.textContent = (onlyWrongOn ? '已选错词 ' : '只选错词 ') + wRows.length;
        }
      };

      let busyAll = false;
      allBtn.onclick = async () => {
        if (busyAll) return;
        busyAll = true; allBtn.disabled = true;
        try {
          await trackSelectionOp((async () => {
            const ws = await wordsOf(l);
            const allOn = ws.length > 0 && ws.every(r => chosen.has(r.id));
            await toggleLessonAll(l, !allOn);
          })());
        } catch (err) {
          flash('读取本节生词失败：' + (err.message || err), true);
        } finally {
          busyAll = false; allBtn.disabled = false;
        }
      };

      const cachedWs = l.pseudo ? l.rows : lessonWordCache.get(l.id);
      if (!cachedWs) stageBody.append(make('div', 'vx-empty-state', '读取中…'));
      try {
        const ws = cachedWs || await wordsOf(l);
        if (seq !== stageLoadSeq || mode !== 'lesson' || pickedView) return;
        currentStageWords = ws;
        stageBody.textContent = '';
        if (!ws.length) {
          stageBody.append(make('div', 'vx-empty-state', '本节暂无生词'));
        } else {
          let previous = '';
          ws.forEach(r => {
            const heading = entryHeading(r);
            if (heading && heading !== previous) stageBody.append(make('h4', 'vx-section', heading));
            previous = heading;
            stageBody.append(wordRow(r, l.pseudo ? null : l.id));
          });
        }
        if (!pendingToggleLessons.has(l.id)) railRegistry.get(l.id)?.sync(ws);
        syncStageHeader(l, ws);
      } catch (e) {
        if (seq !== stageLoadSeq) return;
        stageBody.textContent = '';
        stageBody.append(make('div', 'vx-empty-state', '读取失败：' + (e.message || e)));
      }
    }

    function lessonRailCard(l, {showSubjChip}) {
      const isAct = l.id === activeLessonId;
      const card = make('div', 'fb-lesson vx-pick-lesson vx-rail-item' + (l.pseudo ? ' fb-orphan' : '') + (isAct ? ' is-active' : ''));
      card.tabIndex = 0;
      card.setAttribute('role', 'option');
      card.setAttribute('aria-selected', isAct ? 'true' : 'false');
      card.dataset.lessonId = l.id;

      const row1 = make('div', 'vx-rail-row1');
      const cb = make('input'); cb.type = 'checkbox';
      cb.setAttribute('aria-label', '整节全选');
      const bInfo = l.pseudo ? {short: '抽背', fixedNo: null, code: '', saasTag: '', hasFixed: false} : displayLessonBadge(l);
      const badge = make('span', 'vx-no' + (l.pseudo ? ' vx-quiz' : bInfo.short === '—' ? ' none' : ''), l.pseudo ? '抽背' : bInfo.short);
      if (!l.pseudo) {
        badge.dataset.fixedCode = bInfo.hasFixed ? '1' : '';
        if (bInfo.code) badge.dataset.lessonCode = bInfo.code;
      }
      const subj = subjectOf(l.subject);
      row1.append(cb, badge);
      if (showSubjChip) row1.append(make('span', 'fb-chip ' + subjectTone(subj), subj));
      const when = make('span', 'vx-when', md(l.lesson_date));
      if (l.lesson_date) when.append(make('small', '', '周' + '日一二三四五六'[new Date(l.lesson_date + 'T12:00:00').getDay()]));
      row1.append(when);

      const row2 = make('div', 'vx-rail-row2');
      const n = make('small', 'vx-sub', '');
      const tags = make('span', 'vx-tags');
      const {sGroups} = activeScope();
      let wrongBtn = null;
      if (!l.pseudo) {
        const lRows = allLoadedRows.filter(r => r.lesson_id === l.id);
        const quizzedN = lRows.filter(r => (r.right_count || 0) > 0 || (r.wrong_count || 0) > 0 || r.last_quizzed_at).length;
        const wrongN = lRows.filter(r => (r.wrong_count || 0) > 0).length;
        if (!quizzedN) tags.append(make('span', 'fb-pill vx-qstat', '未抽'));
        else if (wrongN > 0) {
          wrongBtn = make('button', 'vx-pick-wrong-btn', '选错词');
          wrongBtn.type = 'button';
          wrongBtn.dataset.tip = '仅选本节错词';
          wrongBtn.title = '仅选本节错词';
          wrongBtn.setAttribute('aria-label', '选择本节 ' + wrongN + ' 个错词');
          wrongBtn.setAttribute('aria-pressed', 'false');
          tags.append(wrongBtn);
          tags.append(make('span', 'fb-pill bad vx-qstat', '已抽 · 错 ' + wrongN));
        } else tags.append(make('span', 'fb-pill ok vx-qstat', '已抽 ✓'));
        if (sGroups.length > 1 || canonicalGroupSig(l.learner) !== studentSig) tags.append(make('span', 'fb-pill vx-bank-tag', formatLearnerDisplay(l.learner)));
      } else {
        tags.append(make('span', 'fb-pill todo', '缺反馈'));
      }
      row2.append(n, tags);
      card.append(row1, row2);

      const slotTargets = () => (!l.pseudo && pickerSlotLessons.get(l)) || [l];
      bindLessonMetaEditors({
        summary: row1, badge, when,
        badgeTip: !l.pseudo ? lessonBadgeTip(l, bInfo) : '',
        canEditNo: !l.pseudo,
        canEditDate: true,
        getNo: () => bInfo.hasFixed ? bInfo.fixedNo : lessonNo(l.title),
        getDate: () => l.lesson_date || '',
        onSaveNo: async nextNo => {
          const r = await busy('正在保存固定课号…', () => updateLessonMeta(slotTargets(), {lesson_no: nextNo}));
          if (r.changed) {
            flash(nextNo ? ('已修改固定课号为 #' + nextNo + (r.lesson_code ? '（' + r.lesson_code + '）' : '')) : '已清除固定课号');
            paint();
          }
        },
        onSaveDate: async nextDate => {
          const targets = slotTargets();
          const r = await busy('正在保存日期…', () => l.pseudo ? updateOrphanVocabDate(l.rows, nextDate) : updateLessonMeta(targets, {lesson_date: nextDate}));
          if (r.changed) {
            if (!l.pseudo) {
              const targetIds = new Set(targets.map(x => x.id));
              allLoadedRows.filter(w => targetIds.has(w.lesson_id)).forEach(w => { w.lesson_date = nextDate; });
              targets.forEach(x => { lessonWordCache.get(x.id)?.forEach(w => { w.lesson_date = nextDate; }); });
            }
            flash(nextDate ? ('已修改日期为 ' + md(nextDate) + (r.lesson_code ? '（' + r.lesson_code + '）' : '')) : '已清除课程日期');
            paint();
          }
        },
      });

      const setPickerSub = (text, pickedN) => {
        n.textContent = text;
        n.classList.toggle('has-picked', pickedN > 0);
        card.classList.toggle('has-picked', pickedN > 0);
      };
      const syncWrongBtn = ws => {
        if (!wrongBtn) return;
        const wRows = lessonWrongRowsOf(l, ws);
        const wIds = new Set(wRows.map(r => r.id));
        const wAllOn = wRows.length > 0 && wRows.every(r => chosen.has(r.id));
        const otherOn = lessonOtherSelectedOf(l, ws, wIds).length > 0;
        const onlyWrongOn = wAllOn && !otherOn;
        wrongBtn.classList.toggle('on', onlyWrongOn);
        wrongBtn.setAttribute('aria-pressed', onlyWrongOn ? 'true' : 'false');
        wrongBtn.textContent = onlyWrongOn ? '已选错词' : '选错词';
      };
      const sync = ws => {
        const pickedSet = new Set(ws.filter(r => chosen.has(r.id)).map(r => r.id));
        if (!l.pseudo) allLoadedRows.forEach(r => { if (r.lesson_id === l.id && chosen.has(r.id)) pickedSet.add(r.id); });
        const totalN = Math.max(ws.length, pickedSet.size), k = pickedSet.size;
        cb.checked = ws.length > 0 && ws.every(r => chosen.has(r.id)) && k === totalN;
        cb.indeterminate = k > 0 && !cb.checked;
        setPickerSub(ws.length + ' 项' + (k ? ' · 已选 ' + k : ''), k);
        syncWrongBtn(ws);
      };
      const known = l.pseudo ? l.rows : lessonWordCache.get(l.id);
      if (known) sync(known);
      else {
        const first = allLoadedRows.filter(r => r.lesson_id === l.id).length;
        const prePicked = lessonPickedCountEstimate(l);
        if (prePicked > 0) { cb.checked = first > 0 && prePicked >= first; cb.indeterminate = !cb.checked; }
        setPickerSub((first ? first + ' 词' : '点击查看') + (prePicked ? ' · 已选 ' + prePicked : ''), prePicked);
        syncWrongBtn([]);
      }

      if (wrongBtn) {
        let pickingWrong = false;
        wrongBtn.onclick = async e => {
          if (e) { e.preventDefault?.(); e.stopPropagation?.(); }
          if (pickingWrong) return;
          pickingWrong = true;
          try { await trackSelectionOp(toggleLessonWrong(l)); }
          catch (err) { flash('读取本节错词失败：' + (err.message || err), true); }
          finally { pickingWrong = false; }
        };
      }
      cb.addEventListener('click', e => e.stopPropagation());
      cb.onchange = async () => {
        const want = cb.checked;
        cb.disabled = true;
        try { await trackSelectionOp(toggleLessonAll(l, want)); }
        catch (e) { cb.checked = !want; flash('读取本节生词失败：' + (e.message || e), true); }
        finally { cb.disabled = false; }
      };

      const activateCard = () => {
        if (activeLessonId === l.id && currentStageLesson?.id === l.id) return;
        activeLessonId = l.id;
        for (const [id, ctl] of railRegistry.entries()) {
          const on = id === l.id;
          ctl.card.classList.toggle('is-active', on);
          ctl.card.setAttribute('aria-selected', on ? 'true' : 'false');
        }
        void loadStageForLesson(l);
      };
      card.onclick = e => {
        if (e?.target?.closest?.('input, button')) return;
        activateCard();
      };
      card.onkeydown = e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activateCard(); }
      };
      railRegistry.set(l.id, {card, lesson: l, sync, syncWrongBtn});
      return card;
    }

    const buildBankSelect = () => {
      if (!all.length) return null;
      const bankSelect = make('select'); bankSelect.className = 'fb-search vx-bank-select'; bankSelect.setAttribute('aria-label', '切换其他词库');
      const placeholder = make('option', '', pinnedBanks.length ? '切换其他词库…' : '选择词库…'); placeholder.value = ''; bankSelect.append(placeholder);
      const matchedSigs = new Set(matched.map(b => canonicalGroupSig(b) || b.toLowerCase()));
      const groupBucketsBySig = names => {
        const map = new Map();
        for (const b of names) {
          const sig = canonicalGroupSig(b) || b.toLowerCase();
          if (!map.has(sig)) map.set(sig, []);
          map.get(sig).push(b);
        }
        return [...map.entries()].map(([sig, buckets]) => {
          const primary = canonicalLearner(buckets[0], buckets) || buckets[0];
          const cnt = buckets.reduce((sum, x) => sum + (lessonCountByBank.get(x) || 0), 0);
          return {sig, primary, buckets, cnt, display: formatLearnerDisplay(primary)};
        });
      };
      const addGroup = (label, names) => {
        const grouped = groupBucketsBySig(names);
        if (!grouped.length) return;
        const grp = make('optgroup'); grp.label = label;
        grouped.forEach(g => {
          const op = make('option', '', g.display + (g.cnt ? '（' + g.cnt + '节）' : ''));
          op.value = g.primary; grp.append(op);
        });
        bankSelect.append(grp);
      };
      addGroup('关联词库', all.filter(x => matchedSigs.has(canonicalGroupSig(x) || x.toLowerCase())));
      addGroup('其他词库', all.filter(x => !matchedSigs.has(canonicalGroupSig(x) || x.toLowerCase())));
      bankSelect.onchange = async () => {
        const b = bankSelect.value; bankSelect.value = ''; if (!b) return;
        const targetSig = canonicalGroupSig(b) || b.toLowerCase();
        const groupBuckets = all.filter(x => (canonicalGroupSig(x) || x.toLowerCase()) === targetSig);
        const toLoad = groupBuckets.length ? groupBuckets : [b];
        for (const bk of toLoad) {
          if (!pinnedBanks.includes(bk)) pinnedBanks.push(bk);
          if (!loadedBanks.has(bk)) {
            stageBody.textContent = '';
            stageBody.append(make('div', 'vx-empty-state', '读取词库中…'));
            try { await ensureBank(bk); }
            catch (e) { flash('读取词库失败：' + (e.message || e), true); paintBanks(); paint(); return; }
          }
        }
        activeGroupSig = targetSig;
        pickedView = false;
        lessonSubject = ''; subject = ''; activeLessonId = null; pickerWordLimit = 150;
        paintBanks(); paint();
      };
      return bankSelect;
    };

    const paintBanks = () => {
      bankBar.textContent = '';
      headRight.textContent = '';
      const sGroups = buildSemanticGroups();
      const bankSelect = buildBankSelect();
      if (sGroups.length <= 1) {
        bankBar.hidden = true;
        bankBar.style.display = 'none';
        if (bankSelect) headRight.append(bankSelect);
        return;
      }
      bankBar.hidden = false;
      bankBar.style.display = '';
      const pills = make('div', 'vx-bank-pills');
      pills.append(btn('vx-bank-pill' + (activeGroupSig === '__ALL__' ? ' on' : ''), '全部', () => { activeGroupSig = '__ALL__'; pickedView = false; lessonSubject = ''; subject = ''; activeLessonId = null; pickerWordLimit = 150; paintBanks(); paint(); }));
      sGroups.forEach(g => {
        pills.append(btn('vx-bank-pill' + (activeGroupSig === g.sig ? ' on' : ''), g.label, async () => {
          for (const b of g.buckets) {
            if (!loadedBanks.has(b)) {
              try { await ensureBank(b); }
              catch (e) { flash('读取词库失败：' + (e.message || e), true); return; }
            }
          }
          activeGroupSig = g.sig; pickedView = false; lessonSubject = ''; subject = ''; activeLessonId = null; pickerWordLimit = 150; paintBanks(); paint();
        }));
      });
      bankBar.append(pills);
      if (bankSelect) headRight.append(bankSelect);
    };

    const toggleWordBatch = (rows, fromLessonId = null) => {
      if (!rows.length) return;
      const allSelected = rows.every(r => chosen.has(r.id));
      for (const r of rows) {
        if (allSelected) { chosen.delete(r.id); chosenRow.delete(r.id); chosenFrom.delete(r.id); }
        else { chosen.add(r.id); chosenRow.set(r.id, r); if (fromLessonId) chosenFrom.set(r.id, fromLessonId); }
      }
      recount();
      if (pickedView) paintPickedView();
      else paint();
    };

    const paintQuickPicks = () => {
      quickBar.textContent = '';
      const {activeLearners, activeLib} = activeScope();
      if (!activeLearners.length) return;
      const day = opts?.day || curDay();
      const scopedLessons = buildScopedLessons(activeLearners, activeLib, '').filter(l => !l.pseudo);
      const latestLesson = scopedLessons[0] || null;
      const latestCached = latestLesson ? (lessonWordCache.get(latestLesson.id) || activeLib.filter(r => r.lesson_id === latestLesson.id)) : [];
      const latestAllOn = latestCached.length > 0 && latestCached.every(r => chosen.has(r.id));
      const latestBtn = btn('vx-quick-pill' + (latestAllOn ? ' on' : ''), '最近一节' + (latestCached.length ? ' · ' + latestCached.length : ''), async () => {
        if (!latestLesson) return;
        latestBtn.disabled = true;
        try {
          await trackSelectionOp((async () => {
            const ws = await wordsOf(latestLesson);
            toggleWordBatch(ws, latestLesson.id);
          })());
        } catch (e) { flash('读取失败：' + (e.message || e), true); }
        finally { latestBtn.disabled = false; }
      });
      if (!latestLesson) latestBtn.disabled = true;

      const wrongRows = activeLib.filter(r => (r.wrong_count || 0) > 0);
      const wrongOn = wrongRows.length > 0 && wrongRows.every(r => chosen.has(r.id));
      const wrongBtn = btn('vx-quick-pill' + (wrongOn ? ' on' : ''), '全部错词' + (wrongRows.length ? ' · ' + wrongRows.length : ''), () => toggleWordBatch(wrongRows));
      if (!wrongRows.length) wrongBtn.disabled = true;

      const dueRows = activeLib.filter(r => r.due_date && r.due_date <= day);
      const dueOn = dueRows.length > 0 && dueRows.every(r => chosen.has(r.id));
      const dueBtn = btn('vx-quick-pill' + (dueOn ? ' on' : ''), '到期复习' + (dueRows.length ? ' · ' + dueRows.length : ''), () => toggleWordBatch(dueRows));
      if (!dueRows.length) dueBtn.disabled = true;

      quickBar.append(latestBtn, wrongBtn, dueBtn);
    };

    const paintPickedView = () => {
      main.classList.add('is-flat');
      currentStageLesson = null;
      stageHead.hidden = false;
      stageHead.textContent = '';
      stageBody.textContent = '';
      const total = chosen.size + unlinkedCount;
      const infoWrap = make('div', 'vx-stage-head-info');
      infoWrap.append(make('span', 'vx-stage-title', '已选清单'), make('span', 'vx-stage-meta', total + ' 项'));
      const actsWrap = make('div', 'vx-stage-acts');
      const backBtn = make('button', 'vx-stage-act', '返回选词');
      backBtn.type = 'button';
      backBtn.onclick = () => { pickedView = false; recount(); paint(); };
      actsWrap.append(backBtn);
      stageHead.append(infoWrap, actsWrap);

      if (total === 0) {
        stageBody.append(make('div', 'vx-empty-state', '尚未选择任何单词'));
        return;
      }
      const lessonById = new Map((index || []).map(l => [l.id, l]));
      const groups = new Map();
      for (const id of chosen) {
        const r = chosenRow.get(id) || selectable.get(id);
        if (!r) continue;
        const lid = chosenFrom.get(id) || r.lesson_id || '';
        const lObj = lid ? lessonById.get(lid) : null;
        let grpTitle = '其他 / 未关联课次';
        if (lObj) {
          const bInfo = displayLessonBadge(lObj);
          grpTitle = [subjectOf(lObj.subject), bInfo.short !== '—' ? bInfo.short : '', lObj.lesson_date ? md(lObj.lesson_date) : ''].filter(Boolean).join(' · ');
        } else if (r.subject) {
          grpTitle = subjectOf(r.subject) + (r.lesson_date ? ' · ' + md(r.lesson_date) : '');
        }
        const gKey = lid || ('s:' + grpTitle);
        if (!groups.has(gKey)) groups.set(gKey, {title: grpTitle, rows: []});
        groups.get(gKey).rows.push({r, lid: lid || null});
      }
      for (const g of groups.values()) {
        stageBody.append(make('h4', 'vx-section', g.title + '（' + g.rows.length + '）'));
        g.rows.forEach(({r, lid}) => {
          stageBody.append(wordRow(r, lid, {
            onToggle: () => { recount(); paintQuickPicks(); paintPickedView(); }
          }));
        });
      }
      if (unlinkedItems.length) {
        stageBody.append(make('h4', 'vx-section', '手动添加 · 保留（' + unlinkedItems.length + '）'));
        unlinkedItems.forEach(u => {
          const row = make('div', 'vx-row is-picked');
          row.append(make('span', 'fb-meta', '✓'), (() => { const d = make('div'); d.append(make('b', '', u.word), make('div', 'm', u.meaning || '')); return d; })(), make('span', 'x', ''));
          stageBody.append(row);
        });
      }
    };

    const paint = () => {
      modes.textContent = '';
      [['lesson', '按课选'], ['all', '全部单词']].forEach(([k, t]) => modes.append(btn(mode === k && !pickedView ? 'on' : '', t, () => {
        mode = k; pickedView = false; search.value = ''; clearSearchBtn.hidden = true; pickerWordLimit = 150; recount(); paint();
      })));
      subLeft.textContent = '';
      subjBar.textContent = '';
      filters.textContent = '';
      rail.textContent = '';
      railRegistry.clear();
      clearSearchBtn.hidden = !search.value;

      const rawQ = search.value.trim(), day = opts?.day || curDay();
      const {activeLearners, activeLib} = activeScope();
      subBar.hidden = pickedView;
      paintQuickPicks();

      if (pickedView) {
        paintPickedView();
        return;
      }
      if (!activeLearners.length) {
        search.placeholder = mode === 'lesson' ? '搜课次 / 日期' : '搜单词 / 释义';
        main.classList.add('is-flat');
        stageHead.hidden = true;
        stageBody.textContent = '';
        stageBody.append(make('div', 'vx-empty-state', all.length ? '请从右上角选择词库' : '暂无词库'));
        return;
      }
      if (mode === 'lesson') {
        search.placeholder = '搜课次 / 日期';
        const allScopedLessons = buildScopedLessons(activeLearners, activeLib, rawQ);
        const subjGroups = new Map();
        allScopedLessons.forEach(l => {
          const k = subjectOf(l.subject);
          if (!subjGroups.has(k)) subjGroups.set(k, []);
          subjGroups.get(k).push(l);
        });
        if (lessonSubject && !subjGroups.has(lessonSubject)) lessonSubject = '';

        // Horizontal subject pills with live picked indicator dot
        const subjButtons = [];
        const makeSubjPill = (key, label, ls) => {
          const b = make('button', 'vx-subj-pill' + (lessonSubject === key ? ' on' : ''));
          b.type = 'button';
          const lbl = document.createTextNode(label);
          const cnt = make('span', 'cnt', String(ls.length));
          const dot = make('span', 'dot');
          const hasPicked = ls.some(l => lessonPickedCountEstimate(l) > 0);
          dot.hidden = !hasPicked;
          b.append(lbl, cnt, dot);
          b.onclick = () => {
            if (lessonSubject === key) return;
            lessonSubject = key;
            paint();
          };
          subjButtons.push({key, ls, dot});
          return b;
        };
        if (subjGroups.size > 1) {
          subjBar.append(makeSubjPill('', '全部', allScopedLessons));
          for (const [sName, ls] of subjGroups.entries()) {
            subjBar.append(makeSubjPill(sName, sName, ls));
          }
          subLeft.append(subjBar);
        } else if (subjGroups.size === 1) {
          const [[onlySubj, onlyLs]] = [...subjGroups.entries()];
          subjBar.append(makeSubjPill('', onlySubj, onlyLs));
          subLeft.append(subjBar);
        }
        refreshSubjectPickedDots = () => {
          for (const it of subjButtons) {
            it.dot.hidden = !it.ls.some(l => lessonPickedCountEstimate(l) > 0);
          }
        };

        const visibleLessons = lessonSubject ? (subjGroups.get(lessonSubject) || []) : allScopedLessons;
        if (!visibleLessons.length) {
          main.classList.add('is-flat');
          currentStageLesson = null;
          stageHead.hidden = true;
          stageBody.textContent = '';
          stageBody.append(make('div', 'vx-empty-state', rawQ ? '未找到匹配课次' : '暂无课程'));
          return;
        }
        main.classList.remove('is-flat');
        if (!activeLessonId || !visibleLessons.some(l => l.id === activeLessonId)) {
          const firstPicked = visibleLessons.find(l => lessonPickedCountEstimate(l) > 0);
          activeLessonId = (firstPicked || visibleLessons[0]).id;
        }
        const showSubjChip = !lessonSubject && subjGroups.size > 1;
        visibleLessons.forEach(l => rail.append(lessonRailCard(l, {showSubjChip})));
        const activeLesson = visibleLessons.find(l => l.id === activeLessonId) || visibleLessons[0];
        void loadStageForLesson(activeLesson);
        return;
      }

      // Mode: 全部单词 (flat full-width word list)
      main.classList.add('is-flat');
      currentStageLesson = null;
      stageHead.hidden = true;
      stageBody.textContent = '';
      search.placeholder = '搜单词 / 释义';
      const subjects = [...new Set(activeLib.map(r => subjectOf(r.subject)))];
      if (subject && !subjects.includes(subject)) subject = '';
      sel.textContent = '';
      [['', '全部学科'], ...subjects.map(x => [x, x])].forEach(([v, t]) => { const op = make('option', '', t); op.value = v; sel.append(op); });
      sel.value = subject;
      const fbtn = (k, label, tip) => btn('fb-btn' + (filter === k ? ' on' : ''), label, () => { filter = k; pickerWordLimit = 150; paint(); }, undefined, tip);
      sel.dataset.tip = '按学科筛选生词'; sel.title = '按学科筛选生词';
      filters.append(fbtn('all', '全部 ' + activeLib.length, '显示全部生词'), fbtn('wrong', '错词', '仅看历史答错过的生词'), fbtn('due', '到期', '仅看到期需复习的生词'), sel);
      subLeft.append(filters);
      refreshSubjectPickedDots = () => {};

      const rows = activeLib.filter(r => matchWordQuery(r, rawQ) && (!subject || subjectOf(r.subject) === subject)
        && (filter === 'all' || (filter === 'wrong' && (r.wrong_count || 0) > 0) || (filter === 'due' && r.due_date && r.due_date <= day)));
      rows.slice(0, pickerWordLimit).forEach(r => stageBody.append(wordRow(r)));
      if (rows.length > pickerWordLimit) {
        const moreWrap = make('div', 'fb-load-more-wrap');
        moreWrap.append(btn('fb-btn fb-load-more', '加载更多（剩余 ' + (rows.length - pickerWordLimit) + ' 词）', () => { pickerWordLimit += 150; paint(); }));
        stageBody.append(moreWrap);
      }
      if (!rows.length) stageBody.append(make('div', 'vx-empty-state', '暂无生词'));
    };

    countBtn.onclick = () => {
      if ((chosen.size + unlinkedCount) === 0 && !pickedView) return;
      pickedView = !pickedView;
      recount();
      paint();
    };
    clearAllBtn.onclick = () => {
      if (!chosen.size) return;
      chosen.clear();
      chosenFrom.clear();
      chosenRow.clear();
      pickedView = false;
      recount();
      paint();
    };
    clearSearchBtn.onclick = () => {
      search.value = '';
      clearSearchBtn.hidden = true;
      pickerWordLimit = 150;
      paint();
      search.focus?.();
    };
    search.oninput = search.onsearch = () => {
      if (pickedView) pickedView = false;
      pickerWordLimit = 150;
      paint();
    };

    paintBanks(); paint(); recount();
    let applying = false;
    const addBtn = btnSpan('fb-btn pri', '加入', async () => {
      if (applying) return;
      applying = true; addBtn.disabled = true;
      try {
        if (pendingSelectionOps.size > 0) {
          const failBefore = failedSelectionOps;
          while (pendingSelectionOps.size > 0) {
            await Promise.allSettled([...pendingSelectionOps]);
          }
          if (failedSelectionOps > failBefore) return;
        }
        const keepRaw = items.filter(x => !x.vocab_id || chosen.has(pickIdOf(x))).map(x => { const pid = pickIdOf(x), r = chosenRow.get(pid) || selectable.get(pid), from = chosenFrom.get(pid); return r && from ? {...x, ...fromRow(r, from)} : x; });
        const have = new Set(keepRaw.map(x => pickIdOf(x)).filter(Boolean));
        const addedRaw = [...chosen].filter(id => !have.has(id) && (chosenRow.has(id) || selectable.has(id))).map(id => fromRow(chosenRow.get(id) || selectable.get(id), chosenFrom.get(id)));
        let orderedAdded;
        try { orderedAdded = await feedbackOrder(addedRaw); }
        catch (e) { flash('读取反馈词序失败：' + (e.message || e), true); return; }
        const merged = [], keyToIdx = new Map();
        for (const it of keepRaw) {
          const k = entryKey(it);
          if (!k || keyToIdx.has(k)) continue;
          keyToIdx.set(k, merged.length); merged.push(it);
        }
        for (const it of orderedAdded) {
          const k = entryKey(it);
          if (!k) continue;
          if (keyToIdx.has(k)) {
            const idx = keyToIdx.get(k);
            if (!merged[idx].vocab_id && (it.vocab_id || it._pending)) merged[idx] = it;
            continue;
          }
          keyToIdx.set(k, merged.length); merged.push(it);
        }
        if (merged.length > MAX_QUIZ_ITEMS) { flash('单份抽背清单最多 ' + MAX_QUIZ_ITEMS + ' 项，请精简后再加入', true); return; }
        try { await materializeItems(merged); }
        catch (e) { flash('保存新词到单词库失败：' + (e.message || e), true); return; }
        let finalMerged = merged;
        if (!isMultiBatchPhase(opts?.phase)) {
          try { finalMerged = flattenGroupedItems(await feedbackOrder(merged), {phase: opts?.phase}); }
          catch (e) { flash('读取反馈词序失败：' + (e.message || e), true); return; }
        }
        items.splice(0, items.length, ...finalMerged);
        const doneRes = done();
        o.close();
        if (doneRes && typeof doneRes.then === 'function') await doneRes;
      } finally {
        applying = false; addBtn.disabled = false;
      }
    }, '加入清单');
    o.foot.append(footLeft, btnSpan('fb-btn', '取消', () => o.close()), addBtn);
  }

  // ---------- Quiz ----------
  // A scrolling list: read the Chinese (or English), tap ✗ on the ones the student gets wrong, then 完成.
  // Only explicit marks count. Drafts and completed results are committed locally first.
  async function startQuiz(student, phase, items, done, opts = {}) {
    const reQuiz = !!opts?.reQuiz, keepDraft = !!opts?.keepDraft, partialGroup = !!opts?.partialGroup;
    const batchKey = opts?.batchKey ? String(opts.batchKey) : '';
    const owner = activeOwner || (mode === 'preview' ? 'preview' : null);
    if (!owner) { flash('请先登录工作台', true); return; }
    const key = draftKey(owner, curDay(), student, phase, batchKey);
    let stored = null;
    if (!reQuiz && !keepDraft) {
      try { stored = await localRecord(key); } catch (e) { flash(e.message, true); return; }
    }
    const resume = stored?.value?.state === 'draft' ? stored.value : null;
    if (resume) items = JSON.parse(JSON.stringify(resume.payload.items));
    else if (Array.isArray(items) && items.length && (!isMultiBatchPhase(phase) || isInCourseExtra(items, phase))) items = flattenGroupedItems(items, {phase});
    if (!Array.isArray(items) || !items.length) { flash('当前清单没有可抽背的单词', true); return; }
    if (items.length > MAX_QUIZ_ITEMS) { flash('单次抽背最多 ' + MAX_QUIZ_ITEMS + ' 项，请先删减清单后再开始', true); return; }
    let quizLayout = groupQuizItemsLikeStudentPage(items);
    if (!resume) {
      items = quizLayout.orderedItems.slice();
      quizLayout = groupQuizItemsLikeStudentPage(items);
    }
    const marks = new Map((resume?.payload?.marks || []).map(m => {
      const rs = normQuizReasons(m);
      return [m.index, m.result === 'wrong' ? {result: 'wrong', reasons: rs, reason: rpcSafeQuizReason(rs) || ''} : {result: m.result}];
    }));
    const sessionId = resume?.session_id || uuid(), listDay = resume?.payload?.list_day || curDay();
    let revision = resume?.revision || 0;
    let finishing = false, choosingFinish = false, summaryShown = false;
    let hide = resume?.payload?.hide || localStorage.getItem('wayon-vocab-hide') || 'none';
    const extraQuizLessons = extraCourseLessons(items, phase, resume?.payload?.course_lessons);
    const extraQuizLabel = extraQuizLessons.length > 1
      ? formatLessonsTitle(extraQuizLessons)
      : (extraQuizLessons.length === 1 ? lessonTag(extraQuizLessons[0]) : '');
    const quizModalTitle = extraQuizLabel
      ? (displayStudent(student) + ' · ' + extraQuizLabel + (reQuiz ? ' 错词复抽' : '') + ' · ' + items.length + ' 项')
      : (displayStudent(student) + ' · ' + phase + (reQuiz ? '错词复抽' : '抽背') + ' · ' + items.length + ' 项');
    const o = overlay(quizModalTitle, {
      onClose: () => {
        if (finishing || choosingFinish) return false;
        if (summaryShown) { done(); return true; }
        return !marks.size || confirm('不保存这次抽背结果？');
      }
    });
    o.ov.classList.add('vx-quizov');
    const orderedItems = quizLayout.orderedItems;
    const makeQuizCopyBtn = (cls, svgIcon, tip, getText, emptyMsg, unitLabel, fallbackTitle, flashTextFn = null) => {
      let resetTimer = 0;
      const b = iconBtn(cls, svgIcon, async () => {
        const txt = getText();
        if (!txt) { flash(emptyMsg, true); return; }
        const ok = await copyPlain(txt);
        if (ok) {
          flash(typeof flashTextFn === 'function' ? flashTextFn(txt) : ('已复制 ' + txt.split('\n').length + ' ' + unitLabel));
          b.innerHTML = SVG_ICON.check;
          b.dataset.copied = '1';
          clearTimeout(resetTimer);
          resetTimer = setTimeout(() => { if (b.isConnected) b.innerHTML = svgIcon; delete b.dataset.copied; }, 1200);
          return;
        }
        const pop = overlay(fallbackTitle + ' · ' + displayStudent(student));
        pop.body.append(make('pre', 'fb-body', txt));
        pop.foot.append(btn('fb-btn', '关闭', pop.close));
      }, tip, tip);
      return b;
    };
    const makeQuizShareBtn = () => {
      const tip = '生成当前词单发音链接';
      let resetTimer = 0;
      const b = iconBtn('vx-share-link', SVG_ICON.shareLink, async () => {
        const res = await invokeVocabShare(orderedItems, shareOptsForList(orderedItems, phase, listDay), b);
        if (res?.url) {
          b.innerHTML = SVG_ICON.check;
          b.dataset.copied = '1';
          clearTimeout(resetTimer);
          resetTimer = setTimeout(() => { if (b.isConnected) b.innerHTML = SVG_ICON.shareLink; delete b.dataset.copied; }, 1200);
        }
        return res;
      }, tip, tip);
      return b;
    };
    const makeQuizAllCopyBtn = () => {
      if (!isTableImageVocabRows(orderedItems)) {
        return makeQuizCopyBtn('vx-copy-all', SVG_ICON.copy, '复制全部词单（含中文）', () => selectedListCopyText(student, phase, orderedItems, listDay), '当前清单没有可复制的单词', '项', '复制全部词单', () => '已复制 ' + orderedItems.length + ' 项');
      }
      const tip = '复制表格图（可直接粘贴发微信）';
      let resetTimer = 0;
      const b = iconBtn('vx-copy-all', SVG_ICON.copy, async () => {
        if (!orderedItems.length) { flash('当前清单没有可复制的单词', true); return; }
        const baseLabel = extraQuizLabel || displayListLabel(orderedItems, phase);
        const tblLabel = reQuiz && !/错词/.test(baseLabel) ? (baseLabel + ' 错词复抽') : baseLabel;
        const ok = await copySatTableImage(orderedItems, vocabTableImageOpts(displayStudent(student) + ' · ' + tblLabel, orderedItems.length));
        if (ok) {
          b.innerHTML = SVG_ICON.check;
          b.dataset.copied = '1';
          clearTimeout(resetTimer);
          resetTimer = setTimeout(() => { if (b.isConnected) b.innerHTML = SVG_ICON.copy; delete b.dataset.copied; }, 1200);
          return;
        }
        const pop = overlay('复制全部词单 · ' + displayStudent(student));
        pop.body.append(make('pre', 'fb-body', satTableTsv(orderedItems)));
        pop.foot.append(btn('fb-btn', '关闭', pop.close));
      }, tip, tip);
      return b;
    };
    const copyPair = make('div', 'vx-copy-pair');
    copyPair.append(
      makeQuizShareBtn(),
      makeQuizAllCopyBtn(),
      makeQuizCopyBtn('vx-copy-en', SVG_ICON.copyEn, '复制所有英文单词', () => quizAllEnglishText(orderedItems), '当前清单没有可复制的英文单词', '个英文单词', '复制所有英文单词'),
      makeQuizCopyBtn('vx-copy-zh', SVG_ICON.copyZh, '复制所有中文', () => quizAllChineseText(orderedItems), '当前清单没有可复制的中文', '条中文', '复制所有中文')
    );
    const closeBtnEl = o.head.querySelector('.vx-close');
    const sep1 = make('span', 'vx-head-sep'); sep1.setAttribute('aria-hidden', 'true');
    const sep2 = make('span', 'vx-head-sep'); sep2.setAttribute('aria-hidden', 'true');
    o.head.insertBefore(copyPair, closeBtnEl);
    o.head.insertBefore(sep1, closeBtnEl);
    let accent = getVocabAccent();
    const accentToggle = make('div', 'fb-tabs vx-accent');
    accentToggle.setAttribute('role', 'group');
    accentToggle.setAttribute('aria-label', '发音口音');
    const paintAccent = () => {
      accentToggle.textContent = '';
      [['us', '美', '美式发音'], ['uk', '英', '英式发音']].forEach(([k, t, tip]) => {
        const b = btnSpan(accent === k ? 'on' : '', t, () => {
          if (accent === k) return;
          accent = setVocabAccent(k);
          stopQuizSpeech();
          paintAccent();
        }, tip, tip);
        b.dataset.accent = k;
        b.setAttribute('aria-pressed', String(accent === k));
        accentToggle.append(b);
      });
    };
    paintAccent();
    o.head.insertBefore(accentToggle, closeBtnEl);
    const tools = make('div', 'fb-tabs vx-hide');
    tools.setAttribute('role', 'group');
    tools.setAttribute('aria-label', '显示模式');
    const paintTools = () => {
      tools.textContent = '';
      [
        ['none', SVG_ICON.view, '全显', '全显 · 同时显示中英文'],
        ['en', SVG_ICON.hideEn, '遮英文', '遮英文 · 看中文默英文（点击单行可偷看）'],
        ['zh', SVG_ICON.hideZh, '遮中文', '遮中文 · 看英文背释义（点击单行可偷看）'],
      ].forEach(([k, svg, label, tip]) => {
        const b = make('button', hide === k ? 'on' : '');
        b.type = 'button';
        b.innerHTML = svg;
        b.dataset.hideMode = k;
        b.dataset.tip = tip;
        b.title = tip;
        b.setAttribute('aria-label', label);
        b.setAttribute('aria-pressed', String(hide === k));
        b.onclick = () => { hide = k; try { localStorage.setItem('wayon-vocab-hide', k); } catch {} paintTools(); list.dataset.hide = k; };
        tools.append(b);
      });
    };
    o.head.insertBefore(tools, closeBtnEl);
    o.head.insertBefore(sep2, closeBtnEl);
    const allRight = iconBtn('vx-allright', SVG_ICON.checkAll, () => { items.forEach((_, i) => { if (!marks.has(i)) marks.set(i, {result: 'right'}); }); painters.forEach(p => p()); recount(); }, '全对', '全部标对');
    o.head.insertBefore(allRight, closeBtnEl);
    const quit = () => o.requestClose();
    o.head.querySelector('.vx-close').onclick = quit;
    const list = make('div', 'vx-list'); list.dataset.hide = hide; o.body.append(list);
    const painters = [], recount = () => {};
    for (const subjGroup of quizLayout.subjects) {
      if (quizLayout.hasSubjects) {
        const subjHead = make('h3', 'vx-subject-head');
        subjHead.dataset.subject = subjGroup.subject;
        subjHead.append(
          make('span', 'vx-subject-title', subjGroup.subject + ' 👇'),
          make('span', 'vx-subject-count', subjGroup.count + ' 项')
        );
        list.append(subjHead);
      }
      for (const sec of subjGroup.sections) {
        if (sec.heading) {
          const secHead = make('h4', 'vx-section');
          secHead.append(
            make('span', 'vx-section-title', sec.heading),
            make('span', 'vx-section-count', sec.entries.length + ' 项')
          );
          list.append(secHead);
        }
        sec.entries.forEach(({it, origIdx: i, displayIdx}, idxInSec) => {
          const row = make('div', 'vx-q' + (it.wrong ? ' was-wrong' : ''));
          row.dataset.index = String(displayIdx);
          if (idxInSec === 0) {
            if (sec.heading) row.dataset.secHeadedFirst = '1';
            else row.dataset.secUnheadedFirst = '1';
          }
          if (idxInSec === sec.entries.length - 1) row.dataset.secLast = '1';
          const secType = quizStudentSection(it) || entrySection(it);
          const cleanMeaningOf = x => String(x?.meaning ?? entryMeta(x)?.meaning ?? '').replace(/\s*[⭕◯○]\uFE0F?\s*$/u, '').trim();
          if (secType === '句子背诵') row.dataset.kind = 'sentence';
          else if (entrySection(it) === '发音' && !it.meaning) row.dataset.kind = 'pronunciation';
          else if (secType === '发音' && !cleanMeaningOf(it)) row.dataset.kind = 'pronunciation';
          const no = make('span', 'vx-no', String(displayIdx + 1));
          const text = make('div', 'vx-text');
          const en = make('div', 'vx-en'), zh = make('div', 'vx-zh'), notesWrap = make('div', 'vx-notes');
          const paintText = () => {
            en.textContent = '';
            const wordEl = make('b', '', it.word);
            wordEl.lang = 'en';
            en.append(wordEl);
            const np = normPos(it.pos || entryMeta(it)?.pos || '');
            if (np) en.append(' ', make('small', 'vx-pos', np.endsWith('.') ? np : np + '.'));
            const mTxt = cleanMeaningOf(it);
            zh.textContent = mTxt;
            zh.hidden = !mTxt;
            notesWrap.textContent = '';
            const ns = quizStudentNotes(it);
            ns.forEach(t => notesWrap.append(make('div', 'vx-note', t)));
            notesWrap.hidden = !ns.length;
          };
          paintText(); text.title = '双击修改';
          text.ondblclick = e => { e.preventDefault(); getSelection()?.removeAllRanges(); row.classList.remove('peek'); editItem(it, () => { paintText(); paintRow(); }, {day: listDay, student, phase}); };
          text.append(en, zh, notesWrap);
          const speak = make('button', 'vx-speak');
          speak.type = 'button';
          speak.innerHTML = SVG_ICON.speaker;
          speak.title = '朗读发音';
          speak.dataset.tip = '朗读发音';
          speak.setAttribute('aria-label', '朗读：' + it.word);
          speak.setAttribute('aria-pressed', 'false');
          speak.onclick = e => { e.stopPropagation(); speakQuizItem(it, speak); };
          speak.ondblclick = e => { e.stopPropagation(); };
          const ok = btn('vx-ok', '✓', () => { if (marks.get(i)?.result === 'right') marks.delete(i); else marks.set(i, {result: 'right'}); paintRow(); recount(); }, '答对：' + it.word, '标为答对');
          const x = btn('vx-x', '✗', () => { if (marks.get(i)?.result === 'wrong') marks.delete(i); else marks.set(i, {result: 'wrong', reasons: [], reason: ''}); paintRow(); recount(); }, '答错：' + it.word, '标为答错');
          const reasons = make('div', 'vx-why');
          const paintRow = () => {
            const m = marks.get(i);
            row.classList.toggle('wrong', m?.result === 'wrong'); row.classList.toggle('right', m?.result === 'right');
            ok.setAttribute('aria-pressed', String(m?.result === 'right')); x.setAttribute('aria-pressed', String(m?.result === 'wrong'));
            speak.setAttribute('aria-label', '朗读：' + it.word);
            reasons.textContent = '';
            if (m?.result === 'wrong') {
              const cur = normQuizReasons(m);
              QUIZ_REASON_ORDER.forEach(r => {
                const active = cur.includes(r);
                const b = btn(active ? 'on' : '', r, () => {
                  const next = active ? cur.filter(v => v !== r) : QUIZ_REASON_ORDER.filter(v => v === r || cur.includes(v));
                  m.reasons = next;
                  m.reason = rpcSafeQuizReason(next) || '';
                  paintRow();
                });
                b.setAttribute('aria-pressed', String(active));
                reasons.append(b);
              });
            }
          };
          painters.push(paintRow);
          text.onclick = () => row.classList.toggle('peek');
          const main = make('div', 'vx-main');
          main.append(text, reasons);
          row.append(no, main, speak, ok, x); list.append(row); paintRow();
        });
      }
    }
    paintTools(); recount();
    const finishClick = async () => {
      if (finishing || choosingFinish) return;
      const unmarked = items.length - marks.size;
      if (unmarked > 0) {
        choosingFinish = true;
        let choice = 'cancel';
        try {
          const w = [...marks.values()].filter(m => m.result === 'wrong').length;
          const r = [...marks.values()].filter(m => m.result === 'right').length;
          choice = await askFinishChoice({unmarked, right: r, wrong: w, total: items.length});
        } finally {
          choosingFinish = false;
        }
        if (choice === 'cancel') return;
        if (choice === 'mark_all') {
          items.forEach((_, i) => { if (!marks.has(i)) marks.set(i, {result: 'right'}); });
          painters.forEach(p => p());
          recount();
        }
      }
      await finish('completed');
    };
    o.foot.append(
      ...(reQuiz || keepDraft ? [] : [iconBtn('vx-draft', SVG_ICON.saveDraft, () => finish('draft'), '暂存', '暂存进度')]),
      iconBtn('pri vx-finish', SVG_ICON.check, finishClick, '完成并保存', '完成并保存')
    );
    if (resume) { requestAnimationFrame(() => { o.body.scrollTop = resume.payload.scroll_top || 0; }); flash('已恢复暂存'); }
    async function finish(state) {
      if (finishing) return;
      finishing = true; o.ov.querySelectorAll('button').forEach(b => { b.disabled = true; });
      const now = new Date();
      const day = bjDay(now), savedAt = now.toISOString();
      const wrong = items.filter((_, i) => marks.get(i)?.result === 'wrong'), right = [...marks.values()].filter(m => m.result === 'right').length;
      // "陈书进_阅读L3_11/7" (student_course+lesson no_quiz date), then every word with ✅ / ❌ (+ reason) as marked.
      const counts = new Map(); items.forEach(it => { if (it.lesson_id) counts.set(it.lesson_id, (counts.get(it.lesson_id) || 0) + 1); });
      const main = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
      const treatAsInCourse = !isMultiBatchPhase(phase) || isInCourseExtra(items, phase);
      const lesson = treatAsInCourse ? (main && (index || []).find(l => l.id === main[0])) : null;
      const courseLessons = treatAsInCourse ? resolveLessons(items, {phase, fallbackLessons: resume?.payload?.course_lessons}) : [];
      const defaultMultiTitle = phase === '错词' ? '错词复抽' : '补充';
      const resumeCourse = treatAsInCourse && phase === '补充' && resume?.payload?.course === '补充' && resume?.payload?.course_no == null ? '' : (resume?.payload?.course || '');
      const course = !treatAsInCourse && !resumeCourse ? defaultMultiTitle : resumeCourse || (lesson ? subjectOf(lesson.subject) : subjectOf(todaysCourse(student)) || phase);
      const courseNo = resumeCourse && resume?.payload && 'course_no' in resume.payload ? resume.payload.course_no : lesson ? lessonNo(lesson.title) : null;
      const text = quizCopyText(student, course, courseNo, day, items, marks, {lessons: courseLessons, phase});
      const payload = {schema: 1, session_id: sessionId, state, student, phase, list_day: listDay, day, saved_at: savedAt,
        items: JSON.parse(JSON.stringify(items)), marks: [...marks].map(([index, m]) => {
          if (m.result !== 'wrong') return {index, result: m.result, reason: null};
          const rs = normQuizReasons(m);
          return {index, result: 'wrong', reason: rpcSafeQuizReason(rs), ...(rs.length ? {reasons: rs} : {})};
        }),
        text, course, course_no: courseNo, ...(courseLessons.length ? {course_lessons: courseLessons} : {}),
        hide, direction: hide === 'zh' ? 'en-zh' : 'zh-en', scroll_top: o.body.scrollTop, ...(reQuiz ? {re_quiz: true} : {})};
      let snapshot;
      const snapshotKey = 'snapshot:' + owner + ':' + uuid();
      try {
        snapshot = {id: snapshotKey.split(':').at(-1), owner_id: owner, session_id: sessionId, revision: revision + 1, state, day, student, phase,
          payload, payload_hash: await sha256(JSON.stringify(payload))};
        const records = (reQuiz || keepDraft)
          ? [{key: snapshotKey, owner, status: 'pending', value: snapshot}]
          : [{key, owner, status: state, value: snapshot}, {key: snapshotKey, owner, status: 'pending', value: snapshot}];
        if (state === 'completed' && !reQuiz) {
          records.push({key: 'result:' + key, owner, status: 'completed', value: snapshot});
          if (phase === '课前' || phase === '课后' || phase === '补充' || phase === '错词') {
            const hKey = phaseHistoryKey(owner, day, student, phase);
            const prevH = await localRecord(hKey);
            const merged = mergeCompletedSessions(prevH?.value, snapshot, [], day);
            records.push({key: hKey, owner, status: 'completed', value: merged});
          }
        }
        await localRecords(records); revision++;
      } catch (e) { finishing = false; o.ov.querySelectorAll('button').forEach(b => { b.disabled = false; }); flash('本机未能保存，请保留当前窗口重试', true); return; }
      setTimeout(() => void flushVocabBackups(owner), 0);
      if (state === 'draft') { finishing = false; o.close(); flash('已暂存本机'); done(); return; }
      stopQuizSpeech();
      finishing = false; summaryShown = true;
      copyPair.remove(); sep1.remove(); accentToggle.remove(); tools.remove(); sep2.remove(); allRight.remove(); Object.assign(o.head.querySelector('.vx-close'), {disabled: false, onclick: () => o.requestClose()});
      marks.forEach((m, i) => { items[i].wrong = m.result === 'wrong'; });
      const totalCount = items.length;
      wrongSourceCache.clear();
      if (isMultiBatchPhase(phase) && !reQuiz && !keepDraft) {
        const suppCacheKey = listDay + '|' + student;
        const cachedMulti = listCache.get(suppCacheKey)?.[phase];
        const sig = list => JSON.stringify((list || []).map(x => String(x.word || '').trim().toLowerCase()));
        if (Array.isArray(cachedMulti) && cachedMulti.length && sig(cachedMulti) === sig(items)) {
          cachedMulti.splice(0);
          saveList(listDay, student, phase, {items: cachedMulti, immediate: true});
        } else if (phase === '补充' && batchKey && Array.isArray(cachedMulti) && cachedMulti.length) {
          const remaining = batchKey.startsWith('L:')
            ? cachedMulti.filter(x => x?.lesson_id !== batchKey.slice(2))
            : cachedMulti.filter(x => Boolean(x?.lesson_id));
          if (remaining.length !== cachedMulti.length) {
            cachedMulti.splice(0, cachedMulti.length, ...remaining);
            saveList(listDay, student, phase, {items: cachedMulti, immediate: true});
          }
        }
        if (phase === '错词') { freshWrongLists.delete(suppCacheKey); wrongPanelOpen.delete(suppCacheKey); }
        else if (!Array.isArray(cachedMulti) || !cachedMulti.length) freshSuppLists.delete(suppCacheKey);
      }
      // 完成 means the check happened, whether or not every word got a mark; an empty session ticks nothing.
      if (!reQuiz && !partialGroup) markChecked(student, phase, snapshot);
      list.textContent = ''; o.foot.textContent = '';
      const sum = make('div', 'vx-summary'); sum.append(make('div', 'fb-meta', '✅ ' + right + ' · ❌ ' + wrong.length + ' · 未标 ' + (totalCount - marks.size)), make('pre', '', text));
      list.append(sum);
      const status = make('span', 'fb-meta', owner === 'preview' ? '已存本机' : '已存本机 · 正在备份');
      backupListeners.set(snapshotKey, value => { if (!status.isConnected) return false; status.textContent = value; });
      let sumCopyReset = 0;
      const sumCopyBtn = iconBtn('pri vx-sum-copy', SVG_ICON.copy, async () => {
        const ok = await copyPlain(text);
        flash(ok ? '已复制' : '复制失败', !ok);
        if (ok) {
          sumCopyBtn.innerHTML = SVG_ICON.check;
          sumCopyBtn.dataset.copied = '1';
          clearTimeout(sumCopyReset);
          sumCopyReset = setTimeout(() => { if (sumCopyBtn.isConnected) sumCopyBtn.innerHTML = SVG_ICON.copy; delete sumCopyBtn.dataset.copied; }, 1200);
        }
      }, '复制结果', '复制抽背结果');
      o.foot.append(status, sumCopyBtn);
      if (wrong.length) o.foot.append(iconBtn('vq-retry-wrong', SVG_ICON.retryWrong, () => { o.close(); done(); startQuiz(student, phase, wrong, done, {reQuiz: true}); }, '重抽错词', '重抽错词'));
      o.foot.append(iconBtn('vx-sum-done', SVG_ICON.check, () => { o.close(); done(); }, '完成', '完成并关闭'));
    }
  }
  // Tick the existing 课前/课后 check for this student once a quiz is finished.
  function matchingQuizRows(student) {
    const display = typeof displayStudent === 'function' ? displayStudent : value => plainName(globalThis.wayonDisplayName?.(value) || value);
    return quizRows([]).filter(row => display(row[0]) === display(student));
  }
  function markChecked(student, phase, snapshot) {
    const display = typeof displayStudent === 'function' ? displayStudent : value => plainName(globalThis.wayonDisplayName?.(value) || value);
    const k = phase === '课前' ? 'pre' : phase === '课后' ? 'post' : '';
    const payload = snapshot?.payload, token = snapshot?.id;
    if (!k || snapshot?.state !== 'completed' || !token || payload?.day !== curDay() || payload?.list_day !== curDay()
        || display(payload.student) !== display(student) || payload.phase !== phase || !payload.items?.length || !payload.marks?.length
        || typeof quizRows !== 'function' || typeof qget !== 'function' || typeof qk !== 'function') return false;
    try {
      const rows = matchingQuizRows(student); if (rows.length !== 1) return false;
      const row = rows[0], q = qget(qk(row));
      // Persist the applied result with the existing private quiz fields. A later
      // manual untick, including on another device, must stay unticked.
      if (q.vocabEvidence?.[k] === token) return false;
      (q.vocabEvidence ||= {})[k] = token;
      const changed = !q[k]; q[k] = true; qsave();
      if (changed) {
        if (globalThis._wayonSuppressRender) globalThis.wayonVocabSync?.();
        else render();
      }
      return changed;
    } catch { return false; }
  }

  // ---------- Sidebar button and mounting ----------
  let mountObserver = null, mounting = false, libraryCacheIdleTimer = 0;
  function close() { open = false; calOpen = false; learnerQuery = ''; if (root) root.hidden = true; delete document.body.dataset.feedbackOpen; const b = document.getElementById('nav-feedback'); b?.classList.remove('on'); b?.setAttribute('aria-pressed', 'false'); }
  function closeLibrary() {
    libraryOpen = false;
    if (libraryRoot) libraryRoot.hidden = true;
    delete document.body.dataset.libraryOpen;
    const b = document.getElementById('nav-library');
    b?.classList.remove('on');
    b?.setAttribute('aria-pressed', 'false');
    if (libraryCacheIdleTimer) clearTimeout(libraryCacheIdleTimer);
    libraryCacheIdleTimer = setTimeout(() => {
      libraryCacheIdleTimer = 0;
      if (!libraryOpen) { allVocabCache = null; vocabCache.clear(); }
    }, 180000);
    if (typeof libraryCacheIdleTimer === 'object' && libraryCacheIdleTimer?.unref) libraryCacheIdleTimer.unref();
  }
  function openLibrary(subView = null) {
    if (libraryCacheIdleTimer) { clearTimeout(libraryCacheIdleTimer); libraryCacheIdleTimer = 0; }
    mount();
    close();
    globalThis.wayonLedger?.close?.();
    globalThis.wayonMemo?.close?.();
    globalThis.wayonMockExams?.close?.();
    globalThis.wayonAircon?.close?.();
    if (subView === 'vocab' || subView === 'passages' || subView === 'ielts' || subView === 'speaking' || subView === 'supplements') {
      if (libraryView !== subView) { vocabQuery = ''; vocabGroupOpen = null; }
      libraryView = subView;
    }
    libraryOpen = true;
    document.body.dataset.libraryOpen = 'true';
    if (libraryRoot) libraryRoot.hidden = false;
    const b = document.getElementById('nav-library');
    b?.classList.add('on');
    b?.setAttribute('aria-pressed', 'true');
    void renderLibraryPanel();
    if (libraryView === 'vocab' && mode === 'cloud' && index) void refreshCloudData({feedback: true});
  }
  function openAudit(ym) {
    mount();
    closeLibrary();
    globalThis.wayonLedger?.close?.();
    globalThis.wayonMemo?.close?.();
    globalThis.wayonMockExams?.close?.();
    globalThis.wayonAircon?.close?.();
    view = 'today';
    learnerOpen = null;
    calOpen = false;
    const targetYm = (typeof ym === 'string' && /^\d{4}-\d{2}$/.test(ym)) ? ym : (collectDay || today()).slice(0, 7);
    auditTargetYm = targetYm;
    auditChecklistOpen = true;
    if (!(collectDay || '').startsWith(targetYm)) {
      collectDay = targetYm === today().slice(0, 7) ? today() : targetYm + '-01';
    }
    calMonth = targetYm;
    const b = document.getElementById('nav-feedback');
    open = true;
    document.body.dataset.feedbackOpen = 'true';
    if (root) root.hidden = false;
    b?.classList.add('on');
    b?.setAttribute('aria-pressed', 'true');
    void renderPanel();
  }
  function mount() {
    if (mounting) return;
    mounting = true;
    try {
      const tabs = document.getElementById('tabs'), list = document.getElementById('list');
      if (tabs && list) {
        if (!root) { root = make('section'); root.id = 'feedback-panel'; root.hidden = !open; root.setAttribute('aria-label', '考勤'); list.before(root); }
        const notice = list.parentNode && [...list.parentNode.children].find(e => e.classList.contains('wayon-sync-notice'));
        if (notice && root.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING) notice.after(root);
        if (!libraryRoot) {
          libraryRoot = make('section');
          libraryRoot.id = 'library-panel';
          libraryRoot.hidden = !libraryOpen;
          libraryRoot.setAttribute('aria-label', '资料');
          if (typeof root.after === 'function') root.after(libraryRoot);
          if (!libraryRoot.parentNode) list.before(libraryRoot);
        }
        let b = document.getElementById('nav-feedback');
        if (!b) {
          b = make('button', 'wayon-icon-control' + (open ? ' on' : '')); b.id = 'nav-feedback'; b.type = 'button'; b.title = '考勤与课堂反馈'; b.dataset.tip = '考勤与课堂反馈'; b.setAttribute('aria-label', '考勤与课堂反馈'); b.setAttribute('aria-pressed', String(open));
          if (lastBadgeTodo) b.dataset.todo = lastBadgeTodo;
          b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5 M8 8h8 M8 12h5"/></svg>';
          b.onclick = () => {
            closeLibrary();
            open = true; document.body.dataset.feedbackOpen = 'true'; root.hidden = false; b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); renderPanel();
            if (mode === 'cloud' && index) void refreshCloudData({feedback: true});
          };
          const memo = document.getElementById('nav-memo'); if (memo) memo.before(b); else tabs.append(b);
        } else {
          if (lastBadgeTodo && b.dataset.todo !== lastBadgeTodo) b.dataset.todo = lastBadgeTodo;
          else if (!lastBadgeTodo && b.dataset.todo) delete b.dataset.todo;
          if (open && !b.classList.contains('on')) { b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); }
        }
        let libBtn = document.getElementById('nav-library');
        if (!libBtn) {
          libBtn = make('button', 'wayon-icon-control' + (libraryOpen ? ' on' : ''));
          libBtn.id = 'nav-library';
          libBtn.type = 'button';
          libBtn.title = '资料';
          libBtn.dataset.tip = '资料';
          libBtn.setAttribute('aria-label', '资料');
          libBtn.setAttribute('aria-pressed', String(libraryOpen));
          libBtn.innerHTML = SVG_ICON.library;
          libBtn.onclick = () => { openLibrary(); };
          const memo = document.getElementById('nav-memo');
          if (typeof b.after === 'function') b.after(libBtn);
          if (!libBtn.parentNode) { if (memo) memo.before(libBtn); else tabs.append(libBtn); }
        } else {
          if (b.nextElementSibling && b.nextElementSibling !== libBtn && typeof b.after === 'function') b.after(libBtn);
          if (libraryOpen && !libBtn.classList.contains('on')) { libBtn.classList.add('on'); libBtn.setAttribute('aria-pressed', 'true'); }
        }
      }
      decorateQuiz();
      syncPlanQuizHost();
      if (pageMode() === 'notice') { syncNoticePreQuizChips(); void ensureNoticePreQuizCounts(noticeDay()); }
    } finally {
      mountObserver?.takeRecords?.();
      mounting = false;
    }
  }
  let lessonMountsInited = false;
  function ensureLessonMountsInit() {
    if (lessonMountsInited || typeof globalThis.wayonLessonMounts?.init !== 'function') return;
    lessonMountsInited = true;
    try {
      globalThis.wayonLessonMounts.init({
        client: () => client(),
        mode: () => mode,
        getOwnerId: () => activeOwner,
        flash,
        formatDate: md,
        onLessonChanged: () => {
          index = null;
          dropMountsCache();
          if (open) void renderPanel();
          if (libraryOpen && libraryView === 'vocab' && !libraryRoot?.querySelector?.('.fb-vrow-edit, .fb-vocab-addbar, .fb-vrow.is-picked, .fb-vocab-dock:not([hidden])')) {
            void renderLibraryPanel();
          }
        },
      });
    } catch { lessonMountsInited = false; }
  }
  function start() {
    if (typeof globalThis.render === 'function' && !globalThis._wayonOrigRender) {
      globalThis._wayonOrigRender = globalThis.render;
      globalThis.render = function(...args) {
        if (globalThis._wayonSuppressRender) { globalThis.wayonVocabSync?.(); return; }
        return globalThis._wayonOrigRender.apply(this, args);
      };
    }
    ensureLessonMountsInit();
    mount();
    const checkLibraryHash = () => {
      const h = String(globalThis.location?.hash || '').toLowerCase();
      if (h === '#library' || h === '#vocab') openLibrary('vocab');
      else if (h === '#reading-library' || h === '#passages') openLibrary('passages');
      else if (h === '#speaking' || h === '#ielts-speaking') openLibrary('speaking');
    };
    globalThis.window?.addEventListener?.('hashchange', checkLibraryHash);
    checkLibraryHash();
    document.addEventListener('click', e => {
      const nav = e.target.closest?.('#tabs button');
      if (open && nav && nav.id !== 'nav-feedback') close();
      if (libraryOpen && nav && nav.id !== 'nav-library') closeLibrary();
      if (e.target.closest?.('#nav-ledger, #wayon-rules-btn')) {
        if (open) close();
        if (libraryOpen) closeLibrary();
      }
      if (open && calOpen && !e.target.closest?.('.fb-date-wrap')) { calOpen = false; renderPanel(); }
    }, true);
    document.addEventListener('keydown', e => {
      if (open && calOpen && e.key === 'Escape') { e.stopPropagation(); calOpen = false; renderPanel(); }
    });
    mountObserver = new MutationObserver(records => {
      if (Array.isArray(records) && records.length && document.getElementById('nav-feedback') && document.getElementById('nav-library') && root?.parentNode && libraryRoot?.parentNode) {
        const relevant = records.some(r => {
          const el = r.target?.nodeType === 1 ? r.target : r.target?.parentElement;
          if (el?.closest?.('.ux-plan-quiz .vq, .ux-notice-prequiz')) return false;
          if (el?.closest?.('.ux-past, #wayon-hover-tip, #memo-panel, #mocks-panel, #ledger-panel, #wayon-rules-dialog')) return false;
          return el === document.body || Boolean(el?.closest?.('#tabs, #list'));
        });
        if (!relevant) return;
      }
      mount();
    });
    mountObserver.observe(document.body, {childList: true, subtree: true});
    new MutationObserver(() => {
      const ds = document.body.dataset || {};
      if (open && (ds.airconOpen || ds.memoOpen || ds.mocksOpen || ds.ledgerOpen || ds.libraryOpen)) close();
      if (libraryOpen && (ds.airconOpen || ds.memoOpen || ds.mocksOpen || ds.ledgerOpen || ds.feedbackOpen)) closeLibrary();
    }).observe(document.body, {attributes: true, attributeFilter: ['data-aircon-open', 'data-memo-open', 'data-mocks-open', 'data-ledger-open', 'data-feedback-open', 'data-library-open']});
    window.addEventListener('online', () => { flushAllPendingSaves(); void flushVocabBackups(activeOwner); });
    window.addEventListener('pagehide', () => { stopQuizSpeech(); flushAllPendingSaves(); });
    let wait = 0;
    const isEditingFeedback = () => Boolean(
      isDragSelectingWords ||
      (open && root?.querySelector('.fb-edit, .fb-paste, .fb-att-panel, .fb-word-edit, .fb-wedit, .fb-vrow-edit, .fb-vocab-addbar, .fb-vrow.is-picked')) ||
      (libraryOpen && libraryRoot?.querySelector('.fb-vrow-edit, .fb-vocab-addbar, .fb-vrow.is-picked, .fb-vocab-dock:not([hidden]), .fb-vlesson[open]'))
    );
    const hasQuizSurface = () => pageMode() === 'quiz' || (isEmbedQuizMode() && Boolean(document.querySelector?.('.ux-plan-quiz .vq')));
    const refreshAfterAuthOrData = () => {
      if (wait) { clearInterval(wait); wait = 0; }
      const prevOwner = activeOwner;
      mode = 'pending';
      void ready().then(nextMode => {
        if (nextMode !== 'cloud' && nextMode !== 'preview') activeOwner = null;
        if (activeOwner !== prevOwner) { billingMonthsCache = null; billingMonthsLoading = null; }
        if (prevOwner && activeOwner !== prevOwner) {
          index = null; allVocabCache = null; bodies.clear(); lessonBodyInFlight.clear(); customWords.clear(); vocabCache.clear(); listCache.clear(); listInFlight.clear();
          ignored = null; kinds = null; kindNames.clear(); dayActiveQuiz.clear(); preQuizCountCache.clear(); preQuizSigCache.clear(); preQuizCountLoaded.clear(); preQuizHoldRerendered.clear(); suppCloudCache.clear(); sessionCloudCache.clear(); freshSuppLists.clear();
          billingMonthsCache = null; billingMonthsLoading = null; exemptLocalByYm.clear(); attendanceLocalByYm.clear(); attendanceClearedByYm.clear();
        }
        dayActiveLoaded.clear();
        preQuizCountLoaded.clear();
        void updateBadge();
        if (open && !isEditingFeedback()) renderPanel();
        if (libraryOpen && libraryView === 'vocab' && !isEditingFeedback()) void renderLibraryPanel();
        decorateQuiz();
        syncPlanQuizHost();
        if (pageMode() === 'notice') { syncNoticePreQuizChips(); void ensureNoticePreQuizCounts(noticeDay(), true); }
        refreshVocabLists();
      });
    };
    window.addEventListener('wayon-refresh-ready', refreshAfterAuthOrData);
    let lastRefreshUpdatedAt = 0;
    window.addEventListener('wayon-refresh-updated', () => {
      if (mode === 'cloud') {
        const now = Date.now();
        const allowForce = now - lastRefreshUpdatedAt >= 5000;
        if (allowForce) lastRefreshUpdatedAt = now;
        void refreshCloudData({force: allowForce, feedback: true, quiz: hasQuizSurface()});
        if (pageMode() === 'notice') void ensureNoticePreQuizCounts(noticeDay(), true);
      } else {
        void updateBadge();
        if (open && view === 'today' && !isEditingFeedback()) renderPanel();
        if (libraryOpen && libraryView === 'vocab' && !isEditingFeedback()) void renderLibraryPanel();
      }
    });
    window.addEventListener('wayon-checks-applied', e => {
      if (mode === 'cloud' && hasQuizSurface() && (!e?.detail?.day || e.detail.day === curDay())) {
        void refreshCloudData({quiz: true});
      }
    });
    setInterval(() => { if (!document.hidden) void updateBadge({force: !isEditingFeedback()}); }, 300000);   // a lesson ending turns into a reminder without a reload
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { flushAllPendingSaves(); return; }
      void flushVocabBackups(activeOwner);
      if (mode === 'cloud') {
        void refreshCloudData({feedback: true, quiz: hasQuizSurface()});
        if (pageMode() === 'notice') void ensureNoticePreQuizCounts(noticeDay(), true);
      } else void updateBadge();
    });
    window.addEventListener('focus', () => {
      if (!document.hidden && mode === 'cloud') {
        void refreshCloudData({feedback: true, quiz: hasQuizSurface()});
        if (pageMode() === 'notice') void ensureNoticePreQuizCounts(noticeDay(), true);
      }
    });
    let tries = 0;
    wait = setInterval(() => {
      if (client() || ++tries > 60) {
        clearInterval(wait); wait = 0;
        mode = 'pending'; dayActiveLoaded.clear(); preQuizCountLoaded.clear();
        if (open && !isEditingFeedback()) renderPanel(); else void updateBadge();
        if (libraryOpen && libraryView === 'vocab' && !isEditingFeedback()) void renderLibraryPanel();
        decorateQuiz();
        syncPlanQuizHost();
        if (pageMode() === 'notice') { syncNoticePreQuizChips(); void ensureNoticePreQuizCounts(noticeDay(), true); }
        refreshVocabLists();
      }
    }, 1000);
  }
  let lastFeedbackRefreshAt = 0, lastQuizRefreshAt = 0, feedbackRefreshing = false, quizRefreshing = false;
  const isInteractingFeedback = () => Boolean(
    isDragSelectingWords ||
    (open && root && (
      root.querySelector?.('.fb-edit, .fb-paste, .fb-att-panel, .fb-word-edit, .fb-wedit, .fb-vrow-edit, .fb-vocab-addbar, .fb-vrow.is-picked') ||
      (document.activeElement && root.contains?.(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName || ''))
    )) ||
    (libraryOpen && libraryRoot && (
      libraryRoot.querySelector?.('.fb-vrow-edit, .fb-vocab-addbar, .fb-vrow.is-picked, .fb-vocab-dock:not([hidden]), .fb-vlesson[open]') ||
      (document.activeElement && libraryRoot.contains?.(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName || ''))
    ))
  );
  async function refreshCloudData({force = false, feedback = false, quiz = false} = {}) {
    if (mode !== 'cloud') return;
    const now = Date.now();
    if (feedback && !feedbackRefreshing && (force || now - lastFeedbackRefreshAt >= 15000)) {
      if (!isInteractingFeedback() && !document.querySelector?.('.vx-overlay')) {
        feedbackRefreshing = true;
        lastFeedbackRefreshAt = now;
        try {
          const tasks = [lessonIndex(true), loadBillingSchedules(true)];
          if (libraryOpen && libraryView === 'vocab') tasks.push(loadAllVocab(true), loadAllLessonMounts(true));
          else { allVocabCache = null; dropMountsCache(); }
          await Promise.all(tasks);
          if (document.querySelector?.('.vx-overlay')) return;
          bodies.clear(); customWords.clear(); vocabCache.clear();
          void updateBadge();
          if (open && !isInteractingFeedback()) void renderPanel();
          if (libraryOpen && libraryView === 'vocab' && !isInteractingFeedback()) void renderLibraryPanel();
        } catch {}
        finally { feedbackRefreshing = false; }
      }
    }
    if (quiz && !quizRefreshing && (force || now - lastQuizRefreshAt >= 15000)) {
      if (!document.querySelector('.vx-overlay') && saveTimers.size === 0 && pendingSaves.size === 0 && savingListKeys.size === 0) {
        quizRefreshing = true;
        lastQuizRefreshAt = now;
        try {
          const day = curDay();
          for (const k of [...listCache.keys()]) {
            const busyKey = [...savingListKeys].some(sk => sk.startsWith(k + '|')) || [...pendingSaves.keys()].some(pk => pk.startsWith(k + '|'));
            if (!busyKey) listCache.delete(k);
          }
          sessionCloudCache.clear();
          suppCloudCache.clear();
          dayActiveLoaded.delete(day);
          preQuizCountLoaded.delete(day);
          await loadDayActiveQuizStudents(day);
          if (document.querySelector('.vx-overlay') || saveTimers.size > 0 || pendingSaves.size > 0 || savingListKeys.size > 0) return;
          document.querySelectorAll('.vq').forEach(v => {
            if (!v.dataset.student || isTypingInVq(v)) return;
            const paste = v.querySelector('.vq-paste textarea');
            if (paste && paste.value && paste.value.trim()) return;
            void fillLists(v, v.dataset.student);
          });
        } catch {}
        finally { quizRefreshing = false; }
      }
    }
  }
  globalThis.wayonVocab = {parseFeedback, lessonNo, subjectOf, learnersFor};
  Object.assign(globalThis.wayonVocab, {formatLessonCode, displayLessonBadge, compareLessonsByFixedCode, byCourseOrder, parsePastedVocab, extractPastedLineMark, baseSubjectOf, close, openLibrary, closeLibrary, renderLibraryPanel, shareDailyBundleForStudent, openAudit, auditScheduleFeedback, getMonthAuditSummary, makeScheduleSlotKey, resolveBillingTeacherName, normalizeSlotKey, sessionRoster, sessionScheduledCount, isGroupSession, getAttendanceCheck, saveAttendanceCheck, formatAttendanceNote, applyAttendanceToRecord, recomputeBillingMetaFromRecords, isMonthEndWindow, speakableQuizText, splitQuizSpeakSegments, youdaoDictVoiceUrl, getVocabAccent, setVocabAccent, speakQuizItem, stopQuizSpeech, captureQuizExtra, applyQuizExtra, extraQuizStudents, openAddQuizStudent, decorateQuiz, syncPlanQuiz, syncPlanQuizHost, openNoticePreQuiz, copyNoticePreQuiz, shouldHoldNoticeOpen, ensureNoticePreQuizCounts, syncNoticePreQuizChips, syncQuizFolds, flushPendingLists: flushAllPendingSaves, refreshCloudData, pinyinInitials, buildLearnerSearchEntry, matchStudentSearch, matchLessonQuery, matchWordQuery, learnerMembers, canonicalMemberName, canonicalLearner, formatLearnerDisplay, findCrossBucketDuplicate, mergeVocabBuckets, renameVocabBucket, moveLessonToLearner, openOrganizeVocab, openAddToTodayQuizModal, sampleVocabRows, openVocabSampleModal, collectTodayDispatchCandidates, getActiveStudents: getLibraryStudents, displayStudent, addPronunciationWords, copyPlain, flash, syncExtraQuizCards, isSatSubject, isAllSatRows, isMountedVocabTitle, isMountedTableLesson, isTableImageVocabRows, vocabTableImageOpts, formatSatPos, satTableTsv, satTableHtml, copySatTable, renderSatTableCanvas, copySatTableImage, downloadSatTableImage});
  globalThis.wayonLibrary = {open: openLibrary, close: closeLibrary, isOpen: () => libraryOpen, getView: () => libraryView};
  if (typeof globalThis.wayonDailyMounts?.onChanged === 'function') {
    globalThis.wayonDailyMounts.onChanged(({day: changedDay}) => {
      if (changedDay && changedDay !== curDay()) return;
      document.querySelectorAll('.vq').forEach(v => {
        if (!v.dataset.student || isTypingInVq(v)) return;
        const paste = v.querySelector('.vq-paste textarea');
        if (paste && paste.value && paste.value.trim()) return;
        void fillLists(v, v.dataset.student);
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true}); else start();
})();
