"""Non-published native rack source oracle. Exact original native build first;
then a separate staged-copy bundle with read-only diagnostic exposures.
No production source mutations or historical capture replay.
"""
import argparse,hashlib,io,json,subprocess,sys,shutil,base64
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact
from native_device_gate import QUERY,READY
SHA=lambda b:hashlib.sha256(b).hexdigest()
BLOB=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
NATIVE='465a3e0416a4e32a55339a77a1b290f27d6ffcc1'
MAIN='0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d'
HIT='0ccc8b6fba771a7adb901e7aa16b816aaf575a51580c03861337674a8541f140'
EXPECTED=['windmill','dome-lights','dome-crown','dome-harness','deck-underside','observatory-rail','star-dial','orrery','star-beam','star-projector','pond-lamp','portal-return','library-arch','library-recess','library-ivy','library-vine','reading-lamp','observatory-library','library-east','lectern','open-journal','library-dust','brass-scope','garden-glass','garden-lamps','tomato-bed','herb-bed','garden-vines','study-lamp','desk-lamp','desk-keys','study-books','desk-mug','wall-vault','crystal-cabinet','cabinet-drawer-0','cabinet-drawer-1','cabinet-globe','pond-balustrade','stair-lamp','study-balustrade','balcony-light','pond-frog','study-palm','west-isle','sky-city','east-isle','sakura-isle','sun-banner','gallery-print','hanging-pot','desk-keyboard-left','console-shadow','media-console','lounge-media-bay','lounge-wii-console','lounge-snes-console','mountain-screen','lounge-beanbag','napping-cat','cat-dreams','lab-lining','lab-mat','server-rack']
EDITS=[
 ('src/engine/animation/room-frame-loop.js','85db24922363f12ac4200ae07ef3ed4497321d37',
  ' assignPaintCadence(objects,compactRaster);',
  ''' assignPaintCadence(objects,compactRaster);
 stage.__rackCadenceOracle=()=>{const r=objects.find(o=>o.id==='server-rack');return {compactRaster,ids:objects.map(o=>o.id),row:{id:r.id,period:r.period,offset:r.offset,density:r.density}};};'''),
 ('src/rooms/workshop/workshop.js','8129c5ca7bff6a0fc8750844b2cd2205aa58efff',
  "  source=lookup('layered-'+id);",
  '''  source=lookup('layered-'+id);
  if(id==='server-rack')source.__rackSourceOracle=(time,age)=>{
   if(!last||!Number.isFinite(time)||!Number.isFinite(age))throw Error('Rack source frame unavailable');
   const out=document.createElement('canvas');out.width=source.width;out.height=source.height;
   const saved=last;last={...last,time,age};
   try{repaintFrame(out,'effect');}finally{last=saved;}return out;
  };'''),
 ('src/engine/render/layered-editor.js','026d8ddc35af94324ebc57cd076800758bcdc34f',
  'frameLoop.start();',
  '''stage.__rackHitOracle=(clientX,clientY)=>pickRoomVisual(objects,{clientX,clientY},pond.canFeed)?.id??null;
frameLoop.start();''')]
def bundle(root,destination,reference,main,allowlist=True):
    # Exact original bundle settings, with actual resolved graph checked.
    script="""import {writeFile,readFile} from 'node:fs/promises';
const [esbuildPath,root,entry,dest,manifest]=process.argv.slice(1);
const {build}=await import(esbuildPath);
const b=await build({absWorkingDir:root,entryPoints:[entry],outfile:dest,bundle:true,format:'esm',target:'es2022',platform:'browser',minify:true,legalComments:'eof',sourcemap:false,logLevel:'warning',metafile:true,write:false});
if(manifest!=='-'){const set=new Set(JSON.parse(await readFile(manifest,'utf8')));for(const key of Object.keys(b.metafile.inputs)){if(!set.has(key.replaceAll('\\\\','/')))throw Error('Unexpected native module '+key);}}
for(const file of b.outputFiles)await writeFile(file.path,file.contents);
"""
    lib=(reference/'node_modules/esbuild/lib/main.js').resolve().as_uri()
    subprocess.run(['node','--input-type=module','-e',script,lib,str(root.resolve()),main,str(destination.resolve()),str((reference/'tools/runtime-files.json').resolve()) if allowlist else '-'],check=True)
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('reference',type=Path);p.add_argument('candidate',type=Path);p.add_argument('out',type=Path);a=p.parse_args()
    ref=a.reference.resolve();stage=a.candidate.resolve();out=a.out.resolve()
    assert subprocess.check_output(['git','-C',str(ref),'rev-parse','HEAD'],text=True).strip()==NATIVE
    assert not out.exists();out.mkdir(parents=True)
    original=out/'original';oracle=out/'oracle'
    report={'pass':False,'nativeSource':NATIVE,'instrumentedReferenceOnly':True,'physicalDeviceVerified':False,'releaseGatePass':False}
    def save():(out/'native-oracle.json').write_text(json.dumps(report,indent=2)+'\n')
    save()
    try:
        subprocess.run([sys.executable,str(ref/'tools/build_site.py'),'--output',str(original)],cwd=ref,check=True)
        info=artifact(original);report['nativeBuild']=info;assert info['revision']=='66848c480d9c' and info['main_sha256']==MAIN
        shutil.copytree(original,oracle)
        # Verify the exact uninstrumented staged-source rebundle before editing.
        dst=oracle/info['main'];bundle(oracle,dst,ref,'src/app/main.js')
        assert SHA(dst.read_bytes())==MAIN,'Original native source rebundle mismatch'
        report['originalRebundleExact']=True
        changed={}
        for path,sha,old,new in EDITS:
            file=oracle/path;raw=file.read_bytes();assert BLOB(raw)==sha,path
            s=raw.decode();assert s.count(old)==1,path
            updated=s.replace(old,new).encode();file.write_bytes(updated);changed[path]={'before':sha,'after':BLOB(updated)}
        report['instrumentation']=changed
        bundle(oracle,dst,ref,'src/app/main.js');report['instrumentedBundleSha256']=SHA(dst.read_bytes());assert report['instrumentedBundleSha256']!=MAIN
        bundle(Path.cwd(),oracle/'__rack-module.mjs',Path.cwd(),'labs/world/server-rack-motion.js',allowlist=False)
        report['adapterBundleSha256']=SHA((oracle/'__rack-module.mjs').read_bytes())
        mask=(stage/'test/server-rack-hit.bin').read_bytes();assert SHA(mask)==HIT and len(mask)==99*127
        server=server_for(oracle)
        try:
            with sync_playwright() as pw:
                browser=pw.chromium.launch(channel='chrome',headless=False)
                try:
                    page=browser.new_page(viewport={'width':1400,'height':862},device_scale_factor=1.5,reduced_motion='no-preference')
                    page.add_init_script("const original=requestAnimationFrame;window.requestAnimationFrame=f=>original(t=>{if(!window.stopFrames)f(t)})")
                    page.goto(f'http://127.0.0.1:{server.server_port}/?{QUERY}')
                    page.wait_for_function(READY,timeout=120000)
                    page.wait_for_function("document.querySelector('#layered-server-rack')?.__rackSourceOracle && document.querySelector('#layered-stage')?.__rackCadenceOracle")
                    page.wait_for_timeout(1500)
                    page.evaluate("window.stopFrames=true;document.getAnimations().forEach(a=>a.pause())")
                    result=page.evaluate("""async(mask64)=>{
 const stage=document.querySelector('#layered-stage'),rack=document.querySelector('#layered-server-rack'),r=stage.getBoundingClientRect(),mod=await import('/__rack-module.mjs');
 const mask=Uint8Array.from(atob(mask64),c=>c.charCodeAt(0)),dims=stage.__rackCadenceOracle();
 const ctx=document.createElement('canvas');ctx.width=98;ctx.height=126;const g=ctx.getContext('2d');
 const rows=[],hits=[],support=mod.rackRegions(),points=[];
 for(let i=0;i<64;i++)for(const age of [0,.5,2.6,999]){
  const time=i/10,native=rack.__rackSourceOracle(time,age);if(native.width!==98||native.height!==126)throw Error('Native source size changed');
  g.resetTransform();g.clearRect(0,0,98,126);mod.paintNativeRackLED(g,time,age);
  const a=native.getContext('2d').getImageData(0,0,98,126).data,b=g.getImageData(0,0,98,126).data;
  let peak=0,escaped=0,nonzero=0;
  for(let k=0;k<a.length;k++)peak=Math.max(peak,Math.abs(a[k]-b[k]));
  for(let k=0;k<98*126;k++)if(b[k*4+3]){nonzero++;const x=k%98,y=Math.floor(k/98);if(!support.some(([l,t,w,h])=>x>=l&&x<l+w&&y>=t&&y<t+h))escaped++;}
  rows.push({time,age,peak,escaped,nonzero});native.width=native.height=1;
 }
 for(let y=541;y<=667;y+=4)for(let x=715;x<=813;x+=4)points.push([x<813?x+.125:x,y<667?y+.125:y]);
 points.push([760,600],[809.25,550.25],[809.25,605.25],[740,650],[731,635],[813,667],[715,541],[813,541],[715,667]);
 for(const p of points){const [x,y]=p,native=stage.__rackHitOracle(r.x+x*r.width/1344,r.y+y*r.height/756),candidate=mod.rackFrontHit(mask,p,false);
  hits.push({point:p,native,candidate,pass:(native==='server-rack')===candidate});}
 return {dims,rows,hits,stage:[r.x,r.y,r.width,r.height],canvas:[rack.width,rack.height]};
}""",base64.b64encode(mask).decode())
                    report.update(result);save()
                    assert result['stage']==[28,53,1344,756] and result['canvas']==[98,126]
                    assert result['dims']['compactRaster'] and result['dims']['ids'][:64]==EXPECTED
                    assert result['dims']['row']=={'id':'server-rack','period':4000/60,'offset':2000/60,'density':1}
                    assert len(result['rows'])==256 and all(x['peak']==x['escaped']==0 for x in result['rows'])
                    assert all(x['pass'] for x in result['hits']),[x for x in result['hits'] if not x['pass']]
                finally:browser.close()
        finally:server.shutdown();server.server_close()
        report.update({'pass':True,'mailTransientOverlapQualified':False,'hitMode':'native rest only'});save()
    except Exception as e:report['error']=str(e);save();raise
if __name__=='__main__':main()
