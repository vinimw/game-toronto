"""Spec 0189: cut The Parker memory (memory 19) into its card and the layers that move over the couple.

    python3 tools/art/build_the_parker_postcard.py path/to/19.png

The picture is the owner's postcard (1536 x 1024): a night in the apartment. On the left, the couple on a sofa over coffee and bread, a plant above them, the bowling alley
and the city lights behind the window; on the right a dark green wall with the painted gold name THE PARKER, the words and the signature. Her flower hair clip has a tassel.
Writes assets/memory-uploads/memories/the-parker-*.webp. The first is the whole card; the others are its left side, 900 x 1024:
  the-parker-scene         the whole card with no words (they are text in the game); the gold name and the signature stay
  the-parker-illustration  the left side of the card, with her tassel painted out
  the-parker-lamps         the pendant lamp, the floor lamp and the amber strips of the alley, which breathe (screen blend)
  the-parker-lane          the lit bowling lane, which pulses (screen blend)
  the-parker-citya         half of the lights of the towers outside (screen blend)
  the-parker-cityb         the other half, which twinkles out of step
  the-parker-steam         the steam of the two cups, which rises
  the-parker-tassel        the tassel of her hair clip
  the-parker-glow          a blush on four cheeks and a warm light on their faces (screen blend)
  the-parker-blink         four closed eyes: both of hers and both of his
The album cover (album/the-parker.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from PIL import Image
import postcard_layers as layers
from postcard_erase import blur, closed_eyes, diffuse_fill, grow, ink_mask, polygon as full_polygon

X0, Y0 = 0, 0
layers.use_frame((X0, Y0, 900, 1024))
from postcard_layers import H, OUT, W, Postcard, polygon, soft, wisp, xx, yy

card = Postcard('the-parker', sys.argv[1])
(OUT / 'album').mkdir(parents=True, exist_ok=True)
gauss = lambda cx, cy, rx, ry=None: np.exp(-(((xx - cx) / rx) ** 2 + ((yy - cy) / (ry or rx)) ** 2))

# The card: every word and the two gold rules between the paragraphs go from the wall, and the dark green is continued there with a little grain. The gold name and the
# signature stay.
src = card.src.copy()
f = src.astype(np.float32)
luma = f.mean(2)
wall = full_polygon(src.shape, [(918, 196), (1500, 196), (1500, 782), (918, 782)])
red = (f[..., 0] - f[..., 2] > 60) & (f[..., 0] > 150) & (f[..., 1] < 90)  # the heart
hole = ink_mask(src, wall, (luma > 105) | red, margin=12, merge=51)
scene = diffuse_fill(src, hole, luma < 100, 19, grain=(1.6, 1.0))
Image.fromarray(scene).save(OUT / 'the-parker-scene.webp', quality=86, method=6)
card.src = scene.copy()  # the album cover has no words either
illustration = scene[Y0:Y0 + H, X0:X0 + W].copy()

# Her tassel hangs over her dark hair: it is cut out and painted out of the still picture.
tassel_zone = polygon([(326, 362), (358, 362), (358, 410), (326, 410)])
tassel = np.where((tassel_zone > 0) & (illustration.astype(np.float32).mean(2) > 120), 255, 0).astype(np.uint8)
tassel = cv2.morphologyEx(tassel, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
card.frame = illustration.copy()
with_tassel = illustration.copy()
still = card.without([(tassel, yy > 362)])
illustration = np.where(grow(tassel, 11)[..., None] > 0, still, illustration)
Image.fromarray(illustration).save(OUT / 'the-parker-illustration.webp', quality=90, method=6)
frame = illustration
card.frame = illustration.copy()
r, g, b = (frame[..., i].astype(np.int32) for i in range(3))
luma = frame.astype(np.float32).mean(2)
tophat = luma - cv2.morphologyEx(luma, cv2.MORPH_OPEN, np.ones((9, 9), np.float32))

# The pendant lamp, the floor lamp and the amber strips on the ceiling of the alley.
zones = polygon([(520, 55), (672, 55), (672, 140), (520, 140)]) | polygon([(785, 270), (865, 270), (865, 350), (785, 350)]) | polygon([(0, 110), (260, 110), (260, 215), (0, 215)])
lit = np.where((zones > 0) & (luma > 175), 255, 0).astype(np.uint8)
lamps = np.clip(blur(lit, 2).astype(np.float32) / 255 * .9 + blur(lit, 14).astype(np.float32) / 255 * 1.5, 0, 1)
card.save('lamps', np.array([255, 206, 128]), 210 * lamps, 85)

# The bowling lane: the bright floor and the pins at the far end.
lane = polygon([(0, 300), (250, 340), (270, 470), (0, 470)])
lit = np.where((lane > 0) & (luma > 140), 255, 0).astype(np.uint8)
lane_glow = np.clip(blur(lit, 3).astype(np.float32) / 255 * .8 + blur(lit, 16).astype(np.float32) / 255 * 1.2, 0, 1)
card.save('lane', np.array([255, 224, 190]), 190 * lane_glow, 85)

# The lights of the towers behind the window, in two halves that twinkle out of step.
towers = polygon([(560, 0), (860, 0), (860, 330), (680, 330), (560, 260)]) | polygon([(0, 215), (240, 215), (240, 300), (0, 300)])
mask = np.where((towers > 0) & (tophat > 24) & (luma > 135), 255, 0).astype(np.uint8)
count, _, stats, centres = cv2.connectedComponentsWithStats(mask)
found = sorted([(centres[i][0], centres[i][1], stats[i, cv2.CC_STAT_AREA]) for i in range(1, count) if 2 <= stats[i, cv2.CC_STAT_AREA] <= 300], key=lambda s: -s[2])[:120]
city = [np.zeros((H, W), np.float32) for _ in range(2)]
for i, (x, y, area) in enumerate(found):
    city[i % 2] = np.maximum(city[i % 2], gauss(x, y, 3 + area ** .5 * .45))
print('tower lights found:', len(found))
for name, part in zip('ab', city):
    card.save('city' + name, np.array([255, 224, 160]), 225 * part, 85)

# The steam of the two cups rises and fades.
steam = np.zeros((H, W), np.float32)
for cx, cy in ((421, 826), (840, 818)):
    for dx, phase in ((-14, 0.), (2, 1.7), (16, 3.1)):
        steam = np.maximum(steam, wisp(cx + dx, cy, cy - 125, phase + cx, sway=5, width=6))
card.save('steam', np.array([255, 244, 226]), 105 * steam, 80)

card.save('tassel', with_tassel, soft(tassel))

# A blush on four cheeks and a warm light on their faces, as the lamps catch them.
blush = np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((390, 414, 30, 1), (470, 418, 22, .7), (593, 392, 30, .9), (556, 402, 18, .5)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.25) / reach) ** 2 * 1.5))
lit_faces = .6 * np.maximum(gauss(430, 400, 80, 90), gauss(575, 370, 90, 80))
card.save('glow', (blush[..., None] * np.array([255, 100, 84]) + lit_faces[..., None] * np.array([255, 190, 120])) / np.maximum(blush + lit_faces, 1e-4)[..., None],
          130 * np.maximum(blush * .85, lit_faces * .55), 80)

# Four closed eyes: both of hers, then both of his.
closed_eyes(card, [((412, 386), (16, 10), 16, 9), ((457, 397), (11, 14), 8, 8), ((577, 357), (16, 11), 20, 10), ((538, 377), (11, 13), 30, 8)], layers)
card.frame = frame
card.finish((0, 150, 1000, 864), prefix='')
