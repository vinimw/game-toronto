// Shared world-metre material variation. No textures or extra render passes.
export function parkSurfaceFinish(material,kind,expanded=false){
  material.customProgramCacheKey=()=>`park-surface-${kind}-${expanded}`;
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 parkSurfacePosition;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nparkSurfacePosition=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader=`
      varying vec3 parkSurfacePosition;
      float parkNoise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        float a=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453);
        float b=fract(sin(dot(i+vec2(1.,0.),vec2(127.1,311.7)))*43758.5453);
        float c=fract(sin(dot(i+vec2(0.,1.),vec2(127.1,311.7)))*43758.5453);
        float d=fract(sin(dot(i+1.,vec2(127.1,311.7)))*43758.5453);
        return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=parkSurfacePosition.xz;
      float broad=parkNoise(p*.057)*.7+parkNoise(p*.42)*.3;
      float grain=(parkNoise(p*5.3)-.5)*(1.-smoothstep(.05,.28,length(fwidth(p))));
      diffuseColor.rgb*=.91+broad*.17+grain*.12;
      ${expanded?`
      float north=1.-smoothstep(95.,160.,abs(p.x+30.));
      north*=smoothstep(-140.,-115.,p.y)*(1.-smoothstep(250.,345.,p.y));
      float west=(1.-smoothstep(40.,112.,abs(p.x+145.)))
        *smoothstep(465.,545.,p.y)*(1.-smoothstep(785.,840.,p.y));
      float corridor=max(north,west);
      float contour=parkNoise(vec2(p.x*.31+p.y*.09,p.y*.19));
      float mottling=parkNoise(p*.16)*.62+parkNoise(p*.78)*.38;
      ${kind==='ground'?`
        vec3 spring=mix(vec3(.73,.86,.66),vec3(1.09,1.12,.88),smoothstep(.22,.79,mottling));
        diffuseColor.rgb*=mix(vec3(1.),spring+grain*.32,.64);
      `:`
        float wear=parkNoise(p*1.9)-.5;
        wear+=(contour-.5)*.68;
        vec3 aggregate=mix(vec3(.74,.77,.69),vec3(1.13,1.11,1.04),mottling);
        diffuseColor.rgb*=mix(vec3(1.),aggregate+(wear*.14+grain*.34),mix(.25,1.,corridor));
      `}
      `:''}
      ${kind==='path'?`
        float aggregateGrain=parkNoise(p*22.);
        float nearGrain=1.-smoothstep(.025,.16,length(fwidth(p)));
        diffuseColor.rgb*=1.+(aggregateGrain-.5)*.17*nearGrain;
      `:''}
      ${kind==='ground'&&expanded?`
        // Station corridor north of Bloor St W (docs/specs/0015): mown city boulevards, no meadow flowers.
        float urban=smoothstep(-131.5-.3*(p.x+20.6)-5.,-131.5-.3*(p.x+20.6)-9.,p.y)
          *smoothstep(-204.,-198.,p.x)*(1.-smoothstep(58.,64.,p.x));
      `:`float urban=0.;`}
      ${kind==='ground'?`diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.16,.86,.72),smoothstep(.66,.91,broad)*.53);
        // Painted meadow: warm sunlit patches, brush-like blade streaks and
        // tiny flowers that fade out with distance (no geometry).
        float lit=parkNoise(p*.09+7.)*.6+parkNoise(p*.31)*.4;
        diffuseColor.rgb*=mix(vec3(.86,.96,.82),vec3(1.14,1.08,.86),smoothstep(.3,.75,lit));
        float near=1.-smoothstep(16.,48.,length(fwidth(p))*900.);
        float blade=parkNoise(vec2(p.x*7.,p.y*1.4)+parkNoise(p*.8)*3.);
        diffuseColor.rgb*=1.+(blade-.5)*.16*near;
        vec2 cellId=floor(p*2.6),cellUv=fract(p*2.6)-.5;
        float h1=fract(sin(dot(cellId,vec2(12.9898,78.233)))*43758.5453);
        float h2=fract(sin(dot(cellId,vec2(39.346,11.135)))*24634.6345);
        vec2 off=(vec2(h1,h2)-.5)*.5;
        float dotMask=(1.-smoothstep(.05,.1,length(cellUv-off)))*(1.-urban);
        float bloom=smoothstep(.55,.8,parkNoise(p*.12+3.));
        vec3 petal=h2<.3?vec3(1.25,1.2,1.05):h2<.55?vec3(1.3,1.05,.22):h2<.8?vec3(1.15,.42,.55):vec3(.8,.62,1.1);
        diffuseColor.rgb=mix(diffuseColor.rgb,petal*.8,dotMask*step(.55,h1)*bloom*near*.85);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.86,.9,.84),urban);
      `:''}
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float soilRoughness=parkNoise(parkSurfacePosition.xz*2.7)*.14;
      roughnessFactor=clamp(roughnessFactor+soilRoughness-.07,.62,1.);
    `);
  };
  return material;
}

// Warms and lifts a dark paving or asphalt texture toward sunlit packed earth,
// like the dirt paths in the art reference. Chains any earlier onBeforeCompile.
export function warmPathTone(material,strength=.8){
  const previous=material.onBeforeCompile,previousKey=material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey=()=>`warm-path-${strength}|${previousKey()}`;
  material.onBeforeCompile=(shader,renderer)=>{
    previous?.call(material,shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 earth=pow(max(diffuseColor.rgb,vec3(.001)),vec3(.4))*vec3(1.42,1.16,.88);
      diffuseColor.rgb=mix(diffuseColor.rgb,earth,${strength.toFixed(2)});`);
  };
  return material;
}

// Sunlit, slightly yellower foliage with a warm glow when the camera looks
// toward the sun through the leaves (cheap stand-in for translucency).
export function leafGlow(material){
  const previous=material.onBeforeCompile,previousKey=material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey=()=>`leaf-glow|${previousKey()}`;
  material.onBeforeCompile=(shader,renderer)=>{
    previous?.call(material,shader,renderer);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        diffuseColor.rgb*=vec3(1.1,1.12,.9);`)
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS>0
        {
          float backlit=pow(clamp(dot(-normalize(vViewPosition),directionalLights[0].direction),0.,1.),2.2);
          reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.82,.32)*directionalLights[0].color*backlit*.55;
        }
        #endif`);
  };
  return material;
}
