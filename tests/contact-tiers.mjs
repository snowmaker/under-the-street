// Drive the same Mission crossing three ways in each seat. The only
// inputs after selecting each ticket are keyboard edges. The optional
// browser pass also inspects the actual dial and Web Audio sources.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ticket } from './work-player.mjs';
import { replayKeys } from './replay-keys.mjs';
import { sample, sampleRate, soundNames } from '../src/foley.js';

const levels = { touch: 0.58, scrape: 0.57, crack: 1.03 };
const colors = { touch: 'rgb(118, 231, 164)', scrape: 'rgb(255, 208, 80)', crack: 'rgb(255, 119, 96)' };
const dip = [
  ['K', 50],
  ['', 90],
];
const steps = [
  ['pro', 86, 'touch', [...dip, ['Shift+D', 180]]],
  ['pro', 86, 'scrape', [...dip, ['D', 28], ['Shift+D', 180]]],
  ['pro', 86, 'crack', [...dip, ['D', 180]]],
  ['junior', 2, 'touch', [['Shift+K', 440]]],
  ['junior', 2, 'scrape', [['K', 144]]],
  [
    'junior',
    2,
    'crack',
    [
      ['K', 28],
      ['K+D', 134],
    ],
  ],
];
function hit([pilot, seed, tier, keys]) {
  const cues = [];
  const r = ticket(
    'feel',
    { pilot, seed },
    { onContact: (type, o, speed) => cues.push([type, o.id, speed]) },
  );
  for (const [k, n] of keys) r.p.press(k, n);
  r.release();
  const { s } = r;
  assert.equal(s.impact?.part, 'teeth');
  assert.equal(s.impact?.type, tier);
  assert.equal(s.impact.id, 'gas');
  assert.deepEqual(cues, [[tier, 'gas', s.peak]]);
  assert.equal(s.impact.speed, s.peak);
  const bands = pilot === 'pro' ? [1.6, 3.6] : [2.4, 5.4];
  const v = s.peak;
  assert.equal(tier, v < bands[0] ? 'touch' : v < bands[1] ? 'scrape' : 'crack');
  assert.equal(s.fines, { touch: 0, scrape: 1000, crack: 50000 }[tier]);
  assert.equal(s.scrapes, +(tier === 'scrape'));
  assert.equal(s.cracks, +(tier === 'crack'));
  assert.equal(s.touches, +(tier === 'touch'));
  assert.ok(s.done.ok);
  // The node driver exits a hold on first contact. Replaying its entire
  // requested hold in the browser can advance past the 1.72 s reveal.
  const frames = Math.round(s.finishedAt * 60);
  const beforeLast = r.p.track.slice(0, -1).reduce((n, hold) => n + hold.frames, 0);
  const last = r.p.track.at(-1);
  assert.ok(frames > beforeLast && frames <= beforeLast + last.frames);
  last.frames = frames - beforeLast;
  return { pilot, seed, tier, r, bands, v };
}
function wav(file, raw, rate) {
  const bytes = Buffer.from(raw, 'base64');
  const h = Buffer.alloc(44);
  h.write('RIFF');
  h.writeUInt32LE(36 + bytes.length, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(2, 22);
  h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(4 * rate, 28);
  h.writeUInt16LE(4, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(bytes.length, 40);
  let max = 0;
  for (let i = 0; i < bytes.length; i += 2) max = Math.max(max, Math.abs(bytes.readInt16LE(i)));
  assert.ok(max > 1000 && max < 32767);
  writeFileSync(file, Buffer.concat([h, bytes]));
  return max;
}
async function inBrowser(env) {
  const { page, open, advance, snap, errors, out } = env;
  // Observe the game graph without rerouting or replacing any source.
  await page.addInitScript(() => {
    const dest = new WeakMap();
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (...args) {
      dest.set(this, args[0]);
      return connect.apply(this, args);
    };
    window.monitor = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const value = start.apply(this, args);
      if (!this.loop && this.context instanceof AudioContext && this.buffer) {
        const f = this.buffer.getChannelData(0);
        const gain = dest.get(this);
        const pan = dest.get(gain);
        let sum = 0;
        for (let i = 0; i < f.length; i++) sum += f[i] * f[i];
        window.monitor.push({
          frames: f.length,
          rate: this.buffer.sampleRate,
          context: this.context.state,
          pitch: this.playbackRate.value,
          gain: gain?.gain?.value,
          pan: pan?.pan?.value,
          rms: Math.sqrt(sum / f.length),
          signature: Array.from({ length: 23 }, (_, i) => f[Math.floor(((i + 0.33) * f.length) / 23)]),
        });
      }
      return value;
    };
  });
  await open('?qa&audio&batch&menu&seed=86');
  await page.keyboard.press('Enter');
  await page.waitForFunction((n) => {
    const a = __audioStatus();
    return a.ready === n && a.active && a.state === 'running' && !a.muted;
  }, soundNames.length);
  const records = [];
  let current = 'pro';
  for (const entry of steps) {
    const { pilot, seed, tier, r, bands, v } = hit(entry);
    if (current !== pilot) {
      await page.keyboard.press('m');
      current = pilot;
    }
    await advance(0, false);
    const before = await page.evaluate(
      ({ seed, tier }) => {
        __level('feel', { seed });
        return { index: monitor.length, count: __audioStatus().counts[tier] || 0, pilot: __state().pilot };
      },
      { seed, tier },
    );
    assert.equal(before.pilot, pilot);
    await replayKeys(env, r.p.track);
    await advance(0.21, true);
    const res = await page.evaluate(
      ({ tier, before }) => {
        const s = __state();
        const q = (id) => document.getElementById(id);
        const meter = q('teeth-speed');
        return {
          state: s.mode,
          pilot: s.pilot,
          device: s.drive.device,
          contact: s.impact,
          peak: s.peak,
          meter: meter.checkVisibility({ checkOpacity: true }),
          label: q('live-speed').innerText,
          color: getComputedStyle(q('live-speed')).color,
          pin: getComputedStyle(q('high-water')).backgroundColor,
          peakAt: parseFloat(q('high-water').style.left),
          needleAt: parseFloat(q('dial-needle').style.left),
          band: q('dial').title,
          prompt: q('next-key').dataset.hit,
          audio: __audioStatus().counts[tier] - before.count,
          sounds: monitor.slice(before.index),
        };
      },
      { tier, before },
    );
    assert.equal(res.pilot, pilot);
    assert.equal(res.device, 'keys');
    assert.equal(res.contact.type, tier);
    assert.equal(res.contact.part, 'teeth');
    assert.ok(Math.abs(res.contact.speed - v) < 1e-6);
    assert.equal(res.state, 'play', 'The dial must be observed before the report opens');
    assert.ok(res.meter && res.prompt === tier, JSON.stringify({ ...res, sounds: undefined }));
    assert.equal(res.label, v.toFixed(1));
    assert.equal(res.color, colors[tier]);
    assert.equal(res.pin, colors[tier]);
    assert.equal(res.peakAt, res.needleAt);
    assert.ok(Math.abs(res.peakAt - Math.min(100, (v * 25) / bands[0])) < 0.006);
    assert.ok(bands.every((b) => res.band.includes(b + ' ft/s')));
    assert.equal(res.audio, 1);
    const expected = sample(tier);
    const sound = res.sounds.find(
      (s) =>
        s.frames === expected.length &&
        s.rate === sampleRate &&
        s.signature.every(
          (val, i) => Math.abs(val - expected[Math.floor(((i + 0.33) * expected.length) / 23)]) < 1e-5,
        ),
    );
    assert.ok(sound, 'Missing Web Audio source ' + tier + ' ' + res.sounds.map((s) => s.frames));
    assert.equal(sound.context, 'running');
    assert.ok(sound.rms > 0.001 && sound.gain > 0.1 && sound.pitch > 0.95 && sound.pitch < 1.05);
    const strength = sound.gain / levels[tier];
    assert.ok(Math.abs(strength - (0.868 + 0.171 * Math.min(v / 7.25, 1))) < 1e-6);
    const file = pilot + '-' + tier;
    if (process.env.CAPTURE) await snap(file);
    // Export the isolated cue through the existing stereo trailer mixer
    // with the same pitch, pan and level measured at this collision.
    const pcm = await page.evaluate((event) => __renderAudio(event), {
      duration: 0.25 + sound.frames / sound.rate / sound.pitch,
      events: [[0.05, tier, sound.pan, strength, sound.pitch]],
      rate: sampleRate,
    });
    const peak = wav(join(out, file + '.wav'), pcm, sampleRate);
    await advance(1.18, 'hud');
    const held = await page.evaluate(() => [__state().peak, document.getElementById('live-speed').innerText]);
    assert.ok(Math.abs(held[0] - v) < 1e-6);
    assert.equal(held[1], res.label);
    const { signature, ...audio } = sound;
    records.push({
      pilot,
      seed,
      tier,
      keys: r.p.track,
      ftPerSecond: v,
      label: res.label,
      color: res.color,
      dial: res.peakAt,
      peak,
      audio,
    });
    console.log(
      pilot,
      tier,
      v.toFixed(3),
      'ft/s',
      res.peakAt + '%',
      res.color,
      sound.frames,
      'samples, RMS',
      sound.rms.toFixed(3),
      'peak held',
    );
    await advance(0.6, 'hud');
  }
  assert.deepEqual(errors, []);
  writeFileSync(join(out, 'contacts.json'), JSON.stringify(records, null, 2) + '\n');
}
if (process.argv.includes('--browser')) {
  const { browserTest } = await import('./seat-browser.mjs');
  await browserTest(inBrowser, { local: true });
} else {
  const results = steps.map(hit);
  const [p, a, c] = results;
  for (const row of [a, c])
    assert.ok(
      Math.hypot(row.r.s.tip.x - p.r.s.tip.x, row.r.s.tip.y - p.r.s.tip.y, row.r.s.tip.z - p.r.s.tip.z) <
        0.025,
    );
  console.log(results.map((x) => x.pilot + ' ' + x.tier + ' ' + x.v.toFixed(3) + ' ft/s').join(' · '));
}
