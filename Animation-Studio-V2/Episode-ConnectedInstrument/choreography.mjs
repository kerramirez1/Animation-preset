export const characters = [
  { id: 'nico', at: [-0.59, 0, 0], costume: 'engineer' },
  { id: 'vera', at: [0.59, 0, 0], costume: 'doctor' },
];
export const actions = [
  { time: 3.2, actor: 'capsule', value: 1, duration: 0.6 },
  { time: 4.25, actor: 'capsule', value: 0, duration: 0.58 },
  { time: 5.1, actor: 'nico', action: 'pickUp', target: 'meter', duration: 1.1 },
  { time: 6.3, actor: 'nico', action: 'give', target: 'meter', handoff: 'vera', duration: 1.5 },
  { time: 7.85, actor: 'vera', action: 'putDown', target: 'meter', hand: 'L', duration: 1.1 },
];
export function perform({ time, items }) {
  const cell = items.get('capsule').root;
  const t = Math.max(0, Math.min(1, (time - 0.18) / 1.48)),
    u = t * t * t * (10 + t * (-15 + t * 6));
  cell.position.set(-1.16 + 0.6 * u, 0.92, 0.93 + 0.12 * Math.sin(u * Math.PI));
  cell.rotation.y = u * Math.PI * 2;
}
