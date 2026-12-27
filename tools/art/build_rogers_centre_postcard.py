"""Spec 0193: cut the Rogers Centre memory (memory 21) into its card and the layers that move over the couple.

    python3 tools/art/build_rogers_centre_postcard.py path/to/21.png

The picture is the owner's postcard (1536 x 1024): the couple in the stands of the Rogers Centre at dusk (her flower hair clip with a tassel, his fist in the air), the CN Tower
over the roof opening, the pitch and the crowd behind them, a blue pennant with the painted name and LET'S GO, BLUE JAYS! on top, and on the right a panel of navy leather cut
by a red baseball seam that holds the words and the signature.
Writes assets/memory-uploads/memories/rogers-centre-*.webp. Every layer is the whole card, 1536 x 1024:
  rogers-centre-scene         the whole card with no words (they are text in the game); the pennant, the bats and the signature stay
  rogers-centre-illustration  the same, with her tassel painted out of the still picture
  rogers-centre-lights        the floodlights of the roof, which breathe (screen blend)
  rogers-centre-tower         the lights of the CN Tower and of the towers beside it (screen blend)
  rogers-centre-pennant       the white letters of the pennant, which shine (screen blend)
  rogers-centre-flasha        half of the camera flashes in the stands (screen blend)
  rogers-centre-flashb        the other half, which flash out of step
  rogers-centre-stitch        the red baseball seam, which glows (screen blend)
  rogers-centre-tassel        the tassel of her hair clip
  rogers-centre-glow          a blush on four cheeks and a warm light on their faces (screen blend)
  rogers-centre-blink         three closed eyes: her near eye and both of his
The album cover (album/rogers-centre.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from PIL import Image
import postcard_layers as layers

layers.use_frame((0, 0, 1536, 1024))
from postcard_layers import H, OUT, W, Postcard, polygon, soft, xx, yy
from postcard_erase import blur, closed_eyes, diffuse_fill, grow, polygon as full_polygon

card = Postcard('rogers-centre', sys.argv[1])
(OUT / 'album').mkdir(parents=True, exist_ok=True)
gauss = lambda cx, cy, rx, ry=None: np.exp(-(((xx - cx) / rx) ** 2 + ((yy - cy) / (ry or rx)) ** 2))

# The card: the words lie on a flat navy panel, so the whole block is rebuilt from the panel's own edge with a little grain (the words have a soft shadow that a mask of the
# letters would leave behind). The seam is left alone: the block stops a few pixels short of the right edge of the stitches. The pennant, the bats and ball over the words and
# the signature stay.
src = card.src.copy()
f = src.astype(np.float32)
dist = np.linalg.norm(f - np.array([1, 26, 80], np.float32), axis=2)
SEAM_Y = [443, 483, 523, 563, 603, 643, 683, 723, 763, 803, 843, 883]
SEAM_X = [1093, 995, 958, 889, 850, 823, 795, 789, 771, 751, 727, 699]  # right edge of the red stitches at each height
seam_edge = lambda y, off: (int(np.interp(y, SEAM_Y, SEAM_X)) + off, y)
words = full_polygon(src.shape, [(1530, 440)] + [seam_edge(y, 3) for y in range(440, 880, 10)] + [(1530, 878)])
panel = full_polygon(src.shape, [(1536, 400)] + [seam_edge(y, 10) for y in range(400, 960, 10)] + [(1536, 960)])
scene = diffuse_fill(src, words, (dist < 10) & (panel > 0), 21, grain=(1.2, .8), ring_size=45)
Image.fromarray(scene).save(OUT / 'rogers-centre-scene.webp', quality=88, method=6)
card.src = scene.copy()  # the album cover has no words either
card.frame = scene.copy()
frame = scene
r, g, b = (frame[..., i].astype(np.int32) for i in range(3))
luma = frame.astype(np.float32).mean(2)
tophat = luma - cv2.morphologyEx(luma, cv2.MORPH_OPEN, np.ones((9, 9), np.float32))

# Her tassel hangs over her dark hair under the flower: it is cut out and painted out of the still picture.
tassel_zone = polygon([(232, 350), (270, 350), (270, 410), (232, 410)])
tassel = np.where((tassel_zone > 0) & (luma > 120), 255, 0).astype(np.uint8)
tassel = cv2.morphologyEx(tassel, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
still = card.without([(tassel, yy > 350)])
illustration = np.where(grow(tassel, 11)[..., None] > 0, still, frame)
Image.fromarray(illustration).save(OUT / 'rogers-centre-illustration.webp', quality=90, method=6)
card.frame = illustration.copy()
card.save('tassel', frame, soft(tassel))

# The floodlights along the roof: the brightest points of the top band, with a halo.
band = polygon([(0, 10), (560, 10), (560, 190), (0, 190)]) | polygon([(1380, 110), (1536, 110), (1536, 200), (1380, 200)])
lit = np.where((band > 0) & (luma > 232), 255, 0).astype(np.uint8)
halo = np.clip(blur(lit, 2).astype(np.float32) / 255 * 1.0 + blur(lit, 9).astype(np.float32) / 255 * 1.4, 0, 1)
card.save('lights', np.array([255, 244, 214]), 215 * halo, 85)

# The CN Tower and the towers beside it: their lit windows and the beacon.
towers = polygon([(360, 120), (760, 120), (760, 215), (360, 215)]) | polygon([(640, 10), (730, 10), (730, 130), (640, 130)])
lit = np.where((towers > 0) & (luma > 170) & (tophat > 18), 255, 0).astype(np.uint8)
glow = np.clip(blur(lit, 1.6).astype(np.float32) / 255 * 1.1 + blur(lit, 7).astype(np.float32) / 255 * 1.2, 0, 1)
card.save('tower', np.array([255, 232, 190]), 200 * glow, 85)

# The white letters of the pennant, which shine like the stitching of felt.
pennant = polygon([(720, 205), (868, 40), (1520, 6), (1500, 100), (1250, 246), (1190, 244)])
letters = np.where((pennant > 0) & (luma > 205), 255, 0).astype(np.uint8)
shine = np.clip(blur(letters, 1.2).astype(np.float32) / 255 * 1.0 + blur(letters, 6).astype(np.float32) / 255 * .8, 0, 1)
card.save('pennant', np.array([255, 250, 232]), 200 * shine, 85)

# The camera flashes in the crowd: the little bright specks of the stands, two halves that flash out of step.
stands = polygon([(0, 140), (330, 140), (330, 236), (0, 236)]) | polygon([(730, 252), (1300, 252), (1300, 336), (730, 336)]) | polygon([(430, 150), (600, 150), (600, 200), (430, 200)])
mask = np.where((stands > 0) & (tophat > 20) & (luma > 105) & (luma < 235), 255, 0).astype(np.uint8)
count, _, stats, centres = cv2.connectedComponentsWithStats(mask)
found = sorted([(centres[i][0], centres[i][1], stats[i, cv2.CC_STAT_AREA]) for i in range(1, count) if 2 <= stats[i, cv2.CC_STAT_AREA] <= 120], key=lambda s: -s[2])[:90]
flashes = [np.zeros((H, W), np.float32) for _ in range(2)]
for i, (x, y, area) in enumerate(found):
    size = 2.4 + area ** .5 * .35
    flashes[i % 2] = np.maximum(flashes[i % 2], np.maximum(gauss(x, y, size), .7 * np.maximum(gauss(x, y, size * 3, 1.1), gauss(x, y, 1.1, size * 3))))
print('flashes found:', len(found))
for name, part in zip('ab', flashes):
    card.save('flash' + name, np.array([255, 250, 236]), 235 * part, 85)

# The red baseball seam: the stitches (the largest red thing on the card, joined by its thread), which glow a little.
red = ((r > 150) & (g < 95) & (b < 105) & (r - g > 80)).astype(np.uint8) * 255
count, labels, stats, _ = cv2.connectedComponentsWithStats(cv2.dilate(red, np.ones((9, 9), np.uint8)))
biggest = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
seam = np.where((labels == biggest) & (red > 0), 255, 0).astype(np.uint8)
card.save('stitch', np.array([255, 96, 84]), 230 * np.clip(blur(seam, 1.0).astype(np.float32) / 255 * 1.1 + blur(seam, 5).astype(np.float32) / 255 * .9, 0, 1), 85)

# A blush on four cheeks and a warm light on their faces.
blush = np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((330, 384, 34, 1), (395, 382, 12, .4), (470, 342, 30, .8), (425, 350, 14, .4)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.25) / reach) ** 2 * 1.5))
lit_faces = .6 * np.maximum(gauss(340, 380, 90, 95), gauss(470, 330, 100, 100))
card.save('glow', (blush[..., None] * np.array([255, 100, 84]) + lit_faces[..., None] * np.array([255, 190, 120])) / np.maximum(blush + lit_faces, 1e-4)[..., None],
          130 * np.maximum(blush * .85, lit_faces * .55), 80)

# Three closed eyes: her near eye (her far one is a sliver against the nose and the hair, and stays as it is), then both of his.
closed_eyes(card, [((350, 354), (21, 13), 12, 10), ((478, 304), (22, 14), 8, 10), ((430, 333), (16, 12), 20, 8)], layers)
card.frame = illustration
card.finish((0, 120, 880, 748), prefix='')
