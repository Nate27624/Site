(()=>{if(!document.documentElement.classList.contains('layered-home')||new URLSearchParams(location.search).get('debug')!=='1')return;const h=document.createElement('div');h.id='temporary-fps';h.style.cssText='position:fixed!important;left:12px!important;bottom:12px!important;display:block!important;visibility:visible!important;z-index:2147483647!important;background:#171421;color:#fff;padding:8px 12px;font:12px monospace;pointer-events:none';h.textContent='FPS: measuring…';document.documentElement.appendChild(h);// Report the slowest 1% and 0.1% as reciprocal mean frame times.
const gaps=[];
function frameStats(){
 const sorted=gaps.slice().sort((a,b)=>b-a);
 const low=f=>{const k=Math.ceil(f*sorted.length);return sorted.length<1/f?'…':(1000*k/sorted.slice(0,k).reduce((a,b)=>a+b,0)).toFixed(1)};
 const missed=sorted.reduce((total,dt)=>total+Math.max(0,Math.round(dt*60/1000)-1),0);
 return ' | 1% / 0.1% low: '+low(.01)+' / '+low(.001)+' | worst: '+(sorted[0]||0).toFixed(1)+' ms | missed @60: '+missed+' / '+sorted.length;
}
let start=0,n=0,slow=0,last=0;function tick(t){if(last&&t>last){gaps.push(t-last);if(gaps.length>1800)gaps.shift()}if(!start){start=t;last=t}if(t-last>25)slow++;last=t;n++;if(t-start>=750){const fps=Math.round((n-1)*1000/(t-start));const p=document.getElementById('layered-stage')?.playerPerformance?.();h.textContent=fps+' FPS | '+slow+' slow frames'+(p?' | render '+p.meanWorkMs.toFixed(1)+' ms | depth '+p.depthMs.toFixed(1)+' ms':' | player stats unavailable')+frameStats();h.style.color=fps>=55?'#a8efb7':fps>=30?'#ffe0a0':'#ffaaaa';start=t;n=1;slow=0}requestAnimationFrame(tick)}document.addEventListener('visibilitychange',()=>{start=0;n=0;slow=0});requestAnimationFrame(tick)})();
