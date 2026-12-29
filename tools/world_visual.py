"""Projection fidelity, sprite occlusion, trusted input and suspension checks."""

import io, json, sys, functools
from pathlib import Path
from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for, artifact
from native_device_gate import QUERY, READY

legacy, build = map(Path, sys.argv[1:3])
assert artifact(legacy)["revision"] == "66848c480d9c"
servers = [server_for(p.resolve()) for p in [legacy, build, Path.cwd()]]
old, new, art = [f"http://127.0.0.1:{s.server_port}" for s in servers]
report = []


def capture(p):
    return Image.open(io.BytesIO(p.screenshot())).convert("RGB")


def diff(a, b):
    d = ImageChops.difference(a, b)
    mx = functools.reduce(ImageChops.lighter, d.split())
    return dict(
        meanRGB=sum(ImageStat.Stat(d).mean) / 3,
        over10=sum(mx.histogram()[11:]) / (a.width * a.height),
    )


try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel="chrome")
        for w, h, d in [(1536, 791, 2.5), (709, 775, 2)]:
            opt = dict(viewport=dict(width=w, height=h), device_scale_factor=d)
            p = b.new_page(**opt)
            errors = []
            p.on("pageerror", lambda e: errors.append(str(e)))
            p.goto(new + "/test/?pose")
            p.wait_for_selector("canvas[data-ready]")
            base = capture(p)
            row = dict(size=base.size, depth=[], errors=errors)
            ref = b.new_page(**opt)
            ref.goto(art + "/labs/world/world.json")
            ref.set_content(
                """<style>body{margin:0;background:url('/assets/layered/sky.webp') center/cover;display:grid;place-items:center;height:100vh;overflow:hidden}img{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(calc((100vw - 2 * clamp(8px,1.2vw,26px)) * 1400 / 1344),calc(100vh * 1400 / 862))}</style><img src="/labs/world/foreground.webp">"""
            )
            ref.evaluate("document.images[0].decode()")
            row["sameBakePose"] = diff(base, capture(ref))
            ref.close()
            p.evaluate("world.pose(null,1)")
            row["motion"] = diff(base, capture(p))
            assert row["motion"]["meanRGB"] > 0
            for x, y, band in [
                (100, 420, "tree"),
                (390, 440, "sofa"),
                (480, 490, "table"),
                (720, 563, "rails"),
                (720, 650, "front"),
            ]:
                got = p.evaluate("q=>{world.pose(q);return world.depth}", [x, y])
                row["depth"].append([x, y, got])
                assert got == band, (x, y, got)
            # Opaque sofa pixels should cover the avatar. The same sprite must
            # become visible when it crosses forward past the contact edge.
            for name, y in [("behind", 420), ("front", 480)]:
                p.evaluate("y=>world.pose([390,y])", y)
                row[name] = diff(base, capture(p))["meanRGB"]
            assert row["behind"] < row["front"]
            p.goto(new + "/test/")
            p.wait_for_function("window.world?.frames>2")
            unit = min((w - 2 * max(8, min(26, w * 0.012))) / 1344, h / 862)
            for x, y in [(140, 415), (559, 202)]:
                p.mouse.click(w / 2 + (x - 672) * unit, h / 2 + (y - 378) * unit)
            row["actions"] = p.evaluate("[world.hits,world.lights,world.moves]")
            assert row["actions"][:2] == [1, 1]
            c = p.context.new_cdp_session(p)
            c.send("Page.setWebLifecycleState", {"state": "frozen"})
            p.wait_for_timeout(400)
            c.send("Page.setWebLifecycleState", {"state": "active"})
            p.bring_to_front()
            p.wait_for_timeout(300)
            row["lifecycle"] = p.evaluate(
                "[document.visibilityState,world.suspends,world.frames,world.hits,world.lights]"
            )
            p.close()
            p = b.new_page(**opt)
            p.goto(old + "/?" + QUERY)
            p.wait_for_function(READY, timeout=120000)
            p.wait_for_timeout(1000)
            row["independentNative"] = diff(base, capture(p))
            p.close()
            print(row, flush=True)
            assert not errors
            report.append(row)
            Path("labs/world/visual.json").write_text(
                json.dumps(report, indent=2) + "\n"
            )
        b.close()
finally:
    for s in servers:
        s.shutdown()
        s.server_close()
