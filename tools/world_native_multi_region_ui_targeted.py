#!/usr/bin/env python3
"""Targeted actual native font + direct-touch mailbox browser correctness.
Same integrated entry and exact authored stage. Prior integrated grace/recede
and overall release holds remain unchanged; no repeated timing experiments.
"""
import argparse,functools,hashlib,http.server,json,pathlib,re,threading
from playwright.sync_api import sync_playwright,expect

ART_SHA='2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630'
GLYPH_SHA='6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d'
ART_SET='cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0'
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
def run(root,out,source,correctness):
 stage=stage_proof(root,source);out.mkdir(parents=True,exist_ok=False)
 proof={'stage':stage,'fixtureOnly':True,'correctnessOnly':correctness,'physicalPerformanceVerified':False,'presentationTimingVerified':False,'releaseGatePass':False,'priorStrictHolds':[18309502911,18310825769],'targetedPass':False,'completed':False,'rows':[],'errors':[]}
 def save(): (out/'targeted-ui-fixes-proof.json').write_text(json.dumps(proof,indent=2)+'\n')
 save()
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root/'stage')))
 threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'] if correctness else [])
   for w,h,touch,reduce in [(1280,720,False,False),(390,844,True,True)]:
    row={'viewport':[w,h,1],'touch':touch,'reduced':reduce,'checkpoints':[],'errors':[],'pageErrors':[],'badResponses':[],'fontPass':False,'touchPass':None}
    proof['rows'].append(row);save()
    context=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=1,has_touch=touch,is_mobile=touch,reduced_motion='reduce' if reduce else 'no-preference')
    context.route('https://**/*',lambda r:r.abort())
    page=context.new_page();fontResponses=[]
    page.on('pageerror',lambda e:row['pageErrors'].append(str(e)))
    def response(r):
     if r.url==base+'/Site/assets/fonts/dynapuff-latin.woff2':fontResponses.append(r)
     if r.url.startswith(base+'/Site/') and r.status>=400:row['badResponses'].append([r.url,r.status])
    page.on('response',response)
    try:
     page.goto(base+'/Site/test/native-multi-region.html?uiFixture=1'+('&softwareCorrectness=1' if correctness else ''))
     page.wait_for_function('window.__MULTI_READY===true',timeout=60000)
     snap=lambda:page.evaluate(SNAP)
     first=snap();need(correctness or first['witness']['physicalCandidate'],'physical GPU gate')
     initial=first['backend']
     def wait(test):
      page.wait_for_function('()=>{const s=('+SNAP+')();return '+test+'}',timeout=30000)
      return snap()
     def checkpoint(name):
      s=snap();r=s['runtime'];b=s['backend'];u=s['ui'];pl=s['player']
      row['checkpoints'].append({'name':name,**s});save()
      need(r['status']=='ready' and not r['failure'] and not r['fullWorld'],'runtime status')
      need(u['canvases']==1 and not u['legacy'] and u['uiHosts']==1,'single native canvas/original UI')
      need(r['scheduler']['submitted']==r['submitted']==b['frames'] and r['scheduler']['simulated']==r['updateCount'],'single shared scheduler evidence')
      need(all(b[k]==initial[k] for k in ('uploads','uploadedPixels','pages')),'immutable native uploads')
      need(u['nativeCursorWitness']==u['realmMouse'],'native cursor ownership')
      if u['nativeCursorWitness']:need(pl['avatarPresented'] and pl['riders']==1 and not pl['overlay'],'cursor hidden without native body')
      if pl['overlay']=='dailyDive':need(pl['riders']==0 and not u['nativeCursorWitness'],'duplicate native avatar while guide owns')
      page.screenshot(path=str(out/f'{w}-{name}.png'),scale='css');save();return s
     host=page.locator('#daily-deep-dive');trigger=host.locator('.trigger');menu=host.locator('dialog#dive-menu');mail=page.locator('dialog[aria-labelledby=title]')
     def reset():
      for d in (menu,mail):
       if d.evaluate('e=>e.open'):page.keyboard.press('Escape')
      expect(menu).to_be_hidden();expect(mail).to_be_hidden();wait('s.player.overlay===null && !s.mailbox.mailbox.open')
     checkpoint('boot')
     # The actual original font must render its own glyphs, not just appear in
     # computed CSS family. Confirm the actual canonical local HTTP bytes too.
     try:
      box=trigger.bounding_box();need(box,'source trigger bounds');x,y=box['x']+box['width']/2,box['y']+box['height']/2
      if touch:page.touchscreen.tap(x,y)
      else:page.mouse.move(x,y)
      expect(menu).to_be_visible();wait("s.player.overlay==='dailyDive'")
      page.wait_for_function("()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').classList.contains('settled')")
      page.evaluate('document.fonts.ready.then(()=>true)')
      cdp=context.new_cdp_session(page);cdp.send('DOM.enable');cdp.send('CSS.enable')
      todo=[cdp.send('DOM.getDocument',{'depth':-1,'pierce':True})['root']];title=None
      while todo:
       n=todo.pop();a=dict(zip(n.get('attributes',[])[::2],n.get('attributes',[])[1::2]))
       if a.get('id')=='dive-title':title=n['nodeId'];break
       for k in ('children','shadowRoots','pseudoElements'):todo.extend(n.get(k,[]))
      need(title is not None,'actual original title node')
      row['platformTitleFonts']=cdp.send('CSS.getPlatformFontsForNode',{'nodeId':title})['fonts']
      row['computedTitleFamily']=menu.locator('h2').evaluate('e=>getComputedStyle(e).fontFamily')
      row['fontResponses']=[{'status':r.status,'path':r.url.removeprefix(base+'/Site/'),'bytes':len(r.body()),'sha256':sha(r.body())} for r in fontResponses]
      save()
      need('DynaPuff' in row['computedTitleFamily'],'original CSS face family changed')
      need(row['fontResponses'] and all(r['status']==200 and r['bytes']==37572 and r['sha256']=='4f9a62727b77aa488e270f594ecbae23a385e88167b4df19456b3755602cf2f2' for r in row['fontResponses']),'canonical DynaPuff bytes not requested through native route')
      fonts=row['platformTitleFonts'];need(any('dynapuff' in (v.get('familyName','')+' '+v.get('postScriptName','')).lower().replace(' ','') and v.get('isCustomFont') and v.get('glyphCount',0)>0 for v in fonts) and all(v.get('isCustomFont') and 'dynapuff' in (v.get('familyName','')+' '+v.get('postScriptName','')).lower().replace(' ','') for v in fonts if v.get('glyphCount',0)>0),'actual title glyphs fall back from original DynaPuff')
      row['fontPass']=True;checkpoint('original-font')
     except Exception as e:row['errors'].append({'case':'font','reason':repr(e)});save()
     finally:reset()
     if touch:
      try:
       # Raw trusted canvas event observation; never synthesize DOM click.
       # Capture before original runtime callback so exact browser pointer
       # identity and normal direct-contact leave contract are observed.
       page.evaluate("""()=>{window.__directTouchTrace=[];const c=document.querySelector('canvas');
       for(const type of ['pointerdown','pointerup','gotpointercapture','lostpointercapture','pointerout','pointerleave','pointercancel','click'])c.addEventListener(type,e=>window.__directTouchTrace.push({type:e.type,clientX:e.clientX,clientY:e.clientY,pointerId:e.pointerId,pointerType:e.pointerType,button:e.button,buttons:e.buttons,isPrimary:e.isPrimary,isTrusted:e.isTrusted,relatedTargetNull:e.relatedTarget===null,timeStamp:e.timeStamp,received:performance.now()}),{capture:true});}""")
       before=snap();x,y=before['targets']['mailbox'];v=before['view'];sx,sy=v['left']+x*v['unit'],v['top']+y*v['unit'];page.touchscreen.tap(sx,sy)
       # Store actual browser ordering even if source still fails.
       row['directTouchTrace']=page.evaluate('window.__directTouchTrace');save()
       trace=row['directTouchTrace'];indexes={type:[i for i,e in enumerate(trace) if e['type']==type] for type in ('pointerdown','pointerup','pointerleave','click','pointercancel')}
       need(all(len(indexes[k])==1 for k in ('pointerdown','pointerup','pointerleave','click')) and not indexes['pointercancel'],'exact ordinary direct-touch event transaction not observed')
       a,b,l,c=(trace[indexes[k][0]] for k in ('pointerdown','pointerup','pointerleave','click'))
       need(indexes['pointerdown'][0]<indexes['pointerup'][0]<indexes['pointerleave'][0]<indexes['click'][0],'actual up-to-implicit-leave-to-click ordering')
       need(all(e['isTrusted'] and e['pointerType']=='touch' and e['pointerId']==a['pointerId'] for e in (a,b,l,c)) and a['isPrimary'] and b['isPrimary'] and l['isPrimary'],'actual accepted direct-contact identity')
       need(a['button']==b['button']==c['button']==0 and l['button'] in (-1,0) and l['buttons']==0 and l['relatedTargetNull'],'actual normal implicit no-buttons/null-related-target leave')
       need(0<=l['timeStamp']-b['timeStamp']<=500 and 0<=c['timeStamp']-b['timeStamp']<=500 and 0<=c['received']-b['received']<=500,'actual bounded accepted direct contact completion')
       expect(mail).to_be_visible();s=wait("s.player.overlay==='mailbox' && s.mailbox.mailbox.open && s.mailbox.domOpen && !s.ui.nativeCursorWitness")
       need(s['runtime']['hitActions']==before['runtime']['hitActions']+1,'trusted touch mailbox route did not commit exactly once')
       need(s['runtime']['rejectedInput']==before['runtime']['rejectedInput'] and s['mailbox']['mailbox']['motionAt'] is None,'touch reduced motion/identity gate')
       checkpoint('touch-mailbox-open');reset();s=checkpoint('touch-mailbox-close');need(s['runtime']['hitActions']==before['runtime']['hitActions']+1 and not s['ui']['nativeCursorWitness'],'touch once-consumed and native fallback on close')
       row['touchPass']=True
      except Exception as e:
       row['errors'].append({'case':'actual-touch-mailbox','reason':repr(e)});row['directTouchTrace']=page.evaluate('window.__directTouchTrace??[]');save()
     need(not row['pageErrors'] and not row['badResponses'],'browser/asset errors')
    except Exception as e:row['errors'].append({'case':'fatal targeted cohort','reason':repr(e)});save()
    finally:
     row['completed']=True;save();context.close()
   browser.close()
  proof['completed']=True;proof['targetedPass']=all(r['fontPass'] and (r['touchPass'] is True if r['touch'] else True) and not r['errors'] and not r['pageErrors'] and not r['badResponses'] for r in proof['rows'])
  if not proof['targetedPass']:raise AssertionError('Targeted font/touch correctness HOLD')
 except Exception as e:proof['errors'].append(repr(e));raise
 finally:save();server.shutdown();server.server_close()
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--root',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);p.add_argument('--source',required=True);p.add_argument('--correctness-only',action='store_true');a=p.parse_args();run(a.root.resolve(),a.out.resolve(),a.source,a.correctness_only)
