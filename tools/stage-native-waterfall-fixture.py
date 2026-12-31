#!/usr/bin/env python3
"""Build one isolated lower-waterfall diagnostic stage from frozen artifact 18302380345."""
import argparse, hashlib, json, pathlib, re, shutil, stat, subprocess, zipfile

BASE='a6a3d9dec22f540336bfc8d611841a1e43803e0d'
ZIP_SHA='8744b805cb70830b0d7587a754f586257dc600d3498e01162aba70e44cfb7016'
MANIFESTS={
 'original.sha256':('bbb348f9ba1a1ebb9785d4503475fe9cee9d885e4b4f6d7e4a767ef9374fc98c',85),
 'pixi.sha256':('ed46c267c5999d88da898212e3b738f757fea8561d6fec0bde5524837d6b2fd2',88),
 'stage.sha256':('3360e3afcb72d8d681eb577db8eb725246d4dcec0fd95e110415604c99431044',91),
}
PINNED={
 'labs/world/gpu-packed-backend.js':'f8156abee9652a19fa9b89a93770911a020d02df',
 'labs/world/gpu-textured-mesh.js':'60852e0dbb0842f130d8f471324c5f70a11dc00e',
 'labs/world/waterfall-gpu.js':'62c1cd63276331b16129e846be13f4da8056ba46',
 'labs/world/waterfall-fixture.js':'c02521d2208679b9d108e1c0197e65e8898658d7',
 'labs/world/pixi-native-renderer-shapes.js':'f3098a4d7fac6ebbf63038fff9146dcb56090624',
 'labs/world/waterfall-fixture-entry.js':'0e65c3ab269341c0ef127528f3861b4aeab9c290',
 'labs/world/waterfall-native-fixture.html':'2dcc6702484b0c0d3b29d19db96fb6556a63c3b3',
}
ALLOWED_ADDITIONS={
 'labs/world/waterfall-fixture-entry.js','labs/world/waterfall-native-fixture.html',
 'tools/stage-native-waterfall-fixture.py','tools/test-native-waterfall-fixture.py',
 '.github/workflows/native-waterfall-fixture.yml',
}
ASSETS={
 'stage/test/world.json':'2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0',
 'stage/assets/layered/sky.webp':'89d1d7d6e8ba25e8a73052bad11d002be57f082e218da30ea29bf5a7821e2458',
 'stage/test/base-consolidated-0.webp':'9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3',
 'stage/test/pond-0.webp':'a3ed2bce1a9f88876223cf6c95c4ebf17c9c366a21121aedd97607c1e764d364',
 'stage/test/pond-1.webp':'de6b19e1c61a4b9e6d6491a155677f6586d7222b3b67249213c11e9b1a38d74d',
 'stage/assets/layered/prepared-waterfall/waterfall-veil.png':'ba2155b74d876c8cca8c78d5d2334da7d23df6ee6c148caa0626021f8bed93b8',
 'stage/assets/layered/prepared-waterfall/waterfall-streaks.png':'29a1936a3a913c04cbb972f55151b4b0313ee51d9d9f75cf2f4842dde479574b',
 'stage/test/table-consolidated-2.webp':'7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425',
}
def sha(b):return hashlib.sha256(b).hexdigest()
def git_blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def require(v,message):
 if not v:raise RuntimeError(message)
def git(repo,*p):return subprocess.check_output(['git','-C',str(repo),*p],text=True).strip()
def parse_manifest(b,count):
 m={}
 for line in b.decode().splitlines():
  h,n=line.split(maxsplit=1)
  require(re.fullmatch('[a-f0-9]{64}',h) is not None and n.startswith('stage/') and n not in m,'Bad manifest entry')
  m[n]=h
 require(len(m)==count,'Manifest count mismatch')
 return m
