"""One headed Windows pair, exact stage fidelity plus default native 10-tab pacing.
Both arms use same inputs; e236 lacks restored animation workload. This is a
partial full-fidelity diagnostic, not comparative feature equivalence/release.
"""
import argparse,json,os,shutil,subprocess,sys,tempfile
from pathlib import Path
from renderer_acceptance import server_for
from renderer_acceptance_metrics import parse_trace
from world_require_presented import qualify
from world_portal_visual import run as visual
from world_portal_exact_stages import BASE_STAGE,CAND_STAGE
from world_noon_stage import verify_stage
def main(root,out,reference):
 root=root.resolve();out=out.resolve();out.mkdir(parents=True,exist_ok=True)
 verify_stage(root/'baseline',BASE_STAGE);verify_stage(root/'candidate',CAND_STAGE)
 report={'provenance':json.loads((root/'provenance.json').read_text()),'partialFidelity':True,'withheld':['3.4s portal passage and avatar flight','other incomplete native features'],'physicalDeviceVerified':False,'releaseGatePass':False,'pairOrder':['baseline','candidate'],'failures':[],'presentation':{},'active':{}}
 def save(): (out/'summary.json').write_text(json.dumps(report,indent=2)+'\n')
 def gate(ok,m):
  if not ok:report['failures'].append(m)
 with tempfile.TemporaryDirectory() as td:
  servers={};urls={}
  try:
   for mode in ('baseline','candidate'):
    folder=Path(td)/mode;shutil.copytree(root/mode/'stage',folder/'Site'/'p2');server=server_for(folder);servers[mode]=server;urls[mode]=f'http://127.0.0.1:{server.server_port}/Site/p2/test/?'
   # Timing first in each fresh headed Chrome process. No screenshot or
   # manual RAF in either timestamped workload or active interaction phase.
   for mode in ('baseline','candidate'):
    dest=out/(mode+'-1');dest.mkdir(exist_ok=False)
    data=dest/'ten-tabs.json'
    env={**os.environ,'REALM_TEN_TAB_PROFILE':'long-warm','REALM_VIEWPORT':'1536,791,2.5','REALM_PRESENTATION_TRACE':'1','REALM_FIDELITY_POINTS':str(root/'points.json'),'REALM_FIDELITY_ARM':mode,'LAB_HEADLESS':'0'}
    for key in ('REALM_DEPTH_PROBES','LAB_NO_SANDBOX'):env.pop(key,None)
    try:
     rc=subprocess.run(['node','tools/world_portal_ten_tabs.mjs',urls[mode],str(data)],env=env,timeout=660).returncode
     gate(rc==0,mode+' CDP workload failed')
     gate(data.is_file(),mode+' missing native report')
     if not data.is_file():continue
     raw=json.loads(data.read_text());a=raw.get('active',{});p=None
     # Existing strict script fails closed and still writes failure evidence.
     rc=subprocess.run([sys.executable,'tools/world_presented_gate.py',str(data),str(dest/'presentation.json'),'--profile','long-warm'],timeout=90).returncode
     if (dest/'presentation.json').exists():report['presentation'][mode]=json.loads((dest/'presentation.json').read_text())
     if mode=='candidate':gate(rc==0,'candidate standard strict presentation failed')
     gate(raw.get('passes') is True and raw.get('headless') is False,mode+' native structural gate failed')
     gate(a.get('pass') is True and a.get('parkedVerified') is True,mode+' active native state/callback/parking gate failed')
     if a.get('trace'):
      p=parse_trace(json.loads(Path(a['trace']).read_text())['traceEvents'],('active',),primary_phase='active')['active']
      a['presentation']=p
      pr=p['presentation'];v=p['input_next_presentation_proxy']
      limits={'fps':('min',58),'p95_ms':('max',20),'p99_ms':('max',33.4),'worst_ms':('max',100),'phase_edge_worst_ms':('max',100)}
      a['presentationFailures']=[f'{k} {pr.get(k)} limit {target}' for k,(kind,target) in limits.items() if pr.get(k) is None or (pr[k]<target if kind=='min' else pr[k]>target)]
      if v.get('samples',0)<80 or v.get('p95_ms') is None or v['p95_ms']>50:a['presentationFailures'].append('input proxy missing/slow')
      if mode=='candidate':gate(not a['presentationFailures'],'candidate active presentation gate failed')
     else:gate(False,mode+' active trace missing')
     if a.get('frameWork'):
      fw=a['frameWork']
      if mode=='candidate':gate(fw['p95'] is not None and fw['p95']<=16.7 and fw['p99']<=25,'candidate active synchronous work exceeds budget')
     report['active'][mode]={k:v for k,v in a.items() if k!='raw'}
    except Exception as e:report['failures'].append(mode+' workload exception: '+str(e))
    save()
   try:
    pair=qualify(out,'candidate','baseline',trials=1,profile='long-warm');report['standardPair']=pair;gate(pair['releaseGatePass'],'standard paired gate failed')
   except Exception as e:report['failures'].append('standard pair exception: '+str(e))
   if set(report["active"])=={"baseline","candidate"}:
    b,c=(report["active"][x] for x in ("baseline","candidate"))
    if b.get("frameWork") and c.get("frameWork"):
     report["activeWorkDeltaMs"]={k:c["frameWork"][k]-b["frameWork"][k] for k in ("p50","p95","p99","worst") if c["frameWork"].get(k) is not None and b["frameWork"].get(k) is not None}
    if b.get("motion") and c.get("motion"):
     coverage=[x["motion"]["sent"]/x["motion"]["scheduled"] for x in (b,c)]
     report["activeMovementCoverage"]=coverage
     gate(abs(coverage[0]-coverage[1])<=.10,"active movement workload coverage differs by >10 percentage points")
   save()
   # Separate untimed visuals/UI; time and pixel checks never share a phase.
   try:gate(visual(urls,root,out/'visual',reference),'integrated visual/UI strict gate failed')
   except Exception as e:report['failures'].append('visual exception: '+str(e))
   save()
  finally:
   for s in servers.values():s.shutdown();s.server_close()
 report['diagnosticPass']=not report['failures']
 save();return 0 if report['diagnosticPass'] else 1
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('root',type=Path);p.add_argument('out',type=Path);p.add_argument('reference',type=Path);a=p.parse_args();raise SystemExit(main(a.root,a.out,a.reference))
