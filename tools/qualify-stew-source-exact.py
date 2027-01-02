"""Actual original DOM/Offscreen source upload witness. Source-only no deployment."""
import pathlib,sys,json,threading,http.server,functools
from playwright.sync_api import sync_playwright
out=pathlib.Path(sys.argv[1]);out.mkdir(exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(pathlib.Path.cwd())))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  p=b.new_page();p.goto(f"http://127.0.0.1:{server.server_port}/tools/stew-source-analytic.html")
  r=p.evaluate("""async()=>{const {createStewExactSimmer}=await import('/labs/world/native-kitchen-stew-canvas-source.js');
  // Independent actual repository author source text.
  const source=await (await fetch('/src/rooms/kitchen/kitchen-bistro.js')).text();
  const literal=source.split("animate('simmer',[365,256,77,99],g=>{")[1].split("},effectPhase(soup));")[0];
  if(!literal||!literal.includes("g.lineTo"))throw Error("Original source extract");
  const paint=new Function('g','t','a', "const {sin,PI}=Math,soup=()=>a;function pulse(a,len){return a<len?sin(PI*a/len)**2:0}function glow(g,x,y,r,tint,a){const f=g.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,tint);f.addColorStop(1,tint+'00');g.save();g.globalAlpha=a;g.fillStyle=f;g.fillRect(x-r,y-r,2*r,2*r);g.restore()}"+literal);
  const c=document.createElement('canvas'),d=new OffscreenCanvas(77,99),v=document.createElement('canvas');c.width=v.width=77;c.height=v.height=99;
  const g=c.getContext('2d',{alpha:true,colorSpace:'srgb',willReadFrequently:true}),q=d.getContext('2d',{alpha:true,colorSpace:'srgb',willReadFrequently:true}),gl=v.getContext('webgl2',{alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:true,antialias:false});
  const ext=gl.getExtension('WEBGL_debug_renderer_info'),renderer=gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);if(!/swiftshader/i.test(renderer))throw Error('not explicit software witness');
  let hidden=false;const gpu=createStewExactSimmer(gl,{hidden:()=>hidden}),fbo=gl.createFramebuffer(),rows=[];
  function reference(g,t,a){g.resetTransform();g.clearRect(0,0,77,99);g.setTransform(1,0,0,1,-365,-256);g.save();paint(g,t,a);g.restore();return g.getImageData(0,0,77,99).data;}
  function comparison(time,age){
    const a=reference(g,time,age),b=reference(q,time,age),before=gpu.snapshot().uploads,tex=gpu.prepare({time,age});
    if(gpu.prepare({time,age})!==tex||gpu.snapshot().uploads!==before+1)throw Error("dirty upload not deduplicated");
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("source FBO");
    const raw=new Uint8Array(77*99*4);gl.readPixels(0,0,77,99,gl.RGBA,gl.UNSIGNED_BYTE,raw);if(gl.getError()!==gl.NO_ERROR)throw Error('GL read');
    const errors=[],offErrors=[];let peak=0,offPeak=0,nonzero=0;
    for(let y=0;y<99;y++)for(let x=0;x<77;x++){const i=(y*77+x)*4,j=((98-y)*77+x)*4;
      if(a[i+3]||raw[j+3])nonzero++;
      for(let k=0;k<4;k++){const expected=k===3?a[i+3]:Math.round(a[i+k]*a[i+3]/255),offExpected=k===3?b[i+3]:Math.round(b[i+k]*b[i+3]/255),e=Math.abs(expected-raw[j+k]),off=Math.abs(offExpected-raw[j+k]);errors.push(e);offErrors.push(off);peak=Math.max(peak,e);offPeak=Math.max(offPeak,off);}
    }
    errors.sort((a,b)=>a-b);offErrors.sort((a,b)=>a-b);return {time,age,peak,p95:errors[Math.floor(.95*errors.length)],offPeak,offP95:offErrors[Math.floor(.95*offErrors.length)],nonzero};
  }
  for(const [t,a] of [[0,50],[0,1],[.15,50],[.75,.25],[1.3,1],[2.6,1.95],[4.7,50],[17.12,.8],[28.3,50]])rows.push(comparison(t,a));
  hidden=true;let hiddenRejected=false;try{gpu.prepare({time:30,age:50})}catch{hiddenRejected=true}const snap=gpu.snapshot();gpu.dispose();gl.deleteFramebuffer(fbo);
  return {renderer,sourceContextPolicy:{nativeOriginalQuery:"canvas2d=scene",reference:g.getContextAttributes(),offscreen:q.getContextAttributes()},rows,snapshot:snap,hiddenRejected,pass:hiddenRejected&&snap.uploads===9&&snap.pixelReadbacks===0&&rows.every(r=>r.peak<=2&&r.p95<=1&&r.offPeak<=1&&r.nonzero>50)};
  }""")
  (out/"exact-result.json").write_text(json.dumps(r,indent=2));print("STEW_EXACT_TRANSFER",json.dumps(r),flush=True);b.close()
  if not r["pass"]:raise SystemExit(1)
finally:server.shutdown()
