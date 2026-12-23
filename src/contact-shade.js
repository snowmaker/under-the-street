import * as T from 'three';

// Local occlusion under the scoop. The main shadow follows the sun
// (often almost horizontal). Keep the blade's final clearance readable
// at night too. Project onto the segment from teeth to heel across the
// full width of the floor plate. World-space positions are in feet.
export function contactShade() {
  const blade = new T.Vector3(),
    heel = new T.Vector3(),
    right = new T.Vector2();
  function receive(material) {
    const compile = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + '-steel';
    material.onBeforeCompile = (shader, renderer) => {
      compile.call(material, shader, renderer);
      Object.assign(shader.uniforms, {
        nearTeeth: { value: blade },
        nearHeel: { value: heel },
        nearSide: { value: right },
      });
      const varying = 'varying vec3 vSteelGround;\n';
      shader.vertexShader =
        varying +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvSteelGround=position;',
        );
      shader.fragmentShader =
        varying +
        'uniform vec3 nearTeeth,nearHeel;uniform vec2 nearSide;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          vec3 rel = vSteelGround - nearTeeth;
          vec3 plate = nearHeel - nearTeeth;
          float foot = clamp(dot(rel,plate)/max(.01,dot(plate,plate)),0.,1.);
          rel -= foot*plate;
          rel.xz -= nearSide*clamp(dot(rel.xz, nearSide),-1.11,1.11);
          float gap = length(rel);
          float keyShade = 1. - smoothstep(.025,.49,gap);
          float softShade = 1. - smoothstep(.11,2.13,gap);
          outgoingLight *= 1. - keyShade*.497 - softShade*.412;
          #include <opaque_fragment>`,
        );
    };
    return material;
  }
  return {
    receive,
    update(p) {
      if (!p) {
        blade.set(0, 100, 0);
        heel.copy(blade);
        return;
      }
      blade.copy(p);
      heel.copy(p.heel);
      right.set(p.sideX, p.sideZ);
    },
  };
}
