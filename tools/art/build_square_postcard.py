"""Spec 0234: runtime layers from the approved square postcard's text-free derivative.

MEMORY_ART_DIR=<private folder> python build_square_postcard.py square-clean.png
The input is prepared with imagegen (remove lettering only); it stays outside git.
Writes a full scene, illustration, lamp/foliage/firefly/reflected-light layers and album cover.
"""
import sys
import numpy as np
from PIL import Image
import postcard_layers as layers
layers.use_frame((0, 0, 1536, 1024))
from postcard_layers import OUT, H, W, xx, yy, Postcard, polygon, soft

card = Postcard('square', sys.argv[1])
assert card.src.shape == (H, W, 3), 'Expected the original 1536 x 1024 frame'
OUT.mkdir(parents=True, exist_ok=True)
(OUT / 'album').mkdir(exist_ok=True)
for part in ['scene', 'illustration']:
    Image.fromarray(card.src).save(OUT / f'square-{part}.webp', quality=90, method=6)


def gaussian(x, y, rx, ry):
    return np.exp(-(((xx-x)/rx)**2+((yy-y)/ry)**2))

# Light breathes from the existing lantern, never across the editable ribbon.
lamp = gaussian(891, 133, 76, 105) * (yy < 320)
card.save('lamplight', [255, 185, 75], 150 * lamp)
# The sunlit canopy's own silhouettes catch the breeze; no full-image filter each frame.
r, g, b = (card.src[..., i].astype(float) for i in range(3))
zone = polygon([(0,0),(1536,0),(1536,85),(1070,100),(1050,200),(800,195),(720,110),(350,165),(0,350)])
leaves = (zone > 0) & (r > g*1.16) & (g > b*1.15) & (r > 130)
card.save('leaves', [245, 172, 57], soft(leaves.astype(np.uint8)*255, 1.1)*.32)
# Small warm specks in the shrubs/path, away from the faces, coyotes and words.
fireflies = np.zeros((H,W), np.float32)
for x,y in [(1120,329),(1160,490),(1420,536),(1180,604),(1355,319),(95,471),(242,602)]:
    fireflies = np.maximum(fireflies, gaussian(x,y,2.1,2.1)+.18*gaussian(x,y,8,8))
card.save('fireflies', [255,219,113], fireflies*200)
# A soft bounce of the lantern light over the bench and the existing warm rims.
glow = np.maximum(gaussian(940,347,115,220)*.28,gaussian(480,225,190,180)*.14)
glow *= (yy < 690)
card.save('glow', [255,160,68], glow*160)
Image.fromarray(card.src).crop((70,35,1090,715)).resize((480,320),Image.Resampling.LANCZOS).save(OUT/'album/square.webp',quality=88,method=6)
print('square: scene, illustration, 4 motion layers and album cover')
