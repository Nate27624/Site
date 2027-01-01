#!/usr/bin/env python3
"""No-deploy release preservation proof for an exact frozen public snapshot."""
from pathlib import Path
import argparse, hashlib, json, shutil, tempfile
from audit_realm_release_architecture import need, load, files, safe, sha, current_public, verify_head

def digest_tree(root):
    return {p:sha((root/safe(p)).read_bytes()) for p in files(root)}

def root_diff(previous, owned, proposed):
    # Missing root-owned files are not silently retired, and an added root path
    # cannot claim bytes already allocated to a separately deployed preview.
    need(owned <= set(proposed), "explicit reviewed removal required")
    need(not ((set(proposed)-owned)&set(previous)), "existing non-root ownership collision")
    return {p:{"before":previous.get(p),"after":proposed[p]} for p in proposed if previous.get(p)!=proposed[p]}

def plan(previous, owned, proposed, reviewed):
    need(owned<=set(previous), "unknown root ownership")
    changes=root_diff(previous,owned,proposed)
    need(changes==reviewed, "unreviewed root diff")
    result=dict(previous);result.update(proposed)
    need(set(previous)<=set(result), "silent removal")
    need(all(result[p]==previous[p] for p in set(previous)-owned), "unrelated published bytes changed")
    return result,changes

def reject(fn):
    try: fn()
    except ValueError: return True
    return False

def main():
    ap=argparse.ArgumentParser()
    for n in ("lock","production","production_stage","frozen","out"): ap.add_argument(n,type=Path)
    a=ap.parse_args(); cfg=load(a.lock)
    verify_head(a.production,cfg["production"]["mainCommit"])
    public,public_bytes,_=current_public(a.frozen,cfg["publishedSnapshot"])
    root=digest_tree(a.production_stage);owned=set(root)
    need(len(owned)==335 and all(public.get(p)==h for p,h in root.items()),"exact previous root ownership differs")
    omitted=set(public)-owned;need(len(omitted)==1807,"unexpected unrelated release inventory")
    # An ordinary legacy build is not a valid complete release artifact.
    need(reject(lambda: need(set(public)<=set(root),"ordinary root-only deploy silently removes public paths")),"root-only guard failed")
    merged,changes=plan(public,owned,root,{})
    need(merged==public and not changes,"identical root replay should preserve exact frozen bytes")
    sample=sorted(owned)[0]; other=sorted(omitted)[0]; altered=dict(root);altered[sample]=sha(b"synthetic reviewed root patch")
    need(reject(lambda:plan(public,owned,altered,{})),"unreviewed root change passed")
    touched,_=plan(public,owned,altered,{sample:{"before":public[sample],"after":altered[sample]}})
    need(touched[sample]==altered[sample] and all(touched[p]==public[p] for p in omitted),"reviewed root change affected unrelated path")
    deleted=dict(root);del deleted[sample]
    need(reject(lambda:plan(public,owned,deleted,{})),"implicit removal passed")
    collision=dict(root);collision[other]=sha(b"synthetic collision")
    need(reject(lambda:plan(public,owned,collision,{other:{"before":public[other],"after":collision[other]}})),"non-root ownership collision passed")
    # Materialize only in a disposable local directory; no Pages/API/write access.
    with tempfile.TemporaryDirectory(prefix="realm-preservation-") as td:
        target=Path(td)/"candidate"
        shutil.copytree(a.frozen/"public",target)
        for p in root:
            destination=target/safe(p)
            destination.parent.mkdir(parents=True,exist_ok=True)
            shutil.copyfile(a.production_stage/safe(p),destination)
        actual=digest_tree(target)
        need(actual==merged,"materialized overlay hash drift")
        total=sum((target/safe(p)).stat().st_size for p in actual)
        need(total==public_bytes,"materialized overlay byte count")
    result={"schema":"realm-root-preservation-guard-v1","mode":"read-only dry-run","deployment":False,"authorization":False,
      "rootOwned":len(owned),"frozen":len(public),"unrelatedPreserved":len(omitted),"ordinaryRootOnlyRejected":True,
      "materializedOverlayExact":True,"overlayPaths":len(merged),"overlayBytes":public_bytes,
      "unreviewedRootChangeRejected":True,"reviewedSyntheticRootChangePreservedOthers":True,
      "implicitRemovalRejected":True,"nonRootCollisionRejected":True,"realChanges":changes,
      "note":"Intentional removals require a separately authorized, exact reviewed removal manifest and a different release path; this dry-run does not permit removals or publish."}
    a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2,sort_keys=True)+"\n");print(json.dumps(result,sort_keys=True))
    verify_head(a.production,cfg["production"]["mainCommit"])
    verify_head(a.frozen,cfg["publishedSnapshot"]["commit"],cfg["publishedSnapshot"]["tree"])
if __name__=="__main__":main()
