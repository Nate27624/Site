"""Exact c75 table-cache experiments; isolated copied stages, untimed only."""
import argparse, json, shutil, tempfile, hashlib
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_fidelity_visual import page, point, cap, STATE, delta, metric
from world_fidelity_exact_stages import CAND_STAGE, CAND_JS
from world_noon_stage import verify_stage

# Original c75 control and two immutable diagnostic transforms, each with
# matched full reference. e236 would cancel the Wii pose.
ARMS = {
    'dirty': ('control', '', 'full'),
    'full': ('control', 'full', 'full'),
    'a-dirty': ('a', '', 'a-full'),
    'a-full': ('a', 'full', 'a-full'),
    'a-no-crop': ('a', 'no-crop', 'a-full'),
    'b-dirty': ('b', '', 'b-full'),
    'b-full': ('b', 'full', 'b-full'),
}
A_OLD = b'} else damage = entry.support;'
A_NEW = b'} else damage = image.src.endsWith("/table-consolidated-2.webp") ? null : entry.support;'
B_OLD = b'const cached = viewportPlates.draw(ctx, image, rect2, [sx * unit, sy * unit, sx * left, sy * top], [canvas.width, canvas.height], cropped ? dirtyWorld : null, support);'
B_NEW = b'const cached = image === sprites["table-consolidated-2"] ? null : viewportPlates.draw(ctx, image, rect2, [sx * unit, sy * unit, sx * left, sy * top], [canvas.width, canvas.height], cropped ? dirtyWorld : null, support);'
VARIANTS = {
    'control': (None, None, CAND_JS),
    'a': (A_OLD, A_NEW, '3ddc2a615e94534de8dc73e8145b462c7f951e2b4ffc9d59d69155f098f1eca0'),
    'b': (B_OLD, B_NEW, '51869b18defce6ce7ff216726bd7abb514d908b4ab8f979df8035d8b8f7324bc'),
}
# Explicit exact source-level mock diagnostic, not measured browser performance.
TABLE_FIXTURE = {
    'sourceOnly': True, 'sourceProjection': [1536,791,2.5],
    'control': {'cachePixels':5790010,'cacheEntries':10,'tableCachePixels':1114768,'tableFullSubmitted':904816,'tableFullDraws':2},
    'a': {'cachePixels':5790010,'cacheEntries':10,'tableCachePixels':1114768,'tableFullSubmitted':1114768,'tableFullDraws':1},
    'b': {'cachePixels':4675242,'cacheEntries':9,'tableCachePixels':0,'tableFullSubmitted':0,'tableFullDraws':0,'directSourceFallback':True},
    'allOtherCacheAllocationsAndDrawCommandsIdenticalInFixture': True,
}
BUDGET = """()=>({cacheDraws:world.cacheDraws,cacheSourcePixels:world.cacheSourcePixels,
  plateSourcePixels:world.plateSourcePixels,plateFullPixels:world.plateFullPixels,
  plateDraws:world.plateDraws,sparsePlates:world.sparsePlates,cachedPlates:world.cachedPlates})"""
def digest(data): return hashlib.sha256(data).hexdigest()
def transform(original, variant):
    require(digest(original)==CAND_JS,'Wrong original bundle SHA')
    old,new,expected=VARIANTS[variant]
    if old is None: changed=original
    else:
        require(original.count(old)==1,'Nonunique diagnostic transform')
        changed=original.replace(old,new,1)
    require(digest(changed)==expected,'Wrong transformed bundle SHA '+variant)
    return changed

def inventory(root):
    return {p.relative_to(root).as_posix():digest(p.read_bytes())
            for p in root.rglob('*') if p.is_file()}

def stage_variant(source, destination, variant):
    before=inventory(source)
    shutil.copytree(source,destination)
    js=destination/'test'/'world.js'
    js.write_bytes(transform(js.read_bytes(),variant))
    after=inventory(destination)
    require(set(before)==set(after),'Changed diagnostic path inventory')
    changed={k for k in before if before[k]!=after[k]}
    require(changed==(set() if variant=='control' else {'test/world.js'}),
            'Changed unexpected stage file '+variant)
    return {'bundle':after['test/world.js'],'paths':len(after),'changedPaths':sorted(changed)}
PIXEL = (490, 607)
ROI = (474, 591, 506, 623)
EXPECTED = (2019, 1039)
def require(condition, message):
    if not condition:
        raise RuntimeError(message)

