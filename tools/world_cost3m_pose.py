"""Matched actual Chrome canvas pixels with fixed source poses, not display FPS.

This is a bounded candidate vs frozen-candidate regression check. It does not
establish native artwork fidelity or exercise every interaction.
"""
import base64
import io
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for

original, candidate, output = map(Path, sys.argv[1:4])
control = sys.argv[4:] == ["--candidate-no-player-drive"]
retention = sys.argv[4:] == ["--candidate-retention"]
mode = sys.argv[4] if len(sys.argv)==5 else "off"
assert mode in ("off","3m","cost3m","cost3m-hold")
assert not control
servers = [server_for(root.resolve()) for root in (original, candidate)]
report = {"physicalDeviceVerified": False, "completeNativeParity": False, "candidateMode": mode, "rows": [], "failures": []}


def pixels(page):
    data = page.locator("canvas").evaluate("c=>c.toDataURL('image/png').split(',')[1]")
    return Image.open(io.BytesIO(base64.b64decode(data))).convert("RGB")


try:
    with sync_playwright() as p:
        import os
        exe = os.environ.get("REALM_REPLAY_CHROME")
        browser = p.chromium.launch(headless=False,**({"executable_path": exe} if exe else {"channel":"chrome"}))
        for w, h, dpr in ((1536, 791, 2.5), (709, 775, 2)):
            errors = []
            pages = []
            for i, server in enumerate(servers):
                page = browser.new_page(viewport={"width": w, "height": h},
                                        device_scale_factor=dpr)
                page.clock.set_fixed_time(datetime(2026, 12, 29, 1, tzinfo=timezone.utc))
                page.add_init_script("""let seed=123456789;
                  Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);""")
                page.on("pageerror", lambda e: errors.append(str(e)))
                page.goto(f"http://127.0.0.1:{server.server_port}/test/?pose" + ("&measure=1&parked-cache-probe=1" if i==1 else "") + ("&retain-parked-plates="+mode if i==1 and mode!="off" else ""))
                page.bring_to_front()
                page.wait_for_function("document.querySelector('canvas[data-ready]') && window.world?.frames>=1 && typeof world.pose==='function'")
                pages.append(page)
            for x, y, t in ((100,420,0), (390,420,.1), (390,480,.1),
                            (480,490,.2), (720,563,.4), (720,650,.6),
                            (348,721,1.1), (991,427,1.5)):
                poses=[];imgs=[]
                holdWitness=None
                for i,q in enumerate(pages):
                    heldBefore=None
                    if i==1 and mode=='cost3m-hold':
                        heldBefore=q.evaluate("()=>({parked:world.parked,hidden:document.hidden,cache:world.cachedPlates,builds:world.parkedCacheBuilds()})")
                        assert heldBefore['parked'] and heldBefore['hidden'] and 0<heldBefore['cache']['pixels']<=3000000
                    q.bring_to_front()
                    q.wait_for_function("!document.hidden && !world.parked && document.querySelector('canvas[data-ready]')?.width>1")
                    poses.append(q.evaluate("([x,y,t])=>{world.pose([x,y],t);return world.depth}",[x,y,t]))
                    imgs.append(pixels(q))
                    if heldBefore is not None:
                        holdWitness=q.evaluate("()=>({parked:world.parked,hidden:document.hidden,cache:world.cachedPlates,builds:world.parkedCacheBuilds()})")
                        assert not holdWitness['parked'] and not holdWitness['hidden'] and holdWitness['cache']==heldBefore['cache'] and holdWitness['builds']==heldBefore['builds']
                delta = ImageChops.difference(*imgs)
                peak = max(v for _,v in delta.getextrema())
                row = {"viewport": [w,h,dpr], "pose": [x,y,t], "depth": poses,
                       "backing": imgs[0].size, "peakRGBDifference": peak,"heldAfterRealReturn":holdWitness is not None}
                report["rows"].append(row)
                if peak > (0 if mode=='cost3m-hold' else 5) or poses[0] != poses[1]:
                    name = f"{w}-{x}-{y}-{t}"
                    for tag,img in zip(("original","candidate"),imgs):
                        img.save(output.parent / f"{name}-{tag}.png")
                    delta.save(output.parent / f"{name}-diff.png")
                    report["failures"].append(row)
                output.write_text(json.dumps(report, indent=2)+"\n")
            if errors:
                report["failures"].append({"pageErrors": errors})
            for page in pages:
                page.close()
        browser.close()
finally:
    for s in servers:
        s.shutdown()
        s.server_close()
    report["poseGatePass"] = len(report["rows"]) == 16 and not report["failures"]
    output.write_text(json.dumps(report, indent=2)+"\n")
assert report["poseGatePass"], report["failures"]
