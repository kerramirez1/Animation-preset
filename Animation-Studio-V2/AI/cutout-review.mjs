// Runs inside the same offline WebGL harness as preview:characters.
export function review(T, createCharacter, cast, dress, costumes, library, benchmark) {
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.debug.onShaderError = (gl, p, v, f) => {
    throw Error([gl.getShaderInfoLog(v), gl.getShaderInfoLog(f)].join(' '));
  };
  const lib = library(42),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(34, 9 / 16, 0.02, 150);
  const sun = new T.DirectionalLight(0xfff0c8, 1.55);
  sun.position.set(-4, 6, 3);
  scene.background = new T.Color(0xe2e7df);
  scene.add(sun, new T.HemisphereLight(0xfff5de, 0xe1dbda, 1.65));
  const trio = ['nico', 'sol', 'bruno'];
  function make(i, ink, crowd = false, extras) {
    const id = trio[i % 3],
      costume = id === 'bruno' ? 'businessSuit' : 'original';
    const a = createCharacter(id, {
      style: 'hybrid',
      costume,
      detail: crowd ? 'crowd' : 'hero',
      cutout: ink === false ? undefined : { version: 1, ...(ink ? { ink } : {}) },
    });
    scene.add(a.root);
    const undress = dress(lib, a, costume, extras ?? (id === 'bruno' ? ['hat'] : []));
    return {
      a,
      release() {
        undress();
        a.dispose();
      },
    };
  }
  function capture(cols, rows, w, h, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = cols * w;
    canvas.height = rows * (h + 28);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#182433';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fffaf1';
    ctx.font = '600 15px Segoe UI,sans-serif';
    r.setSize(2 * w, 2 * h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    for (let n = 0; n < cols * rows; n++) {
      const { label, actors } = draw(n % cols, Math.floor(n / cols));
      camera.updateMatrixWorld();
      for (const { a } of actors) a.faceCamera(camera);
      r.render(scene, camera);
      const x = (n % cols) * w,
        y = Math.floor(n / cols) * (h + 28);
      ctx.drawImage(r.domElement, x, y, w, h);
      ctx.fillText(label, x + w / 2, y + h + 19, w - 12);
      for (const actor of actors) actor.release();
    }
    return canvas.toDataURL('image/jpeg', 0.96).split(',')[1];
  }
  function head(i, x, y, ink, mirror = 1) {
    const actor = make(i, ink),
      a = actor.a;
    a.pose({
      headTurn: x,
      bodyTurn: x * 0.8,
      nod: y,
      look: -y * 0.7,
      gaze: x * 0.7,
      facing: mirror,
      blink: 0,
    });
    const p = a.profile,
      cy = p.height * (p.legs + 1.32);
    camera.position.set(0, cy, p.height * 2.94);
    camera.lookAt(0, cy, 0);
    return actor;
  }
  try {
    if (benchmark) {
      const rows = [];
      const gl = r.getContext(),
        pixel = new Uint8Array(4);
      r.setSize(360, 640);
      for (const count of [1, 2, 5, 10, 20])
        for (const style of ['Hybrid', 'Cutout']) {
          const actors = Array.from({ length: count }, (_, i) =>
            make(i, style === 'Hybrid' ? false : undefined, count >= 5),
          );
          const cols = Math.ceil(Math.sqrt(count)),
            lines = Math.ceil(count / cols);
          const y = 1.65 * lines;
          camera.position.set(0, y, Math.max(6 * lines, 5.6 * cols));
          camera.lookAt(0, y, 0);
          camera.updateMatrixWorld();
          function draw(t) {
            for (const [i, { a }] of actors.entries()) {
              a.root.position.set(((i % cols) - (cols - 1) / 2) * 1.7, Math.floor(i / cols) * 3.3, 0);
              a.animate(t, 'talk', {
                bodyTurn: (i % 2 ? -1 : 1) * 0.8,
                gaze: i % 2 ? -1 : 1,
              }).faceCamera(camera);
            }
            r.render(scene, camera);
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
          }
          draw(0);
          draw(0.1);
          const begin = performance.now();
          for (let i = 0; i < 5; i++) draw(0.2 + i / 30);
          const ms = (performance.now() - begin) / 5;
          const { calls, triangles } = r.info.render;
          const row = { style, count, calls, triangles, ...r.info.memory, ms: +ms.toFixed(2) };
          for (const actor of actors) actor.release();
          rows.push({ ...row, after: { ...r.info.memory } });
        }
      return { rows };
    }
    const compare = capture(4, 3, 288, 310, (j, i) => {
      const ink = [false, '#271824', '#140F19', '#000000'][j];
      return { actors: [head(i, 1, -1, ink)], label: trio[i] + ' / ' + (ink || 'Hybrid') };
    });
    const turns = capture(5, 3, 248, 266, (j, i) => {
      const x = j < 3 ? j - 1 : 1,
        y = i - 1;
      return {
        actors: [head(j < 3 ? 0 : j - 2, x, y, undefined, j === 4 ? -1 : 1)],
        label:
          (j === 4
            ? 'Bruno mirrored'
            : j === 3
              ? 'Sol'
              : x === 0
                ? 'Nico'
                : 'Nico ' + (x < 0 ? 'left' : 'right')) +
          ' / ' +
          ['up', 'level', 'down'][i],
      };
    });
    const actions = capture(5, 2, 226, 402, (j, i) => {
      const pair = j === 0,
        actors = pair ? [make(0), make(1)] : [make(i + j)];
      const action = ['talk', 'walk', 'run', 'sitIdle', 'think'][j];
      for (const [k, { a }] of actors.entries()) {
        const x = pair ? (k === 0 ? 1 : -1) * (i ? -1 : 1) : i ? -1 : 1;
        a.root.position.x = pair ? (k - 0.5) * 1.68 : 0;
        a.animate(0.44, action, { bodyTurn: x * 0.9, gaze: x * 0.8, facing: 1, blink: 0 });
      }
      camera.position.set((i ? -1 : 1) * 1.34, 2.2, pair ? 11.2 : 7.1);
      camera.lookAt(0, 1.48, 0);
      return { actors, label: action + ' / arc ' + (i ? 'L' : 'R') };
    });
    const mobile = capture(4, 2, 216, 384, (j, i) => {
      const index = i * 2 + Math.floor(j / 2);
      const extras = index === 1 ? ['glasses'] : index === 2 ? ['helmet'] : undefined;
      const actor = make(index, j % 2 ? undefined : false, false, extras);
      const { a } = actor;
      a.pose({
        bodyTurn: 0.78,
        headTurn: 1,
        nod: -0.85,
        gaze: 0.74,
        look: 0.4,
        facing: i ? -1 : 1,
        blink: 0,
      });
      const y = a.profile.height * (a.profile.legs + (index < 2 ? 0.48 : 1));
      camera.position.set(0.6, y, [10.6, 7.2, 5.3, 3.9][index] * a.profile.height);
      camera.lookAt(0, y, 0);
      return {
        actors: [actor],
        label: ['Wide', 'Medium', 'Medium close', 'Close'][index] + (j % 2 ? ' / V2' : ' / Hybrid'),
      };
    });
    return { Comparison: compare, Directions: turns, Acting: actions, Mobile: mobile };
  } finally {
    lib.dispose();
    r.dispose();
  }
}
