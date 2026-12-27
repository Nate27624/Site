"""Compare synchronous canvas copy paths; not a presentation/FPS benchmark."""
import argparse,json
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--browser',choices=('chromium','webkit','firefox'),default='chromium')
p.add_argument('--chrome-channel');a=p.parse_args()
with sync_playwright() as pw:
    browser=getattr(pw,a.browser).launch(**({'channel':a.chrome_channel} if a.chrome_channel else {}))
    page=browser.new_page(viewport={'width':1280,'height':720})
    page.set_content('<html><body></body></html>')
    result=page.evaluate("""()=> {
      function probe(cpu,w,h){
        const c=document.createElement('canvas'),out=document.createElement('canvas'),tile=document.createElement('canvas');
        c.width=w;c.height=h;out.width=800;out.height=450;tile.width=96;tile.height=96;
        const options=cpu?{willReadFrequently:true}:{};
        const source=c.getContext('2d',options),dest=out.getContext('2d',options),g=tile.getContext('2d',options);
        g.fillStyle='#cbd6bb';g.fillRect(0,0,96,96);g.fillStyle='#524330';g.fillRect(20,20,48,48);
        const samples=[];
        for(let pass=0;pass<4;pass++){
          const start=performance.now();
          const grad=source.createLinearGradient(0,0,w,h);grad.addColorStop(0,'#b87642');grad.addColorStop(1,'#566835');
          source.fillStyle=grad;source.fillRect(0,0,w,h);
          source.globalAlpha=.35;
          for(let i=0;i<100;i++){source.fillStyle=i%2?'#a3cdd8':'#280e36';source.fillRect((i*23+pass)%w,(i*37)%h,15,14);}
          source.globalAlpha=1;source.drawImage(tile,0,0,w,h);
          const paintMs=performance.now()-start,t=performance.now();
          dest.drawImage(c,0,0,w*.57,h*.57);
          samples.push({paintMs,copyMs:performance.now()-t});
        }
        return {cpu,w,h,actual:source.getContextAttributes?.(),samples};
      }
      return [[128,96],[375,223],[470,130]].flatMap(([w,h])=>[probe(false,w,h),probe(true,w,h)]);
    }""")
    print(json.dumps({'browser':browser.version,'engine':a.browser,'diagnostic':result},default=str))
    browser.close()
