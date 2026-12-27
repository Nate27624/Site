"""Exercise the exact proposed Pages staging steps without deploying anything.

Run the reviewed old and proposed staging programs from their pinned workflow
files against separately built immutable artifacts. Every pre-existing file
must remain byte-for-byte identical. The only permitted additions are the two
explicit opt-in paths. This never calls a Pages upload or deployment action.
"""
import argparse
import hashlib
import json
import shutil
import subprocess
import sys
import textwrap
from pathlib import Path

def embedded_python(workflow, sentinel):
    lines=workflow.read_text(encoding='utf-8').splitlines()
    starts=[i for i,line in enumerate(lines) if line.strip()=="python - <<'PY'" and i+1<len(lines) and lines[i+1].strip()==sentinel]
    if len(starts)!=1:
        raise ValueError(f'Expected unique reviewed block: {sentinel}')
    i=starts[0]
    indent=len(lines[i])-len(lines[i].lstrip())
    end=next(j for j in range(i+1,len(lines)) if lines[j]==' '*indent+'PY')
    code=textwrap.dedent('\n'.join(lines[i+1:end]))+'\n'
    compile(code, str(workflow), 'exec')
    return code

def inventory(root):
    return {p.relative_to(root).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(root.rglob('*')) if p.is_file()}

def run(code,cwd):
    subprocess.run([sys.executable,'-c',code],cwd=cwd,check=True)

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--baseline-workflow',type=Path,required=True)
p.add_argument('--proposal-workflow',type=Path,required=True)
p.add_argument('--staging-dir',type=Path,required=True)
p.add_argument('--out',type=Path,required=True)
p.add_argument('--smoke',action='store_true')
a=p.parse_args()
stage=a.staging_dir.resolve()
base=a.baseline_workflow.resolve()
proposal=a.proposal_workflow.resolve()
out=a.out.resolve()
for n in ('_site','_preview','_gpu','_next'):
    assert (stage/n/'build-info.json').is_file(),n
snapshot=stage/'_production_snapshot'
if snapshot.exists():
    raise ValueError('Use fresh staging directory')
shutil.copytree(stage/'_site',snapshot)
old=embedded_python(base,'from pathlib import Path')
new=embedded_python(proposal,'from pathlib import Path')
run(old,stage)
prior=inventory(stage/'_site')
shutil.rmtree(stage/'_site')
shutil.copytree(snapshot,stage/'_site')
run(new,stage)
after=inventory(stage/'_site')
missing=sorted(set(prior)-set(after))
changed=sorted(k for k in prior if k in after and prior[k]!=after[k])
added=sorted(set(after)-set(prior))
unexpected=[k for k in added if not k.startswith(('test/','next/'))]
result={'baselineWorkflowSha256':hashlib.sha256(base.read_bytes()).hexdigest(),
        'proposalWorkflowSha256':hashlib.sha256(proposal.read_bytes()).hexdigest(),
        'oldFileCount':len(prior),'newFileCount':len(after),'addedFileCount':len(added),
        'missing':missing,'changed':changed,'unexpected':unexpected,
        'routes':{n:json.loads((stage/'_site'/n/'build-info.json').read_text()) for n in ('.','beta','gpu','next')},
        'newRedirect':(stage/'_site/test/index.html').read_text(),
        'deploymentPerformed':False}
out.parent.mkdir(parents=True,exist_ok=True)
out.write_text(json.dumps(result,indent=2))
assert not missing and not changed and not unexpected and 'test/index.html' in added and 'next/build-info.json' in added,result
assert 'batch=scene-v2-sharp-gpu-composite' in result['newRedirect'] and 'canvas2d=scene' in result['newRedirect']
print(json.dumps(result,indent=2),flush=True)
if a.smoke:
    run(embedded_python(proposal,'from functools import partial'),stage)
    result['embeddedSmokePassed']=True
    out.write_text(json.dumps(result,indent=2))
