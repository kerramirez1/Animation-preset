// Assemble a local review only after the real player, full inspection and event sampler have run.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { root, read } from '../build-imports.mjs';
import { renderEpisode } from '../build-episode.mjs';
import { inspectScene, requireDelivery } from '../production/inspect.mjs';

const out = resolve(root, '../output/Soundings');
const summary = {
  renderer: 'Headless Chromium with software WebGL',
  timingBudgetsMs: { fps30: 33.33, fps60: 16.67 },
  unverified: [
    'Physical phone playback',
    'Hardware GPU',
    'Final four-sample export at delivery resolution',
    'Narration and subtitles on these silent fixtures',
  ],
  inspections: [],
  profiles: [],
};
for (const take of ['Lab', 'Deck']) {
  const folder = 'Episode-Soundings' + take;
  const get = (file) => JSON.parse(readFileSync(resolve(out, take, file), 'utf8'));
  const source = read(folder + '/index.html');
  if (source !== (await renderEpisode(folder))) throw Error('Stale standalone ' + take);
  const { episode, assets, direct } = await import('../' + folder + '/main.mjs');
  const audit = inspectScene(episode, { assets, direct });
  requireDelivery(audit);
  const review = get('review.json'),
    events = get('events.json'),
    views = get('views.json');
  const build = createHash('sha256').update(source).digest('hex');
  if (review.build !== build || events.build !== build || views.build !== build)
    throw Error('Stale review evidence. Repeat the views, motion and event checks for ' + take);
  const need =
    take === 'Lab' ? ['matched', 'antiqueChest', 'tideCase', 'lighting', 'gate', 'room', 'probe'] : ['mount'];
  for (const name of [
    ...need.map((v) => v + '.jpg'),
    'motion.html',
    'events.jpg',
    'frame-0.png',
    'frame-' + (audit.totalFrames - 1) + '.png',
  ]) {
    if (!existsSync(resolve(out, take, name))) throw Error('Missing ' + take + '/' + name);
  }
  for (const w of [360, 540, 1080]) {
    const pixels = readFileSync(resolve(out, take, 'phone-' + w + '-10.jpg'));
    const offset = pixels.indexOf(Buffer.from([255, 192]));
    if (
      offset === -1 ||
      pixels.readUInt16BE(offset + 7) !== w ||
      pixels.readUInt16BE(offset + 5) !== (w * 16) / 9
    )
      throw Error('Unexpected phone image size');
  }
  if (
    review.boot.title !== episode.title ||
    !review.look.length ||
    review.exported !== audit.totalFrames ||
    !review.replays.length ||
    review.replays.some((r) => !r.paused || !r.seek) ||
    ![1, 0.5].every((speed) =>
      events.playback.some((r) => r.speed === speed && r.frames === audit.totalFrames),
    ) ||
    !events.samples.length ||
    review.look.some((r) => r.status === 'FAIL')
  )
    throw Error('Missing or failed player verification for ' + take);
  const report = {
    take,
    build,
    world: episode.world,
    totalFrames: audit.totalFrames,
    events: events.samples.length,
    camera: audit.camera,
    physics: audit.physics.status,
    strict: audit.stability.strict,
    look: { PASS: 0, WARNING: 0, FAIL: 0 },
    warnings: [],
    renderer: review.renderer,
    performance: {
      ...review.warm,
      softwareOnly: true,
      within60fps: review.warm.frameMs > 0 && review.warm.frameMs <= 16.67,
      within30fps: review.warm.frameMs > 0 && review.warm.frameMs <= 33.33,
      resourcesStable: review.reloads.every((r) =>
        ['meshes', 'calls', 'triangles', 'textures', 'geometries'].every((k) => r[k] === review.warm[k]),
      ),
    },
  };
  for (const { index, time, status, issues, metrics, profile } of review.look) {
    report.look[status]++;
    if (status === 'PASS') continue;
    const shot = episode.sequence.findLast((e) => e.camera && e.time <= time);
    const instance = shot.focus;
    report.warnings.push({
      severity: status,
      index,
      time,
      world: episode.world,
      shot: shot.camera,
      instance,
      asset: episode.props.find((o) => o.id === instance)?.type ?? instance,
      issues,
      metrics,
      expected: profile,
      cause:
        take === 'Lab'
          ? 'Dark lid fills the detail shot.'
          : 'Open water and sky occupy most pixels. The vessel casts shade near the middle.',
      decision:
        take === 'Lab'
          ? 'Retain the dark rim and legible seal. Review the close-up if a label is added.'
          : 'Retain for mount verification. Review sea color and foreground shade before reusing this lighting in a story.',
      evidence: take + '/motion.html frame ' + index,
    });
  }
  if (take === 'Lab') {
    if (views.profiles?.length !== 10) throw Error('Missing matched lighting');
    summary.profiles = views.profiles.map((p) => ({
      ...p,
      decision:
        p.status === 'PASS'
          ? 'Retain as a material study.'
          : 'Review the foreground in the intended destination before reuse. Keep the matched lighting unchanged for comparison.',
      evidence: 'Lab/lighting.jpg',
    }));
    summary.matched = views.stats;
  }
  summary.inspections.push(report);
  writeFileSync(resolve(out, take, 'checks.json'), JSON.stringify(audit, null, 2));
}
writeFileSync(resolve(out, 'findings.json'), JSON.stringify(summary, null, 2));
console.log(summary.inspections.map((r) => [r.take, r.totalFrames, r.look, r.performance.resourcesStable]));
