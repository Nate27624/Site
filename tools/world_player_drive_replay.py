"""Real staged browser replay: normal wheels vs full raster vs disabled-drive control.

The stage art remains identical; only runtime source is rebuilt. This checks
actual Canvas pixels and trusted pointer interactions, not physical display FPS.
"""
import base64, io, json, math, os, sys
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_manual_raf import first_manual_frame

root, output = map(Path, sys.argv[1:3])
world_map=json.loads((root/'test/world.json').read_text())
assert not world_map.get('depthOcclusion'), 'Separate alpha-depth experiment must remain disabled'
assert (root/'test/player-compact.webp').is_file(), 'Actual staged body atlas missing'
report={'physicalDeviceVerified':False,'source':'Actual staged Chromium Canvas2D pixels','rows':[],'failures':[]}
server=server_for(root.resolve())
url=f'http://127.0.0.1:{server.server_port}/test/'

def pixels(page):
    data=page.locator('canvas').evaluate("c=>c.toDataURL('image/png').split(',')[1]")
    return Image.open(io.BytesIO(base64.b64decode(data))).convert('RGB')

def compare(a,b):
    delta=ImageChops.difference(a,b)
    return delta,max(mx for _,mx in delta.getextrema())

def outliers(delta,limit=5):
    r,g,b=delta.split()
    mask=ImageChops.lighter(ImageChops.lighter(r,g),b).point(lambda v:255 if v>limit else 0)
    return mask,mask.histogram()[255],mask.getbbox()

def changed(a,b):
    d=ImageChops.difference(a,b)
    r,g,b=d.split()
    return ImageChops.lighter(ImageChops.lighter(r,g),b).point(lambda p:255 if p>10 else 0).histogram()[255]

