"""Headed Chromium diagnostic: actual font glyphs, lazy network, layout/a11y.
No claims of timing qualification: run existing UI screenshot/RAF trace too.
"""
import argparse,json,time,tempfile,hashlib,zipfile,math,statistics
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for

FACE="RealmDailyDiveDynaPuff"
FONT="/assets/fonts/dynapuff-latin.woff2"
VIEWPORTS=[(1536,791,2.5,False),(709,775,2,False),(390,844,2,True),(320,568,2,True),(390,190,2,True)]
GET_LAYOUT=r"""()=>{const root=document.querySelector('#daily-deep-dive').shadowRoot;
 const menu=root.querySelector('dialog'),trigger=root.querySelector('.trigger'),panel=root.querySelector('.dive-panel');
 const header=root.querySelector('header'),nav=root.querySelector('nav'),title=root.querySelector('h2');
 const rect=x=>{const b=x.getBoundingClientRect();return [b.x,b.y,b.width,b.height]};
 const size=x=>[x.offsetWidth,x.offsetHeight],textBounds=x=>{const r=document.createRange();r.selectNodeContents(x);const b=r.getBoundingClientRect();return [b.x,b.y,b.width,b.height]};
 const cs=getComputedStyle(menu),style=getComputedStyle(title),cards=[...root.querySelectorAll('.game')].map(a=>{
  const label=a.querySelector('strong'),s=getComputedStyle(label);
  return {name:label.textContent,card:rect(a),cardSize:size(a),text:textBounds(label),textSize:size(label),family:s.fontFamily,
    weight:s.fontWeight, fontSize:s.fontSize,overflow:a.scrollWidth>a.clientWidth+1};
 });
 return {menu:rect(menu),size:size(menu),panelSize:size(panel),headerSize:size(header),navSize:size(nav),
  trigger:rect(trigger),sourceX:parseFloat(cs.getPropertyValue('--source-x')),sourceY:parseFloat(cs.getPropertyValue('--source-y')),
  title:{rect:textBounds(title),family:style.fontFamily,weight:style.fontWeight,fontSize:style.fontSize},
  header:rect(header),panel:rect(panel),cards,dialogOverflow:[cs.overflowX,cs.overflowY],
  open:menu.open,expanded:trigger.getAttribute('aria-expanded'),focus:root.activeElement?.id??root.activeElement?.tagName,
  modalName:menu.getAttribute('aria-labelledby'),faces:[...document.fonts].map(f=>({family:f.family,status:f.status}))};
}"""
def face_status(page):
 return page.evaluate("""f=>[...document.fonts].filter(x=>x.family.replace(/["']/g,'')===f).map(x=>x.status)""",FACE)
def actual_fonts(page):
 session=page.context.new_cdp_session(page)
 try:
  session.send("DOM.enable");session.send("CSS.enable")
  root=session.send("DOM.getDocument",{"depth":-1,"pierce":True})["root"]
  def find(node):
   attrs=node.get("attributes",[])
   if dict(zip(attrs[::2],attrs[1::2])).get("id")=="daily-deep-dive":return node
   for child in node.get("children",[])+node.get("shadowRoots",[]):
    hit=find(child)
    if hit:return hit
   return None
  host=find(root);assert host and host.get("shadowRoots"),"CDP shadow host missing"
  shadow=host["shadowRoots"][0]["nodeId"]
  ids=session.send("DOM.querySelectorAll",{"nodeId":shadow,"selector":"h2,.game strong"})["nodeIds"]
  assert len(ids)==5,ids
  return [session.send("CSS.getPlatformFontsForNode",{"nodeId":n})["fonts"]for n in ids]
 finally:session.detach()

def contained(child,parent,slop=1):
 x,y,w,h=child;l,t,bw,bh=parent
 return x>=l-slop and y>=t-slop and x+w<=l+bw+slop and y+h<=t+bh+slop

