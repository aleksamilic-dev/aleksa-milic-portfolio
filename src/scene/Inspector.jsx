import { Suspense, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Grid, OrbitControls } from '@react-three/drei';
import { PALETTE } from '../data.js';
import { StudioEnv } from './env.jsx';
import { FlowClock } from './flow.jsx';
import { Effects } from './glow.jsx';
import {
  ControlRoom,
  IngestionDock,
  ProcessingHall,
  ShippingDock,
  StorageVault,
} from './stations.jsx';

const MACHINE_PARTS = [
  IngestionDock,
  ProcessingHall,
  StorageVault,
  ControlRoom,
  ShippingDock,
];

// Dev-only: a single machine on a lit turntable, no fog / scrim / HUD. Mounted
// by App when the URL has ?inspect=<0-4>. Handy for working on one machine's
// model in isolation; not part of the shipped site. `&spin=<rad/s>` overrides
// the turntable speed (0 to hold still and orbit by hand). The reflections
// and the glow are the scene's own (env.jsx, glow.jsx), so a machine looks
// here as it does in the hall.

const SPIN = (() => {
  const v = new URLSearchParams(window.location.search).get('spin');
  return v == null ? 0.2 : Number(v) || 0;
})();

function Turntable({ children }) {
  const ref = useRef();
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * SPIN;
  });
  return <group ref={ref}>{children}</group>;
}

export default function Inspector({ index = 0 }) {
  const Machine = MACHINE_PARTS[index] ?? MACHINE_PARTS[0];
  return (
    <Canvas
      camera={{ position: [5, 3.4, 7], fov: 42, near: 0.1, far: 100 }}
      gl={{ antialias: false, toneMappingExposure: 1.1 }}
    >
      {/* the machines animate on the factory clock (scene/flow.jsx) */}
      <FlowClock />
      <color attach="background" args={['#0b0f15']} />
      <ambientLight intensity={0.4} />
      <hemisphereLight intensity={0.6} color="#3a5064" groundColor="#06090d" />
      <directionalLight position={[-6, 9, 4]} intensity={1.3} color="#dbe8f5" />
      <directionalLight position={[7, 4, -6]} intensity={0.5} color={PALETTE.blue} />
      <pointLight position={[2, 4, 4]} intensity={3} distance={16} color={PALETTE.amberBright} />

      <StudioEnv />

      <Grid
        position={[0, -1.5, 0]}
        args={[24, 24]}
        cellSize={1}
        cellThickness={0.5}
        cellColor="#1b2732"
        sectionSize={5}
        sectionThickness={1}
        sectionColor={PALETTE.blueDeep}
        fadeDistance={30}
        infiniteGrid
      />

      <Suspense fallback={null}>
        <Turntable>
          <Machine />
        </Turntable>
      </Suspense>

      <OrbitControls target={[0, 1.5, 0]} enablePan minDistance={3} maxDistance={22} />

      {/* without the page's scrims: there's no page over it here */}
      <Effects scrims={false} />
    </Canvas>
  );
}
