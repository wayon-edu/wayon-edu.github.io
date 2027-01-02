// Public module: no service-role key or Notion credential belongs here.
export const same = (a,b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
export const MAX_RECOVERY_SNAPSHOTS = 5;
export function difference(before, after) {
  const patch = {};
  for (const k of new Set([...Object.keys(before), ...Object.keys(after)]))
    if (!same(before[k],after[k])) patch[k] = {before:before[k] ?? null, after:after[k] ?? null};
  return patch;
}
export function overlay(fields, operations) {
  const result = {...fields};
  for (const op of operations) for (const [k,v] of Object.entries(op.patch)) {
    if (v.after === null) delete result[k]; else result[k]=v.after;
  }
  return result;
}
export class CheckSync {
  constructor({client,owner,storage,capture,apply,status,uuid=()=>globalThis.crypto?.randomUUID?.()||'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16);})}) {
    Object.assign(this,{client,owner,storage,capture,apply,status,uuid});
    this.days = new Map(); this.running=false;this.deferredRefresh=new Set();
  }
  storageKey(day) {return `wayon-cloud-v1:${this.owner}:${day}`;}
  recoveryKey(day) {return this.storageKey(day)+':recovery';}
  preserveLocal(day,fields) {
    if(!Object.keys(fields).length) return;
    const key=this.recoveryKey(day),raw=this.storage.getItem(key);
    const backup=raw ? JSON.parse(raw) : {schema:1,owner:this.owner,day,snapshots:[]};
    if(backup.schema!==1 || backup.owner!==this.owner || backup.day!==day || !Array.isArray(backup.snapshots)) throw Error('RECOVERY_INVALID');
    if(!same(backup.snapshots.at(-1)?.fields,fields))
      backup.snapshots.push({captured_at:new Date().toISOString(),fields});
    backup.snapshots=backup.snapshots.slice(-MAX_RECOVERY_SNAPSHOTS);
    this.storage.setItem(key,JSON.stringify(backup));
  }
  persist(day) {this.storage.setItem(this.storageKey(day),JSON.stringify(this.days.get(day).queue));}
  async read(day) {
    const {data,error}=await withCloudTimeout(this.client.from('wayon_days').select('day,fields,revision').eq('owner_id',this.owner).eq('day',day).maybeSingle());
    if(error) throw Error('READ_FAILED');
    return data || {day,fields:{},revision:0};
  }
  async open(day, {initialView}={}) {
    if(this.days.has(day)) {const s=this.days.get(day); if(s.ready) return this.refresh(day); return;}
    const s={ready:false,queue:[],view:initialView===undefined?this.capture(day):structuredClone(initialView)};this.days.set(day,s);
    try {
      const remote=await this.read(day);
      s.queue=JSON.parse(this.storage.getItem(this.storageKey(day)) || '[]');
      if(!Array.isArray(s.queue)) throw Error('QUEUE_INVALID');
      s.base=remote;
      const draft=difference(s.view,this.capture(day));
      s.ready=true;
      if(Object.keys(draft).length) {
        const current=overlay(remote.fields,s.queue);
        for(const [k,v] of Object.entries(draft)) v.before=current[k] ?? null;
        s.queue.push({id:this.uuid(),patch:draft});this.persist(day);
      }
      // Reconnecting a previously disabled build must not destroy unuploaded local input.
      // Keep a recovery copy; do not silently apply old marks to current tasks or upload them.
      this.preserveLocal(day,this.capture(day));
      this.show(day);await this.flush();
    } catch(e) {this.status('云端读取失败；本机输入保留，请重试');this.days.delete(day);}
  }
  show(day) {
    const s=this.days.get(day);if(!s?.ready) return;
    this.apply(day,overlay(s.base.fields,s.queue));s.view=this.capture(day);
  }
  // Replacing task projections is not a user edit.  A subsequent observe()
  // must compare against the new safe view, not treat an old task key as a
  // deletion and its old index-based mark as an edit to the new task.
  // The caller must first preserve local state and remap it by proven task
  // identities; rollback restores its own data and local state on failure.
  tryTaskProjectionSwap(days, applyProjection, rollbackProjection) {
    if (!Array.isArray(days) || !days.length || new Set(days).size!==days.length ||
        typeof applyProjection!=='function' || typeof rollbackProjection!=='function' || this.running) return false;
    const states=days.map(day=>this.days.get(day));
    if(states.some((s,i)=>!s?.ready || !Array.isArray(s.queue) || s.queue.length || s.refreshing || !same(s.view,this.capture(days[i])))) return false;
    const oldViews=states.map(s=>structuredClone(s.view));
    try {
      const output=applyProjection();
      if(output && typeof output.then==='function') throw Error('PROJECTION_MUST_BE_SYNCHRONOUS');
      for(const day of days)this.show(day);
      return true;
    } catch(error) {
      rollbackProjection();
      for(let i=0;i<states.length;i++)states[i].view=oldViews[i];
      return false;
    }
  }
  observe(day) {
    const s=this.days.get(day);if(!s?.ready) {this.status('尚未连接云端，本机已保存');return;}
    const view=this.capture(day), delta=difference(s.view,view);
    if(!Object.keys(delta).length) return;
    const optimistic=overlay(s.base.fields,s.queue);
    for(const [k,v] of Object.entries(delta)) v.before=optimistic[k] ?? null;
    s.queue.push({id:this.uuid(),patch:delta});s.view=view;s.conflictBlocked=false;s.retryCount=0;s.retryAt=0;
    try {this.persist(day);} catch(e) {this.status('本机存储已满，尚未上传；请勿关闭网页');return;}
    this.status('正在保存云端记录…');void this.flush();
  }
  async flush() {
    if(this.running) return;this.running=true;let wrote=false;
    try {
      for(const [day,s] of this.days) {
        let savedDay=false;
        while(s.ready && s.queue.length) {
        const op=s.queue[0];
        const {data,error}=await withCloudTimeout(this.client.rpc('wayon_apply_patch',{p_day:day,p_operation:op.id,p_patch:op.patch}));
        if(error) {
          if(error.code==='40001'){s.conflictBlocked=true;s.retryAt=0;this.status('另一设备已修改同一项；本机输入保留，点击「处理冲突」');}
          else{s.retryCount=Math.min(4,(s.retryCount||0)+1);s.retryAt=Date.now()+15000*(2**(s.retryCount-1));this.status('云端保存失败，本机待上传；联网后自动重试');}
          return;
        }
        // Never replace the user's draft with an older in-flight snapshot.
        s.base=data;s.queue.shift();s.conflictBlocked=false;s.retryCount=0;s.retryAt=0;this.persist(day);wrote=true;savedDay=true;
      }
      if(savedDay)this.show(day);
      }
      this.status(wrote ? '已保存云端记录' : '已读取云端记录');
    } catch(e) {this.status('云端保存失败，本机待上传；联网后自动重试');}
    finally {this.running=false;this.retryDeferredRefreshes();}
  }
  retryDeferredRefreshes() {
    if(this.running) return;
    for(const day of this.deferredRefresh) {
      const s=this.days.get(day);
      if(!s?.ready) {this.deferredRefresh.delete(day);continue;}
      if(s.queue.length || s.refreshing) continue;
      this.deferredRefresh.delete(day);void this.refresh(day);
    }
  }
  async refresh(day,opts={}) {
    const s=this.days.get(day);if(!s?.ready) return this.open(day);
    if(s.queue.length) {if(s.conflictBlocked || (opts?.background && s.retryAt && Date.now()<s.retryAt)) return; return this.flush();}
    if(this.running) {this.deferredRefresh.add(day);return;}
    if(s.refreshing) return s.refreshing;
    s.refreshing=(async()=>{
      try {
        const remote=await this.read(day);
        // A foreground read may finish after a new local edit or a newer RPC.
        // Leave pending drafts and newer revisions intact; the next read catches up.
        if(s.queue.length || remote.revision<s.base.revision) return;
        if(this.running) {this.deferredRefresh.add(day);return;}
        if(remote.revision!==s.base.revision || !same(remote.fields,s.base.fields)) {
          s.base=remote;this.show(day);
        }
        this.status('已读取云端记录');
      } catch(e) {this.status('云端暂不可读，本机记录保留');}
    })();
    try {await s.refreshing;} finally {s.refreshing=null;this.retryDeferredRefreshes();}
  }
  async resolve(day) {
    const s=this.days.get(day);if(!s?.queue.length || this.running) return;
    const remote=await this.read(day), desired=overlay(remote.fields,s.queue), patch=difference(remote.fields,desired);
    s.base=remote;s.conflictBlocked=false;s.retryCount=0;s.retryAt=0;s.queue=Object.keys(patch).length ? [{id:this.uuid(),patch}] : [];
    this.persist(day);await this.flush();
  }
}
export async function passwordLogin({client,emailInput,passwordInput,status,connect}) {
  const email=emailInput.value.trim(), password=passwordInput.value;
  // Clear the DOM immediately; never put a password in localStorage, status or logs.
  passwordInput.value='';
  if(!email || !password) {status('请输入邮箱和密码');return false;}
  try {
    const {data,error}=await client.auth.signInWithPassword({email,password});
    if(error || !data?.session) {status('登录失败，请检查邮箱和密码');return false;}
    return (await connect(data.session)) !== false;
  } catch(e) {status('登录暂不可用，请重试');return false;}
}
export async function readChasingHistory(client,owner,through) {
  const rows=[],seen=new Set(),stops={},completed={},copies={};
  for(let offset=0;offset<100000;offset+=100){
    const {data,error}=await client.from('wayon_days').select('owner_id,day,fields').eq('owner_id',owner).lte('day',through).order('day',{ascending:false}).range(offset,offset+99);
    if(error || !Array.isArray(data))throw Error('HISTORY_UNKNOWN');
    for(const row of data){
      if(row.owner_id!==owner || typeof row.day!=='string' || row.day>through || seen.has(row.day) || !row.fields || typeof row.fields!=='object')throw Error('HISTORY_SCOPE');
      seen.add(row.day);rows.push(row);
    }
    if(data.length<100){
      rows.sort((a,b)=>b.day.localeCompare(a.day));
      for(const row of rows)for(const [raw,value] of Object.entries(row.fields)){
        let k;try{k=JSON.parse(raw);}catch(e){continue;}
        if(k?.[0]==='chasing-done' && k.length===2 && !Object.hasOwn(completed,k[1])){
          const ids=value?.completed_ids;if(!Array.isArray(ids))throw Error('COMPLETION_UNKNOWN');
          completed[k[1]]={completed_ids:ids.map(String),...(typeof value?.changed_at==='string'?{changed_at:value.changed_at}:{})};
        }
        // Newest day first: the day each student's reminder was last copied.
        if(k?.[0]==='chasing-copy' && k.length===2 && typeof value==='string' && value && !Object.hasOwn(copies,k[1]))copies[k[1]]=row.day;
        if(k?.[0]==='chasing-stop' && k.length===2 && !Object.hasOwn(stops,k[1])){
          const ids=Array.isArray(value)?value:value?.stopped_ids;if(!Array.isArray(ids))throw Error('STOP_UNKNOWN');
          stops[k[1]]={stopped_ids:ids.map(String),...(typeof value?.changed_at==='string'?{changed_at:value.changed_at}:{})};
        }
      }
      const manual=[];
      for(const row of rows)for(const [raw,value] of Object.entries(row.fields)){
        if(value!=='no')continue;let k;try{k=JSON.parse(raw);}catch(e){continue;}
        if(!Array.isArray(k)||k.length!==7||k[0]!=='task'||k.at(-1)!=='mark')continue;
        const bytes=new TextEncoder().encode(JSON.stringify([row.day,...k.slice(0,-1)]));
        const subtle=globalThis.crypto?.subtle;if(!subtle)throw Error('CRYPTO_SUBTLE_UNAVAILABLE');const digest=await subtle.digest('SHA-256',bytes);
        manual.push({name:k[1],id:'manual:'+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join(''),title:k[4],date:row.day,source:'manual'});
      }
      // Self-study definitions and marks are private fields, not published source DATA.
      const uid=v=>typeof v==='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
      for(const row of rows)for(const [raw,value] of Object.entries(row.fields)){
        if(value!=='no')continue;let k;try{k=JSON.parse(raw);}catch{continue;}
        if(!Array.isArray(k)||k.length!==3||k[0]!=='study-mark'||!uid(k[1])||!uid(k[2]))continue;
        const card=row.fields[JSON.stringify(['study-card',k[1]])],task=row.fields[JSON.stringify(['study-task',k[1],k[2]])];
        if(!card||card.archivedAt||typeof card.studentName!=='string'||!card.studentName.trim()||typeof task?.text!=='string')continue;
        manual.push({name:card.studentName,id:`manual:study:${row.day}:${k[1]}:${k[2]}`,title:task.text,date:row.day,source:'manual'});
      }
      return {stops,manual,completed,copies};
    }
  }
  throw Error('HISTORY_LIMIT');
}
// Parse the existing public source as JSON, never execute any fetched script.
export function publishedChasing(source) {
  const match=/\bconst DATA\s*=\s*/.exec(source);
  if(!match || source[match.index+match[0].length]!=='{')throw Error('PAGE_DATA_INVALID');
  const start=match.index+match[0].length;
  let depth=0,quoted=false,escaped=false,end=-1;
  for(let i=start;i<source.length;i++){
    const c=source[i];
    if(quoted){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quoted=false;continue;}
    if(c==='"')quoted=true;else if(c==='{')depth++;else if(c==='}'&&--depth===0){end=i+1;break;}
  }
  if(end<0)throw Error('PAGE_DATA_INVALID');
  const data=JSON.parse(source.slice(start,end));
  if(!Array.isArray(data._chasing) || !Number.isFinite(Date.parse(data._chasing_checked_at)) ||
     data._chasing.some(row=>!row || typeof row.name!=='string' || !Array.isArray(row.uncompleted_details) ||
       row.uncompleted_details.some(item=>!item || typeof item.title!=='string' || !['string','number'].includes(typeof item.id))))throw Error('CHASING_DATA_INVALID');
  const result=Object.fromEntries(['_chasing','_chasing_checked_at','_chasing_status','_chasing_unknown','_reminder_admission','_schedule_status','_plan','_notice','_cids','_task_changed','_task_base','_removed','_sess','_aircon_schedule','_online','_assign_state'].filter(k=>Object.hasOwn(data,k)).map(k=>[k,data[k]]));
  result._days=Object.fromEntries(Object.entries(data).filter(([day,rows])=>/^\d{4}-\d{2}-\d{2}$/.test(day)&&Array.isArray(rows)));
  return result;
}
export function validateScheduleSnapshot(data) {
  const plainObj=v=>Boolean(v && typeof v==='object' && !Array.isArray(v));
  if(!plainObj(data) || !plainObj(data._schedule_status) ||
     !Object.entries(data._schedule_status).some(([day,h])=>/^\d{4}-\d{2}-\d{2}$/.test(day)&&plainObj(h)&&h.status==='verified'&&Number.isFinite(Date.parse(h.checked_at))))
    throw Error('SCHEDULE_SNAPSHOT_INVALID');
  for(const k of ['_notice','_plan','_sess','_aircon_schedule','_cids','_task_changed','_task_base','_removed','_online','_assign_state'])
    if(data[k]!==undefined && !plainObj(data[k]))throw Error('SCHEDULE_SNAPSHOT_INVALID');
  for(const [day,people] of Object.entries(data._task_base||{})){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(day))continue;
    if(!plainObj(people)||Object.values(people).some(list=>!Array.isArray(list)||list.some(t=>typeof t!=='string')))throw Error('SCHEDULE_SNAPSHOT_INVALID');
  }
  for(const [day,entries] of Object.entries(data._removed||{})){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(day))continue;
    if(!Array.isArray(entries)||entries.some(e=>!plainObj(e)||typeof e.name!=='string'||!e.name.trim()))throw Error('SCHEDULE_SNAPSHOT_INVALID');
  }
  for(const k of ['_notice','_plan','_sess'])
    for(const [day,rows] of Object.entries(data[k]||{}))if(/^\d{4}-\d{2}-\d{2}$/.test(day)&&!Array.isArray(rows))throw Error('SCHEDULE_SNAPSHOT_INVALID');
  for(const [day,entry] of Object.entries(data._aircon_schedule||{}))
    if(/^\d{4}-\d{2}-\d{2}$/.test(day)&&!plainObj(entry))throw Error('SCHEDULE_SNAPSHOT_INVALID');
  if(data._days!==undefined && !plainObj(data._days))throw Error('SCHEDULE_SNAPSHOT_INVALID');
  const result=Object.fromEntries(['_schedule_status','_plan','_notice','_cids','_task_changed','_task_base','_removed','_sess','_aircon_schedule','_online','_assign_state'].filter(k=>Object.hasOwn(data,k)).map(k=>[k,structuredClone(data[k])]));
  const days={};
  for(const [day,rows] of Object.entries(data._days||{}))if(/^\d{4}-\d{2}-\d{2}$/.test(day)){if(!Array.isArray(rows))throw Error('SCHEDULE_SNAPSHOT_INVALID');days[day]=structuredClone(rows);}
  for(const [day,rows] of Object.entries(data))if(/^\d{4}-\d{2}-\d{2}$/.test(day)){if(!Array.isArray(rows))throw Error('SCHEDULE_SNAPSHOT_INVALID');days[day]=structuredClone(rows);}
  result._days=days;
  return result;
}
// Only schedule-backed projections are replaced. Owner marks/copy state and
// the last completion snapshot remain under their existing synchronization.
export function applyPublishedSchedule(data,snapshot,{plan=data._plan||{},notice=data._notice||{},days=[],safeTaskSwap=false}={}) {
  let changed=false,checked_at=null;
  for(const [day,health] of Object.entries(snapshot._schedule_status||{})){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||health?.status!=='verified')continue;
    const incoming=Date.parse(health.checked_at),current=Date.parse(data._schedule_status?.[day]?.checked_at);
    if(!Number.isFinite(incoming)||Number.isFinite(current)&&incoming<current)continue;
    if(!safeTaskSwap && (Array.isArray(snapshot._days?.[day]) && !same(data[day],snapshot._days[day]) || Array.isArray(snapshot._plan?.[day]) && !same(plan[day],snapshot._plan[day])))throw Error('TASK_REFRESH_RELOAD_REQUIRED');
    const before=JSON.stringify([data[day],data._schedule_status?.[day],plan[day],notice[day],data._sess?.[day],data._aircon_schedule?.[day],data._online?.[day],data._assign_state?.[day],data._task_base?.[day],data._removed?.[day]]);
    (data._schedule_status ||= {})[day]=structuredClone(health);
    for(const field of ['_cids','_task_changed','_task_base','_removed','_sess','_online','_assign_state'])if(Object.hasOwn(snapshot[field]||{},day))(data[field] ||= {})[day]=structuredClone(snapshot[field][day]);
    if(snapshot._removed && !Object.hasOwn(snapshot._removed,day) && data._removed)delete data._removed[day];
    if(Object.hasOwn(snapshot._aircon_schedule||{},day)){
      const acIn=Date.parse(snapshot._aircon_schedule[day]?.checked_at),acCur=Date.parse(data._aircon_schedule?.[day]?.checked_at);
      if(!(Number.isFinite(acIn)&&Number.isFinite(acCur)&&acIn<acCur))(data._aircon_schedule ||= {})[day]=structuredClone(snapshot._aircon_schedule[day]);
    }
    const rows=snapshot._days?.[day];
    if(Array.isArray(rows)){data[day]=structuredClone(rows);if(snapshot._task_base && !Object.hasOwn(snapshot._task_base,day) && data._task_base)delete data._task_base[day];if(!days.includes(day)){days.push(day);days.sort();}}
    if(Array.isArray(snapshot._plan?.[day])){plan[day]=structuredClone(snapshot._plan[day]);data._plan=plan;}
    if(Array.isArray(snapshot._notice?.[day])){notice[day]=structuredClone(snapshot._notice[day]);data._notice=notice;}
    changed ||= before!==JSON.stringify([data[day],data._schedule_status?.[day],plan[day],notice[day],data._sess?.[day],data._aircon_schedule?.[day],data._online?.[day],data._assign_state?.[day],data._task_base?.[day],data._removed?.[day]]);
    if(!checked_at||incoming>Date.parse(checked_at))checked_at=health.checked_at;
  }
  for(const [acDay,acEntry] of Object.entries(snapshot._aircon_schedule||{})){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(acDay)||!acEntry||typeof acEntry!=='object')continue;
    const acIn=Date.parse(acEntry.checked_at),acCur=Date.parse(data._aircon_schedule?.[acDay]?.checked_at);
    if(!Number.isFinite(acIn)||(Number.isFinite(acCur)&&acIn<acCur))continue;
    if(acEntry.status!=='verified'&&data._aircon_schedule?.[acDay]?.status==='verified')continue;
    if(!same(data._aircon_schedule?.[acDay],acEntry)){
      (data._aircon_schedule ||= {})[acDay]=structuredClone(acEntry);
      changed=true;
      if(!checked_at||acIn>Date.parse(checked_at))checked_at=acEntry.checked_at;
    }
  }
  return {changed,checked_at};
}
// A refreshed room projection must not discard an open teacher edit sheet.
export function roomFrameHasDraft(frame) {
  try {
    const doc=frame.contentDocument;
    if(!doc)return true;
    return Boolean(['sh','tlsh','tlhall'].some(id=>doc.getElementById(id)?.classList.contains('on')) ||
      doc.activeElement?.matches?.('input,textarea,select,[contenteditable="true"]'));
  } catch { return true; }
}
export const CLOUD_TIMEOUT_MS = 12000;
export function withCloudTimeout(promise, ms=CLOUD_TIMEOUT_MS) {
  let timer;
  return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('CLOUD_TIMEOUT')),ms);})]).finally(()=>clearTimeout(timer));
}
export function syncStatusKind(text) {
  return /请登录|没有工作台权限/.test(text)?'login':/失败|不可用|不可读|冲突|未配置|尚未配置|超时/.test(text)?'error':/已保存云端|已读取云端/.test(text)?'saved':'pending';
}
export async function loadCloudSDK() {
  for(const url of ['./supabase-js-2.49.4.mjs','https://esm.sh/@supabase/supabase-js@2.49.4','https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm']) {
    try{return await withCloudTimeout(import(url));}catch{}
  }
  throw Error('CLOUD_SDK_UNAVAILABLE');
}
// Buttons can remain focused on mobile; only a text draft may delay a visual refresh.
export function applyCloudView(apply,day,fields,doc=document) {
  const active=doc.activeElement;
  const buttonFocused=active?.closest?.('#list')&&!active.matches?.('input,textarea,[contenteditable="true"]');
  const id=buttonFocused?active.id:null;
  if(buttonFocused)active.blur();
  apply(day,fields);
  if(id)doc.getElementById(id)?.focus({preventScroll:true});
}
export async function boot({config,capture,apply,status:report,currentDay,refreshDays,hydrate,refreshPublished,sdkLoader=loadCloudSDK}) {
  const getDays=()=>{const raw=typeof refreshDays==='function'?refreshDays():[currentDay()];const list=Array.isArray(raw)?raw:[currentDay()];return [...new Set(list.filter(Boolean))];};
  const initialViews=new Map(),remember=day=>{if(day&&!initialViews.has(day))initialViews.set(day,structuredClone(capture(day)));};
  for(const d of getDays())remember(d);
  const ICON_CLOUD='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.5 19H8.5a6.5 6.5 0 1 1 6.32-8.05A4.2 4.2 0 1 1 17.5 19Z" fill="currentColor" fill-opacity=".14"/></svg>';
  const ICON_CLOUD_OK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.5 19H8.5a6.5 6.5 0 1 1 6.32-8.05A4.2 4.2 0 1 1 17.5 19Z" fill="currentColor" fill-opacity=".16"/><path d="m9.2 13.2 2 2 4.2-4.4"/></svg>';
  const ICON_CLOUD_SYNC='<svg class="wayon-sync-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M6.1 6a8 8 0 0 1 13.2 3M4.7 15A8 8 0 0 0 18 18"/></svg>';
  const ICON_CLOUD_OFF='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.5 19H8.5a6.5 6.5 0 0 1-5.9-9.2M9.5 6.1A6.5 6.5 0 0 1 14.8 11a4.2 4.2 0 0 1 6.3 5.2" fill="currentColor" fill-opacity=".12"/><path d="m3 3 18 18"/></svg>';
  const ICON_EYE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z" fill="currentColor" fill-opacity=".12"/><circle cx="12" cy="12" r="3" fill="currentColor" fill-opacity=".22"/></svg>';
  const ICON_EYE_OFF='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.7 5.1A10.7 10.7 0 0 1 12 5.5c6.2 0 10 6.5 10 6.5a17.6 17.6 0 0 1-3.1 3.8"/><path d="M6.6 6.6A17.2 17.2 0 0 0 2 12s3.8 6.5 10 6.5a10.4 10.4 0 0 0 4.9-1.2"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="m3 3 18 18"/></svg>';
  const ICON_SYNC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="currentColor" fill-opacity=".1" stroke="none"/><path d="M19.2 7.5v4.5h-4.5M4.8 16.5V12h4.5"/><path d="M6.6 7a7.2 7.2 0 0 1 12 2.5M5.4 14.5A7.2 7.2 0 0 0 17.4 17"/></svg>';
  const ICON_LOCK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2.5" fill="currentColor" fill-opacity=".16"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/><circle cx="12" cy="16" r="1.2" fill="currentColor" stroke="none"/></svg>';
  const ICON_DOWN='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5v11.5m-4.8-4.8 4.8 4.8 4.8-4.8"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" fill="currentColor" fill-opacity=".12"/></svg>';
  const ICON_WARN='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" fill="currentColor" fill-opacity=".16"/><path d="M12 9v4m0 4h.01"/></svg>';
  const panel=document.createElement('details');panel.className='cloud-panel';panel.open=false;
  const heading=document.createElement('summary');heading.className='cloud-panel-summary';heading.textContent='账户与连接';
  const email=document.createElement('input');email.id='wayon-cloud-email';email.name='email';email.type='email';email.className='cloud-input';email.placeholder='输入登录邮箱';email.autocomplete='username';email.setAttribute('spellcheck','false');email.setAttribute('enterkeyhint','next');email.required=true;
  const password=document.createElement('input');password.id='wayon-cloud-password';password.name='password';password.type='password';password.className='cloud-input cloud-input-pw';password.placeholder='输入工作台密码';password.autocomplete='current-password';password.setAttribute('enterkeyhint','done');password.required=true;
  const setStaticLabel=(btn,text)=>{
    const span=document.createElement('span');span.textContent=text;
    if(typeof btn.replaceChildren==='function')btn.replaceChildren(span);else btn.append(span);
    if(btn.textContent!==text)btn.textContent=text;
  };
  const button=(label,action,cls)=>{const b=document.createElement('button');b.type='button';if(cls)b.className=cls;setStaticLabel(b,label);b.onclick=()=>Promise.resolve().then(action).catch(()=>status('连接失败；本机记录保留，请重新连接'));return b;};
  const notice=document.createElement('section');notice.className='wayon-sync-notice';notice.hidden=true;notice.setAttribute('role','status');
  const noticeDot=document.createElement('span');noticeDot.className='wayon-sync-dot';noticeDot.setAttribute('aria-hidden','true');
  const message=document.createElement('span');message.className='wayon-sync-message';
  const style=document.createElement('style');style.id='wayon-cloud-ui-style';style.textContent=`
    @keyframes wayon-sync-rot{to{transform:rotate(360deg)}}
    .wayon-sync-spin{animation:wayon-sync-rot .9s linear infinite}
    .wayon-sync-notice{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:9px 12px 9px 14px;margin:0 0 14px;border-radius:12px;border:1px solid rgba(15,35,65,.09);border-left:3px solid #0F6CBD;background:#FFFFFF;box-shadow:0 2px 10px rgba(15,35,65,.05);color:#2F3A48;font-size:13px;line-height:1.45;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI","PingFang SC",sans-serif}
    .wayon-sync-notice[hidden]{display:none!important}
    .wayon-sync-notice[data-kind=saved]{border-left-color:#107C10;color:#1B5E20}
    .wayon-sync-notice[data-kind=login],.wayon-sync-notice[data-kind=error]{border-color:rgba(180,83,9,.22);border-left-color:#D87A00;background:#FFFBF4;box-shadow:0 2px 10px rgba(180,83,9,.07);color:#7C4A03}
    .wayon-sync-dot{width:20px;height:20px;border-radius:999px;flex:none;display:inline-flex;align-items:center;justify-content:center;background:#EBF3FC;color:#0F6CBD}
    .wayon-sync-dot svg{width:14px;height:14px;display:block}
    .wayon-sync-notice[data-kind=saved] .wayon-sync-dot{background:#E8F5E9;color:#107C10}
    .wayon-sync-notice[data-kind=login] .wayon-sync-dot,.wayon-sync-notice[data-kind=error] .wayon-sync-dot{background:#FFF0D6;color:#B45309}
    .wayon-sync-message{flex:1 1 200px;min-width:0;overflow-wrap:anywhere;font-weight:500;letter-spacing:-.005em}
    .wayon-sync-actions{display:inline-flex;align-items:center;gap:6px;margin-left:auto;flex:none}
    .wayon-sync-notice button{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:30px;height:30px;padding:0 14px;border:0;border-radius:999px;font:600 12.5px/1 -apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI","PingFang SC",sans-serif;letter-spacing:-.01em;cursor:pointer;white-space:nowrap;transition:background-color .16s ease,border-color .16s ease,transform .12s ease}
    .wayon-sync-notice button:active{transform:scale(.97)}
    .wayon-sync-notice .wayon-sync-cta{background:#0F6CBD;color:#FFFFFF;box-shadow:0 2px 6px rgba(15,108,189,.24)}
    .wayon-sync-notice .wayon-sync-cta:hover{background:#115EA3}
    .wayon-sync-notice .wayon-sync-retry{background:#F3F5F9;color:#1F2937;border:1px solid rgba(15,35,65,.12)}
    .wayon-sync-notice .wayon-sync-retry:hover{background:#E6ECF4}
    .wayon-cloud-dialog:not([open]){display:none!important}
    .wayon-cloud-dialog{width:min(416px,calc(100vw - 28px));max-height:min(90dvh,720px);margin:auto;padding:20px 24px 22px;border:1px solid rgba(15,35,65,.1);border-radius:14px;background:#FFFFFF;color:#1F2937;box-shadow:0 20px 52px -12px rgba(15,35,65,.24),0 2px 8px rgba(15,35,65,.06);overflow:auto;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI","PingFang SC",sans-serif;box-sizing:border-box;opacity:0;transition:opacity .2s cubic-bezier(.22,1,.36,1),transform .2s cubic-bezier(.22,1,.36,1),display .2s allow-discrete,overlay .2s allow-discrete}
    .wayon-cloud-dialog:modal{overscroll-behavior:contain}
    .wayon-cloud-dialog::backdrop{background:rgba(15,35,65,0);backdrop-filter:blur(0);-webkit-backdrop-filter:blur(0);overflow:hidden;overscroll-behavior:contain;transition:background-color .2s ease,backdrop-filter .2s ease,display .2s allow-discrete,overlay .2s allow-discrete}
    .wayon-cloud-dialog[open]{opacity:1;transform:none}
    .wayon-cloud-dialog[open]::backdrop{background:rgba(15,35,65,.28);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
    @starting-style{.wayon-cloud-dialog[open]{opacity:0;transform:translate3d(0,8px,0) scale(.97)}.wayon-cloud-dialog[open]::backdrop{background:rgba(15,35,65,0);backdrop-filter:blur(0);-webkit-backdrop-filter:blur(0)}}
    .cloud-dialog-head{display:flex;justify-content:flex-end;margin:-4px -6px 4px}
    .cloud-dialog-close{width:28px;height:28px;border:1px solid rgba(15,35,65,.08);border-radius:999px;background:#F3F5F9;color:#5B6777;font-family:inherit;font-weight:500;font-size:17px;line-height:1;display:grid;place-items:center;cursor:pointer;transition:background-color .15s ease,color .15s ease}
    .cloud-dialog-close:hover{background:#E6ECF4;color:#1F2937}
    .wayon-cloud-dialog .cloud-panel{display:block!important;padding:0!important;margin:0!important;border:0!important;background:transparent!important;box-shadow:none!important}
    .wayon-cloud-dialog .cloud-panel>.cloud-panel-summary{display:none!important}
    .cloud-hero{display:flex;flex-direction:column;align-items:center;text-align:center;margin:0 0 18px}
    .cloud-emblem{width:54px;height:54px;border-radius:14px;margin:0 0 12px;display:grid;place-items:center;background:#EBF3FC;color:#0F6CBD;border:1px solid rgba(15,108,189,.18);box-shadow:0 4px 12px rgba(15,108,189,.12)}
    .cloud-emblem[data-state=connected]{background:#E8F5E9;color:#107C10;border-color:rgba(16,124,16,.2);box-shadow:0 4px 12px rgba(16,124,16,.12)}
    .cloud-emblem svg{width:27px;height:27px}
    .cloud-title{margin:0 0 4px;font-size:18px;font-weight:650;letter-spacing:-.02em;line-height:1.25;color:inherit;max-width:100%;overflow-wrap:anywhere}
    .cloud-subtitle{margin:0;font-size:12.5px;line-height:1.5;color:#5B6777;max-width:300px}
    .cloud-status-pill{margin-top:9px;display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:999px;font-family:inherit;font-weight:500;font-size:12px;line-height:1.35;background:#F3F5F9;color:#475467;border:1px solid rgba(15,35,65,.08);max-width:100%;overflow-wrap:anywhere}
    .cloud-status-pill[hidden]{display:none!important}
    .cloud-status-pill[data-kind=saved]{background:#E8F5E9;color:#107C10;border-color:rgba(16,124,16,.2)}
    .cloud-status-pill[data-kind=error],.cloud-status-pill[data-kind=login]{background:#FDECEF;color:#B42318;border-color:rgba(209,52,56,.22)}
    .cloud-status-pill[data-kind=saved]::before{content:'';width:6px;height:6px;border-radius:999px;background:#107C10;flex:none}
    .cloud-panel form.cloud-login-form{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;margin:0}
    .cloud-panel form.cloud-login-form[hidden]{display:none!important}
    .cloud-label{font-size:12px;font-weight:600;color:#4B5563;padding:4px 0 0 2px;margin:0}
    .cloud-panel .cloud-input{box-sizing:border-box;width:100%!important;max-width:100%!important;height:40px!important;min-height:40px!important;margin:0 0 6px!important;padding:0 12px!important;border:1px solid rgba(15,35,65,.18)!important;border-radius:8px!important;background:#FFFFFF!important;color:#1F2937!important;font-family:inherit!important;font-weight:400!important;font-size:14.5px!important;line-height:1!important;box-shadow:none!important;transition:border-color .16s ease,box-shadow .16s ease}
    .cloud-panel .cloud-input:focus{outline:none!important;border-color:#0F6CBD!important;box-shadow:0 0 0 2.5px rgba(15,108,189,.24)!important}
    .cloud-panel .cloud-input-pw{grid-column:1;grid-row:4;padding-right:42px!important}
    .cloud-panel .cloud-pw-toggle{grid-column:1;grid-row:4;justify-self:end;align-self:start;margin:5px 5px 0 0!important;width:30px!important;min-width:30px!important;height:30px!important;min-height:30px!important;padding:0!important;border:0!important;border-radius:7px!important;background:transparent!important;color:#5B6777!important;display:grid!important;place-items:center!important;cursor:pointer;z-index:2;transition:background-color .15s ease,color .15s ease}
    .cloud-panel .cloud-pw-toggle:hover{background:#EEF3F9!important;color:#0F6CBD!important}
    .cloud-panel .cloud-pw-toggle svg{width:16px;height:16px;pointer-events:none}
    .cloud-panel .cloud-submit-btn{margin:10px 0 0!important;width:100%!important;height:40px!important;min-height:40px!important;padding:0 18px!important;border:0!important;border-radius:999px!important;background:#0F6CBD!important;color:#FFFFFF!important;font-family:inherit!important;font-weight:600!important;font-size:14.5px!important;line-height:1!important;letter-spacing:-.01em;box-shadow:0 3px 10px rgba(15,108,189,.28)!important;cursor:pointer;transition:background-color .16s ease,transform .12s ease}
    .cloud-panel .cloud-submit-btn:hover{background:#115EA3!important}
    .cloud-panel .cloud-submit-btn:active{background:#0C4F89!important;transform:scale(.985)}
    .cloud-signed-in[hidden]{display:none!important}
    .cloud-icloud-group{border-radius:12px;background:#FFFFFF;border:1px solid rgba(15,35,65,.09);overflow:hidden;margin:0 0 12px}
    .cloud-panel .cloud-row{width:100%!important;min-height:46px!important;margin:0!important;padding:0 14px!important;border:0!important;border-radius:0!important;background:transparent!important;color:#1F2937!important;font-family:inherit!important;font-weight:500!important;font-size:13.5px!important;line-height:1.2!important;letter-spacing:-.005em;display:flex!important;align-items:center!important;gap:11px!important;text-align:left!important;cursor:pointer;transition:background-color .15s ease}
    .cloud-panel .cloud-row[hidden]{display:none!important}
    .cloud-panel .cloud-row+.cloud-row,.cloud-pw-panel+.cloud-row{border-top:1px solid rgba(15,35,65,.07)!important}
    .cloud-panel .cloud-row:hover{background:#F6F8FB!important}
    .cloud-row-ico{width:28px;height:28px;border-radius:8px;background:#EBF3FC;color:#0F6CBD;display:grid;place-items:center;flex:none}
    .cloud-row-ico[data-tone=warn]{background:#FFF4E5;color:#B45309}
    .cloud-row-ico svg{width:15px;height:15px}
    .cloud-row-label{flex:1;min-width:0}
    .cloud-row-chev{color:#8A96A6;font-size:16px;opacity:.8;flex:none}
    .cloud-pw-panel{padding:12px 14px 14px;border-top:1px solid rgba(15,35,65,.08);background:#F6F8FB;display:flex;flex-direction:column;gap:8px}
    .cloud-pw-panel[hidden]{display:none!important}
    .cloud-pw-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:4px}
    .cloud-panel .cloud-btn-ghost{min-height:34px!important;padding:0 14px!important;margin:0!important;border:1px solid rgba(15,35,65,.12)!important;border-radius:999px!important;background:#F3F5F9!important;color:#1F2937!important;font-family:inherit!important;font-weight:500!important;font-size:13px!important;line-height:1!important}
    .cloud-panel .cloud-btn-ghost:hover{background:#E6ECF4!important}
    .cloud-panel .cloud-btn-primary{min-height:34px!important;padding:0 16px!important;margin:0!important;border:0!important;border-radius:999px!important;background:#0F6CBD!important;color:#FFFFFF!important;font-family:inherit!important;font-weight:600!important;font-size:13px!important;line-height:1!important}
    .cloud-panel .cloud-btn-primary:hover{background:#115EA3!important}
    .cloud-pw-msg{margin:0;font-size:12px;line-height:1.45;color:#5B6777}
    .cloud-pw-msg[data-kind=ok]{color:#107C10}
    .cloud-pw-msg[data-kind=err]{color:#B42318}
    .cloud-pw-msg:empty{display:none}
    .cloud-reset-slot{display:flex;justify-content:center;margin:4px 0 8px}
    .cloud-reset-slot[hidden],.cloud-reset-slot:empty{display:none!important}
    .cloud-reset-slot #reset{display:inline-flex;align-items:center;justify-content:center;min-height:32px;padding:0 14px;border:1px solid rgba(15,35,65,.1);border-radius:999px;background:#F3F5F9;color:#5B6777;font-family:inherit;font-weight:500;font-size:12.5px;line-height:1;cursor:pointer}
    .cloud-reset-slot #reset:hover{background:#FDECEF;border-color:rgba(209,52,56,.25);color:#D13438}
    .cloud-signout-wrap{display:flex;justify-content:center;margin-top:4px}
    .cloud-panel .cloud-signout-btn{min-height:36px!important;padding:0 18px!important;margin:0!important;border:0!important;border-radius:999px!important;background:transparent!important;color:#D13438!important;font-family:inherit!important;font-weight:500!important;font-size:13.5px!important;line-height:1!important;cursor:pointer;transition:background-color .15s ease}
    .cloud-panel .cloud-signout-btn:hover{background:#FDECEF!important}
    .cloud-switch-wrap{display:flex;justify-content:center;margin-top:8px}
    .cloud-switch-wrap[hidden]{display:none!important}
    body.wayon-room>.wayon-sync-notice{margin:8px 0 10px}
    @media(prefers-color-scheme:dark){
      :root:not([data-theme="light"]) .wayon-sync-notice{background:#1E242D;border-color:rgba(255,255,255,.1);border-left-color:#2886DE;color:#E5EAF0;box-shadow:0 4px 16px rgba(0,0,0,.36)}
      :root:not([data-theme="light"]) .wayon-sync-notice[data-kind=saved]{border-left-color:#38B75C;color:#A5E0B4}
      :root:not([data-theme="light"]) .wayon-sync-notice[data-kind=login],:root:not([data-theme="light"]) .wayon-sync-notice[data-kind=error]{background:#2A2216;border-color:rgba(251,191,36,.28);border-left-color:#F59E0B;color:#FDE68A}
      :root:not([data-theme="light"]) .wayon-sync-dot{background:rgba(40,134,222,.22);color:#5EA8F0}
      :root:not([data-theme="light"]) .wayon-sync-notice[data-kind=saved] .wayon-sync-dot{background:rgba(56,183,92,.2);color:#38B75C}
      :root:not([data-theme="light"]) .wayon-sync-notice[data-kind=login] .wayon-sync-dot,:root:not([data-theme="light"]) .wayon-sync-notice[data-kind=error] .wayon-sync-dot{background:rgba(245,158,11,.22);color:#FBBF24}
      :root:not([data-theme="light"]) .wayon-sync-notice .wayon-sync-retry{background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.12);color:#F3F6FA}
      :root:not([data-theme="light"]) .wayon-sync-notice .wayon-sync-retry:hover{background:rgba(255,255,255,.16)}
      :root:not([data-theme="light"]) .wayon-cloud-dialog{background:#1E242D;color:#F3F6FA;border-color:rgba(255,255,255,.12);box-shadow:0 24px 60px -12px rgba(0,0,0,.7)}
      :root:not([data-theme="light"]) .wayon-cloud-dialog[open]::backdrop{background:rgba(0,0,0,.52)}
      :root:not([data-theme="light"]) .cloud-dialog-close{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.1);color:#9AA7B8}
      :root:not([data-theme="light"]) .cloud-dialog-close:hover{background:rgba(255,255,255,.15);color:#F3F6FA}
      :root:not([data-theme="light"]) .cloud-emblem{background:rgba(40,134,222,.2);color:#5EA8F0;border-color:rgba(40,134,222,.32)}
      :root:not([data-theme="light"]) .cloud-emblem[data-state=connected]{background:rgba(56,183,92,.2);color:#38B75C;border-color:rgba(56,183,92,.32)}
      :root:not([data-theme="light"]) .cloud-subtitle,:root:not([data-theme="light"]) .cloud-label,:root:not([data-theme="light"]) .cloud-pw-msg{color:#9AA7B8}
      :root:not([data-theme="light"]) .cloud-pw-msg[data-kind=ok]{color:#4ADE80}
      :root:not([data-theme="light"]) .cloud-pw-msg[data-kind=err]{color:#F87171}
      :root:not([data-theme="light"]) .cloud-status-pill{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.1);color:#D6DDE6}
      :root:not([data-theme="light"]) .cloud-status-pill[data-kind=saved]{background:rgba(56,183,92,.18);border-color:rgba(56,183,92,.32);color:#38B75C}
      :root:not([data-theme="light"]) .cloud-status-pill[data-kind=error],:root:not([data-theme="light"]) .cloud-status-pill[data-kind=login]{background:rgba(241,112,123,.18);border-color:rgba(241,112,123,.32);color:#F1707B}
      :root:not([data-theme="light"]) .cloud-panel .cloud-input{background:#252C37!important;border-color:rgba(255,255,255,.16)!important;color:#F3F6FA!important}
      :root:not([data-theme="light"]) .cloud-panel .cloud-input:focus{border-color:#2886DE!important;box-shadow:0 0 0 2.5px rgba(40,134,222,.34)!important}
      :root:not([data-theme="light"]) .cloud-panel .cloud-pw-toggle{color:#9AA7B8!important}
      :root:not([data-theme="light"]) .cloud-panel .cloud-pw-toggle:hover{background:rgba(255,255,255,.08)!important;color:#5EA8F0!important}
      :root:not([data-theme="light"]) .cloud-icloud-group{background:#242B36;border-color:rgba(255,255,255,.1)}
      :root:not([data-theme="light"]) .cloud-panel .cloud-row{color:#F3F6FA!important}
      :root:not([data-theme="light"]) .cloud-panel .cloud-row+.cloud-row,:root:not([data-theme="light"]) .cloud-pw-panel+.cloud-row{border-top-color:rgba(255,255,255,.08)!important}
      :root:not([data-theme="light"]) .cloud-panel .cloud-row:hover{background:#2C3544!important}
      :root:not([data-theme="light"]) .cloud-row-ico{background:rgba(40,134,222,.2);color:#5EA8F0}
      :root:not([data-theme="light"]) .cloud-row-ico[data-tone=warn]{background:rgba(245,158,11,.2);color:#FBBF24}
      :root:not([data-theme="light"]) .cloud-pw-panel{border-top-color:rgba(255,255,255,.08);background:#1A2029}
      :root:not([data-theme="light"]) .cloud-panel .cloud-btn-ghost{background:rgba(255,255,255,.09)!important;border-color:rgba(255,255,255,.12)!important;color:#F3F6FA!important}
      :root:not([data-theme="light"]) .cloud-panel .cloud-btn-ghost:hover{background:rgba(255,255,255,.15)!important}
      :root:not([data-theme="light"]) .cloud-reset-slot #reset{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.1);color:#9AA7B8}
      :root:not([data-theme="light"]) .cloud-reset-slot #reset:hover{background:rgba(241,112,123,.2);color:#F1707B}
      :root:not([data-theme="light"]) .cloud-panel .cloud-signout-btn{color:#F1707B!important}
      :root:not([data-theme="light"]) .cloud-panel .cloud-signout-btn:hover{background:rgba(241,112,123,.16)!important}
    }
    :root[data-theme="dark"] .wayon-sync-notice{background:#1E242D;border-color:rgba(255,255,255,.1);border-left-color:#2886DE;color:#E5EAF0;box-shadow:0 4px 16px rgba(0,0,0,.36)}
    :root[data-theme="dark"] .wayon-sync-notice[data-kind=saved]{border-left-color:#38B75C;color:#A5E0B4}
    :root[data-theme="dark"] .wayon-sync-notice[data-kind=login],:root[data-theme="dark"] .wayon-sync-notice[data-kind=error]{background:#2A2216;border-color:rgba(251,191,36,.28);border-left-color:#F59E0B;color:#FDE68A}
    :root[data-theme="dark"] .wayon-sync-dot{background:rgba(40,134,222,.22);color:#5EA8F0}
    :root[data-theme="dark"] .wayon-sync-notice[data-kind=saved] .wayon-sync-dot{background:rgba(56,183,92,.2);color:#38B75C}
    :root[data-theme="dark"] .wayon-sync-notice[data-kind=login] .wayon-sync-dot,:root[data-theme="dark"] .wayon-sync-notice[data-kind=error] .wayon-sync-dot{background:rgba(245,158,11,.22);color:#FBBF24}
    :root[data-theme="dark"] .wayon-sync-notice .wayon-sync-retry{background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.12);color:#F3F6FA}
    :root[data-theme="dark"] .wayon-sync-notice .wayon-sync-retry:hover{background:rgba(255,255,255,.16)}
    :root[data-theme="dark"] .wayon-cloud-dialog{background:#1E242D;color:#F3F6FA;border-color:rgba(255,255,255,.12);box-shadow:0 24px 60px -12px rgba(0,0,0,.7)}
    :root[data-theme="dark"] .wayon-cloud-dialog[open]::backdrop{background:rgba(0,0,0,.52)}
    :root[data-theme="dark"] .cloud-dialog-close{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.1);color:#9AA7B8}
    :root[data-theme="dark"] .cloud-dialog-close:hover{background:rgba(255,255,255,.15);color:#F3F6FA}
    :root[data-theme="dark"] .cloud-emblem{background:rgba(40,134,222,.2);color:#5EA8F0;border-color:rgba(40,134,222,.32)}
    :root[data-theme="dark"] .cloud-emblem[data-state=connected]{background:rgba(56,183,92,.2);color:#38B75C;border-color:rgba(56,183,92,.32)}
    :root[data-theme="dark"] .cloud-subtitle,:root[data-theme="dark"] .cloud-label,:root[data-theme="dark"] .cloud-pw-msg{color:#9AA7B8}
    :root[data-theme="dark"] .cloud-pw-msg[data-kind=ok]{color:#4ADE80}
    :root[data-theme="dark"] .cloud-pw-msg[data-kind=err]{color:#F87171}
    :root[data-theme="dark"] .cloud-status-pill{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.1);color:#D6DDE6}
    :root[data-theme="dark"] .cloud-status-pill[data-kind=saved]{background:rgba(56,183,92,.18);border-color:rgba(56,183,92,.32);color:#38B75C}
    :root[data-theme="dark"] .cloud-status-pill[data-kind=error],:root[data-theme="dark"] .cloud-status-pill[data-kind=login]{background:rgba(241,112,123,.18);border-color:rgba(241,112,123,.32);color:#F1707B}
    :root[data-theme="dark"] .cloud-panel .cloud-input{background:#252C37!important;border-color:rgba(255,255,255,.16)!important;color:#F3F6FA!important}
    :root[data-theme="dark"] .cloud-panel .cloud-input:focus{border-color:#2886DE!important;box-shadow:0 0 0 2.5px rgba(40,134,222,.34)!important}
    :root[data-theme="dark"] .cloud-panel .cloud-pw-toggle{color:#9AA7B8!important}
    :root[data-theme="dark"] .cloud-panel .cloud-pw-toggle:hover{background:rgba(255,255,255,.08)!important;color:#5EA8F0!important}
    :root[data-theme="dark"] .cloud-icloud-group{background:#242B36;border-color:rgba(255,255,255,.1)}
    :root[data-theme="dark"] .cloud-panel .cloud-row{color:#F3F6FA!important}
    :root[data-theme="dark"] .cloud-panel .cloud-row+.cloud-row,:root[data-theme="dark"] .cloud-pw-panel+.cloud-row{border-top-color:rgba(255,255,255,.08)!important}
    :root[data-theme="dark"] .cloud-panel .cloud-row:hover{background:#2C3544!important}
    :root[data-theme="dark"] .cloud-row-ico{background:rgba(40,134,222,.2);color:#5EA8F0}
    :root[data-theme="dark"] .cloud-row-ico[data-tone=warn]{background:rgba(245,158,11,.2);color:#FBBF24}
    :root[data-theme="dark"] .cloud-pw-panel{border-top-color:rgba(255,255,255,.08);background:#1A2029}
    :root[data-theme="dark"] .cloud-panel .cloud-btn-ghost{background:rgba(255,255,255,.09)!important;border-color:rgba(255,255,255,.12)!important;color:#F3F6FA!important}
    :root[data-theme="dark"] .cloud-panel .cloud-btn-ghost:hover{background:rgba(255,255,255,.15)!important}
    :root[data-theme="dark"] .cloud-reset-slot #reset{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.1);color:#9AA7B8}
    :root[data-theme="dark"] .cloud-reset-slot #reset:hover{background:rgba(241,112,123,.2);color:#F1707B}
    :root[data-theme="dark"] .cloud-panel .cloud-signout-btn{color:#F1707B!important}
    :root[data-theme="dark"] .cloud-panel .cloud-signout-btn:hover{background:rgba(241,112,123,.16)!important}
    @media(max-width:599px){.wayon-sync-notice{font-size:12.5px;padding:9px 11px}.wayon-sync-notice button{min-height:34px;height:34px}.wayon-cloud-dialog{padding:18px 18px 20px;border-radius:14px}}
    @media(prefers-reduced-motion:reduce){.wayon-sync-spin{animation:none}.wayon-cloud-dialog,.wayon-cloud-dialog::backdrop{transition-duration:.08s!important;transform:none!important}}
  `;
  document.head.append(style);
  const syncMount=document.getElementById('sync'),settings=document.getElementById('account-settings');
  const list=document.getElementById('list');
  const roomTop=syncMount?.closest?.('.top')||((document.documentElement?.classList?.contains?.('wayon-room-root')||document.body?.classList?.contains?.('wayon-room'))?document.querySelector?.('.top'):null);
  if(list)list.before(notice);else if(roomTop)roomTop.after(notice);else if(syncMount)syncMount.after(notice);else document.body.append(notice);
  let client=null,engine=null,user=null,userEmail='',isOwner=false,hasSessionNoPerm=false,initializing=null,connecting=null,authEpoch=0,lastAttempt=0,lastStatusText='',cloudDialog=null,resetSlot=null,form=null,signedInBox=null,switchWrap=null,conflictRow=null,ledgerRow=null;
  const hero=document.createElement('div');hero.className='cloud-hero';
  const emblem=document.createElement('div');emblem.className='cloud-emblem';emblem.innerHTML=ICON_CLOUD;
  const titleEl=document.createElement('h2');titleEl.id='wayon-cloud-title';titleEl.className='cloud-title';titleEl.textContent='登录 Wayon-edu 云端同步';
  const subEl=document.createElement('p');subEl.className='cloud-subtitle';subEl.textContent='登录后在电脑、手机与平板间实时同步勾选、备注与记录。';
  const pillEl=document.createElement('div');pillEl.className='cloud-status-pill';pillEl.hidden=true;
  hero.append(emblem,titleEl,subEl,pillEl);
  const makeRow=(iconHtml,labelText,action,tone)=>{
    const r=document.createElement('button');r.type='button';r.className='cloud-row';
    const ico=document.createElement('span');ico.className='cloud-row-ico';if(tone)ico.dataset.tone=tone;ico.innerHTML=iconHtml;
    const lbl=document.createElement('span');lbl.className='cloud-row-label';lbl.textContent=labelText;
    const chev=document.createElement('span');chev.className='cloud-row-chev';chev.setAttribute('aria-hidden','true');chev.textContent='›';
    r.append(ico,lbl,chev);
    r.onclick=()=>Promise.resolve().then(action).catch(()=>status('连接失败；本机记录保留，请重新连接'));
    return r;
  };
  const syncDialogState=()=>{
    if(!form||!signedInBox||!switchWrap||!conflictRow)return;
    const signedIn=Boolean(engine&&user);
    const nextEmblemState=signedIn?'connected':'disconnected';
    if(emblem.dataset.state!==nextEmblemState){
      emblem.dataset.state=nextEmblemState;
      emblem.innerHTML=signedIn?ICON_CLOUD_OK:ICON_CLOUD;
    }
    titleEl.textContent=signedIn?(userEmail||'已连接云端同步'):'登录 Wayon-edu 云端同步';
    subEl.hidden=signedIn;
    form.hidden=signedIn;
    signedInBox.hidden=!signedIn;
    switchWrap.hidden=!hasSessionNoPerm||signedIn;
    const kind=syncStatusKind(lastStatusText);
    const showPill=signedIn||(kind==='error')||(lastStatusText&&/失败|密码|权限|请输入|超时|连接中|正在/.test(lastStatusText));
    pillEl.hidden=!showPill;
    pillEl.dataset.kind=signedIn&&kind!=='error'?'saved':kind;
    pillEl.textContent=signedIn?(lastStatusText||'已连接云端同步'):lastStatusText;
    const hasConflict=/冲突/.test(lastStatusText);
    conflictRow.hidden=!hasConflict;
    if(ledgerRow)ledgerRow.hidden=document.body.classList.contains('wayon-room')||!isOwner;
    if(cloudDialog?.open&&!panel.open)panel.open=true;
    if(resetSlot)resetSlot.hidden=!signedIn;
  };
  const closeCloudDialog=()=>{
    if(cloudDialog?.open&&typeof cloudDialog.close==='function')cloudDialog.close();
  };
  const restoreFromDialog=()=>{
    password.type='password';pwToggle.innerHTML=ICON_EYE;pwToggle.setAttribute('aria-label','显示密码');pwToggle.setAttribute('aria-pressed','false');
    pwChangeWrap.hidden=true;newPw1.value='';newPw2.value='';pwMsg.textContent='';
    panel.open=false;
    if(settings){settings.append(panel);const r=document.getElementById('reset');if(r&&resetSlot&&r.parentNode===resetSlot)settings.append(r);}
    if(cloudDialog)cloudDialog.returnValue='';
    const kind=syncStatusKind(lastStatusText);
    notice.hidden=!panel.open&&kind!=='login'&&kind!=='error';
  };
  const ensureCloudDialog=()=>{
    if(cloudDialog||typeof HTMLDialogElement==='undefined')return cloudDialog;
    const d=document.createElement('dialog');
    d.id='wayon-cloud-dialog';d.className='wayon-cloud-dialog';
    d.setAttribute('closedby','any');d.setAttribute('aria-labelledby','wayon-cloud-title');
    const head=document.createElement('div');head.className='cloud-dialog-head';
    const closeBtn=document.createElement('button');closeBtn.type='button';closeBtn.className='cloud-dialog-close';closeBtn.textContent='×';closeBtn.setAttribute('aria-label','关闭');
    closeBtn.onclick=closeCloudDialog;
    head.append(closeBtn);
    resetSlot=document.createElement('div');resetSlot.className='cloud-reset-slot';
    d.append(head,resetSlot);
    d.addEventListener('close',restoreFromDialog);
    if(!('closedBy' in HTMLDialogElement.prototype)){
      let downOut=false;
      const isOut=e=>{const r=d.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};
      d.addEventListener('pointerdown',e=>{downOut=isOut(e);});
      d.addEventListener('pointerup',e=>{if(downOut&&isOut(e))d.close();downOut=false;});
    }
    document.body.append(d);
    cloudDialog=d;
    return d;
  };
  const showAccount=()=>{
    if(ledgerRow)ledgerRow.hidden=document.body.classList.contains('wayon-room')||!isOwner;
    const d=ensureCloudDialog();
    if(d&&typeof d.showModal==='function'){
      if(settings)settings.open=false;
      panel.open=true;
      syncDialogState();
      if(resetSlot){
        d.insertBefore(panel,resetSlot);
        const r=document.getElementById('reset');
        if(r){
          if(!r.children?.length)setStaticLabel(r,'重置当前板块记录');
          resetSlot.append(r);
        }
      }else d.append(panel);
      if(!d.open)d.showModal();
      if(!engine||!user)email.focus();
      return;
    }
    notice.append(panel);panel.open=true;notice.hidden=false;syncDialogState();email.focus();
  };
  globalThis.wayonOpenAccount=showAccount;
  const reconnect=async()=>{if(engine)for(const d of getDays())await controller.open(d);else await initialize();};
  const noticeActions=document.createElement('span');noticeActions.className='wayon-sync-actions';
  const loginAction=button('登录同步',showAccount,'wayon-sync-cta'),retryAction=button('重新连接',reconnect,'wayon-sync-retry');
  noticeActions.append(loginAction,retryAction);
  notice.append(noticeDot,message,noticeActions);
  function status(text){
    lastStatusText=text;
    report(text);const kind=syncStatusKind(text);notice.dataset.kind=kind;
    noticeDot.innerHTML=/冲突/.test(text)?ICON_WARN:/连接中|正在/.test(text)?ICON_CLOUD_SYNC:kind==='saved'?ICON_CLOUD_OK:kind==='login'?ICON_CLOUD_OFF:kind==='error'?ICON_WARN:ICON_CLOUD;
    message.textContent=kind==='login'?(text.includes('没有工作台权限')?'当前账号没有工作台权限，请使用电脑上的同一账号登录。':'此设备尚未连接云端，暂时无法显示其他设备的记录。请登录同一账号。'):text;
    loginAction.hidden=kind!=='login';retryAction.hidden=kind==='saved';
    // Routine reads/writes use the fixed sidebar indicator; do not insert/remove a layout row per click.
    notice.hidden=(!panel.open||Boolean(cloudDialog?.open)) && kind!=='login' && kind!=='error';
    if(syncMount){syncMount.title=text;syncMount.dataset.connection=kind==='login'||kind==='error'?'error':kind;}
    syncDialogState();
  }
  const controller={
    remember(day){remember(day);},
    observe(day){
      if(engine){
        const state=engine.days.get(day);
        if(state?.ready){engine.observe(day);return;}
        if(!state && initialViews.has(day)){void engine.open(day,{initialView:initialViews.get(day)});return;}
        if(state)return;
        remember(day);engine.observe(day);return;
      }
      remember(day);
      status(client&&!user&&!initializing&&!connecting?'请登录以同步本次修改；本机输入保留':'尚未连接云端，本机输入保留；连接后自动保存本次修改');
    },
    open(day,opts){
      remember(day);
      if(opts?.background && engine?.days.get(day)?.ready)return engine.refresh(day,opts);
      const p=engine?.open(day,{initialView:initialViews.get(day)});
      if(p?.then)p.then(()=>{if(engine?.days.get(day)?.ready)initialViews.delete(day);},()=>{});
      return p;
    },
    ready:day=>Boolean(engine?.days.get(day)?.ready),
    tryTaskProjectionSwap:(days,apply,rollback)=>Boolean(engine?.tryTaskProjectionSwap(days,apply,rollback))
  };
  if(!config.enabled){status('云端保存尚未配置；当前仅保存在本机');loginAction.hidden=retryAction.hidden=true;return controller;}
  const announceRefresh=async()=>{
    if(typeof client?.functions?.invoke!=='function'||!engine||!user)return;
    const invoke=async(action,request_id,scope)=>{
      if(!engine||!user)throw Error('LOGIN_REQUIRED');
      const {data,error}=await client.functions.invoke('wayon-refresh',{body:{action,...(request_id?{request_id}:{}),...(action==='start'&&scope?{scope}:{})}});
      if(error||!data)throw Error('BACKEND_UNAVAILABLE');return data;
    };
    const api={enabled:false,start:(id,scope)=>invoke('start',id,scope),status:id=>invoke('status',id),reloadPublished:async(opts)=>{if(!refreshPublished)throw Error('PAGE_UNAVAILABLE');if(opts)return refreshPublished({fresh:true,...opts});return refreshPublished({fresh:true});}};
    globalThis.wayonRefreshAPI=api;
    try{api.enabled=(await invoke('capabilities')).enabled===true;}catch{}
    window.dispatchEvent(new Event('wayon-refresh-ready'));
  };
  const runLogin=async()=>{
    password.type='password';pwToggle.innerHTML=ICON_EYE;pwToggle.setAttribute('aria-label','显示密码');pwToggle.setAttribute('aria-pressed','false');
    if(!client)await initialize();
    if(client){
      const ok=await passwordLogin({client,emailInput:email,passwordInput:password,status,connect});
      if(ok)closeCloudDialog();
      return ok;
    }
  };
  const triggerLogin=()=>Promise.resolve().then(runLogin).catch(()=>status('连接失败；本机记录保留，请重新连接'));
  form=document.createElement('form');form.className='cloud-login-form';
  form.addEventListener('submit',event=>{event.preventDefault();void triggerLogin();});
  const emailLabel=document.createElement('label');emailLabel.className='cloud-label';emailLabel.setAttribute('for','wayon-cloud-email');emailLabel.textContent='邮箱';
  const pwLabel=document.createElement('label');pwLabel.className='cloud-label';pwLabel.setAttribute('for','wayon-cloud-password');pwLabel.textContent='密码';
  const pwToggle=document.createElement('button');pwToggle.type='button';pwToggle.className='cloud-pw-toggle';pwToggle.setAttribute('aria-label','显示密码');pwToggle.setAttribute('aria-pressed','false');pwToggle.innerHTML=ICON_EYE;
  pwToggle.onclick=()=>{
    const show=password.type==='password';
    password.type=show?'text':'password';
    pwToggle.innerHTML=show?ICON_EYE_OFF:ICON_EYE;
    pwToggle.setAttribute('aria-label',show?'隐藏密码':'显示密码');
    pwToggle.setAttribute('aria-pressed',String(show));
  };
  const login=document.createElement('button');login.type='submit';login.className='cloud-submit-btn';setStaticLabel(login,'登录');
  login.onclick=event=>{event?.preventDefault?.();return triggerLogin();};
  password.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();void triggerLogin();}});
  form.append(emailLabel,email,pwLabel,password,pwToggle,login);
  switchWrap=document.createElement('div');switchWrap.className='cloud-switch-wrap';switchWrap.hidden=true;
  const switchBtn=button('退出当前无权限账号',async()=>{if(client)await client.auth.signOut();location.reload();},'cloud-signout-btn');
  switchWrap.append(switchBtn);
  signedInBox=document.createElement('div');signedInBox.className='cloud-auth cloud-signed-in';signedInBox.hidden=true;
  const group=document.createElement('div');group.className='cloud-icloud-group';
  const syncRow=makeRow(ICON_SYNC,'立即同步',reconnect);
  conflictRow=makeRow(ICON_WARN,'处理冲突',async()=>{if(engine&&confirm('将当前设备保留的修改保存到云端？其他未修改项目保持原样。'))await engine.resolve(currentDay());},'warn');
  conflictRow.hidden=true;
  const pwChangeWrap=document.createElement('div');pwChangeWrap.className='cloud-pw-panel';pwChangeWrap.hidden=true;
  const newPw1Label=document.createElement('label');newPw1Label.className='cloud-label';newPw1Label.setAttribute('for','wayon-new-pw1');newPw1Label.textContent='新密码';
  const newPw1=document.createElement('input');newPw1.id='wayon-new-pw1';newPw1.type='password';newPw1.className='cloud-input';newPw1.autocomplete='new-password';newPw1.placeholder='至少 6 位新密码';
  const newPw2Label=document.createElement('label');newPw2Label.className='cloud-label';newPw2Label.setAttribute('for','wayon-new-pw2');newPw2Label.textContent='确认新密码';
  const newPw2=document.createElement('input');newPw2.id='wayon-new-pw2';newPw2.type='password';newPw2.className='cloud-input';newPw2.autocomplete='new-password';newPw2.placeholder='再次输入新密码';
  const pwMsg=document.createElement('p');pwMsg.className='cloud-pw-msg';pwMsg.setAttribute('role','status');
  const pwActions=document.createElement('div');pwActions.className='cloud-pw-actions';
  const pwCancel=button('取消',()=>{pwChangeWrap.hidden=true;newPw1.value='';newPw2.value='';pwMsg.textContent='';},'cloud-btn-ghost');
  const pwSave=button('保存新密码',async()=>{
    const a=newPw1.value,b=newPw2.value;
    newPw1.value='';newPw2.value='';
    if(a.length<6){pwMsg.dataset.kind='err';pwMsg.textContent='新密码至少需要 6 位字符';return;}
    if(a!==b){pwMsg.dataset.kind='err';pwMsg.textContent='两次输入的新密码不一致';return;}
    if(!client?.auth?.updateUser){pwMsg.dataset.kind='err';pwMsg.textContent='当前暂不支持修改密码';return;}
    pwMsg.dataset.kind='';pwMsg.textContent='正在更新密码…';
    try{
      const {error}=await withCloudTimeout(client.auth.updateUser({password:a}));
      if(error){pwMsg.dataset.kind='err';pwMsg.textContent='修改密码失败，请稍后重试';return;}
      pwMsg.dataset.kind='ok';pwMsg.textContent='密码已更新';
    }catch{pwMsg.dataset.kind='err';pwMsg.textContent='修改密码超时或失败，请重试';}
  },'cloud-btn-primary');
  pwActions.append(pwCancel,pwSave);
  pwChangeWrap.append(newPw1Label,newPw1,newPw2Label,newPw2,pwMsg,pwActions);
  const pwRow=makeRow(ICON_LOCK,'修改密码',()=>{
    pwChangeWrap.hidden=!pwChangeWrap.hidden;
    pwMsg.textContent='';
    if(!pwChangeWrap.hidden)newPw1.focus();
  });
  const legacyRow=makeRow(ICON_DOWN,'导出本地备份',()=>{
    const day=currentDay(),old=localStorage.getItem('wayon-before-cloud-'+day),recovery=engine&&localStorage.getItem(engine.recoveryKey(day)),tasks=localStorage.getItem('wayon-task-recovery-'+day);
    if(!old&&!recovery&&!tasks){status('当天没有旧本机恢复副本');return;}
    const raw=JSON.stringify({legacy:old?JSON.parse(old):null,cloud_recovery:recovery?JSON.parse(recovery):null,task_recovery:tasks?JSON.parse(tasks):null});
    const a=document.createElement('a'),url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));a.href=url;a.download=`wayon-local-backup-${day}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    status('已导出本机备份');
  });
  ledgerRow=makeRow(ICON_LOCK,'个人私密',()=>{
    closeCloudDialog();
    if(settings)settings.open=false;
    if(typeof globalThis.wayonLedger?.openPrivate==='function')globalThis.wayonLedger.openPrivate();
    else globalThis.wayonLedger?.open?.('private');
  });
  ledgerRow.id='wayon-account-ledger-btn';
  ledgerRow.hidden=true;
  group.append(syncRow,conflictRow,pwRow,pwChangeWrap,legacyRow,ledgerRow);
  const signoutWrap=document.createElement('div');signoutWrap.className='cloud-signout-wrap';
  const logout=button('退出登录',async()=>{if(client)await client.auth.signOut();location.reload();},'cloud-signout-btn');
  signoutWrap.append(logout);
  signedInBox.append(group,signoutWrap);
  panel.append(heading,hero,form,switchWrap,signedInBox);
  if(settings){
    settings.append(panel);
    const summary=settings.querySelector?.(':scope > summary');
    if(summary&&typeof HTMLDialogElement!=='undefined'){
      summary.addEventListener('click',event=>{event.preventDefault();showAccount();});
    }
    if(syncMount&&typeof HTMLDialogElement!=='undefined'){
      syncMount.addEventListener('click',()=>showAccount());
    }
  }else if(!document.body.classList.contains('wayon-room')){if(syncMount)syncMount.after(panel);else document.body.append(panel);}
  async function connect(session){
    if(!session){authEpoch++;engine=null;user=null;userEmail='';isOwner=false;hasSessionNoPerm=false;delete globalThis.wayonRefreshAPI;window.dispatchEvent(new Event('wayon-refresh-ready'));email.hidden=password.hidden=login.hidden=false;status('请登录以保存云端记录；现有本机记录保留');return false;}
    if(connecting)return connecting;
    const epoch=authEpoch;
    connecting=(async()=>{
      if(engine&&user===session.user.id){userEmail=session.user.email||userEmail;hasSessionNoPerm=false;for(const d of getDays())await controller.open(d);syncDialogState();return true;}
      const {data,error}=await withCloudTimeout(client.from('wayon_owner').select('user_id'));
      if(epoch!==authEpoch)return false;
      if(error||data?.length!==1||data[0].user_id!==session.user.id){isOwner=false;hasSessionNoPerm=true;status('此账号没有工作台权限');return false;}
      if(user&&user!==session.user.id){location.reload();return false;}
      user=session.user.id;userEmail=session.user.email||'';isOwner=true;hasSessionNoPerm=false;
      for(const d of getDays())remember(d);
      const hydrateDays=[...initialViews.keys()];
      const beforeHydrate=new Map(hydrateDays.map(d=>[d,structuredClone(capture(d))]));
      if(hydrate)await withCloudTimeout(Promise.resolve().then(()=>hydrate(client,user)));
      if(epoch!==authEpoch)return false;
      for(const [d,before] of beforeHydrate){
        const after=capture(d),init=initialViews.get(d);
        if(!init)continue;
        for(const k of new Set([...Object.keys(before),...Object.keys(after)])){
          let parsed=null;try{parsed=JSON.parse(k);}catch{}
          if(!Array.isArray(parsed)||!['chasing-stop','chasing-done'].includes(parsed[0]))continue;
          if(JSON.stringify(before[k]??null)!==JSON.stringify(after[k]??null)){
            if(after[k]===undefined)delete init[k];else init[k]=structuredClone(after[k]);
          }
        }
      }
      const uuidGen=()=>globalThis.crypto?.randomUUID?.()||'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16);});
      engine=new CheckSync({client,owner:user,storage:localStorage,capture,apply:(day,fields)=>applyCloudView(apply,day,fields),status,uuid:uuidGen});
      email.hidden=password.hidden=login.hidden=true;if(!cloudDialog?.open)panel.open=false;syncDialogState();
      for(const d of getDays())remember(d);
      const days=[...getDays(),...initialViews.keys()].filter((d,i,a)=>a.indexOf(d)===i);
      for(const day of days){await engine.open(day,{initialView:initialViews.get(day)});if(engine.days.get(day)?.ready)initialViews.delete(day);}
      void announceRefresh();return engine.days.get(currentDay())?.ready===true;
    })().catch(()=>{status('云端连接失败或超时；本机输入保留，请重新连接');return false;}).finally(()=>{connecting=null;});
    return connecting;
  }
  async function initialize(){
    if(initializing)return initializing;
    lastAttempt=Date.now();status('正在连接云端，读取其他设备记录…');
    initializing=(async()=>{
      if(!client){
        let shared=null;
        try{if(typeof window!=='undefined'&&window.parent&&window.parent!==window){const candidate=window.parent.wayonSupabaseClient;if(candidate&&candidate.url===config.url&&candidate.client)shared=candidate.client;}}catch{}
        if(shared)client=shared;else{const sdk=await sdkLoader();client=sdk.createClient(config.url,config.key);}
        globalThis.wayonSupabaseClient={url:config.url,client};
        const sub=client.auth.onAuthStateChange((event,session)=>{
          if(['SIGNED_IN','TOKEN_REFRESHED','SIGNED_OUT'].includes(event))setTimeout(()=>void connect(session),0);
        });
        if(shared&&sub?.data?.subscription?.unsubscribe)window.addEventListener('pagehide',()=>sub.data.subscription.unsubscribe(),{once:true});
      }
      const {data,error}=await withCloudTimeout(client.auth.getSession());if(error)throw Error('SESSION_UNAVAILABLE');
      return connect(data?.session||null);
    })().catch(()=>{status('云端连接失败或超时；本机输入保留，请重新连接');return false;}).finally(()=>{initializing=null;});
    return initializing;
  }
  let publishedAt=0,publishedBusy=false;
  const refresh=async(opts)=>{
    if(document.visibilityState==='hidden')return;
    if(engine&&!document.activeElement?.matches('input,textarea,[contenteditable="true"]'))for(const d of getDays())await controller.open(d,opts);
    else if(!engine&&Date.now()-lastAttempt>=30000)await initialize();
    if(refreshPublished&&!publishedBusy&&Date.now()-publishedAt>=60000){publishedBusy=true;publishedAt=Date.now();try{await refreshPublished();}catch{}finally{publishedBusy=false;}}
  };
  let lastFocusRefreshAt=0,lastBlurRefreshAt=0;
  const refreshOnFocus=()=>{const now=Date.now();if(now-lastFocusRefreshAt<1500)return;lastFocusRefreshAt=now;void refresh();};
  setInterval(()=>void refresh({background:true}),15000);
  window.addEventListener('online',async()=>{if(engine){for(const s of engine.days.values()){s.retryCount=0;s.retryAt=0;}await engine.flush();}else await initialize();await refresh();});
  for(const event of ['focus','pageshow'])window.addEventListener(event,refreshOnFocus);
  window.addEventListener('wayon-refresh-published',()=>{publishedAt=0;void refresh();});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshOnFocus();});
  document.addEventListener('focusout',e=>{if(!e?.target?.matches?.('input,textarea,[contenteditable="true"]'))return;const now=Date.now();if(now-lastBlurRefreshAt<5000)return;lastBlurRefreshAt=now;setTimeout(()=>void refresh(),0);});
  void initialize();return controller;
}

// Code-only presentation update: existing page DATA stays on the page, never transmitted.
(() => {
 if(typeof document==='undefined')return;
 const script=document.createElement('script');script.textContent="(() => {\n if(document.documentElement.dataset.wayonPresentation==='v2')return;\n document.documentElement.dataset.wayonPresentation='v2';\n const style=document.createElement('style');style.textContent=`\n.wayon-workbench .assigned-tasks{margin:14px 0 0;padding-left:22px;display:flex;flex-direction:column;gap:14px}\n.wayon-workbench .assigned-task{padding-left:2px;overflow-wrap:anywhere}\n.wayon-workbench .assigned-text{font-size:15px;line-height:1.6;white-space:pre-wrap}\n.wayon-workbench .assigned-details{margin:5px 0 0;padding-left:18px;color:var(--muted);font-size:12px;line-height:1.65}\n.wayon-workbench .assigned-status{column-span:all;margin:0 0 14px;color:var(--muted);font-size:12px;line-height:1.6}\n.wayon-workbench .assigned-copy{display:inline-flex;align-items:center;justify-content:center;width:40px;min-width:40px;height:40px;padding:0}\n.wayon-workbench .assigned-copy svg{width:19px;height:19px;pointer-events:none}\n.wayon-workbench .assigned-copy-status{margin-top:10px;font-size:12px;color:var(--muted)}\n.wayon-workbench .assigned-copy-status:empty{display:none}\n.wayon-workbench .assigned-copy-fallback{margin-top:10px}\n.wayon-workbench[data-mode=\"assigned\"] .bar-lbl,.wayon-workbench[data-mode=\"assigned\"] .track{display:none}\n@media(max-width:599px){.wayon-workbench .assigned-copy{width:44px;min-width:44px;height:44px}.wayon-workbench .assigned-text{font-size:16px}}\n\\n/* Card hierarchy: larger student name, bulk actions at top right, copy last. */\\n.wayon-workbench .head{justify-content:flex-end;align-items:center;gap:8px}\\n.wayon-workbench .head>.name{font-size:24px;line-height:1.35;font-weight:650;flex:1 1 180px;order:0}\\n.wayon-workbench .head>.meta{order:1}.wayon-workbench .head>.state{order:2}\\n.wayon-workbench .head>.small{order:3}.wayon-workbench .head>.study-actions{order:4;display:flex;align-items:center;flex-wrap:nowrap;gap:6px;margin:0}\\n.wayon-workbench .head>.copy{order:10;margin-left:2px}\\n.wayon-workbench .study-card .head{margin-bottom:0}\\n@media(max-width:599px){.wayon-workbench .head>.name{flex-basis:100%;font-size:22px;text-align:left}.wayon-workbench .head{gap:6px}.wayon-workbench .head>.meta{flex:1 1 100%;text-align:right}.wayon-workbench .head .small,.wayon-workbench .head .copy{padding:7px 9px;font-size:12px;min-height:40px}.wayon-workbench .head>.study-actions{gap:5px}}\\n\\n.wayon-workbench button,.wayon-workbench summary{letter-spacing:-.01em}.wayon-workbench .head .small,.wayon-workbench .head .copy{border-radius:10px;font-weight:500}.wayon-workbench .head>.study-actions{gap:6px}@media(max-width:599px){.wayon-workbench .head .small,.wayon-workbench .head .copy{font-size:11px;padding:7px 8px}.wayon-workbench .head>.study-actions{gap:4px}.wayon-workbench .view-switch button{font-size:12px;padding:8px 9px}.wayon-workbench .note-disclosure>summary{font-size:11px}}\\n\\n/* Apple system typography and a full-width wordmark. */\\n:root{--sans:-apple-system,BlinkMacSystemFont,\\'SF Pro Text\\',\\'Helvetica Neue\\',\\'PingFang SC\\',\\'Noto Sans CJK SC\\',\\'Microsoft YaHei\\',sans-serif}\\nbody.wayon-workbench{font-family:var(--sans);font-size:14px;font-weight:400;letter-spacing:-.012em;text-rendering:optimizeLegibility;-webkit-font-smoothing:antialiased}\\n.wayon-workbench button,.wayon-workbench input,.wayon-workbench textarea,.wayon-workbench select,.wayon-workbench summary{font-family:var(--sans);font-weight:400}\\n.wayon-workbench .app-layout{grid-template-rows:auto minmax(0,1fr)}\\n.wayon-workbench .app-brand{grid-column:1/-1;padding:clamp(10px,1.4vw,18px) clamp(24px,5vw,64px) clamp(6px,1vw,12px);border-bottom:1px solid var(--line);border-radius:0 0 20px 20px;overflow:hidden;background:var(--card);box-shadow:0 4px 20px rgba(0,0,0,.03);display:flex;align-items:flex-end;justify-content:space-between;gap:20px;position:relative}\n.wayon-workbench .brand-title{font-family:-apple-system,BlinkMacSystemFont,'SF Pro Display','Inter','Helvetica Neue',sans-serif;font-size:clamp(76px,15vw,175px);line-height:.82;letter-spacing:-.065em;font-weight:550;color:var(--fg);margin:0;white-space:nowrap;user-select:none;-webkit-font-smoothing:antialiased}\n.wayon-workbench .brand-title:before{display:none!important;content:none!important}\n.wayon-workbench .brand-meta{font-size:13px;font-weight:500;letter-spacing:-.01em;color:var(--muted);align-self:flex-start;padding-top:6px;white-space:nowrap}\n.wayon-workbench .sidebar{grid-column:1;grid-row:2;padding-top:24px}.wayon-workbench .main-content{grid-column:2;grid-row:2}\n.wayon-workbench .head>.name{font-size:24px;font-weight:600;letter-spacing:-.025em;line-height:1.4}\n.wayon-workbench .task .txt,.wayon-workbench .study-task-text{font-size:15px;line-height:1.55;font-weight:400}\n.wayon-workbench .head button{font-weight:500}.wayon-workbench #view-title{font-weight:600;letter-spacing:-.035em}\n@media(max-width:859px){.wayon-workbench .app-brand{padding:10px 20px 8px;border-radius:0 0 16px 16px}.wayon-workbench .brand-title{font-size:clamp(52px,13vw,80px);line-height:.82}.wayon-workbench .brand-meta{font-size:12px}.wayon-workbench .sidebar-top{display:none}.wayon-workbench #tabs button{font-size:12px;padding:8px 5px}.wayon-workbench .head>.name{font-size:22px}}\n@media(max-width:599px){.wayon-workbench .app-brand{padding:8px 16px 6px;border-radius:0 0 14px 14px}.wayon-workbench .brand-title{font-size:clamp(42px,14vw,54px);line-height:.82}.wayon-workbench .brand-meta{display:none}}\n\n.wayon-workbench .sidebar-top,.wayon-workbench .nav-section:not(.date-section)>.section-label{display:none}\\n.wayon-workbench #tabs{display:flex;flex-direction:column;gap:5px;padding:0 4px}\n.wayon-workbench #tabs button{display:flex;align-items:center;gap:11px;min-height:40px;width:100%;padding:8px 14px;border:0;border-radius:10px;text-align:left;background:transparent;color:var(--fg-secondary);font-size:14px;font-weight:500;letter-spacing:-.015em;white-space:nowrap;transition:background .15s ease,color .15s ease}\n.wayon-workbench #tabs button:hover{background:var(--line);color:var(--fg)}\n.wayon-workbench #tabs button.on{background:var(--accent-subtle);color:var(--accent);font-weight:600}\n.wayon-workbench #tabs button:before{content:'';width:18px;height:18px;flex:none;background:currentColor;mask:var(--nav-icon) center/contain no-repeat;-webkit-mask:var(--nav-icon) center/contain no-repeat;opacity:.75}\n.wayon-workbench #tabs button.on:before{opacity:1}\n#nav-today{--nav-icon:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Crect%20x%3D%223%22%20y%3D%224%22%20width%3D%2218%22%20height%3D%2218%22%20rx%3D%222%22%20ry%3D%222%22%2F%3E%3Cline%20x1%3D%2216%22%20y1%3D%222%22%20x2%3D%2216%22%20y2%3D%226%22%2F%3E%3Cline%20x1%3D%228%22%20y1%3D%222%22%20x2%3D%228%22%20y2%3D%226%22%2F%3E%3Cline%20x1%3D%223%22%20y1%3D%2210%22%20x2%3D%2221%22%20y2%3D%2210%22%2F%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2215%22%20r%3D%221.5%22%20fill%3D%22black%22%2F%3E%3C%2Fsvg%3E)}\n#nav-notice{--nav-icon:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22M18%208A6%206%200%200%200%206%208c0%207-3%209-3%209h18s-3-2-3-9%22%2F%3E%3Cpath%20d%3D%22M13.73%2021a2%202%200%200%201-3.46%200%22%2F%3E%3C%2Fsvg%3E)}\n#nav-rooms{--nav-icon:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Crect%20x%3D%223%22%20y%3D%223%22%20width%3D%2218%22%20height%3D%2218%22%20rx%3D%222%22%20ry%3D%222%22%2F%3E%3Cline%20x1%3D%223%22%20y1%3D%229%22%20x2%3D%2221%22%20y2%3D%229%22%2F%3E%3Cline%20x1%3D%229%22%20y1%3D%2221%22%20x2%3D%229%22%20y2%3D%229%22%2F%3E%3C%2Fsvg%3E)}\n.wayon-workbench .workspace-heading,.wayon-workbench .eyebrow,.wayon-workbench #view-title,.wayon-workbench #view-subtitle{display:none!important}\n.wayon-workbench .workspace-top-bar{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:0 0 10px;flex-wrap:wrap}\n.wayon-workbench .workspace-top-bar .view-switch{margin:0}\n.wayon-workbench .workspace-top-bar .date-section{margin-left:auto;display:flex;align-items:center}\n.wayon-workbench .workspace-top-bar .date-section .section-label{display:none!important}\n.wayon-workbench .workspace-top-bar #days{display:inline-flex;flex-direction:row;align-items:center;gap:8px;padding:0}\n.wayon-workbench .workspace-sub-bar{display:flex;align-items:center;justify-content:flex-end;gap:12px;margin:0 0 16px auto;width:100%}\n.wayon-workbench #schedule-health{margin:0;font-size:11.5px;color:var(--muted);line-height:1.4}\n.wayon-workbench #schedule-health.health-ok{display:inline-flex;align-items:center;gap:5px;padding:3px 8px;border-radius:6px;background:transparent;color:var(--muted)}\n.wayon-workbench #schedule-health.health-ok::before{content:'';width:6px;height:6px;border-radius:50%;background:var(--done);flex:none}\n.wayon-workbench .study-slot{display:inline-flex;align-items:center}\n.wayon-workbench .study-toolbar{display:inline-flex;align-items:center;gap:8px;padding:0;margin:0}\n.wayon-workbench .study-toolbar .meta{display:none!important}\n.wayon-workbench #study-add{height:32px;min-height:32px;padding:0 12px;border-radius:8px;font-size:12px;font-weight:550;border:1px solid var(--line-strong);background:var(--card);color:var(--fg);box-shadow:0 1px 2px rgba(0,0,0,.03);cursor:pointer;white-space:nowrap;transition:all .15s ease}\n.wayon-workbench #study-add:hover{background:var(--line);color:var(--fg)}\n#day-picker{width:100%;min-height:42px;border:1px solid var(--line-strong);border-radius:10px;padding:8px 32px 8px 36px;background-color:var(--card);background-image:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%236e6e73%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Crect%20x%3D%223%22%20y%3D%224%22%20width%3D%2218%22%20height%3D%2218%22%20rx%3D%222%22%20ry%3D%222%22%2F%3E%3Cline%20x1%3D%2216%22%20y1%3D%222%22%20x2%3D%2216%22%20y2%3D%226%22%2F%3E%3Cline%20x1%3D%228%22%20y1%3D%222%22%20x2%3D%228%22%20y2%3D%226%22%2F%3E%3Cline%20x1%3D%223%22%20y1%3D%2210%22%20x2%3D%2221%22%20y2%3D%2210%22%2F%3E%3C%2Fsvg%3E),url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%236e6e73%22%20stroke-width%3D%222.5%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpolyline%20points%3D%226%209%2012%2015%2018%209%22%2F%3E%3C%2Fsvg%3E);background-position:left 11px center,right 11px center;background-repeat:no-repeat;background-size:15px 15px,11px 11px;appearance:none;-webkit-appearance:none;-moz-appearance:none;color:var(--fg);font:inherit;font-size:13.5px;font-weight:550;letter-spacing:-.01em;box-shadow:0 1px 3px rgba(0,0,0,.03);cursor:pointer;transition:border-color .15s ease,box-shadow .15s ease}\n#day-picker:hover{border-color:var(--accent)}\n#day-picker:focus{outline:none;border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-subtle)}\n.wayon-workbench #days .home-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;width:100%;min-height:34px;padding:6px 12px;border:1px solid rgba(0,113,227,.25);border-radius:9px;background:var(--accent-subtle);color:var(--accent);font-size:12px;font-weight:550;cursor:pointer;transition:all .16s ease}\n.wayon-workbench #days .home-btn:hover{background:var(--accent);color:#fff;border-color:var(--accent)}\n@media(max-width:859px){\n.wayon-workbench #tabs button{justify-content:center;min-height:44px;gap:6px;font-size:13px}\n.wayon-workbench #days .home-btn{width:auto;flex:none;min-height:40px;padding:8px 12px}\n}`;document.head.append(style);\n // Translate interface controls only. Student data, copy text, state and aria identities stay intact.\n(() => {\n  const labels = new Map(Object.entries({\n    '今天':'Today','待催':'Follow-ups','安排':'Planning',\n    '任务安排':'Tasks','完成记录':'Progress','课前 / 课后抽背':'Vocabulary Check',\n    '明日课程':'Tomorrow’s Classes','课程通知':'Class Notices','教室':'Rooms','教室使用':'Rooms',\n    '回到今天':'Today','回到明天':'Tomorrow','⟲ 回到今天':'⟲ Back to Today','⟲ 回到明天':'⟲ Back to Tomorrow',\n    '全部完成':'All Done','全部✅':'All Done','全部未完成':'All Not Done',\n    '复制':'Copy','再次复制':'Copy Again','再复制一次':'Copy Again',\n    '复制催交信息':'Copy Reminder','复制失败，请重试':'Retry Copy',\n    '请手动选中下方文字复制':'Copy Manually','已复制并收纳 · 展开':'Copied · Expand',\n    '展开':'Expand',\n    '停止催缴':'Stop Reminders','恢复催缴':'Resume Reminders',\n    '重置复制标记':'Reset Copy','移除':'Remove','撤销':'Undo','收起':'Collapse','收起 ▴':'Collapse',\n    '添加备注':'Add Note','查看 / 编辑备注':'Edit Note',\n    '＋ 新增自习任务':'+ Self-study Task','+ 添加一项任务':'+ Add Task',\n    '保存到今日任务':'Save Tasks','取消':'Cancel','关闭':'Close',\n    '收起编辑':'Close Editor','✎ 编辑/粘贴任务':'Edit Tasks',\n    '⚡ 识别并应用任务':'Apply Tasks','⚡ 识别并替换完成情况':'Apply Progress',\n    '恢复默认任务':'Restore Default','重置当前板块记录':'Reset View',\n    '设置与账户':'Settings & Account','账户与连接':'Account & Connection',\n    '登录':'Sign In','重新连接':'Reconnect','处理冲突':'Resolve Conflict',\n    '下载旧本机记录':'Download Backup','退出':'Sign Out',\n    '未标':'Unmarked','✅ 完成':'✅ Done','❌ 未完成':'❌ Not Done',\n    '清空':'Clear','从大厅删除':'Remove from Hall',\n    '打印':'Print','导出':'Export','筛选':'Filter','搜索':'Search'\n  }));\n  if (globalThis.__wayonLabelsObserverInstalled) return;\n  globalThis.__wayonLabelsObserverInstalled = true;\n  const excl = '#feedback-panel, .vx-overlay, .vx-toast, .wayon-vshare-toast, #memo-panel, #wayon-rules-dialog, #mocks-panel, #ledger-panel, .ldg-dialog, .cloud-panel, .cloud-auth, .wayon-sync-notice, #wayon-cloud-dialog, .vq-card, .vq, #library-panel, .mr-dialog, .sp-dialog, #wayon-targeted-dialog, #memo-today-banner, #schedule-change-banner, #memo-ics-dialog, #wayon-hover-tip, .ux-past > summary, .ux-plan-quiz, .ux-notice-prequiz, .removed-shelf, .is-dialog, #workflow-guide, #ux-student, #ux-cmdk, #sync, #completion-refresh-state, #schedule-health';\n  const translate = () => {\n    for (const e of document.querySelectorAll('button, summary')) {\n      // Do not replace controls containing child widgets, locked buttons, or user-supplied task text.\n      if (e.dataset?.iconLock === '1' || e.getAttribute?.('data-icon-lock') === '1' || e.closest?.('[data-icon-lock=\"1\"]') || e.closest?.(excl) || e.id === 'reset') continue;\n      if (e.children.length) continue;\n      const text=e.textContent.trim();\n      const value=labels.get(text) || (/^(?:✅ |☐ )?课前$/.test(text)?'Before Class'+(text.includes('✅')?' ✓':''):\n        /^(?:✅ |☐ )?课后$/.test(text)?'After Class'+(text.includes('✅')?' ✓':''):null);\n      if (value && value!==text) e.textContent=value;\n    }\n  };\n  let raf = 0;\n  const schedule = records => {\n    if (Array.isArray(records) && records.length && records.every(r => {\n      if (r?.type === 'childList' && r.target === document.body) {\n        const nodes = [...(r.addedNodes || []), ...(r.removedNodes || [])].filter(n => n && n.nodeType === 1);\n        if (nodes.length > 0 && nodes.every(n => Boolean(n.matches?.(excl) || n.closest?.(excl)))) return true;\n      }\n      const t = r?.target;\n      const el = t && t.nodeType === 1 ? t : t?.parentElement;\n      return Boolean(el?.closest?.(excl));\n    })) return;\n    if (raf) return;\n    raf = (typeof requestAnimationFrame === 'function' ? requestAnimationFrame : cb => setTimeout(cb, 0))(() => { raf = 0; translate(); });\n  };\n  new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,characterData:true});\n  translate();\n})();\n\n if(!document.body.classList.contains('wayon-workbench') || document.querySelector('.app-brand'))return;\n const layout=document.querySelector('.app-layout'),brand=document.createElement('header');brand.className='app-brand';\n const wordmark=document.createElement('h1');wordmark.className='brand-title';wordmark.textContent='Wayon';brand.append(wordmark);const meta=document.createElement('span');meta.className='brand-meta';meta.textContent='Teaching Workspace';brand.append(meta);layout.prepend(brand);\n document.querySelector('.sidebar-top .brand-title')?.remove();\n// Display only: assignment evidence never changes manual marks or cloud fields.\nfunction renderAssigned(){\n  const record=(DATA._assigned||{})[cur];\n  const status=['verified','partial','unavailable'].includes(record?.status)?record.status:'unavailable';\n  const count=document.getElementById('count');document.getElementById('fill').style.width='0%';\n  const message=value=>{const p=document.createElement('div');p.className='sub';p.textContent=value;list.append(p);};\n  if(status==='unavailable'){count.textContent='布置记录未读取';message('该日布置记录尚未读取');return;}\n  const students=(Array.isArray(record.students)?record.students:[]).map(student=>({\n    name:typeof student.name==='string'?student.name.replace(/[【】「」]/g,'').trim():'',\n    tasks:(Array.isArray(student.tasks)?student.tasks:[]).filter(task=>typeof task.text==='string'&&task.text.trim()).map(task=>({\n      text:task.text.trim(),details:[...new Set((Array.isArray(task.details)?task.details:[]).filter(value=>typeof value==='string'&&value.trim()).map(value=>value.trim()))]\n    }))\n  })).filter(student=>student.name&&student.tasks.length);\n  const taskCount=students.reduce((total,student)=>total+student.tasks.length,0);\n  count.textContent=students.length+' 人 · '+taskCount+' 项已布置';\n  if(status==='partial'){const p=document.createElement('p');p.className='assigned-status';p.setAttribute('role','status');p.textContent='以下为已核验的布置记录，其他记录尚未完整读取。';list.append(p);}\n  if(!students.length){message(status==='verified'?'该日没有已核验的布置记录':'暂无可显示的已核验布置记录');return;}\n  for(const student of students){\n    const card=document.createElement('section');card.className='item assigned-card';\n    const head=document.createElement('div');head.className='head';\n    const name=document.createElement('div');name.className='name';name.textContent=student.name;\n    const meta=document.createElement('div');meta.className='meta';meta.textContent=student.tasks.length+' 项已布置';\n    const copy=document.createElement('button');copy.type='button';copy.className='copy assigned-copy';copy.title='复制已布置任务';copy.setAttribute('aria-label','复制已布置任务');\n    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.7');svg.setAttribute('aria-hidden','true');\n    const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M8 8h12v12H8z M16 8V4H4v12h4');svg.append(path);copy.append(svg);\n    const feedback=document.createElement('div');feedback.className='assigned-copy-status';feedback.setAttribute('role','status');\n    const fallback=document.createElement('pre');fallback.className='assigned-copy-fallback';fallback.hidden=true;fallback.tabIndex=0;fallback.setAttribute('aria-label','可手动复制的已布置任务');\n    copy.onclick=()=>{\n      const value=['【'+student.name+'】'+cur+' 已布置任务','',...student.tasks.flatMap((task,i)=>[(i+1)+'、'+task.text,...task.details.map(detail=>'  '+detail)])].join('\\n');\n      const success=()=>{feedback.textContent='已复制';fallback.hidden=true;};\n      const fail=()=>{feedback.textContent='复制失败，请手动选中下方文字复制。';fallback.textContent=value;fallback.hidden=false;};\n      try{if(navigator.clipboard?.writeText){navigator.clipboard.writeText(value).then(success,fail);return;}}catch{}\n      const temporary=document.createElement('textarea');temporary.value=value;temporary.style.position='fixed';temporary.style.opacity='0';document.body.append(temporary);temporary.focus();temporary.select();\n      let copied=false;try{copied=document.execCommand('copy')===true;}catch{}temporary.remove();if(copied)success();else fail();\n    };\n    head.append(name,meta,copy);card.append(head);\n    const tasks=document.createElement('ol');tasks.className='assigned-tasks';\n    for(const task of student.tasks){\n      const row=document.createElement('li');row.className='assigned-task';\n      const text=document.createElement('div');text.className='assigned-text';text.textContent=task.text;row.append(text);\n      if(task.details.length){const details=document.createElement('ul');details.className='assigned-details';for(const detail of task.details){const item=document.createElement('li');item.textContent=detail;details.append(item);}row.append(details);}\n      tasks.append(row);\n    }\n    card.append(tasks,feedback,fallback);list.append(card);\n  }\n}\n\n const renderNew = function render(){\n  if (globalThis._wayonSuppressRender) { globalThis.wayonVocabSync?.(); return; }\n  if (typeof deferredRender !== \"undefined\") deferredRender = false;\n  if ((document.body?.dataset?.ledgerOpen || document.querySelector?.('.ldg-dialog[open]')?.open === true) && document.getElementById('nav-today')) return;\n  if (mode === 'classroom' && document.getElementById('classroom-frame')) return;\n  if (mode === 'quiz' && document.querySelector('#list .quiz')?.dataset?.day === cur && qzDay === cur) { globalThis.wayonVocabSync?.(); return; }\n  const rows = DATA[cur] || [];\n  const shown = mode === \"notice\" ? curN : cur;\n  document.getElementById(\"d\").textContent = rel(shown) + mdOf(shown);\n  const group = mode === 'notice' ? 'notice' : mode === 'classroom' ? 'rooms' : 'today';\n  const days = document.getElementById('days'); days.textContent = '';\n  const recent14=Array.from({length:14},(_,i)=>shift(today,-13+i)),notice8=Array.from({length:8},(_,i)=>shift(tomorrow,-7+i));\n  const wkOf=d=>{const t=new Date(d+'T12:00:00Z');return Number.isNaN(t.getTime())?'':' 周'+'日一二三四五六'[t.getUTCDay()];};\n  const dlist = mode === 'notice' ? [...new Set([...notice8,...Object.keys(NOTICE),tomorrow,curN])].sort() : [...new Set([...recent14,...DAYS,...Object.keys(DATA._sess||{}),...(mode==='assigned'?Object.keys(DATA._assigned||{}):[]),today,cur])].sort();\n  const picker=document.createElement('select');picker.id='day-picker';picker.setAttribute('aria-label','查看日期');\n  for(const day of dlist){const o=document.createElement('option');o.value=day;const r=rel(day);o.textContent=r?r+mdOf(day):mdOf(day)+wkOf(day);o.selected=day===shown;picker.append(o);}\n  const pickOpt=document.createElement('option');pickOpt.value='__pick__';pickOpt.textContent='选择其他日期…';picker.append(pickOpt);\n  const customDate=document.createElement('input');customDate.type='date';customDate.id='wayon-custom-date';customDate.tabIndex=-1;customDate.setAttribute('aria-hidden','true');customDate.style.cssText='position:fixed;right:28px;top:52px;width:1px;height:1px;opacity:0;pointer-events:none;border:0;padding:0';customDate.value=shown;days.append(customDate);\n  const jumpToDay=val=>{if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(val))return;if(mode==='notice'){curN=val;nload();render();nwatch();}else{cur=val;load();pload();if(typeof qload==='function')qload();render();watch();}};\n  customDate.onchange=()=>{if(customDate.value)jumpToDay(customDate.value);};\n  picker.onchange=()=>{if(picker.value==='__pick__'){picker.value=shown;customDate.value=shown;try{if(typeof customDate.showPicker==='function')customDate.showPicker();else customDate.click();}catch{customDate.click();}return;}jumpToDay(picker.value);};\n  const isDefaultDay=shown===(mode==='notice'?tomorrow:today);\n  const home=document.createElement('button');home.type='button';home.className='home-btn';home.textContent=mode==='notice'?'⟲ 回到明天':'⟲ 回到今天';\n  home.hidden=isDefaultDay;\n  home.onclick=()=>{if(mode==='notice'){curN=tomorrow;nload();render();nwatch();}else{cur=today;load();pload();if(typeof qload==='function')qload();render();watch();}};\n  let topBar=document.querySelector('.workspace-top-bar');if(!topBar){topBar=document.createElement('div');topBar.className='workspace-top-bar';const subtabs=document.getElementById('subtabs');subtabs?.parentNode?.insertBefore(topBar,subtabs);if(subtabs)topBar.append(subtabs);const dateSec=document.querySelector('.date-section');if(dateSec)topBar.append(dateSec);}\n  let subBar=document.querySelector('.workspace-sub-bar');if(!subBar){subBar=document.createElement('div');subBar.className='workspace-sub-bar';const health=document.getElementById('schedule-health');health?.parentNode?.insertBefore(subBar,health);if(health)subBar.append(health);const slot=document.createElement('div');slot.id='study-slot';slot.className='study-slot';subBar.append(slot);}\n  days.append(picker,home);document.querySelector('.date-section').hidden=['chasing','classroom'].includes(mode);\n  const studySlot=document.getElementById('study-slot');if(studySlot){studySlot.textContent='';studySlot.style.display=['plan','done'].includes(mode)?'':'none';}\n  const tabs=document.getElementById('tabs');tabs.textContent='';\n  for(const [id,label,initial] of [['today','今天',bjHour<13?'plan':'done'],['notice','课程通知','notice'],['rooms','教室','classroom']]){\n    const b=document.createElement('button');b.type='button';b.id='nav-'+id;b.textContent=label;b.className=group===id?'on':'';b.setAttribute('aria-pressed',String(group===id));\n    b.onclick=()=>{mode=initial;render();if(mode===\"notice\")nwatch();else if(mode!==\"classroom\")watch();};tabs.append(b);\n  }\n  const subtabs=document.getElementById('subtabs');subtabs.textContent='';\n  const sections=group==='today'?[['plan','任务安排'],['done','完成记录'],['quiz','课前 / 课后抽背'],['assigned','今日已布置'],['chasing','待催']]:[];\n  for(const [id,label] of sections){const b=document.createElement('button');b.type='button';b.id='tab-'+id;b.textContent=label;b.title=label;b.setAttribute('aria-label',label);b.className=mode===id?'on':'';b.setAttribute('aria-pressed',String(mode===id));b.onclick=()=>{mode=id;render();if(mode===\"chasing\")watch();};subtabs.append(b);}\n  subtabs.hidden=!sections.length;\n  document.getElementById(\"ttl\").textContent = mode === \"plan\" ? \"任务安排\" : mode === \"quiz\" ? \"单词抽背情况\" : mode === \"notice\" ? \"课程通知\" : mode === \"assigned\" ? \"今日已布置\" : mode === \"chasing\" ? \"待催作业\" : mode === \"classroom\" ? \"教室使用\" : \"任务完成情况\";\n  document.getElementById('view-title').textContent={today:'今天',notice:'课程通知',rooms:'教室使用'}[group];\n  document.getElementById(\"view-subtitle\").textContent=rel(shown)+mdOf(shown)+\" · \"+document.getElementById(\"ttl\").textContent;\n  document.getElementById(\"sub\").textContent = mode === \"notice\"\n    ? \"每个有课的学生一张卡片（默认显示明天的课）。点「复制」发给学生 / 家长，卡片记下已复制时间。\"\n    : mode === \"quiz\"\n    ? \"只用来记录今天有没有给学生抽背：一个学生 + 一节课一行（班课拆开每人一行），课前抽了点「课前」，课后抽了点「课后」，再点一下取消。\"\n    : mode === \"plan\"\n    ? \"每人一份当天计划，点「复制」贴到群里。系统是否已布置见卡片提示，完成情况另行记录。\"\n    : mode === \"chasing\"\n    ? \"本系统发布台账与老师明确未完成的任务催缴清单，点「复制催交信息」贴到群里催缴，复制后卡片自动收纳到底部。\"\n    : mode === \"classroom\"\n    ? \"各教室排课与自习占用情况（支持点击格子修改、拖拽排课与时间重叠两两冲突检测）。\"\n    : \"点每条任务右边的按钮切换 未标 → ✅ → ❌；需要说明就写在备注里。标完点「复制」，贴到群里。任务以备忘录里的最新内容为准。\";\n  list.textContent = \"\";\n  document.getElementById('reset').hidden=!['plan','done','quiz','chasing','notice'].includes(mode)||Boolean(document.body?.dataset?.airconOpen||document.body?.dataset?.memoOpen||document.body?.dataset?.feedbackOpen||document.body?.dataset?.mocksOpen||document.body?.dataset?.ledgerOpen);\n  const healthDay = mode === \"notice\" ? curN : cur;\n  const health = (DATA._schedule_status || {})[healthDay];\n  const healthBox = document.getElementById(\"schedule-health\");\n  const showHealth = !['assigned', 'chasing', 'classroom'].includes(mode) && health;\n  healthBox.className=\"health-box \"+(health?.status==='error'?'health-error':'health-ok');\n  const shTime = value => value ? new Date(value).toLocaleString(\"zh-CN\", {timeZone:\"Asia/Shanghai\", hour12:false}) : \"未记录\";\n  healthBox.textContent = !showHealth ? \"\" : health.status === \"error\"\n    ? \"⚠️ \" + healthDay + \" 课表／页面未确认更新；旧内容仅供参考。上次成功核对：\" + shTime(health.last_success_at) + \"；本次检查：\" + shTime(health.checked_at)\n    : \"课表核对时间（北京时间）：\" + shTime(health.checked_at);\n  if(typeof study!=='undefined' && ['plan','done'].includes(mode)){study.toolbar(list,cur,[...(DATA[cur]||[]).map(r=>r[0]),...(PLAN[cur]||[]).map(r=>r[0])]);const bar=list.querySelector('.study-toolbar');if(bar&&studySlot)studySlot.append(bar);}\n  document.body.setAttribute(\"data-mode\", mode);\n  if(mode==='assigned'){\n    document.querySelector('.bar').style.display='';document.getElementById('days').style.display='';\n    renderAssigned();return;\n  }\n  if (showHealth && health.status === \"error\" && !(mode === \"notice\" ? (NOTICE[healthDay] || []).length : rows.length)) {\n    document.querySelector(\".bar\").style.display = \"\";\n    document.getElementById(\"days\").style.display = \"\";\n    const warning = document.createElement(\"div\"); warning.className = \"sub\";\n    warning.textContent = \"读取或刷新失败，无法确认是否有课／有任务；没有可显示的旧记录。\";\n    list.append(warning); document.getElementById(\"count\").textContent = \"状态未知\";\n    document.getElementById(\"fill\").style.width = \"0%\";\n    if(typeof study!=='undefined' && ['plan','done'].includes(mode))study.renderCards(list,cur,mode);\n    return;\n  }\n  if (mode === \"classroom\") {\n    document.querySelector(\".bar\").style.display = \"none\";\n    document.getElementById(\"days\").style.display = \"none\";\n    if (!document.getElementById(\"classroom-frame\")) {\n      list.textContent = \"\";\n      renderClassroom();\n    }\n    return;\n  } else {\n    document.querySelector(\".bar\").style.display = \"\";\n    document.getElementById(\"days\").style.display = \"\";\n  }\n  if (mode === \"notice\") { renderNotice(); return; }\n  if (mode === \"plan\") { renderPlan(); return; }\n  if (mode === \"chasing\") { renderChasing(); return; }\n  if (mode === \"quiz\") { renderQuiz(rows); const qr = quizRows(rows), n = qr.filter(r => qget(qk(r)).pre && qget(qk(r)).post).length;\n    document.getElementById(\"count\").textContent = n + \" / \" + qr.length + \" 课前课后都抽了\";\n    document.getElementById(\"fill\").style.width = (qr.length ? n / qr.length * 100 : 0) + \"%\"; return; }\n  const bottomD = [];\n  if(typeof study!=='undefined')study.renderCards(list,cur,'done',bottomD);\n  if (!rows.length) { if(typeof study!=='undefined' && study.cards(cur).length){bottomD.forEach(e=>list.append(e));if(typeof renderRemovedShelf==='function')renderRemovedShelf();summary(rows);return;} const e = document.createElement(\"div\"); e.className = \"sub\"; e.textContent = (cur in DATA) ? (\"🎉 \" + rel(cur) + mdOf(cur) + \" 暂无排课与自习任务，全天无任务安排。\") : (\"这天还没生成（\" + rel(cur) + mdOf(cur) + \" 的任务清单要先跑 tasks / sync-notes）。\"); list.append(e); if(typeof renderRemovedShelf==='function')renderRemovedShelf(); summary(rows); return; }\n  rows.forEach((r, ri) => {\n    const s = get(r[0]);\n    const currentTasks = getTasks(r[0], r[3]);\n    const dispName = (typeof displayName === \"function\" ? displayName(r[0]) : (globalThis.wayonBaseDisplayName || (v => String(v || \"\").replace(/[【】「」]/g, \"\").trim()))(globalThis.wayonDisplayName?.(r[0]) || r[0]));\n    const el = document.createElement(\"div\"); el.className = \"item\" + (s.c ? \" copied\" : \"\");\n    const head = document.createElement(\"div\"); head.className = \"head\";\n    const name = document.createElement(\"div\"); name.className = \"name\"; name.textContent = (ri+1) + \". \" + dispName;\n    const okn = currentTasks.filter((t,i) => taskVisible(r[0],t,i) && mk(s,t,i) === \"ok\").length;\n    const meta = document.createElement(\"div\"); meta.className = \"meta\"; meta.textContent = r[1] + \" · 完成 \" + okn + \"/\" + currentTasks.filter((t,i) => taskVisible(r[0],t,i)).length;\n    head.append(name, meta);\n    if (s.c){ const x = document.createElement(\"div\"); x.className = \"state\"; x.textContent = \"✓ 已复制 \" + s.c; head.append(x); }\n    const pre = document.createElement(\"pre\"); pre.hidden = true; pre.textContent = text(r);\n    const b = document.createElement(\"button\"); b.type = \"button\"; b.className = \"copy\"; b.id = \"copy-\" + ri;\n    b.textContent = s.c ? \"再复制一次\" : \"复制\";\n    b.onclick = () => {\n      const mark = () => { s.c = typeof hhmm === 'function' ? hhmm() : new Date().toLocaleTimeString(\"zh-CN\",{hour:\"2-digit\",minute:\"2-digit\"}); save(); render(); };\n      const fail = () => { b.textContent = \"请手动选中下方文字复制\"; pre.textContent = text(r); pre.hidden = false; };\n      if (typeof copyWithFallback === 'function') copyWithFallback(text(r), mark, fail); else try { navigator.clipboard.writeText(text(r)).then(mark, fail); } catch(e) { fail(); }\n    };\n    head.append(b);\n    const all = document.createElement(\"button\"); all.type = \"button\"; all.className = \"small\"; all.textContent = \"全部✅\";\n    all.onclick = () => { currentTasks.forEach((t,i) => { if(taskVisible(r[0],t,i)) s.m[i] = \"ok\"; }); s.c = \"\"; save(); render(); };\n    head.append(all);\n    const none=document.createElement('button');none.type='button';none.className='small';none.textContent='全部未完成';\n    none.onclick=()=>{currentTasks.forEach((t,i)=>{if(taskVisible(r[0],t,i))s.m[i]='no';});s.c='';save();render();};head.append(none);\n    const draftKey = cur + \":done:\" + r[0];\n    const editBtn = document.createElement(\"button\"); editBtn.type = \"button\"; editBtn.className = \"small edit-btn\";\n    editBtn.textContent = openEditors.has(r[0]) ? \"收起编辑\" : \"✎ 编辑/粘贴任务\";\n    editBtn.onclick = () => {\n      if (openEditors.has(r[0])) { openEditors.delete(r[0]); if (typeof draftEditors !== 'undefined') draftEditors.delete(draftKey); }\n      else openEditors.add(r[0]);\n      render();\n    };\n    head.append(editBtn);\n    el.append(head);\n    if (openEditors.has(r[0])) {\n      const editor = document.createElement(\"div\"); editor.className = \"task-editor\";\n      const ta = document.createElement(\"textarea\"); ta.className = \"editor-area\";\n      ta.setAttribute(\"aria-label\", dispName + \"任务完成情况\");\n      ta.placeholder = \"每行一项任务，或直接粘贴整段任务文本\";\n      ta.value = (typeof draftEditors !== 'undefined' && draftEditors.has(draftKey)) ? draftEditors.get(draftKey) : text(r);\n      ta.rows = Math.max(5, ta.value.split(\"\\n\").length + 1);\n      ta.oninput = () => { if (typeof draftEditors !== 'undefined') draftEditors.set(draftKey, ta.value); };\n      const btnRow = document.createElement(\"div\"); btnRow.style.display = \"flex\"; btnRow.style.gap = \"8px\"; btnRow.style.marginTop = \"6px\"; btnRow.style.flexWrap = \"wrap\";\n      const applyBtn = document.createElement(\"button\"); applyBtn.type = \"button\"; applyBtn.className = \"small\";\n      applyBtn.style.background = \"var(--accent)\"; applyBtn.style.color = \"#ffffff\"; applyBtn.style.borderColor = \"var(--accent)\"; applyBtn.style.fontWeight = \"600\";\n      applyBtn.textContent = \"⚡ 识别并替换完成情况\";\n      applyBtn.onclick = () => {\n        const parsed = parseTasks(ta.value);\n        if (!parsed.length) { alert(\"未能识别出有效任务行，请直接粘贴每行一项任务或带编号的文本。\"); return; }\n        const _nextApply = parsed.map(x => x.text);\n        const _tdApply = (typeof _taskDiffTools === 'function' ? _taskDiffTools() : globalThis.wayonTaskDiffTools);\n        const _baseApply = (typeof _taskBaseTexts === 'function' ? _taskBaseTexts(cur, r[0], r[3]) : (typeof globalThis.wayonTaskBaseTexts === 'function' ? globalThis.wayonTaskBaseTexts(cur, r[0], r[3]) : (Array.isArray(DATA._task_base?.[cur]?.[r[0]]) && DATA._task_base[cur][r[0]].every(x => typeof x === 'string') ? DATA._task_base[cur][r[0]].slice() : (Array.isArray(r && r[3]) ? r[3].map(x => typeof x === 'string' ? x : x[0]) : []))));\n        let _didDiffApply = false;\n        if (_tdApply && typeof _tdApply.applyTaskListAsDiff === 'function') {\n          _tdApply.applyTaskListAsDiff(_baseApply, s, _nextApply);\n          _didDiffApply = true;\n        } else {\n          delete s.td; s.tk = _nextApply.slice();\n        }\n        s.m = {}; s.n = {};\n        parsed.forEach((x, idx) => {\n          if (x.mark) s.m[idx] = x.mark;\n          if (x.note) s.n[idx] = x.note;\n        });\n        if (_didDiffApply && typeof _tdApply.remapMarksByText === 'function') {\n          _tdApply.remapMarksByText(s, _nextApply, _tdApply.resolveTaskTexts(_baseApply, s));\n        }\n        s.c = \"\"; if (typeof draftEditors !== 'undefined') draftEditors.delete(draftKey); openEditors.delete(r[0]); save(); render();\n      };\n      const resetBtn = document.createElement(\"button\"); resetBtn.type = \"button\"; resetBtn.className = \"small\";\n      resetBtn.textContent = \"恢复默认任务\";\n      resetBtn.onclick = () => {\n        delete s.td; delete s.tk; s.m = {}; s.n = {}; s.c = \"\"; if (typeof draftEditors !== 'undefined') draftEditors.delete(draftKey); openEditors.delete(r[0]); save(); render();\n      };\n      const closeBtn = document.createElement(\"button\"); closeBtn.type = \"button\"; closeBtn.className = \"small\";\n      closeBtn.textContent = \"关闭\";\n      closeBtn.onclick = () => { if (typeof draftEditors !== 'undefined') draftEditors.delete(draftKey); openEditors.delete(r[0]); render(); };\n      btnRow.append(applyBtn, resetBtn, closeBtn);\n      editor.append(ta, btnRow);\n      el.append(editor);\n    }\n    const tasks = document.createElement(\"div\"); tasks.className = \"tasks\";\n    currentTasks.forEach((t, i) => {\n      if (!taskVisible(r[0], t, i)) return;\n      const v = mk(s, t, i);\n      const row = document.createElement(\"div\"); row.className = \"task \" + v;\n      const m = document.createElement(\"button\"); m.type = \"button\"; m.className = \"mark\"; m.id = \"m-\" + ri + \"-\" + i;\n      m.textContent = v === \"ok\" ? \"✅ 完成\" : v === \"no\" ? \"❌ 未完成\" : \"未标\";\n      m.onclick = () => { const curV = mk(s, t, i); s.m[i] = !curV ? \"ok\" : curV === \"ok\" ? \"no\" : \"\"; s.c = \"\"; save(); render(); };\n      const tx = document.createElement(\"textarea\"); tx.rows=1; tx.className = \"txt\"; tx.id = \"tx-\" + ri + \"-\" + i;\n      tx.value = t[0];\n      tx.title = \"点击可直接编辑修改任务\";\n      tx.setAttribute(\"aria-label\",dispName+\"的第\"+(i+1)+\"项任务\");\n      const sizeText=()=>{tx.style.height=\"auto\";tx.style.height=tx.scrollHeight+\"px\";};\n      let _rowReordered = false;\n      const commitTask = (nextVal) => {\n        if (_rowReordered) return;\n        const next = (nextVal !== undefined ? nextVal : tx.value).trim() || t[0];\n        const _tdRen = (typeof _taskDiffTools === 'function' ? _taskDiffTools() : globalThis.wayonTaskDiffTools);\n        const _baseRen = (typeof _taskBaseTexts === 'function' ? _taskBaseTexts(cur, r[0], r[3]) : (typeof globalThis.wayonTaskBaseTexts === 'function' ? globalThis.wayonTaskBaseTexts(cur, r[0], r[3]) : (Array.isArray(DATA._task_base?.[cur]?.[r[0]]) && DATA._task_base[cur][r[0]].every(x => typeof x === 'string') ? DATA._task_base[cur][r[0]].slice() : (Array.isArray(r && r[3]) ? r[3].map(x => typeof x === 'string' ? x : x[0]) : []))));\n        const _hasOv = obj => Boolean(obj && (Array.isArray(obj.tk) || (_tdRen?.normalizeTaskDiff ? _tdRen.normalizeTaskDiff(obj.td) : _tdRen?.isValidTaskDiff?.(obj.td))));\n        const _beforeTexts = currentTasks.map(x => x[0]), _hadOv = _hasOv(s);\n        let _reordered = false;\n        if (_tdRen && typeof _tdRen.renameTaskAt === 'function') {\n          if (!_tdRen.renameTaskAt(_baseRen, s, i, next)) return;\n          const _afterTexts = _tdRen.resolveTaskTexts(_baseRen, s);\n          const _expected = _beforeTexts.slice(); _expected[i] = next;\n          _reordered = JSON.stringify(_expected) !== JSON.stringify(_afterTexts) || _hadOv !== _hasOv(s);\n        } else {\n          if (!Array.isArray(s.tk)) s.tk = currentTasks.map(x => x[0]);\n          if (s.tk[i] === next) return;\n          s.tk[i] = next;\n          if (s.m) delete s.m[i];\n          if (s.n) delete s.n[i];\n        }\n        s.c = \"\";\n        if (_reordered) { _rowReordered = true; save(); render(); return; }\n        t[0] = next; t[1] = \"\"; t[2] = \"\";\n        row.className = \"task \"; m.textContent = \"未标\"; note.value = \"\";\n        save(); pre.textContent = text(r); summary(rows);\n      };\n      tx.oninput = () => {\n        sizeText();\n        // Keep input as a draft until commit clears marks and notifies cloud sync.\n      };\n      requestAnimationFrame(sizeText);\n      tx.onkeydown = (e) => {\n        if (e.key === 'Enter') { e.preventDefault(); commitTask(tx.value); tx.blur(); }\n      };\n      tx.onchange = () => commitTask(tx.value);\n      tx.onblur = () => commitTask(tx.value);\n      const note = document.createElement(\"input\"); note.className = \"note\"; note.id = \"n-\" + ri + \"-\" + i; note.placeholder = \"备注（可不填）\"; note.value = nt(s, t, i); note.setAttribute(\"aria-label\",dispName+\"的第\"+(i+1)+\"项备注\");\n      note.oninput = () => { s.n[i] = note.value; if (s.c) { s.c = \"\"; } save(); pre.textContent = text(r); summary(rows); };\n      const del = document.createElement(\"button\"); del.type = \"button\"; del.className = \"del-btn\"; del.id = \"del-\" + ri + \"-\" + i;\n      del.textContent = \"×\"; del.title = \"删除此任务\";del.setAttribute(\"aria-label\",\"删除第\"+(i+1)+\"项任务\");\n      del.onclick = () => {\n        const _tdDel = (typeof _taskDiffTools === 'function' ? _taskDiffTools() : globalThis.wayonTaskDiffTools);\n        const _baseDel = (typeof _taskBaseTexts === 'function' ? _taskBaseTexts(cur, r[0], r[3]) : (typeof globalThis.wayonTaskBaseTexts === 'function' ? globalThis.wayonTaskBaseTexts(cur, r[0], r[3]) : (Array.isArray(DATA._task_base?.[cur]?.[r[0]]) && DATA._task_base[cur][r[0]].every(x => typeof x === 'string') ? DATA._task_base[cur][r[0]].slice() : (Array.isArray(r && r[3]) ? r[3].map(x => typeof x === 'string' ? x : x[0]) : []))));\n        if (_tdDel && typeof _tdDel.removeTaskAt === 'function') {\n          _tdDel.removeTaskAt(_baseDel, s, i);\n        } else {\n          if (!Array.isArray(s.tk)) s.tk = currentTasks.map(x => x[0]);\n          s.tk.splice(i, 1);\n          const newM = {}, newN = {};\n          Object.keys(s.m || {}).forEach(k => {\n            const idx = Number(k);\n            if (idx < i) newM[idx] = s.m[idx];\n            else if (idx > i) newM[idx - 1] = s.m[idx];\n          });\n          Object.keys(s.n || {}).forEach(k => {\n            const idx = Number(k);\n            if (idx < i) newN[idx] = s.n[idx];\n            else if (idx > i) newN[idx - 1] = s.n[idx];\n          });\n          s.m = newM; s.n = newN;\n        }\n        s.c = \"\"; save(); render();\n      };\n      row.append(m, tx, noteDisclosure(note), del); tasks.append(row);\n    });\n    const opRow = document.createElement(\"div\"); opRow.style.display = \"flex\"; opRow.style.gap = \"8px\"; opRow.style.marginTop = \"4px\"; opRow.style.alignItems = \"center\"; opRow.style.flexWrap = \"wrap\";\n    const addBtn = document.createElement(\"button\"); addBtn.type = \"button\"; addBtn.className = \"small add-btn\";\n    addBtn.textContent = \"+ 添加一项任务\";\n    addBtn.onclick = () => {\n      if (document.activeElement && document.activeElement.classList.contains(\"txt\")) document.activeElement.blur();\n      const _tdAdd = (typeof _taskDiffTools === 'function' ? _taskDiffTools() : globalThis.wayonTaskDiffTools);\n      const _baseAdd = (typeof _taskBaseTexts === 'function' ? _taskBaseTexts(cur, r[0], r[3]) : (typeof globalThis.wayonTaskBaseTexts === 'function' ? globalThis.wayonTaskBaseTexts(cur, r[0], r[3]) : (Array.isArray(DATA._task_base?.[cur]?.[r[0]]) && DATA._task_base[cur][r[0]].every(x => typeof x === 'string') ? DATA._task_base[cur][r[0]].slice() : (Array.isArray(r && r[3]) ? r[3].map(x => typeof x === 'string' ? x : x[0]) : []))));\n      if (_tdAdd && typeof _tdAdd.addTaskAt === 'function') {\n        _tdAdd.addTaskAt(_baseAdd, s, \"新任务\");\n      } else {\n        if (!Array.isArray(s.tk)) s.tk = currentTasks.map(x => x[0]);\n        s.tk.push(\"新任务\");\n      }\n      s.c = \"\"; save(); render();\n      requestAnimationFrame(() => {\n        const tasksEl = el.querySelectorAll(\".tasks .task .txt\");\n        const newTx = tasksEl[tasksEl.length - 1];\n        if (newTx) { newTx.focus(); newTx.select(); }\n      });\n    };\n    opRow.append(addBtn);\n    const _tdTag = (typeof _taskDiffTools === 'function' ? _taskDiffTools() : globalThis.wayonTaskDiffTools);\n    const _hasTdTag = Boolean(_tdTag && (_tdTag.normalizeTaskDiff ? _tdTag.normalizeTaskDiff(s.td) : _tdTag.isValidTaskDiff(s.td)));\n    if (_hasTdTag || Array.isArray(s.tk)) {\n      const _tagCount = (_tdTag && typeof _tdTag.resolveTaskTexts === 'function') ? _tdTag.resolveTaskTexts((typeof _taskBaseTexts === 'function' ? _taskBaseTexts(cur, r[0], r[3]) : (typeof globalThis.wayonTaskBaseTexts === 'function' ? globalThis.wayonTaskBaseTexts(cur, r[0], r[3]) : (Array.isArray(DATA._task_base?.[cur]?.[r[0]]) && DATA._task_base[cur][r[0]].every(x => typeof x === 'string') ? DATA._task_base[cur][r[0]].slice() : (Array.isArray(r && r[3]) ? r[3].map(x => typeof x === 'string' ? x : x[0]) : [])))), s).length : currentTasks.length;\n      const customTag = document.createElement(\"span\"); customTag.className = \"sub\"; customTag.style.color = \"var(--accent)\"; customTag.textContent = \"(已自定义 \" + _tagCount + \" 项任务)\";\n      opRow.append(customTag);\n    }\n    tasks.append(opRow);\n    el.append(tasks, pre);\n    placeCard(el, !!s.c, \"done:\" + cur + \":\" + r[0], (ri+1) + \". \" + dispName, s.c, bottomD);\n  });\n  bottomD.forEach(e => list.append(e));\n  if(typeof renderRemovedShelf==='function')renderRemovedShelf();\n  summary(rows);\n};\n globalThis.render=function(){renderNew();for(const card of document.querySelectorAll('.study-card')){const head=card.querySelector('.head'),batch=card.querySelector('.study-actions');if(head&&batch&&!head.contains(batch))head.append(batch);}};\n globalThis.render();\n})();";
 document.body.append(script);script.remove();
})();