def test(browser,base,v,mode,output,report,save):
 w,h,dpr,touch=v;opts={"viewport":{"width":w,"height":h},"device_scale_factor":dpr}
 if touch:opts.update(has_touch=True,is_mobile=True,reduced_motion="reduce")
 ctx=browser.new_context(**opts);q=ctx.new_page();requests=[];responses=[];errors=[]
 q.on("request",lambda req:requests.append(req.url) if FONT in req.url else None)
 q.on("response",lambda res:responses.append({"url":res.url,"status":res.status}) if FONT in res.url else None)
 q.on("pageerror",lambda e:errors.append(str(e)))
 ctx.route("https://**/*",lambda r:r.abort())
 row={"viewport":v,"mode":mode,"requests":requests,"responses":responses,"errors":errors}
 report["rows"].append(row);save()
 try:
  q.goto(base+"/Site/preview/");q.wait_for_selector("canvas[data-ready]")
  host=q.locator("#daily-deep-dive");trigger=host.locator(".trigger");dialog=host.locator("dialog")
  q.wait_for_timeout(450)
  row["before"]={"faces":face_status(q),"requests":len(requests),"styles":q.locator("head #realm-daily-dive-font").count()}
  assert not requests,"font loaded during boot despite closed dialog"
  if mode=="candidate":assert row["before"]["faces"]==["unloaded"] and row["before"]["styles"]==1,row
  else:assert row["before"]["styles"]==0,row
  q.evaluate("""()=>{const getLayout=GET_LAYOUT;const d=document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog');window.__fontFirstOpening=null;const mo=new MutationObserver(()=>{if(d.open&&window.__fontFirstOpening===null){window.__fontFirstOpening=getLayout();mo.disconnect()}});mo.observe(d,{attributes:true,attributeFilter:['open']})}""".replace("GET_LAYOUT",GET_LAYOUT))
  b=trigger.bounding_box();x=b["x"]+b["width"]/2;y=b["y"]+b["height"]/2
  if touch:q.touchscreen.tap(x,y)
  else:q.mouse.move(w-3,3);q.mouse.move(x,y)
  dialog.wait_for(state="visible");row["initial"]=q.evaluate(GET_LAYOUT);row["firstOpening"]=q.evaluate("window.__fontFirstOpening");assert row["firstOpening"] is not None;save()
  if mode=="candidate":
   # Observe the native font load; do not call document.fonts.load() to
   # manufacture a network request or a positive glyph assertion.
   q.wait_for_function("""f=>[...document.fonts].some(x=>x.family.replace(/["']/g,'')===f&&x.status==="loaded")""",arg=FACE,timeout=5000)
  if not touch:q.wait_for_function("document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').classList.contains('settled')",timeout=3000)
  row["settled"]=q.evaluate(GET_LAYOUT);row["platformFonts"]=actual_fonts(q);save()
  q.screenshot(path=str(output.parent/f"font-{mode}-{w}x{h}.png"))
  if mode=="candidate":
   assert len(requests)==1 and len(responses)==1 and responses[0]["status"]==200,row
   for fonts in row["platformFonts"]:
    assert fonts and sum(f["glyphCount"]for f in fonts)>0
    assert all(f["isCustomFont"]and "DynaPuff" in f["familyName"] for f in fonts),fonts
  else:
   assert all(not f["isCustomFont"]for fonts in row["platformFonts"]for f in fonts),row["platformFonts"]
  initial=row["initial"];settled=row["settled"]
  # The dialog box isn't transformed; only the child panel splash is.
  # Its dimensions and hinge must not jump during the asynchronous swap.
  for before in (row["firstOpening"],initial):
   for key in ("size","panelSize","headerSize","navSize"):
    assert max(abs(a-b)for a,b in zip(before[key],settled[key]))<=1,(key,before[key],settled[key])
   for key in ("sourceX","sourceY"):
    assert abs(before[key]-settled[key])<=1,(key,before[key],settled[key])
  assert max(abs(a-b)for a,b in zip(initial["menu"],settled["menu"]))<=1,row
  assert contained(settled["menu"],[0,0,w,h]),settled["menu"]
  assert ["scroll","auto"]!=settled["dialogOverflow"] and all(k not in ("scroll","auto")for k in settled["dialogOverflow"])
  assert contained(settled["title"]["rect"],settled["header"]),(settled["title"]["rect"],settled["header"])
  for card in settled["cards"]:
   assert contained(card["text"],card["card"]) and not card["overflow"],card
   assert contained(card["card"],settled["panel"]),card
  assert settled["expanded"]=="true" and settled["modalName"]=="dive-title"
  assert len(settled["cards"])==4
  # Accessible title/choices and keyboard close remain intact.
  assert q.get_by_role("dialog",name="Daily Dive").count()==1
  for card in settled["cards"]:assert q.get_by_role("link",name=card["name"],exact=True).count()==1
  q.keyboard.press("Tab")
  focus=q.evaluate("document.querySelector('#daily-deep-dive').shadowRoot.activeElement?.tagName")
  assert focus=="A",focus
  q.keyboard.press("Escape");dialog.wait_for(state="hidden")
  assert trigger.get_attribute("aria-expanded")=="false"
  q.wait_for_timeout(100)
  if touch:q.touchscreen.tap(x,y)
  else:q.mouse.move(w-3,3);q.mouse.move(x,y)
  dialog.wait_for(state="visible")
  if mode=="candidate":
   assert len(requests)==1 and q.locator("head #realm-daily-dive-font").count()==1
   assert face_status(q)==["loaded"]
  row["pass"]=not errors;assert row["pass"],errors
  save()
 finally:ctx.close()

