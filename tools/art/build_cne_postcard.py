"""Spec 0212: cut the CNE memory (memory 22) into its card and the layers that move over it.

    python3 tools/art/build_cne_postcard.py path/to/22.png

The picture is the owner's postcard (1536 x 1024): a sunny afternoon at the CNE, the two of them on a Sky Ride chair high over the fairgrounds (the CN Tower, the Superwheel and the midway
behind), and in a round window at the bottom right her filming him as he kicks the ball at the soccer game; the words sit over the clear blue-green sky at the left. The painted name
(top left) and the signature stay. Writes memory-uploads/memories/cne-*.webp. Every layer is the whole card, 1536 x 1024:
  cne-scene         the whole card with no words (they are text in the game)
  cne-illustration  the same, with her tassel painted out of the still picture
  cne-sun           the sun and its rays in the top right corner (screen blend)
  cne-leafa         the sunlit leaves in the top right, half of them (screen blend)
  cne-leafb         the other half, which glints out of step
  cne-lightsa       half of the bulbs on the midway tents and the Superwheel (screen blend)
  cne-lightsb       the other half
  cne-tassel        the tassel of her hair clip
  cne-glow          a blush on two cheeks and a warm light on their faces (screen blend)
  cne-blink         closed eyes: both of hers and both of his
The album cover (album/cne.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from PIL import Image
import postcard_layers as layers
from postcard_erase import blur, closed_eyes, diffuse_fill, grow, ink_mask, polygon as full_polygon

layers.use_frame((0, 0, 1536, 1024))
from postcard_layers import H, OUT, W, Postcard, polygon, soft, xx, yy

card = Postcard('cne', sys.argv[1])
(OUT / 'album').mkdir(parents=True, exist_ok=True)
gauss = lambda cx, cy, rx, ry=None: np.exp(-(((xx - cx) / rx) ** 2 + ((yy - cy) / (ry or rx)) ** 2))

# The card: every word (three paragraphs and the closing line with its heart) goes from the sky, which is carried in from its own edge with a little grain. The painted name at the top
# left and the signature at the bottom stay.
src = card.src.copy()
f = src.astype(np.float32)
luma = f.mean(2)
r0, g0, b0 = (f[..., i] for i in range(3))
words = full_polygon(src.shape, [(36, 226), (636, 226), (636, 700), (580, 760), (560, 900), (36, 900)])
red = (r0 - b0 > 60) & (r0 > 150) & (g0 < 110)  # the heart
ink = (f.min(2) > 118) | red | (luma > 205)
hole = ink_mask(src, words, ink, margin=13, merge=41)
sky = (b0 > 120) & (r0 < 110) & (b0 - r0 > 40)
scene = diffuse_fill(src, hole, sky, 22, grain=(1.6, 1.1), tint=(.5, .9, 1.0))
Image.fromarray(scene).save(OUT / 'cne-scene.webp', quality=88, method=6)
card.src = scene.copy()  # the album cover has no words either
frame = scene
card.frame = scene.copy()
r, g, b = (frame[..., i].astype(np.int32) for i in range(3))
luma = frame.astype(np.float32).mean(2)
tophat = luma - cv2.morphologyEx(luma, cv2.MORPH_OPEN, np.ones((9, 9), np.float32))

# Her tassel hangs over her dark hair: it is cut out and painted out of the still picture.
tassel_zone = polygon([(933, 177), (952, 177), (952, 206), (933, 206)])
tassel = np.where((tassel_zone > 0) & (luma > 120) & (r - b > 8), 255, 0).astype(np.uint8)
tassel = cv2.morphologyEx(tassel, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
still = card.without([(tassel, yy > 177)])
illustration = np.where(grow(tassel, 9)[..., None] > 0, still, frame)
Image.fromarray(illustration).save(OUT / 'cne-illustration.webp', quality=90, method=6)
card.frame = illustration.copy()
card.save('tassel', frame, soft(tassel))

# The sun and its rays.
rays = np.zeros((H, W), np.float32)
angle = np.arctan2(yy - 85, xx - 1445)
rays = np.clip(np.sin(angle * 9) * .5 + .5, 0, 1) ** 3 * np.exp(-np.hypot(xx - 1445, yy - 85) / 260)
sun = np.clip(gauss(1445, 85, 40) + .5 * gauss(1445, 85, 140) + .55 * rays, 0, 1)
card.save('sun', np.array([255, 236, 150]), 215 * sun, 85)

# Sunlit leaves in the top right corner, in two halves that glint out of step.
leaf_zone = polygon([(1230, 0), (1536, 0), (1536, 330), (1380, 330), (1230, 90)])
bright = np.where((leaf_zone > 0) & (g - b > 40) & (luma > 125) & (g >= r - 25), 255, 0).astype(np.uint8)
bright = cv2.morphologyEx(bright, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
count, labels, stats, _ = cv2.connectedComponentsWithStats(bright)
halves = [np.zeros((H, W), np.uint8) for _ in range(2)]
for i in range(1, count):
    if stats[i, cv2.CC_STAT_AREA] >= 6:
        halves[i % 2][labels == i] = 255
for name, part in zip('ab', halves):
    card.save('leaf' + name, np.array([255, 245, 150]), 175 * np.clip(blur(part, 2).astype(np.float32) / 255 * 1.1 + blur(part, 9).astype(np.float32) / 255 * .7, 0, 1), 85)

# The bulbs on the midway tents and the Superwheel, in two halves that twinkle out of step.
lit_zone = polygon([(520, 700), (1100, 700), (1100, 1024), (520, 1024)]) | polygon([(790, 690), (960, 690), (960, 850), (790, 850)])
mask = np.where((lit_zone > 0) & (tophat > 20) & (luma > 175) & (r - b > 30), 255, 0).astype(np.uint8)
count, _, stats, centres = cv2.connectedComponentsWithStats(mask)
found = sorted([(centres[i][0], centres[i][1], stats[i, cv2.CC_STAT_AREA]) for i in range(1, count) if 3 <= stats[i, cv2.CC_STAT_AREA] <= 300], key=lambda s: -s[2])[:120]
bulbs = [np.zeros((H, W), np.float32) for _ in range(2)]
for i, (x, y, area) in enumerate(found):
    bulbs[i % 2] = np.maximum(bulbs[i % 2], gauss(x, y, 3.0 + area ** .5 * .5))
print('bulbs found:', len(found))
for name, part in zip('ab', bulbs):
    card.save('lights' + name, np.array([255, 214, 120]), 230 * part, 85)

# A blush on two cheeks and a warm light on their faces, as the sun catches them.
blush = np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((985, 207, 30, 1), (1082, 190, 28, .8)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.25) / reach) ** 2 * 1.5))
lit_faces = .6 * np.maximum(gauss(1000, 195, 60, 75), gauss(1065, 170, 64, 70))
card.save('glow', (blush[..., None] * np.array([255, 100, 90]) + lit_faces[..., None] * np.array([255, 205, 140])) / np.maximum(blush + lit_faces, 1e-4)[..., None],
          130 * np.maximum(blush * .85, lit_faces * .55), 80)

# Closed eyes: both of hers, then both of his (the one filming him in the round window stays open).
closed_eyes(card, [((990, 182), (11, 8), -18, 8), ((1020, 190), (9, 7), -12, 8), ((1062, 156), (12, 8), 15, 8), ((1041, 169), (10, 7), 25, 8)], layers)
card.frame = illustration
card.finish((0, 0, 1536, 1024), prefix='')
