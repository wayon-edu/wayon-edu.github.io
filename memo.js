// 备忘录: follow-ups for the workbench. Owner-only rows in wayon_memos; a local copy keeps working offline
// and is uploaded (by its own id) once the cloud is reachable. Nothing here touches schedules or homework.
// Reminders: sidebar badge counts undone memos due within 7 days (including overdue), a compact banner
// surfaces today/overdue memos on the Today view, and an optional Apple Calendar (.ics) subscription
// feed (via owner-scoped public.wayon_memo_feeds + wayon-memo-ics Edge Function) provides native alerts.
(() => {
  if (globalThis.wayonMemo || typeof document === 'undefined') return;
  const CACHE = 'wayon-memos-v1', GONE = 'wayon-memos-deleted-v1';
  const ALERTS_CACHE = 'wayon-schedule-alerts-v1', ALERTS_ACKED = 'wayon-schedule-alerts-acked-v1';
  const ALERTS_SLUG = 'schedule-change-alerts';
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const TIME_RE = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
  const WEEK_HORIZON_DAYS = 7;
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const ICO_CAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2.5" fill="#EBF3FC"/><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h13A2.5 2.5 0 0 1 21 7.5V10H3Z" fill="#DCEBFA" stroke="none"/><path d="M16 3v4M8 3v4M3 10h18" stroke="#0F6CBD"/></svg>';
  const ICO_PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const ICO_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';
  const ICO_CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5L6.5 17.5"/></svg>';
  const ICO_TRASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l1 14a2 2 0 0 0 2 1.85h6a2 2 0 0 0 2-1.85L18 6Z" fill="#FDECEA"/><path d="M3 6h18M8 6V4.5A1.5 1.5 0 0 1 9.5 3h5A1.5 1.5 0 0 1 16 4.5V6"/><path d="M10 11v5M14 11v5" stroke="#C43E1C"/></svg>';
  const ICO_ARROW_R = '<svg viewBox="0 0 24 24" fill="none" stroke="#0F6CBD" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  const ICO_COPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2" fill="#EBF3FC"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="#0F6CBD"/></svg>';
  const ICO_DOWNLOAD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="15" width="16" height="5" rx="1.5" fill="#EBF3FC" stroke="none"/><path d="M12 4v11m0 0-4-4m4 4 4-4" stroke="#0F6CBD"/><path d="M4 19h16"/></svg>';
  const ICO_RESET = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6" stroke="#C43E1C"/></svg>';
  const ICO_NOTE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3.5" width="16" height="17" rx="2.5" fill="#EBF3FC"/><path d="M8 8.5h8M8 12.5h8M8 16.5h5" stroke="#0F6CBD"/></svg>';
  const setTip = (el, label) => { el.setAttribute('aria-label', label); el.setAttribute('data-tip', label); el.title = label; };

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
  let alertBanner = null, alertLive = null, alertItems = read(ALERTS_CACHE, []), alertDocId = null, alertDocMeta = null;
  let localAlertAcked = read(ALERTS_ACKED, {});
  if (!localAlertAcked || typeof localAlertAcked !== 'object' || Array.isArray(localAlertAcked)) localAlertAcked = {};
  let alertsHydrated = false, alertsExpanded = false, alertsBusy = false, alertsResyncNeeded = false, lastAlertBannerSig = null;
  let cloudState = 'local', cloudHydrated = false, supportsDueTime = true;
  let busy = false, resyncNeeded = false, showDone = false;
  let localRev = items.reduce((mx, m) => Math.max(mx, Number(m?.rev) || 0), 0);
  let pointerActive = false, renderDeferred = false, draftText = '', draftDue = '', draftTime = '', authBoundClient = null;
  let feedTokenCache = null, feedStatusMsg = '', feedBusy = false;
  let lastBannerSig = null, mountObserver = null, mounting = false;

  const persist = () => { write(CACHE, items); write(GONE, gone); };
  const persistAlerts = () => { write(ALERTS_CACHE, alertItems); write(ALERTS_ACKED, localAlertAcked); };
  const ALERT_PRIORITY = {removed: 0, cancelled: 1, modified: 2, restored: 3, added: 4};
  const ALERT_BADGE = {removed: '移除', cancelled: '取消', modified: '改动', restored: '恢复', added: '新增'};
  const unreadScheduleAlerts = () => {
    const list = Array.isArray(alertItems) ? alertItems : [];
    return list
      .filter(a => a && a.id && !a.acked && !localAlertAcked[a.id])
      .sort((a, b) =>
        ((ALERT_PRIORITY[a.kind] ?? 9) - (ALERT_PRIORITY[b.kind] ?? 9)) ||
        String(a.date || '').localeCompare(String(b.date || '')) ||
        String(a.time_range || '').localeCompare(String(b.time_range || '')) ||
        String(a.student || '').localeCompare(String(b.student || '')) ||
        String(a.id || '').localeCompare(String(b.id || ''))
      );
  };
  function announceAlert(msg) {
    if (!alertLive) return;
    alertLive.textContent = '';
    requestAnimationFrame(() => { if (alertLive) alertLive.textContent = msg; });
  }
  async function syncScheduleAlerts() {
    const c = client();
    if (!c) return;
    if (alertsBusy) { alertsResyncNeeded = true; return; }
    alertsBusy = true;
    alertsResyncNeeded = false;
    let alertOk = false;
    try {
      const {data: session} = await c.auth.getSession();
      if (!session?.session) {
        alertsHydrated = true;
        renderScheduleAlertBanner();
        return;
      }
      const tbl = c.from?.('wayon_reference_docs');
      const sel = tbl && typeof tbl.select === 'function' ? tbl.select('id,body_md,updated_at') : null;
      if (!sel || typeof sel.eq !== 'function') {
        alertsHydrated = true;
        renderScheduleAlertBanner();
        return;
      }
      const {data, error} = await sel
        .eq('slug', ALERTS_SLUG)
        .maybeSingle();
      if (error) throw error;
      let parsed = {schema: 1, items: []};
      if (data && typeof data.body_md === 'string' && data.body_md.trim()) {
        try {
          const obj = JSON.parse(data.body_md);
          if (obj && typeof obj === 'object' && Array.isArray(obj.items)) parsed = obj;
        } catch {}
      }
      alertDocId = data?.id || null;
      alertDocMeta = parsed;
      const remoteItems = Array.isArray(parsed.items) ? parsed.items.filter(x => x && typeof x === 'object' && x.id) : [];
      let needsWrite = false;
      const remoteIds = new Set();
      const merged = remoteItems.map(item => {
        const id = String(item.id);
        remoteIds.add(id);
        if (!item.acked && localAlertAcked[id]) {
          needsWrite = true;
          return {...item, acked: true, acked_at: localAlertAcked[id]};
        }
        return item;
      });
      if (needsWrite && alertDocId) {
        const nowIso = new Date().toISOString();
        const nextDoc = {...parsed, schema: 1, updated_at: nowIso, items: merged};
        const {error: updErr} = await c
          .from('wayon_reference_docs')
          .update({body_md: JSON.stringify(nextDoc), updated_at: nowIso})
          .eq('id', alertDocId);
        if (updErr) throw updErr;
        alertDocMeta = nextDoc;
        for (const it of merged) {
          if (it.acked && localAlertAcked[it.id]) delete localAlertAcked[it.id];
        }
      } else {
        for (const id of Object.keys(localAlertAcked)) {
          const matched = merged.find(it => String(it.id) === id);
          if (!remoteIds.has(id) || matched?.acked) delete localAlertAcked[id];
        }
      }
      alertItems = merged;
      alertsHydrated = true;
      persistAlerts();
      alertOk = true;
    } catch (e) {
      alertsHydrated = true;
      if (e?.name !== 'AssertionError') console.warn('schedule alerts sync:', e);
    } finally {
      alertsBusy = false;
      renderScheduleAlertBanner();
      if (alertOk && alertsResyncNeeded && client()) {
        alertsResyncNeeded = false;
        void syncScheduleAlerts();
      }
    }
  }
  function ackScheduleAlerts(ids) {
    const idList = (Array.isArray(ids) ? ids : [ids]).map(x => String(x || '')).filter(Boolean);
    if (!idList.length) return;
    const nowIso = new Date().toISOString();
    const idSet = new Set(idList);
    for (const id of idList) localAlertAcked[id] = nowIso;
    alertItems = (Array.isArray(alertItems) ? alertItems : []).map(it =>
      it && idSet.has(String(it.id)) ? {...it, acked: true, acked_at: nowIso} : it
    );
    persistAlerts();
    if (!unreadScheduleAlerts().length) alertsExpanded = false;
    renderScheduleAlertBanner();
    announceAlert(idList.length > 1 ? `已将 ${idList.length} 条课表变动标为已读` : '已将该条课表变动标为已读');
    void syncScheduleAlerts();
  }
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
      void syncScheduleAlerts();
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
    body[data-memo-open] #list,body[data-memo-open] #memo-today-banner,body[data-memo-open] #schedule-change-banner,body[data-memo-open] .workspace-top-bar,body[data-memo-open] .workspace-sub-bar,body[data-memo-open] #aircon-panel,body[data-memo-open] #feedback-panel,body[data-memo-open] #library-panel,body[data-memo-open] #mocks-panel,body[data-memo-open] #ledger-panel,body[data-memo-open] .sidebar-footer .bar{display:none!important}
    body[data-feedback-open] #memo-today-banner,body[data-mocks-open] #memo-today-banner,body[data-ledger-open] #memo-today-banner,body[data-aircon-open] #memo-today-banner,body[data-library-open] #memo-today-banner,body[data-mode="notice"] #memo-today-banner,body[data-mode="classroom"] #memo-today-banner,body[data-feedback-open] #schedule-change-banner,body[data-mocks-open] #schedule-change-banner,body[data-ledger-open] #schedule-change-banner,body[data-aircon-open] #schedule-change-banner,body[data-library-open] #schedule-change-banner,body[data-mode="notice"] #schedule-change-banner,body[data-mode="classroom"] #schedule-change-banner{display:none!important}
    #memo-today-banner,#schedule-change-banner{width:100%;margin:0 0 12px;padding:10px 14px;border:1px solid color-mix(in srgb,var(--warning-fg,#9a6700) 26%,var(--line));border-radius:var(--wayon-r-card,18px);background:color-mix(in srgb,var(--warning-bg,#fff8e8) 68%,var(--card));box-shadow:var(--shadow-card);box-sizing:border-box}
    #schedule-change-banner[data-has-critical="1"]{border-color:color-mix(in srgb,var(--bad,#d93025) 28%,var(--line));background:color-mix(in srgb,var(--bad-bg,#fff2f2) 60%,var(--card))}
    #schedule-change-banner[data-has-critical="1"] .memo-tb-head{color:var(--bad-dark,#b42318)}
    #memo-today-banner[hidden],#schedule-change-banner[hidden]{display:none!important}
    .memo-tb-head{display:flex;align-items:center;gap:8px;margin-bottom:6px;font-size:13px;font-weight:650;color:var(--warning-fg,#805300)}
    #memo-today-banner .memo-tb-all,#schedule-change-banner .memo-tb-all{margin-left:auto;width:30px;min-width:30px;height:30px;min-height:30px;padding:0;border:1px solid var(--wayon-panel-border,var(--line));border-radius:var(--wayon-r-pill,999px);background:var(--card,#fff);color:var(--fg,#18181b);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:none;transition:background-color .16s ease,color .16s ease,border-color .16s ease}
    #memo-today-banner .memo-tb-all svg,#schedule-change-banner .memo-tb-all svg{width:15px;height:15px;display:block;pointer-events:none}
    #memo-today-banner .memo-tb-all:hover,#schedule-change-banner .memo-tb-all:hover{background:var(--wayon-btn-hover,rgba(24,24,27,.06));border-color:var(--line-strong)}
    .memo-tb-rows{display:flex;flex-direction:column;gap:6px}
    .memo-tb-row{display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--fg);line-height:1.4}
    .memo-tb-check{width:20px;height:20px;flex:none;border-radius:50%;border:1.5px solid var(--line-strong);background:var(--card);cursor:pointer;display:grid;place-items:center;padding:0;color:var(--fg);font-size:12px}
    .memo-tb-check:hover{border-color:var(--wayon-ink,#18181b)}
    .memo-tb-text{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    #schedule-change-banner .memo-tb-text{white-space:normal;overflow-wrap:anywhere}
    .memo-tb-more{margin-top:6px;font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums}
    .memo-tb-more-btn{margin-top:6px;padding:4px 0;min-height:24px;border:0;background:transparent;color:var(--muted);font:inherit;font-size:12px;font-variant-numeric:tabular-nums;cursor:pointer}
    .memo-tb-more-btn:hover{color:var(--fg)}
    .memo-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0}
    #memo-panel{width:100%;max-width:none;min-width:0;padding:14px;border-radius:16px;background:#EEF2F7;box-sizing:border-box}#memo-panel[hidden]{display:none!important}
    .memo-head.memo-topbar{display:flex;align-items:center;gap:10px;flex-wrap:nowrap;min-height:52px;padding:8px 12px 8px 14px;margin-bottom:12px;border-radius:14px;background:#FFFFFF;border:1px solid #E1E6EE;box-shadow:0 3px 10px rgba(15,35,65,.06);box-sizing:border-box}
    .memo-title-ico{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:8px;background:#EBF3FC;color:#185ABD;flex:none}
    .memo-title-ico svg{width:17px;height:17px;display:block}
    .memo-count{display:inline-flex;align-items:center;padding:4px 11px;border-radius:var(--wayon-r-pill,999px);background:#EBF3FC;color:#185ABD;font-size:12.5px;font-weight:650;font-variant-numeric:tabular-nums;white-space:nowrap}
    .memo-head-right{margin-left:auto;display:inline-flex;align-items:center;gap:8px;flex:none;padding-left:10px;border-left:1px solid #DCE2EC}
    .memo-state.warn{display:inline-flex;align-items:center;padding:4px 10px;border-radius:var(--wayon-r-pill,999px);background:#FEF3C7;color:#C26B00;font-size:12px;font-weight:580;white-space:nowrap}
    .memo-cal-btn{display:inline-flex;align-items:center;justify-content:center;width:36px;min-width:36px;height:36px;min-height:36px;padding:0;border:1px solid #DCE2EC;border-radius:var(--wayon-r-pill,999px);background:#FFFFFF;color:#2F3A4A;cursor:pointer;flex:none;transition:background-color .16s ease,border-color .16s ease,color .16s ease}
    .memo-cal-btn svg{width:17px;height:17px;display:block;pointer-events:none}
    .memo-cal-btn:hover{background:#EBF3FC;border-color:#B5CEF0;color:#185ABD}
    .memo-add{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:12px;border:1px solid #E1E6EE;border-radius:14px;background:#FFFFFF;box-shadow:0 3px 10px rgba(15,35,65,.06);margin-bottom:14px}
    .memo-add input[type=text]{flex:1 1 240px;min-width:0;min-height:40px;padding:8px 12px;border:1px solid #DCE2EC;border-radius:10px;background:#F7F9FC;color:#111827;font:inherit;font-size:14.5px}
    .memo-add input[type=text]:focus,.memo-add input[type=date]:focus,.memo-add input[type=time]:focus{border-color:#185ABD;background:#FFFFFF;outline:none;box-shadow:0 0 0 2px rgba(24,90,189,.16)}
    .memo-add input[type=date],.memo-add input[type=time],.memo-item input[type=date],.memo-item input[type=time]{min-height:40px;padding:6px 10px;border:1px solid #DCE2EC;border-radius:10px;background:#F7F9FC;color:#111827;font:inherit;font-size:13.5px}
    .memo-add button{display:inline-flex;align-items:center;justify-content:center;width:38px;min-width:38px;height:38px;min-height:38px;padding:0;border:0;border-radius:var(--wayon-r-pill,999px);background:#0F6CBD;color:#FFFFFF;cursor:pointer;flex:none;box-shadow:0 2px 6px rgba(15,108,189,.2);transition:background-color .16s ease,transform .14s ease}
    .memo-add button:hover{background:#115EA3}
    .memo-add button svg{width:17px;height:17px;display:block;pointer-events:none}
    .memo-list{display:flex;flex-direction:column;border:1px solid #E1E6EE;border-radius:14px;background:#FFFFFF;box-shadow:0 3px 10px rgba(15,35,65,.05);overflow:hidden}
    .memo-list:empty{display:none}
    .memo-empty{padding:28px;text-align:center;color:#64748B;font-size:14px;border:1px dashed #CBD5E1;border-radius:14px;background:#FFFFFF}
    .memo-item{display:grid;grid-template-columns:32px minmax(0,1fr) auto 36px;align-items:center;gap:6px 10px;padding:10px 12px;border-bottom:1px solid #E1E6EE;background:#FFFFFF;transition:background-color .12s ease}
    .memo-item:nth-child(even){background:#F7F9FC}
    .memo-item:hover{background:#EBF3FC}
    .memo-item:last-child{border-bottom:0}
    .memo-check{width:22px;height:22px;border-radius:50%;border:1.5px solid #94A3B8;background:#FFFFFF;cursor:pointer;display:grid;place-items:center;padding:0;color:#FFFFFF;font-size:13px;line-height:1}
    .memo-check:hover{border-color:#0F6CBD;background:#EBF3FC}.memo-item.done .memo-check{background:#107C41;border-color:#107C41}
    .memo-text{min-width:0;width:100%;border:1px solid transparent;border-radius:10px;padding:6px 8px;background:transparent;color:var(--fg);font:inherit;font-size:15px;line-height:1.5;resize:none;overflow:hidden}
    .memo-text:focus{border-color:var(--wayon-ink,#18181b);background:var(--code-bg);outline:none}
    .memo-item.done .memo-text{color:var(--muted);text-decoration:line-through}
    .memo-due{display:inline-flex;align-items:center;gap:4px;white-space:nowrap;font-size:12px;font-weight:550;padding:4px 10px;border-radius:var(--wayon-r-pill,999px);background:var(--code-bg);color:var(--fg-secondary);border:0;cursor:pointer;font-family:inherit;min-height:28px}
    .memo-due.none{color:var(--muted);background:transparent;border:1px dashed var(--line-strong)}
    .memo-due.soon{background:color-mix(in srgb,var(--wayon-ink,#18181b) 10%,var(--card));color:var(--fg,#18181b)}
    .memo-due.today{background:var(--warning-bg,#fff8e8);color:var(--warning-fg,#805300)}
    .memo-due.late{background:var(--bad-bg);color:var(--bad-dark)}
    .memo-item.done .memo-due{opacity:.6}
    .memo-dt-edit{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap}
    .memo-dt-edit input[type=date],.memo-dt-edit input[type=time]{min-height:32px;padding:4px 8px;font-size:13px}
    #memo-panel .memo-dt-ok,#memo-panel .memo-dt-clr{display:inline-flex;align-items:center;justify-content:center;width:32px;min-width:32px;height:32px;min-height:32px;padding:0;border-radius:var(--wayon-r-pill,999px);border:1px solid var(--line-strong);background:var(--card);color:var(--fg);cursor:pointer;flex:none;transition:background-color .16s ease,color .16s ease,border-color .16s ease}
    #memo-panel .memo-dt-ok svg,#memo-panel .memo-dt-clr svg{width:15px;height:15px;display:block;pointer-events:none}
    #memo-panel .memo-dt-ok{background:#0F6CBD;border-color:transparent;color:#FFFFFF}
    #memo-panel .memo-dt-ok:hover{background:#115EA3}
    #memo-panel .memo-dt-clr:hover{background:var(--wayon-btn-hover,rgba(24,24,27,.06))}
    .memo-del{display:inline-flex;align-items:center;justify-content:center;width:34px;min-width:34px;height:34px;min-height:34px;padding:0;border:0;border-radius:var(--wayon-r-pill,999px);background:transparent;color:var(--muted);cursor:pointer;flex:none;transition:background-color .16s ease,color .16s ease}
    .memo-del svg{width:16px;height:16px;display:block;pointer-events:none}
    .memo-del:hover{background:var(--bad-bg,rgba(215,0,21,.1));color:var(--bad,#d70015)}
    @media(hover:hover) and (pointer:fine){
      .memo-item .memo-del,.memo-item .memo-due.none{opacity:0;transition:opacity .15s ease,background-color .15s ease,color .15s ease}
      .memo-item:hover .memo-del,.memo-item:focus-within .memo-del,.memo-item:hover .memo-due.none,.memo-item:focus-within .memo-due.none{opacity:1}
      .memo-topbar .memo-cal-btn{opacity:.88;transition:opacity .15s ease,background-color .15s ease,border-color .15s ease,color .15s ease}
      .memo-topbar:hover .memo-cal-btn,.memo-topbar:focus-within .memo-cal-btn{opacity:1}
      #memo-today-banner .memo-tb-all,#schedule-change-banner .memo-tb-all{opacity:0;transition:opacity .15s ease,background-color .15s ease,border-color .15s ease}
      #memo-today-banner:hover .memo-tb-all,#memo-today-banner:focus-within .memo-tb-all,#schedule-change-banner:hover .memo-tb-all,#schedule-change-banner:focus-within .memo-tb-all{opacity:1}
    }
    .memo-done-toggle{margin:16px 0 8px;border:0;background:transparent;color:var(--muted);font:inherit;font-size:13px;cursor:pointer;padding:6px 0;min-height:36px}
    dialog#memo-ics-dialog{padding:0;border:1px solid #DCE2EC;border-radius:16px;background:#FFFFFF;color:#111827;width:min(450px,calc(100vw - 32px));max-height:85dvh;box-shadow:0 16px 40px rgba(15,35,65,.14)}
    dialog#memo-ics-dialog:modal{overscroll-behavior:contain}
    dialog#memo-ics-dialog::backdrop{background:rgba(15,23,42,.42);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);overflow:hidden;overscroll-behavior:contain}
    .memo-ics-body{padding:20px 22px;display:flex;flex-direction:column;gap:12px}
    .memo-ics-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .memo-ics-head h1{margin:0;font-size:17px;font-weight:650;letter-spacing:-.02em}
    .memo-ics-close{display:inline-flex;align-items:center;justify-content:center;width:36px;min-width:36px;height:36px;min-height:36px;padding:0;border:1px solid var(--wayon-panel-border,var(--line));border-radius:var(--wayon-r-pill,999px);background:var(--wayon-btn-surface,var(--card));color:var(--fg);cursor:pointer;flex:none}
    .memo-ics-close svg{width:16px;height:16px;display:block;pointer-events:none}
    .memo-ics-url{width:100%;box-sizing:border-box;padding:9px 12px;border:1px solid var(--line-strong);border-radius:var(--wayon-r-inner,12px);background:var(--code-bg);color:var(--fg);font:12.5px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace}
    .memo-ics-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
    .memo-ics-primary{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:36px;padding:0 18px;border:0;border-radius:var(--wayon-r-pill,999px);background:#0F6CBD;color:#FFFFFF;font:inherit;font-size:13.5px;font-weight:600;text-decoration:none;cursor:pointer;transition:background-color .16s ease}
    .memo-ics-primary:hover{background:#115EA3}
    .memo-ics-icon{display:inline-flex;align-items:center;justify-content:center;width:36px;min-width:36px;height:36px;min-height:36px;padding:0;border:1px solid var(--wayon-panel-border,var(--line-strong));border-radius:var(--wayon-r-pill,999px);background:var(--wayon-btn-surface,var(--card));color:var(--fg);cursor:pointer;flex:none;transition:background-color .16s ease,color .16s ease,border-color .16s ease}
    .memo-ics-icon svg{width:16px;height:16px;display:block;pointer-events:none}
    .memo-ics-icon:hover{background:var(--wayon-btn-hover,rgba(24,24,27,.06));border-color:var(--line-strong)}
    .memo-ics-icon[data-copied="1"]{background:rgba(46,125,91,.13);color:#1b7f37;border-color:transparent}
    .memo-ics-icon.danger:hover{background:var(--bad-bg,rgba(215,0,21,.1));color:var(--bad,#d70015);border-color:transparent}
    .memo-ics-tip{margin:0;padding:9px 12px;border-radius:var(--wayon-r-inner,12px);background:var(--code-bg);font-size:12px;color:var(--muted);line-height:1.5}
    .memo-ics-status{margin:0;font-size:12.5px;color:var(--warning-fg,#9a6700)}
    #memo-panel button:focus-visible,#memo-today-banner button:focus-visible,#schedule-change-banner button:focus-visible,dialog#memo-ics-dialog :focus-visible{outline:2px solid var(--wayon-ink,#18181b);outline-offset:2px}
    @media(max-width:599px),(pointer:coarse){.memo-cal-btn,.memo-add button,.memo-ics-close,.memo-ics-icon,#memo-panel .memo-dt-ok,#memo-panel .memo-dt-clr,.memo-del{width:40px;min-width:40px;height:40px;min-height:40px}#memo-today-banner .memo-tb-all,#schedule-change-banner .memo-tb-all{width:36px;min-width:36px;height:36px;min-height:36px}#schedule-change-banner .memo-tb-check{width:28px;height:28px}}
    @media(max-width:599px){.memo-head.memo-topbar{padding:8px 8px 8px 14px;border-radius:var(--wayon-r-bar,20px)}.memo-item{grid-template-columns:32px minmax(0,1fr) 40px}.memo-item .memo-due,.memo-item .memo-dt-edit,.memo-item input[type=date]{grid-column:2;justify-self:start}.memo-del{grid-column:3;grid-row:1}}
  `; document.head.append(style);

  function dueLabel(d, dueTime) {
    const cleanDate = parseDate(d);
    if (!cleanDate) return {text: '＋ 日期', cls: 'none'};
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
      if (lastBannerSig === 'hidden' && banner.hidden) return;
      lastBannerSig = 'hidden';
      banner.hidden = true;
      if (banner.children?.length || banner.textContent) banner.textContent = '';
      return;
    }
    const shown = st.todayOrOverdue.slice(0, 3);
    const sig = JSON.stringify([st.today, st.todayCount, st.todayOrOverdue.length, shown.map(m => [m.id, m.text, m.due_date || '', m.due_time || ''])]);
    if (sig === lastBannerSig && !banner.hidden && banner.children?.length > 0) return;
    lastBannerSig = sig;
    banner.hidden = false;
    banner.textContent = '';
    const head = make('div', 'memo-tb-head');
    head.append(make('span', '', `今日/逾期（${st.todayCount}）`));
    const allBtn = make('button', 'wayon-icon-btn memo-tb-all');
    allBtn.type = 'button';
    allBtn.innerHTML = ICO_ARROW_R;
    setTip(allBtn, '查看全部备忘');
    allBtn.onclick = () => openPanel();
    head.append(allBtn);
    banner.append(head);

    const rows = make('div', 'memo-tb-rows');
    for (const m of shown) {
      const r = make('div', 'memo-tb-row');
      const ck = make('button', 'memo-tb-check', '');
      ck.type = 'button';
      setTip(ck, '标为完成');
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
      banner.append(make('div', 'memo-tb-more', `+${st.todayOrOverdue.length - shown.length} 条`));
    }
  }

  function alertPillClass(kind) {
    if (kind === 'removed' || kind === 'cancelled') return 'late';
    if (kind === 'modified') return 'today';
    return 'soon';
  }

  function renderScheduleAlertBanner() {
    if (!alertBanner) return;
    const unread = unreadScheduleAlerts();
    if (!alertsHydrated || !unread.length) {
      if (lastAlertBannerSig === 'hidden' && alertBanner.hidden) return;
      lastAlertBannerSig = 'hidden';
      alertBanner.hidden = true;
      delete alertBanner.dataset.hasCritical;
      if (alertBanner.children?.length || alertBanner.textContent) alertBanner.textContent = '';
      return;
    }
    const shown = alertsExpanded ? unread : unread.slice(0, 3);
    const hasCritical = unread.some(a => a.kind === 'removed' || a.kind === 'cancelled');
    const sig = JSON.stringify([alertsExpanded, hasCritical, unread.length, shown.map(a => [a.id, a.kind, a.badge, a.text])]);
    if (sig === lastAlertBannerSig && !alertBanner.hidden && alertBanner.children?.length > 0) return;
    lastAlertBannerSig = sig;
    alertBanner.hidden = false;
    if (hasCritical) alertBanner.dataset.hasCritical = '1';
    else delete alertBanner.dataset.hasCritical;
    alertBanner.textContent = '';

    const head = make('div', 'memo-tb-head');
    head.append(make('span', '', `课表变动（${unread.length}）`));
    if (unread.length > 1) {
      const allBtn = make('button', 'wayon-icon-btn memo-tb-all');
      allBtn.type = 'button';
      allBtn.innerHTML = ICO_CHECK;
      setTip(allBtn, '全部标为已读');
      allBtn.setAttribute('aria-label', `将全部 ${unread.length} 条课表变动标为已读`);
      allBtn.onclick = () => ackScheduleAlerts(unread.map(a => a.id));
      head.append(allBtn);
    }
    alertBanner.append(head);

    const rows = make('div', 'memo-tb-rows');
    for (const a of shown) {
      const r = make('div', 'memo-tb-row');
      const ck = make('button', 'memo-tb-check', '');
      ck.type = 'button';
      setTip(ck, '标为已读');
      ck.setAttribute('aria-label', '标为已读：' + (a.text || '课表变动'));
      ck.onclick = () => ackScheduleAlerts([a.id]);
      const badgeText = a.badge || ALERT_BADGE[a.kind] || '变动';
      const pill = make('span', 'memo-due ' + alertPillClass(a.kind), badgeText);
      const txt = make('span', 'memo-tb-text', a.text || '');
      txt.title = a.text || '';
      r.append(ck, pill, txt);
      rows.append(r);
    }
    alertBanner.append(rows);

    if (unread.length > 3) {
      const moreBtn = make(
        'button',
        'memo-tb-more-btn',
        alertsExpanded ? '收起' : `+${unread.length - 3} 条`
      );
      moreBtn.type = 'button';
      moreBtn.setAttribute('aria-expanded', String(alertsExpanded));
      moreBtn.onclick = () => {
        alertsExpanded = !alertsExpanded;
        renderScheduleAlertBanner();
      };
      alertBanner.append(moreBtn);
    }
  }

  function itemRow(m) {
    const li = make('div', 'memo-item' + (m.done ? ' done' : ''));
    const check = make('button', 'memo-check'); check.type = 'button';
    if (m.done) check.innerHTML = ICO_CHECK;
    check.setAttribute('data-tip', m.done ? '标为未完成' : '标为完成');
    check.title = m.done ? '标为未完成' : '标为完成';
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
    const dueTip = m.due_date ? ('截止 ' + m.due_date + (m.due_time ? ' ' + m.due_time : '') + ' · 点击修改') : '设置截止日期与提醒时间';
    badge.title = dueTip;
    badge.setAttribute('data-tip', dueTip);
    badge.onclick = () => {
      const box = make('div', 'memo-dt-edit');
      const picker = make('input'); picker.type = 'date'; picker.value = parseDate(m.due_date) || ''; picker.setAttribute('aria-label', '截止日期');
      const timePicker = make('input'); timePicker.type = 'time'; timePicker.value = parseTime(m.due_time) || ''; timePicker.setAttribute('aria-label', '提醒时间（可选）');
      const okBtn = make('button', 'wayon-icon-btn pri memo-dt-ok'); okBtn.type = 'button'; okBtn.innerHTML = ICO_CHECK; setTip(okBtn, '保存日期');
      const clrBtn = make('button', 'wayon-icon-btn memo-dt-clr'); clrBtn.type = 'button'; clrBtn.innerHTML = ICO_CLOSE; setTip(clrBtn, '清空日期');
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
    const del = make('button', 'wayon-icon-btn danger memo-del'); del.type = 'button'; del.innerHTML = ICO_TRASH;
    del.setAttribute('aria-label', '删除：' + m.text); del.setAttribute('data-tip', '删除'); del.title = '删除';
    del.onclick = () => { if (confirm('删除这条备忘？')) remove(m.id); };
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
    const h1 = make('h1', '', '日历订阅');
    h1.id = 'memo-ics-title';
    const closeBtn = make('button', 'wayon-icon-btn memo-ics-close');
    closeBtn.type = 'button';
    closeBtn.autofocus = true;
    closeBtn.innerHTML = ICO_CLOSE;
    setTip(closeBtn, '关闭');
    closeBtn.onclick = () => icsDialog.close();
    head.append(h1, closeBtn);
    body.append(head);

    const base = supabaseBaseUrl();
    const httpsUrl = feedTokenCache && base ? `${base}/functions/v1/wayon-memo-ics?token=${encodeURIComponent(feedTokenCache)}` : '';
    const webcalUrl = httpsUrl ? httpsUrl.replace(/^https:/i, 'webcal:') : '';

    const actions = make('div', 'memo-ics-actions');
    if (feedBusy) {
      body.append(make('p', 'memo-ics-status', '读取订阅链接…'));
    } else if (httpsUrl) {
      const urlInput = make('input', 'memo-ics-url');
      urlInput.type = 'text';
      urlInput.readOnly = true;
      urlInput.value = httpsUrl;
      urlInput.setAttribute('aria-label', '私人日历订阅链接');
      urlInput.onclick = () => urlInput.select?.();
      body.append(urlInput);

      const subLink = make('a', 'memo-ics-primary');
      subLink.href = webcalUrl;
      subLink.append(make('span', '', '订阅'));
      subLink.setAttribute('aria-label', '在 Apple 日历中订阅');
      subLink.setAttribute('data-tip', '在 Apple 日历中订阅');
      subLink.title = '在 Apple 日历中订阅';

      const copyBtn = make('button', 'wayon-icon-btn memo-ics-icon');
      copyBtn.type = 'button';
      copyBtn.innerHTML = ICO_COPY;
      setTip(copyBtn, '复制订阅链接');
      copyBtn.onclick = async () => {
        try {
          await navigator.clipboard.writeText(httpsUrl);
          copyBtn.dataset.copied = '1';
          copyBtn.innerHTML = ICO_CHECK;
          setTip(copyBtn, '已复制');
          setTimeout(() => {
            delete copyBtn.dataset.copied;
            copyBtn.innerHTML = ICO_COPY;
            setTip(copyBtn, '复制订阅链接');
          }, 1800);
        } catch {
          urlInput.select?.();
        }
      };

      const resetBtn = make('button', 'wayon-icon-btn danger memo-ics-icon');
      resetBtn.type = 'button';
      resetBtn.innerHTML = ICO_RESET;
      setTip(resetBtn, '重置链接');
      resetBtn.onclick = async () => {
        if (!confirm('重置后旧订阅链接将失效，确认继续？')) return;
        feedBusy = true; feedStatusMsg = ''; renderIcsDialogContent();
        try {
          await ensureFeedToken(true);
          feedStatusMsg = '已更新订阅链接，旧链接已失效。';
        } catch (err) {
          feedStatusMsg = '重置失败：' + (err?.message || '请稍后重试');
        } finally {
          feedBusy = false; renderIcsDialogContent();
        }
      };
      actions.append(subLink, copyBtn, resetBtn);
    }

    const dlBtn = make('button', 'wayon-icon-btn memo-ics-icon');
    dlBtn.type = 'button';
    dlBtn.innerHTML = ICO_DOWNLOAD;
    setTip(dlBtn, '下载 .ics 快照');
    dlBtn.onclick = () => downloadLocalIcs();
    actions.append(dlBtn);
    body.append(actions);

    if (feedStatusMsg) body.append(make('p', 'memo-ics-status', feedStatusMsg));

    body.append(make('p', 'memo-ics-tip', '订阅时关闭「移除提醒」，刷新设「每 15 分钟」'));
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
        feedStatusMsg = '登录后可获取订阅链接；当前可先下载 .ics 快照。';
      } else if (/wayon_memo_feeds|PGRST205|42P01/i.test(raw)) {
        feedStatusMsg = '订阅表未初始化；当前可先下载 .ics 快照。';
      } else {
        feedStatusMsg = '无法读取订阅链接：' + raw;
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
    const head = make('div', 'memo-head memo-topbar');
    const noteBadge = make('span', 'memo-title-ico');
    noteBadge.setAttribute('aria-hidden', 'true');
    noteBadge.innerHTML = ICO_NOTE;
    const countText = todo.length ? (todo.length + ' 待办' + (st.weekCount ? ` · 本周 ${st.weekCount}` : '')) : '全清';
    head.append(noteBadge, make('span', 'memo-count', countText));
    const headRight = make('div', 'memo-head-right');
    if (cloudState !== 'cloud') {
      const warnStates = {
        local: ['仅存本机', '仅保存在本机，登录云端后自动上传'],
        signedout: ['未登录', '未登录：先存本机，登录后自动上传'],
        notable: ['云端未开通', '云端备忘录表尚未开通：先存本机'],
        error: ['云端离线', '云端暂时连不上：先存本机，稍后自动重试']
      };
      const [shortMsg, fullTip] = warnStates[cloudState] || warnStates.local;
      const stEl = make('span', 'memo-state warn', shortMsg);
      stEl.title = fullTip;
      stEl.setAttribute('data-tip', fullTip);
      headRight.append(stEl);
    }
    const calBtn = make('button', 'wayon-icon-btn memo-cal-btn');
    calBtn.type = 'button';
    calBtn.innerHTML = ICO_CAL;
    setTip(calBtn, '日历订阅');
    calBtn.onclick = () => void openCalendarDialog();
    headRight.append(calBtn);
    head.append(headRight);
    root.append(head);

    const form = make('form', 'memo-add'), input = make('input'), date = make('input'), time = make('input'), btn = make('button', 'wayon-icon-btn pri memo-add-btn');
    input.type = 'text'; input.placeholder = '新备忘…'; input.maxLength = 1000; input.setAttribute('aria-label', '新备忘');
    input.value = draftText; input.oninput = () => { draftText = input.value; };
    date.type = 'date'; date.setAttribute('aria-label', '截止日期（可选）'); date.title = '截止日期（可选）';
    date.value = draftDue; date.oninput = date.onchange = () => { draftDue = date.value; };
    time.type = 'time'; time.setAttribute('aria-label', '提醒时间（可选）'); time.title = '提醒时间（可选）';
    time.value = draftTime; time.oninput = time.onchange = () => { draftTime = time.value; };
    btn.type = 'submit';
    btn.innerHTML = ICO_PLUS;
    setTip(btn, '添加备忘');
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
    if (!todo.length && !finished.length) root.append(make('div', 'memo-empty', '暂无备忘'));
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
    if (mounting) return;
    mounting = true;
    try {
      const tabs = document.getElementById('tabs'), list = document.getElementById('list'); if (!tabs || !list) return;
      let changed = false;
      if (!root) {
        root = make('section'); root.id = 'memo-panel'; root.hidden = !open; root.setAttribute('aria-label', '备忘录');
        list.before(root); changed = true;
      } else if (!root.parentNode) {
        list.before(root); changed = true;
      }
      if (!alertBanner) {
        alertBanner = make('section'); alertBanner.id = 'schedule-change-banner'; alertBanner.hidden = true; alertBanner.setAttribute('aria-label', '课表变动提醒');
        list.before(alertBanner); lastAlertBannerSig = null; changed = true;
      } else if (!alertBanner.parentNode) {
        list.before(alertBanner); lastAlertBannerSig = null; changed = true;
      }
      if (!alertLive) {
        alertLive = make('span', 'memo-sr-only'); alertLive.setAttribute('aria-live', 'polite'); alertLive.setAttribute('aria-atomic', 'true');
        list.before(alertLive); changed = true;
      } else if (!alertLive.parentNode) {
        list.before(alertLive); changed = true;
      }
      if (!banner) {
        banner = make('section'); banner.id = 'memo-today-banner'; banner.hidden = true; banner.setAttribute('aria-label', '今日与逾期备忘提醒');
        list.before(banner); lastBannerSig = null; changed = true;
      } else if (!banner.parentNode) {
        list.before(banner); lastBannerSig = null; changed = true;
      }
      if (changed) renderScheduleAlertBanner();
      // Keep the cloud notice above the panel, matching the other views.
      const notice = list.parentNode && [...list.parentNode.children].find(e => e.classList.contains('wayon-sync-notice'));
      if (notice && typeof root.compareDocumentPosition === 'function' && (root.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING)) {
        notice.after(root); changed = true;
      }
      if (!document.getElementById('nav-memo')) {
        const b = make('button', 'wayon-icon-control' + (open ? ' on' : '')); b.id = 'nav-memo'; b.type = 'button'; b.title = '备忘录'; b.setAttribute('aria-label', '备忘录'); b.setAttribute('aria-pressed', String(open));
        b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="5" width="14" height="16" rx="2" fill="#EBF3FC"/><path d="M9 4h6v3H9z" fill="#DCEBFA" stroke="#0F6CBD"/><path d="M8.5 12.2l1.7 1.7 3.3-3.3" stroke="#107C41"/><path d="M8.5 17h7" stroke="#0F6CBD"/></svg>';
        b.onclick = () => openPanel();
        tabs.append(b);
        changed = true;
      }
      if (changed) updateIndicators();
    } finally {
      mountObserver?.takeRecords?.();
      mounting = false;
    }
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
    mountObserver = new MutationObserver(records => {
      if (Array.isArray(records) && records.length && document.getElementById('nav-memo') && root?.parentNode && banner?.parentNode && alertBanner?.parentNode) {
        const relevant = records.some(r => {
          const el = r.target?.nodeType === 1 ? r.target : r.target?.parentElement;
          return el === document.body || Boolean(el?.closest?.('#tabs, #list'));
        });
        if (!relevant) return;
      }
      mount();
    });
    mountObserver.observe(document.body, {childList: true, subtree: true});
    new MutationObserver(() => {
      const ds = document.body.dataset || {};
      if (open && (ds.airconOpen || ds.feedbackOpen || ds.libraryOpen || ds.mocksOpen || ds.ledgerOpen)) close();
    }).observe(document.body, {attributes: true, attributeFilter: ['data-aircon-open', 'data-feedback-open', 'data-library-open', 'data-mocks-open', 'data-ledger-open']});
    // The workspace publishes its Supabase client after login; sync once it appears and on auth/focus/online.
    let tries = 0; const wait = setInterval(() => {
      if (bindAuth() || ++tries > 60) {
        clearInterval(wait);
        if (!client()) cloudHydrated = true;
        void sync();
      }
    }, 1000);
    let lastFocusSyncAt = 0;
    const syncOnFocus = () => { const now = Date.now(); if (now - lastFocusSyncAt < 2000) return; lastFocusSyncAt = now; bindAuth(); void sync(); };
    addEventListener('wayon-refresh-ready', () => { bindAuth(); void sync(); });
    addEventListener('focus', syncOnFocus);
    addEventListener('online', () => { bindAuth(); void sync(); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncOnFocus(); });
    if (bindAuth()) void sync();
  }
  globalThis.wayonMemo = {
    close,
    open: openPanel,
    isOpen: () => open,
    stats: () => computeDueStats(),
    buildLocalIcs,
    scheduleAlerts: () => unreadScheduleAlerts(),
    ackScheduleAlerts,
    syncScheduleAlerts,
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true}); else start();
})();
