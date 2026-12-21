"""The sky fills the window while the original art and inputs stay in frame."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width':1344,'height':756})
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&v=233')
        sky=page.locator('#layered-sky')
        page.wait_for_function("document.querySelector('#layered-sky').naturalWidth>0")
        for w,h in [(1344,756),(1920,540),(390,844),(844,390),(768,1024),(360,360)]:
            page.set_viewport_size({'width':w,'height':h})
            page.wait_for_function('''() => {
                const s=document.getElementById('layered-sky'),box=s.getBoundingClientRect();
                const stage=document.getElementById('layered-stage').getBoundingClientRect();
                const canvas=document.getElementById('layered-world').getBoundingClientRect();
                const near=(a,b)=>Math.abs(a-b)<1;
                return near(box.left,0)&&near(box.top,0)&&near(box.right,innerWidth)
                    &&near(box.bottom,innerHeight)&&getComputedStyle(s).objectFit==='cover'
                    &&near(canvas.width,innerWidth)&&near(canvas.height,innerHeight)
                    &&near(stage.width/1344,stage.height/756)
                    &&near(stage.left,Math.max(0,(innerWidth-stage.width)/2))
                    &&near(stage.top,Math.max(0,(innerHeight-stage.height)/2))
                    &&stage.right<=innerWidth+1&&stage.bottom<=innerHeight+1
                    &&document.documentElement.scrollWidth===innerWidth
                    &&document.documentElement.scrollHeight===innerHeight;
            }''')
            page.wait_for_function('''() => {
                const skin=(name,x,y)=>document.getElementById('layered-'+name)
                    .getContext('2d').getImageData(2*x,2*y,1,1).data[3];
                const crown=document.getElementById('layered-dome-crown').getBoundingClientRect();
                const base=document.getElementById('layered-deck-underside').getBoundingClientRect();
                const stage=document.getElementById('layered-stage').getBoundingClientRect();
                const waterfall=document.getElementById('layered-water-body').getBoundingClientRect();
                return crown.top>=2&&base.bottom<=innerHeight-2
                    &&crown.top<stage.top&&base.bottom>stage.bottom
                    &&Array.from({length:80},(_,i)=>skin('dome-crown',106+i,9)).some(alpha=>alpha>110)
                    &&skin('deck-underside',130,18)>230
                    &&waterfall.bottom>=innerHeight-1;
            }''')
            assert page.evaluate('''()=>{
                const cap=document.getElementById('layered-dome-crown').getContext('2d');
                const old=document.getElementById('layered-orrery').getContext('2d');
                let count=0,difference=0;
                for(let x=750;x<=757;x++){
                    const a=cap.getImageData((x-606)*2,83,1,1).data;
                    const b=old.getImageData((x-641)*2,0,1,1).data;
                    if(a[3]<175||b[3]<175)continue;
                    count++;
                    difference+=Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])+Math.abs(a[2]-b[2]);
                }
                return count>=4&&difference/count<42;
            }'''), 'The joined chain should carry the original chain texture at the cut.'
            assert page.evaluate('''()=>{
                const cx=id=>{
                    const r=document.getElementById('layered-'+id).getBoundingClientRect();
                    return r.left+r.width/2;
                };
                const d=document.getElementById('layered-dome-crown');
                const r=d.getBoundingClientRect(),hub=r.left+(754-606)*r.width/310;
                if(['orrery','star-beam','star-dial'].some(id=>Math.abs(cx(id)-hub)>.65))return false;
                const g=d.getContext('2d'),base=document.getElementById('layered-deck-underside').getContext('2d');
                // Both sides of the old cuts have real coverage at the original scale.
                let brass=0;
                for(let x=630;x<886;x++){
                    const a=g.getImageData((x-606)*2,83,1,1).data;
                    const b=g.getImageData((x-606)*2,87,1,1).data;
                    if(a[0]>125&&a[0]>a[2]*1.35&&a[3]>150&&b[3]>60)brass++;
                }
                let stone=0;
                for(let x=620;x<864;x+=2){
                    if([6,9,11].every(y=>base.getImageData((x-605)*2,y,1,1).data[3]>245))stone++;
                }
                return brass>=20&&stone>=113;
            }'''), 'The original textures overlap and the hanging assembly shares the crown axis.'
            assert page.evaluate('''()=>{
                const harness=document.getElementById('layered-dome-harness');
                const orrery=document.getElementById('layered-orrery');
                const h=harness.getBoundingClientRect(),o=orrery.getBoundingClientRect();
                if(Math.abs(h.x+h.width/2-o.x-o.width/2)>.5)return false;
                const ctx=harness.getContext('2d');
                const brass=(x,y)=>ctx.getImageData((x+124)*2-.5,(y+31)*2,1,1).data;
                return [[0,-25],[-104,26],[104,26],[-56,26],[56,26],[36,34],[-36,34]].every(([x,y])=>{
                    const [red,green,blue,alpha]=brass(x,y);
                    return alpha>170&&red>blue*1.15;
                });
            }'''), 'The collar, both saddle plates and central eye remain physically joined and centered.'
            expect(page.get_by_role('button',name='Sit on beanbag')).to_be_in_viewport()
            expect(page.locator('#hud summary')).to_be_in_viewport()
            if w==390:
                page.mouse.move(220,83)
                expect(page.locator('#layered-player')).to_have_attribute('data-viewport-only','')
        # On a short window the menu still fits with all four game choices.
        for width in [700,390]:
            page.set_viewport_size({'width':width,'height':175})
            trigger=page.get_by_role('button',name='Open Daily Dive at the waterfall')
            trigger.press('Enter')
            dialog=page.get_by_role('dialog',name='Daily Dive')
            expect(dialog).to_be_visible()
            assert dialog.evaluate('''d=>{
                const bounds=d.getBoundingClientRect();
                return bounds.top>=0&&bounds.bottom<=innerHeight&&bounds.left>=0&&bounds.right<=innerWidth
                    &&[...d.querySelectorAll('a')].every(a=>{
                      const r=a.getBoundingClientRect();
                      return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth;
                    });
            }''')
            page.keyboard.press('Escape')
            expect(dialog).to_be_hidden()
        browser.close()
finally:
    server.shutdown()
print('The sky covers portrait, square, standard and ultrawide windows without clipping the house')
