import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

// What happens to a frame after the scene is drawn: the bright parts glow,
// the corners darken, and the page's scrims go over it (below).
//
// This used to be two libraries, postprocessing and its React wrapper. The
// wrapper asks the document whether the browser has WebGL2 before it turns
// antialiasing on. A worker has no document, so when the scene moved into
// one, the answer was no and every edge in the 3D went back to stair steps,
// with nothing in the console to say so. The passes themselves are a few
// small shaders, so they're written out here, to the same formulas and
// numbers. Compared on one frozen frame, the two pictures are a twentieth of
// a shade apart on average. And it takes less work:
//
// - The bright parts are picked out while the frame is halved the first
//   time. That was a full-size pass of its own.
// - The depth buffer isn't copied out of the antialiased one. Nothing here
//   reads it, and the copy cost more than the antialiasing.
//
// With both gone, a frame at desktop size with 4 samples to a pixel takes a
// laptop's GPU about a tenth less time than the libraries took with none. At
// phone size, where the passes are small to begin with, it's about the same.
const SAMPLES = 4;

// The glow is a blurred copy of the bright parts, added on top. The blur
// halves the copy again and again, then adds the halves back up. Past five
// halvings, a canvas a 64th of the screen across and smaller, nothing more
// showed in side-by-side screenshots at desktop or phone size.
const LEVELS = 5;
const THRESHOLD = 0.42; // how bright a part has to be before it glows
const SMOOTHING = 0.3; // how gradually the glow comes in above that
const RADIUS = 0.62; // how much of each wider blur goes into the next

const f = (x) => x.toFixed(4);

const VERTEX = `varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}`;

// Half the size: 13 samples, weighted toward the middle, the ones past the
// edge of the picture counting as dark. `bright` keeps only the bright parts.
const halve = (bright) => `uniform sampler2D source;
uniform vec2 texel;
varying vec2 vUv;
vec4 tap(float x, float y) {
  vec2 at = vUv + texel * vec2(x, y);
  vec4 c = texture2D(source, at);
  ${bright ? `c *= smoothstep(${f(THRESHOLD)}, ${f(THRESHOLD + SMOOTHING)}, dot(c.rgb, vec3(0.2126729, 0.7151522, 0.0721750)));` : ''}
  return c * float(at.x >= 0.0 && at.x <= 1.0 && at.y >= 0.0 && at.y <= 1.0);
}
void main() {
  gl_FragColor = 0.125 * (tap(-1.0, -1.0) + tap(1.0, -1.0) + tap(-1.0, 1.0) + tap(1.0, 1.0))
    + 0.05556 * (tap(-2.0, -2.0) + tap(0.0, -2.0) + tap(2.0, -2.0) + tap(-2.0, 0.0) + tap(0.0, 0.0)
      + tap(2.0, 0.0) + tap(-2.0, 2.0) + tap(0.0, 2.0) + tap(2.0, 2.0));
}`;

// Twice the size: nine samples, blended with the sharper copy of that size
// from the way down.
const DOUBLE = `uniform sampler2D source;
uniform sampler2D sharper;
uniform vec2 texel;
varying vec2 vUv;
vec4 tap(float x, float y) { return texture2D(source, vUv + texel * vec2(x, y)); }
void main() {
  vec4 blurred = 0.0625 * (tap(-1.0, -1.0) + tap(1.0, -1.0) + tap(-1.0, 1.0) + tap(1.0, 1.0))
    + 0.125 * (tap(0.0, -1.0) + tap(-1.0, 0.0) + tap(1.0, 0.0) + tap(0.0, 1.0))
    + 0.25 * tap(0.0, 0.0);
  gl_FragColor = mix(texture2D(sharper, vUv), blurred, ${f(RADIUS)});
}`;

// --- the scrims -------------------------------------------------------------
// The wash over the scene, and the darker bands under the topbar and along
// the bottom of the screen (.canvas-wrap::after in styles.css), painted in
// this last step. As page layers on top of the canvas they were two more
// full-screen layers for the browser to blend into every frame, at the
// screen's full resolution, because the canvas under them changes every
// frame. Here they're a few sums per pixel in a pass that runs anyway, at the
// canvas's own resolution. Same colour, same gradients (keep them matched
// with styles.css), blended as the page blends: on the encoded colour, after
// everything else the scene draws. ScrimMark (Scene.jsx) tells the page when
// its own can step aside.
const SCRIMS = `
  float y = 1.0 - vUv.y; // down from the top, as the page measures
  // the wash: 0.32 at the top to 0.46 at the bottom
  c = mix(c, scrim, 0.32 + 0.14 * y);
  // the bottom band, 0.6 fading out over the last fifth of the screen
  c = mix(c, scrim, 0.6 * max(0.0, 1.0 - (1.0 - y) / 0.2));
  // the band under the topbar, 0.55 fading out over the top 16%
  c = mix(c, scrim, 0.55 * max(0.0, 1.0 - y / 0.16));`;

