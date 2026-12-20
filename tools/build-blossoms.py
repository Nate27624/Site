"""Run from the repository root with Python 3 and Pillow after tree art changes."""
from math import hypot, pi, sin
from pathlib import Path
import json
from PIL import Image, ImageChops

root = Path('assets/layered')
original = Image.open(root / 'blossom-tree.png').convert('RGBA')
w, h = original.size
assert (w, h) == (260, 241)
groups = [
 [17,116,48,30,71,122,.043],
 [57,144,20,19,71,129,.063],
 [54,71,37,32,89,99,.044],
 [87,45,32,29,109,84,.041],
 [117,19,34,33,132,66,.038],
 [166,12,44,34,153,63,.035],
 [203,23,32,29,179,59,.041],
 [239,61,36,25,203,87,.042],
 [245,96,32,24,207,101,.048],
 [195,120,31,19,169,116,.044],
 [163,86,24,22,143,104,.038],
 [87,94,22,17,102,114,.035]
]
atlas = Image.new('RGBA', (4*w, 4*h))
base = original.copy()
branches = []
for i, (x, y, rx, ry, px, py, angle) in enumerate(groups):
    # Reproduce the original feathered masks at pixel centers, retaining seam overlap.
    radius = [hypot((u+.5-x)/rx, (v+.5-y)/ry) for v in range(h) for u in range(w)]
    def mask(inner, outer):
        return Image.frombytes('L', (w, h), bytes(
            round(255*min(1, max(0, (outer-r)/(outer-inner)))) for r in radius))
    branch = original.copy()
    branch.putalpha(ImageChops.multiply(original.getchannel('A'), mask(.78, 1.04)))
    base.putalpha(ImageChops.multiply(base.getchannel('A'), mask(.77, .58)))
    atlas.paste(branch, ((i+1)%4*w, (i+1)//4*h))
    def bend(frame):
        t = frame*2*pi/108 - x/280 - i%3*.14
        return round(angle*(.66+.34*sin(t))*(.66*sin(2*t)+.23*sin(3*t+i*2.4)+.11*sin(5*t+i*2.4)), 8)
    branches.append([px, py, [bend(j) for j in range(108)]])
atlas.paste(base, (0, 0))
atlas.paste((0, 0, 0, 0), (0, 0, 4*w, 4*h), atlas.getchannel("A").point(lambda a: 255 if a == 0 else 0))
atlas.save(root / 'blossom-branches.png', optimize=True)
(root / 'blossom-motion.json').write_text(json.dumps(branches, separators=(',', ':'))+'\n')
