"""Reproduce the extra fixed sheets from the captured original source PNGs.
Pass the hosted CI capture ZIP (results.json and exact RGBA source pixels)."""
from pathlib import Path
from PIL import Image
from io import BytesIO
from zipfile import ZipFile
import argparse,hashlib,json
ROOT=Path(__file__).resolve().parents[1]
FOLDER=ROOT/'assets/layered/static-body-atlas'
SOURCES={
 'loungeCabinet':('src/rooms/lounge/media.js',['lounge-media-bay','lounge-wii-console','lounge-snes-console']),
 'pondSoil':('src/rooms/pond/shore.js',['pond-bank-weathering','cherry-soil']),
 'mailBase':('src/rooms/mailbox/mailbox.js',['mail-post','mail-garden'])
}
def sha(b):return hashlib.sha256(b).hexdigest()
def pack(archive):
 with ZipFile(archive) as z:
  results=json.loads(z.read('probe/results.json'))
  rows=[{r['id']:r for r in s['sourceGeometry']} for s in results['samples']]
  assert len(rows)==2 and rows[0]==rows[1]
  assert all(s['exactComparisons']==21 and s['trustedWii'] and s['trustedPond'] and s['trustedMailbox'] for s in results['samples'])
  images={i:Image.open(BytesIO(z.read('probe/'+i+'.png'))).convert('RGBA') for _,ids in SOURCES.values() for i in ids}
  for i,im in images.items():assert sha(im.tobytes())==rows[0][i]['rgbaSHA256']
  # One small image of the three independent fixed painter runs, with
  # transparent one-pixel gutters and unchanged decoded source RGBA bytes.
  width=512;x=y=1;h=0;tiles={}
  for i,im in images.items():
   if x+im.width+1>width:x=1;y+=h+2;h=0
   tiles[i]=[x,y,im.width,im.height];x+=im.width+2;h=max(h,im.height)
  sheet=Image.new('RGBA',(width,y+h+1))
  for i,im in images.items():sheet.paste(im,tuple(tiles[i][:2]))
  media=FOLDER/'extra-fixed.webp';sheet.save(media,format='WEBP',lossless=True,quality=100,method=6,exact=True)
  decoded=Image.open(media).convert('RGBA')
  groups=[]
  for name,(path,ids) in SOURCES.items():
   bodies=[];geometry=[];hashes={}
   for i in ids:
    x,y,w,h=tiles[i];assert decoded.crop((x,y,x+w,y+h)).tobytes()==images[i].tobytes()
    r=rows[0][i];bodies.append({'id':i,'rect':tiles[i]});geometry.append({k:r[k] for k in ['id','box','z','width','height']});hashes[i]=r['rgbaSHA256']
   groups.append({'id':name,'authoring':path,'sourceSHA':sha((ROOT/path).read_bytes()),'bodies':bodies,'sourceGeometry':geometry,'hashes':hashes,'fixedIds':ids})
  spec={'url':'layered/static-body-atlas/extra-fixed.webp','size':list(decoded.size),'bytes':media.stat().st_size,'sha256':sha(media.read_bytes()),'captureRevision':results['artifact']['revision'],'groups':groups}
  (FOLDER/'extra-fixed.json').write_text(json.dumps(spec,indent=2)+'\n')
  (ROOT/'src/engine/render/extra-fixed-body-regions.js').write_text('// Generated from original registered source pixels verified in two actual browser shapes.\nconst sheet='+json.dumps(spec,separators=(',',':'))+''';
export const extraFixedBodyRegions=sheet.groups.map(group=>({
 id:group.id,
 spec:{atlas:{url:sheet.url,size:sheet.size,sha256:sheet.sha256,bodies:group.bodies},sourceGeometry:group.sourceGeometry,bodies:[],fronts:[]},
 fixedIds:new Set(group.fixedIds),controllerFor:()=>null,regionsFor:(id,density,w,h)=>[[0,0,w,h]]
}));
''')
  print('Exact additional fixed sheet',spec['size'],spec['bytes'],'bytes')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('archive',type=Path);pack(p.parse_args().archive)
