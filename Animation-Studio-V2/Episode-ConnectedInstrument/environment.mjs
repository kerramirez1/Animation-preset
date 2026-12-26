export const environment = {
  world: 'tidalLab',
  lighting: 'fluorescent',
  props: [
    { id: 'bench', type: 'wetBench', at: [0, 0, 0.93] },
    { id: 'meter', type: 'salinityProbe', place: { relation: 'on', target: 'bench', offset: [0, 0, -0.26] } },
    { id: 'capsule', type: 'sampleCapsule', at: [-1.16, 0.92, 0.93] },
  ],
};
export function stage({ world, scene, items, time, camera }) {}
