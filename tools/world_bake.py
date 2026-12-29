import argparse, io, json, sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact, server_for
from native_device_gate import QUERY, READY
from world_painter_slots import partition, EFFECTS, POND_EFFECTS

parser = argparse.ArgumentParser()
parser.add_argument("root", type=Path)
parser.add_argument("--effects", action="store_true", help="Separate authored water crest and cat sleep marks")
parser.add_argument("--pond", action="store_true", help="Also extract the independent living pond and flight planes")
parser.add_argument("--out", type=Path, default=Path("labs/world"))
args = parser.parse_args()
root = args.root.resolve()
assert artifact(root)["revision"] == "66848c480d9c"
out = args.out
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
        effects={**EFFECTS, **(POND_EFFECTS if args.pond else {})}
        rows = p.evaluate("""pond=>{
 const flight=pond?document.querySelector('#layered-pond-flight'):null;
 const hidden=flight?.hidden;
 if(flight)flight.hidden=false;
 try{

 const s=document.querySelector('#layered-stage'),r=s.getBoundingClientRect();
 return [...s.children].map((e,order)=>{
 const cs=getComputedStyle(e),q=e.getBoundingClientRect(),m=new DOMMatrixReadOnly(cs.transform==='none'?undefined:cs.transform);
 return {id:e.id,band:e.dataset.band,z:+cs.zIndex||0,order,
 box:[q.x-r.x,q.y-r.y,q.width,q.height],
 visible:!e.hidden&&cs.display!=='none'&&cs.visibility==='visible',
 originallyHidden:e===flight?hidden:!!e.hidden,
 axisAligned:m.is2D&&m.a>0&&m.d>0&&Math.abs(m.b)<.0001&&Math.abs(m.c)<.0001};
 });
 }finally{if(flight)flight.hidden=hidden;}
 }""", args.pond)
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
        data["pond"] = args.pond
        data["painterBands"] = bands
        data["effectSources"] = [row for row in rows if row["id"] in effects]
        data["captureMembers"] = [
            {"id": row["id"], "z": row["z"], "order": row["order"],
             "originalBand": row["band"], "capture": tags[row["order"]]}
            for row in rows if row["order"] in tags
        ]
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

    (out / "world.json").write_text(json.dumps(data, indent=2))
    b.close()
server.shutdown()
