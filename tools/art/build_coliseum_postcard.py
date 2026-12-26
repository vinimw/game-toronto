"""Spec 0175: cut the Coca-Cola Coliseum memory (memory 14) into its card and the layers that move over the couple.

    python3 tools/art/build_coliseum_postcard.py path/to/14.png

The picture is the owner's postcard (1536 x 1024): a sheet of rink ice with the words on the left, and on the right the couple in the stands at a Marlies game, her flower hair clip with a tassel, the rink and the crowd behind them.
Writes assets/memory-uploads/memories/coliseum-*.webp. The first is the whole card; the others are its right side, 788 x 1024:
  coliseum-scene         the whole card with no words (they are text in the game); the banner, the rink marks, the hot pot and washroom icons and the signature stay
  coliseum-illustration  the right side of the card, with her tassel and the steam of the hot pot painted out
  coliseum-board         the jumbotron and the small board beside it, which pulse (screen blend)
  coliseum-ribbon        the blue ad ribbon along the stands, which breathes (screen blend)
  coliseum-lamps         the arena lights, which twinkle (screen blend)
  coliseum-rink          the players on the ice, who drift a few pixels
  coliseum-fan           the raised fist of the fan behind them, which pumps
  coliseum-sparka        half of the frost glitter on the ice (screen blend)
  coliseum-sparkb        the other half, which twinkles out of step
  coliseum-steam         the steam of the hot pot, which rises
  coliseum-flecksa       half of the flecks of light on his jacket and scarf (screen blend)
  coliseum-flecksb       the other half
  coliseum-tassel        the tassel of her hair clip
  coliseum-glow          a blush on four cheeks and a warm light on their faces (screen blend)
  coliseum-blink         four closed eyes: both of hers and both of his
The album cover (album/coliseum.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from PIL import Image
import postcard_layers as layers

layers.use_frame((748, 0, 1536, 1024))
from postcard_layers import H, OUT, W, Postcard, polygon, smooth, soft, xx, yy

card = Postcard('coliseum', sys.argv[1])
(OUT / 'album').mkdir(parents=True, exist_ok=True)
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
grow = lambda mask, size: cv2.dilate(mask, np.ones((size, size), np.uint8))
gauss = lambda cx, cy, rx, ry=None: np.exp(-(((xx - cx) / rx) ** 2 + ((yy - cy) / (ry or rx)) ** 2))
SIDE = 748  # where the right side of the card starts

# The card: every word goes from the sheet of ice, and the sheet is rebuilt there with its mottling and its scratches. The banner (the name of the arena is a proper
# name in English), the face-off marks, the icons and the signature stay.
src = card.src.copy()
h, w = src.shape[:2]
f = src.astype(np.float32)
luma = f.mean(2)
full = lambda points: cv2.fillPoly(np.zeros((h, w), np.uint8), [np.array(points, np.int32)], 255)
text = full([(34, 318), (662, 318), (716, 396), (732, 440), (712, 580), (732, 630), (776, 690), (800, 700), (800, 822), (34, 822)])
# The red script line under the paragraphs, and the heart: the swoosh below it stays and underlines the words in the game.
SWOOSH = [(40, 1040), (185, 992), (250, 972), (300, 955), (400, 928), (500, 915), (600, 909), (735, 910), (800, 910)]
swoosh = lambda x: float(np.interp(x, [p[0] for p in SWOOSH], [p[1] for p in SWOOSH]))
closing = full([(34, 822), (800, 822), (800, 904)] + [(x, min(950, swoosh(x) - 9) if x < 690 or x > 790 else 902) for x in range(790, 30, -10)])
hole = cv2.bitwise_or(text, closing)
ring = ((grow(hole, 41) > 0) & (hole == 0)).astype(np.float32) * ((luma > 185) & (f[..., 0] - f[..., 1] < 40)).astype(np.float32)
base, filled = np.zeros_like(f), np.zeros((h, w), np.float32)
for sigma in (14, 30, 60, 120, 240, 480):  # the ice colour is carried in from the edge, at several scales
    weight = blur(ring, sigma)
    estimate = blur(f * ring[..., None], sigma) / np.maximum(weight, 1e-4)[..., None]
    take = ((weight > .004) & (filled == 0)).astype(np.float32)
    base += estimate * take[..., None]
    filled += take
rng = np.random.default_rng(14)
def mottle(sigma, amount):
    n = blur(rng.standard_normal((h, w)).astype(np.float32), sigma)
    return n / n.std() * amount
scratches = np.zeros((h, w), np.float32)
for _ in range(2600):
    x, y, length, angle = rng.uniform(20, 820), rng.uniform(300, 960), rng.uniform(14, 90), rng.uniform(0, np.pi)
    cv2.line(scratches, (int(x), int(y)), (int(x + np.cos(angle) * length), int(y + np.sin(angle) * length)), float(rng.uniform(.25, .9)), 1, cv2.LINE_AA)
ice = base + (mottle(18, 3.2) + mottle(6, 2.2))[..., None] * np.array([1, 1, .8]) + blur(scratches, .7)[..., None] * np.array([26, 28, 30])
mix = blur(hole.astype(np.float32) / 255, 7)[..., None]
scene = np.clip(f * (1 - mix) + ice * mix, 0, 255).astype(np.uint8)

# The steam of the hot pot is painted out of the card too: it is its own moving layer.
steam_zone = np.zeros((h, w), np.uint8)
steam_zone[815:883, SIDE + 112:SIDE + 183] = 255
steam_ink = np.where((steam_zone > 0) & (scene.astype(np.float32).mean(2) < 175), 255, 0).astype(np.uint8)
steam_ink = cv2.morphologyEx(steam_ink, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
painted = cv2.inpaint(scene, grow(steam_ink, 9), 6, cv2.INPAINT_TELEA)
scene = np.where(blur(grow(steam_ink, 9), 1.4)[..., None] > 0, cv2.GaussianBlur(painted, (0, 0), 1.2), scene)
Image.fromarray(scene).save(OUT / 'coliseum-scene.webp', quality=86, method=6)
card.src = scene.copy()  # the album cover has no words either
illustration = scene[:, SIDE:].copy()
steam_ink = steam_ink[:, SIDE:]

# Her tassel hangs over her dark hair, so it is cut out and painted out of the still picture.
tassel_zone = polygon([(203, 331), (238, 331), (238, 384), (203, 384)])
tassel = np.where((tassel_zone > 0) & (illustration.astype(np.float32).mean(2) > 105), 255, 0).astype(np.uint8)
tassel = cv2.morphologyEx(tassel, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
card.frame = illustration.copy()
with_tassel = illustration.copy()
still = card.without([(tassel, yy > 331)])
illustration = np.where(grow(tassel, 11)[..., None] > 0, still, illustration)
Image.fromarray(illustration).save(OUT / 'coliseum-illustration.webp', quality=90, method=6)
frame = illustration
card.frame = illustration.copy()
r, g, b = (frame[..., i].astype(np.int32) for i in range(3))
luma = frame.astype(np.float32).mean(2)
tophat = luma - cv2.morphologyEx(luma, cv2.MORPH_OPEN, np.ones((9, 9), np.float32))

def spots(zone, threshold, floor, limit, seed):
    """The bright small spots of the picture inside `zone`, as (x, y, strength), most prominent first, at most `limit`."""
    mask = np.where((zone > 0) & (tophat > threshold) & (luma > floor), 255, 0).astype(np.uint8)
    count, _, stats, centres = cv2.connectedComponentsWithStats(mask)
    found = [(centres[i][0], centres[i][1], stats[i, cv2.CC_STAT_AREA]) for i in range(1, count) if 2 <= stats[i, cv2.CC_STAT_AREA] <= 140]
    found.sort(key=lambda s: -s[2])
    return found[:limit]

# The jumbotron, the small board beside it, and the blue ribbon of ads along the stands.
screen = polygon([(228, 9), (394, 9), (394, 95), (228, 95)]) | polygon([(68, 54), (170, 54), (170, 78), (68, 78)])
lit = np.where((screen > 0) & (b > 150), 255, 0).astype(np.uint8)
board = np.clip(blur(lit, 2).astype(np.float32) / 255 * .9 + blur(lit, 12).astype(np.float32) / 255 * 1.6, 0, 1)
card.save('board', np.array([170, 210, 255]), 215 * board, 85)
band = np.where((polygon([(359, 109), (775, 22), (781, 37), (369, 116)]) > 0) & (b > 170) & (r < 150), 255, 0).astype(np.uint8)
card.save('ribbon', np.array([120, 170, 255]), 200 * np.clip(blur(band, 2).astype(np.float32) / 255 * 1.1 + blur(band, 9).astype(np.float32) / 255 * 1.4, 0, 1), 85)

# The arena lights: warm lamps in the stands and white spots under the roof.
roof = np.zeros((H, W), np.uint8)
roof[0:125, :] = 255
roof[screen > 0] = 0
lamps = np.zeros((H, W), np.float32)
for x, y, area in spots(roof, 30, 200, 40, 1):
    lamps = np.maximum(lamps, gauss(x, y, 8 + area ** .5 * .5))
print('arena lights found:', int((lamps > .5).sum() > 0))
card.save('lamps', np.array([255, 228, 170]), 215 * lamps, 85)

# The players on the ice drift a little; the fan behind them pumps his fist.
card.save('rink', frame, blur(polygon([(55, 160), (190, 160), (190, 205), (165, 258), (55, 258)]), 4).astype(np.float32))
card.save('fan', frame, blur(polygon([(686, 92), (688, 62), (704, 58), (724, 60), (728, 92), (730, 140), (724, 172), (690, 172), (684, 130)]), 3).astype(np.float32))

# Frost glitter: small bright specks on the frost of the lower edge, the ice of the sheet and the frosted corner, split in two halves that twinkle out of step.
frost = polygon([(330, 800), (788, 780), (788, 900), (560, 880), (380, 850)]) | polygon([(0, 880), (788, 880), (788, 1024), (0, 1024)]) | polygon([(0, 0), (70, 0), (70, 70), (0, 70)])
glitter = [np.zeros((H, W), np.float32) for _ in range(2)]
for i, (x, y, area) in enumerate(spots(frost, 38, 215, 120, 2)):
    star = np.maximum(gauss(x, y, 2.6 + area ** .5 * .35), .7 * np.maximum(gauss(x, y, 9, 1.1), gauss(x, y, 1.1, 9)))
    glitter[i % 2] = np.maximum(glitter[i % 2], star)
print('frost sparkles found:', int(sum((g_ > .5).sum() > 0 for g_ in glitter)))
for name, part in zip('ab', glitter):
    card.save('spark' + name, np.array([240, 246, 255]), 235 * part, 85)

# The steam of the hot pot: the painted wisps themselves, in their own navy, to rise and thin out.
steam_alpha = blur(grow(steam_ink, 3), 1.1).astype(np.float32)
steam_rgb = np.broadcast_to(np.array([44, 58, 120], np.float32), (H, W, 3))
card.save('steam', steam_rgb, steam_alpha)

# The flecks of light on his jacket and scarf, found in the picture (the dark navy with the pale specks), split in two halves.
jacket = polygon([(384, 330), (430, 300), (560, 330), (700, 320), (788, 330), (788, 640), (660, 690), (560, 650), (470, 600), (400, 500)])
specks = [np.zeros((H, W), np.float32) for _ in range(2)]
found = spots(jacket, 26, 120, 160, 3)
for i, (x, y, area) in enumerate(found):
    specks[i % 2] = np.maximum(specks[i % 2], gauss(x, y, 2.4 + area ** .5 * .3))
print('jacket flecks found:', len(found))
for name, part in zip('ab', specks):
    card.save('flecks' + name, np.array([255, 234, 226]), 235 * part, 85)

card.save('tassel', with_tassel, soft(tassel))

# A blush on four cheeks and a warm light on their faces, as the arena lights catch them.
blush = np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((312, 352, 30, 1), (258, 338, 14, .4), (470, 302, 28, .9), (535, 268, 22, .7)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.25) / reach) ** 2 * 1.5))
lit_faces = .65 * np.maximum(gauss(310, 330, 80, 90), gauss(490, 280, 90, 80))
card.save('glow', (blush[..., None] * np.array([255, 96, 84]) + lit_faces[..., None] * np.array([255, 196, 130])) / np.maximum(blush + lit_faces, 1e-4)[..., None],
          130 * np.maximum(blush * .85, lit_faces * .55), 80)

# Four closed eyes: both of hers, then both of his.
card.blink([((300, 314), (27, 15), -30, 10), ((347, 282), (9, 16), 12, 6), ((452, 268), (16, 11), 25, 8), ((500, 241), (21, 13), 14, 8)])
card.frame = frame
card.finish((835, 30, 1505, 508), prefix='')
