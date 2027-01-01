#!/usr/bin/env python3
"""Exact no-deploy prospective g6 dry-run from frozen 2142 and reviewed normal-only package."""
import argparse
import hashlib
import json
import os
import re
import shutil
import stat
import subprocess
from pathlib import Path, PurePosixPath

SNAPSHOT = "947f00598eedf1cfc33cb8e3f32f1b75371b4bcc"
ROOT_TREE = "bfa757a1d1cf2743f64d569837a76ced4d3d497c"
PUBLIC_TREE = "3ba44b329af95615841174ffe87146b8b110134f"
MANIFEST_BLOB = "9e30a30579c6147d8271b1e4cfd4e4bb3225cdaf"
README_BLOB = "58a22fcd2ff2a3269e9732b5f55e4696655ab144"
COUNT, TOTAL = 2142, 135303298


def require(ok, msg):
    if not ok:
        raise ValueError(msg)


def git(root, *args):
    return subprocess.check_output(["git", "-C", str(root), *args])


def safe(name):
    p = PurePosixPath(name)
    require(p.parts and p.as_posix() == name and not p.is_absolute()
            and chr(92) not in name and all(x not in ("", ".", "..") for x in p.parts)
            and all(ord(c) >= 32 and ord(c) != 127 for c in name)
            and not any(x.casefold() in {".git", ".github", ".env"} for x in p.parts),
            f"Unsafe public path: {name!r}")
    return p


def manifest(raw):
    text = raw.decode("utf-8", errors="strict")
    require(text.endswith("\n"), "Missing final newline")
    out, folded = {}, set()
    for line in text.splitlines():
        require(line[64:73] == "  public/" and re.fullmatch("[0-9a-f]{64}", line[:64]),
                "Malformed manifest line")
        name = line[73:]
        safe(name)
        require(name.casefold() not in folded, f"Duplicate/case collision: {name}")
        out[name] = line[:64]
        folded.add(name.casefold())
    require(list(out) == sorted(out), "Manifest not sorted")
    return out


def inventory(root):
    require(root.is_dir() and not root.is_symlink(), "Not a regular directory")
    rows, folded = {}, set()
    total = 0
    for directory, dirs, files in os.walk(root, followlinks=False):
        parent = Path(directory)
        for sub in dirs:
            p = parent / sub
            require(stat.S_ISDIR(p.lstat().st_mode), f"Nonregular directory: {p}")
            safe(p.relative_to(root).as_posix())
        for name in files:
            p = parent / name
            rel = p.relative_to(root).as_posix()
            safe(rel)
            require(rel.casefold() not in folded, f"Case collision: {rel}")
            info = p.lstat()
            require(stat.S_ISREG(info.st_mode) and stat.S_IMODE(info.st_mode) == 0o644
                    and info.st_nlink == 1, f"Nonregular/wrong mode/hardlink: {rel}")
            h = hashlib.sha256()
            with p.open("rb") as f:
                for chunk in iter(lambda: f.read(1024 * 1024), b""):
                    h.update(chunk)
                    total += len(chunk)
            rows[rel] = h.hexdigest()
            folded.add(rel.casefold())
    return dict(sorted(rows.items())), total


def verify_checkout(root):
    for rev, expected in (("HEAD", SNAPSHOT), ("HEAD^{tree}", ROOT_TREE),
                          ("HEAD:public", PUBLIC_TREE), ("HEAD:PUBLIC.sha256", MANIFEST_BLOB),
                          ("HEAD:SNAPSHOT.md", README_BLOB)):
        require(git(root, "rev-parse", rev).decode().strip() == expected, f"Wrong snapshot pin: {rev}")
    require(not git(root, "status", "--porcelain", "--untracked-files=all"), "Snapshot modified")
    entries = {}
    for row in git(root, "ls-tree", "-rz", "HEAD").split(bytes([0])):
        if not row:
            continue
        meta, path = row.split(bytes([9]), 1)
        name = path.decode("utf-8", errors="strict")
        mode, kind, blob = meta.decode("ascii").split()
        require(mode == "100644" and kind == "blob" and name not in entries, f"Nonregular Git entry: {name}")
        entries[name] = blob
    for name, expected in (("PUBLIC.sha256", MANIFEST_BLOB), ("SNAPSHOT.md", README_BLOB)):
        f = root / name
        require(stat.S_ISREG(f.lstat().st_mode) and not f.is_symlink(), "Invalid metadata")
        require(git(root, "hash-object", "--", str(f.resolve())).decode().strip() == expected,
                f"Metadata changed: {name}")
    raw = (root / "PUBLIC.sha256").read_bytes()
    require(hashlib.sha256(raw).hexdigest() == "16d26e651799c6161d3db1668d4454579da2a209617a77d09c19056d9b178f60", "Frozen manifest SHA256 drift")
    expected = manifest(raw)
    require(len(expected) == COUNT and set(entries) == {"PUBLIC.sha256", "SNAPSHOT.md"}
            | {"public/" + n for n in expected}, "Git/manifest inventory mismatch")
    require(inventory(root / "public") == (expected, TOTAL), "Source content/size mismatch")
    return expected


