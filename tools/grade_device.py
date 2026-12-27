"""Conservative performance screen for the two device_gate reports."""

import json
import math
import sys
from statistics import median


def _finite_nonnegative(*values):
    return all(type(v) in (int, float) and math.isfinite(v) and v >= 0 for v in values)


def grade(report):
    """Malformed, missing or non-finite measurements fail closed with a reason."""
    try:
        return _grade(report)
    except (KeyError, TypeError, ValueError, ZeroDivisionError, OverflowError) as error:
        return [f"invalid report: {type(error).__name__}"]


def _grade(report):
    failures = []
    system = report["system"]
    if report["softwareLab"] or system not in ("Windows", "Darwin"):
        failures.append("physical Chrome required")
    dimensions, world = (
        ([709, 775, 2], [1418, 1550])
        if system == "Darwin"
        else ([1536, 791, 2.5], [2203, 1134])
    )
    n = report["rounds"]
    if type(n) is not int or not _finite_nonnegative(report["seconds"]):
        return ["invalid round or duration"]
    if n < 4 or n % 2 or report["seconds"] < 15:
        failures.append("short or unbalanced protocol")
    rows = report["rows"]
    expected = [
        (i, a, c)
        for i in range(n)
        for a in ((1, 0) if i % 2 else (0, 1))
        for c in ("cold", "warm")
    ]
    if [(r["trial"], r["arm"], r["cache"]) for r in rows] != expected:
        return failures + ["incomplete or out-of-order pairs"]
    if len({(r["chrome"], r["renderer"]) for r in rows}) != 1:
        failures.append("device changed")
    for r in rows:
        label = f"{r['trial']}/{r['arm']}/{r['cache']}"
        renderer = (r["renderer"] or "").lower()
        required = ("intel", "uhd", "d3d11") if system == "Windows" else ("metal",)
        if (
            not all(token in renderer for token in required)
            or any(
                token in renderer
                for token in ("swiftshader", "llvmpipe", "warp", "basic render")
            )
            or any(
                r["features"].get(k) != "enabled" for k in ("webgl", "gpu_compositing")
            )
        ):
            failures.append(label + " acceleration")
        s = r["startup"]
        if (
            s.get("kind") != "webgl2"
            or s.get("mode") != "scene-v2-sharp-gpu-composite"
            or s["policy"]["mode"] != report["policies"][r["arm"]]
            or s.get("world") != world
            or r["errors"]
            or s["hidden"]
            or s["dimensions"] != dimensions
            or not s["active"]
            or s["failure"]
            or s["kitchen"] not in ("canvas", "direct", "settled")
        ):
            failures.append(label + " startup")
        if not _finite_nonnegative(s["ready"], s["kitchenMs"], s["worstMs"]):
            return failures + [label + " invalid startup timing"]
        if r["arm"] and (
            not _finite_nonnegative(s["responseMs"])
            or not 0 <= s["responseMs"] <= 150
            or s["worstMs"] > 100
            or max(s["ready"], s["kitchenMs"]) > 3000
        ):
            failures.append(label + " startup budget")
        for name in ("move", "idle"):
            p, t = r["phases"][name], r["trace"][name]
            f = t["presentation"]
            if not _finite_nonnegative(p["seconds"], p["worldHz"], p["callbackP95"],
                                       p["worstMs"], f["fps"], f["frames"],
                                       f["p95_ms"], f["worst_ms"]):
                return failures + [label + " invalid timing " + name]
            if name == "move" and not _finite_nonnegative(p["trusted"], p["sent"],
                                p["travelFraction"], t["input_next_presentation_proxy"]["p95_ms"]):
                return failures + [label + " invalid movement evidence"]
            if (
                p.get("lost", True)
                or p["hidden"]
                or not p["active"]
                or p["failure"]
                or p["visibleAt"] is None
                or not report["seconds"] <= p["seconds"] <= report["seconds"] + 1
                or not f["frames"]
                or p["worldHz"] <= 0
                or (
                    name == "move"
                    and (
                        p.get("travelFraction", 0) < 0.24
                        or p["trusted"] < 30 * p["seconds"]
                        or p["sent"] < 55 * p["seconds"]
                    )
                )
            ):
                failures.append(label + " invalid " + name)
            if r["arm"] and (
                f["fps"] < 58
                or p["worldHz"] < 58
                or (f["p95_ms"] or 999) > 20
                or p["callbackP95"] > 20
                or p["worstMs"] > 50
                or (f["worst_ms"] or 999) > 50
                or (
                    name == "move"
                    and (t["input_next_presentation_proxy"]["p95_ms"] or 999) > 34
                )
            ):
                failures.append(label + " pacing " + name)
    for cache in ("cold", "warm"):
        pairs = [r for r in rows if r["cache"] == cache]
        for key, metric in [
            ("ready", lambda r: r["startup"]["ready"]),
            ("kitchen", lambda r: r["startup"]["kitchenMs"]),
            ("idle", lambda r: r["trace"]["idle"]["presentation"]["fps"]),
            ("move", lambda r: r["trace"]["move"]["presentation"]["fps"]),
        ]:
            by_trial = {(r["trial"], r["arm"]): metric(r) for r in pairs}
            ratios = [by_trial[i, 1] / max(0.001, by_trial[i, 0]) for i in range(n)]
            if (
                median(ratios) < 0.97
                if key in ("idle", "move")
                else median(ratios) > 1.05
            ):
                failures.append(cache + " regression " + key)
    return failures


if __name__ == "__main__":
    reports = [json.loads(open(path, encoding="utf8").read()) for path in sys.argv[1:]]
    if len(reports) != 2 or {r["system"] for r in reports} != {"Windows", "Darwin"}:
        sys.exit("Require Windows and Mac reports")
    if (
        reports[0]["builds"] != reports[1]["builds"]
        or reports[0]["policies"] != reports[1]["policies"]
    ):
        sys.exit("Different builds or policies")
    errors = {r["system"]: grade(r) for r in reports}
    print(json.dumps(errors, indent=2))
    sys.exit(int(any(errors.values())))
