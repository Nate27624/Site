"""Build only the isolated local test route in a new directory."""

import argparse, json, shutil, subprocess, sys
from pathlib import Path

parser=argparse.ArgumentParser()
parser.add_argument("output",type=Path)
parser.add_argument("--plates",type=Path,default=Path("labs/world"))
args=parser.parse_args()
root=args.output
root.mkdir(exist_ok=False)
out = root / "test"
out.mkdir()
src = Path("labs/world")
for name in [
    "index.html",
    "world.json",
    "player-headings.webp",
    *[l[0] + ".webp" for l in json.loads((args.plates / "world.json").read_text())["layers"]],
]:
    shutil.copy2((src if name in {"index.html","player-headings.webp"} else args.plates) / name, out / name)
for file in [
    "sky.webp",
    "blossom-branches.png",
    "blossom-motion.json",
    "prepared-waterfall/waterfall-veil.png",
    "prepared-waterfall/waterfall-streaks.png",
]:
    path = Path("assets/layered") / file
    (root / path).parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(path, root / path)
subprocess.run(
    [
        "node_modules/.bin/esbuild",
        str(src / "world.js"),
        "--bundle",
        "--format=esm",
        "--outfile=" + str(out / "world.js"),
    ],
    check=True,
)
