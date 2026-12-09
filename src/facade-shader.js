// Procedural facade, roof and opening patterns for generic OSM buildings.
// Driven by the per-vertex attributes aFacade (u, v, wall length, storey
// height) and aSurface (kind, seed, flags) written by building-facade.js.
// No textures. Patterns fade with screen-space derivatives, and the shared
// `facadeDetail` uniform turns them off for the Low quality profile.
// Windows, doors and materials are illustrative, not surveyed.

export const facadeDetail={value:1};
export function setFacadeDetail(profile){facadeDetail.value=profile==='low'?0:1;}

const declarations=`
uniform float facadeDetail;
varying vec4 vFacade;
varying vec3 vSurface;
float facadeGlass=0.;
float fcHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float fcNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(fcHash(i),fcHash(i+vec2(1.,0.)),f.x),mix(fcHash(i+vec2(0.,1.)),fcHash(i+vec2(1.,1.)),f.x),f.y);
}
`;

const pattern=`
#include <color_fragment>
if(facadeDetail>.5&&vSurface.x>.5){
  float fcKind=vSurface.x,fcSeed=vSurface.y;
  bool fcWindows=mod(vSurface.z,2.)>.5;
  bool fcDoor=vSurface.z>1.5;
  float fcU=vFacade.x,fcV=vFacade.y;
  float fcPx=max(fwidth(fcU),fwidth(fcV))+1e-5;
  // Brick courses are 7.75 cm: fade them out before they alias into moire.
  float fcFine=1.-smoothstep(.012,.035,fcPx);
  float aa=fcPx*1.2;
  vec3 fcBase=diffuseColor.rgb,fcOut=fcBase;
  bool fcWall=fcKind<3.5||fcKind>5.5;

  if(fcKind<1.5){
    // Brick courses with running bond.
    float row=floor(fcV/.0775);
    float bx=(fcU+mod(row,2.)*.1075+fcSeed*7.)/.215;
    float fx=fract(bx),fy=fract(fcV/.0775);
    float mortar=max(1.-smoothstep(.02,.13,fy),1.-smoothstep(.01,.06,fx));
    vec3 brick=fcBase*(1.+(fcHash(vec2(floor(bx),row))-.5)*.3);
    fcOut=mix(fcBase*.97,mix(brick,vec3(.42,.40,.37),mortar*.85),fcFine);
  }else if(fcKind<2.5){
    // Horizontal boards with a shadow line under each course.
    float fy=fract(fcV/.15),id=floor(fcV/.15);
    float shade=1.-.2*(1.-smoothstep(0.,.14,fy));
    fcOut=fcBase*(1.+(fcHash(vec2(id,fcSeed*13.))-.5)*.07)*mix(.93,shade,fcFine);
  }else if(fcKind<3.5){
    // Stucco.
    float n=fcNoise(vec2(fcU,fcV)*1.3)*.6+fcNoise(vec2(fcU,fcV)*7.)*.4;
    fcOut=fcBase*(.94+.12*n);
  }else if(fcKind<4.5){
    // Roof shingles in staggered courses.
    float row=floor(fcV/.2),fy=fract(fcV/.2);
    float tab=floor((fcU+mod(row,2.)*.15)/.3);
    float shadow=(1.-smoothstep(0.,.18,fy))*.32;
    fcOut=fcBase*(1.+(fcHash(vec2(tab,row))-.5)*.24)*(1.-shadow*fcFine)*(.92+.12*fcNoise(vec2(fcU,fcV)*.9));
  }else if(fcKind<5.5){
    // Flat roof membrane.
    fcOut=fcBase*(.93+.14*fcNoise(vec2(fcU,fcV)*2.6));
  }else{
    // Precast panels with vertical joints.
    float jf=fract(fcU/2.4);
    float joint=1.-smoothstep(0.,.012+aa/2.4,min(jf,1.-jf));
    fcOut=fcBase*(.95+.08*fcNoise(vec2(fcU,fcV)*.8))*(1.-.1*joint*fcFine);
  }

  if(fcWall){
    // Soft ground contact darkening.
    fcOut*=mix(.8,1.,smoothstep(0.,1.2,fcV));
  }

  if(fcWall&&fcWindows&&vFacade.z>2.2){
    float L=vFacade.z,st=max(vFacade.w,2.);
    float n=max(1.,floor(L/3.3+.5));
    float cell=L/n,cu=fcU/cell,ci=floor(cu),lx=(fract(cu)-.5)*cell;
    float si=floor(fcV/st),sv=fcV-si*st;
    bool door=fcDoor&&si<.5&&abs(ci-floor(fcSeed*n))<.5;
    float wc=st*.56,wh=min(1.4,st*.44),ww=fcKind>5.5?min(cell*.8,2.6):min(1.1,cell*.42);
    vec3 frameCol=vec3(.62,.60,.55);
    if(door){
      float inDoor=(1.-smoothstep(.5-aa,.5+aa,abs(lx)))*(1.-smoothstep(1.05-aa,1.05+aa,abs(sv-1.13)));
      float inFrame=(1.-smoothstep(.62-aa,.62+aa,abs(lx)))*(1.-smoothstep(1.17-aa,1.17+aa,abs(sv-1.17)));
      float di=floor(fract(fcSeed*7.31)*5.);
      vec3 doorCol=di<1.?vec3(.25,.05,.04):di<2.?vec3(.03,.08,.05):di<3.?vec3(.02,.05,.12):di<4.?vec3(.02,.02,.02):vec3(.25,.14,.07);
      float step_=(1.-smoothstep(.12,.16,sv))*(1.-smoothstep(.8-aa,.8+aa,abs(lx)));
      fcOut=mix(fcOut,vec3(.4,.39,.36),step_);
      fcOut=mix(fcOut,frameCol,inFrame);
      fcOut=mix(fcOut,doorCol,inDoor);
    }else{
      vec2 q=vec2(abs(lx),abs(sv-wc));
      float inWin=(1.-smoothstep(ww*.5-aa,ww*.5+aa,q.x))*(1.-smoothstep(wh*.5-aa,wh*.5+aa,q.y));
      float inFrame=(1.-smoothstep(ww*.5+.1-aa,ww*.5+.1+aa,q.x))*(1.-smoothstep(wh*.5+.1-aa,wh*.5+.1+aa,q.y));
      float sill=(1.-smoothstep(ww*.5+.2-aa,ww*.5+.2+aa,q.x))*step(wc-wh*.5-.12,sv)*step(sv,wc-wh*.5);
      float gy=clamp((sv-(wc-wh*.5))/wh,0.,1.);
      vec3 glass=mix(vec3(.018,.035,.05),vec3(.09,.14,.19),gy);
      float bars=max(1.-smoothstep(0.,.03+aa,abs(lx)),1.-smoothstep(0.,.03+aa,abs(sv-wc)))*step(.8,ww)*fcFine;
      glass=mix(glass,frameCol,bars*.9);
      fcOut=mix(fcOut,vec3(.55,.53,.49),sill);
      fcOut=mix(fcOut,frameCol,inFrame);
      fcOut=mix(fcOut,glass,inWin);
      facadeGlass=inWin;
    }
  }
  diffuseColor.rgb=fcOut;
}
`;

export function applyFacadeShader(material){
  const previous=material.onBeforeCompile;
  const previousKey=material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey=()=>`facade-v1|${previousKey()}`;
  material.onBeforeCompile=(shader,renderer)=>{
    previous?.call(material,shader,renderer);
    shader.uniforms.facadeDetail=facadeDetail;
    shader.vertexShader='attribute vec4 aFacade;\nattribute vec3 aSurface;\nvarying vec4 vFacade;\nvarying vec3 vSurface;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFacade=aFacade;vSurface=aSurface;');
    shader.fragmentShader=declarations+shader.fragmentShader
      .replace('#include <color_fragment>',pattern)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.12,facadeGlass);
        metalnessFactor=mix(metalnessFactor,.15,facadeGlass);`);
  };
  return material;
}
