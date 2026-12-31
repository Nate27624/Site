"""Separate untimed actual browser source/scene/portal interaction witnesses."""
import base64,hashlib,io,json,math
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
from world_manual_raf import first_manual_frame
from world_fidelity_visual import cap,delta,metric
DATE=datetime(2026,12,29,1,tzinfo=timezone.utc)
SEED="""let seed=123456789;Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);localStorage.setItem('personalRealm.loungeTvPower','off');localStorage.setItem('personalrealm.workshop-print.v1',JSON.stringify({index:0,start:Date.now()-1000}));"""
MANUAL=SEED+"""let cb,stamp=1000;Object.defineProperty(performance,'now',{configurable:true,value:()=>stamp});window.requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';window.advanceFrames=n=>{for(let i=0;i<n;i++){cb(stamp);stamp+=16;}};"""
CAPTURE="""(()=>{const old=CanvasRenderingContext2D.prototype.drawImage;window.__portalSrc={};CanvasRenderingContext2D.prototype.drawImage=function(im,...args){
 if(im instanceof HTMLCanvasElement){if(im.width===185&&im.height===300&&args.length===8&&args[0]===36&&args[1]===44&&args[2]===111&&args[3]===239)window.__portalSrc.vortex=im;
 if(im.width===184&&im.height===225&&args.length===4&&args[0]===365&&args[1]===151)window.__portalSrc.threshold=im;}
 return old.call(this,im,...args);};})()"""
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def orig(ref,path,pin):
 b=(ref/path).read_bytes();assert blob(b)==pin,path;return b.decode()
def between(s,a,b):
 assert s.count(a)==1 and s.index(b,s.index(a))>=0
 return s.split(a,1)[1].split(b,1)[0]
def fn(s,name):
 a=s.index("function "+name+"(");tail=s[a:]
 if name in {'contact','halo'}:return tail.split('\n',1)[0]
 return tail[:tail.index('\n}')+2]
def native_oracle(ref):
 e=orig(ref,'src/engine/render/layered-editor.js','026d8ddc35af94324ebc57cd076800758bcdc34f')
 k=orig(ref,'src/rooms/kitchen/kitchen-legacy-motion.js','9a31beb0bab44c176ac590556517e276ac245ffe')
 r=orig(ref,'src/engine/render/radial-light.js','208198b090880126eabc3a7875cc0265cf3a9c33')
 light=orig(ref,'src/rooms/kitchen/legacy-light-motion.js','43aa38965fbbca15d705b17cda31288f690259b9')
 native_context=orig(ref,'src/engine/render/paint-room-visual.js','4d9ac44540e3cc322e86f9d9115c568c5062f71b')
 assert "paintKitchenGlow=paintRadialHalo" in light and "g.lineJoin='round';g.lineCap='round'" in native_context
 rad=fn(r,'paintContactShadow')+'\n'+fn(r,'paintRadialHalo')
 threshold=between(e,"sprite('portal-return','Portal • threshold and reflected light',[365,151,184,225],t=>","\n});")+'}'
 helpers='\n'.join(fn(e,n) for n in ('path','ramp','halo','star','contact'))
 vortex=between(k,"layer('portal-vortex',828,315,185,300,(g,t,age)=>","\n },{dirtyRegion:portalDirtyRegion});")+'}'
 dot=between(k," function dot(g,x,y,r,color){","\n function fade(")
 opening=next(l.strip() for l in k.splitlines() if l.strip().startswith('const opening=new Path2D'))
 masonry=next(l.strip() for l in k.splitlines() if l.strip().startswith('const masonry=new Path2D'))
 # Source oracle omits ONLY immutable concept masonry from original callback,
 # because c75 retains that backing. Compare the actual owned vortex crop.
 return ("(()=>{const sourceThreshold=(()=>{let g,portalAt;const {sin,cos,PI}=Math;"+rad+helpers+"\nconst paint=t=>"+threshold+
 ";return(ctx,t,age)=>{g=ctx;portalAt=t-age;paint(t)}})();"+
 "const sourceVortex=(()=>{const tau=2*Math.PI,{sin,cos}=Math;"+rad+"\nconst glow=paintRadialHalo;function dot(g,x,y,r,color){"+dot+opening+masonry+
 "\nconst concept={naturalWidth:0};const paint=(g,t,age)=>"+vortex+";return(g,t,a)=>paint(g,t,()=>a)})();"+
 """window.portalNativeCompare=(t,age)=>{
 const create=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
 const th=create(184,225),vo=create(185,300),g=th.getContext('2d'),v=vo.getContext('2d');g.lineCap=g.lineJoin='round';sourceThreshold(g,t,age);
 v.setTransform(1,0,0,1,-828,-315);sourceVortex(v,t,age);
 const cmp=(name,actual,ref,box)=>{
  if(!actual)throw Error('Missing actual source '+name);
  const a=actual.getContext('2d').getImageData(...box).data,b=ref.getContext('2d').getImageData(...box).data;
  let peak=0,different=0,visible=0;for(let i=0;i<a.length;i+=4){let p=0;for(let j=0;j<4;j++)p=Math.max(p,Math.abs(a[i+j]-b[i+j]));if(p){different++;if(a[i+3]||b[i+3])visible++;peak=Math.max(peak,p);}}
  return {peak,different,visible};
 };
 window.__portalNativeRef={threshold:th,vortex:vo};const a=window.__portalSrc;return {threshold:cmp('threshold',a.threshold,th,[0,0,184,225]),vortex:cmp('vortex',a.vortex,vo,[36,44,111,239])};
 };})()""")