def materialize(public, stage, expected, total):
    require(not stage.exists() and not stage.is_symlink(), "Stage must be fresh")
    require(public.resolve() not in stage.resolve().parents and stage.resolve() not in public.resolve().parents,
            "Source/stage overlap")
    require(inventory(public) == (expected, total), "Source changed before copy")
    stage.mkdir(parents=True, exist_ok=False)
    for name in expected:
        dest = stage.joinpath(*safe(name).parts)
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(public / name, dest, follow_symlinks=False)
        dest.chmod(0o644)
    require(inventory(stage) == (expected, total), "Independent stage verification failed")
    return expected


def verify_additive(before, after, prefix):
    prefix = safe(prefix).as_posix()
    require(all(name in after and after[name] == digest for name, digest in before.items()),
            "Old public bytes changed/removed")
    require(len({name.casefold() for name in after}) == len(after), "Case collision")
    added = set(after) - set(before)
    require(added and all(safe(n) and n.startswith(prefix + "/") for n in added),
            "Addition outside authorized preview subtree")
    require(not any(n.casefold() == prefix.casefold() or n.casefold().startswith(prefix.casefold() + "/")
                    or prefix.casefold().startswith(n.casefold() + "/") for n in before),
            "Preview subtree collision")
    return added



CANDIDATE = "150b7f1cb3d68cb29a4930c6e39d352bfb4b5d34"
CANDIDATE_TREE = "ff42ba93b8b61eda32168ab0d082c7e2c5fc54e0"
STAGER_BLOB = "be06a57195b7db5897e9fef488af816f964dea3b"
ENTRY_BLOB = "8ff71dafa1565b0a87a932d4b72618ee06c62795"
STAGE_SHA = "e97d5031dc623d53c6c9de738cf1aa10dccc6843454da10b1e7d4af093001f7f"
BUNDLE = "ac23da8f8870ec60da8e682e028e5b836228d70dcad2459221fb04c4e6158923"
HTML = "a3ce349310337270473167c7f1c937b2e419dbf4b33147052637b2d7ed7269cd"
SIDECAR = "4aa0955c27a62cfa57c84e757817df393da9989c73270ac3c7003ac070d2dc7a"
ARTIFACT = "8b0e107d3756c1d3738fbb005213ade79eb79b28c90eb04af11def7aeb403c08"
STAGE_COUNT, STAGE_BYTES = 100, 11820251
PREFIX = "g6"
ENTRY_PATH = "test/native-packed-sky-normal-entry.js"
HTML_PATH = "test/native-packed-sky-normal.html"
SIDECAR_PATH = "test/private/packed-yuv-sky-rowdelta.zlib"
ALIAS_PATH = PREFIX + "/index.html"
ALIAS = b"""<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Internal native candidate</title>
<script>
const target = new URL("./test/native-packed-sky-normal.html", location.href);
target.search = location.search;
target.hash = location.hash;
location.replace(target.href);
</script>
<p><a href="./test/native-packed-sky-normal.html">Open native candidate</a></p>
"""


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def verify_candidate(repo, out):
    for loc, expected in (("HEAD", CANDIDATE), ("HEAD^{tree}", CANDIDATE_TREE),
        ("HEAD:tools/stage_native_packed_sky_normal.py", STAGER_BLOB),
        ("HEAD:labs/world/native-packed-sky-normal-entry.js", ENTRY_BLOB)):
        require(git(repo, "rev-parse", loc).decode().strip() == expected, "Wrong candidate pin " + loc)
    require(not git(repo, "status", "--porcelain", "--untracked-files=all"), "Candidate source modified")
    raw = (out / "stage.sha256").read_bytes()
    require(sha(raw) == STAGE_SHA and raw.endswith(b"\n"), "Candidate stage manifest drift")
    expected, folded = {}, set()
    for line in raw.decode("utf-8", errors="strict").splitlines():
        require(line[64:72] == "  stage/" and re.fullmatch("[0-9a-f]{64}", line[:64]),
                "Malformed stage row")
        name = line[72:]
        safe(name)
        require(name.casefold() not in folded, "Candidate duplicate/case collision")
        expected[name] = line[:64]
        folded.add(name.casefold())
    require(len(expected) == STAGE_COUNT and expected[ENTRY_PATH] == BUNDLE
            and expected[HTML_PATH] == HTML and expected[SIDECAR_PATH] == SIDECAR,
            "Wrong candidate bundle/HTML/sidecar inventory")
    stage = out / "stage"
    require((stage / ENTRY_PATH).stat().st_size == 596673
            and (stage / SIDECAR_PATH).stat().st_size == 595474,
            "Exact entry/sidecar size drift")
    require(inventory(stage) == (dict(sorted(expected.items())), STAGE_BYTES), "Candidate stage bytes differ")
    provenance = json.loads((out / "provenance.json").read_bytes())
    require(all(provenance[k] == v for k,v in {
        "sourceCommit": CANDIDATE, "sourceTree": CANDIDATE_TREE, "stagePaths": STAGE_COUNT,
        "stageSHA256": STAGE_SHA, "bundleSHA256": BUNDLE, "bundleBytes": 596673,
        "normalHardwareOnly": True, "onlyEntryFlag": "profile=1",
        "packedSkySidecarSHA256": SIDECAR, "packedSkySidecarBytes": 595474,
        "packedSkyRawBytes": 4064256, "fixtureRetryOf": "e53fa87d26c8940536caffa7ddf102ac0c9f9e9b",
    }.items()), "Candidate provenance drift")
    require(all(provenance[k] is False for k in ("artifactInputs","strictRasterQualified",
        "fullWorld","performanceMeasured","physicalDeviceVerified","releaseGatePass")), "Unexpected stage qualification")
    entry = (repo / "labs/world/native-packed-sky-normal-entry.js").read_text()
    require(entry.count("qp.get(") == 1 and 'qp.get("profile")' in entry
        and "failIfMajorPerformanceCaveat:true" in entry and "privatePackedSkyRuntime:true" in entry
        and "privateMountedHost:true" in entry and "eventProfile:profileEnabled" in entry,
        "Strict hardware-only route changed")
    require(not any(k in entry for k in ("softwareCorrectness","diagnostic","__PRIVATE_DIAG","__MULTI",
        "debugTrace","debugInputQueue","readPixels","Date.now=","requestAnimationFrame","heldDiagnosticRaf")),
        "Forbidden software/fixture entry path")
    return expected


