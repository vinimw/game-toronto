"""Spec 0137: cut the Second Cup memory into its table, its couple and the layers that move over them.

    python3 tools/art/build_second_cup_postcard.py path/to/7.jpeg

The picture is the owner's illustration (memory 7), 1248 x 831: a table seen from above with a photo, a sheet of paper and the couple.
Writes assets/memory-uploads/memories/second-cup-*.webp. The first is the whole picture; the others are its left side, 640 x 831, in this order:
  second-cup-scene          the whole picture with no words on the paper (they are text in the game)
  second-cup-illustration   the couple, the photo and the table, without the paper, with everything that moves painted out
  second-cup-tassel         the tassel of her hair flower
  second-cup-hand           the hand he whispers behind
  second-cup-flowers        the flowers, which sway from the vase
  second-cup-steam          steam over the coffee on the table
  second-cup-glow           the lamps, the windows in the photo and a blush on the cheeks (screen blend)
  second-cup-blink          closed eyelids, shown for a moment every few seconds
The album cover (album/second-cup.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from PIL import Image
import postcard_layers as layers

layers.use_frame((0, 0, 640, 831))
from postcard_layers import H, OUT, W, Postcard, noise, polygon, smooth, soft, wisp, xx, yy

card = Postcard('second-cup', sys.argv[1])
frame, save = card.frame, card.save
grow = lambda mask, size: cv2.dilate(mask, np.ones((size, size), np.uint8))

HAND = [(308, 512), (311, 505), (314, 494), (320, 486), (328, 487), (337, 490), (346, 506), (356, 528), (363, 552), (363, 575), (385, 600), (420, 630), (395, 672), (365, 680), (345, 640),
        (328, 600), (316, 572), (311, 540)]
TASSEL = [(113, 478), (125, 478), (128, 520), (102, 521), (108, 492)]
FLOWERS = [(0, 672), (20, 650), (50, 645), (92, 652), (118, 690), (134, 730), (132, 760), (112, 746), (98, 728), (40, 728), (0, 764)]

# The still picture: what is behind the hand and the tassel is filled in, only as far as they move.
hand, tassel = card.cut(HAND, 3), card.cut(TASSEL, 2)
hand_fade = 1 - smooth(585, 640, yy)
still = card.without([(hand, yy < 585), (tassel, yy > 480)])

# The couple stands out from the paper on their right. Left of the photo's edge everything stays.
SUBJECT = [(0, 0), (457, 0), (457, 17), (482, 299), (400, 308), (440, 330), (478, 352), (497, 395), (497, 460), (482, 505), (498, 525), (535, 536), (555, 575), (568, 650), (606, 672), (629, 712), (630, 831), (0, 831)]
subject = card.cut(SUBJECT, 14)
subject[polygon([(0, 0), (456, 0), (456, 17), (481, 299), (400, 308), (0, 340)]) > 0] = 255  # the photo is as pale as the paper: its edge is known
beside_photo = np.where((yy < 300) & (xx > 457.5 + (yy - 17) * .088), 255, 0).astype(np.uint8)
subject[beside_photo > 0] = 0
subject[(yy > 340) & (xx < 380)] = 255
count, parts, sizes, _ = cv2.connectedComponentsWithStats(subject)
subject = np.where(parts == 1 + np.argmax(sizes[1:, cv2.CC_STAT_AREA]), 255, 0).astype(np.uint8)
alpha = soft(cv2.erode(subject, np.ones((3, 3), np.uint8)), .8) * (1 - smooth(612, 634, xx) * (yy > 740))

save('illustration', still, alpha, 90)
save('tassel', frame, soft(tassel))
save('hand', frame, soft(hand) * hand_fade)
save('flowers', frame, soft(polygon(FLOWERS), 2.5) * (1 - smooth(722, 742, yy) * (np.abs(xx - 68) < 36)))
steam = np.maximum.reduce([wisp(398, 672, 575, 0, 4, 6), wisp(424, 674, 565, 2.3, 4, 6)])
save('steam', (255, 250, 240), 200 * steam * (.65 + .35 * noise(30, 2)), 80)

light, blush = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((99, 376, 60, 1), (155, 342, 45, .8), (225, 238, 38, .7), (275, 235, 45, .8), (330, 228, 38, .7), (168, 188, 26, .7)):
    light = np.maximum(light, power * np.exp(-(np.hypot(xx - cx, yy - cy) / reach) ** 2 * 1.8))
for cx, cy, reach, power in ((190, 543, 26, 1), (287, 520, 17, .9), (400, 458, 26, .9)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.35) / reach) ** 2 * 1.5))
total = np.maximum(light + blush, 1e-4)[..., None]
save('glow', (light[..., None] * np.array([255, 180, 90]) + blush[..., None] * np.array([255, 74, 70])) / total, 135 * np.maximum(light, .7 * blush), 80)
card.blink([((198, 520), (38, 18), 6), ((276, 503), (22, 21), -20, 12), ((377, 443), (28, 25), 0), ((322, 473), (13, 18), 0, 8)])

# The table: every word and drawn line goes from the paper, and its grain is carried over from an empty strip.
scene = card.src.copy()
h, w = scene.shape[:2]
words = np.zeros((h, w), np.uint8)
WORDS = [[(552, 40), (1056, 40), (1056, 108), (1060, 160), (1060, 214), (1172, 214), (1172, 560), (1168, 640), (1040, 652), (1040, 688), (700, 688), (700, 650), (590, 650), (590, 556), (536, 545), (536, 110)]]
for area in WORDS:
    cv2.fillPoly(words, [np.array(area, np.int32)], 255)
grey = scene.astype(np.float32).mean(2)
paper = cv2.GaussianBlur(cv2.morphologyEx(grey, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)), (0, 0), 8)
ink = grow(np.where((words > 0) & (grey < paper - 14), 255, 0).astype(np.uint8), 7)
# The postmark keeps POST CARD; the lower word is Portuguese and the card is read in three languages.
yw, xw = np.mgrid[0:h, 0:w].astype(np.float32)
ring, turn = np.hypot(xw - 1102, yw - 158), np.degrees(np.arctan2(yw - 158, xw - 1102))
ink[(ring > 22.5) & (ring < 34.5) & (turn > 18) & (turn < 162)] = 255
known = ((ink == 0) & (grey > paper - 14)).astype(np.float32)
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
base = blur(scene.astype(np.float32) * known[..., None], 7) / np.maximum(blur(known, 7), 1e-3)[..., None]
strip = scene[692:742, 780:1010].astype(np.float32)
grain = strip - blur(strip, 7)
tile = np.vstack([np.hstack([grain, grain[:, ::-1]]), np.hstack([grain[::-1], grain[::-1, ::-1]])])
tile = np.tile(tile, (h // tile.shape[0] + 1, w // tile.shape[1] + 1, 1))[:h, :w]
mix = (cv2.GaussianBlur(ink, (0, 0), 1).astype(np.float32) / 255)[..., None]
scene = np.clip(scene * (1 - mix) + (base + tile) * mix, 0, 255).astype(np.uint8)
card.src = scene.copy()  # the album cover has no words either
scene[:H, :W] = np.where(grow(hand | tassel, 9)[..., None] > 0, still, scene[:H, :W])  # nothing that moves stays behind
Image.fromarray(scene).save(OUT / 'second-cup-scene.webp', quality=86, method=6)
card.finish((30, 330, 562, 710), prefix='')
