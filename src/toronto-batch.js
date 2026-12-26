import * as THREE from 'three';
import {night} from './night-lighting.js';

// Merges many small transformed pieces into one non-indexed BufferGeometry with
// normals, vertex colours and optional UVs (docs/specs/0017): the Toronto street
// and building art draws in a handful of calls instead of one per object.
const SCRATCH_COLOR=new THREE.Color(),SCRATCH_NORMAL=new THREE.Matrix3(),FLAT=new WeakMap();
// The non-indexed copy of an indexed geometry, cached while its index and position arrays are the same objects and unchanged.
function flat(geometry){
  if(!geometry.index)return geometry;
  const key=[geometry.index.array,geometry.index.version,geometry.attributes.position.array,geometry.attributes.position.version];
  const hit=FLAT.get(geometry);
  if(hit&&hit.key.every((v,i)=>v===key[i]))return hit.geometry;
  hit?.geometry.dispose();
  const copy=geometry.toNonIndexed();FLAT.set(geometry,{key,geometry:copy});return copy;
}
export class Batch {
  // Spec 0018: height added to every piece while a builder places one thing on the ground
  // (see withLift); 0 outside, so flat surfaces are draped afterwards instead.
  static lift=0;
  constructor(){this.position=[];this.normal=[];this.color=[];this.uv=[];}
  get empty(){return this.position.length===0;}
  get triangles(){return this.position.length/9;}
  // Adds a geometry under a matrix, painted with one colour.
  // Spec 0096: the shared shapes (boxes, cylinders) are indexed; their non-indexed copy is made once and kept while the shape
  // is unchanged, and the vertices are transformed with plain arithmetic (a sector adds tens of thousands of pieces).
  add(geometry,matrix,color){
    const source=flat(geometry);
    const p=source.attributes.position.array,n=source.attributes.normal.array,uv=source.attributes.uv?.array,count=source.attributes.position.count;
    const c=color instanceof THREE.Color?color:SCRATCH_COLOR.set(color);
    const e=matrix.elements,m=SCRATCH_NORMAL.getNormalMatrix(matrix).elements,lift=Batch.lift,cr=c.r,cg=c.g,cb=c.b;
    const P=this.position,N=this.normal,C=this.color,U=this.uv;
    for(let i=0;i<count;i++){
      const x=p[i*3],y=p[i*3+1],z=p[i*3+2],w=1/(e[3]*x+e[7]*y+e[11]*z+e[15]);
      P.push((e[0]*x+e[4]*y+e[8]*z+e[12])*w,(e[1]*x+e[5]*y+e[9]*z+e[13])*w+lift,(e[2]*x+e[6]*y+e[10]*z+e[14])*w);
      const a=n[i*3],b=n[i*3+1],d=n[i*3+2];
      let nx=m[0]*a+m[3]*b+m[6]*d,ny=m[1]*a+m[4]*b+m[7]*d,nz=m[2]*a+m[5]*b+m[8]*d;const l=Math.hypot(nx,ny,nz);if(l>0){nx/=l;ny/=l;nz/=l;}
      N.push(nx,ny,nz);C.push(cr,cg,cb);
      if(uv)U.push(uv[i*2],uv[i*2+1]);else U.push(0,0);
    }
  }
  // One triangle; the normal faces `hint`.
  tri(a,b,c,color,hint=null,uvs=null){
    const ab=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],ac=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
    let n=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];
    const l=Math.hypot(...n);if(l<1e-10)return;
    n=n.map(x=>x/l);
    let points=[a,b,c],uv=uvs??[[0,0],[0,0],[0,0]];
    if(hint&&n[0]*hint[0]+n[1]*hint[1]+n[2]*hint[2]<0){n=n.map(x=>-x);points=[a,c,b];uv=[uv[0],uv[2],uv[1]];}
    const k=color instanceof THREE.Color?color:new THREE.Color(color);
    points.forEach((p,i)=>{this.position.push(p[0],p[1]+Batch.lift,p[2]);this.normal.push(...n);this.color.push(k.r,k.g,k.b);this.uv.push(...uv[i]);});
  }
  // Quad a,b,c,d (in order around the face).
  quad(a,b,c,d,color,hint=null,uvs=null){
    const uv=uvs??[[0,0],[1,0],[1,1],[0,1]];
    this.tri(a,b,c,color,hint,[uv[0],uv[1],uv[2]]);this.tri(a,c,d,color,hint,[uv[0],uv[2],uv[3]]);
  }
  geometry(){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.position,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(this.normal,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.color,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
    g.computeBoundingSphere();g.computeBoundingBox();
    return g;
  }
}

// Runs `build` with every Batch piece raised by `lift` metres.
export function withLift(lift,build){
  const previous=Batch.lift;Batch.lift=Number.isFinite(lift)?lift:0;
  try{return build();}finally{Batch.lift=previous;}
}

