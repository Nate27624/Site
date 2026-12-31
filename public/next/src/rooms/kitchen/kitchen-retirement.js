// The modern bistro preserves the roof, clock, door and their original
// editable sources; these are the old kitchen fittings it supplants.
const retiredGroups=new Set(['Kitchen','Balcony','Chef','Counter','Cooking']);
const retiredIds=new Set(['window','window-glass','awning-support','striped-awning']);
export function isRetiredKitchenPart(part){
 return retiredGroups.has(part.group)||retiredIds.has(part.id);
}
