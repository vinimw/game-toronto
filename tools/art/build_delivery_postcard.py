"""Spec 0128: cut the delivery memory's couple into a still picture plus the layers that move over it.

    python3 tools/art/build_delivery_postcard.py path/to/5.png

The picture is the owner's illustration (memory 5). Writes assets/memory-uploads/memories/delivery-*.webp, all 680 x 880, stacked in this order:
  delivery-illustration   the couple, with everything that turns painted out of it
  delivery-vine, -plant   the hanging plant and the one in the pot
  delivery-bag            the bag, which swings from his hand
  delivery-fry            his forearm with the stolen fry, on its way to his mouth
  delivery-steam          steam from the bag
  delivery-spark          the three marks over his head: caught
  delivery-glow           the lamps and a blush on the cheeks (screen blend)
  delivery-blink          closed eyelids, shown for a moment every few seconds
  delivery-rim            the frayed edge of the oval, still, so that the bag goes under it
The album cover (album/home-delivery.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from postcard_layers import H, W, Postcard, noise, oval, polygon, radius, smooth, soft, wisp, xx, yy

card = Postcard('delivery', sys.argv[1])
frame, save = card.frame, card.save

BAG = [(466, 610), (479, 612), (512, 608), (530, 600), (552, 650), (580, 641), (593, 712), (610, 740), (560, 800), (490, 822), (437, 821), (387, 803), (417, 647), (455, 645)]
FRY = [(488, 391), (495, 386), (520, 414), (532, 412), (568, 427), (577, 455), (576, 486), (584, 506), (643, 572), (640, 610), (617, 641), (582, 622), (551, 542),
       (526, 500), (512, 462), (510, 430), (514, 424), (490, 400)]
VINE = [(20, 60), (170, 60), (170, 175), (118, 240), (82, 285), (56, 332), (52, 360), (15, 360)]
PLANT = [(130, 742), (215, 742), (290, 800), (290, 862), (240, 862), (232, 800), (130, 800)]
SPARK = [(540, 160), (600, 160), (600, 222), (560, 222), (540, 196)]

bag, fry = card.cut(BAG, 4), card.cut(FRY, 4)
vine, plant = card.leaves(VINE, 26, 30), card.leaves(PLANT, 45, 40)
# The marks are pale lines on dark wood.
spark = np.where((polygon(SPARK) > 0) & (radius < .97) & (frame.astype(np.int32).sum(2) > 420), 255, 0).astype(np.uint8)

# The bag fades in under the hand and the forearm above the elbow: the turns hide there.
bag_fade, fry_fade = smooth(606, 628, yy), 1 - smooth(530, 585, yy)
still = card.without([(bag, yy > 628), (fry, yy < 530), (vine, yy >= 100), (plant, yy >= 0), (cv2.dilate(spark, np.ones((3, 3), np.uint8)), yy >= 0)])

save('illustration', still, 255 * oval, 90)
save('vine', frame, soft(vine) * smooth(70, 100, yy) * oval)
save('plant', frame, soft(plant) * oval)
save('bag', frame, soft(bag) * bag_fade * oval)
save('fry', frame, soft(fry) * fry_fade * oval)
save('spark', frame, soft(cv2.dilate(spark, np.ones((3, 3), np.uint8)), .7) * oval)
save('rim', frame, 255 * smooth(.955, .985, radius) * oval * (polygon([(540, 620), (680, 620), (680, 870), (430, 870)]) > 0))
steam = np.maximum.reduce([wisp(548, 642, 545, 2.1, 3, 5), wisp(570, 642, 562, 4, 3, 5)])
save('steam', (255, 250, 240), 225 * steam * (.65 + .35 * noise(30, 2)) * oval, 80)

lamps, blush = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((292, 150, 70, .9), (98, 735, 95, 1), (45, 400, 110, .6)):
    lamps = np.maximum(lamps, power * np.exp(-(np.hypot(xx - cx, yy - cy) / reach) ** 2 * 1.8))
for cx, cy, reach, power in ((238, 444, 30, 1), (338, 412, 20, .9), (516, 326, 28, 1), (398, 366, 18, .8)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.35) / reach) ** 2 * 1.5))
total = np.maximum(lamps + blush, 1e-4)[..., None]
save('glow', (lamps[..., None] * np.array([255, 190, 100]) + blush[..., None] * np.array([255, 74, 70])) / total, 150 * np.maximum(lamps, .7 * blush) * oval, 80)
card.blink([((236, 411), (50, 29), -10), ((315, 383), (20, 28), 8, 45), ((408, 336), (35, 32), -16), ((489, 307), (39, 34), -12)])
card.finish((151, 259, 681, 638))
