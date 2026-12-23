// What the prerendered page hands to React's when it takes over (main.jsx):
// the visitor's place, and a page that's only laid out as far as the screen.

// --- the place ---------------------------------------------------------------
// On a slow connection the static page is up well before React is, and it
// scrolls, so by then the visitor can be some way down it. But it scrolls in an
// element of its own, not the document, and that element goes with it: React's
// page came up at the top again.
//
// The place is a section or a project, and how far into it the top of the
// screen is. Not pixels down the page: the two pages aren't quite as tall as
// each other. The static one has the embeds in it, where React's only holds
// room for them until they're near (useNear in HUD.jsx).
const PLACES = '.section[id], .project[id]';

let place = null;

// A link to a section, like /#sec-work, is a place from the start. The browser
// goes there itself, but on the static page, at about the moment that goes, and
// while the parts above the section are still growing to their real height. So
// until the visitor scrolls it themselves, where that page has got to says
// nothing: the section they asked for is the place.
let linked = window.location.hash.slice(1);
if (linked) {
  const moved = () => {
    linked = '';
  };
  ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach((type) =>
    window.addEventListener(type, moved, { once: true, capture: true, passive: true }),
  );
}

// How far down the page a part starts. Added up from its offsets, because
// they leave out the 10px a part is moved down by until it fades in.
function startOf(part, page) {
  let y = 0;
  for (let el = part; el && el !== page; el = el.offsetParent) y += el.offsetTop;
  return y;
}

function placeOn(page, parts) {
  if (linked && document.getElementById(linked)?.matches(PLACES)) return { id: linked, into: 0 };
  let found = null;
  if (page.scrollTop < 1) return found;
  // in the order they come, a section before its projects
  for (const part of parts) {
    const into = page.scrollTop - startOf(part, page);
    if (into < -1) break;
    found = { id: part.id, into };
  }
  return found;
}

// Keeps hold of the place for as long as the static page is up: on every
// scroll, and when a part above it gets its real height (they're laid out as
// they're neared, styles.css), which moves what's on the screen without one.
export function keepPlace(page) {
  const parts = [...page.querySelectorAll(PLACES)];
  const note = () => {
    // React's page has replaced it. What it was left at stands.
    if (page.isConnected) place = placeOn(page, parts);
    else heights.disconnect();
  };
  const heights = new ResizeObserver(note);
  parts.forEach((part) => heights.observe(part));
  page.addEventListener('scroll', note, { passive: true });
  note();
}

export function returnToPlace(page) {
  const part = place && document.getElementById(place.id);
  if (!part) return;
  // where that is depends on everything above it, so there's no waiting to
  // lay that out (below)
  document.documentElement.setAttribute('data-swap', '');
  page.scrollTo({ top: startOf(part, page) + place.into, behavior: 'instant' });
}

// --- the rest of the page ----------------------------------------------------
// Laying out the whole page takes a slow phone a quarter of a second, and all
// of it but the first screen can wait until React's page is up and the 3D is on
// its way. While <html> says data-swap="top", these parts of React's page
// aren't laid out (styles.css).
const PARTS = '.section ~ .section, .project';

// Lays them out, one at a time so that none holds the page up for long, and
// then calls `done`. Straight away if there's nothing waiting. Returns what
// stops it.
export function layOutRest(page, done) {
  const html = document.documentElement;
  if (html.getAttribute('data-swap') !== 'top') {
    done();
    return () => {};
  }

  const parts = [...page.querySelectorAll(PARTS)];
  let at = 0;
  let timer = 0;
  const next = () => {
    if (at < parts.length) {
      parts[at].style.contentVisibility = 'visible';
      parts[at].getBoundingClientRect(); // has it laid out now
      at += 1;
      timer = setTimeout(next, 0);
      return;
    }
    html.setAttribute('data-swap', '');
    parts.forEach((part) => part.style.removeProperty('content-visibility'));
    done();
  };
  // after the frame that shows React's page
  const frame = requestAnimationFrame(() => {
    timer = setTimeout(next, 0);
  });
  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
  };
}
