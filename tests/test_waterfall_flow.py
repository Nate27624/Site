"""The pond waterfall flows continuously from lip to bottom without repaints."""
from functools import partial
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from browser_fixture import release_root, visit, reload_home, assert_release
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = release_root(Path(__file__).resolve().parents[1])
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for reduced, viewport in [('no-preference', {'width':1060,'height':980}),
                                  ('reduce', {'width':390,'height':844})]:
            page = browser.new_page(viewport=viewport, reduced_motion=reduced)
            errors=[]
            page.on('pageerror',lambda error:errors.append(str(error)))
            visit(page,f'http://127.0.0.1:{server.server_port}/?view=full&v=230'+('&fallbody=crop' if os.environ.get('REALM_TEST_FALLBODY')=='crop' else ''))
            flow=page.locator('#layered-water-flow')
            body=page.locator('#layered-water-body')
            expect(flow).to_have_attribute('data-ready','true')
            expect(flow.locator('span')).to_have_count(2)
            expect(flow).to_have_attribute('data-ribbon-preparation','prepared-png')
            flow.evaluate('''f=>new Promise((resolve,reject)=>{
                const begin=performance.now();
                const check=()=>{
                const b=document.getElementById('layered-water-body'),r=f.getBoundingClientRect();
                const crop=b.width===225,bodyRect=b.getBoundingClientRect();
                if(r.bottom>=innerHeight-1&&(crop?Math.abs(r.width-bodyRect.width)<1:r.width<bodyRect.width*.45)
                    &&getComputedStyle(f).clipPath.startsWith('polygon')
                    &&[...f.children].every(el=>getComputedStyle(el).backgroundImage.includes('/assets/layered/prepared-waterfall/'))
                    &&b.getContext('2d').getImageData(crop?147:180,b.height-4,1,1).data[3]>220){resolve(true);return}
                if(performance.now()-begin>3000){reject(Error('Waterfall did not fill the viewport'));return}
                requestAnimationFrame(check);
                };
                check();
            })''')
            crest=page.locator('#layered-water-crest')
            expect(crest).to_be_visible()
            assert flow.evaluate("el=>getComputedStyle(el).maskImage.startsWith('linear-gradient')")
            assert crest.evaluate('''c=>{
                const g=c.getContext('2d'),pixels=g.getImageData(0,0,c.width,c.height).data;
                let pond=0,fall=0;
                for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
                    if(pixels[(y*c.width+x)*4+3]<18)continue;
                    const below=y+670-(689+.366*(x+44-54));
                    if(below< -3)pond++;
                    if(below>7)fall++;
                }
                return pond>3&&fall>8;
            }'''), 'Crest highlights should travel from the pond surface down across the lip.'
            crest_before=crest.evaluate('c=>c.toDataURL()')
            body_before=body.evaluate('b=>b.toDataURL()')
            # Read the composed transforms (not just the animation declarations).
            result=flow.evaluate('''async f=>{
                const a=[...f.children],read=()=>a.map(el=>new DOMMatrix(getComputedStyle(el).transform).m42);
                const before=read();
                await new Promise(r=>setTimeout(r,137));
                return {before,after:read(),continuous:a.every(el=>{
                   const anim=el.getAnimations()[0],timing=anim.effect.getTiming();
                   return timing.iterations===Infinity&&timing.easing==='linear'&&[1640,2840].includes(timing.duration)
                       &&anim.effect.getKeyframes().every(k=>typeof k.transform==='string');
                })};
            }''')
            assert result['continuous']
            if reduced=='reduce':
                assert result['before']==result['after']
                assert crest.evaluate('c=>c.toDataURL()')==crest_before
            else:
                assert all(abs(a-b)>1 for a,b in zip(result['before'],result['after'])),result
                assert body.evaluate('b=>b.toDataURL()')==body_before
                assert crest.evaluate('c=>c.toDataURL()')!=crest_before
                before_depth=body.get_attribute('data-ready')
                page.set_viewport_size({'width':1060,'height':1070})
                page.wait_for_function('''before => {
                    const f=document.getElementById('layered-water-body');
                    return f.dataset.ready!==before&&f.getBoundingClientRect().bottom>=innerHeight-1
                        && f.getContext('2d').getImageData(f.width===225?147:180,f.height-4,1,1).data[3]>220;
                }''',arg=before_depth)
                assert body.evaluate('b=>b.toDataURL()')!=body_before
            assert not errors,errors
            assert_release(page);page.close()
        browser.close()
finally:
    server.shutdown()
print('Both waterfall layers move to the bottom, resize, and respect reduced motion')
