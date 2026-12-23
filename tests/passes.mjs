// Observe the WebGL calls in a QA tab. Three's per-frame counters reset
// after its shadow pass, so the ordinary __tris counter omits these draws.
import assert from 'node:assert/strict';
import { launchBrowser } from './browser-launch.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';

const out = process.env.OUT || 'shots/passes';
mkdirSync(out, { recursive: true });
const browser = await launchBrowser();
try {
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('request', (r) => {
    if (!r.isNavigationRequest() && !r.url().startsWith('data:')) errors.push(r.url());
  });
  await page.addInitScript(() => {
    const api = WebGL2RenderingContext.prototype;
    let target = null,
      width = 0;
    const wrap = (name, before) => {
      const original = api[name];
      api[name] = function (...args) {
        before(...args);
        return original.apply(this, args);
      };
    };
    wrap('bindFramebuffer', (mode, next) => {
      if (mode !== 0x8ca8) target = next;
    });
    wrap('viewport', (x, y, w) => {
      width = w;
    });
    function record(mode, count, instances = 1) {
      if (!window.passes) return;
      const id = target ? (width === 2048 ? 'sun' : width === 1024 ? 'light' : 'reflected') : 'screen';
      const info = (passes[id] ??= { calls: 0, triangles: 0 });
      info.calls++;
      if (mode === 4) info.triangles += (count * instances) / 3;
    }
    wrap('drawArrays', (mode, first, count) => record(mode, count));
    wrap('drawElements', (mode, count) => record(mode, count));
    wrap('drawArraysInstanced', (mode, first, count, instances) => record(mode, count, instances));
    wrap('drawElementsInstanced', (mode, count, type, offset, instances) => record(mode, count, instances));
  });
  await page.goto('http://127.0.0.1:8793/index.html?qa&batch&seed=142&level=grade');
  const results = [];
  const stage = async (name, ...args) => {
    const row = await page.evaluate(
      ({ name, args }) => {
        window.passes = {};
        const start = performance.now();
        __batch(() => {
          if (typeof args[0] === 'string') __level(args[0], args[1]);
          else __sim(args[0], args[1]);
          if (args[2]) __setCam(args[2]);
        });
        const work = performance.now() - start;
        const { t, cam, tip, revision, tool } = __state();
        return {
          name,
          cam,
          t,
          tool,
          revision,
          ft: tip.fore,
          height: tip.y,
          ms: Math.round(work),
          passes: window.passes,
          tris: __tris,
          calls: __calls,
        };
      },
      { name, args },
    );
    results.push(row);
    const { screen, reflected, sun, light } = row.passes;
    assert.equal(screen.triangles + (reflected?.triangles || 0), row.tris);
    assert.equal(screen.calls + (reflected?.calls || 0), row.calls);
    console.log(
      name,
      screen.triangles,
      reflected?.triangles || 0,
      'shadow',
      sun?.triangles || 0,
      light?.triangles || 0,
    );
    if (process.env.IMAGES?.split(' ').includes(name))
      await page.screenshot({ path: out + '/' + name + '.jpg', quality: 94, animations: 'disabled' });
  };
  if (!process.env.RAIN_ONLY) {
    await stage('sunset', 'meet', { seed: 193, pilot: 'pro' });
    await stage('still', 0.05, '');
    await stage('same', 0);
    await stage('lift', 0.76, 'I');
    await stage('grade', 'grade', { seed: 142, pilot: 'pro' }, 'chase');
    // The visible operator breathes in chase view. Even with the arm at
    // rest, advancing time moves a shadow caster. Check the identical
    // frame separately, then advance time with the operator hidden in cab.
    await stage('breathing', 0.05, '');
    await stage('grade2', 0, '');
    await stage('gradeCab', 0, '', 'cab');
    await stage('gradeCabIdle', 0.05, '');
    await stage('gradeChase', 0, '', 'chase');
    await stage('dig', 0.74, 'K');
    await stage('pull', 0.18, 'Shift+S+K');
    await stage('hold', 1.85, '');
    await stage('held', 0.05, '');
  }
  await stage('rain', 'trust', { seed: 784, pilot: 'pro' }, 'cab');
  await stage('rain2', 0.05, '');
  await stage('rain3', 0.05, '');
  await stage('lower', 0.48, 'K');
  await stage('radar', 0.3, { tool: 3, keys: 'D' });
  await stage('scan', 0.25, 'Space');
  await stage('wand', 0.52, { tool: 2, keys: 'W' });
  await stage('vacuum', 0.11, 'Shift+A+Space');
  if (!process.env.RAIN_ONLY) {
    await stage('night', 'pothole', { seed: 99, pilot: 'junior' }, 'chase');
    await stage('night2', 0.35, 'D');
    await stage('reveal', 0, null, 'deep');
    await stage('reveal2', 0.05);
  }
  if (process.env.HILL) {
    await stage('hill', 'night', { seed: 440, scene: 'russian', shift: 6, rain: true, cam: 'cab' });
    await stage('hill2', 0.15);
  }
  writeFileSync(out + '/passes.json', JSON.stringify(results, null, 2));
  const pass = (name) => results.find((r) => r.name === name)?.passes;
  assert(pass('rain').light && pass('rain').sun);
  assert(!pass('rain3').light && !pass('rain3').sun);
  assert(pass('rain3').reflected, 'mirror remains live');
  assert(pass('lower').sun && pass('lower').light, 'the moving boom casts shadows');
  assert(pass('vacuum').sun && pass('vacuum').light, 'moving operator casts a fresh shadow');
  if (!process.env.RAIN_ONLY) {
    assert(!pass('same').sun && !pass('still').sun && !pass('grade2').sun);
    assert(!pass('grade2').light && !pass('gradeCabIdle').sun && !pass('gradeCabIdle').light);
    assert(pass('breathing').sun && pass('breathing').light, 'the visible operator moves');
    assert(pass('gradeCab').sun && pass('gradeChase').sun, 'camera changes show or hide the operator');
    assert(pass('lift').sun && pass('dig').sun);
    assert(pass('night2').sun && pass('night2').light);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
