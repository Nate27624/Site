if(document.documentElement.classList.contains('layered-home')){
 document.addEventListener('dragstart',event=>{
  if(!event.composedPath().some(node=>node instanceof HTMLElement&&
     (node.matches('input,textarea')||node.isContentEditable)))event.preventDefault();
 },true);
}
