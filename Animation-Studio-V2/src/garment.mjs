import * as T from 'three';
import { geometry, mesh, plum } from './ink.mjs';
import { garmentMap } from './garment-map.mjs';

// Horizontal rings in pelvis units, bottom to collar. Keep a straight hem,
// rounded corners and a shallow back. The seam is hidden behind the spine.
function shell(width, depth, sides, shape) {
  const rings = [
    [-0.037, 0.001, 0.001],
    [-0.034, 0.73, 0.68],
    [-0.022, 0.89, 0.86],
    [0.017, 0.958, 0.961],
    [0.08, 0.983, 1],
    [0.29, 1, 1],
    [0.52, 0.992, 0.993],
    [0.69, 0.958, 0.953],
    [0.81, 0.887, 0.872],
    [0.88, 0.77, 0.757],
    [0.924, 0.57, 0.578],
    [0.943, 0.001, 0.001],
  ];
  const xyz = [],
    uv = [],
    index = [];
  for (const [j, [y, r, d]] of rings.entries()) {
    for (let i = 0; i <= sides; i++) {
      const theta = (i / sides - 0.5) * Math.PI * 2;
      const x = Math.sin(theta),
        z = Math.cos(theta);
      const flare = shape === 'dress' ? 0.21 : shape === 'coat' ? 0.11 : shape === 'uniform' ? -0.06 : 0;
      const drop = shape === 'coat' ? 0.12 : shape === 'dress' ? 0.065 : 0;
      const belly = shape === 'heavy' ? 0.12 : shape === 'elderly' ? 0.062 : 0;
      const low = Math.max(0, 1 - y / 0.9),
        bulge = Math.sin(Math.max(0, y) * Math.PI);
      xyz.push(
        width * r * x * (1 + flare * low + belly * bulge),
        y - drop * low,
        depth * d * z + belly * bulge * 0.47,
      );
      // Map the front illustration along the arc. Continue the outside color
      // around the back instead of printing a second row of buttons.
      uv.push(0.5 + 0.5 * T.MathUtils.clamp(theta / 1.27, -1, 1), (y + 0.14) / 1.12);
      if (!j || i === sides) continue;
      const a = (j - 1) * (sides + 1) + i,
        b = a + 1;
      index.push(a, b, a + sides + 1, b, b + sides + 1, a + sides + 1);
    }
  }
  const top = (rings.length - 1) * (sides + 1);
  for (let i = 1; i < sides - 1; i++) index.push(0, i + 1, i, top, top + i, top + i + 1);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  return geo;
}

