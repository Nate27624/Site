"""Stage a production build using an explicit allowlist, never the checkout."""
import argparse
import json
import hashlib
from io import BytesIO
from PIL import Image
import subprocess
import shutil
from pathlib import Path
from kitchen_bake_integrity import verify_provenance,verify_full_provenance,verify_presentation_pack,verify_bistro_masonry
from furniture_bake_integrity import verify_furniture_bake
from hit_alpha_integrity import verify_hit_alpha
from waterfall_bake_integrity import verify_waterfall_ribbons
from deck_bake_integrity import verify_deck_extension
from prepared_cutout_integrity import verify_prepared_cutouts
from workshop_static_effect_integrity import verify_workshop_static_effects
from study_static_effect_integrity import verify_study_static_effects
from kitchen_foundation_integrity import verify_kitchen_foundation
from static_body_atlas_integrity import verify_static_body_atlases

ROOT = Path(__file__).resolve().parents[1]

def build(output):
    # Enforce the module allowlist for standalone builds as well as CI lint.
    # The build identifier must account for every input that can enter the bundle.
    subprocess.run(["node", str(ROOT / "tools/check_module_graph.mjs")], cwd=ROOT, check=True)
    verify_provenance(ROOT / "assets/layered")
    verify_full_provenance(ROOT / "assets/layered")
    verify_presentation_pack(ROOT / "assets/layered")
    verify_bistro_masonry(ROOT / "assets/layered")
    verify_furniture_bake(ROOT)
    verify_hit_alpha(ROOT)
    verify_waterfall_ribbons(ROOT)
    verify_deck_extension(ROOT)
    verify_prepared_cutouts(ROOT)
    verify_workshop_static_effects(ROOT)
    verify_study_static_effects(ROOT)
    verify_kitchen_foundation(ROOT)
    verify_static_body_atlases(ROOT)
    output = output.resolve()
    if output == ROOT or output in ROOT.parents:
        raise ValueError("Refusing to use the repository or an ancestor as output")
    if output.exists() and any(output.iterdir()):
        if not (output / ".realm-build").is_file():
            raise ValueError("Output is nonempty and is not a generated Realm build")
        shutil.rmtree(output)
    output.mkdir(parents=True, exist_ok=True)
    paths = json.loads((ROOT / "tools/runtime-files.json").read_text())
    assert len(paths) == len(set(paths)), "Duplicate runtime file"
    fingerprint=hashlib.sha256()
    asset_versions={}
    alpha_bounds={}
    for name in paths:
        relative = Path(name)
        source = (ROOT / relative).resolve()
        if relative.is_absolute() or not source.is_relative_to(ROOT) or not source.is_file() or not source.stat().st_size:
            raise ValueError(f"Invalid or empty runtime file: {name}")
        if any(part.startswith(".") for part in relative.parts) or relative.parts[0] in {"docs", "tests", "tools"} or relative.parts[:2] == ("assets", "reference"):
            raise ValueError(f"Development or private file in production manifest: {name}")
        destination = output / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        # Write and hash the same bytes; a changed checkout file must never
        # leave a copied source whose fingerprint describes a second read.
        data=source.read_bytes()
        destination.write_bytes(data)
        fingerprint.update(name.encode()+b"\0"+data+b"\0")
        if name.startswith("assets/"):
            asset_versions[name[7:]]=hashlib.sha256(data).hexdigest()[:12]
            # Exact source alpha footprint, with two original texels of
            # transparent guard for linear sampling at a clipped quad edge.
            # Never infer coverage from a dynamic canvas or a source URL
            # that does not match these fingerprinted bytes.
            if relative.suffix.lower() in {".png",".webp"}:
                with Image.open(BytesIO(data)) as image:
                    if image.is_animated:continue
                    if "A" in image.getbands() or "transparency" in image.info:
                        w,h=image.size
                        bbox=image.convert("RGBA").getchannel("A").getbbox()
                        if bbox is not None:
                            l,t,r,b=bbox
                            l,t,r,b=max(0,l-2),max(0,t-2),min(w,r+2),min(h,b+2)
                            if (r-l)*(b-t)<w*h*.95:
                                alpha_bounds[name[7:]]=[w,h,l,t,r,b]
    for name in ("tools/build_site.py","tools/build_runtime.mjs","tools/check_module_graph.mjs","package-lock.json"):
        fingerprint.update((ROOT/name).read_bytes())
    revision=fingerprint.hexdigest()[:12]
    (output/"asset-versions.json").write_text(json.dumps(asset_versions,sort_keys=True,separators=(",",":"))+"\n")
    (output/"asset-alpha-bounds.json").write_text(json.dumps(alpha_bounds,sort_keys=True,separators=(",",":"))+"\n")
    subprocess.run(["node",str(ROOT/"tools/build_runtime.mjs"),str(output),revision,"--manifest-stdin"],
                   input=json.dumps(paths),text=True,cwd=ROOT,check=True)
    (output / ".nojekyll").touch()
    (output / ".realm-build").write_text("Generated from tools/runtime-files.json.\n")
    print(f"Staged {len(paths)} approved runtime files in {output}")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist")
    build(parser.parse_args().output)
