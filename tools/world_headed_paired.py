"""Same-machine headed Chrome comparison. Each route uses immutable CI assets."""
import json,math,sys,statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,travel
root=Path(sys.argv[1]);out=Path(sys.argv[2]);stages=['sprite','fish','integrated']
report=[]
s=server_for(root)
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome',headless=False)
  for label in ['sprite','fish','integrated','integrated-full','integrated','fish','sprite']:
   name=label.split('-')[0]
   page=b.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5)
   problems=[];page.on('pageerror',lambda e:problems.append(str(e)))
   page.add_init_script("""const orig=window.requestAnimationFrame.bind(window);window.__timing={calls:[],gaps:[],last:null};
    window.requestAnimationFrame=fn=>orig(t=>{const x=performance.now();try{return fn(t)}finally{
    const m=window.__timing;m.calls.push(performance.now()-x);
    if(m.last!==null&&m.last!==t)m.gaps.push(t-m.last);m.last=t}});""")
   page.goto(f'http://127.0.0.1:{s.server_port}/{name}/test/'+('?full' if label.endswith('-full') else ''))
   page.wait_for_selector('canvas[data-ready]',timeout=90000)
   assert page.evaluate('document.visibilityState')=='visible'
   page.wait_for_timeout(1000)
   row={'arm':label,'browser':b.version,'visible':True,'errors':problems}
   for phase in ['idle','move']:
    before=page.evaluate('''()=>{window.__timing={calls:[],gaps:[],last:null};return {t:performance.now(),frames:world.frames,moves:world.moves}}''')
    if phase=='idle':page.wait_for_timeout(4000)
    else:
     travel(page,dict(x=0,y=0,width=1536,height=791),[(.15,.5),(.65,.63),(.39,.5),(.57,.76),(.16,.55)],4)
    after=page.evaluate('''()=>({t:performance.now(),frames:world.frames,moves:world.moves,...window.__timing,draws:world.draws,pixels:world.backingPixels})''')
    def p95(x):return sorted(x)[min(len(x)-1,math.ceil(.95*len(x))-1)]
    assert after['frames']>before['frames'] and after['gaps'] and after['calls']
    row[phase]={'hz':(after['frames']-before['frames'])*1000/(after['t']-before['t']),'p95':p95(after['gaps']),'jsMedian':statistics.median(after['calls']),'jsP95':p95(after['calls']),'moves':after['moves']-before['moves'],'draws':after['draws'],'pixels':after['pixels']}
   assert row['move']['moves']>10 and not problems,row
   report.append(row);out.write_text(json.dumps(report,indent=2)+'\n')
   print(row,flush=True)
   page.close()
  b.close()
finally:s.shutdown();s.server_close()
