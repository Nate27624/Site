#!/usr/bin/env python3
"""Checkout-only actual Chromium bounded CRT diagnostic; no runtime deploy."""
import argparse,hashlib,json,pathlib,shutil,subprocess
BASE='bae266749e18e065be6d7e9894a6a81af00c84ff'
ART='7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7'
STAGE_ART='cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0'
CURRENT_CONSUMER_PINS={"labs/world/native-scene-order.js":"59e5f72eba83ff6b558998ba54e2a8b7a81c5b9e","labs/world/pond-gpu.js":"74f889674acca2d64c5540fd6e22cd255b31891a","labs/world/gpu-atlas-actors.js":"aa68d5af522c6f6b83add44d4bdb1da8e5ff2bf9","labs/world/gpu-blossom.js":"eaf1efdaa3112e6db3c269d1ed518809ed5c7c93","labs/world/painter-slots.js":"e5547e617d4dbb8d65821251a834addc98c7b00f"}
PINS={**CURRENT_CONSUMER_PINS,
 'tools/world/materialize-frozen-art.py':'fe7f8c270a6aa7b1eff02da5a6d73d7b23a250e5',
 'src/rooms/lounge/media.js':'c69a7e92ea24396e151d8723fc77b025dcd7d061',
 'src/rooms/lounge/media-reference.js':'7c0e54426481ff38dfde9e147aac348ab122f55c',
 'labs/world/wii-props.js':'47e45c75f39f7e0322e116a5a1dc5e2137185ee9',
 'labs/world/wii-props-reference.js':'d67d26447b9ff6715693bc1b561db92b35eb68a3',
 'labs/world/wii-motion.js':'d3367d84b5e9b71534252d808393c712301a9fd1',
 'labs/world/lounge-cat.js':'f4d7601174ab370ad2692db66a851a102efad722',
 'labs/world/stool-atlas.js':'19a9738a2e5b88c732dacf00c13cdd80cf4d6d9e',
 'src/player/interactions/seats.js':'ccd44a26a6ce5b0d77077745810836badf45616c',
 'labs/world/native-vector-recorder.js':'d5de79d35d6f6c4340b81c44eefbaf89e5358ca2',
 'labs/world/native-lounge-media-provider.js':'7ebba33b07f1f3eb851f3ab29e4e08e4fb900265',
 'labs/world/gpu-crt-texture-bridge.js':'986e244174469fc5be0d3323e77e5fbc64693b9c',
 'labs/world/gpu-native-target-owner.js':'14737f010b4a74fb0d2732def42a371a31c0ede5',
 'labs/world/gpu-packed-backend.js':'398636a48db96f92b5855e400021274d872e3808',
 'labs/world/gpu-scoped-command-pass.js':'4a6ff386667c34185dea6e2298379da52d636bac',
 'src/engine/render/scene-v2/gpu-backend.js':'3a0494c41de41973265ce2d26226dddf6de9ba1a',
 'labs/world/native-crt-source-entry.js':'b206666ccb95b49fc02f52a2ec49ef8c386c759b',
 'labs/world/native-crt-source.html':'d1073e75a345135bfa88629689c0829ffc441308'}
MODIFIED={'src/rooms/lounge/media.js','labs/world/wii-props.js','labs/world/gpu-packed-backend.js','labs/world/gpu-scoped-command-pass.js'}
ADDED={'src/rooms/lounge/media-reference.js','labs/world/wii-props-reference.js','labs/world/native-vector-recorder.js','labs/world/native-lounge-media-provider.js','labs/world/gpu-crt-texture-bridge.js','labs/world/native-crt-source-entry.js','labs/world/native-crt-source.html','tools/stage-native-crt-source.py','tools/test-native-crt-source.py','.github/workflows/native-crt-source-oracle.yml'}
ASSETS={
 'test/world.json':'2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0',
 'test/mountain-screen-hit.bin':'350d2fc3e62abbdb292c11fa39dc819d08dcd2150b909f71b362521e90ee8f23',
 'test/lounge-wii-console-hit.bin':'778f9d3160471c89a342d0a71273206d03e2fa6c2c2fba35be98fe30f3927af6',
 'test/media-console-hit.bin':'fbe2d0bd2305cad065eedc9f6cbfb2b4d35ed1ec48d814b5b4b3f41d592ce7e2'}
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
  kind,p=line.split('\t',1);require((kind=='A' and p in ADDED) or (kind=='M' and p in MODIFIED),'Unexpected source mutation '+line)
 for p,h in PINS.items():require(blob((repo/p).read_bytes())==h,'Wrong exact source '+p)
 for original,ref in [('src/rooms/lounge/media.js','src/rooms/lounge/media-reference.js'),('labs/world/wii-props.js','labs/world/wii-props-reference.js')]:
  require((repo/ref).read_bytes()==subprocess.check_output(['git','-C',str(repo),'show',BASE+':'+original]),'Modified original reference '+ref)
 # Canonical immutable art checks; the now-evolved current consumer pins
 # above replace only the old historical manifest consumer source check.
 report=json.loads(subprocess.check_output(['python',str(repo/'tools/world/materialize-frozen-art.py'),str(repo),str(out)],cwd=repo,text=True))
 require(report['artPaths']==83 and report['artBytes']==10575045 and report['assetSetSHA256']==ART and report['stageArtManifestSHA256']==STAGE_ART and not report['consumerSourcePinsVerified'] and not report['artifactInputs'] and not report['artRegenerated'],'Wrong canonical art')
 frozen=inventory(out);require(len(frozen)==83 and all(frozen.get(k)==v for k,v in ASSETS.items()),'Wrong original CRT source art')
 entry=repo/'labs/world/native-crt-source-entry.js';bundle=out/'test/native-crt-source-entry.bundle.js';html=out/'test/native-crt-source.html';meta=out.parent/(out.name+'-bundle-metafile.json')
 require(not meta.exists(),'Existing bundle metafile')
 js="const fs=require('fs'),e=require('esbuild');if(e.version!=='0.28.2')throw Error('Wrong esbuild');const x=e.buildSync({entryPoints:[process.argv[1]],outfile:process.argv[2],bundle:true,format:'esm',platform:'browser',target:'es2022',metafile:true});fs.writeFileSync(process.argv[3],JSON.stringify(x.metafile,null,2)+'\\n');"
 subprocess.run(['node','-e',js,str(entry),str(bundle),str(meta)],cwd=repo,check=True);shutil.copyfile(repo/'labs/world/native-crt-source.html',html)
 actual=inventory(out);added={p.relative_to(out).as_posix():sha(p.read_bytes()) for p in [bundle,html]};require(actual=={**frozen,**added},'Original source art changed')
 manifest=''.join(f'{h}  {p}\n' for p,h in sorted(actual.items())).encode();(out/'crt-source-stage.sha256').write_bytes(manifest)
 result={'source':git(repo,'rev-parse','HEAD'),'base':BASE,'art':report,'currentConsumerPinsVerified':True,'currentConsumerPins':CURRENT_CONSUMER_PINS,'preservedPaths':83,'addedPaths':added,'manifestSHA256':sha(manifest),'fixtureOnly':True,'softwareCorrectnessOnly':True,'physicalPerformanceVerified':False,'releaseQualified':False,'crtQualified':False}
 (out/'crt-source-provenance.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf8');print(json.dumps(result,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--repo',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args();stage(a.repo,a.out)