try:
    with sync_playwright() as p:
        executable=os.environ.get('REALM_REPLAY_CHROME')
        browser=p.chromium.launch(**({'executable_path':executable} if executable else {'channel':'chrome'}))
        report['browser']=browser.version
        for w,h,dpr in ((1536,791,2.5),(709,775,2)):
            unit=min((w-2*min(26,max(8,w*.012)))/1344,h/862)
            left,top=(w-1344*unit)/2,(h-756*unit)/2
            def point(x,y):return left+x*unit,top+y*unit
            def crop(im,box):
                x,y,a,b=box;sx,sy=im.width/w,im.height/h
                return im.crop((math.floor((left+x*unit)*sx),math.floor((top+y*unit)*sy),math.ceil((left+a*unit)*sx),math.ceil((top+b*unit)*sy)))
            errors=[];pages=[]
            for mode in ('','?full','?no-player-drive','?full&no-player-drive'):
                page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
                page.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
                page.add_init_script("""let cb,stamp,seed=123456789;
                 Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
                 requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';
                 window.advanceFrames=n=>{stamp??=Math.ceil(performance.now())+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=16;}};
                 window.readbacks=0;
                 const read=CanvasRenderingContext2D.prototype.getImageData;
                 CanvasRenderingContext2D.prototype.getImageData=function(...args){window.readbacks++;return read.apply(this,args)};
                """)
                page.on('pageerror',lambda e:errors.append(str(e)))
                page.goto(url+mode);first_manual_frame(page);pages.append(page)
            def sample(label,n=1,move=None,click=None):
                imgs=[];states=[]
                for page in pages:
                    if move:page.mouse.move(*point(*move))
                    if click:page.mouse.click(*point(*click))
                    page.evaluate('n=>advanceFrames(n)',n)
                    states.append(page.evaluate('({drive:world.drive,depth:world.depth,locator:world.playerLocator,mug:world.mugState?.(),seat:world.seatState?.(),heading:world.heading,moves:world.moves})'))
                    imgs.append(pixels(page))
                delta,peak=compare(imgs[0],imgs[1])
                control_delta,control_peak=compare(imgs[2],imgs[3])
                mask,count,bounds=outliers(delta)
                control_mask,control_count,control_bounds=outliers(control_delta)
                row={'viewport':[w,h,dpr],'label':label,'dirtyFullPeak':peak,'dirtyFullOutlierCount':count,'dirtyFullOutlierBounds':bounds,'controlDirtyFullPeak':control_peak,'controlOutlierCount':control_count,'controlOutlierBounds':control_bounds,'sameControlOutlierMask':count>0 and mask.tobytes()==control_mask.tobytes(),'states':states,'controlChangedPixels':changed(imgs[0],imgs[2])}
                report['rows'].append(row)
                output.write_text(json.dumps(report,indent=2)+'\n')
                assert states[0]==states[1],(label,'dirty/full state mismatch',states)
                assert states[2]==states[3] and states[2]['drive'] is None and states[2]['locator'] is None,(label,'diagnostic control state mismatch')
                if peak>5:
                    for tag,im in zip(('dirty','full','control','control-full'),imgs):im.save(output.parent/f'drive-{w}-{label}-{tag}.png')
                    delta.save(output.parent/f'drive-{w}-{label}-diff.png')
                    report['failures'].append({'viewport':[w,h,dpr],'label':label,'dirtyFullPeak':peak,
                                               'dirtyFullOutlierCount':count,'dirtyFullOutlierBounds':bounds,
                                               'controlDirtyFullPeak':control_peak,'controlOutlierCount':control_count,
                                               'controlOutlierBounds':control_bounds,'sameControlOutlierMask':row['sameControlOutlierMask']})
                return states[0],imgs,row
            a,ims,row=sample('floor-first',1,move=(650,350))
            assert a['drive']['contact']=='upper' and a['drive']['extension']==1 and a['drive']['shadow']['dist']==0,a
            pos=a['drive']['shadow'];x,y=pos['x'],pos['y']
            wheel_deltas=[changed(crop(ims[0],(x+dx-6,y-12,x+dx+6,y+7)),crop(ims[2],(x+dx-6,y-12,x+dx+6,y+7))) for dx in (-7.5,7.5)]
            row['wheelRegionDeltaPixels']=wheel_deltas
            for tag,im in zip(('wheels','legacy-flight'),(ims[0],ims[2])):
                crop(im,(x-28,y-45,x+28,y+18)).save(output.parent/f'drive-{w}-floor-{tag}.png')
            assert min(wheel_deltas)>15,wheel_deltas
            start_frame=a['drive']['wheel']['frame']
            frames=[]
            for i,x in enumerate((665,680,695)):
                a,_,_=sample(f'roll-{i}',2,move=(x,350))
                if a['drive']['contact']:frames.append(a['drive']['wheel']['frame'])
            assert frames and len(set([start_frame,*frames]))>1,frames
            a,_,_=sample('stationary',12)
            assert a['drive']['contact'] and a['drive']['extension']==1 and a['drive']['energy']==0,a
            stationary=a['drive']['wheel']['frame']
            a,_,_=sample('stationary-repeat',3)
            assert a['drive']['wheel']['frame']==stationary
            a,_,_=sample('launch-start',1,move=(900,550));assert a['drive']['extension']>.95 and a['drive']['contact'] is None,a
            a,_,_=sample('launch-mid',6);assert 0<a['drive']['extension']<1,a
            a,ims,row=sample('hover-complete',14)
            shadow=a['drive']['shadow'];assert a['drive']['extension']==0 and shadow['dist']>50,a
            x,y=shadow['x'],shadow['y']
            box=(x-20,y-9,x+20,y+9)
            row['shadowRegionDeltaPixels']=changed(crop(ims[0],box),crop(ims[2],box))
            for tag,im in zip(('shadow','no-shadow'),(ims[0],ims[2])):
                crop(im,(880,500,925,635)).save(output.parent/f'drive-{w}-hover-{tag}.png')
            assert row['shadowRegionDeltaPixels']>15,row
            a,ims,row=sample('open-sky',4,move=(1300,170))
            assert a['drive']['extension']==0 and a['drive']['shadow'] is None,a
            _,peak=compare(ims[0],ims[2]);row['controlSkyPeak']=peak
            assert peak<=5,(w,'open sky does not match previous flight art',peak)
            a,_,_=sample('landing-start',1,move=(650,350));assert a['drive']['contact']=='upper' and a['drive']['extension']<.05,a
            a,_,_=sample('landing-mid',9);assert 0<a['drive']['extension']<1,a
            a,_,_=sample('landing-complete',13);assert a['drive']['extension']==1,a
            for i,xy in enumerate(((700,540),(720,563),(720,650),(348,721),(720,563),(700,540))):
                sample(f'stair-{i}',8,move=xy)
            a,_,_=sample('mug-start',3,click=(464,448))
            assert a['mug'] and a['drive'] is None,a
            a,_,_=sample('mug-hold',55);assert a['mug'] and a['mug']['holding'] and a['drive'] is None,a
            a,_,_=sample('mug-finish',75);assert not a['mug'],a
            a,_,_=sample('floor-resume',25,move=(650,350));assert a['drive']['extension']==1,a
            a,_,_=sample('sofa-depth',20,move=(500,380));assert a['depth']=='sofa' and a['drive']['blocked'],a
            a,_,_=sample('tree-depth',20,move=(50,380));assert a['depth']=='tree',a
            for page in pages:
                assert page.evaluate('document.querySelectorAll("canvas").length===1&&readbacks===0')
                page.close()
            assert not errors,errors
            reduced=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='reduce')
            reduced.goto(url);reduced.wait_for_selector('canvas[data-ready]')
            reduced.mouse.move(*point(650,350));reduced.wait_for_function("world.drive?.extension===1")
            reduced.mouse.move(*point(900,550));reduced.wait_for_function("world.drive?.extension===0")
            reduced.close()
        browser.close()
        report['allMotionAssertionsPassed']=True
finally:
    server.shutdown();server.server_close()
    report['allMotionSamples']=len(report['rows'])==50
    report['strictDirtyFullPass']=report['allMotionSamples'] and not report['failures']
    report['pass']=report['strictDirtyFullPass'] and report.get('allMotionAssertionsPassed',False)
    output.write_text(json.dumps(report,indent=2)+'\n')

assert report['pass'],report
