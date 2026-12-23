import assert from 'node:assert/strict';
import { automobile } from '../src/traffic.js';
import { streetProfile } from '../src/city.js';
import { Batch } from '../src/geometry.js';
let checked = 0;
for (const key of ['chinatown', 'sunset', 'mission', 'russian', 'fidi', 'dogpatch']) {
  const height = streetProfile(key);
  for (const kind of ['sedan', 'hatch', 'taxi', 'van']) {
    for (let sign of [-1, 1]) {
      for (let lod of [0, 1]) {
        const F = {
          key,
          dark: key === 'chinatown' || key === 'fidi',
          dusk: key === 'dogpatch',
          rain: key === 'russian',
        };
        const { b, light, shade } = automobile(kind, 0x79525a, F, lod);
        assert.ok(b.i.length && light.i.length && shade.i.length);
        for (const g of [b, light, shade]) {
          for (const arr of [g.p, g.c, g.n, g.uv, g.i]) assert.ok(arr.every(Number.isFinite));
          assert.equal(g.p.length / 3, g.uv.length / 2);
        }
        const glass = b.uv.filter((u, i) => i % 2 === 0 && u <= -3);
        assert.ok(glass.length >= 12);
        const lot = new Batch(),
          z = sign * [35.6, 83.3][lod];
        const slope = (height(z + 1) - height(z - 1)) * 0.5;
        lot.append(b, 8.7, height(z) - 0.005, z, sign < 0 ? Math.PI : 0, slope);
        const minZ = [0, 1].map((j) => {
          let low = Infinity;
          for (let i = 0; i < lot.p.length; i += 3) {
            const zz = lot.p[i + 2];
            if (zz > z !== !!j) continue;
            low = Math.min(lot.p[i + 1] - height(zz), low);
          }
          return low;
        });
        for (let y of minZ) assert.ok(Math.abs(y) < 0.047, key + ' ' + kind + ' on ground ' + y);
        checked++;
      }
    }
  }
}
console.log(
  checked,
  'vehicle meshes with fitted glass, finite attributes, running lights and both axles on grade passed.',
);
