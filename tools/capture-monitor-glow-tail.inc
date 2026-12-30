    # Continuation of the exact e236 world_bake source, inside Playwright scope.
    import math,zipfile
    from PIL import ImageChops
    SHA=lambda x:hashlib.sha256(x).hexdigest()
    assert artifact(root)["main_sha256"]=="0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d","Wrong exact native main"
    assert SHA(FROZEN_ARTIFACT.read_bytes())=="3a9c3752af1cbe1db3d107c224380a568b7b8ef4bb4eeb446db30cf716f26775"
    with zipfile.ZipFile(FROZEN_ARTIFACT)as z:
        pv=json.loads(z.read("provenance.json"));assert pv["fixedSource"]=="e236d8910f7add1a567873c7519e1761fbb806e1"
        assert pv["fixedBuild"]=="f532fd876d1d23658922a74f9abc3079cc3752970fa211b396d8e3a02f9d113c"
        manifest=z.read("fixed/stage.sha256");assert SHA(manifest)=="1cb4314be7f091ad658960cc588767c8eee1dae012fd5746e4f351ef96a7f7f4"
        hashes=dict((n,h)for h,n in (line.split(maxsplit=1)for line in manifest.decode().splitlines()))
        assert len(hashes)==82
        for n,h in hashes.items():assert SHA(z.read("fixed/"+n))==h,n
        old=json.loads(z.read("fixed/stage/test/world.json"))
        assert SHA(z.read("fixed/stage/test/world.json"))=="e62c3bbfdb422c10f7d05bca5714d7bf51d9c819dabae3cd873c862f3e6abca2"
        frozenPlates={name:z.read("fixed/stage/test/"+name+".webp") for name in ("base-consolidated-0",)}
    assert data["captureMembers"]==old["captureMembers"],"Native DOM order/visibility/painter tags changed; do not guess"
    assert data["effectSources"]==old["effectSources"],"Native live effect registered geometry changed"
    assert p.evaluate("()=>{const b=document.querySelector('#layered-stage').getBoundingClientRect();return [b.x,b.y,b.width,b.height]}")==[28,53,1344,756],"Wrong source projection"
    # Exact original bake exclusion of live source art in static plates.
    p.evaluate("""()=>{
 document.querySelector('#kitchen-sprites canvas[data-motion=clock-face]').style.opacity='0';
 document.querySelectorAll('[data-kitchen-part^=cherry-stool-]').forEach(c=>c.style.opacity='0');
 document.querySelectorAll('[data-kitchen-part^=hanging-pan-],[data-kitchen-part=refrigerator-door]').forEach(c=>c.style.opacity='0');
 }""")
    def shot(name,orders):
        selector=",".join(":nth-child("+str(i+1)+")" for i in sorted(orders))
        if not selector:return Image.new("RGBA",(2100,1293))
        css="#layered-stage>:not("+selector+"){opacity:0!important}html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}"
        # CSS :not(selector1,selector2) with absolute nth-child selectors
        # matches exactly children not in source group. No DOM reorder.
        style=p.add_style_tag(content=css)
        try:
            p.wait_for_timeout(120)
            im=Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA")
            assert im.size==(2100,1293),im.size
            return im
        finally:style.evaluate("e=>e.remove()")
    def group_image(groups,filterfn):
        result=Image.new("RGBA",(2100,1293))
        for source in groups:
            orders=[q["order"]for q in old["captureMembers"] if q["capture"]==source and filterfn(q)]
            result.alpha_composite(shot(source,orders))
        return result
    def image_max(a,b):
        assert a.size==b.size
        return max(s for _,s in ImageChops.difference(a,b).getextrema())
    def write_webp(path,img):
        img.save(path,format="WEBP",lossless=True,method=2,exact=True)
        with Image.open(path)as r:assert image_max(img,r.convert("RGBA"))==0,"Lossless registration mismatch"
        return SHA(path.read_bytes())
    proof={"source":"465a3e0416a4e32a55339a77a1b290f27d6ffcc1","nativeBuild":artifact(root),
        "frozenSource":pv["fixedSource"],"frozenStage":pv["fixedStage"],"frozenAssetSet":pv["assetSet"],"pass":False}
    def save():
        (out/"capture-proof.json").write_text(json.dumps(proof,indent=2)+"\n")
    try:
        plate="base-consolidated-0";groups=["base-1","base-2","base-3"]
        row=next(q for q in old["captureMembers"] if q["id"]=="layered-monitor-glow")
        assert row=={"id":"layered-monitor-glow","z":170,"order":162,"originalBand":"base","capture":"base-2"},row
        later=[q for q in old["captureMembers"] if q["capture"]=="base-2" and (q["z"],q["order"])>(170,162)]
        assert [q["id"] for q in sorted(later,key=lambda q:(q["z"],q["order"]))]==["layered-gallery-print","layered-hanging-pot","layered-workstation","layered-desk-monitors","layered-desk-monitor-ink","layered-desk-keyboard-left","layered-desk-chair"]
        native=p.evaluate("""()=>{const s=document.querySelector('#layered-stage'),c=s.children[162],r=s.getBoundingClientRect(),b=c.getBoundingClientRect(),cs=getComputedStyle(c);
          if(c.id!=='layered-monitor-glow'||c.tagName!=='CANVAS'||c.hidden||cs.visibility!=='visible'||cs.zIndex!=='170')throw Error('Unexpected glow ownership');
          return {box:[b.x-r.x,b.y-r.y,b.width,b.height],canvas:[c.width,c.height],transform:cs.transform,opacity:cs.opacity};
        }""")
        proof["native"]=native;proof["target"]=row;proof["laterBase2"]=later;save()
        assert native["box"]==[860,277,266,132],native
        assert native["canvas"]==[266,132],native # observed actual original light-route source density
        bounds=(1332,495,1731,693); guard=(1323,486,1740,702)
        l,t,r,b=next(q[1:]for q in old["layers"] if q[0]==plate)
        assert (l,t,r,b)==(61,22,2058,1262)
        local=(bounds[0]-l,bounds[1]-t,bounds[2]-l,bounds[3]-t)
        assert list(next(g for g in old["staticMerge"]["groups"]if g["name"]==plate)["sources"])==groups
        key=(170,162)
        clean=group_image(groups,lambda q:q["order"]!=162)
        all_on=group_image(groups,lambda q:True)
        pre=group_image(groups,lambda q:(q["z"],q["order"])<key)
        post=group_image(groups,lambda q:(q["z"],q["order"])>key)
        target=shot("monitor-glow",[162])
        # Native target-only canvas and source screenshot alpha witnesses.
        target_bounds=target.getchannel("A").getbbox()
        proof["alphaBounds"]=target_bounds;proof["support"]=bounds;proof["guard"]=guard
        assert target_bounds and bounds[0]<=target_bounds[0]<target_bounds[2]<=bounds[2] and bounds[1]<=target_bounds[1]<target_bounds[3]<=bounds[3]
        all_diff=ImageChops.difference(clean,all_on);all_diff.paste((0,0,0,0),bounds)
        assert all(m==0 for _,m in all_diff.getextrema()),"Target removal altered other pixels"
        combined=pre.crop(bounds);combined.alpha_composite(post.crop(bounds))
        with_target=pre.crop(bounds);with_target.alpha_composite(target.crop(bounds));with_target.alpha_composite(post.crop(bounds))
        baked=Image.open(io.BytesIO(frozenPlates[plate])).convert("RGBA")
        oldCrop=baked.crop(local)
        for name,img in [("frozen",oldCrop),("clean",clean.crop(bounds)),("pre",pre.crop(bounds)),("post",post.crop(bounds)),("target",target.crop(bounds)),("all-on",all_on.crop(bounds)),("reconstructed",with_target)]:
            img.save(out/(name+".png"))
        proof["splitExcludedPeak"]=image_max(combined,clean.crop(bounds))
        proof["splitAllOnPeak"]=image_max(with_target,all_on.crop(bounds))
        proof["frozenFullSupportPeak"]=image_max(oldCrop,all_on.crop(bounds))
        # Hash raw screenshots before strict checks; no cleaned runtime data on fail.
        proof["witnessSha256"]={f.name:SHA(f.read_bytes()) for f in out.glob("*.png")}
        guards=((guard[0],guard[1],guard[2],bounds[1]),(guard[0],bounds[3],guard[2],guard[3]),(guard[0],bounds[1],bounds[0],bounds[3]),(bounds[2],bounds[1],guard[2],bounds[3]))
        proof["nativeFrozenGuardPeak"]=max(image_max(all_on.crop(q),baked.crop((q[0]-l,q[1]-t,q[2]-l,q[3]-t))) for q in guards)
        proof["laterNonzero"]=sum(post.crop(bounds).getchannel("A").histogram()[1:])
        save()
        assert proof["splitExcludedPeak"]<=1 and proof["splitAllOnPeak"]<=1,proof
        assert proof["nativeFrozenGuardPeak"]==0,proof
        # No neighboring phase changes, no discrepancy tolerated under target support.
        assert proof["frozenFullSupportPeak"]<=1,proof
        assert proof["laterNonzero"]>0 and image_max(oldCrop,clean.crop(bounds))>0,proof
        modified=baked.copy();modified.paste(pre.crop(bounds),local[:2])
        delta=ImageChops.difference(baked,modified);delta.paste((0,0,0,0),local)
        assert all(m==0 for _,m in delta.getextrema())
        proof["outsidePeakRGBA"]=0
        proof["newPlateSha256"]=write_webp(out/(plate+".webp"),modified)
        proof["postTileSha256"]=write_webp(out/"monitor-glow-original-foreground.webp",post.crop(bounds))
        proof["pass"]=True;save()
    except Exception as e:
        proof["error"]=str(e);save();raise
    b.close()
server.shutdown()
