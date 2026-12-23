// Run non-browser verification serially. The WebGL tests use the shared
// browser wrapper separately so they never start inside a running browser.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const thorough = process.argv.includes('--stress');
const suite = [
  ['pilot-motion'],
  ['pilot-framing'],
  ['short-sight'],
  ['junior-recovery'],
  ['junior-return'],
  ['autopilot', '--junior'],
  ['autopilot', '--pro'],
  ['blade-fit'],
  ['shell'],
  ['earth-volume'],
  ['earth-topology'],
  ['scoop'],
  ['midload'],
  ['soil-feedback'],
  ['contact-speed'],
  ['contact-tiers'],
  ['no-plane'],
  ['lesson-arc'],
  ['lesson-guidance'],
  ['hints'],
  ['advisor-poses'],
  ['advisor-words'],
  ['last-load'],
  ['pothole-advisor'],
  ['valve'],
  ['grade-strokes'],
  ['grade-hints'],
  ['grade-jobs'],
  ['lance'],
  ['monsoon'],
  ['radar'],
  ['echo-jobs'],
  ['crew-hints'],
  ['districts'],
  ['staging'],
  ['night-jobs'],
  ['rodeo'],
  ['sling'],
  ['autopilot', ...(thorough ? ['--stress'] : [])],
  ['journal'],
  ['foley'],
  ['sound'],
  ['impact'],
  ['arms'],
  ['site'],
  ['paint'],
  ['joysticks'],
  ['closures', ...(thorough ? ['--more'] : [])],
  ['locate-words'],
  ['crew-stand'],
  ['downpour'],
  ['briefing-camera'],
  ['streets', thorough ? '256' : '64'],
  ['section'],
  ['section-view', ...(thorough ? ['--more'] : [])],
  ['deep-street', ...(thorough ? ['--more'] : [])],
  ['cut-profile'],
  ['labels', '--strict'],
  ['reveal-coverage', '--strict', ...(thorough ? ['--more'] : [])],
  ['reveal-coverage', '--overtime', '--strict', ...(thorough ? ['--more'] : [])],
  ['uncover'],
  ['contour'],
  ['lighting'],
  ['traffic'],
  ['reflections'],
  ['skyline', '--strict'],
  ['shipyard'],
  ['hill'],
  ['city'],
  ['rowhouse'],
  ['hero'],
  ['traffic-lanes'],
  ['film-motion'],
  ['film-soil'],
  ['pacing'],
  ['shadows'],
  ['frame-cost', '--deep'],
];
// Keep long stress runs interruptible on a shared workstation. Parts
// select disjoint contiguous sets, in the same order as the full run.
const partition = process.argv.find((a) => a.startsWith('--part='));
let jobs = suite;
if (partition) {
  const values = partition.match(/^--part=(\d+)\/(\d+)$/);
  if (!values) throw new Error('Specify a test range such as --part=1/4');
  const index = Number(values[1]),
    count = Number(values[2]);
  if (index < 1 || index > count || count > suite.length)
    throw new Error('Invalid part of ' + suite.length + ' checks');
  const lo = Math.floor(((index - 1) * suite.length) / count),
    hi = Math.floor((index * suite.length) / count);
  console.log(
    'Part ' + index + ' of ' + count + ', checks ' + (lo + 1) + ' to ' + hi + ' of ' + suite.length,
  );
  jobs = suite.slice(lo, hi);
}
const stressEnv = {
  'junior-return': { APPROACHES: '17' },
  'lesson-guidance': { LESSONS: '360' },
  'grade-hints': { STREETS: '32' },
  'grade-jobs': { STREETS: '64' },
  'grade-strokes': { STROKES: '64' },
  'crew-hints': { EXTENDED: '1' },
  rodeo: { EXTENDED: '1' },
  staging: { LOTS: '6144', SWINGS: '188' },
  valve: { LOCATES: '315' },
};
const failures = [];
const start = Date.now();
for (const [id, ...args] of jobs) {
  console.log('\n# ' + id + ' ' + args.join(' '));
  const r = spawnSync(process.execPath, ['tests/' + id + '.mjs', ...args], {
    stdio: 'inherit',
    env: { ...process.env, ...(thorough ? stressEnv[id] : {}) },
  });
  if (r.status !== 0 || r.error) failures.push(id);
}
console.log(
  '\n' +
    (jobs.length - failures.length) +
    ' of ' +
    jobs.length +
    ' checks passed in ' +
    ((Date.now() - start) / 1000).toFixed(1) +
    ' s',
);
if (failures.length) {
  console.error('Failed checks', failures.join(', '));
  process.exitCode = 1;
}
