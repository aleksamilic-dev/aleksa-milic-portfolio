import { memo, useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '../data.js';

// The baked lighting environment: a dark room with a few lit panels in it,
// drawn once into a small cube. This is what every metal surface reflects, so
// it carries a lot of the material read. Keep it directional but not blown
// out. The scene and the Inspector share it.
//
// Memoised, so the scene's own re-renders (as it starts drawing, at each
// resolution step, when the glow goes) don't bake it again. A fresh bake
// means fresh reflection maps on the next frame, and the first frame on a
// phone once carried both.
//
// drei's Environment did this before, with drei's loaders for HDR photos,
// JPEG gain maps and OpenEXR files behind it. The room is four panels, so
// none of that was ever used, but every visitor downloaded it.
const ROOM = '#0a0f16';
const PANELS = [
  // broad overhead key
  { intensity: 2.2, color: '#dcecfa', position: [0, 8, 1], rotation: [Math.PI / 2, 0, 0], scale: [14, 14, 1] },
  // warm rim from the entrance side
  { intensity: 1.6, color: PALETTE.amberBright, position: [-6, 2, 6], scale: [3, 8, 1] },
  // cool fill from the far end
  { intensity: 1.2, color: PALETTE.blueBright, position: [6, 3, -8], scale: [5, 10, 1] },
  // low bounce
  { intensity: 0.7, color: '#1a2530', position: [0, -3, 0], rotation: [-Math.PI / 2, 0, 0], scale: [12, 12, 1] },
];

function bake(gl) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(ROOM);
  const sheet = new THREE.PlaneGeometry();
  for (const { intensity, color, position, rotation, scale } of PANELS) {
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const panel = new THREE.Mesh(sheet, material);
    panel.position.set(...position);
    // a panel without a rotation of its own faces the middle of the room
    if (rotation) panel.rotation.set(...rotation);
    else panel.lookAt(0, 0, 0);
    panel.scale.set(...scale);
    room.add(panel);
  }

  const cube = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType });
  const { autoClear } = gl;
  gl.autoClear = true;
  new THREE.CubeCamera(0.1, 1000, cube).update(gl, room);
  gl.autoClear = autoClear;

  room.children.forEach((panel) => panel.material.dispose());
  sheet.dispose();
  return cube;
}

export const StudioEnv = memo(function StudioEnv() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    const cube = bake(gl);
    const before = scene.environment;
    scene.environment = cube.texture;
    return () => {
      scene.environment = before;
      cube.dispose();
    };
  }, [gl, scene]);
  return null;
});