function cel(map) {
  const material = new T.MeshStandardMaterial({ map, roughness: 1, metalness: 0 });
  material.name = 'Two tone fabric';
  material.customProgramCacheKey = () => 'garment-cel-v1';
  material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    vec3 key=normalize(vec3(-.35,.4,.88));
    #if NUM_DIR_LIGHTS > 0
     key=directionalLights[0].direction;
    #endif
    float side=dot(normal,key);
    float aa=max(.018,fwidth(side)*.8);
    float shade=mix(.72,1.,smoothstep(-.13-aa,-.13+aa,side));
    vec3 lightTint=clamp(irradiance * RECIPROCAL_PI,vec3(.2),vec3(1.3));
    outgoingLight=diffuseColor.rgb*shade*mix(vec3(.855),lightTint,.31);
    #include <opaque_fragment>
   `,
    );
  };
  return material;
}

// Extrude the visible contour in projected space. A world-space width alone
// would disappear in wide shots and overwhelm the chin on close-ups.
function rim(geo, cutout) {
  const material = new T.MeshBasicMaterial({ side: T.BackSide, color: cutout?.ink ?? plum });
  const edge = new T.Vector2();
  material.name = 'Garment ink';
  const resolution = { value: new T.Vector2() };
  material.customProgramCacheKey = () => (cutout ? 'garment-ink-v2' : 'garment-ink-v1');
  material.onBeforeCompile = (s) => {
    s.uniforms.inkResolution = resolution;
    if (cutout) s.uniforms.edgeNDC = { value: edge };
    s.vertexShader =
      (cutout ? 'uniform vec2 edgeNDC;\n' : '') +
      'uniform vec2 inkResolution;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `
    #include <project_vertex>
    vec3 n=normalize(normalMatrix*normal);
    vec2 axis=n.xy+gl_Position.xy/max(gl_Position.w,.001)*n.z/vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
    float px=${cutout ? '.012' : '.018'}*length(modelViewMatrix[0].xyz)*projectionMatrix[1][1]*inkResolution.y/max(gl_Position.w,.001);
    float scale=min(inkResolution.x,inkResolution.y)/1080.;
    px=clamp(px,max(.8,2.*scale),max(1.,18.*scale));
    ${cutout ? 'px+=min(10.*scale,max(0.,dot(axis/max(length(axis),.25),.5*edgeNDC*inkResolution)));' : ''}
    gl_Position.xy+=axis/max(length(axis),.25)*2.*px*gl_Position.w/inkResolution;
   `,
      );
  };
  const outline = new T.Mesh(geo, material);
  outline.name = 'Clothing outline';
  outline.userData.visualOnly = true;
  if (cutout) {
    outline.userData.cutoutInk = true;
    outline.userData.edgeNDC = edge;
    material.toneMapped = false;
  }
  outline.onBeforeRender = (renderer) => {
    const target = renderer.getRenderTarget();
    if (target) resolution.value.set(target.width, target.height);
    else renderer.getDrawingBufferSize(resolution.value);
  };
  return outline;
}

export function wrapGarment(suit, art, a, { shape, design, crowd, cutout }) {
  const factor =
    { slim: 0.86, wide: 1.07, heavy: 1.14, child: 0.98, uniform: 1.07, elderly: 0.97 }[shape] ?? 1;
  const width = a.width * factor,
    depth = Math.min(width * 0.82, 0.204 * factor);
  const anchors = new Map();
  for (const child of [...art.children]) {
    const name = child.userData.garmentPart;
    if (!name) continue;
    child.name = 'Garment ' + name;
    if (child.position.z >= 0) {
      child.position.x *= factor;
      child.position.z = Math.max(child.position.z, depth + 0.028);
    } else child.position.z = Math.min(child.position.z, -depth - 0.028);
    suit.add(child);
    anchors.set(name, child);
  }
  const base = art.children[0];
  base.visible = false;
  const size = crowd ? 256 : 512;
  const map = garmentMap(
    [a.id, design, size].join('/'),
    art,
    a.width * 1.12,
    base.children[0].material,
    size,
  );
  const geo = geometry(['garment', width, shape, size].join('/'), () =>
    shell(width, depth, crowd ? 20 : 48, shape),
  );
  const surface = mesh(suit, geo, cel(map));
  surface.name = 'Wrapped clothing';
  const outline = rim(geo, cutout);
  suit.add(outline);
  const start = new T.Vector3(),
    end = new T.Vector3();
  function projectEdge(camera) {
    // Project the lateral component of local -Z in camera-facing torso
    // space. Ignore the fabric's breathing sway and neutral camera pitch.
    const dx = -Math.sin(suit.rotation.y) * cutout.bodyDepth * 0.6;
    const world = suit.parent.matrixWorld;
    start.set(0, 0.43, 0).applyMatrix4(world).project(camera);
    end.set(dx, 0.43, 0).applyMatrix4(world).project(camera);
    outline.userData.edgeNDC.set(end.x - start.x, end.y - start.y);
  }
  const swinging = [];
  for (const [name, node] of anchors) {
    const amplitude = { bag: 0.035, wrench: 0.014, tie: 0.063, chain: 0.023, cape: 0.024 }[name];
    if (amplitude) swinging.push({ node, amplitude, rest: node.rotation.z });
  }
  function settle(t, lean, lag) {
    const sway = 0.006 * Math.sin(t * 3.1) - 0.028 * lean + 0.015 * lag;
    surface.rotation.z = outline.rotation.z = sway;
    for (const { node, amplitude, rest } of swinging)
      node.rotation.z =
        rest + amplitude * (0.38 * Math.sin(3.15 * t + amplitude * 17) - lean * 3 + lag * 2.4);
  }
  const stroke = new T.MeshBasicMaterial({ color: plum });
  return { surface, outline, anchors, shape, width, depth, settle, stroke, crowd, projectEdge };
}
