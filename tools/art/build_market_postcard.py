"""Spec 0151: cut the Loblaws memory (memory 09) into its card and the layers that move over the couple.

    python3 tools/art/build_market_postcard.py path/to/9.jpeg

The picture is the owner's postcard (1248 x 832): the couple in an ornate oval on the left, the words on a sheet of parchment on the right.
Writes assets/memory-uploads/memories/market-*.webp. The first is the whole card; the others are its left side, 640 x 832, in this order:
  market-scene         the whole card with no words on the parchment (they are text in the game), stamp and corner branch kept
  market-illustration  the couple in their frame, with the lamps and the tassel painted out
  market-lampl         the big pendant lamp on the left, which swings a little
  market-lampm         the small lamp beside it
  market-lampr         the lamp on the right
  market-tassel        the tassel of her hair flower
  market-frost         cold mist rising from the tub of ice cream in the cart
  market-glow          the lamps' light and a blush on the cheeks (screen blend)
  market-blink         closed eyelids, shown for a moment every few seconds
The album cover (album/market.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from PIL import Image
import postcard_layers as layers

layers.use_frame((0, 0, 640, 832))
from postcard_layers import H, OUT, W, Postcard, polygon, smooth, soft, wisp, xx, yy

card = Postcard('market', sys.argv[1])
frame, save = card.frame, card.save
(OUT / 'album').mkdir(parents=True, exist_ok=True)
grow = lambda mask, size: cv2.dilate(mask, np.ones((size, size), np.uint8))

# The ornate oval: its inner band and the picture inside, without the curls that stick out of it into the parchment.
CX, CY, RX, RY = 294, 424, 229, 318
TASSEL = [(164, 345), (168, 345), (170, 352), (173, 370), (174, 383), (153, 383), (156, 368), (160, 353)]
LAMP_L = [(194, 169), (198, 169), (199, 187), (218, 212), (216, 222), (176, 222), (174, 212), (193, 187)]
LAMP_M = [(227, 193), (231, 193), (231, 232), (244, 248), (242, 257), (216, 257), (214, 248), (227, 232)]
LAMP_R = [(392, 169), (397, 169), (397, 184), (416, 208), (414, 220), (376, 220), (374, 208), (392, 184)]

# The cords are too thin for the cut-out to find, so each lamp gets a strip along its cord. His hair is never part of a lamp.
CORDS = [[(194, 172), (199, 172), (199, 190), (194, 190)], [(226, 192), (232, 192), (232, 234), (226, 234)], [(391, 172), (398, 172), (398, 188), (391, 188)]]
# The tip of a curl of his hair touches the right lamp: the dark brown there is hair, not lamp.
box = polygon([(360, 207), (396, 207), (396, 250), (360, 250)])
hair = cv2.dilate(np.where((frame[..., 0] < 195) & (box > 0), 255, 0).astype(np.uint8), np.ones((5, 5), np.uint8))
lamps = [cv2.bitwise_and(np.maximum(card.cut(points, 3), polygon(cord)), cv2.bitwise_not(hair))
         for points, cord in zip((LAMP_L, LAMP_M, LAMP_R), CORDS)]
tassel = card.cut(TASSEL, 2)
# The still picture: what is behind each lamp and the tassel is filled in, so nothing doubles when they move.
# The ceiling behind each lamp is the average of the ceiling around it (never his hair, never the frame), which is smoother than painting it in.
hole = cv2.bitwise_and(grow(np.maximum.reduce(lamps), 9), cv2.bitwise_not(hair))
hole[yy < 172] = 0
unknown = np.maximum(hole, cv2.bitwise_or(polygon([(340, 207), (374, 207), (374, 228), (480, 228), (480, 300), (340, 300)]), polygon([(0, 0), (640, 171), (0, 171)])))
unknown[yy < 172] = 255
known = (unknown == 0).astype(np.float32)
ceiling = cv2.GaussianBlur(frame.astype(np.float32) * known[..., None], (0, 0), 7) / np.maximum(cv2.GaussianBlur(known, (0, 0), 7), 1e-3)[..., None]
hole_mix = (soft(hole, 1.2) / 255)[..., None]
card.frame = np.clip(frame * (1 - hole_mix) + ceiling * hole_mix, 0, 255).astype(np.uint8)
still = card.without([(tassel, yy > 345)])
ellipse = np.zeros((H, W), np.uint8)
cv2.ellipse(ellipse, (CX, CY), (RX, RY), 0, 0, 360, 255, -1)
oval = soft(ellipse, 2.2) / 255
save('illustration', still, oval * 255, 90)
for name, mask in zip(('lampl', 'lampm', 'lampr'), lamps):
    save(name, frame, soft(mask, 1) * oval)
save('tassel', frame, soft(tassel))

# Cold mist rising from the tub of ice cream in the cart.
mist = np.zeros((H, W), np.float32)
for x0, phase, width in ((330, 0, 5), (345, 2.1, 6), (359, 4.0, 5)):
    mist = np.maximum(mist, wisp(x0, 596, 540, phase, 3, width))
save('frost', np.array([226, 240, 250], np.float32), 150 * mist * oval, 80)

# Light under the three lamps, and a blush on the four cheeks.
light, blush = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((196, 214, 46, 1), (229, 252, 30, .8), (395, 211, 46, 1), (295, 187, 60, .5)):
    light = np.maximum(light, power * np.exp(-(np.hypot(xx - cx, yy - cy) / reach) ** 2 * 1.8))
for cx, cy, reach, power in ((187, 386, 22, 1), (281, 386, 22, 1), (326, 346, 20, .8), (414, 330, 19, .8)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.3) / reach) ** 2 * 1.5))
total = np.maximum(light + blush, 1e-4)[..., None]
save('glow', (light[..., None] * np.array([255, 225, 140]) + blush[..., None] * np.array([255, 90, 80])) / total, 135 * np.maximum(light, .7 * blush) * oval, 80)
card.blink([((222, 377), (21, 11), -14, 12), ((274, 365), (13, 14), 20, 8), ((316, 327), (12, 12), 8, 8), ((362, 319), (16, 13), -14, 10)])

# The card: every word and drawn line goes from the parchment, and its grain is carried over from an empty strip.
scene = card.src.copy()
h, w = scene.shape[:2]
words = np.zeros((h, w), np.uint8)
WORDS = [(540, 50), (1080, 50), (1080, 185), (1172, 185), (1172, 640), (1124, 640), (1124, 735), (540, 735)]
cv2.fillPoly(words, [np.array(WORDS, np.int32)], 255)
grey = scene.astype(np.float32).mean(2)
paper = cv2.GaussianBlur(cv2.morphologyEx(grey, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)), (0, 0), 8)
ink = grow(np.where((words > 0) & (grey < paper - 14), 255, 0).astype(np.uint8), 7)
known = ((ink == 0) & (grey > paper - 14)).astype(np.float32)
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
base = blur(scene.astype(np.float32) * known[..., None], 7) / np.maximum(blur(known, 7), 1e-3)[..., None]
strip = scene[742:790, 600:900].astype(np.float32)
grain = strip - blur(strip, 7)
tile = np.vstack([np.hstack([grain, grain[:, ::-1]]), np.hstack([grain[::-1], grain[::-1, ::-1]])])
tile = np.tile(tile, (h // tile.shape[0] + 1, w // tile.shape[1] + 1, 1))[:h, :w]
mix = (cv2.GaussianBlur(ink, (0, 0), 1).astype(np.float32) / 255)[..., None]
scene = np.clip(scene * (1 - mix) + (base + tile) * mix, 0, 255).astype(np.uint8)
card.src = scene.copy()  # the album cover has no words either
scene[:H, :W] = np.where(grow(np.maximum.reduce([*lamps, tassel]), 9)[..., None] > 0, still, scene[:H, :W])  # nothing that moves stays behind
Image.fromarray(scene).save(OUT / 'market-scene.webp', quality=86, method=6)
card.finish((66, 300, 526, 628), prefix="")