def prepare(artifact,d):
 digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
 assert digest(artifact)=="3a9c3752af1cbe1db3d107c224380a568b7b8ef4bb4eeb446db30cf716f26775"
 with zipfile.ZipFile(artifact)as z:
  assert all(not Path(n).is_absolute() and ".." not in Path(n).parts for n in z.namelist())
  z.extractall(d/"artifact")
 fixed=d/"artifact"/"fixed"
 provenance=json.loads((d/"artifact"/"provenance.json").read_text())
 assert provenance["fixedSource"]=="e236d8910f7add1a567873c7519e1761fbb806e1"
 assert provenance["assetSet"]=="31f50df742156a5fee6abba0dd72c001b62efa1cfdda3bcc34bb59b8025453e3"
 assert digest(fixed/"stage.sha256")=="1cb4314be7f091ad658960cc588767c8eee1dae012fd5746e4f351ef96a7f7f4"
 expected={}
 for line in (fixed/"stage.sha256").read_text().splitlines():
  h,n=line.split(maxsplit=1);expected[n]=h
 assert len(expected)==82
 assert set(expected)=={p.relative_to(fixed).as_posix() for p in (fixed/"stage").rglob("*") if p.is_file()}
 for n,h in expected.items():assert digest(fixed/n)==h,n
 base=fixed/"stage";candidate=d/"candidate-stage";shutil.copytree(base,candidate)
 js=candidate/"test"/"world.js"
 assert digest(js)=="f532fd876d1d23658922a74f9abc3079cc3752970fa211b396d8e3a02f9d113c"
 assert digest(candidate/"assets/fonts/dynapuff-latin.woff2")=="4f9a62727b77aa488e270f594ecbae23a385e88167b4df19456b3755602cf2f2"
 old="""  const style = document.createElement("style");
  style.textContent = '@font-face{font-family:DynaPuff;src:url("' + resolveAsset("fonts/dynapuff-latin.woff2") + '") format("woff2");font-weight:400 700;font-display:swap}.trigger,.tail{cursor:none!important}';
  ui2.shadow.append(style);"""
 new="""  if(!document.getElementById("realm-daily-dive-font")){
    const fontStyle=document.createElement("style");
    fontStyle.id="realm-daily-dive-font";
    fontStyle.textContent='@font-face{font-family:"RealmDailyDiveDynaPuff";src:url('+JSON.stringify(resolveAsset("fonts/dynapuff-latin.woff2"))+') format("woff2");font-weight:400 700;font-display:swap}';
    document.head.append(fontStyle);
  }
  const style = document.createElement("style");
  style.textContent='.trigger,.tail{cursor:none!important}h2,.game strong{font-family:"RealmDailyDiveDynaPuff","DynaPuff","Trebuchet MS",sans-serif}h2{position:relative;top:2px}';
  ui2.shadow.append(style);"""
 source=js.read_text()
 assert source.count(old)==1
 js.write_text(source.replace(old,new,1),encoding="utf-8",newline="\n")
 changed=[n for n,h in expected.items() if digest(candidate/Path(n).relative_to("stage"))!=h]
 assert changed==["stage/test/world.js"],changed
 return base,candidate

