// Experimental parser-time preloads. The raw house already has high fetch
// priority; don't let large secondary atlases compete ahead of that first paint.
(()=>{
 const params=new URLSearchParams(location.search);
 const mode=params.get('preload');
 if(!document.documentElement.classList.contains('layered-home')||!['art','accent'].includes(mode))return;
 // The old inline accent stream arrived with JavaScript; preloading just
 // that now-independent critical atlas tests its request waterfall without
 // competing with the raw house and all the secondary PNGs.
 const names=mode==='accent'?['layered/accent-atlas.webp']:
   ['layered/realm-concept.webp','layered/accent-atlas.webp','layered/pond-startup-v1.webp'];
 if(mode==='art'&&params.get('kitchen')==='owner')names.push('layered/kitchen-rig-owner.png');
 for(const name of names){
  const link=document.createElement('link');link.rel='preload';link.as='image';
  const hash=globalThis.realmAssetVersions?.[name];
  link.href='assets/'+name+(hash?'?v='+hash:'');
  link.fetchPriority=mode==='accent'?'auto':'low';document.head.append(link);
 }
})();
