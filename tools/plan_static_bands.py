"""Find minimum nonoverlapping static painter bands for a measured scene.

This is a proposal, not a renderer. Dynamic bounds must include all future
movement and every non-raster depth barrier. Observed stability alone is not
a proof of permanent immutability. Exact source geometry is still required.
"""
from itertools import combinations

def overlaps(a,b):
 return a[0]<b[2] and b[0]<a[2] and a[1]<b[3] and b[1]<a[3]

def solve(rows):
 """Rows in original painter order; rect is [left,top,right,bottom].
    Dynamic/unknown/depth barrier rows stay in their original relative order.
    Static rows may move across disjoint rows, never an overlapping row.
 """
 dynamic=[r for r in rows if not r['fixed']]
 originals={r['uid']:i for i,r in enumerate(rows)}
 assert len(originals)==len(rows)
 fixed=[r for r in rows if r['fixed']]
 bounds=[]
 for r in fixed:
  i=originals[r['uid']]
  lo=max([j+1 for j,d in enumerate(dynamic) if originals[d['uid']]<i and overlaps(r['rect'],d['rect'])],default=0)
  hi=min([j for j,d in enumerate(dynamic) if originals[d['uid']]>i and overlaps(r['rect'],d['rect'])],default=len(dynamic))
  bounds.append([lo,hi])
 # A fixed predecessor cannot land after an overlapping fixed successor.
 # Propagate their allowed interval bounds in the original DAG order.
 for j,b in enumerate(fixed):
  for i,a in enumerate(fixed[:j]):
   if overlaps(a['rect'],b['rect']):bounds[j][0]=max(bounds[j][0],bounds[i][0])
 for i in reversed(range(len(fixed))):
  for j in range(i+1,len(fixed)):
   if overlaps(fixed[i]['rect'],fixed[j]['rect']):bounds[i][1]=min(bounds[i][1],bounds[j][1])
 assert all(lo<=hi for lo,hi in bounds),bounds
 # Minimum interval stabbing: choose the least upper endpoint of any
 # unserved interval; this is optimal for the set of intervals.
 gaps=[]
 for lo,hi in sorted(bounds,key=lambda b:(b[1],b[0])):
  if not gaps or gaps[-1]<lo:gaps.append(hi)
 grouped={g:[] for g in gaps};placement={}
 for r,(lo,hi) in zip(fixed,bounds):
  gap=next(g for g in gaps if lo<=g<=hi)
  placement[r['uid']]=gap;grouped[gap].append(r)
 # Reconstruct exact proposed painter order, then explicitly verify every
 # surviving pair that overlaps remains in its original order.
 output=[]
 for i in range(len(dynamic)+1):
  output+=grouped.get(i,[])
  if i<len(dynamic):output.append(dynamic[i])
 rank={r['uid']:i for i,r in enumerate(output)}
 for i,a in enumerate(rows):
  for b in rows[i+1:]:
   assert not overlaps(a['rect'],b['rect']) or rank[a['uid']]<rank[b['uid']],(a['uid'],b['uid'])
 bands=[]
 for gap,rs in grouped.items():
  l=min(r['rect'][0] for r in rs);t=min(r['rect'][1] for r in rs);rr=max(r['rect'][2] for r in rs);b=max(r['rect'][3] for r in rs)
  bands.append({'gap':gap,'members':[r['uid'] for r in rs],'labels':[r['id'] for r in rs],'box':[l,t,rr,b],'area':(rr-l)*(b-t)})
 return {'fixed':len(fixed),'dynamicOrBarriers':len(dynamic),'plates':len(gaps),'netSurfaceSavings':len(fixed)-len(gaps),'bands':bands,'orderVerified':True}
