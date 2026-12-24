"""Spec 0128: cut the coffee memory's couple into a still picture plus the layers that move over it.

    python3 tools/art/build_coffee_postcard.py path/to/4.png

The picture is the owner's illustration (memory 4). Writes assets/memory-uploads/memories/coffee-*.webp, all 680 x 880, stacked in this order:
  coffee-illustration   the couple, with everything that turns painted out of it
  coffee-vine, -ivy     the plant over the window and the one on the right
  coffee-hers, -his     each forearm with its mug, which rise from the elbow and touch again
  coffee-flowers        the flowers, which sway from the vase, in front of her arm
  coffee-steam          steam over the mugs and the pot
  coffee-heart          the heart of steam between the mugs
  coffee-glow           morning light from the window and a blush on the cheeks (screen blend)
  coffee-blink          closed eyelids, shown for a moment every few seconds
The album cover (album/home-coffee.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from postcard_layers import H, W, Postcard, noise, oval, polygon, radius, smooth, soft, wisp, xx, yy

card = Postcard('coffee', sys.argv[1])
frame, save = card.frame, card.save

HERS = [(293, 480), (366, 481), (367, 500), (362, 560), (300, 560), (292, 548), (272, 560), (250, 563), (205, 582), (165, 605), (125, 606), (125, 560), (190, 550),
        (232, 512), (243, 498), (276, 484), (282, 496)]
HIS = [(371, 481), (447, 481), (450, 492), (458, 484), (478, 492), (512, 520), (590, 565), (640, 590), (640, 640), (590, 638), (540, 612), (490, 576), (460, 572),
       (445, 555), (440, 562), (378, 560), (371, 505)]
VINE = [(312, 0), (520, 0), (520, 75), (498, 100), (494, 128), (468, 166), (432, 166), (420, 130), (395, 112), (350, 85), (312, 105)]
IVY = [(588, 175), (625, 175), (658, 235), (658, 345), (615, 345), (598, 250)]
FLOWERS = [(131, 604), (150, 588), (178, 571), (212, 571), (242, 584), (260, 606), (260, 652), (232, 655), (170, 655), (136, 646)]
HEART = [(346, 424), (397, 424), (397, 478), (346, 478)]

hers, his = card.cut(HERS, 4), card.cut(HIS, 4)
vine, ivy = card.leaves(VINE, 27, 37), card.leaves(IVY, 19, 30) & np.where(radius < .97, 255, 0).astype(np.uint8)
# The flowers go with the little that is seen between them, so the picture keeps its own under the patch: they only turn a hair.
flowers = polygon(FLOWERS)
# The heart is a line of light: how much brighter it is than the wall behind it.
wall = cv2.inpaint(frame, polygon(HEART) & np.where(yy < 477, 255, 0).astype(np.uint8), 5, cv2.INPAINT_TELEA)
light = np.clip((frame.astype(np.float32).mean(2) - cv2.GaussianBlur(wall, (0, 0), 6).astype(np.float32).mean(2) - 8) / 70, 0, 1) * (polygon(HEART) > 0) * (yy < 476)
heart = np.where(light > .02, 255, 0).astype(np.uint8)

# The arms stay in the picture at the elbow and the layers fade in towards the mug: the turn hides there.
hers_fade, his_fade = smooth(165, 215, xx), 1 - smooth(545, 600, xx)
still = card.without([(hers, xx > 215), (his, xx < 545), (vine, yy >= 60), (ivy, yy >= 0), (heart, yy < 477)])

save('illustration', still, 255 * oval, 90)
save('vine', frame, soft(vine) * smooth(24, 60, yy) * oval)
save('ivy', frame, soft(ivy) * oval)
save('hers', frame, soft(hers) * hers_fade * oval)
save('his', frame, soft(his) * his_fade * oval)
save('flowers', frame, soft(flowers, 3) * (1 - smooth(640, 652, yy)))
save('heart', (255, 240, 190), 255 * cv2.GaussianBlur(light, (0, 0), .5), 90)
steam = np.maximum.reduce([wisp(338, 484, 418, 0, 3, 5), wisp(408, 484, 412, 2.4, 3, 5), .8 * wisp(424, 612, 545, 1, 4, 5)])
save('steam', (255, 250, 240), 215 * steam * (.65 + .35 * noise(30, 2)), 80)

# The sun comes in from the window, down and to the right.
beam = np.exp(-(np.hypot((xx - 205) * .8, yy - 130) / 190) ** 2 * 1.5) * (.75 + .25 * np.sin((xx * .8 + yy * .5) / 24))
blush = np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((256, 378, 30, 1), (340, 402, 15, .7), (492, 342, 27, 1), (396, 392, 12, .6)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.35) / reach) ** 2 * 1.5))
total = np.maximum(beam + blush, 1e-4)[..., None]
save('glow', (beam[..., None] * np.array([255, 205, 120]) + blush[..., None] * np.array([255, 74, 70])) / total, 125 * np.maximum(beam, .8 * blush) * oval, 80)

EYES = [((265, 353), (47, 30), 14), ((338, 382), (15, 21), 14), ((392, 366), (16, 21), -14), ((452, 330), (37, 36), 14)]
card.blink(EYES)
card.finish((151, 269, 681, 648))
