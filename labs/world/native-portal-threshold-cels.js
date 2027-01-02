// Original 30Hz portal reflection cels, captured from the complete original
// house-3 DOM painter group. Only active frames replace the two bounded
// source rectangles; the canonical immutable idle plate is never mutated.
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
const F=Object.freeze,need=(x,m)=>{if(!x)throw Error("Portal threshold cels HOLD: "+m);};
export const THRESHOLD_CEL_ASSETS=F([
 F({name:"threshold-pulse-0.webp",sha256:"f5bbfb1242a9f82a4f80d39c3aeb2095991edd6dd4af8c209060baac335b7b12",bytes:31298,dimensions:F([256,155]),rect:F([377,277,409,308]),size:F([32,31])}),
 F({name:"threshold-pulse-1.webp",sha256:"ae2e95e9b203f4a32581ac8c59ee997b484cbf27703737e5fd5291e39023fae1",bytes:521832,dimensions:F([1264,420]),rect:F([400,321,558,405]),size:F([158,84])})
]);
export const HOUSE3_BOX=F([258/1.5-28,205/1.5-53,956/1.5,650/1.5]);
const PAD=8,eq=(a,b)=>a.every((x,i)=>x===b[i]);
const sourceBox=([l,t,r,b])=>[HOUSE3_BOX[0]+l/1.5,HOUSE3_BOX[1]+t/1.5,(r-l)/1.5,(b-t)/1.5];
const project=(box,[sx,sy,ox,oy])=>[ox+box[0]*sx,oy+box[1]*sy,box[2]*sx,box[3]*sy];
const intersect=([a,b,c,d],[x,y,r,t])=>{const q=[Math.max(a,x),Math.max(b,y),Math.min(c,r),Math.min(d,t)];return q[0]<q[2]&&q[1]<q[3]?q:null;};
export function thresholdCelIndex(age){need(Number.isFinite(age),"finite age");if(age<=0||age>=2.4)return 0;return Math.min(36,Math.max(0,Math.round(Math.min(age,2.4-age)*30)));}
export function splitThresholdScissors(rect,holes){
 let out=[rect];for(const hole of holes)out=out.flatMap(r=>{const q=intersect(r,hole);if(!q)return [r];const [l,t,a,b]=r,[x,y,z,v]=q;return [[l,t,a,y],[l,v,a,b],[l,y,x,v],[z,y,a,v]].filter(s=>s[0]<s[2]&&s[1]<s[3]);});return out;
}
const VERT=`#version 300 es
precision highp float;uniform vec4 uRect,uUv;uniform vec2 uSize;out vec2 uv;
void main(){int i=gl_VertexID;vec2 p=vec2(i==1||i==4||i==5?1.:0.,i==2||i==3||i==5?1.:0.);uv=uUv.xy+p*uUv.zw;gl_Position=vec4((uRect.xy+p*uRect.zw)/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;in vec2 uv;out vec4 color;void main(){color=texture(uTexture,uv);}`;
export function createThresholdCelOwner(gl,images,original,{hidden=()=>false}={}){
 let program=null,vao=null,rows=[],closed=false,prepared=null,uploads=0,projectedUploads=0,projectedPixels=0,maxProjectedPixels=0,samples=0;
 const loc={};
 function texture(){const t=gl.createTexture();need(t,"texture allocation");gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);return t;}
 function upload(tex,image){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);const a=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL),b=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);try{gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,image);}finally{gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,a);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,b);}}
 function park(){prepared=null;for(const r of rows){if(r.projected){gl.deleteTexture(r.projected);r.projected=null;}r.key=null;r.scratch.width=r.scratch.height=1;}}
 function dispose(){if(closed)return;closed=true;park();for(const r of rows){if(r.sheet)gl.deleteTexture(r.sheet);r.base.width=r.base.height=r.local.width=r.local.height=1;}if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);rows=[];}
 try{
  need(!hidden()&&original?.width===956&&original?.height===650&&Array.isArray(images)&&images.length===2,"exact original plate and two verified source sheets");
  program=createSceneProgram(gl,VERT,FRAG);vao=gl.createVertexArray();need(program&&vao,"cel program");for(const k of ["uRect","uUv","uSize","uTexture"]){loc[k]=gl.getUniformLocation(program,k);need(loc[k]!==null,"source ABI");}
  for(let i=0;i<2;i++){
   const meta=THRESHOLD_CEL_ASSETS[i],image=images[i];need(eq(meta.dimensions,[image?.width,image?.height]),"verified cel dimensions");
   const [w,h]=meta.size,[x,y]=meta.rect,base=new OffscreenCanvas(w+2*PAD,h+2*PAD),local=new OffscreenCanvas(w+2*PAD,h+2*PAD),scratch=new OffscreenCanvas(1,1),r={meta,image,base,local,scratch,sheet:null,projected:null,key:null};
   rows.push(r);base.getContext("2d",{alpha:true}).drawImage(original,x-PAD,y-PAD,w+2*PAD,h+2*PAD,0,0,w+2*PAD,h+2*PAD);
   r.sheet=texture();upload(r.sheet,image);uploads++;
  }
  need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"verified immutable sheet uploads");
 }catch(e){dispose();throw e;}
 function prepare(age,projection,width,height,mode){
  need(!closed&&!hidden()&&["linear","projected"].includes(mode)&&projection?.length===4&&projection.every(Number.isFinite)&&projection[0]>0&&projection[1]>0&&width>0&&height>0,"current view");
  const index=thresholdCelIndex(age);if(!index){park();return null;}
  const pieces=[];
  for(const r of rows){
   const {meta}=r,[w,h]=meta.size,[x,y,right,bottom]=meta.rect,[sw,sh]=meta.dimensions,[sx,sy,ox,oy]=projection,world=sourceBox(meta.rect),box=project(world,projection),cellX=index%8*w,cellY=Math.floor(index/8)*h;
   // Direct GPU sampling clips inside the unchanged one-pixel source guard;
   // projected cache uses a padded source-local Canvas resample only when
   // its discrete cel or view changes. The existing frozen house3 draw is
   // preserved outside both exact disjoint backing rectangles.
   const l=mode==="linear"?Math.ceil(box[0]+sx/1.5-.5):Math.floor(box[0])-1,t=mode==="linear"?Math.ceil(box[1]+sy/1.5-.5):Math.floor(box[1])-1;
   const b=mode==="linear"?Math.ceil(box[1]+box[3]-sy/1.5-.5):Math.ceil(box[1]+box[3])+1,rp=mode==="linear"?Math.ceil(box[0]+box[2]-sx/1.5-.5):Math.ceil(box[0]+box[2])+1;
   const clip=intersect([l,t,rp,b],[0,0,width,height]);if(!clip)continue;
   let tex=r.sheet,uv=[cellX/sw,cellY/sh,w/sw,h/sh],dest=box;
   if(mode==="projected"){
    const key=JSON.stringify([index,projection,width,height,clip]);
    if(r.key!==key){
     const g=r.local.getContext("2d",{alpha:true});g.resetTransform();g.clearRect(0,0,r.local.width,r.local.height);g.drawImage(r.base,0,0);g.clearRect(PAD,PAD,w,h);g.drawImage(r.image,cellX,cellY,w,h,PAD,PAD,w,h);
     const cw=clip[2]-clip[0],ch=clip[3]-clip[1];need(cw*ch<=32768,"bounded minified source cel");
     if(r.scratch.width!==cw)r.scratch.width=cw;if(r.scratch.height!==ch)r.scratch.height=ch;
     const c=r.scratch.getContext("2d",{alpha:true});c.resetTransform();c.clearRect(0,0,cw,ch);c.setTransform(sx,0,0,sy,ox-clip[0],oy-clip[1]);c.drawImage(r.local,...sourceBox([x-PAD,y-PAD,right+PAD,bottom+PAD]));r.projected??=texture();upload(r.projected,r.scratch);
     need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"bounded projected cel upload");r.key=key;projectedUploads++;projectedPixels+=cw*ch;maxProjectedPixels=Math.max(maxProjectedPixels,cw*ch);
    }
    tex=r.projected;uv=[0,0,1,1];dest=[clip[0],clip[1],clip[2]-clip[0],clip[3]-clip[1]];
   }
   pieces.push({clip,tex,uv,dest});
  }
  need(pieces.length===2&&!intersect(pieces[0].clip,pieces[1].clip),"two disjoint original aperture regions");
  prepared={index,pieces,projection:[...projection],width,height,mode};return prepared;
 }
 function sample(receipt){
  need(!closed&&!hidden()&&receipt===prepared&&prepared.index>0,"current prepared original threshold");gl.useProgram(program);gl.bindVertexArray(vao);gl.uniform1i(loc.uTexture,0);gl.uniform2f(loc.uSize,receipt.width,receipt.height);
  for(const p of receipt.pieces){const [l,t,r,b]=p.clip;gl.enable(gl.SCISSOR_TEST);gl.scissor(l,receipt.height-b,r-l,b-t);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,p.tex);gl.uniform4f(loc.uRect,...p.dest);gl.uniform4f(loc.uUv,...p.uv);gl.drawArrays(gl.TRIANGLES,0,6);samples++;}
  gl.disable(gl.SCISSOR_TEST);need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"ordered threshold sample");return receipt.pieces.length;
 }
 return F({prepare,sample,park,dispose,snapshot:()=>F({uploads,projectedUploads,projectedPixels,maxProjectedPixels,samples,active:!!prepared,sheetPixels:closed?0:THRESHOLD_CEL_ASSETS.reduce((n,a)=>n+a.dimensions[0]*a.dimensions[1],0),residentProjected:rows.filter(r=>r.projected).length,closed})});
}
