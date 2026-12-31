"""Pristine native 465a portal passage / WAAPI diagnostic, not candidate runtime."""
import argparse,base64,hashlib,json,math,subprocess,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from native_device_gate import QUERY,READY
NATIVE="465a3e0416a4e32a55339a77a1b290f27d6ffcc1"
MAIN="0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d"
STYLE="b61b47d066da850aec4980037f155f28c3331781a24f90beed7647223b529969"
SAMPLES=[0,100,400,450,816,1000,1700,2460,2822,3200,3399]
VIEWPORTS=[(1400,862,1.5),(709,775,2)]
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def source(ref,path,h):
 b=(ref/path).read_bytes();assert blob(b)==h,path;return b.decode()
def between(s,a,b):
 assert s.count(a)==1,a
 return s.split(a,1)[1].split(b,1)[0]
def oracle_source(ref):
 k=source(ref,'src/rooms/kitchen/kitchen-legacy-motion.js','9a31beb0bab44c176ac590556517e276ac245ffe')
 r=source(ref,'src/engine/render/radial-light.js','208198b090880126eabc3a7875cc0265cf3a9c33')
 light=source(ref,'src/rooms/kitchen/legacy-light-motion.js','43aa38965fbbca15d705b17cda31288f690259b9')
 assert 'paintKitchenGlow=paintRadialHalo' in light
 radial='function paintRadialHalo('+between(r,'function paintRadialHalo(','\n}')+'\n}'
 line='function line(g,color,width,...coords){'+between(k,'function line(g,color,width,...coords){','\n }')+'\n}'
 dot='function dot(g,x,y,r,color){'+between(k,'function dot(g,x,y,r,color){','\n }')+'\n}'
 night='function night(g,t){'+between(k,'function night(g,t){','\n }\n // Register the stone reveal')+'\n}'
 travel='const f=ease((t-.45)/1.1)*ease((3.4-t)/.94);'+between(k,'const f=ease((t-.45)/1.1)*ease((3.4-t)/.94);','\n   requestSceneFrame(travel);')
 return """(()=>{const tau=2*Math.PI,{sin,cos}=Math,clamp=x=>Math.max(0,Math.min(1,x));const ease=x=>(1-cos(Math.PI*clamp(x)))/2;"""+radial+"\nconst glow=paintRadialHalo;"+line+dot+night+"\nconst cv=document.createElement('canvas');cv.width=1344;cv.height=756;const g=cv.getContext('2d');window.__portalOracle=(now,t,cx,cy)=>{"+travel+"""
 const actual=document.querySelector('#layered-stage canvas.passage');if(!actual)throw Error('Missing actual passage canvas');
 const a=actual.getContext('2d').getImageData(0,0,1344,756).data,b=g.getImageData(0,0,1344,756).data;
 let peak=0,different=0,visible=0,nonzero=0,alphaSum=0;
 for(let i=0;i<a.length;i+=4){let p=0;for(let j=0;j<4;j++)p=Math.max(p,Math.abs(a[i+j]-b[i+j]));if(p){different++;if(a[i+3]||b[i+3])visible++;peak=Math.max(peak,p)}if(a[i+3])nonzero++;alphaSum+=a[i+3];}
 window.__portalOracleCanvas=cv;return {peak,different,visible,nonzero,alphaSum};
 };})()"""
GEOMETRY="""()=>{const s=document.querySelector('#layered-stage'),d=document.querySelector('[data-kitchen-part="portal-vortex"]'),k=document.querySelector('[data-kitchen-part="gateway-stonework"]');
 const rect=e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height]};
 const stone=rect(k),door=rect(d),stage=rect(s);if(!k.pin||k.width!==628||k.height!==433||d.hidden)throw Error('Native hit geometry absent');
 const pin={...k.pin};for(const [name,v] of Object.entries({x:491.19893642663953,y:252.44818872213364,w:10.080645382404327,h:33.61344623565674}))if(pin[name]!==v)throw Error('Native pin altered');
 const stonePoint=[stone[0]+pin.x*stone[2]/k.width,stone[1]+pin.y*stone[3]/k.height],doorPoint=[door[0]+door[2]/2,door[1]+door[3]/2];
 return {stage,door,stone,pin,stonePoint,doorPoint,center:[(doorPoint[0]-stage[0])*1344/stage[2],(doorPoint[1]-stage[1])*756/stage[3]]};}"""
