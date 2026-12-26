"""Browser interaction regression tests. Requires playwright and Chromium.
Run from repository root: python tests/test_browser.py
Set SITE_CHROMIUM to a system Chromium executable if needed.
"""
import base64
from datetime import datetime, timezone, timedelta
import json
import os
from io import BytesIO
from PIL import Image
from pathlib import Path
from urllib.parse import urlsplit, unquote
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
if root.name == 'tests':
    root = root.parent
png = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP6kAAAAASUVORK5CYII=')
checks = 0

def check(value):
    global checks
    assert value
    checks += 1

with sync_playwright() as p:
    options = {'executable_path': os.environ['SITE_CHROMIUM']} if 'SITE_CHROMIUM' in os.environ else {}
    browser = p.chromium.launch(**options)
    page = browser.new_page(viewport={'width': 1200, 'height': 900})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    # Default to isolated logic; optionally serve exact checked-out image bytes.
    real_art = os.environ.get('SITE_REAL_ART') == '1'
    screenshot_dir = os.environ.get('SITE_SCREENSHOTS')
    missing = []
    def asset(route):
        path = (root / unquote(urlsplit(route.request.url).path).lstrip('/')).resolve()
        if not real_art:
            route.fulfill(body=png, content_type='image/png', headers={'Access-Control-Allow-Origin':'*'})
        elif not path.is_relative_to(root / 'assets') or not path.is_file():
            missing.append(str(path))
            route.fulfill(status=404)
        else:
            route.fulfill(path=path, headers={'Access-Control-Allow-Origin':'*'})
    def engine_module(route):
        path = (root / unquote(urlsplit(route.request.url).path).lstrip('/')).resolve()
        if not (path.is_relative_to(root / 'legacy/engine') or path.is_relative_to(root / 'src')) or not path.is_file():
            route.fulfill(status=404)
        else:
            route.fulfill(path=path, content_type='text/css' if path.suffix=='.css' else 'text/javascript', headers={'Access-Control-Allow-Origin':'*'})
    def lab_file(route):
        path=(root / unquote(urlsplit(route.request.url).path).lstrip('/')).resolve()
        if not path.is_relative_to(root/'art-lab') or not path.is_file():
            route.fulfill(status=404)
        else:
            route.fulfill(path=path, headers={'Access-Control-Allow-Origin':'*'})
    # All network paths in this fixture are local. Unknown URLs must not
    # wait on DNS or accidentally fetch from the Internet.
    page.context.route('https://site.test/**',lambda route:route.abort())
    page.context.route('**/art-lab/**',lab_file)
    page.context.route('**/legacy/engine/**', engine_module)
    page.context.route('**/src/**', engine_module)
    page.route('**/assets/**', asset)
    if real_art:
        # Exercise the actual homepage URL, not the standalone stair demo.
        candidate = browser.new_page(viewport={'width': 1200, 'height': 900})
        candidate_errors = []
        candidate.on('pageerror', lambda e: candidate_errors.append(e.stack or str(e)))
        candidate.route('https://site.test/**',lambda route:route.abort())
        candidate.route('**/art-lab/**',lab_file)
        candidate.route('**/legacy/engine/**', engine_module)
        candidate.route('**/src/**', engine_module)
        candidate.route('**/assets/**', asset)
        candidate.route('https://site.test/?view=full&stairs=independent',
                        lambda route: route.fulfill(path=root/'index.html', content_type='text/html'))
        candidate.goto('https://site.test/?view=full&stairs=independent',wait_until='domcontentloaded',timeout=90000)
        candidate.wait_for_function("document.querySelector('#scene').dataset.stairArtwork==='independent'",timeout=90000)
        check(candidate.locator('#independent-stair-base').count()==1)
        check(candidate.evaluate("""()=>!occluderBounds.some(stairForegroundObject)
            && !!independentStairs && !!document.querySelector('#search-form')"""))
        check(candidate.evaluate("""()=>{const layer=document.createElement('div');
            const rect={left:365,right:480,top:255,bottom:435};
            drawIndependentStairRails(layer,422.5,354,rect);
            const c=layer.querySelector('canvas'),g=c.getContext('2d');
            const expected=independentStairs.front.getContext('2d').getImageData(730,Math.floor(255*941/471),c.width,c.height).data;
            const actual=g.getImageData(0,0,c.width,c.height).data;
            return actual.some((v,i)=>i%4===3&&v>0) && actual.every((v,i)=>v===expected[i]);
        }"""))
        check(candidate.evaluate("""()=>{const l=document.createElement('div');
            const rect={left:365,right:480,top:255,bottom:435};
            drawIndependentStairRails(l,462.5,376,rect);
            return l.querySelector('canvas').hidden;
        }"""))
        # Same upper corner, different travel history; actual cross-rail
        # movement fades independently of normal foreground overlap.
        check(candidate.evaluate("""()=>{const xy=(t,u)=>[423-56*t+46*(u+.5),311+79*t+15*(u+.5)];
            const step=(s,t,u)=>advanceStairTravel(s,...xy(t,u));
            const down=step(step(emptyStairTravel(),-.15,.45),.05,.45);
            const up=step(step(emptyStairTravel(),.25,.45),.05,.45);
            if(down.direction!=='down'||up.direction!=='up')return false;
            if(!stairRailVisibility(...xy(.05,.45),down.direction).showFront||
                stairRailVisibility(...xy(.05,.45),up.direction).showFront)return false;
            for(const edge of [-.5,.5])for(const sign of [-1,1]){
                let state=step(emptyStairTravel(),.5,edge+sign*.22);
                state=step(state,.5,edge+sign*.03);
                if(state.rail!==edge||state.crossed)return false;
                state=step(state,.5,edge-sign*.03);
                if(state.rail!==edge||!state.crossed)return false;
                state=step(state,.5,edge-sign*.22);
                if(state.rail!==null)return false;
            }
            return true;
        }"""))
        check(candidate.evaluate("""()=>{const cursor=document.getElementById('cursor-bot');resetStairTravel(cursor);
            const xy=(t,u)=>[423-56*t+46*(u+.5),311+79*t+15*(u+.5)];
            updateStairTravel(...xy(.5,.25),cursor,true);updateStairTravel(...xy(.5,.47),cursor,true);
            const faded=cursor.dataset.stairFade==='active';
            updateStairTravel(...xy(.5,.75),cursor,true);
            return faded && cursor.dataset.stairFade==='active';
        }"""))
        candidate.wait_for_function("document.getElementById('cursor-bot').dataset.stairFade==='clear'")
        candidate.evaluate("resetStairTravel(document.getElementById('cursor-bot'))")
        # The lower terminal post must not occlude actors beyond the flight.
        check(candidate.evaluate("""()=>{const xy=(t,u)=>[423-56*t+46*(u+.5),311+79*t+15*(u+.5)];
            const layer=document.createElement('div'),rect={left:360,right:480,top:340,bottom:440};
            for(const d of [null,'up','down']){
                drawIndependentStairRails(layer,...xy(.85,.4),rect,d);
                if(layer.querySelector('canvas').hidden)return false;
                for(const side of [-.65,0,.4,.55]){
                    drawIndependentStairRails(layer,...xy(1.08,side),rect,d);
                    if(!layer.querySelector('canvas').hidden)return false;
                }
            }
            drawIndependentStairRails(layer,...xy(.97,.45),rect,'up');
            if(!layer.querySelector('canvas').hidden)return false;
            drawIndependentStairRails(layer,...xy(.97,.45),rect,'down');
            return !layer.querySelector('canvas').hidden;
        }"""))
        # The lower landing contact is the wheel, not the mouse anchor.
        check(candidate.evaluate("""()=>{const x=423-56*.97+46*.95,y=311+79*.97+15*.95;
            return stairRailVisibility(x,y,'down').showFront &&
                !stairRailVisibility(x,y,'down',y+4).showFront;
        }"""))
        # Visibility smoke regression: exercise real pointer events and
        # ensure the cursor survives the stair/landing round trip.
        for x,y in [(310,319),(422,354),(400,425),(310,319)]:
            candidate.locator('#scene').evaluate("""(e,[x,y])=>{const r=e.getBoundingClientRect();
                e.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',bubbles:true,clientX:r.left+x/835*r.width,clientY:r.top+y/471*r.height}));
            }""",[x,y])
            check(candidate.locator('#cursor-bot').is_visible())
            check(candidate.locator('#cursor-bot').evaluate("""e=>!e.style.clipPath &&
                getComputedStyle(e).visibility==='visible' && Number(getComputedStyle(e).opacity)>0 &&
                e.querySelector('.bot-shell').getBoundingClientRect().width>0"""))
        assert not candidate_errors, candidate_errors
        check(not candidate_errors)
        # While Shift is held, erase must immediately affect the independent
        # rail overlay even before the draft is compiled on Shift release.
        check(candidate.evaluate("""()=>{const layer=document.createElement('div');
            const rect={left:365,right:480,top:255,bottom:435};
            drawIndependentStairRails(layer,422.5,354,rect);
            const c=layer.querySelector('canvas'),g=c.getContext('2d');
            const before=g.getImageData(0,0,c.width,c.height).data;
            const k=before.findIndex((v,i)=>i%4===3&&v===255);
            if(k<0)return false;
            const x=((k-3)/4)%c.width+730,y=Math.floor((k-3)/4/c.width)+Math.floor(255*941/471);
            const edit=draftMask.g, saved=edit.getImageData(x,y,1,1);
            try{
                draftMask.editing=true;draftMask.previewRevision++;
                edit.save();edit.setTransform(1,0,0,1,0,0);edit.clearRect(x,y,1,1);edit.restore();
                drawIndependentStairRails(layer,422.5,354,rect);
                const after=g.getImageData(0,0,c.width,c.height).data;
                if(after[k]!==0)return false;
                edit.putImageData(saved,x,y);draftMask.previewRevision++;
                drawIndependentStairRails(layer,422.5,354,rect);
                return g.getImageData(0,0,c.width,c.height).data[k]===255;
            }finally{edit.putImageData(saved,x,y);draftMask.editing=false;}
        }"""))
        if screenshot_dir:
            Path(screenshot_dir).mkdir(parents=True,exist_ok=True)
            candidate.screenshot(path=str(Path(screenshot_dir)/'independent-stairs-home.png'))
        assert not candidate_errors, candidate_errors
        check(not candidate_errors)
        candidate.close()
        # Real source art: four independent rail families alongside the new stairs.
        rails = browser.new_page(viewport={'width': 1200, 'height': 900})
        rail_errors = []
        rails.on('pageerror', lambda e: rail_errors.append(str(e)))
        rails.route('https://site.test/**',lambda route:route.abort())
        rails.route('**/art-lab/**',lab_file)
        rails.route('**/legacy/engine/**', engine_module)
        rails.route('**/src/**', engine_module)
        rails.route('**/assets/**', asset)
        rail_url = 'https://site.test/?view=full&stairs=independent&rails=independent'
        rails.route(rail_url, lambda route: route.fulfill(path=root/'index.html', content_type='text/html'))
        rails.goto(rail_url,wait_until='domcontentloaded',timeout=90000)
        rails.wait_for_function("scene.dataset.depthRefined==='true' && scene.dataset.railArtwork==='independent'",timeout=90000)
        check(rails.evaluate("""()=>railFamilies.every(n=>JSON.parse(scene.dataset.railPixels)[n]>0)
            && independentRailParts.size>=30 && !!independentStairs"""))
        check(rails.evaluate("""async()=>{const image=new Image();image.src='assets/environments/house-clean-v1.png';await image.decode();
            const artW=image.naturalWidth,artH=image.naturalHeight,source=document.createElement('canvas');
            source.width=artW;source.height=artH;const g=source.getContext('2d');g.drawImage(image,0,0);
            const nativePixels=g.getImageData(0,0,artW,artH).data;
            for(const [name,parts] of independentRailParts){
            const o=occluderByName.get(name);
            for(const p of parts)for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){
                const k=(j*p.w+i)*4;
                if(!p.pixels[k+3])continue;
                const x=(p.x+i+.5)*mapWidth/artW,y=(p.y+j+.5)*mapHeight/artH;
                if(!silhouetteContains(o,x,y))return false;
                const src=((p.y+j)*artW+p.x+i)*4;
                if([0,1,2,3].some(q=>p.pixels[k+q]!==nativePixels[src+q]))return false;
            }
        }return true;}"""))
        check(rails.evaluate("""()=>{for(const family of railFamilies){
            const group=occluderBounds.filter(o=>railFamily(o)===family&&independentRailObject(o));
            const top=occluderByName.get(family+'-top'),x=(top.minX+top.maxX)/2,y=contactDepth(top,x);
            const rect={left:Math.min(...group.map(o=>o.minX))-2,right:Math.max(...group.map(o=>o.maxX))+2,
                top:Math.min(...group.map(o=>o.minY))-2,bottom:Math.max(...group.map(o=>o.maxY))+2};
            const behind=contactOccluders(x,y-2,rect).filter(o=>group.includes(o));
            const front=contactOccluders(x,y+2,rect).filter(o=>group.includes(o));
            if(behind.length!==group.length||front.length||actorClipOccluders(behind).length)return false;
            const layer=document.createElement('div');drawIndependentRailings(layer,behind,rect);
            const c=layer.querySelector('canvas'),pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
            if(c.hidden||!pixels.some((v,i)=>i%4===3&&v>0)||!pixels.some((v,i)=>i%4===3&&v===0))return false;
            drawIndependentRailings(layer,front,rect);if(!c.hidden)return false;
        }return true;}"""))
        if screenshot_dir:
            rails.screenshot(path=str(Path(screenshot_dir)/'independent-railings-home.png'))
        check(not rail_errors)
        rails.close()
    page.clock.install(time=datetime(2026,12,21,12,tzinfo=timezone.utc))
    page.add_init_script('''window.framesRun=0; const orig=requestAnimationFrame;
        window.requestAnimationFrame=cb=>orig(t=>{window.framesRun++;cb(t)});''')
    legacy_url = 'https://site.test/?scene=legacy'
    page.route(legacy_url, lambda route: route.fulfill(path=root/'index.html', content_type='text/html'))
    page.route('**/art-lab/authored-lounge.js',
               lambda route: route.fulfill(path=root/'art-lab/authored-lounge.js',
                                           content_type='text/javascript'))
    page.clock.pause_at(datetime.fromtimestamp(page.evaluate("Date.now()")/1000,tz=timezone.utc)+timedelta(seconds=2))
    page.goto(legacy_url, wait_until="domcontentloaded")
    page.locator("#scene[data-engine-layers=modular]").wait_for(state="attached")
    check(page.evaluate("engineSceneModel.objects.length===spots.length && engineObjectAnimator.list().every(o=>o.animation.idle&&o.animation.reaction)"))
    pos = lambda: page.locator('#orbit').evaluate('(e)=>[e.style.left,e.style.top]')
    point = lambda name: page.evaluate("(name)=>{const e=document.createElement('span');e.style.left=points[name][0]+'%';e.style.top=points[name][1]+'%';return [e.style.left,e.style.top]}", name)
    check(page.evaluate("edges.every(([a,b])=>clearSegment(mapPoints[a],mapPoints[b]))"))
    check(page.evaluate("Object.values(mapPoints).every(walkable)"))
    check(page.evaluate("!walkable([203,357]) && !walkable([310,280]) && !walkable([20,20])"))
    check(page.locator('.actor-layer').count() == 3)
    check(page.locator('.actor-layer').first.evaluate("e=>getComputedStyle(e).pointerEvents==='none'"))
    check(page.evaluate("depth(320)>depth(200)"))
    check(page.locator('#orbit').evaluate("e=>Number(e.parentElement.style.zIndex)===depth(mapPoints.lounge[1])"))
    # Screenshot-derived regression: floor terracotta/grout must never be
    # treated as rail timber, including when a trace incorrectly covers it.
    check(page.evaluate("""()=>{const floor=[[230,178,162],[237,203,192],[248,155,112],[241,151,113],[241,156,118],[248,172,136],[220,151,117],[162,100,103],[235,165,136],[229,145,112],[223,134,103]];
        const timber=[[140,66,46],[218,112,47],[214,133,74],[129,63,53],[64,28,24],[218,126,77],[184,93,51],[120,64,44],[240,202,119],[117,65,53],[117,61,53],[98,34,19],[222,159,69],[251,195,66],[149,73,49],[149,67,51],[163,89,55]];
        return floor.every(c=>!railMaterialPixel(...c))&&timber.every(c=>railMaterialPixel(...c));}"""))
    check(page.evaluate("""()=>{const w=1670,h=941,rgba=new Uint8ClampedArray(w*h*4);
        const o={name:'test-rail-post',poly:[[100,100],[115,100],[115,120],[100,120]],minX:100,maxX:115,minY:100,maxY:120};
        for(let y=198;y<242;y++)for(let x=198;x<232;x++){
          const k=(y*w+x)*4;rgba.set(x>=210&&x<216?[140,66,46,255]:[241,151,113,255],k);}
        const m=railMaterialRows(o,rgba,w,h);o.detailRows=m.rows;
        return m.removed>0 && silhouetteContains(o,106,110)&&!silhouetteContains(o,102,110)&&!silhouetteContains(o,111,110)
            && stairForegroundStrips({...o,front:[[100,120],[115,120]]},w,h,rgba).every(p=>{
                for(let k=0;k<p.pixels.length;k+=4)if(p.pixels[k+3]&&!railMaterialPixel(...p.pixels.subarray(k,k+4)))return false;
                return true;});}"""))
    # Source-edge fitting must move a displaced flat contour toward an actual
    # boundary, but must not invent motion in a uniform image.
    check(page.evaluate("""()=>{const w=1670,h=941,rgba=new Uint8ClampedArray(w*h*4);
        const poly=[[100,100],[130,100],[130,130],[100,130]];
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
          const k=(y*w+x)*4,v=x>=203&&x<260&&y>=200&&y<260?220:20;
          rgba[k]=rgba[k+1]=rgba[k+2]=v;rgba[k+3]=255;
        }
        const q=sourceEdgeRefine(poly,rgba,w,h,2.5);
        const left=q.poly.filter(([x,y])=>x<104&&y>107&&y<123);
        if(q.changed<5||!left.length||left.some(([x])=>x<100||x>102.5)||!left.some(([x])=>x>100.5))return false;
        rgba.fill(100);
        return sourceEdgeRefine(poly,rgba,w,h,2.5).changed===0;
    }"""))
    if real_art:
        page.wait_for_function("document.getElementById('scene').dataset.depthRefined==='true'")
        if screenshot_dir:
            Path(screenshot_dir).mkdir(parents=True,exist_ok=True)
            # Preserve exact immutable reference alongside the actual compositor
            # screenshots, so reviewers can quantify registration errors.
            source = Image.open(root/'assets/environments/house-clean-v1.png')
            source.save(str(Path(screenshot_dir)/'depth-source.png'))
        check(page.evaluate("""()=>{const stats=JSON.parse(document.getElementById('scene').dataset.depthStats);
            return stats.length===occluderBounds.length&&stats.some(s=>s.adjusted>0)&&
            stats.every(s=>Number.isFinite(s.gain)&&s.adjusted>=0);}"""))
    # A phase on a different object must not switch off the couch behind it.
    check(page.evaluate("""()=>{const r={left:190,right:420,top:200,bottom:300};
        return cursorOccluders(230,220,230,r,true).some(o=>o.name==='sofa')&&
          !cursorOccluders(230,260,260,r,true).some(o=>o.name==='sofa')&&
          cursorOccluders(230,260,260,r,false).some(o=>o.name==='sofa');}"""))
    # Whole-object decision based on the ground contact and mounted prop depth.
    check(page.evaluate("""()=>{const r={left:190,right:420,top:200,bottom:300};
        return contactOccluders(230,270,r).some(o=>o.name==='sofa') &&
               !contactOccluders(300,270,r).some(o=>o.name==='sofa') &&
               contactOccluders(318,290,r).some(o=>o.name==='search-globe');}"""))
    actor_depth=page.evaluate("""()=>{const e=document.getElementById('orbit'),r=e.parentElement;
        function state(x,y){
          const rendered=depthActor(e,x/mapWidth*100,y/mapHeight*100);
          const actorZ=Number(r.style.zIndex),s=scene.getBoundingClientRect();
          const rect={left:rendered.x-rendered.width/2,right:rendered.x+rendered.width/2,
            top:rendered.y-rendered.height,bottom:rendered.y+rendered.height*.25};
          const sofaParts=(worldObjectParts.get('sofa')||[]).filter(c=>!c.hidden);
          const overlap=sofaParts.filter(c=>{const b=c.getBoundingClientRect();
            const q={left:(b.left-s.left)*mapWidth/s.width,right:(b.right-s.left)*mapWidth/s.width,
              top:(b.top-s.top)*mapHeight/s.height,bottom:(b.bottom-s.top)*mapHeight/s.height};
            return q.right>=rect.left&&q.left<=rect.right&&q.bottom>=rect.top&&q.top<=rect.bottom;
          });
          return {active:rendered.active.map(o=>o.name),occluders:r.dataset.occluders,maskPending:r.dataset.maskPending,
            hasMask:r.style.maskImage.includes('data:image/png'),parentUnchanged:e.parentElement===r,
            actorZ,authored:worldObjectParts.has('sofa'),visibleParts:sofaParts.length,
            overlappingZ:overlap.map(c=>Number(c.style.zIndex)),maxSofaZ:Math.max(...sofaParts.map(c=>Number(c.style.zIndex)))};
        }
        const behindState=state(230,270),frontState=state(300,290);
        // Authored sofa strips already provide their own depth and alpha.
        // A second flattened mask would clip the actor against invisible art.
        // The legacy/stub route still uses its original raster mask instead.
        const behind=behindState.active.includes('sofa')&&behindState.parentUnchanged&&
          (behindState.authored?behindState.visibleParts>0&&!behindState.occluders.includes('sofa')&&
            behindState.overlappingZ.some(z=>z>behindState.actorZ):
            behindState.occluders.includes('sofa')&&(behindState.maskPending==='true'||behindState.hasMask));
        const front=!frontState.active.includes('sofa')&&!frontState.occluders.includes('sofa')&&frontState.parentUnchanged&&
          (!frontState.authored||frontState.visibleParts>0&&frontState.actorZ>frontState.maxSofaZ);
        depthActor(e,...points.lounge);return {behind,front,behindState,frontState};}""")
    assert actor_depth['behind'] and actor_depth['front'],actor_depth
    check(True)
    # Assert actual compositor pixels, not merely SVG geometry or dataset state.
    page.evaluate("""()=>{const s=document.getElementById('scene'),e=document.createElement('div');
        e.id='depth-probe';e.className='actor-layer';e.dataset.actor='probe';e.style.cssText='position:absolute;inset:0;z-index:9999;pointer-events:none';
        const child=document.createElement('div');child.style.cssText='position:absolute;inset:0;background:rgb(255,0,255)';
        e.append(child);s.append(e);liveActorMask(e,contactOccluders(230,270,{left:190,right:420,top:200,bottom:300}));}""")
    page.wait_for_function("document.getElementById('depth-probe').dataset.maskPending==='false'")
    r=page.locator('#scene').bounding_box()
    pixel=lambda im,x,y: im.getpixel((round(r['x']+x/835*r['width']),round(r['y']+y/471*r['height'])))[:3]
    page.clock.run_for(80)
    masked=Image.open(BytesIO(page.screenshot()))
    assert pixel(masked,230,260)!=(255,0,255) and pixel(masked,180,260)==(255,0,255), (pixel(masked,230,260),pixel(masked,180,260),r)
    check(True)
    page.evaluate("liveActorMask(document.getElementById('depth-probe'),contactOccluders(300,290,{left:190,right:420,top:200,bottom:300}))")
    page.wait_for_function("document.getElementById('depth-probe').dataset.maskPending==='false'")
    page.clock.run_for(80)
    clear=Image.open(BytesIO(page.screenshot()))
    check(pixel(clear,230,260)==(255,0,255))
    page.evaluate("liveActorMask(document.getElementById('depth-probe'),occluderBounds.filter(o=>o.name.startsWith('front-rail-left-')))")
    page.wait_for_function("document.getElementById('depth-probe').dataset.maskPending==='false'")
    page.clock.run_for(80)
    rail=Image.open(BytesIO(page.screenshot()))
    if real_art:
        # The v249 native-art refinement deliberately rejects floor-colored
        # pixels at both of these old polygon-only samples. Keep the actual
        # refined opening clear, rather than reintroducing a false rail mask.
        assert pixel(rail,325,348)==(255,0,255) and pixel(rail,332,347)==(255,0,255), (pixel(rail,325,348),pixel(rail,332,347))
        check(page.evaluate("""()=>{const a=occluderBounds.filter(o=>o.name.startsWith('front-rail-left-'));
            return a.length>0&&a.every(o=>o.railMaterialOwned&&o.detailRows instanceof Map)
                &&!a.some(o=>silhouetteContains(o,325,348)||silhouetteContains(o,332,347));}"""))
    else:
        assert pixel(rail,325,348)!=(255,0,255) and pixel(rail,332,347)==(255,0,255), (pixel(rail,325,348),pixel(rail,332,347))
        check(True)
    # Probe the stair's near rail and the empty opening at native art scale.
    page.evaluate("liveActorMask(document.getElementById('depth-probe'),occluderBounds.filter(o=>o.name.startsWith('stair-near-rail-')))")
    page.wait_for_function("document.getElementById('depth-probe').dataset.maskPending==='false'")
    page.clock.run_for(80)
    stair=Image.open(BytesIO(page.screenshot()))
    if real_art:
        check(pixel(stair,474,300)!=(255,0,255) and pixel(stair,440,330)==(255,0,255))
        # v249's native material refinement includes the center of this
        # half-resolution post strip, but excludes the adjacent floor pixel.
        check(page.evaluate("""()=>{const lower=occluderByName.get('stair-lower-rail-post'),near=occluderByName.get('stair-near-rail-post-0');
            return lower.railMaterialOwned&&near.railMaterialOwned&&silhouetteContains(lower,431.25,417.25)
                &&!silhouetteContains(lower,432,417)&&silhouetteContains(near,414,390);}"""))
    else:
        check(pixel(stair,486,305)!=(255,0,255) and pixel(stair,470,343)==(255,0,255))
    if screenshot_dir:
        Path(screenshot_dir).mkdir(parents=True,exist_ok=True)
        stair.save(str(Path(screenshot_dir)/'depth-stairs-probe.png'))
        masked.save(str(Path(screenshot_dir)/'depth-couch-probe.png'))
    # An undecoded mask must not replace a visible actor's current mask.
    check(page.evaluate("""async()=>{const e=document.getElementById('depth-probe'),old=e.style.maskImage;
        const real=Image.prototype.decode;let release;
        Image.prototype.decode=function(){return new Promise(resolve=>{release=resolve;});};
        try{
          liveActorMask(e,[occluderByName.get('lab-reactor')]);
          if(e.dataset.maskPending!=='true'||e.style.maskImage!==old||!release)return false;
          liveActorMask(e,[]);release();await Promise.resolve();await Promise.resolve();
          return e.style.maskImage==='none'&&e.dataset.appliedMaskKey===''&&e.dataset.maskPending==='false';
        }finally{Image.prototype.decode=real;}
    }"""))
    # Synchronous player clipping: check actual pixels, including overlapping rail cuts.
    page.evaluate("""()=>{const e=document.getElementById('depth-probe');
        liveCursorClip(e,occluderBounds.filter(o=>o.name.startsWith('front-rail-left-')));}""")
    page.clock.run_for(40)
    clipped=Image.open(BytesIO(page.screenshot()))
    if real_art:
        # Both old front-rail polygon probes are intentionally open in the
        # refined v249 source. Test the live synchronous clip at those
        # points and also at a verified retained stair rail/opening pair.
        assert pixel(clipped,325,348)==(255,0,255) and pixel(clipped,332,347)==(255,0,255)
        page.evaluate("liveCursorClip(document.getElementById('depth-probe'),occluderBounds.filter(o=>o.name.startsWith('stair-near-rail-')))")
        page.clock.run_for(40)
        clipped_stair=Image.open(BytesIO(page.screenshot()))
        assert pixel(clipped_stair,474,300)!=(255,0,255) and pixel(clipped_stair,440,330)==(255,0,255),(pixel(clipped_stair,474,300),pixel(clipped_stair,440,330))
    else:
        assert pixel(clipped,325,348)!=(255,0,255) and pixel(clipped,332,347)==(255,0,255), (pixel(clipped,325,348),pixel(clipped,332,347))
    check(True)
    page.evaluate("liveCursorClip(document.getElementById('depth-probe'),[])")
    page.clock.run_for(40)
    unclipped=Image.open(BytesIO(page.screenshot()))
    check(pixel(unclipped,325,348)==(255,0,255))
    page.evaluate("document.getElementById('depth-probe').remove()")
    check(page.evaluate("flightState(...mapPoints.lounge).hovering===false && flightState(...mapPoints.lounge).phasing===false"))
    check(page.evaluate("flightState(230,260).phasing && flightState(230,260).objects.includes('sofa')"))
    check(page.evaluate("flightState(20,20).hovering && !flightState(20,20).ground.supported"))
    check(page.evaluate("""()=>{const f=flightState(310,300);return f.ground.supported&&f.ground.y>=300&&f.anchorY<=f.ground.y;}"""))
    # Every sample has one visual mode and an aligned or absent shadow.
    check(page.evaluate("""()=>{const counts={normal:0,hover:0,phase:0};
        for(const size of [16,22,32])for(let y=0;y<=mapHeight;y+=10)for(let x=0;x<=mapWidth;x+=10){
          const f=cursorPresentation(x,y,size,size),p=f.shadow;
          counts[f.mode]++;
          if(f.phasing!==(f.mode==='phase')||f.hovering!==(f.mode==='hover'))return false;
          if(p.x!==x||p.y<y||p.surface&&!(p.source==='air'?aerialReceiverAt(p.x,p.y):shadowCoreFits(p.x,p.y)))return false;
          if(f.mode==='normal'&&(!f.ground.supported||f.ground.height>Math.max(7,size*.35)))return false;
          if(p.source==='none'&&p.surface!==null)return false;
        }return Object.values(counts).every(n=>n>0);}"""))
    check(page.evaluate("""()=>{const cases=[[310,319,"normal","loungeFloor"],[206,299,"normal","loungeFloor"],[230,260,"phase","loungeFloor"],[310,290,"phase","loungeFloor"],[325,348,"hover",null],[20,20,"hover",null],[203,357,"hover",null],[150,239,"hover","terraceFloor"],[700,200,"hover","deskFloor"],[748,291,"normal","deskFloor"],[510,431,"normal","labFloor"]];return cases.every(([x,y,mode,surface])=>{const f=cursorPresentation(x,y,21,21);return f.mode===mode&&f.shadow.surface===surface;});}"""))
    # Fire is a fast-swipe effect; ordinary cursor motion must not ignite it.
    check(page.evaluate("""()=>[0,.16,.32,.6,1,1.19].every(v=>exhaustProfile(v).fire===0)
        && [1.2,1.6,2.5].every(v=>exhaustProfile(v).fire>0)
        && exhaustProfile(2.5).spacing<exhaustProfile(1.2).spacing"""))
    # Ordinary rolling leaves a distance-sampled smoke trail, never fire.
    check(page.evaluate("""()=>!smokeProfile(0).active && !smokeProfile(.1).active
        && [.12,.3,.7,1.19].every(v=>smokeProfile(v).active)
        && !smokeProfile(1.2).active && !smokeProfile(2.5).active
        && smokeProfile(1).spacing<smokeProfile(.2).spacing"""))
    check(page.evaluate("""()=>{const a=trailSamples({x:0,y:0},{x:13,y:0},5,0);
        const b=trailSamples({x:13,y:0},{x:22,y:0},5,a.carry);
        return a.points.map(p=>p.x).join(',')==='5,10' && a.carry===3
            && b.points.map(p=>p.x).join(',')==='15,20' && b.carry===2;}"""))
    # The orrery air volume supports a shadow without becoming an NPC floor.
    check(page.evaluate("""()=>{for(const [x,y] of [[479,100],[445,95],[510,90],[470,120],[525,115]]){
        const f=cursorPresentation(x,y,21,21);
        if(f.mode!=='hover'||f.shadow.surface!=='orreryAir'||f.shadow.source!=='air'||f.shadow.x!==x||!aerialReceiverAt(f.shadow.x,f.shadow.y)||visibleReceiver(x,y)||walkable([x,y]))return false;
    }return !aerialSurfaceAt(20,20)&&!aerialSurfaceAt(203,357)&&!aerialReceiverAt(480,145);}"""))
    # Retractable wheel drive: landing requires stable physical floor; phasing,
    # unsupported space and the aerial solar system can never deploy wheels.
    check(page.evaluate("""()=>{let s={since:null,mode:'flight'};
        const ground=cursorPresentation(310,319,21,21),air=cursorPresentation(479,100,21,21),phase=cursorPresentation(230,260,21,21);
        if(!wheelEligible(ground,'normal',21)||wheelEligible(air,'hover',21)||wheelEligible(phase,'phase',21))return false;
        s=advanceWheelDrive(s,true,0);s=advanceWheelDrive(s,true,89);if(s.mode!=='flight')return false;
        s=advanceWheelDrive(s,true,90);if(s.mode!=='roll')return false;
        if(advanceWheelDrive(s,false,91).mode!=='flight')return false;
        return Math.abs(wheelTravelAngle(0,Math.PI*4.5,0)-180)<1e-8&&wheelTravelAngle(0,-Math.PI*4.5,0)<0&&wheelTravelAngle(17,0,0)===17;
    }"""))
    # Cartoon wheel frames are cyclic, reversible and include distinct silhouettes.
    check(page.evaluate("""()=>{const poses=Array.from({length:8},(_,i)=>cartoonWheelPose(i*45));
        return poses.every((p,i)=>p.frame===i)&&new Set(poses.map(p=>p.rotation)).size===8&&
          new Set(poses.map(p=>p.wide+':'+p.tall)).size>=3&&cartoonWheelPose(-45).frame===7&&cartoonWheelPose(360).frame===0;
    }"""))
    # All eight screen directions select their matching pose. Up/down
    # show the tread edge, never a sideways wheel hub.
    check(page.evaluate("""()=>{const cases=[[1,0,'e'],[1,1,'se'],[0,1,'s'],[-1,1,'sw'],[-1,0,'w'],[-1,-1,'nw'],[0,-1,'n'],[1,-1,'ne']];
        for(const [x,y,dir] of cases)for(const prev of playerDirections){
          if(playerDirection(x*10,y*10,prev)!==dir)return false;
          if(playerDirection(0,0,dir)!==dir)return false;
        }
        const n=playerPoses.n,s=playerPoses.s;
        return n.hub===0&&s.hub===0&&n.wheelSlant===0&&s.wheelSlant===0&&n.tread===1&&s.tread===1&&n.backVisible===1&&s.faceVisible===1&&playerPoses.e.hub===1&&playerPoses.w.hub===1;
    }"""))
    check(page.evaluate("""()=>{const r=a=>a*Math.PI/180;
        return playerDirection(20*Math.cos(r(24)),20*Math.sin(r(24)),'e')==='e'&&
          playerDirection(20*Math.cos(r(29)),20*Math.sin(r(29)),'e')==='se';}"""))
    # Reference-art landmarks checked against the source at 835 x 471:
    # lounge tile, kitchen vertical wall, pond water, east deck, basement, outer void.
    check(page.evaluate("""()=>{const f=floorProjection(310,319);
        return f.supported&&f.height===0&&f.surface==='loungeFloor';}"""))
    check(page.evaluate("visibleReceiver(748,291) && !walkable([748,291])"))
    check(page.evaluate("!visibleReceiver(150,239) && !visibleReceiver(230,260) && !visibleReceiver(203,357) && !visibleReceiver(20,20)"))
    check(page.evaluate("""()=>{const f=floorProjection(310,290);
        return f.supported&&f.y>=307&&visibleReceiver(f.x,f.y);}"""))
    check(page.evaluate("!projectionAllowed('labFloor',520,280) && projectionAllowed('labFloor',520,390) && !projectionAllowed('stairFloor',420,200)"))
    check(page.evaluate("!floorProjection(203,357).supported"))
    # Vertical floor projection never selects a sideways path or remote room.
    check(page.evaluate("""()=>{const p=cursorShadowProjection(310,319);return p.source==='contact'&&p.distance===0;}"""))
    check(page.evaluate("""()=>{const p=cursorShadowProjection(310,290);return p.surface==='loungeFloor'&&p.x===310&&shadowCoreFits(p.x,p.y);}"""))
    check(page.evaluate("""()=>{const p=cursorShadowProjection(203,357);return p.source==='none'&&p.surface===null;}"""))
    check(page.evaluate("""async()=>{const im=new Image();im.src=shadowReceiverMask().slice(5,-2);await im.decode();
        const c=document.createElement('canvas');c.width=1670;c.height=941;const g=c.getContext('2d');g.drawImage(im,0,0);
        const a=(x,y)=>g.getImageData(Math.floor(x*1670/835),Math.floor(y*941/471),1,1).data[3];
        return a(479,100)===255&&a(480,145)===0&&a(310,319)===255&&a(748,291)===255&&a(150,239)===0&&a(230,260)===0&&a(203,357)===0&&a(20,20)===0;}"""))
    # Same Y, different sides of the angled couch: independent occlusion decisions.
    check(page.evaluate("occludersAt(230,270).some(o=>o.name==='sofa')"))
    check(page.evaluate("!occludersAt(300,270).some(o=>o.name==='sofa')"))
    check(page.evaluate("occludersAt(...mapPoints.sofaRear).some(o=>o.name==='sofa')"))
    check(page.evaluate("!occludersAt(...mapPoints.lounge).some(o=>o.name==='sofa')"))
    check(page.evaluate("""async ()=>{const img=new Image();
        img.src=actorMask(occluderBounds.filter(o=>o.name==='sofa')).slice(5,-2);
        await img.decode(); const c=document.createElement('canvas');c.width=mapWidth;c.height=mapHeight;
        const g=c.getContext('2d');g.drawImage(img,0,0,mapWidth,mapHeight);
        return g.getImageData(230,260,1,1).data[3]===0 &&
               g.getImageData(160,260,1,1).data[3]===255;}"""))
    # Partial per-surface masking: sofa ends obscure independently at the same depth.
    check(page.evaluate("""()=>{const o=occluderBounds.find(o=>o.name==='sofa');
        const v=frontIntervals(o,270);return v.length===2 &&
        v.some(([a,b])=>a<230&&230<b) && !v.some(([a,b])=>a<300&&300<b);}"""))
    check(page.evaluate("foregroundMasks.length===88 && foregroundMasks.every(([n])=>frontProfiles[n].length>=2)"))
    check(page.evaluate("""async ()=>{const o=occluderBounds.find(o=>o.name==='sofa');
        const img=new Image();img.src=actorMask([{o,intervals:frontIntervals(o,270)}],true).slice(5,-2);
        await img.decode();const c=document.createElement('canvas');c.width=mapWidth;c.height=mapHeight;
        const g=c.getContext('2d');g.drawImage(img,0,0,mapWidth,mapHeight);
        return g.getImageData(230,260,1,1).data[3]===0 &&
               g.getImageData(300,235,1,1).data[3]===255;}"""))
    # The SVG diagnostic and the real refined rail both leave gaps.
    # Native v249 removed both old front-rail samples from the silhouette,
    # but retains the known stair rail and its adjacent clear opening.
    check(page.evaluate("""async real=>{
        async function pixels(prefix,points){
            const o=occluderBounds.filter(o=>o.name.startsWith(prefix)),img=new Image();
            img.src=actorMask(o).slice(5,-2);await img.decode();
            const c=document.createElement('canvas');c.width=mapWidth;c.height=mapHeight;
            const g=c.getContext('2d');g.drawImage(img,0,0,mapWidth,mapHeight);
            return points.map(([x,y])=>g.getImageData(x,y,1,1).data[3]);
        }
        const front=await pixels('front-rail-left-',[[325,348],[332,347]]);
        if(!real)return front[0]===0&&front[1]===255;
        const stair=await pixels('stair-near-rail-',[[474,300],[440,330]]);
        return front[0]===255&&front[1]===255&&stair[0]===0&&stair[1]===255;
    }""",real_art))
    check(page.evaluate("""()=>{const v=occlusionSlices(310,260,{left:300,right:330,top:230,bottom:268});
        return v.some(({o})=>o.name==='search-globe') &&
               !v.some(({o})=>o.name==='lab-reactor');}"""))
    check(page.evaluate("""()=>{const c=makeCleaner(points,edges,route);let rear=false,front=false;
        for(let i=0;i<8000;i++){c.advance(.05);
            const [x,y]=c.state.pos; if(!walkable([x*mapWidth/100,y*mapHeight/100]))return false;
            if(c.state.at==='sofaRear'&&c.state.phase==='clean')rear=true;
            if(c.state.at==='lounge'&&c.state.phase==='clean')front=true;
        }return rear&&front;}"""))
    frames = lambda: page.evaluate('framesRun')
    select = lambda label: page.locator('#room-select').select_option(label=label)
    run = lambda ms: page.clock.run_for(ms)
    pause = lambda: page.locator('#pause').click()
    check(page.locator('.hotspot').count() == 13)
    check(page.locator('#hud').get_attribute('open') is None)
    check(page.locator('#world-view').bounding_box()['width'] == 1200)
    check(page.locator('#world-view').bounding_box()['height'] == 900)
    check(page.locator('#scene').evaluate('e=>Math.abs(e.offsetWidth/e.offsetHeight-1670/941)<0.01'))
    check(page.locator('.hotspot').first.evaluate("e=>e.textContent.trim()==='' && getComputedStyle(e).backgroundColor==='rgba(0, 0, 0, 0)'"))
    page.locator('#hud summary').click()
    check(page.locator('#room-select').is_visible())
    check(page.locator('#room-select option').count() == 14)
    check(pos() == point('lounge'))
    dusty_pos = lambda: page.locator('#dusty').evaluate('(e)=>[e.style.left,e.style.top]')
    check(dusty_pos() == point('landing'))
    check(page.locator('#dusty').get_attribute('data-phase') == 'dock')
    if screenshot_dir:
        Path(screenshot_dir).mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(Path(screenshot_dir) / 'desktop.png'))
    select('Workstation'); run(600)
    check(pos() != point('lounge'))
    pause(); frozen = pos(); dusty_frozen = dusty_pos(); f = frames(); run(900)
    check(dusty_pos() == dusty_frozen)
    check(pos() == frozen); check(frames() == f)
    select('Koi pond'); run(500)
    check(pos() == frozen); check(frames() == f)
    pause(); run(16000)
    check(pos() == point('terrace'))
    check(dusty_pos() != point('landing'))
    page.locator('#dusty-keyboard').click()
    check(page.locator('#speaker').inner_text() == 'Dusty')
    check(page.locator('#dusty').get_attribute('data-react') == 'true')
    check(page.locator('#dialogue').is_visible())
    page.keyboard.press('Escape'); check(not page.locator('#dialogue').is_visible())
    select('Search globe'); check(page.locator('#query').evaluate('e=>e===document.activeElement'))
    page.emulate_media(reduced_motion='reduce'); run(100)
    f = frames(); frozen = pos(); dusty_frozen = dusty_pos(); run(1000)
    check(dusty_pos() == dusty_frozen)
    check(frames() == f); check(pos() == frozen)
    select('Lab reactor'); check(pos() == point('lab'))
    check(frames() == f)
    page.emulate_media(reduced_motion='no-preference')
    page.wait_for_function("!matchMedia('(prefers-reduced-motion: reduce)').matches")
    page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    for _ in range(5):
        run(100)
        if frames() > f: break
    check(frames() > f)
    page.evaluate("Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))")
    f = frames(); run(1000); check(frames() == f)
    page.evaluate("Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'))")
    run(100); check(frames() > f)
    page.set_viewport_size({'width': 390,'height': 844})
    check(page.locator('.hotspot').first.is_visible())
    check(page.locator('#world-view').evaluate('e=>e.scrollWidth>e.clientWidth'))
    check(page.locator('#room-select').is_visible())
    select('Telescope'); check(page.locator('#line').inner_text().startswith('A little reminder'))
    check(page.locator('#dusty-keyboard').is_visible())
    check(page.locator('#speaker').inner_text() == 'Orbit')
    # Visitor is independently controlled; explicit moves do not change Orbit's route.
    visitor_pos = lambda: page.locator('#visitor').evaluate('(e)=>[e.style.left,e.style.top]')
    move = lambda name: page.locator('#visitor-select').select_option(label=name)
    check(page.locator('#visitor-select').is_visible())
    check(page.locator('#visitor-select option').count() == 10)
    page.emulate_media(reduced_motion='reduce'); run(100)
    move('Portal')
    check(visitor_pos() == point('portal'))
    page.emulate_media(reduced_motion='no-preference')
    page.wait_for_function("!matchMedia('(prefers-reduced-motion: reduce)').matches")
    page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    run(100)
    move('Lab'); run(600)
    check(visitor_pos() != point('portal'))
    # A route can be between segments at this exact clock tick; check the next ticks too.
    for _ in range(8):
        if page.locator('#visitor').get_attribute('data-dashing') == 'true': break
        run(50)
    check(page.locator('#visitor').get_attribute('data-dashing') == 'true')
    check(page.locator('#visitor .bot-face i').count() == 2)
    pause(); frozen = visitor_pos(); f = frames(); run(500)
    check(visitor_pos() == frozen and frames() == f)
    check(page.locator('#visitor').get_attribute('data-dashing') == 'false')
    move('Terrace'); run(500); check(visitor_pos() == frozen)
    pause(); run(16000)
    check(visitor_pos() == point('terrace'))
    check(page.locator('#visitor-status').inner_text() == 'Visitor: Terrace.')
    # In reduced motion, explicit visitor travel is instant and leaves Orbit alone.
    page.emulate_media(reduced_motion='reduce'); run(100)
    orbit_frozen = pos(); move('Workstation')
    check(visitor_pos() == point('desk'))
    check(page.locator('#visitor').get_attribute('data-dashing') == 'false')
    check(pos() == orbit_frozen)
    # Scene background clicks target a nearby node; far-away clicks are ignored.
    scene = page.locator('#scene')
    page.evaluate("document.getElementById('hud').open=false; document.getElementById('dialogue').hidden=true")
    # Convert from scene-local coordinates even when the world is panned.
    def click_scene(x,y):
        scene.evaluate('''(e,[x,y])=>{const r=e.getBoundingClientRect();
            e.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.left+r.width*x/100,clientY:r.top+r.height*y/100}));}''',[x,y])
    click_scene(*page.evaluate("points.terrace")); check(visitor_pos() == point('terrace'))
    click_scene(5,5); check(visitor_pos() == point('terrace'))
    click_scene(203/835*100,357/471*100); check(visitor_pos() == point('terrace'))
    # Object hit regions move the visitor and open dialogue without visible markers.
    page.locator('.hotspot[aria-label="Telescope"]').evaluate('e=>e.click()')
    check(visitor_pos() == point('observatory'))
    check(page.locator('#dialogue').is_visible())
    page.keyboard.press('Escape')
    check(not page.locator('#dialogue').is_visible())
    # Desktop cursor is the avatar; synthetic pointer events isolate coordinates from panning.
    page.set_viewport_size({'width': 1200, 'height': 900})
    page.emulate_media(reduced_motion='no-preference'); run(100)
    page.evaluate("document.getElementById('hud').open=false")
    page.locator('#scene').evaluate("""e=>e.dispatchEvent(new PointerEvent('pointermove',
        {pointerType:'mouse',clientX:350,clientY:250,bubbles:true}))""")
    check(page.locator('#cursor-bot').is_visible())
    check(page.locator('#cursor-bot').evaluate("e=>Math.abs(parseFloat(e.style.left)-(350-document.getElementById('scene').getBoundingClientRect().left))<.1 && Math.abs(parseFloat(e.style.top)-(250-document.getElementById('scene').getBoundingClientRect().top))<.1"))
    check(page.locator('#cursor-glint').evaluate("e=>!e.hidden && e.style.left==='350px' && e.style.top==='250px'"))
    check(page.locator('#cursor-bot .bot-hat').count() == 1)
    # The cursor's actual click point remains fixed when flight depth changes.
    def pointer_ref(x,y):
        page.locator('#scene').evaluate("""(e,[x,y])=>{const r=e.getBoundingClientRect();
            e.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',bubbles:true,clientX:r.left+x/835*r.width,clientY:r.top+y/471*r.height}));}""",[x,y])
    # All ambient fish paths are confined to the pond; no input required.
    # The real-art test below verifies actual fish movement across idle frames.
    check(page.locator('[data-ambient-motion="koi"]').count()==1)
    # Shift-held foreground mask painter loads the existing union, accepts
    # add/erase strokes at scene-scaled coordinates, and keeps the draft when
    # released. A provisional live draft clips the player without changing the source geometry.
    check(not page.locator('#mask-painter').is_visible())
    page.locator('body').evaluate("e=>document.activeElement.blur()")
    page.keyboard.down('Shift')
    check(page.locator('#mask-painter').is_visible())
    check(page.locator('#mask-painter-tools').is_visible())
    check(not page.locator('#cursor-bot').is_visible())
    preview_layer = page.locator('.actor-layer[data-actor="cursor-bot"]')
    cut_pixels = lambda: int(preview_layer.get_attribute('data-draft-cut-pixels'))
    alpha = lambda x,y: page.locator('#mask-painter').evaluate("(c,[x,y])=>c.getContext('2d').getImageData(Math.floor(x*c.width/835),Math.floor(y*c.height/471),1,1).data[3]",[x,y])
    # The original real-art union has alpha 192 at (230,260).
    # The independently verified native v249 solid at (202,213) has
    # fully opaque neighbors, so the same actual eraser test remains meaningful.
    # In the authored scene the solid archive pixel does not necessarily
    # occlude an actor whose feet are below it. Exercise the actual live
    # provisional cut by erasing one end of our own newly painted stroke.
    # Keep the stub's original depth-active sofa eraser test as well.
    erase_x, erase_y = (310,319) if real_art else (230,260)
    erase_step = -4 if real_art else 4
    add_x, add_y = (320,319) if real_art else (310,319)
    check(alpha(202 if real_art else erase_x,213 if real_art else erase_y)==255 and alpha(310,319)==0)
    # Real clicks and a drag on the existing scene, accounting for scrolling.
    def brush_ref(x,y):
        r=page.locator('#scene').bounding_box()
        return r['x']+x*r['width']/835,r['y']+y*r['height']/471
    page.mouse.move(*brush_ref(310,319))
    page.mouse.down()
    page.mouse.move(*brush_ref(320,319),steps=5)
    page.mouse.up()
    check(alpha(310,319)==255 and alpha(315,319)==255 and alpha(320,319)==255)
    check(not page.locator('#cursor-bot').is_visible())
    page.locator('#mask-erase').click()
    page.mouse.move(*brush_ref(erase_x,erase_y))
    check(page.locator('#cursor-bot').is_visible())
    before_cut = cut_pixels()
    before_clip = preview_layer.evaluate("e=>e.style.clipPath")
    check(before_cut>0)
    page.mouse.down(button='right')
    # Do not wait for pointerup, Shift release, an animation frame or a save.
    check(alpha(erase_x,erase_y)==0)
    check(cut_pixels()<before_cut)
    check(preview_layer.evaluate("e=>e.style.clipPath")!=before_clip)
    check(page.locator('#mask-painter-tools').get_attribute('data-strokes')=='1')
    page.mouse.move(*brush_ref(erase_x+erase_step,erase_y),steps=3)
    check(alpha(erase_x+erase_step,erase_y)==0)
    check(cut_pixels()<before_cut)
    page.mouse.up(button='right')
    page.locator('#mask-add').click()
    check(not page.locator('#cursor-bot').is_visible())
    check(page.locator('#mask-painter-tools').get_attribute('data-strokes')=='2')
    page.locator('#mask-undo').click()
    check(alpha(erase_x,erase_y)==255)
    page.locator('#mask-redo').click()
    check(alpha(erase_x,erase_y)==0)
    with page.expect_download() as downloaded:
        page.locator('#mask-export').click()
    data=json.loads(Path(downloaded.value.path()).read_text(encoding='utf-8'))
    check(data['schema']=='site-foreground-mask-review-v1' and len(data['strokes'])==2 and data['nativeSize']=={'width':1670,'height':941})
    check(data['strokes'][0]['mode']=='add' and data['strokes'][1]['mode']=='erase' and len(data['baselineObjects'])>20)
    mask=Image.open(BytesIO(base64.b64decode(data['editedMaskPng'].split(',')[1])))
    check(mask.size==(1670,941) and mask.getpixel((int(add_x*1670/835),int(add_y*941/471)))[3]>200 and mask.getpixel((int(erase_x*1670/835),int(erase_y*941/471)))[3]<10)
    if screenshot_dir:
        page.screenshot(path=str(Path(screenshot_dir) / 'mask-painter.png'))
    page.keyboard.up('Shift')
    check(not page.locator('#mask-painter').is_visible() and not page.locator('#mask-painter-tools').is_visible())
    pointer_ref(add_x,add_y)
    check(page.locator('#cursor-bot').is_visible())
    check(preview_layer.get_attribute('data-clip-key')=='draft' and cut_pixels()>0)
    check(page.evaluate("(p)=>draftOverrideAt(p[0],p[1])===1 && draftOverrideAt(p[2],p[3])===-1 && draftOverrideAt(20,20)===0",[add_x,add_y,erase_x,erase_y]))
    # Real compositor pixels, rather than just painter alpha or path metadata.
    page.evaluate("""()=>{const p=document.createElement('div');p.id='draft-live-probe';p.className='actor-layer';
        p.style.cssText='position:absolute;inset:0;z-index:9999;background:rgb(255,0,255);pointer-events:none';
        document.getElementById('scene').append(p);
        liveCursorClip(p,[occluderByName.get('sofa')],{left:170,right:340,top:245,bottom:335});}""")
    run(80)
    r=page.locator('#scene').bounding_box()
    live=Image.open(BytesIO(page.screenshot()))
    check(pixel(live,add_x,add_y)!=(255,0,255) and pixel(live,erase_x,erase_y)==(255,0,255) and pixel(live,180,260)==(255,0,255))
    page.evaluate("document.getElementById('draft-live-probe').remove()")
    # NPC raster masks share the exact same add/erase pixels.
    check(page.evaluate("""async p=>{const url=rasterActorMask([occluderByName.get('sofa')]);const im=new Image();im.src=url.slice(5,-2);await im.decode();
        const c=document.createElement('canvas');c.width=1670;c.height=941;const g=c.getContext('2d');g.drawImage(im,0,0);
        const alpha=(x,y)=>g.getImageData(Math.floor(x*c.width/835),Math.floor(y*c.height/471),1,1).data[3];
        return alpha(p[0],p[1])<10&&alpha(p[2],p[3])>240&&alpha(180,260)>240;}""",[add_x,add_y,erase_x,erase_y]))
    pointer_ref(206,299)
    page.keyboard.down('Shift')
    check(alpha(add_x,add_y)==255 and alpha(erase_x,erase_y)==0)
    page.locator('#mask-live').uncheck()
    page.keyboard.up('Shift')
    check(page.evaluate("(p)=>draftOverrideAt(p[0],p[1])===0 && draftOverrideAt(p[2],p[3])===0",[add_x,add_y,erase_x,erase_y]))
    check(page.evaluate("inPolygon([230,260],occluderByName.get('sofa').poly)"))
    # Short crossings remain opaque; phase requires a continuous 45ms overlap.
    check(page.evaluate("""()=>{let s={since:null};for(let t=0;t<1000;t+=5){
      const mode=t%20<10?'phase':'normal';s=advancePhaseGate(s,mode,t);
      if(s.mode==='phase')return false;
    }s=advancePhaseGate(s,'phase',1000);s=advancePhaseGate(s,'phase',1044);
    if(s.mode!=='hover')return false;s=advancePhaseGate(s,'phase',1045);
    if(s.mode!=='phase')return false;s=advancePhaseGate(s,'normal',1046);if(s.mode!=='normal')return false;s=advancePhaseGate(s,'phase',1070);if(s.mode!=='hover')return false;s=advancePhaseGate(s,'normal',1080);return s.mode==='normal';}"""))
    pointer_ref(206,299)
    run(100)
    # Freeze the mock clock for the rapid burst; independent Playwright round
    # trips can otherwise consume the very 45ms dwell being tested.
    page.clock.pause_at(datetime.fromtimestamp(page.evaluate("Date.now()")/1000,tz=timezone.utc)+timedelta(milliseconds=50))
    for _ in range(5):
        pointer_ref(230,260)
        check(page.locator('#cursor-bot').get_attribute('data-mode')=='hover')
        check(page.locator('#cursor-bot').get_attribute('data-raw-mode')=='phase')
        run(10)
        pointer_ref(206,299)
        check(page.locator('#cursor-bot').get_attribute('data-mode')=='normal')
        run(10)
    pointer_ref(230,260)
    check(page.locator('#cursor-bot').get_attribute('data-mode')=='hover')
    run(70)
    check(page.locator('#cursor-bot').get_attribute('data-phasing')=='true')
    check(page.locator('#cursor-ghost').count()==0)
    check(page.locator('#cursor-bot').evaluate("e=>!e.parentElement.style.maskImage && e.parentElement.style.clipPath.startsWith('path(')"))
    # Reduced motion gives deterministic opacity without depending on compositor clocks.
    page.emulate_media(reduced_motion='reduce')
    check(page.locator('#cursor-bot').evaluate("e=>Math.abs(Number(getComputedStyle(e).opacity)-.52)<.01"))
    # Rail-post regression: a hard foreground mask must not trigger phasing.
    # A previously phased robot must regain opacity as soon as it leaves a solid.
    pointer_ref(325,348)
    run(70)
    check(page.locator('#cursor-bot').get_attribute('data-phasing')=='false')
    rail_post='front-rail-left-post-0' if real_art else 'front-rail-left-post-1'
    check(rail_post in page.locator('#cursor-bot').get_attribute('data-intersections'))
    page.wait_for_function("document.querySelector('#cursor-bot').parentElement.dataset.maskPending==='false'")
    check(page.locator('#cursor-bot').evaluate("(e,id)=>!e.parentElement.style.maskImage && e.parentElement.style.clipPath.startsWith('path(') && e.parentElement.dataset.occluders.includes(id) && e.querySelectorAll('.bot-shell').length===1",rail_post))
    check(page.locator('#cursor-bot').evaluate("e=>Math.abs(Number(getComputedStyle(e).opacity)-1)<.01"))
    if screenshot_dir:
        page.screenshot(path=str(Path(screenshot_dir) / 'cursor-rail-opaque.png'))
    # Actual rail mask geometry matches the live synchronous clip, not a raster URL.
    check(page.evaluate("""()=>{const e=document.querySelector('#cursor-bot').parentElement,
        active=e.dataset.occluders.split('|').filter(Boolean).map(n=>occluderByName.get(n)),
        expected=cursorClipPath(active,e.clientWidth,e.clientHeight);
        const probe=document.createElement('div');probe.style.clipPath=expected;
        return e.style.clipPath===probe.style.clipPath&&e.dataset.maskPending==='false'&&!e.style.maskImage;
    }"""))
    # Stair/desk corner: foreground post blocks player, but not when the player is below it.
    check(page.evaluate("""real=>{const r={left:460,right:500,top:275,bottom:330},x=real?474:486;
        return cursorOccluders(x,305,345,r,true).some(o=>o.name==='stair-near-rail-post-6') &&
        !cursorOccluders(x,340,345,r,true).some(o=>o.name==='stair-near-rail-post-6');}""", real_art))
    # An overlap caused by the hat/body is occlusion, not penetration.
    check(page.evaluate("""()=>{const p=cursorPresentation(325,357,22,22);
        return !p.phasing && p.coverage>0 && p.objects.some(n=>n.startsWith('front-rail-left'));}"""))
    # Find a grounded, partly occluded rail location using actual scene geometry.
    # This works with both fixture polygons and source-registered masks.
    grounded_rail = page.evaluate("""()=>{for(const o of occluderBounds.filter(isRailing)){
        for(let x=Math.ceil(o.minX);x<=o.maxX;x+=2)for(let y=Math.ceil(o.minY);y<=o.maxY+8;y+=2){
          if(!physicalFloorAt(x,y))continue;
          const f=cursorPresentation(x,y,22,22);
          if(f.mode==='normal'&&f.coverage>.08&&f.coverage<.9&&f.objects.some(n=>n.includes('rail')))return [x,y];
        }
      }return null;}""")
    check(grounded_rail is not None)
    pointer_ref(*grounded_rail)
    run(100)
    check(page.locator('#cursor-bot').get_attribute('data-phasing')=='false')
    check(page.locator('#cursor-bot').get_attribute('data-mode')=='normal')
    check(page.locator('#cursor-bot').evaluate("e=>Number(getComputedStyle(e).opacity)===1"))
    if screenshot_dir:
        page.screenshot(path=str(Path(screenshot_dir) / 'cursor-grounded-rail-opaque.png'))
    page.emulate_media(reduced_motion='no-preference')
    pointer_ref(310,319)
    run(90)
    check(page.locator('#cursor-bot').get_attribute('data-phasing')=='false')
    check(page.locator('#cursor-bot').get_attribute('data-flight')=='ground')
    check(page.locator('#cursor-shadow').is_visible())
    check(page.locator('#cursor-shadow-layer').get_attribute('data-surface')=='loungeFloor')
    # The actual dispatched pointer coordinate and rendered state agree immediately.
    for x,y in [(310,319),(206,299),(310,319),(748,291),(20,20),(510,431),(203,357),(206,299)]:
        pointer_ref(x,y)
        check(page.evaluate("""()=>{const s=document.getElementById('scene'),bot=document.getElementById('cursor-bot'),el=document.getElementById('cursor-shadow'),r=s.getBoundingClientRect();
            const x=parseFloat(bot.style.left)*mapWidth/r.width,y=parseFloat(bot.style.top)*mapHeight/r.height;
            const f=cursorPresentation(x,y,bot.offsetWidth*mapWidth/r.width,bot.offsetHeight*mapHeight/r.height),q=f.shadow;
            const sx=parseFloat(el.style.left)*mapWidth/100,sy=parseFloat(el.style.top)*mapHeight/100;
            return el.hidden===!q.surface&&Math.hypot(sx-q.x,sy-q.y)<.02&&Math.abs(sx-x)<.02&&bot.dataset.rawMode===f.mode&&document.querySelectorAll('#cursor-shadow-layer > span').length===1&&getComputedStyle(el).transitionDuration==='0s';
        }"""))
    # Rapid in-scene movement must never request a new raster mask or hide the player.
    check(page.evaluate("""()=>{const s=document.getElementById('scene'),r=s.getBoundingClientRect(),bot=document.getElementById('cursor-bot'),layer=bot.parentElement;
        const before=rasterCache.size;
        for(let i=0;i<90;i++){
          const x=180+(i*71)%580,y=190+(i*37)%230;
          s.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',bubbles:true,clientX:r.left+x/835*r.width,clientY:r.top+y/471*r.height}));
          if(bot.hidden||layer.style.maskImage||!layer.style.clipPath.startsWith('path(')||layer.dataset.maskPending!=='false'||layer.dataset.appliedMaskKey!==layer.dataset.occluders)return false;
        }
        return rasterCache.size===before;
    }"""))
    pointer_ref(206,299)
    run(90)
    # A stopped pointer must not change shadow position or opacity at any later frame.
    shadow_style=page.locator('#cursor-shadow').get_attribute('style')
    run(300)
    check(page.locator('#cursor-shadow').get_attribute('style')==shadow_style)
    # Screenshot regression: exposed tile to the left of the coffee table.
    # Compare actual compositor pixels, not DOM visibility or geometry alone.
    page.emulate_media(reduced_motion='reduce')
    pointer_ref(206,299)
    check(page.evaluate("""()=>{const p=shadowFootPoint(206,299,20);
        return p.y>303&&shadowCoreFits(p.x,p.y);}"""))
    check(page.locator('#cursor-shadow-layer').get_attribute('data-source')=='contact')
    shadow_bounds=page.locator('#cursor-shadow').bounding_box()
    sx=round(shadow_bounds['x']+shadow_bounds['width']/2)
    sy=round(shadow_bounds['y']+shadow_bounds['height']/2)
    run(100)
    with_shadow=Image.open(BytesIO(page.screenshot())).convert('RGB')
    page.locator('#cursor-shadow-layer').evaluate("e=>e.style.visibility='hidden'")
    run(100)
    without_shadow=Image.open(BytesIO(page.screenshot())).convert('RGB')
    page.locator('#cursor-shadow-layer').evaluate("e=>e.style.visibility=''")
    # Use a small patch instead of one pixel; shadow must visibly darken the floor.
    def brightness(im):
        return sum(sum(im.getpixel((sx+dx,sy+dy))) for dx in range(-2,3) for dy in range(-1,2))/45
    assert brightness(without_shadow)-brightness(with_shadow)>5, (brightness(without_shadow),brightness(with_shadow),sx,sy)
    check(True)
    page.emulate_media(reduced_motion='no-preference')
    pointer_ref(310,290)
    run(70)
    check(page.locator('#cursor-bot').get_attribute('data-mode')=='phase')
    check(page.locator('#cursor-shadow').is_visible())
    check(page.locator('#cursor-shadow-layer').evaluate("e=>e.style.maskImage.includes('data:image/png')"))
    for x,y,mode,shadow_expected in [(20,20,'hover',False),(203,357,'hover',False),(150,239,'hover',True),(748,291,'normal',True),(510,431,'normal',True)]:
        pointer_ref(x,y)
        run(90)
        check(page.locator('#cursor-bot').get_attribute('data-mode')==mode)
        check(page.locator('#cursor-shadow').is_visible()==shadow_expected)
        run(100)
        check(page.locator('#cursor-bot').get_attribute('data-mode')==mode)
    # Real wheel nodes deploy on the floor, roll with distance, and retract in air.
    pointer_ref(479,100)
    run(120)
    check(page.locator('#cursor-bot').get_attribute('data-drive')=='flight')
    pointer_ref(206,299)
    # Confirmed physical floor must deploy wheels on the first pointer event.
    check(page.locator('#cursor-bot').get_attribute('data-drive')=='roll')
    check(page.locator('#cursor-bot').evaluate("""e=>getComputedStyle(e.querySelector('.bot-thruster'),'::after').content==='none'"""))
    run(300)
    check(page.locator('#cursor-bot').get_attribute('data-drive')=='roll')
    check(page.locator('#cursor-bot .bot-wheel').count()==2)
    check(page.locator('#cursor-bot .bot-wheel').first.evaluate("e=>getComputedStyle(e).animationName==='cartoonWheelLand' || getComputedStyle(e).opacity==='1'"))
    angle=page.locator('#cursor-bot').evaluate("e=>e.style.getPropertyValue('--wheel-turn')")
    pointer_ref(208,299)
    check(page.locator('#cursor-bot').evaluate("e=>e.style.getPropertyValue('--wheel-turn')")!=angle)
    check(page.locator('#cursor-bot').evaluate("e=>Number(e.dataset.wheelFrame)===cartoonWheelPose(parseFloat(e.style.getPropertyValue('--wheel-turn'))).frame"))
    angle=page.locator('#cursor-bot').evaluate("e=>e.style.getPropertyValue('--wheel-turn')")
    run(250)
    check(page.locator('#cursor-bot').evaluate("e=>e.style.getPropertyValue('--wheel-turn')")==angle)
    # Exercise all directions with actual mouse events. Verify the head-on
    # wheel tread rather than the sidewall, and stable pose at rest.
    for x,y,heading,dir in [(212,299,0,'e'),(216,295,-45,'ne'),(216,291,-90,'n'),(212,287,-135,'nw'),(208,287,180,'w'),(204,291,135,'sw'),(204,295,90,'s'),(208,299,45,'se')]:
        pointer_ref(x,y)
        check(page.locator('#cursor-bot').get_attribute('data-dir')==dir)
        check(page.locator('#cursor-bot').evaluate("(e,h)=>Number(e.dataset.heading)===h",heading))
        if dir in ('n','s'):
            check(page.locator('#cursor-bot .bot-hub').first.evaluate("e=>Number(getComputedStyle(e).opacity)===0"))
            check(page.locator('#cursor-bot .bot-tire').first.evaluate("e=>Number(getComputedStyle(e,'::after').opacity)===1"))
    heading=page.locator('#cursor-bot').get_attribute('data-heading')
    run(200)
    check(page.locator('#cursor-bot').get_attribute('data-heading')==heading)
    if screenshot_dir:
        page.screenshot(path=str(Path(screenshot_dir) / 'cursor-wheels.png'))
    pointer_ref(479,100)
    check(page.locator('#cursor-bot').get_attribute('data-drive')=='flight')
    run(200)
    check(page.locator('#cursor-bot').get_attribute('data-mode')=='hover')
    check(page.locator('#cursor-shadow-layer').get_attribute('data-surface')=='orreryAir')
    check(page.locator('#cursor-shadow').is_visible())
    pointer_ref(350,250)
    check(page.locator('#cursor-bot').evaluate("e=>getComputedStyle(e).pointerEvents==='none'"))
    check(page.locator('#scene').evaluate("e=>getComputedStyle(e).cursor==='none'"))
    check(not page.locator('#visitor').is_visible())
    page.locator('#scene').evaluate("""e=>e.dispatchEvent(new PointerEvent('pointermove',
        {pointerType:'mouse',clientX:450,clientY:250,bubbles:true}))""")
    check(page.locator('#cursor-bot').get_attribute('data-dashing') == 'true')
    run(150)
    check(page.locator('#cursor-bot').get_attribute('data-dashing') == 'false')
    page.locator('.hotspot[aria-label="Koi pond"]').evaluate('e=>e.click()')
    check(page.locator('.fx-pond').count() == 1)
    if real_art:
        page.wait_for_function("document.getElementById('scene').dataset.artReady==='true'")
        run(350)
        check(page.locator('.fx-pond canvas').count()==1)
        # Ambient channels use the same source art, but yield to an active click.
        check(page.locator('.ambient-fx canvas[data-ambient]').count()==29)
        check(not page.locator('.ambient-fx [data-ambient="pond"]').is_visible())
        check(page.locator('.ambient-fx').evaluate("e=>getComputedStyle(e).pointerEvents==='none'"))
        # Source-aligned channel alpha must remain invariant across animated frames.
        snapshot = """c=>{const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
            let rgb=2166136261,alpha=2166136261,opaque=0;
            for(let i=0;i<a.length;i+=4){rgb=Math.imul(rgb^a[i],16777619);rgb=Math.imul(rgb^a[i+1],16777619);
              rgb=Math.imul(rgb^a[i+2],16777619);alpha=Math.imul(alpha^a[i+3],16777619);if(a[i+3])opaque++;}
            return [rgb,alpha,opaque];}"""
        channels = page.locator('.ambient-fx canvas[data-ambient]:not([hidden])')
        # Authored room objects own some of the old flattened ambient
        # channels, so those duplicate canvases are intentionally hidden.
        # The authored release suppresses duplicate channels under its
        # independent overlays. Verify visible source channels by identity:
        # all six falls remain active; the clicked pond yields until reset.
        # The full installed-channel count is asserted above.
        required_channels={'waterfalls','waterfall-pond','waterfall-distant-left',
            'waterfall-city','waterfall-distant-right','waterfall-distant-low',
            'telescope-focus'}
        before_ids=channels.evaluate_all("(cs)=>cs.map(c=>c.dataset.ambient).sort()")
        before = channels.evaluate_all("(cs)=>cs.map("+snapshot+")")
        run(250)
        after_ids=channels.evaluate_all("(cs)=>cs.map(c=>c.dataset.ambient).sort()")
        after = channels.evaluate_all("(cs)=>cs.map("+snapshot+")")
        assert before_ids==after_ids and len(before)==len(after)==len(before_ids)>0 and required_channels.issubset(before_ids) and "pond" not in before_ids,(before_ids,after_ids)
        check(True)
        check(all(a[1:]==b[1:] for a,b in zip(before,after)))
        check(any(a[0]!=b[0] and a[2]>0 for a,b in zip(before,after)))
        check(page.locator('.fx-pond canvas').evaluate("""c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
            let opaque=0,clear=0;for(let i=3;i<d.length;i+=4){if(d[i])opaque++;else clear++;}return opaque>0&&clear>0;}"""))
    page.locator('.hotspot[aria-label="Koi pond"]').evaluate('e=>e.click()')
    check(page.locator('.fx-pond').count() == 1)
    run(1600)
    check(page.locator('.object-fx').count() == 0)
    if real_art:
        check(page.locator('.ambient-fx [data-ambient="pond"]').is_visible())
        fish=page.locator('[data-ambient-motion="koi"]')
        check(fish.is_visible())
        before=fish.evaluate("c=>c.toDataURL()")
        step=int(page.locator('#scene').get_attribute('data-ambient-step'))
        run(500)
        check(fish.evaluate("c=>c.toDataURL()")!=before)
        check(int(page.locator('#scene').get_attribute('data-ambient-step'))>step)
        falls=page.locator('.ambient-fx canvas[data-ambient^="waterfall"]')
        check(falls.count()==6)
        check(falls.evaluate_all("cs=>cs.every(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0))"))
        fall_before=falls.evaluate_all("cs=>cs.map(c=>c.toDataURL())")
        # A single sample can coincide with a periodic ribbon phase. Each
        # separate surface must still visibly animate at some sampled phase.
        changed=[False]*len(fall_before)
        for elapsed in (500,137,263):
            run(elapsed)
            current=falls.evaluate_all("cs=>cs.map(c=>c.toDataURL())")
            changed=[prior or a!=b for prior,a,b in zip(changed,fall_before,current)]
        assert all(changed),('waterfall surfaces did not animate',changed)
        check(True)
        props=page.locator('.ambient-fx canvas[data-ambient-motion]:not([data-ambient-motion="koi"])')
        check(props.count()==4)
        check(props.evaluate_all("cs=>cs.every(c=>c.width<350&&c.height<250&&getComputedStyle(c).pointerEvents==='none')"))
        check(page.locator('[data-ambient="telescope-focus"]').is_visible())
        old=props.evaluate_all("cs=>cs.map(c=>c.toDataURL())")
        run(500)
        new=props.evaluate_all("cs=>cs.map(c=>c.toDataURL())")
        check(sum(a!=b for a,b in zip(old,new))>=2)
        check(page.locator('[data-ambient-motion="planets"]').count()==0)
        page.wait_for_function("!!document.getElementById('scene').dataset.articulationStatus")
        import json
        status=json.loads(page.locator('#scene').get_attribute('data-articulation-status'))
        check({o['id'] for o in status['objects']}=={'pink-tree','gold-orrery','windmill','antenna-dish'})
        check(status['waterfalls']==6 and status['windmill']['blades']==3)
        check(all(o['pixels']>=12 for o in status['objects']))
        check(all(o['rect'][0]>=0 and o['rect'][1]>=0 and o['rect'][0]+o['rect'][2]<=1670 and o['rect'][1]+o['rect'][3]<=941 for o in status['objects']))
        for name in ['pink-tree','gold-orrery','windmill']:
            layer=page.locator(f'[data-articulation="{name}"]')
            check(layer.count()==1)
            old=layer.evaluate("c=>c.toDataURL()")
            run(500)
            check(old!=layer.evaluate("c=>c.toDataURL()"))
        dish=page.locator('[data-articulation="antenna-dish"]')
        check(dish.count()==1 and not dish.is_visible())
        page.locator('.hotspot[aria-label="Antenna dish"]').evaluate('e=>e.click()')
        run(650)
        check(dish.is_visible() and float(dish.get_attribute('data-angle'))<-.1)
        left=dish.evaluate("c=>c.toDataURL()")
        run(1300)
        check(dish.is_visible() and float(dish.get_attribute('data-angle'))>.1)
        check(left!=dish.evaluate("c=>c.toDataURL()"))
        run(800)
        check(not dish.is_visible())
        assembly=page.locator('[data-articulation="gold-orrery"]')
        page.locator('.hotspot[aria-label="Orrery"]').evaluate('e=>e.click()')
        run(100)
        check(not assembly.is_visible())
        run(1600)
        check(assembly.is_visible())
    page.locator('#scene').evaluate("e=>e.dispatchEvent(new PointerEvent('pointerleave',{pointerType:'mouse'}))")
    check(not page.locator('#cursor-bot').is_visible())
    check(page.locator('#scene').evaluate("e=>getComputedStyle(e).cursor!=='none'"))
    page.locator('#scene').evaluate("e=>e.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',bubbles:true}))")
    check(page.locator('#visitor').is_visible())
    page.emulate_media(reduced_motion='reduce'); run(100)
    page.locator('.hotspot[aria-label="Koi pond"]').evaluate('e=>e.click()')
    check(page.locator('.object-fx').count() == 0)
    if real_art:
        page.wait_for_function("document.getElementById('scene').dataset.artReady==='true'")
        check(not missing)
        check(page.locator('#orbit-image').evaluate('e=>e.complete && e.naturalWidth > 1'))
    # Resume the real event loop so a matchMedia change can be dispatched
    # by the browser. Animation frames are otherwise under the virtual clock.
    page.clock.resume()
    try:page.locator('.ambient-fx').wait_for(state='hidden',timeout=5000)
    except Exception:
        print('reduced-motion ambient diagnostics',page.evaluate("()=>({matches:matchMedia('(prefers-reduced-motion: reduce)').matches,hidden:document.querySelector('.ambient-fx').hidden,frames:window.framesRun})"),'page errors',errors,flush=True)
        raise
    check(not page.locator('.ambient-fx').is_visible())
    if screenshot_dir:
        page.screenshot(path=str(Path(screenshot_dir) / 'mobile.png'))
    check(not errors)
    browser.close()
print(f'{checks} browser interaction assertions passed (artwork: {"real" if real_art else "stubbed"}).')
