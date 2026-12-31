"""Restore exact c75 stage and re-bundle only the opt-in experiment."""
import sys,json,re,zipfile,subprocess,shutil
from pathlib import Path
from world_noon_stage import digest,verify_stage,manifest_bytes,require
from world_profile_stamp import stamp_world_profile
from world_fidelity_exact_stages import restore,safe_point,CAND,CAND_ZIP,CAND_STAGE,CAND_JS,CAND_ASSET
archive,out=map(Path,sys.argv[1:3]);require(not out.exists(),'Output exists')
with zipfile.ZipFile(archive) as z:
 p=json.loads(z.read('_stage/provenance.json'));q=p['stages']['candidate']
 require(p['source']==CAND and q['manifest']==CAND_STAGE and q['bundle']==CAND_JS and q['assets']==CAND_ASSET and p['sourceNativeOraclePassed'] is True and p['combinedRuntimeQualified'] is False,'Wrong frozen provenance')
old=restore(archive,CAND_ZIP,'_stage/candidate',CAND_STAGE,out/'original')
require(len(old)==85 and old['stage/test/world.js']==CAND_JS,'Wrong frozen inventory')
shutil.copytree(out/'original',out/'candidate')
trial=out/'candidate';index=trial/'stage/test/index.html';prior=index.read_text()
subprocess.run(['node','node_modules/esbuild/bin/esbuild','labs/world/world.js','--bundle','--format=esm','--outfile='+str((trial/'stage/test/world.js').resolve())],check=True)
build,assets=stamp_world_profile(trial/'stage')
unstamp=lambda text:re.sub(r'^<meta name="realm-(?:build|asset-set)" content="[a-f0-9]{64}">\n?', '',text,flags=re.M)
require(unstamp(index.read_text())==unstamp(prior),'Unexpected HTML')
manifest=manifest_bytes(trial);(trial/'stage.sha256').write_bytes(manifest);new=verify_stage(trial,digest(manifest))
require(set(new)==set(old) and {n for n in old if old[n]!=new[n]}=={'stage/test/world.js','stage/test/index.html'},'Unexpected staged changes')
require(assets==CAND_ASSET and build==new['stage/test/world.js'],'Wrong unchanged assets')
m=json.loads((trial/'stage/test/world.json').read_text())
points={'console':safe_point(trial/'stage/test',m['mediaMasks'],'lounge-wii-console','lounge-wii-console-hit.bin',(258,463)), 'mailbox':safe_point(trial/'stage/test',m['mailMasks'],'mailbox','mailbox-hit.bin',(732,668))}
(out/'points.json').write_text(json.dumps(points,indent=2)+'\n')
p={'source':subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip(),'frozenSource':CAND,'frozenManifest':CAND_STAGE,'frozenBuild':CAND_JS,'frozenArchive':CAND_ZIP,'manifest':digest(manifest),'build':build,'assets':assets,'unchangedStageFiles':83,'physicalDeviceVerified':False,'releaseGatePass':False}
(out/'provenance.json').write_text(json.dumps(p,indent=2)+'\n')
print(json.dumps(p))
