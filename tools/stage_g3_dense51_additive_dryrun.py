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

CANDIDATE = "cac40a1e2a5194f564fc06de884b190fa560705f"
CANDIDATE_TREE = "90281278d3ed7df543f1ae3807c943ad3a192cb9"
STAGER_BLOB = "735979996f9a92e45b9f06c48a809ebabfee6f05"
STAGE_MANIFEST = "72eb7df6af410c8d0ae01758d1627f5a6955c5c99c5cf49a848aa32f266ad318"
BUNDLE = "82c41c446aa3be6d745eef68e11eace66a00f71b52e3b2d5ef167aa2fea4fc1f"
BUNDLE_BYTES = 383690
STAGE_COUNT = 99
STAGE_BYTES = 11011562
# Internal candidate path only. No public authorization or publication.
PREFIX = "g3"
ALIAS = "<!doctype html>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>Internal native candidate</title>\n<script>\nconst target = new URL(\"./test/native-pointer-physical.html\", location.href);\ntarget.search = location.search;\ntarget.hash = location.hash;\nlocation.replace(target.href);\n</script>\n<p><a href=\"./test/native-pointer-physical.html\">Open internal native candidate</a></p>\n".encode("ascii")
ALIAS_PATH = PREFIX + "/index.html"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def verify_candidate(repo, out):
    require(git(repo, "rev-parse", "HEAD").decode().strip() == CANDIDATE, "Candidate commit changed")
    require(git(repo, "rev-parse", "HEAD^{tree}").decode().strip() == CANDIDATE_TREE, "Candidate tree changed")
    require(git(repo, "rev-parse", "HEAD:tools/stage_native_pointer_physical.py").decode().strip()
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
    require(len(expected) == STAGE_COUNT and expected["test/native-pointer-physical-entry.js"] == BUNDLE
            and "test/native-pointer-physical.html" in expected, "Wrong candidate inventory/bundle")
    stage = out / "stage"
    require((stage / "test/native-pointer-physical-entry.js").stat().st_size == BUNDLE_BYTES, "Bundle size drift")
    require(inventory(stage) == (dict(sorted(expected.items())), STAGE_BYTES), "Candidate stage bytes differ")
    p = json.loads((out / "provenance.json").read_bytes())
    require(p["sourceCommit"] == CANDIDATE and p["sourceTree"] == CANDIDATE_TREE
            and p["stagePaths"] == STAGE_COUNT and p["stageSHA256"] == STAGE_MANIFEST
            and p["bundleSHA256"] == BUNDLE and p["bundleBytes"] == BUNDLE_BYTES,
            "Candidate provenance differs")
    require(all(p[k] is False for k in ("artifactInputs", "strictRasterQualified", "fullWorld", "performanceMeasured",
                                        "physicalDeviceVerified", "releaseGatePass")),
            "Wrong candidate qualification or artifact provenance")
    require(git(repo, "rev-parse", "HEAD:labs/world/native-pointer-physical-entry.js").decode().strip() == "9d1e6ec620a0ddb9db4527733f394692468fe20c", "Reviewed normal-only entry drift")
    entry=(repo/"labs/world/native-pointer-physical-entry.js").read_text()
    require(entry.count("qp.get(")==1 and 'qp.get("profile")' in entry and "failIfMajorPerformanceCaveat:true" in entry and "denseImmutableAtlas:true" in entry and "denseImmutableBlossom:true" in entry and "includeOrdinaryWorldPointer:true" in entry, "Strict normal default/profile changed")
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
    report = {"scope": "INTERNAL ephemeral prospective g3 only; not a deployment or user-ready release",
              "snapshotCommit": SNAPSHOT, "snapshotPublicTree": PUBLIC_TREE,
              "candidateCommit": CANDIDATE, "candidateTree": CANDIDATE_TREE,
              "candidateManifestSHA256": STAGE_MANIFEST, "entrySHA256": BUNDLE,
              "existingPaths": len(before), "existingBytes": TOTAL,
              "addedPaths": len(delta), "addedBytes": STAGE_BYTES + len(ALIAS),
              "totalPaths": len(after), "totalBytes": size,
              "allOldPathsByteIdentical": True, "allNewPathsVerified": True,
              "candidateRoute": "g3/",
              "candidateEntry": "g3/test/native-pointer-physical.html",
              "aliasSHA256": sha(ALIAS), "aliasBytes": len(ALIAS), "packagePaths": STAGE_COUNT, "packageBytes": STAGE_BYTES,
              "candidateCheckoutOnly": True, "historicalActionsDownloads": False,
              "deployed": False, "publicationAuthorized": False,
              "physicalDeviceVerified": False, "releaseGatePass": False}
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
