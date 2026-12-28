"""Spec 0235: runtime art from the approved Kushi postcard's text-free derivative.

MEMORY_ART_DIR=<private folder> python build_kushi_postcard.py kushi-clean.png
Input prepared non-destructively with imagegen: body words removed, title/characters/layout retained.
All runtime layers share the original 1536 x 1024 frame. Originals and derivative stay outside git.
"""
import sys
import numpy as np
import cv2
from PIL import Image
import postcard_layers as layers
layers.use_frame((0, 0, 1536, 1024))
from postcard_layers import OUT, H, W, xx, yy, Postcard, polygon, soft
card = Postcard('kushi', sys.argv[1])
assert card.src.shape == (H, W, 3)
OUT.mkdir(parents=True, exist_ok=True)
(OUT / 'album').mkdir(exist_ok=True)
# Lift the original gold ink, retaining its pixels. Fill only the thin strokes below it.
r,g,b=(card.src[...,i].astype(float) for i in range(3))
ink=(r>105)&(g>65)&(r>g*1.1)&(g>b*1.15)
regions={
    'koi':[(148,334),(338,334),(338,418),(148,418)],
    'waves':[(742,303),(1000,303),(1000,480),(742,480)],
    'bamboo':[(1375,0),(1536,0),(1536,305),(1195,305),(1195,100),(1375,100)],
}
holes=[]
for name,points in regions.items():
    where=polygon(points)>0
    mask=np.where(where&ink,255,0).astype(np.uint8)
    mask=cv2.dilate(mask,np.ones((3,3),np.uint8))
    holes.append((mask,where))
    card.save(name,card.src,soft(mask,.45),quality=94)
still=card.without(holes)
for part in ['scene','illustration']:
    Image.fromarray(still).save(OUT/f'kushi-{part}.webp',quality=90,method=6)
def glow(cx,cy,rx,ry):
    return np.exp(-(((xx-cx)/rx)**2+((yy-cy)/ry)**2))
card.save('lamplight',[255,177,75],220*glow(70,310,120,190))
faces=np.maximum(glow(427,550,75,100),glow(597,510,100,120))
card.save('glow',[255,157,91],faces*25)
Image.fromarray(card.src).crop((150,305,1010,990)).resize((600,478),Image.Resampling.LANCZOS).save(OUT/'album/kushi.webp',quality=87,method=6)
print('kushi: scene, illustration, five motion layers and album cover')
