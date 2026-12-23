// Under the Street: Pilot Seat prototype. 3D excavator, ISO/SAE twin-stick controls, heightfield digging.
import * as THREE from "./vendor/three.module.min.js";

const $ = s => document.querySelector(s);
const canvas = $("#gl");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
scene.background = new THREE.Color("#9cc7ea"); scene.fog = new THREE.Fog("#cfe2ef", 40, 120);
const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 400);

// ---------- light ----------
scene.add(new THREE.HemisphereLight("#dbeeff", "#6b5a44", 0.9));
const sun = new THREE.DirectionalLight("#fff1d6", 2.4); sun.position.set(-14, 22, 10); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70 }); sun.shadow.bias = -0.0005;
scene.add(sun);

// ---------- textures ----------
function noiseTex(base, var1, n = 256, specks) { const c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d"); g.fillStyle = base; g.fillRect(0, 0, n, n);
  for (let i = 0; i < n * n / 6; i++) { const v = Math.random(); g.fillStyle = `rgba(${v > .5 ? "255,255,255" : "0,0,0"},${Math.random() * var1})`; g.fillRect(Math.random() * n, Math.random() * n, 1.5, 1.5); }
  if (specks) for (let i = 0; i < specks; i++) { g.fillStyle = `rgba(30,30,30,${.2 + Math.random() * .3})`; g.beginPath(); g.arc(Math.random() * n, Math.random() * n, 1 + Math.random() * 2.5, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; }
const asphaltTex = noiseTex("#3a3b3f", .18, 256, 300); asphaltTex.repeat.set(10, 10);
const sidewalkTex = noiseTex("#a9a59c", .12); sidewalkTex.repeat.set(20, 2);

// ---------- street + backdrop ----------
const streetMat = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: .92 });
for (const [x0, x1, z0, z1] of [[-40, 1.5, -11, 11], [11.5, 40, -11, 11], [1.5, 11.5, -11, -4], [1.5, 11.5, 4, 11]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), streetMat); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, -0.002, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m); }
for (const s of [-1, 1]) { const sw = new THREE.Mesh(new THREE.BoxGeometry(80, .18, 4), new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: .9 })); sw.position.set(0, .09, s * 13); sw.receiveShadow = true; scene.add(sw); }
const houseCols = ["#e9c46a", "#e76f51", "#2a9d8f", "#f4a3b4", "#8ecae6", "#f1faee", "#b5838d", "#90be6d"];
for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const w = 6 + Math.random() * 1.5, h = 7 + Math.random() * 4; const x = -36 + i * 6.6;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w - .2, h, 7), new THREE.MeshStandardMaterial({ color: houseCols[(i * 3 + (s > 0 ? 1 : 0)) % houseCols.length], roughness: .8 }));
  m.position.set(x, h / 2, s * 18.5); m.castShadow = m.receiveShadow = true; scene.add(m);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(w * .72, 2, 4), new THREE.MeshStandardMaterial({ color: "#5c4b44" })); roof.position.set(x, h + 1, s * 18.5); roof.rotation.y = Math.PI / 4; scene.add(roof);
  for (let k = 0; k < 2; k++) { const win = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.8, .1), new THREE.MeshStandardMaterial({ color: "#2b3a4a", roughness: .2, metalness: .3 })); win.position.set(x - 1.4 + k * 2.8, h * .6, s * 18.5 - s * 3.55); scene.add(win); }
  if (i % 3 === 1) { const palm = new THREE.Group(); const tr = new THREE.Mesh(new THREE.CylinderGeometry(.15, .25, 8, 8), new THREE.MeshStandardMaterial({ color: "#7a5a3a" })); tr.position.y = 4; palm.add(tr);
    for (let k = 0; k < 7; k++) { const fr = new THREE.Mesh(new THREE.ConeGeometry(.35, 3, 4), new THREE.MeshStandardMaterial({ color: "#3f7d3a" })); fr.position.y = 8; fr.rotation.z = 1.9; fr.rotation.y = k / 7 * Math.PI * 2; fr.translateY(1.3); palm.add(fr); }
    palm.position.set(x + 3.3, 0, s * 14.6); palm.traverse(o => o.castShadow = true); scene.add(palm); } }
// cones
const coneMat = new THREE.MeshStandardMaterial({ color: "#ff6a1a", roughness: .6 });
for (const [x, z] of [[7, -4.4], [7, 4.4], [-3.5, 4.4], [2.5, 4.5], [9, 0]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(.22, .7, 16), coneMat); c.position.set(x, .35, z); c.castShadow = true; scene.add(c); }

