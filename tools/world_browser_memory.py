"""Process-resident memory for exact CDP-reported Chrome process IDs.

RSS can include shared memory more than once. USS is private resident
memory; PSS apportions shared memory when exposed by the host. Do not
equate any one of them to just decoded textures or physical laptop RAM.
"""
import json,sys
import psutil
processes=json.load(sys.stdin);rows=[]
for p in processes:
 row={'id':p['id'],'kind':p['type']}
 try:
  proc=psutil.Process(int(p['id']))
  info=proc.memory_info();row.update(rss=info.rss,uss=None,pss=None)
  try:
   full=proc.memory_full_info();row.update(rss=full.rss,uss=getattr(full,'uss',None),pss=getattr(full,'pss',None))
  except (psutil.NoSuchProcess,psutil.ZombieProcess,psutil.AccessDenied) as e:
   row['fullInfoError']=type(e).__name__
 except (psutil.NoSuchProcess,psutil.ZombieProcess,psutil.AccessDenied) as e:
  row.update(error=type(e).__name__,rss=None,uss=None,pss=None)
 rows.append(row)
def group(rs):
 return {'count':len(rs),**{k:sum(r[k] for r in rs) if all(r[k] is not None for r in rs) else None for k in ('rss','uss','pss')}}
print(json.dumps({'processes':rows,'totals':group(rows),'renderer':group([r for r in rows if r['kind']=='renderer']),'gpu':group([r for r in rows if r['kind'].lower()=='gpu'])}))
