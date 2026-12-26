// A hidden positioned image may report computed percent lengths rather
// than pixel lengths. Resolve those against the real stage height instead
// of treating "23%" as 23px and constructing a several-thousand-row sheet.
export function stageLength(value,extent){
 const s=String(value??'').trim(),number=Number.parseFloat(s);
 if(!Number.isFinite(number))return null;
 if(s.endsWith('%'))return number*extent/100;
 if(s.endsWith('px')||number===0)return number;
 return null;
}
export function waterfallGeometry({stageTop,stageHeight,viewportHeight,hostTop,hostHeight,minDepth}){
 const height=stageLength(hostHeight,stageHeight),top=stageLength(hostTop,stageHeight);
 const scale=height>0?height/320:0;
 const depth=scale>0&&top!==null&&stageHeight>0
  ?Math.min(4800,Math.max(minDepth,Math.ceil((viewportHeight+8-stageTop-top)/scale)))
  :minDepth;
 return {scale,depth};
}
