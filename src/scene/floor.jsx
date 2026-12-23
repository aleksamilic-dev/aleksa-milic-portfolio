import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { MACHINES, PALETTE, SPINE, STATION_GAP, ZONE_COLORS } from '../data.js';
import { LATE } from './batch.jsx';
import { SUNLIT } from './daylight.js';
import { GATE } from './gateway.js';

// --- the floor ------------------------------------------------------------
// The slab, its apron out in front of the entrance where the camera starts,
// and everything on it that isn't an object of its own, as one surface: the
// grid painted on it, each zone's light, and the shadow under whatever
// stands on it. The grid and the light used to be see-through layers over the
// slab, so half the screen was shaded two or three times over. The slab's own
// shader works them all out in the one go.
//
// The grid's lines mix into the slab the way drei's <Grid> blended them. Where
// two lines cross their weight goes over 1, which brightens the crossing: the
// glow's half-float buffer doesn't clamp it. It's drawn LATE (batch.jsx),
// after the machines.
const FLOOR = -1.5;
const SLAB = { color: '#090d12', metalness: 0.35, roughness: 0.75 };
const GRID = {
  cell: 1,
  cellThickness: 0.5,
  cellColor: '#1b2732',
  section: 5,
  sectionThickness: 1,
  sectionColor: PALETTE.blueDeep,
  fade: 30, // along the floor from under the camera to where the lines are gone
  fadeStrength: 2,
};

// The light from a zone's ceiling strips, pooled on the floor round its
// machine: a soft round falloff, added on top of the slab in the zone's
// colour (ZONE_COLORS in data.js). Big and soft, so it still reads through
// the scrim behind the copy where fine detail doesn't. With it, the station
// marker: a thin ring in the same colour.
const POOL = { across: 10, along: 12, strength: 0.5 };
const RING = { radius: 1.74, width: 0.08, strength: 0.3 };

// --- contact shadows --------------------------------------------------------
// Whatever stands on the floor, or hangs close over it, keeps some of the
// hall's light off it, most of all right where the two meet. Without that the
// machines, the columns and the rail's legs all looked set down on a picture
// of a floor. Shadow maps would draw the hall again for every light, every
// frame. None of these things moves, though, so how much of the light reaches
// each spot is worked out once, at load, into a small map the slab's shader
// reads.
//
// Everything here is a box or, with `r`, a drum: where its middle is, half its
// width and depth (or its radius), how far above the floor it starts and
// ends, and how far it's turned. Heights past TALL don't count: the shadow of
// a whole wall would reach the middle of the hall and only dim it all.
const TALL = 1.3;
const LAST_LEG = GATE.wall + 7; // past it the rail's supports stand on the dock

const at = (i) => MACHINES[i].z;
const both = (item) => [item, { ...item, x: -item.x }];

// What runs the length of the hall, from `front` to the gate's wall, and so
// casts the same shadow all the way: the walls and the rail.
const ALONG = [
  ...both({ x: 9.7, w: 0.5, to: 0.8, front: 14 }),
  { x: 0, w: 0.3, from: 1.64, to: 1.8, front: SPINE.startZ },
];

function standing(columns) {
  const legs = [];
  for (let z = SPINE.startZ - 2; z >= LAST_LEG; z -= 4) legs.push({ x: 0, z, w: 0.1, d: 0.1, to: TALL });
  return [
    // the end wall, and the hall's columns
    { x: 0, z: GATE.wall - 0.5, w: 9.2, d: 0.5, to: 0.8 },
    ...columns.map((c) => ({ x: c.x, z: c.z, w: c.size / 2 + 0.03, d: c.size / 2 + 0.03, to: TALL })),
    // the rail's legs, and the stand at its tail end
    ...legs,
    ...both({ x: 0.36, z: SPINE.startZ, w: 0.06, d: 0.1, to: TALL }),
    // the silo's pier
    { x: 0, z: at(0), r: 1.54, to: TALL },
    // the drum's two piers, the beam across them, and the drum
    ...both({ x: 1.42, z: at(1), w: 0.47, d: 0.72, to: 0.88 }),
    { x: 0, z: at(1), w: 1.9, d: 0.75, from: 0.88, to: 1.2 },
    { x: 0, z: at(1), w: 1.9, d: 1, from: 1.6, to: 2.6 },
    // the vault, on its pad
    { x: -1.75, z: at(2) - 0.5, w: 1.42, d: 1.02, to: TALL },
    // the control room: the wall of screens on its two posts, the desk and
    // its top, and the chair
    ...both({ x: 3.55, z: at(3) + 0.12, w: 0.2, d: 0.42, to: TALL }),
    { x: 0, z: at(3) - 0.16, w: 3.4, d: 0.2, from: 1.35, to: 2.4 },
    { x: 0, z: at(3) + 1.48, w: 2.25, d: 0.28, to: 0.98 },
    { x: 0, z: at(3) + 1.65, w: 2.5, d: 0.57, from: 0.9, to: 1.1 },
    { x: 0.15, z: at(3) + 2.4, w: 0.33, d: 0.3, from: 0.87, to: 1 },
    { x: 0.15, z: at(3) + 2.4, r: 0.22, to: 0.3 },
    // the shipping dock: its platform and bollards, the forklift, the
    // container on its forks, and the empty pallets
    { x: 0, z: at(4) - 1.5, w: 1.8, d: 3.1, to: 0.5 },
    ...both({ x: 2.05, z: at(4) + 1.85, r: 0.1, to: 0.9 }),
    { x: -4.59, z: at(4) + 0.44, w: 1, d: 0.52, from: 0.14, to: 1, turn: -0.3 },
    { x: -2.95, z: at(4) + 0.95, w: 0.58, d: 0.48, to: 0.8, turn: -0.3 },
    { x: -6.4, z: at(4) - 1.2, w: 0.6, d: 0.5, to: 0.36 },
  ];
}

