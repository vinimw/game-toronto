"""Spec 0186: cut the Riverdale Park memory (memory 16) into its card and the layers that move over the picture.

    python3 tools/art/build_riverdale_postcard.py path/to/16.png

The picture is the owner's postcard (1536 x 1024): the painted sky with the name of the park over the Toronto skyline, the couple sitting on the hill with the park and the
running track below them, and under it a sheet of paper with the words in three columns, a small drawing of the two of them from behind and the signature.
Writes assets/memory-uploads/memories/riverdale-*.webp. The first is the whole card; the others are its top part, 1536 x 688:
  riverdale-scene         the whole card with no words (they are text in the game); the three vertical rules, the drawing and the signature stay
  riverdale-illustration  the picture with her tassel painted out
  riverdale-clouds        the glow of the clouds, which slowly breathes (screen blend)
  riverdale-lightsa       half of the lit windows of the towers (screen blend)
  riverdale-lightsb       the other half, which twinkles out of step
  riverdale-grassl        the grass on the left of the hill, which sways
  riverdale-grassr        the grass on the right of the hill
  riverdale-tassel        the tassel of her hair clip
  riverdale-glow          a blush on four cheeks and the last of the sun on their faces (screen blend)
  riverdale-blink         four closed eyes: both of hers and both of his
The album cover (album/riverdale.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from PIL import Image
import postcard_layers as layers

layers.use_frame((0, 0, 1536, 688))
from postcard_layers import H, OUT, W, Postcard, polygon, soft, xx, yy

card = Postcard('riverdale', sys.argv[1])
(OUT / 'album').mkdir(parents=True, exist_ok=True)
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
grow = lambda mask, size: cv2.dilate(mask, np.ones((size, size), np.uint8))
gauss = lambda cx, cy, rx, ry=None: np.exp(-(((xx - cx) / rx) ** 2 + ((yy - cy) / (ry or rx)) ** 2))

# The card: the three columns of words go from the paper, and the paper is rebuilt there with its grain. The three rules between them, the drawing and the signature stay.
src = card.src.copy()
h, w = src.shape[:2]
f = src.astype(np.float32)
luma = f.mean(2)
COLUMNS = [(56, 706, 514, 916), (542, 706, 1016, 874), (1042, 706, 1504, 874)]
words = np.zeros((h, w), np.uint8)
for x0, y0, x1, y1 in COLUMNS:
    words[y0:y1, x0:x1] = 255
ink = np.where((words > 0) & ((luma < 205) | (f[..., 0] - f[..., 2] > 70)), 255, 0).astype(np.uint8)
ink = cv2.morphologyEx(ink, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
hole = grow(ink, 9)
painted = cv2.inpaint(src, hole, 7, cv2.INPAINT_TELEA)
rng = np.random.default_rng(16)
grain = cv2.GaussianBlur(rng.standard_normal((h, w)).astype(np.float32), (0, 0), 1.1)
grain = grain / grain.std() * 2.6 + cv2.GaussianBlur(rng.standard_normal((h, w)).astype(np.float32), (0, 0), 9) * 9
paper = np.clip(cv2.GaussianBlur(painted, (0, 0), 3).astype(np.float32) + grain[..., None] * np.array([1, 1, .9], np.float32), 0, 255)
mix = blur(hole.astype(np.float32) / 255, 2.2)[..., None]
scene = np.clip(f * (1 - mix) + paper * mix, 0, 255).astype(np.uint8)
Image.fromarray(scene).save(OUT / 'riverdale-scene.webp', quality=88, method=6)
card.src = scene.copy()  # the album cover has no words either
illustration = scene[:H].copy()

# Her tassel hangs over her dark hair: cut out, and painted out of the still picture.
tassel_zone = polygon([(634, 290), (664, 290), (664, 330), (634, 330)])
tassel = np.where((tassel_zone > 0) & (illustration.astype(np.float32).mean(2) > 120), 255, 0).astype(np.uint8)
tassel = cv2.morphologyEx(tassel, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
card.frame = illustration.copy()
with_tassel = illustration.copy()
still = card.without([(tassel, yy > 291)])
illustration = np.where(grow(tassel, 9)[..., None] > 0, still, illustration)
Image.fromarray(illustration).save(OUT / 'riverdale-illustration.webp', quality=90, method=6)
frame = illustration
card.frame = illustration.copy()
r, g, b = (frame[..., i].astype(np.int32) for i in range(3))
fl = frame.astype(np.float32)
lum = fl.mean(2)
tophat = lum - cv2.morphologyEx(lum, cv2.MORPH_OPEN, np.ones((9, 9), np.float32))

def spots(zone, threshold, floor, limit, small=2, big=90):
    """The bright small spots of the picture inside `zone`, as (x, y, area), the most prominent first, at most `limit`."""
    mask = np.where((zone > 0) & (tophat > threshold) & (lum > floor), 255, 0).astype(np.uint8)
    count, _, stats, centres = cv2.connectedComponentsWithStats(mask)
    found = [(centres[i][0], centres[i][1], stats[i, cv2.CC_STAT_AREA]) for i in range(1, count) if small <= stats[i, cv2.CC_STAT_AREA] <= big]
    found.sort(key=lambda s: -s[2])
    return found[:limit]

# The glow of the clouds: the warm part of the sky, which slowly breathes.
sky = np.zeros((H, W), np.float32)
sky[:300] = 1
warm = np.clip((fl[..., 0] - fl[..., 2]) / 130, 0, 1) * np.clip((lum - 120) / 80, 0, 1)
card.save('clouds', np.array([255, 190, 130]), 170 * blur(warm * sky, 6))

# The lit windows of the towers, in two halves that twinkle out of step.
towers = polygon([(30, 235), (1536, 235), (1536, 345), (30, 345)])
towers[:, 440:1100] = np.where(yy[:, 440:1100] > 330, towers[:, 440:1100], 0)
windows = [np.zeros((H, W), np.float32) for _ in range(2)]
found = spots(towers, 38, 170, 260)
for i, (x, y, area) in enumerate(found):
    windows[i % 2] = np.maximum(windows[i % 2], gauss(x, y, 1.7 + area ** .5 * .5))
print('tower windows found:', len(found))
for name, part in zip('ab', windows):
    card.save('lights' + name, np.array([255, 226, 150]), 245 * part)

# The tall grass on both sides of the hill sways a little; its upper edge fades out, so nothing shows where it begins. The couple is not in these.
for name, (x0, x1) in (('grassl', (0, 438)), ('grassr', (1082, 1536))):
    zone = np.zeros((H, W), np.float32)
    zone[:, x0:x1] = 1
    fade = np.clip((yy - 560) / 70, 0, 1)
    greens = np.clip((fl[..., 1] - fl[..., 2]) / 40, 0, 1)
    card.save(name, frame, 255 * blur(zone * fade * greens, 1.2))

card.save('tassel', with_tassel, soft(tassel))

# A blush on four cheeks and the last of the sun on their faces.
blush = np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((698, 326, 26, 1), (747, 328, 13, .45), (773, 298, 24, .9), (836, 284, 24, .7)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.25) / reach) ** 2 * 1.5))
lit_faces = .6 * np.maximum(gauss(715, 318, 70, 70), gauss(808, 272, 85, 75))
card.save('glow', (blush[..., None] * np.array([255, 96, 84]) + lit_faces[..., None] * np.array([255, 190, 120])) / np.maximum(blush + lit_faces, 1e-4)[..., None],
          130 * np.maximum(blush * .85, lit_faces * .5), 80)

# Four closed eyes: both of hers, then both of his.
card.blink([((705, 301), (21, 12), -10, 9), ((743, 311), (9, 14), 8, 5), ((802, 263), (23, 13), 15, 9), ((769, 278), (16, 11), 25, 8)])
card.frame = frame
card.finish((260, 0, 1180, 657), prefix='')
