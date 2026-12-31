"""Return-focused diagnostic, not 60s steady-state qualification or release."""
import json,os,sys,subprocess,statistics as st,math
from pathlib import Path
from renderer_acceptance import server_for
from renderer_acceptance_metrics import parse_trace
from world_noon_stage import verify_stage
root,out=map(lambda x:Path(x).resolve(),sys.argv[1:3]);out.mkdir(parents=True,exist_ok=False)
p=json.loads((root/'provenance.json').read_text())
verify_stage(root/'candidate',p['manifest']);verify_stage(root/'original',p['frozenManifest'])
order=['cost3m-1','cost3m-hold-1','cost3m-hold-2','cost3m-2']
r={'provenance':p,'order':order,'shortWarmSeconds':12,'postResumeSteadySecondsPerPhase':30,'dwellSeconds':120,'activeSeconds':35,'physicalDeviceVerified':False,'releaseGatePass':False,'rows':{},'failures':[],'observedAbsoluteFailures':{}}
def save():(out/'summary.json').write_text(json.dumps(r,indent=2)+'\n')
def need(ok,m):
 if not ok:r['failures'].append(m)
def pct(a,q):
 assert a and all(math.isfinite(x) for x in a)
 return sorted(a)[max(0,math.ceil(len(a)*q)-1)]
def stats(a):return {'p50':pct(a,.5),'p95':pct(a,.95),'p99':pct(a,.99),'worst':max(a)}
def trace(file,phases):
 return parse_trace(json.loads(Path(file).read_text())['traceEvents'],phases,primary_phase=phases[-1])
def absolute(q,label,minimum,fail):
 a=q['presentation']
 for k,t in [('p95_ms',20),('p99_ms',33.4),('worst_ms',100),('phase_edge_worst_ms',100)]:
  if a.get(k) is None or a[k]>t:fail.append(f'{label} {k} exceeds {t}: {a.get(k)}')
 if a.get('fps',0)<minimum:fail.append(f'{label} fps < {minimum}')
def memory(states,limit):
 assert len(states)==10 and sum(x['hidden'] for x in states)==9
 vals=[x['plate']['cache']['pixels'] for x in states if x['hidden']]
 assert len(vals)==9 and all(0<=n<=limit for n in vals)
 return {'pixels':sum(vals),'nominalRGBAMiB':sum(vals)*4/2**20,'each':vals}
