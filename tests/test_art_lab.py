"""Verify independent visible-pixel layers against actual source artwork."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT)))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1200, "height": 800})
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.goto(f"http://127.0.0.1:{server.server_port}/art-lab/")
        page.wait_for_function("window.artLab", timeout=30000)
        result = page.evaluate("""() => {
          const lab=artLab, source=lab.source, owner=lab.owners;
          const combined=new Uint8ClampedArray(source.length);
          const populated=new Set(owner);
          for(const id of populated){
            const rgba=lab.rgbaFor(id);
            for(let p=0;p<owner.length;p++){
              let i=p*4;
              if(owner[p]===id) combined.set(rgba.subarray(i,i+4),i);
              else if(rgba[i]||rgba[i+1]||rgba[i+2]||rgba[i+3]) throw Error("leaking layer "+id);
            }
          }
          return {dimensions:lab.dimensions, layers:lab.names.length,
            populated:populated.size, mismatch:lab.mismatch(source,combined),
            directMismatch:lab.mismatch(source,lab.reconstruct())};
        }""")
        print(result)
        assert result["dimensions"] == [1670, 941], result
        assert result["layers"] == 98 and result["populated"] > 70, result
        assert result["mismatch"] == result["directMismatch"] == 0, result
        page.screenshot(path=str(ROOT / "art-composite.png"))
        # The playable scene must use actual cropped planes, not just copy source bytes.
        page.get_by_role("button", name="Play sprite world").click()
        assert page.evaluate("""() => {
          const c=document.querySelector("canvas"),lab=artLab;
          return lab.mismatch(lab.source,c.getContext("2d").getImageData(0,0,c.width,c.height).data)===0;
        }""")
        planes=page.evaluate("artLab.spritePlanes().filter(Boolean)")
        assert len(planes)==result["populated"]
        assert sum(p["w"]*p["h"] for p in planes)<1670*941*4
        page.get_by_role("button", name="Background only").click()
        assert page.evaluate("""() => {
          const c=document.querySelector("canvas"),lab=artLab,d=c.getContext("2d").getImageData(0,0,c.width,c.height).data,o=lab.owners;
          for(let i=0;i<o.length;i++)if(o[i]&&d[i*4+3])return false;
          return true;
        }""")
        page.get_by_role("button", name="Play sprite world").click()
        assert page.evaluate("artLab.spriteOrder(600,460).front.includes('sofa')")
        assert page.evaluate("artLab.spriteOrder(600,600).back.includes('sofa')")
        stats=page.evaluate("artLab.extractionStats")
        print("source-refined extraction",stats)
        assert stats["registered"] == 12 and stats["refined"] > 10 and stats["removed"] > 0, stats
        assert stats["architecture"] == 4
        # Source-observed empty floor above the actual front rail must remain scenery.
        assert page.evaluate("""() => {
          const a=artLab,o=a.owners,w=a.dimensions[0];
          for(const [x,y] of [[340,328],[343,329],[345,328],[334,332]]){
            const name=a.names[o[Math.floor(y*2)*w+Math.floor(x*2)]];
            if(name.startsWith("front-rail-left"))return false;
          }
          return true;
        }""")
        assert page.evaluate("""() => {
          const stair=artLab.spriteOrder(850,700), lower=artLab.spriteOrder(1030,830);
          return stair.tier==="stairs" && stair.back.includes("stair-treads") &&
            lower.tier==="lower" && lower.front.includes("upper-east-fascia") &&
            lower.front.includes("upper-west-fascia");
        }""")
        assert page.evaluate("""() => {
          for(let y=440;y<680;y+=5){
            const order=artLab.spriteOrder(630,y);
            if(order.front.includes("coffee-table")!==order.front.includes("search-globe"))return false;
          }
          return true;
        }""")
        page.evaluate("""() => {
          const c=document.querySelector("canvas"),r=c.getBoundingClientRect();
          c.dispatchEvent(new PointerEvent("pointermove",{clientX:r.left+850*r.width/c.width,clientY:r.top+700*r.height/c.height}));
        }""")
        page.screenshot(path=str(ROOT / "art-sprite-stairs.png"))
        page.evaluate("""() => {
          const c=document.querySelector("canvas"),r=c.getBoundingClientRect();
          c.dispatchEvent(new PointerEvent("pointermove",{clientX:r.left+1030*r.width/c.width,clientY:r.top+830*r.height/c.height}));
        }""")
        page.screenshot(path=str(ROOT / "art-sprite-basement.png"))
        page.evaluate("""() => {
          const c=document.querySelector("canvas"),r=c.getBoundingClientRect();
          c.dispatchEvent(new PointerEvent("pointermove",{clientX:r.left+600*r.width/c.width,clientY:r.top+460*r.height/c.height}));
        }""")
        assert page.evaluate("""() => {
          const c=document.querySelector("canvas"),lab=artLab,d=c.getContext("2d").getImageData(0,0,c.width,c.height).data,o=lab.owners,src=lab.source,id=lab.names.indexOf("sofa");
          for(let i=0;i<o.length;i++)if(o[i]===id)for(let k=0;k<4;k++)if(d[i*4+k]!==src[i*4+k])return false;
          return lab.mismatch(src,d)>0;
        }""")
        page.screenshot(path=str(ROOT / "art-sprite-behind.png"))
        page.evaluate("""() => {
          const c=document.querySelector("canvas"),r=c.getBoundingClientRect();
          c.dispatchEvent(new PointerEvent("pointermove",{clientX:r.left+600*r.width/c.width,clientY:r.top+540*r.height/c.height}));
        }""")
        page.screenshot(path=str(ROOT / "art-sprite-front.png"))
        page.evaluate("document.querySelector('canvas').dispatchEvent(new PointerEvent('pointerleave'))")
        assert page.evaluate("""() => {
          const c=document.querySelector("canvas"),lab=artLab;
          return lab.mismatch(lab.source,c.getContext("2d").getImageData(0,0,c.width,c.height).data)===0;
        }""")
        page.get_by_role("button", name="Isolate object").click()
        page.screenshot(path=str(ROOT / "art-sofa.png"))
        page.get_by_role("button", name="Pixel difference").click()
        assert page.evaluate("""() => {
          const c=document.querySelector("canvas"), d=c.getContext("2d").getImageData(0,0,c.width,c.height).data;
          for(let i=0;i<d.length;i+=4)if(d[i]||d[i+1]||d[i+2]||d[i+3]!==255)return false;
          return true;
        }""")
        page.get_by_role("checkbox", name="Edit ownership").check()
        before = page.evaluate("artLab.owners[10*1670+10]")
        page.locator("canvas").click(position={"x":7,"y":7})
        assert page.evaluate("artLab.mismatch(artLab.source,artLab.reconstruct())") == 0
        page.get_by_role("button",name="Undo stroke").click()
        assert page.evaluate("artLab.owners[10*1670+10]") == before
        assert not errors, errors
        page.goto(f"http://127.0.0.1:{server.server_port}/art-lab/animation.html")
        page.wait_for_function("window.animationLab", timeout=30000)
        stats = page.evaluate("""() => {
          const l=animationLab, results=[];
          for(const [id,o] of Object.entries(l.prepared)){
            const start=l.frame(id,0), end=l.frame(id,1), mid=l.frame(id,.5);
            let changed=0, leaked=0, idleErrors=0;
            for(let p=0;p<o.mask.length;p++)for(let k=0;k<4;k++){
              const i=p*4+k;
              if(start[i]!==end[i]||start[i]!==o.rgba[i])idleErrors++;
              if(mid[i]!==start[i]){changed++;if(!o.mask[p])leaked++;}
            }
            const a=l.composite(id,0),b=l.composite(id,1),c=l.composite(id,.5);
            let sceneIdleErrors=0,sceneLeaks=0;
            for(let p=0;p<a.length;p+=4){
              const x=(p/4)%1670,y=Math.floor(p/4/1670);
              for(let k=0;k<4;k++){
                if(a[p+k]!==l.source[p+k]||b[p+k]!==l.source[p+k])sceneIdleErrors++;
                if(c[p+k]!==l.source[p+k]&&!(x>=o.x&&x<o.x+o.w&&y>=o.y&&y<o.y+o.h&&o.mask[(y-o.y)*o.w+x-o.x]))sceneLeaks++;
              }
            }
            results.push({id,count:o.count,changed,leaked,idleErrors,sceneIdleErrors,sceneLeaks});
          }
          return {catalog:l.objects.length,results};
        }""")
        print(stats)
        assert stats["catalog"] == 19 and len(stats["results"]) == 6
        for item in stats["results"]:
            assert item["count"] > 100 and item["changed"] > 0, item
            assert not any(item[k] for k in ("leaked","idleErrors","sceneIdleErrors","sceneLeaks")), item
        page.locator("#object").select_option("search-globe")
        assert "utility" in page.locator("#details").inner_text()
        page.get_by_role("button", name="Preview interaction").click()
        page.wait_for_function("!animationLab.active")
        assert "open web search" in page.locator("#interaction").inner_text()
        page.screenshot(path=str(ROOT / "art-animation.png"))
        page.locator("#object").select_option("cat")
        assert page.get_by_role("button", name="Preview interaction").is_disabled()
        assert "social" in page.locator("#details").inner_text()
        assert not errors, errors
        browser.close()
finally:
    server.shutdown()
    server.server_close()
print("Exact artwork layer acceptance passed.")
