"""Actual authored glint/ring geometry as one masked instanced GL draw.

Isolated proof: the existing room renderer and all fish/feeding behavior
remain native. Compare real Canvas2D reference pixels, not a visual guess.
"""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1]);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
server=server_for(a.root.resolve());url=f'http://127.0.0.1:{server.server_port}/pond-primitives-probe'
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);page=browser.new_page();page.route(url,lambda r:r.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'));page.goto(url)
  data=page.evaluate('''async()=>{
   const {forEachPondGlint,forEachPondRing}=await import('/src/rooms/pond/pond-surface-motion.js'),{createPondArt}=await import('/src/rooms/pond/pond-art.js');
   const art=createPondArt({accents:new Image(),pool:document.createElement('img'),requestRepaint:()=>{}}),W=470,H=130,X=75,Y=665;
   const canvas=()=>Object.assign(document.createElement('canvas'),{width:W,height:H});
   const mask=canvas(),m=mask.getContext('2d');m.translate(-X,-Y);m.clip(art.waterShape);m.clip(art.pondWaterGap,'evenodd');m.fillStyle='white';m.fillRect(X,Y,W,H);
   const target=canvas(),gl=target.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false});
   const vert=`#version 300 es
    in vec4 rect;in vec4 geom;in vec4 tint;in float kind;
    out vec2 pos;flat out vec4 vGeom;flat out vec4 vTint;flat out float vKind;
    void main(){int n=gl_VertexID;vec2 v=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);pos=mix(rect.xy,rect.zw,v);gl_Position=vec4(pos/vec2(470.,130.)*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);vGeom=geom;vTint=tint;vKind=kind;}
   `;
   const frag=`#version 300 es
    precision highp float;in vec2 pos;flat in vec4 vGeom;flat in vec4 vTint;flat in float vKind;uniform sampler2D mask;out vec4 color;
    void main(){float d;if(vKind<.5){vec2 a=vGeom.xy,b=vGeom.zw,ab=b-a;d=length(pos-a-ab*clamp(dot(pos-a,ab)/dot(ab,ab),0.,1.))-.5;}
     else{vec2 r=vGeom.zw,q=pos-vGeom.xy;float f=dot(q/r,q/r)-1.;d=abs(f)/max(.0001,2.*length(q/(r*r)))-.5;}
     float coverage=clamp(.5-d/max(.5,fwidth(d)),0.,1.);float a=vTint.a*coverage*texture(mask,pos/vec2(470.,130.)).a;color=vec4(vTint.rgb*a,a);
    }`;
   function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
   const prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,vert));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
   const buf=gl.createBuffer(),vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
   for(const [name,size,offset] of [['rect',4,0],['geom',4,4],['tint',4,8],['kind',1,12]]){const loc=gl.getAttribLocation(prog,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,13*4,offset*4);gl.vertexAttribDivisor(loc,1);}
   const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,mask);
   gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);gl.viewport(0,0,W,H);
   const samples=[];
   for(let n=0;n<32;n++){
    const t=n*.213,native=canvas(),g=native.getContext('2d');g.translate(-X,-Y);g.clip(art.waterShape);g.clip(art.pondWaterGap,'evenodd');g.lineWidth=1;g.lineCap=g.lineJoin='round';const instances=[];
    const emit=(rect,geom,tint,kind)=>instances.push(...rect,...geom,...tint,kind);
    forEachPondGlint(t,(x,y,xx,yy,alpha)=>{g.beginPath();g.lineTo(x,y);g.lineTo(xx,yy);g.strokeStyle='rgba(155,247,255,'+alpha+')';g.stroke();
     emit([Math.min(x,xx)-X-2,Math.min(y,yy)-Y-2,Math.max(x,xx)-X+2,Math.max(y,yy)-Y+2],[x-X,y-Y,xx-X,yy-Y],[155/255,247/255,1,alpha],0);});
    forEachPondRing(t,(x,y,rx,ry,alpha)=>{g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.strokeStyle='rgba(143,228,234,'+alpha+')';g.stroke();
     emit([x-X-rx-2,y-Y-ry-2,x-X+rx+2,y-Y+ry+2],[x-X,y-Y,rx,ry],[143/255,228/255,234/255,alpha],1);});
    const bytes=new Float32Array(instances);gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.DYNAMIC_DRAW);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArraysInstanced(gl.TRIANGLES,0,6,instances.length/13);
    const gpu=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,gpu);const cpu=g.getImageData(0,0,W,H).data;
    let mean=0,over10=0,alphaA=0,alphaB=0,visible=0,visibleOver10=0;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,j=((H-1-y)*W+x)*4;let d=Math.abs(cpu[i+3]-gpu[j+3]);alphaA+=cpu[i+3];alphaB+=gpu[j+3];const seen=cpu[i+3]>0||gpu[j+3]>0;if(seen)visible++;
     for(let k=0;k<3;k++){const z=Math.abs(cpu[i+k]*cpu[i+3]/255-gpu[j+k]);mean+=z;d=Math.max(d,z);}if(d>10){over10++;if(seen)visibleOver10++;}}
    samples.push({time:t,mean:mean/(W*H*3),fractionAbove10:over10/(W*H),occupiedAbove10:visibleOver10/visible,alphaRatio:alphaB/alphaA,instanceBytes:bytes.byteLength,drawCalls:1});
   }return {width:W,height:H,primitives:82,samples};
  }''');browser.close()
finally:server.shutdown();server.server_close()
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(data,indent=2)+'\n')
print('Pond primitive proof',len(data['samples']),'poses, max mean',max(r['mean'] for r in data['samples']), 'max >10 fraction',max(r['fractionAbove10'] for r in data['samples']),'alpha ratio range',min(r['alphaRatio'] for r in data['samples']),max(r['alphaRatio'] for r in data['samples']),'instance bytes',data['samples'][0]['instanceBytes'],flush=True)
