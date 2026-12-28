// A direct retained compound node keeps its original authoring surface for
// the native backend, but the GPU uses retained child texture handles and
// local-space quads. Each child preserves the parent's stacking position.
export function projectPartQuad(parentGeometry,local){
 const [x0,y0,x1,y1,x2,y2]=parentGeometry;
 return local.flatMap((u,i)=>i%2===0?[x0+(x1-x0)*u+(x2-x0)*local[i+1],y0+(y1-y0)*u+(y2-y0)*local[i+1]]:[]);
}
const same=(a,b)=>a?.length===b?.length&&a.every((v,i)=>Math.abs(v-b[i])<1e-5);
export function createDirectComposite(parent,provider,graph){
 const parts=provider?.parts?.();if(!parts?.length||parts.some(p=>!p.source?.width||!p.source?.height||typeof p.quad!=='function'))return null;
 // Establish texture identity in one pass. Mutable children own exclusive
 // handles; immutable artwork may be shared by any number of ordered quads.
 const textureKeys=new Map(),mutable=new Set(),partIds=new Set();
 for(const [i,part] of parts.entries()){
  if(typeof part.id!=='string'||partIds.has(part.id)||part.update&&typeof part.update!=='function'||mutable.has(part.source)||part.update&&textureKeys.has(part.source))return null;
  partIds.add(part.id);if(part.update)mutable.add(part.source);
  if(!textureKeys.has(part.source))textureKeys.set(part.source,parent.id+'/texture-'+i);
 }
 const sourceRevision=provider.revision?.();
 const children=parts.map((part,i)=>{
  return {id:parent.id+'#'+part.id,textureId:textureKeys.get(part.source),element:part.source,definition:parent.definition,root:null,registered:true,
  w:part.source.width,h:part.source.height,revision:0,geometryRevision:0,partOrder:i,part,visible:false};});
 function synchronize(){
  let changed=false;const frame=provider.frame();
  for(const child of children){
   const local=child.part.quad(frame),geometry=projectPartQuad(parent.geometry,local),order=child.z!==parent.z||child.localZ!==parent.localZ||child.nestedZ!==parent.nestedZ||child.order!==parent.order;
   child.parentGeometry=parent.geometry;
   const alpha=parent.alpha*Math.max(0,Math.min(1,child.part.alpha?.(frame)??1)),shown=parent.visible&&(child.part.visible?.(frame)??true)&&alpha>0,visible=child.visible!==shown;
   if(shown&&child.part.update){
    const revision=child.part.update(frame);
    if(revision!==child.paintRevision){child.paintRevision=revision;child.revision++;graph.textureChanged(child);changed=true;}
   }
   if(order||visible||child.alpha!==alpha||child.grade!==parent.grade||!same(child.geometry,geometry)||!same(child.parentLocal,local)){
    Object.assign(child,{geometry,parentLocal:local,z:parent.z,localZ:parent.localZ,nestedZ:parent.nestedZ,order:parent.order,visible:shown,alpha,grade:parent.grade,effects:null});
    child.geometryRevision++;graph.geometryChanged(child,{order,visible});changed=true;
   }
  }
  return changed;
 }
 synchronize();for(const c of children)graph.add(c);
 return {children,synchronize,needsRebuild:()=>provider.revision?.()!==sourceRevision,setActive:active=>provider.setActive?.(active),dispose:()=>{provider.setActive?.(false);for(const c of children)graph.remove(c);}};
}

// Convert an authored source rectangle about its original artwork pivot
// into normalized parent-local quad coordinates (independent of host size).
export function localPivotQuad([x,y,w,h],[px,py],angle,[ox,oy,ow,oh]){
 const c=Math.cos(angle),s=Math.sin(angle);
 return [[x,y],[x+w,y],[x,y+h],[x+w,y+h]].flatMap(([u,v])=>{const dx=u-px,dy=v-py;return [(px+c*dx-s*dy-ox)/ow,(py+s*dx+c*dy-oy)/oh];});
}
