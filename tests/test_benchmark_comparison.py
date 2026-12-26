"""Synthetic CPU sensitivity reports cannot be resumed across differing rates."""
from pathlib import Path
from tempfile import TemporaryDirectory
from argparse import ArgumentTypeError
from unittest.mock import patch
import json
import sys

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from benchmark_scene import cpu_rate
from compare_scene import compare,summarize,variant

for value in ('1','1.5',10):
    assert cpu_rate(value)==float(value)
for value in (0,.5,11,'nan','inf','invalid'):
    try:cpu_rate(value)
    except ArgumentTypeError:pass
    else:raise AssertionError(value)

def samples():
    return [
        {'cache':mode,'startup':{'max_gap_ms':100},'idle':{'fps':30,'max_ms':60,'sample_ok':True},
         'pointer':{'fps':20,'max_ms':140,'sample_ok':True},
         'settled':{'kitchen_presented_ms':5000},'canvases':{},'pointer_events':600,
         'idle_long_tasks':[],'pointer_long_tasks':[{},{}],'errors':[]}
        for mode in ('cold','warm')]

with TemporaryDirectory() as temp:
    p=Path(temp)
    for name in ('base','candidate'):(p/name).mkdir()
    specs=[variant(f'{name}={p/name}') for name in ('base','candidate')]
    commands=[]
    def fake_run(command,check):
        assert check is False
        folder=Path(command[command.index('--output')+1]);folder.mkdir(parents=True)
        rate=float(command[command.index('--cpu-throttle')+1]);commands.append(rate)
        (folder/'metrics.json').write_text(json.dumps({'profiles':{'windows':samples()},'environment':{'cpu_throttle':rate}}))
        return type('Result',(),{'returncode':0})()
    with patch('compare_scene.subprocess.run',fake_run):
        compare(specs,p/'report','windows',1,15000,cpu_throttle=1.5)
        assert commands==[1.5,1.5],commands
        report=json.loads((p/'report/comparison.json').read_text())
        assert report['cpu_throttle']==1.5 and report['complete']
        median=report['medians']['base']['warm']
        assert (median['pointer_events'],median['pointer_long_tasks'],median['idle_long_tasks'],
                median['startup_max_gap_ms'],median['pointer_max_ms'],median['kitchen_presented_ms'])==(600,2,0,100,140,5000)
        # A completed report is a valid no-op resume, not a KeyError.
        compare(specs,p/'report','windows',1,15000,cpu_throttle=1.5,resume=True)
        assert commands==[1.5,1.5]
        try:compare(specs,p/'report','windows',1,15000,cpu_throttle=1,resume=True)
        except ValueError as exc:assert 'cpu_throttle' in str(exc)
        else:raise AssertionError('Should reject a changed slowdown')
        # Historical reports with no rate implicitly used 1.
        compare(specs,p/'legacy','windows',1,15000)
        historic=json.loads((p/'legacy/comparison.json').read_text())
        historic.pop('cpu_throttle')
        for environment in historic['environments']:environment.pop('cpu_throttle')
        (p/'legacy/comparison.json').write_text(json.dumps(historic))
        try:compare(specs,p/'legacy','windows',1,15000,cpu_throttle=1.5,resume=True)
        except ValueError as exc:assert 'cpu_throttle' in str(exc)
        else:raise AssertionError('Legacy report is unthrottled')
        compare(specs,p/'legacy','windows',1,15000,cpu_throttle=1,resume=True)
        assert commands==[1.5,1.5,1,1]
    # Optional metrics remain unknown, not fabricated zeros.
    old=samples()
    for row in old:
        for key in ('settled','idle_long_tasks','pointer_long_tasks','pointer_events'):row.pop(key)
    median=summarize({'old':old})['old']['warm']
    assert all(median[k] is None for k in ('kitchen_presented_ms','pointer_long_tasks','idle_long_tasks','pointer_events'))
print('CPU throttle validation, comparison identity, task/frame medians and complete resume passed.')
