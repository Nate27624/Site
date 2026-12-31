"""Materialize immutable full-world c75 art from one reviewed canonical checkout.

No artifact downloads, bundle generation, runtime readiness or release claim.
Future active native entry can select texture paths; the canonical inventory
also preserves legacy comparison/fallback assets (no duplicate stored content).
"""
import argparse,hashlib,json,stat,tempfile
from pathlib import Path,PurePosixPath

MANIFEST_SHA="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
MANIFEST_PATH="labs/world/art/frozen-c75/full-world-manifest.json"
KITCHEN_MANIFEST="labs/world/art/frozen-c75/manifest.json"
KITCHEN_SHA="06ad0cc50f658e669d1b8409e35ce877fb8ad4def8c63d23e0ea7957af2ed52a"
BASE="labs/world/art/frozen-c75/"
ASSET_SET="7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7"
STAGE_ART_SET="cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0"
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def require(ok,why):
    if not ok:raise RuntimeError(why)
def safe(n):
    p=PurePosixPath(n)
    require(bool(n) and p.as_posix()==n and not p.is_absolute() and all(x not in ("",".","..") for x in n.split("/")) and not any(x in n for x in ("\\",":","\n","\r","\x00")),f"Unsafe art path {n!r}")
    return p
def path_inventory(names):
    seen={}
    for n in names:
        p=safe(n)
        for parent in [p,*p.parents]:
            k=parent.as_posix()
            if k==".":continue
            f=k.casefold();require(f not in seen or seen[f]==k,f"Case collision {k}");seen[f]=k
        require(not any(k!=n and k.startswith(n+"/") for k in names),f"File/directory collision {n}")
def regular(repo,n):
    p=repo
    for part in safe(n).parts:
        p=p/part;require(not p.is_symlink(),f"Linked art path {n}")
    require(stat.S_ISREG(p.lstat().st_mode),f"Nonregular source {n}")
    return p.read_bytes()
def canonical_lines(rows,prefix=""):
    return "".join(r["sha256"]+"  "+prefix+r["destination"]+"\n" for r in sorted(rows,key=lambda r:safe(r["destination"]).parts)).encode()
def verify_manifest(raw):
    require(sha(raw)==MANIFEST_SHA,"Frozen full-world manifest drift; require reviewed explicit new lock")
    m=json.loads(raw);require(m["schema"]=="native-full-world-frozen-art-v1" and m["id"]=="c75-full-art-v1","Unknown art lock")
    require(m["history"]["artifactUse"]=="history-only-not-build-input" and all(m[k] is False for k in ("artRegenerated","combinedRuntimeQualified","physicalDeviceVerified","releaseQualified")),"Unexpected art/release claim")
    rows=m["files"];require(len(rows)==83 and len({r["destination"] for r in rows})==83,"Wrong asset destinations")
    path_inventory([r["destination"] for r in rows]);path_inventory(list({r["source"] for r in rows}))
    require(all(r["destination"]!="test/world.js" and r["destination"]!="test/index.html" and (r["destination"].startswith("test/") or r["destination"].startswith("assets/")) for r in rows),"Runtime build output or unexpected path in art lock")
    byhash={};bysource={}
    for r in rows:
        source=r["source"];owner=r["owner"]
        require(owner in ("repo-copy","canonical-kitchen","frozen-art"),"Unknown asset owner")
        require(source.startswith("assets/") if owner=="repo-copy" else source.startswith(BASE),f"Unexpected asset owner path {source}")
        pin=(r["sha256"],r["gitBlob"],r["bytes"])
        require(byhash.setdefault(r["sha256"],source)==source,f"Duplicate stored hash {source}")
        require(bysource.setdefault(source,pin)==pin,f"Ambiguous content {source}")
    require(len(bysource)==81 and len(byhash)==81,"Unexpected deduplicated object count")
    require(sum(r["bytes"] for r in rows)==10575045 and len([r for r in rows if r["owner"]=="repo-copy"])==10,"Unexpected full art byte/source count")
    require(len({r["source"] for r in rows if r["owner"]=="canonical-kitchen"})==16 and len({r["source"] for r in rows if r["owner"]=="frozen-art"})==55,"Canonical ownership drift")
    require(sum(r["bytes"] for r in {r["source"]:r for r in rows if r["owner"]=="frozen-art"}.values())==5397929,"Unexpected new art size")
    require(sha(canonical_lines(rows))==ASSET_SET and sha(canonical_lines(rows,"stage/"))==STAGE_ART_SET,"Historical asset-set fingerprint changed")
    return m
