// Source-only native mailbox actor provider. Actual registerMailbox owns authored
// motion. Glyphs are generated offline, hash-pinned, and uploaded once, not live Canvas.
import {registerMailbox} from "../../src/rooms/mailbox/mailbox.js";
import {spriteTokens,createSpriteRecorder} from "./gpu-command-stream.js";
import {spriteHit} from "./sprite-hit.js";
export const MAIL_IDS=Object.freeze(["mailbox","mail-door","mail-flag","mail-letter"]);
export const MAIL_SOURCE=Object.freeze({
 mailbox:{size:[99,99],sha256:"37919e618ada78a7a95d95c6af14babcdf389644ba8e6d47a5e9af342513b906",alpha:[23,12,68,49]},
 "mail-door":{size:[99,99],sha256:"077375a4d66225c7ece052cc2d124b5ceec5043b46ed2d5437a25ceb5391290f",alpha:[23,19,46,49]}
});
export const MAIL_MASKS=Object.freeze({
 mailbox:"b52640b5a18a80dac48ce00282544c116c8d002a1f573ca9c8b0ff82bdadf60b",
 "mail-door":"08e10c03d7f13d2b0ff3337655eadeb5230028cd880fd730fc1bddacb60a1b50",
 "mail-post":"26542d4b4df29a0ddbf5387c3c40579777e7648239c7fef011591ac26905b9f3",
 "mail-garden":"8fc0d5aba7e4b2a46d84fc080597ee91ee22d5f6ac7c375e4762f77be9be9dda"
});
const glyphs=[],bySignature=new Map(),SCALE=4;
const signature=(...args)=>JSON.stringify(args);
const esc=s=>String(s).replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;");
function glyph(key,args,box,body){
 const id="mail-glyph-"+key,[x,y,w,h]=box,size=[w*SCALE,h*SCALE];
 if(bySignature.has(signature(...args)))throw Error("Duplicate mailbox glyph");
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+size[0]+'" height="'+size[1]+'" viewBox="'+box.join(" ")+'">'+body+'</svg>';
 const row=Object.freeze({id,signature:signature(...args),box:Object.freeze(box),size:Object.freeze(size),svg});glyphs.push(row);bySignature.set(row.signature,row);
}
function pathGlyph(key,d,fill,stroke,box){
 // Fill and stroke are separate engine commands: native globalAlpha on
 // both operations means combining them into one image would change overlap.
 glyph(key+"-fill",["fill",d,fill],box,'<path d="'+esc(d)+'" fill="'+esc(fill)+'"/>');
 glyph(key+"-stroke",["stroke",d,stroke,1.15],box,'<path d="'+esc(d)+'" fill="none" stroke="'+esc(stroke)+'" stroke-width="1.15" stroke-linejoin="round" stroke-linecap="round"/>');
}
pathGlyph("interior","M30 51V37C31 21 53 24 53 42V56Z","#301429","#ff9672",[27,18,30,42]);
pathGlyph("flag","M68 5L82 2 80 7 82 10 68 13Z","#ef4338","#361d30",[65,-1,20,17]);
pathGlyph("letter-body","M-11 -7H11V7H-11Z","#fff1c2","#361d30",[-14,-10,28,20]);
pathGlyph("letter-fold","M-11 -7L0 2 11 -7Z","#fff8d7","#c2885b",[-14,-10,28,15]);
for(const [key,color,width] of [["pole-dark","#532737",3],["pole-light","#ffc781",1]])
 glyph(key,["line",color,width,68,21,68,5],[64,1,8,24],'<path d="M68 21L68 5" fill="none" stroke="'+color+'" stroke-width="'+width+'" stroke-linecap="round"/>');
