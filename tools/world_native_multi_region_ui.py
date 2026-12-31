#!/usr/bin/env python3
"""Actual shared-player/one-scheduler native Daily Dive + mailbox UI witness.

Uses the integrated playable entry with its real RAF mode, not the old isolated
UI diagnostic or a deterministic/manual clock. Software correctness only by
explicit opt-in. No timing or visual parity assertion from this driver.
"""
import argparse,functools,hashlib,http.server,json,pathlib,re,threading
from playwright.sync_api import sync_playwright,expect

ART_SHA='2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630'
GLYPH_SHA='6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d'
ART_SET='cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0'
PRIOR_REENTRY_HOLD={'sourceCommit':'e813e7542a83a269365bca2822a31238a9da9f4f','run':52916597115,'artifact':18309502911,'zipSHA256':'80345944526a8672f8fa9042e47168c66b93d76e38c6f69d539290e6ff256f95','viewport':[1280,720,1],'strictPass':False,'reason':'actual trusted event delivery exceeded unchanged original 240ms grace','eventTimeIntervalMs':179.3,'handlerReceiptIntervalMs':301.4,'trace':[{'x':1275,'y':5,'trusted':True,'timeStamp':13338.300000000047,'received':13364.400000000023,'open':True,'receding':False},{'x':452.578125,'y':456.640625,'trusted':True,'timeStamp':13517.599999999977,'received':13665.800000000047,'open':True,'receding':True}]}
URLS=['https://krillion.io/','https://worldle.teuteuf.fr/','https://globle-game.com/','https://ninjigalaxy.github.io/mario-heardle/']
ICON_PATHS={'assets/fonts/dynapuff-latin.woff2','assets/game-icons/krillion.png','assets/game-icons/worldle.png','assets/game-icons/globle.svg','assets/game-icons/mario-heardle.svg'}
def need(v,msg):
 if not v:raise AssertionError(msg)
def sha(b):return hashlib.sha256(b).hexdigest()
def stage_proof(root,expected_source):
 provenance=json.loads((root/'provenance.json').read_text())
 need(provenance['sourceCommit']==expected_source and re.fullmatch('[0-9a-f]{40}',expected_source),'source commit mismatch')
 for k in ('artifactInputs','fullWorld','performanceMeasured','physicalDeviceVerified','releaseGatePass'):need(provenance[k] is False,'unexpected stage claim '+k)
 stage=root/'stage';raw=(root/'stage.sha256').read_bytes()
 need(provenance['stageSHA256']==sha(raw),'stage hash mismatch')
 manifest={}
 for line in raw.decode().splitlines():
  h,p=line.split('  ',1);need(p.startswith('stage/') and p not in manifest and re.fullmatch('[0-9a-f]{64}',h),'stage path/hash')
  manifest[p]=h
 actual={}
 for p in stage.rglob('*'):
  need(not p.is_symlink(),'linked staged path')
  if p.is_file():actual[p.relative_to(root).as_posix()]=sha(p.read_bytes())
 need(actual==manifest and len(actual)==99 and provenance['stagePaths']==99,'exact 99-path stage inventory')
 lock=(stage/'frozen-art-manifest.json').read_bytes();need(sha(lock)==ART_SHA,'canonical art lock')
 rows=json.loads(lock)['files'];art={r['destination']:r['sha256'] for r in rows}
 need(len(rows)==len(art)==83 and sum(r['bytes'] for r in rows)==10575045 and ICON_PATHS<=set(art),'canonical art inventory')
 canonical=''.join(h+'  stage/'+p+'\n' for p,h in sorted(art.items(),key=lambda x:tuple(x[0].split('/')))).encode()
 need(sha(canonical)==ART_SET and all(actual.get('stage/'+p)==h for p,h in art.items()),'canonical art bytes')
 glyphb=(stage/'test/mail-glyphs/manifest.json').read_bytes();need(sha(glyphb)==GLYPH_SHA,'mail glyph manifest')
 glyph=json.loads(glyphb)['glyphs'];need(len(glyph)==12 and sum(v['bytes'] for v in glyph.values())==10849,'mail glyph inventory')
 for name,row in glyph.items():
  p=stage/'test/mail-glyphs'/f'{name}.png';need(re.fullmatch('mail-glyph-[a-z-]+',name) and p.stat().st_size==row['bytes'] and sha(p.read_bytes())==row['sha256'] and row['alphaRoundtripPeak']==row['premulRoundtripPeak']==0,'immutable authored glyph '+name)
 required={'stage/'+p for p in art}|{'stage/frozen-art-manifest.json','stage/test/native-multi-region-entry.js','stage/test/native-multi-region.html','stage/test/mail-glyphs/manifest.json'}|{'stage/test/mail-glyphs/'+n+'.png' for n in glyph}
 need(set(actual)==required,'unexpected staged runtime/art')
 return provenance
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def translate_path(self,path):
  if path.split('?')[0].startswith('/Site/'):return super().translate_path(path.removeprefix('/Site'))
  return super().translate_path('/__not_a_fixture_route__')

