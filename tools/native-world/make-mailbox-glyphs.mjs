// Offline source-authored mailbox glyph materialization. Never loaded by the world runtime.
// Run from repository checkout with @napi-rs/canvas 0.1.100 installed.
import {createRequire} from "node:module";
import {createHash} from "node:crypto";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import {resolve,dirname} from "node:path";
import {MAIL_GLYPH_PLAN,mailboxTextureSizes} from "../../labs/world/native-mailbox-provider.js";
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require("@napi-rs/canvas");
const version=require("@napi-rs/canvas/package.json").version;
if(version!=="0.1.100")throw Error("Pinned native art compiler required");
const sha=b=>createHash("sha256").update(b).digest("hex");
const root=resolve(process.argv[2]||"");
if(!process.argv[2])throw Error("Pass an explicit output directory");
await mkdir(root,{recursive:true});
const glyphs={};
for(const g of MAIL_GLYPH_PLAN){
 const data=Buffer.from(g.svg,"utf8"),image=await loadImage(data);
 if(image.width!==g.size[0]||image.height!==g.size[1])throw Error("Unexpected authored glyph size "+g.id);
 const c=createCanvas(...g.size),ctx=c.getContext("2d");
 ctx.drawImage(image,0,0);
 const pixels=ctx.getImageData(0,0,...g.size).data;
 if(!pixels.some((v,j)=>j%4===3&&v>0))throw Error("Empty source glyph "+g.id);
 const bytes=c.toBuffer("image/png");
 const again=await loadImage(bytes),check=createCanvas(...g.size),test=check.getContext("2d");
 test.drawImage(again,0,0);
 const checkAlpha=test.getImageData(0,0,...g.size).data;
 let alphaMax=0,premulMax=0;
 for(let j=0;j<pixels.length;j+=4){
  alphaMax=Math.max(alphaMax,Math.abs(pixels[j+3]-checkAlpha[j+3]));
  for(let k=0;k<3;k++)premulMax=Math.max(premulMax,Math.abs(Math.round(pixels[j+k]*pixels[j+3]/255)-Math.round(checkAlpha[j+k]*checkAlpha[j+3]/255)));
 }
 if(alphaMax!==0||premulMax>1)throw Error("Glyph PNG roundtrip changed alpha/premul "+g.id);
 await writeFile(resolve(root,g.id+".png"),bytes);
 glyphs[g.id]={signature:g.signature,box:g.box,size:g.size,sha256:sha(bytes),svgSha256:sha(data),bytes:bytes.length,alphaRoundtripPeak:alphaMax,premulRoundtripPeak:premulMax};
}
mailboxTextureSizes(glyphs);
const out={schema:"native-mailbox-authored-glyphs-v1",generator:"@napi-rs/canvas@"+version,source:"labs/world/native-mailbox-provider.js",scope:"offline immutable authored vectors, actual GPU fidelity not yet qualified",glyphs};
await writeFile(resolve(root,"manifest.json"),JSON.stringify(out,null,2)+"\n");
for(const [id,g] of Object.entries(glyphs)){const b=await readFile(resolve(root,id+".png"));if(sha(b)!==g.sha256)throw Error("Postwrite glyph drift "+id);}
console.log(JSON.stringify({count:Object.keys(glyphs).length,bytes:Object.values(glyphs).reduce((a,g)=>a+g.bytes,0),manifestSha256:sha(await readFile(resolve(root,"manifest.json")))}));
