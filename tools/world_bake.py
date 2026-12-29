import argparse, base64, hashlib, io, json, sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact, server_for
from native_device_gate import QUERY, READY
from world_painter_slots import partition, EFFECTS, POND_EFFECTS, ANIMAL_EFFECTS, CAT_EFFECTS, MEDIA_EFFECTS, SEAT_EFFECTS, PRINTER_EFFECTS, MUG_EFFECTS, MAIL_EFFECTS, JOURNAL_EFFECTS, SHELF_EFFECTS, DESK_EFFECTS, CLOCK_EFFECTS, ORRERY_EFFECTS, STOOL_EFFECTS, KITCHEN_ACTOR_EFFECTS, EXTERIOR_EFFECTS, TELESCOPE_EFFECTS

parser = argparse.ArgumentParser()
parser.add_argument("root", type=Path)
parser.add_argument("--effects", action="store_true", help="Separate authored water crest and cat sleep marks")
parser.add_argument("--ui",action="store_true",help="Enable the original Daily Dive overlay in the staged world")
parser.add_argument("--exterior", action="store_true", help="Separate native city and windmill animation")
parser.add_argument("--telescope", action="store_true", help="Separate original telescope focus motion")
parser.add_argument("--orrery", action="store_true", help="Separate original orrery motion")
parser.add_argument("--clock", action="store_true", help="Separate original native wall clock motion")
parser.add_argument("--desk", action="store_true", help="Separate exact native projected desk chair")
parser.add_argument("--shelves", action="store_true", help="Separate native bookcase effect planes")
parser.add_argument("--journal", action="store_true", help="Separate the native journal curl and turn")
parser.add_argument("--mugs", action="store_true", help="Separate native coffee table for pre-baked sip assets")
parser.add_argument("--mailbox", action="store_true", help="Separate native mailbox hinge and letter effects")
parser.add_argument("--kitchen-actors", action="store_true", help="Separate native fridge and swinging cookware")
parser.add_argument("--stools", action="store_true", help="Separate original kitchen stools from baked art")
parser.add_argument("--garden-seat", action="store_true", help="Extract original greenhouse chair hit silhouette")
parser.add_argument("--seats", action="store_true", help="Extract native beanbag and seat hit masks")
parser.add_argument("--printer", action="store_true", help="Separate the native printer effect from the baked workshop body")
parser.add_argument("--media", action="store_true", help="Separate the native fireside display")
parser.add_argument("--cat", action="store_true", help="Separate the native sleeping cat body and seating")
parser.add_argument("--animals", action="store_true", help="Separate frog, turtle and their flight/pose motion")
parser.add_argument("--pond", action="store_true", help="Also extract the independent living pond and flight planes")
parser.add_argument("--out", type=Path, default=Path("labs/world"))
args = parser.parse_args()
root = args.root.resolve()
assert artifact(root)["revision"] == "66848c480d9c"
out = args.out
if (args.exterior or args.telescope) and not args.effects:
    parser.error("--exterior/--telescope require --effects")
if args.orrery and not args.effects:
    parser.error("--orrery requires --effects")
if args.clock and not args.effects:
    parser.error("--clock requires --effects")
if args.desk and not args.effects:
    parser.error("--desk requires --effects")
if args.shelves and not args.journal:
    parser.error("--shelves requires --journal")
if args.journal and not args.effects:
    parser.error("--journal requires --effects")
if args.mugs and not args.seats:
    parser.error("--mugs requires --seats")
if args.mailbox and not args.effects:
    parser.error("--mailbox requires --effects")
if args.kitchen_actors and not args.stools:
    parser.error("--kitchen-actors requires --stools")
if args.stools and not args.seats:
    parser.error("--stools requires --seats")
if args.garden_seat and not args.seats:
    parser.error("--garden-seat requires --seats")
if args.seats and not (args.cat and args.media):
    parser.error("--seats requires --cat and --media")
if args.printer and not args.effects:
    parser.error("--printer requires --effects")
if args.media and not args.effects:
    parser.error("--media requires --effects")
if args.cat and not args.effects:
    parser.error("--cat requires --effects")
if args.animals and not args.pond:
    parser.error("--animals requires --pond")
if args.pond and not args.effects:
    parser.error("--pond requires --effects")
if args.effects:
    if out.resolve() == Path("labs/world").resolve():
        raise ValueError("Effects migration must write to an isolated --out directory")
    out.mkdir(parents=True, exist_ok=False)

