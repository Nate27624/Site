"""Read-only pixel proof for candidate hosted texture dirty regions."""
import json,argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--output',type=Path,required=True);a=p.parse_args();root=Path(__file__).resolve().parents[1];server=server_for(root);results=[]
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch()
  for profile,density in [('light',1),('detail',2)]:
   page=browser.new_page(viewport={'width':1280,'height':720});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render={profile}&input=frame&kitchenMasonry=baked',wait_until='domcontentloaded');page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=90000);page.wait_for_timeout(750)
   page.evaluate("""async d=>{const {petalsDirtyRect}=await import('/src/rooms/pond/shore.js'),{tableLightDirtyRect}=await import('/src/rooms/lounge/media.js'),{portalVortexDirtyRect}=await import('/src/rooms/kitchen/kitchen-legacy-motion.js');const stage=document.querySelector('#layered-stage'),bySize=(w,h)=>[...stage.children].find(c=>c.tagName==='CANVAS'&&!c.id&&c.width===w*d&&c.height===h*d);window.candidateSurfaces={petals:bySize(260,241),table:bySize(300,216),portal:document.querySelector('canvas[data-motion=portal-vortex]')};window.candidateRects={petals:petalsDirtyRect.map(v=>v*d),table:tableLightDirtyRect.map(v=>v*d),portal:portalVortexDirtyRect.map(v=>v*d)};window.candidateProof={};for(const [id,c] of Object.entries(candidateSurfaces)){if(!c)throw Error('Missing '+id);candidateProof[id]={size:[c.width,c.height],rect:candidateRects[id],outsideAlpha:0,outsideChanged:0,insideChanged:0,samples:0,prev:null,bounds:[c.width,c.height,-1,-1]};}window.sampleCandidateProof=()=>{for(const [id,c] of Object.entries(candidateSurfaces)){const proof=candidateProof[id],[x,y,w,h]=proof.rect,p=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let j=0;j<c.height;j++)for(let i=0;i<c.width;i++){const k=(j*c.width+i)*4,out=i<x||i>=x+w||j<y||j>=y+h,a=p[k+3];if(a){proof.bounds[0]=Math.min(proof.bounds[0],i);proof.bounds[1]=Math.min(proof.bounds[1],j);proof.bounds[2]=Math.max(proof.bounds[2],i);proof.bounds[3]=Math.max(proof.bounds[3],j);}if(out&&a)proof.outsideAlpha++;if(proof.prev&&p.subarray(k,k+4).some((v,n)=>v!==proof.prev[k+n])){if(out)proof.outsideChanged++;else proof.insideChanged++;}}proof.prev=p.slice();proof.samples++;}};}""",density)
   for i in range(18):
    if i in (3,6,10):
     selector={3:'#layered-blossom-tree',6:'#layered-coffee-table',10:'canvas[data-motion=portal-vortex]'}[i];box=page.locator(selector).bounding_box();page.mouse.click(box['x']+box['width']*.5,box['y']+box['height']*.5)
    page.evaluate('window.sampleCandidateProof()');page.wait_for_timeout(180)
   proof=page.evaluate("""()=>Object.fromEntries(Object.entries(candidateProof).map(([id,p])=>{const {prev,...rest}=p;return [id,rest]}))""");record={'profile':profile,'proof':proof,'errors':errors};results.append(record);a.output.write_text(json.dumps(results,indent=2)+'\n');print(json.dumps(record),flush=True);assert not errors and all(v['outsideChanged']==0 and v['insideChanged']>0 for v in proof.values()) and proof['petals']['outsideAlpha']==0 and proof['table']['outsideAlpha']==0,record;page.close()
  browser.close()
finally:server.shutdown();server.server_close()
