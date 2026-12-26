import { installAerialSet } from '../world/aerial.mjs';
const block = (kind, at, size, color) => ({ kind, at, size, color });
export const environment = {
  world: 'openSea',
  lighting: 'morning',
  props: [{ id: 'sailingShip', physical: { base: [0, 0, 0] }, at: [1.6, 0, -8], scale: 0.94 }],
};
export function stage({ world, scene, items, time }) {
  // Deck datum is at the planted soles. Leave freeboard above the 14 cm swell.
  for (const tile of world.tiles.values()) {
    const water = tile.getObjectByName('Water');
    if (!water || water.userData.harbor) continue;
    const pos = water.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      // Let the sea return to its surveyed height at the mooring.
      const weight = Math.min(1, Math.max(0, (pos.getZ(i) + 6) / 3));
      pos.setY(i, -0.24 * weight);
    }
    pos.needsUpdate = true;
    water.geometry.computeBoundingSphere();
    water.userData.harbor = true;
  }
  installAerialSet(world, 'dock', {
    parts: [
      block('dock', [0, -0.45, 1], [18, 0.72, 6], 0x94603c),
      ...Array.from({ length: 30 }, (_, i) =>
        block('ground', [i * 0.6 - 8.7, -0.045, 1], [0.58, 0.09, 6], i % 2 ? 0xcd905e : 0xe7ab76),
      ),
      ...[-1.6, 5].flatMap((x) => [
        block('bollard', [x, 0.84, 3], [0.42, 1.68, 0.42], 0x193348),
        block('cap', [x, 1.72, 3], [0.5, 0.12, 0.5], 0xffba40),
      ]),
      ...[-6, -4, -2, 0, 2, 4, 6].map((x) => block('rail', [x, 0.45, -1.9], [0.16, 0.9, 0.16], 0x264957)),
      block('trim', [0, 0.93, -1.9], [12.2, 0.09, 0.11], 0x264957),
    ],
  });
}
