import * as T from 'three';
import { group, mesh, geometry, dye, pathShape, band } from './ink.mjs';
import { panel, bead, line, oval } from './details.mjs';

export const portraits = ['jade', 'ember'];
const ink = 0x19122c;
function dot(parent, color, x, y, z, w, h = w) {
  const disc = geometry('iris-disc', () => new T.CircleGeometry(1, 28));
  const m = mesh(parent, disc, dye(color), x, y, z);
  m.scale.set(w, h, 1);
  m.castShadow = m.receiveShadow = false;
  return m;
}

// A single illustrated surface for each lock, with ink and reflected colour
// drawn along the contour. All the layers inherit the screen-facing head.
function lock(parent, color, z, outline) {
  const [[x, y], ...rest] = outline;
  const piece = mesh(parent, new T.ShapeGeometry(pathShape(x, y, rest), 18), dye(color), 0, 0, z);
  piece.receiveShadow = false;
  return piece;
}
export function jewelEye(parent, style) {
  const g = group(parent, 0, -0.02, 0.035);
  dot(g, ink, 0, 0, 0, 0.1, 0.079);
  const white = dot(g, 0xfff5ef, 0, -0.004, 0.004, 0.086, 0.062);
  const pupil = group(g, 0, 0, 0.008);
  dot(pupil, ink, 0, 0, 0, 0.048, 0.052);
  dot(pupil, style === 'jade' ? 0x28c6bd : 0xd98748, 0, -0.004, 0.004, 0.039, 0.043);
  dot(pupil, ink, 0, 0.005, 0.008, 0.029, 0.035);
  dot(pupil, 0xffffff, -0.015, 0.021, 0.012, 0.013);
  dot(pupil, 0xffffff, 0.017, -0.017, 0.012, 0.006);
  return (blink, open, gaze, look, hidden, wide) => {
    g.visible = !hidden;
    g.scale.y = Math.max(0.16, (1 - blink) * (wide ? 1.28 : open));
    pupil.visible = white.visible = g.scale.y > 0.19;
    pupil.position.x = 0.029 * gaze;
    pupil.position.y = 0.012 * look;
  };
}

export function hairLocks(parent, style) {
  const hair = group(parent);
  if (style === 'jade') {
    dot(hair, ink, -0.185, 0.464, 0, 0.19, 0.151);
    dot(hair, 0x303353, -0.19, 0.472, 0.006, 0.164, 0.123);
    line(hair, 0x90d6ff, 0.023, 0.008, [-0.32, 0.504], [-0.234, 0.561], [-0.16, 0.563]);
    line(hair, 0xffb146, 0.03, 0.012, [-0.44, 0.53], [0.1, 0.391]);
    bead(hair, -0.43, 0.53, 0.049, 0.032);
    for (const s of [-1, 1]) {
      const wing = group(hair);
      wing.scale.x = s;
      panel(
        wing,
        0x191a35,
        0.074,
        [
          [0, 0.419],
          [0.19, 0.599, 0.516, 0.389, 0.493, -0.03],
          [0.41, 0.185, 0.18, 0.178, 0, 0.342],
        ],
        0.012,
        0.009,
      );
      lock(wing, 0x323658, 0.086, [
        [0.007, 0.394],
        [0.18, 0.518, 0.361, 0.375, 0.438, 0.18],
        [0.301, 0.33, 0.159, 0.26, 0.007, 0.394],
      ]);
      line(wing, s < 0 ? 0x70c9fc : 0xe28b91, 0.096, 0.007, [0.041, 0.413], [0.23, 0.423], [0.367, 0.31]);
      line(wing, 0x505681, 0.096, 0.005, [0.062, 0.36], [0.193, 0.342], [0.258, 0.301]);
    }
  } else {
    panel(
      hair,
      0x511c36,
      0.066,
      [
        [-0.484, 0.021],
        [-0.51, 0.659, 0.397, 0.715, 0.486, 0.084],
        [0.44, -0.005],
        [0.361, 0.203, 0.189, 0.287, -0.372, 0.197],
      ],
      0.012,
      0.011,
    );
    for (let layer = 0; layer < 2; layer++)
      for (let i = -5; i <= 5; i++) {
        const u = i / 5,
          x = 0.079 * i,
          y = 0.422 - 0.145 * u * u + layer * 0.046;
        const piece = group(hair, x, y, 0.084 + 0.024 * layer + 0.001 * i);
        piece.rotation.z = 0.34 + 0.81 * u + 0.08 * Math.sin(i * 4);
        const h = 0.168 + 0.036 * Math.sin(i * 3.7) - layer * 0.054;
        lock(piece, layer ? 0xee6753 : 0xb62a3e, 0, [
          [0, -h],
          [-0.147, 0.037, -0.038, 0.139, 0.095, 0.112],
          [0.075, 0.057, 0.106, -0.064, 0, -h],
        ]);
        lock(piece, layer ? 0xff9372 : 0xe94743, 0.002, [
          [0, -h * 0.61],
          [-0.067, 0.054, -0.012, 0.089, 0.061, 0.102],
          [0.01, 0.045, 0, -h * 0.61],
        ]);
      }
  }
  return (t) => {
    hair.rotation.z = 0.016 * Math.sin(t * 3.8);
  };
}

