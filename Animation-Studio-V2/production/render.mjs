import * as T from 'three';
import { paintGraphics, captionLayout, renderPanel } from './composition.mjs';
export { captionLayout, renderPanel };
import { worldFinish } from '../world/finish.mjs';
import { createProduction } from './runtime.mjs';
import { animationCheck, extraSamples, requireDelivery } from './inspect.mjs';
import { createLookMask, gradeLook, measureLook, sampleFrames, continuityIssues } from './look-check.mjs';
import { lookProfile } from '../world/lighting-profiles.mjs';

// Consumers can stream each frame straight to their own encoder. A slow
// encoder applies backpressure, without changing the next timestamp.
export async function renderFrames(production, aspect, write, signal) {
  if (typeof write !== 'function') throw TypeError('A frame writer is required');
  const fps = production.doc.fps;
  signal?.throwIfAborted();
  if (production.doc.cameraPolicy||production.doc.actionMap) {
    const audit=animationCheck(production);
    for (let i=0;i<production.count;i++) {
      signal?.throwIfAborted();
      audit.read(production.frame(i,aspect),i);
    }
    for (const t of extraSamples(production)) audit.checkPoint(production.seek(t,aspect),t);
    requireDelivery(audit.summary());
  }
  for (let i = 0; i < production.count; i++) {
    signal?.throwIfAborted();
    await write(production.frame(i, aspect), i, i / fps);
  }
}
// Fixed temporal samples never cross an authored edit.
export function shutterSamples(doc, index, count = 4, shutter = 0.42) {
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > 16 ||
    !Number.isFinite(shutter) ||
    shutter < 0 ||
    shutter > 1
  )
    throw RangeError('Invalid shutter');
  const t = index / doc.fps;
  let lo = 0,
    hi = doc.duration;
  for(const key of doc.sequence){
    const edit=key.motion?.edit;
    for(const at of [key.cut?key.time:undefined,edit===undefined?undefined:key.time+edit]){
      if(at===undefined)continue;
      if(at<=t)lo=Math.max(lo,at);else hi=Math.min(hi,at);
    }
  }
  const radical = (n, base) => {
    let f = 1,
      v = 0;
    while (n) {
      f /= base;
      v += (n % base) * f;
      n = Math.floor(n / base);
    }
    return v;
  };
  const sample = Array.from({ length: count }, (_, i) => ({
    time: Math.max(lo, Math.min(hi - 1e-8, t + (((i + 0.5) / count - 0.5) * shutter) / doc.fps)),
    x: radical(i + 1, 2),
    y: radical(i + 1, 3),
  }));
  const center = (k) => sample.reduce((a, s) => a + s[k], 0) / count;
  const dx = center('x'),
    dy = center('y');
  return sample.map((s) => ({ time: s.time, x: s.x - dx, y: s.y - dy }));
}
// Estimate flow from a nine-point screen grid at near, focus and far depths.
// Every probe is clipped to the same edit as the output frame.
export function motionShutter(session, index, aspect, maximum = 0.42) {
  const samples = shutterSamples(session.doc, index, 2, 1);
  const a = session.seek(samples[0].time, aspect).camera.clone();
  const b = session.seek(samples[1].time, aspect).camera;
  let peak = 0;
  for (const depth of [0.35, 1, 3])
    for (const x of [-0.8, 0, 0.8])
      for (const y of [-0.8, 0, 0.8]) {
        const p = new T.Vector3(x, y, 0).unproject(a).sub(a.position);
        p.multiplyScalar(
          (depth * a.focus) / Math.max(0.001, -p.clone().applyQuaternion(a.quaternion.clone().invert()).z),
        );
        p.add(a.position).project(b);
        peak = Math.max(peak, Math.hypot((p.x - x) * aspect, p.y - y));
      }
  return maximum * T.MathUtils.smootherstep(peak, 0.002, 0.035);
}
export function composeFrame(session, time, aspect, speech, ctx, render) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  const comparison = session.doc.overlays.find(e => e.type === 'beforeAfter' &&
    time >= e.time && time < e.time + e.duration);
  if (comparison) {
    const past = session.seek(comparison.before, aspect);
    paintGraphics(ctx, session, past, camera => render(past, camera), comparison);
  }
  const frame = session.seek(time, aspect, speech);
  paintGraphics(ctx, session, frame, camera => render(frame, camera));
  return frame;
}

