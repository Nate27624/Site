#!/usr/bin/env python3
"""Exact g3 additive dry run only. No archive downloads, no deployment or readiness claim."""
import argparse
import hashlib
import json
from pathlib import Path

from materialize_frozen_pages import (
    SNAPSHOT, PUBLIC_TREE, TOTAL, git, inventory, materialize,
    require, safe, verify_additive, verify_checkout,
)

CANDIDATE = "23d9f013b8b1c268d8999ba4f9c688771446285b"
CANDIDATE_TREE = "b65d57f9e2aa42833989e91e394ba430cb207d3a"
STAGER_BLOB = "719d3eaf072bca34ae0fc72b8cf50e1fb64467be"
STAGE_MANIFEST = "88c590f55d9677f6657a61c588047110a726e0f82412b883156e5cee8d4ac467"
BUNDLE = "0ea2f06b14556a4f5c3b2d837697f58e84d6c92df532fcf5a376184a4ce2b9a7"
BUNDLE_BYTES = 276215
STAGE_COUNT = 99
STAGE_BYTES = 10904297
# Internal candidate path only. No public authorization or publication.
PREFIX = "g3"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def verify_candidate(repo, out):
    require(git(repo, "rev-parse", "HEAD").decode().strip() == CANDIDATE, "Candidate commit changed")
    require(git(repo, "rev-parse", "HEAD^{tree}").decode().strip() == CANDIDATE_TREE, "Candidate tree changed")
    require(git(repo, "rev-parse", "HEAD:tools/stage_native_scoped_preview.py").decode().strip()
            == STAGER_BLOB, "Wrong reviewed stager")
    require(not git(repo, "status", "--porcelain", "--untracked-files=all"), "Candidate source modified")
    raw = (out / "stage.sha256").read_bytes()
    require(sha(raw) == STAGE_MANIFEST, "Candidate manifest differs from reviewed stage")
    expected, folded = {}, set()
    for line in raw.decode("utf-8", errors="strict").splitlines():
        digest, name = line.split("  ", 1)
        require(len(digest) == 64 and all(c in "0123456789abcdef" for c in digest)
                and name.startswith("stage/"), "Malformed candidate manifest row")
        name = name.removeprefix("stage/")
        safe(name)
        require(name.casefold() not in folded, "Candidate duplicate/case collision")
        expected[name] = digest
        folded.add(name.casefold())
    require(len(expected) == STAGE_COUNT and expected["entry.js"] == BUNDLE
            and "index.html" in expected, "Wrong candidate inventory/bundle")
    stage = out / "stage"
    require((stage / "entry.js").stat().st_size == BUNDLE_BYTES, "Bundle size drift")
    require(inventory(stage) == (dict(sorted(expected.items())), STAGE_BYTES), "Candidate stage bytes differ")
    p = json.loads((out / "provenance.json").read_bytes())
    require(p["sourceCommit"] == CANDIDATE and p["sourceTree"] == CANDIDATE_TREE
            and p["stagePaths"] == STAGE_COUNT and p["stageSHA256"] == STAGE_MANIFEST
            and p["bundleSHA256"] == BUNDLE and p["bundleBytes"] == BUNDLE_BYTES,
            "Candidate provenance differs")
    require(all(p[k] is False for k in ("artifactInputs", "softwareBypass", "diagnosticOracle",
                                        "publicationAuthorized", "fullWorld", "performanceMeasured",
                                        "physicalDeviceVerified", "releaseGatePass")),
            "Wrong candidate qualification or artifact provenance")
    require(p["eagerDefault"] is True and p["profileOptional"] is True, "Normal default/profile changed")
    return expected


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("snapshot", type=Path)
    p.add_argument("candidate_repo", type=Path)
    p.add_argument("candidate_out", type=Path)
    p.add_argument("output", type=Path)
    a = p.parse_args()
    roots = [v.resolve() for v in (a.snapshot, a.candidate_repo, a.candidate_out, a.output)]
    require(len(set(roots)) == 4 and not any(roots[i] in roots[j].parents or roots[j] in roots[i].parents
            for i in range(4) for j in range(i + 1, 4)), "Source/stage directory overlap")
    before = verify_checkout(a.snapshot)
    candidate = verify_candidate(a.candidate_repo, a.candidate_out)
    delta = {PREFIX + "/" + name: digest for name, digest in candidate.items()}
    require(not (set(before) & set(delta)), "Old file collision")
    planned = {**before, **delta}
    require(verify_additive(before, planned, PREFIX) == set(delta), "Wrong prospective append")
    materialize(a.snapshot / "public", a.output, before, TOTAL)
    materialize(a.candidate_out / "stage", a.output / PREFIX, candidate, STAGE_BYTES)
    after, size = inventory(a.output)
    require(after == dict(sorted(planned.items())) and size == TOTAL + STAGE_BYTES, "Combined inventory mismatch")
    require(verify_additive(before, after, PREFIX) == set(delta), "Old path/byte drift")
    require(len(after) == 2141 and len(delta) == 99 and len(before) == 2042, "Unexpected total counts")
    report = {"scope": "INTERNAL ephemeral prospective g3 only; not a deployment or user-ready release",
              "snapshotCommit": SNAPSHOT, "snapshotPublicTree": PUBLIC_TREE,
              "candidateCommit": CANDIDATE, "candidateTree": CANDIDATE_TREE,
              "candidateManifestSHA256": STAGE_MANIFEST, "entrySHA256": BUNDLE,
              "existingPaths": len(before), "existingBytes": TOTAL,
              "addedPaths": len(delta), "addedBytes": STAGE_BYTES,
              "totalPaths": len(after), "totalBytes": size,
              "allOldPathsByteIdentical": True, "allNewPathsVerified": True,
              "candidateCheckoutOnly": True, "historicalActionsDownloads": False,
              "deployed": False, "publicationAuthorized": False,
              "physicalDeviceVerified": False, "releaseGatePass": False}
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
