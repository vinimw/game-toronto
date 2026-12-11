import {MathUtils, Matrix4, MeshDepthMaterial, MeshDistanceMaterial, Quaternion, RGBADepthPacking, ShaderChunk, Vector3} from 'three';

// Linear skinning mixes two rotations about the same joint, shortening the
// perpendicular component by this factor. The inverse preserves wrist volume.
export function wristVolumeScale(handWeight,sineSquared,amount=1) {
  return 1/Math.sqrt(1-4*handWeight*(1-handWeight)*sineSquared*amount);
}

export function createWristSupportSkin(mesh,forearm,hand,pelvis,thigh) {
  const {skeleton}=mesh;
  const forearmIndex=skeleton.bones.indexOf(forearm);
  const handIndex=skeleton.bones.indexOf(hand);
  if(forearmIndex<0||handIndex<0||Array.isArray(mesh.material))return null;
  const pelvisIndex=skeleton.bones.indexOf(pelvis);
  const thighIndex=skeleton.bones.indexOf(thigh);
  const spineIndex=skeleton.bones.findIndex(bone=>bone.name==='Spine');

  const pivot=new Vector3(), axis=new Vector3();
  const strength={value:0};
  const pose={value:0};
  const gesture={value:0};
  const uniforms={
    supportWristPivot:{value:pivot},
    supportWristAxis:{value:axis},
    supportWristStrength:strength,
    supportWristPose:pose,
    gestureWristPose:gesture,
  };
  // This seam has only two meaningful weights. Leave vertices that also
  // follow the elbow or torso under the original skinning.
  const shaderSource=`
    #ifdef USE_SKINNING
      uniform vec3 supportWristPivot;
      uniform vec3 supportWristAxis;
      uniform float supportWristStrength;
      uniform float supportWristPose;
      uniform float gestureWristPose;
      vec4 supportSkinWeights() {
        if (supportWristPose <= 0.0 && gestureWristPose <= 0.0) return skinWeight;
        vec4 arm = vec4(equal(skinIndex, vec4(${forearmIndex}.0))) + vec4(equal(skinIndex, vec4(${handIndex}.0)));
        vec4 body = vec4(equal(skinIndex, vec4(${pelvisIndex}.0))) + vec4(equal(skinIndex, vec4(${thighIndex}.0)));
        if (gestureWristPose > 0.0) {
          // Keep the cuff attached to the arm as it lifts away from the hip.
          float followsArm = smoothstep(.35,.75,dot(skinWeight,arm));
          vec4 torso = body + vec4(equal(skinIndex,vec4(${spineIndex}.0)));
          vec4 weights = skinWeight * (1.0 - torso * gestureWristPose * followsArm);
          return weights / dot(weights,vec4(1.0));
        }
        if (dot(skinWeight,arm) < .001 || dot(skinWeight,body) < .001) return skinWeight;
        // The baked pose has the sleeve close to the hip. Some seam
        // vertices follow both, which pulls cloth toward the extended hand.
        float fromArm = smoothstep(-.185,-.164,position.x);
        float fromBody = 1.0 - smoothstep(-.196,-.179,position.x);
        vec4 corrected = skinWeight * (1.0 - supportWristPose * (arm * fromArm + (1.0-arm) * fromBody));
        return corrected / dot(corrected,vec4(1.0));
      }
      vec3 supportWristVolume(vec3 offset, vec4 weights) {
        if (supportWristStrength <= 0.0) return offset;
        float handWeight = dot(weights, vec4(equal(skinIndex, vec4(${handIndex}.0))));
        float forearmWeight = dot(weights, vec4(equal(skinIndex, vec4(${forearmIndex}.0))));
        if (handWeight <= 0.0 || forearmWeight <= 0.0 || handWeight + forearmWeight < .999) return offset;
        float factor = inversesqrt(1.0 - 4.0 * handWeight * (1.0 - handWeight) * supportWristStrength);
        vec3 radial = offset - supportWristAxis * dot(offset, supportWristAxis);
        return offset + radial * (factor - 1.0);
      }
    #endif
  `;
  const correctedChunk=(chunk,weightsName)=>chunk.replace('#ifdef USE_SKINNING',
    '#ifdef USE_SKINNING\nvec4 '+weightsName+' = supportSkinWeights();').replaceAll('skinWeight.',weightsName+'.');
  function applyTo(material){
    const previous=material.onBeforeCompile;
    const key=material.customProgramCacheKey();
    material.onBeforeCompile=function(shader,renderer){
      previous.call(this,shader,renderer);
      Object.assign(shader.uniforms,uniforms);
      shader.vertexShader=shader.vertexShader
        .replace('#include <skinning_pars_vertex>', '#include <skinning_pars_vertex>\n'+shaderSource)
        .replace('#include <skinning_vertex>',correctedChunk(ShaderChunk.skinning_vertex,'wristPositionWeights').replace(
          'transformed = ( bindMatrixInverse * skinned ).xyz;',
          'skinned.xyz = supportWristPivot + supportWristVolume(skinned.xyz - supportWristPivot, wristPositionWeights);\n'+
          'transformed = ( bindMatrixInverse * skinned ).xyz;',
        ))
        .replace('#include <skinnormal_vertex>',correctedChunk(ShaderChunk.skinnormal_vertex,'wristWeights').replace(
          'objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;',
          'vec3 wristNormal = (modelMatrix * skinMatrix * vec4(objectNormal, 0.0)).xyz;\n'+
          'objectNormal = (bindMatrixInverse * vec4(supportWristVolume(wristNormal, wristWeights), 0.0)).xyz;',
        ));
    };
    material.customProgramCacheKey=()=>key+'|support-wrist:'+forearmIndex+':'+handIndex;
    return material;
  }
  const originalMaterial=mesh.material;
  mesh.material=applyTo(originalMaterial.clone());
  const shadowSurface={
    map:originalMaterial.map,alphaMap:originalMaterial.alphaMap,
    alphaTest:originalMaterial.alphaTest,side:originalMaterial.side,
  };
  mesh.customDepthMaterial=applyTo(new MeshDepthMaterial({...shadowSurface,depthPacking:RGBADepthPacking}));
  mesh.customDistanceMaterial=applyTo(new MeshDistanceMaterial(shadowSurface));

  const matrix=new Matrix4();
  const rotationMatrix=new Matrix4();
  const forearmRotation=new Quaternion();
  const handRotation=new Quaternion();
  const relative=new Quaternion();
  function skinRotation(bone,index,target){
    bone.updateWorldMatrix(true,false);
    matrix.multiplyMatrices(bone.matrixWorld,skeleton.boneInverses[index]);
    return target.setFromRotationMatrix(rotationMatrix.extractRotation(matrix));
  }
  return {
    update(amount,gestureAmount=0) {
      strength.value=0;
      pose.value=MathUtils.smoothstep(amount,0,.65);
      gesture.value=MathUtils.smoothstep(gestureAmount,0,.9);
      const volumeAmount=Math.max(amount,gestureAmount);
      if(!volumeAmount)return;
      hand.getWorldPosition(pivot);
      skinRotation(forearm,forearmIndex,forearmRotation);
      skinRotation(hand,handIndex,handRotation);
      relative.copy(handRotation).multiply(forearmRotation.invert()).normalize();
      axis.set(relative.x,relative.y,relative.z);
      const sineSquared=axis.lengthSq();
      if(sineSquared<1e-8)return;
      axis.normalize();
      strength.value=MathUtils.smoothstep(volumeAmount,0,.8)*Math.min(sineSquared,.75);
    },
    get midpointScale(){return wristVolumeScale(.5,strength.value);},
  };
}
