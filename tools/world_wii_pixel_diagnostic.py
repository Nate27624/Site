"""Read-only staged Wii pixel isolation. Untimed diagnostic, NOT a release gate."""
import argparse, json, shutil, tempfile
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_fidelity_visual import page, point, cap, STATE, delta, metric
from world_fidelity_exact_stages import CAND_STAGE, CAND_JS
from world_noon_stage import verify_stage

# Match full references within each configuration (not e236, whose Wii cancels).
ARMS = {
    'dirty': ('', 'full'),
    'full': ('full', 'full'),
    'no-crop': ('no-crop', 'full'),
    'no-cache': ('no-cache-plates', 'no-cache-full'),
    'no-cache-full': ('no-cache-plates&full', 'no-cache-full'),
    'no-cache-no-crop': ('no-cache-plates&no-crop', 'no-cache-full'),
    'no-sparse': ('no-sparse', 'no-sparse-full'),
    'no-sparse-full': ('no-sparse&full', 'no-sparse-full'),
}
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
              'arms': {}, 'comparisons': {}, 'errors': []}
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
            shutil.copytree(root/'candidate'/'stage', folder/'Site'/'p2')
            server = server_for(folder)
            try:
                url = f'http://127.0.0.1:{server.server_port}/Site/p2/test/?'
                with sync_playwright() as pw:
                    browser = pw.chromium.launch(channel='chrome', headless=False)
                    try:
                        for arm,(query,ref) in ARMS.items():
                            path = out/arm
                            path.mkdir()
                            ctx,q = page(browser,url+query,report['errors'])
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
                                                 'pixel':image.getpixel(PIXEL)})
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
                                report['arms'][arm]={'query':query,'reference':ref,'rows':rows,'events':events}
                            finally:
                                ctx.close()
                            save()
                    finally: browser.close()
            finally:
                server.shutdown(); server.server_close()
        require(set(report['arms'])==set(ARMS), 'Incomplete arms')
        for arm,(_,ref) in ARMS.items():
            if arm==ref: continue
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
            report['comparisons'][arm]=rows
        row=report['comparisons']['dirty'][-1]
        require(row['label']=='jitter-15','Wrong final sample')
        report['priorPixelReproduced']=row['pixelDelta']>5
        report['defaultStrictPass']=all(r['whole']['peak']<=5 for r in report['comparisons']['dirty'])
        report['complete']=True
        # Full comparisons and real pose equality retained. If default is red,
        # keep job red even if an optional arm happens to eliminate this pixel.
        report['diagnosticPass']=report['defaultStrictPass'] and not report['errors']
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
