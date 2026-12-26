import * as T from 'three';

export function outputReview(doc, aspect, rows) {
  const strict = doc.cameraPolicy === 'story' && aspect < 1;
  if (strict && !rows.length) return {ready:false, message:'Run look check before portrait export.'};
  const fail = rows.find(row => row.status === 'FAIL');
  if (strict && fail) return {ready:false, message:'Review frame '+(fail.index+1)+' and correct failed shots before export.'};
  return {ready:true, confirm:!rows.length || rows.some(row => row.status !== 'PASS')};
}

export function contactSheet(rows) {
  if (!rows?.length) throw Error('Run a look check first');
  const canvas = document.createElement('canvas');
  const { width, height } = rows[0].image;
  const columns = Math.min(rows.length, width > height ? 4 : 5);
  const cell = Math.max(210, width) + 16, line = height + 112;
  canvas.width = cell * columns;
  canvas.height = line * Math.ceil(rows.length / columns) + 42;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Cannot allocate the contact sheet');
  ctx.fillStyle = '#101217';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#ffc879';
  ctx.font = 'bold 15px system-ui';
  ctx.fillText('Round Windows · Lighting review', 10, 26, canvas.width - 20);
  rows.forEach(({ index, time, image, metrics: m, status, profile }, i) => {
    const x = (i % columns) * cell, y = 42 + Math.floor(i / columns) * line;
    ctx.drawImage(image, x + (cell - width) / 2, y);
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = { PASS: '#94dfc4', WARNING: '#ffc879', FAIL: '#ffac98' }[status];
    ctx.fillText('#' + (index + 1) + '   ' + time.toFixed(2) + ' s   ' + status, x + 8, y + height + 18);
    ctx.font = '13px system-ui';
    ctx.fillStyle = '#f8f8fb';
    const lines = [
      profile.name + ' · Brightness ' + m.brightness.toFixed(1),
      'Shadows ' + m.shadows.toFixed(1) + '% · Saturation ' + m.saturation.toFixed(1) + '%',
      'Clipped whites ' + m.highlights.toFixed(2) + '%',
      'Contrast ' + m.contrast.toFixed(1) + ' · Dark area ' + m.darkArea.toFixed(1) + '%',
    ];
    lines.forEach((text, j) => ctx.fillText(text, x + 8, y + height + 36 + 17 * j, cell - 16));
  });
  return canvas;
}

// Reuse the current frame's shadow map. Red is soft shadow coverage, green is
// outside the sun map and blue marks visible face paper, depth-tested against the cast.
export function createLookMask(renderer, width, height) {
  if (![width, height].every((n) => Number.isInteger(n) && n > 0 && n <= 1024))
    throw RangeError('Invalid mask size');
  const target = new T.WebGLRenderTarget(width, height);
  const pixels = new Uint8Array(width * height * 4);
  const background = new T.Color(0);
  const face = new T.MeshBasicMaterial({ color: 0x0000ff, fog: false, toneMapped: false });
  const shadow = new T.ShadowMaterial({
    transparent: false, blending: T.NoBlending, side: T.DoubleSide, depthWrite: true, fog: true,
  });
  shadow.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.slice(0, shader.fragmentShader.indexOf('void main()')) + `
      void main() {
        float outsideMap = 0.;
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vec3 p = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w;
          if (receiveShadow && (any(lessThan(p,vec3(0.))) || any(greaterThan(p,vec3(1.))))) outsideMap = 1.;
        #endif
        float visibility = 1.;
        #if defined(USE_FOG) && !defined(FOG_EXP2)
          visibility -= smoothstep(fogNear, fogFar, vFogDepth);
        #endif
        gl_FragColor = vec4((1. - getShadowMask()) * visibility, outsideMap * visibility, 0., 1.);
      }`;
  };
  function read(scene, camera) {
    const old = renderer.getRenderTarget(), sky = scene.background;
    const auto = renderer.shadowMap.autoUpdate;
    const changed = [], hidden = [];
    try {
      scene.background = background;
      renderer.shadowMap.autoUpdate = false;
      scene.traverseVisible((o) => {
        if (!o.material) return;
        // The double-sided mask would close the open front of an outline shell.
        if (!o.isMesh || !o.material.depthWrite || o.userData.cutoutInk || o.name === 'Clothing outline') {
          hidden.push(o);
          o.visible = false;
        } else {
          changed.push([o, o.material]);
          o.material = o.name === 'Face surface' ? face : shadow;
        }
      });
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
      return pixels;
    } finally {
      for (const [o, material] of changed) o.material = material;
      for (const o of hidden) o.visible = true;
      scene.background = sky;
      renderer.shadowMap.autoUpdate = auto;
      renderer.setRenderTarget(old);
    }
  }
  return { read, dispose() { target.dispose(); face.dispose(); shadow.dispose(); } };
}

