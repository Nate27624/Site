 // Test-only proof: original retained motion and literal original painter
 // are invoked with precisely the actual art loaded by the original room.
 globalThis.__nativeDialPartsProof=()=>{
  const art=getAccents();if(!art?.naturalWidth)return null;
  const W=238,H=112,vis={density:1,width:W,height:H};
  const retained=createStarDialMotion(getAccents)(vis),parts=retained.parts();
  if(!parts||parts.length!==12)throw Error("Original dial exact retained inventory");
  const mk=()=>{const c=document.createElement("canvas");c.id="layered-dial-proof";c.width=W;c.height=H;return c;},a=mk(),b=mk(),ga=a.getContext("2d",{alpha:true,willReadFrequently:true,colorSpace:"srgb"}),gb=b.getContext("2d",{alpha:true,willReadFrequently:true,colorSpace:"srgb"});
  const clear=g=>{g.resetTransform();g.globalAlpha=1;g.clearRect(0,0,W,H);g.lineJoin=g.lineCap="round";};
  const rect=p=>{const q=p.quad(),x=Math.round(q[0]*W),y=Math.round(q[1]*H),r=Math.round(q[2]*W),bot=Math.round(q[5]*H);if(r-x!==p.source.width||bot-y!==p.source.height)throw Error("Exact original part grid");return [x,y,r-x,bot-y];};
  const statics=parts.filter(p=>typeof p.update!=="function").map(p=>({id:p.id,rect:rect(p),png:p.source.toDataURL("image/png").split(",")[1]}));
  const wave=parts.find(p=>p.id==="wave");if(!wave||statics.length!==11)throw Error("Exact dial parts");
  let maxMean=0,maxP95=0,maxPeak=0,maxAlpha=0,maxChanged=0,peakTime=0,peakDiagnostic=null;const samples=[];
  for(let n=0;n<660;n++){
   const t=n<330?n/60:6.17+(n-330)/17.3;clear(ga);ga.save();paintStarDial(ga,art,t);ga.restore();
   clear(gb);
   for(const p of parts){if(p.update)p.update(t);const q=rect(p);gb.save();gb.globalAlpha=p.alpha?p.alpha(t):1;gb.drawImage(p.source,q[0],q[1]);gb.restore();}
   const x=ga.getImageData(0,0,W,H).data,y=gb.getImageData(0,0,W,H).data;let total=0,count=0,peak=0,alphaMax=0,changed=0;const hist=new Uint32Array(256);
   for(let i=0;i<x.length;i+=4){if(!x[i+3]&&!y[i+3])continue;count+=4;let px=0;for(let k=0;k<3;k++){const d=Math.abs(Math.round(x[i+k]*x[i+3]/255)-Math.round(y[i+k]*y[i+3]/255));total+=d;hist[d]++;px=Math.max(px,d);}
    const d=Math.abs(x[i+3]-y[i+3]);total+=d;hist[d]++;alphaMax=Math.max(alphaMax,d);px=Math.max(px,d);peak=Math.max(peak,px);changed+=px>0;}
   let p95=0,cum=0;for(let j=0;j<256;j++){cum+=hist[j];if(cum>=count*.95){p95=j;break;}}
   const mean=total/count;maxMean=Math.max(maxMean,mean);maxP95=Math.max(maxP95,p95);maxChanged=Math.max(maxChanged,changed);maxAlpha=Math.max(maxAlpha,alphaMax);if(peak>maxPeak){maxPeak=peak;peakTime=t;let hits=0,left=W,top=H,right=0,bottom=0,examples=[];for(let i=0;i<x.length;i+=4){let d=Math.abs(x[i+3]-y[i+3]);for(let k=0;k<3;k++)d=Math.max(d,Math.abs(Math.round(x[i+k]*x[i+3]/255)-Math.round(y[i+k]*y[i+3]/255)));if(d>10){const px=i/4%W,py=Math.floor(i/4/W);hits++;left=Math.min(left,px);top=Math.min(top,py);right=Math.max(right,px+1);bottom=Math.max(bottom,py+1);if(examples.length<5)examples.push({px,py,reference:[...x.slice(i,i+4)],parts:[...y.slice(i,i+4)]});}}peakDiagnostic={hits,bounds:[left,top,right,bottom],examples,reference:a.toDataURL("image/png").split(",")[1],retained:b.toDataURL("image/png").split(",")[1]};}
   if(n%60===0||n===659)samples.push({t,mean,p95,peak,alphaMax,changed});
  }
  return {art:{src:String(art.currentSrc??art.src??""),width:art.naturalWidth,height:art.naturalHeight},statics,wave:{rect:rect(wave),pixels:wave.source.width*wave.source.height},sourceCount:660,maxMean,maxP95,maxPeak,maxAlpha,maxChanged,peakTime,samples,peakDiagnostic,backing:{reference:ga.getContextAttributes?.().willReadFrequently??null,retained:gb.getContextAttributes?.().willReadFrequently??null}};
 };
