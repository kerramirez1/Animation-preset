import * as T from 'three';
import { rig, ink, steel, gold, ruby, cream, teal, wood, sides, PI, sin, cos, wheel } from './rig.mjs';
import { seaLevel } from '../world/weather.mjs';
const fleet = {
  sedan: [1.88, 4.56, 1.58, ruby],
  suv: [2.12, 4.95, 1.94, teal],
  jeepney: [2.2, 6.41, 2.29, gold],
  deliveryVan: [2.2, 5.4, 2.63, cream],
  cargoTruck: [2.6, 8.4, 3.14, teal],
  bus: [2.57, 10.1, 3.16, ruby],
  policeCar: [1.89, 4.56, 1.59, ink],
  ambulance: [2.29, 5.78, 2.68, cream],
  fireTruck: [2.54, 7.69, 3.04, ruby],
  excavator: [2.62, 4.16, 2.69, gold],
  bulldozer: [2.68, 4.29, 2.68, gold],
  crane: [2.49, 6.2, 2.77, gold],
  steamTrain: [2.68, 7.51, 3.88, teal],
  passengerTrain: [2.76, 9.6, 3.75, cream],
  cargoTrain: [2.75, 9.33, 3.66, ruby],
  horseCarriage: [1.73, 3.34, 2.58, wood],
  woodenWagon: [1.87, 3.67, 1.61, wood],
};
const bikes = ['motorcycle', 'bicycle', 'tricycle', 'pedicab'],
  boats = ['fishingBoat', 'yacht', 'sailingShip', 'banca'],
  air = ['airplane', 'helicopter', 'hotAirBalloon'];
