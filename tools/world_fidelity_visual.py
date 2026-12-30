"""Untimed actual Chrome/manual RAF fidelity and separate native UI smoke."""
import base64,io,json,math,tempfile
from pathlib import Path
from datetime import datetime,timezone
from functools import reduce
from PIL import Image,ImageChops,ImageFilter
from playwright.sync_api import sync_playwright,expect
from world_manual_raf import first_manual_frame
W,H,DPR=1536,791,2.5
U=min((W-2*min(26,max(8,W*.012)))/1344,H/862)
L,T=(W-1344*U)/2,(H-756*U)/2
DATE=datetime(2026,12,29,1,tzinfo=timezone.utc)
MANUAL="""let cb,stamp,seed=123456789;Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
localStorage.setItem('personalRealm.loungeTvPower','off');localStorage.setItem('personalrealm.workshop-print.v1',JSON.stringify({index:0,start:Date.now()-1000}));
window.requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';
window.advanceFrames=n=>{stamp??=Math.ceil(performance.now())+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=16;}};"""
STATE="""()=>{const w=world,m=w.monitorState?.(),r=w.rocketState?.(),d=w.puppyState?.();return {time:w.time,frames:w.frames,moves:w.moves,heading:w.heading,drive:w.drive,depth:w.depth,locator:w.playerLocator,mask:(()=>{const m=w.depthOcclusion?.();return m?{groups:m.groups,railIds:m.railIds,maskedPixels:m.maskedPixels}:null})(),wii:w.wiiState?.(),mug:w.mugState?.(),journal:w.journal,shelves:w.shelves,monitor:m?{activation:m.activation,revision:m.revision,still:m.still,surfaces:m.surfaces}:null,rocket:r?{time:r.time,changed:r.changed,damage:r.damage}:null,dog:d?{pose:d.pose,serial:d.serial,key:d.key,at:d.at,damage:d.damage}:null,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,oneCanvas:document.querySelectorAll('canvas').length===1}}"""
MASK="""()=>{const c=document.createElement('canvas'),src=document.querySelector('canvas');
 c.width=src.width;c.height=src.height;const g=c.getContext('2d');
 const u=Math.min((innerWidth-2*Math.min(26,Math.max(8,innerWidth*.012)))/1344,innerHeight/862);
 const l=(innerWidth-1344*u)/2,tp=(innerHeight-756*u)/2,sx=c.width/innerWidth,sy=c.height/innerHeight;
 g.setTransform(sx*u,0,0,sy*u,sx*l,sy*tp);g.translate(542,240);g.scale(97/120,106/130);g.translate(-94,-217);
 g.fillStyle='white';for(const shape of ['M109 266L115 263 115 258 137 252Q142 251 147 257Q148 252 153 252L170 248 175 249 199 269 203 277 204 281 169 290 141 297 138 295Z','M109 271L171 254 206 280 206 289 199 291 205 323 201 325 198 317 145 330 145 337 140 338 137 313 119 307 116 329 111 330 113 300 110 287 104 281Z M119 288L135 300 136 311 119 307Z M147 327L195 316 195 313 146 324Z M145 302L194 291 194 300 175 298 146 308Z'])g.fill(new Path2D(shape),'evenodd');
 return c.toDataURL('image/png').split(',')[1]}"""
def point(x,y):return L+x*U,T+y*U
def cap(q):return Image.open(io.BytesIO(base64.b64decode(q.locator('canvas').evaluate("c=>c.toDataURL('image/png').split(',')[1]")))).convert('RGB')
def delta(a,b):return reduce(ImageChops.lighter,ImageChops.difference(a,b).split())
def metric(x):return {'peak':x.getextrema()[1],'over5':sum(x.histogram()[6:]),'boundsOver5':x.point(lambda n:255 if n>5 else 0).getbbox()}
def roi(im,r):
 x,y,w,h=r;sx,sy=im.width/W,im.height/H
 return (max(0,math.floor((L+x*U)*sx)-3),max(0,math.floor((T+y*U)*sy)-3),min(im.width,math.ceil((L+(x+w)*U)*sx)+3),min(im.height,math.ceil((T+(y+h)*U)*sy)+3))
