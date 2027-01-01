#!/usr/bin/env python3
"""Exact g5 additive dry run only. No archive downloads, no deployment or readiness claim."""
import argparse
import hashlib
import json
from pathlib import Path

from materialize_frozen_pages import (
    SNAPSHOT, PUBLIC_TREE, TOTAL, git, inventory, materialize,
    require, safe, verify_additive, verify_checkout,
)

CANDIDATE = "7fa43a2ebb6924b3ff357df92d234a3cacb09049"
CANDIDATE_TREE = "13f1a77ad88bbe591b5323461d1ed738129c347a"
STAGER_BLOB = "040dd6b046a73f8489c6989aef79338f6882766d"
STAGE_MANIFEST = "52c9a6bce72cf4c9ef198982fc6299c00e35db4a491b125f9369e7f17863e0c1"
BUNDLE = "693b17d9fd315fc0e95344c560f5ea098c3c6ba1d1e313a5b125bcadd1bc6c45"
BUNDLE_BYTES = 464134
STAGE_COUNT = 99
STAGE_BYTES = 11092169
# Internal candidate path only. No public authorization or publication.
PREFIX = "g5"
ALIAS = "<!doctype html>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>Internal native candidate</title>\n<script>\nconst target = new URL(\"./test/native-stroke-batch-physical.html\", location.href);\ntarget.search = location.search;\ntarget.hash = location.hash;\nlocation.replace(target.href);\n</script>\n<p><a href=\"./test/native-stroke-batch-physical.html\">Open internal native candidate</a></p>\n".encode("ascii")
ALIAS_PATH = PREFIX + "/index.html"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def verify_candidate(repo, out):
    require(git(repo, "rev-parse", "HEAD").decode().strip() == CANDIDATE, "Candidate commit changed")
    require(git(repo, "rev-parse", "HEAD^{tree}").decode().strip() == CANDIDATE_TREE, "Candidate tree changed")
    require(git(repo, "rev-parse", "HEAD:tools/stage_native_stroke_batch_physical.py").decode().strip()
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
    require(len(expected) == STAGE_COUNT and expected["test/native-stroke-batch-physical-entry.js"] == BUNDLE
            and "test/native-stroke-batch-physical.html" in expected, "Wrong candidate inventory/bundle")
    stage = out / "stage"
    require((stage / "test/native-stroke-batch-physical-entry.js").stat().st_size == BUNDLE_BYTES, "Bundle size drift")
    require(inventory(stage) == (dict(sorted(expected.items())), STAGE_BYTES), "Candidate stage bytes differ")
    p = json.loads((out / "provenance.json").read_bytes())
    require(p["sourceCommit"] == CANDIDATE and p["sourceTree"] == CANDIDATE_TREE
            and p["stagePaths"] == STAGE_COUNT and p["stageSHA256"] == STAGE_MANIFEST
            and p["bundleSHA256"] == BUNDLE and p["bundleBytes"] == BUNDLE_BYTES,
            "Candidate provenance differs")
    require(all(p[k] is False for k in ("artifactInputs", "strictRasterQualified", "fullWorld", "performanceMeasured",
                                        "physicalDeviceVerified", "releaseGatePass")),
            "Wrong candidate qualification or artifact provenance")
    require(git(repo, "rev-parse", "HEAD:labs/world/native-stroke-batch-physical-entry.js").decode().strip() == "2d4f3c0c47d95947c20be0d658a609700815c381", "Reviewed normal-only entry drift")
    entry=(repo/"labs/world/native-stroke-batch-physical-entry.js").read_text()
    require(entry.count("qp.get(")==1 and 'qp.get("profile")' in entry and "failIfMajorPerformanceCaveat:true" in entry and "denseImmutableAtlas:true" in entry and "denseImmutableBlossom:true" in entry and "includeOrdinaryWorldPointer:true" in entry and "batchedNativeStrokes:true" in entry and "a.uploads!==55" in entry and "a.allocatedPixels!==17777160" in entry and "a.strokeBatch.bufferBytes!==13312" in entry and "includeTypedWii:true" in entry and "includePersistentScreens:true" in entry and "includeMonitorRaster:true" in entry and "typedGestureProvider" in entry and "strict monitor contextual visual sampling remains held" in entry, "Strict normal default/profile changed")
    require(not any(k in entry for k in ("softwareCorrectness","atlasAB","denseLifecycle","readPixels","__MULTI","debugTrace","decodeStrategy","manualTime")), "Forbidden bypass or fixture path")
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
    require(ALIAS_PATH not in delta, "Alias overlaps exact 99-file package")
    delta[ALIAS_PATH] = sha(ALIAS)
    require(not (set(before) & set(delta)), "Old file collision")
    planned = {**before, **delta}
    require(verify_additive(before, planned, PREFIX) == set(delta), "Wrong prospective append")
    materialize(a.snapshot / "public", a.output, before, TOTAL)
    materialize(a.candidate_out / "stage", a.output / PREFIX, candidate, STAGE_BYTES)
    # Exact deterministic same-origin alias. Preserve the 99 reviewed files.
    alias = a.output / ALIAS_PATH
    require(not alias.exists() and not alias.is_symlink(), "Alias already present")
    alias.write_bytes(ALIAS)
    require(sha(alias.read_bytes()) == delta[ALIAS_PATH], "Alias bytes differ")
    after, size = inventory(a.output)
    require(after == dict(sorted(planned.items())) and size == TOTAL + STAGE_BYTES + len(ALIAS), "Combined inventory mismatch")
    require(verify_additive(before, after, PREFIX) == set(delta), "Old path/byte drift")
    require(len(after) == 2142 and len(delta) == 100 and len(before) == 2042, "Unexpected total counts")
    report = {"scope": "INTERNAL ephemeral prospective g5 only; not a deployment or user-ready release",
              "snapshotCommit": SNAPSHOT, "snapshotPublicTree": PUBLIC_TREE,
              "candidateCommit": CANDIDATE, "candidateTree": CANDIDATE_TREE,
              "candidateManifestSHA256": STAGE_MANIFEST, "entrySHA256": BUNDLE,
              "existingPaths": len(before), "existingBytes": TOTAL,
              "addedPaths": len(delta), "addedBytes": STAGE_BYTES + len(ALIAS),
              "totalPaths": len(after), "totalBytes": size,
              "allOldPathsByteIdentical": True, "allNewPathsVerified": True,
              "candidateRoute": "g5/",
              "candidateEntry": "g5/test/native-stroke-batch-physical.html",
              "aliasSHA256": sha(ALIAS), "aliasBytes": len(ALIAS), "packagePaths": STAGE_COUNT, "packageBytes": STAGE_BYTES,
              "candidateCheckoutOnly": True, "historicalActionsDownloads": False,
              "deployed": False, "publicationAuthorized": False,
              "physicalDeviceVerified": False, "releaseGatePass": False}
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
