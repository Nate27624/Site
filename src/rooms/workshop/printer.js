// A job belongs to the current document and never vanishes mid-visit.
export function createPrinterJob(storage, modelCount) {
const printerStorageKey='personalrealm.workshop-print.v1';
const printMinutes=[34,42,28,37,39,41];
const printDuration=index=>printMinutes[index]*60_000;
let activePrint;
return function printerJob(now=Date.now()){
 if(!activePrint){
  let saved;
  try{saved=JSON.parse(storage.getItem(printerStorageKey))}catch{}
  const valid=saved&&Number.isInteger(saved.index)&&saved.index>=0&&saved.index<modelCount
     &&Number.isFinite(saved.start)&&saved.start>0&&saved.start<=now;
  // A navigation can start a new job if the old one finished. Once picked,
  // this document keeps its own job even if another tab comes or goes.
  activePrint=valid&&now-saved.start<printDuration(saved.index)
   ? saved : {index:valid?(saved.index+1)%modelCount:0,start:now};
  try{storage.setItem(printerStorageKey,JSON.stringify(activePrint))}catch{}
 }
 const elapsed=Math.max(0,now-activePrint.start),duration=printDuration(activePrint.index);
 return {index:activePrint.index,progress:Math.min(1,elapsed/duration),remaining:Math.max(0,duration-elapsed)};
}
}
