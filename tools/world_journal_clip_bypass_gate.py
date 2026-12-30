"""Exact previous journal fix vs clip-bypass. Manual RAF, not presentation."""
import argparse,json,statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
from world_journal_foreground_gate import W,H,DPR,DATE,STATE,LEFT,TOP,UNIT,point,delta,count,summarize,MANUAL,capture,server_for,verify_stage,first_manual_frame
# Test-only probe; never installed during CPU trial.
PROBE="""()=>{const c=CanvasRenderingContext2D.prototype,oldClip=c.clip,oldImage=c.drawImage;
 window.shelfProbe={evenOdd:0,atlas:0};
 c.clip=function(...a){if(a[0] instanceof Path2D&&a[1]==='evenodd')window.shelfProbe.evenOdd++;return oldClip.apply(this,a)};
 c.drawImage=function(image,...a){if(image instanceof HTMLImageElement&&image.src.endsWith('/shelf-atlas.png'))window.shelfProbe.atlas++;return oldImage.call(this,image,...a)};
}"""
def main(root,out):
 p=json.loads((root/"provenance.json").read_text());base=verify_stage(root/"original",p["baseStageSha"]);cand=verify_stage(root/"candidate",p["candidateStageSha"])
 assert set(base)==set(cand) and {k for k in base if base[k]!=cand[k]}=={"stage/test/world.js","stage/test/index.html"}
 servers=[server_for((root/n/"stage").resolve()) for n in ("original","candidate")];urls=[f"http://127.0.0.1:{s.server_port}/test/" for s in servers]
 errors=[];fail=[];rows=[];cpu=[];out.mkdir(parents=True,exist_ok=True)
 def save(): (out/"report.json").write_text(json.dumps(dict(provenance=p,errors=errors,failures=fail,rows=rows,cpuDiagnostic=cpu,physicalDeviceVerified=False,releaseGatePass=False),indent=2)+"\n")
 def gate(c,m):
  if not c:fail.append(m)
 try:
  with sync_playwright() as pw:
   browser=pw.chromium.launch(channel="chrome")
   def page(src,q,probe):
    pg=browser.new_page(viewport={"width":W,"height":H},device_scale_factor=DPR,reduced_motion="no-preference")
    pg.on("pageerror",lambda e:errors.append(str(e)));pg.clock.set_fixed_time(DATE);pg.add_init_script(MANUAL)
    pg.add_init_script("localStorage.setItem('personalrealm.workshop-print.v1',JSON.stringify({index:0,start:Date.now()-1000}));")
    if probe:pg.add_init_script("("+PROBE+")()")
    pg.goto(urls[src]+q);first_manual_frame(pg);return pg
   pages=[page(0,"?full",True),page(1,"?full",True),page(0,"?",True),page(1,"?",True)]
   def advance(n):
    for q in pages:q.evaluate("n=>advanceFrames(n)",n)
   def click(x,y):
    for q in pages:q.mouse.click(*point(x,y))
    advance(1)
   def move(x,y):
    for q in pages:q.mouse.move(*point(x,y))
    advance(1)
   def snap(name):
    states=[q.evaluate(STATE) for q in pages];ims=[capture(q) for q in pages]
    calls=[q.evaluate("shelfProbe") for q in pages]
    assert all(s==states[0] for s in states)
    direct=[delta(ims[0],ims[1]),delta(ims[2],ims[3])]
    paired=[delta(ims[0],ims[2]),delta(ims[1],ims[3])]
    peak=lambda im:im.getextrema()[1]
    roi=(round((LEFT+525*UNIT)*ims[0].width/W),round((TOP+200*UNIT)*ims[0].height/H),round((LEFT+645*UNIT)*ims[0].width/W),round((TOP+345*UNIT)*ims[0].height/H))
    r=dict(name=name,state=states[0],calls=calls,
     directFullROIPeak=peak(direct[0].crop(roi)),directDirtyROIPeak=peak(direct[1].crop(roi)),
     directFullPeak=peak(direct[0]),directDirtyPeak=peak(direct[1]),
     strictBaselineOver5=count(paired[0]),strictCandidateOver5=count(paired[1]),
     strictBaselinePeak=peak(paired[0]),strictCandidatePeak=peak(paired[1]))
    gate(peak(direct[0])==0 and peak(direct[1])==0,name+": exact comparison against preceding journal fix")
    gate(count(paired[1])==0,name+": strict global dirty/full >5")
    gate(calls[0]==calls[1],name+": full mode changed clip/draw count")
    gate(calls[2]["atlas"]==calls[3]["atlas"],name+": dirty atlas draw skipped")
    rows.append(r);save()
    if name in ("initial","rest-disjoint","turn-mid","shelf-live","restore-live") or peak(direct[1])>0:
     for i,im in enumerate(ims):im.crop(roi).save(out/f"{name}-{i}.png")
    for q in pages:q.evaluate("()=>{shelfProbe.evenOdd=0;shelfProbe.atlas=0}")
   snap("initial")
   move(165,180);advance(20);snap("rest-disjoint")
   move(565,285);advance(5);snap("rest-overlap-west")
   move(605,285);advance(5);snap("rest-overlap-east")
   advance(100);snap("idle-journal-active")
   click(590,285);gate(pages[0].evaluate("world.journal.age")<.05,"journal click did not reset")
   advance(30);snap("turn-early");advance(35);snap("turn-mid");advance(60);snap("turn-complete")
   click(560,232);gate(all(pages[0].evaluate("world.shelves.down")),"shelf did not toggle down")
   advance(15);snap("shelf-live");advance(145);snap("shelf-down")
   click(605,227);gate(not any(pages[0].evaluate("world.shelves.down")),"shelf did not restore")
   advance(20);snap("restore-live");advance(150);snap("restored")
   # Disjoint witness must demonstrate actual fewer clips with unchanged draws;
   # no inference from world stats or source alone.
   disjoint=next(r for r in rows if r["name"]=="rest-disjoint")
   gate(disjoint["calls"][3]["evenOdd"]<disjoint["calls"][2]["evenOdd"],"no actual disjoint clip saving")
   for q in pages:q.close()
   for src in (0,1,1,0):
    q=page(src,"?",False)
    q.mouse.move(*point(165,180));q.evaluate("advanceFrames(12)")
    # A complete idle journal period, 10.1 sec virtual time, with
    # state/pose coverage; captures and pixel queries outside timing.
    rest=q.evaluate("""()=>Array.from({length:640},()=>{const a=performance.now();advanceFrames(1);return performance.now()-a})""")
    q.mouse.click(*point(560,232));q.mouse.click(*point(590,285));q.evaluate("advanceFrames(1)")
    active=q.evaluate("""()=>Array.from({length:120},()=>{const a=performance.now();advanceFrames(1);return performance.now()-a})""")
    cpu.append(dict(candidate=bool(src),rest=summarize(rest),active=summarize(active)));q.close();save()
   browser.close()
  for phase in ("rest","active"):
   old=statistics.median(r[phase]["p95Ms"] for r in cpu if not r["candidate"])
   new=statistics.median(r[phase]["p95Ms"] for r in cpu if r["candidate"])
   gate(new<=old+.5,phase+": paired synchronous p95 regression >0.5ms")
 finally:
  for s in servers:s.shutdown()
  save()
 assert not errors and not fail,(errors,fail)
if __name__=="__main__":
 p=argparse.ArgumentParser();p.add_argument("root",type=Path);p.add_argument("out",type=Path);a=p.parse_args();main(a.root,a.out)