// Keep both sides of hard cuts, then distribute the remaining samples across the largest gaps.
export function sampleFrames(count, fps, sequence, blueprint = []) {
  if (!Number.isSafeInteger(count) || count < 1 || !Number.isFinite(fps) || fps <= 0)
    throw RangeError('Invalid look check duration');
  const limit = Math.min(20, count);
  const frames = new Set([0, count - 1]);
  const cues = sequence.filter((e) => e.cut || e.camera || e.exposure !== undefined);
  for (const cuts of [true, false]) {
    const group = cues.filter((e) => !!e.cut === cuts);
    const n = Math.min(limit - frames.size, group.length * (cuts ? 2 : 1));
    const candidates = group.flatMap((e) => {
      const i = Math.min(count - 1, Math.ceil(e.time * fps - 1e-7));
      return cuts ? [Math.max(0, i - 1), i] : [i];
    });
    for (let j = 0; j < n; j++) frames.add(candidates[Math.floor(j * candidates.length / n)]);
  }
  const sorted = [...frames].sort((a, b) => a - b);
  while (sorted.length < limit) {
    let gap = 1;
    for (let j = 2; j < sorted.length; j++)
      if (sorted[j] - sorted[j - 1] > sorted[gap] - sorted[gap - 1]) gap = j;
    sorted.splice(gap, 0, Math.floor((sorted[gap - 1] + sorted[gap]) / 2));
  }
  const requested = new Set(sorted);
  for (const beat of blueprint) requested.add(Math.min(count-1, Math.ceil(beat.time*fps-1e-7)));
  for(const k of sequence)if(k.motion?.panel){
    const edge=Math.ceil((k.time+k.motion.edit)*fps);
    requested.add(Math.max(0,edge-1));requested.add(Math.min(count-1,edge));
  }
  const changes = sequence.filter(e => e.phase);
  // Keep the contact sheet bounded even on long, densely keyed episodes.
  const pairs = Math.min(10, changes.length);
  for (let j=0; j<pairs; j++) {
    const e = changes[Math.round(j*(changes.length-1)/Math.max(1,pairs-1))];
    const i = Math.min(count-1, Math.ceil(e.time*fps-1e-7));
    requested.add(Math.max(0,i-1));
    requested.add(i);
  }
  return [...requested].sort((a,b)=>a-b);
}

// Large changes can also come from blocking. Keep this a review prompt.
export function continuityIssues(previous,current,sequence) {
  if (!previous || current.time<=previous.time || current.time-previous.time>.5 ||
      sequence.some(e=>e.cut && e.time>previous.time && e.time<=current.time))return [];
  const issues=[];
  for(const [key,limit] of [['brightness',12],['saturation',20],['shadows',25]]){
    const delta=current.metrics[key]-previous.metrics[key];
    if(Math.abs(delta)>limit)issues.push(key+' changed '+delta.toFixed(1)+' since '+previous.time.toFixed(2)+'s. Check lighting and framing.');
  }
  return issues;
}

