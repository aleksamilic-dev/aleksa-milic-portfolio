// Post-build prerender. `vite build` leaves docs/index.html as an empty shell
// whose content only exists after React + three.js run — slow for crawlers and
// invisible to anything that doesn't execute JS. This loads the built site in
// headless Chrome, waits for the HUD, then writes the settled DOM back over
// docs/index.html. React re-mounts over it on load (identical markup, so no
// flash); we don't hydrate — the Suspense/lazy 3D boundary can't round-trip
// through a DOM snapshot.
//
// Best-effort: if puppeteer isn't installed or the render fails, the plain SPA
// build is left in place and the build still succeeds.

import { preview } from 'vite';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { SITE } from '../src/data.js';

const PORT = 4179;
const ROUTES = [{ path: '/', out: 'docs/index.html' }];

// Vite copies public/sitemap.xml into docs/ as it is. Its date is put in here,
// from the same place the schema takes its own (SITE.updated in src/data.js),
// so there's one to change and the two can't disagree. This goes first because
// it needs no browser, and the rest of the script gives up without one.
const sitemap = resolve('docs/sitemap.xml');
await writeFile(
  sitemap,
  (await readFile(sitemap, 'utf8')).replace(/<lastmod>[^<]*/, `<lastmod>${SITE.updated}`),
  'utf8',
);

// The fonts the first screen is set in: the hero's name and copy, and the
// mono labels around it (the topbar, the kicker, the buttons, the photo
// card), all regular weight. Without a preload the browser only learns it
// needs a file once the stylesheet has parsed and the text has been laid out,
// so the text paints in the fallback face and swaps. On a slow phone the mono
// labels swapped a second after the page appeared. Built names carry a
// content hash, hence the lookup. A font the build doesn't have just gets no
// preload.
const FIRST_SCREEN_FONTS = [
  /^space-grotesk-latin-wght-normal-.+\.woff2$/,
  /^dm-mono-latin-400-normal-.+\.woff2$/,
];

async function firstScreenFontPreloads() {
  const files = await readdir(resolve('docs/assets')).catch(() => []);
  return FIRST_SCREEN_FONTS.map((pattern) => files.find((f) => pattern.test(f)))
    .filter(Boolean)
    .map((font) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/${font}">`)
    .join('\n    ');
}

// The stylesheet, put into the page itself. As a file of its own the browser
// only heard of it from the page, and nothing could show until it had gone
// back for it: a second trip to the server, which on a slow phone connection
// took longer than everything before it. In here it's 7 kB more of the page,
// compressed, and the text paints as soon as the page is in.
async function withStyles(html) {
  const link = html.match(/<link rel="stylesheet"[^>]*href="(\/assets\/[^"]+\.css)"[^>]*>/);
  if (!link) return html;
  const css = await readFile(resolve(`docs${link[1]}`), 'utf8');
  return html.replace(link[0], () => `<style>${css.trim()}</style>`);
}

// The 3D's code: three.js, r3f and drei, and the scene's own chunks, about
// 200 kB compressed. The page asks for it once its own script has run and
// React has mounted, which on a slow connection left that download to start a
// second or so after the page itself. This starts it as the page arrives, at
// low priority so the fonts and the page's script go first.
//
// There are two copies of it. Where the page can hand its canvas to a worker
// (WorkerScene.jsx), the scene's worker loads its own (the w- files, a build
// of their own, see vite.config.js), and this warms the cache it fetches
// from. Elsewhere the page draws the scene itself, from the other copy.
//
// Only where the scene will run, so the devices that get the flat backdrop
// don't download it for nothing: the same checks as useDeviceTier
// (hooks.js), the motion toggle (store.js) and the ?tier, ?inspect and
// ?worker test switches (App.jsx, WorkerScene.jsx).
const WORKER_CHUNKS = [/^w-scene-.+\.js$/, /^w-workerRoot-.+\.js$/, /^w-three-.+\.js$/, /^w-r3f-.+\.js$/];
const MAIN_CHUNKS = [/^three-.+\.js$/, /^r3f-.+\.js$/, /^Scene-.+\.js$/, /^stations-.+\.js$/];

async function scenePreload() {
  const files = await readdir(resolve('docs/assets')).catch(() => []);
  const pick = (patterns) => {
    const found = patterns.map((pattern) => files.find((f) => pattern.test(f))).filter(Boolean);
    return found.length === patterns.length ? found : null;
  };
  const inWorker = pick(WORKER_CHUNKS);
  const onMain = pick(MAIN_CHUNKS);
  if (!inWorker || !onMain) {
    console.warn('[prerender] a chunk of the 3D is missing (WORKER_CHUNKS, MAIN_CHUNKS), so the page will not preload it.');
    return '';
  }
  return `<script>
      (function () {
        var q = null;
        try {
          q = new URLSearchParams(location.search);
          if (q.get('tier') === 'flat' || q.has('inspect') || localStorage.getItem('motion') === 'reduced') return;
        } catch (e) {}
        if (typeof WebGL2RenderingContext === 'undefined') return;
        if ((navigator.hardwareConcurrency || 8) <= 2 || (navigator.deviceMemory || 8) <= 2) return;
        var inWorker =
          !(q && q.get('worker') === '0') &&
          typeof Worker === 'function' &&
          'transferControlToOffscreen' in HTMLCanvasElement.prototype;
        (inWorker ? ${JSON.stringify(inWorker)} : ${JSON.stringify(onMain)}).forEach(function (file) {
          var link = document.createElement('link');
          link.rel = 'modulepreload';
          link.href = '/assets/' + file;
          // as Vite's own module links are, or the import fetches it again
          link.crossOrigin = '';
          link.setAttribute('fetchpriority', 'low');
          document.head.appendChild(link);
        });
      })();
    </script>`;
}

