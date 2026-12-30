// Canonical authored placement for independent foundation images. Room-local
// visuals supply their own boxes through the visual registry. Neither a CSS
// selector nor a renderer backend owns the authored stacking relationship.
export const BASE_BOXES=Object.freeze({
 kitchen:[27,0,523,424],sofa:[315,326,361,139],rug:[312,426,356,121],
 'coffee-table':[425,405,158,114],workstation:[861,333,273,111],
 'desk-monitors':[907,301,177,66],'desk-chair':[957,377,73,92],
 'potted-plant':[1273,379,52,60],'blossom-tree':[20,320,211,196],
 'koi-pond':[12,484,448,256],'stair-rail-left':[497,476,190,236],
 'stair-rail-right':[658,472,150,211],'terrace-fence':[520,195,330,137],rocket:[900,40,250,88]
});
for(const b of Object.values(BASE_BOXES))Object.freeze(b);

// Back-to-front constraints, named by the anchor that must cover the listed
// visuals. The list order is also authored and significant within each anchor.
export const BEFORE_ANCHOR=Object.freeze({
 'garden-vines':['garden-carpet','reading-chair','garden-table','tea-light','garden-blooms'],
 'library-dust':['sofa','napping-cat','cat-dreams','coffee-table'],
 'study-balustrade':['balcony-palm'],house:['dome-lights','deck-underside'],
 dome:['west-isle','east-isle','sky-city','sakura-isle','dome-crown'],
 'blossom-tree':['sun-banner','pond-bank-weathering','cherry-soil'],
 'koi-pond':['cherry-soil-apron'],
 workstation:['study-rug','monitor-glow','gallery-print','hanging-pot'],
 'potted-plant':['wall-vault','portrait'],orrery:['dome-harness'],
 'desk-chair':['desk-keyboard-left']
});
for(const children of Object.values(BEFORE_ANCHOR))Object.freeze(children);

// Stable, explicit back-to-front traversal. Refuse duplicate ownership or a
// missing anchor instead of silently losing an object during layout changes.
export function resolveLayerOrder(baseOrder,before=BEFORE_ANCHOR){
 const ids=new Set(baseOrder),owners=new Map(),visiting=new Set(),visited=new Set(),order=[];
 if(ids.size!==baseOrder.length)throw new Error('Duplicate scene layer ID');
 for(const [anchor,children] of Object.entries(before)){
  if(!ids.has(anchor))throw new Error('Unknown layer anchor: '+anchor);
  for(const id of children){
   if(!ids.has(id))throw new Error('Unknown layer: '+id);
   if(owners.has(id))throw new Error('Multiple layer anchors: '+id);
   owners.set(id,anchor);
  }
 }
 function visit(id){
  if(visiting.has(id))throw new Error('Cyclic layer constraint: '+id);
  if(visited.has(id))return;
  visiting.add(id);
  for(const child of before[id]||[])visit(child);
  visiting.delete(id);visited.add(id);order.push(id);
 }
 for(const id of baseOrder)if(!owners.has(id))visit(id);
 if(order.length!==baseOrder.length)throw new Error('Cyclic or disconnected layer constraints');
 return order;
}
export function createLayeredLayout({registeredBounds,hasKitchen}){
 const base=Object.fromEntries(Object.entries(BASE_BOXES).filter(([id])=>id!=='kitchen'||hasKitchen).map(([id,b])=>[id,[...b]]));
 const boxes={...registeredBounds,...base};
 const originalOrder=['dome','rocket','house','greenhouse',...(hasKitchen?['kitchen']:[]),
  'rug','rails','player-fx','sofa','workstation','coffee-table','desk-monitors','desk-chair',
  'potted-plant','blossom-tree','koi-pond','terrace-fence',...Object.keys(registeredBounds),
  'stair-rail-left','stair-rail-right'];
 const order=resolveLayerOrder(originalOrder);
 return {boxes,order,depthById:new Map(order.map((id,index)=>[id,(index+1)*10]))};
}