def main():
    p = argparse.ArgumentParser(description=__doc__)
    for name in ("snapshot","candidate_repo","candidate_out","output"):
        p.add_argument(name,type=Path)
    a = p.parse_args()
    roots=[v.resolve() for v in (a.snapshot,a.candidate_repo,a.candidate_out,a.output)]
    require(len(set(roots)) == 4 and not any(roots[i] in roots[j].parents or roots[j] in roots[i].parents
            for i in range(4) for j in range(i+1,4)), "Source/stage overlap")
    before = verify_checkout(a.snapshot)
    candidate = verify_candidate(a.candidate_repo,a.candidate_out)
    delta={PREFIX+"/"+name:digest for name,digest in candidate.items()}
    require(ALIAS_PATH not in delta, "Alias overlaps exact package")
    delta[ALIAS_PATH]=sha(ALIAS)
    require(not set(before)&set(delta), "Old path collision")
    planned={**before,**delta}
    require(verify_additive(before,planned,PREFIX)==set(delta),"Wrong prospective append")
    materialize(a.snapshot/"public",a.output,before,TOTAL)
    materialize(a.candidate_out/"stage",a.output/PREFIX,candidate,STAGE_BYTES)
    alias=a.output/ALIAS_PATH
    require(not alias.exists() and not alias.is_symlink(),"Alias already present")
    alias.write_bytes(ALIAS)
    alias.chmod(0o644)
    require(sha(alias.read_bytes())==delta[ALIAS_PATH],"Alias bytes differ")
    after,size=inventory(a.output)
    require(after==dict(sorted(planned.items())) and size==TOTAL+STAGE_BYTES+len(ALIAS),"Combined inventory drift")
    require(verify_additive(before,after,PREFIX)==set(delta),"Old content drift")
    require(len(before)==2142 and len(delta)==101 and len(after)==2243,"Unexpected total counts")
    print(json.dumps({"scope":"INTERNAL prospective g6 only; no publication",
        "snapshotCommit":SNAPSHOT,"snapshotPublicTree":PUBLIC_TREE,"existingPaths":len(before),
        "existingBytes":TOTAL,"addedPaths":len(delta),"totalPaths":len(after),"totalBytes":size,
        "allOldPathsByteIdentical":True,"allNewPathsVerified":True,
        "candidateCommit":CANDIDATE,"candidateTree":CANDIDATE_TREE,"packagePaths":len(candidate),
        "packageBytes":STAGE_BYTES,"candidateManifestSHA256":STAGE_SHA,"bundleSHA256":BUNDLE,
        "htmlSHA256":HTML,"sidecarSHA256":SIDECAR,"aliasSHA256":sha(ALIAS),"aliasBytes":len(ALIAS),
        "candidateEntry":PREFIX+"/"+HTML_PATH, "historicalPackageArtifactID":18386747230,
        "historicalPackageArtifactSHA256":ARTIFACT,"candidateCheckoutOnly":True,
        "historicalActionsDownloads":False,"deployed":False,"publicationAuthorized":False,
        "physicalDeviceVerified":False,"releaseGatePass":False},indent=2))


if __name__=="__main__":
    main()
