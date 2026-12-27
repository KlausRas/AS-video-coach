// AS SWIM ANALYTICS: local backend prototype. NOT production hardened.
import http from 'node:http';
import {randomBytes, randomUUID, scryptSync, timingSafeEqual, createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const data=path.resolve(process.env.AS_DATA_DIR||path.join(root,'private-data'));
const media=path.join(data,'videos'),images=path.join(data,'images');fs.mkdirSync(media,{recursive:true,mode:0o700});fs.mkdirSync(images,{recursive:true,mode:0o700});
const dbPath=path.join(data,'db.json');
let db=fs.existsSync(dbPath)?JSON.parse(fs.readFileSync(dbPath,'utf8')):{users:[],videos:[],analyses:[],teams:['AS1','AS2','AS3','AS4']};
function persist(){const tmp=dbPath+'.tmp';fs.writeFileSync(tmp,JSON.stringify(db),{mode:0o600});fs.renameSync(tmp,dbPath)}
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
function code(){let s='';for(const b of randomBytes(24))if(s.length<12&&b<Math.floor(256/alphabet.length)*alphabet.length)s+=alphabet[b%alphabet.length];return s.length===12?s:code()}
function hash(value,salt=randomBytes(16).toString('hex')){return salt+':'+scryptSync(value,salt,64).toString('hex')}
function check(value,stored){try{const [salt,expected]=stored.split(':');const actual=scryptSync(value,salt,64);return timingSafeEqual(actual,Buffer.from(expected,'hex'))}catch{return false}}
if(!db.users.some(u=>u.role==='chief')&&process.env.AS_CHIEF_PASSWORD){if(process.env.AS_CHIEF_PASSWORD.length<16)throw Error('Chief password must have at least 16 characters');db.users.push({id:randomUUID(),role:'chief',name:'Cheftræner',team:null,secret:hash(process.env.AS_CHIEF_PASSWORD),approved:true});persist()}
const sessions=new Map(), attempts=new Map();const maxBody=1024*1024,maxVideo=150*1024*1024;
function json(res,status,body,extra={}){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra});res.end(JSON.stringify(body))}
function fail(res,status,message){json(res,status,{error:message})}
function body(req,limit=maxBody){return new Promise((resolve,reject)=>{let chunks=[],n=0;req.on('data',c=>{n+=c.length;if(n>limit){reject(Error('Request too large'));req.destroy()}else chunks.push(c)});req.on('end',()=>resolve(Buffer.concat(chunks)));req.on('error',reject)})}
function user(req){const token=/\bas_session=([a-f0-9]{64})/.exec(req.headers.cookie||'')?.[1];const sess=token&&sessions.get(createHash('sha256').update(token).digest('hex'));if(!sess||sess.expires<Date.now())return null;return db.users.find(u=>u.id===sess.id&&u.approved)||null}
function session(res,u){const token=randomBytes(32).toString('hex');sessions.set(createHash('sha256').update(token).digest('hex'),{id:u.id,expires:Date.now()+8*3600e3});return {'Set-Cookie':`as_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${process.env.AS_SECURE_COOKIE==='1'?'; Secure':''}`}}
function publicUser(u){return {id:u.id,name:u.name,team:u.team,role:u.role,approved:u.approved}}
function canSee(u,swimmerId){return u.role==='chief'||u.role==='trainer'||u.id===swimmerId}
function auth(req,res,roles){const u=user(req);if(!u||roles&&!roles.includes(u.role)){fail(res,403,'Access denied');return null}return u}
const types={'video/mp4':'.mp4','video/webm':'.webm','video/quicktime':'.mov'};
const server=http.createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://localhost');const route=url.pathname;
 if(req.method==='GET'&&route==='/app'){const u=user(req);if(!u){res.writeHead(302,{Location:'/portal'});return res.end()}const html=fs.readFileSync(path.join(root,'..','index.html'));res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});return res.end(html)}
 if(req.method==='GET'&&route==='/client.mjs'){const js=fs.readFileSync(path.join(root,'client.mjs'));res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-store'});return res.end(js)}
 if(req.method==='GET'&&route==='/finalize.mjs'){
  const u=user(req);
  if(!u)return fail(res,403,'Access denied');
  const js=fs.readFileSync(path.join(root,'finalize.mjs'));
  res.writeHead(200,{
    'Content-Type':'text/javascript; charset=utf-8',
    'Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff'
  });
  return res.end(js);
}
 
 
 if(req.method==='GET'&&route==='/aalborg-svoemmeklub-logo.jpg'){const image=fs.readFileSync(path.join(root,'..','aalborg-svoemmeklub-logo.jpg'));res.writeHead(200,{'Content-Type':'image/jpeg','Cache-Control':'public, max-age=3600'});return res.end(image)}
 if(req.method==='GET'&&route==='/portal'){const html=fs.readFileSync(path.join(root,'portal.html'));res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});return res.end(html)};
 if(req.method==='GET'&&route==='/api/health')return json(res,200,{ok:true,mode:'local-prototype'});
 if(req.method==='POST'&&route==='/api/register/swimmer'){
  const x=JSON.parse((await body(req)).toString());const first=String(x.first||'').trim(),initial=String(x.initial||'').trim().toUpperCase(),team=String(x.team||'');
  if(!/^[\p{L}][\p{L} '\-]{0,39}$/u.test(first)||!/^[\p{L}]$/u.test(initial)||!db.teams.includes(team))return fail(res,400,'Invalid profile fields');
  const secret=code(),u={id:randomUUID(),name:first+' '+initial+'.',team,role:'swimmer',approved:false,secret:hash(secret)};db.users.push(u);persist();return json(res,201,{profile:publicUser(u),code:secret,notice:'Save this code. It will not be shown again.'});
 }
 if(req.method==='POST'&&route==='/api/register/trainer'){
  const x=JSON.parse((await body(req)).toString()),name=String(x.name||'').trim(),password=String(x.password||''),team=String(x.team||'');
  if(name.length<2||name.length>80||password.length<16||!db.teams.includes(team))return fail(res,400,'Invalid trainer application');
  const u={id:randomUUID(),name,team,role:'trainer',approved:false,secret:hash(password)};db.users.push(u);persist();return json(res,201,{applicationId:u.id,status:'awaiting chief approval'});
 }
 if(req.method==='POST'&&route==='/api/login'){
  const key=req.socket.remoteAddress||'local',record=attempts.get(key)||{n:0,until:0};if(record.until>Date.now())return fail(res,429,'Try again later');
  const x=JSON.parse((await body(req)).toString()),identifier=String(x.identifier||''),secret=String(x.secret||'');const u=db.users.find(u=>u.id===identifier);if(!u||!check(secret,u.secret)){record.n++;if(record.n>=5){record.n=0;record.until=Date.now()+15*60000}attempts.set(key,record);return fail(res,401,'Invalid credentials')}
  attempts.delete(key);if(!u.approved)return fail(res,403,'Profile awaits approval');return json(res,200,{user:publicUser(u)},session(res,u));
 }
 if(req.method==='POST'&&route==='/api/logout'){const token=/\bas_session=([a-f0-9]{64})/.exec(req.headers.cookie||'')?.[1];if(token)sessions.delete(createHash('sha256').update(token).digest('hex'));return json(res,200,{ok:true},{'Set-Cookie':'as_session=; Max-Age=0; HttpOnly; SameSite=Strict; Path=/'});}
 if(req.method==='GET'&&route==='/api/me'){const u=auth(req,res);if(!u)return;return json(res,200,{user:publicUser(u)});}
 if(req.method==='GET'&&route==='/api/pending'){const u=auth(req,res,['trainer','chief']);if(!u)return;return json(res,200,{users:db.users.filter(x=>!x.approved&&(u.role==='chief'&&x.role==='trainer'||x.role==='swimmer'&&(u.role==='chief'||x.team===u.team))).map(publicUser)});}
 if(req.method==='POST'&&route.startsWith('/api/approve/')){const u=auth(req,res,['trainer','chief']);if(!u)return;const target=db.users.find(x=>x.id===route.split('/')[3]);if(!target||target.approved||!(u.role==='chief'&&target.role==='trainer'||target.role==='swimmer'&&(u.role==='chief'||u.team===target.team)))return fail(res,403,'Approval not permitted');target.approved=true;persist();return json(res,200,{user:publicUser(target)});}
 if(req.method==='GET'&&route==='/api/teams'){const u=auth(req,res);if(!u)return;return json(res,200,{teams:db.teams});}
 if(req.method==='POST'&&route==='/api/teams'){const u=auth(req,res,['trainer','chief']);if(!u)return;const x=JSON.parse((await body(req)).toString()),name=String(x.name||'').trim().toUpperCase();if(!/^[A-Z0-9 -]{2,30}$/.test(name)||db.teams.includes(name))return fail(res,400,'Invalid team');db.teams.push(name);persist();return json(res,201,{teams:db.teams});}
 if(req.method==='GET'&&route==='/api/swimmers'){const u=auth(req,res,['trainer','chief']);if(!u)return;return json(res,200,{swimmers:db.users.filter(x=>x.role==='swimmer'&&x.approved&&(!url.searchParams.get('team')||x.team===url.searchParams.get('team'))).map(publicUser)});}
 if(req.method==='POST'&&route==='/api/videos'){
  const u=auth(req,res);if(!u)return;const swimmerId=url.searchParams.get('swimmerId'),target=db.users.find(x=>x.id===swimmerId&&x.role==='swimmer'&&x.approved);if(!target||!canSee(u,swimmerId))return fail(res,403,'Access denied');const mime=String(req.headers['content-type']||'').split(';')[0];if(!types[mime])return fail(res,415,'Unsupported video type');const declared=Number(req.headers['content-length']);if(!Number.isFinite(declared)||declared<1||declared>maxVideo)return fail(res,413,'Video must be 1 to 150 MB');const buffer=await body(req,maxVideo);if(buffer.length!==declared)return fail(res,400,'Incomplete upload');const id=randomUUID(),filename=id+types[mime];fs.writeFileSync(path.join(media,filename),buffer,{flag:'wx',mode:0o600});const entry={id,swimmerId,filename,mime,bytes:buffer.length,createdAt:new Date().toISOString()};db.videos.push(entry);persist();return json(res,201,{video:{id,swimmerId,bytes:buffer.length}});
 }
 if(req.method==='GET'&&route==='/api/videos'){const u=auth(req,res);if(!u)return;return json(res,200,{videos:db.videos.filter(v=>canSee(u,v.swimmerId)).map(({id,swimmerId,bytes,createdAt})=>({id,swimmerId,bytes,createdAt}))});}
 if(req.method==='GET'&&route.startsWith('/api/videos/')&&route.endsWith('/file')){const u=auth(req,res);if(!u)return;const entry=db.videos.find(v=>v.id===route.split('/')[3]);if(!entry||!canSee(u,entry.swimmerId))return fail(res,403,'Access denied');res.writeHead(200,{'Content-Type':entry.mime,'Content-Length':entry.bytes,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});return fs.createReadStream(path.join(media,entry.filename)).pipe(res);}
 if(req.method==='POST'&&route==='/api/analyses'){const u=auth(req,res,['trainer','chief']);if(!u)return;const x=JSON.parse((await body(req,8*1024*1024)).toString());const video=db.videos.find(v=>v.id===x.videoId);if(!video||typeof x.comment!=='string'||x.comment.length>2000)return fail(res,400,'Invalid analysis');const a={id:randomUUID(),videoId:video.id,swimmerId:video.swimmerId,trainerId:u.id,comment:x.comment,rotationRules:Array.isArray(x.rotationRules)?x.rotationRules.slice(0,50):[],createdAt:new Date().toISOString()};if(x.image){if(typeof x.image!=='string'||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(x.image))return fail(res,400,'Invalid image');const bytes=Buffer.from(x.image.split(',')[1],'base64');if(bytes.length>5*1024*1024||bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')return fail(res,400,'Invalid PNG');a.imageFilename=a.id+'.png';fs.writeFileSync(path.join(images,a.imageFilename),bytes,{flag:'wx',mode:0o600})}db.analyses.push(a);persist();return json(res,201,{analysis:{id:a.id,videoId:a.videoId,swimmerId:a.swimmerId}});}
 if(req.method==='GET'&&route.startsWith('/api/analyses/')&&route.endsWith('/image')){const u=auth(req,res);if(!u)return;const a=db.analyses.find(x=>x.id===route.split('/')[3]);if(!a||!a.imageFilename||!canSee(u,a.swimmerId))return fail(res,403,'Access denied');return fs.createReadStream(path.join(images,a.imageFilename)).on('open',()=>res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'no-store'})).pipe(res)}
 if(req.method==='GET'&&route==='/api/analyses'){const u=auth(req,res);if(!u)return;return json(res,200,{analyses:db.analyses.filter(a=>canSee(u,a.swimmerId))});}
 if(req.method==='DELETE'&&route.startsWith('/api/swimmers/')){const u=auth(req,res);if(!u)return;const id=route.split('/')[3],target=db.users.find(x=>x.id===id&&x.role==='swimmer');if(!target||!(u.id===id||u.role==='chief'))return fail(res,403,'Deletion not permitted');for(const video of db.videos.filter(v=>v.swimmerId===id)){try{fs.unlinkSync(path.join(media,video.filename))}catch(e){if(e.code!=='ENOENT')throw e}}db.videos=db.videos.filter(v=>v.swimmerId!==id);for(const a of db.analyses.filter(a=>a.swimmerId===id&&a.imageFilename)){try{fs.unlinkSync(path.join(images,a.imageFilename))}catch(e){if(e.code!=='ENOENT')throw e}}db.analyses=db.analyses.filter(a=>a.swimmerId!==id);db.users=db.users.filter(x=>x.id!==id);persist();for(const [key,s] of sessions)if(s.id===id)sessions.delete(key);return json(res,200,{deleted:true,backupNote:'Backups, if any, require separate deletion policy'});}
 return fail(res,404,'Not found');
 }catch(e){console.error(e);if(!res.headersSent)fail(res,500,'Server error');else res.destroy()}});
const port=Number(process.env.PORT||8787);server.listen(port,'127.0.0.1',()=>console.log('Local API at http://127.0.0.1:'+port));
