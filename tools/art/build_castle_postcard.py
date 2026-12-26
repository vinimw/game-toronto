"""Spec 0153: cut the Casa Loma memory (memory 10) into its card and the layers that move over the couple.

    python3 tools/art/build_castle_postcard.py path/to/10.png

The picture is the owner's postcard (1536 x 1024, taken to 1248 x 832 here): the couple on a tilted photo of the castle on the left, the words on a
white card on the right. Writes assets/memory-uploads/memories/castle-*.webp. The first is the whole card; the others are its left side, 640 x 832:
  castle-scene         the whole card with no words (they are text in the game); the castle line drawing and its two rules stay
  castle-illustration  the tilted photo with its white border, on nothing
  castle-leaves        the tree over the top left, which sways
  castle-cloud         the small cloud over the towers, which drifts
  castle-flowers       the red flowers in the two urns
  castle-hydrangea     the white hydrangeas at the bottom left
  castle-tassel        the tassel of her hair flower
  castle-glow          the sun on the stone and a blush on the cheeks (screen blend)
  castle-blink         closed eyelids, shown for a moment every few seconds
The album cover (album/castle.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from PIL import Image
import postcard_layers as layers

layers.use_frame((0, 0, 640, 832))
from postcard_layers import H, OUT, W, Postcard, polygon, smooth, soft, xx, yy

card = Postcard('castle', sys.argv[1])
card.src = np.asarray(Image.open(sys.argv[1]).convert('RGB').resize((1248, 832), Image.LANCZOS))
card.frame = card.src[:H, :W].copy()
frame, save = card.frame, card.save
(OUT / 'album').mkdir(parents=True, exist_ok=True)
grow = lambda mask, size: cv2.dilate(mask, np.ones((size, size), np.uint8))

# The tilted photo (inside the white border) and the border itself.
PHOTO = [(52, 84), (565, 51), (597, 727), (81, 762)]
BORDER = [(39, 65), (580, 31), (614, 745), (65, 784)]
photo = polygon(PHOTO)
shape = soft(polygon(BORDER), 1.1) / 255

# What moves. The tree, the urns, the hydrangeas and the cloud are soft-edged pieces of the picture, opaque inside, so the still picture under them
# stays as it is and nothing doubles when they sway (they only move a pixel or three). Her tassel is cut out, because it hangs over her hair.
piece = lambda points, feather: cv2.GaussianBlur(polygon(points), (0, 0), feather).astype(np.float32) / 255
canopy = piece([(56, 86), (316, 74), (312, 112), (268, 158), (236, 214), (200, 262), (150, 300), (150, 350), (60, 350)], 6)
urns = np.maximum(piece([(72, 296), (128, 296), (130, 342), (72, 342)], 3), piece([(140, 296), (190, 296), (190, 342), (140, 342)], 3))
hydrangea = piece([(70, 468), (200, 462), (210, 740), (82, 748)], 6)
cloud = piece([(322, 88), (388, 88), (388, 126), (322, 126)], 4)
tassel = card.cut([(209, 376), (217, 376), (219, 388), (221, 404), (220, 413), (204, 413), (205, 404), (208, 388)], 2)
still = card.without([(tassel, yy > 375)])
card.frame = still.copy()
whole = card.src.copy()
whole[:H, :W] = np.where((grow(tassel, 11)[..., None] > 0) & (photo[..., None] > 0), still, whole[:H, :W])

save('illustration', whole[:H, :W], shape * 255, 90)
for name, mask in (('leaves', canopy), ('flowers', urns), ('hydrangea', hydrangea), ('cloud', cloud)):
    save(name, frame, mask * 255 * (photo / 255))
save('tassel', frame, soft(tassel) * shape)

# Sun on the stone, and a blush on the four cheeks.
light, blush = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((470, 170, 150, .8), (200, 220, 120, .45), (330, 90, 80, .5)):
    light = np.maximum(light, power * np.exp(-(np.hypot(xx - cx, yy - cy) / reach) ** 2 * 1.8))
for cx, cy, reach, power in ((262, 411, 22, 1), (334, 396, 20, .9), (338, 352, 17, .8), (410, 336, 18, .8)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.3) / reach) ** 2 * 1.5))
total = np.maximum(light + blush, 1e-4)[..., None]
save('glow', (light[..., None] * np.array([255, 232, 160]) + blush[..., None] * np.array([255, 90, 80])) / total, 120 * np.maximum(light, .8 * blush) * (photo / 255), 80)
card.blink([((267, 397), (22, 11), 12, 12), ((320, 379), (11, 12), 20, 8), ((342, 334), (12, 11), 15, 8), ((392, 320), (15, 12), -8, 10)])
card.frame = frame  # blink must find the eyes in the original

# The card: every word and the header rules go from the white sheet; its grain is carried over from an empty strip.
scene = whole.copy()
h, w = scene.shape[:2]
words = np.zeros((h, w), np.uint8)
cv2.rectangle(words, (628, 36), (1214, 688), 255, -1)
grey = scene.astype(np.float32).mean(2)
paper = cv2.GaussianBlur(cv2.morphologyEx(grey, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)), (0, 0), 8)
ink = grow(np.where((words > 0) & (grey < paper - 8), 255, 0).astype(np.uint8), 9)
known = ((ink == 0) & (words > 0)).astype(np.float32)
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
base = blur(scene.astype(np.float32) * known[..., None], 9) / np.maximum(blur(known, 9), 1e-3)[..., None]
strip = scene[700:752, 1000:1200].astype(np.float32)
grain = strip - blur(strip, 7)
tile = np.vstack([np.hstack([grain, grain[:, ::-1]]), np.hstack([grain[::-1], grain[::-1, ::-1]])])
tile = np.tile(tile, (h // tile.shape[0] + 1, w // tile.shape[1] + 1, 1))[:h, :w]
mix = (cv2.GaussianBlur(ink, (0, 0), 1).astype(np.float32) / 255)[..., None]
scene = np.clip(scene * (1 - mix) + (base + tile * .6) * mix, 0, 255).astype(np.uint8)
card.src = scene.copy()  # the album cover has no words either
Image.fromarray(scene).save(OUT / 'castle-scene.webp', quality=86, method=6)
card.finish((52, 100, 612, 640), prefix="")
