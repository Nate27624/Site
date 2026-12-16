"""Verify the actual uploaded raw art is selected on normal homepage URLs."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': 1344, 'height': 756})
        for suffix in ('', '?view=full', '?view=full&v=42'):
            page.goto(f'http://127.0.0.1:{server.server_port}/index.html{suffix}')
            page.wait_for_function("""() => {
                const s=document.querySelector('#layered-stage'), h=document.querySelector('#layered-house'), d=document.querySelector('#layered-dome'), sky=document.querySelector('#layered-sky');
                return s.dataset.foundation==='raw' && h.naturalWidth===1344 && d.naturalWidth===1344 && sky.naturalWidth===1344 && !d.hidden && document.querySelector('#layered-greenhouse').naturalWidth===1344 && !document.querySelector('#layered-greenhouse').hidden && ['kitchen','rug','sofa','coffee-table','workstation','desk-monitors','desk-chair','potted-plant','blossom-tree','koi-pond','stair-rail-left','stair-rail-right','terrace-fence','rocket'].every(id=>{const im=document.querySelector('#layered-'+id);return im.naturalWidth>0&&!im.hidden});
            }""")
            assert page.locator('#layered-house').get_attribute('src') == 'assets/layered/raw.webp?v=42'
            assert page.locator('#layered-house-select').input_value() == 'raw'
            assert page.locator('#layered-rug').evaluate('(e)=>e.naturalWidth===490 && e.naturalHeight===159')
            assert page.evaluate("""() => {
                const z=id=>Number(getComputedStyle(document.querySelector('#layered-'+id)).zIndex);
                return z('house')<z('rug') && z('rug')<z('sofa') && z('rug')<z('coffee-table') && z('rug')<z('player-fx');
            }""")
            # Match the native floor-registered layout at any viewport size.
            for name, expected in {"kitchen":[27,0,523,424],"sofa":[289,342,340,146],"rug":[305,434,350,114],"coffee-table":[412,419,130,94],"workstation":[857,341,284,121],"desk-monitors":[919,332,150,56],"desk-chair":[969,400,49,67],"potted-plant":[1145,362,55,62],"blossom-tree":[42,335,190,176],"koi-pond":[55,520,255,178],"stair-rail-left":[497,476,190,236],"stair-rail-right":[658,472,150,211],"terrace-fence":[520,195,330,137],"rocket":[900,40,250,88]}.items():
                actual = page.locator('#layered-'+name).evaluate("""e=>{
                    const b=e.getBoundingClientRect(), s=e.parentElement.getBoundingClientRect();
                    return [(b.left-s.left)*1344/s.width,(b.top-s.top)*756/s.height,b.width*1344/s.width,b.height*756/s.height];
                }""")
                assert all(abs(a-b)<1 for a,b in zip(actual,expected)), (name,actual,expected)
            assert page.locator('#layered-workstation').get_attribute('src') == 'assets/layered/desk.webp?v=42'
            assert page.locator('#layered-workstation').evaluate('(e)=>e.naturalWidth===953 && e.naturalHeight===406')
            assert page.locator('#layered-desk-monitors').evaluate('(e)=>e.naturalWidth===771 && e.naturalHeight===287')
            assert page.locator('#layered-desk-chair').evaluate('(e)=>e.naturalWidth===279 && e.naturalHeight===384')
            assert page.locator('#layered-potted-plant').evaluate('(e)=>e.naturalWidth===89 && e.naturalHeight===100')
            assert page.locator('#layered-blossom-tree').evaluate('(e)=>e.naturalWidth===260 && e.naturalHeight===241')
            assert page.locator('#layered-koi-pond').evaluate('(e)=>e.naturalWidth===330 && e.naturalHeight===230')
            assert page.locator('#layered-stair-rail-left').evaluate('(e)=>e.naturalWidth===190 && e.naturalHeight===236')
            assert page.locator('#layered-stair-rail-right').evaluate('(e)=>e.naturalWidth===150 && e.naturalHeight===211')
            assert page.locator('#layered-terrace-fence').evaluate('(e)=>e.naturalWidth===648 && e.naturalHeight===269')
            assert page.locator('#layered-rocket').evaluate('(e)=>e.naturalWidth===473 && e.naturalHeight===166')
            assert page.locator('.layered-object-shadow[data-receiver="rocket"]').count() == 0
            assert page.evaluate("""() => {const z=id=>+getComputedStyle(document.getElementById('layered-'+id)).zIndex;return z('workstation')<z('desk-monitors')&&z('desk-monitors')<z('desk-chair')}""")
            assert page.locator('#layered-sofa').evaluate('(e)=>e.naturalWidth===520 && e.naturalHeight===203')
            assert page.locator('#layered-sofa').get_attribute('src') == 'assets/layered/sofa.webp?v=42'
            assert page.evaluate("""() => Number(getComputedStyle(document.querySelector('#layered-house')).zIndex)>Number(getComputedStyle(document.querySelector('#layered-dome')).zIndex)""")
            assert not page.locator('#layered-house').evaluate("(e)=>e.classList.contains('dome-cutout')")
        assert page.locator('#layered-kitchen').evaluate('(e)=>e.naturalWidth===900 && e.naturalHeight===730')
        displays=page.locator('#layered-desk-monitors ~ canvas[width="771"][height="287"]')
        assert displays.is_visible()
        screen_box=displays.bounding_box()
        monitor_box=page.locator('#layered-desk-monitors').bounding_box()
        assert all(abs(screen_box[k]-monitor_box[k])<0.25 for k in monitor_box), (screen_box,monitor_box)
        for enabled in (False, True):
            page.evaluate("""enabled => {const t=document.querySelector('#layered-monitor-motion');t.checked=enabled;t.dispatchEvent(new Event('input'))}""",enabled)
            assert displays.is_visible()==enabled
        # Sway frames advance, keep the original geometry, and pause on demand.
        tree=page.locator('#layered-blossom-tree')
        page.wait_for_function("document.querySelector('#layered-blossom-tree').dataset.swayReady==='true' && document.querySelector('#layered-blossom-tree').dataset.swayPlaying==='true'")
        assert tree.get_attribute('data-sway-frame-count')=='144'
        first=tree.get_attribute('data-sway-frame')
        page.wait_for_function("(first)=>document.querySelector('#layered-blossom-tree').dataset.swayFrame!==first",arg=first)
        page.evaluate("""() => {const t=document.querySelector('#layered-tree-sway-toggle');t.checked=false;t.dispatchEvent(new Event('input'))}""")
        assert tree.get_attribute('data-sway-playing')=='false'
        assert tree.get_attribute('data-sway-frame')=='0'
        page.wait_for_timeout(450)
        assert tree.get_attribute('data-sway-frame')=='0'
        page.evaluate("""() => {const t=document.querySelector('#layered-tree-sway-toggle');t.checked=true;t.dispatchEvent(new Event('input'))}""")
        page.wait_for_function("document.querySelector('#layered-blossom-tree').dataset.swayFrame!=='0'")
        # Restore the original explorer in the raw scene, including rolling and flight.
        stage = page.locator('#layered-stage').bounding_box()
        def move(x, y):
            page.mouse.move(stage['x']+x*stage['width']/1344, stage['y']+y*stage['height']/756)
        move(570, 550)
        page.wait_for_function("document.querySelector('#layered-player').dataset.drive==='roll' && !document.querySelector('#layered-player').hidden")
        move(585, 550)
        page.wait_for_function("document.querySelector('#layered-player').dataset.wheelFrame!==undefined")
        # Fence is a narrow rail contact receiver; the rocket is decorative.
        move(681, 261)
        page.wait_for_function("document.querySelector('#layered-player').dataset.objectOverlap?.includes('terrace-fence')")
        assert page.locator('.layered-object-shadow[data-receiver="terrace-fence"]').is_visible()
        move(1050, 80)
        page.wait_for_function("!document.querySelector('#layered-player').dataset.objectOverlap && document.querySelector('#layered-player').dataset.drive==='flight'")
        # Contact with visible furniture fades the explorer instead of hiding it behind the sprite.
        move(450, 420)
        page.wait_for_function("document.querySelector('#layered-player').dataset.objectOverlap?.includes('sofa')")
        page.wait_for_function("Number(getComputedStyle(document.querySelector('#layered-player')).opacity)<0.3")
        assert page.locator('#layered-player').evaluate("e=>Number(e.style.zIndex)>Math.max(...Array.from(document.querySelectorAll('#layered-stage img[data-layout-id]'),i=>+getComputedStyle(i).zIndex))")
        sofa_shadow=page.locator('.layered-object-shadow[data-receiver="sofa"]')
        assert sofa_shadow.is_visible()
        assert sofa_shadow.evaluate("""e=>{const s=getComputedStyle(e),im=document.querySelector('#layered-sofa');return s.maskImage.includes('sofa.webp')&&s.maskSize==='100% 100%'&&s.backgroundImage.includes('radial-gradient')&&e.previousElementSibling===im&&s.zIndex===getComputedStyle(im).zIndex}""")
        page.evaluate("""() => {const t=document.querySelector('#layered-object-shadow-toggle');t.checked=false;t.dispatchEvent(new Event('input'))}""")
        assert sofa_shadow.is_hidden()
        page.evaluate("""() => {const t=document.querySelector('#layered-object-shadow-toggle');t.checked=true;t.dispatchEvent(new Event('input'))}""")
        assert sofa_shadow.is_visible()
        move(150, 497)
        page.wait_for_function("document.querySelector('#layered-player').dataset.objectOverlap?.includes('blossom-tree')")
        tree_shadow=page.locator('.layered-object-shadow[data-receiver="blossom-tree"]')
        assert tree_shadow.is_visible()
        page.wait_for_function("() => {const t=document.querySelector('#layered-blossom-tree'),s=document.querySelector('.layered-object-shadow[data-receiver=blossom-tree]');return !s.hidden&&getComputedStyle(s).maskImage.includes(t.getAttribute('src'))}")
        # A hidden tree no longer causes a fade or receive shadows.
        page.evaluate("""() => {const t=document.querySelector('#layered-blossom-tree-toggle');t.checked=false;t.dispatchEvent(new Event('input'))}""")
        assert tree_shadow.is_hidden()
        page.wait_for_function("document.querySelector('#layered-blossom-tree').dataset.swayPlaying==='false'")
        move(151, 498)
        page.wait_for_function("!document.querySelector('#layered-player').dataset.objectOverlap")
        page.wait_for_function("Number(getComputedStyle(document.querySelector('#layered-player')).opacity)>0.95")
        page.evaluate("""() => {const t=document.querySelector('#layered-blossom-tree-toggle');t.checked=true;t.dispatchEvent(new Event('input'))}""")
        move(190, 565)
        page.wait_for_function("document.querySelector('#layered-player').dataset.objectOverlap?.includes('koi-pond')")
        assert page.locator('.layered-object-shadow[data-receiver="koi-pond"]').is_visible()
        # Rails preserve the open stair corridor and only fade on contact.
        move(690, 575)
        page.wait_for_function("document.querySelector('#layered-player').dataset.groundSupport==='main-stairs' && !document.querySelector('#layered-player').dataset.objectOverlap")
        move(620, 582)
        page.wait_for_function("document.querySelector('#layered-player').dataset.objectOverlap?.includes('stair-rail-left')")
        assert page.locator('.layered-object-shadow[data-receiver="stair-rail-left"]').is_visible()
        # Same upper stair corner, different approach: ascend in front,
        # descend behind. Stationary and sub-threshold jitter retain direction.
        move(738, 538)
        move(750, 520)
        page.wait_for_function("document.querySelector('#layered-player').dataset.stairDirection==='up' && document.querySelector('#layered-player').dataset.stairCorner==='front'")
        assert page.locator('#layered-player').evaluate("e=>+e.style.zIndex>+getComputedStyle(document.querySelector('#layered-stair-rail-right')).zIndex")
        move(751, 521)
        assert page.locator('#layered-player').get_attribute('data-stair-direction') == 'up'
        move(766, 500)
        move(750, 520)
        page.wait_for_function("document.querySelector('#layered-player').dataset.stairDirection==='down' && document.querySelector('#layered-player').dataset.stairCorner==='behind'")
        assert page.locator('#layered-player').evaluate("e=>+e.style.zIndex<+getComputedStyle(document.querySelector('#layered-stair-rail-right')).zIndex")
        move(751, 521)
        assert page.locator('#layered-player').get_attribute('data-stair-direction') == 'down'
        # Lower junction: the stair-side body stays behind the post even
        # when its contact falls just outside the narrow rail path.
        move(677, 612)
        move(661, 637)
        page.wait_for_function("document.querySelector('#layered-player').dataset.stairCorner==='behind'")
        assert page.locator('#layered-player').evaluate("e=>+e.style.zIndex<+getComputedStyle(document.querySelector('#layered-stair-rail-right')).zIndex")
        # Contact at the lower post cannot override descending depth.
        move(668, 648)
        page.wait_for_function("document.querySelector('#layered-player').dataset.stairCorner==='behind' && document.querySelector('#layered-player').dataset.objectOverlap?.includes('stair-rail-right')")
        assert page.locator('#layered-player').evaluate("e=>+e.style.zIndex<+getComputedStyle(document.querySelector('#layered-stair-rail-right')).zIndex")
        # Same seam from the landing: ascending is in front.
        move(654, 671)
        move(668, 648)
        page.wait_for_function("document.querySelector('#layered-player').dataset.stairDirection==='up' && document.querySelector('#layered-player').dataset.stairCorner==='front'")
        assert page.locator('#layered-player').evaluate("e=>+e.style.zIndex>+getComputedStyle(document.querySelector('#layered-stair-rail-right')).zIndex")
        # Clear the post on the landing without a lingering foreground mask.
        move(642, 680)
        assert page.locator('#layered-player').get_attribute('data-stair-corner') == 'front'
        # At the left landing, only the near railing is foreground.
        # The rear segment must remain behind the character.
        move(565, 676)
        page.wait_for_function("document.querySelector('#layered-player').dataset.landingDepth==='split'")
        front=page.locator('#layered-landing-foreground')
        assert front.is_visible()
        assert page.evaluate("""() => {
            const p=document.querySelector('#layered-player'),a=document.querySelector('#layered-stair-rail-left'),b=document.querySelector('#layered-landing-foreground');
            return +getComputedStyle(a).zIndex<=+getComputedStyle(p).zIndex && +getComputedStyle(b).zIndex>+getComputedStyle(p).zIndex && a.style.clipPath.startsWith('polygon') && b.style.clipPath.startsWith('polygon') && a.style.clipPath!==b.style.clipPath && a.getAttribute('src')===b.getAttribute('src');
        }""")
        assert page.evaluate("""() => {
            const a=document.querySelector('#layered-stair-rail-left'),b=document.querySelector('#layered-landing-foreground');
            return CSS.supports('clip-path',a.style.clipPath)&&CSS.supports('clip-path',b.style.clipPath)&&a.style.clipPath.includes('evenodd')&&b.style.clipPath.includes('evenodd')&&a.style.clipPath.split(',').length>20&&b.style.clipPath.split(',').length>20;
        }""")
        move(565, 705)
        assert front.is_hidden()
        assert page.locator('#layered-stair-rail-left').evaluate("e=>!e.style.clipPath")
        # The override is local and must disappear outside the corner.
        move(690, 575)
        assert page.locator('#layered-player').get_attribute('data-stair-corner') is None
        move(100, 20)
        page.wait_for_function("document.querySelector('#layered-player').dataset.drive==='flight'")
        assert page.locator('#layered-player').get_attribute('data-stair-direction') == 'none'
        assert page.locator('#layered-player-fx').evaluate("(e)=>Number(e.dataset.fire||0)===0")
        assert page.locator('.layered-object-shadow:visible').count() == 0
        page.locator('#layered-tools summary').click()
        for sprite in ('kitchen','rug','sofa','coffee-table','workstation','desk-monitors','desk-chair','potted-plant','blossom-tree','koi-pond','stair-rail-left','stair-rail-right','terrace-fence','rocket'):
            page.locator(f'#layered-{sprite}-toggle').uncheck()
            assert page.locator(f'#layered-{sprite}').is_hidden()
            page.locator(f'#layered-{sprite}-toggle').check()
            assert page.locator(f'#layered-{sprite}').is_visible()
        page.locator('#layered-greenhouse-toggle').uncheck()
        assert page.locator('#layered-greenhouse').is_hidden()
        page.locator('#layered-greenhouse-toggle').check()
        assert page.locator('#layered-greenhouse').is_visible()
        page.locator('#layered-dome-toggle').uncheck()
        assert page.locator('#layered-dome').is_hidden()
        page.locator('#layered-dome-toggle').check()
        page.locator('#layered-house-select').select_option('house')
        page.wait_for_function("document.querySelector('#layered-stage').dataset.foundation==='house'")
        assert page.locator('#layered-greenhouse').is_hidden()
        for sprite in ('kitchen','rug','sofa','coffee-table','workstation','desk-monitors','desk-chair','potted-plant','blossom-tree','koi-pond','stair-rail-left','stair-rail-right','terrace-fence','rocket'):
            assert page.locator(f'#layered-{sprite}').is_hidden()
        assert not page.locator('#layered-stage').evaluate("(e)=>e.classList.contains('raw-foundation')")
        page.locator('#layered-house-select').select_option('raw')
        page.wait_for_function("document.querySelector('#layered-stage').dataset.foundation==='raw'")
        page.locator('#layered-tools summary').click()
        out=root/'homepage-screenshots'
        out.mkdir(exist_ok=True)
        page.screenshot(path=str(out/'raw-foundation-v42.png'))
        # Editor: layer order, drag, resize, save across reload, restore and export.
        page.locator('#layout-edit-toggle').click()
        assert page.locator('#layout-editor').is_visible()
        page.locator('#layout-object').select_option('terrace-fence')
        z=lambda id: page.locator('#layered-'+id).evaluate("e=>+getComputedStyle(e).zIndex")
        initial_fence=z('terrace-fence')
        assert initial_fence>z('house')
        page.locator('#layout-layer-back').click()
        assert z('terrace-fence')<z('house')
        page.locator('#layout-undo').click()
        assert z('terrace-fence')==initial_fence
        page.locator('#layout-layer-front').click()
        assert z('terrace-fence')>z('stair-rail-right')
        page.locator('#layout-layer-backward').click()
        assert z('terrace-fence')<z('stair-rail-right')
        page.locator('#layout-layer-forward').click()
        assert z('terrace-fence')>z('stair-rail-right')
        page.locator('#layout-layer-back').click()
        assert z('terrace-fence')<z('house')
        page.locator('#layout-layer-controls summary').click()
        page.locator('#layout-object').select_option('rug')
        page.locator('#layout-x').fill('330')
        page.locator('#layout-x').press('Tab')
        assert page.locator('#layered-rug').evaluate("(e)=>Math.abs(parseFloat(e.style.left)*13.44-330)<1")
        page.locator('#layout-object').select_option('coffee-table')
        page.locator('#layout-w').fill('156')
        page.locator('#layout-w').press('Tab')
        assert page.locator('#layout-h').input_value() == '113'
        page.locator('#layout-object').select_option('desk-chair')
        page.locator('#layout-x').fill('980')
        page.locator('#layout-x').press('Tab')
        assert page.locator('#layered-desk-chair').evaluate("e=>Math.abs(parseFloat(e.style.left)*13.44-980)<1")
        page.locator('#layout-object').select_option('desk-monitors')
        assert page.locator('#layout-x').input_value() == '919'
        page.locator('#layout-object').select_option('potted-plant')
        page.locator('#layout-angle').fill('12')
        page.locator('#layout-angle').press('Tab')
        assert page.locator('#layered-potted-plant').evaluate("e=>e.style.transform==='rotate(12deg)'")
        page.locator('#layout-reset-object').click()
        assert page.locator('#layout-angle').input_value() == '0'
        # Rotation changes one sprite, keeps its native center, supports undo and persists.
        page.locator('#layout-object').select_option('rug')
        page.locator('#layout-angle').fill('32')
        page.locator('#layout-angle').press('Tab')
        assert page.locator('#layered-rug').evaluate("e=>e.style.transform==='rotate(32deg)'")
        assert page.locator('#layout-selection').evaluate("e=>e.style.transform==='rotate(32deg)'")
        page.locator('#layout-rotate-right').click()
        assert page.locator('#layout-angle').input_value() == '47'
        page.locator('#layout-undo').click()
        assert page.locator('#layout-angle').input_value() == '32'
        assert page.locator('#layered-sofa').evaluate("e=>e.style.transform==='rotate(0deg)'")
        # Drag sofa via its visible upper-left portion, outside the editor.
        page.locator('#layout-object').select_option('sofa')
        b=page.locator('#layered-sofa').bounding_box()
        page.mouse.move(b['x']+25,b['y']+30)
        page.mouse.down()
        page.mouse.move(b['x']+45,b['y']+40,steps=4)
        page.mouse.up()
        assert int(page.locator('#layout-x').input_value()) > 289
        before_nudge=int(page.locator('#layout-x').input_value())
        page.keyboard.press('ArrowRight')
        assert int(page.locator('#layout-x').input_value()) == before_nudge+1
        page.locator('#layout-done').click()
        assert page.locator('#layout-editor').is_hidden()
        page.reload()
        page.wait_for_function("document.querySelector('#layered-stage').dataset.foundation==='raw' && !document.querySelector('#layered-sofa').hidden")
        page.locator('#layout-edit-toggle').click()
        page.locator('#layout-object').select_option('rug')
        assert page.locator('#layout-x').input_value() == '330'
        assert page.locator('#layout-angle').input_value() == '32'
        assert z('terrace-fence')<z('house')
        with page.expect_download() as d:
            page.locator('#layout-export').click()
        assert d.value.suggested_filename == 'personalrealm-layout.json'
        import json
        exported=json.loads(Path(d.value.path()).read_text())
        assert exported['rotations']['rug'] == 32
        assert exported['layerOrder'].index('terrace-fence') < exported['layerOrder'].index('house')
        page.locator('#layout-reset').click()
        assert page.locator('#layout-x').input_value() == '305'
        assert z('terrace-fence')>z('house')
        assert page.locator('#layout-angle').input_value() == '0'
        page.locator('#layout-done').click()
        # Migrate a previously saved bundled workstation without disturbing other objects.
        page.evaluate("""() => localStorage.setItem('personalrealm.raw-furniture.layout.v1',JSON.stringify({version:1,foundation:'raw',canvas:[1344,756],objects:{workstation:[857,302,284,160],rug:[310,434,350,114]}}))""")
        page.reload()
        page.wait_for_function("document.querySelector('#layered-stage').dataset.foundation==='raw' && !document.querySelector('#layered-workstation').hidden")
        page.locator('#layout-edit-toggle').click()
        page.locator('#layout-object').select_option('workstation')
        assert page.locator('#layout-y').input_value() == '341'
        assert page.locator('#layout-h').input_value() == '121'
        assert page.locator('#layout-angle').input_value() == '0'
        page.locator('#layout-object').select_option('rug')
        assert page.locator('#layout-x').input_value() == '310'
        # Drag an opaque part of the awning, leaving both the room and chef fixed.
        awning=page.locator('[data-kitchen-part="striped-awning"]')
        chef=page.locator('[data-kitchen-part="chef-hat"]')
        awning.wait_for(state='visible')
        assert page.locator('#layout-object optgroup option').count()==128
        initial=awning.bounding_box()
        stationary=chef.bounding_box()
        x,y=initial['x']+initial['width']*.5,initial['y']+initial['height']*.52
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+24,y+10,steps=4)
        page.mouse.up()
        assert page.locator('#layout-object').input_value()=='kitchen/striped-awning'
        moved=awning.bounding_box()
        assert abs(moved['x']-initial['x']-24)<1
        assert chef.bounding_box()==stationary
        page.locator('#layout-undo').click()
        assert awning.bounding_box()==initial
        page.locator('#layout-rotate-right').click()
        page.locator('#layout-layer-front').click()
        page.reload()
        awning.wait_for(state='visible')
        page.locator('#layout-edit-toggle').click()
        page.locator('#layout-object').select_option('kitchen/striped-awning')
        assert page.locator('#layout-angle').input_value()=='15'
        assert page.locator('#layout-layer-front').is_disabled()
        with page.expect_download() as out:
            page.locator('#layout-export').click()
        saved=json.loads(Path(out.value.path()).read_text())['kitchenSprites']
        assert saved['rotations']['striped-awning']==15 and saved['layerOrder'][-1]=='striped-awning'
        page.locator('#layout-reset-object').click()
        assert awning.bounding_box()==initial
        browser.close()
finally:
    server.shutdown()
print('Raw foundation browser checks passed')
