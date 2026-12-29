"""Spec 0237: three approved snapshots lifted into independent moving layers.
Original 30.png/30.json untouched. Input is its text-free derivative; all output stays private until sealed.
"""
import sys
import numpy as np
import cv2
from PIL import Image
import postcard_layers as layers
layers.use_frame((0,0,1536,1024))
from postcard_layers import OUT,H,W,xx,yy,Postcard,polygon,soft
card=Postcard('second-home',sys.argv[1])
assert card.src.shape==(H,W,3)
# Carry the approved photos pixel-for-pixel; the generated derivative supplies only the empty cloth.
photo=np.asarray(Image.open(sys.argv[2]).convert('RGB')) if len(sys.argv)>2 else card.src
assert photo.shape==(H,W,3)
OUT.mkdir(parents=True,exist_ok=True)
(OUT/'album').mkdir(exist_ok=True)
photos={
 'home-photo':[(70,174),(945,133),(981,605),(106,658)],
 'kitchen-photo':[(45,588),(509,547),(547,954),(77,994)],
 'gym-photo':[(557,569),(1006,608),(979,994),(519,965)],
}
union=np.zeros((H,W),np.uint8)
for name,points in photos.items():
    mask=polygon(points)
    union=np.maximum(union,mask)
    card.save(name,photo,soft(mask,.5),quality=92)
# The empty navy cloth already exists beside the photos. Tile it under their footprints so there are no static duplicates.
tile=card.src[230:530,1110:1410]
cloth=np.tile(tile,(4,6,1))[:H,:W]
union=cv2.dilate(union,np.ones((5,5),np.uint8))
still=np.where((union>0)[...,None],cloth,card.src)
for name in ['scene','illustration']:
    Image.fromarray(still).save(OUT/f'second-home-{name}.webp',quality=91,method=6)
def glow(x,y,rx,ry):
    return np.exp(-(((xx-x)/rx)**2+((yy-y)/ry)**2))
inside=polygon(photos['home-photo'])/255
card.save('roomlight',[255,181,91],glow(171,325,85,120)*115*inside)
card.save('tv',[115,153,232],glow(690,285,150,85)*45*inside)
card.save('candle',[255,204,118],glow(856,361,47,48)*130*inside)
Image.fromarray(photo).crop((50,130,1015,1000)).resize((600,541),Image.Resampling.LANCZOS).save(OUT/'album/second-home.webp',quality=87,method=6)
print('second-home: navy scene, three photo layers, three lights and cover')
