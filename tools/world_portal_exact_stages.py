"""Materialize immutable c75 and corrected native portal stage; no rebundle."""
import copy,json,zipfile
from pathlib import Path
from world_fidelity_exact_stages import restore,safe_point,CAND as BASE,CAND_ZIP as BASE_ZIP,CAND_STAGE as BASE_STAGE,CAND_JS as BASE_JS,CAND_ASSET as BASE_ASSET
from world_noon_stage import require
CAND="84118c66290d55c334a522c92495ef1f07b64393"
CAND_ZIP="6ae5d664aa6d0b2e80279b5ae438c3853038f271b63aed4785417be2fa814bd4"
CAND_STAGE="36e43c3bcdf1f60bddf12cdf7809b2026217e4689f5ad18c437694c9f4d8451f"
CAND_JS="7a925207842ad0c1224f3fd8f40a07c2e7674db83cb0565e7d1c35a33bcadb87"
CAND_ASSET="b04096bfee4bb21d9f433b4752be7e64d9f03d4d7f962e4389be62ff0a0353e1"
def main(base,candidate,out):
 require(not out.exists(),"Stage already exists")
 with zipfile.ZipFile(candidate)as z:
  p=json.loads(z.read("provenance.json"))
  require(p['source']==CAND and p['base']==BASE and p['baseManifest']==BASE_STAGE and p['capture']==18298174864 and p['manifest']==CAND_STAGE and p['bundle']==CAND_JS and p['assets']==CAND_ASSET and p['sourceCaptureQualified'] is True and p['combinedRuntimeQualified'] is False and p['passageQualified'] is False and p['flightQualified'] is False and p['releaseGatePass'] is False,'Wrong portal provenance')
 b=restore(base,BASE_ZIP,'_stage/candidate',BASE_STAGE,out/'baseline')
 c=restore(candidate,CAND_ZIP,'candidate',CAND_STAGE,out/'candidate')
 require(len(b)==85 and len(c)==86 and set(c)-set(b)=={'stage/test/threshold-original-foreground-1.webp'},'Wrong new stage files')
 require({n for n in b if b[n]!=c[n]}=={'stage/test/world.js','stage/test/index.html','stage/test/world.json','stage/test/house-3.webp'},'Unrelated staged bytes altered')
 require(b['stage/test/world.js']==BASE_JS and c['stage/test/world.js']==CAND_JS,'Wrong runtime bundle')
 old=json.loads((out/'baseline/stage/test/world.json').read_text());m=json.loads((out/'candidate/stage/test/world.json').read_text())
 clone=copy.deepcopy(m);portal=clone.pop('portalMotion');require(portal['capture']==18298174864 and not portal['flightQualified'] and not portal['passageQualified'],'Wrong portal map')
 require(clone['boxes'].pop('portal-return')==[365,151,184,225],'Wrong threshold box')
 require(clone['layers'].pop()==['threshold-original-foreground-1',643,520,866,644],'Wrong foreground')
 slots=clone['painterBands']['house'];i=slots.index({'plate':'house-3'});require(slots[i+1:i+3]==[{'effect':'portal-return'},{'plate':'threshold-original-foreground-1'}],'Wrong painter order');del slots[i+1:i+3]
 next(q for q in clone['captureMembers'] if q['order']==87)['capture']='house-3';require(clone['effectSources'].pop()['nativePortal']=='portal-return' and clone==old,'Other map changed')
 points={}
 for name,mask,key,fn,anchor in [('console','mediaMasks','lounge-wii-console','lounge-wii-console-hit.bin',(258,463)),('mailbox','mailMasks','mailbox','mailbox-hit.bin',(732,668))]:
  points[name]=safe_point(out/'baseline/stage/test',old[mask],key,fn,anchor)
  require(points[name]==safe_point(out/'candidate/stage/test',m[mask],key,fn,anchor),'Moved hit region')
 for name in ('stone','door'):
  x,y,w,h=portal[name];points[name]=[x+w/2,y+h/2]
 (out/'points.json').write_text(json.dumps(points,indent=2)+'\n')
 (out/'provenance.json').write_text(json.dumps({'baseline':BASE,'candidate':CAND,'baselineManifest':BASE_STAGE,'candidateManifest':CAND_STAGE,'baselineBuild':BASE_JS,'candidateBuild':CAND_JS,'baselineAssets':BASE_ASSET,'candidateAssets':CAND_ASSET,'physicalDeviceVerified':False,'releaseGatePass':False,'passageQualified':False,'flightQualified':False},indent=2)+'\n')
if __name__=='__main__':
 import argparse
 p=argparse.ArgumentParser();p.add_argument('base',type=Path);p.add_argument('candidate',type=Path);p.add_argument('out',type=Path);a=p.parse_args();main(a.base,a.candidate,a.out)