// How much of the light from above a slab over the floor hides from a spot
// `t` from its middle, along one side of it: `half` is half its length that
// way and `h` its height. Exact for a long strip. The two sides' multiplied
// together are close enough for a rectangle.
const slope = (a, h) => a / Math.sqrt(a * a + h * h);
const hidden = (t, half, h) => 0.5 * (slope(t + half, h) - slope(t - half, h));

// ...and how much of it the side of a box hides from a spot `d` away from it,
// `across` being half as wide as the box looks from there
const beside = (d, from, to, across) =>
  d > 0 ? ((slope(d, from) - slope(d, to)) * Math.atan2(across, d)) / Math.PI : 0;

// How much of the light gets past one thing to a spot (dx, dz) from its middle
function past({ r, w = r, d = r, from = 0, to, reach, cos, sin }, dx, dz) {
  const over = Math.max(from, SOFT);
  let above;
  let away;
  let across;
  if (r) {
    const t = Math.sqrt(dx * dx + dz * dz);
    above = hidden(t, r, over) * hidden(0, r, over);
    away = t - r;
    across = r;
  } else {
    const u = Math.abs(dx * cos - dz * sin);
    const v = Math.abs(dx * sin + dz * cos);
    above = hidden(u, w, over) * hidden(v, d, over);
    const du = Math.max(0, u - w);
    const dv = Math.max(0, v - d);
    away = Math.sqrt(du * du + dv * dv);
    across = away > 0 ? (du * d + dv * w) / (du + dv) : 0;
  }
  if (away >= reach) return 1;
  const fade = Math.min(1, (reach - away) / (0.5 * reach));
  return 1 - fade * (1 - (1 - above) * (1 - beside(away, from, to, across)));
}

const PER_METRE = 8;
const SOFT = 0.06; // the edge right where a thing meets the floor

// The map: 1 where nothing is in the light's way, down to 0 in under things.
// Its rows run from the front of the floor to the back.
function contactShadows(items, { width, front, back }) {
  const cols = Math.round(width * PER_METRE);
  const rows = Math.round((front - back) * PER_METRE);
  const open = new Float32Array(cols * rows).fill(1);
  const xOf = (i) => (i + 0.5) / PER_METRE - width / 2;
  const zOf = (j) => front - (j + 0.5) / PER_METRE;
  const col = (x) => Math.min(cols, Math.max(0, Math.round((x + width / 2) * PER_METRE)));
  const row = (z) => Math.min(rows, Math.max(0, Math.round((front - z) * PER_METRE)));

  for (const { x, w, from = 0, to, front: start } of ALONG) {
    const shade = new Float32Array(cols);
    for (let i = 0; i < cols; i++) {
      const away = Math.abs(xOf(i) - x);
      shade[i] = 1 - (1 - hidden(away, w, Math.max(from, SOFT))) * (1 - beside(away - w, from, to, Infinity));
    }
    // it comes in softly round the end it starts at
    for (let j = row(start + 2 * to); j < rows; j++) {
      const begun = 0.5 + 0.5 * slope(start - zOf(j), from || to);
      for (let i = 0; i < cols; i++) open[j * cols + i] *= 1 - begun * shade[i];
    }
  }

  for (const thing of items) {
    const { x, z, r, w = r, d = r, from = 0, to, turn = 0 } = thing;
    // as far out as it makes a difference: a slim post's shadow is short,
    // however tall the post
    const reach = Math.min(2.4 * Math.max(from, Math.min(to, 1)), 7 * Math.max(w, d));
    const item = { ...thing, reach, cos: Math.cos(turn), sin: Math.sin(turn) };
    const half = (turn ? Math.max(w, d) : 0) + reach;
    const [i0, i1, j0, j1] = [col(x - w - half), col(x + w + half), row(z + d + half), row(z - d - half)];
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) open[j * cols + i] *= past(item, xOf(i) - x, zOf(j) - z);
  }

  const bytes = new Uint8Array(open.length);
  for (let i = 0; i < open.length; i++) bytes[i] = open[i] * 255 + 0.5;
  const map = new THREE.DataTexture(bytes, cols, rows, THREE.RedFormat);
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// --- the slab's shader --------------------------------------------------------
const f = (x) => x.toFixed(3);

