// Shared UI: bag drawer, paint swatches, reveals, animated icons, press feedback.
import { SIZES, parseBag, addItem, removeItem, countItems, subtotal } from './bag.js';

const { animate, inView, hover, press, stagger } = window.Motion;
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = [0.22, 1, 0.36, 1];

export const PAINTS = [
  { ral: 'RAL 4010', name: 'Telemagenta', hex: '#cf3476' },
  { ral: 'RAL 5015', name: 'Sky blue', hex: '#1f74bd' },
  { ral: 'RAL 1028', name: 'Melon yellow', hex: '#f5a300' },
  { ral: 'RAL 6018', name: 'Yellow green', hex: '#4fa637' },
  { ral: 'RAL 3020', name: 'Traffic red', hex: '#cc1812' },
];

const money = (n) => `$${n.toLocaleString('en-US')}`;

/* ---------- Paint swatches ---------- */

/** Fills a fieldset with paint radios and calls onPick now and on every change. */
export function swatches(fieldset, onPick) {
  const name = `paint-${fieldset.id}`;
  const row = fieldset.querySelector('.swatches');
  const label = fieldset.querySelector('output');
  row.innerHTML = PAINTS.map((p, i) => `
    <label class="swatch" style="--c:${p.hex}">
      <input type="radio" name="${name}" value="${i}" ${i ? '' : 'checked'}>
      <span class="swatch-dot"></span><span class="sr">${p.name}, ${p.ral}</span>
    </label>`).join('');
  const pick = (i) => {
    label.textContent = `${PAINTS[i].name} · ${PAINTS[i].ral}`;
    onPick(PAINTS[i]);
  };
  row.addEventListener('change', (e) => {
    pick(+e.target.value);
    if (!reduced) animate(e.target.nextElementSibling, { scale: [0.8, 1] }, { type: 'spring', stiffness: 500, damping: 14 });
  });
  // Browsers restore form state on reload, so read it rather than assume the first.
  pick(+row.querySelector(':checked').value);
}

/* ---------- Bag ---------- */

const KEY = 'strata-bag';
const load = () => { try { return parseBag(localStorage.getItem(KEY)); } catch { return []; } };
let bag = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(bag)); } catch { /* storage blocked: the bag lasts until you leave the page */ } };

document.body.insertAdjacentHTML('beforeend', `
  <dialog class="bag" aria-labelledby="bag-title">
    <div class="bag-panel">
      <header><h2 id="bag-title">Your bag</h2><button class="icon-btn" data-bag-close aria-label="Close bag">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>
      <ul class="bag-items"></ul>
      <div class="bag-foot"></div>
    </div>
  </dialog>`);
const dialog = document.querySelector('.bag');
const panel = dialog.querySelector('.bag-panel');

function renderBag() {
  const n = countItems(bag);
  document.querySelectorAll('[data-bag-count]').forEach((el) => { el.textContent = n; el.hidden = !n; });
  document.querySelectorAll('[data-bag-open]').forEach((el) => el.setAttribute('aria-label', `Open bag, ${n} ${n === 1 ? 'case' : 'cases'}`));
  dialog.querySelector('.bag-items').innerHTML = bag.map((i) => `
    <li><img src="assets/strata.webp" alt="" width="96" height="96">
      <div><strong>Strata</strong><span>${SIZES[i.size].label}</span><span>${i.qty} ${i.qty === 1 ? 'case' : 'cases'} of 12</span>
      <button class="link" data-remove="${i.size}">Remove<span class="sr"> ${SIZES[i.size].label}</span></button></div>
      <b>${money(i.qty * SIZES[i.size].price)}</b></li>`).join('');
  dialog.querySelector('.bag-foot').innerHTML = n
    ? `<p class="bag-total"><span>Subtotal</span><b>${money(subtotal(bag))}</b></p>
       <p class="note">Freight is included on every order.</p>
       <button class="btn" data-checkout>Check out</button><p class="note" role="status" data-checkout-note></p>`
    : `<p>Your bag is empty.</p><a class="btn" href="strata.html">Shop Strata</a>`;
}

export function openBag() {
  if (dialog.open) return;
  dialog.showModal();
  if (reduced) return;
  animate(panel, { x: ['100%', '0%'] }, { type: 'spring', stiffness: 320, damping: 36 });
  animate(dialog.querySelectorAll('.bag-items li, .bag-foot'), { opacity: [0, 1], y: [16, 0] }, { delay: stagger(0.05, { startDelay: 0.1 }), duration: 0.4, ease });
}
async function closeBag() {
  if (!reduced) await animate(panel, { x: '100%' }, { duration: 0.22, ease: 'easeIn' });
  dialog.close();
  panel.style.transform = '';
}

export function addToBag(size, qty) {
  bag = addItem(bag, size, qty);
  save(); renderBag(); openBag();
}

dialog.addEventListener('cancel', (e) => { e.preventDefault(); closeBag(); });
dialog.addEventListener('click', (e) => {
  if (e.target === dialog || e.target.closest('[data-bag-close]')) return closeBag();
  const remove = e.target.closest('[data-remove]');
  if (remove) {
    bag = removeItem(bag, remove.dataset.remove);
    save(); renderBag();
    dialog.querySelector('[data-bag-close]').focus();
  }
  if (e.target.closest('[data-checkout]')) dialog.querySelector('[data-checkout-note]').textContent = 'This is a demo store, so checkout stops here.';
});
document.querySelectorAll('[data-bag-open]').forEach((b) => b.addEventListener('click', openBag));
addEventListener('storage', (e) => { if (e.key === KEY) { bag = load(); renderBag(); } });
addEventListener('pageshow', (e) => { if (e.persisted) { bag = load(); renderBag(); } });
renderBag();

/* ---------- Motion ---------- */

if (!reduced) {
  hover('.btn', (el) => { animate(el, { scale: 1.035 }, { type: 'spring', stiffness: 400, damping: 18 }); return () => animate(el, { scale: 1 }, { duration: 0.25 }); });
  press('.btn', (el) => { animate(el, { scale: 0.96 }, { duration: 0.1 }); return () => animate(el, { scale: 1 }, { type: 'spring', stiffness: 500, damping: 15 }); });

  // Change-out icons: each named part slides from its data-from offset to its drawn position.
  document.querySelectorAll('.icon').forEach((icon) => {
    const play = () => icon.querySelectorAll('[data-from]').forEach((part) => {
      const [x, y, rotate] = part.dataset.from.split(',').map(Number);
      animate(part, { x: [x, 0], y: [y, 0], rotate: [rotate, 0], opacity: [0.2, 1] }, { duration: 0.9, delay: 0.15, ease });
    });
    inView(icon, play, { amount: 0.6 });
    hover(icon.closest('li'), play);
  });
}

/** Scroll-in reveals for anything marked data-reveal. Needs GSAP on the page. */
export function reveals() {
  if (reduced) return;
  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);
  gsap.utils.toArray('[data-reveal]').forEach((el) => gsap.from(el, {
    y: 48, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true },
  }));
}
