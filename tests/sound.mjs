// Press the same keys as a live player. Listen at the boundary between
// the simulator and the WebAudio desk, before speaker or renderer timing.
import assert from 'node:assert/strict';
import { ticket, follow } from './work-player.mjs';
import { gradeBox, gradingPass, truckCycle } from './keyboard-player.mjs';
import { survey, draw, moveTool, peel } from './crew-player.mjs';
import { situation, crewCues } from '../src/sound.js';
import { TANK } from '../src/ground-tools.js';
const params = ({ s, g }, mode = 'play', cam = 'cab') => situation(s, g.tool, g.mouse, mode, cam, 0.79);
const joint = [];
const rig = ticket('free', { seed: 142 }, { onEffect: (event) => joint.push(event) });
const idle = params(rig).speed;
assert.equal(params(rig, 'intro').engine, 0);
assert.equal(params(rig, 'journal').city, 0);
assert.equal(params(rig, 'xray').section, true);
assert.equal(params(rig, 'play', 'cab').cab, true);
rig.p.press('Shift+I', 38);
const fine = params(rig).speed;
rig.p.press('I', 37);
const boost = params(rig).speed;
assert.ok(idle < fine && fine < boost && boost > 0.75);
rig.p.press('I', 122);
assert.deepEqual(joint, ['limit'], 'One limit clunk, even if the key stays down');
rig.p.press('', 130);
assert.ok(params(rig).speed < 0.02);
rig.p.press('A+S', 30);
assert.ok(params(rig).speed > 0.61);
for (const r of [rig, ticket('trust', { seed: 784 })]) {
  // A mixer cannot warn of buried utilities or read the driver's score.
  const { started, done, scene, B, tank, water, wand, scKey, maxDugY, arm, floodTo } = r.s;
  const minimal = {
    started,
    done,
    scene,
    B,
    tank,
    water,
    wand,
    scKey,
    maxDugY,
    arm: { flow: arm.flow, torque: arm.torque },
    floodTo,
  };
  assert.deepEqual(params(r), situation(minimal, r.g.tool, null, 'play', 'cab', 0.79));
}
console.log(
  'Normalized hydraulic level at idle / fine / lift',
  ...[idle, fine, boost].map((x) => x.toFixed(3)),
);
let pairs = 0,
  engraved = 0,
  blades = 0,
  under = 0,
  min = 1,
  max = 0;
for (const pilot of ['pro', 'junior'])
  for (const id of ['meet', 'grade'])
    for (const rain of [false, true])
      for (const seed of [142, 193, 551]) {
        let count = 0,
          old = -1;
        const events = [],
          audible = [];
        const desk = crewCues((name, pan, level, rate) => audible.push({ name, pan, level, rate }));
        const r = ticket(
          id,
          { seed, pilot, rain },
          {
            onEffect(k, s, v, n) {
              desk.effect(k, s, v, n);
              if (k === 'cut') {
                assert.ok(v > 0);
                assert.equal(desk.gravel(s), 1);
                if (id === 'grade') {
                  const open = s.field.changed.reduce((a, i) => a + s.field.cut[i], 0);
                  assert.equal(open - count, n, 'Count only pavement broken this tick');
                  count = open;
                  if (n > 0 && s.t - old > 0.39) {
                    assert.equal(audible.at(-1).name, 'plate');
                    old = s.t;
                    engraved++;
                  }
                  if (n === 0) under++;
                }
                blades++;
              }
              if (k === 'pour' || k === 'drop') {
                const sound = audible.at(-1);
                assert.equal(sound.name, k);
                assert.equal(Math.sign(sound.pan), s.truck.side === 'left' ? -1 : 1);
                assert.ok(sound.level > 0 && sound.rate > 0);
                events.push([k, s.t, v]);
              }
            },
          },
        );
        if (id === 'meet') follow(r);
        else gradeBox(r.s, r.p);
        assert.ok(r.s.done && r.s.spill < 1e-5);
        assert.ok(events.length >= 2 && events.length % 2 === 0);
        let previous = Infinity;
        for (let i = 0; i < events.length; i += 2) {
          const [a, ta, load] = events[i],
            [b, tb, landed] = events[i + 1];
          assert.deepEqual([a, b], ['pour', 'drop']);
          assert.ok(load > 0 && landed === load);
          const gap = tb - ta;
          assert.ok(gap > 0.13 && gap < 0.79);
          assert.ok(gap <= previous + 0.036, 'The growing mound shortens the fall');
          previous = gap;
          pairs++;
          min = Math.min(min, gap);
          max = Math.max(max, gap);
        }
      }
assert.ok(under > 100 && engraved >= 12);
console.log(
  pairs,
  'physical pour / impact pairs, flight',
  min.toFixed(3),
  '–',
  max.toFixed(3),
  's.',
  engraved,
  'asphalt sounds over',
  blades,
  'cutting ticks including',
  under,
  'on loose material',
);
const cues = [];
const recorder = () => ({ onEffect: (event) => cues.push(event) });
const test = ticket('trust', { seed: 142 }, recorder());
assert.equal(params(test).rain, 1);
survey(test.s, test.p);
assert.ok(cues.includes('scan'));
const wet = ticket('pothole', { seed: 7, rain: true }, recorder());
const { s, p } = wet;
const x = s.objs.find((o) => o.id === 'water').mark.x;
p.press('2', 1);
p.press('Space', 23);
assert.equal(s.wand.flow, 'paved');
assert.equal(s.tank, 0);
p.press('1', 2);
gradingPass(s, p, x, { altitude: -0.655 });
truckCycle(s, p);
p.press('2', 3);
moveTool(s, p, x, (s.box.z1 + s.box.z2) * 0.5);
draw(s, p, 13);
while (!s.caves && s.t < 220) p.press('', 12);
assert.ok(cues.includes('slump'));
p.press('F', 3);
assert.ok(cues.includes('release'));
const deep = s.field.changed.reduce((a, i) => (s.field.h[i] < s.field.h[a] ? i : a));
const { cellX, cellZ } = await import('../src/field.js');
moveTool(s, p, cellX(deep), cellZ(deep));
p.press('Space', 3);
assert.equal(params(wet).speed, 0);
assert.equal(params(wet).suction, 1);
assert.equal(params(wet).pump, 1);
// Empty work points let the suction switch off. Load a full tank
// with several patches of loose soil on a dry job to test its interlock.
const dry = ticket('pothole', { seed: 7, rain: false });
peel(dry.s, dry.p, { depth: 0.16 });
dry.p.press('2', 3);
const b = dry.s.box;
for (let x = b.x1 + 0.55; x < b.x2 && dry.s.tank < TANK - 1e-6; x += 0.87) {
  moveTool(dry.s, dry.p, x, (b.z1 + b.z2) * 0.5);
  dry.p.press('Space', 60 * 42);
}
assert.ok(dry.s.tank >= TANK - 1e-6);
assert.equal(params(dry).suction, 0);
console.log('Radar, storm, wall collapse, pump, full tank and tank discharge cues passed');