export function gradeLook(metrics, profile) {
  for (const key of ['brightness', 'shadows', 'saturation', 'clipped', 'highlights']) {
    if (!Number.isFinite(metrics[key]) || metrics[key] < 0 || metrics[key] > 100.00001)
      throw RangeError('Invalid frame measurement for ' + key);
  }
  const issues = [];
  let failed = false;
  for (const key of ['brightness', 'shadows', 'saturation', 'contrast', 'darkArea']) {
    if (!profile[key]) continue;
    if (metrics[key] === undefined && (key === 'contrast' || key === 'darkArea')) continue;
    const [lo, hi] = profile[key];
    const v = metrics[key];
    if (!Number.isFinite(v) || v < 0 || v > 100.00001) throw RangeError('Invalid ' + key);
    if (v < lo || v > hi) issues.push(key + ' ' + (v < lo ? 'low' : 'high'));
    if (key === 'brightness' && (v < lo - 15 || v > hi + 15)) failed = true;
  }
  if (metrics.highlights >= 1) issues.push('clipped whites');
  if (profile.shadows && metrics.centerShade > metrics.lowerShade + 10)
    issues.push('more shade in the center than the foreground');
  if (metrics.clipped > 0) issues.push('outside shadow map');
  if (metrics.faceLight != null && metrics.faceLight < profile.faceMin) {
    issues.push('dim face');
    if (metrics.faceLight < profile.faceMin - 12) failed = true;
  }
  if (metrics.contrast < 5 && metrics.darkArea > 95) failed = true;
  failed ||= metrics.clipped > 0.5 || metrics.highlights >= 5;
  return { status: failed ? 'FAIL' : issues.length ? 'WARNING' : 'PASS', issues };
}

// Canvas pixels are sRGB, top down. The WebGL diagnostic buffer starts at the bottom.
export function measureLook(pixels, mask, width) {
  const count = pixels?.length / 4;
  if (!Number.isInteger(width) || width < 1 || !count || !Number.isInteger(count / width) ||
      mask?.length !== pixels.length) throw RangeError('Invalid look check buffers');
  const chroma = new Uint32Array(101);
  const height = count / width, bottom = Math.floor(height * 2 / 3);
  let lower = 0, center = 0, centerCount = 0;
  let squared = 0, darkPixels = 0;
  let brightness = 0, shadows = 0, highlights = 0, clipped = 0, face = 0, faceLight = 0;
  for (let i = 0; i < count; i++) {
    const x = i % width, y = Math.floor(i / width);
    const k = i * 4, p = 4 * (count - width - y * width + x);
    const r = pixels[k], g = pixels[k + 1], b = pixels[k + 2];
    const high = Math.max(r, g, b), low = Math.min(r, g, b);
    const light = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 2.55;
    brightness += light;
    squared += light*light;
    if (light < 30) darkPixels++;
    chroma[high ? Math.round(100 * (1 - low / high)) : 0]++;
    if (low >= 250) highlights++;
    const shade = mask[p] / 255;
    shadows += shade;
    if (y >= bottom) lower += shade;
    if (x >= width / 3 && x < width * 2 / 3 && y >= height / 3 && y < height * 2 / 3) {
      center += shade;
      centerCount++;
    }
    if (mask[p + 1] > 127) clipped++;
    if (mask[p + 2] > 127) {
      face++;
      faceLight += light;
    }
  }
  function percentile(index) {
    for (let i = 0; i <= 100; i++) if ((index -= chroma[i]) < 0) return i;
  }
  return {
    brightness: brightness / count,
    contrast: Math.sqrt(Math.max(0,squared/count-(brightness/count)**2)),
    darkArea: 100*darkPixels/count,
    saturation: (percentile(Math.floor((count - 1) / 2)) + percentile(Math.floor(count / 2))) / 2,
    shadows: 100 * shadows / count,
    lowerShade: 100 * lower / ((height - bottom) * width),
    centerShade: 100 * center / Math.max(1, centerCount),
    clipped: 100 * clipped / count,
    highlights: 100 * highlights / count,
    faceLight: face >= 16 ? faceLight / face : null,
  };
}
