// Runs only when served by the local backend at /app. Standalone GitHub Pages remains demo.
if(location.pathname==='/app'){
 const $=id=>document.getElementById(id);let me=null,videoId=null,swimmers=[],archiveVideos=[],loadedUrl=null;
 const say=s=>$('syncStatus').textContent=s;
 async function api(route,opts={}){const r=await fetch(route,{credentials:'same-origin',...opts});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||'Server error');return j}
 async function init(){try{me=(await api('/api/me')).user}catch{location.replace('/portal');return}
  $('accountPanel').hidden=false;$('accountName').textContent='Logget ind: '+me.name+' ('+me.role+')';
  if(me.role==='swimmer'){$('person').replaceChildren(new Option(me.name+' · '+me.team,me.id));$('teamFilter').closest('label').hidden=true;$('refreshProfiles').hidden=true;swimmers=[me]}
  else{const teams=(await api('/api/teams')).teams;for(const t of teams)$('teamFilter').add(new Option(t,t));await loadSwimmers()}
  await loadArchive();say('Klar. Upload en video eller vælg en fra arkivet.');
 }
 async function loadSwimmers(){if(me.role==='swimmer')return;const team=$('teamFilter').value;swimmers=(await api('/api/swimmers'+(team?'?team='+encodeURIComponent(team):''))).swimmers;$('person').replaceChildren();for(const s of swimmers)$('person').add(new Option(s.name+' · '+s.team,s.id));if(!swimmers.length)say('Ingen godkendte svømmere i dette hold.');}
 async function loadArchive(){const list=(await api('/api/videos')).videos,sel=$('archive');archiveVideos=list;sel.replaceChildren(new Option('Vælg video',''));for(const v of list){const swimmer=swimmers.find(s=>s.id===v.swimmerId);if(me.role==='swimmer'||!$('teamFilter').value||swimmer)sel.add(new Option((swimmer?.name||'Svømmer')+' · '+new Date(v.createdAt).toLocaleDateString('da-DK')+' · '+Math.round(v.bytes/1024)+' KB',v.id))}}
 $('refreshProfiles').addEventListener('click',()=>loadSwimmers().catch(e=>say(e.message)));$('teamFilter').addEventListener('change',()=>loadSwimmers().then(loadArchive).catch(e=>say(e.message)));$('refreshArchive').addEventListener('click',()=>loadArchive().catch(e=>say(e.message)));
 $('archive').addEventListener('change',async()=>{if(!$('archive').value)return;try{const id=$('archive').value,r=await fetch('/api/videos/'+encodeURIComponent(id)+'/file',{credentials:'same-origin'});if(!r.ok)throw Error('Ingen adgang til video');const blob=await r.blob();if(loadedUrl)URL.revokeObjectURL(loadedUrl);loadedUrl=URL.createObjectURL(blob);$('video').pause();$('video').src=loadedUrl;$('video').muted=true;videoId=id;const entry=archiveVideos.find(x=>x.id===id);if(entry&&[...$('person').options].some(x=>x.value===entry.swimmerId))$('person').value=entry.swimmerId;say('Gemt video klar til analyse.')}catch(e){say(e.message)}});
 $('file').addEventListener('change',async e=>{const file=e.target.files?.[0],swimmerId=$('person').value;if(!file||!swimmerId)return;videoId=null;if(!confirm('Gem denne testvideo på den lokale backend?')){say('Videoen er kun åbnet lokalt, ikke gemt på serveren.');return;}try{const r=await api('/api/videos?swimmerId='+encodeURIComponent(swimmerId),{method:'POST',headers:{'Content-Type':file.type},body:file});videoId=r.video.id;say('Video gemt på backend ('+Math.round(r.video.bytes/1024)+' KB).');await loadArchive()}catch(e){say('Uploadfejl: '+e.message)}});
 $('save').addEventListener('click',async()=>{if(!videoId||!me||!['trainer','chief'].includes(me.role))return;
 const a=window.asLatestAnalysis?.();if(!a)return;
 const entry=archiveVideos.find(v=>v.id===videoId);if(entry&&a.person!==$('person').selectedOptions[0]?.textContent){say('Vælg den korrekte svømmer før du gemmer.');return}
 try{const payload={videoId,comment:a.comment,rotationRules:a.rotationRules||[],image:a.image};const r=await api('/api/analyses',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});say('Analyse og stilbillede gemt på den lokale backend ('+r.analysis.id.slice(0,8)+').')}catch(e){say('Analysen blev ikke gemt på backend: '+e.message)}});
 window.addEventListener('pagehide',()=>{if(loadedUrl)URL.revokeObjectURL(loadedUrl)});
 init().catch(e=>say('Fejl ved opstart: '+e.message));
}
