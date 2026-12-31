// Local source-only NAPI proof; test only getImageData, not browser GL.
import assert from "node:assert/strict";import fs from "node:fs";import crypto from "node:crypto";import {createRequire} from "node:module";const require=createRequire(import.meta.url);const {createCanvas,Path2D,loadImage}=require("@napi-rs/canvas");globalThis.Path2D=Path2D;
import {createLoungeCat,petGeometry,paintPetArm,paintPetGlove} from "../labs/world/lounge-cat.js";
import {createProjectedCatSpecs} from "../labs/world/native-projected-cat.js";
import {planProjectedTarget,prepareProjectedCanvas} from "../labs/world/native-projected-actor-owner.js";
const root=process.argv[2];if(!root)throw Error("Usage: node tests/native-projected-cat-source.mjs <fresh canonical stage>");
const stage=root+"/test",manifest=JSON.parse(fs.readFileSync(root+"/frozen-art-manifest.json")),rowsByPath=new Map(manifest.files.map(r=>[r.destination,r]));
for(const path of ["test/world.json","test/cat.png","test/sofa-0.webp"]){const row=rowsByPath.get(path),b=fs.readFileSync(root+"/"+path);assert(row);assert.equal(b.length,row.bytes);assert.equal(crypto.createHash("sha256").update(b).digest("hex"),row.sha256);}
const map=JSON.parse(fs.readFileSync(stage+"/world.json")),B=map.boxes.cat,S=createProjectedCatSpecs();
const catArt=await loadImage(stage+"/cat.png"),bg=await loadImage(stage+"/sofa-0.webp"),plate=map.layers.find(x=>x[0]==="sofa-0"),pb=[plate[1]/1.5-28,plate[2]/1.5-53,(plate[3]-plate[1])/1.5,(plate[4]-plate[2])/1.5];
const poses=[];for(const reduced of [false,true])for(const side of ["left","right"]){const c=createLoungeCat(B),[x,y,w,h]=B;c.sit([x+w*(side==="left"?.2:.8),y+h*.5],-.7,0,reduced);for(let i=0;i<=240;i++){const t=i/60,p=petGeometry(c.update(t),B,reduced);if(p?.reach)poses.push({t,p:Object.freeze(p),side,reduced});}}
assert.equal(poses.length,881);
const rows=[];for(const [name,P] of [["desktop",[1.252900232,1.252900232,118.051044,66.403712]],["mobile",[.556547619,.556547619,16,633.625]],["fractional",[1.473,1.381,25.27,75.12]]]){
 const [sx,sy,ox,oy]=P,l=Math.floor(375*sx+ox)-3,t=Math.floor(325*sy+oy)-3,r=Math.ceil(540*sx+ox)+3,b=Math.ceil(425*sy+oy)+3,w=r-l,h=b-t;
 const reference=createCanvas(w,h),candidate=createCanvas(w,h),a=reference.getContext("2d"),c=candidate.getContext("2d"),targets=Object.values(S).map(()=>createCanvas(1,1)),local=targets.map(z=>z.getContext("2d"));
 const rawDirect=createCanvas(w,h),rawLocal=createCanvas(w,h),rd=rawDirect.getContext("2d"),rl=rawLocal.getContext("2d");
 const transform=(g)=>g.setTransform(sx,0,0,sy,ox-l,oy-t),reset=g=>{g.reset();g.fillStyle="#101829";g.fillRect(0,0,w,h);transform(g);g.drawImage(bg,...pb);};
 const near=(g,p)=>{g.save();g.translate(...B.slice(0,2));g.beginPath();g.rect(0,0,B[2],B[3]);g.clip();g.drawImage(catArt,0,0,B[2],B[3]);g.restore()};
 let peak=0,over5=0,changed=0,framesOver5=0,rawAlphaPeak=0,rawAlphaChanged=0,rawPremulPeak=0,rawPremulOver5=0,outsideSupport=0,maxPixels=0,maxOne=0,localMs=[],directMs=[],catSourcePasses=0;
 for(const q of poses){
  reset(a);reset(c);
  const start=performance.now();if(q.side==="left")near(a,q.p);paintPetArm(a,q.p);if(q.side==="right")near(a,q.p);paintPetGlove(a,q.p);directMs.push(performance.now()-start);
  const plans=Object.values(S).map(s=>planProjectedTarget(s.bounds(q.p),P,s));
  const time=performance.now();for(let i=0;i<2;i++)prepareProjectedCanvas(targets[i],local[i],plans[i],Object.values(S)[i].paint,q.p);localMs.push(performance.now()-time);
  const sample=i=>{c.save();c.resetTransform();c.drawImage(targets[i],plans[i].rect[0]-l,plans[i].rect[1]-t);c.restore();};
  if(q.side==="left")near(c,q.p);sample(0);if(q.side==="right")near(c,q.p);sample(1);
  maxPixels=Math.max(maxPixels,plans.reduce((v,z)=>v+z.pixels,0));maxOne=Math.max(maxOne,...plans.map(x=>x.pixels));
  // Real direct transparent author pass vs 1:1 projected local support. Validate
  // outside support explicitly and measure raw alpha and premultiplied RGB.
  for(let j=0;j<2;j++){rd.reset();rl.reset();transform(rd);Object.values(S)[j].paint(rd,q.p);rl.drawImage(targets[j],plans[j].rect[0]-l,plans[j].rect[1]-t);const d=rd.getImageData(0,0,w,h).data,z=rl.getImageData(0,0,w,h).data,[px,py,pw,ph]=plans[j].rect;
   for(let i=0;i<d.length;i+=4){const x=l+(i/4)%w,y=t+Math.floor(i/4/w),da=Math.abs(d[i+3]-z[i+3]);rawAlphaPeak=Math.max(rawAlphaPeak,da);if(da)rawAlphaChanged++;let pm=0;for(let k=0;k<3;k++)pm=Math.max(pm,Math.abs(Math.round(d[i+k]*d[i+3]/255)-Math.round(z[i+k]*z[i+3]/255)));rawPremulPeak=Math.max(rawPremulPeak,pm);if(pm>5)rawPremulOver5++;if(d[i+3]&&!(x>=px&&x<px+pw&&y>=py&&y<py+ph))outsideSupport++;}
  }
  const A=a.getImageData(0,0,w,h).data,C=c.getImageData(0,0,w,h).data;let max=0,n=0,alpha=0;
  for(let i=0;i<A.length;i+=4){const d=Math.max(Math.abs(A[i]-C[i]),Math.abs(A[i+1]-C[i+1]),Math.abs(A[i+2]-C[i+2]));if(d)changed++;if(d>5)n++;max=Math.max(max,d);alpha=Math.max(alpha,Math.abs(A[i+3]-C[i+3]));}
  peak=Math.max(peak,max);over5+=n;framesOver5+=n>0;assert.equal(alpha,0);catSourcePasses+=2;
 }
 const perc=(v,p)=>v.slice().sort((a,b)=>a-b)[Math.ceil(v.length*p)-1];rows.push({name,projection:P,roi:[l,t,w,h],poses:poses.length,passes:catSourcePasses,peak,over5,framesOver5,changed,rawAlphaPeak,rawAlphaChanged,rawPremulPeak,rawPremulOver5,outsideSupport,maxPixels,maxOne,nominalUploadBytesPerDirtyFrame:maxPixels*4,localRasterMs:{p50:perc(localMs,.5),p95:perc(localMs,.95),p99:perc(localMs,.99),max:Math.max(...localMs)},directPaintMs:{p50:perc(directMs,.5),p95:perc(directMs,.95),p99:perc(directMs,.99)},strict:over5===0&&rawAlphaChanged===0&&rawPremulOver5===0&&outsideSupport===0});
}
console.log(JSON.stringify({rows,sourceOnly:true,browserGL:false,hardwarePerformance:false,nativeDirect:"HOLD: current native vector backend cannot represent original dynamic quadratics and literal SVG fill/stroke"}));if(rows.some(r=>!r.strict))process.exitCode=1;
