"""Spec 0236: approved Street Grill art with localized text and warm winter motion.
Input: text-free derivative, originals preserved. Outputs stay in MEMORY_ART_DIR.
"""
import sys
import numpy as np
from PIL import Image
import postcard_layers as layers
layers.use_frame((0,0,1536,1024))
from postcard_layers import OUT,H,W,xx,yy,Postcard,soft,polygon
card=Postcard('street-grill',sys.argv[1])
assert card.src.shape==(H,W,3)
OUT.mkdir(parents=True,exist_ok=True)
(OUT/'album').mkdir(exist_ok=True)
for part in ['scene','illustration']:
    Image.fromarray(card.src).save(OUT/f'street-grill-{part}.webp',quality=90,method=6)
def glow(x,y,rx,ry):
    return np.exp(-(((xx-x)/rx)**2+((yy-y)/ry)**2))
card.save('lamps',[255,182,75],np.maximum(glow(300,75,100,120),glow(735,30,135,100))*110)
card.save('candle',[255,198,105],glow(790,435,65,75)*150)
card.save('window',[162,192,232],glow(1275,180,220,120)*16)
# Ornament swings over the same approved hair pixels; only the hanging tassel is lifted.
mask=polygon([(515,171),(546,170),(548,229),(519,231)])
card.save('tassel',card.src,soft(mask,.5))
Image.fromarray(card.src).crop((285,0,1250,490)).resize((600,305),Image.Resampling.LANCZOS).save(OUT/'album/street-grill.webp',quality=87,method=6)
print('street-grill: scene, illustration, four motion layers and cover')
