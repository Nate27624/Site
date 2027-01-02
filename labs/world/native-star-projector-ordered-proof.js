// Independent literal original full projector source oracle, only in test stage.
// Unlike a final-scene Canvas overlay, this draws at the actual authored
// painter command boundary before later house, rail, avatar and UI elements.
import {paintProjectorBase,paintProjectorGlass,PROJECTOR_BASE_SIZE,PROJECTOR_GLASS_SIZE,PROJECTOR_BASE_BOX,PROJECTOR_GLASS_BOX} from "../../src/rooms/observatory/projector-motion.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
const VERT=`#version 300 es
precision highp float;uniform vec4 uRect;uniform vec2 uSize;out vec2 uv;void main(){int i=gl_VertexID;vec2 q=vec2(i==1||i==4||i==5?1.:0.,i==2||i==3||i==5?1.:0.);gl_Position=vec4((uRect.xy+q*uRect.zw)/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=q;}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;in vec2 uv;out vec4 color;void main(){color=texture(uTexture,uv);}`;
export function drawOriginalProjectorPlane(gl,c,projection,W,H,chart){
 const base=c.key==="star-projector",size=base?PROJECTOR_BASE_SIZE:PROJECTOR_GLASS_SIZE,box=base?PROJECTOR_BASE_BOX:PROJECTOR_GLASS_BOX,source=new OffscreenCanvas(...size),g=source.getContext("2d");
 if(base)paintProjectorBase(g,c.state.alpha,[0,0]);else paintProjectorGlass(g,chart,c.state.pose.t,c.state.pose.age,[0,0]);
 const p=createSceneProgram(gl,VERT,FRAG),vao=gl.createVertexArray(),tex=gl.createTexture(),[sx,sy,ox,oy]=projection,[x,y,w,h]=box;
 if(!p||!vao||!tex)throw Error("Independent projector original plane reference");
 const keys=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS],saved=keys.map(k=>gl.getParameter(k));
 try{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);gl.pixelStorei(keys[0],false);gl.pixelStorei(keys[1],true);for(const k of keys.slice(2))gl.pixelStorei(k,0);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,source);
 gl.useProgram(p);gl.bindVertexArray(vao);gl.uniform1i(gl.getUniformLocation(p,"uTexture"),0);gl.uniform2f(gl.getUniformLocation(p,"uSize"),W,H);gl.uniform4f(gl.getUniformLocation(p,"uRect"),ox+x*sx,oy+y*sy,w*sx,h*sy);gl.drawArrays(gl.TRIANGLES,0,6);
 if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error("Independent original projector plane draw");
 }finally{gl.deleteTexture(tex);gl.deleteVertexArray(vao);gl.deleteProgram(p);keys.forEach((k,i)=>gl.pixelStorei(k,saved[i]));}
}
