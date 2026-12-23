// Sample like-for-like, after all distinct neighborhoods have had a chance
// to compile their shader variants. CDP collection only runs in this probe.
import { launchBrowser } from './browser-launch.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const dir = process.env.OUT || 'work/qa';
mkdirSync(dir, { recursive: true });
const browser = await launchBrowser('--enable-precise-memory-info');
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(80000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('request', (r) => {
    if (!r.isNavigationRequest() && !/^(data|blob):/.test(r.url())) errors.push(r.url());
  });
  const cdp = await page.context().newCDPSession(page);
  await page.goto('http://127.0.0.1:8793/index.html?qa&batch');
  const tests = [
    ['grade', 'chase'],
    ['meet', 'cab'],
    ['feel', 'cab'],
    ['tires', 'cab'],
    ['pins', 'chase'],
    ['dunk', 'cab'],
    ['pothole', 'cab'],
    ['trust', 'chase'],
    ['trust', 'deep'],
    ['night', 'cab', 'dogpatch'],
    ['night', 'chase', 'russian'],
    ['night', 'xray', 'russian'],
    ...(process.env.FILM ? [['trust', 'split-hero']] : []),
    ['grade', 'chase'],
  ];
  let samples = [];
  for (let i = 0; i < (Number(process.env.LAPS) || 3); i++) {
    const lap = [];
    for (const [j, [id, cam, scene]] of tests.entries()) {
      const r = await page.evaluate(
        ({ id, cam, scene }) => {
          const t = performance.now();
          let gen;
          __batch(() => {
            __level(id, { seed: 142, shift: 4, scene });
            if (cam === 'cab' || cam === 'chase') __sim(0.83, id === 'meet' ? 'I' : 'K');
            else __sim(0.77);
            __setCam(cam);
            gen = performance.now() - t;
          });
          return {
            ms: Math.round(performance.now() - t),
            gen: Math.round(gen),
            tris: __tris,
            calls: __calls,
            reflected: __mirrorTris,
          };
        },
        { id, cam, scene },
      );
      // Include outstanding uploads. A read at a single display pixel avoids
      // full-frame readback, and resolves any deferred WebGL deletion.
      await page.evaluate(() => {
        const g = document.querySelector('#view').getContext('webgl2');
        const a = new Uint8Array(4);
        g.readPixels(1, 1, 1, 1, g.RGBA, g.UNSIGNED_BYTE, a);
        if (g.isContextLost() || g.getError()) throw Error('WebGL resource cycle failed');
      });
      await cdp.send('HeapProfiler.collectGarbage');
      const live = await page.evaluate(() => __resources());
      lap.push({ id, cam, scene, ...r, ...live });
      console.log(
        i,
        j,
        scene ?? id,
        cam,
        live.geometries,
        live.textures,
        live.programs,
        live.heap + 'M',
        r.gen + 'ms',
        r.tris,
        r.calls,
      );
    }
    samples.push(lap);
    writeFileSync(dir + '/resources.json', JSON.stringify(samples, null, 2));
  }
  const baseline = samples[0].at(-1),
    end = samples.at(-1).at(-1);
  const stable = ['geometries', 'textures', 'programs'].map((k) => [k, end[k] - baseline[k]]);
  console.log('Return to same block', Object.fromEntries(stable), 'heap delta MB', end.heap - baseline.heap);
  assert.deepEqual(errors, []);
  for (const [k, d] of stable) assert.ok(d <= 0, 'grew ' + d + ' ' + k);
  assert.ok(end.heap - baseline.heap < 6, 'retained JS objects');
} finally {
  await browser.close();
}
