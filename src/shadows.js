// Reuse only an unchanged depth pass. Three calls this after updating the
// scene graph and before drawing its shadow maps. No references to meshes,
// geometry or materials survive here, even when a new street is loaded.
export function shadowCache(scene) {
  const values = [];
  let cursor = 0,
    changed = true,
    valid = false,
    saved = true;
  const record = (n) => {
    if (values[cursor] !== n) {
      changed = true;
      values[cursor] = n;
    }
    cursor++;
  };
  const matrix = (m) => {
    const v = m.elements;
    for (let i = 0; i < 16; i++) record(v[i]);
  };
  const visit = (node) => {
    if (!node.castShadow) return;
    if (node.isLight) {
      record(node.id);
      matrix(node.matrixWorld);
      if (node.target) matrix(node.target.matrixWorld);
      const shadow = node.shadow;
      const camera = shadow.camera;
      // SpotLightShadow.updateMatrices sets this during the first pass.
      // Compare the effective range even before the light has drawn.
      record(camera.near);
      record(node.isSpotLight && node.distance ? node.distance : camera.far);
      record(camera.top);
      record(camera.bottom);
      record(camera.left);
      record(camera.right);
      record(shadow.mapSize.x);
      record(shadow.mapSize.y);
      record(shadow.focus);
      record(node.angle);
      record(node.distance);
      if (!shadow.map || shadow.needsUpdate) changed = true;
      return;
    }
    const geo = node.geometry,
      mat = node.material;
    if (Array.isArray(mat)) {
      changed = true;
      return;
    }
    if (!geo || !mat?.visible) return;
    // The game uses opaque PCF casters. Track the actual attributes that
    // can change their depth, including a freshly exposed contour or tube.
    record(node.id);
    matrix(node.matrixWorld);
    record(node.layers.mask);
    record(geo.id);
    record(geo.attributes.position.version);
    record(geo.index?.version);
    record(geo.drawRange.start);
    record(geo.drawRange.count);
    record(node.count);
    record(node.instanceMatrix?.version);
    record(mat.id);
    record(mat.version);
    record(mat.side);
    record(mat.shadowSide);
    if (node.isSkinnedMesh || node.morphTargetInfluences || node.customDepthMaterial) changed = true;
  };
  function before(renderer, root, cam, target) {
    // Puddles sample the preceding maps. Their temporary visibility changes
    // must never be considered part of the main camera's caster set.
    if (target) return;
    cursor = 0;
    saved = renderer.shadowMap.autoUpdate;
    changed = !valid;
    record(renderer.shadowMap.type);
    record(cam.layers.mask);
    scene.traverseVisible(visit);
    if (cursor !== values.length) {
      changed = true;
      values.length = cursor;
    }
    renderer.shadowMap.autoUpdate = saved && changed;
    valid = false;
  }
  function after(renderer, root, cam, target) {
    if (target) return;
    renderer.shadowMap.autoUpdate = saved;
    valid = saved;
  }
  scene.onBeforeRender = before;
  scene.onAfterRender = after;
  return () => {
    valid = false;
    values.length = 0;
  };
}
