"""Exact staged server rack qualification. Original native source/introspection,
separate untimed visual/input checks and matched actual headed 10-tab timing.
No release or platform-hardware claim. This remains diagnostic-red until
post-close moving mailbox native hit ownership is fully resolved.
"""
import argparse,copy,hashlib,io,json,os,shutil,stat,subprocess,sys,tempfile,zipfile
from pathlib import Path,PurePosixPath
from world_noon_stage import verify_stage,parse_manifest
from renderer_acceptance import server_for
from renderer_acceptance_metrics import parse_trace
from world_rack_visual import run as visual
SHA=lambda b:hashlib.sha256(b).hexdigest()
BLOB=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
SOURCE='55f22da80e81d5b9316fcd79ddda47cd6a101e25'
TREE='79f9552182278c2bec559a30d2a5899fda2ce945'
NATIVE='465a3e0416a4e32a55339a77a1b290f27d6ffcc1'
QUAL='2aceebe2789a5154a15d83277d69301acf15268a'
ZIP='f2d302be2d2eecdf2a7aba5ec3224e3bcf2f946ce4d9939f1c1b4bd98cde8512'
STAGES={
 'baseline':{'manifest':'bbb348f9ba1a1ebb9785d4503475fe9cee9d885e4b4f6d7e4a767ef9374fc98c','bundle':'d7a2b6f2e157de436f6c8ed95eeffc232a30b79e6a1022f877d803ef2e3098a0','assets':'7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7','map':'2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0'},
 'off':{'manifest':'5bbd4a5e1f414697a767c51102383cb865720a55a030b0396602578fc37fada4','bundle':'736c0e32b85325dae56b2c694a603d3644f93937618a79320b5bbb6702acfa10','assets':'7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7','map':'2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0'},
 'candidate':{'manifest':'905c69fa3400dcbc169b841c506e009680e25d3ea69f13f24d99c1d1db95974f','bundle':'736c0e32b85325dae56b2c694a603d3644f93937618a79320b5bbb6702acfa10','assets':'b9879bf7983abb71f488d92127b6e3905faec68cd83774061be2bc2d4a329464','map':'47f0def69892a18a932815cbc95a3f87143fb358b96663e7fad74ce8a80bb879'}}
def restore(archive,root):
    assert SHA(archive.read_bytes())==ZIP and not root.exists();root.mkdir(parents=True)
    with zipfile.ZipFile(archive)as z:
        names=z.namelist();assert len(names)==len(set(names))
        p=json.loads(z.read('_stage/provenance.json'));assert p['source']==SOURCE and p['captureProofPassed'] and not p['sourceNativeOraclePassed'] and not p['combinedRuntimeQualified'] and not p['physicalDeviceVerified'] and not p['releaseGatePass']
        assert p['hitProof']['mailTransientOverlapQualified'] is False
        for arm in ['off','candidate']:
            assert all(p['stages'][arm][k]==v for k,v in STAGES[arm].items())
        manifests={}
        for arm,expected in STAGES.items():
            dest=root/arm;pre='_stage/'+arm+'/'
            raw=z.read(pre+'stage.sha256');assert SHA(raw)==expected['manifest'];rows=parse_manifest(raw)
            assert {pre+n for n in rows}=={n for n in names if n.startswith(pre+'stage/') and not n.endswith('/')}
            for n,h in rows.items():
                e=z.getinfo(pre+n);assert not stat.S_ISLNK(e.external_attr>>16);d=z.read(e);assert SHA(d)==h
                f=dest/PurePosixPath(n);f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(d)
            (dest/'stage.sha256').write_bytes(raw);assert verify_stage(dest,expected['manifest'])==rows
            assert rows['stage/test/world.js']==expected['bundle'] and rows['stage/test/world.json']==expected['map'];manifests[arm]=rows
        base,off,cand=[manifests[k]for k in ('baseline','off','candidate')]
        assert len(base)==len(off)==85 and len(cand)==86
        assert set(base)==set(off) and set(cand)-set(base)=={'stage/test/server-rack-hit.bin'} and set(base)<=set(cand)
        assert {n for n in base if base[n]!=off[n]}=={'stage/test/index.html','stage/test/world.js'}
        assert {n for n in base if base[n]!=cand[n]}=={'stage/test/index.html','stage/test/world.js','stage/test/world.json','stage/test/table-consolidated-2.webp'}
    (root/'provenance.json').write_text(json.dumps(p,indent=2)+'\n');return p
