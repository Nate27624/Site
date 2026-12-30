"""Fixed named workload and lifecycle contracts for both ten-tab gates.

The CLI/workflow chooses the profile, never an arbitrary reported count.
"""
import json
import math
from pathlib import Path

PROFILES = json.loads(Path(__file__).with_suffix(".json").read_text())
PHASE_KEYS = {"single": "single", "cold": "coldPacing", "warm": "loadedPacing"}


def finite(value):
    return type(value) in (int, float) and math.isfinite(value)


def expected_workload(profile, kind):
    return PROFILES[profile]["phaseMs"][kind] * PROFILES[profile]["movementHz"] // 1000


def workload_errors(raw, rows, profile):
    """Validate declared profile, actual elapsed/trace durations and load."""
    errors = []
    if raw.get("qualificationProfile") != profile:
        errors.append(f"qualification profile mismatch: {raw.get('qualificationProfile')!r}, expected {profile}")
    for kind, key in PHASE_KEYS.items():
        required = PROFILES[profile]["phaseMs"][kind]
        row = raw.get(key) or {}
        for phase, field in (("idle", "idle"), ("move", "moving")):
            data = row.get(field) or {}
            elapsed = data.get("elapsedMs")
            trace_ms = rows.get(kind, {}).get(phase, {}).get("presentation", {}).get("duration_ms")
            # Monotonic host clock + renderer marks must cover the requested
            # real interval. Allow 5ms for rounding/mark clock boundaries, not
            # a shorter synthetic trace labelled as a long run.
            if data.get("targetDurationMs") != required or not finite(elapsed) or elapsed < required - 5:
                errors.append(f"{kind}/{phase}: missing or shortened host phase, expected {required}ms")
            if not finite(trace_ms) or not required - 5 <= trace_ms <= required + 2000:
                errors.append(f"{kind}/{phase}: trace duration {trace_ms}, expected {required}ms")
        move = row.get("moving") or {}
        scheduled, sent, skipped, received = (move.get(k) for k in ("scheduled", "sent", "skipped", "trustedMoves"))
        count = expected_workload(profile, kind)
        if (scheduled != count or any(type(v) is not int for v in (scheduled, sent, skipped, received))
                or not 0 <= received <= sent <= count or skipped + sent != count):
            errors.append(f"{kind}: missing or invalid fixed movement workload counts: {received}/{sent}/{scheduled}")
        elif sent < .8 * count or received < .8 * count:
            errors.append(f"{kind}: insufficient workload coverage: {received}/{sent}/{scheduled}")
    return errors


def _state_valid(state, foreground):
    if not isinstance(state, dict):
        return False
    frames, clock, backing = state.get("frames"), state.get("clock"), state.get("backing")
    if (not isinstance(frames, int) or frames <= 2 or not finite(clock) or clock < 0
            or not isinstance(backing, int) or state.get("canvases") != 1):
        return False
    if foreground:
        return state.get("hidden") is False and state.get("parked") is False and state.get("ready") is True and backing > 1
    return state.get("hidden") is True and state.get("parked") is True and backing == 1


def _snapshot_valid(snapshot, foreground=0):
    return isinstance(snapshot, list) and len(snapshot) == 10 and all(
        _state_valid(s, i == foreground) for i, s in enumerate(snapshot))


def _unchanged(before, after, foreground=0):
    return (_snapshot_valid(before, foreground) and _snapshot_valid(after, foreground)
            and after[foreground]["frames"] > before[foreground]["frames"]
            and all(before[i]["frames"] == after[i]["frames"] and before[i]["clock"] == after[i]["clock"]
                    for i in range(10) if i != foreground))


def lifecycle_errors(raw, profile):
    """For the long profile, independently verify the stored dwell/switch evidence."""
    spec = PROFILES[profile]
    if not spec["parkedDwellMs"]:
        return []
    errors = []
    dwell = raw.get("parkedDwell") or {}
    elapsed = dwell.get("elapsedMs")
    before, middle, after = (dwell.get(k) for k in ("before", "middle", "after"))
    if (dwell.get("targetDurationMs") != spec["parkedDwellMs"] or not finite(elapsed)
            or elapsed < spec["parkedDwellMs"]):
        errors.append("parked dwell shortened or missing")
    if (before != raw.get("loaded") or not _unchanged(before, middle) or not _unchanged(middle, after)
            or not _unchanged(raw.get("loaded"), raw.get("after"))):
        errors.append("parked dwell or warm phase did not retain nine unchanged hidden documents")
    switches = raw.get("rapidSwitches")
    expected = spec["switchTargets"]
    if not isinstance(switches, list) or len(switches) != len(expected):
        errors.append("rapid switch evidence missing or incorrect count")
    else:
        origin = 0
        for i, (record, target) in enumerate(zip(switches, expected)):
            if not isinstance(record, dict):
                errors.append(f"rapid switch {i+1}: malformed")
                continue
            previous, resumed, latency, settled = (record.get(k) for k in ("before", "resumed", "observedReadyMs", "observedAllParkedMs"))
            if (record.get("from") != origin or record.get("to") != target or record.get("visibilityVerified") is not True
                    or not _state_valid(previous, False) or not _state_valid(resumed, True)
                    or resumed["frames"] <= previous["frames"] or not finite(latency)
                    or not finite(settled) or not 0 <= latency <= settled <= 11000):
                errors.append(f"rapid switch {i+1}: no verified new visible frame, incorrect order or timing")
            origin = target
    if not _snapshot_valid(raw.get("rapidSwitchFinal")):
        errors.append("rapid switch sequence did not return to one foreground and nine parked documents")
    return errors


def resume_latency(raw, profile):
    """CDP activation -> observed new visible/ready world frame, not scanout."""
    if not PROFILES[profile]["switchTargets"] or lifecycle_errors(raw, profile):
        return None
    latencies = sorted(r["observedReadyMs"] for r in raw["rapidSwitches"])
    return {"samples": len(latencies), "p95_ms": round(latencies[math.ceil(.95 * len(latencies)) - 1], 2),
            "worst_ms": round(latencies[-1], 2), "limit_p95_ms": PROFILES[profile]["returnP95LimitMs"],
            "meaning": "CDP activation to newly rendered visible ready frame (polling proxy; not compositor presentation)"}
