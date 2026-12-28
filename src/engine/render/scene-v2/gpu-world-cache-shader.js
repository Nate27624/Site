// Shared shader extension for the proven static-base/foreground-corrected
// composition. The normal world shader remains unchanged.
export function staticWorldShaders(vertex,fragment){
  const extendedVertex=vertex.replace('uniform vec2 uSize;',`uniform vec2 uSize;
in vec4 iCorrectionRect;
in vec4 iCorrectionSlot;
in float iMode;
out vec2 vWorld;
flat out vec4 vCorrectionRect;
flat out vec4 vCorrectionSlot;
flat out float vMode;`).replace(' gl_Position=',' vWorld=pos;vCorrectionRect=iCorrectionRect;vCorrectionSlot=iCorrectionSlot;vMode=iMode;\n gl_Position=');
  const extendedFragment=fragment.replace('uniform sampler2D uAtlas;',`uniform sampler2D uAtlas;
uniform sampler2D uStaticAtlas;
uniform vec2 uStaticSize;
in vec2 vWorld;
flat in vec4 vCorrectionRect;
flat in vec4 vCorrectionSlot;
flat in float vMode;`).replace('void main(){',`vec4 corrected(vec4 d){
 if(vMode<1.5||vWorld.x<vCorrectionRect.x||vWorld.y<vCorrectionRect.y||vWorld.x>=vCorrectionRect.z||vWorld.y>=vCorrectionRect.w)return d;
 vec2 uv=vec2(vCorrectionSlot.x+vWorld.x-vCorrectionRect.x,vCorrectionSlot.y+vCorrectionSlot.w-(vWorld.y-vCorrectionRect.y))/uStaticSize;
 vec4 f=texture(uStaticAtlas,uv);
 return vec4(f.rgb*d.a+(1.0-f.a)*d.rgb,d.a);
}
void main(){
 if(vMode>0.5&&vMode<1.5){color=texture(uStaticAtlas,clamp(vUv,vMin,vMax));return;}`).replace('color=shade*t.a;return;','color=corrected(shade*t.a);return;').replace('color=t*vAlpha*(vRamp.y>vRamp.x?clamp((vLocal.x-vRamp.x)/(vRamp.y-vRamp.x),0.0,1.0):1.0);','color=corrected(t*vAlpha*(vRamp.y>vRamp.x?clamp((vLocal.x-vRamp.x)/(vRamp.y-vRamp.x),0.0,1.0):1.0));');
 return {vertex:extendedVertex,fragment:extendedFragment};
}
export const staticWorldAttributes=[['iWorldX',4,0],['iWorldY',2,4],['iUv',4,6],['iClamp',4,10],['iLocal',4,14],['iMeta',4,18],['iRamp',2,22],['iShadow',4,24],['iParentX',4,28],['iParentY',2,32],['iCorrectionRect',4,34],['iCorrectionSlot',4,38],['iMode',1,42]];

// Assemble a single packed instance array with original dynamic UVs and
// depth order. Correction groups may be shared between distinct dynamic
// records; framebuffer textures are vertically inverted relative to DOM.
export function staticWorldInstances({rows,base,book,corrections,packed,shadows,writeNode,stride,workspace=null}){
 const extStride=stride+9,capacity=(1+rows.length*2)*extStride;
 const output=workspace?.output?.length>=capacity?workspace.output:new Float32Array(capacity),parts=workspace?.parts?.length===stride*2?workspace.parts:new Float32Array(stride*2);
 if(workspace){workspace.output=output;workspace.parts=parts;}
 const baseSlot=book.slots.get('base'),[l,t,r,bottom]=base;
 const plate={id:'base',visible:true,w:r-l,h:bottom-t,geometry:[l,t,r,t,l,bottom],alpha:1};
 writeNode(output,0,plate,{width:book.width,height:book.height,slots:new Map([['base',baseSlot]])});
 [output[7],output[9]]=[output[9],output[7]];output[42]=1;
 let offset=extStride;
 for(const n of rows){
  const shadow=shadows?.get(n.r.element);if(n.fixed&&!shadow)continue;
  const correction=corrections.get(n.r.id),group=correction?.group??correction,slot=group&&book.slots.get(group.id);
  const end=writeNode(parts,0,n.r,packed,shadow);
  for(let i=n.fixed?stride:0;i<end;i+=stride){
   output.set(parts.subarray(i,i+stride),offset);
   if(group){
    // Restrict each record to its own correction footprint even when
    // it shares a larger atlas slot with other records. Offset the
    // UV origin to the sub-rectangle in the bottom-up framebuffer.
    const rect=correction.exactCorrection??group.bounds;
    output.set(rect,offset+34);
    output[offset+38]=slot.x+rect[0]-group.bounds[0];
    output[offset+39]=slot.y+group.bounds[3]-rect[3];
    output[offset+40]=rect[2]-rect[0];output[offset+41]=rect[3]-rect[1];output[offset+42]=2;
   }else output.fill(0,offset+34,offset+43);
   offset+=extStride;
  }
 }
 return {data:output.subarray(0,offset),stride:extStride,instances:offset/extStride,dynamicInstances:offset/extStride-1};
}
