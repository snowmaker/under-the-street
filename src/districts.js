// The dispatcher's memory stays in this tab. Keep the district selection
// separate from gameplay and from the player's saved score and journal.
import { mkrng, nightKeys, nightRoll } from './simulation.js';

export const district = (key) => (key === 'sunsetfog' ? 'sunset' : key);
const all = new Set(nightKeys(3).map(district));

export function districtTour() {
  const completed = new Set();
  function visit(key) {
    completed.add(district(key));
    if (completed.size === all.size) completed.clear();
  }
  function draw(shift, previous, start = Math.floor(Math.random() * 4294967296)) {
    const next = nightKeys(shift).filter((k) => district(k) !== district(previous));
    const fresh = next.filter((k) => !completed.has(district(k)));
    // The two naturally wet jobs open on the third night. If the crew
    // has already seen every dry block, draw another eligible street.
    const choices = fresh.length ? fresh : next;
    // Redraw the whole ticket instead of moving utilities into a
    // different district. Replaying the accepted seed gives the same job.
    let seed = start >>> 0;
    const random = mkrng(seed ^ 0x1cd5ba71);
    for (let i = 0; i < 192; i++) {
      if (choices.includes(nightRoll(shift, mkrng(seed)).scene)) return seed;
      seed = Math.floor(random() * 4294967296);
    }
    return seed;
  }
  return { visit, draw };
}
