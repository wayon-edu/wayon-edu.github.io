// Workspace clarity layer (2026-11-10). Display only: it reads the page's data and the
// existing views' own counters, and never writes task, schedule, homework or cloud state.
//   - Chinese text labels and "still to do" badges on the navigation and view tabs
//   - per card: has the system work for that day actually gone out
//   - notices carry the air-conditioning request; the separate entry and the
//     "assigned today" tab are folded into those two places
//   - reminders: students whose exam date has passed are collapsed at the bottom
//   - tap a student's name for one page about that student
//   - confirm before a task is deleted; phone navigation no longer overlaps
(() => {
  if (globalThis.wayonUX || typeof document === 'undefined') return;
  globalThis.wayonUX = true;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  // The page keeps its state in top-level bindings; read them defensively.
  const page = {
    get data() { try { return DATA; } catch { return {}; } },
    get mode() { try { return mode; } catch { return ''; } },
    set mode(v) { try { mode = v; } catch {} },
    get cur() { try { return cur; } catch { return ''; } },
    get today() { try { return today; } catch { return new Date(new Date().getTime() + 8 * 3600000).toISOString().slice(0, 10); } },
    get tomorrow() { try { return tomorrow; } catch { return ''; } },
    get chasing() { try { return CHASING; } catch { return []; } },
    render() { try { render(); } catch (e) { console.warn('ux render:', e); } },
  };
  const clean = v => String(v || '').replace(/[【】「」\s]/g, '');
  const shown = v => clean(globalThis.wayonDisplayName?.(v) || globalThis.wayonBaseDisplayName?.(v) || v);
  const members = v => String(v || '').replace(/^\d+\.\s*/, '').replace(/\s*\[(?:已停止催缴|本人已确认完成|已停止)[^\]]*\]/g, '').replace(/\s*考期[：:]\s*\S+/g, '').replace(/\s*\((?:距考期|考期|已停止)[^)]*\)/g, '').replace(/（.*?）/g, '').split(/[&＆/／、,，+＋·]|\s+and\s+/i).map(shown).filter(Boolean);
  const md = d => { const p = String(d).split('-'); return Number(p[1]) + '月' + Number(p[2]) + '日'; };

  const NAV = {'nav-today': ['今天', '今天的任务'], 'nav-notice': ['通知', '课程通知与空调加时'], 'nav-rooms': ['教室', '教室使用'],
    'nav-feedback': ['考勤', '考勤与课堂反馈'], 'nav-library': ['资料', '随课背诵、美文与题库'], 'nav-memo': ['备忘', '备忘录'], 'nav-mocks': ['模考', '模考链接'], 'nav-ledger': ['教务', '教务管理'], 'wayon-rules-btn': ['规则', '任务规则']};
  const TAB = {'tab-plan': ['安排', '任务安排：复制发群'], 'tab-done': ['完成', '完成记录：勾选完成情况'],
    'tab-quiz': ['抽背', '课前 / 课后抽背'], 'tab-chasing': ['待催', '待催作业']};
  const STATE = {sent: ['已布置', 'ok'], waiting: ['上批未完成', 'wait'], not_sent: ['未布置', 'todo'], decision: ['待老师安排', 'wait'], check: ['需核对', 'bad']};

  const style = make('style'); style.id = 'wayon-ux-style'; style.textContent = `
    .ux-label{display:block;font-size:10px;line-height:1.1;letter-spacing:0;font-weight:500;color:inherit;opacity:.85;margin-top:2px;pointer-events:none}
    #tabs button,#wayon-rules-btn,#nav-ledger{position:relative}
    .wayon-workbench #tabs button.ux-labelled,.wayon-workbench #wayon-rules-btn.ux-labelled,.wayon-workbench #nav-ledger.ux-labelled{display:flex!important;flex-direction:column;align-items:center;justify-content:center;height:48px!important;min-height:48px;padding-top:4px;padding-bottom:3px}
    .wayon-workbench #subtabs button.ux-labelled{display:inline-flex!important;align-items:center;gap:6px;width:auto!important;min-width:44px;padding:0 12px!important;position:relative}
    #subtabs .ux-label{display:inline;font-size:13px;margin:0;opacity:1}
    .ux-badge{position:absolute;top:-3px;right:-5px;min-width:16px;height:16px;padding:0 4px;border-radius:8px;background:var(--wayon-badge-bg,#c5221f);color:#fff;font:600 10px/16px -apple-system,BlinkMacSystemFont,sans-serif;text-align:center;pointer-events:none;box-sizing:border-box}
    #subtabs .ux-badge{position:static;margin-left:-2px}
    #subtabs .ux-label{white-space:nowrap}
    .ux-badge[data-zero]{display:none}
    #nav-aircon,#tab-assigned,#tab-quiz{display:none!important}
    body[data-aircon-open] #nav-notice{background:var(--wayon-brand-soft,rgba(24,24,27,.08))!important;color:var(--wayon-ink,#18181B)!important}
    .wayon-workbench .item .head .meta{font-size:12px}
    .ux-assign{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:2px 0 10px}
    .ux-chip{display:inline-flex;align-items:center;gap:4px;min-height:26px;padding:2px 10px;border-radius:13px;border:1px solid var(--line,#d2d2d7);background:transparent;font:500 12px/1.3 inherit;color:var(--fg-secondary,#555);cursor:pointer}
    .ux-chip[data-kind=ok]{color:#1a7f37;border-color:#1a7f3755;background:#1a7f370f}
    .ux-chip[data-kind=todo]{color:#b35900;border-color:#b3590066;background:#b3590012}
    .ux-chip[data-kind=wait]{color:#8a6100;border-color:#8a610055;background:#8a61000f}
    .ux-chip[data-kind=bad]{color:var(--bad,#d93025);border-color:currentColor}
    .ux-assign-detail{flex:1 1 100%;margin:2px 0 0;padding:8px 12px;border-radius:10px;background:var(--bg-secondary,rgba(0,0,0,.035));font-size:12.5px;line-height:1.6}
    .ux-assign-detail div{display:flex;gap:8px;justify-content:space-between}.ux-assign-detail small{display:block;color:var(--muted,#888)}
    .ux-assign-detail b{font-weight:500;white-space:nowrap}
    #list .item .head .name{cursor:pointer}@media(hover:hover){#list .item .head .name:hover{text-decoration:underline;text-underline-offset:3px}}
    .ux-aircon{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 16px;margin:0 0 12px;border:1px solid var(--line,#d2d2d7);border-radius:14px;background:var(--card,#fff);font-size:13.5px}
    .ux-aircon b{font-weight:600}.ux-aircon span{color:var(--muted,#888)}.ux-aircon button{margin-left:auto;min-height:36px;padding:6px 14px;border-radius:10px;border:1px solid var(--line,#d2d2d7);background:transparent;font:inherit;cursor:pointer;color:inherit}
    .ux-aircon[data-copied]:not([data-multi]) b:after,.ux-aircon-item[data-copied] span:after{content:' · 已复制';color:#1a7f37;font-weight:500}
    .ux-past{margin:8px 0 0;border:1px dashed var(--line,#d2d2d7);border-radius:14px;padding:4px 12px}
    .ux-past>summary{cursor:pointer;padding:10px 4px;font-size:13.5px;color:var(--muted,#888);list-style-position:inside}
    .ux-past[open]>summary{margin-bottom:8px}
    body.wayon-workbench[data-mode=chasing] #list .task{grid-template-columns:minmax(0,1fr) auto auto!important;padding:8px 10px;gap:6px 8px;align-items:center}
    body.wayon-workbench[data-mode=chasing] #list .task.ok{grid-template-columns:minmax(0,1fr) auto!important}
    body.wayon-workbench[data-mode=chasing] #list .task>.txt{grid-area:1/1}
    body.wayon-workbench[data-mode=chasing] #list .task>.mark{grid-area:1/2!important;width:auto!important;padding:5px 10px}
    body.wayon-workbench[data-mode=chasing] #list .task>button.small,.wayon-workbench[data-mode=chasing] .task.no>button.small{grid-column:-2/-1;grid-row:1;width:auto;min-width:44px;justify-self:end}
    .wayon-workbench[data-mode=done] .del-btn{opacity:.45}.wayon-workbench[data-mode=done] .del-btn:hover,.wayon-workbench[data-mode=done] .del-btn:focus-visible{opacity:1}
    #ux-student{width:min(720px,calc(100vw - 24px));max-height:min(86vh,900px);padding:0;border:1px solid var(--line,#d2d2d7);border-radius:var(--wayon-r-panel,24px);background:var(--card,#fff);color:inherit;box-shadow:0 20px 60px #0003;overscroll-behavior:contain}
    #ux-student::backdrop{background:#0006;overscroll-behavior:contain}
    .ux-st-head{position:sticky;top:0;display:flex;align-items:center;gap:12px;padding:16px 20px;background:var(--card,#fff);border-bottom:1px solid var(--line,#d2d2d7);z-index:1}
    .ux-st-head h2{margin:0;font-size:20px;letter-spacing:-.02em}.ux-st-head .ux-st-close{margin-left:auto}
    .ux-st-body{padding:8px 20px 20px}.ux-st-body h3{margin:18px 0 8px;font-size:13px;font-weight:600;color:var(--muted,#888)}
    .ux-st-row{display:flex;gap:10px;align-items:baseline;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--line,#eee);font-size:14px;line-height:1.5}
    .ux-st-row:last-child{border-bottom:0}.ux-st-row small{color:var(--muted,#888);white-space:nowrap}.ux-st-row em{font-style:normal;white-space:nowrap}
    .ux-st-row em[data-kind=ok]{color:#1a7f37}.ux-st-row em[data-kind=todo]{color:#b35900}.ux-st-row em[data-kind=wait]{color:#8a6100}.ux-st-row em[data-kind=bad]{color:var(--bad,#d93025)}
    .ux-st-empty{color:var(--muted,#888);font-size:13.5px;padding:6px 0}
    @media(min-width:1024px){
      .wayon-workbench .sidebar{padding-bottom:150px}
      .wayon-workbench .main-content{display:flex;flex-wrap:wrap;align-items:center;align-content:flex-start;column-gap:10px}
      .wayon-workbench .main-content>*{flex:0 0 100%;min-width:0;box-sizing:border-box}
      .wayon-workbench .main-content>.workspace-top-bar,.wayon-workbench .main-content>.workspace-sub-bar{display:contents}
      .wayon-workbench .main-content #subtabs{order:-6;flex:0 0 auto;margin:0 0 14px!important}
      .wayon-workbench .main-content #study-slot{order:-5;flex:0 0 auto;margin:0 0 14px}
      .wayon-workbench .main-content #workflow-tools{order:-4;flex:0 0 auto;margin:0 0 14px auto!important}
      .wayon-workbench .main-content .date-section{order:-3;flex:0 0 auto;margin:0 0 14px!important;width:auto!important}
      .wayon-workbench .main-content #study-slot .meta{display:none}
    }
    @media(max-width:1023px){
      body.wayon-workbench .sidebar .nav-section{flex:1 1 auto;min-width:0}
      body.wayon-workbench #tabs{max-width:100%;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}
      body.wayon-workbench #tabs::-webkit-scrollbar{display:none}
      body.wayon-workbench .sidebar-footer{flex:0 0 auto}
      .wayon-workbench #subtabs button.ux-labelled{padding:0 10px!important}
      .wayon-workbench .workspace-sub-bar #study-slot .meta{display:none}
    }
    @media(max-width:599px){
      body.wayon-workbench .sidebar{padding:6px 6px!important;gap:4px!important}
      body.wayon-workbench .sidebar .nav-section{flex:1 1 auto!important;min-width:0!important;max-width:100%!important}
      body.wayon-workbench #tabs{gap:1px!important;width:100%!important;max-width:100%!important;overflow-x:auto!important;scrollbar-width:none;scroll-snap-type:x proximity;-webkit-overflow-scrolling:touch;padding:4px 0 0!important;margin-top:-4px}
      body.wayon-workbench .sidebar-footer{flex:0 0 auto!important;gap:4px!important}
      body.wayon-workbench #tabs button.ux-labelled,body.wayon-workbench #wayon-rules-btn.ux-labelled,body.wayon-workbench #nav-ledger.ux-labelled{flex:0 0 auto;scroll-snap-align:start;width:44px!important;min-width:44px!important;position:relative!important;left:auto!important;right:auto!important}
      .wayon-workbench .main-content{display:flex;flex-wrap:wrap;align-items:center;gap:0 8px}
      .wayon-workbench .main-content>*{flex:0 0 100%;min-width:0;box-sizing:border-box}
      .wayon-workbench .main-content>.workspace-top-bar,.wayon-workbench .main-content>.workspace-sub-bar{display:contents}
      .wayon-workbench .main-content #subtabs{order:-6;flex:0 0 100%;margin:0 0 8px!important;display:flex}
      .wayon-workbench .main-content #subtabs button{flex:1 1 0;justify-content:center;gap:5px!important;padding:0 4px!important}
      .wayon-workbench .main-content #subtabs button.ux-labelled>span[aria-hidden]:not(.ux-badge){display:none!important}
      .wayon-workbench .main-content #subtabs button.ux-labelled:before{display:none!important}
      .wayon-workbench .main-content .date-section{order:-5;flex:1 1 120px!important;margin:0 0 10px!important;width:auto!important}
      .wayon-workbench .main-content .date-section #day-picker{width:100%}
      .wayon-workbench .main-content #study-slot{order:-4;flex:0 0 auto;margin:0 0 10px}
      .wayon-workbench .main-content #workflow-tools{order:-3;flex:0 0 auto;margin:0 0 10px!important}
    }
    /* ---- 完成记录: one calm row style for class cards and self-study cards ---- */
    body.wayon-workbench[data-mode=done] #list .item{padding:18px 22px 14px}
    body.wayon-workbench[data-mode=done] #list .item .head{margin-bottom:6px}
    body.wayon-workbench[data-mode=done] #list .item .ux-assign{margin:0 0 6px}
    body.wayon-workbench[data-mode=done] #list .item .head button.small,
    body.wayon-workbench[data-mode=done] #list .item .head button.copy{width:36px!important;height:36px!important;min-width:36px!important;min-height:36px!important;border-radius:10px!important;box-shadow:none!important}
    body.wayon-workbench[data-mode=done] #list .item .head button.small{background:transparent!important;border:1px solid var(--line,#d2d2d7)!important}
    body.wayon-workbench[data-mode=done] #list .item .head button.small:hover{background:var(--code-bg,rgba(0,0,0,.04))!important}
    body.wayon-workbench[data-mode=done] #list .item .head .study-actions{display:inline-flex;gap:8px;margin:0;padding:0}
    /* emoji marks become plain glyphs in the page's own colours */
    body.wayon-workbench[data-mode=done] #list .wayon-emoji,body.wayon-workbench[data-mode=done] #list .study-mark{font-size:0!important;line-height:0!important}
    body.wayon-workbench[data-mode=done] #list .wayon-emoji:before,body.wayon-workbench[data-mode=done] #list .study-mark:before{font:600 15px/1 -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;display:block}
    body.wayon-workbench[data-mode=done] #list .head [data-icon-action="All Done"] .wayon-emoji:before{content:'✓✓';letter-spacing:-5px;margin-left:-5px;color:#1a7f37}
    body.wayon-workbench[data-mode=done] #list .head [data-icon-action="All Not Done"] .wayon-emoji:before{content:'✕✕';letter-spacing:-5px;margin-left:-5px;color:var(--bad,#d93025);font-size:13px}
    body.wayon-workbench[data-mode=done] #list .tasks{margin-top:2px}
    body.wayon-workbench[data-mode=done] #list .task{background:transparent!important;border:0!important;border-bottom:1px solid var(--line,#e5e5ea)!important;border-radius:0!important;margin:0!important;padding:3px 0!important;min-height:46px;box-shadow:none!important}
    body.wayon-workbench[data-mode=done] #list .task:last-of-type{border-bottom-color:transparent!important}
    /* disclosure chevron sits in column 1; task text fills column 2; mark sits in column 3; note input opens under the text aligned to column 2 */
    body.wayon-workbench[data-mode=done] #list .task{position:relative!important;grid-template-columns:24px minmax(0,1fr) auto!important;column-gap:4px!important;align-items:center}
    body.wayon-workbench[data-mode=done] #list .task>.note-disclosure{position:static!important;grid-column:1!important;grid-row:1!important;width:24px!important;min-width:0!important;height:24px!important;justify-self:start}
    body.wayon-workbench[data-mode=done] #list .task>.note-disclosure[open]{grid-column:2/-1!important;grid-row:2!important;width:auto!important;height:auto!important;justify-self:stretch;display:block;padding:0 0 4px 0}
    body.wayon-workbench[data-mode=done] #list .task>.note-disclosure[open] .note{width:100%;min-width:0}
    body.wayon-workbench[data-mode=done] #list .task>.note-disclosure:not([open])>summary{opacity:.46;color:var(--muted,#8a8a8e);transition:opacity .16s cubic-bezier(.23,1,.32,1),color .16s cubic-bezier(.23,1,.32,1),background-color .16s cubic-bezier(.23,1,.32,1)}
    body.wayon-workbench[data-mode=done] #list .task>.note-disclosure>summary.has-note,body.wayon-workbench[data-mode=done] #list .task>.note-disclosure[open]>summary{opacity:1;color:var(--fg,#1d1d1f)}
    body.wayon-workbench[data-mode=done] #list .task.ok .txt{color:var(--muted,#8a8a8e)}
    body.wayon-workbench[data-mode=done] #list .task.no .txt{color:var(--bad,#d93025)}
    body.wayon-workbench[data-mode=done] #list .task .task-num{display:none}
    body.wayon-workbench[data-mode=done] #list .task .txt{padding-left:2px!important;background:transparent!important}
    /* the mark: hollow ring → green tick / red cross; same look whether it is one cycling button or a pair */
    body.wayon-workbench[data-mode=done] #list .task button.mark,body.wayon-workbench[data-mode=done] #list .study-mark{width:32px!important;height:32px!important;min-width:32px!important;min-height:32px!important;padding:0!important;border-radius:50%!important;border:1.5px solid #b4b4ba!important;background:transparent!important;box-shadow:none!important;display:inline-flex!important;align-items:center;justify-content:center;opacity:1!important;cursor:pointer;transition:background .15s,border-color .15s,transform .1s}
    body.wayon-workbench[data-mode=done] #list .task button.mark:active,body.wayon-workbench[data-mode=done] #list .study-mark:active{transform:scale(.9)}
    body.wayon-workbench[data-mode=done] #list .task button.mark[data-icon-action="Unmarked"]>span{display:none}
    body.wayon-workbench[data-mode=done] #list .task button.mark[data-icon-action="Done"],body.wayon-workbench[data-mode=done] #list .study-mark.on[aria-label$="完成"]:not([aria-label$="未完成"]){background:var(--wayon-mark-done-bg,#15803d)!important;border-color:var(--wayon-mark-done-bg,#15803d)!important;color:#fff!important}
    body.wayon-workbench[data-mode=done] #list .task button.mark[data-icon-action="Not Done"],body.wayon-workbench[data-mode=done] #list .study-mark.on[aria-label$="未完成"]{background:var(--wayon-mark-fail-bg,#dc2626)!important;border-color:var(--wayon-mark-fail-bg,#dc2626)!important;color:#fff!important}
    body.wayon-workbench[data-mode=done] #list .task button.mark[data-icon-action="Done"] .wayon-emoji:before{content:'✓';color:#fff}
    body.wayon-workbench[data-mode=done] #list .task button.mark[data-icon-action="Not Done"] .wayon-emoji:before{content:'✕';color:#fff;font-size:13px}
    body.wayon-workbench[data-mode=done] #list .study-marks{display:inline-flex;gap:8px;align-items:center}
    body.wayon-workbench[data-mode=done] #list .study-mark:before{content:'✓';color:var(--muted,#aeaeb2)}
    body.wayon-workbench[data-mode=done] #list .study-mark[aria-label$="未完成"]:before{content:'✕';font-size:13px}
    body.wayon-workbench[data-mode=done] #list .study-mark.on:before{color:#fff}
    body.wayon-workbench[data-mode=done] #list .study-mark:has(svg):before{display:none!important}
    body.wayon-workbench[data-mode=done] #list .task .del-btn{display:none!important;font-size:17px;color:var(--muted,#aeaeb2);background:transparent;border:0}
    @media(hover:hover) and (pointer:fine){
      body.wayon-workbench[data-mode=done] #list .task:hover>.note-disclosure:not([open])>summary,body.wayon-workbench[data-mode=done] #list .task:focus-within>.note-disclosure:not([open])>summary,body.wayon-workbench[data-mode=done] #list .task>.note-disclosure>summary:focus-visible{opacity:.92;color:var(--fg,#1d1d1f);background:var(--wayon-btn-surface,rgba(0,0,0,.045))!important}
      body.wayon-workbench[data-mode=done] #list .task:hover{background:var(--code-bg,rgba(0,0,0,.025))!important}
    }
    body.wayon-workbench[data-mode=done] #list .item .tasks~button,body.wayon-workbench[data-mode=done] #list .item .add-task-btn,body.wayon-workbench[data-mode=done] #list .item .add-btn{border:0!important;background:transparent!important;box-shadow:none!important;min-height:32px!important;height:32px!important;margin-top:4px!important;opacity:.75}
    @media(hover:hover) and (pointer:fine){body.wayon-workbench[data-mode=done] #list .item .tasks~button:hover{opacity:1;background:var(--code-bg,rgba(0,0,0,.04))!important}}
    /* ---- 抽背: one card per student instead of a card inside a card ---- */
    body.wayon-workbench[data-mode=quiz] #list .quiz{background:transparent!important;border:0!important;box-shadow:none!important;padding:0!important}
    body.wayon-workbench[data-mode=quiz] #list .quiz>.head{padding:2px 4px 10px;margin:0;border:0;align-items:baseline}
    body.wayon-workbench[data-mode=quiz] #list .quiz>.head h2{font-size:17px;letter-spacing:-.01em}
    body.wayon-workbench[data-mode=quiz] #list .quiz>.head .meta{font-size:12px;color:var(--muted,#8a8a8e)}
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed){background:var(--card,#fff);border:1px solid var(--line,#e5e5ea)!important;border-radius:16px!important;padding:16px 20px!important;margin:0 0 12px!important;box-shadow:0 1px 2px rgba(0,0,0,.04)}
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup.vq-collapsed{padding:9px 14px!important;margin:0 0 10px!important}
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup .qhead{font-size:18px;font-weight:600;letter-spacing:-.01em}
    @media(prefers-color-scheme:dark){:root:not([data-theme="light"]) .ux-chip[data-kind=ok],:root:not([data-theme="light"]) .ux-aircon[data-copied]:not([data-multi]) b:after,:root:not([data-theme="light"]) .ux-aircon-item[data-copied] span:after,:root:not([data-theme="light"]) .ux-st-row em[data-kind=ok]{color:#4ac26b}:root:not([data-theme="light"]) .ux-chip[data-kind=todo],:root:not([data-theme="light"]) .ux-st-row em[data-kind=todo]{color:#f0883e}:root:not([data-theme="light"]) .ux-chip[data-kind=wait],:root:not([data-theme="light"]) .ux-st-row em[data-kind=wait]{color:#d4a72c}}
    :root[data-theme="dark"] .ux-chip[data-kind=ok],:root[data-theme="dark"] .ux-aircon[data-copied]:not([data-multi]) b:after,:root[data-theme="dark"] .ux-aircon-item[data-copied] span:after,:root[data-theme="dark"] .ux-st-row em[data-kind=ok]{color:#4ac26b}
    :root[data-theme="dark"] .ux-chip[data-kind=todo],:root[data-theme="dark"] .ux-st-row em[data-kind=todo]{color:#f0883e}
    :root[data-theme="dark"] .ux-chip[data-kind=wait],:root[data-theme="dark"] .ux-st-row em[data-kind=wait]{color:#d4a72c}
  `;
  document.head.append(style);
  try { document.title = 'Wayon-edu'; } catch {}

  const appleStyle = make('style'); appleStyle.id = 'wayon-apple-glass'; appleStyle.textContent = `
    :root{
      color-scheme:light dark;
      --apple-sans:-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text","PingFang SC","Hiragino Sans GB","Helvetica Neue",sans-serif;
      --apple-ease:cubic-bezier(.28,.11,.32,1);
      --apple-ease-out:cubic-bezier(.22,1,.36,1);
      --apple-scroll-p:0;
      --apple-canvas-light:#F5F5F7;--apple-canvas-dark:#000000;
      --apple-surface-light:#FFFFFF;--apple-surface-dark:#1C1C1E;
      --apple-elevated-light:#FFFFFF;--apple-elevated-dark:#242426;
      --apple-fg-light:#1D1D1F;--apple-fg-dark:#F5F5F7;
      --apple-fg2-light:#515154;--apple-fg2-dark:#AEAEB2;
      --apple-muted-light:#6E6E73;--apple-muted-dark:#A1A1A6;
      --wayon-ink-light:#18181B;--wayon-ink-dark:#F5F5F7;
      --wayon-ink-hover-light:#27272A;--wayon-ink-hover-dark:#E5E5EA;
      --wayon-ink-fg-light:#FFFFFF;--wayon-ink-fg-dark:#18181B;
      --wayon-ink:var(--wayon-ink-light);
      --wayon-ink-hover:var(--wayon-ink-hover-light);
      --wayon-ink-fg:var(--wayon-ink-fg-light);
      --wayon-r-bar:26px;
      --wayon-r-panel:24px;
      --wayon-r-card:18px;
      --wayon-r-nav:16px;
      --wayon-r-inner:12px;
      --wayon-r-pill:999px;
      --apple-accent-light:#18181B;--apple-accent-dark:#F5F5F7;
      --apple-accent-hover-light:#27272A;--apple-accent-hover-dark:#E5E5EA;
      --apple-canvas:var(--apple-canvas-light);
      --apple-surface:var(--apple-surface-light);
      --apple-elevated:var(--apple-elevated-light);
      --apple-glow-key:rgba(255,255,255,.95);
      --apple-glow-sky:rgba(212,229,252,.38);
      --apple-glow-warm:rgba(216,119,86,.055);
      --apple-glass-rail-top:rgba(255,255,255,.72);
      --apple-glass-rail-bot:rgba(246,248,253,.56);
      --apple-glass-bar-top:rgba(255,255,255,.78);
      --apple-glass-bar-bot:rgba(248,249,252,.64);
      --apple-glass-rim-top:rgba(255,255,255,.96);
      --apple-glass-rim-side:rgba(255,255,255,.62);
      --apple-glass-rim-bot:rgba(0,0,0,.055);
      --apple-glass-hairline:rgba(0,0,0,.072);
      --apple-glass-shadow:rgba(0,0,0,.095);
      --apple-glass-shadow-tight:rgba(0,0,0,.04);
      --apple-lens-top:rgba(255,255,255,.98);
      --apple-lens-bot:rgba(244,244,247,.9);
      --apple-lens-rim:rgba(255,255,255,1);
      --apple-lens-hairline:rgba(24,24,27,.14);
      --apple-lens-glow:rgba(24,24,27,.1);
      --apple-rail-hover:rgba(29,29,31,.05);
      --apple-seg-track:rgba(118,118,128,.12);
      --apple-seg-track-inset:rgba(0,0,0,.065);
      --apple-seg-track-lip:rgba(255,255,255,.76);
      --apple-seg-thumb-top:#FFFFFF;
      --apple-seg-thumb-bot:#FAFAFC;
      --apple-seg-thumb-shadow:rgba(0,0,0,.095);
      --apple-seg-thumb-rim:#FFFFFF;
      --apple-hairline:rgba(29,29,31,.08);
      --apple-card-rim:rgba(255,255,255,.96);
      --apple-card-ring:rgba(0,0,0,.04);
      --apple-card-shadow-1:rgba(0,0,0,.045);
      --apple-card-shadow-2:rgba(0,0,0,.025);
      --apple-card-hover-1:rgba(0,0,0,.09);
      --apple-card-hover-2:rgba(0,0,0,.04);
      --apple-folded-bg:rgba(255,255,255,.68);
      --apple-input-ring:rgba(0,0,0,.085);
      --apple-ok-dot:#28CD41;
      --apple-ok-bg:rgba(52,199,89,.14);
      --apple-bad-bg:rgba(255,59,48,.12);
      --bg:var(--apple-canvas-light);
      --card:var(--apple-surface-light);
      --card-elevated:var(--apple-elevated-light);
      --fg:var(--apple-fg-light);
      --fg-secondary:var(--apple-fg2-light);
      --muted:var(--apple-muted-light);
      --line:rgba(29,29,31,.08);
      --line-strong:rgba(29,29,31,.15);
      --accent:var(--wayon-ink-light);
      --accent-hover:var(--wayon-ink-hover-light);
      --accent-subtle:rgba(24,24,27,.08);
      --accent-soft:rgba(24,24,27,.08);
      --code-bg:#F5F5F7;
      --bg-secondary:rgba(118,118,128,.08);
      --done:#1B7F37;
      --done-dark:#1B7F37;
      --done-bg:rgba(52,199,89,.13);
      --done-border:rgba(52,199,89,.28);
      --vq-pending-fg:#D70015;
      --vq-pending-bg:rgba(255,59,48,.11);
      --vq-pending-border:rgba(255,59,48,.34);
      --bad:#D70015;
      --bad-dark:#B3261E;
      --bad-bg:rgba(255,59,48,.11);
      --bad-border:rgba(255,59,48,.26);
      --shadow-card:inset 0 1px 0 var(--apple-card-rim),0 4px 20px -4px var(--apple-card-shadow-1),0 1px 2px var(--apple-card-shadow-2),0 0 0 .5px var(--apple-card-ring);
      accent-color:var(--wayon-ink);
    }
    @supports (color: light-dark(white, black)){
      :root{
        --apple-canvas:light-dark(#F5F5F7,#000000);
        --apple-surface:light-dark(#FFFFFF,#1C1C1E);
        --apple-elevated:light-dark(#FFFFFF,#242426);
        --bg:light-dark(#F5F5F7,#000000);
        --card:light-dark(#FFFFFF,#1C1C1E);
        --card-elevated:light-dark(#FFFFFF,#242426);
        --fg:light-dark(#1D1D1F,#F5F5F7);
        --fg-secondary:light-dark(#515154,#AEAEB2);
        --muted:light-dark(#6E6E73,#A1A1A6);
        --wayon-ink:light-dark(#18181B,#F5F5F7);
        --wayon-ink-hover:light-dark(#27272A,#E5E5EA);
        --wayon-ink-fg:light-dark(#FFFFFF,#18181B);
        --accent:light-dark(#18181B,#F5F5F7);
        --accent-hover:light-dark(#27272A,#E5E5EA);
      }
    }
    @media(prefers-color-scheme:dark){
      :root:not([data-theme="light"]){
        color-scheme:dark;
        --wayon-ink:var(--wayon-ink-dark);
        --wayon-ink-hover:var(--wayon-ink-hover-dark);
        --wayon-ink-fg:var(--wayon-ink-fg-dark);
        --apple-canvas:var(--apple-canvas-dark);
        --apple-surface:var(--apple-surface-dark);
        --apple-elevated:var(--apple-elevated-dark);
        --apple-glow-key:rgba(255,255,255,.05);
        --apple-glow-sky:rgba(255,255,255,.035);
        --apple-glow-warm:rgba(216,119,86,.08);
        --apple-glass-rail-top:rgba(46,46,52,.74);
        --apple-glass-rail-bot:rgba(24,24,28,.62);
        --apple-glass-bar-top:rgba(46,46,52,.78);
        --apple-glass-bar-bot:rgba(24,24,28,.66);
        --apple-glass-rim-top:rgba(255,255,255,.22);
        --apple-glass-rim-side:rgba(255,255,255,.1);
        --apple-glass-rim-bot:rgba(0,0,0,.55);
        --apple-glass-hairline:rgba(255,255,255,.14);
        --apple-glass-shadow:rgba(0,0,0,.72);
        --apple-glass-shadow-tight:rgba(0,0,0,.45);
        --apple-lens-top:rgba(255,255,255,.16);
        --apple-lens-bot:rgba(255,255,255,.09);
        --apple-lens-rim:rgba(255,255,255,.24);
        --apple-lens-hairline:rgba(255,255,255,.18);
        --apple-lens-glow:rgba(0,0,0,.52);
        --apple-rail-hover:rgba(255,255,255,.08);
        --apple-seg-track:rgba(118,118,128,.26);
        --apple-seg-track-inset:rgba(0,0,0,.48);
        --apple-seg-track-lip:rgba(255,255,255,.07);
        --apple-seg-thumb-top:rgba(99,99,102,.9);
        --apple-seg-thumb-bot:rgba(72,72,74,.84);
        --apple-seg-thumb-shadow:rgba(0,0,0,.46);
        --apple-seg-thumb-rim:rgba(255,255,255,.2);
        --apple-hairline:rgba(255,255,255,.11);
        --apple-card-rim:rgba(255,255,255,.1);
        --apple-card-ring:rgba(255,255,255,.07);
        --apple-card-shadow-1:rgba(0,0,0,.55);
        --apple-card-shadow-2:rgba(0,0,0,.38);
        --apple-card-hover-1:rgba(0,0,0,.75);
        --apple-card-hover-2:rgba(0,0,0,.5);
        --apple-folded-bg:rgba(28,28,30,.72);
        --apple-input-ring:rgba(255,255,255,.14);
        --apple-ok-dot:#30D158;
        --apple-ok-bg:rgba(48,209,88,.18);
        --apple-bad-bg:rgba(255,69,58,.2);
        --bg:var(--apple-canvas-dark);
        --card:var(--apple-surface-dark);
        --card-elevated:var(--apple-elevated-dark);
        --fg:var(--apple-fg-dark);
        --fg-secondary:var(--apple-fg2-dark);
        --muted:var(--apple-muted-dark);
        --line:rgba(255,255,255,.1);
        --line-strong:rgba(255,255,255,.18);
        --accent:var(--wayon-ink-dark);
        --accent-hover:var(--wayon-ink-hover-dark);
        --accent-subtle:rgba(255,255,255,.1);
        --accent-soft:rgba(255,255,255,.1);
        --code-bg:#242426;
        --bg-secondary:rgba(255,255,255,.07);
        --done:#32D74B;
        --done-dark:#32D74B;
        --done-bg:rgba(48,209,88,.18);
        --done-border:rgba(48,209,88,.34);
        --vq-pending-fg:#FF6961;
        --vq-pending-bg:rgba(255,69,58,.2);
        --vq-pending-border:rgba(255,69,58,.42);
        --bad:#FF453A;
        --bad-dark:#FF6961;
        --bad-bg:rgba(255,69,58,.2);
        --bad-border:rgba(255,69,58,.36);
      }
    }
    :root[data-theme="dark"]{
      color-scheme:dark;
      --wayon-ink:var(--wayon-ink-dark);
      --wayon-ink-hover:var(--wayon-ink-hover-dark);
      --wayon-ink-fg:var(--wayon-ink-fg-dark);
      --apple-canvas:var(--apple-canvas-dark);
      --apple-surface:var(--apple-surface-dark);
      --apple-elevated:var(--apple-elevated-dark);
      --apple-glow-key:rgba(255,255,255,.05);
      --apple-glow-sky:rgba(255,255,255,.035);
      --apple-glow-warm:rgba(216,119,86,.08);
      --apple-glass-rail-top:rgba(46,46,52,.74);
      --apple-glass-rail-bot:rgba(24,24,28,.62);
      --apple-glass-bar-top:rgba(46,46,52,.78);
      --apple-glass-bar-bot:rgba(24,24,28,.66);
      --apple-glass-rim-top:rgba(255,255,255,.22);
      --apple-glass-rim-side:rgba(255,255,255,.1);
      --apple-glass-rim-bot:rgba(0,0,0,.55);
      --apple-glass-hairline:rgba(255,255,255,.14);
      --apple-glass-shadow:rgba(0,0,0,.72);
      --apple-glass-shadow-tight:rgba(0,0,0,.45);
      --apple-lens-top:rgba(255,255,255,.16);
      --apple-lens-bot:rgba(255,255,255,.09);
      --apple-lens-rim:rgba(255,255,255,.24);
      --apple-lens-hairline:rgba(255,255,255,.18);
      --apple-lens-glow:rgba(0,0,0,.52);
      --apple-rail-hover:rgba(255,255,255,.08);
      --apple-seg-track:rgba(118,118,128,.26);
      --apple-seg-track-inset:rgba(0,0,0,.48);
      --apple-seg-track-lip:rgba(255,255,255,.07);
      --apple-seg-thumb-top:rgba(99,99,102,.9);
      --apple-seg-thumb-bot:rgba(72,72,74,.84);
      --apple-seg-thumb-shadow:rgba(0,0,0,.46);
      --apple-seg-thumb-rim:rgba(255,255,255,.2);
      --apple-hairline:rgba(255,255,255,.11);
      --apple-card-rim:rgba(255,255,255,.1);
      --apple-card-ring:rgba(255,255,255,.07);
      --apple-card-shadow-1:rgba(0,0,0,.55);
      --apple-card-shadow-2:rgba(0,0,0,.38);
      --apple-card-hover-1:rgba(0,0,0,.75);
      --apple-card-hover-2:rgba(0,0,0,.5);
      --apple-folded-bg:rgba(28,28,30,.72);
      --apple-input-ring:rgba(255,255,255,.14);
      --apple-ok-dot:#30D158;
      --apple-ok-bg:rgba(48,209,88,.18);
      --apple-bad-bg:rgba(255,69,58,.2);
      --bg:var(--apple-canvas-dark);
      --card:var(--apple-surface-dark);
      --card-elevated:var(--apple-elevated-dark);
      --fg:var(--apple-fg-dark);
      --fg-secondary:var(--apple-fg2-dark);
      --muted:var(--apple-muted-dark);
      --line:rgba(255,255,255,.1);
      --line-strong:rgba(255,255,255,.18);
      --accent:var(--wayon-ink-dark);
      --accent-hover:var(--wayon-ink-hover-dark);
      --accent-subtle:rgba(255,255,255,.1);
      --accent-soft:rgba(255,255,255,.1);
      --code-bg:#242426;
      --bg-secondary:rgba(255,255,255,.07);
      --done:#32D74B;
      --done-dark:#32D74B;
      --done-bg:rgba(48,209,88,.18);
      --done-border:rgba(48,209,88,.34);
      --vq-pending-fg:#FF6961;
      --vq-pending-bg:rgba(255,69,58,.2);
      --vq-pending-border:rgba(255,69,58,.42);
      --bad:#FF453A;
      --bad-dark:#FF6961;
      --bad-bg:rgba(255,69,58,.2);
      --bad-border:rgba(255,69,58,.36);
    }
    :root[data-theme="light"]{
      color-scheme:light;
      --wayon-ink:var(--wayon-ink-light);
      --wayon-ink-hover:var(--wayon-ink-hover-light);
      --wayon-ink-fg:var(--wayon-ink-fg-light);
      --accent:var(--wayon-ink-light);
      --accent-hover:var(--wayon-ink-hover-light);
      --accent-subtle:rgba(24,24,27,.08);
      --accent-soft:rgba(24,24,27,.08);
      --vq-pending-fg:#D70015;
      --vq-pending-bg:rgba(255,59,48,.11);
      --vq-pending-border:rgba(255,59,48,.34);
    }
    html{scroll-padding-top:76px;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility}
    body.wayon-workbench{
      font-family:var(--apple-sans)!important;
      background-color:var(--apple-canvas)!important;
      background-image:
        radial-gradient(1240px 480px at 20% -10%,var(--apple-glow-key) 0%,transparent 66%),
        radial-gradient(920px 440px at 88% -8%,var(--apple-glow-sky) 0%,transparent 62%),
        radial-gradient(620px 340px at 6% 8%,var(--apple-glow-warm) 0%,transparent 60%)!important;
      background-attachment:fixed!important;
      color:var(--fg)!important;
    }

    /* ---- Desktop >= 1024px: Fixed Floating macOS Tahoe Liquid Glass Rail + 60fps Shrinking Topbar ---- */
    @media(min-width:1024px){
      body.wayon-workbench .app-layout{
        display:block!important;
        padding-inline-start:100px!important;
        min-height:100dvh;
      }
      body.wayon-workbench .sidebar{
        position:fixed!important;
        inset-block:12px!important;
        inset-inline-start:12px!important;
        width:76px!important;
        min-width:76px!important;
        height:calc(100dvh - 24px)!important;
        padding:8px!important;
        border:0!important;
        border-radius:var(--wayon-r-panel,24px)!important;
        background:transparent!important;
        box-shadow:none!important;
        overflow:visible!important;
        z-index:45!important;
        display:flex!important;
        flex-direction:column!important;
        align-items:center!important;
        gap:6px!important;
        user-select:none;
      }
      body.wayon-workbench .sidebar::before{
        content:'';
        position:absolute;
        inset:0;
        border-radius:var(--wayon-r-panel,24px);
        z-index:-1;
        pointer-events:none;
        background:linear-gradient(168deg,var(--apple-glass-rail-top) 0%,var(--apple-glass-rail-bot) 100%);
        backdrop-filter:blur(28px) saturate(210%);
        -webkit-backdrop-filter:blur(28px) saturate(210%);
        box-shadow:
          inset 0 1px .5px var(--apple-glass-rim-top),
          inset 1px 0 0 var(--apple-glass-rim-side),
          inset 0 -.5px 0 var(--apple-glass-rim-bot),
          0 10px 34px -8px var(--apple-glass-shadow),
          0 2px 6px var(--apple-glass-shadow-tight),
          0 0 0 .5px var(--apple-glass-hairline);
      }
      body.wayon-workbench .sidebar .nav-section{
        flex:1 1 auto!important;
        min-height:0!important;
        width:100%!important;
        overflow-y:auto!important;
        overflow-x:visible!important;
        scrollbar-width:none;
        padding:0!important;
      }
      body.wayon-workbench .sidebar .nav-section::-webkit-scrollbar{display:none}
      body.wayon-workbench #tabs{
        display:flex!important;
        flex-direction:column!important;
        align-items:center!important;
        gap:4px!important;
        width:100%!important;
        padding:0!important;
      }
      body.wayon-workbench #tabs button,
      body.wayon-workbench #tabs button.ux-labelled{
        width:60px!important;
        min-width:60px!important;
        height:52px!important;
        min-height:52px!important;
        padding:6px 2px!important;
        border:0!important;
        border-radius:16px!important;
        background:transparent!important;
        color:var(--muted)!important;
        display:flex!important;
        flex-direction:column!important;
        align-items:center!important;
        justify-content:center!important;
        gap:3px!important;
        box-shadow:none!important;
        transition:color .18s var(--apple-ease),background-color .18s var(--apple-ease),box-shadow .22s var(--apple-ease),transform .16s var(--apple-ease);
      }
      body.wayon-workbench #tabs button svg{width:20px!important;height:20px!important;stroke-width:1.78!important}
      body.wayon-workbench #tabs button .ux-label{font-size:10.5px!important;font-weight:500!important;margin-top:0!important;opacity:1!important}
      body.wayon-workbench #tabs button:hover{background:var(--apple-rail-hover)!important;color:var(--fg)!important}
      body.wayon-workbench #tabs button:active{transform:scale(.95)}
      body.wayon-workbench #tabs #nav-aircon,
      body.wayon-workbench #subtabs #tab-assigned,body.wayon-workbench #subtabs #tab-quiz{display:none!important}
      body.wayon-workbench:not([data-feedback-open]):not([data-library-open]):not([data-memo-open]):not([data-mocks-open]):not([data-ledger-open]):not([data-aircon-open]) #tabs button.on,
      body.wayon-workbench[data-feedback-open] #tabs #nav-feedback,
      body.wayon-workbench[data-library-open] #tabs #nav-library,
      body.wayon-workbench[data-memo-open] #tabs #nav-memo,
      body.wayon-workbench[data-mocks-open] #tabs #nav-mocks,
      body.wayon-workbench[data-aircon-open] #tabs #nav-notice{
        background:linear-gradient(180deg,var(--apple-lens-top) 0%,var(--apple-lens-bot) 100%)!important;
        color:var(--wayon-ink)!important;
        font-weight:600!important;
        box-shadow:
          inset 0 1px .5px var(--apple-lens-rim),
          inset 0 -.5px 0 var(--apple-glass-rim-bot),
          0 4px 14px -3px var(--apple-lens-glow),
          0 1px 2px var(--apple-glass-shadow-tight),
          0 0 0 .5px var(--apple-lens-hairline)!important;
      }
      body.wayon-workbench:not([data-feedback-open]):not([data-library-open]):not([data-memo-open]):not([data-mocks-open]):not([data-ledger-open]):not([data-aircon-open]) #tabs button.on .ux-label,
      body.wayon-workbench[data-feedback-open] #tabs #nav-feedback .ux-label,
      body.wayon-workbench[data-library-open] #tabs #nav-library .ux-label,
      body.wayon-workbench[data-memo-open] #tabs #nav-memo .ux-label,
      body.wayon-workbench[data-mocks-open] #tabs #nav-mocks .ux-label,
      body.wayon-workbench[data-aircon-open] #tabs #nav-notice .ux-label{font-weight:600!important}
      body.wayon-workbench[data-feedback-open] #tabs button:not(#nav-feedback),
      body.wayon-workbench[data-library-open] #tabs button:not(#nav-library),
      body.wayon-workbench[data-memo-open] #tabs button:not(#nav-memo),
      body.wayon-workbench[data-mocks-open] #tabs button:not(#nav-mocks),
      body.wayon-workbench[data-ledger-open] #tabs button:not(#nav-ledger),
      body.wayon-workbench[data-aircon-open] #tabs button:not(#nav-notice){
        background:transparent!important;
        color:var(--muted)!important;
        box-shadow:none!important;
      }
      body.wayon-workbench #tabs button .ux-badge,
      body.wayon-workbench #tabs #nav-feedback[data-todo]:after,
      body.wayon-workbench #tabs #nav-memo[data-todo]:after{
        top:3px!important;
        right:5px!important;
        background:var(--wayon-badge-bg,#c5221f)!important;
        color:#FFFFFF!important;
        box-shadow:0 0 0 1.5px var(--apple-surface);
      }
      body.wayon-workbench .sidebar-footer{
        position:static!important;
        left:auto!important;
        bottom:auto!important;
        margin-top:auto!important;
        width:100%!important;
        padding:10px 0 0!important;
        border-top:.5px solid var(--apple-hairline)!important;
        display:flex!important;
        flex-direction:column!important;
        align-items:center!important;
        gap:4px!important;
        z-index:auto!important;
      }
      body.wayon-workbench .sidebar #sync{
        width:36px!important;
        max-width:36px!important;
        height:28px!important;
        min-height:28px!important;
        border-radius:999px!important;
        display:grid!important;
        place-items:center!important;
        cursor:pointer!important;
        transition:background-color .16s var(--apple-ease);
      }
      body.wayon-workbench .sidebar #sync:hover{background:var(--apple-rail-hover)!important}
      body.wayon-workbench .sidebar #sync:before{
        width:7px!important;
        height:7px!important;
        box-shadow:0 0 0 3px var(--apple-seg-track);
      }
      body.wayon-workbench .sidebar #sync[data-connection='saved']:before{
        background:var(--apple-ok-dot)!important;
        box-shadow:0 0 0 3px var(--apple-ok-bg)!important;
      }
      body.wayon-workbench .sidebar #sync[data-connection='error']:before{
        background:var(--bad)!important;
        box-shadow:0 0 0 3px var(--apple-bad-bg)!important;
      }
      body.wayon-workbench .sidebar #nav-ledger,
      body.wayon-workbench .sidebar #nav-ledger.ux-labelled,
      body.wayon-workbench .sidebar #wayon-rules-btn,
      body.wayon-workbench .sidebar #wayon-rules-btn.ux-labelled,
      body.wayon-workbench .sidebar #account-settings>summary,
      body.wayon-workbench .sidebar #account-settings>summary.wayon-icon-control{
        width:60px!important;
        min-width:60px!important;
        height:44px!important;
        min-height:44px!important;
        padding:4px 2px!important;
        border:0!important;
        border-radius:14px!important;
        background:transparent!important;
        color:var(--muted)!important;
        display:flex!important;
        flex-direction:column!important;
        align-items:center!important;
        justify-content:center!important;
        gap:2px!important;
        box-shadow:none!important;
        cursor:pointer!important;
        transition:background-color .16s var(--apple-ease),color .16s var(--apple-ease),box-shadow .22s var(--apple-ease),transform .16s var(--apple-ease);
      }
      body.wayon-workbench .sidebar #nav-ledger:hover,
      body.wayon-workbench .sidebar #wayon-rules-btn:hover,
      body.wayon-workbench .sidebar #account-settings>summary:hover{
        background:var(--apple-rail-hover)!important;
        color:var(--fg)!important;
      }
      body.wayon-workbench .sidebar #nav-ledger:active{transform:scale(.95)}
      body.wayon-workbench[data-ledger-open]:not([data-ledger-space="private"]) .sidebar #nav-ledger,
      body.wayon-workbench[data-ledger-open]:not([data-ledger-space="private"]) .sidebar #nav-ledger.ux-labelled{
        background:linear-gradient(180deg,var(--apple-lens-top) 0%,var(--apple-lens-bot) 100%)!important;
        color:var(--wayon-ink)!important;
        font-weight:600!important;
        box-shadow:
          inset 0 1px .5px var(--apple-lens-rim),
          inset 0 -.5px 0 var(--apple-glass-rim-bot),
          0 4px 14px -3px var(--apple-lens-glow),
          0 1px 2px var(--apple-glass-shadow-tight),
          0 0 0 .5px var(--apple-lens-hairline)!important;
      }
      body.wayon-workbench[data-ledger-open]:not([data-ledger-space="private"]) .sidebar #nav-ledger .ux-label{font-weight:600!important}
      body.wayon-workbench .sidebar #nav-ledger svg,
      body.wayon-workbench .sidebar #wayon-rules-btn svg,
      body.wayon-workbench .sidebar #account-settings>summary svg{width:17px!important;height:17px!important;flex:none}
      body.wayon-workbench .sidebar #nav-ledger .ux-label,
      body.wayon-workbench .sidebar #wayon-rules-btn .ux-label,
      body.wayon-workbench .sidebar #account-settings>summary .ux-label{font-size:10px!important;font-weight:500!important;margin-top:0!important;opacity:1!important}
      body.wayon-workbench .sidebar #account-settings{width:60px!important;min-width:60px!important;padding:0!important;margin:0!important}
      body.wayon-workbench .sidebar #account-settings[open]{
        position:fixed!important;
        left:98px!important;
        bottom:16px!important;
        width:min(400px,calc(100vw - 118px))!important;
        padding:18px!important;
        z-index:100!important;
        border:0!important;
        border-radius:var(--wayon-r-panel,24px)!important;
        background:var(--apple-surface)!important;
        box-shadow:0 24px 64px -12px rgba(0,0,0,.28),0 0 0 .5px var(--apple-glass-hairline)!important;
      }
      body.wayon-workbench .sidebar #workflow-tools{flex-direction:column!important;align-items:center!important;gap:6px!important;margin:4px 0 0!important}
      body.wayon-workbench .sidebar #workflow-checks-panel{position:fixed!important;left:98px!important;bottom:80px!important;right:auto!important;top:auto!important;z-index:60!important}

      /* ---- Floating Liquid Glass Topbar & 60fps GPU-Shrinking Wayon Wordmark ---- */
      body.wayon-workbench .app-brand{
        position:fixed!important;
        top:10px!important;
        left:100px!important;
        right:0!important;
        height:54px!important;
        padding:0 clamp(20px,3vw,40px)!important;
        margin:0!important;
        border:0!important;
        border-radius:0!important;
        background:transparent!important;
        box-shadow:none!important;
        overflow:visible!important;
        display:flex!important;
        align-items:flex-start!important;
        justify-content:flex-start!important;
        pointer-events:none!important;
        z-index:40!important;
      }
      body.wayon-workbench .app-brand::before{
        content:'';
        position:fixed;
        top:0;
        left:100px;
        right:0;
        height:22px;
        background:linear-gradient(180deg,var(--apple-canvas) 0%,var(--apple-canvas) 50%,transparent 100%);
        opacity:var(--apple-scroll-p,0);
        pointer-events:none;
        z-index:0;
        will-change:opacity;
      }
      body.wayon-workbench .app-brand::after{
        content:'';
        position:absolute;
        top:0;
        bottom:0;
        left:clamp(8px,1.8vw,24px);
        right:clamp(8px,1.8vw,24px);
        border-radius:var(--wayon-r-bar,26px);
        background:linear-gradient(180deg,var(--apple-glass-bar-top) 0%,var(--apple-glass-bar-bot) 100%);
        backdrop-filter:blur(28px) saturate(210%);
        -webkit-backdrop-filter:blur(28px) saturate(210%);
        box-shadow:
          inset 0 1px .5px var(--apple-glass-rim-top),
          inset 0 -.5px 0 var(--apple-glass-rim-bot),
          0 12px 32px -10px var(--apple-glass-shadow),
          0 2px 6px var(--apple-glass-shadow-tight),
          0 0 0 .5px var(--apple-glass-hairline);
        opacity:var(--apple-scroll-p,0);
        transform:translate3d(0,calc(-4px * (1 - var(--apple-scroll-p,0))),0) scale(calc(.985 + .015 * var(--apple-scroll-p,0)));
        pointer-events:none;
        z-index:1;
        will-change:transform,opacity;
      }
      body.wayon-workbench .app-brand .brand-title{
        position:relative!important;
        z-index:2!important;
        font-size:56px!important;
        line-height:1!important;
        padding:0!important;
        margin:0!important;
        pointer-events:auto!important;
        transform-origin:0 0!important;
        transform:translate3d(calc(4px * var(--apple-scroll-p,0)),calc(8px + 5px * var(--apple-scroll-p,0)),0) scale(calc(1 - .55 * var(--apple-scroll-p,0)));
        will-change:transform;
      }
      body.wayon-workbench .ux-topbar-crumb{
        position:absolute;
        left:calc(clamp(20px,3vw,40px) + 74px);
        top:0;
        height:54px;
        display:inline-flex;
        align-items:center;
        gap:7px;
        z-index:2;
        font-size:13.5px;
        font-weight:600;
        letter-spacing:-.015em;
        color:var(--fg);
        opacity:max(0,calc((var(--apple-scroll-p,0) - .5) / .5));
        transform:translate3d(calc(-6px * (1 - var(--apple-scroll-p,0))),0,0);
        pointer-events:none;
        user-select:none;
        white-space:nowrap;
        will-change:transform,opacity;
      }
      body.wayon-workbench .ux-topbar-crumb-sep{color:var(--muted);font-weight:400;opacity:.65}
      /* Driven strictly by real scrollY (--apple-scroll-p) so zero-overflow views like 备忘 never collapse .brand-title to scale(.45) */
      @media(prefers-reduced-motion:reduce){
        body.wayon-workbench .app-brand .brand-title{transform:translate3d(0,8px,0) scale(1)}
        body.wayon-workbench .app-brand::before,
        body.wayon-workbench .app-brand::after,
        body.wayon-workbench .ux-topbar-crumb{opacity:0;transform:none}
        html[data-scrolled="true"] body.wayon-workbench .app-brand .brand-title{transform:translate3d(4px,13px,0) scale(.45)}
        html[data-scrolled="true"] body.wayon-workbench .app-brand::before,
        html[data-scrolled="true"] body.wayon-workbench .app-brand::after,
        html[data-scrolled="true"] body.wayon-workbench .ux-topbar-crumb{opacity:1;transform:none}
      }
      /* Classroom view docks topbar compact immediately for maximum calendar height (only when classroom itself is active, not overlays) */
      body.wayon-workbench[data-mode="classroom"]:not([data-mocks-open]):not([data-feedback-open]):not([data-library-open]):not([data-memo-open]):not([data-ledger-open]):not([data-aircon-open]):has(#classroom-frame) .app-brand .brand-title{
        animation:none!important;
        transform:translate3d(4px,13px,0) scale(.45)!important;
      }
      body.wayon-workbench[data-mode="classroom"]:not([data-mocks-open]):not([data-feedback-open]):not([data-library-open]):not([data-memo-open]):not([data-ledger-open]):not([data-aircon-open]):has(#classroom-frame) .app-brand::before,
      body.wayon-workbench[data-mode="classroom"]:not([data-mocks-open]):not([data-feedback-open]):not([data-library-open]):not([data-memo-open]):not([data-ledger-open]):not([data-aircon-open]):has(#classroom-frame) .app-brand::after,
      body.wayon-workbench[data-mode="classroom"]:not([data-mocks-open]):not([data-feedback-open]):not([data-library-open]):not([data-memo-open]):not([data-ledger-open]):not([data-aircon-open]):has(#classroom-frame) .ux-topbar-crumb{
        animation:none!important;
        opacity:1!important;
        transform:none!important;
      }
      body.wayon-workbench .main-content{
        padding:92px clamp(20px,3vw,40px) 64px!important;
        width:100%!important;
        max-width:none!important;
      }
      body.wayon-workbench[data-mode="classroom"]:not([data-mocks-open]):not([data-feedback-open]):not([data-library-open]):not([data-memo-open]):not([data-ledger-open]):not([data-aircon-open]):has(#classroom-frame) .main-content{
        padding:70px clamp(16px,2.4vw,32px) 16px!important;
      }
      body.wayon-workbench[data-mocks-open] .main-content{
        padding:88px clamp(20px,3vw,40px) 28px!important;
      }
    }

    /* ---- Mobile & Tablet < 1024px (zero horizontal overflow at 390px) ---- */
    @media(max-width:1023px){
      body.wayon-workbench .app-layout{display:block!important;padding-inline-start:0!important}
      body.wayon-workbench .app-brand{
        position:static!important;
        height:auto!important;
        padding:10px 16px 4px!important;
        margin:0!important;
        border:0!important;
        border-radius:0!important;
        background:transparent!important;
        box-shadow:none!important;
        overflow:visible!important;
      }
      body.wayon-workbench .app-brand::before,
      body.wayon-workbench .app-brand::after,
      body.wayon-workbench .ux-topbar-crumb{display:none!important}
      body.wayon-workbench .app-brand .brand-title{
        font-size:38px!important;
        line-height:1!important;
        padding:0!important;
        margin:0!important;
        transform:none!important;
        animation:none!important;
      }
      body.wayon-workbench .sidebar{
        position:sticky!important;
        top:0!important;
        z-index:45!important;
        width:100%!important;
        height:auto!important;
        border:0!important;
        border-bottom:.5px solid var(--apple-hairline)!important;
        border-radius:0!important;
        background:transparent!important;
        box-shadow:none!important;
        padding:6px 10px!important;
        overflow:visible!important;
      }
      body.wayon-workbench .sidebar::before{
        content:'';
        position:absolute;
        inset:0;
        z-index:-1;
        pointer-events:none;
        background:linear-gradient(180deg,var(--apple-glass-bar-top) 0%,var(--apple-glass-bar-bot) 100%);
        backdrop-filter:blur(24px) saturate(200%);
        -webkit-backdrop-filter:blur(24px) saturate(200%);
      }
      body.wayon-workbench:not([data-feedback-open]):not([data-library-open]):not([data-memo-open]):not([data-mocks-open]):not([data-ledger-open]):not([data-aircon-open]) #tabs button.on,
      body.wayon-workbench[data-feedback-open] #tabs #nav-feedback,
      body.wayon-workbench[data-library-open] #tabs #nav-library,
      body.wayon-workbench[data-memo-open] #tabs #nav-memo,
      body.wayon-workbench[data-mocks-open] #tabs #nav-mocks,
      body.wayon-workbench[data-aircon-open] #tabs #nav-notice{
        background:var(--wayon-brand-soft)!important;
        color:var(--wayon-brand)!important;
        border-radius:var(--wayon-r-nav)!important;
      }
      body.wayon-workbench[data-feedback-open] #tabs button:not(#nav-feedback),
      body.wayon-workbench[data-library-open] #tabs button:not(#nav-library),
      body.wayon-workbench[data-memo-open] #tabs button:not(#nav-memo),
      body.wayon-workbench[data-mocks-open] #tabs button:not(#nav-mocks),
      body.wayon-workbench[data-ledger-open] #tabs button:not(#nav-ledger),
      body.wayon-workbench[data-aircon-open] #tabs button:not(#nav-notice){
        background:transparent!important;
        color:var(--muted)!important;
      }
      body.wayon-workbench .sidebar #nav-ledger,
      body.wayon-workbench .sidebar #wayon-rules-btn,
      body.wayon-workbench .sidebar #account-settings>summary{
        border:0!important;
        background:transparent!important;
        color:var(--muted)!important;
        border-radius:var(--wayon-r-nav)!important;
      }
      body.wayon-workbench[data-ledger-open]:not([data-ledger-space="private"]) .sidebar #nav-ledger{
        background:var(--wayon-brand-soft)!important;
        color:var(--wayon-ink)!important;
        border-radius:var(--wayon-r-nav)!important;
      }
      body.wayon-workbench .sidebar #nav-ledger svg{width:18px!important;height:18px!important;flex:none}
      body.wayon-workbench .sidebar #account-settings>summary .ux-label{display:block;font-size:10px;margin-top:2px;opacity:.85}
      body.wayon-workbench .sidebar #account-settings>summary{display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;height:48px!important;min-height:48px!important}
      body.wayon-workbench .main-content{padding:12px 14px 40px!important}
    }

    /* ---- Apple Sliding Segmented Control (#subtabs: 安排 / 完成 / 抽背 / 待催) ---- */
    body.wayon-workbench #subtabs.view-switch{
      display:inline-flex!important;
      align-items:center!important;
      height:36px!important;
      min-height:36px!important;
      gap:2px!important;
      padding:3px!important;
      border-radius:999px!important;
      background:var(--apple-seg-track)!important;
      box-shadow:inset 0 .5px 1.5px var(--apple-seg-track-inset),inset 0 -.5px 0 var(--apple-seg-track-lip)!important;
      border:0!important;
      box-sizing:border-box!important;
    }
    body.wayon-workbench #subtabs button,
    body.wayon-workbench #subtabs button.ux-labelled{
      height:30px!important;
      min-height:30px!important;
      padding:0 14px!important;
      border:0!important;
      border-radius:999px!important;
      background:transparent!important;
      color:var(--muted)!important;
      font-size:13px!important;
      font-weight:500!important;
      letter-spacing:-.01em!important;
      box-shadow:none!important;
      transition:color .18s var(--apple-ease),background-color .18s var(--apple-ease),box-shadow .22s var(--apple-ease);
    }
    body.wayon-workbench #subtabs button.ux-labelled>span[aria-hidden]:not(.ux-badge){display:none!important}
    body.wayon-workbench #subtabs button:hover{color:var(--fg)!important}
    body.wayon-workbench #subtabs button.on{
      background:linear-gradient(180deg,var(--apple-seg-thumb-top) 0%,var(--apple-seg-thumb-bot) 100%)!important;
      color:var(--fg)!important;
      font-weight:600!important;
      box-shadow:inset 0 1px .5px var(--apple-seg-thumb-rim),0 2px 8px -1px var(--apple-seg-thumb-shadow),0 .5px 1.5px var(--apple-glass-shadow-tight)!important;
    }
    body.wayon-workbench #subtabs .ux-badge{
      min-width:17px!important;
      height:17px!important;
      line-height:17px!important;
      padding:0 5px!important;
      border-radius:999px!important;
      font-size:10.5px!important;
      margin-left:2px!important;
    }
    @media(max-width:739px){
      body.wayon-workbench #subtabs.view-switch{display:flex!important;width:100%!important;height:38px!important;min-height:38px!important}
      body.wayon-workbench #subtabs button.ux-labelled{flex:1 1 0!important;justify-content:center!important;padding:0 4px!important;height:32px!important;min-height:32px!important}
    }

    /* ---- Apple Cupertino Controls & Borderless Soft-Shadow Cards Across All Views ---- */
    body.wayon-workbench #days{
      position:relative!important;
      display:inline-flex!important;
      flex-direction:row!important;
      flex-wrap:nowrap!important;
      align-items:center!important;
      gap:0!important;
      padding:0!important;
      overflow:visible!important;
    }
    body.wayon-workbench #day-picker,
    body.wayon-workbench #aircon-day-picker{
      display:inline-flex!important;
      align-items:center!important;
      field-sizing:content!important;
      width:auto!important;
      min-width:0!important;
      max-inline-size:220px!important;
      align-self:center!important;
      white-space:nowrap!important;
      overflow:hidden!important;
      text-overflow:ellipsis!important;
      height:36px!important;
      min-height:36px!important;
      line-height:36px!important;
      vertical-align:middle!important;
      border:0!important;
      border-radius:999px!important;
      appearance:none!important;
      -webkit-appearance:none!important;
      -moz-appearance:none!important;
      background-color:var(--apple-surface)!important;
      background-image:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%236e6e73%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Crect%20x%3D%223%22%20y%3D%224%22%20width%3D%2218%22%20height%3D%2218%22%20rx%3D%222%22%20ry%3D%222%22%2F%3E%3Cline%20x1%3D%2216%22%20y1%3D%222%22%20x2%3D%2216%22%20y2%3D%226%22%2F%3E%3Cline%20x1%3D%228%22%20y1%3D%222%22%20x2%3D%228%22%20y2%3D%226%22%2F%3E%3Cline%20x1%3D%223%22%20y1%3D%2210%22%20x2%3D%2221%22%20y2%3D%2210%22%2F%3E%3C%2Fsvg%3E"),url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%236e6e73%22%20stroke-width%3D%222.5%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpolyline%20points%3D%226%209%2012%2015%2018%209%22%2F%3E%3C%2Fsvg%3E")!important;
      background-position:left 10px center,right 10px center!important;
      background-repeat:no-repeat!important;
      background-size:15px 15px,11px 11px!important;
      box-shadow:inset 0 1px 0 var(--apple-card-rim),0 1px 3px var(--apple-glass-shadow-tight),0 0 0 .5px var(--apple-input-ring)!important;
      padding:0 28px 0 34px!important;
      font-size:13.5px!important;
      font-weight:500!important;
      color:var(--fg)!important;
    }
    body.wayon-workbench #day-picker option,
    body.wayon-workbench #aircon-day-picker option{line-height:1.4}
    body.wayon-workbench #days:has(>.home-btn:not([hidden])) #day-picker{
      background-image:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%236e6e73%22%20stroke-width%3D%222.5%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpolyline%20points%3D%226%209%2012%2015%2018%209%22%2F%3E%3C%2Fsvg%3E")!important;
      background-position:right 10px center!important;
      background-repeat:no-repeat!important;
      background-size:11px 11px!important;
      padding-left:36px!important;
    }
    body.wayon-workbench #day-picker::picker-icon,
    body.wayon-workbench #aircon-day-picker::picker-icon{display:none!important;content:none!important}
    body.wayon-workbench #day-picker:focus,
    body.wayon-workbench #aircon-day-picker:focus{
      outline:none!important;
      box-shadow:0 0 0 2.5px var(--wayon-brand-soft,rgba(24,24,27,.1)),0 0 0 1px var(--wayon-brand-ring,rgba(24,24,27,.22))!important;
    }
    body.wayon-workbench #days .home-btn,
    body.wayon-workbench #days .home-btn.wayon-icon-control{
      position:absolute!important;
      left:4px!important;
      top:50%!important;
      transform:translateY(-50%)!important;
      z-index:2!important;
      width:28px!important;
      min-width:28px!important;
      height:28px!important;
      min-height:28px!important;
      padding:0!important;
      margin:0!important;
      border:0!important;
      border-radius:999px!important;
      background:var(--wayon-btn-surface)!important;
      color:var(--fg)!important;
      box-shadow:none!important;
      display:inline-flex!important;
      align-items:center!important;
      justify-content:center!important;
      cursor:pointer!important;
      transition:background-color .16s var(--apple-ease),color .16s var(--apple-ease),transform .12s var(--apple-ease)!important;
    }
    body.wayon-workbench #days .home-btn[hidden]{display:none!important}
    body.wayon-workbench #days .home-btn svg{width:14px!important;height:14px!important;stroke-width:2!important}
    body.wayon-workbench #days .home-btn:hover{
      background:var(--wayon-brand-cta)!important;
      color:var(--wayon-brand-cta-fg)!important;
      border-color:transparent!important;
    }
    body.wayon-workbench #days .home-btn:active{transform:translateY(-50%) scale(.93)!important}
    body.wayon-workbench .schedule-refresh-btn .schedule-refresh-label{display:none!important}
    body.wayon-workbench .schedule-refresh-btn{
      width:36px!important;
      min-width:36px!important;
      height:36px!important;
      min-height:36px!important;
      padding:0!important;
      gap:0!important;
      border:0!important;
      border-radius:999px!important;
      background:var(--apple-surface)!important;
      color:var(--muted)!important;
      box-shadow:inset 0 1px 0 var(--apple-card-rim),0 1px 3px var(--apple-glass-shadow-tight),0 0 0 .5px var(--apple-input-ring)!important;
    }
    body.wayon-workbench .schedule-refresh-btn:hover:not(:disabled){
      background:var(--wayon-btn-hover)!important;
      color:var(--fg)!important;
      box-shadow:inset 0 0 0 1px var(--wayon-brand-ring)!important;
    }
    body.wayon-workbench #study-add,
    body.wayon-workbench #study-add.wayon-icon-control{
      width:36px!important;
      min-width:36px!important;
      height:36px!important;
      min-height:36px!important;
      padding:0!important;
      border:0!important;
      border-radius:999px!important;
      display:inline-flex!important;
      align-items:center!important;
      justify-content:center!important;
      font-weight:500!important;
      background:var(--apple-surface)!important;
      color:var(--fg)!important;
      box-shadow:inset 0 1px 0 var(--apple-card-rim),0 1px 3px var(--apple-glass-shadow-tight),0 0 0 .5px var(--apple-input-ring)!important;
      transition:color .16s var(--apple-ease),background-color .16s var(--apple-ease),box-shadow .16s var(--apple-ease)!important;
    }
    body.wayon-workbench #study-add>span[aria-hidden]{display:inline-flex!important;align-items:center!important;justify-content:center!important;width:17px!important;height:17px!important;line-height:0!important;flex:none!important}
    body.wayon-workbench #study-add svg{display:block!important;width:17px!important;height:17px!important;stroke-width:1.9!important;flex:none!important;pointer-events:none!important}
    body.wayon-workbench #study-add svg path{stroke-width:1.9!important}
    body.wayon-workbench #study-add:hover{background:var(--wayon-btn-hover)!important;color:var(--fg)!important}
    body.wayon-workbench .workflow-icon{
      width:36px!important;
      height:36px!important;
      border:0!important;
      border-radius:999px!important;
      background:var(--apple-surface)!important;
      color:var(--muted)!important;
      box-shadow:inset 0 1px 0 var(--apple-card-rim),0 1px 3px var(--apple-glass-shadow-tight),0 0 0 .5px var(--apple-input-ring)!important;
      transition:color .16s var(--apple-ease),background-color .16s var(--apple-ease),box-shadow .16s var(--apple-ease);
    }
    body.wayon-workbench .workflow-icon:hover:not(:disabled),
    body.wayon-workbench #workflow-checks[open]>summary{
      color:var(--fg)!important;
      background:var(--wayon-btn-hover)!important;
      box-shadow:inset 0 0 0 1px var(--wayon-brand-ring)!important;
    }
    body.wayon-workbench #workflow-checks-panel{
      border:0!important;
      border-radius:var(--wayon-r-panel,24px)!important;
      background:linear-gradient(168deg,var(--apple-glass-bar-top) 0%,var(--apple-glass-bar-bot) 100%)!important;
      backdrop-filter:blur(28px) saturate(200%)!important;
      -webkit-backdrop-filter:blur(28px) saturate(200%)!important;
      box-shadow:inset 0 1px .5px var(--apple-glass-rim-top),0 18px 44px -10px var(--apple-glass-shadow),0 0 0 .5px var(--apple-glass-hairline)!important;
    }
    /* Notice page topbar: keep only single schedule-refresh button + date selector; hide redundant circle buttons while preserving status popover when refresh runs */
    body.wayon-workbench[data-mode="notice"] #workflow-checks:not([open]),
    body.wayon-workbench[data-mode="notice"] #workflow-checks>summary,
    body.wayon-workbench[data-mode="notice"] #workflow-guide-open,
    body.wayon-workbench[data-mode="notice"] #completion-refresh{display:none!important}
    body.wayon-workbench[data-mode="notice"] #workflow-checks[open]{position:absolute!important;inset:0!important;pointer-events:none!important}
    body.wayon-workbench[data-mode="notice"] #workflow-checks[open]>#workflow-checks-panel{pointer-events:auto!important}
    body.wayon-workbench #list .item:not(.folded),
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed),
    body.wayon-workbench .ux-aircon,
    body.wayon-workbench #aircon-panel .aircon-card:not(.folded),
    body.wayon-workbench #aircon-panel .aircon-empty,
    body.wayon-workbench #memo-panel .memo-add,
    body.wayon-workbench #memo-panel .memo-list,
    body.wayon-workbench #memo-panel .memo-empty{
      border:0!important;
      border-radius:var(--wayon-r-panel,24px)!important;
      background:var(--apple-surface)!important;
      box-shadow:var(--shadow-card)!important;
      transition:transform .28s var(--apple-ease-out),box-shadow .28s var(--apple-ease-out);
    }
    @media(hover:hover) and (prefers-reduced-motion:no-preference){
      body.wayon-workbench #list .item:not(.folded):hover,
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed):hover{
        transform:translateY(-2px);
        box-shadow:inset 0 1px 0 var(--apple-card-rim),0 14px 32px -10px var(--apple-card-hover-1),0 2px 6px var(--apple-card-hover-2),0 0 0 .5px var(--apple-card-ring)!important;
      }
    }
    body.wayon-workbench #list .item.folded,
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup.vq-collapsed,
    body.wayon-workbench #aircon-panel .aircon-card.folded{
      border:0!important;
      border-radius:var(--wayon-r-inner,14px)!important;
      background:var(--apple-folded-bg)!important;
      box-shadow:0 0 0 .5px var(--apple-card-ring)!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup.vq-collapsed{padding:9px 14px!important}
    body.wayon-workbench .head>.name{
      font-size:20px!important;
      font-weight:600!important;
      letter-spacing:-.022em!important;
      line-height:1.35!important;
    }
    body.wayon-workbench .copy{
      background:var(--wayon-brand-cta)!important;
      color:var(--wayon-brand-cta-fg)!important;
      border:0!important;
      border-radius:999px!important;
      box-shadow:0 2px 8px -2px rgba(15,23,42,.22)!important;
    }
    body.wayon-workbench .copy:hover{background:var(--wayon-brand-cta-hover)!important}
    body.wayon-workbench .item.copied .copy{
      background:var(--wayon-btn-surface)!important;
      color:var(--fg)!important;
      box-shadow:inset 0 0 0 1px var(--wayon-btn-ring)!important;
    }
    body.wayon-workbench .head .small{
      border-radius:12px!important;
      border:0!important;
      background:var(--apple-seg-track)!important;
      color:var(--fg-secondary)!important;
    }
    body.wayon-workbench .head .small:hover{background:var(--apple-rail-hover)!important;color:var(--fg)!important}
    body.wayon-workbench .state{
      border-radius:999px!important;
      padding:3px 10px!important;
      font-weight:500!important;
    }
    body.wayon-workbench pre{
      border:0!important;
      border-radius:var(--wayon-r-inner,14px)!important;
      background:var(--code-bg)!important;
      color:var(--fg)!important;
    }
    body.wayon-workbench .ux-chip{
      border-radius:999px!important;
      border:0!important;
      padding:3px 11px!important;
    }
    body.wayon-workbench .ux-aircon b,
    body.wayon-workbench .ux-aircon span:not(.ux-aircon-sep){cursor:pointer;transition:color .16s ease,opacity .16s ease}
    @media(hover:hover){
      body.wayon-workbench .ux-aircon b:hover,
      body.wayon-workbench .ux-aircon span:not(.ux-aircon-sep):hover{opacity:.72;text-decoration:underline;text-underline-offset:3px}
    }
    body.wayon-workbench .ux-aircon button{
      border:0!important;
      border-radius:999px!important;
      min-inline-size:34px!important;
      min-block-size:34px!important;
      width:34px!important;
      height:34px!important;
      padding:0!important;
      display:inline-flex!important;
      align-items:center!important;
      justify-content:center!important;
      background:var(--wayon-brand-cta)!important;
      color:var(--wayon-brand-cta-fg)!important;
      box-shadow:none!important;
    }
    body.wayon-workbench .ux-aircon button svg{width:15px!important;height:15px!important;pointer-events:none}
    body.wayon-workbench .ux-aircon button:focus-visible{outline:2px solid var(--wayon-ink)!important;outline-offset:2px!important}
    @media(hover:hover){
      body.wayon-workbench .ux-aircon button:hover{background:var(--wayon-brand-cta-hover)!important}
    }
    body.wayon-workbench .ux-aircon[data-copied]:not([data-multi]) button,
    body.wayon-workbench .ux-aircon-item[data-copied] button{
      background:var(--wayon-btn-surface)!important;
      color:var(--done,#248a3d)!important;
    }
    @media(hover:hover){
      body.wayon-workbench .ux-aircon[data-copied]:not([data-multi]) button:hover,
      body.wayon-workbench .ux-aircon-item[data-copied] button:hover{background:var(--wayon-btn-hover)!important}
    }
    body.wayon-workbench #aircon-panel #aircon-back{
      border:0!important;
      background:var(--apple-surface)!important;
      color:var(--fg)!important;
      box-shadow:inset 0 1px 0 var(--apple-card-rim),0 1px 3px var(--apple-glass-shadow-tight),0 0 0 .5px var(--apple-input-ring)!important;
    }
    @media(hover:hover){
      body.wayon-workbench #aircon-panel #aircon-back:hover{
        background:var(--wayon-btn-hover)!important;
        box-shadow:inset 0 0 0 1px var(--wayon-brand-ring)!important;
      }
    }
    /* Aircon full panel, study form, note icons, cloud login dialog & rules login CTA -> unified monochrome ink */
    body.wayon-workbench #aircon-panel .aircon-card:not(.folded),
    body.wayon-workbench #aircon-panel .aircon-empty{
      background:var(--wayon-panel-bg)!important;
      border:1px solid var(--wayon-panel-border)!important;
      border-radius:var(--wayon-r-card,18px)!important;
      box-shadow:var(--wayon-panel-shadow)!important;
    }
    body.wayon-workbench #aircon-panel .aircon-card:not(.folded){padding:22px 24px!important}
    body.wayon-workbench #aircon-panel .aircon-editor{
      background:var(--wayon-pre-bg)!important;
      border:1px solid var(--wayon-panel-border)!important;
      border-radius:var(--wayon-r-inner,12px)!important;
      color:var(--fg)!important;
      field-sizing:content!important;
      width:100%!important;
      height:auto!important;
      min-block-size:5lh!important;
      max-block-size:24lh!important;
    }
    body.wayon-workbench #aircon-panel .aircon-editor:focus{
      border-color:var(--wayon-brand-ring)!important;
      box-shadow:0 0 0 2.5px var(--wayon-brand-soft)!important;
    }
    body.wayon-workbench #aircon-panel .aircon-card .head>.name{
      font-family:var(--wayon-name-font)!important;
      font-size:21px!important;
      font-weight:700!important;
    }
    body.wayon-workbench #aircon-panel #aircon-copy,
    body.wayon-workbench #aircon-panel #aircon-copy.wayon-icon-control{
      width:36px!important;
      min-width:36px!important;
      height:36px!important;
      min-height:36px!important;
      padding:0!important;
      border-radius:999px!important;
    }
    body.wayon-workbench #aircon-panel #aircon-copy svg{width:15px!important;height:15px!important;stroke-width:1.75!important}
    body.wayon-workbench #aircon-panel #aircon-undo,
    body.wayon-workbench #aircon-panel #aircon-undo.wayon-icon-control,
    body.wayon-workbench #aircon-panel #aircon-reset{
      width:36px!important;
      min-width:36px!important;
      height:36px!important;
      min-height:36px!important;
      padding:0!important;
      border-radius:999px!important;
      background:var(--wayon-btn-surface)!important;
      color:var(--fg)!important;
      border:0!important;
    }
    body.wayon-workbench #aircon-panel #aircon-reset:not(.wayon-icon-btn){width:auto!important;padding:0 12px!important;font-size:12.5px!important;font-weight:500!important}
    body.wayon-workbench #aircon-panel #aircon-undo svg{width:15px!important;height:15px!important}
    body.wayon-workbench .main-content{width:100%!important;max-width:none!important}
    body.wayon-workbench .study-form,
    body.wayon-workbench #study-form.study-form{
      width:100%!important;
      max-width:none!important;
      align-self:start!important;
      height:auto!important;
      min-height:0!important;
      padding:20px 24px!important;
      background:var(--wayon-panel-bg)!important;
      border:1px solid var(--wayon-panel-border)!important;
      border-radius:var(--wayon-r-panel,24px)!important;
      box-shadow:var(--wayon-panel-shadow)!important;
    }
    body.wayon-workbench #study-form input,
    body.wayon-workbench #study-form textarea{
      border-radius:var(--wayon-r-inner,14px)!important;
      border:1px solid var(--wayon-panel-border)!important;
      background:var(--wayon-pre-bg)!important;
      color:var(--fg)!important;
    }
    body.wayon-workbench #study-form .study-actions button.copy,
    body.wayon-workbench #study-form .study-actions button.small{
      width:auto!important;
      min-width:0!important;
      height:36px!important;
      min-height:36px!important;
      padding:0 16px!important;
      gap:6px!important;
      border-radius:999px!important;
    }
    body.wayon-workbench #study-form .study-actions button svg{width:15px!important;height:15px!important}
    body.wayon-workbench #study-form .study-actions button.copy::after{content:'保存';font-size:13px;font-weight:600}
    body.wayon-workbench #study-form .study-actions button.small{
      background:var(--wayon-btn-surface)!important;
      color:var(--fg)!important;
      border:0!important;
    }
    body.wayon-workbench #study-form .study-actions button.small:hover{background:var(--wayon-btn-hover)!important}
    body.wayon-workbench #study-form .study-actions button.small::after{content:'取消';font-size:13px;font-weight:550}
    /* In-place homework editor inside the card box */
    body.wayon-workbench #list .item .task-editor{
      margin:0!important;
      padding:14px 16px 12px!important;
      border-radius:var(--wayon-r-inner,14px)!important;
      background:var(--wayon-pre-bg)!important;
      border:1px solid var(--wayon-brand-ring)!important;
      box-shadow:0 0 0 2.5px var(--wayon-brand-soft)!important;
      display:flex!important;
      flex-direction:column!important;
      gap:10px!important;
    }
    body.wayon-workbench #list .item .task-editor .editor-area{
      field-sizing:content!important;
      width:100%!important;
      height:auto!important;
      min-block-size:5lh!important;
      max-block-size:24lh!important;
      padding:0!important;
      margin:0!important;
      border:0!important;
      border-radius:0!important;
      background:transparent!important;
      color:var(--fg)!important;
      font:14.5px/1.75 var(--apple-sans)!important;
      resize:vertical!important;
      box-shadow:none!important;
    }
    body.wayon-workbench #list .item .task-editor .editor-area:focus{outline:none!important;box-shadow:none!important}
    body.wayon-workbench #list .item .task-editor button.small{
      width:34px!important;
      min-width:34px!important;
      height:34px!important;
      min-height:34px!important;
      padding:0!important;
      border-radius:999px!important;
      border:0!important;
      background:var(--wayon-btn-surface)!important;
      color:var(--fg-secondary)!important;
      box-shadow:none!important;
    }
    body.wayon-workbench #list .item .task-editor button.small:hover{
      background:var(--wayon-btn-hover)!important;
      color:var(--fg)!important;
    }
    body.wayon-workbench #list .item .task-editor button.small svg{width:15px!important;height:15px!important}
    body.wayon-workbench #list .item button.small[data-icon-action="Save"]{
      background:var(--wayon-brand-cta)!important;
      color:var(--wayon-brand-cta-fg)!important;
      border-color:transparent!important;
      border-radius:999px!important;
      width:34px!important;
      min-width:34px!important;
      height:34px!important;
      min-height:34px!important;
      padding:0!important;
      box-shadow:none!important;
    }
    body.wayon-workbench #list .item button.small[data-icon-action="Save"]:hover{background:var(--wayon-brand-cta-hover)!important}
    body.wayon-workbench .note-disclosure[open]>summary.wayon-icon-control{
      background:transparent!important;
      color:var(--fg)!important;
    }
    body.wayon-workbench .wayon-icon-control.has-note:after{background:var(--wayon-ink,#18181b)!important}
    body.wayon-workbench .cloud-panel .cloud-submit-btn,
    body.wayon-workbench .cloud-panel .cloud-btn-primary{
      background:var(--wayon-brand-cta)!important;
      color:var(--wayon-brand-cta-fg)!important;
      border-color:transparent!important;
      box-shadow:none!important;
    }
    body.wayon-workbench .cloud-panel .cloud-submit-btn:hover,
    body.wayon-workbench .cloud-panel .cloud-btn-primary:hover{
      background:var(--wayon-brand-cta-hover)!important;
    }
    body.wayon-workbench #wayon-rules-dialog .rules-studio .button.primary{
      border-color:transparent;
      box-shadow:none;
    }
    body.wayon-workbench .cloud-emblem:not([data-state="connected"]){
      background:var(--wayon-brand-soft)!important;
      color:var(--wayon-brand)!important;
      box-shadow:none!important;
    }
    body.wayon-workbench .cloud-panel .cloud-input:focus{
      box-shadow:0 0 0 2.5px var(--wayon-brand-soft),0 0 0 1px var(--wayon-brand-ring)!important;
    }
    body.wayon-workbench .ux-past{
      border:0!important;
      border-radius:var(--wayon-r-panel,24px)!important;
      background:var(--apple-folded-bg)!important;
      box-shadow:0 0 0 .5px var(--apple-card-ring)!important;
      padding:6px 14px!important;
    }
    body.wayon-workbench .memo-head h2,
    body.wayon-workbench .aircon-heading h2,
    body.wayon-workbench .fb-head h2{font-size:18px!important;font-weight:600!important;letter-spacing:-.02em!important}
    body.wayon-workbench #memo-panel .memo-add button{border-radius:999px!important}
    body.wayon-workbench #feedback-panel .fb-tabs,
    body.wayon-workbench #library-panel .fb-tabs{
      border:0!important;
      border-radius:999px!important;
      padding:3px!important;
      background:var(--apple-seg-track)!important;
      box-shadow:inset 0 .5px 1.5px var(--apple-seg-track-inset),inset 0 -.5px 0 var(--apple-seg-track-lip)!important;
    }
    body.wayon-workbench #feedback-panel .fb-tabs button,
    body.wayon-workbench #library-panel .fb-tabs button{border-radius:999px!important;min-height:32px!important}
    body.wayon-workbench #feedback-panel .fb-tabs button.on,
    body.wayon-workbench #library-panel .fb-tabs button.on{
      background:linear-gradient(180deg,var(--apple-seg-thumb-top) 0%,var(--apple-seg-thumb-bot) 100%)!important;
      box-shadow:inset 0 1px .5px var(--apple-seg-thumb-rim),0 2px 8px -1px var(--apple-seg-thumb-shadow)!important;
    }
    body.wayon-workbench #feedback-panel .fb-card:not(.fb-today-bar):not(.fb-topbar),
    body.wayon-workbench #feedback-panel .fb-collect,
    body.wayon-workbench #feedback-panel .fb-learner,
    body.wayon-workbench #feedback-panel .fb-lesson,
    body.wayon-workbench #library-panel .fb-card:not(.fb-today-bar):not(.fb-topbar),
    body.wayon-workbench #library-panel .fb-learner{
      border:0!important;
      border-radius:var(--wayon-r-card,18px)!important;
      background:var(--apple-surface)!important;
      box-shadow:var(--shadow-card)!important;
    }
    body.wayon-workbench #ledger-panel .ldg-card,
    body.wayon-workbench #ledger-panel .ldg-stats,
    body.wayon-workbench #ledger-panel .ldg-lock{
      border:0!important;
      border-radius:var(--wayon-r-panel,24px)!important;
      background:var(--apple-surface)!important;
      box-shadow:var(--shadow-card)!important;
    }
    body.wayon-workbench #feedback-panel .fb-card.fb-today-bar{
      border-radius:var(--wayon-r-bar,26px)!important;
      border:1px solid var(--wayon-panel-border)!important;
      background:var(--wayon-panel-bg)!important;
      box-shadow:var(--wayon-panel-shadow)!important;
    }
    body.wayon-workbench #ledger-panel .ldg-table-wrap,
    body.wayon-workbench .ux-assign-detail{
      border-radius:var(--wayon-r-inner,12px)!important;
    }
    body.wayon-workbench #feedback-panel .fb-btn,
    body.wayon-workbench #library-panel .fb-btn{border-radius:var(--wayon-r-pill,999px)!important}
    body.wayon-workbench #ux-student,
    body.wayon-workbench #workflow-guide,
    body.wayon-workbench .vx-box{
      border:0!important;
      border-radius:var(--wayon-r-panel,24px)!important;
      background:var(--apple-surface)!important;
      box-shadow:inset 0 1px .5px var(--apple-glass-rim-top),0 32px 72px -16px rgba(0,0,0,.32),0 0 0 .5px var(--apple-glass-hairline)!important;
    }
    body.wayon-workbench #ux-student::backdrop,
    body.wayon-workbench #workflow-guide::backdrop{
      background:rgba(0,0,0,.32)!important;
      backdrop-filter:blur(10px)!important;
      -webkit-backdrop-filter:blur(10px)!important;
    }
    body.wayon-workbench #wayon-rules-dialog[open]{
      border:0!important;
      border-radius:var(--wayon-r-panel,24px)!important;
      background:var(--apple-canvas)!important;
      box-shadow:inset 0 1px .5px var(--apple-glass-rim-top),0 32px 84px -16px rgba(0,0,0,.36),0 0 0 .5px var(--apple-glass-hairline)!important;
    }
    @media(max-width:760px){
      body.wayon-workbench #wayon-rules-dialog[open]{
        border-radius:0!important;
      }
    }
    body.wayon-workbench #tabs #nav-aircon,
    body.wayon-workbench #subtabs #tab-assigned,body.wayon-workbench #subtabs #tab-quiz{display:none!important}

    /* ---- 2026-11-22 Architectural White Panels, Unified Monochrome Ink Palette & Focus Workbench ---- */
    :root{
      --wayon-name-font:ui-serif,"New York","Songti SC","STSong","Noto Serif SC","Source Han Serif SC",Georgia,serif;
      --wayon-r-bar:26px;
      --wayon-r-panel:24px;
      --wayon-r-card:18px;
      --wayon-r-nav:16px;
      --wayon-r-inner:12px;
      --wayon-r-pill:999px;
      --wayon-icon-check:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%222.6%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22M5%2012.5l4.5%204.5L19%207.5%22%2F%3E%3C%2Fsvg%3E");
      --wayon-icon-play:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22black%22%3E%3Cpath%20d%3D%22M7.5%205.25a1.25%201.25%200%200%201%201.9-1.06l10.25%206.75a1.25%201.25%200%200%201%200%202.12L9.4%2019.81a1.25%201.25%200%200%201-1.9-1.06V5.25z%22%2F%3E%3C%2Fsvg%3E");
      --wayon-icon-x:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%222.5%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22M7%207l10%2010M17%207L7%2017%22%2F%3E%3C%2Fsvg%3E");
      --wayon-icon-check-all:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22M18%206L7%2017l-5-5%22%2F%3E%3Cpath%20d%3D%22M22%2010l-7.5%207.5L13%2016%22%2F%3E%3C%2Fsvg%3E");
      --wayon-icon-x-all:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.85%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2212%22%20r%3D%229%22%2F%3E%3Cpath%20d%3D%22M15%209l-6%206M9%209l6%206%22%2F%3E%3C%2Fsvg%3E");
      --wayon-icon-chev-r:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%222.2%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22M9%206l6%206-6%206%22%2F%3E%3C%2Fsvg%3E");
      --wayon-icon-chev-d:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%222.2%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22M6%209l6%206%206-6%22%2F%3E%3C%2Fsvg%3E");
      --wayon-icon-bell-off:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.9%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22M8.7%203A6%206%200%200%201%2018%208a21.3%2021.3%200%200%200%20.6%205%22%2F%3E%3Cpath%20d%20%3D%22M17%2017H3s3-2%203-9a4.67%204.67%200%200%201%20.3-1.7%22%2F%3E%3Cpath%20d%3D%22M10.3%2021a1.94%201.94%200%200%200%203.4%200%22%2F%3E%3Cpath%20d%3D%22M2%202l20%2020%22%2F%3E%3C%2Fsvg%3E");
      --wayon-canvas:#F2F3F6;
      --apple-canvas:#F2F3F6;
      --wayon-panel-bg:#FFFFFF;
      --wayon-subtab-active:#FFFFFF;
      --wayon-panel-border:rgba(15,23,42,.07);
      --wayon-panel-shadow:0 1px 2px rgba(15,23,42,.03),0 6px 20px -10px rgba(15,23,42,.06);
      --wayon-divider:#ECEEF2;
      --wayon-btn-surface:#F3F4F6;
      --wayon-btn-hover:#E8EAEE;
      --wayon-btn-ring:rgba(15,23,42,.06);
      --wayon-ring-idle:rgba(24,24,27,.24);
      --wayon-ring-bg:transparent;
      --wayon-brand:var(--wayon-ink,#18181B);
      --wayon-brand-cta:var(--wayon-ink,#18181B);
      --wayon-brand-cta-fg:var(--wayon-ink-fg,#FFFFFF);
      --wayon-brand-cta-hover:var(--wayon-ink-hover,#27272A);
      --wayon-brand-soft:#F2F3F6;
      --wayon-brand-ring:rgba(24,24,27,.16);
      --wayon-card-head-bg:transparent;
      --wayon-card-head-line:#ECEEF2;
      --wayon-pre-bg:#F8F9FB;
      --wayon-sage:#15803D;
      --wayon-sage-hover-fg:#FFFFFF;
      --wayon-sage-bg:#F8F9FB;
      --wayon-sage-pill:#F0FDF4;
      --wayon-sage-ring:rgba(15,23,42,.09);
      --wayon-card-head-copied:transparent;
      --wayon-card-head-copied-line:#ECEEF2;
      --wayon-urgent:#DC2626;
      --wayon-urgent-soft:#FEF2F2;
      --wayon-card-head-urgent:rgba(220,38,38,.055);
      --wayon-card-head-urgent-line:rgba(220,38,38,.22);
      --wayon-mark-done-bg:#15803D;
      --wayon-mark-fail-bg:#DC2626;
      --wayon-badge-bg:#C5221F;
      --wayon-online:#0369A1;
      --wayon-online-bar:#0284C7;
      --wayon-online-bg:#F0F9FF;
      --wayon-online-pill:#E0F2FE;
      --wayon-online-ring:rgba(2,132,199,.24);
    }
    @media(max-width:599px){
      :root{
        --wayon-r-panel:20px;
        --wayon-r-bar:20px;
        --wayon-r-card:16px;
        --wayon-r-nav:14px;
        --wayon-r-inner:12px;
      }
    }
    @media(prefers-color-scheme:dark){
      :root:not([data-theme="light"]){
        --wayon-canvas:#0B0C0E;
        --apple-canvas:#0B0C0E;
        --wayon-panel-bg:#16171A;
        --wayon-subtab-active:#27282D;
        --wayon-panel-border:rgba(255,255,255,.075);
        --wayon-panel-shadow:0 1px 3px rgba(0,0,0,.35),0 10px 28px -12px rgba(0,0,0,.5);
        --wayon-divider:rgba(255,255,255,.08);
        --wayon-btn-surface:rgba(255,255,255,.07);
        --wayon-btn-hover:rgba(255,255,255,.13);
        --wayon-btn-ring:rgba(255,255,255,.09);
        --wayon-ring-idle:rgba(255,255,255,.26);
        --wayon-ring-bg:transparent;
        --wayon-brand:var(--wayon-ink,#F5F5F7);
        --wayon-brand-cta:var(--wayon-ink,#F5F5F7);
        --wayon-brand-cta-fg:var(--wayon-ink-fg,#18181B);
        --wayon-brand-cta-hover:var(--wayon-ink-hover,#E5E5EA);
        --wayon-brand-soft:rgba(255,255,255,.08);
        --wayon-brand-ring:rgba(255,255,255,.18);
        --wayon-card-head-bg:transparent;
        --wayon-card-head-line:rgba(255,255,255,.08);
        --wayon-pre-bg:rgba(255,255,255,.035);
        --wayon-sage:#4ADE80;
        --wayon-sage-hover-fg:#0B0C0E;
        --wayon-sage-bg:rgba(255,255,255,.04);
        --wayon-sage-pill:rgba(74,222,128,.12);
        --wayon-sage-ring:rgba(255,255,255,.1);
        --wayon-card-head-copied:transparent;
        --wayon-card-head-copied-line:rgba(255,255,255,.08);
        --wayon-urgent:#F87171;
        --wayon-urgent-soft:rgba(248,113,113,.14);
        --wayon-card-head-urgent:rgba(248,113,113,.10);
        --wayon-card-head-urgent-line:rgba(248,113,113,.28);
        --wayon-mark-done-bg:#15803D;
        --wayon-mark-fail-bg:#DC2626;
        --wayon-badge-bg:#D92D20;
        --wayon-online:#38BDF8;
        --wayon-online-bar:#38BDF8;
        --wayon-online-bg:rgba(56,189,248,.09);
        --wayon-online-pill:rgba(56,189,248,.16);
        --wayon-online-ring:rgba(56,189,248,.3);
      }
    }
    :root[data-theme="dark"]{
      --wayon-canvas:#0B0C0E;
      --apple-canvas:#0B0C0E;
      --wayon-panel-bg:#16171A;
      --wayon-subtab-active:#27282D;
      --wayon-panel-border:rgba(255,255,255,.075);
      --wayon-panel-shadow:0 1px 3px rgba(0,0,0,.35),0 10px 28px -12px rgba(0,0,0,.5);
      --wayon-divider:rgba(255,255,255,.08);
      --wayon-btn-surface:rgba(255,255,255,.07);
      --wayon-btn-hover:rgba(255,255,255,.13);
      --wayon-btn-ring:rgba(255,255,255,.09);
      --wayon-ring-idle:rgba(255,255,255,.26);
      --wayon-ring-bg:transparent;
      --wayon-brand:var(--wayon-ink,#F5F5F7);
      --wayon-brand-cta:var(--wayon-ink,#F5F5F7);
      --wayon-brand-cta-fg:var(--wayon-ink-fg,#18181B);
      --wayon-brand-cta-hover:var(--wayon-ink-hover,#E5E5EA);
      --wayon-brand-soft:rgba(255,255,255,.08);
      --wayon-brand-ring:rgba(255,255,255,.18);
      --wayon-card-head-bg:transparent;
      --wayon-card-head-line:rgba(255,255,255,.08);
      --wayon-pre-bg:rgba(255,255,255,.035);
      --wayon-sage:#4ADE80;
      --wayon-sage-hover-fg:#0B0C0E;
      --wayon-sage-bg:rgba(255,255,255,.04);
      --wayon-sage-pill:rgba(74,222,128,.12);
      --wayon-sage-ring:rgba(255,255,255,.1);
      --wayon-card-head-copied:transparent;
      --wayon-card-head-copied-line:rgba(255,255,255,.08);
      --wayon-urgent:#F87171;
      --wayon-urgent-soft:rgba(248,113,113,.14);
      --wayon-card-head-urgent:rgba(248,113,113,.10);
      --wayon-card-head-urgent-line:rgba(248,113,113,.28);
      --wayon-mark-done-bg:#15803D;
      --wayon-mark-fail-bg:#DC2626;
      --wayon-badge-bg:#D92D20;
      --wayon-online:#38BDF8;
      --wayon-online-bar:#38BDF8;
      --wayon-online-bg:rgba(56,189,248,.09);
      --wayon-online-pill:rgba(56,189,248,.16);
      --wayon-online-ring:rgba(56,189,248,.3);
    }
    :root[data-theme="light"]{
      --wayon-canvas:#F2F3F6;
      --apple-canvas:#F2F3F6;
      --wayon-panel-bg:#FFFFFF;
      --wayon-subtab-active:#FFFFFF;
      --wayon-brand:var(--wayon-ink,#18181B);
      --wayon-brand-cta:var(--wayon-ink,#18181B);
      --wayon-brand-cta-fg:var(--wayon-ink-fg,#FFFFFF);
      --wayon-brand-cta-hover:var(--wayon-ink-hover,#27272A);
      --wayon-card-head-urgent:rgba(220,38,38,.055);
      --wayon-card-head-urgent-line:rgba(220,38,38,.22);
      --wayon-mark-done-bg:#15803D;
      --wayon-mark-fail-bg:#DC2626;
      --wayon-badge-bg:#C5221F;
      --wayon-online:#0369A1;
      --wayon-online-bar:#0284C7;
      --wayon-online-bg:#F0F9FF;
      --wayon-online-pill:#E0F2FE;
      --wayon-online-ring:rgba(2,132,199,.24);
    }

    /* Instant zero-flash Light <-> Dark theme transitions */
    html[data-ux-theme-switching],
    html[data-ux-theme-switching] *,
    html[data-ux-theme-switching] *::before,
    html[data-ux-theme-switching] *::after{transition:none!important}

    /* Unified cool-gray canvas + crisp pure-white panels across sidebar & top toolbar */
    body.wayon-workbench{background:var(--wayon-canvas)!important}
    body.wayon-workbench .sidebar{
      background:var(--wayon-panel-bg)!important;
      border:1px solid var(--wayon-panel-border)!important;
      box-shadow:var(--wayon-panel-shadow)!important;
    }
    /* Prevent closed #account-settings children (DETAILS.cloud-panel) from protruding past the right viewport edge */
    body.wayon-workbench #account-settings:not([open])>:not(summary){display:none!important}
    /* Unified 9-button navigation geometry across desktop sidebar AND mobile/tablet top bar (0px vertical drift) */
    body.wayon-workbench .sidebar #tabs button,
    body.wayon-workbench .sidebar #tabs button.ux-labelled,
    body.wayon-workbench .sidebar #nav-ledger,
    body.wayon-workbench .sidebar #nav-ledger.ux-labelled,
    body.wayon-workbench .sidebar #wayon-rules-btn,
    body.wayon-workbench .sidebar #wayon-rules-btn.ux-labelled,
    body.wayon-workbench .sidebar #account-settings>summary,
    body.wayon-workbench .sidebar #account-settings>summary.wayon-icon-control{
      display:flex!important;
      flex-direction:column!important;
      align-items:center!important;
      justify-content:center!important;
      gap:3px!important;
      padding:4px 2px!important;
      margin:0!important;
      border:0!important;
      border-radius:var(--wayon-r-nav)!important;
      box-sizing:border-box!important;
      line-height:1!important;
      height:48px!important;
      min-height:48px!important;
      background:transparent!important;
      color:var(--muted)!important;
      box-shadow:none!important;
      cursor:pointer!important;
      text-decoration:none!important;
      transition:background-color .16s var(--apple-ease),color .16s var(--apple-ease),transform .14s var(--apple-ease)!important;
    }
    body.wayon-workbench .sidebar #tabs button:has(svg)::before{display:none!important}
    body.wayon-workbench .sidebar #tabs button>span[aria-hidden]:not(.ux-badge),
    body.wayon-workbench .sidebar #nav-ledger>span[aria-hidden]:not(.ux-badge),
    body.wayon-workbench .sidebar #wayon-rules-btn>span[aria-hidden]:not(.ux-badge),
    body.wayon-workbench .sidebar #account-settings>summary>span[aria-hidden]:not(.ux-badge){
      display:inline-flex!important;
      align-items:center!important;
      justify-content:center!important;
      width:20px!important;
      height:20px!important;
      flex:none!important;
      line-height:0!important;
      margin:0!important;
      padding:0!important;
    }
    body.wayon-workbench .sidebar #tabs button svg,
    body.wayon-workbench .sidebar #nav-ledger svg,
    body.wayon-workbench .sidebar #wayon-rules-btn svg,
    body.wayon-workbench .sidebar #account-settings>summary svg{
      display:block!important;
      width:20px!important;
      height:20px!important;
      flex:none!important;
      stroke-width:1.78!important;
      margin:0!important;
    }
    body.wayon-workbench .sidebar #tabs button .ux-label,
    body.wayon-workbench .sidebar #nav-ledger .ux-label,
    body.wayon-workbench .sidebar #wayon-rules-btn .ux-label,
    body.wayon-workbench .sidebar #account-settings>summary .ux-label{
      display:block!important;
      font-size:10.5px!important;
      line-height:12px!important;
      height:12px!important;
      margin:0!important;
      padding:0!important;
      opacity:1!important;
      font-weight:500!important;
      letter-spacing:0!important;
      white-space:nowrap!important;
    }
    @media(hover:hover){
      body.wayon-workbench .sidebar #tabs button:hover,
      body.wayon-workbench .sidebar #nav-ledger:hover,
      body.wayon-workbench .sidebar #wayon-rules-btn:hover,
      body.wayon-workbench .sidebar #account-settings>summary:hover{
        background:var(--apple-rail-hover)!important;
        color:var(--fg)!important;
      }
    }
    @media(min-width:1024px){
      body.wayon-workbench .sidebar #tabs button,
      body.wayon-workbench .sidebar #tabs button.ux-labelled,
      body.wayon-workbench .sidebar #nav-ledger,
      body.wayon-workbench .sidebar #nav-ledger.ux-labelled,
      body.wayon-workbench .sidebar #wayon-rules-btn,
      body.wayon-workbench .sidebar #wayon-rules-btn.ux-labelled,
      body.wayon-workbench .sidebar #account-settings>summary,
      body.wayon-workbench .sidebar #account-settings>summary.wayon-icon-control{
        width:60px!important;
        min-width:60px!important;
        height:48px!important;
        min-height:48px!important;
      }
      body.wayon-workbench .sidebar #account-settings:not([open]){
        width:60px!important;
        min-width:60px!important;
        height:48px!important;
      }
      body.wayon-workbench .sidebar-footer{
        padding:8px 0 0!important;
        gap:4px!important;
      }
    }
    @media(max-width:1023px){
      body.wayon-workbench .sidebar{
        display:flex!important;
        flex-direction:row!important;
        align-items:center!important;
        justify-content:space-between!important;
        padding:6px 10px!important;
        gap:6px!important;
        border:0!important;
        border-bottom:.5px solid var(--apple-hairline)!important;
        border-radius:0!important;
      }
      body.wayon-workbench .sidebar .nav-section{
        flex:1 1 auto!important;
        min-width:0!important;
        display:flex!important;
        align-items:center!important;
      }
      body.wayon-workbench .sidebar #tabs{
        display:flex!important;
        flex-direction:row!important;
        align-items:center!important;
        gap:4px!important;
        padding:0!important;
        margin:0!important;
        width:100%!important;
        max-width:100%!important;
        overflow-x:auto!important;
        scrollbar-width:none;
        -webkit-overflow-scrolling:touch;
      }
      body.wayon-workbench .sidebar-footer{
        position:static!important;
        flex:0 0 auto!important;
        display:flex!important;
        flex-direction:row!important;
        align-items:center!important;
        gap:4px!important;
        padding:0!important;
        margin:0!important;
        border:0!important;
      }
      body.wayon-workbench .sidebar #tabs button,
      body.wayon-workbench .sidebar #tabs button.ux-labelled,
      body.wayon-workbench .sidebar #nav-ledger,
      body.wayon-workbench .sidebar #nav-ledger.ux-labelled,
      body.wayon-workbench .sidebar #wayon-rules-btn,
      body.wayon-workbench .sidebar #wayon-rules-btn.ux-labelled,
      body.wayon-workbench .sidebar #account-settings>summary,
      body.wayon-workbench .sidebar #account-settings>summary.wayon-icon-control{
        flex:0 0 auto!important;
        width:48px!important;
        min-width:48px!important;
        height:48px!important;
        min-height:48px!important;
      }
      body.wayon-workbench .sidebar #account-settings:not([open]){
        width:48px!important;
        min-width:48px!important;
        height:48px!important;
        padding:0!important;
        margin:0!important;
        flex:none!important;
      }
      body.wayon-workbench .sidebar #account-settings[open]{
        position:fixed!important;
        right:12px!important;
        top:66px!important;
        width:min(360px,calc(100vw - 24px))!important;
        padding:16px!important;
        border:1px solid var(--wayon-panel-border)!important;
        border-radius:var(--wayon-r-panel)!important;
        background:var(--wayon-panel-bg)!important;
        box-shadow:0 20px 56px -12px rgba(0,0,0,.28)!important;
        z-index:100!important;
      }
      body.wayon-workbench .sidebar #sync{
        width:18px!important;
        min-width:18px!important;
        height:48px!important;
        min-height:48px!important;
        display:inline-flex!important;
        align-items:center!important;
        justify-content:center!important;
        flex:none!important;
        padding:0!important;
      }
      body.wayon-workbench .sidebar #tabs button .ux-badge,
      body.wayon-workbench .sidebar #tabs #nav-feedback[data-todo]:after,
      body.wayon-workbench .sidebar #tabs #nav-memo[data-todo]:after{
        top:2px!important;
        right:2px!important;
        background:var(--wayon-badge-bg,#c5221f)!important;
        color:#FFFFFF!important;
        box-shadow:0 0 0 1.5px var(--wayon-panel-bg);
      }
      /* Classroom on mobile/tablet: park #workflow-tools neatly beside the top-left Wayon wordmark so the 9-tab nav bar never doubles height or clips */
      body.wayon-workbench[data-mode="classroom"] .sidebar-footer>#workflow-tools{
        position:absolute!important;
        top:-45px!important;
        right:12px!important;
        left:auto!important;
        bottom:auto!important;
        margin:0!important;
        display:inline-flex!important;
        flex-direction:row!important;
        align-items:center!important;
        gap:6px!important;
        z-index:46!important;
      }
      body.wayon-workbench[data-mode="classroom"] .sidebar-footer>#workflow-tools .workflow-icon{
        width:34px!important;
        min-width:34px!important;
        height:34px!important;
        min-height:34px!important;
      }
      body.wayon-workbench[data-mode="classroom"] .sidebar-footer>#workflow-tools #workflow-checks-panel{
        right:0!important;
        left:auto!important;
        top:calc(100% + 8px)!important;
        bottom:auto!important;
      }
    }
    @media(max-width:599px){
      body.wayon-workbench .sidebar{
        padding:5px 6px!important;
        gap:3px!important;
      }
      body.wayon-workbench .sidebar #tabs{
        gap:1px!important;
      }
      body.wayon-workbench .sidebar-footer{
        gap:1px!important;
      }
      body.wayon-workbench .sidebar #tabs button,
      body.wayon-workbench .sidebar #tabs button.ux-labelled,
      body.wayon-workbench .sidebar #nav-ledger,
      body.wayon-workbench .sidebar #nav-ledger.ux-labelled,
      body.wayon-workbench .sidebar #wayon-rules-btn,
      body.wayon-workbench .sidebar #wayon-rules-btn.ux-labelled,
      body.wayon-workbench .sidebar #account-settings>summary,
      body.wayon-workbench .sidebar #account-settings>summary.wayon-icon-control{
        width:44px!important;
        min-width:42px!important;
        height:48px!important;
        min-height:48px!important;
      }
      body.wayon-workbench .sidebar #account-settings:not([open]){
        width:44px!important;
        min-width:42px!important;
        height:48px!important;
      }
      body.wayon-workbench .sidebar #sync{
        width:12px!important;
        min-width:12px!important;
      }
      body.wayon-workbench .sidebar #tabs button .ux-badge,
      body.wayon-workbench .sidebar #tabs #nav-feedback[data-todo]:after,
      body.wayon-workbench .sidebar #tabs #nav-memo[data-todo]:after{
        top:2px!important;
        right:1px!important;
        min-width:15px!important;
        height:15px!important;
        line-height:15px!important;
        font-size:9.5px!important;
        padding:0 3px!important;
        background:var(--wayon-badge-bg,#c5221f)!important;
        color:#FFFFFF!important;
      }
      body.wayon-workbench .main-content{padding:12px 12px 40px!important}
    }
    /* Narrow phones (<=479px, down to 340px): distribute all 10 nav items equally (7 in #tabs + 3 in .sidebar-footer + 10px #sync) so 模考 never clips */
    @media(max-width:479px){
      body.wayon-workbench .sidebar{
        padding:5px 4px!important;
        gap:0!important;
      }
      body.wayon-workbench .sidebar .nav-section{
        flex:7 1 0!important;
        min-width:0!important;
      }
      body.wayon-workbench .sidebar #tabs{
        gap:0!important;
        width:100%!important;
        max-width:100%!important;
      }
      body.wayon-workbench .sidebar-footer{
        flex:3 1 10px!important;
        min-width:0!important;
        gap:0!important;
      }
      body.wayon-workbench .sidebar #tabs button,
      body.wayon-workbench .sidebar #tabs button.ux-labelled,
      body.wayon-workbench .sidebar #nav-ledger,
      body.wayon-workbench .sidebar #nav-ledger.ux-labelled,
      body.wayon-workbench .sidebar #wayon-rules-btn,
      body.wayon-workbench .sidebar #wayon-rules-btn.ux-labelled{
        flex:1 1 0!important;
        width:auto!important;
        min-width:0!important;
        padding:0!important;
      }
      body.wayon-workbench .sidebar #account-settings:not([open]){
        flex:1 1 0!important;
        width:auto!important;
        min-width:0!important;
        height:48px!important;
      }
      body.wayon-workbench .sidebar #account-settings:not([open])>summary,
      body.wayon-workbench .sidebar #account-settings:not([open])>summary.wayon-icon-control{
        width:100%!important;
        min-width:0!important;
        padding:0!important;
      }
      body.wayon-workbench .sidebar #sync{
        flex:0 0 10px!important;
        width:10px!important;
        min-width:10px!important;
        padding:0!important;
      }
    }
    body.wayon-workbench:not([data-feedback-open]):not([data-library-open]):not([data-memo-open]):not([data-mocks-open]):not([data-ledger-open]):not([data-aircon-open]) .sidebar #tabs button.on,
    body.wayon-workbench:not([data-feedback-open]):not([data-library-open]):not([data-memo-open]):not([data-mocks-open]):not([data-ledger-open]):not([data-aircon-open]) .sidebar #tabs button[aria-current="page"],
    body.wayon-workbench[data-feedback-open] .sidebar #tabs #nav-feedback,
    body.wayon-workbench[data-library-open] .sidebar #tabs #nav-library,
    body.wayon-workbench[data-memo-open] .sidebar #tabs #nav-memo,
    body.wayon-workbench[data-mocks-open] .sidebar #tabs #nav-mocks,
    body.wayon-workbench[data-aircon-open] .sidebar #tabs #nav-notice,
    body.wayon-workbench[data-ledger-open]:not([data-ledger-space="private"]) .sidebar #nav-ledger,
    body.wayon-workbench[data-ledger-open]:not([data-ledger-space="private"]) .sidebar #nav-ledger.ux-labelled{
      background:var(--wayon-brand-soft)!important;
      color:var(--wayon-brand)!important;
      border-radius:var(--wayon-r-nav)!important;
      box-shadow:none!important;
    }
    body.wayon-workbench:not([data-feedback-open]):not([data-library-open]):not([data-memo-open]):not([data-mocks-open]):not([data-ledger-open]):not([data-aircon-open]) .sidebar #tabs button.on svg,
    body.wayon-workbench:not([data-feedback-open]):not([data-library-open]):not([data-memo-open]):not([data-mocks-open]):not([data-ledger-open]):not([data-aircon-open]) .sidebar #tabs button.on .ux-label,
    body.wayon-workbench[data-feedback-open] .sidebar #tabs #nav-feedback svg,
    body.wayon-workbench[data-feedback-open] .sidebar #tabs #nav-feedback .ux-label,
    body.wayon-workbench[data-library-open] .sidebar #tabs #nav-library svg,
    body.wayon-workbench[data-library-open] .sidebar #tabs #nav-library .ux-label,
    body.wayon-workbench[data-memo-open] .sidebar #tabs #nav-memo svg,
    body.wayon-workbench[data-memo-open] .sidebar #tabs #nav-memo .ux-label,
    body.wayon-workbench[data-mocks-open] .sidebar #tabs #nav-mocks svg,
    body.wayon-workbench[data-mocks-open] .sidebar #tabs #nav-mocks .ux-label,
    body.wayon-workbench[data-aircon-open] .sidebar #tabs #nav-notice svg,
    body.wayon-workbench[data-aircon-open] .sidebar #tabs #nav-notice .ux-label,
    body.wayon-workbench[data-ledger-open]:not([data-ledger-space="private"]) .sidebar #nav-ledger svg,
    body.wayon-workbench[data-ledger-open]:not([data-ledger-space="private"]) .sidebar #nav-ledger .ux-label{
      color:var(--wayon-brand)!important;
      font-weight:650!important;
    }
    /* Keep sidebar footer icons (教务/同步/规则/设置) 100% locked at fixed Y across all tabs:
       when classroom mounts #workflow-tools into .sidebar-footer, float it cleanly in the gap above .sidebar-footer with 0px shift */
    @media(min-width:1024px){
      body.wayon-workbench .sidebar-footer{
        position:relative!important;
      }
      body.wayon-workbench .sidebar-footer>#workflow-tools{
        position:absolute!important;
        left:50%!important;
        bottom:calc(100% + 14px)!important;
        transform:translateX(-50%)!important;
        margin:0!important;
        flex-direction:column!important;
        align-items:center!important;
        gap:6px!important;
      }
    }
    @media(min-width:1024px) and (max-height:640px){
      body.wayon-workbench .sidebar-footer>#workflow-tools{
        bottom:calc(100% + 8px)!important;
        gap:4px!important;
      }
      body.wayon-workbench .sidebar-footer>#workflow-tools .workflow-icon{
        width:32px!important;
        height:32px!important;
      }
    }
    body.wayon-workbench[data-mocks-open] .sidebar #workflow-tools,
    body.wayon-workbench[data-feedback-open] .sidebar #workflow-tools,
    body.wayon-workbench[data-library-open] .sidebar #workflow-tools,
    body.wayon-workbench[data-memo-open] .sidebar #workflow-tools,
    body.wayon-workbench[data-ledger-open] .sidebar #workflow-tools,
    body.wayon-workbench[data-aircon-open] .sidebar #workflow-tools{
      display:none!important;
    }
    body.wayon-workbench .workflow-icon:hover:not(:disabled),
    body.wayon-workbench #study-add:hover{
      background:var(--wayon-btn-hover)!important;
      color:var(--fg)!important;
      box-shadow:inset 0 0 0 1px var(--wayon-brand-ring)!important;
    }
    /* Unified Apple Floating Topbar Panel across ALL viewport widths (390px–1440px):
       >= 740px: crisp single row with exact concentric outer radius (18+8=26px);
       <= 739px: structured 2-row panel (Row 1 full-width #subtabs, Row 2 date + '+' + tools) */
    body.wayon-workbench .main-content>.ux-topbar-panel{
      display:flex!important;
      align-items:center!important;
      justify-content:flex-start!important;
      gap:8px!important;
      flex-wrap:nowrap!important;
      flex:0 0 auto!important;
      width:100%!important;
      background:var(--wayon-panel-bg)!important;
      border:1px solid var(--wayon-panel-border)!important;
      border-radius:var(--wayon-r-bar)!important;
      box-shadow:var(--wayon-panel-shadow)!important;
      padding:8px!important;
      margin:0 0 14px!important;
      order:-6!important;
      box-sizing:border-box!important;
    }
    body.wayon-workbench[data-mode="classroom"] .ux-topbar-panel,
    body.wayon-workbench[data-feedback-open] .ux-topbar-panel,
    body.wayon-workbench[data-library-open] .ux-topbar-panel,
    body.wayon-workbench[data-memo-open] .ux-topbar-panel,
    body.wayon-workbench[data-mocks-open] .ux-topbar-panel,
    body.wayon-workbench[data-ledger-open] .ux-topbar-panel,
    body.wayon-workbench[data-aircon-open] .ux-topbar-panel{
      display:none!important;
    }
    body.wayon-workbench .main-content>.ux-topbar-panel>.workspace-top-bar,
    body.wayon-workbench .main-content>.ux-topbar-panel>.workspace-sub-bar{
      display:contents!important;
    }
    body.wayon-workbench .main-content>.ux-topbar-panel #subtabs{
      order:-6!important;
      flex:0 0 auto!important;
      margin:0!important;
    }
    body.wayon-workbench .main-content>.ux-topbar-panel #subtabs:empty,
    body.wayon-workbench .main-content>.ux-topbar-panel #study-slot:empty,
    body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel #subtabs,
    body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel #study-slot{
      display:none!important;
    }
    body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon{
      order:-6!important;
      flex:0 1 auto!important;
      min-width:0!important;
      margin:0!important;
      padding:0 4px 0 8px!important;
      background:transparent!important;
      border:0!important;
      box-shadow:none!important;
      border-radius:0!important;
      display:flex!important;
      align-items:center!important;
      flex-wrap:nowrap!important;
      gap:10px!important;
    }
    body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon b{
      font-size:13.5px!important;
      font-weight:650!important;
      color:var(--fg)!important;
      white-space:nowrap!important;
      flex:none!important;
    }
    body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon span:not(.ux-aircon-sep){
      font-size:13px!important;
      color:var(--muted)!important;
      white-space:nowrap!important;
      overflow:hidden!important;
      text-overflow:ellipsis!important;
      min-width:0!important;
      font-variant-numeric:tabular-nums!important;
    }
    body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon .ux-aircon-items{
      display:flex!important;
      align-items:center!important;
      gap:10px!important;
      min-width:0!important;
      flex:0 1 auto!important;
    }
    body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon .ux-aircon-item{
      display:inline-flex!important;
      align-items:center!important;
      gap:8px!important;
      min-width:0!important;
      flex:0 1 auto!important;
    }
    body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon .ux-aircon-item:not([data-copied]) span{
      color:var(--fg-secondary,var(--muted))!important;
    }
    body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon .ux-aircon-sep{
      width:0!important;
      height:16px!important;
      border-left:1px solid var(--line-strong,rgba(0,0,0,.14))!important;
      flex:none!important;
      pointer-events:none!important;
    }
    body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon button{
      margin-left:2px!important;
      min-inline-size:34px!important;
      min-block-size:34px!important;
      width:34px!important;
      height:34px!important;
      padding:0!important;
      border-radius:999px!important;
      border:0!important;
      background:var(--wayon-brand-cta)!important;
      color:var(--wayon-brand-cta-fg)!important;
      box-shadow:none!important;
      flex:none!important;
    }
    @media(hover:hover){
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon button:hover{
        background:var(--wayon-brand-cta-hover)!important;
      }
    }
    body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon[data-copied]:not([data-multi]) button,
    body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon .ux-aircon-item[data-copied] button{
      background:var(--wayon-btn-surface)!important;
      color:var(--done,#248a3d)!important;
    }
    @media(hover:hover){
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon[data-copied]:not([data-multi]) button:hover,
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon .ux-aircon-item[data-copied] button:hover{
        background:var(--wayon-btn-hover)!important;
      }
    }
    body.wayon-workbench .main-content>.ux-topbar-panel #study-slot{
      order:-5!important;
      flex:0 0 auto!important;
      margin:0!important;
    }
    body.wayon-workbench .main-content>.ux-topbar-panel #study-slot .meta{display:none!important}
    body.wayon-workbench .main-content>.ux-topbar-panel #workflow-tools{
      order:-4!important;
      flex:0 0 auto!important;
      margin:0 0 0 auto!important;
      gap:6px!important;
    }
    body.wayon-workbench .main-content>.ux-topbar-panel .date-section{
      order:-3!important;
      flex:0 0 auto!important;
      width:auto!important;
      margin:0!important;
    }
    body.wayon-workbench .schedule-refresh-btn{
      width:36px!important;
      min-width:36px!important;
      height:36px!important;
      min-height:36px!important;
      padding:0!important;
      gap:0!important;
      border:0!important;
      border-radius:999px!important;
      background:var(--apple-surface)!important;
      color:var(--muted)!important;
      box-shadow:inset 0 1px 0 var(--apple-card-rim),0 1px 3px var(--apple-glass-shadow-tight),0 0 0 .5px var(--apple-input-ring)!important;
    }
    body.wayon-workbench .schedule-refresh-btn:hover:not(:disabled){
      background:var(--wayon-btn-hover)!important;
      color:var(--fg)!important;
      box-shadow:inset 0 0 0 1px var(--wayon-brand-ring)!important;
    }
    @media(min-width:740px) and (max-width:899px){
      body.wayon-workbench .main-content>.ux-topbar-panel{
        gap:6px!important;
        padding:8px!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel #subtabs button,
      body.wayon-workbench .main-content>.ux-topbar-panel #subtabs button.ux-labelled{
        padding:0 10px!important;
        font-size:12.5px!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel #subtabs .ux-badge{
        min-width:16px!important;
        height:16px!important;
        line-height:16px!important;
        padding:0 4px!important;
        font-size:10px!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel #workflow-tools{
        gap:5px!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel #day-picker{
        padding:0 26px 0 32px!important;
        font-size:13px!important;
        background-position:left 9px center,right 9px center!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel #days:has(>.home-btn:not([hidden])) #day-picker{
        padding-left:36px!important;
        background-position:right 9px center!important;
      }
    }
    @media(max-width:1023px){
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel:has(>.ux-aircon[data-multi]){
        flex-wrap:wrap!important;
        gap:8px!important;
        padding:8px!important;
        border-radius:var(--wayon-r-panel)!important;
      }
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon[data-multi]{
        order:-6!important;
        flex:1 0 100%!important;
        width:100%!important;
        padding:2px 4px 8px 8px!important;
        border-bottom:1px solid var(--line)!important;
      }
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel:has(>.ux-aircon[data-multi]) .date-section{
        order:-5!important;
      }
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel:has(>.ux-aircon[data-multi]) #workflow-tools{
        order:-4!important;
        margin:0 0 0 auto!important;
      }
    }
    @media(max-width:739px){
      body.wayon-workbench .main-content>.ux-topbar-panel{
        flex-wrap:wrap!important;
        gap:8px!important;
        padding:8px!important;
        border-radius:var(--wayon-r-panel)!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel #subtabs{
        order:-6!important;
        flex:1 0 100%!important;
        width:100%!important;
      }
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon{
        order:-6!important;
        flex:1 0 100%!important;
        width:100%!important;
        padding:2px 2px 2px 6px!important;
      }
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon[data-multi]{
        padding:2px 4px 8px 6px!important;
      }
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon:not([data-multi]) button{
        margin-left:auto!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel .date-section,
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel .date-section{
        order:-5!important;
        flex:0 1 auto!important;
        min-width:0!important;
        max-width:100%!important;
        width:auto!important;
        margin:0!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel #days{
        width:auto!important;
        max-width:100%!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel #day-picker{
        width:auto!important;
        min-width:0!important;
        max-inline-size:min(220px,100%)!important;
        white-space:nowrap!important;
        padding:0 26px 0 32px!important;
        font-size:13px!important;
        background-position:left 9px center,right 9px center!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel #days:has(>.home-btn:not([hidden])) #day-picker{
        padding-left:36px!important;
        background-position:right 9px center!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel #study-slot,
      body.wayon-workbench .main-content>.ux-topbar-panel .ux-quiz-add{
        order:-4!important;
        flex:0 0 auto!important;
        margin:0!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel #workflow-tools,
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel #workflow-tools{
        order:-3!important;
        flex:0 0 auto!important;
        margin:0 0 0 auto!important;
        gap:6px!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel .workflow-icon,
      body.wayon-workbench .main-content>.ux-topbar-panel .schedule-refresh-btn{
        width:36px!important;
        min-width:36px!important;
        height:36px!important;
        min-height:36px!important;
      }
    }
    @media(max-width:679px){
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon[data-multi]{
        flex-direction:column!important;
        align-items:stretch!important;
        gap:6px!important;
        padding:4px 4px 8px 6px!important;
      }
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon[data-multi] .ux-aircon-items{
        flex-direction:column!important;
        align-items:stretch!important;
        gap:6px!important;
        width:100%!important;
      }
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon[data-multi] .ux-aircon-item{
        display:flex!important;
        width:100%!important;
        justify-content:space-between!important;
        gap:8px!important;
      }
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon[data-multi] .ux-aircon-sep{
        width:100%!important;
        height:0!important;
        border-left:0!important;
        border-top:1px solid var(--line)!important;
      }
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon[data-multi] button{
        margin-left:auto!important;
      }
    }
    @media(max-width:479px){
      body.wayon-workbench .main-content>.ux-topbar-panel{
        gap:6px!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel #workflow-tools,
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel #workflow-tools{
        gap:5px!important;
      }
    }
    @media(min-width:1024px){
      body.wayon-workbench:not([data-mode="classroom"]):not([data-mocks-open]):not([data-feedback-open]):not([data-library-open]):not([data-memo-open]):not([data-ledger-open]):not([data-aircon-open]) .main-content{
        min-height:calc(100dvh + 160px)!important;
        padding-bottom:172px!important;
      }
      body.wayon-workbench .main-content:has(>#list.ux-focus-layout),
      body.wayon-workbench .main-content:has(>#list .ux-all-done){
        display:flex!important;
        flex-direction:column!important;
        flex-wrap:nowrap!important;
        align-items:stretch!important;
      }
      body.wayon-workbench .main-content:has(>#list.ux-focus-layout)>#list.ux-focus-layout,
      body.wayon-workbench .main-content:has(>#list .ux-all-done)>#list{
        flex:1 1 auto!important;
        min-height:calc(100dvh - 172px)!important;
      }
      body.wayon-workbench[data-mode=quiz] #list:has(.ux-all-done)>.quiz{
        flex:1 1 auto!important;
        min-height:calc(100dvh - 172px)!important;
        align-items:stretch!important;
      }
      body.wayon-workbench[data-mode=notice] #list:has(>.ux-all-done){
        align-items:stretch!important;
      }
      body.wayon-workbench[data-mode=notice] #list:has(>.ux-all-done)>.ux-folded-rail{
        align-self:start!important;
      }
      body.wayon-workbench #list>.ux-all-done,
      body.wayon-workbench[data-mode=quiz] #list .quiz>.ux-all-done{
        min-height:calc(100dvh - 172px)!important;
        align-self:stretch!important;
      }
    }
    body.wayon-workbench #subtabs{
      background:var(--wayon-canvas)!important;
      box-shadow:none!important;
      border:0!important;
    }
    body.wayon-workbench #subtabs button.on{
      background:var(--wayon-subtab-active)!important;
      color:var(--wayon-brand)!important;
      box-shadow:0 1px 3px rgba(15,23,42,.08),0 0 0 .5px var(--wayon-panel-border)!important;
    }
    body.wayon-workbench #feedback-panel .fb-tabs button.on,
    body.wayon-workbench #library-panel .fb-tabs button.on{
      background:var(--wayon-subtab-active)!important;
      color:var(--wayon-ink)!important;
      box-shadow:0 1px 3px rgba(15,23,42,.08),0 0 0 .5px var(--wayon-panel-border)!important;
    }
    /* Unified 26px floating liquid-glass single-row pill topbar for 反馈 (#feedback-panel) & 资料 (#library-panel) */
    body.wayon-workbench #feedback-panel .fb-topbar,
    body.wayon-workbench #library-panel .fb-topbar{
      position:relative!important;
      z-index:30!important;
      display:flex!important;
      align-items:center!important;
      justify-content:flex-start!important;
      gap:8px!important;
      flex-wrap:nowrap!important;
      width:100%!important;
      min-height:52px!important;
      padding:8px!important;
      margin:0 0 14px!important;
      border:1px solid var(--wayon-panel-border)!important;
      border-radius:var(--wayon-r-bar,26px)!important;
      background:linear-gradient(180deg,var(--apple-glass-bar-top,var(--wayon-panel-bg)) 0%,var(--apple-glass-bar-bot,var(--wayon-panel-bg)) 100%)!important;
      backdrop-filter:blur(24px) saturate(190%)!important;
      -webkit-backdrop-filter:blur(24px) saturate(190%)!important;
      box-shadow:inset 0 1px .5px var(--apple-glass-rim-top),var(--wayon-panel-shadow)!important;
      box-sizing:border-box!important;
    }
    body.wayon-workbench #feedback-panel .fb-topbar .fb-tabs,
    body.wayon-workbench #library-panel .fb-topbar .fb-tabs{
      flex:0 0 auto!important;
      display:inline-flex!important;
      align-items:center!important;
      height:36px!important;
      min-height:36px!important;
      gap:2px!important;
      padding:3px!important;
      border:0!important;
      border-radius:var(--wayon-r-pill,999px)!important;
      background:var(--wayon-canvas)!important;
      box-shadow:none!important;
      box-sizing:border-box!important;
    }
    body.wayon-workbench #feedback-panel .fb-topbar .fb-tabs button,
    body.wayon-workbench #library-panel .fb-topbar .fb-tabs button{
      height:30px!important;
      min-height:30px!important;
      padding:0 14px!important;
      border:0!important;
      border-radius:var(--wayon-r-pill,999px)!important;
      font-size:13px!important;
      white-space:nowrap!important;
    }
    body.wayon-workbench #feedback-panel .fb-topbar .fb-search:not(button),
    body.wayon-workbench #library-panel .fb-topbar .fb-search:not(button){
      height:36px!important;
      min-height:36px!important;
      padding:0 14px!important;
      border:1px solid var(--wayon-panel-border)!important;
      border-radius:var(--wayon-r-pill,999px)!important;
      background:var(--wayon-canvas)!important;
      color:var(--fg)!important;
      font-size:13.5px!important;
      min-width:0!important;
      box-sizing:border-box!important;
    }
    body.wayon-workbench #feedback-panel .fb-topbar .fb-search:not(button):focus,
    body.wayon-workbench #library-panel .fb-topbar .fb-search:not(button):focus{
      outline:none!important;
      border-color:var(--wayon-brand-ring)!important;
      box-shadow:0 0 0 2.5px var(--wayon-brand-soft)!important;
    }
    body.wayon-workbench #feedback-panel .fb-topbar .fb-date-pill,
    body.wayon-workbench #library-panel .fb-topbar .fb-date-pill{
      height:36px!important;
      min-height:36px!important;
      border:0!important;
      border-radius:var(--wayon-r-pill,999px)!important;
      background:var(--apple-surface)!important;
      color:var(--fg)!important;
      box-shadow:inset 0 1px 0 var(--apple-card-rim),0 1px 3px var(--apple-glass-shadow-tight),0 0 0 .5px var(--apple-input-ring)!important;
    }
    body.wayon-workbench #feedback-panel .fb-topbar .fb-date-pill:hover,
    body.wayon-workbench #library-panel .fb-topbar .fb-date-pill:hover{
      background:var(--wayon-btn-hover)!important;
      box-shadow:inset 0 0 0 1px var(--wayon-brand-ring)!important;
    }
    @media(max-width:739px){
      body.wayon-workbench #feedback-panel .fb-topbar,
      body.wayon-workbench #library-panel .fb-topbar{
        flex-wrap:wrap!important;
        gap:8px!important;
        padding:8px!important;
        border-radius:var(--wayon-r-panel,20px)!important;
      }
      body.wayon-workbench #feedback-panel .fb-topbar .fb-tabs,
      body.wayon-workbench #library-panel .fb-topbar .fb-tabs{
        flex:1 0 100%!important;
        width:100%!important;
        height:38px!important;
        min-height:38px!important;
      }
      body.wayon-workbench #feedback-panel .fb-topbar .fb-tabs button,
      body.wayon-workbench #library-panel .fb-topbar .fb-tabs button{
        flex:1 1 0!important;
        justify-content:center!important;
        height:32px!important;
        min-height:32px!important;
      }
    }

    /* Shared Apple circular glass icon-button system (.wayon-icon-btn) matching .workflow-icon */
    :where(.wayon-icon-btn){margin:0}
    .wayon-icon-btn,
    body.wayon-workbench .wayon-icon-btn{
      position:relative;
      display:inline-flex;
      align-items:center;
      justify-content:center;
      flex:none;
      width:36px;
      min-width:36px;
      height:36px;
      min-height:36px;
      padding:0;
      border:0;
      border-radius:var(--wayon-r-pill,999px);
      background:var(--apple-surface,var(--card,#fff));
      color:var(--fg-secondary,var(--muted,#6e6e73));
      box-shadow:inset 0 1px 0 var(--apple-card-rim,rgba(255,255,255,.96)),0 1px 3px var(--apple-glass-shadow-tight,rgba(0,0,0,.04)),0 0 0 .5px var(--apple-input-ring,rgba(0,0,0,.085));
      cursor:pointer;
      line-height:1;
      vertical-align:middle;
      text-decoration:none;
      box-sizing:border-box;
      -webkit-tap-highlight-color:transparent;
      transition:color .16s var(--apple-ease,ease),background-color .16s var(--apple-ease,ease),box-shadow .16s var(--apple-ease,ease),transform .12s var(--apple-ease,ease);
    }
    .wayon-icon-btn svg{
      display:block;
      width:17px;
      height:17px;
      flex:none;
      stroke-width:1.75;
      stroke-linecap:round;
      stroke-linejoin:round;
      pointer-events:none;
    }
    @media(hover:hover){
      .wayon-icon-btn:hover:not(:disabled),
      body.wayon-workbench .wayon-icon-btn:hover:not(:disabled){
        background:var(--wayon-btn-hover,rgba(15,23,42,.08));
        color:var(--fg,#18181B);
        box-shadow:inset 0 0 0 1px var(--wayon-brand-ring,rgba(24,24,27,.16));
      }
    }
    .wayon-icon-btn:active:not(:disabled){transform:scale(.94)}
    .wayon-icon-btn:disabled{opacity:.45;cursor:default}
    .wayon-icon-btn:focus-visible{outline:2px solid var(--wayon-ink,#18181B);outline-offset:2px}
    .wayon-icon-btn.pri,
    body.wayon-workbench .wayon-icon-btn.pri{
      background:var(--wayon-ink,#18181B);
      color:var(--wayon-ink-fg,#FFFFFF);
      box-shadow:0 2px 8px -2px rgba(15,23,42,.24);
    }
    @media(hover:hover){
      .wayon-icon-btn.pri:hover:not(:disabled),
      body.wayon-workbench .wayon-icon-btn.pri:hover:not(:disabled){
        background:var(--wayon-ink-hover,#27272A);
        color:var(--wayon-ink-fg,#FFFFFF);
        box-shadow:0 4px 12px -2px rgba(15,23,42,.32);
      }
    }
    .wayon-icon-btn.danger,
    body.wayon-workbench .wayon-icon-btn.danger{
      background:var(--apple-surface,var(--card,#fff));
      color:var(--muted,#6e6e73);
    }
    @media(hover:hover){
      .wayon-icon-btn.danger:hover:not(:disabled),
      body.wayon-workbench .wayon-icon-btn.danger:hover:not(:disabled){
        background:var(--wayon-urgent-soft,rgba(220,38,38,.12));
        color:var(--wayon-urgent,#DC2626);
        box-shadow:inset 0 0 0 1px var(--bad-border,rgba(220,38,38,.26));
      }
    }
    .wayon-icon-btn.danger:focus-visible{outline-color:var(--wayon-urgent,#DC2626)}
    .wayon-icon-btn[aria-expanded="true"],
    .wayon-icon-btn.on{
      background:var(--wayon-btn-hover,rgba(15,23,42,.08));
      color:var(--wayon-ink,#18181B);
      box-shadow:inset 0 0 0 1px var(--wayon-brand-ring,rgba(24,24,27,.16));
    }
    .wayon-icon-btn[data-copied="1"]{
      background:var(--wayon-sage-pill,#F0FDF4);
      color:var(--wayon-sage,#15803D);
      box-shadow:inset 0 0 0 1px var(--done-border,rgba(52,199,89,.28));
    }
    @media(max-width:599px), (pointer:coarse){
      .wayon-icon-btn,
      body.wayon-workbench .wayon-icon-btn{
        width:40px;
        min-width:40px;
        height:40px;
        min-height:40px;
      }
      .wayon-icon-btn::after{
        content:'';
        position:absolute;
        inset:-2px;
        border-radius:var(--wayon-r-pill,999px);
      }
    }
    @media(forced-colors:active){
      .wayon-icon-btn{border:1px solid ButtonBorder}
      .wayon-icon-btn.pri{background:ButtonText;color:ButtonFace}
    }

    /* Global 150ms Apple hover tooltip pill (#wayon-hover-tip) */
    #wayon-hover-tip{
      position:fixed;
      inset:auto;
      right:auto;
      bottom:auto;
      top:0;
      left:0;
      margin:0;
      border:0;
      z-index:2147483646;
      pointer-events:none;
      max-width:min(260px,calc(100vw - 16px));
      padding:5px 10px;
      border-radius:8px;
      font:500 12px/1.25 var(--sans,var(--apple-sans,-apple-system,BlinkMacSystemFont,sans-serif));
      letter-spacing:-.005em;
      white-space:nowrap;
      overflow:hidden;
      text-overflow:ellipsis;
      background:rgba(24,24,27,.92);
      color:#FFFFFF;
      backdrop-filter:blur(14px) saturate(180%);
      -webkit-backdrop-filter:blur(14px) saturate(180%);
      box-shadow:0 8px 22px -6px rgba(0,0,0,.28),0 2px 6px rgba(0,0,0,.12),0 0 0 .5px rgba(255,255,255,.12);
      opacity:0;
      visibility:hidden;
      transform:translate3d(0,3px,0) scale(.97);
      transition:opacity .14s cubic-bezier(0.23,1,0.32,1),transform .16s cubic-bezier(0.23,1,0.32,1),visibility 0s linear .14s;
    }
    #wayon-hover-tip[data-place="bottom"]{transform:translate3d(0,-3px,0) scale(.97)}
    #wayon-hover-tip[data-place="right"]{transform:translate3d(-3px,0,0) scale(.97)}
    #wayon-hover-tip[data-place="left"]{transform:translate3d(3px,0,0) scale(.97)}
    #wayon-hover-tip[data-show="1"]{
      opacity:1;
      visibility:visible;
      transform:translate3d(0,0,0) scale(1);
      transition:opacity .14s cubic-bezier(0.23,1,0.32,1),transform .16s cubic-bezier(0.23,1,0.32,1),visibility 0s;
    }
    #wayon-hover-tip[data-show="1"][data-instant="1"]{
      transition:none!important;
      transform:translate3d(0,0,0) scale(1);
    }
    @media(prefers-color-scheme:dark){
      :root:not([data-theme="light"]) #wayon-hover-tip{
        background:rgba(44,44,48,.94);
        color:#F5F5F7;
        box-shadow:inset 0 .5px 0 rgba(255,255,255,.18),0 10px 26px -6px rgba(0,0,0,.62),0 0 0 .5px rgba(255,255,255,.14);
      }
    }
    :root[data-theme="dark"] #wayon-hover-tip{
      background:rgba(44,44,48,.94);
      color:#F5F5F7;
      box-shadow:inset 0 .5px 0 rgba(255,255,255,.18),0 10px 26px -6px rgba(0,0,0,.62),0 0 0 .5px rgba(255,255,255,.14);
    }
    :root[data-theme="light"] #wayon-hover-tip{
      background:rgba(24,24,27,.92);
      color:#FFFFFF;
      box-shadow:0 8px 22px -6px rgba(0,0,0,.28),0 2px 6px rgba(0,0,0,.12),0 0 0 .5px rgba(255,255,255,.12);
    }
    @media(prefers-reduced-motion:reduce){
      #wayon-hover-tip{transition:none!important;transform:none!important}
    }
    @media(hover:none), (pointer:coarse){
      #wayon-hover-tip{display:none!important}
    }
    @media(forced-colors:active){
      #wayon-hover-tip{background:Canvas;color:CanvasText;border:1px solid CanvasText;box-shadow:none}
    }

    /* Unified Monochrome Apple Ink primary CTAs & keyboard focus rings */
    body.wayon-workbench :is(button,input,select,textarea,summary,[tabindex]):focus-visible{
      outline:2px solid var(--wayon-ink,#18181B);
      outline-offset:2px;
    }
    body.wayon-workbench .fill{background:var(--wayon-ink)!important}
    body.wayon-workbench .task .txt:focus,
    body.wayon-workbench .note:focus{border-color:var(--wayon-brand-ring)!important}
    body.wayon-workbench #memo-panel .memo-add button,
    body.wayon-workbench .memo-dt-ok,
    body.wayon-workbench .memo-ics-primary,
    body.wayon-workbench #ledger-panel .ldg-btn.primary,
    body.wayon-workbench .ldg-dialog .ldg-btn.primary,
    body.wayon-workbench #ux-student button.pri,
    body.wayon-workbench .fb-btn.pri{
      border-radius:var(--wayon-r-pill,999px)!important;
      background:var(--wayon-ink)!important;
      border-color:transparent!important;
      color:var(--wayon-ink-fg)!important;
    }
    body.wayon-workbench #memo-panel .memo-add button:hover:not(:disabled),
    body.wayon-workbench .memo-dt-ok:hover:not(:disabled),
    body.wayon-workbench .memo-ics-primary:hover:not(:disabled),
    body.wayon-workbench #ledger-panel .ldg-btn.primary:hover:not(:disabled),
    body.wayon-workbench .ldg-dialog .ldg-btn.primary:hover:not(:disabled),
    body.wayon-workbench #ux-student button.pri:hover:not(:disabled),
    body.wayon-workbench .fb-btn.pri:hover:not(:disabled){
      background:var(--wayon-ink-hover)!important;
    }
    body.wayon-workbench #ledger-panel .ldg-state p{
      text-wrap:balance;
    }

    /* Cloud sync notice -> sleek dismissible centered page popup modal */
    body.wayon-workbench .ux-sync-backdrop{
      position:fixed;
      inset:0;
      z-index:950;
      background:rgba(15,23,42,.28);
      backdrop-filter:blur(6px);
      -webkit-backdrop-filter:blur(6px);
      animation:ux-fade-in .18s ease both;
    }
    body.wayon-workbench .ux-sync-backdrop[hidden]{display:none!important}
    body.wayon-workbench:has(dialog[open]) .ux-sync-backdrop,
    body.wayon-workbench:has(dialog[open]) .wayon-sync-notice{display:none!important}
    body.wayon-workbench .wayon-sync-notice[data-ux-dismissed="1"]{display:none!important}
    body.wayon-workbench .wayon-sync-notice:not([hidden]):not([data-ux-dismissed="1"]){
      position:fixed!important;
      top:50%!important;
      left:50%!important;
      transform:translate(-50%,-50%)!important;
      z-index:960!important;
      width:min(400px,calc(100vw - 32px))!important;
      height:auto!important;
      min-height:0!important;
      margin:0!important;
      padding:20px 22px 18px!important;
      border:1px solid var(--wayon-panel-border)!important;
      border-radius:var(--wayon-r-panel)!important;
      background:var(--wayon-panel-bg)!important;
      color:var(--fg)!important;
      box-shadow:0 24px 64px -16px rgba(15,23,42,.28),0 4px 16px -4px rgba(15,23,42,.08)!important;
      display:flex!important;
      flex-direction:column!important;
      align-items:stretch!important;
      gap:12px!important;
      animation:ux-modal-pop .24s cubic-bezier(.22,1,.36,1) both!important;
    }
    body.wayon-workbench .wayon-sync-notice .ux-sync-head{
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:10px;
      flex:0 0 auto;
    }
    body.wayon-workbench .wayon-sync-notice .ux-sync-title-wrap{
      display:flex;
      align-items:center;
      gap:8px;
    }
    body.wayon-workbench .wayon-sync-notice .ux-sync-title{
      font-family:var(--wayon-name-font);
      font-size:16.5px;
      font-weight:700;
      color:var(--fg);
      letter-spacing:-.01em;
    }
    body.wayon-workbench .wayon-sync-notice .ux-sync-close{
      width:28px;
      height:28px;
      min-width:28px;
      min-height:28px;
      padding:0;
      border:0;
      border-radius:999px;
      background:var(--wayon-btn-surface);
      color:var(--muted);
      font-size:16px;
      line-height:1;
      display:inline-flex;
      align-items:center;
      justify-content:center;
      cursor:pointer;
      transition:background-color .15s ease,color .15s ease;
    }
    body.wayon-workbench .wayon-sync-notice .ux-sync-close:hover{
      background:var(--wayon-btn-hover);
      color:var(--fg);
    }
    body.wayon-workbench .wayon-sync-notice>span:not(.wayon-sync-actions):not(.wayon-sync-dot){
      flex:0 0 auto!important;
      min-height:0!important;
      font-size:13.5px!important;
      line-height:1.58!important;
      color:var(--fg-secondary)!important;
    }
    body.wayon-workbench .wayon-sync-notice .wayon-sync-actions{
      flex:0 0 auto!important;
      display:flex!important;
      align-items:center!important;
      justify-content:flex-end!important;
      gap:8px!important;
      padding-top:4px;
      margin-left:0!important;
    }
    body.wayon-workbench .wayon-sync-notice .wayon-sync-cta{
      background:var(--wayon-brand-cta)!important;
      color:var(--wayon-brand-cta-fg)!important;
      border:0!important;
      border-radius:999px!important;
      padding:0 16px!important;
      height:34px!important;
      font-weight:600!important;
      box-shadow:none!important;
    }
    body.wayon-workbench .wayon-sync-notice .wayon-sync-cta:hover{background:var(--wayon-brand-cta-hover)!important}
    body.wayon-workbench .wayon-sync-notice .wayon-sync-retry{
      background:var(--wayon-btn-surface)!important;
      color:var(--fg)!important;
      border:0!important;
      border-radius:999px!important;
      padding:0 14px!important;
      height:34px!important;
      font-weight:550!important;
      box-shadow:none!important;
    }
    body.wayon-workbench .wayon-sync-notice .wayon-sync-retry:hover{background:var(--wayon-btn-hover)!important}
    @keyframes ux-fade-in{from{opacity:0}to{opacity:1}}
    @keyframes ux-modal-pop{
      from{opacity:0;transform:translate(-50%,-48%) scale(.96)}
      to{opacity:1;transform:translate(-50%,-50%) scale(1)}
    }

    /* Portrait multi-column card grid (notice & fallback) + Three-Column Architectural White Panels (plan / done / chasing on desktop >= 900px) */
    :root{view-transition-name:none}
    ::view-transition{pointer-events:none}
    ::view-transition-old(ux-stage-card),
    ::view-transition-new(ux-stage-card){
      animation-duration:.24s;
      animation-timing-function:cubic-bezier(.22,1,.36,1);
    }
    body.wayon-workbench[data-mode=plan] #list,
    body.wayon-workbench[data-mode=done] #list,
    body.wayon-workbench[data-mode=notice] #list{
      display:grid!important;
      grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))!important;
      gap:16px!important;
      align-items:stretch!important;
    }
    body.wayon-workbench[data-mode=chasing] #list{
      display:grid!important;
      grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr))!important;
      gap:16px!important;
      align-items:stretch!important;
    }
    body.wayon-workbench #list>.sub,
    body.wayon-workbench #list>.ux-aircon,
    body.wayon-workbench #list>.ux-past,
    body.wayon-workbench #list>.chasing-stopped,
    body.wayon-workbench #list>.online-shelf,
    body.wayon-workbench #list>.removed-shelf,
    body.wayon-workbench #list>.study-form,
    body.wayon-workbench #list>.assigned-status{
      grid-column:1/-1!important;
    }
    body.wayon-workbench[data-mode=notice] #list:has(>.ux-folded-rail){
      grid-template-columns:minmax(0,1fr) 168px!important;
      align-items:start!important;
    }
    body.wayon-workbench #list>.ux-active-grid{
      grid-column:1;
      display:grid;
      grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));
      gap:16px;
      align-items:stretch;
      min-width:0;
    }

    /* Three-Column Architectural Pure-White Panels (desktop >= 1024px): Left Panel | Center Main Panel | Right Panel */
    @media(min-width:1024px){
      body.wayon-workbench[data-mode=plan] #list.ux-focus-layout,
      body.wayon-workbench[data-mode=done] #list.ux-focus-layout,
      body.wayon-workbench[data-mode=chasing] #list.ux-focus-layout{
        display:grid!important;
        grid-template-columns:224px minmax(0,1fr) 184px!important;
        grid-template-rows:minmax(0,1fr)!important;
        grid-auto-rows:auto!important;
        gap:16px!important;
        align-items:stretch!important;
      }
      body.wayon-workbench #list.ux-focus-layout:has(>.ux-past,>.chasing-stopped,>.online-shelf,>.removed-shelf){
        grid-template-rows:minmax(max(420px,calc(100dvh - 248px)),auto) auto!important;
        align-content:start!important;
      }
      body.wayon-workbench #list.ux-focus-layout:has(>.study-form){
        grid-template-rows:auto minmax(0,1fr)!important;
        align-content:start!important;
      }
      body.wayon-workbench #list.ux-focus-layout:has(>.study-form):has(>.ux-past,>.chasing-stopped,>.online-shelf,>.removed-shelf){
        grid-template-rows:auto minmax(max(420px,calc(100dvh - 248px)),auto) auto!important;
      }
      body.wayon-workbench #list.ux-focus-layout>.study-form{
        grid-column:1/-1!important;
        grid-row:1!important;
        align-self:start!important;
        justify-self:center!important;
        width:100%!important;
        max-width:760px!important;
        height:auto!important;
        min-height:0!important;
        display:grid!important;
        grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;
        gap:10px 14px!important;
        padding:16px 20px!important;
      }
      body.wayon-workbench #list.ux-focus-layout>.study-form>h3,
      body.wayon-workbench #list.ux-focus-layout>.study-form>label:has(textarea),
      body.wayon-workbench #list.ux-focus-layout>.study-form>.study-error,
      body.wayon-workbench #list.ux-focus-layout>.study-form>.study-actions{
        grid-column:1/-1!important;
        margin:0!important;
      }
      body.wayon-workbench #list.ux-focus-layout>.study-form>datalist{
        display:none!important;
      }
      body.wayon-workbench #list.ux-focus-layout>.study-form>label{
        margin:0!important;
      }
      body.wayon-workbench #list.ux-focus-layout>.study-form textarea{
        height:88px!important;
        min-height:76px!important;
        max-height:160px!important;
      }
      body.wayon-workbench #list.ux-focus-layout>.ux-past,
      body.wayon-workbench #list.ux-focus-layout>.chasing-stopped,
      body.wayon-workbench #list.ux-focus-layout>.online-shelf,
      body.wayon-workbench #list.ux-focus-layout>.removed-shelf{
        grid-column:1/-1!important;
        margin-top:0!important;
        background:var(--wayon-panel-bg)!important;
        border:1px solid var(--wayon-panel-border)!important;
        box-shadow:var(--wayon-panel-shadow)!important;
        border-radius:var(--wayon-r-panel)!important;
      }
      body.wayon-workbench #list.ux-focus-layout>.ux-pending-rail{
        grid-column:1;
        background:var(--wayon-panel-bg);
        border:1px solid var(--wayon-panel-border);
        border-radius:var(--wayon-r-panel);
        box-shadow:var(--wayon-panel-shadow);
        min-height:0;
        max-height:none;
        position:static;
        align-self:stretch;
        display:flex;
        flex-direction:column;
        gap:4px;
        padding:14px 10px 14px;
        min-width:0;
      }
      body.wayon-workbench #list.ux-focus-layout>.ux-focus-stage{
        grid-column:2;
        background:var(--wayon-panel-bg);
        border:1px solid var(--wayon-panel-border);
        border-radius:var(--wayon-r-panel);
        box-shadow:var(--wayon-panel-shadow);
        min-height:0;
        align-self:stretch;
        display:flex;
        flex-direction:column;
        align-items:stretch;
        min-width:0;
        padding:0;
        overflow:hidden;
      }
      body.wayon-workbench #list.ux-focus-layout>.ux-focus-stage>.item:not(.folded){
        width:100%!important;
        max-width:none!important;
        margin:0!important;
        flex:1 1 auto!important;
        background:transparent!important;
        border:0!important;
        border-radius:0!important;
        box-shadow:none!important;
        padding:26px 30px 22px!important;
      }
      body.wayon-workbench[data-mode=plan] #list.ux-focus-layout>.ux-focus-stage>.item:not(.folded),
      body.wayon-workbench[data-mode=done] #list.ux-focus-layout>.ux-focus-stage>.item:not(.folded){
        flex:0 0 auto!important;
        padding:22px 28px 14px!important;
      }
      body.wayon-workbench #list.ux-focus-layout>.ux-focus-stage>.item:not(.folded) .head{
        margin:0 0 4px!important;
        padding:0 0 16px!important;
        border-radius:0!important;
        background:transparent!important;
        border-bottom:1px solid var(--wayon-divider)!important;
      }
      body.wayon-workbench #list.ux-focus-layout>.ux-focus-stage>.item[data-ux-stage-hidden="1"]{
        display:none!important;
      }
      body.wayon-workbench #list.ux-focus-layout>.ux-folded-rail{
        grid-column:3!important;
        background:var(--wayon-panel-bg);
        border:1px solid var(--wayon-panel-border);
        border-radius:var(--wayon-r-panel);
        box-shadow:var(--wayon-panel-shadow);
        min-height:0;
        max-height:none;
        position:static;
        align-self:stretch;
        display:flex;
        flex-direction:column;
        gap:7px;
        padding:14px 10px 14px;
        min-width:0;
      }
      body.wayon-workbench #list.ux-focus-layout>.ux-focus-stage>.item:not(.folded) .head>.name{
        font-size:24px!important;
      }
      body.wayon-workbench[data-mode=chasing] #list.ux-focus-layout>.ux-focus-stage>.item:not(.folded) .head>.name{
        font-size:22px!important;
      }
    }
    @media(min-width:1024px) and (max-width:1199px){
      body.wayon-workbench[data-mode=plan] #list.ux-focus-layout,
      body.wayon-workbench[data-mode=done] #list.ux-focus-layout,
      body.wayon-workbench[data-mode=chasing] #list.ux-focus-layout{
        grid-template-columns:196px minmax(0,1fr) 168px!important;
        gap:12px!important;
      }
      body.wayon-workbench #list.ux-focus-layout>.ux-focus-stage>.item:not(.folded){
        padding:22px 24px 18px!important;
      }
    }

    /* Panel column headers & calm empty placeholders */
    body.wayon-workbench #list .ux-rail-head{
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:8px;
      padding:2px 8px 11px;
      margin:0 0 6px;
      border-bottom:1px solid var(--wayon-divider);
      font-size:12px;
      font-weight:600;
      letter-spacing:.02em;
      color:var(--muted);
      user-select:none;
    }
    body.wayon-workbench #list .ux-rail-count{
      display:inline-flex;
      align-items:center;
      justify-content:center;
      min-width:22px;
      height:19px;
      padding:0 6px;
      border-radius:999px;
      background:var(--wayon-btn-surface);
      color:var(--fg-secondary);
      font-size:11px;
      font-weight:650;
      font-variant-numeric:tabular-nums;
    }
    body.wayon-workbench #list .ux-folded-rail .ux-rail-count{
      background:var(--wayon-btn-surface);
      color:var(--muted);
    }
    body.wayon-workbench #list .ux-folded-rail .ux-rail-count[data-has-items="1"]{
      background:var(--wayon-sage-pill);
      color:var(--wayon-sage);
    }
    body.wayon-workbench #list .ux-rail-empty{
      margin:auto 6px;
      padding:24px 10px;
      border:0;
      background:transparent;
      color:var(--muted);
      font-size:12.5px;
      line-height:1.5;
      text-align:center;
      user-select:none;
      opacity:.8;
    }
    body.wayon-workbench #list .ux-pending-rail .ux-rail-empty{
      color:var(--wayon-sage);
      font-weight:550;
      opacity:1;
    }
    body.wayon-workbench #list .ux-rail-tip{
      margin-top:auto;
      padding:10px 6px 2px;
      text-align:center;
      font-size:11px;
      color:var(--muted);
      opacity:.72;
      user-select:none;
    }
    body.wayon-workbench .ux-undo-toast{
      position:fixed;
      left:50%;
      bottom:24px;
      transform:translate(-50%,10px);
      z-index:970;
      padding:9px 16px;
      border-radius:999px;
      background:var(--wayon-brand-cta);
      color:var(--wayon-brand-cta-fg);
      font-size:13px;
      font-weight:550;
      letter-spacing:-.01em;
      box-shadow:0 12px 32px -8px rgba(15,23,42,.36);
      opacity:0;
      pointer-events:none;
      transition:opacity .2s ease,transform .24s cubic-bezier(.22,1,.36,1);
    }
    body.wayon-workbench .ux-undo-toast.show{
      opacity:1;
      transform:translate(-50%,0);
    }
    /* Classroom embedded iframe: hide redundant outer fullscreen link bar (moved inline inside rooms header) & match sidebar height */
    body.wayon-workbench[data-mode=classroom] #list:has(>#classroom-frame)>div:has(>a[href*="rooms.html"]){
      display:none!important;
    }
    @media(min-width:900px){
      body.wayon-workbench[data-mode=classroom] #classroom-frame{
        height:calc(100dvh - 86px)!important;
        min-height:620px!important;
      }
    }

    /* Left Panel: Clean Monochrome Pending Student Roster */
    body.wayon-workbench #list .ux-roster-btn{
      position:relative;
      width:100%;
      margin:0;
      padding:9px 10px 9px 13px;
      border:0;
      border-radius:var(--wayon-r-inner);
      background:transparent;
      color:var(--fg);
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:8px;
      text-align:left;
      cursor:pointer;
      overflow:hidden;
      transition:transform .2s cubic-bezier(.22,1,.36,1),background-color .16s ease!important;
    }
    body.wayon-workbench #list .ux-roster-btn::before{
      content:'';
      position:absolute;
      left:3px;
      top:50%;
      width:3px;
      height:18px;
      border-radius:999px;
      background:var(--wayon-brand);
      transform:translateY(-50%) scaleY(0);
      opacity:0;
      transition:transform .22s cubic-bezier(.22,1,.36,1),opacity .16s ease;
    }
    body.wayon-workbench #list .ux-roster-btn[data-urgent="1"]::before{background:var(--wayon-urgent)}
    @media(hover:hover){
      body.wayon-workbench #list .ux-roster-btn:not(.on):hover{
        background:var(--wayon-brand-soft);
      }
    }
    body.wayon-workbench #list .ux-roster-btn.on{
      background:var(--wayon-brand-soft);
      box-shadow:none;
      transform:none;
    }
    body.wayon-workbench #list .ux-roster-btn.on[data-urgent="1"]{
      background:var(--wayon-urgent-soft);
      box-shadow:none;
    }
    body.wayon-workbench #list .ux-roster-btn.on::before{
      transform:translateY(-50%) scaleY(1);
      opacity:1;
    }
    body.wayon-workbench #list .ux-roster-btn:active{transform:scale(.985)}
    body.wayon-workbench #list .ux-roster-main{
      min-width:0;
      display:flex;
      align-items:center;
      gap:6px;
      flex:1 1 auto;
    }
    body.wayon-workbench #list .ux-roster-dot{
      flex:0 0 auto;
      width:6px;
      height:6px;
      border-radius:50%;
      background:var(--wayon-urgent);
      box-shadow:0 0 0 3px var(--wayon-urgent-soft);
    }
    body.wayon-workbench #list .ux-rail-divider{
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:8px;
      margin:8px 4px 2px;
      padding:8px 4px 4px;
      border-top:1px dashed var(--wayon-divider);
      font-size:11px;
      font-weight:600;
      letter-spacing:.03em;
      color:var(--muted);
      user-select:none;
    }
    body.wayon-workbench #list .ux-rail-head + .ux-rail-divider{
      margin-top:0;
      padding-top:4px;
      border-top:0;
    }
    body.wayon-workbench #list .ux-roster-name{
      font-family:var(--wayon-name-font);
      font-size:15px;
      font-weight:500;
      letter-spacing:-.01em;
      line-height:1.3;
      color:var(--fg-secondary);
      white-space:nowrap;
      overflow:hidden;
      text-overflow:ellipsis;
      transition:color .16s ease;
    }
    body.wayon-workbench #list .ux-roster-btn.on .ux-roster-name,
    body.wayon-workbench #list .ux-roster-btn:hover .ux-roster-name{
      color:var(--fg);
      font-weight:700;
    }
    body.wayon-workbench #list .ux-roster-sub{
      flex:0 0 auto;
      font-size:11px;
      font-weight:550;
      font-variant-numeric:tabular-nums;
      color:var(--muted);
      padding:2px 6px;
      border-radius:999px;
      background:var(--wayon-btn-surface);
      white-space:nowrap;
      transition:background-color .16s ease,color .16s ease;
    }
    body.wayon-workbench #list .ux-roster-btn.on .ux-roster-sub:not(.is-ready):not(.is-urgent):not(.is-online){
      background:var(--wayon-panel-bg);
      color:var(--fg);
    }
    body.wayon-workbench #list .ux-roster-sub.is-ready{
      background:var(--wayon-sage-pill);
      color:var(--wayon-sage);
    }
    body.wayon-workbench #list .ux-roster-sub.is-urgent{
      background:var(--wayon-urgent-soft);
      color:var(--wayon-urgent);
    }
    body.wayon-workbench #list .ux-roster-sub.is-online{
      background:var(--wayon-online-pill);
      color:var(--wayon-online);
    }
    body.wayon-workbench #list .ux-roster-cnt{
      flex:0 0 auto;
      display:inline-flex;
      align-items:center;
      justify-content:center;
      height:18px;
      padding:0 5px;
      border-radius:999px;
      background:var(--word-blue-soft,rgba(15,108,189,.12));
      color:var(--word-blue-deep,var(--word-blue,#0F6CBD));
      font-size:10px;
      font-weight:650;
      font-variant-numeric:tabular-nums;
      line-height:1;
      white-space:nowrap;
    }
    @keyframes ux-cmdk-pulse{
      0%{box-shadow:0 0 0 3px var(--word-blue-soft,rgba(15,108,189,.24)),0 0 0 1.5px var(--word-blue,#0F6CBD)}
      100%{box-shadow:var(--word-page-shadow,0 2px 8px rgba(15,35,65,.05))}
    }
    body.wayon-workbench #list .item.ux-cmdk-hit{
      animation:ux-cmdk-pulse .65s cubic-bezier(0.23,1,0.32,1) both;
    }
    @media(prefers-reduced-motion:reduce){
      body.wayon-workbench #list .item.ux-cmdk-hit{animation:none!important}
    }

    /* Center Panel Empty Celebration State */
    body.wayon-workbench #list .ux-stage-empty{
      width:100%;
      max-width:380px;
      margin:auto;
      padding:40px 24px;
      border-radius:18px;
      background:transparent;
      box-shadow:none;
      text-align:center;
      display:flex;
      flex-direction:column;
      align-items:center;
      gap:10px;
      animation:ux-stage-rise .32s cubic-bezier(.22,1,.36,1) both;
    }
    body.wayon-workbench #list .ux-stage-empty-icon{
      width:44px;
      height:44px;
      border-radius:50%;
      background:var(--wayon-sage-pill);
      color:var(--wayon-sage);
      display:inline-flex;
      align-items:center;
      justify-content:center;
    }
    body.wayon-workbench #list .ux-stage-empty-icon::before{
      content:'';
      width:20px;
      height:20px;
      background:currentColor;
      mask:var(--wayon-icon-check) center/contain no-repeat;
      -webkit-mask:var(--wayon-icon-check) center/contain no-repeat;
    }
    body.wayon-workbench #list .ux-stage-empty b{
      font-family:var(--wayon-name-font);
      font-size:19px;
      font-weight:700;
      color:var(--fg);
      letter-spacing:-.01em;
    }
    body.wayon-workbench #list .ux-stage-empty span{
      font-size:13px;
      color:var(--muted);
    }
    /* All-done celebration card for Notice & Quiz when all cards are folded to the right rail */
    body.wayon-workbench #list>.ux-all-done,
    body.wayon-workbench[data-mode=quiz] #list .quiz>.ux-all-done{
      grid-column:1;
      min-height:min(420px,calc(100dvh - 220px));
      background:var(--wayon-panel-bg);
      border:1px solid var(--wayon-panel-border);
      border-radius:var(--wayon-r-panel);
      box-shadow:var(--wayon-panel-shadow);
      display:flex;
      align-items:center;
      justify-content:center;
      padding:32px 24px;
      min-width:0;
    }

    /* Right Panel Proxy Card for an Expanded Completed Student */
    body.wayon-workbench #list .ux-folded-rail>.ux-rail-open{
      width:100%;
      min-height:40px;
      margin:0;
      padding:9px 12px;
      border:0;
      border-radius:var(--wayon-r-inner);
      display:flex;
      align-items:center;
      justify-content:center;
      gap:7px;
      background:var(--wayon-sage-bg);
      box-shadow:0 0 0 1px var(--wayon-sage-ring);
      color:var(--fg);
      cursor:pointer;
      overflow:hidden;
      transition:transform .18s cubic-bezier(.22,1,.36,1),background-color .16s ease,box-shadow .18s cubic-bezier(.22,1,.36,1);
    }
    body.wayon-workbench #list .ux-folded-rail>.ux-rail-open::before{
      content:'';
      flex:0 0 auto;
      width:6px;
      height:6px;
      border-radius:50%;
      background:var(--wayon-sage);
    }
    body.wayon-workbench #list .ux-folded-rail>.ux-rail-open.on{
      background:var(--wayon-brand-soft);
      transform:none;
      box-shadow:0 0 0 1.5px var(--wayon-brand);
    }
    @media(hover:hover){
      body.wayon-workbench #list .ux-folded-rail>.ux-rail-open:not(.on):hover{
        background:var(--wayon-brand-soft);
        box-shadow:0 0 0 1px var(--wayon-brand-ring);
      }
    }

    /* Smooth 60fps Compositor Animations (transform + opacity only, GPU-accelerated) */
    @keyframes ux-stage-from-left{
      from{opacity:0;transform:translate3d(-16px,5px,0) scale(.986)}
      to{opacity:1;transform:translate3d(0,0,0) scale(1)}
    }
    @keyframes ux-stage-from-right{
      from{opacity:0;transform:translate3d(16px,5px,0) scale(.986)}
      to{opacity:1;transform:translate3d(0,0,0) scale(1)}
    }
    @keyframes ux-stage-rise{
      from{opacity:0;transform:translate3d(0,14px,0) scale(.984)}
      to{opacity:1;transform:translate3d(0,0,0) scale(1)}
    }
    @keyframes ux-card-fly-out{
      from{opacity:1;transform:translate3d(0,0,0) scale(1)}
      to{opacity:.25;transform:translate3d(28px,-4px,0) scale(.965)}
    }
    @keyframes ux-rail-arrive{
      0%{opacity:0;transform:translate3d(-28px,0,0) scale(.9)}
      65%{opacity:1;transform:translate3d(2px,0,0) scale(1.015)}
      100%{opacity:1;transform:translate3d(0,0,0) scale(1)}
    }
    @keyframes ux-rail-bloom{
      0%{box-shadow:inset 0 1px 0 var(--apple-card-rim),0 0 0 4px var(--wayon-sage-pill),0 0 0 1.5px var(--wayon-sage)}
      100%{box-shadow:inset 0 1px 0 var(--apple-card-rim),0 2px 8px -2px var(--apple-card-shadow-1),0 0 0 1px var(--wayon-sage-ring)}
    }
    body.wayon-workbench #list .item.ux-anim-from-left{animation:ux-stage-from-left .26s cubic-bezier(.22,1,.36,1) both}
    body.wayon-workbench #list .item.ux-anim-from-right{animation:ux-stage-from-right .26s cubic-bezier(.22,1,.36,1) both}
    body.wayon-workbench #list .item.ux-anim-next{animation:ux-stage-rise .3s cubic-bezier(.22,1,.36,1) both}
    body.wayon-workbench #list .item.ux-anim-fly-out{animation:ux-card-fly-out .18s cubic-bezier(.4,0,.2,1) forwards;pointer-events:none}
    body.wayon-workbench #list .ux-folded-rail>.item.folded.ux-anim-rail-in{
      animation:ux-rail-arrive .38s cubic-bezier(.22,1,.36,1) both,ux-rail-bloom .75s ease-out both!important;
    }
    @media(prefers-reduced-motion:reduce){
      ::view-transition-old(ux-stage-card),
      ::view-transition-new(ux-stage-card){animation:none!important}
      body.wayon-workbench #list .item.ux-anim-from-left,
      body.wayon-workbench #list .item.ux-anim-from-right,
      body.wayon-workbench #list .item.ux-anim-next,
      body.wayon-workbench #list .item.ux-anim-fly-out,
      body.wayon-workbench #list .ux-folded-rail>.item.folded.ux-anim-rail-in,
      body.wayon-workbench #list .ux-stage-empty{animation:none!important}
    }

    /* Portrait card shell with container queries (natural content height, zero artificial blank void) */
    body.wayon-workbench[data-mode=plan] #list .item:not(.folded),
    body.wayon-workbench[data-mode=done] #list .item:not(.folded),
    body.wayon-workbench[data-mode=notice] #list .item:not(.folded),
    body.wayon-workbench[data-mode=chasing] #list .item:not(.folded){
      container-type:inline-size;
      display:flex!important;
      flex-direction:column!important;
      gap:12px!important;
      padding:20px 20px 16px!important;
      border-radius:var(--wayon-r-panel)!important;
      min-width:0!important;
    }

    /* Editorial stacked card header with soft tinted edge-to-edge card cap & serif student name */
    body.wayon-workbench[data-mode=plan] #list .item:not(.folded) .head,
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .head,
    body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .head,
    body.wayon-workbench[data-mode=chasing] #list .item:not(.folded) .head{
      display:flex!important;
      flex-wrap:wrap!important;
      align-items:center!important;
      justify-content:flex-start!important;
      gap:5px 8px!important;
      margin:-20px -20px 0!important;
      padding:16px 20px 13px!important;
      border-radius:var(--wayon-r-panel) var(--wayon-r-panel) 0 0!important;
      background:var(--wayon-card-head-bg)!important;
      border-bottom:1px solid var(--wayon-card-head-line)!important;
    }
    body.wayon-workbench[data-mode=plan] #list .item.copied:not(.folded) .head,
    body.wayon-workbench[data-mode=done] #list .item.copied:not(.folded) .head,
    body.wayon-workbench[data-mode=notice] #list .item.copied:not(.folded) .head,
    body.wayon-workbench[data-mode=chasing] #list .item.copied:not(.folded) .head{
      background:var(--wayon-card-head-copied)!important;
      border-bottom-color:var(--wayon-card-head-copied-line)!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .item:not(.folded) .head:has(>.name[style*="bad"]){
      background:var(--wayon-card-head-urgent)!important;
      border-bottom-color:var(--wayon-card-head-urgent-line)!important;
    }
    body.wayon-workbench #list .item:not(.folded) .head>.name{
      flex:1 0 100%!important;
      order:0!important;
      font-family:var(--wayon-name-font)!important;
      font-size:21px!important;
      font-weight:700!important;
      letter-spacing:-.015em!important;
      line-height:1.3!important;
      font-variant-numeric:lining-nums tabular-nums!important;
      color:var(--fg)!important;
      text-align:left!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .item:not(.folded) .head>.name{
      font-size:19.5px!important;
      line-height:1.32!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .item:not(.folded) .head>.name[style*="bad"]{
      color:var(--wayon-urgent,#DC2626)!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .item:not(.folded):has(>.head>.name[style*="bad"]){
      border-color:rgba(220,38,38,0.28)!important;
    }
    @container (inline-size < 270px){
      body.wayon-workbench #list .item:not(.folded) .head>.name{font-size:20px!important}
    }
    body.wayon-workbench #list .item:not(.folded) .head>.online-badge{
      order:1!important;
      flex:0 0 auto!important;
      display:inline-flex;
      align-items:center;
      gap:5px;
      height:22px;
      padding:0 9px;
      border-radius:999px;
      background:var(--wayon-online-pill);
      color:var(--wayon-online);
      border:1px solid var(--wayon-online-ring);
      font-size:11.5px;
      font-weight:650;
      letter-spacing:.01em;
      line-height:1;
      white-space:nowrap;
    }
    body.wayon-workbench #list .item:not(.folded) .head>.online-badge::before{
      content:'';
      width:6px;
      height:6px;
      border-radius:50%;
      background:var(--wayon-online-bar);
      flex:0 0 auto;
    }
    body.wayon-workbench #list .item:not(.folded) .head>.meta{
      flex:0 1 auto!important;
      order:1!important;
      font-size:12px!important;
      font-weight:500!important;
      color:var(--muted)!important;
      letter-spacing:.005em!important;
      text-align:left!important;
    }
    body.wayon-workbench #list .item:not(.folded) .head>.state{
      order:2!important;
      margin-inline-start:auto!important;
      font-size:11px!important;
      padding:2px 9px!important;
      background:var(--wayon-sage-pill)!important;
      color:var(--wayon-sage)!important;
      font-weight:600!important;
    }
    body.wayon-workbench #list .item:not(.folded) .ux-card-prog{
      flex:1 0 100%;
      order:3;
      height:3px;
      margin-top:4px;
      border-radius:999px;
      background:var(--wayon-card-head-line);
      overflow:hidden;
    }
    body.wayon-workbench #list .item:not(.folded) .ux-card-prog>i{
      display:block;
      height:100%;
      width:0;
      border-radius:999px;
      background:var(--wayon-brand);
      transition:background-color 180ms cubic-bezier(0.23,1,0.32,1);
    }
    body.wayon-workbench #list .item:not(.folded) .ux-card-prog[data-complete="1"]>i{background:var(--wayon-sage)}

    /* Status chips & card body fill */
    body.wayon-workbench[data-mode=plan] #list .item:not(.folded) .ux-assign,
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .ux-assign{margin:-2px 0 0!important}
    body.wayon-workbench[data-mode=plan] #list .item:not(.folded)>pre,
    body.wayon-workbench[data-mode=notice] #list .item:not(.folded)>pre{
      flex:1 1 auto!important;
      margin:0!important;
      padding:14px 15px!important;
      font-size:13.5px!important;
      line-height:1.72!important;
      border-radius:var(--wayon-r-inner)!important;
      background:var(--wayon-pre-bg)!important;
      box-shadow:inset 0 0 0 .5px var(--wayon-card-head-line)!important;
    }
    body.wayon-workbench[data-mode=plan] #list .item:not(.folded)>pre{
      flex:0 0 auto!important;
    }
    /* Embedded quiz preparation panel inside plan / done center stage */
    body.wayon-workbench[data-mode=plan] #list.ux-focus-layout>.ux-focus-stage>.ux-plan-quiz,
    body.wayon-workbench[data-mode=done] #list.ux-focus-layout>.ux-focus-stage>.ux-plan-quiz{
      flex:1 1 auto;
      display:flex;
      flex-direction:column;
      gap:12px;
      min-width:0;
      padding:18px 28px 22px;
      border-top:1px solid var(--wayon-divider);
      background:transparent;
      box-sizing:border-box;
    }
    /* Desktop >=1120px Done mode dual-column card: full-width header, left task checklist + foot, right embedded quiz/mounts panel */
    @media(min-width:1120px){
      body.wayon-workbench[data-mode=done] #list.ux-focus-layout>.ux-focus-stage:has(>.item:not(.folded):not([data-ux-stage-hidden="1"])):has(>.ux-plan-quiz){
        display:grid!important;
        grid-template-columns:minmax(270px,0.96fr) minmax(328px,1.04fr)!important;
        grid-template-rows:auto auto auto 1fr auto auto!important;
        align-items:stretch!important;
        column-gap:0!important;
        row-gap:0!important;
      }
      body.wayon-workbench[data-mode=done] #list.ux-focus-layout>.ux-focus-stage:has(>.item:not(.folded):not([data-ux-stage-hidden="1"])):has(>.ux-plan-quiz)>.item:not(.folded):not([data-ux-stage-hidden="1"]){
        display:contents!important;
      }
      body.wayon-workbench[data-mode=done] #list.ux-focus-layout>.ux-focus-stage:has(>.item:not(.folded):not([data-ux-stage-hidden="1"])):has(>.ux-plan-quiz)>.item:not(.folded):not([data-ux-stage-hidden="1"])>*{
        grid-column:1!important;
        margin-left:0!important;
        margin-right:0!important;
        padding-left:24px!important;
        padding-right:20px!important;
        box-sizing:border-box!important;
        min-width:0!important;
      }
      body.wayon-workbench[data-mode=done] #list.ux-focus-layout>.ux-focus-stage:has(>.item:not(.folded):not([data-ux-stage-hidden="1"])):has(>.ux-plan-quiz)>.item:not(.folded):not([data-ux-stage-hidden="1"])>.head{
        grid-column:1 / -1!important;
        grid-row:1!important;
        margin:0!important;
        padding:20px 26px 14px!important;
        border-radius:0!important;
        background:transparent!important;
        border-bottom:1px solid var(--wayon-divider)!important;
      }
      body.wayon-workbench[data-mode=done] #list.ux-focus-layout>.ux-focus-stage:has(>.item:not(.folded):not([data-ux-stage-hidden="1"])):has(>.ux-plan-quiz)>.item:not(.folded):not([data-ux-stage-hidden="1"])>.ux-assign{
        grid-row:2!important;
        margin:0!important;
        padding-top:16px!important;
        padding-bottom:6px!important;
      }
      body.wayon-workbench[data-mode=done] #list.ux-focus-layout>.ux-focus-stage:has(>.item:not(.folded):not([data-ux-stage-hidden="1"])):has(>.ux-plan-quiz)>.item:not(.folded):not([data-ux-stage-hidden="1"])>.task-editor{
        grid-row:3!important;
        margin:8px 20px 6px 24px!important;
        padding:12px 14px!important;
      }
      body.wayon-workbench[data-mode=done] #list.ux-focus-layout>.ux-focus-stage:has(>.item:not(.folded):not([data-ux-stage-hidden="1"])):has(>.ux-plan-quiz)>.item:not(.folded):not([data-ux-stage-hidden="1"])>.tasks{
        grid-row:4!important;
        padding-top:10px!important;
        padding-bottom:12px!important;
      }
      body.wayon-workbench[data-mode=done] #list.ux-focus-layout>.ux-focus-stage:has(>.item:not(.folded):not([data-ux-stage-hidden="1"])):has(>.ux-plan-quiz)>.item:not(.folded):not([data-ux-stage-hidden="1"])>.ux-card-foot{
        grid-row:5!important;
        margin:0!important;
        padding:12px 20px 18px 24px!important;
        border-top:1px solid var(--wayon-card-head-line)!important;
        align-self:end!important;
      }
      body.wayon-workbench[data-mode=done] #list.ux-focus-layout>.ux-focus-stage:has(>.item:not(.folded):not([data-ux-stage-hidden="1"])):has(>.ux-plan-quiz)>.ux-plan-quiz{
        grid-column:2!important;
        grid-row:2 / 7!important;
        border-top:0!important;
        border-left:1px solid var(--wayon-divider)!important;
        padding:16px 20px 20px!important;
        min-width:0!important;
        align-self:stretch!important;
      }
      body.wayon-workbench[data-mode=done] #list.ux-focus-layout>.ux-focus-stage>.ux-plan-quiz .vq-bar{
        flex-wrap:wrap;
        gap:8px;
      }
      body.wayon-workbench[data-mode=done] #list.ux-focus-layout>.ux-focus-stage>.ux-plan-quiz .vq-bar .vq-tabs{
        width:100%!important;
        max-width:100%!important;
        overflow-x:auto;
        scrollbar-width:none;
        -webkit-overflow-scrolling:touch;
        flex:1 1 100%!important;
      }
      body.wayon-workbench[data-mode=done] #list.ux-focus-layout>.ux-focus-stage>.ux-plan-quiz .vq-bar .vq-tabs::-webkit-scrollbar{display:none}
      body.wayon-workbench[data-mode=done] #list.ux-focus-layout>.ux-focus-stage>.ux-plan-quiz .vq-bar .vq-tabs button{
        padding:0 5px!important;
        font-size:12px!important;
        white-space:nowrap!important;
        flex:1 1 auto!important;
      }
    }
    @media(min-width:1024px) and (max-width:1199px){
      body.wayon-workbench[data-mode=plan] #list.ux-focus-layout>.ux-focus-stage>.item:not(.folded),
      body.wayon-workbench[data-mode=done] #list.ux-focus-layout>.ux-focus-stage>.item:not(.folded){
        padding:20px 24px 14px!important;
      }
      body.wayon-workbench[data-mode=plan] #list.ux-focus-layout>.ux-focus-stage>.ux-plan-quiz,
      body.wayon-workbench[data-mode=done] #list.ux-focus-layout>.ux-focus-stage>.ux-plan-quiz{
        padding:16px 24px 20px;
      }
    }
    body.wayon-workbench .ux-plan-quiz.is-mobile{
      position:relative;
      flex:0 0 auto;
      display:flex;
      flex-direction:column;
      gap:0;
      width:100%;
      max-width:100%;
      min-width:0;
      margin-top:12px;
      padding:10px 0 0;
      border-top:1px solid var(--apple-hairline);
      background:transparent;
      box-sizing:border-box;
      overflow-x:clip;
    }
    body.wayon-workbench .ux-plan-quiz.is-mobile.is-open{
      gap:10px;
    }
    body.wayon-workbench .ux-plan-quiz-toggle{
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:10px;
      width:100%;
      min-height:36px;
      padding:0;
      border:0;
      background:transparent;
      color:var(--fg);
      font:inherit;
      cursor:pointer;
      text-align:left;
      -webkit-tap-highlight-color:transparent;
    }
    body.wayon-workbench .ux-plan-quiz-toggle-main{
      display:inline-flex;
      align-items:center;
      gap:8px;
      min-width:0;
    }
    body.wayon-workbench .ux-plan-quiz-toggle-main>b{
      font-size:14px;
      font-weight:650;
      letter-spacing:-.01em;
      color:var(--fg);
      line-height:1.2;
    }
    body.wayon-workbench .ux-plan-quiz-chev{
      display:inline-flex;
      align-items:center;
      justify-content:center;
      width:38px;
      height:32px;
      color:var(--muted);
      flex:none;
    }
    body.wayon-workbench .ux-plan-quiz-chev svg{
      width:16px;
      height:16px;
      display:block;
      transition:transform .18s var(--apple-ease,ease);
      pointer-events:none;
    }
    body.wayon-workbench .ux-plan-quiz.is-mobile.is-open .ux-plan-quiz-chev svg{
      transform:rotate(90deg);
    }
    body.wayon-workbench .ux-plan-quiz-body{
      display:flex;
      flex-direction:column;
      gap:10px;
      min-width:0;
      max-width:100%;
      box-sizing:border-box;
    }
    body.wayon-workbench .ux-plan-quiz-body[hidden]{
      display:none!important;
    }
    body.wayon-workbench .ux-plan-quiz.is-mobile .ux-plan-quiz-head:not(:has(.ux-plan-quiz-members)):not(:has(.ux-plan-quiz-head-acts>*)){
      display:none!important;
    }
    body.wayon-workbench .ux-plan-quiz.is-mobile .ux-plan-quiz-head:not(:has(.ux-plan-quiz-members)) .ux-plan-quiz-title{
      display:none!important;
    }
    body.wayon-workbench .ux-plan-quiz.is-mobile .ux-plan-quiz-head:not(:has(.ux-plan-quiz-members)) .ux-plan-quiz-head-acts{
      margin-left:auto!important;
    }
    body.wayon-workbench .ux-plan-quiz.is-mobile.is-open .ux-plan-quiz-head:not(:has(.ux-plan-quiz-members)){
      position:absolute!important;
      top:12px!important;
      right:40px!important;
      z-index:2!important;
      width:auto!important;
      min-height:32px!important;
      margin:0!important;
      padding:0!important;
    }
    @media(max-width:1023px){
      body.wayon-workbench #list .item:not(.folded)>.ux-card-foot{order:80!important}
      body.wayon-workbench #list .item:not(.folded)>.ux-plan-quiz.is-mobile{order:90!important}
      body.wayon-workbench[data-mode=plan] #list.ux-focus-layout>.ux-focus-stage>.ux-plan-quiz,
      body.wayon-workbench[data-mode=done] #list.ux-focus-layout>.ux-focus-stage>.ux-plan-quiz{
        display:none!important;
      }
      body.wayon-workbench .ux-plan-quiz .vq-done{
        margin:0!important;
        width:100%!important;
        padding:10px 9px 10px 12px!important;
        border-radius:12px!important;
        box-sizing:border-box!important;
      }
    }
    /* Compact buttonized pre-class word picker + copy button living inside .ux-card-foot on offline notice cards */
    body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-card-foot:has(>.ux-notice-prequiz){
      display:flex!important;
      align-items:center!important;
      justify-content:flex-end!important;
      flex-wrap:wrap!important;
      gap:8px!important;
      width:100%!important;
      box-sizing:border-box!important;
    }
    body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-card-foot>.ux-notice-prequiz{
      display:inline-flex;
      align-items:center;
      flex-wrap:wrap;
      gap:6px;
      margin:0 auto 0 0;
      min-width:0;
      flex:1 1 auto;
    }
    body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-notice-prequiz-pair{
      display:inline-flex;
      align-items:center;
      gap:5px;
      min-width:0;
    }
    body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-notice-prequiz-btn{
      display:inline-flex;
      align-items:center;
      gap:6px;
      height:34px;
      min-height:34px;
      padding:0 12px;
      border:1px solid var(--line-strong);
      border-radius:999px;
      background:var(--card);
      color:var(--fg-secondary);
      font:inherit;
      font-size:12.5px;
      font-weight:550;
      cursor:pointer;
      white-space:nowrap;
      transition:border-color .15s ease,background-color .15s ease,color .15s ease,transform .12s ease;
    }
    body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-notice-prequiz-btn:hover{
      border-color:var(--wayon-ink,#18181b);
      background:var(--code-bg);
      color:var(--fg);
    }
    body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-notice-prequiz-btn:active{
      transform:scale(.96);
    }
    body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-notice-prequiz-btn.is-set{
      border-color:var(--done-border);
      background:var(--done-bg);
      color:var(--done-dark);
      font-weight:600;
    }
    body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-notice-prequiz-btn .cnt{
      font-size:12px;
      font-weight:650;
      font-variant-numeric:tabular-nums;
      opacity:.9;
    }
    body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-notice-prequiz-btn .cnt:empty{
      display:none;
    }
    body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-notice-prequiz-copy{
      display:inline-flex;
      align-items:center;
      justify-content:center;
      width:34px;
      min-width:34px;
      height:34px;
      min-height:34px;
      padding:0;
      border:1px solid var(--line-strong);
      border-radius:999px;
      background:var(--card);
      color:var(--fg-secondary);
      cursor:pointer;
      flex:none;
      transition:border-color .15s ease,background-color .15s ease,color .15s ease,transform .12s ease;
    }
    body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-notice-prequiz-copy[hidden]{
      display:none!important;
    }
    body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-notice-prequiz-copy svg{
      width:14.5px;
      height:14.5px;
      display:block;
      pointer-events:none;
    }
    body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-notice-prequiz-copy:hover{
      border-color:var(--wayon-ink,#18181b);
      background:var(--code-bg);
      color:var(--fg);
    }
    body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-notice-prequiz-copy.is-copied{
      border-color:var(--done-border);
      background:var(--done-bg);
      color:var(--done-dark);
    }
    body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-notice-prequiz-copy:active{
      transform:scale(.94);
    }
    body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-notice-prequiz.is-group .ux-notice-prequiz-btn{
      height:28px;
      min-height:28px;
      padding:0 10px;
      font-size:12px;
    }
    body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-notice-prequiz.is-group .ux-notice-prequiz-copy{
      width:28px;
      min-width:28px;
      height:28px;
      min-height:28px;
    }
    body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-notice-prequiz.is-group .ux-notice-prequiz-copy svg{
      width:13px;
      height:13px;
    }
    @media(max-width:599px){
      body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-notice-prequiz-btn{height:38px;min-height:38px}
      body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-notice-prequiz-copy{width:38px;min-width:38px;height:38px;min-height:38px}
      body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-notice-prequiz.is-group .ux-notice-prequiz-btn{height:34px;min-height:34px;padding:0 11px;font-size:12.5px}
      body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-notice-prequiz.is-group .ux-notice-prequiz-copy{width:34px;min-width:34px;height:34px;min-height:34px}
      body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-notice-prequiz.is-group .ux-notice-prequiz-copy svg{width:14px;height:14px}
    }
    body.wayon-workbench .ux-plan-quiz-head{
      display:flex;
      align-items:center;
      justify-content:space-between;
      flex-wrap:wrap;
      gap:6px 8px;
      min-height:30px;
      min-width:0;
      box-sizing:border-box;
    }
    body.wayon-workbench .ux-plan-quiz:not(.is-mobile) .ux-plan-quiz-head{
      padding:0 10px 0 2px;
    }
    body.wayon-workbench .ux-plan-quiz-title{
      display:inline-flex;
      align-items:center;
      flex-wrap:wrap;
      gap:8px;
      min-width:0;
    }
    body.wayon-workbench .ux-plan-quiz-title>b{
      font-size:14px;
      font-weight:650;
      letter-spacing:-.01em;
      color:var(--fg);
      line-height:1.2;
      white-space:nowrap;
    }
    body.wayon-workbench .ux-plan-quiz-head-acts{
      display:inline-flex;
      align-items:center;
      justify-content:flex-end;
      gap:4px;
      margin-left:auto;
      flex:0 0 auto;
      min-width:0;
    }
    body.wayon-workbench .ux-plan-quiz-head-acts:empty{
      display:none;
    }
    body.wayon-workbench .ux-plan-quiz-members{
      display:inline-flex;
      align-items:center;
      gap:2px;
      padding:2px;
      border-radius:999px;
      background:var(--apple-seg-track);
      flex-wrap:wrap;
    }
    body.wayon-workbench .ux-plan-quiz-members button{
      height:24px;
      min-height:24px;
      padding:0 10px;
      border:0;
      border-radius:999px;
      background:transparent;
      color:var(--muted);
      font:inherit;
      font-size:12px;
      font-weight:500;
      cursor:pointer;
      white-space:nowrap;
      transition:background-color .16s cubic-bezier(.23,1,.32,1),color .16s cubic-bezier(.23,1,.32,1),box-shadow .16s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1);
    }
    body.wayon-workbench .ux-plan-quiz-members button:active{transform:scale(.97)}
    body.wayon-workbench .ux-plan-quiz-members button.on{
      background:var(--card);
      color:var(--fg);
      font-weight:600;
      box-shadow:0 1px 2px rgba(0,0,0,.1);
    }
    body.wayon-workbench .ux-plan-quiz-meta{
      display:inline-flex;
      align-items:center;
      flex-wrap:wrap;
      gap:6px 8px;
      margin-left:auto;
      min-width:0;
    }
    body.wayon-workbench .ux-plan-quiz-session{
      display:inline-flex;
      align-items:center;
      flex-wrap:wrap;
      gap:5px;
      font-size:12px;
      color:var(--muted);
    }
    body.wayon-workbench .ux-plan-quiz-session>span{
      white-space:nowrap;
    }
    body.wayon-workbench .ux-plan-quiz-hint{
      font-size:11.5px;
      color:var(--muted);
      white-space:nowrap;
    }
    body.wayon-workbench .ux-plan-quiz .vq{
      margin:0!important;
      padding:0!important;
      border:0!important;
      background:transparent!important;
      display:flex;
      flex-direction:column;
      gap:10px;
      min-width:0;
    }
    body.wayon-workbench .ux-plan-quiz .vq-bar{
      display:flex!important;
      align-items:center!important;
      flex-wrap:wrap!important;
      gap:8px!important;
      width:100%!important;
      min-width:0!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-bar .vq-tabs{
      display:flex!important;
      width:100%!important;
      max-width:100%!important;
      align-items:center!important;
      justify-content:space-between!important;
      flex-wrap:nowrap!important;
      gap:2px!important;
      border:0!important;
      border-radius:11px!important;
      padding:3px!important;
      background:var(--apple-seg-track)!important;
      margin:0!important;
      overflow-x:auto;
      scrollbar-width:none;
      box-sizing:border-box!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-bar .vq-tabs::-webkit-scrollbar{display:none}
    body.wayon-workbench .ux-plan-quiz .vq-bar .vq-tabs button{
      flex:1 1 auto!important;
      min-width:0!important;
      display:inline-flex!important;
      align-items:center!important;
      justify-content:center!important;
      gap:3px!important;
      border:0!important;
      border-radius:8.5px!important;
      min-height:28px!important;
      height:28px!important;
      padding:0 5px!important;
      font-size:12px!important;
      font-weight:500!important;
      line-height:1!important;
      white-space:nowrap!important;
      background:transparent;
      color:var(--muted);
      transition:background-color .16s cubic-bezier(.23,1,.32,1),color .16s cubic-bezier(.23,1,.32,1),box-shadow .16s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1);
    }
    body.wayon-workbench .ux-plan-quiz .vq-bar .vq-tabs button:active{
      transform:scale(.97);
    }
    body.wayon-workbench .ux-plan-quiz .vq-bar .vq-tabs button .vq-tab-cnt{
      font-size:10.5px!important;
      font-weight:600!important;
      font-variant-numeric:tabular-nums!important;
      opacity:.8!important;
      line-height:1!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-bar .vq-tabs button[data-quiz-state="pending"]{
      background:var(--vq-pending-bg,rgba(255,59,48,.11))!important;
      color:var(--vq-pending-fg,#D70015)!important;
      font-weight:550!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-bar .vq-tabs button[data-quiz-state="done"]{
      background:var(--done-bg,rgba(52,199,89,.13))!important;
      color:var(--done-dark,#1B7F37)!important;
      font-weight:550!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-bar .vq-tabs button.on{
      background:var(--card)!important;
      color:var(--fg)!important;
      font-weight:600!important;
      box-shadow:0 1px 3px rgba(0,0,0,.1)!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-bar .vq-tabs button.on[data-quiz-state="pending"]{
      background:var(--card)!important;
      color:var(--vq-pending-fg,#D70015)!important;
      box-shadow:0 1px 3px rgba(0,0,0,.1)!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-bar .vq-tabs button.on[data-quiz-state="done"]{
      background:var(--card)!important;
      color:var(--done-dark,#1B7F37)!important;
      box-shadow:0 1px 3px rgba(0,0,0,.1)!important;
    }
    body.wayon-workbench .ux-plan-quiz-head-acts .vq-actions>.vq-bundle-share:not(:first-child),
    body.wayon-workbench .vq-bar .vq-actions>.vq-bundle-share:not(:first-child){
      position:relative!important;
      margin-left:6px!important;
    }
    body.wayon-workbench .ux-plan-quiz-head-acts .vq-actions>.vq-bundle-share:not(:first-child)::before,
    body.wayon-workbench .vq-bar .vq-actions>.vq-bundle-share:not(:first-child)::before{
      content:''!important;
      position:absolute!important;
      left:-5px!important;
      top:7px!important;
      bottom:7px!important;
      width:1px!important;
      background:var(--word-divider,var(--line))!important;
      pointer-events:none!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-bar .vq-tabs button::after,
    body.wayon-workbench .ux-plan-quiz .vq-bar .vq-tabs button.on::after{
      display:none!important;
      content:none!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-bar .vq-actions{
      display:inline-flex!important;
      align-items:center!important;
      gap:4px!important;
      margin:0 0 0 auto!important;
      flex:0 0 auto!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-bar .vq-actions:empty{
      display:none!important;
    }
    /* Header & utility ghost icon buttons (28px, restrained, no heavy black circles) */
    body.wayon-workbench .ux-plan-quiz-head-acts button.fb-icon-btn:not(.vq-primary-add),
    body.wayon-workbench .ux-plan-quiz .vq-actions button.fb-icon-btn:not(.vq-primary-add),
    body.wayon-workbench .ux-plan-quiz .mr-bar-actions button.fb-icon-btn.wayon-icon-btn:not(.vq-primary-add),
    body.wayon-workbench .ux-plan-quiz .mr-row-acts button.fb-icon-btn.wayon-icon-btn,
    body.wayon-workbench .ux-plan-quiz .vq-result-actions button.fb-icon-btn:not(.pri):not(.vq-copy-res){
      width:28px!important;
      min-width:28px!important;
      height:28px!important;
      min-height:28px!important;
      margin:0!important;
      padding:0!important;
      border:0!important;
      border-radius:8px!important;
      background:transparent!important;
      color:var(--fg-secondary)!important;
      box-shadow:none!important;
      box-sizing:border-box!important;
      display:inline-flex!important;
      align-items:center!important;
      justify-content:center!important;
      transition:background-color .16s cubic-bezier(.23,1,.32,1),color .16s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-done .vq-copy-res,
    body.wayon-workbench .ux-plan-quiz .vq-result-actions button.fb-icon-btn.pri{
      width:30px!important;
      min-width:30px!important;
      height:30px!important;
      min-height:30px!important;
      margin:0!important;
      padding:0!important;
      border:0!important;
      border-radius:999px!important;
      background:var(--wayon-ink)!important;
      color:var(--wayon-ink-fg)!important;
      box-shadow:0 2px 8px -2px rgba(15,23,42,.22)!important;
      box-sizing:border-box!important;
      display:inline-flex!important;
      align-items:center!important;
      justify-content:center!important;
      transition:background-color .16s cubic-bezier(.23,1,.32,1),color .16s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-done .vq-copy-res[data-copied="1"],
    body.wayon-workbench .ux-plan-quiz .vq-result-actions button.fb-icon-btn.pri[data-copied="1"]{
      background:var(--done-bg)!important;
      color:var(--done-dark)!important;
      box-shadow:none!important;
    }
    body.wayon-workbench .ux-plan-quiz-head-acts button.fb-icon-btn:not(.vq-primary-add) svg,
    body.wayon-workbench .ux-plan-quiz .vq-actions button.fb-icon-btn:not(.vq-primary-add) svg,
    body.wayon-workbench .ux-plan-quiz .vq-ready:not(.vq-done)>button.fb-icon-btn:not(.vq-start) svg,
    body.wayon-workbench .ux-plan-quiz .vq-result-actions button.fb-icon-btn svg{
      width:15px!important;
      height:15px!important;
      flex:none!important;
    }
    body.wayon-workbench .ux-plan-quiz-head-acts button.fb-icon-btn:active,
    body.wayon-workbench .ux-plan-quiz .vq-actions button.fb-icon-btn:active,
    body.wayon-workbench .ux-plan-quiz .mr-bar-actions button.fb-icon-btn.wayon-icon-btn:active,
    body.wayon-workbench .ux-plan-quiz .mr-row-acts button.fb-icon-btn.wayon-icon-btn:active,
    body.wayon-workbench .ux-plan-quiz .vq-paste .vq-paste-add:active,
    body.wayon-workbench .ux-plan-quiz .vq-ready:not(.vq-done)>button.fb-icon-btn:active,
    body.wayon-workbench .ux-plan-quiz .vq-result-actions button.fb-icon-btn:active{
      transform:scale(.97)!important;
    }
    /* Header add button matches adjacent 28px ghost icon buttons (icon-only + hover tooltip) */
    body.wayon-workbench .ux-plan-quiz-head-acts .vq-primary-add,
    body.wayon-workbench .ux-plan-quiz .ux-plan-quiz-head-acts button.fb-icon-btn.wayon-icon-btn.vq-primary-add,
    body.wayon-workbench .ux-plan-quiz .vq-bar .vq-actions .vq-primary-add{
      width:28px!important;
      min-width:28px!important;
      height:28px!important;
      min-height:28px!important;
      margin:0!important;
      padding:0!important;
      gap:0!important;
      border:0!important;
      border-radius:8px!important;
      background:transparent!important;
      color:var(--fg-secondary)!important;
      box-shadow:none!important;
      display:inline-flex!important;
      align-items:center!important;
      justify-content:center!important;
      box-sizing:border-box!important;
      transition:background-color .16s cubic-bezier(.23,1,.32,1),color .16s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)!important;
    }
    body.wayon-workbench .ux-plan-quiz-head-acts .vq-primary-add svg,
    body.wayon-workbench .ux-plan-quiz .ux-plan-quiz-head-acts button.fb-icon-btn.wayon-icon-btn.vq-primary-add svg,
    body.wayon-workbench .ux-plan-quiz .vq-bar .vq-actions .vq-primary-add svg{
      width:15px!important;
      height:15px!important;
      flex:none!important;
    }
    body.wayon-workbench .ux-plan-quiz .mr-bar-actions button.fb-icon-btn.wayon-icon-btn.pri:not(.vq-primary-add){
      background:var(--wayon-ink)!important;
      color:var(--wayon-ink-fg)!important;
      box-shadow:0 1px 3px rgba(0,0,0,.14)!important;
    }
    body.wayon-workbench .ux-plan-quiz .ux-plan-quiz-head-acts button.fb-icon-btn.wayon-icon-btn[data-copied="1"],
    body.wayon-workbench .ux-plan-quiz .vq-actions button.fb-icon-btn.wayon-icon-btn[data-copied="1"],
    body.wayon-workbench .ux-plan-quiz .mr-bar-actions button.fb-icon-btn.wayon-icon-btn[data-copied="1"]{
      background:var(--done-bg)!important;
      color:var(--done-dark)!important;
    }
    /* Unified single-line self-expanding paste composer */
    body.wayon-workbench .ux-plan-quiz .vq-paste-wrap{
      display:flex!important;
      flex-direction:column!important;
      gap:8px!important;
      width:100%!important;
      min-width:0!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-paste{
      display:flex!important;
      align-items:center!important;
      gap:6px!important;
      width:100%!important;
      min-width:0!important;
      padding:5px 9px 5px 12px!important;
      border-radius:11px!important;
      border:1px solid var(--apple-hairline)!important;
      background:var(--wayon-btn-surface)!important;
      box-sizing:border-box!important;
      transition:border-color .18s cubic-bezier(.23,1,.32,1),background-color .18s cubic-bezier(.23,1,.32,1),box-shadow .18s cubic-bezier(.23,1,.32,1)!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-paste-wrap:focus-within .vq-paste,
    body.wayon-workbench .ux-plan-quiz .vq-paste-wrap[data-has-text="1"] .vq-paste{
      align-items:flex-end!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-paste:focus-within{
      border-color:var(--line-strong)!important;
      background:var(--card)!important;
      box-shadow:0 1px 3px rgba(0,0,0,.05)!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-paste textarea{
      flex:1 1 0%!important;
      width:auto!important;
      min-width:0!important;
      max-width:100%!important;
      height:30px;
      min-height:30px!important;
      margin:0!important;
      padding:5px 2px!important;
      border:0!important;
      border-radius:0!important;
      background:transparent!important;
      box-shadow:none!important;
      outline:none!important;
      font-size:12.5px!important;
      line-height:1.45!important;
      color:var(--fg)!important;
      resize:none!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-paste-wrap:focus-within .vq-paste textarea,
    body.wayon-workbench .ux-plan-quiz .vq-paste-wrap[data-has-text="1"] .vq-paste textarea{
      min-height:72px!important;
      height:auto!important;
      resize:vertical!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-paste .vq-paste-add{
      width:28px!important;
      min-width:28px!important;
      height:28px!important;
      min-height:28px!important;
      margin:0!important;
      padding:0!important;
      border:0!important;
      border-radius:999px!important;
      background:var(--card)!important;
      color:var(--muted)!important;
      box-shadow:inset 0 0 0 1px var(--apple-hairline)!important;
      flex:none!important;
      display:inline-flex!important;
      align-items:center!important;
      justify-content:center!important;
      line-height:1!important;
      box-sizing:border-box!important;
      transition:background-color .16s cubic-bezier(.23,1,.32,1),color .16s cubic-bezier(.23,1,.32,1),box-shadow .16s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-paste .vq-paste-add svg{
      display:block!important;
      width:15px!important;
      height:15px!important;
      flex:none!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-paste-wrap[data-has-text="1"] .vq-paste .vq-paste-add{
      background:var(--wayon-ink)!important;
      color:var(--wayon-ink-fg)!important;
      box-shadow:0 1px 3px rgba(0,0,0,.16)!important;
    }
    /* Ready summary card with sole solid primary CTA */
    body.wayon-workbench .ux-plan-quiz .vq-ready:not(.vq-done){
      display:flex!important;
      align-items:center!important;
      justify-content:flex-end!important;
      flex-wrap:wrap!important;
      gap:4px!important;
      width:100%!important;
      margin:2px 0 0!important;
      padding:10px 8px 10px 12px!important;
      border:0!important;
      border-radius:12px!important;
      background:var(--wayon-btn-surface)!important;
      box-shadow:inset 0 0 0 1px var(--apple-hairline)!important;
      box-sizing:border-box!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-ready:not(.vq-done)>button:first-of-type{
      margin-left:auto!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-ready:not(.vq-done)>.vq-label{
      font-weight:620;
      font-size:13px;
      letter-spacing:-.01em;
      color:var(--fg);
      flex:0 1 auto;
      min-width:48px;
      max-width:calc(100% - 176px);
      overflow:hidden;
      text-overflow:ellipsis;
      white-space:nowrap;
    }
    body.wayon-workbench .ux-plan-quiz .vq-ready:not(.vq-done):has(>button:nth-of-type(5))>.vq-label{
      max-width:calc(100% - 208px);
    }
    body.wayon-workbench .ux-plan-quiz .vq-ready:not(.vq-done)>.vq-n{
      flex:none;
      margin-right:auto;
      padding-left:2px;
      font-size:12px;
      font-weight:500;
      font-variant-numeric:tabular-nums;
      color:var(--muted);
      white-space:nowrap;
    }
    body.wayon-workbench .ux-plan-quiz .vq-ready:not(.vq-done)>.fb-meta{
      flex:0 0 100%;
      font-size:11px;
      color:var(--muted);
    }
    body.wayon-workbench .ux-plan-quiz .vq-ready:not(.vq-done)>button.fb-icon-btn:not(.vq-start){
      width:28px!important;
      min-width:28px!important;
      height:28px!important;
      min-height:28px!important;
      margin:0!important;
      padding:0!important;
      border:0!important;
      border-radius:8.5px!important;
      background:transparent!important;
      color:var(--fg-secondary)!important;
      box-shadow:none!important;
      box-sizing:border-box!important;
      transition:background-color .16s cubic-bezier(.23,1,.32,1),color .16s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-ready:not(.vq-done) .vq-copy{
      background:transparent!important;
      color:var(--fg-secondary)!important;
      box-shadow:none!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-ready:not(.vq-done)>button.fb-icon-btn:not(.vq-start)[data-copied="1"]{
      background:var(--done-bg)!important;
      color:var(--done-dark)!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-ready:not(.vq-done) .vq-start{
      width:32px!important;
      min-width:32px!important;
      height:32px!important;
      min-height:32px!important;
      margin:0 0 0 2px!important;
      padding:0!important;
      border:0!important;
      border-radius:999px!important;
      background:var(--wayon-ink)!important;
      color:var(--wayon-ink-fg)!important;
      display:inline-flex!important;
      align-items:center!important;
      justify-content:center!important;
      gap:0!important;
      box-shadow:0 2px 8px -2px rgba(15,23,42,.22)!important;
      transition:background-color .16s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1),opacity .16s ease!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-ready:not(.vq-done) .vq-start svg{
      width:13px!important;
      height:13px!important;
      flex:none!important;
      transform:translateX(.5px);
    }
    @media(hover:hover) and (pointer:fine){
      body.wayon-workbench .ux-plan-quiz-head-acts button.fb-icon-btn:not(.vq-primary-add):hover,
      body.wayon-workbench .ux-plan-quiz .vq-actions button.fb-icon-btn:not(.vq-primary-add):hover,
      body.wayon-workbench .ux-plan-quiz .vq-ready:not(.vq-done)>button.fb-icon-btn:not(.vq-start):hover,
      body.wayon-workbench .ux-plan-quiz .vq-result-actions button.fb-icon-btn:not(.pri):not(.vq-copy-res):hover{
        background:var(--wayon-btn-hover)!important;
        color:var(--fg)!important;
      }
      body.wayon-workbench .ux-plan-quiz .vq-done .vq-copy-res:hover,
      body.wayon-workbench .ux-plan-quiz .vq-result-actions button.fb-icon-btn.pri:hover{
        background:var(--wayon-ink-hover)!important;
        color:var(--wayon-ink-fg)!important;
      }
      body.wayon-workbench .ux-plan-quiz-head-acts .vq-primary-add:hover,
      body.wayon-workbench .ux-plan-quiz .ux-plan-quiz-head-acts button.fb-icon-btn.wayon-icon-btn.vq-primary-add:hover,
      body.wayon-workbench .ux-plan-quiz .vq-bar .vq-actions .vq-primary-add:hover{
        background:var(--wayon-btn-hover)!important;
        border-color:var(--line-strong)!important;
        color:var(--fg)!important;
      }
      body.wayon-workbench .ux-plan-quiz .vq-bar .vq-tabs button:not(.on):hover{
        color:var(--fg);
      }
      body.wayon-workbench .ux-plan-quiz .vq-ready:not(.vq-done) .vq-start:hover{
        background:var(--wayon-ink-hover)!important;
      }
      body.wayon-workbench .ux-plan-quiz .vq-paste-wrap[data-has-text="1"] .vq-paste .vq-paste-add:hover{
        background:var(--wayon-ink-hover)!important;
      }
      body.wayon-workbench .ux-plan-quiz .vq-paste-wrap:not([data-has-text="1"]) .vq-paste .vq-paste-add:hover{
        color:var(--fg)!important;
        box-shadow:inset 0 0 0 1px var(--line-strong)!important;
      }
    }
    @media(prefers-reduced-motion:reduce){
      body.wayon-workbench .ux-plan-quiz-members button,
      body.wayon-workbench .ux-plan-quiz .vq-bar .vq-tabs button,
      body.wayon-workbench .ux-plan-quiz-head-acts button.fb-icon-btn,
      body.wayon-workbench .ux-plan-quiz .vq-paste,
      body.wayon-workbench .ux-plan-quiz .vq-paste textarea,
      body.wayon-workbench .ux-plan-quiz .vq-paste .vq-paste-add,
      body.wayon-workbench .ux-plan-quiz .vq-ready:not(.vq-done)>button.fb-icon-btn,
      body.wayon-workbench .ux-plan-quiz .vq-ready:not(.vq-done) .vq-start{
        transition:none!important;
      }
    }
    body.wayon-workbench .ux-plan-quiz:not(.is-mobile) .vq-done,
    body.wayon-workbench .ux-plan-quiz.is-mobile .vq-done{
      margin:0!important;
      width:100%!important;
      max-width:100%!important;
      padding:10px 9px 10px 12px!important;
      border:0!important;
      border-radius:12px!important;
      box-sizing:border-box!important;
    }
    /* Unified 24px right-edge vertical plumb line across all 6 quiz sub-tabs */
    body.wayon-workbench .ux-plan-quiz :is(.vq-empty-cta,.mr-pane-empty,.dm-empty){
      padding:9px 9px 9px 12px!important;
      box-sizing:border-box!important;
    }
    body.wayon-workbench .ux-plan-quiz :is(.mr-row,.mr-item-row){
      padding:10px 8px 2px 2px!important;
      box-sizing:border-box!important;
    }
    body.wayon-workbench .ux-plan-quiz .mr-row-acts button.fb-icon-btn.wayon-icon-btn.pri{
      width:32px!important;
      min-width:32px!important;
      height:32px!important;
      min-height:32px!important;
      border-radius:999px!important;
      background:var(--wayon-ink)!important;
      color:var(--wayon-ink-fg)!important;
      box-shadow:0 2px 8px -2px rgba(15,23,42,.22)!important;
    }
    body.wayon-workbench .ux-plan-quiz .dm-card{
      padding:10px 8px 10px 12px!important;
      box-sizing:border-box!important;
    }
    body.wayon-workbench .ux-plan-quiz .dm-card .dm-icon-btn{
      width:30px!important;
      min-width:30px!important;
      height:30px!important;
      min-height:30px!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-ready + .vq-ready{
      margin-top:6px!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-empty{
      margin:4px 0!important;
      font-size:13px!important;
      color:var(--muted)!important;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .tasks{
      flex:0 0 auto!important;
      display:flex!important;
      flex-direction:column!important;
      gap:0!important;
      margin-top:0!important;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task{
      position:relative!important;
      grid-template-columns:24px minmax(0,1fr) auto!important;
      padding:8px 0!important;
      min-height:42px!important;
      border-bottom:1px solid var(--apple-hairline)!important;
      row-gap:0!important;
      column-gap:4px!important;
      align-items:center!important;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task:not(.study-task)>.txt,
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task.study-task>.study-task-main{
      grid-column:2!important;
      grid-row:1!important;
      min-width:0!important;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task:not(.study-task)>.mark,
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task.study-task>.study-marks{
      grid-column:3!important;
      grid-row:1!important;
      grid-area:1/3!important;
      justify-self:end!important;
      align-self:center!important;
      margin:0 4px 0 0!important;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task>.note-disclosure{
      position:static!important;
      grid-column:1!important;
      grid-row:1!important;
      width:24px!important;
      min-width:0!important;
      height:24px!important;
      margin:0!important;
      padding:0!important;
      justify-self:start!important;
      align-self:center!important;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task>.note-disclosure[open]{
      grid-column:2/-1!important;
      grid-row:2!important;
      width:auto!important;
      height:auto!important;
      margin:6px 0 0!important;
      padding:0 0 4px 0!important;
      display:block!important;
      justify-self:stretch!important;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task>.note-disclosure>summary,
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task>.note-disclosure>summary.wayon-icon-control{
      position:absolute!important;
      left:0!important;
      top:10px!important;
      width:22px!important;
      min-width:22px!important;
      height:22px!important;
      min-height:22px!important;
      margin:0!important;
      padding:0!important;
      border-radius:6px!important;
      background:transparent!important;
      color:var(--muted)!important;
      opacity:.46!important;
      display:inline-flex!important;
      align-items:center!important;
      justify-content:center!important;
      line-height:1!important;
      z-index:2;
      transition:opacity .16s cubic-bezier(.23,1,.32,1),color .16s cubic-bezier(.23,1,.32,1),background-color .16s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)!important;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task>.note-disclosure>summary.wayon-icon-control:active{
      transform:scale(.94)!important;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task>.note-disclosure>summary.wayon-icon-control svg{
      width:13.5px!important;
      height:13.5px!important;
      display:block!important;
      transition:transform .18s cubic-bezier(.23,1,.32,1)!important;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task>.note-disclosure[open]>summary.wayon-icon-control,
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task>.note-disclosure>summary.wayon-icon-control.has-note{
      opacity:1!important;
      color:var(--fg)!important;
      background:transparent!important;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task>.note-disclosure>summary.wayon-icon-control.has-note:after{
      right:2px!important;
      top:2px!important;
      width:4.5px!important;
      height:4.5px!important;
      background:var(--wayon-ink,#18181b)!important;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task>.note-disclosure[open]>summary.wayon-icon-control.has-note:after{
      display:none!important;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task>.note-disclosure[open] .note{
      display:block!important;
      width:100%!important;
      min-width:0!important;
      height:auto!important;
      margin:0!important;
      padding:7px 11px!important;
      border-radius:9px!important;
      border:1px solid var(--apple-hairline)!important;
      background:var(--wayon-btn-surface)!important;
      color:var(--fg)!important;
      font-size:13px!important;
      line-height:1.45!important;
      box-shadow:none!important;
      transition:border-color .16s cubic-bezier(.23,1,.32,1),background-color .16s cubic-bezier(.23,1,.32,1)!important;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task>.note-disclosure[open] .note:focus{
      outline:none!important;
      border-color:var(--line-strong)!important;
      background:var(--card)!important;
    }
    @media(hover:hover) and (pointer:fine){
      body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task:hover>.note-disclosure:not([open])>summary.wayon-icon-control,
      body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task:focus-within>.note-disclosure:not([open])>summary.wayon-icon-control,
      body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task>.note-disclosure>summary.wayon-icon-control:hover,
      body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task>.note-disclosure>summary.wayon-icon-control:focus-visible{
        opacity:.92!important;
        color:var(--fg)!important;
        background:var(--wayon-btn-surface)!important;
      }
      body.wayon-workbench[data-mode=done] #list .item:not(.folded):is(:has(>.task-editor),[data-ux-editing="1"]) .task>.del-btn:hover,
      body.wayon-workbench[data-mode=done] #list .item:not(.folded):is(:has(>.task-editor),[data-ux-editing="1"]) .task>.del-btn:focus-visible{
        background:var(--bad-bg,rgba(217,48,37,.1))!important;
        color:var(--bad,#d93025)!important;
        opacity:1!important;
      }
    }
    /* Edit-mode-only task delete button: completely hidden during normal check-in; revealed cleanly in column 4 vertically aligned with check circle */
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task>.del-btn{
      display:none!important;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded):is(:has(>.task-editor),[data-ux-editing="1"]) .task{
      grid-template-columns:24px minmax(0,1fr) auto 28px!important;
      column-gap:6px!important;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded):is(:has(>.task-editor),[data-ux-editing="1"]) .task:not(.study-task)>.mark,
    body.wayon-workbench[data-mode=done] #list .item:not(.folded):is(:has(>.task-editor),[data-ux-editing="1"]) .task.study-task>.study-marks{
      margin:0!important;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded):is(:has(>.task-editor),[data-ux-editing="1"]) .task>.del-btn{
      display:inline-flex!important;
      position:relative!important;
      grid-area:auto!important;
      grid-column:4!important;
      grid-row:1!important;
      align-self:center!important;
      justify-self:center!important;
      width:26px!important;
      min-width:26px!important;
      height:26px!important;
      min-height:26px!important;
      margin:0!important;
      padding:0!important;
      border:0!important;
      border-radius:8px!important;
      background:transparent!important;
      color:var(--muted,#8e8e93)!important;
      opacity:.72!important;
      pointer-events:auto!important;
      box-shadow:none!important;
      align-items:center!important;
      justify-content:center!important;
      line-height:1!important;
      transition:background-color .15s var(--ux-ease-out,cubic-bezier(.23,1,.32,1)),color .15s var(--ux-ease-out,cubic-bezier(.23,1,.32,1)),opacity .15s var(--ux-ease-out,cubic-bezier(.23,1,.32,1)),transform .12s var(--ux-ease-out,cubic-bezier(.23,1,.32,1))!important;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded):is(:has(>.task-editor),[data-ux-editing="1"]) .task>.del-btn::after{
      content:'';
      position:absolute;
      inset:-6px;
      border-radius:10px;
    }
    @media(prefers-reduced-motion:no-preference){
      body.wayon-workbench[data-mode=done] #list .item:not(.folded):is(:has(>.task-editor),[data-ux-editing="1"]) .task>.del-btn:active{
        transform:scale(.92)!important;
      }
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded):is(:has(>.task-editor),[data-ux-editing="1"]) .ux-card-foot button.edit-btn,
    body.wayon-workbench[data-mode=done] #list .item:not(.folded)[data-ux-editing="1"] .ux-card-foot button.ux-study-edit-btn{
      background:var(--wayon-ink,#18181b)!important;
      color:var(--wayon-ink-fg,#fff)!important;
      box-shadow:none!important;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task .txt{
      font-size:14px!important;
      line-height:1.48!important;
      min-height:26px!important;
      field-sizing:content;
      padding:3px 2px!important;
      transition:color .16s ease;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task.ok .txt{
      color:var(--muted)!important;
      text-decoration:line-through;
      text-decoration-color:rgba(110,110,115,.42);
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .tasks>div:last-child,
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .study-op-row{
      margin-top:auto!important;
      padding-top:10px!important;
      gap:6px!important;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .tasks>div:last-child>.sub{
      font-size:11.5px!important;
      color:var(--muted)!important;
      opacity:.85;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .add-btn{
      margin-top:0!important;
      width:30px!important;
      min-width:30px!important;
      height:30px!important;
      min-height:30px!important;
      padding:0!important;
      border-radius:999px!important;
      color:var(--fg-secondary)!important;
      opacity:1!important;
      background:var(--wayon-btn-surface)!important;
      transition:background-color .16s ease,color .16s ease,transform .12s cubic-bezier(0.23,1,0.32,1)!important;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .add-btn:not(.wayon-icon-control):has(>span:not([aria-hidden])){
      width:auto!important;
      padding:0 12px!important;
      gap:6px!important;
      font-size:12.5px!important;
      font-weight:500!important;
    }
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .add-btn svg{width:14px!important;height:14px!important}
    body.wayon-workbench[data-mode=done] #list .item:not(.folded) .add-btn:hover{
      background:var(--wayon-btn-hover)!important;
      color:var(--fg)!important;
    }

    /* Refined jewel-like circular check controls (26px visual ring, generous touch area via ::after) */
    body.wayon-workbench[data-mode=done] #list .task button.mark,
    body.wayon-workbench[data-mode=done] #list .study-mark{
      position:relative!important;
      width:26px!important;
      height:26px!important;
      min-width:26px!important;
      min-height:26px!important;
      padding:0!important;
      border-radius:50%!important;
      border:1.5px solid var(--wayon-ring-idle)!important;
      background:var(--wayon-ring-bg)!important;
      box-shadow:inset 0 1px 2px rgba(0,0,0,.04)!important;
      transition:background-color .16s cubic-bezier(0.23,1,0.32,1),border-color .16s cubic-bezier(0.23,1,0.32,1),box-shadow .16s cubic-bezier(0.23,1,0.32,1),transform .12s cubic-bezier(0.23,1,0.32,1)!important;
    }
    body.wayon-workbench[data-mode=done] #list .task button.mark::after,
    body.wayon-workbench[data-mode=done] #list .study-mark::after{
      content:'';
      position:absolute;
      inset:-9px;
      border-radius:50%;
    }
    body.wayon-workbench[data-mode=done] #list .task button.mark:active,
    body.wayon-workbench[data-mode=done] #list .study-mark:active{transform:scale(.92)!important}
    @media(hover:hover){
      body.wayon-workbench[data-mode=done] #list .task button.mark[data-icon-action="Unmarked"]:hover{
        border-color:var(--wayon-sage)!important;
        background:var(--wayon-sage-bg)!important;
      }
      body.wayon-workbench[data-mode=done] #list .task button.mark[data-icon-action="Unmarked"]:hover::before{
        content:'';
        width:13px;
        height:13px;
        background:var(--wayon-sage);
        opacity:.65;
        mask:var(--wayon-icon-check) center/contain no-repeat;
        -webkit-mask:var(--wayon-icon-check) center/contain no-repeat;
      }
    }
    body.wayon-workbench[data-mode=done] #list .task button.mark[data-icon-action="Done"],
    body.wayon-workbench[data-mode=done] #list .study-mark.on[aria-label$="完成"]:not([aria-label$="未完成"]){
      background:var(--wayon-mark-done-bg,#15803D)!important;
      border-color:transparent!important;
      color:#FFFFFF!important;
      box-shadow:0 2px 8px -1px rgba(21,128,61,.36),inset 0 1px 0 rgba(255,255,255,.24)!important;
    }
    body.wayon-workbench[data-mode=done] #list .task button.mark[data-icon-action="Not Done"],
    body.wayon-workbench[data-mode=done] #list .study-mark.on[aria-label$="未完成"]{
      background:var(--wayon-mark-fail-bg,#DC2626)!important;
      border-color:transparent!important;
      color:#FFFFFF!important;
      box-shadow:0 2px 8px -1px rgba(220,38,38,.32),inset 0 1px 0 rgba(255,255,255,.2)!important;
    }
    body.wayon-workbench[data-mode=done] #list .task button.mark[data-icon-action="Done"] svg,
    body.wayon-workbench[data-mode=done] #list .task button.mark[data-icon-action="Not Done"] svg{
      width:16px!important;
      height:16px!important;
      display:block!important;
      color:#FFFFFF!important;
    }
    body.wayon-workbench[data-mode=done] #list .task button.mark[data-icon-action="Done"] svg :is(circle,rect),
    body.wayon-workbench[data-mode=done] #list .task button.mark[data-icon-action="Not Done"] svg :is(circle,rect),
    body.wayon-workbench[data-mode=done] #list .study-mark svg :is(circle,rect){
      stroke:transparent!important;
      fill:transparent!important;
    }
    body.wayon-workbench[data-mode=done] #list .task button.mark[data-icon-action="Done"] svg :is(path,polyline,line),
    body.wayon-workbench[data-mode=done] #list .task button.mark[data-icon-action="Not Done"] svg :is(path,polyline,line){
      stroke:#FFFFFF!important;
      stroke-width:2.45!important;
      fill:none!important;
    }
    body.wayon-workbench[data-mode=done] #list .study-mark svg{
      width:15px!important;
      height:15px!important;
      display:block!important;
    }
    body.wayon-workbench[data-mode=done] #list .study-mark svg :is(path,polyline,line){
      stroke:currentColor!important;
      stroke-width:2.2!important;
      fill:none!important;
    }
    body.wayon-workbench[data-mode=done] #list .study-mark.on svg,
    body.wayon-workbench[data-mode=done] #list .study-mark.on svg :is(path,polyline,line){
      color:#FFFFFF!important;
      stroke:#FFFFFF!important;
      stroke-width:2.4!important;
    }
    body.wayon-workbench[data-mode=done] #list .study-mark:has(svg)::before{
      display:none!important;
      content:none!important;
    }
    body.wayon-workbench[data-mode=done] #list .task button.mark[data-icon-action="Done"] .wayon-emoji:before,
    body.wayon-workbench[data-mode=done] #list .study-mark:not(:has(svg)):before{
      content:''!important;
      width:14px;
      height:14px;
      background:currentColor;
      mask:var(--wayon-icon-check) center/contain no-repeat;
      -webkit-mask:var(--wayon-icon-check) center/contain no-repeat;
    }
    body.wayon-workbench[data-mode=done] #list .task button.mark[data-icon-action="Done"] .wayon-emoji:before{background:#fff!important}
    body.wayon-workbench[data-mode=done] #list .task button.mark[data-icon-action="Not Done"] .wayon-emoji:before,
    body.wayon-workbench[data-mode=done] #list .study-mark[aria-label$="未完成"]:not(:has(svg)):before{
      content:''!important;
      width:12px;
      height:12px;
      background:currentColor;
      mask:var(--wayon-icon-x) center/contain no-repeat;
      -webkit-mask:var(--wayon-icon-x) center/contain no-repeat;
    }
    body.wayon-workbench[data-mode=done] #list .task button.mark[data-icon-action="Not Done"] .wayon-emoji:before{background:#fff!important}
    body.wayon-workbench[data-mode=done] #list .study-mark{color:var(--muted)}
    body.wayon-workbench[data-mode=done] #list .study-mark.on{color:#fff}
    body.wayon-workbench[data-mode=done] #list .study-marks{gap:6px!important}
    body.wayon-workbench[data-mode=done] #list .task .del-btn svg{width:15px!important;height:15px!important;stroke-width:1.75!important;display:block!important}
    @media(hover:none){
      body.wayon-workbench[data-mode=done] #list .item:not(.folded):is(:has(>.task-editor),[data-ux-editing="1"]) .task{
        grid-template-columns:24px minmax(0,1fr) auto 32px!important;
      }
      body.wayon-workbench[data-mode=done] #list .item:not(.folded):is(:has(>.task-editor),[data-ux-editing="1"]) .task>.del-btn{
        width:30px!important;
        min-width:30px!important;
        height:30px!important;
        min-height:30px!important;
        opacity:.82!important;
      }
      body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task>.note-disclosure>summary.wayon-icon-control{
        opacity:.62!important;
      }
      body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task>.note-disclosure>summary.wayon-icon-control::before{
        content:'';
        position:absolute;
        inset:-8px -2px -8px -8px;
      }
    }
    @media(prefers-reduced-motion:reduce){
      body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task>.note-disclosure>summary.wayon-icon-control,
      body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task>.note-disclosure>summary.wayon-icon-control svg,
      body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task>.note-disclosure[open] .note,
      body.wayon-workbench[data-mode=done] #list .item:not(.folded):is(:has(>.task-editor),[data-ux-editing="1"]) .task>.del-btn{
        transition:none!important;
      }
    }

    /* Card footer action dock (.ux-card-foot): refined squircle tools + primary Copy pill */
    body.wayon-workbench #list .ux-card-foot{
      margin-top:auto;
      padding-top:12px;
      border-top:1px solid var(--apple-hairline);
      display:flex;
      align-items:center;
      flex-wrap:wrap;
      gap:6px;
    }
    body.wayon-workbench #list .ux-card-foot .study-actions{
      display:inline-flex!important;
      align-items:center!important;
      gap:6px!important;
      margin:0!important;
      padding:0!important;
    }
    body.wayon-workbench #list .ux-card-foot button.small.wayon-icon-control,
    body.wayon-workbench #list .ux-card-foot button.small{
      width:32px!important;
      min-width:32px!important;
      height:32px!important;
      min-height:32px!important;
      padding:0!important;
      border:0!important;
      border-radius:10px!important;
      background:var(--wayon-btn-surface)!important;
      color:var(--fg-secondary)!important;
      box-shadow:inset 0 0 0 .5px var(--wayon-btn-ring)!important;
      transition:background-color .16s var(--apple-ease),color .16s var(--apple-ease),transform .12s var(--apple-ease),box-shadow .16s var(--apple-ease)!important;
    }
    body.wayon-workbench #list .ux-card-foot button.small svg{width:15.5px!important;height:15.5px!important;stroke-width:1.8!important}
    body.wayon-workbench #list .ux-card-foot button.small:hover{
      background:var(--wayon-btn-hover)!important;
      color:var(--fg)!important;
    }
    body.wayon-workbench #list .ux-card-foot button.small:active,
    body.wayon-workbench #list .ux-card-foot button.copy:active{transform:scale(.94)!important}
    /* True vector CheckCheck & CircleX icons for All Done / All Not Done (calm monochrome at rest, semantic on hover) */
    body.wayon-workbench #list .ux-card-foot button.small.wayon-icon-control[data-icon-action="All Done"],
    body.wayon-workbench #list .ux-card-foot button.small[data-icon-action="All Done"]{
      background:var(--wayon-btn-surface)!important;
      color:var(--fg-secondary)!important;
      box-shadow:inset 0 0 0 .5px var(--wayon-btn-ring)!important;
    }
    body.wayon-workbench #list .ux-card-foot button.small.wayon-icon-control[data-icon-action="All Done"]:hover,
    body.wayon-workbench #list .ux-card-foot button.small[data-icon-action="All Done"]:hover{
      background:var(--wayon-sage-pill)!important;
      color:var(--wayon-sage)!important;
    }
    body.wayon-workbench #list .ux-card-foot [data-icon-action="All Done"] .wayon-emoji,
    body.wayon-workbench #list .ux-card-foot [data-icon-action="All Not Done"] .wayon-emoji{
      font-size:0!important;
      line-height:0!important;
      display:inline-flex!important;
      align-items:center!important;
      justify-content:center!important;
    }
    body.wayon-workbench #list .ux-card-foot [data-icon-action="All Done"] .wayon-emoji:before{
      content:''!important;
      margin:0!important;
      letter-spacing:0!important;
      width:17px!important;
      height:17px!important;
      background:currentColor!important;
      mask:var(--wayon-icon-check-all) center/contain no-repeat!important;
      -webkit-mask:var(--wayon-icon-check-all) center/contain no-repeat!important;
    }
    body.wayon-workbench #list .ux-card-foot button.small.wayon-icon-control[data-icon-action="All Not Done"],
    body.wayon-workbench #list .ux-card-foot button.small[data-icon-action="All Not Done"]{
      background:var(--wayon-btn-surface)!important;
      color:var(--fg-secondary)!important;
      box-shadow:inset 0 0 0 .5px var(--wayon-btn-ring)!important;
    }
    body.wayon-workbench #list .ux-card-foot button.small.wayon-icon-control[data-icon-action="All Not Done"]:hover,
    body.wayon-workbench #list .ux-card-foot button.small[data-icon-action="All Not Done"]:hover{
      background:var(--wayon-urgent-soft)!important;
      color:var(--wayon-urgent)!important;
    }
    body.wayon-workbench #list .ux-card-foot [data-icon-action="All Not Done"] .wayon-emoji:before{
      content:''!important;
      margin:0!important;
      letter-spacing:0!important;
      width:16px!important;
      height:16px!important;
      background:currentColor!important;
      mask:var(--wayon-icon-x-all) center/contain no-repeat!important;
      -webkit-mask:var(--wayon-icon-x-all) center/contain no-repeat!important;
    }
    /* Chasing: replace emoji hand with crisp bell-off vector icon, strip full-row red box, refine check circle */
    body.wayon-workbench #list .ux-card-foot [data-icon-action="Stop Reminders"] .wayon-emoji{
      font-size:0!important;
      line-height:0!important;
      display:inline-flex!important;
      align-items:center!important;
      justify-content:center!important;
    }
    body.wayon-workbench #list .ux-card-foot [data-icon-action="Stop Reminders"] .wayon-emoji:before{
      content:''!important;
      width:15.5px!important;
      height:15.5px!important;
      background:currentColor!important;
      mask:var(--wayon-icon-bell-off) center/contain no-repeat!important;
      -webkit-mask:var(--wayon-icon-bell-off) center/contain no-repeat!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .item:not(.folded) .tasks{
      flex:1 1 auto!important;
      display:flex!important;
      flex-direction:column!important;
      gap:0!important;
      margin-top:0!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .task.no,
    body.wayon-workbench[data-mode=chasing] #list .task.ok{
      background:transparent!important;
      border:0!important;
      border-bottom:1px solid var(--apple-hairline)!important;
      border-radius:0!important;
      padding:9px 2px!important;
      gap:6px 8px!important;
      min-height:42px;
      align-items:center!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .tasks>.task:last-child{border-bottom-color:transparent!important}
    body.wayon-workbench[data-mode=chasing] #list .task>.txt{
      font-size:13.5px!important;
      line-height:1.48!important;
      color:var(--fg)!important;
      padding:2px 0!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .task.ok>.txt{
      color:var(--muted)!important;
      text-decoration:line-through;
    }
    body.wayon-workbench[data-mode=chasing] #list .task>.mark{
      min-height:24px!important;
      height:24px!important;
      padding:0 8px!important;
      border:0!important;
      border-radius:999px!important;
      background:var(--wayon-urgent-soft)!important;
      color:var(--wayon-urgent)!important;
      font-size:11px!important;
      font-weight:600!important;
      font-variant-numeric:tabular-nums!important;
      letter-spacing:0!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .task.no>button.small{
      position:relative!important;
      width:26px!important;
      min-width:26px!important;
      height:26px!important;
      min-height:26px!important;
      padding:0!important;
      border-radius:50%!important;
      border:1.5px solid var(--wayon-ring-idle)!important;
      background:var(--wayon-ring-bg)!important;
      color:var(--muted)!important;
      font-size:0!important;
      line-height:0!important;
      display:inline-flex!important;
      align-items:center!important;
      justify-content:center!important;
      box-shadow:inset 0 1px 2px rgba(0,0,0,.04)!important;
      transition:background-color .16s var(--apple-ease),border-color .16s var(--apple-ease),color .16s ease,transform .12s var(--apple-ease)!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .task.no>button.small::after{
      content:'';
      position:absolute;
      inset:-9px;
      border-radius:50%;
    }
    body.wayon-workbench[data-mode=chasing] #list .task.no>button.small:has(svg)::before{
      display:none!important;
      content:none!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .task.no>button.small svg{
      width:15px!important;
      height:15px!important;
      display:block!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .task.no>button.small svg :is(circle,rect){
      stroke:transparent!important;
      fill:transparent!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .task.no>button.small svg :is(path,polyline,line){
      stroke:currentColor!important;
      stroke-width:2.2!important;
      fill:none!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .task.no>button.small:not(:has(svg))::before{
      content:'';
      width:13px;
      height:13px;
      background:currentColor;
      opacity:.5;
      mask:var(--wayon-icon-check) center/contain no-repeat;
      -webkit-mask:var(--wayon-icon-check) center/contain no-repeat;
      transition:opacity .16s ease;
    }
    body.wayon-workbench[data-mode=chasing] #list .task.no>button.small:not(:disabled):hover{
      background:var(--wayon-mark-done-bg,#15803D)!important;
      border-color:transparent!important;
      color:#fff!important;
      box-shadow:0 2px 8px -1px rgba(21,128,61,.34)!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .task.no>button.small:not(:disabled):hover::before{opacity:1}
    body.wayon-workbench[data-mode=chasing] #list .task.no>button.small:active{transform:scale(.88)}
    body.wayon-workbench[data-mode=chasing] #list .task.ok>button.small{
      width:28px!important;
      min-width:28px!important;
      height:28px!important;
      min-height:28px!important;
      padding:0!important;
      border-radius:999px!important;
      border:0!important;
      background:var(--wayon-btn-surface)!important;
      color:var(--muted)!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .chasing-stopped-items,
    body.wayon-workbench[data-mode=chasing] #list .chasing-completed-items{
      margin-top:4px;
      padding:6px 10px;
      border-radius:12px;
      background:var(--code-bg);
      font-size:12px;
      color:var(--muted);
    }
    body.wayon-workbench[data-mode=chasing] #list .chasing-stopped-items>summary,
    body.wayon-workbench[data-mode=chasing] #list .chasing-completed-items>summary{
      cursor:pointer;
      font-weight:500;
      padding:2px 0;
    }
    body.wayon-workbench[data-mode=chasing] #list .ux-past,
    body.wayon-workbench[data-mode=chasing] #list .chasing-stopped{
      border:1px solid var(--wayon-panel-border)!important;
      border-radius:var(--wayon-r-panel)!important;
      background:var(--wayon-panel-bg)!important;
      box-shadow:var(--wayon-panel-shadow)!important;
      padding:4px 16px!important;
      margin:0!important;
      color:var(--fg-secondary);
      font-size:13.5px;
    }
    body.wayon-workbench[data-mode=chasing] #list .ux-past[open],
    body.wayon-workbench[data-mode=chasing] #list .chasing-stopped[open]{
      padding:4px 16px 16px!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .ux-past>summary,
    body.wayon-workbench[data-mode=chasing] #list .chasing-stopped>summary{
      cursor:pointer;
      padding:11px 2px;
      margin:0;
      font-size:13.5px;
      font-weight:550;
      color:var(--fg-secondary);
      list-style-position:inside;
      user-select:none;
      transition:color .16s ease;
    }
    body.wayon-workbench[data-mode=chasing] #list .ux-past>summary:hover,
    body.wayon-workbench[data-mode=chasing] #list .chasing-stopped>summary:hover{
      color:var(--fg);
    }
    body.wayon-workbench[data-mode=chasing] #list .ux-past[open]>summary,
    body.wayon-workbench[data-mode=chasing] #list .chasing-stopped[open]>summary{
      border-bottom:1px solid var(--wayon-divider);
      margin-bottom:12px;
    }
    @supports selector(::details-content){
      body.wayon-workbench[data-mode=chasing] #list .ux-past[open]::details-content,
      body.wayon-workbench[data-mode=chasing] #list .chasing-stopped[open]::details-content{
        display:grid;
        grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr));
        gap:12px;
        align-items:start;
      }
      body.wayon-workbench[data-mode=chasing] #list .ux-past>.item,
      body.wayon-workbench[data-mode=chasing] #list .chasing-stopped>.item{
        margin-top:0!important;
      }
    }
    /* Cards inside .ux-past & .chasing-stopped drawers: clean vertical portrait cards (never horizontal folded rows) */
    body.wayon-workbench[data-mode=chasing] #list .ux-past>.item,
    body.wayon-workbench[data-mode=chasing] #list .chasing-stopped>.item.folded{
      display:flex!important;
      flex-direction:column!important;
      align-items:stretch!important;
      justify-content:flex-start!important;
      gap:10px!important;
      padding:16px 18px 14px!important;
      border-radius:var(--wayon-r-inner)!important;
      background:var(--wayon-canvas)!important;
      border:1px solid var(--wayon-panel-border)!important;
      box-shadow:none!important;
      cursor:default!important;
      transform:none!important;
      min-width:0!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .ux-past>.item .head,
    body.wayon-workbench[data-mode=chasing] #list .chasing-stopped>.item.folded .head{
      display:flex!important;
      flex-wrap:wrap!important;
      align-items:center!important;
      justify-content:flex-start!important;
      gap:4px 8px!important;
      margin:0!important;
      padding:0 0 10px!important;
      border-radius:0!important;
      background:transparent!important;
      border-bottom:1px solid var(--wayon-divider)!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .ux-past>.item .head>.name,
    body.wayon-workbench[data-mode=chasing] #list .chasing-stopped>.item.folded .head>.name{
      flex:1 1 auto!important;
      order:0!important;
      font-family:var(--wayon-name-font)!important;
      font-size:17.5px!important;
      font-weight:700!important;
      line-height:1.3!important;
      color:var(--fg)!important;
      white-space:normal!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .chasing-stopped>.item.folded .head>.meta{
      flex:1 0 100%!important;
      order:2!important;
      font-size:12px!important;
      color:var(--muted)!important;
      line-height:1.4!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .chasing-stopped>.item.folded .head>button.small{
      order:1!important;
      margin-left:auto!important;
      width:auto!important;
      min-width:0!important;
      height:30px!important;
      min-height:30px!important;
      padding:0 11px!important;
      gap:5px!important;
      border-radius:999px!important;
      border:1px solid var(--wayon-panel-border)!important;
      background:var(--wayon-panel-bg)!important;
      color:var(--fg)!important;
      box-shadow:none!important;
      display:inline-flex!important;
      align-items:center!important;
      justify-content:center!important;
      flex:0 0 auto!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .chasing-stopped>.item.folded .head>button.small svg{
      width:12px!important;
      height:12px!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .chasing-stopped>.item.folded .head>button.small[data-icon-action="Resume Reminders"]::after{
      content:'恢复催缴';
      font-size:12px;
      font-weight:550;
      white-space:nowrap;
    }
    body.wayon-workbench[data-mode=chasing] #list .chasing-stopped>.item.folded .head>button.small:hover{
      background:var(--wayon-brand-cta)!important;
      border-color:transparent!important;
      color:var(--wayon-brand-cta-fg)!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .chasing-stopped>.item.folded .tasks{
      display:flex!important;
      flex-direction:column!important;
      gap:0!important;
      width:100%!important;
      margin:0!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .chasing-stopped>.item.folded .task.no{
      grid-template-columns:minmax(0,1fr) auto!important;
      padding:7px 0!important;
      min-height:34px!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .chasing-stopped>.item.folded .task.no>button.small:disabled{
      display:none!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .chasing-stopped>.item.folded .task>.mark{
      background:var(--wayon-btn-surface)!important;
      color:var(--muted)!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .ux-folded-rail>.item.folded[data-ux-chasing-name]{
      font-size:0!important;
      line-height:0!important;
    }
    body.wayon-workbench[data-mode=chasing] #list .ux-folded-rail>.item.folded[data-ux-chasing-name]::before{
      display:inline-block!important;
      content:attr(data-ux-chasing-name);
      font-family:var(--wayon-name-font);
      font-size:15px;
      font-weight:700;
      line-height:1.3;
      letter-spacing:-.01em;
      color:var(--fg);
      white-space:nowrap;
      overflow:hidden;
      text-overflow:ellipsis;
      max-width:100%;
    }

    /* Quiz (单词抽背): portrait multi-column card grid + editorial serif names + right vertical folded rail (mobile top strip) */
    body.wayon-workbench[data-mode=quiz] #list .quiz{
      display:grid!important;
      grid-template-columns:repeat(auto-fit,minmax(min(100%,460px),1fr))!important;
      gap:18px!important;
      align-items:stretch!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz:has(>.ux-quiz-rail){
      grid-template-columns:minmax(0,1fr) 148px!important;
      align-items:start!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz>.head{
      grid-column:1/-1!important;
      display:flex!important;
      align-items:center!important;
      justify-content:flex-end!important;
      gap:10px!important;
      padding:0!important;
      margin:0!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz>.head>h2,
    body.wayon-workbench[data-mode=quiz] #list .quiz>.head>.meta,
    body.wayon-workbench[data-mode=quiz] #list .quiz>.head:not(:has(>.vq-add-student)){
      display:none!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz>.head .vq-add-student{
      height:32px!important;
      min-height:32px!important;
      padding:0 13px!important;
      border:1px solid var(--wayon-panel-border)!important;
      border-radius:999px!important;
      background:var(--wayon-panel-bg)!important;
      color:var(--fg)!important;
      box-shadow:var(--wayon-panel-shadow)!important;
      font-size:12.5px!important;
      font-weight:550!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz>.head .vq-add-student:hover{
      background:var(--wayon-brand-soft)!important;
      border-color:var(--wayon-brand-ring)!important;
      color:var(--fg)!important;
    }
    body.wayon-workbench .ux-topbar-panel .ux-quiz-add{display:none!important}
    /* Unified '+' icon button across ALL widths in 抽背 — 100% pixel-identical to #study-add in 安排 & 完成 */
    body.wayon-workbench[data-mode=quiz] .ux-topbar-panel .ux-quiz-add:not([hidden]){
      order:-5!important;
      flex:0 0 auto!important;
      display:inline-flex!important;
      align-items:center!important;
      justify-content:center!important;
      width:36px!important;
      min-width:36px!important;
      height:36px!important;
      min-height:36px!important;
      padding:0!important;
      margin:0!important;
      border:0!important;
      border-radius:999px!important;
      background:var(--apple-surface)!important;
      color:var(--fg)!important;
      box-shadow:inset 0 1px 0 var(--apple-card-rim),0 1px 3px var(--apple-glass-shadow-tight),0 0 0 .5px var(--apple-input-ring)!important;
      cursor:pointer!important;
      transition:color .16s var(--apple-ease),background-color .16s var(--apple-ease),box-shadow .16s var(--apple-ease)!important;
    }
    body.wayon-workbench[data-mode=quiz] .ux-topbar-panel .ux-quiz-add:not([hidden]) svg{display:block!important;width:17px!important;height:17px!important;stroke-width:1.9!important;flex:none!important;pointer-events:none!important}
    body.wayon-workbench[data-mode=quiz] .ux-topbar-panel .ux-quiz-add:not([hidden]) svg path{stroke-width:1.9!important}
    body.wayon-workbench[data-mode=quiz] .ux-topbar-panel .ux-quiz-add:not([hidden]):hover{
      background:var(--wayon-btn-hover)!important;
      color:var(--fg)!important;
      box-shadow:inset 0 0 0 1px var(--wayon-brand-ring)!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz>.head{display:none!important}
    body.wayon-workbench[data-mode=quiz] #list .quiz>.ux-quiz-grid{
      grid-column:1;
      display:grid;
      grid-template-columns:repeat(auto-fit,minmax(min(100%,460px),1fr));
      gap:18px;
      align-items:stretch;
      min-width:0;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed){
      container-type:inline-size;
      content-visibility:auto;
      contain-intrinsic-size:auto 340px auto 220px;
      display:flex!important;
      flex-direction:column!important;
      gap:12px!important;
      padding:20px 20px 16px!important;
      margin:0!important;
      border-radius:var(--wayon-r-panel)!important;
      min-width:0!important;
      box-sizing:border-box!important;
    }
    @supports not (content-visibility:auto){
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed){contain:layout style paint}
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed)>.qhead{
      display:flex!important;
      flex-direction:column!important;
      align-items:stretch!important;
      gap:8px!important;
      margin:-20px -20px 0!important;
      padding:16px 20px 13px 20px!important;
      border-radius:var(--wayon-r-panel) var(--wayon-r-panel) 0 0!important;
      background:var(--wayon-card-head-bg)!important;
      border-bottom:1px solid var(--wayon-card-head-line)!important;
      box-sizing:border-box!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-student-name,
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed)>.qhead{
      font-family:var(--wayon-name-font)!important;
      font-size:21px!important;
      font-weight:700!important;
      letter-spacing:-.015em!important;
      line-height:1.28!important;
      color:var(--fg)!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-student-name{
      display:block!important;
      padding-right:48px!important;
      min-width:0!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-meta{
      font-family:var(--apple-sans)!important;
      font-size:12px!important;
      font-weight:500!important;
      display:flex!important;
      flex-direction:column!important;
      align-items:stretch!important;
      justify-content:flex-end!important;
      width:100%!important;
      margin:0!important;
      padding:0!important;
      gap:6px!important;
      box-sizing:border-box!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-session{
      display:flex!important;
      align-items:center!important;
      justify-content:flex-end!important;
      flex-wrap:wrap!important;
      width:100%!important;
      margin:0!important;
      padding:0!important;
      gap:6px!important;
      box-sizing:border-box!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-session>span:first-child{
      flex:1 1 auto!important;
      min-width:0!important;
      margin-right:auto!important;
      color:var(--muted)!important;
      overflow-wrap:anywhere!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-session>.vq-check,
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-session>.vq-remove-extra{
      flex:0 0 auto!important;
      margin:0!important;
      box-sizing:border-box!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-session>.vq-remove-extra.fb-icon-btn{
      width:34px!important;
      min-width:34px!important;
      height:34px!important;
      min-height:34px!important;
      padding:0!important;
      border-radius:999px!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-check{
      height:26px!important;
      min-height:26px!important;
      padding:0 9px!important;
      font-size:11.5px!important;
      border-color:var(--wayon-btn-ring)!important;
      background:var(--wayon-btn-surface)!important;
      color:var(--fg-secondary)!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-check.on{
      background:var(--done-bg)!important;
      border-color:var(--done-border)!important;
      color:var(--done)!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-fold{
      top:13px!important;
      right:20px!important;
      width:34px!important;
      min-width:34px!important;
      height:34px!important;
      min-height:34px!important;
      margin:0!important;
      padding:0!important;
      border:0!important;
      border-radius:999px!important;
      box-sizing:border-box!important;
      background:var(--wayon-sage-bg)!important;
      box-shadow:inset 0 0 0 1px var(--wayon-sage-ring)!important;
      color:var(--wayon-sage)!important;
      display:inline-flex!important;
      align-items:center!important;
      justify-content:center!important;
      transition:background-color .16s var(--apple-ease),color .16s ease,box-shadow .16s var(--apple-ease),transform .12s var(--apple-ease)!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-fold svg{
      display:block!important;
      width:15px!important;
      height:15px!important;
      stroke:currentColor!important;
      stroke-width:2.4!important;
      pointer-events:none!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-fold:not(:has(svg))::before{
      content:'';
      width:15px;
      height:15px;
      display:block;
      background:currentColor;
      mask:var(--wayon-icon-check) center/contain no-repeat;
      -webkit-mask:var(--wayon-icon-check) center/contain no-repeat;
      forced-color-adjust:none;
    }
    @media(hover:hover){
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-fold:hover{
        background:var(--wayon-sage)!important;
        color:var(--wayon-sage-hover-fg)!important;
        box-shadow:0 2px 8px -1px rgba(21,128,61,.34)!important;
      }
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-fold:active{transform:scale(.92)!important}
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq{
      flex:1 1 auto!important;
      display:flex!important;
      flex-direction:column!important;
      gap:10px!important;
      width:100%!important;
      margin:0!important;
      padding:0!important;
      box-sizing:border-box!important;
      font-family:var(--apple-sans)!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar{
      display:flex!important;
      align-items:center!important;
      justify-content:space-between!important;
      flex-wrap:nowrap!important;
      gap:6px!important;
      width:100%!important;
      margin:0!important;
      padding:0!important;
      min-width:0!important;
      box-sizing:border-box!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar .vq-tabs{
      flex:0 0 auto!important;
      display:inline-flex!important;
      align-items:center!important;
      flex-wrap:nowrap!important;
      gap:3px!important;
      border:0!important;
      border-radius:999px!important;
      padding:2.5px!important;
      background:var(--apple-seg-track)!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar .vq-tabs button{
      border-radius:999px!important;
      min-height:28px!important;
      height:28px!important;
      padding:0 10px!important;
      font-size:12px!important;
      white-space:nowrap!important;
      transition:background-color .16s ease,color .16s ease,box-shadow .16s ease;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar .vq-tabs button[data-quiz-state="pending"]{
      background:var(--vq-pending-bg,rgba(255,59,48,.11))!important;
      color:var(--vq-pending-fg,#D70015)!important;
      font-weight:550!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar .vq-tabs button[data-quiz-state="done"]{
      background:var(--done-bg,rgba(52,199,89,.13))!important;
      color:var(--done-dark,#1B7F37)!important;
      font-weight:550!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar .vq-tabs button.on[data-quiz-state="pending"]{
      background:var(--card)!important;
      color:var(--vq-pending-fg,#D70015)!important;
      font-weight:600!important;
      box-shadow:inset 0 0 0 1px var(--vq-pending-border,rgba(255,59,48,.34)),0 1px 3px rgba(0,0,0,.1)!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar .vq-tabs button.on[data-quiz-state="done"]{
      background:var(--card)!important;
      color:var(--done-dark,#1B7F37)!important;
      font-weight:600!important;
      box-shadow:inset 0 0 0 1px var(--done-border,rgba(52,199,89,.32)),0 1px 3px rgba(0,0,0,.1)!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar .vq-actions{
      flex:0 0 auto!important;
      display:inline-flex!important;
      align-items:center!important;
      flex-wrap:nowrap!important;
      gap:6px!important;
      margin:0 0 0 auto!important;
      padding:0!important;
      box-sizing:border-box!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar .vq-actions>button{
      margin:0!important;
      box-sizing:border-box!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar .vq-actions .vq-primary-add{
      background:var(--wayon-ink)!important;
      color:var(--wayon-ink-fg)!important;
      box-shadow:0 2px 8px -2px rgba(15,23,42,.24)!important;
    }
    @media(hover:hover){
      body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar .vq-actions .vq-primary-add:hover{
        background:var(--wayon-brand-cta-hover)!important;
        box-shadow:0 4px 12px -2px rgba(15,23,42,.32)!important;
      }
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar .vq-actions .vq-bundle-share[data-copied="1"]{
      background:var(--wayon-sage-pill)!important;
      color:var(--wayon-sage)!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar .vq-actions button:not(.wayon-icon-btn):not(.fb-icon-btn),
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-result-actions .fb-btn:not(.wayon-icon-btn):not(.fb-icon-btn){
      height:28px!important;
      min-height:28px!important;
      border-radius:999px!important;
      padding:0 10px!important;
      font-size:12px!important;
      white-space:nowrap!important;
    }
    @container (inline-size < 395px){
      body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar{
        flex-wrap:wrap!important;
        gap:8px!important;
      }
      body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar .vq-actions{
        margin-left:auto!important;
      }
    }
    @supports not (container-type:inline-size){
      @media(max-width:440px){
        body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar{flex-wrap:wrap!important;gap:8px!important}
      }
    }
    /* Supplemental paste row: lock textarea horizontal sizing and align + button onto exact card right rail */
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-paste-wrap{
      display:flex!important;
      flex-direction:column!important;
      gap:8px!important;
      width:100%!important;
      min-width:0!important;
      max-width:100%!important;
      margin:0!important;
      padding:0!important;
      box-sizing:border-box!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-wrong-panel .vq-paste-wrap{
      margin-top:0!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-paste{
      display:flex!important;
      align-items:center!important;
      gap:8px!important;
      width:100%!important;
      min-width:0!important;
      max-width:100%!important;
      margin:0!important;
      padding:0!important;
      box-sizing:border-box!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-paste textarea{
      flex:1 1 0%!important;
      width:auto!important;
      min-width:0!important;
      max-width:100%!important;
      min-height:68px!important;
      margin:0!important;
      resize:vertical!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-paste .vq-paste-add{
      flex:0 0 auto!important;
      margin:0!important;
      width:34px!important;
      min-width:34px!important;
      height:34px!important;
      min-height:34px!important;
      padding:0!important;
      border:0!important;
      border-radius:999px!important;
      background:var(--wayon-ink)!important;
      color:var(--wayon-ink-fg)!important;
      box-shadow:0 2px 8px -2px rgba(15,23,42,.24)!important;
    }
    @media(hover:hover){
      body.wayon-workbench[data-mode=quiz] #list .quiz .vq-paste .vq-paste-add:hover{
        background:var(--wayon-brand-cta-hover)!important;
        box-shadow:0 4px 12px -2px rgba(15,23,42,.32)!important;
      }
    }
    /* Quiz ready row: flush left/right card rails so title and 34x34 circle actions align to 0px with header, tabs, and paste rows */
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done){
      display:flex!important;
      align-items:center!important;
      flex-wrap:nowrap!important;
      gap:6px!important;
      width:100%!important;
      margin:2px 0 0!important;
      padding:10px 0 2px 0!important;
      border-radius:0!important;
      background:transparent!important;
      box-shadow:none!important;
      border-top:1px solid var(--apple-hairline)!important;
      min-width:0!important;
      box-sizing:border-box!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done):has(.fb-meta){
      flex-wrap:wrap!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done)>.fb-meta{
      flex:1 0 100%!important;
      font-size:11.5px!important;
      margin-top:-2px!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done)>.vq-label{
      flex:0 1 auto!important;
      min-width:0!important;
      overflow:hidden!important;
      text-overflow:ellipsis!important;
      white-space:nowrap!important;
      font-weight:600!important;
      font-size:13.5px!important;
      color:var(--fg)!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done)>.vq-n{
      flex:0 0 auto!important;
      white-space:nowrap!important;
      font-size:12.5px!important;
      color:var(--muted)!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done)>.vq-clear:not(.wayon-icon-btn):not(.fb-icon-btn){
      flex:0 0 auto!important;
      white-space:nowrap!important;
      padding:0 4px!important;
      font-size:12px!important;
      min-height:28px!important;
      color:var(--muted)!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done)>.vq-clear:not(.wayon-icon-btn):not(.fb-icon-btn):hover{
      color:var(--fg)!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done)>button:first-of-type{
      margin-left:auto!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done)>button+button{
      margin-left:0!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-copy{
      position:relative!important;
      flex:0 0 auto!important;
      width:34px!important;
      min-width:34px!important;
      height:34px!important;
      min-height:34px!important;
      padding:0!important;
      gap:0!important;
      border:0!important;
      border-radius:999px!important;
      background:var(--wayon-panel-bg)!important;
      color:var(--fg-secondary)!important;
      box-shadow:inset 0 0 0 1px var(--wayon-panel-border)!important;
      display:inline-flex!important;
      align-items:center!important;
      justify-content:center!important;
      transition:background-color .16s var(--apple-ease),color .16s ease,box-shadow .16s ease,transform .12s var(--apple-ease)!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-copy svg{
      width:15px!important;
      height:15px!important;
      stroke-width:1.9!important;
      display:block!important;
      flex:none!important;
      pointer-events:none!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-copy .vq-copy-label{
      position:absolute!important;
      width:1px!important;
      height:1px!important;
      padding:0!important;
      margin:-1px!important;
      overflow:hidden!important;
      clip-path:inset(50%)!important;
      white-space:nowrap!important;
      border:0!important;
    }
    @media(hover:hover){
      body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-copy:hover{
        background:var(--wayon-btn-hover)!important;
        color:var(--fg)!important;
      }
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-copy[data-copied="1"]{
      background:var(--wayon-sage-pill)!important;
      color:var(--wayon-sage)!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-copy[data-copied="1"] svg{display:none!important}
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-copy[data-copied="1"]::before{
      content:'';
      width:15px;
      height:15px;
      display:block;
      background:currentColor;
      mask:var(--wayon-icon-check) center/contain no-repeat;
      -webkit-mask:var(--wayon-icon-check) center/contain no-repeat;
      forced-color-adjust:none;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-start{
      position:relative!important;
      flex:0 0 auto!important;
      width:34px!important;
      min-width:34px!important;
      height:34px!important;
      min-height:34px!important;
      padding:0!important;
      border:0!important;
      border-radius:999px!important;
      background:var(--wayon-ink)!important;
      color:var(--wayon-ink-fg)!important;
      box-shadow:0 2px 8px -2px rgba(15,23,42,.24)!important;
      display:inline-flex!important;
      align-items:center!important;
      justify-content:center!important;
      transition:background-color .16s var(--apple-ease),box-shadow .16s ease,transform .12s var(--apple-ease)!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-start:not(:has(svg)){
      color:transparent!important;
      font-size:0!important;
      line-height:0!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-start svg{
      width:15px!important;
      height:15px!important;
      display:block!important;
      flex:none!important;
      pointer-events:none!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-copy+.vq-start{
      margin-left:0!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-start:not(:has(svg))::before{
      content:'';
      width:13px;
      height:13px;
      margin-left:1.5px;
      display:block;
      background:var(--wayon-brand-cta-fg);
      mask:var(--wayon-icon-play) center/contain no-repeat;
      -webkit-mask:var(--wayon-icon-play) center/contain no-repeat;
      forced-color-adjust:none;
    }
    @media(hover:hover){
      body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-start:hover{
        background:var(--wayon-brand-cta-hover)!important;
        box-shadow:0 4px 12px -2px rgba(15,23,42,.32)!important;
      }
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-copy:active,
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-ready:not(.vq-done) .vq-start:active{
      transform:scale(.93)!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-done{
      display:flex!important;
      align-items:center!important;
      justify-content:space-between!important;
      flex-wrap:nowrap!important;
      gap:10px!important;
      width:100%!important;
      margin:2px 0 0!important;
      padding:10px 0 2px 0!important;
      border-radius:0!important;
      background:transparent!important;
      box-shadow:none!important;
      border-top:1px solid var(--apple-hairline)!important;
      min-width:0!important;
      box-sizing:border-box!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-done .vq-result-info{
      flex:1 1 auto!important;
      min-width:0!important;
      display:flex!important;
      align-items:center!important;
      flex-wrap:wrap!important;
      gap:6px 10px!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-done .vq-done-mark{
      display:inline-flex!important;
      align-items:center!important;
      height:24px!important;
      padding:0 8px!important;
      border-radius:999px!important;
      background:var(--wayon-sage-bg)!important;
      box-shadow:inset 0 0 0 1px var(--wayon-sage-ring)!important;
      color:var(--wayon-sage)!important;
      font-size:12px!important;
      font-weight:650!important;
      white-space:nowrap!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .vq-result-actions{
      flex:0 0 auto!important;
      display:inline-flex!important;
      align-items:center!important;
      justify-content:flex-end!important;
      flex-wrap:nowrap!important;
      gap:6px!important;
      margin:0 0 0 auto!important;
      padding:0!important;
    }
    @container (inline-size < 420px){
      body.wayon-workbench[data-mode=quiz] #list .quiz .vq-done{
        flex-wrap:wrap!important;
      }
      body.wayon-workbench[data-mode=quiz] #list .quiz .vq-done .vq-result-info{
        flex-basis:100%!important;
      }
    }
    @media(max-width:599px),(pointer:coarse){
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-fold,
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-session>.vq-remove-extra.fb-icon-btn,
      body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar .vq-actions>button.wayon-icon-btn,
      body.wayon-workbench[data-mode=quiz] #list .quiz .vq-paste .vq-paste-add{
        width:40px!important;
        min-width:40px!important;
        height:40px!important;
        min-height:40px!important;
      }
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz>.ux-quiz-rail{
      grid-column:2;
      position:sticky;
      top:76px;
      display:flex;
      flex-direction:column;
      gap:8px;
      min-width:0;
      align-self:start;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .ux-quiz-rail>.qgroup.vq-collapsed{
      width:100%!important;
      min-height:42px!important;
      margin:0!important;
      padding:10px 14px!important;
      border:0!important;
      border-radius:var(--wayon-r-inner)!important;
      display:flex!important;
      align-items:center!important;
      justify-content:center!important;
      background:var(--wayon-sage-bg)!important;
      box-shadow:inset 0 1px 0 var(--apple-card-rim),0 2px 8px -2px var(--apple-card-shadow-1),0 0 0 1px var(--wayon-sage-ring)!important;
      cursor:pointer!important;
      transition:transform .16s var(--apple-ease),background-color .16s ease,box-shadow .18s var(--apple-ease)!important;
    }
    @media(hover:hover){
      body.wayon-workbench[data-mode=quiz] #list .quiz .ux-quiz-rail>.qgroup.vq-collapsed:hover{
        background:var(--apple-surface)!important;
        transform:translateX(-3px);
        box-shadow:inset 0 1px 0 var(--apple-card-rim),0 8px 18px -6px rgba(46,125,91,.18),0 0 0 1px var(--wayon-sage)!important;
      }
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .ux-quiz-rail>.qgroup.vq-collapsed>.qhead{
      margin:0!important;
      padding:0!important;
      border:0!important;
      display:flex!important;
      align-items:center!important;
      justify-content:center!important;
      width:100%!important;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .ux-quiz-rail>.qgroup.vq-collapsed .vq-student-name{
      font-family:var(--wayon-name-font)!important;
      font-size:15px!important;
      font-weight:700!important;
      letter-spacing:-.01em!important;
      color:var(--fg)!important;
      white-space:nowrap;
      overflow:hidden;
      text-overflow:ellipsis;
      max-width:100%;
    }
    body.wayon-workbench[data-mode=quiz] #list .quiz .ux-quiz-rail>.qgroup.vq-collapsed .vq-fold-note,
    body.wayon-workbench[data-mode=quiz] #list .quiz .ux-quiz-rail>.qgroup.vq-collapsed .vq-meta,
    body.wayon-workbench[data-mode=quiz] #list .quiz .ux-quiz-rail>.qgroup.vq-collapsed .vq-fold{
      display:none!important;
    }
    body.wayon-workbench #list .ux-card-foot button.copy,
    body.wayon-workbench #list .ux-card-foot button.copy.wayon-icon-control{
      margin-inline-start:auto!important;
      width:34px!important;
      min-width:34px!important;
      height:34px!important;
      min-height:34px!important;
      padding:0!important;
      border-radius:999px!important;
      background:var(--wayon-brand-cta)!important;
      color:var(--wayon-brand-cta-fg)!important;
      box-shadow:0 2px 8px -2px rgba(15,23,42,.24)!important;
      transition:background-color .16s var(--apple-ease),box-shadow .16s var(--apple-ease),transform .12s var(--apple-ease)!important;
    }
    body.wayon-workbench #list .ux-card-foot button.copy svg{width:15px!important;height:15px!important;stroke-width:1.95!important}
    body.wayon-workbench #list .ux-card-foot button.copy[data-icon-action="Retry Copy"]{
      width:auto!important;
      min-width:58px!important;
      padding:0 12px!important;
      gap:4px!important;
    }
    body.wayon-workbench #list .item.copied .ux-card-foot button.copy{
      background:var(--wayon-btn-surface)!important;
      color:var(--fg)!important;
      box-shadow:inset 0 0 0 1px var(--wayon-btn-ring)!important;
    }
    body.wayon-workbench #list .ux-card-foot button.copy:hover{
      background:var(--wayon-brand-cta-hover)!important;
      box-shadow:0 4px 12px -2px rgba(15,23,42,.32)!important;
    }
    body.wayon-workbench #list .item.copied .ux-card-foot button.copy:hover{
      background:var(--wayon-btn-hover)!important;
      box-shadow:inset 0 0 0 1px var(--wayon-brand-ring)!important;
    }

    /* Right-side vertical folded stack (.ux-folded-rail): monochrome pure-name pills inside crisp white panel */
    body.wayon-workbench #list>.ux-folded-rail{
      grid-column:2;
      position:sticky;
      top:76px;
      display:flex;
      flex-direction:column;
      gap:7px;
      min-width:0;
      align-self:start;
    }
    body.wayon-workbench #list>.ux-folded-rail[data-only-folded="1"]{
      grid-column:2;
      justify-self:stretch;
    }
    body.wayon-workbench #list .ux-folded-rail>.item.folded{
      grid-column:auto!important;
      width:100%!important;
      min-height:40px!important;
      margin:0!important;
      padding:9px 12px!important;
      border:0!important;
      border-radius:var(--wayon-r-inner)!important;
      display:flex!important;
      flex-direction:row!important;
      align-items:center!important;
      justify-content:center!important;
      gap:6px!important;
      background:var(--wayon-sage-bg)!important;
      box-shadow:0 0 0 1px var(--wayon-sage-ring)!important;
      color:var(--fg)!important;
      cursor:pointer!important;
      overflow:hidden;
      transition:transform .16s var(--apple-ease),background-color .16s ease,box-shadow .18s var(--apple-ease)!important;
    }
    body.wayon-workbench #list .ux-folded-rail>.item.folded.study-folded{
      box-shadow:0 0 0 1px var(--wayon-brand-ring)!important;
    }
    @media(hover:hover){
      body.wayon-workbench #list .ux-folded-rail>.item.folded:hover{
        background:var(--wayon-brand-soft)!important;
        transform:none;
        box-shadow:0 0 0 1px var(--wayon-brand-ring)!important;
      }
      body.wayon-workbench #list .ux-folded-rail>.item.folded.study-folded:hover{
        box-shadow:0 0 0 1px var(--wayon-brand)!important;
      }
    }
    body.wayon-workbench #list .ux-folded-rail>.item.folded:active{transform:scale(.98)}
    body.wayon-workbench #list .ux-folded-rail .ux-fp-name{
      font-family:var(--wayon-name-font);
      font-size:14.5px;
      font-weight:600;
      letter-spacing:-.01em;
      color:var(--fg);
      white-space:nowrap;
      overflow:hidden;
      text-overflow:ellipsis;
      min-width:0;
      max-width:100%;
    }
    body.wayon-workbench #list .ux-folded-rail .ux-fp-tag.is-online{
      flex:0 0 auto;
      padding:1px 6px;
      border-radius:999px;
      background:var(--wayon-online-pill);
      color:var(--wayon-online);
      font-size:10px;
      font-weight:650;
      line-height:1.45;
      white-space:nowrap;
    }
    body.wayon-workbench[data-mode=plan] #list .item.copied:not(.folded),
    body.wayon-workbench[data-mode=done] #list .item.copied:not(.folded),
    body.wayon-workbench[data-mode=notice] #list .item.copied:not(.folded),
    body.wayon-workbench[data-mode=chasing] #list .item.copied:not(.folded){
      box-shadow:var(--wayon-panel-shadow),0 0 0 1px var(--wayon-panel-border)!important;
    }
    body.wayon-workbench #list .ux-past>.item,
    body.wayon-workbench #list .chasing-stopped>.item{margin-top:12px}

    @media(max-width:1023px){
      body.wayon-workbench[data-mode=plan] #list:has(>.ux-folded-rail),
      body.wayon-workbench[data-mode=done] #list:has(>.ux-folded-rail),
      body.wayon-workbench[data-mode=notice] #list:has(>.ux-folded-rail),
      body.wayon-workbench[data-mode=chasing] #list:has(>.ux-folded-rail),
      body.wayon-workbench #list.ux-focus-layout,
      body.wayon-workbench[data-mode=quiz] #list .quiz:has(>.ux-quiz-rail){
        display:flex!important;
        flex-direction:column!important;
        align-items:stretch!important;
        min-width:0!important;
        max-width:100%!important;
      }
      body.wayon-workbench #list>.ux-pending-rail,
      body.wayon-workbench #list .ux-rail-head,
      body.wayon-workbench #list .ux-rail-empty,
      body.wayon-workbench #list .ux-rail-tip,
      body.wayon-workbench #list .ux-rail-open,
      body.wayon-workbench #list .ux-stage-empty,
      body.wayon-workbench #list>.ux-folded-rail[data-empty-folded="1"]{
        display:none!important;
      }
      body.wayon-workbench #list>.ux-aircon,
      body.wayon-workbench #list>.study-form,
      body.wayon-workbench[data-mode=quiz] #list .quiz>.head{order:0}
      body.wayon-workbench #list>.ux-folded-rail,
      body.wayon-workbench[data-mode=quiz] #list .quiz>.ux-quiz-rail{
        order:1;
        position:static!important;
        align-self:stretch!important;
        width:100%!important;
        max-width:100%!important;
        min-width:0!important;
        box-sizing:border-box!important;
        background:transparent!important;
        border:0!important;
        box-shadow:none!important;
        min-height:0!important;
        max-height:none!important;
        flex-direction:row!important;
        flex-wrap:nowrap!important;
        overflow-x:auto!important;
        overscroll-behavior-x:contain;
        scroll-snap-type:x proximity;
        scrollbar-width:none;
        -webkit-overflow-scrolling:touch;
        gap:8px!important;
        padding:2px 2px!important;
      }
      body.wayon-workbench #list>.ux-folded-rail::-webkit-scrollbar,
      body.wayon-workbench[data-mode=quiz] #list .quiz>.ux-quiz-rail::-webkit-scrollbar{display:none}
      body.wayon-workbench #list>.ux-focus-stage{
        order:2;
        background:transparent!important;
        border:0!important;
        box-shadow:none!important;
        min-height:0!important;
        padding:0!important;
        display:flex!important;
        flex-direction:column!important;
        gap:14px!important;
        min-width:0!important;
        max-width:100%!important;
      }
      body.wayon-workbench #list>.ux-focus-stage>.item:not(.folded){
        background:var(--wayon-panel-bg)!important;
        border:1px solid var(--wayon-panel-border)!important;
        box-shadow:var(--wayon-panel-shadow)!important;
      }
      body.wayon-workbench #list>.ux-active-grid,
      body.wayon-workbench[data-mode=quiz] #list .quiz>.ux-quiz-grid,
      body.wayon-workbench #list>.ux-all-done,
      body.wayon-workbench[data-mode=quiz] #list .quiz>.ux-all-done{order:2}
      body.wayon-workbench #list>.ux-all-done,
      body.wayon-workbench[data-mode=quiz] #list .quiz>.ux-all-done{
        min-height:220px!important;
        padding:24px 16px!important;
      }
      body.wayon-workbench #list .ux-all-done>.ux-stage-empty{display:flex!important}
      body.wayon-workbench #list>.ux-past,
      body.wayon-workbench #list>.chasing-stopped,
      body.wayon-workbench #list>.online-shelf,
      body.wayon-workbench #list>.removed-shelf{order:3;min-width:0;max-width:100%}
      body.wayon-workbench #list .ux-folded-rail>.item.folded,
      body.wayon-workbench[data-mode=quiz] #list .quiz .ux-quiz-rail>.qgroup.vq-collapsed{
        flex:0 0 auto!important;
        scroll-snap-align:start;
        width:auto!important;
        max-width:100%!important;
        min-height:36px!important;
        padding:7px 14px!important;
        border-radius:999px!important;
        background:var(--wayon-panel-bg)!important;
      }
      body.wayon-workbench #list>.ux-folded-rail:not([data-empty-folded="1"])>.ux-rail-head{
        display:inline-flex!important;
        flex:0 0 auto!important;
        align-items:center!important;
        gap:5px!important;
        margin:0!important;
        padding:0 6px 0 2px!important;
        border:0!important;
        font-size:12px!important;
        font-weight:600!important;
        color:var(--muted)!important;
        white-space:nowrap!important;
      }
      body.wayon-workbench #list .ux-folded-rail>.item.folded:not([data-ux-chasing-name])::before{
        content:'✓'!important;
        display:inline-block!important;
        color:var(--wayon-sage,#15803D)!important;
        font-size:12px!important;
        font-weight:700!important;
        line-height:1!important;
        flex:none!important;
      }
      body.wayon-workbench #list .ux-folded-rail>.item.folded:not([data-ux-chasing-name])[data-ux-copied-time]::after{
        content:attr(data-ux-copied-time)!important;
        display:inline-block!important;
        color:var(--muted)!important;
        font-size:11px!important;
        font-weight:500!important;
        font-variant-numeric:tabular-nums!important;
        line-height:1!important;
        flex:none!important;
      }
    }

    @media(max-width:599px){
      body.wayon-workbench .main-content .ux-topbar-panel>.workspace-top-bar,
      body.wayon-workbench .main-content .ux-topbar-panel>.workspace-sub-bar{display:contents!important}
      body.wayon-workbench[data-mode=plan] #list,
      body.wayon-workbench[data-mode=done] #list,
      body.wayon-workbench[data-mode=notice] #list,
      body.wayon-workbench[data-mode=chasing] #list,
      body.wayon-workbench[data-mode=quiz] #list .quiz,
      body.wayon-workbench #list>.ux-active-grid,
      body.wayon-workbench[data-mode=quiz] #list .quiz>.ux-quiz-grid{
        grid-template-columns:minmax(0,1fr)!important;
        gap:14px!important;
      }
      body.wayon-workbench[data-mode=plan] #list .item:not(.folded),
      body.wayon-workbench[data-mode=done] #list .item:not(.folded),
      body.wayon-workbench[data-mode=notice] #list .item:not(.folded),
      body.wayon-workbench[data-mode=chasing] #list .item:not(.folded){
        padding:16px 16px 14px!important;
        border-radius:var(--wayon-r-panel)!important;
      }
      body.wayon-workbench[data-mode=plan] #list .item:not(.folded) .head,
      body.wayon-workbench[data-mode=done] #list .item:not(.folded) .head,
      body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .head,
      body.wayon-workbench[data-mode=chasing] #list .item:not(.folded) .head{
        margin:-16px -16px 0!important;
        padding:14px 16px 11px!important;
        border-radius:var(--wayon-r-panel) var(--wayon-r-panel) 0 0!important;
      }
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed){
        padding:16px 16px 14px!important;
        border-radius:var(--wayon-r-panel)!important;
      }
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed)>.qhead{
        margin:-16px -16px 0!important;
        padding:14px 16px 11px 16px!important;
        border-radius:var(--wayon-r-panel) var(--wayon-r-panel) 0 0!important;
      }
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-student-name{
        padding-right:52px!important;
      }
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-fold{
        top:10px!important;
        right:16px!important;
      }
      body.wayon-workbench[data-mode=quiz] #list .quiz .vq-done{
        flex-wrap:wrap!important;
      }
      body.wayon-workbench #list .ux-card-foot button.small.wayon-icon-control,
      body.wayon-workbench #list .ux-card-foot button.small{
        width:38px!important;
        min-width:38px!important;
        height:38px!important;
        min-height:38px!important;
      }
      body.wayon-workbench #list .ux-card-foot button.copy,
      body.wayon-workbench #list .ux-card-foot button.copy.wayon-icon-control{
        width:38px!important;
        min-width:38px!important;
        height:38px!important;
        min-height:38px!important;
        padding:0!important;
      }
      body.wayon-workbench #list .ux-card-foot button.copy[data-icon-action="Retry Copy"]{
        width:auto!important;
        padding:0 15px!important;
      }
      body.wayon-workbench .ux-plan-quiz .vq-bar .vq-tabs button{
        height:30px!important;
        min-height:30px!important;
        padding:0 4px!important;
        font-size:11.5px!important;
      }
      body.wayon-workbench .ux-plan-quiz-head-acts button.fb-icon-btn:not(.vq-primary-add),
      body.wayon-workbench .ux-plan-quiz .vq-actions button.fb-icon-btn:not(.vq-primary-add),
      body.wayon-workbench .ux-plan-quiz .mr-bar-actions button.fb-icon-btn.wayon-icon-btn:not(.vq-primary-add),
      body.wayon-workbench .ux-plan-quiz .mr-row-acts button.fb-icon-btn.wayon-icon-btn{
        width:32px!important;
        min-width:32px!important;
        height:32px!important;
        min-height:32px!important;
      }
      body.wayon-workbench .ux-plan-quiz-head-acts .vq-primary-add,
      body.wayon-workbench .ux-plan-quiz .ux-plan-quiz-head-acts button.fb-icon-btn.wayon-icon-btn.vq-primary-add,
      body.wayon-workbench .ux-plan-quiz .vq-bar .vq-actions .vq-primary-add{
        width:32px!important;
        min-width:32px!important;
        height:32px!important;
        min-height:32px!important;
        padding:0!important;
      }
      body.wayon-workbench .ux-plan-quiz .vq-paste .vq-paste-add{
        width:32px!important;
        min-width:32px!important;
        height:32px!important;
        min-height:32px!important;
        padding:0!important;
      }
      body.wayon-workbench .ux-plan-quiz .vq-ready:not(.vq-done)>button.fb-icon-btn:not(.vq-start){
        width:34px!important;
        min-width:34px!important;
        height:34px!important;
        min-height:34px!important;
      }
      body.wayon-workbench .ux-plan-quiz .vq-paste{
        padding-right:8px!important;
      }
      body.wayon-workbench .ux-plan-quiz .vq-ready:not(.vq-done){
        padding-right:8px!important;
      }
      body.wayon-workbench .ux-plan-quiz .vq-ready:not(.vq-done) .vq-start,
      body.wayon-workbench .ux-plan-quiz .mr-row-acts button.fb-icon-btn.wayon-icon-btn.pri{
        width:34px!important;
        min-width:34px!important;
        height:34px!important;
        min-height:34px!important;
        padding:0!important;
      }
      body.wayon-workbench .ux-plan-quiz .vq-done{
        padding-right:7px!important;
      }
      body.wayon-workbench .ux-plan-quiz .vq-result-actions button.fb-icon-btn{
        width:36px!important;
        min-width:36px!important;
        height:36px!important;
        min-height:36px!important;
      }
      body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task:not(.study-task)>.mark,
      body.wayon-workbench[data-mode=done] #list .item:not(.folded) .task.study-task>.study-marks{
        margin:0 6px 0 0!important;
      }
    }

    /* ---- 2026-12-05 Desktop Hover-Only Sidebar Labels + Sitewide Card/Row Hover-Reveal Action Controls ---- */
    @media(min-width:1024px) and (hover:hover) and (pointer:fine){
      body.wayon-workbench .sidebar #tabs button,
      body.wayon-workbench .sidebar #tabs button.ux-labelled,
      body.wayon-workbench .sidebar #nav-ledger,
      body.wayon-workbench .sidebar #nav-ledger.ux-labelled,
      body.wayon-workbench .sidebar #wayon-rules-btn,
      body.wayon-workbench .sidebar #wayon-rules-btn.ux-labelled,
      body.wayon-workbench .sidebar #account-settings>summary,
      body.wayon-workbench .sidebar #account-settings>summary.wayon-icon-control{
        position:relative!important;
        gap:0!important;
      }
      body.wayon-workbench .sidebar #tabs button>span[aria-hidden]:not(.ux-badge),
      body.wayon-workbench .sidebar #nav-ledger>span[aria-hidden]:not(.ux-badge),
      body.wayon-workbench .sidebar #wayon-rules-btn>span[aria-hidden]:not(.ux-badge),
      body.wayon-workbench .sidebar #account-settings>summary>span[aria-hidden]:not(.ux-badge),
      body.wayon-workbench .sidebar #tabs button:not(:has(>span[aria-hidden]:not(.ux-badge)))>svg,
      body.wayon-workbench .sidebar #nav-ledger:not(:has(>span[aria-hidden]:not(.ux-badge)))>svg,
      body.wayon-workbench .sidebar #wayon-rules-btn:not(:has(>span[aria-hidden]:not(.ux-badge)))>svg,
      body.wayon-workbench .sidebar #account-settings>summary:not(:has(>span[aria-hidden]:not(.ux-badge)))>svg{
        transform:translate3d(0,0,0)!important;
        transition:transform .18s var(--apple-ease-out,cubic-bezier(.22,1,.36,1))!important;
      }
      body.wayon-workbench .sidebar #tabs button .ux-label,
      body.wayon-workbench .sidebar #nav-ledger .ux-label,
      body.wayon-workbench .sidebar #wayon-rules-btn .ux-label,
      body.wayon-workbench .sidebar #account-settings>summary .ux-label{
        position:absolute!important;
        left:0!important;
        right:0!important;
        bottom:5px!important;
        text-align:center!important;
        opacity:0!important;
        transform:translate3d(0,3px,0)!important;
        pointer-events:none!important;
        transition:opacity .16s var(--apple-ease,ease),transform .18s var(--apple-ease-out,cubic-bezier(.22,1,.36,1))!important;
      }
      body.wayon-workbench .sidebar #tabs button:is(:hover,:focus-visible)>span[aria-hidden]:not(.ux-badge),
      body.wayon-workbench .sidebar #nav-ledger:is(:hover,:focus-visible)>span[aria-hidden]:not(.ux-badge),
      body.wayon-workbench .sidebar #wayon-rules-btn:is(:hover,:focus-visible)>span[aria-hidden]:not(.ux-badge),
      body.wayon-workbench .sidebar #account-settings>summary:is(:hover,:focus-visible)>span[aria-hidden]:not(.ux-badge),
      body.wayon-workbench .sidebar #account-settings[open]>summary>span[aria-hidden]:not(.ux-badge),
      body.wayon-workbench .sidebar #tabs button:is(:hover,:focus-visible):not(:has(>span[aria-hidden]:not(.ux-badge)))>svg,
      body.wayon-workbench .sidebar #nav-ledger:is(:hover,:focus-visible):not(:has(>span[aria-hidden]:not(.ux-badge)))>svg,
      body.wayon-workbench .sidebar #wayon-rules-btn:is(:hover,:focus-visible):not(:has(>span[aria-hidden]:not(.ux-badge)))>svg,
      body.wayon-workbench .sidebar #account-settings>summary:is(:hover,:focus-visible):not(:has(>span[aria-hidden]:not(.ux-badge)))>svg,
      body.wayon-workbench .sidebar #account-settings[open]>summary:not(:has(>span[aria-hidden]:not(.ux-badge)))>svg{
        transform:translate3d(0,-6px,0)!important;
      }
      body.wayon-workbench .sidebar #tabs button:is(:hover,:focus-visible) .ux-label,
      body.wayon-workbench .sidebar #nav-ledger:is(:hover,:focus-visible) .ux-label,
      body.wayon-workbench .sidebar #wayon-rules-btn:is(:hover,:focus-visible) .ux-label,
      body.wayon-workbench .sidebar #account-settings>summary:is(:hover,:focus-visible) .ux-label,
      body.wayon-workbench .sidebar #account-settings[open]>summary .ux-label{
        opacity:1!important;
        transform:translate3d(0,0,0)!important;
      }
    }
    @media(hover:hover) and (pointer:fine){
      /* Topbar auxiliary controls (#study-slot '+', .ux-quiz-add '+', #workflow-tools 'ℹ / ☰ / ↻'): calm visible at rest, full opacity on hover */
      body.wayon-workbench .main-content>.ux-topbar-panel #study-slot,
      body.wayon-workbench[data-mode=quiz] .main-content>.ux-topbar-panel .ux-quiz-add:not([hidden]),
      body.wayon-workbench .main-content>.ux-topbar-panel #workflow-tools,
      body.wayon-workbench .sidebar-footer>#workflow-tools{
        opacity:.85;
        transition:opacity .16s cubic-bezier(0.23,1,0.32,1)!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel:is(:hover,:focus-within) #study-slot,
      body.wayon-workbench[data-mode=quiz] .main-content>.ux-topbar-panel:is(:hover,:focus-within) .ux-quiz-add:not([hidden]),
      body.wayon-workbench .main-content>.ux-topbar-panel:is(:hover,:focus-within) #workflow-tools,
      body.wayon-workbench .main-content>.ux-topbar-panel #workflow-tools:has(#workflow-checks[open],:disabled,[aria-busy="true"]),
      body.wayon-workbench .sidebar:is(:hover,:focus-within) .sidebar-footer>#workflow-tools,
      body.wayon-workbench .sidebar-footer>#workflow-tools:has(#workflow-checks[open],:disabled,[aria-busy="true"]){
        opacity:1;
      }

      /* Zoned card hover: header zone vs. task rows vs. add-row vs. footer zone */
      body.wayon-workbench #list .item:not(.folded) .ux-card-foot,
      body.wayon-workbench #list .item:not(.folded) .head :is(button.small,button.copy,.study-actions){
        opacity:.85;
        transition:opacity .16s cubic-bezier(0.23,1,0.32,1);
      }
      body.wayon-workbench #list .item:not(.folded) .head:is(:hover,:focus-within) :is(button.small,button.copy,.study-actions),
      body.wayon-workbench #list .item:not(.folded) .ux-card-foot:is(:hover,:focus-within),
      body.wayon-workbench[data-mode=plan] #list .item:not(.folded) .ux-card-foot,
      body.wayon-workbench[data-mode=done] #list .item:not(.folded) .ux-card-foot,
      body.wayon-workbench[data-mode=chasing] #list .item:not(.folded) .ux-card-foot,
      body.wayon-workbench[data-mode=notice] #list .item:not(.folded):is(:hover,:focus-within) .ux-card-foot,
      body.wayon-workbench[data-mode=notice] #list .item:not(.folded) .ux-card-foot:has(>.ux-notice-prequiz),
      body.wayon-workbench #list .item:not(.folded) .ux-card-foot:has(button.copy[data-icon-action="Retry Copy"]),
      body.wayon-workbench #list .item:not(.folded) .head button.copy[data-icon-action="Retry Copy"]{
        opacity:1;
      }
      body.wayon-workbench[data-mode=done] #list .item:not(.folded) .add-btn,
      body.wayon-workbench[data-mode=done] #list .item:not(.folded) .tasks~button{
        opacity:.85!important;
        transition:opacity .16s cubic-bezier(0.23,1,0.32,1),background-color .16s ease,color .16s ease!important;
      }
      body.wayon-workbench[data-mode=done] #list .item:not(.folded) .tasks>div:last-child:is(:hover,:focus-within) .add-btn,
      body.wayon-workbench[data-mode=done] #list .item:not(.folded) .study-op-row:is(:hover,:focus-within) .add-btn,
      body.wayon-workbench[data-mode=done] #list .item:not(.folded) .add-btn:is(:hover,:focus-visible),
      body.wayon-workbench[data-mode=done] #list .item:not(.folded) .tasks~button:is(:hover,:focus-visible){
        opacity:1!important;
      }
      body.wayon-workbench[data-mode=chasing] #list .task.no>button.small,
      body.wayon-workbench[data-mode=chasing] #list .task.ok>button.small,
      body.wayon-workbench[data-mode=chasing] #list .chasing-stopped>.item.folded .head>button.small{
        opacity:.85;
        transition:opacity .16s cubic-bezier(0.23,1,0.32,1),background-color .16s cubic-bezier(0.23,1,0.32,1),border-color .16s cubic-bezier(0.23,1,0.32,1),color .16s ease,transform .12s cubic-bezier(0.23,1,0.32,1)!important;
      }
      body.wayon-workbench[data-mode=chasing] #list .task.no:is(:hover,:focus-within)>button.small,
      body.wayon-workbench[data-mode=chasing] #list .task.ok:is(:hover,:focus-within)>button.small,
      body.wayon-workbench[data-mode=chasing] #list .chasing-stopped>.item.folded .head:is(:hover,:focus-within)>button.small{
        opacity:1;
      }
      body.wayon-workbench .ux-aircon button{
        opacity:.88;
        transition:opacity .16s cubic-bezier(0.23,1,0.32,1),background-color .16s cubic-bezier(0.23,1,0.32,1),color .16s ease;
      }
      body.wayon-workbench .ux-aircon:is(:hover,:focus-within) button{
        opacity:1;
      }

      /* Quiz card (.qgroup:not(.vq-collapsed)) strictly partitioned into 3 independent hover zones:
         Zone 1: .qhead (fold ✓ + unchecked 前○/后○ + remove-extra)
         Zone 2: .vq-bar (tab bar actions 🔗 / ✨ / +)
         Zone 3: .vq-ready / .vq-done / .vq-paste (per-section action buttons) */
      body.wayon-workbench[data-mode=quiz] #list .quiz .vq-bar{
        padding-block:3px!important;
        margin-block:-3px!important;
      }
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-fold,
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-session>.vq-remove-extra,
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-session>button.vq-check:not(.on),
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-bar .vq-actions,
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-ready:not(.vq-done)>button,
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-done .vq-result-actions,
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-paste .vq-paste-add{
        opacity:0;
        transition:opacity .16s var(--apple-ease,ease),background-color .16s var(--apple-ease,ease),color .16s ease,box-shadow .16s ease,transform .12s var(--apple-ease,ease)!important;
      }
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed)>.qhead:is(:hover,:focus-within) .vq-fold,
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed)>.qhead:is(:hover,:focus-within) .vq-session>.vq-remove-extra,
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed)>.qhead:is(:hover,:focus-within) .vq-session>button.vq-check:not(.on),
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-fold:is(:hover,:focus-visible){
        opacity:1;
      }
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-bar:is(:hover,:focus-within) .vq-actions,
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-bar .vq-actions:has([data-copied="1"]){
        opacity:1;
      }
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-ready:not(.vq-done):is(:hover,:focus-within)>button,
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-ready:not(.vq-done)>button[data-copied="1"]{
        opacity:1;
      }
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-done:is(:hover,:focus-within) .vq-result-actions,
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-done .vq-result-actions:has([data-copied="1"]){
        opacity:1;
      }
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-paste:is(:hover,:focus-within) .vq-paste-add,
      body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed) .vq-paste-wrap:is(:hover,:focus-within,[data-has-text="1"]) .vq-paste-add{
        opacity:1;
      }
    }

    /* Online tasks collapsible secondary shelf (held back / pending morning verification) */
    body.wayon-workbench .online-shelf{
      display:flex;flex-direction:column;gap:8px;margin-top:10px;padding:10px 14px;
      border-radius:var(--wayon-r-panel,24px);border:1px solid var(--line,rgba(29,29,31,.08));
      background:var(--card,#fff);
    }
    body.wayon-workbench .online-shelf-group{border:0;margin:0;padding:0}
    body.wayon-workbench .online-shelf-group + .online-shelf-group{
      border-top:1px solid var(--line,rgba(29,29,31,.08));padding-top:8px;
    }
    body.wayon-workbench .online-shelf-group>summary{
      cursor:pointer;font-size:13px;font-weight:600;color:var(--muted,#6e6e73);
      padding:6px 4px;min-height:36px;display:flex;align-items:center;gap:6px;
      list-style-position:inside;border-radius:10px;
    }
    body.wayon-workbench .online-shelf-group>summary:hover{color:var(--fg,#1d1d1f)}
    body.wayon-workbench .online-shelf-group>summary:focus-visible{outline:2px solid var(--wayon-ink,#18181b);outline-offset:2px}
    body.wayon-workbench .online-shelf-rows{display:flex;flex-direction:column;gap:6px;padding:6px 4px 4px}
    body.wayon-workbench .online-shelf-row{
      display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 10px;
      padding:8px 12px;border-radius:12px;background:var(--code-bg,rgba(118,118,128,.08));
      font-size:13px;line-height:1.5;color:var(--fg-secondary,#515154);
    }
    body.wayon-workbench .online-shelf-name{font-weight:600;color:var(--fg,#1d1d1f);white-space:nowrap}
    body.wayon-workbench .online-shelf-tasks{flex:1 1 200px;min-width:0;word-break:break-word}
    body.wayon-workbench .online-shelf-tag{
      font-size:11.5px;color:var(--muted,#6e6e73);white-space:nowrap;
      padding:2px 8px;border-radius:999px;border:1px solid var(--line,rgba(29,29,31,.1));
    }

    /* Schedule / task-list removal trace shelf & left-rail jump chip */
    body.wayon-workbench .removed-shelf{
      display:flex;flex-direction:column;gap:8px;margin-top:10px;padding:10px 14px;
      border-radius:var(--wayon-r-panel,24px);border:1px solid var(--line,rgba(29,29,31,.08));
      background:var(--card,#fff);
    }
    body.wayon-workbench .removed-shelf-group{border:0;margin:0;padding:0}
    body.wayon-workbench .removed-shelf-group>summary{
      cursor:pointer;font-size:13px;font-weight:600;color:var(--warning-fg,#8A5300);
      padding:6px 4px;min-height:36px;display:flex;align-items:center;gap:7px;
      list-style-position:inside;border-radius:10px;
    }
    body.wayon-workbench .removed-shelf-group>summary:hover{color:var(--fg,#1d1d1f)}
    body.wayon-workbench .removed-shelf-group>summary:focus-visible{outline:2px solid var(--wayon-ink,#18181b);outline-offset:2px}
    body.wayon-workbench .removed-shelf-rows{display:flex;flex-direction:column;gap:8px;padding:6px 4px 4px}
    body.wayon-workbench .removed-shelf-row{
      display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-radius:12px;
      background:var(--code-bg,rgba(118,118,128,.08));border:1px solid var(--line,rgba(29,29,31,.08));
      font-size:13px;line-height:1.5;color:var(--fg-secondary,#515154);
    }
    body.wayon-workbench #list .ux-rail-divider.is-removed{color:var(--warning-fg,#8A5300)}
    body.wayon-workbench #list .ux-removed-jump{
      width:100%;display:flex;flex-direction:column;align-items:flex-start;gap:2px;
      padding:7px 10px;border:1px dashed var(--line-strong,rgba(15,35,65,.18));border-radius:10px;
      background:var(--warning-bg,#FEF7E6);color:var(--warning-fg,#8A5300);
      font-size:12.5px;line-height:1.35;text-align:left;cursor:pointer;
      transition:background-color .15s ease,border-color .15s ease,transform .12s ease;
    }
    body.wayon-workbench #list .ux-removed-jump:hover{
      border-color:var(--accent,#0F6CBD);background:var(--accent-subtle,#EBF3FC);color:var(--accent,#0F6CBD);
    }
    body.wayon-workbench #list .ux-removed-jump-name{font-weight:600;color:var(--fg,#1B2430)}
    body.wayon-workbench #list .ux-removed-jump-sub{font-size:11px;opacity:.88;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}

    /* Full-page overlay panels (反馈 / 资料 / 备忘 / 模考 / 教务 / 空调) must always hide #list regardless of underlying data-mode on desktop and mobile */
    body.wayon-workbench[data-feedback-open] .main-content #list,
    body.wayon-workbench[data-mode][data-feedback-open] .main-content #list.ux-focus-layout,
    body.wayon-workbench[data-library-open] .main-content #list,
    body.wayon-workbench[data-mode][data-library-open] .main-content #list.ux-focus-layout,
    body.wayon-workbench[data-memo-open] .main-content #list,
    body.wayon-workbench[data-mode][data-memo-open] .main-content #list.ux-focus-layout,
    body.wayon-workbench[data-mocks-open] .main-content #list,
    body.wayon-workbench[data-mode][data-mocks-open] .main-content #list.ux-focus-layout,
    body.wayon-workbench[data-ledger-open] .main-content #list,
    body.wayon-workbench[data-mode][data-ledger-open] .main-content #list.ux-focus-layout,
    body.wayon-workbench[data-aircon-open] .main-content #list,
    body.wayon-workbench[data-mode][data-aircon-open] .main-content #list.ux-focus-layout,
    body.wayon-workbench[data-feedback-open] .main-content .ux-topbar-panel,
    body.wayon-workbench[data-library-open] .main-content .ux-topbar-panel,
    body.wayon-workbench[data-memo-open] .main-content .ux-topbar-panel,
    body.wayon-workbench[data-mocks-open] .main-content .ux-topbar-panel,
    body.wayon-workbench[data-ledger-open] .main-content .ux-topbar-panel,
    body.wayon-workbench[data-aircon-open] .main-content .ux-topbar-panel{
      display:none!important;
    }

    /* ---- 2026-12-30 Native Motion, Dialog @starting-style, Touch Stability & ⌘K Command Palette ---- */
    :root{
      --ux-ease-out:cubic-bezier(0.23,1,0.32,1);
      --ux-ease-drawer:cubic-bezier(0.32,0.72,0,1);
    }
    body.wayon-workbench :is(button,summary,a,[role="button"]){
      touch-action:manipulation;
    }
    body.wayon-workbench .ux-focus-rail,
    body.wayon-workbench .ux-focus-stage,
    body.wayon-workbench .ux-plan-quiz-body,
    body.wayon-workbench .ux-st-body,
    body.wayon-workbench #ux-cmdk .ux-cmdk-list{
      overscroll-behavior:contain;
    }
    @media(prefers-reduced-motion:no-preference){
      body.wayon-workbench :is(#tabs button,#subtabs button,#days button,#wayon-rules-btn,#nav-ledger,.ux-quiz-add,.ux-aircon button,.ux-chip,.ux-plan-quiz-toggle,#ux-student button,.workflow-icon,#study-add,#ux-cmdk-btn){
        transition:background-color .16s var(--ux-ease-out),color .16s var(--ux-ease-out),border-color .16s var(--ux-ease-out),transform .15s var(--ux-ease-out),opacity .16s var(--ux-ease-out);
      }
      body.wayon-workbench :is(#tabs button,#subtabs button,#days button,#wayon-rules-btn,#nav-ledger,.ux-quiz-add,.ux-aircon button,.ux-chip,.ux-plan-quiz-toggle,#ux-student button,.workflow-icon,#study-add,#ux-cmdk-btn,.ux-card-foot button):active:not(:disabled){
        transform:scale(.97);
      }
      body.wayon-workbench #list .ux-roster-btn:active{
        transform:scale(.985);
      }
    }
    /* Native <dialog> #ux-student smooth entrance + ::backdrop sync via @starting-style */
    body.wayon-workbench #ux-student[open],
    dialog#ux-shortcuts[open]{
      opacity:1;
      transform:scale(1);
      transition:opacity .18s var(--ux-ease-out),transform .2s var(--ux-ease-out),overlay .2s allow-discrete,display .2s allow-discrete;
    }
    @starting-style{
      body.wayon-workbench #ux-student[open],
      dialog#ux-shortcuts[open]{
        opacity:0;
        transform:scale(.96);
      }
    }
    body.wayon-workbench #ux-student::backdrop,
    dialog#ux-shortcuts::backdrop{
      opacity:0;
      transition:opacity .18s var(--ux-ease-out),overlay .2s allow-discrete,display .2s allow-discrete;
    }
    body.wayon-workbench #ux-student[open]::backdrop,
    dialog#ux-shortcuts[open]::backdrop{
      opacity:1;
    }
    @starting-style{
      body.wayon-workbench #ux-student[open]::backdrop,
      dialog#ux-shortcuts[open]::backdrop{
        opacity:0;
      }
    }
    body.wayon-workbench .ux-undo-toast{
      transition:opacity .18s var(--ux-ease-out),transform .2s var(--ux-ease-out);
    }
    @media(prefers-reduced-motion:reduce){
      body.wayon-workbench #ux-student[open],
      body.wayon-workbench #ux-student::backdrop,
      dialog#ux-shortcuts[open],
      dialog#ux-shortcuts::backdrop,
      body.wayon-workbench .ux-undo-toast{
        transition:none!important;
        transform:none!important;
      }
      body.wayon-workbench .ux-undo-toast.show{
        transform:translate(-50%,0)!important;
      }
      @starting-style{
        body.wayon-workbench #ux-student[open],
        dialog#ux-shortcuts[open]{transform:none}
      }
    }

    /* Lightweight keyboard shortcut cheat-sheet overlay (#ux-shortcuts) */
    dialog#ux-shortcuts:not([open]){display:none!important}
    dialog#ux-shortcuts[open]{
      position:fixed;
      inset:50% auto auto 50%;
      margin:0;
      translate:-50% -50%;
      width:min(440px,calc(100vw - 24px));
      max-height:min(80dvh,520px);
      padding:0;
      border:0;
      border-radius:var(--wayon-r-panel,20px);
      background:var(--card,#fff);
      color:var(--fg,#1d1d1f);
      box-shadow:0 28px 80px -16px rgba(0,0,0,.34),0 0 0 .5px var(--line-strong,rgba(15,23,42,.14));
      display:flex;
      flex-direction:column;
      overflow:hidden;
      overscroll-behavior:contain;
      font-family:var(--sans,-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC",sans-serif);
    }
    dialog#ux-shortcuts::backdrop{
      background:rgba(15,23,42,.32);
      backdrop-filter:blur(6px);
      -webkit-backdrop-filter:blur(6px);
    }
    dialog#ux-shortcuts .ux-sc-head{
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:10px;
      padding:14px 18px;
      border-bottom:1px solid var(--line,rgba(15,23,42,.08));
    }
    dialog#ux-shortcuts .ux-sc-head h2{
      margin:0;
      font-size:15.5px;
      font-weight:650;
      letter-spacing:-.01em;
    }
    dialog#ux-shortcuts .ux-sc-close{
      width:30px;
      height:30px;
      padding:0;
      border:0;
      border-radius:999px;
      background:var(--wayon-btn-surface,#f3f4f6);
      color:var(--fg-secondary,#515154);
      font-size:18px;
      line-height:1;
      cursor:pointer;
      display:inline-flex;
      align-items:center;
      justify-content:center;
      transition:background-color 150ms var(--ux-ease-out),color 150ms var(--ux-ease-out),transform 120ms var(--ux-ease-out);
    }
    dialog#ux-shortcuts .ux-sc-close:active{transform:scale(.97)}
    dialog#ux-shortcuts .ux-sc-body{
      padding:12px 18px 16px;
      overflow-y:auto;
      display:flex;
      flex-direction:column;
      gap:12px;
    }
    dialog#ux-shortcuts .ux-sc-sec{
      display:flex;
      flex-direction:column;
      gap:6px;
    }
    dialog#ux-shortcuts .ux-sc-sec h3{
      margin:0;
      font-size:11.5px;
      font-weight:600;
      color:var(--muted,#6e6e73);
      letter-spacing:.02em;
    }
    dialog#ux-shortcuts .ux-sc-row{
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:12px;
      padding:5px 0;
      font-size:13.5px;
    }
    dialog#ux-shortcuts .ux-sc-keys{
      display:inline-flex;
      align-items:center;
      gap:4px;
      flex:none;
    }
    dialog#ux-shortcuts kbd{
      display:inline-flex;
      align-items:center;
      justify-content:center;
      min-width:24px;
      height:22px;
      padding:0 6px;
      border-radius:6px;
      background:var(--wayon-btn-surface,#f3f4f6);
      border:1px solid var(--line-strong,rgba(15,23,42,.12));
      color:var(--fg,#1d1d1f);
      font:600 11.5px/1 ui-monospace,SFMono-Regular,Menlo,monospace;
    }

    /* Native zero-dependency ⌘K / Ctrl+K quick-jump palette (#ux-cmdk) — intentionally zero open/close transition */
    dialog#ux-cmdk:not([open]){display:none!important}
    dialog#ux-cmdk[open]{
      position:fixed;
      inset:min(14vh,120px) 0 auto 0;
      margin:0 auto;
      width:min(540px,calc(100vw - 24px));
      max-height:min(70vh,520px);
      padding:0;
      border:0;
      border-radius:var(--wayon-r-panel,22px);
      background:var(--card,#fff);
      color:var(--fg,#1d1d1f);
      box-shadow:0 28px 80px -16px rgba(0,0,0,.34),0 0 0 .5px var(--line-strong,rgba(15,23,42,.14));
      display:flex;
      flex-direction:column;
      overflow:hidden;
      overscroll-behavior:contain;
      font-family:var(--sans,-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC",sans-serif);
    }
    dialog#ux-cmdk::backdrop{
      background:rgba(15,23,42,.34);
      backdrop-filter:blur(6px);
      -webkit-backdrop-filter:blur(6px);
      overscroll-behavior:contain;
    }
    dialog#ux-cmdk .ux-cmdk-head{
      display:flex;
      align-items:center;
      gap:10px;
      padding:12px 16px;
      border-bottom:1px solid var(--line,rgba(15,23,42,.08));
    }
    dialog#ux-cmdk .ux-cmdk-ico{
      width:17px;
      height:17px;
      flex:none;
      color:var(--muted,#6e6e73);
      display:inline-flex;
      align-items:center;
      justify-content:center;
    }
    dialog#ux-cmdk .ux-cmdk-input{
      flex:1 1 auto;
      min-width:0;
      border:0;
      background:transparent;
      color:var(--fg,#1d1d1f);
      font:500 15px/1.4 inherit;
      padding:4px 0;
      outline:none;
    }
    dialog#ux-cmdk .ux-cmdk-input::placeholder{
      color:var(--muted,#6e6e73);
      font-weight:400;
    }
    dialog#ux-cmdk .ux-cmdk-kbd,
    dialog#ux-cmdk .ux-cmdk-close{
      flex:none;
      display:inline-flex;
      align-items:center;
      justify-content:center;
      font:500 11px/1 ui-monospace,SFMono-Regular,Menlo,monospace;
      color:var(--muted,#6e6e73);
      padding:5px 8px;
      border-radius:7px;
      background:var(--wayon-btn-surface,#f3f4f6);
      border:1px solid var(--line,rgba(15,23,42,.08));
      cursor:pointer;
      transition:background-color 140ms var(--ux-ease-out),color 140ms var(--ux-ease-out),transform 120ms var(--ux-ease-out);
    }
    dialog#ux-cmdk .ux-cmdk-close:active{transform:scale(.97)}
    dialog#ux-cmdk .ux-cmdk-close .ux-cmdk-x{display:none;font-size:17px;line-height:1;font-family:inherit}
    @media(hover:hover) and (pointer:fine){
      dialog#ux-cmdk .ux-cmdk-close:hover{
        background:var(--wayon-btn-hover,#e8eaee);
        color:var(--fg,#1d1d1f);
      }
    }
    dialog#ux-cmdk .ux-cmdk-list{
      flex:1 1 auto;
      overflow-y:auto;
      padding:6px;
      display:flex;
      flex-direction:column;
      gap:2px;
    }
    dialog#ux-cmdk .ux-cmdk-group{
      font-size:11px;
      font-weight:600;
      color:var(--muted,#6e6e73);
      padding:8px 10px 4px;
      letter-spacing:.01em;
      user-select:none;
    }
    dialog#ux-cmdk .ux-cmdk-item{
      width:100%;
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:10px;
      min-height:38px;
      padding:7px 12px;
      border:0;
      border-radius:11px;
      background:transparent;
      color:var(--fg,#1d1d1f);
      font:500 14px/1.35 inherit;
      text-align:left;
      cursor:pointer;
      transition:background-color .1s var(--ux-ease-out),color .1s var(--ux-ease-out);
    }
    dialog#ux-cmdk .ux-cmdk-item[aria-selected="true"]{
      background:var(--wayon-ink,#18181b);
      color:var(--wayon-ink-fg,#fff);
    }
    @media(hover:hover) and (pointer:fine){
      dialog#ux-cmdk .ux-cmdk-item:not([aria-selected="true"]):hover{
        background:var(--wayon-btn-surface,#f3f4f6);
      }
    }
    dialog#ux-cmdk .ux-cmdk-meta{
      flex:none;
      display:inline-flex;
      align-items:center;
      gap:6px;
      font-size:12px;
      font-weight:450;
      color:var(--muted,#6e6e73);
      white-space:nowrap;
    }
    dialog#ux-cmdk .ux-cmdk-status{
      display:inline-flex;
      align-items:center;
      padding:1px 6px;
      border-radius:999px;
      font-size:10.5px;
      font-weight:600;
      line-height:1.45;
    }
    dialog#ux-cmdk .ux-cmdk-status.is-pending{
      background:var(--wayon-urgent-soft,rgba(220,38,38,.12));
      color:var(--wayon-urgent,#dc2626);
    }
    dialog#ux-cmdk .ux-cmdk-status.is-done{
      background:var(--wayon-sage-pill,rgba(21,128,61,.12));
      color:var(--wayon-sage,#15803d);
    }
    dialog#ux-cmdk .ux-cmdk-item[aria-selected="true"] .ux-cmdk-meta{
      color:inherit;
      opacity:.82;
    }
    dialog#ux-cmdk .ux-cmdk-item[aria-selected="true"] .ux-cmdk-status{
      background:rgba(127,127,127,.26);
      color:inherit;
    }
    dialog#ux-cmdk .ux-cmdk-empty{
      padding:24px 16px;
      text-align:center;
      font-size:13.5px;
      color:var(--muted,#6e6e73);
    }
    dialog#ux-cmdk .ux-cmdk-foot{
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:12px;
      padding:8px 14px;
      border-top:1px solid var(--line,rgba(15,23,42,.08));
      font-size:11.5px;
      color:var(--muted,#6e6e73);
    }
    @media(max-width:599px){
      dialog#ux-cmdk[open]{
        inset:12px 0 auto 0;
        width:calc(100vw - 20px);
        max-height:76dvh;
      }
      dialog#ux-cmdk .ux-cmdk-input{font-size:16px}
      dialog#ux-cmdk .ux-cmdk-item{min-height:44px}
      dialog#ux-cmdk .ux-cmdk-foot{display:none}
      dialog#ux-cmdk .ux-cmdk-close{
        width:32px;
        height:32px;
        padding:0;
        border-radius:999px;
      }
      dialog#ux-cmdk .ux-cmdk-close .ux-cmdk-esc{display:none}
      dialog#ux-cmdk .ux-cmdk-close .ux-cmdk-x{display:inline}
    }
    @media(forced-colors:active){
      dialog#ux-cmdk[open],dialog#ux-shortcuts[open]{border:1px solid CanvasText;box-shadow:none}
      dialog#ux-cmdk .ux-cmdk-item[aria-selected="true"]{outline:2px solid Highlight}
    }
  `;
  document.head.append(appleStyle);

  /* ---- Spatial Frosted Glass (VisionOS / Nordic Glacier Mist, data-skin="spatial") ---- */
  const wordRibbonStyle = make('style');
  wordRibbonStyle.id = 'wayon-word-ribbon';
  wordRibbonStyle.textContent = `
    :root,:root[data-skin="spatial"]{
      --wayon-frost-bg:var(--wayon-skin-glass-bg,rgba(255,255,255,0.74));
      --wayon-frost-strong:var(--wayon-skin-glass-strong,rgba(255,255,255,0.90));
      --wayon-frost-subtle:var(--wayon-skin-glass-subtle,rgba(255,255,255,0.54));
      --wayon-frost-blur:var(--wayon-skin-glass-blur,blur(22px) saturate(170%));
      --wayon-frost-edge:var(--wayon-skin-border,rgba(255,255,255,0.72));
      --wayon-frost-hair:var(--wayon-skin-hairline,rgba(15,23,42,0.075));
      --wayon-frost-rim:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,0.94));
      --wayon-frost-panel-shadow:var(--wayon-skin-shadow-panel,0 10px 32px -12px rgba(15,23,42,0.08),0 2px 8px -2px rgba(15,23,42,0.04));
      --wayon-frost-float-shadow:var(--wayon-skin-shadow-float,0 16px 44px -14px rgba(15,23,42,0.11),0 4px 12px -4px rgba(15,23,42,0.05));
      --wayon-frost-btn-bg:rgba(255,255,255,0.62);
      --wayon-frost-btn-hover:rgba(255,255,255,0.94);
      --wayon-frost-pill-track:rgba(15,23,42,0.048);
      --wayon-frost-pill-active:rgba(255,255,255,0.94);
      --wayon-frost-pill-shadow:inset 0 1px 0 rgba(255,255,255,1),0 3px 10px -2px rgba(15,23,42,0.10),0 1px 2px rgba(15,23,42,0.04);
      --wayon-frost-cta-bg:var(--wayon-skin-cta-bg,#181C24);
      --wayon-frost-cta-hover:var(--wayon-skin-cta-hover,#252B37);
      --wayon-frost-cta-fg:var(--wayon-skin-cta-fg,#FFFFFF);
      --wayon-frost-cta-rim:inset 0 1px 0 rgba(255,255,255,0.16);
      --wayon-frost-cta-shadow:0 6px 16px -6px rgba(15,23,42,0.36);
      --wayon-frost-focus:rgba(20,23,31,0.34);
      --wayon-frost-canvas:var(--wayon-skin-canvas,#EEF2F7);
      --wayon-frost-canvas-img:
        radial-gradient(1200px 680px at 14% -8%,rgba(214,228,248,0.68),transparent 62%),
        radial-gradient(960px 620px at 88% 12%,rgba(235,232,248,0.44),transparent 58%),
        linear-gradient(180deg,#EBF0F6 0%,#F4F6FA 55%,#EEF2F7 100%);
      --wayon-frost-chev:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%23525D70%22%20stroke-width%3D%222.4%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpolyline%20points%3D%226%209%2012%2015%2018%209%22%2F%3E%3C%2Fsvg%3E");
      /* Semantic aliases kept for backward compatibility with inner modules */
      --word-blue:var(--wayon-skin-accent,#181C24);
      --word-blue-hover:var(--wayon-skin-cta-hover,#252B37);
      --word-blue-deep:var(--wayon-skin-ink,#14171F);
      --word-on-blue:var(--wayon-skin-cta-fg,#FFFFFF);
      --word-blue-soft:var(--wayon-skin-accent-soft,rgba(20,23,31,0.065));
      --word-blue-tint:rgba(255,255,255,0.72);
      --word-zebra-a:var(--wayon-frost-bg);
      --word-zebra-b:var(--wayon-frost-subtle);
      --word-divider:var(--wayon-frost-hair);
      --word-border:var(--wayon-frost-edge);
      --word-ribbon-shadow:var(--wayon-frost-rim),var(--wayon-frost-panel-shadow);
      --word-page-shadow:var(--wayon-frost-rim),var(--wayon-frost-float-shadow);
      --word-ok:#15803D;
      --word-ok-soft:rgba(21,128,61,0.10);
      --word-text:var(--wayon-skin-ink,#14171F);
      --word-muted:var(--wayon-skin-muted,#636E82);
      --word-picker-bg:var(--wayon-frost-btn-bg);
      --word-nav-hover:rgba(20,23,31,0.055);
    }
    @media(prefers-color-scheme:dark){
      :root:not([data-theme="light"]),:root[data-skin="spatial"]:not([data-theme="light"]){
        --wayon-frost-bg:var(--wayon-skin-glass-bg,rgba(24,29,39,0.76));
        --wayon-frost-strong:var(--wayon-skin-glass-strong,rgba(31,38,50,0.88));
        --wayon-frost-subtle:var(--wayon-skin-glass-subtle,rgba(24,29,39,0.56));
        --wayon-frost-edge:var(--wayon-skin-border,rgba(255,255,255,0.10));
        --wayon-frost-hair:var(--wayon-skin-hairline,rgba(255,255,255,0.085));
        --wayon-frost-rim:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,0.13));
        --wayon-frost-panel-shadow:0 12px 34px -12px rgba(0,0,0,0.48),0 2px 8px -2px rgba(0,0,0,0.28);
        --wayon-frost-float-shadow:0 20px 52px -14px rgba(0,0,0,0.58),0 4px 12px -4px rgba(0,0,0,0.32);
        --wayon-frost-btn-bg:rgba(255,255,255,0.065);
        --wayon-frost-btn-hover:rgba(255,255,255,0.14);
        --wayon-frost-pill-track:rgba(255,255,255,0.06);
        --wayon-frost-pill-active:rgba(52,62,80,0.86);
        --wayon-frost-pill-shadow:inset 0 1px 0 rgba(255,255,255,0.18),0 4px 12px -4px rgba(0,0,0,0.45),0 0 0 1px rgba(255,255,255,0.09);
        --wayon-frost-cta-bg:var(--wayon-skin-cta-bg,#F2F5F9);
        --wayon-frost-cta-hover:var(--wayon-skin-cta-hover,#FFFFFF);
        --wayon-frost-cta-fg:var(--wayon-skin-cta-fg,#11151D);
        --wayon-frost-cta-rim:inset 0 1px 0 rgba(255,255,255,0.65);
        --wayon-frost-cta-shadow:0 6px 18px -6px rgba(0,0,0,0.52);
        --wayon-frost-focus:rgba(232,238,248,0.40);
        --wayon-frost-canvas:var(--wayon-skin-canvas,#0D1117);
        --wayon-frost-canvas-img:
          radial-gradient(1100px 640px at 14% -10%,rgba(56,92,148,0.22),transparent 62%),
          radial-gradient(900px 560px at 88% 10%,rgba(92,76,140,0.14),transparent 58%),
          linear-gradient(180deg,#0C1016 0%,#11161F 100%);
        --wayon-frost-chev:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%23B4C0D0%22%20stroke-width%3D%222.4%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpolyline%20points%3D%226%209%2012%2015%2018%209%22%2F%3E%3C%2Fsvg%3E");
        --word-blue:var(--wayon-skin-accent,#E8EEF8);
        --word-blue-hover:#FFFFFF;
        --word-blue-deep:var(--wayon-skin-ink,#F2F5F9);
        --word-on-blue:var(--wayon-skin-cta-fg,#11151D);
        --word-blue-soft:var(--wayon-skin-accent-soft,rgba(232,238,248,0.10));
        --word-blue-tint:rgba(31,38,50,0.72);
        --word-ok:#4ADE80;
        --word-ok-soft:rgba(74,222,128,0.16);
        --word-text:var(--wayon-skin-ink,#F2F5F9);
        --word-muted:var(--wayon-skin-muted,#8E9AB0);
        --word-nav-hover:rgba(255,255,255,0.08);
      }
    }
    :root[data-theme="dark"],:root[data-skin="spatial"][data-theme="dark"]{
      --wayon-frost-bg:var(--wayon-skin-glass-bg,rgba(24,29,39,0.76));
      --wayon-frost-strong:var(--wayon-skin-glass-strong,rgba(31,38,50,0.88));
      --wayon-frost-subtle:var(--wayon-skin-glass-subtle,rgba(24,29,39,0.56));
      --wayon-frost-edge:var(--wayon-skin-border,rgba(255,255,255,0.10));
      --wayon-frost-hair:var(--wayon-skin-hairline,rgba(255,255,255,0.085));
      --wayon-frost-rim:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,0.13));
      --wayon-frost-panel-shadow:0 12px 34px -12px rgba(0,0,0,0.48),0 2px 8px -2px rgba(0,0,0,0.28);
      --wayon-frost-float-shadow:0 20px 52px -14px rgba(0,0,0,0.58),0 4px 12px -4px rgba(0,0,0,0.32);
      --wayon-frost-btn-bg:rgba(255,255,255,0.065);
      --wayon-frost-btn-hover:rgba(255,255,255,0.14);
      --wayon-frost-pill-track:rgba(255,255,255,0.06);
      --wayon-frost-pill-active:rgba(52,62,80,0.86);
      --wayon-frost-pill-shadow:inset 0 1px 0 rgba(255,255,255,0.18),0 4px 12px -4px rgba(0,0,0,0.45),0 0 0 1px rgba(255,255,255,0.09);
      --wayon-frost-cta-bg:var(--wayon-skin-cta-bg,#F2F5F9);
      --wayon-frost-cta-hover:var(--wayon-skin-cta-hover,#FFFFFF);
      --wayon-frost-cta-fg:var(--wayon-skin-cta-fg,#11151D);
      --wayon-frost-cta-rim:inset 0 1px 0 rgba(255,255,255,0.65);
      --wayon-frost-cta-shadow:0 6px 18px -6px rgba(0,0,0,0.52);
      --wayon-frost-focus:rgba(232,238,248,0.40);
      --wayon-frost-canvas:var(--wayon-skin-canvas,#0D1117);
      --wayon-frost-canvas-img:
        radial-gradient(1100px 640px at 14% -10%,rgba(56,92,148,0.22),transparent 62%),
        radial-gradient(900px 560px at 88% 10%,rgba(92,76,140,0.14),transparent 58%),
        linear-gradient(180deg,#0C1016 0%,#11161F 100%);
      --wayon-frost-chev:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%23B4C0D0%22%20stroke-width%3D%222.4%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpolyline%20points%3D%226%209%2012%2015%2018%209%22%2F%3E%3C%2Fsvg%3E");
      --word-blue:var(--wayon-skin-accent,#E8EEF8);
      --word-blue-hover:#FFFFFF;
      --word-blue-deep:var(--wayon-skin-ink,#F2F5F9);
      --word-on-blue:var(--wayon-skin-cta-fg,#11151D);
      --word-blue-soft:var(--wayon-skin-accent-soft,rgba(232,238,248,0.10));
      --word-blue-tint:rgba(31,38,50,0.72);
      --word-ok:#4ADE80;
      --word-ok-soft:rgba(74,222,128,0.16);
      --word-text:var(--wayon-skin-ink,#F2F5F9);
      --word-muted:var(--wayon-skin-muted,#8E9AB0);
      --word-nav-hover:rgba(255,255,255,0.08);
    }
    :root[data-theme="light"],:root[data-skin="spatial"][data-theme="light"]{
      --wayon-frost-bg:var(--wayon-skin-glass-bg,rgba(255,255,255,0.74));
      --wayon-frost-strong:var(--wayon-skin-glass-strong,rgba(255,255,255,0.90));
      --wayon-frost-subtle:var(--wayon-skin-glass-subtle,rgba(255,255,255,0.54));
      --wayon-frost-edge:var(--wayon-skin-border,rgba(255,255,255,0.72));
      --wayon-frost-hair:var(--wayon-skin-hairline,rgba(15,23,42,0.075));
      --wayon-frost-rim:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,0.94));
      --wayon-frost-btn-bg:rgba(255,255,255,0.62);
      --wayon-frost-btn-hover:rgba(255,255,255,0.94);
      --wayon-frost-pill-track:rgba(15,23,42,0.048);
      --wayon-frost-pill-active:rgba(255,255,255,0.94);
      --wayon-frost-pill-shadow:inset 0 1px 0 rgba(255,255,255,1),0 3px 10px -2px rgba(15,23,42,0.10),0 1px 2px rgba(15,23,42,0.04);
      --wayon-frost-cta-bg:var(--wayon-skin-cta-bg,#181C24);
      --wayon-frost-cta-hover:var(--wayon-skin-cta-hover,#252B37);
      --wayon-frost-cta-fg:var(--wayon-skin-cta-fg,#FFFFFF);
      --wayon-frost-cta-rim:inset 0 1px 0 rgba(255,255,255,0.16);
      --wayon-frost-focus:rgba(20,23,31,0.34);
      --wayon-frost-canvas:var(--wayon-skin-canvas,#EEF2F7);
      --wayon-frost-canvas-img:
        radial-gradient(1200px 680px at 14% -8%,rgba(214,228,248,0.68),transparent 62%),
        radial-gradient(960px 620px at 88% 12%,rgba(235,232,248,0.44),transparent 58%),
        linear-gradient(180deg,#EBF0F6 0%,#F4F6FA 55%,#EEF2F7 100%);
      --wayon-frost-chev:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%23525D70%22%20stroke-width%3D%222.4%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpolyline%20points%3D%226%209%2012%2015%2018%209%22%2F%3E%3C%2Fsvg%3E");
      --word-blue:var(--wayon-skin-accent,#181C24);
      --word-blue-hover:var(--wayon-skin-cta-hover,#252B37);
      --word-blue-deep:var(--wayon-skin-ink,#14171F);
      --word-on-blue:var(--wayon-skin-cta-fg,#FFFFFF);
      --word-picker-bg:var(--wayon-frost-btn-bg);
      --word-nav-hover:rgba(20,23,31,0.055);
    }

    /* Unified 52px / 18px Spatial Frosted Glass Topbar Shell across ALL sections */
    body.wayon-workbench .main-content>.ux-topbar-panel{
      background:var(--wayon-frost-bg)!important;
      backdrop-filter:blur(22px) saturate(175%)!important;
      -webkit-backdrop-filter:blur(22px) saturate(175%)!important;
      border-radius:var(--wayon-r-bar,18px)!important;
      border:1px solid var(--wayon-frost-edge)!important;
      box-shadow:var(--wayon-frost-rim),var(--wayon-frost-panel-shadow)!important;
      padding:6px 12px!important;
      gap:6px!important;
      min-height:52px!important;
      align-items:center!important;
    }
    body.wayon-workbench .main-content>.ux-topbar-panel>.ux-topbar-spacer{
      order:-5!important;
      flex:1 1 auto!important;
      min-width:4px!important;
      height:1px!important;
      pointer-events:none!important;
    }
    /* Anchor shared utility block [ ⓘ ☰ ↻ 🔍 ] permanently at far right (order -2, -1); place view-specific [ 今天 1/2 ▾, +, 🎯 ] immediately to its left (order -4, -3) so [ ⓘ ☰ ↻ 🔍 ] never shifts 0px across 安排 / 完成 / 待催 */
    body.wayon-workbench .main-content>.ux-topbar-panel .date-section{
      order:-4!important;
      flex:0 0 auto!important;
      margin:0!important;
      padding-left:0!important;
      border-left:0!important;
      display:inline-flex!important;
      align-items:center!important;
    }
    body.wayon-workbench .main-content>.ux-topbar-panel .date-section[hidden]{
      display:none!important;
    }
    body.wayon-workbench .main-content>.ux-topbar-panel #study-slot,
    body.wayon-workbench[data-mode=quiz] .main-content>.ux-topbar-panel .ux-quiz-add:not([hidden]){
      order:-3!important;
      flex:0 0 auto!important;
      margin:0!important;
      display:inline-flex!important;
      align-items:center!important;
    }
    body.wayon-workbench .main-content>.ux-topbar-panel #study-slot[style*="display: none"],
    body.wayon-workbench .main-content>.ux-topbar-panel #study-slot:empty,
    body.wayon-workbench[data-mode="chasing"] .main-content>.ux-topbar-panel #study-slot,
    body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel #study-slot{
      display:none!important;
    }
    body.wayon-workbench .main-content>.ux-topbar-panel #workflow-tools{
      order:-2!important;
      flex:0 0 auto!important;
      margin:0!important;
      padding-left:0!important;
      border-left:0!important;
      gap:5px!important;
      display:inline-flex!important;
      align-items:center!important;
    }
    /* Collapse empty #workflow-tools in notice mode to 0px when no visible button exists */
    body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel #workflow-tools:not(:has(>#schedule-refresh:not([hidden]):not([style*="display: none"]):not([style*="display:none"]))):not(:has(>#workflow-checks[open])),
    body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel #workflow-tools[data-ux-empty="1"]{
      display:none!important;
    }
    @media(min-width:860px){
      body.wayon-workbench:is([data-mode="plan"],[data-mode="done"]) .main-content>.ux-topbar-panel #workflow-checks{
        position:static!important;
        margin-left:8px!important;
      }
      body.wayon-workbench:is([data-mode="plan"],[data-mode="done"]) .main-content>.ux-topbar-panel #workflow-checks>summary.workflow-icon{
        position:relative!important;
      }
      body.wayon-workbench:is([data-mode="plan"],[data-mode="done"]) .main-content>.ux-topbar-panel #workflow-checks>summary.workflow-icon::before{
        content:''!important;
        position:absolute!important;
        left:-7px!important;
        top:8px!important;
        bottom:8px!important;
        width:1px!important;
        background:var(--wayon-frost-hair)!important;
        pointer-events:none!important;
      }
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel .date-section:not([hidden]){
        padding-right:10px!important;
        margin-right:2px!important;
        border-right:1px solid var(--wayon-frost-hair)!important;
      }
    }
    body.wayon-workbench .main-content>.ux-topbar-panel>#ux-cmdk-btn{
      order:-1!important;
      flex:0 0 34px!important;
      margin:0!important;
    }
    /* Harmonize desktop scrolled docked header (Wayon / 完成) to 18px frosted glass shell */
    @media(min-width:1024px){
      body.wayon-workbench .app-brand::before{
        height:78px!important;
        background:linear-gradient(180deg,var(--wayon-frost-canvas) 0%,color-mix(in srgb,var(--wayon-frost-canvas) 82%,transparent) 72%,transparent 100%)!important;
      }
      body.wayon-workbench .app-brand::after{
        border-radius:var(--wayon-r-bar,18px)!important;
        background:var(--wayon-frost-bg)!important;
        backdrop-filter:blur(22px) saturate(175%)!important;
        -webkit-backdrop-filter:blur(22px) saturate(175%)!important;
        border:1px solid var(--wayon-frost-edge)!important;
        box-shadow:var(--wayon-frost-rim),var(--wayon-frost-panel-shadow)!important;
      }
    }

    /* Row 1: Frosted Glass Segmented Pill Tabs (#subtabs.view-switch) */
    body.wayon-workbench #subtabs.view-switch,
    body.wayon-workbench .main-content>.ux-topbar-panel #subtabs{
      background:var(--wayon-frost-pill-track)!important;
      border:1px solid var(--wayon-frost-hair)!important;
      box-shadow:inset 0 1px 2px rgba(15,23,42,0.035)!important;
      border-radius:999px!important;
      padding:3px!important;
      gap:2px!important;
      height:36px!important;
      min-height:36px!important;
      align-items:center!important;
    }
    body.wayon-workbench #subtabs button,
    body.wayon-workbench #subtabs button.ux-labelled,
    body.wayon-workbench .main-content>.ux-topbar-panel #subtabs button,
    body.wayon-workbench .main-content>.ux-topbar-panel #subtabs button.ux-labelled{
      position:relative!important;
      background:transparent!important;
      border:0!important;
      box-shadow:none!important;
      border-radius:999px!important;
      color:var(--word-muted)!important;
      font-weight:500!important;
      height:28px!important;
      min-height:28px!important;
      padding:0 12px!important;
      transition:color 150ms cubic-bezier(0.23,1,0.32,1),background-color 150ms cubic-bezier(0.23,1,0.32,1),box-shadow 180ms cubic-bezier(0.23,1,0.32,1),transform 120ms cubic-bezier(0.23,1,0.32,1)!important;
    }
    @media(hover:hover) and (pointer:fine){
      body.wayon-workbench #subtabs button:hover,
      body.wayon-workbench #subtabs button.ux-labelled:hover,
      body.wayon-workbench .main-content>.ux-topbar-panel #subtabs button:not(.on):hover,
      body.wayon-workbench .main-content>.ux-topbar-panel #subtabs button.ux-labelled:not(.on):hover{
        color:var(--word-text)!important;
        background-color:var(--word-nav-hover)!important;
      }
    }
    body.wayon-workbench #subtabs button:active,
    body.wayon-workbench .main-content>.ux-topbar-panel #subtabs button:active{
      transform:scale(0.97)!important;
    }
    body.wayon-workbench #subtabs button.on,
    body.wayon-workbench #subtabs button.ux-labelled.on,
    body.wayon-workbench .main-content>.ux-topbar-panel #subtabs button.on{
      background:var(--wayon-frost-pill-active)!important;
      color:var(--word-text)!important;
      font-weight:700!important;
      box-shadow:var(--wayon-frost-pill-shadow)!important;
    }
    body.wayon-workbench #subtabs button.on::after,
    body.wayon-workbench .main-content>.ux-topbar-panel #subtabs button.on::after{
      display:none!important;
      content:none!important;
    }
    body.wayon-workbench #subtabs .ux-badge{
      background:rgba(15,23,42,0.075)!important;
      color:var(--word-text)!important;
      border-radius:999px!important;
      font-weight:650!important;
      font-size:11px!important;
      font-variant-numeric:tabular-nums!important;
      padding:1px 6px!important;
    }
    @media(prefers-color-scheme:dark){
      :root:not([data-theme="light"]) body.wayon-workbench #subtabs .ux-badge{
        background:rgba(255,255,255,0.12)!important;
        color:#D7DFEC!important;
      }
    }
    :root[data-theme="dark"] body.wayon-workbench #subtabs .ux-badge{
      background:rgba(255,255,255,0.12)!important;
      color:#D7DFEC!important;
    }
    body.wayon-workbench #subtabs button.on .ux-badge{
      background:var(--wayon-frost-cta-bg)!important;
      color:var(--wayon-frost-cta-fg)!important;
    }

    /* Unified Sans-Serif Typography & Glacial Silver-Mist Spatial Canvas */
    body.wayon-workbench{
      --wayon-name-font:var(--sans,-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text","PingFang SC",sans-serif)!important;
      --wayon-canvas:var(--wayon-frost-canvas)!important;
      background-color:var(--wayon-frost-canvas)!important;
      background-image:var(--wayon-frost-canvas-img)!important;
      background-attachment:fixed!important;
    }

    /* Floating Frosted Glass Left Dock (.sidebar) */
    @media(min-width:1024px){
      body.wayon-workbench .sidebar::before{
        border-radius:var(--wayon-r-panel,22px)!important;
        background:var(--wayon-frost-bg)!important;
        backdrop-filter:var(--wayon-frost-blur)!important;
        -webkit-backdrop-filter:var(--wayon-frost-blur)!important;
        border:1px solid var(--wayon-frost-edge)!important;
        box-shadow:var(--wayon-frost-rim),var(--wayon-frost-float-shadow)!important;
      }
      body.wayon-workbench .sidebar-footer{
        border-top:1px solid var(--wayon-frost-hair)!important;
      }
    }
    body.wayon-workbench .sidebar #tabs button,
    body.wayon-workbench .sidebar #nav-ledger,
    body.wayon-workbench .sidebar #wayon-rules-btn,
    body.wayon-workbench .sidebar #account-settings>summary{
      color:var(--word-muted)!important;
      background:transparent!important;
      border-color:transparent!important;
      border-radius:14px!important;
      box-shadow:none!important;
    }
    @media(hover:hover) and (pointer:fine){
      body.wayon-workbench .sidebar #tabs button:hover,
      body.wayon-workbench .sidebar #nav-ledger:hover,
      body.wayon-workbench .sidebar #wayon-rules-btn:hover,
      body.wayon-workbench .sidebar #account-settings>summary:hover{
        background:var(--word-nav-hover)!important;
        color:var(--word-text)!important;
      }
    }
    body.wayon-workbench:not([data-feedback-open]):not([data-library-open]):not([data-memo-open]):not([data-mocks-open]):not([data-ledger-open]):not([data-aircon-open]) .sidebar #tabs button.on,
    body.wayon-workbench[data-feedback-open] .sidebar #tabs #nav-feedback,
    body.wayon-workbench[data-library-open] .sidebar #tabs #nav-library,
    body.wayon-workbench[data-memo-open] .sidebar #tabs #nav-memo,
    body.wayon-workbench[data-mocks-open] .sidebar #tabs #nav-mocks,
    body.wayon-workbench[data-aircon-open] .sidebar #tabs #nav-notice,
    body.wayon-workbench[data-ledger-open]:not([data-ledger-space="private"]) .sidebar #nav-ledger{
      background:var(--wayon-frost-pill-active)!important;
      color:var(--word-text)!important;
      font-weight:600!important;
      box-shadow:var(--wayon-frost-pill-shadow)!important;
      border-radius:14px!important;
    }
    body.wayon-workbench:not([data-feedback-open]):not([data-library-open]):not([data-memo-open]):not([data-mocks-open]):not([data-ledger-open]):not([data-aircon-open]) .sidebar #tabs button.on svg,
    body.wayon-workbench[data-feedback-open] .sidebar #tabs #nav-feedback svg,
    body.wayon-workbench[data-library-open] .sidebar #tabs #nav-library svg,
    body.wayon-workbench[data-memo-open] .sidebar #tabs #nav-memo svg,
    body.wayon-workbench[data-mocks-open] .sidebar #tabs #nav-mocks svg,
    body.wayon-workbench[data-aircon-open] .sidebar #tabs #nav-notice svg,
    body.wayon-workbench[data-ledger-open]:not([data-ledger-space="private"]) .sidebar #nav-ledger svg{
      color:var(--word-text)!important;
    }

    /* Unify 考勤 (#feedback-panel) & 资料 (#library-panel) Topbar Shell & Pill Tabs 1:1 with 今天 */
    body.wayon-workbench #feedback-panel .fb-topbar,
    body.wayon-workbench #library-panel .fb-topbar{
      min-height:52px!important;
      padding:6px 12px!important;
      margin:0 0 14px!important;
      border-radius:var(--wayon-r-bar,18px)!important;
      border:1px solid var(--wayon-frost-edge)!important;
      background:var(--wayon-frost-bg)!important;
      box-shadow:var(--wayon-frost-rim),var(--wayon-frost-panel-shadow)!important;
      backdrop-filter:blur(22px) saturate(175%)!important;
      -webkit-backdrop-filter:blur(22px) saturate(175%)!important;
    }
    body.wayon-workbench #feedback-panel .fb-topbar .fb-tabs,
    body.wayon-workbench #library-panel .fb-topbar .fb-tabs,
    body.wayon-workbench #feedback-panel .fb-tabs,
    body.wayon-workbench #library-panel .fb-tabs{
      background:var(--wayon-frost-pill-track)!important;
      border:1px solid var(--wayon-frost-hair)!important;
      border-radius:999px!important;
      box-shadow:inset 0 1px 2px rgba(15,23,42,0.035)!important;
      padding:3px!important;
      gap:2px!important;
      height:36px!important;
      min-height:36px!important;
      align-items:center!important;
    }
    body.wayon-workbench #feedback-panel .fb-topbar .fb-tabs button,
    body.wayon-workbench #library-panel .fb-topbar .fb-tabs button,
    body.wayon-workbench #feedback-panel .fb-tabs button,
    body.wayon-workbench #library-panel .fb-tabs button{
      background:transparent!important;
      border:0!important;
      border-radius:999px!important;
      box-shadow:none!important;
      height:28px!important;
      min-height:28px!important;
      padding:0 12px!important;
      color:var(--word-muted)!important;
      font-weight:500!important;
    }
    body.wayon-workbench #feedback-panel .fb-topbar .fb-tabs button.on,
    body.wayon-workbench #library-panel .fb-topbar .fb-tabs button.on,
    body.wayon-workbench #feedback-panel .fb-tabs button.on,
    body.wayon-workbench #library-panel .fb-tabs button.on{
      background:var(--wayon-frost-pill-active)!important;
      box-shadow:var(--wayon-frost-pill-shadow)!important;
      color:var(--word-text)!important;
      font-weight:700!important;
    }
    body.wayon-workbench #feedback-panel .fb-topbar .fb-icon-btn,
    body.wayon-workbench #library-panel .fb-topbar .fb-icon-btn{
      border-radius:999px!important;
      width:34px!important;
      min-width:34px!important;
      height:34px!important;
      min-height:34px!important;
      border:1px solid var(--wayon-frost-hair)!important;
      background:var(--wayon-frost-btn-bg)!important;
      box-shadow:var(--wayon-frost-rim),0 2px 6px -2px rgba(15,23,42,0.06)!important;
    }
    body.wayon-workbench #feedback-panel .fb-topbar .fb-date-pill,
    body.wayon-workbench #library-panel .fb-topbar .fb-date-pill,
    body.wayon-workbench #feedback-panel .fb-topbar .fb-search:not(button),
    body.wayon-workbench #library-panel .fb-topbar .fb-search:not(button){
      border-radius:999px!important;
      height:34px!important;
      min-height:34px!important;
      border:1px solid var(--wayon-frost-hair)!important;
      background:var(--wayon-frost-btn-bg)!important;
      box-shadow:var(--wayon-frost-rim)!important;
    }

    /* Fix #study-add text clipping — show ONLY crisp '+' icon inside compact circular glass button */
    body.wayon-workbench .main-content>.ux-topbar-panel #study-add{
      font-size:0!important;
      gap:0!important;
      padding:0!important;
      overflow:visible!important;
    }
    body.wayon-workbench .main-content>.ux-topbar-panel #study-add>span:not(.study-ico):not([aria-hidden]){
      position:absolute!important;
      width:1px!important;
      height:1px!important;
      padding:0!important;
      margin:-1px!important;
      overflow:hidden!important;
      clip:rect(0,0,0,0)!important;
      white-space:nowrap!important;
      border:0!important;
    }
    body.wayon-workbench .main-content>.ux-topbar-panel #study-add>:is(.study-ico,.st-ico-wrap,span[aria-hidden]){
      display:inline-flex!important;
      align-items:center!important;
      justify-content:center!important;
      width:17px!important;
      height:17px!important;
      margin:0!important;
    }

    /* Unified Topbar Circular Frosted Glass Control Geometry: 34x34px desktop / 32x32px mobile */
    body.wayon-workbench #ux-cmdk-btn,
    body.wayon-workbench .main-content>.ux-topbar-panel .workflow-icon,
    body.wayon-workbench .main-content>.ux-topbar-panel .targeted-deploy-trigger:not([hidden]),
    body.wayon-workbench .main-content>.ux-topbar-panel .schedule-refresh-btn:not([hidden]){
      width:34px!important;
      height:34px!important;
      min-width:34px!important;
      min-height:34px!important;
      padding:0!important;
      border-radius:999px!important;
      border:1px solid var(--wayon-frost-hair)!important;
      background:var(--wayon-frost-btn-bg)!important;
      color:var(--word-muted)!important;
      box-shadow:var(--wayon-frost-rim),0 2px 6px -2px rgba(15,23,42,0.06)!important;
      display:inline-flex!important;
      align-items:center!important;
      justify-content:center!important;
      cursor:pointer!important;
      transition:background-color 150ms cubic-bezier(0.23,1,0.32,1),border-color 150ms cubic-bezier(0.23,1,0.32,1),color 150ms cubic-bezier(0.23,1,0.32,1),box-shadow 150ms cubic-bezier(0.23,1,0.32,1),transform 120ms cubic-bezier(0.23,1,0.32,1)!important;
    }
    /* Fix Bug #4: override workflow-tools.js hardcoded white stroke on transparent .schedule-refresh-btn */
    body.wayon-workbench .main-content>.ux-topbar-panel .schedule-refresh-btn svg circle{
      fill:currentColor!important;
      fill-opacity:0.08!important;
    }
    body.wayon-workbench .main-content>.ux-topbar-panel .schedule-refresh-btn svg path{
      stroke:currentColor!important;
    }
    body.wayon-workbench #ux-cmdk-btn{
      order:-1!important;
      flex:0 0 34px!important;
    }
    @media(hover:hover) and (pointer:fine){
      body.wayon-workbench #ux-cmdk-btn:hover,
      body.wayon-workbench .main-content>.ux-topbar-panel .workflow-icon:hover,
      body.wayon-workbench .main-content>.ux-topbar-panel .targeted-deploy-trigger:hover:not(:disabled),
      body.wayon-workbench .main-content>.ux-topbar-panel .schedule-refresh-btn:hover:not(:disabled){
        background:var(--wayon-frost-btn-hover)!important;
        border-color:var(--wayon-frost-edge)!important;
        color:var(--word-text)!important;
        box-shadow:var(--wayon-frost-rim),0 4px 12px -4px rgba(15,23,42,0.12)!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel .schedule-refresh-btn:hover:not(:disabled) svg circle{
        fill:currentColor!important;
        fill-opacity:0.12!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel .schedule-refresh-btn:hover:not(:disabled) svg path{
        stroke:currentColor!important;
      }
    }
    body.wayon-workbench #ux-cmdk-btn:active,
    body.wayon-workbench .main-content>.ux-topbar-panel .workflow-icon:active:not(:disabled),
    body.wayon-workbench .main-content>.ux-topbar-panel .targeted-deploy-trigger:active:not(:disabled),
    body.wayon-workbench .main-content>.ux-topbar-panel .schedule-refresh-btn:active:not(:disabled){
      transform:scale(0.96)!important;
    }
    body.wayon-workbench #ux-cmdk-btn svg{width:16px!important;height:16px!important;display:block!important}

    /* Elevated Frosted '+' Primary Button (graphite charcoal on hover) */
    body.wayon-workbench .main-content>.ux-topbar-panel #study-add,
    body.wayon-workbench[data-mode=quiz] .ux-topbar-panel .ux-quiz-add:not([hidden]){
      width:34px!important;
      height:34px!important;
      min-width:34px!important;
      min-height:34px!important;
      background:var(--wayon-frost-btn-bg)!important;
      color:var(--word-text)!important;
      border:1px solid var(--wayon-frost-hair)!important;
      border-radius:999px!important;
      box-shadow:var(--wayon-frost-rim),0 2px 6px -2px rgba(15,23,42,0.08)!important;
      transition:background-color 150ms cubic-bezier(0.23,1,0.32,1),border-color 150ms cubic-bezier(0.23,1,0.32,1),color 150ms cubic-bezier(0.23,1,0.32,1),transform 120ms cubic-bezier(0.23,1,0.32,1)!important;
    }
    body.wayon-workbench .main-content>.ux-topbar-panel #study-add:active,
    body.wayon-workbench[data-mode=quiz] .ux-topbar-panel .ux-quiz-add:not([hidden]):active{
      transform:scale(0.96)!important;
    }
    @media(hover:hover) and (pointer:fine){
      body.wayon-workbench .main-content>.ux-topbar-panel #study-add:hover,
      body.wayon-workbench[data-mode=quiz] .ux-topbar-panel .ux-quiz-add:not([hidden]):hover{
        background:var(--wayon-frost-cta-bg)!important;
        color:var(--wayon-frost-cta-fg)!important;
        border-color:transparent!important;
        box-shadow:var(--wayon-frost-cta-rim),var(--wayon-frost-cta-shadow)!important;
      }
    }
    body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon{
      border:0!important;
      border-bottom:0!important;
      border-radius:0!important;
      min-height:36px!important;
      padding:0 4px!important;
      flex:0 1 auto!important;
      min-width:0!important;
      overflow:hidden!important;
      background:transparent!important;
      box-shadow:none!important;
    }
    body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon button{
      background:var(--wayon-frost-btn-bg)!important;
      color:var(--word-text)!important;
      border:1px solid var(--wayon-frost-hair)!important;
      border-radius:999px!important;
      box-shadow:var(--wayon-frost-rim),0 2px 6px -2px rgba(15,23,42,0.06)!important;
    }
    @media(hover:hover) and (pointer:fine){
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon button:hover{
        background:var(--wayon-frost-cta-bg)!important;
        color:var(--wayon-frost-cta-fg)!important;
        border-color:transparent!important;
      }
    }
    /* Suppress ALL protruding top/side/pill pseudo-bars across cards, sidebar & inner quiz segmented pills */
    body.wayon-workbench #list .item:not(.folded)::before,
    body.wayon-workbench #list .item.copied::before,
    body.wayon-workbench #list .quiz::before,
    body.wayon-workbench .sidebar #tabs button.on:not([data-todo])::after,
    body.wayon-workbench .vq-bar .vq-tabs button::after,
    body.wayon-workbench .vq-bar .vq-tabs button.on::after,
    body.wayon-workbench .vx-picker-bar .fb-tabs button::after,
    body.wayon-workbench .vx-picker-bar .fb-tabs button.on::after{
      display:none!important;
      content:none!important;
    }
    /* Compact, Horizontally & Vertically Dead-Centered Frosted Date Picker Pill */
    body.wayon-workbench #day-picker,
    body.wayon-workbench #aircon-day-picker,
    body.wayon-workbench .main-content>.ux-topbar-panel #day-picker,
    body.wayon-workbench .main-content>.ux-topbar-panel #aircon-day-picker{
      height:34px!important;
      min-height:34px!important;
      line-height:32px!important;
      padding:0 23px 0 12px!important;
      text-align:center!important;
      text-align-last:center!important;
      border-radius:999px!important;
      border:1px solid var(--wayon-frost-hair)!important;
      background-color:var(--wayon-frost-btn-bg)!important;
      background-image:var(--wayon-frost-chev)!important;
      background-position:right 9px center!important;
      background-size:11px 11px!important;
      background-repeat:no-repeat!important;
      color:var(--word-text)!important;
      font-weight:580!important;
      font-size:13px!important;
      box-shadow:var(--wayon-frost-rim),0 2px 6px -2px rgba(15,23,42,0.05)!important;
      transition:background-color 150ms cubic-bezier(0.23,1,0.32,1),border-color 150ms cubic-bezier(0.23,1,0.32,1),box-shadow 150ms cubic-bezier(0.23,1,0.32,1)!important;
    }
    body.wayon-workbench #days:has(>.home-btn:not([hidden])) #day-picker,
    body.wayon-workbench .main-content>.ux-topbar-panel #days:has(>.home-btn:not([hidden])) #day-picker{
      padding:0 23px 0 33px!important;
      background-position:right 9px center!important;
    }
    @media(hover:hover) and (pointer:fine){
      body.wayon-workbench #day-picker:hover,
      body.wayon-workbench #aircon-day-picker:hover{
        background-color:var(--wayon-frost-btn-hover)!important;
        border-color:var(--wayon-frost-edge)!important;
        box-shadow:var(--wayon-frost-rim),0 4px 12px -4px rgba(15,23,42,0.10)!important;
      }
    }
    body.wayon-workbench #day-picker:focus,
    body.wayon-workbench #aircon-day-picker:focus{
      outline:none!important;
      border-color:var(--wayon-frost-focus)!important;
      box-shadow:0 0 0 3px var(--word-blue-soft)!important;
    }

    /* Three-Column Workspace: Spatial Frosted Glass Rails (.ux-pending-rail, .ux-folded-rail, .removed-shelf) */
    body.wayon-workbench #list>.ux-pending-rail,
    body.wayon-workbench #list>.ux-folded-rail,
    body.wayon-workbench .removed-shelf{
      background:var(--wayon-frost-bg)!important;
      backdrop-filter:var(--wayon-frost-blur)!important;
      -webkit-backdrop-filter:var(--wayon-frost-blur)!important;
      border:1px solid var(--wayon-frost-edge)!important;
      border-radius:20px!important;
      box-shadow:var(--wayon-frost-rim),var(--wayon-frost-panel-shadow)!important;
    }
    body.wayon-workbench #list>.ux-pending-rail,
    body.wayon-workbench #list>.ux-folded-rail{
      padding:8px 6px!important;
    }
    body.wayon-workbench #list .ux-pending-rail .ux-roster-btn::before{
      display:none!important;
      content:none!important;
    }
    body.wayon-workbench #list .ux-pending-rail .ux-roster-btn,
    body.wayon-workbench #list .ux-folded-rail>.item.folded{
      border-radius:12px!important;
      border:0!important;
      background:transparent!important;
      padding:8px 10px!important;
      margin:2px 0!important;
      box-shadow:none!important;
      transition:background-color 140ms cubic-bezier(0.23,1,0.32,1),color 140ms cubic-bezier(0.23,1,0.32,1),box-shadow 160ms cubic-bezier(0.23,1,0.32,1),transform 120ms cubic-bezier(0.23,1,0.32,1)!important;
    }
    body.wayon-workbench #list .ux-pending-rail .ux-roster-btn:focus-visible,
    body.wayon-workbench #list .ux-folded-rail>.item.folded:focus-visible,
    body.wayon-workbench #subtabs button:focus-visible,
    body.wayon-workbench .sidebar button:focus-visible{
      outline:none!important;
      box-shadow:inset 0 0 0 1.5px var(--wayon-frost-focus)!important;
    }
    @media(hover:hover) and (pointer:fine){
      body.wayon-workbench #list .ux-pending-rail .ux-roster-btn:not(.on):hover,
      body.wayon-workbench #list .ux-folded-rail>.item.folded:not(.on):hover{
        background:var(--word-nav-hover)!important;
      }
    }
    body.wayon-workbench #list .ux-pending-rail .ux-roster-btn.on,
    body.wayon-workbench #list .ux-pending-rail .ux-roster-btn[aria-selected="true"],
    body.wayon-workbench #list .ux-pending-rail .ux-roster-btn[aria-current="true"],
    body.wayon-workbench #list .ux-folded-rail>.item.folded.on,
    body.wayon-workbench #list .ux-folded-rail>.item.folded[aria-selected="true"]{
      background:var(--wayon-frost-pill-active)!important;
      color:var(--word-text)!important;
      font-weight:600!important;
      box-shadow:var(--wayon-frost-pill-shadow)!important;
    }
    body.wayon-workbench #list .ux-pending-rail .ux-roster-btn.on[data-urgent="1"]{
      background:var(--wayon-urgent-soft)!important;
      color:var(--wayon-urgent,#DC2626)!important;
      box-shadow:inset 0 0 0 1px rgba(220,38,38,0.22)!important;
    }
    body.wayon-workbench #list .ux-removed-jump:hover{
      border-color:var(--wayon-frost-focus)!important;
      background:var(--wayon-frost-pill-active)!important;
      color:var(--word-text)!important;
    }
    /* Crisp Duotone SVG Status Icon inside folded rows */
    body.wayon-workbench #list .ux-folded-rail .ux-fp-ico{
      display:inline-flex!important;
      align-items:center!important;
      justify-content:center!important;
      width:18px!important;
      height:18px!important;
      flex:0 0 18px!important;
      border-radius:6px!important;
      margin-right:4px!important;
      color:var(--word-ok)!important;
      background:var(--word-ok-soft)!important;
    }
    body.wayon-workbench #list .ux-folded-rail .ux-fp-ico.is-online{
      color:var(--word-text)!important;
      background:var(--word-blue-soft)!important;
    }
    body.wayon-workbench #list .ux-folded-rail .ux-fp-ico.is-study{
      color:#8A5700!important;
      background:rgba(247,185,85,0.20)!important;
    }
    body.wayon-workbench #list .ux-folded-rail .ux-fp-ico svg{
      width:13px!important;
      height:13px!important;
      display:block!important;
    }

    /* Focus Stage, Cards & Chasing Cards: Floating Spatial Frosted Glass Panels */
    body.wayon-workbench #list.ux-focus-layout>.ux-focus-stage>.item:not(.folded),
    body.wayon-workbench #list .item:not(.folded),
    body.wayon-workbench[data-mode=quiz] #list .quiz .qgroup:not(.vq-collapsed){
      background:var(--wayon-frost-bg)!important;
      backdrop-filter:var(--wayon-frost-blur)!important;
      -webkit-backdrop-filter:var(--wayon-frost-blur)!important;
      border:1px solid var(--wayon-frost-edge)!important;
      border-radius:20px!important;
      box-shadow:var(--wayon-frost-rim),var(--wayon-frost-float-shadow)!important;
    }
    body.wayon-workbench #list.ux-focus-layout>.ux-focus-stage>.item:not(.folded) .head{
      border-bottom:1px solid var(--wayon-frost-hair)!important;
    }

    /* Deep Graphite Charcoal Glass Primary Copy CTA & Uniform 34px Circular Frosted Card Actions */
    body.wayon-workbench #list .ux-card-foot button.copy,
    body.wayon-workbench #list .ux-card-foot button.copy.wayon-icon-control,
    body.wayon-workbench #list .item:not(.folded) .head button.copy{
      background:var(--wayon-frost-cta-bg)!important;
      color:var(--wayon-frost-cta-fg)!important;
      border:1px solid rgba(255,255,255,0.08)!important;
      border-radius:999px!important;
      box-shadow:var(--wayon-frost-cta-rim),var(--wayon-frost-cta-shadow)!important;
      transition:background-color 150ms cubic-bezier(0.23,1,0.32,1),box-shadow 150ms cubic-bezier(0.23,1,0.32,1),transform 120ms cubic-bezier(0.23,1,0.32,1)!important;
    }
    body.wayon-workbench #list .ux-card-foot button.copy:hover,
    body.wayon-workbench #list .item:not(.folded) .head button.copy:hover{
      background:var(--wayon-frost-cta-hover)!important;
      box-shadow:var(--wayon-frost-cta-rim),0 8px 20px -6px rgba(15,23,42,0.44)!important;
    }
    body.wayon-workbench #list .ux-card-foot button.copy:active,
    body.wayon-workbench #list .item:not(.folded) .head button.copy:active{
      transform:scale(0.96)!important;
    }
    body.wayon-workbench #list .item.copied .ux-card-foot button.copy,
    body.wayon-workbench #list .item.copied .head button.copy{
      background:var(--wayon-frost-btn-bg)!important;
      color:var(--word-text)!important;
      border:1px solid var(--wayon-frost-hair)!important;
      box-shadow:var(--wayon-frost-rim),0 2px 6px -2px rgba(15,23,42,0.06)!important;
    }
    body.wayon-workbench #list .item.copied .ux-card-foot button.copy:hover,
    body.wayon-workbench #list .item.copied .head button.copy:hover{
      background:var(--wayon-frost-btn-hover)!important;
    }
    body.wayon-workbench #list .ux-card-foot button.small:not([data-icon-action="Resume Reminders"]),
    body.wayon-workbench #list .ux-card-foot button.small.wayon-icon-control{
      width:34px!important;
      min-width:34px!important;
      height:34px!important;
      min-height:34px!important;
      border-radius:999px!important;
      background:var(--wayon-frost-btn-bg)!important;
      color:var(--word-muted)!important;
      border:1px solid var(--wayon-frost-hair)!important;
      box-shadow:var(--wayon-frost-rim),0 2px 6px -2px rgba(15,23,42,0.05)!important;
      transition:background-color 150ms cubic-bezier(0.23,1,0.32,1),color 150ms cubic-bezier(0.23,1,0.32,1),border-color 150ms cubic-bezier(0.23,1,0.32,1),transform 120ms cubic-bezier(0.23,1,0.32,1)!important;
    }
    @media(hover:hover) and (pointer:fine){
      body.wayon-workbench #list .ux-card-foot button.small:not([data-icon-action="Resume Reminders"]):hover{
        background:var(--wayon-frost-btn-hover)!important;
        color:var(--word-text)!important;
        border-color:var(--wayon-frost-edge)!important;
      }
    }
    body.wayon-workbench #list .ux-card-foot button.small:active{
      transform:scale(0.96)!important;
    }

    /* Embedded 6-tab Quiz Panel: Frosted Pill Track & Graphite Primary Actions (keeps PR #492 24.0px right axis) */
    body.wayon-workbench .ux-plan-quiz .vq-bar .vq-tabs{
      background:var(--wayon-frost-pill-track)!important;
      border:1px solid var(--wayon-frost-hair)!important;
      border-radius:999px!important;
      box-shadow:inset 0 1px 2px rgba(15,23,42,0.035)!important;
      padding:3px!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-bar .vq-tabs button{
      border-radius:999px!important;
    }
    body.wayon-workbench .ux-plan-quiz .vq-bar .vq-tabs button.on{
      background:var(--wayon-frost-pill-active)!important;
      color:var(--word-text)!important;
      box-shadow:var(--wayon-frost-pill-shadow)!important;
    }
    body.wayon-workbench .ux-plan-quiz-head-acts button.fb-icon-btn:not(.vq-primary-add),
    body.wayon-workbench .ux-plan-quiz .vq-actions button.fb-icon-btn:not(.vq-primary-add){
      border-radius:999px!important;
      background:var(--wayon-frost-btn-bg)!important;
      border:1px solid var(--wayon-frost-hair)!important;
      box-shadow:var(--wayon-frost-rim)!important;
    }
    body.wayon-workbench .ux-plan-quiz-head-acts .vq-primary-add,
    body.wayon-workbench .ux-plan-quiz .ux-plan-quiz-head-acts button.fb-icon-btn.wayon-icon-btn.vq-primary-add,
    body.wayon-workbench .ux-plan-quiz .vq-bar .vq-actions .vq-primary-add,
    body.wayon-workbench .ux-plan-quiz .vq-done .vq-copy-res,
    body.wayon-workbench .ux-plan-quiz .vq-result-actions button.fb-icon-btn.pri{
      border-radius:999px!important;
      background:var(--wayon-frost-cta-bg)!important;
      color:var(--wayon-frost-cta-fg)!important;
      border:1px solid rgba(255,255,255,0.08)!important;
      box-shadow:var(--wayon-frost-cta-rim),0 3px 8px -2px rgba(15,23,42,0.28)!important;
    }

    /* Spatial Frosted Glass Dialogs (#ux-student, #ux-cmdk, #ux-shortcuts) */
    body.wayon-workbench #ux-student,
    body.wayon-workbench dialog#ux-cmdk[open],
    body.wayon-workbench dialog#ux-shortcuts[open]{
      border-radius:var(--wayon-r-panel,22px)!important;
      background:var(--wayon-frost-strong)!important;
      backdrop-filter:blur(26px) saturate(180%)!important;
      -webkit-backdrop-filter:blur(26px) saturate(180%)!important;
      border:1px solid var(--wayon-frost-edge)!important;
      box-shadow:var(--wayon-frost-rim),var(--wayon-frost-float-shadow)!important;
    }
    body.wayon-workbench #ux-student .ux-st-head{
      background:var(--wayon-frost-bg)!important;
      backdrop-filter:blur(18px) saturate(170%)!important;
      -webkit-backdrop-filter:blur(18px) saturate(170%)!important;
      border-bottom:1px solid var(--wayon-frost-hair)!important;
    }
    body.wayon-workbench #ux-student button.pri{
      background:var(--wayon-frost-cta-bg)!important;
      color:var(--wayon-frost-cta-fg)!important;
      border-radius:999px!important;
      box-shadow:var(--wayon-frost-cta-rim),var(--wayon-frost-cta-shadow)!important;
    }
    body.wayon-workbench #ux-student button.pri:hover:not(:disabled){
      background:var(--wayon-frost-cta-hover)!important;
    }
    body.wayon-workbench dialog#ux-cmdk .ux-cmdk-item[aria-selected="true"]{
      background:var(--wayon-frost-cta-bg)!important;
      color:var(--wayon-frost-cta-fg)!important;
    }

    @media(max-width:859px){
      /* Seamless unified frosted top header + sticky nav bar with #sync neatly in-flow */
      body.wayon-workbench .app-brand{
        background:var(--wayon-frost-bg)!important;
        backdrop-filter:var(--wayon-frost-blur)!important;
        -webkit-backdrop-filter:var(--wayon-frost-blur)!important;
        padding:10px 16px 2px!important;
        border-bottom:0!important;
        box-shadow:none!important;
        border-radius:0!important;
      }
      body.wayon-workbench .app-brand .brand-title{
        font-size:32px!important;
      }
      body.wayon-workbench .sidebar{
        position:sticky!important;
        top:0!important;
        z-index:40!important;
        background:var(--wayon-frost-bg)!important;
        backdrop-filter:var(--wayon-frost-blur)!important;
        -webkit-backdrop-filter:var(--wayon-frost-blur)!important;
        border-bottom:1px solid var(--wayon-frost-hair)!important;
        box-shadow:var(--wayon-frost-rim),0 4px 16px -8px rgba(15,23,42,0.08)!important;
        padding:4px 6px 6px!important;
      }
      body.wayon-workbench .sidebar #sync{
        position:relative!important;
        top:auto!important;
        right:auto!important;
        align-self:center!important;
        width:auto!important;
        min-width:12px!important;
        height:18px!important;
        flex:0 0 auto!important;
        margin:0 2px!important;
        z-index:auto!important;
      }
    }
    @media(max-width:739px){
      /* Clean 2-tier Frosted Card on phones: Row 1 = Pill Tabs, Row 2 = ALL tools on ONE single horizontal line */
      body.wayon-workbench .main-content>.ux-topbar-panel{
        flex-wrap:wrap!important;
        padding:6px 10px 8px!important;
        gap:6px 5px!important;
        border-radius:var(--wayon-r-bar,18px)!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel #subtabs{
        flex:1 0 100%!important;
        width:100%!important;
        height:36px!important;
        min-height:36px!important;
        border-radius:999px!important;
        margin:0 0 2px!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel .date-section,
      body.wayon-workbench .main-content>.ux-topbar-panel #workflow-tools{
        border-left:0!important;
        padding-left:0!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel .date-section{
        order:-5!important;
        flex:0 1 auto!important;
        min-width:84px!important;
        max-width:164px!important;
        margin:0!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel>.ux-topbar-spacer{
        order:-4!important;
        flex:1 1 auto!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel #day-picker,
      body.wayon-workbench .main-content>.ux-topbar-panel #aircon-day-picker{
        height:32px!important;
        min-height:32px!important;
        line-height:30px!important;
        padding:0 22px 0 10px!important;
        text-align:center!important;
        text-align-last:center!important;
        background-position:right 8px center!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel #days:has(>.home-btn:not([hidden])) #day-picker{
        padding:0 22px 0 32px!important;
        background-position:right 8px center!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel #study-slot,
      body.wayon-workbench[data-mode=quiz] .main-content>.ux-topbar-panel .ux-quiz-add:not([hidden]){
        order:-3!important;
        flex:0 0 auto!important;
        margin:0!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel #workflow-tools{
        order:-2!important;
        flex:0 0 auto!important;
        margin:0!important;
        gap:3px!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel>#ux-cmdk-btn{
        order:-1!important;
        flex:0 0 32px!important;
        margin:0!important;
      }
      body.wayon-workbench .main-content>.ux-topbar-panel #study-add,
      body.wayon-workbench[data-mode=quiz] .ux-topbar-panel .ux-quiz-add:not([hidden]),
      body.wayon-workbench .main-content>.ux-topbar-panel .workflow-icon,
      body.wayon-workbench .main-content>.ux-topbar-panel .targeted-deploy-trigger:not([hidden]),
      body.wayon-workbench .main-content>.ux-topbar-panel .schedule-refresh-btn:not([hidden]),
      body.wayon-workbench .main-content>.ux-topbar-panel #ux-cmdk-btn{
        width:32px!important;
        min-width:32px!important;
        height:32px!important;
        min-height:32px!important;
        border-radius:999px!important;
      }
    }
    /* Mobile & touch 44x44 invisible hit-area extension on high-frequency small controls */
    @media(max-width:859px), (hover:none), (pointer:coarse){
      body.wayon-workbench :is(
        #list .task button.mark,
        #list .study-mark,
        #list .task .del-btn,
        #list .quiz .vq-check,
        .ux-aircon button,
        .ux-topbar-panel #study-add,
        .ux-topbar-panel .ux-quiz-add,
        .ux-topbar-panel .workflow-icon,
        .ux-topbar-panel .targeted-deploy-trigger,
        .ux-topbar-panel .schedule-refresh-btn,
        .ux-topbar-panel #ux-cmdk-btn,
        #list .ux-card-foot button.small,
        #list .ux-card-foot button.copy,
        #list .ux-notice-prequiz-copy,
        .wayon-sync-notice .ux-sync-close,
        dialog#ux-cmdk .ux-cmdk-close
      ){
        position:relative!important;
      }
      body.wayon-workbench :is(
        #list .task button.mark,
        #list .study-mark,
        #list .task .del-btn,
        #list .quiz .vq-check,
        .ux-aircon button,
        .ux-topbar-panel #study-add,
        .ux-topbar-panel .ux-quiz-add,
        .ux-topbar-panel .workflow-icon,
        .ux-topbar-panel .targeted-deploy-trigger,
        .ux-topbar-panel .schedule-refresh-btn,
        .ux-topbar-panel #ux-cmdk-btn,
        #list .ux-card-foot button.small:not([data-icon-action="Resume Reminders"]),
        #list .ux-card-foot button.copy,
        #list .ux-notice-prequiz-copy,
        .wayon-sync-notice .ux-sync-close,
        dialog#ux-cmdk .ux-cmdk-close
      )::after{
        content:''!important;
        position:absolute!important;
        top:50%!important;
        left:50%!important;
        width:max(44px,100%)!important;
        height:max(44px,100%)!important;
        transform:translate(-50%,-50%)!important;
        border-radius:inherit!important;
      }
    }
    /* Prevent iOS Safari automatic focus zoom on form controls (<16px) */
    @media(max-width:767px){
      body.wayon-workbench :is(input:not([type="checkbox"]):not([type="radio"]), select, textarea),
      body.wayon-workbench #day-picker,
      body.wayon-workbench #aircon-day-picker,
      body.wayon-workbench .main-content>.ux-topbar-panel #day-picker,
      body.wayon-workbench .main-content>.ux-topbar-panel #aircon-day-picker,
      body.wayon-workbench #list .task .txt,
      body.wayon-workbench #study-form input,
      body.wayon-workbench #study-form textarea,
      body.wayon-workbench .note-disclosure input.note{
        font-size:max(16px, 1rem)!important;
      }
    }
    @media(prefers-reduced-motion:reduce){
      body.wayon-workbench *,
      body.wayon-workbench *::before,
      body.wayon-workbench *::after{
        scroll-behavior:auto!important;
      }
    }
    @media print{
      body.wayon-workbench,
      body.wayon-workbench .main-content>.ux-topbar-panel,
      body.wayon-workbench #list>.ux-pending-rail,
      body.wayon-workbench #list>.ux-folded-rail,
      body.wayon-workbench #list .item:not(.folded),
      body.wayon-workbench .removed-shelf{
        background:#FFFFFF!important;
        background-image:none!important;
        color:#000000!important;
        backdrop-filter:none!important;
        -webkit-backdrop-filter:none!important;
        box-shadow:none!important;
        border-color:#D0D7DE!important;
      }
    }
  `;
  document.head.append(wordRibbonStyle);


  // ---- still-to-do counts: computed in-memory without redrawing views ---------------
  const left = {};
  const PLAN_GROUPS = [
    {members: ['Leo', 'Iven', 'Ivan'], label: 'Leo & Iven', key: 'Leo&Iven'},
    {members: ['聂彦如', '陈书进'], label: '聂彦如 & 陈书进', key: '聂彦如&陈书进'},
    {members: ['周家琪', '潘韬薄', '苏顺平'], label: '周家琪 / 潘韬薄 / 苏顺平', key: '周家琪/潘韬薄/苏顺平'},
    {members: ['戴荧', '汤馨然'], label: '戴荧 & 汤馨然', key: '戴荧&汤馨然'},
    {members: ['王明泽', '李子熙'], label: '王明泽 & 李子熙', key: '王明泽&李子熙'},
    {members: ['王子居', 'Andy'], label: '王子居 & Andy', key: '王子居&Andy'}
  ];
  const mergePlanGroupTasks = (raw, indices, presentNames) => {
    const entries = new Map();
    indices.forEach((idx, pos) => {
      const owner = presentNames[pos];
      for (const item of raw[idx]?.[3] || []) {
        const txt = String(typeof item === 'string' ? item : item?.[0] || '').trim();
        if (!txt) continue;
        let entry = entries.get(txt);
        if (!entry) { entry = {text: txt, owners: []}; entries.set(txt, entry); }
        if (!entry.owners.includes(owner)) entry.owners.push(owner);
      }
    });
    return [...entries.values()].map(entry => {
      if (entry.owners.length === presentNames.length || /^[「【][^」】]+[」】]/.test(entry.text)) return entry.text;
      const who = entry.owners.map(m => (globalThis.wayonDisplayName?.(m) || globalThis.wayonBaseDisplayName?.(m) || m).replace(/[【】「」]/g, '').trim()).join(' & ');
      return '「' + who + '」' + entry.text;
    });
  };
  const planRowsFor = day => {
    const raw = (typeof PLAN !== 'undefined' ? PLAN[day] : page.data._plan?.[day]) || [];
    const consumed = new Set(), rows = [];
    raw.forEach((p, i) => {
      if (consumed.has(i)) return;
      const name = (p[0] || '').replace(/[【】]/g, '').trim(), time = p[1], note = p[4] || '';
      let matchedGroup = null, matchedIndices = [];
      for (const g of PLAN_GROUPS) {
        if (!g.members.includes(name)) continue;
        const found = [];
        raw.forEach((q, j) => {
          if (!consumed.has(j) && q[1] === time && g.members.includes((q[0] || '').replace(/[【】]/g, '').trim())) found.push(j);
        });
        if (found.length >= 2) { matchedGroup = g; matchedIndices = found; break; }
      }
      if (!matchedGroup && note && /[&＆/／、]/.test(note)) {
        const found = [];
        raw.forEach((q, j) => { if (!consumed.has(j) && q[1] === time && q[4] === note) found.push(j); });
        if (found.length >= 2) matchedIndices = found;
      }
      if (matchedIndices.length >= 2) {
        matchedIndices.forEach(idx => consumed.add(idx));
        const presentNames = matchedIndices.map(idx => (raw[idx][0] || '').replace(/[【】]/g, '').trim());
        const groupLabel = matchedGroup && matchedGroup.members.every(m => presentNames.includes(m)) ? matchedGroup.label : presentNames.join(' & ');
        const groupKey = matchedGroup ? matchedGroup.key : presentNames.join('&');
        const baseTitle = p[2] || '';
        const mergedTitle = baseTitle.includes('【') ? baseTitle.replace(/【.*?】/, '【' + groupLabel + '】') : ('【' + groupLabel + '】 ' + baseTitle);
        rows.push([groupLabel, time, mergedTitle, mergePlanGroupTasks(raw, matchedIndices, presentNames), p[4], {
          isGroup: true, key: groupKey, members: presentNames,
          legacyCopyUncertain: matchedIndices.some(idx => !!raw[idx][6]?.legacyCopyUncertain)
        }]);
      } else {
        consumed.add(i);
        rows.push(p);
      }
    });
    return rows;
  };
  // The 今天 badges describe today. While another date is open, keep today's last counts.
  const showsToday = () => !page.cur || page.cur === page.today;
  const readCount = m => {
    if (['plan', 'done', 'quiz'].includes(m) && !showsToday()) return;
    // 待催 hides follow-ups that are not yet due; its own count comes from that same filter.
    if (m === 'chasing' && typeof globalThis.wayonChasingDue === 'function') { void countChasing(); return; }
    if (m === 'plan') {
      const day = page.today, rows = page.data[day] || [];
      if (page.data._schedule_status?.[day]?.status === 'error' && !rows.length && !page.data._online?.[day]?.active?.length) { delete left.plan; return; }
      try {
        const prows = planRowsFor(day);
        const copied = prows.filter(p => {
          const meta = p[5], cardKey = (meta && meta.isGroup) ? meta.key : p[0];
          const body = typeof ptext === 'function' ? ptext(p) : '';
          return typeof planCopyState === 'function' && !!planCopyState(cardKey, typeof planFinalText === 'function' ? planFinalText(body) : body, meta, p[6]);
        }).length;
        const extra = typeof study !== 'undefined' ? study.stats(day, 'plan') : {total: 0, copied: 0};
        const onlinePending = typeof globalThis.wayonOnlinePlanPending === 'function' ? globalThis.wayonOnlinePlanPending(day) : 0;
        left.plan = Math.max(0, (prows.length - copied) + (extra.total - extra.copied) + onlinePending);
        return;
      } catch {}
    } else if (m === 'done') {
      const day = page.today, rows = page.data[day] || [];
      if (page.data._schedule_status?.[day]?.status === 'error' && !rows.length && !page.data._online?.[day]?.active?.length) { delete left.done; return; }
      const ended = endedOnly('done');
      if (ended !== undefined) { left.done = ended; return; }
    } else if (m === 'quiz') {
      const day = page.today, rows = page.data[day] || [];
      if (page.data._schedule_status?.[day]?.status === 'error' && !rows.length) { delete left.quiz; return; }
      if (page.mode === 'quiz' && showsToday()) {
        const groups = $$('#list .quiz .qgroup.vq-card');
        if (groups.length) {
          left.quiz = groups.filter(g => !g.classList.contains('vq-collapsed')).length;
          return;
        }
      }
      const ended = endedOnly('quiz');
      if (ended !== undefined) { left.quiz = ended; return; }
      if (typeof qzDay !== 'undefined' && qzDay !== page.today) { delete left.quiz; return; }
    } else if (m === 'notice') {
      const nDay = noticeDay() || page.tomorrow;
      const nRows = (typeof NOTICE !== 'undefined' ? NOTICE[nDay] : page.data._notice?.[nDay]) || [];
      if (page.data._schedule_status?.[nDay]?.status === 'error' && !nRows.length) { delete left.notice; return; }
      try {
        if (typeof noticeCopied === 'function' && typeof ncDay !== 'undefined' && ncDay === nDay) {
          left.notice = nRows.filter(r => !noticeCopied(r)).length;
          return;
        }
      } catch {}
    }
    if (page.mode !== m) return;
    const text = $('#count')?.textContent || '', pair = text.match(/(\d+)\s*\/\s*(\d+)/), people = text.match(/^(\d+)\s*人待催/);
    if (pair) left[m] = Math.max(0, Number(pair[2]) - Number(pair[1]));
    else if (people) left[m] = Number(people[1]);
    else if (/未知/.test(text)) delete left[m];
    const ended = endedOnly(m); if (ended !== undefined && left[m] !== undefined) left[m] = ended;
  };
  // 用户 2026-11-21：每个页面的小红点 = 该页列表里还没处理的数量，不再按是否下课过滤。lessonEnded 保留备用。
  const bjNow = () => new Date().toLocaleTimeString('en-GB', {timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit'});
  const lessonEnded = time => {
    const ends = [...String(time || '').matchAll(/\d{1,2}:\d{2}\s*[-–~～]\s*(\d{1,2}:\d{2})/g)].map(x => x[1].padStart(5, '0')).sort();
    return !ends.length || ends.at(-1) <= bjNow();
  };
  function endedOnly(m) {
    if (!['quiz', 'done'].includes(m) || !showsToday()) return undefined;
    try {
      const rows = page.data[page.today] || [];
      if (m === 'quiz') {
        if (qzDay !== page.today) return undefined;
        let folds = {};
        try { folds = JSON.parse(localStorage.getItem('wayon-vq-folds') || '{}') || {}; } catch {}
        const prefix = page.today + '|';
        const foldedSet = new Set(Object.keys(folds).filter(k => folds[k] && k.startsWith(prefix)).map(k => shown(k.slice(prefix.length))));
        const isFolded = r => {
          const raw = String(r?.[0] || '').trim(), who = shown(raw);
          return foldedSet.has(who) || Boolean(folds[prefix + who] || folds[prefix + raw]);
        };
        const mrPending = new Set((globalThis.wayonMorningReading?.pendingStudentsForDay?.(page.today) || []).map(shown).filter(Boolean));
        if (!mrPending.size) {
          return quizRows(rows).filter(r => !(qget(qk(r)).pre && qget(qk(r)).post) && !isFolded(r)).length;   // 收纳完成即清空该生小红点
        }
        const schedRows = quizRows(rows);
        const schedShown = new Set();
        let todo = 0;
        for (const r of schedRows) {
          const who = shown(r?.[0] || '');
          if (who) schedShown.add(who);
          const quizDone = Boolean(qget(qk(r)).pre && qget(qk(r)).post);
          if ((!quizDone || (who && mrPending.has(who))) && !isFolded(r)) todo++;
        }
        for (const who of mrPending) {
          if (who && !schedShown.has(who) && !foldedSet.has(who)) todo++;
        }
        return todo;
      }
      // 用户 2026-11-21：「完成」= 今天还没复制发送完成情况的学生数，不管下没下课（列表里有几个未发送就显示几）。
      const own = typeof study !== 'undefined' ? study.cards(page.today).filter(c => !study.copied(page.today, c.id, 'done')).length : 0;
      const onlineDone = typeof globalThis.wayonOnlineDonePending === 'function' ? globalThis.wayonOnlineDonePending(page.today) : 0;
      return rows.filter(r => !get(r[0]).c).length + own + onlineDone;
    } catch { return undefined; }
  }
  const airconSaved = day => {
    try { return JSON.parse(localStorage.getItem('wayon-aircon-' + day) || '{}') || {}; } catch { return {}; }
  };
  const airconFor = day => {
    const api = globalThis.wayonAircon;
    if (!api?.buildRequest || !day) return null;
    const request = api.buildRequest(page.data, day);
    const saved = request.status === 'ready' ? airconSaved(day) : {};
    return {day, request, copied: request.status === 'ready' && saved[request.id]?.signature === request.text};
  };
  const airconWeekday = d => (/^\d{4}-\d{2}-\d{2}$/.test(d || '') ? new Date(d + 'T12:00:00Z').getUTCDay() : -1);
  const airconIsWeekend = d => { const wd = airconWeekday(d); return wd === 0 || wd === 6; };
  // 周六/周日空调加时已于周五统一合并申报，周末当天不再重复提醒或计入红点。
  const airconNoticeEntries = () => {
    const target = noticeDay() || page.tomorrow || page.today;
    const tAir = airconFor(page.today), mAir = airconFor(page.tomorrow);
    const tReady = !airconIsWeekend(page.today) && tAir?.request.status === 'ready';
    const mReady = airconWeekday(page.tomorrow) !== 0 && !tAir?.request.days?.includes(page.tomorrow) && mAir?.request.status === 'ready';
    if (!target || target === page.today || target === page.tomorrow) {
      const readyList = [];
      if (tReady) readyList.push(tAir);
      if (mReady) readyList.push(mAir);
      if (readyList.length) return readyList;
      if (airconIsWeekend(page.today) && airconIsWeekend(target)) {
        return [{day: target, request: {status: 'covered', days: [target], text: ''}, copied: true}];
      }
    }
    const curAir = airconFor(target);
    return curAir ? [curAir] : (target ? [{day: target, request: {status: 'unknown', days: [target], text: ''}, copied: false}] : []);
  };
  const airconDue = () => {
    const tAir = airconFor(page.today), mAir = airconFor(page.tomorrow);
    const tReady = !airconIsWeekend(page.today) && tAir?.request.status === 'ready';
    const mReady = airconWeekday(page.tomorrow) !== 0 && !tAir?.request.days?.includes(page.tomorrow) && mAir?.request.status === 'ready';
    return {hasReady: Boolean(tReady || mReady), uncopied: (tReady && !tAir.copied ? 1 : 0) + (mReady && !mAir.copied ? 1 : 0)};
  };
  let chasingAsk = 0;
  async function countChasing() {
    const ask = ++chasingAsk;
    try {
      const n = await globalThis.wayonChasingDue();
      if (ask !== chasingAsk) return;          // a newer count is on its way
      if (n === undefined) delete left.chasing; else left.chasing = n;
      decorateNav();
    } catch (e) { console.warn('ux chasing count:', e); }
  }
  let probing = false, probed = 0;
  // Compute every view's count purely from in-memory state without calling page.render().
  function probe() {
    const active = document.activeElement;
    if (probing || !page.mode || page.mode === 'classroom' || document.body.dataset.airconOpen || document.body.dataset.memoOpen
        || document.body.dataset.feedbackOpen || document.body.dataset.libraryOpen || document.body.dataset.mocksOpen || document.body.dataset.ledgerOpen || $('dialog[open], .vx-overlay') || (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName))) return;
    probing = true;
    // 待催 is counted by its own rule without drawing the view.
    const views = ['plan', 'done', 'quiz', ...(typeof globalThis.wayonChasingDue === 'function' ? [] : ['chasing']), 'notice'];
    try { for (const m of views) readCount(m); if (views.length < 5) readCount('chasing'); }
    finally {
      probing = false; probed = Date.now();
      try { decorateNav(); } catch (e) { console.warn('ux recount:', e); }
    }
  }

  function badge(button, n) {
    let b = $(':scope > .ux-badge', button);
    if (n === undefined) { b?.remove(); return; }
    if (!b) { b = make('span', 'ux-badge'); b.setAttribute('aria-hidden', 'true'); button.append(b); }
    const text = n > 99 ? '99+' : String(n);
    if (b.textContent !== text) b.textContent = text;
    if (n) { if (b.hasAttribute('data-zero')) b.removeAttribute('data-zero'); }
    else if (!b.hasAttribute('data-zero')) b.setAttribute('data-zero', '');
  }
  function label(button, [short, long], count, explicitTip = false) {
    if (!$(':scope > .ux-label', button)) {
      for (const c of [...button.childNodes]) if (c.nodeType === 3 && c.textContent.trim()) c.remove();
      button.append(make('span', 'ux-label', short)); button.classList.add('ux-labelled');
    }
    const title = long + (count ? '（还有 ' + count + ' 项）' : '');
    if (button.title !== title && !button.dataset?.wayonSavedTitle) button.title = title;
    if (button.getAttribute('aria-label') !== title) button.setAttribute('aria-label', title);
    if (explicitTip && button.getAttribute('data-tip') !== title) button.setAttribute('data-tip', title);
  }
  // Counts made before the cloud copy arrives are counts of this device's stale state: they flashed
  // wrong numbers for a second or two. Show none until the cloud copy is in, or it is clear none is coming.
  const bornAt = Date.now();
  // Today's marks and tomorrow's notices live in two cloud rows; both must be in before the numbers are right.
  // Read-only question put to the sync layer through plan-presentation; this layer never touches it.
  const ready = day => { try { return globalThis.wayonCloudReady?.(day) === true; } catch { return false; } };
  const noticeDay = () => { try { return curN; } catch { return ''; } };
  const cloudReady = () => ready(page.today);
  const cloudComplete = () => cloudReady() && (!noticeDay() || noticeDay() === page.today || ready(noticeDay()));
  // The sync indicator already says when no cloud copy is coming (not signed in, not configured, failed).
  const noCloud = () => { const s = $('#sync'); return s?.dataset.connection === 'error' || /请登录|权限|尚未配置|失败|不可用/.test(s?.title || ''); };
  let cloudCounted = false, readyAt = 0;
  const settled = () => cloudCounted || (cloudReady() ? readyAt > 0 && Date.now() - readyAt > 3000
    : noCloud() || Date.now() - bornAt > 6000);
  function decorateNav() {
    const hold = !settled();
    const air = airconDue();
    const noticeLeft = left.notice === undefined && !air.hasReady ? undefined : (left.notice || 0) + air.uncopied;
    const todayLeft = ['plan', 'done', 'chasing'].some(m => left[m] !== undefined)
      ? (left.plan || 0) + (left.done || 0) + (left.chasing || 0) : undefined;   // 侧栏「今天」= 安排+完成+待催三个可见标签的数字之和
    for (const [id, text] of Object.entries(NAV)) {
      const b = document.getElementById(id); if (!b) continue;
      const n = id === 'nav-notice' ? noticeLeft : id === 'nav-today' ? todayLeft : undefined;
      label(b, text, hold ? undefined : n, true); if (hold) badge(b, undefined); else if (n !== undefined) badge(b, n);
    }
    for (const [id, text] of Object.entries(TAB)) {
      const b = document.getElementById(id); if (!b) continue;
      const n = hold ? undefined : left[id.slice(4)];
      label(b, text, n, false); badge(b, n);
    }
    const accSum = $('#account-settings > summary');
    if (accSum) {
      if (accSum.dataset?.iconAction && !$(':scope > .ux-label', accSum)) {
        accSum.append(make('span', 'ux-label', '设置'));
        accSum.classList?.add('ux-labelled');
      }
      if (accSum.getAttribute?.('data-tip') !== '设置与账户') accSum.setAttribute?.('data-tip', '设置与账户');
      if (accSum.getAttribute?.('aria-label') !== '设置与账户') accSum.setAttribute?.('aria-label', '设置与账户');
      if (accSum.title !== '设置与账户' && !accSum.dataset?.wayonSavedTitle) accSum.title = '设置与账户';
    }
    const brand = $('.app-brand');
    if (brand) {
      const ds = document.body?.dataset || {};
      const subLabel = {plan: '安排', done: '完成', quiz: '抽背', chasing: '待催'}[page.mode];
      const sectionName = ds.feedbackOpen ? '考勤' : ds.libraryOpen ? '资料' : ds.memoOpen ? '备忘' : ds.mocksOpen ? '模考' : ds.ledgerOpen ? (ds.ledgerSpace === 'private' ? '个人私密' : '教务')
        : ds.airconOpen ? '空调加时' : page.mode === 'notice' ? '通知' : page.mode === 'classroom' ? '教室' : (subLabel || '今天');
      let crumb = $(':scope > .ux-topbar-crumb', brand);
      if (!crumb) {
        crumb = make('span', 'ux-topbar-crumb');
        crumb.setAttribute('aria-hidden', 'true');
        crumb.append(make('span', 'ux-topbar-crumb-sep', '/'), make('span', 'ux-topbar-crumb-text', sectionName));
        brand.append(crumb);
      } else {
        const textNode = $('.ux-topbar-crumb-text', crumb);
        if (textNode && textNode.textContent !== sectionName) textNode.textContent = sectionName;
      }
    }
    try { if (document.title !== 'Wayon-edu') document.title = 'Wayon-edu'; } catch {}
  }

  // ---- has the system work gone out: one word per card ----------------------------
  function assignLines(names, day) {
    const state = page.data._assign_state?.[day]; if (!state) return [];
    const byName = new Map(Object.entries(state).map(([name, lines]) => [clean(name), lines]));
    const sent = new Map((page.data._assigned?.[day]?.students || []).map(s => [clean(s.name), s.tasks || []]));
    const out = [];
    for (const name of names) for (const [text, key] of byName.get(name) || [])
      out.push({name, text, key, details: (sent.get(name) || []).find(t => clean(t.text) === clean(text))?.details || []});
    return out;
  }
  function decorateCards() {
    const m = page.mode, day = page.cur;
    if (!['plan', 'done'].includes(m)) return;
    for (const card of $$('#list > .item, #list .item:not(.aircon-card)')) {
      // A self-study card lists the teacher's own items; the system-homework word belongs on the class card only.
      const nameEl = $('.head .name', card); if (!nameEl || card.classList.contains('folded') || card.classList.contains('study-card')) continue;
      const names = members(nameEl.textContent), sig = day + '|' + names.join(',');
      const lines = assignLines(names, day), existing = $(':scope > .ux-assign', card);
      const summary = JSON.stringify(lines);
      if (existing?.dataset.sig === sig + summary) continue;
      existing?.remove(); if (!lines.length) continue;
      const row = make('div', 'ux-assign'); row.dataset.sig = sig + summary;
      const groups = {};
      for (const line of lines) (groups[line.key] ||= []).push(line);
      const detail = make('div', 'ux-assign-detail'); detail.hidden = true;
      for (const line of lines) {
        const item = make('div'), left = make('span');
        left.append((names.length > 1 ? line.name + '：' : '') + line.text);
        for (const d of line.details) left.append(make('small', '', d));
        const word = make('b', '', STATE[line.key][0]); word.dataset.kind = STATE[line.key][1];
        item.append(left, word); detail.append(item);
      }
      for (const key of ['check', 'not_sent', 'waiting', 'decision', 'sent']) {
        if (!groups[key]) continue;
        const chip = make('button', 'ux-chip', (key === 'sent' ? '✓ ' : '') + STATE[key][0] + (groups[key].length > 1 || key !== 'sent' ? ' ' + groups[key].length + ' 项' : ''));
        chip.type = 'button'; chip.dataset.kind = STATE[key][1]; chip.title = '系统作业布置情况，点开看明细';
        chip.setAttribute('aria-expanded', 'false');
        chip.onclick = () => { detail.hidden = !detail.hidden; $$('.ux-chip', row).forEach(c => c.setAttribute('aria-expanded', String(!detail.hidden))); };
        row.append(chip);
      }
      row.append(detail); $('.head', card).after(row);
    }
  }

  // ---- portrait cards: move card controls into a dedicated footer dock + thin progress bar ----
  const studyEditing = new Set();
  const STUDY_EDIT_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l4-1L20 7l-3-3L5 16z M14 7l3 3"/></svg>';
  const STUDY_DONE_EDIT_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12 M18 6L6 18"/></svg>';
  function paintStudyEditBtn(btn, active) {
    const tip = active ? '完成编辑' : '编辑任务';
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    btn.setAttribute('aria-label', tip);
    if (btn.dataset) btn.dataset.tip = tip;
    const nextState = active ? '1' : '0';
    if (!btn.dataset || btn.dataset.uxState !== nextState) {
      if (btn.dataset) btn.dataset.uxState = nextState;
      btn.innerHTML = active ? STUDY_DONE_EDIT_SVG : STUDY_EDIT_SVG;
    }
  }
  function decorateCardFooters() {
    const m = page.mode;
    if (!['plan', 'done', 'notice', 'chasing'].includes(m)) return;
    const list = $('#list'); if (!list) return;
    const cards = $$('.item', list);
    for (const card of cards) {
      if (card.classList.contains('folded') || card.classList.contains('study-form') || card.classList.contains('aircon-card')) continue;
      const kids = [...(card.children || [])];
      const head = kids.find(c => c.classList?.contains('head'));
      if (!head) continue;
      const headKids = [...(head.children || [])];
      const actions = headKids.filter(c =>
        c.classList?.contains('study-actions')
        || (c.tagName === 'BUTTON' && (c.classList?.contains('small') || c.classList?.contains('copy')))
      );
      let foot = kids.find(c => c.classList?.contains('ux-card-foot'));
      const mobileDrawer = kids.find(c => c.classList?.contains('ux-plan-quiz') && c.classList?.contains('is-mobile'));
      if (actions.length) {
        if (!foot) {
          foot = make('div', 'ux-card-foot');
          if (mobileDrawer && typeof mobileDrawer.before === 'function') mobileDrawer.before(foot);
          else card.append(foot);
        }
        const secondary = actions.filter(a => !a.classList?.contains('copy'));
        const primary = actions.filter(a => a.classList?.contains('copy'));
        for (const el of secondary) {
          const existingCopy = [...(foot.children || [])].find(c => c.classList?.contains('copy'));
          if (existingCopy && existingCopy.before) existingCopy.before(el); else foot.append(el);
        }
        for (const el of primary) foot.append(el);
      }
      if (foot && mobileDrawer && typeof mobileDrawer.before === 'function') {
        const curKids = [...(card.children || [])];
        if (curKids.indexOf(foot) > curKids.indexOf(mobileDrawer)) mobileDrawer.before(foot);
      }
      if (m === 'done' && card.classList.contains('study-card') && foot && card.dataset?.studyId) {
        const skey = (page.cur || page.today || '') + '|' + card.dataset.studyId;
        const active = studyEditing.has(skey);
        if (active) card.dataset.uxEditing = '1'; else delete card.dataset.uxEditing;
        let editBtn = [...(foot.children || [])].find(c => c.classList?.contains('ux-study-edit-btn'));
        if (!editBtn) {
          editBtn = make('button', 'small ux-study-edit-btn wayon-icon-btn');
          editBtn.type = 'button';
          const existingCopy = [...(foot.children || [])].find(c => c.classList?.contains('copy'));
          if (existingCopy && existingCopy.before) existingCopy.before(editBtn); else foot.append(editBtn);
        }
        paintStudyEditBtn(editBtn, active);
        editBtn.onclick = () => {
          if (studyEditing.has(skey)) studyEditing.delete(skey); else studyEditing.add(skey);
          const now = studyEditing.has(skey);
          if (now) card.dataset.uxEditing = '1'; else delete card.dataset.uxEditing;
          paintStudyEditBtn(editBtn, now);
          resizeVisibleTextareas(card, true);
        };
      } else if (card.dataset?.uxEditing) {
        delete card.dataset.uxEditing;
      }
      if (m === 'done') {
        const tasksWrap = kids.find(c => c.classList?.contains('tasks'));
        if (tasksWrap) {
          const rows = [...(tasksWrap.children || [])].filter(c => c.classList?.contains('task'));
          const existingProg = [...(head.children || [])].find(c => c.classList?.contains('ux-card-prog'));
          if (rows.length) {
            const okCount = rows.filter(r => r.classList?.contains('ok')).length;
            const pct = Math.round(okCount / rows.length * 100);
            const prog = existingProg || (() => {
              const p = make('div', 'ux-card-prog'); p.setAttribute('aria-hidden', 'true');
              p.append(make('i')); head.append(p); return p;
            })();
            const bar = prog.children?.[0];
            if (bar && bar.style) bar.style.width = pct + '%';
            if (okCount === rows.length) prog.dataset.complete = '1'; else delete prog.dataset.complete;
          } else {
            existingProg?.remove();
          }
        }
      }
    }
  }

  // ---- Three-Column Focus Workbench (plan / done / chasing) & right vertical folded rail ----
  const FOCUS_MODES = new Set(['plan', 'done', 'chasing']);
  const focusSelected = new Map();
  const mobileQuizOpen = new Set();
  let cachedPlanQuizHost = null;
  const cachedMobileDrawers = new Map();
  const isQuizHostLoadingOnly = host => {
    const vq = host?.querySelector?.(':scope > .vq');
    if (!vq) return true;
    const kids = [...(vq.children || [])];
    return !kids.length || (kids.length === 1 && kids[0].classList?.contains('vq-empty') && /读取中/.test(kids[0].textContent || ''));
  };
  const focusLastAnimated = new Map();
  let focusNavIntent = null;
  let pendingCopyFly = null;
  const focusScope = () => (page.mode || '') + '|' + (page.cur || page.today || '');
  const prefersReducedMotion = () => {
    try { return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
    catch { return false; }
  };
  const isDesktopFocus = () => {
    try { return typeof window === 'undefined' || typeof window.innerWidth !== 'number' || window.innerWidth >= 1024; }
    catch { return true; }
  };
  function withViewTransition(prevCard, nextCard, fn) {
    if (typeof document.startViewTransition !== 'function' || prefersReducedMotion() || !isDesktopFocus()) {
      fn();
      return;
    }
    try {
      if (prevCard && prevCard.style) prevCard.style.viewTransitionName = 'ux-stage-card';
      const vt = document.startViewTransition(() => {
        if (prevCard && prevCard.style) prevCard.style.viewTransitionName = '';
        fn();
        if (nextCard && nextCard.style) nextCard.style.viewTransitionName = 'ux-stage-card';
      });
      vt?.finished?.finally?.(() => {
        if (prevCard && prevCard.style) prevCard.style.viewTransitionName = '';
        if (nextCard && nextCard.style) nextCard.style.viewTransitionName = '';
      });
    } catch {
      if (prevCard && prevCard.style) prevCard.style.viewTransitionName = '';
      if (nextCard && nextCard.style) nextCard.style.viewTransitionName = '';
      fn();
    }
  }
  function cleanCardDisplayName(raw) {
    const stripped = String(raw || '')
      .replace(/^\d+\.\s*/, '')
      .replace(/\s*[（(][^）)]*(?:考|冲刺|在即|仅剩)[^）)]*[）)]/g, '')
      .replace(/\s*考期[：:]\s*\d{4}-\d{2}-\d{2}/g, '')
      .replace(/\s*·\s*(?:自习|线上)/g, '')
      .replace(/\s*✅.*$/, '')
      .replace(/\s*\[(?:已停止|已停止催缴|本人已确认完成)[^\]]*\]/g, '')
      .replace(/\s*▸$/, '')
      .trim();
    return shown(stripped) || stripped;
  }
  function cardBaseIdentity(el) {
    let raw = '';
    if (el.classList?.contains('folded')) {
      raw = el.getAttribute?.('aria-label') || el.dataset?.uxChasingName || el.textContent || '';
    } else {
      const head = [...(el.children || [])].find(c => c.classList?.contains('head'));
      const nameEl = head ? [...(head.children || [])].find(c => c.classList?.contains('name')) : null;
      raw = nameEl?.textContent || '';
    }
    const isStudy = el.classList?.contains('study-card') || el.classList?.contains('study-folded') || /·\s*自习/.test(raw);
    const isOnline = el.classList?.contains('online-card') || el.classList?.contains('online-folded') || el.classList?.contains('is-online') || Boolean($('.ux-fp-tag.is-online', el)) || /·\s*线上/.test(raw);
    const base = cleanCardDisplayName(raw);
    return (base || 'card') + (isStudy ? '|study' : isOnline ? '|online' : '');
  }
  function assignCardKeys(cards) {
    const seen = new Map();
    for (const el of cards) {
      const base = cardBaseIdentity(el);
      const count = (seen.get(base) || 0) + 1;
      seen.set(base, count);
      const key = count > 1 ? base + '#' + count : base;
      if (el.dataset) el.dataset.uxKey = key;
    }
  }
  function rosterMetaFor(card, mode) {
    const kids = [...(card.children || [])];
    const head = kids.find(c => c.classList?.contains('head'));
    const headKids = head ? [...(head.children || [])] : [];
    const nameEl = headKids.find(c => c.classList?.contains('name'));
    const metaEl = headKids.find(c => c.classList?.contains('meta'));
    const isStudy = card.classList?.contains('study-card');
    const isOnline = card.classList?.contains('online-card');
    const nameText = nameEl?.textContent || '';
    const metaText = (metaEl?.textContent || '').trim();
    const displayName = cleanCardDisplayName(nameText) || nameText.trim();
    const urgent = mode === 'chasing' && (
      String(nameEl?.style?.color || '').includes('bad')
      || /考试冲刺|考试在即/.test(nameText)
    );
    let badgeText = '', badgeKind = '';
    if (mode === 'done') {
      const tasksWrap = kids.find(c => c.classList?.contains('tasks'));
      const rows = tasksWrap ? [...(tasksWrap.children || [])].filter(c => c.classList?.contains('task')) : [];
      if (rows.length) {
        const okCount = rows.filter(r => r.classList?.contains('ok')).length;
        badgeText = okCount + '/' + rows.length;
        if (okCount === rows.length) badgeKind = 'is-ready';
      } else if (isOnline) {
        badgeText = '线上';
        badgeKind = 'is-online';
      } else if (isStudy) {
        badgeText = '自习';
      }
    } else if (mode === 'plan') {
      const tm = metaText.match(/\d{1,2}:\d{2}\s*[-–~～]\s*\d{1,2}:\d{2}/);
      if (isOnline) {
        badgeText = '线上';
        badgeKind = 'is-online';
      } else {
        badgeText = tm ? tm[0].replace(/\s+/g, '') : (isStudy ? '自习' : '');
      }
    } else if (mode === 'chasing') {
      const cnt = metaText.match(/欠交\s*(\d+)\s*项/);
      badgeText = cnt ? '欠' + cnt[1] + '项' : '';
      if (urgent) badgeKind = 'is-urgent';
    }
    return {displayName, isStudy, isOnline, urgent, badgeText, badgeKind};
  }
  // Fluent 2 duotone 18px SVG status icons for folded student rows (keeping online-folded class logic intact)
  const uxFoldStatusIcon = (kind) => {
    const span = make('span', 'ux-fp-ico' + (kind === 'online' ? ' is-online' : kind === 'study' ? ' is-study' : ''));
    span.setAttribute('aria-hidden', 'true');
    if (kind === 'online') {
      span.innerHTML = '<svg viewBox="0 0 20 20" fill="none"><rect x="2.5" y="4.5" width="11" height="11" rx="2.2" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-width="1.5"/><path d="M13.5 8.5l4-2.3v7.6l-4-2.3V8.5z" fill="currentColor" fill-opacity=".28" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    } else if (kind === 'study') {
      span.innerHTML = '<svg viewBox="0 0 20 20" fill="none"><path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H15a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5.5A1.5 1.5 0 0 1 4 15.5v-11z" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="1.5"/><path d="M7 7.5h6M7 10.5h4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
    } else {
      span.innerHTML = '<svg viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="7.2" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-width="1.4"/><path d="M6.8 10.2l2.2 2.2 4.4-4.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    return span;
  };
  function formatFoldedNameOnly(el) {
    if (el.dataset?.uxFoldFmt === '1') return;
    const raw = (el.textContent || '').trim();
    if (!raw) return;
    const timeMatch = raw.match(/已复制\s*([0-9:：]+|[^\s▸]+)\s*▸?$/);
    const timeText = timeMatch ? timeMatch[1].trim() : '';
    const isStudy = el.classList.contains('study-folded') || /·\s*自习/.test(raw);
    const isOnline = el.classList.contains('online-folded') || /·\s*线上/.test(raw);
    if (isOnline) el.classList.add('online-folded');
    if (isStudy) el.classList.add('study-folded');
    const labelPart = raw.replace(/^\d+\.\s*/, '').replace(/\s*·\s*(?:自习|线上)/g, '').replace(/\s*✅.*$/, '').replace(/\s*\[(?:已停止|已停止催缴)[^\]]*\]/, '').replace(/\s*▸$/, '').trim();
    const displayName = shown(labelPart) || labelPart;
    el.dataset.uxFoldFmt = '1';
    if (timeText) el.dataset.uxCopiedTime = timeText;
    el.setAttribute('aria-label', raw);
    el.title = (isOnline ? '线上 · ' : isStudy ? '自习 · ' : '') + (timeText ? '已复制 ' + timeText + ' · 单击展开 · 双击撤回' : '已收纳 · 单击展开 · 双击撤回');
    if (page.mode === 'chasing') {
      // Preserve original text node for chasing numbering assertions; render name-only visually via ::before.
      el.dataset.uxChasingName = displayName;
      return;
    }
    if (isOnline) {
      const tag = make('span', 'ux-fp-tag is-online', '线上');
      tag.title = '线上课程';
      el.replaceChildren(make('span', 'ux-fp-name', displayName), tag);
    } else {
      el.replaceChildren(make('span', 'ux-fp-name', displayName));
    }
  }
  function clearAnimClasses(el) {
    if (!el?.classList) return;
    el.classList.remove('ux-anim-from-left', 'ux-anim-from-right', 'ux-anim-next', 'ux-anim-fly-out');
  }
  let pendingMobileScrollKey = null;
  function flashLocatedCard(card) {
    if (!card?.classList || prefersReducedMotion()) return;
    card.classList.remove('ux-cmdk-hit');
    try { void card.offsetWidth; } catch {}
    card.classList.add('ux-cmdk-hit');
    setTimeout(() => card.classList?.remove('ux-cmdk-hit'), 700);
  }
  const sizedTextareaState = typeof WeakMap === 'function' ? new WeakMap() : null;
  const supportsFieldSizing = (() => {
    try { return typeof globalThis.CSS?.supports === 'function' && globalThis.CSS.supports('field-sizing', 'content'); }
    catch { return false; }
  })();
  function resizeVisibleTextareas(root, force = false) {
    if (supportsFieldSizing || !root || typeof root.querySelectorAll !== 'function') return;
    const dirty = [];
    for (const ta of root.querySelectorAll('textarea.txt')) {
      if (!ta.style || ta.closest?.('[data-ux-stage-hidden="1"], [hidden]')) continue;
      if (typeof ta.clientWidth === 'number' && ta.clientWidth === 0) continue;
      const w = ta.clientWidth || 0;
      const sig = (ta.value || '') + '\0' + w;
      if (!force && sizedTextareaState?.get(ta) === sig && ta.style.height && ta.style.height !== 'auto') continue;
      dirty.push({ta, sig});
    }
    if (!dirty.length) return;
    for (const item of dirty) item.ta.style.height = 'auto';
    const heights = dirty.map(item => item.ta.scrollHeight);
    dirty.forEach((item, idx) => {
      if (heights[idx] > 0) {
        item.ta.style.height = heights[idx] + 'px';
        sizedTextareaState?.set(item.ta, item.sig);
      }
    });
  }
  function planQuizStudentsFromCard(card) {
    if (!card) return [];
    const head = [...(card.children || [])].find(c => c.classList?.contains('head'));
    const nameEl = head ? [...(head.children || [])].find(c => c.classList?.contains('name')) : null;
    const cleaned = cleanCardDisplayName(nameEl?.textContent || '');
    if (!cleaned) return [];
    const seen = new Set();
    const out = [];
    for (const part of cleaned.split(/[&＆/／、,，+＋·]|\s+and\s+/i)) {
      const name = part.trim();
      if (!name || seen.has(name)) continue;
      seen.add(name);
      out.push(name);
    }
    return out;
  }
  function applyStageSelection(list, activeCards, pendingRail, foldedRail, selectedKey, animDir) {
    const scope = focusScope();
    const prevKey = focusLastAnimated.get(scope);
    const changed = Boolean(selectedKey) && selectedKey !== prevKey;
    let visibleCard = null;
    for (const card of activeCards) {
      const isSelected = Boolean(selectedKey) && card.dataset?.uxKey === selectedKey;
      if (isSelected) {
        visibleCard = card;
        if (card.hasAttribute?.('data-ux-stage-hidden')) card.removeAttribute('data-ux-stage-hidden');
        if (changed && animDir) {
          clearAnimClasses(card);
          const cls = animDir === 'right' ? 'ux-anim-from-right' : animDir === 'next' ? 'ux-anim-next' : 'ux-anim-from-left';
          card.classList.add(cls);
        }
      } else {
        card.setAttribute?.('data-ux-stage-hidden', '1');
        clearAnimClasses(card);
      }
    }
    if (visibleCard) resizeVisibleTextareas(visibleCard, changed);
    if (!isDesktopFocus()) resizeVisibleTextareas(list, changed);
    if (selectedKey) focusLastAnimated.set(scope, selectedKey); else focusLastAnimated.delete(scope);
    if (pendingRail) {
      for (const btn of [...(pendingRail.children || [])].filter(c => c.classList?.contains('ux-roster-btn'))) {
        const on = btn.dataset?.uxKey === selectedKey;
        if (on) btn.classList.add('on'); else btn.classList.remove('on');
        btn.setAttribute?.('aria-current', on ? 'true' : 'false');
      }
    }
    if (foldedRail) {
      for (const btn of [...(foldedRail.children || [])].filter(c => c.classList?.contains('ux-rail-open'))) {
        const on = btn.dataset?.uxKey === selectedKey;
        if (on) btn.classList.add('on'); else btn.classList.remove('on');
        btn.setAttribute?.('aria-pressed', on ? 'true' : 'false');
      }
    }
    const stage = [...(list.children || [])].find(c => c.classList?.contains('ux-focus-stage'));
    if (stage) {
      let empty = [...(stage.children || [])].find(c => c.classList?.contains('ux-stage-empty'));
      if (!selectedKey) {
        if (!empty) {
          empty = make('div', 'ux-stage-empty');
          empty.append(make('span', 'ux-stage-empty-icon'), make('b', '', '本页已全部处理完'), make('span', '', '点击右侧姓名可随时展开查看或再复制'));
          stage.append(empty);
        }
      } else if (empty) {
        empty.remove();
      }
      let planQuizHost = [...(stage.children || [])].find(c => c.classList?.contains('ux-plan-quiz'));
      const embedQuizMode = page.mode === 'plan' || page.mode === 'done';
      const desktopFocus = isDesktopFocus();
      const day = page.cur || page.today || '';
      if (embedQuizMode && desktopFocus) {
        cachedMobileDrawers.clear();
        for (const c of activeCards) {
          c.querySelector?.(':scope > .ux-plan-quiz.is-mobile')?.remove();
        }
        const students = visibleCard ? planQuizStudentsFromCard(visibleCard) : [];
        if (visibleCard && students.length) {
          const cardKey = visibleCard.dataset?.uxKey || '';
          const sig = day + '|' + cardKey + '|' + students.join('\u0000');
          if (!planQuizHost) {
            if (cachedPlanQuizHost && cachedPlanQuizHost.dataset?.uxPlanQuizSig === sig && cachedPlanQuizHost.children?.length && !isQuizHostLoadingOnly(cachedPlanQuizHost)) {
              planQuizHost = cachedPlanQuizHost;
            } else {
              planQuizHost = make('section', 'ux-plan-quiz');
              planQuizHost.setAttribute?.('aria-label', '抽背准备');
            }
            stage.append(planQuizHost);
          } else if (stage.lastElementChild !== planQuizHost && typeof stage.append === 'function') {
            stage.append(planQuizHost);
          }
          cachedPlanQuizHost = planQuizHost;
          if (planQuizHost.dataset) {
            planQuizHost.dataset.uxActive = '1';
            planQuizHost.dataset.uxDay = day;
            planQuizHost.dataset.uxCardKey = cardKey;
            planQuizHost.dataset.uxStudents = JSON.stringify(students);
          }
          const needsSync = !planQuizHost.dataset || planQuizHost.dataset.uxPlanQuizSig !== sig || !(planQuizHost.children?.length);
          if (needsSync) {
            if (planQuizHost.dataset) planQuizHost.dataset.uxPlanQuizSig = sig;
            if (typeof globalThis.wayonVocab?.syncPlanQuiz === 'function') {
              globalThis.wayonVocab.syncPlanQuiz(planQuizHost, students, day, cardKey);
            }
          }
        } else if (planQuizHost) {
          planQuizHost.remove();
        }
      } else if (embedQuizMode && !desktopFocus) {
        cachedPlanQuizHost = null;
        planQuizHost?.remove();
        const CHEV_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>';
        const activeSigs = new Set();
        for (const card of activeCards) {
          const students = planQuizStudentsFromCard(card);
          let drawer = [...(card.children || [])].find(c => c.classList?.contains('ux-plan-quiz') && c.classList?.contains('is-mobile'));
          if (!students.length) { drawer?.remove(); continue; }
          const cardKey = card.dataset?.uxKey || '';
          const openKey = day + '|' + cardKey;
          const sig = day + '|' + cardKey + '|' + students.join('\u0000');
          activeSigs.add(sig);
          const isOpen = mobileQuizOpen.has(openKey);
          if (!drawer) {
            const rescued = cachedMobileDrawers.get(sig);
            if (rescued && rescued.dataset?.uxSig === sig) {
              const rBody = [...(rescued.children || [])].find(c => c.classList?.contains('ux-plan-quiz-body'));
              if (!isOpen || (rBody && !isQuizHostLoadingOnly(rBody))) {
                drawer = rescued;
                card.append(drawer);
              }
            }
          }
          if (!drawer || drawer.dataset?.uxSig !== sig) {
            drawer?.remove();
            drawer = make('section', 'ux-plan-quiz is-mobile' + (isOpen ? ' is-open' : ''));
            drawer.setAttribute?.('aria-label', '抽背准备');
            if (drawer.dataset) {
              drawer.dataset.uxSig = sig;
              drawer.dataset.uxDay = day;
              drawer.dataset.uxCardKey = cardKey;
              drawer.dataset.uxStudents = JSON.stringify(students);
            }
            const toggle = make('button', 'ux-plan-quiz-toggle');
            toggle.type = 'button';
            toggle.setAttribute?.('aria-expanded', isOpen ? 'true' : 'false');
            const main = make('span', 'ux-plan-quiz-toggle-main');
            main.append(make('b', '', '抽背'));
            const chev = make('span', 'ux-plan-quiz-chev');
            chev.innerHTML = CHEV_SVG;
            toggle.append(main, chev);
            const body = make('div', 'ux-plan-quiz-body');
            body.hidden = !isOpen;
            if (body.dataset) {
              body.dataset.uxDay = day;
              body.dataset.uxCardKey = cardKey;
              body.dataset.uxStudents = JSON.stringify(students);
            }
            toggle.onclick = e => {
              e?.preventDefault?.();
              e?.stopPropagation?.();
              const nextOpen = !mobileQuizOpen.has(openKey);
              if (nextOpen) mobileQuizOpen.add(openKey); else mobileQuizOpen.delete(openKey);
              drawer.classList?.toggle?.('is-open', nextOpen);
              toggle.setAttribute?.('aria-expanded', nextOpen ? 'true' : 'false');
              body.hidden = !nextOpen;
              if (nextOpen) {
                if (body.dataset) body.dataset.uxActive = '1';
                if (typeof globalThis.wayonVocab?.syncPlanQuiz === 'function') {
                  globalThis.wayonVocab.syncPlanQuiz(body, students, day, cardKey);
                }
              } else if (body.dataset) {
                delete body.dataset.uxActive;
              }
            };
            drawer.append(toggle, body);
            card.append(drawer);
          } else {
            drawer.classList?.toggle?.('is-open', isOpen);
            const toggle = [...(drawer.children || [])].find(c => c.classList?.contains('ux-plan-quiz-toggle'));
            toggle?.setAttribute?.('aria-expanded', isOpen ? 'true' : 'false');
            if (drawer.parentElement !== card || card.lastElementChild !== drawer) card.append(drawer);
          }
          cachedMobileDrawers.set(sig, drawer);
          const body = [...(drawer.children || [])].find(c => c.classList?.contains('ux-plan-quiz-body'));
          if (body) {
            body.hidden = !isOpen;
            if (isOpen) {
              if (body.dataset) body.dataset.uxActive = '1';
              const needsSync = !body.dataset || body.dataset.uxPlanQuizSig !== sig || !(body.children?.length);
              if (needsSync) {
                if (body.dataset) body.dataset.uxPlanQuizSig = sig;
                if (typeof globalThis.wayonVocab?.syncPlanQuiz === 'function') {
                  globalThis.wayonVocab.syncPlanQuiz(body, students, day, cardKey);
                }
              }
            } else if (body.dataset) {
              delete body.dataset.uxActive;
            }
          }
        }
        for (const k of [...cachedMobileDrawers.keys()]) {
          if (!activeSigs.has(k)) cachedMobileDrawers.delete(k);
        }
      } else {
        cachedPlanQuizHost = null;
        cachedMobileDrawers.clear();
        planQuizHost?.remove();
        for (const c of activeCards) {
          c.querySelector?.(':scope > .ux-plan-quiz.is-mobile')?.remove();
        }
      }
    }
  }
  function selectFocusCard(targetKey, dir) {
    const list = $('#list'); if (!list || !list.classList?.contains('ux-focus-layout')) return null;
    const scope = focusScope();
    const stage = [...(list.children || [])].find(c => c.classList?.contains('ux-focus-stage'));
    const pendingRail = [...(list.children || [])].find(c => c.classList?.contains('ux-pending-rail'));
    const foldedRail = [...(list.children || [])].find(c => c.classList?.contains('ux-folded-rail'));
    if (!stage) return null;
    const activeCards = [...(stage.children || [])].filter(c => c.classList?.contains('item') && !c.classList?.contains('folded'));
    const prevKey = focusSelected.get(scope);
    const nextCard = activeCards.find(c => c.dataset?.uxKey === targetKey) || null;
    if (!nextCard) return null;
    if (prevKey === targetKey) return nextCard;
    const prevCard = activeCards.find(c => c.dataset?.uxKey === prevKey) || null;
    focusSelected.set(scope, targetKey);
    const instant = dir === 'instant';
    const animDir = instant ? '' : (dir || 'left');
    focusNavIntent = {scope, key: targetKey, dir: animDir, ts: Date.now()};
    if (instant) {
      applyStageSelection(list, activeCards, pendingRail, foldedRail, targetKey, '');
    } else {
      withViewTransition(prevCard, nextCard, () => {
        applyStageSelection(list, activeCards, pendingRail, foldedRail, targetKey, animDir);
      });
    }
    return nextCard;
  }
  function scrollExpandedMobileCard(activeCards, scope) {
    if (!pendingMobileScrollKey || pendingMobileScrollKey.scope !== scope || Date.now() - pendingMobileScrollKey.ts > 2600) return;
    if (isDesktopFocus()) { pendingMobileScrollKey = null; return; }
    const targetKey = pendingMobileScrollKey.key;
    const hit = activeCards.find(c => c.dataset?.uxKey === targetKey || cardBaseIdentity(c) === targetKey);
    if (!hit) return;
    pendingMobileScrollKey = null;
    const doScroll = () => {
      try { hit.scrollIntoView?.({behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest'}); } catch { try { hit.scrollIntoView?.(); } catch {} }
      flashLocatedCard(hit);
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(doScroll); else doScroll();
  }
  function decorateFocusWorkbench(list, m) {
    const direct = [...(list.children || [])];
    let pendingRail = direct.find(c => c.classList?.contains('ux-pending-rail'));
    let stage = direct.find(c => c.classList?.contains('ux-focus-stage'));
    let rail = direct.find(c => c.classList?.contains('ux-folded-rail'));
    let oldGrid = direct.find(c => c.classList?.contains('ux-active-grid'));
    const folded = [
      ...(rail ? [...(rail.children || [])].filter(c => c.classList?.contains('folded')) : []),
      ...direct.filter(c => c.classList?.contains('item') && c.classList?.contains('folded'))
    ];
    const activeCards = [
      ...(stage ? [...(stage.children || [])].filter(c => c.classList?.contains('item') && !c.classList?.contains('folded')) : []),
      ...(oldGrid ? [...(oldGrid.children || [])].filter(c => c.classList?.contains('item') && !c.classList?.contains('folded')) : []),
      ...direct.filter(c => c.classList?.contains('item') && !c.classList?.contains('folded') && !c.classList?.contains('study-form') && !c.classList?.contains('aircon-card'))
    ];
    if (oldGrid) {
      for (const card of activeCards) oldGrid.before(card);
      oldGrid.remove();
    }
    if (!activeCards.length && !folded.length) {
      list.classList.remove('ux-focus-layout');
      pendingRail?.remove();
      stage?.remove();
      rail?.remove();
      return;
    }
    list.classList.add('ux-focus-layout');
    for (const item of folded) { item.querySelector?.(':scope > .ux-plan-quiz.is-mobile')?.remove(); formatFoldedNameOnly(item); }
    assignCardKeys([...activeCards, ...folded]);
    const pendingCards = activeCards.filter(c => !c.classList?.contains('copied'));
    const expandedCopied = activeCards.filter(c => c.classList?.contains('copied'));
    const shelfAnchor = direct.find(c => c.classList?.contains('ux-past') || c.classList?.contains('chasing-stopped') || c.classList?.contains('online-shelf') || c.classList?.contains('removed-shelf'));

    // Ensure 3-column order: .ux-pending-rail -> .ux-focus-stage -> .ux-folded-rail
    if (!pendingRail) {
      pendingRail = make('aside', 'ux-pending-rail');
      pendingRail.setAttribute('aria-label', '待处理名单');
      if (stage && stage.parentElement === list) stage.before(pendingRail);
      else if (rail && rail.parentElement === list) rail.before(pendingRail);
      else if (shelfAnchor) shelfAnchor.before(pendingRail);
      else list.append(pendingRail);
    }
    if (!stage) {
      stage = make('div', 'ux-focus-stage');
      if (rail && rail.parentElement === list) rail.before(stage);
      else if (shelfAnchor) shelfAnchor.before(stage);
      else list.append(stage);
    }
    for (const card of activeCards) {
      if (card.parentElement !== stage) stage.append(card);
    }
    if (!rail) {
      rail = make('aside', 'ux-folded-rail');
      rail.setAttribute('aria-label', '已收纳');
      if (shelfAnchor) shelfAnchor.before(rail); else list.append(rail);
    }

    // Resolve selection & animation direction (including post-copy auto-advance & right-rail arrival pulse)
    const scope = focusScope();
    let arrivedFoldedKey = '';
    let animDir = '';
    if (pendingCopyFly && pendingCopyFly.scope === scope && Date.now() - pendingCopyFly.ts < 3000) {
      const landedInFolded = folded.some(f => f.dataset?.uxKey === pendingCopyFly.copiedKey);
      const landedInCopied = expandedCopied.some(c => c.dataset?.uxKey === pendingCopyFly.copiedKey);
      if (landedInFolded || landedInCopied) {
        if (landedInFolded) arrivedFoldedKey = pendingCopyFly.copiedKey;
        const nextExists = pendingCopyFly.nextKey && pendingCards.some(c => c.dataset?.uxKey === pendingCopyFly.nextKey);
        const target = nextExists ? pendingCopyFly.nextKey : (pendingCards[0]?.dataset?.uxKey || '');
        if (target) focusSelected.set(scope, target); else focusSelected.delete(scope);
        animDir = 'next';
        pendingCopyFly = null;
      }
    }
    let selectedKey = focusSelected.get(scope) || '';
    if (!selectedKey || !activeCards.some(c => c.dataset?.uxKey === selectedKey)) {
      selectedKey = pendingCards[0]?.dataset?.uxKey || expandedCopied[0]?.dataset?.uxKey || '';
      if (selectedKey) focusSelected.set(scope, selectedKey); else focusSelected.delete(scope);
      if (!animDir && focusLastAnimated.has(scope) && selectedKey) animDir = 'next';
    }
    if (!animDir && focusNavIntent && focusNavIntent.scope === scope && focusNavIntent.key === selectedKey && Date.now() - focusNavIntent.ts < 2000) {
      animDir = focusNavIntent.dir;
      focusNavIntent = null;
    }

    // Build / sync left pending roster (signature-checked so MutationObserver stays silent)
    const leftTitle = m === 'plan' ? '待安排' : m === 'chasing' ? '待催交' : '待核对';
    const rosterData = pendingCards.map(c => ({key: c.dataset?.uxKey || '', ...rosterMetaFor(c, m)}));
    const regularRoster = rosterData.filter(r => !r.isOnline);
    const onlineRoster = rosterData.filter(r => r.isOnline);
    const orderedRoster = [...regularRoster, ...onlineRoster];
    const removedForDay = (m === 'plan' || m === 'done') && Array.isArray(page.data?._removed?.[page.cur])
      ? page.data._removed[page.cur].filter(x => x && typeof x.name === 'string' && x.name.trim())
      : [];
    const removedSig = removedForDay.map(x => [x.name, x.old_time || '', x.moved_to?.day || '', x.moved_to?.time || '', x.published_count || 0].join('~')).join(';');
    const leftSig = leftTitle + '|' + orderedRoster.map(r => [r.key, r.displayName, r.isOnline ? 1 : 0, r.isStudy ? 1 : 0, r.urgent ? 1 : 0, r.badgeText, r.badgeKind, members(r.displayName).length].join('~')).join(';') + (removedSig ? '|R:' + removedSig : '');
    if (pendingRail.dataset?.sig !== leftSig) {
      pendingRail.dataset.sig = leftSig;
      const head = make('div', 'ux-rail-head');
      head.append(make('span', '', leftTitle), make('span', 'ux-rail-count', String(orderedRoster.length)));
      const nodes = [head];
      if (!orderedRoster.length) {
        nodes.push(make('div', 'ux-rail-empty', '全部已处理'));
      } else {
        const buildRosterBtn = r => {
          const btn = make('button', 'ux-roster-btn' + (r.isOnline ? ' is-online' : ''));
          btn.type = 'button';
          btn.dataset.uxKey = r.key;
          btn.dataset.uxFullName = r.displayName;
          if (r.urgent) btn.dataset.urgent = '1';
          if (r.isOnline) btn.dataset.online = '1';
          const groupMembers = members(r.displayName);
          if (groupMembers.length >= 2) {
            const fullTip = groupMembers.length + '人合班：' + groupMembers.join(' / ');
            btn.setAttribute('data-tip', fullTip);
            btn.setAttribute('aria-label', fullTip + (r.badgeText ? ' · ' + r.badgeText : ''));
          }
          const main = make('span', 'ux-roster-main');
          if (r.urgent) { const dot = make('span', 'ux-roster-dot'); dot.setAttribute('aria-hidden', 'true'); main.append(dot); }
          main.append(make('span', 'ux-roster-name', r.displayName + (r.isStudy ? ' · 自习' : '')));
          if (groupMembers.length >= 3) {
            main.append(make('span', 'ux-roster-cnt', groupMembers.length + '人'));
          }
          btn.append(main);
          if (r.badgeText) {
            const sub = make('span', 'ux-roster-sub' + (r.badgeKind ? ' ' + r.badgeKind : ''), r.badgeText);
            btn.append(sub);
          }
          btn.onclick = () => selectFocusCard(r.key, 'left');
          return btn;
        };
        for (const r of regularRoster) nodes.push(buildRosterBtn(r));
        if (onlineRoster.length) {
          const divider = make('div', 'ux-rail-divider is-online');
          divider.setAttribute('role', 'separator');
          divider.append(make('span', '', '线上'), make('span', 'ux-rail-count', String(onlineRoster.length)));
          nodes.push(divider);
          for (const r of onlineRoster) nodes.push(buildRosterBtn(r));
        }
      }
      if (removedForDay.length) {
        const divider = make('div', 'ux-rail-divider is-removed');
        divider.setAttribute('role', 'separator');
        divider.append(make('span', '', '变动移出'), make('span', 'ux-rail-count', String(removedForDay.length)));
        nodes.push(divider);
        const mdShort = d => { const p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || '')); return p ? (Number(p[2]) + '/' + Number(p[3])) : String(d || ''); };
        for (const item of removedForDay) {
          const btn = make('button', 'ux-removed-jump');
          btn.type = 'button';
          btn.append(make('span', 'ux-removed-jump-name', shown(item.name) || item.name));
          const subText = item.moved_to?.day
            ? ('改至 ' + mdShort(item.moved_to.day) + (item.moved_to.time ? ' ' + item.moved_to.time : ''))
            : (item.old_time ? ('原 ' + item.old_time + ' · 已移出') : '当日已移出');
          btn.append(make('span', 'ux-removed-jump-sub', subText));
          btn.title = '查看「' + (shown(item.name) || item.name) + '」变动留痕';
          btn.onclick = () => {
            const shelf = list.querySelector?.(':scope > .removed-shelf') || list.querySelector?.('.removed-shelf');
            if (!shelf) return;
            const grp = shelf.querySelector?.('.removed-shelf-group');
            if (grp) grp.open = true;
            try { shelf.scrollIntoView?.({behavior: 'smooth', block: 'nearest'}); } catch {}
            shelf.classList?.remove('is-flash');
            try { void shelf.offsetWidth; } catch {}
            shelf.classList?.add('is-flash');
            setTimeout(() => shelf.classList?.remove('is-flash'), 1200);
          };
          nodes.push(btn);
        }
      }
      pendingRail.replaceChildren(...nodes);
    }

    // Build / sync right completed rail (head + active expanded proxies + real folded cards)
    const rightTitle = m === 'chasing' ? '已催交' : '已复制';
    const completedTotal = folded.length + expandedCopied.length;
    let rightHead = [...(rail.children || [])].find(c => c.classList?.contains('ux-rail-head'));
    const rightHeadSig = rightTitle + '|' + completedTotal;
    if (!rightHead || rightHead.dataset?.sig !== rightHeadSig) {
      rightHead?.remove();
      rightHead = make('div', 'ux-rail-head');
      rightHead.dataset.sig = rightHeadSig;
      const cnt = make('span', 'ux-rail-count', String(completedTotal));
      if (completedTotal > 0) cnt.dataset.hasItems = '1';
      rightHead.append(make('span', '', rightTitle), cnt);
      rail.prepend(rightHead);
    }
    const proxySig = expandedCopied.map(c => c.dataset?.uxKey + ':' + (c.classList?.contains('online-card') ? '1' : '0') + ':' + cleanCardDisplayName($('.head .name', c)?.textContent || '')).join(';');
    if (rail.dataset?.proxySig !== proxySig) {
      rail.dataset.proxySig = proxySig;
      for (const old of [...(rail.children || [])].filter(c => c.classList?.contains('ux-rail-open'))) old.remove();
      let anchor = rightHead;
      for (const card of expandedCopied) {
        const key = card.dataset?.uxKey || '';
        const isOnlineCard = Boolean(card.classList?.contains('online-card'));
        const name = cleanCardDisplayName($('.head .name', card)?.textContent || '');
        const proxy = make('button', 'ux-rail-open' + (isOnlineCard ? ' is-online' : ''));
        proxy.type = 'button';
        proxy.dataset.uxKey = key;
        proxy.title = (isOnlineCard ? '线上 · ' : '') + '单击查看/收起 · 双击撤回 ' + name;
        proxy.append(make('span', 'ux-fp-name', name));
        if (isOnlineCard) proxy.append(make('span', 'ux-fp-tag is-online', '线上'));
        proxy.onclick = () => {
          if (focusSelected.get(focusScope()) === key) {
            const collapseBtn = [...(card.querySelectorAll?.('button') || [])].find(b =>
              b.dataset?.iconAction === 'Collapse' || /收起/.test(b.textContent || '') || /收起/.test(b.getAttribute?.('aria-label') || '')
            );
            if (collapseBtn && typeof collapseBtn.click === 'function') collapseBtn.click();
          } else {
            selectFocusCard(key, 'right');
          }
        };
        if (anchor && typeof anchor.after === 'function') { anchor.after(proxy); anchor = proxy; }
        else rail.append(proxy);
      }
    }
    for (const item of folded) {
      if (item.parentElement !== rail) rail.append(item);
      if (arrivedFoldedKey && item.dataset?.uxKey === arrivedFoldedKey) {
        item.classList.remove('ux-anim-rail-in');
        item.classList.add('ux-anim-rail-in');
      }
    }
    let railEmpty = [...(rail.children || [])].find(c => c.classList?.contains('ux-rail-empty'));
    let railTip = [...(rail.children || [])].find(c => c.classList?.contains('ux-rail-tip'));
    railEmpty?.remove();
    if (completedTotal === 0) {
      railTip?.remove();
    } else {
      if (!railTip) {
        railTip = make('div', 'ux-rail-tip', '双击姓名撤回');
        rail.append(railTip);
      } else if (rail.lastElementChild !== railTip) {
        rail.append(railTip);
      }
    }
    rail.dataset.onlyFolded = activeCards.length ? '0' : '1';
    rail.dataset.emptyFolded = folded.length ? '0' : '1';

    applyStageSelection(list, activeCards, pendingRail, rail, selectedKey, animDir);
    scrollExpandedMobileCard(activeCards, scope);
  }
  function decorateFoldedRail() {
    const m = page.mode;
    const list = $('#list'); if (!list) return;
    if (FOCUS_MODES.has(m)) {
      decorateFocusWorkbench(list, m);
      return;
    }
    list.classList?.remove?.('ux-focus-layout');
    if (m !== 'notice') return;
    const direct = [...(list.children || [])];
    direct.find(c => c.classList?.contains('ux-pending-rail'))?.remove();
    const oldStage = direct.find(c => c.classList?.contains('ux-focus-stage'));
    if (oldStage) {
      for (const c of [...(oldStage.children || [])].filter(x => x.classList?.contains('item'))) {
        c.removeAttribute?.('data-ux-stage-hidden');
        c.querySelector?.(':scope > .ux-plan-quiz.is-mobile')?.remove();
        oldStage.before(c);
      }
      oldStage.remove();
    }
    let rail = direct.find(c => c.classList?.contains('ux-folded-rail'));
    let activeGrid = direct.find(c => c.classList?.contains('ux-active-grid'));
    let allDone = direct.find(c => c.classList?.contains('ux-all-done'));
    const folded = [
      ...(rail ? [...(rail.children || [])].filter(c => c.classList?.contains('folded')) : []),
      ...direct.filter(c => c.classList?.contains('item') && c.classList?.contains('folded'))
    ];
    const activeCards = [
      ...(activeGrid ? [...(activeGrid.children || [])].filter(c => c.classList?.contains('item') && !c.classList?.contains('folded')) : []),
      ...direct.filter(c => c.classList?.contains('item') && !c.classList?.contains('folded') && !c.classList?.contains('study-form'))
    ];
    if (!folded.length) {
      allDone?.remove();
      if (activeGrid) {
        for (const card of activeCards) activeGrid.before(card);
        activeGrid.remove();
      }
      rail?.remove();
      scrollExpandedMobileCard(activeCards, focusScope());
      return;
    }
    const shelfAnchor = direct.find(c => c.classList?.contains('ux-past') || c.classList?.contains('chasing-stopped') || c.classList?.contains('online-shelf') || c.classList?.contains('removed-shelf'));
    if (activeCards.length) {
      allDone?.remove();
      if (!activeGrid) {
        activeGrid = make('div', 'ux-active-grid');
        if (rail && rail.parentElement === list) rail.before(activeGrid);
        else if (shelfAnchor) shelfAnchor.before(activeGrid);
        else list.append(activeGrid);
      }
      for (const card of activeCards) {
        if (card.parentElement !== activeGrid) activeGrid.append(card);
      }
    } else {
      if (activeGrid) activeGrid.remove();
      if (!allDone) {
        allDone = make('div', 'ux-all-done');
        const empty = make('div', 'ux-stage-empty');
        empty.append(make('div', 'ux-stage-empty-icon'), make('b', '', '课程通知已全部完成'), make('span', '', '点击右侧姓名可展开复核，双击撤回'));
        allDone.append(empty);
        if (rail && rail.parentElement === list) rail.before(allDone);
        else if (shelfAnchor) shelfAnchor.before(allDone);
        else list.append(allDone);
      }
    }
    if (!rail) {
      rail = make('div', 'ux-folded-rail');
      rail.setAttribute('aria-label', '已收纳');
      if (shelfAnchor) shelfAnchor.before(rail); else list.append(rail);
    }
    let noticeHead = [...(rail.children || [])].find(c => c.classList?.contains('ux-rail-head'));
    const noticeHeadSig = '已复制|' + folded.length;
    if (!noticeHead || noticeHead.dataset?.sig !== noticeHeadSig) {
      noticeHead?.remove();
      noticeHead = make('div', 'ux-rail-head');
      noticeHead.dataset.sig = noticeHeadSig;
      const cnt = make('span', 'ux-rail-count', String(folded.length));
      cnt.dataset.hasItems = '1';
      noticeHead.append(make('span', '', '已复制'), cnt);
      rail.prepend(noticeHead);
    }
    for (const item of folded) {
      formatFoldedNameOnly(item);
      if (item.parentElement !== rail) rail.append(item);
    }
    let tip = [...(rail.children || [])].find(c => c.classList?.contains('ux-rail-tip'));
    if (!tip) { tip = make('div', 'ux-rail-tip', '双击姓名撤回'); rail.append(tip); }
    else if (rail.lastElementChild !== tip) rail.append(tip);
    rail.dataset.onlyFolded = activeCards.length ? '0' : '1';
    rail.dataset.emptyFolded = folded.length ? '0' : '1';
    scrollExpandedMobileCard(activeCards, focusScope());
  }
  function decorateQuizRail() {
    if (page.mode !== 'quiz') return;
    const quiz = $('#list .quiz'); if (!quiz) return;
    const direct = [...(quiz.children || [])];
    let rail = direct.find(c => c.classList?.contains('ux-quiz-rail'));
    let grid = direct.find(c => c.classList?.contains('ux-quiz-grid'));
    let allDone = direct.find(c => c.classList?.contains('ux-all-done'));
    const allGroups = [
      ...(grid ? [...(grid.children || [])].filter(c => c.classList?.contains('qgroup')) : []),
      ...(rail ? [...(rail.children || [])].filter(c => c.classList?.contains('qgroup')) : []),
      ...direct.filter(c => c.classList?.contains('qgroup'))
    ];
    const folded = allGroups.filter(g => g.classList?.contains('vq-collapsed'));
    const active = allGroups.filter(g => !g.classList?.contains('vq-collapsed'));
    if (!folded.length) {
      allDone?.remove();
      if (grid) {
        for (const g of active) grid.before(g);
        grid.remove();
      }
      rail?.remove();
      return;
    }
    if (active.length) {
      allDone?.remove();
      if (!grid) {
        grid = make('div', 'ux-quiz-grid');
        if (rail && rail.parentElement === quiz) rail.before(grid); else quiz.append(grid);
      }
      for (const g of active) {
        if (g.parentElement !== grid) grid.append(g);
      }
    } else {
      if (grid) grid.remove();
      if (!allDone) {
        allDone = make('div', 'ux-all-done');
        const empty = make('div', 'ux-stage-empty');
        empty.append(make('div', 'ux-stage-empty-icon'), make('b', '', '今日单词抽背已全部完成'), make('span', '', '点击右侧姓名可展开复核，双击撤回'));
        allDone.append(empty);
        if (rail && rail.parentElement === quiz) rail.before(allDone); else quiz.append(allDone);
      }
    }
    if (!rail) {
      rail = make('div', 'ux-quiz-rail');
      rail.setAttribute('aria-label', '已收纳');
      quiz.append(rail);
    }
    for (const g of folded) {
      g.title = '单击展开 · 双击撤回至未完成';
      if (g.parentElement !== rail) rail.append(g);
    }
    let tip = [...(rail.children || [])].find(c => c.classList?.contains('ux-rail-tip'));
    if (!tip) { tip = make('div', 'ux-rail-tip', '双击姓名撤回'); rail.append(tip); }
    else if (rail.lastElementChild !== tip) rail.append(tip);
  }

  // ---- notices carry the air-conditioning request ---------------------------------
  function decorateNotice() {
    const topPanel = $('.ux-topbar-panel');
    const old = (topPanel && [...(topPanel.children || [])].find(c => c.classList?.contains('ux-aircon'))) || $('#list > .ux-aircon');
    if (page.mode !== 'notice') { old?.remove(); return; }
    const list = $('#list'); if (!list) return;
    const entries = airconNoticeEntries();
    if (!entries.length) { old?.remove(); return; }
    const sig = entries.map(a => [a.day, a.request.status, a.request.text || '', a.copied].join('|')).join('||');
    if (old?.dataset.sig === sig && (!topPanel || old.parentElement === topPanel)) return;
    old?.remove();
    const multi = entries.length > 1;
    const row = make('div', 'ux-aircon'); row.dataset.sig = sig;
    if (multi) row.dataset.multi = '';
    if (entries.every(a => (a.request.status === 'ready' || a.request.status === 'covered') && a.copied)) row.dataset.copied = '';
    const openAircon = day => {
      if (typeof globalThis.wayonAircon?.open === 'function') globalThis.wayonAircon.open(day);
      else document.getElementById('nav-aircon')?.click();
    };
    const bindKey = fn => e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } };
    const dayLabel = air => {
      const days = air.request.days?.length ? air.request.days : [air.day];
      if (days.length > 1) return days.map(md).join('/');
      const d = days[0];
      return (d === page.today ? '今天 ' : d === page.tomorrow ? '明天 ' : '') + md(d);
    };
    const COPY_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>';
    const CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>';
    const CHEVRON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>';
    const primaryAir = entries.find(a => a.request.status === 'ready' && !a.copied) || entries[0];
    const openPrimary = () => openAircon(primaryAir.day);
    const titleEl = make('b', '', '空调加时申请');
    titleEl.title = '点击查看并编辑空调加时文本';
    titleEl.setAttribute('role', 'button');
    titleEl.tabIndex = 0;
    titleEl.onclick = openPrimary;
    titleEl.onkeydown = bindKey(openPrimary);
    row.append(titleEl);
    const buildEntry = air => {
      const status = air.request.status;
      const isReady = status === 'ready';
      const when = isReady ? ((air.request.text.match(/开启时间：(.+)/) || [])[1] || '') : '';
      const dLabel = dayLabel(air);
      const summary = isReady
        ? dLabel + (when ? ' · ' + when : '')
        : status === 'covered'
        ? '周末已于周五合并申请 · 可选其他日期'
        : status === 'none'
        ? md(air.day) + ' 无需加时 · 可选其他日期'
        : md(air.day) + ' 课表待核实 · 可选其他日期';
      const openThis = () => openAircon(air.day);
      const sumEl = make('span', '', summary);
      sumEl.title = '点击查看并编辑 ' + dLabel + ' 空调加时文本';
      sumEl.setAttribute('role', 'button');
      sumEl.tabIndex = 0;
      sumEl.onclick = openThis;
      sumEl.onkeydown = bindKey(openThis);
      const act = make('button', 'ux-aircon-copy'); act.type = 'button';
      const label = isReady ? (air.copied ? '再次复制 ' + dLabel + ' 空调加时申请' : '一键复制 ' + dLabel + ' 空调加时申请') : '查看空调加时';
      act.title = label;
      act.setAttribute('aria-label', label);
      act.setAttribute('data-tip', label);
      act.innerHTML = isReady ? (air.copied ? CHECK_SVG : COPY_SVG) : CHEVRON_SVG;
      act.onclick = () => {
        if (isReady && typeof globalThis.wayonAircon?.copy === 'function') {
          globalThis.wayonAircon.copy(air.day, () => {
            showUndoToast('已复制 ' + dLabel + ' 空调加时申请');
            delete row.dataset.sig;
            apply();
          }, openThis);
        } else {
          openThis();
        }
      };
      return {sumEl, act};
    };
    if (!multi) {
      const {sumEl, act} = buildEntry(entries[0]);
      row.append(sumEl, act);
    } else {
      const group = make('div', 'ux-aircon-items');
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', '今明两日空调加时申请');
      entries.forEach((air, idx) => {
        if (idx > 0) {
          const sep = make('span', 'ux-aircon-sep');
          sep.setAttribute('role', 'separator');
          sep.setAttribute('aria-orientation', 'vertical');
          group.append(sep);
        }
        const item = make('div', 'ux-aircon-item');
        item.dataset.day = air.day;
        if (air.request.status === 'ready' && air.copied) item.dataset.copied = '';
        const {sumEl, act} = buildEntry(air);
        item.append(sumEl, act);
        group.append(item);
      });
      row.append(group);
    }
    if (topPanel) topPanel.prepend(row); else list.prepend(row);
  }
  function noticePreQuizInfo(card) {
    if (!card || card.classList?.contains('folded') || card.classList?.contains('online-card') || card.classList?.contains('aircon-card')) return null;
    const pre = [...(card.children || [])].find(c => c.tagName === 'PRE');
    const preText = String(pre?.textContent || '');
    const modeMatch = preText.match(/形式[：:]\s*([^\n]+)/);
    if (modeMatch && /线上/.test(modeMatch[1])) return null;
    if (!modeMatch || !/线下/.test(modeMatch[1])) return null;
    const studentMatch = preText.match(/^\s*学生[：:]\s*(.+)$/m);
    let rawName = studentMatch ? studentMatch[1].trim() : '';
    if (!rawName) {
      const head = [...(card.children || [])].find(c => c.classList?.contains('head'));
      const nameEl = head ? [...(head.children || [])].find(c => c.classList?.contains('name')) : null;
      rawName = cleanCardDisplayName(nameEl?.textContent || '');
    }
    const seen = new Set(), students = [];
    for (const part of rawName.split(/[&＆/／、,，+＋·]|\s+and\s+/i)) {
      const name = cleanCardDisplayName(part);
      if (!name || seen.has(name)) continue;
      seen.add(name);
      students.push(name);
    }
    return students.length ? {pre, students} : null;
  }
  function decorateNoticePreQuiz() {
    if (page.mode !== 'notice') return;
    const list = $('#list'); if (!list) return;
    const day = noticeDay() || page.tomorrow || '';
    if (!day) return;
    const COPY_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>';
    const cards = $$('.item', list);
    let foundOffline = false;
    for (const card of cards) {
      const oldDirect = [...(card.children || [])].find(c => c.classList?.contains('ux-notice-prequiz'));
      let foot = [...(card.children || [])].find(c => c.classList?.contains('ux-card-foot'));
      const existing = (foot && [...(foot.children || [])].find(c => c.classList?.contains('ux-notice-prequiz'))) || oldDirect;
      const info = noticePreQuizInfo(card);
      if (!info) { oldDirect?.remove(); existing?.remove(); continue; }
      foundOffline = true;
      if (!foot) { foot = make('div', 'ux-card-foot'); card.append(foot); }
      const sig = day + '|' + info.students.join('\u0000');
      if (existing && existing.dataset?.sig === sig && existing.parentElement === foot) continue;
      oldDirect?.remove();
      existing?.remove();
      const wrap = make('div', 'ux-notice-prequiz' + (info.students.length > 1 ? ' is-group' : ''));
      if (wrap.dataset) {
        wrap.dataset.sig = sig;
        wrap.dataset.uxDay = day;
      }
      const openFor = st => () => {
        if (typeof globalThis.wayonVocab?.openNoticePreQuiz === 'function') {
          void globalThis.wayonVocab.openNoticePreQuiz(st, day);
        }
      };
      const copyFor = (st, btnEl) => e => {
        e?.preventDefault?.();
        e?.stopPropagation?.();
        if (typeof globalThis.wayonVocab?.copyNoticePreQuiz === 'function') {
          void globalThis.wayonVocab.copyNoticePreQuiz(st, day, btnEl);
        }
      };
      for (const st of info.students) {
        const pair = make('span', 'ux-notice-prequiz-pair');
        const b = make('button', 'ux-notice-prequiz-btn');
        b.type = 'button';
        if (b.dataset) {
          b.dataset.student = st;
          b.dataset.tip = info.students.length === 1 ? '选择课前抽背单词' : '选择 ' + st + ' 课前抽背单词';
        }
        b.append(make('span', 'lbl', info.students.length === 1 ? '课前抽背' : st), make('span', 'cnt', ''));
        b.onclick = openFor(st);
        const cp = make('button', 'ux-notice-prequiz-copy');
        cp.type = 'button';
        cp.hidden = true;
        if (cp.dataset) {
          cp.dataset.student = st;
          cp.dataset.tip = info.students.length === 1 ? '复制课前词单' : '复制 ' + st + ' 课前词单';
        }
        cp.setAttribute?.('aria-label', cp.dataset?.tip || '复制课前词单');
        cp.innerHTML = COPY_SVG;
        cp.onclick = copyFor(st, cp);
        pair.append(b, cp);
        wrap.append(pair);
      }
      foot.prepend(wrap);
    }
    if (foundOffline) {
      globalThis.wayonVocab?.syncNoticePreQuizChips?.(day);
      void globalThis.wayonVocab?.ensureNoticePreQuizCounts?.(day);
    }
  }

  // ---- reminders: exam already over goes to the bottom, collapsed -------------------
  function decorateChasing() {
    if (page.mode !== 'chasing') return;
    const list = $('#list'); if (!list) return;
    const findLiveChasing = () => {
      const stage = [...(list.children || [])].find(c => c.classList?.contains('ux-focus-stage') || c.classList?.contains('ux-active-grid'));
      return [
        ...(stage ? [...(stage.children || [])].filter(c => c.classList?.contains('item') && !c.classList?.contains('folded')) : []),
        ...$$(':scope > .item:not(.folded)', list)
      ];
    };
    const activeChasing = findLiveChasing();
    const past = activeChasing.filter(card => {
      const date = ($('.head .name', card)?.textContent.match(/考期[：:]\s*(\d{4}-\d{2}-\d{2})/) || [])[1];
      return date && date < page.today;
    });
    let box = $(':scope > .ux-past', list);
    if (past.length) {
      if (!box) { box = make('details', 'ux-past'); box.append(make('summary')); }
      for (const card of past) box.append(card);
      const stoppedShelf = $(':scope > .chasing-stopped', list);
      if (stoppedShelf) stoppedShelf.before(box); else list.append(box);
    } else if (box && !$('.item', box)) {
      box.remove(); box = null;
    }
    if (box) {
      const sum = $('summary', box);
      const next = '考期已过 · ' + $$('.item', box).length + ' 人';
      if (sum && sum.textContent !== next) sum.textContent = next;
    }
    const foldedChasing = (() => {
      const rail = [...(list.children || [])].find(c => c.classList?.contains('ux-folded-rail'));
      return [
        ...(rail ? [...(rail.children || [])].filter(c => c.classList?.contains('folded')) : []),
        ...$$(':scope > .item.folded', list)
      ];
    })();
    for (const folded of foldedChasing) {
      for (const node of folded.childNodes) {
        if (node.nodeType !== 3) continue;
        const next = node.textContent.replace(/^\d+\.\s*/, '');
        if (next !== node.textContent) node.textContent = next;
        break;
      }
    }
    for (const shelfCard of $$(':scope > .ux-past .item, :scope > .chasing-stopped .item', list)) {
      const name = $('.head .name', shelfCard), next = name?.textContent.replace(/^\d+\.\s*/, '');
      if (name && name.textContent !== next) name.textContent = next;
    }
    // Keep active chasing cards cleanly numbered 1..N without colliding with folded shelves.
    const liveChasing = findLiveChasing();
    liveChasing.forEach((card, i) => {
      const name = $('.head .name', card); if (!name) return;
      const text = (i + 1) + '. ' + name.textContent.replace(/^\d+\.\s*/, '');
      if (name.textContent !== text) name.textContent = text;
    });
  }

  // ---- the wordmark (owner request 2026-11-11): hand-drawn "Wayon" (capital W) in the style of the owner's leo mark.
  // The o is shared by both words. Tapping it turns "way…n" into "le…", the blob reshapes, the o stays put;
  // tapping the o again turns it back. Nothing hints at it, and every page load starts as wayon.
  const BLOB = {wayon: 'M400,110 C600,70 880,120 990,250 C1090,370 990,540 760,575 C540,610 330,540 300,380 C275,235 285,130 400,110 Z',
                leo: 'M520,80 C680,60 900,170 980,290 C1050,400 960,560 770,575 C590,590 470,520 450,380 C430,240 400,100 520,80 Z'};
  const MARK = '<svg class="ux-mark" viewBox="20 60 1180 560" role="img" aria-label="Wayon">'
    + '<path class="ux-mark-blob" fill="#D87756" d="' + BLOB.wayon + '"/>'
    + '<g fill="none" stroke="currentColor" stroke-width="42" stroke-linecap="round" stroke-linejoin="round">'
    + '<g class="ux-mark-wayon">'
    + '<path d="M45,438 C75,462 105,468 122,440 C138,410 124,240 116,150 C130,300 145,452 178,452 C210,452 222,320 232,240 C242,330 256,452 290,452 C325,452 345,300 348,160 C349,132 338,126 326,146"/>'
    + '<path d="M512,318 C495,292 458,286 432,304 C397,330 397,438 440,452 C480,464 506,412 514,330 C512,382 516,440 545,452 C566,460 585,440 600,410"/>'
    + '<path d="M600,410 C612,370 610,320 612,300 C618,380 625,450 660,452 C695,454 705,360 708,300 L700,520 C694,585 660,610 630,590 C600,570 625,520 690,480 C720,462 745,440 760,420"/>'
    + '<path d="M948,318 C955,360 955,420 950,452 C962,360 985,300 1025,300 C1060,300 1060,350 1058,400 C1056,440 1070,456 1095,450 C1120,444 1140,420 1160,395"/></g>'
    + '<g class="ux-mark-leo">'
    + '<path d="M330,430 C365,455 395,470 430,458 C480,440 505,360 520,260 C530,190 540,130 568,128 C598,126 596,190 585,240 C570,310 530,370 515,410 C500,450 520,470 552,462 C585,454 610,420 625,395"/>'
    + '<path d="M625,395 C640,350 660,290 690,290 C716,290 715,330 700,355 C685,380 655,405 640,415 C648,455 680,465 710,458 C735,452 752,440 766,420"/>'
    + '<path d="M948,318 C975,335 990,360 1000,380"/></g>'
    + '<path class="ux-mark-o" d="M845,300 C800,295 765,330 762,385 C760,435 790,458 822,455 C865,450 885,400 878,345 C873,315 858,300 845,300 Z M865,315 C890,300 925,300 948,318"/>'
    + '</g><circle class="ux-mark-hit" cx="835" cy="378" r="105" fill="transparent" aria-hidden="true"/></svg>';
  function brandMark() {
    const h = $('.app-brand .brand-title');
    if (!h || h.dataset.uxMark || h.textContent.trim() !== 'Wayon') return;
    h.dataset.uxMark = '1';
    if (!$('#ux-brand-style')) {
      const css = make('style'); css.id = 'ux-brand-style';
      css.textContent = '.app-brand .brand-title .ux-mark{display:block;height:1.12em;width:auto;max-width:100%;overflow:visible;color:var(--fg,#1e1e1e)}'
        + '.ux-mark .ux-mark-blob{transition:d .55s cubic-bezier(.32,.72,0,1)}'
        + '.ux-mark .ux-mark-wayon,.ux-mark .ux-mark-leo{transition:opacity .35s ease,transform .55s cubic-bezier(.32,.72,0,1)}'
        + '.ux-mark .ux-mark-leo{opacity:0;transform:translateX(60px)}'
        + '.ux-mark[data-leo] .ux-mark-wayon{opacity:0;transform:translateX(-60px)}'
        + '.ux-mark[data-leo] .ux-mark-leo{opacity:1;transform:none}'
        + '.ux-mark .ux-mark-hit{cursor:default;outline:none;-webkit-tap-highlight-color:transparent}'
        + '.ux-mark .ux-mark-hit:focus-visible{stroke:var(--wayon-ink,#18181B);stroke-width:6}'
        + '@media (prefers-reduced-motion:reduce){.ux-mark *{transition:none!important}}'
        + '@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .ux-mark{color:#f5f5f7}}'
        + ':root[data-theme="dark"] .ux-mark{color:#f5f5f7}';
      document.head.append(css);
    }
    h.innerHTML = MARK;   // fixed markup above, no data
    const svg = $('.ux-mark', h), blob = $('.ux-mark-blob', svg), hit = $('.ux-mark-hit', svg);
    const flip = () => {
      const leo = !svg.hasAttribute('data-leo');
      if (leo) svg.setAttribute('data-leo', ''); else svg.removeAttribute('data-leo');
      blob.setAttribute('d', leo ? BLOB.leo : BLOB.wayon); blob.style.d = 'path("' + (leo ? BLOB.leo : BLOB.wayon) + '")';
      svg.setAttribute('aria-label', leo ? 'leo' : 'Wayon');
    };
    hit.addEventListener('click', flip);
    hit.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
  }

  // ---- one page about one student --------------------------------------------------
  let dialog = null;
  async function admitChasingDetails(details, policy) {
    const activeFrom = '2026-10-25';
    const proofs = new Set(policy?.schema === 1 && policy.active_from === activeFrom && Array.isArray(policy.tokens)
      ? policy.tokens.filter(x => /^[a-f0-9]{64}$/.test(x)) : []);
    const out = [];
    for (const item of details || []) {
      const date = String(item.date || ''), id = String(item.id || '');
      const stamp = new Date(date + 'T00:00:00Z');
      let allowed = /^\d{4}-\d{2}-\d{2}$/.test(date) && id && Number.isFinite(stamp.getTime()) && stamp.toISOString().slice(0, 10) === date && date < activeFrom;
      if (!allowed && /^\d{4}-\d{2}-\d{2}$/.test(date) && id && proofs.size && globalThis.crypto?.subtle?.digest) {
        const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode('wayon-reminder-v1:' + date + ':' + id));
        allowed = proofs.has([...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, '0')).join(''));
      }
      if (allowed) out.push(item);
    }
    return out;
  }
  let studentTrigger = null;
  async function studentPage(raw) {
    const names = members(raw); if (!names.length) return;
    const data = page.data, mine = v => String(v || '').split(/[&＆/／、,，+＋·]|\s+and\s+/i).some(n => names.includes(shown(n)));
    dialog ||= (() => {
      const d = make('dialog');
      d.id = 'ux-student';
      d.setAttribute('closedby', 'any');
      d.setAttribute('aria-label', '学员概览');
      d.addEventListener('click', e => { if (e.target === d) d.close(); });
      d.addEventListener('close', () => {
        const target = studentTrigger;
        studentTrigger = null;
        if (target && target.isConnected !== false && typeof target.focus === 'function') {
          try { target.focus({preventScroll: true}); } catch { try { target.focus(); } catch {} }
        }
      });
      document.body.append(d);
      return d;
    })();
    const dayTaskVisible = (day, name, t, idx) => {
      if (day === page.cur && typeof taskVisible === 'function') return taskVisible(name, t, idx);
      const lbl = typeof t === 'string' ? t : t[0];
      if (lbl !== '课堂生词抽背') return true;
      const sessions = (data._sess?.[day] || []).filter(s => String(s[0] || '').split(/[&＆/／、,，+＋·]|\s+and\s+/i).some(n => shown(n) === shown(name) || clean(n) === clean(name)));
      return !sessions.length || sessions.some(s => s[4] !== '线上');
    };
    const days = Object.keys(data).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort();
    const tasks = [];
    for (const day of days) {
      for (const row of data[day] || []) {
        if (!mine(row[0])) continue;
        let marks = {};
        try {
          marks = (day === page.cur && typeof st !== 'undefined' && st?.[row[0]])
            ? st[row[0]]
            : ((JSON.parse(localStorage.getItem('wayon-done-' + day) || '{}') || {})[row[0]] || {});
        } catch {}
        const rawBase = data?._task_base?.[day]?.[row[0]];
        const hasTaskBase = Array.isArray(rawBase) && rawBase.every(t => typeof t === 'string');
        const baseTexts = hasTaskBase ? rawBase : (row[3] || []).map(t => typeof t === 'string' ? t : t[0]);
        const hasTd = globalThis.wayonTaskDiffTools?.normalizeTaskDiff ? Boolean(globalThis.wayonTaskDiffTools.normalizeTaskDiff(marks.td)) : Boolean(marks.td);
        const own = (hasTd || Array.isArray(marks.tk)) && typeof globalThis.wayonResolveTasks === 'function'
          ? globalThis.wayonResolveTasks(baseTexts, marks).map(t => [t, '', ''])
          : (Array.isArray(marks.tk) ? marks.tk.map(t => [t, '', '']) : (hasTaskBase ? rawBase.map(t => [t, '', '']) : (row[3] || [])));
        own.forEach((t, i) => {
          if (!dayTaskVisible(day, row[0], t, i)) return;
          const mark = (marks.m || {})[i] ?? t[1];
          tasks.push([(day === page.today ? '今天 ' : md(day) + ' ') + (typeof t === 'string' ? t : t[0]), mark === 'ok' ? '✅ 完成' : mark === 'no' ? '❌ 未完成' : day > page.today ? '' : '未标', mark === 'ok' ? 'ok' : mark === 'no' ? 'bad' : '']);
        });
      }
      if (typeof study !== 'undefined' && typeof study.cards === 'function') {
        for (const card of study.cards(day)) {
          if (!mine(card.studentName)) continue;
          for (const t of card.tasks || []) {
            tasks.push([(day === page.today ? '今天 ' : md(day) + ' ') + '（自习）' + t.text, t.mark === 'ok' ? '✅ 完成' : t.mark === 'no' ? '❌ 未完成' : day > page.today ? '' : '未标', t.mark === 'ok' ? 'ok' : t.mark === 'no' ? 'bad' : '']);
          }
        }
      }
    }
    const system = [];
    for (const day of days) for (const line of assignLines(names, day))
      system.push([(day === page.today ? '今天 ' : md(day) + ' ') + line.text + (line.details.length ? '（' + line.details.join('；') + '）' : ''), STATE[line.key][0], STATE[line.key][1]]);
    const owed = [];
    const mergedChasing = typeof chasingRows === 'function' ? chasingRows(page.chasing || []) : (page.chasing || []);
    for (const row of mergedChasing) {
      if (!mine(row.name) && !(row.chasing_aliases || []).some(mine)) continue;
      const stopped = typeof chasingStopIds === 'function' ? chasingStopIds(row) : (row.stopped_ids || []).map(String);
      const done = typeof chasingDoneIds === 'function' ? chasingDoneIds(row) : (row.teacher_completed_ids || []).map(String);
      const rawDetails = (row.uncompleted_details || []).filter(d => !stopped.includes(String(d.id)) && !done.includes(String(d.id)));
      const admitted = await admitChasingDetails(rawDetails, data._reminder_admission);
      const items = typeof chasingDisplayItems === 'function' ? chasingDisplayItems(admitted) : admitted;
      for (const d of items) owed.push([d.title || '', (d.date || row.prev_date || '') + ' 布置', '']);
    }
    const lessons = [];
    for (const day of Object.keys(data._sess || {}).sort()) for (const s of data._sess[day] || [])
      if (mine(s[0])) lessons.push([(day === page.today ? '今天' : day === page.tomorrow ? '明天' : md(day)) + ' ' + s[1] + ' · ' + (s[2] || '') + (s[3] ? ' · ' + s[3] : ''), s[4] || '', '']);
    dialog.replaceChildren();
    const head = make('div', 'ux-st-head'), close = make('button', 'wayon-icon-btn ux-st-close');
    close.type = 'button'; close.setAttribute('aria-label', '关闭'); close.setAttribute('data-tip', '关闭');
    close.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    close.onclick = () => dialog.close();
    head.append(make('h2', '', names.join(' & ')), close);
    const body = make('div', 'ux-st-body');
    const section = (title, rows, empty) => {
      body.append(make('h3', '', title));
      if (!rows.length) { body.append(make('div', 'ux-st-empty', empty)); return; }
      for (const [main, side, kind] of rows) { const r = make('div', 'ux-st-row'); r.append(make('span', '', main)); if (side) { const e = make(kind ? 'em' : 'small', '', side); if (kind) e.dataset.kind = kind; r.append(e); } body.append(r); }
    };
    section('任务与完成情况', tasks, '暂无任务');
    section('系统作业布置', system, '暂无作业');
    section('欠交作业', owed, '暂无欠交');
    section('近期课程', lessons.reverse(), '暂无课程');
    dialog.append(head, body);
    if (!dialog.open) {
      const ae = document.activeElement;
      studentTrigger = ae && ae !== document.body && typeof ae.focus === 'function' ? ae : null;
      dialog.showModal();
    }
  }
  document.addEventListener('click', event => {
    const name = event.target.closest?.('#list .item .head .name');
    if (name && !event.target.closest('button,a,input,textarea,summary')) { void studentPage(name.textContent).catch(e => console.warn('ux studentPage:', e)); return; }
  });
  // ---- Double-click right completed rail to undo back to pending across all 5 views ----
  let undoToastTimer = 0, pendingRailClick = null, lastUndoAt = 0;
  function showUndoToast(text) {
    if (!document.body) return;
    let toast = $('.ux-undo-toast');
    if (!toast) { toast = make('div', 'ux-undo-toast'); toast.setAttribute('role', 'status'); document.body.append(toast); }
    toast.textContent = text;
    toast.classList.add('show');
    clearTimeout(undoToastTimer);
    undoToastTimer = setTimeout(() => toast.classList.remove('show'), 1800);
  }
  function matchDisplayName(raw, target) {
    const a = cleanCardDisplayName(raw), b = cleanCardDisplayName(target);
    return Boolean(a && b) && (a === b || clean(a) === clean(b));
  }
  function undoCompletedEntry(mode, el) {
    if (!el || Date.now() - lastUndoAt < 350) return false;
    lastUndoAt = Date.now();
    const key = el.dataset?.uxKey || '';
    const ariaRaw = el.getAttribute?.('aria-label') || '';
    const isStudy = el.classList?.contains('study-folded') || key.endsWith('|study') || /·\s*自习/.test(ariaRaw);
    const isOnline = el.classList?.contains('online-folded') || el.classList?.contains('is-online') || key.endsWith('|online') || Boolean($('.ux-fp-tag.is-online', el)) || /·\s*线上/.test(ariaRaw);
    const rawLabel = el.classList?.contains('qgroup')
      ? ($('.vq-student-name', el)?.textContent || $('.qhead', el)?.textContent || '')
      : (el.dataset?.uxChasingName || $('.ux-fp-name', el)?.textContent || el.getAttribute?.('aria-label') || el.textContent || '');
    const displayName = cleanCardDisplayName(rawLabel);
    if (!displayName) return false;
    const scope = focusScope();
    let undone = false;
    try {
      if (mode === 'plan') {
        const day = page.cur || page.today;
        if (isOnline && typeof globalThis.wayonOnlineUndo === 'function') {
          undone = Boolean(globalThis.wayonOnlineUndo(day, displayName, matchDisplayName, 'plan'));
        } else if (isStudy && typeof study !== 'undefined' && typeof study.cards === 'function' && typeof StudyTasks !== 'undefined') {
          const card = study.cards(day).find(c => matchDisplayName(c.studentName, displayName));
          if (card) {
            study.open?.delete?.(day + ':' + card.id + ':plan');
            study.commit(day, f => { delete f[StudyTasks.key('study-copy', card.id, 'plan')]; });
            undone = true;
          }
        } else {
          const rows = planRowsFor(day);
          const p = rows.find(row => matchDisplayName(row[0], displayName));
          if (p && typeof ps !== 'undefined') {
            const meta = p[5], cardKey = (meta && meta.isGroup) ? meta.key : p[0];
            if (typeof clearPlanCopy === 'function') {
              const body = typeof ptext === 'function' ? ptext(p) : '';
              clearPlanCopy(cardKey, typeof planFinalText === 'function' ? planFinalText(body) : body, meta, p[6]);
            } else {
              delete ps[cardKey];
              if (meta?.isGroup) for (const mName of meta.members || []) delete ps[mName];
            }
            if (typeof openCards !== 'undefined') openCards.delete('plan:' + day + ':' + cardKey);
            if (typeof psave === 'function') psave();
            undone = true;
          }
        }
      } else if (mode === 'done') {
        const day = page.cur || page.today;
        if (isOnline && typeof globalThis.wayonOnlineUndo === 'function') {
          undone = Boolean(globalThis.wayonOnlineUndo(day, displayName, matchDisplayName, 'done'));
        } else if (isStudy && typeof study !== 'undefined' && typeof study.cards === 'function' && typeof StudyTasks !== 'undefined') {
          const card = study.cards(day).find(c => matchDisplayName(c.studentName, displayName));
          if (card) {
            study.open?.delete?.(day + ':' + card.id + ':done');
            study.commit(day, f => { delete f[StudyTasks.key('study-copy', card.id, 'done')]; });
            undone = true;
          }
        } else {
          const rows = page.data[day] || [];
          const row = rows.find(r => matchDisplayName(r[0], displayName));
          if (row && typeof get === 'function') {
            get(row[0]).c = '';
            if (typeof openCards !== 'undefined') openCards.delete('done:' + day + ':' + row[0]);
            if (typeof save === 'function') save();
            undone = true;
          }
        }
      } else if (mode === 'chasing') {
        const rows = typeof chasingRows === 'function' ? chasingRows(page.chasing || []) : (page.chasing || []);
        const row = rows.find(r => matchDisplayName(r.name, displayName) || (r.chasing_aliases || []).some(a => matchDisplayName(a, displayName)));
        if (row && typeof ch !== 'undefined') {
          const keys = [row.name, ...(row.chasing_aliases || [])];
          let hadToday = false;
          for (const k of keys) if (Object.hasOwn(ch, k)) { delete ch[k]; hadToday = true; }
          if (typeof openCards !== 'undefined') openCards.delete('chasing:' + page.today + ':' + row.name);
          if (hadToday && typeof chsave === 'function') { chsave(); undone = true; }
        }
      } else if (mode === 'notice') {
        const nDay = noticeDay() || page.tomorrow;
        const rows = (typeof NOTICE !== 'undefined' ? NOTICE[nDay] : page.data._notice?.[nDay]) || [];
        const row = rows.find(r => matchDisplayName(r[0], displayName));
        if (row && typeof nc !== 'undefined' && typeof noticeKey === 'function') {
          delete nc[noticeKey(row)];
          if (typeof openCards !== 'undefined') openCards.delete('notice:' + nDay + ':' + row[0]);
          if (typeof nsave === 'function') nsave();
          undone = true;
        }
      } else if (mode === 'quiz') {
        const day = page.cur || page.today;
        const rows = typeof quizRows === 'function' ? quizRows(page.data[day] || []) : [];
        let touched = false;
        for (const r of rows) {
          if (!matchDisplayName(r[0], displayName)) continue;
          if (typeof qget === 'function' && typeof qk === 'function') {
            const rec = qget(qk(r));
            rec.pre = false; rec.post = false;
            touched = true;
          }
        }
        if (touched && typeof qsave === 'function') qsave();
        const wasFolded = Boolean(el.classList?.contains('vq-collapsed'));
        const foldBtn = $('.vq-fold', el);
        if (wasFolded && foldBtn && typeof foldBtn.click === 'function') {
          foldBtn.dataset.uxReplayClick = '1';
          foldBtn.click();
        }
        undone = touched || wasFolded;
      }
    } catch (e) { console.warn('ux undo:', e); }
    if (undone) {
      if (FOCUS_MODES.has(mode) && key) {
        focusSelected.set(scope, key);
        focusNavIntent = {scope, key, dir: 'right', ts: Date.now()};
      }
      if (!((mode === 'plan' || mode === 'done') && isStudy)) {
        try { page.render(); } catch {}
      }
      setTimeout(schedule, 0);
      showUndoToast('已撤回「' + displayName + '」到未完成');
    } else if (mode === 'chasing') {
      showUndoToast('「' + displayName + '」为前两日已催记录，可单击展开查看');
    }
    return undone;
  }

  // Capture phase so vocab.js fold.onclick (which calls stopPropagation) still triggers right-rail sync,
  // right-rail items cleanly distinguish single-click (expand) vs double-click (undo to pending),
  // and three-column focus views capture copy-to-right flyout before render().
  const RAIL_HIT_SEL = '#list .ux-folded-rail > .item.folded, #list .ux-folded-rail > .ux-rail-open, #list .ux-quiz-rail > .qgroup.vq-collapsed';
  document.addEventListener('click', event => {
    const railHit = event.target.closest?.(RAIL_HIT_SEL);
    if (railHit) {
      if (railHit.dataset?.uxReplayClick === '1' || event.target.closest?.('[data-ux-replay-click="1"]')) {
        delete railHit.dataset.uxReplayClick;
        if (railHit.classList?.contains('qgroup')) setTimeout(schedule, 0);
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      const hitId = railHit.dataset?.uxKey || railHit.getAttribute?.('aria-label') || $('.vq-student-name', railHit)?.textContent || railHit.textContent || '';
      if ((pendingRailClick && pendingRailClick.id === hitId && Date.now() - pendingRailClick.ts < 380) || event.detail >= 2) {
        if (pendingRailClick) { clearTimeout(pendingRailClick.timer); pendingRailClick = null; }
        undoCompletedEntry(page.mode, railHit);
        return;
      }
      if (pendingRailClick) { clearTimeout(pendingRailClick.timer); pendingRailClick = null; }
      const snapEl = railHit, snapMode = page.mode;
      pendingRailClick = {
        id: hitId,
        ts: Date.now(),
        timer: setTimeout(() => {
          pendingRailClick = null;
          if (!snapEl.isConnected && snapEl.parentElement == null) return;
          if (snapMode === 'quiz' && snapEl.classList?.contains('qgroup')) {
            const unfoldBtn = $('.vq-fold', snapEl) || $('.qhead', snapEl) || snapEl;
            if (unfoldBtn.dataset) unfoldBtn.dataset.uxReplayClick = '1';
            if (snapEl.dataset) snapEl.dataset.uxReplayClick = '1';
            if (typeof unfoldBtn.click === 'function') unfoldBtn.click();
            setTimeout(schedule, 0);
            return;
          }
          if (FOCUS_MODES.has(snapMode) && snapEl.classList?.contains('folded') && snapEl.dataset?.uxKey) {
            const scope = focusScope();
            focusSelected.set(scope, snapEl.dataset.uxKey);
            focusNavIntent = {scope, key: snapEl.dataset.uxKey, dir: 'right', ts: Date.now()};
          }
          if (!isDesktopFocus() && snapEl.classList?.contains('folded')) {
            pendingMobileScrollKey = {scope: focusScope(), key: snapEl.dataset?.uxKey || cardBaseIdentity(snapEl), ts: Date.now()};
          }
          if (snapEl.dataset) snapEl.dataset.uxReplayClick = '1';
          if (typeof snapEl.click === 'function') snapEl.click();
          else snapEl.onclick?.();
        }, 220)
      };
      return;
    }
    if (event.target.closest?.('#list .quiz .vq-fold, #list .quiz .qgroup.vq-collapsed')) { setTimeout(() => { readCount('quiz'); decorateNav(); schedule(); }, 0); }
    if (!FOCUS_MODES.has(page.mode)) return;
    const copyBtn = event.target.closest?.('#list .ux-focus-stage .item:not(.folded) button.copy');
    if (copyBtn) {
      const card = copyBtn.closest?.('.item');
      if (card && !card.classList?.contains('copied') && card.dataset?.uxKey) {
        const list = $('#list');
        const pendingRail = list ? [...(list.children || [])].find(c => c.classList?.contains('ux-pending-rail')) : null;
        const keys = pendingRail ? [...(pendingRail.children || [])].filter(c => c.classList?.contains('ux-roster-btn')).map(b => b.dataset?.uxKey).filter(Boolean) : [];
        const idx = keys.indexOf(card.dataset.uxKey);
        const nextKey = idx >= 0 ? (keys[idx + 1] || keys[idx - 1] || '') : '';
        pendingCopyFly = {scope: focusScope(), copiedKey: card.dataset.uxKey, nextKey, ts: Date.now()};
        if (isDesktopFocus() && !prefersReducedMotion()) {
          clearAnimClasses(card);
          card.classList.add('ux-anim-fly-out');
          setTimeout(() => card.classList?.remove('ux-anim-fly-out'), 600);
        }
      }
    }
  }, true);
  document.addEventListener('dblclick', event => {
    const railHit = event.target.closest?.(RAIL_HIT_SEL);
    if (!railHit) return;
    if (pendingRailClick) { clearTimeout(pendingRailClick.timer); pendingRailClick = null; }
    event.preventDefault();
    event.stopImmediatePropagation();
    undoCompletedEntry(page.mode, railHit);
  }, true);
  let openCmdkPalette = null;
  let shortcutsDialog = null, shortcutsTrigger = null;
  function toggleShortcutsModal() {
    if (typeof document === 'undefined') return;
    if (shortcutsDialog && shortcutsDialog.open) { shortcutsDialog.close(); return; }
    const otherOpen = $('dialog[open]');
    if (otherOpen && otherOpen !== shortcutsDialog) return;
    if (!shortcutsDialog || shortcutsDialog.isConnected === false) {
      const d = make('dialog');
      d.id = 'ux-shortcuts';
      d.setAttribute('closedby', 'any');
      d.setAttribute('aria-label', '快捷键速查');
      const head = make('div', 'ux-sc-head');
      const closeBtn = make('button', 'ux-sc-close', '×');
      closeBtn.type = 'button';
      closeBtn.setAttribute('aria-label', '关闭');
      closeBtn.onclick = () => d.close();
      head.append(make('h2', '', '快捷键速查'), closeBtn);
      const body = make('div', 'ux-sc-body');
      const addSec = (title, rows) => {
        const sec = make('section', 'ux-sc-sec');
        sec.append(make('h3', '', title));
        for (const [desc, keys] of rows) {
          const row = make('div', 'ux-sc-row');
          const kWrap = make('span', 'ux-sc-keys');
          keys.forEach((k, i) => {
            if (i > 0) kWrap.append(' / ');
            kWrap.append(make('kbd', '', k));
          });
          row.append(make('span', '', desc), kWrap);
          sec.append(row);
        }
        body.append(sec);
      };
      addSec('视图与快速跳转', [
        ['切换到「今日安排」', ['1']],
        ['切换到「完成记录」', ['2']],
        ['切换到「待催作业」', ['3']],
        ['快速搜索页面或学员', ['/', '⌘K']],
        ['打开 / 关闭快捷键速查', ['?']]
      ]);
      addSec('极速批处理', [
        ['切换下一位 / 上一位学员', ['J / K', '↓ / ↑']],
        ['复制当前卡片并自动跳下一位', ['C']],
        ['撤回右侧已复制学员', ['双击姓名']],
        ['关闭当前弹窗', ['Esc']]
      ]);
      d.append(head, body);
      d.addEventListener('click', e => { if (e.target === d) d.close(); });
      d.addEventListener('close', () => {
        const target = shortcutsTrigger;
        shortcutsTrigger = null;
        if (target && target.isConnected !== false && typeof target.focus === 'function') {
          try { target.focus({preventScroll: true}); } catch { try { target.focus(); } catch {} }
        }
      });
      document.body?.append?.(d);
      shortcutsDialog = d;
    }
    const ae = document.activeElement;
    shortcutsTrigger = ae && ae !== document.body && typeof ae.focus === 'function' ? ae : null;
    if (typeof shortcutsDialog.showModal === 'function') shortcutsDialog.showModal();
    else shortcutsDialog.setAttribute?.('open', '');
  }
  // Global keyboard workflow: 1/2/3 tabs, j/k/Up/Down stepping, c copy-and-advance, / search, ? help, Esc sync dismiss.
  document.addEventListener('keydown', event => {
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === 'Escape') {
      const notice = $('.wayon-sync-notice');
      if (notice && !notice.hidden && notice.dataset?.uxDismissed !== '1') {
        if (notice.dataset) notice.dataset.uxDismissed = '1';
        for (const bd of $$('.ux-sync-backdrop')) { bd.hidden = true; bd.remove?.(); }
        return;
      }
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const active = document.activeElement;
    if (active && (/^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName) || active.isContentEditable)) return;
    const k = String(event.key || '');
    const kl = k.toLowerCase();
    if (k === '?') {
      const other = $('dialog[open], .vx-overlay');
      if (other && other !== shortcutsDialog) return;
      event.preventDefault();
      toggleShortcutsModal();
      return;
    }
    if ($('dialog[open], .vx-overlay') || document.body.dataset.airconOpen || document.body.dataset.memoOpen
        || document.body.dataset.feedbackOpen || document.body.dataset.libraryOpen || document.body.dataset.mocksOpen || document.body.dataset.ledgerOpen) return;
    if (k === '/' && !event.shiftKey) {
      event.preventDefault();
      if (typeof openCmdkPalette === 'function') openCmdkPalette();
      return;
    }
    if ((k === '1' || k === '2' || k === '3') && !event.shiftKey) {
      const tabId = k === '1' ? 'tab-plan' : k === '2' ? 'tab-done' : 'tab-chasing';
      const tabBtn = document.getElementById(tabId);
      if (tabBtn) {
        event.preventDefault();
        if (page.mode !== 'plan' && page.mode !== 'done' && page.mode !== 'chasing') $('#nav-today')?.click?.();
        tabBtn.click();
      }
      return;
    }
    if (!FOCUS_MODES.has(page.mode) || !isDesktopFocus()) return;
    if (kl === 'c' && !event.shiftKey) {
      const list = $('#list');
      const stage = list ? [...(list.children || [])].find(c => c.classList?.contains('ux-focus-stage')) : null;
      const card = stage ? [...(stage.children || [])].find(c => c.classList?.contains('item') && !c.classList?.contains('folded') && c.getAttribute?.('data-ux-stage-hidden') !== '1') : null;
      const copyBtn = card ? ($('.ux-card-foot button.copy', card) || $('.head button.copy', card)) : null;
      if (copyBtn && !copyBtn.disabled) {
        event.preventDefault();
        const curName = cleanCardDisplayName($('.head .name', card)?.textContent || '');
        const pendingRail = list ? [...(list.children || [])].find(c => c.classList?.contains('ux-pending-rail')) : null;
        const btns = pendingRail ? [...(pendingRail.children || [])].filter(b => b.classList?.contains('ux-roster-btn')) : [];
        const idx = btns.findIndex(b => b.dataset?.uxKey === card.dataset?.uxKey);
        const nextBtn = idx >= 0 ? (btns[idx + 1] || btns[idx - 1] || null) : null;
        const nextName = nextBtn ? (nextBtn.dataset?.uxFullName || $('.ux-roster-name', nextBtn)?.textContent || '') : '';
        copyBtn.click();
        if (curName) {
          showUndoToast(nextName ? '已复制「' + curName + '」 → 下一位 ' + nextName : '已复制「' + curName + '」');
        }
      }
      return;
    }
    const isNext = k === 'ArrowDown' || (kl === 'j' && !event.shiftKey);
    const isPrev = k === 'ArrowUp' || (kl === 'k' && !event.shiftKey);
    if (!isNext && !isPrev) return;
    const list = $('#list'); if (!list?.classList?.contains('ux-focus-layout')) return;
    const pendingRail = [...(list.children || [])].find(c => c.classList?.contains('ux-pending-rail'));
    const btns = pendingRail ? [...(pendingRail.children || [])].filter(c => c.classList?.contains('ux-roster-btn')) : [];
    if (btns.length < 2) return;
    const curKey = focusSelected.get(focusScope());
    const idx = btns.findIndex(b => b.dataset?.uxKey === curKey);
    const nextIdx = isNext
      ? (idx < 0 ? 0 : Math.min(btns.length - 1, idx + 1))
      : (idx < 0 ? 0 : Math.max(0, idx - 1));
    if (nextIdx !== idx && btns[nextIdx]?.dataset?.uxKey) {
      event.preventDefault();
      selectFocusCard(btns[nextIdx].dataset.uxKey, 'instant');
      btns[nextIdx].scrollIntoView?.({block: 'nearest'});
    }
  });
  // A task delete sits right beside the completion mark: ask first.
  document.addEventListener('click', event => {
    const del = event.target.closest?.('#list .del-btn');
    if (!del || del.dataset.uxConfirmed) return;
    const text = del.closest('.task')?.querySelector('textarea,.txt')?.value || '这项任务';
    if (!globalThis.confirm('删除「' + String(text).slice(0, 40) + '」？\n删除后今天的清单里不再显示这一项。')) { event.preventDefault(); event.stopImmediatePropagation(); }
  }, true);

  // ---- a group the user opened stays open across redraws --------------------------------
  // The page rebuilds its list on every change (a mark, a cloud update, a recount), which closed any
  // <details> the user had opened. Remember those by view, day, card and heading; re-open after a redraw.
  let lastUser = 0;
  let lastNoteDisclosure = null;
  const TASK_NOTE_PLACEHOLDER = '添加任务描述 / 备注…';
  const userOpened = new Set();
  const cardName = el => { const card = el.closest('.item'); return card ? ($('.head .name', card)?.textContent || '') : ''; };
  const taskTag = el => {
    const row = el.closest?.('.task');
    if (!row) return '';
    const txt = $('.txt, textarea, .study-task-text', row);
    const label = String(txt?.value ?? txt?.textContent ?? '').trim().slice(0, 32);
    const siblings = row.parentElement ? [...row.parentElement.children] : [];
    const idx = siblings.indexOf(row);
    return label ? `${idx}:${label}` : String(idx);
  };
  const detailKey = el => [page.mode, page.cur, el.className, cardName(el), taskTag(el),
    ($(':scope > summary', el)?.textContent || '').replace(/[0-9]+/g, '').trim().slice(0, 24)].join('|').replace(/^([^|]*\|[^|]*\|[^|]*\|)[0-9]+\.\s*/, '$1');
  const syncDetailsIntent = el => {
    if (!el || el.tagName !== 'DETAILS' || !el.closest?.('#list')) return;
    lastUser = Date.now();
    const key = detailKey(el);
    // Capture runs before the browser toggles `open`: if currently open, user is collapsing it.
    if (el.open) {
      userOpened.delete(key);
      if (lastNoteDisclosure?.el === el) lastNoteDisclosure = null;
    } else {
      userOpened.add(key);
      if (el.classList?.contains('note-disclosure') && el.closest?.('.task')) {
        lastNoteDisclosure = {el, ts: lastUser};
      }
    }
  };
  document.addEventListener('click', event => {
    const sum = event.target?.closest?.('#list details > summary');
    if (sum?.parentElement) syncDetailsIntent(sum.parentElement);
  }, true);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const sum = event.target?.closest?.('#list details > summary');
    if (sum?.parentElement) syncDetailsIntent(sum.parentElement);
  }, true);
  document.addEventListener('toggle', event => {
    const el = event.target;
    if (!(el instanceof HTMLDetailsElement) || !el.closest('#list') || Date.now() - lastUser > 800) return;   // only the user's own click
    if (el.open) {
      userOpened.add(detailKey(el));
      if (el.classList?.contains('note-disclosure') && el.closest?.('.task')
          && lastNoteDisclosure?.el === el && Date.now() - lastNoteDisclosure.ts <= 800) {
        lastNoteDisclosure = null;
        const noteInput = el.querySelector?.('input.note');
        if (noteInput) {
          if (noteInput.placeholder !== TASK_NOTE_PLACEHOLDER) noteInput.placeholder = TASK_NOTE_PLACEHOLDER;
          if (!String(noteInput.value || '').trim()) {
            const doFocus = () => { try { noteInput.focus({preventScroll: true}); } catch { try { noteInput.focus(); } catch {} } };
            if (typeof requestAnimationFrame === 'function') requestAnimationFrame(doFocus); else doFocus();
          }
        }
      }
    } else {
      userOpened.delete(detailKey(el));
    }
  }, true);
  function reopen() {
    if (!userOpened.size) return;
    for (const el of $$('#list details')) if (!el.open && userOpened.has(detailKey(el))) el.open = true;
  }
  function decorateTaskNotes() {
    for (const tx of $$('#list .task textarea.txt[title]')) {
      tx.removeAttribute('title');
      if (tx.title) tx.title = '';
    }
    if (page.mode !== 'done') return;
    for (const input of $$('#list .task .note-disclosure input.note')) {
      if (input.placeholder !== TASK_NOTE_PLACEHOLDER) input.placeholder = TASK_NOTE_PLACEHOLDER;
    }
  }

  function decorateTopBarPanel() {
    const homeBtn = $('#days .home-btn');
    if (homeBtn) {
      const tip = page.mode === 'notice' ? '点击回到明天' : '点击回到今天';
      if (homeBtn.title !== tip && !homeBtn.dataset?.wayonSavedTitle) homeBtn.title = tip;
      if (homeBtn.getAttribute?.('data-tip') !== tip) homeBtn.setAttribute?.('data-tip', tip);
    }
    const topBar = $('.workspace-top-bar');
    let wrap = topBar?.parentElement?.classList?.contains('ux-topbar-panel') ? topBar.parentElement : null;
    if (topBar && !wrap && typeof topBar.before === 'function') {
      const subBar = $('.workspace-sub-bar');
      wrap = make('div', 'ux-topbar-panel');
      topBar.before(wrap);
      wrap.append(topBar);
      if (subBar) wrap.append(subBar);
    }
    if (!wrap) return;
    if (!$('.ux-topbar-spacer', wrap)) {
      const spacer = make('span', 'ux-topbar-spacer');
      spacer.setAttribute('aria-hidden', 'true');
      wrap.append(spacer);
    }
    // Tightly size <select id="day-picker"> / #aircon-day-picker to the currently selected option text (so hidden "选择其他日期…" option never bloats Safari/Chrome box width)
    const fitCompactSelect = sel => {
      if (!sel || sel.tagName !== 'SELECT') return;
      const opt = sel.options?.[sel.selectedIndex] || sel.options?.[0];
      const label = String(opt?.textContent || '').trim();
      if (!label) return;
      let textW = 0;
      for (const ch of label) textW += ch.charCodeAt(0) > 255 ? 13.5 : 7.6;
      const hasHome = sel.id === 'day-picker' && Boolean($('#days > .home-btn:not([hidden])'));
      const padW = (hasHome ? 33 : 11) + 23 + 8;
      const w = Math.max(82, Math.min(168, Math.ceil(textW + padW)));
      const target = w + 'px';
      if (sel.style.width !== target) sel.style.setProperty('width', target, 'important');
      if (!sel.dataset?.uxAutoFitBound) {
        if (sel.dataset) sel.dataset.uxAutoFitBound = '1';
        sel.addEventListener?.('change', () => fitCompactSelect(sel));
      }
    };
    fitCompactSelect($('#day-picker', wrap));
    fitCompactSelect($('#aircon-day-picker'));
    // Word Ribbon right-aligned circular Search (⌘K) icon button
    if (!$('#ux-cmdk-btn', wrap)) {
      const cmdkBtn = make('button', 'ux-cmdk-btn');
      cmdkBtn.id = 'ux-cmdk-btn';
      cmdkBtn.type = 'button';
      cmdkBtn.title = '快速搜索 (⌘K)';
      cmdkBtn.setAttribute('aria-label', '快速搜索');
      cmdkBtn.setAttribute('data-tip', '快速搜索 (⌘K)');
      cmdkBtn.innerHTML = '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.3" fill="currentColor" fill-opacity=".10" stroke="currentColor" stroke-width="1.6"/><path d="M13 13l4 4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
      cmdkBtn.onclick = () => {
        if (typeof openCmdkPalette === 'function') openCmdkPalette();
        else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true, cancelable: true }));
      };
      wrap.append(cmdkBtn);
    }
    const studyAdd = $('#study-add', wrap);
    if (studyAdd) {
      if (studyAdd.getAttribute?.('data-tip') !== '新增自习任务') studyAdd.setAttribute?.('data-tip', '新增自习任务');
      if (studyAdd.getAttribute?.('aria-label') !== '新增自习任务') studyAdd.setAttribute?.('aria-label', '新增自习任务');
      if (studyAdd.title !== '新增自习任务' && !studyAdd.dataset?.wayonSavedTitle) studyAdd.title = '新增自习任务';
    }
    // Align #study-add's SVG stroke-width attribute with .ux-quiz-add & .fb-manual-add (1.9)
    const studySvg = $('#study-add svg', wrap);
    if (studySvg && studySvg.getAttribute('stroke-width') !== '1.9') {
      studySvg.setAttribute('stroke-width', '1.9');
    }
    // Quiz view: mirror "+ 添加学生" right into the top white toolbar next to #subtabs (same slot as "+")
    const srcQuizAdd = page.mode === 'quiz' ? $('#list #vq-add-student') : null;
    let proxy = $('.ux-quiz-add', wrap);
    if (srcQuizAdd) {
      if (!proxy) {
        proxy = make('button', 'ux-quiz-add');
        proxy.type = 'button';
        proxy.title = '添加抽背学生';
        proxy.setAttribute('aria-label', '添加抽背学生');
        proxy.setAttribute('data-tip', '添加抽背学生');
        proxy.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14 M5 12h14"/></svg>';
        proxy.onclick = () => { $('#list #vq-add-student')?.click(); };
        wrap.append(proxy);
      }
      if (proxy.hidden) proxy.hidden = false;
    } else if (proxy && !proxy.hidden) {
      proxy.hidden = true;
    }
    // Collapse #workflow-tools in notice mode whenever no child control is visible (Bug #4 guard)
    const wfTools = $('#workflow-tools', wrap);
    if (wfTools) {
      const syncWfEmpty = () => {
        if (page.mode === 'notice') {
          const hasVisible = [...(wfTools.children || [])].some(el => {
            if (!el || el.hidden || el.getAttribute?.('aria-hidden') === 'true') return false;
            const inlineDisplay = String(el.style?.display || '').trim().toLowerCase();
            if (inlineDisplay === 'none') return false;
            if (el.id === 'workflow-checks' && !el.hasAttribute?.('open')) return false;
            if (el.id === 'workflow-guide-open' || el.id === 'completion-refresh' || el.id === 'targeted-deploy-open') return false;
            try {
              if (typeof getComputedStyle === 'function') {
                const cs = getComputedStyle(el);
                if (cs.display === 'none' || cs.visibility === 'hidden') return false;
              }
            } catch {}
            return true;
          });
          if (!hasVisible) {
            if (wfTools.getAttribute?.('data-ux-empty') !== '1') wfTools.setAttribute?.('data-ux-empty', '1');
          } else if (wfTools.hasAttribute?.('data-ux-empty')) {
            wfTools.removeAttribute?.('data-ux-empty');
          }
        } else if (wfTools.hasAttribute?.('data-ux-empty')) {
          wfTools.removeAttribute?.('data-ux-empty');
        }
      };
      syncWfEmpty();
      if (typeof MutationObserver === 'function' && !wfTools.dataset?.uxWfObs) {
        if (wfTools.dataset) wfTools.dataset.uxWfObs = '1';
        new MutationObserver(syncWfEmpty).observe(wfTools, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['hidden', 'style', 'class', 'open'],
        });
      }
    }
  }
  // ---- sync notice popup: present unauthenticated cloud notice as a dismissible modal popup ----
  function decorateSyncPopup() {
    const hideSyncBackdrops = () => {
      for (const bd of $$('.ux-sync-backdrop')) {
        bd.hidden = true;
        bd.remove?.();
      }
    };
    const notice = $('.wayon-sync-notice');
    if (!notice) { hideSyncBackdrops(); return; }
    const dismiss = () => {
      const liveNotice = $('.wayon-sync-notice') || notice;
      if (liveNotice?.dataset) liveNotice.dataset.uxDismissed = '1';
      hideSyncBackdrops();
    };
    if (notice.dataset?.uxModal !== '1') {
      if (notice.dataset) notice.dataset.uxModal = '1';
      const head = make('div', 'ux-sync-head');
      const titleWrap = make('div', 'ux-sync-title-wrap');
      const dot = [...(notice.children || [])].find(c => c.classList?.contains('wayon-sync-dot'));
      if (dot) titleWrap.append(dot);
      titleWrap.append(make('span', 'ux-sync-title', '尚未连接云端同步'));
      const closeBtn = make('button', 'ux-sync-close', '×');
      closeBtn.type = 'button';
      closeBtn.setAttribute('aria-label', '稍后再说');
      closeBtn.setAttribute('data-tip', '稍后再说');
      closeBtn.title = '稍后再说';
      closeBtn.onclick = dismiss;
      head.append(titleWrap, closeBtn);
      notice.prepend(head);
      const cta = [...(notice.querySelectorAll?.('button') || [])].find(b => b.classList?.contains('wayon-sync-cta'));
      cta?.addEventListener?.('click', dismiss, true);
    } else {
      const closeBtn = $('.ux-sync-close', notice);
      if (closeBtn) closeBtn.onclick = dismiss;
    }
    const visible = !notice.hidden && notice.dataset?.uxDismissed !== '1' && !$('dialog[open]');
    let backdrop = $('.ux-sync-backdrop');
    if (visible) {
      if (!backdrop) {
        backdrop = make('div', 'ux-sync-backdrop');
        document.body.append(backdrop);
      }
      backdrop.onclick = dismiss;
      if (backdrop.hidden) backdrop.hidden = false;
    } else {
      hideSyncBackdrops();
    }
  }

  // ---- keep everything applied as the page re-renders --------------------------------
  let queued = false, isApplying = false, mainObserver = null;
  function apply() {
    queued = false;
    if (probing || isApplying) return;
    isApplying = true;
    try {
      // The cloud copy has just been applied: count every view once on it, then let the numbers show.
      if (!cloudCounted && cloudReady()) { readyAt ||= Date.now(); if (cloudComplete()) { probe(); cloudCounted = probed > 0 && Date.now() - probed < 50; } }
      if (page.mode && !document.body.dataset.airconOpen && !document.body.dataset.memoOpen && !document.body.dataset.feedbackOpen && !document.body.dataset.libraryOpen && !document.body.dataset.mocksOpen && !document.body.dataset.ledgerOpen) readCount(page.mode);
      try { decorateNav(); decorateTopBarPanel(); decorateSyncPopup(); decorateCards(); decorateTaskNotes(); decorateNotice(); decorateChasing(); decorateFoldedRail(); decorateQuizRail(); decorateCardFooters(); decorateNoticePreQuiz(); reopen(); resizeVisibleTextareas($('#list')); syncScrollDockNow(); brandMark(); } catch (e) { console.warn('ux:', e); }
    } finally {
      isApplying = false;
      mainObserver?.takeRecords?.();
    }
  }
  let syncScrollDockNow = () => {};
  function initScrollDock() {
    const docEl = document.documentElement;
    if (!docEl || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    let rafId = 0;
    const syncScroll = () => {
      rafId = 0;
      const maxY = Math.max(0, (Number(docEl.scrollHeight) || 0) - (Number(window.innerHeight) || 0));
      const rawY = Math.max(0, Number(window.scrollY) || 0);
      const y = maxY > 0 ? Math.min(rawY, maxY) : 0;
      const p = Math.min(1, y / 64);
      docEl.style?.setProperty?.('--apple-scroll-p', p.toFixed(4));
      const docked = y > 28 ? 'true' : 'false';
      if (docEl.dataset && docEl.dataset.scrolled !== docked) docEl.dataset.scrolled = docked;
    };
    syncScrollDockNow = syncScroll;
    syncScroll();
    const queueSync = () => { if (!rafId) rafId = requestAnimationFrame(syncScroll); };
    window.addEventListener('scroll', queueSync, {passive: true});
    window.addEventListener('resize', queueSync, {passive: true});
    document.addEventListener('click', e => {
      const nav = e.target?.closest?.('#tabs button');
      if (nav) {
        try { if ((Number(window.scrollY) || 0) > 0) window.scrollTo(0, 0); } catch {}
        queueSync();
      }
    }, true);
  }
  function initThemeSync() {
    const docEl = document.documentElement;
    if (!docEl) return;
    try {
      if (!docEl.dataset?.skin && !docEl.getAttribute?.('data-skin')) {
        if (docEl.dataset) docEl.dataset.skin = 'spatial';
        else docEl.setAttribute?.('data-skin', 'spatial');
      }
      if (!docEl.getAttribute?.('data-theme')) {
        const savedTheme = globalThis.sessionStorage?.getItem?.('wayon-theme');
        if (savedTheme === 'light' || savedTheme === 'dark') docEl.setAttribute?.('data-theme', savedTheme);
      }
    } catch {}
    if (typeof MutationObserver !== 'function') return;
    let timer = 0;
    let lastTheme = docEl.getAttribute?.('data-theme') || '';
    new MutationObserver(() => {
      const next = docEl.getAttribute?.('data-theme') || '';
      if (next === lastTheme) return;
      lastTheme = next;
      docEl.setAttribute?.('data-ux-theme-switching', '1');
      try { void docEl.offsetHeight; } catch {}
      clearTimeout(timer);
      timer = setTimeout(() => { docEl.removeAttribute?.('data-ux-theme-switching'); }, 60);
    }).observe(docEl, {attributes: true, attributeFilter: ['data-theme']});
  }
  // ---- Global 150ms Apple hover tooltip pill (#wayon-hover-tip) ----------------------
  const TIP_ZH = {
    'Copy': '复制', 'Copy Again': '再次复制', 'Copy Reminder': '复制催交', 'Copy Manually': '手动复制',
    'Retry Copy': '重试复制', 'All Done': '全部完成（不覆盖已标）', 'All Not Done': '全部未完成（不覆盖已标）',
    'Add Task': '添加任务', 'Add Self-study Task': '新增自习任务', 'Add Note': '添加备注', 'Edit Note': '编辑备注',
    'Edit Tasks': '编辑任务', 'Delete Task': '删除此任务', 'Collapse': '收起', 'Remove': '移除', 'Stop Reminders': '停止催缴',
    'Resume Reminders': '恢复催缴', 'Undo': '撤销', 'Reset Copy': '撤销复制', 'Save': '保存',
    'Cancel': '取消', 'Clear': '清空', 'Restore Default': '恢复默认', 'Unmarked': '标为完成',
    'Done': '已完成', 'Not Done': '未完成', 'Settings & Account': '设置与账户'
  };
  const TIP_SR_HIDDEN = new Set(['sr-only', 'mocks-btn-txt', 'vq-copy-label', 'schedule-refresh-label']);
  function visibleTextOf(node) {
    if (!node) return '';
    if (node.nodeType === 3) return String(node.textContent || '').trim();
    if (node.nodeType !== 1) return '';
    if (node.tagName === 'SVG' || node.tagName === 'STYLE' || node.tagName === 'SCRIPT') return '';
    if (node.hidden || node.getAttribute?.('aria-hidden') === 'true') return '';
    const cls = String(node.className || '').split(/\s+/);
    if (cls.some(c => TIP_SR_HIDDEN.has(c))) return '';
    if (node.style?.display === 'none' || node.style?.visibility === 'hidden' || node.style?.opacity === '0') return '';
    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
      try {
        const cs = window.getComputedStyle(node);
        if (cs) {
          if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0' || cs.fontSize === '0px') return '';
          if ((cs.position === 'absolute' || cs.position === 'fixed') && (cs.width === '1px' || cs.height === '1px') && cs.overflow === 'hidden') return '';
        }
      } catch {}
    }
    let out = '';
    if (node.childNodes && node.childNodes.length) {
      for (const child of node.childNodes) out += visibleTextOf(child);
    } else if (node.textContent && !node.children?.length) {
      out += String(node.textContent || '').trim();
    }
    return out.trim();
  }
  function initHoverTooltip() {
    if (typeof document === 'undefined' || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const fineHover = () => Boolean(window.matchMedia('(hover: hover) and (pointer: fine)').matches);
    const TIP_SEL = '[data-tip], button, summary, [role="button"], a[aria-label], a[title]';
    let tipEl = null, activeEl = null, showTimer = 0, lastPointerDownAt = 0, lastTipClosedAt = 0;

    const ensureTip = () => {
      if (tipEl && tipEl.isConnected !== false) return tipEl;
      tipEl = $('#wayon-hover-tip') || make('div');
      tipEl.id = 'wayon-hover-tip';
      tipEl.setAttribute('role', 'tooltip');
      tipEl.setAttribute('aria-hidden', 'true');
      if (typeof tipEl.showPopover === 'function' && !tipEl.hasAttribute?.('popover')) {
        try { tipEl.setAttribute('popover', 'manual'); } catch {}
      }
      if (!tipEl.parentElement && document.body) document.body.append(tipEl);
      return tipEl;
    };
    const stashTitle = el => {
      if (!el) return;
      const hasAttr = Boolean(el.hasAttribute?.('title'));
      const t = hasAttr ? el.getAttribute('title') : (el.title || null);
      if (!t || !el.dataset) return;
      el.dataset.wayonSavedTitle = t;
      if (hasAttr) el.removeAttribute('title');
      if (el.title) el.title = '';
    };
    const restoreTitle = el => {
      if (!el?.dataset || !Object.hasOwn(el.dataset, 'wayonSavedTitle')) return;
      const saved = el.dataset.wayonSavedTitle;
      delete el.dataset.wayonSavedTitle;
      if (!el.hasAttribute?.('title') && !el.title && saved !== undefined) {
        el.setAttribute?.('title', saved);
        try { if (el.title !== saved) el.title = saved; } catch {}
      }
    };
    const isTaskMarkControl = el => Boolean(el?.classList?.contains('study-mark') || (el?.tagName === 'BUTTON' && el?.classList?.contains('mark') && el?.closest?.('.task')));
    const resolveTip = raw => {
      const node = raw?.nodeType === 1 ? raw : raw?.parentElement;
      const el = node?.closest?.(TIP_SEL);
      if (!el || el.id === 'wayon-hover-tip') return null;
      const explicit = (el.getAttribute?.('data-tip') || '').trim();
      if (explicit) return {el, text: explicit};
      const tag = el.tagName;
      const isCtrl = tag === 'BUTTON' || tag === 'SUMMARY' || el.getAttribute?.('role') === 'button' || tag === 'A';
      if (!isCtrl) return null;
      const rawLabel = (el.getAttribute?.('aria-label') || el.dataset?.wayonSavedTitle || el.getAttribute?.('title') || el.title || '').trim();
      if (!rawLabel || visibleTextOf(el)) return null;
      if (el.classList?.contains('study-mark')) {
        const isNo = el.classList.contains('no-btn') || /未完成$/.test(rawLabel);
        const on = el.classList.contains('on');
        return {el, text: isNo ? (on ? '取消未完成' : '标为未完成') : (on ? '取消完成' : '标为完成')};
      }
      const mapped = (el.dataset?.iconAction && TIP_ZH[el.dataset.iconAction]) || rawLabel;
      return {el, text: mapped};
    };
    const hideTip = (keepWarm = false) => {
      const wasVisible = Boolean(tipEl?.dataset?.show === '1');
      if (showTimer) { clearTimeout(showTimer); showTimer = 0; }
      if (activeEl) { restoreTitle(activeEl); activeEl = null; }
      if (tipEl) {
        if (tipEl.dataset) { delete tipEl.dataset.show; delete tipEl.dataset.instant; }
        try {
          if (typeof tipEl.hidePopover === 'function' && tipEl.matches?.(':popover-open')) tipEl.hidePopover();
        } catch {}
      }
      lastTipClosedAt = (keepWarm && wasVisible) ? Date.now() : 0;
    };
    const positionAndShow = (el, text, instant = false) => {
      if (!fineHover() || el !== activeEl || el.isConnected === false) { hideTip(false); return; }
      const rect = el.getBoundingClientRect?.();
      if (!rect || (!rect.width && !rect.height)) { hideTip(false); return; }
      const tip = ensureTip();
      tip.textContent = text;
      stashTitle(el);
      try {
        if (typeof tip.showPopover === 'function' && !tip.matches?.(':popover-open')) tip.showPopover();
      } catch {}
      const GAP = 8, PAD = 8;
      const vw = window.innerWidth || document.documentElement?.clientWidth || 1024;
      const vh = window.innerHeight || document.documentElement?.clientHeight || 768;
      const tr = tip.getBoundingClientRect?.() || {width: tip.offsetWidth || 64, height: tip.offsetHeight || 26};
      const tw = tr.width || 64, th = tr.height || 26;
      let place = 'top';
      let top = rect.top - th - GAP;
      let left = rect.left + (rect.width - tw) / 2;
      if (isTaskMarkControl(el)) {
        // Place beside check circle (right, or left when space is tight) so adjacent rows' circles are never occluded.
        const stageQuiz = el.closest?.('.ux-focus-stage')?.querySelector?.(':scope > .ux-plan-quiz');
        const quizLeft = stageQuiz?.getBoundingClientRect?.()?.left || vw;
        const rightFits = rect.right + GAP + tw <= Math.min(vw - PAD, quizLeft - 4);
        place = rightFits ? 'right' : 'left';
        left = rightFits ? (rect.right + GAP) : (rect.left - tw - GAP);
        top = rect.top + (rect.height - th) / 2;
        top = Math.max(PAD, Math.min(vh - th - PAD, top));
        left = Math.max(PAD, Math.min(vw - tw - PAD, left));
      } else {
        if (top < PAD) {
          place = 'bottom';
          top = rect.bottom + GAP;
        }
        top = Math.max(PAD, Math.min(vh - th - PAD, top));
        left = Math.max(PAD, Math.min(vw - tw - PAD, left));
      }
      if (tip.dataset) {
        tip.dataset.place = place;
        if (instant) tip.dataset.instant = '1'; else delete tip.dataset.instant;
      }
      if (tip.style) {
        tip.style.left = Math.round(left) + 'px';
        tip.style.top = Math.round(top) + 'px';
      }
      if (tip.dataset) tip.dataset.show = '1';
    };
    const enterTarget = raw => {
      if (!fineHover()) return;
      const resolved = resolveTip(raw);
      if (!resolved) { if (activeEl) hideTip(true); return; }
      const {el, text} = resolved;
      if (el === activeEl) {
        if (tipEl?.dataset?.show === '1' && tipEl.textContent !== text) positionAndShow(el, text, true);
        return;
      }
      const wasOpen = Boolean(tipEl?.dataset?.show === '1');
      const warm = wasOpen || (lastTipClosedAt > 0 && Date.now() - lastTipClosedAt < 260);
      hideTip(wasOpen);
      activeEl = el;
      stashTitle(el);
      if (warm) {
        positionAndShow(el, text, true);
        return;
      }
      showTimer = setTimeout(() => {
        showTimer = 0;
        const latest = resolveTip(el);
        positionAndShow(el, latest ? latest.text : text, false);
      }, 150);
    };
    const onPointerEnter = e => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      if (e.type === 'pointerenter' && !resolveTip(e.target)) return;
      enterTarget(e.target);
    };
    const onPointerLeave = e => {
      if (!activeEl) return;
      if (e.type === 'pointerleave') {
        if (e.target === activeEl && !activeEl.contains?.(e.relatedTarget)) hideTip(true);
        return;
      }
      if (e.target && e.target !== activeEl && !activeEl.contains?.(e.target)) return;
      if (e.relatedTarget && activeEl.contains?.(e.relatedTarget)) return;
      const next = e.relatedTarget ? resolveTip(e.relatedTarget) : null;
      if (next && next.el === activeEl) return;
      hideTip(true);
    };
    document.addEventListener('pointerover', onPointerEnter, true);
    document.addEventListener('pointerenter', onPointerEnter, true);
    document.addEventListener('pointerout', onPointerLeave, true);
    document.addEventListener('pointerleave', onPointerLeave, true);
    document.documentElement?.addEventListener?.('pointerleave', () => hideTip(false));
    document.addEventListener('focusin', e => {
      if (!fineHover()) return;
      if (Date.now() - lastPointerDownAt < 250) return;
      const target = e.target;
      if (typeof target?.matches === 'function') {
        try { if (!target.matches(':focus-visible')) return; } catch {}
      }
      enterTarget(target);
    }, true);
    document.addEventListener('focusout', e => {
      if (activeEl && (e.target === activeEl || activeEl.contains?.(e.target)) && !activeEl.contains?.(e.relatedTarget)) hideTip(false);
    }, true);
    document.addEventListener('blur', e => {
      if (activeEl && (e.target === activeEl || e.target === document)) hideTip(false);
    }, true);
    document.addEventListener('pointerdown', () => { lastPointerDownAt = Date.now(); hideTip(false); }, true);
    document.addEventListener('scroll', () => hideTip(false), {capture: true, passive: true});
    window.addEventListener('scroll', () => hideTip(false), {passive: true});
    window.addEventListener('blur', () => hideTip(false));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') hideTip(false); }, true);
  }
  // ---- Pure-native zero-dependency ⌘K / Ctrl+K quick-jump palette (#ux-cmdk) ---------
  function initCommandPalette() {
    if (typeof document === 'undefined') return;
    let cmdk = null, input = null, listEl = null, items = [], activeIdx = 0, cmdkTrigger = null, cmdkNavigated = false;
    const isOverlayOpen = () => Boolean(document.body?.dataset?.airconOpen || document.body?.dataset?.memoOpen
      || document.body?.dataset?.feedbackOpen || document.body?.dataset?.libraryOpen
      || document.body?.dataset?.mocksOpen || document.body?.dataset?.ledgerOpen);
    const clickNav = (navId, subId) => {
      if (navId) $('#' + navId)?.click?.();
      if (subId) $('#' + subId)?.click?.();
    };
    const studentMatchesTarget = (rawLabel, studentName) => {
      if (!rawLabel || !studentName) return false;
      if (matchDisplayName(rawLabel, studentName)) return true;
      const cleaned = cleanCardDisplayName(rawLabel);
      return members(cleaned).some(m => matchDisplayName(m, studentName));
    };
    const findFocusRosterForStudent = studentName => {
      if ((!FOCUS_MODES.has(page.mode) && page.mode !== 'notice') || isOverlayOpen()) return null;
      const list = $('#list');
      if (!list) return null;
      const hitBtn = $$('.ux-roster-btn', list).find(b => {
        const label = b.dataset?.uxFullName || $('.ux-roster-name', b)?.textContent || b.getAttribute?.('aria-label') || '';
        return studentMatchesTarget(label, studentName);
      });
      if (hitBtn?.dataset?.uxKey) return {key: hitBtn.dataset.uxKey, btn: hitBtn, status: 'pending'};
      const hitCard = $$('.item:not(.folded)', list).find(card => studentMatchesTarget($('.head .name', card)?.textContent || '', studentName));
      if (hitCard) {
        return {
          key: hitCard.dataset?.uxKey || '',
          card: hitCard,
          status: hitCard.classList?.contains('copied') ? 'done' : 'pending'
        };
      }
      const hitFolded = $$('.ux-folded-rail > .item.folded', list).find(el => {
        const label = el.dataset?.uxChasingName || $('.ux-fp-name', el)?.textContent || el.getAttribute?.('aria-label') || el.textContent || '';
        return studentMatchesTarget(label, studentName);
      });
      if (hitFolded) return {key: hitFolded.dataset?.uxKey || '', folded: hitFolded, status: 'done'};
      return null;
    };
    const collectEntries = () => {
      const entries = [];
      const addView = (label, meta, keywords, run, show = true) => {
        if (show) entries.push({group: '页面与功能', label, meta, search: (label + ' ' + meta + ' ' + keywords).toLowerCase(), run});
      };
      addView('今日安排', '今天 › 安排（含抽背）', 'plan jinri anpai tasks quiz vocab choubei danci 课前 课后 抽背', () => clickNav('nav-today', 'tab-plan'));
      addView('完成记录', '今天 › 完成（含抽背）', 'done wancheng daka progress quiz choubei 抽背', () => clickNav('nav-today', 'tab-done'));
      addView('待催作业', '今天 › 待催', 'chasing daicui followups', () => clickNav('nav-today', 'tab-chasing'));
      addView('课程通知', '通知与空调', 'notice tongzhi aircon kongtiao', () => clickNav('nav-notice'));
      addView('教室使用', '教室排表', 'rooms jiaoshi classroom', () => clickNav('nav-rooms'));
      addView('考勤与课堂反馈', '考勤', 'feedback kaoqin ketang', () => clickNav('nav-feedback'));
      addView('资料库', '随课背诵 / 写作 / 完型', 'library ziliao vocab writing reading', () => clickNav('nav-library'));
      addView('备忘录', '备忘', 'memo beiwang bw', () => clickNav('nav-memo'));
      addView('模考链接', '模考', 'mocks mokao exam', () => clickNav('nav-mocks'));
      addView('教务管理', '教务台账', 'ledger jiaowu taizhang jw', () => {
        if (typeof globalThis.wayonLedger?.openAcademic === 'function') globalThis.wayonLedger.openAcademic();
        else clickNav('nav-ledger');
      });
      addView('任务规则', '打开弹窗', 'rules guize', () => { if (typeof globalThis.wayonOpenRules === 'function') void globalThis.wayonOpenRules(); else $('#wayon-rules-btn')?.click?.(); });
      addView('回到今天', '定位今日日期', 'today huidao jintian home 回到今天', () => {
        const homeBtn = $('#days .home-btn');
        if (homeBtn && !homeBtn.hidden) { homeBtn.click(); return; }
        const picker = $('#day-picker');
        if (picker && page.today && picker.value !== page.today) {
          picker.value = page.today;
          picker.dispatchEvent?.(new Event('change', {bubbles: true}));
          return;
        }
        clickNav('nav-today');
      });
      addView('新增自习任务', '打开自习表单', 'study zixi xinzeng add task 自习 新增', () => {
        const btn = $('#study-add');
        if (btn && !isOverlayOpen() && (page.mode === 'plan' || page.mode === 'done')) btn.click();
        else { clickNav('nav-today', 'tab-plan'); setTimeout(() => $('#study-add')?.click?.(), 40); }
      });
      const refreshBtn = $('#schedule-refresh') || $('#completion-refresh');
      addView('刷新课表', '同步最新排课与状态', 'refresh shuaxin kebiao sync schedule 刷新 课表', () => refreshBtn?.click?.(), Boolean(refreshBtn));
      addView('操作顺序', '打开引导', 'workflow guide caozuo', () => $('#workflow-guide-open')?.click?.(), Boolean($('#workflow-guide-open')));
      const tdBtn = $('#targeted-deploy-open');
      addView('定向补发', '打开补发弹窗', 'targeted deploy bufa bf', () => tdBtn?.click?.(), Boolean(tdBtn && !tdBtn.hidden));
      addView('快捷键速查', '按 ? 随时打开', 'shortcuts kuaijiejian help ? 快捷键', () => toggleShortcutsModal());
      const isDark = document.documentElement?.getAttribute?.('data-theme') === 'dark'
        || (document.documentElement?.getAttribute?.('data-theme') !== 'light'
          && typeof window !== 'undefined' && typeof window.matchMedia === 'function'
          && window.matchMedia('(prefers-color-scheme: dark)').matches);
      addView(isDark ? '切换为亮色外观' : '切换为暗色外观', '外观主题', 'theme dark light anse liangse', () => {
        const nextTheme = isDark ? 'light' : 'dark';
        document.documentElement?.setAttribute?.('data-theme', nextTheme);
        try { globalThis.sessionStorage?.setItem?.('wayon-theme', nextTheme); } catch {}
      });
      const seen = new Set();
      const pushStudent = raw => {
        for (const n of members(raw)) {
          const k = clean(n).toLowerCase();
          if (!n || !k || seen.has(k)) continue;
          seen.add(k);
          const match = findFocusRosterForStudent(n);
          const statusTag = match
            ? (match.status === 'done' ? '已完' : (page.mode === 'chasing' ? '待催' : '未复制'))
            : '';
          const statusKind = match ? match.status : '';
          entries.push({
            group: '学员',
            label: n,
            meta: match ? '定位卡片' : '查看档案',
            statusTag,
            statusKind,
            search: (n + ' student xueyuan').toLowerCase(),
            run: () => {
              const live = findFocusRosterForStudent(n);
              if (live?.folded) {
                const scope = focusScope();
                if (FOCUS_MODES.has(page.mode) && live.key) {
                  focusSelected.set(scope, live.key);
                  focusNavIntent = {scope, key: live.key, dir: 'right', ts: Date.now()};
                }
                if (!isDesktopFocus()) {
                  pendingMobileScrollKey = {scope, key: live.key || cardBaseIdentity(live.folded), ts: Date.now()};
                }
                if (live.folded.dataset) live.folded.dataset.uxReplayClick = '1';
                if (typeof live.folded.click === 'function') live.folded.click();
                else live.folded.onclick?.();
              } else if (live?.key && FOCUS_MODES.has(page.mode) && $('#list')?.classList?.contains('ux-focus-layout')) {
                const card = selectFocusCard(live.key, 'instant');
                live.btn?.scrollIntoView?.({block: 'nearest'});
                const targetCard = card || live.card;
                if (targetCard) {
                  if (!isDesktopFocus()) targetCard.scrollIntoView?.({block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth'});
                  flashLocatedCard(targetCard);
                }
              } else if (live?.card) {
                live.card.scrollIntoView?.({block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth'});
                flashLocatedCard(live.card);
              } else {
                void studentPage(n).catch(e => console.warn('ux cmdk student:', e));
              }
            }
          });
        }
      };
      const data = page.data || {};
      const curDay = page.cur || page.today;
      for (const row of data[curDay] || []) if (Array.isArray(row)) pushStudent(row[0]);
      for (const day of Object.keys(data).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort().reverse()) {
        if (day === curDay) continue;
        for (const row of data[day] || []) if (Array.isArray(row)) pushStudent(row[0]);
      }
      for (const row of page.chasing || []) if (row?.name) pushStudent(row.name);
      return entries;
    };
    const renderItems = () => {
      if (!listEl) return;
      const q = String(input?.value || '').trim().toLowerCase();
      const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
      const all = collectEntries();
      items = tokens.length ? all.filter(it => tokens.every(t => it.search.includes(t))) : all;
      if (activeIdx >= items.length) activeIdx = 0;
      if (activeIdx < 0) activeIdx = Math.max(0, items.length - 1);
      listEl.replaceChildren();
      if (!items.length) {
        listEl.append(make('div', 'ux-cmdk-empty', '未找到匹配的页面或学员'));
        input?.removeAttribute?.('aria-activedescendant');
        return;
      }
      let lastGroup = '';
      items.forEach((it, idx) => {
        if (it.group !== lastGroup) {
          lastGroup = it.group;
          listEl.append(make('div', 'ux-cmdk-group', it.group));
        }
        const btn = make('button', 'ux-cmdk-item');
        btn.type = 'button';
        btn.id = 'ux-cmdk-opt-' + idx;
        btn.setAttribute('role', 'option');
        btn.setAttribute('aria-selected', idx === activeIdx ? 'true' : 'false');
        const metaWrap = make('span', 'ux-cmdk-meta');
        if (it.statusTag) {
          metaWrap.append(make('span', 'ux-cmdk-status ' + (it.statusKind === 'done' ? 'is-done' : 'is-pending'), it.statusTag));
        }
        metaWrap.append(make('span', '', it.meta));
        btn.append(make('span', '', it.label), metaWrap);
        btn.addEventListener?.('pointerenter', e => {
          if (e?.pointerType && e.pointerType !== 'mouse') return;
          if (activeIdx !== idx) { activeIdx = idx; syncActive(false); }
        });
        btn.onclick = () => runEntry(idx);
        listEl.append(btn);
      });
      syncActive(false);
    };
    const syncActive = (scroll = true) => {
      if (!listEl) return;
      const btns = $$('.ux-cmdk-item', listEl);
      btns.forEach((b, i) => b.setAttribute('aria-selected', i === activeIdx ? 'true' : 'false'));
      const activeBtn = btns[activeIdx];
      if (activeBtn) {
        input?.setAttribute?.('aria-activedescendant', activeBtn.id);
        if (scroll) activeBtn.scrollIntoView?.({block: 'nearest'});
      } else {
        input?.removeAttribute?.('aria-activedescendant');
      }
    };
    const runEntry = idx => {
      const target = items[idx];
      if (!target || !cmdk) return;
      cmdkNavigated = true;
      cmdk.close();
      target.run();
    };
    const ensurePalette = () => {
      if (cmdk && cmdk.isConnected !== false) return cmdk;
      cmdk = make('dialog');
      cmdk.id = 'ux-cmdk';
      cmdk.setAttribute('closedby', 'any');
      cmdk.setAttribute('aria-label', '快捷跳转');
      const head = make('div', 'ux-cmdk-head');
      const ico = make('span', 'ux-cmdk-ico');
      ico.setAttribute('aria-hidden', 'true');
      ico.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
      input = make('input', 'ux-cmdk-input');
      input.type = 'text';
      input.placeholder = '跳转页面、打开工具或搜索学员…';
      input.setAttribute('autocomplete', 'off');
      input.setAttribute('spellcheck', 'false');
      input.setAttribute('role', 'combobox');
      input.setAttribute('aria-expanded', 'true');
      input.setAttribute('aria-controls', 'ux-cmdk-list');
      const closeBtn = make('button', 'ux-cmdk-kbd ux-cmdk-close');
      closeBtn.type = 'button';
      closeBtn.setAttribute('aria-label', '关闭');
      const xSpan = make('span', 'ux-cmdk-x', '×');
      xSpan.setAttribute('aria-hidden', 'true');
      closeBtn.append(make('span', 'ux-cmdk-esc', 'ESC'), xSpan);
      closeBtn.onclick = () => cmdk.close();
      head.append(ico, input, closeBtn);
      listEl = make('div', 'ux-cmdk-list');
      listEl.id = 'ux-cmdk-list';
      listEl.setAttribute('role', 'listbox');
      const foot = make('div', 'ux-cmdk-foot');
      foot.append(make('span', '', '↑↓ 选择 · Enter 跳转'), make('span', '', '⌘K / Ctrl+K · ? 快捷键'));
      cmdk.append(head, listEl, foot);
      cmdk.addEventListener('click', e => { if (e.target === cmdk) cmdk.close(); });
      cmdk.addEventListener('close', () => {
        const target = cmdkNavigated ? null : cmdkTrigger;
        cmdkTrigger = null;
        cmdkNavigated = false;
        if (target && target.isConnected !== false && typeof target.focus === 'function') {
          try { target.focus({preventScroll: true}); } catch { try { target.focus(); } catch {} }
        }
      });
      input.addEventListener('input', () => { activeIdx = 0; renderItems(); });
      input.addEventListener('keydown', e => {
        if (e.isComposing || e.keyCode === 229) return;
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (items.length) { activeIdx = (activeIdx + 1) % items.length; syncActive(true); }
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (items.length) { activeIdx = (activeIdx - 1 + items.length) % items.length; syncActive(true); }
        } else if (e.key === 'Enter') {
          e.preventDefault();
          if (items.length) runEntry(activeIdx);
        }
      });
      document.body?.append?.(cmdk);
      return cmdk;
    };
    const togglePalette = () => {
      const dlg = ensurePalette();
      if (!dlg) return;
      if (dlg.open) { dlg.close(); return; }
      const otherOpen = $('dialog[open]');
      if (otherOpen && otherOpen !== dlg) return;
      const ae = document.activeElement;
      cmdkTrigger = ae && ae !== document.body && typeof ae.focus === 'function' ? ae : null;
      cmdkNavigated = false;
      activeIdx = 0;
      if (input) input.value = '';
      renderItems();
      if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute?.('open', '');
      try { input?.focus?.({preventScroll: true}); } catch { try { input?.focus?.(); } catch {} }
    };
    openCmdkPalette = togglePalette;
    document.addEventListener('keydown', e => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && String(e.key || '').toLowerCase() === 'k') {
        e.preventDefault();
        togglePalette();
      }
    });
  }
  const schedule = () => { if (!queued && !probing) { queued = true; requestAnimationFrame(apply); } };
  function start() {
    initScrollDock();
    initThemeSync();
    initHoverTooltip();
    initCommandPalette();
    // A count read for a view you are not on goes stale when marks change underneath it — the cloud copy arriving
    // after the first count, or another device. When the list redraws on its own (not right after a tap or a key),
    // count every view again once it has settled.
    let recount = 0;
    ['pointerdown', 'keydown', 'input'].forEach(t => document.addEventListener(t, e => {
      lastUser = Date.now();
      if (t === 'input' && e?.target?.matches?.('#list textarea.txt')) resizeVisibleTextareas(e.target.parentElement || $('#list'), true);
    }, true));
    const inList = n => (n.nodeType === 1 ? n : n.parentElement)?.closest?.('#list');
    const inNav = n => (n.nodeType === 1 ? n : n.parentElement)?.closest?.('#tabs, #subtabs, .sidebar-footer');
    const UX_IGNORE_SEL = '#wayon-hover-tip, #ux-cmdk, #ux-shortcuts, #feedback-panel, #library-panel, #memo-panel, #mocks-panel, #ledger-panel, .vx-overlay, .vx-toast, .wayon-vshare-toast, #wayon-rules-dialog, .ldg-dialog, .mr-dialog, .sp-dialog, .is-dialog, .ux-plan-quiz, .ux-notice-prequiz, .ux-past, .removed-shelf';
    const isIgnoredTarget = n => Boolean((n?.nodeType === 1 ? n : n?.parentElement)?.closest?.(UX_IGNORE_SEL));
    const isIgnoredBodyOverlayRecord = r => {
      if (!r || r.type !== 'childList' || r.target !== document.body) return false;
      const nodes = [...(r.addedNodes || []), ...(r.removedNodes || [])].filter(n => n && n.nodeType === 1);
      return nodes.length > 0 && nodes.every(n => Boolean(n.matches?.(UX_IGNORE_SEL) || n.closest?.(UX_IGNORE_SEL)));
    };
    mainObserver = new MutationObserver(records => {
      if (isApplying) return;
      const relevant = Array.isArray(records) && records.length ? records.filter(r => !isIgnoredBodyOverlayRecord(r) && (r.target === document.body || !isIgnoredTarget(r.target))) : records;
      if (Array.isArray(relevant) && !relevant.length) return;
      if (relevant.some(r => r.target === document.body || inNav(r.target))) {
        try {
          if (page.mode && !document.body.dataset.airconOpen && !document.body.dataset.memoOpen && !document.body.dataset.feedbackOpen && !document.body.dataset.libraryOpen && !document.body.dataset.mocksOpen && !document.body.dataset.ledgerOpen) readCount(page.mode);
          decorateNav();
        } catch (e) { console.warn('ux nav:', e); }
      }
      schedule();
      if (probing || Date.now() - probed < 1000 || Date.now() - lastUser < 800 || !relevant.some(r => inList(r.target))) return;
      clearTimeout(recount);
      recount = setTimeout(() => { if (Date.now() - lastUser >= 800) { probe(); apply(); } }, 1200);
    });
    mainObserver.observe(document.body, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden', 'data-mode', 'data-feedback-open', 'data-library-open', 'data-memo-open', 'data-mocks-open', 'data-ledger-open', 'data-ledger-space', 'data-aircon-open']});
    apply();
    if (typeof globalThis.__wayonBootReveal === 'function') {
      const revealBoot = () => { try { globalThis.__wayonBootReveal?.(); } catch {} };
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(revealBoot);
      else revealBoot();
    }
    setTimeout(() => { probe(); apply(); }, 1200);
    setTimeout(apply, 6100);   // no cloud copy came: show this device's counts
    // Local marks may have changed elsewhere (another tab, a cloud sync): recount when the page is looked at again.
    const again = () => { if (document.visibilityState === 'visible' && Date.now() - probed > 60000) { probe(); apply(); } };
    document.addEventListener('visibilitychange', again); window.addEventListener('focus', again);
    window.addEventListener('wayon-checks-applied', () => {
      if (probing) return;
      if (!cloudCounted && cloudReady() && cloudComplete()) { probe(); cloudCounted = probed > 0 && Date.now() - probed < 50; }
      else { probe(); }
      schedule();
    });
    let resizeRaf = 0;
    let lastDesktopFocus = isDesktopFocus();
    window.addEventListener('resize', () => {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        resizeVisibleTextareas($('#list'), true);
        const nextDesktopFocus = isDesktopFocus();
        if (nextDesktopFocus !== lastDesktopFocus) {
          lastDesktopFocus = nextDesktopFocus;
          decorateFoldedRail();
        }
      });
    }, {passive: true});
    // A lesson ending turns into something due without a redraw; re-check the clock once a minute.
    setInterval(() => {
      if (document.hidden || probing) return;
      let changed = false;
      for (const m of ['quiz', 'done']) {
        const n = endedOnly(m);
        if (n !== undefined && left[m] !== undefined && left[m] !== n) { left[m] = n; changed = true; }
      }
      if (changed) decorateNav();
    }, 60000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true}); else start();
})();
