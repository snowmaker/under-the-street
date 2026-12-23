// Keep the long layout sweep in Node. Borrow the real text widths from
// the browser that drew the scene so the test includes kerning and
// fallback fonts on this machine. No copying of pixels from the artwork.
import { writeFileSync } from 'node:fs';
import { CARDS } from '../src/content.js';
import { LABEL } from '../src/geology.js';

export async function measureLabels(page, outdir) {
  const texts = new Set([...Object.values(LABEL), ...Object.values(CARDS).map((e) => e.t)]);
  for (const tag of Object.values(LABEL)) {
    for (let i = 0; i < 101; i++) texts.add(tag + ' · ' + (i / 10).toFixed(1) + ' ft');
  }
  for (const { t } of Object.values(CARDS)) for (let i = 2; i < 5; i++) texts.add(t + ' ×' + i);
  const widths = await page.evaluate(
    (strings) => {
      const c = document.createElement('canvas').getContext('2d');
      const sizes = {};
      for (let px = 10; px <= 16; px++) {
        c.font = 'bold ' + px + 'px monospace';
        const mono = c.measureText('M').width;
        c.font = 'bold ' + px + 'px Arial, sans-serif';
        const tags = Object.fromEntries(strings.map((t) => [t, c.measureText(t).width]));
        sizes[px] = { mono, tags };
      }
      return sizes;
    },
    [...texts],
  );
  writeFileSync(outdir + '/widths.json', JSON.stringify(widths));
  console.log(texts.size, 'exact browser text widths at each of seven type sizes.');
}