export function createPlayer(canvas, { direct, assets } = {}) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.shadowMap.enabled = true;
  const finish = worldFinish(renderer, { cinematic: true });
  const layer = document.createElement('canvas');
  const ui = layer.getContext('2d');
  if (!ui) throw Error('Cannot allocate overlay canvas');
  const overlayScene = new T.Scene();
  const flat = new T.OrthographicCamera(-1,1,1,-1,0,2);
  flat.position.z = 1;
  const plane = new T.Mesh(new T.PlaneGeometry(2,2), new T.MeshBasicMaterial({
    transparent:true, depthWrite:false, depthTest:false, toneMapped:false,
  }));
  overlayScene.add(plane);
  let active,
    ratio = 9 / 16;
  let silent=false;
  let verified;
  function base(frame, camera = frame.camera) {
    renderer.info.autoReset = false;
    renderer.info.reset();
    finish.render(frame.scene, camera, frame.lighting);
    return canvas;
  }
  function prepare(session, time, speech) {
    if(silent)return session.seek(time,ratio,speech);
    return session.doc.captions.length || session.doc.overlays.length
      ? composeFrame(session, time, ratio, speech, ui, base) : session.seek(time, ratio, speech);
  }
  function draw(session, time, speech, measure) {
    const frame = prepare(session, time, speech);
    base(frame);
    measure?.(frame);
    if (!silent && (frame.caption || frame.overlays.length)) {
      const auto = renderer.autoClear;
      try {
        renderer.autoClear = false;
        plane.material.map.needsUpdate = true;
        renderer.render(overlayScene, flat);
      } finally { renderer.autoClear = auto; }
    }
    return frame;
  }
  function size(width, height, preview=false) {
    if (![width, height].every((n) => Number.isInteger(n) && n >= 64 && n <= 4096))
      throw RangeError('Invalid frame size');
    if(!preview || ratio!==width/height)verified=undefined;
    ratio = width / height;
    renderer.setSize(width, height, false);
    layer.width = width;
    layer.height = height;
    plane.material.map?.dispose();
    const texture = plane.material.map = new T.CanvasTexture(layer);
    texture.colorSpace = T.SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = T.LinearFilter;
    plane.material.needsUpdate = true;
  }
  size(canvas.width, canvas.height);
  function load(doc, useDirection = true) {
    const next = createProduction(doc, useDirection ? { direct, assets } : {});
    try {
      draw(next, 0);
    } catch (err) {
      next.dispose();
      throw err;
    }
    active?.dispose();
    active = next;
    verified=undefined;
    return active;
  }
  function png(source = canvas) {
    return new Promise((resolve, reject) =>
      source.toBlob((b) => (b ? resolve(b) : reject(Error('Could not encode frame'))), 'image/png'),
    );
  }
  return {
    silentReview(enabled){silent=!!enabled},
    size: (w,h)=>size(w,h),
    previewSize:(w,h)=>size(w,h,true),
    stats() {
      let meshes = 0;
      active?.scene.traverse(node => { if (node.isMesh) meshes++; });
      const { calls, triangles } = renderer.info.render;
      return { meshes, calls, triangles, ...renderer.info.memory };
    },
    load,
    seek: (t, speech) => draw(active, t, speech),
    png,
    async lookCheck({ signal, speech, progress, physics, stability, polish, actions } = {}) {
      const session = active;
      if (!session) throw Error('Load an episode first');
      const { doc, count, world } = session;
      const revision=session.cameraRevision;
      const audit = animationCheck(session);
      verified=undefined;
      const full=animationCheck(session);
      for(let i=0;i<count;i++) {
        if (i%12===0) {
          progress?.(i+1,count);
          await new Promise(resolve=>requestAnimationFrame(resolve));
        }
        signal?.throwIfAborted();
        if(active!==session) throw Error('Preview changed during Physics Check');
        full.read(session.seek(i/doc.fps,ratio,speech?.(doc,i/doc.fps)),i);
      }
      for (const t of extraSamples(session))
        full.checkPoint(session.seek(t,ratio,speech?.(doc,t)),t);
      const review=full.summary();
      actions?.(review.actions);
      physics?.(review.physics);
      if(review.stability)stability?.(review.stability);
      if(review.polish)polish?.(review.polish);
      requireDelivery(review);
      const indices = sampleFrames(count, doc.fps, [...doc.sequence,
        ...[...doc.captions, ...doc.overlays].map(e => ({time:e.time, camera:true}))]
        .sort((a,b) => a.time - b.time), doc.blueprint);
      const { width, height } = canvas;
      const scale = Math.min(1, 320 / Math.max(width, height));
      const w = Math.round(width * scale), h = Math.round(height * scale);
      const mask = createLookMask(renderer, w, h);
      const results = [];
      try {
        for (const index of indices) {
          progress?.(results.length + 1, indices.length);
          await new Promise((resolve) => requestAnimationFrame(resolve));
          signal?.throwIfAborted();
          if (active !== session || canvas.width !== width || canvas.height !== height)
            throw Error('Preview changed during look check');
          if (renderer.getContext().isContextLost()) throw Error('Graphics context lost. Reload to resume.');
          const time = index / doc.fps;
          const image = document.createElement('canvas');
          image.width = w;
          image.height = h;
          const ctx = image.getContext('2d', { alpha: false, willReadFrequently: true });
          if (!ctx) throw Error('Cannot allocate the contact sheet');
          let metrics, issues;
          const frame = draw(session, time, speech?.(doc, time), raw => {
            ctx.drawImage(canvas, 0, 0, w, h);
            const pixels = ctx.getImageData(0, 0, w, h).data;
            const pixelsMask = mask.read(raw.scene, raw.camera);
            metrics = measureLook(pixels, pixelsMask, w);
            issues = audit.read(raw, index, { pixels:pixelsMask, width:w, height:h });
          });
          ctx.drawImage(canvas, 0, 0, w, h);
          const profile = lookProfile(doc, world.position?.near?.w ?? world.model, frame.lighting.immersion);
          const grade = gradeLook(metrics, profile);
            if(doc.polish)issues.push(...continuityIssues(results.at(-1),{time,metrics},doc.sequence));
          grade.issues.push(...issues);
          if (issues.length && grade.status === 'PASS') grade.status = 'WARNING';
          results.push({ index, time, image, profile, metrics, ...grade });
        }
        if (renderer.getContext().isContextLost()) throw Error('Graphics context lost. Reload to resume.');
        if(revision!==session.cameraRevision)throw Error('Camera changed during Look Check. Check the edited episode again.');
        if (!results.some(r=>r.status==='FAIL')) verified={session,width,height,revision};
        return results;
      } finally {
        mask.dispose();
      }
    },
    async frames(write, signal, { samples = 4, shutter = 0.42, adaptive=false, speech, first=0, last=active?.count } = {}) {
      if(silent)throw Error("Exit silent review before export.");
      if ((active?.doc.cameraPolicy||active?.doc.actionMap) && (verified?.session!==active || verified.revision!==active.cameraRevision ||
          verified.width!==canvas.width || verified.height!==canvas.height))
        throw Error('Run and pass Physics and Look Check first.');
      if (typeof write !== 'function') throw TypeError('A frame writer is required');
      const session = active;
      const buffer = document.createElement('canvas'),
        { width, height } = canvas;
      buffer.width = width;
      buffer.height = height;
      const ctx = buffer.getContext('2d', { alpha: false });
      if (!ctx) throw Error('Cannot allocate the frame buffer');
      if(!Number.isInteger(first)||!Number.isInteger(last)||first<0||last>session.count||last<=first)throw RangeError('Invalid export range');
      shutterSamples(session.doc,first,samples,shutter);
      for (let i = first; i < last; i++) {
        const angle=adaptive?motionShutter(session,i,ratio,shutter):shutter;
        const taps = shutterSamples(session.doc, i, adaptive && !angle ? 1 : samples, angle);
        for (const [k, tap] of taps.entries()) {
          signal?.throwIfAborted();
          if (
            active !== session ||
            canvas.width !== width ||
            canvas.height !== height ||
            renderer.getContext().isContextLost()
          )
            throw Error('Preview changed during export');
          const frame = session.seek(tap.time, ratio, speech?.(session.doc, tap.time)),
            cam = frame.camera;
          const aspect = cam.aspect;
          try {
            cam.setViewOffset(width, height, tap.x, tap.y, width, height);
            base(frame);
            ctx.globalAlpha = 1 / (k + 1);
            ctx.drawImage(canvas, 0, 0);
          } finally {
            cam.aspect = aspect;
            cam.clearViewOffset();
          }
        }
        if (session.doc.captions.length || session.doc.overlays.length) {
          const time = i / session.doc.fps;
          prepare(session, time, speech?.(session.doc, time));
          ctx.globalAlpha = 1;
          ctx.drawImage(layer, 0, 0);
        }
        const blob = await png(buffer);
        signal?.throwIfAborted();
        await write(blob, i, i / session.doc.fps);
      }
    },
    dispose() {
      active?.dispose();
      plane.geometry.dispose();
      plane.material.map.dispose();
      plane.material.dispose();
      finish.dispose();
      renderer.dispose();
    },
  };
}
// Real-time recording is optional. The PNG path above is deterministic
// even when the GPU cannot sustain real-time playback.
export function record(canvas, fps, audio, limit = 256 * 1024 * 1024) {
  if (!globalThis.MediaRecorder || !canvas.captureStream)
    throw Error('Recording unavailable. Use PNG export.');
  const mimeType = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) =>
    MediaRecorder.isTypeSupported(t),
  );
  if (!mimeType) throw Error('WebM recording unavailable');
  const stream = canvas.captureStream(fps);
  const tracks = stream.getVideoTracks();
  if (audio) for (const a of audio.getAudioTracks()) stream.addTrack(a);
  let recorder;
  try {
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6500000 });
  } catch (error) {
    tracks.forEach((t) => t.stop());
    throw error;
  }
  const chunks = [];
  let bytes = 0,
    failed;
  const done = new Promise((resolve, reject) => {
    recorder.ondataavailable = ({ data }) => {
      bytes += data.size;
      if (bytes > limit) {
        failed = Error('Recording exceeds the size limit');
        if (recorder.state === 'recording') recorder.stop();
      } else if (data.size) chunks.push(data);
    };
    recorder.onerror = (e) => {
      failed = e.error ?? Error('Recorder failed');
    };
    recorder.onstop = () => {
      tracks.forEach((t) => t.stop());
      if (failed || !chunks.length) reject(failed ?? Error('Empty recording'));
      else resolve(new Blob(chunks, { type: 'video/webm' }));
    };
  });
  try {
    recorder.start(1000);
  } catch (error) {
    tracks.forEach((t) => t.stop());
    throw error;
  }
  return {
    done,
    stop() {
      if (recorder.state !== 'inactive') recorder.stop();
    },
  };
}