def safe_point(stage,meta,n,anchor):
    q=meta[n];l,t,w,h=q['box'];cw,ch=q['size'];a=(stage/(n+'-hit.bin')).read_bytes()
    assert len(a)==cw*ch
    hits=[(l+(i+.5)*w/cw,t+(j+.5)*h/ch) for j in range(2,ch-2)for i in range(2,cw-2)if all(a[(j+dy)*cw+i+dx] for dx in (-2,0,2)for dy in (-2,0,2))]
    return min(hits,key=lambda p:(p[0]-anchor[0])**2+(p[1]-anchor[1])**2)
def adapt_timing(qualification):
    # Exact prior tested c75 timing harness only; this disposable checkout
    # modifies test files, never candidate runtime or frozen stage.
    assert subprocess.check_output(['git','-C',str(qualification),'rev-parse','HEAD'],text=True).strip()==QUAL
    changes={}
    def patch(path,sha,edits):
        f=qualification/'tools'/path;raw=f.read_bytes();assert BLOB(raw)==sha
        s=raw.decode()
        for old,new,count in edits:assert s.count(old)==count,(path,old,s.count(old));s=s.replace(old,new)
        data=s.encode();f.write_bytes(data);changes[path]={'base':sha,'modified':BLOB(data)}
    patch('world_fidelity_active.mjs','a8ae16595acbd6b956483125753893084f21834f',[
      ("dog:w.puppyState?.()??null,mailbox:","dog:w.puppyState?.()??null,rack:w.rackState?.()??null,mailbox:",1),
      ("raw={times:[],work:[],frames:[],events:[]}","raw={times:[],work:[],frames:[],events:[],rackCosts:[]}",1),
      ("raw.frames.push(world.frames-n)","raw.frames.push(world.frames-n);raw.rackCosts.push(world.rackCost??null)",1),
      ("  await at(17.7,'mailbox click'", """  await at(16.2,'server rack click',()=>click(xy(760,600)));
  await sample(16.6,'server rack source click reaction',s=>process.env.REALM_SERVER_RACK_ARM==='candidate'?(s.rack?.serial>(before.rack?.serial??-1)&&s.rack.pose.age<2.6&&s.rack.paints>(before.rack?.paints??0)):s.rack===null);
  await at(17.7,'mailbox click'""",1),
      ("if(work.events.some(e=>!e.trusted))","""const costs=work.rackCosts.filter(x=>x!==null);
 if(process.env.REALM_SERVER_RACK_ARM==='candidate'){
  if(costs.length<1500)failures.push('rack cost samples missing');
  report.rackSourceMs=summary(costs.map(x=>x.sourceMs));report.rackSubmitMs=summary(costs.map(x=>x.submitMs));
 }else if(costs.length)failures.push('source-off rack costs unexpectedly present');
 if(work.events.some(e=>!e.trusted))""",1)])
    patch('world_fidelity_ten_tabs.mjs','d2e0bf62aeba60fd763c5c45171b8645dde10bf7',[
      ('depthMask:w?.depthOcclusion?.()??null,reduced:', 'depthMask:w?.depthOcclusion?.()??null,rack:w?.rackState?.()??null,reduced:',1),
      ('else assert(s.parked&&s.backing===1);',"""else assert(s.parked&&s.backing===1);
       if(process.env.REALM_SERVER_RACK_ARM==='candidate'){assert(s.rack);assert.equal(s.rack.scratchPixels,i===foreground?98*126:0);}
       else assert.equal(s.rack,null);""",1),
      ('assert.equal(before[i].clock,after[i].clock);','assert.equal(before[i].clock,after[i].clock);assert.deepEqual(before[i].rack,after[i].rack);',1),
      ('assert.equal(previous[i].clock,settled[i].clock);','assert.equal(previous[i].clock,settled[i].clock);assert.deepEqual(previous[i].rack,settled[i].rack);',1)])
    for path in changes:subprocess.run(['node','--check',str(qualification/'tools'/path)],check=True)
    return changes