INSTALL="""(()=>{const bot=document.querySelector('#layered-player'),stage=document.querySelector('#layered-stage');
 const rect=e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height]};
 const getA=()=>bot.getAnimations().find(a=>a.effect?.getTiming().duration===3400&&a.effect.getKeyframes().some(k=>k.translate!==undefined&&k.scale!==undefined&&k.opacity!==undefined));
 function snap(){const c=getComputedStyle(bot),a=getA(),p=stage.querySelector('canvas.passage'),pc=p?getComputedStyle(p):null;
 return {hidden:bot.hidden,visible:bot.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}),data:{...bot.dataset},rect:rect(bot),offset:[bot.offsetLeft,bot.offsetTop,bot.offsetWidth,bot.offsetHeight],parent:bot.parentElement?.id,parentRect:bot.parentElement?rect(bot.parentElement):null,parentOffset:bot.parentElement?[bot.parentElement.offsetWidth,bot.parentElement.offsetHeight]:null,parentTransform:bot.parentElement?getComputedStyle(bot.parentElement).transform:null,
  css:{rotate:c.rotate,transform:c.transform,transformOrigin:c.transformOrigin,translate:c.translate,scale:c.scale,opacity:c.opacity,visibility:c.visibility,zIndex:c.zIndex,display:c.display,flightX:c.getPropertyValue('--flight-x'),flightY:c.getPropertyValue('--flight-y')},
  animation:a?{currentTime:a.currentTime,playState:a.playState,timing:a.effect.getTiming(),computedTiming:a.effect.getComputedTiming(),keyframes:a.effect.getKeyframes()}:null,
  passage:p?{rect:rect(p),size:[p.width,p.height],z:pc.zIndex,pointerEvents:pc.pointerEvents,opacity:pc.opacity,parent:p.parentElement.id,count:stage.querySelectorAll('canvas.passage').length}:null,documentHidden:document.hidden,now:performance.now()};}
 const events=[];for(const type of ['click','pointerdown','pointermove'])document.addEventListener(type,e=>{if(events.length<120)events.push({type,x:e.clientX,y:e.clientY,trusted:e.isTrusted,at:performance.now(),...(type==='click'?{before:snap()}: {})})},true);
 window.__nativePassage={snap,events,getA};
})();"""
FREEZE="""(()=>{const originalRAF=window.requestAnimationFrame.bind(window),originalCancel=window.cancelAnimationFrame.bind(window),realNow=performance.now.bind(performance);
 let seq=100000000,queued=new Map,clock=null,base=null;
 window.requestAnimationFrame=f=>{const id=seq++;queued.set(id,f);return id};
 window.cancelAnimationFrame=id=>{if(id>=100000000)queued.delete(id);else originalCancel(id)};
 Object.defineProperty(performance,'now',{configurable:true,value:()=>clock??realNow()});
 window.__nativeClock={pending:()=>queued.size,begin:()=>{if(base!==null)throw Error('clock already fixed');clock=base=realNow();return base;},step:dt=>{if(base===null)throw Error('clock not fixed');clock=base+dt;const callbacks=queued;queued=new Map;for(const cb of callbacks.values())cb(clock);return {clock,pending:queued.size,delivered:callbacks.size}}};
})();"""
def save_png(q,selector,path):
 data=q.locator(selector).evaluate("c=>c.toDataURL('image/png').split(',')[1]")
 path.write_bytes(base64.b64decode(data))
def ease(p):
 p=max(0,min(1,p));lo,hi=0,1
 for i in range(40):
  u=(lo+hi)/2;v=1-u;x=3*v*v*u*.42+3*v*u*u*.58+u*u*u
  if x<p:lo=u
  else:hi=u
 u=(lo+hi)/2;v=1-u;return 3*v*u*u+u**3
def numstyle(s,n):
 if s=='none':return [0]*n
 parts=s.split();v=[float(x.removesuffix('px')) for x in parts[:n]]
 if n==2 and len(v)==1:v.append(v[0] if not s.endswith('px') else 0)
 assert len(v)==n,(s,n)
 return v
def model(ms,delta):
 p=ease(ms/3400);fade=1-p/.24 if p<.24 else (0 if p<=.83 else (p-.83)/.17)
 travel=p/.24 if p<.24 else (1-p)/.76
 return {'translate':[x*travel for x in delta],'scale':.06+.94*fade,'opacity':fade}
def page(browser,url,viewport,errors,reduced=False):
 w,h,dpr=viewport;ctx=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='reduce' if reduced else 'no-preference')
 ctx.route('https://**/*',lambda route:route.abort());q=ctx.new_page();q.on('pageerror',lambda e:errors.append(str(e)))
 q.goto(url);q.bring_to_front();q.wait_for_function(READY,timeout=120000);q.wait_for_timeout(900)
 assert not q.evaluate('document.hidden') and q.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches")==reduced
 q.evaluate(INSTALL);geom=q.evaluate(GEOMETRY)
 return ctx,q,geom
def snapshot(q):return q.evaluate('__nativePassage.snap()')
def click(q,geom,kind,settle=True):
 point=geom[kind+'Point'];q.mouse.move(*point)
 if settle:q.wait_for_timeout(200)
 q.mouse.click(*point)
