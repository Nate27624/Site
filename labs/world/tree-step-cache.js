import {viewportPlateBounds} from "./viewport-plate-cache.js";
// One reusable transparent texture at the exact backing-pixel projection.
// Repaint only when the native 15 Hz branch step changes; petals remain
// on the main canvas, and the global draw/depth order is unchanged.
export function createTreeStepCache({enabled=false,maxPixels=500000}={}){
  let scratch=null,g=null,bounds=null,priorStep=-1,paints=0,hits=0,failed=false;
  function reset(){scratch=null;g=null;bounds=null;priorStep=-1;failed=false;}
  function draw(ctx,rect,m,viewport,step,paint){
    if(!enabled||failed||typeof OffscreenCanvas!=="function")return false;
    try{
      if(!scratch){
        bounds=viewportPlateBounds(rect,m,viewport);
        const [,,w,h]=bounds;
        if(!w||!h||w*h>maxPixels){failed=true;return false;}
        scratch=new OffscreenCanvas(w,h);g=scratch.getContext("2d",{alpha:true});
        if(!g){reset();failed=true;return false;}
      }
      const [l,t,w,h]=bounds,[sx,sy,tx,ty]=m;
      if(step!==priorStep){
        g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);
        g.setTransform(sx,0,0,sy,tx-l,ty-t);paint(g);
        priorStep=step;paints++;
      }else hits++;
      ctx.setTransform(1,0,0,1,0,0);
      try{ctx.drawImage(scratch,l,t);}
      finally{ctx.setTransform(sx,0,0,sy,tx,ty);}
      return true;
    }catch{reset();failed=true;return false;}
  }
  return {draw,reset,snapshot:()=>({active:!!scratch,pixels:bounds?bounds[2]*bounds[3]:0,paints,hits,maxPixels})};
}
