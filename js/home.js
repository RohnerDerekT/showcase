import { createStage, LAYERS } from './filter.js';
import { overspray } from './overspray.js';
import { swatches, reveals, reduced, PAINTS } from './ui.js';

const { gsap, ScrollTrigger } = window;
const root = document.documentElement;

/* ---------- Hero and take-apart ---------- */

// Wide screens spread the filter left to right. Tall ones stack it top to bottom, so it always fills the view.
const POSES = {
  wide: {
    hero: { rx: 0.1, ry: -0.92, rz: 0, fitW: 9.5, fitH: 6.6, panX: 0, panY: -0.05 },
    apart: { rx: 0.16, ry: -1.02, rz: 0, fitW: 11.5, fitH: 6.6, panX: 0, panY: 0.09 },
    layer: { fitW: 11.8, fitH: 7.6, panX: 0, panY: 0.12 },
    full: { rx: 0.05, ry: -0.32, rz: 0, fitW: 9, fitH: 7, panX: 0, panY: 0.09 },
  },
  tall: {
    hero: { rx: -0.95, ry: 0, rz: 0.7, fitW: 6.3, fitH: 9.5, panX: 0, panY: -0.02 },
    apart: { rx: -1.05, ry: 0, rz: 0.75, fitW: 6.6, fitH: 12, panX: 0, panY: 0.1 },
    layer: { fitW: 6.7, fitH: 10.5, panX: 0, panY: 0.18 },
    full: { rx: 0.1, ry: -0.35, rz: 0, fitW: 5.2, fitH: 8.6, panX: 0, panY: 0.14 },
  },
};

function pinnedStory() {
  const canvas = document.querySelector('.stage-canvas');
  const stage = createStage(canvas, { mist: innerWidth < 700 ? 5000 : 11000, paint: PAINTS[0].hex });
  root.classList.add('live'); // switches CSS from the still layout to the pinned one
  gsap.registerPlugin(ScrollTrigger);
  const s = stage.state;
  const steps = gsap.utils.toArray('.step');

  gsap.matchMedia().add({ wide: '(min-aspect-ratio: 1/1)', tall: '(max-aspect-ratio: 1/1)' }, (ctx) => {
    const pose = ctx.conditions.wide ? POSES.wide : POSES.tall;
    Object.assign(s, pose.hero, { explode: 0, focus: 0, part: 0, load: 0.27, mist: 1, sway: 1 });

    const tl = gsap.timeline({
      defaults: { ease: 'power2.inOut' },
      scrollTrigger: { trigger: '.stage', start: 'top top', end: 'bottom bottom', scrub: 0.8 },
    });
    tl.to(s, { mist: 0, duration: 0.6, ease: 'none' }, 0)
      .to(s, { ...pose.apart, explode: 1, load: 0, sway: 0.4, duration: 1.4 }, 0.1);
    ['baffle', 'loft', 'pleat', 'grid'].forEach((name, i) => {
      const at = 1.6 + i;
      tl.to(s, { focus: LAYERS[name].apart, part: 0.75, ...pose.layer, duration: 0.6 }, at)
        .fromTo(steps[i], { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' }, at + 0.2)
        .to(steps[i], { opacity: 0, y: -30, duration: 0.2, ease: 'power2.in' }, at + 0.95);
    });
    tl.to(s, { ...pose.full, explode: 0, focus: 0, part: 0, duration: 1 }, 5.6)
      .fromTo(steps[4], { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' }, 6.3)
      .to(s, { load: 1, duration: 1, ease: 'none' }, 6.4)
      .to({}, { duration: 0.5 });
  });

  gsap.from('.hero [data-rise]', { y: 60, opacity: 0, duration: 1.3, ease: 'expo.out', stagger: 0.1, delay: 0.1 });
}

if (!reduced) {
  try { pinnedStory(); } catch (e) { root.classList.remove('live'); console.warn('3D unavailable, showing stills.', e); }
}

/* ---------- Spray demo ---------- */

const caught = document.querySelector('[data-caught]');
const demo = overspray(document.querySelector('.spray-canvas'), {
  onCount: (n, of) => { caught.textContent = of > 200 ? `${((n / of) * 100).toFixed(1)}%` : '0%'; },
});
swatches(document.querySelector('#spray-paint'), (p) => demo.setPaint(p.hex));
document.querySelector('[data-new-filter]').addEventListener('click', () => demo.reset());

/* ---------- Everything below ---------- */

reveals();
if (!reduced) {
  gsap.fromTo('.offer img', { yPercent: 14, rotate: -5 }, { yPercent: -10, rotate: 3, ease: 'none', scrollTrigger: { trigger: '.offer', scrub: true } });
}
