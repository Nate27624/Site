#!/usr/bin/env python3
"""Materialize an exact frozen public Pages tree locally. Never deploys."""
import argparse
import hashlib
import os
import re
import shutil
import stat
import subprocess
from pathlib import Path, PurePosixPath

SNAPSHOT = "9f3174966daa6290535dde5e74b1f6332a686b07"
ROOT_TREE = "287203e6794c5dd4e71bfcfd27b0baf4ff5c6813"
PUBLIC_TREE = "ea5f6f0aa2a7a053759968bf068792f059a5747f"
MANIFEST_BLOB = "8ae3521a21ed9679934952aece994e5e8c703e7e"
README_BLOB = "4386c7bd159221d379940d79b16a38794f20ef14"
COUNT, TOTAL = 2042, 124210693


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
    expected = manifest((root / "PUBLIC.sha256").read_bytes())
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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot", type=Path)
    parser.add_argument("stage", type=Path)
    args = parser.parse_args()
    root, stage = args.snapshot.resolve(), args.stage.absolute()
    require(root != stage.resolve() and root not in stage.resolve().parents, "Stage inside snapshot")
    expected = verify_checkout(root)
    materialize(root / "public", stage, expected, TOTAL)
    print(f"Verified {COUNT} regular public files, {TOTAL} bytes from exact snapshot {SNAPSHOT}")
    print(f"Public tree {PUBLIC_TREE}; independent staged hashes verified; no deployment")


if __name__ == "__main__":
    main()
