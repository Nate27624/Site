"""Checkout-only exact monitor correctness fixture stage (83 historical art paths
plus pinned manifest, HTML, and bundled test-only entry). No artifact inputs.
"""
import argparse,hashlib,json,subprocess,sys
from pathlib import Path,PurePosixPath
PARENT="78cb399f973b9b276a76cbe9a8eedb6a003dd97e"
GRAPH_PINS={
    "labs/world/native-monitor-fixture.js": "222e0d992a55f107a7539f9a7d4481457a7bfe75",
    "labs/world/native-asset-registry.js": "b8b664bae1370814b983bf912dd1b92a239745e6",
    "labs/world/gpu-packed-backend.js": "7370c61f041301d9df447816b7534a68481c8917",
    "labs/world/gpu-native-shapes.js": "6427a82366f8892d589a5e2ba2d9cac066f70de9",
    "labs/world/native-scene-order.js": "59e5f72eba83ff6b558998ba54e2a8b7a81c5b9e",
    "labs/world/gpu-command-stream.js": "69f12404dc14c17ab26f2ee8d55305f34b1d528b",
    "labs/world/monitor-motion.js": "6b745545acf1a8636429b09fbbffcde1b630a7b1",
    "labs/world/native-monitor-provider.js": "52debef925a27023545aafd06e1b3b12c46e2450",
    "labs/world/native-asset-contract.js": "3397fef6f23086f472127424aae5a6e78d963a8a",
    "src/engine/render/scene-v2/atlas-pack.js": "b648685016c6dd7a30d813622b157d21b0589a16",
    "src/engine/render/scene-v2/gpu-backend.js": "3a0494c41de41973265ce2d26226dddf6de9ba1a",
    "labs/world/native-gpu-slice.js": "62e160880998028899b283a8f84a0a4f1ef64a93",
    "labs/world/gpu-textured-mesh.js": "60852e0dbb0842f130d8f471324c5f70a11dc00e",
    "labs/world/gpu-depth-groups.js": "0031123def87009804ded7797d9503deb8806096",
    "labs/world/gpu-native-stencil-scopes.js": "37015f892f827a557ea7961d4a2c6cfbe8396394",
    "labs/world/gpu-scoped-command-pass.js": "8a87fa183235d74d68f9252c93b6e2578da2f988",
    "labs/world/gpu-native-target-owner.js": "14737f010b4a74fb0d2732def42a371a31c0ede5",
    "labs/world/painter-slots.js": "e5547e617d4dbb8d65821251a834addc98c7b00f",
    "src/engine/render/scene-v2/gpu-world-live-cache.js": "fc08432d923541b2d3a1157595818b3db55c32d9",
    "src/engine/render/canvas-context.js": "e561997e5334791cd8d6c8662a587fbf40cb79b4",
    "src/engine/render/scene-v2/retained-scene.js": "ca3bb797095d781789daf4e23ba8ea9f1db25c95",
    "src/engine/render/scene-v2/direct-composite.js": "cb82983e361c38ac018920a19775b8f907508593",
    "src/rooms/exterior/windmill-motion.js": "8380a245208e4a894f6f1730811088ad2cee813d",
    "labs/world/player-atlas.js": "392a311d66b33399f0b8e9ae18e06c517c2181f5",
    "labs/world/depth-occlusion.js": "ed339b0929460f16fdc7dd2d2b7435d9dc855ad7",
    "labs/world/kitchen-actors.js": "f29ff2c53b93b79342ecf49c0273f1982aac1939",
    "src/engine/render/scene-v2/gpu-world-retention.js": "069d740fa7d50a23eee4797fc9c5ac8e2b6c3a67",
    "src/engine/render/scene-v2/gpu-world-cache-layout.js": "ab628ad13b71971ef90a2f3e1bc7b0708166d3c9",
    "src/engine/render/scene-v2/gpu-static-runs.js": "47e6e0179bffeaa91b8206879591ce997dfe9f22",
    "src/engine/render/scene-v2/gpu-world-cache-shader.js": "41b7170261c3a356071d970816eb78c6a974a42c",
    "src/app/runtime-options.js": "f858daffc806133ab4e991cbffadfc877db718ad",
    "src/engine/render/adaptive-context.js": "5a370eb8525e6c737e1d24bb9f7e1aff28ce8711",
    "src/player/motion/facing.js": "2898161a5bcdee6ca1e97b769da2182ae7ada3da",
    "src/engine/core/scene-space.js": "4a06e84e9e9069fff3ac9bff79e70262dbc65ebf",
    "src/rooms/kitchen/bistro-art-data.js": "b8bae6d8f44a63dd5e8b2f8bc90a28b1846d5e7a"
}
EXTRA_PINS={
    "labs/world/native-monitor-fixture.html": "5fe0692d4962beeaa4675bc86352fef4e1bcfadb",
    "tools/world/materialize-frozen-art.py": "fe7f8c270a6aa7b1eff02da5a6d73d7b23a250e5",
    "labs/world/art/frozen-c75/full-world-manifest.json": "c9703acd140ad2f26f8ba73a07d610adad5cdfb0",
    "package.json": "11c2de6efcbdd917a8d765c07699c3f085b9ec2f",
    "package-lock.json": "01c91d4e7dcfcb5897fced4ef35205cc8eaee6e7",
    "requirements-dev.txt": "a361fc3e1d9f456cab5fbc1336d0b11e5378091f"
}
ART_SHA="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
BUNDLE_SHA="fc51d3e062fbdf1fbcb536e9cee0259530b372833ced850ca1520c2efeeaba16"
BUNDLE_BYTES=92667
HTML_SHA="683485af0225d83d158e024c18ed561b37805ee4eadbb1882350688c70a8e55e"
STAGE_SHA="797bbacbf1ffa9391814f291d10a8bac640c23949271418a3b47f0b084b4f35d"
STAGE_BYTES=10702810
def require(ok,msg):
    if not ok:raise RuntimeError(msg)
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def regular(root,name):
    p=root
    for part in PurePosixPath(name).parts:
        p=p/part
        require(not p.is_symlink(),"Symlink input "+name)
    require(p.is_file(),"Missing checkout input "+name)
    return p.read_bytes()
