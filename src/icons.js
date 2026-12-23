// Original single-weight dashboard icons, viewBox 24x24.
const shapes = {
  medal:
    '<path d="m9 12-6-10h6l4 7m2 3 6-10h-6l-3 5"/><circle cx="12" cy="16" r="6"/><path d="m9.5 16 1.5 1.5 3.5-3.5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3c-1 .4-1 1-1 2M12 17v.2"/>',
  eye: '<path d="M2 12C7 2 17 2 22 12C17 22 7 22 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  mode: '<path d="M2 8h19l-4-4M22 16H3l4 4"/>',
  pattern: '<circle cx="6" cy="9" r="4"/><circle cx="18" cy="14" r="4"/><path d="M6 9V2m12 12v7"/>',
  tick: '<path d="M4 12l5 5L20 6" stroke-width="2.5"/>',
  external: '<path d="M14 4h6v6m0-6L9 15M9 5H4v15h15v-5"/>',
  clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v4H9ZM9 11h6m-6 4h6m-6 3h3"/>',
  moon: '<path d="M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z"/><path d="M16 2v6m-3-3h6m1 3v4m-2-2h4"/>',
  fog: '<path d="M3 20h14m-9-4h13M3 12h15a3 3 0 0 0-3-5 5 5 0 0 0-10 1H4a2 2 0 0 0-1 4Z"/>',
  streak: '<path d="M12 2q4 3 9 3v6q0 7-9 11-9-4-9-11V5q5 0 9-3ZM8 11l3 3 5-6"/>',
  forward: '<path d="m9 5 7 7-7 7"/>',
  bucket: '<path d="M4 4h6l2 8H4l-2-3zm8 8 2 5h7l-2 3H7L4 12m7-5 5-4 4 4-3 5-4-3M8 17v2m4-2v2"/>',
  excavator:
    '<rect x="2" y="16" width="14" height="5" rx="2.5"/><path d="M4 16V9h2l2-4h5v11m-7-6h7m0-3 4-4 4 11m-5 0h6l-1 4h-4zM5 18.5h1m3 0h4"/>',
  water: '<path d="M12 2c3 6 7 9 7 13a7 7 0 1 1-14 0c0-4 4-7 7-13ZM8 15q0 3 3 3"/>',
  radar: '<path d="M4 4h5l2 6h9v3h-9L8 6M3 13h18M4 21q4-10 8 0m1-2q3-7 7 2"/>',
  layers: '<path d="m12 3 10 5-10 5L2 8zm-10 9 10 5 10-5M2 16l10 5 10-5"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="4"/>',
  view: '<path d="M2 8h5l2-3h6l2 3h5v12H2z"/><circle cx="12" cy="13.5" r="3.5"/>',
  book: '<path d="M5 5a2 2 0 0 1 2-2h12v18H7a2 2 0 0 1-2-2zm0 14a2 2 0 0 1 2-2h12M9 3v14m3-9h4m-4 3h3"/>',
  time: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  next: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  back: '<path d="M21 12H4m7-7-7 7 7 7"/>',
  truck:
    '<path d="M2 5h12v11H2Zm12 4h5l3 5v2h-8"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
  retry: '<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
  rain: '<path d="M6 14a4 4 0 0 1 1-8 6 6 0 0 1 11 2 3 3 0 1 1 0 6zM6 17l-1 3m7-3-1 4m7-4-1 3"/>',
  speaker: '<path d="M3 9h4l6-5v16l-6-5H3zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="M3 9h4l6-5v16l-6-5H3zm14 1 5 5m0-5-5 5"/>',
};
export function icon(name, size = 20) {
  return (
    '<svg viewBox="0 0 24 24" aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' +
    (shapes[name] ?? '') +
    '</svg>'
  );
}

export function speaker(cls = '') {
  return (
    '<button type="button" class="speaker ' +
    cls +
    '" data-action="sound">' +
    icon('speaker', 19) +
    icon('mute', 19) +
    (cls === 'frontSound' ? '<kbd>N</kbd>' : '') +
    '</button>'
  );
}
