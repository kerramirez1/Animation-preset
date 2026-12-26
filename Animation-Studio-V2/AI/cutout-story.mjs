export async function reviewStory(createPlayer, episode, direct) {
  const doc = {
    title: 'Studio polish test',
    world: 'farmland',
    duration: 4.5,
    stability: { version: 1 },
    polish: { version: 1, wind: 0.45, characters: 'hybrid', cutout: { version: 1 } },
    characters: [{ id: 'nico', costume: 'student', temperament: 'quiet' }],
    props: [
      { id: 'stand', type: 'table', at: [1.55, 0, 0.345], scale: 0.91 },
      {
        id: 'art',
        type: 'painting',
        scale: 0.76,
        physical: { anchors: { paint: [-0.585, 0.78, 0.07] } },
        place: { relation: 'on', target: 'stand', anchor: 'surface' },
      },
    ],
    sequence: [
      { time: 0, camera: 'dialogue', focus: 'nico', include: ['art'], motion: { mode: 'locked' } },
      {
        time: 0.6,
        action: 'reach',
        target: 'art',
        anchor: 'paint',
        hand: 'R',
        duration: 2,
        trace: '#1888df',
      },
      { time: 2.6, action: 'idle', emotion: 'suspicious' },
      {
        time: 3.1,
        camera: 'insert',
        motion: { mode: 'detailInsert', anchor: 'paint', size: [0.43, 0.32], coverage: 0.64 },
        focus: 'art',
        reason: 'Check the painting',
        cut: true,
      },
    ],
    captions: [
      { time: 0, text: 'Hinawakan niya ang basang pintura.', duration: 3, highlight: 'pintura' },
      { time: 3.12, text: 'Totoo ba?', duration: 1.3 },
    ],
    blueprint: [
      {
        time: 1.5,
        until: 1.8,
        needs: [
          { id: 'art', anchor: 'paint', touchBy: 'nico', hand: 'R', part: 'Trace paint', inFrame: true },
        ],
      },
    ],
  };
  function aim(f) {
    f.camera.position.set(0.55, 1.8, 9);
    f.camera.lookAt(0.8, 1.9, 0);
    f.camera.fov = 46;
  }
  let flow = true;
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 640;
  const errors = [];
  console.error = (...args) => errors.push(args.join(' ').slice(0, 350));
  const p = createPlayer(canvas, { direct: (f) => (flow ? direct(f) : aim(f)) });
  const sheet = document.createElement('canvas');
  sheet.width = 5 * 216;
  sheet.height = 4 * 408;
  const ctx = sheet.getContext('2d');
  const out = [];
  for (const isFlow of [true, false]) {
    flow = isFlow;
    const production = p.load(flow ? episode : doc);
    const times = flow
      ? [0, 0.8, 2.1, 3.4, 4.72, 5.1, 5.7, 6.6, 7.4, 8.9]
      : [0, 0.48, 0.78, 1.19, 1.59, 1.93, 2.5, 2.92, 3.26, 4.2];
    for (const [i, t] of times.entries()) {
      p.seek(t);
      const x = (i % 5) * 216,
        y = (Math.floor(i / 5) + (flow ? 0 : 2)) * 408;
      ctx.drawImage(canvas, x, y, 216, 384);
      ctx.fillStyle = '#162331';
      ctx.fillRect(x, y + 384, 216, 24);
      ctx.font = 'bold 13px sans-serif';
      ctx.fillStyle = '#fcf5de';
      ctx.fillText((flow ? 'Bell   ' : 'Painting   ') + t.toFixed(2) + ' s', x + 9, y + 401);
    }
    const t = flow ? 5.2 : 1.54;
    p.seek(t);
    const first = canvas.toDataURL();
    p.previewSize(180, 320);
    p.seek(0.25);
    p.previewSize(360, 640);
    p.seek(t);
    const matches = first === canvas.toDataURL();
    let polish;
    let blocked = false,
      png = 0;
    if (flow) {
      try {
        await p.frames(() => {
          throw Error('unexpected');
        });
      } catch (e) {
        blocked = e.message.includes('Check first');
      }
    }
    const rows = await p.lookCheck({ polish: (r) => (polish = r) });
    if (flow && !rows.some((r) => r.status === 'FAIL')) {
      try {
        await p.frames(
          (blob) => {
            png = blob.size;
            throw Error('sampled');
          },
          undefined,
          { samples: 4 },
        );
      } catch (e) {
        if (e.message !== 'sampled') throw e;
      }
    }
    out.push({
      flow,
      blocked,
      png,
      matches,
      polish,
      samples: rows.length,
      fail: rows.filter((r) => r.status === 'FAIL').map((r) => r.index),
      metrics: Object.fromEntries(
        ['brightness', 'shadows', 'saturation'].map((k) => [
          k,
          (rows.reduce((sum, r) => sum + r.metrics[k], 0) / rows.length).toFixed(2),
        ]),
      ),
      warnings: rows.filter((r) => r.status === 'WARNING').length,
      issues: [...new Set(rows.flatMap((r) => r.issues))],
    });
  }
  p.dispose();
  return { out, errors, Motion: sheet.toDataURL('image/jpeg', 0.94).split(',')[1] };
}
export function lightReview(createPlayer) {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 640;
  const sheet = document.createElement('canvas');
  sheet.width = 1200;
  sheet.height = 2 * 452;
  const ctx = sheet.getContext('2d'),
    errors = [],
    sizes = [];
  console.error = (...args) => errors.push(args.join(' ').slice(0, 320));
  let z = 8;
  const p = createPlayer(canvas, {
    direct: ({ time, camera, items }) => {
      const a = items.values().next().value;
      const floor = a.root.getWorldPosition(camera.position.clone()).y;
      const y = floor + a.actor.profile.height * (a.actor.profile.legs + (z < 5 ? 1.2 : 0.56));
      camera.position.set(0.14 * z * Math.sin(time * 2), y + 0.21, z);
      camera.lookAt(0, y, 0);
      camera.fov = 39;
    },
  });
  const lights = [
    'morning',
    'midday',
    'goldenHour',
    'sunset',
    'night',
    'warmRoom',
    'fluorescent',
    'strongBacklight',
    'rain',
    'darkHallway',
  ];
  try {
    for (const [i, label] of lights.entries()) {
      const id = ['nico', 'sol', 'bruno'][i % 3],
        costume = id === 'bruno' ? 'businessSuit' : 'original';
      z = [10.8, 7.8, 5.9, 4.3, 7.8][i % 5];
      const doc = {
        title: 'Lighting review',
        world: [5, 6, 9].includes(i) ? 'office' : 'farmland',
        lighting: label === 'rain' ? 'midday' : label,
        weather: label === 'rain' ? 'rain' : 'clear',
        duration: 1.8,
        stability: { version: 1 },
        polish: { version: 1, characters: 'hybrid', cutout: { version: 1 } },
        characters: [{ id, costume }],
        sequence: [
          { time: 0, camera: 'dialogue', focus: id, motion: { mode: 'gentleArc' } },
          {
            time: 0,
            actor: id,
            action: 'listen',
            bodyTurn: i % 2 ? -0.88 : 0.88,
            nod: i % 3 ? -0.78 : 0.68,
            fade: 0.5,
          },
        ],
      };
      const w = [360, 540, 1080, 540, 360][i % 5];
      p.previewSize(w, (w * 16) / 9);
      p.load(doc);
      p.seek(0.94);
      if (canvas.width !== w) throw Error('Preview width changed');
      sizes.push(canvas.width);
      const x = (i % 5) * 240,
        y = i < 5 ? 0 : 452;
      ctx.drawImage(canvas, x, y, 240, 426);
      ctx.fillStyle = '#182433';
      ctx.fillRect(x, y + 426, 240, 26);
      ctx.fillStyle = '#fffaf1';
      ctx.font = '600 14px Segoe UI';
      ctx.fillText(label + ' / ' + w + ' px', x + 12, y + 444);
    }
    return { sizes, errors, Lighting: sheet.toDataURL('image/jpeg', 0.94).split(',')[1] };
  } finally {
    p.dispose();
  }
}