export function robe(parent, style, width) {
  const jade = style === 'jade',
    w = width * 1.12;
  const trim = jade ? 0x086877 : 0xb5203d,
    gold = 0xffbd62;
  const coat = panel(
    parent,
    jade ? 0xd5d9cd : 0x2d223e,
    0.052,
    [
      [-w * 0.65, 0.922],
      [-w, 0.81, -w, 0.24, -w, 0.028],
      [-w * 0.87, -0.056, w * 0.81, -0.066, w, 0.028],
      [w, 0.26, w, 0.806, w * 0.65, 0.922],
    ],
    0.019,
    0.018,
  );
  const cloth = coat.children[0];
  cloth.receiveShadow = false;
  cloth.material = cloth.material.clone();
  cloth.material.customProgramCacheKey = () => 'lantern-cloth';
  cloth.material.onBeforeCompile = (s) => {
    s.uniforms.clothWidth = { value: w };
    s.vertexShader =
      'varying vec2 woven;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n woven=position.xy;');
    s.fragmentShader =
      'varying vec2 woven;uniform float clothWidth;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float x=woven.x/clothWidth;
      vec2 p=woven*139.;
      float weave=sin(p.x+p.y)*sin(p.x-p.y)*(1.-smoothstep(.55,2.5,length(fwidth(p))));
      outgoingLight *= (1.-.16*weave)*(.62-.28*x-.22*smoothstep(.6,.92,woven.y));
      outgoingLight += mix(vec3(.09,.58,.93),vec3(.99,.32,.1),step(0.,x))*smoothstep(.84,.98,abs(x));
      #include <opaque_fragment>
    `,
      );
  };
  for (const s of [-1, 1]) {
    const z = s === 1 ? 0.084 : 0.071;
    lock(parent, trim, z, [
      [s * w * 0.77, 0.835],
      [s * w * 0.54, 0.92],
      [-s * w * 0.62, 0.123],
      [-s * w * 0.36, 0.1],
    ]);
    line(parent, gold, z + 0.004, 0.007, [s * w * 0.73, 0.83], [-s * w * 0.375, 0.117]);
  }
  band(parent, trim, 0.108, w, 0.201, -0.023, 0.132, 0.01);
  line(parent, gold, 0.126, 0.007, [-w, 0.09], [0, 0.071], [w, 0.09]);
  bead(parent, 0, 0.134, 0.14, 0.058, gold);
  const tails = group(parent, -w * 0.86, 0.15, 0.097);
  tails.userData.garmentPart='tails';
  for (const s of [-1, 1])
    lock(tails, trim, s * 0.009, [
      [0, 0],
      [-0.04, -0.069, -0.104, -0.239, -0.238 + s * 0.084, -0.321],
      [-0.158 + s * 0.074, -0.325],
      [0.01, -0.129, 0.042, -0.069, 0, 0],
    ]);
  return (t, lean) => {
    tails.rotation.z = 0.14 * Math.sin(t * 4) + lean * 0.86;
  };
}

export function slipper(foot, side, style) {
  oval(foot, ink, 0.034 * side, 0.052, 0.06, 0.115, 0.044, 0.006);
  line(foot, style === 'jade' ? 0x239694 : 0xc93233, 0.076, 0.019, [-0.06, 0.09], [0, 0.084], [0.06, 0.09]);
  line(foot, 0xffbc60, 0.08, 0.006, [-0.06, 0.112], [0.06, 0.112]);
}
