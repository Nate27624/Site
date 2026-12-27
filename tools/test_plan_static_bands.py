from plan_static_bands import solve
def r(id,rect,fixed=True):return dict(uid=id,id=id,rect=rect,fixed=fixed)
def test():
 # Disjoint dynamic rows do not force static plate splits.
 rows=[r('a',[0,0,2,2]),r('d',[9,9,11,11],False),r('b',[1,1,3,3])]
 p=solve(rows);assert p['plates']==1 and p['netSurfaceSavings']==1,p
 # An overlapping dynamic source must stay between two static sources.
 rows=[r('a',[0,0,3,3]),r('d',[1,1,2,2],False),r('b',[0,0,3,3])]
 p=solve(rows);assert p['plates']==2,p
 # Overlapping static precedence propagates even if one fixed item does
 # not touch the intervening barrier itself.
 rows=[r('a',[0,0,4,4]),r('d',[3,3,5,5],False),r('b',[0,0,2,2]),r('c',[2,2,4,4])]
 p=solve(rows);assert p['plates']==2 and p['orderVerified'],p
 # A full-screen player/depth barrier cannot be crossed.
 p=solve([r('a',[0,0,1,1]),r('player',[0,0,100,100],False),r('b',[8,8,9,9])]);assert p['plates']==2,p
 # Empty/static-only/dynamic-only cases.
 assert solve([])['plates']==0 and solve([r('a',[0,0,1,1])])['plates']==1
 assert solve([r('d',[0,0,1,1],False)])['plates']==0
 print('Nonoverlap painter intervals preserve every overlapping original pair.')
if __name__=='__main__':test()
