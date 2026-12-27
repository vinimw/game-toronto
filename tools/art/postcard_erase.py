"""Spec 0189: take the words off a postcard (they are text in the game) and continue the paper, the wall or the ice underneath.

Shared by build_ec_english_postcard.py, build_hay_sushi_postcard.py and build_the_parker_postcard.py. Needs NumPy and opencv-python-headless.
"""
import cv2
import numpy as np

blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
grow = lambda mask, size: cv2.dilate(mask, np.ones((size, size), np.uint8))


def polygon(shape, points):
    mask = np.zeros(shape[:2], np.uint8)
    cv2.fillPoly(mask, [np.array(points, np.int32)], 255)
    return mask


def ink_mask(img, region, ink, margin=9, keep=None, merge=0):
    """The pixels of `ink` (a boolean array the size of the picture) inside `region` (uint8 mask), grown by `margin`; `merge` closes the gaps between lines
    into one block; `keep` (uint8 mask) is never touched."""
    hole = grow(np.where((region > 0) & ink, 255, 0).astype(np.uint8), margin)
    if merge:
        hole = cv2.morphologyEx(hole, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (merge, merge)))
    hole[region == 0] = 0
    if keep is not None:
        hole[keep > 0] = 0
    return hole


def diffuse_fill(img, hole, ring_ok, seed, grain=(3.0, 2.0), tint=(1, 1, 1), ring_size=41, scratches=0):
    """The surroundings of `hole` carried in at several scales, with the grain of the paper put back. `ring_ok` marks the pixels that count as paper."""
    f = img.astype(np.float32)
    h, w = hole.shape
    ring = ((grow(hole, ring_size) > 0) & (hole == 0) & ring_ok).astype(np.float32)
    base, filled = np.zeros_like(f), np.zeros((h, w), np.float32)
    for sigma in (10, 24, 50, 100, 200, 400):
        weight = blur(ring, sigma)
        estimate = blur(f * ring[..., None], sigma) / np.maximum(weight, 1e-4)[..., None]
        take = ((weight > .004) & (filled == 0)).astype(np.float32)
        base += estimate * take[..., None]
        filled += take
    rng = np.random.default_rng(seed)

    def mottle(sigma, amount):
        n = blur(rng.standard_normal((h, w)).astype(np.float32), sigma)
        return n / n.std() * amount

    paper = base + (mottle(16, grain[0]) + mottle(5, grain[1]))[..., None] * np.array(tint, np.float32)
    if scratches:
        lines = np.zeros((h, w), np.float32)
        ys, xs = np.nonzero(hole)
        for _ in range(scratches):
            i = rng.integers(len(ys))
            length, angle = rng.uniform(10, 60), rng.uniform(0, np.pi)
            x, y = int(xs[i]), int(ys[i])
            cv2.line(lines, (x, y), (int(x + np.cos(angle) * length), int(y + np.sin(angle) * length)), float(rng.uniform(.2, .7)), 1, cv2.LINE_AA)
        paper += blur(lines, .7)[..., None] * 20
    mix = blur(hole.astype(np.float32) / 255, 4)[..., None]
    return np.clip(f * (1 - mix) + paper * mix, 0, 255).astype(np.uint8)


def strip_fill(img, hole, x0, x1, seed, grain=1.1):
    """Ruled paper: each row of `hole` takes the average of the same row in the clean margin x0:x1, so the rules carry across; a little grain on top."""
    f = img.astype(np.float32)
    h, w = hole.shape
    rows = f[:, x0:x1].mean(1)[:, None, :]
    rng = np.random.default_rng(seed)
    paper = np.broadcast_to(rows, (h, w, 3)) + (blur(rng.standard_normal((h, w)).astype(np.float32), 1.3) * grain * 2.4)[..., None]
    mix = blur(hole.astype(np.float32) / 255, 1.6)[..., None]
    return np.clip(f * (1 - mix) + paper * mix, 0, 255).astype(np.uint8)


def closed_eyes(card, eyes, layers, lash=(48, 24, 16)):
    """The `blink` layer of a Postcard, for eyes the shared one leaves pale: each eye is (centre, radii, angle, reach). The lid takes the median colour of the skin
    around the eye (anything that is not skin inside `reach` pixels of it, whites and lashes, is replaced by that colour first), then a lash line curves along it."""
    frame, (h, w) = card.frame, card.frame.shape[:2]
    r, g, b = (frame[..., i].astype(np.int32) for i in range(3))
    skin = (r - b > 40) & (r > 170) & (g > 105) & (r - g < 105)
    lids, mask, ink = frame.copy(), np.zeros((h, w), np.uint8), np.zeros((h, w), np.float32)
    for centre, (a, k), angle, reach in eyes:
        eye, near, line = (np.zeros((h, w), np.uint8) for _ in range(3))
        cv2.ellipse(eye, centre, (a, k), angle, 0, 360, 255, -1)
        cv2.ellipse(near, centre, (a + reach, k + reach), angle, 0, 360, 255, -1)
        sat = frame.max(2).astype(np.int32) - frame.min(2).astype(np.int32)
        ring = (near > 0) & (grow(eye, 11) == 0) & (sat > 60) & (frame.mean(2) > 110)
        colour = np.median(frame[ring], axis=0) if ring.any() else np.array([235, 170, 130])
        prepared = frame.copy()
        prepared[((near > 0) & ~skin) | (grow(eye, 5) > 0)] = colour
        smooth = cv2.GaussianBlur(prepared, (0, 0), 3)
        lids[eye > 0] = smooth[eye > 0]
        mask |= eye
        cv2.ellipse(line, (centre[0], centre[1] + k // 6), (int(a * .86), max(4, int(k * .42))), angle, 12, 168, 255, 3, cv2.LINE_AA)
        ink = np.maximum(ink, cv2.GaussianBlur(line, (0, 0), .8).astype(np.float32) / 255)
    lids = lids * (1 - ink[..., None] * .92) + np.array(lash, np.float32) * ink[..., None] * .92
    card.save('blink', lids, layers.soft(mask, 1.6))
