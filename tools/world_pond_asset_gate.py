"""Authoring-only exact browser crop repair. No runtime readback."""
from argparse import ArgumentParser
import base64, hashlib, json, shutil, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for

parser=ArgumentParser()
parser.add_argument('exports',type=Path)
parser.add_argument('--report',type=Path,required=True)
args=parser.parse_args()
with tempfile.TemporaryDirectory(prefix='pond-asset-gate-') as d:
    root=Path(d)
    shutil.copy2('assets/layered/pond-startup-v1.webp',root/'native.webp')
    for name in ('pond.json','orange.png','blue.png','lilies.png','water-hit.bin'):
        shutil.copy2(args.exports/name,root/name)
    (root/'index.html').write_text('<!doctype html><title>Pond authoring verification</title>')
    server=server_for(root)
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(channel='chrome')
            page=b.new_page()
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            report=page.evaluate("""async()=>{
 const manifest=await (await fetch('pond.json')).json();
 const image=async name=>{const i=new Image();i.src=name;await i.decode();return i};
 const crop=(img,rect)=>{const [x,y,w,h]=rect,c=document.createElement('canvas');
  c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(img,x,y,w,h,0,0,w,h);return c;};
 const pixels=(img,rect)=>{const c=crop(img,rect);return c.getContext('2d').getImageData(0,0,c.width,c.height).data;};
 const src=await image('native.webp'),result={images:{},mask:{},exports:{}};
 for(const [name,{sourceRect,size}] of Object.entries(manifest.images)){
  const [x,y,r,b]=sourceRect,w=r-x,h=b-y;
  const a=pixels(src,[x,y,w,h]),v=pixels(await image(name+'.png'),[0,0,...size]);
  const dataURL=crop(src,[x,y,w,h]).toDataURL('image/png');
  const native=await image(dataURL), corrected=pixels(native,[0,0,w,h]);
  function compare(c){
   let peak=0,changed=0,premultipliedPeak=0;
   for(let i=0;i<a.length;i+=4){
    let d=0;for(let j=0;j<4;j++)d=Math.max(d,Math.abs(a[i+j]-c[i+j]));
    peak=Math.max(peak,d);if(d)changed++;
    for(let j=0;j<3;j++)premultipliedPeak=Math.max(premultipliedPeak,Math.abs(Math.round(a[i+j]*a[i+3]/255)-Math.round(c[i+j]*c[i+3]/255)));
   }
   return {peak,changed,premultipliedPeak,pixels:w*h};
  }
  result.images[name]={originalExport:compare(v),browserExport:compare(corrected)};
  result.exports[name]=dataURL.split(',')[1];
 }
 const [x,y,w,h]=manifest.mask.bankBox,a=pixels(src,[x,y,w,h]);
 const m=new Uint8Array(await (await fetch('water-hit.bin')).arrayBuffer());
 let changed=0,opened=0,closed=0;
 for(let p=0;p<m.length;p++){
  const i=p*4,k=+(a[i+3]>190&&a[i+2]>a[i]+15&&a[i+1]>a[i]+7);
  if(m[p]!==k){changed++;if(m[p])opened++;else closed++;}
 }
 result.mask={changed,opened,closed,pixels:w*h,sizeOk:m.length===w*h};
 return result;
 }""")
            report['browser']=b.version
            b.close()
    finally:
        server.shutdown();server.server_close()
exports=report.pop('exports')
args.report.write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
assert report['mask']['sizeOk'] and report['mask']['changed']==0,report['mask']
assert all(v['browserExport']['peak']==0 for v in report['images'].values()),report['images']
out=args.exports.parent/'browser-native-pond'
out.mkdir(exist_ok=False)
manifest=json.loads((args.exports/'pond.json').read_text())
for name,payload in exports.items():
    data=base64.b64decode(payload)
    (out/(name+'.png')).write_bytes(data)
    manifest['images'][name]['sha256']=hashlib.sha256(data).hexdigest()
shutil.copy2(args.exports/'water-hit.bin',out/'water-hit.bin')
(out/'pond.json').write_text(json.dumps(manifest,indent=2)+'\n')
