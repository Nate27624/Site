"""Trace diagnostics split long tasks at marks without double attribution."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from trace_scene import startup_phase_summary

marks=[{'name':'room','time':100},{'name':'house','time':20}]
tasks=[{'start':10,'duration':50},{'start':90,'duration':30}]
phases=startup_phase_summary(marks,tasks,140)
assert [(p['from'],p['to']) for p in phases]==[
    ('navigation','house'),('house','room'),('room','sample-end')]
assert [p['long_task_overlap_ms'] for p in phases]==[10,50,20]
assert sum(p['long_task_overlap_ms'] for p in phases)==80
# Exclude marks outside the sample; clip a task overlapping sample end.
phases=startup_phase_summary([{'name':'first','time':0},{'name':'late','time':900}],
                             [{'start':90,'duration':50}],100)
assert len(phases)==1 and phases[0]['long_task_overlap_ms']==10
assert startup_phase_summary([],[],100)[0]['long_task_overlap_ms']==0
print('Startup phase attribution preserves complete elapsed and clipped long-task overlap.')
