// A successful detached image decode does not guarantee that the displayed
// IMG loaded. Validate the actual element. Retry the same fingerprinted URL
// once on a transient network/decode failure, without changing its artwork.
export async function loadVisibleArt(im,src,{width,height,state,isCurrent=()=>true,timeoutMs=6000,retryDelayMs=80}){
 const valid=()=>isCurrent()&&im.src===src&&im.complete&&im.naturalWidth===width&&im.naturalHeight===height;
 for(let attempt=1;attempt<=2;attempt++){
  if(!isCurrent())return false;
  state.attempts=attempt;state.status='loading';
  if(im.src!==src)im.src=src;
  let timer=null;
  try{
   if(!valid())await Promise.race([im.decode(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Visible scene image decode timeout')),timeoutMs);})]);
   if(!isCurrent())return false;
   if(!valid())throw Error('Unexpected visible scene image dimensions');
   state.status='ready';return true;
  }catch(error){
   if(!isCurrent())return false;
   state.lastError=String(error?.message??error);
   // A cancellation can race a late successful decode.
   if(valid()){state.status='ready';return true;}
   if(attempt===2){state.status='failed';throw error;}
   im.removeAttribute('src');
   await new Promise(resolve=>setTimeout(resolve,retryDelayMs));
  }finally{if(timer!==null)clearTimeout(timer);}
 }
 return false;
}
