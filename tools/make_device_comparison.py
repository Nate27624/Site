"""Build a local-only A/B preview from the original v249 and a staged candidate.

The candidate bytes stay exact. The reference's renderer and assets stay exact;
only its HTML shell gets the preview-only opt-in measure loader.
The two sites run on separate loopback origins, so preference and cache state
do not leak between the reference and candidate.
"""
import argparse
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT=Path(__file__).resolve().parents[1]
TEMPLATES=ROOT/'tools/device_preview'
LOADER_TAG=b'\n<script src="diagnostic/measure-loader.js"></script>'
FIXED_TIMESTAMP=(2026,12,22,0,0,0)


def baseline_diagnostics(index:bytes):
    if LOADER_TAG in index or b'realmMeasurement' in index or b'measure-loader.js' in index:
        raise ValueError('The v249 reference needs its original HTML, not another diagnostic build.')
    # v249 first sets the layered route, then selects the compact/detail
    # profile. Start measurement immediately after these parser scripts.
    first=index.find(b'</script>')
    second=index.find(b'</script>',first+len(b'</script>'))
    if first<0 or second<0 or b'layered-home' not in index[:first]:
        raise ValueError('Expected original v249 parser route/profile scripts.')
    end=second+len(b'</script>')
    index=index[:end]+LOADER_TAG+index[end:]
    sources=ROOT/'src/app'
    loader=(sources/'measure-loader.js').read_text(encoding='utf-8')
    ready="const ready=stage?.dataset.scenePainted==='true';"
    if ready not in loader:raise ValueError('Candidate readiness loader changed; review the reference adapter.')
    loader=loader.replace(ready,'''// v249 predates the complete scene mark. Use the same readiness gates
  // as the repeated A/B benchmark; renderer and images are unchanged.
  const ready=stage?.dataset.roomPainted==='true'&&
   !!document.querySelector('#arched-kitchen [data-kitchen-part="gateway-stonework"]')&&
   (stage.dataset.furnitureReady==='true'||(document.querySelector('#layered-status')?.textContent||'').includes('14/14 scene object layers'));''')
    module=(sources/'device-measurement.js').read_text(encoding='utf-8')
    import_line="import {selectedRuntimeOptions,requestedRuntimeOptions,runtimePreset} from './runtime-options.js';\n"
    if import_line not in module:raise ValueError('Candidate measurement module changed; review the reference adapter.')
    module=module.replace(import_line,'',1)
    start=module.index('function environment(){')
    end=module.index('// Run only when',start)
    module=module[:start]+'''function environment(){
 const root=document.documentElement,params=new URLSearchParams(location.search);
 return {revision:'v249-reference',platform:navigator.userAgentData?.platform||navigator.platform,
  brands:navigator.userAgentData?.brands??null,logicalProcessors:navigator.hardwareConcurrency??null,
  viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},renderProfile:root.dataset.sceneRender,
  reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,visibility:document.visibilityState,
  preset:'v249-reference',flags:Object.fromEntries(params),requestedFlags:Object.fromEntries(params),
  diagnostic:'v249 original staged scene with preview-only measurement loader'};
}
'''+module[end:]
    marker='return {timedOut:probe.timedOut,backgrounded:probe.backgrounded,completeMs:probe.finished,'
    if marker not in module:raise ValueError('Candidate startup report changed; review the reference adapter.')
    module=module.replace(marker,'return {readinessRule:"v249 room paint + native kitchen + 14 object layers",timedOut:probe.timedOut,backgrounded:probe.backgrounded,completeMs:probe.finished,',1)
    return index,loader.encode('utf-8'),module.encode('utf-8')


def build(baseline:Path,candidate:Path,output:Path):
    baseline,candidate,output=(p.resolve() for p in (baseline,candidate,output))
    if baseline==candidate or output.is_relative_to(baseline) or output.is_relative_to(candidate):
        raise ValueError('Use distinct staged inputs and keep the ZIP outside both stage directories.')
    if not (baseline/'engine/layered-editor.js').is_file() or not (baseline/'index.html').is_file():
        raise ValueError('Expected original staged v249 reference with the legacy engine layout.')
    if not (candidate/'.realm-build').is_file() or not (candidate/'index.html').is_file():
        raise ValueError('Expected an allowlisted built candidate, not a source checkout.')
    index,loader,module=baseline_diagnostics((baseline/'index.html').read_bytes())
    output.parent.mkdir(parents=True,exist_ok=True)
    def add(z,name,data):
        item=ZipInfo(name,date_time=FIXED_TIMESTAMP)
        item.create_system=3;item.compress_type=ZIP_DEFLATED;item.external_attr=0o100644<<16
        z.writestr(item,data,compress_type=ZIP_DEFLATED,compresslevel=6)
    with NamedTemporaryFile(prefix='.device-preview-',suffix='.zip',dir=output.parent,delete=False) as handle:
        temp=Path(handle.name)
    try:
        with ZipFile(temp,'w') as z:
            for name in ('README.txt','Start-Preview.cmd','preview_server.py'):
                data=(TEMPLATES/name).read_bytes()
                # Preserve Windows batch-file line endings regardless of
                # the Git checkout's core.autocrlf or generator OS.
                if name.endswith('.cmd'):data=data.replace(b'\r\n',b'\n').replace(b'\n',b'\r\n')
                add(z,name,data)
            for name,stage in (('candidate',candidate),('baseline',baseline)):
                for p in sorted(stage.rglob('*'),key=lambda path:path.relative_to(stage).as_posix()):
                    if not p.is_file():continue
                    if p.is_symlink():raise ValueError('Staged input must not contain symbolic links.')
                    rel=p.relative_to(stage).as_posix()
                    data=index if name=='baseline' and rel=='index.html' else p.read_bytes()
                    add(z,name+'/'+rel,data)
            add(z,'baseline/diagnostic/measure-loader.js',loader)
            add(z,'baseline/diagnostic/device-measurement.js',module)
        with ZipFile(temp) as z:
            corrupt=z.testzip()
            if corrupt:raise ValueError('Corrupt ZIP member: '+corrupt)
            count=len(z.namelist())
        temp.replace(output)
        return count
    finally:
        temp.unlink(missing_ok=True)



def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--baseline',required=True,type=Path)
    p.add_argument('--candidate',required=True,type=Path)
    p.add_argument('--output',required=True,type=Path)
    a=p.parse_args()
    n=build(a.baseline,a.candidate,a.output)
    print(f'Packed {n} local preview files into {a.output}')


if __name__=='__main__':main()
