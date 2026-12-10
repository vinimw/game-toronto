import * as THREE from 'three';

// Merges many small transformed pieces into one non-indexed BufferGeometry with
// normals, vertex colours and optional UVs (docs/specs/0017): the Toronto street
// and building art draws in a handful of calls instead of one per object.
export class Batch {
  // Spec 0018: height added to every piece while a builder places one thing on the ground
  // (see withLift); 0 outside, so flat surfaces are draped afterwards instead.
  static lift=0;
  constructor(){this.position=[];this.normal=[];this.color=[];this.uv=[];}
  get empty(){return this.position.length===0;}
  get triangles(){return this.position.length/9;}
  // Adds a geometry under a matrix, painted with one colour.
  add(geometry,matrix,color){
    const source=geometry.index?geometry.toNonIndexed():geometry;
    const p=source.attributes.position,n=source.attributes.normal,uv=source.attributes.uv;
    const c=color instanceof THREE.Color?color:new THREE.Color(color);
    const normalMatrix=new THREE.Matrix3().getNormalMatrix(matrix),v=new THREE.Vector3();
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(matrix);this.position.push(v.x,v.y+Batch.lift,v.z);
      v.fromBufferAttribute(n,i).applyMatrix3(normalMatrix).normalize();this.normal.push(v.x,v.y,v.z);
      this.color.push(c.r,c.g,c.b);
      if(uv)this.uv.push(uv.getX(i),uv.getY(i));else this.uv.push(0,0);
    }
    if(source!==geometry)source.dispose();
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
export function tintedMaterial(map,options={}){
  const material=new THREE.MeshStandardMaterial({map,vertexColors:true,roughness:.88,metalness:0,...options});
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
      `#if defined( USE_MAP ) && defined( USE_COLOR )
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vColor.rgb,sampledDiffuseColor.a);
        diffuseColor.a=opacity;
      #endif`);
  };
  material.customProgramCacheKey=()=>'toronto-tinted';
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
