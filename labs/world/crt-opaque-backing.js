// Exact source support from independently verified actual native CRT source
// artifact18307159791 SHA2564ebf20fa1c8e4adcd0bef1a2ac94cc986c9cc6f068f5b1c701644b08b312fdfb.
// All116 original transparent source phases had identical nonzero support.
// Native source row mask alpha SHA256 8c981343fbe0a3251def4f277495c18bf0856a4052c6374c842c1a9731d13d20; 1726 pixels.
// Immutable canonical table plate alpha255 with one native texel guard on
// every supported source pixel; source support must be revalidated in fixture.
export const CRT_OPAQUE_SUPPORT_ROWS=Object.freeze([[0,0],[45,50],[40,50],[35,50],[30,50],[24,50],[19,50],[14,50],[9,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,50],[4,46],[4,42],[4,39],[4,35],[4,31],[4,27],[4,23],[4,19],[4,16],[4,12],[4,8],[0,0],[0,0]].map(Object.freeze));
export const CRT_OPAQUE_SUPPORT_SHA256="8c981343fbe0a3251def4f277495c18bf0856a4052c6374c842c1a9731d13d20";
export const CRT_BACKING_PIN=Object.freeze({key:"table-consolidated-2",sha256:"7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425",size:Object.freeze([1793,957]),worldRect:Object.freeze([78,93,1793/1.5,957/1.5]),localRect:Object.freeze([-161,-293,1793/1.5,957/1.5])});
export function makeCrtOpaqueSupportPath(Path=Path2D){
 const p=new Path();for(let y=0;y<CRT_OPAQUE_SUPPORT_ROWS.length;y++){const [l,r]=CRT_OPAQUE_SUPPORT_ROWS[y];if(r>l)p.rect(l,y,r-l,1)}return p;
}
export function validateCrtOpaqueBacking(backing){
 const p=CRT_BACKING_PIN,im=backing?.image;
 if(backing?.key!==p.key||backing?.sha256!==p.sha256||!im||(im.naturalWidth??im.width)!==p.size[0]||(im.naturalHeight??im.height)!==p.size[1])throw Error("HOLD exact canonical opaque CRT backing required");
 return im;
}
