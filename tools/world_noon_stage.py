"""Pin the frozen world input and rebuild one exact source candidate.

The generated art is an explicit immutable input, not reproducible from the
checkout alone. Do not claim a clean art bake or promote to Pages. A stage
manifest covers every runtime file; compare jobs verify the exact same bytes.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import shutil
import stat
import subprocess
import sys
import zipfile

ARTIFACT_ID = 18166530340
ZIP_SHA = "17eebda6c8a242b7e221887f37dfbf4c439cd3f676079e52858550c067b0d82f"
STAGE_SHA = "c63e81336e6a708611bdf8d7e199ad20208e1c147bd8adda768b86fb47593c65"
BASELINE_COMMIT = "c533824e2455efe73b22a85bc66a395d092281fa"
REBUILT = {"stage/test/world.js", "stage/test/index.html"}


def digest(raw: bytes) -> str:
    return hashlib.sha256(raw).hexdigest()


def require(condition, message):
    if not condition:
        raise ValueError(message)


def stage_path(name):
    p = PurePosixPath(name)
    require(
        p.as_posix() == name and name.startswith("stage/") and
        len(p.parts) >= 2 and all(s not in ("", ".", "..") for s in p.parts)
        and not any(c in name for c in (chr(92), ':', chr(10), chr(13))),
        f"invalid stage path: {name!r}",
    )
    return p


def parse_manifest(raw):
    files = {}
    for line in raw.decode("utf-8").splitlines():
        sha, separator, name = line.partition("  ")
        require(separator and re.fullmatch("[0-9a-f]{64}", sha), f"invalid hash line: {line!r}")
        stage_path(name)
        require(name not in files, f"duplicate manifest name: {name}")
        files[name] = sha
    require(files and len(files) == len({x.casefold() for x in files}), "empty or case-colliding stage")
    require(REBUILT <= files.keys(), "stage entry point missing")
    return files


def manifest_bytes(root):
    stage = root / "stage"
    require(stage.is_dir() and not stage.is_symlink(), "missing stage directory")
    lines = []
    for file in sorted(stage.rglob("*")):
        require(not file.is_symlink(), f"symlink in stage: {file}")
        if file.is_file():
            name = file.relative_to(root).as_posix()
            stage_path(name)
            lines.append(f"{digest(file.read_bytes())}  {name}\n")
    return "".join(lines).encode()


def verify_stage(root, expected=None):
    raw = (root / "stage.sha256").read_bytes()
    if expected:
        require(digest(raw) == expected, "stage manifest digest differs from frozen lock")
    declared = parse_manifest(raw)
    actual = parse_manifest(manifest_bytes(root))
    require(actual == declared, "stage file set or file contents differ from manifest")
    return declared


def unpack_frozen(archive, target, zip_sha=ZIP_SHA, stage_sha=STAGE_SHA):
    require(digest(archive.read_bytes()) == zip_sha, "unexpected upstream artifact archive digest")
    with zipfile.ZipFile(archive) as z:
        members = z.namelist()
        require(len(members) == len(set(members)), "duplicate ZIP entry")
        raw = z.read("stage.sha256")
        require(digest(raw) == stage_sha, "upstream manifest digest differs")
        files = parse_manifest(raw)
        in_stage = {n for n in members if n.startswith("stage/") and not n.endswith("/")}
        require(in_stage == files.keys(), "archive stage inventory differs from manifest")
        require(not target.exists(), f"output already exists: {target}")
        target.mkdir(parents=True)
        for name, expected in files.items():
            item = z.getinfo(name)
            require(not stat.S_ISLNK(item.external_attr >> 16), f"symlink archive member: {name}")
            data = z.read(item)
            require(digest(data) == expected, f"upstream stage content mismatch: {name}")
            file = target / stage_path(name)
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_bytes(data)
        (target / "stage.sha256").write_bytes(raw)
    verify_stage(target, stage_sha)


def build(archive, output, repo):
    original = output / "original"
    candidate = output / "candidate"
    unpack_frozen(archive, original)
    old = verify_stage(original, STAGE_SHA)
    require(len(old) == 81, f"unexpected frozen stage file count {len(old)}")
    shutil.copytree(original, candidate)
    shutil.copyfile(repo / "labs/world/index.html", candidate / "stage/test/index.html")
    subprocess.run(
        [str(repo / "node_modules/.bin/esbuild"), "labs/world/world.js",
         "--bundle", "--format=esm", "--outfile=" + str((candidate / "stage/test/world.js").resolve())],
        cwd=repo, check=True
    )
    stamp = repo / "tools/world_profile_stamp.py"
    if stamp.is_file():
        subprocess.run([sys.executable, str(stamp), str((candidate / "stage").resolve())],
                       cwd=repo, check=True)
    (candidate / "stage.sha256").write_bytes(manifest_bytes(candidate))
    new = verify_stage(candidate)
    require(new.keys() == old.keys(), "candidate changed stage file set")
    changed = {k for k in old if old[k] != new[k]}
    require(changed <= REBUILT and "stage/test/world.js" in changed,
            f"expected source rebuild; unexpected changes {sorted(changed)}")
    revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=repo, text=True).strip()
    require(not subprocess.check_output(["git", "status", "--porcelain", "--untracked-files=no"],
                                       cwd=repo, text=True).strip(), "tracked checkout is modified")
    result = dict(
        frozenArtifactId=ARTIFACT_ID,
        frozenArchiveSHA256=ZIP_SHA,
        frozenStageManifestSHA256=STAGE_SHA,
        frozenSource=BASELINE_COMMIT,
        candidateSource=revision,
        candidateStageManifestSHA256=digest((candidate / "stage.sha256").read_bytes()),
        changedRuntimeFiles=sorted(changed), stageFiles=len(new),
        physicalDeviceVerified=False, authoredArtRebaked=False,
        assetPolicy="exact frozen art; new HTML + full source bundle only",
    )
    (output / "provenance.json").write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps(result, indent=2))


def verify_pair(root, revision):
    provenance = json.loads((root / "provenance.json").read_text())
    require(provenance["candidateSource"] == revision, "candidate source identity mismatch")
    require(provenance["frozenArtifactId"] == ARTIFACT_ID, "wrong pinned asset artifact")
    require(provenance["frozenArchiveSHA256"] == ZIP_SHA, "wrong pinned artifact digest")
    old = verify_stage(root / "original", STAGE_SHA)
    new = verify_stage(root / "candidate", provenance["candidateStageManifestSHA256"])
    require(old.keys() == new.keys() and len(old) == 81, "stage inventory mismatch")
    changed = {k for k in old if old[k] != new[k]}
    require("stage/test/world.js" in changed and changed <= REBUILT, "invalid stage change set")
    require(sorted(changed) == provenance["changedRuntimeFiles"], "provenance changed files mismatch")
    print(f"Verified original and exact source candidate {revision}; {len(new)} files each")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    b = commands.add_parser("build")
    b.add_argument("archive", type=Path)
    b.add_argument("output", type=Path)
    b.add_argument("--repo", type=Path, default=Path.cwd())
    v = commands.add_parser("verify")
    v.add_argument("output", type=Path)
    v.add_argument("revision")
    args = parser.parse_args()
    if args.command == "build":
        build(args.archive, args.output, args.repo.resolve())
    else:
        verify_pair(args.output, args.revision)


if __name__ == "__main__":
    main()
