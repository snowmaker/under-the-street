export const CAMS = [
  { name: 'operator', pos: [25.24, 10.085, 15.171], look: [25.933, 3.412, 0], fov: 70.71 },
  { name: 'cab', pos: [25.67, 8.877, 15.18], look: [27.84, 2.72, 0], fov: 74.633 },
  { name: 'chase', pos: [10, 14, 20], look: [25, 3, 6], fov: 52 },
  { name: 'peek', pos: [24, 14, 5], look: [26.5, 0, 0], fov: 52 },
  { name: 'grade', pos: [19.82, 13.062, 13.245], look: [19.82, 1.691, 0], centerX: 27.063, fov: 70.111 },
  { name: 'wand', pos: [26.35, 6.74, 16.8], look: [27.6, 2.32, 0], fov: 61 },
  { name: 'crossing', pos: [22.752, 3.228, -2.638], look: [26.813, -4.915, -56.41], fov: 47.66 },
  { name: 'street', pos: [19.2, 5.63, -12.67], look: [25.62, 7.97, -53.6], fov: 56 },
  { name: 'xray', pos: [34.07, 2.88, -33.27], look: [28.2, -4.264, 0], fov: 44.16 },
  { name: 'deep', pos: [32.04, 2.131, -39.87], look: [27.4, -6.482, 0], fov: 53.8 },
  {
    name: 'split-hero',
    pos: [23.11, 3.54, -49.36],
    look: [23.11, 3.54, 0],
    fov: 38.83,
    shiftX: -0.0977,
    shiftY: -0.451,
  },
];

// Preserve the working width on phones. A close cutaway needs the entire pipe
// field at the lip, while a deep cut may crop the sidewalk but not the work.
export function viewFov(preset, aspect) {
  const fov = preset.fov || 56;
  const width =
    preset.name === 'xray'
      ? 1.775
      : preset.name === 'deep'
        ? 1.48
        : preset.name === 'cab'
          ? 1.808
          : preset.name === 'grade'
            ? 1.782
            : preset.name === 'operator'
              ? 1.801
              : 1.55;
  const scale = Math.max(1, width / Math.max(0.35, aspect));
  return (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * scale) * 180) / Math.PI;
}

// The high camera is mounted to one side of the boom. A lens shift keeps
// the work centered without tilting the grade or changing pointer axes.
export function applyCamera(camera, preset, height = 0) {
  camera.position.fromArray(preset.pos);
  camera.lookAt(...preset.look);
  const width = Math.round(height * camera.aspect);
  // In short landscape views the dash and clock take up most of the
  // available height. Widen a little about the near white line so the
  // upper street stays in frame and the tooth keeps its full travel.
  const short = (h) => (width >= 560 ? Math.min(1, Math.max(0, (h - height) / (h - 320))) : 0);
  const shelf = preset.name === 'grade' ? short(445) : 0;
  const cab = preset.name === 'cab';
  const extra =
    0.113 * shelf + (cab ? 0.061 * short(401) : preset.name === 'operator' ? 0.106 * short(450) : 0);
  const normal = viewFov(preset, camera.aspect);
  camera.fov = extra ? (360 / Math.PI) * Math.atan(Math.tan((Math.PI * normal) / 360) / (1 - extra)) : normal;
  camera.filmOffset = 0;
  if (preset.centerX != null) {
    const dz = preset.pos[2] - preset.look[2],
      dy = preset.pos[1] - preset.look[1];
    camera.filmOffset = (camera.getFilmWidth() * (preset.centerX - preset.pos[0])) / Math.hypot(dz, dy);
  }
  camera.updateProjectionMatrix();
  // The high view has to show the rail at top left as well as the
  // near corners of the cut. Make room for the short landscape tablet.
  let lift = 0.063 * shelf;
  if (width >= 560 && ['operator', 'cab'].includes(preset.name)) {
    // Also retain the near white saw cut just above the dashboard.
    const lip = width >= 976 && height >= 550 ? height * 0.029 : 0;
    lift = (2 * Math.max(lip, Math.min(34, 94 - 0.176 * height))) / height - extra * (cab ? 0.5 : 0.6);
  }
  if (lift || preset.shiftY != null) {
    camera.projectionMatrix.elements[8] += preset.shiftX || 0;
    camera.projectionMatrix.elements[9] += (preset.shiftY || 0) - lift;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  camera.updateMatrixWorld();
}
