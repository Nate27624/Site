"""Prove small moving fish tiles preserve the original clipped koi painter."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1]);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
server=server_for(a.root.resolve());url=f'http://127.0.0.1:{server.server_port}/koi-tile-probe'
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch();page=browser.new_page();page.route(url,lambda r:r.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'));page.goto(url)
  data=page.evaluate('''async()=>{
   const {pondRoute,koiPose,paintKoi}=await import('/src/rooms/pond/koi-motion.js'),{createPondArt}=await import('/src/rooms/pond/pond-art.js');
   const prepared=new Image();prepared.src='/assets/layered/pond-startup-v1.webp';await prepared.decode();
   const art=createPondArt({accents:new Image(),pool:document.createElement('img'),requestRepaint:()=>{}});
   const fish=[[340,82],[387,88]].map(([top,width])=>{const c=Object.assign(document.createElement('canvas'),{width,height:47});c.getContext('2d').drawImage(prepared,362,top,width,47,0,0,width,47);return c});
   const width=470,height=130,origin=[75,665],tileWidth=100,tileHeight=72;
   const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
   function draw(g,p,x,y){g.save();g.translate(-x,-y);g.clip(art.waterShape);g.clip(art.pondWaterGap,'evenodd');paintKoi(g,fish[p.index],p);g.restore();}
   const samples=[];
   for(let n=0;n<64;n++){
    const t=n*.71;
    const poses=[0,1].map(i=>koiPose(t,i,pondRoute(t,i),n%3===0?1.55:4.1));
    if(n>=48){const corners=[[90,686],[242,675],[391,670],[507,697],[516,730],[477,756],[414,767],[292,763]];
     const [x,y]=corners[(n-48)%corners.length];poses[1]=koiPose(t,1,{x,y,angle:n*.73,bite:t-.03},4.1);}
    const native=canvas(width,height),tiled=canvas(width,height),gn=native.getContext('2d'),gt=tiled.getContext('2d');
    for(const pose of poses){
     draw(gn,pose,...origin);
     const tile=canvas(tileWidth,tileHeight),left=Math.floor(pose.x)-tileWidth/2,top=Math.floor(pose.y)-tileHeight/2;
     draw(tile.getContext('2d'),pose,left,top);
     gt.drawImage(tile,left-origin[0],top-origin[1]);
    }
    const a=gn.getImageData(0,0,width,height).data,b=gt.getImageData(0,0,width,height).data;
    let mean=0,over10=0,alphaLoss=0,max=0;
    for(let i=0;i<a.length;i+=4){
     let d=Math.abs(a[i+3]-b[i+3]);alphaLoss+=Math.max(0,a[i+3]-b[i+3]);
     for(let k=0;k<3;k++){const x=Math.abs(a[i+k]*a[i+3]/255-b[i+k]*b[i+3]/255);mean+=x;d=Math.max(d,x)}
     max=Math.max(max,d);if(d>10)over10++;
    }
    samples.push({time:t,mean:mean/(width*height*3),fractionAbove10:over10/(width*height),alphaLoss,max});
   }return {tileWidth,tileHeight,sourcePixels:width*height,twoTilePixels:tileWidth*tileHeight*2,samples};
  }''');browser.close()
finally:
 server.shutdown();server.server_close()
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(data,indent=2)+'\n')
print('Koi tile proof',len(data['samples']),'poses, max mean',max(r['mean'] for r in data['samples']),'max >10 fraction',max(r['fractionAbove10'] for r in data['samples']), 'tile pixels',data['twoTilePixels'],flush=True)
assert max(r['mean'] for r in data['samples'])<.05 and max(r['fractionAbove10'] for r in data['samples'])<.0025,data
