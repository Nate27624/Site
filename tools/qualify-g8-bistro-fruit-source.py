import base64,hashlib,json,pathlib,sys
from playwright.sync_api import sync_playwright
root=pathlib.Path('.');art=root/'assets/layered/accent-atlas.webp'
assert hashlib.sha256(art.read_bytes()).hexdigest()=='f5330f13a577c13fe7fc22ce17226c49d07456efd6320d8b47291fc850a8bfa6'
src=(root/'src/rooms/kitchen/kitchen-bistro.js').read_text()
assert "const fruit=age([252,382,316,416]);" in src and "g.translate(10*sin(PI*f),-43*Math.abs(sin(2*PI*f))*(1-f));" in src
assert "draw(g,'M279 392a8 8 0 1 1 16 0a8 8 0 1 1 -16 0')" in src
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page()
 result=page.evaluate("""async p=>{
 const art=new Image();art.src='data:image/webp;base64,'+p;await art.decode();
 const cv=(w,h)=>new OffscreenCanvas(w,h),g=c=>c.getContext('2d',{willReadFrequently:true});
 const crop=cv(20,20),cg=g(crop);const shape=new Path2D('M279 392a8 8 0 1 1 16 0a8 8 0 1 1 -16 0');
 cg.translate(-277,-382);cg.save();cg.clip(shape);cg.drawImage(art,0,0);cg.restore();
 const aa=cv(55,80),a=g(aa),surface=cv(55,80),gl=surface.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,preserveDrawingBuffer:true});
 if(!gl)throw Error('no WebGL2');
 const sh=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
 const prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,`#version 300 es
 void main(){const vec2 v[3]=vec2[3](vec2(-1.,-1.),vec2(3.,-1.),vec2(-1.,3.));gl_Position=vec4(v[gl_VertexID],0,1);}`));
 gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;uniform sampler2D tex;uniform vec2 shift;out vec4 color;
 void main(){vec2 p=vec2(gl_FragCoord.x,80.-gl_FragCoord.y)-vec2(17.,51.)-shift;
 if(any(lessThan(p,vec2(0.)))||any(greaterThanEqual(p,vec2(20.)))){color=vec4(0.);return;}
 color=texture(tex,p/20.);}`));gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
 const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,crop);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.uniform1i(gl.getUniformLocation(prog,'tex'),0);let results=[];
 for(let age of [0,.01,.03333333,.05,.1,.2,.35,.5,.7,1,1.35,1.4]){
 const f=age/1.4,dx=10*Math.sin(Math.PI*f),dy=-43*Math.abs(Math.sin(2*Math.PI*f))*(1-f);
 a.resetTransform();a.clearRect(0,0,55,80);a.translate(-260+dx,-331+dy);a.save();a.clip(shape);a.drawImage(art,0,0);a.restore();
 gl.uniform2f(gl.getUniformLocation(prog,'shift'),dx,dy);gl.drawArrays(gl.TRIANGLES,0,3);
 const x=a.getImageData(0,0,55,80).data,y=new Uint8Array(55*80*4);gl.readPixels(0,0,55,80,gl.RGBA,gl.UNSIGNED_BYTE,y);
 if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error');
 let d=[];for(let yy=0;yy<80;yy++)for(let xx=0;xx<55;xx++)for(let j=0;j<4;j++){let i=(yy*55+xx)*4,k=((79-yy)*55+xx)*4;d.push(Math.abs((j===3?x[i+3]:Math.round(x[i+j]*x[i+3]/255))-y[k+j]));}
 d.sort((a,b)=>a-b);
 results.push({age,dx,dy,peak:d.at(-1),channelsAbove2:d.filter(x=>x>2).length,p99:d[Math.floor(d.length*.99)]});
 }return {results,renderer:gl.getParameter(gl.RENDERER),residentBytes:1600,uploads:1};
 }""",base64.b64encode(art.read_bytes()).decode())
 b.close()
out=pathlib.Path('_fruit_proof');out.mkdir(exist_ok=True);(out/'raw.json').write_text(json.dumps(result,indent=2));print(json.dumps(result))
if any(x['peak']>2 for x in result['results']):sys.exit('HOLD: resident translated source differs from original Canvas raster at strict peak<=2; no product restoration.')
