"""Browser proof: trusted feed clicks, actual original sprites and damage replay."""
from datetime import datetime,timezone
import io,json,sys
from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_manual_raf import first_manual_frame

root=Path(sys.argv[1]).resolve()
out=Path(sys.argv[2])
m=json.loads((root/'test/world.json').read_text())
assert m['pond']
effect_sources={row['id']:row for row in m['captureMembers']}
for id in ['layered-pond-surface','layered-pond-flight']:
    assert effect_sources[id]['capture']=='live'
px,py,pw,ph=m['boxes']['pond-flight']
# This exact source location is verified open by the authored raw hit mask.
point=(px+(300-15)*pw/560,py+(700-605)*ph/340)
s=server_for(root);url=f'http://127.0.0.1:{s.server_port}/test/'
report=[]
try:
 with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome')
    for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
      pages=[];errors=[]
      for flag in ['', '?full']:
        page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='no-preference')
        page.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.add_init_script("""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';
        window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=75;}}""")
        page.goto(url+flag);first_manual_frame(page)
        unit=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
        page.mouse.click(w/2+(point[0]-672)*unit,h/2+(point[1]-378)*unit)
        assert page.evaluate('world.pondState().feeds')==1
        pages.append(page)
      frames=[];last=None;ate=0;linger=0;peak=0
      for advance in [1,3,6,14,30,50,100,200]:
        images=[];states=[]
        for page in pages:
          page.evaluate('n=>advanceFrames(n)',advance)
          states.append(page.evaluate('world.pondState()'))
          images.append(Image.open(io.BytesIO(page.screenshot())).convert('RGB'))
          assert page.evaluate("document.querySelectorAll('canvas').length")==1
        assert states[0]==states[1],states
        delta=ImageChops.difference(*images)
        worst=max(hi for lo,hi in delta.getextrema())
        peak=max(peak,worst)
        frames.append({'advance':advance,'maxRGBDelta':worst,'state':states[0]})
      final=frames[-1]['state']
      assert sum(final['bites'])>0,final
      assert final['feeds']==1 and not final['pellets']
      row={'viewport':[w,h,dpr],'point':point,'peak':peak,'frames':frames,'errors':errors}
      report.append(row);out.write_text(json.dumps(report,indent=2)+'\n')
      assert not errors,errors
      assert peak<=5,row
      print(w,h,'trusted feed, bites',final['bites'],'dirty vs full peak',peak,flush=True)
      for page in pages:page.close()
    b.close()
finally:
 s.shutdown();s.server_close()
