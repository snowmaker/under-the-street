// The yard has its own results and progression. Heat times are in real
// simulation seconds, independent of the work-order time scale.
export const EVENTS = [
  {
    id: 'dunk',
    name: 'Bucket dunk',
    scene: 'mission',
    order: 'Tip the basketball through the hoop.',
    intro: ['The ball rolls on the floor of the bucket. Raise it above the hoop, swing left, brake and tip.'],
    gold: 7,
    silver: 16,
  },
  {
    id: 'tires',
    name: 'Tire tower',
    scene: 'dogpatch',
    order: 'Stack three tires on the post.',
    intro: [
      'Curl over the stack to hook one tire. Raise it, swing left, let the sling settle and tip. Return to the pallet for the next tire.',
    ],
    gold: 31,
    silver: 60,
  },
  {
    id: 'pins',
    name: 'Pick a pin',
    scene: 'sunset',
    order: 'Knock the red pin off its post. Leave both white pins untouched.',
    intro: [
      'Line up between the white pins. Reach with the back of the bucket, then stop. A brush against white is a foul.',
    ],
    gold: 4,
    silver: 10,
  },
].map((e, i) => ({ ...e, heat: i + 1, kind: 'rodeo', tools: [1], clockRate: 1, par: Infinity, err: 0 }));
export const medalName = ['No medal', 'Bronze', 'Silver', 'Gold'];
export const podium = (event, seconds) => (seconds <= event.gold ? 3 : seconds <= event.silver ? 2 : 1);
export const watch = (t) => {
  const ticks = Math.round(t * 100);
  return (
    Math.floor(ticks / 6000) +
    ':' +
    String(Math.floor(ticks / 100) % 60).padStart(2, '0') +
    '.' +
    String(ticks % 100).padStart(2, '0')
  );
};