// Data-free room runtime patch: preserve iframe before parent clears its list.
(() => {if(typeof document==='undefined')return;const script=document.createElement('script');script.textContent="(() => {\n if(!document.body.classList.contains('wayon-workbench')||globalThis.wayonRoomRuntimeFixed)return;\n globalThis.wayonRoomRuntimeFixed=true;\n const original=globalThis.render;\n globalThis.render=function(){if(mode==='classroom'&&document.getElementById('classroom-frame'))return;return original();};\n globalThis.renderClassroom=function renderClassroom(){\n  document.querySelector(\".bar\").style.display = \"none\";\n  document.getElementById(\"days\").style.display = \"none\";\n  if (document.getElementById(\"classroom-frame\")) return;\n  const topBar = document.createElement(\"div\");\n  topBar.style.display = \"flex\";\n  topBar.style.justifyContent = \"flex-end\";\n  topBar.style.alignItems = \"center\";\n  topBar.style.marginBottom = \"8px\";\n  const fullLink = document.createElement(\"a\");\n  fullLink.href = \"./rooms.html?v=20261119-02\";\n  fullLink.target = \"_blank\";\n  fullLink.style.fontSize = \"13px\";\n  fullLink.style.color = \"var(--accent)\";\n  fullLink.style.textDecoration = \"none\";\n  fullLink.style.fontWeight = \"500\";\n  fullLink.textContent = \"全屏新窗口打开 ↗\";\n  topBar.append(fullLink);\n  const frame = document.createElement(\"iframe\");\n  frame.id = \"classroom-frame\";\n  frame.src = \"./rooms.html?v=20261119-02\";\n  frame.style.width = \"100%\";\n  frame.style.height = \"85vh\";\n  frame.style.minHeight = \"720px\";\n  frame.style.border = \"0\";\n  frame.style.borderRadius = \"20px\";\n  frame.style.background = \"transparent\";\n  list.append(topBar, frame);\n};\n})();";document.body.append(script);script.remove();})();

