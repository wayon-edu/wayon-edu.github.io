// 教务管理（协作共享，#nav-ledger / #ledger）与个人私密（仅管理员本人 + PBKDF2-SHA256 二级密码，#private）双空间。
// Zero private data lives in this file or any public page; academic tables and private tables are strictly separated.
(() => {
  if (globalThis.wayonLedger || typeof document === 'undefined') return;
  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const num = v => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  const fmtMoney = (v, masked) => masked ? '••••' : num(v).toLocaleString('zh-CN', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const fmtDays = v => {
    const n = num(v);
    return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
  };
  const fmtHours = v => {
    const n = num(v);
    return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
  };
  const fmtBytes = b => {
    const n = num(b);
    if (n <= 0) return '';
    if (n < 1048576) return `${Math.max(1, Math.round(n / 1024))} KB`;
    return `${Math.round(n / 104857) / 10} MB`;
  };

  const PBKDF2_ITERATIONS = 210000;
  const IDLE_LOCK_MS = 10 * 60 * 1000;
  const MIN_PIN_LEN = 4;
  const MAX_PIN_LEN = 64;
  const SPLIT_TEACHERS = new Set(['王银屏', '徐梓淞']);
  const BASE_PAY_DAYS = {1: 22, 2: 20, 3: 22, 4: 22, 5: 21, 6: 22, 7: 23, 8: 21, 9: 23, 10: 21, 11: 21, 12: 23};
  function resolveBasePayDays(yearMonth) {
    const m = /^(\d{4})-(\d{2})$/.exec(String(yearMonth || '').trim());
    if (!m) {
      const mo0 = Number(String(yearMonth || '').split('-')[1]) || 0;
      return BASE_PAY_DAYS[mo0] || 21;
    }
    const y = Number(m[1]), mo = Number(m[2]);
    if (y === 2026 && BASE_PAY_DAYS[mo]) return BASE_PAY_DAYS[mo];
    const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    let wd = 0;
    for (let d = 1; d <= days; d++) {
      const dow = new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
      if (dow >= 1 && dow <= 5) wd++;
    }
    return wd || 21;
  }
  const isForecastMonth = m => Boolean(m && m.meta && m.meta.is_forecast === true);
  const monthEndDate = ym => {
    const m = /^(\d{4})-(\d{2})$/.exec(String(ym || '').trim());
    if (!m) return '';
    const y = Number(m[1]), mo = Number(m[2]);
    if (mo < 1 || mo > 12) return '';
    try {
      if (typeof globalThis.Temporal?.PlainYearMonth?.from === 'function') {
        const pym = globalThis.Temporal.PlainYearMonth.from({year: y, month: mo, calendar: 'iso8601'});
        return pym.toPlainDate({day: pym.daysInMonth}).toString();
      }
    } catch {}
    const days = mo === 2
      ? ((y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 29 : 28)
      : ([4, 6, 9, 11].includes(mo) ? 30 : 31);
    return `${m[1]}-${m[2]}-${String(days).padStart(2, '0')}`;
  };
  const cleanStudentToken = raw => String(raw || '').trim().replace(/^[「『【\[]+/, '').replace(/[」』】\]]+$/, '').trim();
  const splitStudentTokens = raw => String(raw || '').replace(/＆/g, '&').split('&').map(cleanStudentToken).filter(Boolean);
  const longTermTargetNames = (name, info) => {
    const list = Array.isArray(info?.names) && info.names.length
      ? info.names
      : String(name || '').split(/[+＋&＆]/);
    return new Set(list.map(cleanStudentToken).filter(Boolean));
  };
  const computeLongTermForecast = (name, info, records) => {
    const targets = longTermTargetNames(name, info);
    let done = 0, upcoming = 0, rawHours = 0, doneClasses = 0, upcomingClasses = 0;
    if (!targets.size || !Array.isArray(records)) {
      return {hours: 0, done: 0, upcoming: 0, rawHours: 0, classes: 0, doneClasses: 0, upcomingClasses: 0};
    }
    for (const r of records) {
      if (!r || typeof r !== 'object') continue;
      const tokens = (r.attendance_verified && Array.isArray(r.present_students))
        ? r.present_students.map(cleanStudentToken).filter(Boolean)
        : splitStudentTokens(r.student);
      if (!tokens.some(t => targets.has(t))) continue;
      const orig = Math.max(0, Math.round(num(r.hours) * 100) / 100);
      if (orig <= 0) continue;
      const cnt = Math.max(1, Math.round(num(r.count || 1)));
      if (info?.group_rule === 'exclude_group') {
        const schedCnt = Math.max(cnt, Math.round(num(r.scheduled_count || r.scheduled_students_count || 1)));
        const subj = String(r.scheduled_subject || r.subject || '');
        const is1v1Name = /1v1|1对1|一对一/i.test(subj);
        if (cnt >= 2 || schedCnt >= 2 || (subj.includes('班') && !is1v1Name)) continue;
      }
      const effective = (info?.group_rule === '1v2_2h_is_1.5' && cnt === 2 && orig === 2) ? 1.5 : orig;
      rawHours = Math.round((rawHours + orig) * 100) / 100;
      if (r.phase === 'upcoming') {
        upcoming = Math.round((upcoming + effective) * 100) / 100;
        upcomingClasses += 1;
      } else {
        done = Math.round((done + effective) * 100) / 100;
        doneClasses += 1;
      }
    }
    const hours = Math.round((done + upcoming) * 100) / 100;
    return {hours, done, upcoming, rawHours, classes: doneClasses + upcomingClasses, doneClasses, upcomingClasses};
  };
  const parseGroupClassStatus = raw => {
    const text = String(raw || '').trim();
    if (!text) return null;
    const cnDigit = {'零': 0, '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10};
    const toNum = s => (Object.prototype.hasOwnProperty.call(cnDigit, s) ? cnDigit[s] : Number(s));
    const exhausted = /已消耗|已用完|已上完|已结课|无剩余/.test(text);
    const remMatch = /剩(?:余)?\s*([0-9]+|[零一二两三四五六七八九十])\s*期/.exec(text);
    const usedMatch = /已(?:消耗|用|上)\s*([0-9]+|[零一二两三四五六七八九十])\s*期/.exec(text);
    const totalMatch = /^([0-9]+|[零一二两三四五六七八九十])\s*期/.exec(text);
    if (remMatch) {
      const rem = toNum(remMatch[1]);
      return {raw: text, remaining: rem, label: `${rem}期`, exhausted: rem <= 0, detail: text};
    }
    if (exhausted && !usedMatch) {
      return {raw: text, remaining: 0, label: '0期', exhausted: true, detail: text};
    }
    if (totalMatch && usedMatch) {
      const tot = toNum(totalMatch[1]);
      const used = toNum(usedMatch[1]);
      const rem = Math.max(0, tot - used);
      return {raw: text, remaining: rem, label: `${rem}期`, exhausted: rem <= 0, detail: text};
    }
    if (totalMatch) {
      const tot = toNum(totalMatch[1]);
      return {raw: text, remaining: tot, label: `${tot}期`, exhausted: tot <= 0, detail: text};
    }
    return {raw: text, remaining: null, label: text, exhausted: false, detail: text};
  };
  const monthShortLabel = m => {
    const raw = String(m?.title || m?.year_month || '').trim();
    if (isForecastMonth(m)) {
      const base = raw.replace(/\s*课时(?:汇总|预计).*$/, '').trim() || String(m?.year_month || '');
      return `${base} 预计`;
    }
    return raw.replace(/\s*课时汇总$/, '');
  };
  const fmtForecastTime = iso => {
    if (!iso) return '';
    const d = new Date(iso);
    if (!Number.isFinite(d.valueOf())) return '';
    try {
      const parts = new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false,
      }).formatToParts(d);
      const get = t => parts.find(p => p.type === t)?.value || '';
      const mo = get('month'), da = get('day'), hr = get('hour'), mi = get('minute');
      if (mo && da && hr && mi) return `${mo}/${da} ${hr}:${mi}`;
    } catch {}
    return String(iso).slice(5, 16).replace('T', ' ');
  };
  const computeCommissionFromRecords = (records, yearMonth) => {
    const pay_days = resolveBasePayDays(yearMonth);
    const base = pay_days * 4;
    let h12 = 0, h3 = 0, classes = 0;
    for (const r of (records || [])) {
      const hrs = Math.max(0, Math.round(num(r.hours) * 100) / 100);
      if (!String(r.teacher || '').trim() || hrs <= 0) continue;
      if (r.attendance_verified && Math.round(num(r.count)) === 0) continue;
      classes += 1;
      const cnt = Math.max(1, Math.round(num(r.count || 1)));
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
  const SHEET_COLS = [
    {letter: 'A', key: 'date', label: '日期', type: 'text', cls: 'nowrap', minW: 108, placeholder: 'YYYY-MM-DD'},
    {letter: 'B', key: 'weekday', label: '星期', type: 'text', cls: 'nowrap center', minW: 66, placeholder: '星期一'},
    {letter: 'C', key: 'time', label: '时间', type: 'text', cls: 'nowrap', minW: 108, placeholder: '10:00-12:00'},
    {letter: 'D', key: 'teacher', label: '讲师', type: 'text', cls: 'nowrap', minW: 80, placeholder: '讲师姓名'},
    {letter: 'E', key: 'student', label: '学生', type: 'text', cls: '', minW: 118, placeholder: '学生姓名'},
    {letter: 'F', key: 'subject', label: '科目/班级', type: 'text', cls: '', minW: 196, placeholder: '科目/班级'},
    {letter: 'G', key: 'kind', label: '类型', type: 'text', cls: 'nowrap', minW: 84, placeholder: '听说读写'},
    {letter: 'H', key: 'count', label: '人数', type: 'number', cls: 'num nowrap', minW: 62, placeholder: '1'},
    {letter: 'I', key: 'hours', label: '课时', type: 'number', cls: 'num nowrap', minW: 68, placeholder: '2'},
    {letter: 'J', key: 'location', label: '地点', type: 'text', cls: '', minW: 126, placeholder: '线下/线上'},
    {letter: 'K', key: 'note', label: '备注', type: 'text', cls: '', minW: 140, placeholder: '备注'},
  ];
  const SHEET_COLLATOR = typeof Intl !== 'undefined' && Intl.Collator
    ? new Intl.Collator('zh-CN', {numeric: true, sensitivity: 'base'})
    : {compare: (a, b) => String(a).localeCompare(String(b))};

  const ACADEMIC_TABS = [
    {id: 'billing', label: '月度课时'},
    {id: 'profiles', label: '学员档案'},
  ];
  const PRIVATE_TABS = [
    {id: 'salary', label: '工资记录'},
    {id: 'leave', label: '个人调休'},
    {id: 'commission', label: '月度提成'},
  ];

  let open = false;
  let activeSpace = 'academic'; // academic | private
  let academicTab = 'billing';  // billing | profiles
  let privateTab = 'salary';    // salary | leave | commission
  let ownerCheckState = 'idle'; // idle | checking | owner | denied | error
  let ownerCheckError = '';
  let privateUnlocked = false;
  let privateLockState = 'idle'; // idle | checking | setup | locked | unlocked | error
  let lockRecord = null;
  let lockNotice = '';
  let lockError = '';
  let lockBusy = false;
  let checkLockPromise = null;
  let lastActiveAt = 0;
  let idleTimer = null;
  let root = null;
  let modal = null;
  let liveAnnouncer = null;
  let announceTimer = null;
  let authBoundClient = null;
  let loading = false;
  let reloadQueued = false;
  let reloadForce = false;
  let loadPromise = null;
  let privateLoading = false;
  let privateReloadQueued = false;
  let privateReloadForce = false;
  let privateLoadState = 'idle'; // idle | loading | ready | error
  let privateLoadError = '';
  let privateLoadPromise = null;
  let deferredRender = false;
  let loadState = 'idle'; // idle | loading | ready | signedout | error
  let lastAcademicLoadAt = 0;
  let loadError = '';
  let actionError = '';
  let actionInfo = '';
  let salaryMasked = true;
  let selectedMonth = '';
  let selectedLtMonth = '';
  let commissionMonth = '';
  let billingView = 'monthly'; // monthly | longterm
  let billingTeacherFilter = '';
  let billingPhaseFilter = 'all'; // all | done | upcoming
  let billingSearchQuery = '';
  let forecastSyncBusy = false;
  let sheetDraft = null;
  let sheetRidSeq = 1;
  let ltDraft = null;
  let inlineEditing = false;
  let navBtn = null;
  let leaveFilter = 'all';
  let leaveQuery = '';
  let profileFilter = '在读';
  let profileQuery = '';
  let signedUrls = new Map();
  let docOpenState = new Map();
  let mountObserver = null;
  let attrObserver = null;
  let mounting = false;

  const store = {
    billing: [],
    leave: [],
    salary: [],
    profiles: [],
    docs: [],
  };

  const ICON_STROKE_W = '1.75';

  const style = make('style');
  style.id = 'wayon-ledger-style';
  style.textContent = `
    :root{--ldg-accent-bg:var(--wayon-ink,#18181b);--ldg-accent-bg-hover:var(--wayon-ink-hover,#27272a);--ldg-accent-fg:var(--wayon-ink-fg,#fff)}
    @media(prefers-color-scheme:dark){:root:not([data-theme="light"]){--ldg-accent-bg:var(--wayon-ink,#f5f5f7);--ldg-accent-bg-hover:var(--wayon-ink-hover,#e5e5ea);--ldg-accent-fg:var(--wayon-ink-fg,#18181b)}}
    :root[data-theme="light"]{--ldg-accent-bg:var(--wayon-ink,#18181b);--ldg-accent-bg-hover:var(--wayon-ink-hover,#27272a);--ldg-accent-fg:var(--wayon-ink-fg,#fff)}
    :root[data-theme="dark"]{--ldg-accent-bg:var(--wayon-ink,#f5f5f7);--ldg-accent-bg-hover:var(--wayon-ink-hover,#e5e5ea);--ldg-accent-fg:var(--wayon-ink-fg,#18181b)}
    #nav-ledger{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;border:0;background:transparent;color:var(--muted,#6e6e73);cursor:pointer;border-radius:12px;padding:4px 6px}
    #nav-ledger svg{width:17px;height:17px;flex:none}
    #nav-ledger.on{color:var(--wayon-ink,#18181b);background:var(--wayon-brand-soft,rgba(24,24,27,.08))}
    body[data-ledger-open] #tabs button:not(#nav-ledger){background:transparent!important;color:var(--fg-secondary)!important}
    body[data-ledger-open] #list,body[data-ledger-open] .workspace-top-bar,body[data-ledger-open] .workspace-sub-bar,body[data-ledger-open] #aircon-panel,body[data-ledger-open] #memo-panel,body[data-ledger-open] #feedback-panel,body[data-ledger-open] #library-panel,body[data-ledger-open] #mocks-panel,body[data-ledger-open] .sidebar-footer .bar{display:none!important}
    body[data-aircon-open] #ledger-panel,body[data-memo-open] #ledger-panel,body[data-feedback-open] #ledger-panel,body[data-library-open] #ledger-panel,body[data-mocks-open] #ledger-panel{display:none!important}
    #ledger-panel{display:flex;flex-direction:column;gap:14px;width:100%;min-width:0;padding-bottom:32px}
    #ledger-panel[hidden]{display:none!important}
    #ledger-panel [hidden]:not([hidden="until-found"]),.ldg-dialog [hidden]:not([hidden="until-found"]),.ldg-btn[hidden],.ldg-lightbox-stage img[hidden]{display:none!important}
    .ldg-icon-btn[hidden]{display:none!important}
    .ldg-visually-hidden{position:absolute!important;clip-path:inset(50%)!important;overflow:hidden!important;width:1px!important;height:1px!important;margin:-1px!important;padding:0!important;border:0!important;white-space:nowrap!important}
    .ldg-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
    .ldg-head.ldg-topbar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:nowrap;width:100%;min-height:52px;padding:8px 12px;border:1px solid var(--wayon-panel-border,var(--line,rgba(24,24,27,.09)));border-radius:var(--wayon-r-bar,26px);background:linear-gradient(180deg,var(--apple-glass-bar-top,var(--wayon-panel-bg,var(--card,#fff))) 0%,var(--apple-glass-bar-bot,var(--wayon-panel-bg,var(--card,#fff))) 100%);backdrop-filter:blur(24px) saturate(190%);-webkit-backdrop-filter:blur(24px) saturate(190%);box-shadow:inset 0 1px .5px var(--apple-glass-rim-top,rgba(255,255,255,.7)),var(--wayon-panel-shadow,0 2px 12px rgba(15,23,42,.05));box-sizing:border-box}
    .ldg-head.ldg-topbar .ldg-head-left{display:flex;align-items:center;gap:8px;min-width:0;flex:1 1 auto;flex-wrap:nowrap}
    .ldg-head.ldg-topbar .ldg-head-actions{display:flex;align-items:center;gap:6px;flex:0 0 auto;flex-wrap:nowrap}
    .ldg-head.ldg-topbar .ldg-tab-slot{display:inline-flex;align-items:center;min-width:0;max-width:100%}
    .ldg-head.ldg-topbar .ldg-tablist{margin-inline-start:0;height:36px;min-height:36px;padding:3px;border-radius:var(--wayon-r-pill,999px);background:var(--wayon-canvas,var(--apple-seg-track,rgba(118,118,128,.1)));box-sizing:border-box}
    .ldg-head.ldg-topbar .ldg-tab{height:30px;min-height:30px;padding:0 14px;border-radius:var(--wayon-r-pill,999px);font-size:13px;white-space:nowrap}
    .ldg-space-chip{display:inline-flex;align-items:center;gap:5px;height:30px;padding:0 10px;border-radius:var(--wayon-r-pill,999px);background:var(--wayon-canvas,var(--code-bg,#f4f4f6));border:1px solid var(--wayon-panel-border,var(--line,rgba(24,24,27,.09)));color:var(--fg,#18181b);font-size:12.5px;font-weight:600;white-space:nowrap;flex:none}
    .ldg-space-chip svg{width:14px;height:14px;flex:none}
    @media(max-width:739px){.ldg-head.ldg-topbar{flex-wrap:wrap;border-radius:var(--wayon-r-panel,20px)}.ldg-head.ldg-topbar .ldg-head-left{flex-wrap:wrap}}
    .ldg-head-left{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .ldg-head-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
    .ldg-head h2{margin:0;font-size:17px;font-weight:650;letter-spacing:-.02em}
    .ldg-sub{font-size:12.5px;color:var(--muted,#6e6e73)}
    .ldg-banner-err,.ldg-banner-ok{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;border-radius:14px;font-size:13px;line-height:1.45}
    .ldg-banner-err{border:1px solid var(--bad-border,#f1c8c5);background:var(--bad-bg,#fff1f0);color:var(--bad,#d93025)}
    .ldg-banner-ok{border:1px solid var(--done-border,#cce6d2);background:var(--done-bg,#edf7ef);color:var(--done,#248a3d)}
    .ldg-banner-err[hidden],.ldg-banner-ok[hidden]{display:none!important}
    .ldg-tablist{display:inline-flex;align-items:center;gap:2px;overflow-x:auto;scrollbar-width:none;padding:3px;border-radius:999px;background:var(--apple-seg-track,rgba(118,118,128,.1));border-bottom:0}
    .ldg-head-left .ldg-tablist{margin-inline-start:6px}
    .ldg-tablist::-webkit-scrollbar{display:none}
    .ldg-tab{position:relative;flex:none;border:0;background:transparent;color:var(--fg-secondary,#52525b);min-height:30px;padding:0 13px;font-size:13px;font-weight:550;white-space:nowrap;cursor:pointer;border-radius:999px;transition:background .15s,color .15s}
    .ldg-tab.right{margin-inline-start:auto}
    .ldg-tab:hover{color:var(--fg,#18181b);background:rgba(118,118,128,.08)}
    .ldg-tab[aria-selected="true"]{background:var(--wayon-subtab-active,var(--card,#fff));color:var(--fg,#18181b);font-weight:620;box-shadow:0 1px 3px rgba(15,23,42,.08)}
    .ldg-panel-wrap,.ldg-rows-slot{display:flex;flex-direction:column;gap:14px;min-width:0}
    .ldg-lock{padding:32px 22px;border-radius:18px;background:var(--card,#fff);border:1px solid var(--line,rgba(30,30,40,.09));display:flex;flex-direction:column;align-items:center;gap:12px;max-width:460px;width:100%;margin:16px auto 0;box-sizing:border-box;text-align:center}
    .ldg-lock h3{margin:0;font-size:18px;font-weight:650;letter-spacing:-.015em}
    .ldg-lock p{margin:0;color:var(--fg-secondary,#515156);font-size:13.5px;line-height:1.55;max-width:380px}
    .ldg-lock-notice{margin:0;padding:8px 12px;border-radius:10px;background:var(--code-bg,#f5f5f7);color:var(--fg-secondary,#515156);font-size:12.5px;line-height:1.45;width:100%;box-sizing:border-box}
    .ldg-lock-form{width:100%;display:flex;flex-direction:column;gap:12px;text-align:left;margin-top:4px}
    .ldg-lock-actions{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;width:100%;margin-top:4px}
    .ldg-lock-actions .ldg-btn.primary{flex:1 1 160px;min-height:44px}
    .ldg-lock-actions .ldg-btn:not(.primary){min-height:44px}
    .ldg-link-btn{border:0;background:transparent;color:var(--muted,#6e6e73);font-size:12.5px;font-family:inherit;cursor:pointer;padding:6px 10px;border-radius:8px;text-decoration:underline;text-underline-offset:3px}
    .ldg-link-btn:hover{color:var(--fg,#1d1d1f);background:var(--code-bg,rgba(118,118,128,.08))}
    .ldg-pw-wrap{position:relative;display:flex;align-items:center}
    .ldg-pw-wrap input{padding-right:58px}
    .ldg-pw-toggle{position:absolute;inset-inline-end:6px;min-height:32px;padding:0 10px;border:0;border-radius:8px;background:transparent;color:var(--fg-secondary,#515156);font-size:12.5px;font-weight:500;cursor:pointer}
    .ldg-pw-toggle:hover{background:var(--line,rgba(30,30,40,.09));color:var(--fg,#1d1d1f)}
    .ldg-hint{display:block;font-size:12px;color:var(--muted,#6e6e73);line-height:1.4}
    .ldg-field-err{margin:2px 0 0;font-size:12.5px;line-height:1.4;color:var(--bad,#d93025)}
    .ldg-field-err[hidden]{display:none!important}
    .ldg-field input:is(:user-invalid,.ldg-user-invalid),.ldg-field select:is(:user-invalid,.ldg-user-invalid),.ldg-field textarea:is(:user-invalid,.ldg-user-invalid){border-color:var(--bad,#d93025);background:var(--bad-bg,#fff1f0)}
    .ldg-field input:focus-visible,.ldg-field select:focus-visible,.ldg-field textarea:focus-visible,.ldg-btn:focus-visible,.ldg-pw-toggle:focus-visible,.ldg-link-btn:focus-visible{outline:2px solid var(--wayon-ink,#18181b);outline-offset:2px}
    .ldg-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:0;border-radius:var(--wayon-r-panel,20px);background:var(--apple-surface,var(--card,#fff));border:1px solid var(--apple-hairline,rgba(24,24,27,.07));box-shadow:var(--shadow-card,0 1px 3px rgba(15,23,42,.04));overflow:hidden}
    .ldg-stat{padding:16px 20px;border-radius:0;background:transparent;border:0;display:flex;flex-direction:column;gap:5px;min-width:0}
    .ldg-stat+.ldg-stat{border-inline-start:1px solid var(--apple-hairline,rgba(24,24,27,.07))}
    .ldg-stat-label{font-size:12px;font-weight:500;color:var(--muted,#6e6e73);letter-spacing:.005em}
    .ldg-stat-val{font-size:22px;font-weight:660;font-variant-numeric:tabular-nums;letter-spacing:-.025em;line-height:1.2;color:var(--fg,#18181b)}
    .ldg-stat-val.accent{color:var(--fg,#18181b)}.ldg-stat-val.ok{color:var(--done,#15803d)}.ldg-stat-val.warn{color:var(--warning-fg,#805300)}
    .ldg-stat-sub{font-size:11.5px;color:var(--muted,#6e6e73);font-variant-numeric:tabular-nums;line-height:1.35}
    .ldg-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .ldg-pills{display:flex;gap:6px;flex-wrap:wrap}
    .ldg-pill{min-height:34px;padding:0 12px;border-radius:999px;border:1px solid var(--line-strong,rgba(30,30,40,.18));background:var(--card,#fff);color:var(--fg-secondary,#515156);font-size:13px;font-weight:500;cursor:pointer;transition:background-color .15s,color .15s,border-color .15s,transform .12s cubic-bezier(.23,1,.32,1)}
    .ldg-pill:active{transform:scale(.97)}
    .ldg-pill.forecast{border-style:dashed;border-color:rgba(24,24,27,.22);color:var(--fg,#18181b);background:var(--code-bg,#f4f4f6)}
    .ldg-pill.on,.ldg-pill.forecast.on{border-style:solid;background:var(--ldg-accent-bg);border-color:var(--ldg-accent-bg);color:var(--ldg-accent-fg)}
    .ldg-seg-pills{display:inline-flex;align-items:center;gap:2px;padding:3px;border-radius:999px;background:var(--apple-seg-track,rgba(118,118,128,.1))}
    .ldg-seg-pills .ldg-pill{min-height:30px;padding:0 13px;border:0;border-radius:999px;background:transparent;color:var(--fg-secondary,#52525b);font-size:13px;font-weight:550}
    .ldg-seg-pills .ldg-pill:hover{color:var(--fg,#18181b)}
    .ldg-seg-pills .ldg-pill.on{background:var(--wayon-subtab-active,var(--card,#fff));color:var(--fg,#18181b);font-weight:620;box-shadow:0 1px 3px rgba(15,23,42,.08)}
    .ldg-forecast-chip{display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:550;background:var(--code-bg,#f4f4f6);color:var(--fg-secondary,#52525b);border:1px solid var(--line,rgba(24,24,27,.09));font-variant-numeric:tabular-nums;white-space:nowrap}
    .ldg-phase-tag{display:inline-flex;align-items:center;margin-left:5px;padding:0 5px;border-radius:999px;font-size:10.5px;font-weight:600;background:var(--warning-bg,#fff8e8);color:var(--warning-fg,#805300);vertical-align:middle}
    .ldg-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:34px;padding:0 14px;border-radius:var(--wayon-r-pill,999px);border:1px solid var(--line-strong,rgba(30,30,40,.16));background:var(--card,#fff);color:var(--fg,#1d1d1f);font-size:13px;font-weight:500;cursor:pointer;text-decoration:none;white-space:nowrap;transition:background-color .15s,border-color .15s,color .15s,transform .12s cubic-bezier(.23,1,.32,1)}
    .ldg-btn:active:not(:disabled){transform:scale(.97)}
    .ldg-btn:disabled{opacity:.55;cursor:default}
    .ldg-btn.primary{background:var(--ldg-accent-bg);border-color:transparent;color:var(--ldg-accent-fg)}
    .ldg-btn.primary:hover:not(:disabled){background:var(--ldg-accent-bg-hover)}
    .ldg-btn.ldg-btn-tonal{background:var(--code-bg,#f4f4f6);border-color:var(--line,rgba(24,24,27,.1));color:var(--fg,#18181b);border-radius:999px;font-weight:560}
    .ldg-btn.ldg-btn-tonal:hover:not(:disabled){background:rgba(24,24,27,.08)}
    .ldg-icon-btn{position:relative;display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;min-inline-size:34px;min-block-size:34px;padding:0;border-radius:var(--wayon-r-pill,999px);border:1px solid var(--line,rgba(24,24,27,.1));background:var(--card,#fff);color:var(--fg-secondary,#52525b);cursor:pointer;text-decoration:none;flex:none;box-sizing:border-box;transition:background-color .15s,color .15s,border-color .15s,transform .12s cubic-bezier(.23,1,.32,1)}
    .ldg-icon-btn.sm{width:30px;height:30px;min-inline-size:30px;min-block-size:30px;border-radius:var(--wayon-r-pill,999px)}
    .ldg-icon-btn svg{width:16px;height:16px;flex:none;pointer-events:none}
    .ldg-icon-btn.sm svg{width:14px;height:14px}
    .ldg-icon-btn:disabled{opacity:.42;cursor:default}
    .ldg-icon-btn:focus-visible{outline:2px solid var(--wayon-ink,#18181b);outline-offset:2px}
    @media(hover:hover) and (pointer:fine){.ldg-icon-btn:hover:not(:disabled){background:var(--code-bg,#f4f4f6);color:var(--fg,#18181b);border-color:var(--line-strong,rgba(24,24,27,.22))}}
    .ldg-icon-btn:active:not(:disabled){transform:scale(.94)}
    .ldg-icon-btn.ghost{background:transparent;border-color:transparent;color:var(--muted,#6e6e73)}
    @media(hover:hover) and (pointer:fine){.ldg-icon-btn.ghost:hover:not(:disabled){background:var(--code-bg,rgba(24,24,27,.06));color:var(--fg,#18181b);border-color:transparent}}
    .ldg-icon-btn.sync{background:var(--wayon-brand-soft,#f2f3f6);border-color:var(--line,rgba(24,24,27,.14));color:var(--fg,#18181b)}
    @media(hover:hover) and (pointer:fine){.ldg-icon-btn.sync:hover:not(:disabled){background:var(--wayon-btn-hover,#e8eaee);border-color:var(--line-strong,rgba(24,24,27,.24));color:var(--fg,#18181b)}}
    .ldg-icon-btn.ink,.ldg-icon-btn.primary{background:var(--ldg-accent-bg);border-color:transparent;color:var(--ldg-accent-fg)}
    @media(hover:hover) and (pointer:fine){.ldg-icon-btn.ink:hover:not(:disabled),.ldg-icon-btn.primary:hover:not(:disabled){background:var(--ldg-accent-bg-hover);color:var(--ldg-accent-fg);border-color:transparent}}
    .ldg-icon-btn.danger{color:var(--bad,#d93025);border-color:var(--bad-border,#f1c8c5);background:var(--bad-bg,#fff1f0)}
    @media(hover:hover) and (pointer:fine){.ldg-icon-btn.danger:hover:not(:disabled){background:color-mix(in srgb,var(--bad,#d93025) 14%,var(--card,#fff));color:var(--bad,#d93025);border-color:var(--bad-border,#f1c8c5)}}
    .ldg-icon-btn.ghost.danger{background:transparent;border-color:transparent;color:var(--muted,#6e6e73)}
    @media(hover:hover) and (pointer:fine){.ldg-icon-btn.ghost.danger:hover:not(:disabled){background:var(--bad-bg,#fff1f0);color:var(--bad,#d93025);border-color:transparent}}
    .ldg-icon-btn.is-done,.ldg-icon-btn.is-copied{background:var(--done-bg,#edf7ef);border-color:var(--done-border,#cce6d2);color:var(--done,#15803d)}
    @media(hover:hover) and (pointer:fine){.ldg-icon-btn.is-done:hover:not(:disabled),.ldg-icon-btn.is-copied:hover:not(:disabled){background:color-mix(in srgb,var(--done,#15803d) 14%,var(--card,#fff));color:var(--done,#15803d)}}
    .ldg-icon-btn.is-stale{background:var(--warning-bg,#fff8e8);border-color:color-mix(in srgb,var(--warning-fg,#805300) 32%,transparent);color:var(--warning-fg,#805300)}
    .ldg-icon-btn.gsheet{background:#188038;border-color:#188038;color:#fff}
    @media(hover:hover) and (pointer:fine){.ldg-icon-btn.gsheet:hover:not(:disabled){background:#137333;border-color:#137333;color:#fff}}
    @keyframes ldg-spin{to{transform:rotate(360deg)}}
    @media(prefers-reduced-motion:no-preference){.ldg-icon-btn.is-syncing svg{animation:ldg-spin .9s linear infinite}}
    .ldg-btn.danger{color:var(--bad,#d93025);border-color:var(--bad-border,#f1c8c5);background:var(--bad-bg,#fff1f0)}
    .ldg-btn.sm{min-height:28px;padding:0 11px;font-size:12px;border-radius:var(--wayon-r-pill,999px)}
    .ldg-search{flex:1 1 200px;min-width:0;min-height:36px;padding:6px 14px;border-radius:var(--wayon-r-pill,999px);border:1px solid var(--line-strong,rgba(30,30,40,.18));background:var(--card,#fff);color:var(--fg,#1d1d1f);font-size:14px}
    .ldg-card{padding:18px 20px;border-radius:var(--wayon-r-panel,20px);background:var(--card,#fff);border:1px solid var(--apple-hairline,rgba(24,24,27,.07));display:flex;flex-direction:column;gap:14px;min-width:0}
    .ldg-card h3{margin:0;font-size:15px;font-weight:630;letter-spacing:-.015em}
    .ldg-table-wrap{overflow:auto;max-inline-size:100%;max-block-size:min(620px,72vh);container-type:inline-size;border-radius:12px;border:1px solid var(--line,rgba(30,30,40,.09));background:var(--card,#fff)}
    .ldg-table{width:100%;border-collapse:separate;border-spacing:0;font-size:13.5px;font-variant-numeric:tabular-nums}
    .ldg-table thead{position:sticky;inset-block-start:0;z-index:2;background:var(--code-bg,#f5f5f7)}
    .ldg-table thead th:first-child{position:sticky;inset-inline-start:0;z-index:3;background:var(--code-bg,#f5f5f7)}
    .ldg-table th,.ldg-table td{padding:9px 12px;text-align:left;border-bottom:1px solid var(--line,rgba(30,30,40,.09));vertical-align:top}
    .ldg-table thead th{font-size:12px;font-weight:600;color:var(--muted,#6e6e73);white-space:nowrap}
    .ldg-table tbody th{position:sticky;inset-inline-start:0;z-index:1;background:var(--card,#fff);font-weight:600;white-space:nowrap}
    .ldg-table .num{text-align:right;white-space:nowrap}
    .ldg-table .ops{white-space:nowrap;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
    .ldg-badge{display:inline-flex;align-items:center;padding:3px 9px;border-radius:999px;font-size:11.5px;font-weight:600;white-space:nowrap;font-variant-numeric:tabular-nums}
    .ldg-badge.ok{background:var(--done-bg,#edf7ef);color:var(--done,#15803d)}
    .ldg-badge.warn{background:var(--warning-bg,#fff8e8);color:var(--warning-fg,#805300)}
    .ldg-badge.danger{background:var(--bad-bg,#fff1f0);color:var(--bad,#d93025)}
    .ldg-badge.muted{background:var(--code-bg,#f5f5f7);color:var(--muted,#6e6e73)}
    .ldg-subbar{display:flex;align-items:safe center;justify-content:space-between;gap:8px;flex-wrap:wrap}
    .ldg-billing-bar{padding:2px 2px;border-radius:0;background:transparent;box-shadow:none}
    .ldg-billing-bar-left,.ldg-billing-bar-right{display:flex;align-items:safe center;gap:6px;flex-wrap:wrap}
    .ldg-billing-bar .ldg-month-select{min-height:34px;padding:0 12px;border-radius:999px;border:1px solid var(--line,rgba(24,24,27,.11));background:var(--card,#fff);box-shadow:0 1px 2px rgba(15,23,42,.04);font-size:13px;font-weight:600;font-variant-numeric:tabular-nums}
    .ldg-backup-tag{font-size:12px;color:var(--muted,#6e6e73);padding:4px 10px;border-radius:999px;background:var(--code-bg,#f5f5f7);border:1px solid var(--line,rgba(30,30,40,.08))}
    .ldg-month-select{min-height:36px;padding:6px 10px;border-radius:10px;border:1px solid var(--line-strong,rgba(30,30,40,.18));background:var(--card,#fff);color:var(--fg,#1d1d1f);font-size:13.5px;font-weight:500;font-family:inherit;cursor:pointer}
    .ldg-bar-list{display:flex;flex-direction:column;gap:8px}
    .ldg-bars-workbench{display:flex;flex-direction:column;gap:12px;min-width:0}
    .ldg-teacher-stage{min-width:0;display:flex;flex-direction:column;gap:10px}
    .ldg-teacher-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
    @media(max-width:859px){.ldg-teacher-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:559px){.ldg-teacher-grid{grid-template-columns:1fr}}
    .ldg-bar-item{display:flex;align-items:stretch;gap:8px}
    .ldg-bar-item .ldg-bar-row{flex:1 1 auto;min-width:0}
    .ldg-bar-ops{flex:none;display:inline-flex;align-items:center;gap:6px;align-self:center}
    .ldg-bar-card-btn{flex:none;align-self:center}
    .ldg-bar-row{display:flex;flex-direction:column;gap:6px;width:100%;padding:10px 12px;border-radius:12px;border:1px solid var(--line,rgba(30,30,40,.09));background:var(--code-bg,#f5f5f7);color:var(--fg,#1d1d1f);text-align:left;cursor:pointer;font-family:inherit;transition:border-color .15s,background-color .15s}
    .ldg-bar-item.ldg-teacher-card{flex-direction:column;justify-content:space-between;gap:11px;padding:14px 15px;border-radius:14px;border:1px solid var(--apple-hairline,rgba(24,24,27,.08));background:var(--code-bg,#f7f7f9);transition:border-color .16s cubic-bezier(.23,1,.32,1),box-shadow .16s cubic-bezier(.23,1,.32,1),background-color .16s cubic-bezier(.23,1,.32,1)}
    @media(hover:hover) and (pointer:fine){.ldg-bar-item.ldg-teacher-card:hover{border-color:rgba(24,24,27,.18);background:var(--card,#fff);box-shadow:0 4px 14px rgba(15,23,42,.05)}}
    .ldg-bar-item.ldg-teacher-card.is-stale{border-color:color-mix(in srgb,var(--warning-fg,#805300) 32%,transparent);background:color-mix(in srgb,#d97706 4%,var(--card,#fff))}
    .ldg-bar-item.ldg-teacher-card:has(.ldg-bar-row.on){border-color:var(--fg,#18181b);background:var(--card,#fff);box-shadow:0 0 0 1px var(--fg,#18181b)}
    .ldg-teacher-card .ldg-bar-row{padding:0;border:0;border-radius:10px;background:transparent;gap:9px}
    .ldg-teacher-card .ldg-bar-row:hover,.ldg-teacher-card .ldg-bar-row.on{border-color:transparent;background:transparent}
    .ldg-tcard-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px}
    .ldg-tcard-title{display:flex;flex-direction:column;gap:3px;min-width:0}
    .ldg-tcard-name{font-family:inherit;font-size:15.5px;font-weight:640;letter-spacing:-.015em;color:var(--fg,#18181b);line-height:1.25}
    .ldg-teacher-card .ldg-bar-hrs{font-size:18px;font-weight:680;letter-spacing:-.025em;color:var(--fg,#18181b)}
    .ldg-teacher-card progress.ldg-progress{height:4px;--progress-bar-fill:var(--fg,#18181b)}
    .ldg-teacher-card progress.ldg-progress.warn{--progress-bar-fill:#d97706}
    .ldg-tcard-foot{display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;padding-top:9px;border-top:1px solid var(--apple-hairline,rgba(24,24,27,.07));align-self:stretch}
    .ldg-tcard-foot-left{display:inline-flex;align-items:center;gap:4px}
    .ldg-teachers-done{padding:0 2px;border:0;border-radius:0;background:transparent;display:flex;align-items:flex-start;justify-content:flex-start;gap:7px;flex-wrap:nowrap;text-align:left;font-size:12.5px;color:var(--muted,#6e6e73);line-height:1.45}
    .ldg-teachers-done strong{font-size:12.5px;font-weight:500;color:var(--muted,#6e6e73)}
    .ldg-done-dot{width:7px;height:7px;margin-top:5px;border-radius:999px;background:var(--done,#15803d);flex:none;opacity:.85}
    .ldg-copied-rail{display:flex;flex-direction:column;gap:10px;padding:12px 14px;border-radius:14px;border:1px solid var(--apple-hairline,rgba(24,24,27,.06));background:var(--code-bg,#f7f7f9)}
    .ldg-copied-rail.is-all-done{padding:0;border:0;border-radius:0;background:transparent;gap:0}
    .ldg-copied-rail.is-all-done .ldg-copied-rail-head{display:none}
    .ldg-copied-rail-head{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:0 2px 6px}
    .ldg-copied-rail-title{font-size:12px;font-weight:600;color:var(--muted,#6e6e73);letter-spacing:.01em}
    .ldg-copied-rail-sub{font-size:11.5px;color:var(--muted,#6e6e73);font-variant-numeric:tabular-nums}
    .ldg-copied-rail-list{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
    @media(max-width:859px){.ldg-copied-rail-list{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:559px){.ldg-copied-rail-list{grid-template-columns:1fr}}
    .ldg-bar-item.ldg-copied-item{position:relative;flex-direction:column;gap:0;padding:13px 15px;border-radius:14px;border:1px solid var(--apple-hairline,rgba(24,24,27,.07));background:var(--code-bg,#f7f7f9);transition:border-color .16s cubic-bezier(.23,1,.32,1),background-color .16s cubic-bezier(.23,1,.32,1),box-shadow .16s cubic-bezier(.23,1,.32,1)}
    .ldg-copied-rail:not(.is-all-done) .ldg-bar-item.ldg-copied-item{background:var(--card,#fff)}
    @media(hover:hover) and (pointer:fine){.ldg-bar-item.ldg-copied-item:hover{background:var(--card,#fff);border-color:var(--line-strong,rgba(24,24,27,.16));box-shadow:0 3px 12px rgba(15,23,42,.05)}}
    .ldg-bar-item.ldg-copied-item:has(.ldg-bar-row.on){background:var(--card,#fff);border-color:var(--fg,#18181b);box-shadow:0 2px 10px rgba(15,23,42,.07),0 0 0 1px var(--fg,#18181b)}
    .ldg-copied-item .ldg-bar-row{padding:0;border:0;background:transparent;gap:10px}
    .ldg-copied-item .ldg-bar-row:hover,.ldg-copied-item .ldg-bar-row.on{border-color:transparent;background:transparent}
    .ldg-copied-check{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:999px;background:var(--done-bg,#edf7ef);color:var(--done,#15803d);font-size:10px;font-weight:700;flex:none}
    .ldg-copied-item .ldg-bar-name{font-size:14.5px;font-weight:620;gap:6px;color:var(--fg,#18181b)}
    .ldg-copied-item .ldg-bar-hrs{font-size:15px;font-weight:670;color:var(--fg,#18181b);letter-spacing:-.015em}
    .ldg-copied-item progress.ldg-progress{height:4px}
    .ldg-copied-ops{display:flex;align-items:center;justify-content:flex-end;gap:4px;margin-top:8px;padding-top:8px;border-top:1px solid var(--apple-hairline,rgba(24,24,27,.07));width:100%;align-self:stretch}
    .ldg-copied-ops .ldg-icon-btn.sm{width:28px;height:28px;min-inline-size:28px;min-block-size:28px}
    .ldg-copied-ops .ldg-icon-btn.sm svg{width:13px;height:13px}
    .ldg-bar-item.is-copied .ldg-bar-row{border-color:transparent}
    .ldg-bar-item.is-stale .ldg-bar-row{border-color:color-mix(in srgb,var(--warning-fg,#805300) 28%,transparent)}
    .ldg-bar-top{display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:nowrap}
    .ldg-bar-name{font-size:14px;font-weight:620;display:inline-flex;align-items:center;gap:6px;flex-wrap:nowrap;min-width:0}
    .ldg-bar-meta{font-size:11.5px;color:var(--muted,#6e6e73);font-weight:450;font-variant-numeric:tabular-nums;white-space:nowrap}
    .ldg-bar-hrs{font-size:14px;font-weight:650;font-variant-numeric:tabular-nums;color:var(--fg,#18181b);white-space:nowrap}
    .ldg-buckets{display:flex;gap:5px;flex-wrap:wrap}
    .ldg-bucket{padding:2px 8px;border-radius:999px;font-size:11.5px;background:var(--card,#fff);border:1px solid var(--apple-hairline,rgba(24,24,27,.08));color:var(--fg-secondary,#515156);font-variant-numeric:tabular-nums}
    .ldg-bucket.phase{background:var(--card,#fff);border-color:var(--line,rgba(24,24,27,.11));color:var(--fg-secondary,#52525b)}
    progress.ldg-progress{appearance:none;border:0 solid;overflow:clip;width:100%;height:5px;--progress-bar-radius:999px;border-radius:var(--progress-bar-radius);background:color-mix(in srgb,var(--fg,#18181b) 8%,transparent);--progress-bar-fill:var(--fg,#18181b)}
    progress.ldg-progress.ok{--progress-bar-fill:var(--done,#15803d)}
    progress.ldg-progress.warn{--progress-bar-fill:#d97706}
    progress.ldg-progress.danger{--progress-bar-fill:var(--bad,#d93025)}
    progress.ldg-progress::-webkit-progress-bar{background:transparent}
    progress.ldg-progress::-webkit-progress-value{background:var(--progress-bar-fill);border-radius:var(--progress-bar-radius);transition:inline-size .25s cubic-bezier(.23,1,.32,1)}
    progress.ldg-progress::-moz-progress-bar{background:var(--progress-bar-fill);border-radius:var(--progress-bar-radius);transition:inline-size .25s cubic-bezier(.23,1,.32,1)}
    .ldg-files{display:flex;gap:8px;flex-wrap:wrap}
    .ldg-cards-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px}
    .ldg-card-img{display:flex;flex-direction:column;gap:8px;padding:10px;border-radius:12px;border:1px solid var(--line,rgba(30,30,40,.09));background:var(--code-bg,#f5f5f7)}
    .ldg-card-thumb{padding:0;border:0;background:var(--card,#fff);border-radius:8px;overflow:hidden;cursor:zoom-in;width:100%;aspect-ratio:4 / 3;display:flex;align-items:center;justify-content:center}
    .ldg-card-thumb img{width:100%;height:100%;object-fit:contain;display:block}
    .ldg-card-cap{display:flex;align-items:flex-start;justify-content:space-between;gap:6px;flex-wrap:wrap}
    .ldg-card-fname{font-size:12px;color:var(--fg-secondary,#515156);word-break:break-all;line-height:1.35;flex:1 1 120px}
    .ldg-card-ops{display:flex;align-items:center;justify-content:flex-end;gap:6px;flex-wrap:wrap}
    .ldg-tip-wrap{position:relative;display:inline-flex;align-items:center;vertical-align:middle}
    .ldg-info-tip{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;padding:0;border:0;border-radius:999px;background:transparent;color:var(--muted,#6e6e73);opacity:.32;font-size:13px;line-height:1;cursor:help;font-family:inherit;transition:opacity .15s,color .15s,background-color .15s}
    .ldg-info-tip:hover,.ldg-info-tip:focus-visible{opacity:1!important;color:var(--wayon-ink,#18181b);background:var(--code-bg,rgba(118,118,128,.12));outline:none}
    .ldg-tip-pop{display:none;position:absolute;left:0;bottom:calc(100% + 6px);transform:none;z-index:70;width:max-content;max-width:min(280px,calc(100vw - 32px));padding:7px 10px;border-radius:10px;background:var(--fg,#1d1d1f);color:var(--card,#fff);font-size:12px;font-weight:450;line-height:1.45;white-space:normal;text-align:left;box-shadow:0 8px 24px rgba(0,0,0,.22);pointer-events:none;opacity:0;visibility:hidden;transition:opacity .15s,visibility .15s}
    .ldg-tip-wrap.right .ldg-tip-pop{left:auto;right:0}
    .ldg-tip-wrap.below .ldg-tip-pop{top:calc(100% + 6px);bottom:auto}
    .ldg-tip-wrap:hover .ldg-tip-pop,.ldg-tip-wrap:focus-within .ldg-tip-pop{display:block;opacity:1;visibility:visible}
    .ldg-title-row{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap}
    .ldg-sec-toggle{display:inline-flex;align-items:center;gap:6px;border:0;background:transparent;color:inherit;padding:3px 8px 3px 2px;margin:-3px 0 -3px -2px;border-radius:8px;cursor:pointer;font:inherit;text-align:left;transition:background-color .15s}
    .ldg-sec-toggle:hover{background:var(--code-bg,rgba(118,118,128,.1))}
    .ldg-sec-toggle:focus-visible{outline:2px solid var(--wayon-ink,#18181b);outline-offset:2px}
    .ldg-sec-toggle h3{margin:0;font-size:15px;font-weight:630;letter-spacing:-.015em}
    .ldg-sec-chev{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;color:var(--muted,#6e6e73);transition:transform .18s cubic-bezier(.23,1,.32,1);flex:none}
    .ldg-sec-chev svg{width:14px;height:14px}
    .ldg-sec-toggle[aria-expanded="false"] .ldg-sec-chev{transform:rotate(-90deg)}
    .ldg-sec-body{display:flex;flex-direction:column;gap:12px;min-width:0}
    .ldg-card.collapsed{gap:0;padding-block:14px}
    .ldg-ed-cell{cursor:cell;transition:background .12s}
    .ldg-ed-cell:hover{background:color-mix(in srgb,var(--wayon-ink,#18181b) 6%,var(--card,#fff))}
    .ldg-ed-cell.readonly{cursor:default}
    .ldg-ed-cell.readonly:hover{background:transparent}
    .ldg-ed-cell.editing{padding:2px 4px!important;background:var(--card,#fff)}
    .ldg-ed-cell.saving{opacity:.6}
    .ldg-inline-input{width:100%;min-width:64px;box-sizing:border-box;padding:4px 7px;border-radius:6px;border:1.5px solid var(--wayon-ink,#18181b);background:var(--card,#fff);color:var(--fg,#1d1d1f);font:inherit;text-align:inherit;outline:none}
    dialog.ldg-dialog.ldg-card-editor{max-width:min(960px,calc(100vw - 24px));max-height:min(94dvh,880px)}
    .ldg-ce-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(300px,420px);gap:16px;align-items:start}
    .ldg-ce-form{display:flex;flex-direction:column;gap:10px;min-width:0}
    .ldg-ce-rows{display:flex;flex-direction:column;gap:6px}
    .ldg-ce-row{display:grid;grid-template-columns:1fr 96px 32px;gap:6px;align-items:center}
    .ldg-ce-row input{box-sizing:border-box;width:100%;padding:7px 9px;border-radius:9px;border:1px solid var(--line-strong,rgba(30,30,40,.18));background:var(--code-bg,#f5f5f7);color:var(--fg,#1d1d1f);font-size:13.5px;font-family:inherit}
    .ldg-ce-row input.num{text-align:right;font-variant-numeric:tabular-nums}
    .ldg-ce-preview{display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px;border-radius:14px;background:var(--code-bg,#f4f5f7);border:1px solid var(--line,rgba(30,30,40,.09))}
    .ldg-ce-preview canvas{width:100%;max-width:390px;height:auto;border-radius:12px;display:block;box-shadow:0 4px 16px rgba(24,24,27,.12)}
    @media(max-width:820px){.ldg-ce-grid{grid-template-columns:1fr}}
    .ldg-subtotal{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12.5px;color:var(--muted,#6e6e73);font-variant-numeric:tabular-nums}
    .ldg-lt-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px 16px;align-items:stretch}
    @media(max-width:759px){.ldg-lt-grid{grid-template-columns:1fr;gap:16px}}
    .ldg-lt-item{grid-row:span 2;display:grid;grid-template-rows:1fr auto;grid-template-rows:subgrid;gap:8px;min-width:0}
    .ldg-lt-card{container:lt-card / inline-size;display:flex;flex-direction:column;border-radius:16px;background:var(--card,#fff);border:1px solid var(--line,rgba(24,24,27,.1));box-shadow:0 2px 10px rgba(24,24,27,.04);overflow:clip;min-width:0}
    .ldg-lt-card.danger{border-color:var(--bad-border,#f1c8c5)}
    .ldg-lt-card.warn{border-color:color-mix(in srgb,var(--warning-fg,#805300) 28%,var(--line,rgba(24,24,27,.1)))}
    .ldg-lt-banner{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:15px 18px;background:#2855a3;color:#fff}
    .ldg-lt-banner-main{display:flex;flex-direction:column;align-items:flex-start;gap:6px;min-width:0}
    .ldg-lt-name{margin:0;font-size:21px;font-weight:700;letter-spacing:-.015em;line-height:1.2;color:#fff}
    .ldg-lt-plan{display:inline-flex;align-items:center;padding:2px 10px;border-radius:999px;font-size:11.5px;font-weight:550;background:rgba(255,255,255,.18);color:#fff;white-space:nowrap}
    .ldg-lt-banner-meta{display:flex;flex-direction:column;align-items:flex-end;gap:3px;margin-inline-start:auto;text-align:right}
    .ldg-lt-eyebrow{font-size:11.5px;line-height:1.25;color:rgba(255,255,255,.88);white-space:nowrap}
    .ldg-lt-date{font-size:11.5px;line-height:1.25;color:rgba(255,255,255,.80);font-variant-numeric:tabular-nums;white-space:nowrap}
    .ldg-lt-body{display:flex;flex-direction:column;gap:14px;padding:16px 18px 18px;flex:1 1 auto;min-width:0}
    .ldg-lt-hero{display:flex;align-items:flex-end;justify-content:space-between;gap:14px;min-width:0}
    .ldg-lt-hero-main{display:flex;flex-direction:column;gap:3px;min-width:0}
    .ldg-lt-hero-lbl{display:inline-flex;align-items:center;gap:7px;flex-wrap:wrap;font-size:12px;font-weight:550;color:var(--muted,#6e6e73)}
    .ldg-lt-rem{font-size:30px;font-weight:740;line-height:1.1;letter-spacing:-.03em;font-variant-numeric:tabular-nums;color:var(--fg,#18181b)}
    .ldg-lt-rem.ok{color:var(--done,#15803d)}
    .ldg-lt-rem.warn{color:var(--warning-fg,#9a6700)}
    .ldg-lt-rem.danger{color:var(--bad,#d93025)}
    .ldg-lt-group-row{display:flex;flex-direction:column;align-items:flex-end;gap:3px;padding-inline-start:16px;border-inline-start:1px solid var(--line,rgba(24,24,27,.09));min-width:0;text-align:right}
    .ldg-lt-group-row>small{font-size:12px;font-weight:550;color:var(--muted,#6e6e73)}
    .ldg-lt-group-val{display:inline-flex;flex-direction:column;align-items:flex-end;gap:1px;font-variant-numeric:tabular-nums}
    .ldg-lt-group-val strong{font-size:22px;font-weight:700;line-height:1.15;letter-spacing:-.02em}
    .ldg-lt-group-val strong.ok{color:var(--fg,#18181b)}
    .ldg-lt-group-val strong.muted{color:var(--muted,#6e6e73)}
    .ldg-lt-group-val small{font-size:11px;color:var(--muted,#6e6e73);line-height:1.25}
    .ldg-lt-prog-wrap{display:flex;flex-direction:column;gap:5px}
    .ldg-lt-nums{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:auto}
    .ldg-lt-num{padding:10px 11px;border-radius:11px;background:var(--code-bg,#f5f5f7);display:flex;flex-direction:column;gap:3px;min-width:0}
    .ldg-lt-num small{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;color:var(--muted,#6e6e73);white-space:nowrap}
    .ldg-lt-num-tag{font-size:10.5px;padding:0 5px;border-radius:999px;background:rgba(24,24,27,.06);color:var(--fg-secondary,#52525b);font-variant-numeric:tabular-nums}
    .ldg-lt-num strong{font-size:17px;font-weight:680;line-height:1.2;font-variant-numeric:tabular-nums;color:var(--fg,#18181b)}
    .ldg-lt-num-sub{font-size:10.5px;color:var(--muted,#6e6e73);line-height:1.3;font-variant-numeric:tabular-nums}
    .ldg-lt-actions{display:flex;align-items:center;justify-content:flex-end;gap:6px;padding-inline:2px}
    @container lt-card (inline-size < 330px){
      .ldg-lt-hero{flex-direction:column;align-items:flex-start;gap:10px}
      .ldg-lt-group-row{align-items:flex-start;text-align:left;padding-inline-start:0;padding-block-start:10px;border-inline-start:0;border-block-start:1px solid var(--line,rgba(24,24,27,.09));width:100%}
      .ldg-lt-group-val{align-items:flex-start}
      .ldg-lt-rem{font-size:26px}
    }
    .ldg-lt-cutoff{max-width:100%;font-variant-numeric:tabular-nums}
    .ldg-lt-forecast-cell{color:#2855a3;font-weight:650;background:color-mix(in oklab,#2855a3 8%,transparent)}
    @media(prefers-color-scheme:dark){:root:not([data-theme="light"]) .ldg-lt-forecast-cell{color:#7ea8f8;background:color-mix(in oklab,#2855a3 22%,transparent)}}
    :root[data-theme="dark"] .ldg-lt-forecast-cell{color:#7ea8f8;background:color-mix(in oklab,#2855a3 22%,transparent)}
    @media(max-width:520px){.ldg-lt-cutoff{white-space:normal;border-radius:12px;line-height:1.35}}
    .ldg-summary-details>summary{cursor:pointer;font-weight:620;font-size:15px;list-style:none;display:flex;align-items:center;justify-content:space-between;gap:8px}
    .ldg-summary-details>summary::-webkit-details-marker{display:none}
    .ldg-summary-details>summary::after{content:"展开 ▾";font-size:12px;font-weight:500;color:var(--muted,#6e6e73)}
    .ldg-summary-details[open]>summary::after{content:"收起 ▴"}
    dialog.ldg-dialog.ldg-lightbox{max-width:min(940px,calc(100vw - 24px));max-height:min(94dvh,920px)}
    .ldg-lightbox-head,.ldg-dialog-head{display:flex;align-items:center;justify-content:space-between;gap:12px}
    .ldg-lightbox-stage{display:flex;align-items:center;justify-content:center;min-height:220px;background:var(--code-bg,#f5f5f7);border-radius:12px;padding:10px;overflow:auto}
    .ldg-lightbox-stage img{max-width:100%;max-height:70dvh;width:auto;height:auto;object-fit:contain;border-radius:6px;display:block}
    .ldg-btn.gsheet{background:#188038;border-color:#188038;color:#fff}
    .ldg-btn.gsheet:hover:not(:disabled){background:#137333;border-color:#137333}
    .ldg-sheet-toolbar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
    .ldg-sheet-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
    .ldg-fx-bar{display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:10px;border:1px solid var(--line-strong,rgba(30,30,40,.16));background:var(--code-bg,#f8f9fa);font-size:13px;flex-wrap:wrap}
    .ldg-fx-ref{min-width:86px;padding:3px 8px;border-radius:6px;background:var(--card,#fff);border:1px solid var(--line,rgba(30,30,40,.12));font-size:12px;font-weight:600;color:var(--fg-secondary,#515156);text-align:center;font-variant-numeric:tabular-nums;white-space:nowrap}
    .ldg-fx-sym{font-style:italic;font-weight:700;color:var(--muted,#6e6e73);font-family:ui-serif,Georgia,serif;user-select:none}
    .ldg-fx-input{flex:1 1 220px;min-width:0;min-height:30px;padding:4px 8px;border-radius:6px;border:1px solid transparent;background:var(--card,#fff);color:var(--fg,#1d1d1f);font-size:13.5px;font-family:inherit}
    .ldg-fx-input:focus{outline:2px solid var(--wayon-ink,#18181b);border-color:transparent}
    .ldg-fx-state{font-size:12px;white-space:nowrap;padding:2px 8px;border-radius:999px;font-weight:550}
    .ldg-fx-state.clean{color:var(--muted,#6e6e73);background:var(--card,#fff)}
    .ldg-fx-state.dirty{color:var(--warning-fg,#805300);background:var(--warning-bg,#fff8e8)}
    .ldg-sheet-wrap{overflow:auto;max-inline-size:100%;max-block-size:min(640px,74vh);border-radius:10px;border:1px solid var(--line-strong,rgba(30,30,40,.2));background:var(--card,#fff);content-visibility:auto;contain-intrinsic-size:auto 560px}
    @supports not (content-visibility:auto){.ldg-sheet-wrap{contain:layout style paint}}
    .ldg-sheet{width:100%;min-inline-size:1120px;border-collapse:separate;border-spacing:0;font-size:13px;font-variant-numeric:tabular-nums}
    .ldg-sheet caption{position:absolute;clip-path:inset(50%);overflow:hidden;width:1px;height:1px;margin:-1px}
    .ldg-sheet thead th{position:sticky;inset-block-start:0;z-index:3;background:var(--code-bg,#f8f9fa);border-right:1px solid var(--line-strong,rgba(30,30,40,.14));border-bottom:2px solid var(--line-strong,rgba(30,30,40,.2));padding:0;font-size:12px;font-weight:600;color:var(--fg-secondary,#515156);white-space:nowrap;user-select:none}
    .ldg-sheet thead th:not(:has(> button)){padding:7px 8px;text-align:center}
    .ldg-sheet thead th.ldg-rownum-col{inset-inline-start:0;z-index:4;width:42px;min-width:42px}
    .ldg-sort-btn{display:flex;align-items:center;justify-content:space-between;gap:5px;width:100%;min-height:32px;padding:6px 8px;border:0;background:transparent;color:inherit;font:inherit;cursor:pointer;text-align:left;white-space:nowrap}
    .ldg-sort-btn:hover{background:var(--line,rgba(30,30,40,.06));color:var(--fg,#1d1d1f)}
    .ldg-sort-btn:focus-visible{outline:2px solid var(--wayon-ink,#18181b);outline-offset:-2px}
    .ldg-col-letter{font-size:10.5px;font-weight:700;color:var(--muted,#6e6e73);margin-right:4px}
    .ldg-sort-icon{font-size:10px;opacity:.35}
    .ldg-sort-icon::before{content:"⇅"}
    .ldg-sheet thead th[aria-sort="ascending"] .ldg-sort-icon{opacity:1;color:var(--wayon-ink,#18181b)}
    .ldg-sheet thead th[aria-sort="ascending"] .ldg-sort-icon::before{content:"▲"}
    .ldg-sheet thead th[aria-sort="descending"] .ldg-sort-icon{opacity:1;color:var(--wayon-ink,#18181b)}
    .ldg-sheet thead th[aria-sort="descending"] .ldg-sort-icon::before{content:"▼"}
    .ldg-sheet tbody th.ldg-rownum{position:sticky;inset-inline-start:0;z-index:2;background:var(--code-bg,#f8f9fa);border-right:1px solid var(--line-strong,rgba(30,30,40,.16));border-bottom:1px solid var(--line,rgba(30,30,40,.1));padding:6px 4px;text-align:center;font-size:11.5px;font-weight:500;color:var(--muted,#6e6e73);white-space:nowrap;user-select:none}
    .ldg-sheet tbody tr:hover td{background:color-mix(in srgb,var(--wayon-ink,#18181b) 4%,var(--card,#fff))}
    .ldg-sheet tbody td.ldg-cell{position:relative;padding:6px 8px;border-right:1px solid var(--line,rgba(30,30,40,.1));border-bottom:1px solid var(--line,rgba(30,30,40,.1));background:var(--card,#fff);color:var(--fg,#1d1d1f);vertical-align:middle;cursor:cell;line-height:1.4;max-width:320px;overflow-wrap:anywhere}
    .ldg-sheet tbody td.ldg-cell.nowrap{white-space:nowrap}
    .ldg-sheet tbody td.ldg-cell.center{text-align:center}
    .ldg-sheet tbody td.ldg-cell.num{text-align:right;font-variant-numeric:tabular-nums}
    .ldg-sheet tbody td.ldg-cell.sel{outline:2px solid var(--wayon-ink,#18181b);outline-offset:-2px;background:color-mix(in srgb,var(--wayon-ink,#18181b) 7%,var(--card,#fff));z-index:1}
    .ldg-sheet tbody td.ldg-cell.editing{padding:0;outline:2px solid var(--wayon-ink,#18181b);outline-offset:-2px;z-index:2}
    .ldg-cell-input{display:block;width:100%;height:100%;min-height:31px;box-sizing:border-box;border:0;padding:5px 7px;background:var(--card,#fff);color:var(--fg,#1d1d1f);font:inherit;text-align:inherit;outline:none}
    .ldg-sheet tbody td.ldg-row-ops{padding:3px 6px;border-bottom:1px solid var(--line,rgba(30,30,40,.1));background:var(--card,#fff);white-space:nowrap;text-align:center}
    .ldg-row-op-btn{border:0;background:transparent;color:var(--muted,#6e6e73);width:24px;height:24px;border-radius:999px;cursor:pointer;font-size:13px;line-height:1;padding:0;display:inline-flex;align-items:center;justify-content:center}
    .ldg-row-op-btn:hover{background:var(--code-bg,#ebebf0);color:var(--fg,#1d1d1f)}
    .ldg-row-op-btn.del:hover{background:var(--bad-bg,#fff1f0);color:var(--bad,#d93025)}
    @media(hover:hover) and (pointer:fine){
      .ldg-head.ldg-topbar .ldg-head-actions{opacity:0;transition:opacity .16s ease}
      .ldg-head.ldg-topbar:hover .ldg-head-actions,.ldg-head.ldg-topbar:focus-within .ldg-head-actions,.ldg-head.ldg-topbar .ldg-head-actions:has(.is-syncing,.is-copied,[aria-expanded="true"],:disabled){opacity:1}
      .ldg-info-tip{opacity:0}
      .ldg-topbar:hover .ldg-info-tip,.ldg-topbar:focus-within .ldg-info-tip,.ldg-billing-bar:hover .ldg-info-tip,.ldg-billing-bar:focus-within .ldg-info-tip,.ldg-card>.ldg-head:hover .ldg-info-tip,.ldg-card>.ldg-head:focus-within .ldg-info-tip,.ldg-tip-wrap:focus-within .ldg-info-tip{opacity:.68}
      .ldg-table tbody tr .ops,.ldg-sheet tbody tr .ldg-row-op-btn,.ldg-card-img .ldg-card-ops,.ldg-lt-card .ldg-lt-actions{opacity:0;transition:opacity .15s ease}
      .ldg-table tbody tr:hover .ops,.ldg-table tbody tr:focus-within .ops,.ldg-sheet tbody tr:hover .ldg-row-op-btn,.ldg-sheet tbody tr:focus-within .ldg-row-op-btn,.ldg-card-img:hover .ldg-card-ops,.ldg-card-img:focus-within .ldg-card-ops,.ldg-lt-card:hover .ldg-lt-actions,.ldg-lt-card:focus-within .ldg-lt-actions,:is(.ops,.ldg-card-ops,.ldg-lt-actions):has(.is-syncing,.is-copied){opacity:1}
      .ldg-bar-item.ldg-copied-item .ldg-copied-ops{position:absolute;top:7px;right:9px;width:auto;margin-top:0;padding:3px 4px;border:0;border-radius:999px;background:color-mix(in srgb,var(--card,#fff) 94%,transparent);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 2px 10px rgba(15,23,42,.1),inset 0 0 0 1px var(--line,rgba(24,24,27,.09));opacity:0;pointer-events:none;transform:translateY(2px);transition:opacity .15s cubic-bezier(.23,1,.32,1),transform .15s cubic-bezier(.23,1,.32,1)}
      .ldg-bar-item.ldg-copied-item .ldg-copied-ops .ldg-icon-btn.sm{width:26px;height:26px;min-inline-size:26px;min-block-size:26px;border-color:transparent;background:transparent}
      .ldg-bar-item.ldg-copied-item .ldg-copied-ops .ldg-icon-btn.sm.is-copied{color:var(--done,#15803d);background:var(--done-bg,#edf7ef)}
      .ldg-bar-item.ldg-copied-item .ldg-copied-ops .ldg-icon-btn.sm:hover{background:var(--code-bg,rgba(24,24,27,.08))}
      .ldg-bar-item.ldg-copied-item:hover .ldg-copied-ops,.ldg-bar-item.ldg-copied-item:focus-within .ldg-copied-ops,.ldg-bar-item.ldg-copied-item .ldg-copied-ops:has(.is-syncing){opacity:1;pointer-events:auto;transform:translateY(0)}
    }
    .ldg-sheet tfoot td{position:sticky;inset-block-end:0;z-index:3;background:var(--code-bg,#f8f9fa);border-top:2px solid var(--line-strong,rgba(30,30,40,.18));border-right:1px solid var(--line,rgba(30,30,40,.1));padding:7px 8px;font-weight:650;font-size:12.5px;white-space:nowrap}
    .ldg-salary-tools{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
    .ldg-salary-tools-grp{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
    .ldg-md{display:flex;flex-direction:column;gap:10px;font-size:14px;line-height:1.6}
    .ldg-md h1,.ldg-md h2,.ldg-md h3,.ldg-md h4,.ldg-md h5,.ldg-md h6{margin:8px 0 2px;font-weight:650}
    .ldg-md h1{font-size:18px}.ldg-md h2{font-size:15.5px}.ldg-md h3{font-size:14.5px}.ldg-md h4,.ldg-md h5,.ldg-md h6{font-size:13.5px;color:var(--fg-secondary,#515156)}
    .ldg-md p{margin:0}.ldg-md ul,.ldg-md ol{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:4px}
    .ldg-md li>ul,.ldg-md li>ol{margin-top:4px}
    .ldg-md code{padding:1px 5px;border-radius:5px;background:var(--code-bg,#f5f5f7);font-size:12.5px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
    .ldg-md a{color:var(--wayon-ink,#18181b);text-decoration:underline;text-underline-offset:2px}
    .ldg-md hr,.ldg-hr{border:0;border-top:1px solid var(--line,rgba(30,30,40,.12));margin:6px 0}
    .ldg-md blockquote{margin:0;padding:8px 12px;border-left:3px solid var(--wayon-ink,#18181b);background:var(--code-bg,#f5f5f7);border-radius:0 8px 8px 0;color:var(--fg-secondary,#515156)}
    .ldg-empty{padding:24px;text-align:center;color:var(--muted,#6e6e73);font-size:13.5px;display:flex;flex-direction:column;align-items:center;gap:10px;border-radius:12px;border:1px dashed var(--line-strong,rgba(30,30,40,.18));background:var(--card,#fff)}
    dialog.ldg-dialog{max-width:min(520px,calc(100vw - 24px));max-height:min(90dvh,720px);width:100%;padding:0;overflow:auto;border:1px solid var(--wayon-panel-border,var(--line-strong,rgba(30,30,40,.14)));border-radius:var(--wayon-r-panel,24px);background:var(--wayon-panel-bg,var(--card,#fff));backdrop-filter:blur(24px) saturate(180%);-webkit-backdrop-filter:blur(24px) saturate(180%);color:var(--fg,#1d1d1f);box-shadow:inset 0 1px .5px var(--apple-glass-rim-top,rgba(255,255,255,.7)),0 24px 64px rgba(0,0,0,.22)}
    dialog.ldg-dialog[open]{display:flex;flex-direction:column}
    dialog.ldg-dialog:modal{overscroll-behavior:contain}
    dialog.ldg-dialog::backdrop{background:rgba(0,0,0,.38);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);overflow:hidden;overscroll-behavior:contain}
    .ldg-dialog-body{padding:20px;display:flex;flex-direction:column;gap:12px}
    .ldg-dialog-body h3{margin:0;font-size:17px;font-weight:650;letter-spacing:-.015em}
    .ldg-form-err{margin:0;padding:8px 10px;border-radius:8px;background:var(--bad-bg,#fff1f0);border:1px solid var(--bad-border,#f1c8c5);color:var(--bad,#d93025);font-size:12.5px;line-height:1.45}
    .ldg-form-err:empty{display:none}
    .ldg-field{display:flex;flex-direction:column;gap:4px;font-size:13px}
    .ldg-field label{color:var(--fg-secondary,#515156);font-weight:500}
    .ldg-field input,.ldg-field select,.ldg-field textarea{box-sizing:border-box;width:100%;padding:8px 10px;border-radius:10px;border:1px solid var(--line-strong,rgba(30,30,40,.18));background:var(--code-bg,#f5f5f7);color:var(--fg,#1d1d1f);font-size:14px;font-family:inherit}
    .ldg-field-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .ldg-dialog-foot{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-top:4px}
    .ldg-dialog-foot .ldg-btn{border-radius:var(--wayon-r-pill,999px);min-height:38px;padding:0 18px}
    @container (width < 600px){
      .ldg-table,.ldg-table thead,.ldg-table tbody,.ldg-table tr,.ldg-table th,.ldg-table td{display:block}
      .ldg-table thead{display:none}
      .ldg-table thead th:first-child{position:static}
      .ldg-table tr{margin:10px;border:1px solid var(--line,rgba(30,30,40,.09));border-radius:12px;overflow:clip;background:var(--card,#fff)}
      .ldg-table tbody th{position:sticky;inset-block-start:0;inset-inline-start:auto;z-index:2;background:var(--code-bg,#f5f5f7);border-bottom:1px solid var(--line,rgba(30,30,40,.09));white-space:normal;overflow-wrap:anywhere}
      .ldg-table td{display:flex;justify-content:space-between;gap:10px;text-align:right;border-bottom:1px solid var(--line,rgba(30,30,40,.06))}
      .ldg-table td:last-child{border-bottom:0}
      .ldg-table td::before{content:attr(data-label);font-weight:500;color:var(--muted,#6e6e73);text-align:left;flex:none}
      .ldg-table .num{text-align:right}
    }
    @media(pointer:coarse),(max-width:599px){
      .ldg-btn,.ldg-btn.sm,.ldg-pill,.ldg-tab{min-height:44px}
      .ldg-icon-btn,.ldg-icon-btn.sm{width:44px;height:44px;min-inline-size:44px;min-block-size:44px}
      .ldg-search,.ldg-month-select,.ldg-field input,.ldg-field select,.ldg-field textarea,.ldg-ce-row input{font-size:16px;min-height:44px}
      .ldg-field-grid{grid-template-columns:1fr}
      .ldg-lt-nums{grid-template-columns:repeat(3,1fr)}
    }
    @media(max-width:639px){
      .ldg-stats{grid-template-columns:repeat(2,minmax(0,1fr))}
      .ldg-stat{padding:13px 14px}
      .ldg-stat-val{font-size:18px}
      .ldg-stat:nth-child(odd){border-inline-start:0}
      .ldg-stat:nth-child(n+3){border-block-start:1px solid var(--apple-hairline,rgba(24,24,27,.07))}
    }
    @media(max-width:420px){
      .ldg-stat-val{font-size:16.5px}
    }
    @media(max-width:599px){
      .ldg-tip-pop,.ldg-tip-wrap.right .ldg-tip-pop,.ldg-tip-wrap.below .ldg-tip-pop{position:fixed;left:12px;right:12px;bottom:16px;top:auto;width:auto;max-width:none;transform:none}
      .ldg-bar-item{flex-wrap:wrap}
      .ldg-bar-ops{margin-inline-start:auto}
    }
    @media(prefers-reduced-motion:reduce){
      .ldg-pill,.ldg-btn,.ldg-icon-btn,.ldg-sec-chev,.ldg-bar-item.ldg-teacher-card,.ldg-bar-item.ldg-copied-item,.ldg-bar-item.ldg-copied-item .ldg-copied-ops{transition:none!important}
      progress.ldg-progress::-webkit-progress-value{transition:none!important}
      progress.ldg-progress::-moz-progress-bar{transition:none!important}
    }
    .ldg-audit-banner{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;padding:14px 16px;border-radius:14px;border:1px solid color-mix(in srgb,#d93025 28%,var(--line,rgba(30,30,40,.12)));background:color-mix(in srgb,#ff3b30 6%,var(--card,#fff));color:var(--fg,#1d1d1f);flex-wrap:wrap}
    .ldg-audit-body{display:flex;flex-direction:column;gap:6px;min-width:220px;flex:1}
    .ldg-audit-title{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:650;color:#b3261e}
    .ldg-audit-dot{width:8px;height:8px;border-radius:50%;background:#ff3b30;flex:none}
    .ldg-audit-desc{font-size:13px;line-height:1.5;color:var(--fg-secondary,#515156)}
    .ldg-audit-tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:2px}
    .ldg-audit-tag{font-size:12px;padding:2px 8px;border-radius:999px;background:var(--card,#fff);border:1px solid color-mix(in srgb,#d93025 22%,var(--line,rgba(30,30,40,.12)));color:#b3261e;white-space:nowrap}
    /* === Spatial Frosted Glass (data-skin="spatial") === */
    #ledger-panel{background:transparent;padding:4px 0 32px;border-radius:0;box-sizing:border-box;color:var(--wayon-skin-ink,#14171F)}
    .ldg-head.ldg-topbar{border-radius:var(--wayon-r-bar,26px);background:var(--wayon-skin-glass-bg,rgba(255,255,255,.74));border:1px solid var(--wayon-skin-border,rgba(255,255,255,.72));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94)),var(--wayon-skin-shadow-float,0 16px 44px -14px rgba(15,23,42,.11),0 4px 12px -4px rgba(15,23,42,.05));backdrop-filter:blur(20px) saturate(165%);-webkit-backdrop-filter:blur(20px) saturate(165%);padding:8px 12px 8px 14px;min-height:52px;margin-bottom:2px}
    .ldg-head.ldg-topbar .ldg-head-actions{padding-inline-start:10px;border-inline-start:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.075));opacity:1!important}
    .ldg-head.ldg-topbar .ldg-tablist,.ldg-tablist{display:inline-flex;align-items:center;gap:2px;height:36px;min-height:36px;padding:3px;border-radius:var(--wayon-r-btn,999px);background:var(--wayon-skin-accent-soft,rgba(20,23,31,.065));border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.06));box-sizing:border-box}
    .ldg-head.ldg-topbar .ldg-tab,.ldg-tab{height:28px;min-height:28px;padding:0 13px;border-radius:var(--wayon-r-btn,999px);background:transparent;color:var(--wayon-skin-ink-2,#3A4252);font-size:13px;font-weight:550;box-shadow:none;position:relative;transition:color .15s ease,background-color .15s ease,box-shadow .15s ease}
    .ldg-tab:hover{color:var(--wayon-skin-ink,#14171F);background:rgba(255,255,255,.45)}
    .ldg-tab[aria-selected="true"]{background:var(--wayon-skin-glass-strong,rgba(255,255,255,.94))!important;color:var(--wayon-skin-ink,#14171F)!important;font-weight:650!important;box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.96)),0 2px 8px -2px rgba(15,23,42,.12)!important}
    .ldg-tab[aria-selected="true"]::after{content:none;display:none}
    .ldg-space-chip{background:var(--wayon-skin-accent-soft,rgba(20,23,31,.065));border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.08));color:var(--wayon-skin-ink,#14171F);font-weight:650;height:30px;padding:0 11px;border-radius:var(--wayon-r-btn,999px)}
    .ldg-billing-bar{padding:10px 14px;border-radius:var(--wayon-r-bar,26px);background:var(--wayon-skin-glass-bg,rgba(255,255,255,.74));border:1px solid var(--wayon-skin-border,rgba(255,255,255,.72));backdrop-filter:blur(20px) saturate(165%);-webkit-backdrop-filter:blur(20px) saturate(165%);box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94)),var(--wayon-skin-shadow-panel,0 10px 32px -12px rgba(15,23,42,.08),0 2px 8px -2px rgba(15,23,42,.04))}
    .ldg-billing-bar-right{padding-inline-start:12px;border-inline-start:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.075))}
    .ldg-seg-pills{background:var(--wayon-skin-accent-soft,rgba(20,23,31,.065));border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.06));padding:3px;border-radius:var(--wayon-r-btn,999px)}
    .ldg-seg-pills .ldg-pill{min-height:28px;height:28px;padding:0 12px;font-size:12.5px}
    .ldg-seg-pills .ldg-pill.on{background:var(--wayon-skin-glass-strong,rgba(255,255,255,.94));color:var(--wayon-skin-ink,#14171F);font-weight:650;box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.96)),0 2px 8px -2px rgba(15,23,42,.12)}
    .ldg-pill{min-height:34px;border-radius:var(--wayon-r-btn,999px);border:1px solid var(--wayon-skin-hairline-strong,rgba(15,23,42,.12));background:var(--wayon-skin-glass-strong,rgba(255,255,255,.84));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.92));color:var(--wayon-skin-ink-2,#3A4252)}
    .ldg-pill.forecast{border-style:dashed;border-color:var(--wayon-skin-hairline-strong,rgba(15,23,42,.22));background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.54));color:var(--wayon-skin-ink,#14171F)}
    .ldg-btn{min-height:34px;height:34px;border-radius:var(--wayon-r-btn,999px);border:1px solid var(--wayon-skin-hairline-strong,rgba(15,23,42,.12));background:var(--wayon-skin-glass-strong,rgba(255,255,255,.88));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94));color:var(--wayon-skin-ink,#14171F)}
    .ldg-btn.sm{min-height:30px;height:30px;padding:0 11px;font-size:12px}
    .ldg-btn.ldg-btn-tonal{background:var(--wayon-skin-accent-soft,rgba(20,23,31,.065));border-color:var(--wayon-skin-hairline,rgba(15,23,42,.08));box-shadow:none;color:var(--wayon-skin-ink,#14171F)}
    .ldg-btn.primary,.ldg-icon-btn.primary,.ldg-icon-btn.ink,.ldg-pill.on,.ldg-pill.forecast.on{background:var(--wayon-skin-cta-bg,var(--ldg-accent-bg));border-color:transparent;color:var(--wayon-skin-cta-fg,var(--ldg-accent-fg));box-shadow:var(--wayon-skin-cta-shadow,0 6px 16px -6px rgba(20,23,31,.34),inset 0 1px 0 rgba(255,255,255,.16))}
    .ldg-icon-btn{width:34px;height:34px;min-inline-size:34px;min-block-size:34px;border-radius:var(--wayon-r-btn,999px);border:1px solid var(--wayon-skin-hairline-strong,rgba(15,23,42,.12));background:var(--wayon-skin-glass-strong,rgba(255,255,255,.88));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94));color:var(--wayon-skin-ink-2,#3A4252)}
    .ldg-icon-btn.ghost{background:transparent;border-color:transparent;box-shadow:none;color:var(--wayon-skin-muted,#636E82)}
    .ldg-icon-btn.sync{background:var(--wayon-skin-glass-strong,rgba(255,255,255,.88));border-color:var(--wayon-skin-hairline-strong,rgba(15,23,42,.12));color:var(--wayon-skin-ink,#14171F)}
    @media(hover:hover) and (pointer:fine){
      .ldg-btn:hover:not(:disabled):not(.primary):not(.danger):not(.gsheet){background:var(--wayon-skin-accent-soft,rgba(20,23,31,.065));border-color:var(--wayon-skin-accent-border,rgba(20,23,31,.16))}
      .ldg-btn.primary:hover:not(:disabled),.ldg-icon-btn.primary:hover:not(:disabled),.ldg-icon-btn.ink:hover:not(:disabled){background:var(--wayon-skin-cta-hover,var(--ldg-accent-bg-hover));border-color:transparent;color:var(--wayon-skin-cta-fg,var(--ldg-accent-fg))}
      .ldg-icon-btn:hover:not(:disabled):not(.primary):not(.ink):not(.danger):not(.gsheet):not(.is-done):not(.is-copied){background:var(--wayon-skin-accent-soft,rgba(20,23,31,.065));border-color:var(--wayon-skin-accent-border,rgba(20,23,31,.16));color:var(--wayon-skin-ink,#14171F)}
    }
    .ldg-stats{border-radius:var(--wayon-r-card,18px);background:var(--wayon-skin-glass-bg,rgba(255,255,255,.74));border:1px solid var(--wayon-skin-border,rgba(255,255,255,.72));backdrop-filter:blur(20px) saturate(165%);-webkit-backdrop-filter:blur(20px) saturate(165%);box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94)),var(--wayon-skin-shadow-panel,0 10px 32px -12px rgba(15,23,42,.08),0 2px 8px -2px rgba(15,23,42,.04))}
    .ldg-stat+.ldg-stat{border-inline-start:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.075))}
    .ldg-stat-val,.ldg-stat-val.accent{color:var(--wayon-skin-ink,#14171F)}
    .ldg-stat-val.ok{color:var(--wayon-skin-ok-ink,#146C34)}
    .ldg-stat-val.warn{color:var(--wayon-skin-warn-ink,#92400E)}
    .ldg-stat-label,.ldg-stat-sub{color:var(--wayon-skin-muted,#636E82)}
    .ldg-card,.ldg-lock{border-radius:var(--wayon-r-card,18px);border:1px solid var(--wayon-skin-border,rgba(255,255,255,.72));background:var(--wayon-skin-glass-bg,rgba(255,255,255,.74));backdrop-filter:blur(20px) saturate(165%);-webkit-backdrop-filter:blur(20px) saturate(165%);box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94)),var(--wayon-skin-shadow-panel,0 10px 32px -12px rgba(15,23,42,.08),0 2px 8px -2px rgba(15,23,42,.04))}
    .ldg-empty{border-radius:var(--wayon-r-card,18px);border:1px dashed var(--wayon-skin-hairline-strong,rgba(15,23,42,.18));background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.54));backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px)}
    .ldg-bar-item.ldg-teacher-card,.ldg-copied-rail,.ldg-bar-item.ldg-copied-item,.ldg-card-img,.ldg-lt-card,.ldg-lt-num{border-color:var(--wayon-skin-border,rgba(255,255,255,.68));background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.56));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.92))}
    .ldg-lt-card{background:var(--wayon-skin-glass-strong,rgba(255,255,255,.86));border-radius:var(--wayon-r-card,18px);box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94)),var(--wayon-skin-shadow-panel,0 10px 32px -12px rgba(15,23,42,.08))}
    .ldg-billing-bar .ldg-month-select,.ldg-month-select,.ldg-search{background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.58));border:1px solid var(--wayon-skin-hairline-strong,rgba(15,23,42,.12));color:var(--wayon-skin-ink,#14171F);min-height:34px;border-radius:var(--wayon-r-btn,999px)}
    .ldg-table-wrap,.ldg-sheet-wrap{border-radius:var(--wayon-r-inner,12px);border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.08));background:var(--wayon-skin-glass-strong,rgba(255,255,255,.84));box-shadow:inset 0 1px 0 rgba(255,255,255,.88)}
    .ldg-table thead,.ldg-table thead th:first-child,.ldg-sheet thead th,.ldg-sheet tfoot td{background:rgba(241,245,250,.92)}
    .ldg-table thead th{color:var(--wayon-skin-ink-2,#3A4252);font-weight:650;border-bottom:1px solid var(--wayon-skin-hairline-strong,rgba(15,23,42,.12));border-right:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.06))}
    .ldg-table thead th:last-child{border-right:0}
    .ldg-table tbody tr,.ldg-table tbody th{background:transparent;transition:background-color .12s ease}
    .ldg-table tbody tr:nth-child(even),.ldg-table tbody tr:nth-child(even) th{background:rgba(15,23,42,.025)}
    .ldg-table tbody tr:hover,.ldg-table tbody tr:hover th,.ldg-table tbody tr:hover td{background:var(--wayon-skin-accent-soft,rgba(20,23,31,.055))}
    .ldg-table th,.ldg-table td{border-bottom:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.075))}
    .ldg-sheet thead th{border-right:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.075));border-bottom:1px solid var(--wayon-skin-hairline-strong,rgba(15,23,42,.14));color:var(--wayon-skin-ink-2,#3A4252)}
    .ldg-sheet tbody td.ldg-cell,.ldg-sheet tbody td.ldg-row-ops{background:rgba(255,255,255,.72);border-color:var(--wayon-skin-hairline,rgba(15,23,42,.08))}
    .ldg-sheet tbody tr:nth-child(even) td.ldg-cell{background:rgba(241,245,250,.56)}
    .ldg-sheet tbody tr:hover td.ldg-cell{background:var(--wayon-skin-accent-soft,rgba(20,23,31,.055))}
    .ldg-sheet tbody th.ldg-rownum,.ldg-fx-bar{background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.64));border-color:var(--wayon-skin-hairline,rgba(15,23,42,.10))}
    .ldg-field input,.ldg-field select,.ldg-field textarea,.ldg-ce-row input{background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.58));border:1px solid var(--wayon-skin-hairline-strong,rgba(15,23,42,.14));color:var(--wayon-skin-ink,#14171F);border-radius:var(--wayon-r-inner,12px)}
    dialog.ldg-dialog{border-radius:var(--wayon-r-panel,24px);border:1px solid var(--wayon-skin-border,rgba(255,255,255,.72));background:var(--wayon-skin-glass-strong,rgba(255,255,255,.88));backdrop-filter:blur(24px) saturate(180%);-webkit-backdrop-filter:blur(24px) saturate(180%);color:var(--wayon-skin-ink,#14171F);box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94)),var(--wayon-skin-shadow-float,0 16px 44px -14px rgba(15,23,42,.18),0 4px 12px -4px rgba(15,23,42,.08))}
    dialog.ldg-dialog::backdrop{background:rgba(15,23,42,.34);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
    .ldg-audit-banner{border-radius:var(--wayon-r-card,18px);border:1px solid var(--wayon-skin-bad-border,rgba(220,38,38,.26));background:color-mix(in srgb,var(--wayon-skin-bad-soft,rgba(220,38,38,.09)) 70%,var(--wayon-skin-glass-strong,rgba(255,255,255,.86)));backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.88))}
    .ldg-audit-title{color:var(--wayon-skin-bad-ink,#B91C1C)}
    .ldg-audit-dot{background:var(--wayon-skin-bad,#DC2626)}
    .ldg-audit-tag{border-color:var(--wayon-skin-bad-border,rgba(220,38,38,.26));background:var(--wayon-skin-glass-strong,rgba(255,255,255,.88));color:var(--wayon-skin-bad-ink,#B91C1C)}
    .ldg-icon-btn .ldg-duotone-fill{opacity:.14;fill:currentColor;stroke:none}
    .ldg-icon-btn.primary .ldg-duotone-fill,.ldg-icon-btn.ink .ldg-duotone-fill,.ldg-icon-btn.gsheet .ldg-duotone-fill{fill:currentColor;opacity:.2}
    .ldg-icon-btn.danger .ldg-duotone-fill{fill:var(--wayon-skin-bad,#DC2626);opacity:.18}
    .ldg-icon-btn.is-done .ldg-duotone-fill,.ldg-icon-btn.is-copied .ldg-duotone-fill{fill:var(--wayon-skin-ok,#15803D);opacity:.2}
    @media(max-width:739px){
      .ldg-billing-bar-right,.ldg-head.ldg-topbar .ldg-head-actions{padding-inline-start:0;border-inline-start:0}
    }
    @media(prefers-color-scheme:dark){
      :root:not([data-theme="light"]) #ledger-panel{background:transparent;color:var(--wayon-skin-ink,#F2F5F9)}
      :root:not([data-theme="light"]) .ldg-head.ldg-topbar,:root:not([data-theme="light"]) .ldg-billing-bar,:root:not([data-theme="light"]) .ldg-stats,:root:not([data-theme="light"]) .ldg-card,:root:not([data-theme="light"]) .ldg-lock,:root:not([data-theme="light"]) dialog.ldg-dialog{background:var(--wayon-skin-glass-bg,rgba(24,29,39,.76));border-color:var(--wayon-skin-border,rgba(255,255,255,.10));color:var(--wayon-skin-ink,#F2F5F9);box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.13)),var(--wayon-skin-shadow-panel,0 12px 36px -12px rgba(0,0,0,.48),0 2px 10px -2px rgba(0,0,0,.28))}
      :root:not([data-theme="light"]) dialog.ldg-dialog{background:var(--wayon-skin-glass-strong,rgba(31,38,50,.88))}
      :root:not([data-theme="light"]) dialog.ldg-dialog::backdrop{background:rgba(0,0,0,.56)}
      :root:not([data-theme="light"]) .ldg-stat+.ldg-stat,:root:not([data-theme="light"]) .ldg-head.ldg-topbar .ldg-head-actions,:root:not([data-theme="light"]) .ldg-billing-bar-right{border-inline-start-color:var(--wayon-skin-hairline,rgba(255,255,255,.085))}
      :root:not([data-theme="light"]) .ldg-stat-val,:root:not([data-theme="light"]) .ldg-stat-val.accent{color:var(--wayon-skin-ink,#F2F5F9)}
      :root:not([data-theme="light"]) .ldg-stat-val.ok{color:var(--wayon-skin-ok-ink,#86EFAC)}
      :root:not([data-theme="light"]) .ldg-stat-val.warn{color:var(--wayon-skin-warn-ink,#FCD34D)}
      :root:not([data-theme="light"]) .ldg-stat-label,:root:not([data-theme="light"]) .ldg-stat-sub{color:var(--wayon-skin-muted,#8E9AB0)}
      :root:not([data-theme="light"]) .ldg-head.ldg-topbar .ldg-tablist,:root:not([data-theme="light"]) .ldg-tablist,:root:not([data-theme="light"]) .ldg-seg-pills{background:var(--wayon-skin-accent-soft,rgba(232,238,248,.10));border-color:var(--wayon-skin-hairline,rgba(255,255,255,.085))}
      :root:not([data-theme="light"]) .ldg-head.ldg-topbar .ldg-tab,:root:not([data-theme="light"]) .ldg-tab,:root:not([data-theme="light"]) .ldg-seg-pills .ldg-pill{color:var(--wayon-skin-ink-2,#C8D1DF)}
      :root:not([data-theme="light"]) .ldg-tab:hover,:root:not([data-theme="light"]) .ldg-seg-pills .ldg-pill:hover{color:var(--wayon-skin-ink,#F2F5F9);background:rgba(255,255,255,.06)}
      :root:not([data-theme="light"]) .ldg-tab[aria-selected="true"],:root:not([data-theme="light"]) .ldg-seg-pills .ldg-pill.on{background:rgba(255,255,255,.15)!important;color:#FFFFFF!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 2px 8px -2px rgba(0,0,0,.38)!important}
      :root:not([data-theme="light"]) .ldg-space-chip{background:var(--wayon-skin-accent-soft,rgba(232,238,248,.10));border-color:var(--wayon-skin-hairline,rgba(255,255,255,.10));color:var(--wayon-skin-ink,#F2F5F9)}
      :root:not([data-theme="light"]) .ldg-pill,:root:not([data-theme="light"]) .ldg-btn,:root:not([data-theme="light"]) .ldg-icon-btn,:root:not([data-theme="light"]) .ldg-billing-bar .ldg-month-select,:root:not([data-theme="light"]) .ldg-month-select,:root:not([data-theme="light"]) .ldg-search{background:var(--wayon-skin-glass-strong,rgba(31,38,50,.88));border-color:var(--wayon-skin-hairline-strong,rgba(255,255,255,.16));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.13));color:var(--wayon-skin-ink,#F2F5F9)}
      :root:not([data-theme="light"]) .ldg-icon-btn.ghost{background:transparent;border-color:transparent;box-shadow:none;color:var(--wayon-skin-muted,#8E9AB0)}
      :root:not([data-theme="light"]) .ldg-btn.primary,:root:not([data-theme="light"]) .ldg-icon-btn.primary,:root:not([data-theme="light"]) .ldg-icon-btn.ink,:root:not([data-theme="light"]) .ldg-pill.on,:root:not([data-theme="light"]) .ldg-pill.forecast.on{background:var(--wayon-skin-cta-bg,var(--ldg-accent-bg));border-color:transparent;color:var(--wayon-skin-cta-fg,var(--ldg-accent-fg));box-shadow:var(--wayon-skin-cta-shadow,0 6px 18px -6px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.65))}
      :root:not([data-theme="light"]) .ldg-bar-item.ldg-teacher-card,:root:not([data-theme="light"]) .ldg-copied-rail,:root:not([data-theme="light"]) .ldg-bar-item.ldg-copied-item,:root:not([data-theme="light"]) .ldg-card-img,:root:not([data-theme="light"]) .ldg-lt-num,:root:not([data-theme="light"]) .ldg-empty{background:var(--wayon-skin-glass-subtle,rgba(24,29,39,.56));border-color:var(--wayon-skin-border,rgba(255,255,255,.10));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.09))}
      :root:not([data-theme="light"]) .ldg-lt-card{background:var(--wayon-skin-glass-strong,rgba(31,38,50,.86));border-color:var(--wayon-skin-border,rgba(255,255,255,.10));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.13)),var(--wayon-skin-shadow-panel,0 12px 36px -12px rgba(0,0,0,.48))}
      :root:not([data-theme="light"]) .ldg-table-wrap,:root:not([data-theme="light"]) .ldg-sheet-wrap{background:var(--wayon-skin-glass-strong,rgba(31,38,50,.82));border-color:var(--wayon-skin-hairline,rgba(255,255,255,.10));box-shadow:none}
      :root:not([data-theme="light"]) .ldg-table thead,:root:not([data-theme="light"]) .ldg-table thead th:first-child,:root:not([data-theme="light"]) .ldg-sheet thead th,:root:not([data-theme="light"]) .ldg-sheet tfoot td,:root:not([data-theme="light"]) .ldg-sheet tbody th.ldg-rownum,:root:not([data-theme="light"]) .ldg-fx-bar{background:rgba(20,25,34,.92);color:var(--wayon-skin-ink-2,#C8D1DF);border-color:var(--wayon-skin-hairline,rgba(255,255,255,.10))}
      :root:not([data-theme="light"]) .ldg-table tbody tr,:root:not([data-theme="light"]) .ldg-table tbody th{background:transparent;color:var(--wayon-skin-ink,#F2F5F9)}
      :root:not([data-theme="light"]) .ldg-table tbody tr:nth-child(even),:root:not([data-theme="light"]) .ldg-table tbody tr:nth-child(even) th{background:rgba(255,255,255,.03)}
      :root:not([data-theme="light"]) .ldg-table tbody tr:hover,:root:not([data-theme="light"]) .ldg-table tbody tr:hover th,:root:not([data-theme="light"]) .ldg-table tbody tr:hover td{background:var(--wayon-skin-accent-soft,rgba(232,238,248,.10))}
      :root:not([data-theme="light"]) .ldg-table th,:root:not([data-theme="light"]) .ldg-table td{border-bottom-color:var(--wayon-skin-hairline,rgba(255,255,255,.085))}
      :root:not([data-theme="light"]) .ldg-sheet tbody td.ldg-cell,:root:not([data-theme="light"]) .ldg-sheet tbody td.ldg-row-ops{background:rgba(24,29,39,.72);color:var(--wayon-skin-ink,#F2F5F9);border-color:var(--wayon-skin-hairline,rgba(255,255,255,.085))}
      :root:not([data-theme="light"]) .ldg-sheet tbody tr:nth-child(even) td.ldg-cell,:root:not([data-theme="light"]) .ldg-sheet tbody tr:nth-child(even) td.ldg-row-ops{background:rgba(255,255,255,.03)}
      :root:not([data-theme="light"]) .ldg-sheet tbody tr:hover td.ldg-cell{background:var(--wayon-skin-accent-soft,rgba(232,238,248,.10))}
      :root:not([data-theme="light"]) .ldg-field input,:root:not([data-theme="light"]) .ldg-field select,:root:not([data-theme="light"]) .ldg-field textarea,:root:not([data-theme="light"]) .ldg-ce-row input{background:var(--wayon-skin-glass-subtle,rgba(24,29,39,.56));border-color:var(--wayon-skin-hairline-strong,rgba(255,255,255,.16));color:var(--wayon-skin-ink,#F2F5F9)}
      :root:not([data-theme="light"]) .ldg-audit-banner{background:color-mix(in srgb,var(--wayon-skin-bad-soft,rgba(239,68,68,.14)) 70%,var(--wayon-skin-glass-strong,rgba(31,38,50,.88)));border-color:var(--wayon-skin-bad-border,rgba(248,113,113,.28));color:var(--wayon-skin-ink,#F2F5F9)}
      :root:not([data-theme="light"]) .ldg-audit-title{color:var(--wayon-skin-bad-ink,#FCA5A5)}
      :root:not([data-theme="light"]) .ldg-audit-tag{background:rgba(255,255,255,.08);border-color:var(--wayon-skin-bad-border,rgba(248,113,113,.28));color:var(--wayon-skin-bad-ink,#FCA5A5)}
      :root:not([data-theme="light"]) .ldg-icon-btn .ldg-duotone-fill{fill:currentColor;opacity:.16}
      :root:not([data-theme="light"]) .ldg-icon-btn.danger .ldg-duotone-fill{fill:var(--wayon-skin-bad,#F87171);opacity:.22}
      :root:not([data-theme="light"]) .ldg-icon-btn.is-done .ldg-duotone-fill,:root:not([data-theme="light"]) .ldg-icon-btn.is-copied .ldg-duotone-fill{fill:var(--wayon-skin-ok,#4ADE80);opacity:.24}
    }
    @media(prefers-color-scheme:dark) and (hover:hover) and (pointer:fine){
      :root:not([data-theme="light"]) .ldg-btn:hover:not(:disabled):not(.primary):not(.danger):not(.gsheet),:root:not([data-theme="light"]) .ldg-icon-btn:hover:not(:disabled):not(.primary):not(.ink):not(.danger):not(.gsheet):not(.is-done):not(.is-copied){background:var(--wayon-skin-accent-soft,rgba(232,238,248,.12));border-color:var(--wayon-skin-accent-border,rgba(232,238,248,.24));color:var(--wayon-skin-ink,#F2F5F9)}
      :root:not([data-theme="light"]) .ldg-btn.primary:hover:not(:disabled),:root:not([data-theme="light"]) .ldg-icon-btn.primary:hover:not(:disabled),:root:not([data-theme="light"]) .ldg-icon-btn.ink:hover:not(:disabled){background:var(--wayon-skin-cta-hover,var(--ldg-accent-bg-hover));border-color:transparent;color:var(--wayon-skin-cta-fg,var(--ldg-accent-fg))}
      :root:not([data-theme="light"]) .ldg-icon-btn.danger:hover:not(:disabled),:root:not([data-theme="light"]) .ldg-icon-btn.ghost.danger:hover:not(:disabled){background:var(--wayon-skin-bad-soft,rgba(239,68,68,.14));border-color:var(--wayon-skin-bad-border,rgba(248,113,113,.28));color:var(--wayon-skin-bad-ink,#FCA5A5)}
      :root:not([data-theme="light"]) .ldg-icon-btn.is-done:hover:not(:disabled),:root:not([data-theme="light"]) .ldg-icon-btn.is-copied:hover:not(:disabled){background:var(--wayon-skin-ok-soft,rgba(34,197,94,.14));border-color:var(--wayon-skin-ok-border,rgba(74,222,128,.28));color:var(--wayon-skin-ok-ink,#86EFAC)}
      :root:not([data-theme="light"]) .ldg-icon-btn.gsheet:hover:not(:disabled){background:#137333;border-color:#137333;color:#FFFFFF}
    }
    :root[data-theme="dark"] #ledger-panel{background:transparent;color:var(--wayon-skin-ink,#F2F5F9)}
    :root[data-theme="dark"] .ldg-head.ldg-topbar,:root[data-theme="dark"] .ldg-billing-bar,:root[data-theme="dark"] .ldg-stats,:root[data-theme="dark"] .ldg-card,:root[data-theme="dark"] .ldg-lock,:root[data-theme="dark"] dialog.ldg-dialog{background:var(--wayon-skin-glass-bg,rgba(24,29,39,.76));border-color:var(--wayon-skin-border,rgba(255,255,255,.10));color:var(--wayon-skin-ink,#F2F5F9);box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.13)),var(--wayon-skin-shadow-panel,0 12px 36px -12px rgba(0,0,0,.48),0 2px 10px -2px rgba(0,0,0,.28))}
    :root[data-theme="dark"] dialog.ldg-dialog{background:var(--wayon-skin-glass-strong,rgba(31,38,50,.88))}
    :root[data-theme="dark"] dialog.ldg-dialog::backdrop{background:rgba(0,0,0,.56)}
    :root[data-theme="dark"] .ldg-stat+.ldg-stat,:root[data-theme="dark"] .ldg-head.ldg-topbar .ldg-head-actions,:root[data-theme="dark"] .ldg-billing-bar-right{border-inline-start-color:var(--wayon-skin-hairline,rgba(255,255,255,.085))}
    :root[data-theme="dark"] .ldg-stat-val,:root[data-theme="dark"] .ldg-stat-val.accent{color:var(--wayon-skin-ink,#F2F5F9)}
    :root[data-theme="dark"] .ldg-stat-val.ok{color:var(--wayon-skin-ok-ink,#86EFAC)}
    :root[data-theme="dark"] .ldg-stat-val.warn{color:var(--wayon-skin-warn-ink,#FCD34D)}
    :root[data-theme="dark"] .ldg-stat-label,:root[data-theme="dark"] .ldg-stat-sub{color:var(--wayon-skin-muted,#8E9AB0)}
    :root[data-theme="dark"] .ldg-head.ldg-topbar .ldg-tablist,:root[data-theme="dark"] .ldg-tablist,:root[data-theme="dark"] .ldg-seg-pills{background:var(--wayon-skin-accent-soft,rgba(232,238,248,.10));border-color:var(--wayon-skin-hairline,rgba(255,255,255,.085))}
    :root[data-theme="dark"] .ldg-head.ldg-topbar .ldg-tab,:root[data-theme="dark"] .ldg-tab,:root[data-theme="dark"] .ldg-seg-pills .ldg-pill{color:var(--wayon-skin-ink-2,#C8D1DF)}
    :root[data-theme="dark"] .ldg-tab:hover,:root[data-theme="dark"] .ldg-seg-pills .ldg-pill:hover{color:var(--wayon-skin-ink,#F2F5F9);background:rgba(255,255,255,.06)}
    :root[data-theme="dark"] .ldg-tab[aria-selected="true"],:root[data-theme="dark"] .ldg-seg-pills .ldg-pill.on{background:rgba(255,255,255,.15)!important;color:#FFFFFF!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 2px 8px -2px rgba(0,0,0,.38)!important}
    :root[data-theme="dark"] .ldg-space-chip{background:var(--wayon-skin-accent-soft,rgba(232,238,248,.10));border-color:var(--wayon-skin-hairline,rgba(255,255,255,.10));color:var(--wayon-skin-ink,#F2F5F9)}
    :root[data-theme="dark"] .ldg-pill,:root[data-theme="dark"] .ldg-btn,:root[data-theme="dark"] .ldg-icon-btn,:root[data-theme="dark"] .ldg-billing-bar .ldg-month-select,:root[data-theme="dark"] .ldg-month-select,:root[data-theme="dark"] .ldg-search{background:var(--wayon-skin-glass-strong,rgba(31,38,50,.88));border-color:var(--wayon-skin-hairline-strong,rgba(255,255,255,.16));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.13));color:var(--wayon-skin-ink,#F2F5F9)}
    :root[data-theme="dark"] .ldg-icon-btn.ghost{background:transparent;border-color:transparent;box-shadow:none;color:var(--wayon-skin-muted,#8E9AB0)}
    :root[data-theme="dark"] .ldg-btn.primary,:root[data-theme="dark"] .ldg-icon-btn.primary,:root[data-theme="dark"] .ldg-icon-btn.ink,:root[data-theme="dark"] .ldg-pill.on,:root[data-theme="dark"] .ldg-pill.forecast.on{background:var(--wayon-skin-cta-bg,var(--ldg-accent-bg));border-color:transparent;color:var(--wayon-skin-cta-fg,var(--ldg-accent-fg));box-shadow:var(--wayon-skin-cta-shadow,0 6px 18px -6px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.65))}
    :root[data-theme="dark"] .ldg-bar-item.ldg-teacher-card,:root[data-theme="dark"] .ldg-copied-rail,:root[data-theme="dark"] .ldg-bar-item.ldg-copied-item,:root[data-theme="dark"] .ldg-card-img,:root[data-theme="dark"] .ldg-lt-num,:root[data-theme="dark"] .ldg-empty{background:var(--wayon-skin-glass-subtle,rgba(24,29,39,.56));border-color:var(--wayon-skin-border,rgba(255,255,255,.10));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.09))}
    :root[data-theme="dark"] .ldg-lt-card{background:var(--wayon-skin-glass-strong,rgba(31,38,50,.86));border-color:var(--wayon-skin-border,rgba(255,255,255,.10));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.13)),var(--wayon-skin-shadow-panel,0 12px 36px -12px rgba(0,0,0,.48))}
    :root[data-theme="dark"] .ldg-table-wrap,:root[data-theme="dark"] .ldg-sheet-wrap{background:var(--wayon-skin-glass-strong,rgba(31,38,50,.82));border-color:var(--wayon-skin-hairline,rgba(255,255,255,.10));box-shadow:none}
    :root[data-theme="dark"] .ldg-table thead,:root[data-theme="dark"] .ldg-table thead th:first-child,:root[data-theme="dark"] .ldg-sheet thead th,:root[data-theme="dark"] .ldg-sheet tfoot td,:root[data-theme="dark"] .ldg-sheet tbody th.ldg-rownum,:root[data-theme="dark"] .ldg-fx-bar{background:rgba(20,25,34,.92);color:var(--wayon-skin-ink-2,#C8D1DF);border-color:var(--wayon-skin-hairline,rgba(255,255,255,.10))}
    :root[data-theme="dark"] .ldg-table tbody tr,:root[data-theme="dark"] .ldg-table tbody th{background:transparent;color:var(--wayon-skin-ink,#F2F5F9)}
    :root[data-theme="dark"] .ldg-table tbody tr:nth-child(even),:root[data-theme="dark"] .ldg-table tbody tr:nth-child(even) th{background:rgba(255,255,255,.03)}
    :root[data-theme="dark"] .ldg-table tbody tr:hover,:root[data-theme="dark"] .ldg-table tbody tr:hover th,:root[data-theme="dark"] .ldg-table tbody tr:hover td{background:var(--wayon-skin-accent-soft,rgba(232,238,248,.10))}
    :root[data-theme="dark"] .ldg-table th,:root[data-theme="dark"] .ldg-table td{border-bottom-color:var(--wayon-skin-hairline,rgba(255,255,255,.085))}
    :root[data-theme="dark"] .ldg-sheet tbody td.ldg-cell,:root[data-theme="dark"] .ldg-sheet tbody td.ldg-row-ops{background:rgba(24,29,39,.72);color:var(--wayon-skin-ink,#F2F5F9);border-color:var(--wayon-skin-hairline,rgba(255,255,255,.085))}
    :root[data-theme="dark"] .ldg-sheet tbody tr:nth-child(even) td.ldg-cell,:root[data-theme="dark"] .ldg-sheet tbody tr:nth-child(even) td.ldg-row-ops{background:rgba(255,255,255,.03)}
    :root[data-theme="dark"] .ldg-sheet tbody tr:hover td.ldg-cell{background:var(--wayon-skin-accent-soft,rgba(232,238,248,.10))}
    :root[data-theme="dark"] .ldg-field input,:root[data-theme="dark"] .ldg-field select,:root[data-theme="dark"] .ldg-field textarea,:root[data-theme="dark"] .ldg-ce-row input{background:var(--wayon-skin-glass-subtle,rgba(24,29,39,.56));border-color:var(--wayon-skin-hairline-strong,rgba(255,255,255,.16));color:var(--wayon-skin-ink,#F2F5F9)}
    :root[data-theme="dark"] .ldg-audit-banner{background:color-mix(in srgb,var(--wayon-skin-bad-soft,rgba(239,68,68,.14)) 70%,var(--wayon-skin-glass-strong,rgba(31,38,50,.88)));border-color:var(--wayon-skin-bad-border,rgba(248,113,113,.28));color:var(--wayon-skin-ink,#F2F5F9)}
    :root[data-theme="dark"] .ldg-audit-title{color:var(--wayon-skin-bad-ink,#FCA5A5)}
    :root[data-theme="dark"] .ldg-audit-tag{background:rgba(255,255,255,.08);border-color:var(--wayon-skin-bad-border,rgba(248,113,113,.28));color:var(--wayon-skin-bad-ink,#FCA5A5)}
    :root[data-theme="dark"] .ldg-icon-btn .ldg-duotone-fill{fill:currentColor;opacity:.16}
    :root[data-theme="dark"] .ldg-icon-btn.danger .ldg-duotone-fill{fill:var(--wayon-skin-bad,#F87171);opacity:.22}
    :root[data-theme="dark"] .ldg-icon-btn.is-done .ldg-duotone-fill,:root[data-theme="dark"] .ldg-icon-btn.is-copied .ldg-duotone-fill{fill:var(--wayon-skin-ok,#4ADE80);opacity:.24}
    @media(hover:hover) and (pointer:fine){
      :root[data-theme="dark"] .ldg-btn:hover:not(:disabled):not(.primary):not(.danger):not(.gsheet),:root[data-theme="dark"] .ldg-icon-btn:hover:not(:disabled):not(.primary):not(.ink):not(.danger):not(.gsheet):not(.is-done):not(.is-copied){background:var(--wayon-skin-accent-soft,rgba(232,238,248,.12));border-color:var(--wayon-skin-accent-border,rgba(232,238,248,.24));color:var(--wayon-skin-ink,#F2F5F9)}
      :root[data-theme="dark"] .ldg-btn.primary:hover:not(:disabled),:root[data-theme="dark"] .ldg-icon-btn.primary:hover:not(:disabled),:root[data-theme="dark"] .ldg-icon-btn.ink:hover:not(:disabled){background:var(--wayon-skin-cta-hover,var(--ldg-accent-bg-hover));border-color:transparent;color:var(--wayon-skin-cta-fg,var(--ldg-accent-fg))}
      :root[data-theme="dark"] .ldg-icon-btn.danger:hover:not(:disabled),:root[data-theme="dark"] .ldg-icon-btn.ghost.danger:hover:not(:disabled){background:var(--wayon-skin-bad-soft,rgba(239,68,68,.14));border-color:var(--wayon-skin-bad-border,rgba(248,113,113,.28));color:var(--wayon-skin-bad-ink,#FCA5A5)}
      :root[data-theme="dark"] .ldg-icon-btn.is-done:hover:not(:disabled),:root[data-theme="dark"] .ldg-icon-btn.is-copied:hover:not(:disabled){background:var(--wayon-skin-ok-soft,rgba(34,197,94,.14));border-color:var(--wayon-skin-ok-border,rgba(74,222,128,.28));color:var(--wayon-skin-ok-ink,#86EFAC)}
      :root[data-theme="dark"] .ldg-icon-btn.gsheet:hover:not(:disabled){background:#137333;border-color:#137333;color:#FFFFFF}
    }
    @media print{#ledger-panel,.ldg-head.ldg-topbar,.ldg-billing-bar,.ldg-stats,.ldg-card,.ldg-lock,.ldg-table-wrap,.ldg-sheet-wrap,.ldg-lt-card,dialog.ldg-dialog{background:#FFFFFF!important;color:#000000!important;border-color:#CBD5E1!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}}
  `;
  document.head.append(style);

  const client = () => globalThis.wayonSupabaseClient?.client || null;

  function clearPrivateSensitiveStore() {
    store.salary = [];
    store.leave = [];
    salaryMasked = true;
    privateLoadState = 'idle';
    privateLoadError = '';
    commissionMonth = '';
  }

  function clearAllStore() {
    store.billing = [];
    store.profiles = [];
    store.docs = [];
    clearPrivateSensitiveStore();
    selectedMonth = '';
    billingView = 'monthly';
    billingTeacherFilter = '';
    billingSearchQuery = '';
    sheetDraft = null;
    ltDraft = null;
    inlineEditing = false;
    signedUrls.clear();
    actionError = '';
    actionInfo = '';
  }

  function bytesToB64(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function b64ToBytes(b64) {
    const bin = atob(String(b64 || ''));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function timingSafeEqualB64(a, b) {
    try {
      const ba = b64ToBytes(a), bb = b64ToBytes(b);
      if (ba.length !== bb.length || ba.length === 0) return false;
      let diff = 0;
      for (let i = 0; i < ba.length; i++) diff |= (ba[i] ^ bb[i]);
      return diff === 0;
    } catch {
      return false;
    }
  }

  const getWebCrypto = () => globalThis.crypto || (typeof window !== 'undefined' ? window.crypto : undefined);
  function randomSaltB64() {
    const cryptoObj = getWebCrypto();
    if (!cryptoObj?.getRandomValues) throw new Error('当前环境不支持安全随机数生成，请使用 HTTPS 访问');
    const bytes = new Uint8Array(16);
    cryptoObj.getRandomValues(bytes);
    return bytesToB64(bytes);
  }

  async function derivePinHash(pin, saltB64, iterations = PBKDF2_ITERATIONS) {
    const subtle = getWebCrypto()?.subtle;
    if (!subtle) throw new Error('当前环境不支持 WebCrypto 加密，请使用 HTTPS 访问');
    const enc = new TextEncoder();
    const key = await subtle.importKey('raw', enc.encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
    const bits = await subtle.deriveBits(
      {name: 'PBKDF2', hash: 'SHA-256', salt: b64ToBytes(saltB64), iterations},
      key,
      256
    );
    return bytesToB64(new Uint8Array(bits));
  }

  function cooldownSeconds(attempts) {
    if (attempts >= 10) return 900;
    if (attempts >= 8) return 300;
    if (attempts >= 5) return 60;
    return 0;
  }

  function remainingLockSeconds(rec) {
    if (!rec?.locked_until) return 0;
    const ms = Date.parse(rec.locked_until) - Date.now();
    return ms > 0 ? Math.ceil(ms / 1000) : 0;
  }

  function validatePinFormat(pin, label = '二级密码') {
    const raw = String(pin ?? '');
    if (!raw.trim()) return `请填写${label}`;
    if (raw.length < MIN_PIN_LEN) return `${label}至少需要 ${MIN_PIN_LEN} 位字符`;
    if (raw.length > MAX_PIN_LEN) return `${label}不能超过 ${MAX_PIN_LEN} 位字符`;
    return '';
  }

  function ensureAnnouncer() {
    if (liveAnnouncer && liveAnnouncer.parentNode) return liveAnnouncer;
    if (!liveAnnouncer) {
      liveAnnouncer = make('div', 'ldg-visually-hidden');
      liveAnnouncer.setAttribute('aria-live', 'polite');
      liveAnnouncer.setAttribute('aria-atomic', 'true');
    }
    document.body.append(liveAnnouncer);
    return liveAnnouncer;
  }

  let lastAnnouncedMessage = '';

  function announcePolite(msg) {
    const box = ensureAnnouncer();
    clearTimeout(announceTimer);
    box.textContent = '';
    if (!msg) return;
    let next = String(msg);
    if (next === lastAnnouncedMessage) next += '\u00A0';
    lastAnnouncedMessage = next;
    announceTimer = setTimeout(() => { box.textContent = next; }, 150);
  }

  function linkFieldError(input, errorId, shown) {
    if (!input || !errorId) return;
    const ids = String(input.getAttribute('aria-describedby') || '').split(/\s+/).filter(id => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) input.setAttribute('aria-describedby', ids.join(' '));
    else input.removeAttribute('aria-describedby');
  }

  function setFieldError(input, errEl, msg, {announce = false} = {}) {
    const hasErr = Boolean(msg);
    if (errEl) {
      errEl.textContent = hasErr ? `❌ ${msg}` : '';
      errEl.hidden = !hasErr;
    }
    if (input) {
      input.setAttribute('aria-invalid', hasErr ? 'true' : 'false');
      input.classList.toggle('ldg-user-invalid', hasErr);
      if (errEl?.id) linkFieldError(input, errEl.id, hasErr);
    }
    if (hasErr && announce) announcePolite(msg);
  }

  function createPasswordField({id, name, label, hint, autocomplete, placeholder, enterkeyhint = 'done', required = true, minLength = MIN_PIN_LEN, maxLength = MAX_PIN_LEN, validator}) {
    const field = make('div', 'ldg-field');
    const lbl = make('label', '', label);
    lbl.setAttribute('for', id);
    field.append(lbl);
    let hintId = '';
    if (hint) {
      hintId = id + '-hint';
      const h = make('span', 'ldg-hint', hint);
      h.id = hintId;
      field.append(h);
    }
    const wrap = make('div', 'ldg-pw-wrap');
    const input = make('input');
    input.id = id;
    input.name = name || id;
    input.type = 'password';
    input.required = required;
    if (minLength) input.minLength = minLength;
    if (maxLength) input.maxLength = maxLength;
    if (autocomplete) input.setAttribute('autocomplete', autocomplete);
    if (placeholder) input.placeholder = placeholder;
    input.setAttribute('autocorrect', 'off');
    input.setAttribute('autocapitalize', 'none');
    input.setAttribute('spellcheck', 'false');
    input.setAttribute('enterkeyhint', enterkeyhint);
    input.setAttribute('aria-invalid', 'false');
    if (hintId) input.setAttribute('aria-describedby', hintId);

    const toggle = make('button', 'ldg-pw-toggle', '显示');
    toggle.type = 'button';
    toggle.setAttribute('aria-pressed', 'false');
    toggle.setAttribute('aria-label', `显示${label}`);
    toggle.onclick = () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      toggle.textContent = show ? '隐藏' : '显示';
      toggle.setAttribute('aria-pressed', String(show));
      toggle.setAttribute('aria-label', `${show ? '隐藏' : '显示'}${label}`);
    };
    wrap.append(input, toggle);

    const errEl = make('div', 'ldg-field-err', '');
    errEl.id = id + '-err';
    errEl.hidden = true;
    input.dataset.error = errEl.id;
    field.append(wrap, errEl);

    let touched = false;
    input.addEventListener('input', () => {
      touched = true;
      if (input.getAttribute('aria-invalid') === 'true') {
        const nextErr = validator ? validator(input.value) : '';
        if (!nextErr) setFieldError(input, errEl, '');
      }
    });
    input.addEventListener('blur', () => {
      if (!touched || !validator) return;
      const err = validator(input.value);
      setFieldError(input, errEl, err, {announce: Boolean(err)});
    });

    return {
      field,
      input,
      toggle,
      errEl,
      setError: (msg, opts) => setFieldError(input, errEl, msg, opts),
      clearError: () => setFieldError(input, errEl, ''),
      resetMask: () => {
        input.type = 'password';
        toggle.textContent = '显示';
        toggle.setAttribute('aria-pressed', 'false');
        toggle.setAttribute('aria-label', `显示${label}`);
      },
    };
  }

  function touchActivity() {
    if (open && activeSpace === 'private' && privateUnlocked) lastActiveAt = Date.now();
  }

  function stopIdleWatcher() {
    if (idleTimer !== null) {
      clearInterval(idleTimer);
      idleTimer = null;
    }
  }

  function checkIdleTimeout() {
    if (!open || activeSpace !== 'private' || !privateUnlocked || !lastActiveAt) return;
    if (Date.now() - lastActiveAt >= IDLE_LOCK_MS) {
      lockPrivate({reason: '已闲置超过 10 分钟，个人私密空间已自动锁定并清空内存数据', rerender: true});
    }
  }

  function startIdleWatcher() {
    stopIdleWatcher();
    lastActiveAt = Date.now();
    idleTimer = setInterval(checkIdleTimeout, 15000);
  }

  function lockPrivate({reason = '', rerender = false, resetRecord = false} = {}) {
    privateUnlocked = false;
    lastActiveAt = 0;
    stopIdleWatcher();
    clearPrivateSensitiveStore();
    lockError = '';
    lockNotice = reason;
    if (resetRecord) {
      lockRecord = null;
      ownerCheckState = 'idle';
      ownerCheckError = '';
    }
    privateLockState = lockRecord ? 'locked' : 'idle';
    if (activeSpace === 'private' && modal?.open) {
      modal.onclose = null;
      modal.close();
    }
    if (rerender && open && activeSpace === 'private') render();
  }

  function clearAllAndSignOut() {
    lockPrivate({reason: '', rerender: false, resetRecord: true});
    deferredRender = false;
    reloadQueued = false;
    reloadForce = false;
    clearAllStore();
    loadState = 'signedout';
    loadError = '';
    if (modal?.open) {
      modal.onclose = null;
      modal.close();
    }
  }

  async function saveLockRow(pin) {
    const c = client();
    if (!c) throw new Error('云端客户端未就绪');
    const {data: sess, error: sessErr} = await c.auth.getSession();
    if (sessErr) throw sessErr;
    if (!sess?.session?.user?.id) throw new Error('请先登录云端账号');
    const salt_b64 = randomSaltB64();
    const hash_b64 = await derivePinHash(pin, salt_b64, PBKDF2_ITERATIONS);
    const payload = {
      owner_id: sess.session.user.id,
      algo: 'pbkdf2-sha256',
      iterations: PBKDF2_ITERATIONS,
      salt_b64,
      hash_b64,
      failed_attempts: 0,
      locked_until: null,
    };
    let res;
    if (lockRecord) {
      res = await c.from('wayon_ledger_lock').update({
        algo: payload.algo,
        iterations: payload.iterations,
        salt_b64: payload.salt_b64,
        hash_b64: payload.hash_b64,
        failed_attempts: 0,
        locked_until: null,
      }).eq('owner_id', payload.owner_id);
    } else {
      res = await c.from('wayon_ledger_lock').insert(payload);
    }
    if (res.error) throw res.error;
    lockRecord = {
      algo: payload.algo,
      iterations: payload.iterations,
      salt_b64: payload.salt_b64,
      hash_b64: payload.hash_b64,
      failed_attempts: 0,
      locked_until: null,
    };
    return lockRecord;
  }

  function checkOwnerAndPrivateLock() {
    if (checkLockPromise) return checkLockPromise;
    checkLockPromise = (async () => {
      const c = client();
      if (!c) {
        clearAllAndSignOut();
        if (open) render();
        return;
      }
      if (loadState === 'signedout') loadState = 'idle';
      if (!privateUnlocked) {
        ownerCheckState = 'checking';
        ownerCheckError = '';
        privateLockState = 'checking';
        privateLoadError = '';
        if (open && activeSpace === 'private') render();
      }
      try {
        const {data: sess, error: sessErr} = await c.auth.getSession();
        if (sessErr) throw sessErr;
        const uid = sess?.session?.user?.id;
        if (!uid) {
          clearAllAndSignOut();
          if (open) render();
          return;
        }
        if (loadState === 'signedout') loadState = 'idle';
        // Step 1: Verify owner role against public.wayon_owner (never hardcode UUID; non-owners never touch lock/salary/leave).
        const ownerRes = await c.from('wayon_owner').select('user_id').limit(1);
        if (ownerRes?.error) {
          ownerCheckState = 'error';
          ownerCheckError = String(ownerRes.error.message || ownerRes.error || '无法核验管理员权限');
          privateLockState = 'idle';
          if (open && activeSpace === 'private') render();
          return;
        }
        const ownerRow = Array.isArray(ownerRes?.data) ? (ownerRes.data[0] || null) : (ownerRes?.data || null);
        if (!ownerRow || ownerRow.user_id !== uid) {
          ownerCheckState = 'denied';
          ownerCheckError = '';
          privateLockState = 'idle';
          lockRecord = null;
          clearPrivateSensitiveStore();
          if (open && activeSpace === 'private') render();
          return;
        }
        ownerCheckState = 'owner';

        // Step 2: Owner confirmed -> inspect secondary PBKDF2-SHA256 lock row.
        const res = await c.from('wayon_ledger_lock')
          .select('algo,iterations,salt_b64,hash_b64,failed_attempts,locked_until')
          .limit(1);
        if (res.error) throw res.error;
        const row = Array.isArray(res.data) ? (res.data[0] || null) : (res.data || null);
        lockRecord = row;
        if (!privateUnlocked) {
          privateLockState = row ? 'locked' : 'setup';
          if (open && activeSpace === 'private') render();
        }
      } catch (e) {
        if (!privateUnlocked) {
          if (ownerCheckState === 'checking') {
            ownerCheckState = 'error';
            ownerCheckError = String(e?.message || e || '无法核验管理员权限');
          } else {
            privateLockState = 'error';
            privateLoadError = String(e?.message || e || '无法读取个人私密二级密码状态');
          }
          if (open && activeSpace === 'private') render();
        }
      } finally {
        checkLockPromise = null;
      }
    })();
    return checkLockPromise;
  }

  function isInteractionBusy() {
    if (modal?.open) return true;
    if (sheetDraft?.editing || inlineEditing) return true;
    const active = document.activeElement;
    if (!active || !root) return false;
    const insidePanel = typeof root.contains === 'function'
      ? root.contains(active)
      : Boolean(active.closest?.('#ledger-panel'));
    if (!insidePanel) return false;
    if (active.id === 'ldg-sheet-fx-input' || active.classList?.contains('ldg-cell-input') || active.classList?.contains('ldg-inline-input')) return true;
    const tag = String(active.tagName || '').toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  }

  function makeInfoTip(text, opts = {}) {
    const cfg = typeof opts === 'string' ? {ariaLabel: opts} : (opts || {});
    const cls = ['ldg-tip-wrap', cfg.align === 'right' ? 'right' : '', cfg.placement === 'bottom' ? 'below' : ''].filter(Boolean).join(' ');
    const wrap = make('span', cls);
    const btn = make('button', 'ldg-info-tip', 'ⓘ');
    btn.type = 'button';
    btn.setAttribute('aria-label', cfg.ariaLabel || '说明');
    btn.title = String(text || '');
    const pop = make('span', 'ldg-tip-pop', String(text || ''));
    pop.setAttribute('role', 'tooltip');
    wrap.append(btn, pop);
    return wrap;
  }

  const SECTION_STATE_KEY = 'wayon_ledger_sections_v1';
  const sectionOpenState = new Map();
  try {
    const rawSec = globalThis.localStorage?.getItem(SECTION_STATE_KEY);
    if (rawSec) {
      const parsed = JSON.parse(rawSec);
      if (parsed && typeof parsed === 'object') {
        Object.entries(parsed).forEach(([k, v]) => sectionOpenState.set(k, Boolean(v)));
      }
    }
  } catch {}

  function isSectionOpen(key, defaultOpen = true) {
    return sectionOpenState.has(key) ? Boolean(sectionOpenState.get(key)) : defaultOpen;
  }

  function setSectionOpen(key, nextOpen) {
    sectionOpenState.set(key, Boolean(nextOpen));
    try {
      const obj = {};
      for (const [k, v] of sectionOpenState) obj[k] = v;
      globalThis.localStorage?.setItem(SECTION_STATE_KEY, JSON.stringify(obj));
    } catch {}
  }

  function makeCollapsibleCard({key, title, titleEl, tipText, tipOpts, rightEl, defaultOpen = true}) {
    const initiallyOpen = isSectionOpen(key, defaultOpen);
    const card = make('div', 'ldg-card' + (initiallyOpen ? '' : ' collapsed'));
    card.dataset.section = key;
    const head = make('div', 'ldg-head');
    const titleRow = make('div', 'ldg-title-row');
    const bodyId = 'ldg-sec-body-' + String(key).replace(/[^a-zA-Z0-9_-]/g, '-');
    const toggleBtn = make('button', 'ldg-sec-toggle');
    toggleBtn.type = 'button';
    toggleBtn.dataset.sectionToggle = key;
    toggleBtn.setAttribute('aria-expanded', String(initiallyOpen));
    toggleBtn.setAttribute('aria-controls', bodyId);
    const chev = make('span', 'ldg-sec-chev');
    chev.append(makeUiIcon('chevronDown'));
    chev.setAttribute('aria-hidden', 'true');
    const heading = titleEl || make('h3', '', title || '');
    toggleBtn.append(chev, heading);
    titleRow.append(toggleBtn);
    if (tipText) titleRow.append(makeInfoTip(tipText, tipOpts));
    head.append(titleRow);
    if (rightEl) head.append(rightEl);

    const body = make('div', 'ldg-sec-body');
    body.id = bodyId;
    body.hidden = !initiallyOpen;

    const setOpen = next => {
      const val = Boolean(next);
      setSectionOpen(key, val);
      toggleBtn.setAttribute('aria-expanded', String(val));
      body.hidden = !val;
      card.classList.toggle('collapsed', !val);
    };
    toggleBtn.onclick = () => setOpen(body.hidden);

    card.append(head, body);
    return {card, head, body, toggleBtn, heading, setOpen};
  }

  function makeInlineEditableCell({
    tag = 'td',
    cls = '',
    label = '',
    displayText = '',
    editValue = '',
    type = 'text',
    options = null,
    canEdit = () => true,
    onCommit,
    renderDisplay,
  }) {
    const editableNow = Boolean(canEdit());
    const cell = make(tag, cls + ' ldg-ed-cell' + (editableNow ? '' : ' readonly'));
    if (tag === 'td' && label) cell.dataset.label = label;
    if (tag === 'th') cell.scope = 'row';
    cell.tabIndex = editableNow ? 0 : -1;
    const paint = val => {
      cell.classList.remove('editing', 'saving');
      cell.textContent = '';
      if (typeof renderDisplay === 'function') {
        renderDisplay(cell, val);
      } else {
        cell.textContent = String(val ?? '');
      }
    };
    paint(displayText);
    let currentEditVal = editValue;
    let currentDisplayVal = displayText;
    let active = false;

    const begin = () => {
      if (active || !canEdit()) return;
      active = true;
      inlineEditing = true;
      cell.classList.add('editing');
      cell.textContent = '';
      let ctrl;
      if (type === 'select' && Array.isArray(options)) {
        ctrl = make('select', 'ldg-inline-input');
        options.forEach(optVal => {
          const o = make('option', '', String(optVal));
          o.value = String(optVal);
          if (String(optVal) === String(currentEditVal)) o.selected = true;
          ctrl.append(o);
        });
      } else {
        ctrl = make('input', 'ldg-inline-input');
        ctrl.type = type === 'number' ? 'text' : type;
        ctrl.value = String(currentEditVal ?? '');
      }
      ctrl.setAttribute('aria-label', label ? `编辑${label}` : '编辑单元格');
      cell.append(ctrl);
      ctrl.focus?.();
      if (ctrl.tagName === 'INPUT' && typeof ctrl.select === 'function') ctrl.select();

      let finished = false;
      const finish = async commit => {
        if (finished) return;
        finished = true;
        try {
          if (!commit) {
            paint(currentDisplayVal);
            return;
          }
          const nextRaw = String(ctrl.value ?? '').trim();
          if (nextRaw === String(currentEditVal ?? '').trim()) {
            paint(currentDisplayVal);
            return;
          }
          cell.classList.remove('editing');
          cell.classList.add('saving');
          cell.textContent = '保存中…';
          try {
            const res = await onCommit(nextRaw);
            if (res && res.error) {
              showActionError(res.error);
              paint(currentDisplayVal);
            } else {
              clearActionError();
              currentEditVal = res && 'editValue' in res ? res.editValue : nextRaw;
              currentDisplayVal = res && 'displayText' in res ? res.displayText : (nextRaw || '-');
              paint(currentDisplayVal);
            }
          } catch (err) {
            showActionError('保存失败：' + String(err?.message || err || '请稍后重试'));
            paint(currentDisplayVal);
          }
        } finally {
          active = false;
          inlineEditing = false;
          setTimeout(flushDeferredRender, 0);
        }
      };

      ctrl.addEventListener('keydown', e => {
        if (e.isComposing) return;
        if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); void finish(true); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); void finish(false); }
      });
      if (type === 'select') {
        ctrl.addEventListener('change', () => void finish(true));
      }
      ctrl.addEventListener('blur', () => void finish(true));
    };

    cell.onclick = e => {
      if (e.target && e.target.classList?.contains('ldg-inline-input')) return;
      begin();
    };
    cell.addEventListener('keydown', e => {
      if (active) return;
      if (e.key === 'Enter' || e.key === 'F2') {
        e.preventDefault();
        begin();
      }
    });
    return cell;
  }

  function flushDeferredRender() {
    if (!deferredRender || !open || isInteractionBusy()) return;
    deferredRender = false;
    render();
  }

  function renderOrDefer(force = false) {
    if (!open) return;
    if (!force && loadState !== 'signedout' && isInteractionBusy()) {
      deferredRender = true;
      return;
    }
    deferredRender = false;
    render();
  }

  function showActionError(msg) {
    actionError = String(msg || '操作失败，请稍后重试');
    const banner = root?.querySelector?.('.ldg-banner-err');
    if (banner) {
      const text = banner.querySelector?.('.ldg-banner-err-text');
      if (text) text.textContent = actionError;
      banner.hidden = false;
    } else if (open) {
      render();
    }
  }

  function clearActionError() {
    actionError = '';
    const banner = root?.querySelector?.('.ldg-banner-err');
    if (banner) banner.hidden = true;
  }

  function showActionInfo(msg) {
    actionInfo = String(msg || '');
    const banner = root?.querySelector?.('.ldg-banner-ok');
    if (banner) {
      const text = banner.querySelector?.('.ldg-banner-ok-text');
      if (text) text.textContent = actionInfo;
      banner.hidden = !actionInfo;
    } else if (open) {
      render();
    }
  }

  function clearActionInfo() {
    actionInfo = '';
    const banner = root?.querySelector?.('.ldg-banner-ok');
    if (banner) banner.hidden = true;
  }

  function isValidDateStr(str, allowSlash = false) {
    const s = String(str || '').trim();
    if (!s) return true;
    const re = allowSlash ? /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/ : /^(\d{4})-(\d{2})-(\d{2})$/;
    const m = s.match(re);
    if (!m) return false;
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
    const dt = new Date(Date.UTC(y, mo - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
  }

  function parseRequiredNonNeg(raw, label, max = 99999999.99) {
    const text = String(raw ?? '').trim();
    if (!text) return {ok: false, error: `${label}不能为空`};
    const val = Number(text);
    if (!Number.isFinite(val)) return {ok: false, error: `${label}必须是有效数字`};
    if (val < 0) return {ok: false, error: `${label}不能为负数`};
    if (val > max) return {ok: false, error: `${label}超出允许上限（${max}）`};
    return {ok: true, value: val};
  }

  function parseOptionalPosInt(raw, label) {
    const text = String(raw ?? '').trim();
    if (!text) return {ok: true, value: null};
    if (!/^\d+$/.test(text)) return {ok: false, error: `${label}必须是正整数`};
    const val = Number(text);
    if (!Number.isInteger(val) || val < 1 || val > 2147483647) return {ok: false, error: `${label}必须是正整数`};
    return {ok: true, value: val};
  }

  function setupLightDismissFallback(dialog) {
    if ('closedBy' in (globalThis.HTMLDialogElement?.prototype || {})) return;
    const outside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', e => {
      pressedOutside = dialog.getAttribute('closedby') === 'any' && outside(e);
    });
    dialog.addEventListener('pointerup', e => {
      const hit = pressedOutside && dialog.getAttribute('closedby') === 'any' && outside(e);
      pressedOutside = false;
      if (hit && dialog.open) dialog.close();
    });
    dialog.addEventListener('pointercancel', () => { pressedOutside = false; });
    dialog.addEventListener('close', () => { pressedOutside = false; });
  }

  function ensureModal() {
    if (modal && modal.parentNode) return modal;
    if (!modal) {
      modal = make('dialog', 'ldg-dialog');
      modal.setAttribute('closedby', 'closerequest');
      modal.setAttribute('aria-labelledby', 'ldg-dialog-title');
      setupLightDismissFallback(modal);
      modal.addEventListener('close', () => {
        setTimeout(flushDeferredRender, 0);
      });
      for (const ev of ['pointerdown', 'keydown', 'input']) {
        modal.addEventListener(ev, touchActivity, {passive: true});
      }
    }
    document.body.append(modal);
    return modal;
  }

  function prepareModal(closedBy = 'closerequest') {
    const dlg = ensureModal();
    dlg.onclose = null;
    if (dlg.open) dlg.close();
    dlg.returnValue = '';
    dlg.classList.remove('ldg-lightbox');
    dlg.classList.remove('ldg-card-editor');
    dlg.setAttribute('closedby', closedBy);
    dlg.textContent = '';
    return dlg;
  }

  function openConfirmDialog(title, message, onConfirm) {
    const dlg = prepareModal('any');
    const box = make('form', 'ldg-dialog-body');
    let busy = false;
    const {head} = makeDialogHeader(title, () => { if (!busy) dlg.close(); });
    const p = make('p', '', message); p.style.margin = '0'; p.style.color = 'var(--fg-secondary)';
    const errEl = make('p', 'ldg-form-err', ''); errEl.setAttribute('role', 'alert');
    const foot = make('div', 'ldg-dialog-foot');
    const cancel = makeDialogBtn('', '取消'); cancel.setAttribute('autofocus', '');
    cancel.onclick = () => { if (!busy) dlg.close(); };
    const ok = makeDialogBtn('danger', '删除', 'submit');
    foot.append(cancel, ok);
    box.append(head, p, errEl, foot);
    box.onsubmit = async e => {
      e.preventDefault();
      if (busy) return;
      busy = true;
      ok.disabled = true;
      cancel.disabled = true;
      setDialogBtnLabel(ok, '删除中…');
      errEl.textContent = '';
      try {
        await onConfirm();
        dlg.close();
      } catch (err) {
        errEl.textContent = '删除失败：' + String(err?.message || err || '请稍后重试');
      } finally {
        busy = false;
        ok.disabled = false;
        cancel.disabled = false;
        setDialogBtnLabel(ok, '删除');
      }
    };
    dlg.append(box);
    dlg.showModal();
  }

  // Safe DOM-only Markdown + GFM/HTML table renderer (zero innerHTML).
  const SAFE_URL_RE = /^(?:https?:\/\/|mailto:|#|\.?\/)/i;
  const INLINE_TOKEN_RE = /<br\s*\/?>|\\([\\`*_{}\[\]()#+\-.!|>~])|`([^`\n]+)`|\*\*([^*\n]+)\*\*|__([^_\n]+)__|\[([^\]]+)\]\(([^)\s]+)\)/gi;

  function unescapeMarkdown(text) {
    return String(text || '').replace(/\\([\\`*_{}\[\]()#+\-.!|>~])/g, '$1');
  }

  function stripNonBrHtml(text) {
    return String(text || '').replace(/<(?!\/?br\s*\/?>)[^>]+>/gi, '');
  }

  function appendInlineMarkdown(parent, rawText) {
    const src = stripNonBrHtml(rawText);
    const re = new RegExp(INLINE_TOKEN_RE.source, INLINE_TOKEN_RE.flags);
    let last = 0;
    let m;
    while ((m = re.exec(src)) !== null) {
      if (m.index > last) {
        parent.append(document.createTextNode(src.slice(last, m.index)));
      }
      if (/^<br\s*\/?>$/i.test(m[0])) {
        parent.append(make('br'));
      } else if (m[1] !== undefined) {
        parent.append(document.createTextNode(m[1]));
      } else if (m[2] !== undefined) {
        parent.append(make('code', '', m[2]));
      } else if (m[3] !== undefined || m[4] !== undefined) {
        const strong = make('strong');
        appendInlineMarkdown(strong, m[3] !== undefined ? m[3] : m[4]);
        parent.append(strong);
      } else if (m[5] !== undefined && m[6] !== undefined) {
        const label = m[5];
        const href = m[6].trim();
        if (SAFE_URL_RE.test(href)) {
          const a = make('a');
          a.href = href;
          if (/^https?:\/\//i.test(href)) {
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
          }
          appendInlineMarkdown(a, label);
          parent.append(a);
        } else {
          appendInlineMarkdown(parent, label);
        }
      }
      last = re.lastIndex;
    }
    if (last < src.length) {
      parent.append(document.createTextNode(src.slice(last)));
    }
  }

  function parseMarkdownBlocks(md) {
    const lines = String(md || '').replace(/\r\n?/g, '\n').split('\n');
    const blocks = [];
    const LIST_LINE_RE = /^(\s*)([-*+]|\d+\.)\s+(.*)$/;
    const HR_RE = /^\s*(?:---+|\*\*\*+|___+)\s*$/;
    const BLOCK_START_RE = /^(?:#{1,6}\s+|>|\||<table\b|\s*(?:---+|\*\*\*+|___+)\s*$|\s*(?:[-*+]|\d+\.)\s+)/i;

    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }
      const hMatch = line.match(/^(#{1,6})\s+(.*)$/);
      if (hMatch) {
        blocks.push({type: 'heading', level: hMatch[1].length, text: hMatch[2].trim()});
        i++; continue;
      }
      if (HR_RE.test(line)) {
        blocks.push({type: 'hr'});
        i++; continue;
      }
      if (line.trimStart().startsWith('>')) {
        const q = [];
        while (i < lines.length && lines[i].trimStart().startsWith('>')) {
          q.push(lines[i].trimStart().replace(/^>\s?/, '').trimEnd());
          i++;
        }
        blocks.push({type: 'quote', text: q.join('\n')});
        continue;
      }
      if (line.trim().startsWith('|') && i + 1 < lines.length && /^\|(?:\s*:?-{3,}:?\s*\|)+$/.test(lines[i + 1].trim())) {
        const parseRow = raw => raw.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.replace(/\\\|/g, '|').trim());
        const head = parseRow(lines[i]);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) { rows.push(parseRow(lines[i])); i++; }
        blocks.push({type: 'table', head, rows});
        continue;
      }
      if (/^<table\b/i.test(line.trim())) {
        let buf = '';
        while (i < lines.length) {
          buf += lines[i] + '\n';
          if (/<\/table>/i.test(lines[i])) { i++; break; }
          i++;
        }
        const trMatches = [...buf.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)];
        const parsedRows = trMatches.map(m =>
          [...m[1].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map(c => stripNonBrHtml(c[1]).trim())
        );
        if (parsedRows.length) blocks.push({type: 'table', head: parsedRows[0], rows: parsedRows.slice(1)});
        continue;
      }
      const firstList = line.match(LIST_LINE_RE);
      if (firstList) {
        const rootIndent = firstList[1].replace(/\t/g, '  ').length;
        const rootOrdered = /^\d+\.$/.test(firstList[2]);
        const rootList = {type: 'list', ordered: rootOrdered, indent: rootIndent, items: []};
        const stack = [rootList];
        while (i < lines.length) {
          const lm = lines[i].match(LIST_LINE_RE);
          if (!lm) break;
          const indent = lm[1].replace(/\t/g, '  ').length;
          const ordered = /^\d+\.$/.test(lm[2]);
          const text = lm[3].trim();
          while (stack.length > 1 && indent < stack[stack.length - 1].indent) {
            stack.pop();
          }
          const top = stack[stack.length - 1];
          if (indent === top.indent) {
            if (ordered !== top.ordered) {
              if (stack.length === 1) break;
              stack.pop();
              const parentTop = stack[stack.length - 1];
              const hostItem = parentTop.items[parentTop.items.length - 1];
              const siblingList = {type: 'list', ordered, indent, items: [{text, children: []}]};
              hostItem.children.push(siblingList);
              stack.push(siblingList);
            } else {
              top.items.push({text, children: []});
            }
          } else if (indent > top.indent) {
            const hostItem = top.items[top.items.length - 1];
            if (hostItem) {
              const childList = {type: 'list', ordered, indent, items: [{text, children: []}]};
              hostItem.children.push(childList);
              stack.push(childList);
            } else {
              top.items.push({text, children: []});
            }
          } else {
            break;
          }
          i++;
        }
        blocks.push(rootList);
        continue;
      }
      const p = [];
      while (i < lines.length && lines[i].trim() && !BLOCK_START_RE.test(lines[i])) {
        p.push(lines[i].trim());
        i++;
      }
      if (p.length) blocks.push({type: 'p', text: p.join(' ')});
    }
    return blocks;
  }

  function renderListBlock(blk) {
    const list = make(blk.ordered ? 'ol' : 'ul');
    for (const it of blk.items) {
      const li = make('li');
      const text = typeof it === 'string' ? it : it.text;
      appendInlineMarkdown(li, text);
      if (it && Array.isArray(it.children)) {
        for (const sub of it.children) li.append(renderListBlock(sub));
      }
      list.append(li);
    }
    return list;
  }

  function renderResponsiveTable(caption, headers, rows, {markdownCells = false} = {}) {
    const wrap = make('div', 'ldg-table-wrap');
    wrap.tabIndex = 0;
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', caption);
    const tbl = make('table', 'ldg-table');
    const thead = make('thead'), htr = make('tr');
    headers.forEach(h => {
      const th = make('th', typeof h === 'object' && h.num ? 'num' : '');
      th.scope = 'col';
      const label = typeof h === 'object' ? h.label : h;
      if (markdownCells) appendInlineMarkdown(th, label); else th.textContent = String(label ?? '');
      htr.append(th);
    });
    thead.append(htr);
    const tbody = make('tbody');
    rows.forEach(r => {
      const tr = make('tr');
      r.forEach((cell, idx) => {
        const hDef = headers[idx];
        const rawLabel = typeof hDef === 'object' ? hDef.label : (hDef || '');
        const label = markdownCells ? unescapeMarkdown(stripNonBrHtml(rawLabel).replace(/[*_`]/g, '')) : rawLabel;
        const isNum = typeof hDef === 'object' && hDef.num;
        const isNode = cell && typeof cell === 'object' && (typeof Node !== 'undefined' && cell instanceof Node || typeof cell.tagName === 'string');
        if (idx === 0) {
          const th = make('th', '');
          th.scope = 'row';
          if (isNode) th.append(cell);
          else if (markdownCells) appendInlineMarkdown(th, String(cell ?? ''));
          else th.textContent = String(cell ?? '');
          tr.append(th);
        } else {
          const td = make('td', isNum ? 'num' : '');
          td.dataset.label = label;
          if (isNode) td.append(cell);
          else if (markdownCells) appendInlineMarkdown(td, String(cell ?? ''));
          else td.textContent = String(cell ?? '');
          tr.append(td);
        }
      });
      tbody.append(tr);
    });
    tbl.append(thead, tbody);
    wrap.append(tbl);
    return wrap;
  }

  function renderMarkdownNode(md, label) {
    const box = make('div', 'ldg-md');
    for (const blk of parseMarkdownBlocks(md)) {
      if (blk.type === 'heading') {
        const h = make('h' + Math.min(6, Math.max(1, blk.level)));
        appendInlineMarkdown(h, blk.text);
        box.append(h);
      } else if (blk.type === 'hr') {
        box.append(make('hr', 'ldg-hr'));
      } else if (blk.type === 'quote') {
        const bq = make('blockquote');
        const qLines = String(blk.text || '').split('\n');
        qLines.forEach((ql, idx) => {
          if (idx > 0) bq.append(make('br'));
          appendInlineMarkdown(bq, ql);
        });
        box.append(bq);
      } else if (blk.type === 'list') {
        box.append(renderListBlock(blk));
      } else if (blk.type === 'table') {
        box.append(renderResponsiveTable(label || '数据表', blk.head, blk.rows, {markdownCells: true}));
      } else {
        const p = make('p');
        appendInlineMarkdown(p, blk.text);
        box.append(p);
      }
    }
    return box;
  }

  const COMMISSION_HEADING_RE = /(?:提成|阶梯|Leo\s*总结算|Leo\s*结算|工资|薪资)/i;
  const COMMISSION_LINE_RE = /(?:提成课时|提成阶梯|提成|Leo\s*总结算|Leo\s*结算|助教总结算|助教预计总结算|冲档提醒|距下档|距下一阶梯|当前余量|当前阶梯余量|满档阶梯|个人工资|税前工资)/i;

  function sanitizeAcademicSummaryMd(md) {
    const lines = String(md || '').replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let skipLevel = 0;
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      const hm = line.match(/^(#{1,6})\s+(.*)$/);
      if (hm) {
        const lvl = hm[1].length;
        if (skipLevel > 0 && lvl <= skipLevel) skipLevel = 0;
        if (COMMISSION_HEADING_RE.test(hm[2])) {
          skipLevel = lvl;
          i++;
          continue;
        }
      }
      if (skipLevel > 0) { i++; continue; }
      if (line.trim().startsWith('|') && i + 1 < lines.length && /^\|(?:\s*:?-{3,}:?\s*\|)+$/.test(lines[i + 1].trim())) {
        const headLine = line;
        const sepLine = lines[i + 1];
        i += 2;
        const bodyLines = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          if (!COMMISSION_LINE_RE.test(lines[i])) bodyLines.push(lines[i]);
          i++;
        }
        if (!COMMISSION_LINE_RE.test(headLine) && bodyLines.length) {
          out.push(headLine, sepLine, ...bodyLines);
        }
        continue;
      }
      if (COMMISSION_LINE_RE.test(line)) { i++; continue; }
      out.push(line);
      i++;
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function extractCommissionSummaryMd(md) {
    const lines = String(md || '').replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let keepLevel = 0;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const hm = line.match(/^(#{1,6})\s+(.*)$/);
      if (hm) {
        const lvl = hm[1].length;
        if (keepLevel > 0 && lvl <= keepLevel) keepLevel = 0;
        if (COMMISSION_HEADING_RE.test(hm[2])) {
          keepLevel = lvl;
          out.push(line);
          continue;
        }
      }
      if (keepLevel > 0) {
        out.push(line);
        continue;
      }
      if (COMMISSION_LINE_RE.test(line)) out.push(line);
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  let academicStale = false;
  function loadAcademic({force = false} = {}) {
    if (force) reloadForce = true;
    if (loading) {
      reloadQueued = true;
      return loadPromise || Promise.resolve();
    }
    loadPromise = runLoadAcademic();
    return loadPromise;
  }

  async function runLoadAcademic() {
    do {
      reloadQueued = false;
      const force = reloadForce;
      reloadForce = false;
      const c = client();
      if (!c) {
        clearAllAndSignOut();
        if (open) renderOrDefer(force);
        break;
      }
      loading = true;
      if (loadState === 'idle' || loadState === 'signedout') { loadState = 'loading'; if (open && activeSpace === 'academic') renderOrDefer(force); }
      try {
        const {data: sess, error: sessErr} = await c.auth.getSession();
        if (sessErr) throw sessErr;
        if (!sess?.session) {
          clearAllAndSignOut();
        } else {
          // NOTE: Strictly academic tables only; NEVER queries wayon_salary_records, wayon_leave_ledger, or wayon_ledger_lock.
          const [bRes, pRes, dRes] = await Promise.all([
            c.from('wayon_billing_months').select('*').order('year_month', {ascending: false}),
            c.from('wayon_student_profiles').select('*').order('name', {ascending: true}),
            c.from('wayon_reference_docs').select('*').order('updated_at', {ascending: false}),
          ]);
          for (const r of [bRes, pRes, dRes]) if (r.error) throw r.error;
          store.billing = bRes.data || [];
          store.profiles = pRes.data || [];
          store.docs = dRes.data || [];
          if (selectedMonth && !store.billing.some(m => m.year_month === selectedMonth)) selectedMonth = '';
          if (!selectedMonth && store.billing.length) selectedMonth = store.billing[0].year_month;
          if (sheetDraft && !sheetDraft.dirty) {
            const matched = store.billing.find(m => m.year_month === sheetDraft.yearMonth);
            if (!matched) sheetDraft = null;
            else sheetDraft.records = cloneSheetRecords(matched.meta?.records);
          }
          if (ltDraft && !ltDraft.dirty) ltDraft = null;
          loadState = 'ready';
          lastAcademicLoadAt = Date.now();
          academicStale = false;
          loadError = '';
        }
      } catch (e) {
        loadState = 'error';
        loadError = String(e?.message || e || '加载失败');
      } finally {
        loading = false;
        if (open && activeSpace === 'academic') renderOrDefer(force);
      }
    } while (reloadQueued);
    loadPromise = null;
  }

  function loadPrivate({force = false} = {}) {
    if (!privateUnlocked || ownerCheckState !== 'owner') return Promise.resolve();
    if (force) privateReloadForce = true;
    if (privateLoading) {
      privateReloadQueued = true;
      return privateLoadPromise || Promise.resolve();
    }
    privateLoadPromise = runLoadPrivate();
    return privateLoadPromise;
  }

  async function runLoadPrivate() {
    do {
      privateReloadQueued = false;
      const force = privateReloadForce;
      privateReloadForce = false;
      if (!privateUnlocked || ownerCheckState !== 'owner') break;
      const c = client();
      if (!c) {
        clearAllAndSignOut();
        if (open) render();
        break;
      }
      privateLoading = true;
      if (privateLoadState === 'idle') {
        privateLoadState = 'loading';
        if (open && activeSpace === 'private') renderOrDefer(force);
      }
      try {
        const {data: sess, error: sessErr} = await c.auth.getSession();
        if (sessErr) throw sessErr;
        if (!privateUnlocked || ownerCheckState !== 'owner') { clearPrivateSensitiveStore(); break; }
        if (!sess?.session) { clearAllAndSignOut(); break; }
        if (force && loadPromise) {
          try { await loadPromise; } catch {}
        }
        const queries = [
          c.from('wayon_salary_records').select('*').order('work_month', {ascending: false}),
          c.from('wayon_leave_ledger').select('*').order('seq', {ascending: true, nullsFirst: false}).order('created_at', {ascending: true}),
        ];
        const freshBilling = store.billing.length > 0 && Date.now() - lastAcademicLoadAt < 3000;
        const needBilling = (force && !freshBilling) || !store.billing.length;
        if (needBilling) {
          queries.push(c.from('wayon_billing_months').select('*').order('year_month', {ascending: false}));
        }
        const results = await Promise.all(queries);
        if (!privateUnlocked || ownerCheckState !== 'owner') { clearPrivateSensitiveStore(); break; }
        for (const r of results) if (r.error) throw r.error;
        store.salary = results[0].data || [];
        store.leave = results[1].data || [];
        if (needBilling && results[2]) {
          store.billing = results[2].data || [];
          if (!selectedMonth && store.billing.length) selectedMonth = store.billing[0].year_month;
        }
        if (commissionMonth && !store.billing.some(m => m.year_month === commissionMonth)) commissionMonth = '';
        if (!commissionMonth && store.billing.length) {
          const withComm = store.billing.find(m => num(m.meta?.commission?.total) > 0);
          commissionMonth = (withComm || store.billing[0]).year_month;
        }
        privateLoadState = 'ready';
        privateLoadError = '';
      } catch (e) {
        if (!privateUnlocked) { clearPrivateSensitiveStore(); break; }
        privateLoadState = 'error';
        privateLoadError = String(e?.message || e || '个人私密数据加载失败');
      } finally {
        privateLoading = false;
        if (open && activeSpace === 'private') renderOrDefer(force);
      }
    } while (privateReloadQueued && privateUnlocked && ownerCheckState === 'owner');
    privateLoadPromise = null;
  }

  async function getSignedUrl(path) {
    if (loadState !== 'ready') return null;
    const cached = signedUrls.get(path);
    if (cached && cached.exp > Date.now()) return cached.url;
    const c = client();
    if (!c) return null;
    const {data, error} = await c.storage.from('wayon-billing').createSignedUrl(path, 300);
    if (loadState !== 'ready' || error || !data?.signedUrl) return null;
    signedUrls.set(path, {url: data.signedUrl, exp: Date.now() + 240_000});
    return data.signedUrl;
  }

  async function sha256Hex(arrayBuffer) {
    const subtle = globalThis.crypto?.subtle;
    if (subtle) {
      const digest = await subtle.digest('SHA-256', arrayBuffer);
      return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
    }
    const rand = new Uint8Array(16);
    globalThis.crypto?.getRandomValues?.(rand);
    return [...rand].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  function triggerBlobDownload(blob, filename) {
    if (typeof globalThis.URL?.createObjectURL === 'function') {
      const blobUrl = globalThis.URL.createObjectURL(blob);
      const a = make('a');
      a.href = blobUrl;
      a.download = filename;
      a.click();
      setTimeout(() => { try { globalThis.URL.revokeObjectURL(blobUrl); } catch {} }, 10000);
      return true;
    }
    return false;
  }

  async function saveBlobToDesktop(blob, filename, mime = 'image/png') {
    const safeName = String(filename || 'download.png').trim() || 'download.png';
    if (typeof globalThis.showSaveFilePicker === 'function') {
      try {
        const isPng = /\.png$/i.test(safeName) || mime === 'image/png';
        const isXlsx = /\.xlsx$/i.test(safeName);
        const types = isPng
          ? [{description: 'PNG 图片', accept: {'image/png': ['.png']}}]
          : (isXlsx
            ? [{description: 'Excel 表格', accept: {'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx']}}]
            : undefined);
        const handle = await globalThis.showSaveFilePicker({
          suggestedName: safeName,
          startIn: 'desktop',
          ...(types ? {types} : {}),
        });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        return {saved: true, cancelled: false, method: 'picker'};
      } catch (err) {
        if (err?.name === 'AbortError') return {saved: false, cancelled: true, method: 'picker'};
      }
    }
    triggerBlobDownload(blob, safeName);
    return {saved: true, cancelled: false, method: 'download'};
  }

  async function saveFileToDesktop(fileObj, btn) {
    if (btn && btn.disabled) return;
    if (btn) btn.disabled = true;
    clearActionError();
    try {
      const u = await getSignedUrl(fileObj.path);
      if (!u) throw new Error('获取签名下载链接失败');
      let blob = null;
      if (typeof globalThis.fetch === 'function') {
        try {
          const resp = await globalThis.fetch(u);
          if (resp && resp.ok) blob = await resp.blob();
        } catch {}
      }
      const fname = fileObj.name || 'download';
      if (blob) {
        const res = await saveBlobToDesktop(blob, fname, fileObj.kind === 'image' ? 'image/png' : '');
        if (res.cancelled) return;
        showActionInfo(res.method === 'picker' ? `已保存「${fname}」` : `已开始下载「${fname}」`);
        return;
      }
      const a = make('a');
      a.href = u;
      a.download = fname;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
    } catch (err) {
      showActionError('保存失败：' + String(err?.message || err || '请稍后重试'));
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  let crc32Table = null;
  function crc32Bytes(bytes) {
    if (!crc32Table) {
      crc32Table = new Uint32Array(256);
      for (let i = 0; i < 256; i++) {
        let c = i;
        for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        crc32Table[i] = c >>> 0;
      }
    }
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) crc = crc32Table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  }

  function buildStoredZip(entries) {
    const enc = new TextEncoder();
    const now = new Date();
    const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f);
    const dosDate = ((Math.max(1980, now.getFullYear()) - 1980) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);
    const localParts = [];
    const cdParts = [];
    let offset = 0;
    let cdSize = 0;
    for (const item of entries) {
      const nameBytes = enc.encode(String(item.name || 'card.png'));
      const data = item.bytes instanceof Uint8Array ? item.bytes : new Uint8Array(item.bytes || 0);
      const crc = crc32Bytes(data);
      const lfh = new Uint8Array(30);
      const lv = new DataView(lfh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      localParts.push(lfh, nameBytes, data);

      const cdh = new Uint8Array(46);
      const cv = new DataView(cdh.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      cdParts.push(cdh, nameBytes);

      offset += 30 + nameBytes.length + data.length;
      cdSize += 46 + nameBytes.length;
    }
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    const totalLen = offset + cdSize + 22;
    const out = new Uint8Array(totalLen);
    let pos = 0;
    for (const part of [...localParts, ...cdParts, eocd]) {
      out.set(part, pos);
      pos += part.length;
    }
    return out;
  }

  function dedupeCardFileNames(fileList) {
    const used = new Map();
    return fileList.map((f, idx) => {
      const baseRaw = String(f.name || `核对卡_${idx + 1}.png`).replace(/[\\/:*?"<>|]/g, '_').trim() || `核对卡_${idx + 1}.png`;
      const key = baseRaw.toLowerCase();
      const count = used.get(key) || 0;
      used.set(key, count + 1);
      if (count === 0) return {file: f, filename: baseRaw};
      const dot = baseRaw.lastIndexOf('.');
      const unique = dot > 0
        ? `${baseRaw.slice(0, dot)} (${count + 1})${baseRaw.slice(dot)}`
        : `${baseRaw} (${count + 1})`;
      return {file: f, filename: unique};
    });
  }

  async function saveAllCardsToDesktop(fileList, folderLabel, btn) {
    if (!Array.isArray(fileList) || !fileList.length) return;
    if (btn && btn.disabled) return;
    const isIconBtn = Boolean(btn?.classList?.contains('ldg-icon-btn'));
    const origText = btn && !isIconBtn ? btn.textContent : '';
    const origTip = btn && isIconBtn ? (btn.getAttribute('data-tip') || btn.title || '') : '';
    if (btn) {
      btn.disabled = true;
      if (isIconBtn) btn.classList?.add('is-syncing');
    }
    clearActionError();
    clearActionInfo();
    const safeFolder = String(folderLabel || '老师核对卡').replace(/[\\/:*?"<>|]/g, '_').trim() || '老师核对卡';
    const items = dedupeCardFileNames(fileList);

    try {
      // Must call showDirectoryPicker synchronously in click activation before any network awaits.
      let targetDir = null;
      if (typeof globalThis.showDirectoryPicker === 'function') {
        try {
          const picked = await globalThis.showDirectoryPicker({
            id: 'wayon-teacher-cards',
            mode: 'readwrite',
            startIn: 'desktop',
          });
          targetDir = await picked.getDirectoryHandle(safeFolder, {create: true});
        } catch (err) {
          if (err?.name === 'AbortError') return;
          targetDir = null;
        }
      }

      if (typeof globalThis.fetch !== 'function') {
        throw new Error('当前环境不支持批量读取文件');
      }

      const loaded = [];
      const failed = [];
      for (let i = 0; i < items.length; i++) {
        const {file, filename} = items[i];
        if (btn) {
          const progTxt = `${targetDir ? '保存中' : '打包中'} ${i + 1}/${items.length}…`;
          if (isIconBtn) { btn.title = progTxt; btn.setAttribute('data-tip', progTxt); }
          else btn.textContent = progTxt;
        }
        try {
          const u = await getSignedUrl(file.path);
          if (!u) throw new Error('签名链接失败');
          const resp = await globalThis.fetch(u);
          if (!resp || !resp.ok) throw new Error(`HTTP ${resp?.status || 'ERR'}`);
          const buf = typeof resp.arrayBuffer === 'function'
            ? await resp.arrayBuffer()
            : await (await resp.blob()).arrayBuffer();
          const bytes = new Uint8Array(buf);
          if (targetDir) {
            const fh = await targetDir.getFileHandle(filename, {create: true});
            const writable = await fh.createWritable();
            await writable.write(bytes);
            await writable.close();
            loaded.push({name: filename, bytes});
          } else {
            loaded.push({name: filename, bytes});
          }
        } catch {
          failed.push(filename);
        }
      }

      if (!loaded.length) {
        throw new Error('未能获取到任何核对卡图片，请检查网络或重新登录后重试');
      }

      if (targetDir) {
        const msg = failed.length
          ? `已保存 ${loaded.length}/${items.length} 张核对卡到文件夹「${safeFolder}」（${failed.length} 张失败：${failed.join('、')}）`
          : `已一键保存全部 ${loaded.length} 张核对卡到文件夹「${safeFolder}」`;
        if (failed.length) showActionError(msg);
        else showActionInfo(msg);
        announcePolite(msg);
        return;
      }

      const zipBytes = buildStoredZip(loaded);
      const zipName = `${safeFolder}.zip`;
      const zipBlob = typeof globalThis.Blob === 'function'
        ? new globalThis.Blob([zipBytes], {type: 'application/zip'})
        : zipBytes;
      triggerBlobDownload(zipBlob, zipName);
      const msg = failed.length
        ? `已打包下载 ${loaded.length}/${items.length} 张核对卡（${zipName}，${failed.length} 张失败）`
        : `已一键打包下载全部 ${loaded.length} 张核对卡（${zipName}）`;
      if (failed.length) showActionError(msg);
      else showActionInfo(msg);
      announcePolite(msg);
    } catch (err) {
      showActionError('批量保存失败：' + String(err?.message || err || '请稍后重试'));
    } finally {
      if (btn) {
        btn.disabled = false;
        if (isIconBtn) {
          btn.classList?.remove('is-syncing');
          if (origTip) { btn.title = origTip; btn.setAttribute('data-tip', origTip); }
        } else {
          btn.textContent = origText;
        }
      }
    }
  }

  async function downloadSignedFile(fileObj, btn) {
    if (btn && btn.disabled) return;
    if (btn) btn.disabled = true;
    clearActionError();
    try {
      const u = await getSignedUrl(fileObj.path);
      if (!u) throw new Error('获取签名下载链接失败');
      let blobUrl = '';
      if (typeof globalThis.fetch === 'function' && typeof globalThis.URL?.createObjectURL === 'function') {
        try {
          const resp = await globalThis.fetch(u);
          if (resp && resp.ok) {
            const blob = await resp.blob();
            blobUrl = globalThis.URL.createObjectURL(blob);
          }
        } catch {}
      }
      const a = make('a');
      a.href = blobUrl || u;
      a.download = fileObj.name || 'download';
      if (!blobUrl) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
      a.click();
      if (blobUrl) {
        setTimeout(() => { try { globalThis.URL.revokeObjectURL(blobUrl); } catch {} }, 10000);
      }
    } catch (err) {
      showActionError('下载失败：' + String(err?.message || err || '请稍后重试'));
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function formatCardMonthLabel(ym) {
    const m = String(ym || '').match(/^(\d{4})-(\d{2})$/);
    if (!m) return String(ym || '');
    return `${m[1].slice(2)}年${Number(m[2])}月`;
  }

  function buildTeacherCardRows(records, teacher) {
    const target = String(teacher || '').trim();
    const rows = (records || []).filter(r => String(r.teacher || '').trim() === target && num(r.hours) > 0);
    const isSplit = SPLIT_TEACHERS.has(target);
    let total = 0;
    let hasOver4Warning = false;
    const out = [];
    if (isSplit) {
      const byCount = new Map();
      for (const r of rows) {
        const cnt = Math.max(1, Math.round(num(r.count || 1)));
        const hrs = Math.round(num(r.hours) * 100) / 100;
        total = Math.round((total + hrs) * 100) / 100;
        if (cnt > 4) hasOver4Warning = true;
        byCount.set(cnt, Math.round((num(byCount.get(cnt)) + hrs) * 100) / 100);
      }
      [...byCount.entries()].sort((a, b) => a[0] - b[0]).forEach(([cnt, hrs]) => {
        if (hrs > 0) {
          out.push({label: cnt > 4 ? `1 对 ${cnt} 课时（请核对）` : `1 对 ${cnt} 课时`, hours: hrs});
        }
      });
    } else {
      let oneOnOne = 0, groupHrs = 0;
      for (const r of rows) {
        const cnt = Math.max(1, Math.round(num(r.count || 1)));
        const hrs = Math.round(num(r.hours) * 100) / 100;
        total = Math.round((total + hrs) * 100) / 100;
        if (cnt === 1) oneOnOne = Math.round((oneOnOne + hrs) * 100) / 100;
        else groupHrs = Math.round((groupHrs + hrs) * 100) / 100;
      }
      if (oneOnOne > 0) out.push({label: '1 对 1 课时', hours: oneOnOne});
      if (groupHrs > 0) out.push({label: '1 对多 课时', hours: groupHrs});
    }
    return {rows: out, total, hasOver4Warning};
  }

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

  function wrapCardNoteLines(noteText, maxChars = 30) {
    const raw = String(noteText || '').replace(/\r\n?/g, '\n').trim();
    if (!raw) return [''];
    const lines = [];
    for (const para of raw.split('\n')) {
      if (!para) { lines.push(''); continue; }
      for (let i = 0; i < para.length; i += maxChars) {
        lines.push(para.slice(i, i + maxChars));
      }
    }
    return lines.length ? lines : [''];
  }

  const WAYON_CARD_LOGO_URI = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAY4AAABaCAMAAACYAkHDAAADAFBMVEX///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+/LkhhAAABAHRSTlMAAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAhIiMkJSYnKCkqKywtLi8wMTIzNDU2Nzg5Ojs8PT4/QEFCQ0RFRkdISUpLTE1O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';
  let wayonCardLogoImg = null;
  let wayonCardLogoPromise = null;

  function getWayonCardLogoSync() {
    if (wayonCardLogoImg) return wayonCardLogoImg;
    if (typeof globalThis.Image !== 'function') return null;
    try {
      const img = new globalThis.Image();
      img.decoding = 'async';
      img.src = WAYON_CARD_LOGO_URI;
      wayonCardLogoImg = img;
      return img;
    } catch {
      return null;
    }
  }

  function ensureWayonCardLogo() {
    const img = getWayonCardLogoSync();
    if (!img) return Promise.resolve(null);
    if (img.complete && (img.naturalWidth || img.width) > 0) return Promise.resolve(img);
    if (wayonCardLogoPromise) return wayonCardLogoPromise;
    wayonCardLogoPromise = new Promise(resolve => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve(img);
      };
      if (typeof img.decode === 'function') {
        img.decode().then(done, done);
        return;
      }
      img.onload = done;
      img.onerror = done;
      if (typeof globalThis.setTimeout === 'function') globalThis.setTimeout(done, 120);
      else done();
    });
    return wayonCardLogoPromise;
  }
  getWayonCardLogoSync();

  function renderTeacherCardCanvas(canvas, spec) {
    // Matches 维安课时统计/规则与脚本/核对卡素材/make_teacher_cards.py 1:1 (W=468, CARD_W=420, PAD=24, SCALE=3).
    const SCALE = 3;
    const W = 468;
    const PAD = 24;
    const CARD_W = 420;
    const RADIUS = 18;
    const HEAD_H = 133;
    const ROW_H = 56;
    const TOT_H = 68;
    const FONT = '"PingFang SC", "Noto Sans CJK SC", "Source Han Sans SC", "Microsoft YaHei", sans-serif';

    const rows = Array.isArray(spec?.rows) && spec.rows.length
      ? spec.rows
      : [{label: '1 对 1 课时', hours: 0}];
    const total = Math.round(rows.reduce((s, r) => s + Math.max(0, num(r.hours)), 0) * 100) / 100;
    const noteLines = wrapCardNoteLines(spec?.note ?? '如有出入请联系 Leo 核对', 30);
    const FOOT_H = Math.max(39, 16 + noteLines.length * 18);
    const cardH = HEAD_H + ROW_H * rows.length + TOT_H + FOOT_H;
    const H = cardH + PAD * 2;

    if (canvas) {
      canvas.width = W * SCALE;
      canvas.height = H * SCALE;
    }
    const ctx = canvas?.getContext?.('2d');
    if (!ctx) return {width: W * SCALE, height: H * SCALE, total};

    ctx.save();
    ctx.scale(SCALE, SCALE);

    // Outer canvas background (#f4f5f7)
    ctx.fillStyle = '#f4f5f7';
    ctx.fillRect(0, 0, W, H);

    // Card drop shadow (box-shadow: 0 4px 18px rgba(25,50,95,.12) scaled to physical backing pixels)
    ctx.save();
    ctx.shadowColor = 'rgba(25, 50, 95, 0.12)';
    ctx.shadowBlur = 18 * SCALE;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 4 * SCALE;
    canvasRoundRectPath(ctx, PAD, PAD, CARD_W, cardH, RADIUS);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    // Clip all inner layers to the rounded card
    ctx.save();
    canvasRoundRectPath(ctx, PAD, PAD, CARD_W, cardH, RADIUS);
    ctx.clip();

    // Official Wayon blue header (#2855a3, height 133, padding: 20px 24px 0)
    ctx.fillStyle = '#2855a3';
    ctx.fillRect(PAD, PAD, CARD_W, HEAD_H);

    // Header left: .o (课时核对, 13px regular, opacity .82, letter-spacing 1px, line-height 20px at top 20px)
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.font = `400 13px ${FONT}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1px';
    ctx.fillText(String(spec?.eyebrow || '课时核对'), PAD + 24, PAD + 30);
    ctx.restore();

    // .n (XX 老师, 24px bold, line-height 36px, margin-top 6px -> top 46px, middle 64px)
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 24px ${FONT}`;
    const teacherRaw = String(spec?.teacher || '').trim();
    const teacherTitle = teacherRaw ? (teacherRaw.endsWith('老师') ? teacherRaw : `${teacherRaw} 老师`) : '老师';
    ctx.fillText(teacherTitle, PAD + 24, PAD + 64);

    // .m (YY年M月 pill, margin-top 10px -> top 92px, font-size 13px regular, line-height 19px, padding 4px 12px -> height 27px)
    const monthTxt = String(spec?.monthLabel || '').trim();
    if (monthTxt) {
      ctx.font = `400 13px ${FONT}`;
      const pillW = Math.max(68, Math.ceil((ctx.measureText?.(monthTxt)?.width || monthTxt.length * 11) + 24));
      const pillX = PAD + 24;
      const pillY = PAD + 92;
      const pillH = 27;
      canvasRoundRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'middle';
      ctx.fillText(monthTxt, pillX + 12, pillY + (pillH / 2));
    }

    // Header top-right: official white Wayon logo (wayon_logo_white.png, right: 22px, top: 20px, height: 30px)
    const logoImg = getWayonCardLogoSync();
    const logoH = 30;
    const logoW = (981 * logoH) / 222;
    const logoX = PAD + CARD_W - 22 - logoW;
    const logoY = PAD + 20;
    if (logoImg && logoImg.complete && (logoImg.naturalWidth || logoImg.width) > 0 && typeof ctx.drawImage === 'function') {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(logoImg, logoX, logoY, logoW, logoH);
      ctx.restore();
    } else {
      ctx.save();
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 17px ${FONT}`;
      ctx.fillText('维安教育', PAD + CARD_W - 22, logoY + 2);
      ctx.restore();
    }

    // Summary rows (.r: height 56, regular 16px #333 label, bold 17px #111 value + regular 13px #888 unit on shared alphabetic baseline)
    let curY = PAD + HEAD_H;
    rows.forEach(r => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(PAD, curY, CARD_W, ROW_H);
      ctx.fillStyle = '#eef0f4';
      ctx.fillRect(PAD, curY + ROW_H - 1, CARD_W, 1);

      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#333333';
      ctx.font = `400 16px ${FONT}`;
      ctx.fillText(String(r.label || ''), PAD + 24, curY + (ROW_H / 2));

      const rowBaseY = curY + 34;
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#888888';
      ctx.font = `400 13px ${FONT}`;
      const unitW = ctx.measureText?.('课时')?.width || 26;
      ctx.fillText('课时', PAD + CARD_W - 24, rowBaseY);

      ctx.fillStyle = '#111111';
      ctx.font = `700 17px ${FONT}`;
      ctx.fillText(Math.max(0, num(r.hours)).toFixed(1), PAD + CARD_W - 24 - unitW - 4, rowBaseY);

      curY += ROW_H;
    });

    // Total bar (.t: #f5f8fc, height 68, bold 16px #2855a3 label, bold 26px #2855a3 value + regular 13px #888 unit on shared alphabetic baseline)
    ctx.fillStyle = '#f5f8fc';
    ctx.fillRect(PAD, curY, CARD_W, TOT_H);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#2855a3';
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText('总课时（合计）', PAD + 24, curY + (TOT_H / 2));

    const totBaseY = curY + 43;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#888888';
    ctx.font = `400 13px ${FONT}`;
    const totUnitW = ctx.measureText?.('课时')?.width || 26;
    ctx.fillText('课时', PAD + CARD_W - 24, totBaseY);

    ctx.fillStyle = '#2855a3';
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText(total.toFixed(1), PAD + CARD_W - 24 - totUnitW - 4, totBaseY);

    curY += TOT_H;

    // Footer note (#f5f8fc, adaptive height)
    ctx.fillStyle = '#f5f8fc';
    ctx.fillRect(PAD, curY, CARD_W, FOOT_H);
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8a94a6';
    ctx.font = `400 12px ${FONT}`;
    noteLines.forEach((line, idx) => {
      if (line) ctx.fillText(line, PAD + 24, curY + 8 + idx * 18);
    });

    ctx.restore();
    ctx.restore();
    return {width: W * SCALE, height: H * SCALE, total};
  }

  function renderLongTermCardCanvas(canvas, spec) {
    const SCALE = 3;
    const W = 468;
    const PAD = 24;
    const CARD_W = 420;
    const RADIUS = 18;
    const FONT = '"PingFang SC", "Noto Sans CJK SC", "Source Han Sans SC", "Microsoft YaHei", sans-serif';

    const name = String(spec?.name || '').trim() || '学员';
    const plan = String(spec?.plan || '').trim();
    const cutoffDate = String(spec?.cutoffDate || '').trim();
    const total = Math.max(0, Math.round(num(spec?.total) * 100) / 100);
    const used = Math.max(0, Math.round(num(spec?.used) * 100) / 100);
    const remaining = Math.round(num(spec?.remaining) * 100) / 100;
    const monthHours = Math.max(0, Math.round(num(spec?.monthHours) * 100) / 100);
    const monthNum = Number(spec?.monthNum) || 0;
    const monthSub = String(spec?.monthSub || '').trim();
    const groupInfo = spec?.groupInfo || null;
    const level = remaining <= 10 ? 'danger' : (remaining <= 20 ? 'warn' : 'ok');
    const pct = total > 0 ? Math.min(100, Math.max(0, Math.round((used / total) * 100))) : 0;

    const HEAD_H = 108;
    const HERO_H = 92;
    const PROG_H = 44;
    const TILE_H = monthSub ? 80 : 66;
    const TILES_BLOCK_H = TILE_H + 24;
    const cardH = HEAD_H + HERO_H + PROG_H + TILES_BLOCK_H;
    const H = cardH + PAD * 2;

    if (canvas) {
      canvas.width = W * SCALE;
      canvas.height = H * SCALE;
    }
    const ctx = canvas?.getContext?.('2d');
    if (!ctx) return {width: W * SCALE, height: H * SCALE};

    const colorOf = {
      ok: '#15803d',
      warn: '#9a6700',
      danger: '#d93025',
    }[level];
    const barFillOf = {
      ok: '#15803d',
      warn: '#d97706',
      danger: '#d93025',
    }[level];

    ctx.save();
    ctx.scale(SCALE, SCALE);

    ctx.fillStyle = '#f4f5f7';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.shadowColor = 'rgba(25, 50, 95, 0.12)';
    ctx.shadowBlur = 18 * SCALE;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 4 * SCALE;
    canvasRoundRectPath(ctx, PAD, PAD, CARD_W, cardH, RADIUS);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    ctx.save();
    canvasRoundRectPath(ctx, PAD, PAD, CARD_W, cardH, RADIUS);
    ctx.clip();

    // Official Wayon blue header (#2855a3)
    ctx.fillStyle = '#2855a3';
    ctx.fillRect(PAD, PAD, CARD_W, HEAD_H);

    // Official white Wayon logo (top-right, y = PAD + 22..50, center = PAD + 36)
    const logoImg = getWayonCardLogoSync();
    const logoH = 28;
    const logoW = (981 * logoH) / 222;
    const logoX = PAD + CARD_W - 24 - logoW;
    const logoY = PAD + 22;
    if (logoImg && logoImg.complete && (logoImg.naturalWidth || logoImg.width) > 0 && typeof ctx.drawImage === 'function') {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(logoImg, logoX, logoY, logoW, logoH);
      ctx.restore();
    } else {
      ctx.save();
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 17px ${FONT}`;
      ctx.fillText('维安教育', PAD + CARD_W - 24, PAD + 36);
      ctx.restore();
    }

    // Right stack below logo: Line 1 "课时消耗", Line 2 "截至 YYYY-MM-DD"
    ctx.save();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.font = `400 12px ${FONT}`;
    ctx.fillText('课时消耗', PAD + CARD_W - 24, PAD + 64);
    if (cutoffDate) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.80)';
      ctx.font = `400 11.5px ${FONT}`;
      ctx.fillText(`截至 ${cutoffDate}`, PAD + CARD_W - 24, PAD + 82);
    }
    ctx.restore();

    // Student name (top-left, enlarged & vertically flush with Wayon logo center PAD + 36)
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    const nameFontSize = name.length > 6 ? 23 : 28;
    ctx.font = `700 ${nameFontSize}px ${FONT}`;
    ctx.fillText(name, PAD + 24, PAD + 36);

    // Plan pill (below student name, bottom-aligned with right cutoff date at PAD + 88)
    if (plan) {
      ctx.font = `500 12.5px ${FONT}`;
      const pillW = Math.max(58, Math.ceil((ctx.measureText?.(plan)?.width || plan.length * 12) + 24));
      const pillX = PAD + 24;
      const pillY = PAD + 62;
      const pillH = 26;
      canvasRoundRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'middle';
      ctx.fillText(plan, pillX + 12, pillY + (pillH / 2));
    }

    // Hero band: Remaining Hours + Group Class
    let curY = PAD + HEAD_H;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(PAD, curY, CARD_W, HERO_H + PROG_H + TILES_BLOCK_H);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#6e6e73';
    ctx.font = `500 12.5px ${FONT}`;
    ctx.fillText('剩余课时', PAD + 24, curY + 24);

    ctx.fillStyle = colorOf;
    ctx.font = `700 32px ${FONT}`;
    ctx.fillText(`${fmtHours(remaining)}h`, PAD + 24, curY + 60);

    if (groupInfo) {
      const divX = PAD + CARD_W - 148;
      ctx.fillStyle = '#ebebee';
      ctx.fillRect(divX, curY + 18, 1, 56);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#6e6e73';
      ctx.font = `500 12.5px ${FONT}`;
      ctx.fillText('剩余班课', PAD + CARD_W - 24, curY + 24);

      ctx.fillStyle = groupInfo.exhausted ? '#6e6e73' : '#18181b';
      ctx.font = `700 24px ${FONT}`;
      ctx.fillText(String(groupInfo.label || ''), PAD + CARD_W - 24, curY + 55);

      if (groupInfo.detail && groupInfo.detail !== groupInfo.label) {
        ctx.fillStyle = '#86868b';
        ctx.font = `400 11px ${FONT}`;
        ctx.fillText(String(groupInfo.detail), PAD + CARD_W - 24, curY + 76);
      }
    }

    curY += HERO_H;

    // Progress bar + caption
    const trackX = PAD + 24;
    const trackW = CARD_W - 48;
    const trackH = 7;
    canvasRoundRectPath(ctx, trackX, curY + 4, trackW, trackH, trackH / 2);
    ctx.fillStyle = '#ebebee';
    ctx.fill();
    const fillW = pct > 0 ? Math.max(trackH, Math.round((trackW * pct) / 100)) : 0;
    if (fillW > 0) {
      canvasRoundRectPath(ctx, trackX, curY + 4, fillW, trackH, trackH / 2);
      ctx.fillStyle = barFillOf;
      ctx.fill();
    }
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#6e6e73';
    ctx.font = `400 12px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${fmtHours(used)} / ${fmtHours(total)}h`, trackX + trackW, curY + 26);

    curY += PROG_H;

    // 3 summary tiles: 总课时 / 本月消耗 / 累计消耗
    const tileGap = 10;
    const tileW = (trackW - tileGap * 2) / 3;
    const tileY = curY + 2;
    const tiles = [
      {label: '总课时', val: `${fmtHours(total)}h`, sub: ''},
      {label: monthNum ? `本月消耗 (${monthNum}月)` : '本月消耗', val: `${fmtHours(monthHours)}h`, sub: monthSub},
      {label: '累计消耗', val: `${fmtHours(used)}h`, sub: ''},
    ];
    tiles.forEach((tile, idx) => {
      const tx = trackX + idx * (tileW + tileGap);
      canvasRoundRectPath(ctx, tx, tileY, tileW, TILE_H, 11);
      ctx.fillStyle = '#f5f8fc';
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#6e6e73';
      ctx.font = `400 11.5px ${FONT}`;
      ctx.fillText(tile.label, tx + 11, tileY + 20);

      ctx.fillStyle = '#18181b';
      ctx.font = `700 18px ${FONT}`;
      ctx.fillText(tile.val, tx + 11, tileY + 45);

      if (tile.sub) {
        ctx.fillStyle = '#6e6e73';
        ctx.font = `400 10px ${FONT}`;
        ctx.fillText(tile.sub, tx + 11, tileY + 66);
      }
    });

    curY += TILES_BLOCK_H;

    ctx.restore();
    ctx.restore();
    return {width: W * SCALE, height: H * SCALE};
  }

  async function buildLongTermCardPngBlob(spec) {
    await ensureWayonCardLogo();
    const canvas = make('canvas');
    renderLongTermCardCanvas(canvas, spec);
    const rawBlob = await canvasToPngBlob(canvas);
    if (rawBlob && rawBlob.type === 'image/png' && typeof globalThis.Blob === 'function' && rawBlob instanceof globalThis.Blob) {
      return rawBlob;
    }
    const buf = typeof rawBlob?.arrayBuffer === 'function'
      ? await rawBlob.arrayBuffer()
      : new Uint8Array([137, 80, 78, 71]).buffer;
    if (typeof globalThis.Blob === 'function') {
      return new globalThis.Blob([new Uint8Array(buf)], {type: 'image/png'});
    }
    return {size: buf.byteLength, type: 'image/png', async arrayBuffer() { return buf; }};
  }

  async function canvasToPngBlob(canvas) {
    if (canvas && typeof canvas.toBlob === 'function') {
      const b = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (b) return b;
    }
    if (canvas && typeof canvas.toDataURL === 'function') {
      const dataUrl = canvas.toDataURL('image/png');
      const b64 = String(dataUrl || '').split(',')[1] || '';
      const bytes = b64 ? b64ToBytes(b64) : new Uint8Array(0);
      if (typeof globalThis.Blob === 'function') return new globalThis.Blob([bytes], {type: 'image/png'});
      return {size: bytes.length, type: 'image/png', async arrayBuffer() { return bytes.buffer; }};
    }
    const fallback = new Uint8Array([137, 80, 78, 71]);
    if (typeof globalThis.Blob === 'function') return new globalThis.Blob([fallback], {type: 'image/png'});
    return {size: fallback.length, type: 'image/png', async arrayBuffer() { return fallback.buffer; }};
  }

  function buildFallbackRowsFromTeacherSummary(tItem) {
    if (!tItem || typeof tItem !== 'object') return {rows: [{label: '1 对 1 课时', hours: 0}], hasOver4Warning: false};
    const entries = tItem.buckets && typeof tItem.buckets === 'object' ? Object.entries(tItem.buckets) : [];
    const rows = [];
    let hasOver4Warning = false;
    for (const [bk, bv] of entries) {
      const hrs = Math.round(num(bv) * 100) / 100;
      if (hrs <= 0) continue;
      const mCnt = String(bk).trim().match(/^1\s*对\s*(\d+)$/);
      if (mCnt) {
        const cnt = Number(mCnt[1]);
        if (cnt > 4) hasOver4Warning = true;
        rows.push({label: cnt > 4 ? `1 对 ${cnt} 课时（请核对）` : `1 对 ${cnt} 课时`, hours: hrs});
      } else if (/^1\s*对\s*多$/.test(String(bk).trim())) {
        rows.push({label: '1 对多 课时', hours: hrs});
      } else {
        rows.push({label: `${String(bk).trim()} 课时`, hours: hrs});
      }
    }
    if (!rows.length && num(tItem.total) > 0) {
      rows.push({label: '1 对 1 课时', hours: Math.round(num(tItem.total) * 100) / 100});
    }
    return {rows: rows.length ? rows : [{label: '1 对 1 课时', hours: 0}], hasOver4Warning};
  }

  const CARD_COPIED_STORAGE_KEY = 'wayon_teacher_card_copied_v1';
  let cardCopiedMarks = {};
  try {
    const rawCopied = globalThis.localStorage?.getItem(CARD_COPIED_STORAGE_KEY);
    if (rawCopied) {
      const parsedCopied = JSON.parse(rawCopied);
      if (parsedCopied && typeof parsedCopied === 'object') cardCopiedMarks = parsedCopied;
    }
  } catch {}

  function persistLocalCardCopiedMarks() {
    try {
      globalThis.localStorage?.setItem(CARD_COPIED_STORAGE_KEY, JSON.stringify(cardCopiedMarks));
    } catch {}
  }

  function getMergedMonthCopiedMap(curMonth) {
    const ym = String(curMonth?.year_month || '').trim();
    if (!ym) return {};
    const localMap = (cardCopiedMarks[ym] && typeof cardCopiedMarks[ym] === 'object') ? cardCopiedMarks[ym] : {};
    const cloudMap = (curMonth?.meta?.card_copied_marks && typeof curMonth.meta.card_copied_marks === 'object')
      ? curMonth.meta.card_copied_marks
      : {};
    const out = {};
    const keys = new Set([...Object.keys(cloudMap), ...Object.keys(localMap)]);
    for (const k of keys) {
      const lc = localMap[k];
      const cc = cloudMap[k];
      if (lc && cc) {
        const lt = Date.parse(lc.updated_at || lc.copied_at || '') || 0;
        const ct = Date.parse(cc.updated_at || cc.copied_at || '') || 0;
        out[k] = lt >= ct ? lc : cc;
      } else {
        out[k] = lc || cc;
      }
    }
    return out;
  }

  function computeTeacherCardCopySig(curMonth, tObj) {
    const tName = String(tObj?.teacher || '').trim();
    const buckets = tObj?.buckets && typeof tObj.buckets === 'object'
      ? Object.entries(tObj.buckets)
          .filter(([, v]) => num(v) > 0)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([k, v]) => `${k}:${fmtHours(v)}`)
          .join(',')
      : '';
    const editedFile = (Array.isArray(curMonth?.files) ? curMonth.files : []).find(f =>
      f && f.kind === 'image'
      && (f.variant === 'edited' || /\/edited-/.test(String(f.path || '')) || /（编辑版）/.test(String(f.name || '')))
      && (f.teacher === tName || String(f.name || '').startsWith(`${tName}【`) || String(f.name || '').startsWith(`${tName}[`))
    );
    const editedTag = editedFile ? String(editedFile.sha256 || editedFile.path || '') : '';
    return `${curMonth?.year_month || ''}|${tName}|${fmtHours(tObj?.total)}|${buckets}|${editedTag}`;
  }

  function getTeacherCardCopyState(curMonth, tObj) {
    const tName = String(tObj?.teacher || '').trim();
    if (!tName || !curMonth) return {status: 'uncopied', sig: '', copiedAt: ''};
    const sig = computeTeacherCardCopySig(curMonth, tObj);
    const entry = getMergedMonthCopiedMap(curMonth)[tName];
    if (!entry || entry.unmarked) return {status: 'uncopied', sig, copiedAt: ''};
    if (entry.sig === sig) return {status: 'copied', sig, copiedAt: String(entry.copied_at || '')};
    return {status: 'stale', sig, copiedAt: String(entry.copied_at || '')};
  }

  function setTeacherCardCopiedMark(curMonth, tName, entryOrNull, {skipCloud = false} = {}) {
    const ym = String(curMonth?.year_month || '').trim();
    const teacher = String(tName || '').trim();
    if (!ym || !teacher) return;
    if (!cardCopiedMarks[ym] || typeof cardCopiedMarks[ym] !== 'object') cardCopiedMarks[ym] = {};
    const nowIso = new Date().toISOString();
    const nextEntry = entryOrNull
      ? {...entryOrNull, updated_at: nowIso}
      : {unmarked: true, updated_at: nowIso};
    cardCopiedMarks[ym][teacher] = nextEntry;
    persistLocalCardCopiedMarks();
    if (curMonth?.meta && typeof curMonth.meta === 'object') {
      const prevMarks = (curMonth.meta.card_copied_marks && typeof curMonth.meta.card_copied_marks === 'object')
        ? curMonth.meta.card_copied_marks
        : {};
      curMonth.meta.card_copied_marks = {...prevMarks, [teacher]: nextEntry};
      const c = client();
      if (!skipCloud && c && !(sheetDraft && sheetDraft.yearMonth === ym && sheetDraft.dirty)) {
        void Promise.resolve(
          c.from('wayon_billing_months')
            .update({meta: curMonth.meta})
            .eq('year_month', ym)
        ).catch(() => {});
      }
    }
  }

  function resetMonthCardCopiedMarks(curMonth, teacherNames, {skipCloud = false} = {}) {
    const ym = String(curMonth?.year_month || '').trim();
    if (!ym) return;
    const nowIso = new Date().toISOString();
    if (!cardCopiedMarks[ym] || typeof cardCopiedMarks[ym] !== 'object') cardCopiedMarks[ym] = {};
    const nextCloud = (curMonth?.meta?.card_copied_marks && typeof curMonth.meta.card_copied_marks === 'object')
      ? {...curMonth.meta.card_copied_marks}
      : {};
    for (const raw of (teacherNames || [])) {
      const t = String(raw || '').trim();
      if (!t) continue;
      const tomb = {unmarked: true, updated_at: nowIso};
      cardCopiedMarks[ym][t] = tomb;
      nextCloud[t] = tomb;
    }
    persistLocalCardCopiedMarks();
    if (curMonth?.meta && typeof curMonth.meta === 'object') {
      curMonth.meta.card_copied_marks = nextCloud;
      const c = client();
      if (!skipCloud && c && !(sheetDraft && sheetDraft.yearMonth === ym && sheetDraft.dirty)) {
        void Promise.resolve(
          c.from('wayon_billing_months')
            .update({meta: curMonth.meta})
            .eq('year_month', ym)
        ).catch(() => {});
      }
    }
  }

  async function buildTeacherCardPngBlob({curMonth, tObj, records, isForecast = false, sheetDirty = false} = {}) {
    const tName = String(typeof tObj === 'object' ? tObj?.teacher : tObj).trim();
    const cardMonth = formatCardMonthLabel(curMonth?.year_month) || String(curMonth?.year_month || '').trim();
    if (!sheetDirty && typeof globalThis.fetch === 'function' && Array.isArray(curMonth?.files)) {
      const matchTeacherImg = f => {
        if (!f || f.kind !== 'image') return false;
        if (f.teacher && String(f.teacher).trim() === tName) return true;
        const nm = String(f.name || '').trim();
        return nm.startsWith(`${tName}【`) || nm.startsWith(`${tName}[`) || nm === `${tName}.png`;
      };
      const isEditedImg = f => f.variant === 'edited' || /\/edited-/.test(String(f.path || '')) || /（编辑版）/.test(String(f.name || ''));
      const editedMatch = curMonth.files.find(f => matchTeacherImg(f) && isEditedImg(f));
      const origMatch = !isForecast ? curMonth.files.find(f => matchTeacherImg(f) && !isEditedImg(f)) : null;
      const targetFile = editedMatch || origMatch;
      if (targetFile) {
        try {
          const u = await getSignedUrl(targetFile.path);
          if (u) {
            const resp = await globalThis.fetch(u);
            if (resp && resp.ok) {
              const buf = typeof resp.arrayBuffer === 'function'
                ? await resp.arrayBuffer()
                : await (await resp.blob()).arrayBuffer();
              if (buf && buf.byteLength > 0) {
                if (typeof globalThis.Blob === 'function') {
                  return new globalThis.Blob([new Uint8Array(buf)], {type: 'image/png'});
                }
                return {size: buf.byteLength, type: 'image/png', async arrayBuffer() { return buf; }};
              }
            }
          }
        } catch {}
      }
    }
    const hasRecords = Array.isArray(records) && records.length > 0;
    const calc = hasRecords
      ? buildTeacherCardRows(records, tName)
      : buildFallbackRowsFromTeacherSummary(tObj);
    const cardRows = calc.rows.length
      ? calc.rows
      : buildFallbackRowsFromTeacherSummary(tObj).rows;
    await ensureWayonCardLogo();
    const cvs = make('canvas');
    renderTeacherCardCanvas(cvs, {
      teacher: tName,
      monthLabel: cardMonth,
      eyebrow: '课时核对',
      rows: cardRows,
      note: calc.hasOver4Warning
        ? '注意：含超过 4 人班课，请核对后再发\n如有出入请联系 Leo 核对'
        : '如有出入请联系 Leo 核对',
    });
    const rawBlob = await canvasToPngBlob(cvs);
    if (rawBlob && rawBlob.type === 'image/png' && typeof globalThis.Blob === 'function' && rawBlob instanceof globalThis.Blob) {
      return rawBlob;
    }
    const buf = typeof rawBlob?.arrayBuffer === 'function'
      ? await rawBlob.arrayBuffer()
      : new Uint8Array([137, 80, 78, 71]).buffer;
    if (typeof globalThis.Blob === 'function') {
      return new globalThis.Blob([new Uint8Array(buf)], {type: 'image/png'});
    }
    return {size: buf.byteLength, type: 'image/png', async arrayBuffer() { return buf; }};
  }

  async function writePngBlobToClipboard(blobFactory) {
    const clip = globalThis.navigator?.clipboard;
    const ItemCtor = globalThis.ClipboardItem;
    if (!clip || typeof clip.write !== 'function' || typeof ItemCtor !== 'function') {
      throw new Error('当前浏览器不支持直接复制图片到剪贴板，请使用 Chrome / Safari / Edge 桌面版，或点击「🎨 核对卡」导出');
    }
    const blobPromise = Promise.resolve().then(blobFactory);
    try {
      // Synchronously pass Promise<Blob> to ClipboardItem on click gesture (required by Safari/WebKit).
      const item = new ItemCtor({'image/png': blobPromise});
      await clip.write([item]);
      return;
    } catch (err) {
      if (err instanceof TypeError || String(err?.name || '') === 'TypeError') {
        const resolvedBlob = await blobPromise;
        const fallbackItem = new ItemCtor({'image/png': resolvedBlob});
        await clip.write([fallbackItem]);
        return;
      }
      throw err;
    }
  }

  function openTeacherCardEditor(curMonth, teacherName) {
    const dlg = prepareModal('closerequest');
    dlg.classList.add('ldg-card-editor');
    const records = (sheetDraft && sheetDraft.yearMonth === curMonth.year_month)
      ? sheetDraft.records
      : cloneSheetRecords(curMonth.meta?.records);
    const initialTeacher = String(teacherName || '').trim()
      || String(curMonth.meta?.teachers?.[0] || records[0]?.teacher || '').trim();
    const monthLabelDefault = formatCardMonthLabel(curMonth.year_month);
    const computedInit = buildTeacherCardRows(records, initialTeacher);

    const state = {
      teacher: initialTeacher,
      monthLabel: monthLabelDefault,
      eyebrow: '课时核对',
      rows: computedInit.rows.length ? computedInit.rows.map(r => ({...r})) : [{label: '1 对 1 课时', hours: 0}],
      note: computedInit.hasOver4Warning ? '注意：含超过 4 人班课，请核对后再发\n如有出入请联系 Leo 核对' : '如有出入请联系 Leo 核对',
    };

    const form = make('form', 'ldg-dialog-body');
    form.noValidate = true;
    let busy = false;
    const {head, h} = makeDialogHeader(`核对卡编辑器 · ${state.teacher || '自定义'}`, () => { if (!busy) dlg.close(); });

    const grid = make('div', 'ldg-ce-grid');
    const left = make('div', 'ldg-ce-form');
    const right = make('div', 'ldg-ce-preview');

    const canvas = make('canvas');
    canvas.id = 'ldg-ce-canvas';
    canvas.setAttribute('aria-label', '老师课时核对卡高清预览');
    const totPill = make('span', 'ldg-sub', '');
    right.append(canvas, totPill);

    const redrawCanvas = () => {
      const res = renderTeacherCardCanvas(canvas, state);
      h.textContent = `核对卡编辑器 · ${state.teacher || '自定义'}`;
      totPill.textContent = `3x 超清 PNG · 合计 ${res.total.toFixed(1)} 课时`;
    };
    void ensureWayonCardLogo().then(() => { if (dlg.open) redrawCanvas(); });

    const gMeta = make('div', 'ldg-field-grid');
    const fT = make('div', 'ldg-field'), iT = make('input');
    iT.id = 'ldg-ce-teacher'; iT.value = state.teacher; iT.placeholder = '老师姓名'; iT.setAttribute('autofocus', '');
    iT.addEventListener('input', () => { state.teacher = iT.value.trim(); redrawCanvas(); });
    fT.append(make('label', '', '老师姓名'), iT);

    const fM = make('div', 'ldg-field'), iM = make('input');
    iM.id = 'ldg-ce-month'; iM.value = state.monthLabel; iM.placeholder = '例：26年10月';
    iM.addEventListener('input', () => { state.monthLabel = iM.value.trim(); redrawCanvas(); });
    fM.append(make('label', '', '月份胶囊'), iM);
    gMeta.append(fT, fM);

    const rowsHeader = make('div', 'ldg-head');
    rowsHeader.append(make('span', 'ldg-sub', '课型与课时明细行'));
    const rowBtns = make('div', 'ldg-head-actions');
    const recalcBtn = makeIconBtn({
      kind: 'sync',
      label: '从在线表重算',
      title: '从在线表重算',
      cls: 'sm',
      onClick: () => {
        const latest = (sheetDraft && sheetDraft.yearMonth === curMonth.year_month)
          ? sheetDraft.records
          : cloneSheetRecords(curMonth.meta?.records);
        const calc = buildTeacherCardRows(latest, state.teacher);
        state.rows = calc.rows.length ? calc.rows.map(r => ({...r})) : [{label: '1 对 1 课时', hours: 0}];
        paintRows();
        redrawCanvas();
      },
    });
    const addRowBtn = makeIconBtn({
      kind: 'plus',
      label: '加一行',
      title: '加一行',
      cls: 'sm',
      id: 'ldg-ce-add-row',
      onClick: () => {
        state.rows.push({label: '1 对 1 课时', hours: 0});
        paintRows();
        redrawCanvas();
      },
    });
    rowBtns.append(recalcBtn, addRowBtn);
    rowsHeader.append(rowBtns);

    const rowsBox = make('div', 'ldg-ce-rows');
    function paintRows() {
      rowsBox.textContent = '';
      state.rows.forEach((row, idx) => {
        const line = make('div', 'ldg-ce-row');
        const iLbl = make('input');
        iLbl.value = row.label;
        iLbl.placeholder = '例：1 对 1 课时';
        iLbl.setAttribute('aria-label', `第 ${idx + 1} 行课型`);
        iLbl.addEventListener('input', () => { row.label = iLbl.value; redrawCanvas(); });

        const iHrs = make('input', 'num');
        iHrs.type = 'number';
        iHrs.min = '0';
        iHrs.step = '0.5';
        iHrs.value = String(row.hours);
        iHrs.setAttribute('aria-label', `第 ${idx + 1} 行课时`);
        iHrs.addEventListener('input', () => { row.hours = Math.max(0, num(iHrs.value)); redrawCanvas(); });

        const delBtn = makeIconBtn({
          kind: 'trash',
          label: `删除第 ${idx + 1} 行`,
          title: '删除行',
          cls: 'sm ghost danger',
          onClick: () => {
            state.rows.splice(idx, 1);
            paintRows();
            redrawCanvas();
          },
        });
        line.append(iLbl, iHrs, delBtn);
        rowsBox.append(line);
      });
    }

    const fNote = make('div', 'ldg-field'), iNote = make('textarea');
    iNote.id = 'ldg-ce-note';
    iNote.rows = 2;
    iNote.value = state.note;
    iNote.addEventListener('input', () => { state.note = iNote.value; redrawCanvas(); });
    fNote.append(make('label', '', '底部备注'), iNote);

    const errEl = make('p', 'ldg-form-err', '');
    errEl.setAttribute('role', 'alert');

    left.append(gMeta, rowsHeader, rowsBox, fNote, errEl);
    grid.append(left, right);

    const foot = make('div', 'ldg-dialog-foot');
    const cancel = makeDialogBtn('', '取消');
    cancel.onclick = () => { if (!busy) dlg.close(); };

    const getEditedFilename = () => {
      const t = state.teacher || '老师';
      const m = state.monthLabel || formatCardMonthLabel(curMonth.year_month);
      return `${t}【${m}】课时核对（编辑版）.png`;
    };

    const deskBtn = makeIconBtn({
      kind: 'download',
      label: '存到桌面',
      title: '存到桌面',
      id: 'ldg-ce-desktop-btn',
      onClick: async () => {
        if (busy) return;
        errEl.textContent = '';
        busy = true;
        deskBtn.disabled = true;
        try {
          redrawCanvas();
          const blob = await canvasToPngBlob(canvas);
          const res = await saveBlobToDesktop(blob, getEditedFilename(), 'image/png');
          if (!res.cancelled) showActionInfo(`已导出「${getEditedFilename()}」`);
        } catch (err) {
          errEl.textContent = '导出失败：' + String(err?.message || err || '请稍后重试');
        } finally {
          busy = false;
          deskBtn.disabled = false;
        }
      },
    });

    const saveBtn = makeDialogBtn('primary', '保存', 'submit');
    saveBtn.id = 'ldg-ce-save-btn';
    foot.append(cancel, deskBtn, saveBtn);
    form.append(head, grid, foot);

    form.onsubmit = async e => {
      e.preventDefault();
      if (busy) return;
      errEl.textContent = '';
      if (!state.teacher) { errEl.textContent = '请填写老师姓名'; iT.focus?.(); return; }
      const validRows = state.rows.filter(r => String(r.label || '').trim() && num(r.hours) > 0);
      if (!validRows.length) { errEl.textContent = '请至少保留一行课时大于 0 的记录'; return; }
      const c = client();
      if (!c) { errEl.textContent = '尚未登录云端，请先登录后重试'; return; }
      busy = true;
      saveBtn.disabled = true;
      deskBtn.disabled = true;
      cancel.disabled = true;
      setDialogBtnLabel(saveBtn, '保存中…');
      try {
        redrawCanvas();
        const blob = await canvasToPngBlob(canvas);
        const buf = typeof blob.arrayBuffer === 'function' ? await blob.arrayBuffer() : new Uint8Array(0).buffer;
        const sha = await sha256Hex(buf);
        const teacherHash = (await sha256Hex(new TextEncoder().encode(state.teacher).buffer)).slice(0, 8);
        const storagePath = `${curMonth.year_month}/edited-${teacherHash}-${Date.now()}.png`;
        const upRes = await c.storage.from('wayon-billing').upload(storagePath, blob, {
          upsert: true,
          contentType: 'image/png',
        });
        if (upRes?.error) throw upRes.error;
        const fname = getEditedFilename();
        const nextFiles = Array.isArray(curMonth.files) ? curMonth.files.map(x => ({...x})) : [];
        const entry = {
          name: fname,
          path: storagePath,
          sha256: sha,
          kind: 'image',
          variant: 'edited',
          teacher: state.teacher,
          size: blob.size || buf.byteLength || 0,
          is_master: false,
        };
        const existingEditedIdx = nextFiles.findIndex(x => x.name === fname && (x.variant === 'edited' || /\/edited-/.test(String(x.path || ''))));
        if (existingEditedIdx >= 0) nextFiles[existingEditedIdx] = {...nextFiles[existingEditedIdx], ...entry};
        else nextFiles.push(entry);
        signedUrls.delete(storagePath);
        const updRes = await c.from('wayon_billing_months')
          .update({files: nextFiles, verified_at: new Date().toISOString()})
          .eq('year_month', curMonth.year_month);
        if (updRes?.error) throw updRes.error;
        curMonth.files = nextFiles;
        dlg.close();
        showActionInfo(`已保存核对卡编辑版「${fname}」（原版保持不变）`);
        render();
      } catch (err) {
        errEl.textContent = '保存失败：' + String(err?.message || err || '请稍后重试');
      } finally {
        busy = false;
        saveBtn.disabled = false;
        deskBtn.disabled = false;
        cancel.disabled = false;
        setDialogBtnLabel(saveBtn, '保存');
      }
    };

    paintRows();
    redrawCanvas();
    dlg.append(form);
    dlg.showModal();
  }

  function openImageLightbox(fileObj) {
    const dlg = prepareModal('any');
    dlg.classList.add('ldg-lightbox');
    const body = make('div', 'ldg-dialog-body');
    const {head, closeBtn} = makeDialogHeader(fileObj.name || '老师核对卡预览', () => dlg.close('close'));
    closeBtn.setAttribute('autofocus', '');

    const stage = make('div', 'ldg-lightbox-stage');
    const status = make('span', 'ldg-sub', '加载中…');
    const img = make('img');
    img.alt = fileObj.name || '老师核对卡';
    img.hidden = true;
    stage.append(status, img);

    const foot = make('div', 'ldg-dialog-foot');
    const openBtn = makeIconBtn({
      kind: 'external',
      label: '新标签打开',
      title: '新标签打开',
      onClick: async () => {
        if (openBtn.disabled) return;
        openBtn.disabled = true;
        try {
          const u = await getSignedUrl(fileObj.path);
          if (!u) throw new Error('获取签名图片链接失败');
          globalThis.open?.(u, '_blank', 'noopener,noreferrer');
        } catch (err) {
          showActionError('打开原图失败：' + String(err?.message || err || '请稍后重试'));
        } finally {
          openBtn.disabled = false;
        }
      },
    });
    const dlBtn = makeIconBtn({
      kind: 'download',
      label: '存到桌面',
      title: '存到桌面',
      cls: 'ink',
      onClick: () => void saveFileToDesktop(fileObj, dlBtn),
    });
    foot.append(openBtn, dlBtn);
    body.append(head, stage, foot);
    dlg.append(body);
    dlg.addEventListener('close', () => { dlg.returnValue = ''; }, {once: true});
    dlg.showModal();

    void getSignedUrl(fileObj.path).then(u => {
      if (!dlg.open) return;
      if (!u) {
        status.textContent = '无法获取图片链接，请稍后重试。';
        return;
      }
      img.src = u;
      img.hidden = false;
      status.hidden = true;
    }).catch(() => {
      if (dlg.open) status.textContent = '加载原图失败，请稍后重试。';
    });
  }

  function openBillingUploadDialog(curMonth) {
    const dlg = prepareModal('closerequest');
    const form = make('form', 'ldg-dialog-body');
    form.noValidate = true;
    let uploading = false;
    const {head} = makeDialogHeader(`补传/替换附件 · ${curMonth.title || curMonth.year_month}`, () => { if (!uploading) dlg.close(); });
    const desc = make('p', '', '上传至私有云端，同名文件自动替换。');
    desc.style.margin = '0'; desc.style.fontSize = '13px'; desc.style.color = 'var(--fg-secondary)';

    const fFile = make('div', 'ldg-field');
    const lbl = make('label', '', '选择文件（支持多选，单个不超过 20 MB）');
    lbl.setAttribute('for', 'ldg-upload-input');
    const inp = make('input');
    inp.id = 'ldg-upload-input';
    inp.type = 'file';
    inp.multiple = true;
    inp.accept = '.xlsx,.xls,.png,.jpg,.jpeg,.webp,.pdf';
    inp.setAttribute('autofocus', '');
    fFile.append(lbl, inp);

    const errEl = make('p', 'ldg-form-err', '');
    errEl.setAttribute('role', 'alert');
    const foot = make('div', 'ldg-dialog-foot');
    const cancel = makeDialogBtn('', '取消');
    cancel.onclick = () => { if (!uploading) dlg.close(); };
    const submit = makeDialogBtn('primary', '上传', 'submit');
    foot.append(cancel, submit);
    form.append(head, desc, fFile, errEl, foot);

    form.onsubmit = async e => {
      e.preventDefault();
      if (uploading) return;
      errEl.textContent = '';
      const picked = [...(inp.files || [])];
      if (!picked.length) { errEl.textContent = '请先选择至少一个文件'; inp.focus?.(); return; }
      const maxBytes = 20 * 1024 * 1024;
      for (const f of picked) {
        if (f.size <= 0 || f.size > maxBytes) {
          errEl.textContent = `文件「${f.name}」大小超出限制（需在 1 B 至 20 MB 之间）`;
          return;
        }
      }
      const c = client();
      if (!c) { errEl.textContent = '尚未登录云端，请先登录后重试'; return; }
      uploading = true;
      submit.disabled = true;
      cancel.disabled = true;
      setDialogBtnLabel(submit, '上传中…');
      try {
        const nextFiles = Array.isArray(curMonth.files) ? curMonth.files.map(x => ({...x})) : [];
        for (const f of picked) {
          const buf = typeof f.arrayBuffer === 'function' ? await f.arrayBuffer() : new Uint8Array(0).buffer;
          const sha = await sha256Hex(buf);
          const extMatch = String(f.name || '').match(/(\.[a-z0-9]{1,8})$/i);
          const ext = extMatch ? extMatch[1].toLowerCase() : '.bin';
          const storagePath = `${curMonth.year_month}/${sha.slice(0, 12)}${ext}`;
          const upRes = await c.storage.from('wayon-billing').upload(storagePath, f, {
            upsert: true,
            contentType: f.type || undefined,
          });
          if (upRes?.error) throw upRes.error;
          const isImg = /\.(png|jpe?g|webp)$/i.test(ext);
          const entry = {
            name: f.name,
            path: storagePath,
            sha256: sha,
            kind: isImg ? 'image' : 'file',
            size: f.size,
            is_master: false,
          };
          const idx = nextFiles.findIndex(x => x.name === f.name);
          if (idx >= 0) nextFiles[idx] = {...nextFiles[idx], ...entry};
          else nextFiles.push(entry);
          signedUrls.delete(storagePath);
        }
        const updRes = await c.from('wayon_billing_months')
          .update({files: nextFiles, verified_at: new Date().toISOString()})
          .eq('year_month', curMonth.year_month);
        if (updRes?.error) throw updRes.error;
        dlg.close();
        showActionInfo(`已上传 ${picked.length} 个文件到「${curMonth.title || curMonth.year_month}」`);
        await loadAcademic({force: true});
      } catch (err) {
        errEl.textContent = '上传失败：' + String(err?.message || err || '请稍后重试');
      } finally {
        uploading = false;
        submit.disabled = false;
        cancel.disabled = false;
        setDialogBtnLabel(submit, '上传');
      }
    };
    dlg.append(form);
    dlg.showModal();
  }

  const WEEKDAY_NAMES = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

  function deriveWeekday(dateStr) {
    const s = String(dateStr || '').trim();
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return '';
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return '';
    return WEEKDAY_NAMES[dt.getUTCDay()] || '';
  }

  function normalizeSheetRow(raw, rid) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const verifiedZero = Boolean(r.attendance_verified && Math.round(num(r.count)) === 0);
    const cntVal = verifiedZero ? 0 : Math.max(1, Math.round(num(r.count ?? 1)));
    const hrsVal = Math.max(0, Math.round(num(r.hours ?? 0) * 100) / 100);
    const out = {
      _rid: rid || ('r' + (sheetRidSeq++)),
      date: String(r.date ?? '').trim(),
      weekday: String(r.weekday ?? '').trim(),
      time: String(r.time ?? '').trim(),
      teacher: String(r.teacher ?? '').trim(),
      student: String(r.student ?? '').trim(),
      subject: String(r.subject ?? '').trim(),
      kind: String(r.kind ?? '').trim(),
      count: cntVal,
      hours: hrsVal,
      location: String(r.location ?? '').trim(),
      note: String(r.note ?? '').trim(),
      phase: r.phase === 'done' || r.phase === 'upcoming' ? r.phase : '',
    };
    if (r.slot_key) out.slot_key = String(r.slot_key).trim();
    if (r.scheduled_student) out.scheduled_student = String(r.scheduled_student).trim();
    if (r.scheduled_count != null) out.scheduled_count = Math.max(1, Math.round(num(r.scheduled_count) || 1));
    if (Array.isArray(r.present_students)) out.present_students = r.present_students.map(x => String(x || '').trim()).filter(Boolean);
    if (Array.isArray(r.absent_students)) out.absent_students = r.absent_students.map(x => String(x || '').trim()).filter(Boolean);
    if (r.attendance_verified) out.attendance_verified = true;
    if (r.original_hours != null && num(r.original_hours) > 0) out.original_hours = Math.round(num(r.original_hours) * 100) / 100;
    return out;
  }

  function cloneSheetRecords(records) {
    if (!Array.isArray(records)) return [];
    return records.map(r => normalizeSheetRow(r, r && r._rid ? r._rid : undefined));
  }

  function stripSheetRecords(records) {
    return (records || []).map(r => {
      const verifiedZero = Boolean(r.attendance_verified && Math.round(num(r.count)) === 0);
      const out = {
        date: String(r.date ?? '').trim(),
        weekday: String(r.weekday ?? '').trim(),
        time: String(r.time ?? '').trim(),
        teacher: String(r.teacher ?? '').trim(),
        kind: String(r.kind ?? '').trim(),
        subject: String(r.subject ?? '').trim(),
        student: String(r.student ?? '').trim(),
        location: String(r.location ?? '').trim(),
        count: verifiedZero ? 0 : Math.max(1, Math.round(num(r.count ?? 1))),
        hours: Math.max(0, Math.round(num(r.hours ?? 0) * 100) / 100),
        note: String(r.note ?? '').trim(),
      };
      if (r.phase === 'done' || r.phase === 'upcoming') out.phase = r.phase;
      if (r.slot_key) out.slot_key = String(r.slot_key).trim();
      if (r.scheduled_student) out.scheduled_student = String(r.scheduled_student).trim();
      if (r.scheduled_count != null) out.scheduled_count = Math.max(1, Math.round(num(r.scheduled_count) || 1));
      if (Array.isArray(r.present_students)) out.present_students = [...r.present_students];
      if (Array.isArray(r.absent_students)) out.absent_students = [...r.absent_students];
      if (r.attendance_verified) out.attendance_verified = true;
      if (r.original_hours != null && num(r.original_hours) > 0) out.original_hours = Math.round(num(r.original_hours) * 100) / 100;
      return out;
    });
  }

  function recomputeBillingBreakdown(records, {yearMonth = ''} = {}) {
    const tMap = new Map();
    const sMap = new Map();
    let totalHours = 0;
    let validRows = 0;
    let completedRows = 0;
    let completedHours = 0;
    let upcomingRows = 0;
    let upcomingHours = 0;
    const validList = [];
    const doneList = [];
    for (const r of (records || [])) {
      const teacher = String(r.teacher || '').trim();
      const hrs = Math.max(0, Math.round(num(r.hours) * 100) / 100);
      if (!teacher || hrs <= 0) continue;
      validRows += 1;
      totalHours = Math.round((totalHours + hrs) * 100) / 100;
      const isDone = r.phase === 'done';
      const isUpcoming = r.phase === 'upcoming';
      validList.push(r);
      if (isDone) {
        completedRows += 1;
        completedHours = Math.round((completedHours + hrs) * 100) / 100;
        doneList.push(r);
      } else if (isUpcoming) {
        upcomingRows += 1;
        upcomingHours = Math.round((upcomingHours + hrs) * 100) / 100;
      }
      const cnt = Math.max(1, Math.round(num(r.count || 1)));
      let te = tMap.get(teacher);
      if (!te) {
        te = {teacher, total: 0, classes: 0, done_hours: 0, upcoming_hours: 0, done_classes: 0, upcoming_classes: 0, buckets: {}};
        tMap.set(teacher, te);
      }
      te.total = Math.round((te.total + hrs) * 100) / 100;
      te.classes += 1;
      if (isDone) {
        te.done_hours = Math.round((te.done_hours + hrs) * 100) / 100;
        te.done_classes += 1;
      } else if (isUpcoming) {
        te.upcoming_hours = Math.round((te.upcoming_hours + hrs) * 100) / 100;
        te.upcoming_classes += 1;
      }
      const bkey = SPLIT_TEACHERS.has(teacher) ? `1对${cnt}` : (cnt === 1 ? '1对1' : '1对多');
      te.buckets[bkey] = Math.round((num(te.buckets[bkey]) + hrs) * 100) / 100;

      const st = String(r.student || '').trim() || '未注明';
      let se = sMap.get(st);
      if (!se) { se = {student: st, hours: 0, done_hours: 0, upcoming_hours: 0, classes: 0, teachers: new Set()}; sMap.set(st, se); }
      se.hours = Math.round((se.hours + hrs) * 100) / 100;
      if (isDone) se.done_hours = Math.round((se.done_hours + hrs) * 100) / 100;
      else if (isUpcoming) se.upcoming_hours = Math.round((se.upcoming_hours + hrs) * 100) / 100;
      se.classes += 1;
      se.teachers.add(teacher);
    }
    const teacher_breakdown = [...tMap.values()].sort((a, b) => (b.total - a.total) || SHEET_COLLATOR.compare(a.teacher, b.teacher));
    const student_breakdown = [...sMap.values()]
      .map(v => ({student: v.student, hours: v.hours, done_hours: v.done_hours, upcoming_hours: v.upcoming_hours, classes: v.classes, teachers: [...v.teachers].sort((a, b) => SHEET_COLLATOR.compare(a, b))}))
      .sort((a, b) => (b.hours - a.hours) || SHEET_COLLATOR.compare(a.student, b.student));
    const out = {
      rows: validRows,
      hours: totalHours,
      completed_rows: completedRows,
      completed_hours: completedHours,
      upcoming_rows: upcomingRows,
      upcoming_hours: upcomingHours,
      teachers: teacher_breakdown.map(t => t.teacher),
      teacher_breakdown,
      student_breakdown,
    };
    if (yearMonth) {
      out.commission = computeCommissionFromRecords(validList, yearMonth);
      out.completed_commission = computeCommissionFromRecords(doneList, yearMonth);
    }
    return out;
  }

  function makeUiIcon(kind) {
    const NS = 'http://www.w3.org/2000/svg';
    const mkSvg = (tag, attrs) => {
      const el = typeof document.createElementNS === 'function'
        ? document.createElementNS(NS, tag)
        : document.createElement(tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
      return el;
    };
    const svg = mkSvg('svg', {
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': ICON_STROKE_W,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    });
    if (kind === 'sync') {
      svg.append(
        mkSvg('path', {d: 'M21 12a9 9 0 0 0-15-6L3 9'}),
        mkSvg('path', {d: 'M3 3v6h6'}),
        mkSvg('path', {d: 'M3 12a9 9 0 0 0 15 6l3-3'}),
        mkSvg('path', {d: 'M21 21v-6h-6'})
      );
    } else if (kind === 'refresh') {
      svg.append(
        mkSvg('circle', {cx: '12', cy: '12', r: '8', class: 'ldg-duotone-fill'}),
        mkSvg('path', {d: 'M21 12a9 9 0 1 1-3-7L21 8'}),
        mkSvg('path', {d: 'M21 3v5h-5'})
      );
    } else if (kind === 'copy') {
      svg.append(
        mkSvg('rect', {x: '9', y: '9', width: '12', height: '12', rx: '2', class: 'ldg-duotone-fill'}),
        mkSvg('rect', {x: '9', y: '9', width: '12', height: '12', rx: '2'}),
        mkSvg('path', {d: 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'})
      );
    } else if (kind === 'check') {
      svg.append(mkSvg('path', {d: 'M20 6 9 17l-5-5'}));
    } else if (kind === 'download') {
      svg.append(
        mkSvg('rect', {x: '4', y: '16', width: '16', height: '5', rx: '2', class: 'ldg-duotone-fill'}),
        mkSvg('path', {d: 'M12 3v12'}),
        mkSvg('path', {d: 'M7 10l5 5 5-5'}),
        mkSvg('path', {d: 'M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2'})
      );
    } else if (kind === 'upload') {
      svg.append(
        mkSvg('path', {d: 'M12 15V3'}),
        mkSvg('path', {d: 'M7 8l5-5 5 5'}),
        mkSvg('path', {d: 'M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2'})
      );
    } else if (kind === 'edit') {
      svg.append(
        mkSvg('rect', {x: '3', y: '3', width: '15', height: '18', rx: '2', class: 'ldg-duotone-fill'}),
        mkSvg('path', {d: 'M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7'}),
        mkSvg('path', {d: 'M18 3a2 2 0 0 1 3 3l-9 9-4 1 1-4 9-9Z'})
      );
    } else if (kind === 'sheet') {
      svg.append(
        mkSvg('rect', {x: '3', y: '3', width: '18', height: '6', rx: '2', class: 'ldg-duotone-fill'}),
        mkSvg('rect', {x: '3', y: '3', width: '18', height: '18', rx: '2'}),
        mkSvg('path', {d: 'M3 9h18'}),
        mkSvg('path', {d: 'M3 15h18'}),
        mkSvg('path', {d: 'M9 3v18'})
      );
    } else if (kind === 'undo') {
      svg.append(
        mkSvg('path', {d: 'M3 7v6h6'}),
        mkSvg('path', {d: 'M21 17a9 9 0 0 0-15-6L3 13'})
      );
    } else if (kind === 'redo') {
      svg.append(
        mkSvg('path', {d: 'M21 7v6h-6'}),
        mkSvg('path', {d: 'M3 17a9 9 0 0 1 15-6l3 2'})
      );
    } else if (kind === 'plus') {
      svg.append(
        mkSvg('path', {d: 'M12 5v14'}),
        mkSvg('path', {d: 'M5 12h14'})
      );
    } else if (kind === 'close') {
      svg.append(
        mkSvg('path', {d: 'M18 6 6 18'}),
        mkSvg('path', {d: 'M6 6l12 12'})
      );
    } else if (kind === 'chevronDown') {
      svg.append(mkSvg('path', {d: 'M6 9l6 6 6-6'}));
    } else if (kind === 'trash') {
      svg.append(
        mkSvg('path', {d: 'M3 6h18'}),
        mkSvg('path', {d: 'M8 6V4h8v2'}),
        mkSvg('path', {d: 'M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14'}),
        mkSvg('path', {d: 'M10 11v6'}),
        mkSvg('path', {d: 'M14 11v6'})
      );
    } else if (kind === 'save') {
      svg.append(
        mkSvg('path', {d: 'M5 4h11l4 4v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z'}),
        mkSvg('path', {d: 'M8 4v5h7V4'}),
        mkSvg('path', {d: 'M8 21v-7h8v7'})
      );
    } else if (kind === 'zoom') {
      svg.append(
        mkSvg('circle', {cx: '11', cy: '11', r: '7'}),
        mkSvg('path', {d: 'M21 21l-4-4'}),
        mkSvg('path', {d: 'M11 8v6'}),
        mkSvg('path', {d: 'M8 11h6'})
      );
    } else if (kind === 'folderDown') {
      svg.append(
        mkSvg('path', {d: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z'}),
        mkSvg('path', {d: 'M12 11v6'}),
        mkSvg('path', {d: 'M9 14l3 3 3-3'})
      );
    } else if (kind === 'card') {
      svg.append(
        mkSvg('rect', {x: '3', y: '5', width: '18', height: '14', rx: '2', class: 'ldg-duotone-fill'}),
        mkSvg('rect', {x: '3', y: '5', width: '18', height: '14', rx: '2'}),
        mkSvg('path', {d: 'M7 10h6'}),
        mkSvg('path', {d: 'M7 14h4'}),
        mkSvg('path', {d: 'M16 10h1'}),
        mkSvg('path', {d: 'M16 14h1'})
      );
    } else if (kind === 'xlsx') {
      svg.append(
        mkSvg('path', {d: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z', class: 'ldg-duotone-fill'}),
        mkSvg('path', {d: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z'}),
        mkSvg('path', {d: 'M14 3v6h6'}),
        mkSvg('path', {d: 'M8 13h8'}),
        mkSvg('path', {d: 'M8 17h8'}),
        mkSvg('path', {d: 'M12 13v4'})
      );
    } else if (kind === 'csv') {
      svg.append(
        mkSvg('path', {d: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z', class: 'ldg-duotone-fill'}),
        mkSvg('path', {d: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z'}),
        mkSvg('path', {d: 'M14 3v6h6'}),
        mkSvg('path', {d: 'M12 12v6'}),
        mkSvg('path', {d: 'M9 15l3 3 3-3'})
      );
    } else if (kind === 'filterOff') {
      svg.append(
        mkSvg('path', {d: 'M4 5h16l-6 7v6l-4 2v-8L4 5Z', class: 'ldg-duotone-fill'}),
        mkSvg('path', {d: 'M4 5h16l-6 7v6l-4 2v-8L4 5Z'}),
        mkSvg('path', {d: 'M16 16l4 4'}),
        mkSvg('path', {d: 'M20 16l-4 4'})
      );
    } else if (kind === 'calendarPlus') {
      svg.append(
        mkSvg('rect', {x: '3', y: '5', width: '18', height: '16', rx: '2'}),
        mkSvg('path', {d: 'M8 3v4'}),
        mkSvg('path', {d: 'M16 3v4'}),
        mkSvg('path', {d: 'M3 10h18'}),
        mkSvg('path', {d: 'M12 13v6'}),
        mkSvg('path', {d: 'M9 16h6'})
      );
    } else if (kind === 'userPlus') {
      svg.append(
        mkSvg('circle', {cx: '9', cy: '8', r: '4'}),
        mkSvg('path', {d: 'M3 20a6 6 0 0 1 12 0'}),
        mkSvg('path', {d: 'M19 8v6'}),
        mkSvg('path', {d: 'M16 11h6'})
      );
    } else if (kind === 'lock') {
      svg.append(
        mkSvg('rect', {x: '4', y: '11', width: '16', height: '10', rx: '2', class: 'ldg-duotone-fill'}),
        mkSvg('rect', {x: '4', y: '11', width: '16', height: '10', rx: '2'}),
        mkSvg('path', {d: 'M8 11V7a4 4 0 0 1 8 0v4'})
      );
    } else if (kind === 'unlock') {
      svg.append(
        mkSvg('rect', {x: '4', y: '11', width: '16', height: '10', rx: '2', class: 'ldg-duotone-fill'}),
        mkSvg('rect', {x: '4', y: '11', width: '16', height: '10', rx: '2'}),
        mkSvg('path', {d: 'M8 11V7a4 4 0 0 1 7-3'})
      );
    } else if (kind === 'key') {
      svg.append(
        mkSvg('circle', {cx: '8', cy: '15', r: '4'}),
        mkSvg('path', {d: 'M11 12l9-9'}),
        mkSvg('path', {d: 'M16 7l3 3'}),
        mkSvg('path', {d: 'M19 4l2 2'})
      );
    } else if (kind === 'back') {
      svg.append(mkSvg('path', {d: 'M15 6l-6 6 6 6'}));
    } else if (kind === 'eye') {
      svg.append(
        mkSvg('path', {d: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z'}),
        mkSvg('circle', {cx: '12', cy: '12', r: '3'})
      );
    } else if (kind === 'eyeOff') {
      svg.append(
        mkSvg('path', {d: 'M3 3l18 18'}),
        mkSvg('path', {d: 'M10 6a10 10 0 0 1 12 6 12 12 0 0 1-3 4'}),
        mkSvg('path', {d: 'M14 18a10 10 0 0 1-12-6 12 12 0 0 1 3-4'})
      );
    } else if (kind === 'rotateCcw') {
      svg.append(
        mkSvg('path', {d: 'M3 12a9 9 0 1 0 3-7L3 8'}),
        mkSvg('path', {d: 'M3 3v5h5'})
      );
    } else if (kind === 'external') {
      svg.append(
        mkSvg('path', {d: 'M14 4h6v6'}),
        mkSvg('path', {d: 'M10 14L20 4'}),
        mkSvg('path', {d: 'M19 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5'})
      );
    } else if (kind === 'arrowRight') {
      svg.append(
        mkSvg('circle', {cx: '12', cy: '12', r: '9', class: 'ldg-duotone-fill'}),
        mkSvg('path', {d: 'M6 12h12'}),
        mkSvg('path', {d: 'M13 7l5 5-5 5'})
      );
    }
    return svg;
  }

  function setIconBtnMeta(btn, {kind, label, title, tip} = {}) {
    if (!btn) return;
    if (label !== undefined) btn.setAttribute('aria-label', label);
    const tipText = tip !== undefined ? tip : (title !== undefined ? title : label);
    if (tipText !== undefined) {
      btn.title = tipText;
      btn.setAttribute('data-tip', tipText);
    }
    if (kind) {
      btn.textContent = '';
      btn.append(makeUiIcon(kind));
    }
  }

  function makeIconBtn({kind, label, title, tip, cls = '', id = '', onClick}) {
    const btn = make('button', ('ldg-icon-btn ' + cls).trim());
    if (id) btn.id = id;
    btn.type = 'button';
    const tipText = tip || title || label || '';
    btn.title = tipText;
    btn.setAttribute('data-tip', tipText);
    btn.setAttribute('aria-label', label || title || tip || '');
    btn.append(makeUiIcon(kind));
    if (onClick) btn.onclick = () => onClick(btn);
    return btn;
  }

  function makeDialogBtn(cls, label, type = 'button') {
    const btn = make('button', ('ldg-btn ' + cls).trim());
    btn.type = type;
    btn.append(make('span', '', label));
    return btn;
  }

  function setDialogBtnLabel(btn, text) {
    if (!btn) return;
    const sp = btn.querySelector?.('span');
    if (sp) sp.textContent = text;
    else btn.textContent = text;
  }

  function makeDialogHeader(titleText, onClose) {
    const head = make('div', 'ldg-dialog-head');
    const h = make('h3', '', titleText);
    h.id = 'ldg-dialog-title';
    const closeBtn = makeIconBtn({
      kind: 'close',
      label: '关闭',
      title: '关闭',
      cls: 'ghost',
      onClick: onClose,
    });
    head.append(h, closeBtn);
    return {head, h, closeBtn};
  }

  function formatCompactYm(ymOrObj) {
    const ym = typeof ymOrObj === 'string' ? ymOrObj.trim() : String(ymOrObj?.year_month || '').trim();
    const match = /^(\d{4})-(\d{2})$/.exec(ym);
    if (match) return `${match[1].slice(2)}年${Number(match[2])}月`;
    const title = typeof ymOrObj === 'object' ? String(ymOrObj?.title || '') : '';
    return (title || ym).replace(/\s*课时(?:汇总|预计).*$/, '').trim();
  }

  function makeSyncScheduleBtn(id, syncStamp = '') {
    const tip = syncStamp ? `同步校管家课表（上次同步：${syncStamp}）` : '同步校管家课表';
    return makeIconBtn({
      kind: 'sync',
      label: '同步课表',
      title: tip,
      cls: 'sync',
      id,
      onClick: btn => void triggerLiveForecastSync(btn),
    });
  }

  async function triggerLiveForecastSync(btn) {
    if (forecastSyncBusy) return;
    const api = globalThis.wayonRefreshAPI;
    if (!api?.enabled) {
      showActionError('当前账号暂未开启云端课表同步，请稍后刷新查看例行更新');
      return;
    }
    forecastSyncBusy = true;
    clearActionError();
    clearActionInfo();
    const isIconOnly = Boolean(btn?.classList?.contains('ldg-icon-btn'));
    const lblEl = isIconOnly ? null : (btn?.querySelector?.('.ldg-sync-lbl') || btn);
    const origText = lblEl ? lblEl.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.classList?.add('is-syncing');
      if (lblEl) lblEl.textContent = '同步中…';
    }
    try {
      const reqId = (globalThis.crypto?.randomUUID?.()) || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      const started = await api.start(reqId, 'schedule');
      if (started?.state === 'busy') {
        showActionInfo('已有课表刷新正在运行，请约 30 秒后点右上角刷新图标读取最新预计');
        return;
      }
      if (started?.state === 'failed') {
        showActionError('云端课表刷新启动失败，请稍后重试');
        return;
      }
      const activeId = started?.request_id || reqId;
      const deadline = Date.now() + 3 * 60 * 1000;
      while (Date.now() < deadline) {
        await new Promise(resolve => setTimeout(resolve, 3000));
        const st = await api.status(activeId);
        if (st?.state === 'succeeded') {
          await loadAcademic({force: true});
          if (privateUnlocked && ownerCheckState === 'owner') await loadPrivate({force: true});
          showActionInfo('已同步小SaaS 最新排课，本月预计已更新');
          announcePolite('本月预计已更新');
          return;
        }
        if (st?.state === 'failed') {
          showActionError('课表同步未完成，请稍后重试');
          return;
        }
      }
      showActionInfo('同步耗时较长，请稍后点右上角刷新图标读取最新预计');
    } catch (err) {
      showActionError('同步本月预计失败：' + String(err?.message || err || '请稍后重试'));
    } finally {
      forecastSyncBusy = false;
      if (btn) {
        btn.disabled = false;
        btn.classList?.remove('is-syncing');
        if (lblEl) lblEl.textContent = origText;
      }
    }
  }

  function isSafeGoogleSheetUrl(url) {
    const s = String(url || '').trim();
    if (!s) return true;
    return /^https:\/\/docs\.google\.com\/spreadsheets\/[^\s]+$/i.test(s);
  }

  function exportSheetCsv(filename, records) {
    const esc = val => {
      const s = String(val ?? '');
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [SHEET_COLS.map(c => esc(c.label)).join(',')];
    for (const r of (records || [])) {
      lines.push(SHEET_COLS.map(c => esc(c.key === 'hours' ? fmtHours(r[c.key]) : (r[c.key] ?? ''))).join(','));
    }
    const csv = '\uFEFF' + lines.join('\r\n');
    const safeName = (filename || '课时明细表') + '.csv';
    if (typeof globalThis.Blob === 'function' && typeof globalThis.URL?.createObjectURL === 'function') {
      const blob = new globalThis.Blob([csv], {type: 'text/csv;charset=utf-8;'});
      const url = globalThis.URL.createObjectURL(blob);
      const a = make('a');
      a.href = url;
      a.download = safeName;
      a.click();
      setTimeout(() => { try { globalThis.URL.revokeObjectURL(url); } catch {} }, 10000);
      return csv;
    }
    return csv;
  }

  const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

  function escapeXmlText(raw) {
    return String(raw ?? '')
      .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function formatExcelDateSlash(dateStr) {
    const s = String(dateStr || '').trim();
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
    if (!m) return s;
    return `${Number(m[2])}/${Number(m[3])}/${Number(m[1])}`;
  }

  function buildMonthlyHoursXlsxBytes(yearMonth, records, {titleText = ''} = {}) {
    const cardMonth = formatCardMonthLabel(yearMonth) || String(yearMonth || '').trim();
    const topTitle = String(titleText || `维安${cardMonth}课时统计`).trim();
    const xmlDecl = '<?xml version="' + [1, 0].join('.') + '" encoding="UTF-8" standalone="yes"?>';
    const colLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M'];
    const colWidths = [13, 9, 14, 12, 10, 14, 28, 18, 20, 9, 7, 12, 14];
    const headers = ['日期', '星期', '时间', '讲师', '学校', '培训类型', '培训科目', '姓名', '地点', '出勤人数', '课时', '班主任', '备注'];

    const strCell = (ref, styleIdx, val) => {
      const txt = String(val ?? '');
      if (!txt) return '';
      return `<c r="${ref}" s="${styleIdx}" t="inlineStr"><is><t xml:space="preserve">${escapeXmlText(txt)}</t></is></c>`;
    };
    const numCell = (ref, styleIdx, val) => `<c r="${ref}" s="${styleIdx}"><v>${num(val)}</v></c>`;

    const sheetRows = [];
    sheetRows.push(`<row r="1">${strCell('A1', 1, topTitle)}</row>`);
    sheetRows.push(`<row r="2">${headers.map((h, idx) => strCell(`${colLetters[idx]}2`, 2, h)).join('')}</row>`);

    let rowNum = 3;
    for (const r of (records || [])) {
      if (!r || typeof r !== 'object') continue;
      const hrs = Math.round(num(r.hours) * 100) / 100;
      const teacher = String(r.teacher || '').trim();
      if (!teacher && hrs <= 0) continue;
      const rIdx = rowNum++;
      const cleanStudent = splitStudentTokens(r.student).join('&') || cleanStudentToken(r.student);
      const wd = String(r.weekday || '').trim() || deriveWeekday(r.date);
      const cnt = Math.max(1, Math.round(num(r.count || 1)));
      const cells = [
        strCell(`A${rIdx}`, 0, formatExcelDateSlash(r.date)),
        strCell(`B${rIdx}`, 0, wd),
        strCell(`C${rIdx}`, 0, r.time),
        strCell(`D${rIdx}`, 0, teacher),
        strCell(`E${rIdx}`, 0, r.school || ''),
        strCell(`F${rIdx}`, 0, r.kind),
        strCell(`G${rIdx}`, 0, r.subject),
        strCell(`H${rIdx}`, 0, cleanStudent),
        strCell(`I${rIdx}`, 0, r.location),
        numCell(`J${rIdx}`, 0, cnt),
        numCell(`K${rIdx}`, 0, hrs),
        strCell(`L${rIdx}`, 0, r.head_teacher || 'Leo'),
        strCell(`M${rIdx}`, 0, String(r.note || '').trim()),
      ].filter(Boolean);
      sheetRows.push(`<row r="${rIdx}">${cells.join('')}</row>`);
    }

    const colsXml = `<cols>${colWidths.map((w, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`;
    const lastRef = `M${Math.max(2, rowNum - 1)}`;
    const sheetXml = [
      xmlDecl,
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
      `<dimension ref="A1:${lastRef}"/>`,
      colsXml,
      `<sheetData>${sheetRows.join('')}</sheetData>`,
      '</worksheet>',
    ].join('');

    const contentTypesXml = [
      xmlDecl,
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
      '<Default Extension="xml" ContentType="application/xml"/>',
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>',
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
      '</Types>',
    ].join('');

    const rootRelsXml = [
      xmlDecl,
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>',
      '</Relationships>',
    ].join('');

    const workbookXml = [
      xmlDecl,
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">',
      '<sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets>',
      '</workbook>',
    ].join('');

    const wbRelsXml = [
      xmlDecl,
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>',
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>',
      '</Relationships>',
    ].join('');

    const stylesXml = [
      xmlDecl,
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
      '<fonts count="3">',
      '<font><sz val="11"/><name val="Aptos Narrow"/></font>',
      '<font><sz val="12"/><name val="Aptos Narrow"/></font>',
      '<font><b/><sz val="10"/><name val="Microsoft YaHei"/></font>',
      '</fonts>',
      '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>',
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>',
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>',
      '<cellXfs count="3">',
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
      '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>',
      '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>',
      '</cellXfs>',
      '</styleSheet>',
    ].join('');

    const enc = new TextEncoder();
    return buildStoredZip([
      {name: '[Content_Types].xml', bytes: enc.encode(contentTypesXml)},
      {name: '_rels/.rels', bytes: enc.encode(rootRelsXml)},
      {name: 'xl/workbook.xml', bytes: enc.encode(workbookXml)},
      {name: 'xl/_rels/workbook.xml.rels', bytes: enc.encode(wbRelsXml)},
      {name: 'xl/styles.xml', bytes: enc.encode(stylesXml)},
      {name: 'xl/worksheets/sheet1.xml', bytes: enc.encode(sheetXml)},
    ]);
  }

  async function downloadMonthlyTotalXlsx(curMonth, {records, isForecast = false, sheetDirty = false, docs = [], btn = null} = {}) {
    if (!curMonth) return;
    if (btn && btn.disabled) return;
    clearActionError();
    clearActionInfo();
    const cardMonth = formatCardMonthLabel(curMonth.year_month) || String(curMonth.year_month || '当月').trim();
    const masterDoc = (!isForecast && !sheetDirty && Array.isArray(docs))
      ? (docs.find(f => f && f.is_master && /\.xlsx$/i.test(String(f.name || ''))) || docs.find(f => f && /\.xlsx$/i.test(String(f.name || ''))))
      : null;
    const defaultName = (!isForecast && sheetDirty)
      ? `维安${cardMonth}课时（在线编辑版）.xlsx`
      : `维安${cardMonth}课时.xlsx`;
    const suggestedName = String(masterDoc?.name || defaultName).trim() || defaultName;

    // Open save picker synchronously on click gesture before any network awaits if available.
    let fileHandle = null;
    if (typeof globalThis.showSaveFilePicker === 'function') {
      try {
        fileHandle = await globalThis.showSaveFilePicker({
          suggestedName,
          startIn: 'desktop',
          types: [{description: 'Excel 表格', accept: {[XLSX_MIME]: ['.xlsx']}}],
        });
      } catch (err) {
        if (err?.name === 'AbortError') return;
        fileHandle = null;
      }
    }

    const isIconBtn = Boolean(btn?.classList?.contains('ldg-icon-btn'));
    const origText = btn && !isIconBtn ? btn.textContent : '';
    if (btn) btn.disabled = true;
    try {
      let xlsxBlob = null;
      if (masterDoc && typeof globalThis.fetch === 'function') {
        try {
          const u = await getSignedUrl(masterDoc.path);
          if (u) {
            const resp = await globalThis.fetch(u);
            if (resp && resp.ok) {
              const buf = typeof resp.arrayBuffer === 'function'
                ? await resp.arrayBuffer()
                : await (await resp.blob()).arrayBuffer();
              if (buf && buf.byteLength > 0) {
                xlsxBlob = typeof globalThis.Blob === 'function'
                  ? new globalThis.Blob([new Uint8Array(buf)], {type: XLSX_MIME})
                  : new Uint8Array(buf);
              }
            }
          }
        } catch {
          xlsxBlob = null;
        }
      }

      if (!xlsxBlob) {
        const xlsxBytes = buildMonthlyHoursXlsxBytes(curMonth.year_month, records);
        xlsxBlob = typeof globalThis.Blob === 'function'
          ? new globalThis.Blob([xlsxBytes], {type: XLSX_MIME})
          : xlsxBytes;
      }

      if (fileHandle) {
        const writable = await fileHandle.createWritable();
        await writable.write(xlsxBlob);
        await writable.close();
        const msg = `已保存总课时表「${suggestedName}」`;
        showActionInfo(msg);
        announcePolite(msg);
        return;
      }

      triggerBlobDownload(xlsxBlob, suggestedName);
      const msg = `已开始下载总课时表「${suggestedName}」`;
      showActionInfo(msg);
      announcePolite(msg);
    } catch (err) {
      showActionError('下载总课时表失败：' + String(err?.message || err || '请稍后重试'));
    } finally {
      if (btn) {
        btn.disabled = false;
        if (!isIconBtn) btn.textContent = origText;
      }
    }
  }

  function openGoogleSheetLinkDialog(curMonth) {
    const dlg = prepareModal('closerequest');
    const form = make('form', 'ldg-dialog-body');
    form.noValidate = true;
    let saving = false;
    const {head} = makeDialogHeader(`关联 Google 表格 · ${curMonth.title || curMonth.year_month}`, () => { if (!saving) dlg.close(); });
    const desc = make('p', '', '粘贴 Google 表格链接，留空保存可解除绑定。');
    desc.style.margin = '0'; desc.style.fontSize = '13px'; desc.style.color = 'var(--fg-secondary)';

    const fUrl = make('div', 'ldg-field');
    const lbl = make('label', '', 'Google 表格链接');
    lbl.setAttribute('for', 'ldg-gsheet-url');
    const inp = make('input');
    inp.id = 'ldg-gsheet-url';
    inp.type = 'url';
    inp.maxLength = 500;
    inp.placeholder = 'https://docs.google.com/spreadsheets/d/.../edit';
    inp.value = String(curMonth.meta?.google_sheet_url || '');
    inp.setAttribute('autofocus', '');
    fUrl.append(lbl, inp);

    const errEl = make('p', 'ldg-form-err', '');
    errEl.setAttribute('role', 'alert');
    const foot = make('div', 'ldg-dialog-foot');
    const cancel = makeDialogBtn('', '取消');
    cancel.onclick = () => { if (!saving) dlg.close(); };
    const save = makeDialogBtn('primary', '保存', 'submit');
    foot.append(cancel, save);
    form.append(head, desc, fUrl, errEl, foot);

    form.onsubmit = async e => {
      e.preventDefault();
      if (saving) return;
      errEl.textContent = '';
      const raw = inp.value.trim();
      if (raw && !isSafeGoogleSheetUrl(raw)) {
        errEl.textContent = '链接必须以 https://docs.google.com/spreadsheets/ 开头';
        inp.focus?.();
        return;
      }
      const c = client();
      if (!c) { errEl.textContent = '尚未登录云端，请先登录后重试'; return; }
      saving = true;
      save.disabled = true;
      cancel.disabled = true;
      try {
        const nextMeta = {...(curMonth.meta || {})};
        if (raw) nextMeta.google_sheet_url = raw;
        else delete nextMeta.google_sheet_url;
        const res = await c.from('wayon_billing_months')
          .update({meta: nextMeta, verified_at: new Date().toISOString()})
          .eq('year_month', curMonth.year_month);
        if (res?.error) throw res.error;
        curMonth.meta = nextMeta;
        dlg.close();
        showActionInfo(raw ? '已绑定 Google 表格链接' : '已解除本月 Google 表格链接');
        render();
      } catch (err) {
        errEl.textContent = '保存失败：' + String(err?.message || err || '请稍后重试');
      } finally {
        saving = false;
        save.disabled = false;
        cancel.disabled = false;
      }
    };
    dlg.append(form);
    dlg.showModal();
  }

  function openUnsavedSheetDialog(onDiscard) {
    const dlg = prepareModal('any');
    const box = make('form', 'ldg-dialog-body');
    const {head} = makeDialogHeader('有未保存的表格修改', () => dlg.close());
    const p = make('p', '', '切换月份将放弃未保存修改，确认放弃？');
    p.style.margin = '0'; p.style.color = 'var(--fg-secondary)';
    const foot = make('div', 'ldg-dialog-foot');
    const keep = makeDialogBtn('', '返回'); keep.setAttribute('autofocus', '');
    keep.onclick = () => dlg.close();
    const discard = makeDialogBtn('danger', '放弃', 'submit');
    foot.append(keep, discard);
    box.append(head, p, foot);
    box.onsubmit = e => {
      e.preventDefault();
      dlg.close();
      onDiscard();
    };
    dlg.append(box);
    dlg.showModal();
  }

  function openLeaveDialog(existing) {
    const dlg = prepareModal('closerequest');
    const form = make('form', 'ldg-dialog-body');
    form.noValidate = true;
    let saving = false;
    const {head} = makeDialogHeader(existing ? '编辑调休记录' : '新增调休记录', () => { if (!saving) dlg.close(); });
    const nextSeq = existing ? existing.seq : (store.leave.reduce((m, r) => Math.max(m, num(r.seq)), 0) + 1);
    const fItem = make('div', 'ldg-field'), iItem = make('input');
    fItem.append(make('label', '', '事项'), iItem);
    iItem.required = true; iItem.maxLength = 400; iItem.value = existing?.item || ''; iItem.placeholder = '例：2026-11-22 加班'; iItem.setAttribute('autofocus', '');
    const g1 = make('div', 'ldg-field-grid');
    const fDate = make('div', 'ldg-field'), iDate = make('input');
    fDate.append(make('label', '', '产生日期'), iDate); iDate.maxLength = 20; iDate.value = existing?.produced_date || ''; iDate.placeholder = 'YYYY-MM-DD';
    const fSeq = make('div', 'ldg-field'), iSeq = make('input'); iSeq.type = 'number'; iSeq.min = '1'; iSeq.step = '1'; iSeq.value = nextSeq != null ? String(nextSeq) : '';
    fSeq.append(make('label', '', '序号'), iSeq);
    g1.append(fDate, fSeq);
    const g2 = make('div', 'ldg-field-grid');
    const fProd = make('div', 'ldg-field'), iProd = make('input'); iProd.type = 'number'; iProd.min = '0'; iProd.step = '0.5'; iProd.value = String(existing ? existing.produced_days : 1);
    fProd.append(make('label', '', '产生天数'), iProd);
    const fUsed = make('div', 'ldg-field'), iUsed = make('input'); iUsed.type = 'number'; iUsed.min = '0'; iUsed.step = '0.5'; iUsed.value = String(existing ? existing.used_days : 0);
    fUsed.append(make('label', '', '已休天数'), iUsed);
    g2.append(fProd, fUsed);
    const fDest = make('div', 'ldg-field'), iDest = make('input'); iDest.maxLength = 400;
    fDest.append(make('label', '', '调休去向'), iDest); iDest.value = existing?.destination || '待安排';
    const fNote = make('div', 'ldg-field'), iNote = make('textarea'); iNote.rows = 2; iNote.maxLength = 2000;
    fNote.append(make('label', '', '备注'), iNote); iNote.value = existing?.note || '';
    const errEl = make('p', 'ldg-form-err', ''); errEl.setAttribute('role', 'alert');
    const foot = make('div', 'ldg-dialog-foot');
    const cancel = makeDialogBtn('', '取消'); cancel.onclick = () => { if (!saving) dlg.close(); };
    const save = makeDialogBtn('primary', '保存', 'submit');
    foot.append(cancel, save);
    form.append(head, fItem, g1, g2, fDest, fNote, errEl, foot);
    form.onsubmit = async e => {
      e.preventDefault();
      if (saving) return;
      errEl.textContent = '';
      const itemText = iItem.value.trim();
      if (!itemText) { errEl.textContent = '请填写事项'; iItem.focus?.(); return; }
      if (itemText.length > 400) { errEl.textContent = '事项长度不能超过 400 字'; iItem.focus?.(); return; }
      const dateText = iDate.value.trim();
      if (dateText && !isValidDateStr(dateText, false)) { errEl.textContent = '产生日期格式须为有效 YYYY-MM-DD'; iDate.focus?.(); return; }
      const seqCheck = parseOptionalPosInt(iSeq.value, '序号');
      if (!seqCheck.ok) { errEl.textContent = seqCheck.error; iSeq.focus?.(); return; }
      const prodCheck = parseRequiredNonNeg(iProd.value, '产生天数', 9999.99);
      if (!prodCheck.ok) { errEl.textContent = prodCheck.error; iProd.focus?.(); return; }
      const usedCheck = parseRequiredNonNeg(iUsed.value, '已休天数', 9999.99);
      if (!usedCheck.ok) { errEl.textContent = usedCheck.error; iUsed.focus?.(); return; }
      const c = client();
      if (!c) { errEl.textContent = '尚未登录云端，请先登录后重试'; return; }
      const pDays = prodCheck.value, uDays = usedCheck.value;
      const status = pDays - uDays <= 0 ? '已休完' : (uDays > 0 ? '部分已休' : '待调休');
      const payload = {
        seq: seqCheck.value,
        item: itemText,
        produced_date: dateText,
        produced_days: pDays,
        used_days: uDays,
        status,
        destination: iDest.value.trim().slice(0, 400),
        note: iNote.value.trim().slice(0, 2000),
      };
      saving = true;
      save.disabled = true;
      cancel.disabled = true;
      try {
        const res = existing
          ? await c.from('wayon_leave_ledger').update(payload).eq('id', existing.id)
          : await c.from('wayon_leave_ledger').insert(payload);
        if (res?.error) throw res.error;
        dlg.close();
        await loadPrivate({force: true});
      } catch (err) {
        errEl.textContent = '保存失败：' + String(err?.message || err || '请稍后重试');
      } finally {
        saving = false;
        save.disabled = false;
        cancel.disabled = false;
      }
    };
    dlg.append(form);
    dlg.showModal();
  }

  function openSalaryDialog(existing) {
    const dlg = prepareModal('closerequest');
    const form = make('form', 'ldg-dialog-body');
    form.noValidate = true;
    let saving = false;
    const {head} = makeDialogHeader(existing ? '编辑工资记录' : '新增工资记录', () => { if (!saving) dlg.close(); });
    const g1 = make('div', 'ldg-field-grid');
    const fM = make('div', 'ldg-field'), iM = make('input'); iM.required = true; iM.maxLength = 80; iM.value = existing?.work_month || ''; iM.placeholder = '例：2026-10'; iM.setAttribute('autofocus', '');
    fM.append(make('label', '', '工作月份'), iM);
    const fP = make('div', 'ldg-field'), iP = make('input'); iP.maxLength = 40; iP.value = existing?.pay_date || ''; iP.placeholder = '例：2026/11/10';
    fP.append(make('label', '', '发薪日'), iP);
    g1.append(fM, fP);
    const g2 = make('div', 'ldg-field-grid');
    const fGross = make('div', 'ldg-field'), iGross = make('input'); iGross.type = 'number'; iGross.min = '0'; iGross.step = '0.01'; iGross.value = String(existing?.gross_salary ?? 0);
    fGross.append(make('label', '', '税前工资（系统内）'), iGross);
    const fTax = make('div', 'ldg-field'), iTax = make('input'); iTax.type = 'number'; iTax.min = '0'; iTax.step = '0.01'; iTax.value = String(existing?.tax ?? 0);
    fTax.append(make('label', '', '扣税'), iTax);
    g2.append(fGross, fTax);
    const g3 = make('div', 'ldg-field-grid');
    const defaultSpecialDeduction = existing?.special_deduction ?? store.salary[0]?.special_deduction ?? 0;
    const fSpec = make('div', 'ldg-field'), iSpec = make('input'); iSpec.type = 'number'; iSpec.min = '0'; iSpec.step = '0.01'; iSpec.value = String(defaultSpecialDeduction);
    fSpec.append(make('label', '', '专项扣除（社保公积金）'), iSpec);
    const fExt = make('div', 'ldg-field'), iExt = make('input'); iExt.type = 'number'; iExt.min = '0'; iExt.step = '0.01'; iExt.value = String(existing?.external_income ?? 0);
    fExt.append(make('label', '', '系统外收入'), iExt);
    g3.append(fSpec, fExt);
    const fNote = make('div', 'ldg-field'), iNote = make('input'); iNote.maxLength = 1000; iNote.value = existing?.note || '';
    fNote.append(make('label', '', '备注'), iNote);
    const errEl = make('p', 'ldg-form-err', ''); errEl.setAttribute('role', 'alert');
    const foot = make('div', 'ldg-dialog-foot');
    const cancel = makeDialogBtn('', '取消'); cancel.onclick = () => { if (!saving) dlg.close(); };
    const save = makeDialogBtn('primary', '保存', 'submit');
    foot.append(cancel, save);
    form.append(head, g1, g2, g3, fNote, errEl, foot);
    form.onsubmit = async e => {
      e.preventDefault();
      if (saving) return;
      errEl.textContent = '';
      const monthText = iM.value.trim();
      if (!monthText) { errEl.textContent = '请填写工作月份'; iM.focus?.(); return; }
      if (monthText.length > 80) { errEl.textContent = '工作月份长度不能超过 80 字'; iM.focus?.(); return; }
      if (!/^\d{4}-(?:0[1-9]|1[0-2])(?:$|[\s（(])/.test(monthText)) { errEl.textContent = '工作月份请以 YYYY-MM 开头（例：2026-10）'; iM.focus?.(); return; }
      const payDateText = iP.value.trim();
      if (payDateText && !isValidDateStr(payDateText, true)) { errEl.textContent = '发薪日格式须为有效 YYYY-MM-DD 或 YYYY/M/D'; iP.focus?.(); return; }
      const grossCheck = parseRequiredNonNeg(iGross.value, '税前工资');
      if (!grossCheck.ok) { errEl.textContent = grossCheck.error; iGross.focus?.(); return; }
      const taxCheck = parseRequiredNonNeg(iTax.value, '扣税');
      if (!taxCheck.ok) { errEl.textContent = taxCheck.error; iTax.focus?.(); return; }
      const specCheck = parseRequiredNonNeg(iSpec.value, '专项扣除');
      if (!specCheck.ok) { errEl.textContent = specCheck.error; iSpec.focus?.(); return; }
      const extCheck = parseRequiredNonNeg(iExt.value, '系统外收入');
      if (!extCheck.ok) { errEl.textContent = extCheck.error; iExt.focus?.(); return; }
      const c = client();
      if (!c) { errEl.textContent = '尚未登录云端，请先登录后重试'; return; }
      const payload = {
        work_month: monthText,
        pay_date: payDateText,
        gross_salary: grossCheck.value,
        tax: taxCheck.value,
        special_deduction: specCheck.value,
        external_income: extCheck.value,
        note: iNote.value.trim().slice(0, 1000),
      };
      saving = true;
      save.disabled = true;
      cancel.disabled = true;
      try {
        const res = existing
          ? await c.from('wayon_salary_records').update(payload).eq('id', existing.id)
          : await c.from('wayon_salary_records').insert(payload);
        if (res?.error) throw res.error;
        dlg.close();
        await loadPrivate({force: true});
      } catch (err) {
        errEl.textContent = '保存失败：' + String(err?.message || err || '请稍后重试');
      } finally {
        saving = false;
        save.disabled = false;
        cancel.disabled = false;
      }
    };
    dlg.append(form);
    dlg.showModal();
  }

  function openProfileDialog(existing) {
    const dlg = prepareModal('closerequest');
    const form = make('form', 'ldg-dialog-body');
    form.noValidate = true;
    let saving = false;
    const {head} = makeDialogHeader(existing ? '编辑学员档案' : '新增学员档案', () => { if (!saving) dlg.close(); });
    const g1 = make('div', 'ldg-field-grid');
    const fName = make('div', 'ldg-field'), iName = make('input'); iName.required = true; iName.maxLength = 120; iName.value = existing?.name || ''; iName.setAttribute('autofocus', '');
    fName.append(make('label', '', '姓名'), iName);
    const fStatus = make('div', 'ldg-field'), iStatus = make('select');
    ['在读', '暂停', '结课'].forEach(s => { const o = make('option', '', s); o.value = s; if ((existing?.status || '在读') === s) o.selected = true; iStatus.append(o); });
    fStatus.append(make('label', '', '状态'), iStatus);
    g1.append(fName, fStatus);
    const g2 = make('div', 'ldg-field-grid');
    const fCourse = make('div', 'ldg-field'), iCourse = make('input'); iCourse.maxLength = 200; iCourse.value = existing?.course || '';
    fCourse.append(make('label', '', '课程'), iCourse);
    const fForm = make('div', 'ldg-field'), iForm = make('input'); iForm.maxLength = 80; iForm.value = existing?.form || '到校';
    fForm.append(make('label', '', '形式'), iForm);
    g2.append(fCourse, fForm);
    const fMemo = make('div', 'ldg-field'), iMemo = make('input'); iMemo.maxLength = 200; iMemo.value = existing?.memo_name || '';
    fMemo.append(make('label', '', '班级/备忘录名'), iMemo);
    const fNote = make('div', 'ldg-field'), iNote = make('textarea'); iNote.rows = 3; iNote.maxLength = 2000; iNote.value = existing?.note || '';
    fNote.append(make('label', '', '备注'), iNote);
    const errEl = make('p', 'ldg-form-err', ''); errEl.setAttribute('role', 'alert');
    const foot = make('div', 'ldg-dialog-foot');
    const cancel = makeDialogBtn('', '取消'); cancel.onclick = () => { if (!saving) dlg.close(); };
    const save = makeDialogBtn('primary', '保存', 'submit');
    foot.append(cancel, save);
    form.append(head, g1, g2, fMemo, fNote, errEl, foot);
    form.onsubmit = async e => {
      e.preventDefault();
      if (saving) return;
      errEl.textContent = '';
      const nameText = iName.value.trim();
      if (!nameText) { errEl.textContent = '请填写学员姓名'; iName.focus?.(); return; }
      if (nameText.length > 120) { errEl.textContent = '学员姓名长度不能超过 120 字'; iName.focus?.(); return; }
      const c = client();
      if (!c) { errEl.textContent = '尚未登录云端，请先登录后重试'; return; }
      const payload = {
        name: nameText,
        status: iStatus.value,
        course: iCourse.value.trim().slice(0, 200),
        form: iForm.value.trim().slice(0, 80),
        memo_name: iMemo.value.trim().slice(0, 200),
        note: iNote.value.trim().slice(0, 2000),
      };
      saving = true;
      save.disabled = true;
      cancel.disabled = true;
      try {
        const res = existing
          ? await c.from('wayon_student_profiles').update(payload).eq('id', existing.id)
          : await c.from('wayon_student_profiles').insert(payload);
        if (res?.error) throw res.error;
        dlg.close();
        await loadAcademic({force: true});
      } catch (err) {
        errEl.textContent = '保存失败：' + String(err?.message || err || '请稍后重试');
      } finally {
        saving = false;
        save.disabled = false;
        cancel.disabled = false;
      }
    };
    dlg.append(form);
    dlg.showModal();
  }

  function openLongTermAddMonthDialog(onAdd) {
    const dlg = prepareModal('closerequest');
    const form = make('form', 'ldg-dialog-body');
    form.noValidate = true;
    const {head} = makeDialogHeader('新增长期台账月份列', () => dlg.close());
    const fM = make('div', 'ldg-field'), iM = make('input');
    iM.id = 'ldg-lt-new-month'; iM.placeholder = 'YYYY-MM（例：2026-11）'; iM.maxLength = 7; iM.setAttribute('autofocus', '');
    fM.append(make('label', '', '月份（YYYY-MM）'), iM);
    const errEl = make('p', 'ldg-form-err', ''); errEl.setAttribute('role', 'alert');
    const foot = make('div', 'ldg-dialog-foot');
    const cancel = makeDialogBtn('', '取消'); cancel.onclick = () => dlg.close();
    const ok = makeDialogBtn('primary', '添加', 'submit');
    foot.append(cancel, ok);
    form.append(head, fM, errEl, foot);
    form.onsubmit = e => {
      e.preventDefault();
      const ym = iM.value.trim();
      if (!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(ym)) { errEl.textContent = '请输入有效月份（格式 YYYY-MM）'; iM.focus?.(); return; }
      const err = onAdd(ym);
      if (err) { errEl.textContent = err; iM.focus?.(); return; }
      dlg.close();
    };
    dlg.append(form);
    dlg.showModal();
  }

  function openLongTermAddStudentDialog(onAdd) {
    const dlg = prepareModal('closerequest');
    const form = make('form', 'ldg-dialog-body');
    form.noValidate = true;
    const {head} = makeDialogHeader('新增长期重点学员', () => dlg.close());
    const g1 = make('div', 'ldg-field-grid');
    const fN = make('div', 'ldg-field'), iN = make('input');
    iN.id = 'ldg-lt-new-name'; iN.placeholder = '学员姓名'; iN.maxLength = 80; iN.setAttribute('autofocus', '');
    fN.append(make('label', '', '学员'), iN);
    const fP = make('div', 'ldg-field'), iP = make('input');
    iP.id = 'ldg-lt-new-plan'; iP.placeholder = '例：A计划 / C计划'; iP.maxLength = 60;
    fP.append(make('label', '', '方案'), iP);
    g1.append(fN, fP);
    const g2 = make('div', 'ldg-field-grid');
    const fT = make('div', 'ldg-field'), iT = make('input');
    iT.id = 'ldg-lt-new-total'; iT.type = 'number'; iT.min = '0'; iT.step = '0.5'; iT.value = '100';
    fT.append(make('label', '', '总购课时'), iT);
    const fG = make('div', 'ldg-field'), iG = make('input');
    iG.id = 'ldg-lt-new-group'; iG.placeholder = '选填（如 2期）'; iG.maxLength = 60;
    fG.append(make('label', '', '班课标识'), iG);
    g2.append(fT, fG);
    const fNote = make('div', 'ldg-field'), iNote = make('input');
    iNote.id = 'ldg-lt-new-note'; iNote.maxLength = 400;
    fNote.append(make('label', '', '备注'), iNote);
    const errEl = make('p', 'ldg-form-err', ''); errEl.setAttribute('role', 'alert');
    const foot = make('div', 'ldg-dialog-foot');
    const cancel = makeDialogBtn('', '取消'); cancel.onclick = () => dlg.close();
    const ok = makeDialogBtn('primary', '添加', 'submit');
    foot.append(cancel, ok);
    form.append(head, g1, g2, fNote, errEl, foot);
    form.onsubmit = e => {
      e.preventDefault();
      const name = iN.value.trim();
      if (!name) { errEl.textContent = '请填写学员姓名'; iN.focus?.(); return; }
      const tCheck = parseRequiredNonNeg(iT.value, '总购课时', 9999.99);
      if (!tCheck.ok) { errEl.textContent = tCheck.error; iT.focus?.(); return; }
      const err = onAdd(name, {
        plan: iP.value.trim(),
        total: tCheck.value,
        ...(iG.value.trim() ? {group_class: iG.value.trim()} : {}),
        note: iNote.value.trim(),
        months: {},
      });
      if (err) { errEl.textContent = err; iN.focus?.(); return; }
      dlg.close();
    };
    dlg.append(form);
    dlg.showModal();
  }

  function renderLongTermView(wrap, barSlots = null) {
    const ltDoc = store.docs.find(d => d.slug === 'long-term-student-ledger');
    if (!ltDoc) {
      wrap.append(make('div', 'ldg-empty', '暂无台账'));
      return;
    }
    let data = null;
    try { data = JSON.parse(ltDoc.body_md || '{}'); } catch { data = null; }
    const studentsMap = (data && data.students && typeof data.students === 'object') ? data.students : null;
    if (!studentsMap || !Object.keys(studentsMap).length) {
      const fallback = make('div', 'ldg-card');
      fallback.append(make('h3', '', ltDoc.title || '长期重点学员课时台账'), renderMarkdownNode(ltDoc.body_md, ltDoc.title));
      wrap.append(fallback);
      return;
    }

    if (!ltDraft || ltDraft.docId !== (ltDoc.id || ltDoc.slug)) {
      const clonedStudents = {};
      const mSet = new Set();
      Object.entries(studentsMap).forEach(([name, info]) => {
        const months = {};
        if (info && info.months && typeof info.months === 'object') {
          Object.entries(info.months).forEach(([ym, v]) => {
            mSet.add(ym);
            months[ym] = Math.round(num(v) * 100) / 100;
          });
        }
        clonedStudents[name] = {
          ...(info || {}),
          plan: String(info?.plan || ''),
          total: Math.round(num(info?.total) * 100) / 100,
          note: String(info?.note || ''),
          months,
        };
      });
      ltDraft = {
        docId: ltDoc.id || ltDoc.slug,
        students: clonedStudents,
        months: [...mSet].sort(),
        notes: Array.isArray(data.notes) ? data.notes.map(String) : [],
        extraMeta: Object.fromEntries(Object.entries(data).filter(([k]) => k !== 'students' && k !== 'notes')),
        dirty: false,
        saving: false,
        sortCol: -1,
        sortDir: '',
      };
    }

    const getActiveForecasts = () => (store.billing || [])
      .filter(item =>
        isForecastMonth(item)
        && /^\d{4}-\d{2}$/.test(String(item.year_month || ''))
        && !ltDraft.months.includes(item.year_month)
      )
      .sort((a, b) => String(a.year_month).localeCompare(String(b.year_month)))
      .map(m => {
        const ym = m.year_month;
        return {
          ym,
          monthNum: Number(ym.split('-')[1]) || 0,
          cutoffDate: monthEndDate(ym),
          records: Array.isArray(m.meta?.records) ? m.meta.records : [],
          syncStamp: fmtForecastTime(m.meta?.forecast_as_of || m.verified_at),
        };
      });

    const getAvailableYms = (forecasts = getActiveForecasts()) => {
      const set = new Set([...ltDraft.months, ...forecasts.map(f => f.ym)]);
      return [...set].filter(Boolean).sort().reverse();
    };

    const resolveSelectedLtYm = (forecasts = getActiveForecasts()) => {
      const available = getAvailableYms(forecasts);
      if (!available.length) return '';
      if (selectedLtMonth && available.includes(selectedLtMonth)) return selectedLtMonth;
      if (selectedMonth && available.includes(selectedMonth)) {
        selectedLtMonth = selectedMonth;
        return selectedLtMonth;
      }
      selectedLtMonth = available[0];
      return selectedLtMonth;
    };

    const getCutoffInfo = (targetYm, forecasts) => {
      const fcMatch = forecasts.find(f => f.ym === targetYm);
      if (fcMatch) {
        return {
          date: fcMatch.cutoffDate,
          isForecast: true,
          ym: fcMatch.ym,
          monthNum: fcMatch.monthNum,
          syncStamp: fcMatch.syncStamp,
        };
      }
      const ym = targetYm || (ltDraft.months.length ? ltDraft.months[ltDraft.months.length - 1] : '');
      return {
        date: monthEndDate(ym),
        isForecast: false,
        ym,
        monthNum: ym ? (Number(ym.split('-')[1]) || 0) : 0,
        syncStamp: '',
      };
    };

    const attList = Array.isArray(ltDoc.attachments) ? ltDoc.attachments : [];
    const lastArchivedYm = ltDraft.months.length ? ltDraft.months[ltDraft.months.length - 1] : '';
    const lastArchivedMonthNum = lastArchivedYm ? (Number(lastArchivedYm.split('-')[1]) || 0) : 0;
    const actionHost = barSlots?.rightGrp || make('div', 'ldg-toolbar');
    const initForecasts = getActiveForecasts();
    const initAvailableYms = getAvailableYms(initForecasts);
    const initSelectedYm = resolveSelectedLtYm(initForecasts);

    let ltMonthSelect = null;
    const rebuildLtMonthSelectOptions = () => {
      if (!ltMonthSelect) return;
      const curFcs = getActiveForecasts();
      const yms = getAvailableYms(curFcs);
      const activeYm = resolveSelectedLtYm(curFcs);
      ltMonthSelect.textContent = '';
      yms.forEach(ym => {
        const opt = make('option', '', formatCompactYm(ym));
        opt.value = ym;
        if (ym === activeYm) opt.selected = true;
        ltMonthSelect.append(opt);
      });
      if (activeYm) ltMonthSelect.value = activeYm;
    };
    if (initAvailableYms.length) {
      ltMonthSelect = make('select', 'ldg-month-select');
      ltMonthSelect.id = 'ldg-lt-month-select';
      ltMonthSelect.setAttribute('aria-label', '选择长期学员核对月份');
      rebuildLtMonthSelectOptions();
      ltMonthSelect.addEventListener('change', () => {
        selectedLtMonth = ltMonthSelect.value;
        renderLtCards();
      });
      actionHost.append(ltMonthSelect);
    }

    const latestInitFc = initForecasts.length ? initForecasts[initForecasts.length - 1] : null;
    if (latestInitFc && globalThis.wayonRefreshAPI?.enabled) {
      actionHost.append(makeSyncScheduleBtn('ldg-lt-forecast-sync-btn', latestInitFc.syncStamp));
    }
    attList.forEach(att => {
      const sz = fmtBytes(att.size);
      const archNote = lastArchivedMonthNum ? `（至${lastArchivedMonthNum}月）` : '';
      const dlTip = `下载原版归档 ${att.name}${sz ? ` (${sz})` : ''}${archNote} · 每月末最后一天 07:35 自动归档更新`;
      const dlBtn = makeIconBtn({
        kind: 'download',
        label: `下载原版 Excel${archNote}`,
        title: dlTip,
        onClick: btn => void downloadSignedFile(att, btn),
      });
      dlBtn.dataset.ltArchiveDownload = att.name || 'excel';
      actionHost.append(dlBtn);
    });
    if (!barSlots && actionHost.childNodes.length) wrap.append(actionHost);

    const cardsSlot = make('div', 'ldg-rows-slot');
    cardsSlot.id = 'ldg-lt-cards-slot';
    const matrixSlot = make('div', 'ldg-rows-slot');
    matrixSlot.id = 'ldg-lt-matrix-slot';
    wrap.append(cardsSlot, matrixSlot);

    const computeEntries = (targetYm = '', forecasts = getActiveForecasts()) => {
      const allYms = getAvailableYms(forecasts);
      const latestYm = allYms[0] || '';
      const effectiveYm = targetYm || latestYm;
      return Object.entries(ltDraft.students).map(([name, info]) => {
        const months = info.months || {};
        const archivedUsed = Math.round(
          Object.entries(months)
            .filter(([ym]) => !effectiveYm || ym <= effectiveYm)
            .reduce((s, [, v]) => s + num(v), 0) * 100
        ) / 100;
        const fcByYm = {};
        let forecastUsed = 0;
        forecasts.forEach(f => {
          const fcRes = computeLongTermForecast(name, info, f.records);
          fcByYm[f.ym] = fcRes;
          if (!effectiveYm || f.ym <= effectiveYm) {
            forecastUsed = Math.round((forecastUsed + fcRes.hours) * 100) / 100;
          }
        });
        const used = Math.round((archivedUsed + forecastUsed) * 100) / 100;
        let total = Math.round(num(info.total) * 100) / 100;
        if (
          effectiveYm && latestYm && effectiveYm < latestYm && !ltDraft.dirty
          && info.base_total !== undefined && Array.isArray(info.renewals) && info.renewals.length
        ) {
          const renSum = info.renewals
            .filter(r => String(r?.month || '') <= effectiveYm)
            .reduce((s, r) => s + num(r?.hours), 0);
          total = Math.round((num(info.base_total) + renSum) * 100) / 100;
        }
        const remaining = Math.round((total - used) * 100) / 100;
        const targetFc = effectiveYm && Object.prototype.hasOwnProperty.call(fcByYm, effectiveYm) ? fcByYm[effectiveYm] : null;
        const currentMonthHours = targetFc
          ? targetFc.hours
          : (effectiveYm ? Math.round(num(months[effectiveYm]) * 100) / 100 : 0);
        const currentMonthNum = effectiveYm ? (Number(effectiveYm.split('-')[1]) || 0) : 0;
        return {name, info, months, archivedUsed, fcByYm, forecast: targetFc, used, total, remaining, currentMonthHours, currentMonthNum};
      });
    };

    function renderLtCards() {
      cardsSlot.textContent = '';
      const forecasts = getActiveForecasts();
      const targetYm = resolveSelectedLtYm(forecasts);
      const cutoff = getCutoffInfo(targetYm, forecasts);
      const entries = computeEntries(targetYm, forecasts);
      let cutoffEl = null;
      if (cutoff.date) {
        const badge = make('span', (cutoff.isForecast ? 'ldg-forecast-chip' : 'ldg-badge muted') + ' ldg-lt-cutoff');
        badge.id = 'ldg-lt-cutoff';
        const timeEl = make('time', 'ldg-visually-hidden', cutoff.date);
        timeEl.setAttribute('datetime', cutoff.date);
        if (cutoff.isForecast) {
          const syncSuffix = cutoff.syncStamp ? ` · ${cutoff.syncStamp} 同步` : '';
          badge.title = `算至 ${cutoff.date} · 含${cutoff.monthNum}月已排课${syncSuffix}`;
          badge.append(document.createTextNode(`${cutoff.monthNum}月预计课时`), timeEl);
        } else {
          badge.title = `算至 ${cutoff.date}（已归档）`;
          badge.append(document.createTextNode(`${cutoff.monthNum}月已归档`), timeEl);
        }
        cutoffEl = badge;
      }
      const sec = makeCollapsibleCard({
        key: 'lt-cards',
        title: `长期学员进度（${entries.length}）`,
        tipText: cutoff.isForecast
          ? `卡片为家长核对视图（隐藏内部备注），可直接截图或点右下角图标复制发微信；余额 ≤ 10h 标红`
          : '卡片为家长核对视图（隐藏内部备注），可直接截图或点右下角图标复制发微信；余额 ≤ 10h 标红',
        rightEl: cutoffEl,
      });
      const grid = make('div', 'ldg-lt-grid');
      entries.forEach(({name, info, forecast: fc, used, total, remaining, currentMonthHours, currentMonthNum}) => {
        const level = remaining <= 10 ? 'danger' : (remaining <= 20 ? 'warn' : 'ok');
        const groupInfo = parseGroupClassStatus(info.group_class);

        const is1v2Converted = Boolean(cutoff.isForecast && fc && fc.hours > 0 && fc.rawHours !== fc.hours && info.group_rule === '1v2_2h_is_1.5');
        let monthSub = '';
        if (cutoff.isForecast && fc && fc.upcoming > 0) {
          monthSub = `含待上 ${fmtHours(fc.upcoming)}h${is1v2Converted ? ' · 1对2折算' : ''}`;
        } else if (is1v2Converted) {
          monthSub = '含1对2折算';
        }

        const item = make('div', 'ldg-lt-item');
        const card = make('article', 'ldg-lt-card' + (level !== 'ok' ? ' ' + level : ''));
        card.dataset.student = name;

        // Region 1: Wayon charcoal black statement header
        const banner = make('header', 'ldg-lt-banner');
        const bannerMain = make('div', 'ldg-lt-banner-main');
        bannerMain.append(make('h4', 'ldg-lt-name', name));
        if (info.plan) bannerMain.append(make('span', 'ldg-lt-plan', info.plan));
        const bannerMeta = make('div', 'ldg-lt-banner-meta');
        bannerMeta.append(make('span', 'ldg-lt-eyebrow', '课时消耗'));
        if (cutoff.date) bannerMeta.append(make('span', 'ldg-lt-date', `截至 ${cutoff.date}`));
        banner.append(bannerMain, bannerMeta);

        // Region 2: Crisp parent-facing card body
        const body = make('div', 'ldg-lt-body');

        const hero = make('div', 'ldg-lt-hero');
        const heroMain = make('div', 'ldg-lt-hero-main');
        const heroLbl = make('span', 'ldg-lt-hero-lbl', '剩余课时');
        heroMain.append(heroLbl, make('strong', 'ldg-lt-rem ' + level, `${fmtHours(remaining)}h`));
        hero.append(heroMain);

        if (groupInfo) {
          const groupRow = make('div', 'ldg-lt-group-row');
          groupRow.append(make('small', '', '剩余班课'));
          const valWrap = make('span', 'ldg-lt-group-val');
          valWrap.append(make('strong', groupInfo.exhausted ? 'muted' : 'ok', groupInfo.label));
          if (groupInfo.detail && groupInfo.detail !== groupInfo.label) {
            valWrap.append(make('small', '', groupInfo.detail));
          }
          groupRow.append(valWrap);
          hero.append(groupRow);
        }

        const progWrap = make('div', 'ldg-lt-prog-wrap');
        const prog = make('progress', 'ldg-progress ' + level);
        prog.max = total > 0 ? total : 100;
        prog.value = Math.min(prog.max, Math.max(0, used));
        prog.setAttribute('aria-label', `${name}${cutoff.date ? ` 截至 ${cutoff.date}` : ''} 已消耗 ${fmtHours(used)} 课时，共 ${fmtHours(total)} 课时`);
        const pctNote = make('div', 'ldg-subtotal');
        const ratioEl = make('span', '', `${fmtHours(used)} / ${fmtHours(total)}h`);
        ratioEl.style.marginInlineStart = 'auto';
        pctNote.append(ratioEl);
        progWrap.append(prog, pctNote);

        const nums = make('div', 'ldg-lt-nums');
        const addNum = (label, val, {tag = '', sub = ''} = {}) => {
          const box = make('div', 'ldg-lt-num');
          const lblEl = make('small', '');
          lblEl.append(document.createTextNode(label));
          if (tag) lblEl.append(make('span', 'ldg-lt-num-tag', tag));
          box.append(lblEl, make('strong', '', val));
          if (sub) box.append(make('span', 'ldg-lt-num-sub', sub));
          nums.append(box);
        };
        addNum('总课时', `${fmtHours(total)}h`);
        addNum('本月消耗', `${fmtHours(currentMonthHours)}h`, {
          tag: currentMonthNum ? `${currentMonthNum}月` : '',
          sub: monthSub,
        });
        addNum('累计消耗', `${fmtHours(used)}h`);

        body.append(hero, progWrap, nums);
        card.append(banner, body);

        // External action strip (outside card border so direct screenshots stay 100% clean)
        const cardSpec = {
          name,
          plan: info.plan,
          cutoffDate: cutoff.date,
          total,
          used,
          remaining,
          monthHours: currentMonthHours,
          monthNum: currentMonthNum,
          monthSub,
          groupInfo,
        };
        const shortYmTag = cutoff.ym ? `${cutoff.ym.slice(2, 4)}年${Number(cutoff.ym.split('-')[1])}月` : (cutoff.date || '最新');
        const pngFileName = `${name}【${shortYmTag}】课时消耗.png`;

        const actions = make('div', 'ldg-lt-actions');
        const copyBtn = makeIconBtn({
          kind: 'copy',
          label: `复制「${name}」课时消耗图`,
          title: `复制「${name}」高清课时消耗图发家长`,
          cls: 'ldg-lt-copy-btn',
        });
        copyBtn.dataset.ltCopy = name;
        let copyInFlight = false;
        let copyResetTimer = null;
        copyBtn.onclick = async () => {
          if (copyInFlight) return;
          copyInFlight = true;
          clearActionError();
          clearActionInfo();
          try {
            const writeTask = writePngBlobToClipboard(() => buildLongTermCardPngBlob(cardSpec));
            await writeTask;
            clearTimeout(copyResetTimer);
            copyBtn.classList.add('is-done');
            copyBtn.textContent = '';
            copyBtn.append(makeUiIcon('check'));
            const msg = `已复制「${name}」课时消耗图，可直接粘贴发给家长`;
            announcePolite(msg);
            copyResetTimer = setTimeout(() => {
              if (copyBtn.isConnected) {
                copyBtn.classList.remove('is-done');
                copyBtn.textContent = '';
                copyBtn.append(makeUiIcon('copy'));
              }
            }, 2200);
          } catch (err) {
            showActionError('复制课时消耗图失败：' + String(err?.message || err || '请稍后重试'));
          } finally {
            copyInFlight = false;
          }
        };

        const saveBtn = makeIconBtn({
          kind: 'download',
          label: `保存「${name}」课时消耗图`,
          title: `保存「${pngFileName}」到桌面`,
          cls: 'ldg-lt-save-btn',
        });
        saveBtn.dataset.ltSave = name;
        let saveInFlight = false;
        let saveResetTimer = null;
        saveBtn.onclick = async () => {
          if (saveInFlight) return;
          saveInFlight = true;
          clearActionError();
          clearActionInfo();
          try {
            const blob = await buildLongTermCardPngBlob(cardSpec);
            const res = await saveBlobToDesktop(blob, pngFileName, 'image/png');
            if (!res.cancelled) {
              clearTimeout(saveResetTimer);
              const msg = `已保存「${pngFileName}」`;
              announcePolite(msg);
              saveBtn.classList.add('is-done');
              saveBtn.textContent = '';
              saveBtn.append(makeUiIcon('check'));
              saveResetTimer = setTimeout(() => {
                if (saveBtn.isConnected) {
                  saveBtn.classList.remove('is-done');
                  saveBtn.textContent = '';
                  saveBtn.append(makeUiIcon('download'));
                }
              }, 1800);
            }
          } catch (err) {
            showActionError('保存课时消耗图失败：' + String(err?.message || err || '请稍后重试'));
          } finally {
            saveInFlight = false;
          }
        };

        actions.append(copyBtn, saveBtn);
        item.append(card, actions);
        grid.append(item);
      });
      sec.body.append(grid);
      cardsSlot.append(sec.card);
    }

    let saveLtBtn = null;
    let discardLtBtn = null;
    function syncLtButtons() {
      if (saveLtBtn) {
        saveLtBtn.disabled = !ltDraft.dirty || ltDraft.saving;
        const lbl = ltDraft.saving ? '正在保存…' : (ltDraft.dirty ? '保存修改到云端' : '已同步云端');
        saveLtBtn.className = 'ldg-icon-btn sm' + (ltDraft.dirty ? ' ink' : ' is-done') + (ltDraft.saving ? ' is-syncing' : '');
        setIconBtnMeta(saveLtBtn, {kind: ltDraft.saving ? 'sync' : (ltDraft.dirty ? 'save' : 'check'), label: lbl, title: lbl});
      }
      if (discardLtBtn) discardLtBtn.hidden = !ltDraft.dirty;
    }

    async function saveLongTermDraft() {
      if (!ltDraft.dirty || ltDraft.saving) return;
      const c = client();
      if (!c) { showActionError('尚未登录云端，请先登录后重试'); return; }
      clearActionError();
      clearActionInfo();
      ltDraft.saving = true;
      syncLtButtons();
      try {
        const payloadObj = {
          ...ltDraft.extraMeta,
          students: ltDraft.students,
          ...(ltDraft.notes.length ? {notes: ltDraft.notes} : {}),
        };
        const nextBody = JSON.stringify(payloadObj);
        const upd = ltDoc.id
          ? await c.from('wayon_reference_docs').update({body_md: nextBody, updated_at: new Date().toISOString()}).eq('id', ltDoc.id)
          : await c.from('wayon_reference_docs').update({body_md: nextBody, updated_at: new Date().toISOString()}).eq('slug', 'long-term-student-ledger');
        if (upd?.error) throw upd.error;
        ltDoc.body_md = nextBody;
        ltDraft.dirty = false;
        showActionInfo('长期学员台账修改已保存到云端');
        announcePolite('长期学员台账已保存');
      } catch (err) {
        showActionError('保存长期台账失败：' + String(err?.message || err || '请稍后重试'));
      } finally {
        ltDraft.saving = false;
        syncLtButtons();
      }
    }

    function renderLtMatrix() {
      matrixSlot.textContent = '';
      const hActs = make('div', 'ldg-head-actions');
      const addMonthBtn = makeIconBtn({
        kind: 'calendarPlus',
        label: '新增月份列',
        title: '新增月份列',
        cls: 'sm',
        id: 'ldg-lt-add-month',
        onClick: () => openLongTermAddMonthDialog(ym => {
          if (ltDraft.months.includes(ym)) return `月份 ${ym} 已存在`;
          ltDraft.months.push(ym);
          ltDraft.months.sort();
          ltDraft.dirty = true;
          rebuildLtMonthSelectOptions();
          renderLtCards();
          renderLtMatrix();
          return '';
        }),
      });
      const addStuBtn = makeIconBtn({
        kind: 'userPlus',
        label: '新增学员',
        title: '新增学员',
        cls: 'sm',
        id: 'ldg-lt-add-student',
        onClick: () => openLongTermAddStudentDialog((name, info) => {
          if (Object.prototype.hasOwnProperty.call(ltDraft.students, name)) return `学员「${name}」已存在`;
          ltDraft.students[name] = info;
          ltDraft.dirty = true;
          renderLtCards();
          renderLtMatrix();
          return '';
        }),
      });
      discardLtBtn = makeIconBtn({
        kind: 'rotateCcw',
        label: '放弃修改',
        title: '放弃修改',
        cls: 'sm',
        onClick: () => { ltDraft = null; render(); },
      });
      discardLtBtn.hidden = !ltDraft.dirty;
      const saveLtLbl = ltDraft.saving ? '正在保存…' : (ltDraft.dirty ? '保存修改到云端' : '已同步云端');
      saveLtBtn = makeIconBtn({
        kind: ltDraft.saving ? 'sync' : (ltDraft.dirty ? 'save' : 'check'),
        label: saveLtLbl,
        title: saveLtLbl,
        cls: 'sm ' + (ltDraft.dirty ? 'ink' : 'is-done') + (ltDraft.saving ? ' is-syncing' : ''),
        id: 'ldg-lt-save',
        onClick: () => void saveLongTermDraft(),
      });
      saveLtBtn.disabled = !ltDraft.dirty || ltDraft.saving;
      hActs.append(addMonthBtn, addStuBtn, discardLtBtn, saveLtBtn);
      const sec = makeCollapsibleCard({
        key: 'lt-matrix',
        title: '长期学员按月消耗明细',
        tipText: '点击方案、总课时、各月课时或备注单元格直接原位编辑，实时重算上方进度卡与预警；内部备注仅在此表显示，不出现在家长核对卡上',
        rightEl: hActs,
      });
      const mCard = sec.card;
      const mBody = sec.body;

      const forecasts = getActiveForecasts();
      const sortedMonths = ltDraft.months;
      const cols = [
        {key: 'name', label: '学员', type: 'text', editable: false},
        {key: 'plan', label: '方案', type: 'text', editable: true},
        {key: 'group_class', label: '班课', type: 'text', editable: true},
        {key: 'total', label: '总课时', type: 'number', editable: true},
        ...sortedMonths.map(ym => ({key: 'month:' + ym, ym, label: ym.slice(2), type: 'number', editable: true})),
        ...forecasts.map(f => ({
          key: 'forecast:' + f.ym,
          ym: f.ym,
          label: `${f.ym.slice(2)} 预计`,
          type: 'number',
          editable: false,
          isForecast: true,
        })),
        {key: 'used', label: '累计消耗', type: 'number', editable: false},
        {key: 'remaining', label: '剩余', type: 'number', editable: false},
        {key: 'note', label: '备注', type: 'text', editable: true},
      ];

      const tblWrap = make('div', 'ldg-table-wrap');
      tblWrap.tabIndex = 0;
      tblWrap.setAttribute('role', 'region');
      tblWrap.setAttribute('aria-label', '长期学员按月消耗明细');
      const tbl = make('table', 'ldg-table');
      tbl.id = 'ldg-lt-sheet';
      const thead = make('thead'), htr = make('tr');
      const tbody = make('tbody');

      const sortLtInPlace = cIdx => {
        const ths = thead.querySelectorAll('th[data-col-idx]');
        const targetTh = [...ths].find(th => Number(th.dataset.colIdx) === cIdx);
        if (!targetTh) return;
        const nextDir = targetTh.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
        ths.forEach(th => th.removeAttribute('aria-sort'));
        targetTh.setAttribute('aria-sort', nextDir);
        ltDraft.sortCol = cIdx;
        ltDraft.sortDir = nextDir;
        const col = cols[cIdx];
        const factor = nextDir === 'ascending' ? 1 : -1;
        const trs = [...tbody.children].filter(el => el.tagName === 'TR');
        const keyed = trs.map(tr => {
          const cell = tr.children[cIdx];
          const raw = cell?.dataset?.value ?? cell?.textContent ?? '';
          return {tr, val: col.type === 'number' ? num(raw) : String(raw)};
        });
        keyed.sort((a, b) => factor * (col.type === 'number' ? (a.val - b.val) : SHEET_COLLATOR.compare(a.val, b.val)));
        for (const item of keyed) {
          if (typeof tbody.moveBefore === 'function') tbody.moveBefore(item.tr, null);
          else tbody.append(item.tr);
        }
        announcePolite(`已按${col.label}${nextDir === 'ascending' ? '升序' : '降序'}排列`);
      };

      if (typeof ltDraft.sortCol === 'number' && ltDraft.sortCol >= cols.length) {
        ltDraft.sortCol = -1;
        ltDraft.sortDir = '';
      }
      cols.forEach((col, cIdx) => {
        const th = make('th', col.type === 'number' ? 'num' : '');
        th.scope = 'col';
        th.dataset.colIdx = String(cIdx);
        if (ltDraft.sortCol === cIdx && ltDraft.sortDir) th.setAttribute('aria-sort', ltDraft.sortDir);
        const sBtn = make('button', 'ldg-sort-btn');
        sBtn.type = 'button';
        const icon = make('span', 'ldg-sort-icon'); icon.setAttribute('aria-hidden', 'true');
        sBtn.append(make('span', '', col.label), icon);
        sBtn.onclick = () => sortLtInPlace(cIdx);
        th.append(sBtn);
        htr.append(th);
      });
      thead.append(htr);

      const ltEntries = computeEntries('', forecasts);
      if (typeof ltDraft.sortCol === 'number' && ltDraft.sortCol >= 0 && ltDraft.sortCol < cols.length && ltDraft.sortDir) {
        const sCol = cols[ltDraft.sortCol];
        const factor = ltDraft.sortDir === 'ascending' ? 1 : -1;
        const getEntryVal = e => {
          if (sCol.key === 'name') return e.name || '';
          if (sCol.key === 'plan') return e.info.plan || '';
          if (sCol.key === 'group_class') return e.info.group_class || '';
          if (sCol.key === 'total') return num(e.total);
          if (sCol.key === 'used') return num(e.used);
          if (sCol.key === 'remaining') return num(e.remaining);
          if (sCol.key === 'note') return e.info.note || '';
          if (sCol.isForecast) return num(e.fcByYm?.[sCol.ym]?.hours);
          if (sCol.ym) return num(e.months[sCol.ym]);
          return '';
        };
        ltEntries.sort((a, b) => {
          const va = getEntryVal(a), vb = getEntryVal(b);
          return factor * (sCol.type === 'number' ? (num(va) - num(vb)) : SHEET_COLLATOR.compare(String(va), String(vb)));
        });
      }
      ltEntries.forEach(({name, info, months, fcByYm, used, total, remaining}) => {
        const tr = make('tr');
        tr.dataset.student = name;
        const thName = make('th', '', name);
        thName.scope = 'row';
        thName.dataset.value = name;
        tr.append(thName);

        const tdUsed = make('td', 'num', fmtHours(used));
        tdUsed.dataset.label = '累计消耗';
        tdUsed.dataset.value = String(used);
        const tdRem = make('td', 'num', fmtHours(remaining));
        tdRem.dataset.label = '剩余';
        tdRem.dataset.value = String(remaining);

        const refreshRowTotals = () => {
          const curFcs = getActiveForecasts();
          const extra = curFcs.reduce((sum, f) => Math.round((sum + computeLongTermForecast(name, info, f.records).hours) * 100) / 100, 0);
          const nextUsed = Math.round((Object.values(info.months || {}).reduce((s, v) => s + num(v), 0) + extra) * 100) / 100;
          const nextRem = Math.round((num(info.total) - nextUsed) * 100) / 100;
          tdUsed.textContent = fmtHours(nextUsed);
          tdUsed.dataset.value = String(nextUsed);
          tdRem.textContent = fmtHours(nextRem);
          tdRem.dataset.value = String(nextRem);
          ltDraft.dirty = true;
          syncLtButtons();
          renderLtCards();
        };

        const tdPlan = makeInlineEditableCell({
          label: '方案',
          displayText: info.plan || '-',
          editValue: info.plan || '',
          onCommit: async nextVal => {
            info.plan = nextVal.slice(0, 60);
            tdPlan.dataset.value = info.plan;
            ltDraft.dirty = true;
            syncLtButtons();
            renderLtCards();
            return {editValue: info.plan, displayText: info.plan || '-'};
          },
        });
        tdPlan.dataset.value = info.plan || '';

        const tdGroup = makeInlineEditableCell({
          label: '班课',
          displayText: info.group_class || '-',
          editValue: info.group_class || '',
          onCommit: async nextVal => {
            const v = nextVal.slice(0, 60);
            if (v) info.group_class = v;
            else delete info.group_class;
            tdGroup.dataset.value = v;
            ltDraft.dirty = true;
            syncLtButtons();
            renderLtCards();
            return {editValue: v, displayText: v || '-'};
          },
        });
        tdGroup.dataset.field = 'group_class';
        tdGroup.dataset.value = info.group_class || '';

        const tdTotal = makeInlineEditableCell({
          cls: 'num',
          label: '总课时',
          type: 'number',
          displayText: fmtHours(total),
          editValue: String(total),
          onCommit: async nextVal => {
            const chk = parseRequiredNonNeg(nextVal, '总课时', 9999.99);
            if (!chk.ok) return {error: chk.error};
            info.total = Math.round(chk.value * 100) / 100;
            tdTotal.dataset.value = String(info.total);
            refreshRowTotals();
            return {editValue: String(info.total), displayText: fmtHours(info.total)};
          },
        });
        tdTotal.dataset.value = String(total);

        tr.append(tdPlan, tdGroup, tdTotal);

        sortedMonths.forEach(ym => {
          const curVal = months[ym];
          const tdM = makeInlineEditableCell({
            cls: 'num',
            label: ym.slice(2),
            type: 'number',
            displayText: curVal !== undefined ? fmtHours(curVal) : '-',
            editValue: curVal !== undefined ? String(curVal) : '',
            onCommit: async nextVal => {
              if (!nextVal) {
                delete info.months[ym];
                tdM.dataset.value = '0';
                refreshRowTotals();
                return {editValue: '', displayText: '-'};
              }
              const chk = parseRequiredNonNeg(nextVal, ym + ' 课时', 9999.99);
              if (!chk.ok) return {error: chk.error};
              const v = Math.round(chk.value * 100) / 100;
              info.months[ym] = v;
              tdM.dataset.value = String(v);
              refreshRowTotals();
              return {editValue: String(v), displayText: fmtHours(v)};
            },
          });
          tdM.dataset.ym = ym;
          tdM.dataset.value = String(curVal !== undefined ? curVal : 0);
          tr.append(tdM);
        });

        forecasts.forEach(f => {
          const fcCell = fcByYm?.[f.ym];
          const val = fcCell ? fcCell.hours : 0;
          const tdF = make('td', 'num ldg-lt-forecast-cell', fmtHours(val));
          tdF.dataset.forecastYm = f.ym;
          tdF.dataset.label = `${f.ym.slice(2)} 预计`;
          tdF.dataset.value = String(val);
          tr.append(tdF);
        });

        const tdNote = makeInlineEditableCell({
          label: '备注',
          displayText: info.note || '-',
          editValue: info.note || '',
          onCommit: async nextVal => {
            info.note = nextVal.slice(0, 400);
            tdNote.dataset.value = info.note;
            ltDraft.dirty = true;
            syncLtButtons();
            renderLtCards();
            return {editValue: info.note, displayText: info.note || '-'};
          },
        });
        tdNote.dataset.value = info.note || '';

        tr.append(tdUsed, tdRem, tdNote);
        tbody.append(tr);
      });

      tbl.append(thead, tbody);
      tblWrap.append(tbl);
      mBody.append(tblWrap);
      if (ltDraft.notes.length) {
        const ul = make('ul', 'ldg-lt-note');
        ul.style.paddingLeft = '18px';
        ltDraft.notes.forEach(n => ul.append(make('li', '', String(n))));
        mBody.append(ul);
      }
      matrixSlot.append(mCard);
    }

    renderLtCards();
    renderLtMatrix();
  }

  function renderMonthlyBillingView(wrap, barSlots = null) {
    if (!store.billing.length) {
      wrap.append(make('div', 'ldg-empty', '暂无课时记录'));
      return;
    }
    const cur = store.billing.find(m => m.year_month === selectedMonth) || store.billing[0];
    if (!cur) return;
    selectedMonth = cur.year_month;
    const isForecast = isForecastMonth(cur);

    if (!sheetDraft || sheetDraft.yearMonth !== cur.year_month) {
      sheetDraft = {
        yearMonth: cur.year_month,
        records: cloneSheetRecords(cur.meta?.records),
        dirty: false,
        saving: false,
        undoStack: [],
        redoStack: [],
        activeRid: null,
        activeCol: 0,
        editing: false,
      };
    }

    const doSwitchMonth = ym => {
      selectedMonth = ym;
      billingTeacherFilter = '';
      billingPhaseFilter = 'all';
      billingSearchQuery = '';
      sheetDraft = null;
      render();
    };
    const selectMonth = ym => {
      if (ym === selectedMonth) return;
      if (sheetDraft && sheetDraft.dirty) {
        if (mSelect) mSelect.value = selectedMonth;
        openUnsavedSheetDialog(() => doSwitchMonth(ym));
        return;
      }
      doSwitchMonth(ym);
    };

    const mSelect = make('select', 'ldg-month-select');
    mSelect.id = 'ldg-month-select';
    mSelect.setAttribute('aria-label', '选择月份');
    store.billing.forEach(m => {
      const opt = make('option');
      opt.value = m.year_month;
      opt.textContent = formatCompactYm(m);
      if (m.year_month === selectedMonth) opt.selected = true;
      mSelect.append(opt);
    });
    mSelect.addEventListener('change', () => selectMonth(mSelect.value));

    // Keep a single quick-return pill for the forecast month (visually hidden when already selected so the bar stays uncluttered).
    const forecastEntry = store.billing.find(isForecastMonth);
    const pills = make('div', 'ldg-pills');
    if (forecastEntry) {
      const isCurForecast = forecastEntry.year_month === selectedMonth;
      const b = make(
        'button',
        'ldg-pill forecast' + (isCurForecast ? ' on ldg-visually-hidden' : ''),
        monthShortLabel(forecastEntry)
      );
      b.type = 'button';
      b.setAttribute('aria-pressed', String(isCurForecast));
      b.onclick = () => selectMonth(forecastEntry.year_month);
      pills.append(b);
    }

    const leftHost = barSlots?.leftGrp || make('div', 'ldg-toolbar');
    const rightHost = barSlots?.rightGrp || leftHost;
    if (pills.childNodes.length) rightHost.append(pills);
    rightHost.append(mSelect);

    if (isForecast) {
      const syncStamp = fmtForecastTime(cur.meta?.forecast_as_of || cur.verified_at);
      if (globalThis.wayonRefreshAPI?.enabled) {
        rightHost.append(makeSyncScheduleBtn('ldg-forecast-sync-btn', syncStamp));
      }
    } else {
      rightHost.append(makeIconBtn({
        kind: 'upload',
        label: '补传/替换归档文件',
        title: '补传/替换本月归档文件',
        id: 'ldg-billing-upload-btn',
        onClick: () => openBillingUploadDialog(cur),
      }));
    }
    const gsheetUrl = String(cur.meta?.google_sheet_url || '').trim();
    if (gsheetUrl && isSafeGoogleSheetUrl(gsheetUrl)) {
      const gOpen = make('a', 'ldg-icon-btn gsheet');
      gOpen.id = 'ldg-gsheet-open-link';
      gOpen.href = gsheetUrl;
      gOpen.target = '_blank';
      gOpen.rel = 'noopener noreferrer';
      gOpen.title = '打开已关联的 Google 表格';
      gOpen.setAttribute('data-tip', '打开已关联的 Google 表格');
      gOpen.setAttribute('aria-label', '打开 Google 表格');
      gOpen.append(makeUiIcon('sheet'));
      rightHost.append(gOpen);
    }
    const files = Array.isArray(cur.files) ? cur.files : [];
    const docs = files.filter(f => f.kind !== 'image');
    const imgs = files.filter(f => f.kind === 'image');

    const triggerTotalXlsxDownload = btnEl => {
      const activeRecs = (sheetDraft && sheetDraft.yearMonth === cur.year_month && (sheetDraft.records.length || sheetDraft.dirty))
        ? sheetDraft.records
        : (Array.isArray(cur.meta?.records) ? cur.meta.records : []);
      const dirtyNow = Boolean(sheetDraft && sheetDraft.yearMonth === cur.year_month && sheetDraft.dirty);
      void downloadMonthlyTotalXlsx(cur, {
        records: activeRecs,
        isForecast,
        sheetDirty: dirtyNow,
        docs,
        btn: btnEl,
      });
    };

    const gBind = makeIconBtn({
      kind: 'sheet',
      label: gsheetUrl ? '改绑 Google 表格' : '关联 Google 表格',
      title: gsheetUrl ? '改绑 Google 表格链接' : '关联 Google 表格',
      id: 'ldg-gsheet-bind-btn',
      onClick: () => openGoogleSheetLinkDialog(cur),
    });
    rightHost.append(gBind);
    if (!barSlots) wrap.append(leftHost);

    const auditSlot = make('div', 'ldg-rows-slot');
    auditSlot.id = 'ldg-billing-audit-slot';
    const statsSlot = make('div', 'ldg-rows-slot');
    statsSlot.id = 'ldg-billing-stats-slot';
    const barsSlot = make('div', 'ldg-rows-slot');
    barsSlot.id = 'ldg-billing-bars-slot';
    const cardsSlot = make('div', 'ldg-rows-slot');
    cardsSlot.id = 'ldg-billing-cards-slot';
    const recordsSlot = make('div', 'ldg-rows-slot');
    recordsSlot.id = 'ldg-billing-records-slot';

    const barBtnMap = new Map();
    let teacherSelectEl = null;
    let phaseSelectEl = null;
    let clearFilterBtn = null;
    let recTitleEl = null;
    let undoBtn = null;
    let redoBtn = null;
    let saveSheetBtn = null;
    let fxRefEl = null;
    let fxInputEl = null;
    let fxStateEl = null;
    let sheetTableEl = null;
    let sheetTbodyEl = null;
    let sheetFootCountEl = null;
    let sheetFootHoursEl = null;
    let sortState = {colIdx: -1, dir: ''};

    const currentComputed = () => {
      if (sheetDraft.records.length || sheetDraft.dirty) {
        return recomputeBillingBreakdown(sheetDraft.records, {yearMonth: cur.year_month});
      }
      const m = cur.meta || {};
      return {
        rows: m.rows ?? 0,
        hours: m.hours ?? 0,
        completed_rows: m.completed_rows ?? 0,
        completed_hours: m.completed_hours ?? 0,
        upcoming_rows: m.upcoming_rows ?? 0,
        upcoming_hours: m.upcoming_hours ?? 0,
        teachers: Array.isArray(m.teachers) ? m.teachers : [],
        teacher_breakdown: Array.isArray(m.teacher_breakdown) ? m.teacher_breakdown : [],
        student_breakdown: Array.isArray(m.student_breakdown) ? m.student_breakdown : [],
      };
    };

    function renderAuditSlot() {
      auditSlot.textContent = '';
      const ym = String(cur.year_month || '');
      if (!ym || ym < '2026-12') return;
      const activeRecs = (sheetDraft.records.length || sheetDraft.dirty)
        ? sheetDraft.records
        : (Array.isArray(cur.meta?.records) ? cur.meta.records : []);
      const liveAudit = globalThis.wayonVocab?.getMonthAuditSummary?.(ym, activeRecs);
      const audit = (liveAudit && liveAudit.ready) ? liveAudit : (cur.meta?.feedback_audit || null);
      const missingRows = Number(audit?.missing_rows || 0);
      if (!audit || audit.effective === false || missingRows <= 0) return;
      const banner = make('div', 'ldg-audit-banner');
      const body = make('div', 'ldg-audit-body');
      const title = make('div', 'ldg-audit-title');
      title.append(make('span', 'ldg-audit-dot'), document.createTextNode(`排课与课堂反馈待核对：本月有 ${missingRows} 节已上排课未收反馈`));
      const missHours = fmtHours(audit.missing_hours || 0);
      const desc = make('div', 'ldg-audit-desc', `共涉及 ${missHours}h。结算前请确认是否有取消课忘记在课表中删除，或前往「课堂反馈」补齐反馈 / 标记免收。`);
      body.append(title, desc);
      const items = Array.isArray(audit.missing_items) ? audit.missing_items : (Array.isArray(audit.missing) ? audit.missing : []);
      if (items.length) {
        const tags = make('div', 'ldg-audit-tags');
        items.slice(0, 5).forEach(it => {
          const dShort = String(it.date || '').slice(5).replace('-', '/');
          tags.append(make('span', 'ldg-audit-tag', `${dShort} ${it.time || ''} ${it.student || ''}（${it.teacher || ''}）`.trim()));
        });
        if (items.length > 5) tags.append(make('span', 'ldg-audit-tag', `等共 ${items.length} 节`));
        body.append(tags);
      }
      const goBtn = makeIconBtn({
        kind: 'arrowRight',
        label: '去课堂反馈逐节核对',
        title: '去课堂反馈逐节核对',
        cls: 'ink',
        id: 'ldg-goto-feedback-audit',
        onClick: () => {
          if (typeof globalThis.wayonVocab?.openAudit === 'function') globalThis.wayonVocab.openAudit(ym);
          else document.getElementById('nav-feedback')?.click();
        },
      });
      banner.append(body, goBtn);
      auditSlot.append(banner);
    }

    function renderStatsSlot() {
      renderAuditSlot();
      statsSlot.textContent = '';
      const comp = currentComputed();
      if (!comp.hours && !sheetDraft.records.length && !docs.length && !imgs.length && !isForecast) return;
      const stats = make('div', 'ldg-stats');
      const addStat = (l, v, cls = '', subText = '') => {
        const s = make('div', 'ldg-stat');
        s.append(make('span', 'ldg-stat-label', l), make('span', 'ldg-stat-val ' + cls, v));
        if (subText) s.append(make('span', 'ldg-stat-sub', subText));
        stats.append(s);
      };
      // Academic space ALWAYS shows academic-only metrics (never Leo commission/salary).
      if (isForecast) {
        const doneH = comp.completed_hours ?? cur.meta?.completed_hours ?? 0;
        const upH = comp.upcoming_hours ?? cur.meta?.upcoming_hours ?? 0;
        addStat('本月预计排课 / 课时', `${comp.rows} 节 · ${fmtHours(comp.hours)}h`);
        addStat('已上 / 待上进度', `${fmtHours(doneH)}h / ${fmtHours(upH)}h`, 'ok');
        addStat('任课老师数', `${comp.teacher_breakdown.length || '-'} 位`, 'accent');
        addStat('活跃学员数', `${comp.student_breakdown.length || '-'} 位`);
      } else {
        const curImgs = (Array.isArray(cur.files) ? cur.files : []).filter(f => f.kind === 'image');
        addStat('全月排课 / 课时', `${comp.rows} 节 · ${fmtHours(comp.hours)}h`);
        addStat('任课老师数', `${comp.teacher_breakdown.length || '-'} 位`, 'accent');
        addStat('活跃学员数', `${comp.student_breakdown.length || '-'} 位`);
        addStat('云端附件', `${docs.length} 表 · ${curImgs.length} 核对卡`);
      }
      statsSlot.append(stats);
    }

    function renderBarsSlot() {
      barsSlot.textContent = '';
      barBtnMap.clear();
      const comp = currentComputed();
      const tBreakdown = comp.teacher_breakdown;
      if (!tBreakdown.length) return;
      const copyStates = tBreakdown.map(t => ({t, state: getTeacherCardCopyState(cur, t)}));
      const pendingStates = copyStates.filter(x => x.state.status !== 'copied');
      const copiedStates = copyStates.filter(x => x.state.status === 'copied');
      const copiedCount = copiedStates.length;
      const staleCount = copyStates.filter(x => x.state.status === 'stale').length;
      const rightActs = make('div', 'ldg-head-actions');
      const progBadge = make(
        'span',
        copiedCount === tBreakdown.length
          ? 'ldg-badge ok'
          : (copiedCount > 0 ? 'ldg-forecast-chip' : 'ldg-badge muted'),
        copiedCount === tBreakdown.length
          ? `✓ 全部已核对 ${copiedCount}/${tBreakdown.length}`
          : `已复制 ${copiedCount}/${tBreakdown.length}`
      );
      progBadge.id = 'ldg-bars-copy-progress';
      rightActs.append(progBadge);
      if (copiedCount > 0 || staleCount > 0) {
        const resetBtn = makeIconBtn({
          kind: 'rotateCcw',
          label: '重置标记',
          title: '重置本月已复制核对标记',
          cls: 'sm ghost',
          id: 'ldg-bars-reset-copied',
          onClick: () => {
            resetMonthCardCopiedMarks(cur, tBreakdown.map(x => x.teacher));
            clearActionError();
            clearActionInfo();
            announcePolite('已重置本月全部老师的核对复制标记');
            renderBarsSlot();
          },
        });
        rightActs.append(resetBtn);
      }
      rightActs.append(make('span', 'ldg-sub', `${tBreakdown.length} 位 · ${fmtHours(comp.hours)}h`));
      const sec = makeCollapsibleCard({
        key: 'billing-bars',
        title: isForecast ? '老师课时分布（预计）' : '老师课时分布',
        tipText: '点击「复制核对卡」一键复制高清图片后自动收纳至下方「已核对收纳」区；若在线表课时有变动会自动弹回提醒重核；点击老师卡片可筛选下方明细',
        rightEl: rightActs,
      });

      const maxHrs = Math.max(1, ...tBreakdown.map(t => num(t.total)));
      const bindCopyHandler = (copyBtn, t) => {
        copyBtn.onclick = async () => {
          if (copyBtn.disabled) return;
          clearActionError();
          clearActionInfo();
          const activeRecs = (sheetDraft && sheetDraft.yearMonth === cur.year_month && (sheetDraft.records.length || sheetDraft.dirty))
            ? sheetDraft.records
            : (Array.isArray(cur.meta?.records) ? cur.meta.records : []);
          const dirtyNow = Boolean(sheetDraft && sheetDraft.yearMonth === cur.year_month && sheetDraft.dirty);
          const origLbl = copyBtn.textContent;
          const isIconCopy = copyBtn.classList?.contains('ldg-icon-btn');
          try {
            // Invoke writePngBlobToClipboard synchronously first to preserve WebKit/Safari user activation.
            const writeTask = writePngBlobToClipboard(() => buildTeacherCardPngBlob({
              curMonth: cur,
              tObj: t,
              records: activeRecs,
              isForecast,
              sheetDirty: dirtyNow,
            }));
            copyBtn.disabled = true;
            if (!isIconCopy) copyBtn.textContent = '复制中…';
            await writeTask;
            const latestComp = currentComputed();
            const latestTeacher = latestComp.teacher_breakdown.find(x => x.teacher === t.teacher) || t;
            const nextSig = computeTeacherCardCopySig(cur, latestTeacher);
            setTeacherCardCopiedMark(cur, t.teacher, {sig: nextSig, copied_at: new Date().toISOString()});
            const doneNow = latestComp.teacher_breakdown.filter(x => getTeacherCardCopyState(cur, x).status === 'copied').length;
            const msg = `已复制「${t.teacher}」课时核对卡图片并收纳至下方（已核对 ${doneNow}/${latestComp.teacher_breakdown.length} 位）`;
            announcePolite(msg);
            renderBarsSlot();
          } catch (err) {
            copyBtn.disabled = false;
            if (!isIconCopy) copyBtn.textContent = origLbl;
            showActionError('复制核对卡失败：' + String(err?.message || err || '请稍后重试'));
          }
        };
      };

      const makeUncopyBtn = (t, compact = false) => {
        const uncopyBtn = makeIconBtn({
          kind: 'undo',
          label: `取消${t.teacher}已复制核对标记`,
          title: `移回 ${t.teacher} 到待核对列表`,
          cls: (compact ? 'sm ' : '') + 'ghost ldg-bar-uncopy-btn',
          onClick: () => {
            setTeacherCardCopiedMark(cur, t.teacher, null);
            clearActionError();
            clearActionInfo();
            announcePolite(`已将「${t.teacher}」移回待核对列表`);
            renderBarsSlot();
          },
        });
        uncopyBtn.dataset.uncopyTeacher = t.teacher;
        return uncopyBtn;
      };

      const makeEditorBtn = (t, compact = false) => makeIconBtn({
        kind: 'edit',
        label: `编辑 ${t.teacher} 核对卡`,
        title: `编辑并预览 ${t.teacher} 核对卡`,
        cls: (compact ? 'sm ' : '') + 'ldg-bar-card-btn',
        onClick: () => openTeacherCardEditor(cur, t.teacher),
      });

      const workbench = make('div', 'ldg-bars-workbench' + (copiedStates.length ? ' has-copied' : ''));
      const leftStage = make('div', 'ldg-teacher-stage');

      if (pendingStates.length) {
        const grid = make('div', 'ldg-teacher-grid');
        pendingStates.forEach(({t, state: copyState}) => {
          const isStale = copyState.status === 'stale';
          const isFiltered = billingTeacherFilter === t.teacher;
          const itemWrap = make(
            'div',
            'ldg-bar-item ldg-teacher-card' + (isStale ? ' is-stale' : '')
          );
          itemWrap.dataset.teacher = t.teacher;

          const rowBtn = make('button', 'ldg-bar-row' + (isFiltered ? ' on' : ''));
          rowBtn.type = 'button';
          rowBtn.setAttribute('aria-pressed', String(isFiltered));
          rowBtn.onclick = () => {
            billingTeacherFilter = billingTeacherFilter === t.teacher ? '' : t.teacher;
            syncTeacherFilterUI();
          };

          const headRow = make('div', 'ldg-tcard-head');
          const titleCol = make('div', 'ldg-tcard-title');
          const nameLine = make('span', 'ldg-bar-name');
          nameLine.append(make('span', 'ldg-tcard-name', t.teacher), make('span', 'ldg-bar-meta', `${t.classes} 节`));
          titleCol.append(nameLine);
          if (isStale) {
            titleCol.append(make('span', 'ldg-badge warn ldg-copied-badge', '课时有变·待重核'));
          }
          const hrsEl = make('span', 'ldg-bar-hrs', `${fmtHours(t.total)}h`);
          headRow.append(titleCol, hrsEl);

          const prog = make('progress', 'ldg-progress' + (isStale ? ' warn' : ''));
          prog.max = maxHrs;
          prog.value = num(t.total);
          prog.setAttribute('aria-label', `${t.teacher} 本月 ${fmtHours(t.total)} 课时`);

          const buckets = make('div', 'ldg-buckets');
          Object.entries(t.buckets || {}).forEach(([bk, bv]) => {
            if (num(bv) > 0) buckets.append(make('span', 'ldg-bucket', `${bk} ${fmtHours(bv)}h`));
          });
          if (isForecast && (num(t.done_hours) > 0 || num(t.upcoming_hours) > 0)) {
            buckets.append(make('span', 'ldg-bucket phase', `已上 ${fmtHours(t.done_hours)}h · 待上 ${fmtHours(t.upcoming_hours)}h`));
          }

          rowBtn.append(headRow, prog);
          if (buckets.childNodes.length) rowBtn.append(buckets);
          barBtnMap.set(t.teacher, rowBtn);

          const footWrap = make('div', 'ldg-bar-ops ldg-tcard-foot');
          const footLeft = make('div', 'ldg-tcard-foot-left');
          footLeft.append(makeEditorBtn(t));
          if (isStale) footLeft.append(makeUncopyBtn(t));

          const copyBtn = makeIconBtn({
            kind: 'copy',
            label: isStale ? `重复制 ${t.teacher} 核对卡` : `复制 ${t.teacher} 核对卡`,
            title: isStale
              ? `${t.teacher} 课时有更新，点击重新复制核对卡`
              : `一键复制 ${t.teacher} 核对卡图片`,
            cls: 'ldg-bar-copy-btn ' + (isStale ? 'is-stale' : 'ink'),
          });
          copyBtn.dataset.copyTeacher = t.teacher;
          copyBtn.dataset.copyStatus = copyState.status;
          bindCopyHandler(copyBtn, t);

          footWrap.append(footLeft, copyBtn);
          itemWrap.append(rowBtn, footWrap);
          grid.append(itemWrap);
        });
        leftStage.append(grid);
      } else {
        const doneCard = make('div', 'ldg-teachers-done');
        const dot = make('span', 'ldg-done-dot');
        dot.setAttribute('aria-hidden', 'true');
        doneCard.append(
          dot,
          make('strong', '', `本月 ${tBreakdown.length} 位老师核对卡已全部复制 · 单击卡片筛选明细，双击移回待核对`)
        );
        leftStage.append(doneCard);
      }
      workbench.append(leftStage);

      if (copiedStates.length) {
        const rail = make('aside', 'ldg-copied-rail' + (pendingStates.length === 0 ? ' is-all-done' : ''));
        rail.setAttribute('aria-label', '已复制核对卡收纳栏');
        const railHead = make('div', 'ldg-copied-rail-head');
        railHead.append(
          make('span', 'ldg-copied-rail-title', '已核对收纳'),
          make('span', 'ldg-copied-rail-sub', `${copiedStates.length}/${tBreakdown.length}`)
        );
        const railList = make('div', 'ldg-copied-rail-list');
        copiedStates.forEach(({t, state: copyState}) => {
          const isFiltered = billingTeacherFilter === t.teacher;
          const itemWrap = make(
            'div',
            'ldg-bar-item ldg-copied-item is-copied'
          );
          itemWrap.dataset.teacher = t.teacher;

          const rowBtn = make('button', 'ldg-bar-row' + (isFiltered ? ' on' : ''));
          rowBtn.type = 'button';
          rowBtn.setAttribute('aria-pressed', String(isFiltered));
          rowBtn.setAttribute('aria-label', `单击筛选 ${t.teacher} 明细；双击移回待核对`);
          rowBtn.onclick = () => {
            billingTeacherFilter = billingTeacherFilter === t.teacher ? '' : t.teacher;
            syncTeacherFilterUI();
          };
          rowBtn.ondblclick = () => {
            setTeacherCardCopiedMark(cur, t.teacher, null);
            clearActionError();
            clearActionInfo();
            announcePolite(`已将「${t.teacher}」移回待核对列表`);
            renderBarsSlot();
          };

          const top = make('div', 'ldg-bar-top');
          const nameBox = make('span', 'ldg-bar-name');
          nameBox.append(
            make('span', 'ldg-copied-check', '✓'),
            make('span', '', t.teacher)
          );
          if (num(t.classes) > 0) {
            nameBox.append(make('span', 'ldg-bar-meta', `${t.classes} 节`));
          }
          nameBox.append(make('span', 'ldg-visually-hidden ldg-badge ok ldg-copied-badge', '✓ 已核对'));
          const hrsEl = make('span', 'ldg-bar-hrs', `${fmtHours(t.total)}h`);
          top.append(nameBox, hrsEl);

          const prog = make('progress', 'ldg-progress ok');
          prog.max = maxHrs;
          prog.value = num(t.total);
          prog.setAttribute('aria-label', `${t.teacher} 本月 ${fmtHours(t.total)} 课时（已核对）`);

          rowBtn.append(top, prog);
          barBtnMap.set(t.teacher, rowBtn);

          const opsWrap = make('div', 'ldg-bar-ops ldg-copied-ops');
          const copyBtn = makeIconBtn({
            kind: 'check',
            label: `再次复制 ${t.teacher} 核对卡`,
            title: `已复制 · 点击再次复制 ${t.teacher} 核对卡图片`,
            cls: 'sm ldg-bar-copy-btn is-copied',
          });
          copyBtn.dataset.copyTeacher = t.teacher;
          copyBtn.dataset.copyStatus = copyState.status;
          bindCopyHandler(copyBtn, t);

          const rightMini = make('div', 'ldg-tcard-foot-left');
          rightMini.append(makeEditorBtn(t, true), makeUncopyBtn(t, true));
          opsWrap.append(copyBtn, rightMini);

          itemWrap.append(rowBtn, opsWrap);
          railList.append(itemWrap);
        });
        rail.append(railHead, railList);
        workbench.append(rail);
      }

      sec.body.append(workbench);
      barsSlot.append(sec.card);
    }

    function refreshTeacherSelectOptions() {
      if (!teacherSelectEl) return;
      const comp = currentComputed();
      const names = comp.teacher_breakdown.length
        ? comp.teacher_breakdown.map(t => t.teacher)
        : [...new Set(sheetDraft.records.map(r => r.teacher).filter(Boolean))];
      teacherSelectEl.textContent = '';
      const allOpt = make('option', '', '全部讲师');
      allOpt.value = '';
      teacherSelectEl.append(allOpt);
      names.forEach(tn => {
        const opt = make('option', '', tn);
        opt.value = tn;
        if (tn === billingTeacherFilter) opt.selected = true;
        teacherSelectEl.append(opt);
      });
    }

    function renderCardsSection() {
      cardsSlot.textContent = '';
      const latestImgs = (Array.isArray(cur.files) ? cur.files : []).filter(f => f.kind === 'image');
      if (!latestImgs.length) return;
      const shown = billingTeacherFilter
        ? latestImgs.filter(f => String(f.name || '').includes(billingTeacherFilter) || f.teacher === billingTeacherFilter)
        : latestImgs;
      const hTitle = billingTeacherFilter
        ? `老师核对卡 · ${billingTeacherFilter}（${shown.length}/${latestImgs.length}）`
        : `老师课时核对卡（${latestImgs.length}）`;
      const hActs = make('div', 'ldg-head-actions');
      if (shown.length) {
        const monthTag = String(cur.title || cur.year_month || '').replace(/\s*课时汇总$/, '').trim();
        const folderLabel = billingTeacherFilter ? `${monthTag}_${billingTeacherFilter}_核对卡` : `${monthTag}_老师核对卡`;
        const saveLabel = billingTeacherFilter ? `保存筛选 (${shown.length})` : `一键保存全部 (${shown.length})`;
        const saveAllBtn = makeIconBtn({
          kind: 'folderDown',
          label: saveLabel,
          title: saveLabel,
          cls: 'sm ink',
          id: 'ldg-cards-save-all',
          onClick: btn => void saveAllCardsToDesktop(shown, folderLabel, btn),
        });
        hActs.append(saveAllBtn);
      }
      const newCardBtn = makeIconBtn({
        kind: 'card',
        label: '生成核对卡',
        title: '生成核对卡',
        cls: 'sm',
        onClick: () => openTeacherCardEditor(cur, billingTeacherFilter || ''),
      });
      hActs.append(newCardBtn);
      if (billingTeacherFilter) {
        const showAll = makeIconBtn({
          kind: 'filterOff',
          label: '显示全部',
          title: '显示全部',
          cls: 'sm',
          onClick: () => { billingTeacherFilter = ''; syncTeacherFilterUI(); },
        });
        hActs.append(showAll);
      }
      const sec = makeCollapsibleCard({
        key: 'billing-cards',
        title: hTitle,
        tipText: '原版为月末自动归档件（永不覆盖）；点击「一键保存全部」可一次性存入桌面文件夹或 ZIP 包；点击「编辑」可基于最新在线表重绘并另存编辑版',
        rightEl: hActs,
      });

      if (!shown.length) {
        sec.body.append(make('div', 'ldg-empty', '暂无核对卡'));
        cardsSlot.append(sec.card);
        return;
      }

      const grid = make('div', 'ldg-cards-grid');
      shown.forEach(f => {
        const isEdited = f.variant === 'edited' || /\/edited-/.test(String(f.path || '')) || /（编辑版）/.test(String(f.name || ''));
        const extractedTeacher = f.teacher || (String(f.name || '').match(/^([^\s【\[]+)[【\[]/)?.[1] || '');
        const item = make('div', 'ldg-card-img');
        const thumbBtn = make('button', 'ldg-card-thumb');
        thumbBtn.type = 'button';
        thumbBtn.setAttribute('aria-label', `放大预览 ${f.name}`);
        thumbBtn.onclick = () => openImageLightbox(f);
        const img = make('img');
        img.alt = f.name;
        img.loading = 'lazy';
        thumbBtn.append(img);

        const capRow = make('div', 'ldg-card-cap');
        capRow.append(
          make('span', 'ldg-card-fname', f.name),
          make('span', 'ldg-badge ' + (isEdited ? 'warn' : 'ok'), isEdited ? '编辑版' : '原版')
        );
        const ops = make('div', 'ldg-card-ops');
        const deskBtn = makeIconBtn({
          kind: 'download',
          label: '存到桌面',
          title: '存到桌面',
          cls: 'sm ink',
          onClick: btn => void saveFileToDesktop(f, btn),
        });
        const editBtn = makeIconBtn({
          kind: 'edit',
          label: '编辑',
          title: '编辑核对卡',
          cls: 'sm',
          onClick: () => openTeacherCardEditor(cur, extractedTeacher),
        });
        const zoomBtn = makeIconBtn({
          kind: 'zoom',
          label: '放大',
          title: '放大预览',
          cls: 'sm',
          onClick: () => openImageLightbox(f),
        });
        ops.append(deskBtn, editBtn, zoomBtn);
        item.append(thumbBtn, capRow, ops);
        grid.append(item);
        void getSignedUrl(f.path).then(u => { if (u) img.src = u; }).catch(() => {});
      });
      sec.body.append(grid);
      cardsSlot.append(sec.card);
    }

    function pushUndoSnapshot() {
      sheetDraft.undoStack.push(cloneSheetRecords(sheetDraft.records));
      if (sheetDraft.undoStack.length > 50) sheetDraft.undoStack.shift();
      sheetDraft.redoStack = [];
    }

    function syncSheetMetaUI() {
      if (recTitleEl) {
        recTitleEl.textContent = `在线课时电子表（${sheetDraft.records.length} 节）`;
      }
      if (undoBtn) undoBtn.disabled = sheetDraft.undoStack.length === 0 || sheetDraft.saving;
      if (redoBtn) redoBtn.disabled = sheetDraft.redoStack.length === 0 || sheetDraft.saving;
      if (saveSheetBtn) {
        saveSheetBtn.disabled = !sheetDraft.dirty || sheetDraft.saving;
        const lbl = sheetDraft.saving ? '正在保存…' : (sheetDraft.dirty ? '保存修改到云端' : '已同步云端');
        saveSheetBtn.className = 'ldg-icon-btn sm' + (sheetDraft.dirty ? ' ink' : ' is-done') + (sheetDraft.saving ? ' is-syncing' : '');
        setIconBtnMeta(saveSheetBtn, {kind: sheetDraft.saving ? 'sync' : (sheetDraft.dirty ? 'save' : 'check'), label: lbl, title: lbl});
      }
      if (fxStateEl) {
        fxStateEl.className = 'ldg-fx-state ' + (sheetDraft.dirty ? 'dirty' : 'clean');
        fxStateEl.textContent = sheetDraft.dirty ? '● 有未保存修改 (Ctrl+S)' : '已同步云端';
      }
      renderStatsSlot();
      renderBarsSlot();
      refreshTeacherSelectOptions();
    }

    function syncFormulaBar() {
      if (!fxRefEl || !fxInputEl) return;
      const rowIdx = sheetDraft.records.findIndex(r => r._rid === sheetDraft.activeRid);
      const col = SHEET_COLS[sheetDraft.activeCol];
      if (rowIdx < 0 || !col) {
        fxRefEl.textContent = '未选中';
        fxInputEl.value = '';
        fxInputEl.disabled = true;
        return;
      }
      const row = sheetDraft.records[rowIdx];
      fxRefEl.textContent = `${col.letter}${rowIdx + 1} · ${col.label}`;
      fxInputEl.disabled = false;
      const val = col.key === 'hours' ? fmtHours(row.hours) : String(row[col.key] ?? '');
      if (document.activeElement !== fxInputEl) fxInputEl.value = val;
    }

    function applyCellValue(rid, colIdx, rawVal, {pushHistory = true} = {}) {
      const row = sheetDraft.records.find(r => r._rid === rid);
      const col = SHEET_COLS[colIdx];
      if (!row || !col) return {changed: false};
      let nextVal = String(rawVal ?? '').trim();
      let parsed = nextVal;
      if (col.key === 'count') {
        const n = Number(nextVal);
        if (!Number.isFinite(n) || n < 1) return {changed: false, error: '人数须为 ≥ 1 的整数'};
        parsed = Math.round(n);
      } else if (col.key === 'hours') {
        const n = Number(nextVal);
        if (!Number.isFinite(n) || n < 0 || n > 9999.99) return {changed: false, error: '课时须为 ≥ 0 的有效数字'};
        parsed = Math.round(n * 100) / 100;
      }
      if (row[col.key] === parsed) return {changed: false};
      if (pushHistory) pushUndoSnapshot();
      const oldDateWeekday = col.key === 'date' ? deriveWeekday(row.date) : '';
      row[col.key] = parsed;
      if (col.key === 'date') {
        const nextWd = deriveWeekday(parsed);
        if (nextWd && (!row.weekday || row.weekday === oldDateWeekday)) {
          row.weekday = nextWd;
        }
      }
      sheetDraft.dirty = true;
      return {changed: true};
    }

    async function saveBillingSheet() {
      if (sheetDraft.saving || !sheetDraft.dirty) return;
      const c = client();
      if (!c) { showActionError('尚未登录云端，请先登录后重试'); return; }
      clearActionError();
      clearActionInfo();
      sheetDraft.saving = true;
      syncSheetMetaUI();
      try {
        const cleanRecords = stripSheetRecords(sheetDraft.records);
        const comp = recomputeBillingBreakdown(cleanRecords, {yearMonth: cur.year_month});
        const nextMeta = {
          ...(cur.meta || {}),
          rows: comp.rows,
          hours: comp.hours,
          teachers: comp.teachers,
          teacher_breakdown: comp.teacher_breakdown,
          student_breakdown: comp.student_breakdown,
          records: cleanRecords,
          ...(isForecast ? {
            completed_rows: comp.completed_rows,
            completed_hours: comp.completed_hours,
            upcoming_rows: comp.upcoming_rows,
            upcoming_hours: comp.upcoming_hours,
            commission: comp.commission,
            completed_commission: comp.completed_commission,
          } : (cur.meta?.commission ? {commission: comp.commission} : {})),
        };
        const res = await c.from('wayon_billing_months')
          .update({meta: nextMeta, verified_at: new Date().toISOString()})
          .eq('year_month', cur.year_month);
        if (res?.error) throw res.error;
        cur.meta = nextMeta;
        sheetDraft.dirty = false;
        showActionInfo(`已保存「${cur.title || cur.year_month}」在线课时表（${comp.rows} 节 · 共 ${fmtHours(comp.hours)}h）到云端`);
        announcePolite('课时表修改已保存到云端');
      } catch (err) {
        showActionError('保存课时表失败：' + String(err?.message || err || '请稍后重试'));
      } finally {
        sheetDraft.saving = false;
        syncSheetMetaUI();
      }
    }

    function getVisibleRowElements() {
      return sheetTbodyEl ? [...sheetTbodyEl.children].filter(tr => tr.tagName === 'TR') : [];
    }

    function updateFooterTotals() {
      const trs = getVisibleRowElements();
      let sumHrs = 0;
      trs.forEach((tr, idx) => {
        const rn = tr.querySelector('th.ldg-rownum');
        if (rn) rn.textContent = String(idx + 1);
        const rec = sheetDraft.records.find(r => r._rid === tr.dataset.rid);
        if (rec) sumHrs = Math.round((sumHrs + num(rec.hours)) * 100) / 100;
      });
      if (sheetFootCountEl) sheetFootCountEl.textContent = `合计 ${trs.length} / ${sheetDraft.records.length} 节`;
      if (sheetFootHoursEl) sheetFootHoursEl.textContent = `${fmtHours(sumHrs)}h`;
      const subEl = recordsSlot.querySelector('.ldg-subtotal-main');
      if (subEl) subEl.textContent = `当前显示 ${trs.length} / ${sheetDraft.records.length} 节 · 合计 ${fmtHours(sumHrs)} 课时`;
    }

    function findCellEl(rid, colIdx) {
      if (!sheetTbodyEl || !rid) return null;
      return sheetTbodyEl.querySelector(`td.ldg-cell[data-rid="${rid}"][data-col="${colIdx}"]`);
    }

    function selectCell(rid, colIdx, {focusCell = true} = {}) {
      const clampedCol = Math.max(0, Math.min(SHEET_COLS.length - 1, colIdx));
      if (sheetTbodyEl) {
        const prev = sheetTbodyEl.querySelector('td.ldg-cell.sel');
        if (prev) prev.classList.remove('sel');
      }
      sheetDraft.activeRid = rid;
      sheetDraft.activeCol = clampedCol;
      sheetDraft.editing = false;
      const td = findCellEl(rid, clampedCol);
      if (td) {
        td.classList.add('sel');
        if (focusCell) td.focus?.();
      }
      syncFormulaBar();
    }

    function moveSelection(dRow, dCol) {
      const trs = getVisibleRowElements();
      if (!trs.length) return;
      let rIdx = trs.findIndex(tr => tr.dataset.rid === sheetDraft.activeRid);
      if (rIdx < 0) rIdx = 0;
      let cIdx = sheetDraft.activeCol + dCol;
      if (cIdx >= SHEET_COLS.length) { cIdx = 0; rIdx += 1; }
      else if (cIdx < 0) { cIdx = SHEET_COLS.length - 1; rIdx -= 1; }
      rIdx = Math.max(0, Math.min(trs.length - 1, rIdx + dRow));
      selectCell(trs[rIdx].dataset.rid, cIdx, {focusCell: true});
    }

    function renderCellDisplay(td, row, col) {
      td.classList.remove('editing');
      const val = col.key === 'hours' ? fmtHours(row.hours) : String(row[col.key] ?? '');
      td.dataset.value = col.type === 'number' ? String(num(row[col.key])) : val;
      td.textContent = val;
      if (isForecast && col.key === 'date' && row.phase === 'upcoming') {
        td.append(make('span', 'ldg-phase-tag', '待上'));
      }
    }

    function startEditCell(rid, colIdx, initialText = null) {
      const row = sheetDraft.records.find(r => r._rid === rid);
      const col = SHEET_COLS[colIdx];
      const td = findCellEl(rid, colIdx);
      if (!row || !col || !td) return;
      selectCell(rid, colIdx, {focusCell: false});
      sheetDraft.editing = true;
      td.classList.add('editing');
      td.textContent = '';
      const inp = make('input', 'ldg-cell-input');
      inp.type = 'text';
      inp.setAttribute('aria-label', `${col.label}编辑框`);
      const orig = col.key === 'hours' ? fmtHours(row.hours) : String(row[col.key] ?? '');
      inp.value = initialText !== null ? initialText : orig;
      td.append(inp);
      inp.focus?.();
      if (initialText === null && typeof inp.select === 'function') inp.select();

      let done = false;
      const finish = (commit, moveDir = null) => {
        if (done) return;
        done = true;
        sheetDraft.editing = false;
        if (commit) {
          const res = applyCellValue(rid, colIdx, inp.value, {pushHistory: true});
          if (res.error) showActionError(res.error);
          else clearActionError();
          renderCellDisplay(td, row, col);
          if (col.key === 'date') {
            const wdTd = findCellEl(rid, 1);
            if (wdTd) renderCellDisplay(wdTd, row, SHEET_COLS[1]);
          }
          if (res.changed) {
            updateFooterTotals();
            syncSheetMetaUI();
          }
        } else {
          renderCellDisplay(td, row, col);
        }
        syncFormulaBar();
        if (moveDir) moveSelection(moveDir[0], moveDir[1]);
        else td.focus?.();
      };

      inp.addEventListener('keydown', e => {
        if (e.isComposing) return;
        if ((e.metaKey || e.ctrlKey) && String(e.key || '').toLowerCase() === 's') {
          e.preventDefault(); e.stopPropagation(); finish(true, null); void saveBillingSheet(); return;
        }
        if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); finish(true, [e.shiftKey ? -1 : 1, 0]); }
        else if (e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); finish(true, [0, e.shiftKey ? -1 : 1]); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false, null); }
      });
      inp.addEventListener('blur', () => finish(true, null));
    }

    function handleSheetPaste(rid, startColIdx, rawText) {
      const text = String(rawText || '').replace(/\r\n?/g, '\n');
      if (!text) return;
      const lines = text.split('\n');
      if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
      const matrix = lines.map(l => l.split('\t'));
      const trs = getVisibleRowElements();
      const startVisibleIdx = trs.findIndex(tr => tr.dataset.rid === rid);
      if (startVisibleIdx < 0) return;
      pushUndoSnapshot();
      let changedAny = false;
      for (let rOff = 0; rOff < matrix.length; rOff++) {
        let targetRow;
        if (startVisibleIdx + rOff < trs.length) {
          const targetRid = trs[startVisibleIdx + rOff].dataset.rid;
          targetRow = sheetDraft.records.find(r => r._rid === targetRid);
        } else {
          targetRow = normalizeSheetRow({date: '', weekday: '', time: '', teacher: '', student: '', subject: '', kind: '', count: 1, hours: 0, location: '', note: ''});
          sheetDraft.records.push(targetRow);
          changedAny = true;
        }
        if (!targetRow) continue;
        const cells = matrix[rOff];
        for (let cOff = 0; cOff < cells.length; cOff++) {
          const cIdx = startColIdx + cOff;
          if (cIdx >= SHEET_COLS.length) break;
          const res = applyCellValue(targetRow._rid, cIdx, cells[cOff], {pushHistory: false});
          if (res.changed) changedAny = true;
        }
      }
      if (changedAny) {
        sheetDraft.dirty = true;
        syncSheetMetaUI();
        renderRecordsRows();
        selectCell(rid, startColIdx, {focusCell: true});
      } else {
        sheetDraft.undoStack.pop();
      }
    }

    function insertRowAfter(afterRid = null) {
      pushUndoSnapshot();
      const idx = afterRid ? sheetDraft.records.findIndex(r => r._rid === afterRid) : sheetDraft.records.length - 1;
      const refRow = idx >= 0 ? sheetDraft.records[idx] : null;
      const newRow = normalizeSheetRow({
        date: refRow?.date || `${cur.year_month}-01`,
        weekday: refRow?.weekday || deriveWeekday(`${cur.year_month}-01`),
        time: '',
        teacher: billingTeacherFilter || refRow?.teacher || '',
        student: '',
        subject: '',
        kind: '',
        count: 1,
        hours: 2,
        location: refRow?.location || '深圳维安教育线下',
        note: '',
      });
      if (idx >= 0) sheetDraft.records.splice(idx + 1, 0, newRow);
      else sheetDraft.records.push(newRow);
      sheetDraft.dirty = true;
      sheetDraft.activeRid = newRow._rid;
      sheetDraft.activeCol = 4;
      syncSheetMetaUI();
      renderRecordsRows();
      selectCell(newRow._rid, 4, {focusCell: true});
    }

    function deleteRowByRid(rid) {
      const idx = sheetDraft.records.findIndex(r => r._rid === rid);
      if (idx < 0) return;
      pushUndoSnapshot();
      sheetDraft.records.splice(idx, 1);
      sheetDraft.dirty = true;
      if (sheetDraft.activeRid === rid) {
        const nextRow = sheetDraft.records[Math.min(idx, sheetDraft.records.length - 1)] || null;
        sheetDraft.activeRid = nextRow ? nextRow._rid : null;
      }
      syncSheetMetaUI();
      renderRecordsRows();
      if (sheetDraft.activeRid) selectCell(sheetDraft.activeRid, sheetDraft.activeCol, {focusCell: false});
      else syncFormulaBar();
    }

    function sortSheetInPlace(colIdx) {
      if (!sheetTableEl || !sheetTbodyEl) return;
      const headers = sheetTableEl.querySelectorAll('thead th[data-col-idx]');
      const targetTh = [...headers].find(th => Number(th.dataset.colIdx) === colIdx);
      if (!targetTh) return;
      const nextDir = targetTh.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
      headers.forEach(th => th.removeAttribute('aria-sort'));
      targetTh.setAttribute('aria-sort', nextDir);
      sortState = {colIdx, dir: nextDir};
      const col = SHEET_COLS[colIdx];
      const factor = nextDir === 'ascending' ? 1 : -1;
      const rows = getVisibleRowElements();
      const keyed = rows.map(tr => {
        const cell = tr.querySelector(`td.ldg-cell[data-col="${colIdx}"]`);
        const raw = cell?.dataset?.value ?? cell?.textContent ?? '';
        return {tr, val: col.type === 'number' ? num(raw) : String(raw)};
      });
      keyed.sort((a, b) => factor * (col.type === 'number' ? (a.val - b.val) : SHEET_COLLATOR.compare(a.val, b.val)));
      for (const item of keyed) {
        if (typeof sheetTbodyEl.moveBefore === 'function') sheetTbodyEl.moveBefore(item.tr, null);
        else sheetTbodyEl.append(item.tr);
      }
      updateFooterTotals();
      announcePolite(`已按${col.label}${nextDir === 'ascending' ? '升序' : '降序'}排列，共 ${rows.length} 行`);
    }

    function renderRecordsRows() {
      recordsSlot.textContent = '';
      sheetTableEl = null;
      sheetTbodyEl = null;
      const needle = billingSearchQuery.trim().toLowerCase();
      const filtered = sheetDraft.records.filter(r => {
        if (billingTeacherFilter && r.teacher !== billingTeacherFilter) return false;
        if (isForecast && billingPhaseFilter !== 'all' && r.phase !== billingPhaseFilter) return false;
        if (needle) {
          const hay = `${r.date || ''} ${r.weekday || ''} ${r.time || ''} ${r.teacher || ''} ${r.student || ''} ${r.subject || ''} ${r.kind || ''} ${r.location || ''} ${r.note || ''}`.toLowerCase();
          if (!hay.includes(needle)) return false;
        }
        return true;
      });
      if (sortState.colIdx >= 0 && sortState.dir && SHEET_COLS[sortState.colIdx]) {
        const sCol = SHEET_COLS[sortState.colIdx];
        const factor = sortState.dir === 'ascending' ? 1 : -1;
        filtered.sort((a, b) => {
          const va = sCol.type === 'number' ? num(a[sCol.key]) : String(a[sCol.key] ?? '');
          const vb = sCol.type === 'number' ? num(b[sCol.key]) : String(b[sCol.key] ?? '');
          return factor * (sCol.type === 'number' ? (va - vb) : SHEET_COLLATOR.compare(va, vb));
        });
      }
      const totalHrs = Math.round(filtered.reduce((s, r) => s + num(r.hours), 0) * 100) / 100;
      const sub = make('div', 'ldg-subtotal');
      const subMain = make('span', 'ldg-subtotal-main', `当前显示 ${filtered.length} / ${sheetDraft.records.length} 节 · 合计 ${fmtHours(totalHrs)} 课时`);
      const subSrc = make('span', '', billingTeacherFilter ? `筛选：${billingTeacherFilter}` : (cur.meta?.master_file ? `来源：${cur.meta.master_file}` : ''));
      sub.append(subMain, subSrc);
      recordsSlot.append(sub);

      if (!filtered.length) {
        const empty = make('div', 'ldg-empty');
        empty.append(make('span', '', sheetDraft.records.length ? '无匹配记录' : '暂无课时记录'));
        if (billingTeacherFilter || (isForecast && billingPhaseFilter !== 'all') || billingSearchQuery.trim()) {
          const clr = makeIconBtn({
            kind: 'filterOff',
            label: '清空筛选',
            title: '清空筛选',
            cls: 'sm',
            onClick: () => {
              billingTeacherFilter = '';
              billingPhaseFilter = 'all';
              billingSearchQuery = '';
              const inp = document.getElementById('ldg-billing-search');
              if (inp) inp.value = '';
              syncTeacherFilterUI();
            },
          });
          empty.append(clr);
        }
        recordsSlot.append(empty);
        syncFormulaBar();
        return;
      }

      const sheetWrap = make('div', 'ldg-sheet-wrap');
      sheetWrap.tabIndex = 0;
      sheetWrap.setAttribute('role', 'region');
      sheetWrap.setAttribute('aria-labelledby', 'ldg-sheet-caption');

      const tbl = make('table', 'ldg-sheet');
      tbl.id = 'ldg-billing-sheet';
      const cap = make('caption', '', `${cur.title || cur.year_month} 可编辑课时电子表格`);
      cap.id = 'ldg-sheet-caption';
      tbl.append(cap);

      const thead = make('thead');
      const htr = make('tr');
      const rnTh = make('th', 'ldg-rownum-col', '#');
      rnTh.scope = 'col';
      htr.append(rnTh);

      SHEET_COLS.forEach((col, cIdx) => {
        const th = make('th');
        th.scope = 'col';
        th.dataset.colIdx = String(cIdx);
        th.dataset.type = col.type;
        th.style.minWidth = col.minW + 'px';
        if (sortState.colIdx === cIdx && sortState.dir) th.setAttribute('aria-sort', sortState.dir);
        const btn = make('button', 'ldg-sort-btn');
        btn.type = 'button';
        const left = make('span');
        left.append(make('span', 'ldg-col-letter', col.letter), document.createTextNode(col.label));
        const icon = make('span', 'ldg-sort-icon');
        icon.setAttribute('aria-hidden', 'true');
        btn.append(left, icon);
        btn.onclick = () => sortSheetInPlace(cIdx);
        th.append(btn);
        htr.append(th);
      });

      const opTh = make('th', '', '行');
      opTh.scope = 'col';
      opTh.style.minWidth = '60px';
      htr.append(opTh);
      thead.append(htr);

      const tbody = make('tbody');
      filtered.forEach((r, idx) => {
        const tr = make('tr');
        tr.dataset.rid = r._rid;
        const rn = make('th', 'ldg-rownum', String(idx + 1));
        rn.scope = 'row';
        tr.append(rn);

        SHEET_COLS.forEach((col, cIdx) => {
          const td = make('td', 'ldg-cell' + (col.cls ? ' ' + col.cls : ''));
          td.tabIndex = 0;
          td.dataset.rid = r._rid;
          td.dataset.col = String(cIdx);
          renderCellDisplay(td, r, col);
          if (sheetDraft.activeRid === r._rid && sheetDraft.activeCol === cIdx) td.classList.add('sel');

          td.onclick = () => {
            if (sheetDraft.editing && sheetDraft.activeRid === r._rid && sheetDraft.activeCol === cIdx) return;
            selectCell(r._rid, cIdx, {focusCell: true});
          };
          td.ondblclick = () => startEditCell(r._rid, cIdx);
          td.addEventListener('keydown', e => {
            if (sheetDraft.editing) return;
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); void saveBillingSheet(); return; }
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
              e.preventDefault();
              if (e.shiftKey) redoBtn?.click();
              else undoBtn?.click();
              return;
            }
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redoBtn?.click(); return; }
            if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); startEditCell(r._rid, cIdx); return; }
            if (e.key === 'Tab') { e.preventDefault(); moveSelection(0, e.shiftKey ? -1 : 1); return; }
            if (e.key === 'ArrowRight') { e.preventDefault(); moveSelection(0, 1); return; }
            if (e.key === 'ArrowLeft') { e.preventDefault(); moveSelection(0, -1); return; }
            if (e.key === 'ArrowDown') { e.preventDefault(); moveSelection(1, 0); return; }
            if (e.key === 'ArrowUp') { e.preventDefault(); moveSelection(-1, 0); return; }
            if (e.key === 'Backspace' || e.key === 'Delete') {
              e.preventDefault();
              const clearVal = col.key === 'count' ? '1' : (col.key === 'hours' ? '0' : '');
              const res = applyCellValue(r._rid, cIdx, clearVal, {pushHistory: true});
              if (res.changed) {
                renderCellDisplay(td, r, col);
                updateFooterTotals();
                syncSheetMetaUI();
                syncFormulaBar();
              }
              return;
            }
            if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.length === 1) {
              e.preventDefault();
              startEditCell(r._rid, cIdx, e.key);
            }
          });
          td.addEventListener('paste', e => {
            if (sheetDraft.editing) return;
            const clip = e.clipboardData?.getData?.('text/plain');
            if (clip) {
              e.preventDefault();
              handleSheetPaste(r._rid, cIdx, clip);
            }
          });
          tr.append(td);
        });

        const opTd = make('td', 'ldg-row-ops');
        const addBelow = make('button', 'ldg-row-op-btn', '＋');
        addBelow.type = 'button';
        addBelow.title = '在下方插入一行';
        addBelow.setAttribute('data-tip', '在下方插入一行');
        addBelow.setAttribute('aria-label', `在第 ${idx + 1} 行下方插入新行`);
        addBelow.onclick = () => insertRowAfter(r._rid);
        const delRow = make('button', 'ldg-row-op-btn del', '×');
        delRow.type = 'button';
        delRow.title = '删除这一行（可撤销）';
        delRow.setAttribute('data-tip', '删除这一行（可撤销）');
        delRow.setAttribute('aria-label', `删除第 ${idx + 1} 行`);
        delRow.onclick = () => deleteRowByRid(r._rid);
        opTd.append(addBelow, delRow);
        tr.append(opTd);
        tbody.append(tr);
      });

      const tfoot = make('tfoot');
      const ftr = make('tr');
      const fNum = make('td', '', 'Σ');
      fNum.style.textAlign = 'center';
      const fCount = make('td', '', `合计 ${filtered.length} / ${sheetDraft.records.length} 节`);
      fCount.colSpan = 8;
      sheetFootCountEl = fCount;
      const fHrs = make('td', '', `${fmtHours(totalHrs)}h`);
      fHrs.style.textAlign = 'right';
      sheetFootHoursEl = fHrs;
      const fTail = make('td', '', '');
      fTail.colSpan = 3;
      ftr.append(fNum, fCount, fHrs, fTail);
      tfoot.append(ftr);

      tbl.append(thead, tbody, tfoot);
      sheetWrap.append(tbl);
      recordsSlot.append(sheetWrap);
      sheetTableEl = tbl;
      sheetTbodyEl = tbody;

      if (!sheetDraft.activeRid || !filtered.some(r => r._rid === sheetDraft.activeRid)) {
        sheetDraft.activeRid = filtered[0]._rid;
        sheetDraft.activeCol = 0;
        const firstTd = findCellEl(sheetDraft.activeRid, 0);
        if (firstTd) firstTd.classList.add('sel');
      }
      syncFormulaBar();
    }

    const hasActiveSheetFilter = () => Boolean(billingTeacherFilter || (isForecast && billingPhaseFilter !== 'all') || billingSearchQuery.trim());
    const syncTeacherFilterUI = () => {
      for (const [tName, rowBtn] of barBtnMap) {
        const active = billingTeacherFilter === tName;
        rowBtn.classList.toggle('on', active);
        rowBtn.setAttribute('aria-pressed', String(active));
      }
      if (teacherSelectEl && teacherSelectEl.value !== billingTeacherFilter) {
        teacherSelectEl.value = billingTeacherFilter;
      }
      if (phaseSelectEl && phaseSelectEl.value !== billingPhaseFilter) {
        phaseSelectEl.value = billingPhaseFilter;
      }
      if (clearFilterBtn) {
        clearFilterBtn.hidden = !hasActiveSheetFilter();
      }
      renderCardsSection();
      renderRecordsRows();
    };

    wrap.append(auditSlot, statsSlot, barsSlot, cardsSlot);
    renderStatsSlot();
    renderBarsSlot();
    renderCardsSection();

    // Google Sheets-style editable table card (always available so user can add/edit rows even on empty months)
    recTitleEl = make('h3', '', `在线课时电子表（${sheetDraft.records.length} 节）`);
    const recHeadActs = make('div', 'ldg-head-actions');
    const recDlXlsxBtn = makeIconBtn({
      kind: 'xlsx',
      label: '下载总课时表 (.xlsx)',
      title: '下载总课时表 (.xlsx)',
      cls: 'sm',
      id: 'ldg-sheet-download-xlsx',
      onClick: btn => triggerTotalXlsxDownload(btn),
    });
    recHeadActs.append(recDlXlsxBtn);
    const recSec = makeCollapsibleCard({
      key: 'billing-sheet',
      titleEl: recTitleEl,
      tipText: '单击选中，双击或回车编辑，支持方向键/Tab/撤销重做与 Excel/Google 表格粘贴；保存同步云端，不影响月末原版 Excel；点击右侧按钮可一键下载标准 .xlsx 总课时表',
      rightEl: recHeadActs,
    });
    const recCard = recSec.card;
    const recBody = recSec.body;

    const tBar = make('div', 'ldg-sheet-toolbar');
    const filterGrp = make('div', 'ldg-toolbar');
    filterGrp.style.flex = '1 1 320px';

    teacherSelectEl = make('select', 'ldg-month-select');
    teacherSelectEl.id = 'ldg-billing-teacher';
    teacherSelectEl.setAttribute('aria-label', '按讲师筛选课时明细');
    refreshTeacherSelectOptions();
    teacherSelectEl.addEventListener('change', () => {
      billingTeacherFilter = teacherSelectEl.value;
      syncTeacherFilterUI();
    });

    if (isForecast) {
      phaseSelectEl = make('select', 'ldg-month-select');
      phaseSelectEl.id = 'ldg-billing-phase';
      phaseSelectEl.setAttribute('aria-label', '按上课进度筛选课时明细');
      const comp0 = currentComputed();
      [
        ['all', `全部 (${comp0.rows})`],
        ['done', `已上 (${comp0.completed_rows})`],
        ['upcoming', `待上 (${comp0.upcoming_rows})`],
      ].forEach(([val, lbl]) => {
        const opt = make('option', '', lbl);
        opt.value = val;
        if (val === billingPhaseFilter) opt.selected = true;
        phaseSelectEl.append(opt);
      });
      phaseSelectEl.addEventListener('change', () => {
        billingPhaseFilter = phaseSelectEl.value;
        syncTeacherFilterUI();
      });
    }

    const q = make('input', 'ldg-search');
    q.id = 'ldg-billing-search';
    q.type = 'search';
    q.placeholder = '搜学生 / 科目 / 老师 / 日期 / 备注…';
    q.value = billingSearchQuery;
    let composing = false;
    q.addEventListener('compositionstart', () => { composing = true; });
    q.addEventListener('compositionend', () => {
      composing = false;
      billingSearchQuery = q.value;
      if (clearFilterBtn) clearFilterBtn.hidden = !hasActiveSheetFilter();
      renderRecordsRows();
    });
    q.addEventListener('input', () => {
      if (composing) return;
      billingSearchQuery = q.value;
      if (clearFilterBtn) clearFilterBtn.hidden = !hasActiveSheetFilter();
      renderRecordsRows();
    });

    clearFilterBtn = makeIconBtn({
      kind: 'filterOff',
      label: '清空筛选',
      title: '清空筛选',
      cls: 'sm',
      onClick: () => {
        billingTeacherFilter = '';
        billingPhaseFilter = 'all';
        billingSearchQuery = '';
        q.value = '';
        syncTeacherFilterUI();
      },
    });
    clearFilterBtn.hidden = !hasActiveSheetFilter();
    if (phaseSelectEl) filterGrp.append(teacherSelectEl, phaseSelectEl, q, clearFilterBtn);
    else filterGrp.append(teacherSelectEl, q, clearFilterBtn);

    const sheetActs = make('div', 'ldg-sheet-actions');
    const addRowBtn = makeIconBtn({
      kind: 'plus',
      label: '加一行',
      title: '加一行',
      cls: 'sm',
      id: 'ldg-sheet-add-row',
      onClick: () => insertRowAfter(sheetDraft.activeRid),
    });

    undoBtn = makeIconBtn({
      kind: 'undo',
      label: '撤销',
      title: '撤销 (Ctrl+Z)',
      cls: 'sm',
      id: 'ldg-sheet-undo',
      onClick: () => {
        if (!sheetDraft.undoStack.length || sheetDraft.saving) return;
        sheetDraft.redoStack.push(cloneSheetRecords(sheetDraft.records));
        sheetDraft.records = sheetDraft.undoStack.pop();
        sheetDraft.dirty = true;
        syncSheetMetaUI();
        renderRecordsRows();
      },
    });

    redoBtn = makeIconBtn({
      kind: 'redo',
      label: '重做',
      title: '重做 (Ctrl+Shift+Z)',
      cls: 'sm',
      id: 'ldg-sheet-redo',
      onClick: () => {
        if (!sheetDraft.redoStack.length || sheetDraft.saving) return;
        sheetDraft.undoStack.push(cloneSheetRecords(sheetDraft.records));
        sheetDraft.records = sheetDraft.redoStack.pop();
        sheetDraft.dirty = true;
        syncSheetMetaUI();
        renderRecordsRows();
      },
    });

    const expBtn = makeIconBtn({
      kind: 'csv',
      label: '导出编辑版 CSV',
      title: '导出编辑版 CSV',
      cls: 'sm',
      id: 'ldg-sheet-export',
      onClick: () => {
        exportSheetCsv(`${cur.title || cur.year_month}_在线编辑版`, sheetDraft.records);
        showActionInfo('已导出编辑版 CSV（可用 Excel 或 Google 表格打开）');
      },
    });

    saveSheetBtn = makeIconBtn({
      kind: 'check',
      label: '已同步云端',
      title: '已同步云端',
      cls: 'sm is-done',
      id: 'ldg-sheet-save',
      onClick: () => void saveBillingSheet(),
    });

    sheetActs.append(addRowBtn, undoBtn, redoBtn, expBtn, saveSheetBtn);
    tBar.append(filterGrp, sheetActs);

    const fxBar = make('div', 'ldg-fx-bar');
    fxBar.id = 'ldg-sheet-fx';
    fxRefEl = make('span', 'ldg-fx-ref', '未选中');
    const fxSym = make('span', 'ldg-fx-sym', 'fx');
    fxInputEl = make('input', 'ldg-fx-input');
    fxInputEl.id = 'ldg-sheet-fx-input';
    fxInputEl.type = 'text';
    fxInputEl.placeholder = '点击下方任意单元格，可在此或格内直接编辑…';
    fxInputEl.setAttribute('aria-label', '公式栏：编辑当前选中单元格内容');
    fxInputEl.addEventListener('change', () => {
      if (!sheetDraft.activeRid) return;
      const res = applyCellValue(sheetDraft.activeRid, sheetDraft.activeCol, fxInputEl.value, {pushHistory: true});
      if (res.error) { showActionError(res.error); syncFormulaBar(); return; }
      clearActionError();
      const row = sheetDraft.records.find(r => r._rid === sheetDraft.activeRid);
      const td = findCellEl(sheetDraft.activeRid, sheetDraft.activeCol);
      if (row && td) renderCellDisplay(td, row, SHEET_COLS[sheetDraft.activeCol]);
      if (row && SHEET_COLS[sheetDraft.activeCol].key === 'date') {
        const wdTd = findCellEl(sheetDraft.activeRid, 1);
        if (wdTd) renderCellDisplay(wdTd, row, SHEET_COLS[1]);
      }
      if (res.changed) {
        updateFooterTotals();
        syncSheetMetaUI();
      }
    });
    fxInputEl.addEventListener('keydown', e => {
      if (e.isComposing) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        fxInputEl.dispatchEvent?.(new Event('change'));
        moveSelection(1, 0);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saveBillingSheet();
      }
    });
    fxStateEl = make('span', 'ldg-fx-state clean', '已同步云端');
    fxBar.append(fxRefEl, fxSym, fxInputEl, fxStateEl);

    recBody.append(tBar, fxBar, recordsSlot);
    wrap.append(recCard);
    syncSheetMetaUI();
    renderRecordsRows();

    if (docs.length) {
      const excelSec = makeCollapsibleCard({
        key: 'billing-excel',
        title: `原版归档 Excel（${docs.length}）`,
        tipText: '月末归档的原始微软 .xlsx 文件（只读原件永久保留，与上方在线编辑表相互独立）',
      });
      const row = make('div', 'ldg-files');
      docs.forEach(f => {
        const sz = fmtBytes(f.size);
        const btn = make('button', 'ldg-btn' + (f.is_master ? ' ldg-btn-tonal' : ''), `原版 ${f.name}${sz ? ` (${sz})` : ''}`);
        btn.type = 'button';
        btn.onclick = () => void downloadSignedFile(f, btn);
        row.append(btn);
      });
      excelSec.body.append(row);
      wrap.append(excelSec.card);
    }

    if (cur.summary_md) {
      const safeSummary = sanitizeAcademicSummaryMd(cur.summary_md);
      if (safeSummary) {
        const comp = currentComputed();
        const hasInteractive = comp.teacher_breakdown.length > 0 || sheetDraft.records.length > 0;
        const sumSec = makeCollapsibleCard({
          key: 'billing-summary',
          title: isForecast ? '课时预计' : '月度汇总报告',
          defaultOpen: !hasInteractive,
        });
        sumSec.body.append(renderMarkdownNode(safeSummary, cur.title || cur.year_month));
        wrap.append(sumSec.card);
      }
    }
  }

  function renderBillingTab(wrap) {
    const subBar = make('div', 'ldg-subbar ldg-billing-bar');
    const leftGrp = make('div', 'ldg-billing-bar-left');
    const rightGrp = make('div', 'ldg-billing-bar-right');
    const subPills = make('div', 'ldg-seg-pills');
    const views = [
      ['monthly', '维安月度总课时'],
      ['longterm', '长期学员台账'],
    ];
    views.forEach(([vid, lbl]) => {
      const b = make('button', 'ldg-pill' + (billingView === vid ? ' on' : ''), lbl);
      b.id = 'ldg-billing-view-' + vid;
      b.type = 'button';
      b.setAttribute('aria-pressed', String(billingView === vid));
      b.onclick = () => {
        if (vid === 'longterm' && billingView !== 'longterm') selectedLtMonth = '';
        billingView = vid;
        render();
      };
      subPills.append(b);
    });
    leftGrp.append(subPills);
    subBar.append(leftGrp, rightGrp);
    wrap.append(subBar);

    if (billingView === 'longterm') {
      renderLongTermView(wrap, {subBar, leftGrp, rightGrp});
      rightGrp.append(makeInfoTip('原版 Excel 每月末最后一天 07:35 自动归档更新；双保险永久保留：Supabase 私有云 + 私有 GitHub 仓库', {align: 'right', placement: 'bottom'}));
    } else {
      renderMonthlyBillingView(wrap, {subBar, leftGrp, rightGrp});
      rightGrp.append(makeInfoTip('双保险永久保留：Supabase 私有云 + 私有 GitHub 仓库', {align: 'right', placement: 'bottom'}));
    }
  }

  function renderLeaveTab(wrap) {
    const statsSlot = make('div', 'ldg-rows-slot');
    statsSlot.id = 'ldg-leave-stats-slot';
    function renderLeaveStats() {
      statsSlot.textContent = '';
      const totalProd = store.leave.reduce((s, r) => s + num(r.produced_days), 0);
      const totalUsed = store.leave.reduce((s, r) => s + num(r.used_days), 0);
      const remaining = Math.round((totalProd - totalUsed) * 100) / 100;
      const stats = make('div', 'ldg-stats');
      [
        ['累计产生调休', fmtDays(totalProd) + ' 天', ''],
        ['已休天数', fmtDays(totalUsed) + ' 天', 'ok'],
        ['当前剩余可休', fmtDays(remaining) + ' 天', remaining > 0 ? 'accent' : ''],
      ].forEach(([l, v, cls]) => {
        const s = make('div', 'ldg-stat');
        s.append(make('span', 'ldg-stat-label', l), make('span', 'ldg-stat-val ' + cls, v));
        stats.append(s);
      });
      statsSlot.append(stats);
    }
    wrap.append(statsSlot);
    renderLeaveStats();

    const bar = make('div', 'ldg-toolbar');
    const pills = make('div', 'ldg-pills');
    const pillBtns = new Map();
    const syncPills = () => {
      for (const [k, b] of pillBtns) {
        const active = leaveFilter === k;
        b.classList.toggle ? b.classList.toggle('on', active) : (active ? b.classList.add('on') : b.classList.remove('on'));
        b.setAttribute('aria-pressed', String(active));
      }
    };
    const rowsSlot = make('div', 'ldg-rows-slot');
    rowsSlot.id = 'ldg-leave-rows';
    [['all', '全部'], ['open', '待调休'], ['done', '已休完']].forEach(([k, lbl]) => {
      const b = make('button', 'ldg-pill' + (leaveFilter === k ? ' on' : ''), lbl);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(leaveFilter === k));
      b.onclick = () => { leaveFilter = k; syncPills(); renderLeaveRows(); };
      pillBtns.set(k, b);
      pills.append(b);
    });
    const q = make('input', 'ldg-search');
    q.id = 'ldg-leave-search';
    q.type = 'search';
    q.placeholder = '搜事项 / 日期 / 备注…';
    q.value = leaveQuery;
    let composing = false;
    q.addEventListener('compositionstart', () => { composing = true; });
    q.addEventListener('compositionend', () => { composing = false; leaveQuery = q.value; renderLeaveRows(); });
    q.addEventListener('input', () => { if (composing) return; leaveQuery = q.value; renderLeaveRows(); });
    const addBtn = makeIconBtn({
      kind: 'plus',
      label: '记一条加班',
      title: '记一条加班',
      cls: 'ink',
      onClick: () => openLeaveDialog(null),
    });
    bar.append(pills, q, addBtn, makeInfoTip('点击单元格即可原位修改，回车或失焦自动保存并重算剩余调休', {align: 'right'}));
    wrap.append(bar, rowsSlot);

    function renderLeaveRows() {
      rowsSlot.textContent = '';
      if (!store.leave.length) {
        rowsSlot.append(make('div', 'ldg-empty', '暂无调休记录'));
        return;
      }
      const needle = leaveQuery.trim().toLowerCase();
      const filtered = store.leave.filter(r => {
        const rem = num(r.produced_days) - num(r.used_days);
        if (leaveFilter === 'open' && rem <= 0) return false;
        if (leaveFilter === 'done' && rem > 0) return false;
        if (needle && !`${r.item || ''} ${r.produced_date || ''} ${r.destination || ''} ${r.note || ''}`.toLowerCase().includes(needle)) return false;
        return true;
      }).slice().reverse();

      if (!filtered.length) {
        const empty = make('div', 'ldg-empty');
        empty.append(make('span', '', '无匹配记录'));
        if (leaveFilter !== 'all' || leaveQuery.trim()) {
          const clr = makeIconBtn({
            kind: 'filterOff',
            label: '清空筛选',
            title: '清空筛选',
            cls: 'sm',
            onClick: () => { leaveFilter = 'all'; leaveQuery = ''; q.value = ''; syncPills(); renderLeaveRows(); },
          });
          empty.append(clr);
        }
        rowsSlot.append(empty);
        return;
      }

      const tblWrap = make('div', 'ldg-table-wrap');
      tblWrap.tabIndex = 0;
      tblWrap.setAttribute('role', 'region');
      tblWrap.setAttribute('aria-label', 'Leo 调休台账');
      const tbl = make('table', 'ldg-table');
      tbl.id = 'ldg-leave-table';
      const thead = make('thead'), htr = make('tr');
      const headers = ['事项', '产生日期', {label: '产生', num: true}, {label: '已休', num: true}, {label: '剩余', num: true}, '状态', '调休去向', '备注', '操作'];
      headers.forEach(h => {
        const th = make('th', typeof h === 'object' && h.num ? 'num' : '', typeof h === 'object' ? h.label : h);
        th.scope = 'col';
        htr.append(th);
      });
      thead.append(htr);
      const tbody = make('tbody');

      const updateLeaveField = async (r, patch) => {
        const c = client();
        if (!c) throw new Error('尚未登录云端，请先登录');
        const res = await c.from('wayon_leave_ledger').update(patch).eq('id', r.id);
        if (res?.error) throw res.error;
        Object.assign(r, patch);
      };

      filtered.forEach(r => {
        const tr = make('tr');
        tr.dataset.id = String(r.id || '');
        const rem = Math.round((num(r.produced_days) - num(r.used_days)) * 100) / 100;
        const tdRem = make('td', 'num', fmtDays(rem));
        tdRem.dataset.label = '剩余';
        const tdStatus = make('td', '');
        tdStatus.dataset.label = '状态';
        const doneBtn = makeIconBtn({
          kind: 'check',
          label: '标已休',
          title: '标已休',
          cls: 'sm',
          onClick: async () => {
            if (doneBtn.disabled) return;
            const c = client();
            if (!c) { showActionError('尚未登录云端，请先登录'); return; }
            doneBtn.disabled = true;
            clearActionError();
            try {
              const res = await c.from('wayon_leave_ledger').update({used_days: r.produced_days, status: '已休完'}).eq('id', r.id);
              if (res?.error) throw res.error;
              await loadPrivate({force: true});
            } catch (err) {
              showActionError('标记已休失败：' + String(err?.message || err || '请稍后重试'));
            } finally {
              doneBtn.disabled = false;
            }
          },
        });
        const paintStatus = () => {
          const curRem = Math.round((num(r.produced_days) - num(r.used_days)) * 100) / 100;
          tdRem.textContent = fmtDays(curRem);
          tdStatus.textContent = '';
          tdStatus.append(make('span', 'ldg-badge ' + (curRem > 0 ? 'warn' : 'ok'), curRem > 0 ? '待调休' : '已休完'));
          doneBtn.hidden = curRem <= 0;
        };
        paintStatus();

        const thItem = makeInlineEditableCell({
          tag: 'th',
          label: '事项',
          displayText: r.item || '',
          editValue: r.item || '',
          onCommit: async nextVal => {
            if (!nextVal) return {error: '请填写事项'};
            if (nextVal.length > 400) return {error: '事项长度不能超过 400 字'};
            await updateLeaveField(r, {item: nextVal});
            return {editValue: nextVal, displayText: nextVal};
          },
        });
        thItem.dataset.field = 'item';

        const tdDate = makeInlineEditableCell({
          label: '产生日期',
          displayText: r.produced_date || '-',
          editValue: r.produced_date || '',
          onCommit: async nextVal => {
            if (nextVal && !isValidDateStr(nextVal, false)) return {error: '产生日期格式须为有效 YYYY-MM-DD'};
            await updateLeaveField(r, {produced_date: nextVal});
            return {editValue: nextVal, displayText: nextVal || '-'};
          },
        });
        tdDate.dataset.field = 'produced_date';

        const tdProd = makeInlineEditableCell({
          cls: 'num',
          label: '产生',
          type: 'number',
          displayText: fmtDays(r.produced_days),
          editValue: String(num(r.produced_days)),
          onCommit: async nextVal => {
            const chk = parseRequiredNonNeg(nextVal, '产生天数', 9999.99);
            if (!chk.ok) return {error: chk.error};
            const pDays = chk.value, uDays = num(r.used_days);
            const status = pDays - uDays <= 0 ? '已休完' : (uDays > 0 ? '部分已休' : '待调休');
            await updateLeaveField(r, {produced_days: pDays, status});
            paintStatus();
            renderLeaveStats();
            return {editValue: String(pDays), displayText: fmtDays(pDays)};
          },
        });
        tdProd.dataset.field = 'produced_days';

        const tdUsed = makeInlineEditableCell({
          cls: 'num',
          label: '已休',
          type: 'number',
          displayText: fmtDays(r.used_days),
          editValue: String(num(r.used_days)),
          onCommit: async nextVal => {
            const chk = parseRequiredNonNeg(nextVal, '已休天数', 9999.99);
            if (!chk.ok) return {error: chk.error};
            const pDays = num(r.produced_days), uDays = chk.value;
            const status = pDays - uDays <= 0 ? '已休完' : (uDays > 0 ? '部分已休' : '待调休');
            await updateLeaveField(r, {used_days: uDays, status});
            paintStatus();
            renderLeaveStats();
            return {editValue: String(uDays), displayText: fmtDays(uDays)};
          },
        });
        tdUsed.dataset.field = 'used_days';

        const tdDest = makeInlineEditableCell({
          label: '调休去向',
          displayText: r.destination || '-',
          editValue: r.destination || '',
          onCommit: async nextVal => {
            const v = nextVal.slice(0, 400);
            await updateLeaveField(r, {destination: v});
            return {editValue: v, displayText: v || '-'};
          },
        });
        tdDest.dataset.field = 'destination';

        const tdNote = makeInlineEditableCell({
          label: '备注',
          displayText: r.note || '-',
          editValue: r.note || '',
          onCommit: async nextVal => {
            const v = nextVal.slice(0, 2000);
            await updateLeaveField(r, {note: v});
            return {editValue: v, displayText: v || '-'};
          },
        });
        tdNote.dataset.field = 'note';

        const tdOps = make('td', '');
        tdOps.dataset.label = '操作';
        const ops = make('div', 'ops');
        ops.append(doneBtn);
        const ed = makeIconBtn({
          kind: 'edit',
          label: '编辑',
          title: '编辑',
          cls: 'sm ghost',
          onClick: () => openLeaveDialog(r),
        });
        const del = makeIconBtn({
          kind: 'trash',
          label: '删除',
          title: '删除',
          cls: 'sm ghost danger',
          onClick: () => openConfirmDialog('删除调休记录', `确认删除「${r.item}」？`, async () => {
            const c = client(); if (!c) throw new Error('尚未登录云端');
            const res = await c.from('wayon_leave_ledger').delete().eq('id', r.id);
            if (res?.error) throw res.error;
            await loadPrivate({force: true});
          }),
        });
        ops.append(ed, del);
        tdOps.append(ops);

        tr.append(thItem, tdDate, tdProd, tdUsed, tdRem, tdStatus, tdDest, tdNote, tdOps);
        tbody.append(tr);
      });

      tbl.append(thead, tbody);
      tblWrap.append(tbl);
      rowsSlot.append(tblWrap);
    }

    renderLeaveRows();
  }

  function renderSalaryTab(wrap) {
    const bar = make('div', 'ldg-toolbar');
    const maskBtn = makeIconBtn({
      kind: salaryMasked ? 'eye' : 'eyeOff',
      label: salaryMasked ? '显示金额' : '隐藏金额',
      title: salaryMasked ? '显示金额' : '隐藏金额',
      id: 'ldg-salary-mask-btn',
      onClick: () => { salaryMasked = !salaryMasked; render(); },
    });
    const addBtn = makeIconBtn({
      kind: 'plus',
      label: '记一月工资',
      title: '记一月工资',
      cls: 'ink',
      onClick: () => openSalaryDialog(null),
    });
    bar.append(maskBtn, addBtn, makeInfoTip('点击显示金额后可单击单元格原位编辑并自动保存'));

    const statsSlot = make('div', 'ldg-rows-slot');
    statsSlot.id = 'ldg-salary-stats-slot';
    function renderSalaryStats() {
      statsSlot.textContent = '';
      let sumGross = 0, sumNet = 0, sumTot = 0;
      store.salary.forEach(r => {
        const g = num(r.gross_salary), net = g - num(r.tax) - num(r.special_deduction), ext = num(r.external_income);
        sumGross += g; sumNet += net; sumTot += net + ext;
      });
      const stats = make('div', 'ldg-stats');
      [
        ['记录月份', `${store.salary.length} 个月`, ''],
        ['累计税前（系统内）', fmtMoney(sumGross, salaryMasked), ''],
        ['累计实际发放', fmtMoney(sumNet, salaryMasked), 'ok'],
        ['累计总计收入（含系统外）', fmtMoney(sumTot, salaryMasked), 'accent'],
      ].forEach(([l, v, cls]) => {
        const s = make('div', 'ldg-stat');
        s.append(make('span', 'ldg-stat-label', l), make('span', 'ldg-stat-val ' + cls, v));
        stats.append(s);
      });
      statsSlot.append(stats);
    }
    wrap.append(statsSlot, bar);
    renderSalaryStats();

    if (!store.salary.length) {
      wrap.append(make('div', 'ldg-empty', '暂无工资记录'));
      return;
    }

    const tblWrap = make('div', 'ldg-table-wrap');
    tblWrap.tabIndex = 0;
    tblWrap.setAttribute('role', 'region');
    tblWrap.setAttribute('aria-label', '工资发放记录');
    const tbl = make('table', 'ldg-table');
    tbl.id = 'ldg-salary-table';
    const thead = make('thead'), htr = make('tr');
    const headers = ['工作月份', '发薪日', {label: '税前', num: true}, {label: '扣税', num: true}, {label: '专项扣除', num: true}, {label: '实际发放', num: true}, {label: '系统外', num: true}, {label: '总计收入', num: true}, '备注', '操作'];
    headers.forEach(h => {
      const th = make('th', typeof h === 'object' && h.num ? 'num' : '', typeof h === 'object' ? h.label : h);
      th.scope = 'col';
      htr.append(th);
    });
    thead.append(htr);
    const tbody = make('tbody');

    const updateSalaryField = async (r, patch) => {
      const c = client();
      if (!c) throw new Error('尚未登录云端，请先登录');
      const res = await c.from('wayon_salary_records').update(patch).eq('id', r.id);
      if (res?.error) throw res.error;
      Object.assign(r, patch);
    };

    const canEditSalaryCell = () => privateUnlocked && !salaryMasked;

    store.salary.forEach(r => {
      const tr = make('tr');
      tr.dataset.id = String(r.id || '');
      const tdNet = make('td', 'num');
      tdNet.dataset.label = '实际发放';
      const tdTot = make('td', 'num');
      tdTot.dataset.label = '总计收入';
      const paintRowComputed = () => {
        const net = num(r.gross_salary) - num(r.tax) - num(r.special_deduction);
        const tot = net + num(r.external_income);
        tdNet.textContent = fmtMoney(net, salaryMasked);
        tdTot.textContent = fmtMoney(tot, salaryMasked);
      };
      paintRowComputed();

      const thMonth = makeInlineEditableCell({
        tag: 'th',
        label: '工作月份',
        displayText: r.work_month || '',
        editValue: r.work_month || '',
        canEdit: canEditSalaryCell,
        onCommit: async nextVal => {
          if (!nextVal) return {error: '请填写工作月份'};
          if (nextVal.length > 80) return {error: '工作月份长度不能超过 80 字'};
          if (!/^\d{4}-(?:0[1-9]|1[0-2])(?:$|[\s（(])/.test(nextVal)) return {error: '工作月份请以 YYYY-MM 开头'};
          await updateSalaryField(r, {work_month: nextVal});
          return {editValue: nextVal, displayText: nextVal};
        },
      });
      thMonth.dataset.field = 'work_month';

      const tdPay = makeInlineEditableCell({
        label: '发薪日',
        displayText: r.pay_date || '-',
        editValue: r.pay_date || '',
        canEdit: canEditSalaryCell,
        onCommit: async nextVal => {
          if (nextVal && !isValidDateStr(nextVal, true)) return {error: '发薪日格式须为有效 YYYY-MM-DD 或 YYYY/M/D'};
          await updateSalaryField(r, {pay_date: nextVal});
          return {editValue: nextVal, displayText: nextVal || '-'};
        },
      });
      tdPay.dataset.field = 'pay_date';

      const makeMoneyCell = (fieldKey, label) => {
        const td = makeInlineEditableCell({
          cls: 'num',
          label,
          type: 'number',
          displayText: fmtMoney(r[fieldKey], salaryMasked),
          editValue: String(num(r[fieldKey])),
          canEdit: canEditSalaryCell,
          onCommit: async nextVal => {
            const chk = parseRequiredNonNeg(nextVal, label);
            if (!chk.ok) return {error: chk.error};
            await updateSalaryField(r, {[fieldKey]: chk.value});
            paintRowComputed();
            renderSalaryStats();
            return {editValue: String(chk.value), displayText: fmtMoney(chk.value, salaryMasked)};
          },
        });
        td.dataset.field = fieldKey;
        return td;
      };

      const tdGross = makeMoneyCell('gross_salary', '税前');
      const tdTax = makeMoneyCell('tax', '扣税');
      const tdSpec = makeMoneyCell('special_deduction', '专项扣除');
      const tdExt = makeMoneyCell('external_income', '系统外');

      const tdNote = makeInlineEditableCell({
        label: '备注',
        displayText: r.note || '-',
        editValue: r.note || '',
        canEdit: canEditSalaryCell,
        onCommit: async nextVal => {
          const v = nextVal.slice(0, 1000);
          await updateSalaryField(r, {note: v});
          return {editValue: v, displayText: v || '-'};
        },
      });
      tdNote.dataset.field = 'note';

      const tdOps = make('td', '');
      tdOps.dataset.label = '操作';
      const ops = make('div', 'ops');
      const ed = makeIconBtn({
        kind: 'edit',
        label: '编辑',
        title: '编辑',
        cls: 'sm ghost',
        onClick: () => openSalaryDialog(r),
      });
      const del = makeIconBtn({
        kind: 'trash',
        label: '删除',
        title: '删除',
        cls: 'sm ghost danger',
        onClick: () => openConfirmDialog('删除工资记录', `确认删除「${r.work_month}」工资记录？`, async () => {
          const c = client(); if (!c) throw new Error('尚未登录云端');
          const res = await c.from('wayon_salary_records').delete().eq('id', r.id);
          if (res?.error) throw res.error;
          await loadPrivate({force: true});
        }),
      });
      ops.append(ed, del);
      tdOps.append(ops);

      tr.append(thMonth, tdPay, tdGross, tdTax, tdSpec, tdNet, tdExt, tdTot, tdNote, tdOps);
      tbody.append(tr);
    });

    tbl.append(thead, tbody);
    tblWrap.append(tbl);
    wrap.append(tblWrap);
  }

  function renderCommissionTab(wrap) {
    if (!store.billing.length) {
      wrap.append(make('div', 'ldg-empty', '暂无课时记录'));
      return;
    }
    const withComm = store.billing.filter(m => num(m.meta?.commission?.total) > 0);
    if (!commissionMonth || !store.billing.some(m => m.year_month === commissionMonth)) {
      commissionMonth = (withComm[0] || store.billing[0]).year_month;
    }
    const cur = store.billing.find(m => m.year_month === commissionMonth) || store.billing[0];
    if (!cur) return;
    const isForecast = isForecastMonth(cur);

    const bar = make('div', 'ldg-toolbar');
    const sel = make('select', 'ldg-month-select');
    sel.id = 'ldg-commission-month';
    sel.setAttribute('aria-label', '选择提成核算月份');
    store.billing.forEach(m => {
      const opt = make('option');
      opt.value = m.year_month;
      const cTot = num(m.meta?.commission?.total);
      if (isForecastMonth(m)) {
        opt.textContent = `${monthShortLabel(m)}${cTot > 0 ? ` · ${fmtHours(cTot)}h（预计）` : '（预计）'}`;
      } else {
        opt.textContent = `${m.title || m.year_month}${cTot > 0 ? ` · ${fmtHours(cTot)}h` : ''}`;
      }
      if (m.year_month === cur.year_month) opt.selected = true;
      sel.append(opt);
    });
    sel.addEventListener('change', () => { commissionMonth = sel.value; render(); });

    const pills = make('div', 'ldg-pills');
    (withComm.length ? withComm : store.billing).slice(0, 6).forEach(m => {
      const mForecast = isForecastMonth(m);
      const b = make('button', 'ldg-pill' + (mForecast ? ' forecast' : '') + (m.year_month === cur.year_month ? ' on' : ''), monthShortLabel(m));
      b.type = 'button';
      b.setAttribute('aria-pressed', String(m.year_month === cur.year_month));
      b.onclick = () => { commissionMonth = m.year_month; render(); };
      pills.append(b);
    });
    bar.append(sel, pills);
    if (isForecast) {
      const syncStamp = fmtForecastTime(cur.meta?.forecast_as_of || cur.verified_at);
      const chip = make('span', 'ldg-forecast-chip', syncStamp ? `预计 · ${syncStamp} 同步` : '本月实时预计');
      chip.id = 'ldg-comm-forecast-chip';
      bar.append(chip);
      if (globalThis.wayonRefreshAPI?.enabled) {
        bar.append(makeSyncScheduleBtn('ldg-comm-forecast-sync-btn', syncStamp));
      }
    }
    bar.append(makeInfoTip(isForecast
      ? '基于小SaaS 本月全部有效排课实时测算（1对1/1对2 按1倍，1对3及以上按2倍，含已上与待上预排）；仅管理员本人私密空间可见，自动随早晚例行及课表刷新更新'
      : '仅管理员本人私密空间可见，教务端「课时汇总」绝不展示个人结算与提成阶梯'));
    wrap.append(bar);

    const meta = cur.meta || {};
    const comm = meta.commission || {};
    const doneComm = meta.completed_commission || null;
    if (num(comm.total) > 0 || isForecast) {
      const stats = make('div', 'ldg-stats');
      const addStat = (l, v, cls = '', subText = '') => {
        const s = make('div', 'ldg-stat');
        s.append(make('span', 'ldg-stat-label', l), make('span', 'ldg-stat-val ' + cls, v));
        if (subText) s.append(make('span', 'ldg-stat-sub', subText));
        stats.append(s);
      };
      if (isForecast) {
        const doneTotal = doneComm ? num(doneComm.total) : 0;
        const upWeighted = Math.max(0, Math.round((num(comm.total) - doneTotal) * 100) / 100);
        addStat(
          'Leo 预计总结算课时',
          `${fmtHours(comm.total ?? 0)}h`,
          'accent',
          doneComm ? `已上 ${fmtHours(doneTotal)}h · 待上折算 ${fmtHours(upWeighted)}h` : ''
        );
        addStat(
          '预计提成课时 / 阶梯',
          `${fmtHours(comm.extra ?? 0)}h · 第 ${comm.tiers ?? 0} 档`,
          'ok',
          doneComm ? `目前已达第 ${doneComm.tiers ?? 0} 档 (${fmtHours(doneComm.extra ?? 0)}h)` : ''
        );
        addStat(
          '预计余量 / 距下档',
          `余 ${fmtHours(comm.rem ?? 0)}h · 差 ${fmtHours(comm.gap ?? 0)}h`,
          num(comm.gap) > 0 && num(comm.gap) <= 10 ? 'warn' : '',
          doneComm ? `当前已上余 ${fmtHours(doneComm.rem ?? 0)}h · 差 ${fmtHours(doneComm.gap ?? 0)}h` : ''
        );
        addStat(
          '本月预计机构总课时',
          `${meta.rows ?? 0} 节 · ${fmtHours(meta.hours ?? 0)}h`,
          '',
          `已上 ${meta.completed_rows ?? 0} 节 ${fmtHours(meta.completed_hours ?? 0)}h · 待上 ${meta.upcoming_rows ?? 0} 节 ${fmtHours(meta.upcoming_hours ?? 0)}h`
        );
      } else {
        addStat('Leo 总结算课时', `${fmtHours(comm.total)}h`, 'accent');
        addStat('提成课时 / 阶梯', `${fmtHours(comm.extra ?? 0)}h · 第 ${comm.tiers ?? 0} 档`, 'ok');
        addStat('当前余量 / 距下档', `余 ${fmtHours(comm.rem ?? 0)}h · 差 ${fmtHours(comm.gap ?? 0)}h`, num(comm.gap) > 0 && num(comm.gap) <= 10 ? 'warn' : '');
        addStat('当月机构总课时', `${meta.rows ?? 0} 节 · ${fmtHours(meta.hours ?? 0)}h`);
      }
      wrap.append(stats);
    } else {
      wrap.append(make('div', 'ldg-empty', '暂无提成数据'));
    }

    const commMd = extractCommissionSummaryMd(cur.summary_md);
    if (commMd) {
      const sec = makeCollapsibleCard({
        key: 'comm-summary',
        title: `📝 ${cur.title || cur.year_month} · 个人提成摘要`,
      });
      sec.body.append(renderMarkdownNode(commMd, '月度提成摘要'));
      wrap.append(sec.card);
    }

    if (withComm.length) {
      const sec = makeCollapsibleCard({
        key: 'comm-history',
        title: '📊 历月个人提成核算汇总',
      });
      const headers = ['月份', {label: '总结算课时', num: true}, {label: '提成课时', num: true}, {label: '阶梯', num: true}, {label: '余量', num: true}, {label: '距下档', num: true}];
      const rows = withComm.map(m => {
        const c = m.meta.commission;
        return [
          isForecastMonth(m) ? monthShortLabel(m) : (m.title || m.year_month),
          `${fmtHours(c.total)}h`,
          `${fmtHours(c.extra ?? 0)}h`,
          `第 ${c.tiers ?? 0} 档`,
          `${fmtHours(c.rem ?? 0)}h`,
          `${fmtHours(c.gap ?? 0)}h`,
        ];
      });
      sec.body.append(renderResponsiveTable('历月个人提成核算汇总', headers, rows));
      wrap.append(sec.card);
    }
  }

  function renderProfilesTab(wrap) {
    const bar = make('div', 'ldg-toolbar');
    const pills = make('div', 'ldg-pills');
    const pillBtns = new Map();
    const syncPills = () => {
      for (const [st, b] of pillBtns) {
        const active = profileFilter === st;
        b.classList.toggle ? b.classList.toggle('on', active) : (active ? b.classList.add('on') : b.classList.remove('on'));
        b.setAttribute('aria-pressed', String(active));
      }
    };
    const rowsSlot = make('div', 'ldg-rows-slot');
    rowsSlot.id = 'ldg-profiles-rows';
    ['在读', '暂停', '结课', '全部'].forEach(st => {
      const b = make('button', 'ldg-pill' + (profileFilter === st ? ' on' : ''), st);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(profileFilter === st));
      b.onclick = () => { profileFilter = st; syncPills(); renderProfileRows(); };
      pillBtns.set(st, b);
      pills.append(b);
    });
    const q = make('input', 'ldg-search');
    q.id = 'ldg-profiles-search';
    q.type = 'search';
    q.placeholder = '搜学员姓名 / 课程 / 备注…';
    q.value = profileQuery;
    let composing = false;
    q.addEventListener('compositionstart', () => { composing = true; });
    q.addEventListener('compositionend', () => { composing = false; profileQuery = q.value; renderProfileRows(); });
    q.addEventListener('input', () => { if (composing) return; profileQuery = q.value; renderProfileRows(); });
    const addBtn = makeIconBtn({
      kind: 'userPlus',
      label: '新增学员',
      title: '新增学员',
      cls: 'ink',
      onClick: () => openProfileDialog(null),
    });
    bar.append(pills, q, addBtn, makeInfoTip('点击单元格即可原位修改，状态列支持下拉切换并自动保存', {align: 'right'}));
    wrap.append(bar, rowsSlot);

    function renderProfileRows() {
      rowsSlot.textContent = '';
      if (!store.profiles.length) {
        rowsSlot.append(make('div', 'ldg-empty', '暂无学员档案'));
        return;
      }
      const needle = profileQuery.trim().toLowerCase();
      const filtered = store.profiles.filter(r => {
        if (profileFilter !== '全部' && r.status !== profileFilter) return false;
        if (needle && !`${r.name || ''} ${r.memo_name || ''} ${r.course || ''} ${r.note || ''}`.toLowerCase().includes(needle)) return false;
        return true;
      });
      if (!filtered.length) {
        const empty = make('div', 'ldg-empty');
        empty.append(make('span', '', '无匹配记录'));
        if (profileFilter !== '全部' || profileQuery.trim()) {
          const clr = makeIconBtn({
            kind: 'filterOff',
            label: '清空筛选',
            title: '清空筛选',
            cls: 'sm',
            onClick: () => { profileFilter = '全部'; profileQuery = ''; q.value = ''; syncPills(); renderProfileRows(); },
          });
          empty.append(clr);
        }
        rowsSlot.append(empty);
        return;
      }

      const tblWrap = make('div', 'ldg-table-wrap');
      tblWrap.tabIndex = 0;
      tblWrap.setAttribute('role', 'region');
      tblWrap.setAttribute('aria-label', '学员录入档案');
      const tbl = make('table', 'ldg-table');
      tbl.id = 'ldg-profiles-table';
      const thead = make('thead'), htr = make('tr');
      ['姓名', '状态', '课程', '形式', '班级/备忘录名', '备注', '操作'].forEach(h => {
        const th = make('th', '', h); th.scope = 'col'; htr.append(th);
      });
      thead.append(htr);
      const tbody = make('tbody');

      const updateProfileField = async (r, patch) => {
        const c = client();
        if (!c) throw new Error('尚未登录云端，请先登录');
        const res = await c.from('wayon_student_profiles').update(patch).eq('id', r.id);
        if (res?.error) throw res.error;
        Object.assign(r, patch);
      };

      filtered.forEach(r => {
        const tr = make('tr');
        tr.dataset.id = String(r.id || '');

        const thName = makeInlineEditableCell({
          tag: 'th',
          label: '姓名',
          displayText: r.name || '',
          editValue: r.name || '',
          onCommit: async nextVal => {
            if (!nextVal) return {error: '请填写学员姓名'};
            if (nextVal.length > 120) return {error: '学员姓名长度不能超过 120 字'};
            await updateProfileField(r, {name: nextVal});
            return {editValue: nextVal, displayText: nextVal};
          },
        });
        thName.dataset.field = 'name';

        const tdStatus = makeInlineEditableCell({
          label: '状态',
          type: 'select',
          options: ['在读', '暂停', '结课'],
          displayText: r.status || '在读',
          editValue: r.status || '在读',
          renderDisplay: (el, val) => {
            el.append(make('span', 'ldg-badge ' + (val === '在读' ? 'ok' : 'muted'), val || '在读'));
          },
          onCommit: async nextVal => {
            if (!['在读', '暂停', '结课'].includes(nextVal)) return {error: '无效学员状态'};
            await updateProfileField(r, {status: nextVal});
            return {editValue: nextVal, displayText: nextVal};
          },
        });
        tdStatus.dataset.field = 'status';

        const makeProfTextCell = (fieldKey, label, maxLen) => {
          const td = makeInlineEditableCell({
            label,
            displayText: r[fieldKey] || '-',
            editValue: r[fieldKey] || '',
            onCommit: async nextVal => {
              const v = nextVal.slice(0, maxLen);
              await updateProfileField(r, {[fieldKey]: v});
              return {editValue: v, displayText: v || '-'};
            },
          });
          td.dataset.field = fieldKey;
          return td;
        };

        const tdCourse = makeProfTextCell('course', '课程', 200);
        const tdForm = makeProfTextCell('form', '形式', 80);
        const tdMemo = makeProfTextCell('memo_name', '班级/备忘录名', 200);
        const tdNote = makeProfTextCell('note', '备注', 2000);

        const tdOps = make('td', '');
        tdOps.dataset.label = '操作';
        const ops = make('div', 'ops');
        const ed = makeIconBtn({
          kind: 'edit',
          label: '编辑',
          title: '编辑',
          cls: 'sm ghost',
          onClick: () => openProfileDialog(r),
        });
        const del = makeIconBtn({
          kind: 'trash',
          label: '删除',
          title: '删除',
          cls: 'sm ghost danger',
          onClick: () => openConfirmDialog('删除学员档案', `确认删除学员「${r.name}」？`, async () => {
            const c = client(); if (!c) throw new Error('尚未登录云端');
            const res = await c.from('wayon_student_profiles').delete().eq('id', r.id);
            if (res?.error) throw res.error;
            await loadAcademic({force: true});
          }),
        });
        ops.append(ed, del);
        tdOps.append(ops);

        tr.append(thName, tdStatus, tdCourse, tdForm, tdMemo, tdNote, tdOps);
        tbody.append(tr);
      });

      tbl.append(thead, tbody);
      tblWrap.append(tbl);
      rowsSlot.append(tblWrap);
    }

    renderProfileRows();

    const profileDocs = store.docs.filter(d => d.slug !== 'long-term-student-ledger' && d.slug !== 'schedule-change-alerts' && d.category !== 'system');
    if (profileDocs.length) {
      profileDocs.forEach(doc => {
        const docKey = String(doc.slug || doc.id || doc.title || '');
        const card = make('details', 'ldg-card');
        card.open = docOpenState.has(docKey) ? docOpenState.get(docKey) : true;
        card.addEventListener('toggle', () => { docOpenState.set(docKey, Boolean(card.open)); });
        const sum = make('summary', '', `🗓️ ${doc.title}`);
        sum.style.cursor = 'pointer'; sum.style.fontWeight = '620'; sum.style.fontSize = '15.5px';
        card.append(sum, renderMarkdownNode(doc.body_md, doc.title));
        wrap.append(card);
      });
    }
  }

  function openChangePinDialog() {
    if (!privateUnlocked || !lockRecord) return;
    const dlg = prepareModal('closerequest');
    const form = make('form', 'ldg-dialog-body');
    form.noValidate = true;
    let saving = false;
    const {head} = makeDialogHeader('修改个人私密二级密码', () => { if (!saving) dlg.close(); });
    const curF = createPasswordField({
      id: 'ldg-chg-cur', name: 'current_ledger_pin', label: '当前二级密码',
      autocomplete: 'off', placeholder: '输入当前二级密码', enterkeyhint: 'next',
      minLength: 1, validator: v => String(v || '').trim() ? '' : '请填写当前二级密码',
    });
    const newF = createPasswordField({
      id: 'ldg-chg-new', name: 'new_ledger_pin', label: '新二级密码',
      hint: `${MIN_PIN_LEN}–${MAX_PIN_LEN} 位，支持数字 PIN 或字母数字口令`,
      autocomplete: 'new-password', placeholder: '输入新二级密码', enterkeyhint: 'next',
      validator: v => validatePinFormat(v, '新二级密码'),
    });
    const cfmF = createPasswordField({
      id: 'ldg-chg-cfm', name: 'confirm_ledger_pin', label: '确认新二级密码',
      autocomplete: 'new-password', placeholder: '再次输入新二级密码', enterkeyhint: 'done',
      validator: v => {
        const base = validatePinFormat(v, '确认新二级密码');
        if (base) return base;
        return v !== newF.input.value ? '两次输入的新二级密码不一致' : '';
      },
    });
    const errEl = make('p', 'ldg-form-err', ''); errEl.setAttribute('role', 'alert');
    const foot = make('div', 'ldg-dialog-foot');
    const cancel = makeDialogBtn('', '取消'); cancel.onclick = () => { if (!saving) dlg.close(); };
    const save = makeDialogBtn('primary', '保存', 'submit');
    foot.append(cancel, save);
    form.append(head, curF.field, newF.field, cfmF.field, errEl, foot);

    form.onsubmit = async e => {
      e.preventDefault();
      if (saving) return;
      errEl.textContent = '';
      const eCur = String(curF.input.value || '').trim() ? '' : '请填写当前二级密码';
      const eNew = validatePinFormat(newF.input.value, '新二级密码');
      const eCfm = validatePinFormat(cfmF.input.value, '确认新二级密码') || (cfmF.input.value !== newF.input.value ? '两次输入的新二级密码不一致' : '');
      curF.setError(eCur);
      newF.setError(eNew);
      cfmF.setError(eCfm);
      if (eCur) { curF.input.focus?.(); return; }
      if (eNew) { newF.input.focus?.(); return; }
      if (eCfm) { cfmF.input.focus?.(); return; }

      const waitSecs = remainingLockSeconds(lockRecord);
      if (waitSecs > 0) {
        errEl.textContent = `尝试次数过多，请 ${waitSecs} 秒后再试`;
        return;
      }
      saving = true;
      save.disabled = true;
      cancel.disabled = true;
      setDialogBtnLabel(save, '保存中…');
      try {
        const derived = await derivePinHash(curF.input.value, lockRecord.salt_b64, lockRecord.iterations || PBKDF2_ITERATIONS);
        if (!timingSafeEqualB64(derived, lockRecord.hash_b64)) {
          curF.input.value = '';
          const nextFails = (Number(lockRecord.failed_attempts) || 0) + 1;
          const cool = cooldownSeconds(nextFails);
          const lockedUntil = cool > 0 ? new Date(Date.now() + cool * 1000).toISOString() : null;
          lockRecord = {...lockRecord, failed_attempts: nextFails, locked_until: lockedUntil};
          const c = client();
          const {data: sessData} = c?.auth?.getSession ? await c.auth.getSession() : {data: null};
          const uid = sessData?.session?.user?.id;
          if (c && uid) {
            await c.from('wayon_ledger_lock').update({failed_attempts: nextFails, locked_until: lockedUntil}).eq('owner_id', uid);
          }
          const msg = cool > 0
            ? `当前二级密码不正确（连续失败 ${nextFails} 次），请 ${cool} 秒后再试`
            : '当前二级密码不正确';
          curF.setError(msg, {announce: true});
          curF.input.focus?.();
          return;
        }
        await saveLockRow(newF.input.value);
        curF.input.value = '';
        newF.input.value = '';
        cfmF.input.value = '';
        dlg.close();
        showActionInfo('个人私密二级密码已更新');
      } catch (err) {
        errEl.textContent = '更新失败：' + String(err?.message || err || '请稍后重试');
      } finally {
        saving = false;
        save.disabled = false;
        cancel.disabled = false;
        setDialogBtnLabel(save, '保存');
      }
    };
    dlg.append(form);
    dlg.showModal();
    curF.input.focus?.();
  }

  function openResetPinDialog() {
    if (ownerCheckState !== 'owner') return;
    const dlg = prepareModal('closerequest');
    const form = make('form', 'ldg-dialog-body');
    form.noValidate = true;
    let saving = false;
    const {head} = makeDialogHeader('重置个人私密二级密码', () => { if (!saving) dlg.close(); });
    const desc = make('p', '', '验证主账号密码后重置二级密码。');
    desc.style.margin = '0'; desc.style.fontSize = '13px'; desc.style.color = 'var(--fg-secondary)';

    const fEmail = make('div', 'ldg-field');
    const lEmail = make('label', '', '当前登录账号'); lEmail.setAttribute('for', 'ldg-rst-email');
    const iEmail = make('input'); iEmail.id = 'ldg-rst-email'; iEmail.name = 'email'; iEmail.type = 'email';
    iEmail.readOnly = true; iEmail.setAttribute('autocomplete', 'username'); iEmail.value = '正在读取…';
    fEmail.append(lEmail, iEmail);

    const mainF = createPasswordField({
      id: 'ldg-rst-main', name: 'password', label: '工作台登录密码',
      autocomplete: 'current-password', placeholder: '输入当前账号登录密码', enterkeyhint: 'next',
      minLength: 1, validator: v => String(v || '').trim() ? '' : '请输入工作台登录密码',
    });
    const newF = createPasswordField({
      id: 'ldg-rst-new', name: 'new_ledger_pin', label: '新个人私密二级密码',
      hint: `${MIN_PIN_LEN}–${MAX_PIN_LEN} 位，支持数字 PIN 或字母数字口令`,
      autocomplete: 'new-password', placeholder: '输入新二级密码', enterkeyhint: 'next',
      validator: v => validatePinFormat(v, '新二级密码'),
    });
    const cfmF = createPasswordField({
      id: 'ldg-rst-cfm', name: 'confirm_ledger_pin', label: '确认新二级密码',
      autocomplete: 'new-password', placeholder: '再次输入新二级密码', enterkeyhint: 'done',
      validator: v => {
        const base = validatePinFormat(v, '确认新二级密码');
        if (base) return base;
        return v !== newF.input.value ? '两次输入的新二级密码不一致' : '';
      },
    });
    const errEl = make('p', 'ldg-form-err', ''); errEl.setAttribute('role', 'alert');
    const foot = make('div', 'ldg-dialog-foot');
    const cancel = makeDialogBtn('', '取消'); cancel.onclick = () => { if (!saving) dlg.close(); };
    const save = makeDialogBtn('primary', '重置', 'submit');
    foot.append(cancel, save);
    form.append(head, desc, fEmail, mainF.field, newF.field, cfmF.field, errEl, foot);

    let sessionEmail = '';
    const c0 = client();
    if (c0?.auth?.getSession) {
      void c0.auth.getSession().then(({data}) => {
        sessionEmail = data?.session?.user?.email || '';
        iEmail.value = sessionEmail || '未获取到账号邮箱';
      }).catch(() => { iEmail.value = '未获取到账号邮箱'; });
    }

    form.onsubmit = async e => {
      e.preventDefault();
      if (saving) return;
      errEl.textContent = '';
      const eMain = String(mainF.input.value || '').trim() ? '' : '请输入工作台登录密码';
      const eNew = validatePinFormat(newF.input.value, '新二级密码');
      const eCfm = validatePinFormat(cfmF.input.value, '确认新二级密码') || (cfmF.input.value !== newF.input.value ? '两次输入的新二级密码不一致' : '');
      mainF.setError(eMain);
      newF.setError(eNew);
      cfmF.setError(eCfm);
      if (eMain) { mainF.input.focus?.(); return; }
      if (eNew) { newF.input.focus?.(); return; }
      if (eCfm) { cfmF.input.focus?.(); return; }

      const c = client();
      if (!c?.auth?.signInWithPassword) {
        errEl.textContent = '当前环境不支持账号密码核验，请刷新页面后重试';
        return;
      }
      saving = true;
      save.disabled = true;
      cancel.disabled = true;
      setDialogBtnLabel(save, '核验中…');
      try {
        if (!sessionEmail) {
          const {data: sData} = await c.auth.getSession();
          sessionEmail = sData?.session?.user?.email || '';
          iEmail.value = sessionEmail || '';
        }
        if (!sessionEmail) {
          errEl.textContent = '未检测到有效登录会话，请重新登录工作台';
          return;
        }
        const authRes = await c.auth.signInWithPassword({email: sessionEmail, password: mainF.input.value});
        if (authRes?.error) {
          mainF.input.value = '';
          mainF.setError('工作台登录密码不正确，未修改二级密码', {announce: true});
          mainF.input.focus?.();
          return;
        }
        await saveLockRow(newF.input.value);
        mainF.input.value = '';
        newF.input.value = '';
        cfmF.input.value = '';
        dlg.close();
        privateUnlocked = true;
        privateLockState = 'unlocked';
        lockNotice = '';
        lockError = '';
        actionInfo = '个人私密二级密码已重置并解锁';
        startIdleWatcher();
        render();
        void loadPrivate({force: true});
      } catch (err) {
        errEl.textContent = '重置失败：' + String(err?.message || err || '请稍后重试');
      } finally {
        saving = false;
        save.disabled = false;
        cancel.disabled = false;
        setDialogBtnLabel(save, '重置');
      }
    };
    dlg.append(form);
    dlg.showModal();
    mainF.input.focus?.();
  }

  function renderSetupView(container) {
    const card = make('div', 'ldg-lock');
    const h = make('h3', '', '🔐 首次使用：设置个人私密二级密码'); h.id = 'ldg-setup-title';
    const p = make('p', '', '个人工资、个人调休与月度提成仅管理员本人可见；未解锁前不查询任何私密数据，切走或闲置 10 分钟自动清空重锁。');
    const form = make('form', 'ldg-lock-form');
    form.setAttribute('aria-labelledby', 'ldg-setup-title');
    form.noValidate = true;

    const pinF = createPasswordField({
      id: 'ldg-pin-new', name: 'new_ledger_pin', label: '设置二级密码',
      hint: `${MIN_PIN_LEN}–${MAX_PIN_LEN} 位，支持数字 PIN 或字母数字口令（仅云端保存加盐哈希，跨设备通用）`,
      autocomplete: 'new-password', placeholder: '输入至少 4 位二级密码', enterkeyhint: 'next',
      validator: v => validatePinFormat(v, '二级密码'),
    });
    const cfmF = createPasswordField({
      id: 'ldg-pin-confirm', name: 'confirm_ledger_pin', label: '确认二级密码',
      autocomplete: 'new-password', placeholder: '再次输入确认', enterkeyhint: 'done',
      validator: v => {
        const base = validatePinFormat(v, '确认二级密码');
        if (base) return base;
        return v !== pinF.input.value ? '两次输入的二级密码不一致' : '';
      },
    });
    const errEl = make('p', 'ldg-form-err', lockError); errEl.setAttribute('role', 'alert');
    const actions = make('div', 'ldg-lock-actions');
    const submit = make('button', 'ldg-btn primary', '保存密码并进入'); submit.type = 'submit';
    const back = make('button', 'ldg-btn', '返回工作台'); back.type = 'button'; back.onclick = () => closePanel();
    actions.append(submit, back);
    form.append(pinF.field, cfmF.field, errEl, actions);

    form.onsubmit = async e => {
      e.preventDefault();
      if (lockBusy) return;
      errEl.textContent = '';
      lockError = '';
      const e1 = validatePinFormat(pinF.input.value, '二级密码');
      const e2 = validatePinFormat(cfmF.input.value, '确认二级密码') || (cfmF.input.value !== pinF.input.value ? '两次输入的二级密码不一致' : '');
      pinF.setError(e1);
      cfmF.setError(e2);
      if (e1) { pinF.input.focus?.(); return; }
      if (e2) { cfmF.input.focus?.(); return; }

      lockBusy = true;
      submit.disabled = true;
      back.disabled = true;
      submit.textContent = '正在加密保存…';
      try {
        await saveLockRow(pinF.input.value);
        pinF.input.value = '';
        cfmF.input.value = '';
        privateUnlocked = true;
        privateLockState = 'unlocked';
        lockNotice = '';
        actionInfo = '个人私密二级密码已设置并生效';
        startIdleWatcher();
        render();
        void loadPrivate({force: true});
      } catch (err) {
        const msg = '保存失败：' + String(err?.message || err || '请稍后重试');
        lockError = msg;
        errEl.textContent = msg;
      } finally {
        lockBusy = false;
        submit.disabled = false;
        back.disabled = false;
        submit.textContent = '保存密码并进入';
      }
    };

    card.append(h, p, form);
    container.append(card);
    requestAnimationFrame(() => pinF.input.focus?.());
  }

  function renderLockView(container) {
    const card = make('div', 'ldg-lock');
    const h = make('h3', '', '🔒 个人私密空间已锁定'); h.id = 'ldg-unlock-title';
    const p = make('p', '', '输入二级密码后才会从云端加载工资记录、个人调休与月度提成；切走或闲置 10 分钟后自动清空重锁。');
    card.append(h, p);
    if (lockNotice) {
      const note = make('div', 'ldg-lock-notice', lockNotice);
      note.setAttribute('role', 'status');
      card.append(note);
    }

    const form = make('form', 'ldg-lock-form');
    form.setAttribute('aria-labelledby', 'ldg-unlock-title');
    form.noValidate = true;

    const pinF = createPasswordField({
      id: 'ldg-unlock-pin', name: 'ledger_pin', label: '个人私密二级密码',
      autocomplete: 'off', placeholder: '输入二级密码解锁', enterkeyhint: 'done',
      minLength: 1, validator: v => String(v || '').trim() ? '' : '请输入二级密码',
    });
    const waitInit = remainingLockSeconds(lockRecord);
    const errEl = make('p', 'ldg-form-err', waitInit > 0 ? `输错次数过多，请 ${waitInit} 秒后再试，或使用下方账号密码重置` : lockError);
    errEl.setAttribute('role', 'alert');

    const actions = make('div', 'ldg-lock-actions');
    const submit = make('button', 'ldg-btn primary', '解锁个人私密'); submit.type = 'submit';
    const back = make('button', 'ldg-btn', '返回工作台'); back.type = 'button'; back.onclick = () => closePanel();
    actions.append(submit, back);
    form.append(pinF.field, errEl, actions);

    const resetLink = make('button', 'ldg-link-btn', '忘记二级密码？用工作台账号密码重置');
    resetLink.type = 'button';
    resetLink.onclick = () => openResetPinDialog();

    form.onsubmit = async e => {
      e.preventDefault();
      if (lockBusy) return;
      errEl.textContent = '';
      lockError = '';
      if (!lockRecord) {
        void checkOwnerAndPrivateLock();
        return;
      }
      const waitSecs = remainingLockSeconds(lockRecord);
      if (waitSecs > 0) {
        errEl.textContent = `输错次数过多，请 ${waitSecs} 秒后再试，或使用下方账号密码重置`;
        return;
      }
      const val = pinF.input.value;
      if (!String(val || '').trim()) {
        pinF.setError('请输入二级密码');
        pinF.input.focus?.();
        return;
      }
      lockBusy = true;
      submit.disabled = true;
      back.disabled = true;
      submit.textContent = '正在核验…';
      try {
        const derived = await derivePinHash(val, lockRecord.salt_b64, lockRecord.iterations || PBKDF2_ITERATIONS);
        const matched = timingSafeEqualB64(derived, lockRecord.hash_b64);
        pinF.input.value = '';
        const c = client();
        const {data: sessData} = c?.auth?.getSession ? await c.auth.getSession() : {data: null};
        const uid = sessData?.session?.user?.id;
        if (matched) {
          if (c && uid && ((Number(lockRecord.failed_attempts) || 0) > 0 || lockRecord.locked_until)) {
            const uRes = await c.from('wayon_ledger_lock').update({failed_attempts: 0, locked_until: null}).eq('owner_id', uid);
            if (uRes?.error) throw uRes.error;
          }
          lockRecord = {...lockRecord, failed_attempts: 0, locked_until: null};
          privateUnlocked = true;
          privateLockState = 'unlocked';
          lockNotice = '';
          lockError = '';
          startIdleWatcher();
          render();
          void loadPrivate({force: true});
          return;
        }
        const nextFails = (Number(lockRecord.failed_attempts) || 0) + 1;
        const cool = cooldownSeconds(nextFails);
        const lockedUntil = cool > 0 ? new Date(Date.now() + cool * 1000).toISOString() : null;
        lockRecord = {...lockRecord, failed_attempts: nextFails, locked_until: lockedUntil};
        if (c && uid) {
          await c.from('wayon_ledger_lock').update({failed_attempts: nextFails, locked_until: lockedUntil}).eq('owner_id', uid);
        }
        const msg = cool > 0
          ? `二级密码错误（连续失败 ${nextFails} 次），请 ${cool} 秒后再试`
          : `二级密码错误（连续失败 ${nextFails} 次）`;
        lockError = msg;
        pinF.setError(msg, {announce: true});
        pinF.input.focus?.();
      } catch (err) {
        const msg = '验证失败：' + String(err?.message || err || '请稍后重试');
        lockError = msg;
        errEl.textContent = msg;
      } finally {
        lockBusy = false;
        submit.disabled = false;
        back.disabled = false;
        submit.textContent = '解锁个人私密';
      }
    };

    card.append(form, resetLink);
    container.append(card);
    requestAnimationFrame(() => pinF.input.focus?.());
  }

  function appendBanners(container) {
    const okBanner = make('div', 'ldg-banner-ok');
    okBanner.setAttribute('role', 'status');
    okBanner.hidden = !actionInfo;
    const okText = make('span', 'ldg-banner-ok-text', actionInfo);
    const okClose = makeIconBtn({
      kind: 'close',
      label: '关闭提示',
      title: '关闭',
      cls: 'sm ghost',
      onClick: clearActionInfo,
    });
    okBanner.append(okText, okClose);
    container.append(okBanner);

    const errBanner = make('div', 'ldg-banner-err');
    errBanner.setAttribute('role', 'alert');
    errBanner.hidden = !actionError;
    const errText = make('span', 'ldg-banner-err-text', actionError);
    const errClose = makeIconBtn({
      kind: 'close',
      label: '关闭提示',
      title: '关闭',
      cls: 'sm ghost',
      onClick: clearActionError,
    });
    errBanner.append(errText, errClose);
    container.append(errBanner);
  }

  function renderTabsSection(container, tabsList, currentTabId, onSelect, renderTabBody, opts = {}) {
    const tablist = make('div', 'ldg-tablist');
    tablist.setAttribute('role', 'tablist');
    tablist.setAttribute('focusgroup', 'tablist nomemory');
    tablist.setAttribute('aria-label', activeSpace === 'private' ? '个人私密分类' : '教务管理分类');
    tabsList.forEach(t => {
      const btn = make('button', 'ldg-tab', t.label);
      btn.type = 'button';
      btn.id = 'ldg-tab-' + t.id;
      btn.setAttribute('role', 'tab');
      const sel = t.id === currentTabId;
      btn.setAttribute('aria-selected', String(sel));
      btn.tabIndex = sel ? 0 : -1;
      if (sel) btn.setAttribute('focusgroupstart', '');
      btn.onclick = () => onSelect(t.id);
      btn.onkeydown = e => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const idx = tabsList.findIndex(x => x.id === t.id);
        const next = tabsList[(idx + (e.key === 'ArrowRight' ? 1 : -1) + tabsList.length) % tabsList.length];
        onSelect(next.id);
        requestAnimationFrame(() => document.getElementById('ldg-tab-' + next.id)?.focus());
      };
      tablist.append(btn);
    });
    (opts.tablistHost || container).append(tablist);

    tabsList.forEach(t => {
      const panel = make('div');
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', 'ldg-tab-' + t.id);
      const isSelected = t.id === currentTabId;
      if (!isSelected) panel.hidden = 'until-found';
      panel.addEventListener('beforematch', () => {
        if (currentTabId !== t.id) onSelect(t.id);
      });
      if (isSelected) {
        const inner = make('div', 'ldg-panel-wrap');
        renderTabBody(t.id, inner);
        panel.append(inner);
      }
      container.append(panel);
    });
  }

  function render() {
    if (!root) return;
    root.textContent = '';

    const isPrivate = activeSpace === 'private';
    const head = make('div', 'ldg-head ldg-topbar');
    const hl = make('div', 'ldg-head-left');
    const tabSlot = make('div', 'ldg-tab-slot');
    const infoTip = makeInfoTip(isPrivate
      ? '仅管理员本人可访问（含工资记录、个人调休与月度提成）；切走或闲置 10 分钟自动清空重锁。'
      : '教务协作空间（月度课时、老师核对卡、长期台账、学员档案与校历），不含任何个人工资与提成。', {placement: 'bottom'});

    if (isPrivate) {
      const lockBadge = make('span', 'ldg-space-chip');
      lockBadge.append(makeUiIcon(privateUnlocked ? 'unlock' : 'lock'), make('span', '', '私密'));
      hl.append(lockBadge, tabSlot, infoTip);
    } else if (loadState === 'ready') {
      hl.append(tabSlot, infoTip);
    } else {
      const acadBadge = make('span', 'ldg-space-chip');
      acadBadge.append(make('span', '', '教务'));
      hl.append(acadBadge, infoTip);
    }

    if (loadState === 'signedout') {
      const exitBtn = makeIconBtn({
        kind: 'back',
        label: '返回工作台',
        title: '返回工作台',
        cls: 'ghost',
        onClick: () => closePanel(),
      });
      head.append(hl, exitBtn);
      root.append(head);

      const lock = make('div', 'ldg-lock');
      lock.append(make('h3', '', '🔒 需要本人云端登录'));
      lock.append(make('p', '', '公开静态页不包含任何教务或私有数据，请先登录工作台云端账号。'));
      const acts = make('div', 'ldg-lock-actions');
      const btn = makeDialogBtn('primary', '打开登录设置');
      btn.onclick = () => {
        if (typeof globalThis.wayonOpenAccount === 'function') {
          globalThis.wayonOpenAccount();
          return;
        }
        const target =
          document.querySelector('.wayon-sync-notice:not([hidden]) .wayon-sync-cta:not([hidden])') ||
          document.querySelector('#account-settings > summary') ||
          document.getElementById('sync') ||
          document.querySelector('.wayon-sync-cta');
        target?.click?.();
      };
      const back = makeDialogBtn('', '返回工作台'); back.onclick = () => closePanel();
      acts.append(btn, back);
      lock.append(acts);
      root.append(lock);
      return;
    }

    if (isPrivate) {
      const hActs = make('div', 'ldg-head-actions');
      if (privateUnlocked) {
        const lockBtn = makeIconBtn({
          kind: 'lock',
          label: '锁定',
          title: '锁定个人私密空间',
          cls: 'ghost',
          id: 'ldg-lock-btn',
          onClick: () => lockPrivate({reason: '个人私密空间已手动锁定，内存数据已清空', rerender: true}),
        });
        const chgBtn = makeIconBtn({
          kind: 'key',
          label: '修改密码',
          title: '修改二级密码',
          cls: 'ghost',
          id: 'ldg-change-pin-btn',
          onClick: () => openChangePinDialog(),
        });
        const refreshBtn = makeIconBtn({
          kind: 'refresh',
          label: '刷新私密数据',
          title: '刷新私密数据',
          cls: 'ghost',
          onClick: () => void loadPrivate({force: true}),
        });
        hActs.append(lockBtn, chgBtn, refreshBtn);
      }
      const exitBtn = makeIconBtn({
        kind: 'back',
        label: '返回工作台',
        title: '返回工作台',
        cls: 'ghost',
        id: 'ldg-exit-btn',
        onClick: () => closePanel(),
      });
      hActs.append(exitBtn);
      head.append(hl, hActs);
      root.append(head);

      if (ownerCheckState === 'checking' || ownerCheckState === 'idle') {
        root.append(make('div', 'ldg-empty', '加载中…'));
        return;
      }
      if (ownerCheckState === 'denied') {
        const denied = make('div', 'ldg-lock');
        denied.append(make('h3', '', '⛔ 仅管理员本人账号可访问'));
        denied.append(make('p', '', '个人私密空间（工资记录、个人调休、月度提成）仅限管理员本人账号访问，当前账号无权查看或读取相关数据。'));
        const acts = make('div', 'ldg-lock-actions');
        const goAcad = makeDialogBtn('primary', '进入教务管理'); goAcad.onclick = () => openAcademic();
        const back = makeDialogBtn('', '返回工作台'); back.onclick = () => closePanel();
        acts.append(goAcad, back);
        denied.append(acts);
        root.append(denied);
        return;
      }
      if (ownerCheckState === 'error') {
        const err = make('div', 'ldg-lock');
        err.append(make('h3', '', '⚠️ 无法核验管理员权限'));
        err.append(make('p', '', '为确保安全，未完成权限核验前不会加载任何私密数据：' + ownerCheckError));
        const acts = make('div', 'ldg-lock-actions');
        const retry = makeDialogBtn('primary', '重试'); retry.onclick = () => void checkOwnerAndPrivateLock();
        const back = makeDialogBtn('', '返回工作台'); back.onclick = () => closePanel();
        acts.append(retry, back);
        err.append(acts);
        root.append(err);
        return;
      }

      if (!privateUnlocked) {
        if (privateLockState === 'checking' || privateLockState === 'idle') {
          root.append(make('div', 'ldg-empty', '加载中…'));
          return;
        }
        if (privateLockState === 'error') {
          const err = make('div', 'ldg-lock');
          err.append(make('h3', '', '⚠️ 无法核验二级密码状态'));
          err.append(make('p', '', '为确保隐私安全，未完成校验前不会加载私密数据：' + privateLoadError));
          const acts = make('div', 'ldg-lock-actions');
          const retry = makeDialogBtn('primary', '重试'); retry.onclick = () => void checkOwnerAndPrivateLock();
          const back = makeDialogBtn('', '返回工作台'); back.onclick = () => closePanel();
          acts.append(retry, back);
          err.append(acts);
          root.append(err);
          return;
        }
        if (privateLockState === 'setup') {
          renderSetupView(root);
          return;
        }
        renderLockView(root);
        return;
      }

      appendBanners(root);
      if (privateLoadState === 'loading' || privateLoadState === 'idle') {
        root.append(make('div', 'ldg-empty', '加载中…'));
        return;
      }
      if (privateLoadState === 'error') {
        const err = make('div', 'ldg-lock');
        err.append(make('p', '', '加载失败：' + privateLoadError));
        const retry = makeDialogBtn('primary', '重试'); retry.onclick = () => void loadPrivate({force: true});
        err.append(retry);
        root.append(err);
        return;
      }

      renderTabsSection(root, PRIVATE_TABS, privateTab, nextId => {
        touchActivity();
        privateTab = nextId;
        render();
        requestAnimationFrame(() => document.getElementById('ldg-tab-' + nextId)?.scrollIntoView?.({block: 'nearest', inline: 'nearest', container: 'nearest'}));
      }, (tabId, inner) => {
        if (tabId === 'salary') renderSalaryTab(inner);
        else if (tabId === 'leave') renderLeaveTab(inner);
        else if (tabId === 'commission') renderCommissionTab(inner);
      }, {tablistHost: tabSlot});
      return;
    }

    // Academic space (教务管理)
    const hActs = make('div', 'ldg-head-actions');
    const refreshBtn = makeIconBtn({
      kind: 'refresh',
      label: '刷新云端数据',
      title: '刷新云端数据',
      cls: 'ghost',
      id: 'ldg-refresh-btn',
      onClick: () => void loadAcademic({force: true}),
    });
    hActs.append(refreshBtn);
    head.append(hl, hActs);
    root.append(head);

    appendBanners(root);

    if (loadState === 'loading' || loadState === 'idle') {
      root.append(make('div', 'ldg-empty', '加载中…'));
      return;
    }
    if (loadState === 'error') {
      const err = make('div', 'ldg-lock');
      err.append(make('p', '', '加载失败：' + loadError));
      const retry = makeDialogBtn('primary', '重试'); retry.onclick = () => void loadAcademic({force: true});
      err.append(retry);
      root.append(err);
      return;
    }

    renderTabsSection(root, ACADEMIC_TABS, academicTab, nextId => {
      academicTab = nextId;
      render();
      requestAnimationFrame(() => document.getElementById('ldg-tab-' + nextId)?.scrollIntoView?.({block: 'nearest', inline: 'nearest', container: 'nearest'}));
    }, (tabId, inner) => {
      if (tabId === 'billing') renderBillingTab(inner);
      else if (tabId === 'profiles') renderProfilesTab(inner);
    }, {tablistHost: tabSlot});
  }

  function createLedgerNavIcon() {
    const NS = 'http://www.w3.org/2000/svg';
    const mkSvg = (tag, attrs) => {
      const el = typeof document.createElementNS === 'function'
        ? document.createElementNS(NS, tag)
        : document.createElement(tag);
      for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, String(v));
      return el;
    };
    const svg = mkSvg('svg', {
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': ICON_STROKE_W,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    });
    svg.append(
      mkSvg('path', {d: 'M4 5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1-2-2z'}),
      mkSvg('path', {d: 'M8 3v18'}),
      mkSvg('path', {d: 'M12 8h5'}),
      mkSvg('path', {d: 'M12 12h5'})
    );
    return svg;
  }

  function syncNavButtonState() {
    const btn = document.getElementById('nav-ledger') || navBtn;
    if (!btn) return;
    const isAcademicOpen = open && activeSpace === 'academic';
    btn.classList.toggle('on', isAcademicOpen);
    btn.setAttribute('aria-pressed', String(isAcademicOpen));
  }

  function closePanel() {
    if (!open && !document.body.dataset.ledgerOpen && !privateUnlocked) return;
    open = false;
    actionInfo = '';
    actionError = '';
    lockPrivate({reason: ''});
    if (root) {
      root.textContent = '';
      root.hidden = true;
    }
    delete document.body.dataset.ledgerOpen;
    delete document.body.dataset.ledgerSpace;
    syncNavButtonState();
    const h = globalThis.location?.hash;
    if ((h === '#ledger' || h === '#private') && typeof globalThis.history?.replaceState === 'function') {
      try {
        globalThis.history.replaceState(null, '', (globalThis.location.pathname || '') + (globalThis.location.search || ''));
      } catch {}
    }
  }

  function openAcademic(tabId) {
    mount();
    if (privateUnlocked) lockPrivate({reason: ''});
    if (activeSpace !== 'academic' || !open) {
      actionInfo = '';
      actionError = '';
    }
    activeSpace = 'academic';
    if (tabId && ACADEMIC_TABS.some(t => t.id === tabId)) academicTab = tabId;
    open = true;
    document.body.dataset.ledgerOpen = 'true';
    document.body.dataset.ledgerSpace = 'academic';
    if (globalThis.location?.hash === '#private' && typeof globalThis.history?.replaceState === 'function') {
      try {
        globalThis.history.replaceState(null, '', (globalThis.location.pathname || '') + (globalThis.location.search || '') + '#ledger');
      } catch {}
    }
    syncNavButtonState();
    globalThis.wayonMemo?.close?.();
    globalThis.wayonMockExams?.close?.();
    globalThis.wayonAircon?.close?.();
    globalThis.wayonVocab?.close?.();
    if (typeof globalThis.wayonVocab?.closeLibrary === 'function') globalThis.wayonVocab.closeLibrary();
    else globalThis.wayonLibrary?.close?.();
    if (root) root.hidden = false;
    if (!client()) {
      clearAllAndSignOut();
      render();
      return;
    }
    if (loadState === 'signedout') loadState = 'idle';
    render();
    if (loadState !== 'ready') void loadAcademic();
    else if (!sheetDraft?.dirty && !ltDraft?.dirty && !isInteractionBusy() && (academicStale || Date.now() - lastAcademicLoadAt > 30000)) { academicStale = false; void loadAcademic({force: true}); }
  }

  function openPrivate(tabId) {
    mount();
    if (activeSpace !== 'private' || !open) {
      actionInfo = '';
      actionError = '';
    }
    activeSpace = 'private';
    if (tabId && PRIVATE_TABS.some(t => t.id === tabId)) privateTab = tabId;
    open = true;
    document.body.dataset.ledgerOpen = 'true';
    document.body.dataset.ledgerSpace = 'private';
    if (globalThis.location?.hash === '#ledger' && typeof globalThis.history?.replaceState === 'function') {
      try {
        globalThis.history.replaceState(null, '', (globalThis.location.pathname || '') + (globalThis.location.search || '') + '#private');
      } catch {}
    }
    syncNavButtonState();
    globalThis.wayonMemo?.close?.();
    globalThis.wayonMockExams?.close?.();
    globalThis.wayonAircon?.close?.();
    globalThis.wayonVocab?.close?.();
    if (typeof globalThis.wayonVocab?.closeLibrary === 'function') globalThis.wayonVocab.closeLibrary();
    else globalThis.wayonLibrary?.close?.();
    if (root) root.hidden = false;
    if (!client()) {
      clearAllAndSignOut();
      render();
      return;
    }
    if (loadState === 'signedout') loadState = 'idle';
    if (privateUnlocked && ownerCheckState === 'owner') {
      touchActivity();
      startIdleWatcher();
      render();
      if (privateLoadState !== 'ready') void loadPrivate();
    } else {
      render();
      void checkOwnerAndPrivateLock();
    }
  }

  function mount() {
    if (mounting) return;
    mounting = true;
    try {
      const list = document.getElementById('list');
      if (list) {
        if (!root) {
          root = make('section');
          root.id = 'ledger-panel';
          root.hidden = !open;
          root.setAttribute('aria-label', '教务与私密空间');
          root.addEventListener('focusout', () => setTimeout(flushDeferredRender, 0));
          for (const ev of ['pointerdown', 'keydown', 'input', 'scroll']) {
            root.addEventListener(ev, touchActivity, {passive: true});
          }
          list.before(root);
        } else if (!root.parentNode) {
          list.before(root);
        }
        const notice = list.parentNode && [...list.parentNode.children].find(e => e.classList?.contains('wayon-sync-notice'));
        if (notice && typeof root.compareDocumentPosition === 'function' && (root.compareDocumentPosition(notice) & 4)) {
          notice.after(root);
        }
      }
      if (!document.body.classList?.contains('wayon-room')) {
        let btn = document.getElementById('nav-ledger') || navBtn;
        const isAcademicOpen = open && activeSpace === 'academic';
        if (!btn) {
          btn = make('button', 'wayon-icon-control ux-labelled' + (isAcademicOpen ? ' on' : ''));
          btn.id = 'nav-ledger';
          btn.type = 'button';
          btn.title = '教务管理';
          btn.setAttribute('aria-label', '教务管理');
          btn.setAttribute('aria-pressed', String(isAcademicOpen));
          btn.append(createLedgerNavIcon(), make('span', 'ux-label', '教务'));
          btn.onclick = () => {
            if (open && activeSpace === 'academic') closePanel();
            else openAcademic();
          };
        } else {
          btn.classList.toggle('on', isAcademicOpen);
          btn.setAttribute('aria-pressed', String(isAcademicOpen));
        }
        navBtn = btn;
        const footer = document.querySelector('.sidebar-footer');
        const syncEl = document.getElementById('sync');
        const tabs = document.getElementById('tabs');
        if (footer && syncEl && syncEl.parentNode === footer) {
          const footerChildren = footer.children || [];
          const btnIdx = [...footerChildren].indexOf(btn);
          const syncIdx = [...footerChildren].indexOf(syncEl);
          if (btn.parentNode !== footer || btnIdx !== syncIdx - 1) {
            syncEl.before(btn);
          }
        } else if (footer) {
          if (btn.parentNode !== footer) footer.append(btn);
        } else if (tabs) {
          if (btn.parentNode !== tabs) tabs.append(btn);
        }
      }
    } finally {
      mountObserver?.takeRecords?.();
      mounting = false;
    }
  }

  function bindAuth() {
    const c = client();
    if (!c || authBoundClient === c) return !!c;
    authBoundClient = c;
    c.auth?.onAuthStateChange?.((event) => {
      if (event === 'SIGNED_OUT') {
        clearAllAndSignOut();
        if (open) render();
        return;
      }
      if (event === 'SIGNED_IN') {
        if (open) {
          if (activeSpace === 'private') {
            if (!privateUnlocked) void checkOwnerAndPrivateLock();
          } else if (loadState !== 'ready') {
            void loadAcademic({force: true});
          }
        }
      }
    });
    return true;
  }

  function checkHash() {
    const h = globalThis.location?.hash;
    if (h === '#private') openPrivate();
    else if (h === '#ledger') openAcademic();
  }

  function needsRemount(records) {
    if (!root || !root.parentNode) return true;
    const isRoom = Boolean(document.body.classList?.contains('wayon-room'));
    if (!isRoom && (!navBtn || !navBtn.parentNode)) return true;
    if (!Array.isArray(records) || !records.length) return true;
    const listParent = root.parentNode;
    const footer = !isRoom ? navBtn.parentNode : null;
    for (const r of records) {
      const t = r?.target;
      if (!t) continue;
      if (root && (t === root || (typeof root.contains === 'function' && root.contains(t)))) continue;
      if (modal && (t === modal || (typeof modal.contains === 'function' && modal.contains(t)))) continue;
      if (t === listParent || t === footer || t === document.body) return true;
    }
    return false;
  }

  function start() {
    mount();
    const lockPrivateIfExternalModal = () => {
      if (privateUnlocked || (open && activeSpace === 'private')) closePanel();
    };
    document.addEventListener('click', e => {
      const nav = e.target?.closest?.('#tabs button');
      if ((open || privateUnlocked) && nav && nav.id !== 'nav-ledger') {
        closePanel();
        return;
      }
      if (e.target?.closest?.('#wayon-rules-btn')) lockPrivateIfExternalModal();
    }, true);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        checkIdleTimeout();
        if (open && activeSpace === 'academic' && loadState === 'ready' && !sheetDraft?.dirty && !ltDraft?.dirty && !isInteractionBusy() && Date.now() - lastAcademicLoadAt > 30000) {
          void loadAcademic({force: true});
        }
      }
    });
    if (typeof MutationObserver === 'function') {
      let rulesDialogObserved = null;
      let rulesDialogObserver = null;
      const bindRulesDialogGuard = () => {
        const dlg = document.getElementById('wayon-rules-dialog');
        if (!dlg) return;
        if (dlg.open) lockPrivateIfExternalModal();
        if (dlg !== rulesDialogObserved) {
          rulesDialogObserver?.disconnect?.();
          rulesDialogObserved = dlg;
          rulesDialogObserver = new MutationObserver(() => {
            if (rulesDialogObserved?.open) lockPrivateIfExternalModal();
          });
          rulesDialogObserver.observe(dlg, {attributes: true, attributeFilter: ['open']});
        }
      };
      mountObserver = new MutationObserver(records => {
        bindRulesDialogGuard();
        if (needsRemount(records)) mount();
      });
      mountObserver.observe(document.body, {childList: true, subtree: true});
      attrObserver = new MutationObserver(() => {
        const ds = document.body.dataset || {};
        if ((open || privateUnlocked) && (ds.airconOpen || ds.memoOpen || ds.feedbackOpen || ds.libraryOpen || ds.mocksOpen)) closePanel();
      });
      attrObserver.observe(document.body, {attributes: true, attributeFilter: ['data-aircon-open', 'data-memo-open', 'data-feedback-open', 'data-library-open', 'data-mocks-open']});
      bindRulesDialogGuard();
    }
    let tries = 0;
    const wait = setInterval(() => {
      if (bindAuth() || ++tries > 60) {
        clearInterval(wait);
        if (open && activeSpace === 'academic' && loadState !== 'ready') void loadAcademic();
        if (open && activeSpace === 'private' && !privateUnlocked && (ownerCheckState === 'idle' || ownerCheckState === 'error' || privateLockState === 'idle' || privateLockState === 'error')) {
          void checkOwnerAndPrivateLock();
        }
      }
    }, 1000);
    addEventListener('wayon-refresh-ready', () => {
      bindAuth();
      if (open && activeSpace === 'academic' && loadState !== 'ready') void loadAcademic();
      if (open && activeSpace === 'private' && !privateUnlocked && (ownerCheckState === 'idle' || ownerCheckState === 'error' || privateLockState === 'idle' || privateLockState === 'error')) {
        void checkOwnerAndPrivateLock();
      }
      if (open) render();
    });
    addEventListener('wayon-refresh-updated', () => {
      if (loadState === 'ready') {
        if (open) void loadAcademic({force: true});
        else academicStale = true;
      }
      if (privateUnlocked && ownerCheckState === 'owner') void loadPrivate({force: true});
    });
    addEventListener('hashchange', checkHash);
    bindAuth();
    checkHash();
  }

  globalThis.wayonLedger = {
    open: openAcademic,
    openAcademic,
    openPrivate,
    close: closePanel,
    lock: (reason) => lockPrivate({reason: reason || '个人私密空间已手动锁定，内存数据已清空', rerender: open && activeSpace === 'private'}),
    isOpen: () => open,
    getSpace: () => activeSpace,
    isUnlocked: () => privateUnlocked,
    isPrivateUnlocked: () => privateUnlocked,
    isOwner: () => ownerCheckState === 'owner',
    checkIdleTimeout,
    parseMarkdownBlocks,
    renderMarkdownNode,
    sanitizeAcademicSummaryMd,
    extractCommissionSummaryMd,
    isForecastMonth,
    monthEndDate,
    computeLongTermForecast,
    parseGroupClassStatus,
    computeCommissionFromRecords,
    recomputeMonthMetaFromRecords: (records, ym) => recomputeBillingBreakdown(records, {yearMonth: ym || ''}),
    loadAll: loadAcademic,
    loadAcademic,
    loadPrivate,
    saveBlobToDesktop,
    buildMonthlyHoursXlsxBytes,
    buildTeacherCardRows,
    renderTeacherCardCanvas,
    renderLongTermCardCanvas,
    buildLongTermCardPngBlob,
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true});
  else start();
})();
