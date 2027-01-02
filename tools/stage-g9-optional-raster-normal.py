"""Exact hardware-only optional raster source stage, additive preservation dry-run ONLY."""
import pathlib,hashlib,zipfile,shutil,json,subprocess
P=pathlib.Path;sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
z=P("parent.zip");assert sha(z)=="c2be79b7ffed2449615735484b54947355730499c25005f1b95bc3389d322474"
with zipfile.ZipFile(z) as f:
 paths=f.namelist();assert len(paths)==len(set(paths)) and all(not P(n).is_absolute() and ".." not in P(n).parts and "\\" not in n for n in paths)
 assert all((x.external_attr>>16)&0o170000!=0o120000 for x in f.infolist());f.extractall("_parent")
base=P("_parent/stage");manifest=P("_parent/stage.sha256");assert sha(manifest)=="038bae812afb3f68370698ac8693eaa489c6efb3a08f098fedb3fdb1d933ff53"
old={r.split("  ",1)[1][6:]:r.split("  ",1)[0] for r in manifest.read_text().splitlines()};assert len(old)==130 and old=={p.relative_to(base).as_posix():sha(p) for p in base.rglob("*") if p.is_file()}
out=P("_normal");out.mkdir();stage=out/"stage";shutil.copytree(base,stage)
source=P("product");commit=subprocess.check_output(["git","-C",str(source),"rev-parse","HEAD"],text=True).strip();tree=subprocess.check_output(["git","-C",str(source),"rev-parse","HEAD^{tree}"],text=True).strip()
assert commit=="e7deab44d722533bad249d4a350fc97aecaf9cd1" and tree=="7b386ec5229585352edbc7558cdfce4b81c32c8b"
entry=source/"labs/world/native-packed-sky-regression-normal-entry.js";s=entry.read_text()
assert 'rasterPolicy=qp.get("raster")==="css-native"?"css-native":"balanced"' in s and "privateParallelTextureDecode:false" in s and "privatePackedBinaryTransport:true" in s and "privateKeyboardSeatFocus:true" in s
guard=s[s.index("function identity(){"):s.index("function terminal(e)")];assert "failIfMajorPerformanceCaveat:true" in guard and "software or virtual renderer" in guard and "softwareCorrectness" not in guard
bundle=stage/"test/native-packed-sky-regression-normal-entry.js";meta=out/"bundle-meta.json"
subprocess.run([str((source/"node_modules/.bin/esbuild").resolve()),"labs/world/native-packed-sky-regression-normal-entry.js","--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--legal-comments=eof","--define:__G6_BUILD_COMMIT__="+json.dumps(commit),"--define:__G6_BUILD_TREE__="+json.dumps(tree),"--metafile="+str(meta.resolve()),"--outfile="+str(bundle.resolve())],cwd=source,check=True)
graph=json.loads(meta.read_text())["inputs"];tracked=set(subprocess.check_output(["git","-C",str(source),"ls-tree","-r","--name-only","HEAD"],text=True).splitlines());assert set(graph)<=tracked
text=bundle.read_text();assert commit in text and tree in text and "software or virtual renderer" in text and "__binaryReceipt" not in text and "__native_bridge" not in text
new={p.relative_to(stage).as_posix():sha(p) for p in stage.rglob("*") if p.is_file()};assert set(new)==set(old) and all(new[k]==old[k] for k in old if k!="test/native-packed-sky-regression-normal-entry.js")
(out/"stage.sha256").write_text("".join(new[k]+"  stage/"+k+"\n" for k in sorted(new)))
prov={"sourceCommit":commit,"sourceTree":tree,"normalHardwareOnly":True,"physicalDeviceVerified":False,"parentArtifact":18455316770,"parentSource":"7906be3f5bf07f394fe7525b568d51b862a7c9a5","defaultRasterPolicy":"balanced","optInRaster":"raster=css-native","serialRegistryDecode":True,"boundedVisiblePreflight":True,"files":len(new),"bytes":sum(p.stat().st_size for p in stage.rglob("*") if p.is_file()),"stageManifestSHA256":sha(out/"stage.sha256"),"originalImmutableFileCount":129,"graphInputs":sorted(graph)}
(out/"provenance.json").write_text(json.dumps(prov,indent=2))
frozen=P("frozen/public");fm=P("frozen/PUBLIC.sha256");assert sha(fm)=="c791be60bd0895f9c4afd606a75f611d181a50f6815837bca87d3a325abe321d"
assert subprocess.check_output(["git","-C","frozen","rev-parse","HEAD^{tree}"],text=True).strip()=="4ef48efe55c8e4b9bb9df0ef7947406cf5d5f6f2"
preserved={r[73:]:r[:64] for r in fm.read_text().splitlines() if r[64:73]=="  public/"};assert len(preserved)==2472 and preserved=={p.relative_to(frozen).as_posix():sha(p) for p in frozen.rglob("*") if p.is_file()} and not any(n.startswith("g9/") for n in preserved)
dry=P("_dryrun_public");shutil.copytree(frozen,dry);shutil.copytree(stage,dry/"g9");shutil.copyfile(dry/"g8/index.html",dry/"g9/index.html")
actual={p.relative_to(dry).as_posix():sha(p) for p in dry.rglob("*") if p.is_file()};assert len(actual)==2603 and all(actual.get(n)==h for n,h in preserved.items()) and all(n.startswith("g9/") for n in set(actual)-set(preserved))
print("RASTER_NORMAL_STAGE",json.dumps({k:v for k,v in prov.items() if k!="graphInputs"}))
