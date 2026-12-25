"""Spec 0128: cut the kitchen memory's couple into a still picture plus the layers that move over it.

    python3 tools/art/build_kitchen_postcard.py path/to/3.png

The picture is the owner's illustration (memory 3), used as in build_balcony_postcard.py. Both of them are laughing with their eyes
already closed, so nobody blinks here. Writes assets/memory-uploads/memories/kitchen-*.webp, all 680 x 880 and stacked in this order:
  kitchen-illustration  the couple, with everything that turns painted out of it
  kitchen-vine          the hanging plant, which sways from the shelf
  kitchen-pin           his arm, hand and rolling pin in one piece, which rock about the shoulder
  kitchen-basil         the basil on the table
  kitchen-heart         the dough heart, which only grows, so the picture keeps its own underneath
  kitchen-glow          light around the heart and a blush on the cheeks (screen blend)
  kitchen-flour         a puff of flour over the bowl
  kitchen-steam         steam over the plate
  kitchen-rim           the frayed edge of the oval, still, so that what moves goes under it
The album cover (album/home-kitchen.webp) is cut from the same picture.
Needs Pillow, NumPy and opencv-python-headless.
"""
import sys
import cv2
import numpy as np
from postcard_layers import H, W, Postcard, noise, oval, polygon, radius, smooth, soft, wisp, xx, yy

card = Postcard('kitchen', sys.argv[1])
frame, save = card.frame, card.save

ARM = [(572, 440), (572, 492), (586, 556), (573, 580), (541, 629), (497, 628), (470, 645), (457, 655), (459, 666), (390, 666), (376, 685), (345, 681),
       (331, 692), (334, 708), (350, 713), (376, 712), (386, 732), (569, 742), (640, 742), (640, 676), (590, 675), (600, 655), (679, 560), (679, 420), (600, 420)]
VINE = [(155, 0), (375, 0), (375, 60), (350, 95), (300, 105), (290, 145), (265, 170), (245, 208), (222, 205), (205, 140), (200, 105), (155, 105)]
BASIL = [(489, 750), (505, 746), (524, 760), (540, 748), (556, 752), (545, 774), (528, 782), (522, 798), (505, 792), (505, 774)]
HEART = [(283, 600), (296, 585), (314, 584), (326, 597), (322, 615), (286, 646), (248, 616), (242, 598), (252, 584), (270, 585)]

arm = card.cut(ARM, 5)
basil = card.cut(BASIL, 4)
heart = card.cut(HEART, 3)
# The leaves are the only green up there; jars and shelf stay behind them.
vine = card.leaves(VINE, 26, 20)

# Above the shoulder line the arm stays in the picture, and the layer fades in below it: the turn hides there.
SHOULDER = 440
arm_fade = smooth(SHOULDER, SHOULDER + 34, yy)
vine_fade = smooth(24, 60, yy)
still = card.without([(arm, yy >= SHOULDER + 34), (vine, yy >= 60), (basil, yy >= 0)])

save('illustration', still, 255 * oval, 90)
save('vine', frame, soft(vine) * vine_fade * oval)
save('pin', frame, soft(arm) * arm_fade * oval)
save('basil', frame, soft(basil) * oval)
save('heart', frame, soft(heart) * oval)
save('rim', frame, 255 * smooth(.955, .985, radius) * oval * (polygon([(560, 400), (680, 400), (680, 800), (520, 800)]) > 0))

# Light around the heart, and the blush of the four cheeks.
halo = np.exp(-(np.hypot(xx - 284, yy - 613) / 74) ** 2 * 1.6)
blush = np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((262, 362, 30, 1), (352, 384, 17, .8), (464, 292, 32, 1), (376, 342, 15, .7)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.35) / reach) ** 2 * 1.5))
total = np.maximum(halo + blush, 1e-4)[..., None]
save('glow', (halo[..., None] * np.array([255, 196, 96]) + blush[..., None] * np.array([255, 74, 70])) / total, 170 * np.maximum(halo, .62 * blush) * oval, 80)

# Flour: a soft cloud over the bowl with bright grains in it.
cloud = np.exp(-(((xx - 108) / 62) ** 2 + ((yy - 618) / 44) ** 2) * 1.5)
grains = np.zeros((H, W), np.float32)
rng = np.random.default_rng(3)
for x, y, size in zip(rng.normal(110, 38, 90), rng.normal(606, 34, 90), rng.uniform(.8, 2.1, 90)):
    cv2.circle(grains, (int(x), int(y)), int(round(size)), 1, -1, cv2.LINE_AA)
save('flour', (255, 249, 236), 255 * np.maximum(cloud * (.5 + .5 * noise(24, 1)), .9 * cv2.GaussianBlur(grains, (0, 0), .7) * np.sqrt(cloud)) * oval, 80)

# Steam: three thin wisps that rise from the pasta and widen.
steam = np.maximum.reduce([wisp(318, 752, 640, 0), wisp(366, 752, 604, 2.1), wisp(416, 752, 636, 4)])
save('steam', (255, 250, 240), 245 * steam * (.65 + .35 * noise(30, 2)) * oval, 80)
card.finish((150, 240, 680, 619))
