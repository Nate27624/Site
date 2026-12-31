// Reviewed authored draw functions: these are constant at rest or have finite
// click envelopes. Continuous water, koi, printer, TV, lanterns, moving plants,
// clocks, cat breathing, and dog breathing are deliberately excluded.
export const extraIdleRetained=new Set([
 'tree-roots','lectern','lab-vials','garden-glass','reading-chair',
 'lab-bench','lab-gear','portal-return','mail-post','mail-garden',
 'mailbox','mail-door','mail-flag','mail-letter'
]);
// A finite impulse is retained only after its final non-activating paint.
// For the chair's exponentially damped movement, wait until subpixel motion
// is below 0.00001 authored pixels rather than freezing the visible envelope.
export function idleRetainReady(id,age,activating){
 return !activating&&age>(id==='reading-chair'?5:2.6);
}
