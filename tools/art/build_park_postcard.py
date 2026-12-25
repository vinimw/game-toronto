"""Spec 0146: cut the Churchill Park memory (memory 08) into the picture its postcard shows and its album cover.

    python3 tools/art/build_park_postcard.py path/to/8.jpeg

The source is the owner's postcard (1248 x 832): the couple in an oval on the left, the words on the right. Writes into
assets/memory-uploads/memories/ (git ignores it; `npm run memories -- lock` seals it):
  park-illustration.webp   the oval with the couple, 680 x 880, transparent outside the oval, like bed-illustration.webp
  album/park.webp          the album cover, 840 x 600, cut from the same picture
The words are not copied: the game draws them as text from memory-texts.json.
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

source = Image.open(sys.argv[1]).convert('RGB')
out = Path(sys.argv[2] if len(sys.argv) > 2 else 'assets/memory-uploads/memories')
(out / 'album').mkdir(parents=True, exist_ok=True)

# The oval: centre and half-axes in the source, a little inside the hand-drawn edge so no paper shows.
CX, CY, RX, RY = 336, 418, 258, 340
H = 880
box_w = round(2 * (RY + 6) * 680 / H)
box = (CX - box_w // 2, CY - RY - 6, CX - box_w // 2 + box_w, CY + RY + 6)
mask = Image.new('L', (source.width * 2, source.height * 2), 0)
ImageDraw.Draw(mask).ellipse(((CX - RX) * 2, (CY - RY) * 2, (CX + RX) * 2, (CY + RY) * 2), fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(3)).resize(source.size, Image.LANCZOS)
card = source.convert('RGBA')
card.putalpha(mask)
card.crop(box).resize((680, H), Image.LANCZOS).save(out / 'park-illustration.webp', quality=88, method=6)

# The cover: the couple and the path, from the middle of the oval.
cover = source.crop((CX - 235, CY - 225, CX + 235, CY - 225 + 336)).resize((840, 600), Image.LANCZOS)
cover.save(out / 'album' / 'park.webp', quality=82, method=6)
