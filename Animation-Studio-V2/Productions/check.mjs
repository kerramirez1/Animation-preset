import { readFileSync, statSync } from 'node:fs';
import { inspectScene } from '../production/inspect.mjs';
try {
  const path = process.argv[2];
  if (!path) throw Error('Supply a production scene JSON path');
  const info = statSync(path);
  if (!info.isFile() || info.size > 1048576) throw Error('Use a local JSON file up to 1 MB');
  const scene = JSON.parse(readFileSync(path, 'utf8'));
  const report = inspectScene(scene);
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