def project(w,h,x,y):
 u=min((w-2*min(26,max(8,w*.012)))/1344,h/862);return (w/2+(x-672)*u,h/2+(y-378)*u)
def roi(im,w,h,box):
 x,y,bw,bh=box;l,t=project(w,h,x,y);r,b=project(w,h,x+bw,y+bh)
 return (max(0,math.floor(l*im.width/w)-3),max(0,math.floor(t*im.height/h)-3),min(im.width,math.ceil(r*im.width/w)+3),min(im.height,math.ceil(b*im.height/h)+3))
def page(browser,url,errors,viewport,manual=False,reduced=False,source_capture=False):
 w,h,dpr=viewport
 ctx=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='reduce' if reduced else 'no-preference')
 q=ctx.new_page();q.clock.set_fixed_time(DATE);q.add_init_script(MANUAL if manual else SEED)
 if source_capture:q.add_init_script(CAPTURE)
 ctx.route('https://**/*',lambda route:route.abort());q.on('pageerror',lambda e:errors.append(str(e)))
 q.goto(url);q.bring_to_front()
 if manual:first_manual_frame(q)
 else:q.wait_for_selector('canvas[data-ready]',timeout=90000)
 assert not q.evaluate('document.hidden')
 assert q.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches")==reduced
 return ctx,q
