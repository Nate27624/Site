"""Real-art sprite review smoke test and downloadable comparison screenshots."""
from pathlib import Path
from datetime import datetime,timezone,timedelta
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
import json
from io import BytesIO
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = root / "homepage-screenshots" / "sprite-review"
out.mkdir(parents=True, exist_ok=True)
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/index.html"
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1600, "height": 1000}, accept_downloads=True)
        page.clock.install()
        def pause_clock():
            now=datetime.fromtimestamp(page.evaluate('Date.now()')/1000,tz=timezone.utc)
            page.clock.pause_at(now+timedelta(seconds=.25))
        def spin_chair(hit):
            # The legacy animation is wall-time based; software-rendered CI
            # can skip a whole 1.6s spin between frame observations. Step its
            # real browser RAF at deterministic timestamps, not fixed sleeps.
            pause_clock()
            try:
                page.mouse.move(*hit);page.mouse.click(*hit)
                page.clock.fast_forward(450)
                assert page.locator('#scene').get_attribute('data-player-seat')=='spin'
                page.clock.fast_forward(400)
                assert int(page.locator('#scene').get_attribute('data-chair-frame'))>0
                page.clock.fast_forward(1300)
                assert page.locator('#scene').get_attribute('data-player-seat')=='seated'
                assert page.locator('#scene').get_attribute('data-chair-frame')=='0'
                assert page.locator('#cursor-bot').get_attribute('data-dir')=='ne'
            finally:page.clock.resume()
        errors = []
        def record_error(error):
            errors.append(str(error))
            print("Homepage JavaScript error:", error, flush=True)
        page.on("pageerror", record_error)
        # Normal interactive homepage must boot and advance its animation clock.
        # Catch synchronous startup errors before a long sprite-review timeout.
        page.goto(url + "?view=full")
        assert not errors, errors
        page.wait_for_function("document.querySelector('#layered-blossom-tree')?.dataset.swayPlaying==='true'", timeout=20000)
        first = page.locator('#layered-blossom-tree').get_attribute('data-sway-frame')
        page.wait_for_function("frame=>document.querySelector('#layered-blossom-tree').dataset.swayFrame!==frame", arg=first, timeout=4000)
        assert not errors, errors
        # The legacy scene's ambient clock only runs when that renderer is active.
        page.goto(url + "?view=full&scene=legacy")
        page.wait_for_function("Number(document.querySelector('#scene')?.dataset.ambientStep) >= 2", timeout=20000)
        assert not errors, errors
        page.goto(url + "?view=full&stairs=independent")
        assert not errors, errors
        page.wait_for_function("document.querySelector('#scene')?.dataset.stairArtwork === 'independent' && Number(document.querySelector('#scene')?.dataset.ambientStep) >= 2", timeout=20000)
        assert not errors, errors
        # Phase A is now the default, and all its sprites use the shared world toggle.
        for mode in ["?view=full&worldDebug=1", "?view=full&stairs=independent&objects=world&worldDebug=1"]:
            page.emulate_media(reduced_motion="reduce")
            page.goto(url + mode)
            page.wait_for_function("document.querySelector('#scene').dataset.phaseA==='ready' && document.querySelector('#scene').dataset.authoredLounge==='ready' && document.querySelector('#scene').dataset.depthRefined==='true'", timeout=30000)
            assert page.evaluate("""()=>{const ids=['sofa','coffee-table','search-globe','table-mug-left','table-mug-right','sofa-side-books'];
                return ids.every(id=>worldObjectRecords.get(id)?.source==='authored-sprite' &&
                    worldObjectParts.get(id)?.length>0 &&
                    worldObjectParts.get(id).every(c=>c.dataset.authoredModel && !c.hidden)) &&
                    worldObjectRecords.get('table-mug-left').parent==='coffee-table' &&
                    worldObjectRecords.get('table-mug-right').parent==='coffee-table';}""")
            if "objects=world" in mode:
                assert page.evaluate("""()=>['kitchen-stool-left','kitchen-stool-right','terrace-bench','lounge-left-plant','lounge-plant'].every(id=>worldObjectRecords.get(id)?.source==='authored-sprite' && worldObjectParts.get(id)?.every(c=>c.dataset.authoredModel))""")
            else:
                assert page.locator("#authored-lounge-backing").is_visible()
            page.emulate_media(reduced_motion="reduce")
            assert page.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches")
            assert page.evaluate("""async()=>{for(const [id,asset,w,h] of [['sofa','sofa',448,176],['table-mug-left','mug',36,30],['table-mug-right','mug',26,30]]){
                const parts=worldObjectParts.get(id),a=document.createElement('canvas'),b=document.createElement('canvas');
                a.width=b.width=w;a.height=b.height=h;
                const g=a.getContext('2d'),q=b.getContext('2d');q.imageSmoothingEnabled=false;
                let x=0;for(const c of parts){g.drawImage(c,x,0);x+=c.width;}
                const im=new Image();im.src='assets/objects/authored-v1/'+asset+'.svg';await im.decode();q.drawImage(im,0,0,w,h);
                const p=g.getImageData(0,0,w,h).data,e=q.getImageData(0,0,w,h).data;
                if(!p.every((v,i)=>Math.abs(v-e[i])<=1)||!p.some((v,i)=>i%4===3&&v===0)){const bad=p.findIndex((v,i)=>Math.abs(v-e[i])>1);throw Error("Lounge mismatch "+id+" pixel="+bad+" actual="+p[bad]+" expected="+e[bad]+" widths="+parts.map(c=>c.width).join(","));}
            }return true;}""")

            assert page.evaluate("""()=>{const s=document.querySelector('#scene'), parts=[...s.querySelectorAll('[data-phase-a-object]')];
                return new Set(parts.map(c=>c.dataset.phaseAObject)).size===20 &&
                    s.dataset.phaseAObjectCount==='20' &&
                    document.querySelector('#workstation-phase-a-backing')!==null &&
                    worldObjectRecords.get('workstation-mug').parent==='workstation' &&
                    parts.every(c=>!c.hidden && c.dataset.worldSource==='authored-sprite');}""")
            page.emulate_media(reduced_motion="reduce")
            page.screenshot(path=str(out / ("phase-a-world.png" if "objects=world" in mode else "phase-a-homepage.png")))
            page.get_by_role("button",name="Hide world objects").click()
            assert page.evaluate("""()=>[...document.querySelectorAll('[data-world-object]')].every(c=>c.hidden) &&
                !document.querySelector('#workstation-phase-a-backing').hidden""")
            page.screenshot(path=str(out / ("phase-a-world-clean.png" if "objects=world" in mode else "phase-a-homepage-clean.png")))
            page.get_by_role("button",name="Show world objects").click()
            assert page.evaluate("()=>[...document.querySelectorAll('[data-phase-a-object]')].every(c=>!c.hidden)")
            assert not errors, errors
            page.emulate_media(reduced_motion="no-preference")
        # The normal homepage must show the authored chair without enabling
        # the rest of the experimental world renderer.
        page.goto(url + "?view=full&phaseA=legacy")
        page.wait_for_function("document.querySelector('#scene').dataset.authoredChair==='ready' && document.querySelector('#scene').dataset.authoredDesk==='ready'", timeout=30000)
        assert page.locator("#scene").get_attribute("data-chair-artwork") == "swivel-atlas"
        assert page.evaluate("""()=>worldObjectRecords.size===2 &&
            worldObjectRecords.get('workstation').source==='authored-sprite' &&
            document.querySelector('#workstation-backing')!==null &&
            worldObjectRecords.get('desk-chair').source==='authored-sprite' &&
            document.querySelector('#desk-chair-backing')!==null &&
            getComputedStyle(document.querySelector('#scene')).backgroundImage!=='none'""")
        chair=page.locator('[data-world-object="desk-chair"]')
        box=chair.bounding_box()
        assert box and box["width"]>0 and box["height"]>0
        page.emulate_media(reduced_motion="reduce")
        page.wait_for_timeout(100)
        shown=Image.open(BytesIO(page.screenshot(clip=box))).convert("RGB")
        chair.evaluate("e=>e.style.visibility='hidden'")
        hidden=Image.open(BytesIO(page.screenshot(clip=box))).convert("RGB")
        chair.evaluate("e=>e.style.removeProperty('visibility')")
        assert sum(1 for rgb in ImageChops.difference(shown,hidden).getdata() if max(rgb)>12)>100
        shown.save(out / "homepage-chair-visible.png")
        hidden.save(out / "homepage-chair-backing.png")
        page.emulate_media(reduced_motion="no-preference")
        page.wait_for_timeout(100)
        hit=page.evaluate("""()=>{const c=document.querySelector('[data-world-object="desk-chair"]'),r=c.getBoundingClientRect(),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
            for(let y=8;y<c.height/2;y++)for(let x=8;x<c.width-8;x++)if(d[(y*c.width+x)*4+3]>=128)return [r.left+(x+.5)/c.width*r.width,r.top+(y+.5)/c.height*r.height];return null;}""")
        assert hit
        spin_chair(hit)
        page.screenshot(path=str(out / "homepage-chair-seated.png"))
        pause_clock()
        try:
            page.mouse.click(*hit);page.clock.fast_forward(450)
            assert page.locator('#scene').get_attribute('data-player-seat')=='spin'
            page.mouse.move(hit[0]-90,hit[1]+60)
            page.clock.fast_forward(1700);page.clock.fast_forward(350)
            assert page.locator('#scene').get_attribute('data-player-seat') is None
            assert page.locator('#scene').get_attribute('data-chair-frame')=='0'
        finally:page.clock.resume()
        assert not errors, errors
        # A missing atlas must retain the independent static chair and seat.
        page.route("**/assets/objects/desk-chair/swivel.png",lambda route:route.abort())
        page.goto(url + "?view=full&phaseA=legacy")
        page.wait_for_function("document.querySelector('#scene').dataset.authoredChair==='ready'",timeout=30000)
        assert page.locator("#scene").get_attribute("data-chair-artwork")=="static-fallback"
        assert page.locator('[data-world-object="desk-chair"]').is_visible()
        page.unroute("**/assets/objects/desk-chair/swivel.png")
        assert not errors, errors
        # The clean repair must have no hard perimeter seam against the source.
        page.goto(url + "?view=full&phaseA=legacy&chair=hidden&desk=legacy")
        page.wait_for_function("document.querySelector('#scene').dataset.chairInspection==='hidden'", timeout=30000)
        assert not page.locator('[data-world-object="desk-chair"]').is_visible()
        edge = page.evaluate("""async()=>{const c=document.querySelector('#desk-chair-backing'),img=new Image();
            img.src='assets/environments/house-clean-v1.png';await img.decode();
            const source=document.createElement('canvas');source.width=img.naturalWidth;source.height=img.naturalHeight;
            const g=source.getContext('2d');g.drawImage(img,0,0);
            const [x,y,w,h]=nativeWorldRect(authoredChairSpec.backingRect,source.width,source.height);
            const old=g.getImageData(x,y,w,h).data,now=c.getContext('2d').getImageData(0,0,w,h).data;
            let perimeter=0,off=0,changed=0,max=0;
            for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=(j*w+i)*4;
                const diff=Math.max(...[0,1,2].map(q=>Math.abs(old[k+q]-now[k+q])));
                if(diff>2)changed++;
                if(i===0||j===0||i===w-1||j===h-1){perimeter++;if(diff>2)off++;max=Math.max(max,diff);}}
            return {perimeter,off,changed,max};}""")
        print("Native chair-free repair perimeter:",edge,flush=True)
        assert edge["off"]==0 and edge["changed"]>1000,edge
        page.locator("#desk-chair-backing").screenshot(path=str(out / "chair-free-native-repair.png"))
        assert not errors,errors
        # A full-size authored desk is separate from its clean backing and chair.
        page.goto(url + "?view=full&phaseA=legacy&desk=hidden&chair=hidden")
        page.wait_for_function("document.querySelector('#scene').dataset.deskInspection==='hidden'",timeout=30000)
        assert page.evaluate("""()=>{const parts=[...document.querySelectorAll('[data-world-object="workstation"]')];return parts.length>20&&parts.every(c=>c.hidden)&&Number(document.querySelector('#scene').dataset.authoredDeskPixels)>10000;}""")
        assert not page.locator('[data-world-object="desk-chair"]').is_visible()
        assert page.locator("#workstation-backing").is_visible()
        page.locator("#workstation-backing").screenshot(path=str(out/"workstation-clean-backing.png"))
        page.goto(url+"?view=full&phaseA=legacy&chair=hidden")
        page.wait_for_function("document.querySelector('#scene').dataset.authoredDesk==='ready'",timeout=30000)
        assert page.evaluate("""()=>[...document.querySelectorAll('[data-world-object="workstation"]')].every(c=>!c.hidden)""")
        page.screenshot(path=str(out/"workstation-redesign.png"))
        assert not errors,errors
        # Real rendered-pixel smoke test, before unrelated sprite-inventory checks.
        # Freeze ambient animation and compare the robot bounding box with and
        # without the robot; DOM visibility alone cannot detect a fully clipped bot.
        page.emulate_media(reduced_motion="reduce")
        for mode in ["?view=full&phaseA=legacy", "?view=full&phaseA=legacy&stairs=independent", "?view=full&phaseA=legacy&stairs=independent&objects=world&worldDebug=1"]:
            page.goto(url + mode)
            page.wait_for_function("document.querySelector('#scene')?.dataset.depthRefined === 'true'", timeout=20000)
            if "objects=world" in mode:
                assert page.locator("#scene").get_attribute("data-world-objects") == "ready"
                assert page.evaluate("""()=>{const s=document.querySelector('#scene'),n=worldObjectRecords.size;
                    return n>=15 && ['sofa','coffee-table','search-globe','table-mug-left','table-mug-right','desk-chair','terrace-bench','kitchen-stool-left','kitchen-stool-right'].every(id=>worldObjectRecords.has(id)) &&
                        worldObjectRecords.get('table-mug-left').parent==='coffee-table' &&
                        worldObjectRecords.get('table-mug-left').footprint===null &&
                        worldObjectRecords.get('coffee-table').footprint.length>=3 &&
                        railFamilies.every(f=>[...worldObjectRecords.values()].some(r=>r.family===f)) &&
                        Number(s.dataset.worldObjectPixels)>1000 &&
                        getComputedStyle(s).backgroundImage==='none' &&
                        !actorClipOccluders(occluderBounds).some(o=>worldObjectParts.has(o.name));
                }""")
                # Compact furniture must have exactly one depth plane.
                assert page.evaluate("""()=>{const rec=worldObjectRecords.get('desk-chair'),parts=worldObjectParts.get('desk-chair');
                    return rec.depthMode==='whole' && parts.length===1 &&
                        Number(parts[0].style.zIndex)===depth(rec.sortDepth)+1 &&
                        [605,615,621,630,638].every(x=>{
                            const a=worldCompactContact(rec,x,255,false),b=worldCompactContact(rec,x,290,false),c=worldCompactContact(rec,x,255,true);
                            return !a.front && b.front && (x===605?!c.inside&&!c.front:c.inside&&c.front) &&
                                depth(a.depth)<Number(parts[0].style.zIndex) &&
                                depth(b.depth)>Number(parts[0].style.zIndex);
                        });
                }""")
                # Recombine the cleaned backing and independently owned
                # sprites at native resolution; only authored chair art may differ.
                audit = page.evaluate("""async()=>{const b=document.getElementById('world-object-backing'),
                    c=document.createElement('canvas');c.width=b.width;c.height=b.height;
                    const g=c.getContext('2d');g.drawImage(b,0,0);
                    const all=[...document.querySelectorAll('[data-world-object]')];
                    for(const a of all)g.drawImage(a,Math.round(parseFloat(a.style.left)*c.width/100),Math.round(parseFloat(a.style.top)*c.height/100));
                    const reconstructed=g.getImageData(0,0,c.width,c.height).data;
                    const im=new Image();im.src='assets/environments/house-clean-v1.png';await im.decode();
                    g.clearRect(0,0,c.width,c.height);g.drawImage(im,0,0);
                    const original=g.getImageData(0,0,c.width,c.height).data;
                    const clean=b.getContext('2d').getImageData(0,0,c.width,c.height).data;
                    const chair=worldObjectParts.get('desk-chair')[0],rec=worldObjectRecords.get('desk-chair');
                    const [x,y,w,h]=nativeWorldRect(authoredChairSpec.backingRect,c.width,c.height);
                    const [sx,sy,sw,sh]=nativeWorldRect(authoredChairSpec.spriteRect,c.width,c.height);
                    const repairImage=new Image();repairImage.src=rec.backing;await repairImage.decode();
                    const patch=document.createElement('canvas');patch.width=w;patch.height=h;
                    const pg=patch.getContext('2d');pg.imageSmoothingEnabled=false;pg.drawImage(repairImage,0,0,w,h);
                    const oldChairSamples=[[614,230],[623,238],[635,245],[646,246],[630,269],[617,272],[645,272],[632,276]];
                    const coverage=oldChairSamples.every(([mx,my])=>pg.getImageData(Math.round(mx*c.width/835)-x,Math.round(my*c.height/471)-y,1,1).data[3]===255);
                    const spriteImage=new Image();spriteImage.src=rec.asset;await spriteImage.decode();
                    const temp=document.createElement('canvas');temp.width=sw;temp.height=sh;
                    const tg=temp.getContext('2d');tg.imageSmoothingEnabled=false;paintChairFrame(temp,spriteImage,0);
                    const expected=tg.getImageData(0,0,sw,sh).data,actual=chair.getContext('2d').getImageData(0,0,sw,sh).data;
                    const exactSprite=actual.every((v,i)=>v===expected[i]);
                    let mismatch=0,replacement=0,changed=0;
                    for(let k=0;k<original.length;k+=4){
                        const px=(k/4)%c.width,py=Math.floor(k/4/c.width);
                        if([0,1,2,3].some(j=>original[k+j]!==reconstructed[k+j])){
                            if(px>=x&&px<x+w&&py>=y&&py<y+h)replacement++;else mismatch++;
                        }
                        if([0,1,2,3].some(j=>original[k+j]!==clean[k+j]))changed++;
                    }
                    return {mismatch,replacement,changed,parts:all.length,exactSprite,coverage,source:rec.source};
                }""")
                print("Independent world reconstruction:",audit,flush=True)
                assert audit["mismatch"]==0 and audit["replacement"]>1000 and audit["changed"]>1000 and audit["exactSprite"] and audit["coverage"] and audit["source"]=="authored-sprite",audit
                # A real screenshot comparison proves the chair contributes visible pixels, not merely a DOM node.
                chair=page.locator('[data-world-object="desk-chair"]')
                assert page.locator("#scene").get_attribute("data-chair-artwork")=="swivel-atlas"
                assert chair.is_visible()
                box=chair.bounding_box()
                assert box and box["width"]>0 and box["height"]>0,box
                shown=Image.open(BytesIO(page.screenshot(clip=box))).convert("RGB")
                chair.evaluate("e=>e.style.visibility='hidden'")
                hidden=Image.open(BytesIO(page.screenshot(clip=box))).convert("RGB")
                chair.evaluate("e=>e.style.removeProperty('visibility')")
                delta=ImageChops.difference(shown,hidden)
                changed=sum(1 for rgb in delta.getdata() if max(rgb)>12)
                print("Chair rendered pixels:",changed,flush=True)
                assert changed>100,changed
                shown.save(out / "chair-visible.png")
                hidden.save(out / "chair-clean-backing.png")
                page.screenshot(path=str(out / "world-objects.png"))
                page.get_by_role("button",name="Hide world objects").click()
                page.screenshot(path=str(out / "world-backing.png"))
                page.get_by_role("button",name="Show world objects").click()
            for x, y in [(310,319), (422,354), (400,425), (310,319)]:
                point = page.locator("#scene").evaluate("(e,[x,y])=>{const r=e.getBoundingClientRect();return [r.left+x/835*r.width,r.top+y/471*r.height]}", [x,y])
                page.mouse.move(*point)
                bot = page.locator("#cursor-bot")
                assert bot.is_visible(), (mode,x,y,errors)
                page.wait_for_timeout(150)
                box = bot.bounding_box()
                assert box and box["width"]>0 and box["height"]>0, (mode,x,y)
                clip = dict(x=max(0,box["x"]),y=max(0,box["y"]),width=box["width"],height=box["height"])
                shown = Image.open(BytesIO(page.screenshot(clip=clip))).convert("RGB")
                bot.evaluate("e=>e.style.visibility='hidden'")
                hidden = Image.open(BytesIO(page.screenshot(clip=clip))).convert("RGB")
                bot.evaluate("e=>e.style.removeProperty('visibility')")
                diff = ImageChops.difference(shown,hidden)
                changed = sum(1 for rgb in diff.getdata() if max(rgb)>12)
                print("Player rendered pixels:",mode,x,y,changed,flush=True)
                assert changed>12, (mode,x,y,changed,bot.evaluate("e=>({mode:e.dataset.mode,fade:e.dataset.stairFade,clip:e.parentElement.style.clipPath.slice(0,120)})"),errors)
            if "objects=world" in mode:
                # Move directly through the chair and return to the clear floor.
                for x,y in [(621,254),(621,291),(630,270),(645,295)]:
                    point=page.locator("#scene").evaluate("(e,[x,y])=>{const r=e.getBoundingClientRect();return [r.left+x/835*r.width,r.top+y/471*r.height]}",[x,y])
                    page.mouse.move(*point)
                    page.wait_for_timeout(180)
                    bot=page.locator("#cursor-bot")
                    state=bot.evaluate("""e=>({fade:e.dataset.worldFurnitureFade,
                        z:Number(e.parentElement.style.zIndex),
                        opacity:Number(getComputedStyle(e).opacity),
                        chairZ:Number(document.querySelector('[data-world-object="desk-chair"]').style.zIndex),
                        fallback:e.dataset.renderFallback})""")
                    print("Chair depth sample:",x,y,state,flush=True)
                    assert not state.get("fallback"),state
                    if x==621 and y==254:
                        assert state["fade"]=="desk-chair" and state["z"]>state["chairZ"] and state["opacity"]<.3,state
                    if x==621 and y==291:
                        assert state["z"]>state["chairZ"] and state.get("fade") in (None,"clear"),state
                    page.screenshot(path=str(out / f"world-chair-{x}-{y}.png"))
            assert not errors,errors
        # Real animation writes to owned sprites, not duplicated ambient crops.
        page.emulate_media(reduced_motion="no-preference")
        page.goto(url + "?view=full&phaseA=legacy&stairs=independent&objects=world")
        page.wait_for_function("document.querySelector('#scene').dataset.worldObjects==='ready' && Number(document.querySelector('#scene').dataset.ambientStep)>2", timeout=30000)
        page.wait_for_function("""()=>{const c=document.querySelector('[data-world-object="table-mug-left"]');
            return c && c.dataset.worldFrame!==undefined &&
                ![...document.querySelectorAll('[data-furniture="desk-chair"]')].some(e=>!e.hidden) &&
                document.querySelector('[data-ambient="globe"]')?.hidden;}""", timeout=15000)
        assert page.evaluate("""()=>{const c=document.querySelector('[data-world-object="desk-chair"]'),p=worldStripBase.get(c),
            d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
            return d.every((v,i)=>i%4!==3||v===p.pixels[i]);}""")
        assert not errors, errors
        page.screenshot(path=str(out / "world-furniture-motion.png"))
        # Exercise actual chair interaction, including a nonzero frame and return to idle.
        hit=page.evaluate("""()=>{const c=document.querySelector('[data-world-object="desk-chair"]'),r=c.getBoundingClientRect(),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
            for(let y=8;y<c.height/2;y++)for(let x=8;x<c.width-8;x++)if(d[(y*c.width+x)*4+3]>=128)return [r.left+(x+.5)/c.width*r.width,r.top+(y+.5)/c.height*r.height];return null;}""")
        assert hit, "No clickable chair pixels"
        spin_chair(hit)
        assert not errors,errors
        page.screenshot(path=str(out / "chair-seated.png"))
        page.goto(url + "?sprites=review",wait_until="domcontentloaded",timeout=120000)
        assert not errors, errors
        page.wait_for_function("document.querySelector('#scene')?.dataset.spriteMode === 'review' && document.querySelector('#scene')?.dataset.depthRefined === 'true'", timeout=120000)
        cards = page.locator("#sprite-review [data-cards] article")
        expected = page.evaluate('occluderBounds.length')
        assert cards.count() == expected, (cards.count(),expected)
        page.locator("#sprite-review").screenshot(path=str(out / "comparison.png"))
        with page.expect_download() as dl:
            page.locator("#sprite-review [data-report]").click()
        dl.value.save_as(out / "audit.json")
        report = json.loads((out / "audit.json").read_text())
        assert len(report["objects"]) == expected
        assert all(a["old"] == a["candidate"] + a["removed"] for a in report["objects"])
        assert all(a["candidate"] > 0 for a in report["objects"]), "empty candidate requires investigation"
        for name in ["sofa", "stair-near-rail-top", "stair-near-rail-post-0", "desk-front-rail-top", "desk-front-planter"]:
            page.locator("#sprite-" + name).scroll_into_view_if_needed()
            page.locator("#sprite-" + name).screenshot(path=str(out / (name + ".png")))
        page.goto(url + "?sprites=preview",wait_until="domcontentloaded",timeout=120000)
        page.wait_for_function("document.querySelector('#scene')?.dataset.spriteMode === 'preview' && document.querySelector('#scene')?.dataset.depthRefined === 'true'", timeout=120000)
        page.locator("#sprite-review [data-close]").click()
        page.screenshot(path=str(out / "candidate-scene.png"))
        assert not errors, errors
        browser.close()
finally:
    server.shutdown()
