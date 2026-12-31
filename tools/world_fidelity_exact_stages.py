"""Materialize only two immutable stages; never rebundle or alter runtime."""
import argparse,json,stat,zipfile
from pathlib import Path
from world_noon_stage import digest,parse_manifest,verify_stage,stage_path,require
BASE='e236d8910f7add1a567873c7519e1761fbb806e1'
CAND='c75cf3221d10c9365889d8c5d1638bd71c513ec4'
BASE_ZIP='3a9c3752af1cbe1db3d107c224380a568b7b8ef4bb4eeb446db30cf716f26775'
CAND_ZIP='7b0aa87147a9c9b0e091a80fbd7d3b1610c1cb7b0050e27f8262d7d218024034'
BASE_STAGE='1cb4314be7f091ad658960cc588767c8eee1dae012fd5746e4f351ef96a7f7f4'
CAND_STAGE='bbb348f9ba1a1ebb9785d4503475fe9cee9d885e4b4f6d7e4a767ef9374fc98c'
BASE_JS='f532fd876d1d23658922a74f9abc3079cc3752970fa211b396d8e3a02f9d113c'
CAND_JS='d7a2b6f2e157de436f6c8ed95eeffc232a30b79e6a1022f877d803ef2e3098a0'
BASE_ASSET='31f50df742156a5fee6abba0dd72c001b62efa1cfdda3bcc34bb59b8025453e3'
CAND_ASSET='7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7'
def restore(zip_path,archive,prefix,expected,dest):
 require(digest(zip_path.read_bytes())==archive,'Wrong frozen archive')
 with zipfile.ZipFile(zip_path) as z:
  names=z.namelist();require(len(names)==len(set(names)),'Duplicate archive path')
  raw=z.read(prefix+'/stage.sha256');require(digest(raw)==expected,'Wrong frozen manifest')
  old=parse_manifest(raw)
  require({prefix+'/'+n for n in old}=={n for n in names if n.startswith(prefix+'/stage/') and not n.endswith('/')},'Wrong staged inventory')
  for n,h in old.items():
   entry=z.getinfo(prefix+'/'+n);require(not stat.S_ISLNK(entry.external_attr>>16),'Unexpected symlink')
   data=z.read(entry);require(digest(data)==h,'Wrong frozen bytes '+n)
   path=dest/stage_path(n);path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(data)
  (dest/'stage.sha256').write_bytes(raw)
 return verify_stage(dest,expected)
def safe_point(stage,m,key,filename,anchor):
 l,t,w,h=m[key]['box'];cw,ch=m[key]['size'];raw=(stage/filename).read_bytes()
 require(len(raw)==cw*ch,'Wrong hit mask')
 hits=[(l+(i+.5)*w/cw,t+(j+.5)*h/ch) for j in range(2,ch-2) for i in range(2,cw-2) if all(raw[(j+dy)*cw+i+dx] for dy in (-2,0,2) for dx in (-2,0,2))]
 return min(hits,key=lambda p:(p[0]-anchor[0])**2+(p[1]-anchor[1])**2)
def main(base,candidate,out):
 require(not out.exists(),'Output already exists')
 with zipfile.ZipFile(base) as z:
  p=json.loads(z.read('provenance.json'));require(p['fixedSource']==BASE and p['fixedStage']==BASE_STAGE and p['fixedBuild']==BASE_JS and p['assetSet']==BASE_ASSET,'Wrong e236 provenance')
 with zipfile.ZipFile(candidate) as z:
  p=json.loads(z.read('_stage/provenance.json'));q=p['stages']['candidate']
  require(p['source']==CAND and q['manifest']==CAND_STAGE and q['bundle']==CAND_JS and q['assets']==CAND_ASSET and p['sourceNativeOraclePassed'] is True and p['combinedRuntimeQualified'] is False,'Wrong internal stage provenance')
 b=restore(base,BASE_ZIP,'fixed',BASE_STAGE,out/'baseline')
 c=restore(candidate,CAND_ZIP,'_stage/candidate',CAND_STAGE,out/'candidate')
 require(len(b)==82 and len(c)==85 and set(b)<=set(c),'Wrong stage counts')
 require(set(c)-set(b)=={'stage/test/desk-monitors.webp','stage/test/puppy-alpha.bin','stage/test/puppy.png'},'Wrong additional assets')
 require({k for k in b if b[k]!=c[k]}=={'stage/test/world.js','stage/test/index.html','stage/test/world.json','stage/test/base-consolidated-0.webp','stage/test/table-consolidated-2.webp'},'Wrong changed stage files')
 require(b['stage/test/world.js']==BASE_JS and c['stage/test/world.js']==CAND_JS,'Wrong runtime bundle')
 bmap=json.loads((out/'baseline/stage/test/world.json').read_text());cmap=json.loads((out/'candidate/stage/test/world.json').read_text())
 require(set(cmap)-set(bmap)=={'monitorMotion','rocketMotion','puppyMotion'} and set(bmap)<=set(cmap),'Unexpected map feature additions')
 require({k for k in bmap if bmap[k]!=cmap[k]}=={'boxes','staticMerge','effectSources','painterBands','captureMembers'},'Unexpected map semantic changes')
 require(cmap['monitorMotion'] is True and cmap['rocketMotion']['target']=='rocket' and cmap['puppyMotion']['target']=='puppy','Missing expected authored feature map')
 points={'console':safe_point(out/'baseline/stage/test',bmap['mediaMasks'],'lounge-wii-console','lounge-wii-console-hit.bin',(258,463)),
 'mailbox':safe_point(out/'baseline/stage/test',bmap['mailMasks'],'mailbox','mailbox-hit.bin',(732,668))}
 for key,value in points.items():require(isinstance(value,tuple) and len(value)==2,'Missing hit witness')
 require(points['console']==safe_point(out/'candidate/stage/test',cmap['mediaMasks'],'lounge-wii-console','lounge-wii-console-hit.bin',(258,463)),'Moved Wii hit mask')
 require(points['mailbox']==safe_point(out/'candidate/stage/test',cmap['mailMasks'],'mailbox','mailbox-hit.bin',(732,668)),'Moved mailbox hit mask')
 (out/'points.json').write_text(json.dumps(points,indent=2)+'\n')
 (out/'provenance.json').write_text(json.dumps({'baseline':BASE,'candidate':CAND,'baselineManifest':BASE_STAGE,'candidateManifest':CAND_STAGE,'baselineBuild':BASE_JS,'candidateBuild':CAND_JS,'baselineAssets':BASE_ASSET,'candidateAssets':CAND_ASSET,'physicalDeviceVerified':False,'releaseGatePass':False},indent=2)+'\n')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('baseline',type=Path);p.add_argument('candidate',type=Path);p.add_argument('out',type=Path);a=p.parse_args();main(a.baseline,a.candidate,a.out)