let puppeteer;
try {
  puppeteer = (await import('puppeteer')).default;
} catch {
  console.warn(
    '[prerender] puppeteer not installed — skipping. The SPA build still works; ' +
      'run `npm install` and rebuild for crawlable static HTML.',
  );
  process.exit(0);
}

const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'warn' });
const origin = `http://localhost:${PORT}`;
let browser;

try {
  browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  for (const { path, out } of ROUTES) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    await page.goto(origin + path, { waitUntil: 'networkidle0', timeout: 60_000 });

    // Wait for the real content, not just the shell.
    await page.waitForSelector('.viewport .hero__value', { timeout: 30_000 });
    await page.waitForFunction(
      () =>
        document.querySelectorAll('.experience .xp').length >= 3 &&
        document.querySelectorAll('.certs a').length >= 3 &&
        document.querySelectorAll('.work__list .project').length >= 1,
      { timeout: 30_000 },
    );

    const html = await page.evaluate(() => {
      // Strip the live 3D so the static file is just the readable HUD, along
      // with the marks that fade it in once drawn and that say it draws the
      // scrims itself (FadeIn and ScrimMark in scene/Scene.jsx): the static
      // page needs the page's own scrims.
      document.querySelector('.app')?.setAttribute('data-tier', 'full');
      document.querySelector('.canvas-wrap')?.replaceChildren();
      document.querySelector('.canvas-wrap')?.removeAttribute('data-shown');
      document.querySelector('.canvas-wrap')?.removeAttribute('data-scrim');
      // Drop the motion attribute: baking this browser's answer in would tell
      // a reduce-motion visitor reading the static HTML (JS off, or before the
      // mount) that motion is fine. Absent, styles.css falls back to the OS
      // media query — see the REDUCED MOTION block there. React sets it again
      // on mount from the visitor's own preference.
      document.querySelector('.app')?.removeAttribute('data-motion');
      // Reveal-on-scroll elements start at opacity:0; show them all so the
      // static page reads fully before JS runs. React manages the class after.
      document
        .querySelectorAll('[data-reveal]')
        .forEach((n) => n.classList.add('in-view'));
      document
        .querySelectorAll('[style]')
        .forEach((n) => n.matches('.rail__fill, .viewport') && n.removeAttribute('style'));
      document.querySelectorAll('.viewport').forEach((v) => (v.scrollTop = 0));
      // A baked iframe starts loading from the static HTML, then React's mount
      // swaps in a fresh one and every visitor pays for each embed twice. That
      // includes the cross-origin dbt docs even on phones, where React renders
      // a hand-off link instead of the frame. React sets its own src, so the
      // static copies don't need one. Nor the height the page in it reported,
      // which is for this window's width: the stylesheet holds the room.
      document.querySelectorAll('iframe').forEach((f) => {
        f.removeAttribute('src');
        f.style.removeProperty('height');
      });
      // Styles a library injects at runtime (prod Vite emits a <link>, which
      // withStyles puts in the page after this, so anything here is dead).
      document.querySelectorAll('head > style').forEach((s) => s.remove());
      // Speculative module preloads Chrome adds for the chunks that loaded
      // during prerender — keep the shell's loading behaviour, not this one's.
      document
        .querySelectorAll('head link[rel="modulepreload"][as="script"]')
        .forEach((l) => l.remove());

      return '<!doctype html>\n' + document.documentElement.outerHTML + '\n';
    });

    // Ahead of the styles, so the browser starts on them first.
    const preload = [await firstScreenFontPreloads(), await scenePreload()].filter(Boolean).join('\n    ');
    const withPreload = preload
      ? html.replace('<link rel="stylesheet"', `${preload}\n    <link rel="stylesheet"`)
      : html;
    const finished = await withStyles(withPreload);

    await writeFile(resolve(out), finished, 'utf8');
    console.log(`[prerender] ${path} -> ${out}  (${(finished.length / 1024).toFixed(1)} kB)`);
    await page.close();
  }
} catch (err) {
  console.error('[prerender] FAILED — docs/ keeps the un-prerendered SPA build.');
  console.error(`[prerender] ${err.message}`);
} finally {
  await browser?.close();
  await server.httpServer.close();
}
