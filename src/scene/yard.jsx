import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '../data.js';
import { LATE } from './batch.jsx';
import { SUNLIT } from './daylight.js';
import { flow } from './flow.jsx';
import { DELIVERY, GATE } from './gateway.js';

// What's outside the shipping gate: the loading yard in low evening sun, a
// flatbed backed up to the dock with the line running out over its tail, and
// other trailers parked across the yard. It's where the data goes, so it's
// what the last screen looks out on. It used to be a plain lit panel, with
// the rail cut off against it.
//
// It's all one mesh and one draw call, and nothing lights it. It's seen from
// a few metres of hall and nowhere else, under a sun that doesn't move, so
// the light is worked out here once and stored as each corner's colour. The
// GPU then only fills in a flat picture the size of the doorway, which is
// less work than the lit panel was.
//
// The sun is the one whose light falls in through the gate (daylight.js):
// low, ahead, a touch to the right. So everything out here is seen against
// the light, its near side in shade, its shadow reaching toward the gate.
const TO_SUN = SUNLIT.uniforms.dayDir.value.clone().negate();
const GROUND = -1.5;
// Its far side, within what a phone's camera draws at Contact (`far`, cameraFor
// in Scene.jsx), and how high anything out here goes. The hall has no roof to
// draw, only the dark over its trusses, so a taller sky showed over the end
// wall as a bright ceiling. Through the gate no more than its first 3 units
// are ever seen.
const BACK = -138;
const TOP = 7;

const linear = (hex, strength = 1) => new THREE.Color(hex).multiplyScalar(strength);
const SUN = linear('#ffc37e', 3.4);
const SKY = linear('#a9bfd6', 0.42);
const GLARE = linear('#ffe2bc', 2.05); // the low sky round the sun
const AIR = linear('#f0dcc6', 1.2); // the air between, lit by it
const AIR_REACH = 105; // how far out things sink into it

// The colour of a surface facing (nx, ny, nz) at a place in the yard: sun on
// it if it faces the sun, sky on it if it faces up, and the further away, the
// more of the lit air in front of it. `sheen` is how much of the low sky it
// throws back at the gate, which is most of what a flat top shows from here.
const out = new THREE.Color();
const air = (z) => 1 - Math.exp(-Math.max(0, GATE.wall - z) / AIR_REACH);
function shade(paint, [nx, ny, nz], z, { sun = 1, sheen = 0.3, glow = 0 } = {}) {
  if (glow) return out.copy(paint).multiplyScalar(glow).lerp(AIR, air(z) * 0.5);
  const direct = Math.max(0, nx * TO_SUN.x + ny * TO_SUN.y + nz * TO_SUN.z) * sun;
  const sky = 0.35 + 0.65 * Math.max(0, ny);
  out.setRGB(
    paint.r * (SUN.r * direct + SKY.r * sky),
    paint.g * (SUN.g * direct + SKY.g * sky),
    paint.b * (SUN.b * direct + SKY.b * sky),
  );
  if (ny > 0.5) out.lerp(GLARE, sheen * (0.35 + 0.65 * sun));
  return out.lerp(AIR, air(z));
}

// Collects the yard's surfaces as plain quads.
function sheets() {
  const position = [];
  const color = [];
  const blink = [];
  const index = [];
  const api = {
    // four corners, counter-clockwise from the side it's seen from, and what
    // colour each is
    quad(corners, colors, lamp = 0) {
      const at = position.length / 3;
      corners.forEach((p, i) => {
        position.push(...p);
        color.push(colors[i].r, colors[i].g, colors[i].b);
        blink.push(lamp);
      });
      index.push(at, at + 1, at + 2, at, at + 2, at + 3);
    },
    // a box from one corner to the other, without the two sides nothing in
    // the hall can see: its underside and its back
    box([x0, y0, z0], [x1, y1, z1], paint, options = {}, lamp = 0) {
      const face = (corners, normal) =>
        api.quad(corners, corners.map(([, , z]) => shade(paint, normal, z, options).clone()), lamp);
      face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1]);
      face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0]);
      face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0]);
      face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0]);
    },
    // a shape lying on the ground, as rows of [z, left x, right x], coloured
    // by `paint(x, z)`
    flat(rows, y, paint) {
      for (let i = 0; i + 1 < rows.length; i++) {
        const [zn, ln, rn] = rows[i];
        const [zf, lf, rf] = rows[i + 1];
        const corners = [[ln, y, zn], [rn, y, zn], [rf, y, zf], [lf, y, zf]];
        api.quad(corners, corners.map(([x, , z]) => paint(x, z).clone()));
      }
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      g.setAttribute('blink', new THREE.Float32BufferAttribute(blink, 1));
      g.setIndex(index);
      return g;
    },
  };
  return api;
}

