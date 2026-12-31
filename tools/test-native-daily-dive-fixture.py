#!/usr/bin/env python3
"""Trusted original Daily Dive UI over native GPU static plates; correctness and RAF observations only."""
import argparse,functools,hashlib,http.server,json,pathlib,threading,re
from playwright.sync_api import sync_playwright,expect

URLS=['https://krillion.io/','https://worldle.teuteuf.fr/','https://globle-game.com/','https://ninjigalaxy.github.io/mario-heardle/']
def need(ok,msg):
 if not ok:raise AssertionError(msg)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def metric(values):
 v=sorted(x for x in values if x is not None)
 return {'samples':len(v),**{k:v[min(len(v)-1,round(f*(len(v)-1)))] if v else None for k,f in [('p50',.5),('p95',.95),('p99',.99),('worst',1)]}}
def run(root,out,correctness):
 out.mkdir(parents=True,exist_ok=False)
 stage=json.loads((root/'daily-dive-provenance.json').read_text())
 manifest=(root/'daily-dive-stage.sha256').read_bytes()
 need(hashlib.sha256(manifest).hexdigest()==stage['manifest'],'stage manifest hash')
 entries=dict((p,h) for h,p in (l.split('  ',1) for l in manifest.decode().splitlines()))
 need(len(entries)==85 and set(entries)=={p.relative_to(root).as_posix() for p in (root/'stage').rglob('*') if p.is_file()},'stage inventory')
 for p,h in entries.items():need(hashlib.sha256((root/p).read_bytes()).hexdigest()==h,'stage byte hash '+p)
 proof={'stage':stage,'fixtureOnly':True,'correctnessOnly':correctness,'physicalPerformanceVerified':False,'presentationTimingVerified':False,'releaseGatePass':False,'completed':False,'pass':False,'rows':[],'errors':[]}
 def save(): (out/'daily-dive-proof.json').write_text(json.dumps(proof,indent=2)+'\n')
 save()
 # Nested GitHub Pages path without source copy or external requests.
 class Handler(Quiet):
  def translate_path(self,path):
   need(path.split('?')[0].startswith('/Site/'),'unexpected route')
   return super().translate_path(path.removeprefix('/Site'))
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(root/'stage')))
 threading.Thread(target=server.serve_forever,daemon=True).start()
 base=f'http://127.0.0.1:{server.server_port}'
 try:
  with sync_playwright() as p:
   args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'] if correctness else []
   browser=p.chromium.launch(channel='chrome',args=args)
   for w,h,dpr,touch,reduce in [(1536,791,2.5,False,False),(709,775,2,False,False),(390,844,2,True,True)]:
    row={'viewport':[w,h,dpr],'touch':touch,'reduced':reduce,'checkpoints':[],'errors':[],'badResponses':[]}
    proof['rows'].append(row);save()
    context=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr,has_touch=touch,is_mobile=touch,reduced_motion='reduce' if reduce else 'no-preference')
    context.route('https://**/*',lambda route:route.abort())
    page=context.new_page()
    page.on('pageerror',lambda e:row['errors'].append(str(e)))
    page.on('response',lambda r:row['badResponses'].append([r.url,r.status]) if r.url.startswith(base) and r.status>=400 else None)
    page.goto(base+'/Site/test/daily-dive-native-fixture.html?fixture=1'+('&correctnessOnly=1' if correctness else ''))
    page.wait_for_function('window.__diveFixture?.ready===true')
    row['witness']=page.evaluate('__diveFixture.witness')
    need(correctness or row['witness']['physicalCandidate'],'physical hardware gate')
    host=page.locator('#daily-deep-dive');trigger=host.locator('.trigger');menu=host.locator('dialog');guide=menu.locator('.dive-guide');links=menu.locator('a.game')
    def snap():return page.evaluate('__diveFixture.snapshot()')
    def checkpoint(name,screen=True):
     s=snap();need(not s['error'],'Native loop error '+str(s['error']));row['checkpoints'].append({'name':name,**s})
     if screen:page.screenshot(path=str(out/f'{w}-{name}.png'))
     save();return s
    def center():
     b=trigger.bounding_box();return (b['x']+b['width']/2,b['y']+b['height']/2)
    def open_now():
     x,y=center()
     if touch:page.touchscreen.tap(x,y)
     else:page.mouse.move(w-5,5);page.mouse.move(x,y)
     expect(menu).to_be_visible()
    def closed():
     expect(menu).to_be_hidden();expect(trigger).to_have_attribute('aria-expanded','false')
     page.wait_for_function('__diveFixture.snapshot().state.owner===null')
    need(page.evaluate("document.querySelectorAll('canvas').length===1&&!document.querySelector('#layered-stage')"),'one native canvas, no legacy scene')
    expect(trigger).to_be_visible();x,y=center()
    s=checkpoint('initial');need(not s['readyCursor'] and s['triggerCursor']!='none','pre-avatar native cursor fallback')
    if not touch:
     page.mouse.move(x,y);page.mouse.move(w-5,5);page.wait_for_timeout(180)
     need(not menu.evaluate('m=>m.open'),'passing trigger opened modal')
     page.mouse.move(x,y);expect(menu).to_be_visible()
     expect(guide).to_be_visible()
     s=checkpoint('early-open');need(s['state']['guideOwnsAvatar'] and not s['readyCursor'] and s['guideVisible'] and s['menuCursor']=='none' and s['backdropCursor']=='none','guide handoff without scene avatar')
     need(abs(s['guideTip'][0]-x)<1.1 and abs(s['guideTip'][1]-y)<1.1,'source guide tip registration')
     need(s['spray']>0,'original scene spray absent')
     page.keyboard.press('Escape');closed()
     s=checkpoint('early-close');need(not s['readyCursor'] and not s['realmMouse'] and s['triggerCursor']!='none','native cursor fallback after close')
     page.evaluate('__diveFixture.allowAvatar(true)')
     page.mouse.move(w-5,5);page.mouse.move(x,y)
     page.wait_for_function('__diveFixture.snapshot().readyCursor===true')
     need(snap()['triggerCursor']=='none','GPU avatar suppresses native pointer only once drawn')
     expect(menu).to_be_visible()
    else:open_now()
    expect(links).to_have_count(4);need(links.evaluate_all('a=>a.map(e=>e.href)')==URLS,'original links')
    need(links.evaluate_all("a=>a.every(e=>e.target==='_blank'&&e.rel.includes('noopener'))"),'link tab safety')
    page.wait_for_function("()=>[...document.querySelector('#daily-deep-dive').shadowRoot.querySelectorAll('.glyph img')].every(i=>i.complete&&i.naturalWidth>0)")
    page.wait_for_function('__diveFixture.snapshot().settled===true')
    s=checkpoint('settled');need(s['state']['owner']=='dailyDive','native modal arbiter')
    # Modal blocks both real world events and a deliberate programmatic mailbox
    # contention probe (not represented as trusted input).
    page.evaluate("document.querySelector('button[aria-label=\"Open mailbox\"]').click()")
    need(snap()['state']['owner']=='dailyDive','competing mailbox opened')
    if not touch:
     choice=links.nth(1);choice.hover();expect(choice).to_have_class(re.compile('is-pointed'));expect(guide).to_be_visible()
     page.wait_for_function("()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('.dive-guide').hasAttribute('data-idle')")
     checkpoint('guide-idle')
     # Locator.hover waits for moving tile geometry to stabilize; that can
     # exceed the authored 240ms exit grace on software rendering. Use the
     # already-hovered tile's actual rectangle and immediate trusted mouse input.
     b=choice.bounding_box();need(b is not None,'missing current tile bounds')
     tx,ty=b['x']+b['width']/2,b['y']+b['height']/2
     page.evaluate("""()=>{const m=document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog');
     window.__reentryTrace=[];m.addEventListener('pointermove',e=>window.__reentryTrace.push({x:e.clientX,y:e.clientY,trusted:e.isTrusted,timeStamp:e.timeStamp,received:performance.now(),open:m.open,receding:m.classList.contains('receding')}),{capture:true});}""")
     page.mouse.move(w-5,5);page.wait_for_timeout(100);page.mouse.move(tx,ty)
     row['reentryTrace']=page.evaluate('window.__reentryTrace');save()
     t=row['reentryTrace'];need(len(t)>=2,'missing actual exit/return input witness')
     a,b=t[-2:];need(a['trusted'] and b['trusted'] and abs(a['x']-(w-5))<1.1 and abs(a['y']-5)<1.1 and abs(b['x']-tx)<1.1 and abs(b['y']-ty)<1.1,'wrong trusted coordinates')
     row['reentryIntervalMs']=b['received']-a['received'];save()
     need(0<row['reentryIntervalMs']<240 and a['open'] and b['open'] and not a['receding'] and not b['receding'],'actual reentry failed authored 240ms grace')
     page.wait_for_timeout(260);need(snap()['menuOpen'] and not snap()['receding'],'reentry failed to cancel grace')
     page.mouse.move(w-5,5)
     page.wait_for_function('__diveFixture.snapshot().receding && __diveFixture.snapshot().titleReceding')
     # Real transitions: both opacity/translate start together under the same
     # source CSS variables, with modal still semantically open.
     t=page.evaluate("""()=>{const s=document.querySelector('#daily-deep-dive').shadowRoot,m=s.querySelector('dialog'),p=m.querySelector('.dive-panel'),t=s.querySelector('.trigger span');return [p,t].map(e=>({dur:getComputedStyle(e).transitionDuration,opacity:getComputedStyle(e).opacity,animations:e.getAnimations().map(a=>({name:a.transitionProperty,time:a.currentTime}))}));}""")
     need(all('0.22s' in r['dur'] for r in t),'original common recede duration')
     clocks=[[a['time'] for a in r['animations'] if a['name']=='opacity' and a['time'] is not None] for r in t]
     need(all(clocks) and abs(clocks[0][0]-clocks[1][0])<=20,'menu/title opacity transition start divergence')
     row['recedeTransitions']=t;checkpoint('receding',False);closed();checkpoint('closed')
     # Test exact source responsive geometry while modal open.
     open_now();page.wait_for_function('__diveFixture.snapshot().settled')
     page.set_viewport_size({'width':w-33,'height':h-25})
     page.wait_for_timeout(120)
     b=menu.bounding_box();need(b['x']>=-1 and b['y']>=-1 and b['x']+b['width']<=w-32 and b['y']+b['height']<=h-24,'responsive modal outside viewport')
     need(menu.evaluate("m=>!['auto','scroll'].includes(getComputedStyle(m).overflowY)&&!['auto','scroll'].includes(getComputedStyle(m).overflowX)"),'modal scrollbar regression')
     checkpoint('resized')
     page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(120)
     choice=links.nth(0)
     with context.expect_page() as pop:choice.click()
     pop.value.close();closed();checkpoint('link-reset')
     # Real keyboard focus triggers mailbox, then intentionally probe blocked
     # Daily Dive click. Real Escape closes native mailbox.
     mail=page.locator('button[aria-label="Open mailbox"]');mail.focus();page.keyboard.press('Enter')
     page.wait_for_function('__diveFixture.snapshot().state.owner==="mailbox"')
     trigger.evaluate('e=>e.click()');need(snap()['state']['owner']=='mailbox','competing Dive opened')
     page.keyboard.press('Escape');page.wait_for_function('__diveFixture.snapshot().state.owner===null');checkpoint('mailbox-exit')
     open_now();expect(menu).to_be_visible();page.keyboard.press('Escape');closed();checkpoint('fresh-open-reset')
    else:
     need(s['spray']==0,'reduced motion created spray');need(s['menuCursor']!='none','touch native fallback')
     page.keyboard.press('Escape');closed();checkpoint('touch-close')
    samples=page.evaluate('__diveFixture.samples()');row['events']=page.evaluate('__diveFixture.events()')
    need(len(samples)>10 and all(b['serial']==a['serial']+1 and b['ms']>=a['ms'] for a,b in zip(samples,samples[1:])),'single RAF serial continuity')
    need(all(not f['avatar'] for f in samples if f['owner']),'scene avatar drawn during modal guide ownership')
    # Callback timestamps and elapsed CPU submit work, never compositor presentation.
    row['rafObservations']={k:{'gapMs':metric([s['gap'] for s in samples if s['owner']==v]),'localWorkMs':metric([s['work'] for s in samples if s['owner']==v])} for k,v in [('scene',None),('dive','dailyDive'),('mail','mailbox')]}
    row['frameSamples']=samples
    row['disposed']=page.evaluate('__diveFixture.dispose()')
    need(row['disposed']['closed'] and row['disposed']['allocatedPixels']==0,'native disposal')
    need(not row['errors'] and not row['badResponses'],'browser or asset errors')
    context.close();save()
   browser.close()
  proof['completed']=proof['pass']=True
 except Exception as e:
  proof['errors'].append(repr(e));raise
 finally:
  save();server.shutdown();server.server_close()
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--root',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);p.add_argument('--correctness-only',action='store_true');a=p.parse_args();run(a.root.resolve(),a.out.resolve(),a.correctness_only)
