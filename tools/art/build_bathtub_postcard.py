"""Spec 0128: cut the bathroom memory's couple into a still picture plus the layers that move over it.

    python3 tools/art/build_bathtub_postcard.py path/to/6.png

The picture is the owner's illustration (memory 6). Writes assets/memory-uploads/memories/bathtub-*.webp, all 680 x 880, stacked in this order:
  bathtub-illustration   the couple, with everything that moves painted out of it
  bathtub-vine, -towel   the hanging plant and the towel on its hook
  bathtub-steam          steam from the shower, behind him
  bathtub-thumb          his hand with the thumb up: approved
  bathtub-scent          the little flower and stars that float from her to his nose
  bathtub-spark          the three marks over his head
  bathtub-glow           the lamp and a blush on the cheeks (screen blend)
  bathtub-blink          closed eyelids, shown for a moment every few seconds
The album cover (album/home-bathtub.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from postcard_layers import H, W, Postcard, noise, oval, polygon, radius, smooth, soft, wisp, xx, yy

card = Postcard('bathtub', sys.argv[1])
frame, save = card.frame, card.save

VINE = [(200, 10), (352, 10), (352, 160), (318, 172), (290, 180), (284, 256), (246, 256), (240, 190), (226, 120)]
TOWEL = [(603, 210), (614, 214), (621, 232), (643, 408), (622, 422), (606, 446), (596, 424), (578, 446), (566, 418), (561, 400), (577, 300), (590, 226)]
THUMB = [(458, 532), (468, 524), (478, 534), (484, 562), (500, 594), (580, 608), (625, 612), (618, 676), (560, 668), (484, 634), (460, 641), (432, 634), (422, 600), (426, 566), (462, 562)]
SCENT = [(342, 428), (358, 428), (362, 446), (371, 455), (371, 482), (366, 498), (342, 498), (342, 522), (320, 522), (320, 496), (323, 466), (342, 446)]
HIM = [(500, 270), (540, 280), (563, 318), (564, 372), (558, 396), (574, 404), (576, 430), (562, 456), (600, 458), (640, 478), (660, 520), (500, 520)]  # beside the towel
SPARK = [(500, 222), (560, 235), (560, 280), (522, 280), (500, 262)]
grow = lambda mask, size: cv2.dilate(mask, np.ones((size, size), np.uint8))

towel, thumb = card.cut(TOWEL, 4), card.cut(THUMB, 3)
vine = card.leaves(VINE, 52, 26)
# The scent and the marks are bright yellow on grey tiles; the flower also has a brown outline, which `close` and `grow` bring in.
r, g, b = (frame[..., i].astype(np.int32) for i in range(3))
yellow = (r > 185) & (r - b > 55)
spark = grow(np.where((polygon(SPARK) > 0) & yellow, 255, 0).astype(np.uint8), 3)
scent = grow(cv2.morphologyEx(np.where((polygon(SCENT) > 0) & yellow, 255, 0).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8)), 5)

# The forearm fades in before the elbow: the turn hides there.
thumb_fade = 1 - smooth(515, 580, xx)
still = card.without([(vine, yy >= 50), (thumb, xx < 515), (scent, yy >= 0), (spark, yy >= 0)])

# Behind the towel there is only wall: he is painted out too before filling it, so that his ear does not run into the hole.
him = polygon(HIM)
behind = cv2.GaussianBlur(cv2.inpaint(still, grow(cv2.max(towel, him), 9), 5, cv2.INPAINT_TELEA), (0, 0), 1.6)
hole = (grow(towel, 13) > 0) & (him == 0) & (yy >= 222)
still = np.where(hole[..., None], behind, still)

save('illustration', still, 255 * oval, 90)
save('vine', frame, soft(vine) * smooth(25, 50, yy) * oval)
save('towel', frame, soft(towel) * smooth(212, 226, yy) * oval)
save('thumb', frame, soft(thumb) * thumb_fade * oval)
save('scent', frame, soft(scent, .7) * oval)
save('spark', frame, soft(spark, .7) * oval)
steam = np.maximum.reduce([wisp(425, 235, 95, 0, 7, 11), wisp(462, 240, 80, 2.1, 7, 12), .9 * wisp(535, 235, 120, 4, 7, 11)])
save('steam', (255, 250, 240), 190 * steam * (.6 + .4 * noise(30, 2)) * oval, 80)

lamp, blush = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((181, 135, 85, 1), (120, 170, 110, .5)):
    lamp = np.maximum(lamp, power * np.exp(-(np.hypot(xx - cx, yy - cy) / reach) ** 2 * 1.8))
for cx, cy, reach, power in ((184, 414, 30, 1), (283, 374, 18, .8), (489, 434, 28, 1), (384, 466, 16, .8)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.35) / reach) ** 2 * 1.5))
total = np.maximum(lamp + blush, 1e-4)[..., None]
save('glow', (lamp[..., None] * np.array([255, 190, 100]) + blush[..., None] * np.array([255, 74, 70])) / total, 150 * np.maximum(lamp, .7 * blush) * oval, 80)
card.blink([((180, 384), (48, 25), -10), ((262, 357), (19, 21), 8, 45), ((391, 427), (22, 33), -8), ((456, 407), (34, 35), -8)])
card.finish((130, 270, 690, 670))
