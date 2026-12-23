import { CAMS as configs, viewFov, applyCamera } from '../src/cameras.js';
export { configs };
import * as T from 'three';

export function projection(cam, w = 1280, h = 720) {
  const aspect = w / h;
  const preset = typeof cam === 'string' ? configs.find((c) => c.name === cam) : cam;
  const { pos, look } = preset;
  const camera = new T.PerspectiveCamera(viewFov(preset, aspect), aspect, 0.08, 600);
  applyCamera(camera, preset, h);
  const p = new T.Vector3();
  return (x, y, z = 0) => {
    p.set(x, y, z).project(camera);
    return { x: (p.x + 1) * w * 0.5, y: (1 - p.y) * h * 0.5, z: p.z };
  };
}
