// Only user-selected local files enter the mixer. Audio never drives a wall
// clock during a frame export. Cue times and visemes come from the scene.
export function activeCues(doc, t) {
  const clips = doc.audio.filter((c) => c.time <= t && t < c.time + c.duration);
  const speaking = clips.some((c) => ['dialogue', 'narration'].includes(c.kind));
  return clips.map((c) => ({
    ...c,
    offset: t - c.time,
    volume: c.gain * (speaking && c.kind === 'ambience' ? 0.29 : 1),
  }));
}
// Loudness is a fallback for unannotated speech, not a phoneme recognizer.
export function mouthLevel(buffer, offset) {
  if (offset < 0 || offset >= buffer.duration) return 0;
  const wave = buffer.getChannelData(0),
    sample = Math.round(offset * buffer.sampleRate);
  const half = Math.round(buffer.sampleRate * 0.029);
  const lo = Math.max(0, sample - half),
    hi = Math.min(wave.length, sample + half);
  let power = 0;
  for (let i = lo; i < hi; i++) power += wave[i] * wave[i];
  return Math.min(1, Math.max(0, Math.sqrt(power / Math.max(1, hi - lo)) - 0.006) * 7);
}
export function audioMixer() {
  let ctx,
    bus,
    output,
    closed = false;
  const buffers = new Map(),
    playing = new Map();
  const release = (entry) => {
    entry.source.onended = null;
    entry.source.stop();
    for (const n of entry.nodes) n.disconnect();
  };
  function stop() {
    for (const e of playing.values()) release(e);
    playing.clear();
  }
  async function ready() {
    if (closed) throw Error('Mixer closed');
    if (!ctx) {
      ctx = new AudioContext();
      bus = ctx.createDynamicsCompressor();
      bus.connect(ctx.destination);
      output = ctx.createMediaStreamDestination();
      bus.connect(output);
    }
    await ctx.resume();
  }
  async function load(files,hashes={}) {
    if (files.length > 32 || files.reduce((a, f) => a + f.size, 0) > 64 * 1024 * 1024)
      throw RangeError('Choose up to 32 files totalling 64 MB');
    await ready();
    const decoded = new Map();
    let samples = 0;
    for (const file of files) {
      const id = file.name.replace(/\.[^.]+$/, '');
      if (decoded.has(id) || !/^[a-zA-Z][\w-]{0,63}$/.test(id))
        throw RangeError('Use unique cue filenames such as line1.wav');
      const bytes=await file.arrayBuffer();
      if(Object.hasOwn(hashes,id)){
        const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
        const hex=[...digest].map(v=>v.toString(16).padStart(2,'0')).join('');
        if(hex!==hashes[id])throw Error('Audio changed for '+id+'. Rebuild and repeat the action review.');
      }
      const data = await ctx.decodeAudioData(bytes);
      samples += data.length * data.numberOfChannels;
      if (samples > 32e6) throw RangeError('Use shorter audio clips');
      decoded.set(id, data);
    }
    stop();
    buffers.clear();
    for (const [id, value] of decoded) buffers.set(id, value);
  }
  function update(production, t, camera) {
    if (!ctx) return;
    const active = activeCues(production.doc, t),
      ids = new Set();
    for (const cue of active) {
      const buffer = buffers.get(cue.id);
      if (!buffer || cue.offset >= buffer.duration) continue;
      const key = cue.id + '/' + cue.time + '/' + (cue.actor ?? '');
      ids.add(key);
      let entry = playing.get(key);
      if (entry && Math.abs(ctx.currentTime - entry.start - cue.offset) > 0.11) {
        release(entry);
        playing.delete(key);
        entry = null;
      }
      if (!entry) {
        const source = ctx.createBufferSource(),
          volume = ctx.createGain(),
          pan = ctx.createStereoPanner();
        const nodes = [source, volume, pan];
        source.buffer = buffer;
        source.connect(volume);
        volume.connect(pan);
        pan.connect(bus);
        if (cue.reverb) {
          for (const d of [0.062, 0.113, 0.176]) {
            const delay = ctx.createDelay(0.3),
              wet = ctx.createGain();
            delay.delayTime.value = d;
            wet.gain.value = cue.reverb * 0.22 * (1 - d * 3);
            pan.connect(delay);
            delay.connect(wet);
            wet.connect(bus);
            nodes.push(delay, wet);
          }
        }
        entry = { nodes, source, volume, pan, start: ctx.currentTime - cue.offset };
        playing.set(key, entry);
        source.start(0, cue.offset, Math.min(buffer.duration - cue.offset, cue.duration - cue.offset));
      }
      const point = cue.actor
        ? production.items.get(cue.actor).root.getWorldPosition(camera.position.clone())
        : null;
      const attenuation = point ? 1 / (1 + 0.042 * camera.position.distanceTo(point)) : 1;
      const x = point ? point.project(camera).x : 0;
      entry.pan.pan.setTargetAtTime(
        Number.isFinite(x) ? Math.max(-1, Math.min(1, x)) : 0,
        ctx.currentTime,
        0.018,
      );
      entry.volume.gain.setTargetAtTime(attenuation * cue.volume, ctx.currentTime, 0.016);
    }
    for (const [key, e] of playing)
      if (!ids.has(key)) {
        release(e);
        playing.delete(key);
      }
  }
  function speech(doc, t) {
    const levels = new Map();
    for (const cue of activeCues(doc, t)) {
      if (!cue.actor || cue.phonemes.length || cue.kind !== 'dialogue' || !buffers.has(cue.id)) continue;
      levels.set(cue.actor, mouthLevel(buffers.get(cue.id), cue.offset));
    }
    return levels;
  }
  return {
    load,
    stop,
    update,
    speech,
    missing: (doc) => [...new Set(doc.audio.filter((c) => !buffers.has(c.id)).map((c) => c.id))],
    stream: () => output?.stream,
    dispose() {
      closed = true;
      stop();
      buffers.clear();
      ctx?.close();
    },
  };
}
