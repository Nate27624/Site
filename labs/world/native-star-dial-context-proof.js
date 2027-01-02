// Test-only independent literal original source painter against actual ordered dial sample.
import {paintStarDial} from "../../src/rooms/observatory/star-dial-motion.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
const VERT=`#version 300 es
precision highp float;uniform vec4 uRect;uniform vec2 uSize;out vec2 uv;void main(){int i=gl_VertexID;vec2 q=vec2(i==1||i==4||i==5?1.:0.,i==2||i==3||i==5?1.:0.);gl_Position=vec4((uRect.xy+q*uRect.zw)/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=q;}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;in vec2 uv;out vec4 color;void main(){color=texture(uTexture,uv);}`;
const need=(a,m)=>{if(!a)throw Error("Dial source proof: "+m);};
export function proveActualDial(gl,W,H,proj,t,before,observed,art){
 const cv=document.createElement("canvas");cv.width=238;cv.height=112;const g=cv.getContext("2d",{alpha:true,willReadFrequently:true,colorSpace:"srgb"});g.lineJoin=g.lineCap="round";paintStarDial(g,art,t);
 const p=createSceneProgram(gl,VERT,FRAG),vao=gl.createVertexArray(),fbo=gl.createFramebuffer(),target=gl.createTexture(),src=gl.createTexture();need(p&&vao&&fbo&&target&&src,"reference objects");
 const [sx,sy,ox,oy]=proj,box=[635*sx+ox,255*sy+oy,238*sx,112*sy];
 const l=Math.max(0,Math.floor(box[0])-1),top=Math.max(0,Math.floor(box[1])-1),r=Math.min(W,Math.ceil(box[0]+box[2])+1),bot=Math.min(H,Math.ceil(box[1]+box[3])+1);
 const keys=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS],saved=keys.map(k=>gl.getParameter(k));
 try{
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,target);gl.pixelStorei(keys[0],false);gl.pixelStorei(keys[1],false);for(const k of keys.slice(2))gl.pixelStorei(k,0);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,before);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0);need(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"reference framebuffer");gl.bindTexture(gl.TEXTURE_2D,src);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);gl.pixelStorei(keys[1],true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,cv);
 gl.viewport(0,0,W,H);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.disable(gl.DEPTH_TEST);gl.colorMask(true,true,true,true);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(p);gl.bindVertexArray(vao);gl.uniform1i(gl.getUniformLocation(p,"uTexture"),0);gl.uniform2f(gl.getUniformLocation(p,"uSize"),W,H);gl.uniform4f(gl.getUniformLocation(p,"uRect"),...box);gl.drawArrays(gl.TRIANGLES,0,6);
 const ref=new Uint8Array(before.length);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,ref);need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"independent actual source raw");
 let changed=0,outside=0,peak=0,total=0,count=0,hist=new Uint32Array(256);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=((H-1-y)*W+x)*4,inside=x>=l&&x<r&&y>=top&&y<bot;let d=0,v=0;for(let k=0;k<4;k++){const q=Math.abs(ref[i+k]-observed[i+k]);d=Math.max(d,q);v=Math.max(v,Math.abs(before[i+k]-observed[i+k]));if(inside){total+=q;count++;hist[q]++;}}if(!inside&&v)outside++;if(inside){peak=Math.max(peak,d);if(v)changed++;}}
 let p95=0,acc=0;for(;p95<256;p95++){acc+=hist[p95];if(acc>=.95*count)break;}const mean=total/count;return {t,rect:[l,top,r,bot],mean,p95,peak,outside,changed,pass:mean<=3&&p95<=12&&peak<=4&&outside===0&&changed>0};
 }finally{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fbo);gl.deleteTexture(target);gl.deleteTexture(src);gl.deleteVertexArray(vao);gl.deleteProgram(p);keys.forEach((k,i)=>gl.pixelStorei(k,saved[i]));}
}
