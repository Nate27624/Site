"""Exact waterfall provenance paths are platform-independent."""
import sys
from pathlib import Path, PurePosixPath, PureWindowsPath
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/"tools"))
from waterfall_bake_integrity import source_manifest_path,verify_waterfall_ribbons
expected="src/rooms/pond/fall-ribbon-texture.js"
for base in (PurePosixPath("/workspace/site"),PureWindowsPath("D:/a/Site/Site/site")):
    assert source_manifest_path(base/expected,base)==expected
proof=verify_waterfall_ribbons(ROOT);assert proof["source"]==expected
print("Linux/Windows manifest paths match and original waterfall hashes remain verified.")
