"""Dependency-light runner for unit, browser, legacy and release checks."""
import argparse
from fnmatch import fnmatch
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import time
import os
import platform

ROOT=Path(__file__).resolve().parents[1]
SMOKE={"test_startup_layers.py","test_layered_home.py","test_daily_dive_pointer.py",
       "test_mobile_render_density.py","test_waterfall_flow.py","test_production_build.py"}
PYTHON_UNITS={"test_waterfall_manifest_paths.py","test_renderer_acceptance_metrics.py","test_renderer_touch_gate.py","test_deck_bake_integrity.py","test_grade_device.py","test_prepared_cutout_integrity.py","test_world_painter_slots.py","test_world_release_gate.py","test_world_manual_raf.py","test_world_startup_paired.py"}
STAGED_ONLY={"test_cross_device_smoke.py"}
RELEASE={'test_daily_dive.py','test_daily_dive_recede.py','test_cat_right_depth.py','test_lounge_cups_cat.py','test_pond_feeding.py','test_pond_frog.py','test_pond_turtle.py','test_printer_lifecycle.py','test_greenhouse_exit.py','test_kitchen_stools.py','test_waterfall_flow.py'}
LEGACY={"test_browser.py","test_art_lab.py","test_authored_lounge.py","test_sprite_review.py",
        "test_structural_regions.py"}

def select_tests(group,patterns,shard):
    files=sorted((ROOT/"tests").glob("*"))
    units=[f for f in files if f.suffix in {".cjs",".mjs"} or f.name in PYTHON_UNITS]
    browsers=[f for f in files if f.name.startswith("test_") and f.suffix==".py" and f.name not in PYTHON_UNITS | STAGED_ONLY]
    groups={"all":units+browsers,"unit":units,
            "smoke":[f for f in browsers if f.name in SMOKE],
            "interaction":[f for f in browsers if f.name not in LEGACY],
            "legacy":[f for f in browsers if f.name in LEGACY],
            "release":[f for f in browsers if f.name in RELEASE],
            "device":[f for f in files if f.name in STAGED_ONLY]}
    tests=[f for f in groups[group] if not patterns or any(fnmatch(f.name,pat) for pat in patterns)]
    part,total=shard
    return tests[part-1::total]

def fingerprint():
    paths=set(json.loads((ROOT/"tools/runtime-files.json").read_text()))
    # Unlisted new runtime sources are an integrity failure, not an excuse
    # to continue a stale validation report from a different source graph.
    paths.update(str(p.relative_to(ROOT)) for directory in ("src", "labs/world") for p in (ROOT/directory).rglob("*") if p.is_file())
    paths.update(str(p.relative_to(ROOT)) for directory in ("tests","tools") for p in (ROOT/directory).iterdir() if p.is_file())
    paths.update(str(p.relative_to(ROOT)) for p in (ROOT/"tools/device_preview").glob("*") if p.is_file())
    paths.update(("package.json","package-lock.json","requirements-dev.txt",".github/workflows/homepage-test.yml",".github/workflows/pages.yml","assets/layered/kitchen-rig-owner.provenance.json","assets/layered/kitchen-rig-atlas.provenance.json","assets/layered/prepared-furniture/provenance.json"))
    digest=hashlib.sha256()
    for name in sorted(paths):
        source=ROOT/name
        if source.is_file():digest.update(name.encode()+b"\0"+source.read_bytes()+b"\0")
    return digest.hexdigest()

def configuration():
    # Exact execution modes matter when resuming real-art or opt-in tests.
    config={name:os.environ.get(name) for name in ('SITE_REAL_ART','REALM_SNAPSHOT_MODE','REALM_TEST_FALLBODY','REALM_BATCH_MODE','SITE_QUERY','REALM_TEST_NO_WEBGL','REALM_GPU_HIGH_DPI','REALM_GPU_BATCH_MODE','REALM_RELEASE_TEST','REALM_RELEASE_PRESENTATION','REALM_BROWSER')}
    output=os.environ.get('REALM_BUILD_DIR')
    if output:
        from compare_scene import build_digest
        folder=Path(output).resolve()
        if not (folder/'.realm-build').is_file():raise ValueError('REALM_BUILD_DIR must be an actual staged build')
        config['staged_build_digest']=build_digest(folder)
    else:config['staged_build_digest']=None
    return config

