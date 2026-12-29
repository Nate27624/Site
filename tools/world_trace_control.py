"""Minimal same-size Canvas2D control for hosted presentation-trace calibration.

This is not the game. It supplies the same lifecycle and trusted input
observable fields required by the same ten-tab harness. Its only workload is
a bounded background fill and a moving 10px dot.
"""
from pathlib import Path
import sys
p=Path(sys.argv[1]);p.mkdir(parents=True,exist_ok=False);(p/'test').mkdir()
(p/'test/index.html').write_text("""<!doctype html><meta charset=utf-8><style>html,body{margin:0;background:#101829;overflow:hidden}canvas{position:absolute;inset:0;width:100vw;height:100vh}</style><canvas width=1 height=1></canvas>
<script type=module>
const c=document.querySelector('canvas'),g=c.getContext('2d',{alpha:false});
const w=window.world={frames:0,time:0,parked:false,moves:0,hits:0,lights:0};let raf=0,last=null,px=500,py=300;
c.dataset.boot=document.hidden?'deferred':'loading';
function resize(){const d=Math.min(devicePixelRatio,Math.sqrt(2100000/(innerWidth*innerHeight)));c.width=Math.floor(innerWidth*d);c.height=Math.floor(innerHeight*d);}
function tick(ms){raf=0;if(document.hidden||w.parked)return;w.time+=(last===null?0:Math.min(.1,(ms-last)/1000));last=ms;
 g.fillStyle='#101829';g.fillRect(0,0,c.width,c.height);g.fillStyle='#fff';g.beginPath();g.arc(px*c.width/innerWidth+Math.sin(w.time)*9,py*c.height/innerHeight,5,0,Math.PI*2);g.fill();w.frames++;raf=requestAnimationFrame(tick);
}
function sync(){if(document.hidden){if(c.dataset.boot==='ready'){w.parked=true;c.width=c.height=1;}if(raf)cancelAnimationFrame(raf);raf=0;last=null;return;}
 if(!c.hasAttribute('data-ready')){c.dataset.boot='ready';c.setAttribute('data-ready','');}w.parked=false;resize();last=null;if(!raf)raf=requestAnimationFrame(tick);
}
addEventListener('pointermove',e=>{if(e.isTrusted){w.moves++;px=e.clientX;py=e.clientY;}});
addEventListener('resize',()=>{if(!document.hidden)resize();});document.addEventListener('visibilitychange',sync);sync();
</script>""")
