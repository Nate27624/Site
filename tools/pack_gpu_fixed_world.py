"""Pack only the proven fixed-body regions, without resampling any source."""
from pathlib import Path
from PIL import Image
import hashlib,json
ROOT=Path(__file__).resolve().parents[1];F=ROOT/'assets/layered/static-body-atlas'
def sha(b):return hashlib.sha256(b).hexdigest()
def original_bodies():
    names=['extra-fixed','library','greenhouse','study','workshop']
    for name in names:
        data=json.loads((F/(name+'.json')).read_text())
        image=Image.open(F/(name+'.webp')).convert('RGBA')
        assert sha((F/(name+'.webp')).read_bytes())==data['sha256']
        for group in data.get('groups',[data]):
            fixed=set(group['fixedIds']);geom={r['id']:r for r in group['sourceGeometry']}
            for node in group['bodies']:
                id=node['id']
                if id not in fixed:continue
                x,y,w,h=node['rect']
                px=image.crop((x,y,x+w,y+h))
                yield id,px,geom[id],{'sheet':name,'sha256':data['sha256'],'rect':[x,y,w,h]}
def verify(root=ROOT):
    folder=root/'assets/layered/static-body-atlas'
    meta=json.loads((folder/'gpu-fixed-world.json').read_text());media=folder/'gpu-fixed-world.webp'
    assert sha(media.read_bytes())==meta['sha256'] and media.stat().st_size==meta['bytes']
    descriptor=(root/'src/engine/render/gpu-fixed-world-region.js').read_text()
    assert json.loads(descriptor.split('const sheet=',1)[1].split(';\n',1)[0])==meta
    atlas=Image.open(media).convert('RGBA');assert list(atlas.size)==meta['size']
    expected=list(original_bodies());assert len(expected)==len(meta['bodies'])==19
    byid={b['id']:b for b in meta['bodies']}
    for id,px,geom,source in expected:
        b=byid[id];x,y,w,h=b['rect']
        assert px.size==(w,h) and b['source']==source
        assert x>=0 and y>=0 and x+w<=atlas.width and y+h<=atlas.height
        assert atlas.crop((x,y,x+w,y+h)).tobytes()==px.tobytes()
        assert sha(px.tobytes())==b['rgbaSha256']
        assert geom==next(g for g in meta['sourceGeometry'] if g['id']==id)
    assert len(set(byid))==19
    for i,a in enumerate(meta['bodies']):
        ax,ay,aw,ah=a['rect']
        for b in meta['bodies'][i+1:]:
            bx,by,bw,bh=b['rect']
            assert ax+aw<=bx or bx+bw<=ax or ay+ah<=by or by+bh<=ay
def pack():
    items=sorted(original_bodies(),key=lambda x:(-x[1].height,-x[1].width,x[0]))
    plans=[]
    for width in [512,640,768,896,1024]:
        x=y=1;rowh=0;placed=[];ok=True
        for id,px,geom,source in items:
            if px.width+2>width:ok=False;break
            if x+px.width+1>width:x=1;y+=rowh+2;rowh=0
            placed.append((id,px,geom,source,x,y));x+=px.width+2;rowh=max(rowh,px.height)
        if ok:plans.append((width*(y+rowh+1),width,y+rowh+1,placed))
    _,w,h,placed=min(plans,key=lambda p:p[0])
    atlas=Image.new('RGBA',(w,h));bodies=[];geometry=[]
    for id,px,geom,source,x,y in placed:
        atlas.paste(px,(x,y));bodies.append({'id':id,'rect':[x,y,*px.size],'rgbaSha256':sha(px.tobytes()),'source':source});geometry.append(geom)
    p=F/'gpu-fixed-world.webp';atlas.save(p,format='WEBP',lossless=True,quality=100,method=6,exact=True)
    meta={'url':'layered/static-body-atlas/gpu-fixed-world.webp','size':[w,h],'bytes':p.stat().st_size,'sha256':sha(p.read_bytes()),'bodies':bodies,'fixedIds':[b['id'] for b in bodies],'sourceGeometry':geometry}
    (F/'gpu-fixed-world.json').write_text(json.dumps(meta,indent=2)+'\n')
    (ROOT/'src/engine/render/gpu-fixed-world-region.js').write_text('// Generated from existing exact immutable body sheets; no resizing or reauthoring.\nconst sheet='+json.dumps(meta,separators=(',',':'))+';\nexport const gpuFixedWorldRegion={id:"gpuFixedWorld",spec:{atlas:sheet,sourceGeometry:sheet.sourceGeometry},fixedIds:new Set(sheet.fixedIds)};\n')
    verify();print('packed',len(bodies),'sources',w,h,p.stat().st_size,meta['sha256'])
if __name__=='__main__':pack()
