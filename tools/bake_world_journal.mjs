// Offline authoring: drive the original native tile generator without scene DOM.
import {registerLibrary} from '../src/rooms/library/library.js';
import {JOURNAL_ATLAS as a,journalCell} from '../labs/world/journal-atlas.js';
const img=new Image();img.src='accent-atlas.webp';await img.decode();
const sheet=document.createElement('canvas');sheet.width=a.width*a.columns;sheet.height=a.height*a.rows;
const g=sheet.getContext('2d',{willReadFrequently:true}),scratch=document.createElement('canvas');scratch.width=220;scratch.height=320;
const ctx=scratch.getContext('2d'),keys=[],proof=[];
const noop=()=>{};
const lib=registerLibrary({registerSprite:noop,registerArt:noop,registerNook:noop,
 stage:new EventTarget(),getContext:()=>ctx,getAccents:()=>img,bakedGroundLight:noop,
 captureJournalTile(key,tile){const [x,y,w,h]=journalCell(key);if(tile.width!==w||tile.height!==h)throw Error('Tile geometry');g.drawImage(tile,x,y);keys.push(key);
  const native=tile.getContext('2d').getImageData(0,0,w,h).data,baked=g.getImageData(x,y,w,h).data;
  let alpha=0,premul=0;
  for(let i=0;i<native.length;i+=4){
   alpha=Math.max(alpha,Math.abs(native[i+3]-baked[i+3]));
   for(let k=0;k<3;k++)premul=Math.max(premul,Math.abs(native[i+k]*native[i+3]/255-baked[i+k]*baked[i+3]/255));
  }
  proof.push({key,alpha,premul});}
});
for(let k=1;k<=63;k++)lib.prepareJournalTile(k);
window.journalBake={keys,proof,png:sheet.toDataURL('image/png').split(',')[1]};
