"""Read native canvas ownership and compare local sampling grids without pixel readback."""

import json, sys
from itertools import combinations
from pathlib import Path
from playwright.sync_api import sync_playwright
from native_device_gate import QUERY, READY
from renderer_acceptance import artifact, server_for, travel

PROBE = """(()=>{
 const frames=new WeakMap(),proto=CanvasRenderingContext2D.prototype;
 let tick=0;
 requestAnimationFrame(function step(){tick++;requestAnimationFrame(step)});
 for(const key of ['clearRect','drawImage','fill','stroke','fillRect','strokeRect','putImageData','fillText']){
   const fn=proto[key];
   proto[key]=function(...args){
     const s=frames.get(this.canvas);
     if(s){
       if(s.last!==tick){s.last=tick;s.count++}
       if(key==='clearRect')s.clears++;
     }
     return fn.apply(this,args);
   };
 }
 window.audit=()=>{
   let rows=[];
   for(const c of document.querySelectorAll('#layered-stage canvas')){
     if(!c.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))continue;
     const s=getComputedStyle(c),r=c.getBoundingClientRect();
     if(!r.width||!r.height)continue;
     const row={id:c.id||c.dataset.kitchenPart||c.parentElement.id+'#'+Array.from(c.parentElement.children).indexOf(c),
       className:c.className,receiver:c.dataset.receiver,mask:s.maskImage!=="none",parent:c.parentElement.id,z:s.zIndex,box:[r.x,r.y,r.width,r.height],pixels:[c.width,c.height],
       css:[s.transform,s.filter,s.opacity,s.mixBlendMode,s.pointerEvents],count:0,clears:0};
     frames.set(c,row);rows.push(row);
   }
   window.rows=rows;
 };
})()"""
root = Path(sys.argv[1]).resolve()
server = server_for(root)
report = dict(build=artifact(root), query=QUERY, phases={}, errors=[])
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=sys.argv[3] if len(sys.argv) > 3 else None
        )
        report["browser"] = browser.version
        page = browser.new_page(
            viewport=dict(width=1536, height=791), device_scale_factor=2.5
        )
        page.on("pageerror", lambda e: report["errors"].append(str(e)))
        page.add_init_script(PROBE)
        page.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}", timeout=120000)
        page.wait_for_function(READY, timeout=120000)
        stage = page.locator("#layered-stage").bounding_box()
        page.wait_for_timeout(1500)
        for name in ["idle", "moving"]:
            page.evaluate("audit()")
            if name == "moving":
                travel(
                    page, stage, [(0.4, 0.55), (0.6, 0.65), (0.4, 0.55), (0.6, 0.65)], 5
                )
            else:
                page.wait_for_timeout(5000)
            report["phases"][name] = page.evaluate("rows")
        page.wait_for_function(READY)
        browser.close()
        Path(sys.argv[2]).write_text(
            json.dumps(report, separators=(",", ":")).replace("},{", "},\n{") + "\n"
        )
finally:
    server.shutdown()
    server.server_close()

# Bounding box lower bound before integer rounding or clipping.
for phase, rows in report["phases"].items():
    active = [r for r in rows if r["count"]]
    print(
        phase,
        len(rows),
        len(active),
        sum(r["pixels"][0] * r["pixels"][1] for r in active),
    )
    for a, b in combinations(active, 2):
        if a["parent"] != b["parent"]:
            continue
        x, y, w, h = a["box"]
        u, v, m, n = b["box"]
        W, H = a["pixels"]
        M, N = b["pixels"]
        area = (
            (max(x + w, u + m) - min(x, u))
            * (max(y + h, v + n) - min(y, v))
            * max(W / w, M / m)
            * max(H / h, N / n)
        )
        exact = W * m == M * w and H * n == N * h
        if area <= W * H + M * N and (exact or a["z"] == b["z"]):
            print(
                a["id"],
                b["id"],
                "equal scale",
                exact,
                "area ratio",
                round(area / (W * H + M * N), 3),
            )
