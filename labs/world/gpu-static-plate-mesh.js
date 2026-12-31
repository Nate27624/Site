// Immutable sparse original static plates, prebuilt lossless atlas+VBO.
// Source world positions and atlas UVs are offline floats; only projection
// uniform changes per frame. No Canvas, per-frame atlas/geometry upload,
// texture readback, or extra surface. Explicit backend capability required.
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
export const STATIC_PLATE_CAPABILITY="static-plate-mesh";
const SOURCE="c75cf3221d10c9365889d8c5d1638bd71c513ec4";
const MAP_SHA="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0";
const PINS=Object.freeze({"base-0":"175653637141293cbd594b7236ef267de7fea0119053b67f222f82c6eb08aaf1","pond-0":"a3ed2bce1a9f88876223cf6c95c4ebf17c9c366a21121aedd97607c1e764d364","pond-1":"de6b19e1c61a4b9e6d6491a155677f6586d7222b3b67249213c11e9b1a38d74d","house-3":"86e9c2f7e845f7bc9c631dcdca47fa2d7f78b7e475ce9dedd2b28f8f681033b7","sofa-0":"b66004a172ef105c6df14874469a8a8e9a4404a628acdc73ff83fdb6cc7cba6a","rails-0":"b62d619fc3b5e0912131728b8fe89404e926d4fb8becb3ce6ed7f4e4b79bf061","base-consolidated-0":"9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3","house-consolidated-1":"1d1e04c6f163a50a66638e02435770e0f17653b62ac00737431817693a101ca1","table-consolidated-2":"7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425"});
const finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
const ints=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isSafeInteger);
const hex=h=>typeof h==="string"&&/^[0-9a-f]{64}$/.test(h);
const overlap=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const need=(v,m)=>{if(!v)throw Error(m);};
export function validateStaticPlateManifest(m,map,{maxDim=2048,maxPixels=4_200_000,maxVertices=4096}={}){
 need(m?.version===1&&m.source===SOURCE&&m.mapSHA256===MAP_SHA&&m.gutter===2,"Unsupported static source manifest");
 need(m.proof?.nonOverlapCore===true&&m.proof?.nonzeroBilinearSupport===true&&m.proof?.losslessAtlasRGBA===true,"Missing offline static proof");
 const order=["base","pond","house","sofa","table","rails"].flatMap(k=>map.painterBands[k].filter(s=>s.plate).map(s=>s.plate));
 need(order.length===9&&new Set(order).size===9&&same(order,m.plateOrder)&&Object.keys(m.plates).length===9,"Static painter band order mismatch");
 need(Array.isArray(m.pages)&&m.pages.length===1,"Static atlas page budget (one immutable page)");
 let total=0;for(const [i,p] of m.pages.entries()){
  need(((p.encoding==="webp-lossless-exact"&&p.file==="static-plates-"+i+".webp")||(p.encoding==="png-lossless"&&p.file==="static-plates-"+i+".png"))&&ints(p.size,2)&&p.size.every(v=>v>0&&v<=maxDim)&&hex(p.sha256)&&hex(p.decodedRGBA256),"Invalid static page");
  total+=p.size[0]*p.size[1];
 }need(total<=maxPixels&&total===m.metrics.allocatedAtlasPixels,"Static texture memory budget");
 const v=m.vertices;need(v.file==="static-plates-vbo.bin"&&hex(v.sha256)&&v.strideFloats===4&&Number.isSafeInteger(v.count)&&v.count>0&&v.count<=maxVertices&&v.count%6===0&&v.bytes===v.count*16,"Static vertex budget");
 need(Array.isArray(m.tiles)&&m.tiles.length*6===v.count&&m.tiles.length===m.metrics.tileCount,"Static tile/vertex count");
 const rects=Object.fromEntries(map.layers.filter(([k])=>order.includes(k)).map(([k,l,t,r,b])=>[k,{size:[r-l,b-t],world:[l/1.5-28,t/1.5-53,(r-l)/1.5,(b-t)/1.5]}]));
 let next=0;const packed=[],ids=new Set();
 for(const k of order){
  const p=m.plates[k],r=rects[k];need(p&&r&&p.sourceSHA256===PINS[k]&&hex(p.decodedRGBA256)&&p.file===k+".webp"&&same(p.size,r.size)&&same(p.worldRect,r.world),"Static plate source/position mismatch "+k);
  const list=m.tiles.filter(t=>t.plate===k),cores=[];
  need(list.length>0&&Array.isArray(p.spans)&&p.spans.length===1&&p.spans[0].page===0&&p.spans[0].first===next&&p.spans[0].count===list.length*6,"Static plate span mismatch "+k);
  for(const tile of list){
   need(!ids.has(tile.id)&&typeof tile.id==="string"&&tile.id.startsWith(k+"/")&&tile.page===0&&tile.gutter===2&&ints(tile.core,4)&&ints(tile.atlas,4),"Invalid static tile");
   ids.add(tile.id);const [l,t,R,B]=tile.core,[x,y,w,h]=tile.atlas,P=m.pages[0];
   need(l>=0&&t>=0&&l<R&&t<B&&R<=p.size[0]&&B<=p.size[1]&&!cores.some(c=>overlap(c,tile.core)),"Static draw core overlap/limits");
   cores.push(tile.core);let box=[x,y,x+w,y+h];
   need(x>=0&&y>=0&&w===R-l+4&&h===B-t+4&&x+w<=P.size[0]&&y+h<=P.size[1]&&!packed.some(a=>overlap(a,box)),"Static physical tile overlap/gutter");
   packed.push(box);
  }
  next+=p.spans[0].count;
 }
 need(ids.size===m.tiles.length&&next===v.count,"Missing/extraneous static tiles");
 return {order,total};
}
export function validateStaticPlateVertices(vertices,m,map,limits){
 const info=validateStaticPlateManifest(m,map,limits);
 need(vertices instanceof Float32Array&&vertices.length===m.vertices.count*4,"Static VBO size");
 let i=0;
 for(const k of info.order){
  const p=m.plates[k],[W,H]=p.size,[rx,ry,rw,rh]=p.worldRect;
  for(const tile of m.tiles.filter(t=>t.plate===k)){
   const [l,t,r,b]=tile.core,[x,y]=tile.atlas,[aw,ah]=m.pages[tile.page].size;
   for(const [u,v] of [[l,t],[r,t],[l,b],[l,b],[r,t],[r,b]]){
    const want=[rx+u*rw/W,ry+v*rh/H,(x+2+u-l)/aw,(y+2+v-t)/ah];
    for(const q of want){need(vertices[i++]===Math.fround(q),"Static precomputed VBO coordinate mismatch");}
   }
  }
 }
 need(i===vertices.length,"Unverified VBO suffix");return info;
}
export function staticPlateCommand(id,manifest){need(manifest.plates[id],"Unknown static plate "+id);return {kind:"static-plate",plate:id};}
async function verifyBytes(url,digest,signal,hidden){
 if(signal?.aborted||hidden())throw Error("Static package hidden/aborted");
 const res=await fetch(url,{signal});if(!res.ok)throw Error("Static asset unavailable "+url.pathname);
 const bytes=await res.arrayBuffer();if(signal?.aborted||hidden())throw Error("Static package hidden/aborted");
 const got=[...new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))].map(v=>v.toString(16).padStart(2,"0")).join("");
 need(got===digest,"Unpinned static package asset "+url.pathname);return bytes;
}
export async function loadStaticPlatePackage(manifestUrl,manifestSHA,map,{signal,hidden=()=>document.hidden,limits}={}){
 need(hex(manifestSHA),"Static manifest SHA pin required");
 const url=new URL(manifestUrl,location.href);need(url.origin===location.origin,"Foreign static package");
 const bytes=await verifyBytes(url,manifestSHA,signal,hidden),manifest=JSON.parse(new TextDecoder().decode(bytes));
 validateStaticPlateManifest(manifest,map,limits);
 const asset=name=>{const p=new URL(name,url);need(p.origin===url.origin,"Foreign static art");return p;};
 const raw=await verifyBytes(asset(manifest.vertices.file),manifest.vertices.sha256,signal,hidden);
 need(raw.byteLength===manifest.vertices.bytes,"Static VBO bytes");
 const dv=new DataView(raw),vertices=new Float32Array(raw.byteLength/4);for(let i=0;i<vertices.length;i++)vertices[i]=dv.getFloat32(i*4,true);
 validateStaticPlateVertices(vertices,manifest,map,limits);
 const images=await Promise.all(manifest.pages.map(async p=>{
  const raw=await verifyBytes(asset(p.file),p.sha256,signal,hidden),u=URL.createObjectURL(new Blob([raw],{type:p.encoding==="webp-lossless-exact"?"image/webp":"image/png"})),im=new Image();
  try{im.src=u;await im.decode();need(im.naturalWidth===p.size[0]&&im.naturalHeight===p.size[1],"Static decoded page dimension mismatch");if(signal?.aborted||hidden())throw Error("Static package hidden/aborted");return im;}finally{URL.revokeObjectURL(u);}
 }));
 return {manifest,vertices,images,releaseCPU(){this.vertices=null;this.images.length=0;}};
}
export const STATIC_VERTEX=`#version 300 es
in vec2 aWorld;in vec2 aUv;uniform vec4 uProject;uniform vec2 uSize;out vec2 vUv;
void main(){vec2 p=aWorld*uProject.xy+uProject.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);vUv=aUv;}`;
export const STATIC_FRAGMENT=`#version 300 es
precision highp float;uniform sampler2D uAtlas;in vec2 vUv;out vec4 color;
void main(){color=texture(uAtlas,vUv);}`;
export function createStaticPlateMeshProgram(gl,pkg,map,{hidden=()=>false,limits={},releaseCPU=true}={}){
 const maxDim=Math.min(limits.maxDim??2048,gl.getParameter(gl.MAX_TEXTURE_SIZE)),checked=validateStaticPlateVertices(pkg.vertices,pkg.manifest,map,{...limits,maxDim});
 const manifest=pkg.manifest,tex=[];let program=null,vao=null,vbo=null,closed=false,uploads=0,vertexUploads=0,draws=0;
 const dispose=()=>{if(closed)return;closed=true;for(const t of tex)gl.deleteTexture(t);tex.length=0;if(vao)gl.deleteVertexArray(vao);if(vbo)gl.deleteBuffer(vbo);if(program)gl.deleteProgram(program);vao=vbo=program=null;};
 try{
  if(hidden())throw Error("Hidden before static allocation");need(pkg.images.length===manifest.pages.length,"Missing static decoded images");
  gl.activeTexture(gl.TEXTURE0);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  for(const [i,p] of manifest.pages.entries()){
   if(hidden())throw Error("Hidden during static texture upload");
   const im=pkg.images[i];need((im.naturalWidth??im.width)===p.size[0]&&(im.naturalHeight??im.height)===p.size[1],"Unpinned static texture size");
   const t=gl.createTexture();need(t,"Static atlas allocation");tex.push(t);gl.bindTexture(gl.TEXTURE_2D,t);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);uploads++;
  }
  program=createSceneProgram(gl,STATIC_VERTEX,STATIC_FRAGMENT);vao=gl.createVertexArray();vbo=gl.createBuffer();need(program&&vao&&vbo,"Static mesh allocation");
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,pkg.vertices,gl.STATIC_DRAW);vertexUploads++;
  for(const [name,offset] of [["aWorld",0],["aUv",8]]){const a=gl.getAttribLocation(program,name);need(a>=0,"Static vertex ABI");gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,16,offset);}
  gl.useProgram(program);gl.uniform1i(gl.getUniformLocation(program,"uAtlas"),0);
  need(gl.getError()===gl.NO_ERROR,"Static GPU initialization error");
  if(releaseCPU)pkg.releaseCPU?.();
 }catch(e){dispose();throw e;}
 const uProject=gl.getUniformLocation(program,"uProject"),uSize=gl.getUniformLocation(program,"uSize");
 return {drawPlate(id,project,width,height){
  if(closed||hidden())throw Error("Static mesh unavailable");
  const p=manifest.plates[id];need(p&&finite(project,4)&&project[0]>0&&project[1]>0&&Number.isInteger(width)&&width>0&&Number.isInteger(height)&&height>0,"Invalid static plate projection");
  gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.uniform4fv(uProject,project);gl.uniform2f(uSize,width,height);
  // Caller owns current framebuffer, viewport, scissor and stencil;
  // do not clear or alter them. Match premultiplied sprite source-over.
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  for(const span of p.spans){gl.bindTexture(gl.TEXTURE_2D,tex[span.page]);gl.drawArrays(gl.TRIANGLES,span.first,span.count);draws++;}
  return p.spans.length;
 },snapshot:()=>({uploads,vertexUploads,draws,allocatedPixels:closed?0:checked.total,vertexBytes:closed?0:manifest.vertices.bytes,pages:tex.length,closed}),dispose};
}
