// Native bookshelf effects: two bays, each with upright and tipped poses.
// A single immutable sprite for stable poses; only the hovered spine or
// active cascade uses the original authored drawing callbacks.
export const SHELF_IDS=Object.freeze(['observatory-library','library-east']);
export const SHELF_SOURCE=Object.freeze([670,229,66,131]);
export const SHELF_CELL=Object.freeze({width:82,height:204,columns:4,rows:1});
export function shelfCell(id,down){
 const i=SHELF_IDS.indexOf(id);if(i<0)throw Error('Unknown library shelf');
 return [(i*2+Number(down))*SHELF_CELL.width+1,1,80,202];
}
