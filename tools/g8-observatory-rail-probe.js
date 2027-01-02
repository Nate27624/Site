// Proof-only original source access; no product code.
 globalThis.__nativeRailPartsProof=()=>{
  if(!railStock?.complete||!railStock.naturalWidth)return null;
  const W=312,H=90,parts=retainedObservatoryRail({density:1,width:W,height:H}).parts();if(parts?.length!==5)throw Error("original rail part inventory");
  const mk=()=>{const c=document.createElement("canvas");c.width=W;c.height=H;return c;},a=mk(),b=mk(),ga=a.getContext("2d",{alpha:true,willReadFrequently:true,colorSpace:"srgb"}),gb=b.getContext("2d",{alpha:true,willReadFrequently:true,colorSpace:"srgb"});
  const clear=g=>{g.resetTransform();g.globalAlpha=1;g.clearRect(0,0,W,H);g.lineJoin=g.lineCap="round";};
  const rect=p=>{const q=p.quad(),x=Math.round(q[0]*W),y=Math.round(q[1]*H),r=Math.round(q[2]*W),bot=Math.round(q[5]*H);if(r-x!==p.source.width||bot-y!==p.source.height)throw Error("exact rail source grid");return [x,y,r-x,bot-y];};
  const tiles=parts.map(p=>({id:p.id,rect:rect(p),png:p.source.toDataURL("image/png").split(",")[1]}));
  const native=t=>{const old=g,ctx=getContext();g=ga;setContext(ga);clear(ga);ga.save();try{ga.translate(-543,-193);paintObservatoryRail();for(const x of observatoryRailLights){const top=observatoryBeamY(x);halo(x,top-4,19,'#ff8719',.56+.04*sin(t+x));star(x,top-5,4.4,'#fff6af');}}finally{ga.restore();g=old;setContext(ctx);}};
  let maxMean=0,maxP95=0,maxPeak=0,maxAlpha=0,samples=[];
  for(let n=0;n<660;n++){const t=n<330?n/60:6.17+(n-330)/17.3;native(t);clear(gb);for(const p of parts){const q=rect(p);gb.save();gb.globalAlpha=p.alpha?p.alpha(t):1;gb.drawImage(p.source,q[0],q[1]);gb.restore();}
    const x=ga.getImageData(0,0,W,H).data,y=gb.getImageData(0,0,W,H).data;let total=0,count=0,peak=0,alpha=0;const hist=new Uint32Array(256);
    for(let i=0;i<x.length;i+=4){if(!x[i+3]&&!y[i+3])continue;count+=4;for(let k=0;k<4;k++){const d=k===3?Math.abs(x[i+k]-y[i+k]):Math.abs(Math.round(x[i+k]*x[i+3]/255)-Math.round(y[i+k]*y[i+3]/255));total+=d;hist[d]++;peak=Math.max(peak,d);if(k===3)alpha=Math.max(alpha,d);}}
    let p95=0,cum=0;for(let j=0;j<256;j++){cum+=hist[j];if(cum>=count*.95){p95=j;break;}}
    maxMean=Math.max(maxMean,total/count);maxP95=Math.max(maxP95,p95);maxPeak=Math.max(maxPeak,peak);maxAlpha=Math.max(maxAlpha,alpha);if(n%60===0||n===659)samples.push({t,mean:total/count,p95,peak,alpha});}
  return {sourceCount:660,sourceSize:[W,H],box:observatoryRailBox,tiles,maxMean,maxP95,maxPeak,maxAlpha,samples,lanterns:observatoryRailLights.map(x=>({x,y:observatoryBeamY(x)-4,starY:observatoryBeamY(x)-5}))};
 };

 // Exact source painter with an optional authoring-only endpoint alpha
 // override. Production uses the original authored phase expression.
 globalThis.__nativeRailAt=(time,alpha=null)=>{
  const e=document.querySelector('#layered-observatory-rail'),ctx=e.getContext("2d"),old=g,prior=getContext();g=ctx;setContext(ctx);ctx.resetTransform();ctx.clearRect(0,0,e.width,e.height);ctx.globalAlpha=1;ctx.lineJoin=ctx.lineCap="round";ctx.save();
  try{ctx.scale(e.width/312,e.height/90);ctx.translate(-543,-193);paintObservatoryRail();for(let i=0;i<observatoryRailLights.length;i++){const x=observatoryRailLights[i],top=observatoryBeamY(x);halo(x,top-4,19,'#ff8719',alpha===null ? .56+.04*sin(time+x):alpha[i]);star(x,top-5,4.4,'#fff6af');}}finally{ctx.restore();g=old;setContext(prior);}
  return true;
 };
