// Play exactly the same Chinatown sites four ways. Keep time lost to cave-ins,
// tipping, pumping and strike penalties in the comparison. Everything here
// is a control input for the test operator. No weather or physics overrides.
import assert from 'node:assert/strict';
import { simulation, PX, SURF, V_CRACK, TANK } from '../src/simulation.js';
import { drive } from './pilot.js';
import { potholeThenDig } from './crew.js';

const more = process.argv.includes('--more');
const count = more ? 96 : 16;
const jobs = [
  ['dry', false, {}],
  ['rain', true, {}],
  ['hold', true, { settle: 0.5 }],
  ['room', true, { clearance: 0.375 }],
];
const group = Object.fromEntries(jobs.map(([name]) => [name, []]));
let recovered = 0,
  damaged = 0;
for (let seed = more ? 1 : 65; seed <= (more ? count : 80); seed++) {
  let plan,
    baseline,
    street = {};
  for (const [name, rain, options] of jobs) {
    let trips = 0,
      drains = 0,
      delay = 0,
      first;
    const g = simulation({
      onEffect: (key) => {
        if (key === 'pour') trips++;
        if (key === 'release') drains++;
      },
      onContact: (type, o, speed) => {
        if (type === 'crack') {
          assert.equal(g.tool, 1);
          assert.ok(speed > V_CRACK);
          delay += o.strike.delay;
          first ??= {
            id: o.id,
            exposed: o.exposed,
            speed: speed / PX,
            t: s.t,
            drift: ((s.B.x - g.mouse.x) * 12) / PX,
            above: o.d - (s.B.y - SURF) / PX,
            down: g.mouse.down,
            trips,
          };
        }
      },
    });
    const s = g.load(2, { seed, rain });
    const row = [s.box, s.objs.map((o) => [o.x, o.d, o.id, o.mark?.x])];
    plan ??= row;
    assert.deepEqual(row, plan);
    g.start();
    drive(g).breakStreet();
    if (rain) {
      const start = [s.t, { ...s.B }, s.water, s.revision, s.dug.slice()];
      baseline ??= start;
      assert.deepEqual(start, baseline);
    }
    const result = potholeThenDig(g, false, options);
    assert.equal(result.marks, result.found);
    assert.ok(s.done?.ok && s.progress >= 0.85 && s.acc >= 0.92 && s.tank <= TANK);
    assert.ok(Math.abs(s.clock - (s.finishedAt * 2 + drains * 15 + delay)) < 1e-5);
    const job = {
      trips,
      drains,
      mins: s.clock,
      caves: s.caves || 0,
      cracks: s.cracks,
      scrapes: s.scrapes,
      clear: s.fines === 0,
      stars: s.stars === 3,
      fine: s.fines,
      first,
    };
    street[name] = job;
    group[name].push(job);
    if (name === 'dry') assert.ok(job.clear && job.stars);
  }
  if (seed === 79) {
    const hit = street.rain.first;
    assert.ok(hit?.id === 'fiber' && hit.exposed && hit.down && hit.trips === 4);
    assert.equal(street.rain.fine, 85000);
    assert.ok(Math.abs(hit.drift) > 1.5 && Math.abs(hit.drift) < 3);
    assert.ok(street.room.clear && street.hold.clear);
    console.log(
      'Street 79',
      hit,
      'finishes',
      Object.fromEntries(Object.entries(street).map(([k, v]) => [k, [v.mins.toFixed(1), v.fine]])),
    );
  }
  if (!street.rain.clear && street.room.clear) recovered++;
  if (street.rain.clear && !street.room.clear) damaged++;
}
for (const [name, runs] of Object.entries(group)) {
  const sum = (key) => runs.reduce((n, r) => n + Number(r[key]), 0);
  console.log(name, {
    runs: runs.length,
    clean: sum('clear'),
    cracks: sum('cracks'),
    scrapes: sum('scrapes'),
    three: sum('stars'),
    minutes: +(sum('mins') / count).toFixed(2),
    dumps: sum('trips'),
    discharges: sum('drains'),
    slides: sum('caves'),
  });
}
console.log('Cleared by leaving an extra quarter foot', recovered, 'new fines', damaged);
assert.ok(recovered > damaged);
assert.ok(group.hold.filter((s) => s.clear).length > group.rain.filter((s) => s.clear).length);
assert.ok(group.room.filter((s) => s.clear).length >= count * 0.97);