// ---------- heightfield dig zone ----------
const ZX = 10, ZZ = 8, CELL = 0.1, NX = ZX / CELL, NZ = ZZ / CELL, ZX0 = 1.5, ZZ0 = -ZZ / 2; // zone spans x∈[1.5,11.5], z∈[-4,4]
const H = new Float32Array((NX + 1) * (NZ + 1)); // height at vertices (0 = street)
const ASPH = 0.12;
const zoneGeo = new THREE.PlaneGeometry(ZX, ZZ, NX, NZ); zoneGeo.rotateX(-Math.PI / 2); zoneGeo.translate(ZX0 + ZX / 2, 0, 0);
const zcol = new Float32Array(zoneGeo.attributes.position.count * 3); zoneGeo.setAttribute("color", new THREE.BufferAttribute(zcol, 3));
const dirtTex = noiseTex("#ffffff", .35, 256, 120); dirtTex.repeat.set(5, 4);
const zoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, map: dirtTex });
const zone = new THREE.Mesh(zoneGeo, zoneMat); zone.receiveShadow = true; zone.castShadow = true; scene.add(zone);
// vertex index mapping: PlaneGeometry rows go along z (after rotate): index = iz*(NX+1)+ix with x increasing, z from -ZZ/2 → +ZZ/2? rotateX(-pi/2) maps plane y(+) → -z, so row 0 = z=-ZZ/2.
function vi(ix, iz) { return iz * (NX + 1) + ix; }
const cAsph = new THREE.Color("#3a3b3f"), cBase = new THREE.Color("#6d6a63"), cFill = new THREE.Color("#8a6a45"), cDeep = new THREE.Color("#5e4630"), cSpoil = new THREE.Color("#9a7650");
const spoilMask = new Uint8Array(H.length);
function colorAt(i) { const h = H[i]; if (spoilMask[i] && h > 0.02) return cSpoil; if (h > -0.005) return cAsph; if (h > -ASPH) return cBase; const t = Math.min(1, -h / 2); return cFill.clone().lerp(cDeep, t); }
function refreshZone(x0 = 0, x1 = NX, z0 = 0, z1 = NZ) { const p = zoneGeo.attributes.position;
  for (let iz = Math.max(0, z0); iz <= Math.min(NZ, z1); iz++) for (let ix = Math.max(0, x0); ix <= Math.min(NX, x1); ix++) { const i = vi(ix, iz); p.setY(i, H[i]); const c = colorAt(i); zcol[i * 3] = c.r; zcol[i * 3 + 1] = c.g; zcol[i * 3 + 2] = c.b; }
  p.needsUpdate = true; zoneGeo.attributes.color.needsUpdate = true; normalsDirty = true; }
let normalsDirty = true;
function hAt(x, z) { const fx = (x - ZX0) / CELL, fz = (z - ZZ0) / CELL; if (fx < 0 || fz < 0 || fx > NX || fz > NZ) return 0; const ix = Math.min(NX - 1, Math.floor(fx)), iz = Math.min(NZ - 1, Math.floor(fz)); const tx = fx - ix, tz = fz - iz;
  const a = H[vi(ix, iz)], b = H[vi(ix + 1, iz)], c = H[vi(ix, iz + 1)], d = H[vi(ix + 1, iz + 1)]; return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz; }

// dig box (white paint) + gas pipe + paint
const BOX = { x0: 2.7, x1: 5.2, z0: -1.3, z1: 1.3 };
function paintLine(x0, z0, x1, z1, col, w = .07) { const len = Math.hypot(x1 - x0, z1 - z0); const m = new THREE.Mesh(new THREE.PlaneGeometry(len, w), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(z1 - z0, x1 - x0); m.position.set((x0 + x1) / 2, .012, (z0 + z1) / 2); scene.add(m); return m; }
const paint = [];
function paintBox() { paint.push(paintLine(BOX.x0, BOX.z0, BOX.x1, BOX.z0, "#fff"), paintLine(BOX.x0, BOX.z1, BOX.x1, BOX.z1, "#fff"), paintLine(BOX.x0, BOX.z0, BOX.x0, BOX.z1, "#fff"), paintLine(BOX.x1, BOX.z0, BOX.x1, BOX.z1, "#fff")); }
let PIPE = null; const pipeMesh = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, ZZ - .2, 20), new THREE.MeshStandardMaterial({ color: "#f2c40f", roughness: .45, metalness: .1 }));
pipeMesh.rotation.x = Math.PI / 2; pipeMesh.castShadow = true; scene.add(pipeMesh);
let pipePaint = [];
function placePipe(seedX) { const x = seedX ?? (BOX.x0 + .8 + Math.random() * (BOX.x1 - BOX.x0 - 1.6)); const depth = 0.9 + Math.random() * 0.4; PIPE = { x, y: -depth, r: .11, hit: false, touched: false, exposed: false };
  pipeMesh.position.set(x, -depth, 0); pipeMesh.material.color.set("#f2c40f");
  pipePaint.forEach(m => scene.remove(m)); pipePaint = []; const off = (Math.random() * 2 - 1) * .35; PIPE.paintX = x + off;
  for (let z = -3.6; z < 3.6; z += .9) pipePaint.push(paintLine(x + off, z, x + off, z + .5, "#f2c40f", .09));
  const lbl = makeLabel("GAS", "#f2c40f"); lbl.position.set(x + off, .02, -3.9); pipePaint.push(lbl); scene.add(lbl); }
function makeLabel(text, col) { const c = document.createElement("canvas"); c.width = 128; c.height = 48; const g = c.getContext("2d"); g.fillStyle = col; g.font = "900 40px Inter, Arial"; g.textAlign = "center"; g.fillText(text, 64, 40);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(.9, .34), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; return m; }

// ---------- truck ----------
const truck = new THREE.Group(); const yel = new THREE.MeshStandardMaterial({ color: "#e8a317", roughness: .55, metalness: .15 });
const grey = new THREE.MeshStandardMaterial({ color: "#2e3238", roughness: .6 });
{ const cab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.7, 2.2), new THREE.MeshStandardMaterial({ color: "#d8dde3", roughness: .5 })); cab.position.set(0, 1.5, 2.4); truck.add(cab);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.92, .7, 1.2), new THREE.MeshStandardMaterial({ color: "#1d2a36", roughness: .1, metalness: .5 })); glass.position.set(0, 1.9, 2.5); truck.add(glass);
  const bed = new THREE.Group(); const t = .08, L = 3.6, Wd = 2.1, Hh = .9;
  for (const [w, h, d, x, y, z] of [[Wd, t, L, 0, 0, 0], [t, Hh, L, -Wd / 2, Hh / 2, 0], [t, Hh, L, Wd / 2, Hh / 2, 0], [Wd, Hh, t, 0, Hh / 2, -L / 2], [Wd, Hh, t, 0, Hh / 2, L / 2]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), yel); m.position.set(x, y, z); bed.add(m); }
  bed.position.set(0, 1.05, -.8); truck.add(bed); truck.userData.bed = bed;
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.6, .4, 6), grey); chassis.position.set(0, .75, .6); truck.add(chassis);
  for (const z of [-2, -.9, 2.6]) for (const x of [-.95, .95]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.48, .48, .35, 18), new THREE.MeshStandardMaterial({ color: "#111", roughness: .9 })); w.rotation.z = Math.PI / 2; w.position.set(x, .48, z); truck.add(w); } }
