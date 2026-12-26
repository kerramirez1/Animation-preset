// Diagnostic variant only. Keep the episode, acting, props and clock intact.
export function variant(original) {
  const doc = structuredClone(original);
  doc.stability = { version: 1 };
  // Separate the two visitors along the gallery so the front actor
  // does not hide the other actor's eyes in the wider two-shot.
  doc.characters.find((c) => c.id === 'visitor3').at = [4.75, 0, -2.05];
  doc.characters.find((c) => c.id === 'visitor2').at[0] = 4.65;
  const painting = doc.props.find((p) => p.id === 'painting');
  painting.physical.anchors = {
    screw: [0.655, 0.84, 0.079],
    wood: [0.655, 0.455, 0.078],
    print: [0.13, 0.455, 0.08],
  };
  for (const s of doc.sequence.filter((e) => e.camera)) {
    s.motion = { mode: 'locked' };
    if (s.time === 6.88) {
      delete s.cut;
      s.include = ['painting'];
    }
    if (s.time === 13.73) s.framing = 'dialogue';
    if (s.time === 17.4) {
      s.include = ['visitor3'];
      s.motion = { mode: 'twoShotHold' };
    }
    if (s.time === 28.98) s.motion = { mode: 'dampedFollow' };
    if (s.time === 38.25) s.motion = { mode: 'dampedFollow', axes: 'x' };
    if (s.time === 44.82)
      s.motion = { mode: 'detailInsert', anchor: 'screw', size: [0.105, 0.095], coverage: 0.5 };
    if (s.time === 59.82) s.motion = { mode: 'slowPullback' };
  }
  for (const [time, anchor, reason] of [
    [46.66, 'wood', 'Clean wood edge'],
    [48.6, 'print', 'Printed copy'],
  ])
    doc.sequence.push({
      time,
      cut: true,
      reason,
      camera: 'insert',
      focus: 'painting',
      motion: {
        mode: 'detailInsert',
        anchor,
        size: anchor === 'wood' ? [0.11, 0.13] : [0.13, 0.11],
        coverage: 0.51,
      },
    });
  doc.sequence.sort((a, b) => a.time - b.time);
  return doc;
}

export function directVariant(direct) {
  return (frame) => {
    direct(frame);
    if (frame.time >= 17.4 && frame.time < 21.12) {
      frame.camera.position.set(0.3, 1.6, 3.85);
      frame.camera.lookAt(4.8, 1.5, -1.1);
    }
  };
}
