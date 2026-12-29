"""Authoring-only browser check of raw exported pond assets.

The game never calls getImageData. This checks the browser's decode and
canvas premultiplication versus the native image crop/threshold once in CI.
"""
from argparse import ArgumentParser
import json, shutil, tempfile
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
 const pixels=(img,rect)=>{const [x,y,w,h]=rect,c=document.createElement('canvas');
  c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(img,x,y,w,h,0,0,w,h);return g.getImageData(0,0,w,h).data;};
 const src=await image('native.webp'),result={images:{},mask:{}};
 for(const [name,{sourceRect,size}] of Object.entries(manifest.images)){
  const [x,y,r,b]=sourceRect,w=r-x,h=b-y;
  const a=pixels(src,[x,y,w,h]),v=pixels(await image(name+'.png'),[0,0,...size]);
  let peak=0,changed=0;
  for(let i=0;i<a.length;i+=4){
   let d=0;for(let j=0;j<4;j++)d=Math.max(d,Math.abs(a[i+j]-v[i+j]));
   peak=Math.max(peak,d);if(d)changed++;
  }
  result.images[name]={peak,changed,pixels:w*h};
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
args.report.write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
assert report['mask']['sizeOk'] and report['mask']['changed']==0,report['mask']
assert all(v['peak']==0 for v in report['images'].values()),report['images']
