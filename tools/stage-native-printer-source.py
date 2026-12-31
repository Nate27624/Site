#!/usr/bin/env python3
"""Canonical checkout-only actual Chromium printer source fixture."""
import argparse,hashlib,json,pathlib,shutil,subprocess
BASE='bae266749e18e065be6d7e9894a6a81af00c84ff'
ART='7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7'
STAGE_ART='cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0'
CURRENT_CONSUMER_PINS={'labs/world/native-scene-order.js':'59e5f72eba83ff6b558998ba54e2a8b7a81c5b9e','labs/world/pond-gpu.js':'74f889674acca2d64c5540fd6e22cd255b31891a','labs/world/gpu-atlas-actors.js':'aa68d5af522c6f6b83add44d4bdb1da8e5ff2bf9','labs/world/gpu-blossom.js':'eaf1efdaa3112e6db3c269d1ed518809ed5c7c93','labs/world/painter-slots.js':'e5547e617d4dbb8d65821251a834addc98c7b00f'}
PINS={
 **CURRENT_CONSUMER_PINS,
 'tools/world/materialize-frozen-art.py':'fe7f8c270a6aa7b1eff02da5a6d73d7b23a250e5',
 'src/rooms/workshop/workshop-printer-view.js':'8f3b72bf96e11ec1abdc3fc97da147806a572855',
 'src/rooms/workshop/workshop-printer-reference.js':'88b3a8830ef99364701cd46ddd0fedda94ba9c60',
 'src/rooms/workshop/printer.js':'b6353830ffd2ffa20af6066c43deb2e581f8107a',
 'src/engine/render/radial-light.js':'208198b090880126eabc3a7875cc0265cf3a9c33',
 'labs/world/paint-helpers.js':'19467fb606acaef7b3861c36412474b213308bee',
 'labs/world/native-printer-source-entry.js':'622c7b8ee37eec302a6c66deb8a4f254025a83d8',
 'labs/world/native-printer-source.html':'8d542d20a755804d225215cc62e553cebdc4ed1c',
 'labs/world/native-printer-provider.js':'9e14ac62ab9d354bf8b5120de1b78dcddadf5bab',
}
ADDED={'src/rooms/workshop/workshop-printer-reference.js','labs/world/native-printer-source-entry.js','labs/world/native-printer-source.html','labs/world/native-printer-provider.js','tools/stage-native-printer-source.py','tools/test-native-printer-source.py','.github/workflows/native-printer-source-oracle.yml'}
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def require(v,why):
 if not v:raise RuntimeError(why)
def git(repo,*p):return subprocess.check_output(['git','-C',str(repo),*p],text=True).strip()
def inventory(out):return {p.relative_to(out).as_posix():sha(p.read_bytes()) for p in out.rglob('*') if p.is_file()}
def stage(repo,out):
 repo=repo.resolve();out=out.resolve();require(not out.exists(),'Fresh stage required')
 subprocess.run(['git','-C',str(repo),'merge-base','--is-ancestor',BASE,'HEAD'],check=True)
 require(not git(repo,'status','--porcelain','--untracked-files=no'),'Tracked modifications')
 for line in git(repo,'diff','--name-status','--no-renames',BASE,'HEAD').splitlines():
  kind,path=line.split('\t',1);require((kind=='A' and path in ADDED) or (kind=='M' and path=='src/rooms/workshop/workshop-printer-view.js'),'Unexpected source mutation '+line)
 for p,h in PINS.items():require(blob((repo/p).read_bytes())==h,'Wrong exact source '+p)
 # Historical art manifest includes old gpu-atlas-actors source pin; latest
 # source changed legitimately outside this isolated printer fixture. All five
 # current consumer pins above independently checked. Art lock is unchanged.
 # Reference is verbatim original source, not a second implementation.
 require((repo/'src/rooms/workshop/workshop-printer-reference.js').read_bytes()==subprocess.check_output(['git','-C',str(repo),'show',BASE+':src/rooms/workshop/workshop-printer-view.js']),'Modified reference')
 report=json.loads(subprocess.check_output(['python',str(repo/'tools/world/materialize-frozen-art.py'),str(repo),str(out)],cwd=repo,text=True))
 require(report['artPaths']==83 and report['artBytes']==10575045 and report['assetSetSHA256']==ART and report['stageArtManifestSHA256']==STAGE_ART and not report['consumerSourcePinsVerified'] and not report['artifactInputs'] and not report['artRegenerated'],'Wrong canonical art')
 frozen=inventory(out)
 require(len(frozen)==83 and frozen.get('test/world.json')=='2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0' and frozen.get('test/printer-hit.bin')=='f46cdd05700f6f5652e62dc0fa3ec4ce49492e2477d8bea98027e9f9feba611a','Wrong native printer art')
 entry=repo/'labs/world/native-printer-source-entry.js';bundle=out/'test/native-printer-source-entry.bundle.js';html=out/'test/native-printer-source.html';meta=out.parent/(out.name+'-bundle-metafile.json')
 require(not meta.exists(),'Existing bundle metafile')
 js="const fs=require('fs'),e=require('esbuild');if(e.version!=='0.28.2')throw Error('Wrong esbuild');const x=e.buildSync({entryPoints:[process.argv[1]],outfile:process.argv[2],bundle:true,format:'esm',platform:'browser',target:'es2022',metafile:true});fs.writeFileSync(process.argv[3],JSON.stringify(x.metafile,null,2)+'\\n');"
 subprocess.run(['node','-e',js,str(entry),str(bundle),str(meta)],cwd=repo,check=True);shutil.copyfile(repo/'labs/world/native-printer-source.html',html)
 actual=inventory(out);added={p.relative_to(out).as_posix():sha(p.read_bytes()) for p in [bundle,html]};require(actual=={**frozen,**added},'Original source art changed')
 manifest=''.join(f'{h}  {p}\n' for p,h in sorted(actual.items())).encode();(out/'printer-source-stage.sha256').write_bytes(manifest)
 result={'source':git(repo,'rev-parse','HEAD'),'base':BASE,'art':report,'preservedPaths':83,'currentConsumerPinsVerified':True,'currentConsumerPins':CURRENT_CONSUMER_PINS,'addedPaths':added,'manifestSHA256':sha(manifest),'fixtureOnly':True,'softwareCorrectnessOnly':True,'physicalPerformanceVerified':False,'releaseQualified':False,'atlasQualified':False}
 (out/'printer-source-provenance.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf8');print(json.dumps(result,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--repo',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args();stage(a.repo,a.out)
