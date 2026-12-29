"""Create a compact immutable flight atlas from the existing authored SVG.
Offline only. No captured DOM nor runtime canvas is used for heading poses.
Uses Inkscape's SVG rasterizer, preserving the existing paths, fills and strokes.
The native CSS thruster is translated to equivalent vector primitives.
"""
import copy, math, re, subprocess, tempfile
from pathlib import Path
import xml.etree.ElementTree as ET
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
SVG='{http://www.w3.org/2000/svg}'
ET.register_namespace('',SVG[1:-1])
source=(ROOT/'src/player/presentation/cursor-view.js').read_text()
svg_text=re.search(r'<svg class="pointer-pal".*?</svg>',source,re.S).group()
original=ET.fromstring(svg_text.replace('<svg ',f'<svg xmlns="{SVG[1:-1]}" ',1))
W,H=56,60
COLS,COUNT,SCALE=16,64,1.5
root=ET.Element(SVG+'svg',width=str(int(W*COLS*SCALE)),height=str(int(H*8*SCALE)),viewBox=f'0 0 {W*COLS} {H*8}')
defs=ET.SubElement(root,SVG+'defs')
grad=ET.SubElement(defs,SVG+'radialGradient',id='jetGlow',cx='.5',cy='.45',r='.55')
for o,c,a in [('0','#b5fff1','.19'),('.68','#68d5c7','.10'),('1','#68d5c7','0')]:
    ET.SubElement(grad,SVG+'stop',{'offset':o,'stop-color':c,'stop-opacity':a})
def elem(p,name,**kw):return ET.SubElement(p,SVG+name,{k.replace('_','-'):str(v) for k,v in kw.items()})
for blink in [False,True]:
    for i in range(COUNT):
        a=-math.pi+2*math.pi*i/COUNT;dx,dy=math.cos(a),math.sin(a);lean=-math.tanh(3*dx)
        frame=i+COUNT*blink
        cell=elem(root,'g',transform=f'translate({frame%COLS*W+13} {frame//COLS*H+8})')
        elem(cell,'ellipse',cx=16.5,cy=32.5,rx=18,ry=8,fill='url(#jetGlow)')
        elem(cell,'rect',x=6,y=27,width=21,height=6,rx=5,fill='#98ffef',stroke='#257b77',stroke_width=1)
        elem(cell,'ellipse',cx=16.5,cy=34.1,rx=17.5,ry=1.6,fill='none',stroke='#489d9d',stroke_width=.85)
        elem(cell,'ellipse',cx=16.5,cy=34.6,rx=17,ry=1.35,fill='none',stroke='#c5ffed',stroke_width=.7,opacity=.8)
        art=copy.deepcopy(original)
        # Use original paths but resolve CSS transform variables into SVG transforms.
        art.attrib.pop('style',None)
        for g in art.iter():
            cls=g.get('class')
            if cls=='pointer-arrow':
                g.attrib.pop('style',None);g.set('transform',f'rotate({math.degrees(a+math.pi/2):.6f} 15 14)')
            if cls=='pointer-gaze':g.set('transform',f'translate({dx*.85:.6f} {dy*.55:.6f})')
            if cls=='pointer-eyes' and blink:g.set('transform','translate(10 14) scale(1 .08) translate(-10 -14)')
            if g.get('style')=='transform:var(--cap-pose)':
                g.attrib.pop('style');g.set('transform',f'translate({lean*5-4.5:.6f} {-1+min(0,dy):.6f}) rotate({lean*21-23:.6f} 15 8)')
        # Keep the original SVG's overflow behavior around the arrow tip.
        art.set('overflow','visible');cell.append(art)
# The seated sheet uses exactly the same heading/face art and registration.
# Erase only the authored thruster primitives, retaining the four original
# elements in the flight sheet.
seated=copy.deepcopy(root)
for cell in list(seated):
    if cell.tag!=SVG+'g':continue
    for child in list(cell)[:4]:cell.remove(child)
with tempfile.TemporaryDirectory() as d:
    p=Path(d)/'atlas.svg';png=Path(d)/'atlas.png'
    ET.ElementTree(root).write(p,encoding='utf-8',xml_declaration=True)
    subprocess.run(['inkscape',str(p),'--export-type=png',f'--export-filename={png}'],check=True)
    im=Image.open(png).convert('RGBA')
    assert im.size==(int(W*COLS*SCALE),int(H*8*SCALE)),im.size
    for i in range(COUNT*2):
        x,y=i%COLS*int(W*SCALE),i//COLS*int(H*SCALE)
        box=im.crop((x,y,x+int(W*SCALE),y+int(H*SCALE))).getbbox()
        assert box and 0<box[0] and 0<box[1] and box[2]<int(W*SCALE) and box[3]<int(H*SCALE),(i,box)
    im.save(ROOT/'labs/world/player-headings.webp',lossless=True,method=5)
    print('Verified',COUNT*2,'non-clipped sprite poses',im.size)
    ET.ElementTree(seated).write(p,encoding='utf-8',xml_declaration=True)
    subprocess.run(['inkscape',str(p),'--export-type=png',f'--export-filename={png}'],check=True)
    sit=Image.open(png).convert('RGBA')
    assert sit.size==im.size
    for i in range(COUNT*2):
        x,y=i%COLS*int(W*SCALE),i//COLS*int(H*SCALE)
        rect=(x,y,x+int(W*SCALE),y+int(H*SCALE))
        b=sit.crop(rect).getbbox()
        assert b and 0<b[0] and 0<b[1] and b[2]<int(W*SCALE) and b[3]<int(H*SCALE),(i,b)
    sit.save(ROOT/'labs/world/player-seated.webp',lossless=True,method=5)
