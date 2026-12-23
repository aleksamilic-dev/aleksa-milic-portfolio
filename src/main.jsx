import { startTransition } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { keepPlace } from './handover.js';
import { drawsScene } from './hooks.js';
import { startAhead } from './scene/WorkerScene.jsx';
import { useFactory } from './store.js';
import './fonts.css';
import './styles.css';

// `npm run build` prerenders the HUD into docs/index.html (scripts/prerender.mjs)
// so crawlers and slow connections get the real text in the initial response.
// React then mounts over it — the markup is identical, so the swap is invisible;
// we don't hydrate because the app's Suspense/lazy 3D boundary can't be
// reconstructed from a DOM snapshot.
//
// The static page is the one the visitor reads first, so it gets painted
// before React starts: the mount waits for a frame to go by. That's a sure
// sign the page is on screen, where the first-paint timing entry this used
// to check isn't always recorded (a page opened in the background, a headless
// browser), and whenever it was missing, React's swap replayed the entrance
// over copy the visitor was already reading: the page blinked out and back.
//
// The markup matches, but the nodes are new, and new nodes replay their
// entrance: the shell's fade-in and every on-screen [data-reveal]. `data-swap`
// tells styles.css and HUD's first reveal pass to skip it this once. With no
// static page (the prerender's own run, or `npm run dev`), React mounts at
// once and plays the entrance.
//
// The mount is a transition, so React builds the page a few milliseconds at a
// time and the browser gets to a tap or a scroll in between. In one go it kept
// a slow phone busy for a quarter of a second.
const container = document.getElementById('root');
const mount = () => startTransition(() => createRoot(container).render(<App />));

function takeOver() {
  // `top`: only what's on the screen is laid out for now (handover.js)
  document.documentElement.setAttribute('data-swap', 'top');
  const page = container.querySelector('.viewport');

  // A link to a section, like /#sec-work. The browser goes there itself, but
  // only once everything has loaded, and by then this page is gone.
  const linked = window.location.hash && document.getElementById(window.location.hash.slice(1));
  if (linked && page.scrollTop === 0) linked.scrollIntoView({ behavior: 'instant' });

  // wherever they are by the time React's page is there, it starts there
  keepPlace(page);
  page.addEventListener('scroll', () => keepPlace(page), { passive: true });

  // the 3D's code can be read in the meantime, on the worker's own thread
  if (drawsScene() && !useFactory.getState().calm) startAhead();

  mount();
}

if (container.firstElementChild) {
  // a frame callback runs just before the paint, and a task queued from it
  // just after
  requestAnimationFrame(() => setTimeout(takeOver, 0));
} else {
  mount();
}