def analyze(a, b):
    require(a.size == b.size == EXPECTED, 'Wrong canvas backing')
    return {'whole': metric(delta(a, b)),
            'roi': metric(delta(a.crop(ROI), b.crop(ROI))),
            'pixel': [a.getpixel(PIXEL), b.getpixel(PIXEL)],
            'pixelDelta': max(abs(x-y) for x,y in zip(a.getpixel(PIXEL), b.getpixel(PIXEL)))}

def main(root, out):
    root = root.resolve()
    out = out.resolve()
    out.mkdir(parents=True, exist_ok=False)
    report = {'stage': CAND_STAGE, 'build': CAND_JS, 'releaseGatePass': False,
              'physicalDeviceVerified': False, 'untimedDiagnostic': True,
              'arms': {}, 'comparisons': {}, 'crossComparisons': {}, 'errors': [],
              'tableCommandFixture': TABLE_FIXTURE,'diagnosticStages': {}}
    def save():
        (out/'report.json').write_text(json.dumps(report, indent=2)+'\n')
    save()
    try:
        manifest = verify_stage(root/'candidate', CAND_STAGE)
        require(manifest['stage/test/world.js'] == CAND_JS, 'Wrong frozen bundle')
        console = json.loads((root/'points.json').read_text())['console']
        require(console == [257.5,462.5], 'Unexpected console click')
        with tempfile.TemporaryDirectory() as td:
            folder = Path(td)
            servers={}
            try:
                for variant in VARIANTS:
                    target=folder/variant
                    report['diagnosticStages'][variant]=stage_variant(
                        root/'candidate'/'stage',target/'Site'/'p2',variant)
                    servers[variant]=server_for(target)
                save()
                urls={variant:f'http://127.0.0.1:{server.server_port}/Site/p2/test/?'
                      for variant,server in servers.items()}
                with sync_playwright() as pw:
                    browser = pw.chromium.launch(channel='chrome', headless=False)
                    try:
                        for arm,(variant,query,ref) in ARMS.items():
                            path = out/arm
                            path.mkdir()
                            ctx,q = page(browser,urls[variant]+query,report['errors'])
                            rows = []
                            try:
                                q.evaluate("""()=>{window.wiiProbeEvents=[];
                                  for(const type of ['pointermove','pointerdown','pointerup','click'])
                                   document.addEventListener(type,e=>window.wiiProbeEvents.push(
                                    [type,e.clientX,e.clientY,e.isTrusted,e.button]),true);}""")
                                def advance(n):
                                    q.evaluate('n=>advanceFrames(n)',n)
                                def capture(label):
                                    state = q.evaluate(STATE)
                                    state['seat'] = q.evaluate('world.seatState()')
                                    image = cap(q)
                                    require(image.size == EXPECTED, f'{arm} unexpected backing {image.size}')
                                    require(state['seat']['pose']['wii'] is not None, arm+' Wii state missing')
                                    image.crop(ROI).save(path/(label+'-crop.png'))
                                    image.save(path/(label+'.png'))
                                    rows.append({'label':label,'state':state,
                                                 'pixel':image.getpixel(PIXEL),'actualAggregateDrawBudget':q.evaluate(BUDGET)})
                                    image.close()
                                # Preserve the original visual gate readback schedule.
                                # Extra per-frame readbacks may change renderer backend.
                                def discard_snapshot():
                                    q.evaluate(STATE)
                                    cap(q).close()
                                discard_snapshot()
                                advance(30); discard_snapshot()
                                q.mouse.move(*point(650,350)); advance(1); discard_snapshot()
                                q.mouse.move(*point(680,350)); advance(8); discard_snapshot()
                                q.mouse.move(*point(500,380)); advance(20); discard_snapshot()
                                q.mouse.move(*point(1300,170)); advance(18); discard_snapshot()
                                q.mouse.click(*point(*console)); advance(1); capture('approach')
                                x,y = point(*console); q.mouse.move(x-17,y)
                                advance(15); capture('jitter-15')
                                require(len(rows)==2 and rows[-1]['state']['wii']['state']['phase']=='approach',
                                        arm+' wrong sample count/phase')
                                events=q.evaluate('window.wiiProbeEvents')
                                require(any(e[0]=='pointerdown' and e[3] for e in events),arm+' no trusted click')
                                report['arms'][arm]={'variant':variant,'query':query,'reference':ref,'rows':rows,'events':events}
                            finally:
                                ctx.close()
                            save()
                    finally: browser.close()
            finally:
                for server in servers.values():
                    server.shutdown(); server.server_close()
        require(set(report['arms'])==set(ARMS), 'Incomplete arms')
        def compare(arm,ref):
            a,b=report['arms'][arm],report['arms'][ref]
            require(a['events']==b['events'],arm+' trusted event mismatch')
            require(len(a['rows'])==len(b['rows'])==2, arm+' incomplete poses')
            rows=[]
            for aa,bb in zip(a['rows'],b['rows']):
                label=aa['label']
                require(label==bb['label'] and aa['state']==bb['state'],
                        arm+' state mismatch '+label)
                with Image.open(out/arm/(label+'.png')) as left, Image.open(out/ref/(label+'.png')) as right:
                    rows.append({'label':label,**analyze(left.convert('RGB'),right.convert('RGB'))})
            return rows
        for arm,(_,_,ref) in ARMS.items():
            if arm!=ref: report['comparisons'][arm]=compare(arm,ref)
        for arm in ('a-dirty','a-full','a-no-crop','b-dirty','b-full'):
            report['crossComparisons'][arm]=compare(arm,'dirty')
        row=report['comparisons']['dirty'][-1]
        require(row['label']=='jitter-15','Wrong final sample')
        report['priorPixelReproduced']=(row['pixelDelta']==12 and row['pixel']==[(162,155,187),(164,151,175)]
          and row['whole']['boundsOver5']==(490,607,491,608) and row['whole']['over5']==1)
        report['defaultStrictPass']=all(r['whole']['peak']<=5 for r in report['comparisons']['dirty'])
        report['aStrictPass']=all(r['whole']['peak']<=5 for k in ('a-dirty','a-no-crop') for r in report['comparisons'][k])
        report['bStrictPass']=all(r['whole']['peak']<=5 for r in report['comparisons']['b-dirty'])
        report['aMatchesControlDirty']=all(r['whole']['peak']<=5 for k in ('a-dirty','a-full','a-no-crop') for r in report['crossComparisons'][k])
        report['bMatchesControlDirty']=all(r['whole']['peak']<=5 for k in ('b-dirty','b-full') for r in report['crossComparisons'][k])
        final=report['arms']['dirty']['rows'][-1]['state']
        require(final['seat']['pose']['point']==[261.6032880298378,464.47089871794736] and
                abs(final['time']-1.6080000000000012)<1e-10,'Exact prior pose not repeated')
        # Hard evidence guard: actual cached entries and source submission
        # must agree with targeted fixture (not a timing or GPU metric).
        for arm,a in report['arms'].items():
            expected=TABLE_FIXTURE[a['variant']]
            for row2 in a['rows']:
                budget=row2['actualAggregateDrawBudget']
                require(budget['cachedPlates']['pixels']==expected['cachePixels'] and
                        budget['cachedPlates']['count']==expected['cacheEntries'],
                        arm+' actual admission differs from fixture')
        for idx in range(2):
            original=report['arms']['full']['rows'][idx]['actualAggregateDrawBudget']
            a=report['arms']['a-full']['rows'][idx]['actualAggregateDrawBudget']
            require(a['cacheSourcePixels']-original['cacheSourcePixels']==209952 and
                    a['cacheDraws']-original['cacheDraws']==-1,
                    'A full actual aggregate submission differs from target command delta')
            original=report['arms']['dirty']['rows'][idx]['actualAggregateDrawBudget']
            a=report['arms']['a-dirty']['rows'][idx]['actualAggregateDrawBudget']
            require(a==original,'A changed ordinary dirty aggregate submission')
        report['actualCommandBudgetVerified']=True
        report['controlStageStillVerified']=verify_stage(root/'candidate', CAND_STAGE)==manifest
        require(report['controlStageStillVerified'],'Original frozen stage changed')
        report['complete']=True
        # Full comparisons and real pose equality retained. If default is red,
        # keep job red even if an optional arm happens to eliminate this pixel.
        report['aCorrectionEvidence']=report['priorPixelReproduced'] and report['aStrictPass'] and report['aMatchesControlDirty'] and not report['errors']
        report['bCorrectionEvidence']=report['priorPixelReproduced'] and report['bStrictPass'] and report['bMatchesControlDirty'] and not report['errors']
        # A control that fails to reproduce is also inconclusive, never green.
        report['diagnosticPass']=False
    except Exception as e:
        report['errors'].append(str(e))
        report['complete']=False
        report['diagnosticPass']=False
    finally: save()
    return 0 if report['diagnosticPass'] else 1

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('root',type=Path)
    p.add_argument('out',type=Path)
    args=p.parse_args()
    raise SystemExit(main(args.root,args.out))
