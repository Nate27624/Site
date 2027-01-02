"""Native fresh paired cohorts, no concurrent competing browser, exact source seals."""
import pathlib,sys,subprocess,os,json,statistics,shutil
P=pathlib.Path;root=P(sys.argv[1]);output=P(sys.argv[2]);host=sys.argv[3];output.mkdir()
order=("base","patch") if host=="macos" else ("patch","base")
summaries={}
for arm in order:
 target=root/("arm-"+arm);target.mkdir();shutil.move(str(root/arm),str(target/"patch"))
 dest=output/arm
 env=dict(os.environ,WEST_WARM_ARM=arm)
 subprocess.run([sys.executable,"-u",f"tools/qualify-g8-full74-cohort-{host}.py",str(target),str(dest)],env=env,check=True)
 report=json.loads((dest/"report.json").read_text())
 assert report["pass"] and len(report["loaded"])==10 and len(report["visits"])==11
 assert {row["ordinal"] for row in report["visits"]}==set(range(10))
 unique={}
 for row in report["visits"]:unique.setdefault(row["ordinal"],row["profile"])
 visits=[unique[n] for n in range(10)]
 # exact per-tab return timings; names are established by native cohort export schema.
 summaries[arm]={"returns":[v["cohort"]["lastReturn"] for v in visits],"bodyUploads":[v["west"]["west-isle-body"]["uploads"] for v in visits],"bodyAllocatedPixels":[v["west"]["west-isle-body"]["allocatedPixels"] for v in visits],"flowUploads":[v["west"]["west-isle-flow"]["uploads"] for v in visits],"cohort":report["exports"][-1]["census"],"viewport":report["observedRealmViewport"],"allElevenReturns":[row["profile"]["cohort"]["lastReturn"] for row in report["visits"]]}
 (output/"pair.json").write_text(json.dumps({"host":host,"order":order,"arms":summaries,"retainedBytesPerHiddenTab":92748*4,"maxNineParkedAdditionalBytes":92748*4*9},indent=2))
assert summaries["base"]["viewport"]==summaries["patch"]["viewport"]
assert summaries["patch"]["bodyUploads"]==[1]*10
print("WEST_WARM_PAIR",json.dumps({"host":host,"order":order,"base":summaries["base"]["returns"],"patch":summaries["patch"]["returns"],"bodyUploads":[summaries[a]["bodyUploads"] for a in ("base","patch")]}),flush=True)
