import {runtimeOptions} from '../../app/runtime-options.js';
import {selectAdaptiveContext,installAdaptiveObserver} from './adaptive-context.js';

// A context's backing policy is selected on first acquisition, not while
// drawing a frame: changing it later cannot migrate an existing canvas.
// Native is the normal route. The CPU and scene policies are explicit
// device-neutral diagnostics, preserving the same authored pixels/density.
export function canvasRole(canvas){
 const named=canvas.id?.startsWith('layered-')||canvas.classList?.contains('realm-sprite');
 if(named)return 'scene';
 return Object.hasOwn(canvas.dataset||{},'kitchenPart')||canvas.atlasBox?'bistro':'detached';
}
export function createCanvasContextPolicy({mode='native',collect=false}={}){
 const acquired=new WeakMap(),groups={};
 const record={mode,total:0,requested:0,actual:0,existing:0,pixels:0,hintedPixels:0,groups};
 function get(canvas,options){
  // Keep normal behavior and avoid adding work or persistent state to
  // the established route. We do not replace the platform method.
  if(mode==='native'&&!collect)return canvas.getContext('2d',options);
  const cached=acquired.get(canvas);if(cached)return cached;
  const group=canvasRole(canvas);
  const prefer=mode==='cpu'||mode==='scene'&&group!=='detached';
  const context=canvas.getContext('2d',prefer?{...options,willReadFrequently:true}:options);
  if(!context)return context;
  acquired.set(canvas,context);
  const actual=context.getContextAttributes?.().willReadFrequently===true;
  const pixels=canvas.width*canvas.height,existing=options?.willReadFrequently===true;
  record.total++;record.requested+=Number(prefer);record.actual+=Number(actual);
  record.existing+=Number(existing);record.pixels+=pixels;if(actual)record.hintedPixels+=pixels;
  const g=groups[group]??={contexts:0,requested:0,actual:0,pixels:0};
  g.contexts++;g.requested+=Number(prefer);g.actual+=Number(actual);g.pixels+=pixels;
  return context;
 }
 return {get,stats:()=>({...record,groups:Object.fromEntries(Object.entries(groups).map(([key,value])=>[key,{...value}]))})};
}
const requested=runtimeOptions.canvas2d;
const selection=requested==='adaptive'?selectAdaptiveContext():null;
const mode=selection?.mode??(requested==='cpu'||requested==='scene'?requested:'native');
const policy=createCanvasContextPolicy({mode,collect:requested!==null||runtimeOptions.debug==='1'});
export const canvas2D=policy.get;
export const canvasContextStats=policy.stats;

export function observeAdaptiveCanvasContext(stage){if(selection)installAdaptiveObserver(stage,selection);}
