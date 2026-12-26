// Diagnostic inputs for the real production path. Never add these to the story registry.
import { installAerialSet } from '../world/aerial.mjs';

const actor = { characters: [{ id: 'nico' }] };
function take(world, camera, focus, extra = {}, motion = {}, duration = 2) {
  return {
    world,
    duration,
    fps: 30,
    stability: { version: 1, strict: true },
    ...extra,
    sequence: [{ time: 0, camera, ...(focus ? { focus } : {}), motion }, ...(extra.sequence ?? [])],
  };
}
export const cases = {
  City: take('city', 'droneEstablishing', 'nico', actor),
  Landing: take('city', 'droneDive', 'nico', actor),
  Farm: take('farmland', 'droneFlyover', 'nico', actor),
  Reveal: take('farmland', 'droneDescentReveal', 'nico', actor),
  Ship: take('openSea', 'droneOrbit', 'sailingShip', {
    props: [{ id: 'sailingShip', physical: { base: [0, 0, 0] }, at: [0, 0, 0], scale: 0.55 }],
  }),
  Ocean: take('openSea', 'dronePullAway', 'sailingShip', {
    props: [{ id: 'sailingShip', physical: { base: [0, 0, 0] }, at: [0, 0, 0], scale: 0.5 }],
  }),
  Desk: take(
    'waitingRoom',
    'birdEyeReveal',
    'desk',
    {
      props: [
        { id: 'desk', at: [0, 0, 0] },
        { id: 'apple', at: [-0.48, 1, 0.12] },
        { id: 'laptop', at: [0.32, 1, 0] },
      ],
    },
    {},
  ),
  Sailing: take(
    'openSea',
    'droneFollow',
    'sailingShip',
    {
      props: [{ id: 'sailingShip', physical: { base: [0, 0, 0] }, scale: 0.5, at: [0, 0, 0] }],
      sequence: [{ time: 0, actor: 'sailingShip', move: [2, 0, -2], duration: 1.8 }],
    },
    { distance: 15, anticipation: 0.14, deadzone: [0.05, 0.03] },
  ),
  Section: take('farmland', 'verticalCrossSection', null, {}, { opening: 'lowerDeck' }),
  Hatch: take('shipDeck', 'verticalCrossSection', null, {}, { opening: 'hatchOpening' }),
  Window: take('farmland', 'droneThroughWindow', null, {}, { opening: 'windowOpening' }),
  Car: take(
    'city',
    'droneFollow',
    'sedan',
    {
      props: [{ id: 'sedan', at: [0, 0, 2] }],
      sequence: [{ time: 0, actor: 'sedan', move: [0, 0, -3], duration: 1.8 }],
    },
    { deadzone: [0.06, 0.035], anticipation: 0.12 },
  ),
  Crowd: take('farmland', 'droneRise', 'nico', {
    characters: [{ id: 'nico' }, { id: 'rosa', at: [-1.22, 0, -1.6] }, { id: 'oscar', at: [1.22, 0, -1.6] }],
  }),
  Route: take(
    'forest',
    'droneLocationTransition',
    null,
    { locations: ['forest', 'farmland'], connections: [{ length: 8 }] },
    { duration: 2.5 },
    2.5,
  ),
};
const block = (kind, at, size, color) => ({ kind, at, size, color });
export function stage(name, { world }) {
  if (name === 'Section')
    installAerialSet(world, 'levels', {
      openings: [
        {
          id: 'lowerDeck',
          kind: 'section',
          openThroughHold: true,
          at: [0, 4.5, 2],
          size: [6, 5.6],
          span: [8, 6.6],
          color: 0xe0c8a9,
        },
      ],
      parts: [
        block('wall', [0, 4.5, -1.1], [8, 7.4, 0.2], 0xfff4d9),
        block('ground', [0, 0.75, 1.5], [8, 1.5, 5], 0xd6c4a8),
        block('wall', [0, 1.7, -1.5], [10, 3.4, 0.6], 0xcab790),
        block('ground', [0, 8.06, 0.5], [8, 0.5, 3], 0x739148),
        ...[-2.4, -1.4, 1.4, 2.4].map((x) => block('wall', [x, 3.1, -0.9], [0.12, 2.6, 0.16], 0xc0a57a)),
        block('ground', [0, 1.6, 0.5], [6.2, 0.2, 3], 0xe4bb8b),
        block('floor', [0, 4.5, 0.5], [6.2, 0.32, 3], 0xe1c293),
        ...[2.23, 5.25].flatMap((y, i) => {
          const x = i ? 0.8 : -1;
          return [
            block('trim', [x, y + 0.42, 1], [i ? 1.05 : 1.83, 0.1, 0.1], 0x71574b),
            ...[-1, 1].map((s) => block('trim', [x + s * 0.34, y, 1], [0.09, 0.98, 0.1], 0x895838)),
          ];
        }),
        block('box', [-1, 2.2, 0.4], [1.8, 1, 1], 0xe9c38a),
        block('box', [0.8, 5.16, 0.4], [1, 1, 1], 0x84aeb7),
        ...[-3, 3].map((x) => block('wall', [x, 4.5, 0.5], [0.2, 6, 3], 0xb7824b)),
      ],
    });
  if (name === 'Hatch' || name === 'Window') {
    const hatch = name === 'Hatch';
    installAerialSet(world, 'passage', {
      openings: [
        {
          id: hatch ? 'hatchOpening' : 'windowOpening',
          kind: hatch ? 'hatch' : 'window',
          at: [0, 5, 3],
          size: [1.35, 1.6],
          span: [7, 5],
          color: 0xd4ae74,
        },
      ],
      parts: [
        block('floor', [0, 2, 2], [7, 0.16, 8], 0xce9c63),
        block('wall', [0, 4.6, -2], [7, 5.2, 0.2], 0xe0e9e6),
        block('box', [-0.26, 3, -0.8], [1.4, 1.84, 1], 0xdda973),
        block('box', [0, 4.46, -0.8], [0.7, 1.08, 0.7], 0xe18662),
        block('trim', [0, 4.52, -0.43], [0.54, 0.38, 0.04], 0xfcf3d6),
        block('trim', [0, 4.5, -0.4], [0.4, 0.06, 0.03], 0x614947),
        block('trim', [0, 5.04, -0.8], [0.75, 0.08, 0.75], 0x874634),
        block('box', [0, 2.31, 2], [0.42, 0.46, 0.78], 0x27434a),
        block('box', [0, 2.58, 2], [0.34, 0.1, 0.68], 0xe8a958),
        ...[-1, 1].map((x) => block('wall', [x, 4.6, -1.78], [0.16, 5, 0.22], 0x948571)),
      ],
    });
  }
}