const dirtInBed = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#8a6a45", roughness: 1, map: dirtTex })); dirtInBed.scale.set(.01, .01, .01); dirtInBed.position.set(0, 1.12, -.8); truck.add(dirtInBed);
truck.position.set(-.5, 0, -4.7); truck.rotation.y = -Math.PI / 2; truck.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); scene.add(truck);
const BED = new THREE.Box3(); let truckLoad = 0;
function bedBox() { const b = truck.userData.bed; b.updateWorldMatrix(true, true); BED.setFromObject(b); BED.max.y += 1.2; return BED; }

// ---------- excavator ----------
const EX = { pos: new THREE.Vector3(0, 0, 0) };
const ex = new THREE.Group(); scene.add(ex);
const under = new THREE.Group(); ex.add(under);
for (const s of [-1, 1]) { const tr = new THREE.Mesh(new THREE.BoxGeometry(2.6, .55, .5), new THREE.MeshStandardMaterial({ color: "#1c1d20", roughness: .9 })); tr.position.set(0, .3, s * .85); under.add(tr);
  for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .52, 12), grey); r.rotation.x = Math.PI / 2; r.position.set(-1 + i * .5, .25, s * .85); under.add(r); } }
const deck = new THREE.Mesh(new THREE.BoxGeometry(1.4, .3, 1.2), grey); deck.position.y = .65; under.add(deck);
const house = new THREE.Group(); house.position.y = .8; ex.add(house);
{ const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, .75, 1.9), yel); body.position.set(-.35, .38, 0); house.add(body);
  const cw = new THREE.Mesh(new THREE.BoxGeometry(.5, .7, 1.85), yel); cw.position.set(-1.25, .5, 0); house.add(cw);
  const cabFrame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.35, .95), new THREE.MeshStandardMaterial({ color: "#2b3036", roughness: .4 })); cabFrame.position.set(.15, 1.4, .45); house.add(cabFrame);
  const glassM = new THREE.MeshStandardMaterial({ color: "#9cc4dc", roughness: .05, metalness: .2, transparent: true, opacity: .18 });
  const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(1.07, 1.2, .97), glassM); cabGlass.position.set(.15, 1.42, .45); house.add(cabGlass);
  cabFrame.visible = false; house.userData.cab = [cabFrame];
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.15, .07, 1.05), yel); roof.position.set(.15, 2.1, .45); house.add(roof); house.userData.roof = roof;
  for (const [x, z] of [[-.35, -.02], [.65, -.02], [-.35, .92], [.65, .92]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.06, 1.35, .06), grey); p.position.set(x, 1.42, z); house.add(p); } }
const armMat = yel;
const boomG = new THREE.Group(); house.add(boomG); boomG.position.set(.7, .7, -.25);
const L1 = 2.7, L2 = 1.6, L3 = .62;
const boomMesh = new THREE.Mesh(new THREE.BoxGeometry(L1, .26, .24), armMat); boomMesh.position.x = L1 / 2; boomG.add(boomMesh);
const stickG = new THREE.Group(); stickG.position.x = L1; boomG.add(stickG);
const stickMesh = new THREE.Mesh(new THREE.BoxGeometry(L2, .2, .18), armMat); stickMesh.position.x = L2 / 2; stickG.add(stickMesh);
const cyl1 = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 1.6, 10), new THREE.MeshStandardMaterial({ color: "#d9dde2", metalness: .8, roughness: .25 })); cyl1.rotation.z = Math.PI / 2; cyl1.position.set(L1 * .45, -.22, 0); boomG.add(cyl1);
const bucketG = new THREE.Group(); bucketG.position.x = L2; stickG.add(bucketG);
{ const bm = new THREE.MeshStandardMaterial({ color: "#4a4e55", roughness: .5, metalness: .4 });
  const back = new THREE.Mesh(new THREE.BoxGeometry(L3, .06, .62), bm); back.position.set(L3 / 2, -.14, 0); bucketG.add(back);
  const s1 = new THREE.Mesh(new THREE.BoxGeometry(L3, .32, .04), bm); s1.position.set(L3 / 2, 0, .3); bucketG.add(s1); const s2 = s1.clone(); s2.position.z = -.3; bucketG.add(s2);
  for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(.04, .14, 6), new THREE.MeshStandardMaterial({ color: "#c9ccd1", metalness: .7, roughness: .3 })); t.rotation.z = -Math.PI / 2; t.position.set(L3 + .05, -.1, -.24 + i * .12); bucketG.add(t); } }
