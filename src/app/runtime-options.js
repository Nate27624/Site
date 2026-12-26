// A page's diagnostic options are immutable until navigation. Keep requested
// values separate from the effective rendering profile so an ordinary URL
// and its local measurement report describe exactly the same behavior.
export const runtimeOptionKeys=Object.freeze([
 'batch','canvas2d','debug','depth','depthmask','effects','fallbody','furniture','gpu','input','kitchen',
 'kitchenComposite','kitchenFilter','kitchenMasonry','kitchenPresent','kitchenRetired','measure','paint','perf','pond','preload','prime','render','shadow','surface'
]);
export function parseRuntimeOptions(search=''){
 const params=new URLSearchParams(search);
 return Object.freeze(Object.fromEntries(runtimeOptionKeys.map(key=>[key,params.get(key)])));
}
// The compact profile is selected by the existing Windows/phone policy
// before ES modules execute. Keep the original detail path and explicit
// diagnostic overrides, including a single-switch native comparison.
export const compactDefaults=Object.freeze({
 depth:'watch-idle',depthmask:'rect',paint:'retain',pond:'split',fallbody:'crop',
 kitchen:'prepared',furniture:'baked',kitchenPresent:'idle'
});
export function runtimePreset(requested,profile){
 return profile==='light'&&requested.perf!=='native'?'compact-prepared':'native';
}
export function resolveRuntimeOptions(requested,profile){
 if(runtimePreset(requested,profile)==='native')return requested;
 const effective={...requested};
 for(const [key,value] of Object.entries(compactDefaults))if(effective[key]===null)effective[key]=value;
 return Object.freeze(effective);
}
export const requestedRuntimeOptions=parseRuntimeOptions(globalThis.location?.search);
export const runtimeOptions=resolveRuntimeOptions(requestedRuntimeOptions,globalThis.document?.documentElement?.dataset.sceneRender);
export function selectedRuntimeOptions(options=runtimeOptions){
 return Object.fromEntries(runtimeOptionKeys.filter(key=>options[key]!==null).map(key=>[key,options[key]]));
}
