import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { root } from './build-imports.mjs';
import { inspectScene, requireDelivery } from './production/inspect.mjs';

const folder = process.argv[2] ?? 'Episode-Flow';
try {
  if (!/^Episode-[A-Za-z0-9_-]{1,64}$/.test(folder)) throw Error('Choose a local Episode-name folder');
  const { episode, direct, assets } = await import(pathToFileURL(resolve(root, folder, 'main.mjs')).href);
  if (typeof direct !== 'function') throw Error('Missing direction callback');
  const result = inspectScene({ ...episode, cameraPolicy: 'story' }, { direct, assets });
  console.log(JSON.stringify({ folder, ...result }, null, 2));
  requireDelivery(result);
} catch (error) {
  console.error('BUILD BLOCKED — ' + error.message);
  process.exitCode = 1;
}