const PAINT = {
  asphalt: linear('#7d776e'),
  line: linear('#e8dcc0'),
  steel: linear('#39434f'),
  dark: linear('#171c22'),
  blue: linear('#2f6f9f'),
  amber: linear('#b9752c'),
  white: linear('#c9cdd1'),
  green: linear(PALETTE.green),
  red: linear('#ff3b22'),
  lamp: linear(PALETTE.amberBright),
};

// --- the ground -------------------------------------------------------------
// Rows across it, closer together near the gate, where the light changes
// fastest, and brighter toward the sun, the way low light runs along tarmac.
const ROWS = [GATE.wall, -70.5, -72, -74, -77, -81, -86, -93, -102, -114, BACK];
const COLUMNS = [-60, -26, -13, -7, -3.5, -1, 1.5, 4, 7.5, 13, 26, 60];

const litGround = (x, z) => {
  const ahead = GATE.wall + 12 - z; // from about where the camera stands
  const toSun = Math.atan2(x, ahead) - 0.05;
  const run = Math.exp(-((toSun / 0.3) ** 2)) * (1 - Math.exp(-ahead / 26));
  return shade(PAINT.asphalt, [0, 1, 0], z, { sheen: 0.12 + 0.52 * run });
};
const shadedGround = (x, z) => shade(PAINT.asphalt, [0, 1, 0], z, { sun: 0, sheen: 0.12 });

// The shadow of something `h` tall standing from `x0` to `x1`, its far side at
// `z`: it starts there and runs toward the gate, slipping left as the
// sunlight does.
const REACH = -TO_SUN.z / TO_SUN.y;
const SLIP = -TO_SUN.x / -TO_SUN.z;
function shadow(yard, x0, x1, z, h) {
  const length = Math.min(h * REACH, GATE.wall - z);
  const rows = [1, 0.75, 0.5, 0.25, 0].map((k) => {
    const run = length * k;
    return [z + run, x0 + SLIP * run, x1 + SLIP * run];
  });
  yard.flat(rows, GROUND + 0.03, shadedGround);
}