def preflight_browser():
    """Fail once with a helpful setup diagnostic rather than 40 launch errors."""
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        browser=p.chromium.launch()
        version=browser.version
        browser.close()
        return version

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--group",choices=["all","unit","smoke","interaction","legacy","release","device"],default="all")
    p.add_argument("--shard", default="1/1",help="One-indexed shard, e.g. 2/4")
    p.add_argument("--match",action="append",default=[],help="Optional test filename glob; may repeat")
    p.add_argument("--list",action="store_true",help="List selected tests without executing")
    p.add_argument("--report",type=Path,help="Write a resumable JSON result after every test")
    p.add_argument("--resume",action="store_true",help="Continue an interrupted report for the exact same source and selection")
    p.add_argument("--retry-failed",action="store_true",help="Retest previous failures on the same source and keep their earlier attempts/logs")
    p.add_argument("--log-dir",type=Path,help="Write individual test logs instead of streaming output")
    p.add_argument("--timeout-seconds",type=int,help="Optional per-test timeout (no default limit)")
    args=p.parse_args()
    try:part,total=map(int,args.shard.split("/"))
    except ValueError:p.error("invalid shard")
    if not 1<=part<=total:p.error("invalid shard")
    if args.timeout_seconds is not None and args.timeout_seconds<=0:p.error("positive test timeout required")
    if args.retry_failed and not args.resume:p.error("--retry-failed requires --resume")
    if args.group in {"release","device"} and not args.list:
        if not os.environ.get("REALM_BUILD_DIR"):p.error(args.group+" group requires REALM_BUILD_DIR")
        if args.group=="release":os.environ["REALM_RELEASE_TEST"]="1"
    tests=select_tests(args.group,args.match,(part,total))
    if not tests:p.error("No selected tests")
    if args.list:
        for test in tests:print(test.name)
        return False
    report={'group':args.group,'shard':args.shard,'planned':[f.name for f in tests],
            'source_fingerprint':fingerprint() if args.report else None,'configuration':configuration() if args.report else None,'tests':[],'complete':False,'prior_attempts':[],'segments':[]}
    if args.resume:
        if not args.report or not args.report.is_file():p.error("--resume requires an existing --report")
        previous=json.loads(args.report.read_text())
        for key in ("group","shard","planned","source_fingerprint","configuration"):
            if previous.get(key)!=report[key]:p.error("Cannot resume: source or test selection changed ("+key+")")
        report=previous
        if args.retry_failed:
            prior=[item for item in report['tests'] if item['status']!='pass']
            report.setdefault('prior_attempts',[]).extend(prior)
            report['tests']=[item for item in report['tests'] if item['status']=='pass']
        done={item["file"] for item in report["tests"]}
        tests=[file for file in tests if file.name not in done]
        report["complete"]=False
    if args.log_dir:args.log_dir.mkdir(parents=True,exist_ok=True)
    def save():
        if args.report:
            args.report.parent.mkdir(parents=True,exist_ok=True)
            args.report.write_text(json.dumps(report,indent=2)+"\n")
    save()
    segment={'system':platform.system(),'machine':platform.machine(),'cpu_count':os.cpu_count(),'chromium':None}
    if any(t.suffix==".py" and t.name not in PYTHON_UNITS for t in tests):
        try:
            segment['chromium']=preflight_browser();report.pop('setup_error',None);save()
        except Exception as exc:
            report['setup_error']=str(exc);save()
            print("Chromium preflight failed. Install Playwright Chromium or set PLAYWRIGHT_BROWSERS_PATH.",file=sys.stderr)
            print(exc,file=sys.stderr)
            return True
    segment_index=len(report.setdefault('segments',[]));report['segments'].append(segment);save()
    for file in tests:
        print(f"\n=== {file.name} ===",flush=True)
        command=[sys.executable if file.suffix==".py" else "node",str(file)]
        start=time.monotonic()
        result=None;timed_out=False
        log=None
        try:
            if args.log_dir:
                attempts=sum(item["file"]==file.name for item in report.get("prior_attempts",[]))
                suffix=f".retry-{attempts}.log" if attempts else ".log"
                log=args.log_dir/(file.name+suffix)
                with log.open("w") as stream:
                    result=subprocess.run(command,cwd=ROOT,check=False,timeout=args.timeout_seconds,stdout=stream,stderr=subprocess.STDOUT)
            else:result=subprocess.run(command,cwd=ROOT,check=False,timeout=args.timeout_seconds)
        except subprocess.TimeoutExpired:timed_out=True
        item={'file':file.name,'status':'timeout' if timed_out else 'pass' if result and result.returncode==0 else 'fail',
              'returncode':result.returncode if result else None,'seconds':round(time.monotonic()-start,2),'segment':segment_index}
        if log:item['log']=log.name
        report['tests'].append(item);save()
        print(f"{item['status']}: {file.name} ({item['seconds']}s)",flush=True)
    failures=[item['file'] for item in report['tests'] if item['status']!='pass']
    report['complete']=True;report['passed']=sum(item['status']=='pass' for item in report['tests']);report['failed']=failures;save()
    print(f"Passed {report['passed']}/{len(report['planned'])}; failures: {', '.join(failures) or 'none'}")
    return bool(failures)

if __name__=="__main__":
    sys.exit(main())
