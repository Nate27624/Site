"""Augment a new frozen candidate with only the independently verified depth input.

Do not use the old runtime JS or HTML, do not mutate the input stage, and do
not activate the alpha input when any of its artwork bindings have changed.
Prior native evidence is resting/common silhouette coverage, not a
certificate of the new runtime, animated occlusion or physical performance.
"""
import argparse
import json
import shutil
import zipfile
from pathlib import Path
from world_noon_stage import digest, manifest_bytes, parse_manifest, require, verify_stage

RUN_ID=52766122565
ZIP_SHA="723a9608915485fc32de757b05b1ce3250e6b7c2b4783b6282dd5972fc8973dc"
ALPHA_SHA="86c5357a47123dcaf132b53c50d663650f62072191b44ccd94bed19064578e25"
ALPHA_PATH="stage/test/world-depth-alpha.bin"
MAP_PATH="stage/test/world.json"
ENTRY={"stage/test/index.html","stage/test/world.js"}

def qualification(archive):
    require(digest(archive.read_bytes())==ZIP_SHA,"Unexpected qualified depth archive")
    with zipfile.ZipFile(archive) as z:
        names=z.namelist();require(len(names)==len(set(names)),"Duplicate archive path")
        hashes=parse_manifest(z.read("stage.sha256"))
        require(set(hashes)=={n for n in names if n.startswith("stage/") and not n.endswith("/")},"Qualified stage inventory mismatch")
        for n,h in hashes.items():require(digest(z.read(n))==h,"Qualified stage file differs: "+n)
        world=json.loads(z.read(MAP_PATH));alpha=z.read(ALPHA_PATH);meta=world.pop("depthOcclusion")
        require(len(alpha)==meta["bytes"]==480360 and digest(alpha)==meta["sha256"]==ALPHA_SHA,"Depth alpha digest or count mismatch")
        require(len(meta["groups"])==25 and meta["rear"]==[543,193,312,90] and
                "observatory-rail" not in [g["id"] for g in meta["groups"]],"Expected native rail exclusions absent")
        native=json.loads(z.read("native-depth.json"));dirty=json.loads(z.read("dirty-full.json"));capture=json.loads(z.read("depth-capture.json"))
        require(capture["sourceRevision"]=="66848c480d9c" and capture["sha256"]==ALPHA_SHA,"Native source identity mismatch")
        require(len(native)==len(dirty)==2,"Missing qualified viewports")
        targets=set(("workstation","desk-chair","lounge-beanbag","potted-plant","media-console","reading-chair","lab-bench","garden-vines","pond-balustrade","study-balustrade"))
        for row in native:
            require(not row["errors"] and len(row["probes"])==10 and {p["id"] for p in row["probes"]}==targets and
                    all(p["insideAvatar"] and p["dirtyFull"]["accepted"] for p in row["probes"]),"Prior native target probe failure")
            require(all(c["parity"]["accepted"] for c in row["frozenControls"]),"Prior frozen control failure")
            require(not row["rearControl"]["world"][0]["mask"]["railIds"] and not row["clearControl"][0]["mask"]["maskedPixels"],"Prior rear/clear negative failed")
        require(all(len(r["samples"])==96 and all(all(p["accepted"] for p in s["parity"]) for s in r["samples"]) for r in dirty),"Prior dirty comparison failed")
        return hashes,world,meta,alpha,native,capture,z.read("native-depth.json")

def attach(archive,base,out):
    hashes,qualified_map,meta,alpha,native,capture,probe_bytes=qualification(archive)
    original=verify_stage(base)
    require(ALPHA_PATH not in original,"Candidate already has depth alpha")
    require(set(hashes)-{ALPHA_PATH}==set(original),"Changed candidate stage inventory")
    for n in set(hashes)-{ALPHA_PATH,MAP_PATH}-ENTRY:
        require(hashes[n]==original[n],"Cannot reuse native depth on changed art/input: "+n)
    candidate_map=json.loads((base/MAP_PATH).read_text())
    require(candidate_map==qualified_map,"Candidate map registrations differ from qualified native-depth bindings")
    require(not out.exists(),"Output candidate already exists")
    shutil.copytree(base,out)
    candidate_map["depthOcclusion"]=meta
    (out/MAP_PATH).write_text(json.dumps(candidate_map,indent=2)+"\n",encoding="utf8")
    (out/ALPHA_PATH).write_bytes(alpha)
    (out/"stage.sha256").write_bytes(manifest_bytes(out));verify_stage(out)
    (out/"depth-native-probes.json").write_bytes(probe_bytes)
    report={"sourceRunId":RUN_ID,"qualifiedZipSha256":ZIP_SHA,"alphaSha256":ALPHA_SHA,
      "sourceRevision":capture["sourceRevision"],"baseManifestSha256":digest((base/"stage.sha256").read_bytes()),
      "augmentedManifestSha256":digest((out/"stage.sha256").read_bytes()),"groups":len(meta["groups"]),
      "artFilesMatched":len(set(hashes)-{ALPHA_PATH,MAP_PATH}-ENTRY),"runtimeEntryUnchanged":True,
      "priorNativeViewports":[r["viewport"] for r in native],"scope":capture["scope"],
      "omitted":capture["omitted"],"partialSources":capture["partialSources"],
      "qualification":"Input bindings verified only; combined runtime still needs real browser pixel and presentation gates."}
    (out/"depth-qualification-provenance.json").write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report,indent=2))
    return report

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("archive",type=Path);p.add_argument("base",type=Path);p.add_argument("out",type=Path)
    a=p.parse_args();attach(a.archive,a.base,a.out)
