"""Spec 0169: cut the MUJAE memory (memory 12) into its card and the layers that move over the couple.

    python3 tools/art/build_mujae_postcard.py path/to/12.png

The picture is the owner's postcard (1536 x 1024): the couple in winter coats in front of the MUJAE shop window on the left, fading into a sheet of paper that holds the words on the right.
Writes assets/memory-uploads/memories/mujae-*.webp. The first is the whole card; the others are its left side, 788 x 1024:
  mujae-scene         the whole card with no words (they are text in the game); the stamp, the postmark, the skyline and the signature stay
  mujae-illustration  the left side of the card, with her tassel painted out
  mujae-snowa         far snow (small flakes, behind the couple)
  mujae-snowb         middle snow
  mujae-snowc         a few big soft flakes in front of everything
  mujae-tower         the beacon and the pod of the CN Tower, which pulse (screen blend)
  mujae-street        the headlights, the street lamp and the wet road, which breathe (screen blend)
  mujae-xmasa         half of the Christmas lights on the branches and the tree (screen blend)
  mujae-xmasb         the other half, which twinkles out of step
  mujae-sign          the glowing MUJAE letters, which flicker now and then (screen blend)
  mujae-shoplight     the warm shop windows and their lamps (screen blend)
  mujae-hands         their held hands, which squeeze a little
  mujae-tassel        the tassel of her hair flower
  mujae-puffa         her breath on the cold air
  mujae-puffb         his breath
  mujae-glow          a blush on four cheeks and warm light from the shop (screen blend)
  mujae-blink         three closed eyes, shown for a moment every few seconds
The album cover (album/mujae.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from PIL import Image
import postcard_layers as layers

layers.use_frame((0, 0, 788, 1024))
from postcard_layers import H, OUT, W, Postcard, noise, polygon, smooth, soft, xx, yy

card = Postcard('mujae', sys.argv[1])
frame, save = card.frame, card.save
(OUT / 'album').mkdir(parents=True, exist_ok=True)
grow = lambda mask, size: cv2.dilate(mask, np.ones((size, size), np.uint8))
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
piece = lambda points, feather: blur(polygon(points), feather).astype(np.float32) / 255
gauss = lambda cx, cy, rx, ry=None: np.exp(-(((xx - cx) / rx) ** 2 + ((yy - cy) / (ry or rx)) ** 2))

# The couple, roughly: what the far snow falls behind.
couple = piece([(128, 520), (124, 430), (150, 340), (215, 280), (290, 248), (370, 262), (400, 230), (420, 170), (470, 150), (540, 145), (610, 165), (630, 230),
                (640, 280), (700, 310), (730, 350), (745, 480), (745, 880), (700, 900), (690, 1024), (130, 1024), (165, 880), (175, 640), (130, 540)], 8)

# Her tassel hangs over her dark hair, so it is cut out and painted out of the still picture.
with_tassel = frame.copy()
tassel_zone = polygon([(250, 384), (284, 384), (286, 432), (248, 432)])
tassel = np.where((tassel_zone > 0) & (frame.astype(np.float32).mean(2) > 105), 255, 0).astype(np.uint8)
tassel = cv2.morphologyEx(tassel, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
still = card.without([(tassel, yy > 384)])
card.frame = still.copy()
whole = card.src.copy()
whole[:H, :W] = np.where(grow(tassel, 11)[..., None] > 0, still, whole[:H, :W])

# The card: every word goes from the paper, and so does the ribbon of the header; the paper around them is carried across, with its grain.
scene = whole.copy()
# The holly sprig that sat beside the ribbon is small and on the soft edge of the picture, so it is painted out in place.
sprig_zone = polygon_full = np.zeros(scene.shape[:2], np.uint8)
cv2.rectangle(sprig_zone, (806, 62), (884, 158), 255, -1)
sprig_grey = scene.astype(np.float32).mean(2)
sprig = np.where((sprig_zone > 0) & ((sprig_grey < 190) | (scene[..., 0].astype(int) - scene[..., 2].astype(int) > 60)), 255, 0).astype(np.uint8)
scene = cv2.inpaint(scene, cv2.dilate(sprig, np.ones((9, 9), np.uint8)), 6, cv2.INPAINT_TELEA)
h, w = scene.shape[:2]
hole = np.zeros((h, w), np.uint8)
for x0, y0, x1, y1 in ((808, 3, 1238, 172), (808, 172, 1290, 334), (1290, 276, 1338, 304), (808, 334, 1512, 686), (808, 686, 1300, 802), (1300, 686, 1452, 772), (1012, 784, 1278, 824)):
    cv2.rectangle(hole, (x0, y0), (x1, y1), 255, -1)
grey = scene.astype(np.float32).mean(2)
dark = (grey < 165) | ((scene[..., 0].astype(int) - scene[..., 2].astype(int) > 55) & (grey < 205))
ring = (grow(hole, 81) > 0) & (hole == 0) & (grow(np.where(dark, 255, 0).astype(np.uint8), 9) == 0)
ring[:, :852] = False  # the soft edge of the picture is not paper
known = ring.astype(np.float32)
# The hole is wide, so the paper is carried across at several scales: the finest one that has paper near enough wins.
base, filled = np.zeros((h, w, 3), np.float32), np.zeros((h, w), np.float32)
for sigma in (26, 60, 130, 260, 520):
    weight = blur(known, sigma)
    estimate = blur(scene.astype(np.float32) * known[..., None], sigma) / np.maximum(weight, 1e-4)[..., None]
    take = ((weight > .0025) & (filled == 0)).astype(np.float32)
    base += estimate * take[..., None]
    filled += take
strip = scene[838:862, 1000:1200].astype(np.float32)
grain = strip - blur(strip, 7)
tile = np.tile(np.vstack([np.hstack([grain, grain[:, ::-1]]), np.hstack([grain[::-1], grain[::-1, ::-1]])]), (h // 48 + 1, w // 400 + 1, 1))[:h, :w]
mix = (blur(hole, 5).astype(np.float32) / 255 * smooth(808, 850, np.arange(w, dtype=np.float32))[None, :])[..., None]  # a soft start where the picture fades into the paper
scene = np.clip(scene * (1 - mix) + (base + tile * .4) * mix, 0, 255).astype(np.uint8)
# The first small buildings of the skyline sketch start inside the left half, where they would float alone on a narrow screen: they go, and the sketch starts just after.
tip_zone = np.zeros((h, w), np.uint8)
cv2.rectangle(tip_zone, (722, 924), (812, 976), 255, -1)
tip_grey = scene.astype(np.float32).mean(2)
tip = np.where((tip_zone > 0) & (tip_grey < 205), 255, 0).astype(np.uint8)
scene = cv2.inpaint(scene, cv2.dilate(tip, np.ones((7, 7), np.uint8)), 6, cv2.INPAINT_TELEA)
card.src = scene.copy()  # the album cover has no words either
Image.fromarray(scene).save(OUT / 'mujae-scene.webp', quality=86, method=6)
illustration = scene[:H, :W].copy()
card.frame = illustration.copy()
Image.fromarray(illustration).save(OUT / 'mujae-illustration.webp', quality=90, method=6)
frame = illustration  # the pieces are cut from the picture without words
r, g, b = (frame[..., i].astype(np.int32) for i in range(3))

# Snow: three layers of flakes. The far one stays behind the couple; the near one has a few big soft flakes. Each fades in, drifts down and fades out in CSS.
rng = np.random.default_rng(12)
def snow(count, reach, strength, seed, behind):
    rng = np.random.default_rng(seed)
    flakes = np.zeros((H, W), np.float32)
    for _ in range(count):
        cx, cy, size = rng.uniform(0, W), rng.uniform(0, H), rng.uniform(*reach)
        flakes = np.maximum(flakes, rng.uniform(.55, 1) * np.exp(-(np.hypot(xx - cx, yy - cy) / size) ** 2))
    return flakes * (1 - couple if behind else 1) * strength
save('snowa', np.array([240, 244, 255]), 255 * snow(210, (.9, 1.7), 1, 21, True))
save('snowb', np.array([244, 246, 255]), 255 * snow(120, (1.6, 2.8), 1, 22, True))
save('snowc', np.array([250, 250, 255]), 235 * snow(26, (3.4, 6.2), 1, 23, False))

# The CN Tower: a red beacon at the tip, the glowing pod and the pale shaft.
tower = np.maximum.reduce([1.0 * gauss(759, 52, 6, 7), .8 * gauss(759, 150, 24, 11), .55 * gauss(758, 100, 4, 52), .45 * gauss(759, 96, 9, 6)])
save('tower', np.array([255, 120, 150]), 215 * tower, 85)

# The street: the headlights of the car, the lamp above it and its reflection on the wet road.
street = np.maximum.reduce([1.0 * gauss(775, 415, 20, 14), .65 * gauss(741, 385, 13, 9), .8 * gauss(770, 313, 18), .45 * gauss(781, 345, 10),
                            .6 * gauss(775, 520, 17, 62) * smooth(430, 470, yy), .35 * gauss(772, 590, 22, 40)])
save('street', np.array([255, 206, 130]), 215 * street, 85)

# Christmas lights: the bright warm dots on the branches and the tree, found in the picture and split in two halves that twinkle out of step.
warm = np.where((r > 232) & (g > 196) & (b < 190), 255, 0).astype(np.uint8)
region = polygon([(150, 0), (700, 0), (700, 135), (150, 135)]) | polygon([(0, 285), (118, 285), (118, 535), (0, 535)])
count, labels, stats, centres = cv2.connectedComponentsWithStats(np.where(region > 0, warm, 0))
xa, xb = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)
for i in range(1, count):
    if stats[i, cv2.CC_STAT_AREA] < 4:
        continue
    cx, cy = centres[i]
    target = xa if i % 2 else xb
    np.maximum(target, 1.0 * gauss(cx, cy, 11 + stats[i, cv2.CC_STAT_AREA] ** .5 * .6), out=target)
print('Christmas lights found:', count - 1)
save('xmasa', np.array([255, 214, 140]), 185 * xa, 85)
save('xmasb', np.array([255, 214, 140]), 185 * xb, 85)

# The sign: the cream letters glow, and so does the air around them.
letters = np.where((polygon([(215, 96), (300, 118), (384, 168), (384, 234), (330, 238), (215, 162)]) > 0) & (r > 225) & (g > 205) & (b > 130), 255, 0).astype(np.uint8)
sign = np.maximum(blur(letters, 2.2).astype(np.float32) / 255, .55 * blur(letters, 14).astype(np.float32) / 255 * 3)
save('sign', np.array([255, 232, 160]), 235 * np.clip(sign, 0, 1), 85)

# The shop windows and their lamps: the saturated orange, softened, away from her fur.
amber = np.where((polygon([(0, 190), (232, 190), (232, 520), (180, 740), (0, 740)]) > 0) & (polygon([(0, 285), (125, 285), (125, 560), (0, 560)]) == 0) & (r > 205) & (r - b > 105) & (g > 120), 255, 0).astype(np.uint8)
shop = np.clip(blur(amber, 7).astype(np.float32) / 255 * 1.1 + .35 * blur(amber, 26).astype(np.float32) / 255 * 3, 0, 1) * (1 - couple)
save('shoplight', np.array([255, 190, 110]), 150 * shop, 85)

# Their held hands: a soft-edged piece of the picture, opaque inside, so the still picture under it keeps its hands when they move a pixel or two.
skin = np.where((polygon([(404, 856), (530, 856), (532, 990), (404, 990)]) > 0) & (r > 150) & (r - b > 48) & (r > g + 22), 255, 0).astype(np.uint8)
skin = cv2.morphologyEx(skin, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
count, labels, stats, _ = cv2.connectedComponentsWithStats(skin)
skin = np.where(labels == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA]), 255, 0).astype(np.uint8)
save('hands', frame, blur(grow(skin, 5), 2.2).astype(np.float32))
save('tassel', with_tassel, soft(tassel))

# Their breath on the cold air: two soft white clouds, hers and his, that rise and thin out.
def puff(cx, cy, rx, ry, seed):
    cloud = gauss(cx, cy, rx, ry) * (.55 + .8 * noise(18, seed))
    return np.clip(cloud, 0, 1)
save('puffa', np.array([236, 238, 246]), 190 * puff(398, 410, 20, 13, 5))
save('puffb', np.array([236, 238, 246]), 190 * puff(434, 372, 28, 18, 6))

# Blush on four cheeks and a warm light from the shop on her face and his.
blush = np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((322, 410, 24, 1), (366, 402, 16, .6), (520, 330, 26, .8), (450, 330, 10, .3)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.25) / reach) ** 2 * 1.5))
shoplit = .7 * gauss(250, 400, 120, 160) * (1 - .0)
save('glow', (blush[..., None] * np.array([255, 96, 84]) + shoplit[..., None] * np.array([255, 190, 110])) / np.maximum(blush + shoplit, 1e-4)[..., None],
     130 * np.maximum(blush * .85, shoplit * .6), 80)

# Three closed eyes: both of hers, then his (the other one of his is turned away, in profile).
card.blink([((332, 381), (24, 15), 18, 10), ((371, 374), (8, 17), -4, 8), ((488, 309), (21, 13), 10, 8)])
card.frame = frame
card.finish((0, 100, 788, 662), prefix='')
