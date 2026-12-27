import {paintPreparedGpuBody} from './prepared-gpu-art.js';
import {canvas2D} from './canvas-context.js';
import {notifyVisualPaint} from './visual-paint-signal.js';
import {createAuthoredEffectController} from './authored-effect-controller.js';

// Preserve the ordinary drawing callback signature while explicitly
// annotating which authored commands are stationary body and moving effect.
export function defineAuthoredSplit(body,effect){
 if(typeof body!=='function'||typeof effect!=='function')throw new TypeError('Invalid authored split');
 const draw=(...args)=>{body(...args);return effect(...args);};
 draw.authoredSplit={body,effect};return draw;
}
export function wrapAuthoredSplit(draw,wrap){
 const wrapped=wrap(draw);
 if(draw.authoredSplit)wrapped.authoredSplit={body:wrap(draw.authoredSplit.body),effect:wrap(draw.authoredSplit.effect)};
 return wrapped;
}
// The central registry supplies the actual scene context, including density
// and authored geometry. Capture never guesses an idle state or advances the
// clock. A room opts in only when its exact offline assets are ready.
export function registeredAuthoredSplit({id,draw,lookup,getContext,setContext,diagnostic=false,effectRoute=false}){
 if(!draw.authoredSplit||!diagnostic&&!effectRoute)return draw;
 let source,last,controller;
 const render=(phase,time,age,capture=false)=>{
  if(phase==='both')draw(time,age,{capture});
  else draw.authoredSplit[phase](time,age,{capture});
 };
 function repaint(target,phase){
  if(!last)throw Error('Authored split source has not painted');
  const previous=getContext(),ctx=canvas2D(target);
  ctx.save();ctx.resetTransform();ctx.clearRect(0,0,target.width,target.height);
  ctx.setTransform(last.matrix);ctx.lineJoin='round';ctx.lineCap='round';setContext(ctx);
  try{render(phase,last.time,last.age,true);}
  finally{ctx.restore();setContext(previous);}
 }
 function attach(){
  source=lookup('layered-'+id);
  if(!source)throw Error('Missing authored split source: '+id);
  if(diagnostic)source.authoredSplitCapture=()=>{
   const layer=phase=>{const out=document.createElement('canvas');out.width=source.width;out.height=source.height;repaint(out,phase);return out.toDataURL('image/png');};
   return {body:layer('body'),effect:layer('effect'),time:last.time,age:last.age};
  };
  if(effectRoute){
   controller=createAuthoredEffectController({source,repaint:phase=>repaint(source,phase),createCanvas:()=>document.createElement('canvas'),
    context:canvas=>canvas2D(canvas,{willReadFrequently:true}),notify:notifyVisualPaint,onFailure:error=>source.dispatchEvent(new CustomEvent('authored-effect-failure',{detail:String(error)}))});
   source.authoredEffectController=controller;
  }
 }
 return (time,age)=>{
  const first=!source;if(first)attach();last={time,age,matrix:getContext().getTransform()};
  const phase=controller?.phase()??'both';
  if(phase==='both'&&paintPreparedGpuBody(source,getContext(),first,()=>repaint(source,'both')))render('effect',time,age);else render(phase,time,age);controller?.painted();
 };
}
