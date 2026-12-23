// Photograph the playable heats for the selector. No baked scene assets
// or external art. Use the current, served standalone game.
import { playHeat } from './rodeo.mjs';
import { replayKeys } from './replay-keys.mjs';
import { browserTest } from './seat-browser.mjs';
import { writeFileSync } from 'node:fs';
const views = {
  dunk: [[2.56, 2.08, 5.62], [0.046, 0.38, 0.04], 44, -6],
  tires: [[-0.13, 1.79, 6.53], [0, -0.731, 0.06], 45, -5],
  pins: [[-3.85, 2.25, -7.14], [0.27, 0.925, 0], 37, 12],
};
const out = process.env.OUT ?? 'shots/v2-previews';
await browserTest(
  async (env) => {
    const { open, page, advance, snap } = env;
    await open('?qa&batch&level=dunk&seed=94&clean');
    for (const id of (process.env.HEATS || 'dunk tires pins').split(' ')) {
      const [offset, to, fov, at] = views[id];
      const { s, p } = playHeat(id, { seed: 94, pilot: 'junior' });
      const goal = s.rodeo.goalpost;
      const pt = (v) => [goal.x + v[0], goal.y + v[1], goal.z + v[2]];
      const cam = { name: 'course', pos: pt(offset), look: pt(to), fov };
      const seq = [];
      let frames = at < 0 ? Math.round(s.finishedAt * 60) + at : at;
      for (const step of p.track) {
        const grab = Math.min(frames, step.frames);
        if (grab < 1) break;
        seq.push({ ...step, frames: grab });
        frames -= grab;
      }
      await advance(0, false);
      await page.evaluate((job) => {
        __level(job, { seed: 94, pilot: 'junior' });
      }, id);
      await replayKeys(env, seq);
      await page.evaluate((p) => {
        __setCam(p);
      }, cam);
      const data = await page.evaluate(() => {
        __advance(0, true);
        return document.getElementById('view').toDataURL('image/webp', 0.907);
      });
      await snap(id);
      if (data.length < 18000) throw Error('WebGL framebuffer was empty');
      writeFileSync(out + '/' + id + '.webp', Buffer.from(data.split(',')[1], 'base64'));
    }
  },
  { size: '800x500', out },
);
