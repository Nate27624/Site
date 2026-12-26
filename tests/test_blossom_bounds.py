"""Compare every cropped blossom pose to a full-cell reference in Chromium."""
from pathlib import Path
from base64 import b64encode
import json
from PIL import Image
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
assets = root / 'assets/layered'
source = (root / 'src/rooms/pond/blossom-sway.js').read_text()
paint = source[source.index('const branchBounds='):source.index(' tree.dataset.swayFrame=')]
# Catch any replacement atlas with pixels outside the padded bounds.
boxes = json.loads(paint.split('=', 1)[1].split(';', 1)[0])
assert len(boxes) == 12
with Image.open(assets / 'blossom-branches.png') as image:
    alpha = image.convert('RGBA').getchannel('A')
    for i, box in enumerate(boxes, 1):
        x, y = i % 4 * 260, i // 4 * 241
        a, b, c, d = alpha.crop((x, y, x+260, y+241)).getbbox()
        left, top = max(0, a-2), max(0, b-2)
        assert box == [left, top, min(260, c+2)-left, min(241, d+2)-top]

with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    page = browser.new_page()
    result = page.evaluate("""async ([uri,branches])=>{
        const sheet = new Image();
        sheet.src=uri;
        await sheet.decode();
        function context(){
            const c=document.createElement('canvas');
            c.width=260;c.height=241;
            return c.getContext('2d',{willReadFrequently:true});
        }
        const brush=context(),ref=context();
        """+paint+"""
        }
        let sum=0,max=0,changed=0;
        for(let frame=0;frame<108;frame++){
            showTreeFrame(frame);
            ref.clearRect(0,0,260,241);
            ref.drawImage(sheet,0,0,260,241,0,0,260,241);
            branches.forEach(([px,py,angles],i)=>{
                ref.save();ref.translate(px,py);ref.rotate(angles[frame]);
                ref.drawImage(sheet,(i+1)%4*260,Math.floor((i+1)/4)*241,260,241,-px,-py,260,241);
                ref.restore();
            });
            const a=ref.getImageData(0,0,260,241).data,b=brush.getImageData(0,0,260,241).data;
            for(let i=0;i<a.length;i++){
                const alpha=i|3;
                const delta=i===alpha?Math.abs(a[i]-b[i]):Math.abs(a[i]*a[alpha]-b[i]*b[alpha])/255;
                sum+=delta;max=Math.max(max,delta);
                if(delta)changed++;
            }
        }
        return {sum,max,changed};
    }""", ['data:image/png;base64,'+b64encode((assets/'blossom-branches.png').read_bytes()).decode(),
           json.loads((assets/'blossom-motion.json').read_text())])
    print(result)
    # Rotated atlas cell edges can interpolate differently. Compare in
    # premultiplied color space so transparent RGB does not skew the result.
    channels = 108 * 260 * 241 * 4
    assert result['sum'] / channels < 0.01
    assert result['changed'] / channels < 0.001
    browser.close()
