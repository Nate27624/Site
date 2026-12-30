"""Synthetic regression tests for the paired first-render evidence gate."""
from copy import deepcopy
import sys
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from world_startup_paired import assess, startup_metrics, LABELS, CACHES


def observation(label, cache, pair, first=400, ready=None):
    return dict(label=label,cache=cache,pair=pair,
                frames=[16,32,100,200], ready=ready if ready is not None else first,
                firstRenderCompletedMs=first,firstRenderCallbackStartedMs=200,
                firstRenderRafTimestampMs=200,firstRenderCallbackDurationMs=first-200,
                framesBefore=0,framesAfter=1,firstInputStateResponseMs=25,errors=[])

# Frozen arm's eager ready marker is much earlier than candidate's but their
# completed-render proxy is identical. No false regression.
rows=[observation(label,cache,pair,ready=35 if label=="original" else 400)
      for label in LABELS for cache in CACHES for pair in range(5)]
r=assess(rows,5)
assert r["complete"] and r["startupGatePass"]
assert r["medians"]["candidate"]["warmContext"]["firstRenderCompletedMs"]==400
assert r["medians"]["original"]["warmContext"]["ready"]==35
assert r["pairedFirstRender"]["warmContext"]["medianPairedDeltaMs"]==0
assert r["medians"]["candidate"]["warmContext"]["worstStartupRafGapMs"]==100
assert r["medians"]["candidate"]["warmContext"]["worstStartupObservationGapMs"]==200

# Material first-render regression is real even when eager markers are equal.
regression=[observation(label,cache,pair,first=650 if label=="candidate" else 400,ready=35)
            for label in LABELS for cache in CACHES for pair in range(5)]
r=assess(regression,5)
assert r["complete"] and not r["startupGatePass"] and len(r["regressionFailures"])==2

# Low absolute/relative deltas are reported but don't fail the material gate.
slight=[observation(label,cache,pair,first=450 if label=="candidate" else 400)
        for label in LABELS for cache in CACHES for pair in range(5)]
assert assess(slight,5)["startupGatePass"]

# Same total record count cannot hide poor per-arm completeness or duplicates.
assert not assess(rows[:-1]+[deepcopy(rows[0])],5)["complete"]
assert not assess(rows[:-1],5)["complete"]
for key,value in (("firstRenderCompletedMs",None),("framesBefore",1),
                  ("framesAfter",2),("frames",[100,32]),("errors",["oops"]),
                  ("firstInputStateResponseMs",float("nan"))):
    bad=deepcopy(rows)
    bad[0][key]=value
    assert not assess(bad,5)["startupGatePass"], key
assert startup_metrics(dict(observation("candidate","warmContext",0),frames=[200]))["worstStartupRafGapMs"] is None
print("Paired first-render evidence: eager marker mismatch, real regression, small delta, missing/duplicate/invalid trial checks passed.")
