// Optional original ambient hooks on the shared source clock, no new raster
// surfaces or per-frame texture uploads. Exact geometry/source, visual held.
import {createBlossomGpuController,BLOSSOM_TREE_BOX} from "./gpu-blossom.js";
import {spriteTokens} from "./gpu-command-stream.js";
import {packCompoundClip} from "./gpu-native-stencil-scopes.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {PROVIDER_ASSETS} from "./native-asset-contract.js";
import {NATIVE_ROUTE_ASSETS} from "./native-world-contract.js";
const freeze=Object.freeze,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const LAMP_BOX=freeze([528,163,66,70]),LAMP_SOURCE=freeze([32,112,85,94]);
const LAMP_PATH=freeze([[67,143],[72,134],[76,143],[88,151],[86,155],[86,176],[90,180],[73,185],[56,181],[59,176],[59,155],[56,151]]);
const slots=freeze(["hook:blossom-tree","hook:pond-petals","hook:lantern"]);
const capStencil="native-ordered-compound-stencil",yes=(v,m)=>{if(!v)throw Error(m);};
const point=([a,b,c,d,e,f],x,y)=>[a*x+c*y+e,b*x+d*y+f];
function quad(matrix,[x,y,w,h]){return [[x,y],[x+w,y],[x,y+h],[x+w,y+h]].flatMap(([u,v])=>point(matrix,u,v));}
function ellipse(c){
 yes(c.kind==="shape"&&c.shape==="native-analytic"&&c.type===3&&eq(c.geom,[0,0,3,1.5])&&eq(c.clip,[BLOSSOM_TREE_BOX[0],BLOSSOM_TREE_BOX[1],BLOSSOM_TREE_BOX[0]+BLOSSOM_TREE_BOX[2],BLOSSOM_TREE_BOX[1]+BLOSSOM_TREE_BOX[3]]),"Original blossom ellipse mismatch");
 const rect=[-3,-1.5,6,3],m=c.matrix;
 return {kind:"shape",shape:"ellipse",rect,matrix:m.slice(),quad:quad(m,[-4,-2.5,8,5]),radius:0,stroke:0,color:"#ffd4ec",alpha:c.col0[3],gradient:null,clip:null};
}
function clipped(box,commands){const scope={rect:[...box]};packCompoundClip(scope);return [{kind:"clip-push",scope},...commands,{kind:"clip-pop"}];}
export function lowerBlossomTree(frame){return clipped(frame.tree.box,frame.tree.commands.map(c=>c.kind==="shape"&&c.shape==="native-analytic"?ellipse(c):c));}
export function lampHit(p){
 const [l,t,w,h]=LAMP_BOX,[a,b,c,d]=LAMP_SOURCE,x=a+(p[0]-l)*c/w,y=b+(p[1]-t)*d/h;
 let inside=false;for(let i=0,j=LAMP_PATH.length-1;i<LAMP_PATH.length;j=i++){
  const [x0,y0]=LAMP_PATH[j],[x1,y1]=LAMP_PATH[i],cross=(x-x0)*(y1-y0)-(y-y0)*(x1-x0);
  if(Math.abs(cross)<1e-10&&x>=Math.min(x0,x1)&&x<=Math.max(x0,x1)&&y>=Math.min(y0,y1)&&y<=Math.max(y0,y1))return true;
  if((y1>y)!==(y0>y)&&x<(x0-x1)*(y-y1)/(y0-y1)+x1)inside=!inside;
 }return inside;
}
function halo(x,y,r,color,mid,strength){
 const [l,t,w,h]=LAMP_BOX,[a,b,c,d]=LAMP_SOURCE,m=[w/c,0,0,h/d,l-a*w/c,t-b*h/d],rect=[x-r,y-r,2*r,2*r];
 return {kind:"shape",shape:"radial",rect,matrix:m,quad:quad(m,[x-r-1,y-r-1,2*r+2,2*r+2]),radius:0,stroke:0,color,alpha:strength,gradient:{x,y,r,stops:[[0,color],[.5,mid],[1,color+"00"]]},clip:null};
}
export function lanternCommands(t,lit){
 // Literal original reading lamp callback, including source time in reduced mode.
 return clipped(LAMP_BOX,[halo(72,164,39,"#ffab35","rgba(255,171,53,0.5)",.29+.016*Math.sin(t*.93)+.3*Math.exp(-(t-lit))),halo(73,174,16,"#ffcf57","rgba(255,207,87,0.5)",.17)]);
}
function ambientRoom({map,assets,slotKeys},observe){
 yes(eq(map.boxes["reading-lamp"],LAMP_BOX),"Original reading lamp box mismatch");
 const tree=createBlossomGpuController(map,assets.json("blossomMotion"),{tokens:spriteTokens({branches:assets.textureSizes.branches}),reducedPolicy:"c75"});
 let latest=null,revision=-1,lit=-100,lights=0,scatters=0;
 function hit(route,p){if(!p)return null;return route==="lamp"&&lampHit(p.point)?"lamp":route==="blossom"&&tree.hit(...p.point)?"blossom":null;}
 function activate(route,target,p,ctx){if(target!==hit(route,p)||!target)return false;const c=ctx.clock;if(route==="lamp"){lit=c.t;lights++;return true;}const ok=tree.scatter(c.t,c.reduced);if(ok)scatters++;return ok;}
 function advance(ctx){const c=ctx.clock;yes(c.revision>revision,"Duplicate original ambient tick");revision=c.revision;const f=tree.advance(c.revision,c.t,c.reduced);
 latest=freeze({slots:freeze({"hook:blossom-tree":{commands:lowerBlossomTree(f)},"hook:pond-petals":{commands:f.pond.commands},"hook:lantern":{commands:lanternCommands(c.t,lit)}}),state:freeze({tree:f.state,lit,lights,scatters,time:c.t,reduced:c.reduced,strictRasterQualified:false})});}
 function snapshot(ctx){yes(latest&&eq(Object.keys(latest.slots).sort(),slotKeys["original-ambient"].slice().sort()),"Original ambient painter scope mismatch");if(observe)observe("original-ambient",structuredClone(latest),ctx.clock);return latest;}
 // Original c75 render calls all three callbacks even under reduced motion.
 return {initialize:advance,advance,snapshot,hit,activate,wantsFrame:()=>true};
}
const binding=(id,requires,maxCommands)=>freeze({owner:"original-ambient",requires:freeze(requires),maxCommands,assetKeys:freeze([...(PROVIDER_ASSETS[id]??["worldMap"])])});
export function extendNativeOriginalAmbientAssembly(base,map,{observe=null}={}){
 yes(base?.fixture&&base.pointerOwner==="player-room"&&!base.owners["original-ambient"]&&slots.every(k=>base.fixture.excludedSlotKeys.includes(k)),"Ambient extension requires one existing shared player/scoped assembly");
 const full=createNativeScenePlan(map),wanted=new Set([...base.fixture.slotKeys,...slots]),selected=full.filter(s=>wanted.has(s.key)),excluded=full.filter(s=>!wanted.has(s.key));
 const hooks=freeze({...base.hooks,"blossom-tree":binding("blossom-tree",["sprite","sprite-parent-clip","shape",capStencil],35),"pond-petals":binding("pond-petals",["shape"],15),lantern:binding("lantern",["shape",capStencil],4)});
 const routes=freeze({...base.routes,lamp:freeze({owner:"original-ambient",assetKeys:NATIVE_ROUTE_ASSETS.lamp}),blossom:freeze({owner:"original-ambient",assetKeys:NATIVE_ROUTE_ASSETS.blossom})});
 const inputKeys=freeze([...new Set([...base.fixture.inputKeys,...Object.values(hooks).flatMap(b=>b.assetKeys),...routes.lamp.assetKeys,...routes.blossom.assetKeys])]);
 const fixture=freeze({...base.fixture,id:base.fixture.id+"-original-ambient",hooks:freeze(Object.keys(hooks)),routes:freeze(Object.keys(routes)),inputKeys,slotKeys:freeze(selected.map(s=>s.key)),excludedSlotKeys:freeze(excluded.map(s=>s.key))});
 const capabilities=freeze([...new Set([...base.capabilities,"sprite-parent-clip","shape",capStencil])]);
 return freeze({...base,fixture,hooks,routes,capabilities,maxCommands:base.maxCommands+54,owners:freeze({...base.owners,"original-ambient":freeze({create:setup=>ambientRoom(setup,observe)})})});
}
