"""Inventory post-ready immutable native art for a conservative band plan.
Read-only experiment: never alters page composition or claims FPS gains.
"""
from argparse import ArgumentParser
from pathlib import Path
import json,subprocess
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact

# Static under ordinary use after room startup. Editing, visibility and
# source changes still require restoring original source presentation.
IMMUTABLE=(
 'deck-underside','dome-crown','dome-harness','cherry-soil','cherry-soil-apron',
 'pond-bank-weathering','study-rug','garden-carpet','garden-table',
 'lab-lining','lab-mat','lab-shadow','lab-bin','lab-planter','gallery-print',
 'portrait','lounge-books','lab-shelf','lounge-media-bay','lounge-wii-console','lounge-snes-console'
)

def inspect(root,out):
    server=server_for(root)
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch();result={'artifact':artifact(root),'browser':browser.version,'profiles':{}}
            for profile,dpr in [('detail',2),('light',2.5)]:
                ctx=browser.new_context(viewport={'width':1536,'height':791},device_scale_factor=dpr,reduced_motion='reduce')
                page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
                page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render={profile}&input=frame&kitchenMasonry=baked',wait_until='domcontentloaded')
                page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=90000)
                page.wait_for_timeout(500)
                rows=page.evaluate("""({allow,scale})=>{const stage=document.querySelector('#layered-stage'),base=stage.getBoundingClientRect(),u=1344/base.width*scale;
                    const all=[...stage.children].map((el,i)=>{const s=getComputedStyle(el),r=el.getBoundingClientRect();
                     const key=el.id?.replace(/^layered-/,'')||'native-'+i,draw=el.tagName==='CANVAS'||el.tagName==='IMG';
                     const visible=!el.hidden&&s.display!=='none'&&s.visibility==='visible'&&Number(s.opacity)>0&&r.width>0&&r.height>0;
                     const special=(s.filter&&s.filter!=='none')||(s.maskImage&&s.maskImage!=='none')||(s.mixBlendMode&&s.mixBlendMode!=='normal')||(s.animationName&&s.animationName!=='none');
                     let z=s.zIndex==='auto'?0:Number(s.zIndex);if(!Number.isFinite(z))z=0;
                     const hasContent=draw||!!el.querySelector('img,canvas')||s.backgroundImage!=='none';
                     const bounds=[Math.floor((r.left-base.left)*u)-2,Math.floor((r.top-base.top)*u)-2,Math.ceil((r.right-base.left)*u)+2,Math.ceil((r.bottom-base.top)*u)+2];
                     return {id:key+'-'+i,source:key,bounds,z,i,kind:el.tagName,visible,hasContent,opaque:Number(s.opacity)===1,
                        immutable:draw&&allow.includes(key)&&!special,barrier:!draw||!!special,sourcePixels:draw?(el.tagName==='IMG'?el.naturalWidth*el.naturalHeight:el.width*el.height):0,
                        filter:s.filter,mask:s.maskImage,animation:s.animationName};});
                    // Cursor/effects/accessibility/native shadow receivers are
                    // deliberately barriers, not flattened. Their dynamic
                    // full lifecycle is not certified by this resting inventory.
                    return all.filter(r=>r.visible&&r.hasContent).sort((a,b)=>a.z-b.z||a.i-b.i); }""",{'allow':IMMUTABLE,'scale':2 if profile=='detail' else 1})
                assert not errors,errors
                planfile=Path(__file__).resolve().parents[1]/'labs/render-bands/band-plan.mjs'
                js="""import {planStaticBands} from './labs/render-bands/band-plan.mjs';let s='';for await(const c of process.stdin)s+=c;console.log(JSON.stringify(planStaticBands(JSON.parse(s),{maxUnionRatio:1.15})));"""
                plan=json.loads(subprocess.run(['node','--input-type=module','-e',js],cwd=planfile.parents[2],input=json.dumps(rows),text=True,check=True,capture_output=True).stdout)
                result['profiles'][profile]={'ordered':rows,'plan':plan}
                print(profile,json.dumps({k:plan[k] for k in ('immutableCount','nativeCount','surfacesBefore','surfacesAfter','bandPixels')}),flush=True)
                ctx.close()
            browser.close()
            out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(result,indent=2)+'\n')
    finally:server.shutdown();server.server_close()
if __name__=='__main__':
    p=ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args();inspect(a.root.resolve(),a.output)
