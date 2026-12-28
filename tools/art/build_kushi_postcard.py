"""Spec 0235: runtime art from the approved Kushi postcard's text-free derivative.

MEMORY_ART_DIR=<private folder> python build_kushi_postcard.py kushi-clean.png
Input prepared non-destructively with imagegen: body words removed, title/characters/layout retained.
All runtime layers share the original 1536 x 1024 frame. Originals and derivative stay outside git.
"""
import sys
import numpy as np
from PIL import Image
import postcard_layers as layers
layers.use_frame((0, 0, 1536, 1024))
from postcard_layers import OUT, H, W, xx, yy, Postcard, polygon, soft
card = Postcard('kushi', sys.argv[1])
assert card.src.shape == (H, W, 3)
OUT.mkdir(parents=True, exist_ok=True)
(OUT / 'album').mkdir(exist_ok=True)
for part in ['scene','illustration']:
    Image.fromarray(card.src).save(OUT/f'kushi-{part}.webp',quality=90,method=6)
def glow(cx,cy,rx,ry):
    return np.exp(-(((xx-cx)/rx)**2+((yy-cy)/ry)**2))
card.save('lamplight',[255,170,65],145*glow(70,310,70,130))
r,g,b=(card.src[...,i].astype(float) for i in range(3))
bamboo=(polygon([(1240,0),(1536,0),(1536,305),(1240,305)])>0)&(r>100)&(r>g*1.15)&(g>b*1.12)
card.save('bamboo',[255,193,114],soft(bamboo.astype(np.uint8)*255,1)*.3)
faces=np.maximum(glow(427,550,75,100),glow(597,510,100,120))
card.save('glow',[255,157,91],faces*25)
Image.fromarray(card.src).crop((150,305,1010,990)).resize((600,478),Image.Resampling.LANCZOS).save(OUT/'album/kushi.webp',quality=87,method=6)
print('kushi: scene, illustration, three motion layers and album cover')
