// Spec 0065: the background of the selection screen, one image for wide screens and one for
// tall ones. A dusk gradient stands in while an image loads or if it fails.
import * as THREE from 'three';
import {assetUrl} from '../asset-url.js';
import {selectionConfig} from './selection-config.js';

function gradient(){
  const canvas=document.createElement('canvas');
  canvas.width=4;canvas.height=256;
  const g=canvas.getContext('2d'),sky=g.createLinearGradient(0,0,0,256);
  for(const [at,color] of [[0,'#1d2f66'],[.45,'#c9809a'],[.55,'#3a3a66'],[1,'#5b5266']])sky.addColorStop(at,color);
  g.fillStyle=sky;g.fillRect(0,0,4,256);
  return canvas;
}

function loadImage(path){
  return new Promise((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>resolve(image);
    image.onerror=()=>reject(new Error('Background image failed: '+path));
    image.src=assetUrl(path);
  });
}

function textureOf(source){
  const texture=new THREE.Texture(source);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.needsUpdate=true;
  return texture;
}

export async function createBackdrop(scene,aspect){
  const textures=new Map(),loading=new Map();
  const fallback=textureOf(gradient());
  let current=aspect,disposed=false;
  const kind=()=>current<selectionConfig.portraitBelow?'portrait':'landscape';
  // Same behaviour as CSS `background-size: cover`. The image is shown as authored (no tone mapping).
  function apply(){
    const texture=textures.get(kind())??fallback;
    scene.background=texture;
    const image=texture.image.width/texture.image.height,[fx,fy]=selectionConfig[kind()].focus;
    const repeat=current>image?[1,image/current]:[current/image,1];
    texture.repeat.set(...repeat);
    texture.offset.set((1-repeat[0])*fx,(1-repeat[1])*(1-fy));
  }
  function load(name){
    if(!loading.has(name))loading.set(name,loadImage(selectionConfig[name].image).then(image=>{
      if(disposed)return;
      textures.set(name,textureOf(image));apply();
    }).catch(error=>console.warn(error.message)));
    return loading.get(name);
  }
  await load(kind());
  return {
    cover(next){current=next;void load(kind());apply();},
    dispose(){disposed=true;fallback.dispose();for(const texture of textures.values())texture.dispose();},
  };
}
