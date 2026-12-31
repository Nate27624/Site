#!/usr/bin/env python3
"""Build one isolated four-slot mailbox diagnostic from the canonical source-only 83-art checkout."""
import argparse, hashlib, json, pathlib, re, shutil, subprocess, sys

BASE='5aa1e65500330e2150a36abade6bfd24605f95c7'
ART_MANIFEST='2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630'
ASSET_SET='7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7'
STAGE_ART_SET='cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0'
ART_BYTES=10575045
ART_LOCK='labs/world/art/frozen-c75/full-world-manifest.json'
PINNED={
 'tools/world/materialize-frozen-art.py':'fe7f8c270a6aa7b1eff02da5a6d73d7b23a250e5',
 'tools/native-pixi-kitchen/materialize-art.py':'c54f96f941bb97533888d97274eb8672f947e1bf',
 'labs/world/art/frozen-c75/full-world-manifest.json':'c9703acd140ad2f26f8ba73a07d610adad5cdfb0',
 'labs/world/native-mailbox-provider.js':'e5429e369c357ffb2e1538809db8ae9cd8553034',
 'labs/world/native-ui-bridge.js':'7addff24262c84b504f830603eaf5ce809d80be0',
 'labs/world/gpu-packed-backend.js':'67313862938ee4b3893909bb4527bdf33c37b8d2',
 'labs/world/gpu-command-stream.js':'69f12404dc14c17ab26f2ee8d55305f34b1d528b',
 'labs/world/gpu-native-shapes.js':'a71c473b4ecc2a88bf7621c5dd260dbe1df0a638',
 'labs/world/gpu-textured-mesh.js':'60852e0dbb0842f130d8f471324c5f70a11dc00e',
 'labs/world/gpu-depth-groups.js':'0031123def87009804ded7797d9503deb8806096',
 'labs/world/native-gpu-slice.js':'62e160880998028899b283a8f84a0a4f1ef64a93',
 'labs/world/pixi-native-renderer-shapes.js':'f3098a4d7fac6ebbf63038fff9146dcb56090624',
 'labs/world/painter-slots.js':'e5547e617d4dbb8d65821251a834addc98c7b00f',
 'labs/world/paint-helpers.js':'19467fb606acaef7b3861c36412474b213308bee',
 'src/rooms/mailbox/mailbox.js':'819df9c15cf4be68ed56cd613edb7fa48f06e5a4',
 'labs/world/art/native-mailbox-glyphs/manifest.json':'95baa53e624f49008dc81b6bc73cf31151fe4b9e',
 'labs/world/mailbox-fixture-entry.js':'b3d17e8d950882221e1d514a82e65da494dbe34e',
 'labs/world/mailbox-native-fixture.html':'fdfc9606c7baadd421311ff945a4615f8f699f1e',
}
ALLOWED_ADDITIONS={
 'labs/world/mailbox-fixture-entry.js','labs/world/mailbox-native-fixture.html',
 'tools/stage-native-mailbox-fixture.py','tools/test-native-mailbox-fixture.py',
 '.github/workflows/native-mailbox-fixture-canonical.yml',

}
ASSETS={
 'stage/test/world.json':'2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0',
 'stage/test/mailbox.png':'37919e618ada78a7a95d95c6af14babcdf389644ba8e6d47a5e9af342513b906',
 'stage/test/mail-door.png':'077375a4d66225c7ece052cc2d124b5ceec5043b46ed2d5437a25ceb5391290f',
 'stage/test/mailbox-hit.bin':'b52640b5a18a80dac48ce00282544c116c8d002a1f573ca9c8b0ff82bdadf60b',
 'stage/test/mail-door-hit.bin':'08e10c03d7f13d2b0ff3337655eadeb5230028cd880fd730fc1bddacb60a1b50',
 'stage/test/mail-post-hit.bin':'26542d4b4df29a0ddbf5387c3c40579777e7648239c7fef011591ac26905b9f3',
 'stage/test/mail-garden-hit.bin':'8fc0d5aba7e4b2a46d84fc080597ee91ee22d5f6ac7c375e4762f77be9be9dda',
}
GLYPH_SHA='6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d'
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
 bundle=out/'stage/test/mailbox-fixture-entry.bundle.js'
 html=out/'stage/test/mailbox-native-fixture.html'
 entry=repo/'labs/world/mailbox-fixture-entry.js'
 # Exact project npm lockfile installs esbuild; cross-platform Node API invocation.
 js="const fs=require('fs'),e=require('esbuild');if(e.version!=='0.28.2')throw Error('Wrong esbuild');const x=e.buildSync({entryPoints:[process.argv[1]],outfile:process.argv[2],bundle:true,format:'esm',platform:'browser',target:'es2022',metafile:true});fs.writeFileSync(process.argv[3],JSON.stringify(x.metafile,null,2)+'\\n');"
 subprocess.run(['node','-e',js,str(entry),str(bundle),str(out/'mailbox-bundle-metafile.json')],cwd=repo,check=True)
 shutil.copyfile(repo/'labs/world/mailbox-native-fixture.html',html)
 for p,h in frozen.items():require(sha((out/p).read_bytes())==h,'Frozen publication changed '+p)
 glyph_source=repo/'labs/world/art/native-mailbox-glyphs'
 glyph_dest=out/'stage/test/mail-glyphs';glyph_dest.mkdir()
 b=(glyph_source/'manifest.json').read_bytes();require(sha(b)==GLYPH_SHA,'Wrong glyph manifest')
 glyphs=json.loads(b)['glyphs'];require(len(glyphs)==12 and sum(v['bytes'] for v in glyphs.values())==10849,'Wrong glyph inventory')
 glyph_paths=[glyph_dest/'manifest.json'];glyph_paths[0].write_bytes(b)
 for name,meta in glyphs.items():
  require(re.fullmatch('mail-glyph-[a-z-]+',name) is not None,'Invalid glyph name')
  image=(glyph_source/(name+'.png')).read_bytes()
  require(sha(image)==meta['sha256'] and len(image)==meta['bytes'] and meta['alphaRoundtripPeak']==0 and meta['premulRoundtripPeak']==0,'Immutable glyph mismatch '+name)
  dst=glyph_dest/(name+'.png');dst.write_bytes(image);glyph_paths.append(dst)
 added={p.relative_to(out).as_posix():sha(p.read_bytes()) for p in [bundle,html,*glyph_paths]}
 actual={p.relative_to(out).as_posix() for p in (out/'stage').rglob('*') if p.is_file()}
 require(actual==set(frozen)|set(added),'Unexpected staged paths')
 final={**frozen,**added};manifest=''.join(f'{h}  {p}\n' for p,h in sorted(final.items())).encode()
 (out/'mailbox-stage.sha256').write_bytes(manifest)
 result={'source':git(repo,'rev-parse','HEAD'),'base':BASE,'canonicalArtManifest':ART_MANIFEST,'assetSetSHA256':ASSET_SET,'stageArtManifestSHA256':STAGE_ART_SET,'artBytes':ART_BYTES,'artifactInputs':False,
  'preservedPaths':len(frozen),'addedPaths':added,'manifest':sha(manifest),'scope':'loopback four authored mailbox slots correctness-only fixture','physicalPerformanceVerified':False,'releaseGatePass':False}
 (out/'mailbox-provenance.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf8')
 print(json.dumps(result,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--repo',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args()
 fixture_stage(a.repo,a.out)
