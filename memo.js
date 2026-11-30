// 备忘录: follow-ups for the workbench. Owner-only rows in wayon_memos; a local copy keeps working offline
// and is uploaded (by its own id) once the cloud is reachable. Nothing here touches schedules or homework.
// Reminders: sidebar badge counts undone memos due within 7 days (including overdue), a compact banner
// surfaces today/overdue memos on the Today view, and an optional Apple Calendar (.ics) subscription
// feed (via owner-scoped public.wayon_memo_feeds + wayon-memo-ics Edge Function) provides native alerts.
(() => {
  if (globalThis.wayonMemo || typeof document === 'undefined') return;
  const CACHE = 'wayon-memos-v1', GONE = 'wayon-memos-deleted-v1';
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const TIME_RE = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
  const WEEK_HORIZON_DAYS = 7;
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

  // Location-agnostic calendar date helpers (Temporal.PlainDate when available; Asia/Shanghai fallback for Safari).
  const today = () => {
    try {
      if (typeof globalThis.Temporal?.Now?.plainDateISO === 'function') {
        return globalThis.Temporal.Now.plainDateISO('Asia/Shanghai').toString();
      }
    } catch {}
    const parts = new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(new Date());
    const get = t => parts.find(p => p.type === t)?.value || '';
    return `${get('year')}-${get('month')}-${get('day')}`;
  };
  const shift = (d, n) => {
    try {
      if (typeof globalThis.Temporal?.PlainDate?.from === 'function') {
        return globalThis.Temporal.PlainDate.from(d).add({days: n}).toString();
      }
    } catch {}
    const t = new Date(d + 'T12:00:00Z');
    t.setUTCDate(t.getUTCDate() + n);
    return t.toISOString().slice(0, 10);
  };
  const parseDate = d => (typeof d === 'string' && DATE_RE.test(d.trim()) ? d.trim() : null);
  const parseTime = t => {
    const raw = typeof t === 'string' ? t.trim().slice(0, 5) : '';
    if (!TIME_RE.test(raw)) return null;
    try {
      if (typeof globalThis.Temporal?.PlainTime?.from === 'function') {
        return globalThis.Temporal.PlainTime.from(raw).toString().slice(0, 5);
      }
    } catch {}
    return raw;
  };
  const weekday = d => {
    try {
      if (typeof globalThis.Temporal?.PlainDate?.from === 'function') {
        return '一二三四五六日'[globalThis.Temporal.PlainDate.from(d).dayOfWeek - 1];
      }
    } catch {}
    return '日一二三四五六'[new Date(d + 'T12:00:00Z').getUTCDay()];
  };
  const mdOf = d => {
    try {
      if (typeof globalThis.Temporal?.PlainDate?.from === 'function') {
        const pd = globalThis.Temporal.PlainDate.from(d);
        return pd.month + '/' + pd.day;
      }
    } catch {}
    return Number(d.slice(5, 7)) + '/' + Number(d.slice(8, 10));
  };

  const uuid = () => globalThis.crypto?.randomUUID ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  const randomFeedToken = () => {
    const bytes = new Uint8Array(32);
    if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    let out = '';
    for (let i = 0; i < bytes.length; i++) {
      out += alphabet[bytes[i] & 63];
      if (out.length < 48 && i < 16) out += alphabet[(bytes[i] >> 2) & 63];
    }
    return out.slice(0, 48);
  };
  const read = (k, fallback) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? fallback; } catch { return fallback; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  let items = read(CACHE, []), gone = read(GONE, []), open = false, root = null, banner = null, icsDialog = null;
  let cloudState = 'local', cloudHydrated = false, supportsDueTime = true;
  let busy = false, resyncNeeded = false, showDone = false;
  let localRev = items.reduce((mx, m) => Math.max(mx, Number(m?.rev) || 0), 0);
  let pointerActive = false, renderDeferred = false, draftText = '', draftDue = '', draftTime = '', authBoundClient = null;
  let feedTokenCache = null, feedStatusMsg = '', feedBusy = false;

  const persist = () => { write(CACHE, items); write(GONE, gone); };
  const client = () => globalThis.wayonSupabaseClient?.client || null;
  const supabaseBaseUrl = () => String(globalThis.wayonSupabaseClient?.url || '').replace(/\/+$/, '');
  const FIELDS_WITH_TIME = 'id,text,due_date,due_time,done,done_at,created_at,updated_at';
  const FIELDS_BASIC = 'id,text,due_date,done,done_at,created_at,updated_at';
  const row = (m, withTime = supportsDueTime) => {
    const base = {id: m.id, text: m.text, due_date: parseDate(m.due_date), done: !!m.done, done_at: m.done_at || null};
    if (withTime) base.due_time = base.due_date ? parseTime(m.due_time) : null;
    return base;
  };
  const isMissingDueTimeErr = e => /due_time|PGRST204|42703/i.test(String(e?.message || e?.details || e?.code || e));

  const sortTodo = list => [...list].sort((a, b) =>
    (parseDate(a.due_date) || '9999-99-99').localeCompare(parseDate(b.due_date) || '9999-99-99') ||
    (parseTime(a.due_time) || '99:99').localeCompare(parseTime(b.due_time) || '99:99') ||
    String(a.created_at || '').localeCompare(String(b.created_at || ''))
  );

  function computeDueStats(todayStr = today()) {
    const weekEnd = shift(todayStr, WEEK_HORIZON_DAYS);
    const active = sortTodo(items.filter(m => m && !m.done));
    const overdue = [], dueToday = [], weekItems = [];
    for (const m of active) {
      const d = parseDate(m.due_date);
      if (!d) continue;
      if (d < todayStr) overdue.push(m);
      else if (d === todayStr) dueToday.push(m);
      if (d <= weekEnd) weekItems.push(m);
    }
    return {
      today: todayStr,
      weekEnd,
      overdue,
      dueToday,
      todayOrOverdue: [...overdue, ...dueToday],
      weekItems,
      weekCount: weekItems.length,
      todayCount: overdue.length + dueToday.length,
      totalTodo: active.length,
      hydrated: cloudHydrated,
    };
  }

  function updateIndicators() {
    const st = computeDueStats();
    const b = document.getElementById('nav-memo');
    if (b) {
      if (!cloudHydrated) {
        if ('todo' in b.dataset) delete b.dataset.todo;
      } else {
        const text = st.weekCount > 0 ? (st.weekCount > 99 ? '99+' : String(st.weekCount)) : '';
        if ((b.dataset.todo || '') !== text) {
          if (text) b.dataset.todo = text;
          else delete b.dataset.todo;
        }
      }
    }
    renderTodayBanner(st);
  }

  // Cloud: push local changes first (upsert by id, then deletions), then read the owner's rows back.
  async function sync() {
    const c = client();
    if (!c) { setState('local'); return; }
    if (busy) { resyncNeeded = true; return; }
    busy = true; resyncNeeded = false;
    let ok = false;
    try {
      const {data: session} = await c.auth.getSession();
      if (!session?.session) { cloudHydrated = true; setState('signedout'); return; }
      const dirtySnap = items.filter(m => m.dirty).map(m => ({id: m.id, rev: m.rev || 0, item: m}));
      if (dirtySnap.length) {
        let {error} = await c.from('wayon_memos').upsert(dirtySnap.map(d => row(d.item, supportsDueTime)), {onConflict: 'id'});
        if (error && supportsDueTime && isMissingDueTimeErr(error)) {
          supportsDueTime = false;
          ({error} = await c.from('wayon_memos').upsert(dirtySnap.map(d => row(d.item, false)), {onConflict: 'id'}));
        }
        if (error) throw error;
        for (const d of dirtySnap) {
          const cur = items.find(m => m.id === d.id);
          if (cur && (cur.rev || 0) === d.rev) delete cur.dirty;
        }
      }
      const goneSnap = [...new Set(gone)];
      if (goneSnap.length) {
        const {error} = await c.from('wayon_memos').delete().in('id', goneSnap);
        if (error) throw error;
        const deletedSet = new Set(goneSnap);
        gone = gone.filter(id => !deletedSet.has(id));
      }
      let {data, error} = await c.from('wayon_memos').select(supportsDueTime ? FIELDS_WITH_TIME : FIELDS_BASIC).order('created_at', {ascending: true});
      if (error && supportsDueTime && isMissingDueTimeErr(error)) {
        supportsDueTime = false;
        ({data, error} = await c.from('wayon_memos').select(FIELDS_BASIC).order('created_at', {ascending: true}));
      }
      if (error) throw error;
      const goneSet = new Set(gone);
      const localById = new Map(items.map(m => [m.id, m]));
      const merged = [], seenIds = new Set();
      for (const r of (data || [])) {
        if (goneSet.has(r.id)) continue;
        seenIds.add(r.id);
        const local = localById.get(r.id);
        const normalized = {...r, due_time: supportsDueTime ? parseTime(r.due_time) : parseTime(local?.due_time)};
        if (local?.dirty) merged.push({...normalized, ...local, dirty: true});
        else merged.push(normalized);
      }
      for (const m of items) {
        if (m.dirty && !seenIds.has(m.id) && !goneSet.has(m.id)) merged.push(m);
      }
      items = merged;
      cloudHydrated = true;
      persist();
      const stillDirty = items.some(m => m.dirty) || gone.length > 0;
      if (stillDirty) resyncNeeded = true;
      else setState('cloud');
      ok = true;
    } catch (e) {
      cloudHydrated = true;
      const missing = /wayon_memos|PGRST205|42P01|does not exist|schema cache/i.test(String(e?.message || e?.code || e));
      setState(missing ? 'notable' : 'error', e);
    } finally {
      busy = false;
      updateIndicators();
      if (open) { if (pointerActive) renderDeferred = true; else render(); }
      if (ok && resyncNeeded && client()) { resyncNeeded = false; void sync(); }
    }
  }
  function setState(s, err) {
    cloudState = s;
    if (err) console.warn('memo sync:', err);
    updateIndicators();
    if (open) { if (pointerActive) renderDeferred = true; else render(); }
  }
  function change(mutator, {deferRender = false} = {}) {
    mutator();
    persist();
    updateIndicators();
    if (deferRender && pointerActive) renderDeferred = true;
    else { renderDeferred = false; render(); }
    void sync();
  }
  const add = (text, due, dueTime) => change(() => {
    const cleanTime = parseTime(dueTime);
    const cleanDate = parseDate(due) || (cleanTime ? today() : null);
    items.push({
      id: uuid(), text, due_date: cleanDate, due_time: cleanDate ? cleanTime : null,
      done: false, done_at: null, created_at: new Date().toISOString(), dirty: true, rev: ++localRev,
    });
  });
  const update = (id, patch, opts) => change(() => {
    const m = items.find(x => x.id === id);
    if (!m) return;
    Object.assign(m, patch, {dirty: true, rev: ++localRev});
    if (!parseDate(m.due_date)) m.due_time = null;
    else m.due_time = parseTime(m.due_time);
  }, opts);
  const remove = id => change(() => {
    items = items.filter(x => x.id !== id);
    if (!gone.includes(id)) gone.push(id);
  });

  // Client-side RFC 5545 snapshot builder (offline fallback / instant download).
  function escIcs(s) {
    return String(s || '').replace(/\r\n?/g, '\n').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  }
  function buildLocalIcs() {
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Wayon//Memo Reminders//ZH', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'X-WR-CALNAME:Wayon 备忘提醒', 'X-WR-TIMEZONE:Asia/Shanghai',
      'BEGIN:VTIMEZONE', 'TZID:Asia/Shanghai', 'BEGIN:STANDARD',
      'TZOFFSETFROM:+0800', 'TZOFFSETTO:+0800', 'TZNAME:CST', 'DTSTART:19700101T000000',
      'END:STANDARD', 'END:VTIMEZONE',
    ];
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    for (const m of sortTodo(items.filter(x => x && !x.done && parseDate(x.due_date)))) {
      const txt = String(m.text || '').trim(); if (!txt) continue;
      const summary = txt.split(/\r?\n/)[0].trim().slice(0, 80);
      const d = parseDate(m.due_date), t = parseTime(m.due_time);
      const ymd = d.replace(/-/g, '');
      lines.push('BEGIN:VEVENT', `UID:wayon-memo-${String(m.id || '').replace(/[^A-Za-z0-9._-]/g, '')}@wayon-edu`, `DTSTAMP:${stamp}`);
      if (t) {
        const [hh, mm] = t.split(':').map(Number);
        const endTotal = hh * 60 + mm + 30;
        const endDate = endTotal >= 1440 ? shift(d, 1).replace(/-/g, '') : ymd;
        const eh = String(Math.floor((endTotal % 1440) / 60)).padStart(2, '0');
        const em = String(endTotal % 60).padStart(2, '0');
        lines.push(`DTSTART;TZID=Asia/Shanghai:${ymd}T${t.replace(':', '')}00`, `DTEND;TZID=Asia/Shanghai:${endDate}T${eh}${em}00`);
      } else {
        lines.push(`DTSTART;VALUE=DATE:${ymd}`, `DTEND;VALUE=DATE:${shift(d, 1).replace(/-/g, '')}`);
      }
      lines.push(`SUMMARY:${escIcs(summary)}`, `DESCRIPTION:${escIcs(txt + '\n\nWayon 工作台：https://wayon-edu.github.io/')}`, 'STATUS:CONFIRMED');
      if (t) {
        lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escIcs(summary)}`, 'TRIGGER:PT0S', 'END:VALARM');
        lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escIcs('15分钟后：' + summary)}`, 'TRIGGER:-PT15M', 'END:VALARM');
      } else {
        lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escIcs(summary)}`, 'TRIGGER;VALUE=DURATION:PT9H', 'END:VALARM');
      }
      lines.push('END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
  }

  async function ensureFeedToken(rotate = false) {
    const c = client();
    if (!c) throw new Error('NOT_CONNECTED');
    const {data: session} = await c.auth.getSession();
    const uid = session?.session?.user?.id;
    if (!uid) throw new Error('SIGNED_OUT');
    if (!rotate) {
      const {data, error} = await c.from('wayon_memo_feeds').select('feed_token,updated_at').limit(1);
      if (error) throw error;
      if (Array.isArray(data) && data[0]?.feed_token) {
        feedTokenCache = data[0].feed_token;
        return feedTokenCache;
      }
    }
    const nextToken = randomFeedToken();
    const {data, error} = await c.from('wayon_memo_feeds')
      .upsert({owner_id: uid, feed_token: nextToken}, {onConflict: 'owner_id'})
      .select('feed_token');
    if (error) throw error;
    feedTokenCache = (Array.isArray(data) && data[0]?.feed_token) || nextToken;
    return feedTokenCache;
  }

  const style = make('style'); style.id = 'wayon-memo-style'; style.textContent = `
    #nav-memo:before{display:none!important}#nav-memo{position:relative}#nav-memo svg{width:19px;height:19px;flex:none}
    #nav-memo[data-todo]:after{content:attr(data-todo);position:absolute;top:-3px;right:-5px;min-width:16px;height:16px;padding:0 4px;box-sizing:border-box;border-radius:8px;background:var(--bad,#d93025);color:#fff;font:600 10px/16px -apple-system,BlinkMacSystemFont,sans-serif;text-align:center;pointer-events:none}
    body[data-memo-open] #tabs button:not(#nav-memo){background:transparent!important;color:var(--fg-secondary)!important}
    body[data-memo-open] #list,body[data-memo-open] #memo-today-banner,body[data-memo-open] .workspace-top-bar,body[data-memo-open] .workspace-sub-bar,body[data-memo-open] #aircon-panel,body[data-memo-open] #feedback-panel,body[data-memo-open] #mocks-panel,body[data-memo-open] #ledger-panel,body[data-memo-open] .sidebar-footer .bar{display:none!important}
    body[data-feedback-open] #memo-today-banner,body[data-mocks-open] #memo-today-banner,body[data-ledger-open] #memo-today-banner,body[data-aircon-open] #memo-today-banner,body[data-mode="notice"] #memo-today-banner,body[data-mode="classroom"] #memo-today-banner{display:none!important}
    #memo-today-banner{width:100%;margin:0 0 12px;padding:10px 14px;border:1px solid color-mix(in srgb,var(--warning-fg,#9a6700) 26%,var(--line));border-radius:14px;background:color-mix(in srgb,var(--warning-bg,#fff8e8) 68%,var(--card));box-shadow:var(--shadow-card);box-sizing:border-box}
    #memo-today-banner[hidden]{display:none!important}
    .memo-tb-head{display:flex;align-items:center;gap:8px;margin-bottom:6px;font-size:13px;font-weight:650;color:var(--warning-fg,#805300)}
    .memo-tb-all{margin-left:auto;border:0;background:transparent;color:var(--accent,#0071e3);font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;padding:2px 4px}
    .memo-tb-all:hover{text-decoration:underline}
    .memo-tb-rows{display:flex;flex-direction:column;gap:6px}
    .memo-tb-row{display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--fg);line-height:1.4}
    .memo-tb-check{width:20px;height:20px;flex:none;border-radius:50%;border:1.5px solid var(--line-strong);background:var(--card);cursor:pointer;display:grid;place-items:center;padding:0;color:var(--fg);font-size:12px}
    .memo-tb-check:hover{border-color:var(--accent)}
    .memo-tb-text{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .memo-tb-more{margin-top:6px;font-size:12px;color:var(--muted)}
    #memo-panel{width:100%;max-width:880px}#memo-panel[hidden]{display:none!important}
    .memo-head{display:flex;align-items:center;gap:10px 12px;flex-wrap:wrap;margin-bottom:16px}
    .memo-head h2{font-size:24px;letter-spacing:-.025em;margin:0}.memo-count{font-size:13px;color:var(--muted)}
    .memo-head-right{margin-left:auto;display:inline-flex;align-items:center;gap:10px;flex-wrap:wrap}
    .memo-state{font-size:12px;color:var(--muted)}.memo-state.warn{color:var(--warning-fg,#9a6700)}
    .memo-cal-btn{display:inline-flex;align-items:center;gap:5px;min-height:32px;padding:0 12px;border:1px solid var(--line-strong);border-radius:999px;background:var(--card);color:var(--fg);font:inherit;font-size:12.5px;font-weight:600;cursor:pointer}
    .memo-cal-btn:hover{border-color:var(--accent);color:var(--accent)}
    .memo-add{display:flex;gap:8px;flex-wrap:wrap;padding:12px;border:1px solid var(--line);border-radius:14px;background:var(--card);box-shadow:var(--shadow-card);margin-bottom:18px}
    .memo-add input[type=text]{flex:1 1 240px;min-width:0;min-height:44px;padding:8px 12px;border:1px solid var(--line-strong);border-radius:10px;background:var(--code-bg);color:var(--fg);font:inherit;font-size:15px}
    .memo-add input[type=date],.memo-add input[type=time],.memo-item input[type=date],.memo-item input[type=time]{min-height:44px;padding:6px 10px;border:1px solid var(--line-strong);border-radius:10px;background:var(--code-bg);color:var(--fg);font:inherit;font-size:14px}
    .memo-add button{min-height:44px;padding:0 18px;border:0;border-radius:10px;background:var(--accent);color:#fff;font:inherit;font-size:14px;font-weight:600;cursor:pointer}
    .memo-list{display:flex;flex-direction:column;border:1px solid var(--line);border-radius:14px;background:var(--card);overflow:hidden}
    .memo-list:empty{display:none}
    .memo-empty{padding:28px;text-align:center;color:var(--muted);font-size:14px;border:1px dashed var(--line-strong);border-radius:14px}
    .memo-item{display:grid;grid-template-columns:32px minmax(0,1fr) auto 36px;align-items:center;gap:6px 10px;padding:10px 12px;border-bottom:1px solid var(--line)}
    .memo-item:last-child{border-bottom:0}
    .memo-check{width:24px;height:24px;border-radius:50%;border:1.5px solid var(--line-strong);background:transparent;cursor:pointer;display:grid;place-items:center;padding:0;color:#fff;font-size:14px;line-height:1}
    .memo-check:hover{border-color:var(--accent)}.memo-item.done .memo-check{background:var(--done);border-color:var(--done)}
    .memo-text{min-width:0;width:100%;border:1px solid transparent;border-radius:8px;padding:6px 8px;background:transparent;color:var(--fg);font:inherit;font-size:15px;line-height:1.5;resize:none;overflow:hidden}
    .memo-text:focus{border-color:var(--accent);background:var(--code-bg);outline:none}
    .memo-item.done .memo-text{color:var(--muted);text-decoration:line-through}
    .memo-due{display:inline-flex;align-items:center;gap:4px;white-space:nowrap;font-size:12px;font-weight:550;padding:4px 9px;border-radius:999px;background:var(--code-bg);color:var(--fg-secondary);border:0;cursor:pointer;font-family:inherit;min-height:28px}
    .memo-due.none{color:var(--muted);background:transparent;border:1px dashed var(--line-strong)}
    .memo-due.soon{background:color-mix(in srgb,var(--accent,#0071e3) 12%,var(--card));color:var(--accent,#0071e3)}
    .memo-due.today{background:var(--warning-bg,#fff8e8);color:var(--warning-fg,#805300)}
    .memo-due.late{background:var(--bad-bg);color:var(--bad-dark)}
    .memo-item.done .memo-due{opacity:.6}
    .memo-dt-edit{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap}
    .memo-dt-edit input[type=date],.memo-dt-edit input[type=time]{min-height:32px;padding:4px 8px;font-size:13px}
    .memo-dt-ok,.memo-dt-clr{min-height:30px;padding:0 9px;border-radius:8px;border:1px solid var(--line-strong);background:var(--card);color:var(--fg);font:inherit;font-size:12px;cursor:pointer}
    .memo-dt-ok{background:var(--accent);border-color:var(--accent);color:#fff;font-weight:600}
    .memo-del{width:32px;height:32px;border:0;border-radius:8px;background:transparent;color:var(--muted);font-size:18px;cursor:pointer}
    .memo-del:hover{background:var(--bad-bg);color:var(--bad)}
    .memo-done-toggle{margin:18px 0 8px;border:0;background:transparent;color:var(--muted);font:inherit;font-size:13px;cursor:pointer;padding:6px 0;min-height:36px}
    dialog#memo-ics-dialog{padding:0;border:1px solid var(--line);border-radius:18px;background:var(--card);color:var(--fg);width:min(480px,calc(100vw - 32px));max-height:85dvh;box-shadow:0 20px 60px rgba(0,0,0,.22)}
    dialog#memo-ics-dialog:modal{overscroll-behavior:contain}
    dialog#memo-ics-dialog::backdrop{background:rgba(15,23,42,.45);backdrop-filter:blur(2px);overflow:hidden;overscroll-behavior:contain}
    .memo-ics-body{padding:20px 22px;display:flex;flex-direction:column;gap:12px}
    .memo-ics-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .memo-ics-head h1{margin:0;font-size:18px;font-weight:700}
    .memo-ics-close{min-height:32px;padding:0 12px;border:1px solid var(--line-strong);border-radius:999px;background:transparent;color:var(--fg);font:inherit;font-size:13px;cursor:pointer}
    .memo-ics-desc{margin:0;font-size:13.5px;color:var(--fg-secondary);line-height:1.55}
    .memo-ics-url{width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid var(--line-strong);border-radius:10px;background:var(--code-bg);color:var(--fg);font:12.5px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace}
    .memo-ics-actions{display:flex;flex-wrap:wrap;gap:8px}
    .memo-ics-primary{display:inline-flex;align-items:center;justify-content:center;min-height:38px;padding:0 16px;border:0;border-radius:10px;background:var(--accent,#0071e3);color:#fff;font:inherit;font-size:13.5px;font-weight:600;text-decoration:none;cursor:pointer}
    .memo-ics-sec{display:inline-flex;align-items:center;justify-content:center;min-height:38px;padding:0 13px;border:1px solid var(--line-strong);border-radius:10px;background:var(--card);color:var(--fg);font:inherit;font-size:13px;font-weight:550;cursor:pointer}
    .memo-ics-sec:hover{border-color:var(--accent)}
    .memo-ics-tip{margin:0;padding:10px 12px;border-radius:10px;background:var(--code-bg);font-size:12.5px;color:var(--muted);line-height:1.55}
    .memo-ics-status{margin:0;font-size:12.5px;color:var(--warning-fg,#9a6700)}
    @media(max-width:599px){.memo-item{grid-template-columns:32px minmax(0,1fr) 36px}.memo-item .memo-due,.memo-item .memo-dt-edit,.memo-item input[type=date]{grid-column:2;justify-self:start}.memo-del{grid-column:3;grid-row:1}}
  `; document.head.append(style);

  function dueLabel(d, dueTime) {
    const cleanDate = parseDate(d);
    if (!cleanDate) return {text: '＋ 截止日期', cls: 'none'};
    const cleanTime = parseTime(dueTime);
    const tStr = cleanTime ? ' ' + cleanTime : '';
    const t = today(), md = mdOf(cleanDate), weekEnd = shift(t, WEEK_HORIZON_DAYS);
    if (cleanDate < t) return {text: '已逾期 · ' + md + tStr, cls: 'late'};
    if (cleanDate === t) return {text: (cleanTime ? '今天 ' + cleanTime : '今天截止'), cls: 'today'};
    if (cleanDate === shift(t, 1)) return {text: '明天 · ' + md + tStr, cls: 'soon'};
    if (cleanDate <= weekEnd) return {text: md + ' 周' + weekday(cleanDate) + tStr, cls: 'soon'};
    return {text: md + ' 周' + weekday(cleanDate) + tStr, cls: ''};
  }
  const grow = a => { a.style.height = 'auto'; a.style.height = a.scrollHeight + 'px'; };

  function renderTodayBanner(st = computeDueStats()) {
    if (!banner) return;
    if (!cloudHydrated || !st.todayOrOverdue.length) {
      banner.hidden = true;
      banner.textContent = '';
      return;
    }
    banner.hidden = false;
    banner.textContent = '';
    const head = make('div', 'memo-tb-head');
    head.append(make('span', '', `📌 今日/逾期备忘（${st.todayCount}）`));
    const allBtn = make('button', 'memo-tb-all', '查看全部备忘 ›');
    allBtn.type = 'button';
    allBtn.onclick = () => openPanel();
    head.append(allBtn);
    banner.append(head);

    const rows = make('div', 'memo-tb-rows');
    const shown = st.todayOrOverdue.slice(0, 3);
    for (const m of shown) {
      const r = make('div', 'memo-tb-row');
      const ck = make('button', 'memo-tb-check', '');
      ck.type = 'button';
      ck.setAttribute('aria-label', '标为完成：' + m.text);
      ck.onclick = () => update(m.id, {done: true, done_at: new Date().toISOString()});
      const due = dueLabel(m.due_date, m.due_time);
      const pill = make('span', 'memo-due ' + due.cls, due.text);
      const txt = make('span', 'memo-tb-text', m.text);
      txt.title = m.text;
      r.append(ck, pill, txt);
      rows.append(r);
    }
    banner.append(rows);
    if (st.todayOrOverdue.length > shown.length) {
      banner.append(make('div', 'memo-tb-more', `另有 ${st.todayOrOverdue.length - shown.length} 条，点右上角进入备忘录查看`));
    }
  }

  function itemRow(m) {
    const li = make('div', 'memo-item' + (m.done ? ' done' : ''));
    const check = make('button', 'memo-check', m.done ? '✓' : ''); check.type = 'button';
    check.setAttribute('aria-label', (m.done ? '标为未完成：' : '标为完成：') + m.text);
    check.onclick = () => update(m.id, {done: !m.done, done_at: m.done ? null : new Date().toISOString()});
    const text = make('textarea', 'memo-text'); text.rows = 1; text.value = m.text; text.setAttribute('aria-label', '备忘内容');
    text.oninput = () => grow(text);
    text.onkeydown = e => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (e.isComposing || e.keyCode === 229) return;
        text.blur();
      }
      if (e.key === 'Escape') { text.value = m.text; text.blur(); }
    };
    text.onblur = () => { const v = text.value.trim(); if (!v) { text.value = m.text; grow(text); return; } if (v !== m.text) update(m.id, {text: v}, {deferRender: true}); };
    const due = dueLabel(m.due_date, m.due_time), badge = make('button', 'memo-due ' + due.cls, due.text); badge.type = 'button';
    badge.title = m.due_date ? ('截止 ' + m.due_date + (m.due_time ? ' ' + m.due_time : '') + '（点一下修改）') : '添加截止日期与提醒时间';
    badge.onclick = () => {
      const box = make('div', 'memo-dt-edit');
      const picker = make('input'); picker.type = 'date'; picker.value = parseDate(m.due_date) || ''; picker.setAttribute('aria-label', '截止日期');
      const timePicker = make('input'); timePicker.type = 'time'; timePicker.value = parseTime(m.due_time) || ''; timePicker.setAttribute('aria-label', '提醒时间（可选）');
      const okBtn = make('button', 'memo-dt-ok', '确定'); okBtn.type = 'button';
      const clrBtn = make('button', 'memo-dt-clr', '清空'); clrBtn.type = 'button';
      let committed = false;
      const commitBoth = () => {
        if (committed) return;
        const tVal = parseTime(timePicker.value);
        const dVal = parseDate(picker.value) || (tVal ? today() : null);
        committed = true;
        if (document.activeElement === picker || document.activeElement === timePicker) document.activeElement.blur();
        if (dVal !== parseDate(m.due_date) || tVal !== parseTime(m.due_time)) {
          update(m.id, {due_date: dVal, due_time: dVal ? tVal : null});
        } else {
          render();
        }
      };
      const onKey = e => {
        if (e.key === 'Escape') { committed = true; render(); }
        if (e.key === 'Enter') {
          if (e.isComposing || e.keyCode === 229) return;
          e.preventDefault();
          commitBoth();
        }
      };
      picker.onkeydown = onKey;
      timePicker.onkeydown = onKey;
      okBtn.onclick = commitBoth;
      clrBtn.onclick = () => {
        committed = true;
        update(m.id, {due_date: null, due_time: null});
      };
      box.append(picker, timePicker, okBtn, clrBtn);
      badge.replaceWith(box);
      picker.focus();
      try { picker.showPicker?.(); } catch {}
    };
    const del = make('button', 'memo-del', '×'); del.type = 'button'; del.setAttribute('aria-label', '删除：' + m.text);
    del.onclick = () => { if (confirm('删除这条备忘？\n' + m.text)) remove(m.id); };
    li.append(check, text, badge, del);
    requestAnimationFrame(() => grow(text));
    return li;
  }

  function installLightDismissFallback(dialog) {
    if (typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype) return;
    if (dialog.dataset.ldBound) return;
    dialog.dataset.ldBound = '1';
    const outside = e => {
      if (typeof dialog.getBoundingClientRect !== 'function') return false;
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    dialog.addEventListener?.('pointerdown', e => { pressedOutside = outside(e); });
    dialog.addEventListener?.('pointerup', e => { if (pressedOutside && outside(e)) dialog.close(); });
  }

  function downloadLocalIcs() {
    if (typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) return;
    const blob = new Blob([buildLocalIcs()], {type: 'text/calendar;charset=utf-8'});
    const href = URL.createObjectURL(blob);
    const a = make('a');
    a.href = href;
    a.download = `wayon-memos-${today()}.ics`;
    document.body.append(a);
    a.click();
    a.remove?.();
    setTimeout(() => URL.revokeObjectURL(href), 5000);
  }

  function renderIcsDialogContent() {
    if (!icsDialog) return;
    icsDialog.textContent = '';
    const body = make('div', 'memo-ics-body');
    const head = make('div', 'memo-ics-head');
    const h1 = make('h1', '', '订阅到 Apple 日历（锁屏提醒）');
    h1.id = 'memo-ics-title';
    const closeBtn = make('button', 'memo-ics-close', '关闭');
    closeBtn.type = 'button';
    closeBtn.autofocus = true;
    closeBtn.onclick = () => icsDialog.close();
    head.append(h1, closeBtn);
    body.append(head);

    body.append(make('p', 'memo-ics-desc', '在 iPhone 或 Mac 日历订阅一次后，网页里新增或勾掉的带日期/时间备忘会自动同步到系统日历并按时弹窗提醒。'));

    const base = supabaseBaseUrl();
    const httpsUrl = feedTokenCache && base ? `${base}/functions/v1/wayon-memo-ics?token=${encodeURIComponent(feedTokenCache)}` : '';
    const webcalUrl = httpsUrl ? httpsUrl.replace(/^https:/i, 'webcal:') : '';

    if (feedBusy) {
      body.append(make('p', 'memo-ics-status', '正在读取专属订阅链接…'));
    } else if (httpsUrl) {
      const urlInput = make('input', 'memo-ics-url');
      urlInput.type = 'text';
      urlInput.readOnly = true;
      urlInput.value = httpsUrl;
      urlInput.setAttribute('aria-label', '私人日历订阅链接');
      urlInput.onclick = () => urlInput.select?.();
      body.append(urlInput);

      const actions = make('div', 'memo-ics-actions');
      const subLink = make('a', 'memo-ics-primary', '📅 在 Apple 日历中订阅');
      subLink.href = webcalUrl;
      const copyBtn = make('button', 'memo-ics-sec', '复制订阅链接');
      copyBtn.type = 'button';
      copyBtn.onclick = async () => {
        try {
          await navigator.clipboard.writeText(httpsUrl);
          copyBtn.textContent = '✓ 已复制';
          setTimeout(() => { copyBtn.textContent = '复制订阅链接'; }, 1800);
        } catch {
          urlInput.select?.();
        }
      };
      const resetBtn = make('button', 'memo-ics-sec', '重置链接');
      resetBtn.type = 'button';
      resetBtn.onclick = async () => {
        if (!confirm('重置后旧日历订阅链接将立即失效，需要在手机/电脑重新订阅一次。继续？')) return;
        feedBusy = true; feedStatusMsg = ''; renderIcsDialogContent();
        try {
          await ensureFeedToken(true);
          feedStatusMsg = '已生成新订阅链接，旧链接已失效。';
        } catch (err) {
          feedStatusMsg = '重置失败：' + (err?.message || '请稍后重试');
        } finally {
          feedBusy = false; renderIcsDialogContent();
        }
      };
      actions.append(subLink, copyBtn, resetBtn);
      body.append(actions);
    }

    if (feedStatusMsg) body.append(make('p', 'memo-ics-status', feedStatusMsg));

    const dlRow = make('div', 'memo-ics-actions');
    const dlBtn = make('button', 'memo-ics-sec', '下载当前 .ics 快照');
    dlBtn.type = 'button';
    dlBtn.onclick = () => downloadLocalIcs();
    dlRow.append(dlBtn);
    body.append(dlRow);

    body.append(make('p', 'memo-ics-tip', '提示：在 Apple 日历确认订阅时，请关闭「移除提醒」（保留闹钟），并将「自动刷新」设为「每 15 分钟」。具体时刻备忘会按准点 + 提前 15 分钟提醒，全天备忘会在当天 09:00 提醒。'));
    icsDialog.append(body);
  }

  async function openCalendarDialog() {
    if (!icsDialog) {
      icsDialog = make('dialog');
      icsDialog.id = 'memo-ics-dialog';
      icsDialog.setAttribute('closedby', 'any');
      icsDialog.setAttribute('aria-labelledby', 'memo-ics-title');
      installLightDismissFallback(icsDialog);
      document.body.append(icsDialog);
    }
    feedBusy = true;
    feedStatusMsg = '';
    renderIcsDialogContent();
    if (typeof icsDialog.showModal === 'function') {
      if (!icsDialog.open) icsDialog.showModal();
    } else {
      icsDialog.open = true;
    }
    try {
      await ensureFeedToken(false);
    } catch (err) {
      const raw = String(err?.message || err?.code || err);
      if (raw === 'SIGNED_OUT' || raw === 'NOT_CONNECTED') {
        feedStatusMsg = '请先登录工作台云端账号后再获取专属订阅链接（下方仍可先下载本地 .ics 快照）。';
      } else if (/wayon_memo_feeds|PGRST205|42P01/i.test(raw)) {
        feedStatusMsg = '云端订阅表尚未初始化，执行最新数据库迁移后即可生成专属订阅链接（下方可先下载 .ics 快照）。';
      } else {
        feedStatusMsg = '暂时无法读取订阅链接：' + raw;
      }
    } finally {
      feedBusy = false;
      renderIcsDialogContent();
    }
  }

  function render() {
    if (!root) return;
    const active = document.activeElement;
    const editing = active && root.contains(active) && active.matches('.memo-item .memo-text, .memo-item input[type=date], .memo-item input[type=time]');
    if (editing) return;   // never rebuild under an active row editor; the next change re-renders
    const liveAddText = root.querySelector('.memo-add input[type=text]');
    const liveAddDate = root.querySelector('.memo-add input[type=date]');
    const liveAddTime = root.querySelector('.memo-add input[type=time]');
    if (liveAddText) draftText = liveAddText.value;
    if (liveAddDate) draftDue = liveAddDate.value;
    if (liveAddTime) draftTime = liveAddTime.value;
    const addTextFocused = active && active === liveAddText;
    const selStart = addTextFocused ? active.selectionStart : null, selEnd = addTextFocused ? active.selectionEnd : null;
    root.textContent = '';
    const todo = sortTodo(items.filter(m => !m.done));
    const finished = items.filter(m => m.done).sort((a, b) => String(b.done_at || '').localeCompare(String(a.done_at || '')));
    const st = computeDueStats();
    const head = make('div', 'memo-head');
    const countText = todo.length ? (todo.length + ' 件待跟进' + (st.weekCount ? ` · 一周内 ${st.weekCount} 件` : '')) : '全部完成';
    head.append(make('h2', '', '备忘录'), make('span', 'memo-count', countText));
    const headRight = make('div', 'memo-head-right');
    const calBtn = make('button', 'memo-cal-btn', '📅 订阅到日历');
    calBtn.type = 'button';
    calBtn.onclick = () => void openCalendarDialog();
    const states = {cloud: ['已同步云端', ''], local: ['仅保存在本机，登录云端后自动上传', 'warn'], signedout: ['未登录：先存本机，登录后自动上传', 'warn'],
      notable: ['云端备忘录表尚未开通：先存本机，开通后自动上传', 'warn'], error: ['云端暂时连不上：先存本机，稍后自动重试', 'warn']};
    const [msg, cls] = states[cloudState] || states.local;
    headRight.append(calBtn, make('span', 'memo-state ' + cls, msg));
    head.append(headRight);
    root.append(head);

    const form = make('form', 'memo-add'), input = make('input'), date = make('input'), time = make('input'), btn = make('button', '', '添加');
    input.type = 'text'; input.placeholder = '需要跟进的事…（回车添加）'; input.maxLength = 1000; input.setAttribute('aria-label', '新备忘');
    input.value = draftText; input.oninput = () => { draftText = input.value; };
    date.type = 'date'; date.setAttribute('aria-label', '截止日期（可选）'); date.title = '截止日期（可选）';
    date.value = draftDue; date.oninput = date.onchange = () => { draftDue = date.value; };
    time.type = 'time'; time.setAttribute('aria-label', '提醒时间（可选）'); time.title = '提醒时间（可选，例如 17:40）';
    time.value = draftTime; time.oninput = time.onchange = () => { draftTime = time.value; };
    btn.type = 'submit';
    form.onsubmit = e => {
      e.preventDefault();
      const v = input.value.trim(), dueVal = date.value, timeVal = time.value;
      if (!v) { input.focus(); return; }
      draftText = ''; draftDue = ''; draftTime = ''; input.value = ''; date.value = ''; time.value = '';
      if (document.activeElement === date || document.activeElement === time) document.activeElement.blur();
      add(v, dueVal, timeVal);
      requestAnimationFrame(() => root.querySelector('.memo-add input[type=text]')?.focus());
    };
    form.append(input, date, time, btn); root.append(form);
    if (addTextFocused) {
      input.focus({preventScroll: true});
      if (typeof selStart === 'number') try { input.setSelectionRange(selStart, selEnd); } catch {}
    }
    if (!todo.length && !finished.length) root.append(make('div', 'memo-empty', '还没有备忘。把需要跟进的事写在上面，完成后点圆圈勾掉。'));
    const list = make('div', 'memo-list'); todo.forEach(m => list.append(itemRow(m))); root.append(list);
    if (finished.length) {
      const toggle = make('button', 'memo-done-toggle', (showDone ? '▾ ' : '▸ ') + '已完成 ' + finished.length); toggle.type = 'button';
      toggle.onclick = () => { showDone = !showDone; render(); }; root.append(toggle);
      if (showDone) { const done = make('div', 'memo-list'); finished.forEach(m => done.append(itemRow(m))); root.append(done); }
    }
  }

  function openPanel() {
    open = true;
    document.body.dataset.memoOpen = 'true';
    if (root) root.hidden = false;
    const b = document.getElementById('nav-memo');
    b?.classList.add('on');
    b?.setAttribute('aria-pressed', 'true');
    render();
    void sync();
  }
  function close() {
    open = false; if (root) root.hidden = true; delete document.body.dataset.memoOpen;
    const b = document.getElementById('nav-memo'); b?.classList.remove('on'); b?.setAttribute('aria-pressed', 'false');
  }
  function mount() {
    const tabs = document.getElementById('tabs'), list = document.getElementById('list'); if (!tabs || !list) return;
    if (!root) { root = make('section'); root.id = 'memo-panel'; root.hidden = !open; root.setAttribute('aria-label', '备忘录'); list.before(root); }
    if (!banner) { banner = make('section'); banner.id = 'memo-today-banner'; banner.hidden = true; banner.setAttribute('aria-label', '今日与逾期备忘提醒'); list.before(banner); }
    // Keep the cloud notice above the panel, matching the other views.
    const notice = list.parentNode && [...list.parentNode.children].find(e => e.classList.contains('wayon-sync-notice'));
    if (notice && root.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING) notice.after(root);
    if (!document.getElementById('nav-memo')) {
      const b = make('button', 'wayon-icon-control' + (open ? ' on' : '')); b.id = 'nav-memo'; b.type = 'button'; b.title = '备忘录'; b.setAttribute('aria-label', '备忘录'); b.setAttribute('aria-pressed', String(open));
      b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4h6v3H9z M7 5H5v16h14V5h-2 M8.5 12l1.5 1.5 3-3 M8.5 17h7"/></svg>';
      b.onclick = () => openPanel();
      tabs.append(b);
    }
    updateIndicators();
  }
  function bindAuth() {
    const c = client();
    if (!c || authBoundClient === c) return !!c;
    authBoundClient = c;
    c.auth?.onAuthStateChange?.(() => { feedTokenCache = null; void sync(); });
    return true;
  }
  function start() {
    mount();
    const clearPointer = () => {
      if (!pointerActive && !renderDeferred) return;
      pointerActive = false;
      if (renderDeferred) { renderDeferred = false; setTimeout(() => { if (open) render(); }, 0); }
    };
    document.addEventListener('pointerdown', () => { pointerActive = true; }, true);
    document.addEventListener('pointerup', clearPointer, true);
    document.addEventListener('pointercancel', clearPointer, true);
    addEventListener('blur', clearPointer);
    document.addEventListener('click', e => { const nav = e.target.closest?.('#tabs button'); if (open && nav && nav.id !== 'nav-memo') close(); }, true);
    new MutationObserver(mount).observe(document.body, {childList: true, subtree: true});
    new MutationObserver(() => {
      const ds = document.body.dataset || {};
      if (open && (ds.airconOpen || ds.feedbackOpen || ds.mocksOpen || ds.ledgerOpen)) close();
    }).observe(document.body, {attributes: true, attributeFilter: ['data-aircon-open', 'data-feedback-open', 'data-mocks-open', 'data-ledger-open']});
    // The workspace publishes its Supabase client after login; sync once it appears and on auth/focus/online.
    let tries = 0; const wait = setInterval(() => {
      if (bindAuth() || ++tries > 60) {
        clearInterval(wait);
        if (!client()) cloudHydrated = true;
        void sync();
      }
    }, 1000);
    addEventListener('wayon-refresh-ready', () => { bindAuth(); void sync(); });
    addEventListener('focus', () => { bindAuth(); void sync(); });
    addEventListener('online', () => { bindAuth(); void sync(); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { bindAuth(); void sync(); } });
    if (bindAuth()) void sync();
  }
  globalThis.wayonMemo = {close, open: openPanel, isOpen: () => open, stats: () => computeDueStats(), buildLocalIcs};
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true}); else start();
})();
