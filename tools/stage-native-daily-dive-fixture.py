#!/usr/bin/env python3
"""Build one isolated Daily Dive DOM diagnostic from the canonical source-only 83-art checkout."""
import argparse, hashlib, json, pathlib, re, shutil, subprocess, sys

BASE='bae266749e18e065be6d7e9894a6a81af00c84ff'
ART_MANIFEST='2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630'
ASSET_SET='7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7'
STAGE_ART_SET='cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0'
ART_BYTES=10575045
ART_LOCK='labs/world/art/frozen-c75/full-world-manifest.json'
PINNED={
 "tools/world/materialize-frozen-art.py": "fe7f8c270a6aa7b1eff02da5a6d73d7b23a250e5",
 "labs/world/art/frozen-c75/full-world-manifest.json": "c9703acd140ad2f26f8ba73a07d610adad5cdfb0",
 "labs/world/gpu-packed-backend.js": "7370c61f041301d9df447816b7534a68481c8917",
 "labs/world/gpu-command-stream.js": "69f12404dc14c17ab26f2ee8d55305f34b1d528b",
 "labs/world/pixi-native-renderer-shapes.js": "f3098a4d7fac6ebbf63038fff9146dcb56090624",
 "labs/world/native-daily-dive.js": "356455bab96135d9a5c9e3d0de25b3d3e69e2450",
 "labs/world/native-ui-bridge.js": "b10bed166a190f56d1a13a579fb25723c3e1acf9",
 "src/ui/daily-deep-dive.js": "014ffcfcf847694fdf00d34867843e35767606aa",
 "labs/world/daily-dive-fixture-entry.js": "946a904a622f97f78e3a81d8494420076b3d8257",
 "labs/world/daily-dive-native-fixture.html": "f306dd02f6af25ac0a94ccd08e492e37a68ea707",
 "tools/test-native-daily-dive-fixture.py": "3d3c9e020db4cd53f06754667096b42465574648",
 "tools/native-daily-dive-source.mjs": "0c8e2ceef8cb76fb1009583d79e12b5d9451faef",
 "src/ui/daily-dive-guide.js": "8b8ca4502ee7570f1fab54322dc51f78ee8de08a",
 "src/ui/daily-dive-view.js": "51a6ca954fcde1949a7f02935d70d3c17c18f3c4",
 "src/ui/daily-dive-spray.js": "1989d877bcfad6c34b541a0df8cb18e320e16307",
 "labs/world/frame-queue.js": "fde246d2092b69c01916141763709827884c5d38",
 "src/player/presentation/cursor-view.js": "bfd3efd60ff6aa97276647b062fdb938d8564e51",
 "src/engine/animation/frame-dispatcher.js": "7c0a56c3d38202d00e7150ef21f8257da5c389fd",
 "src/ui/daily-dive-geometry.js": "2c34e145b8068534c54b2c01c736e0b1f6363de0",
 "src/ui/mailbox.js": "d3d71c54c4ac07dc4434c8a1f00c724de796627c",
 "labs/world/native-mailbox-provider.js": "e5429e369c357ffb2e1538809db8ae9cd8553034",
 "labs/world/player-atlas.js": "392a311d66b33399f0b8e9ae18e06c517c2181f5"
}
ALLOWED_ADDITIONS={
 'labs/world/daily-dive-fixture-entry.js','labs/world/daily-dive-native-fixture.html',
 'tools/stage-native-daily-dive-fixture.py','tools/test-native-daily-dive-fixture.py','tools/native-daily-dive-source.mjs',
 '.github/workflows/native-daily-dive-fixture.yml',
}
ALLOWED_MODIFICATIONS={'labs/world/native-daily-dive.js','labs/world/native-ui-bridge.js','src/ui/daily-deep-dive.js'}
ASSETS={
 "stage/test/world.json": "2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",
 "stage/assets/layered/sky.webp": "89d1d7d6e8ba25e8a73052bad11d002be57f082e218da30ea29bf5a7821e2458",
 "stage/test/base-0.webp": "175653637141293cbd594b7236ef267de7fea0119053b67f222f82c6eb08aaf1",
 "stage/test/base-consolidated-0.webp": "9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3",
 "stage/test/pond-0.webp": "a3ed2bce1a9f88876223cf6c95c4ebf17c9c366a21121aedd97607c1e764d364",
 "stage/test/pond-1.webp": "de6b19e1c61a4b9e6d6491a155677f6586d7222b3b67249213c11e9b1a38d74d",
 "stage/test/house-consolidated-1.webp": "1d1e04c6f163a50a66638e02435770e0f17653b62ac00737431817693a101ca1",
 "stage/test/house-3.webp": "86e9c2f7e845f7bc9c631dcdca47fa2d7f78b7e475ce9dedd2b28f8f681033b7",
 "stage/test/sofa-0.webp": "b66004a172ef105c6df14874469a8a8e9a4404a628acdc73ff83fdb6cc7cba6a",
 "stage/test/table-consolidated-2.webp": "7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425",
 "stage/test/rails-0.webp": "b62d619fc3b5e0912131728b8fe89404e926d4fb8becb3ce6ed7f4e4b79bf061",
 "stage/test/player-compact.webp": "d7d1c69c335ebcbf88492f5157c69a919bb04028404efef59608b16ce9994c4f",
 "stage/assets/fonts/dynapuff-latin.woff2": "4f9a62727b77aa488e270f594ecbae23a385e88167b4df19456b3755602cf2f2",
 "stage/assets/game-icons/globle.svg": "116c1609c236dc7fde5ab5a941f1dbaca3ea10ee6320aeca2b63b71891e4c9b0",
 "stage/assets/game-icons/krillion.png": "c21c48fd31bf0d08449da03b32b3a8f671ca3c7cf0f70d00b3a0878ce4b1bf7f",
 "stage/assets/game-icons/mario-heardle.svg": "dc6abd1c252f484a957109c06150051d42220f52413268e37a420dc266ce197f",
 "stage/assets/game-icons/worldle.png": "663d497cbd6e0293b103a66293c21304cee5b14708db1cb094149e2a479e25e3",
 "stage/test/mail-door-hit.bin": "08e10c03d7f13d2b0ff3337655eadeb5230028cd880fd730fc1bddacb60a1b50",
 "stage/test/mail-garden-hit.bin": "8fc0d5aba7e4b2a46d84fc080597ee91ee22d5f6ac7c375e4762f77be9be9dda",
 "stage/test/mail-post-hit.bin": "26542d4b4df29a0ddbf5387c3c40579777e7648239c7fef011591ac26905b9f3",
 "stage/test/mailbox-hit.bin": "b52640b5a18a80dac48ce00282544c116c8d002a1f573ca9c8b0ff82bdadf60b"
}
def sha(b):return hashlib.sha256(b).hexdigest()
def git_blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def require(v,message):
 if not v:raise RuntimeError(message)
