"""Build an isolated exact-revision authored-source replay diagnostic."""
import argparse,io,json,subprocess,tarfile
from pathlib import Path
from tempfile import TemporaryDirectory
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1]);p.add_argument('--commit',required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args()
root=a.root.resolve();output=a.output.resolve();commit=subprocess.check_output(['git','rev-parse',a.commit],cwd=root,text=True).strip()
with TemporaryDirectory(prefix='realm-source-replay-',dir=root.parent) as temp:
    work=Path(temp);archive=subprocess.check_output(['git','archive',commit],cwd=root)
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:tar.extractall(work,filter='data')
    (work/'node_modules').symlink_to(root/'node_modules',target_is_directory=True)
    editor=work/'src/engine/render/layered-editor.js';s=editor.read_text()
    hook='const frameLoop=createRoomFrameLoop('
    assert s.count(hook)==1
    s=s.replace(hook,'''// Test-only: author the same source IDs and simulation poses in both builds.
stage.realmDiagnosticPaint=(ids,t,age=100)=>ids.map(id=>{
 const o=visuals.get(id);if(!o||o.c.hidden)throw Error('Replay source unavailable: '+id);
 paint(o,t,age);return id;
});
'''+hook)
    editor.write_text(s)
    presentation=work/'src/engine/render/scene-v2/presentation.js';s=presentation.read_text()
    hook=' return {beforeHide:noOp,beforePaint:noOp,update:noOp};'
    assert s.count(hook)==1
    s=s.replace(hook,''' // Test-only exact source replay: no production scheduler or wall-clock FPS claim.
 stage.realmDiagnosticDraw=()=>{
  if(!active||!registry||!backend||registry.poll(performance.now())||backend.needsRebuild?.())throw Error('Replay graph changed');
  const before=backend.retainedStats(),result=backend.render(),after=backend.retainedStats();
  return {...result,vertexBytes:after.vertexBytes-before.vertexBytes,vertexUpdates:after.vertexUpdates-before.vertexUpdates};
 };
'''+hook)
    presentation.write_text(s)
    subprocess.run(['python',str(work/'tools/build_site.py'),'--output',str(output)],cwd=work,check=True)
    print(json.dumps({'sourceCommit':commit,'artifact':json.loads((output/'build-info.json').read_text()),'output':str(output)}))
