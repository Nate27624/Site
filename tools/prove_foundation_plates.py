"""Prove whether large immutable architecture images can share actual
viewport-registered static plates without moving dynamic objects through
their depth. No runtime install, no screenshot-based reconstruction.
"""
import argparse,json,math
from io import BytesIO
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from check_native_bistro_fidelity import GATE,diff,QUERY
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='4f5aa7640429',info
server=server_for(a.root.resolve());samples=[]
groups={'foundation':['deck-underside','house','kitchen-foundation'],'sky-dome':['sky','dome-crown','dome']}
# Closure preserves source z ordering and exact object-fit/axis transform.
# Native source pixels, never an existing whole-screen screenshot, feed
# one immutable plate. Each interleaving native surface remains a barrier
# unless the moved member's *actual authored alpha* is absent within its
# entire conservative source rectangle plus guard.
INIT=r"""({name,ids})=>{
 const stage=document.querySelector('#layered-stage'),s=stage.getBoundingClientRect(),d=devicePixelRatio;
 const children=[...stage.children].map((el,i)=>{const c=getComputedStyle(el),r=el.getBoundingClientRect();return {el,i,z:Number(c.zIndex)||0,r,c,visible:!el.hidden&&c.visibility==='visible'&&c.display!=='none'&&Number(c.opacity)>0&&r.width>0&&r.height>0};}).filter(x=>x.visible).sort((a,b)=>a.z-b.z||a.i-b.i);
 const members=ids.map(id=>children.find(x=>x.el.id==='layered-'+id));
 if(members.some(x=>!x))throw Error('Missing visible static member '+name);
 const chosen=new Set(members),ordered=children.filter(x=>chosen.has(x)),min=children.indexOf(ordered[0]),max=children.indexOf(ordered.at(-1));
 const containsContent=x=>x.el.matches('canvas,img,svg')||x.el.querySelector('canvas,img,svg')||x.c.backgroundImage!=='none'||x.c.backgroundColor!=='rgba(0, 0, 0, 0)';
 const snap=r=>{const x=Math.round(r.left),y=Math.round(r.top);return [x,y,Math.round(r.right)-x,Math.round(r.bottom)-y];};
 for(const x of ordered){
  const c=x.c,m=new DOMMatrix(c.transform==='none'?'matrix(1,0,0,1,0,0)':c.transform);
  if(!x.el.matches('canvas,img')||c.opacity!=='1'||c.filter!=='none'||c.mixBlendMode!=='normal'||c.clipPath!=='none'||c.maskImage!=='none'||c.animationName!=='none'||m.b||m.c||m.a<=0||m.d<=0||!m.is2D||x.el.tagName==='IMG'&&!['fill','cover','contain'].includes(c.objectFit))throw Error('Unsupported static geometry '+x.el.id+' '+c.objectFit);
 }
 function paint(g,x,baseX,baseY,sx,sy){
  const [l,t,w,h]=snap(x.r),el=x.el;
  if(el.tagName==='IMG'&&['cover','contain'].includes(x.c.objectFit)){
   if(x.c.objectPosition!=='50% 50%')throw Error('Non-centered object fit');
   // Fit in the original untransformed CSS box, then apply the visible
   // axis-aligned transform registration exactly once.
   const ow=parseFloat(x.c.width),oh=parseFloat(x.c.height),ratio=(x.c.objectFit==='cover'?Math.max:Math.min)(ow/el.naturalWidth,oh/el.naturalHeight);
   if(x.c.objectFit==='cover'){
    const cw=ow/ratio,ch=oh/ratio;
    g.drawImage(el,(el.naturalWidth-cw)/2,(el.naturalHeight-ch)/2,cw,ch,(l-baseX)*sx,(t-baseY)*sy,w*sx,h*sy);
   }else{
    const dw=el.naturalWidth*ratio/ow*w,dh=el.naturalHeight*ratio/oh*h;
    g.drawImage(el,(l+(w-dw)/2-baseX)*sx,(t+(h-dh)/2-baseY)*sy,dw*sx,dh*sy);
   }
  }else g.drawImage(el,(l-baseX)*sx,(t-baseY)*sy,w*sx,h*sy);
 }
 function intersectsAlpha(x,anchor){
  const l=Math.floor(Math.max(x.r.left,anchor.r.left-3)),t=Math.floor(Math.max(x.r.top,anchor.r.top-3)),r=Math.ceil(Math.min(x.r.right,anchor.r.right+3)),b=Math.ceil(Math.min(x.r.bottom,anchor.r.bottom+3));
  if(r<=l||b<=t)return false;
  // Inspect at physical backing resolution, retaining every positive alpha.
  // Unknown moving CSS transform/effects remain hard barriers.
  const c=document.createElement('canvas');c.width=Math.ceil((r-l)*d);c.height=Math.ceil((b-t)*d);
  const g=c.getContext('2d',{willReadFrequently:true});paint(g,x,l,t,c.width/(r-l),c.height/(b-t));
  const a=g.getImageData(0,0,c.width,c.height).data;for(let i=3;i<a.length;i+=4)if(a[i])return true;return false;
 }
 const anchor=ordered.at(-1),slot=name==='sky-dome'?min:max,barriers=[];
 for(const x of ordered){
  const index=children.indexOf(x),lo=Math.min(index,slot),hi=Math.max(index,slot);
  for(let j=lo+1;j<hi;j++){
   const q=children[j];if(chosen.has(q)||!containsContent(q))continue;
   if(q.c.animationName!=='none'||q.c.filter!=='none'||q.c.mixBlendMode!=='normal'||intersectsAlpha(x,q))barriers.push({member:x.el.id,other:q.el.id||q.el.className,z:q.z});
  }
 }
 if(barriers.length)return {name,barriers,qualified:false};
 const l=Math.max(0,Math.floor(Math.min(...ordered.map(x=>x.r.left)))),t=Math.max(0,Math.floor(Math.min(...ordered.map(x=>x.r.top)))),r=Math.min(innerWidth,Math.ceil(Math.max(...ordered.map(x=>x.r.right)))),b=Math.min(innerHeight,Math.ceil(Math.max(...ordered.map(x=>x.r.bottom))));
 const c=document.createElement('canvas');c.id='proof-immutable-'+name;c.width=Math.round((r-l)*d);c.height=Math.round((b-t)*d);
 const g=c.getContext('2d'),sx=c.width/(r-l),sy=c.height/(b-t);
 for(const x of ordered)paint(g,x,l,t,sx,sy);
 const at=children[slot];
 Object.assign(c.style,{position:'absolute',left:l-s.left+'px',top:t-s.top+'px',width:r-l+'px',height:b-t+'px',zIndex:String(at.z),pointerEvents:'none'});
 c.setAttribute('aria-hidden','true');
 const prior=ordered.map(x=>[x.el,x.el.style.visibility]);
 if(slot===min)at.el.before(c);else at.el.after(c);
 for(const [el] of prior)el.style.visibility='hidden';
 window.restoreFoundationPlate=()=>{c.remove();for(const [el,v] of prior)el.style.visibility=v;};
 return {name,qualified:true,barriers,memberIds:ordered.map(x=>x.el.id),backing:[c.width,c.height],box:[l,t,r,b],z:at.z,presentedBefore:ordered.length,presentedAfter:1,sourcePixels:ordered.reduce((n,x)=>n+(x.el.naturalWidth??x.el.width)*(x.el.naturalHeight??x.el.height),0)};
}"""
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome')
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script(GATE);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   try:
    page.goto(f'http://127.0.0.1:{server.server_port}/?{QUERY}',wait_until='domcontentloaded',timeout=120000)
    page.wait_for_function("()=>{const s=document.querySelector('#layered-stage');return s.dataset.scenePainted==='true'&&s.dataset.kitchenPresentation==='settled'}",timeout=90000)
    stage=page.locator('#layered-stage');rect=stage.bounding_box()
    for pose in ('idle','movement','pond-feed'):
     if pose=='movement':
      for x,y in [(620,420),(240,340),(1090,370),(600,570)]:page.mouse.move(rect['x']+x*rect['width']/1344,rect['y']+y*rect['height']/756);page.wait_for_timeout(100)
     if pose=='pond-feed':
      page.mouse.click(rect['x']+298*rect['width']/1344,rect['y']+574*rect['height']/756);page.wait_for_timeout(200)
     page.evaluate("document.getAnimations().forEach(a=>a.pause())")
     page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
     shot=lambda:Image.open(BytesIO(page.screenshot(scale='device',timeout=30000))).convert('RGB')
     x=shot()
     for name,ids in groups.items():
      r=page.evaluate(INIT,{'name':name,'ids':ids});r.update(shape=shape,pose=pose)
      if r['qualified']:
       page.wait_for_timeout(150);y=shot();l,t,rr,bb=r['box'];crop=(max(0,math.floor(l*dpr)),max(0,math.floor(t*dpr)),min(x.width,math.ceil(rr*dpr)),min(x.height,math.ceil(bb*dpr)))
       r['full']=diff(x,y);r['close']=diff(x.crop(crop),y.crop(crop))
       r['pass']=r['full']['mean']<.25 and r['close']['mean']<3.5 and r['close']['fractionAbove10']<.15
       x.save(a.out/f'{name}-{shape}-{pose}-native.png');y.save(a.out/f'{name}-{shape}-{pose}-plate.png')
       page.evaluate("restoreFoundationPlate()")
      samples.append(r);print(r,flush=True)
     page.evaluate("window.freezeAuthoredFrame=false;document.getAnimations().forEach(a=>a.play())")
    assert not errors,errors
   finally:page.close()
  browser.close()
finally:
 result={'artifact':info,'physicalDeviceVerified':False,'samples':samples}
 (a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');server.shutdown();server.server_close()
assert len(samples)==12
qualified=[name for name in groups if all(x.get('pass') for x in samples if x['name']==name)]
print('QUALIFIED',qualified);assert qualified,'No foundation plate qualified'
