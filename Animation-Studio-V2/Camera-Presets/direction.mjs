import { connectedStudies, presets, reelProfiles } from './Camera-Kit.mjs';

// The specific purpose of each ID lives in STORY-CAMERA.md. Keep the
// engineering defaults here so CLI, visual catalog and generated JSON agree.
const families = [
  [
    'locked',
    'dialogue shoulder pov',
    'dialogue',
    '2–6 s',
    'Hold both sight lines. Avoid a moving exchange outside the planned frame.',
  ],
  [
    'reaction',
    'reactionCutIn punchlineHold reactionShot reactionCloseup',
    'reaction',
    '.7–2 s',
    'Hold through recovery. Avoid a second push during the reaction.',
  ],
  [
    'slowPush',
    'push zoom punch dollyZoom focusAndPush openingHook suspenseBuildup',
    'action',
    '1.5–4 s',
    'Ease toward a clear clue. Avoid cropping the hand or moving through scenery.',
  ],
  [
    'slowPullback',
    'pull extremePullOut environmentalPullback reactionPullback pullAndDrift emotionalEnding',
    'environment',
    '2–5 s',
    'Land on context. Avoid retreating through a wall or losing the subject.',
  ],
  [
    'gentleArc',
    'arc orbit orbitPullOut orbitPushIn wideCinematicOrbit loopEnding',
    'environment',
    '3–6 s',
    'Check foreground parallax. Avoid circling past a face or wall.',
  ],
  [
    'dampedFollow',
    'follow lead wideStoryFollow tracking twoCharacterTracking',
    'action',
    '2–6 s',
    'Choose stable body centers. Avoid following a bobbing head.',
  ],
  [
    'actionTracking',
    'chase verticalFollow chaseSequence rescueSequence',
    'action',
    '1–4 s',
    'Leave room ahead of travel. Avoid using this response for dialogue.',
  ],
  [
    'controlledPan',
    'pan tilt truck pedestal crane rise sweep low overhead roll cinematicDrift pushAndDrift floatingCamera handheld characterIntroduction flashback',
    'environment',
    '2–5 s',
    'Give the move a destination. Avoid ambient drift or roll during a hold.',
  ],
  [
    'twoShotHold',
    'dialogueScene overShoulder',
    'dialogue',
    '2–6 s',
    'Keep both faces clear. Avoid switching at every spoken line.',
  ],
  [
    'detailInsert',
    'insert objectReveal',
    'reaction',
    '.8–2 s',
    'Measure a visible prop socket. Avoid framing the whole actor instead of the clue.',
  ],
  [
    'impactShake',
    'impactShake',
    'action',
    '0.5–1 s',
    'Use a single motivated impulse. Avoid sustained shake or repeated impacts.',
  ],
  [
    'reveal',
    'worldRoute rack door reveal subjectSwitch windowThrough undergroundReveal aerialSweep snapZoomOut objectToCharacterReveal causeAndEffectTracking windowToInteriorReveal establishingShot interiorReveal plotTwist followThroughDoor continuousTracking vehicleTravel droneTransition bridgeCrossing diveUnderwater overMountainReveal aroundCornerReveal hiddenTransition',
    'environment',
    '2–6 s',
    'Reveal the destination with an unobstructed landing. Avoid crossing solid geometry.',
  ],
];
const tags = {
  dialogue: 'static dialogue tahimik na eksena usapan',
  wideStoryFollow: 'naglalakad na character walking follow',
  twoCharacterTracking: 'dalawang nag-uusap kausap usapan',
  reactionShot: 'nakakagulat na balita surprise reaction',
  insert: 'pagsusuri ng ebidensiya tumitingin sa painting evidence detail inspection',
  establishingShot: 'pagpapakita ng lugar establishing location',
  reveal: 'dramatic reveal pagbubunyag',
  emotionalEnding: 'malungkot na ending sad farewell',
  chase: 'paghabol pursuit',
  suspenseBuildup: 'nakakatakot na eksena suspense horror',
};
export function directionFor(id, route = false) {
  if (Object.hasOwn(connectedStudies, id)) {
    const [use, tags, avoid, a, b] = connectedStudies[id];
    const wipe = id.endsWith('Wipe'),
      object = id === 'objectRelativeTrack' || id === 'macroClueReveal' || id === 'explodedViewReveal';
    const point = object ? [0, 0, 0] : [0, 2.25, 0];
    const motion = {
      mode: 'reveal',
      eye: [a, b],
      aim: wipe
        ? [
            [0, 1.75, 0],
            [0, 1.75, 0],
          ]
        : [point, point],
      lens: [44, 44],
      hold: 0.2,
      settle: 0.2,
      clearance: 0.12,
      ...(wipe ? { panel: 'post', edit: 1.2, window: 0.58 } : {}),
      ...(object ? { anchor: 'core' } : {}),
      ...(id === 'explodedViewReveal' ? { joint: 'cap' } : {}),
    };
    if (wipe)
      motion.eye = [
        [Math.sign(a[0]), 2.06, 5],
        [Math.sign(b[0]), 2.06, 5],
      ];
    if (!object && !wipe) motion.eye = [a, b].map(([x, y, z]) => [x, y + 0.5, z + 4]);
    const study = wipe ? 'Post' : object ? 'Instrument' : 'Harbor';
    return {
      study: 'Episode-Connected' + study + '/camera.mjs',
      title: presets[id].title,
      use,
      mode: 'reveal',
      framing: 'action',
      subjects: object ? '1 moving prop' : '1 primary',
      anchors: object
        ? 'core socket, metres relative to anchor'
        : wipe
          ? 'opaque post and focus'
          : 'world eye and aim in metres',
      mobile: '9:16, protect edges and caption band',
      transition: wipe ? 'Covered edit only' : 'Match landing, or motivate a distinct cut',
      duration: '2.4 s including handles',
      seconds: 2.4,
      damping: 'Quintic distance ramp',
      deadzone: 'No idle follow',
      avoid,
      keywords: ['connected', ...tags.split(' ')],
      example: {
        time: 0,
        camera: id,
        focus: object ? 'capsule' : wipe ? 'crate' : 'nico',
        framing: 'action',
        motion,
        reason: use,
      },
      fallback: avoid,
      clearance: 0.12,
      expected: use,
      easing: 'quintic',
    };
  }
  if (Object.hasOwn(reelProfiles, id)) {
    const { mode, seconds, range, amount, scaleRange, framing, use, avoid } = reelProfiles[id];
    const flight = reelProfiles[id].aerial ? reelProfiles[id] : null;
    const tracking = mode === 'actionTracking',
      transfer = id === 'subjectTransfer';
    const motion = seconds
      ? { mode, start: 0, duration: seconds, easing: 'quintic', ...(amount ? { amount } : {}) }
      : tracking
        ? { mode, deadzone: [0.12, 0.06], response: 0.3, settle: 0.5 }
        : { mode };
    const opening =
      id === 'droneThroughWindow'
        ? 'windowOpening'
        : id.startsWith('verticalCutaway')
          ? 'lowerDeck'
          : id === 'verticalCrossSection'
            ? 'hatchOpening'
            : undefined;
    const routeFlight = id === 'droneLocationTransition';
    const anchors = opening ?? (routeFlight ? 'routeAhead' : 'subjectCenter');
    if (opening) motion.opening = opening;
    return {
      title: presets[id].title,
      mode,
      framing,
      use,
      avoid,
      duration: range ? range.join('-') + ' s' : 'Full beat',
      seconds,
      range,
      scaleRange,
      expected: amount
        ? Math.round(amount * 100) + '% projected scale'
        : transfer
          ? 'Center the next speaker'
          : tracking
            ? 'Follow outside allowance'
            : id === 'gentleArc'
              ? '9 degree orbit'
              : 'Fixed pose',
      easing: tracking ? 'Filtered quintic' : seconds ? 'quintic' : 'Stationary',
      subjects: transfer ? '2' : '1 primary',
      anchors: transfer ? 'focus and target roots' : 'focus root',
      mobile: '9:16, reserve caption band and check final silhouette on phone',
      transition: 'Carry the last framing or specify a motivated cut',
      damping: tracking ? '.30 s response, .50 s settle' : 'No tracking',
      deadzone: tracking ? '12% horizontal, 6% vertical' : 'Tracking off',
      example: {
        time: 0,
        camera: id,
        ...(!opening && !routeFlight ? { focus: 'nico' } : {}),
        framing,
        motion,
        reason: use,
        ...(transfer ? { target: 'aya' } : {}),
      },
      keywords: [
        'reels',
        ...(id.startsWith('verticalCutaway') ? ['connected'] : []),
        ...use.toLowerCase().split(' '),
        ...(flight?.terms.split(' ') ?? []),
      ],
      ...(flight && {
        ...(id.startsWith('verticalCutaway') ? { study: 'Episode-ConnectedSection/camera.mjs' } : {}),
        aerial: true,
        anchors,
        capability: flight.capability,
        clearance: flight.clearance,
        fallback: flight.fallback,
        subjects: opening || routeFlight ? 'environment' : '1 primary',
        expected: flight.use + ' / ' + flight.capability,
        pitch: flight.pitch,
        yaw: flight.yaw,
        start: opening
          ? 'Measured approach or section'
          : routeFlight
            ? 'Route origin'
            : flight.distance[0] + ' m baseline at ' + flight.pitch[0] + ' degrees',
        landing: opening
          ? 'Clear exit or next level'
          : routeFlight
            ? 'Connected destination'
            : flight.distance[1] + ' m baseline at ' + flight.pitch[1] + ' degrees',
        characters:
          opening || routeFlight ? 'Stage an environment handoff' : 'Reduce elevation for face-led action',
        guide: 'AI/AERIAL.md',
      }),
    };
  }
  const family = families.find(([, ids]) => ids.split(' ').includes(id));
  if (!family) throw Error('Missing movement guide ' + id);
  const [mode, , framing, duration, avoid] = family;
  const pair = mode === 'twoShotHold' || id === 'twoCharacterTracking' || id === 'dialogue';
  const transfer = ['objectToCharacterReveal', 'causeAndEffectTracking'].includes(id);
  const detail = mode === 'detailInsert',
    tracking = ['dampedFollow', 'actionTracking'].includes(mode);
  const focus = detail ? 'painting' : id === 'objectToCharacterReveal' ? 'letter' : 'nico';
  const motion = detail ? { mode, anchor: 'image', coverage: 0.55 } : { mode };
  const example = {
    time: 0,
    camera: id,
    focus,
    framing,
    motion,
    ...(pair ? { include: ['aya'], target: 'aya' } : transfer ? { target: 'aya' } : {}),
  };
  return {
    mode,
    framing: example.framing,
    subjects: pair || transfer ? '2' : detail ? '1 prop' : route ? 'route + traveler' : '1 primary or group',
    mobile: route
      ? '9:16 with connected locations and a clear travel path'
      : '9:16, verify both safe edges and caption band',
    anchors: detail
      ? 'image or measured local socket'
      : pair
        ? 'both character roots'
        : transfer
          ? 'focus and target'
          : route
            ? 'route and traveler'
            : 'focus root',
    duration,
    transition:
      detail || mode === 'reaction'
        ? 'Motivated cut with reason, then hold'
        : 'Join on a shared path or use a justified cut',
    damping: tracking
      ? (mode === 'actionTracking' ? '.30 s' : '.38 s') + ' response, .50 s settle'
      : 'No extra tracking filter',
    deadzone: tracking ? '12% horizontal, 6% vertical' : 'Tracking off',
    avoid,
    example,
    keywords: tags[id]?.split(' ') ?? [],
  };
}
