#!/usr/bin/env python3
"""Canonical checkout-only actual Chromium native koi shadow source oracle."""
import argparse,hashlib,json,pathlib,shutil,subprocess

BASE='5aa1e65500330e2150a36abade6bfd24605f95c7'
ART_SET='7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7'
STAGE_ART_SET='cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0'
PINS={
 'tools/world/materialize-frozen-art.py':'fe7f8c270a6aa7b1eff02da5a6d73d7b23a250e5',
 'labs/world/koi-atlas.js':'04f851d07b9b8adf6c37f5e416f0a214309ad127',
 'labs/world/pond-simulation.js':'5b3c67f782873817d6251d3630d51429d3e796fb',
 'src/rooms/pond/pond-art.js':'69157c8867e4ed41a419c9d8261832f49f71bc1c',
 'labs/world/native-shadow-source-entry.js':'9dfe218bebdacfa4461614d8248745e4136d6337',
 'labs/world/native-shadow-source.html':'cc2e59e43dd01e92945b1c2cd7499770a1222165',
}
ALLOWED={
 'labs/world/native-shadow-source-entry.js','labs/world/native-shadow-source.html',
 'tools/stage-native-shadow-source.py','tools/test-native-shadow-source.py',
 'labs/world/gpu-destination-shadow.js','labs/world/gpu-shadow-host.js',
 '.github/workflows/native-shadow-source-oracle.yml',
}
ASSETS={
 'test/world.json':'2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0',
 'test/pond/pond.json':'4c0f159fa968ec4f6379960a6bae94d494d6e3ab4ad6066360ee8d33a4a3a952',
 'test/pond/water-hit.bin':'131134777e8c06b19a8ca203153828833876f0729bcf93a1ef43d5080e62389d',
 'test/pond/orange-atlas.png':'20b3468a77c880df269646c5a6a872c41c37831645ab3d9500a327d654eaae9d',
 'test/pond/blue-atlas.png':'d85fbe152b89ff500f2e974f7a53fd45d49fda64cccd1e828fc5581272aeccf5',
}
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def require(v,why):
 if not v:raise RuntimeError(why)
def git(repo,*p):return subprocess.check_output(['git','-C',str(repo),*p],text=True).strip()
def inventory(out):return {p.relative_to(out).as_posix():sha(p.read_bytes()) for p in out.rglob('*') if p.is_file()}
def stage(repo,out):
 repo=repo.resolve();out=out.resolve();require(not out.exists(),'Fresh stage required')
 subprocess.run(['git','-C',str(repo),'merge-base','--is-ancestor',BASE,'HEAD'],check=True)
 require(not git(repo,'status','--porcelain','--untracked-files=no'),'Tracked checkout modifications')
 for line in git(repo,'diff','--name-status','--no-renames',BASE,'HEAD').splitlines():
  kind,path=line.split('\t',1);require(kind=='A' and path in ALLOWED,'Unexpected source mutation '+line)
 for p,h in PINS.items():require(blob((repo/p).read_bytes())==h,'Wrong exact source '+p)
 # Canonical checkout-only materializer. No historical artifact or downloads.
 cmd=['python',str(repo/'tools/world/materialize-frozen-art.py'),str(repo),str(out),'--verify-consumer']
 report=json.loads(subprocess.check_output(cmd,cwd=repo,text=True))
 require(report['artPaths']==83 and report['artBytes']==10575045 and report['assetSetSHA256']==ART_SET and report['stageArtManifestSHA256']==STAGE_ART_SET and report['consumerSourcePinsVerified'] and not report['artifactInputs'] and not report['artRegenerated'],'Wrong canonical art materialization')
 frozen=inventory(out);require(len(frozen)==83 and all(frozen.get(p)==h for p,h in ASSETS.items()),'Wrong original shadow source art')
 entry=repo/'labs/world/native-shadow-source-entry.js';bundle=out/'test/native-shadow-source-entry.bundle.js';html=out/'test/native-shadow-source.html'
 metafile=out.parent/(out.name+'-bundle-metafile.json')
 require(not metafile.exists(),'Bundle metafile destination exists')
 js="const fs=require('fs'),e=require('esbuild');if(e.version!=='0.28.2')throw Error('Wrong esbuild');const x=e.buildSync({entryPoints:[process.argv[1]],outfile:process.argv[2],bundle:true,format:'esm',platform:'browser',target:'es2022',metafile:true});fs.writeFileSync(process.argv[3],JSON.stringify(x.metafile,null,2)+'\\n');"
 subprocess.run(['node','-e',js,str(entry),str(bundle),str(metafile)],cwd=repo,check=True)
 shutil.copyfile(repo/'labs/world/native-shadow-source.html',html)
 actual=inventory(out);added={bundle.relative_to(out).as_posix():sha(bundle.read_bytes()),html.relative_to(out).as_posix():sha(html.read_bytes())}
 require(actual=={**frozen,**added},'Canonical source files changed')
 manifest=''.join(f'{h}  {p}\n' for p,h in sorted(actual.items())).encode()
 (out/'shadow-source-stage.sha256').write_bytes(manifest)
 result={'source':git(repo,'rev-parse','HEAD'),'base':BASE,'art':report,'preservedPaths':83,'addedPaths':added,'manifestSHA256':sha(manifest),
  'fixtureOnly':True,'softwareCorrectnessOnly':True,'physicalPerformanceVerified':False,'releaseQualified':False,'kernelQualified':False}
 (out/'shadow-source-provenance.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf8')
 print(json.dumps(result,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--repo',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args();stage(a.repo,a.out)
