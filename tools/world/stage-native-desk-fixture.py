"""Checkout-only exact desk correctness fixture stage (83 historical art paths
plus pinned manifest, HTML, and bundled test-only entry). No artifact inputs.
"""
import argparse,hashlib,json,subprocess,sys,math
from PIL import Image
from pathlib import Path,PurePosixPath
PARENT="bae266749e18e065be6d7e9894a6a81af00c84ff"
GRAPH_PINS={
    "labs/world/native-desk-fixture.js": "5faa05e834557b58dc71860185d03a136a7479c1",
    "labs/world/native-asset-registry.js": "b8b664bae1370814b983bf912dd1b92a239745e6",
    "labs/world/gpu-packed-backend.js": "7370c61f041301d9df447816b7534a68481c8917",
    "labs/world/native-scene-order.js": "59e5f72eba83ff6b558998ba54e2a8b7a81c5b9e",
    "labs/world/native-desk-provider.js": "52976289ddb1b22b00e0b8f90f4b7fa93bca167c",
    "labs/world/desk-motion.js": "b0569002c92dcf7f3f6b3ee8084b90dd134a568b",
    "labs/world/desk-atlas.js": "dcf7bbb3f01747a0235f5813f44fd0cc1e5e3a45",
    "labs/world/player-atlas.js": "392a311d66b33399f0b8e9ae18e06c517c2181f5",
    "labs/world/player-drive.js": "98c0a55f492f20acd5b3f972d8fc4734eb918acd",
    "labs/world/depth-occlusion.js": "ed339b0929460f16fdc7dd2d2b7435d9dc855ad7",
    "src/engine/scene/placement-data.js": "e3c50ec26654f0bd31b4296355c26902c6749d3e",
    "src/engine/core/scene-space.js": "4a06e84e9e9069fff3ac9bff79e70262dbc65ebf",
    "labs/world/gpu-command-stream.js": "69f12404dc14c17ab26f2ee8d55305f34b1d528b",
    "labs/world/sprite-hit.js": "92b5f0b51de88a9f97a04a9f989ef339081fcc85",
    "labs/world/monitor-motion.js": "6b745545acf1a8636429b09fbbffcde1b630a7b1",
    "labs/world/native-asset-contract.js": "3397fef6f23086f472127424aae5a6e78d963a8a",
    "src/engine/render/scene-v2/atlas-pack.js": "b648685016c6dd7a30d813622b157d21b0589a16",
    "src/engine/render/scene-v2/gpu-backend.js": "3a0494c41de41973265ce2d26226dddf6de9ba1a",
    "labs/world/native-gpu-slice.js": "62e160880998028899b283a8f84a0a4f1ef64a93",
    "labs/world/gpu-native-shapes.js": "f3b3ef39897cdf01283d4e9798cbe657a5e32390",
    "labs/world/gpu-textured-mesh.js": "60852e0dbb0842f130d8f471324c5f70a11dc00e",
    "labs/world/gpu-depth-groups.js": "0031123def87009804ded7797d9503deb8806096",
    "labs/world/gpu-native-stencil-scopes.js": "37015f892f827a557ea7961d4a2c6cfbe8396394",
    "labs/world/gpu-scoped-command-pass.js": "8a87fa183235d74d68f9252c93b6e2578da2f988",
    "labs/world/gpu-native-target-owner.js": "14737f010b4a74fb0d2732def42a371a31c0ede5",
    "labs/world/painter-slots.js": "e5547e617d4dbb8d65821251a834addc98c7b00f",
    "labs/world/kitchen-gpu-scene.js": "9dd5ad3041907257078ea577fa68ea787d11bcba",
    "src/player/motion/math.js": "b641728212f7b912a304153e20026c4da95afc0a",
    "src/player/motion/facing.js": "2898161a5bcdee6ca1e97b769da2182ae7ada3da",
    "src/engine/scene/scene-layout-model.js": "8428d777c502192c6069987ebce90bcd44e7c4c8",
    "src/engine/scene/contact-query.js": "c2bffaa4de46e245317a528093d31626fdc7bee2",
    "src/player/effects/trails.js": "ca6d1847eafee58d2620834695f8234b3835d769",
    "src/engine/render/scene-v2/gpu-world-live-cache.js": "fc08432d923541b2d3a1157595818b3db55c32d9",
    "src/engine/render/canvas-context.js": "e561997e5334791cd8d6c8662a587fbf40cb79b4",
    "src/engine/render/scene-v2/retained-scene.js": "ca3bb797095d781789daf4e23ba8ea9f1db25c95",
    "src/engine/render/scene-v2/direct-composite.js": "cb82983e361c38ac018920a19775b8f907508593",
    "src/rooms/exterior/windmill-motion.js": "8380a245208e4a894f6f1730811088ad2cee813d",
    "labs/world/kitchen-actors.js": "f29ff2c53b93b79342ecf49c0273f1982aac1939",
    "labs/world/lounge-cat.js": "f4d7601174ab370ad2692db66a851a102efad722",
    "labs/world/stool-atlas.js": "19a9738a2e5b88c732dacf00c13cdd80cf4d6d9e",
    "labs/world/trimmed-atlas.js": "c1996e15afa84cf4f58c972833eba118da732d1b",
    "src/engine/render/scene-v2/gpu-world-retention.js": "069d740fa7d50a23eee4797fc9c5ac8e2b6c3a67",
    "src/engine/render/scene-v2/gpu-world-cache-layout.js": "ab628ad13b71971ef90a2f3e1bc7b0708166d3c9",
    "src/engine/render/scene-v2/gpu-static-runs.js": "47e6e0179bffeaa91b8206879591ce997dfe9f22",
    "src/engine/render/scene-v2/gpu-world-cache-shader.js": "41b7170261c3a356071d970816eb78c6a974a42c",
    "src/app/runtime-options.js": "f858daffc806133ab4e991cbffadfc877db718ad",
    "src/engine/render/adaptive-context.js": "5a370eb8525e6c737e1d24bb9f7e1aff28ce8711",
    "src/rooms/kitchen/bistro-art-data.js": "b8bae6d8f44a63dd5e8b2f8bc90a28b1846d5e7a",
    "labs/world/wii-motion.js": "d3367d84b5e9b71534252d808393c712301a9fd1",
    "src/player/interactions/seats.js": "ccd44a26a6ce5b0d77077745810836badf45616c"
}
EXTRA_PINS={
    "labs/world/native-desk-fixture.html": "f034ea9aea9b08a97b85bc17af812cf13b16bdc8",
    "tools/world/materialize-frozen-art.py": "fe7f8c270a6aa7b1eff02da5a6d73d7b23a250e5",
    "labs/world/art/frozen-c75/full-world-manifest.json": "c9703acd140ad2f26f8ba73a07d610adad5cdfb0",
    "package.json": "11c2de6efcbdd917a8d765c07699c3f085b9ec2f",
    "package-lock.json": "01c91d4e7dcfcb5897fced4ef35205cc8eaee6e7",
    "requirements-dev.txt": "a361fc3e1d9f456cab5fbc1336d0b11e5378091f"
}
CURRENT_CONSUMER_PINS={
    "labs/world/native-scene-order.js": "59e5f72eba83ff6b558998ba54e2a8b7a81c5b9e",
    "labs/world/pond-gpu.js": "74f889674acca2d64c5540fd6e22cd255b31891a",
    "labs/world/gpu-atlas-actors.js": "aa68d5af522c6f6b83add44d4bdb1da8e5ff2bf9",
    "labs/world/gpu-blossom.js": "eaf1efdaa3112e6db3c269d1ed518809ed5c7c93",
    "labs/world/painter-slots.js": "e5547e617d4dbb8d65821251a834addc98c7b00f"
}
ART_SHA="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
BUNDLE_SHA="08fbdab5fc33dcd02ce76da7d70c42458500e5955a09bdc5ff0e7c3d2b5e027c"
BUNDLE_BYTES=120430
HTML_SHA="594b8e592a110f5568a566a2a775b5fc4a7be204142d5ff03d08e6400340d96e"
STAGE_SHA="071a158d40aab3440346ec3ec1a66fea510beaf56659123382bf51ffaaf715e1"
STAGE_BYTES=10730578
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
def scope_proof(stage):
    # Exactly selected desk ROI. No omitted dynamic world actor or later
    # static plate with nonzero alpha may silently affect this fixture.
    m=json.loads((stage/"test/world.json").read_bytes());l,t,r,b=890,353,1120,520
    intersect=lambda x,y,w,h:x<r and x+w>l and y<b and y+h>t
    overlaps=sorted(k for k,v in m["boxes"].items() if len(v)==4 and intersect(*v))
    require(overlaps==["desk-chair-model"],"Other authored actor intersects desk ROI")
    omitted={};selected={"base-0","base-consolidated-0","table-consolidated-2"}
    for name,L,T,R,B in m["layers"]:
        if name=="player" or name in selected:continue
        im=Image.open(stage/("test/"+name+".webp")).convert("RGBA")
        # Source plate affine in original world.js, expanded by one source
        # native pixel to cover bilinear/fractional edge sampling.
        x0=max(0,math.floor((l+28)*1.5-L)-1);x1=min(im.width,math.ceil((r+28)*1.5-L)+1)
        y0=max(0,math.floor((t+53)*1.5-T)-1);y1=min(im.height,math.ceil((b+53)*1.5-T)+1)
        peak=im.getchannel("A").crop((x0,y0,x1,y1)).getextrema()[1] if x1>x0 and y1>y0 else 0
        require(peak==0,"Omitted static plate intersects desk ROI "+name);omitted[name]=peak
    # Special c75 monitor ink has a crop outside map.boxes. Original lower
    # chart crop is y301+(54+91)*66/191=351.1047; one source pixel guard.
    monitor_bottom=301+max((y+h)*66/191 for x,y,w,h in [(50,54,79,91),(205,24,86,85),(373,36,85,88)])
    require(monitor_bottom+1<t,"Monitor crop overlaps desk ROI")
    return {"worldROI":[l,t,r,b],"overlappingActorBoxes":overlaps,"omittedStaticAlphaPeaks":omitted,"selectedStaticPlates":sorted(selected),"monitorBottom":monitor_bottom,"sourceProofOnly":True}
