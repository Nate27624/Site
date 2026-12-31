"""Internal exact c75 + verified 12 native server LED support windows.
No source artifact publication, no live runtime or public route changes.
"""
import argparse,copy,hashlib,io,json,shutil,subprocess,sys,zipfile,stat
from pathlib import Path,PurePosixPath
from PIL import Image,ImageChops
from world_noon_stage import manifest_bytes,verify_stage,parse_manifest
from world_profile_stamp import stamp_world_profile
SHA=lambda b:hashlib.sha256(b).hexdigest()
BLOB=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
BASE='c75cf3221d10c9365889d8c5d1638bd71c513ec4'
TREE='f845aa83d7d2f71f559c924de90256928e73c00c'
NATIVE='465a3e0416a4e32a55339a77a1b290f27d6ffcc1'
ARCHIVE='7b0aa87147a9c9b0e091a80fbd7d3b1610c1cb7b0050e27f8262d7d218024034'
MANIFEST='bbb348f9ba1a1ebb9785d4503475fe9cee9d885e4b4f6d7e4a767ef9374fc98c'
BUILD='d7a2b6f2e157de436f6c8ed95eeffc232a30b79e6a1022f877d803ef2e3098a0'
ASSET='7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7'
MAP='2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0'
CAP='66f1221cf207fd197156af0e1c238084ca4426d738e5a04d4ad72df05170e2f1'
OLD='7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425'
NEW='2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c'
HIT='0ccc8b6fba771a7adb901e7aa16b816aaf575a51580c03861337674a8541f140'
PINS={'labs/world/world.js':'ea9b9e6a449afcab3ac6c64a1b1b74b182ced0af','labs/world/painter-slots.js':'618d06990507a3c117413a1bdc1a2d7adc300f53','labs/world/server-rack-motion.js':'72e8a6dff46ab3f3754ee839f9927058c11c6805'}
import math,hashlib
from PIL import Image
from pathlib import Path
from io import BytesIO
def native_rack_hit_table(stage,reference,meta):
    d=(stage/'test/world-depth-alpha.bin').read_bytes()
    assert hashlib.sha256(d).hexdigest()=='86c5357a47123dcaf132b53c50d663650f62072191b44ccd94bed19064578e25'
    planes={q['id']:q for g in meta['depthOcclusion']['groups'] for q in g['planes']}
    def depth(id):
        q=planes[id];w,h=q['size'];o=q['offset'];a=d[o:o+w*h]
        assert hashlib.sha256(a).hexdigest()==q['alphaSha256'],id
        return (tuple(q['box']),w,h,a)
    def file_alpha(path,box,sha=None,crop=None):
        raw=path.read_bytes()
        if sha:assert hashlib.sha256(raw).hexdigest()==sha
        im=Image.open(BytesIO(raw)).convert('RGBA')
        if crop:im=im.crop(crop)
        a=im.getchannel('A')
        return (box,*a.size,a.tobytes())
    rack=depth('server-rack')
    shelf=file_alpha(reference/'assets/layered/workshop-static-effects/body-lab-shelf.webp',(804,540,62,68),'efb3b08095313e217bf7141c429f3c6fe46e93508d934970a3a697686b38cbbb')
    shadow=file_alpha(reference/'assets/layered/static-body-atlas/workshop.webp',(808,643,210,76),'183883fb20e376605aadf7900e53d9da8c1b548ef500ff24450e2d448287e799',(1,308,211,384))
    maildoor=file_alpha(stage/'test/mail-door.png',(687,632,99,99),meta['mailMasks']['mail-door']['spriteSha256'])
    assert rack[:3]==((715,541,98,126),98,126) and shelf[1:3]==(62,68) and shadow[1:3]==(210,76) and maildoor[1:3]==(99,99)
    def native_hit(row,x,y):
        (l,t,w,h),cw,ch,alpha=row
        if not l<=x<=l+w or not t<=y<=t+h:return False
        ix=math.floor((x-l)*cw/w);iy=math.floor((y-t)*ch/h)
        return any(alpha[yy*cw+xx]>20 for yy in range(max(0,iy-3),min(ch,iy+4)) for xx in range(max(0,ix-3),min(cw,ix+4)))
    # Conservative upper bound on ANY original shelf halo age in each source
    # pixel, using nearest point within the texel and 1 quantization unit.
    upper=[]
    for y in range(68):
        for x in range(62):
            a=shelf[3][y*62+x]
            l=130+x*79/62;r=130+(x+1)*79/62;t=15+y*89/68;b=15+(y+1)*89/68
            dist=math.hypot(max(l-171,0,171-r),max(t-55,0,55-b))
            v=.44*max(0,1-dist/32)
            upper.append(min(255,math.ceil(a+(255-a)*v)+1) if v else a)
    upper_shelf=(*shelf[:3],bytes(upper))
    blockers={'lab-shelf':shelf,'lab-vials':depth('lab-vials'),'lab-shadow':shadow,'mailbox':depth('mailbox'),'mail-door':maildoor,'mail-post':depth('mail-post'),'mail-garden':depth('mail-garden')}
    bits=[];counts={k:0 for k in blockers};own=0
    for y in range(541,668):
        for x in range(715,814):
            rack_hit=native_hit(rack,x,y);own+=rack_hit
            if rack_hit:assert native_hit(shelf,x,y)==native_hit(upper_shelf,x,y),(x,y)
            hits=[k for k,q in blockers.items() if native_hit(q,x,y)]
            if rack_hit:
                for k in hits:counts[k]+=1
            bits.append(int(rack_hit and not hits))
    hit=bytes(bits);assert len(hit)==99*127 and 0<sum(hit)<own
    assert any(bits[(y-541)*99+x-715] for x,y in [(760,600),(780,580)])
    return hit,{'own':own,'allowed':sum(hit),'blockedBy':counts,'shelfEnvelopeExact':True,'mailTransientOverlapQualified':False,'sha256':hashlib.sha256(hit).hexdigest()}