STATE="""()=>{const w=world;return {time:w.time,frames:w.frames,moves:w.moves,depth:w.depth,drive:w.drive,portal:w.portalState?.()??null,oneCanvas:document.querySelectorAll('canvas').length===1}}"""
def run(urls,root,out,ref):
 out.mkdir();points=json.loads((root/'points.json').read_text());m=json.loads((root/'candidate/stage/test/world.json').read_text());n=m['portalMotion']
 # Constrain outside checks to exact original opening support and authored threshold.
 x,y,w,h=n['opening'];opening=[x+36*w/185,y+44*h/300,111*w/185,239*h/300];boxes=[opening,n['threshold']]
 report={'source':[],'fixed':[],'replay':[],'events':{},'reduced':{},'errors':[],'failures':[],'passageQualified':False,'flightQualified':False,'physicalDeviceVerified':False,'releaseGatePass':False}
 def save():(out/'report.json').write_text(json.dumps(report,indent=2)+'\n')
 def gate(ok,label):
  if not ok:report['failures'].append(label)
 oracle=native_oracle(ref)
 with sync_playwright()as pw:
  b=pw.chromium.launch(channel='chrome',headless=False)
  try:
   for viewport in ((1536,791,2.5),(709,775,2)):
    w,h,dpr=viewport
    # True original source callback is separately reconstructed from pinned
    # native source; actual staged candidate scratch observed by drawImage hook.
    c,q=page(b,urls['candidate']+'pose&full',report['errors'],viewport,source_capture=True)
    try:
     q.evaluate(oracle);q.evaluate("world.portalEnter(3,3,[700,120])")
     for i in range(25):
      t=3+i/10;age=t-3;q.evaluate("t=>world.pose([1300,170],t)",t)
      result=q.evaluate("([t,a])=>window.portalNativeCompare(t,a)",[t,age]);row={'viewport':viewport,'age':age,**result};report['source'].append(row)
      gate(all(result[k]['peak']==0 for k in ('threshold','vortex')),f'{viewport} source exact {age}')
      if any(result[k]['peak'] for k in ('threshold','vortex')):
       for name in ('threshold','vortex'):
        data=q.evaluate("n=>window.__portalSrc[n].toDataURL('image/png').split(',')[1]",name)
        (out/f'{w}-{i}-{name}-actual.png').write_bytes(base64.b64decode(data))
        source=q.evaluate("n=>window.__portalNativeRef[n].toDataURL('image/png').split(',')[1]",name)
        (out/f'{w}-{i}-{name}-native.png').write_bytes(base64.b64decode(source))
     save()
    finally:c.close()
    # Fixed-time complete scene comparison in fresh contexts, no activation.
    ims={}
    for mode in ('baseline','candidate'):
     c,q=page(b,urls[mode]+'pose&full',report['errors'],viewport)
     try:
      ims[mode]=[]
      for t,point in ((0,[1300,170]),(.4,[650,350]),(1.2,[500,380]),(2.4,[1000,410])):
       q.evaluate("([pt,t])=>world.pose(pt,t)",[point,t]);ims[mode].append(cap(q))
     finally:c.close()
    for i,(old,new) in enumerate(zip(ims['baseline'],ims['candidate'])):
     area=Image.new('L',new.size,0)
     for box in boxes:area.paste(255,roi(new,w,h,box))
     d=delta(old,new);outside=metric(ImageChops.multiply(d,ImageChops.invert(area)));inside=metric(ImageChops.multiply(d,area))
     gate(outside['peak']<=5,f'{viewport} fixed outside {i}');report['fixed'].append({'viewport':viewport,'pose':i,'outside':outside,'inside':inside})
     if outside['peak']>5:d.save(out/f'{w}-fixed-{i}-diff.png')
     if i==0:gate(inside['over5']>20,f'{viewport} portal visible change')
    for a in ims.values():
     for im in a:im.close()
    # Manual RAF exact matching wall and room progress, actual trusted CDP
    # mouse events; never use this phase's timing as performance evidence.
    shots={};states={}
    for mode in ('baseline','candidate'):
     for full in (False,True):
      key=mode+('-full' if full else '-dirty');c,q=page(b,urls[mode]+('full' if full else ''),report['errors'],viewport,manual=True)
      try:
       q.evaluate("""()=>{window._portalEvents=[];for(const k of ['pointerdown','click'])document.addEventListener(k,e=>_portalEvents.push([k,e.clientX,e.clientY,e.button,e.isTrusted]),true)}""")
       shots[key]={};states[key]={}
       def snap(label,nframes):
        if nframes:q.evaluate('n=>advanceFrames(n)',nframes)
        states[key][label]=q.evaluate(STATE);shots[key][label]=cap(q)
       snap('initial',0);snap('idle',30)
       q.mouse.click(*project(w,h,*points['stone']));snap('stone-pulse',65)
       q.mouse.click(*project(w,h,*points['door']));snap('door-pulse',65)
       snap('expired',105);q.mouse.move(*project(w,h,650,350));snap('depart',15)
       events=q.evaluate('_portalEvents');report['events'][f'{w}-{key}']=events
       gate(len(events)==4 and all(e[4] and e[3]==0 for e in events),f'{w}-{key} trusted clicks')
       if mode=='candidate':
        st=states[key];a=st['stone-pulse']['portal'];d=st['door-pulse']['portal'];z=st['expired']['portal']
        gate(a['opened']==1 and a['pulse']>.1 and a['pull']>.1 and d['opened']==2 and d['pulse']>.1 and d['pull']>.1 and z['pulse']==z['pull']==0 and z['opened']==2 and all(x['oneCanvas'] for x in st.values()),f'{w}-{key} actual portal routing and expiry')
      finally:c.close()
    for label in states['candidate-full']:
     a=delta(shots['baseline-dirty'][label],shots['baseline-full'][label]);d=delta(shots['candidate-dirty'][label],shots['candidate-full'][label]);row={'viewport':viewport,'label':label,'baseline':metric(a),'candidate':metric(d),'sameOver5Mask':a.point(lambda n:255 if n>5 else 0).tobytes()==d.point(lambda n:255 if n>5 else 0).tobytes()};report['replay'].append(row)
     gate(states['candidate-dirty'][label]==states['candidate-full'][label],f'{w}-{label} actual full/dirty pose')
     gate(row['candidate']['peak']<=5,f'{w}-{label} strict dirty/full pixel')
     if row['candidate']['peak']>5:d.save(out/f'{w}-{label}-candidate-diff.png');a.save(out/f'{w}-{label}-baseline-diff.png')
    for arm in shots.values():
     for im in arm.values():im.close()
    c,q=page(b,urls['candidate'],report['errors'],viewport,reduced=True)
    try:
     q.mouse.click(*project(w,h,*points['stone']));q.wait_for_timeout(150);s=q.evaluate(STATE);report['reduced'][str(w)]=s['portal']
     gate(s['portal']['opened']==0 and s['portal']['pulse']==s['portal']['pull']==0 and s['portal']['scratchPixels']==96900,f'{w} reduced interaction')
    finally:c.close()
    save()
  finally:b.close()
 report['pass']=not report['failures'] and not report['errors'] and len(report['source'])==50 and len(report['fixed'])==8 and len(report['replay'])==12 and len(report['reduced'])==2;save();return report['pass']
