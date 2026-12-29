"""Paired headed Chrome running the same integrated interaction build."""
import json,math,sys,statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,travel
root=Path(sys.argv[1]);out=Path(sys.argv[2]);rows=[];s=server_for(root)
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome',headless=False)
  for arm in ['broad','narrow','narrow','broad','narrow','broad']:
   q=b.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5)
   issues=[];q.on('pageerror',lambda e:issues.append(str(e)))
   q.add_init_script("""const request=window.requestAnimationFrame.bind(window);window.M={calls:[],gaps:[],last:null};
      window.requestAnimationFrame=f=>request(t=>{const a=performance.now();try{return f(t)}finally{M.calls.push(performance.now()-a);if(M.last!==null&&t!==M.last)M.gaps.push(t-M.last);M.last=t}});""")
   q.goto(f'http://127.0.0.1:{s.server_port}/test/'+('?broad-damage' if arm=='broad' else ''))
   q.wait_for_selector('canvas[data-ready]');assert q.evaluate('document.visibilityState')=='visible'
   q.wait_for_timeout(1000);row={'arm':arm,'browser':b.version,'errors':issues,'fixedArea':q.evaluate('world.fixedDamageArea')}
   for phase in ['idle','move']:
    before=q.evaluate('M={calls:[],gaps:[],last:null};({t:performance.now(),frames:world.frames,moves:world.moves})')
    if phase=='idle':q.wait_for_timeout(4000)
    else:travel(q,dict(x=0,y=0,width=1536,height=791),[(.15,.5),(.65,.63),(.39,.5),(.57,.76),(.16,.55)],4)
    after=q.evaluate('({t:performance.now(),frames:world.frames,moves:world.moves,...M})')
    p95=lambda x:sorted(x)[math.ceil(.95*len(x))-1]
    row[phase]={'skipped':q.evaluate('world.skippedPlates'),'hz':(after['frames']-before['frames'])*1000/(after['t']-before['t']),'p95':p95(after['gaps']),'jsMedian':statistics.median(after['calls']),'jsP95':p95(after['calls']),'moves':after['moves']-before['moves']}
   assert row['move']['moves']>10 and not issues,row
   rows.append(row);out.write_text(json.dumps(rows,indent=2)+'\n');print(row,flush=True);q.close()
  b.close()
finally:s.shutdown();s.server_close()
