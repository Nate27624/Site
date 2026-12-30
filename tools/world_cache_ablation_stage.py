"""Experimental cache admission staging using the exact user-tested d932 art/runtime."""
from __future__ import annotations
import argparse
import json
from pathlib import Path
import shutil
import stat
import subprocess
import sys
import zipfile
from world_noon_stage import digest, require, parse_manifest, verify_stage, stage_path, manifest_bytes, REBUILT

ARTIFACT_ID = 18246691715
ZIP_SHA = "8072d5fec4f932201669def570fe163559a3563a5a81ec6aedc86b145ee4f4fb"
STAGE_SHA = "9d1992037df1aa4b150070a6bd24b7730dbadd05d2af67c2f91890ffd1c6bb30"
BASELINE_COMMIT = "d932c4cc642312e5a604c6e1f463d2f0aed35cab"

def unpack_user_baseline(archive, target):
    require(digest(archive.read_bytes()) == ZIP_SHA, "unexpected exact noon artifact digest")
    with zipfile.ZipFile(archive) as z:
        members = z.namelist()
        require(len(members) == len(set(members)), "duplicate ZIP entry")
        p = json.loads(z.read("provenance.json"))
        require(p["candidateSource"] == BASELINE_COMMIT and p["candidateStageManifestSHA256"] == STAGE_SHA,
                "unexpected baseline source/manifest provenance")
        raw = z.read("candidate/stage.sha256")
        require(digest(raw) == STAGE_SHA, "unexpected candidate stage manifest")
        files = parse_manifest(raw)
        require(len(files) == 81, "unexpected frozen file count")
        inventory = {n.removeprefix("candidate/") for n in members if n.startswith("candidate/stage/") and not n.endswith("/")}
        require(inventory == files.keys(), "candidate stage inventory differs from manifest")
        require(not target.exists(), "output already exists")
        target.mkdir(parents=True)
        for name, expected in files.items():
            item = z.getinfo("candidate/" + name)
            require(not stat.S_ISLNK(item.external_attr >> 16), "symlink archive member")
            contents = z.read(item)
            require(digest(contents) == expected, f"unexpected bytes: {name}")
            file = target / stage_path(name)
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_bytes(contents)
        (target / "stage.sha256").write_bytes(raw)
    verify_stage(target, STAGE_SHA)

def verify_pair(root, revision):
    p = json.loads((root / "provenance.json").read_text())
    require(p["candidateSource"] == revision and p["baselineSource"] == BASELINE_COMMIT,
            "candidate or baseline identity mismatch")
    require(p["frozenArtifactId"] == ARTIFACT_ID and p["archiveSHA"] == ZIP_SHA and
            p["baselineStageManifestSHA256"] == STAGE_SHA, "wrong pinned artifact")
    old = verify_stage(root / "original", STAGE_SHA)
    new = verify_stage(root / "candidate", p["candidateStageManifestSHA256"])
    require(old.keys() == new.keys() and len(old) == 81, "stage inventory mismatch")
    changed = {k for k in old if old[k] != new[k]}
    require("stage/test/world.js" in changed and changed <= REBUILT, "invalid change set")
    require(sorted(changed) == p["changedRuntimeFiles"], "provenance changed files mismatch")
    print(f"Verified exact user baseline and candidate {revision}: {sorted(changed)}")

def build(archive, output, repo):
    a, b = output / "original", output / "candidate"
    unpack_user_baseline(archive, a)
    old = verify_stage(a, STAGE_SHA)
    shutil.copytree(a, b)
    shutil.copyfile(repo / "labs/world/index.html", b / "stage/test/index.html")
    subprocess.run([str(repo / "node_modules/.bin/esbuild"), "labs/world/world.js", "--bundle", "--format=esm",
                    "--outfile=" + str((b / "stage/test/world.js").resolve())], cwd=repo, check=True)
    subprocess.run([sys.executable, str(repo / "tools/world_profile_stamp.py"), str((b / "stage").resolve())], cwd=repo, check=True)
    (b / "stage.sha256").write_bytes(manifest_bytes(b))
    new = verify_stage(b)
    require(new.keys() == old.keys(), "candidate changed asset inventory")
    changed = sorted(k for k in old if old[k] != new[k])
    require(set(changed) <= REBUILT and "stage/test/world.js" in changed, "non-runtime asset modified")
    rev = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=repo, text=True).strip()
    require(not subprocess.check_output(["git", "status", "--porcelain", "--untracked-files=no"], cwd=repo, text=True).strip(),
            "tracked checkout modified")
    report = dict(frozenArtifactId=ARTIFACT_ID, archiveSHA=ZIP_SHA, baselineSource=BASELINE_COMMIT,
                  baselineStageManifestSHA256=STAGE_SHA, candidateSource=rev,
                  candidateStageManifestSHA256=digest((b / "stage.sha256").read_bytes()),
                  changedRuntimeFiles=changed, authoredArtRebaked=False, physicalDeviceVerified=False,
                  treatment="experimental per-entry viewport cache limit 1,200,000 pixels; no deferred build")
    (output / "provenance.json").write_text(json.dumps(report, indent=2) + "\n")
    verify_pair(output, rev)

def main():
    p = argparse.ArgumentParser(description=__doc__)
    sp = p.add_subparsers(dest="command", required=True)
    b = sp.add_parser("build")
    b.add_argument("archive", type=Path); b.add_argument("output", type=Path)
    v = sp.add_parser("verify")
    v.add_argument("output", type=Path); v.add_argument("revision")
    args = p.parse_args()
    if args.command == "build":
        build(args.archive, args.output, Path.cwd())
    else:
        verify_pair(args.output, args.revision)

if __name__ == "__main__":
    main()