glyph("seal",["oval",0,1,2.3,2.3,"#c43938"],[-4,-3,8,8],'<ellipse cx="0" cy="1" rx="2.3" ry="2.3" fill="#c43938"/>');
const starPoints=Array.from({length:8},(_,j)=>{const d=j%2?2*.23:2;return (14+d*Math.cos(j*Math.PI/4))+','+(-5+d*Math.sin(j*Math.PI/4)*1.38);}).join(" ");
glyph("star",["star",14,-5,2,"#ffe58a"],[10,-9,8,8],'<polygon points="'+starPoints+'" fill="#ffe58a"/>');
export const MAIL_GLYPH_PLAN=Object.freeze(glyphs.slice());
// Build pipeline must rasterize these exact offline SVGs (or same source Path2D),
// verify dimensions and content hashes, and qualify same-phase native pixels.
// No runtime rasterization. Until actual assets/manifest exist, hard fail.
export function mailboxTextureSizes(glyphManifest){
 const sizes=Object.fromEntries(Object.entries(MAIL_SOURCE).map(([k,v])=>[k,v.size]));
 for(const g of MAIL_GLYPH_PLAN){
  const m=glyphManifest?.[g.id];if(!m||m.signature!==g.signature||JSON.stringify(m.box)!==JSON.stringify(g.box)||JSON.stringify(m.size)!==JSON.stringify(g.size)||!/^[a-f0-9]{64}$/.test(m.sha256))throw Error("Missing verified native mailbox glyph: "+g.id);
  sizes[g.id]=g.size;
 }
 if(Object.keys(glyphManifest).length!==MAIL_GLYPH_PLAN.length)throw Error("Unexpected mailbox glyph inventory");
 return sizes;
}
export function createNativeMailboxHit(map,masks){
 for(const id of Object.keys(MAIL_MASKS)){
  const m=map.mailMasks?.[id];if(!m||m.sha256!==MAIL_MASKS[id]||m.size[0]!==99||m.size[1]!==99||masks[id]?.length!==9801)throw Error("Unpinned mailbox hit mask "+id);
 }
 return (point,unit)=>point?.length===2&&Object.keys(MAIL_MASKS).some(id=>spriteHit(masks[id],map.mailMasks[id].size,map.mailMasks[id].box,point,unit));
}
export function createNativeMailboxProviders(map,glyphManifest){
 const sizes=mailboxTextureSizes(glyphManifest),tokens=spriteTokens(sizes),g=createSpriteRecorder(tokens),stage=new EventTarget(),painters=new Map();
 const box=[687,632,99,99];
 for(const id of MAIL_IDS)if(JSON.stringify(map.boxes[id])!==JSON.stringify(box))throw Error("Unexpected native mailbox registration: "+id);
 const choose=(...args)=>{
  const a=bySignature.get(signature(...args));if(!a)throw Error("Unrecognized native glyph signature: "+signature(...args));
  g.drawImage(tokens[a.id],...a.box);
 };
 let authorTime=-10,synced=null;
 registerMailbox({
  registerSprite(id,label,box,draw){painters.set(id,{draw,source:false});},
  registerNook(id,label,box,source,path,draw){if(id==="mailbox"||id==="mail-door")painters.set(id,{draw,source:true});},
  getContext:()=>g,getTime:()=>authorTime,stage,motion:{checked:true},reduce:{matches:false},
  chestShape(d,fill,stroke="#361d30"){choose("fill",d,fill);choose("stroke",d,stroke,1.15);},
  contact(){},
  pivot(x,y,a,draw){g.save();g.translate(x,y);g.rotate(a);g.translate(-x,-y);draw();g.restore();},
  path(color,width,...p){choose("line",color,width,...p);},
  oval(x,y,rx,ry,fill,stroke=null){if(stroke)throw Error("Unexpected mailbox oval stroke");choose("oval",x,y,rx,ry,fill);},
  star(x,y,r,c){choose("star",x,y,r,c);},gold:"#ffe58a"
 });
 for(const id of MAIL_IDS)if(!painters.has(id))throw Error("Mailbox author registration absent "+id);
 function sync(state){
  const v=state.mailbox;
  if(!v||(v.motionAt!==null&&!Number.isFinite(v.motionAt))||!Number.isFinite(state.t))throw Error("Missing mailbox frame snapshot");
  if(v.motionAt!==synced){authorTime=v.motionAt??-10;stage.dispatchEvent(new Event("open-mailbox"));synced=v.motionAt;}
  return state.t;
 }
 function preserveClip(c){
  // Original paintInBox clips every native mailbox piece to the same
  // world-space rectangle. For each vertex (TL,TR,BL,BR), normalized parent
  // coordinates are interpolated by packed backend and clipped to [0,1].
  // Some early flag poses genuinely escape the box; never omit the clip.
  const q=c.quad,parentLocal=q.map((v,i)=>i%2===0?(v-box[0])/box[2]:(v-box[1])/box[3]);
  if(parentLocal.some(v=>!Number.isFinite(v)))throw Error("Invalid native mailbox clip");
  return {...c,parentLocal};
 }
 const max={mailbox:3,"mail-door":1,"mail-flag":4,"mail-letter":6};
 return Object.fromEntries(MAIL_IDS.map(id=>[id,Object.freeze({requires:["sprite","sprite-parent-clip"],maxCommands:max[id],emit(state){
  const t=sync(state),{draw,source}=painters.get(id);
  g.save();g.translate(box[0],box[1]);g.scale(box[2]/(source?120:99),box[3]/(source?120:99));
  try{if(source)draw(t,Infinity,()=>g.drawImage(tokens[id],0,0,120,120));else draw(t,Infinity);}finally{g.restore();}
  const commands=g.finish().map(preserveClip);
  const visible=commands.filter(c=>{
   // At exactly singular hinge scale Canvas paints no area. No opacity or
   // phase change elsewhere, explicit inactive when this source collapses.
   const q=c.quad;return c.alpha>0&&Math.abs((q[2]-q[0])*(q[5]-q[1])-(q[3]-q[1])*(q[4]-q[0]))>1e-12;
  });
  return visible.length?visible:{commands:[],inactive:id==="mail-door"?"native-singular-hinge":"native-authored-inactive"};
 }} )]));
}
