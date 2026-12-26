"""Verify the refined interactive home is selected on normal homepage URLs."""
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
        errors = []
        page.on('pageerror', lambda error: errors.append(error.stack or str(error)))
        for suffix in ('', '?view=full', '?view=full&v=42', '?scene=layered'):
            page.goto(f'http://127.0.0.1:{server.server_port}/index.html{suffix}')
            stage = page.locator('#layered-stage')
            page.wait_for_function("""() => {
                const ids = ['house','sofa','workstation','desk-chair','desk-monitors','dome','greenhouse','koi-pond','blossom-tree','stair-rail-right'];
                return ids.every(id=>{const el=document.getElementById('layered-'+id);return el && el.naturalWidth && !el.hidden})
                    && document.querySelector('#kitchen-sprites canvas')
                    && document.querySelectorAll('#layered-stage .realm-sprite').length>45;
            }""")
            assert stage.is_visible()
            assert page.locator('#layout-editor, #layout-edit-toggle').count()==0
            assert not page.locator('#layered-tools').is_visible()
            # These three independent props looked unsupported on the observatory edge.
            assert page.locator('#layered-apothecary, #layered-vine-crown, #layered-terrace-fern').count() == 0
            for name in ('orrery', 'observatory-rail', 'study-books', 'study-lamp', 'garden-vines'):
                assert page.locator('#layered-'+name).is_visible()
            for name in ['napping-cat','reading-chair','lab-puppy','portrait','star-projector','orrery','garden-vines','mailbox','spillway','media-console']:
                page.locator('#layered-'+name).wait_for(state='visible')
            assert page.evaluate("""() => {
                const z = id=>+getComputedStyle(document.getElementById('layered-'+id)).zIndex;
                return z('sofa')<z('napping-cat') && z('napping-cat')<z('coffee-table')
                    && z('garden-carpet')<z('reading-chair') && z('reading-chair')<z('garden-vines')
                    && z('garden-table')<z('tea-light') && z('tea-light')<z('garden-vines')
                    && z('study-rug')<z('workstation') && z('workstation')<z('desk-monitors') && z('desk-monitors')<z('desk-chair')
            }""")
        # Both terrain passes sit against the roots without covering them or the water.
        page.wait_for_function("""() => {
            const layer=id=>document.getElementById('layered-'+id);
            const color=(id,x,y)=>{
                const c=layer(id);return c?.getContext('2d').getImageData(x*2,y*2,1,1).data;
            };
            const z=id=>Number(layer(id).style.zIndex),bed=color('cherry-soil',64,31),
              apron=color('cherry-soil-apron',34,17),edge=color('pond-bank-weathering',179,34);
            return bed?.[3]>150&&bed[0]>bed[2]&&apron?.[3]>100&&apron[0]>apron[2]
                && edge?.[3]>30&&edge[3]<250&&color('pond-bank-weathering',22,0)?.[3]===0
                && z('house')<z('pond-bank-weathering')&&z('cherry-soil')<z('blossom-tree')
                && z('blossom-tree')<z('cherry-soil-apron')&&z('cherry-soil-apron')<z('koi-pond');
        }""")
        # The exact pot beside the pond is replaced, but the rail and bank remain.
        assert page.locator('#layered-lounge-palm').count()==0
        assert page.locator('#layered-study-palm').is_visible()
        assert page.locator('#layered-pond-balustrade').is_visible()
        page.wait_for_function("""() => {
            const frog=document.getElementById('layered-pond-frog');
            if(!frog||frog.hidden)return false;
            const g=frog.getContext('2d'),p=(x,y)=>g.getImageData(2*x,2*y,1,1).data;
            const eye=p(15,10),skin=p(18,12),stone=p(27,31);
            const top=g.getImageData(0,0,frog.width,26).data;
            const xs=[];
            for(let i=0;i<top.length/4;i++)if(top[i*4+3]>140)xs.push(i%frog.width);
            return eye[3]>200&&skin[3]>200&&skin[1]>skin[0]&&skin[1]>skin[2]
                &&stone[3]>200&&stone[2]>stone[1]&&p(1,1)[3]===0
                && xs.length>0&&(Math.max(...xs)-Math.min(...xs))/2<17
                // Full stone contact at scene y=611, where the old pot rested.
                && p(14,32)[3]>180&&p(22,32)[3]>180;
        }""")
        assert page.evaluate("""()=>{
            const box=id=>document.getElementById('layered-'+id).getBoundingClientRect();
            const frog=box('pond-frog'),stage=box('stage');
            return Math.abs(frog.x-stage.x-stage.width*415/1344)<1
                && Math.abs(frog.bottom-stage.y-stage.height*615/756)<1
                && +getComputedStyle(document.getElementById('layered-pond-frog')).zIndex
                    > +getComputedStyle(document.getElementById('layered-koi-pond')).zIndex;
        }""")
        # The right shoreline has a stone top in perspective, with water beside it.
        page.wait_for_function("""()=>{
            const bank=document.getElementById('layered-spillway');
            if(!bank)return false;
            const ctx=bank.getContext('2d');
            const pixel=(x,y)=>ctx.getImageData(Math.round((x-12)*1.25),Math.round((y-484)*1.25),1,1).data;
            const top=pixel(417,577),face=pixel(409,577),join=pixel(415,582),water=pixel(400,576);
            return top[3]>240&&face[3]>240&&top[0]>face[0]+75
                && join[3]>225&&join[0]>join[2] // No blue gap behind the coping.
                && water[3]>240&&water[2]>water[1]&&water[1]>water[0];
        }""")
        room = page.locator('#arched-kitchen')
        room.wait_for(state='visible')
        assert room.locator('[data-kitchen-part^="cherry-stool-"]').count() == 3
        assert room.locator('[data-kitchen-part^="hanging-pan-"]').count() == 4
        assert room.locator('[data-kitchen-part="pastry-chef"]').count() == 0
        for name in ('walnut-island', 'simmer', 'enamel-fridge', 'espresso-machine',
                     'gateway-stonework', 'gateway-ivy'):
            assert room.locator(f'[data-kitchen-part="{name}"]').is_visible()
        for name in ('portal-vortex', 'clock-face', 'satellite-dish'):
            assert page.locator(f'[data-kitchen-part="{name}"]').is_visible()
        assert not page.locator('[data-kitchen-part="striped-awning"]').is_visible()
        player = page.locator('#layered-player')
        for width, height in [(1344,756), (1000,760)]:
            page.set_viewport_size(dict(width=width, height=height))
            box = stage.bounding_box()
            def point(x, y):
                return box['x'] + x*box['width']/1344, box['y'] + y*box['height']/756

            page.wait_for_function("""() => {
                // The lower sheet is cached separately from the animated lip.
                const fall=document.getElementById('layered-water-body');
                if (!fall || fall.getBoundingClientRect().bottom<innerHeight-1) return false;
                const g=fall.getContext('2d');
                return g.getImageData(200, fall.height-4, 1, 1).data[3]>220;
            }""")
            # Verify visible pixels, including the openings below the side table.
            page.wait_for_function("""() => {
                const alpha=(id,x,y)=>document.getElementById('layered-'+id)
                    .getContext('2d').getImageData(2*x,2*y,1,1).data[3];
                return alpha('study-rug',126,54)>210 && alpha('garden-carpet',73,38)>210
                    && alpha('garden-table',30,30)>150 && alpha('garden-table',21,47)<15
                    && alpha('tea-light',30,17)>150 && alpha('garden-blooms',42,39)>150;
            }""")
            assert not page.locator('#layered-botanical-table, #layered-footstool').count()
            # The far books lean left onto the bookend while the shelf lip stays fixed.
            # Read the painted pixels in source coordinates so this also works on mobile.
            shelf_pose = '''() => {
                const books = document.getElementById('layered-study-books');
                const lamp = document.getElementById('layered-study-lamp');
                const paint = books.getContext('2d');
                const pixel = (x,y) => paint.getImageData(
                    (x-1127)*books.width/133,(y-316)*books.height/79,1,1).data;
                const lampBottom = lamp.getBoundingClientRect().top + lamp.getBoundingClientRect().height*71/103;
                const leftTop = books.getBoundingClientRect().top + books.getBoundingClientRect().height*36/79;
                const [r,g,b] = pixel(1189,347);
                return {mountedAbove: lampBottom<leftTop,
                        nearLip: pixel(1155,389)[3], farLip: pixel(1218,370)[3],
                        farBook: pixel(1216,351)[3], blueMovedLeft: b>r+15 && b>g};
            }'''
            page.wait_for_function('() => { const p = ('+shelf_pose+')(); return p.farBook>230 && p.nearLip>230 && p.farLip>230 && p.mountedAbove; }')
            page.mouse.click(*point(925,288))
            page.mouse.move(*point(825,220))
            page.wait_for_function('() => { const p = ('+shelf_pose+')(); return p.farBook<20 && p.blueMovedLeft && p.nearLip>230 && p.farLip>230; }')
            page.mouse.click(*point(925,288))
            page.mouse.move(*point(825,220))
            page.wait_for_function('() => { const p = ('+shelf_pose+')(); return p.farBook>230 && !p.blueMovedLeft; }')
            # Follow the shared pier down to its base in on-screen coordinates.
            # Its sky opening must stay clear so the portal can animate underneath.
            assert page.evaluate("""() => {
                const s=document.getElementById('layered-stage').getBoundingClientRect();
                const c=document.querySelector('[data-kitchen-part="gateway-stonework"]');
                const b=c.getBoundingClientRect(), g=c.getContext('2d');
                const alpha=(x,y)=>g.getImageData(
                    (s.x+x*s.width/1344-b.x)*c.width/b.width,
                    (s.y+y*s.height/756-b.y)*c.height/b.height,1,1).data[3];
                return [221,238,246,271,286,304,325].every(y=>alpha(405,y)>180)
                    && alpha(454,190)>180 && alpha(448,260)<15;
            }""")
            # Exercise each portal entrance at a different scale.
            page.mouse.click(*point(406 if width == 1344 else 447,278))
            passage=stage.locator('canvas.passage')
            passage.wait_for(state='attached',timeout=3500)
            passage.wait_for(state='detached',timeout=8000)
            # Approach vertically so the pointer's axle settles just above the
            # mouse. Verify the actual silhouette and the animated opacity.
            def cross(x, y):
                page.mouse.move(*point(x,y-60))
                page.mouse.move(*point(x,y))
                page.wait_for_function("""() => {
                    const p=document.getElementById('layered-player');
                    const style=getComputedStyle(p);
                    return p.hasAttribute('data-object-overlap')
                      && style.maskImage.includes('pointer-depth')
                      && +style.opacity<.95 && +style.opacity>.7
                      && [...document.querySelectorAll('#pointer-depth path')]
                          .some(path=>path.getAttribute('d'));
                }""", timeout=4000)

            def clear_at(x, y):
                page.mouse.move(*point(x,y))
                page.wait_for_function("""() => {
                    const p=document.getElementById('layered-player');
                    const style=getComputedStyle(p);
                    return !p.hidden && !p.hasAttribute('data-object-overlap')
                      && style.maskImage==='none' && +style.opacity===1;
                }""", timeout=4000)

            cross(365,416)  # sofa
            # The beanbag is now an intentional depth layer; use open floor.
            clear_at(395,484)
            cross(122,398)  # blossoms
            # Stay still across sway frames. A pending tree frame must
            # never expose the entire cursor in the middle of the canopy.
            assert player.evaluate("""async p=>{
                for(let i=0;i<10;i++){
                    await new Promise(requestAnimationFrame);
                    if(getComputedStyle(p).maskImage==='none' || !p.hasAttribute('data-object-overlap'))return false;
                }
                return true;
            }""")
            clear_at(122,546)
            cross(500,485)  # tabletop
            clear_at(500,532)
            cross(991,431)  # desk chair
            clear_at(991,483)
            cross(211,338)  # kitchen island
            # Leave space for a right-facing arrow and its mask beside the sofa.
            clear_at(753,398)
            # Both library bays cascade together. Hover affects one spine only.
            west = page.locator('#layered-observatory-library')
            east = page.locator('#layered-library-east')
            journal = page.locator('#layered-open-journal')
            page.wait_for_function("""() => ['open-journal','observatory-library','library-east'].every(id=>{
                const c=document.getElementById('layered-'+id);
                return c && c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data[3]>100
            })""")
            if width == 1344:
                def pixels(c):
                    return c.evaluate("c=>c.toDataURL()")
                def changed(c, before):
                    page.wait_for_function("""([id, before])=>document.getElementById(id).toDataURL()!==before""",
                                           arg=[c.get_attribute('id'),before],timeout=4000)
                left, right = pixels(west), pixels(east)
                page.mouse.move(*point(563,242))
                changed(west,left)
                assert pixels(east)==right
                page.mouse.click(*point(563,242))
                changed(east,right)
                page.mouse.click(*point(604,235))
                page.mouse.move(*point(725,380))
                page.wait_for_function("""before=>document.getElementById('layered-library-east').toDataURL()===before""",
                                       arg=right,timeout=6500)
                still=pixels(journal)
                page.mouse.click(*point(594,285))
                changed(journal,still)
                for i in range(2):
                    drawer=page.locator(f'#layered-cabinet-drawer-{i}')
                    before=pixels(drawer)
                    page.mouse.click(*point(1178,448+i*15))
                    changed(drawer,before)
                assert page.evaluate("""() => {
                    const z=id=>Number(document.getElementById('layered-'+id).style.zIndex);
                    return z('open-journal')>z('lectern') && z('sofa')>z('open-journal')
                        && !document.getElementById('layered-hearth-fern') && z('tree-roots')>z('koi-pond')
                        && z('cabinet-globe')>z('crystal-cabinet');
                }""")
            # The lantern, beam and floor dial must keep one axis at each scale.
            page.wait_for_function("""() => {
                const pixel=(id,x,y)=>{
                    const c=document.getElementById('layered-'+id);
                    return c && !c.hidden && c.getContext('2d')
                        .getImageData(x*2,y*2,1,1).data[3]>145;
                };
                return pixel('orrery',113,150) && pixel('star-beam',42,40)
                    && pixel('star-dial',119,47) && pixel('observatory-rail',127,35);
            }""")
            centers = []
            for name in ('orrery','star-beam','star-dial'):
                rect = page.locator('#layered-'+name).bounding_box()
                centers.append(rect['x'] + rect['width']/2)
            assert max(centers)-min(centers)<1
            page.mouse.move(*point(739,213))
            page.wait_for_selector('#layered-stage.behind-chart', state='attached', timeout=3000)
            page.mouse.move(*point(739,345))
            page.wait_for_selector('#layered-stage.behind-chart', state='detached', timeout=3000)
            # The schematic, puppy and enclosure are independently painted.
            page.wait_for_function("""() => {
                const visible=(id,x,y)=>{
                    const el=document.getElementById('layered-'+id);
                    return el && !el.hidden && el.getContext('2d')
                        .getImageData(x*el.width,y*el.height,1,1).data[3]>150;
                };
                return ['server-rack','lab-displays','lab-core','lab-gear','lab-bench','lab-mat']
                    .every(id=>visible(id,.5,.5)) && visible('lab-puppy',.26,.37)
                    // Lamp shade and foot are both solid on the workbench layer.
                    && visible('lab-tools',.18,.22) && visible('lab-tools',.095,.59)
                    && !visible('lab-mat',.02,.02);
            }""")
            dog = page.locator('#layered-lab-puppy').bounding_box()
            bench = page.locator('#layered-lab-bench').bounding_box()
            assert bench['x'] < dog['x'] < dog['x']+dog['width'] < bench['x']+bench['width']
            assert bench['y'] < dog['y']+dog['height'] < bench['y']+bench['height']*.55
            # The lamp foot is on the left of the mascot's standing area.
            lamp = page.locator('#layered-lab-tools').bounding_box()
            assert bench['x'] < lamp['x'] + lamp['width']*.095 < dog['x']
            printer = page.locator('#layered-lab-core')
            page.wait_for_function("() => document.getElementById('layered-lab-core').dataset.printModel")
            first = printer.get_attribute('data-print-model')
            # Click and keyboard reveal print progress without replacing the model.
            page.mouse.click(*point(1011,638))
            status=page.locator('#printer-status')
            status.wait_for(state='visible')
            assert first in status.inner_text()
            printer.press('Enter')
            status.wait_for(state='hidden')
            assert first == printer.get_attribute('data-print-model')
            # Wait for the actual artwork, then check the railing independently.
            page.wait_for_function("""() => {
                const solid=(id,x,y)=>document.getElementById('layered-'+id)
                    .getContext('2d').getImageData(x*2,y*2,1,1).data[3]>180;
                return solid('wall-vault',44,82) && solid('stair-lamp',38,52) &&
                    solid('balcony-light',38,52) && solid('pond-balustrade',234,29) &&
                    solid('study-balustrade',26,44);
            }""")
            # Trace of the top of the stone rim from the raw architecture.
            # Each shoe must be painted IN the tile, not on the fascia. The
            # shared uphill newel stays tied to the stair and is tested above.
            tile_rim = {797:520,818:512,853:525,894:535,934:544,974:553,
                        1016:563,1058:572,1089:557,1120:541,1151:525}
            rail = stage.evaluate("""s => {
                const {box:[bx,by],paths:[posts],beamPaths:[edges],shoes,contactPaths:[contact]}=s.terraceSpans['study-balustrade'];
                const c=document.getElementById('layered-study-balustrade'),g=c.getContext('2d');
                const pixel=(x,y)=>g.getImageData(Math.round((x-bx)*2),Math.round((y-by)*2),1,1).data;
                const alpha=(x,y)=>pixel(x,y)[3];
                const profile=Array.from({length:29},(_,i)=>pixel(875,474+i*.5)).filter(p=>p[3]>180);
                const caps=posts.slice(1).map(([x,y])=>[alpha(x,y-39),alpha(x,y-18),alpha(x,y-3),alpha(x,y+8)]);
                const balusters=shoes.flat().map(([x,y])=>[alpha(x,y-4),alpha(x,y-1),alpha(x,y+5)]);
                const [a,b]=posts.slice(1,3),open=[a[0]+.24*(b[0]-a[0]),a[1]+.24*(b[1]-a[1])-27];
                const beam=edges.slice(1).map(([x,y],i)=>alpha((edges[i][0]+x)/2,(edges[i][1]+y)/2-38));
                const studyY=x=>edges[2][1]+(x-edges[2][0])*(edges[3][1]-edges[2][1])/(edges[3][0]-edges[2][0])-38;
                const face=Array.from({length:44},(_,i)=>{const x=828+i*3;return pixel(x,studyY(x)+1)});
                const peak=Math.max(...Array.from({length:18},(_,i)=>855+2*i).flatMap(x=>
                    Array.from({length:17},(_,y)=>pixel(x,studyY(x)+(y-8)/2)).filter(p=>p[3]>180).map(p=>p[1])));
                return {caps,balusters,contact,edges,beam,open:alpha(...open),
                    oldStraight:alpha(808,481),sharpPeak:alpha(818,461),roundedCore:alpha(818,466),
                    grainColors:new Set(face.map(p=>[...p].slice(0,3).join(','))).size,
                    faceSolid:face.every(p=>p[3]>230),beamWeight:profile.length,beamGlint:peak};
            }""")
            assert rail['contact'][0] == [773,514], rail
            assert len(rail['contact']) == len(tile_rim)+1, rail
            assert all(5 <= tile_rim[x]-y <= 16 for x,y in rail['contact'][1:]), rail
            # The first corner projects out, then returns in along the stone.
            # A straight crosscut samples opaque at (808,481); it must be open.
            assert rail['edges'][:3] == [[773,514],[797,515],[818,504]], rail
            assert rail['oldStraight'] < 15, rail
            # Softening the point should remove the sharp tip, not cut a
            # gap through the handrail or move the foot at the same corner.
            assert rail['sharpPeak'] < 15 and rail['roundedCore'] > 180, rail
            # Keep the rail as slim as the adjoining stair timber. Sample an
            # open span away from posts; a wide bright stripe reads as metal.
            assert 12 <= rail['beamWeight'] <= 16 and rail['beamGlint'] <= 158, rail
            # The face, not only its glint, varies like wood along the run.
            # Earlier flat RGB bands returned one face color throughout.
            assert rail['faceSolid'] and rail['grainColors'] >= 8, rail
            # An open run on the pond rail shares the study wood profile.
            # The upper rails still paint into their registered scene layers.
            materials = stage.evaluate("""s => {
                const pixel=(id,x,y)=>document.getElementById('layered-'+id).getContext('2d')
                    .getImageData(Math.round(x*2),Math.round(y*2),1,1).data;
                const pond=Array.from({length:27},(_,i)=>pixel('pond-balustrade',98,106+i*.5))
                    .filter(p=>p[3]>180);
                const pondPeak=Math.max(...Array.from({length:22},(_,i)=>80+2*i).flatMap(x=>{
                    const center=610+(446+x-464)*(-64)/160-38-428;
                    return Array.from({length:17},(_,y)=>pixel('pond-balustrade',x,center+(y-8)/2))
                        .filter(p=>p[3]>180).map(p=>p[1]);
                }));
                return {pondWeight:pond.length,pondGlint:pondPeak,
                    observatory:pixel('observatory-rail',126.5,42)[3],garden:pixel('garden-vines',45,30)[3]};
            }""")
            assert abs(materials['pondWeight']-rail['beamWeight']) <= 1, materials
            assert abs(materials['pondGlint']-rail['beamGlint']) <= 4, materials
            assert materials['observatory'] > 180 and materials['garden'] > 180, materials
            # The scene-wide beam colors are direct swatches of the original
            # lower stair landing, not another brown tint or a new silhouette.
            timber = stage.evaluate("""s => {
                const original=new Image();
                original.src='assets/layered/stair-rail-left.webp?v=42';
                return original.decode().then(()=>{
                    const c=document.createElement('canvas');c.width=190;c.height=236;
                    const g=c.getContext('2d');g.drawImage(original,0,0);
                    return Object.fromEntries([
                        ['outline',56,179],['crown',56,175],['light',56,174],
                        ['glint',66,177],['face',66,179],['shade',66,180],['edge',56,177],
                    ].map(([name,x,y])=>[name,[s.landingRailMaterial[name],
                        '#'+[...g.getImageData(x,y,1,1).data.slice(0,3)].map(n=>n.toString(16).padStart(2,'0')).join('')]]));
                });
            }""")
            assert all(chosen == source for chosen, source in timber.values()), timber
            assert all(cap > 180 and shaft > 180 and shoe > 180 and beneath < 15
                       for cap, shaft, shoe, beneath in rail['caps']), rail
            assert all(shaft > 180 and shoe > 180 and beneath < 15
                       for shaft, shoe, beneath in rail['balusters']), rail
            assert all(value > 180 for value in rail['beam']) and rail['open'] < 15, rail
            vault = page.locator('#layered-wall-vault')
            initial = vault.evaluate('el=>el.toDataURL()')
            page.mouse.click(*point(1249,392))
            page.wait_for_function("""before=>document.getElementById('layered-wall-vault')
                .toDataURL()!==before""", arg=initial, timeout=5000)
            r = room.bounding_box()
            for name, x, y in [('hanging-pan-0',329,292), ('cherry-stool-2',443,417)]:
                page.mouse.click(r['x']+(x-42)*r['width']/488, r['y']+(y-118)*r['height']/388)
                page.wait_for_function("""name => {
                    const part = document.querySelector('[data-kitchen-part="'+name+'"]');
                    return name.startsWith('cherry-stool')
                        ? Number(part.dataset.compression) > .5
                        : Math.abs(parseFloat(part.style.rotate)) > .1
                }""",arg=name,timeout=3000)
            door = room.locator('[data-kitchen-part="refrigerator-door"]')
            assert not door.evaluate("el=>el.getContext('2d').getImageData(100,120,1,1).data[3]")
            page.mouse.click(r['x']+422*r['width']/488,r['y']+195*r['height']/388)
            page.wait_for_function("""el=>el.getContext('2d').getImageData(100,120,1,1).data[3]>0""",arg=door.element_handle(),timeout=3000)
            page.wait_for_function("""el=>!el.getContext('2d').getImageData(100,120,1,1).data[3]""",arg=door.element_handle(),timeout=6000)
            # Keep the exact click along both arms and across the corner,
            # including successive clicks before the previous hop finishes.
            for sx,sy in [(393,402),(401,402),(502,381),(519,380),(545,384),(592,394),(629,396)]:
                page.mouse.click(*point(sx,sy))
                assert player.get_attribute('data-lounge') == 'true', (sx,sy)
                anchor=player.evaluate("""p=>{
                    const r=p.parentElement.getBoundingClientRect();
                    return [(parseFloat(getComputedStyle(p).left)+15)*1344/r.width,
                            (parseFloat(getComputedStyle(p).top)+28)*756/r.height];
                }""")
                assert abs(anchor[0]-sx)<1.6 and abs(anchor[1]-sy)<2, (sx,sy,anchor)
            page.wait_for_function("""() => {
                const p=document.getElementById('layered-player');
                return !p.getAnimations().length && p.dataset.seat==='seated';
            }""", timeout=4000)
            page.mouse.move(*point(720,382))
            page.wait_for_function("()=>!document.getElementById('layered-player').hasAttribute('data-lounge')", timeout=3000)
            assert player.get_attribute('data-lounge') is None
            # Clicking the sleeping cat itself now lands on a nearby cushion
            # and starts petting; transparent floor regions still do not sit.
            page.wait_for_function("""()=>!document.getElementById('layered-napping-cat').getAnimations().length""")
            page.mouse.click(*point(458,383))
            page.wait_for_function("['left','right'].includes(document.querySelector('#layered-stage').dataset.loungePet)",timeout=4000)
            assert player.get_attribute('data-seat')=='seated'
            page.mouse.move(*point(720,382))
            page.wait_for_function("()=>!document.getElementById('layered-player').hasAttribute('data-seat')",timeout=3000)
            for sx,sy in [(330,345),(502,424)]:
                page.mouse.click(*point(sx,sy))
                assert player.get_attribute('data-seat') is None, (sx,sy)
            for x,y in [(368,410), (991,420), (1137,211)]:
                page.mouse.click(*point(x,y))
                assert player.is_visible() and player.get_attribute('data-seat') == 'seated'
                assert player.get_attribute('data-object-overlap') is None
                assert player.evaluate("el=>getComputedStyle(el).maskImage==='none'")
                page.mouse.move(*point(727,381))
                # The exit hop transitions through rest and flight over 520 ms.
                page.wait_for_function("""()=>{
                    const p=document.getElementById('layered-player');
                    return !p.hasAttribute('data-seat') && p.dataset.drive==='roll' && !p.style.scale;
                }""",timeout=3000)
                assert player.get_attribute('data-seat') is None
                assert player.get_attribute('data-drive') == 'roll'
            page.mouse.move(*point(30,200))
            page.wait_for_function("()=>document.getElementById('layered-player').dataset.drive==='flight'", timeout=3000)
            assert player.get_attribute('data-drive') == 'flight'
            for x,y in [(465,42), (457,383), (950,295), (950,295), (890,670)]:
                page.mouse.click(*point(x,y))
            page.mouse.click(*point(738,663))
            page.get_by_role('button', name='Close mailbox').click(timeout=3000)
            assert not page.get_by_role('dialog').is_visible()
        assert not errors, errors
        browser.close()
finally:
    server.shutdown()
print('Refined home browser checks passed')
