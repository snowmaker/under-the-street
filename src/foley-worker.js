// Build PCM on a short-lived worker so starting a shift stays responsive.
// No resource is fetched. Even the worker source is part of the HTML.
import { sample, soundNames } from './foley.js';
for (const name of soundNames.filter((n) => n !== 'market').concat('market')) {
  const data = sample(name);
  self.postMessage({ name, data }, [data.buffer]);
}
self.close();
