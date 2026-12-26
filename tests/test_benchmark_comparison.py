"""Synthetic CPU sensitivity reports cannot be resumed across differing rates."""
from pathlib import Path
from tempfile import TemporaryDirectory
from argparse import ArgumentTypeError
from unittest.mock import patch
import json
import sys

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from benchmark_scene import cpu_rate,validate_input_protocol,pointer_route
from compare_scene import compare,summarize,variant

for value in ('1','1.5',10):
    assert cpu_rate(value)==float(value)
for value in (0,.5,11,'nan','inf','invalid'):
    try:cpu_rate(value)
    except ArgumentTypeError:pass
    else:raise AssertionError(value)

assert pointer_route({'x':0,'y':0,'width':1000,'height':1000},0)==(480,630)
validate_input_protocol('trusted','parked',['windows'])
for protocol in [('trusted','hidden',['phone']),('synthetic','parked',['phone']),('broken','hidden',['windows'])]:
    try:validate_input_protocol(*protocol)
    except ValueError:pass
    else:raise AssertionError(protocol)

def samples():
    return [
        {'cache':mode,'startup':{'max_gap_ms':100,'scene_check':{'check_ms':2300,'max_gap_ms':130,'long_tasks':3,'longest_task_ms':67}},'idle':{'fps':30,'max_ms':60,'sample_ok':True},
         'pointer':{'fps':20,'max_ms':140,'sample_ok':True},
         'settled':{'kitchen_presented_ms':5000,'check':{'check_ms':5200,'max_gap_ms':160}},'canvases':{},'pointer_events':600,'pointer_issued':650,'pointer_untrusted':0,'pointer_input_ok':True,
         'idle_long_tasks':[],'pointer_long_tasks':[{},{}],'errors':[]}
        for mode in ('cold','warm')]

with TemporaryDirectory() as temp:
    p=Path(temp)
    for name in ('base','candidate'):(p/name).mkdir()
    specs=[variant(f'{name}={p/name}') for name in ('base','candidate')]
    commands=[];protocols=[]
    def fake_run(command,check):
        assert check is False
        folder=Path(command[command.index('--output')+1]);folder.mkdir(parents=True)
        rate=float(command[command.index('--cpu-throttle')+1]);commands.append(rate)
        pointer=command[command.index('--pointer-mode')+1];idle=command[command.index('--idle-pointer')+1];protocols.append((pointer,idle))
        (folder/'metrics.json').write_text(json.dumps({'profiles':{'windows':samples()},'environment':{'cpu_throttle':rate,'pointer_mode':pointer,'idle_pointer':idle}}))
        return type('Result',(),{'returncode':0})()
    with patch('compare_scene.subprocess.run',fake_run):
        compare(specs,p/'report','windows',1,15000,cpu_throttle=1.5)
        assert commands==[1.5,1.5],commands
        report=json.loads((p/'report/comparison.json').read_text())
        assert report['cpu_throttle']==1.5 and report['complete']
        median=report['medians']['base']['warm']
        assert (median['pointer_events'],median['pointer_long_tasks'],median['idle_long_tasks'],
                median['startup_max_gap_ms'],median['pointer_max_ms'],median['kitchen_presented_ms'])==(600,2,0,100,140,5000)
        assert (median['pointer_issued'],median['pointer_untrusted'],median['scene_check_ms'],median['scene_check_max_gap_ms'],median['scene_check_long_tasks'],median['scene_check_longest_task_ms'],median['settle_check_ms'],median['settle_check_max_gap_ms'])==(650,0,2300,130,3,67,5200,160)
        assert protocols==[('synthetic','hidden')]*2
        # A completed report is a valid no-op resume, not a KeyError.
        compare(specs,p/'report','windows',1,15000,cpu_throttle=1.5,resume=True)
        assert commands==[1.5,1.5]
        try:compare(specs,p/'report','windows',1,15000,cpu_throttle=1,resume=True)
        except ValueError as exc:assert 'cpu_throttle' in str(exc)
        else:raise AssertionError('Should reject a changed slowdown')
        for field,kwargs in [('pointer_mode',{'pointer_mode':'trusted'}),('idle_pointer',{'idle_pointer':'parked'})]:
            try:compare(specs,p/'report','windows',1,15000,cpu_throttle=1.5,resume=True,**kwargs)
            except ValueError as exc:assert field in str(exc)
            else:raise AssertionError('Should reject changed '+field)
        # Historical reports with no rate implicitly used 1.
        compare(specs,p/'legacy','windows',1,15000)
        historic=json.loads((p/'legacy/comparison.json').read_text())
        for key in ('cpu_throttle','pointer_mode','idle_pointer'):
            historic.pop(key)
            for environment in historic['environments']:environment.pop(key)
        (p/'legacy/comparison.json').write_text(json.dumps(historic))
        try:compare(specs,p/'legacy','windows',1,15000,cpu_throttle=1.5,resume=True)
        except ValueError as exc:assert 'cpu_throttle' in str(exc)
        else:raise AssertionError('Legacy report is unthrottled')
        compare(specs,p/'legacy','windows',1,15000,cpu_throttle=1,resume=True)
        assert commands==[1.5,1.5,1,1]
        compare(specs,p/'trusted','windows',1,15000,cpu_throttle=1.5,pointer_mode='trusted',idle_pointer='parked')
        assert protocols[-2:]==[('trusted','parked')]*2
    # Optional metrics remain unknown, not fabricated zeros.
    old=samples()
    for row in old:
        for key in ('settled','idle_long_tasks','pointer_long_tasks','pointer_events','pointer_issued','pointer_untrusted'):row.pop(key)
    for row in old:row['startup'].pop('scene_check')
    median=summarize({'old':old})['old']['warm']
    assert all(median[k] is None for k in ('kitchen_presented_ms','pointer_long_tasks','idle_long_tasks','pointer_events','pointer_issued','pointer_untrusted','scene_check_max_gap_ms','settle_check_ms'))
    invalid=samples();invalid[0]['pointer_input_ok']=False
    assert not summarize({'bad':invalid})['bad']['cold']['all_samples_ok']
print('CPU/input protocol validation, comparison identity, task/frame medians and complete resume passed.')