function floorMaterial(shadows, { width, front, back, middle }) {
  const m = new THREE.MeshStandardMaterial(SLAB);
  const uniforms = {
    // the lines run through the middle of the hall, as the grid's did
    gridOrigin: { value: new THREE.Vector2(0, middle) },
    cellColor: { value: new THREE.Color(GRID.cellColor) },
    sectionColor: { value: new THREE.Color(GRID.sectionColor) },
    zoneColors: { value: ZONE_COLORS.map((c) => new THREE.Color(c)) },
    contactShadows: { value: shadows },
  };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFloor;')
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvFloor = (modelMatrix * vec4(transformed, 1.0)).xz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vFloor;
uniform vec2 gridOrigin;
uniform vec3 cellColor;
uniform vec3 sectionColor;
uniform vec3 zoneColors[${ZONE_COLORS.length}];
uniform sampler2D contactShadows;
// 1 on a line of a grid this size, falling to 0 within a pixel of it
float gridLine(vec2 at, float size, float thickness) {
  vec2 r = at / size;
  vec2 g = abs(fract(r - 0.5) - 0.5) / fwidth(r);
  return 1.0 - min(min(g.x, g.y) + 1.0 - thickness, 1.0);
}`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float open = texture2D(contactShadows, vec2(vFloor.x / ${f(width)} + 0.5, (${f(front)} - vFloor.y) / ${f(front - back)})).r;
outgoingLight *= open;
#include <opaque_fragment>`,
      )
      .replace(
        '#include <fog_fragment>',
        `{
  // the nearest machine's pool of light, and its ring
  float zone = clamp(floor(0.5 - vFloor.y / ${f(STATION_GAP)}), 0.0, ${f(ZONE_COLORS.length - 1)});
  vec2 from = vFloor + vec2(0.0, zone * ${f(STATION_GAP)});
  // (coloured for the screen first when the glow is off, so it fades out as
  // evenly there)
  vec3 zoneColor = linearToOutputTexel(vec4(zoneColors[int(zone)], 1.0)).rgb * open;
  float pool = pow(max(0.0, 1.0 - length(from / vec2(${f(POOL.across / 2)}, ${f(POOL.along / 2)}))), 1.6);
  gl_FragColor.rgb += ${f(POOL.strength)} * pool * zoneColor;
  float away = length(from);
  float ring = clamp((${f(RING.width / 2)} - abs(away - ${f(RING.radius)})) / max(fwidth(away), 1e-4) + 0.5, 0.0, 1.0);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, zoneColor, ${f(RING.strength)} * ring);
}
#include <fog_fragment>
{
  vec2 at = vFloor - gridOrigin;
  float cell = gridLine(at, ${f(GRID.cell)}, ${f(GRID.cellThickness)});
  float section = gridLine(at, ${f(GRID.section)}, ${f(GRID.sectionThickness)});
  float near = 1.0 - min(distance(vFloor, cameraPosition.xz) / ${f(GRID.fade)}, 1.0);
  float a = (cell + section) * pow(near, ${f(GRID.fadeStrength)});
  a = mix(0.75 * a, a, section);
  vec3 line = mix(cellColor, sectionColor, min(1.0, ${f(GRID.sectionThickness)} * section));
  gl_FragColor.rgb = gl_FragColor.rgb * (1.0 - a) + line * a * open;
}`,
      );
    // and the daylight from the shipping gate falls on it (daylight.js)
    SUNLIT.patch(shader);
  };
  m.customProgramCacheKey = () => 'floor+sunlit';
  return m;
}

// `front` is where the floor starts, out in front of the entrance, and
// `middle` the middle of the hall. It ends at the shipping gate's wall, where
// the yard starts (yard.jsx). `columns` are the hall's (hall.jsx).
export function Floor({ front, middle, columns }) {
  const back = GATE.wall;
  const { material, shadows } = useMemo(() => {
    const shape = { width: 20, front, back, middle };
    const map = contactShadows(standing(columns), shape);
    return { material: floorMaterial(map, shape), shadows: map };
  }, [front, back, middle, columns]);
  useEffect(
    () => () => {
      material.dispose();
      shadows.dispose();
    },
    [material, shadows],
  );
  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, FLOOR, (front + back) / 2]}
      material={material}
      renderOrder={LATE}
    >
      <planeGeometry args={[46, front - back]} />
    </mesh>
  );
}
