// Test-only native browser qualification port. No scheduler or product entry imports this.
const need=(v,m)=>{if(!v)throw Error(m);};
const finitePoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const clone=x=>structuredClone(x);
const nearby=(a,b,t=4)=>finitePoint(a)&&finitePoint(b)&&Math.hypot(a[0]-b[0],a[1]-b[1])<t;
export function matchAccepted(r,mark,expect={}){
 if(!r||!mark||r.source.buildCommit!==mark.source.buildCommit||r.source.buildTree!==mark.source.buildTree||
    r.ordinal<=mark.ordinal||r.submitted<=mark.submitted||r.revision<=mark.revision||r.eventSerial<=mark.eventSerial||
    r.generation!==mark.generation||r.viewKey!==mark.viewKey||!r.avatar)return false;
 if(expect.eventType&&!r.events.some(e=>e.serial>mark.eventSerial&&e.isTrusted&&e.type===expect.eventType))return false;
 if(expect.point&&(!nearby(r.avatar.player,expect.point)||!nearby(r.avatar.visiblePlayer,expect.point)))return false;
 if(expect.ordinary&&!(r.avatar.ordinary===true&&r.avatar.presented&&r.avatar.riders===1&&!r.avatar.petPose&&!r.avatar.sipPose))return false;
 if(expect.pose&&!(r.avatar.petPose?.kind===expect.pose&&r.avatar.riders===1&&r.avatar.presented))return false;
 if(expect.seat&&r.avatar.petPose?.seatKind!==expect.seat)return false;
 return true;
}
export function classifyCase({required=true,capability=true,threshold=true,passed=false,error=null}={}){
 if(error)return {status:"FAIL",covered:false,error:String(error)};
 if(!capability)return {status:"HOST_UNAVAILABLE",covered:false};
 if(!threshold)return {status:"THRESHOLD_NOT_REACHED",covered:false};
 return {status:passed?"PASS":required?"FAIL":"NOT_RUN",covered:passed===true};
}
export function createQualificationPort({source,clock=()=>performance.now(),cap=800}){
 need(source?.buildCommit&&source.buildTree&&source.artManifestSHA256,"Exact test source seal required");
 let ordinal=0,eventSerial=0,last=null,events=[],receipts=[],requested=null,replayResult=null,failures=[];
 const activity=e=>{const row={serial:++eventSerial,type:e.type,isTrusted:e.isTrusted===true,at:clock(),x:e.clientX??null,y:e.clientY??null};events.push(row);if(events.length>cap)events.shift();};
 function accept({frame,view,generation,submitted,gpuFrames,viewKey,hitActions,guarded}){
   need(frame&&Number.isSafeInteger(frame.revision)&&Number.isSafeInteger(generation)&&Number.isSafeInteger(submitted)&&Number.isSafeInteger(gpuFrames)&&typeof viewKey==="string","Missing real accepted draw authority");
   const ps=frame.rooms?.["player-room"],p=ps?.state;
   // This is the accepted immutable frame, not a later runtime/observer read.
   need(p&&Object.hasOwn(p,"player")&&Object.hasOwn(p,"visiblePlayer")&&(p.player===null||finitePoint(p.player))&&(p.visiblePlayer===null||finitePoint(p.visiblePlayer)),"Malformed current avatar: use player/visiblePlayer");
   const row=Object.freeze({source:clone(source),ordinal:++ordinal,generation,submitted,gpuFrames,revision:frame.revision,viewKey,guarded:!!guarded,
    clock:{simulationT:frame.t,wallMs:frame.wallMs,observedAt:clock()},viewport:{w:view.w,h:view.h,width:view.width,height:view.height,unit:view.unit,left:view.left,top:view.top,projection:[...view.projection]},
    eventSerial,events:events.slice(-16).map(clone),hitActions,avatar:{player:p.player?[...p.player]:null,visiblePlayer:p.visiblePlayer?[...p.visiblePlayer]:null,ordinary:p.ordinary,riders:p.riders,presented:ps.avatarPresented===true,petPose:clone(p.petPose??null),sipPose:clone(p.sipPose??null)}});
   last=row;receipts.push(row);if(receipts.length>cap)receipts.shift();
   if(replayResult&&!replayResult.receipt)replayResult.receipt=clone(row);
 }
 // Only one replay per explicit request, in the same synchronous prepared GPU transaction.
 function requestReplay(){need(!requested&&!replayResult,"Replay already requested");requested={after:ordinal};}
 function takeReplay(){const q=requested;requested=null;return q;}
 function replayDone(result){need(!replayResult,"Duplicate replay result");replayResult=result;}
 function readReplay(){return replayResult?.receipt?clone(replayResult):null;}
 function recordFailure(e){failures.push(String(e));}
 function find(mark,expect){return receipts.find(r=>matchAccepted(r,mark,expect))??null;}
 function mark(){need(last,"No accepted frame yet");return {...clone(last),eventSerial};}
 return Object.freeze({activity,accept,mark,find,last:()=>last?clone(last):null,events:()=>events.map(clone),failures:()=>[...failures],requestReplay,takeReplay,replayDone,readReplay,recordFailure});
}
export function readActualPixels(gl,canvas){
 const w=canvas.width,h=canvas.height;need(w>0&&h>0&&w*h<=4_000_000&&!gl.isContextLost()&&gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)===null,"Actual default readback unavailable");
 const b=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);
 need(gl.getError()===gl.NO_ERROR,"Actual readback failed");return {w,h,b};
}
export function compareActualPixels(a,b){
 need(a.w===b.w&&a.h===b.h&&a.b.length===b.b.length,"Same backing required");
 let different=0,rgbPeak=0,alphaPeak=0;
 for(let i=0;i<a.b.length;i+=4){let d=0;for(let j=0;j<3;j++)d=Math.max(d,Math.abs(a.b[i+j]-b.b[i+j]));rgbPeak=Math.max(rgbPeak,d);const alpha=Math.abs(a.b[i+3]-b.b[i+3]);alphaPeak=Math.max(alphaPeak,alpha);if(d||alpha)different++;}
 return {w:a.w,h:a.h,different,rgbPeak,alphaPeak};
}
