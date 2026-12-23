import assert from 'node:assert/strict';
import { sample, sampleRate, loopLengths, soundNames } from '../src/foley.js';
const bank = new Set();
let bytes = 0;
const start = performance.now();
for (const n of soundNames) {
  const t = performance.now(),
    data = sample(n),
    elapsed = performance.now() - t;
  let peak = 0,
    square = 0,
    change = 0,
    bias = 0;
  for (let i = 0; i < data.length; i++) {
    peak = Math.max(peak, Math.abs(data[i]));
    square += data[i] * data[i];
    bias += data[i];
    if (i) change += (data[i] - data[i - 1]) ** 2;
  }
  bytes += data.byteLength;
  const rms = Math.sqrt(square / data.length),
    seam = Math.abs(data[0] - data.at(-1)),
    slope = Math.sqrt(change / data.length);
  if (process.argv.includes('--detail'))
    console.log(
      n,
      (data.length / sampleRate).toFixed(2) + 's',
      elapsed.toFixed(2) + 'ms',
      'peak',
      peak.toFixed(3),
      'rms',
      rms.toFixed(3),
      'seam',
      seam.toFixed(3),
      'step',
      slope.toFixed(3),
      'bias',
      (bias / data.length).toFixed(5),
    );
  assert.ok(Number.isFinite(peak) && peak <= 1 && peak > 0.24 && rms > 0.012, n);
  assert.ok(Math.abs(bias / data.length) < 0.013, n);
  assert.ok(seam < 5 * slope + 0.001, n + ' loop jump');
  if (loopLengths[n]) assert.ok(rms < 0.41 && rms > 0.052, n);
  assert.equal(data, sample(n));
  assert.ok(!bank.has(data));
  bank.add(data);
}
console.log(
  bank.size,
  'procedural sources,',
  Object.keys(loopLengths).length,
  'continuous loops,',
  (bytes / 1e6).toFixed(2),
  'MB at runtime,',
  (performance.now() - start).toFixed(0),
  'ms for full bank. Levels and all seams within bounds.',
);

// A subsiding bank rolls in. The sharp onset belongs to utility damage
// and to a load landing against steel. Check time, not just peak volume.
function power(name, start, end) {
  const portion = sample(name).subarray(Math.round(start * sampleRate), Math.round(end * sampleRate));
  return portion.reduce((sum, value) => sum + value * value, 0) / portion.length;
}
assert.ok(power('slump', 0, 0.08) * 6 < power('slump', 0.24, 0.36));
for (const key of ['crack', 'drop', 'burst']) {
  assert.ok(power(key, 0, 0.08) > power(key, 0.24, 0.36), key);
}
