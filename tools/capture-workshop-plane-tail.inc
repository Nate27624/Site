    # Native controlled-phase source-only plane; no historical composite patch.
    import zipfile
    from PIL import ImageChops
    SHA=lambda x:hashlib.sha256(x).hexdigest()
    oldp="_stage/candidate/stage/"
    assert artifact(root)==AUTHOR_ARTIFACT
    with zipfile.ZipFile(FROZEN_ARTIFACT) as z:
        assert len(z.namelist())==len(set(z.namelist()))
        provenance=json.loads(z.read("_stage/provenance.json"))
        assert provenance["source"]=="c75cf3221d10c9365889d8c5d1638bd71c513ec4"
        manifest=z.read("_stage/candidate/stage.sha256");assert SHA(manifest)=="bbb348f9ba1a1ebb9785d4503475fe9cee9d885e4b4f6d7e4a767ef9374fc98c"
        hashes=dict((n,h) for h,n in (l.split(maxsplit=1) for l in manifest.decode().splitlines()))
        assert len(hashes)==85
        assert {n.removeprefix("_stage/candidate/") for n in z.namelist() if n.startswith(oldp) and not n.endswith("/")}==hashes.keys()
        for n,h in hashes.items():assert SHA(z.read("_stage/candidate/"+n))==h,n
        old=json.loads(z.read(oldp+"test/world.json"));assert SHA(z.read(oldp+"test/world.json"))=="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0"
        frozen=z.read(oldp+"test/table-consolidated-2.webp");assert SHA(frozen)=="7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425"
    result={"diagnosticOnly":True,"releaseGatePass":False,"captureMode":CAPTURE_MODE,"nativeArtifact":AUTHOR_ARTIFACT,"pass":False,"phases":[]}
    def save():(out/"result.json").write_text(json.dumps(result,indent=2)+"\n")
    def decode_png(s):
        assert s.startswith("data:image/png;base64,")
        return Image.open(io.BytesIO(base64.b64decode(s.split(",",1)[1]))).convert("RGBA")
    def peak(a,c):
        assert a.size==c.size
        delta=ImageChops.difference(a,c);return max(v for _,v in delta.getextrema())
    def alpha_peak(a,c):return peak(a.getchannel("A").convert("RGBA"),c.getchannel("A").convert("RGBA"))
    def raw_hash(im):return SHA(im.tobytes())
    def save_png(name,im):
        f=out/(name+".png");im.save(f)
        assert Image.open(f).convert("RGBA").tobytes()==im.tobytes()
        return {"raw":raw_hash(im),"file":SHA(f.read_bytes()),"size":list(im.size),"alphaBox":im.getchannel("A").getbbox()}
    expected=[
      ("offline-workshop-static-base",910,143),("layered-lab-lining",910,144),("layered-lab-mat",920,145),
      ("layered-server-rack",930,146),("layered-lab-shelf",940,147),("layered-lab-vials",950,148),
      ("layered-lab-displays",960,149),("layered-lab-scope",970,150)]
    owners=[143,144,145,146,147,148,149,150];effect_orders=[146,147,149,150]
    effect_ids=[r[0] for r in expected if r[2] in effect_orders]
    boxes={"layered-server-rack":[715,541,98,126],"layered-lab-shelf":[804,540,62,68],
           "layered-lab-displays":[863,543,93,86],"layered-lab-scope":[949,576,31,46]}
    def shot(orders):
        selector=",".join(":nth-child("+str(i+1)+")" for i in sorted(orders))
        assert selector
        style=p.add_style_tag(content="#layered-stage>:not("+selector+"){opacity:0!important}html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}")
        try:
            p.wait_for_timeout(100)
            im=Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA")
            assert im.size==(2100,1293)
            return im
        finally:style.evaluate("e=>e.remove()")
    try:
        rows0=[(r["id"],r["z"],r["order"]) for r in old["captureMembers"] if r["capture"]=="table-3"]
        rows1=[(r["id"],r["z"],r["order"]) for r in data["captureMembers"] if r["capture"]=="table-3"]
        assert rows0==rows1==expected,(rows0,rows1)
        result["members"]=expected
        assert p.evaluate("()=>{const q=document.querySelector('#layered-stage').getBoundingClientRect();return [q.x,q.y,q.width,q.height,devicePixelRatio]}")==[28,53,1344,756,1.5]
        assert p.evaluate("window.stopFrames===true")
        assert p.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches")== (CAPTURE_MODE=="reduce")
        metadata=p.evaluate("""ids=>{
 const stage=document.querySelector('#layered-stage'),s=stage.getBoundingClientRect();
 const base=stage.children[143],cs=getComputedStyle(base);
 if(base.id!=='offline-workshop-static-base'||base.hidden||cs.visibility!=='visible'||cs.display==='none'||cs.zIndex!=='910')throw Error('Native body group absent');
 return ids.map(id=>{
   const c=document.getElementById(id),q=c.getBoundingClientRect(),st=getComputedStyle(c);
   if(!c||c.hidden||st.visibility!=='visible'||st.display==='none'||st.opacity!=='1'||st.filter!=='none'||st.mixBlendMode!=='normal'||!c.workshopCurrentPose||!c.workshopCaptureAt||!c.workshopPaintAt||!c.workshopBodyOwnerProof)throw Error('Unsupported native owner '+id);
   const m=new DOMMatrixReadOnly(st.transform==='none'?undefined:st.transform);
   if(!m.is2D||m.a<=0||m.d<=0||Math.abs(m.b)>1e-8||Math.abs(m.c)>1e-8)throw Error('Unsupported transform '+id);
   return {id,z:+st.zIndex,order:[...stage.children].indexOf(c),box:[q.x-s.x,q.y-s.y,q.width,q.height],dest:[q.x*devicePixelRatio,q.y*devicePixelRatio,q.width*devicePixelRatio,q.height*devicePixelRatio],
           size:[c.width,c.height],pose:c.workshopCurrentPose(),transform:st.transform};
 });
}""", effect_ids)
        for row in metadata:
            assert row["box"]==boxes[row["id"]],row
            assert row["pose"] and row["pose"]["visiblePhase"]=="effect",row
            assert row["size"]==row["box"][2:],row # actual native source density1 contract
            assert (row["id"],row["z"],row["order"]) in expected
        result["metadata"]=metadata;save()
        reduced=CAPTURE_MODE=="reduce"
        if reduced:
            phases=[{r["id"]:{"time":r["pose"]["time"],"activatedAt":r["pose"]["time"]-r["pose"]["age"],"reduced":True} for r in metadata}]
            actual_reduced_before=shot(owners)
            result["reducedNativeBefore"]=save_png("reduced-native-before",actual_reduced_before)
        else:
            phases=[
              {id:{"time":.7,"activatedAt":-100,"reduced":False} for id in effect_ids},
              {id:{"time":1.9,"activatedAt":1.5,"reduced":False} for id in effect_ids}]
        canonical=[];static_hashes=None;body_hashes=None
        for index,poses in enumerate(phases):
            captured=p.evaluate("""poses=>Object.entries(poses).map(([id,pose])=>{
 const c=document.getElementById(id),owner=c.workshopBodyOwnerProof(),direct=c.workshopCaptureAt(pose);
 if(!owner.claimed||owner.fixed||direct.visiblePhase!=='effect'||owner.width!==direct.width||owner.height!==direct.height||owner.id!==id)throw Error('Body owner proof failed '+id);
 const painted=c.workshopPaintAt(pose);
 return {id,owner,direct,painted,liveSource:c.toDataURL('image/png')};
})""",poses)
            imgs={};actor_manifest={}
            for row in captured:
                id=row["id"];direct=row["direct"];owner=row["owner"];pose=poses[id]
                assert row["painted"]["visiblePhase"]=="effect" and row["painted"]["id"]==id
                assert row["painted"]["time"]==pose["time"] and row["painted"]["age"]==pose["time"]-pose["activatedAt"] and row["painted"]["reduced"]==reduced
                assert direct["time"]==pose["time"] and direct["age"]==row["painted"]["age"] and direct["reduced"]==reduced
                body,effect,both=[decode_png(direct[k]) for k in ("body","effect","both")]
                own=decode_png(owner["body"]);live=decode_png(row["liveSource"])
                rowmeta=next(x for x in metadata if x["id"]==id)
                assert all(im.size==tuple(rowmeta["size"]) for im in (body,effect,both,own,live))
                # Real original native static hit/body registration, no body duplication.
                imgs[id]=effect
                actor_manifest[id]={"bodyOwner":"offline-workshop-static-base","visiblePhase":"effect","pose":pose,
                    "body":save_png(f"p{index}-{id}-body",body),"effect":save_png(f"p{index}-{id}-effect",effect),
                    "both":save_png(f"p{index}-{id}-both",both),"registeredBody":save_png(f"p{index}-{id}-registered-body",own),
                    "bodyOwnerPeak":peak(body,own),"bodyOwnerAlphaPeak":alpha_peak(body,own),"liveSourcePeak":peak(effect,live),"geometry":{k:rowmeta[k] for k in ("z","order","dest","box","size","transform")}}
                (out/f"p{index}-{id}-owner-proof.json").write_text(json.dumps(actor_manifest[id],indent=2)+"\n")
                assert actor_manifest[id]["bodyOwnerPeak"]<=1 and actor_manifest[id]["bodyOwnerAlphaPeak"]==0,("native registered body mismatch",id)
                assert actor_manifest[id]["liveSourcePeak"]==0,("native live source phase mismatch",id)
            # Native browser all-on actual effect-only source canvases plus native atlas owners.
            reference=shot(owners)
            if reduced:assert peak(reference,actual_reduced_before)<=1 and alpha_peak(reference,actual_reduced_before)==0,"Native actual reduced pose mismatch"
            s0=shot([143,144,145]);s1=shot([148])
            again=shot(owners);assert peak(reference,again)==0,"Native controlled actor source changed during group snapshot"
            actual_sources=p.evaluate("ids=>ids.map(id=>({id,frame:document.getElementById(id).toDataURL('image/png')}))",effect_ids)
            assert all(decode_png(row["frame"]).tobytes()==imgs[row["id"]].tobytes() for row in actual_sources),"Actor source changed after explicit capture"
            sh=[save_png(f"p{index}-s0",s0),save_png(f"p{index}-s1",s1)]
            hashes_now=[r["raw"] for r in sh];bodies_now={id:r["body"]["raw"] for id,r in actor_manifest.items()}
            if static_hashes is None:static_hashes=hashes_now;body_hashes=bodies_now
            else:assert static_hashes==hashes_now and body_hashes==bodies_now,"Static body/foreground group changed with pose"
            # True browser canvas compositor uses native source-space actor rasters, not screenshot tiles.
            payload=[]
            def image_payload(im,dest,label):
                f=io.BytesIO();im.save(f,format="PNG")
                payload.append({"png":"data:image/png;base64,"+base64.b64encode(f.getvalue()).decode(),"dest":dest,"label":label})
            image_payload(s0,[0,0,2100,1293],"S0")
            for id in effect_ids:
                if id=="layered-lab-displays":image_payload(s1,[0,0,2100,1293],"S1")
                image_payload(imgs[id],next(r["dest"] for r in metadata if r["id"]==id),id)
            assembled=decode_png(p.evaluate("""async rows=>{
 const c=document.createElement('canvas');c.width=2100;c.height=1293;
 const g=c.getContext('2d',{alpha:true});g.globalAlpha=1;g.globalCompositeOperation='source-over';g.imageSmoothingEnabled=true;g.imageSmoothingQuality='low';
 for(const row of rows){const im=new Image();im.src=row.png;await im.decode();g.drawImage(im,...row.dest);}
 return c.toDataURL('image/png');
}""",payload))
            native_info=save_png(f"p{index}-native",reference);assembled_info=save_png(f"p{index}-assembled",assembled)
            # Historical comparator is same device crop but necessarily scope-different (c75 full table-0..5).
            # No mask or equivalence claim, no use as new art.
            old_table=Image.open(io.BytesIO(frozen)).convert("RGBA")
            layer=next(row for row in old["layers"] if row[0]=="table-consolidated-2")
            assert layer==["table-consolidated-2",159,219,1952,1176]
            historic_scope=assembled.crop(tuple(layer[1:]));assert historic_scope.size==old_table.size
            historic_delta=ImageChops.difference(old_table,historic_scope)
            hist={"scope":"historical c75 full table-0..5 vs source-native isolated table-3 only; descriptive not comparable",
                  "oldSHA":SHA(frozen),"isolatedCrop":save_png(f"p{index}-historic-comparator-scope",historic_scope),
                  "peakRGBA":peak(old_table,historic_scope),"differentPixels":sum(any(px) for px in historic_delta.getdata()),"historicGatePass":False}
            proof={"index":index,"staticGroups":sh,"actors":actor_manifest,"slots":[r["label"] for r in payload],
                   "native":native_info,"assembled":assembled_info,"samePhasePeakRGBA":peak(reference,assembled),
                   "samePhaseAlphaPeak":alpha_peak(reference,assembled),"historicComparator":hist}
            # Preserve real diagnostic pixels even when strict gate fails.
            result["phases"].append(proof)
            canonical.append({"static":static_hashes,"actors":{id:{k:r[k]["raw"] for k in ("body","effect","both","registeredBody")} for id,r in actor_manifest.items()},
                               "native":native_info["raw"],"assembled":assembled_info["raw"]})
            result["canonical"]=canonical;result["staticHashes"]=static_hashes;save()
            assert proof["slots"]==["S0","layered-server-rack","layered-lab-shelf","S1","layered-lab-displays","layered-lab-scope"]
            assert proof["samePhasePeakRGBA"]<=1 and proof["samePhaseAlphaPeak"]==0,"Independent browser source-over strict pixel mismatch"
        result["pass"]=True;save()
    except Exception as e:
        result["error"]=str(e);save();raise
    finally:
        b.close()
        server.shutdown();server.server_close()