function buildYard() {
  const yard = sheets();

  for (let i = 0; i + 1 < COLUMNS.length; i++) {
    yard.flat(ROWS.map((z) => [z, COLUMNS[i], COLUMNS[i + 1]]), GROUND + 0.01, litGround);
  }
  // the loading bays' lines, either side of the truck and one bay further out
  for (const x of [-5.6, -1.95, 1.95, 5.6]) {
    yard.flat([-69.4, -72, -75, -79, -84].map((z) => [z, x - 0.06, x + 0.06]), GROUND + 0.02, (_, z) =>
      shade(PAINT.line, [0, 1, 0], z, { sheen: 0.4 }),
    );
  }

  // --- the reveal ---
  // the four inner faces of the opening, from the gate's frame out through
  // the wall, brighter toward the outside
  const inner = linear('#2a2622');
  const outer = linear('#ffe0b8', 0.42);
  const [zi, zo] = [GATE.z + 0.28, GATE.wall - 0.3];
  // a hair inside the frame's own faces
  const [w, b, t] = [GATE.half - 0.004, GATE.bottom + 0.004, GATE.top - 0.004];
  yard.quad([[-w, b, zi], [-w, b, zo], [-w, t, zo], [-w, t, zi]], [inner, outer, outer, inner]);
  yard.quad([[w, b, zo], [w, b, zi], [w, t, zi], [w, t, zo]], [outer, inner, inner, outer]);
  yard.quad([[-w, b, zi], [w, b, zi], [w, b, zo], [-w, b, zo]], [inner, inner, outer, outer]);
  yard.quad([[-w, t, zo], [w, t, zo], [w, t, zi], [-w, t, zi]], [outer, outer, inner, inner]);

  // --- the truck ---
  // A flatbed, backed up to the gate. Its load stands low at the tail and
  // steps up toward the cab, so the sun still clears it on its way into the
  // hall.
  const tail = -70.6;
  const deck = -0.66;
  shadow(yard, -1.2, 1.2, -80.4, 3.4);
  // the plate that bridges the sill to the truck's bed
  {
    const near = GATE.z - 0.2;
    const top = shade(PAINT.steel, [0, 1, 0], tail, { sheen: 0.4 }).clone();
    const edge = shade(PAINT.dark, [0, 0, 1], tail).clone();
    yard.quad([[-0.95, b + 0.03, near], [0.95, b + 0.03, near], [0.95, deck + 0.02, tail - 0.1], [-0.95, deck + 0.02, tail - 0.1]], [top, top, top, top]);
    yard.quad([[0.95, b, near], [0.95, deck - 0.05, tail], [0.95, deck + 0.02, tail], [0.95, b + 0.03, near]], [edge, edge, edge, edge]);
    yard.quad([[-0.95, deck - 0.05, tail], [-0.95, b, near], [-0.95, b + 0.03, near], [-0.95, deck + 0.02, tail]], [edge, edge, edge, edge]);
  }
  yard.box([-1.2, deck - 0.16, -78.4], [1.2, deck, tail], PAINT.steel, { sun: 0, sheen: 0.45 });
  yard.box([-1.2, deck - 0.46, tail - 0.1], [1.2, deck - 0.16, tail - 0.02], PAINT.dark);
  for (const s of [-1, 1]) {
    // its lights: red ones, and an amber one that flashes while it's loading
    yard.box([s * 0.98 - 0.13, deck - 0.36, tail - 0.05], [s * 0.98 + 0.13, deck - 0.24, tail + 0.01], PAINT.red, { glow: 1.6 });
    yard.box([s * 0.7 - 0.1, deck - 0.36, tail - 0.05], [s * 0.7 + 0.1, deck - 0.24, tail + 0.01], PAINT.lamp, { glow: 1.9 }, 1);
    for (const z of [-72.4, -73.4, -79.3]) yard.box([s * 0.92 - 0.2, GROUND, z - 0.36], [s * 0.92 + 0.2, deck - 0.2, z + 0.36], PAINT.dark, { sun: 0, sheen: 0 });
  }

  // the container being filled, its top open under the end of the rail, with
  // a lit lip round the opening
  const { mouth } = DELIVERY;
  const bin = { z1: -71.25, z0: -73.3, top: mouth - 0.16 };
  yard.box([-1, deck, bin.z0], [1, bin.top, bin.z1], PAINT.steel, { sun: 0, sheen: 0.55 });
  for (const x of [-0.8, -0.4, 0, 0.4, 0.8]) yard.box([x - 0.05, deck + 0.05, bin.z1 - 0.02], [x + 0.05, bin.top - 0.04, bin.z1 + 0.05], PAINT.steel, { sun: 0, sheen: 0.5 });
  {
    const [x, n, fz] = [0.46, -71.52, -72.42];
    yard.box([-x, bin.top, fz], [x, mouth, n], PAINT.dark, { sun: 0, sheen: 0 });
    const lip = [
      [[-x - 0.04, mouth, n - 0.06], [x + 0.04, mouth + 0.05, n + 0.04]],
      [[-x - 0.04, mouth, fz - 0.04], [x + 0.04, mouth + 0.05, fz + 0.06]],
      [[-x - 0.04, mouth, fz], [-x + 0.06, mouth + 0.05, n]],
      [[x - 0.06, mouth, fz], [x + 0.04, mouth + 0.05, n]],
    ];
    lip.forEach(([p, q]) => yard.box(p, q, PAINT.green, { glow: 0.6 }));
  }

  // the ones already loaded: door bars, and the green light of a load that
  // has passed its checks
  const load = (z1, z0, top, paint) => {
    yard.box([-1, deck, z0], [1, top, z1], paint, { sheen: 0.5 });
    yard.box([-1.03, top - 0.07, z0 - 0.03], [1.03, top + 0.02, z1 + 0.03], PAINT.steel, { sheen: 0.6 });
    for (const x of [-0.98, 0.98]) yard.box([x - 0.05, deck, z1 - 0.02], [x + 0.05, top, z1 + 0.04], PAINT.steel, { sheen: 0.6 });
    for (const x of [-0.55, -0.2, 0.2, 0.55]) yard.box([x - 0.025, deck, z1], [x + 0.025, top - 0.1, z1 + 0.05], PAINT.white, { sheen: 0.4 });
    yard.box([0.7, top - 0.26, z1], [0.86, top - 0.16, z1 + 0.05], PAINT.green, { glow: 1.3 });
  };
  load(-73.5, -75.5, 0.55, PAINT.blue);
  load(-75.7, -78.2, 1.12, PAINT.amber);
  // the cab, its back window dark
  yard.box([-1.12, deck - 0.2, -80.4], [1.12, 1.95, -78.6], PAINT.white, { sheen: 0.5 });
  yard.box([-0.7, 1.28, -78.6], [0.7, 1.72, -78.57], PAINT.dark);

  // --- across the yard ---
  // trailers parked on the far side, with a gap where the desktop camera
  // looks out past the truck, and a light mast on each side of it
  const parked = (x, z, paint, length = 8) => {
    shadow(yard, x - 1.25, x + 1.25, z - length, 3.9);
    yard.box([x - 1.25, -0.5, z - length], [x + 1.25, 2.4, z], paint, { sheen: 0.5 });
    yard.box([x - 1.1, -0.95, z - length], [x + 1.1, -0.5, z - 0.1], PAINT.dark);
    for (const s of [-1, 1]) yard.box([x + s * 0.88 - 0.22, GROUND, z - 2.6], [x + s * 0.88 + 0.22, -0.6, z - 0.7], PAINT.dark, { sun: 0, sheen: 0 });
    for (const s of [-1, 1]) yard.box([x + s * 1.0 - 0.12, -0.86, z - 0.12], [x + s * 1.0 + 0.12, -0.72, z - 0.05], PAINT.red, { glow: 0.9 });
  };
  [
    [-15.6, PAINT.steel],
    [-11.8, PAINT.white],
    [-8.0, PAINT.blue],
    [8.2, PAINT.blue],
    [11.9, PAINT.white],
    [24.2, PAINT.amber],
    [27.9, PAINT.blue],
  ].forEach(([x, paint], i) => parked(x, -118 - (i % 3) * 0.8, paint));
  for (const [x, z] of [[4.7, -85], [-3.6, -86]]) {
    shadow(yard, x - 0.12, x + 0.12, z, 8);
    yard.box([x - 0.07, GROUND, z - 0.07], [x + 0.07, TOP, z + 0.07], PAINT.steel);
    yard.box([x - 0.24, GROUND, z - 0.24], [x + 0.24, GROUND + 0.35, z + 0.24], PAINT.line, { sheen: 0.4 });
  }

  // --- the far side ---
  // a hedge along it, and the sky
  const sky = GLARE.clone().multiplyScalar(0.8);
  const high = sky.clone().lerp(linear('#dfe5ea', 1.2), 0.2);
  const hedge = shade(linear('#5d5a45'), [0, 0, 1], BACK).clone();
  yard.quad([[-90, GROUND, BACK + 0.5], [110, GROUND, BACK + 0.5], [110, 0.15, BACK + 0.5], [-90, 0.15, BACK + 0.5]], [hedge, hedge, hedge, hedge]);
  yard.quad([[-90, GROUND, BACK], [110, GROUND, BACK], [110, TOP, BACK], [-90, TOP, BACK]], [sky, sky, high, high]);

  return yard.geometry();
}

