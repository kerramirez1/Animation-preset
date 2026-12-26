// Reuse the normal renderer with a fixed inspection camera. No visibility overrides.
export async function review(createPlayer, episode, direct, assets) {
  const c = document.createElement('canvas'),
    images = {},
    regions = [],
    stats = {};
  const out = document.createElement('canvas'),
    ctx = out.getContext('2d', { willReadFrequently: true });
  const report = { images, stats, regions, seed: 42, lighting: episode.lighting, size: [360, 320] };
  let eye = [0, 1, 3],
    focus = [0, 0.47, 0],
    fov = 40;
  const p = createPlayer(c, {
    assets,
    direct({ camera }) {
      camera.fov = fov;
      camera.zoom = 1;
      camera.position.set(...eye);
      camera.lookAt(...focus);
    },
  });
  const labels = ['Front', 'Back', 'Left', 'Right', 'Top', 'Front left', 'Front right', 'Back right'];
  const directions = [
    [0, 0.08, 1],
    [0, 0.08, -1],
    [-1, 0.08, 0],
    [1, 0.08, 0],
    [0, 1, 0.001],
    [-1, 0.64, 1],
    [1, 0.64, 1],
    [1, 0.64, -1],
  ];
  function grid(cols, rows) {
    out.width = cols * 360;
    out.height = rows * 356;
    ctx.fillStyle = '#112735';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = '#ffecbd';
  }
  function slot(i, title, time) {
    const x = (i * 360) % out.width,
      y = 356 * Math.floor((i * 360) / out.width);
    const frame = p.seek(time);
    ctx.fillText(title, x + 12, y + 24);
    ctx.drawImage(c, x, y + 36);
    const data = ctx.getImageData(x + 115, y + 132, 130, 128).data;
    let sum = 0,
      dark = 0,
      bright = 0;
    for (let j = 0; j < data.length; j += 4) {
      const v = 0.2126 * data[j] + 0.7152 * data[j + 1] + 0.0722 * data[j + 2];
      sum += v;
      dark += v < 48;
      bright += v > 211;
    }
    regions.push({
      title,
      eye: [...eye],
      focus: [...focus],
      fov,
      time,
      exposure: frame.lighting.exposure,
      region: [115, 96, 130, 128],
      meanLuma: (sum * 4) / data.length,
      dark: (dark * 4) / data.length,
      bright: (bright * 4) / data.length,
    });
  }
  const save = (key) => (images[key + '.jpg'] = out.toDataURL('image/jpeg', 0.95));
  const stage = (type) => ({
    world: episode.world,
    lighting: episode.lighting,
    seed: 42,
    fps: 24,
    duration: 2,
    props: [{ id: 'test', type, at: [0, 0, 0] }],
    sequence: [{ time: 0, actor: 'test', value: 1, duration: 1 }],
  });
  p.size(360, 320);
  function measure(type) {
    p.seek(0.5);
    const gl = c.getContext('webgl2'),
      pixel = new Uint8Array(4),
      times = [];
    for (let i = 0; i < 6; i++) {
      const at = performance.now();
      p.seek(0.5);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      times.push(performance.now() - at);
    }
    stats[type] = { ...p.stats(), times };
  }
  if (episode.world === 'tidalLab') {
    for (const type of ['antiqueChest', 'tideCase']) {
      eye = [0, 1, 3];
      p.load(stage(type));
      measure(type);
      grid(4, 2);
      directions.forEach((d, i) => {
        eye = focus.map((v, j) => v + (d[j] * 2.15) / Math.hypot(...d));
        slot(i, type + '  /  ' + labels[i], 0.5);
      });
      save(type);
    }
    grid(3, 2);
    eye = [1.25, 1.58, 1.94];
    focus = [0, 0.54, 0];
    for (const [j, type] of ['antiqueChest', 'tideCase'].entries()) {
      p.load(stage(type));
      for (const [i, t] of [0, 0.5, 1].entries())
        slot(3 * j + i, type + '  /  ' + ['Closed', 'Half cycle', 'Open'][i], t);
    }
    save('matched');
    const room = {
      world: episode.world,
      lighting: episode.lighting,
      seed: 42,
      fps: 24,
      duration: 2,
      props: [episode.props[0]],
      sequence: [{ time: 0, actor: 'gate', value: 1, duration: 1 }],
    };
    p.load(room);
    grid(3, 2);
    fov = 58;
    for (const s of [1, -1]) {
      eye = [s * 0.4, 1.9, -4 + s * 5.5];
      focus = [0, 1.67, -4];
      for (const [i, t] of [0, 0.5, 1].entries())
        slot(
          i + (s === 1 ? 0 : 3),
          (s === 1 ? 'Lab' : 'Corridor') + '  /  ' + ['Closed', 'Mid-swing', 'Open'][i],
          t,
        );
    }
    save('gate');
    // Architecture survey without a performer. Preserve the complete shell and all fixtures.
    p.load({
      ...room,
      duration: episode.duration,
      props: episode.props,
      sequence: episode.sequence.filter((e) => ['gate', 'kit'].includes(e.actor)),
    });
    grid(4, 2);
    fov = 62;
    const visits = [
      ['Threshold', [0, 2.8, 5], [0, 1.6, -4]],
      ['From corridor', [0, 2.4, -9], [0, 1.6, -4]],
      ['West wall', [4, 2.5, 2], [-5, 2, -3]],
      ['Gauge', [2, 2.2, -0.2], [3.8, 1.8, -3]],
      ['Bench', [0, 5.7, 1.12], [0, 1, 1]],
      ['Pipes', [-4.1, 2.1, 1.4], [-5.5, 2.8, -4]],
      ['Shell', [5, 4.9, 5], [0, 2, -1]],
      ['Roof outside', [9, 13, 19], [0, 3, 0]],
    ];
    visits.forEach(([label, a, b], i) => {
      eye = a;
      focus = b;
      slot(i, label, 3.1);
    });
    if (new Set(regions.slice(-8).map(r => r.meanLuma)).size !== 8)
      throw Error('Room survey repeated a cached camera');
    save('room');
    grid(4, 2);
    p.load({
      world: episode.world,
      seed: 42,
      lighting: episode.lighting,
      duration: 1,
      props: [{ id: 'test', type: 'salinityProbe', at: [0, 0, 0] }],
    });
    fov = 36;
    focus = [0, 0.21, 0];
    directions.forEach((d, i) => {
      eye = focus.map((v, j) => v + (d[j] * 0.86) / Math.hypot(...d));
      slot(i, 'Salinity probe  /  ' + labels[i], 0.5);
    });
    save('probe');
    // Supplementary material studies on real stock worlds, outside the two delivery timelines.
    grid(5, 2);
    const profiles = [
      ['tidalLab', 'fluorescent'],
      ['farmland', 'midday'],
      ['farmland', 'sunset'],
      ['farmland', 'night'],
      ['underwater', 'submerged'],
    ];
    report.profiles = [];
    const raf = window.requestAnimationFrame;
    window.requestAnimationFrame = (fn) => queueMicrotask(() => fn(performance.now()));
    try {
      for (const [j, type] of ['antiqueChest', 'tideCase'].entries()) {
        for (const [i, [world, lighting]] of profiles.entries()) {
          const session = p.load({ ...stage(type), world, lighting, duration: 1 });
          const ground = session.world.ground(0, 0);
          eye = [1.25, ground + 1.58, 1.94];
          focus = [0, ground + 0.54, 0];
          fov = 40;
          slot(j * 5 + i, type + ' / ' + lighting, 0.5);
          const rows = await p.lookCheck();
          const row = rows.reduce((a, b) => (Math.abs(a.time - 0.5) < Math.abs(b.time - 0.5) ? a : b));
          report.profiles.push({
            type,
            world,
            lighting,
            at: row.time,
            profile: row.profile,
            status: row.status,
            metrics: row.metrics,
            issues: row.issues,
          });
        }
      }
    } finally {
      window.requestAnimationFrame = raf;
    }
    save('lighting');
  } else {
    const { cameraPolicy, stability, polish, ...inspection } = episode;
    p.load({ ...inspection, sequence: episode.sequence.filter((e) => !e.camera) });
    grid(4, 2);
    focus = [0, 0.74, 1.32];
    fov = 43;
    directions.forEach((d, i) => {
      eye = focus.map((v, j) => v + (d[j] * 1.42) / Math.hypot(...d));
      slot(i, 'Deck station  /  ' + labels[i], 0);
    });
    save('mount');
  }
  p.dispose();
  return report;
}
