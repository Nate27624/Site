// Held packed backend RAW source-transfer probe: no drawable backend,
// shader, geometry, framebuffer, context acquisition, or production route.
// Actual GL execution is intentionally excluded; fakeGL source qualification.
import {PACKED_SKY_RAW} from "./native-packed-sky-raw-source.js";
import {planHeldPackedSkyRoot,validateHeldPackedSkyRoot} from "./native-packed-yuv-sky-probe.js";
const F=Object.freeze,need=(ok,s)=>{if(!ok)throw Error("Held packed RAW writer: "+s);};
const eq=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const PIXEL_STORE=["UNPACK_ALIGNMENT","UNPACK_ROW_LENGTH","UNPACK_IMAGE_HEIGHT","UNPACK_SKIP_PIXELS","UNPACK_SKIP_ROWS","UNPACK_SKIP_IMAGES","UNPACK_FLIP_Y_WEBGL","UNPACK_PREMULTIPLY_ALPHA_WEBGL","UNPACK_COLORSPACE_CONVERSION_WEBGL"];
const owners=new WeakSet();
export function createHeldPackedSkyBootWriter({gl,atlas,view,commands,hidden}){
 need(gl&&typeof hidden==="function"&&!(typeof WebGL2RenderingContext==="function"&&gl instanceof WebGL2RenderingContext)&&!(typeof WebGLRenderingContext==="function"&&gl instanceof WebGLRenderingContext),"source fakeGL only, real contexts held");
 need(atlas?.locations.size===55&&atlas.pages.length===2&&atlas.pixels===17777160&&eq(atlas.pages.map(p=>p.width),[3695,1910])&&eq(atlas.pages.map(p=>p.height),[3340,2846]),"fixed immutable catalog");
 for(const key of [...PIXEL_STORE,"ACTIVE_TEXTURE","TEXTURE_BINDING_2D","PIXEL_UNPACK_BUFFER_BINDING","PIXEL_UNPACK_BUFFER","TEXTURE0","TEXTURE_2D","RGBA8","RGBA","UNSIGNED_BYTE","BROWSER_DEFAULT_WEBGL","NONE","NO_ERROR","TEXTURE_MIN_FILTER","TEXTURE_MAG_FILTER","LINEAR","TEXTURE_WRAP_S","TEXTURE_WRAP_T","CLAMP_TO_EDGE"])need(Number.isInteger(gl[key]),"missing explicit GL state "+key);
 const shaderPlan=planHeldPackedSkyRoot({commands,view,atlas});
 let used=false;
 function transfer({writes,consumeRawSky,assertActive,logicalCount,physicalCount}){
  need(!used&&owners.has(port)&&logicalCount===55&&physicalCount===writes.length&&typeof consumeRawSky==="function"&&typeof assertActive==="function","wrong/reused private source owner transfer");used=true;
  const typed=writes.filter(r=>r.rawSky);need(typed.length===1&&typed[0].id==="sky"&&eq(typed[0].rect,[2054,721,1344,756])&&typed[0].page===0&&!Object.hasOwn(typed[0],"image")&&typed[0].rawSky.bytes===PACKED_SKY_RAW.rawBytes&&typed[0].rawSky.sha256===PACKED_SKY_RAW.rawSHA256,"exact single typed row");
  need(new Set(writes.map(r=>r.id)).size===55&&writes.every(r=>{const l=atlas.locations.get(r.id);return l&&r.page===l.page&&r.rect[0]>=l.x&&r.rect[1]>=l.y&&r.rect[0]+r.rect[2]<=l.x+l.width&&r.rect[1]+r.rect[3]<=l.y+l.height;}),"foreign physical inventory");
  const tex=[],stats={sourceOnly:true,acceptedLogical:0,acceptedRows:0,attemptedRows:0,attemptedRawBytes:0,acceptedRawBytes:0,atlasPages:2,atlasPixels:17777160,draws:0,shaderExecutable:false,terminal:false};
  let saved=null,success=false,restoreError=null,error=null;
  const guard=()=>{assertActive();need(!hidden()&&!gl.isContextLost()&&gl.getError()===gl.NO_ERROR&&!gl.isContextLost()&&validateHeldPackedSkyRoot(shaderPlan,commands),"live source/GL guard");};
  const store=(raw)=>{for(const key of PIXEL_STORE){const v=key==="UNPACK_ALIGNMENT"?(raw?1:4):key==="UNPACK_PREMULTIPLY_ALPHA_WEBGL"?!raw:key==="UNPACK_COLORSPACE_CONVERSION_WEBGL"?(raw?gl.NONE:gl.BROWSER_DEFAULT_WEBGL):key==="UNPACK_FLIP_Y_WEBGL"?false:0;gl.pixelStorei(gl[key],v);}};
  try{
   guard();const active=gl.getParameter(gl.ACTIVE_TEXTURE),unpack=gl.getParameter(gl.PIXEL_UNPACK_BUFFER_BINDING),pixels=PIXEL_STORE.map(k=>[gl[k],gl.getParameter(gl[k])]);saved={active,unpack,pixels,binding0:null,bindingKnown:false};gl.activeTexture(gl.TEXTURE0);saved.binding0=gl.getParameter(gl.TEXTURE_BINDING_2D);saved.bindingKnown=true;gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null);store(false);
   for(const p of atlas.pages){guard();const t=gl.createTexture();need(t,"page allocation");tex.push(t);gl.bindTexture(gl.TEXTURE_2D,t);
    for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,p.width,p.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   }
   guard();for(const row of writes){guard();stats.attemptedRows++;gl.bindTexture(gl.TEXTURE_2D,tex[row.page]);
    if(row===typed[0]){
     store(true);need(consumeRawSky(raw=>{need(raw instanceof Uint8Array&&raw.byteLength===PACKED_SKY_RAW.rawBytes,"exact typed payload");stats.attemptedRawBytes=raw.byteLength;gl.texSubImage2D(gl.TEXTURE_2D,0,row.rect[0],row.rect[1],row.rect[2],row.rect[3],gl.RGBA,gl.UNSIGNED_BYTE,raw);return true;})===true,"RAW source rejected");store(false);
    }else{need(row.image,"missing DOM source");gl.texSubImage2D(gl.TEXTURE_2D,0,row.rect[0],row.rect[1],gl.RGBA,gl.UNSIGNED_BYTE,row.image);}
    guard();
   }
   success=true;
  }catch(e){error=e;}
  finally{
   // Pages are a held upload witness, never returned for an ordinary shader.
   for(const t of tex)try{gl.deleteTexture(t);}catch(e){restoreError??=e;}
   if(saved){
    // Independently attempt each restoration, including failure paths.
    for(const [k,v] of saved.pixels)try{gl.pixelStorei(k,v);}catch(e){restoreError??=e;}
    try{gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,saved.unpack);}catch(e){restoreError??=e;}
    if(saved.bindingKnown)try{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,saved.binding0);}catch(e){restoreError??=e;}
    try{gl.activeTexture(saved.active);}catch(e){restoreError??=e;}
   }
  }
  if(success&&!restoreError){try{guard();stats.acceptedLogical=logicalCount;stats.acceptedRows=physicalCount;stats.acceptedRawBytes=PACKED_SKY_RAW.rawBytes;}catch(e){error=e;success=false;}}
  if(!success||restoreError){stats.terminal=true;const e=Error("Held packed RAW transfer failed: "+String(error??restoreError));e.sourceTransfer=F({...stats});throw e;}
  return F({...stats,shaderPlan,normalRouteHeld:true});
 }
 const port=F({transfer});owners.add(port);return port;
}
