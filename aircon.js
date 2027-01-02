// The same published schedule snapshot drives this view; private copy marks stay in owner day fields.
(() => {
  if (globalThis.wayonAircon) return;
  const iso = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d+'T12:00:00Z')) && new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
  const shift = (d,n) => { const t=new Date(d+'T12:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10); };
  const minutes = value => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) ? Number(value.slice(0,2))*60+Number(value.slice(3)) : NaN;
  const clock = n => String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
  const label = d => { const p=d.split('-');return Number(p[1])+'月'+Number(p[2])+'日'; };
  function buildRequest(data,day) {
    if (!iso(day)) return {status:'unknown',days:[],text:''};
    const weekday=new Date(day+'T12:00:00Z').getUTCDay();
    const days=weekday===6?[day,shift(day,1)]:[day];
    const slots=[];const occupied=[];
    for (const date of days) {
      const cooling=data._aircon_schedule?.[date];
      const sched=data._schedule_status?.[date];
      const coolingTime=Date.parse(cooling?.checked_at||'');
      const schedTime=Date.parse(sched?.checked_at||'');
      const useSess=!cooling || (Array.isArray(data._sess?.[date]) && Number.isFinite(schedTime) && (!Number.isFinite(coolingTime) || schedTime>coolingTime));
      const sessions=useSess ? data._sess?.[date] : (Array.isArray(cooling.slots)?cooling.slots.map(time=>['',time,'','','线下']):null);
      const status=useSess ? sched?.status : (cooling?.status || sched?.status);
      if (status!=='verified' || !Array.isArray(sessions)) return {status:'unknown',days,text:''};
      let offline=false;
      for (const row of sessions) {
        if (!Array.isArray(row) || !['线上','线下'].includes(row[4])) return {status:'unknown',days,text:''};
        if (row[4]==='线上') continue;
        const pair=typeof row[1]==='string'?row[1].split('-'):[];
        const start=minutes(pair[0]||''),end=minutes(pair[1]||'');
        if (pair.length!==2 || !Number.isFinite(start) || !Number.isFinite(end) || start>=end) return {status:'unknown',days,text:''};
        slots.push([start,end]);offline=true;
      }
      if (offline) occupied.push(date);
    }
    if (!slots.length) return {status:'none',days,text:''};
    const weekend=weekday===0 || weekday===6;
    const special=slots.filter(([start,end])=>start===1020 && end===1140);
    const regular=slots.filter(([start,end])=>start!==1020 || end!==1140);
    const windows=special.map(()=>[1110,1170]); // 17:00–19:00 class → 18:30–19:30 cooling.
    if(regular.length){
      const end=Math.max(...regular.map(s=>s[1]));
      if(weekend)windows.push([Math.min(510,...regular.map(s=>s[0])),end<=1060?1050:end]);
      else if(end>1110)windows.push([1110,end]);
    }
    if(!windows.length)return {status:'none',days,text:''};
    const start=Math.min(...windows.map(s=>s[0])),rawStop=Math.max(...windows.map(s=>s[1]));
    const stop=rawStop<=start?start+60:start+Math.ceil((rawStop-start)/60)*60;
    const text=['申请空调加时信息如下：','开启房号：C1108','开启日期：'+occupied.map(label).join('/'),'开启时间：'+clock(start)+'-'+clock(stop),'区域：全部'].join('\n');
    return {status:'ready',days,id:days.join('/'),text};
  }
  const read = day => {try {const v=JSON.parse(localStorage.getItem('wayon-aircon-'+day)||'{}');return v && typeof v==='object' && !Array.isArray(v)?v:{};}catch{return {};}};
  const write = (day,value) => {try{localStorage.setItem('wayon-aircon-'+day,JSON.stringify(value));}catch{}};
  const readDraft = day => {try {const v=JSON.parse(localStorage.getItem('wayon-aircon-draft-'+day)||'{}');return v && typeof v==='object' && !Array.isArray(v)?v:{};}catch{return {};}};
  const writeDraftMap = (day,drafts) => {try{localStorage.setItem('wayon-aircon-draft-'+day,JSON.stringify(drafts));}catch{}};
  const writeDraft = (day,id,baseSig,text) => {
    try {
      const drafts=readDraft(day);
      if(!text || !text.trim() || text===baseSig) delete drafts[id];
      else drafts[id]={base:baseSig,text};
      writeDraftMap(day,drafts);
    }catch{}
  };
  const activeText = (day,req) => {
    const entry=readDraft(day)[req.id];
    return entry && entry.base===req.text && typeof entry.text==='string' && entry.text.trim() ? entry.text : req.text;
  };
  function capture(day) {
    const fields={};
    for (const [id,value] of Object.entries(read(day))) if(value && typeof value.copied_at==='string' && typeof value.signature==='string') fields[JSON.stringify(['aircon-copy-v1',id])]=value;
    for (const [id,value] of Object.entries(readDraft(day))) if(value && typeof value.base==='string' && typeof value.text==='string' && value.text.trim() && value.text!==value.base) fields[JSON.stringify(['aircon-draft-v1',id])]={base:value.base,text:value.text};
    return fields;
  }
  let deferredRender=false;
  function apply(day,fields) {
    const marks={},drafts={};
    for(const [raw,value] of Object.entries(fields||{})) {
      let key;try{key=JSON.parse(raw);}catch{continue;}
      if(Array.isArray(key) && key.length===2 && key[0]==='aircon-copy-v1' && value && typeof value.copied_at==='string' && typeof value.signature==='string')marks[key[1]]=value;
      else if(Array.isArray(key) && key.length===2 && key[0]==='aircon-draft-v1' && value && typeof value.base==='string' && typeof value.text==='string' && value.text.trim() && value.text!==value.base)drafts[key[1]]={base:value.base,text:value.text};
    }
    write(day,marks);
    writeDraftMap(day,drafts);
    if(isOpen && day===selected) {
      const active=typeof document!=='undefined'?document.activeElement:null;
      if(active?.classList?.contains?.('aircon-editor') && root?.contains?.(active)) deferredRender=true;
      else render();
    }
  }
  let isOpen=false,selected='',root=null,lastSnapshot='',lastWatchedDay='';
  const draftTimers=new Map();
  const data = () => {try{return DATA;}catch{return {};}};
  const cloud = () => {try{return checkCloud;}catch{return null;}};
  function watch(day, force=false) {
    const c=cloud();if(!c || !iso(day))return;
    if(!force && lastWatchedDay===day)return;
    lastWatchedDay=day;
    Promise.resolve(c.open(day)).catch(()=>{if(lastWatchedDay===day)lastWatchedDay='';});
  }
  function flushDraftSync(day) {
    const targets=day?[day]:[...draftTimers.keys()];
    for(const d of targets) {
      const t=draftTimers.get(d);
      if(t!==undefined){if(typeof clearTimeout==='function')clearTimeout(t);draftTimers.delete(d);cloud()?.observe?.(d);}
    }
  }
  function scheduleDraftSync(day, immediate=false) {
    const prev=draftTimers.get(day);
    if(prev!==undefined){if(typeof clearTimeout==='function')clearTimeout(prev);draftTimers.delete(day);}
    if(immediate || typeof setTimeout!=='function'){cloud()?.observe?.(day);return;}
    draftTimers.set(day,setTimeout(()=>{draftTimers.delete(day);cloud()?.observe?.(day);},500));
  }
  function save(day,marks) {write(day,marks);cloud()?.observe?.(day);}
  function mutateMarks(day,fn) {
    const c=cloud();
    c?.remember?.(day);
    const marks=read(day);
    fn(marks);
    save(day,marks);
  }
  let openPanel=day=>{if(iso(day))selected=day;isOpen=true;};
  let closePanel=()=>{flushDraftSync();isOpen=false;};
  let copyDay=(day,ok,fail)=>{
    const req=buildRequest(data(),day);
    if(req.status!=='ready'){openPanel(day);return false;}
    const body=activeText(day,req);
    const done=()=>{
      mutateMarks(day,marks=>{
        marks[req.id]={signature:req.text,copied_at:new Date().toLocaleTimeString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false,hour:'2-digit',minute:'2-digit'})};
      });
      if(isOpen && day===selected)render();
      ok?.(body);
    };
    if(typeof document==='undefined'){done();return true;}
    copyText(body,done,()=>fail?.());
    return true;
  };
  globalThis.wayonAircon={buildRequest,capture,apply,currentDay:()=>isOpen?selected:null,open:day=>openPanel(day),close:()=>closePanel(),copy:(day,ok,fail)=>copyDay(day,ok,fail)};
  if(typeof document==='undefined')return;
  const shortDay=d=>{const p=String(d||'').split('-');return p.length===3?Number(p[1])+'/'+Number(p[2]):String(d||'');};
  const extractWindow=text=>{const m=String(text||'').match(/开启时间[：:]\s*([^\n\r]+)/);return m?m[1].trim().replace(/-/g,'–'):'';};
  let triggerCopy=null;
  const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
  const iconSvg=path=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
  const ICON_BACK=iconSvg('<path d="M15 18l-6-6 6-6"/>');
  const ICON_COPY='<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-width="1.75"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>';
  const ICON_UNDO=iconSvg('<path d="M9 5 4 10l5 5"/><path d="M4 10h9a7 7 0 0 1 7 7"/>');
  const ICON_RESET=iconSvg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>');
  const ICON_CHEVRON=iconSvg('<path d="M6 9l6 6 6-6"/>');
  const ICON_AC_DUO='<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="currentColor" fill-opacity=".14"/><path d="M12 4v16M5.07 8l13.86 8M5.07 16l13.86-8M9.5 5.5L12 8l2.5-2.5M9.5 18.5L12 16l2.5 2.5" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_CLOCK_DUO='<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity=".14" stroke="currentColor" stroke-width="1.65"/><path d="M12 7.5v4.5l3 1.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const style=make('style');style.id='wayon-aircon-spatial';style.textContent=`
    :root,:root[data-skin="spatial"]{
      --aircon-surface:var(--wayon-skin-glass-bg,rgba(255,255,255,0.74));
      --aircon-surface-strong:var(--wayon-skin-glass-strong,rgba(255,255,255,0.88));
      --aircon-surface-subtle:var(--wayon-skin-glass-subtle,rgba(255,255,255,0.54));
      --aircon-blur:var(--wayon-skin-glass-blur,blur(22px) saturate(170%));
      --aircon-btn-bg:rgba(255,255,255,0.68);
      --aircon-btn-hover:rgba(255,255,255,0.92);
      --aircon-btn-fg:var(--wayon-skin-ink-2,#2A3242);
      --aircon-btn-hover-fg:var(--wayon-skin-ink,#14171F);
      --aircon-border:var(--wayon-skin-border,rgba(255,255,255,0.72));
      --aircon-hairline:var(--wayon-skin-hairline,rgba(15,23,42,0.08));
      --aircon-rim:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,0.94));
      --aircon-cta-bg:var(--wayon-skin-cta-bg,#181C24);
      --aircon-cta-hover:var(--wayon-skin-cta-hover,#252B37);
      --aircon-cta-fg:var(--wayon-skin-cta-fg,#FFFFFF);
      --aircon-cta-rim:inset 0 1px 0 rgba(255,255,255,0.16);
      --aircon-accent:var(--wayon-skin-accent,#181C24);
      --aircon-accent-soft:var(--wayon-skin-accent-soft,rgba(20,23,31,0.065));
      --aircon-cta-shadow:0 4px 12px -4px rgba(15,23,42,0.28);
      --aircon-card-shadow:var(--wayon-skin-shadow-panel,0 10px 32px -12px rgba(15,23,42,0.08),0 2px 8px -2px rgba(15,23,42,0.04));
      --aircon-head-shadow:var(--wayon-skin-shadow-panel,0 10px 32px -12px rgba(15,23,42,0.08),0 2px 8px -2px rgba(15,23,42,0.04));
      --aircon-done-bg:rgba(21,128,61,0.12);
      --aircon-done-hover:rgba(21,128,61,0.18);
      --aircon-done-fg:#116A32;
      --aircon-done-hover-fg:#0E5428;
      --aircon-done-border:rgba(21,128,61,0.26);
      --aircon-bad:#DC2626;
      --aircon-bad-hover:#B91C1C;
      --aircon-bad-fg:#FFFFFF;
      --aircon-chev:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%233A4252%22%20stroke-width%3D%222.4%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpolyline%20points%3D%226%209%2012%2015%2018%209%22%2F%3E%3C%2Fsvg%3E");
      --aircon-code-bg:rgba(255,255,255,0.58);
      --aircon-r-bar:var(--wayon-r-bar,18px);
      --aircon-r-card:var(--wayon-r-card,18px);
      --aircon-r-inner:var(--wayon-r-inner,12px);
      --aircon-r-btn:var(--wayon-r-btn,999px);
    }
    @media(prefers-color-scheme:dark){
      :root:not([data-theme="light"]){
        --aircon-surface:var(--wayon-skin-glass-bg,rgba(24,29,39,0.76));
        --aircon-surface-strong:var(--wayon-skin-glass-strong,rgba(31,38,50,0.88));
        --aircon-surface-subtle:var(--wayon-skin-glass-subtle,rgba(24,29,39,0.56));
        --aircon-btn-bg:rgba(255,255,255,0.08);
        --aircon-btn-hover:rgba(255,255,255,0.15);
        --aircon-btn-fg:var(--wayon-skin-ink-2,#C8D1DF);
        --aircon-btn-hover-fg:var(--wayon-skin-ink,#F2F5F9);
        --aircon-border:var(--wayon-skin-border,rgba(255,255,255,0.10));
        --aircon-hairline:var(--wayon-skin-hairline,rgba(255,255,255,0.09));
        --aircon-rim:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,0.13));
        --aircon-cta-bg:var(--wayon-skin-cta-bg,#F2F5F9);
        --aircon-cta-hover:var(--wayon-skin-cta-hover,#FFFFFF);
        --aircon-cta-fg:var(--wayon-skin-cta-fg,#11151D);
        --aircon-cta-rim:inset 0 1px 0 rgba(255,255,255,0.65);
        --aircon-accent:var(--wayon-skin-accent,#E8EEF8);
        --aircon-accent-soft:var(--wayon-skin-accent-soft,rgba(232,238,248,0.10));
        --aircon-cta-shadow:0 4px 14px -4px rgba(0,0,0,0.50);
        --aircon-card-shadow:var(--wayon-skin-shadow-panel,0 12px 34px -12px rgba(0,0,0,0.46),0 2px 8px -2px rgba(0,0,0,0.32));
        --aircon-head-shadow:var(--wayon-skin-shadow-panel,0 12px 34px -12px rgba(0,0,0,0.46),0 2px 8px -2px rgba(0,0,0,0.32));
        --aircon-done-bg:rgba(74,222,128,0.16);
        --aircon-done-hover:rgba(74,222,128,0.24);
        --aircon-done-fg:#6EE7B7;
        --aircon-done-hover-fg:#A7F3D0;
        --aircon-done-border:rgba(110,231,183,0.30);
        --aircon-bad:#F87171;
        --aircon-bad-hover:#FCA5A5;
        --aircon-bad-fg:#11151D;
        --aircon-chev:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%23C8D1DF%22%20stroke-width%3D%222.4%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpolyline%20points%3D%226%209%2012%2015%2018%209%22%2F%3E%3C%2Fsvg%3E");
        --aircon-code-bg:rgba(13,17,23,0.52);
      }
    }
    :root[data-theme="dark"]{
      --aircon-surface:var(--wayon-skin-glass-bg,rgba(24,29,39,0.76));
      --aircon-surface-strong:var(--wayon-skin-glass-strong,rgba(31,38,50,0.88));
      --aircon-surface-subtle:var(--wayon-skin-glass-subtle,rgba(24,29,39,0.56));
      --aircon-btn-bg:rgba(255,255,255,0.08);
      --aircon-btn-hover:rgba(255,255,255,0.15);
      --aircon-btn-fg:var(--wayon-skin-ink-2,#C8D1DF);
      --aircon-btn-hover-fg:var(--wayon-skin-ink,#F2F5F9);
      --aircon-border:var(--wayon-skin-border,rgba(255,255,255,0.10));
      --aircon-hairline:var(--wayon-skin-hairline,rgba(255,255,255,0.09));
      --aircon-rim:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,0.13));
      --aircon-cta-bg:var(--wayon-skin-cta-bg,#F2F5F9);
      --aircon-cta-hover:var(--wayon-skin-cta-hover,#FFFFFF);
      --aircon-cta-fg:var(--wayon-skin-cta-fg,#11151D);
      --aircon-cta-rim:inset 0 1px 0 rgba(255,255,255,0.65);
      --aircon-accent:var(--wayon-skin-accent,#E8EEF8);
      --aircon-accent-soft:var(--wayon-skin-accent-soft,rgba(232,238,248,0.10));
      --aircon-cta-shadow:0 4px 14px -4px rgba(0,0,0,0.50);
      --aircon-card-shadow:var(--wayon-skin-shadow-panel,0 12px 34px -12px rgba(0,0,0,0.46),0 2px 8px -2px rgba(0,0,0,0.32));
      --aircon-head-shadow:var(--wayon-skin-shadow-panel,0 12px 34px -12px rgba(0,0,0,0.46),0 2px 8px -2px rgba(0,0,0,0.32));
      --aircon-done-bg:rgba(74,222,128,0.16);
      --aircon-done-hover:rgba(74,222,128,0.24);
      --aircon-done-fg:#6EE7B7;
      --aircon-done-hover-fg:#A7F3D0;
      --aircon-done-border:rgba(110,231,183,0.30);
      --aircon-bad:#F87171;
      --aircon-bad-hover:#FCA5A5;
      --aircon-bad-fg:#11151D;
      --aircon-chev:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%23C8D1DF%22%20stroke-width%3D%222.4%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpolyline%20points%3D%226%209%2012%2015%2018%209%22%2F%3E%3C%2Fsvg%3E");
      --aircon-code-bg:rgba(13,17,23,0.52);
    }
    #nav-aircon:before{display:none!important}#nav-aircon svg{width:19px;height:19px;flex:none}
    body[data-aircon-open] #tabs button:not(#nav-aircon){background:transparent!important;color:var(--fg-secondary)!important}
    body[data-aircon-open] #list,body[data-aircon-open] .workspace-top-bar,body[data-aircon-open] .workspace-sub-bar,body[data-aircon-open] #memo-panel,body[data-aircon-open] #feedback-panel,body[data-aircon-open] #mocks-panel,body[data-aircon-open] #ledger-panel,body[data-aircon-open] .sidebar-footer .bar{display:none!important}
    #aircon-panel{width:100%}#aircon-panel[hidden]{display:none!important}
    body.wayon-workbench section#aircon-panel .aircon-heading,#aircon-panel .aircon-heading{
      display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:nowrap;
      margin:0 0 14px;min-height:52px;padding:8px 12px!important;box-sizing:border-box;
      border-radius:var(--aircon-r-bar,18px)!important;
      background:var(--aircon-surface)!important;
      backdrop-filter:var(--aircon-blur);-webkit-backdrop-filter:var(--aircon-blur);
      border:1px solid var(--aircon-border)!important;
      box-shadow:var(--aircon-rim),var(--aircon-head-shadow)!important
    }
    .aircon-heading-main{display:inline-flex;align-items:center;gap:8px;min-width:0;flex:1 1 auto}
    .aircon-heading-actions{display:inline-flex;align-items:center;gap:6px;flex:none;margin-left:auto;padding-left:10px;border-left:1px solid var(--aircon-hairline)}
    .aircon-pill-status{display:inline-flex;align-items:center;gap:5px;font-size:12.5px;font-weight:550;color:var(--wayon-skin-muted,var(--muted,#636E82));white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;padding:0 6px;font-variant-numeric:tabular-nums}
    .aircon-pill-status svg{width:14px;height:14px;flex:none;color:var(--aircon-btn-fg)}
    .aircon-pill-status[data-copied]{color:var(--aircon-done-fg)}
    .aircon-pill-status[data-copied] svg{color:var(--aircon-done-fg)}
    .aircon-heading select{
      max-width:100%;min-height:34px;height:34px;border:1px solid var(--aircon-hairline);
      border-radius:var(--aircon-r-btn,999px);
      background-color:var(--aircon-btn-bg);
      background-image:var(--aircon-chev);
      background-repeat:no-repeat;background-position:right 12px center;background-size:11px 11px;
      color:var(--aircon-btn-hover-fg);padding:0 32px 0 14px;font:550 13px/1 var(--sans,inherit);
      box-shadow:var(--aircon-rim);appearance:none;-webkit-appearance:none;cursor:pointer;
      transition:background-color .16s cubic-bezier(.23,1,.32,1),border-color .16s cubic-bezier(.23,1,.32,1)
    }
    .aircon-heading select:hover{background-color:var(--aircon-btn-hover)}
    .aircon-heading select:focus-visible{outline:2px solid var(--aircon-accent)!important;outline-offset:2px!important}
    /* Unified 34x34px circular frosted glass buttons (fixes Bug #5 square-vs-circle clash) */
    body.wayon-workbench section#aircon-panel .aircon-icon-btn,
    body.wayon-workbench section#aircon-panel #aircon-back.aircon-icon-btn,
    body.wayon-workbench section#aircon-panel #aircon-undo.aircon-icon-btn,
    body.wayon-workbench section#aircon-panel #aircon-reset.aircon-icon-btn,
    body.wayon-workbench section#aircon-panel #aircon-copy.aircon-icon-btn,
    #aircon-panel .aircon-icon-btn{
      display:inline-flex!important;align-items:center!important;justify-content:center!important;
      width:34px!important;min-width:34px!important;height:34px!important;min-height:34px!important;
      padding:0!important;border:0!important;border-radius:999px!important;
      background:var(--aircon-btn-bg)!important;color:var(--aircon-btn-fg)!important;
      backdrop-filter:blur(14px) saturate(160%);-webkit-backdrop-filter:blur(14px) saturate(160%);
      cursor:pointer;flex:none;
      box-shadow:var(--aircon-rim),0 0 0 1px var(--aircon-hairline)!important;
      transition:background-color .16s cubic-bezier(.23,1,.32,1),color .16s cubic-bezier(.23,1,.32,1),box-shadow .16s cubic-bezier(.23,1,.32,1),transform .16s cubic-bezier(.23,1,.32,1)
    }
    body.wayon-workbench section#aircon-panel .aircon-icon-btn[hidden],#aircon-panel .aircon-icon-btn[hidden]{display:none!important}
    body.wayon-workbench section#aircon-panel .aircon-icon-btn svg,#aircon-panel .aircon-icon-btn svg{width:16px!important;height:16px!important;stroke-width:1.75!important;pointer-events:none;flex:none}
    body.wayon-workbench section#aircon-panel .aircon-icon-btn:active,#aircon-panel .aircon-icon-btn:active{transform:scale(.96)}
    @media(hover:hover){
      body.wayon-workbench section#aircon-panel .aircon-icon-btn:hover,
      body.wayon-workbench section#aircon-panel #aircon-back.aircon-icon-btn:hover,
      body.wayon-workbench section#aircon-panel #aircon-undo.aircon-icon-btn:hover,
      body.wayon-workbench section#aircon-panel #aircon-reset.aircon-icon-btn:hover,
      #aircon-panel .aircon-icon-btn:hover{
        background:var(--aircon-btn-hover)!important;
        color:var(--aircon-btn-hover-fg)!important;
        box-shadow:var(--aircon-rim),0 0 0 1px var(--aircon-hairline),0 3px 10px -4px rgba(15,23,42,0.16)!important
      }
    }
    body.wayon-workbench section#aircon-panel #aircon-copy.aircon-icon-btn:not([data-state="error"]),
    #aircon-panel #aircon-copy.aircon-icon-btn:not([data-state="error"]){
      background:var(--aircon-cta-bg)!important;color:var(--aircon-cta-fg)!important;
      box-shadow:var(--aircon-cta-rim),var(--aircon-cta-shadow)!important
    }
    @media(hover:hover){
      body.wayon-workbench section#aircon-panel #aircon-copy.aircon-icon-btn:not([data-state="error"]):hover,
      #aircon-panel #aircon-copy.aircon-icon-btn:not([data-state="error"]):hover{
        background:var(--aircon-cta-hover)!important;color:var(--aircon-cta-fg)!important;
        box-shadow:var(--aircon-cta-rim),0 6px 16px -4px rgba(15,23,42,0.34)!important
      }
    }
    body.wayon-workbench section#aircon-panel #aircon-copy.aircon-icon-btn[data-state="error"],
    #aircon-panel #aircon-copy.aircon-icon-btn[data-state="error"]{
      background:var(--aircon-bad)!important;color:var(--aircon-bad-fg)!important;
      box-shadow:0 2px 8px -2px rgba(220,38,38,0.38)!important
    }
    @media(hover:hover){
      body.wayon-workbench section#aircon-panel #aircon-copy.aircon-icon-btn[data-state="error"]:hover,
      #aircon-panel #aircon-copy.aircon-icon-btn[data-state="error"]:hover{
        background:var(--aircon-bad-hover)!important;color:var(--aircon-bad-fg)!important
      }
    }
    body.wayon-workbench section#aircon-panel .aircon-icon-btn:focus-visible,#aircon-panel .aircon-icon-btn:focus-visible{outline:2px solid var(--aircon-accent)!important;outline-offset:2px!important}
    /* Inline notice-topbar .ux-aircon-copy unified to 34x34px circular button matching search icon */
    body.wayon-workbench .ux-aircon{border-radius:0!important;border:0!important;background:transparent!important;box-shadow:none!important}
    body.wayon-workbench .ux-aircon .ux-aircon-copy{
      display:inline-flex!important;align-items:center!important;justify-content:center!important;
      border-radius:999px!important;width:34px!important;height:34px!important;min-width:34px!important;min-height:34px!important;padding:0!important;
      backdrop-filter:blur(14px) saturate(160%);-webkit-backdrop-filter:blur(14px) saturate(160%);
      transition:background-color .16s cubic-bezier(.23,1,.32,1),color .16s cubic-bezier(.23,1,.32,1),border-color .16s cubic-bezier(.23,1,.32,1),box-shadow .16s cubic-bezier(.23,1,.32,1),transform .16s cubic-bezier(.23,1,.32,1)
    }
    body.wayon-workbench .ux-aircon .ux-aircon-copy svg{width:16px!important;height:16px!important;stroke-width:1.75!important;flex:none}
    body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon:not([data-multi]):not([data-copied]) button.ux-aircon-copy,
    body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon .ux-aircon-item:not([data-copied]) button.ux-aircon-copy,
    body.wayon-workbench .ux-aircon:not([data-multi]):not([data-copied]) button.ux-aircon-copy,
    body.wayon-workbench .ux-aircon .ux-aircon-item:not([data-copied]) button.ux-aircon-copy{
      background:var(--aircon-cta-bg)!important;color:var(--aircon-cta-fg)!important;border:0!important;
      box-shadow:var(--aircon-cta-rim),var(--aircon-cta-shadow)!important
    }
    @media(hover:hover){
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon:not([data-multi]):not([data-copied]) button.ux-aircon-copy:hover,
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon .ux-aircon-item:not([data-copied]) button.ux-aircon-copy:hover,
      body.wayon-workbench .ux-aircon:not([data-multi]):not([data-copied]) button.ux-aircon-copy:hover,
      body.wayon-workbench .ux-aircon .ux-aircon-item:not([data-copied]) button.ux-aircon-copy:hover{
        background:var(--aircon-cta-hover)!important;color:var(--aircon-cta-fg)!important
      }
    }
    body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon[data-copied]:not([data-multi]) button.ux-aircon-copy,
    body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon .ux-aircon-item[data-copied] button.ux-aircon-copy,
    body.wayon-workbench .ux-aircon[data-copied]:not([data-multi]) button.ux-aircon-copy,
    body.wayon-workbench .ux-aircon .ux-aircon-item[data-copied] button.ux-aircon-copy{
      background:var(--aircon-done-bg)!important;color:var(--aircon-done-fg)!important;
      border:1px solid var(--aircon-done-border)!important;box-shadow:none!important
    }
    @media(hover:hover){
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon[data-copied]:not([data-multi]) button.ux-aircon-copy:hover,
      body.wayon-workbench[data-mode="notice"] .main-content>.ux-topbar-panel>.ux-aircon .ux-aircon-item[data-copied] button.ux-aircon-copy:hover,
      body.wayon-workbench .ux-aircon[data-copied]:not([data-multi]) button.ux-aircon-copy:hover,
      body.wayon-workbench .ux-aircon .ux-aircon-item[data-copied] button.ux-aircon-copy:hover{
        background:var(--aircon-done-hover)!important;color:var(--aircon-done-hover-fg)!important;
        border-color:var(--aircon-done-fg)!important
      }
    }
    @media(prefers-reduced-motion:reduce){#aircon-panel .aircon-icon-btn,#aircon-panel .aircon-expand svg,.ux-aircon .ux-aircon-copy{transition:none!important}}
    @media(max-width:599px),(pointer:coarse){
      body.wayon-workbench section#aircon-panel .aircon-icon-btn,
      body.wayon-workbench section#aircon-panel #aircon-back.aircon-icon-btn,
      body.wayon-workbench section#aircon-panel #aircon-undo.aircon-icon-btn,
      body.wayon-workbench section#aircon-panel #aircon-reset.aircon-icon-btn,
      body.wayon-workbench section#aircon-panel #aircon-copy.aircon-icon-btn,
      #aircon-panel .aircon-icon-btn{width:40px!important;min-width:40px!important;height:40px!important;min-height:40px!important}
      body.wayon-workbench .ux-aircon .ux-aircon-copy{width:40px!important;min-width:40px!important;height:40px!important;min-height:40px!important}
      #aircon-panel .aircon-shortcut-hint{display:none!important}
    }
    body.wayon-workbench section#aircon-panel .aircon-card:not(.folded),
    body.wayon-workbench section#aircon-panel .aircon-card.folded,
    #aircon-panel .aircon-card{
      border-radius:var(--aircon-r-card,18px)!important;
      background:var(--aircon-surface)!important;
      backdrop-filter:var(--aircon-blur);-webkit-backdrop-filter:var(--aircon-blur);
      border:1px solid var(--aircon-border)!important;
      box-shadow:var(--aircon-rim),var(--aircon-card-shadow)!important
    }
    body.wayon-workbench section#aircon-panel .aircon-empty,#aircon-panel .aircon-empty{
      border-radius:var(--aircon-r-card,18px)!important;padding:26px;border:1px solid var(--aircon-border)!important;
      background:var(--aircon-surface)!important;color:var(--wayon-skin-muted,var(--muted));font-size:14px;text-align:center;
      backdrop-filter:var(--aircon-blur);-webkit-backdrop-filter:var(--aircon-blur);
      box-shadow:var(--aircon-rim),var(--aircon-card-shadow)!important
    }
    #aircon-panel pre,#aircon-panel .aircon-editor{box-sizing:border-box;width:100%;margin:12px 0 0;padding:14px 16px;border:1px solid var(--aircon-hairline);border-radius:var(--aircon-r-inner,12px)!important;background:var(--aircon-code-bg);color:var(--wayon-skin-ink,var(--fg));font:15px/1.8 var(--sans);white-space:pre-wrap;overflow-wrap:anywhere;resize:vertical}
    #aircon-panel .aircon-editor{field-sizing:content;height:auto;min-block-size:5lh;max-block-size:24lh}
    #aircon-panel .aircon-editor:focus{outline:none;border-color:var(--aircon-accent)!important;box-shadow:0 0 0 3px var(--aircon-accent-soft)!important}
    #aircon-panel .aircon-card .head{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .aircon-head-title{display:inline-flex;align-items:center;gap:7px}
    .aircon-head-title svg{width:18px;height:18px;flex:none;color:var(--aircon-btn-fg)}
    #aircon-panel .aircon-card.folded{padding:0!important;display:block!important;height:auto;min-height:50px}
    #aircon-panel summary.aircon-summary{display:flex;align-items:center;justify-content:space-between;gap:10px;cursor:pointer;padding:10px 14px 10px 18px;min-height:50px;list-style:none;font-size:14px;font-weight:550;color:var(--wayon-skin-ink,var(--fg))}
    #aircon-panel summary.aircon-summary::-webkit-details-marker{display:none}
    #aircon-panel .aircon-summary-text{font-variant-numeric:tabular-nums;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
    #aircon-panel .aircon-expand{width:34px!important;min-width:34px!important;height:34px!important;min-height:34px!important;pointer-events:none}
    #aircon-panel .aircon-expand svg{transition:transform .18s cubic-bezier(.23,1,.32,1)}
    #aircon-panel details[open] .aircon-expand svg{transform:rotate(180deg)}
    #aircon-panel .aircon-detail{padding:0 18px 18px}#aircon-panel .aircon-feedback{font-size:13px;color:var(--aircon-bad);margin:10px 0 0}
    #aircon-panel .aircon-feedback:empty{display:none}
    #aircon-panel .aircon-shortcut-hint{margin:10px 0 0;font-size:12px;color:var(--wayon-skin-muted,var(--muted));line-height:1.4}
    @media print{
      #aircon-panel .aircon-heading,#aircon-panel .aircon-card,#aircon-panel .aircon-empty{background:#FFFFFF!important;color:#000000!important;border:1px solid #CCCCCC!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
      #aircon-panel .aircon-editor,#aircon-panel pre{background:#FFFFFF!important;color:#000000!important;border:1px solid #CCCCCC!important}
      #aircon-panel .aircon-icon-btn,#aircon-panel .aircon-shortcut-hint{display:none!important}
    }
  `;document.head.append(style);
  function copyText(text,ok,fail) {
    const area=make('textarea');area.value=text;area.setAttribute('aria-label','空调加时申请文本');
    area.style.cssText='position:fixed;left:-9999px;top:0';document.body.append(area);area.select?.();
    try{if(document.execCommand('copy')){area.remove();ok();return;}}catch{}
    area.remove();
    try{Promise.resolve(navigator.clipboard.writeText(text)).then(ok,fail);}catch{fail();}
  }
  const syncNoticeAirconTips=()=>{
    const buttons=document.querySelectorAll?.('.ux-aircon button.ux-aircon-copy')||[];
    for(const btn of buttons){
      const tip=btn.getAttribute?.('aria-label')||btn.title||'复制';
      if(btn.dataset&&!btn.dataset.tip&&tip)btn.dataset.tip=tip;
      const svgEl=btn.querySelector?.('svg');
      if(svgEl&&svgEl.getAttribute?.('stroke-width')!=='1.75')svgEl.setAttribute('stroke-width','1.75');
    }
    const spans=document.querySelectorAll?.('.ux-aircon span:not(.ux-aircon-sep)')||[];
    for(const span of spans){
      const text=String(span.textContent||'').trim();
      if(text==='周末已于周五合并申请 · 可选其他日期'){
        span.textContent='周末已并周五申请 · 改期';
        if(!span.title)span.title='周末已于周五合并申请 · 点击可选其他日期';
      }
    }
  };
  function render() {
    if(!root || !isOpen)return;
    const snapshot=data();lastSnapshot=JSON.stringify([snapshot._sess,snapshot._schedule_status,snapshot._aircon_schedule]);
    root.replaceChildren();watch(selected);triggerCopy=null;
    const request=buildRequest(snapshot,selected);
    const saved=request.status==='ready'?read(selected)[request.id]:null;
    const copied=request.status==='ready'&&saved?.signature===request.text&&saved.copied_at;

    const heading=make('div','aircon-heading');
    const headingMain=make('div','aircon-heading-main');
    const backBtn=make('button','aircon-back aircon-icon-btn wayon-icon-btn');
    backBtn.type='button';backBtn.id='aircon-back';
    backBtn.title='返回通知 (Esc)';backBtn.setAttribute('aria-label','返回通知');backBtn.setAttribute('data-tip','返回通知 (Esc)');
    backBtn.innerHTML=ICON_BACK;
    backBtn.onclick=()=>closePanel();
    const picker=make('select');picker.id='aircon-day-picker';picker.setAttribute('aria-label','空调开启日期');
    const today=new Date(new Date().getTime()+8*3600000).toISOString().slice(0,10);
    const dates=[...new Set([today,shift(today,1),selected,...Object.keys(snapshot._sess||{}),...Object.keys(snapshot._aircon_schedule||{})])].filter(iso).sort();
    for(const day of dates){const o=make('option','',(day===today?'今天 · ':day===shift(today,1)?'明天 · ':'')+label(day));o.value=day;o.selected=day===selected;picker.append(o);}
    picker.onchange=()=>{flushDraftSync(selected);selected=picker.value;watch(selected,true);render();};
    headingMain.append(backBtn,picker);
    if(request.status==='ready'){
      const pillStatus=make('span','aircon-pill-status');pillStatus.title=copied?'已复制于 '+copied:'空调加时 C1108';pillStatus.setAttribute('aria-label',pillStatus.title);pillStatus.innerHTML=ICON_CLOCK_DUO;pillStatus.append(make('span','',copied?'✓ '+copied:'C1108'));
      if(copied)pillStatus.setAttribute('data-copied','');
      headingMain.append(pillStatus);
    }
    heading.append(headingMain);
    if(request.status!=='ready') {
      root.append(heading);
      const text=request.status==='none'?'无需加时':'课表待刷新';
      const empty=make('div','aircon-empty',text);empty.setAttribute('role','status');root.append(empty);return;
    }

    const feedback=make('p','aircon-feedback');feedback.setAttribute('role','status');
    const currentText=activeText(selected,request);
    const editor=make('textarea','aircon-editor',currentText);editor.value=currentText;editor.rows=Math.max(5,currentText.split('\n').length+1);editor.setAttribute('aria-label','空调加时申请文本');
    const resetBtn=make('button','small aircon-icon-btn wayon-icon-btn');resetBtn.type='button';resetBtn.id='aircon-reset';resetBtn.hidden=currentText===request.text;
    resetBtn.title='重置';resetBtn.setAttribute('aria-label','重置');resetBtn.setAttribute('data-tip','重置');resetBtn.innerHTML=ICON_RESET;
    const draftDay=selected;
    let editorDirty=false;
    const syncDraft=(immediate=false)=>{
      cloud()?.remember?.(draftDay);
      writeDraft(draftDay,request.id,request.text,editor.value);
      resetBtn.hidden=editor.value===request.text;
      scheduleDraftSync(draftDay,immediate);
    };
    editor.oninput=()=>{editorDirty=true;syncDraft(false);};
    editor.onchange=()=>{if(editorDirty){editorDirty=false;syncDraft(true);}};
    editor.onblur=()=>{
      if(editorDirty){editorDirty=false;syncDraft(true);}
      else flushDraftSync(draftDay);
      if(deferredRender){deferredRender=false;if(isOpen&&selected===draftDay)render();}
    };
    resetBtn.onclick=()=>{editorDirty=false;editor.value=request.text;editor.textContent=request.text;syncDraft(true);};
    const copyLabel=copied?'再次复制':'复制';
    const copyTip=copyLabel+' (⌘/Ctrl+Enter)';
    const button=make('button','copy aircon-icon-btn wayon-icon-btn pri');button.type='button';button.id='aircon-copy';
    button.title=copyTip;button.setAttribute('aria-label',copyLabel);button.setAttribute('data-tip',copyTip);
    button.innerHTML=ICON_COPY;
    const doCopy=()=>{const copyTarget=selected;const payload=editor.value||request.text;copyText(payload,()=>{
      // A schedule refresh during the permission prompt must not mark a different version as copied.
      flushDraftSync(copyTarget);
      mutateMarks(copyTarget,marks=>{marks[request.id]={signature:request.text,copied_at:new Date().toLocaleTimeString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false,hour:'2-digit',minute:'2-digit'})};});
      render();
    },()=>{button.setAttribute('data-state','error');button.title='重试复制';button.setAttribute('aria-label','重试复制');button.setAttribute('data-tip','重试复制');feedback.textContent='请手动复制';});};
    button.onclick=doCopy;
    triggerCopy=doCopy;

    const headingActions=make('div','aircon-heading-actions');
    headingActions.append(resetBtn);
    if(copied){
      const undo=make('button','small aircon-icon-btn wayon-icon-btn');undo.type='button';undo.id='aircon-undo';
      undo.title='撤销';undo.setAttribute('aria-label','撤销');undo.setAttribute('data-tip','撤销');
      undo.innerHTML=ICON_UNDO;
      undo.onclick=()=>{mutateMarks(selected,marks=>{delete marks[request.id];});render();};
      headingActions.append(undo);
    }
    headingActions.append(button);
    heading.append(headingActions);
    root.append(heading);

    const card=make(copied?'details':'div','item aircon-card'+(copied?' copied folded':''));
    if(copied){
      const summary=make('summary','aircon-summary');
      summary.title='展开';summary.setAttribute('aria-label','展开');summary.setAttribute('data-tip','展开');
      const dayText=request.days.map(shortDay).join('-');
      const timeWin=extractWindow(currentText)||extractWindow(request.text);
      const sumParts=['C1108',dayText];
      if(timeWin)sumParts.push(timeWin);
      sumParts.push('✓ '+copied);
      const sumText=make('span','aircon-summary-text',sumParts.join(' · '));
      const expandIcon=make('span','aircon-expand aircon-icon-btn');expandIcon.setAttribute('aria-hidden','true');expandIcon.innerHTML=ICON_CHEVRON;
      summary.append(sumText,expandIcon);
      card.append(summary);
    }
    const content=make('div',copied?'aircon-detail':'');const head=make('div','head');
    const acName=make('div','name aircon-head-title');acName.innerHTML=ICON_AC_DUO;acName.append(make('span','','C1108 · 空调加时'));head.append(acName,make('div','meta',request.days.map(label).join('/')));
    const hint=make('div','aircon-shortcut-hint','⌘/Ctrl + Enter 一键复制 · Esc 返回通知');
    content.append(head,editor,feedback,hint);card.append(content);root.append(card);
  }
  openPanel=day=>{
    mount();
    if(iso(day))selected=day;
    else if(!iso(selected))selected=shift(new Date(new Date().getTime()+8*3600000).toISOString().slice(0,10),1);
    isOpen=true;deferredRender=false;document.body.dataset.airconOpen='true';if(root)root.hidden=false;
    const button=document.getElementById('nav-aircon');if(button){button.classList.add('on');button.setAttribute('aria-pressed','true');}
    watch(selected,true);
    render();
  };
  function mount() {
    syncNoticeAirconTips();
    const tabs=document.getElementById('tabs'),list=document.getElementById('list');if(!tabs || !list)return;
    if(!root){root=make('section');root.id='aircon-panel';root.hidden=true;root.setAttribute('aria-label','空调加时');list.before(root);}
    // Keep the cloud notice above the panel, matching the other views.
    const notice=list.parentNode&&[...list.parentNode.children].find(e=>e.classList.contains('wayon-sync-notice'));
    if(notice&&root.compareDocumentPosition(notice)&Node.DOCUMENT_POSITION_FOLLOWING)notice.after(root);
    if(!document.getElementById('nav-aircon')) {
      const button=make('button','wayon-icon-control'+(isOpen?' on':''));button.id='nav-aircon';button.type='button';button.title='空调加时';button.setAttribute('aria-label','空调加时');button.setAttribute('data-tip','空调加时');button.setAttribute('aria-pressed',String(isOpen));
      button.innerHTML=ICON_AC_DUO;
      button.onclick=()=>openPanel();tabs.append(button);
    }
    if(isOpen){watch(selected);if(lastSnapshot!==JSON.stringify([data()._sess,data()._schedule_status,data()._aircon_schedule]))render();}
  }
  closePanel=()=>{
    flushDraftSync();lastWatchedDay='';deferredRender=false;triggerCopy=null;
    if(!isOpen && !document.body.dataset.airconOpen)return;
    isOpen=false;if(root)root.hidden=true;delete document.body.dataset.airconOpen;
    const ac=document.getElementById('nav-aircon');ac?.classList.remove('on');ac?.setAttribute('aria-pressed','false');
  };
  function start() {
    selected=shift(new Date(new Date().getTime()+8*3600000).toISOString().slice(0,10),1);mount();
    document.addEventListener('click',event=>{
      const nav=event.target.closest?.('#tabs button');
      if(isOpen && nav && nav.id!=='nav-aircon')closePanel();
    },true);
    document.addEventListener?.('keydown',event=>{
      if(!isOpen || !event || event.defaultPrevented || event.isComposing || event.keyCode===229)return;
      if(document.querySelector?.('dialog[open], .vx-overlay'))return;
      if(event.key==='Escape' && !event.ctrlKey && !event.metaKey && !event.altKey){
        event.preventDefault?.();
        closePanel();
        return;
      }
      if((event.metaKey || event.ctrlKey) && !event.altKey && event.key==='Enter' && typeof triggerCopy==='function'){
        event.preventDefault?.();
        triggerCopy();
      }
    });
    window.addEventListener?.('wayon-refresh-updated',()=>{if(isOpen)render();});
    window.addEventListener?.('pagehide',()=>flushDraftSync());
    document.addEventListener?.('visibilitychange',()=>{if(document.hidden)flushDraftSync();});
    new MutationObserver(records=>{
      if(Array.isArray(records)&&records.length&&document.getElementById('nav-aircon')&&root?.parentNode){
        const relevant=records.some(r=>{const el=r.target?.nodeType===1?r.target:r.target?.parentElement;return el===document.body||Boolean(el?.closest?.('#tabs, #list, .ux-topbar-panel'));});
        if(!relevant)return;
      }
      mount();
    }).observe(document.body,{childList:true,subtree:true});
    new MutationObserver(()=>{
      const ds=document.body.dataset||{};
      if(isOpen && (ds.memoOpen || ds.feedbackOpen || ds.mocksOpen || ds.ledgerOpen))closePanel();
    }).observe(document.body,{attributes:true,attributeFilter:['data-memo-open','data-feedback-open','data-mocks-open','data-ledger-open']});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
