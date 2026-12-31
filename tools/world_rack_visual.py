"""Separate untimed rack runtime visual/input gate on immutable stages.
Never mixes screenshot/manual RAF with performance timing. No release claim.
"""
import base64,io,json,math,tempfile
from pathlib import Path
from datetime import datetime,timezone
from functools import reduce
from PIL import Image,ImageChops,ImageDraw
from playwright.sync_api import sync_playwright
from world_manual_raf import first_manual_frame
MANUAL="""let cb,stamp,seed=123456789;Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
localStorage.setItem('personalRealm.loungeTvPower','off');localStorage.setItem('personalrealm.workshop-print.v1',JSON.stringify({index:0,start:Date.now()-1000}));
window.requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';
// All separate pages start RAF on the same modulo-200 boundary, preserving
// exact 66.667ms native rack phase while still forcing initial .12s clamp.
window.advanceFrames=n=>{stamp??=Math.ceil((performance.now()+1000)/200)*200;for(let i=0;i<n;i++){cb(stamp);stamp+=16;}};"""
DATE=datetime(2026,12,29,1,tzinfo=timezone.utc)
def cap(q):return Image.open(io.BytesIO(base64.b64decode(q.locator('canvas').evaluate("c=>c.toDataURL('image/png').split(',')[1]")))).convert('RGB')
def metric(a,b):
 v=reduce(ImageChops.lighter,ImageChops.difference(a,b).split())
 return v,{'peak':v.getextrema()[1],'over5':sum(v.histogram()[6:]),'bbox':v.point(lambda n:255 if n>5 else 0).getbbox()}
def geometry(v):
 w,h,d=v;u=min((w-2*min(26,max(8,w*.012)))/1344,h/862);return u,(w-1344*u)/2,(h-756*u)/2
def xy(v,x,y):
 u,l,t=geometry(v);return l+x*u,t+y*u
def allowed_mask(im,v,support):
 w,h,_=v;u,l,t=geometry(v);sx,sy=im.width/w,im.height/h;m=Image.new('L',im.size);d=ImageDraw.Draw(m)
 for a,b,c,e in support:
  x,y=a/1.5-28,b/1.5-53;x2,y2=c/1.5-28,e/1.5-53
  d.rectangle((math.floor((l+x*u)*sx)-3,math.floor((t+y*u)*sy)-3,math.ceil((l+x2*u)*sx)+3,math.ceil((t+y2*u)*sy)+3),fill=255)
 return m
STATE="""()=>{const w=world,r=w.rackState?.();return {clock:w.time,frame:w.frames,depth:w.depth,locator:w.playerLocator,mask:w.depthOcclusion?.()?.groups??null,visible:w.playerLocator!=null,oneCanvas:document.querySelectorAll('canvas').length===1,
 rack:r?{pose:r.pose,serial:r.serial,paints:r.paints,scratchPixels:r.scratchPixels,reduced:r.reduced}:null}}"""
