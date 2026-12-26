export const shots = [
  {
    time: 0,
    camera: 'objectRelativeTrack',
    focus: 'capsule',
    motion: {
      eye: [
        [-0.22, 0.14, 1.45],
        [0, 0.12, 1.2],
      ],
      aim: [
        [0, 0, 0],
        [0, 0, 0],
      ],
      lens: [44, 44],
      hold: 0.1,
      settle: 0.2,
      anchor: 'core',
    },
  },
  {
    time: 2,
    camera: 'macroClueReveal',
    focus: 'capsule',
    motion: {
      eye: [
        [0, 0.12, 1.08],
        [0, 0.053, 0.97],
      ],
      aim: [
        [0, 0, 0],
        [0, 0, 0],
      ],
      lens: [44, 44],
      hold: 0.1,
      settle: 0.2,
      anchor: 'mark',
    },
  },
  {
    time: 3,
    camera: 'explodedViewReveal',
    focus: 'capsule',
    motion: {
      eye: [
        [0, 0.05, 1.1],
        [-0.62, 1.1, 1.9],
      ],
      aim: [
        [0, 0, 0],
        [0, 0.1, 0],
      ],
      lens: [44, 44],
      hold: 0.1,
      settle: 0.2,
      anchor: 'core',
      joint: 'cap',
    },
  },
  {
    time: 5,
    camera: 'stableHold',
    focus: 'nico',
    include: ['vera'],
    cut: true,
    reason: 'Reveal both operators at handoff',
  },
  { time: 7.25, camera: 'reactionPunch', focus: 'vera', reason: 'Watch the receiver confirm the sample' },
];
export function holdStart({ time, camera }) {
  if (time >= 5) {
    camera.position.set(0.25, 2.24, 10);
    camera.lookAt(0.25, 2.24, 0);
    camera.fov = 45;
    camera.zoom = 1;
  }
}
