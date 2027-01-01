/* Read-only homework and schedule refresh through the authenticated backend. No teaching mutations. */
(() => {
  if (window.wayonWorkflowTools || !document.body.classList.contains('wayon-workbench')) return;
  window.wayonWorkflowTools = true;
  const workflowUrl = 'https://github.com/wjdeggzh0316-tech/Wayon/actions/workflows/wayon_completion_refresh.yml';
  const svg = path => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
  const refreshIcon = svg('<circle cx="12" cy="12" r="8" fill="#DCEBFA" stroke="none"/><path d="M20 7v5h-5M4 17v-5h5" stroke="#0F6CBD"/><path d="M6.1 6a8 8 0 0 1 13.2 3M4.7 15A8 8 0 0 0 18 18"/>');
  const listIcon = svg('<rect x="2.5" y="3.5" width="19" height="17" rx="3" fill="#EBF3FC" stroke="none"/><path d="m4.5 7 1.2 1.2L8 5.8M10.5 7H19.5M4.5 12l1.2 1.2L8 10.8M10.5 12H19.5M4.5 17l1.2 1.2L8 15.8M10.5 17H19.5"/><path d="m4.5 7 1.2 1.2L8 5.8M4.5 12l1.2 1.2L8 10.8M4.5 17l1.2 1.2L8 15.8" stroke="#0F6CBD"/>');
  const closeIcon = svg('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>');
  const infoIcon = svg('<circle cx="12" cy="12" r="9" fill="#EBF3FC" stroke="#185ABD"/><path d="M12 11v5.5" stroke="#185ABD"/><circle cx="12" cy="7.6" r="1" fill="#185ABD" stroke="none"/>');
  const guideIconMap = {
    'tab-plan': svg('<rect x="3" y="4" width="18" height="16" rx="2.5" fill="#EBF3FC" stroke="currentColor"/><path d="M8 2.5v3M16 2.5v3M3 9.5h18" stroke="#0F6CBD"/><path d="M8 13.5h8M8 16.8h5"/>'),
    'tab-chasing': svg('<circle cx="12" cy="12" r="8.5" fill="#FEF3C7" stroke="#C26B00"/><path d="M12 7.5v4.8l3 2" stroke="#C26B00"/>'),
    'tab-done': svg('<rect x="3.5" y="3.5" width="17" height="17" rx="3" fill="#E6F4EA" stroke="#107C41"/><path d="M7.5 12.2l3 3 6-6.2" stroke="#107C41"/>'),
    'tab-quiz': svg('<path d="M4.5 5.5h6.5a2 2 0 0 1 2 2v11.5a1.5 1.5 0 0 0-1.5-1.5h-7z" fill="#EBF3FC" stroke="currentColor"/><path d="M19.5 5.5H13a2 2 0 0 0-2 2v11.5a1.5 1.5 0 0 1 1.5-1.5h7z" fill="#FFFFFF" stroke="#0F6CBD"/>'),
    'nav-notice': svg('<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z" fill="#EBF3FC" stroke="currentColor"/><path d="M4.5 7l7.5 5.5L19.5 7" stroke="#0F6CBD"/>'),
    'nav-rooms': svg('<rect x="3.5" y="4" width="17" height="16" rx="2.5" fill="#EBF3FC" stroke="currentColor"/><path d="M12 4v16M3.5 12h8.5" stroke="#0F6CBD"/><path d="M15.5 8.5h2M15.5 15.5h2"/>'),
  };
  const style = document.createElement('style');
  style.textContent = `
    .wayon-workbench #workflow-tools{display:flex;align-items:center;gap:6px;flex:none}
    .wayon-workbench .workflow-icon{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;border:1px solid #DCE2EC;border-radius:var(--wayon-r-pill,999px);background:#FFFFFF;color:#2F3A4A;cursor:pointer;text-decoration:none;touch-action:manipulation;box-shadow:0 1px 2px rgba(15,35,65,.04);transition:color .15s cubic-bezier(.23,1,.32,1),border-color .15s cubic-bezier(.23,1,.32,1),background-color .15s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
    @media(hover:hover) and (pointer:fine){
      .wayon-workbench .workflow-icon:hover:not(:disabled){color:#185ABD;border-color:#B5CEF0;background:#EBF3FC}
      .wayon-workbench .schedule-refresh-btn:hover:not(:disabled){background:#115EA3;border-color:#115EA3;color:#FFFFFF}
      .wayon-workbench .schedule-refresh-btn:hover:not(:disabled) svg circle{fill:rgba(255,255,255,.22)}
      .wayon-workbench .schedule-refresh-btn:hover:not(:disabled) svg path{stroke:#FFFFFF}
      .wayon-workbench #workflow-guide li button:hover{background:#EBF3FC;border-color:#B5CEF0;color:#111827}
    }
    .wayon-workbench .workflow-icon svg{width:18px;height:18px;pointer-events:none}
    .wayon-workbench .schedule-refresh-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:36px;padding:0 14px;border:1px solid #0F6CBD;border-radius:var(--wayon-r-pill,999px);background:#0F6CBD;color:#FFFFFF;font:560 13px/1 var(--sans,inherit);letter-spacing:-.01em;white-space:nowrap;cursor:pointer;touch-action:manipulation;box-shadow:0 2px 6px rgba(15,108,189,.2);transition:background-color .15s cubic-bezier(.23,1,.32,1),border-color .15s cubic-bezier(.23,1,.32,1),color .15s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
    .wayon-workbench .schedule-refresh-btn svg circle{fill:rgba(255,255,255,.22)}
    .wayon-workbench .schedule-refresh-btn svg path{stroke:#FFFFFF}
    .wayon-workbench .schedule-refresh-btn:disabled,.wayon-workbench .workflow-icon:disabled{opacity:.58;cursor:default}
    .wayon-workbench .schedule-refresh-btn .schedule-refresh-icon{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;flex:none;pointer-events:none}
    .wayon-workbench .schedule-refresh-btn svg{width:16px;height:16px;pointer-events:none}
    @keyframes wayon-spin{to{transform:rotate(360deg)}}
    .wayon-workbench .schedule-refresh-btn[data-running="true"] svg,.wayon-workbench #completion-refresh[aria-busy="true"] svg{animation:wayon-spin .9s linear infinite}
    .wayon-workbench #workflow-guide:not([open]){display:none}
    .wayon-workbench #workflow-guide[open]{box-sizing:border-box;width:min(480px,calc(100vw - 32px));max-height:85vh;padding:20px 22px 22px;border:1px solid #DCE2EC;border-radius:16px;background:#EEF2F7;color:#111827;box-shadow:0 16px 40px rgba(15,35,65,.14);font:inherit;overflow:auto;opacity:1;transform:scale(1);transition:opacity .18s cubic-bezier(.23,1,.32,1),transform .2s cubic-bezier(.23,1,.32,1),overlay .2s allow-discrete,display .2s allow-discrete}
    @starting-style{.wayon-workbench #workflow-guide[open]{opacity:0;transform:scale(.96)}}
    .wayon-workbench #workflow-guide:modal{overscroll-behavior:contain}
    .wayon-workbench #workflow-guide::backdrop{background:rgba(15,35,65,.32);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);overflow:hidden;overscroll-behavior:contain;opacity:0;transition:opacity .18s cubic-bezier(.23,1,.32,1),overlay .2s allow-discrete,display .2s allow-discrete}
    .wayon-workbench #workflow-guide[open]::backdrop{opacity:1}
    @starting-style{.wayon-workbench #workflow-guide[open]::backdrop{opacity:0}}
    .wayon-workbench #workflow-guide .workflow-guide-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 12px;padding-bottom:10px;border-bottom:2.5px solid #185ABD}
    .wayon-workbench #workflow-guide .workflow-guide-title-wrap{display:inline-flex;align-items:center;gap:9px;min-width:0}
    .wayon-workbench #workflow-guide .workflow-guide-badge{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9px;background:#FFFFFF;border:1px solid #DCE2EC;box-shadow:0 1px 3px rgba(15,35,65,.06);flex:none}
    .wayon-workbench #workflow-guide .workflow-guide-badge svg{width:18px;height:18px}
    .wayon-workbench #workflow-guide h2{font-size:18px;font-weight:700;color:#111827;margin:0;letter-spacing:-.02em}
    .wayon-workbench #workflow-guide .workflow-ribbon-card{background:#FFFFFF;border:1px solid #E1E6EE;border-radius:14px;padding:12px;box-shadow:0 3px 10px rgba(15,35,65,.06);display:flex;flex-direction:column;gap:12px}
    .wayon-workbench #workflow-guide .workflow-group+.workflow-group{padding-top:10px;border-top:1px solid #DCE2EC}
    .wayon-workbench #workflow-guide h3{font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#4B5563;margin:0 0 8px;padding-inline:4px}
    .wayon-workbench #workflow-guide ul{list-style:none;padding:0;margin:0;display:grid;gap:6px}
    .wayon-workbench #workflow-guide li button{display:flex;align-items:center;gap:10px;width:100%;min-height:42px;text-align:left;border:1px solid #E1E6EE;border-radius:10px;padding:8px 12px;background:#F7F9FC;color:#111827;font:inherit;font-size:13.5px;font-weight:500;cursor:pointer;touch-action:manipulation;transition:background-color .15s cubic-bezier(.23,1,.32,1),border-color .15s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
    .wayon-workbench #workflow-guide li button .wf-item-ico{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:7px;background:#FFFFFF;border:1px solid #E1E6EE;flex:none;color:#2F3A4A}
    .wayon-workbench #workflow-guide li button .wf-item-ico svg{width:15px;height:15px}
    .wayon-workbench #workflow-guide .workflow-close{flex:none;width:34px;height:34px;border-radius:999px;background:#FFFFFF;border:1px solid #DCE2EC}
    .wayon-workbench #workflow-guide p{font-size:12px;color:#4B5563;line-height:1.5;margin:10px 4px 0}
    .wayon-workbench #completion-refresh-state:empty{display:none}
    .wayon-workbench #completion-refresh-state{font-size:11.5px;color:#4B5563;line-height:1.45;margin:0;max-width:320px}
    .wayon-workbench #completion-refresh-state[data-state="unknown"]{color:#C26B00}
    @media(prefers-reduced-motion:no-preference){
      .wayon-workbench .workflow-icon:active:not(:disabled),.wayon-workbench .schedule-refresh-btn:active:not(:disabled){transform:scale(.95)}
      .wayon-workbench #workflow-guide li button:active{transform:scale(.985)}
    }
    @media(prefers-reduced-motion:reduce){
      .wayon-workbench #workflow-guide[open],.wayon-workbench #workflow-guide::backdrop,.wayon-workbench .workflow-icon,.wayon-workbench .schedule-refresh-btn,.wayon-workbench #workflow-guide li button{transition:none!important;transform:none!important}
      @starting-style{.wayon-workbench #workflow-guide[open]{transform:none}}
    }
    @media(max-width:599px){
      .wayon-workbench .workflow-icon{width:40px;height:40px}
      .wayon-workbench #workflow-guide .workflow-close{width:40px;height:40px}
      .wayon-workbench .schedule-refresh-btn{height:40px;padding:0 12px;font-size:13px}
      .wayon-workbench .workspace-sub-bar{flex-wrap:wrap}
      .wayon-workbench #completion-refresh-state{max-width:100%;flex-basis:100%}
    }
  `;
  document.head.append(style);
  const layoutStyle=document.createElement('style');layoutStyle.id='workflow-layout';layoutStyle.textContent=`
.wayon-workbench .workspace-sub-bar{align-items:flex-start;gap:8px}
.wayon-workbench #workflow-tools{margin-left:auto;align-items:center;position:relative}
.wayon-workbench #workflow-checks{position:static;flex:none}
.wayon-workbench #workflow-checks[hidden],.wayon-workbench #schedule-refresh[hidden],body.wayon-workbench:not([data-mode="notice"]) #schedule-refresh,body.wayon-workbench[data-aircon-open] #schedule-refresh,body.wayon-workbench[data-memo-open] #schedule-refresh,body.wayon-workbench[data-feedback-open] #schedule-refresh,body.wayon-workbench[data-mocks-open] #schedule-refresh,body.wayon-workbench[data-ledger-open] #schedule-refresh{display:none!important}
.wayon-workbench #workflow-checks>summary{list-style:none}
.wayon-workbench #workflow-checks>summary::-webkit-details-marker{display:none}
.wayon-workbench #workflow-checks[open]>summary{color:#185ABD;border-color:#185ABD;background:#EBF3FC}
.wayon-workbench #workflow-checks-panel{position:absolute;right:0;top:calc(100% + 8px);z-index:60;box-sizing:border-box;width:min(360px,calc(100vw - 32px));padding:12px 14px;display:grid;gap:6px;border:1px solid #DCE2EC;border-radius:14px;background:#FFFFFF;box-shadow:0 12px 32px rgba(15,35,65,.14);text-align:left;transform-origin:top right;opacity:1;transform:translateY(0) scale(1);transition:opacity .16s cubic-bezier(.23,1,.32,1),transform .18s cubic-bezier(.23,1,.32,1)}
@starting-style{.wayon-workbench #workflow-checks[open]>#workflow-checks-panel{opacity:0;transform:translateY(-4px) scale(.98)}}
.wayon-workbench #workflow-checks:not([open])>#workflow-checks-panel{display:none}
.wayon-workbench #workflow-checks-panel #schedule-health,.wayon-workbench #workflow-checks-panel #completion-refresh-state{margin:0;padding:0;max-width:none;min-width:0;font-size:12px;line-height:1.5;overflow-wrap:anywhere;white-space:normal}
.wayon-workbench #workflow-checks-panel #schedule-health:empty,.wayon-workbench #workflow-checks-panel #completion-refresh-state:empty{display:none!important}
.wayon-workbench #workflow-checks-panel #schedule-health.health-ok{display:flex;align-items:baseline;gap:6px}
@media(prefers-reduced-motion:reduce){.wayon-workbench #workflow-checks-panel{transition:none!important;transform:none!important}}
@media(max-width:599px){.wayon-workbench #workflow-tools{gap:6px}.wayon-workbench #workflow-checks-panel{width:min(340px,calc(100vw - 32px))}.wayon-workbench[data-mode="notice"] .main-content .date-section{flex:1 1 100%!important}.wayon-workbench[data-mode="notice"] .main-content #workflow-tools{margin-left:auto!important;max-width:100%}}
`;document.head.append(layoutStyle);
  const guide = document.createElement('dialog'); guide.id = 'workflow-guide'; guide.setAttribute('closedby','any'); guide.setAttribute('aria-labelledby','workflow-guide-title');
  const guideHead=document.createElement('div');guideHead.className='workflow-guide-head';
  const titleWrap=document.createElement('div');titleWrap.className='workflow-guide-title-wrap';
  const badge=document.createElement('span');badge.className='workflow-guide-badge';badge.setAttribute('aria-hidden','true');badge.innerHTML=listIcon;
  const heading=document.createElement('h2');heading.id='workflow-guide-title';heading.textContent='Daily Workflow';
  titleWrap.append(badge,heading);
  const close = document.createElement('button');close.type='button';close.className='workflow-icon workflow-close';close.title='关闭';close.setAttribute('aria-label','关闭');close.setAttribute('data-tip','关闭');close.innerHTML=closeIcon;close.onclick=()=>guide.close();
  guideHead.append(titleWrap,close);guide.append(guideHead);
  const ribbonCard=document.createElement('div');ribbonCard.className='workflow-ribbon-card';
  let guideTrigger=null, guideJumped=false;
  for (const [title, entries] of [
    ['Before work', [['Tasks · 核对今日安排','tab-plan'],['Assigned · 在今日安排查看卡片布置状态','tab-plan'],['Follow-ups · 处理待催作业','tab-chasing']]],
    ['During & after work', [['Progress · 记录完成情况与备注','tab-done'],['Vocabulary · 记录线下抽背','tab-quiz'],['Notices · 核对明日课程通知','nav-notice'],['Rooms · 核对教室冲突','nav-rooms']]]
  ]) {
    const grp=document.createElement('div');grp.className='workflow-group';
    const h=document.createElement('h3');h.textContent=title;const ul=document.createElement('ul');
    for(const [text,id] of entries){
      const li=document.createElement('li'),b=document.createElement('button');b.type='button';
      const ico=document.createElement('span');ico.className='wf-item-ico';ico.setAttribute('aria-hidden','true');ico.innerHTML=guideIconMap[id]||listIcon;
      const lbl=document.createElement('span');lbl.textContent=text;
      b.append(ico,lbl);
      b.onclick=()=>{guideJumped=true;guide.close();if(id.startsWith('tab-'))document.getElementById('nav-today')?.click();document.getElementById(id)?.click();};
      li.append(b);ul.append(li);
    }
    grp.append(h,ul);ribbonCard.append(grp);
  }
  guide.append(ribbonCard);
  const note=document.createElement('p');note.textContent='复制≠已发送；归档以 18:10 报告为准。';guide.append(note);
  const refreshNote=document.createElement('p');refreshNote.textContent='刷新仅只读核对，不布置、不发微信。';guide.append(refreshNote);document.body.append(guide);
  if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
    const outside=event=>{const r=guide.getBoundingClientRect();return event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom;};
    let pressedOutside=false;
    guide.addEventListener('pointerdown',event=>{pressedOutside=outside(event);});
    guide.addEventListener('pointerup',event=>{if(pressedOutside&&outside(event))guide.close();});
  }
  guide.addEventListener('close',()=>{
    guide.returnValue='';
    const target=guideJumped?null:guideTrigger;
    guideTrigger=null;guideJumped=false;
    if(target&&target.isConnected&&typeof target.focus==='function'){
      try{target.focus({preventScroll:true});}catch{try{target.focus();}catch{}}
    }
  });
  const tools=document.createElement('div');tools.id='workflow-tools';
  const scheduleBtn=document.createElement('button');scheduleBtn.type='button';scheduleBtn.id='schedule-refresh';scheduleBtn.className='schedule-refresh-btn';scheduleBtn.title='仅刷新课表';scheduleBtn.setAttribute('aria-label','仅刷新课表');scheduleBtn.setAttribute('data-tip','仅刷新课表');
  const scheduleIcon=document.createElement('span');scheduleIcon.className='schedule-refresh-icon';scheduleIcon.setAttribute('aria-hidden','true');scheduleIcon.innerHTML=refreshIcon;
  const scheduleLabel=document.createElement('span');scheduleLabel.className='schedule-refresh-label';scheduleLabel.textContent='仅刷新课表';
  scheduleBtn.append(scheduleIcon,scheduleLabel);scheduleBtn.hidden=true;
  let refresh=document.createElement('a');refresh.id='completion-refresh';refresh.className='workflow-icon';refresh.href=workflowUrl;refresh.target='_blank';refresh.rel='noopener noreferrer';refresh.title='刷新作业状态';refresh.setAttribute('aria-label','刷新作业状态');refresh.setAttribute('data-tip','刷新作业状态');refresh.innerHTML=refreshIcon;
  const button=document.createElement('button');button.type='button';button.className='workflow-icon';button.id='workflow-guide-open';button.title='操作顺序';button.setAttribute('aria-label','操作顺序');button.setAttribute('data-tip','操作顺序');button.innerHTML=listIcon;button.onclick=()=>{const ae=document.activeElement;guideTrigger=ae&&ae!==document.body&&typeof ae.focus==='function'?ae:button;guideJumped=false;guide.showModal();};
  const status=document.createElement('p');status.id='completion-refresh-state';status.setAttribute('role','status');
  const checks=document.createElement('details');checks.id='workflow-checks';
  const checksToggle=document.createElement('summary');checksToggle.className='workflow-icon';checksToggle.title='核对时间';checksToggle.setAttribute('aria-label','核对时间');checksToggle.setAttribute('data-tip','核对时间');checksToggle.setAttribute('aria-controls','workflow-checks-panel');
  checksToggle.innerHTML=infoIcon;
  const checksPanel=document.createElement('div');checksPanel.id='workflow-checks-panel';checksPanel.setAttribute('role','group');checksPanel.setAttribute('aria-label','核对时间与刷新进度');
  checks.append(checksToggle,checksPanel);tools.append(scheduleBtn,checks,button,refresh);
  let closeChecks=0,hoverOpenedAt=0;
  checks.addEventListener('mouseenter',()=>{clearTimeout(closeChecks);if(matchMedia('(hover:hover)').matches&&!checks.open){checks.open=true;hoverOpenedAt=Date.now();}});
  // A click right after hover opened the panel must keep it open instead of toggling it shut.
  checksToggle.addEventListener('click',event=>{if(checks.open&&Date.now()-hoverOpenedAt<800){event.preventDefault();hoverOpenedAt=0;}});
  checks.addEventListener('mouseleave',()=>{clearTimeout(closeChecks);closeChecks=setTimeout(()=>{if(!checks.contains(document.activeElement))checks.open=false;},150);});
  checks.addEventListener('focusout',()=>queueMicrotask(()=>{if(!checks.contains(document.activeElement))checks.open=false;}));
  document.addEventListener('pointerdown',event=>{if(!checks.contains(event.target))checks.open=false;});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&checks.open){checks.open=false;checksToggle.focus();}});

  let working=false,pending=null,pendingScope='all';
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const formatTime=value=>{const d=value instanceof Date?value:(typeof value==='string'||typeof value==='number'?new Date(value):null);return d&&Number.isFinite(d.valueOf())?d.toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}):'未核实';};
  const message=(text,state='unknown')=>{status.textContent=text;status.dataset.state=state;checks.open=true;};
  const syncBusyUI=scope=>{
    refresh.disabled=working;scheduleBtn.disabled=working;
    if(!working){
      refresh.removeAttribute('aria-busy');scheduleBtn.removeAttribute('aria-busy');
      delete scheduleBtn.dataset.running;scheduleLabel.textContent='仅刷新课表';
      return;
    }
    if(scope==='schedule'){
      refresh.removeAttribute('aria-busy');
      scheduleBtn.dataset.running='true';scheduleBtn.setAttribute('aria-busy','true');
      scheduleLabel.textContent='刷新课表中…';
    }else{
      delete scheduleBtn.dataset.running;scheduleBtn.removeAttribute('aria-busy');
      scheduleLabel.textContent='仅刷新课表';refresh.setAttribute('aria-busy','true');
    }
  };
  const runRefresh=async(options)=>{
    if(working)return;
    const api=globalThis.wayonRefreshAPI;if(!api?.enabled)return;
    const requestedScope=options?.scope==='schedule'?'schedule':'all';
    let activeScope=pending?pendingScope:requestedScope,appliedScheduleStamp='';
    working=true;syncBusyUI(activeScope);
    const deadline=Date.now()+12*60*1000;
    try{
      if(!pending){
        pending=(globalThis.crypto?.randomUUID?.()||'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16);}));pendingScope=activeScope;
        message(activeScope==='schedule'?'正在请求快速刷新课表…':'正在请求刷新…');
        const result=activeScope==='schedule'?await api.start(pending,'schedule'):await api.start(pending);
        if(result.state==='busy'){pending=null;pendingScope='all';message('已有状态刷新正在运行，请稍后查看。');return;}
        if(result.request_id)pending=result.request_id;
        if(result.scope==='schedule'||result.scope==='all'){activeScope=result.scope;pendingScope=activeScope;syncBusyUI(activeScope);}
        if(result.state==='failed'){pending=null;pendingScope='all';message('后台未能启动刷新，请检查部署权限。');return;}
      }
      let terminalAt=0;
      const applyResult=async(effectiveScope)=>{
        const response=await fetch('completion-refresh-status.json?v='+Date.now(),{cache:'no-store',credentials:'omit'});
        const value=response.ok?await response.json():null;
        if(value?.request_id!==pending)return 'waiting';
        const full=value.status==='verified',scheduleOnly=!full&&value.schedule_status==='verified';
        if(value.page_rebuilt!==true || !full&&!scheduleOnly)return 'failed';
        const date=new Date(full?value.checked_at:value.schedule_checked_at);
        if(!Number.isFinite(date.valueOf()))throw Error('RESULT_UNKNOWN');
        const applied=Date.parse(await api.reloadPublished());
        if(!Number.isFinite(applied)||applied<date.valueOf())return 'waiting';
        const time=formatTime(date);
        const fastSchedule=scheduleOnly&&(value.status==='skipped'||value.scope==='schedule'||effectiveScope==='schedule');
        message(full?'课表与作业状态已更新 · '+time:fastSchedule?'课表与课程通知已更新 · '+time:
          '课表及课程通知已更新 · '+time+'；部分作业未能核实，待催清单保留上次结果。',full||fastSchedule?'verified':'unknown');
        pending=null;pendingScope='all';window.dispatchEvent(new CustomEvent('wayon-refresh-updated'));return 'updated';
      };
      while(Date.now()<deadline){
        const result=await api.status(pending);
        if(result.scope==='schedule'||result.scope==='all'){activeScope=result.scope;pendingScope=activeScope;syncBusyUI(activeScope);}
        const effectiveScope=(result.scope==='schedule'||result.schedule_payload?.scope==='schedule')?'schedule':activeScope;
        const payload=result.schedule_payload;
        if(payload?.schedule_status==='verified'&&payload?.snapshot&&payload.schedule_checked_at!==appliedScheduleStamp){
          const checkedMs=Date.parse(payload.schedule_checked_at);
          try{
            const applied=Date.parse(await api.reloadPublished({snapshot:payload.snapshot}));
            if(Number.isFinite(checkedMs)&&Number.isFinite(applied)&&applied>=checkedMs){
              appliedScheduleStamp=payload.schedule_checked_at;
              if(effectiveScope==='schedule'){
                message('课表与课程通知已更新 · '+formatTime(checkedMs),'verified');
                pending=null;pendingScope='all';
                window.dispatchEvent(new CustomEvent('wayon-refresh-updated'));
                return;
              }
              window.dispatchEvent(new CustomEvent('wayon-refresh-updated'));
            }
          }catch{}
        }
        if(result.state==='failed'||result.state==='succeeded'){
          const applied=await applyResult(effectiveScope);
          if(applied==='updated')return;
          if(applied==='failed'){
            pending=null;pendingScope='all';message('本次核对未完整完成，未将未知作业标为完成；请查看最近核对时间。');return;
          }
          terminalAt ||= Date.now();
          if(Date.now()-terminalAt>60000){pending=null;pendingScope='all';message('后台已结束，网页更新暂未确认，请稍后重新打开页面。');return;}
          message('后台已结束，正在等待网页发布…');
        }else message(result.phase==='queued'?'后台正在排队，启动后会自动更新进度…':
          result.state==='running'?(effectiveScope==='schedule'?'正在快速刷新课表…':'正在刷新课表并核对作业…'):
          result.state==='unknown'?'启动结果待确认，正在查询；不会重复启动。':'请求已接收，等待后台启动…');
        await pause(document.visibilityState==='hidden'?10000:4000);
      }
      message('刷新仍未结束；稍后再点此按钮会继续查询进度。');
    }catch(error){
      if(error.message==='DISPATCH_DENIED'){pending=null;pendingScope='all';message('后台没有启动权限，未执行刷新。');}
      else if(error.message==='LOGIN_REQUIRED')message('请先登录工作台，再查询刷新进度。');
      else if(error.message==='REQUEST_NOT_FOUND'){pending=null;pendingScope='all';message('尚未找到刷新请求，请再点一次。');}
      else message('刷新结果尚未确认；再点此按钮会查询进度，不会重复启动。');
    }finally{working=false;syncBusyUI('all');configureRefresh();}
  };
  scheduleBtn.onclick=()=>{
    if(!globalThis.wayonRefreshAPI?.enabled){
      message(globalThis.wayonRefreshAPI?'后台刷新暂未启用，请通过右侧按钮在 GitHub 运行刷新。':'请先登录工作台，再刷新课表。');
      return;
    }
    void runRefresh({scope:'schedule'});
  };
  const syncScheduleVisibility=()=>{
    const ds=document.body.dataset||{};
    scheduleBtn.hidden=!(ds.mode==='notice'&&!ds.airconOpen&&!ds.memoOpen&&!ds.feedbackOpen&&!ds.mocksOpen&&!ds.ledgerOpen);
  };
  const configureRefresh=()=>{
    syncScheduleVisibility();
    if(working)return;
    const enabled=globalThis.wayonRefreshAPI?.enabled===true;
    if((refresh.tagName==='BUTTON')===enabled)return;
    const next=document.createElement(enabled?'button':'a');next.id='completion-refresh';next.className='workflow-icon';next.innerHTML=refreshIcon;
    if(enabled){next.type='button';next.title='刷新课表与作业';next.setAttribute('aria-label','刷新课表与作业状态');next.setAttribute('data-tip','刷新课表与作业');next.onclick=()=>void runRefresh();refreshNote.textContent='刷新仅更新课表与作业状态，不布置、不发微信。';}
    else {next.href=workflowUrl;next.target='_blank';next.rel='noopener noreferrer';next.title='刷新作业状态';next.setAttribute('aria-label','刷新作业状态');next.setAttribute('data-tip','刷新作业状态');}
    refresh.replaceWith(next);refresh=next;
  };
  window.addEventListener('wayon-refresh-ready',configureRefresh);configureRefresh();
  // A saved rule only changes the catalog. Recompile today's and tomorrow's plan through the
  // same owner-only, read-only refresh the button uses; it never assigns work or sends WeChat.
  window.addEventListener('wayon-rules-saved',()=>{if(globalThis.wayonRefreshAPI?.enabled===true)void runRefresh();});
  const mount=()=>{
    const bar=document.querySelector('.workspace-sub-bar')||document.querySelector('.workspace-top-bar');
    const ds=document.body.dataset||{};
    const rooms=ds.mode==='classroom'&&!ds.airconOpen&&!ds.memoOpen&&!ds.feedbackOpen&&!ds.mocksOpen&&!ds.ledgerOpen;
    tools.hidden=rooms;
    tools.style.flexDirection='row';
    if(bar&&tools.parentNode!==bar)bar.append(tools);
    checks.hidden=rooms;
    syncScheduleVisibility();
    const health=document.getElementById('schedule-health');
    if(health&&health.parentNode!==checksPanel)checksPanel.prepend(health);
    if(status.parentNode!==checksPanel)checksPanel.append(status);
  };
  new MutationObserver(records=>{
    if(Array.isArray(records)&&records.length&&tools.isConnected&&checks.isConnected&&status.parentNode===checksPanel){
      const health=document.getElementById('schedule-health');
      if(!health||health.parentNode===checksPanel){
        const relevant=records.some(r=>{const el=r.target?.nodeType===1?r.target:r.target?.parentElement;return Boolean(el?.closest?.('.workspace-sub-bar, .workspace-top-bar'));});
        if(!relevant)return;
      }
    }
    mount();
  }).observe(document.body,{childList:true,subtree:true});
  new MutationObserver(mount).observe(document.body,{attributes:true,attributeFilter:['data-mode','data-aircon-open','data-memo-open','data-feedback-open','data-mocks-open','data-ledger-open']});
  mount();
  // One read per page load; this does not start a refresh or poll a backend.
  fetch('completion-refresh-status.json?v='+Date.now(),{cache:'no-store',credentials:'omit'}).then(r=>r.ok?r.json():null).then(value=>{
    if(working || pending || !value)return;
    const skippedHomework=value.status==='skipped'||(value.scope==='schedule'&&value.schedule_status==='verified');
    if(!skippedHomework&&!['verified','unknown','error'].includes(value.status))return;
    const stamp=value.status==='verified'?value.checked_at:value.last_success_at;
    const time=typeof stamp==='string'?formatTime(stamp):'未核实';
    status.dataset.state=(value.status==='verified'||skippedHomework)?'verified':'unknown';
    status.textContent=value.status==='verified'?'作业核对（北京时间）：'+time:skippedHomework?'上次作业核对（北京时间）：'+time:'最近一次刷新未完成；上次成功核对：'+time;
  }).catch(()=>{});
})();
