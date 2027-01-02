// Exact visible startup inventory. All independent pinned bytes are fetched
// using a bounded shared lane. Semantic map adoption remains ordered and
// image decoding starts only after every required byte and map is verified.
export async function loadPinnedVisibleInventory({rows,signal,gate,fetchPinned,onVerified,afterFetch=()=>{},afterDecode=()=>{}}){
 const controller=new AbortController(),raw=new Map(),images=new Map(),ids=new Set(),urls=new Set();
 const cancelled=()=>controller.abort();
 signal.addEventListener("abort",cancelled,{once:true});
 const check=()=>{gate();if(controller.signal.aborted)throw Error("Visible inventory canceled");};
 const close=()=>{for(const im of images.values())im.close();images.clear();};
 const run=async(items,limit,work)=>{
  let next=0,error=null;
  const worker=async()=>{while(!error&&next<items.length){
   const row=items[next++];
   try{check();await work(row);check();}
   catch(e){if(!error){error=e;controller.abort();}return;}
  }};
  await Promise.all(Array.from({length:Math.min(limit,items.length)},worker));
  if(error)throw error;check();
 };
 let ok=false;
 try{
  check();
  for(const row of rows){
   if(ids.has(row.id)||urls.has(row.url.href)||!row.sha256||row.mime&&(!Array.isArray(row.dimensions)||row.dimensions.length!==2))throw Error("Duplicate or unpinned visible inventory");
   ids.add(row.id);urls.add(row.url.href);
  }
  await run(rows,4,async row=>{
   const bytes=await fetchPinned(row.url,row.sha256,controller.signal);
   check();if(!(bytes instanceof ArrayBuffer)||row.bytes!==undefined&&bytes.byteLength!==row.bytes)throw Error("Wrong visible inventory bytes "+row.id);
   raw.set(row.id,bytes);
  });
  if(raw.size!==rows.length)throw Error("Incomplete visible inventory");
  afterFetch();
  const result=onVerified(id=>{if(!raw.has(id))throw Error("Unknown visible inventory "+id);return raw.get(id);});
  check();
  const raster=rows.filter(r=>r.mime);
  await run(raster,3,async row=>{
   let im=null;
   try{
    im=await createImageBitmap(new Blob([raw.get(row.id)],{type:row.mime}),{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});
    check();
    if(im.width!==row.dimensions[0]||im.height!==row.dimensions[1])throw Error("Wrong visible inventory dimensions "+row.id);
    images.set(row.id,im);im=null;
   }finally{im?.close();}
  });
  if(images.size!==raster.length)throw Error("Incomplete visible raster inventory");
  check();afterDecode();check();ok=true;
  return {result,images};
 }finally{
  signal.removeEventListener("abort",cancelled);raw.clear();
  if(!ok){controller.abort();close();}
 }
}
