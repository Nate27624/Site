"""Same authored source and time, original native pixels after a refactor."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact
# Use the same dev-only pause hook as compare_source_replay, without importing
# its CLI entrypoint. Normal page Startup completes before holding RAF.
INIT='''(()=>{const raf=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window),pending=new Set();let hold=false;
 window.requestAnimationFrame=fn=>{if(hold)return 0;let id=raf(t=>{pending.delete(id);if(!hold)fn(t)});pending.add(id);return id};
 window.cancelAnimationFrame=id=>{pending.delete(id);cancel(id)};
 window.__holdSceneRAF=()=>{hold=true;for(const id of pending)cancel(id);pending.clear()};
})()'''
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--baseline',type=Path,required=True);p.add_argument('--candidate',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
servers=[server_for(p.resolve()) for p in (a.baseline,a.candidate)]
result={'baseline':artifact(a.baseline),'candidate':artifact(a.candidate),'samples':[]}
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch()
  for profile in ('light','detail'):
   snapshots=[]
   for server in servers:
    page=browser.new_page(viewport={'width':1280,'height':720},device_scale_factor=2);page.add_init_script(INIT);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render={profile}&paint=native',wait_until='domcontentloaded',timeout=120000)
    page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
    data=page.evaluate('''async()=>{
     window.__holdSceneRAF();const s=document.querySelector('#layered-stage'),ids=['sky-city','star-dial','west-isle','east-isle','sakura-isle'],result=[];
     for(const time of [0,.27,1.2,3.4,7.5,15.7,21.1,40]){
      s.realmDiagnosticPaint(ids,time,100);
      for(const id of ids){
       const c=document.querySelector('#layered-'+id),ctx=c.getContext('2d'),rgba=ctx.getImageData(0,0,c.width,c.height).data;
       const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',rgba))).map(x=>x.toString(16).padStart(2,'0')).join('');
       result.push({id,time,width:c.width,height:c.height,sha});
      }
     }return result;
    }''')
    assert not errors,errors;snapshots.append(data);page.close()
   rows=[{**b,'candidateSHA':c['sha'],'exact':b==c} for b,c in zip(*snapshots)]
   result['samples'].append({'profile':profile,'rows':rows,'exact':sum(r['exact'] for r in rows),'total':len(rows)})
   a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n');print(profile,'exact native pose hashes',sum(r['exact'] for r in rows),'/',len(rows),flush=True)
  browser.close()
 assert all(r['exact']==r['total'] for r in result['samples']),[(r['profile'],[(q['id'],q['time']) for q in r['rows'] if not q['exact']]) for r in result['samples']]
finally:
 for server in servers:server.shutdown();server.server_close()
