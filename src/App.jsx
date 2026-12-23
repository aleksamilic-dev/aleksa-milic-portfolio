import { Component, lazy, Suspense, useCallback, useState } from 'react';
import { useFactory } from './store.js';
import { useDeviceTier, useMediaQuery } from './hooks.js';
import HUD from './ui/HUD.jsx';
import Fallback from './ui/Fallback.jsx';
import StructuredData from './ui/StructuredData.jsx';
import WorkerScene, { canDrawInWorker } from './scene/WorkerScene.jsx';

// three and drei are heavy, so they're kept out of the initial bundle and the
// HUD paints immediately. The 3D is ambient backdrop only —
// the page is fully readable before (and without) it. Where the browser lets
// a worker draw it (WorkerScene), the worker loads them; this copy is for the
// browsers that can't.
const Scene = lazy(() => import('./scene/Scene.jsx'));

// Dev-only: ?inspect=<0-4> swaps the whole app for a single machine on a lit
// turntable (see scene/Inspector.jsx). Not reachable from the shipped UI.
const Inspector = lazy(() => import('./scene/Inspector.jsx'));
const INSPECT =
  typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('inspect')
    : null;

// If the 3D can't start, the flat backdrop takes its place: the device
// wouldn't hand the renderer a WebGL context after all (useDeviceTier only
// checks the browser has WebGL2), or the scene's code failed to download.
class SceneBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFail();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function App() {
  const tier = useDeviceTier();
  const [sceneFailed, setSceneFailed] = useState(false);
  const onSceneFail = useCallback(() => setSceneFailed(true), []);
  // Where the scene draws: in a worker of its own where the browser can
  // (WorkerScene), else here on the main thread. A worker that turns out not
  // to manage it hands the scene back to the main thread for the visit.
  const [inWorker, setInWorker] = useState(canDrawInWorker);
  const onWorkerFallback = useCallback(() => setInWorker(false), []);
  // Which camera path the scene flies. This is an aspect question, not a width
  // one — three's `fov` is vertical, so only the aspect ratio decides how much
  // of the corridor fits sideways. The landscape keyframes hold every machine
  // in frame down to 1/1 and crop hard below it; the portrait path looks
  // across at each machine instead, which a narrow screen has room for. See
  // the note above CAMERA_KEYFRAMES_PORTRAIT in
  // data.js. (Was `max-width: 720px`, which is right on a phone but hands a
  // 768x1024 tablet the landscape path at aspect 0.75.)
  const portrait = useMediaQuery('(max-aspect-ratio: 1/1)');
  // Not `section`: only the 2D backdrop needs that, and it reads it itself.
  // Subscribing here re-rendered the whole page and the whole 3D scene every
  // time the visitor scrolled into a new section, which on a phone was a
  // long frame each time.
  const calm = useFactory((s) => s.calm);
  // The system's reduced-motion setting doesn't stop the scene (see `calm`
  // below and store.js), but it does stop the camera flying: with it on, the
  // camera holds at each machine and fades across to the next (`still` in
  // scene/Scene.jsx).
  const still = useMediaQuery('(prefers-reduced-motion: reduce)');

  if (INSPECT !== null) {
    // marked as shown, and without the page's scrims, from the start: here
    // there's no scene to do either (scene/page.js)
    return (
      <div className="app" data-tier="full">
        <div className="canvas-wrap" data-shown="" data-scrim="">
          <Suspense fallback={null}>
            <Inspector index={Number(INSPECT) || 0} />
          </Suspense>
        </div>
      </div>
    );
  }

  // `tier` is a hardware-capability signal only (see hooks.js); it never
  // reads prefers-reduced-motion. `calm` is the separate, visitor-facing
  // preference, owned entirely by the topbar toggle (defaults to full motion
  // regardless of the OS setting — see store.js) — and it forces the same
  // static backdrop the flat tier uses, which is what actually stops the
  // 3D's motion (unmounting <Scene> halts its render loop; the CSS-level
  // motion is handled by [data-motion] below).
  const showFallback = tier === 'flat' || calm || sceneFailed;

  // `data-backdrop` is what's actually behind the copy, which isn't the same
  // question as `data-tier`: a wide desktop where the visitor has turned the
  // topbar toggle off is still tier 'full' but showing the flat backdrop.
  // The scrims over the backdrop
  // are tuned per answer (styles.css), so they need this one, not the tier.
  return (
    <div
      className="app"
      data-tier={tier}
      data-backdrop={showFallback ? 'flat' : 'scene'}
      data-motion={calm ? 'reduced' : 'full'}
      id="top"
    >
      <div className="canvas-wrap">
        {showFallback ? (
          <Fallback />
        ) : inWorker ? (
          <WorkerScene tier={tier} portrait={portrait} still={still} onFallback={onWorkerFallback} />
        ) : (
          <SceneBoundary onFail={onSceneFail}>
            <Suspense fallback={null}>
              <Scene tier={tier} portrait={portrait} still={still} />
            </Suspense>
          </SceneBoundary>
        )}
      </div>

      <HUD />
      <StructuredData />
    </div>
  );
}
