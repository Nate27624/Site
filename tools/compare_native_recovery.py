"""Paired healthy-load comparison of the prior native-static lead and recovery.

Hosted Chrome timing is a decision aid, not physical-device certification.
Use exact hashes and the real browser presentation trace; preserve every
sample including failures rather than selectively retrying poor timing.
"""
import argparse
import json
import platform
from pathlib import Path
from statistics import median
from playwright.sync_api import sync_playwright
from renderer_acceptance import INIT, artifact, server_for
from device_gate import PROBE
from native_device_gate import QUERY, sample, state_ok

def validate(row, dimensions):
    if row.get('error') or row.get('requestsFailed') or row['errors']:
        return False
    if not all(state_ok(s, dimensions) for s in [row['startup'], *row['phases'].values()]):
        return False
    move=row['phases']['move']
    if move['sent']<100 or move['trusted']<90 or move['travelFraction']<.24:
        return False
    return all(row['trace'][p]['presentation']['frames']>0 for p in ('idle','move'))

def metrics(row):
    return {
        'sceneMs': row['startup']['sceneMs'],
        'kitchenMs': row['startup']['kitchenMs'],
        'startupWorstMs':row['startup']['worstMs'],
        'pointerMs':row['startup']['responseMs'],
        'idleFps':row['trace']['idle']['presentation']['fps'],
        'moveFps':row['trace']['move']['presentation']['fps'],
        'moveP95Ms':row['trace']['move']['presentation']['p95_ms'],
        'moveWorstMs':row['trace']['move']['presentation']['worst_ms'],
        'inputProxyP95Ms':row['trace']['move']['input_next_presentation_proxy']['p95_ms'],
    }

def summarize(rows,pairs):
    result={}
    for cache in ('cold','warm'):
        records=[]
        for i in range(pairs):
            subset={r['arm']:r for r in rows if r['pair']==i and r['cache']==cache}
            if set(subset)!={'lead','recovery'} or not all(r['valid'] for r in subset.values()):
                continue
            base=metrics(subset['lead']);candidate=metrics(subset['recovery'])
            if any(v is None for v in [*base.values(),*candidate.values()]):continue
            records.append({'pair':i,'lead':base,'recovery':candidate,
                            'delta':{k:round(candidate[k]-base[k],2) for k in base}})
        result[cache]={'validPairs':len(records),'records':records,
                       'medianDelta':{k:median(r['delta'][k] for r in records)
                                      for k in records[0]['delta']} if records else {}}
    return result

def run(a):
    dims=[1536,791,2.5] if a.shape=='high' else [1280,720,2]
    roots={'lead':a.lead,'recovery':a.recovery}
    result={'host':platform.platform(),'physicalDeviceVerified':False,
            'shape':a.shape,'dimensions':dims,'pairs':a.pairs,'seconds':a.seconds,
            'artifacts':{k:artifact(root) for k,root in roots.items()},'rows':[]}
    expected={'lead':'54121962511c','recovery':'66848c480d9c'}
    assert all(result['artifacts'][k]['revision']==v for k,v in expected.items()),result
    assert result['artifacts']['lead']['main_sha256']=='3608f0af3ffa3a1b87fdaca95140b44260c654cddde11cd0b450c6d2e22258d1'
    assert result['artifacts']['recovery']['main_sha256']=='0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d'
    assert len({r['style_sha256'] for r in result['artifacts'].values()})==1
    a.out.parent.mkdir(parents=True,exist_ok=True)
    servers={k:server_for(root.resolve()) for k,root in roots.items()}
    def save():
        result['summary']=summarize(result['rows'],a.pairs)
        a.out.write_text(json.dumps(result,indent=2)+'\n')
    try:
        with sync_playwright() as pw:
            for i in range(a.pairs):
                # Reverse order every pair. New browser for each arm prevents
                # a prior arm's GPU/renderer cache from biasing its rival.
                for arm in (('lead','recovery') if i%2==0 else ('recovery','lead')):
                    b=pw.chromium.launch(channel='chrome')
                    try:
                        result.setdefault('browser',b.version)
                        assert b.version==result['browser']
                        result.setdefault('gpu',b.new_browser_cdp_session().send('SystemInfo.getInfo')['gpu'])
                        c=b.new_context(viewport={'width':dims[0],'height':dims[1]},device_scale_factor=dims[2])
                        c.add_init_script(INIT+';'+PROBE)
                        for cache in ('cold','warm'):
                            p=c.new_page();failed=[]
                            p.on('requestfailed',lambda request:failed.append({'url':request.url,'failure':request.failure}))
                            row={'pair':i,'arm':arm,'cache':cache,'valid':False,'requestsFailed':failed}
                            try:
                                row.update(sample(p,f'http://127.0.0.1:{servers[arm].server_port}/?{QUERY}',a.seconds))
                                row['valid']=validate(row,dims)
                            except Exception as exc:row['error']=str(exc)[:3000]
                            finally:
                                result['rows'].append(row);save()
                                print(i,arm,cache,row['valid'],metrics(row) if 'trace' in row else row.get('error'),flush=True)
                                p.close()
                        c.close()
                    finally:b.close()
    finally:
        for s in servers.values():s.shutdown();s.server_close()
        save()
    assert len(result['rows'])==4*a.pairs and all(r['valid'] for r in result['rows']),result['summary']
    return result

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--lead',type=Path,required=True)
    p.add_argument('--recovery',type=Path,required=True)
    p.add_argument('--out',type=Path,required=True)
    p.add_argument('--shape',choices=['high','compact'],required=True)
    p.add_argument('--pairs',type=int,default=4)
    p.add_argument('--seconds',type=int,default=6)
    a=p.parse_args()
    if a.pairs<2 or a.pairs%2 or a.seconds<4:p.error('balanced pairs and at least four seconds per phase required')
    run(a)
