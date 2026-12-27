"""Fail closed if the deterministic original waterfall ribbon bake is stale."""
from pathlib import Path
import hashlib
import json
from PIL import Image

def source_manifest_path(source, root):
    """Manifest paths use repository-relative POSIX syntax on every host."""
    return source.relative_to(root).as_posix()

def verify_waterfall_ribbons(root: Path) -> dict:
    folder=root/"assets/layered/prepared-waterfall"
    proof=json.loads((folder/"provenance.json").read_text())
    source=root/"src/rooms/pond/fall-ribbon-texture.js"
    assert proof["source"]==source_manifest_path(source,root),"Invalid waterfall source manifest path"
    assert hashlib.sha256(source.read_bytes()).hexdigest()==proof["sourceSha256"],"Waterfall source changed; regenerate its exact ribbon textures"
    expected={"waterfall-veil.png":(225,186),"waterfall-streaks.png":(225,142)}
    tiles={row["name"]:row for row in proof["tiles"]}
    assert set(tiles)==set(expected)
    for name,dimensions in expected.items():
        tile=tiles[name];file=folder/name;data=file.read_bytes()
        assert hashlib.sha256(data).hexdigest()==tile["sha256"] and len(data)==tile["encodedBytes"],f"Stale waterfall ribbon: {name}"
        assert (tile["width"],tile["height"])==dimensions and tile["channels"]==tile["max"]==0
        with Image.open(file) as im:
            assert im.format=="PNG" and im.mode=="RGBA" and im.size==dimensions,(name,im.format,im.mode,im.size)
    return proof
