import {createNativeAssetRegistry} from "./native-asset-registry.js";
import {PACKED_SKY_RAW as R} from "./native-packed-sky-raw-source.js";
const need=(ok,s)=>{if(!ok)throw Error("SKY actual private HOLD: "+s);};
const root=new URL("../",location.href),qp=new URLSearchParams(location.search);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
async function literalReference(result){
 // Diagnostic independent original HTMLImage only AFTER registry RAW owner
 // retired. This is not runtime work or a simultaneous decoded sky.
 const res=await fetch(new URL("assets/layered/sky.webp",root),{cache:"force-cache",credentials:"same-origin",redirect:"error"});need(res.ok,"literal source response");
 const b=new Uint8Array(await res.arrayBuffer());need(b.byteLength===R.sourceBytes&&await sha(b)===R.sourceSHA256,"literal source bytes");
 const im=new Image(),url=URL.createObjectURL(new Blob([b],{type:"image/webp"}));
 try{
  im.src=url;await im.decode();need(im.naturalWidth===1344&&im.naturalHeight===756,"literal source dimensions");
  const v=result.view,c=document.createElement("canvas");c.width=v.width;c.height=v.height;const g=c.getContext("2d",{alpha:false}),q=result.commands[0].quad,[sx,sy,dx,dy]=v.projection;
  g.setTransform(sx,0,0,sy,dx,dy);g.drawImage(im,q[0],q[1],q[2]-q[0],q[5]-q[1]);return c.toDataURL("image/png").split(",")[1];
 }finally{URL.revokeObjectURL(url);im.removeAttribute("src");}
}
async function main(){
 need(["127.0.0.1","localhost","::1","[::1]"].includes(location.hostname)&&qp.get("diagnostic")==="sky-only"&&qp.get("softwareCorrectness")==="1","explicit private SW diagnostic");
 const registry=createNativeAssetRegistry({stageRoot:root.href,manifestURL:"frozen-art-manifest.json",privatePackedSkyShaderQualification:true,hidden:()=>document.hidden});
 try{
  const assets=await registry.load({fixture:{id:"packed-yuv-sky-actual-shader",inputKeys:["sky","worldMap"]},capabilities:["sprite"]});
  need(assets.snapshot().decoded===0&&assets.rawSkySnapshot().rawBytes===R.rawBytes&&!assets.rawSkySource,"actual private RAW lease");
  const result=await assets.qualifyPackedSkyShader(true);need(assets.rawSkySnapshot().rawBytes===0&&assets.snapshot().closed,"RAW retirement");
  const reference=await literalReference(result);
  window.__SKY_READY=Object.freeze({...result,referencePNG:reference,rawRetired:true,registry:assets.snapshot(),rawOwner:assets.rawSkySnapshot()});
 }finally{registry.dispose();await registry.drainRawSky();}
}
main().catch(e=>{window.__SKY_ERROR=String(e?.stack??e);console.error(e);});
