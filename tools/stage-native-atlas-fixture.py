#!/usr/bin/env python3
"""Build one isolated five authored atlas actors diagnostic stage from frozen artifact 18302380345."""
import argparse, hashlib, json, pathlib, re, shutil, stat, subprocess, zipfile

BASE='486f2b56a95c36ffb0446b6155e6ee56c889d532'
ZIP_SHA='8744b805cb70830b0d7587a754f586257dc600d3498e01162aba70e44cfb7016'
MANIFESTS={
 'original.sha256':('bbb348f9ba1a1ebb9785d4503475fe9cee9d885e4b4f6d7e4a767ef9374fc98c',85),
 'pixi.sha256':('ed46c267c5999d88da898212e3b738f757fea8561d6fec0bde5524837d6b2fd2',88),
 'stage.sha256':('3360e3afcb72d8d681eb577db8eb725246d4dcec0fd95e110415604c99431044',91),
}
PINNED={
 'labs/world/gpu-packed-backend.js':'253121ee84b40b4e429074b738cf52eb007d6fa9',
 'labs/world/gpu-simple-atlas.js':'ad24735aa3a9123fdae24d55fed33cee17d4e54a',
 'labs/world/gpu-atlas-actors.js':'4d3ca9a594932c19126b7ef1ff545a1679d42db0',
 'labs/world/gpu-native-vector-witness.js':'41f6fe402678e3485f7e290498131c0a1f6f7257',
 'labs/world/gpu-native-shapes.js':'a71c473b4ecc2a88bf7621c5dd260dbe1df0a638',
 'labs/world/gpu-command-stream.js':'4b726458f66f00b58977503bec249b3d609bdc2e',
 'labs/world/gpu-textured-mesh.js':'60852e0dbb0842f130d8f471324c5f70a11dc00e',
 'labs/world/exterior-atlas.js':'3b5222a165eb9d9fb956bb36075653a51aacb696',
 'labs/world/telescope-atlas.js':'eacd816932f6d1c74c7491eeab32c545b685c25e',
 'labs/world/orrery-atlas.js':'199964a1ea3ddd0f59c12c44a06e7060103593a0',
 'labs/world/wall-clock.js':'8f2f3ebb3d45fe11332c9dfbd34c8f5668d67a73',
 'labs/world/sprite-hit.js':'92b5f0b51de88a9f97a04a9f989ef339081fcc85',
 'src/rooms/library/library.js':'76f2fd419831c0d68277097d10af4dca2c96ce64',
 'labs/world/pixi-native-renderer-shapes.js':'f3098a4d7fac6ebbf63038fff9146dcb56090624',
 'labs/world/atlas-fixture-entry.js':'88ea16ccbf7c7953e23af25c87fd285dae078a1a',
 'labs/world/atlas-native-fixture.html':'53c474cce7974eb74d97c0017994caf73c81e6c1',
}
ALLOWED_ADDITIONS={
 'labs/world/atlas-fixture-entry.js','labs/world/atlas-native-fixture.html',
 'tools/stage-native-atlas-fixture.py','tools/test-native-atlas-fixture.py',
 '.github/workflows/native-atlas-fixture.yml',
}
ASSETS={
 'stage/test/world.json':'2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0',
 'stage/test/exterior-atlas.png':'4bdc08aefaf1a698d2ec07b256b069e09fe3bdccef32107f1f6d7aeba2583d45',
 'stage/test/scope-atlas.png':'4a81b5defbb49759ca59a23b05204fb05c36b93192e91cc30f8b7010ff1952de',
 'stage/test/orrery-atlas.png':'2156e0aaaf1bfde2361d53cf18065581cbebc65a96b25cdec88ce11b6dade228',
 'stage/test/clock-face.png':'a7477a2e33089d8730828fc0eaca380dc3fbe137dc8254451e07535333b6a838',
 'stage/test/city-hit.bin':'5e7375e1ea724d7d29bc25b3aafcd906bd6d15e79b8e55d28617bc263a996baf',
 'stage/test/scope-hit.bin':'55c090970e989dc69f5bce0b4f6aa78f19b543e30c0de959e47d2028cdb234b9',
 'stage/test/orrery-hit.bin':'893cdadf9266e2d0bdeabd4721a6a68be7d518e95a84dc27bb090110dbabd436',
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
 bundle=out/'stage/test/atlas-fixture-entry.bundle.js'
 html=out/'stage/test/atlas-native-fixture.html'
 entry=repo/'labs/world/atlas-fixture-entry.js'
 # Exact project npm lockfile installs esbuild; cross-platform Node API invocation.
 js="const fs=require('fs'),e=require('esbuild');if(e.version!=='0.28.2')throw Error('Wrong esbuild');const x=e.buildSync({entryPoints:[process.argv[1]],outfile:process.argv[2],bundle:true,format:'esm',platform:'browser',target:'es2022',metafile:true});fs.writeFileSync(process.argv[3],JSON.stringify(x.metafile,null,2)+'\\n');"
 subprocess.run(['node','-e',js,str(entry),str(bundle),str(out/'atlas-bundle-metafile.json')],cwd=repo,check=True)
 shutil.copyfile(repo/'labs/world/atlas-native-fixture.html',html)
 for p,h in frozen.items():require(sha((out/p).read_bytes())==h,'Frozen publication changed '+p)
 added={str(p.relative_to(out)).replace('\\','/'):sha(p.read_bytes()) for p in [bundle,html]}
 actual={p.relative_to(out).as_posix() for p in (out/'stage').rglob('*') if p.is_file()}
 require(actual==set(frozen)|set(added),'Unexpected staged paths')
 final={**frozen,**added};manifest=''.join(f'{h}  {p}\n' for p,h in sorted(final.items())).encode()
 (out/'atlas-stage.sha256').write_bytes(manifest)
 result={'source':git(repo,'rev-parse','HEAD'),'base':BASE,'frozenArtifact':18302380345,'frozenZipSHA':ZIP_SHA,'frozenManifest':MANIFESTS['stage.sha256'][0],
  'preservedPaths':len(frozen),'addedPaths':added,'manifest':sha(manifest),'scope':'loopback five authored atlas actors correctness-only fixture','physicalPerformanceVerified':False,'releaseGatePass':False}
 (out/'atlas-provenance.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf8')
 print(json.dumps(result,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--repo',type=pathlib.Path,required=True);p.add_argument('--artifact',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args()
 fixture_stage(a.repo,a.artifact,a.out)
