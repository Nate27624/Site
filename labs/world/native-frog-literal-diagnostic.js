// Isolated private correctness diagnostic. No world runtime, input route,
// deployed entry, hardware selection, animation scheduler or FPS measurement.
import {drawPondFrogFlight} from "../../src/rooms/pond/frog.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {paintInBox} from "./painter-slots.js";
import {createPondAnimals} from "./pond-animals.js";
import {compileFrogFlightSource,FROG_BOX} from "./native-frog-source.js";
import {createOrderedGpuBackend} from "./gpu-packed-backend.js";
import {createLibraryShapeGpuProgram} from "./gpu-library-provider.js";
import {measurePrivateBootView} from "./native-static-projected-boot.js";
const need=(v,s)=>{if(!v)throw Error(s);};
const bg=[16,24,41,255],rgba="rgba(16,24,41,1)",rockBox=[415,579,39.984375,36],eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const quad=([x,y,w,h])=>[x,y,x+w,y,x,y+h,x+w,y+h];
const sha=async b=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",b))].map(x=>x.toString(16).padStart(2,"0")).join("");
async function main(){
 const raw=await (await fetch("./art/frozen-c75/frog-rock.png")).arrayBuffer();need(await sha(raw)==="2fd628be08bd2128aa8f68fadc34a67a5de009c80d51c782b53661aa496fb2fc","frozen frog rock hash");
 const rock=await createImageBitmap(new Blob([raw],{type:"image/png"}),{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});need(rock.width===40&&rock.height===36,"original frog rock dimensions");
 const reports=[],renderers=new Set();
 try{
  for(const measurement of [{w:390,h:844,dpr:2},{w:1920,h:1080,dpr:1}]){
   const view=measurePrivateBootView(measurement).view,[sx,sy,ox,oy]=view.projection;
   // Integer ROI origin preserves exact global device-pixel phase and
   // measured projection; include rock and clip, plus disjoint pixel apron.
   const l=Math.floor(349*sx+ox)-4,t=Math.floor(526*sy+oy)-4,r=Math.ceil(459*sx+ox)+4,b=Math.ceil(615*sy+oy)+4,w=r-l,h=b-t,p=[sx,sy,ox-l,oy-t],rects=[[0,0,w,h]];
   const cv=()=>{const c=document.createElement("canvas");c.width=w;c.height=h;document.body.append(c);return c;};
   const ref=cv(),mask=cv(),gpuCanvas=cv(),g=ref.getContext("2d",{alpha:false,willReadFrequently:true}),mg=mask.getContext("2d",{alpha:true,willReadFrequently:true});
   need(g.lineCap==="butt"&&g.lineJoin==="miter"&&g.miterLimit===10&&g.globalAlpha===1&&g.globalCompositeOperation==="source-over","literal Canvas default style");
   let gl=null;
   const backend=createOrderedGpuBackend(gpuCanvas,{frogRock:rock},{frogRock:[40,36]},{maxCommands:64,maxPixels:100000,shapeFactory:createLibraryShapeGpuProgram,enableStencilScopes:true,batchedNativeStrokes:true,preflight(c){
    gl=c.getContext("webgl2",{alpha:false,premultipliedAlpha:true,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:false});
    need(gl,"actual WebGL2 unavailable");const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext?String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)):"";
    need(/swiftshader/i.test(renderer),"diagnostic requires explicitly identified SwiftShader: "+renderer);need(gl.getContextAttributes().stencil===true,"actual stencil unavailable");renderers.add(renderer);return {ok:true,gl,renderer};
   }});need(backend.ok,backend.reason);need(backend.capabilities.includes("native-ordered-compound-stencil")&&backend.capabilities.includes("native-linear-gradient-3-stop"),"existing shader/clip capabilities");
   const rockCmd={kind:"sprite",key:"frogRock",source:[0,0,40,36],quad:quad(rockBox),alpha:1};
   function pixels(){const raw=new Uint8Array(w*h*4),out=new Uint8Array(raw.length);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raw);need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"actual read/draw error");for(let y=0;y<h;y++)out.set(raw.subarray((h-y-1)*w*4,(h-y)*w*4),y*w*4);return out;}
   function literal(ctx,phase,withRock,transparent=false){
    ctx.setTransform(1,0,0,1,0,0);if(transparent)ctx.clearRect(0,0,w,h);else{ctx.fillStyle=rgba;ctx.fillRect(0,0,w,h);}
    ctx.setTransform(p[0],0,0,p[1],p[2],p[3]);if(withRock)ctx.drawImage(rock,...rockBox);
    if(phase!==null)paintInBox(ctx,FROG_BOX,110,85,()=>drawPondFrogFlight(ctx,phase,worldPaintHelpers(ctx)));
    return ctx.getImageData(0,0,w,h).data;
   }
   function rendered(phase,withRock){const commands=phase===null?[]:compileFrogFlightSource(phase).commands;need(backend.draw([...(withRock?[rockCmd]:[]),...commands],p,rects)===true,"actual isolated draw rejected");return pixels();}
   const [bx,by,bw,bh]=FROG_BOX,clip=[bx*sx+p[2],by*sy+p[3],(bx+bw)*sx+p[2],(by+bh)*sy+p[3]];
   const outside=(x,y)=>x+1<=clip[0]||y+1<=clip[1]||x>=clip[2]||y>=clip[3];
   function diff(a,c,baseA,baseC,alpha){
    let changed=0,opaque=0,nonopaque=0,noVector=0,max=0,outsideA=0,outsideC=0,first=null;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;let d=0,ar=0,cr=0;for(let k=0;k<4;k++){d=Math.max(d,Math.abs(a[i+k]-c[i+k]));ar=Math.max(ar,Math.abs(a[i+k]-baseA[i+k]));cr=Math.max(cr,Math.abs(c[i+k]-baseC[i+k]));}
     if(outside(x,y)){if(ar)outsideA++;if(cr)outsideC++;}if(!d)continue;changed++;max=Math.max(max,d);if(alpha[i+3]===255)opaque++;else if(alpha[i+3]===0)noVector++;else nonopaque++;if(!first)first={x:x+l,y:y+t,ref:[...a.slice(i,i+4)],gpu:[...c.slice(i,i+4)],referenceVectorAlpha:alpha[i+3]};
    }
    return {changed,opaque,nonopaque,noVector,max,outsideA,outsideC,first};
   }
   const timeStates=createPondAnimals();need(timeStates.jump(0,false),"original frog jump");
   const samples=[0,.06,.119999,.12,.120001,.27,.41,.699999,.7,.700001,.75,.804399,.804401,.92,1.1,1.279999,1.28];
   for(const withRock of [false,true]){
    const baseA=literal(g,null,withRock),baseC=rendered(null,withRock),zero=literal(mg,null,false,true),baseline=diff(baseA,baseC,baseA,baseC,zero),frames=[];
    // New original state per contextual arm, not a new production clock.
    const state=createPondAnimals();state.jump(0,false);
    for(const time of samples){const f=state.update(time).frog,phase=f.active?f.phase:null;
     const alpha=literal(mg,phase,false,true),a=literal(g,phase,withRock),c=rendered(phase,withRock);
     frames.push({time,phase,state:f.state,...diff(a,c,baseA,baseC,alpha)});
    }
    const still=createPondAnimals();still.jump(0,true);const f=still.update(0).frog;need(!f.active&&f.state==="water","literal reduced immediate disappearance");
    const a=literal(g,null,withRock),c=rendered(null,withRock);frames.push({reduced:true,phase:null,state:f.state,...diff(a,c,baseA,baseC,zero)});
    reports.push({measurement,viewProjection:view.projection,roi:[l,t,w,h],withOriginalRock:withRock,baseline,frames});
   }
   backend.dispose();ref.remove();mask.remove();gpuCanvas.remove();
  }
 }finally{rock.close();}
 const strict=reports.every(r=>!r.baseline.changed&&r.frames.every(f=>!f.changed&&!f.outsideA&&!f.outsideC));
 return {source:"literal frog flight/splash isolated",softwareOnly:true,renderers:[...renderers],physicalFPS:false,worldOrInteractionQualified:false,strict,reports};
}
try{window.frogDiagnostic={done:true,result:await main()};}catch(e){window.frogDiagnostic={done:true,error:String(e?.stack??e)};}
