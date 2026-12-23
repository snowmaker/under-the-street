import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { wetAudio } from './wet-audio.mjs';
import { soundNames } from '../src/foley.js';

export function rehearsal() {
  const morning = { city: 0.91, cab: false, engine: 1 };
  const shower = { city: 0.77, rain: 0.69, cab: true, engine: 0.56, pan: 0.33 };
  const states = [
    [0, morning],
    [1.4, { ...morning, speed: 0.64, pan: -0.04 }],
    [1.82, { ...morning, speed: 0.48, cut: 0.94, pan: 0.03 }],
    [2.33, { ...morning, speed: 0.74, pan: 0.02 }],
    [2.67, { ...morning, speed: 1, pan: -0.65 }],
    [3.19, morning],
    [3.85, { ...morning, speed: 0.75, pan: -0.25 }],
    [4.21, { ...morning, speed: 0.21, cut: 0.28, pan: 0.23 }],
    [4.82, morning],
    [6.04, { ...morning, speed: 0.53, pan: 0.11 }],
    [6.32, morning],
    [7.65, { ...morning, speed: 0.97, pan: -0.23 }],
    [7.98, morning],
    [9.84, shower],
    [10.77, { ...shower, suction: 1 }],
    [11.49, { ...shower, suction: 1, pump: 1 }],
    [12.77, shower],
    [13.36, { city: 0.73, market: 1 }],
    [15.3, { city: 0.706, rain: 0.6 }],
    [16.75, { city: 0.61, rain: 0.41, section: true, water: 0.64 }],
    [18.29, {}],
  ];
  const events = [
    [0.33, 'birds', -0.24],
    [1.83, 'plate', 0.06],
    [2.979, 'pour', -0.61, 0.91, 1.08],
    [3.463, 'drop', -0.69, 0.93, 0.96],
    [4.83, 'touch', 0.19],
    [6.34, 'scrape', 0.11],
    [8, 'crack', -0.22],
    [10.04, 'scan', 0],
    [10.29, 'plunge', 0.33, 0.95, 0.971],
    [10.624, 'runoff', 0.31, 0.87, 1.03],
    [12.89, 'release', 0.46, 0.81],
    [13.92, 'bell', -0.5, 1.8],
    [15.44, 'horn', 0.65, 1.32],
    [16.74, 'section'],
    [17.29, 'clear', -0.11, 0.84],
  ];
  return { duration: 18.8, states, events };
}
function measure(pcm, start, stop) {
  let peak = 0,
    left = 0,
    right = 0;
  const a = Math.floor(start * 48000),
    b = Math.floor(stop * 48000);
  for (let i = a; i < b; i++) {
    const l = pcm.readInt16LE(i * 4) / 32768,
      r = pcm.readInt16LE(i * 4 + 2) / 32768;
    left += l * l;
    right += r * r;
    peak = Math.max(peak, Math.abs(l), Math.abs(r));
  }
  return {
    peak: +peak.toFixed(4),
    rms: +Math.sqrt((left + right) / (2 * (b - a))).toFixed(4),
    ratio: +Math.sqrt(left / right).toFixed(3),
  };
}
export async function verifySound(page, outdir) {
  const status = () => page.evaluate(() => __audioStatus());
  await page.waitForFunction((n) => __audioStatus().ready === n, soundNames.length);
  assert.ok(!(await status()).active);
  await page.keyboard.press('m');
  assert.ok((await status()).muted);
  await page.locator('button[data-action="sound"]:visible').click();
  await page.waitForFunction(() => __audioStatus().state === 'running');
  assert.ok(!(await status()).muted);
  await page.evaluate(() =>
    __batch(() => {
      const load = __level('grade', { seed: 193 });
      __sim(2.4, [
        { at: 0, ft: load.box.x1 + 0.5, depth: -1.1 },
        { at: 1.2, depth: 2.29, down: true },
        { at: 1.8, ft: load.box.x1 + 5 },
      ]);
      __sim(2.49, { ft: 5.76, depth: -3.69, down: false });
      for (const rate of [1, 4, 17]) {
        const S = __level('feel', { seed: 321 });
        __sim(1.1, { ft: S.target.x, depth: -1.2, down: false });
        __sim(6, (t) => ({ depth: Math.min(6, t * rate - 1.2), down: true }));
      }
      const downtown = __level('trust', { seed: 784 });
      const ft = downtown.box.x1 + 0.75;
      __sim(1.67, { ft, depth: -2 });
      __sim(1.3, { depth: 2.09, down: true });
      __sim(15, { depth: -1.72, down: false });
      __sim(1.29, { depth: 1.87, down: true });
      __sim(1.21, { depth: -2.18, down: false });
      __sim(0.27, { tool: 3, ft: 23.1, scan: true });
      __sim(0.24, { tool: 2, ft: 23.1, depth: 0.3, down: true });
    }),
  );
  const s = await status();
  console.log('Live mixer', s);
  for (const sound of ['touch', 'scrape', 'crack', 'plate', 'scan', 'pour', 'drop', 'plunge', 'runoff'])
    assert.ok(s.counts[sound], sound);
  for (const sound of ['idle', 'intake', 'rain', 'rainR']) assert.ok(s.loops.includes(sound), sound);
  await page.keyboard.press('m');
  assert.ok((await status()).muted);
  const overlap = await page.evaluate(() => {
    const r = document.querySelector('#radio').getBoundingClientRect();
    return ['.objective', '.toolsTop'].some((s) => {
      const b = document.querySelector(s).getBoundingClientRect();
      return b.left < r.right && b.right > r.left && r.top < b.bottom && r.bottom > b.top;
    });
  });
  assert.ok(!overlap, 'radio message obstructs status');
  await page.screenshot({ path: outdir + '/mute.jpg', quality: 91, animations: 'disabled' });
  const score = rehearsal();
  const pcm = Buffer.from(await page.evaluate((data) => __renderAudio(data), score), 'base64');
  assert.equal(pcm.length, Math.round(score.duration * 48000) * 4);
  const windows = {};
  for (const [name, a, b] of [
    ['full', 0, 18.8],
    ['idle', 0.59, 1.4],
    ['dig', 1.82, 2.29],
    ['dump', 3.29, 3.89],
    ['tap', 4.81, 4.99],
    ['scrape', 6.34, 6.71],
    ['crack', 8, 8.21],
    ['splash', 10.29, 10.61],
    ['vac', 11.54, 12.3],
    ['street', 13.61, 15.64],
  ])
    windows[name] = measure(pcm, a, b);
  console.table(windows);
  assert.ok(windows.full.peak > 0.47 && windows.full.peak < 0.998);
  assert.ok(windows.idle.rms > 0.012 && windows.idle.rms < windows.dig.rms);
  assert.ok(windows.dump.ratio > 1 && windows.vac.ratio < 1);
  assert.ok(
    windows.tap.rms > windows.idle.rms * 1.4 &&
      windows.scrape.rms > windows.idle.rms * 1.6 &&
      windows.crack.rms > windows.idle.rms * 2,
  );
  encode(pcm, outdir + '/listening-test.mp3');
  const performance = wetAudio();
  const rain = Buffer.from(await page.evaluate((data) => __renderAudio(data), performance), 'base64');
  const hit = performance.events.find(([, name]) => name === 'crack')[0];
  const strike = measure(rain, hit, hit + 0.191),
    before = measure(rain, hit - 0.253, hit - 0.063);
  const wet = measure(rain, 0, performance.duration);
  console.log('12 seconds of rain', { wet, before, strike, hit, events: performance.events.length });
  assert.ok(wet.peak < 0.997 && strike.peak > before.peak && strike.rms > before.rms);
  encode(rain, outdir + '/wet.mp3');
  writeFileSync(outdir + '/levels.json', JSON.stringify(windows, null, 2));
  console.log('Audio bank loaded, actual cues, mixer stereo, mute and dynamic range passed.');
}

function encode(pcm, path) {
  const encoded = spawnSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-f',
      's16le',
      '-ac',
      '2',
      '-ar',
      '48000',
      '-i',
      'pipe:0',
      '-codec:a',
      'libmp3lame',
      '-b:a',
      '224k',
      path,
    ],
    { input: pcm },
  );
  if (encoded.status !== 0) throw Error(encoded.stderr.toString());
}
