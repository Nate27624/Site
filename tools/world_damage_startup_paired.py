"""Isolated opt-in paired compact headed first renderer completion plus post-ready observation."""
import argparse
import json
import math
import statistics
from pathlib import Path

LABELS = ("original", "candidate")
CACHES = ("coldProcess", "warmContext")
# Fail only on a material paired median regression, not nominal subframe
# differences or the frozen arm's earlier ready marker. Both 100ms and 20%
# must be exceeded; raw trials remain available for stricter future policy.
REGRESSION_MIN_MS = 100
REGRESSION_FRACTION = .20
FIELDS = (
    "firstRenderCompletedMs", "ready", "firstRafMs", "worstStartupRafGapMs",
    "worstStartupObservationGapMs", "firstRenderCallbackDurationMs",
    "firstInputStateResponseMs",
)


def finite_nonnegative(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value) and value >= 0


def startup_metrics(observation):
    """Normalize the raw observation, retaining the RAF timestamp sequence."""
    row = dict(observation)
    ts = row.get("frames", [])
    assert ts and all(finite_nonnegative(x) for x in ts), "invalid RAF heartbeat sequence"
    assert all(b > a for a, b in zip(ts, ts[1:])), "nonmonotonic RAF heartbeat sequence"
    completed = row.get("firstRenderCompletedMs")
    began = row.get("firstRenderCallbackStartedMs")
    callback_timestamp = row.get("firstRenderRafTimestampMs")
    duration = row.get("firstRenderCallbackDurationMs")
    assert all(finite_nonnegative(x) for x in (completed, began, callback_timestamp, duration, row.get("ready"))), "missing first rendered frame/ready marker"
    assert row.get("framesBefore") == 0 and row.get("framesAfter") == 1, "did not observe exactly first completed render"
    assert ts[-1] == callback_timestamp and began <= completed, "invalid first-render ordering"
    assert abs(completed - began - duration) <= .01, "invalid callback duration"
    gaps = [b-a for a,b in zip(ts, ts[1:])]
    # A single observed RAF has no inter-RAF gap. Explicitly return None
    # instead of manufacturing a 0ms gap.
    row.update(firstRafMs=ts[0], worstStartupRafGapMs=max(gaps) if gaps else None,
               worstStartupObservationGapMs=max([ts[0], *gaps, duration]))
    return row


def assess(rows, pairs):
    """Every cache/arm/pair must be present exactly once and valid."""
    expected = {(l, c, p) for l in LABELS for c in CACHES for p in range(pairs)}
    seen = {}
    errors = []
    for r in rows:
        key = (r.get("label"),r.get("cache"),r.get("pair"))
        if key not in expected or key in seen:
            errors.append(f"unexpected or duplicate trial {key}")
            continue
        try:
            normalized = startup_metrics(r)
            assert r.get("errors") == [], "page errors or missing error evidence"
            assert finite_nonnegative(r.get("firstInputStateResponseMs")), "missing first-input state response"
            seen[key] = normalized
        except (AssertionError, TypeError, ValueError) as exc:
            errors.append(f"{key}: {exc}")
    missing = sorted(expected - seen.keys())
    if missing:
        errors.append(f"missing valid trials: {missing}")
    medians = {}
    for label in LABELS:
        medians[label] = {}
        for cache in CACHES:
            group = [r for (l,c,_),r in seen.items() if (l,c)==(label,cache)]
            medians[label][cache] = {"samples": len(group)}
            for field in FIELDS:
                values = [r[field] for r in group if r.get(field) is not None]
                medians[label][cache][field] = statistics.median(values) if values else None
    complete = not errors and len(seen)==len(expected)
    regressions = {}
    failures = []
    if complete:
        for cache in CACHES:
            baseline = medians["original"][cache]["firstRenderCompletedMs"]
            differences = [
                seen["candidate",cache,p]["firstRenderCompletedMs"]-seen["original",cache,p]["firstRenderCompletedMs"]
                for p in range(pairs)
            ]
            paired_delta = statistics.median(differences)
            allowed = max(REGRESSION_MIN_MS, baseline*REGRESSION_FRACTION)
            regressions[cache] = dict(pairedDeltasMs=differences, medianPairedDeltaMs=paired_delta,
                                      medianBaselineMs=baseline, allowedRegressionMs=allowed)
            if paired_delta > allowed:
                failures.append(f"{cache}: paired median first-render regression {paired_delta:.1f}ms exceeds {allowed:.1f}ms")
    return {"runs": rows, "medians": medians, "complete": complete,
            "startupGatePass": complete and not failures,
            "evidenceFailures": errors, "regressionFailures": failures,
            "pairedFirstRender": regressions,
            "regressionPolicy": {"minimumDeltaMs": REGRESSION_MIN_MS, "baselineFraction": REGRESSION_FRACTION,
                                 "metric": "paired median candidate-minus-baseline firstRenderCompletedMs"},
            "headless": False, "visualResponseVerified": False, "physicalDeviceVerified": False,
            "cachePolicy": "fresh process/context vs same context new page; cache hit not asserted",
            "measurement": "performance.now immediately after a real RAF callback advanced world.frames from 0 to 1; no compositor or physical presentation claimed",
            "readyMarker": "data-ready observed independently; semantics differ between baseline and candidate; never used in speed comparison",
            "gapPolicy": "real RAF heartbeat through first render; worstStartupRafGapMs excludes initial navigation-to-first-RAF and first-render callback work, separately reported"}


