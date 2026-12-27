"""Spec 0189: cut the EC English memory (memory 17) into its card and the layers that move over the couple.

    python3 tools/art/build_ec_english_postcard.py path/to/17.png

The picture is the owner's postcard (1536 x 1024): a sheet of ruled paper with the words at the right and below, the painted EC English logo and a paper clip at the
top right, and at the top left the classroom: he stands in the door with a notebook, she sits at her desk with her chin in her hand, her flower hair clip with a tassel.
Writes assets/memory-uploads/memories/ec-english-*.webp. The first is the whole card; the others are its classroom, 1000 x 840 (the top left corner):
  ec-english-scene         the whole card with no words (they are text in the game); the logo, the paper clip, the sketch of the school and the signature stay
  ec-english-illustration  the classroom, with her tassel painted out
  ec-english-sun           the sun that comes in through the windows, which breathes (screen blend)
  ec-english-leafa         half of the dappled light on the leaves outside (screen blend)
  ec-english-leafb         the other half, which twinkles out of step
  ec-english-dust          specks of dust floating in the sunbeams (screen blend)
  ec-english-tassel        the tassel of her hair clip
  ec-english-glow          a blush on three cheeks and a warm light on their faces (screen blend)
  ec-english-blink         three closed eyes: both of hers and the one of his
The album cover (album/ec-english.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from PIL import Image
import postcard_layers as layers
from postcard_erase import blur, closed_eyes, grow, ink_mask, polygon as full_polygon, strip_fill

X0, Y0 = 0, 0
layers.use_frame((X0, Y0, 1000, 840))
from postcard_layers import H, OUT, W, Postcard, polygon, soft, xx, yy

card = Postcard('ec-english', sys.argv[1])
(OUT / 'album').mkdir(parents=True, exist_ok=True)
gauss = lambda cx, cy, rx, ry=None: np.exp(-(((xx - cx) / rx) ** 2 + ((yy - cy) / (ry or rx)) ** 2))

# The card: every word goes from the ruled paper, and the rules carry across from the clean margin on the right. The logo, the paper clip, the sketch of the school and
# the signature stay.
src = card.src.copy()
f = src.astype(np.float32)
luma = f.mean(2)
paper = full_polygon(src.shape, [(340, 846), (340, 748), (400, 700), (440, 682), (520, 664), (700, 642), (800, 620), (880, 590), (925, 560), (950, 470), (975, 380), (1020, 258),
                                 (1505, 258), (1505, 934), (420, 934), (420, 846)])
orange = (f[..., 0] > 190) & (f[..., 1] > 80) & (f[..., 1] < 170) & (f[..., 2] < 90)  # the swooshes under the paragraphs
red = (f[..., 0] - f[..., 2] > 60) & (f[..., 0] > 150) & (f[..., 1] < 90)  # the heart
hole = ink_mask(src, paper, (luma < 150) | orange | red, margin=10)
hole[670:706, 422:448] = 255  # the first letter of the second paragraph sits on the torn edge
scene = strip_fill(src, hole, 1508, 1530, 17)
Image.fromarray(scene).save(OUT / 'ec-english-scene.webp', quality=86, method=6)
card.src = scene.copy()  # the album cover has no words either
illustration = scene[Y0:Y0 + H, X0:X0 + W].copy()

# Her tassel hangs over her dark hair: it is cut out and painted out of the still picture.
tassel_zone = polygon([(720, 281), (748, 281), (748, 316), (720, 316)])
tassel = np.where((tassel_zone > 0) & (illustration.astype(np.float32).mean(2) > 125), 255, 0).astype(np.uint8)
tassel = cv2.morphologyEx(tassel, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
card.frame = illustration.copy()
with_tassel = illustration.copy()
still = card.without([(tassel, yy > 281)])
illustration = np.where(grow(tassel, 11)[..., None] > 0, still, illustration)
Image.fromarray(illustration).save(OUT / 'ec-english-illustration.webp', quality=90, method=6)
frame = illustration
card.frame = illustration.copy()
r, g, b = (frame[..., i].astype(np.int32) for i in range(3))
luma = frame.astype(np.float32).mean(2)
tophat = luma - cv2.morphologyEx(luma, cv2.MORPH_OPEN, np.ones((9, 9), np.float32))

# The sun through the windows: the brightest panes and the warm patch on the wall and the desk.
panes = polygon([(690, 0), (975, 0), (975, 350), (690, 335)]) | polygon([(215, 0), (660, 0), (660, 40), (215, 40)])
bright = np.where((panes > 0) & (luma > 195), 255, 0).astype(np.uint8)
sun = np.clip(blur(bright, 3).astype(np.float32) / 255 * .8 + blur(bright, 18).astype(np.float32) / 255 * 1.4, 0, 1)
card.save('sun', np.array([255, 226, 160]), 190 * sun, 85)

# The leaves outside, lit from behind: the bright yellow specks of the trees in two halves that twinkle out of step.
trees = polygon([(700, 0), (975, 0), (975, 345), (700, 330)])
mask = np.where((trees > 0) & (tophat > 18) & (r > 190) & (g > 170) & (b < 150), 255, 0).astype(np.uint8)
count, _, stats, centres = cv2.connectedComponentsWithStats(mask)
found = sorted([(centres[i][0], centres[i][1], stats[i, cv2.CC_STAT_AREA]) for i in range(1, count) if 3 <= stats[i, cv2.CC_STAT_AREA] <= 500], key=lambda s: -s[2])[:80]
leaves = [np.zeros((H, W), np.float32) for _ in range(2)]
for i, (x, y, area) in enumerate(found):
    leaves[i % 2] = np.maximum(leaves[i % 2], gauss(x, y, 4 + area ** .5 * .5))
print('leaf lights found:', len(found))
for name, part in zip('ab', leaves):
    card.save('leaf' + name, np.array([255, 240, 150]), 230 * part, 85)

# Dust floating in the light of the windows: soft specks, scattered where the sun falls.
rng = np.random.default_rng(17)
dust = np.zeros((H, W), np.float32)
for _ in range(46):
    x, y = rng.uniform(560, 940), rng.uniform(120, 560)
    dust = np.maximum(dust, rng.uniform(.4, 1) * gauss(x, y, rng.uniform(2.2, 4.2)))
card.save('dust', np.array([255, 244, 214]), 215 * dust, 85)

card.save('tassel', with_tassel, soft(tassel))

# A blush on three cheeks and a warm light on their faces, as the sun catches them.
blush = np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((752, 310, 30, 1), (815, 330, 20, .6), (338, 150, 26, .7)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.25) / reach) ** 2 * 1.5))
lit_faces = .6 * np.maximum(gauss(785, 305, 80, 90), gauss(350, 150, 70, 80))
card.save('glow', (blush[..., None] * np.array([255, 100, 84]) + lit_faces[..., None] * np.array([255, 200, 130])) / np.maximum(blush + lit_faces, 1e-4)[..., None],
          130 * np.maximum(blush * .85, lit_faces * .55), 80)

# Three closed eyes: both of hers, then his (the one that shows).
closed_eyes(card, [((767, 297), (14, 10), 12, 9), ((803, 307), (15, 11), 24, 9), ((377, 136), (8, 13), 10, 8)], layers)
card.frame = frame
card.finish((20, 0, 1020, 714), prefix='')