const matrix=new THREE.Matrix4(),quaternion=new THREE.Quaternion(),euler=new THREE.Euler();
// Matrix for a piece at (x,y,z), turned by yaw (and optional pitch/roll), scaled.
export function place(x,y,z,yaw=0,scale=[1,1,1],pitch=0,roll=0){
  euler.set(pitch,yaw,roll,'YXZ');quaternion.setFromEuler(euler);
  return matrix.compose(new THREE.Vector3(x,y,z),quaternion,new THREE.Vector3(...scale)).clone();
}

// Spec 0099: the matrix of a unit box stretched into a bar of the given thickness from a to b ([x, y, z]), whatever its slope.
export function bar(a,b,thick){
  const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),length=p.distanceTo(q);
  return matrix.compose(p.clone().add(q).multiplyScalar(.5),new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),q.sub(p).normalize()),new THREE.Vector3(thick,thick,length+thick*.6)).clone();
}

// Texture from a painted RGB canvas plus a separate mask canvas stored in alpha.
// Canvas alpha is premultiplied, so the mask travels through a DataTexture.
export function maskedTexture(paint,mask,{repeat=true,anisotropy=8}={}){
  const {width,height}=paint;
  const rgb=paint.getContext('2d').getImageData(0,0,width,height).data;
  const alpha=mask.getContext('2d').getImageData(0,0,width,height).data;
  const data=new Uint8Array(width*height*4);
  // DataTexture rows start at the bottom; canvas rows start at the top.
  for(let y=0;y<height;y++){
    const from=y*width*4,to=(height-1-y)*width*4;
    for(let x=0;x<width*4;x+=4){
      data[to+x]=rgb[from+x];data[to+x+1]=rgb[from+x+1];data[to+x+2]=rgb[from+x+2];data[to+x+3]=alpha[from+x];
    }
  }
  const texture=new THREE.DataTexture(data,width,height,THREE.RGBAFormat);
  texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=true;
  texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;
  if(repeat)texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.anisotropy=anisotropy;texture.needsUpdate=true;
  return texture;
}

export function canvasTexture(canvas,{repeat=true,anisotropy=8}={}){
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  if(repeat)texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.anisotropy=anisotropy;
  return texture;
}

export function canvas(width,height){
  const element=document.createElement('canvas');element.width=width;element.height=height;
  return [element,element.getContext('2d')];
}

// Standard material whose vertex colour tints only where the map's alpha is 1
// (brick, painted sign bands, concrete), leaving glass and stone untouched.
// Spec 0153: `glow:{map,cells,lit}` lights some windows after dark: `map` is the colour they glow (black elsewhere), `cells` how many windows
// one tile of the texture holds along u and v and `lit` the share of them that are on, chosen by a hash of the cell so no two storeys repeat.
export function tintedMaterial(map,{glow=null,...options}={}){
  const material=new THREE.MeshStandardMaterial({map,vertexColors:true,roughness:.88,metalness:0,...options,...(glow?{emissive:0xffffff,emissiveMap:glow.map}:{})});
  material.onBeforeCompile=shader=>{
    if(glow){
      shader.uniforms.glowNight=night.amount;shader.uniforms.glowCells={value:new THREE.Vector2(...glow.cells)};shader.uniforms.glowLit={value:1-glow.lit};
      shader.fragmentShader='uniform float glowNight,glowLit;uniform vec2 glowCells;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {vec2 cell=floor(vMapUv*glowCells);float h=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);totalEmissiveRadiance*=step(glowLit,h)*glowNight;}`);
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
      `#if defined( USE_MAP ) && defined( USE_COLOR )
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vColor.rgb,sampledDiffuseColor.a);
        diffuseColor.a=opacity;
      #endif`);
  };
  material.customProgramCacheKey=()=>glow?'toronto-tinted-glow':'toronto-tinted';
  return material;
}

// Reference-counted canvas textures shared between batches (spec 0018).
const sharedTextures=new Map();
export function acquireTexture(name,size,make){
  const key=name+':'+size;let entry=sharedTextures.get(key);
  if(!entry){entry={texture:make(size),count:0};sharedTextures.set(key,entry);}
  entry.count++;let released=false;
  return {texture:entry.texture,release(){if(released)return;released=true;if(--entry.count===0){entry.texture.dispose();sharedTextures.delete(key);}}};
}

// Spec 0153: the colour a painted facade texture gives off at night. Windows are the blue-grey glass pixels (blue clearly above red: brick,
// stone, frames and mullions are warm or neutral); each glows a warm yellow, a little brighter where the glass was lighter.
export function windowGlowTexture(source){
  const {width,height,data}=source.image,out=new Uint8Array(data.length);
  for(let i=0;i<data.length;i+=4){
    const r=data[i],g=data[i+1],b=data[i+2];
    if(b-r>=13&&r+g+b>110){const k=.55+.45*Math.min(1,(r+g+b)/600);out[i]=255*k;out[i+1]=196*k;out[i+2]=112*k;}
    out[i+3]=255;
  }
  const texture=new THREE.DataTexture(out,width,height,THREE.RGBAFormat);
  texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=true;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=4;texture.needsUpdate=true;
  return texture;
}
