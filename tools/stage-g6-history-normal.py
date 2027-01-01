"""Read-only package and additive verification for the exact history fix.
Reuse the original materializer and preserve every strict source/asset/route
check, repinning only the expected ancestry and reviewed two-file delta.
No branch or public-site mutation, no external artifact source.
"""
import argparse, pathlib, subprocess, sys
P=pathlib.Path
BASE="7828befd3f7a7a09ef71d52bc876b0c5a534ff2b"
BASE_TREE="418bd25e62fb04d57046991e2022e28298cb1d8b"
PARENT="1c420c19e1c3d83552c509a74e59e175fc3d553f"
PARENT_TREE="34bc5174c6c872b02a61c338bae30bb08958d59a"
PRODUCT="607ee5a03b0454346e5adce69d3cf59b968f63d5"
PRODUCT_TREE="4eb9d0fb0820eb7d36d478295e0e3e1c5750be8c"
ENTRY="labs/world/native-packed-sky-regression-normal-entry.js"
COHORT="labs/world/native-tab-cohort-profile.js"
STAGER="tools/stage_native_packed_sky_regression_normal.py"
DRY="tools/stage_g6_regression_additive_dryrun.py"
def git(repo,*args):return subprocess.check_output(["git","-C",str(repo),*args],text=True).strip()
def need(ok,msg):
    if not ok:raise ValueError(msg)
def replace_once(s,old,new):
    need(s.count(old)==1,"Expected unique original assertion: "+old[:90])
    return s.replace(old,new)
def pins(repo):
    for rev,expected in (("HEAD",PRODUCT),("HEAD^{tree}",PRODUCT_TREE),("HEAD^",PARENT),("HEAD^^",BASE),(PARENT+"^{tree}",PARENT_TREE),(BASE+"^{tree}",BASE_TREE)):
        need(git(repo,"rev-parse",rev)==expected,"Wrong exact candidate "+rev)
    need(set(git(repo,"diff","--name-only",BASE,PRODUCT).splitlines())=={ENTRY,COHORT},"Unexpected product changes")
    for path in (STAGER,DRY,"tools/packed_yuv_sky_probe.py"):
        need(git(repo,"rev-parse",BASE+":"+path)==git(repo,"rev-parse",PRODUCT+":"+path),"Original packaging helper drift "+path)
def module(repo,path):
    return (repo/path).read_text()
def stage_module(repo):
    s=module(repo,STAGER)
    s=replace_once(s,'BASE="d29cb2bd1bccc08e48d3c46f6fbc9430a9327e0b"',f'BASE="{PARENT}"')
    s=replace_once(s,'TREE="910086c6b46a0e1f7dde5d67c84f2a870909a356"',f'TREE="{PARENT_TREE}"')
    old='    require(set(git(repo,"diff","--name-only",BASE,"HEAD").splitlines())=={ENTRY,HTML,STAGER,DRY,WORKFLOW,"tests/native-g6-normal-option-source.mjs","labs/world/native-multi-region.js","labs/world/native-shared-player-room.js"},"Unexpected normal-only packaging delta")'
    s=replace_once(s,old,f'    require(set(git(repo,"diff","--name-only","{BASE}","HEAD").splitlines())=={{ENTRY,"{COHORT}"}},"Unexpected reviewed history delta")')
    old='    require(git(repo,"rev-parse",BASE+"^")==PACKAGE_PARENT and git(repo,"rev-parse",PACKAGE_PARENT+"^^")==PRODUCT and git(repo,"rev-parse",PRODUCT+"^{tree}")==PRODUCT_TREE,"Exact unchanged underlying product")'
    s=replace_once(s,old,f'    require(git(repo,"rev-parse",BASE+"^")=="{BASE}" and git(repo,"rev-parse","{BASE}^")== "d29cb2bd1bccc08e48d3c46f6fbc9430a9327e0b" and git(repo,"rev-parse",PRODUCT+"^{{tree}}")==PRODUCT_TREE,"Exact unchanged underlying product")')
    # All source-closure, asset pins, exact output graph and scope checks stay original.
    ns={"__name__":"fixed_history_stage"};exec(compile(s,STAGER,"exec"),ns);return ns
def additive_module(repo):
    s=module(repo,DRY)
    s=replace_once(s,'PACKAGE_PARENT="d29cb2bd1bccc08e48d3c46f6fbc9430a9327e0b"',f'PACKAGE_PARENT="{PARENT}"')
    s=replace_once(s,'PACKAGE_TREE="910086c6b46a0e1f7dde5d67c84f2a870909a356"',f'PACKAGE_TREE="{PARENT_TREE}"')
    old='    require(git(repo,"rev-parse","HEAD^").decode().strip()==PACKAGE_PARENT and git(repo,"rev-parse",PACKAGE_PARENT+"^{tree}").decode().strip()==PACKAGE_TREE and git(repo,"rev-parse",PACKAGE_PARENT+"^").decode().strip()==PREVIOUS_PACKAGE and git(repo,"rev-parse",PREVIOUS_PACKAGE+"^^").decode().strip()==PRODUCT and git(repo,"rev-parse",PRODUCT+"^{tree}").decode().strip()==PRODUCT_TREE,"Exact product parent")'
    s=replace_once(s,old,f'    require(git(repo,"rev-parse","HEAD^").decode().strip()==PACKAGE_PARENT and git(repo,"rev-parse",PACKAGE_PARENT+"^{{tree}}").decode().strip()==PACKAGE_TREE and git(repo,"rev-parse",PACKAGE_PARENT+"^").decode().strip()=="{BASE}" and git(repo,"rev-parse",PRODUCT+"^{{tree}}").decode().strip()==PRODUCT_TREE,"Exact reviewed candidate ancestry")')
    ns={"__name__":"fixed_history_additive"};exec(compile(s,DRY,"exec"),ns);return ns
def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("mode",choices=["build","verify","additive"])
    ap.add_argument("repo",type=P);ap.add_argument("out",type=P);ap.add_argument("--snapshot",type=P);ap.add_argument("--dry",type=P)
    a=ap.parse_args();repo=a.repo.resolve();out=a.out.resolve();pins(repo);sys.path.insert(0,str(repo/"tools"))
    stage=stage_module(repo)
    if a.mode=="build":
        import json
        print(json.dumps(stage["build"](repo,out),indent=2))
    elif a.mode=="verify":
        import json
        print(json.dumps(stage["verify"](repo,out),indent=2))
    else:
        need(a.snapshot and a.dry,"Snapshot and dry destination required")
        stage["verify"](repo,out)
        dry=additive_module(repo);sys.argv=[sys.argv[0],str(a.snapshot.resolve()),str(repo),str(out),str(a.dry.resolve())];dry["main"]()
if __name__=="__main__":main()
