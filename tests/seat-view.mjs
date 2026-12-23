import { browserTest } from './seat-browser.mjs';
// name:level:camera:key+key/seconds,key/seconds:pilot:seed:district:weather
// Capture the last keys while held, with every preceding stroke released.
const cases = process.argv.slice(2);
if (!cases.length) cases.push('start:meet:cab', 'lift:meet:cab:i/0.53', 'turn:free:chase:a/0.62');
await browserTest(async ({ page, open, advance, hold, snap, info }) => {
  await open('?qa&batch&level=' + (process.env.START || 'meet') + (process.env.CLEAN ? '&clean' : ''));
  for (const q of cases) {
    const [
      id,
      level = 'meet',
      cam = 'cab',
      steps = '',
      mode = 'pro',
      seed = '142',
      scene = '',
      weather = '',
    ] = q.split(':');
    if (level === 'title') {
      await page.evaluate(() => __batch(() => __level('meet', { title: true, start: false })));
    } else {
      await advance(0);
      await page.evaluate(
        ({ level, mode, seed, scene, weather, cam }) => {
          __level(level, {
            seed: +seed,
            pilot: mode,
            scene,
            cam,
            ...(weather ? { rain: weather === 'rain', fog: weather === 'fog' } : {}),
          });
        },
        { level, mode, seed, scene, weather, cam },
      );
      const commands = steps.split(',').filter(Boolean);
      for (const [i, instruction] of commands.entries()) {
        const [key, sec] = instruction.split('/');
        if (sec === undefined) await page.keyboard.press(key);
        else await hold(key, +sec, false, i !== commands.length - 1);
      }
      await page.evaluate((cam) => __batch(() => __setCam(cam)), cam);
    }
    const state = await info();
    console.log(id, state.cam, state.pose, state.hint, state.tris, state.calls, state.load, state.truck);
    await snap(id, Number(process.env.QUALITY || 94));
    const last = steps.split(',').at(-1)?.split('/')[0];
    for (const key of last ? last.split('+') : []) await page.keyboard.up(key);
  }
});
