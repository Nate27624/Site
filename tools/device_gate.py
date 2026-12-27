"""Paired retained-scene Chrome benchmark. See docs/performance/DEVICE_GATE.md."""

import argparse
import json
import platform
from pathlib import Path

from playwright.sync_api import sync_playwright
from renderer_acceptance import (
    CATEGORIES,
    INIT,
    artifact,
    server_for,
    trace_end,
    travel,
)
from renderer_acceptance_metrics import parse_trace, percentile

PROBE = """(() => {
 const t = window.__realmAcceptance;
 t.times = [0];
 t.hidden = false;
 t.lost = false;
 t.movesX=[];
 addEventListener('pointermove', e=>{if(e.isTrusted)t.movesX.push(e.clientX)},true);
 addEventListener('webglcontextlost',()=>{t.lost=true},true);
 document.addEventListener('visibilitychange',()=>{t.hidden ||= document.hidden});
 requestAnimationFrame(function sample(){
   t.times.push(performance.now());
   requestAnimationFrame(sample);
 });
})()"""
STATE = """boundary => {
 const s=document.querySelector('#layered-stage'), g=s.sceneV2Stats();
 const t=window.__realmAcceptance, now=performance.now();
 performance.mark("realm-accept-"+boundary);
 const state={movesX:t.movesX,mode:g.mode,kind:g.backend,world:[g.internalWidth,g.internalHeight],now, times:t.times, moves:t.moves, visible:t.firstVisible,
   lost:t.lost,hidden:t.hidden||document.hidden, active:g.active, failure:g.failure,
   kitchen:s.dataset.kitchenPresentation, policy:s.canvasContextStats(),
   ready:performance.getEntriesByName('realm-v2-presented').at(-1)?.startTime, pixels:g.uploadPixels, draws:g.frames,
   backend:g.meanMs*g.frames, uploadCount:g.uploads,
   dimensions:[innerWidth,innerHeight,devicePixelRatio],
   kitchenMs:performance.getEntriesByName('realm-kitchen-presented').at(-1)?.startTime};
 t.times=[now]; t.movesX=[];
 return state;
}"""


def sample(page, url, seconds):
    errors = []

    def record(error):
        errors.append(str(error))

    def check_response(response):
        if response.status >= 400:
            errors.append(f"{response.status} {response.url}")

    page.on("response", check_response)
    page.on("pageerror", record)
    session = page.context.new_cdp_session(page)
    done = []
    session.on("Tracing.tracingComplete", lambda event: done.append(event["stream"]))
    session.send(
        "Tracing.start", {"categories": CATEGORIES, "transferMode": "ReturnAsStream"}
    )
    page.goto(url, wait_until="domcontentloaded", timeout=120000)
    # Move before the GPU handoff. Include browser scheduling in the first response.
    rect = page.locator("#layered-stage").bounding_box(timeout=120000)
    requested = page.evaluate("performance.now()")
    page.mouse.move(rect["x"] + 0.51 * rect["width"], rect["y"] + 0.57 * rect["height"])
    page.wait_for_function(
        """() => {
      const s=document.querySelector('#layered-stage');
      return s?.sceneV2Stats?.().active && !!s.dataset.kitchenPresentation;
    }""",
        timeout=120000,
    )
    rect = page.locator("#layered-stage").bounding_box()
    startup = page.evaluate(STATE, "startup-stop")
    startup.pop("movesX")
    startup["responseMs"] = (
        startup["visible"] - requested if startup["visible"] is not None else None
    )
    startup["worstMs"] = gaps(startup)[-1]
    page.mouse.move(rect["x"] + 0.48 * rect["width"], rect["y"] + 0.63 * rect["height"])
    page.wait_for_timeout(1000)
    phases = {}
    for phase in ("idle", "move"):
        before = page.evaluate(STATE, phase + "-start")
        sent = 0
        if phase == "idle":
            page.wait_for_timeout(seconds * 1000)
        else:
            path = [
                (0.48, 0.63),
                (0.61, 0.68),
                (0.48, 0.63),
                (0.35, 0.58),
                (0.48, 0.63),
            ]
            sent = travel(
                page, rect, [path[0]] + path[1:] * max(1, round(seconds / 2)), seconds
            )
        after = page.evaluate(STATE, phase + "-stop")
        intervals = gaps(after)
        elapsed = (after["now"] - before["now"]) / 1000
        draws = after["draws"] - before["draws"]
        phases[phase] = dict(
            seconds=elapsed,
            sent=sent,
            trusted=after["moves"] - before["moves"],
            travelFraction=(
                (max(after["movesX"]) - min(after["movesX"])) / rect["width"]
                if after["movesX"]
                else 0
            ),
            visibleAt=after["visible"],
            lost=after["lost"],
            hidden=after["hidden"],
            active=after["active"],
            failure=after["failure"],
            worldHz=draws / elapsed,
            callbackP95=percentile(intervals, 0.95),
            worstMs=intervals[-1],
            perDraw={
                k: (
                    (after[k] - before[k]) / draws
                    if draws and after.get(k) is not None
                    else None
                )
                for k in ("backend", "uploadCount", "pixels")
            },
        )
    events = json.loads(trace_end(session, done, page))["traceEvents"]
    trace = parse_trace(events, ("startup", "idle", "move"))
    session.detach()
    page.remove_listener("response", check_response)
    page.remove_listener("pageerror", record)
    return dict(url=url, startup=startup, phases=phases, trace=trace, errors=errors)


