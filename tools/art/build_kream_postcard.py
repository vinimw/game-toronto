"""Spec 0183: cut the Kream memory (memory 15) into its card and the layers that move over the couple.

    python3 tools/art/build_kream_postcard.py path/to/15.png

The picture is the owner's postcard (1536 x 1024): a heart-shaped window on the left (the couple sharing Dujjonku inside the shop, a green mug each, the pink Kream box, a small snapshot of the two of them laughing) and a sheet of cream paper on the right that holds the words, with the dessert cut open in the top corner.
Writes assets/memory-uploads/memories/kream-*.webp. Every layer is the whole card, 1536 x 1024:
  kream-scene        the whole card with no words (they are text in the game); the painted name, the street line, the dessert, the swoosh and the signature stay
  kream-illustration the same, with her tassel and the hanging vine painted out of the still picture
  kream-vine         the hanging plant by the window, which sways
  kream-sign         the glowing KREAM letters on the wall, which breathe (screen blend)
  kream-shoplight    the light tube and the green glow around the sign (screen blend)
  kream-steam        a wisp of steam over each mug
  kream-crumbsa      half of the pistachio glitter on the card (screen blend)
  kream-crumbsb      the other half, which twinkles out of step
  kream-flecksa      half of the flecks of light on his jacket and scarf (screen blend)
  kream-flecksb      the other half
  kream-tassel       the tassel of her hair clip
  kream-glow         a blush on four cheeks and a warm light on their faces (screen blend)
  kream-blink        four closed eyes: both of hers and both of his
The album cover (album/kream.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from PIL import Image
import postcard_layers as layers

layers.use_frame((0, 0, 1536, 1024))
from postcard_layers import H, OUT, W, Postcard, polygon, soft, wisp, xx, yy

card = Postcard('kream', sys.argv[1])
(OUT / 'album').mkdir(parents=True, exist_ok=True)
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
grow = lambda mask, size: cv2.dilate(mask, np.ones((size, size), np.uint8))
gauss = lambda cx, cy, rx, ry=None: np.exp(-(((xx - cx) / rx) ** 2 + ((yy - cy) / (ry or rx)) ** 2))

# The card: every word goes from the sheet of paper, and the sheet is rebuilt there from its own edge with a little grain. The painted name, the street line under it, the
# dessert, the swoosh and the signature stay.
src = card.src.copy()
f = src.astype(np.float32)
luma = f.mean(2)
text = polygon([(912, 262), (1522, 262), (1522, 868), (1182, 868), (1182, 902), (872, 902), (872, 676), (900, 650)])
ring = ((grow(text, 45) > 0) & (text == 0)).astype(np.float32) * ((luma > 205) & (f[..., 0] - f[..., 2] < 60)).astype(np.float32)
base, filled = np.zeros_like(f), np.zeros((H, W), np.float32)
for sigma in (10, 24, 50, 100, 200, 400):  # the paper colour is carried in from the edge, at several scales
    weight = blur(ring, sigma)
    estimate = blur(f * ring[..., None], sigma) / np.maximum(weight, 1e-4)[..., None]
    take = ((weight > .004) & (filled == 0)).astype(np.float32)
    base += estimate * take[..., None]
    filled += take
rng = np.random.default_rng(15)
grain = blur(rng.standard_normal((H, W)).astype(np.float32), 1.1)
grain = grain / grain.std() * 1.6
paper = base + grain[..., None] * np.array([1, 1, .9])
mix = blur(text.astype(np.float32) / 255, 4)[..., None]
scene = np.clip(f * (1 - mix) + paper * mix, 0, 255).astype(np.uint8)
Image.fromarray(scene).save(OUT / 'kream-scene.webp', quality=88, method=6)
card.src = scene.copy()
card.frame = scene.copy()
frame = scene
r, g, b = (frame[..., i].astype(np.int32) for i in range(3))
luma = frame.astype(np.float32).mean(2)
tophat = luma - cv2.morphologyEx(luma, cv2.MORPH_OPEN, np.ones((9, 9), np.float32))

# Her tassel hangs over her dark hair; the hanging vine hangs in front of the window. Both are cut out and painted out of the still picture.
tassel_zone = polygon([(266, 416), (302, 416), (302, 470), (266, 470)])
tassel = np.where((tassel_zone > 0) & (luma > 120), 255, 0).astype(np.uint8)
tassel = cv2.morphologyEx(tassel, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
vine_zone = polygon([(110, 222), (176, 176), (240, 138), (348, 140), (348, 322), (110, 322)])
vine = np.where((vine_zone > 0) & (g - b > 26) & (g >= r - 14), 255, 0).astype(np.uint8)
vine = cv2.morphologyEx(cv2.morphologyEx(vine, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
still = card.without([(tassel, yy > 416), (vine, yy > 0)])
illustration = np.where(grow(cv2.bitwise_or(tassel, vine), 11)[..., None] > 0, still, frame)
Image.fromarray(illustration).save(OUT / 'kream-illustration.webp', quality=90, method=6)
card.frame = illustration.copy()
card.save('tassel', frame, soft(tassel))
card.save('vine', frame, blur(grow(vine, 3), 1.0).astype(np.float32))

# The neon KREAM on the wall, and the tube light and green glow over it.
sign = np.where((polygon([(388, 226), (522, 226), (522, 276), (388, 276)]) > 0) & (luma > 205), 255, 0).astype(np.uint8)
card.save('sign', np.array([255, 244, 214]), 220 * np.clip(blur(sign, 1.6).astype(np.float32) / 255 * 1.1 + blur(sign, 8).astype(np.float32) / 255 * 1.5, 0, 1), 85)
tube = np.where((polygon([(350, 172), (524, 172), (524, 210), (350, 210)]) > 0) & (luma > 215), 255, 0).astype(np.uint8)
halo = np.clip(blur(tube, 3).astype(np.float32) / 255 * 1.2 + blur(tube, 14).astype(np.float32) / 255 * 1.3 + .45 * gauss(450, 252, 105, 60), 0, 1)
card.save('shoplight', np.array([255, 240, 190]), 190 * halo, 85)

# The steam of the two mugs: thin wisps that rise and thin out (there is none in the picture, so it is added).
steam = np.zeros((H, W), np.float32)
for x0, bottom, phase in ((380, 738, 0), (412, 740, 2.1), (445, 738, 4.0), (702, 724, 1.0), (736, 726, 3.2), (770, 724, 5.1)):
    steam = np.maximum(steam, wisp(x0, bottom, bottom - 95, phase, sway=5, width=5))
card.save('steam', np.array([255, 250, 240]), 190 * steam, 85)

# The glitter of the pistachio: the bright green crumbs and the filling of the cut dessert, split in two halves that twinkle out of step.
green = np.where((g > r * .95) & (g - b > 70) & (g > 140), 255, 0).astype(np.uint8)
glitter_zone = polygon([(230, 8), (470, 8), (470, 120), (230, 120)]) | polygon([(990, 40), (1440, 40), (1440, 230), (990, 230)]) | polygon([(560, 860), (920, 860), (920, 1000), (560, 1000)])
mask = cv2.bitwise_and(green, glitter_zone)
count, _, stats, centres = cv2.connectedComponentsWithStats(mask)
found = sorted([(centres[i][0], centres[i][1], stats[i, cv2.CC_STAT_AREA]) for i in range(1, count) if 4 <= stats[i, cv2.CC_STAT_AREA] <= 4000], key=lambda s: -s[2])[:40]
crumbs = [np.zeros((H, W), np.float32) for _ in range(2)]
for i, (x, y, area) in enumerate(found):
    size = min(9, 2.4 + area ** .5 * .12)
    crumbs[i % 2] = np.maximum(crumbs[i % 2], np.maximum(gauss(x, y, size), .7 * np.maximum(gauss(x, y, size * 3.2, 1.1), gauss(x, y, 1.1, size * 3.2))))
print('pistachio glitter found:', len(found))
for name, part in zip('ab', crumbs):
    card.save('crumbs' + name, np.array([248, 255, 214]), 235 * part, 85)

# The flecks of light on his jacket and scarf (dark navy with pale specks), split in two halves.
jacket = polygon([(482, 640), (500, 524), (580, 446), (700, 474), (780, 446), (884, 424), (890, 640), (762, 700), (600, 720), (482, 740)])
mask = np.where((jacket > 0) & (tophat > 26) & (luma > 120), 255, 0).astype(np.uint8)
count, _, stats, centres = cv2.connectedComponentsWithStats(mask)
specks = sorted([(centres[i][0], centres[i][1], stats[i, cv2.CC_STAT_AREA]) for i in range(1, count) if 2 <= stats[i, cv2.CC_STAT_AREA] <= 140], key=lambda s: -s[2])[:160]
flecks = [np.zeros((H, W), np.float32) for _ in range(2)]
for i, (x, y, area) in enumerate(specks):
    flecks[i % 2] = np.maximum(flecks[i % 2], gauss(x, y, 2.4 + area ** .5 * .3))
print('jacket flecks found:', len(specks))
for name, part in zip('ab', flecks):
    card.save('flecks' + name, np.array([255, 234, 226]), 235 * part, 85)

# A blush on four cheeks and a warm light on their faces.
blush = np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((352, 446, 34, 1), (424, 418, 14, .4), (636, 402, 32, .9), (722, 384, 20, .6)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.25) / reach) ** 2 * 1.5))
lit_faces = .65 * np.maximum(gauss(380, 420, 90, 100), gauss(650, 380, 100, 90))
card.save('glow', (blush[..., None] * np.array([255, 96, 84]) + lit_faces[..., None] * np.array([255, 196, 130])) / np.maximum(blush + lit_faces, 1e-4)[..., None],
          130 * np.maximum(blush * .85, lit_faces * .55), 80)

# Four closed eyes: both of hers, then both of his.
card.blink([((372, 400), (28, 15), -25, 10), ((424, 376), (9, 17), 14, 6), ((609, 375), (26, 14), 24, 8), ((667, 354), (22, 14), 14, 8)])
card.frame = illustration
card.finish((20, 140, 900, 768), prefix='')