// Playback telemetry only. Never advance simulation or change export time.
export function playbackMeter(doc, warmup = 10) {
  const budget = 1000 / doc.fps;
  const shots = doc.sequence.filter((s) => s.camera);
  const cuts = shots.filter((s) => s.cut).map((s) => ({ time: s.time, costs: [], gaps: [] }));
  const gaps = [],
    costs = [];
  let previous,
    droppedFrames = 0,
    worst;
  function stats(values) {
    if (!values.length) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const percentile = (p) => sorted[Math.ceil(p * sorted.length) - 1];
    return {
      count: sorted.length,
      mean: sorted.reduce((a, b) => a + b, 0) / sorted.length,
      median: percentile(0.5),
      p95: percentile(0.95),
      p99: percentile(0.99),
      max: sorted.at(-1),
    };
  }
  function sample(now, time, cost) {
    if (warmup-- > 0) return;
    const frame = Math.floor(time * doc.fps + 1e-7);
    const gap = previous ? now - previous.now : 0;
    if (previous && gap > 0) {
      gaps.push(gap);
      droppedFrames += Math.max(0, frame - previous.frame - 1);
      if (!worst || gap > worst.gap) worst = { time, frame, gap };
    }
    costs.push(cost);
    for (const cut of cuts)
      if (Math.abs(time - cut.time) <= 0.2 || (previous?.time < cut.time && time >= cut.time)) {
        cut.costs.push(cost);
        if (gap > 0) cut.gaps.push(gap);
      }
    previous = { now, time, frame };
  }
  function report() {
    const intervals = stats(gaps),
      findings = [];
    if (intervals && (intervals.p95 > budget * 1.1 || droppedFrames)) {
      const index = shots.findLastIndex((s) => s.time <= worst.time);
      findings.push({
        code: 'framePacing',
        severity: 'WARNING',
        episode: doc.title ?? 'Untitled',
        shot: index + 1,
        preset: shots[index]?.camera,
        time: worst.time,
        frame: worst.frame,
        measured: worst.gap,
        expected: budget,
        cause: 'Slow preview frame or skipped timeline samples',
        repair: 'Check GPU load and cut costs. Verify offline frames separately.',
      });
    }
    return {
      fps: doc.fps,
      budget,
      intervals,
      submission: stats(costs),
      droppedFrames,
      findings,
      cuts: cuts.map((c) => ({ time: c.time, submission: stats(c.costs), intervals: stats(c.gaps) })),
    };
  }
  return { sample, report };
}
