"""Measure conservative actual scene damage coverage, not hardware FPS.
Use trusted pointer actions and authored paint notifications to determine
whether a single dirty world canvas can reduce the compositor workload."""
import argparse,json,math,statistics,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from plan_static_bands import solve
from benchmark_scene import INIT, trusted_window, stats as frame_stats
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision'],info
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'instrumentedCoverageOnly':True,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite&canvas2d=scene&kitchenComposite=flat&debug=1'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome')
  result['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo').get('gpu',{})
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   for mode in (['native','dirty'] if shape=='windows' else ['dirty','native']):
    page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);errors=[];page.add_init_script('('+INIT+')()');page.on('pageerror',lambda e:errors.append(str(e)))
    try:
     page.goto(f'http://127.0.0.1:{server.server_port}/?{query}'+('&measure=bistro-dirty' if mode=='dirty' else ''),wait_until='domcontentloaded',timeout=120000)
     page.wait_for_function("n=>{const s=document.querySelector('#layered-stage');return s.dataset.sceneV2==='native-fallback'&&s.dataset.kitchenPresentation==='settled'&&document.querySelector('#arched-kitchen')?.bistroCompositeStats?.().members===n}",arg=19 if mode=='dirty' else 20,timeout=90000)
     k=page.locator('#arched-kitchen');before_stats=k.evaluate('k=>k.bistroCompositeStats()')
     s=page.locator('#layered-stage');r=s.bounding_box()
     point=lambda x,y:(r['x']+x*r['width']/1344,r['y']+y*r['height']/756)
     pacing=trusted_window(page,3000)
     pacing_stats=frame_stats(pacing['gaps'],pacing['elapsed'])
     s.evaluate("s=>s.worldDamageProbe.start()")
     page.wait_for_timeout(1600)
     s.evaluate("s=>s.worldDamageProbe.phase('moving')")
     for i in range(48):
      t=i/48*2*math.pi;page.mouse.move(*point(670+460*math.sin(t),430+150*math.sin(t*2)));page.wait_for_timeout(40)
     s.evaluate("s=>s.worldDamageProbe.phase('pond-feed')")
     before=s.evaluate("s=>Number(s.dataset.pondFeeds||0)")
     page.mouse.click(*point(298,574));page.wait_for_function("n=>Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)===n",arg=before+1)
     page.wait_for_timeout(1600)
     s.evaluate("s=>s.worldDamageProbe.phase('kitchen-pan')")
     pan=page.locator('[data-kitchen-part=hanging-pan-0]');rr=pan.bounding_box();page.mouse.click(rr['x']+rr['width']*.5,rr['y']+rr['height']*.67)
     page.wait_for_function("Math.abs(parseFloat(document.querySelector('[data-kitchen-part=hanging-pan-0]').style.rotate))>2",timeout=10000)
     page.wait_for_timeout(1600)
     data=s.evaluate("s=>s.worldDamageProbe.stop()")
     assert len(data['frames'])>=40 and not errors,(len(data['frames']),errors)
     stats=[]
     for phase in ('idle','moving','pond-feed','kitchen-pan'):
      for size in [16,32,64,128]:
       rows=[t for f in data['frames'] if f['phase']==phase for t in f['tiles'] if t['size']==size]
       if rows:
        ratios=sorted(x['ratio'] for x in rows)
        stats.append({'phase':phase,'tile':size,'count':len(rows),'meanArea':statistics.mean(ratios),'p95Area':ratios[min(len(ratios)-1,int(len(ratios)*.95))],'meanReplay':statistics.mean(x['replaySources'] for x in rows)})
     data.update(shape=shape,mode=mode,summaries=stats,errors=errors,unprofiledMoving=pacing_stats,trustedInput={k:pacing[k] for k in ('issued','delivered','untrusted')},beforeStats=before_stats,afterStats=k.evaluate('k=>k.bistroCompositeStats()'))
     # Only known fixed art is eligible in the strict bound. Observed
     # stability is reported separately and is not an ownership claim.
     known={'layered-house','layered-kitchen-foundation','layered-dome','legacy-backing','layered-dome-crown','layered-dome-harness','layered-deck-underside','layered-lounge-media-bay','layered-lounge-wii-console','layered-lounge-snes-console','layered-cherry-soil','layered-cherry-soil-apron','layered-pond-bank-weathering','layered-study-rug','layered-garden-carpet','layered-garden-table','layered-lab-lining','layered-lab-mat','layered-lab-shadow','layered-lab-drawers','layered-lab-bin','layered-lab-planter','layered-gallery-print','layered-desk-keyboard-left','layered-portrait','layered-lounge-books','layered-lab-shelf','layered-spillway','layered-water-body','layered-tree-roots','layered-stair-rail-left','layered-stair-rail-right','layered-rug','layered-workstation','layered-desk-monitors'}
     changed={t['id'] for t in data['sourceTotals'] if t['paints']}
     plans={}
     for scope in ('known-fixed','observed-stable'):
      rows=[]
      for item in data['inventory']:
       if not item['everVisible']:continue
       fixed=item['visible'] and item['id'] not in changed and not item['animation'] and item['axis'] and (scope=='observed-stable' or item['id'] in known)
       rows.append(dict(uid=item['uid'],id=item['id'],order=item['order'],rect=item['envelope'],fixed=fixed))
      rows+=data['barriers']
      rows.sort(key=lambda r:r['order'])
      plans[scope]=solve(rows)
     data['staticBandPlans']=plans
     assert any(r['id']=='legacy-backing' and r['registered'] for r in data['inventory']),data['inventory']
     result['samples'].append(data);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n')
     print(shape,mode,'bands',[(k,p['fixed'],p['plates'],p['netSurfaceSavings']) for k,p in plans.items()]);print(shape,mode,'visible',data['visible'],'damage',[(x['phase'],x['tile'],round(x['meanArea'],3),round(x['meanReplay'],1)) for x in stats if x['tile']==32],flush=True)
    finally:page.close()
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==4
