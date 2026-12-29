"""Run from repository root with Python Playwright and Pillow."""

from pathlib import Path
import base64, io, json, sys, statistics
from playwright.sync_api import sync_playwright
from PIL import Image
from renderer_acceptance import server_for

server = server_for(Path.cwd())
url = f"http://127.0.0.1:{server.server_port}/labs/direct-library/"
report = {"runs": [], "poses": [], "errors": []}
probe = """()=>{
 window.counts={draws:0,instances:0,textures:0,bytes:0};
 const p=WebGL2RenderingContext.prototype;
 for(const name of ['drawArraysInstanced','texSubImage2D','texImage2D','bufferSubData']){
 const fn=p[name];p[name]=function(...a){
 if(name==='drawArraysInstanced'){counts.draws++;counts.instances+=a[3]}
 else if(name==='bufferSubData')counts.bytes+=a[2].byteLength;
 else counts.textures++;
 return fn.apply(this,a)};
 }
}"""


def snapshot(page, t, age):
    data = page.evaluate(
        "([t,a])=>{slice.pose(t,a);return document.querySelector('canvas').toDataURL()}",
        [t, age],
    )
    return Image.open(io.BytesIO(base64.b64decode(data.split(",")[1]))).convert("RGBa")


try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(
            executable_path=sys.argv[1] if len(sys.argv) > 1 else None,
            args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
        )
        report["browser"] = b.version
        page = b.new_page(viewport={"width": 640, "height": 700})
        page.add_init_script("(" + probe + ")()")
        page.on("pageerror", lambda e: report["errors"].append(str(e)))
        c = page.context.new_cdp_session(page)
        latest = {}
        c.on("LayerTree.layerTreeDidChange", lambda e: latest.update(e))

        def visit(query):
            page.goto(url + "?" + query)
            page.wait_for_function("!!window.slice", timeout=10000)

        poses = [
            (0, 100),
            (1, 100),
            (2, 100),
            (2, 0),
            (2.25, 0.25),
            (3, 1),
            (5, 3),
            (8, 6),
        ]
        visit("native&pose")
        refs = [snapshot(page, *p) for p in poses]
        visit("pose")
        images = [snapshot(page, *p) for p in poses]
        for pos, ref, img in zip(poses, refs, images):
            diffs = [
                max(abs(x - y) for x, y in zip(a, b))
                for a, b in zip(ref.get_flattened_data(), img.get_flattened_data())
            ]
            report["poses"].append(
                dict(
                    time=pos[0],
                    age=pos[1],
                    meanMax=statistics.mean(diffs),
                    peak=max(diffs),
                    over10=sum(d > 10 for d in diffs),
                )
            )
            assert max(diffs) <= 10
        for frames in [refs, images]:
            assert (
                frames[0].tobytes() != frames[1].tobytes()
                and frames[2].tobytes() != frames[3].tobytes()
            )
        for mode in ["native", "gpu", "gpu", "native"]:
            visit(mode)
            latest.clear()
            c.send("LayerTree.disable")
            c.send("LayerTree.enable")
            page.wait_for_function("slice.frames>=10")
            canvas = page.locator("canvas")
            canvas.click(position=dict(x=5, y=5))
            assert page.evaluate("slice.hits") == 0
            canvas.click(position=dict(x=114, y=239))
            assert page.evaluate("slice.hits") == 1
            row = page.evaluate(
                """async()=>{const before={...counts},first=slice.frames;
   const times=[];await new Promise(resolve=>requestAnimationFrame(function step(t){
    times.push(t);if(t-times[0]<3000)requestAnimationFrame(step);else resolve();
   }));
   const elapsed=times.at(-1)-times[0],gaps=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
   return {frames:slice.frames-first,hz:gaps.length*1000/elapsed,p95:gaps[Math.ceil(gaps.length*.95)-1],worst:gaps.at(-1),before,after:{...counts},hits:slice.hits}
   }"""
            )
            row.update(
                mode=mode,
                drawable=sum(l["drawsContent"] for l in latest["layers"]),
                canvases=page.locator("canvas").count(),
            )
            if mode == "gpu":
                delta = lambda k: row["after"][k] - row["before"][k]
                assert (
                    row["before"]["textures"] == 1
                    and delta("textures") == 0
                    and delta("draws") == row["frames"]
                    and delta("instances") == 6 * row["frames"]
                )
                page.evaluate(
                    """()=>{const canvas=document.querySelector('canvas'),ext=canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
    canvas.addEventListener('webglcontextlost',()=>setTimeout(()=>ext.restoreContext(),100),{once:true});ext.loseContext()}"""
                )
                page.wait_for_function(
                    "counts.textures===2 && counts.draws>="
                    + str(row["after"]["draws"] + 5),
                    timeout=5000,
                )
                canvas.click(position=dict(x=114, y=239))
                assert page.evaluate("slice.hits") == 2
                row["restored"] = True
            report["runs"].append(row)
            print(mode, row["hz"], row["p95"], row["drawable"], flush=True)
        assert not report["errors"], report
        b.close()
finally:
    server.shutdown()
    server.server_close()
    print(
        json.dumps(report, indent=2), file=open("labs/direct-library/results.json", "w")
    )
