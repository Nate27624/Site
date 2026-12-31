if(!document.documentElement.classList.contains('layered-home')){
 for(const img of document.querySelectorAll('[data-legacy-src]'))img.src=img.dataset.legacySrc;
 // Dynamically inserted classic scripts execute in insertion order with async off.
 for(const src of ['art-lab/authored-lounge.js','legacy/engine/legacy-home.js?v=1']){
  const script=document.createElement('script');script.async=false;script.src=src;document.head.append(script);
 }
}