def stage(repo,out):
    repo=repo.resolve();out=out.absolute()
    require(not out.exists() and not out.is_symlink(),"Fresh output root required")
    for p,h in {**GRAPH_PINS,**EXTRA_PINS}.items():require(blob(regular(repo,p))==h,"Source blob drift "+p)
    manifest=regular(repo,"labs/world/art/frozen-c75/full-world-manifest.json")
    require(sha(manifest)==ART_SHA,"Wrong canonical frozen art manifest")
    frozen=json.loads(manifest);require(len(frozen["files"])==83,"Wrong frozen art path count")
    out.mkdir();stage=out/"stage"
    material=subprocess.run([sys.executable,str(repo/"tools/world/materialize-frozen-art.py"),str(repo),str(stage),"--verify-consumer"],cwd=repo,check=True,capture_output=True,text=True)
    materialized=json.loads(material.stdout);require(materialized["artPaths"]==83 and materialized["artifactInputs"] is False and materialized["consumerSourcePinsVerified"] is True,"Wrong materialized provenance")
    p=stage/"native-assets/full-world-manifest.json";p.parent.mkdir(parents=True);p.write_bytes(manifest)
    html=regular(repo,"labs/world/native-monitor-fixture.html");require(sha(html)==HTML_SHA,"Fixture HTML drift")
    (stage/"test/native-monitor-fixture.html").write_bytes(html)
    js=(
      'import esbuild from "esbuild";'
      'const out=process.argv[1];'
      'const r=await esbuild.build({entryPoints:["labs/world/native-monitor-fixture.js"],outfile:out,bundle:true,format:"esm",platform:"browser",target:["es2022"],minify:true,legalComments:"none",sourcemap:false,metafile:true,logLevel:"silent"});'
      'console.log(JSON.stringify({version:esbuild.version,inputs:Object.keys(r.metafile.inputs).sort()}));'
    )
    bundle=stage/"test/native-monitor-fixture.js"
    r=subprocess.run(["node","--input-type=module","-e",js,str(bundle)],cwd=repo,check=True,capture_output=True,text=True)
    build=json.loads(r.stdout)
    require(build["version"]=="0.28.2" and set(build["inputs"])==set(GRAPH_PINS),"Bundler or exact source graph drift")
    require(bundle.stat().st_size==BUNDLE_BYTES and sha(bundle.read_bytes())==BUNDLE_SHA,"Exact browser bundle drift")
    rows={r["destination"]:(r["sha256"],r["bytes"]) for r in frozen["files"]}
    rows["native-assets/full-world-manifest.json"]=(ART_SHA,len(manifest));rows["test/native-monitor-fixture.html"]=(HTML_SHA,len(html));rows["test/native-monitor-fixture.js"]=(BUNDLE_SHA,BUNDLE_BYTES)
    actual={p.relative_to(stage).as_posix():(sha(p.read_bytes()),p.stat().st_size) for p in stage.rglob("*") if p.is_file()}
    require(rows==actual and len(rows)==86 and sum(v[1] for v in rows.values())==STAGE_BYTES,"Exact stage inventory mismatch")
    lines="".join(h+"  "+p+"\n" for p,(h,_) in sorted(rows.items(),key=lambda row:PurePosixPath(row[0]).parts)).encode()
    require(sha(lines)==STAGE_SHA,"Expected stage manifest drift")
    (out/"stage.sha256").write_bytes(lines)
    head=subprocess.check_output(["git","rev-parse","HEAD"],cwd=repo,text=True).strip()
    provenance={"sourceCommit":head,"reviewedParent":PARENT,"artifactInputs":False,"sourceBlobPins":GRAPH_PINS,"sourceExtraPins":EXTRA_PINS,"esbuild":build["version"],"bundleSHA256":BUNDLE_SHA,"bundleBytes":BUNDLE_BYTES,"stageManifestSHA256":STAGE_SHA,"stagePaths":86,"stageBytes":STAGE_BYTES,"frozenArtManifestSHA256":ART_SHA,"materialized":materialized,"scope":"test-only actual c75 monitor source/native GPU correctness","physicalDeviceVerified":False,"performanceMeasured":False,"releaseQualified":False}
    (out/"provenance.json").write_text(json.dumps(provenance,indent=2))
    print(json.dumps(provenance,indent=2))
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("repo",type=Path);a.add_argument("out",type=Path);v=a.parse_args();stage(v.repo,v.out)
