(()=>{
 const p=new URLSearchParams(location.search);
 const modernKeys=new Set(['view','v','gpu','batch','canvas2d','debug','render','input','kitchen','depth',
  'depthmask','effects','paint','perf','pond','preload','furniture','surface','prime','kitchenComposite','kitchenFilter','kitchenMasonry','kitchenPresent','kitchenRetired','measure','fallbody','shadow']);
 if(p.get('scene')==='layered'||((location.protocol==='https:'||location.protocol==='http:')&&
  [...p.keys()].every(k=>modernKeys.has(k))&&(!p.has('view')||p.get('view')==='full')))
  document.documentElement.classList.add('layered-home');
})();
