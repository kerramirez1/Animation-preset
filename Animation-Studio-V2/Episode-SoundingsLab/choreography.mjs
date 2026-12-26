// Marine duty operator and receiver, both on the standard hybrid rig.
export const characters = [
  { id: 'nico', at: [-0.59, 0, 0], costume: 'engineer', accessories: ['glasses', 'boots'] },
  { id: 'vera', at: [0.59, 0, 0], costume: 'doctor', accessories: ['watch'] },
];
export const actions = [
  { time: 0.15, actor: 'gate', value: 1, duration: 1.25 },
  { time: 2, actor: 'kit', value: 1, duration: 1 },
  { time: 3.5, actor: 'nico', action: 'pickUp', target: 'meter', duration: 1.1 },
  { time: 4.7, actor: 'nico', action: 'give', target: 'meter', handoff: 'vera', duration: 1.5 },
  { time: 6.25, actor: 'vera', action: 'putDown', target: 'meter', hand: 'L', duration: 1.15 },
];
