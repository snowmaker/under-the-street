import * as T from 'three';
import { v, clamp } from './geometry.js';

// Map a world point on the road to the mirrored camera. Because the second
// projection is built from the working camera, the same mapping also works
// for the cab, a high inspection angle, and the traveling street camera.
const bias = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const dir = v(),
  up = v(),
  dest = v();
export function mirrored(camera, other, uvMatrix, y = 0) {
  camera.getWorldDirection(dir);
  up.set(0, 1, 0).applyQuaternion(camera.quaternion);
  other.position.copy(camera.position);
  other.position.y = 2 * y - other.position.y;
  dir.y *= -1;
  up.y *= -1;
  other.up.copy(up);
  other.lookAt(dest.copy(other.position).add(dir));
  other.near = camera.near;
  other.far = camera.far;
  other.projectionMatrix.copy(camera.projectionMatrix);
  // The second projection mirrors the asymmetric high lens too.
  other.projectionMatrix.elements[8] *= -1;
  other.projectionMatrixInverse.copy(other.projectionMatrix).invert();
  other.updateMatrixWorld();
  uvMatrix.copy(bias).multiply(other.projectionMatrix).multiply(other.matrixWorldInverse);
}

export function puddles(renderer, scene, M) {
  const camera = new T.PerspectiveCamera(),
    uvMatrix = new T.Matrix4();
  const target = new T.WebGLRenderTarget(2, 2, {
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    depthBuffer: true,
    stencilBuffer: false,
    type: T.UnsignedByteType,
    generateMipmaps: false,
  });
  target.texture.name = 'Wet street';
  const uniforms = {
    uMirror: { value: target.texture },
    uMirrorProjection: { value: uvMatrix },
    uMirrorOn: { value: 0 },
  };
  const reference = new T.Matrix4(),
    lastProjection = new T.Matrix4();
  let previous = -100,
    priorRoot = -1;
  function draw(cam, ground, rig, cab, F, t, skip, freeze = false, scope = scene) {
    const active = !skip && cam.position.y > 0.1 && (F.rain || F.dark);
    uniforms.uMirrorOn.value = active ? 1 : 0;
    if (!active) return null;
    const due =
      priorRoot !== ground.id ||
      t < previous ||
      t - previous >= 0.033 - 1e-5 ||
      !reference.equals(cam.matrixWorld) ||
      !lastProjection.equals(cam.projectionMatrix);
    if (!due && !freeze) return null;
    // Keep the serial number only. A reference to an old puddle would
    // also keep all of its parent block and render buffers alive.
    previous = t;
    priorRoot = ground.id;
    reference.copy(cam.matrixWorld);
    lastProjection.copy(cam.projectionMatrix);
    const width = clamp(Math.floor(renderer.domElement.width * 0.445), 224, 896);
    const height = clamp(Math.floor(renderer.domElement.height * 0.454), 192, 542);
    if (width !== target.width || height !== target.height) target.setSize(width, height);
    mirrored(cam, camera, uvMatrix);
    const targetBefore = renderer.getRenderTarget(),
      shadow = renderer.shadowMap.autoUpdate;
    const disabled = [M.road, M.shade, ground, cam, cab];
    const visible = disabled.map((o) => o.visible);
    let out;
    try {
      // The surface cannot sample the target being rendered. Skip the
      // ground and the interior in this pass. Lamp glows remain visible.
      for (const obj of disabled) obj.visible = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.render(scope, camera);
      out = { tris: renderer.info.render.triangles, calls: renderer.info.render.calls };
    } finally {
      renderer.setRenderTarget(targetBefore);
      renderer.shadowMap.autoUpdate = shadow;
      disabled.forEach((o, i) => {
        o.visible = visible[i];
      });
    }
    return out;
  }
  return {
    uniforms,
    draw,
    invalidate() {
      previous = -100;
      priorRoot = -1;
    },
  };
}