const bucketDirt = new THREE.Mesh(new THREE.SphereGeometry(.28, 12, 8), new THREE.MeshStandardMaterial({ color: "#8a6a45", roughness: 1, map: dirtTex })); bucketDirt.position.set(L3 * .45, .02, 0); bucketDirt.scale.set(1, .01, 1); bucketG.add(bucketDirt);
ex.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
// world basis: house yaw psi; arm in house local x (forward) / y (up). Excavator faces +x.
const J = { // joint state: angle, rate (rad/s)
  swing: { a: 0, v: 0, max: .7, lo: -Math.PI, hi: Math.PI }, boom: { a: .55, v: 0, max: .72, lo: -.55, hi: 1.05 },
  stick: { a: -1.85, v: 0, max: .9, lo: -2.65, hi: -.55 }, bucket: { a: -1.1, v: 0, max: 1.3, lo: -2.7, hi: .65 } };
function applyPose() { house.rotation.y = J.swing.a; boomG.rotation.z = J.boom.a; stickG.rotation.z = J.stick.a; bucketG.rotation.z = J.bucket.a; }
const _v = new THREE.Vector3();
function tipWorld(out = new THREE.Vector3()) { bucketG.updateWorldMatrix(true, false); return out.set(L3 + .1, -.1, 0).applyMatrix4(bucketG.matrixWorld); }
function bucketCenterWorld(out = new THREE.Vector3()) { return out.set(L3 * .45, 0, 0).applyMatrix4(bucketG.matrixWorld); }
function bucketAbsAngle() { return J.boom.a + J.stick.a + J.bucket.a; } // angle of bucket axis vs house-forward, in arm plane

// ---------- input ----------
const keys = {}; addEventListener("keydown", e => { keys[e.code] = true; if (["Space", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault(); onKey(e); });
addEventListener("keyup", e => keys[e.code] = false);
const vstick = { L: { x: 0, y: 0, id: null }, R: { x: 0, y: 0, id: null } };
for (const side of ["L", "R"]) { const el = $("#stick" + side), knob = el.querySelector(".knob");
  const upd = e => { const r = el.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } vstick[side].x = x; vstick[side].y = y; };
  el.addEventListener("pointerdown", e => { vstick[side].id = e.pointerId; el.setPointerCapture(e.pointerId); upd(e); });
  el.addEventListener("pointermove", e => { if (vstick[side].id === e.pointerId) upd(e); });
  const rel = () => { vstick[side].id = null; vstick[side].x = vstick[side].y = 0; }; el.addEventListener("pointerup", rel); el.addEventListener("pointercancel", rel); }
const kAx = { L: { x: 0, y: 0 }, R: { x: 0, y: 0 } };
function ramp(cur, target, dt) { const k = target === 0 ? 10 : 3.2; return cur + (target - cur) * Math.min(1, k * dt); }
let pattern = "ISO", fine = false;
function readSticks(dt) { const fineK = (keys.ShiftLeft || keys.ShiftRight) ? .2 : 1;
  const tLx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), tLy = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0);
  const tRx = ((keys.KeyL || keys.ArrowRight) ? 1 : 0) - ((keys.KeyJ || keys.ArrowLeft) ? 1 : 0), tRy = ((keys.KeyK || keys.ArrowDown) ? 1 : 0) - ((keys.KeyI || keys.ArrowUp) ? 1 : 0);
  kAx.L.x = ramp(kAx.L.x, tLx * fineK, dt); kAx.L.y = ramp(kAx.L.y, tLy * fineK, dt); kAx.R.x = ramp(kAx.R.x, tRx * fineK, dt); kAx.R.y = ramp(kAx.R.y, tRy * fineK, dt);
  let L = { x: kAx.L.x + vstick.L.x, y: kAx.L.y + vstick.L.y }, R = { x: kAx.R.x + vstick.R.x, y: kAx.R.y + vstick.R.y };
  const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g) : null;
  if (gp) { const dz = v => Math.abs(v) < .12 ? 0 : (v - Math.sign(v) * .12) / .88; L.x += dz(gp.axes[0]); L.y += dz(gp.axes[1]); R.x += dz(gp.axes[2] ?? 0); R.y += dz(gp.axes[3] ?? 0); $("#gp").textContent = "🎮 gamepad connected"; }
  const cl = v => Math.max(-1, Math.min(1, v)); L.x = cl(L.x); L.y = cl(L.y); R.x = cl(R.x); R.y = cl(R.y);
  return { L, R }; }
function mapControls(L, R) { // returns joint commands -1..1
  // ISO: L x=swing, L y=stick (fwd = out/away), R y=boom (fwd = down), R x=bucket (left = curl in, right = dump)
  // SAE: swaps boom and stick hands
  const stickIn = pattern === "ISO" ? L.y : R.y, boomIn = pattern === "ISO" ? R.y : L.y;
  return { swing: -L.x, stick: -stickIn, boom: boomIn, bucket: R.x }; }

