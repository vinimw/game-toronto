"""Spec 0189: cut the Hay Sushi memory (memory 18) into its card and the layers that move over the couple.

    python3 tools/art/build_hay_sushi_postcard.py path/to/18.png

The picture is the owner's postcard (1536 x 1024): cream paper with the words on the left, under the painted name of the restaurant, and on the right the two of them
at the sushi bar, her flower hair clip with a tassel, the Dinner B and Dinner C cards in his hands, two plates of sushi on the counter.
Writes assets/memory-uploads/memories/hay-sushi-*.webp. The first is the whole card; the others are its right side, 1036 x 1024 (from x = 500):
  hay-sushi-scene         the whole card with no words (they are text in the game); the painted name, the wave pattern, the chopsticks wrapper, the sketch of the shop
                          and the signature stay
  hay-sushi-illustration  the right side of the card, with her tassel painted out
  hay-sushi-lamps         the paper lanterns and the lights in the wall, which breathe (screen blend)
  hay-sushi-bokeha        half of the small warm lights in the background (screen blend)
  hay-sushi-bokehb        the other half, which twinkles out of step
  hay-sushi-sparka        half of the shine on the fish and the rice (screen blend)
  hay-sushi-sparkb        the other half
  hay-sushi-steam         the steam of the tea, which rises
  hay-sushi-tassel        the tassel of her hair clip
  hay-sushi-glow          a blush on four cheeks and a warm light on their faces (screen blend)
  hay-sushi-blink         four closed eyes: both of hers and both of his
The album cover (album/hay-sushi.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from PIL import Image
import postcard_layers as layers
from postcard_erase import blur, closed_eyes, diffuse_fill, grow, ink_mask, polygon as full_polygon

X0, Y0 = 500, 0
layers.use_frame((X0, Y0, 1536, 1024))
from postcard_layers import H, OUT, W, Postcard, polygon, soft, wisp, xx, yy

card = Postcard('hay-sushi', sys.argv[1])
(OUT / 'album').mkdir(parents=True, exist_ok=True)
gauss = lambda cx, cy, rx, ry=None: np.exp(-(((xx - cx) / rx) ** 2 + ((yy - cy) / (ry or rx)) ** 2))
fr = lambda x, y: (x - X0, y - Y0)  # a point of the card, in the frame of the layers

# The card: every word goes from the cream paper and the paper is continued there. The painted name, the wave pattern, the wrapper and the signature stay.
src = card.src.copy()
f = src.astype(np.float32)
luma = f.mean(2)
paper = full_polygon(src.shape, [(22, 248), (524, 248), (508, 330), (498, 430), (496, 500), (504, 640), (524, 700), (530, 790), (508, 846), (340, 856), (300, 888), (22, 888)])
red = (f[..., 0] - f[..., 2] > 60) & (f[..., 0] > 150) & (f[..., 1] < 90)  # the heart
hole = ink_mask(src, paper, (luma < 150) | red, margin=14, merge=61)
scene = diffuse_fill(src, hole, (luma > 205) & (f[..., 0] - f[..., 2] < 60), 18, grain=(2.4, 1.6))
Image.fromarray(scene).save(OUT / 'hay-sushi-scene.webp', quality=86, method=6)
card.src = scene.copy()  # the album cover has no words either
illustration = scene[Y0:, X0:].copy()

# Her tassel hangs over her dark hair: it is cut out and painted out of the still picture.
tassel_zone = polygon([fr(760, 232) , fr(796, 232), fr(796, 300), fr(760, 300)])
tassel = np.where((tassel_zone > 0) & (illustration.astype(np.float32).mean(2) > 120), 255, 0).astype(np.uint8)
tassel = cv2.morphologyEx(tassel, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
card.frame = illustration.copy()
with_tassel = illustration.copy()
still = card.without([(tassel, yy > fr(0, 234)[1])])
illustration = np.where(grow(tassel, 11)[..., None] > 0, still, illustration)
Image.fromarray(illustration).save(OUT / 'hay-sushi-illustration.webp', quality=90, method=6)
frame = illustration
card.frame = illustration.copy()
r, g, b = (frame[..., i].astype(np.int32) for i in range(3))
luma = frame.astype(np.float32).mean(2)
tophat = luma - cv2.morphologyEx(luma, cv2.MORPH_OPEN, np.ones((9, 9), np.float32))


def spots(zone, threshold, floor, limit, small=2, big=140):
    """The bright small spots of the picture inside `zone`, as (x, y, size), most prominent first, at most `limit`."""
    mask = np.where((zone > 0) & (tophat > threshold) & (luma > floor), 255, 0).astype(np.uint8)
    count, _, stats, centres = cv2.connectedComponentsWithStats(mask)
    found = [(centres[i][0], centres[i][1], stats[i, cv2.CC_STAT_AREA]) for i in range(1, count) if small <= stats[i, cv2.CC_STAT_AREA] <= big]
    found.sort(key=lambda s: -s[2])
    return found[:limit]


# The paper lanterns and the lamps in the wall: the bright warm pixels of their zones.
zones = polygon([fr(940, 0), fr(1080, 0), fr(1080, 70), fr(940, 70)]) | polygon([fr(1235, 0), fr(1325, 0), fr(1325, 85), fr(1235, 85)])
lit = np.where((zones > 0) & (luma > 205), 255, 0).astype(np.uint8)
lanterns = np.clip(blur(lit, 2).astype(np.float32) / 255 * .9 + blur(lit, 14).astype(np.float32) / 255 * 1.5, 0, 1)
card.save('lamps', np.array([255, 214, 150]), 215 * lanterns, 85)

# The small warm lights of the dark wall behind them, in two halves that twinkle out of step.
wall = polygon([fr(600, 20), fr(970, 20), fr(970, 330), fr(600, 330)]) | polygon([fr(1230, 100), fr(1536, 100), fr(1536, 330), fr(1230, 330)])
wall[luma < 70] = 0
bokeh = [np.zeros((H, W), np.float32) for _ in range(2)]
found = spots(wall, 22, 150, 60, small=3, big=400)
for i, (x, y, area) in enumerate(found):
    bokeh[i % 2] = np.maximum(bokeh[i % 2], gauss(x, y, 4 + area ** .5 * .5))
print('wall lights found:', len(found))
for name, part in zip('ab', bokeh):
    card.save('bokeh' + name, np.array([255, 222, 160]), 225 * part, 85)

# The shine of the fish, the rice and the roe on the two plates and the sashimi dish.
plates = polygon([fr(560, 600), fr(1470, 590), fr(1480, 700), fr(1160, 810), fr(700, 860), fr(560, 760)])
sparks = [np.zeros((H, W), np.float32) for _ in range(2)]
found = spots(plates, 34, 200, 110)
for i, (x, y, area) in enumerate(found):
    star = np.maximum(gauss(x, y, 2.6 + area ** .5 * .35), .7 * np.maximum(gauss(x, y, 9, 1.1), gauss(x, y, 1.1, 9)))
    sparks[i % 2] = np.maximum(sparks[i % 2], star)
print('sushi shine found:', len(found))
for name, part in zip('ab', sparks):
    card.save('spark' + name, np.array([255, 246, 236]), 235 * part, 85)

# The steam of the tea rises from the cup and fades.
steam = np.zeros((H, W), np.float32)
cx, cy = fr(612, 566)
for k, (dx, phase) in enumerate(((-12, 0.), (2, 1.7), (14, 3.1))):
    steam = np.maximum(steam, wisp(cx + dx, cy, cy - 120, phase, sway=5, width=6))
card.save('steam', np.array([255, 240, 222]), 150 * steam, 80)

card.save('tassel', with_tassel, soft(tassel))

# A blush on four cheeks and a warm light on their faces, as the lanterns catch them.
blush = np.zeros((H, W), np.float32)
for (cx, cy), reach, power in ((fr(856, 272), 30, 1), (fr(938, 252), 22, .8), (fr(1160, 232), 34, .9), (fr(1060, 262), 20, .6)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.25) / reach) ** 2 * 1.5))
lit_faces = .6 * np.maximum(gauss(*fr(890, 250), 80, 90), gauss(*fr(1110, 220), 90, 80))
card.save('glow', (blush[..., None] * np.array([255, 100, 84]) + lit_faces[..., None] * np.array([255, 190, 120])) / np.maximum(blush + lit_faces, 1e-4)[..., None],
          130 * np.maximum(blush * .85, lit_faces * .55), 80)

# Four closed eyes: both of hers, then both of his.
closed_eyes(card, [(fr(868, 243), (25, 16), 14, 12), (fr(925, 226), (14, 21), 15, 10), (fr(1127, 194), (25, 18), 12, 12), (fr(1081, 224), (21, 15), 18, 11)], layers)
card.frame = frame
card.finish((520, 40, 1520, 754), prefix='')
