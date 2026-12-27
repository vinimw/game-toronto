"""Spec 0208: cut the Toronto Reference Library memory (memory 25) into its card and the layers that move over the couple.

    python3 tools/art/build_reference_library_postcard.py path/to/25.png

The picture is the owner's postcard (1536 x 1024): the couple at a library table under a red-brick arch (the Toronto Public Library sign, the glass tower and the shelves), and
the words over a dark green ground below, in two columns with a closing line. The painted Portuguese title on the arch is taken off (the title is text in the game, in three
languages). Writes assets/memory-uploads/memories/reference-library-*.webp. The first is the whole card; the others are its picture, 1536 x 660 (the top):
  reference-library-scene         the whole card with no words and no title
  reference-library-illustration  the picture, with her tassel painted out
  reference-library-lamps         the light of the lamps over the tables (screen blend)
  reference-library-windowsa      half of the lit windows of the glass tower (screen blend)
  reference-library-windowsb      the other half, which twinkles out of step
  reference-library-leafa         half of the sunlit leaves at the corners (screen blend)
  reference-library-leafb         the other half, out of step
  reference-library-dust          specks of dust floating in the lamp light
  reference-library-tassel        the tassel of her hair flower
  reference-library-glow          a blush on three cheeks and a warm light on their faces (screen blend)
  reference-library-blink         four closed eyes: both of hers and both of his
The album cover (album/reference-library.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from PIL import Image
import postcard_layers as layers
from postcard_erase import blur, closed_eyes, diffuse_fill, grow, ink_mask, polygon as full_polygon

PIC = 660  # the picture is the top 660 rows of the card
layers.use_frame((0, 0, 1536, PIC))
from postcard_layers import H, OUT, W, Postcard, polygon, soft, xx, yy

card = Postcard('reference-library', sys.argv[1])
(OUT / 'album').mkdir(parents=True, exist_ok=True)
gauss = lambda cx, cy, rx, ry=None: np.exp(-(((xx - cx) / rx) ** 2 + ((yy - cy) / (ry or rx)) ** 2))

src = card.src.copy()
f = src.astype(np.float32)
luma = f.mean(2)
r_, g_, b_ = f[..., 0], f[..., 1], f[..., 2]
# Words: cream letters, dashes, the divider and the red heart on the dark green ground, with the dark halo the lettering casts. The leaves of the corner plants are olive and
# stay (their edge is `keep`), except where a cream letter touches them.
cream = (r_ > 175) & (g_ > 160) & (b_ > 105)
red = (r_ - b_ > 60) & (r_ > 150) & (g_ < 100)
words = full_polygon(src.shape, [(20, 666), (1520, 666), (1520, 1000), (20, 1000)])
keep = full_polygon(src.shape, [(0, 600), (262, 600), (252, 662), (205, 684), (150, 697), (100, 706), (0, 724)]) | full_polygon(src.shape, [(1270, 600), (1536, 600), (1536, 730), (1500, 700), (1420, 690), (1330, 675), (1285, 650)])
halo = ink_mask(src, words, (luma > 72) | red, margin=14, merge=45, keep=keep)
hole = np.maximum(halo, ink_mask(src, words, cream | red, margin=14, merge=45))
scene = diffuse_fill(src, hole, luma < 70, 25, grain=(1.6, 1.1), tint=(.6, .8, .7))
# The painted title (and its two dashes) on the arch: cream letters with a dark bevel on red brick. The whole band they sit in is carried over from the brick around it (a smooth
# gradient), then the brick texture is put back from a clean strip of the same wall just above.
X0, Y0, X1, Y1 = 300, 0, 1250, 200
crop = scene[Y0:Y1, X0:X1]
band = full_polygon(crop.shape, [(402 - X0, 52), (452 - X0, 34), (520 - X0, 28), (1030 - X0, 28), (1100 - X0, 34), (1150 - X0, 52), (1150 - X0, 124), (1100 - X0, 128), (770 - X0, 124), (450 - X0, 130), (402 - X0, 128)])
cf = crop.astype(np.float32)
cream_t = (cf[..., 0] > 165) & (cf[..., 1] > 135) & (cf[..., 2] > 80) & (cf[..., 1] > cf[..., 2] + 25)
tight = ink_mask(crop, full_polygon(crop.shape, [(398 - X0, 28), (1156 - X0, 28), (1156 - X0, 146), (398 - X0, 146)]), cream_t, margin=13)
hole_t = np.maximum(band, tight)
ring_ok = (cf.mean(2) < 150) & (grow(np.where(cream_t, 255, 0).astype(np.uint8), 17) == 0)
patched = diffuse_fill(crop, hole_t, ring_ok, 26, grain=(0, 0), tint=(1, .55, .4), ring_size=31)
# Brick courses: fine mortar lines every 4.6 px, joints staggered every other course, and a little noise, matched to the wall at the sides of the title.
rng = np.random.default_rng(26)
cy, cx = np.mgrid[0:crop.shape[0], 0:crop.shape[1]].astype(np.float32)
course = cy / 4.6
row = np.floor(course)
mortar = (course - row) < .2
joint = ((cx + (row % 2) * 9.5) % 19) < .9
tex = (-9 * mortar - 6 * (joint & ~mortar))[..., None] * np.array([1, .85, .75], np.float32) + (blur(rng.standard_normal(crop.shape[:2]).astype(np.float32), .8) * 5)[..., None]
mix = blur(hole_t.astype(np.float32) / 255, 2.2)[..., None]
patched = np.clip(patched.astype(np.float32) + tex * mix, 0, 255).astype(np.uint8)
scene[Y0:Y1, X0:X1] = patched
Image.fromarray(scene).save(OUT / 'reference-library-scene.webp', quality=88, method=6)
card.src = scene.copy()
frame = scene[:PIC].copy()
card.frame = frame.copy()
r, g, b = (frame[..., i].astype(np.int32) for i in range(3))
lum = frame.astype(np.float32).mean(2)
tophat = lum - cv2.morphologyEx(lum, cv2.MORPH_OPEN, np.ones((9, 9), np.float32))

# Her tassel hangs over her dark hair: it is cut out and painted out of the still picture.
tassel_zone = polygon([(562, 246), (596, 246), (596, 296), (562, 296)])
tassel = np.where((tassel_zone > 0) & (lum > 125) & (r - b > 20), 255, 0).astype(np.uint8)
tassel = cv2.morphologyEx(tassel, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
still = card.without([(tassel, yy > 246)])
illustration = np.where(grow(tassel, 11)[..., None] > 0, still, frame)
Image.fromarray(illustration).save(OUT / 'reference-library-illustration.webp', quality=90, method=6)
card.save('tassel', frame, soft(tassel))
card.frame = illustration.copy()

# The lamps: the three hanging shades, the small one behind her and the big reading lamp at the right glow and breathe.
lamps = np.zeros((H, W), np.float32)
for cx, cy, rx, ry, power in ((702, 188, 46, 26, 1), (1017, 208, 44, 24, 1), (752, 283, 30, 18, .8), (1190, 262, 70, 40, 1), (1180, 300, 150, 90, .35)):
    lamps = np.maximum(lamps, power * gauss(cx, cy, rx, ry))
card.save('lamps', np.array([255, 196, 96]), 175 * np.clip(lamps, 0, 1), 85)

# The glass tower at the left (and the window at the right edge): the lit panes twinkle in two halves, out of step.
panes = polygon([(0, 70), (215, 70), (215, 480), (0, 480)]) | polygon([(1425, 300), (1536, 300), (1536, 470), (1425, 470)])
mask = np.where((panes > 0) & (tophat > 14) & (lum > 150) & (r - b > 50), 255, 0).astype(np.uint8)
count, _, stats, centres = cv2.connectedComponentsWithStats(mask)
found = sorted([(centres[i][0], centres[i][1], stats[i, cv2.CC_STAT_AREA]) for i in range(1, count) if 4 <= stats[i, cv2.CC_STAT_AREA] <= 900], key=lambda s: -s[2])[:90]
print('window lights found:', len(found))
wins = [np.zeros((H, W), np.float32) for _ in range(2)]
for i, (x, y, area) in enumerate(found):
    wins[i % 2] = np.maximum(wins[i % 2], gauss(x, y, 5 + area ** .5 * .55))
for name, part in zip('ab', wins):
    card.save('windows' + name, np.array([255, 214, 120]), 225 * part, 85)

# Sunlit leaves in the corners: bright yellow specks, in two halves.
corners = polygon([(0, 0), (310, 0), (310, 140), (0, 140)]) | polygon([(1130, 0), (1536, 0), (1536, 160), (1130, 160)]) | polygon([(0, 150), (70, 150), (70, 470), (0, 470)]) | polygon([(1450, 150), (1536, 150), (1536, 300), (1450, 300)])
mask = np.where((corners > 0) & (tophat > 18) & (r > 190) & (g > 160) & (b < 140), 255, 0).astype(np.uint8)
count, _, stats, centres = cv2.connectedComponentsWithStats(mask)
found = sorted([(centres[i][0], centres[i][1], stats[i, cv2.CC_STAT_AREA]) for i in range(1, count) if 4 <= stats[i, cv2.CC_STAT_AREA] <= 600], key=lambda s: -s[2])[:80]
print('leaf lights found:', len(found))
leaves = [np.zeros((H, W), np.float32) for _ in range(2)]
for i, (x, y, area) in enumerate(found):
    leaves[i % 2] = np.maximum(leaves[i % 2], gauss(x, y, 4 + area ** .5 * .5))
for name, part in zip('ab', leaves):
    card.save('leaf' + name, np.array([255, 236, 140]), 230 * part, 85)

# Dust floating in the warm light of the library.
rng = np.random.default_rng(25)
dust = np.zeros((H, W), np.float32)
for _ in range(52):
    x, y = rng.uniform(300, 1200), rng.uniform(140, 440)
    dust = np.maximum(dust, rng.uniform(.4, 1) * gauss(x, y, rng.uniform(2.2, 4.4)))
card.save('dust', np.array([255, 236, 190]), 215 * dust, 85)

# A blush on three cheeks and a warm light on their faces.
blush = np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((636, 292, 30, 1), (684, 294, 18, .5), (868, 288, 28, .7)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.25) / reach) ** 2 * 1.5))
lit_faces = .6 * np.maximum(gauss(660, 278, 72, 90), gauss(880, 282, 78, 95))
card.save('glow', (blush[..., None] * np.array([255, 100, 90]) + lit_faces[..., None] * np.array([255, 190, 120])) / np.maximum(blush + lit_faces, 1e-4)[..., None],
          130 * np.maximum(blush * .85, lit_faces * .55), 80)

# Four closed eyes: hers, then his.
closed_eyes(card, [((650, 266), (20, 14), 12, 10), ((679, 281), (12, 12), 20, 8), ((842, 279), (13, 12), 20, 8), ((878, 262), (14, 12), 0, 8)], layers)
card.frame = frame
card.src = scene
card.finish((290, 0, 1214, PIC), prefix='')