// Presentation only: keep original nodes, event handlers, state keys and accessible action names.
// Microsoft Word for Mac (Fluent 2 Office Ribbon) duotone SVG iconification — zero raw emojis.
(() => {
  if (typeof document === 'undefined' || globalThis.wayonIconControls) return;
  globalThis.wayonIconControls = true;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const BLUE = 'currentColor';
  const TINT = 'currentColor';
  const GREEN = 'var(--wayon-ico-green, #107C41)';
  const RED = 'var(--wayon-ico-red, #D13438)';
  const AMBER = 'var(--wayon-ico-amber, #B45309)';

  // Multi-element 24x24 Fluent 2 duotone icon definitions: [tag, attrs].
  // Monochrome quiet icons use currentColor + fill-opacity so both light/dark and solid buttons stay crisp;
  // semantic status hues use theme-adaptive CSS vars that revert to currentColor on inverted solid buttons.
  const icons = {
    pending: [
      ['circle', { cx: '12', cy: '12', r: '8.5', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor' }],
      ['circle', { cx: '12', cy: '12', r: '2.25', fill: TINT, 'fill-opacity': '0.14', stroke: BLUE, 'stroke-width': '1.5' }]
    ],
    clock: [
      ['circle', { cx: '12', cy: '12', r: '9', fill: TINT, 'fill-opacity': '0.10', stroke: 'currentColor' }],
      ['path', { d: 'M12 7v5l3.2 2', stroke: BLUE, 'stroke-width': '1.8' }]
    ],
    books: [
      ['rect', { x: '3.5', y: '4', width: '4.5', height: '16', rx: '1', fill: TINT, 'fill-opacity': '0.10', stroke: 'currentColor' }],
      ['rect', { x: '9.75', y: '4', width: '4.5', height: '16', rx: '1', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor' }],
      ['path', { d: 'M16.25 4.8l3.5-.8 1.25 15.2-3.5.8z', fill: TINT, 'fill-opacity': '0.14', stroke: 'currentColor' }]
    ],
    copy: [
      ['rect', { x: '4', y: '4', width: '11', height: '13', rx: '2', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor' }],
      ['rect', { x: '9', y: '8', width: '11', height: '13', rx: '2', fill: TINT, 'fill-opacity': '0.12', stroke: BLUE }],
      ['path', { d: 'M12.5 12.5h4M12.5 16h3', stroke: BLUE, 'stroke-width': '1.4' }]
    ],
    edit: [
      ['path', { d: 'M4.5 19.5l3.8-.9L19.2 7.7a1.5 1.5 0 0 0 0-2.1l-.8-.8a1.5 1.5 0 0 0-2.1 0L5.4 15.7z', fill: TINT, 'fill-opacity': '0.12', stroke: 'currentColor' }],
      ['path', { d: 'M14 7.2l2.8 2.8', stroke: BLUE, 'stroke-width': '1.75' }],
      ['path', { d: 'M4.5 19.5h15', stroke: BLUE, 'stroke-width': '1.4', 'stroke-opacity': '0.6' }]
    ],
    trash: [
      ['path', { d: 'M6 7h12l-.9 12.2a2 2 0 0 1-2 1.8H8.9a2 2 0 0 1-2-1.8z', fill: RED, 'fill-opacity': '0.14', stroke: 'currentColor' }],
      ['path', { d: 'M4 7h16M9.5 7V4.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V7', stroke: 'currentColor' }],
      ['path', { d: 'M10 11v6M14 11v6', stroke: RED, 'stroke-width': '1.6' }]
    ],
    plus: [
      ['circle', { cx: '12', cy: '12', r: '9', fill: TINT, 'fill-opacity': '0.10', stroke: 'none' }],
      ['path', { d: 'M12 6.5v11M6.5 12h11', stroke: BLUE, 'stroke-width': '1.9' }]
    ],
    down: [
      ['rect', { x: '4', y: '4', width: '16', height: '16', rx: '4', fill: TINT, 'fill-opacity': '0.08', stroke: 'none' }],
      ['path', { d: 'M7 10l5 5 5-5', stroke: 'currentColor', 'stroke-width': '1.85' }]
    ],
    up: [
      ['rect', { x: '4', y: '4', width: '16', height: '16', rx: '4', fill: TINT, 'fill-opacity': '0.08', stroke: 'none' }],
      ['path', { d: 'M7 14l5-5 5 5', stroke: 'currentColor', 'stroke-width': '1.85' }]
    ],
    assigned: [
      ['rect', { x: '4', y: '4.5', width: '16', height: '16.5', rx: '2.5', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor' }],
      ['rect', { x: '8', y: '2.5', width: '8', height: '3.5', rx: '1.2', fill: TINT, 'fill-opacity': '0.12', stroke: BLUE }],
      ['path', { d: 'M8 13.2l2.6 2.6 5.4-5.6', stroke: 'currentColor', 'stroke-width': '1.9' }]
    ],
    chevronRight:'M9 6l6 6-6 6',
    note: [
      ['path', { d: 'M4.5 6a2.5 2.5 0 0 1 2.5-2.5h10a2.5 2.5 0 0 1 2.5 2.5v8.5a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.5V17A2.5 2.5 0 0 1 4.5 14.5z', fill: TINT, 'fill-opacity': '0.10', stroke: 'currentColor' }],
      ['path', { d: 'M8.5 8.5h7M8.5 12h4.5', stroke: BLUE, 'stroke-width': '1.6' }]
    ],
    settings: [
      ['path', { d: 'M10.2 3.2h3.6l.6 2.3a6.9 6.9 0 0 1 1.7.7l2.1-1.1 2.5 2.5-1.1 2.1c.3.5.5 1.1.7 1.7l2.3.6v3.6l-2.3.6a6.9 6.9 0 0 1-.7 1.7l1.1 2.1-2.5 2.5-2.1-1.1a6.9 6.9 0 0 1-1.7.7l-.6 2.3h-3.6l-.6-2.3a6.9 6.9 0 0 1-1.7-.7l-2.1 1.1-2.5-2.5 1.1-2.1a6.9 6.9 0 0 1-.7-1.7l-2.3-.6v-3.6l2.3-.6c.2-.6.4-1.2.7-1.7L3.7 7.6l2.5-2.5 2.1 1.1c.5-.3 1.1-.5 1.7-.7z', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor', 'stroke-width': '1.5' }],
      ['circle', { cx: '12', cy: '12', r: '3.2', fill: TINT, 'fill-opacity': '0.12', stroke: BLUE, 'stroke-width': '1.7' }]
    ],
    undo: [
      ['path', { d: 'M5 10h9.5a5.5 5.5 0 0 1 0 11H11', stroke: 'currentColor' }],
      ['path', { d: 'M9 5.5L4.5 10 9 14.5', fill: TINT, 'fill-opacity': '0.12', stroke: BLUE, 'stroke-width': '1.8' }]
    ],
    check: [
      ['circle', { cx: '12', cy: '12', r: '9', fill: TINT, 'fill-opacity': '0.12', stroke: 'currentColor', 'stroke-width': '1.5' }],
      ['path', { d: 'M8 12.2l2.8 2.8 5.4-5.8', stroke: 'currentColor', 'stroke-width': '1.9' }]
    ],
    close: [
      ['circle', { cx: '12', cy: '12', r: '9', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor', 'stroke-width': '1.4' }],
      ['path', { d: 'M8.8 8.8l6.4 6.4M15.2 8.8l-6.4 6.4', stroke: 'currentColor', 'stroke-width': '1.8' }]
    ],
    refresh: [
      ['path', { d: 'M19.5 12a7.5 7.5 0 1 1-2.1-5.2L19.5 9', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor' }],
      ['path', { d: 'M19.5 4.5V9H15', stroke: BLUE, 'stroke-width': '1.85' }]
    ],
    login: [
      ['path', { d: 'M13.5 3.5h4.5a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-4.5', fill: TINT, 'fill-opacity': '0.10', stroke: 'currentColor' }],
      ['path', { d: 'M4 12h11M11 8l4 4-4 4', stroke: BLUE, 'stroke-width': '1.85' }]
    ],
    download: [
      ['path', { d: 'M4.5 16.5V19a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-2.5', fill: TINT, 'fill-opacity': '0.10', stroke: 'currentColor' }],
      ['path', { d: 'M12 3.5v11.5M7.5 10.5L12 15l4.5-4.5', stroke: BLUE, 'stroke-width': '1.85' }]
    ],
    calendar: [
      ['rect', { x: '3.5', y: '5', width: '17', height: '15.5', rx: '2.5', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor' }],
      ['path', { d: 'M3.5 9.5h17V7.5A2.5 2.5 0 0 0 18 5H6a2.5 2.5 0 0 0-2.5 2.5z', fill: TINT, 'fill-opacity': '0.14', stroke: 'none' }],
      ['path', { d: 'M3.5 9.5h17M8 3.2v3.6M16 3.2v3.6', stroke: 'currentColor' }],
      ['rect', { x: '8', y: '13', width: '3', height: '3', rx: '0.6', fill: BLUE, stroke: 'none' }]
    ],
    room: [
      ['rect', { x: '3.5', y: '3.5', width: '17', height: '17', rx: '2', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor' }],
      ['rect', { x: '3.5', y: '3.5', width: '17', height: '6', rx: '1.5', fill: TINT, 'fill-opacity': '0.14', stroke: 'none' }],
      ['path', { d: 'M3.5 9.5h17M9.5 9.5v11', stroke: 'currentColor' }],
      ['path', { d: 'M13.5 14h3.5', stroke: BLUE, 'stroke-width': '1.6' }]
    ],
    bell: [
      ['path', { d: 'M6 9.5a6 6 0 0 1 12 0c0 5.5 2.5 7.5 2.5 7.5h-17S6 15 6 9.5z', fill: TINT, 'fill-opacity': '0.10', stroke: 'currentColor' }],
      ['path', { d: 'M9.8 19.8a2.4 2.4 0 0 0 4.4 0', stroke: 'currentColor', 'stroke-width': '1.75' }]
    ],
    list: [
      ['rect', { x: '3.5', y: '4', width: '17', height: '16', rx: '2', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor' }],
      ['path', { d: 'M9.5 8.5h7.5M9.5 12h7.5M9.5 15.5h5.5', stroke: 'currentColor' }],
      ['circle', { cx: '6.8', cy: '8.5', r: '1', fill: BLUE, stroke: 'none' }],
      ['circle', { cx: '6.8', cy: '12', r: '1', fill: BLUE, stroke: 'none' }],
      ['circle', { cx: '6.8', cy: '15.5', r: '1', fill: BLUE, stroke: 'none' }]
    ],
    before: [
      ['path', { d: 'M4.5 16.5h15M6 16.5a6 6 0 0 1 12 0', fill: AMBER, 'fill-opacity': '0.14', stroke: 'currentColor' }],
      ['path', { d: 'M12 3.5v3M5.5 7.5l2 2M18.5 7.5l-2 2', stroke: AMBER, 'stroke-width': '1.7' }],
      ['path', { d: 'M9.5 12.5L12 10l2.5 2.5M12 10v6', stroke: BLUE, 'stroke-width': '1.6' }]
    ],
    after: [
      ['path', { d: 'M4.5 16.5h15M6 16.5a6 6 0 0 1 12 0', fill: TINT, 'fill-opacity': '0.12', stroke: 'currentColor' }],
      ['path', { d: 'M12 3.5v3M5.5 7.5l2 2M18.5 7.5l-2 2', stroke: 'currentColor', 'stroke-width': '1.6' }],
      ['path', { d: 'M9.5 13l2.5 2.5 2.5-2.5M12 9.5v6', stroke: BLUE, 'stroke-width': '1.65' }]
    ],
    play: [
      ['circle', { cx: '12', cy: '12', r: '9', fill: GREEN, 'fill-opacity': '0.14', stroke: GREEN, 'stroke-width': '1.5' }],
      ['path', { d: 'M10 8.5l6.5 3.5-6.5 3.5z', fill: GREEN, stroke: GREEN, 'stroke-width': '1.3' }]
    ],
    globe: [
      ['circle', { cx: '12', cy: '12', r: '9.5', fill: TINT, 'fill-opacity': '0.10', stroke: 'currentColor' }],
      ['path', { d: 'M2.5 12h19', stroke: BLUE, 'stroke-width': '1.5' }],
      ['path', { d: 'M12 2.5a14.5 14.5 0 0 1 3.8 9.5A14.5 14.5 0 0 1 12 21.5 14.5 14.5 0 0 1 8.2 12 14.5 14.5 0 0 1 12 2.5z', stroke: BLUE, 'stroke-width': '1.45' }]
    ],
    // Semantic Fluent 2 duotone replacements for legacy raw emojis (⚠️, ✅, ❌, ✋)
    warning: [
      ['path', { d: 'M10.4 4.3a1.8 1.8 0 0 1 3.2 0l7.1 12.6A1.8 1.8 0 0 1 19.1 19.5H4.9a1.8 1.8 0 0 1-1.6-2.6z', fill: AMBER, 'fill-opacity': '0.14', stroke: AMBER, 'stroke-width': '1.65' }],
      ['path', { d: 'M12 9v4.5', stroke: AMBER, 'stroke-width': '1.9' }],
      ['circle', { cx: '12', cy: '16.5', r: '1.05', fill: AMBER, stroke: 'none' }]
    ],
    done: [
      ['circle', { cx: '12', cy: '12', r: '9', fill: GREEN, 'fill-opacity': '0.14', stroke: GREEN, 'stroke-width': '1.65' }],
      ['path', { d: 'M8 12.3l2.7 2.7 5.5-5.7', stroke: GREEN, 'stroke-width': '1.95' }]
    ],
    doneAll: [
      ['rect', { x: '3.5', y: '4.5', width: '17', height: '15', rx: '3', fill: GREEN, 'fill-opacity': '0.14', stroke: GREEN, 'stroke-width': '1.6' }],
      ['path', { d: 'M7 12.4l2.2 2.2 4.3-4.6M11.6 14.6l1.2 1.2 4.6-5', stroke: GREEN, 'stroke-width': '1.75' }]
    ],
    notDone: [
      ['circle', { cx: '12', cy: '12', r: '9', fill: RED, 'fill-opacity': '0.14', stroke: RED, 'stroke-width': '1.65' }],
      ['path', { d: 'M9 9l6 6M15 9l-6 6', stroke: RED, 'stroke-width': '1.9' }]
    ],
    notDoneAll: [
      ['rect', { x: '3.5', y: '4.5', width: '17', height: '15', rx: '3', fill: RED, 'fill-opacity': '0.14', stroke: RED, 'stroke-width': '1.6' }],
      ['path', { d: 'M8.8 9.2l6.4 5.6M15.2 9.2l-6.4 5.6', stroke: RED, 'stroke-width': '1.8' }]
    ],
    stopHand: [
      ['path', { d: 'M8 11V6.5a1.5 1.5 0 0 1 3 0V11M11 10.5V5a1.5 1.5 0 0 1 3 0v5.5M14 10.5V6.5a1.5 1.5 0 0 1 3 0V13a6 6 0 0 1-6 6h-1a5.5 5.5 0 0 1-4.8-2.9L3.5 13a1.5 1.5 0 0 1 2.4-1.8L8 13.5z', fill: RED, 'fill-opacity': '0.14', stroke: RED, 'stroke-width': '1.55' }],
      ['path', { d: 'M17 10.2a1.4 1.4 0 0 1 2.8 0V14a6.5 6.5 0 0 1-2 4.7', stroke: RED, 'stroke-width': '1.45' }]
    ],
    // Additional Word Ribbon command icons
    expand: [
      ['rect', { x: '4', y: '4', width: '16', height: '16', rx: '2.5', fill: TINT, 'fill-opacity': '0.10', stroke: 'currentColor' }],
      ['path', { d: 'M9 10l3 3 3-3M9 14l3 3 3-3', stroke: BLUE, 'stroke-width': '1.7' }]
    ],
    removeHall: [
      ['path', { d: 'M4.5 5.5h11a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-11a1.5 1.5 0 0 1-1.5-1.5v-12a1.5 1.5 0 0 1 1.5-1.5z', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor' }],
      ['circle', { cx: '17', cy: '16.5', r: '4.2', fill: RED, 'fill-opacity': '0.14', stroke: RED, 'stroke-width': '1.5' }],
      ['path', { d: 'M15.4 14.9l3.2 3.2M18.6 14.9l-3.2 3.2', stroke: RED, 'stroke-width': '1.5' }]
    ],
    print: [
      ['path', { d: 'M7 8V4h10v4', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor' }],
      ['rect', { x: '4', y: '8', width: '16', height: '8', rx: '2', fill: TINT, 'fill-opacity': '0.12', stroke: 'currentColor' }],
      ['rect', { x: '7', y: '13.5', width: '10', height: '6.5', rx: '1', fill: '#fff', stroke: 'currentColor' }],
      ['path', { d: 'M9.5 16.8h5', stroke: BLUE, 'stroke-width': '1.4' }]
    ],
    export: [
      ['path', { d: 'M4.5 13.5V19a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-5.5', fill: TINT, 'fill-opacity': '0.10', stroke: 'currentColor' }],
      ['path', { d: 'M12 14.5V4M7.5 8.5L12 4l4.5 4.5', stroke: BLUE, 'stroke-width': '1.85' }]
    ],
    filter: [
      ['path', { d: 'M4 5.5h16l-6.2 7.2v5.3l-3.6 1.8v-7.1z', fill: TINT, 'fill-opacity': '0.10', stroke: 'currentColor' }],
      ['path', { d: 'M7.5 8.5h9', stroke: BLUE, 'stroke-width': '1.4' }]
    ],
    search: [
      ['circle', { cx: '10.8', cy: '10.8', r: '6.3', fill: TINT, 'fill-opacity': '0.10', stroke: 'currentColor' }],
      ['path', { d: 'M15.6 15.6L20 20', stroke: BLUE, 'stroke-width': '2' }]
    ]
  };

  const actions = new Map([
    ['Retry Copy', ['warning', 'Retry Copy']],
    ['复制失败，请重试', ['warning', 'Retry Copy']],
    ['Copy Manually', ['copy', 'Copy Manually']],
    ['Unmarked', ['pending', 'Unmarked']],
    ['未标', ['pending', 'Unmarked']],
    ['✅ Done', ['done', 'Done']],
    ['✅', ['done', 'Done']],
    ['Done', ['done', 'Done']],
    ['❌ Not Done', ['notDone', 'Not Done']],
    ['❌', ['notDone', 'Not Done']],
    ['Not Done', ['notDone', 'Not Done']],
    ['All Done', ['doneAll', 'All Done']],
    ['全部完成', ['doneAll', 'All Done']],
    ['全部✅', ['doneAll', 'All Done']],
    ['All Not Done', ['notDoneAll', 'All Not Done']],
    ['全部未完成', ['notDoneAll', 'All Not Done']],
    ['Stop Reminders', ['stopHand', 'Stop Reminders']],
    ['停止催缴', ['stopHand', 'Stop Reminders']],
    ['Resume Reminders', ['play', 'Resume Reminders']],
    ['恢复催缴', ['play', 'Resume Reminders']],
    ['Copy', ['copy', 'Copy']],
    ['复制', ['copy', 'Copy']],
    ['Copy Again', ['copy', 'Copy Again']],
    ['再次复制', ['copy', 'Copy Again']],
    ['再复制一次', ['copy', 'Copy Again']],
    ['Copy Reminder', ['copy', 'Copy Reminder']],
    ['复制催交信息', ['copy', 'Copy Reminder']],
    ['Edit Tasks', ['edit', 'Edit Tasks']],
    ['✎ 编辑/粘贴任务', ['edit', 'Edit Tasks']],
    ['Remove', ['trash', 'Remove']],
    ['移除', ['trash', 'Remove']],
    ['+ Add Task', ['plus', 'Add Task']],
    ['+ 添加一项任务', ['plus', 'Add Task']],
    ['+ Self-study Task', ['plus', 'Add Self-study Task']],
    ['＋ 新增自习任务', ['plus', 'Add Self-study Task']],
    ['Collapse', ['up', 'Collapse']],
    ['收起', ['up', 'Collapse']],
    ['收起 ▴', ['up', 'Collapse']],
    ['Expand', ['expand', 'Expand']],
    ['展开', ['expand', 'Expand']],
    ['Copied · Expand', ['expand', 'Copied · Expand']],
    ['已复制并收纳 · 展开', ['expand', 'Copied · Expand']],
    ['Add Note',['chevronRight','Add Note']],
    ['添加备注', ['chevronRight', 'Add Note']],
    ['Edit Note',['chevronRight','Edit Note']],
    ['查看 / 编辑备注', ['chevronRight', 'Edit Note']],
    ['Settings & Account', ['settings', 'Settings & Account']],
    ['设置与账户', ['settings', 'Settings & Account']],
    ['Reset Copy', ['undo', 'Reset Copy']],
    ['重置复制标记', ['undo', 'Reset Copy']],
    ['Undo', ['undo', 'Undo']],
    ['撤销', ['undo', 'Undo']]
  ]);

  const aliases = [
    ['check', 'Save', ['保存', 'Save', '保存到今日任务', 'Save to Today', 'Save Tasks', '⚡ 识别并应用任务', 'Apply Tasks', 'Apply Progress', '⚡ 识别并替换完成情况']],
    ['close', 'Cancel', ['取消', 'Cancel', '关闭', 'Close', 'Close Editor', '收起编辑']],
    ['trash', 'Clear', ['清空', 'Clear']],
    ['removeHall', 'Remove from Hall', ['Remove from Hall', '从大厅删除']],
    ['refresh', 'Restore Default', ['恢复默认任务', 'Restore Default', '恢复课表原样', 'Restore Schedule']],
    ['refresh', 'Reconnect', ['重新连接', 'Reconnect']],
    ['edit', 'Resolve Conflict', ['处理冲突', 'Resolve Conflict']],
    ['download', 'Download Backup', ['下载旧本机记录', 'Download Backup']],
    ['login', 'Sign In', ['登录', 'Sign In']],
    ['login', 'Sign Out', ['退出', 'Sign Out']],
    ['undo', 'Reset View', ['重置当前板块记录', 'Reset View']],
    ['calendar', '⟲ Back to Today', ['⟲ 回到今天', '⟲ Back to Today']],
    ['calendar', '⟲ Back to Tomorrow', ['⟲ 回到明天', '⟲ Back to Tomorrow']],
    ['settings', 'Account & Connection', ['账户与连接', 'Account & Connection']],
    ['print', 'Print', ['打印', 'Print']],
    ['export', 'Export', ['导出', 'Export']],
    ['filter', 'Filter', ['筛选', 'Filter']],
    ['search', 'Search', ['搜索', 'Search']]
  ];
  for (const [kind, label, keys] of aliases) for (const key of keys) actions.set(key, [kind, label]);

  const byId = {
    'nav-today': ['calendar', 'Today'],
    'nav-notice': ['bell', 'Class Notices'],
    'nav-rooms': ['room', 'Rooms'],
    'tab-plan': ['list', 'Tasks'],
    'tab-done': ['check', 'Progress'],
    'tab-quiz': ['books', 'Vocabulary Check'],
    'tab-assigned': ['assigned', '今日已布置'],
    'tab-chasing': ['clock', 'Reminders']
  };

  // User-facing Chinese labels (data-icon-action keeps stable English keys for CSS/test contracts).
  const ZH_LABELS = {
    'Retry Copy': '重试复制',
    'Copy Manually': '手动复制',
    'Unmarked': '标为完成',
    'Done': '已完成',
    'Not Done': '未完成',
    'All Done': '全部完成',
    'All Not Done': '全部未完成',
    'Stop Reminders': '停止催缴',
    'Resume Reminders': '恢复催缴',
    'Copy': '复制',
    'Copy Again': '再次复制',
    'Copy Reminder': '复制催交',
    'Edit Tasks': '编辑任务',
    'Remove': '移除',
    'Add Task': '添加任务',
    'Add Self-study Task': '新增自习任务',
    'Collapse': '收起',
    'Expand': '展开',
    'Copied · Expand': '已复制 · 展开',
    'Add Note': '添加备注',
    'Edit Note': '编辑备注',
    'Settings & Account': '设置与账户',
    'Reset Copy': '重置复制标记',
    'Undo': '撤销',
    'Delete Task': '删除此任务',
    'Save': '保存',
    'Cancel': '取消',
    'Clear': '清空',
    'Remove from Hall': '从大厅删除',
    'Restore Default': '恢复默认',
    'Reconnect': '重新连接',
    'Resolve Conflict': '处理冲突',
    'Download Backup': '下载本机备份',
    'Sign In': '登录',
    'Sign Out': '退出登录',
    'Reset View': '重置当前板块记录',
    '⟲ Back to Today': '回到今天',
    '⟲ Back to Tomorrow': '回到明天',
    'Account & Connection': '账户与连接',
    'Print': '打印',
    'Export': '导出',
    'Filter': '筛选',
    'Search': '搜索',
    'Today': '今天',
    'Class Notices': '课程通知',
    'Rooms': '教室',
    'Tasks': '任务安排',
    'Progress': '完成记录',
    'Vocabulary Check': '课前 / 课后抽背',
    '今日已布置': '今日已布置',
    'Reminders': '待催',
    'Before Class': '课前抽背',
    'Before Class ✓': '课前抽背（已完成）',
    'After Class': '课后抽背',
    'After Class ✓': '课后抽背（已完成）'
  };
  const ZH_VALUES = new Set(Object.values(ZH_LABELS));

  const renderSvg = kind => {
    const def = icons[kind] || icons.pending;
    const shapes = typeof def === 'string' ? [['path', { d: def, stroke: 'currentColor', 'stroke-width': '1.95' }]] : def;
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width','1.75');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    for (const [tag, attrs] of shapes) {
      const node = document.createElementNS(SVG_NS, tag);
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
      svg.append(node);
    }
    return svg;
  };

  const style = document.createElement('style');
  style.id = 'wayon-icon-controls-style';
  style.textContent = `
    :root{--wayon-ico-green:#15803D;--wayon-ico-red:#DC2626;--wayon-ico-amber:#B45309}
    .wayon-icon-control.wayon-icon-control{display:inline-flex;align-items:center;justify-content:center;position:relative;width:34px!important;min-width:34px!important;height:34px!important;min-height:34px!important;padding:0!important;line-height:1!important;flex-shrink:0;vertical-align:middle;border-radius:var(--wayon-r-btn,999px);list-style:none;transition:background-color .15s cubic-bezier(.23,1,.32,1),color .15s cubic-bezier(.23,1,.32,1),border-color .15s cubic-bezier(.23,1,.32,1),box-shadow .15s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
    .wayon-icon-control:is(.copy,.pri,#bs,button.mark,[data-icon-action="Save"]){--wayon-ico-green:currentColor;--wayon-ico-red:currentColor;--wayon-ico-amber:currentColor}
    .wayon-icon-control:hover{background:var(--wayon-skin-accent-soft,rgba(20,23,31,0.065));color:var(--wayon-skin-ink,#14171F)}
    .wayon-icon-control:active{transform:scale(0.96)}
    .del-btn.wayon-icon-control.wayon-icon-control{width:28px!important;min-width:28px!important;height:28px!important;min-height:28px!important;border-radius:999px}
    .del-btn.wayon-icon-control svg{width:14px;height:14px}
    .wayon-icon-control[data-icon-action="Retry Copy"]{width:auto!important;min-width:54px!important;padding:0 10px!important;gap:5px;background:rgba(217,119,6,0.10)!important;color:#B45309!important;border:1px solid rgba(217,119,6,0.34)!important;border-radius:999px}
    .wayon-icon-control[data-icon-action="Retry Copy"]:hover{background:rgba(217,119,6,0.16)!important}
    .wayon-icon-control .wayon-status-text{font-size:12px;font-weight:600;white-space:nowrap}
    #tabs button.wayon-icon-control:before{display:none}
    .wayon-icon-control:focus-visible{outline:2px solid var(--wayon-skin-accent,#181C24);outline-offset:2px}
    .wayon-icon-control svg{width:17px;height:17px;flex:none;pointer-events:none}
    .wayon-icon-control svg rect[fill="#fff"]{fill:var(--card,#fff)}
    summary.wayon-icon-control::-webkit-details-marker{display:none}
    .note-disclosure>summary.wayon-icon-control svg{transition:transform .18s cubic-bezier(.23,1,.32,1);transform:rotate(0deg);stroke-width:2}
    .note-disclosure[open]>summary.wayon-icon-control{background:var(--wayon-skin-accent-soft,rgba(20,23,31,0.065));color:var(--wayon-skin-ink,#14171F)}
    .note-disclosure[open]>summary.wayon-icon-control svg{transform:rotate(90deg)}
    .wayon-icon-control.has-note:after{content:'';position:absolute;right:5px;top:5px;width:5px;height:5px;border-radius:50%;background:var(--wayon-skin-accent,#181C24)}
    @media(prefers-color-scheme:dark){
      :root:not([data-theme="light"]){--wayon-ico-green:#4ADE80;--wayon-ico-red:#F87171;--wayon-ico-amber:#FBBF24}
      :root:not([data-theme="light"]) .wayon-icon-control:hover{background:var(--wayon-skin-accent-soft,rgba(232,238,248,0.10));color:var(--wayon-skin-ink,#F2F5F9)}
      :root:not([data-theme="light"]) .wayon-icon-control:focus-visible{outline-color:var(--wayon-skin-accent,#E8EEF8)}
      :root:not([data-theme="light"]) .note-disclosure[open]>summary.wayon-icon-control{background:var(--wayon-skin-accent-soft,rgba(232,238,248,0.10));color:var(--wayon-skin-ink,#F2F5F9)}
      :root:not([data-theme="light"]) .wayon-icon-control.has-note:after{background:var(--wayon-skin-accent,#E8EEF8)}
      :root:not([data-theme="light"]) .wayon-icon-control[data-icon-action="Retry Copy"]{background:rgba(245,158,11,0.16)!important;color:#FBBF24!important;border-color:rgba(245,158,11,0.35)!important}
    }
    :root[data-theme="dark"]{--wayon-ico-green:#4ADE80;--wayon-ico-red:#F87171;--wayon-ico-amber:#FBBF24}
    :root[data-theme="dark"] .wayon-icon-control:hover{background:var(--wayon-skin-accent-soft,rgba(232,238,248,0.10));color:var(--wayon-skin-ink,#F2F5F9)}
    :root[data-theme="dark"] .wayon-icon-control:focus-visible{outline-color:var(--wayon-skin-accent,#E8EEF8)}
    :root[data-theme="dark"] .note-disclosure[open]>summary.wayon-icon-control{background:var(--wayon-skin-accent-soft,rgba(232,238,248,0.10));color:var(--wayon-skin-ink,#F2F5F9)}
    :root[data-theme="dark"] .wayon-icon-control.has-note:after{background:var(--wayon-skin-accent,#E8EEF8)}
    :root[data-theme="dark"] .wayon-icon-control[data-icon-action="Retry Copy"]{background:rgba(245,158,11,0.16)!important;color:#FBBF24!important;border-color:rgba(245,158,11,0.35)!important}
    @media(prefers-reduced-motion:reduce){.note-disclosure>summary.wayon-icon-control svg{transition:none}}
    @media(prefers-reduced-motion:reduce){.wayon-icon-control{transition:none}}
    @media(max-width:599px){.wayon-icon-control.wayon-icon-control{width:38px!important;min-width:38px!important;height:38px!important;min-height:38px!important}.del-btn.wayon-icon-control.wayon-icon-control{width:28px!important;min-width:28px!important;height:28px!important;min-height:28px!important}.wayon-icon-control[data-icon-action="Retry Copy"]{width:auto!important;min-width:54px!important;padding:0 10px!important}.wayon-workbench .head>.study-actions{gap:5px}}
  `;
  document.head.append(style);

  const refresh = () => {
    for (const e of document.querySelectorAll('button,summary')) {
      if (e.dataset?.iconLock === '1' || e.getAttribute?.('data-icon-lock') === '1' || e.closest?.('[data-icon-lock="1"]')) continue;
      if (e.closest?.('#wayon-rules-dialog, #feedback-panel, #library-panel, .mr-dialog, .sp-dialog, .is-dialog, .vx-overlay, .vx-toast, #tlsh, #tlhall, #memo-panel, #mocks-panel, #ledger-panel, .ldg-dialog, .cloud-panel, .cloud-auth, .wayon-sync-notice, #wayon-cloud-dialog, .vq-card, .vq, .ux-plan-quiz, .ux-notice-prequiz, .ux-past > summary, #workflow-guide, #wayon-targeted-dialog, #ux-student, #ux-cmdk, .wayon-vshare-toast') || e.classList?.contains?.('wayon-icon-btn') || e.id === 'reset') continue;
      // Source renderers replace text when an action changes; reapply only to known action labels.
      const raw = e.textContent.trim();
      const quiz = /^(?:Before Class|After Class)(?: ✓)?$/.test(raw) ? [raw.startsWith('Before') ? 'before' : 'after', raw] : null;
      const delAct = e.classList?.contains?.('del-btn') && (raw === '×' || e.dataset?.iconKind === 'trash') ? ['trash','Delete Task'] : null;
      const action = byId[e.id] || delAct || actions.get(raw) || quiz;
      if (!action) {
        const aria = e.getAttribute('aria-label');
        if (aria && !e.title && !e.dataset?.wayonSavedTitle) e.title = ZH_LABELS[aria] || aria;
        continue;
      }
      const hasIcon = e.querySelector(':scope > span[aria-hidden]');
      if (e.dataset.iconAction === action[1] && hasIcon) continue;
      const [kind, label] = action;
      const zhLabel = ZH_LABELS[label] || label;
      const curTitle = e.title || '';
      const keepCustomTitle = Boolean(curTitle && /[\u4e00-\u9fff]/.test(curTitle) && !ZH_VALUES.has(curTitle) && curTitle !== e.dataset.iconTitle);
      if (!e.dataset?.wayonSavedTitle && !keepCustomTitle) {
        const nextTitle = label === 'Retry Copy' ? label : zhLabel;
        e.title = nextTitle;
        e.dataset.iconTitle = nextTitle;
      }
      if (label === 'Retry Copy') e.setAttribute('data-tip', zhLabel);
      else if (e.getAttribute('data-tip') === '重试复制') e.removeAttribute?.('data-tip');
      const curAria = e.getAttribute('aria-label');
      const keepCustomAria = Boolean(curAria && /[\u4e00-\u9fff]/.test(curAria) && !ZH_VALUES.has(curAria) && curAria !== e.dataset.iconAria);
      if (!keepCustomAria) {
        e.setAttribute('aria-label', zhLabel);
        e.dataset.iconAria = zhLabel;
      }
      const input = e.closest('.note-disclosure')?.querySelector('input');
      if (kind === 'chevronRight' && e.dataset.iconKind === 'chevronRight' && hasIcon) {
        e.dataset.iconAction=label;
        e.classList.toggle('has-note', Boolean(input?.value));
        continue;
      }
      const icon = document.createElement('span');
      icon.setAttribute('aria-hidden', 'true');
      icon.append(renderSvg(kind));
      if (label === 'Retry Copy') {
        const msg = document.createElement('span');
        msg.className = 'wayon-status-text wayon-status-retry';
        msg.textContent = '重试';
        e.replaceChildren(icon, msg);
      } else {
        e.replaceChildren(icon);
      }
      e.classList.add('wayon-icon-control');
      e.dataset.iconAction=label;
      e.dataset.iconKind = kind;
      e.classList.toggle('has-note', Boolean(input?.value));
    }
  };

  const ICON_IGNORE_SEL = '#wayon-hover-tip, #wayon-rules-dialog, #feedback-panel, #library-panel, .mr-dialog, .sp-dialog, .is-dialog, .vx-overlay, .vx-toast, #tlsh, #tlhall, #memo-panel, #mocks-panel, #ledger-panel, .ldg-dialog, .cloud-panel, .cloud-auth, .wayon-sync-notice, #wayon-cloud-dialog, .vq-card, .vq, .ux-plan-quiz, .ux-notice-prequiz, .ux-past > summary, #workflow-guide, #wayon-targeted-dialog, #ux-student, #ux-cmdk, .wayon-vshare-toast';
  let queued = false;
  const schedule = records => {
    if (Array.isArray(records) && records.length && records.every(r => {
      if (r?.type === 'childList' && r.target === document.body) {
        const nodes = [...(r.addedNodes || []), ...(r.removedNodes || [])].filter(n => n && n.nodeType === 1);
        if (nodes.length > 0 && nodes.every(n => Boolean(n.matches?.(ICON_IGNORE_SEL) || n.closest?.(ICON_IGNORE_SEL)))) return true;
      }
      const el = r.target?.nodeType === 1 ? r.target : r.target?.parentElement;
      return Boolean(el?.closest?.(ICON_IGNORE_SEL));
    })) return;
    if (queued) return;
    queued = true;
    const run = () => { queued = false; refresh(); };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run); else run();
  };
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, characterData: true });
  refresh();
})();

// Presentation only: remove empty room toolbars; keep the editor iframe mounted.
(() => {
  if(typeof document==='undefined')return;
  const style=document.createElement('style');style.id='wayon-room-spacing';
  style.textContent=`
    .wayon-workbench .brand-meta{display:none!important}
    .wayon-workbench #schedule-health:empty{display:none!important}
    .wayon-workbench:has(#classroom-frame) .workspace-top-bar,
    .wayon-workbench:has(#classroom-frame) .workspace-sub-bar{display:none!important}
    .wayon-workbench:has(#classroom-frame) #list>div:has(>a[target="_blank"]){margin:0 0 6px!important;min-height:24px}
  `;
  document.head.append(style);
})();

// Compact desktop navigation; mobile keeps its horizontal navigation.
(() => {
 if(typeof document==='undefined')return;
 const style=document.createElement('style');style.id='wayon-compact-sidebar';style.textContent=`
    .wayon-workbench .sidebar #sync{font-size:0;line-height:0;min-height:12px;padding:0;max-width:40px;display:inline-flex;align-items:center;justify-content:center}
    .wayon-workbench .sidebar #sync:before{content:'';display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--wayon-skin-muted,#636E82);box-shadow:0 0 0 2px rgba(255,255,255,0.85)}
    .wayon-workbench .sidebar #sync[data-connection='saved']:before{background:#15803D}
    .wayon-workbench .sidebar #sync[data-connection='error']:before{background:#DC2626}
    .wayon-workbench .sidebar .bar{display:none!important}
    .wayon-workbench .quiz .head h2{margin-right:auto}

    @media(max-width:1023px){
      .wayon-workbench .sidebar{display:flex!important;flex-direction:row!important;justify-content:space-between;align-items:center;width:100%;height:auto;min-height:0;padding:8px 14px!important;gap:12px;background:var(--wayon-skin-glass-bg,rgba(255,255,255,0.74));border-bottom:1px solid var(--wayon-skin-hairline,rgba(15,23,42,0.075));backdrop-filter:var(--wayon-skin-glass-blur,blur(22px) saturate(170%));-webkit-backdrop-filter:var(--wayon-skin-glass-blur,blur(22px) saturate(170%))}
      .wayon-workbench .sidebar .nav-section{width:auto;min-width:0;flex:0 1 auto}
      .wayon-workbench #tabs{display:flex!important;flex-direction:row!important;align-items:center;width:auto!important;padding:0;gap:8px}
      .wayon-workbench #tabs button.on{background:var(--wayon-skin-glass-strong,rgba(255,255,255,0.92));color:var(--wayon-skin-ink,#14171F);box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,0.94)),0 3px 10px -2px rgba(15,23,42,0.10),0 0 0 1px var(--wayon-skin-hairline,rgba(15,23,42,0.075))}
      .wayon-workbench .sidebar-footer{display:flex!important;flex-direction:row!important;align-items:center;gap:12px;width:auto;min-width:0;margin:0!important;padding:0!important;border:0}
      .wayon-workbench .sidebar #account-settings{width:44px;min-width:0;padding:0}
      .wayon-workbench .sidebar #account-settings[open]{position:absolute;right:14px;top:100%;width:min(360px,calc(100vw - 28px));padding:14px;z-index:100;background:var(--wayon-skin-glass-strong,rgba(255,255,255,0.90));border:1px solid var(--wayon-skin-border,rgba(255,255,255,0.72));border-radius:var(--wayon-r-panel,22px);backdrop-filter:blur(24px) saturate(180%);-webkit-backdrop-filter:blur(24px) saturate(180%);box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,0.94)),var(--wayon-skin-shadow-float,0 16px 44px -14px rgba(15,23,42,0.11),0 4px 12px -4px rgba(15,23,42,0.05))}
      .wayon-workbench .workspace-top-bar{gap:8px;margin-bottom:8px}
      .wayon-workbench .workspace-top-bar .view-switch{margin:0!important}
      .wayon-workbench .workspace-top-bar .date-section{width:auto!important;margin-left:auto}
      .wayon-workbench .workspace-top-bar #days{width:auto;gap:6px}
      .wayon-workbench #day-picker{min-width:0;width:auto;max-width:100%;font-size:13px}
      .wayon-workbench .workspace-sub-bar{gap:8px;margin-bottom:12px}
      .wayon-workbench #schedule-health{min-width:0;font-size:10px;line-height:1.4;overflow-wrap:anywhere}
    }

    @media(max-width:599px){
      .wayon-workbench .workspace-top-bar .date-section{flex:1 1 100%}
      .wayon-workbench .workspace-top-bar #days{width:100%}
      .wayon-workbench #day-picker{width:auto;flex:1}
      .wayon-workbench #subtabs{gap:2px;padding:3px}
    }

    @media(min-width:1024px){
      .wayon-workbench .app-layout{grid-template-columns:68px minmax(0,1fr)}
      .wayon-workbench .sidebar{width:68px;min-width:68px;padding:16px 0 18px;align-items:center;gap:14px;background:var(--wayon-skin-glass-bg,rgba(255,255,255,0.74));border:1px solid var(--wayon-skin-border,rgba(255,255,255,0.72));border-radius:var(--wayon-r-panel,22px);backdrop-filter:var(--wayon-skin-glass-blur,blur(22px) saturate(170%));-webkit-backdrop-filter:var(--wayon-skin-glass-blur,blur(22px) saturate(170%));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,0.94)),var(--wayon-skin-shadow-float,0 16px 44px -14px rgba(15,23,42,0.11),0 4px 12px -4px rgba(15,23,42,0.05))}
      .wayon-workbench .sidebar .nav-section{width:100%;display:flex;flex-direction:column;align-items:center}
      .wayon-workbench #tabs{width:100%;display:flex;flex-direction:column;align-items:center;gap:8px;padding:0}
      .wayon-workbench #tabs button{position:relative;width:44px!important;min-width:44px!important;height:44px!important;min-height:44px!important;padding:0!important;justify-content:center;border-radius:14px;color:var(--wayon-skin-muted,#636E82);background:transparent;transition:background-color .15s cubic-bezier(.23,1,.32,1),color .15s cubic-bezier(.23,1,.32,1),box-shadow .16s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
      .wayon-workbench #tabs button:hover{background:var(--wayon-skin-accent-soft,rgba(20,23,31,0.065));color:var(--wayon-skin-ink,#14171F)}
      .wayon-workbench #tabs button:active{transform:scale(0.96)}
      .wayon-workbench #tabs button.on{background:var(--wayon-skin-glass-strong,rgba(255,255,255,0.92));color:var(--wayon-skin-ink,#14171F);font-weight:600;box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,0.94)),0 3px 10px -2px rgba(15,23,42,0.10),0 0 0 1px var(--wayon-skin-hairline,rgba(15,23,42,0.075))}
      .wayon-workbench .sidebar-footer{width:100%;margin-top:auto;padding:14px 0 0;border-top:1px solid var(--wayon-skin-hairline,rgba(15,23,42,0.075));display:flex;flex-direction:column;align-items:center;gap:10px}
      .wayon-workbench .sidebar #account-settings{width:44px;display:flex;justify-content:center}
      .wayon-workbench .sidebar #account-settings>summary{width:44px;height:44px;border-radius:14px;display:inline-flex;align-items:center;justify-content:center;color:var(--wayon-skin-muted,#636E82)}
      .wayon-workbench .sidebar #account-settings>summary:hover{background:var(--wayon-skin-accent-soft,rgba(20,23,31,0.065));color:var(--wayon-skin-ink,#14171F)}
      .wayon-workbench .sidebar #account-settings[open]{position:fixed;left:78px;bottom:16px;width:min(380px,calc(100vw - 98px));padding:16px 18px;z-index:100;background:var(--wayon-skin-glass-strong,rgba(255,255,255,0.90));border:1px solid var(--wayon-skin-border,rgba(255,255,255,0.72));border-radius:var(--wayon-r-panel,22px);backdrop-filter:blur(24px) saturate(180%);-webkit-backdrop-filter:blur(24px) saturate(180%);box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,0.94)),var(--wayon-skin-shadow-float,0 16px 44px -14px rgba(15,23,42,0.11),0 4px 12px -4px rgba(15,23,42,0.05))}
      .wayon-workbench .sidebar #account-settings[open]>summary{width:100%;height:auto;justify-content:flex-start;margin-bottom:10px}
    }

    @media(prefers-color-scheme:dark){
      :root:not([data-theme="light"]) .wayon-workbench .sidebar{background:var(--wayon-skin-glass-bg,rgba(24,29,39,0.76));border-color:var(--wayon-skin-border,rgba(255,255,255,0.10));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,0.13)),0 14px 36px -12px rgba(0,0,0,0.48)}
      :root:not([data-theme="light"]) .wayon-workbench .sidebar-footer{border-top-color:var(--wayon-skin-hairline,rgba(255,255,255,0.085))}
      :root:not([data-theme="light"]) .wayon-workbench .sidebar #sync:before{box-shadow:0 0 0 2px rgba(24,29,39,0.9)}
      :root:not([data-theme="light"]) .wayon-workbench #tabs button{color:var(--wayon-skin-muted,#8E9AB0)}
      :root:not([data-theme="light"]) .wayon-workbench #tabs button:hover{background:var(--wayon-skin-accent-soft,rgba(232,238,248,0.10));color:var(--wayon-skin-ink,#F2F5F9)}
      :root:not([data-theme="light"]) .wayon-workbench #tabs button.on{background:var(--wayon-skin-glass-strong,rgba(52,62,80,0.86));color:var(--wayon-skin-ink,#F2F5F9);box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,0.13)),0 4px 12px -4px rgba(0,0,0,0.45),0 0 0 1px rgba(255,255,255,0.09)}
      :root:not([data-theme="light"]) .wayon-workbench .sidebar #account-settings>summary{color:var(--wayon-skin-muted,#8E9AB0)}
      :root:not([data-theme="light"]) .wayon-workbench .sidebar #account-settings>summary:hover{background:var(--wayon-skin-accent-soft,rgba(232,238,248,0.10));color:var(--wayon-skin-ink,#F2F5F9)}
      :root:not([data-theme="light"]) .wayon-workbench .sidebar #account-settings[open]{background:var(--wayon-skin-glass-strong,rgba(31,38,50,0.88));border-color:var(--wayon-skin-border,rgba(255,255,255,0.10));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,0.13)),0 16px 44px -12px rgba(0,0,0,0.56)}
    }
    :root[data-theme="dark"] .wayon-workbench .sidebar{background:var(--wayon-skin-glass-bg,rgba(24,29,39,0.76));border-color:var(--wayon-skin-border,rgba(255,255,255,0.10));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,0.13)),0 14px 36px -12px rgba(0,0,0,0.48)}
    :root[data-theme="dark"] .wayon-workbench .sidebar-footer{border-top-color:var(--wayon-skin-hairline,rgba(255,255,255,0.085))}
    :root[data-theme="dark"] .wayon-workbench .sidebar #sync:before{box-shadow:0 0 0 2px rgba(24,29,39,0.9)}
    :root[data-theme="dark"] .wayon-workbench #tabs button{color:var(--wayon-skin-muted,#8E9AB0)}
    :root[data-theme="dark"] .wayon-workbench #tabs button:hover{background:var(--wayon-skin-accent-soft,rgba(232,238,248,0.10));color:var(--wayon-skin-ink,#F2F5F9)}
    :root[data-theme="dark"] .wayon-workbench #tabs button.on{background:var(--wayon-skin-glass-strong,rgba(52,62,80,0.86));color:var(--wayon-skin-ink,#F2F5F9);box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,0.13)),0 4px 12px -4px rgba(0,0,0,0.45),0 0 0 1px rgba(255,255,255,0.09)}
    :root[data-theme="dark"] .wayon-workbench .sidebar #account-settings>summary{color:var(--wayon-skin-muted,#8E9AB0)}
    :root[data-theme="dark"] .wayon-workbench .sidebar #account-settings>summary:hover{background:var(--wayon-skin-accent-soft,rgba(232,238,248,0.10));color:var(--wayon-skin-ink,#F2F5F9)}
    :root[data-theme="dark"] .wayon-workbench .sidebar #account-settings[open]{background:var(--wayon-skin-glass-strong,rgba(31,38,50,0.88));border-color:var(--wayon-skin-border,rgba(255,255,255,0.10));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,0.13)),0 16px 44px -12px rgba(0,0,0,0.56)}
    @media(prefers-reduced-motion:reduce){.wayon-workbench #tabs button{transition:none}}
  `;document.head.append(style);
 const sync=document.getElementById('sync');if(sync){const update=()=>{const t=sync.textContent,kind=syncStatusKind(t);sync.title=t;sync.dataset.connection=kind==='login'||kind==='error'?'error':kind;};new MutationObserver(update).observe(sync,{childList:true,characterData:true,subtree:true});update();}
})();

// Data-free reminder renderer; teacher completion stays in owner-scoped cloud fields.
(() => {
 if(typeof document==='undefined')return;
 const script=document.createElement('script');script.textContent="(() => {\n if(!document.body.classList.contains('wayon-workbench') || globalThis.wayonStoppedRemindersFixed)return;\n globalThis.wayonStoppedRemindersFixed=true;\nfunction chasingText(r,stoppedIds){\n  const items=chasingDisplayItems((r.uncompleted_details||[]).filter(d=>!stoppedIds.includes(String(d.id)) && !chasingDoneIds(r).includes(String(d.id))));\n  return items.length ? [\"【\"+r.name+\" 任务催交提醒】\",...items.map((d,i)=>(i+1)+\". \"+d.title+\"（\"+d.date+\"）\"),\"请完成后回复，谢谢！\"].join(\"\\n\") : \"当前没有需要催交的项目。\";\n}\nfunction chasingName(name){\n  // Exact alias confirmed by the owner; never infer identity from a shared prefix.\n  if (name === \"朱宸萱MAP阅读\") return \"朱宸萱\";\n  // Owner 2026-11-12: one card per student. System homework and the teacher's ❌ marks label the same\n  // person differently; group them by the plain name every other view already shows.\n  const shown = globalThis.wayonDisplayName?.(name);\n  return typeof shown === \"string\" && shown.trim() ? shown.trim() : (typeof globalThis.wayonBaseDisplayName === \"function\" ? globalThis.wayonBaseDisplayName(name) : name);\n}\nfunction chasingDisplayItems(items){\n  const seen=new Set();\n  return items.filter(d=>{\n    // Presentation grouping only: all underlying IDs remain in the row and stop state.\n    const key=String(d.id).startsWith('manual:') && d.date && d.title\n      ? JSON.stringify(['manual',d.date,d.title]) : JSON.stringify(['id',String(d.id)]);\n    if(seen.has(key))return false;seen.add(key);return true;\n  });\n}\nfunction chasingRows(rows){\n  const merged=new Map();\n  for(const raw of rows){\n    const name=chasingName(raw.name);\n    let row=merged.get(name);\n    if(!row){row={...raw,name,chasing_aliases:[],uncompleted_details:[],uncompleted_ids:[],uncompleted:[]};merged.set(name,row);}\n    row.chasing_aliases=[...new Set([...row.chasing_aliases,raw.name,...(name==='朱宸萱'?['朱宸萱','朱宸萱MAP阅读']:[]),...(raw.chasing_aliases||[])])];\n    const seen=new Set(row.uncompleted_details.map(d=>String(d.id)));\n    for(const d of raw.uncompleted_details||[])if(!seen.has(String(d.id))){row.uncompleted_details.push({...d});seen.add(String(d.id));}\n    row.uncompleted_ids=[...new Set([...row.uncompleted_ids,...(raw.uncompleted_ids||[]).map(String),...row.uncompleted_details.map(d=>String(d.id))])];\n    row.uncompleted=[...row.uncompleted,...(raw.uncompleted||[])];\n  }\n  return [...merged.values()];\n}\nfunction chasingStopIds(row){\n  return [...new Set([row.name,...(row.chasing_aliases||[])].flatMap(name=>{\n    const value=cstops[name];return (Array.isArray(value)?value:value?.stopped_ids||[]).map(String);\n  }))];\n}\nfunction setChasingStops(row,ids){\n  const value={stopped_ids:ids,changed_at:new Date().toISOString()};\n  for(const name of new Set([row.name,...(row.chasing_aliases||[])]))cstops[name]={...value,stopped_ids:[...ids]};\n}\nfunction chasingDoneIds(row){\n  const state=globalThis.wayonChasingDone||{};\n  return [...new Set([row.name,...(row.chasing_aliases||[])].flatMap(name=>(state[name]?.completed_ids||[]).map(String)))];\n}\nfunction chasingDoneReady(){return typeof checkCloud!=='undefined' && checkCloud?.ready?.(today)===true;}\nfunction setChasingDone(row,ids){\n  if(!chasingDoneReady()){if(typeof setSync==='function')setSync('请先登录并连接云端；此项尚未确认完成');return;}\n  const state=globalThis.wayonChasingDone ||= {};\n  for(const name of new Set([row.name,...(row.chasing_aliases||[])]))state[name]={completed_ids:[...ids],changed_at:new Date().toISOString()};\n  try{localStorage.setItem('wayon-chasing-completed',JSON.stringify(state));}catch(e){}\n  checkCloud?.observe(today);render();\n}\nfunction chasingSameTask(a,b){\n  return String(a.id)===String(b.id) || (String(a.id).startsWith('manual:') && String(b.id).startsWith('manual:') && a.date===b.date && a.title===b.title);\n}\n// Owner 2026-11-12: a reminder is due again when something new is owed or three days have passed;\n// a student whose exam is over is listed but not counted. globalThis.wayonChasingLast: raw label -> day\n// last copied; on globalThis because this block also runs, word for word, inside the checks-sync overlay.\nglobalThis.wayonChasingLast ||= (() => { try { return JSON.parse(localStorage.getItem(\"wayon-chasing-last\") || \"{}\") || {}; } catch(e) { return {}; } })();\nconst CHASING_REPEAT_DAYS = 3;\nfunction chasingExamPassed(row){\n  const date = (/考期[：:]\\s*(\\d{4}-\\d{2}-\\d{2})/.exec(row.countdown_tag || \"\") || [])[1];\n  return !!date && date < today;\n}\nfunction chasingLastDay(row){\n  const names = [row.name, ...(row.chasing_aliases || [])];\n  return Object.entries(globalThis.wayonChasingLast || {}).filter(([name, day]) => typeof day === \"string\" && (names.includes(name) || chasingName(name) === row.name)).map(([, day]) => day).sort().pop() || \"\";\n}\nfunction chasingRecent(row, items){\n  // The day of the last copied reminder while it still stands; \"\" when the student is due.\n  const last = chasingLastDay(row);\n  if (!last || last >= today) return \"\";\n  const days = Math.round((Date.parse(today + \"T00:00:00Z\") - Date.parse(last + \"T00:00:00Z\")) / 86400000);\n  if (!(days > 0 && days < CHASING_REPEAT_DAYS)) return \"\";\n  return (items || []).some(d => String(d.date || \"\") >= last) ? \"\" : last;\n}\nfunction chasingDue(rows){\n  // One rule for the count line and the tab badge: open = still owed and exam not over; chased = no reminder needed now.\n  const out = {open: 0, chased: 0, closed: 0, past: 0};\n  for (const r of rows) {\n    const ids = r.uncompleted_details?.length ? r.uncompleted_details.map(x => String(x.id)) : (r.uncompleted_ids || []).map(String);\n    const stopped = chasingStopIds(r), done = chasingDoneIds(r);\n    if (ids.length > 0 && ids.every(id => stopped.includes(id) || done.includes(id))) { out.closed++; continue; }\n    if (chasingExamPassed(r)) { out.past++; continue; }\n    out.open++;\n    const items = (r.uncompleted_details || []).filter(d => !stopped.includes(String(d.id)) && !done.includes(String(d.id)));\n    if (ch[r.name] || chasingRecent(r, items)) out.chased++;\n  }\n  return out;\n}\n\n if(!globalThis.wayonChasingDoneBridge){\n  globalThis.wayonChasingDoneBridge=true;\n  try{globalThis.wayonChasingDone=JSON.parse(localStorage.getItem('wayon-chasing-completed')||'{}')||{};}catch(e){globalThis.wayonChasingDone={};}\n  const capture=globalThis.captureChecks,apply=globalThis.applyChecks,hydrate=globalThis.hydrateChasing;\n  globalThis.captureChecks=function(day){const fields=capture(day);if(day===today)for(const [name,value] of Object.entries(globalThis.wayonChasingDone||{}))fields[JSON.stringify(['chasing-done',name])]=value;return fields;};\n  globalThis.applyChecks=function(day,fields){if(day===today){for(const [raw,value] of Object.entries(fields)){let k;try{k=JSON.parse(raw);}catch(e){continue;}if(k?.[0]==='chasing-done'&&k.length===2){if(Array.isArray(value?.completed_ids))(globalThis.wayonChasingDone||={})[k[1]]=value;else if(value===null)delete globalThis.wayonChasingDone[k[1]];}}localStorage.setItem('wayon-chasing-completed',JSON.stringify(globalThis.wayonChasingDone||{}));}return apply(day,fields);};\n  globalThis.hydrateChasing=async function(module,client,owner){return hydrate({...module,readChasingHistory:async(...args)=>{const history=await module.readChasingHistory(...args);globalThis.wayonChasingDone=history.completed||{};localStorage.setItem('wayon-chasing-completed',JSON.stringify(globalThis.wayonChasingDone));return history;}},client,owner);};\n }\n\n globalThis.chasingText=chasingText;\n globalThis.renderChasing=function renderChasing(){\n    if (chDay !== today || !Object.keys(ch || {}).length) chload();\n  const isErr = (DATA._chasing_status === \"error\" || DATA._chasing_unknown);\n  if (isErr) {\n    const errBox = document.createElement(\"div\"); errBox.className = \"sub\"; errBox.style.color = \"var(--bad)\"; errBox.style.fontWeight = \"600\";\n    errBox.textContent = \"⚠️ 作业状态未知：部分或全部作业状态未能与系统完整确认，未盲目标记全员完成。\";\n    list.append(errBox);\n    document.getElementById(\"count\").textContent = \"状态未知\";\n    document.getElementById(\"fill\").style.width = \"0%\";\n  }\n  const rows = chasingRows(CHASING || []);\n  if (!rows.length) {\n    if (!isErr) {\n      const e = document.createElement(\"div\"); e.className = \"sub\"; e.textContent = \"当前暂无欠交作业的线上学员，全员进度良好！\"; list.append(e);\n      document.getElementById(\"count\").textContent = \"0 人待催\"; document.getElementById(\"fill\").style.width = \"100%\";\n    }\n    return;\n  }\n  const bottomC = [];\n  const stoppedShelf = document.createElement(\"details\"); stoppedShelf.className = \"chasing-stopped\";\n  const stoppedHeading = document.createElement(\"summary\"); stoppedShelf.append(stoppedHeading);\n  let stoppedStudents = 0, completedStudents = 0, shownStudents = 0;\n  rows.forEach((r, i) => {\n    const sname = r.name || (\"学员\" + (i+1));\n    const done = ch[sname];\n    const uids = r.uncompleted_details?.length ? r.uncompleted_details.map(x=>String(x.id)) : (r.uncompleted_ids || []).map(String);\n    const stoppedIds = chasingStopIds(r);\n    const completedIds = chasingDoneIds(r);\n    const completedDetails = (r.uncompleted_details || []).filter(d => completedIds.includes(String(d.id)));\n    const remainingIds = uids.filter(id => !completedIds.includes(id));\n    const isCompleted = uids.length > 0 && !remainingIds.length;\n    const isStopped = !isCompleted && remainingIds.length > 0 && remainingIds.every(id => stoppedIds.includes(id));\n    const activeDetails = (r.uncompleted_details || []).filter(d => !stoppedIds.includes(String(d.id)) && !completedIds.includes(String(d.id)));\n    const stoppedDetails = (r.uncompleted_details || []).filter(d => stoppedIds.includes(String(d.id)) && !completedIds.includes(String(d.id)));\n    const activeCount = r.uncompleted_details?.length ? chasingDisplayItems(activeDetails).length : uids.filter(id => !stoppedIds.includes(id)).length;\n    const recent = done || isStopped || isCompleted || typeof chasingRecent !== \"function\" ? \"\" : chasingRecent(r, activeDetails);\n    const recentLabel = recent ? Number(recent.slice(5, 7)) + \"/\" + Number(recent.slice(8, 10)) : \"\";\n    const el = document.createElement(\"div\"); el.className = \"item\" + (done || recent ? \" copied\" : \"\") + (isStopped || isCompleted ? \" folded\" : \"\");\n    const head = document.createElement(\"div\"); head.className = \"head\";\n    const name = document.createElement(\"div\"); name.className = \"name\";\n    const no = isStopped || isCompleted ? \"\" : (++shownStudents) + \". \";\n    name.textContent = no + sname.replace(/[【】「」]/g, \"\") + (r.countdown_tag ? (\" \" + r.countdown_tag) : \"\") + (isCompleted ? \" [本人已确认完成]\" : isStopped ? \" [已停止催缴]\" : \"\");\n    if (r.is_urgent && !isStopped) name.style.color = \"var(--bad)\";\n    const meta = document.createElement(\"div\"); meta.className = \"meta\";\n    meta.textContent = (r.prev_date ? r.prev_date + \"布置 · \" : \"\") + (isCompleted ? \"本人已确认完成 \" + chasingDisplayItems(completedDetails).length : isStopped ? \"已停止 \" + chasingDisplayItems(stoppedDetails).length : \"欠交 \" + activeCount) + \" 项\" + (isStopped ? \" (已停止提醒；布置门禁保持)\" : \"\");\n    head.append(name, meta);\n    if ((done || recent) && !isStopped) { const x = document.createElement(\"div\"); x.className = \"state\"; x.textContent = done ? \"✓ 已复制 \" + done : \"✓ \" + recentLabel + \" 已催，暂无新增\"; head.append(x); }\n    const pre = document.createElement(\"pre\"); pre.textContent = chasingText(r,stoppedIds);\n    const b = document.createElement(\"button\"); b.type = \"button\"; b.className = \"copy\"; b.id = \"chcopy-\" + i;\n    b.textContent = done ? \"再复制一次\" : \"复制催交信息\";\n    b.onclick = () => {\n      const text = chasingText(r,stoppedIds);\n      const ok = () => { ch[sname] = hhmm(); chsave(); render(); };\n      const fail = () => { b.textContent = \"复制失败，请重试\"; };\n      let copied = false;\n      try {\n        const tmp = document.createElement(\"textarea\");\n        tmp.value = text;\n        tmp.setAttribute(\"readonly\", \"\");\n        tmp.style.position = \"absolute\";\n        tmp.style.left = \"-9999px\";\n        document.body.append(tmp);\n        tmp.select();\n        copied = document.execCommand(\"copy\") === true;\n        tmp.remove();\n      } catch(e) { copied = false; }\n      if (copied) { ok(); }\n      else if (navigator.clipboard?.writeText) { navigator.clipboard.writeText(text).then(ok, fail); }\n      else { fail(); }\n    };\n    b.disabled = isStopped || isCompleted;\n    if (!isStopped && !isCompleted) head.append(b);\n    const stopBtn = document.createElement(\"button\"); stopBtn.type = \"button\"; stopBtn.className = \"small\";\n    stopBtn.textContent = isStopped ? \"恢复催缴\" : \"停止催缴\";\n    stopBtn.onclick = () => {\n      if (isStopped) { setChasingStops(r,stoppedIds.filter(id => !uids.includes(id))); }\n      else { setChasingStops(r,[...new Set([...stoppedIds,...uids])]); }\n      cssave(); render();\n    };\n    if (!isCompleted) head.append(stopBtn);\n    if (done) {\n      const u = document.createElement(\"button\"); u.type = \"button\"; u.className = \"small\"; u.textContent = \"撤销\";\n      u.onclick = () => { delete ch[sname]; chsave(); render(); };\n      head.append(u);\n    }\n    const listDetails = document.createElement(\"div\"); listDetails.className = \"tasks\";\n    if (r.uncompleted_details && r.uncompleted_details.length) {\n      chasingDisplayItems(isStopped ? stoppedDetails : activeDetails).forEach(item => {\n        const dRow = document.createElement(\"div\"); dRow.className = \"task no\";\n        const dTag = document.createElement(\"div\"); dTag.className = \"mark\"; dTag.textContent = stoppedIds.includes(String(item.id)) ? \"已停止\" : item.completion_state === \"submitted_waiting_confirmation\" ? \"已提交待确认\" : \"欠交\" + item.elapsed_days + \"天\";\n        const dTxt = document.createElement(\"div\"); dTxt.className = \"txt\"; dTxt.textContent = item.title;\n        const doneButton = document.createElement(\"button\"); doneButton.type=\"button\";doneButton.className=\"small\";\n        doneButton.disabled=!chasingDoneReady();doneButton.textContent=\"✅\";doneButton.title=\"确认这项作业已完成\";doneButton.setAttribute(\"aria-label\",\"确认已完成：\"+item.title);\n        doneButton.onclick=()=>setChasingDone(r,[...new Set([...completedIds,...r.uncompleted_details.filter(d=>chasingSameTask(d,item)).map(d=>String(d.id))])]);\n        dRow.append(dTag, dTxt, doneButton); listDetails.append(dRow);\n      });\n    }\n    el.append(head, listDetails);\n    if (!isStopped && stoppedDetails.length) {\n      const stopped = document.createElement(\"details\"); stopped.className = \"chasing-stopped-items\";\n      const summary = document.createElement(\"summary\"); summary.textContent = \"已停 · \" + stoppedDetails.length;\n      const restore = document.createElement(\"button\"); restore.type = \"button\"; restore.className = \"small\";\n      restore.textContent = \"恢复催缴\";\n      restore.onclick = () => {\n        const ids = stoppedDetails.map(d => String(d.id));\n        setChasingStops(r,stoppedIds.filter(id => !ids.includes(id)));\n        cssave(); render();\n      };\n      stopped.append(summary, restore); el.append(stopped);\n    }\n    if(completedDetails.length){\n      const completed=document.createElement(\"details\");completed.className=\"chasing-completed-items\";\n      const summary=document.createElement(\"summary\");summary.textContent=\"已完成 · \"+chasingDisplayItems(completedDetails).length;completed.append(summary);\n      chasingDisplayItems(completedDetails).forEach(item=>{\n        const row=document.createElement(\"div\");row.className=\"task ok\";\n        const text=document.createElement(\"div\");text.className=\"txt\";text.textContent=item.title;\n        const undo=document.createElement(\"button\");undo.type=\"button\";undo.className=\"small\";undo.disabled=!chasingDoneReady();undo.textContent=\"↶\";undo.title=\"撤销人工完成确认\";undo.setAttribute(\"aria-label\",\"撤销已完成：\"+item.title);\n        undo.onclick=()=>{const ids=completedDetails.filter(d=>chasingSameTask(d,item)).map(d=>String(d.id));setChasingDone(r,completedIds.filter(id=>!ids.includes(id)));};\n        row.append(text,undo);completed.append(row);\n      });el.append(completed);\n    }\n    if (isStopped || isCompleted) { stoppedShelf.append(el); stoppedStudents++; if(isCompleted)completedStudents++; return; }\n    placeCard(el, !!done || !!recent || isStopped, \"chasing:\" + today + \":\" + sname, no + sname.replace(/[【】「」]/g, \"\"), isStopped ? \"[已停止]\" : (done || recentLabel), bottomC);\n  });\n  bottomC.forEach(e => list.append(e));\n  if (stoppedStudents) { stoppedHeading.textContent = (completedStudents ? \"已结束催交 · \" : \"已停止催交 · \") + stoppedStudents; list.append(stoppedShelf); }\n  if (!isErr) {\n    const due = typeof chasingDue === \"function\" ? chasingDue(rows) : {open: rows.length, chased: rows.filter(r => ch[r.name]).length, closed: 0, past: 0};\n    document.getElementById(\"count\").textContent = due.chased + \" / \" + due.open + \" 已催\" + (due.closed ? \" (\" + due.closed + (completedStudents ? \"人已完成/停止)\" : \"人停止)\") : \"\") + (due.past ? \" · 考期已过 \" + due.past + \" 人\" : \"\");\n    document.getElementById(\"fill\").style.width = (due.open ? due.chased / due.open * 100 : 100) + \"%\";\n  }\n};\n if(typeof globalThis.render==='function')globalThis.render();\n})();";
 document.body.append(script);script.remove();
})();



// Pure display projection: never mutates published data, receipts or cloud state.
export function assignedDisplayRecord(record) {
  if (!record || typeof record !== 'object' || !Array.isArray(record.students)) return record;
  const students=record.students.map(student=>{
    const groups=new Map();
    for (const task of Array.isArray(student.tasks)?student.tasks:[]) {
      if(typeof task?.text!=='string'||!task.text.trim())continue;
      const text=task.text.trim();
      if(!groups.has(text))groups.set(text,{...task,text,details:[]});
      const details=groups.get(text).details;
      for(const raw of Array.isArray(task.details)?task.details:[]) {
        if(typeof raw!=='string'||!raw.trim())continue;
        const detail=raw.trim();
        if(detail!==text&&!details.includes(detail))details.push(detail);
      }
    }
    return {...student,tasks:[...groups.values()]};
  });
  return {...record,students,task_count:students.reduce((n,s)=>n+s.tasks.length,0)};
}
// Existing published snapshots gain the projection without re-uploading personal data.
(() => {
  if(typeof document==='undefined')return;
  const script=document.createElement('script');
  script.textContent=`(() => {
    if(typeof renderAssigned!=='function'||typeof DATA==='undefined'||document.documentElement.dataset.wayonAssignedProjection==='1')return;
    document.documentElement.dataset.wayonAssignedProjection='1';
    const project=${assignedDisplayRecord.toString()};
    const original=renderAssigned;
    renderAssigned=function(...args){
      const saved=DATA._assigned;
      if(!saved||typeof cur==='undefined')return original.apply(this,args);
      DATA._assigned={...saved,[cur]:project(saved[cur])};
      try{return original.apply(this,args);}finally{DATA._assigned=saved;}
    };
    if(typeof mode!=='undefined'&&mode==='assigned'&&typeof render==='function')render();
  })();`;
  document.body.append(script);script.remove();
})();