def verify_kitchen_refs(repo,m):
    b=regular(repo,KITCHEN_MANIFEST);require(sha(b)==KITCHEN_SHA,"Canonical kitchen manifest missing/different")
    k=json.loads(b);known={r["destination"]:r for r in k["files"]}
    actual={r["destination"]:r for r in m["files"]}
    for dest,r in known.items():
        require(dest in actual and all(r[x]==actual[dest][x] for x in ("source","sha256","gitBlob","bytes")),f"Kitchen reuse mismatch {dest}")
def verify_provider_sources(repo,m):
    # Optional audit of currently reviewed consumer components; art lock stays
    # reusable if future native source changes. A new runtime build needs its
    # own full dependency/loader proof, not this partial component check.
    for r in m["consumer"]["knownProviderSourcePins"]:
        require(blob(regular(repo,r["path"]))==r["gitBlob"],f"Consumer source changed: {r['path']}")
def verify_bytes(repo,m):
    source_cache={};data={}
    for r in m["files"]:
        source=r["source"]
        if source not in source_cache:source_cache[source]=regular(repo,source)
        b=source_cache[source]
        require(len(b)==r["bytes"] and sha(b)==r["sha256"] and blob(b)==r["gitBlob"],f"Frozen art drift {source}")
        data[r["destination"]]=b
    return data
def verify_map(m,data):
    rows={r["destination"]:r for r in m["files"]}
    w=json.loads(data["test/world.json"]);pond=json.loads(data["test/pond/pond.json"])
    require(sha(data["test/world.json"])==m["expected"]["mapSHA256"],"Wrong frozen world map")
    count=0
    def check(n,digest=None,size=None,length=None):
        nonlocal count
        n="test/"+n if not n.startswith("assets/") else n
        require(n in rows,f"Referenced frozen art missing {n}")
        r=rows[n]
        if digest is not None:require(r["sha256"]==digest,f"Map hash mismatch {n}")
        if size is not None:require(r.get("dimensions")==size,f"Map dimensions mismatch {n}: {r.get('dimensions')} vs {size}")
        if length is not None:require(r["bytes"]==length,f"Map length mismatch {n}")
        count+=1
    def image(n,meta,digest_key="sha256",size_key="size"):
        check(n,meta[digest_key],meta[size_key])
    def mask(n,meta):
        check(n,meta["sha256"],length=meta["size"][0]*meta["size"][1])
    for name,l,t,r,b in w["layers"]:check(name+".webp",size=[r-l,b-t])
    for g in w["staticMerge"]["groups"]:check(g["name"]+".webp",g["sha256"])
    check(w["rocketMotion"]["plate"]+".webp",w["rocketMotion"]["newPlateSha256"])
    check(w["puppyMotion"]["plate"]+".webp",w["puppyMotion"]["newPlateSha256"])
    puppy=w["puppyMotion"]["sprite"];image("puppy.png",puppy);check("puppy-alpha.bin",puppy["alphaSha256"],length=puppy["size"][0]*puppy["size"][1])
    image("player-compact.webp",w["playerCompact"]);image("desk-compact.png",w["deskCompact"])
    image("assets/layered/blossom-branches.png",w["blossomCompact"])
    image("exterior-atlas.png",w["exterior"]);check("city-hit.bin",w["exterior"]["hitSha256"],length=333*165)
    image("scope-atlas.png",w["telescope"]);check("scope-hit.bin",w["telescope"]["hitSha256"],length=158*203)
    image("orrery-atlas.png",w["orrery"]);check("orrery-hit.bin",w["orrery"]["hitSha256"],length=339*344)
    image("clock-face.png",w["clock"],"faceSha256")
    image("fridge-atlas.png",w["kitchenActors"]["fridge"])
    for i,v in enumerate(w["kitchenActors"]["pans"]):image(f"pan-{i}.png",v)
    for i,v in enumerate(w["stoolCompact"]):image(f"stool-{i}.png",v)
    for n,v in w["animalSprites"].items():image(n+".png",v)
    image("cat.png",w["catSprite"]);check("cat-hit.bin",w["catSprite"]["hitSha256"],length=w["catSprite"]["size"][0]*w["catSprite"]["size"][1])
    image("beanbag.png",w["beanbagSprite"]);image("coffee-table.png",w["tableSprite"])
    for n,v in w["mediaMasks"].items():mask(n+"-hit.bin",v)
    for n,v in w["mailMasks"].items():
        mask(n+"-hit.bin",v)
        if "spriteSha256" in v:check(n+".png",v["spriteSha256"])
    mask("printer-hit.bin",w["printerMask"]);mask("desk-hit.bin",w["deskAssets"]["desk-hit.bin"])
    image("journal-atlas.png",w["journalAtlas"])
    image("shelf-source.png",w["shelfAssets"]["source"]);image("shelf-atlas.png",w["shelfAssets"]["atlas"])
    for n,v in pond["images"].items():image("pond/"+n+".png",v)
    check("pond/water-hit.bin",pond["mask"]["sha256"],length=pond["mask"]["size"])
    for n,v in w["koiAtlas"].items():image("pond/"+n+".png",v)
    depth=w["depthOcclusion"];d=data["test/world-depth-alpha.bin"]
    check("world-depth-alpha.bin",depth["sha256"],length=depth["bytes"])
    cursor=0;planes=0
    for group in depth["groups"]:
        for plane in group["planes"]:
            size=plane["size"][0]*plane["size"][1]
            require(plane["offset"]==cursor and sha(d[cursor:cursor+size])==plane["alphaSha256"],f"Native depth plane mismatch {plane['id']}")
            cursor+=size;planes+=1
    require(cursor==len(d) and planes==39 and len(depth["groups"])==25,"Depth plane inventory drift")
    consumer=m["consumer"]
    for n,size in consumer["knownProviderArtDimensions"].items():require(rows[n].get("dimensions")==size,f"Provider texture dimensions changed {n}")
    for n,h in consumer["knownProviderArtHashes"].items():require(rows[n]["sha256"]==h,f"Provider source bytes changed {n}")
    effects=[];plates=[]
    for slots in w["painterBands"].values():
        for s in slots:
            if "plate"in s:plates.append(s["plate"])
            if "effect"in s:effects.append(s["effect"])
    if w["monitorMotion"]:effects.append("desk-monitors")
    require(sorted(plates)==consumer["staticPlates"] and sorted(effects)==consumer["requiredEffects"],"Native scene art/provider inventory drift")
    require(data["test/stool-0-hit.bin"]==data["test/stool-1-hit.bin"]==data["test/stool-2-hit.bin"],"Stool alias drift")
    return {"crossReferenceChecks":count,"depthPlanes":planes,"staticPlates":len(plates),"requiredEffects":len(effects),"requiredHooks":len(consumer["requiredHooks"]),"providerReadiness":consumer["providerReadiness"]}
