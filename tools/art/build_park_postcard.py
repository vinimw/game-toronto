"""Spec 0146: cut the Churchill Park memory (memory 08) into its card and the layers that move over the couple.

    python3 tools/art/build_park_postcard.py path/to/8.jpeg

The picture is the owner's postcard (1248 x 832): the couple in an oval on the left, the words on a sheet of parchment on the right.
Writes assets/memory-uploads/memories/park-*.webp. The first is the whole card; the others are its left side, 640 x 832, in this order:
  park-scene          the whole card with no words on the parchment (they are text in the game), stamp and branch kept
  park-illustration   the couple in their oval, with the tassel painted out
  park-leavesl        a copy of the canopy over her, which sways over the picture
  park-leavesr        the canopy over him
  park-tassel         the tassel of her hair flower
  park-glow           sun through the leaves and a blush on the cheeks (screen blend)
  park-blink          closed eyelids, shown for a moment every few seconds
The album cover (album/park.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from PIL import Image
import postcard_layers as layers

layers.use_frame((0, 0, 640, 832))
from postcard_layers import H, OUT, W, Postcard, polygon, smooth, soft, xx, yy

card = Postcard('park', sys.argv[1])
frame, save = card.frame, card.save
(OUT / 'album').mkdir(parents=True, exist_ok=True)
grow = lambda mask, size: cv2.dilate(mask, np.ones((size, size), np.uint8))

# The oval, a little inside the hand-drawn edge so no parchment shows in the narrow-screen version.
CX, CY, RX, RY = 336, 418, 258, 340
TASSEL = [(164, 341), (182, 340), (185, 381), (162, 383)]
CANOPY_LEFT = [(100, 90), (305, 78), (308, 215), (250, 268), (150, 262), (102, 200)]
CANOPY_RIGHT = [(445, 88), (590, 108), (592, 268), (500, 262), (448, 190)]

tassel = card.cut(TASSEL, 2)
leaves_left, leaves_right = card.leaves(CANOPY_LEFT), card.leaves(CANOPY_RIGHT)
# The still picture: what is behind the tassel is filled in. The canopy stays in it: its layers are copies that sway a hair over it.
still = card.without([(tassel, yy > 345)])
ellipse = np.zeros((H, W), np.uint8)
cv2.ellipse(ellipse, (CX, CY), (RX, RY), 0, 0, 360, 255, -1)
oval = soft(ellipse, 2.2) / 255
save('illustration', still, oval * 255, 90)
save('leavesl', frame, soft(leaves_left, 1.1) * oval)
save('leavesr', frame, soft(leaves_right, 1.1) * oval)
save('tassel', frame, soft(tassel))

# Sun through the canopy, and a blush on the four cheeks.
light, blush = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((200, 215, 62, 1), (165, 245, 42, .8), (330, 212, 44, .9), (250, 150, 55, .6)):
    light = np.maximum(light, power * np.exp(-(np.hypot(xx - cx, yy - cy) / reach) ** 2 * 1.8))
for cx, cy, reach, power in ((243, 372, 24, 1), (318, 367, 17, .9), (357, 340, 20, .8), (433, 318, 18, .8)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.3) / reach) ** 2 * 1.5))
total = np.maximum(light + blush, 1e-4)[..., None]
save('glow', (light[..., None] * np.array([255, 225, 140]) + blush[..., None] * np.array([255, 90, 80])) / total, 135 * np.maximum(light, .7 * blush) * oval, 80)
card.blink([((253, 352), (23, 13), -12, 12), ((310, 348), (14, 15), 8, 8), ((358, 310), (17, 16), 0, 10), ((412, 302), (19, 15), -10, 10)])

# The card: every word and drawn line goes from the parchment, and its grain is carried over from an empty strip.
scene = card.src.copy()
h, w = scene.shape[:2]
words = np.zeros((h, w), np.uint8)
WORDS = [(584, 78), (1000, 78), (1000, 140), (1052, 140), (1052, 248), (1150, 248), (1150, 592), (1062, 592), (1062, 690), (584, 690)]
cv2.fillPoly(words, [np.array(WORDS, np.int32)], 255)
grey = scene.astype(np.float32).mean(2)
paper = cv2.GaussianBlur(cv2.morphologyEx(grey, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)), (0, 0), 8)
ink = grow(np.where((words > 0) & (grey < paper - 14), 255, 0).astype(np.uint8), 7)
known = ((ink == 0) & (grey > paper - 14)).astype(np.float32)
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
base = blur(scene.astype(np.float32) * known[..., None], 7) / np.maximum(blur(known, 7), 1e-3)[..., None]
strip = scene[698:748, 660:960].astype(np.float32)
grain = strip - blur(strip, 7)
tile = np.vstack([np.hstack([grain, grain[:, ::-1]]), np.hstack([grain[::-1], grain[::-1, ::-1]])])
tile = np.tile(tile, (h // tile.shape[0] + 1, w // tile.shape[1] + 1, 1))[:h, :w]
mix = (cv2.GaussianBlur(ink, (0, 0), 1).astype(np.float32) / 255)[..., None]
scene = np.clip(scene * (1 - mix) + (base + tile) * mix, 0, 255).astype(np.uint8)
card.src = scene.copy()  # the album cover has no words either
scene[:H, :W] = np.where(grow(tassel, 9)[..., None] > 0, still, scene[:H, :W])  # nothing that moves stays behind
Image.fromarray(scene).save(OUT / 'park-scene.webp', quality=86, method=6)
card.finish((101, 193, 571, 529), prefix='')
