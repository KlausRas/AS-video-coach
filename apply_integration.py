from pathlib import Path
root=Path(__file__).resolve().parent
client=root/'server/client.mjs';server=root/'server/server.mjs'
if not client.exists() or not server.exists():raise SystemExit('Existing server/client.mjs and server/server.mjs required')
s=client.read_text()
anchor="const say=s=>$('syncStatus').textContent=s;"
addition="window.asSelectedVideoId=()=>videoId;"
if addition not in s:
 if anchor not in s:raise SystemExit('client.mjs unexpected structure; no changes made')
 s=s.replace(anchor,addition+'\n '+anchor,1)
# Disable legacy auto-upload on intermediate Save to prevent duplicate archive entries.
legacy="$('save').addEventListener('click',async()=>{"
if legacy in s:s=s.replace(legacy,"if(false)$('save').addEventListener('click',async()=>{",1)
client.write_text(s)
s=server.read_text()
anchor="if(req.method==='GET'&&route==='/aalborg-svoemmeklub-logo.jpg')"
addition="if(req.method==='GET'&&route==='/finalize.mjs'){const js=fs.readFileSync(path.join(root,'finalize.mjs'));res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-store'});return res.end(js)}\n "
if "route==='/finalize.mjs'" not in s:
 if anchor not in s:raise SystemExit('server.mjs unexpected structure; no server changes made')
 s=s.replace(anchor,addition+anchor,1)
server.write_text(s)
print('Server integration patched')