server=server_for((root/'candidate/stage').resolve())
try:
 base=f'http://127.0.0.1:{server.server_port}/test/?measure=1&parked-cache-probe=1'
 for label in order:
  mode=label.rsplit('-',1)[0];dest=out/label;dest.mkdir()
  url=base+('' if mode=='off' else '&retain-parked-plates='+mode)
  data=dest/'ten-tabs.json'
  env={**os.environ,'REALM_TEN_TAB_PROFILE':'long-warm','REALM_VIEWPORT':'1536,791,2.5','REALM_PRESENTATION_TRACE':'1','REALM_FIDELITY_POINTS':str(root/'points.json'),'LAB_HEADLESS':'0'}
  for key in ('REALM_DEPTH_PROBES','LAB_NO_SANDBOX'):env.pop(key,None)
  try:
   with (dest/'browser.log').open('w') as log:rc=subprocess.run(['node','tools/world_cost3m_ten_tabs.mjs',url,str(data)],env=env,stdout=log,stderr=subprocess.STDOUT,timeout=540).returncode
   need(rc==0,label+' headed browser failed')
   raw=json.loads(data.read_text());assert raw['passes'] and raw['host']=='win32' and raw['headless'] is False and raw['cacheMode']==mode
   limit=0 if mode=='off' else 3000000;assert raw['parkedPlateLimit']==limit
   assert raw['parkedDwell']['elapsedMs']>=120000 and len(raw['rapidSwitches'])==18
   memoryEvidence={k:memory(raw[k],limit) for k in ('loaded','after','rapidSwitchFinal')}
   memoryEvidence['afterDwell']=memory(raw['parkedDwell']['after'],limit)
   returns=raw['rapidSwitches'];assert [x['to'] for x in returns]==[n for i in range(1,10) for n in (i,0)]
   assert all(x['visibilityVerified'] and len(x['plateCache']['frames'])==8 for x in returns)
   longer=[x for x in returns if x['to']!=0];host=stats([x['observedReadyMs'] for x in returns]);draw=stats([x['plateCache']['draw'] for x in longer])
   work=stats([f['workMs'] for x in longer for f in x['plateCache']['frames']]);gaps=stats([f for x in longer for f in x['plateCache']['gapsMs']])
   costs=[sum(b['ms'] for b in x['plateCache']['newBuilds']) for x in longer];counts=[len(x['plateCache']['newBuilds']) for x in longer]
   measured={};fails=[]
   for key,label2,seconds in [('single','single',5),('coldPacing','cold',5),('loadedPacing','warm',12),('resumeSteady','resumed',30)]:
    row=raw[key];t=trace(row['trace'],('idle','move'));measured[label2]=t
    assert row['idle']['targetDurationMs']==seconds*1000 and row['moving']['targetDurationMs']==seconds*1000
    assert row['moving']['sent']>=.9*seconds*60 and row['moving']['trustedMoves']>=.9*seconds*60
    for phase in ('idle','move'):
     absolute(t[phase],label2+'/'+phase,55 if phase=='idle' else 58,fails)
     assert t[phase]['main_busy_fraction'] is not None
    v=t['move']['input_next_presentation_proxy'];assert v['samples']>=(seconds*60+5)//6 and v['p95_ms'] is not None and v['p95_ms']<=50
   a=raw['active'];assert a['pass'] and a['parkedVerified'] and len(a['rows'])==16 and all(x['pass'] for x in a['rows'])
   t=trace(a['trace'],('active',))['active'];absolute(t,'active',58,fails)
   assert t['input_next_presentation_proxy']['samples']>=80 and t['input_next_presentation_proxy']['p95_ms']<=50
   assert a['frameWork']['p95']<=16.7 and a['frameWork']['p99']<=25 and t['main_busy_fraction'] is not None
   if host['p95']>250:fails.append('host return p95 exceeds 250ms')
   if gaps['p95']>20 or gaps['p99']>33.4 or gaps['worst']>100:fails.append('next-eight frame tail exceeds target')
   if work['p95']>16.7 or work['p99']>25:fails.append('next-eight sync work exceeds budget')
   r['observedAbsoluteFailures'][label]=fails
   if mode=='cost3m-hold':
    need(not fails,label+' absolute gates failed: '+str(fails))
    need(all(len(x['plateCache']['newBuilds'])==0 for x in returns),label+' rebuilt upon return')
    need(raw['resumeBuildsBefore']==raw['resumeBuildsAfterSteady']==raw['resumeBuildsAfterActive'],label+' deferred unbounded rebuild')
   # Never silently exclude first RAF: it is part of the long-return 8-frame hard gate.
   firstWork=stats([x['plateCache']['frames'][0]['workMs'] for x in longer])
   r['rows'][label]={'firstWork':firstWork,'host':host,'longDraw':draw,'nextWork':work,'nextGap':gaps,'cacheMedianMs':st.median(costs),'cacheMedianAttempts':st.median(counts),'mem':memoryEvidence,'coldStartupMs':raw['coldStartupMs'],'presentation':measured,'active':t,'activeWork':a['frameWork']}
  except Exception as e:need(False,label+' incomplete: '+str(e))
  save()
finally:server.shutdown();server.server_close()
if len(r['rows'])==4:
 for i in (1,2):
  b,c=(r['rows'][k+'-'+str(i)] for k in ('cost3m','cost3m-hold'))
  m=lambda x:x['longDraw']['p50']
  need(m(c)<=m(b)-max(10,.1*m(b)),f'pair{i} hold not materially better than cost3m')
  need(c['firstWork']['p95']<=16.7 and c['firstWork']['p99']<=25,f'pair{i} first-frame sync budget')
  need(c['cacheMedianMs']==0 and c['cacheMedianAttempts']==0,f'pair{i} measured cache work shifted')
  need(c['coldStartupMs']<=b['coldStartupMs']*1.1,f'pair{i} startup regression')
  for period in ('warm','resumed'):
   for phase in ('idle','move'):
    x=c['presentation'][period][phase];y=b['presentation'][period][phase]
    for k,factor,add in [('p95_ms',1.1,0),('p99_ms',1.15,2),('worst_ms',1.15,2)]:
     need(x['presentation'][k]<=max(y['presentation'][k]*factor,y['presentation'][k]+add),f'pair{i} {period} {phase} {k} regression')
    need(x['main_busy_fraction']<=y['main_busy_fraction']+.03,f'pair{i} {period} {phase} main-busy regression')
  need(c['active']['main_busy_fraction']<=b['active']['main_busy_fraction']+.03,f'pair{i} active main-busy regression')
  need(c['activeWork']['p95']<=b['activeWork']['p95']*1.1,f'pair{i} active work regression')
else:need(False,'incomplete four-arm counterbalanced sample')
for mode in ('cost3m','cost3m-hold'):
 try:
  dest=out/('pose-'+mode);dest.mkdir()
  rc=subprocess.run([sys.executable,'tools/world_cost3m_pose.py',str(root/'original/stage'),str(root/'candidate/stage'),str(dest/'pose.json'),mode],timeout=120).returncode
  need(rc==0,mode+' fixed pose/real visibility parity failed')
 except Exception as e:need(False,mode+' pose exception '+str(e))
r['diagnosticPass']=not r['failures'] and len(r['rows'])==4
save();raise SystemExit(not r['diagnosticPass'])
