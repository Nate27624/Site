"""Isolate mutable texture writes from static artwork in two physical atlas pages.

One WebGL context, one instanced painter-ordered draw, unchanged UV sampling
and exact source revision semantics. No second visible surface, pixel scaling,
frame skipping or texture copies. Lab only; measure total packed area and
whole-scene responsiveness before considering this tradeoff.
"""
import argparse
import io
import json
import subprocess
import tarfile
from pathlib import Path
from tempfile import TemporaryDirectory

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("--commit", default="HEAD")
p.add_argument("--output", type=Path, required=True)
a = p.parse_args()
root = Path(__file__).resolve().parents[1]
commit = subprocess.check_output(["git", "rev-parse", a.commit], cwd=root, text=True).strip()
with TemporaryDirectory(prefix="realm-atlas-pages-", dir=root.parent) as temp:
    work = Path(temp)
    archive = subprocess.check_output(["git", "archive", commit], cwd=root)
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
        tar.extractall(work, filter="data")
    (work / "node_modules").symlink_to(root / "node_modules", target_is_directory=True)
    path = work / "src/engine/render/scene-v2/gpu-backend.js"
    s = path.read_text()
    def replace(old, new):
        global s
        assert s.count(old) == 1, old
        s = s.replace(old, new)
    replace("out float vGrade;", "out float vGrade;\nflat out int vPage;")
    replace("vAlpha=iMeta.x;vGrade=iMeta.y;", "vAlpha=iMeta.x;vGrade=mod(iMeta.y,2.0);vPage=int(floor(iMeta.y/2.0));")
    replace("uniform sampler2D uAtlas;", "uniform sampler2D uAtlas;\nuniform sampler2D uMovingAtlas;")
    replace("in float vGrade;", "in float vGrade;\nflat in int vPage;")
    replace("vec4 t=texture(uAtlas,clamp(vUv,vMin,vMax));",
            "vec2 uv=clamp(vUv,vMin,vMax);\n vec4 t=vPage==0?texture(uAtlas,uv):texture(uMovingAtlas,uv);")
    replace("const u0=(slot.x-cropX)/packed.width,v0=(slot.y-cropY)/packed.height,u1=u0+sourceWidth/packed.width,v1=v0+sourceHeight/packed.height;",
            "const aw=slot.atlasWidth??packed.width,ah=slot.atlasHeight??packed.height;\n const u0=(slot.x-cropX)/aw,v0=(slot.y-cropY)/ah,u1=u0+sourceWidth/aw,v1=v0+sourceHeight/ah;")
    replace("const minX=(slot.x+.5)/packed.width,minY=(slot.y+.5)/packed.height;",
            "const minX=(slot.x+.5)/aw,minY=(slot.y+.5)/ah;")
    replace("const maxX=(slot.x+slot.width-.5)/packed.width,maxY=(slot.y+slot.height-.5)/packed.height;",
            "const maxX=(slot.x+slot.width-.5)/aw,maxY=(slot.y+slot.height-.5)/ah;")
    replace("shade?1:r.alpha,shade?0:r.grade?1:0,parentLocal?1:0,alpha,ramp[0],ramp[1],",
            "shade?1:r.alpha,(shade?0:r.grade?1:0)+2*(slot.page??0),parentLocal?1:0,alpha,ramp[0],ramp[1],")
    replace("let prog,tex,buffer,vao,scratch=null,scratchPen=null;",
            "let prog,tex,buffer,vao,scratch=null,scratchPen=null;const pages=[];let activePage=-1;")
    replace("if(tex)gl.deleteTexture(tex);if(prog)gl.deleteProgram(prog);",
            "for(const page of pages)if(page.texture)gl.deleteTexture(page.texture);if(prog)gl.deleteProgram(prog);")
    replace("const packed=packAtlas([...sizes.values()],{maxWidth:limit,maxHeight:limit,maxArea:Math.min(limit*limit,sharpGpu?16777216:8388608)});",
            """const maxArea=Math.min(limit*limit,sharpGpu?16777216:8388608),options={maxWidth:limit,maxHeight:limit,maxArea};
  const moving=new Set();
  for(const r of required){
   // A direct retained child without an update owns stable artwork. A
   // registered authoring canvas is conservatively mutable. Original
   // images may reload but retain their normal revision/size checks.
   if(kindOf(r)!=='IMG'&&!(r.part&&!r.part.update)&&!(r.root&&!r.registered))
    moving.add(r.textureId??r.id);
  }
  const bins=[[],[]];for(const size of sizes.values())bins[moving.has(size.id)?1:0].push(size);
  const packed={slots:new Map(),area:0,pages:[]};
  for(const [index,bin] of bins.entries()){
   const page=bin.length?packAtlas(bin,options):{width:1,height:1,area:1,slots:new Map()};
   if(!page)throw Error('Atlas page exceeds bounds');
   packed.pages.push(page);packed.area+=page.area;
   for(const [key,slot] of page.slots)packed.slots.set(key,{...slot,page:index,atlasWidth:page.width,atlasHeight:page.height});
  }
  if(packed.area>maxArea)throw Error('Combined atlas pages exceed bounds');""")
    replace("const textureStart=performance.now();tex=gl.createTexture();buffer=gl.createBuffer();vao=gl.createVertexArray();",
            "const textureStart=performance.now();buffer=gl.createBuffer();vao=gl.createVertexArray();")
    replace("if(!tex||!buffer||!vao)throw Error('GL resource allocation');\n  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);",
            """if(!buffer||!vao)throw Error('GL resource allocation');
  function bindPage(index){if(activePage!==index){gl.activeTexture(gl.TEXTURE0+index);activePage=index;}}
  for(const [index,packedPage] of packed.pages.entries()){
   tex=gl.createTexture();if(!tex)throw Error('GL texture allocation');
   pages.push({texture:tex});bindPage(index);gl.bindTexture(gl.TEXTURE_2D,tex);""")
    replace("gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,packed.width,packed.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);",
            """gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,packedPage.width,packedPage.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  }
  setupPhases.pages=packed.pages.map(p=>({width:p.width,height:p.height,area:p.area,members:p.slots.size}));""")
    replace("gl.uniform1i(gl.getUniformLocation(prog,'uAtlas'),0);",
            "gl.uniform1i(gl.getUniformLocation(prog,'uAtlas'),0);gl.uniform1i(gl.getUniformLocation(prog,'uMovingAtlas'),1);")
    replace("let source=r.element;", "bindPage(slot.page);let source=r.element;")
    replace("gl.bindTexture(gl.TEXTURE_2D,tex);let uploads=0,uploadPixels=0;",
            "let uploads=0,uploadPixels=0;")
    path.write_text(s)
    out = a.output.resolve()
    subprocess.run(["python", str(work / "tools/build_site.py"), "--output", str(out)], cwd=work, check=True)
    print(json.dumps({"sourceCommit": commit, "artifact": json.loads((out / "build-info.json").read_text())}))
