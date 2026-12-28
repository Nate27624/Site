// Experimental parser-time preloads. The raw house already has high fetch
// priority; don't let large secondary atlases compete ahead of that first paint.
(()=>{
 const params=new URLSearchParams(location.search);
 const mode=params.get('preload');
 if(!document.documentElement.classList.contains('layered-home')||!['art','accent','static-atlas'].includes(mode))return;
 // The old inline accent stream arrived with JavaScript; preloading just
 // that now-independent critical atlas tests its request waterfall without
 // competing with the raw house and all the secondary PNGs.
 const staticAtlas=mode==='static-atlas';
 // These are the five immutable body sheets consumed by the normal native
 // static path. Fetch only on the validated path; do not request them on
 // narrow, reduced-motion or unvalidated browser sessions.
 if(staticAtlas&&(params.get('batch')!=='scene-v2-static-native-atlas-view'||
    params.get('surface')!=='offline-static-effects'||innerWidth<900||
    matchMedia('(prefers-reduced-motion: reduce)').matches||
    !navigator.userAgentData?.brands?.some(b=>b.brand==='Chromium')))return;
 const names=staticAtlas?['library','greenhouse','study','terrace','workshop'].map(r=>'layered/static-body-atlas/'+r+'.webp'):
   mode==='accent'?['layered/accent-atlas.webp']:
   ['layered/realm-concept.webp','layered/accent-atlas.webp','layered/pond-startup-v1.webp'];
 if(mode==='art'&&params.get('kitchen')==='owner')names.push('layered/kitchen-rig-owner.png');
 for(const name of names){
  const link=document.createElement('link');link.rel='preload';link.as='image';
  const hash=globalThis.realmAssetVersions?.[name];
  link.href='assets/'+name+(hash?'?v='+hash:'');
  link.fetchPriority=mode==='accent'?'auto':'low';document.head.append(link);
 }
})();
