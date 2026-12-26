"""Spec 0155: cut the library memory (memory 11) into its card and the layers that move over the couple.

    python3 tools/art/build_library_postcard.py path/to/11.jpeg

The picture is the owner's postcard (1248 x 832): the couple at a library table on the left, fading into a sheet of paper that holds the words on the right.
Writes assets/memory-uploads/memories/library-*.webp. The first is the whole card; the others are its left side, 640 x 832:
  library-scene         the whole card with no words (they are text in the game); the stamp, the leaves and the small print stay
  library-illustration  the left side of the card, with her tassel painted out
  library-fernl         the potted plant between the shelves, which sways
  library-fernr         the plant on the window sill, which sways
  library-tassel        the tassel of her hair flower
  library-writing       her hand and the stylus, which write
  library-taphand       his hand on the table, which taps
  library-cupsteam      steam from the coffee cup on the left
  library-dust          specks of dust drifting in the window light
  library-screen        the glow of the tablet (screen blend)
  library-lamplight     the light of the two lamps, which flickers now and then (screen blend)
  library-glow          the sun through the windows and a blush on the cheeks (screen blend)
  library-blink         four closed eyes, shown for a moment every few seconds
The album cover (album/library.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from PIL import Image
import postcard_layers as layers

layers.use_frame((0, 0, 640, 832))
from postcard_layers import H, OUT, W, Postcard, polygon, smooth, soft, wisp, xx, yy

card = Postcard('library', sys.argv[1])
frame, save = card.frame, card.save
(OUT / 'album').mkdir(parents=True, exist_ok=True)
grow = lambda mask, size: cv2.dilate(mask, np.ones((size, size), np.uint8))
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)

# What moves. Plants, hands and the tablet are soft-edged pieces of the picture, opaque inside, so the still picture under them stays as it is and
# nothing doubles when they move a pixel or three. Her tassel hangs over her hair, so it is cut out and painted out of the still picture.
piece = lambda points, feather: blur(polygon(points), feather).astype(np.float32) / 255
fernl = piece([(122, 300), (140, 281), (158, 285), (173, 302), (173, 356), (126, 356)], 4)
fernr = piece([(498, 350), (528, 344), (548, 364), (548, 402), (506, 405)], 3)
writing = piece([(248, 598), (258, 598), (282, 628), (300, 636), (318, 650), (324, 664), (331, 678), (320, 679), (300, 680), (285, 682), (262, 682), (240, 674), (232, 652), (240, 634), (262, 628), (250, 610)], 3)
taphand = piece([(338, 650), (345, 636), (372, 612), (400, 606), (440, 612), (452, 625), (446, 648), (420, 667), (385, 668), (355, 661)], 3)
# The tassel is pale on black hair, so a brightness threshold inside a loose outline finds it.
with_tassel = card.frame.copy()
tassel_zone = polygon([(178, 386), (203, 386), (210, 400), (212, 434), (176, 436), (176, 400)])
tassel = np.where((tassel_zone > 0) & (card.frame.astype(np.float32).mean(2) > 88), 255, 0).astype(np.uint8)
tassel = cv2.morphologyEx(tassel, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
still = card.without([(tassel, yy > 385)])
card.frame = still.copy()
whole = card.src.copy()
whole[:H, :W] = np.where(grow(tassel, 11)[..., None] > 0, still, whole[:H, :W])

# The card: every word goes from the paper; its grain and its soft fade are carried over from the paper around them.
scene = whole.copy()
h, w = scene.shape[:2]
words = np.zeros((h, w), np.uint8)
# The words are indented paragraph by paragraph, to keep clear of the laptop and the table that run out over the paper.
for x0, y0, x1, y1 in ((528, 86, 1002, 218), (684, 208, 848, 258), (612, 268, 1163, 404), (684, 410, 1163, 548), (752, 556, 1163, 702), (752, 702, 1100, 742)):
    cv2.rectangle(words, (x0, y0), (x1, y1), 255, -1)
grey = scene.astype(np.float32).mean(2)
dark = (grey < 165) | ((scene[..., 0].astype(int) - scene[..., 2].astype(int) > 55) & (grey < 205))  # ink, the red heart and the maple leaf of the header
ink = grow(np.where((words > 0) & dark, 255, 0).astype(np.uint8), 7)
known = ((ink == 0) & (words > 0)).astype(np.float32)
base_all = scene.astype(np.float32)
base = blur(base_all * known[..., None], 12) / np.maximum(blur(known, 12), 1e-3)[..., None]
strip = scene[748:772, 800:1000].astype(np.float32)
grain = strip - blur(strip, 7)
tile = np.tile(np.vstack([np.hstack([grain, grain[:, ::-1]]), np.hstack([grain[::-1], grain[::-1, ::-1]])]), (h // 48 + 1, w // 400 + 1, 1))[:h, :w]
mix = (blur(ink, 1).astype(np.float32) / 255)[..., None]
scene = np.clip(scene * (1 - mix) + (base + tile * .4) * mix, 0, 255).astype(np.uint8)
card.src = scene.copy()  # the album cover has no words either
Image.fromarray(scene).save(OUT / 'library-scene.webp', quality=86, method=6)
illustration = scene[:H, :W].copy()
card.frame = illustration.copy()
Image.fromarray(illustration).save(OUT / 'library-illustration.webp', quality=90, method=6)
frame = illustration  # the pieces are cut from the picture without words

for name, mask in (('fernl', fernl), ('fernr', fernr), ('writing', writing), ('taphand', taphand)):
    save(name, frame, mask * 255)
save('tassel', with_tassel, soft(tassel))

# Steam from the cup: two thin threads over the dark shelves behind it, pale and soft.
steam = np.maximum(wisp(37, 632, 548, 0.4, sway=3, width=3.2), .8 * wisp(43, 632, 562, 2.6, sway=3, width=2.6))
save('cupsteam', np.array([244, 236, 222]), 175 * steam)

# Dust in the window light: tiny soft specks spread over the windows, brighter near the middle of the sun.
rng = np.random.default_rng(11)
dust = np.zeros((H, W), np.float32)
for _ in range(95):
    cx, cy = rng.uniform(250, 590), rng.uniform(20, 340)
    reach = rng.uniform(1.1, 2.6)
    power = rng.uniform(.5, 1) * (0.5 + 0.5 * np.exp(-(np.hypot(cx - 505, cy - 160) / 190) ** 2))
    dust = np.maximum(dust, power * np.exp(-(np.hypot(xx - cx, yy - cy) / reach) ** 2))
save('dust', np.array([255, 244, 210]), 255 * dust)

# The glow of the tablet.
screen = piece([(244, 676), (340, 661), (415, 686), (300, 706)], 7) * (1 - writing)
save('screen', np.array([188, 226, 255]), 150 * screen, 85)

# Light of the two lamps.
lamp = np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((55, 372, 95, 1), (135, 366, 52, .7), (55, 600, 120, .22)):
    lamp = np.maximum(lamp, power * np.exp(-(np.hypot((xx - cx) * .9, yy - cy) / reach) ** 2 * 1.6))
save('lamplight', np.array([255, 214, 140]), 190 * lamp * (1 - writing), 85)

# Sun through the windows, and a blush on four cheeks.
light, blush = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((505, 150, 150, .85), (305, 130, 90, .5), (350, 420, 110, .3)):
    light = np.maximum(light, power * np.exp(-(np.hypot(xx - cx, yy - cy) / reach) ** 2 * 1.6))
for cx, cy, reach, power in ((240, 443, 24, 1), (336, 440, 20, .8), (352, 386, 20, .7), (438, 371, 18, .7)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.25) / reach) ** 2 * 1.5))
total = np.maximum(light + blush, 1e-4)[..., None]
save('glow', (light[..., None] * np.array([255, 236, 170]) + blush[..., None] * np.array([255, 96, 84])) / total, 120 * np.maximum(light, .85 * blush), 80)

# Four closed eyes: hers, then his.
card.blink([((265, 421), (24, 14), 10, 8), ((322, 401), (13, 19), 8, 8), ((360, 362), (16, 13), 12, 10), ((416, 349), (17, 13), -8, 10)])
card.frame = frame
card.finish((0, 232, 640, 689), prefix='')