# Only serializable, bounded source evidence. The DOM class is the actual
# post-successful-backend-submit cursor witness, not a claim of physical scanout.
SNAP="""()=>{const e=window.__MULTI.evidence(),p=e.rooms['player-room'],m=e.rooms['mailbox-ui'];if(!p||!m)throw Error('Missing actual shared player/mailbox owner');
 const s=p.state??p,mail=m.state??m,host=document.querySelector('#daily-deep-dive'),root=host.shadowRoot,d=root.querySelector('dialog'),trigger=root.querySelector('.trigger'),guide=d.querySelector('.dive-guide');
 const vis=!!guide&&d.open&&!guide.hidden&&guide.getClientRects().length>0,tip=vis?new DOMPoint(15,-5).matrixTransform(guide.querySelector('.pointer-arrow path').getScreenCTM()):null;
 const slots=p.slots??s.slots,mslots=m.slots??mail.slots;if(!slots||!mslots)throw Error('Missing exact native source slots');
 const mb=[...document.querySelectorAll('body > div')].map(h=>h.shadowRoot?.querySelector('dialog[aria-labelledby=title]')).find(Boolean);
 const count=(v)=>Object.fromEntries(Object.entries(v).map(([k,r])=>[k,(r.commands??[]).length]));
 const emitted=Object.values(slots).flatMap(v=>v.commands??[]).flatMap(v=>v.kind==='avatar-depth'?v.commands:[v]).filter(v=>v.key==='playerCompact').length,declared=p.riders??s.riders;
 if(declared!==undefined&&declared!==emitted)throw Error('Declared shared avatar count differs from actual emitted commands');
 return {runtime:e.runtime,backend:e.backend,view:e.view,witness:e.witness,targets:e.targets,
 player:{revision:s.revision??p.clock?.revision,overlay:s.overlay,menuOpen:s.menuOpen,ordinary:s.ordinary,player:s.player,visiblePlayer:s.visiblePlayer,heading:s.heading,riders:emitted,avatarPresented:p.avatarPresented??s.avatarPresented,slots:count(slots)},
 mailbox:{t:mail.t,mailbox:mail.mailbox,slots:count(mslots),domOpen:mb?.open??null,domCursor:mb?getComputedStyle(mb).cursor:null},
 ui:{nativeCursorWitness:host.hasAttribute('data-native-avatar-presented'),realmMouse:document.documentElement.classList.contains('realm-mouse'),triggerCursor:getComputedStyle(trigger).cursor,menuCursor:getComputedStyle(d).cursor,backdropCursor:getComputedStyle(d,'::backdrop').cursor,open:d.open,expanded:trigger.getAttribute('aria-expanded'),guideVisible:!!vis,guideTip:tip?[tip.x,tip.y]:null,side:guide?.dataset.side??null,reach:guide?.dataset.reachLayer??null,settled:d.classList.contains('settled'),receding:d.classList.contains('receding'),titleReceding:trigger.hasAttribute('data-receding'),splash:d.classList.contains('splash-live'),spray:d.querySelector('.scene-spray').childElementCount,canvases:document.querySelectorAll('canvas').length,legacy:!!document.querySelector('#layered-stage'),uiHosts:document.querySelectorAll('#daily-deep-dive').length}};
}"""
def run(root,out,source,correctness,cohort):
 stage=stage_proof(root,source);out.mkdir(parents=True,exist_ok=False)
 proof={'stage':stage,'fixtureOnly':True,'correctnessOnly':correctness,'physicalPerformanceVerified':False,'presentationTimingVerified':False,'hiddenTabsQualified':False,'fullWorld':False,'releaseGatePass':False,'completed':False,'pass':False,'priorStrictHold':PRIOR_REENTRY_HOLD,'rows':[],'errors':[],'strictGateFailures':[{'gate':'original 240ms reentry grace','priorArtifact':18309502911,'reason':PRIOR_REENTRY_HOLD['reason']}]}
 def save(): (out/'integrated-ui-proof.json').write_text(json.dumps(proof,indent=2)+'\n')
 save()
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root/'stage')))
 threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'] if correctness else [])
   configs=[(1280,720,1,False,False),(709,775,1,False,False),(390,844,1,True,True)]
   if cohort=='desktop':configs=configs[:1]
   for w,h,dpr,touch,reduce in configs:
    row={'viewport':[w,h,dpr],'touch':touch,'reduced':reduce,'checkpoints':[],'pageErrors':[],'badResponses':[],'localRequests':[],'strictGateFailures':[]}
    proof['rows'].append(row);save()
    context=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr,has_touch=touch,is_mobile=touch,reduced_motion='reduce' if reduce else 'no-preference')
    context.route('https://**/*',lambda r:r.abort())
    page=context.new_page();page.on('pageerror',lambda e:row['pageErrors'].append(str(e)))
    page.on('response',lambda r:(row['localRequests'].append([r.url.removeprefix(base+'/Site/'),r.status]),row['badResponses'].append([r.url,r.status]) if r.status>=400 else None) if r.url.startswith(base+'/Site/') else None)
    try:
     page.goto(base+'/Site/test/native-multi-region.html?uiFixture=1'+('&softwareCorrectness=1' if correctness else ''))
     page.wait_for_function('window.__MULTI_READY===true',timeout=60000)
     snap=lambda:page.evaluate(SNAP)
     def wait(test):
      page.wait_for_function('()=>{const s=('+SNAP+')();return '+test+'}',timeout=30000)
      return snap()
     first=snap();initial=first['backend'];need(correctness or first['witness']['physicalCandidate'],'physical GPU gate')
     cdp=context.new_cdp_session(page);cdp.send('DOM.enable');cdp.send('CSS.enable')
     def platform_fonts():
      root=cdp.send('DOM.getDocument',{'depth':-1,'pierce':True})['root']
      todo=[root];title=None
      while todo:
       n=todo.pop();a=dict(zip(n.get('attributes',[])[::2],n.get('attributes',[])[1::2]))
       if a.get('id')=='dive-title':title=n['nodeId'];break
       for k in ('children','shadowRoots','pseudoElements'):todo.extend(n.get(k,[]))
      need(title is not None,'actual shadow title node not found by CDP')
      return cdp.send('CSS.getPlatformFontsForNode',{'nodeId':title})['fonts']
     page.evaluate("""()=>{window.__uiMainThread=[];window.__uiObserverSupport=PerformanceObserver.supportedEntryTypes;
      const add=(list)=>{for(const e of list.getEntries()){if(window.__uiMainThread.length>=400)break;window.__uiMainThread.push({entryType:e.entryType,name:e.name,startTime:e.startTime,duration:e.duration,processingStart:e.processingStart??null,processingEnd:e.processingEnd??null,interactionId:e.interactionId??null});}};
      window.__uiObservers=[];for(const k of ['longtask','event'])if(window.__uiObserverSupport.includes(k)){const o=new PerformanceObserver(add);o.observe(k==='event'?{type:k,durationThreshold:16,buffered:true}:{type:k,buffered:true});window.__uiObservers.push(o);}}""")
     def check(name,screen=True):
      s=snap();r=s['runtime'];b=s['backend'];u=s['ui'];pl=s['player']
      row['checkpoints'].append({'name':name,**s});row['mainThreadObservations']=page.evaluate('window.__uiMainThread');save()
      need(r['status']=='ready' and not r['failure'] and not r['fullWorld'],'runtime status '+name)
      need(u['canvases']==1 and not u['legacy'] and u['uiHosts']==1,'one real native canvas + one original UI host')
      need(r['scheduler']['submitted']==r['submitted']==b['frames'] and r['scheduler']['simulated']==r['updateCount'],'one actual native scheduler/submission witness')
      need(r['scheduler']['callbacks']>=r['submitted'] and r['scheduler']['maxStepsPerCallback']<=3,'bounded single scheduler callback')
      for key in ('uploads','uploadedPixels','pages'):need(b[key]==initial[key],'immutable uploads '+key)
      need(u['nativeCursorWitness']==u['realmMouse'],'source pointer readiness ownership mismatch')
      if u['nativeCursorWitness']:need(pl['avatarPresented'] is True and pl['riders']==1 and not pl['overlay'],'cursor suppressed without exact shared body witness')
      if pl['overlay']=='dailyDive':
       need(pl['menuOpen'] and pl['avatarPresented'] is False and pl['riders']==0 and not u['nativeCursorWitness'],'duplicate native avatar while original guide owns pointer')
       need(not any(n for k,n in pl['slots'].items() if k.startswith('hook:avatar/')),'native avatar emitted during guide ownership')
      if screen:page.screenshot(path=str(out/f'{w}-{name}.png'),scale='css')
      save();return s
     host=page.locator('#daily-deep-dive');trigger=host.locator('.trigger');menu=host.locator('dialog#dive-menu');guide=menu.locator('.dive-guide');links=menu.locator('a.game')
     mailbox=page.locator('dialog[aria-labelledby=title]');mailButton=page.locator('button[aria-label="Open mailbox"]')
     def hold(gate,detail):
      failure={'viewport':[w,h,dpr],'gate':gate,'detail':detail};row['strictGateFailures'].append(failure);proof['strictGateFailures'].append(failure);save()
     def trigger_at():
      b=trigger.bounding_box();need(b,'original trigger missing')
      x,y=b['x']+b['width']/2,b['y']+b['height']/2
      v=snap()['view'];need(abs(x-(v['left']+.095*1344*v['unit']))<1.1 and abs(y-(v['top']+.893*756*v['unit']))<1.1,'original waterfall trigger projection')
      return x,y
     def world_at(id):
      s=snap();need(id in s['targets'],'missing exact source test target '+id)
      x,y=s['targets'][id];v=s['view'];return v['left']+x*v['unit'],v['top']+y*v['unit']
     def native_pointer_at(id):
      x,y=world_at(id);page.mouse.move(x,y)
      s=wait("s.ui.nativeCursorWitness && s.player.avatarPresented===true")
      p=s['player']['player'];v=s['view'];need(p and abs(v['left']+p[0]*v['unit']-x)<1.2 and abs(v['top']+p[1]*v['unit']-y)<1.2,'presented native pointer retained stale world position')
      need(page.evaluate("getComputedStyle(document.querySelector('canvas')).cursor")=='none','native cursor duplicates rendered avatar')
     page.evaluate("""()=>{const r=document.querySelector('#daily-deep-dive').shadowRoot,s=r.querySelector('.scene-spray'),d=r.querySelector('dialog'),t=r.querySelector('.trigger'),mb=[...document.querySelectorAll('body > div')].map(h=>h.shadowRoot?.querySelector('dialog[aria-labelledby=title]')).find(Boolean);
     window.__integratedSpray=[];window.__integratedDomTrace=[];const save=(x)=>{if(window.__integratedDomTrace.length<200)window.__integratedDomTrace.push({...x,observed:performance.now()});};
     new MutationObserver(records=>{for(const m of records)if(m.addedNodes.length)window.__integratedSpray.push({added:m.addedNodes.length,total:s.childElementCount,received:performance.now()});}).observe(s,{childList:true});
     for(const type of ['pointerenter','click'])t.addEventListener(type,e=>save({source:'trigger',type,trusted:e.isTrusted,timeStamp:e.timeStamp}),{capture:true});
     document.querySelector('canvas').addEventListener('click',e=>save({source:'canvas',type:e.type,trusted:e.isTrusted,timeStamp:e.timeStamp}),{capture:true});
     for(const [node,source] of [[d,'dailyDive'],[mb,'mailbox']])new MutationObserver(records=>{for(const m of records)save({source,type:m.attributeName,open:node.open,guideInput:node.getAttribute('data-guide-input')});}).observe(node,{attributes:true,attributeFilter:['open','data-guide-input']});
     }""")
     def fresh_open():
      page.evaluate('window.__integratedSpray=[]')
      x,y=trigger_at()
      if touch:page.touchscreen.tap(x,y)
      else:page.mouse.move(w-5,5);page.mouse.move(x,y)
      expect(menu).to_be_visible();wait("s.player.overlay==='dailyDive' && s.player.riders===0 && !s.ui.nativeCursorWitness")
      return x,y
     def closed():
      expect(menu).to_be_hidden();expect(trigger).to_have_attribute('aria-expanded','false')
      wait("s.player.overlay===null && !s.ui.splash && !s.ui.titleReceding && s.ui.spray===0")
     def reset_modal():
      # Independent case boundary only. No test is converted to a pass.
      for dialog in (menu,mailbox):
       if dialog.evaluate('m=>m.open'):page.keyboard.press('Escape')
      expect(mailbox).to_be_hidden();closed();need(snap()['runtime']['status']=='ready','native runtime failed during case reset')
     s=check('boot');need(not s['ui']['nativeCursorWitness'] and s['ui']['triggerCursor']!='none','native fallback before player first pointer')
     if not touch:
      native_pointer_at('kitchen-pan-0');check('native-pointer')
      x,y=trigger_at();page.mouse.move(x,y);page.mouse.move(w-5,5);page.wait_for_timeout(180)
      need(not snap()['ui']['open'],'passing waterfall trigger opens modal')
      x,y=fresh_open();expect(guide).to_be_visible()
      s=check('guide-owner');need(s['ui']['guideVisible'] and s['ui']['menuCursor']=='none' and s['ui']['backdropCursor']=='none','actual original guide cursor')
      tip=s['ui']['guideTip'];need(abs(tip[0]-x)<1.1 and abs(tip[1]-y)<1.1,'actual guide tip not registered to pointer')
      row['sprayWitness']=page.evaluate('window.__integratedSpray');need(any(v['added']>0 for v in row['sprayWitness']),'actual original splash nodes not observed')
     else:fresh_open()
     expect(links).to_have_count(4);need(links.evaluate_all('a=>a.map(e=>e.href)')==URLS,'source Daily Dive URLs')
     need(links.evaluate_all("a=>a.every(e=>e.target==='_blank'&&e.rel.includes('noopener'))"),'original safe popup behavior')
     page.wait_for_function("()=>[...document.querySelector('#daily-deep-dive').shadowRoot.querySelectorAll('.glyph img')].every(i=>i.complete&&i.naturalWidth>0)")
     page.wait_for_function("()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').classList.contains('settled')")
     s=check('settled')
     try:
      row['platformTitleFonts']=platform_fonts();need(row['platformTitleFonts'],'CDP rendered no title glyph font')
      row['platformTitleDynaPuff']=any('dynapuff' in (v.get('familyName','')+' '+v.get('postScriptName','')).lower().replace(' ','') and v.get('isCustomFont') and v.get('glyphCount',0)>0 for v in row['platformTitleFonts'])
      if not row['platformTitleDynaPuff']:hold('original DynaPuff actual title font',row['platformTitleFonts'])
     except Exception as e:hold('CDP title font inspection',str(e))
     if touch:
      row['sprayWitness']=page.evaluate('window.__integratedSpray');need(not row['sprayWitness'] and s['ui']['spray']==0 and not s['ui']['guideVisible'] and s['ui']['menuCursor']!='none','reduced touch original behavior')
     # Programmatic contention probe: not claimed as trusted action. Actual
     # top-layer prevents any competing scene event, and arbiter must also reject.
     before=s['runtime']['hitActions'];mailButton.evaluate('b=>b.click()')
     need(snap()['player']['overlay']=='dailyDive' and not snap()['mailbox']['domOpen'] and snap()['runtime']['hitActions']==before,'competing mailbox opened while guide owns player')
     if not touch:
      choice=links.nth(1);choice.hover();expect(choice).to_have_class(re.compile('is-pointed'))
      page.wait_for_function("()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('.dive-guide').hasAttribute('data-idle')")
      s=check('guide-idle');need(s['ui']['side'] in ('left','right') and s['ui']['reach'] in ('front','back'),'actual original pointing limb/fore-back pose absent');b=choice.bounding_box();need(b,'original tile geometry')
      tx,ty=b['x']+b['width']/2,b['y']+b['height']/2
      page.evaluate("""()=>{const root=document.querySelector('#daily-deep-dive').shadowRoot,m=root.querySelector('dialog'),p=m.querySelector('.dive-panel'),t=root.querySelector('.trigger span');window.__integratedReentry=[];window.__integratedRecede=[];
      m.addEventListener('pointermove',e=>window.__integratedReentry.push({x:e.clientX,y:e.clientY,trusted:e.isTrusted,timeStamp:e.timeStamp,received:performance.now(),open:m.open,receding:m.classList.contains('receding')}),{capture:true});
      for(const [node,id] of [[p,'pane'],[t,'title']])node.addEventListener('transitionstart',e=>{if(e.target!==node||e.propertyName!=='opacity'||!m.classList.contains('receding'))return;const a=node.getAnimations().find(x=>x.transitionProperty==='opacity');window.__integratedRecede.push({id,start:a?.startTime??null,current:a?.currentTime??null,elapsed:e.elapsedTime,duration:getComputedStyle(node).transitionDuration,open:m.open,both:m.classList.contains('receding')&&root.querySelector('.trigger').hasAttribute('data-receding'),received:performance.now()});});}""")
      if w==1280:
       # Prior exact integrated source failed actual browser delivery at this
       # viewport. Preserve that strict red; do NOT retry for a green timing.
       row['priorReentryHold']=PRIOR_REENTRY_HOLD;row['reentryRetried']=False;save()
      else:
       # First attempt at this independent viewport. Failure is recorded and
       # cannot erase the prior strict hold; continue only after explicit reset.
       page.mouse.move(w-5,5);page.wait_for_timeout(100);page.mouse.move(tx,ty)
       trace=page.evaluate('window.__integratedReentry');row['reentryTrace']=trace;save()
       try:
        need(len(trace)>=2,'trusted reentry capture missing')
        a,b=trace[-2:];need(a['trusted'] and b['trusted'] and abs(a['x']-(w-5))<1.1 and abs(a['y']-5)<1.1 and abs(b['x']-tx)<1.1 and abs(b['y']-ty)<1.1,'trusted reentry coords')
        row['reentryIntervalMs']=b['received']-a['received'];row['reentryEventTimeIntervalMs']=b['timeStamp']-a['timeStamp'];row['reentryDeliveryDelayMs']=[a['received']-a['timeStamp'],b['received']-b['timeStamp']];save()
        need(0<row['reentryIntervalMs']<240 and a['open'] and b['open'] and not a['receding'] and not b['receding'],'original 240ms grace not demonstrated')
        page.wait_for_timeout(260);need(snap()['ui']['open'] and not snap()['ui']['receding'],'source reentry failed to cancel grace')
        row['reentryStrictPass']=True
       except Exception as e:
        row['reentryStrictPass']=False;hold('original 240ms grace',str(e))
      # Separate independent recede case, rather than converting the reentry
      # threshold to a pass or retrying under better scheduling conditions.
      if menu.evaluate('m=>m.open'):page.keyboard.press('Escape')
      closed();fresh_open();page.wait_for_function("()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').classList.contains('settled')")
      page.evaluate('window.__integratedRecede=[]')
      page.mouse.move(w-5,5);closed()
      recede=page.evaluate('window.__integratedRecede');row['recedeTransitions']=recede;save()
      try:
       by={a['id']:a for a in recede};need(set(by)=={'pane','title'} and all(v['open'] and v['both'] and v['elapsed']==0 and '0.22s' in v['duration'] for v in by.values()),'original title/panel recede transition absent')
       times=[v['start'] for v in by.values()];need(all(x is not None for x in times) and abs(times[0]-times[1])<=20,'title/panel recede not synchronized')
       row['recedeStrictPass']=True
      except Exception as e:
       row['recedeStrictPass']=False;hold('original synchronized recede',str(e))
      check('receded')
      try:
       fresh_open();page.wait_for_function("()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').classList.contains('settled')")
       page.set_viewport_size({'width':w-33,'height':h-25});wait(f"s.view.w==={w-33} && s.view.h==={h-25}");trigger_at()
       b=menu.bounding_box();need(b['x']>=-1 and b['y']>=-1 and b['x']+b['width']<=w-32 and b['y']+b['height']<=h-24,'responsive original modal bounds')
       need(menu.evaluate("m=>!['auto','scroll'].includes(getComputedStyle(m).overflowY)&&!['auto','scroll'].includes(getComputedStyle(m).overflowX)"),'modal scrollbar')
       check('resized');row['resizeStrictPass']=True
      except Exception as e:row['resizeStrictPass']=False;hold('responsive original modal',str(e))
      finally:
       page.set_viewport_size({'width':w,'height':h});wait(f"s.view.w==={w} && s.view.h==={h}");reset_modal()
      try:
       fresh_open();page.wait_for_function("()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').classList.contains('settled')")
       with context.expect_page() as pop:links.nth(0).click()
       pop.value.close();closed();check('link-reset')
       native_pointer_at('kitchen-pan-0');check('native-resumed');row['linkStrictPass']=True
      except Exception as e:row['linkStrictPass']=False;hold('original link/reset/native resume',str(e))
      finally:reset_modal()
     else:
      page.keyboard.press('Escape');closed();check('touch-reset')
     # Actual source mailbox mask click; DOM keyboard button separately.
     try:
      x,y=world_at('mailbox');prior=snap()['runtime']['hitActions']
      if touch:page.touchscreen.tap(x,y)
      else:page.mouse.move(x,y);page.mouse.click(x,y)
      expect(mailbox).to_be_visible()
      s=wait("s.player.overlay==='mailbox' && s.mailbox.mailbox.open && s.mailbox.domOpen && !s.ui.nativeCursorWitness")
      need(s['runtime']['hitActions']==prior+1 and s['mailbox']['domCursor']!='none','trusted source mailbox route not accepted')
      first_motion=s['mailbox']['mailbox']['motionAt'];need((first_motion is None)==reduce,'authored mailbox reduced motion gate')
      if not reduce:wait("s.mailbox.slots['effect:mail-flag']>0 && s.mailbox.slots['effect:mail-letter']>0")
      check('mailbox-open')
      trigger.evaluate('t=>t.click()');need(snap()['player']['overlay']=='mailbox' and not snap()['ui']['open'],'competing Dive opened during mailbox')
      page.keyboard.press('Escape');expect(mailbox).to_be_hidden();wait("s.player.overlay===null && !s.mailbox.mailbox.open")
      s=check('mailbox-closed');need(not s['ui']['nativeCursorWitness'],'native cursor must remain fallback after mailbox close until fresh world input')
      row['mailboxClickStrictPass']=True
     except Exception as e:row['mailboxClickStrictPass']=False;hold('trusted mailbox click/motion/close',str(e))
     finally:reset_modal()
     if not touch:
      try:
       before=snap();previous_motion=before['mailbox']['mailbox']['motionAt'];keyboard_prior=before['runtime']['hitActions']
       mailButton.focus();page.keyboard.press('Enter');expect(mailbox).to_be_visible()
       s=wait("s.player.overlay==='mailbox' && s.mailbox.mailbox.open")
       motion=s['mailbox']['mailbox']['motionAt'];need(s['runtime']['hitActions']==keyboard_prior and motion is not None and (previous_motion is None or motion>previous_motion),'keyboard native mailbox reopen/motionAt')
       check('mailbox-keyboard');page.keyboard.press('Escape');expect(mailbox).to_be_hidden();wait("s.player.overlay===null && !s.mailbox.mailbox.open")
       native_pointer_at('kitchen-pan-0');check('mailbox-native-resume');row['mailboxKeyboardStrictPass']=True
      except Exception as e:row['mailboxKeyboardStrictPass']=False;hold('keyboard mailbox reopen/native return',str(e))
      finally:reset_modal()
      try:
       gx,gy=fresh_open();page.keyboard.press('Escape');closed();s=check('fresh-open-reset')
       pp=s['player']['player'];vv=s['view'];need(pp and abs(vv['left']+pp[0]*vv['unit']-gx)<1.2 and abs(vv['top']+pp[1]*vv['unit']-gy)<1.2,'original guide close did not resume exact shared world point')
       row['freshHandoffStrictPass']=True
      except Exception as e:row['freshHandoffStrictPass']=False;hold('fresh guide close exact logical player handoff',str(e))
      finally:reset_modal()
     row['final']=check('final',False)
     row['domEventObservations']=page.evaluate('window.__integratedDomTrace') # local event/DOM observation, not presentation
     row['mainThreadObservations']=page.evaluate('window.__uiMainThread');row['observerSupport']=page.evaluate('window.__uiObserverSupport') # passive long tasks/event processing only
     need(not row['pageErrors'] and not row['badResponses'],'browser/asset errors')
     requested={x[0] for x in row['localRequests'] if x[1]==200};need(ICON_PATHS-{'assets/fonts/dynapuff-latin.woff2'}<=requested,'original source icon requests missing')
     row['fontRequested']='assets/fonts/dynapuff-latin.woff2' in requested
     row['titleFont']=menu.locator('h2').evaluate('e=>getComputedStyle(e).fontFamily');need('DynaPuff' in row['titleFont'],'original title font-family changed') # actual font request separately recorded
     row['completed']=True;save()
    except Exception as e:
     row['completed']=False;failure={'viewport':[w,h,dpr],'gate':'fatal independent visible cohort','detail':repr(e)};row['strictGateFailures'].append(failure);proof['strictGateFailures'].append(failure)
     try:row['mainThreadObservations']=page.evaluate('window.__uiMainThread??[]');row['domEventObservations']=page.evaluate('window.__integratedDomTrace??[]')
     except Exception:pass
    finally:save();context.close()
   browser.close()
  proof['completed']=True;proof['pass']=not proof['strictGateFailures']
  if not proof['pass']:raise AssertionError('Preserved strict gate HOLD; see exact failures and independent remaining cases')
 except Exception as e:
  proof['errors'].append(repr(e));raise
 finally:
  save();server.shutdown();server.server_close()
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--root',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);p.add_argument('--source',required=True);p.add_argument('--correctness-only',action='store_true');p.add_argument('--cohort',choices=['desktop','all'],default='all');a=p.parse_args();run(a.root.resolve(),a.out.resolve(),a.source,a.correctness_only,a.cohort)
