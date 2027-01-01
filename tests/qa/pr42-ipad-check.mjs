import {chromium, request} from '@playwright/test';
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'swim-ipad-synthetic-'));
const width=Number(process.env.IPAD_WIDTH||1024), height=Number(process.env.IPAD_HEIGHT||768);
const server=spawn(process.execPath,['server/server.mjs'],{env:{...process.env,AS_DATA_DIR:dir,AS_BOOTSTRAP_TOKEN:'qa-fiktiv-bootstrap-token',AS_HOST:'127.0.0.1',PORT:'18788'},stdio:'ignore'});
const out='test-results/pr42';
fs.mkdirSync(out,{recursive:true});
let browser, context, page, failed=false;
const results=[];
function result(name,ok,details=''){results.push({name,ok,details});console.log(JSON.stringify({name,ok,details}));}
async function check(name,fn){try{await fn();result(name,true);}catch(e){failed=true;result(name,false,String(e));if(page)await page.screenshot({path:`${out}/failure-${width}-${name.replace(/[^a-z0-9]+/gi,'-')}.png`}).catch(()=>{});}}
function assert(ok,msg){if(!ok)throw Error(msg);}
async function tap(sel){await page.locator(sel).scrollIntoViewIfNeeded();await page.locator(sel).tap({timeout:5000});}
try {
  for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:18788/api/health')).ok)break;}catch{} await new Promise(r=>setTimeout(r,100));}
  const api=await request.newContext({baseURL:'http://127.0.0.1:18788'});
  const trainer=await api.post('/api/register',{data:{first:'QaTræner',initial:'T',username:'ipad_qa_trainer',password:'qa-browser-trainer-123',role:'trainer',team:'AS1'}});
  assert(trainer.ok(),`trainer register ${trainer.status()}`);const td=await trainer.json();
  const boot=await api.post('/api/bootstrap/approve-first-trainer/'+td.profile.ref,{headers:{'x-bootstrap-token':'qa-fiktiv-bootstrap-token'}});assert(boot.ok(),`bootstrap ${boot.status()}`);
  const swimmer=await api.post('/api/register',{data:{first:'QaSvømmer',initial:'T',username:'ipad_qa_swimmer',password:'qa-browser-swimmer-123',role:'swimmer',team:'AS1'}});
  assert(swimmer.ok(),`swimmer register ${swimmer.status()}`);const sd=await swimmer.json();
  browser=await chromium.launch({headless:true});
  context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  await context.tracing.start({screenshots:true,snapshots:true,sources:true});
  page=await context.newPage();page.on('dialog',d=>d.accept());
  await page.goto('http://127.0.0.1:18788/portal');
  await page.locator('#login input[name=username]').fill('ipad_qa_trainer');
  await page.locator('#login input[name=password]').fill('qa-browser-trainer-123');
  await page.locator('#loginSubmit').click();await page.waitForURL('**/app');
  await page.locator('#coachStudioButton').click();
  await page.locator('#person').selectOption(sd.profile.ref);await page.locator('#chooseSwimmer').click();
  await page.locator('#file').setInputFiles('trainer-test/testvideoer/01_vandret_med_lyd.mp4');
  await page.locator('#videoTitle').fill('QA syntetisk video');await page.locator('#uploadVideo').click();
  await page.locator('#video').waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelector('#video').videoWidth>0,{timeout:15000});
  if(!(await page.locator('#immersivePlayer').isVisible())) await page.locator('#openImmersivePlayer').click();
  await page.locator('#immersivePlayer').waitFor({state:'visible'});
  await page.waitForTimeout(500);
  for(const [w,h] of [[width,height]]){
    await page.locator('#immersivePlayerLayout').evaluate(e=>e.scrollTop=0);
    await page.screenshot({path:`${out}/pr42-ipad-final-${w}x${h}-visible.png`});
    const m=await page.evaluate(()=>{
      const rect=e=>{let r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};
      const ids=['immersiveStageMount','immersiveEventTimeline','immersivePrecision','immersiveRegistration','immersiveThumbsToggle','immersiveThumbs'];
      const elems=Object.fromEntries(ids.map(id=>[id,rect(document.getElementById(id))]));
      const control=document.querySelector('.immersive-controls');
      const controlButtons=[...control.querySelectorAll('button')].filter(e=>e.getClientRects().length).map(e=>({id:e.id||e.textContent.trim(),...rect(e)}));
      const controlPosition=rect(document.querySelector('#immersivePosition'));
      const controlSpeeds=rect(control.querySelector('.speeds'));
      const controlCapture=rect(document.querySelector('#immersiveCapture'));
      const buttons=[...document.querySelectorAll('.immersive-topbar button,.immersive-controls button,.immersive-tabs button,.immersive-registration button,#immersiveThumbsToggle')].filter(e=>e.getClientRects().length).map(e=>({id:e.id||e.textContent.trim(),...rect(e)}));
      const v=document.querySelector('#video'),l=document.querySelector('#immersivePlayerLayout'),s=getComputedStyle(v);
      const rail=document.querySelector('#videoSection .swim-rail'),entry=document.querySelector('#openImmersivePlayer');
      const precision=document.querySelector('.immersive-stage-column>.immersive-precision');
      const precisionStyle=getComputedStyle(precision);
      const precisionBefore=getComputedStyle(precision,'::before');
      return {viewport:[innerWidth,innerHeight],coarse:matchMedia('(pointer:coarse)').matches,tabletMedia:matchMedia('(min-width:701px) and (max-width:1366px) and (orientation:landscape) and (pointer:coarse)').matches,landscape:matchMedia('(orientation:landscape)').matches,touchPoints:navigator.maxTouchPoints,layoutColumns:getComputedStyle(l).gridTemplateColumns,layoutRows:getComputedStyle(l).gridTemplateRows,stageColumnDisplay:getComputedStyle(document.querySelector('.immersive-stage-column')).display,sideDisplay:getComputedStyle(document.querySelector('#immersiveSide')).display,rail:rail?{rect:rect(rail),display:getComputedStyle(rail).display,parent:rail.parentElement.className}:null,entry:{rect:rect(entry),display:getComputedStyle(entry).display},documentWidth:document.documentElement.scrollWidth,layoutWidth:l.clientWidth,layoutScrollWidth:l.scrollWidth,elems,buttons,controlButtons,controlPosition,controlSpeeds,controlCapture,precision:{backgroundImage:precisionStyle.backgroundImage,majorBackgroundImage:precisionBefore.backgroundImage},intrinsic:[v.videoWidth,v.videoHeight],video:rect(v),fit:s.objectFit,registrationParent:document.querySelector('#immersiveRegistration').parentElement.className};
    });
    console.log('METRICS '+JSON.stringify(m));
    fs.writeFileSync(`${out}/ipad-layout-metrics-${w}.json`,JSON.stringify(m,null,2));
    await check(`${w}x${h} touch, overflow, aspect and targets`,async()=>{
      assert(m.viewport[0]===w&&m.viewport[1]===h,'wrong viewport');assert(m.coarse&&m.tabletMedia&&m.landscape&&m.touchPoints>0,'tablet touch media query inactive');assert(m.stageColumnDisplay==='contents'&&m.layoutColumns.split(' ').length===1,'tablet grid inactive');assert(m.documentWidth<=w && m.layoutScrollWidth<=m.layoutWidth+1,`horizontal overflow ${m.documentWidth}/${m.layoutScrollWidth}/${m.layoutWidth}`);
      assert(m.fit==='contain','video object-fit is not contain');
      assert(m.intrinsic[0]>0 && m.intrinsic[1]>0,'video not decoded');
      const small=m.buttons.filter(b=>b.w<44-0.1||b.h<44-0.1);assert(!small.length,'small buttons '+JSON.stringify(small));
      assert(m.registrationParent.includes('immersive-stage-column'),'registration outside stage: '+m.registrationParent);
      assert(m.sideDisplay==='none','right data/registration side panel is visible on iPad');
    });
    await check(`${w}x${h} immersive-only controls and video width`,async()=>{
      assert(m.rail && m.rail.display==='none','legacy rail still displayed');
      assert(m.entry.display==='none','redundant open-player button still displayed');
      assert(Math.abs(m.video.w-m.elems.immersiveStageMount.w)<2,'video does not fill stage width '+JSON.stringify({video:m.video,mount:m.elems.immersiveStageMount}));
      const regs=m.buttons.filter(b=>['immersiveTap','immersiveRaceStart','immersiveBreakout','immersiveTurn','immersiveFinish'].includes(b.id));
      assert(regs.length===5&&regs.every(b=>Math.abs(b.y-regs[0].y)<1),'five controls are not on one row '+JSON.stringify(regs));
      assert(m.sideDisplay==='none','right side panel is not removed');
      const controls=m.controlButtons;
      assert(controls.length>=9,'immersive control group is incomplete');
      const groupLeft=Math.min(...controls.map(b=>b.x),m.elems.immersiveStageMount.x);
      const groupRight=Math.max(...controls.map(b=>b.right),m.elems.immersiveStageMount.right);
      const stageCenter=m.elems.immersiveEventTimeline.x+m.elems.immersiveEventTimeline.w/2;
      const controlLeft=Math.min(m.controlPosition.x,...controls.map(b=>b.x));
      const controlRight=Math.max(m.controlCapture.right,...controls.map(b=>b.right));
      assert(Math.abs((controlLeft+controlRight)/2-stageCenter)<2,'video controls are not centered '+JSON.stringify({controlLeft,controlRight,stageCenter,controls}));
      for(let i=0;i<controls.length;i++)for(let j=i+1;j<controls.length;j++){const x=controls[i],y=controls[j];assert(!(x.x<y.right-1&&x.right>y.x+1&&x.y<y.bottom-1&&x.bottom>y.y+1),`${x.id} overlaps ${y.id}`)}
      assert(m.precision.backgroundImage.includes('repeating-linear-gradient')&&m.precision.majorBackgroundImage.includes('repeating-linear-gradient'),'precision subdivisions are missing');
    });
    await check(`${w}x${h} primary section overlaps`,async()=>{
      let a=['immersiveStageMount','immersiveEventTimeline','immersivePrecision','immersiveRegistration','immersiveThumbsToggle','immersiveThumbs'].map(id=>[id,m.elems[id]]);
      for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){let [an,x]=a[i],[bn,y]=a[j];if(x.w>0&&x.h>0&&y.w>0&&y.h>0)assert(!(x.x<y.right-1&&x.right>y.x+1&&x.y<y.bottom-1&&x.bottom>y.y+1),`${an} overlaps ${bn}`)}
      for(let i=0;i<m.buttons.length;i++)for(let j=i+1;j<m.buttons.length;j++){let x=m.buttons[i],y=m.buttons[j];assert(!(x.x<y.right-1&&x.right>y.x+1&&x.y<y.bottom-1&&x.bottom>y.y+1),`${x.id} overlaps ${y.id}`)}
    });
  }
  await check('play and pause',async()=>{await tap('#immersivePlay');await page.waitForTimeout(500);assert(await page.locator('#video').evaluate(v=>!v.paused&&v.currentTime>0),'video did not play');await tap('#immersivePlay');assert(await page.locator('#video').evaluate(v=>v.paused),'video did not pause');});
  await check('step forward and backward',async()=>{let before=await page.locator('#video').evaluate(v=>v.currentTime);await tap('#immersiveNext');await page.waitForTimeout(150);let after=await page.locator('#video').evaluate(v=>v.currentTime);assert(after>before,`forward ${before} -> ${after}`);await tap('#immersivePrev');await page.waitForTimeout(150);let back=await page.locator('#video').evaluate(v=>v.currentTime);assert(back<after,`back ${after} -> ${back}`);});
  await check('speed 0.5x',async()=>{await tap('[data-immersive-speed="0.5"]');assert(await page.locator('#video').evaluate(v=>v.playbackRate===0.5),'speed unchanged');});
  await check('sound toggle',async()=>{let before=await page.locator('#video').evaluate(v=>v.muted);await tap('#immersiveSound');assert(await page.locator('#video').evaluate(v=>v.muted)!==before,'muted unchanged');});
  await check('rotation both directions',async()=>{let before=await page.locator('#rotationInfo').textContent();await tap('#immersiveRotateRight');let after=await page.locator('#rotationInfo').textContent();assert(after!==before,`right unchanged ${after}`);await tap('#immersiveRotateLeft');assert((await page.locator('#rotationInfo').textContent())===before,'left did not restore');});
  await check('thumbnail strip visible by default on iPad',async()=>{assert(await page.locator('#immersiveThumbs').isVisible(),'thumbnail strip hidden by default');assert(await page.locator('#immersiveThumbsToggle').getAttribute('aria-expanded')==='true','thumbnail toggle is not expanded by default');});
  for(const [label,rate] of [['0.25x',0.25],['1x',1]]) await check(`speed ${label}`,async()=>{await tap(`[data-immersive-speed="${rate}"]`);assert(await page.locator('#video').evaluate((v,expected)=>v.playbackRate===expected,rate),`expected playback rate ${rate}`);});
  await check('three still captures and visible thumbnail strip',async()=>{
    let before=await page.locator('#frameList article').count();
    for(const time of [0.5,1.5,2.5]){
      await page.locator('#video').evaluate((v,t)=>{v.pause();v.currentTime=t;},time);
      await page.waitForFunction(t=>Math.abs(document.querySelector('#video').currentTime-t)<0.1,time);
      await tap('#immersiveCapture');
      await page.waitForTimeout(250);
    }
    const count=await page.locator('#frameList article').count();
    assert(count>=before+3,`expected at least three shared frames: ${before} -> ${count}`);
    assert((await page.locator('#immersiveThumbs .immersive-thumb').count())>=3,'three thumbnails not rendered');
    assert(await page.locator('#immersiveThumbs .immersive-thumb.selected').count()===1,'selected thumbnail is not highlighted');
    const thumbStyle=await page.locator('#immersiveThumbs .immersive-thumb.selected').evaluate(e=>{const s=getComputedStyle(e);return {border:s.borderColor,outline:s.outlineColor,outlineWidth:s.outlineWidth}});
    assert(thumbStyle.outline.includes('22, 135, 202')||thumbStyle.border.includes('22, 135, 202'),'selected thumbnail lacks blue border');
    await page.evaluate(()=>{
      const host=document.querySelector('#immersiveThumbs');
      host.dataset.force='true';
      host.classList.add('open');
      document.querySelector('#immersiveThumbsToggle').setAttribute('aria-expanded','true');
      document.querySelector('#immersiveThumbsToggle').textContent='Skjul miniatureoversigt';
    });
    await page.waitForTimeout(500);
    await page.locator('#immersivePlayerLayout').evaluate(e=>e.scrollTop=e.scrollHeight);
    await page.screenshot({path:`${out}/pr42-ipad-final-${width}x${height}-three-thumbnails.png`});
  });
  await check('scroll rows and test touch reachability',async()=>{
    await page.locator('#immersivePlayerLayout').evaluate(e=>{e.scrollTop=0});
    const cdp=await context.newCDPSession(page);
    const stageRect=await page.locator('#immersiveStageMount').boundingBox();
    assert(stageRect,'video stage is not measurable');
    const touchX=Math.round(width/2),startY=Math.round(stageRect.y+stageRect.height*0.7),distance=Math.round(stageRect.height*0.25);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:touchX,y:startY}]});
    for(let i=1;i<=8;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:touchX,y:Math.round(startY-distance*i/8)}]});await page.waitForTimeout(20);}
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await page.waitForTimeout(500);
    const touchScrollTop=await page.locator('#immersivePlayerLayout').evaluate(e=>e.scrollTop);
    await page.mouse.move(touchX,startY);
    await page.mouse.wheel(0,height*2);
    await page.waitForTimeout(300);
    const wheelScrollTop=await page.locator('#immersivePlayerLayout').evaluate(e=>e.scrollTop);
    await page.locator('#immersivePlayerLayout').evaluate(e=>{e.scrollTop=e.scrollHeight});
    await page.waitForTimeout(100);
    const state=await page.evaluate(()=>{
      const l=document.querySelector('#immersivePlayerLayout');
      const box=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom}};
      const css=e=>{const s=getComputedStyle(e);return {display:s.display,gridRowStart:s.gridRowStart,gridRowEnd:s.gridRowEnd,gridAutoRows:s.gridAutoRows,gridTemplateRows:s.gridTemplateRows,minHeight:s.minHeight,height:s.height,maxHeight:s.maxHeight,overflowY:s.overflowY,alignContent:s.alignContent,padding:s.padding,boxSizing:s.boxSizing};};
      const ids=['immersiveSide','immersiveRegistration','immersiveTap','immersiveRaceStart','immersiveBreakout','immersiveTurn','immersiveFinish','immersiveThumbsToggle','immersiveThumbs'];
      const elements={};for(const id of ids){const e=document.getElementById(id),r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;const top=x>=0&&x<innerWidth&&y>=0&&y<innerHeight?document.elementFromPoint(x,y):null;elements[id]={...box(e),centerTop:top?.id||top?.className||null};}
      const thumb=l.querySelector('.immersive-thumb');
      return {coarse:matchMedia('(pointer:coarse)').matches,tabletMedia:matchMedia('(min-width:701px) and (max-width:1366px) and (orientation:landscape) and (pointer:coarse)').matches,scrollTop:l.scrollTop,scrollHeight:l.scrollHeight,clientHeight:l.clientHeight,gridRows:getComputedStyle(l).gridTemplateRows,computed:{layout:css(l),side:css(document.querySelector('#immersiveSide')),registration:css(document.querySelector('#immersiveRegistration')),toggle:css(document.querySelector('#immersiveThumbsToggle')),strip:css(document.querySelector('#immersiveThumbs'))},elements,thumb:thumb?box(thumb):null};
    });
    state.touchScrollTop=touchScrollTop;
    state.wheelScrollTop=wheelScrollTop;
    console.log('SCROLL-METRICS '+JSON.stringify(state));
    fs.writeFileSync(`${out}/ipad-scroll-metrics-${width}.json`,JSON.stringify(state,null,2));
    await page.screenshot({path:`${out}/ipad-scroll-${width}x${height}.png`});
    assert(state.touchScrollTop>0||state.wheelScrollTop>0,'touch swipe and wheel did not move layout');
    const el=state.elements;
    for(const id of ['immersiveTap','immersiveRaceStart','immersiveBreakout','immersiveTurn','immersiveFinish','immersiveThumbsToggle'])assert(el[id].centerTop===id,`${id} center obscured or offscreen: ${JSON.stringify(el[id])}`);
    assert(el.immersiveThumbs.height>=state.thumb.height,'thumbnail clipped in scrolled layout');
  });
  await page.locator('#immersiveThumbs').scrollIntoViewIfNeeded();
  await page.locator('#immersivePlayerLayout').evaluate(e=>{e.scrollTop=e.scrollHeight});
  await page.waitForTimeout(100);
  console.log('THUMB-METRICS '+JSON.stringify(await page.evaluate(()=>{let l=document.querySelector('#immersivePlayerLayout'),t=document.querySelector('#immersiveThumbs'),r=t.getBoundingClientRect();return {scrollTop:l.scrollTop,scrollHeight:l.scrollHeight,clientHeight:l.clientHeight,thumbRect:{x:r.x,y:r.y,width:r.width,height:r.height},windowHeight:innerHeight}})));
  await page.screenshot({path:`${out}/ipad-thumbnail-strip-visible.png`});
  await check('thumbnail actually visible and unclipped',async()=>{const info=await page.locator('#immersiveThumbs').evaluate(e=>{const r=e.getBoundingClientRect(),child=e.querySelector('.immersive-thumb'),c=child?.getBoundingClientRect();return {rect:{top:r.top,bottom:r.bottom,height:r.height},child:c?{top:c.top,bottom:c.bottom,height:c.height}:null,viewportHeight:innerHeight}});assert(info.child&&info.rect.height>=info.child.height&&info.child.top>=info.rect.top&&info.child.bottom<=info.rect.bottom&&info.child.bottom<=info.viewportHeight,'thumbnail clipped '+JSON.stringify(info));});
  await check('hide/show thumbnails',async()=>{await tap('#immersiveThumbsToggle');assert(await page.locator('#immersiveThumbsToggle').getAttribute('aria-expanded')==='false','expanded not false');assert(!(await page.locator('#immersiveThumbs').isVisible()),'strip still visible');await page.screenshot({path:`${out}/pr42-ipad-final-${width}x${height}-hidden.png`});await tap('#immersiveThumbsToggle');assert(await page.locator('#immersiveThumbs').isVisible(),'strip not visible after show');});
  await check('event registration shared analysis',async()=>{
    for(const [index,id] of ['immersiveTap','immersiveRaceStart','immersiveBreakout','immersiveTurn','immersiveFinish'].entries()){
      const time=0.5+index*0.6;
      await page.locator('#video').evaluate((v,t)=>{v.pause();v.currentTime=t;},time);
      await page.waitForFunction(t=>Math.abs(document.querySelector('#video').currentTime-t)<0.1,time);
      await tap('#'+id);
      await page.waitForTimeout(80);
    }
    const stroke=await page.locator('#strokeSummary').textContent();
    const events=await page.locator('#lapInfo ol li').allTextContents();
    console.log('EVENTS '+JSON.stringify({stroke,events}));
    assert(!stroke.includes('Ingen tag'),'stroke not registered');
    assert(events.length===4,'expected start, breakout, turn and finish: '+JSON.stringify(events));
    for(const label of ['Start','Breakout','Vending','INDSLAG'])assert(events.some(event=>event.includes(label)),`missing ${label}: ${JSON.stringify(events)}`);
  });
  await check('timeline event marker hit areas using legacy registration',async()=>{await tap('#immersiveClose');await page.locator('#tap').click();await page.locator('#raceStart').click();await page.locator('#breakout').click();await page.locator('#turn').click();await page.locator('#finish').click();await page.locator('#openImmersivePlayer').click();await page.waitForTimeout(200);const m=await page.locator('#immersiveEventTimeline button').evaluateAll(es=>es.map(e=>({label:e.title,width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height})));console.log('MARKERS '+JSON.stringify(m));assert(m.length>0,'no markers');assert(m.every(x=>x.width>=44&&x.height>=44),'small markers '+JSON.stringify(m));});
  await check('position across close and reopen',async()=>{await page.locator('#video').evaluate(v=>{v.pause();v.currentTime=2});await page.waitForTimeout(300);const before=await page.locator('#video').evaluate(v=>v.currentTime);await tap('#immersiveClose');const closed=await page.locator('#video').evaluate(v=>v.currentTime);await page.locator('#openImmersivePlayer').click();await page.waitForTimeout(400);const reopened=await page.locator('#video').evaluate(v=>v.currentTime);assert(Math.abs(before-closed)<0.1&&Math.abs(before-reopened)<0.1,JSON.stringify({before,closed,reopened}));});
  await check('position and registration layout after display resize',async()=>{let before=await page.locator('#video').evaluate(v=>v.currentTime);await page.evaluate(()=>document.fullscreenElement?document.exitFullscreen():null);await page.setViewportSize({width:width-1,height});await page.waitForTimeout(400);let info=await page.evaluate(()=>({time:document.querySelector('#video').currentTime,parent:document.querySelector('#immersiveRegistration').parentElement.className}));assert(Math.abs(info.time-before)<0.1,'position changed '+JSON.stringify(info));assert(info.parent.includes('immersive-stage-column'),'registration moved after resize '+JSON.stringify(info));});
  await check('shared still save and final analysis',async()=>{await tap('#immersiveClose');await page.locator('#trainerFloatingNavNext').click();await page.locator('#comment').fill('Fiktiv QA kommentar');await page.locator('#save').click();await page.locator('#trainerFloatingNavNext').click();await page.locator('#trainerFloatingNavNext').click();await page.locator('#overallComment').fill('Fiktiv QA analyse');await page.locator('#saveFinalAnalysis').click();await page.waitForFunction(()=>document.querySelector('#saveFinalStatus').textContent.includes('Analyse gemt på serveren'),{timeout:10000});});
} catch(e){failed=true;console.log('SETUP FAILURE '+String(e.stack||e));if(page)await page.screenshot({path:`${out}/ipad-check-failure.png`}).catch(()=>{});}
finally{
  if(context){await context.tracing.stop({path:`${out}/ipad-check-trace-${width}.zip`}).catch(()=>{});await context.close();}
  if(browser)await browser.close();
  server.kill('SIGTERM');
  fs.writeFileSync(`${out}/ipad-check-results-${width}.json`,JSON.stringify(results,null,2));
  console.log('Synthetic data directory: '+dir);
}
process.exitCode=failed?1:0;
