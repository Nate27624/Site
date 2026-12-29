// The native painter has 32 idle curl poses and 31 turn poses. Each cell
// has a transparent one-pixel guard; all are baked from authored triangles.
export const JOURNAL_ATLAS=Object.freeze({columns:8,rows:8,width:170,height:126});
export function journalCell(key){
 if(!Number.isInteger(key)||key<1||key>63)throw Error('Invalid journal pose');
 const a=JOURNAL_ATLAS,i=key-1;
 return [(i%a.columns)*a.width+1,Math.floor(i/a.columns)*a.height+1,key<=32?112:168,key<=32?96:124];
}
export function journalActive(t,age,still=false){
 if(still)return false;
 const phase=((t%10.1)+10.1)%10.1;
 return age<1.65||phase>.85&&phase<4.6;
}