def timing(browser,base,mode,report,save):
 # Separate fresh profiles; no screenshot, layout observer, CDP DOM font
 # query, or injected visible witness during this callback pacing sample.
 ctx=browser.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5);q=ctx.new_page()
 try:
  q.route("https://**/*",lambda r:r.abort());q.goto(base+"/Site/preview/")
  q.wait_for_selector("canvas[data-ready]");q.wait_for_timeout(600)
  t=q.locator("#daily-deep-dive").locator(".trigger").bounding_box();assert t
  q.mouse.move(1533,3)
  q.evaluate("""()=>{const d=document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog'); const r=window.__fontTiming={input:null,open:null,firstRaf:null,times:[]};let live=true;
   function sample(t){if(!live)return;r.times.push(t);if(d.open&&r.firstRaf===null)r.firstRaf=performance.now();requestAnimationFrame(sample)}
   requestAnimationFrame(sample);window.__stopFontTiming=()=>{live=false;return r};
   document.addEventListener('pointerover',function mark(e){if(e.isTrusted&&r.input===null){r.input=performance.now();document.removeEventListener('pointerover',mark,true)}},true);
   const mo=new MutationObserver(()=>{if(d.open&&r.open===null){r.open=performance.now();mo.disconnect()}});mo.observe(d,{attributes:true,attributeFilter:['open']})
  }""")
  q.wait_for_timeout(150);q.mouse.move(t["x"]+t["width"]/2,t["y"]+t["height"]/2);q.wait_for_timeout(900)
  raw=q.evaluate("__stopFontTiming()");a,b,c=(raw[k]for k in ("input","open","firstRaf"))
  assert a is not None and b is not None and c is not None and a<=b and a<=c,raw
  gaps=[y-x for x,y in zip(raw["times"],raw["times"][1:]) if y>=a and x<=a+750]
  assert len(gaps)>=20,gaps
  p95=sorted(gaps)[math.ceil(len(gaps)*.95)-1]
  report["timingRows"].append({"mode":mode,"inputToOpen":b-a,"inputToFirstFollowingRaf":c-a,"gapP95":p95,"gapWorst":max(gaps),"raw":raw});save()
 finally:ctx.close()

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument("artifact",type=Path);p.add_argument("output",type=Path);a=p.parse_args()
 a.output.parent.mkdir(parents=True,exist_ok=True);report={"physicalDeviceVerified":False,"headless":False,"timingQualified":False,"timingType":"RAF callback proxy only, not pixel visibility or presentation","timingRows":[],"timingChecks":[],"browser":"Chrome","rows":[],"errors":[],"pass":False}
 def save():a.output.write_text(json.dumps(report,indent=2)+"\n")
 with tempfile.TemporaryDirectory(prefix="daily-dive-font-")as d:
  d=Path(d)
  baseline,candidate=prepare(a.artifact,d)
  for label,stage in (("baseline",baseline),("candidate",candidate)):
   root=d/label/"Site";shutil.copytree(stage,root);(root/"test").rename(root/"preview")
  servers={k:server_for(d/k)for k in ("baseline","candidate")}
  try:
   with sync_playwright()as pw:
    b=pw.chromium.launch(channel="chrome",headless=False)
    try:
     for v in VIEWPORTS:
      for mode,s in servers.items():
       try:test(b,f"http://127.0.0.1:{s.server_port}",v,mode,a.output,report,save)
       except Exception as e:report["errors"].append(f"{v} {mode}: {e}");save()
     for trial in range(3):
      for mode in (("baseline","candidate") if trial!=1 else ("candidate","baseline")):
       try:timing(b,f"http://127.0.0.1:{servers[mode].server_port}",mode,report,save)
       except Exception as e:report["errors"].append(f"timing {mode}: {e}");save()
    finally:b.close()
  finally:
   for s in servers.values():s.shutdown();s.server_close()
 # Compare settled geometry across builds too, even if the custom font
 # finished loading before the first observation. The title/label width
 # can change naturally, but panel/card size and waterfall hinge cannot.
 for v in VIEWPORTS:
  pair={row["mode"]:row for row in report["rows"] if row["viewport"]==v}
  if not all(k in pair and "settled" in pair[k] for k in ("baseline","candidate")):continue
  a,b=pair["baseline"]["settled"],pair["candidate"]["settled"]
  for key in ("menu","size","panelSize","headerSize","navSize","trigger"):
   if max(abs(x-y)for x,y in zip(a[key],b[key]))>1:report["errors"].append(f"{v}: changed settled {key}: {a[key]} -> {b[key]}")
  for key in ("sourceX","sourceY"):
   if a[key] is None or b[key] is None or abs(a[key]-b[key])>1:report["errors"].append(f"{v}: shifted hinge {key}: {a[key]} -> {b[key]}")
  for x,y in zip(a["cards"],b["cards"]):
   if x["name"]!=y["name"] or max(abs(i-j)for i,j in zip(x["card"],y["card"]))>1 or x["weight"]!=y["weight"] or x["fontSize"]!=y["fontSize"]:
    report["errors"].append(f"{v}: changed card geometry/typography {x['name']}")
  if a["title"]["weight"]!=b["title"]["weight"] or a["title"]["fontSize"]!=b["title"]["fontSize"]:report["errors"].append(f"{v}: changed title weight or size")
 if len(report["timingRows"])==6:
  for i in range(0,6,2):
   pair={r["mode"]:r for r in report["timingRows"][i:i+2]};old,new=pair["baseline"],pair["candidate"]
   ok=new["inputToOpen"]<=old["inputToOpen"]+16.7 and new["inputToFirstFollowingRaf"]<=old["inputToFirstFollowingRaf"]+16.7 and new["gapP95"]<=20 and new["gapWorst"]<=100
   report["timingChecks"].append({"trial":i//2+1,"pass":ok})
  report["timingQualified"]=all(x["pass"] for x in report["timingChecks"])
 report["pass"]=report["timingQualified"] and not report["errors"] and len(report["rows"])==2*len(VIEWPORTS) and all(r.get("pass")is True for r in report["rows"])
 save();print(json.dumps({"pass":report["pass"],"errors":report["errors"]},indent=2));return 0 if report["pass"]else 1
if __name__=="__main__":raise SystemExit(main())
