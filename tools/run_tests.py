"""One dependency-light entry point for all existing browser and unit tests."""
import argparse
from pathlib import Path
import subprocess
import sys

ROOT=Path(__file__).resolve().parents[1]
SMOKE={"test_startup_layers.py", "test_layered_home.py", "test_daily_dive_pointer.py",
       "test_mobile_render_density.py", "test_waterfall_flow.py", "test_production_build.py"}
LEGACY={"test_browser.py","test_art_lab.py","test_authored_lounge.py","test_sprite_review.py",
        "test_structural_regions.py"}
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--group",choices=["all","unit","smoke","interaction","legacy"],default="all")
    p.add_argument("--shard", default="1/1", help="One-indexed shard, e.g. 2/4")
    args=p.parse_args()
    files=sorted((ROOT/"tests").glob("*"))
    units=[f for f in files if f.suffix in {".cjs",".mjs"}]
    browsers=[f for f in files if f.name.startswith("test_") and f.suffix==".py"]
    tests={"all":units+browsers,"unit":units,
           "smoke":[f for f in browsers if f.name in SMOKE],
           "interaction":[f for f in browsers if f.name not in LEGACY],
           "legacy":[f for f in browsers if f.name in LEGACY]}[args.group]
    shard,total=map(int,args.shard.split("/"))
    if not 1 <= shard <= total: p.error("invalid shard")
    tests=tests[shard-1::total]
    failures=[]
    for file in tests:
        print(f"\n=== {file.name} ===",flush=True)
        command=[sys.executable if file.suffix==".py" else "node",str(file)]
        result=subprocess.run(command,cwd=ROOT,check=False)
        if result.returncode:failures.append(file.name)
    print(f"Passed {len(tests)-len(failures)}/{len(tests)}; failures: {', '.join(failures) or 'none'}")
    return bool(failures)

if __name__=="__main__":
    sys.exit(main())
