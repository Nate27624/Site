"""Stamp an exact assembled direct-world stage before generating its final SHA manifest.
The build ID is the generated world.js SHA-256, not an inferred git commit.
The asset set hashes all remaining staged files other than the self-referential
index.html and stage checksum manifest. Re-run after any stage modifications.
"""
import argparse
import hashlib
import re
from pathlib import Path

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def stamp_world_profile(stage):
    stage = Path(stage)
    test = stage / "test"
    index = test / "index.html"
    bundle = test / "world.js"
    if not index.is_file() or not bundle.is_file():
        raise ValueError("Expected assembled stage root containing test/index.html and test/world.js")
    excluded = {index, bundle, stage / "stage.sha256"}
    lines = [
        f"{digest(path)}  {path.relative_to(stage).as_posix()}\n"
        for path in sorted(stage.rglob("*"))
        if path.is_file() and path not in excluded
    ]
    build_id = digest(bundle)
    asset_set = hashlib.sha256("".join(lines).encode("utf-8")).hexdigest()
    markup = index.read_text(encoding="utf-8")
    markup = re.sub(r'^<meta name="realm-(?:build|asset-set)" content="[a-f0-9]{64}">\n?', "", markup, flags=re.M)
    stamps = f'<meta name="realm-build" content="{build_id}">\n<meta name="realm-asset-set" content="{asset_set}">\n'
    if "<title>" not in markup:
        raise ValueError("Missing title in direct world index")
    index.write_text(markup.replace("<title>", stamps + "<title>", 1), encoding="utf-8", newline="\n")
    return build_id, asset_set

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("stage", type=Path, help="Assembled root containing test/ and assets/")
    args = parser.parse_args()
    build, assets = stamp_world_profile(args.stage)
    print(f"world.js sha256: {build}\nasset set sha256: {assets}")
