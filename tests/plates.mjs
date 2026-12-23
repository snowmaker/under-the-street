import { plate } from '../src/plates.js';
import { CARDS } from '../src/content.js';
export async function proof(page, outdir) {
  // Place the individual cards on one sheet so stroke weight, scale and
  // readability can all be inspected without opening another browser.
  const sheet = Object.keys(CARDS)
    .map(
      (id, i) =>
        '<div><p>' +
        (i + 1) +
        ' &nbsp; ' +
        CARDS[id].t +
        '</p>' +
        plate(id)
          .replaceAll('plateShade', id + 'shade')
          .replaceAll('plateLines', id + 'lines') +
        '</div>',
    )
    .join('');
  await page.evaluate((sheet) => {
    const el = document.createElement('section');
    Object.assign(el.style, {
      background: '#f6f2e6',
      color: '#20333a',
      position: 'absolute',
      inset: 0,
      display: 'grid',
      font: 'bold 12px monospace',
      padding: '14px',
      gridTemplateColumns: 'repeat(4,1fr)',
      gap: '10px',
    });
    el.innerHTML =
      '<style>section .plate{height:123px;width:100%}section p{margin:0;border-bottom:1px solid #b7af9a;padding-bottom:4px}</style>' +
      sheet;
    document.body.append(el);
  }, sheet);
  await page.screenshot({ path: outdir + '/proof.jpg', quality: 95 });
}
