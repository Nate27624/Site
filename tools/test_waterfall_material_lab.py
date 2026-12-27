"""Isolated real-WebGL two-ribbon material vs exact native CSS overlay.

No production renderer changes. The objective is to see whether a single
world material can preserve the original CSS flow, clipping and feather.
Software GL pixel proof only, not a device timing measurement.
"""
import argparse,json
from io import BytesIO
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
server=server_for(a.root.resolve());url=f'http://127.0.0.1:{server.server_port}/waterfall-material-lab'
result={'artifact':artifact(a.root),'samples':[],'softwareGL':True}
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for scale,depth,dpr in [(1,340,1),(.8,600,2.5),(1.2,900,2)]:
   width=225*scale;height=depth*scale
   page=browser.new_page(viewport={'width':int(2*width+40),'height':int(height+12)},device_scale_factor=dpr)
   page.route(url,lambda r:r.fulfill(status=200,content_type='text/html',body='<html><head><style>html,body{margin:0;background:#14253c}body{display:flex;gap:20px}#css,#gpu{display:block;background:none;position:relative;overflow:hidden}#css>span{position:absolute;display:block;left:0;top:0;width:100%;background-repeat:repeat-y;will-change:transform}</style></head><body><div id="css"></div><canvas id="gpu"></canvas></body></html>'));page.goto(url)
   page.evaluate('''async q=>{
    const {scale,depth,dpr}=q,width=225*scale,height=depth*scale,css=document.querySelector('#css'),canvas=document.querySelector('#gpu');
    for(const el of [css,canvas])Object.assign(el.style,{width:width+'px',height:height+'px'});
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    css.style.clipPath='polygon(2.65% '+80/depth*100+'%,25% '+98/depth*100+'%,50% '+119/depth*100+'%,75% '+140/depth*100+'%,96.9% '+160/depth*100+'%,95.55% 100%,2.65% 100%)';
    css.style.maskImage='linear-gradient(200deg,transparent '+150*scale+'px,#000 '+179*scale+'px)';
    const names=['waterfall-veil.png','waterfall-streaks.png'],periods=[186,142],durations=[2.84,1.64],offsets=[0,.546],alphas=[.72,.86];
    const images=await Promise.all(names.map(async name=>{const img=new Image();img.src='/assets/layered/prepared-waterfall/'+name;await img.decode();return img;}));
    const spans=images.map((img,i)=>{const s=document.createElement('span');Object.assign(s.style,{height:(height+periods[i]*scale)+'px',backgroundImage:'url("'+img.src+'")',backgroundSize:'100% '+periods[i]*scale+'px',opacity:alphas[i]});css.append(s);return s});
    const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false});
    const vert=`#version 300 es
    out vec2 uv;
    void main(){vec2 p=vec2(gl_VertexID==1||gl_VertexID==4||gl_VertexID==5?1.0:0.0,gl_VertexID==2||gl_VertexID==3||gl_VertexID==5?1.0:0.0);uv=p;gl_Position=vec4(p*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`;
    const frag=`#version 300 es
    precision highp float;
    in vec2 uv;out vec4 color;
    uniform sampler2D veil;uniform sampler2D streak;uniform float depth;uniform vec2 phase;
    float crest(float x){
      if(x<56.25)return mix(80.,98.,(x-5.9625)/(56.25-5.9625));
      if(x<112.5)return mix(98.,119.,(x-56.25)/56.25);
      if(x<168.75)return mix(119.,140.,(x-112.5)/56.25);
      return mix(140.,160.,(x-168.75)/(218.025-168.75));
    }
    float edge(float d){return clamp(.5+d/max(fwidth(d),.0001),0.,1.);}
    void main(){
      vec2 p=uv*vec2(225.,depth);
      vec4 a=texture(veil,vec2(uv.x,(p.y-phase.x)/186.))*.72;
      vec4 b=texture(streak,vec2(uv.x,(p.y-phase.y)/142.))*.86;
      vec4 combined=b+a*(1.-b.a);
      float right=mix(218.025,214.9875,clamp((p.y-160.)/max(1.,depth-160.),0.,1.));
      float clip=edge(p.x-5.9625)*edge(right-p.x)*edge(p.y-crest(p.x));
      vec2 dir=vec2(-.3420201433,.9396926208);
      float length=abs(225.*dir.x)+abs(depth*dir.y);
      float distance=dot(p-vec2(112.5,depth*.5),dir)+length*.5;
      float mask=clamp((distance-150.)/29.,0.,1.);
      color=combined*clip*mask;
    }`;
    const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
    const prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,vert));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    images.forEach((img,i)=>{gl.activeTexture(gl.TEXTURE0+i);const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)});
    gl.uniform1i(gl.getUniformLocation(prog,'veil'),0);gl.uniform1i(gl.getUniformLocation(prog,'streak'),1);gl.uniform1f(gl.getUniformLocation(prog,'depth'),depth);gl.viewport(0,0,canvas.width,canvas.height);
    gl.clearColor(0,0,0,0);window.paintWaterfall=t=>{
     const phase=periods.map((period,i)=>((t+offsets[i])/durations[i]%1+1)%1*period);
     spans.forEach((s,i)=>s.style.transform='translate3d(0,'+((phase[i]-periods[i])*scale)+'px,0)');
     gl.uniform2f(gl.getUniformLocation(prog,'phase'),...phase);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,6);
    };
   }''',{'scale':scale,'depth':depth,'dpr':dpr})
   for t in [0,.31,1.2,2.45,5.75]:
    page.evaluate('t=>paintWaterfall(t)',t)
    # The CSS element and WebGL canvas are composited on the same exact background.
    x=Image.open(BytesIO(page.locator('#css').screenshot(scale='device'))).convert('RGB')
    y=Image.open(BytesIO(page.locator('#gpu').screenshot(scale='device'))).convert('RGB')
    assert x.size==y.size,(x.size,y.size)
    diff=ImageChops.difference(x,y);maximum=ImageChops.lighter(ImageChops.lighter(diff.getchannel('R'),diff.getchannel('G')),diff.getchannel('B'))
    row={'depth':depth,'scale':scale,'dpr':dpr,'time':t,'size':x.size,'mean':sum(ImageStat.Stat(diff).mean)/3,'fractionAbove10':sum(maximum.histogram()[11:])/(x.width*x.height)}
    result['samples'].append(row);print(row,flush=True)
    if t==1.2:
     for label,im in [('css',x),('gpu',y),('difference',diff)]:im.save(a.out/f'{depth}-{label}.png')
   page.close()
  browser.close()
finally:
 server.shutdown();server.server_close();(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n')