export const watercraft = Object.freeze(boats);
export const vehicleIds = [...Object.keys(fleet), ...bikes, ...boats, ...air];
export function vehicle(lib, id, model) {
  const { b, part, anchor, finish, root } = rig(lib, id);
  const seat = (x, y, z, p = root) => anchor('seat', x, y, z, p);
  if (boats.includes(id)) {
    const banca = id === 'banca',
      sail = id === 'sailingShip',
      w = banca ? 1.22 : sail ? 3.8 : 2.82,
      l = sail ? 10 : 6;
    const hull = part(
      'hull',
      0,
      0,
      0,
      (m) => {
        for (let j = 0; j < 24; j++) {
          const width = w * (1 - 0.78 * ((j - 11.5) / 12) ** 2),
            z = (l * (j - 11.5)) / 24;
          m.box(id === 'yacht' ? cream : teal, 0, 0.08, z, width, 0.91, l / 24 + 0.002);
          m.box(wood, 0, 0.53, z, width, 0.067, l / 24, 'wood');
          for (const s of sides) m.box(ruby, width * s * 0.49, 0.59, z, 0.061, 0.16, l / 24);
        }
        if (sail) {
          m.beam(wood, [0, 0.42, 0], [0, 7, 0], 0.15, 'wood');
          for (const s of sides) m.beam(cream, [0, 6.8, 0], [s * 1.76, 0.64, -1.13], 0.031);
        } else if (banca)
          for (const s of sides) {
            m.box(wood, s * 1.68, 0.14, 0, 0.18, 0.16, 4.7, 'wood');
            for (const z of [-1, 1]) m.beam(wood, [0, 0.64, z], [s * 1.72, 0.18, z], 0.092, 'wood');
          }
        else {
          m.box(cream, 0, 1.27, -1, 1.72, 1.46, 2);
          m.box(ink, 0, 2.06, -1, 2, 0.14, 2.31);
          for (const s of sides) m.box(0x67a3c7, 0.87 * s, 1.58, -1, 0.04, 0.61, 1.69, 'glass');
          if (id === 'fishingBoat') m.beam(wood, [0, 1, -1.65], [0, 3.46, -2.98], 0.085);
        }
      },
      (g, t) => {
        const h = (x, z) => seaLevel(x, z, t, model?.amplitude || 0.14);
        g.position.y = h(0, 0);
        g.rotation.z = Math.atan2(h(1, 0) - h(-1, 0), 2);
        g.rotation.x = Math.atan2(h(0, -2) - h(0, 2), 4);
      },
    );
    if (sail)
      part(
        'sail',
        0,
        6.71,
        0,
        (m) => {
          for (let j = 0; j < 11; j++)
            m.box(cream, 0, -j * 0.38, 0.32 + 0.44 * sin((j * PI) / 10), 3.76, 0.407, 0.077, 'linen');
        },
        (g, t) => (g.scale.z = 1 + 0.18 * sin(t * 2)),
        hull,
      );
    seat(0, 0.61, 1.24, hull);
    // Use hull-local sockets so heave and pitch stay coherent at every seek.
    anchor('deckCenter', 0, 0.5635, 0, hull);
    anchor('shipBow', 0, 0.5635, l * 0.46, hull);
    anchor('shipStern', 0, 0.5635, -l * 0.46, hull);
  } else if (air.includes(id)) {
    if (id === 'hotAirBalloon') {
      b.box(wood, 0, 0.56, 0, 1.58, 1.07, 1.58, 'thatch');
      for (let j = 0; j < 12; j++) {
        const x = sin((j * PI) / 6),
          z = cos((j * PI) / 6);
        b.part('ball', j % 2 ? ruby : gold, 1.49 * x, 6, 1.49 * z, 2.37, 5.72, 2.37, 'linen');
        b.beam(wood, [x * 0.72, 0.99, z * 0.72], [x * 1.31, 3.82, z * 1.31], 0.037);
      }
      seat(0, 0.31, 0);
    } else {
      const heli = id === 'helicopter';
      b.part('ball', cream, 0, 1.46, 0, 2.08, 2.16, heli ? 4.72 : 9.24);
      b.part('ball', 0x347691, 0, 1.81, heli ? 1.52 : 3.29, 1.78, 1.16, 1.84, 'glass');
      b.box(ruby, 0, 1.63, -3.1, 0.44, 0.52, 4);
      b.box(teal, 0, 2.21, -4.77, 0.14, 1.72, 0.86);
      b.box(teal, 0, 1.61, -4.44, 3.12, 0.104, 0.73);
      if (heli)
        part(
          'rotor',
          0,
          2.85,
          0,
          (m) => {
            m.box(ink, 0, -0.18, 0, 0.17, 0.64, 0.17);
            for (const a of [0, PI / 2]) m.box(ink, 0, 0, 0, 10, 0.065, 0.24, 'patina', a);
          },
          (g, t) => (g.rotation.y = t * 13),
        );
      else b.box(cream, 0, 1.12, 0, 11, 0.23, 1.72);
      for (const s of sides) {
        b.box(ink, s * 0.73, 0.41, 0, 0.067, 0.77, 0.18);
        b.box(ink, s * 0.73, 0.098, 0, 0.14, 0.144, 2.48);
      }
      seat(0, 0.77, 0.85);
    }
  } else if (bikes.includes(id)) {
    const sidecar = bikes.indexOf(id) > 1;
    for (const z of [-0.76, 0.76]) {
      part(
        'wheel',
        0,
        0.37,
        z,
        (m) => wheel(m, 0.74, 0.115),
        (g, t, u, d) => (g.rotation.x = d / 0.37),
      );
      b.beam(ink, [0, 0.37, z], [0, 1.12, z * 0.54], 0.072);
      b.beam(teal, [0, 0.37, z], [0, 0.54, 0], 0.078);
    }
    b.beam(ruby, [0, 0.45, -0.04], [0, 1.08, -0.36], 0.07);
    b.beam(teal, [0, 1, -0.37], [0, 1, 0.42], 0.1);
    b.box(ink, 0, 1.11, -0.35, 0.29, 0.115, 0.36);
    b.box(steel, 0, 1.15, 0.42, 0.79, 0.076, 0.08);
    if (['motorcycle', 'tricycle'].includes(id))
      b.part('cushion', ruby, 0, 0.78, 0.064, 0.43, 0.52, 0.74, 'patina');
    if (sidecar) {
      b.box(teal, 0.68, 0.56, 0, 0.91, 0.36, 1.51);
      b.box(gold, 0.71, 1.85, 0, 1.17, 0.13, 1.67);
      for (const z of [-0.67, 0.67]) b.box(steel, 1.12, 1.22, z, 0.055, 1.31, 0.067);
      part(
        'side wheel',
        1.18,
        0.37,
        0,
        (m) => wheel(m, 0.74, 0.13),
        (g, t, u, d) => (g.rotation.x = d / 0.37),
      );
    }
    seat(0, 1.17, -0.31);
  } else {
    const [w, l, h, c] = fleet[id],
      train = id.endsWith('Train'),
      wagon = c === wood,
      heavy = h > 2.29,
      r = heavy ? 0.49 : 0.345;
    const front = l * 0.31;
    for (const s of sides)
      for (const j of sides)
        part(
          'wheel',
          s * w * 0.447,
          r,
          j * front,
          (m) => wheel(m, r * 2, r * 0.64),
          (g, t, u, d) => {
            g.rotation.order = 'YXZ';
            g.rotation.x = d / r;
            g.rotation.y = j > 0 && !train ? 0.21 * sin(0.33 * d) : 0;
          },
        );
    const body = part(
      'chassis',
      0,
      0,
      0,
      (m) => {
        m.part('cushion', c, 0, h * 0.415, 0, w, h * 0.33, l, wagon ? 'wood' : 'plain');
        m.box(ink, 0, h * 0.29, l * 0.5, w * 0.93, 0.15, 0.14, 'patina');
        if (id === 'jeepney') {
          // Stainless rear step, grab rails, bench seats and painted roof rack.
          const back = -l * 0.5;
          m.box(ink, 0, 1.34, back - 0.03, 1.09, 1.21, 0.074, 'patina');
          m.box(teal, 0, 0.89, back - 0.08, 1.04, 0.32, 0.055);
          m.box(steel, 0, 0.51, back - 0.11, 2.19, 0.14, 0.26, 'patina');
          m.box(steel, 0, 0.34, back - 0.26, 1.14, 0.088, 0.39, 'wornSteel');
          m.box(cream, 0, 0.89, back - 0.126, 0.56, 0.21, 0.022);
          for (let i = -2; i <= 2; i++) m.box(ink, i * 0.084, 0.89, back - 0.144, 0.044, 0.119, 0.024);
          m.box(teal, 0, 2.15, back + 0.05, 2.19, 0.34, 0.19);
          m.box(steel, 0, 2.336, -0.384, 2.21, 0.094, 5.87, 'patina');
          m.box(ruby, 0, 2.42, -0.42, 2.18, 0.1, 5.8, 'patina');
          for (let j = -4; j <= 4; j++)
            m.part(
              'ball',
              j % 2 ? cream : gold,
              0.213 * j,
              2.15,
              back - 0.061,
              0.118,
              0.118,
              0.041,
              'lamp',
            );
          for (const s of sides) {
            m.box(c, s * 0.805, 1.46, back + 0.02, 0.536, 1.42, 0.163, 'patina');
            m.box(0x354e60, s * 0.815, 1.64, back - 0.082, 0.433, 0.57, 0.058, 'glass');
            m.box(steel, s * 0.536, 1.519, back - 0.134, 0.052, 1.04, 0.064, 'patina');
            m.box(steel, s * 1.05, 1.53, back + 0.32, 0.068, 1.52, 0.089, 'patina');
            m.box(ink, s * 0.744, 1.35, -0.29, 0.395, 0.15, 4.82, 'linen');
            m.box(teal, s * 1.104, 0.926, 0, 0.038, 0.224, 5.79);
            for (const h of [0.77, 1.09, 1.36])
              m.box(steel, s * 1.13, h, -0.051, 0.035, 0.046, 5.92, 'patina');
            for (const h of [0.79, 1.04, 1.22])
              m.part(
                'ball',
                h > 1.1 ? gold : ruby,
                s * 0.852,
                h,
                back - 0.107,
                0.18,
                0.135,
                0.083,
                'lamp',
              );
            for (const h of [2.54, 2.69])
              m.box(steel, s * 0.976, h, -0.42, 0.044, 0.048, 5.36, 'patina');
            for (let i = 0; i < 6; i++)
              m.box(steel, s * 0.976, 2.57, -3 + i * 1.03, 0.044, 0.25, 0.046, 'patina');
            m.box(ink, s * 0.89, 0.42, back + 0.38, 0.36, 0.47, 0.1, 'matte');
          }
        }
        if (id !== 'woodenWagon') {
          m.box(c, 0, h * 0.96, -l * 0.052, w * 0.95, h * 0.092, l * 0.68, wagon ? 'wood' : 'plain');
          m.box(0x498198, 0, h * 0.759, l * 0.28, w * 0.84, h * 0.34, 0.058, 'windscreen');
          for (const s of sides) {
            for (const j of [-0.38, 0.28])
              m.box(c, s * w * 0.43, h * 0.75, l * j, 0.115, h * 0.48, 0.118);
            const count = train || id === 'bus' || id === 'jeepney' ? 7 : 2;
            for (let i = 0; i < count; i++) {
              const z = l * (-0.38 + (0.66 * (i + 0.5)) / count);
              m.box(0x70aacf, s * w * 0.46, h * 0.756, z, 0.052, h * 0.32, (l * 0.59) / count, 'glass');
            }
          }
        }
        for (const s of sides) {
          m.box(0xffeeaa, s * w * 0.35, h * 0.459, l * 0.5, w * 0.155, 0.145, 0.061, 'lamp');
          m.box(ruby, s * w * 0.34, h * 0.47, -l * 0.5, w * 0.16, 0.112, 0.062, 'lamp');
        }
        for (let i = -3; i <= 3; i++)
          m.box(steel, i * 0.096, h * 0.444, l * 0.51, 0.054, 0.24, 0.06, 'patina');
        if (['policeCar', 'ambulance', 'fireTruck'].includes(id))
          for (const s of sides)
            m.box(s > 0 ? ruby : 0x225bff, s * 0.27, h + 0.084, 0, 0.53, 0.17, 0.24, 'lamp');
        if (id === 'jeepney' || id === 'fireTruck')
          for (const s of sides)
            for (const y of [0.59, 0.79])
              m.box(steel, s * w * 0.491, h * y, 0, 0.076, 0.063, l * 0.86, 'patina');
        if (id === 'cargoTruck' || id === 'cargoTrain' || id === 'deliveryVan')
          m.box(steel, 0, h * 0.78, -l * 0.22, w, 1.44, l * 0.55, 'wornSteel');
        if (id === 'steamTrain') {
          m.part(
            'pole',
            ink,
            0,
            h * 0.69,
            l * 0.21,
            w * 0.75,
            l * 0.61,
            w * 0.75,
            'patina',
            0,
            0,
            PI / 2,
          );
          m.part('pole', ink, 0, h, l * 0.38, 0.66, 1.28, 0.66);
        }
        if (id === 'bulldozer') m.box(gold, 0, 0.68, l * 0.57, w * 1.24, 1.1, 0.22, 'wornSteel');
      },
      (g, t, u, d) => (g.position.y = 0.023 * sin(d * 3)),
    );
    if (id === 'crane' || id === 'excavator')
      part(
        'boom',
        0,
        h * 0.65,
        l * 0.26,
        (m) => {
          m.box(gold, 0, 1.62, 0, 0.42, 3.34, 0.44);
          m.box(gold, 0, 3.14, 1.36, 0.4, 0.36, 2.96);
          m.beam(ink, [0, 3, 2.68], [0, 0.69, 2.68], 0.041);
          m.box(ink, 0, 0.62, 2.68, id === 'crane' ? 0.18 : 1.14, 0.44, 0.68);
        },
        (g, t, u) => (g.rotation.x = u * 0.83),
        body,
      );
    if (!wagon && ['night', 'sunset', 'candlelight'].includes(lib.mood)) {
      const lamp = new T.SpotLight(0xffdfae, 54, 16, 0.45, 0.62, 1.28);
      lamp.position.set(0, h * 0.46, l * 0.52);
      lamp.target.position.set(0, 0, l * 0.52 + 7);
      body.add(lamp, lamp.target);
    }
    const door = part(
      'door',
      w * 0.49,
      h * 0.53,
      front,
      (m) => {
        m.box(c, 0, 0, -0.48, 0.078, h * 0.36, 0.99);
        m.box(steel, 0.069, 0.13, -0.72, 0.046, 0.048, 0.19);
      },
      (g, t, u) => (g.rotation.y = -1.25 * u),
      body,
    );
    anchor('door', 0.09, 0.14, -0.72, door);
    seat(0.34, h * 0.53, 0.16 * l, body);
    anchor('passenger', -0.38, h * 0.53, -0.14 * l, body);
    const steering = part(
      'steering',
      0.38,
      h * 0.64,
      0.22 * l,
      (m) => m.part('ring', ink, 0, 0, 0, 0.49, 0.49, 0.59),
      (g, t, u, d) => (g.rotation.z = sin(0.33 * d)),
      body,
    );
    for (const s of sides) anchor(s < 0 ? 'wheelL' : 'wheelR', s * 0.225, 0.03, 0.015, steering);
  }
  return finish();
}