def page(browser,url,errors,manual=True,reference=False):
 ctx=browser.new_context(viewport={'width':W,'height':H},device_scale_factor=DPR,reduced_motion='no-preference',accept_downloads=True)
 q=ctx.new_page();q.clock.set_fixed_time(DATE)
 if manual:q.add_init_script(MANUAL)
 if reference:q.add_init_script("""const old=CanvasRenderingContext2D.prototype.drawImage;CanvasRenderingContext2D.prototype.drawImage=function(img,...args){if(img instanceof HTMLImageElement&&img.src.endsWith('/shelf-atlas.png'))return;return old.call(this,img,...args)};""")
 q.on('pageerror',lambda e:errors.append(str(e)));ctx.route('https://**/*',lambda route:route.abort())
 q.goto(url);q.bring_to_front()
 if manual:first_manual_frame(q)
 else:q.wait_for_selector('canvas[data-ready]',timeout=90000)
 assert not q.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches") and not q.evaluate('document.hidden')
 return ctx,q
def run(urls,root,out):
 out.mkdir(parents=True,exist_ok=True);points=json.loads((root/'points.json').read_text());p=json.loads((root/'provenance.json').read_text())
 m=json.loads((root/'candidate/stage/test/world.json').read_text())
 report={'physicalDeviceVerified':False,'releaseGatePass':False,'rows':[],'features':{},'ui':{},'errors':[],'failures':[]}
 def save(): (out/'report.json').write_text(json.dumps(report,indent=2)+'\n')
 def gate(ok,name):
  if not ok:report['failures'].append(name)
 def with_context(browser,mode,full,folder):
  ctx,q=page(browser,urls[mode]+('full' if full else ''),report['errors'])
  states={}
  def step(label,n=1,move=None,click=None,css_move=None):
   if move:q.mouse.move(*point(*move))
   if click:q.mouse.click(*point(*click))
   if css_move:q.mouse.move(*css_move)
   if n:q.evaluate('n=>advanceFrames(n)',n)
   states[label]=q.evaluate(STATE);cap(q).save(folder/(label+'.png'))
  try:
   step('initial',0);step('idle',30)
   step('wheel',1,move=(650,350));step('roll',8,move=(680,350))
   step('sofa-depth',20,move=(500,380));step('sky',18,move=(1300,170))
   step('wii-approach',1,click=points['console'])
   x,y=point(*points['console']);step('wii-jitter',15,css_move=(x-17,y))
   step('wii-bowling',150);step('wii-depart',3,move=(650,350))
   step('journal-start',3,click=(590,285));step('journal-mid',50);step('journal-complete',65)
   step('shelf-down-live',15,click=(560,232));step('shelf-down',150)
   step('shelf-restore-live',20,click=(605,227));step('shelf-restored',150)
   step('monitor-click',12,click=(997,328));step('monitor-later',30)
   step('dog-click',18,click=(899,634));step('dog-settled',100,move=(55,60))
   step('mug-approach',3,click=(464,448));x,y=point(464,448)
   step('mug-hold',55,css_move=(x+2,y+1));step('mug-finished',75)
  finally:ctx.close()
  return states
 with sync_playwright() as pw,tempfile.TemporaryDirectory() as td:
  b=pw.chromium.launch(channel='chrome',headless=False)
  try:
   tmp=Path(td);arms={}
   for mode in ('baseline','candidate'):
    for full in (False,True):
     name=mode+('-full' if full else '-dirty');path=tmp/name;path.mkdir()
     try:arms[name]=with_context(b,mode,full,path)
     except Exception as e:report['errors'].append(f'{name}: {e}');save()
   if len(arms)==4:
    # Compare states within each unchanged workload, not between different
    # feature sets. Preserve full-frame strict failures and exact coordinates.
    labels=list(arms['candidate-full'])
    for label in labels:
     ims={k:Image.open(tmp/k/(label+'.png')).convert('RGB') for k in arms}
     a=delta(ims['baseline-dirty'],ims['baseline-full']);c=delta(ims['candidate-dirty'],ims['candidate-full'])
     row={'label':label,'baseline':metric(a),'candidate':metric(c),'sameOver5Mask':a.point(lambda n:255 if n>5 else 0).tobytes()==c.point(lambda n:255 if n>5 else 0).tobytes()}
     gate(arms['candidate-full'][label]==arms['candidate-dirty'][label],label+' candidate full/dirty state differs')
     gate(arms['baseline-full'][label]==arms['baseline-dirty'][label],label+' baseline full/dirty state differs')
     gate(row['candidate']['peak']<=5,label+' strict candidate full/dirty >5')
     if row['candidate']['peak']>5:
      c.save(out/(label+'-candidate-diff.png'));a.save(out/(label+'-baseline-diff.png'))
     report['rows'].append(row);save()
     for im in ims.values():im.close()
    c=arms['candidate-full'];f=report['features']
    def feature(name,fn):
     try:f[name]=bool(fn())
     except Exception as e:
      f[name]=False;report['errors'].append(name+' evidence missing: '+str(e))
    feature('wheels',lambda: c['wheel']['drive']['contact']=='upper' and c['wheel']['drive']['extension']>.95 and c['wheel']['drive']['wheel']['frame']!=c['roll']['drive']['wheel']['frame'])
    feature('depth',lambda: c['sofa-depth']['depth']=='sofa' and c['sofa-depth']['drive']['blocked'] and c['sky']['drive']['shadow'] is None)
    feature('wii',lambda: c['wii-approach']['wii']['state']['phase']=='approach' and c['wii-jitter']['wii']['state'] is not None and c['wii-bowling']['wii']['state']['phase']=='bowling' and c['wii-depart']['wii']['state'] is None)
    feature('journal',lambda: c['journal-start']['journal']['age']<.1 and c['journal-mid']['journal']['active'] and all(c['shelf-down']['shelves']['down']) and not any(c['shelf-restored']['shelves']['down']))
    feature('monitor',lambda: c['monitor-click']['monitor']['activation']>c['initial']['monitor']['activation'] and c['monitor-later']['monitor']['revision']>c['monitor-click']['monitor']['revision'])
    feature('rocket',lambda: c['initial']['rocket']['time']!=c['idle']['rocket']['time'])
    feature('dog',lambda: c['dog-click']['dog']['serial']>c['initial']['dog']['serial'] and c['dog-click']['dog']['pose']['hop']>0 and c['dog-settled']['dog']['pose']['hop']==0)
    feature('mug',lambda: c['mug-hold']['mug']['holding'] and c['mug-hold']['mug']['contact']>.9 and c['mug-finished']['mug'] is None)
    feature('normalMotionOneCanvas',lambda: all(not x['reduced'] and x['oneCanvas'] for x in c.values()))
    # Exact authored ownership witness: suppressed shelf atlas at same pose.
    ctx,q=page(b,urls['candidate']+'full',report['errors'],reference=True)
    ref=cap(q);mask=Image.open(io.BytesIO(base64.b64decode(q.evaluate(MASK)))).convert('RGBA').getchannel('A').point(lambda v:255 if v==255 else 0).filter(ImageFilter.MinFilter(5))
    ctx.close()
    old=Image.open(tmp/'baseline-full/initial.png').convert('RGB');new=Image.open(tmp/'candidate-full/initial.png').convert('RGB')
    allowed=Image.new("L",new.size,0)
    for r in ([542,240,97,106],[546,216.1875,39.984375,100.796875],[585.25,207.328125,39.984375,100.796875],[907,301,177,66],m['rocketMotion']['box'],m['puppyMotion']['box']):
     allowed.paste(255,roi(new,r))
    outside=metric(ImageChops.multiply(delta(old,new),ImageChops.invert(allowed)))
    f['initialOutsideAuthoredRegions']=outside
    gate(outside['peak']<=5,'initial full baseline/candidate changed outside authored motion supports')
    oldCore=metric(ImageChops.multiply(delta(old,ref),mask));newCore=metric(ImageChops.multiply(delta(new,ref),mask))
    f['journalOwnership']={'old':oldCore,'new':newCore,'pass':oldCore['over5']>100 and newCore['over5']==0}
    # Check temporal pixel change in the original monitor, rocket and dog ROIs.
    idle=Image.open(tmp/'candidate-full/idle.png').convert('RGB');dog=Image.open(tmp/'candidate-full/dog-click.png').convert('RGB')
    rois={'journal':[542,240,97,106],'monitor':[907,301,177,66],'rocket':m['rocketMotion']['box'],'dog':m['puppyMotion']['box']}
    for name,r in rois.items():
     src=dog if name=='dog' else idle
     if name=='journal':src=new
     rect=roi(new,r);new.crop(rect).save(out/f'{name}-initial.png');src.crop(rect).save(out/f'{name}-motion.png')
     if name!='journal':
      v=metric(delta(new.crop(rect),src.crop(rect)));f[name+'Pixels']=v;gate(v['over5']>20,name+' missing visible temporal change')
    for key,value in f.items():
     if isinstance(value,bool):gate(value,'feature '+key)
    gate(f['journalOwnership']['pass'],'journal ownership regression')
    save()
   # Native actual UI, no manual RAF, built-in export via real download.
   for mode in ('baseline','candidate'):
    try:
     ctx,q=page(b,urls[mode]+'measure=1',report['errors'],manual=False)
     try:
      dialog=q.get_by_role('dialog');q.mouse.click(*point(*points['mailbox']));expect(dialog).to_be_visible()
      q.get_by_role('button',name='Close mailbox').click();expect(dialog).not_to_be_visible()
      q.mouse.click(*point(*points['mailbox']));expect(dialog).to_be_visible()
      q.get_by_role('button',name='Close mailbox').click();expect(dialog).not_to_be_visible()
      host=q.locator('#daily-deep-dive');trigger=host.locator('.trigger');menu=host.locator('dialog');t=trigger.bounding_box()
      q.mouse.move(t['x']+t['width']/2,t['y']+t['height']/2);expect(menu).to_be_visible()
      expect(menu.locator('a.game')).to_have_count(4);expect(menu.locator('.dive-guide')).to_be_visible()
      assert q.evaluate('world.menuOpen===true')
      q.mouse.move(W-5,5);expect(menu).not_to_be_visible();assert q.evaluate('world.menuOpen===false')
      q.locator('#realm-performance summary').click()
      q.get_by_role('button',name='Pause',exact=True).click()
      with q.expect_download() as download:q.get_by_role('button',name='Download JSON',exact=True).click()
      target=out/(mode+'-profile.json');download.value.save_as(target)
      raw=json.loads(target.read_text());assert raw['context']['build']==p[mode+'Build']
      report['ui'][mode]={'pass':True,'profileSchema':raw['schema'],'contextBuild':raw['context']['build']}
     finally:ctx.close()
    except Exception as e:report['ui'][mode]={'pass':False,'error':str(e)};report['failures'].append(mode+' actual native UI/export')
    save()
  finally:b.close()
 report['pass']=not report['errors'] and not report['failures'] and len(report['rows'])==24 and len(report['ui'])==2
 # Count exactly the above sampled poses, don't silently treat missing rows as pass.
 if len(report['rows'])!=24:report['failures'].append('incomplete fidelity snapshots')
 report['pass']=not report['errors'] and not report['failures']
 save();return report['pass']
