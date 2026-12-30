"""Paired cold-process/warm-context startup diagnostics, not visible paint proof."""
import argparse
import json
import statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("original", type=Path)
parser.add_argument("candidate", type=Path)
parser.add_argument("output", type=Path)
parser.add_argument("--pairs", type=int, default=5)
args = parser.parse_args()
if args.pairs < 5:
    parser.error("At least five pairs are required for each cache policy")
servers = {}
rows = []
fields = ("ready", "worstStartupGap", "firstInputStateResponseMs")


def measure(context, server, label, cache, pair):
    q = context.new_page()
    exceptions = []
    q.on("pageerror", lambda e: exceptions.append(str(e)))
    q.add_init_script("""window.startup={frames:[],ready:null};
    function watch(){const c=document.querySelector('canvas[data-ready]');if(c&&startup.ready===null)startup.ready=performance.now();}
    new MutationObserver(watch).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['data-ready']});
    requestAnimationFrame(function tick(t){startup.frames.push(t);if(startup.ready===null)requestAnimationFrame(tick);});""")
    try:
        q.goto(f"http://127.0.0.1:{server.server_port}/test/", wait_until="domcontentloaded", timeout=90000)
        q.wait_for_function("startup.ready!==null&&window.world?.frames>=1", timeout=120000)
        r = q.evaluate("startup")
        ts = r.pop("frames")
        gaps = [b-a for a,b in zip(ts, ts[1:])]
        r.update(label=label, cache=cache, pair=pair, worstStartupGap=max([*gaps, ts[0]], default=0) if ts else None)
        initial = q.evaluate("world.moves")
        tm = q.evaluate("performance.now()")
        q.mouse.move(700, 400)
        q.wait_for_function("initial=>world.moves>initial", arg=initial)
        # This records script-observed input state, NOT input-to-visible-paint.
        r["firstInputStateResponseMs"] = q.evaluate("t=>performance.now()-t", tm)
        r["errors"] = exceptions
        rows.append(r)
        print(r, flush=True)
        assert not exceptions, exceptions
    finally:
        q.close()


try:
    servers = {k: server_for(v) for k, v in (("original", args.original), ("compact", args.candidate))}
    with sync_playwright() as p:
        for pair in range(args.pairs):
            for label in (("original", "compact") if pair % 2 == 0 else ("compact", "original")):
                # Every cold observation starts a fresh process and context.
                # Warm reuses only the same browser/context and origin; actual
                # HTTP cache hits depend on response/cache policy.
                b = p.chromium.launch(channel="chrome", headless=True)
                try:
                    c = b.new_context(viewport={"width":1536,"height":791}, device_scale_factor=2.5)
                    measure(c, servers[label], label, "coldProcess", pair)
                    measure(c, servers[label], label, "warmContext", pair)
                    c.close()
                finally:
                    b.close()
finally:
    for s in servers.values():
        s.shutdown()
        s.server_close()
    medians = {}
    for label in ("original","compact"):
        medians[label] = {}
        for cache in ("coldProcess","warmContext"):
            group = [r for r in rows if r["label"] == label and r["cache"] == cache]
            medians[label][cache] = {"samples":len(group)}
            for field in fields:
                values = [r[field] for r in group if r[field] is not None]
                medians[label][cache][field] = statistics.median(values) if values else None
    report = {"runs":rows, "medians":medians, "complete":len(rows)==4*args.pairs and not any(r["errors"] for r in rows),
              "headless":True, "visualResponseVerified":False, "physicalDeviceVerified":False,
              "cachePolicy":"fresh process/context vs same context new page; cache hit not asserted"}
    args.output.write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report,indent=2))
assert report["complete"], "incomplete startup diagnostic"
