"""Diagnose the standalone WebGL lounge occlusion test on unchanged art."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright

def probe(browser,root):
    page=browser.new_page(viewport={'width':1200,'height':800},reduced_motion='reduce')
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto((root/'lounge-lab/index.html').as_uri())
    page.wait_for_function("window.roomLab && roomLab.vertexCount > 1000")
    result=page.evaluate("""()=>{
       const lab=roomLab,gl=lab.gl;
       const rear=[4.9,2.7],front=[4,5.15];
       // Compute a conservative screen rectangle for the actual robot mesh,
       // including all body cylinders and its hat. Read only that footprint.
       function area([x,z]){
         const points=[];
         for(const dx of [-.28,.28])for(const y of [.04,.44])for(const dz of [-.28,.28]){
           const [sx,sy]=lab.projected(x+dx,y,z+dz);
           points.push([(sx+1)*gl.drawingBufferWidth/2,(sy+1)*gl.drawingBufferHeight/2]);
         }
         const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
         return [Math.floor(Math.min(...xs)),Math.floor(Math.min(...ys)),Math.ceil(Math.max(...xs)),Math.ceil(Math.max(...ys))];
       }
       function capture([x1,y1,x2,y2]){
         const w=x2-x1+1,h=y2-y1+1,bytes=new Uint8Array(w*h*4);
         gl.readPixels(x1,y1,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
         return bytes;
       }
       function pixel(pos,y){
         const [sx,sy]=lab.projected(pos[0],y,pos[1]),buf=new Uint8Array(4);
         gl.readPixels(Math.floor((sx+1)*gl.drawingBufferWidth/2),
           Math.floor((sy+1)*gl.drawingBufferHeight/2),1,1,gl.RGBA,gl.UNSIGNED_BYTE,buf);
         return [...buf];
       }
       function compare(pos){
         const box=area(pos);lab.position(1,2);
         const before=capture(box),centerBefore=pixel(pos,.30);
         lab.position(...pos);const after=capture(box),centerAfter=pixel(pos,.30);
         let altered=0;for(let i=0;i<before.length;i+=4)
          if(before[i]!==after[i]||before[i+1]!==after[i+1]||before[i+2]!==after[i+2]||before[i+3]!==after[i+3])altered++;
         return {box,pixels:before.length/4,altered,centerBefore,centerAfter};
       }
       return {rear:compare(rear),front:compare(front),depthBits:gl.getParameter(gl.DEPTH_BITS),glError:gl.getError()};
    }""")
    page.close()
    return {'result':result,'errors':errors}

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--before',required=True,type=Path)
    parser.add_argument('--after',required=True,type=Path)
    parser.add_argument('--output',required=True,type=Path)
    args=parser.parse_args()
    with sync_playwright() as p:
        browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        report={'baseline':probe(browser,args.before.resolve()),'candidate':probe(browser,args.after.resolve())}
        browser.close()
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))
