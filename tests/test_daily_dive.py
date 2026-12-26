"""Exercise the actual waterfall target on the published layered homepage route."""
from functools import partial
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
url = f'http://127.0.0.1:{server.server_port}/?view=full&v=215'
links = [
    ('Krillion', 'https://krillion.io/'),
    ('Worldle', 'https://worldle.teuteuf.fr/'),
    ('Globle', 'https://globle-game.com/'),
    ('Mario Heardle', 'https://ninjigalaxy.github.io/mario-heardle/'),
]
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for opts in (
            {'viewport': {'width': 1344, 'height': 756}},
            {'viewport': {'width': 700, 'height': 240}},
            {'viewport': {'width': 390, 'height': 844}, 'is_mobile': True, 'has_touch': True,
             'reduced_motion': 'reduce'},
        ):
            page = browser.new_page(**opts)
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            visit(page,url)
            expect(page.locator('#layered-stage')).to_be_visible()
            header=page.locator('#hud-panel')
            name = header.locator('header h1')
            expect(name).to_have_text('PersonalRealm')
            assert name.evaluate("""h => {
                const image=h.querySelector('img');
                const tab=document.querySelector('link[rel=icon]');
                return image?.src===tab?.href && image.alt==='' && image.complete && image.naturalWidth>0;
            }""")
            expect(header.locator('header p, #portfolio p, .note, footer')).to_have_count(0)
            expect(header.locator('#search-form #query')).to_have_attribute('placeholder','Search the web')
            expect(header.locator('#quicklinks #projects')).to_have_attribute('href','https://github.com/Nate27624')
            host = page.locator('#daily-deep-dive')
            trigger = host.get_by_role('button', name='Open Daily Dive at the waterfall')
            expect(trigger).to_be_visible()
            expect(trigger).to_have_attribute('aria-expanded', 'false')
            expect(trigger.locator('span')).to_have_css('opacity', '0.62')
            # The opt-in splash is never active on unrelated scenery clicks.
            def point(x, y):
                r = page.locator('#layered-stage').bounding_box()
                return r['x'] + r['width'] * x / 1344, r['y'] + r['height'] * y / 756

            tap = page.touchscreen.tap if opts.get('has_touch') else page.mouse.click
            tap(*point(335, 550))  # The pond is still available to the house.
            expect(host.locator('dialog')).not_to_have_attribute('open', '')
            # Tap the falling water away from the visible label.
            if opts.get('has_touch'):
                x, bottom = point(75, 756)
                tap(x, bottom + 45)  # The curtain continues below the letterboxed house.
            else:
                # Passing across the waterfall without dwelling should not launch the splash.
                outside=(opts['viewport']['width']-6,opts['viewport']['height']-6)
                panel=host.locator('dialog')
                page.mouse.move(*point(75, 710))
                page.mouse.move(*outside)
                page.wait_for_timeout(185)
                assert not panel.evaluate('d=>d.open')
                expect(host.locator('.crest')).to_have_count(0)

                # A far move also closes immediately after reveal, during the opening animation.
                panel.evaluate("""d=>{
                    const style=document.createElement('style');
                    style.id='slow-splash-for-test';
                    style.textContent='.dive-panel { animation-duration: 20s !important; }';
                    d.getRootNode().append(style);
                }""")
                page.mouse.move(*point(75, 710))
                expect(panel).to_be_visible()
                assert not panel.evaluate("d=>d.classList.contains('settled')")
                spray=panel.locator('.scene-spray')
                # The spray intentionally cleans itself up after 1.87s.
                # Check all transient properties atomically in the same
                # sampled frame, rather than waiting across tool round trips
                # that may exceed the lifetime on a slower software renderer.
                page.wait_for_function("""() => {
                    const host=document.querySelector('#daily-deep-dive').shadowRoot;
                    const menu=host.querySelector('dialog'),pane=menu.querySelector('.dive-panel');
                    const grow=pane.getAnimations().find(a=>a.animationName==='resurface');
                    const bead=[...menu.querySelectorAll('.scene-drop')].flatMap(e=>e.getAnimations())
                        .find(a=>a.animationName==='scene-bead'&&a.effect.getTiming().delay===0);
                    if(!grow||!bead||grow.startTime==null||bead.startTime==null)return false;
                    const rect=menu.getBoundingClientRect(),button=host.querySelector('.trigger').getBoundingClientRect();
                    const [x,y]=getComputedStyle(pane).transformOrigin.split(' ').map(parseFloat);
                    const fx=menu.querySelector('.scene-spray'),box=fx.getBoundingClientRect();
                    const dots=[...fx.querySelectorAll('.scene-drop')].map(el=>[
                      parseFloat(el.style.getPropertyValue('--x')),
                      parseFloat(el.style.getPropertyValue('--y'))]);
                    return Math.abs(grow.startTime-bead.startTime)<=16
                        && Math.abs(rect.left+x-button.left-button.width/2)<1.5
                        && Math.abs(rect.top+y-Math.min(innerHeight,button.top+button.height/2))<1.5
                        && grow.effect.getKeyframes().every(frame=>!('clipPath' in frame))
                        && fx.getAttribute('aria-hidden')==='true' && getComputedStyle(fx).pointerEvents==='none'
                        && box.x===0&&box.y===0&&box.width===innerWidth&&box.height===innerHeight
                        && dots.length===18&&fx.querySelectorAll('.scene-ripple').length>=9
                        && [[0,0],[0,1],[1,0],[1,1]].every(([a,b])=>
                            dots.some(([x,y])=>Number(x>50)===a&&Number(y>50)===b));
                }""",timeout=2600)
                bounds=panel.bounding_box()
                edge=bounds['x']+bounds['width']
                mid=bounds['y']+bounds['height']/2
                page.mouse.move(edge-4,mid)
                page.mouse.move(edge+22,mid,steps=4)
                assert panel.evaluate('d=>d.open'), 'a small overshoot during the animation is not leaving'
                page.mouse.move(*outside)
                assert not panel.evaluate('d=>d.open'), 'exit must interrupt the entrance animation'
                expect(host.locator('.crest')).to_have_count(0)
                expect(spray.locator('i')).to_have_count(0)
                panel.evaluate("d=>d.getRootNode().getElementById('slow-splash-for-test').remove()")

                # Open on mouseover without pressing any mouse button.
                page.mouse.move(*point(75, 710))
            expect(host.locator('.crest')).to_have_count(0)
            menu = host.get_by_role('dialog', name='Daily Dive')
            expect(menu).to_be_visible()
            expect(menu.locator('svg.water-sheet')).to_be_visible()
            expect(menu.locator('header > :not(h2), nav small')).to_have_count(0)
            expect(menu.locator('header')).to_have_css('padding-left','47px')
            title=menu.get_by_role('heading',name='Daily Dive')
            assert 'DynaPuff' in title.evaluate('e=>getComputedStyle(e).fontFamily')
            assert 'DynaPuff' in menu.locator('.game strong').first.evaluate('e=>getComputedStyle(e).fontFamily')
            assert page.evaluate("""async()=>{
                const type=await document.fonts.load('650 35px DynaPuff','Daily Dive');
                return type.length===1&&type[0].status==='loaded';
            }""")
            expect(title).to_have_css('background-clip','text')

            expect(menu.locator('svg .splash-spray path')).to_have_count(8)
            expect(menu.get_by_role('button')).to_have_count(0)
            expect(host.locator('.splash .ring')).to_have_count(0)
            expect(trigger).to_have_attribute('aria-expanded', 'true')
            if opts.get('has_touch'):
                expect(host.locator('.crest')).to_have_count(0)
                expect(menu.locator('.scene-spray i')).to_have_count(0)
            # Check the composed layout after the visual splash transition.
            page.wait_for_function("""() => {
                const d=document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog');
                return d.open && (d.classList.contains('settled') || matchMedia('(prefers-reduced-motion: reduce)').matches);
            }""")
            menu_box = menu.bounding_box()
            expect(menu).to_have_css('overflow-y', 'visible')
            # Keep the left-side placement on wide screens, not viewport-center.
            if opts['viewport']['width'] >= 700:
                marker=trigger.bounding_box()
                target=max(14,min(opts['viewport']['width']-menu_box['width']-14,marker['x']+marker['width']/2-78))
                assert abs(menu_box['x']-target)<2, (menu_box,target)
            clip = menu.evaluate('d => d.clientHeight >= d.querySelector("nav").offsetTop + d.querySelector("nav").offsetHeight')
            assert clip, menu_box
            assert menu_box['x'] >= 0 and menu_box['x'] + menu_box['width'] <= opts['viewport']['width']
            assert menu_box['y'] >= 0 and menu_box['y'] + menu_box['height'] <= opts['viewport']['height']
            for name, href in links:
                game = menu.get_by_role('link', name=name, exact=False)
                expect(game).to_be_visible()
                expect(game).to_have_attribute('href', href)
                expect(game).to_have_attribute('target', '_blank')
            for gamename, icon in [('Krillion','krillion.png'), ('Worldle','worldle.png'),
                                   ('Globle','globle.svg'), ('Mario Heardle','mario-heardle.svg')]:
                badge=menu.get_by_role('link',name=gamename,exact=True).locator('img')
                expect(badge).to_be_visible()
                assert badge.evaluate('img=>new URL(img.src).origin===location.origin && new URL(img.src).pathname.endsWith("/assets/game-icons/'+icon+'")'), gamename
                assert badge.evaluate('img=>img.complete && img.naturalWidth>0'), gamename
            guide = menu.locator('.dive-guide')
            expect(guide.locator('svg.pointer-pal')).to_be_attached()
            expect(page.locator('#layered-stage')).to_have_attribute('data-daily-dive-open', '')
            # Keep both arms visible while using the near one to indicate the tile.
            if not opts.get('has_touch'):
                globe = menu.get_by_role('link', name='Globle', exact=False)
                box = globe.bounding_box()
                x, y = box['x']+box['width']*.7, box['y']+box['height']*.5
                page.mouse.move(x, y)
                expect(guide).to_have_attribute('data-side', 'left')
                expect(guide.locator('.arm-left .arm-point')).to_be_visible()
                expect(guide.locator('.arm-right .arm-rest')).to_be_visible()
                expect(guide.locator('.arm-left .arm-point .cartoon-glove')).to_have_css('fill','rgb(255, 254, 250)')
                expect(guide.locator('.arm-right .arm-rest .cartoon-arm')).to_have_css('stroke','rgb(23, 20, 28)')
                assert guide.evaluate("""g => {
                    const rig=g.querySelector('.menu-arms'),arrow=g.querySelector('.pointer-arrow');
                    const face=g.querySelector('.pointer-eyes'),arm=g.querySelector('.arm-left');
                    const root=new DOMPoint(0,0).matrixTransform(arm.getScreenCTM());
                    const eyes=new DOMPoint(10.55,13.4).matrixTransform(face.getScreenCTM());
                    return root.y-eyes.y>5 && !!(rig.compareDocumentPosition(arrow)&Node.DOCUMENT_POSITION_FOLLOWING);
                }""")

                expect(globe).to_have_class('game globe is-pointed')
                expect(globe).to_have_css('cursor','none')
                far=box['x']+box['width']*.83
                page.mouse.move(far,y) # Facing right while indicating a target to the left.
                expect(guide).to_have_attribute('data-reach-layer','front')
                front=guide.locator('.front-reach')
                expect(front.locator('.arm-left')).to_be_visible()
                expect(front).to_have_attribute('clip-path','url(#dive-reach-cut)')
                assert front.evaluate("u=>!!(u.compareDocumentPosition(u.parentElement.querySelector('.menu-head'))&Node.DOCUMENT_POSITION_FOLLOWING)")
                page.mouse.move(x,y) # Facing the target again: the arm goes behind.
                expect(guide).to_have_attribute('data-reach-layer','back')
                expect(front.locator('.arm-left')).to_have_count(0)

                def expect_hotspot(px, py):
                    page.wait_for_function("""([x,y]) => {
                       const g=document.getElementById('daily-deep-dive').shadowRoot.querySelector('.dive-guide');
                       const r=g.getBoundingClientRect();
                       return !g.hidden && Math.abs(r.left-x)<2 && Math.abs(r.top-y)<2;
                    }""", arg=[px,py])

                expect_hotspot(x,y)
                x2, y2 = box['x']+box['width']*.3, y+7
                page.mouse.move(x2,y2)
                expect_hotspot(x2,y2)
                expect(guide).to_have_attribute('data-side', 'right')
                expect(guide).not_to_have_attribute('data-idle','')
                arrow=guide.locator('.pointer-arrow')
                def expect_aim():
                    page.wait_for_function("""() => {
                       const root=document.getElementById('daily-deep-dive').shadowRoot;
                       const guide=root.querySelector('.dive-guide');
                       const tile=root.querySelector('.game.is-pointed')?.getBoundingClientRect();
                       const aim=guide.querySelector('.arm-'+guide.dataset.side+' .arm-aim');
                       if(!tile||!aim||getComputedStyle(aim).display==='none')return false;
                       const matrix=aim.getScreenCTM();
                       const p=new DOMPoint(0,0).matrixTransform(matrix),q=new DOMPoint(18,0).matrixTransform(matrix);
                       const sx=q.x-p.x,sy=q.y-p.y,tx=tile.left+tile.width/2-p.x,ty=tile.top+tile.height/2-p.y;
                       const line=(sx*tx+sy*ty)/(Math.hypot(sx,sy)*Math.hypot(tx,ty));
                       const eyes=new DOMPoint(10.55,13.4).matrixTransform(guide.querySelector('.pointer-eyes').getScreenCTM());
                       const brim=new DOMPoint(15,8.8).matrixTransform(guide.querySelector('.menu-hat').getScreenCTM());
                       return line>.995 && Math.abs(eyes.x-brim.x)<2 && eyes.y-brim.y>3 && eyes.y-brim.y<6;
                    }""",timeout=2500)
                expect_aim()
                # The menu uses the original house steering and the arrow's actual tip.
                page.wait_for_function("""([x,y]) => {
                  const d=document.getElementById('daily-deep-dive').shadowRoot;
                  const arrow=d.querySelector('.menu-bot .pointer-arrow');
                  const path=arrow.querySelector('path');
                  const tip=new DOMPoint(15,-5).matrixTransform(path.getScreenCTM());
                  const a=arrow.transform.baseVal.getItem(0).angle;
                  const house=Number(document.getElementById('layered-player').dataset.heading)+90;
                  return Math.abs(tip.x-x)<1.6 && Math.abs(tip.y-y)<1.6
                     && Math.abs(((a-house+540)%360)-180)<1 && Math.sin(a*Math.PI/180)<-.94;
                }""", arg=[x2,y2])
                # A pause changes the hand only; the arrow settles and stays on the mouse.
                expect(guide).to_have_attribute('data-idle','',timeout=2300)
                angle=arrow.get_attribute('transform')
                expect(guide.locator('.arm-right .arm-invite')).to_be_visible()
                expect(guide.locator('.arm-left .arm-rest')).to_be_visible()
                expect_hotspot(x2,y2)
                page.mouse.move(x2+1,y2) # Single-pixel sensor noise is not a new movement.
                expect(guide).to_have_attribute('data-idle','')
                expect(arrow).to_have_attribute('transform',angle)
                page.mouse.move(x2+8,y2)
                expect(guide).not_to_have_attribute('data-idle','')
                expect(guide.locator('.arm-right .arm-point')).to_be_visible()
                # Close to the bottom edge, the hand must turn up toward the tile.
                page.mouse.move(box['x']+box['width']*.48,box['y']+box['height']*.84)
                expect_aim()
                # Resting over the title is not a choice and does not play the cue.
                menu.get_by_role('heading',name='Daily Dive').hover()
                page.wait_for_timeout(970)
                expect(guide).not_to_have_attribute('data-idle','')
                expect(menu.locator('.scene-spray i')).to_have_count(0)
                expect(menu.locator('.is-pointed')).to_have_count(0)
                menu.get_by_role('link', name='Krillion', exact=False).focus()
                page.keyboard.press('ArrowRight')
                expect(menu.get_by_role('link', name='Worldle', exact=False)).to_be_focused()
                expect(guide).to_have_attribute('data-side', 'right')
                expect(guide.locator('.arm-right .arm-point')).to_be_visible()
                expect(guide.locator('.arm-left .arm-rest')).to_be_visible()
                page.keyboard.press('ArrowDown')
                expect(menu.get_by_role('link', name='Mario Heardle', exact=False)).to_be_focused()
                expect(menu.locator('.game.note')).to_have_class('game note is-pointed')
            else:
                game=menu.locator('.game.note')
                rect=game.bounding_box()
                game.dispatch_event('pointerdown', {'pointerType':'touch', 'clientX':rect['x']+rect['width']*.3, 'clientY':rect['y']+rect['height']*.5})
                expect(guide).to_have_attribute('data-side', 'right')
                expect(guide.locator('.arm-right .arm-point')).to_be_visible()
                expect(guide).not_to_have_attribute('data-idle','')
            # The guide cannot steal a mouse/touch click from a game.
            expect(guide).to_have_css('pointer-events', 'none')
            # Game links open in a new tab and reset Daily Dive in the original tab.
            page.context.route(links[0][1], lambda route: route.fulfill(status=200, body='Link destination'))
            with page.expect_popup() as popup:
                game=menu.get_by_role('link', name='Krillion', exact=True)
                if opts.get('has_touch'):
                    game.tap()
                else:
                    game.click()
            expect(popup.value.locator('body')).to_have_text('Link destination')
            expect(menu).to_be_hidden()
            expect(guide).to_be_hidden()
            expect(host.locator('.scene-spray i, .is-pointed')).to_have_count(0)
            assert host.locator('dialog').evaluate("d=>d.returnValue")== 'game-link'
            popup.value.close()
            expect(menu).to_be_hidden()  # Returning does not reopen the old splash.
            expect(menu).to_be_hidden()
            expect(trigger).to_be_focused()
            expect(trigger).to_have_attribute('aria-expanded', 'false')
            expect(page.locator('#layered-stage')).not_to_have_attribute('data-daily-dive-open', '')
            if opts.get('has_touch'):
                x, bottom = point(75, 756)
                tap(x,bottom+45)
                expect(menu).to_be_visible()
                tap(opts['viewport']['width']-6,16)
                expect(menu).to_be_hidden()
            else:
                trigger.press('Enter')
                expect(menu).to_be_visible()
                with page.expect_popup() as keyboard_tab:
                    menu.get_by_role('link',name='Krillion',exact=True).press('Enter')
                expect(keyboard_tab.value.locator('body')).to_have_text('Link destination')
                keyboard_tab.value.close()
                expect(menu).to_be_hidden()
                expect(trigger).to_be_focused()
                page.mouse.move(*point(77, 710))
                expect(menu).to_be_visible()
                page.keyboard.press('Escape')
                expect(menu).to_be_hidden()
                # Escape over the hover target must not immediately reopen it.
                page.wait_for_timeout(460)
                expect(menu).to_be_hidden()
                outside=(opts['viewport']['width']-6,opts['viewport']['height']-6)
                page.mouse.move(*outside)
                page.mouse.move(*point(77, 710))
                expect(menu).to_be_visible()
                # The gap from the opening hotspot to the menu isn't an exit.
                expect(menu).to_be_visible()
                menu.get_by_role('heading',name='Daily Dive').hover()
                expect(guide).to_be_visible()
                panel=host.locator('dialog')
                pane=panel.locator('.dive-panel')
                expect(panel).to_have_class('splash-live settled')
                # The grace period can be cancelled by a quick return.
                assert panel.evaluate('''async (d,[x,y])=>{
                    const send=(clientX,clientY)=>d.dispatchEvent(new PointerEvent('pointermove',{
                        pointerType:'mouse',clientX,clientY,bubbles:true}));
                    const box=d.getBoundingClientRect();
                    send(x,y);
                    await new Promise(resolve=>setTimeout(resolve,65));
                    const pending=d.open&&!d.classList.contains('receding');
                    send(box.left+40,box.top+35);
                    await new Promise(resolve=>setTimeout(resolve,310));
                    return pending&&d.open&&!d.classList.contains('receding');
                }''',outside)
                # Returning during the fade reverses it without replaying the splash.
                panel.evaluate('''d=>{
                    window.returnedDuringExit=false;
                    const watcher=new MutationObserver(()=>{
                        if(!d.classList.contains('receding'))return;
                        watcher.disconnect();
                        const box=d.getBoundingClientRect();
                        window.returnedDuringExit=true;
                        d.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',
                            clientX:box.left+20,clientY:box.top+32,bubbles:true}));
                    });
                    watcher.observe(d,{attributes:true,attributeFilter:['class']});
                }''')
                panel.evaluate('''(d,[clientX,clientY])=>d.dispatchEvent(new PointerEvent('pointermove',{
                    pointerType:'mouse',clientX,clientY,bubbles:true}))''',outside)
                page.wait_for_function('() => window.returnedDuringExit')
                expect(panel).to_have_class('splash-live settled')
                expect(pane).to_have_css('opacity','1')
                expect(menu).to_be_visible()
                # Sample every frame across the menu-to-house handoff.
                page.evaluate("""() => {
                    const menu=document.getElementById('daily-deep-dive').shadowRoot.querySelector('dialog');
                    const guide=menu.querySelector('.dive-guide');
                    const main=document.getElementById('layered-player');
                    const visible=node=>!node.hidden && node.getClientRects().length>0 &&
                       getComputedStyle(node).visibility!=='hidden';
                    window.cursorFrames=[];
                    function sample(){
                       const onGuide=menu.open&&visible(guide),onMain=visible(main);
                       window.cursorFrames.push({onGuide,onMain});
                       if(window.cursorFrames.length<45)requestAnimationFrame(sample);
                    }
                    sample();
                }""")
                page.mouse.move(*outside)  # No click: simply leaving closes it.
                expect(panel).to_have_class('splash-live settled receding')
                expect(menu).to_be_hidden(timeout=900)
                page.wait_for_function("() => window.cursorFrames.length===45")
                frames=page.evaluate("() => window.cursorFrames")
                assert any(x['onGuide'] for x in frames) and frames[-1]['onMain'], frames
                assert all(x['onGuide'] or x['onMain'] for x in frames), frames
                main=page.locator('#layered-player')
                expect(main).to_be_visible()
                # The scene pointer is already at the departure position, with no extra move.
                tip=main.evaluate("""p => {
                    const path=p.querySelector('.pointer-arrow path');
                    const t=new DOMPoint(15,-5).matrixTransform(path.getScreenCTM());
                    return [t.x,t.y];
                }""")
                assert abs(tip[0]-outside[0])<1 and abs(tip[1]-outside[1])<1,(tip,outside)
                trigger.press('Enter')
                expect(menu).to_be_visible()
                page.keyboard.press('Escape')
                expect(menu).to_be_hidden()
            assert not errors, errors
            assert_release(page);page.close()
        browser.close()
finally:
    server.shutdown()
print('Daily Dive waterfall, splash, links and keyboard/touch checks passed')
