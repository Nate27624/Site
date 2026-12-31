(() => {
 const root=document.documentElement;
 if(!root.classList.contains('layered-home'))return;
 const mode=new URLSearchParams(location.search).get('render');
 const windows=/^win/i.test(navigator.userAgentData?.platform||'')||/^win/i.test(navigator.platform||'');
 const phone=matchMedia('(pointer: coarse) and (max-width: 540px)').matches;
 // A workload-based candidate for a single device-neutral policy. This is
 // explicitly opt-in until real-device testing confirms its thresholds.
 // Select before first paint; do not resize/remount the scene during a visit.
 if(mode==='adaptive'){
  const d=Number(globalThis.devicePixelRatio),width=Number(globalThis.innerWidth),height=Number(globalThis.innerHeight);
  const pixels=[d,width,height].every(n=>Number.isFinite(n)&&n>0)?Math.round(width*height*d*d):0;
  const constrained=pixels>=5500000;
  root.dataset.sceneRender=phone||constrained?'light':'detail';
  root.dataset.sceneRenderReason=phone?'compact-touch':constrained?'physical-pixel-budget':'detail-budget';
  root.dataset.sceneRenderPixels=String(pixels);
  return;
 }
 root.dataset.sceneRender=mode==='detail'?'detail':(mode==='light'||windows||phone)?'light':'detail';
})();
