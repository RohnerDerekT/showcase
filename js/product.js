import { createStage } from './filter.js';
import { SIZES, MAX_QTY } from './bag.js';
import { swatches, reveals, addToBag, reduced, PAINTS } from './ui.js';

const { gsap } = window;
const $ = (q) => document.querySelector(q);

/* ---------- 3D viewer ---------- */

const VIEWS = {
  whole: { rx: 0.12, ry: -0.6, rz: 0, explode: 0, fitW: 6.4, fitH: 6.8 },
  side: { rx: 0.05, ry: -1.42, rz: 0, explode: 0, fitW: 6.4, fitH: 6.8 },
  apart: { rx: 0.2, ry: -0.98, rz: 0, explode: 1, fitW: 9.6, fitH: 7.4 },
};
const viewer = $('.viewer');
let stage = null;
try {
  stage = createStage($('.viewer-canvas'), { paint: PAINTS[0].hex });
  Object.assign(stage.state, VIEWS.whole, { load: 0, sway: reduced ? 0 : 1 });
  viewer.classList.add('live');
} catch (e) { console.warn('3D unavailable, showing a still.', e); }

const tween = (vars, duration = 1.1) => stage && gsap.to(stage.state, { ...vars, duration: reduced ? 0 : duration, ease: 'expo.out', overwrite: 'auto' });

$('.views').addEventListener('change', (e) => tween(VIEWS[e.target.value], 1.5));

if (stage) {
  let from = null;
  viewer.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.views')) return;
    from = { x: e.clientX, y: e.clientY, rx: stage.state.rx, ry: stage.state.ry };
    viewer.setPointerCapture(e.pointerId);
  });
  viewer.addEventListener('pointermove', (e) => {
    if (!from) return;
    tween({ ry: from.ry + (e.clientX - from.x) * 0.008, rx: Math.max(-1.1, Math.min(1.1, from.rx + (e.clientY - from.y) * 0.006)) }, 0.6);
  });
  for (const t of ['pointerup', 'pointercancel']) viewer.addEventListener(t, () => { from = null; });
}

/* ---------- Options ---------- */

const form = $('.buy');
const price = $('[data-price]');
let qty = 1;

function update() {
  const size = SIZES[form.elements.size.value];
  price.textContent = `$${(size.price * qty).toLocaleString('en-US')}`;
  $('[data-each]').textContent = `$${(size.price / 12).toFixed(2)} per filter, 12 to a case`;
  $('[data-qty]').textContent = qty;
  $('[data-less]').disabled = qty <= 1;
  $('[data-more]').disabled = qty >= MAX_QTY;
}
let shownSize = '20x20';
function resize() {
  const next = form.elements.size.value;
  if (stage && next !== shownSize) {
    stage.setSize(SIZES[next]);
    if (!reduced) gsap.fromTo(stage.state, { explode: stage.state.explode + 0.25 }, { explode: VIEWS[$('.views :checked').value].explode, duration: 1, ease: 'expo.out', overwrite: 'auto' });
  }
  shownSize = next;
  update();
}
form.addEventListener('change', (e) => { if (e.target.name === 'size') resize(); });
$('[data-less]').addEventListener('click', () => { qty--; update(); });
$('[data-more]').addEventListener('click', () => { qty++; update(); });
form.addEventListener('submit', (e) => { e.preventDefault(); addToBag(form.elements.size.value, qty); });
resize();

swatches($('#catch-paint'), (p) => {
  viewer.style.setProperty('--paint', p.hex);
  form.style.setProperty('--paint', p.hex);
  if (!stage) return;
  const c = stage.color.clone().set(p.hex);
  gsap.to(stage.color, { r: c.r, g: c.g, b: c.b, duration: reduced ? 0 : 0.7, overwrite: true });
});

/* ---------- Wear: 0 to 30 shifts ---------- */

const wear = $('#wear');
function showWear() {
  const n = +wear.value, t = n / 30;
  wear.style.setProperty('--fill', `${t * 100}%`);
  wear.setAttribute('aria-valuetext', `${n} shifts`);
  $('[data-shifts]').textContent = `${n} ${n === 1 ? 'shift' : 'shifts'}`;
  $('[data-held]').textContent = `${(t * 4.2).toFixed(1)} lb`;
  $('[data-drop]').textContent = `${(0.08 + 0.42 * t ** 2.2).toFixed(2)} in. w.g.`;
  $('[data-status]').textContent = t >= 1 ? 'Change it now' : t > 0.8 ? 'Order the next case' : 'Good to spray';
  tween({ load: t }, 0.5);
}
wear.addEventListener('input', showWear);
showWear();
reveals();
