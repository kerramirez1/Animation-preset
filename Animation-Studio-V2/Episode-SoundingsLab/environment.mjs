export const environment = {
  world: 'tidalLab',
  lighting: 'fluorescent',
  props: [
    { id: 'gate', type: 'pressureGate', at: [-1.05, 0, -4] },
    { id: 'bench', type: 'wetBench', at: [0, 0, 0.93] },
    { id: 'kit', type: 'tideCase', place: { relation: 'on', target: 'bench', offset: [-0.86, 0, 0] } },
    { id: 'meter', type: 'salinityProbe', place: { relation: 'on', target: 'bench', offset: [0, 0, -0.26] } },
  ],
};
