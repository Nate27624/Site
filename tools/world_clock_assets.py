"""Authored kitchen clock direct-paint and painter order feasibility."""
import base64,io,json,sys
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact
from native_device_gate import QUERY,READY
root,out=map(Path,sys.argv[1:3]);out.mkdir(parents=True,exist_ok=True);assert artifact(root)['revision']=='66848c480d9c'
server=server_for(root)
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome');q=b.new_page(viewport={'width':1400,'height':862},device_scale_factor=1.5,timezone_id='UTC')
  q.clock.set_fixed_time(datetime(2026,12,29,3,14,25,tzinfo=timezone.utc))
  q.add_init_script("""const orig=requestAnimationFrame;window.requestAnimationFrame=f=>orig(t=>{if(!window.stopFrames)f(t)})""")
  q.goto(f'http://127.0.0.1:{server.server_port}/?{QUERY}');q.wait_for_function(READY,timeout=120000)
  q.wait_for_timeout(1500);q.evaluate("window.stopFrames=true;document.getAnimations().forEach(a=>a.pause())")
  data=q.evaluate("""()=>{
   const s=document.querySelector('#layered-stage'),root=document.querySelector('#kitchen-sprites'),c=root.querySelector('canvas[data-motion=clock-face]');
   if(!c||c.hidden||getComputedStyle(c).visibility!=='visible')throw Error('Native wall clock unavailable');
   const r=s.getBoundingClientRect(),a=c.getBoundingClientRect(),style=getComputedStyle(c),box=[a.x-r.x,a.y-r.y,a.width,a.height];
   return {box,stage:[r.x,r.y],size:[c.width,c.height],clockZ:style.zIndex,rootZ:getComputedStyle(root).zIndex,rootFilter:getComputedStyle(root).filter,source:c.toDataURL().split(',')[1]};
  }""")
  assert data['size']==[34,46] and data['rootZ']=='120' and data['rootFilter']=='none',data
  x,y,w,h=data['box'];sx,sy=data['stage'];crop=tuple(round(v*1.5) for v in (sx+x-5,sy+y-5,sx+x+w+5,sy+y+h+5))
  def snap(name):
   im=Image.open(io.BytesIO(q.screenshot())).convert('RGB').crop(crop);im.save(out/(name+'.png'));return im
  original=snap('native-clock')
  source=base64.b64decode(data.pop('source'));(out/'clock-native.png').write_bytes(source)
  q.evaluate("""row=>{
   const s=document.querySelector('#layered-stage'),root=document.querySelector('#kitchen-sprites'),c=root.querySelector('canvas[data-motion=clock-face]');
   const d=document.createElement('canvas');d.width=c.width;d.height=c.height;d.getContext('2d').drawImage(c,0,0);
   const [x,y,w,h]=row.box;Object.assign(d.style,{position:'absolute',left:x+'px',top:y+'px',width:w+'px',height:h+'px',zIndex:'120',pointerEvents:'none'});
   c.style.opacity='0';root.after(d);
  }""",data)
  moved=snap('moved-clock')
  delta=ImageChops.difference(original,moved);delta.save(out/'clock-move-diff.png')
  data['placement']={'mean':sum(ImageStat.Stat(delta).mean)/3,'peak':max(v for _,v in delta.getextrema())}
  b.close()
finally:server.shutdown();server.server_close()
# Native source is compared against the exact new pure function in a
# separate isolated document with the same fixed time and source dimensions.
import tempfile,shutil
with tempfile.TemporaryDirectory() as tmp:
 tmp=Path(tmp);shutil.copy2('labs/world/wall-clock.js',tmp/'wall-clock.js')
 (tmp/'index.html').write_text("""<!doctype html><canvas width="34" height="46"></canvas><script type="module">
 import {paintClock,paintClockFace} from './wall-clock.js';
 const c=document.querySelector('canvas'),g=c.getContext('2d');
 paintClock(g,new Date('2026-12-29T03:14:25Z'));window.clockProof={full:c.toDataURL().split(',')[1]};
 g.clearRect(0,0,34,46);paintClockFace(g);window.clockProof.face=c.toDataURL().split(',')[1];
 </script>""")
 s=server_for(tmp)
 try:
  with sync_playwright() as p:
   b=p.chromium.launch(channel='chrome');q=b.new_page(timezone_id='UTC');q.goto(f'http://127.0.0.1:{s.server_port}/');q.wait_for_function('window.clockProof')
   proof=q.evaluate('window.clockProof');b.close()
 finally:s.shutdown();s.server_close()
 for name,value in proof.items():(out/f'clock-{name}.png').write_bytes(base64.b64decode(value))
native=Image.open(out/'clock-native.png').convert('RGBA');new=Image.open(out/'clock-full.png').convert('RGBA')
d=ImageChops.difference(native,new);data['sourcePeak']=max(v for _,v in d.getextrema());data['sourceMean']=sum(ImageStat.Stat(d).mean)/4
(out/'clock-proof.json').write_text(json.dumps(data,indent=2)+'\n');print(json.dumps(data),flush=True)
assert data['placement']['mean']<.1 and data['placement']['peak']<=5 and data['sourcePeak']==0,data
