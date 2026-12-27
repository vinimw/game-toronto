"""Spec 0210: cut the High Park cherry blossom memory (memory 24) into its card and the layers that move over it.

    python3 tools/art/build_high_park_postcard.py path/to/24.png

The picture is the owner's postcard (1536 x 1024): the couple under a cherry tree in full bloom at High Park, he holds up a phone for a selfie, she looks up at him with a
flower clip and a tassel in her hair; a pond, green lawns and a path strewn with petals behind them, and the words on pink paper that fades into the picture at the left. The
painted name (top left) stays. Writes assets/memory-uploads/memories/cherry-blossoms-*.webp. Every layer is the whole card, 1536 x 1024:
  cherry-blossoms-scene         the whole card with no words (they are text in the game)
  cherry-blossoms-illustration  the same, with her tassel painted out of the still picture
  cherry-blossoms-petalsa       petals that drift down (normal blend), the first half
  cherry-blossoms-petalsb       more petals, out of step
  cherry-blossoms-dapple        the patches of sun on the path and the lawn, which breathe (screen blend)
  cherry-blossoms-water         the glints on the pond (screen blend)
  cherry-blossoms-blossoma      the brightest blossoms of the canopy, which glow (screen blend), half of them
  cherry-blossoms-blossomb      the other half, which twinkles out of step
  cherry-blossoms-tassel        the tassel of her hair clip
  cherry-blossoms-glow          a blush on two cheeks and a warm light on their faces (screen blend)
  cherry-blossoms-blink         four closed eyes: both of hers and both of his
The album cover (album/cherry-blossoms.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from PIL import Image
import postcard_layers as layers
from postcard_erase import blur, closed_eyes, diffuse_fill, grow, ink_mask, polygon as full_polygon

layers.use_frame((0, 0, 1536, 1024))
from postcard_layers import H, OUT, W, Postcard, polygon, soft, xx, yy

card = Postcard('cherry-blossoms', sys.argv[1])
(OUT / 'album').mkdir(parents=True, exist_ok=True)
gauss = lambda cx, cy, rx, ry=None: np.exp(-(((xx - cx) / rx) ** 2 + ((yy - cy) / (ry or rx)) ** 2))

# The card: the three paragraphs and the heart go from the pink paper, which is carried in from its own edge with a little grain. The painted name stays.
src = card.src.copy()
f = src.astype(np.float32)
luma = f.mean(2)
words = full_polygon(src.shape, [(560, 262), (662, 262), (662, 940), (560, 940)])  # where the paper fades into the picture: only the strokes go
closing = cv2.morphologyEx(luma, cv2.MORPH_CLOSE, np.ones((11, 11), np.float32))
ink = ((closing - luma) > 4) | ((f[..., 0] - f[..., 2] > 70) & (f[..., 1] < 110))  # the thin crimson strokes of the letters and the red heart
hole = ink_mask(src, words, ink, margin=12, merge=30)
hole |= full_polygon(src.shape, [(66, 262), (566, 262), (566, 935), (66, 935)])  # on the paper itself the whole block goes
scene = diffuse_fill(src, hole, (luma > 170) & (f[..., 0] - f[..., 1] > 28), 24, grain=(1.6, 1.1), tint=(1.0, .72, .8))
Image.fromarray(scene).save(OUT / 'cherry-blossoms-scene.webp', quality=88, method=6)
card.src = scene.copy()  # the album cover has no words either
frame = scene
card.frame = scene.copy()
r, g, b = (frame[..., i].astype(np.int32) for i in range(3))
luma = frame.astype(np.float32).mean(2)
tophat = luma - cv2.morphologyEx(luma, cv2.MORPH_OPEN, np.ones((9, 9), np.float32))

# Her tassel hangs over her dark hair: it is cut out and painted out of the still picture.
tassel_zone = polygon([(958, 236), (990, 236), (990, 276), (958, 276)])
tassel = np.where((tassel_zone > 0) & (luma > 150) & (r - b > 18), 255, 0).astype(np.uint8)
tassel = cv2.morphologyEx(tassel, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
still = card.without([(tassel, yy > 236)])
illustration = np.where(grow(tassel, 11)[..., None] > 0, still, frame)
Image.fromarray(illustration).save(OUT / 'cherry-blossoms-illustration.webp', quality=90, method=6)
card.frame = illustration.copy()
card.save('tassel', frame, soft(tassel))

# Petals: soft little ellipses of several sizes over the whole card (the paper lost its own with the words), in two halves that drift out of step.
rng = np.random.default_rng(24)
for name in 'ab':
    layer = np.zeros((H, W, 4), np.float32)
    canvas = np.zeros((H, W), np.float32)
    colour = np.zeros((H, W, 3), np.float32)
    for _ in range(95):
        x, y = rng.uniform(10, W - 10), rng.uniform(10, H - 10)
        if 880 < x < 1290 and 90 < y < 980:
            continue  # the couple keeps the painted petals of their own
        size = rng.choice([5, 7, 9, 12], p=[.35, .35, .2, .1])
        tone = np.array([255, rng.uniform(205, 232), rng.uniform(214, 238)], np.float32)
        patch = np.zeros((H, W), np.uint8)
        cv2.ellipse(patch, (int(x), int(y)), (int(size), int(size * .55)), float(rng.uniform(0, 180)), 0, 360, 255, -1, cv2.LINE_AA)
        patch = blur(patch, 1.1).astype(np.float32) / 255
        colour = np.where(patch[..., None] > canvas[..., None], tone, colour)
        canvas = np.maximum(canvas, patch)
    card.save('petals' + name, colour, 235 * canvas, 85)

# The patches of sun on the path and the lawn.
ground = polygon([(660, 560), (1536, 560), (1536, 1024), (560, 1024)])
sun = np.where((ground > 0) & (tophat > 8) & (luma > 175) & (r - b > 10) & (g > 150), 255, 0).astype(np.uint8)
card.save('dapple', np.array([255, 238, 190]), 200 * np.clip(blur(sun, 3).astype(np.float32) / 255 * .8 + blur(sun, 20).astype(np.float32) / 255 * 1.3, 0, 1), 85)

# The glints on the pond.
pond = polygon([(600, 468), (900, 468), (900, 570), (600, 570)])
glints = np.where((pond > 0) & (luma > 205) & (tophat > 14), 255, 0).astype(np.uint8)
card.save('water', np.array([255, 250, 236]), 235 * np.clip(blur(glints, 2.4).astype(np.float32) / 255 * 1.1 + blur(glints, 9).astype(np.float32) / 255 * .8, 0, 1), 85)

# The brightest blossoms of the canopy, in two halves that glow out of step.
canopy = polygon([(300, 0), (1536, 0), (1536, 330), (880, 330), (300, 140)])
mask = np.where((canopy > 0) & (tophat > 20) & (luma > 205) & (r > 235), 255, 0).astype(np.uint8)
count, _, stats, centres = cv2.connectedComponentsWithStats(mask)
found = sorted([(centres[i][0], centres[i][1], stats[i, cv2.CC_STAT_AREA]) for i in range(1, count) if 4 <= stats[i, cv2.CC_STAT_AREA] <= 900], key=lambda s: -s[2])[:120]
blossoms = [np.zeros((H, W), np.float32) for _ in range(2)]
for i, (x, y, area) in enumerate(found):
    blossoms[i % 2] = np.maximum(blossoms[i % 2], gauss(x, y, 4.5 + area ** .5 * .55))
print('blossoms found:', len(found))
for name, part in zip('ab', blossoms):
    card.save('blossom' + name, np.array([255, 236, 240]), 225 * part, 85)

# A blush on two cheeks and a warm light on their faces, as the sun through the blossoms catches them.
blush = np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((1030, 248, 28, 1), (1098, 205, 30, .8)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.25) / reach) ** 2 * 1.5))
lit_faces = .6 * np.maximum(gauss(1038, 232, 56, 70), gauss(1085, 188, 62, 76))
card.save('glow', (blush[..., None] * np.array([255, 110, 110]) + lit_faces[..., None] * np.array([255, 208, 150])) / np.maximum(blush + lit_faces, 1e-4)[..., None],
          130 * np.maximum(blush * .85, lit_faces * .55), 80)

# Four closed eyes: both of hers, then both of his.
closed_eyes(card, [((1019, 231), (14, 10), 16, 9), ((1051, 225), (10, 9), 8, 8), ((1064, 188), (11, 9), 24, 9), ((1097, 169), (11, 9), -14, 9)], layers)
card.frame = illustration
card.finish((0, 0, 1536, 1024), prefix='')