def verify_rack_capture(raw,old):
    assert SHA(raw)==CAP and SHA(old)==OLD
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        assert len(z.namelist())==len(set(z.namelist()))
        proof=json.loads(z.read('server-rack/capture-proof.json'))
        assert proof['pass'] and proof['source']==BASE and proof['manifest']==MANIFEST and proof['frozenAssetSHA']==OLD and proof['newPlateSha256']==NEW
        assert proof['native']=={'box':[715,541,98,126],'canvas':[98,126],'opacity':'1','transform':'matrix(1, 0, 0, 1, 0, 0)','baseOrder':143,'baseZ':'910'}
        assert proof['postAlphaMax']==proof['offVsPreSupportPeak']==proof['frozenPerimeterPeak']==proof['nativePerimeterTargetRemovalPeak']==proof['outsidePeakRGBA']==0
        assert proof['baseOpaque'] is True and proof['preOpaque'] is True and proof['targetEffectVisible'] is True and proof['browserSourceOverPeak']<=1
        assert len(proof['support'])==12 and proof['cluster']==[1160,924,1248,1050]
        assert len(proof['witnessSha'])==9
        for n,h in proof['witnessSha'].items():assert SHA(z.read('server-rack/'+n))==h,n
        new=z.read('server-rack/table-consolidated-2.webp');assert SHA(new)==NEW
        # Source proof independent of job teardown status: actual native screenshots, frozen and new plate.
        def pic(n,mode='RGBA'):return Image.open(io.BytesIO(z.read('server-rack/'+n+'.png'))).convert(mode)
        ims={n:pic(n) for n in ['actor','body','frozen','off','on','post','pre']}
        mask=pic('support','L');ring=pic('perimeter','L')
        original=Image.open(io.BytesIO(old)).convert('RGBA');candidate=Image.open(io.BytesIO(new)).convert('RGBA')
        assert original.size==candidate.size==(1793,957) and mask.size==ring.size==(88,126)
        l,t,r,b=proof['cluster'];roi=(l-159,t-219,r-159,b-219)
        assert mask.histogram()[255]==3394 and ring.histogram()[255]==1911
        assert ims['frozen'].tobytes()==original.crop(roi).tobytes()
        full=Image.new('L',original.size);full.paste(mask,roi[:2])
        def delta(a,b,m):return max(v for band in ImageChops.difference(a,b).split() for v in ImageChops.multiply(band,m).getextrema())
        assert delta(original,candidate,ImageChops.invert(full))==0
        assert original.getchannel('A').tobytes()==candidate.getchannel('A').tobytes()
        assert delta(candidate.crop(roi),ims['off'],mask)==0
        assert delta(ims['on'],ims['frozen'],ring)==0 and delta(ims['on'],ims['off'],ring)==0
        assert delta(ims['off'],ims['pre'],mask)==0 and delta(ims['body'],ims['off'],mask)==0
        assert ImageChops.multiply(ims['post'].getchannel('A'),mask).getextrema()==(0,0)
        assert ImageChops.multiply(ImageChops.invert(ims['pre'].getchannel('A')),mask).getextrema()==(0,0)
        assert ImageChops.multiply(ImageChops.invert(ims['body'].getchannel('A')),mask).getextrema()==(0,0)
    return new,proof
