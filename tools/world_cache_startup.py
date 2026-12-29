"""Paired fresh browser contexts: document readiness, worst startup RAF gap, input."""
import json,sys,statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
old,new,out=map(Path,sys.argv[1:4]);servers={k:server_for(v)for k,v in [('original',old),('compact',new)]};rows=[]
try:
 with sync_playwright() as p:
  for label in ['original','compact','compact','original']:
   b=p.chromium.launch(channel='chrome')
   q=b.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5)
   exceptions=[];q.on('pageerror',lambda e:exceptions.append(str(e)))
   q.add_init_script("""window.startup={frames:[],ready:null};
   function watch(){const c=document.querySelector('canvas[data-ready]');if(c&&startup.ready===null)startup.ready=performance.now();}
   new MutationObserver(watch).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['data-ready']});
   requestAnimationFrame(function tick(t){startup.frames.push(t);if(startup.ready===null)requestAnimationFrame(tick);});""")
   q.goto(f'http://127.0.0.1:{servers[label].server_port}/test/'+('?cache-plates' if label=='compact' else ''),wait_until='domcontentloaded',timeout=90000)
   q.wait_for_function('startup.ready!==null&&window.world?.frames>=1',timeout=120000)
   r=q.evaluate('startup');ts=r['frames'];gaps=[b-a for a,b in zip(ts,ts[1:])];r['label']=label;r['worstStartupGap']=max(gaps,default=0)
   tm=q.evaluate('performance.now()');q.mouse.move(700,400);q.wait_for_function('world.moves>0')
   r['firstInputResponseMs']=q.evaluate('t=>performance.now()-t',tm);r['cache']=q.evaluate('world.cachedPlates??null');r['errors']=exceptions;assert not exceptions
   if label=='compact':assert r['cache']['count']>0
   r.pop('frames');rows.append(r);q.close();b.close();print(r,flush=True)
finally:
 for s in servers.values():s.shutdown();s.server_close()
report={'runs':rows,'medians':{k:{field:statistics.median(r[field]for r in rows if r['label']==k) for field in ('ready','worstStartupGap','firstInputResponseMs')}for k in servers}}
out.write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))
