"""A touch diagnostic cannot certify with incomplete or outlier-regressing pairs."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from renderer_acceptance_metrics import touch_checks,touch_gate

p=dict(first_present_ms=10,over_100ms=0,worst_ms=32,p95_ms=17,p99_ms=25,fps=60)
row=dict(profile='phone',trial=0,cache='cold',ready_ms=800,trace={k:dict(presentation=dict(p)) for k in ['startup','idle','feed','overlap','quiet']},errors=[],fallbacks=[],checks=dict.fromkeys(['room_ready','shared_ready','pond_feed','menu_open','menu_close'],True),final={'scene':{'active':True}})
row['failures']=touch_checks(row)
assert not row['failures']
short=[dict(row,trial=i,cache=c) for i in range(2) for c in ('cold','warm')]
assert not touch_gate(short,['phone'],2)['phone']['lab_gate_pass']
full=[dict(row,trial=i,cache=c) for i in range(5) for c in ('cold','warm')]
assert touch_gate(full,['phone'],5)['phone']['lab_gate_pass']
regressed=dict(row,trace=dict(row['trace'],feed={'presentation':dict(p,worst_ms=130)}))
assert any('feed worst' in f for f in touch_checks(regressed))
assert not touch_gate(full+full[:1],['phone'],5)['phone']['lab_gate_pass']
assert any('correctness' in f for f in touch_checks(dict(row,checks={})))
print('Touch gate rejects incomplete pairs, duplicate trials, interaction failures and long frame gaps.')