// The hall's haze, between the camera and the gate, lies over the yard as it
// does over the gate's frame. three's own fog would go by how far away each
// thing is and hide the yard altogether, so this goes by how far it is to the
// gate along the same line of sight. The flashing lights are on for half of
// each beat.
const yardTime = { value: 0 };
function seenThroughGate(shader) {
  shader.uniforms.yardTime = yardTime;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float blink;\nuniform float yardTime;\nvarying float vYardZ;')
    .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= 1.0 - blink * 0.85 * step(0.5, fract(yardTime * 0.8));')
    .replace('#include <fog_vertex>', '#include <fog_vertex>\nvYardZ = position.z;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vYardZ;')
    .replace(
      '#include <fog_fragment>',
      `float toGate = vFogDepth * (cameraPosition.z - ${GATE.z.toFixed(2)}) / (cameraPosition.z - vYardZ);
gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, toGate));`,
    );
}

// How bright it looks: a little held back while the shutter is part-way down,
// and full once it's up, when the light floods in.
const AT_REST = 0.8;

export function Yard() {
  const mesh = useRef();
  const { geometry, material } = useMemo(() => {
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    m.onBeforeCompile = seenThroughGate;
    m.customProgramCacheKey = () => 'yard';
    return { geometry: buildYard(), material: m };
  }, []);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(({ camera, scene }) => {
    // past the haze's reach the gate shows nothing but haze
    mesh.current.visible = camera.position.z - GATE.z < (scene.fog?.far ?? Infinity) * 1.1;
    material.color.setScalar(AT_REST + (1 - AT_REST) * flow.gate);
    yardTime.value = flow.t;
  });

  // Drawn after everything LATE (batch.jsx), so only the part of it that
  // shows through the gate is ever drawn.
  return <mesh ref={mesh} geometry={geometry} material={material} renderOrder={LATE + 1} frustumCulled={false} />;
}