def gaps(state):
    times = state.pop("times") + [state["now"]]
    return sorted(b - a for a, b in zip(times, times[1:]))


def run(args):
    width, height, dpr = (
        (709, 775, 2)
        if platform.system() == "Darwin" or args.narrow
        else (1536, 791, 2.5)
    )
    if args.out.exists():
        raise FileExistsError(args.out)
    servers = [server_for(root.resolve()) for root in args.roots]
    report = dict(
        policies=args.policy,
        system=platform.system(),
        softwareLab=args.lab,
        builds=list(map(artifact, args.roots)),
        seconds=args.seconds,
        rounds=args.rounds,
        rows=[],
    )
    try:
        with sync_playwright() as pw:
            for trial in range(args.rounds):
                for arm in ((0, 1) if trial % 2 == 0 else (1, 0)):
                    options = (
                        dict(
                            args=[
                                "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader",
                            ],
                            executable_path=args.executable,
                        )
                        if args.lab
                        else dict(channel="chrome", headless=False)
                    )
                    browser = pw.chromium.launch(**options)
                    gpu = browser.new_browser_cdp_session().send("SystemInfo.getInfo")[
                        "gpu"
                    ]
                    page = browser.new_page(
                        viewport={"width": width, "height": height},
                        device_scale_factor=dpr,
                    )
                    page.add_init_script(INIT + ";" + PROBE)
                    mode = "scene-v2-sharp-gpu-composite" + ("-lab" if args.lab else "")
                    url = (
                        f"http://127.0.0.1:{servers[arm].server_port}/?view=full&render=light"
                        f"&input=frame&kitchenMasonry=baked&batch={mode}&canvas2d={args.policy[arm]}"
                    )
                    for cache in ("cold", "warm"):
                        row = sample(page, url, args.seconds)
                        row.update(
                            trial=trial,
                            arm=arm,
                            cache=cache,
                            chrome=browser.version,
                            renderer=gpu["auxAttributes"].get("glRenderer"),
                            features=gpu["featureStatus"],
                        )
                        report["rows"].append(row)
                        args.out.write_text(json.dumps(report, indent=2))
                        print(
                            trial,
                            arm,
                            cache,
                            row["startup"]["ready"],
                            row["phases"]["move"],
                            flush=True,
                        )
                    browser.close()
    finally:
        for server in servers:
            server.shutdown()
            server.server_close()
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("roots", type=Path, nargs=2)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument(
        "--narrow", action="store_true", help="Exercise the Mac viewport in lab mode"
    )
    parser.add_argument("--lab", action="store_true")
    parser.add_argument("--executable")
    parser.add_argument("--rounds", type=int, default=4)
    parser.add_argument("--seconds", type=int, default=15)
    parser.add_argument(
        "--policy", nargs=2, choices=["scene", "native"], default=["native", "native"]
    )
    args = parser.parse_args()
    if args.narrow and not args.lab:
        parser.error("--narrow requires --lab")
    if args.seconds < 1 or args.rounds < 1:
        parser.error("positive duration and round count required")
    args.out.parent.mkdir(parents=True, exist_ok=True)
    run(args)
