import assert from 'node:assert/strict';
export async function checkOverlays(page, entry) {
  const result = await page.evaluate(() => {
    const s = __state(),
      legend = document.querySelector('#legend'),
      aim = document.querySelector('#display');
    const alpha = (canvas, x, y, w, h) => {
      const ctx = canvas.getContext('2d');
      const data = ctx.getImageData(x, y, w, h).data;
      let n = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i]) n++;
      return n;
    };
    const tip = document.querySelector('.objective').getBoundingClientRect().bottom;
    const bed = document.querySelector('#bed');
    return {
      mode: s.mode,
      xray: s.xray,
      legend: !!legend.getClientRects().length,
      aim: !!aim.getClientRects().length,
      count: alpha(legend, 0, 0, legend.width, legend.height),
      leftInk: alpha(
        aim,
        0,
        Math.floor(aim.height * 0.29),
        Math.floor(aim.width * 0.093),
        Math.floor(aim.height * 0.59),
      ),
      markerOffset: bed.getClientRects().length ? bed.getBoundingClientRect().top - tip : null,
    };
  });
  assert.equal(result.xray, result.mode === 'xray', entry);
  assert.equal(result.legend, result.xray, entry);
  assert.equal(result.aim, !result.xray, entry);
  if (result.xray) assert(result.count > 6000, entry + ' missing labels');
  else {
    assert.equal(result.count, 0, entry + ' residual label pixels in fresh shift');
    assert.equal(result.leftInk, 0, entry + ' residual geological strata pixels in working HUD');
    if (result.markerOffset != null)
      assert(result.markerOffset > 5, entry + ' dump marker overlaps objective');
  }
  console.log('Legend separation', entry, result);
}