def run(urls,root,out):
 out.mkdir(parents=True,exist_ok=True);m=json.loads((root/'candidate/stage/test/world.json').read_text())
 proof=next(g for g in m['staticMerge']['groups'] if g['name']=='table-consolidated-2')['nativeServerRack']
 report={'pass':False,'releaseGatePass':False,'physicalDeviceVerified':False,'mailTransientOverlapQualified':False,'errors':[],'failures':[],'rows':[],'input':{}}
 def save():(out/'rack-visual.json').write_text(json.dumps(report,indent=2)+'\n')
 def check(ok,name):
  if not ok:report['failures'].append(name)
 def page(b,mode,v,full=False,manual=True):
  w,h,d=v;ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=d,reduced_motion='no-preference')
  ctx.route('https://**/*',lambda route:route.abort());q=ctx.new_page();q.clock.set_fixed_time(DATE)
  if manual:q.add_init_script(MANUAL)
  q.on('pageerror',lambda e:report['errors'].append(str(e)))
  q.goto(urls[mode]+('full&' if full else ''));q.bring_to_front()
  if manual:first_manual_frame(q)
  else:q.wait_for_selector('canvas[data-ready]',timeout=90000)
  assert not q.evaluate("document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches")
  return ctx,q
 with sync_playwright() as pw,tempfile.TemporaryDirectory() as td:
  b=pw.chromium.launch(channel='chrome',headless=False)
  try:
   for v in [(1536,791,2.5),(390,844,3)]:
    key='x'.join(map(str,v));arms={}
    for mode,full in [('baseline',True),('off',True),('candidate',False),('candidate',True)]:
     name=mode+('-full' if full else '-dirty');folder=Path(td)/key/name;folder.mkdir(parents=True)
     ctx,q=page(b,mode,v,full);states={}
     try:
      def step(label,n,move=None,click=None):
       if move:q.mouse.move(*xy(v,*move))
       if click:q.mouse.click(*xy(v,*click))
       if n:q.evaluate('n=>advanceFrames(n)',n)
       states[label]=q.evaluate(STATE);cap(q).save(folder/(label+'.png'))
      step('initial',0);step('idle',30)
      step('rack-behind',20,move=(760,585))
      step('rack-in-front',20,move=(760,665))
      step('rack-click',1,click=(760,600));step('rack-active',22)
      step('rack-slow-settled',190,move=(650,350))
      step('neighbor-dog',20,click=(899,634));step('move-away',40,move=(55,60))
      arms[name]=(folder,states)
     finally:ctx.close()
    c=arms['candidate-full'][1];d=arms['candidate-dirty'][1]
    for label in c:
     ims={k:Image.open(vv[0]/(label+'.png')).convert('RGB') for k,vv in arms.items()}
     _,off=metric(ims['baseline-full'],ims['off-full'])
     canddiff,cand=metric(ims['candidate-dirty'],ims['candidate-full'])
     ondiff,on=metric(ims['off-full'],ims['candidate-full'])
     mask=allowed_mask(ims['candidate-full'],v,proof['support'])
     outside=ImageChops.multiply(ondiff,ImageChops.invert(mask))
     ins=ImageChops.multiply(ondiff,mask)
     row={'viewport':v,'label':label,'sameControl':off,'fullDirty':cand,'outsideRackPeak':outside.getextrema()[1],'insideRackOver5':sum(ins.histogram()[6:]),'stateEqual':c[label]==d[label]}
     report['rows'].append(row);check(off['peak']<=5,key+' '+label+' same bundle off changed');check(cand['peak']<=5,key+' '+label+' strict full/dirty failed');check(row['outsideRackPeak']<=5,key+' '+label+' altered outside rack support');check(row['stateEqual'],key+' '+label+' full/dirty pose differs')
     if cand['peak']>5 or row['outsideRackPeak']>5:
      canddiff.save(out/(key+'-'+label+'-full-dirty.png'));outside.save(out/(key+'-'+label+'-outside.png'))
     for im in ims.values():im.close()
     save()
    check(c['initial']['rack']['pose']!=c['idle']['rack']['pose'],key+' rack idle motion absent')
    check(c['rack-click']['rack']['serial']>c['initial']['rack']['serial'],key+' trusted click missing')
    check(c['rack-active']['rack']['pose']['age']<2.6,key+' active envelope missing')
    check(c['rack-behind']['oneCanvas'] and c['rack-behind']['visible'],key+' player or single canvas missing')
    check('server-rack' in (c['rack-behind']['mask'] or []),key+' server rack avatar alpha group absent')
   # Actual native event input and animation pause behavior outside manual RAF.
   v=(1536,791,2.5);ctx,q=page(b,'candidate',v,manual=False)
   try:
    q.evaluate("window.__rackClicks=[];for(const k of ['pointerdown','click'])document.querySelector('canvas').addEventListener(k,e=>window.__rackClicks.push({type:k,trusted:e.isTrusted,button:e.button}))")
    state=lambda:q.evaluate('world.rackState()')
    before=state()['serial'];q.mouse.move(*xy(v,760,600));q.mouse.down();check(state()['serial']==before,'pointerdown activated rack')
    q.mouse.up();q.wait_for_function('n=>world.rackState().serial===n',arg=before+1,polling=50);before+=1
    q.evaluate("()=>document.querySelector('canvas').dispatchEvent(new MouseEvent('click',{bubbles:true,button:0}))")
    check(state()['serial']==before,'synthetic click activated rack')
    # A cancelled armed gesture cannot commit. Actual touch cancellation is
    # separately tested with CDP below; this checks the actual handler path.
    q.mouse.down();q.locator('canvas').dispatch_event('pointercancel');q.mouse.up();check(state()['serial']==before,'cancelled gesture committed')
    for x,y in [(715.2,541.2),(809,550),(809,605)]:q.mouse.click(*xy(v,x,y));check(state()['serial']==before,f'higher/transparent hit stole rack {x},{y}')
    q.mouse.click(*xy(v,760,600),button='right');q.keyboard.press('Escape');check(state()['serial']==before,'right click activated rack')
    q.mouse.click(*xy(v,740,650));q.wait_for_function('world.mailboxState().open',polling=50);check(state()['serial']==before,'mailbox overlap activated rack')
    q.keyboard.press('Escape');q.wait_for_function('!world.mailboxState().open',polling=50)
    q.mouse.click(*xy(v,731,635));check(state()['serial']==before,'unqualified transient mailbox overlap activated rack')
    report['input']['transientOverlapBlocked']=True
    q.wait_for_function('world.mailboxState().age>2.5',polling=50)
    q.mouse.click(*xy(v,731,635));q.wait_for_function('n=>world.rackState().serial===n',arg=before+1,polling=50);before+=1
    q.emulate_media(reduced_motion='reduce');q.wait_for_function('world.rackState().reduced',polling=50)
    x=state();q.wait_for_timeout(250);y=state();check(x['pose']==y['pose'] and x['paints']==y['paints'],'reduced rack keeps painting')
    q.mouse.click(*xy(v,760,600));check(state()['serial']==before,'reduced rack activated')
    q.emulate_media(reduced_motion='no-preference');q.wait_for_function('!world.rackState().reduced',polling=50);q.wait_for_timeout(150)
    z=state();check(0<z['pose']['time']-y['pose']['time']<.4,'resume rack jumped or stopped')
    report['input']['trustedClicks']=q.evaluate('window.__rackClicks');check(any(x['trusted'] and x['type']=='click' for x in report['input']['trustedClicks']),'trusted input missing')
    report['input']['before']=x;report['input']['reduced']=y;report['input']['resumed']=z
   finally:ctx.close()
   # Actual trusted touch cancellation, separate context.
   ctx=b.new_context(viewport={'width':1536,'height':791},device_scale_factor=2.5,reduced_motion='no-preference',has_touch=True)
   try:
    q=ctx.new_page();ctx.route('https://**/*',lambda route:route.abort());q.goto(urls['candidate']);q.wait_for_selector('canvas[data-ready]',timeout=90000)
    cdp=ctx.new_cdp_session(q);x,y=xy(v,760,600);before=q.evaluate('world.rackState().serial')
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1}]})
    cdp.send('Input.dispatchTouchEvent',{'type':'touchCancel','touchPoints':[]})
    q.wait_for_timeout(100);check(q.evaluate('world.rackState().serial')==before,'trusted touch cancel activated rack')
    report['input']['touchCancelTested']=True
   finally:ctx.close()
  except Exception as e:report['errors'].append(str(e))
  finally:b.close()
 report['pass']=not report['errors'] and not report['failures'];save();return report