def git(repo,*p):return subprocess.check_output(['git','-C',str(repo),*p],text=True).strip()
def fixture_stage(repo,out):
 repo=repo.resolve();out=out.resolve()
 require(not out.exists(),'Destination exists; refusing replacement')
 subprocess.run(['git','-C',str(repo),'merge-base','--is-ancestor',BASE,'HEAD'],check=True)
 require(not git(repo,'status','--porcelain','--untracked-files=no'),'Tracked checkout modifications')
 for line in git(repo,'diff','--name-status','--no-renames',BASE,'HEAD').splitlines():
  kind,path=line.split('\t',1);require((kind=='A' and path in ALLOWED_ADDITIONS) or (kind=='M' and path in ALLOWED_MODIFICATIONS),'Unexpected source mutation '+line)
 for p,expected in PINNED.items():require(git_blob((repo/p).read_bytes())==expected,'Wrong source blob '+p)
 lock=(repo/ART_LOCK).read_bytes();require(sha(lock)==ART_MANIFEST,'Canonical art lock mismatch')
 art=json.loads(lock);rows=art['files']
 require(len(rows)==83 and sum(r['bytes'] for r in rows)==ART_BYTES,'Canonical art count/bytes')
 frozen={'stage/'+r['destination']:r['sha256'] for r in rows}
 require(len(frozen)==83 and all(frozen.get(p)==h for p,h in ASSETS.items()),'Wrong fixture art pin')
 canonical=''.join(r['sha256']+'  stage/'+r['destination']+'\n' for r in sorted(rows,key=lambda r:pathlib.PurePosixPath(r['destination']).parts)).encode()
 require(sha(canonical)==STAGE_ART_SET,'Wrong canonical stage art manifest')
 # The reviewed full-world source lock materializes only art; no previous JS,
 # HTML, vendor, or timestamp-sensitive workflow artifact enters this build.
 out.mkdir(parents=True)
 materializer=repo/'tools/world/materialize-frozen-art.py'
 proof=json.loads(subprocess.check_output([sys.executable,str(materializer),str(repo),str(out/'stage')],text=True))
 require(proof['artPaths']==83 and proof['artBytes']==ART_BYTES and proof['assetSetSHA256']==ASSET_SET and proof['stageArtManifestSHA256']==STAGE_ART_SET and proof['artifactInputs'] is False and proof['artRegenerated'] is False,'Materializer proof mismatch')
 require(all(proof[k] is False for k in ('combinedRuntimeQualified','physicalDeviceVerified','releaseQualified')),'Unexpected materializer qualification')
 (out/'canonical-art-materialization.json').write_text(json.dumps(proof,indent=2)+'\n',encoding='utf8')
 actual={p.relative_to(out).as_posix():sha(p.read_bytes()) for p in (out/'stage').rglob('*') if p.is_file()}
 require(actual==frozen,'Exact canonical staged art mismatch')
 bundle=out/'stage/test/daily-dive-fixture-entry.bundle.js'
 html=out/'stage/test/daily-dive-native-fixture.html'
 entry=repo/'labs/world/daily-dive-fixture-entry.js'
 # Exact project npm lockfile installs esbuild; cross-platform Node API invocation.
 js="const fs=require('fs'),e=require('esbuild');if(e.version!=='0.28.2')throw Error('Wrong esbuild');const x=e.buildSync({entryPoints:[process.argv[1]],outfile:process.argv[2],bundle:true,format:'esm',platform:'browser',target:'es2022',metafile:true});fs.writeFileSync(process.argv[3],JSON.stringify(x.metafile,null,2)+'\\n');"
 subprocess.run(['node','-e',js,str(entry),str(bundle),str(out/'daily-dive-bundle-metafile.json')],cwd=repo,check=True)
 shutil.copyfile(repo/'labs/world/daily-dive-native-fixture.html',html)
 for p,h in frozen.items():require(sha((out/p).read_bytes())==h,'Frozen publication changed '+p)
 added={p.relative_to(out).as_posix():sha(p.read_bytes()) for p in [bundle,html]}
 actual={p.relative_to(out).as_posix() for p in (out/'stage').rglob('*') if p.is_file()}
 require(actual==set(frozen)|set(added),'Unexpected staged paths')
 final={**frozen,**added};manifest=''.join(f'{h}  {p}\n' for p,h in sorted(final.items())).encode()
 (out/'daily-dive-stage.sha256').write_bytes(manifest)
 result={'source':git(repo,'rev-parse','HEAD'),'base':BASE,'canonicalArtManifest':ART_MANIFEST,'assetSetSHA256':ASSET_SET,'stageArtManifestSHA256':STAGE_ART_SET,'artBytes':ART_BYTES,'artifactInputs':False,
  'preservedPaths':len(frozen),'addedPaths':added,'manifest':sha(manifest),'scope':'loopback original Daily Dive DOM over native static plates correctness-only fixture','physicalPerformanceVerified':False,'releaseGatePass':False}
 (out/'daily-dive-provenance.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf8')
 print(json.dumps(result,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--repo',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args()
 fixture_stage(a.repo,a.out)