// ---------- sim state ----------
const S = { load: 0, cap: 0.11, clock: 0, cracks: 0, scrapes: 0, touches: 0, fines: 0, speed: 0, peak: 0, peakT: 0, last: "", mission: null, done: false, dumps: 0, spill: 0 };
const tipPrev = new THREE.Vector3(); tipWorld(tipPrev);
function zoneIdx(x, z) { return [Math.round((x - ZX0) / CELL), Math.round((z - ZZ0) / CELL)]; }
function dig(tip, dt) { // returns true if blocked
  const h = hAt(tip.x, tip.z); if (tip.y >= h - 0.01) return false;
  if (tip.x < ZX0 + .2 || tip.x > ZX0 + ZX - .2 || tip.z < ZZ0 + .2 || tip.z > ZZ0 + ZZ - .2) return true; // outside zone: hard ground
  const a3 = bucketAbsAngle();
  if (S.load >= S.cap - 1e-4) { toast("Bucket's full. Curl it in, lift, and swing to the truck."); return true; }
  // bucket width across arm: perpendicular to house forward
  const psi = J.swing.a; const px = -Math.sin(psi), pz = -Math.cos(psi); // lateral in world (house local z)
  const fxw = Math.cos(psi), fzw = -Math.sin(psi);
  let removed = 0; const [cx, cz] = zoneIdx(tip.x, tip.z); const R = 5;
  for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) { const ix = cx + dx, iz = cz + dz; if (ix < 1 || iz < 1 || ix >= NX || iz >= NZ) continue;
    const wx = ZX0 + ix * CELL - tip.x, wz = ZZ0 + iz * CELL - tip.z; const lat = Math.abs(wx * px + wz * pz), lon = wx * fxw + wz * fzw; if (lat > .31 || lon > .05 || lon < -.28) continue;
    const i = vi(ix, iz); const target = tip.y + Math.max(0, -lon) * .15; if (H[i] > target) { removed += (H[i] - target) * CELL * CELL; H[i] = target; } }
  if (removed > 0) { const room = S.cap - S.load; S.load = Math.min(S.cap, S.load + removed); if (removed > room) S.spill += removed - room; refreshZone(cx - R - 1, cx + R + 1, cz - R - 1, cz + R + 1); dirtPuff(tip);
    checkExpose(); }
  return false; }
function dropDirt(at, vol) { // over truck?
  const bb = bedBox(); if (bb.containsPoint(at)) { truckLoad += vol; const k = Math.min(1, truckLoad / 1.2); dirtInBed.scale.set(.95 * Math.sqrt(k + .02), .7 * k + .01, 1.7 * Math.sqrt(k + .02)); return "truck"; }
  const [cx, cz] = zoneIdx(at.x, at.z); if (cx < 1 || cz < 1 || cx >= NX || cz >= NZ) return "lost";
  const R = 5; let wsum = 0; const w = []; for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) { const d = Math.hypot(dx, dz) / R; if (d > 1) continue; const ww = 1 - d; w.push([cx + dx, cz + dz, ww]); wsum += ww; }
  for (const [ix, iz, ww] of w) { if (ix < 1 || iz < 1 || ix >= NX || iz >= NZ) continue; const i = vi(ix, iz); H[i] += vol * ww / wsum / (CELL * CELL); spoilMask[i] = 1; }
  refreshZone(cx - R - 1, cx + R + 1, cz - R - 1, cz + R + 1); return "ground"; }
function pipeContact(tip, speed) { if (!PIPE) return false; const dx = tip.x - PIPE.x, dy = tip.y - PIPE.y; if (Math.hypot(dx, dy) > PIPE.r + .05) return false;
  const fts = speed * 3.281; const now = performance.now(); if (PIPE.cool && now - PIPE.cool < 700) return true; if (fts < .1 && PIPE.touched) return true; PIPE.cool = now; PIPE.touched = true; PIPE.exposed = true;
  if (fts > 3.6 && !PIPE.hit) { PIPE.hit = true; S.cracks++; S.fines += 50000; S.clock += 120; pipeMesh.material.color.set("#ff5a3c"); gasBurst(); shake(.6); toast(`CRACK at ${fts.toFixed(1)} ft/s. Gas line broken (+2 hrs, −$50,000). Feather the stick near paint.`, 5); }
  else if (fts > 1.6) { S.scrapes++; S.fines += 1000; shake(.2); toast(`Scrape at ${fts.toFixed(1)} ft/s (−$1,000). Slower next time.`, 4); }
  else { S.touches++; toast(`Gentle touch at ${fts.toFixed(1)} ft/s. You felt the gas line before you broke it.`, 4); }
  S.peak = Math.max(S.peak, fts); S.peakT = 2; missionEvent("pipe"); return true; }
function checkExpose() { if (!PIPE || PIPE.exposed) return; let n = 0, k = 0; for (let z = -1.5; z <= 1.5; z += .25) { k++; if (hAt(PIPE.x, z) < PIPE.y + PIPE.r + .03) n++; } if (n >= 2) { PIPE.exposed = true; toast("There it is: the gas line. Now touch it gently with the teeth.", 4); } }

// ---------- particles ----------
const parts = []; const pGeo = new THREE.SphereGeometry(.04, 5, 4);
const pMat = new THREE.MeshStandardMaterial({ color: "#7d5f3f", roughness: 1 });
function dirtPuff(p, n = 2) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(pGeo, pMat); m.position.copy(p); m.userData.v = new THREE.Vector3((Math.random() - .5) * 1.2, 1 + Math.random() * 1.2, (Math.random() - .5) * 1.2); m.userData.l = .8; scene.add(m); parts.push(m); } }
function gasBurst() { const mm = new THREE.MeshBasicMaterial({ color: "#f8f3c0", transparent: true, opacity: .5 }); for (let i = 0; i < 60; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.12 + Math.random() * .2, 6, 5), mm); m.position.set(PIPE.x, PIPE.y + .1, (Math.random() - .5) * 2); m.userData.v = new THREE.Vector3((Math.random() - .5) * 2, 2 + Math.random() * 4, (Math.random() - .5) * 2); m.userData.l = 2 + Math.random(); m.userData.gas = 1; scene.add(m); parts.push(m); } }
let shakeT = 0; function shake(t) { shakeT = Math.max(shakeT, t); }

