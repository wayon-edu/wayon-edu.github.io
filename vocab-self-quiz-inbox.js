// Wayon 学生线上自测回执条 · Additive workbench receipt strip for Leo's 抽背 (quiz) tab.
// Zero edits to vocab.js, zero removal/change of existing 1-on-1 抽背 controls, zero innerHTML.
(() => {
  const MODE_LABELS = {
    listen_spell: '听音拼写',
    zh_spell: '看中拼英',
    choice_zh: '看英选义',
  };

  function formatDuration(sec) {
    const total = Math.max(0, Math.round(Number(sec) || 0));
    const mins = Math.floor(total / 60);
    const rem = total % 60;
    if (mins <= 0) return rem + '秒';
    return mins + '分' + (rem < 10 ? '0' : '') + rem + '秒';
  }

  function formatAttemptTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    try {
      const parts = new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(d);
      const hh = parts.find(p => p.type === 'hour')?.value;
      const mm = parts.find(p => p.type === 'minute')?.value;
      if (hh && mm) return hh + ':' + mm;
    } catch {}
    return '';
  }

  function formatInboxAttempts(rows) {
    const list = Array.isArray(rows) ? rows : [];
    const sorted = list
      .filter(r => r && typeof r === 'object')
      .slice()
      .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));

    const students = new Set();
    let totalWrongSynced = 0;

    const items = sorted.map(row => {
      const student = String(row.student || '').trim() || '未命名学员';
      students.add(student);

      const mode = String(row.mode || '').trim();
      const modeLabel = MODE_LABELS[mode] || '词汇自测';
      const totalCount = Math.max(0, Math.round(Number(row.total_count) || 0));
      const correctCount = Math.max(0, Math.round(Number(row.correct_count) || 0));
      const wrongCount = Number.isFinite(Number(row.wrong_count))
        ? Math.max(0, Math.round(Number(row.wrong_count)))
        : Math.max(0, totalCount - correctCount);
      const accuracyPct = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
      const durationSec = Math.max(0, Math.round(Number(row.duration_sec) || 0));
      const syncedWrongCount = Number.isFinite(Number(row.synced_wrong_count))
        ? Math.max(0, Math.round(Number(row.synced_wrong_count)))
        : wrongCount;
      totalWrongSynced += syncedWrongCount;

      const results = Array.isArray(row.results) ? row.results : [];
      const wrongWords = results
        .filter(r => r && typeof r === 'object' && r.correct === false && String(r.word || '').trim())
        .map(r => ({
          word: String(r.word).trim(),
          meaning: String(r.meaning || '').trim(),
          userAnswer: String(r.user_answer ?? r.userAnswer ?? '').trim(),
        }));

      const wrongSummary = wrongWords.map(w => w.word).join('、');
      const tone = accuracyPct >= 90 ? 'good' : (accuracyPct >= 70 ? 'mid' : 'warn');

      return {
        id: String(row.id || ''),
        student,
        day: String(row.day || ''),
        mode,
        modeLabel,
        totalCount,
        correctCount,
        wrongCount,
        accuracyPct,
        durationSec,
        durationText: formatDuration(durationSec),
        timeLabel: formatAttemptTime(row.created_at),
        syncedWrongCount,
        syncedRightCount: Math.max(0, Math.round(Number(row.synced_right_count) || 0)),
        wrongWords,
        wrongSummary,
        tone,
      };
    });

    return {
      count: items.length,
      uniqueStudents: students.size,
      totalWrongSynced,
      items,
    };
  }

  // Export pure helpers immediately for Node unit tests
  globalThis.wayonSelfQuizInbox = {
    MODE_LABELS,
    formatDuration,
    formatAttemptTime,
    formatInboxAttempts,
  };

  // ---------- Browser Workbench Runtime (Read-only additive strip inside #list .quiz) ----------
  if (typeof document === 'undefined') return;

  const STYLE_ID = 'wayon-self-quiz-inbox-style';
  const STRIP_ID = 'vsq-inbox-strip';

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      '.vsq-inbox-strip{margin:0 0 12px;border-radius:var(--wayon-r-card,18px);border:1px solid var(--wayon-skin-border,rgba(255,255,255,.72));background:var(--wayon-skin-glass-bg,rgba(255,255,255,.74));backdrop-filter:var(--wayon-skin-glass-blur,blur(22px) saturate(170%));-webkit-backdrop-filter:var(--wayon-skin-glass-blur,blur(22px) saturate(170%));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94)),var(--wayon-skin-shadow-panel,0 10px 32px -12px rgba(15,23,42,.08),0 2px 8px -2px rgba(15,23,42,.04));overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC",sans-serif}',
      '.vsq-inbox-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 12px;background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.46))}',
      '.vsq-inbox-toggle{flex:1;min-width:0;display:flex;align-items:center;gap:8px;border:0;background:transparent;padding:0;margin:0;color:var(--wayon-skin-ink,var(--fg,#14171f));font:600 13px/1.35 inherit;text-align:left;cursor:pointer}',
      '.vsq-inbox-toggle:focus-visible{outline:2px solid var(--wayon-skin-ink,#14171f);outline-offset:2px;border-radius:8px}',
      '.vsq-inbox-chev{font-size:11px;color:var(--wayon-skin-muted,var(--muted,#636e82));transition:transform .16s cubic-bezier(.23,1,.32,1)}',
      '.vsq-inbox-toggle[aria-expanded="false"] .vsq-inbox-chev{transform:rotate(-90deg)}',
      '.vsq-inbox-count{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;background:var(--wayon-skin-accent-soft,rgba(20,23,31,.075));color:var(--wayon-skin-ink,#14171f);font-size:11.5px;font-weight:650;font-variant-numeric:tabular-nums}',
      '.vsq-inbox-sub{font-size:12px;font-weight:500;color:var(--wayon-skin-muted,var(--muted,#636e82));overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.vsq-inbox-refresh{flex:none;border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.10));background:var(--wayon-skin-glass-strong,rgba(255,255,255,.88));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94)),0 1px 2px rgba(15,23,42,.04);color:var(--wayon-skin-ink-2,#3a4252);border-radius:999px;height:30px;padding:0 12px;font:600 12px/1 inherit;cursor:pointer;transition:background-color .15s ease,color .15s ease,transform .12s cubic-bezier(.23,1,.32,1)}',
      '.vsq-inbox-refresh:hover{color:var(--wayon-skin-ink,#14171f);background:rgba(255,255,255,.96)}',
      '.vsq-inbox-refresh:active{transform:scale(.96)}',
      '.vsq-inbox-refresh:focus-visible{outline:2px solid var(--wayon-skin-ink,#14171f);outline-offset:2px}',
      '.vsq-inbox-body{border-top:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.075));max-height:280px;overflow-y:auto}',
      '.vsq-inbox-list{list-style:none;margin:0;padding:8px;display:flex;flex-direction:column;gap:6px}',
      '.vsq-inbox-row{display:flex;flex-direction:column;gap:4px;padding:8px 10px;border-radius:var(--wayon-r-inner,12px);border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.065));background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.58));box-shadow:inset 0 1px 0 rgba(255,255,255,.65)}',
      '.vsq-inbox-row-top{display:flex;align-items:center;gap:7px;flex-wrap:wrap;font-size:12.5px;color:var(--wayon-skin-ink,var(--fg,#14171f))}',
      '.vsq-inbox-student{font-weight:700}',
      '.vsq-inbox-tag{padding:1px 7px;border-radius:999px;background:var(--wayon-skin-accent-soft,rgba(20,23,31,.065));color:var(--wayon-skin-ink-2,#3a4252);font-size:11.5px;font-weight:600}',
      '.vsq-inbox-acc{padding:1px 7px;border-radius:999px;font-size:11.5px;font-weight:700;font-variant-numeric:tabular-nums}',
      '.vsq-inbox-acc.is-good{background:rgba(21,128,61,.11);color:#15803d}',
      '.vsq-inbox-acc.is-mid{background:rgba(20,23,31,.075);color:#3a4252}',
      '.vsq-inbox-acc.is-warn{background:rgba(220,38,38,.10);color:#dc2626}',
      '.vsq-inbox-meta{margin-left:auto;font-size:11.5px;color:var(--wayon-skin-muted,var(--muted,#636e82));font-variant-numeric:tabular-nums}',
      '.vsq-inbox-wrongs{font-size:12px;color:var(--wayon-skin-ink-2,#3a4252);line-height:1.45;word-break:break-word}',
      '.vsq-inbox-wrongs-ok{color:#15803d;font-weight:600}',
      ':root[data-theme="dark"] .vsq-inbox-strip{border-color:var(--wayon-skin-border,rgba(255,255,255,.10));background:var(--wayon-skin-glass-bg,rgba(24,29,39,.76));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.13)),0 14px 36px -14px rgba(0,0,0,.55)}',
      ':root[data-theme="dark"] .vsq-inbox-head{background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.04))}',
      ':root[data-theme="dark"] .vsq-inbox-body{border-top-color:var(--wayon-skin-hairline,rgba(255,255,255,.085))}',
      ':root[data-theme="dark"] .vsq-inbox-row{background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.045));border-color:var(--wayon-skin-hairline,rgba(255,255,255,.075));box-shadow:inset 0 1px 0 rgba(255,255,255,.07)}',
      ':root[data-theme="dark"] .vsq-inbox-refresh{background:var(--wayon-skin-glass-strong,rgba(31,38,50,.88));border-color:var(--wayon-skin-border,rgba(255,255,255,.12));color:var(--wayon-skin-ink-2,#c8d1df);box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.10))}',
      ':root[data-theme="dark"] .vsq-inbox-refresh:hover{background:rgba(44,53,68,.95);color:#f2f5f9}',
      ':root[data-theme="dark"] .vsq-inbox-count{background:rgba(232,238,248,.12);color:#f2f5f9}',
      ':root[data-theme="dark"] .vsq-inbox-tag{background:rgba(255,255,255,.09);color:#c8d1df}',
      ':root[data-theme="dark"] .vsq-inbox-acc.is-good,:root[data-theme="dark"] .vsq-inbox-wrongs-ok{color:#4ade80}',
      ':root[data-theme="dark"] .vsq-inbox-acc.is-good{background:rgba(74,222,128,.14)}',
      ':root[data-theme="dark"] .vsq-inbox-acc.is-mid{background:rgba(232,238,248,.12);color:#c8d1df}',
      ':root[data-theme="dark"] .vsq-inbox-acc.is-warn{background:rgba(248,113,113,.16);color:#ff8b8b}',
      '@media(prefers-color-scheme:dark){:root:not([data-theme="light"]) .vsq-inbox-strip{border-color:var(--wayon-skin-border,rgba(255,255,255,.10));background:var(--wayon-skin-glass-bg,rgba(24,29,39,.76));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.13)),0 14px 36px -14px rgba(0,0,0,.55)}:root:not([data-theme="light"]) .vsq-inbox-head{background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.04))}:root:not([data-theme="light"]) .vsq-inbox-body{border-top-color:var(--wayon-skin-hairline,rgba(255,255,255,.085))}:root:not([data-theme="light"]) .vsq-inbox-row{background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.045));border-color:var(--wayon-skin-hairline,rgba(255,255,255,.075));box-shadow:inset 0 1px 0 rgba(255,255,255,.07)}:root:not([data-theme="light"]) .vsq-inbox-refresh{background:var(--wayon-skin-glass-strong,rgba(31,38,50,.88));border-color:var(--wayon-skin-border,rgba(255,255,255,.12));color:var(--wayon-skin-ink-2,#c8d1df);box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.10))}:root:not([data-theme="light"]) .vsq-inbox-refresh:hover{background:rgba(44,53,68,.95);color:#f2f5f9}:root:not([data-theme="light"]) .vsq-inbox-count{background:rgba(232,238,248,.12);color:#f2f5f9}:root:not([data-theme="light"]) .vsq-inbox-tag{background:rgba(255,255,255,.09);color:#c8d1df}:root:not([data-theme="light"]) .vsq-inbox-acc.is-good,:root:not([data-theme="light"]) .vsq-inbox-wrongs-ok{color:#4ade80}:root:not([data-theme="light"]) .vsq-inbox-acc.is-good{background:rgba(74,222,128,.14)}:root:not([data-theme="light"]) .vsq-inbox-acc.is-mid{background:rgba(232,238,248,.12);color:#c8d1df}:root:not([data-theme="light"]) .vsq-inbox-acc.is-warn{background:rgba(248,113,113,.16);color:#ff8b8b}}',
      '@media(prefers-reduced-motion:reduce){.vsq-inbox-chev,.vsq-inbox-refresh{transition:none!important}}',
    ].join('');
    document.head?.append(style);
  }

  function getClient() {
    return globalThis.wayonSupabaseClient?.client || null;
  }

  function getPageMode() {
    return document.body?.getAttribute?.('data-mode') || '';
  }

  function getSelectedDay(quizBox) {
    const fromBox = quizBox?.dataset?.day || '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(fromBox)) return fromBox;
    try {
      if (typeof cur === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(cur)) return cur;
    } catch {}
    if (typeof globalThis.cur === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(globalThis.cur)) {
      return globalThis.cur;
    }
    return '';
  }

  const inboxState = {
    collapsed: false,
    userToggled: false,
    lastDay: '',
    lastFetchedAt: 0,
    inFlightDay: '',
    cacheByDay: new Map(),
    lastRenderedSig: '',
  };

  function removeStrip() {
    const existing = document.getElementById(STRIP_ID);
    if (existing) existing.remove();
    inboxState.lastRenderedSig = '';
  }

  function renderInboxStrip(quizBox, day, formatted) {
    if (!quizBox || !formatted || formatted.count === 0) {
      removeStrip();
      return;
    }
    injectStyle();

    if (!inboxState.userToggled) {
      inboxState.collapsed = formatted.count > 6;
    }

    const sig = day + '|' + inboxState.collapsed + '|' + formatted.items.map(it => it.id + ':' + it.accuracyPct + ':' + it.syncedWrongCount).join(',');
    const existing = document.getElementById(STRIP_ID);
    if (existing && existing.parentNode === quizBox && inboxState.lastRenderedSig === sig) {
      return;
    }

    const strip = existing || document.createElement('section');
    strip.id = STRIP_ID;
    strip.className = 'vsq-inbox-strip';
    strip.dataset.day = day;
    strip.setAttribute('data-icon-lock', '1');
    strip.setAttribute('aria-label', '学生线上自测回执');
    strip.textContent = '';

    const head = document.createElement('div');
    head.className = 'vsq-inbox-head';

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'vsq-inbox-toggle';
    toggleBtn.setAttribute('aria-expanded', String(!inboxState.collapsed));

    const chev = document.createElement('span');
    chev.className = 'vsq-inbox-chev';
    chev.setAttribute('aria-hidden', 'true');
    chev.textContent = '▾';

    const title = document.createElement('span');
    title.textContent = '学生线上自测回执';

    const countPill = document.createElement('span');
    countPill.className = 'vsq-inbox-count';
    countPill.textContent = formatted.count + ' 条';

    const sub = document.createElement('span');
    sub.className = 'vsq-inbox-sub';
    sub.textContent = formatted.uniqueStudents + ' 人提交'
      + (formatted.totalWrongSynced > 0 ? ' · 已同步 ' + formatted.totalWrongSynced + ' 词入错词本' : ' · 全部满分');

    toggleBtn.append(chev, title, countPill, sub);
    toggleBtn.addEventListener('click', () => {
      inboxState.userToggled = true;
      inboxState.collapsed = !inboxState.collapsed;
      renderInboxStrip(quizBox, day, formatted);
    });

    const refreshBtn = document.createElement('button');
    refreshBtn.type = 'button';
    refreshBtn.className = 'vsq-inbox-refresh';
    refreshBtn.textContent = '刷新';
    refreshBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      void syncInbox({ force: true });
    });

    head.append(toggleBtn, refreshBtn);
    strip.append(head);

    const body = document.createElement('div');
    body.className = 'vsq-inbox-body';
    body.hidden = inboxState.collapsed;

    const ul = document.createElement('ul');
    ul.className = 'vsq-inbox-list';

    for (const item of formatted.items) {
      const li = document.createElement('li');
      li.className = 'vsq-inbox-row';

      const top = document.createElement('div');
      top.className = 'vsq-inbox-row-top';

      const stu = document.createElement('span');
      stu.className = 'vsq-inbox-student';
      stu.textContent = item.student;

      const modeTag = document.createElement('span');
      modeTag.className = 'vsq-inbox-tag';
      modeTag.textContent = item.modeLabel;

      const accTag = document.createElement('span');
      accTag.className = 'vsq-inbox-acc is-' + item.tone;
      accTag.textContent = item.accuracyPct + '% (' + item.correctCount + '/' + item.totalCount + ')';

      const meta = document.createElement('span');
      meta.className = 'vsq-inbox-meta';
      meta.textContent = [item.durationText, item.timeLabel].filter(Boolean).join(' · ');

      top.append(stu, modeTag, accTag, meta);
      li.append(top);

      const wrongsEl = document.createElement('div');
      wrongsEl.className = 'vsq-inbox-wrongs';
      if (item.wrongWords.length > 0) {
        wrongsEl.textContent = '同步错词（' + item.syncedWrongCount + '）：' + item.wrongSummary;
      } else if (item.wrongCount > 0) {
        wrongsEl.textContent = '同步错词：' + item.syncedWrongCount + ' 词';
      } else {
        wrongsEl.className = 'vsq-inbox-wrongs vsq-inbox-wrongs-ok';
        wrongsEl.textContent = '全对 ✓（已同步复习进度）';
      }
      li.append(wrongsEl);
      ul.append(li);
    }

    body.append(ul);
    strip.append(body);

    if (strip.parentNode !== quizBox) {
      const quizHead = quizBox.querySelector?.(':scope > .head') || quizBox.querySelector?.('.head');
      if (quizHead && typeof quizHead.after === 'function') {
        quizHead.after(strip);
      } else if (typeof quizBox.prepend === 'function') {
        quizBox.prepend(strip);
      } else {
        quizBox.append(strip);
      }
    }
    inboxState.lastRenderedSig = sig;
  }

  async function fetchAttemptsForDay(client, day) {
    if (!client || !day) return null;
    try {
      const sessRes = await client.auth?.getSession?.();
      if (!sessRes?.data?.session?.user?.id) return null;
      const res = await client
        .from('wayon_portal_quiz_attempts')
        .select('id,student,day,mode,total_count,correct_count,wrong_count,duration_sec,results,synced_wrong_count,synced_right_count,created_at')
        .eq('day', day)
        .order('created_at', { ascending: false })
        .limit(50);
      if (res?.error || !Array.isArray(res?.data)) return null;
      return formatInboxAttempts(res.data);
    } catch {
      return null;
    }
  }

  async function syncInbox({ force = false } = {}) {
    if (getPageMode() !== 'quiz') {
      removeStrip();
      return;
    }
    const quizBox = document.querySelector?.('#list .quiz');
    if (!quizBox) return;

    const day = getSelectedDay(quizBox);
    if (!day) return;

    const sb = getClient();
    if (!sb) {
      removeStrip();
      return;
    }

    const now = Date.now();
    const cached = inboxState.cacheByDay.get(day);
    if (!force && cached && (now - cached.at) < 30000) {
      renderInboxStrip(quizBox, day, cached.data);
      return;
    }

    if (inboxState.inFlightDay === day && !force) return;
    inboxState.inFlightDay = day;
    try {
      const formatted = await fetchAttemptsForDay(sb, day);
      if (formatted) {
        inboxState.cacheByDay.set(day, { at: Date.now(), data: formatted });
        if (getPageMode() === 'quiz') {
          const liveBox = document.querySelector?.('#list .quiz');
          if (liveBox && getSelectedDay(liveBox) === day) {
            renderInboxStrip(liveBox, day, formatted);
          }
        }
      } else {
        removeStrip();
      }
    } finally {
      if (inboxState.inFlightDay === day) inboxState.inFlightDay = '';
    }
  }

  globalThis.wayonSelfQuizInbox.syncInbox = syncInbox;
  globalThis.wayonSelfQuizInbox.renderInboxStrip = renderInboxStrip;

  let scheduled = 0;
  function scheduleSync(force = false) {
    if (scheduled) clearTimeout(scheduled);
    scheduled = setTimeout(() => {
      scheduled = 0;
      void syncInbox({ force });
    }, 60);
  }

  if (typeof MutationObserver === 'function' && document.body) {
    new MutationObserver(() => scheduleSync(false)).observe(document.body, {
      attributes: true,
      attributeFilter: ['data-mode'],
    });
    const listEl = document.getElementById('list');
    if (listEl) {
      new MutationObserver((records) => {
        const onlySelf = Array.isArray(records) && records.length > 0 && records.every(r => {
          const el = r.target?.nodeType === 1 ? r.target : r.target?.parentElement;
          return Boolean(el?.closest?.('#' + STRIP_ID));
        });
        if (onlySelf) return;
        scheduleSync(false);
      }).observe(listEl, { childList: true, subtree: true });
    }
  }

  const win = typeof window !== 'undefined' ? window : globalThis;
  win?.addEventListener?.('wayon-refresh-ready', () => scheduleSync(true));
  win?.addEventListener?.('wayon-refresh-updated', () => scheduleSync(true));

  scheduleSync(false);
})();
