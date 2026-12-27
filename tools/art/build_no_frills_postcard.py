"""Spec 0192: cut the No Frills memory (memory 20) into its card and the layers that move over it.

    python3 tools/art/build_no_frills_postcard.py path/to/20.png

The picture is the owner's postcard (1536 x 1024): a snowy night at the No Frills store (a yellow sign, the lit doors, a snow-clearing tractor with an amber beacon, the little dog at
the door), the couple on the right with her phone raised to photograph the dog, and the words over the dark snowy ground at the bottom left. The painted name (top left) and the signature
stay. Writes assets/memory-uploads/memories/no-frills-*.webp. Every layer is the whole card, 1536 x 1024:
  no-frills-scene         the whole card with no words (they are text in the game)
  no-frills-illustration  the same, with her tassel painted out of the still picture
  no-frills-sign          the yellow sign face, which breathes (screen blend)
  no-frills-shop          the lit doors, windows and posters under the sign (screen blend)
  no-frills-beacon        the amber beacon and side lamp of the tractor, which flash (screen blend)
  no-frills-tail          its two red tail lights (screen blend)
  no-frills-treea         half of the fairy lights in the trees (screen blend)
  no-frills-treeb         the other half, which twinkles out of step
  no-frills-snowa         flakes of snow (screen blend); the words took some of the painted ones away
  no-frills-snowb         more flakes, out of step
  no-frills-tassel        the tassel of her hair clip
  no-frills-glow          a blush on two cheeks and a warm light on their faces (screen blend)
  no-frills-blink         two closed eyes: hers and his
The album cover (album/no-frills.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from PIL import Image
import postcard_layers as layers
from postcard_erase import blur, closed_eyes, diffuse_fill, grow, ink_mask, polygon as full_polygon

layers.use_frame((0, 0, 1536, 1024))
from postcard_layers import H, OUT, W, Postcard, polygon, soft, xx, yy

card = Postcard('no-frills', sys.argv[1])
(OUT / 'album').mkdir(parents=True, exist_ok=True)
gauss = lambda cx, cy, rx, ry=None: np.exp(-(((xx - cx) / rx) ** 2 + ((yy - cy) / (ry or rx)) ** 2))

# The card: every word (three paragraphs and the closing line with its heart) goes from the dark ground, which is carried in from its own edge with a little grain. The painted
# name at the top left and the signature at the bottom stay.
src = card.src.copy()
f = src.astype(np.float32)
luma = f.mean(2)
words = full_polygon(src.shape, [(36, 520), (800, 520), (800, 866), (480, 866), (480, 972), (36, 972)])
red = (f[..., 0] - f[..., 2] > 60) & (f[..., 0] > 150) & (f[..., 1] < 100)  # the heart
hole = ink_mask(src, words, (luma > 112) | red, margin=11, merge=45)
scene = diffuse_fill(src, hole, luma < 100, 20, grain=(1.8, 1.2), tint=(.7, .8, 1.0))
Image.fromarray(scene).save(OUT / 'no-frills-scene.webp', quality=88, method=6)
card.src = scene.copy()  # the album cover has no words either
frame = scene
card.frame = scene.copy()
r, g, b = (frame[..., i].astype(np.int32) for i in range(3))
luma = frame.astype(np.float32).mean(2)
tophat = luma - cv2.morphologyEx(luma, cv2.MORPH_OPEN, np.ones((9, 9), np.float32))

# Her tassel hangs over her dark hair: it is cut out and painted out of the still picture.
tassel_zone = polygon([(1127, 366), (1157, 366), (1157, 416), (1127, 416)])
tassel = np.where((tassel_zone > 0) & (luma > 125) & (r - b > 20), 255, 0).astype(np.uint8)
tassel = cv2.morphologyEx(tassel, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
still = card.without([(tassel, yy > 366)])
illustration = np.where(grow(tassel, 11)[..., None] > 0, still, frame)
Image.fromarray(illustration).save(OUT / 'no-frills-illustration.webp', quality=90, method=6)
card.frame = illustration.copy()
card.save('tassel', frame, soft(tassel))

# The yellow sign face and the lit shop under it (doors, windows, posters).
sign = np.where((polygon([(428, 96), (1044, 96), (1044, 222), (428, 222)]) > 0) & (r > 190) & (g > 150) & (b < 110), 255, 0).astype(np.uint8)
card.save('sign', np.array([255, 226, 90]), 170 * np.clip(blur(sign, 4).astype(np.float32) / 255 * .9 + blur(sign, 22).astype(np.float32) / 255 * .9, 0, 1), 85)
shop_zone = polygon([(342, 262), (1062, 262), (1062, 418), (342, 418)])
lit = np.where((shop_zone > 0) & (luma > 150) & (r - b > 25), 255, 0).astype(np.uint8)
card.save('shop', np.array([255, 224, 150]), 200 * np.clip(blur(lit, 3).astype(np.float32) / 255 * .8 + blur(lit, 16).astype(np.float32) / 255 * 1.2, 0, 1), 85)

# The tractor: the amber beacon on the roof and the lamp at its side flash; the two red tail lights glow.
beacon = np.maximum(gauss(243, 282, 15, 13), .55 * gauss(192, 299, 9)) + .35 * gauss(243, 282, 46, 34)
card.save('beacon', np.array([255, 190, 70]), 235 * np.clip(beacon, 0, 1), 85)
tail = np.maximum(gauss(168, 373, 17, 13), gauss(233, 374, 20, 13)) + .3 * np.maximum(gauss(168, 373, 40, 30), gauss(233, 374, 44, 30))
card.save('tail', np.array([255, 70, 50]), 215 * np.clip(tail, 0, 1), 85)

# The fairy lights in the two trees, in two halves that twinkle out of step.
trees = polygon([(990, 0), (1500, 0), (1500, 300), (990, 300)]) | polygon([(0, 185), (215, 185), (215, 395), (0, 395)])
mask = np.where((trees > 0) & (tophat > 22) & (luma > 170) & (r - b > 40), 255, 0).astype(np.uint8)
count, _, stats, centres = cv2.connectedComponentsWithStats(mask)
found = sorted([(centres[i][0], centres[i][1], stats[i, cv2.CC_STAT_AREA]) for i in range(1, count) if 3 <= stats[i, cv2.CC_STAT_AREA] <= 400], key=lambda s: -s[2])[:110]
lights = [np.zeros((H, W), np.float32) for _ in range(2)]
for i, (x, y, area) in enumerate(found):
    lights[i % 2] = np.maximum(lights[i % 2], gauss(x, y, 3.2 + area ** .5 * .5))
print('tree lights found:', len(found))
for name, part in zip('ab', lights):
    card.save('tree' + name, np.array([255, 214, 120]), 230 * part, 85)

# Snow: flakes of several sizes over the whole picture, in two halves; the dark ground where the words were gets its share back.
rng = np.random.default_rng(20)
flakes = [np.zeros((H, W), np.float32) for _ in range(2)]
for i in range(520):
    x, y, size = rng.uniform(0, W), rng.uniform(0, H), rng.choice([1.3, 1.8, 2.6, 3.6], p=[.4, .3, .2, .1])
    if x > 840 and 250 < y < 1024:
        continue  # the couple's coats have their own painted flakes
    flakes[i % 2] = np.maximum(flakes[i % 2], gauss(x, y, size))
for name, part in zip('ab', flakes):
    card.save('snow' + name, np.array([240, 246, 255]), 215 * part, 85)

# A blush on two cheeks and a warm light on their faces, as the shop and the string lights catch them.
blush = np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((1078, 414, 30, 1), (1300, 322, 26, .9)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.25) / reach) ** 2 * 1.5))
lit_faces = .6 * np.maximum(gauss(1085, 398, 60, 75), gauss(1318, 296, 64, 70))
card.save('glow', (blush[..., None] * np.array([255, 100, 90]) + lit_faces[..., None] * np.array([255, 196, 130])) / np.maximum(blush + lit_faces, 1e-4)[..., None],
          130 * np.maximum(blush * .85, lit_faces * .55), 80)

# Two closed eyes: hers, then his.
closed_eyes(card, [((1068, 391), (14, 13), 20, 10), ((1311, 287), (17, 12), 20, 10)], layers)
card.frame = illustration
card.finish((0, 0, 1536, 1024), prefix='')