// ---------- missions ----------
const rings = []; const ringMat = new THREE.MeshBasicMaterial({ color: "#5fd0ff", transparent: true, opacity: .75 });
function ringAt(p, hint) { const m = new THREE.Mesh(new THREE.TorusGeometry(.35, .045, 10, 32), ringMat.clone()); m.position.copy(p); m.userData.hint = hint; scene.add(m); rings.push(m); return m; }
function fkWith(abs) { const save = {}; for (const k in J) save[k] = J[k].a; for (const k in abs) J[k].a = THREE.MathUtils.clamp(abs[k], J[k].lo, J[k].hi); applyPose(); const p = tipWorld(); for (const k in J) J[k].a = save[k]; applyPose(); return p; }
function clearRings() { rings.forEach(r => scene.remove(r)); rings.length = 0; }
const MISSIONS = [
 { id: "sticks", name: "1 · Meet the sticks", sub: "One function at a time",
   intro: "Fly the bucket teeth through each blue ring. Each one needs mostly one control. Watch the joystick diagram: it lights up the hand you need.",
   setup() { clearRings(); this.steps = [
      [{ boom: .97 }, "RIGHT stick back (↓ or K) = BOOM UP"],
      [{ swing: -.9 }, "LEFT stick right (D) = SWING RIGHT"],
      [{ stick: -1.0 }, "LEFT stick forward (W) = STICK OUT"],
      [{ bucket: -2.1, boom: .4 }, "Two at once: RIGHT stick left (← or J) = CURL IN, and forward (↑ or I) = BOOM DOWN"]];
     this.i = 0; this.spawn(); },
   spawn() { clearRings(); const st = this.steps[this.i]; if (!st) return; const p = fkWith(st[0]);
     ringAt(p, st[1]); this.tgt = st[0]; const r = rings[0]; r.lookAt(r.position.clone().add(new THREE.Vector3(Math.cos(J.swing.a), 0, -Math.sin(J.swing.a)))); setHint(st[1]); },
   tick() { const r = rings[0]; if (!r) return; r.position.copy(fkWith(this.tgt)); r.lookAt(r.position.clone().add(new THREE.Vector3(Math.cos(J.swing.a), 0, -Math.sin(J.swing.a))));
     const ok = Object.keys(this.tgt).every(k => Math.abs(J[k].a - this.tgt[k]) < .08); if (ok) { clearRings(); this.i++; ding(); if (this.i >= this.steps.length) finish("You can fly the bucket. Next: two hands at once."); else setTimeout(() => this.spawn(), 250); } } },
 { id: "load", name: "2 · Fill the truck", sub: "Two hands together",
   intro: "Dig in the white box and load 3 full buckets into the dump truck on your left. Curl the bucket in so the dirt stays in. Swing left, then open the bucket over the bed.",
   setup() { clearRings(); this.start = truckLoad; setHint("Dig: stick in (S) while booming down. Then curl in (←), boom up (↓), swing left (A)."); },
   tick() { const n = Math.floor((truckLoad - this.start) / (S.cap * .8)); $("#mprog").textContent = `Truck loads: ${Math.min(3, n)} / 3`; if (n >= 3) finish("Three loads in the truck. That's a real cycle."); } },
 { id: "gas", name: "3 · Find the gas line", sub: "All three functions, with feel",
   intro: "The yellow paint marks a gas line about 3–4 ft down, give or take a foot. Dig toward it and touch it gently with the teeth. Watch the speed gauge: green = touch, yellow = scrape, red = crack.",
   setup() { clearRings(); setHint("Fast in open dirt, feather near the paint. Hold Shift for fine control."); },
   tick() { }, event(e) { if (e === "pipe" && PIPE.touched) finish(PIPE.hit ? "You found it… the hard way. Try again and feather the last foot." : "You found the gas line by feel. That's the job."); } },
 { id: "free", name: "Free dig", sub: "Sandbox", intro: "No goals. Dig, load, practice. Press R to reset the street.", setup() { clearRings(); setHint("Free dig: try the SAE pattern, or a gamepad."); }, tick() { } }
];
let M = null;
function startMission(i) { M = MISSIONS[i]; S.done = false; $("#mname").textContent = M.name; $("#msub").textContent = M.sub; $("#mintro").textContent = M.intro; $("#mprog").textContent = ""; $("#mdone").style.display = "none";
  document.querySelectorAll(".mbtn").forEach((b, k) => b.classList.toggle("on", k === i)); M.setup(); }
function missionEvent(e) { if (M && M.event && !S.done) M.event(e); }
function finish(msg) { if (S.done) return; S.done = true; $("#mdone").style.display = "block"; $("#mdone").innerHTML = `<b>✓ ${msg}</b><br><span>${MISSIONS.indexOf(M) < 2 ? `<button class="btn prim" onclick="window.__mission(${MISSIONS.indexOf(M) + 1})">Next lesson →</button>` : ""}</span>`; clearRings(); ding(); }
window.__mission = i => startMission(i);

// ---------- audio ----------
let AC = null, eng = null; function audio() { if (AC) return; try { AC = new AudioContext(); const o = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter(); o.type = "sawtooth"; o.frequency.value = 42; f.type = "lowpass"; f.frequency.value = 260; g.gain.value = .035; o.connect(f).connect(g).connect(AC.destination); o.start(); eng = { o, g, f }; } catch (e) { } }
addEventListener("pointerdown", audio, { once: true }); addEventListener("keydown", audio, { once: true });
function ding() { if (!AC) return; const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(.08, AC.currentTime); g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + .35); o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + .4); }

