"""Build the exact hardware-only selected binary transport candidate; never publish."""
import pathlib,hashlib,zipfile,shutil,json,zlib,subprocess
P=pathlib.Path;sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def unpack(name,where,digest):
 z=P(name);assert sha(z)==digest
 with zipfile.ZipFile(z) as f:
  paths=f.namelist();assert len(paths)==len(set(paths)) and all(not P(n).is_absolute() and ".." not in P(n).parts and "\\" not in n for n in paths)
  assert all((x.external_attr>>16)&0o170000!=0o120000 for x in f.infolist());f.extractall(where)
unpack("g8.zip","_g8","7f6935e2dd3b3e9e0f849902cb51f20a3da8a6200b1addeff202edc639be824b")
unpack("binary.zip","_binary","bf33fac2cc19e7f777118f0f4ebf1b93cad8e258db3bfb6fdd171ec8220253bd")
unpack("glass.zip","_glass","dbc097295dcd720e0b1abecc010b5531bf5deea98564f1d8cb445af7c4ad13de")
base=P("_g8/stage");manifest=P("_g8/stage.sha256");assert sha(manifest)=="adc8d7eec552a271b006292e8ea9a6cf31d32e611ec4aa4cfbef99912fad3198"
old={r.split("  ",1)[1][6:]:r.split("  ",1)[0] for r in manifest.read_text().splitlines()};assert old=={p.relative_to(base).as_posix():sha(p) for p in base.rglob("*") if p.is_file()} and len(old)==127
out=P("_normal");out.mkdir();stage=out/"stage";shutil.copytree(base,stage);pins=json.loads('''{"test/gear-variant/gear-hit.bin":{"destination":"test/packed-binary/gear-hit.bin.zlib","rawBytes":106352,"rawSha256":"4330962bfbb3155f897d4bdaff8563c4cf7d6172f18f69aeddb787ff2a81e6cf","bytes":9058,"sha256":"889c630838bcc532bc5c810b4ef58c88f8eb1b43798db39cc9ca43fb0fe7efc3"},"test/orrery-hit.bin":{"destination":"test/packed-binary/orrery-hit.bin.zlib","rawBytes":116616,"rawSha256":"893cdadf9266e2d0bdeabd4721a6a68be7d518e95a84dc27bb090110dbabd436","bytes":1491,"sha256":"97e2880c338848636dd9752f5cd75747a4c0281cd383b465f4ca986b79295a1c"},"test/sofa-hit.bin":{"destination":"test/packed-binary/sofa-hit.bin.zlib","rawBytes":303788,"rawSha256":"93c499acb6d0c12f164201b7e84310b4c7a0ebb623726ce834c0fe77ac7a14c8","bytes":1485,"sha256":"f9dd4477c7871b368ba43d349637610f898d4717e5c1f43b9654e325a8b09036"},"test/world-depth-alpha.bin":{"destination":"test/packed-binary/world-depth-alpha.bin.zlib","rawBytes":480360,"rawSha256":"86c5357a47123dcaf132b53c50d663650f62072191b44ccd94bed19064578e25","bytes":46809,"sha256":"4b83bcc5858cecd92df61236aef2ccd3a4e345d9c0bbacd8308e922dc38b3f0e"}}''')
for path,pin in pins.items():
 src=stage/path;encoded=P("_binary/packed")/pin["destination"];assert sha(src)==pin["rawSha256"] and src.stat().st_size==pin["rawBytes"]
 assert sha(encoded)==pin["sha256"] and encoded.stat().st_size==pin["bytes"] and zlib.decompress(encoded.read_bytes())==src.read_bytes()
 dest=stage/pin["destination"];dest.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(encoded,dest);src.unlink()
glass={"test/greenhouse-glass/foreground-color.png":("6fcfacc03267a491744ae5872a03612fff8065365dbfffda5ef26d8033c9e092",161118),"test/greenhouse-glass/glass-alpha.png":("df43c9f20b476c2978da5e82c9f4c0c0eb9326a6490e49cbc3e1886c83699b0c",156234),"test/greenhouse-glass/glass-hit.bin":("8538d54fb7fb22a56ef68250a33426acf346ed928b873d9101a7d909c2fcfd06",6885)}
for path,(hash,size) in glass.items():
 a=P("_glass/patch")/path;b=stage/path;assert sha(a)==hash and a.stat().st_size==size and not b.exists();b.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(a,b)
