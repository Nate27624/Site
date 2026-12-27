"""Synthetic protocol checks. No hardware results are implied."""

from pathlib import Path
import sys
from copy import deepcopy

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from grade_device import grade

phase = dict(
    visibleAt=200,
    lost=False,
    hidden=False,
    active=True,
    failure=None,
    worldHz=60,
    seconds=15,
    travelFraction=0.26,
    trusted=800,
    sent=900,
    callbackP95=17,
    worstMs=33,
)
trace = dict(
    presentation=dict(frames=900, fps=60, p95_ms=17, worst_ms=33),
    input_next_presentation_proxy=dict(p95_ms=17),
)
startup = dict(
    kind="webgl2",
    mode="scene-v2-sharp-gpu-composite",
    policy=dict(mode="native"),
    world=[2203, 1134],
    hidden=False,
    active=True,
    failure=None,
    kitchen="canvas",
    dimensions=[1536, 791, 2.5],
    responseMs=30,
    ready=1000,
    kitchenMs=750,
    worstMs=80,
)
rows = [
    dict(
        trial=i,
        arm=a,
        cache=c,
        chrome="test",
        renderer="Intel UHD D3D11",
        features=dict(webgl="enabled", gpu_compositing="enabled"),
        errors=[],
        startup=startup.copy(),
        phases=dict(move=phase.copy(), idle=phase.copy()),
        trace=dict(move=trace, idle=trace),
    )
    for i in range(4)
    for a in ((1, 0) if i % 2 else (0, 1))
    for c in ("cold", "warm")
]
report = dict(
    system="Windows",
    softwareLab=False,
    rounds=4,
    seconds=15,
    rows=rows,
    policies=["native"] * 2,
)
assert not grade(report)
assert grade(dict(report, softwareLab=True))
assert grade(dict(report, rows=rows[:-1] + rows[:1]))
for value in (None, float("nan"), float("inf"), -1):
    corrupt = deepcopy(report)
    corrupt["rows"][0]["startup"]["ready"] = value
    assert grade(corrupt)
    corrupt = deepcopy(report)
    corrupt["rows"][2]["phases"]["move"]["callbackP95"] = value
    assert grade(corrupt)
corrupt = deepcopy(report)
del corrupt["rows"][0]["startup"]["kitchenMs"]
assert grade(corrupt)
for change in [dict(trusted=1), dict(worldHz=22), dict(worstMs=101), dict(lost=True)]:
    altered = deepcopy(report)
    altered["rows"][2]["phases"]["move"].update(change)
    assert grade(altered)
for row in rows:
    row["startup"].update(dimensions=[709, 775, 2], world=[1418, 1550])
    row["renderer"] = "ANGLE Metal"
    if row["arm"]:
        row["startup"]["ready"] = 1100
assert "warm regression ready" in grade(dict(report, system="Darwin"))
print(
    "Device benchmark rejects invalid pairs, software GL, stalls and startup regressions."
)