server = server_for(root)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome")
    p = b.new_page(viewport={"width": 1400, "height": 862}, device_scale_factor=1.5)
    p.add_init_script(
        """const orig=requestAnimationFrame;window.requestAnimationFrame=f=>orig(t=>{if(!window.stopFrames)f(t)})"""
    )
    p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}")
    p.wait_for_function(READY, timeout=120000)
    p.wait_for_function(
        "document.querySelector('#layered-blossom-tree').dataset.swayReady==='true'"
    )
    p.wait_for_timeout(1500)
    p.evaluate(
        "window.stopFrames=true;document.getAnimations().forEach(a=>{a.pause();if(a.animationName==='realm-water-fall')a.currentTime=0})"
    )
    clock_source=None
    if args.clock:
        clock_source=p.evaluate("""()=>{
 const s=document.querySelector('#layered-stage'),root=document.querySelector('#kitchen-sprites'),c=root.querySelector('canvas[data-motion=clock-face]'),r=s.getBoundingClientRect(),b=c.getBoundingClientRect();
 if(!c||c.hidden||getComputedStyle(c).visibility!=='visible')throw Error('Native clock unavailable');
 const box=[b.x-r.x,b.y-r.y,b.width,b.height],e=document.createElement('div');e.id='world-wall-clock';
 Object.assign(e.style,{position:'absolute',left:box[0]+'px',top:box[1]+'px',width:box[2]+'px',height:box[3]+'px',zIndex:'120',opacity:'0',pointerEvents:'none'});root.after(e);
 return {box,size:[c.width,c.height],rootFilter:getComputedStyle(root).filter};
 }""")
    stool_rows=[]
    if args.stools:
        stool_rows=p.evaluate("""()=>{
 const s=document.querySelector('#layered-stage'),k=document.querySelector('#arched-kitchen'),root=document.querySelector('#kitchen-sprites'),r=s.getBoundingClientRect();
 if(k.bistroCompositeStats?.().members)k.bistroCompositeInspectNative();
 let last=root;return Array.from({length:3},(_,i)=>{
   const c=k.querySelector('[data-kitchen-part=cherry-stool-'+i+']'),b=c.getBoundingClientRect(),seat=s.kitchenStoolSeat(i);
   if(!seat||getComputedStyle(c).visibility==='hidden')throw Error('Stool unavailable '+i);
   const id='world-stool-'+i,box=[b.x-r.x,b.y-r.y,b.width,b.height],e=document.createElement('div');
   e.id=id;Object.assign(e.style,{position:'absolute',left:box[0]+'px',top:box[1]+'px',width:box[2]+'px',height:box[3]+'px',zIndex:'120',opacity:'0',pointerEvents:'none'});last.after(e);last=e;
   return {i,box,size:[c.width,c.height],source:c.toDataURL().split(',')[1],seat:{x:seat.x,y:seat.y,dir:seat.dir,area:seat.area},filter:getComputedStyle(k).filter};
 });
 }""")
        for row in stool_rows:row['sourceSha256']=hashlib.sha256(base64.b64decode(row.pop('source'))).hexdigest()
    kitchen_actors=None
    if args.kitchen_actors:
        kitchen_actors=p.evaluate("""()=>{
 const s=document.querySelector('#layered-stage'),k=document.querySelector('#arched-kitchen'),root=document.querySelector('#kitchen-sprites'),r=s.getBoundingClientRect(),p=k.getBoundingClientRect();
 const projection=[p.x-r.x,p.y-r.y,p.width,p.height];let last=root;
 const ids=[...Array.from({length:4},(_,i)=>['hanging-pan-'+i,'kitchen-pan-'+i]),['refrigerator-door','kitchen-fridge']];
 const rows=ids.map(([id,name])=>{
   const c=k.querySelector('[data-kitchen-part='+id+']');if(!c||getComputedStyle(c).visibility!=='visible')throw Error('Kitchen actor unavailable '+id);
   const [x,y,w,h]=c.atlasBox,box=[projection[0]+(x-42)*p.width/488,projection[1]+(y-118)*p.height/388,w*p.width/488,h*p.height/388];
   const e=document.createElement('div');e.id='world-'+name;Object.assign(e.style,{position:'absolute',left:box[0]+'px',top:box[1]+'px',width:box[2]+'px',height:box[3]+'px',zIndex:'120',opacity:'0',pointerEvents:'none'});last.after(e);last=e;
   return {id,name,box,size:[c.width,c.height],raw:c.toDataURL().split(',')[1]};
 });
 return {projection,filter:getComputedStyle(k).filter,rows};
 }""")
        for row in kitchen_actors['rows']:
            row['rawSha256']=hashlib.sha256(Image.open(io.BytesIO(base64.b64decode(row.pop('raw')))).convert('RGBA').tobytes()).hexdigest()
    p.evaluate("""()=>{
 const s=document.querySelector('#layered-stage');
 for(const e of document.querySelectorAll('body *'))if(!e.contains(s)&&!s.contains(e))e.style.setProperty('display','none','important');
 document.querySelector('#daily-deep-dive')?.remove();for(const e of s.children){
 const z=+getComputedStyle(e).zIndex||0;
 e.dataset.band=['layered-sky','layered-reading-lamp'].includes(e.id)?'live':e.id==='layered-player'?'player':e.id==='layered-blossom-sway'||e===document.querySelector('#layered-blossom-tree').nextElementSibling?'tree':z<300?'base':e.id==='layered-pond-petals'||e.id==='layered-water-flow'?'flow':z===320&&e.id!=='layered-water-crest'?'pond':z<520?'house':z<550?'sofa':z<1200?'table':'rails';
 }
 }""")
    data = p.evaluate(
        """()=>{const s=document.querySelector('#layered-stage'),r=s.getBoundingClientRect(),boxes={};
 for(const id of ['blossom-sway','sofa','coffee-table','stair-rail-left','stair-rail-right','water-flow','water-crest','pond-petals','reading-lamp']){
 const e=document.querySelector('#layered-'+id),q=e.getBoundingClientRect();boxes[id]=[q.x-r.x,q.y-r.y,q.width,q.height]}
 return {boxes,step:+document.querySelector('#layered-blossom-tree').dataset.swayFrame,tree:[...s.querySelectorAll('[data-band=tree]')].map(e=>e.tagName),layers:[]}}"""
    )
    if args.effects:
        effects={**EFFECTS, **(POND_EFFECTS if args.pond else {}), **(ANIMAL_EFFECTS if args.animals else {}), **(CAT_EFFECTS if args.cat else {}), **(MEDIA_EFFECTS if args.media else {}), **(SEAT_EFFECTS if args.seats else {}), **(PRINTER_EFFECTS if args.printer else {}), **(MUG_EFFECTS if args.mugs else {}), **(MAIL_EFFECTS if args.mailbox else {}), **(JOURNAL_EFFECTS if args.journal else {}), **(SHELF_EFFECTS if args.shelves else {}), **(DESK_EFFECTS if args.desk else {}), **(CLOCK_EFFECTS if args.clock else {}), **(ORRERY_EFFECTS if args.orrery else {}), **(STOOL_EFFECTS if args.stools else {}), **(KITCHEN_ACTOR_EFFECTS if args.kitchen_actors else {}), **(EXTERIOR_EFFECTS if args.exterior else {}), **(TELESCOPE_EFFECTS if args.telescope else {})}
        rows = p.evaluate("""flags=>{
 const flights=[...(flags.pond?['layered-pond-flight']:[]),...(flags.animals?['layered-pond-frog-flight']:[])].map(id=>document.getElementById(id));
 const hidden=new Map(flights.map(e=>[e,e.hidden]));
 for(const e of flights)e.hidden=false;
 try{

 const s=document.querySelector('#layered-stage'),r=s.getBoundingClientRect();
 return [...s.children].map((e,order)=>{
 const cs=getComputedStyle(e),q=e.getBoundingClientRect(),m=new DOMMatrixReadOnly(cs.transform==='none'?undefined:cs.transform);
 return {id:e.id,band:e.dataset.band,z:+cs.zIndex||0,order,
 box:[q.x-r.x,q.y-r.y,q.width,q.height],
 visible:!e.hidden&&cs.display!=='none'&&cs.visibility==='visible',
 originallyHidden:hidden.has(e)?hidden.get(e):!!e.hidden,
 axisAligned:m.is2D&&m.a>0&&m.d>0&&Math.abs(m.b)<.0001&&Math.abs(m.c)<.0001};
 });
 }finally{for(const [e,value] of hidden)e.hidden=value;}
 }""", {"pond":args.pond,"animals":args.animals})
        bands, tags = partition(rows,effects)
        for row in rows:
            if row["id"] not in effects:
                continue
            if not row["visible"] or not row["axisAligned"] or min(row["box"][2:]) <= 0:
                raise ValueError("Unsupported live effect geometry: "+str(row))
            data["boxes"][effects[row["id"]]] = row["box"]
        p.evaluate("""tags=>[...document.querySelector('#layered-stage').children].forEach((e,i)=>{
 if(Object.hasOwn(tags,i))e.dataset.band=tags[i];
 })""",{str(key):value for key,value in tags.items()})
        if args.animals:
            for label in ("frog","turtle"):
                hit=next(row for row in rows if row["id"]=="layered-pond-"+label+"-hit")
                if not hit["visible"] or not hit["axisAligned"] or min(hit["box"][2:])<=0:
                    raise ValueError("Missing native hit region: "+str(hit))
                data["boxes"][label+"-hit"]=hit["box"]
            # The original splash changes z from frog+1 to pond+1 after
            # contact. Insert it directly above the crest and below z330.
            i=next(i for i,slot in enumerate(bands["house"]) if slot.get("effect")=="water-crest")
            bands["house"].insert(i+1,{"effect":"frog-splash"})
            data["boxes"]["frog-splash"]=data["boxes"]["frog-flight"]
        data["exterior"] = {} if args.exterior else None
        data["telescope"] = {} if args.telescope else None
        data["orrery"] = {} if args.orrery else None
        data["clock"] = clock_source
        data["stools"] = stool_rows if args.stools else None
        data["kitchenActors"] = kitchen_actors
        data["desk"] = args.desk
        data["shelves"] = args.shelves
        data["journal"] = args.journal
        data["mailbox"] = args.mailbox
        data["loungeSeats"] = args.seats
        data["gardenSeat"] = args.garden_seat
        data["mugs"] = {} if args.mugs else None
        data["printer"] = args.printer
        data["media"] = args.media
        data["cat"] = args.cat
        data["animals"] = args.animals
        data["pond"] = args.pond
        data["painterBands"] = bands
        data["effectSources"] = [row for row in rows if row["id"] in effects]
        data["captureMembers"] = [
            {"id": row["id"], "z": row["z"], "order": row["order"],
             "originalBand": row["band"], "capture": tags[row["order"]]}
            for row in rows if row["order"] in tags
        ]
    data["ui"]=args.ui
    print(data, flush=True)

    def capture(name, css, allow_empty=False):
        style = p.add_style_tag(content=css or "/*ref*/")
        p.wait_for_timeout(120)
        im = Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA")
        style.evaluate("e=>e.remove()")
        box = im.getbbox()
        print(name, box, flush=True)
        if not box:
            if allow_empty: return None
            raise ValueError(name)
        if name == "foreground":
            box = (0, 0, 2100, 1293)
        im.crop(box).save(out / (name + ".webp"), lossless=True, method=2)
        return [name, *box]

    capture("reference", "")
    capture(
        "foreground",
        "#layered-sky{opacity:0!important}html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}",
    )
    if args.clock:
        p.evaluate("document.querySelector('#kitchen-sprites canvas[data-motion=clock-face]').style.opacity='0'")
    if args.stools:
        p.evaluate("document.querySelectorAll('[data-kitchen-part^=cherry-stool-]').forEach(c=>c.style.opacity='0')")
    if args.kitchen_actors:
        p.evaluate("document.querySelectorAll('[data-kitchen-part^=hanging-pan-],[data-kitchen-part=refrigerator-door]').forEach(c=>c.style.opacity='0')")
    plates = ["base", "pond", "house", "sofa", "table", "rails"]
    if args.effects:
        plates = [slot["plate"] for seq in data["painterBands"].values() for slot in seq if "plate" in slot]
    for name in [*plates, "player"]:
        css = f'#layered-stage > :not([data-band="{name}"]){{opacity:0!important}}'
        css += "html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}"
        if name == "player":
            p.evaluate("document.querySelector('#layered-player').hidden=false")
            css += "#layered-player{left:600px!important;top:400px!important;visibility:visible!important;display:block!important;opacity:1!important}"
        plate = capture(name, css, allow_empty=args.effects and name != "player")
        if plate:
            data["layers"].append(plate)
        else:
            for band, seq in data["painterBands"].items():
                data["painterBands"][band] = [slot for slot in seq if slot.get("plate") != name]

    if args.animals:
        # Preserve the exact native rock draw after a reduced-motion leap.
        # This is authoring only: no game-side source canvas/readback.
        p.emulate_media(reduced_motion="reduce")
        poses=p.evaluate("""async()=>{
 const stage=document.querySelector('#layered-stage'),frog=document.querySelector('#layered-pond-frog'),turtle=document.querySelector('#layered-pond-turtle');
 const read=async c=>{
  const data=c.toDataURL('image/png'),img=new Image();img.src=data;await img.decode();
  const copy=document.createElement('canvas');copy.width=c.width;copy.height=c.height;
  const g=copy.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);
  const original=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  const decoded=g.getImageData(0,0,c.width,c.height).data;
  let peak=0;for(let i=0;i<original.length;i++)peak=Math.max(peak,Math.abs(original[i]-decoded[i]));
  if(peak!==0)throw Error('Animal source crop round-trip difference '+peak);
  return {width:c.width,height:c.height,png:data.split(',')[1],peak};
 };
 if(stage.dataset.pondFrog!=='perched'||stage.dataset.pondTurtle!=='bank'||!matchMedia('(prefers-reduced-motion: reduce)').matches)throw Error('Unexpected native state');
 const result={'frog-perched':await read(frog),'turtle-bank':await read(turtle)};
 document.querySelector('#layered-pond-frog-hit').click();
 document.querySelector('#layered-pond-turtle-hit').click();
 if(stage.dataset.pondFrog!=='water'||stage.dataset.pondTurtle!=='posed')throw Error('Native animals did not update');
 result['frog-rock']=await read(frog);result['turtle-posed']=await read(turtle);
 return result;
 }""")
        data["animalSprites"]={}
        for name,pose in poses.items():
            raw=base64.b64decode(pose["png"])
            image=Image.open(io.BytesIO(raw)).convert("RGBA")
            assert image.size==(pose["width"],pose["height"]) and image.getbbox(),name
            if name=="frog-rock":
                dw,dh=image.width/40,image.height/36
                assert image.getpixel((int(15*dw),int(10*dh)))[3]==0,"Perched frog still baked"
                assert image.getpixel((int(14*dw),int(32*dh)))[3]>180,"Rock missing"
            (out/(name+".png")).write_bytes(raw)
            data["animalSprites"][name]={"sha256":hashlib.sha256(raw).hexdigest(),"size":list(image.size),"browserRoundTripPeak":pose["peak"]}
        assert data["animalSprites"]["frog-rock"]["sha256"]!=data["animalSprites"]["frog-perched"]["sha256"]
        assert data["animalSprites"]["turtle-posed"]["sha256"]!=data["animalSprites"]["turtle-bank"]["sha256"]
    if args.cat:
        # Extract the unscaled native artwork, including its actual alpha and
        # contact shadow. Readback is authoring only, never a game operation.
        cat=p.evaluate("""async()=>{
 const c=document.querySelector('#layered-napping-cat'),png=c.toDataURL('image/png'),img=new Image();img.src=png;await img.decode();
 const copy=document.createElement('canvas');copy.width=c.width;copy.height=c.height;
 const g=copy.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);
 const original=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
 const decoded=g.getImageData(0,0,c.width,c.height).data;
 let peak=0;for(let i=0;i<original.length;i++)peak=Math.max(peak,Math.abs(original[i]-decoded[i]));
 if(peak!==0)throw Error('Cat source crop round-trip difference '+peak);
 return {width:c.width,height:c.height,png:png.split(',')[1],peak};
 }""")
        raw=base64.b64decode(cat["png"]);im=Image.open(io.BytesIO(raw)).convert("RGBA")
        assert im.size==(cat["width"],cat["height"]) and im.getbbox(),cat["width"]
        (out/"cat.png").write_bytes(raw)
        mask=bytes(int(a>70) for a in im.getchannel("A").getdata())
        assert 0<sum(mask)<len(mask),"Cat alpha mask must not be an entire rectangle"
        (out/"cat-hit.bin").write_bytes(mask)
        data["catSprite"]={"sha256":hashlib.sha256(raw).hexdigest(),"size":list(im.size),"browserRoundTripPeak":cat["peak"],"hitSha256":hashlib.sha256(mask).hexdigest()}
    if args.media:
        data["mediaMasks"]={}
        for name in ("media-console","mountain-screen")+ (("sofa","lounge-beanbag","coffee-table","lounge-books","lounge-wii-console") if args.seats else ()) + (("reading-chair",) if args.garden_seat else ()):
            src=p.evaluate("""name=>{
 const e=document.getElementById('layered-'+name),s=document.querySelector('#layered-stage').getBoundingClientRect(),r=e.getBoundingClientRect();
 const c=document.createElement('canvas');c.width=e.naturalWidth||e.width;c.height=e.naturalHeight||e.height;
 const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(e,0,0);
 return {box:[r.x-s.x,r.y-s.y,r.width,r.height],png:c.toDataURL('image/png').split(',')[1]};
 }""",name)
            raw=base64.b64decode(src["png"]);im=Image.open(io.BytesIO(raw)).convert("RGBA")
            mask=bytes(int(a>70) for a in im.getchannel("A").getdata())
            assert 0<sum(mask)<len(mask),name
            (out/(name+"-hit.bin")).write_bytes(mask)
            data["mediaMasks"][name]={"size":list(im.size),"box":src["box"],"sha256":hashlib.sha256(mask).hexdigest()}
            if name=="coffee-table" and args.mugs:
                (out/"coffee-table.png").write_bytes(raw)
                data["tableSprite"]={"sha256":hashlib.sha256(raw).hexdigest(),"size":list(im.size)}
            if name=="lounge-beanbag":
                (out/"beanbag.png").write_bytes(raw)
                data["beanbagSprite"]={"sha256":hashlib.sha256(raw).hexdigest(),"size":list(im.size)}

    if args.printer:
        source=Path("assets/layered/workshop-static-effects/body-lab-core.webp")
        assert hashlib.sha256(source.read_bytes()).hexdigest()=="fe501c830af20ea4bdba3ee0cf558b2e4d51b4c33ff850ce6b69cabc5e5a9597"
        im=Image.open(source).convert("RGBA");assert im.size==(81,105)
        mask=bytes(int(a>70) for a in im.getchannel("A").getdata())
        assert 0<sum(mask)<len(mask)
        (out/"printer-hit.bin").write_bytes(mask)
        data["printerMask"]={"size":list(im.size),"sha256":hashlib.sha256(mask).hexdigest()}
        l,t,w,h=data["boxes"]["printer"]
        # Exact analytic support from the existing workshop effect bounds.
        support=[(352,110,52,47),(360,159,37,11),(397,185,4,4)]
        data["printerDamage"]=[[l+(x-340)*w/106-3,t+(y-69)*h/148-3,a*w/106+6,b*h/148+6] for x,y,a,b in support]
        # The original foreground-correction art is transparent at these
        # supports; therefore no foreground patch or additional layer needed.
        front=Image.open("assets/layered/workshop-static-effects/foreground-lab-core.webp").convert("RGBA")
        for x,y,a,height in support:
            q=(975+(x-340)*81/106,577+(y-69)*105/148)
            rect=(int((q[0]-973)*3),int((q[1]-576)*3),int((q[0]-973+a*81/106)*3+1),int((q[1]-576+height*105/148)*3+1))
            assert front.crop(rect).getchannel("A").getbbox() is None,rect
    if args.mailbox:
        data["mailMasks"]={}
        for name in ("mailbox","mail-door","mail-post","mail-garden"):
            src=p.evaluate("""name=>{
 const e=document.getElementById('layered-'+name),s=document.querySelector('#layered-stage').getBoundingClientRect(),r=e.getBoundingClientRect();
 const c=document.createElement('canvas');c.width=e.naturalWidth||e.width;c.height=e.naturalHeight||e.height;
 c.getContext('2d').drawImage(e,0,0);
 return {box:[r.x-s.x,r.y-s.y,r.width,r.height],png:c.toDataURL('image/png').split(',')[1]};
 }""",name)
            raw=base64.b64decode(src["png"]);im=Image.open(io.BytesIO(raw)).convert("RGBA")
            mask=bytes(int(a>70) for a in im.getchannel("A").getdata())
            assert 0<sum(mask)<len(mask),name
            (out/(name+"-hit.bin")).write_bytes(mask)
            meta={"size":list(im.size),"box":src["box"],"sha256":hashlib.sha256(mask).hexdigest()}
            if name in ("mailbox","mail-door"):
                (out/(name+".png")).write_bytes(raw);meta["spriteSha256"]=hashlib.sha256(raw).hexdigest()
            data["mailMasks"][name]=meta
        x,y,w,h=data["boxes"]["mailbox"]
        # Preserve the complete native painter support, including the transformed door and antialias fringe.
        data["mailDamage"]=[x-3,y-3,w+6,h+6]
    (out / "world.json").write_text(json.dumps(data, indent=2))
    b.close()
server.shutdown()
