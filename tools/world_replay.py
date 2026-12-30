"""Deterministic, unpaced motion replay to compare partial vs full raster output."""

from datetime import datetime,timezone
from pathlib import Path
import json, sys, io
from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_manual_raf import first_manual_frame,wait_manual_queue

s = server_for(Path(sys.argv[1]).resolve())
result = []
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel="chrome")
        for w, h, d in [(1536, 791, 2.5), (709, 775, 2)]:
            pages = []
            for flag in ["", "?full"]:
                p = b.new_page(viewport=dict(width=w, height=h), device_scale_factor=d)
                p.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
                p.add_init_script(
                    """let cb;window.extra=0;const orig=document.createElement.bind(document);
    document.createElement=(tag,...opts)=>{if(tag.toLowerCase()==='canvas')extra++;return orig(tag,...opts)};
    window.requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';window.advance=t=>cb(t);"""
                )
                p.goto(f"http://127.0.0.1:{s.server_port}/test/" + flag)
                wait_manual_queue(p)
                pages.append(p)
            peak = 0
            for i, (u, v) in enumerate(
                [(0.25, 0.5), (0.28, 0.55), (0.78, 0.73), (0.47, 0.72), (0.3, 0.53)]
            ):
                images = []
                for p in pages:
                    p.mouse.move(w * u, h * v)
                    if i == 0:
                        first_manual_frame(p, "t=>advance(t)", 10000)
                    else:
                        p.evaluate("t=>advance(t)", 10000 + 100 * i)
                    images.append(Image.open(io.BytesIO(p.screenshot())).convert("RGB"))
                diff = ImageChops.difference(*images)
                peak = max(peak, max(mx for mn, mx in diff.getextrema()))
            counts = [
                p.evaluate("[extra,document.getElementsByTagName('canvas').length]")
                for p in pages
            ]
            assert counts == [[0, 1], [0, 1]]
            result.append(dict(width=w, height=h, dpr=d, peak=peak, counts=counts))
            print(result[-1], flush=True)
            for p in pages:
                p.close()
        b.close()
finally:
    s.shutdown()
    s.server_close()
Path("labs/world/replay.json").write_text(json.dumps(result, indent=2) + "\n")
