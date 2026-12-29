import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from world_painter_slots import partition

rows=[
    {"id":"floor","band":"base","z":5,"order":0},
    {"id":"sofa","band":"sofa","z":521,"order":1},
    {"id":"layered-cat-dreams","band":"sofa","z":523,"order":2},
    {"id":"cat-front","band":"sofa","z":524,"order":3},
    {"id":"wall","band":"house","z":400,"order":4},
    {"id":"layered-water-crest","band":"house","z":320,"order":5},
    {"id":"pond-edge","band":"house","z":320,"order":6},
]
manifest,tags=partition(rows)
assert manifest["sofa"]==[{"plate":"sofa-0"},{"effect":"cat-dreams"},{"plate":"sofa-1"}]
assert manifest["house"]==[{"effect":"water-crest"},{"plate":"house-0"}]
assert tags[2]==tags[5]=="live"
assert tags[4]==tags[6]=="house-0"
assert tags[1]!=tags[3]
assert partition(rows[::-1])==(manifest,tags)
for bad in (rows[:-2],rows+[rows[0]],rows+[dict(rows[2],order=7)],[
    dict(r,band="tree") if r["id"]=="layered-cat-dreams" else r for r in rows
]):
    try:partition(bad)
    except ValueError:pass
    else:raise AssertionError("invalid capture accepted")
print("World painter slots: exact membership, z/DOM order, exclusive effects and fail-closed capture PASS")