source=P("product");commit=subprocess.check_output(["git","-C",str(source),"rev-parse","HEAD"],text=True).strip();tree=subprocess.check_output(["git","-C",str(source),"rev-parse","HEAD^{tree}"],text=True).strip();assert commit=="27640ac3cdb54f716be814176faacb468944d128" and tree=="1980850a4d04fdab654d94080635dab3a8955728"
entry=source/"labs/world/native-packed-sky-regression-normal-entry.js";s=entry.read_text();assert "privatePackedBinaryTransport:true" in s and 'qp.get("packedBinary")' not in s and "privateParallelTextureDecode:true" in s and 'qp.get("parallelDecode")' not in s
guard=s[s.index("function identity(){"):s.index("function terminal(e)")];assert "failIfMajorPerformanceCaveat:true" in guard and "software or virtual renderer" in guard and "softwareCorrectness" not in guard
bundle=stage/"test/native-packed-sky-regression-normal-entry.js";meta=out/"bundle-meta.json"
subprocess.run([str((source/"node_modules/.bin/esbuild").resolve()),"labs/world/native-packed-sky-regression-normal-entry.js","--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--legal-comments=eof","--define:__G6_BUILD_COMMIT__="+json.dumps(commit),"--define:__G6_BUILD_TREE__="+json.dumps(tree),"--metafile="+str(meta.resolve()),"--outfile="+str(bundle.resolve())],cwd=source,check=True)
graph=json.loads(meta.read_text())["inputs"];tracked=set(subprocess.check_output(["git","-C",str(source),"ls-tree","-r","--name-only","HEAD"],text=True).splitlines());assert set(graph)<=tracked
assert commit in bundle.read_text() and tree in bundle.read_text() and "software or virtual renderer" in bundle.read_text() and "__binaryReceipt" not in bundle.read_text()
new={p.relative_to(stage).as_posix():sha(p) for p in stage.rglob("*") if p.is_file()};assert len(new)==130
assert set(old)-set(new)==set(pins) and set(new)-set(old)=={p["destination"] for p in pins.values()}|set(glass)
assert all(new.get(n)==h for n,h in old.items() if n not in pins and n!="test/native-packed-sky-regression-normal-entry.js")
(out/"stage.sha256").write_text("".join(new[n]+"  stage/"+n+"\n" for n in sorted(new)))
total=sum(p.stat().st_size for p in stage.rglob("*") if p.is_file());prov={"sourceCommit":commit,"sourceTree":tree,"normalHardwareOnly":True,"boundedParallelDecode":True,"physicalDeviceVerified":False,"graphInputs":sorted(graph),"optInDiagnosticFlags":["profile=1","profile=1&gpuPasses=1"],"files":len(new),"bytes":total,"stageManifestSHA256":sha(out/"stage.sha256"),"canonicalTransportBytesSaved":948273,"greenhouseSourceBytesAdded":324237,"netPackageBytesSaved":16550935-total,"originalG8Artifact":18450472024,"binaryProofArtifact":18451362962,"glassProofArtifact":18451367035};(out/"provenance.json").write_text(json.dumps(prov,indent=2))
frozen=P("frozen/public");fm=P("frozen/PUBLIC.sha256");assert sha(fm)=="c791be60bd0895f9c4afd606a75f611d181a50f6815837bca87d3a325abe321d"
preserved={r[73:]:r[:64] for r in fm.read_text().splitlines() if r[64:73]=="  public/"};assert len(preserved)==2472 and preserved=={p.relative_to(frozen).as_posix():sha(p) for p in frozen.rglob("*") if p.is_file()} and not any(n.startswith("g9/") for n in preserved)
dry=P("_dryrun_public");shutil.copytree(frozen,dry);shutil.copytree(stage,dry/"g9");shutil.copyfile(dry/"g8/index.html",dry/"g9/index.html")
actual={p.relative_to(dry).as_posix():sha(p) for p in dry.rglob("*") if p.is_file()};assert len(actual)==2603 and all(actual.get(n)==h for n,h in preserved.items()) and all(n.startswith("g9/") for n in set(actual)-set(preserved))
print("BINARY_NORMAL_STAGE",json.dumps({k:v for k,v in prov.items() if k!="graphInputs"}))