def stage(repo,out):
    repo=repo.resolve();out=out.absolute()
    require(not out.exists() and not out.is_symlink(),"Fresh output root required")
    for p,h in {**GRAPH_PINS,**EXTRA_PINS,**CURRENT_CONSUMER_PINS}.items():require(blob(regular(repo,p))==h,"Source blob drift "+p)
    manifest=regular(repo,"labs/world/art/frozen-c75/full-world-manifest.json")
    require(sha(manifest)==ART_SHA,"Wrong canonical frozen art manifest")
    frozen=json.loads(manifest);require(len(frozen["files"])==83,"Wrong frozen art path count")
    out.mkdir();stage=out/"stage"
    material=subprocess.run([sys.executable,str(repo/"tools/world/materialize-frozen-art.py"),str(repo),str(stage)],cwd=repo,check=True,capture_output=True,text=True)
    materialized=json.loads(material.stdout);require(materialized["artPaths"]==83 and materialized["artifactInputs"] is False and materialized["consumerSourcePinsVerified"] is False and materialized["artBytes"]==10575045 and materialized["assetSetSHA256"]=="7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7" and materialized["stageArtManifestSHA256"]=="cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0","Wrong materialized provenance")
    scope=scope_proof(stage)
    p=stage/"native-assets/full-world-manifest.json";p.parent.mkdir(parents=True);p.write_bytes(manifest)
    html=regular(repo,"labs/world/native-desk-fixture.html");require(sha(html)==HTML_SHA,"Fixture HTML drift")
    (stage/"test/native-desk-fixture.html").write_bytes(html)
    js=(
      'import esbuild from "esbuild";'
      'const out=process.argv[1];'
      'const r=await esbuild.build({entryPoints:["labs/world/native-desk-fixture.js"],outfile:out,bundle:true,format:"esm",platform:"browser",target:["es2022"],minify:true,legalComments:"none",sourcemap:false,metafile:true,logLevel:"silent"});'
      'console.log(JSON.stringify({version:esbuild.version,inputs:Object.keys(r.metafile.inputs).sort()}));'
    )
    bundle=stage/"test/native-desk-fixture.js"
    r=subprocess.run(["node","--input-type=module","-e",js,str(bundle)],cwd=repo,check=True,capture_output=True,text=True)
    build=json.loads(r.stdout)
    require(build["version"]=="0.28.2" and set(build["inputs"])==set(GRAPH_PINS),"Bundler or exact source graph drift")
    require(bundle.stat().st_size==BUNDLE_BYTES and sha(bundle.read_bytes())==BUNDLE_SHA,"Exact browser bundle drift")
    rows={r["destination"]:(r["sha256"],r["bytes"]) for r in frozen["files"]}
    rows["native-assets/full-world-manifest.json"]=(ART_SHA,len(manifest));rows["test/native-desk-fixture.html"]=(HTML_SHA,len(html));rows["test/native-desk-fixture.js"]=(BUNDLE_SHA,BUNDLE_BYTES)
    actual={p.relative_to(stage).as_posix():(sha(p.read_bytes()),p.stat().st_size) for p in stage.rglob("*") if p.is_file()}
    require(rows==actual and len(rows)==86 and sum(v[1] for v in rows.values())==STAGE_BYTES,"Exact stage inventory mismatch")
    lines="".join(h+"  "+p+"\n" for p,(h,_) in sorted(rows.items(),key=lambda row:PurePosixPath(row[0]).parts)).encode()
    require(sha(lines)==STAGE_SHA,"Expected stage manifest drift")
    (out/"stage.sha256").write_bytes(lines)
    head=subprocess.check_output(["git","rev-parse","HEAD"],cwd=repo,text=True).strip()
    provenance={"sourceCommit":head,"reviewedParent":PARENT,"artifactInputs":False,"sourceBlobPins":GRAPH_PINS,"sourceExtraPins":EXTRA_PINS,"currentConsumerSourcePins":CURRENT_CONSUMER_PINS,"currentConsumerSourcePinsVerified":True,"esbuild":build["version"],"bundleSHA256":BUNDLE_SHA,"bundleBytes":BUNDLE_BYTES,"stageManifestSHA256":STAGE_SHA,"stagePaths":86,"stageBytes":STAGE_BYTES,"frozenArtManifestSHA256":ART_SHA,"materialized":materialized,"scopeProof":scope,"scope":"test-only actual c75 desk source/native sprite-depth GPU correctness","physicalDeviceVerified":False,"performanceMeasured":False,"releaseQualified":False}
    (out/"provenance.json").write_text(json.dumps(provenance,indent=2))
    print(json.dumps(provenance,indent=2))
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("repo",type=Path);a.add_argument("out",type=Path);v=a.parse_args();stage(v.repo,v.out)