def prepare(repo,manifest,verify_consumer=False):
    m=verify_manifest(manifest);verify_kitchen_refs(repo,m)
    if verify_consumer:verify_provider_sources(repo,m)
    assets=verify_bytes(repo,m);cross=verify_map(m,assets)
    return assets,m,cross
def materialize(repo,out,verify_consumer=False):
    repo=repo.resolve();assets,m,cross=prepare(repo,regular(repo,MANIFEST_PATH),verify_consumer)
    if out is not None:
        require(not out.exists() and not out.is_symlink(),"Fresh output directory required")
        out=out.absolute();require(out.parent.is_dir(),"Output parent must exist")
        with tempfile.TemporaryDirectory(dir=out.parent) as tmp:
            stage=Path(tmp)/"art";stage.mkdir()
            for n,b in assets.items():
                p=stage.joinpath(*safe(n).parts);p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
            actual={p.relative_to(stage).as_posix():sha(p.read_bytes()) for p in stage.rglob("*") if p.is_file()}
            expected={r["destination"]:r["sha256"] for r in m["files"]}
            require(actual==expected,"Staged frozen art inventory mismatch")
            require(not out.exists() and not out.is_symlink(),"Output appeared during build")
            stage.rename(out)
    print(json.dumps({"artPaths":len(assets),"artBytes":sum(map(len,assets.values())),"assetSetSHA256":ASSET_SET,"stageArtManifestSHA256":STAGE_ART_SET,"consumerSourcePinsVerified":verify_consumer,"artifactInputs":False,"artRegenerated":False,"combinedRuntimeQualified":False,"physicalDeviceVerified":False,"releaseQualified":False,**cross},indent=2))
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("repo",type=Path);p.add_argument("out",type=Path,nargs="?");p.add_argument("--verify-consumer",action="store_true")
    a=p.parse_args();materialize(a.repo,a.out,a.verify_consumer)