// ---------- HUD ----------
let toastT = 0; function toast(m, t = 3) { $("#toast").textContent = m; $("#toast").style.opacity = 1; toastT = t; }
function setHint(h) { $("#hint").textContent = h; }
const jcv = $("#joy"), jg = jcv.getContext("2d");
function drawJoy(L, R) { const W = jcv.width, Hh = jcv.height; jg.clearRect(0, 0, W, Hh); const lab = pattern === "ISO" ? { Ly: ["STICK OUT", "STICK IN"], Ry: ["BOOM DOWN", "BOOM UP"] } : { Ly: ["BOOM DOWN", "BOOM UP"], Ry: ["STICK OUT", "STICK IN"] };
  const pad = (cx, ax, title, ylab, xlab, keys) => { const r = 52; jg.strokeStyle = "rgba(255,255,255,.35)"; jg.lineWidth = 2; jg.beginPath(); jg.arc(cx, 78, r, 0, 7); jg.stroke();
    jg.fillStyle = "rgba(255,255,255,.08)"; jg.fill(); const kx = cx + ax.x * r * .8, ky = 78 + ax.y * r * .8; const act = Math.hypot(ax.x, ax.y) > .08;
    jg.fillStyle = act ? "#f3d27a" : "#c9cdd3"; jg.beginPath(); jg.arc(kx, ky, 14, 0, 7); jg.fill();
    jg.font = "700 10px Inter, Arial"; jg.textAlign = "center"; const hi = (v, s) => (Math.sign(v) === s && Math.abs(v) > .08) ? "#f3d27a" : "rgba(255,255,255,.75)";
    jg.fillStyle = hi(ax.y, -1); jg.fillText(ylab[0], cx, 78 - r - 8); jg.fillStyle = hi(ax.y, 1); jg.fillText(ylab[1], cx, 78 + r + 16);
    jg.textAlign = "right"; jg.fillStyle = hi(ax.x, -1); jg.fillText(xlab[0], cx - r - 6, 82); jg.textAlign = "left"; jg.fillStyle = hi(ax.x, 1); jg.fillText(xlab[1], cx + r + 6, 82);
    jg.textAlign = "center"; jg.fillStyle = "rgba(255,255,255,.5)"; jg.fillText(title + " · " + keys, cx, 162); };
  pad(115, L, "LEFT HAND", lab.Ly, ["SWING L", "SWING R"], "W A S D"); pad(W - 115, R, "RIGHT HAND", lab.Ry, ["CURL IN", "DUMP"], "I J K L / arrows"); }
function hud(dt) { const fts = S.speed * 3.281; S.peakT -= dt; const show = S.peakT > 0 ? S.peak : fts; const pct = Math.min(1, show / 6);
  $("#gneedle").style.left = (pct * 100) + "%"; $("#gval").textContent = show.toFixed(1) + " ft/s" + (S.peakT > 0 ? " (impact)" : ""); $("#gneedle").style.background = show > 3.6 ? "#ff5a3c" : show > 1.6 ? "#f3d27a" : "#7dff9a";
  for (const sd of ["L", "R"]) { const kn = document.querySelector("#stick" + sd + " .knob"); if (kn) kn.style.transform = `translate(${vstick[sd].x * 34}px, ${vstick[sd].y * 34}px)`; }
  $("#loadbar").style.width = (S.load / S.cap * 100) + "%";
  const t = 23 * 60 + S.clock / 60 * 0 + S.clock; // seconds→game minutes handled below
  $("#stats").textContent = `cracks ${S.cracks} · scrapes ${S.scrapes} · touches ${S.touches} · fines $${S.fines.toLocaleString()} · truck ${truckLoad.toFixed(2)} m³`;
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $("#toast").style.opacity = 0; } }

// ---------- camera ----------
let camMode = "cab"; const camOrbit = { yaw: .9, pitch: .45, dist: 10 };
function updateCamera(dt) { const psi = J.swing.a; const fwd = new THREE.Vector3(Math.cos(psi), 0, -Math.sin(psi));
  if (camMode === "cab") { const eye = new THREE.Vector3(.1, 1.78, .52).applyMatrix4(house.matrixWorld); const tip = tipWorld(); const look = eye.clone().add(fwd.clone().multiplyScalar(4)).setY(.2); look.lerp(tip, .45);
    camera.position.lerp(eye, Math.min(1, dt * 12)); const cur = camera.userData.look || look.clone(); cur.lerp(look, Math.min(1, dt * 6)); camera.userData.look = cur; camera.lookAt(cur); camera.fov = 70; }
  else { const c = new THREE.Vector3(4, 0, 0); const p = new THREE.Vector3(Math.cos(camOrbit.yaw) * Math.cos(camOrbit.pitch), Math.sin(camOrbit.pitch), Math.sin(camOrbit.yaw) * Math.cos(camOrbit.pitch)).multiplyScalar(camOrbit.dist).add(c);
    camera.position.lerp(p, Math.min(1, dt * 6)); camera.lookAt(c); camera.fov = 55; }
  if (shakeT > 0) { shakeT -= dt; camera.position.x += (Math.random() - .5) * .06; camera.position.y += (Math.random() - .5) * .06; }
  camera.updateProjectionMatrix(); house.userData.cab.forEach(m => m.visible = camMode !== "cab"); house.userData.roof.visible = camMode !== "cab"; }