def run_native_and_timing(archive,ref,qual,out,order):
    assert not out.exists();out.mkdir(parents=True);root=out/'stages';p=restore(archive,root)
    report={'diagnosticPass':False,'releaseGatePass':False,'physicalDeviceVerified':False,'mailTransientOverlapQualified':False,'stageArtifact':18299185894,'stageArchive':ZIP,'source':SOURCE,'stage':p,'pairOrder':order,'nativeOracle':None,'visual':None,'active':{},'presentation':{},'failures':[]}
    def save():(out/'summary.json').write_text(json.dumps(report,indent=2)+'\n')
    def gate(ok,name):
        if not ok:report['failures'].append(name)
    save()
    # Source oracle and screenshots are not allowed into the timed phase.
    # Native oracle first independent browser, no heavy local work.
    try:
        rc=subprocess.run([sys.executable,'tools/world_rack_native_oracle.py',str(ref),str(root/'candidate/stage'),str(out/'native-oracle')],timeout=480).returncode
        path=out/'native-oracle/native-oracle.json'
        if path.exists():
            q=json.loads(path.read_text());report['nativeOracle']={k:v for k,v in q.items() if k not in ('rows','hits')}
            report['nativeOracle']['poseCount']=len(q.get('rows',[]));report['nativeOracle']['hitCount']=len(q.get('hits',[]))
        gate(rc==0 and report['nativeOracle'] and report['nativeOracle']['pass'],'actual native rack raster/registry/rest-hit oracle failed')
    except Exception as e:report['failures'].append('native oracle exception: '+str(e))
    save()
    report['timingHarness']=adapt_timing(qual)
    with tempfile.TemporaryDirectory() as td:
        servers={};urls={}
        try:
            for mode in STAGES:
                folder=Path(td)/mode;shutil.copytree(root/mode/'stage',folder/'Site'/'p2')
                srv=server_for(folder);servers[mode]=srv;urls[mode]=f'http://127.0.0.1:{srv.server_port}/Site/p2/test/?measure=1&'
            st=root/'baseline/stage/test';m=json.loads((st/'world.json').read_text())
            points={'console':safe_point(st,m['mediaMasks'],'lounge-wii-console',(258,463)),'mailbox':safe_point(st,m['mailMasks'],'mailbox',(732,668))}
            (root/'points.json').write_text(json.dumps(points)+'\n')
            # Three separate actual headed long-warm arms. All c75 restored features expected,
            # rack-state check varies by REALM_SERVER_RACK_ARM. No manual RAF/screenshots.
            for arm in order:
                dest=out/(arm+'-1');dest.mkdir();data=dest/'ten-tabs.json'
                env={**os.environ,'REALM_TEN_TAB_PROFILE':'long-warm','REALM_VIEWPORT':'1536,791,2.5','REALM_PRESENTATION_TRACE':'1','REALM_FIDELITY_POINTS':str(root/'points.json'),'REALM_FIDELITY_ARM':'candidate','REALM_SERVER_RACK_ARM':arm,'LAB_HEADLESS':'0'}
                for key in ('REALM_DEPTH_PROBES','LAB_NO_SANDBOX'):env.pop(key,None)
                try:
                    rc=subprocess.run(['node',str(qual/'tools/world_fidelity_ten_tabs.mjs'),urls[arm],str(data)],cwd=qual,env=env,timeout=660).returncode
                    gate(rc==0 and data.is_file(),arm+' native 10-tab workload failed')
                    if not data.exists():continue
                    raw=json.loads(data.read_text());a=raw.get('active',{})
                    rc=subprocess.run([sys.executable,str(qual/'tools/world_presented_gate.py'),str(data),str(dest/'presentation.json'),'--profile','long-warm'],cwd=qual,timeout=90).returncode
                    if (dest/'presentation.json').exists():report['presentation'][arm]=json.loads((dest/'presentation.json').read_text())
                    gate(rc==0,arm+' standard strict presentation failed')
                    gate(raw.get('passes') is True and raw.get('headless') is False,arm+' structural/actual headed gate failed')
                    gate(a.get('pass') is True and a.get('parkedVerified') is True,arm+' active state/callback/parking failed')
                    if a.get('trace'):
                        v=parse_trace(json.loads(Path(a['trace']).read_text())['traceEvents'],('active',),primary_phase='active')['active'];a['presentation']=v
                        pr=v['presentation'];inp=v['input_next_presentation_proxy']
                        limits={'fps':('min',58),'p95_ms':('max',20),'p99_ms':('max',33.4),'worst_ms':('max',100),'phase_edge_worst_ms':('max',100)}
                        a['presentationFailures']=[f'{k} {pr.get(k)} limit {target}' for k,(kind,target) in limits.items() if pr.get(k) is None or (pr[k]<target if kind=='min' else pr[k]>target)]
                        if inp.get('samples',0)<80 or inp.get('p95_ms') is None or inp['p95_ms']>50:a['presentationFailures'].append('input proxy missing/slow')
                        gate(not a['presentationFailures'],arm+' active presentation failed')
                    else:gate(False,arm+' missing active presentation trace')
                    if arm=='candidate':
                        fw=a.get('frameWork',{});gate(fw.get('p95') is not None and fw.get('p99') is not None and fw['p95']<=16.7 and fw['p99']<=25,'candidate active synchronous work budget failed')
                        gate(a.get('rackSourceMs',{}).get('p95') is not None and a.get('rackSubmitMs',{}).get('p95') is not None,'rack source/submit timings missing')
                    report['active'][arm]={k:v for k,v in a.items() if k!='raw'}
                except Exception as exc:report['failures'].append(arm+' timing exception: '+str(exc))
                save()
            if all(arm in report['active'] for arm in ('baseline','off','candidate')):
                b,c=(report['active'][k] for k in ('off','candidate'))
                if b.get('frameWork') and c.get('frameWork'):
                    delta={k:c['frameWork'][k]-b['frameWork'][k] for k in ('p50','p95','p99','worst')};report['rackActiveIncrementMs']=delta
                    gate(delta['p95']<=.5 and delta['p99']<=1,'rack active p95/p99 incremental cost exceeds .5/1ms')
                if all(report['active'][k].get('motion') for k in order):
                    cov=[report['active'][k]['motion']['sent']/report['active'][k]['motion']['scheduled'] for k in order];report['motionCoverage']=dict(zip(order,cov))
                    gate(max(cov)-min(cov)<=.10,'unmatched active movement coverage')
            save()
            # Screenshot/manual RAF/actual input checks in separate browser after timing.
            try:
                v=visual(urls,root,out/'visual');report['visual']={k:v[k] for k in ('pass','failures','errors','mailTransientOverlapQualified')};gate(v['pass'],'rack untimed visual/runtime input gate failed')
            except Exception as e:report['failures'].append('visual exception: '+str(e))
            save()
        finally:
            for srv in servers.values():srv.shutdown();srv.server_close()
    # Keep this explicit regardless of success elsewhere.
    report['partialDiagnosticPass']=not report['failures'];report['failures'].append('Native moving mailbox hit overlap after rapid close is unresolved; no full interaction parity');report['diagnosticPass']=False;save()
    return 1
if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('archive',type=Path);ap.add_argument('reference',type=Path);ap.add_argument('qualification',type=Path);ap.add_argument('out',type=Path);ap.add_argument('--order',default='baseline,off,candidate');args=ap.parse_args()
    seq=args.order.split(',');assert len(seq)==3 and set(seq)==set(STAGES)
    raise SystemExit(run_native_and_timing(args.archive.resolve(),args.reference.resolve(),args.qualification.resolve(),args.out.resolve(),seq))
