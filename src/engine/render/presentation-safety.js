// A visible source can also be a genuine keyboard/accessibility control.
// Never replace its presentation with an aria-hidden cache: the original
// must stay focusable, visible and in the accessibility tree.
export function isControlSurface(element){
 const role=element.getAttribute('role');
 const exposed=element.getAttribute('aria-hidden')!=='true';
 return element.hasAttribute('tabindex')||element.hasAttribute('aria-controls')||
  exposed&&(element.hasAttribute('aria-label')||element.hasAttribute('aria-describedby'))||
  !!(role&&role!=='none'&&role!=='presentation');
}
