// Native authored waterfall crest, same c75 source callback and ordered geometry.
// Requires common GPU native-polyline path support: variable source widths,
// alpha, affine and round joins/caps; no per-frame Canvas stroke raster.
import {paintWaterfallCrest} from '../../src/rooms/pond/waterfall-visual.js';
export function waterfallCrestCommands(box,time,still=false){
 if(!Number.isFinite(time)||box.length!==4||!box.every(Number.isFinite))throw Error('Invalid waterfall crest');
 const [x,y,w,h]=box,initial=[w/240,0,0,h/140,x,y];let matrix=initial.slice(),alpha=1,stack=[],out=[];
 const g={
  save(){stack.push([matrix.slice(),alpha,this.lineCap,this.lineJoin])},
  restore(){if(!stack.length)throw Error('Unbalanced authored crest');[matrix,alpha,this.lineCap,this.lineJoin]=stack.pop()},
  translate(x,y){matrix[4]+=matrix[0]*x+matrix[2]*y;matrix[5]+=matrix[1]*x+matrix[3]*y},
  get globalAlpha(){return alpha},set globalAlpha(v){if(v<0||v>1||!Number.isFinite(v))throw Error('Invalid alpha');alpha=v},
  lineCap:'butt',lineJoin:'miter'
 };
 paintWaterfallCrest(g,still?0:time,(color,width,...points)=>{
  if(points.length!==6||!points.every(Number.isFinite))throw Error('Unknown authored crest geometry');
  out.push({kind:'native-polyline',matrix:matrix.slice(),clip:{rect:box.slice()},points,style:{stroke:color,width,alpha,lineCap:g.lineCap,lineJoin:g.lineJoin}});
 });
 if(stack.length)throw Error('Unbalanced authored crest');
 return out;
}
