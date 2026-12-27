"""Matched original crown pixels for the one-shot CPU backing experiment."""
import argparse
import base64
import json
from io import BytesIO
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact

p=argparse.ArgumentParser(description=__doc__);p.add_argument("--baseline",type=Path,required=True);p.add_argument("--candidate",type=Path,required=True);p.add_argument("--out",type=Path,required=True);a=p.parse_args()
servers={k:server_for(root.resolve()) for k,root in [("baseline",a.baseline),("candidate",a.candidate)]};result={"artifacts":{"baseline":artifact(a.baseline),"candidate":artifact(a.candidate)},"samples":[]}
try:
    with sync_playwright() as pw:
        b=pw.chromium.launch()
        for profile in ("light","detail"):
            images={};timing={}
            for name in ("baseline","candidate"):
                page=b.new_page(viewport={"width":1536,"height":791},reduced_motion="reduce");errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
                page.goto(f"http://127.0.0.1:{servers[name].server_port}/?view=full&render={profile}&canvas2d=scene&input=frame&debug=1",wait_until="domcontentloaded",timeout=120000)
                page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true' && document.querySelector('#layered-stage').dataset.furnitureReady==='true' && document.querySelector('#layered-stage').realmVisualReady('dome-crown')",timeout=120000)
                page.wait_for_timeout(350);data=page.evaluate("()=>({image:document.querySelector('#layered-dome-crown').toDataURL('image/png'),max:document.querySelector('#layered-stage').roomProfile?.['dome-crown']?.max})")
                images[name]=Image.open(BytesIO(base64.b64decode(data["image"].split(",",1)[1]))).convert("RGBA");timing[name]=data["max"];assert not errors,errors;page.close()
            x,y=images["baseline"],images["candidate"];d=ImageChops.difference(x,y);hist=d.histogram();max_delta=max(i%256 for i,n in enumerate(hist) if n)
            diffs=sum(n for i,n in enumerate(hist) if i%256!=0)
            row={"profile":profile,"size":x.size,"differentChannels":diffs,"maxDelta":max_delta,"meanRgba":sum(ImageStat.Stat(d).mean)/4,"crownPaintMaxMs":timing}
            result["samples"].append(row);print(row,flush=True)
            a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2))
            if diffs:
                x.save(a.out.parent/f"crown-{profile}-baseline.png");y.save(a.out.parent/f"crown-{profile}-candidate.png")
        b.close()
finally:
    for server in servers.values():server.shutdown();server.server_close()