def fixture_stage(repo,artifact,out):
 repo=repo.resolve();artifact=artifact.resolve();out=out.resolve()
 require(not out.exists(),'Destination exists; refusing replacement')
 subprocess.run(['git','-C',str(repo),'merge-base','--is-ancestor',BASE,'HEAD'],check=True)
 require(not git(repo,'status','--porcelain','--untracked-files=no'),'Tracked checkout modifications')
 for line in git(repo,'diff','--name-status','--no-renames',BASE,'HEAD').splitlines():
  kind,path=line.split('\t',1);require(kind=='A' and path in ALLOWED_ADDITIONS,'Unexpected source mutation '+line)
 for p,expected in PINNED.items():require(git_blob((repo/p).read_bytes())==expected,'Wrong source blob '+p)
 require(sha(artifact.read_bytes())==ZIP_SHA,'Wrong frozen artifact ZIP')
 with zipfile.ZipFile(artifact) as z:
  names=z.namelist();require(len(names)==len(set(names))==95,'Unexpected ZIP entries')
  for info in z.infolist():
   p=pathlib.PurePosixPath(info.filename)
   require(not p.is_absolute() and '..' not in p.parts and '\\' not in info.filename and not stat.S_ISLNK((info.external_attr>>16)&0xffff),'Unsafe ZIP entry')
  prov=json.loads(z.read('provenance.json'))
  require(prov['source']=='78044fdb78fd7c31cfc732e3292e629230dfd996' and prov['manifest']==MANIFESTS['stage.sha256'][0] and prov['originalManifest']==MANIFESTS['original.sha256'][0] and prov['pixiManifest']==MANIFESTS['pixi.sha256'][0],'Frozen provenance mismatch')
  manifests={}
  for n,(h,count) in MANIFESTS.items():
   b=z.read(n);require(sha(b)==h,'Wrong manifest '+n);m=parse_manifest(b,count)
   for p,d in m.items():require(sha(z.read(p))==d,'Frozen file mismatch '+p)
   manifests[n]=m
  frozen=manifests['stage.sha256']
  require(set(names)==set(frozen)|set(MANIFESTS)|{'provenance.json'},'Unexpected frozen files')
  for m in [manifests['original.sha256'],manifests['pixi.sha256']]:
   require(all(frozen.get(p)==h for p,h in m.items()),'Original stage path changed')
  for p,h in ASSETS.items():require(frozen.get(p)==h,'Wrong fixture asset '+p)
  out.mkdir(parents=True);z.extractall(out)
 bundle=out/'stage/test/waterfall-fixture-entry.bundle.js'
 html=out/'stage/test/waterfall-native-fixture.html'
 entry=repo/'labs/world/waterfall-fixture-entry.js'
 # Exact project npm lockfile installs esbuild; cross-platform Node API invocation.
 js="const fs=require('fs'),e=require('esbuild');if(e.version!=='0.28.2')throw Error('Wrong esbuild');const x=e.buildSync({entryPoints:[process.argv[1]],outfile:process.argv[2],bundle:true,format:'esm',platform:'browser',target:'es2022',metafile:true});fs.writeFileSync(process.argv[3],JSON.stringify(x.metafile,null,2)+'\\n');"
 subprocess.run(['node','-e',js,str(entry),str(bundle),str(out/'waterfall-bundle-metafile.json')],cwd=repo,check=True)
 shutil.copyfile(repo/'labs/world/waterfall-native-fixture.html',html)
 for p,h in frozen.items():require(sha((out/p).read_bytes())==h,'Frozen publication changed '+p)
 added={str(p.relative_to(out)).replace('\\','/'):sha(p.read_bytes()) for p in [bundle,html]}
 actual={p.relative_to(out).as_posix() for p in (out/'stage').rglob('*') if p.is_file()}
 require(actual==set(frozen)|set(added),'Unexpected staged paths')
 final={**frozen,**added};manifest=''.join(f'{h}  {p}\n' for p,h in sorted(final.items())).encode()
 (out/'waterfall-stage.sha256').write_bytes(manifest)
 result={'source':git(repo,'rev-parse','HEAD'),'base':BASE,'frozenArtifact':18302380345,'frozenZipSHA':ZIP_SHA,'frozenManifest':MANIFESTS['stage.sha256'][0],
  'preservedPaths':len(frozen),'addedPaths':added,'manifest':sha(manifest),'scope':'loopback lower-waterfall correctness-only fixture','physicalPerformanceVerified':False,'releaseGatePass':False}
 (out/'waterfall-provenance.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf8')
 print(json.dumps(result,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--repo',type=pathlib.Path,required=True);p.add_argument('--artifact',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args()
 fixture_stage(a.repo,a.artifact,a.out)
