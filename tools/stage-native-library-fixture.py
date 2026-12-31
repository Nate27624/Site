#!/usr/bin/env python3
"""Build one isolated three-slot library diagnostic from the canonical source-only 83-art checkout."""
import argparse, hashlib, json, pathlib, re, shutil, subprocess, sys

BASE='bae266749e18e065be6d7e9894a6a81af00c84ff'
ART_MANIFEST='2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630'
ASSET_SET='7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7'
STAGE_ART_SET='cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0'
ART_BYTES=10575045
ART_LOCK='labs/world/art/frozen-c75/full-world-manifest.json'
PINNED={
 'tools/world/materialize-frozen-art.py':'fe7f8c270a6aa7b1eff02da5a6d73d7b23a250e5',
 'labs/world/art/frozen-c75/full-world-manifest.json':'c9703acd140ad2f26f8ba73a07d610adad5cdfb0',
 'labs/world/gpu-library-provider.js':'bf887a1458d387ec499db594a8ef2a983f7ef739',
 'labs/world/gpu-atlas-actors.js':'aa68d5af522c6f6b83add44d4bdb1da8e5ff2bf9',
 'labs/world/gpu-simple-atlas.js':'6dbcf368bdb4f893becb7a21aa62e2af1e8d0683',
 'labs/world/gpu-native-shapes.js':'f3b3ef39897cdf01283d4e9798cbe657a5e32390',
 'labs/world/gpu-packed-backend.js':'7370c61f041301d9df447816b7534a68481c8917',
 'labs/world/native-shelf-clip.js':'2c673ab94a320a0617a5fcec7cfbd99f091f2b2e',
 'labs/world/gpu-native-stencil-scopes.js':'37015f892f827a557ea7961d4a2c6cfbe8396394',
 'labs/world/gpu-scoped-command-pass.js':'8a87fa183235d74d68f9252c93b6e2578da2f988',
 'labs/world/gpu-command-stream.js':'69f12404dc14c17ab26f2ee8d55305f34b1d528b',
 'labs/world/gpu-native-vector-witness.js':'41f6fe402678e3485f7e290498131c0a1f6f7257',
 'labs/world/pixi-native-renderer-shapes.js':'f3098a4d7fac6ebbf63038fff9146dcb56090624',
 'labs/world/painter-slots.js':'e5547e617d4dbb8d65821251a834addc98c7b00f',
 'labs/world/paint-helpers.js':'19467fb606acaef7b3861c36412474b213308bee',
 'src/rooms/library/library.js':'76f2fd419831c0d68277097d10af4dca2c96ce64',
 'labs/world/library-fixture-entry.js':'c889e939c38b9b022985206583f095b542ea869e',
 'labs/world/library-native-fixture.html':'c1e31058b33ebe5397f7b5972c4d3c1ff7eb5a4a',
}
ALLOWED_ADDITIONS={
 'labs/world/library-fixture-entry.js','labs/world/library-native-fixture.html',
 'tools/stage-native-library-fixture.py','tools/test-native-library-fixture.py',
 '.github/workflows/native-library-fixture.yml',
}
ASSETS={
 'stage/test/world.json':'2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0',
 'stage/assets/layered/sky.webp':'89d1d7d6e8ba25e8a73052bad11d002be57f082e218da30ea29bf5a7821e2458',
 'stage/test/base-0.webp':'175653637141293cbd594b7236ef267de7fea0119053b67f222f82c6eb08aaf1',
 'stage/test/base-consolidated-0.webp':'9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3',
 'stage/test/house-consolidated-1.webp':'1d1e04c6f163a50a66638e02435770e0f17653b62ac00737431817693a101ca1',
 'stage/test/house-3.webp':'86e9c2f7e845f7bc9c631dcdca47fa2d7f78b7e475ce9dedd2b28f8f681033b7',
 'stage/test/shelf-atlas.png':'0ddfee84fc85c3e68adcf3e04d522fb9e274cdfa22c133b2b32a8f042fa56315',
 'stage/test/shelf-source.png':'d2fcec1facaa871358e3d1eead66e55e94525cd9f16ea283367f5ee642f16a05',
 'stage/test/journal-atlas.png':'92815c3c0bee4858ff436d566fce7c1a142588fd9511a1f33d0aaf6d1feb0253',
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
  kind,path=line.split('\t',1);require(kind=='A' and path in ALLOWED_ADDITIONS,'Unexpected source mutation '+line)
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
 bundle=out/'stage/test/library-fixture-entry.bundle.js'
 html=out/'stage/test/library-native-fixture.html'
 entry=repo/'labs/world/library-fixture-entry.js'
 # Exact project npm lockfile installs esbuild; cross-platform Node API invocation.
 js="const fs=require('fs'),e=require('esbuild');if(e.version!=='0.28.2')throw Error('Wrong esbuild');const x=e.buildSync({entryPoints:[process.argv[1]],outfile:process.argv[2],bundle:true,format:'esm',platform:'browser',target:'es2022',metafile:true});fs.writeFileSync(process.argv[3],JSON.stringify(x.metafile,null,2)+'\\n');"
 subprocess.run(['node','-e',js,str(entry),str(bundle),str(out/'library-bundle-metafile.json')],cwd=repo,check=True)
 shutil.copyfile(repo/'labs/world/library-native-fixture.html',html)
 for p,h in frozen.items():require(sha((out/p).read_bytes())==h,'Frozen publication changed '+p)
 added={p.relative_to(out).as_posix():sha(p.read_bytes()) for p in [bundle,html]}
 actual={p.relative_to(out).as_posix() for p in (out/'stage').rglob('*') if p.is_file()}
 require(actual==set(frozen)|set(added),'Unexpected staged paths')
 final={**frozen,**added};manifest=''.join(f'{h}  {p}\n' for p,h in sorted(final.items())).encode()
 (out/'library-stage.sha256').write_bytes(manifest)
 result={'source':git(repo,'rev-parse','HEAD'),'base':BASE,'canonicalArtManifest':ART_MANIFEST,'assetSetSHA256':ASSET_SET,'stageArtManifestSHA256':STAGE_ART_SET,'artBytes':ART_BYTES,'artifactInputs':False,
  'preservedPaths':len(frozen),'addedPaths':added,'manifest':sha(manifest),'scope':'loopback three authored library slots correctness-only fixture','physicalPerformanceVerified':False,'releaseGatePass':False}
 (out/'library-provenance.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf8')
 print(json.dumps(result,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--repo',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args()
 fixture_stage(a.repo,a.out)
