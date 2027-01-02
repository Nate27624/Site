import {paintStudyVault} from "../../src/rooms/study/study-vault-paint.js";
import {createStudyRasterGpu} from "./native-study-raster-gpu.js";
import {createNativeScenePlan} from "./native-scene-order.js";
const F=Object.freeze,need=(ok,m)=>{if(!ok)throw Error("Study vault: "+m);},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const VAULT_ID="wall-vault",VAULT_SLOT="effect:"+VAULT_ID,VAULT_CAP="native-original-study-vault";
export const VAULT_BOX=F([1205,310,94,144.984375]),VAULT_SIZE=F([94,145]);
export const VAULT_PARENT="9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3",VAULT_CLEAN="eae4188dada1168c26fc2d07fb853931884d7841ab6a834656a1b2158ef20f51",VAULT_BYTES=2191744,VAULT_DEST="test/vault-variant/base-consolidated-0.webp";
const admitted=new WeakMap();
export function ownsStudyVault(c,rev,time,reduced){return admitted.has(c)&&c.revision===rev&&c.state.time===time&&c.state.still===reduced&&Object.isFrozen(c.state);}
export function makeStudyVaultMap(study){
 const g=study.staticMerge?.groups?.find(x=>x.name==="base-consolidated-0"),slots=study.painterBands?.base;
 need(g?.sha256===VAULT_PARENT&&study.studyBooksMotion&&!study.studyVaultMotion&&!study.boxes[VAULT_ID]&&slots.at(-1)?.effect==="desk-chair-model","exact source predecessor");
 need(same(study.captureMembers.find(x=>x.id==="layered-wall-vault"),{id:"layered-wall-vault",z:240,order:112,originalBand:"base",capture:"base-3"}),"original source registration");
 const map=structuredClone(study),plate=map.staticMerge.groups.find(x=>x.name==="base-consolidated-0");
 map.studyVaultMotion={native:"465a3e0416a4e32a55339a77a1b290f27d6ffcc1",box:[...VAULT_BOX],size:[...VAULT_SIZE],cleanPlateSha256:VAULT_CLEAN,parentPlateSha256:VAULT_PARENT,cleanPlateRect:[1800,528,1911,740],nativeCaptureRun:53241493144,affectedPixels:18628};map.boxes[VAULT_ID]=[...VAULT_BOX];map.painterBands.base.push({effect:VAULT_ID});
 plate.sha256=VAULT_CLEAN;plate.nativeStudyVault={parentSha256:VAULT_PARENT,support:[1800,528,1911,740],affectedPixels:18628};
 map.effectSources.push({id:"layered-wall-vault",band:"base",z:240,order:112,box:[...VAULT_BOX],visible:true,originallyHidden:false,axisAligned:true,nativeSmallMotion:VAULT_ID});return map;
}
export function createStudyVaultPainter({makeCanvas=(w,h)=>new OffscreenCanvas(w,h)}={}){
 const canvas=makeCanvas(...VAULT_SIZE),g=canvas.getContext("2d",{alpha:true,colorSpace:"srgb",willReadFrequently:true});need(g,"source context");let signature=null,mask=null,paints=0,closed=false;
 function paint(age){const s=String(Math.min(1.45,age));if(s===signature)return false;g.resetTransform();g.clearRect(0,0,...VAULT_SIZE);g.save();g.lineJoin=g.lineCap="round";try{paintStudyVault(g,Math.min(1.45,age));}finally{g.restore();}signature=s;mask=null;paints++;return true;}
 function hit(p){const [x,y,w,h]=VAULT_BOX,u=(p[0]-x)/w,v=(p[1]-y)/h;if(u<0||u>1||v<0||v>1||signature===null)return false;mask??=g.getImageData(0,0,...VAULT_SIZE).data;const i=Math.floor(u*94),j=Math.floor(v*145);for(let y=Math.max(0,j-3);y<Math.min(145,j+4);y++)for(let x=Math.max(0,i-3);x<Math.min(94,i+4);x++)if(mask[(y*94+x)*4+3]>20)return true;return false;}
 return F({canvas,paint,hit,signature:()=>signature,paints:()=>paints,dispose(){closed=true;canvas.width=canvas.height=1;mask=null;}});
}
export function extendNativeStudyVaultAssembly(base,map){
 need(base.fixture&&base.effects["study-books"]&&map.studyVaultMotion?.cleanPlateSha256===VAULT_CLEAN&&!base.effects[VAULT_ID],"exact source extension");
 const selected=new Set([...base.fixture.slotKeys,VAULT_SLOT]),keys=createNativeScenePlan(map).filter(s=>selected.has(s.key)).map(s=>s.key);
 need(keys[keys.indexOf(VAULT_SLOT)-1]==="effect:desk-chair-model","source order");
 const owner=F({create({slotKeys}){need(same(slotKeys[VAULT_ID],[VAULT_SLOT]),"one source slot");const painter=createStudyVaultPainter();let clock=null,t=0,at=-100,serial=0,reduced=false,closed=false;
 function nextTime(c){return t+(clock&&!c.reduced&&!reduced?c.t-clock.t:clock?0:c.reduced?0:c.t);}
 function advance({clock:c}){need(!closed&&c.visible&&(!clock||c.revision>clock.revision),"shared clock");t=nextTime(c);clock=c;reduced=c.reduced;}
 function hit(route,p){return !closed&&route===VAULT_ID&&p?.point&&painter.hit(p.point)?VAULT_ID:null;}
 function activate(route,id,p,ctx){if(ctx.clock.reduced||id!==VAULT_ID||hit(route,p)!==id)return false;at=nextTime(ctx.clock);serial++;return true;}
 function snapshot(ctx){need(clock?.revision===ctx.clock.revision,"source frame");const age=t-at;painter.paint(age);const state=F({time:clock.t,still:clock.reduced,age,serial,paintCount:painter.paints(),signature:painter.signature()});const c=F({kind:VAULT_CAP,key:VAULT_ID,revision:clock.revision,state});admitted.set(c,F({canvas:painter.canvas,signature:painter.signature()}));return F({slots:F({[VAULT_SLOT]:F({commands:F([c])})}),state});}
 return F({initialize:advance,advance,snapshot,hit,activate,wantsFrame:()=>!reduced&&t-at<1.45,dispose(){closed=true;painter.dispose();}});
 }});
 const routes=[...base.fixture.routes];routes.splice(routes.indexOf("scope"),0,VAULT_ID);
 const fixture=F({...base.fixture,id:base.fixture.id+"-study-vault",effects:F([...base.fixture.effects,VAULT_ID]),inputKeys:F([...base.fixture.inputKeys,"vaultCleanPatch"]),routes:F(routes),slotKeys:F(keys),excludedSlotKeys:F(base.fixture.excludedSlotKeys.filter(k=>k!==VAULT_SLOT))});
 return F({...base,fixture,effects:F({...base.effects,[VAULT_ID]:F({owner:VAULT_ID,requires:F([VAULT_CAP]),maxCommands:1,assetKeys:F(["worldMap","vaultCleanPatch"])})}),routes:F({...base.routes,[VAULT_ID]:F({owner:VAULT_ID,assetKeys:F(["worldMap","vaultCleanPatch"])})}),owners:F({...base.owners,[VAULT_ID]:owner}),capabilities:F([...base.capabilities,VAULT_CAP]),maxCommands:base.maxCommands+1});
}
export const createStudyVaultGpu=(gl,options={})=>createStudyRasterGpu(gl,{...options,box:VAULT_BOX,size:VAULT_SIZE,admitted});