let drag = null; canvas.addEventListener("pointerdown", e => { if (camMode === "orbit") drag = { x: e.clientX, y: e.clientY }; }); addEventListener("pointerup", () => drag = null);
addEventListener("pointermove", e => { if (!drag) return; camOrbit.yaw += (e.clientX - drag.x) * .005; camOrbit.pitch = Math.max(.1, Math.min(1.3, camOrbit.pitch + (e.clientY - drag.y) * .005)); drag = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener("wheel", e => { camOrbit.dist = Math.max(5, Math.min(22, camOrbit.dist + e.deltaY * .01)); });

function onKey(e) { if (e.code === "KeyC") setCam(camMode === "cab" ? "orbit" : "cab"); if (e.code === "KeyP") setPattern(pattern === "ISO" ? "SAE" : "ISO"); if (e.code === "KeyR") reset(); }
function setCam(m) { camMode = m; $("#bcam").textContent = m === "cab" ? "🎥 Outside view (C)" : "🪑 Cab view (C)"; }
function setPattern(p) { pattern = p; $("#bpat").textContent = `Pattern: ${p} (P)`; toast(p === "ISO" ? "ISO pattern: left hand = swing + stick, right hand = boom + bucket. Most of the world." : "SAE pattern: left hand = swing + boom, right hand = stick + bucket. Common on US backhoes.", 4); }
$("#bcam").onclick = () => setCam(camMode === "cab" ? "orbit" : "cab"); $("#bpat").onclick = () => setPattern(pattern === "ISO" ? "SAE" : "ISO"); $("#breset").onclick = () => reset();
document.querySelectorAll(".mbtn").forEach((b, k) => b.onclick = () => { reset(true); startMission(k); });

function reset(keepMission) { H.fill(0); spoilMask.fill(0); refreshZone(); truckLoad = 0; dirtInBed.scale.set(.01, .01, .01); Object.assign(S, { peak: 0, peakT: 0, load: 0, cracks: 0, scrapes: 0, touches: 0, fines: 0, clock: 0, spill: 0 });
  J.swing.a = 0; J.boom.a = .55; J.stick.a = -1.85; J.bucket.a = -1.1; for (const k in J) J[k].v = 0; applyPose(); placePipe(); if (!keepMission && M) M.setup(); }

// ---------- main loop ----------
let last = performance.now(); const tipNow = new THREE.Vector3(); let nAcc = 0;
function step(dt) {
  const { L, R } = readSticks(dt); const cmd = mapControls(L, R); drawJoy(L, R);
  const prev = {}; for (const k in J) prev[k] = J[k].a;
  for (const k in J) { const j = J[k]; const target = cmd[k] * j.max; j.v += (target - j.v) * Math.min(1, dt / .22); j.a = Math.max(j.lo, Math.min(j.hi, j.a + j.v * dt)); if (j.a === j.lo || j.a === j.hi) j.v *= .5; }
  applyPose(); tipWorld(tipNow); const sp = tipNow.distanceTo(tipPrev) / Math.max(1e-4, dt);
  let blocked = false;
  if (pipeContact(tipNow, sp)) blocked = true; else if (dig(tipNow, dt)) blocked = true;
  if (!blocked && tipNow.y < -0.02) { const bc = bucketCenterWorld(); if (PIPE && Math.hypot(bc.x - PIPE.x, bc.y - PIPE.y) < PIPE.r + .14) blocked = pipeContact(bc, sp) || true; }
  if (tipNow.y < hAt(tipNow.x, tipNow.z) - .08) blocked = true;
  if (blocked) { for (const k in J) { J[k].a = prev[k]; J[k].v *= .1; } applyPose(); tipWorld(tipNow); }
  S.speed = blocked ? 0 : sp; tipPrev.copy(tipNow);
  // spill / dump by bucket orientation (abs angle near -pi = curled, opening up)
  const a3 = bucketAbsAngle(); const open = THREE.MathUtils.clamp((a3 + 1.75) / 1.0, 0, 1); // 0 = held, 1 = fully dumping
  if (S.load > 0 && open > 0) { const rate = S.cap * 1.6 * open * dt; const v = Math.min(S.load, rate); S.load -= v; const at = bucketCenterWorld(); at.y -= .2; const res = dropDirt(at, v);
    if (Math.random() < .5) dirtPuff(at, 1); if (res === "truck" && S.load <= 1e-4) { S.dumps++; toast("Load in the truck. Swing back for the next bite.", 2.5); } }
  bucketDirt.scale.y = Math.max(.01, S.load / S.cap); bucketDirt.visible = S.load > .002;
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.userData.l -= dt; p.userData.v.y -= (p.userData.gas ? -0.5 : 9.8) * dt; p.position.addScaledVector(p.userData.v, dt); if (p.userData.gas) p.scale.multiplyScalar(1 + dt * .6); if (p.userData.l <= 0 || p.position.y < -3) { scene.remove(p); parts.splice(i, 1); } }
  if (M) M.tick(dt);
  if (eng) { const act = Math.abs(cmd.swing) + Math.abs(cmd.boom) + Math.abs(cmd.stick) + Math.abs(cmd.bucket); eng.o.frequency.value = 42 + act * 14; eng.f.frequency.value = 260 + act * 500; eng.g.gain.value = .03 + act * .012; }
  hud(dt);
}
function frame(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; step(dt); updateCamera(dt);
  nAcc += dt; if (normalsDirty && nAcc > .12) { zoneGeo.computeVertexNormals(); normalsDirty = false; nAcc = 0; }
  renderer.render(scene, camera); requestAnimationFrame(frame); }
function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
new ResizeObserver(resize).observe(canvas); resize();
paintBox(); reset(true); startMission(0); applyPose(); requestAnimationFrame(frame);
// test hooks
window.__pilot = { rings, J, S, keys, vstick, step, tip: () => tipWorld().toArray(), pipe: () => PIPE, truck: () => truckLoad, mission: () => M && M.id, setCam, startMission, setPattern, render: () => renderer.render(scene, camera), cam: updateCamera };
