from pathlib import Path
import sys
sys.path.insert(0,'tools')
from stage_native_packed_sky_normal import (call,require,ASSET_SET,ART,sha,manifest,inventory,ART_SOURCE,decode_planes,pack_planes,PACK_SHA,rowdelta_sidecar,SIDECAR_SHA,glyph_rows,GLYPH_SOURCE)
import json,shutil
repo=Path.cwd();stage=Path(sys.argv[1]).resolve();require(not stage.exists(),'Expected fresh stage')
material=json.loads(call(repo,"python3","tools/world/materialize-frozen-art.py",str(repo),str(stage)))
require(material["artPaths"]==83 and material["artBytes"]==10575045 and material["assetSetSHA256"]==ASSET_SET and material["stageArtManifestSHA256"]==ART and material["artifactInputs"] is False,"Canonical art materializer drift")
require(sha(manifest(inventory(stage)))==ART,"Materialized art bytes drift")
shutil.copyfile(repo/ART_SOURCE,stage/"frozen-art-manifest.json")
planes=decode_planes((stage/"assets/layered/sky.webp").read_bytes(),(stage/"frozen-art-manifest.json").read_bytes());raw=pack_planes(planes);require(len(raw)==4064256 and sha(raw)==PACK_SHA,"Exact RAW decoded pixels");payload=rowdelta_sidecar(planes);require(len(payload)==595474 and sha(payload)==SIDECAR_SHA,"Exact RAW sidecar");sidecar=stage/"test/private/packed-yuv-sky-rowdelta.zlib";sidecar.parent.mkdir(exist_ok=True);sidecar.write_bytes(payload)
glyphs=glyph_rows(repo);(stage/"test/mail-glyphs").mkdir()
for name in glyphs:shutil.copyfile(repo/GLYPH_SOURCE/Path(name).name,stage/name)
