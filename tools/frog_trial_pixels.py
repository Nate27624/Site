"""Test-only original 220x170 CSS plane over the same deterministic no-flight background."""
from pathlib import Path
import sys,subprocess,tempfile,shutil
stage=Path(sys.argv[1]).resolve()
with tempfile.TemporaryDirectory() as d:
 tmp=Path(d)
 for name in ['labs/world','src','tools']:
  shutil.copytree(name,tmp/name,ignore=shutil.ignore_patterns('art','.git','__pycache__'))
 (tmp/'node_modules').symlink_to(Path('node_modules').resolve())
 file=tmp/'labs/world/native-frog-source.js'
 src=file.read_text()
 assert src.count('const commands=local.length?')==1
 file.write_text(src.replace('const commands=local.length?', 'const commands=false?'))
 (tmp/'stage/test').mkdir(parents=True)
 subprocess.run([sys.executable,'tools/frog_trial.py','stage','--software-test'],cwd=tmp,check=True)
 shutil.copyfile(tmp/'stage/test/frog.js',stage/'test/background.js')
(stage/'test/background.html').write_text((stage/'test/frog.html').read_text().replace('./frog.js','./background.js'))
subprocess.run(['node_modules/.bin/esbuild','--bundle','--format=iife',f'--outfile={stage}/test/paint.js'],input="""
import {drawPondFrogFlight} from './src/rooms/pond/frog.js';
import {worldPaintHelpers} from './labs/world/paint-helpers.js';
window.legacyPlane=()=>{
 const {left,top,unit}=frogStats()[0].viewAuthority.committed;
 const c=document.createElement("canvas");c.width=220;c.height=170;c.id="original";
 Object.assign(c.style,{display:"block",position:"fixed",pointerEvents:"none",zIndex:"500",left:left+349*unit+"px",top:top+526*unit+"px",width:110*unit+"px",height:85*unit+"px"});
 const g=c.getContext("2d");g.setTransform(2,0,0,2,0,0);
 drawPondFrogFlight(g,frogFrame.state.animals.frog.phase,worldPaintHelpers(g));document.body.append(c);
}
""",text=True,check=True)
