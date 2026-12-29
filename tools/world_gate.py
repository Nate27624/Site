"""Compare independent staged entry points with identical pointer paths."""

import json, sys, time, math, statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
from native_device_gate import QUERY, READY
from renderer_acceptance import server_for, artifact, travel

legacy, new = map(Path, sys.argv[1:3])
result = {"reference": artifact(legacy), "runs": []}
assert result["reference"]["revision"] == "66848c480d9c"
a, b = [server_for(p.resolve()) for p in (legacy, new)]
try:
    with sync_playwright() as pw:
        for w, h, d in [(1536, 791, 2.5), (709, 775, 2)]:
            for arm in ("legacy", "full", "bounded", "bounded", "full", "legacy"):
                old = arm == "legacy"
                browser = pw.chromium.launch(channel="chrome")
                result["browser"] = browser.version
                page = browser.new_page(
                    viewport=dict(width=w, height=h), device_scale_factor=d
                )
                errors = []
                page.on("pageerror", lambda e: errors.append(str(e)))
                page.add_init_script(
                    """window.M={moves:0,frames:[]};addEventListener('pointermove',e=>{if(e.isTrusted)M.moves++},true);
    requestAnimationFrame(function tick(t){M.frames.push(t);requestAnimationFrame(tick)})"""
                )
                path = (
                    f"http://127.0.0.1:{a.server_port}/?{QUERY}"
                    if old
                    else f"http://127.0.0.1:{b.server_port}/test/"
                    + ("?full" if arm == "full" else "")
                )
                page.goto(path, wait_until="domcontentloaded", timeout=120000)
                page.wait_for_function(
                    READY if old else "window.world?.frames>=1", timeout=120000
                )
                row = page.evaluate(
                    """()=>({ready:performance.now(),canvases:document.querySelectorAll('canvas').length,
     frames:document.querySelectorAll('iframe').length,legacy:!!document.querySelector('#layered-stage'),
     backing:[...document.querySelectorAll('canvas')].reduce((n,c)=>n+c.width*c.height,0),
     stats:window.world??null})"""
                )
                row.update(arm=arm, viewport=[w, h, d], errors=errors)
                if not old:
                    assert (
                        row["canvases"] == 1
                        and not row["frames"]
                        and not row["legacy"]
                        and row["backing"] <= 2100000
                    )
                page.wait_for_timeout(750)
                for phase in ["idle", "move"]:
                    start = page.evaluate("M.frames=[];M.moves=0;performance.now()")
                    if phase == "idle":
                        page.wait_for_timeout(3000)
                    else:
                        travel(
                            page,
                            dict(x=0, y=0, width=w, height=h),
                            [
                                (0.15, 0.5),
                                (0.65, 0.63),
                                (0.39, 0.5),
                                (0.57, 0.76),
                                (0.16, 0.55),
                            ],
                            3,
                        )
                    data = page.evaluate("({...M,end:performance.now()})")
                    times = data["frames"]
                    gaps = sorted(y - x for x, y in zip(times, times[1:]))
                    row[phase] = dict(
                        moves=data["moves"],
                        hz=1000 * len(times) / (data["end"] - start),
                        p95=gaps[math.ceil(0.95 * len(gaps)) - 1],
                        worst=max(gaps),
                    )
                result["runs"].append(row)
                print(
                    w, arm, row["ready"], row["idle"], row["move"], errors, flush=True
                )
                Path("labs/world/pacing.json").write_text(
                    json.dumps(result, indent=2) + "\n"
                )
                assert not errors and row["move"]["moves"] > 0
                browser.close()
finally:
    a.shutdown()
    b.shutdown()
