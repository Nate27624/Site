"""Source-only actual Canvas/analytical GPU parity. No candidate release."""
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
  r=p.evaluate("""async()=>{const {paintStewReference,createStewClock}=await import('/labs/world/native-kitchen-stew-motion.js'),{createStewAnalyticProbe}=await import('/labs/world/native-kitchen-stew-analytic-probe.js');
  const c=document.createElement('canvas'),g=c.getContext('2d',{alpha:true,colorSpace:'srgb'}),v=document.createElement('canvas'),gl=v.getContext('webgl2',{alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:true,antialias:false});c.width=v.width=77;c.height=v.height=99;
  const ext=gl.getExtension('WEBGL_debug_renderer_info'),renderer=gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);if(!/swiftshader/i.test(renderer))throw Error('not explicit software witness');
  const gpu=createStewAnalyticProbe(gl),rows=[];
  function pixels(){return g.getImageData(0,0,77,99).data}
  function comparison(time,age){
    g.resetTransform();g.clearRect(0,0,77,99);g.setTransform(1,0,0,1,-365,-256);g.save();paintStewReference(g,time,age);g.restore();const a=pixels();
    gpu.paint(time,age);const raw=new Uint8Array(77*99*4);gl.readPixels(0,0,77,99,gl.RGBA,gl.UNSIGNED_BYTE,raw);if(gl.getError()!==gl.NO_ERROR)throw Error('GL draw');
    const errors=[];let peak=0,over2=0,nonzero=0,worst=[];
    for(let y=0;y<99;y++)for(let x=0;x<77;x++){const i=(y*77+x)*4,j=((98-y)*77+x)*4;
      if(a[i+3]||raw[j+3])nonzero++;
      for(let k=0;k<4;k++){const exact=k===3?a[i+3]:Math.round(a[i+k]*a[i+3]/255),e=Math.abs(exact-raw[j+k]);errors.push(e);if(e>peak){peak=e;worst=[];}if(e===peak&&worst.length<5)worst.push({x:x+365,y:y+256,channel:k,expected:exact,actual:raw[j+k],rgbaA:[...a.slice(i,i+4)],rgbaB:[...raw.slice(j,j+4)]});over2+=e>2;}
    }
    errors.sort((a,b)=>a-b);return {time,age,peak,p95:errors[Math.floor(.95*errors.length)],over2,nonzero,worst};
  }
  for(const [t,a] of [[0,50],[0,1],[.15,50],[.75,.25],[1.3,1],[2.6,1.95],[4.7,50],[17.12,.8],[28.3,50]])rows.push(comparison(t,a));
  const clock=createStewClock();const rest=clock.pose(0,true);clock.click(0,true);const pressed=clock.pose(0,true);clock.click(0,true);const again=clock.pose(0,true);if(rest.age!==50||pressed.age!==1||pressed.angle!==0||again.age!==50)throw Error('reduced pose');
  gpu.dispose();return {renderer,rows,pass:rows.every(r=>r.peak<=2&&r.p95<=1&&r.nonzero>50)};
  }""")
  (out/"analytical-result.json").write_text(json.dumps(r,indent=2));print("STEW_ANALYTICAL",json.dumps(r),flush=True);b.close()
  if not r["pass"]:raise SystemExit(1)
finally:server.shutdown()
