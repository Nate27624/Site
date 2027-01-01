    # Controlled native reference, exact callback replacement in existing DOM slot.
    import math
    from PIL import ImageChops
    SHA=lambda x:hashlib.sha256(x).hexdigest()
    origin=json.loads(SOURCE_EVIDENCE.read_bytes())
    assert origin["original"]["main_sha256"]=="0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d"
    assert set(origin["diagnosticChanges"])=={"src/engine/render/paint-room-visual.js","src/rooms/study/monitor-motion.js"}
    world=(REPO/"labs/world/art/frozen-c75/world.json").read_bytes();assert SHA(world)=="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0"
    old=json.loads(world)
    art=(REPO/"labs/world/art/frozen-c75/base-consolidated-0.webp").read_bytes();assert SHA(art)=="9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3"
    baked=Image.open(io.BytesIO(art)).convert("RGBA")
    bounds=(1332,495,1731,693);guard=(1323,486,1740,702);l,t,r0,b0=next(q[1:]for q in old["layers"]if q[0]=="base-consolidated-0")
    assert (l,t,r0,b0)==(61,22,2058,1262)
    def oldcrop(q):return baked.crop((q[0]-l,q[1]-t,q[2]-l,q[3]-t))
    def delta(a,b,exclude=None):
        d=ImageChops.difference(a,b)
        if exclude:d.paste((0,0,0,0),exclude)
        h=ImageChops.lighter(ImageChops.lighter(d.getchannel("R"),d.getchannel("G")),ImageChops.lighter(d.getchannel("B"),d.getchannel("A")))
        return {"peak":h.getextrema()[1],"changed":sum(h.histogram()[1:]),"bbox":h.getbbox()}
    def shot():
        im=Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA")
        assert im.size==(2100,1293)
        return im
    def selected(orders):
        selector=",".join(":nth-child("+str(i+1)+")" for i in sorted(orders))
        if not selector:return Image.new("RGBA",(2100,1293))
        style=p.add_style_tag(content="#layered-stage>:not("+selector+"){opacity:0!important}html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}")
        try:return shot()
        finally:style.evaluate("e=>e.remove()")
    def historical():
        result=Image.new("RGBA",(2100,1293))
        for g in ["base-1","base-2","base-3"]:
            result.alpha_composite(selected([q["order"]for q in data["captureMembers"] if q["capture"]==g]))
        return result
    def save_img(label,img):
        img.save(out/(label+".png"))
    proof={"source":"465a3e0416a4e32a55339a77a1b290f27d6ffcc1","original":origin,"controlledBuild":artifact(root),"qualifiedSourceOrder":False,"historicalCompatible":False,"releaseQualified":False,"physicalDeviceVerified":False,"samples":[]}
    def save():(out/"proof.json").write_text(json.dumps(proof,indent=2,sort_keys=True))
    save()
    try:
        key=(170,162)
        row=next(q for q in data["captureMembers"] if q["id"]=="layered-monitor-glow")
        assert row=={"id":"layered-monitor-glow","z":170,"order":162,"originalBand":"base","capture":"base-2"},row
        assert next(q for q in old["captureMembers"] if q["id"]=="layered-monitor-glow")==row
        later=sorted([q for q in data["captureMembers"] if q["capture"]=="base-2" and (q["z"],q["order"])>key],key=lambda q:(q["z"],q["order"]))
        assert [q["id"] for q in later]==["layered-gallery-print","layered-hanging-pot","layered-workstation","layered-desk-monitors","layered-desk-monitor-ink","layered-desk-keyboard-left","layered-desk-chair"]
        proof["painter"]={"target":row,"later":later}
        p.evaluate("""()=>{
          document.querySelector('#kitchen-sprites canvas[data-motion=clock-face]').style.opacity='0';
          document.querySelectorAll('[data-kitchen-part^=cherry-stool-]').forEach(c=>c.style.opacity='0');
          document.querySelectorAll('[data-kitchen-part^=hanging-pan-],[data-kitchen-part=refrigerator-door]').forEach(c=>c.style.opacity='0');
        }""")
        p.evaluate("""async()=>{
          const s=document.querySelector('#layered-stage'),c=s.children[162],r=s.getBoundingClientRect(),b=c.getBoundingClientRect(),cs=getComputedStyle(c),m=document.querySelector('#layered-desk-monitor-ink');
          const need=(v,w)=>{if(!v)throw Error(w);};
          need(c.id==='layered-monitor-glow'&&c.width===266&&c.height===132&&cs.zIndex==='170'&&['none','matrix(1, 0, 0, 1, 0, 0)'].includes(cs.transform)&&cs.opacity==='1'&&!c.hidden,'Exact original glow surface');
          need(JSON.stringify([r.x,r.y,r.width,r.height])==='[28,53,1344,756]'&&JSON.stringify([b.x-r.x,b.y-r.y,b.width,b.height])==='[860,277,266,132]','Original projection/registered geometry');
          need(typeof c.captureExactRoomPhase==='function'&&typeof m.captureNativeMonitorPhase==='function','Original deterministic hooks');
          const {registerStudyFloor}=await import('/__glow-src/src/rooms/study/study.js'),{paintRadialHalo}=await import('/__glow-src/src/engine/render/radial-light.js');
          let target=null,current=null;
          registerStudyFloor({registerSprite(id,label,box,draw,host,opts){
            if(id==='study-rug')return;
            need(id==='monitor-glow'&&JSON.stringify(box)==='[860,277,266,132]'&&!host&&opts.retainedMotion,'Original callback registration');
            target=draw;
          },getContext:()=>current,halo(...args){paintRadialHalo(current,...args)}});
          need(typeof target==='function','Original callback unavailable');
          const raw=canvas=>{const b=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;let q='';for(let i=0;i<b.length;i+=8192)q+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(q);};
          const names=['layered-hanging-pot','layered-desk-keyboard-left'];
          window.__GLOW_PHASE=({t,ink,activation})=>{
            const states=[];
            for(const id of names){const e=document.getElementById(id);need(typeof e.captureExactRoomPhase==='function','Later source phase '+id);states.push(e.captureExactRoomPhase(.73,999));}
            states.push(m.captureNativeMonitorPhase({t:ink,activationAt:activation,enabled:true}));
            states.push(c.captureExactRoomPhase(t,999));
            return {states,raw:raw(c),laterInk:raw(m),later:names.map(id=>{const e=document.getElementById(id);return e.tagName==='CANVAS'?raw(e):e.src;})};
          };
          window.__GLOW_LITERAL=t=>{
            const g=c.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,266,132);
            g.save();g.lineJoin=g.lineCap='round';current=g;try{target(t,999)}finally{current=null;g.restore();}
            return {raw:raw(c),laterInk:raw(m),later:names.map(id=>{const e=document.getElementById(id);return e.tagName==='CANVAS'?raw(e):e.src;})};
          };
          window.__GLOW_VISIBLE=enabled=>{c.style.setProperty('opacity',enabled?'1':'0','important');};
          window.__GLOW_NATIVE=t=>{c.captureExactRoomPhase(t,999);return raw(c);};
        }""")
        phases=[("low",3*math.pi/(2*.66),.73,-10),("high",math.pi/(2*.66),.73,-10),("active-ink",math.pi/(2*.66),3.08,2.89)]
        native_images={}
        for label,gt,it,activation in phases:
            state=p.evaluate("q=>window.__GLOW_PHASE(q)",{"t":gt,"ink":it,"activation":activation})
            native=shot();native_images[label]=native
            literal=p.evaluate("t=>window.__GLOW_LITERAL(t)",gt);candidate=shot()
            # Compare exact original callback raw source, actual full stage and
            # all later source witnesses, not an alpha-masked PIL reconstruction.
            assert literal["raw"]==state["raw"],label
            assert literal["laterInk"]==state["laterInk"] and literal["later"]==state["later"],label
            assert p.evaluate("t=>window.__GLOW_NATIVE(t)",gt)==state["raw"]
            restored=shot();p.evaluate("()=>window.__GLOW_VISIBLE(false)");clean=shot();p.evaluate("()=>window.__GLOW_VISIBLE(true)")
            assert delta(native,restored)["peak"]==0
            visible=delta(native,clean);outside=delta(native,clean,bounds)
            whole=delta(native,candidate)
            historic=historical()
            guards=((guard[0],guard[1],guard[2],bounds[1]),(guard[0],bounds[3],guard[2],guard[3]),(guard[0],bounds[1],bounds[0],bounds[3]),(bounds[2],bounds[1],guard[2],bounds[3]))
            h=delta(historic.crop(bounds),oldcrop(bounds));g=max(delta(historic.crop(q),oldcrop(q))["peak"]for q in guards)
            row={"label":label,"glowTime":gt,"inkTime":it,"activation":activation,"originalCaptureStates":state["states"],"sourceByte0":True,"laterSourcesByte0":True,"wholeActualStage":whole,"visibleGlow":visible,"outsideSupport":outside,"historicalSupport":h,"historicalGuardPeak":g,"historicalStrictPass":h["peak"]<=1 and g==0}
            proof["samples"].append(row)
            for name,im in [("native",native),("candidate",candidate),("clean",clean),("historic",historic)]:save_img(label+"-"+name,im.crop(guard))
            raw_source=Image.frombytes("RGBA",(266,132),base64.b64decode(state["raw"]));save_img(label+"-source",raw_source)
            save()
            assert whole["peak"]==0 and outside["peak"]==0 and visible["changed"]>0,row
        pulse=delta(native_images["low"],native_images["high"]);outside=delta(native_images["low"],native_images["high"],bounds)
        proof["originalGlowPulse"]={"difference":pulse,"outside":outside}
        assert pulse["changed"]>0 and outside["peak"]==0,proof["originalGlowPulse"]
        proof["originalInkChange"]=delta(native_images["high"],native_images["active-ink"])
        assert proof["originalInkChange"]["changed"]>0
        proof["witnessSHA256"]={f.name:SHA(f.read_bytes()) for f in out.glob("*.png")}
        proof["qualifiedSourceOrder"]=True;proof["historicalCompatible"]=all(x["historicalStrictPass"]for x in proof["samples"])
        # Historical compatibility remains a separate hard asset gate.
        # Even if source/order succeeds, never write replacement art or claim
        # product compatibility from a different native phase.
        save()
    except BaseException as e:proof["error"]=repr(e);save();raise
    b.close()
server.shutdown()