// The last step, onto the canvas. The dim hall is long soft gradients a few
// shades of dark apart, which 8 bits a colour draw as visible bands, most of
// all on a phone's OLED. Half a shade of fixed noise breaks the bands up. It
// is far too fine to see as grain.
const last = (scrims) => `uniform sampler2D source;
uniform sampler2D glow;
uniform float strength;
varying vec2 vUv;
const vec3 scrim = vec3(${[8, 11, 16].map((v) => (v / 255).toFixed(6)).join(', ')});
void main() {
  vec3 c = texture2D(source, vUv).rgb + texture2D(glow, vUv).rgb * strength;
  // the vignette
  c *= 1.0 - smoothstep(0.2397, 0.8, distance(vUv, vec2(0.5)) * 0.85);
  c = sRGBTransferOETF(vec4(clamp(c, 0.0, 1.0), 1.0)).rgb;${scrims ? SCRIMS : ''}
  float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  gl_FragColor = vec4(c + (noise - 0.5) / 255.0, 1.0);
}`;

// How many samples to a pixel this GPU can draw an HDR buffer with: SAMPLES,
// or the most below that it has. A few old phones have none.
function samplesFor(gl) {
  const context = gl.getContext();
  const has = context.getInternalformatParameter(context.RENDERBUFFER, context.RGBA16F, context.SAMPLES) ?? [];
  return Math.max(0, ...Array.from(has).filter((n) => n <= SAMPLES));
}

function createGlow(gl, scene, camera, { strength, scrims }) {
  const buffer = (options) =>
    new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, ...options });
  const pass = (fragmentShader, uniforms) =>
    new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader,
      uniforms: Object.fromEntries(Object.entries(uniforms).map(([name, value]) => [name, { value }])),
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      toneMapped: false,
    });

  // the scene, then the way down and the way back up
  const drawn = buffer({ depthBuffer: true, samples: samplesFor(gl), resolveDepthBuffer: false });
  const down = Array.from({ length: LEVELS }, () => buffer());
  const up = Array.from({ length: LEVELS - 1 }, () => buffer());

  const pickAndHalve = pass(halve(true), { source: null, texel: new THREE.Vector2() });
  const justHalve = pass(halve(false), { source: null, texel: new THREE.Vector2() });
  const double = pass(DOUBLE, { source: null, sharper: null, texel: new THREE.Vector2() });
  const finish = pass(last(scrims), { source: drawn.texture, glow: up[0].texture, strength });

  // one triangle that covers the screen
  const corners = new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3);
  const screen = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', corners), finish);
  screen.frustumCulled = false;
  screen.matrixAutoUpdate = false;
  const eye = new THREE.Camera();
  const draw = (material, target) => {
    screen.material = material;
    gl.setRenderTarget(target);
    gl.render(screen, eye);
  };
  const read = (material, from) => {
    material.uniforms.source.value = from.texture;
    material.uniforms.texel.value.set(1 / from.width, 1 / from.height);
  };

  // The shaders start compiling now, in the background, while React builds
  // the hall. They'd otherwise hold up the first frame.
  const previous = gl.getRenderTarget();
  for (const [material, target] of [
    [pickAndHalve, down[0]],
    [justHalve, down[0]],
    [double, up[0]],
    [finish, null],
  ]) {
    screen.material = material;
    gl.setRenderTarget(target);
    gl.compile(screen, eye);
  }
  gl.setRenderTarget(previous);

  const size = new THREE.Vector2();
  // The buffers follow the canvas, resolution steps included (Quality in
  // Scene.jsx). The libraries only followed its size on the page, so on a
  // struggling device a step down shrank the canvas and blurred the picture
  // while the scene was still drawn at full size, and saved next to nothing.
  const fit = () => {
    gl.getDrawingBufferSize(size);
    if (drawn.width === size.x && drawn.height === size.y) return;
    drawn.setSize(size.x, size.y);
    let w = size.x;
    let h = size.y;
    down.forEach((half, i) => {
      w = Math.max(1, Math.round(w / 2));
      h = Math.max(1, Math.round(h / 2));
      half.setSize(w, h);
      up[i]?.setSize(w, h);
    });
  };

  return {
    render() {
      fit();
      // every buffer is cleared as it's drawn into: a phone's GPU otherwise
      // reads back what was in it before, for nothing
      const { autoClear } = gl;
      gl.autoClear = true;
      gl.setRenderTarget(drawn);
      gl.render(scene, camera);

      let from = drawn;
      down.forEach((half, i) => {
        const material = i === 0 ? pickAndHalve : justHalve;
        read(material, from);
        draw(material, half);
        from = half;
      });
      for (let i = up.length - 1; i >= 0; i--) {
        read(double, from);
        double.uniforms.sharper.value = down[i].texture;
        draw(double, up[i]);
        from = up[i];
      }
      draw(finish, null);
      gl.autoClear = autoClear;
    },
    dispose() {
      [drawn, ...down, ...up].forEach((target) => target.dispose());
      [pickAndHalve, justHalve, double, finish].forEach((material) => material.dispose());
      screen.geometry.dispose();
    },
  };
}

// Draws the frame, in place of the canvas's own draw: a frame callback with a
// priority takes that over. `scrims` off is for the Inspector, which has no
// page over it.
export function Effects({ strength = 0.42, scrims = true }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const glow = useMemo(
    () => createGlow(gl, scene, camera, { strength, scrims }),
    [gl, scene, camera, strength, scrims],
  );
  useEffect(() => () => glow.dispose(), [glow]);
  useFrame(() => glow.render(), 1);
  return null;
}
