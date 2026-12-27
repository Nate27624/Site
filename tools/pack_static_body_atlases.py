"""Pack the existing lossless room atlases into a single unchanged RGBA sheet."""
import hashlib,json
from pathlib import Path
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
FOLDER=ROOT/'assets/layered/static-body-atlas'
ROOMS=('library','greenhouse','study','terrace','workshop')
def sha(b):return hashlib.sha256(b).hexdigest()
def pack():
 rooms={};images=[];y=0
 for room in ROOMS:
  p=FOLDER/f'{room}.webp';spec=json.loads((FOLDER/f'{room}.json').read_text())
  assert sha(p.read_bytes())==spec['sha256']
  im=Image.open(p).convert('RGBA');rooms[room]={'offset':[0,y],'size':list(im.size),'sourceSHA256':spec['sha256'],'rgbaSHA256':sha(im.tobytes())}
  images.append((im,y));y+=im.height+1
 width=max(im.width for im,_ in images);world=Image.new('RGBA',(width,y-1))
 for im,offset in images:world.paste(im,(0,offset))
 media=FOLDER/'world.webp';world.save(media,format='WEBP',lossless=True,quality=100,method=6,exact=True)
 spec={'url':'layered/static-body-atlas/world.webp','size':list(world.size),'sha256':sha(media.read_bytes()),'bytes':media.stat().st_size,'rooms':rooms}
 decoded=Image.open(media).convert('RGBA')
 for room,r in rooms.items():
  x,y=r['offset'];w,h=r['size'];assert sha(decoded.crop((x,y,x+w,y+h)).tobytes())==r['rgbaSHA256'],room
 (FOLDER/'world.json').write_text(json.dumps(spec,indent=2)+'\n')
 path=ROOT/'src/engine/render/shared-world-body-pack.js'
 path.write_text('''// Generated manifest for one lossless sheet; per-room fallback is retained.
import {assetUrl} from '../../app/asset-url.js';
const pack='''+json.dumps(spec,separators=(',',':'))+''';
let shared=null;
function image(){
 if(!shared)shared=(async()=>{const im=new Image();im.src=assetUrl(pack.url);await im.decode();if(im.naturalWidth!==pack.size[0]||im.naturalHeight!==pack.size[1])throw Error('World body pack dimensions');return im;})();
 return shared;
}
export async function loadWorldBodySlices(atlas){
 const room=atlas.url.split('/').at(-1).replace(/\\.webp$/,'');
 const entry=pack.rooms[room];
 if(!entry||entry.sourceSHA256!==atlas.sha256||entry.size.some((v,i)=>v!==atlas.size[i]))throw Error('Unregistered world body pack source '+room);
 const im=await image(),[ox,oy]=entry.offset,slices=new Map();
 const results=await Promise.allSettled(atlas.bodies.map(async item=>{
  const [x,y,w,h]=item.rect;const bitmap=await globalThis.createImageBitmap(im,ox+x,oy+y,w,h);slices.set(item.id,bitmap);
 }));
 const rejected=results.find(r=>r.status==='rejected');if(rejected){for(const b of slices.values())b.close();throw rejected.reason;}
 return slices;
}
''')
 print('Exact single world sheet:',spec['size'],spec['bytes'],'bytes vs',sum((FOLDER/f'{r}.webp').stat().st_size for r in ROOMS))
if __name__=='__main__':pack()