def run(root,ref,out):
 out.mkdir(exist_ok=False,parents=True)
 built=artifact(root);assert built['revision']=='66848c480d9c' and built['main_sha256']==MAIN and built['style_sha256']==STYLE,built
 report={'nativeSource':NATIVE,'nativeBuild':built,'samples':[],'behaviors':{},'errors':[],'failures':[],'physicalDeviceVerified':False,'releaseGatePass':False,'candidatePassageQualified':False,'candidateFlightQualified':False,'untimedManualClock':True}
 def save():(out/'report.json').write_text(json.dumps(report,indent=2)+'\n')
 def gate(ok,label):
  if not ok:report['failures'].append(label)
 server=server_for(root);url=f'http://127.0.0.1:{server.server_port}/?{QUERY}'
 oracle=oracle_source(ref)
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(channel='chrome',headless=False)
   try:
    # Actual native app remains pristine. After normal readiness, diagnostic
    # clock stepping controls original queued frame dispatcher; no perf claim.
    for viewport in VIEWPORTS:
     w,h,dpr=viewport
     ctx,q,geom=page(b,url,viewport,report['errors'])
     try:
      kind='stone' if w>=900 else 'door';q.mouse.move(*geom[kind+'Point']);q.wait_for_timeout(250)
      initial=snapshot(q);gate(not initial['hidden'] and initial['visible'],'player visible preflight '+str(w))
      q.evaluate(oracle);q.evaluate(FREEZE);q.wait_for_function('__nativeClock.pending()>0',polling=50)
      base=q.evaluate('__nativeClock.begin()');q.mouse.click(*geom[kind+'Point'])
      q.wait_for_selector('canvas.passage',state='attached',timeout=5000)
      q.wait_for_function('!!__nativePassage.getA()',polling=50,timeout=5000)
      events=q.evaluate('__nativePassage.events');ev=[x for x in events if x['type']=='click'][-1]
      gate(ev['trusted'] and abs(ev['at']-base)<.0001,'trusted click / exact native wall start '+str(w))
      q.evaluate("""()=>{const a=__nativePassage.getA();window.__sampledFlight=a;a.pause();a.currentTime=0;}""")
      meta=snapshot(q);a=meta['animation'];keys=a['keyframes'];tim=a['timing']
      gate(tim['duration']==3400 and tim['easing']=='ease-in-out','native animation duration/easing '+str(w))
      gate([x['computedOffset'] for x in keys]==[0,.24,.83,1],'native animation keyframe offsets '+str(w))
      delta=numstyle(keys[1]['translate'],2);r=ev['before']['rect'];expected=[geom['doorPoint'][0]-r[0]-r[2]/2,geom['doorPoint'][1]-r[1]-r[3]/2]
      gate(max(abs(x-y) for x,y in zip(delta,expected))<.1,'actual delta from true click-time rect '+str(w))
      for ms in SAMPLES:
       q.evaluate('ms=>{__sampledFlight.currentTime=ms;return __nativeClock.step(ms)}',ms)
       row=snapshot(q);p=row['passage'];gate(p is not None and p['size']==[1344,756] and p['z']=='9999' and p['pointerEvents']=='none' and p['count']==1,'actual topmost '+str(w)+' '+str(ms))
       css=row['css'];m=model(ms,delta);actual={'translate':numstyle(css['translate'],2),'scale':1 if css['scale']=='none' else numstyle(css['scale'],1)[0],'opacity':float(css['opacity'])}
       err={'translate':max(abs(x-y) for x,y in zip(actual['translate'],m['translate'])),'scale':abs(actual['scale']-m['scale']),'opacity':abs(actual['opacity']-m['opacity'])}
       gate(err['translate']<=.03 and err['scale']<=.0002 and err['opacity']<=.0002,'source WAAPI model mismatch '+str(w)+' '+str(ms))
       px=q.evaluate("([now,age,cx,cy])=>__portalOracle(now,age,cx,cy)",[base+ms,ms/1000,*geom['center']])
       gate(px['peak']==0,'actual source passage raw oracle '+str(w)+' '+str(ms))
       gate((px['nonzero']>0)==(ms>450),'native passage visible timing '+str(w)+' '+str(ms))
       report['samples'].append({'viewport':viewport,'kind':kind,'ms':ms,'actual':row,'model':m,'errors':err,'pixels':px,'geometry':geom,'clickTime':ev,'base':base})
       if ms in (816,1700,2822,3399) or px['peak']:
        save_png(q,'canvas.passage',out/f'{w}-passage-{ms}.png')
        if px['peak']:
         data=q.evaluate("__portalOracleCanvas.toDataURL('image/png').split(',')[1]");(out/f'{w}-oracle-{ms}.png').write_bytes(base64.b64decode(data))
        if ms in (816,1700,2822):(out/f'{w}-scene-{ms}.png').write_bytes(base64.b64decode(ctx.new_cdp_session(q).send('Page.captureScreenshot',{'format':'png','fromSurface':True})['data']))
       save()
      q.evaluate('__nativeClock.step(3401)');end=snapshot(q)
      gate(end['passage'] is None and end['animation'] is None,'native 3.4s removes passage and cancels flight '+str(w))
      report['behaviors'][f'{w}-manual']={'initial':initial,'geometry':geom,'event':ev,'meta':meta,'end':end}
     finally:ctx.close()
    # Real wall-clock cohorts: movement, repeat click, native seat exit, page
    # hiding and reduced motion. Record native behavior rather than invent it.
    viewport=VIEWPORTS[0]
    ctx,q,geom=page(b,url,viewport,report['errors'])
    try:
     click(q,geom,'stone');q.wait_for_selector('canvas.passage',state='attached',timeout=5000)
     q.evaluate("window.firstPass=document.querySelector('canvas.passage');window.firstFlight=__nativePassage.getA()")
     before=snapshot(q);g=geom['stage'];q.mouse.move(g[0]+g[2]*.74,g[1]+g[3]*.45);q.wait_for_timeout(250);moved=snapshot(q)
     click(q,geom,'door',settle=False);after=snapshot(q);same=q.evaluate("({canvas:document.querySelector('canvas.passage')===firstPass,animation:__nativePassage.getA()===firstFlight,events:__nativePassage.events.filter(e=>e.type==='click')})")
     gate(same['canvas'] and all(e['trusted'] for e in same['events']) and len(same['events'])>=2,'native repeated click must not restart passage')
     q.mouse.move(5,5);q.wait_for_timeout(200);outside=snapshot(q)
     q.wait_for_selector('canvas.passage',state='detached',timeout=5500)
     report['behaviors']['moveAndRepeat']={'before':before,'moved':moved,'after':after,'identity':same,'viewportExit':outside,'end':snapshot(q)}
    finally:ctx.close()
    ctx,q,geom=page(b,url,viewport,report['errors'])
    try:
     sofa=q.get_by_role('button',name='Sit on sofa',exact=True);sofa.focus();q.keyboard.press('Enter')
     q.wait_for_function("document.querySelector('#layered-player').dataset.seat==='seated'",polling=50,timeout=4000);q.wait_for_timeout(300)
     before=snapshot(q);click(q,geom,'stone',settle=False)
     q.wait_for_selector('canvas.passage',state='attached',timeout=5000);after=snapshot(q)
     report['behaviors']['seatedThenPortal']={'before':before,'after':after,'events':q.evaluate('__nativePassage.events.filter(e=>e.type==="click")')}
     gate(before['data'].get('seat')=='seated','actual native seating')
    finally:ctx.close()
    ctx,q,geom=page(b,url,viewport,report['errors'])
    try:
     click(q,geom,'stone');q.wait_for_selector('canvas.passage',state='attached',timeout=5000);before=snapshot(q)
     other=ctx.new_page();other.goto('about:blank');other.bring_to_front()
     q.wait_for_function('document.hidden',polling=50,timeout=5000);hidden=snapshot(q)
     other.wait_for_timeout(4000);elapsed=snapshot(q);gate(elapsed['documentHidden'],'actual native document hidden')
     q.bring_to_front();q.wait_for_function('!document.hidden',polling=50,timeout=5000)
     q.wait_for_selector('canvas.passage',state='detached',timeout=5000);after=snapshot(q);gate(after['passage'] is None and after['animation'] is None,'wall-clock expiry on real return')
     report['behaviors']['hiddenReturn']={'before':before,'hidden':hidden,'elapsed':elapsed,'after':after}
    finally:ctx.close()
    ctx,q,geom=page(b,url,viewport,report['errors'],reduced=True)
    try:
     click(q,geom,'stone');q.wait_for_timeout(300);stone=snapshot(q);click(q,geom,'door');q.wait_for_timeout(300);door=snapshot(q)
     gate(stone['passage'] is None and door['passage'] is None and stone['animation'] is None and door['animation'] is None,'native reduced motion suppresses actual passage')
     report['behaviors']['reduced']={'stone':stone,'door':door,'events':q.evaluate('__nativePassage.events.filter(e=>e.type==="click")')}
    finally:ctx.close()
   finally:b.close()
 except Exception as e:report['errors'].append(str(e))
 finally:server.shutdown();server.server_close()
 report['diagnosticPass']=not report['failures'] and not report['errors'] and len(report['samples'])==len(SAMPLES)*len(VIEWPORTS) and len(report['behaviors'])==6
 save();return 0 if report['diagnosticPass'] else 1
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('root',type=Path);p.add_argument('reference',type=Path);p.add_argument('out',type=Path);a=p.parse_args();raise SystemExit(run(a.root.resolve(),a.reference.resolve(),a.out.resolve()))
