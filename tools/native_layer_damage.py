"""Attribute Chrome's layer paint notifications on the native candidate."""

import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright, Error
from native_device_gate import QUERY, READY
from renderer_acceptance import artifact, server_for, travel

root = Path(sys.argv[1]).resolve()
server = server_for(root)
report = dict(build=artifact(root), query=QUERY, phases=[], errors=[])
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
        page.add_init_script(
            "window.moves=0;addEventListener('pointermove',e=>{if(e.isTrusted)window.moves++},true)"
        )
        page.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}", timeout=120000)
        page.wait_for_function(READY, timeout=120000)
        c = page.context.new_cdp_session(page)
        latest = {}
        paints = []
        c.on("LayerTree.layerTreeDidChange", lambda e: latest.update(e))
        c.on("LayerTree.layerPainted", lambda e: paints.append(e))
        c.send("LayerTree.enable")
        stage = page.locator("#layered-stage").bounding_box()
        page.wait_for_timeout(1500)
        for name in ["idle", "moving", "parked"]:
            start = page.evaluate("[performance.now(),moves]")
            paints.clear()
            if name == "moving":
                travel(
                    page, stage, [(0.4, 0.55), (0.6, 0.65), (0.4, 0.55), (0.6, 0.65)], 5
                )
            else:
                page.wait_for_timeout(5000)
            end = page.evaluate("[performance.now(),moves]")
            rows = []
            events = paints.copy()
            for l in latest["layers"]:
                if not l["drawsContent"]:
                    continue
                clips = [e["clip"] for e in events if e["layerId"] == l["layerId"]]
                node = l.get("backendNodeId")
                label = "anonymous"
                if node:
                    detail = c.send("DOM.describeNode", dict(backendNodeId=node))[
                        "node"
                    ]
                    attrs = detail.get("attributes", [])
                    a = dict(zip(attrs[::2], attrs[1::2]))
                    label = (
                        a.get("id")
                        or a.get("data-kitchen-part")
                        or a.get("class")
                        or detail["nodeName"]
                    )
                try:
                    reasons = c.send(
                        "LayerTree.compositingReasons", dict(layerId=l["layerId"])
                    )["compositingReasonIds"]
                except Error:
                    reasons = ["detached"]
                rows.append(
                    dict(
                        id=l["layerId"],
                        node=label,
                        reasons=reasons,
                        paints=l["paintCount"],
                        w=l["width"],
                        h=l["height"],
                        events=len(clips),
                        area=sum(b["width"] * b["height"] for b in clips),
                    )
                )
            report["phases"].append(
                dict(
                    name=name,
                    ms=end[0] - start[0],
                    moves=end[1] - start[1],
                    layers=rows,
                    totalEvents=len(events),
                )
            )
        page.wait_for_function(READY)
        browser.close()
        Path(sys.argv[2]).write_text(json.dumps(report, indent=2) + "\n")
finally:
    server.shutdown()
    server.server_close()
