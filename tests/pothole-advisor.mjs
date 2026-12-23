// Use actual key edges for the skims, hose and handoff. This short
// recording can also be replayed in Chrome to check the projected pins.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { atKeys, follow, ticket } from './work-player.mjs';
import { draw, moveTool, peel, mixed } from './crew-player.mjs';
import { instructionHTML } from '../src/seat.js';
import { exposedPoint } from '../src/ground-panel.js';
import { crown, height } from '../src/field.js';
import { postLocateStrip } from '../src/paving.js';

const words = (hint) =>
  instructionHTML(hint)
    .replace(/<[^>]+>/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');

export function potholeTrace(pilot) {
  const { g, s } = ticket('pothole', { seed: 142, pilot });
  const lines = s.objs.filter((o) => s.spec.inBox.includes(o.id));
  let found = false;
  const { p } = atKeys(g, (state, tool) => {
    if (tool !== 2 || found) return;
    if (!lines.every((o) => o.exposed)) {
      assert.doesNotMatch(state.hint.prefix || '', /lines found/i);
      return;
    }
    assert.equal(state.hint.code, 'Digit1', 'Switch keys as soon as the last target appears');
    assert.match(words(state.hint), /lines found/i);
    found = true;
  });
  peel(s, p, { depth: pilot === 'pro' ? 0.165 : 0.126 });
  p.press('2', 8);
  const captures = [];
  // The seed puts both lines in reach of their visible paint.
  for (const id of ['gas', 'water']) {
    const line = s.objs.find((o) => o.id === id);
    assert.equal(exposedPoint(s, line), undefined);
    moveTool(s, p, line.mark.x, (s.box.z1 + s.box.z2) / 2);
    p.press('Space', 60);
    assert.equal(s.hint.code, 'Space');
    assert.match(words(s.hint), /Hold Space.*blast.*vacuum.*soil/i);
    assert.ok(words(s.hint).split(' ').length <= 8);
    if (id === 'gas') captures.push([p.duration, 'blast']);
    draw(s, p, 29);
    p.press('', 3);
    assert.ok(line.exposed && line.method === 'wand');
    const point = exposedPoint(s, line);
    assert.equal(point.y, crown(line, point.x));
    assert.ok(height(s.field, point.x, point.z) <= point.y + 0.04);
    if (id === 'gas') {
      assert.doesNotMatch(words(s.hint), /lines found/i);
      assert.notEqual(s.hint.code, 'Digit1', 'Water still needs locating');
      assert.equal(postLocateStrip(s), undefined);
    }
  }
  assert.ok(found);
  assert.equal(s.hint.code, 'Digit1');
  assert.equal(s.cracks + s.touches + s.scrapes, 0);
  assert.ok(
    s.objs.some((o) => !o.exposed && !o.find),
    'An outside utility stays buried',
  );
  p.press('', 300);
  assert.equal(s.hint.code, 'Digit1', 'Keep the instruction visible through a long pause');
  captures.push([p.duration, 'found']);
  return { g, s, p, captures };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const pilot of ['pro', 'junior']) {
    const { s, p, g } = potholeTrace(pilot);
    const cue = words(s.hint);
    assert.match(cue, /lines found.*Press 1 for the excavator/i);
    assert.ok(cue.split(' ').length <= 8, cue);
    const strip = postLocateStrip(s);
    assert.ok(strip && strip.x > s.box.x1 && strip.x < s.box.x2);
    assert.ok(strip.z >= s.box.z1 && strip.z < s.box.z2);
    const exposed = s.objs.filter((o) => o.exposed && !o.find);
    assert.deepEqual(postLocateStrip({ ...s, objs: exposed }), strip, 'Ignore unlocated lines and finds');
    assert.ok(exposed.every((o) => Math.abs(strip.x - o.x) > o.r));
    const shallow = { ...exposed[0], x: strip.x, d: exposed[0].r + 0.73 };
    const alternate = postLocateStrip({ ...s, objs: [shallow, exposed[1]] });
    assert.ok(!alternate || Math.abs(alternate.x - shallow.x) > shallow.r + 1.23);
    assert.equal(postLocateStrip({ ...s, water: s.maxDugY }), undefined, 'Leave flooded cuts to the hose');
    const h = new Float32Array(s.field.h.length).fill(-0.4);
    assert.equal(postLocateStrip({ ...s, field: { ...s.field, h } }), undefined, 'Skip empty passes');
    const before = s.truckLoad;
    p.press('1', 4);
    assert.equal(g.tool, 1);
    follow({ s, p }, { max: s.t + 70, read: 22 });
    assert.ok(s.truckLoad > before + 0.002, 'A real excavator pass follows the handoff');
    assert.equal(s.touches + s.scrapes + s.cracks + s.spill, 0);
    p.press('2', 4);
    assert.equal(g.tool, 2);
    assert.doesNotMatch(words(s.hint), /lines found/i, 'The hose can be reused after acknowledgement');
    console.log(pilot, cue);
  }

  // With Space held over productive soil, a short pulse of rain
  // between two soil ticks must not briefly invite a movement key.
  {
    const { g, s } = ticket('night', { seed: 32, shift: 3, pilot: 'pro' });
    let previous,
      before,
      pulses = 0;
    mixed(
      atKeys(g, (state, tool) => {
        const now = tool === 2 && { flow: state.wand.flow, key: state.hint?.code };
        if (
          before?.flow === 'soil' &&
          previous?.flow === 'water' &&
          now?.flow === 'soil' &&
          before.key === 'Space' &&
          now.key === 'Space'
        ) {
          assert.equal(previous.key, 'Space', 'The wand is still working at ' + state.t);
          pulses++;
        }
        before = previous;
        previous = now;
      }),
      { bulk: 0, detail: false },
    );
    assert.ok(s.done?.ok && pulses > 0);
    console.log(pulses, 'brief water pulses during soil work, no changes of key.');
  }

  // Real wet work and Night Shift also require every target, including
  // the unpainted duct. Anonymous radar returns alone cannot qualify.
  for (const [id, opts] of [
    ['trust', { seed: 142 }],
    ['night', { seed: 2, shift: 7 }],
  ]) {
    const { g, s } = ticket(id, opts);
    let seen = false;
    mixed(
      atKeys(g, (state, tool) => {
        if (tool !== 2 || state.done) return;
        const h = state.hint;
        if (h.code === 'Space') assert.match(h.text, /blast.*vacuum/i);
        if (!h.prefix || !/lines found/i.test(h.prefix)) return;
        assert.equal(h.code, 'Digit1');
        assert.ok(s.spec.inBox.every((name) => s.objs.some((o) => o.id === name && o.exposed)));
        seen = true;
      }),
      { bulk: 0, detail: false },
    );
    assert.ok(seen, id + ' missed the handoff');
    console.log(id, s.spec.inBox.length, 'target lines confirmed');
  }
}
