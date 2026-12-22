(() => {
 const root=document.documentElement;
 if(!root.classList.contains('layered-home'))return;
 const mode=new URLSearchParams(location.search).get('render');
 const windows=/^win/i.test(navigator.userAgentData?.platform||'')||/^win/i.test(navigator.platform||'');
 const phone=matchMedia('(pointer: coarse) and (max-width: 540px)').matches;
 root.dataset.sceneRender=mode==='detail'?'detail':(mode==='light'||windows||phone)?'light':'detail';
})();