def map_rack(m,q,hitproof):
    old=copy.deepcopy(m)
    assert next(x for x in m['captureMembers'] if x['id']=='layered-server-rack')=={'id':'layered-server-rack','z':930,'order':146,'originalBand':'table','capture':'table-3'}
    assert 'serverRackMotion' not in m and 'server-rack' not in m['boxes']
    m['boxes']['server-rack']=[715,541,98,126]
    slots=m['painterBands']['table'];index=slots.index({'plate':'table-consolidated-2'})
    assert slots[index+1]=={'effect':'lab-puppy'}
    slots.insert(index+1,{'effect':'server-rack'})
    m['effectSources'].append({'id':'layered-server-rack','z':930,'order':146,'originalBand':'table','capture':'table-3','band':'table','box':[715,541,98,126],'visible':True,'originallyHidden':False,'axisAligned':True,'nativeSmallMotion':'server-rack','effectOnly':True})
    grp=next(x for x in m['staticMerge']['groups'] if x['name']=='table-consolidated-2')
    assert grp['sha256']==OLD and grp['nativeSmallMotion']=='lab-puppy'
    grp['sha256']=NEW;grp['nativeServerRack']={'parentSha256':OLD,'captureArtifact':18297887301,'support':q['support']}
    # Only authored LED support leaves the original table layer; immutable
    # body and static foreground correction remain captured; alpha masks unchanged.
    m['serverRackMotion']={'native':NATIVE,'box':[715,541,98,126],'z':930,'order':146,'period':4000/60,'offset':2000/60,'hitSize':[99,127],'hitSha256':HIT,'hitProof':hitproof,'captureArtifact':18297887301,'captureArchive':CAP,'nativeSourceSize':[98,126],'sourceRect':[19,29,124,168],'nativeRegistryPhaseQualified':False,'mailTransientOverlapQualified':False}
    check=copy.deepcopy(m);check.pop('serverRackMotion');check['boxes'].pop('server-rack');check['painterBands']['table'].remove({'effect':'server-rack'});check['effectSources'].pop()
    g=next(x for x in check['staticMerge']['groups'] if x['name']=='table-consolidated-2');g.pop('nativeServerRack');g['sha256']=OLD
    assert check==old
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('archive',type=Path);p.add_argument('capture',type=Path);p.add_argument('reference',type=Path);p.add_argument('out',type=Path);a=p.parse_args()
    assert SHA(a.archive.read_bytes())==ARCHIVE and SHA(a.capture.read_bytes())==CAP and not a.out.exists()
    git=lambda *x:subprocess.check_output(['git',*x],text=True).strip()
    assert git('rev-parse','HEAD^')==BASE and git('rev-parse',BASE+'^{tree}')==TREE and git('-C',str(a.reference),'rev-parse','HEAD')==NATIVE
    for n,h in PINS.items():assert BLOB(Path(n).read_bytes())==h,n
    a.out.mkdir(parents=True);base=a.out/'baseline';off=a.out/'off';candidate=a.out/'candidate'
    with zipfile.ZipFile(a.archive)as z:
        assert len(z.namelist())==len(set(z.namelist()))
        prov=json.loads(z.read('_stage/provenance.json'));p=prov['stages']['candidate']
        assert prov['source']==BASE and p['manifest']==MANIFEST and p['bundle']==BUILD and p['assets']==ASSET and not prov['releaseGatePass']
        raw=z.read('_stage/candidate/stage.sha256');assert SHA(raw)==MANIFEST;rows=parse_manifest(raw);assert len(rows)==85
        pre='_stage/candidate/'
        assert {n.removeprefix(pre)for n in z.namelist()if n.startswith(pre+'stage/')and not n.endswith('/')}==rows.keys()
        for n,h in rows.items():
            entry=z.getinfo(pre+n);assert not stat.S_ISLNK(entry.external_attr>>16)
            data=z.read(entry);assert SHA(data)==h,n;path=base/PurePosixPath(n);path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(data)
        (base/'stage.sha256').write_bytes(raw)
    assert verify_stage(base,MANIFEST)==rows
    new,q=verify_rack_capture(a.capture.read_bytes(),(base/'stage/test/table-consolidated-2.webp').read_bytes())
    shutil.copytree(base/'stage',candidate/'stage');shutil.copytree(base/'stage',off/'stage')
    stage=candidate/'stage';path=stage/'test/world.json';assert SHA(path.read_bytes())==MAP;m=json.loads(path.read_text())
    hit,hitProof=native_rack_hit_table(base/'stage',a.reference,m);assert hitProof['sha256']==HIT
    assert hitProof['own']==8641 and hitProof['allowed']==7605
    map_rack(m,q,hitProof);path.write_text(json.dumps(m,separators=(',',':'))+'\n')
    (stage/'test/table-consolidated-2.webp').write_bytes(new)
    (stage/'test/server-rack-hit.bin').write_bytes(hit)
    bundle=a.out/'trial.js';subprocess.run(['node','node_modules/esbuild/bin/esbuild','labs/world/world.js','--bundle','--format=esm','--outfile='+str(bundle.resolve())],check=True)
    report={'source':git('rev-parse','HEAD'),'parent':BASE,'parentTree':TREE,'parentManifest':MANIFEST,'parentAssetSet':ASSET,'captureArtifact':18297887301,'captureArchive':CAP,'captureProofPassed':True,'captureJobTeardownFailed':True,'sourceNativeOraclePassed':False,'combinedRuntimeQualified':False,'physicalDeviceVerified':False,'releaseGatePass':False,'hitProof':hitProof,'stages':{}}
    for label,root in [('off',off),('candidate',candidate)]:
        st=root/'stage';shutil.copy2(bundle,st/'test/world.js');js,assets=stamp_world_profile(st);assert js==SHA(bundle.read_bytes())
        raw=manifest_bytes(root);(root/'stage.sha256').write_bytes(raw);current=verify_stage(root,SHA(raw));changed={n for n,h in rows.items()if current.get(n)!=h};added=set(current)-set(rows)
        expected={'stage/test/index.html','stage/test/world.js'}
        if label=='candidate':expected|={'stage/test/world.json','stage/test/table-consolidated-2.webp'}
        assert changed==expected and added==({'stage/test/server-rack-hit.bin'} if label=='candidate' else set()),(label,changed,added)
        if label=='off':assert assets==ASSET
        else:assert assets!=ASSET
        report['stages'][label]={'manifest':SHA(raw),'bundle':js,'assets':assets,'map':SHA((st/'test/world.json').read_bytes()),'changed':sorted(changed),'added':sorted(added)}
    (a.out/'provenance.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))
if __name__=='__main__':main()
