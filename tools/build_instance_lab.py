"""Isolated single-draw instanced quad experiment from a tracked revision."""
import argparse,io,json,subprocess,tarfile
from pathlib import Path
from tempfile import TemporaryDirectory

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1]);p.add_argument('--commit',default='HEAD');p.add_argument('--output',type=Path,required=True)
a=p.parse_args();root=a.root.resolve();output=a.output.resolve()
commit=subprocess.check_output(['git','rev-parse',a.commit],cwd=root,text=True).strip()
with TemporaryDirectory(prefix='realm-instance-lab-',dir=root.parent) as temp:
    work=Path(temp)
    archive=subprocess.check_output(['git','archive',commit],cwd=root)
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:tar.extractall(work,filter='data')
    (work/'node_modules').symlink_to(root/'node_modules',target_is_directory=True)
    backend=work/'src/engine/render/scene-v2/gpu-backend.js';s=backend.read_text()
    start=s.index('const vertex=');end=s.index('const fragment=',start)
    s=s[:start]+'''const vertex=`#version 300 es
in vec4 iWorldX;
in vec2 iWorldY;
in vec4 iUv;
in vec4 iClamp;
in vec4 iLocal;
in vec4 iMeta;
in vec2 iRamp;
in vec4 iShadow;
in vec4 iParentX;
in vec2 iParentY;
uniform vec2 uSize;
out vec2 vUv;
out vec2 vMin;
out vec2 vMax;
out float vAlpha;
out float vGrade;
out vec2 vLocal;
out vec2 vRamp;
out vec4 vShadow;
out float vShadowAlpha;
out vec2 vParentLocal;
out float vParentClip;
void main(){
 int n=gl_VertexID;
 vec2 corner=vec2(n==1||n==4||n==5?1.0:0.0,n==2||n==3||n==5?1.0:0.0);
 vec2 local=iLocal.xy+corner*(iLocal.zw-iLocal.xy);
 vec2 pos=iWorldX.xy+iWorldX.zw*local.x+iWorldY*local.y;
 gl_Position=vec4(pos/uSize*vec2(2.0,-2.0)+vec2(-1.0,1.0),0.0,1.0);
 vUv=iUv.xy+(iUv.zw-iUv.xy)*local;vMin=iClamp.xy;vMax=iClamp.zw;
 vAlpha=iMeta.x;vGrade=iMeta.y;vParentClip=iMeta.z;vShadowAlpha=iMeta.w;
 vLocal=local;vRamp=iRamp;vShadow=iShadow;
 vParentLocal=iParentX.xy+iParentX.zw*local.x+iParentY*local.y;
}`;
'''+s[end:]
    s=s.replace('const corners=[[0,0],[1,0],[0,1],[1,1]],triangles=[0,1,2,2,1,3];\nexport const sceneAtlasStride=22;\nexport const retainedNodeFloats=sceneAtlasStride*12;',
                'export const sceneAtlasStride=34;\nexport const retainedNodeFloats=sceneAtlasStride*2;')
    start=s.index('  for(const i of triangles){');end=s.index('\n }\n quad(null);',start)
    s=s[:start]+'''  data.set([x0,y0,x1-x0,y1-y0,x2-x0,y2-y0,
   u0,v0,u1,v1,minX,minY,maxX,maxY,l,t,rr,bottom,
   shade?1:r.alpha,shade?0:r.grade?1:0,parentLocal?1:0,alpha,ramp[0],ramp[1],
   sx,sy,rx,ry,pl[0],pl[1],pl[2]-pl[0],pl[3]-pl[1],pl[4]-pl[0],pl[5]-pl[1]],offset);
  offset+=sceneAtlasStride;'''+s[end:]
    start=s.index("  for(const [name,size,offset] of [['aPosition'");end=s.index('\n  gl.useProgram',start)
    s=s[:start]+'''  for(const [name,size,offset] of [['iWorldX',4,0],['iWorldY',2,4],['iUv',4,6],['iClamp',4,10],['iLocal',4,14],['iMeta',4,18],['iRamp',2,22],['iShadow',4,24],['iParentX',4,28],['iParentY',2,32]]){
   const location=gl.getAttribLocation(prog,name);if(location<0)throw Error('Missing GL attribute '+name);
   gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,size,gl.FLOAT,false,sceneAtlasStride*4,offset*4);gl.vertexAttribDivisor(location,1);
  }'''+s[end:]
    if s.count('gl.drawArrays(gl.TRIANGLES,0,vertexCount)')!=1:raise RuntimeError('Missing world draw')
    s=s.replace('gl.drawArrays(gl.TRIANGLES,0,vertexCount)','gl.drawArraysInstanced(gl.TRIANGLES,0,6,vertexCount)')
    s=s.replace('vertices:vertexCount,partialUploads','vertices:vertexCount*6,instances:vertexCount,partialUploads')
    backend.write_text(s)
    subprocess.run(['python',str(work/'tools/build_site.py'),'--output',str(output)],cwd=work,check=True)
    print(json.dumps({'sourceCommit':commit,'artifact':json.loads((output/'build-info.json').read_text()),'output':str(output)}))
