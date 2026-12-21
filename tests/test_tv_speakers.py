"""The lounge TV and speakers work independently without autoplay."""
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
url = f'http://127.0.0.1:{server.server_port}/?view=full&v=223'
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': 1344, 'height': 756})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.add_init_script('''(() => {
            window.riffSources=0;
            const start=AudioBufferSourceNode.prototype.start;
            AudioBufferSourceNode.prototype.start=function(...args){
                ++window.riffSources;return start.apply(this,args);
            };
            const connect=AudioNode.prototype.connect;
            AudioNode.prototype.connect=function(...args){
                if(args[0] instanceof AudioDestinationNode){
                    window.riffMonitor=this.context.createAnalyser();
                    connect.call(this,window.riffMonitor);
                }
                return connect.apply(this,args);
            };
        })();''')
        page.goto(url)
        stage = page.locator('#layered-stage')
        tv = page.locator('#layered-mountain-screen')
        power = page.get_by_role('button', name='Toggle TV power')
        expect(power).to_have_attribute('aria-pressed', 'true')
        page.wait_for_function('''() => {
            const c=document.querySelector('#layered-mountain-screen').getContext('2d');
            return c.getImageData(45,53,1,1).data[0]>120;
        }''')
        assert page.evaluate('window.riffSources') == 0

        page.mouse.click(263,408)
        expect(power).to_have_attribute('aria-pressed', 'false')
        expect(stage).to_have_attribute('data-lounge-tv', 'off')
        page.wait_for_function('''() => {
            const c=document.querySelector('#layered-mountain-screen').getContext('2d');
            const [r,g,b,a]=c.getImageData(45,53,1,1).data;
            return a===255&&r<70&&g<70&&b<70;
        }''')
        glass=tv.evaluate('c=>c.toDataURL()')
        page.wait_for_timeout(315)
        assert tv.evaluate('c=>c.toDataURL()') == glass
        assert page.evaluate('window.riffSources') == 0

        page.mouse.click(223,430)
        expect(stage).to_have_attribute('data-lounge-riff', 'playing')
        assert page.evaluate('window.riffSources') == 21
        page.wait_for_function('''() => {
            if(!window.riffMonitor)return false;
            const wave=new Float32Array(window.riffMonitor.fftSize);
            window.riffMonitor.getFloatTimeDomainData(wave);
            return Math.sqrt(wave.reduce((sum,x)=>sum+x*x,0)/wave.length)>.001
                &&wave.every(x=>Math.abs(x)<.6);
        }''')
        expect(power).to_have_attribute('aria-pressed', 'false')
        page.mouse.click(300,412)  # A second tap doesn't stack another track.
        assert page.evaluate('window.riffSources') == 21

        power.press('Enter')
        expect(power).to_have_attribute('aria-pressed', 'true')
        expect(stage).to_have_attribute('data-lounge-tv', 'on')
        page.wait_for_function('old => document.querySelector("#layered-mountain-screen").toDataURL()!==old', arg=glass)
        expect(stage).not_to_have_attribute('data-lounge-riff', 'playing', timeout=6500)
        page.mouse.click(300,411)
        expect(stage).to_have_attribute('data-lounge-riff', 'playing')
        assert page.evaluate('window.riffSources') == 42
        expect(power).to_have_attribute('aria-pressed', 'true')

        # An intentional console tap can wake the TV for bowling.
        power.press('Enter')
        expect(power).to_have_attribute('aria-pressed', 'false')
        page.mouse.click(255,463)
        expect(power).to_have_attribute('aria-pressed', 'true')
        expect(stage).to_have_attribute('data-wii-loading', 'insert')
        assert not errors, errors
        page.close()

        phone=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,
                               has_touch=True,reduced_motion='reduce')
        phone.goto(url)
        stage=phone.locator('#layered-stage')
        phone.wait_for_function('''() => {
            const c=document.querySelector('#layered-mountain-screen').getContext('2d');
            return c.getImageData(45,53,1,1).data[0]>120;
        }''')
        box=stage.bounding_box()
        def tap(x,y):
            phone.touchscreen.tap(box['x']+box['width']*x/1344,box['y']+box['height']*y/756)
        tap(263,408)
        expect(stage).to_have_attribute('data-lounge-tv','off')
        tap(223,430)
        expect(stage).to_have_attribute('data-lounge-riff','playing')
        expect(stage).to_have_attribute('data-lounge-tv','off')
        browser.close()
finally:
    server.shutdown()
print('The TV toggle and real guitar audio work independently with mouse, keyboard, and touch')
