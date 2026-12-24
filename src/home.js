"use strict";
// Page glue for the home page. The three sections are three full screens, and scrolling moves between
// them like a cut in a film: the camera falls into the creature's mouth, the organism is what is inside,
// and it comes back out through the stag's mouth. Without this script they are plain stacked sections.
{
const $ = (s) => document.querySelector(s);
const root = document.documentElement, main = $('main'), nav = $('re8ch-navigator');
const pages = [$('.hero'), $('.organism'), $('.end')], ids = ['', 'moments', 'privacy'];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
// the shared header may leave a gap below itself, so measure where the page really starts
const fit = () => root.style.setProperty('--nav', Math.round(main.getBoundingClientRect().top + scrollY) + 'px');
new ResizeObserver(fit).observe(nav);
new ResizeObserver(fit).observe(document.body);
// the shared sales card puts itself under the first h2; here it belongs with the invitation
const seat = () => { const card = document.getElementById('re8ch-journey'), end = $('.end .say'); if (card && !end.contains(card)) end.querySelector('.links').before(card); return card; };
if (!seat()) { const wait = new MutationObserver(() => { if (seat()) wait.disconnect(); }); wait.observe(main, { childList: true, subtree: true }); }

// ---- the last screen is one still picture of the stag
const still = $('#endscene'), box = still.parentElement;
let drawn = '', stagEye = null;
function paint() {
  const W = box.clientWidth, H = box.clientHeight, r = Math.min(devicePixelRatio || 1, 1.5), slim = W <= 860;
  if (!W || !H || drawn === W + 'x' + H) return;
  drawn = W + 'x' + H;
  still.width = W * r; still.height = H * r;
  const x = still.getContext('2d');
  // on a phone the stag stands above the words
  const h = slim ? Math.round(still.height * .72) : still.height;
  const at = LEGEND.draw(x, LEGEND.list.find((m) => m.id === 'stag'), { W: still.width, H: h, top: 0, t: 2.6, up: 1, still: true, cx: slim ? .72 : .74 });
  const U = h / 1000;
  stagEye = [(at[0] - 68 * U) / r, (at[1] + 18 * U) / r, 74 * U / r];
  if (!slim) return;
  const g = x.createLinearGradient(0, h * .5, 0, h * .8);
  g.addColorStop(0, '#05010600'); g.addColorStop(1, '#050106');
  x.fillStyle = g; x.fillRect(0, 0, still.width, still.height);
}
let soon = 0;
new ResizeObserver(() => { clearTimeout(soon); soon = setTimeout(paint, drawn ? 150 : 600); }).observe(box);

// ---- the cut between two screens. k = 0 shows the creature, k = 1 shows what is inside it
const iris = document.createElement('div');
iris.id = 'iris';
const inside = $('.organism-stage'), art = [$('#v'), null, still];
const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (v) => v * v * (3 - 2 * v);
function eyeOf(i) {
  const W = main.clientWidth, H = main.clientHeight;
  if (i === 2) { paint(); return stagEye; }
  const eye = window.LIVE?.eye(), pic = $('.lvstage');
  return eye && pic ? [eye[0], eye[1] + pic.offsetTop, eye[2]] : [W * .75, H * .3, 40];
}
function cut(i, k, [ex, ey, er]) {
  const outer = pages[i], inner = pages[1], W = main.clientWidth, H = main.clientHeight;
  const far = Math.hypot(Math.max(ex, W - ex), Math.max(ey, H - ey)) + 20;
  const open = ease(clamp(k / .26)), fall = clamp((k - .16) / .84), e = fall * fall * (1.9 - .9 * fall);
  const zoom = Math.exp(Math.log(far / er) * e), r = er * open * zoom;
  outer.style.setProperty('--words', 1 - clamp(k / .2));
  inner.style.setProperty('--words', clamp((k - .8) / .2));
  const pic = i ? still : $('.lvstage') || art[0];
  pic.style.transformOrigin = `${ex}px ${ey - pic.offsetTop}px`;
  pic.style.transform = `scale(${zoom})`;
  inner.style.clipPath = `circle(${r}px at ${ex}px ${ey}px)`;
  // the body always fills the opening: a small thing deep in the throat first, its full size in its own place last
  const cx = inside.offsetLeft + inside.offsetWidth / 2, cy = inside.offsetTop + inside.offsetHeight / 2;
  const s = Math.max(.03, Math.min(1, 2.1 * r / Math.min(inside.offsetWidth, inside.offsetHeight * 1.5)));
  const w = clamp(r / (Math.hypot(ex - cx, ey - cy) + inside.offsetWidth * .6)), q = w ** 3 * (4 - 3 * w);
  inside.style.transform = `translate(${(ex - cx) * (1 - q)}px,${(ey - cy) * (1 - q)}px) scale(${s})`;
  iris.style.opacity = open * (1 - clamp((k - .82) / .18));
  iris.style.transform = `translate(${ex}px,${ey}px) scale(${r / 100})`;
}
function clean() {
  for (const el of [...pages, inside, still, $('.lvstage') || art[0]]) { el.style.transform = el.style.clipPath = el.style.opacity = ''; el.style.removeProperty('--words'); }
  iris.style.opacity = 0;
}

// ---- which screen is showing
let at = 0, busy = false, queue = null;
const dots = document.createElement('nav');
dots.id = 'dots';
const title = (p) => p.querySelector('h1,h2').innerText.replace(/\s+/g, ' ');
dots.innerHTML = '<button></button><button></button><button></button><button class="next"></button>';
const marks = [...dots.children];
function settle(i) {
  at = i;
  root.dataset.page = i;
  pages.forEach((p, n) => p.classList.toggle('on', n === i));
  marks.forEach((b, n) => { if (n < 3) b.setAttribute('aria-current', n === i); });
  marks[3].hidden = i === 2;
  if (i < 2) marks[3].setAttribute('aria-label', title(pages[i + 1]));
  window.LIVE?.rest(i !== 0);
}
function play(from, to, ms) {
  return new Promise((done) => {
    const i = from === 1 ? to : from, a = from === 1 ? 1 : 0;
    pages[from].classList.add('on'); pages[to].classList.add('on');
    if (!i) window.LIVE?.rest(false);
    if (to === 1) window.NERVE?.enter();
    if (calm.matches) {
      pages[1].style.opacity = a;
      pages[1].animate([{ opacity: a }, { opacity: 1 - a }], { duration: 250 }).finished.finally(done);
      return;
    }
    if (!i) window.LIVE?.wake(true);
    const eye = eyeOf(i);
    let start = 0;
    cut(i, a, eye);
    const step = (now) => {
      start ||= now;
      const t = clamp((now - start) / ms);
      // the creature moves while it opens its mouth, so follow it until the fall begins
      if (!i && a === 0 && t < .16) { const n = eyeOf(0); eye[0] = n[0]; eye[1] = n[1]; eye[2] = n[2]; }
      cut(i, a ? 1 - t : t, eye);
      if (t < 1) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  });
}
async function go(to, how = 'replace') {
  to = Math.max(0, Math.min(2, to));
  if (busy) { queue = to; return; }
  if (scrollY) scrollTo(0, 0);
  if (to === at) return;
  busy = true;
  document.querySelectorAll('.o-how[open]').forEach((d) => { d.open = false; });
  const url = location.pathname + location.search + (ids[to] && '#' + ids[to]);
  if (how) history[how + 'State'](null, '', url);
  root.classList.add('moving');
  const far = Math.abs(to - at) > 1;
  while (at !== to) {
    const next = at + Math.sign(to - at);
    marks.slice(0, 3).forEach((b, n) => b.setAttribute('aria-current', n === next));
    await play(at, next, far ? 900 : 1300);
    settle(next);
    clean();
  }
  window.LIVE?.wake(false);
  root.classList.remove('moving');
  pages[at].scrollTop = 0;
  busy = false;
  if (queue != null) { const q = queue; queue = null; go(q); }
}

// ---- input. One push moves one screen; anything that can still scroll by itself goes first.
const roomIn = (target, dy) => {
  for (let n = target; n && n !== main; n = n.parentElement) {
    if (!(n instanceof HTMLElement)) continue;
    const y = getComputedStyle(n).overflowY;
    if ((y === 'auto' || y === 'scroll') && n.scrollHeight > n.clientHeight + 1 && (dy > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 1 : n.scrollTop > 0)) return true;
    if (n.matches('.o-how[open],#lvdrawer')) return true;
  }
  return false;
};
// the footer sits under the last screen, so there the page itself scrolls
const native = (dy) => scrollY > 0 || (at === 2 && dy > 0);
let push = 0, last = 0, size = 0, pace = 0, spent = false;
addEventListener('wheel', (e) => {
  if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  // the browser may merge late events into one, so compare speeds, not sizes
  const now = e.timeStamp, dy = e.deltaY * (e.deltaMode ? 30 : 1), gap = now - last, speed = Math.abs(dy) / Math.max(8, gap);
  // a trackpad keeps sending after the fingers leave; one push is over after a pause or when it speeds up again
  // (a shrinking push is the same one fading out, even when a busy machine reports it late)
  if (gap > (Math.abs(dy) < size ? 400 : 140)) { push = 0; spent = false; } else if (spent && !busy && speed > pace * 2 + 1) { push = 0; spent = false; }
  last = now; size = Math.abs(dy); pace = gap > 140 ? speed : pace * .5 + speed * .5;
  if (busy) { spent = true; e.preventDefault(); return; }
  if (spent) { if (!scrollY) e.preventDefault(); return; }
  if (native(dy) || roomIn(e.target, dy)) { spent = scrollY > 0 && dy < 0; if (spent) return; push = 0; return; }
  e.preventDefault();
  push += dy;
  if (Math.abs(push) > 24) { spent = true; go(at + Math.sign(push)); push = 0; }
}, { passive: false });
let touch = null;
addEventListener('touchstart', (e) => { touch = e.touches.length === 1 && main.contains(e.target) ? { x: e.touches[0].clientX, y: e.touches[0].clientY, el: e.target } : null; }, { passive: true });
addEventListener('touchmove', (e) => {
  if (busy) { if (e.cancelable) e.preventDefault(); return; }
  if (!touch || e.touches.length > 1) return;
  const dy = touch.y - e.touches[0].clientY, dx = touch.x - e.touches[0].clientX;
  if (Math.abs(dx) > Math.abs(dy) || !dy || (at === 0 && dy < 0)) return;
  // a finger that has started to scroll something keeps scrolling it until it lifts
  if (native(dy) || roomIn(touch.el, dy)) { touch = null; return; }
  if (e.cancelable) e.preventDefault();
  if (Math.abs(dy) > 36) { touch = null; go(at + Math.sign(dy)); }
}, { passive: false });
addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('input,textarea,select,[contenteditable]')) return;
  if (e.key === ' ' && e.target.closest?.('button,a,summary')) return;
  const dy = { PageDown: 1, ArrowDown: 1, ' ': e.shiftKey ? -1 : 1, PageUp: -1, ArrowUp: -1, Home: -9, End: 9 }[e.key];
  if (!dy || native(dy) || roomIn(e.target, dy) || roomIn(pages[at], dy)) return;
  e.preventDefault();
  if (!busy) go(at + dy);
});
dots.addEventListener('click', (e) => { const n = marks.indexOf(e.target.closest('button')); if (n >= 0) go(n === 3 ? at + 1 : n, 'push'); });
// links to this same page, also the ones inside the shared header, turn to the right screen
const pageOf = (hash) => { const el = hash.length > 1 && document.getElementById(decodeURIComponent(hash.slice(1))); return el ? pages.findIndex((p) => p.contains(el)) : 0; };
document.addEventListener('click', (e) => {
  const a = e.composedPath().find((n) => n.tagName === 'A');
  if (!a || a.target || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.origin !== location.origin || a.pathname !== location.pathname || a.search !== location.search) return;
  e.preventDefault();
  go(pageOf(a.hash), 'push');
});
addEventListener('popstate', () => go(pageOf(location.hash), ''));
// a choice made in the notes is shown on the body, so the notes step aside
document.addEventListener('click', (e) => { const d = e.target.closest?.('.o-how button')?.closest('details'); if (d) d.open = false; });

main.append(iris, dots);
marks.slice(0, 3).forEach((b, n) => b.setAttribute('aria-label', title(pages[n])));
root.classList.add('deck');
settle(Math.max(0, pageOf(location.hash)));
if (at) { history.scrollRestoration = 'manual'; requestAnimationFrame(() => scrollTo(0, 0)); }
}
