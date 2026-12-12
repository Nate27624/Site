"""Verify isolated region replacement against the actual house plate."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT)))
Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/art-lab/parallel.html?structural=1&mode=original&actors=0"
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1440, "height": 1000}, reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        page.wait_for_function("document.querySelectorAll('#structuralControls input[data-state=ready]').length===4", timeout=30000)
        page.wait_for_function("!document.querySelector('#authoredLounge').disabled")
        page.locator("#authoredLounge").uncheck()
        for id in ["treeToggle", "millToggle", "plantToggle", "orreryToggle"]:
            page.locator("#"+id).uncheck()
        for id in ["desk", "greenhouse", "lab", "pond"]:
            page.locator("#structural-"+id).uncheck()
        page.evaluate("""() => {
            const c=document.querySelector('#scene'),g=c.getContext('2d');
            window.capture=()=>g.getImageData(0,0,c.width,c.height).data;
            window.original=capture();
            window.delta=(base,rects)=>{
                const now=capture(); let changed=0,outside=0;
                for(let k=0;k<now.length;k+=4){
                    if(now[k]===base[k]&&now[k+1]===base[k+1]&&now[k+2]===base[k+2]&&now[k+3]===base[k+3])continue;
                    changed++;const x=(k/4)%c.width,y=Math.floor(k/4/c.width);
                    if(!rects.some(([a,b,w,h])=>x>=a&&x<a+w&&y>=b&&y<b+h))outside++;
                }
                return {changed,outside};
            };
        }""")
        for id,rects in {
            "desk":[[1030,345,470,280]],
            "greenhouse":[[1220,220,400,115]],
            "lab":[[1025,695,80,75],[1105,680,165,100]],
            "pond":[[300,680,190,65]],
        }.items():
            page.locator("#structural-"+id).check()
            page.locator("#mode").select_option("clean")
            page.wait_for_function("r=>delta(original,r).changed>100",arg=rects)
            clean=page.evaluate("r=>delta(original,r)",rects)
            assert clean["outside"]==0, (id,clean)
            page.evaluate("window.clean=capture()")
            page.locator("#mode").select_option("replacement")
            page.wait_for_function("r=>delta(clean,r).changed>100",arg=rects)
            result=page.evaluate("r=>delta(original,r)",rects)
            assert result["outside"]==0, (id,result)
            page.locator("#scene").screenshot(path=str(ROOT/f"art-structural-{id}.png"))
            page.locator("#structural-"+id).uncheck()
            page.wait_for_function("delta(original,[]).changed===0")
            print(id, clean, result)
        page.locator("#structural-desk").check()
        page.wait_for_function("delta(original,[[1030,345,470,280]]).changed>100")
        page.locator("#workstationInspector summary").click()
        assert page.locator("#deskParts input").count() == 20
        # Every individual preview must contain both real opaque art and transparent pixels.
        # This catches rectangular background crops in addition to the assembly hide/show test.
        ids=page.locator("#deskIsolate option").evaluate_all("els=>els.map(e=>e.value)")
        for object_id in ids:
            page.locator("#deskIsolate").select_option(object_id)
            stats=page.evaluate("""() => {
                const c=document.querySelector("#deskIsolated"),g=c.getContext("2d"),
                    d=g.getImageData(0,0,c.width,c.height).data;
                let empty=0,solid=0;
                for(let i=3;i<d.length;i+=4){if(d[i]===0)empty++;if(d[i]===255)solid++;}
                return {empty,solid,total:c.width*c.height};
            }""")
            assert stats["empty"] > 0 and stats["solid"] > 0, (object_id,stats)
        page.locator("#deskIsolate").select_option("desk-body")
        alpha=page.evaluate("""() => {const c=document.querySelector("#deskIsolated"),d=c.getContext("2d").getImageData(0,0,c.width,c.height).data;let empty=0,solid=0;for(let i=3;i<d.length;i+=4){if(d[i]===0)empty++;if(d[i]===255)solid++;}return {empty,solid,total:c.width*c.height};}""")
        assert alpha["empty"] > alpha["total"]*.25 and alpha["solid"] > 100, alpha
        page.evaluate("window.allParts=capture()")
        page.locator('#deskParts input[data-object="monitor-center"]').uncheck()
        page.wait_for_function("delta(allParts,[[1204,385,76,72]]).changed>100")
        assert page.evaluate("delta(allParts,[[1204,385,76,72]]).outside") == 0
        page.locator("#deskHideAll").click()
        page.wait_for_function("document.querySelectorAll('#deskParts input:checked').length===0")
        page.locator("#mode").select_option("clean")
        page.wait_for_timeout(150)
        page.evaluate("window.emptyDesk=capture()")
        page.locator("#mode").select_option("replacement")
        page.wait_for_timeout(150)
        assert page.evaluate("delta(emptyDesk,[]).changed") == 0
        page.locator("#deskShowAll").click()
        page.wait_for_function("delta(allParts,[]).changed===0")
        assert not errors, errors
        failed=browser.new_page(reduced_motion="reduce")
        failed.route("**/structural-v1/koi.svg",lambda route: route.abort())
        failed.goto(url)
        failed.wait_for_function("document.querySelector('#structural-pond')?.dataset.state==='failed'")
        assert failed.locator("#structural-pond").is_disabled()
        failed.wait_for_function("document.querySelectorAll('#structuralControls input[data-state=ready]').length===3")
        browser.close()
finally:
    server.shutdown()
    server.server_close()
