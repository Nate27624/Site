// One isolated actual browser source-vs-native comparison. This module is
// reachable only from the localhost private test entry; no production loop.
import {drawExhaustCel} from "../../src/player/effects/trails.js";
import {EXHAUST_CEL_TABLE,exhaustCommands} from "./native-player-exhaust.js";
import {createLibraryShapeGpuProgram} from "./gpu-library-provider.js";
const check=(ok,s)=>{if(!ok)throw Error(s);};
export function exerciseOriginalExhaustPixels(){
 const reports=[];
 for(const scale of [1,2,.55]){
  const W=160,H=80,w=Math.ceil(W*scale),h=Math.ceil(H*scale),floor=[[[0,0],[W,0],[W,H],[0,H]]];
  const c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d",{alpha:false});
  g.fillStyle="#314253";g.fillRect(0,0,W,H);
  const particles=EXHAUST_CEL_TABLE.map((cel,i)=>({x:16+i*20,y:36,cel:i,kind:i<4?"flame":"smoke",scale:i%2+1,alpha:i<4?.92:.31}));
  particles.push({x:26,y:40,cel:1,kind:"flame",scale:2,alpha:.52},{x:26,y:42,cel:3,kind:"flame",scale:1,alpha:.85});
  for(const p of particles)drawExhaustCel(g,EXHAUST_CEL_TABLE[p.cel],p.x,p.y,p.scale,p.alpha);
  const src=document.createElement("canvas");src.width=w;src.height=h;const s=src.getContext("2d",{alpha:false});
  s.imageSmoothingEnabled=false;s.drawImage(c,0,0,w,h);
  const gpu=document.createElement("canvas");gpu.width=w;gpu.height=h;const gl=gpu.getContext("webgl2",{alpha:false,antialias:false,preserveDrawingBuffer:true});
  check(gl,"Actual native GL unavailable");const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
  check(/swiftshader/i.test(renderer),"Not private SwiftShader correctness");
  const program=createLibraryShapeGpuProgram(gl,120,{allowExhaust:true});
  try{
   gl.viewport(0,0,w,h);gl.clearColor(49/255,66/255,83/255,1);gl.clear(gl.COLOR_BUFFER_BIT);
   gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   const rows=exhaustCommands(particles,floor),bytes=program.upload(rows,[w/W,h/H,0,0],w,h);program.draw(0,rows.length);
   const glBytes=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,glBytes);check(gl.getError()===gl.NO_ERROR,"Actual exhaust GL error");
   const ref=s.getImageData(0,0,w,h).data;
   const sourceCells=g.getImageData(0,0,W,H).data,mismatches=[];let peak=0,alphaPeak=0,over1=0,over5=0,changed=0,outside=0;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4,j=((h-1-y)*w+x)*4,d=Math.max(...[0,1,2].map(k=>Math.abs(ref[i+k]-glBytes[j+k])));
    peak=Math.max(peak,d);alphaPeak=Math.max(alphaPeak,Math.abs(ref[i+3]-glBytes[j+3]));if(d>1)over1++;if(d>5)over5++;
    if(ref[i]!==49||ref[i+1]!==66||ref[i+2]!==83)changed++;
    const worldX=(x+.5)*W/w,worldY=(y+.5)*H/h;
    if(d>1&&mismatches.length<24){const get=(a,b)=>Array.from(sourceCells.slice((b*W+a)*4,(b*W+a)*4+3));mismatches.push({x,y,worldX,worldY,actual:Array.from(glBytes.slice(j,j+3)),expected:Array.from(ref.slice(i,i+3)),upper:get(Math.floor(worldX+1e-6),Math.floor(worldY+1e-6)),lower:get(Math.floor(worldX-1e-6),Math.floor(worldY-1e-6))});}
    if(d&&rows.every(r=>worldX<r.rect[0]-1||worldY<r.rect[1]-1||worldX>r.rect[0]+r.rect[2]+1||worldY>r.rect[1]+r.rect[3]+1))outside++;
   }
   reports.push({scale,renderer,w,h,instances:rows.length,bytes,peak,alphaPeak,over1,over5,changed,outside,mismatches,strict:peak<=1&&alphaPeak===0&&outside===0,sourcePNG:src.toDataURL("image/png"),gpuPNG:gpu.toDataURL("image/png")});
  }finally{program.dispose();gl.getExtension("WEBGL_lose_context")?.loseContext();}
 }
 return reports;
}
