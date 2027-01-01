import {createPrivatePortalOpeningSource as baseSource,createPrivatePortalOpeningGpu as baseGpu} from "./native-portal-opening-7828-oracle.js";
import {createPrivatePortalOpeningSource as foldSource,createPrivatePortalOpeningGpu as foldGpu} from "./native-portal-opening-owner.js";
const need=(v,m)=>{if(!v)throw Error(m);},map=await (await fetch("./world.json")).json();
const sources=[baseSource(map),foldSource(map)], canvases=[...document.querySelectorAll("canvas")], gls=canvases.map(c=>c.getContext("webgl2",{alpha:false,preserveDrawingBuffer:true})),projection=[1,1,-380,-160];
need(gls.every(Boolean),"Two actual GPU contexts");gls.forEach(gl=>{gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.viewport(0,0,160,200);});
const owners=[baseGpu(gls[0],sources[0].port),foldGpu(gls[1],sources[1].port,{staged:true})];
let revision=0;const context=(wall,reduced)=>({visible:true,revision:++revision,portalWall:wall,reduced});
function store(gl){return [gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_FLIP_Y_WEBGL].map(k=>gl.getParameter(k));}
function sample(wall,reduced=false,activate=false){
 let c=context(wall,reduced);if(activate)sources.forEach(s=>need(s.activate([405.675,278.495],c),"Exact portal stone admission"));const receipts=sources.map(s=>s.capture(c));need(JSON.stringify(receipts[0].pose)===JSON.stringify(receipts[1].pose),"Matched exact source clock");
 const pixels=[],stateBefore=gls.map(store);owners[0].prepare(receipts[0]);const token=owners[1].planFrame(receipts[1]);let transfers=0;
 if(token.dirty)need(gls[1].getError()===gls[1].NO_ERROR&&!gls[1].isContextLost(),"preflight");owners[1].writePlan(token,()=>{transfers++;need(!gls[1].isContextLost(),"before transfer");});
 need(owners[1].snapshot().preparedRevision===null,"Staged source published early");if(token.dirty)need(gls[1].getError()===gls[1].NO_ERROR&&!gls[1].isContextLost(),"shared post");
 need(owners[1].readyPlan(token)&&transfers===Number(token.dirty),"shared ready");owners[1].commitPlan(token);
 for(let i=0;i<2;i++){const gl=gls[i];need(JSON.stringify(store(gl))===JSON.stringify(stateBefore[i]),"pixel store restore");gl.clearColor(.08,.09,.12,1);gl.clear(gl.COLOR_BUFFER_BIT);owners[i].sample(projection,160,200);const a=new Uint8Array(160*200*4);gl.readPixels(0,0,160,200,gl.RGBA,gl.UNSIGNED_BYTE,a);need(gl.getError()===gl.NO_ERROR,"diagnostic readback");pixels.push(a);}
 need(pixels[0].every((v,i)=>v===pixels[1][i]),"Exact raw pixel mismatch");let distinct=new Set();for(let i=0;i<pixels[0].length;i+=4)distinct.add(pixels[0][i]+","+pixels[0][i+1]+","+pixels[0][i+2]);need(distinct.size>200,"Blank portal source");
 return {pose:receipts[0].pose,rawExact:true,distinct:distinct.size,states:owners.map(o=>o.snapshot()),dirty:token.dirty};
}
window.__PORTAL_FOLD={sample,resetStoreAndPark:()=>{for(const gl of gls){gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0);gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,0);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,0);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);}sources.forEach(s=>s.park());owners.forEach(o=>o.park());},nondefault:()=>{for(const gl of gls){gl.pixelStorei(gl.UNPACK_ROW_LENGTH,7);gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,2);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,3);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);}}};