def measure(context, server, label, cache, pair):
    q = context.new_page()
    exceptions = []
    q.on("pageerror", lambda e: exceptions.append(str(e)))
    q.add_init_script(path=Path(__file__).with_name("world_startup_probe.js"))
    try:
        q.bring_to_front()
        query="?retain-avatar-damage&printer-changed-damage" if label=="candidate" else ""
        q.goto(f"http://127.0.0.1:{server.server_port}/test/"+query, wait_until="domcontentloaded", timeout=90000)
        q.wait_for_function("startup.firstRenderCompletedMs!==null&&startup.ready!==null&&window.world?.frames>=1",
                            polling=50, timeout=120000)
        r = startup_metrics(q.evaluate("startup"))
        r.update(label=label, cache=cache, pair=pair)
        initial = q.evaluate("world.moves")
        tm = q.evaluate("performance.now()")
        q.mouse.move(500, 400)
        q.wait_for_function("initial=>world.moves>initial", arg=initial)
        # Script-observed input state, NOT input-to-visible-paint.
        r["firstInputStateResponseMs"] = q.evaluate("t=>performance.now()-t", tm)
        r["postReady"]=q.evaluate("""()=>new Promise(resolve=>{const stamps=[],before=world.frames;function tick(t){stamps.push(t);if(stamps.length<31)requestAnimationFrame(tick);else resolve({stamps,worldFrames:world.frames-before,hidden:document.hidden,ready:document.querySelector(\'canvas\').hasAttribute(\'data-ready\')})}requestAnimationFrame(tick)})""")
        r["errors"] = exceptions
        print({k:v for k,v in r.items() if k!="frames"}, flush=True)
        return r
    finally:
        q.close()


def main():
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
    trial_errors = []
    try:
        for label,stage in (("original",args.original),("candidate",args.candidate)):
            servers[label] = server_for(stage)
        with sync_playwright() as p:
            for pair in range(args.pairs):
                for label in (LABELS if pair % 2 == 0 else tuple(reversed(LABELS))):
                    b = None
                    c = None
                    try:
                        b = p.chromium.launch(channel="chrome", headless=False)
                        c = b.new_context(viewport={"width":709,"height":775}, device_scale_factor=2)
                        for cache in CACHES:
                            try:
                                rows.append(measure(c, servers[label], label, cache, pair))
                            except Exception as exc:
                                trial_errors.append(f"{label}/{cache}/{pair}: {exc}")
                    except Exception as exc:
                        trial_errors.append(f"{label}/{pair}: {exc}")
                    finally:
                        if c is not None:
                            c.close()
                        if b is not None:
                            b.close()
    finally:
        for s in servers.values():
            s.shutdown()
            s.server_close()
        report = assess(rows, args.pairs)
        report["trialErrors"] = trial_errors
        post_failures=[]
        for row in rows:
            v=row["postReady"];ts=v["stamps"];gaps=sorted(b-a for a,b in zip(ts,ts[1:]))
            assert len(gaps)==30
            v.update(p95Ms=gaps[math.ceil(.95*len(gaps))-1],worstMs=gaps[-1])
            if row["label"]=="candidate" and (v["hidden"] or not v["ready"] or v["worldFrames"]<24 or v["p95Ms"]>33.4 or v["worstMs"]>100 or row["firstInputStateResponseMs"]>100):
                post_failures.append({"label":row["label"],"cache":row["cache"],"pair":row["pair"],"postReady":v,"firstInputStateResponseMs":row["firstInputStateResponseMs"]})
        report["postReadyGateFailures"]=post_failures
        report["postReadyPolicy"]={"sampleGaps":30,"minimumWorldFrames":24,"p95Ms":33.4,"worstMs":100,"firstInputStateResponseMs":100,"meaning":"headed RAF and script-observed world state, not presentation"}
        if post_failures:report["startupGatePass"]=False
        if trial_errors:
            report["complete"] = report["startupGatePass"] = False
        args.output.write_text(json.dumps(report,indent=2)+"\n")
        print(json.dumps({k:v for k,v in report.items() if k!="runs"},indent=2))
    return 0 if report["startupGatePass"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
