// v0.9.4 integration: load alongside the existing server/client.mjs
// This module handles the finalize event. Existing client.mjs must expose selected video via window.asSelectedVideoId.
const api=async(route,opts={})=>{
 const match=/(?:^|;\s*)as_csrf=([^;]+)/.exec(document.cookie);
 const csrf=match?decodeURIComponent(match[1]):'';
 const headers=new Headers(opts.headers||{});
 if(opts.method&&opts.method.toUpperCase()!=='GET'&&csrf)headers.set('X-CSRF-Token',csrf);
 const r=await fetch(route,{credentials:'same-origin',...opts,headers});
 const j=await r.json().catch(()=>({}));
 if(!r.ok)throw Error(j.error||'Serverfejl');
 return j
};
window.addEventListener('swim:save-final',async event=>{
 const {analysis,resolve,reject}=event.detail;
 try{
  const videoId=window.asSelectedVideoId?.();
  if(!videoId)throw Error('Vælg en video fra serverarkivet først');
  const user=(await api('/api/me')).user;
  if(user.role!=='trainer'||!user.approved)throw Error('Kun godkendte trænere kan gemme analyser');
  const videos=(await api('/api/videos')).videos;
  const video=videos.find(v=>v.ref===videoId);
  if(!video||video.swimmerRef!==document.getElementById('person').value)throw Error('Video og svømmerprofil stemmer ikke overens');
  const payload={
   videoRef:videoId,
   comment:analysis.comment||'',
   worksWell:analysis.worksWell||'',
   improve:analysis.improve||'',
   nextFocus:analysis.nextFocus||'',
   overallComment:analysis.overallComment||'',
   image:analysis.image,
   rotationRules:analysis.rotationRules||[],
   manualRotation:typeof analysis.manualRotation==='number'?analysis.manualRotation:0,
   measurements:analysis.metrics||null,
   strokes:Array.isArray(analysis.strokes)?analysis.strokes:[],
   events:Array.isArray(analysis.events)?analysis.events:[],
   frames:Array.isArray(analysis.frames)?analysis.frames:[],
   comparisons:Array.isArray(analysis.comparisons)?analysis.comparisons:[]
  };
  const idempotencyKey=window.asSaveIdempotencyKey||(
    globalThis.crypto?.randomUUID?.() ||
    `${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
  window.asSaveIdempotencyKey=idempotencyKey;
  const saved=await api('/api/analyses',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':idempotencyKey},body:JSON.stringify(payload)});
  if(!saved.analysis?.ref)throw Error('Serveren bekræftede ikke analysen');
  document.getElementById('refreshSaved')?.click();
  resolve({saved:true,id:saved.analysis.ref});
 }catch(e){reject(e)}
});
