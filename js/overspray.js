// The spray-gun demo: a p5 sketch showing the filter in cross-section. p5 loads only when the section is near.
import { reduced } from './ui.js';

const loadP5 = () => new Promise((resolve, reject) => {
  const s = document.createElement('script');
  s.src = 'vendor/p5.min.js';
  s.onload = () => resolve(window.p5);
  s.onerror = () => reject(new Error('p5 failed to load'));
  document.head.append(s);
});

const MAX = 1400;

export function overspray(host, { onCount }) {
  let paint = '#cf3476', reset = () => {};

  const sketch = (p) => {
    let w, h, x0, depth, media, parts, caught, total, firing = false, lastInput = -1e9;
    const gun = { x: 0, y: 0 };
    const mouse = { x: 0, y: 0 };

    // Where each layer sits, as a fraction of the filter's depth, and the share of paint it stops.
    const layers = [{ at: 0.02, to: 0.22, stop: 0.4 }, { at: 0.26, to: 0.6, stop: 0.75 }, { at: 0.64, to: 0.9, stop: 0.96 }];

    function drawMedia() {
      p.randomSeed(7);
      media.clear();
      media.noFill();
      const X = (f) => x0 + f * depth;
      media.stroke(217, 185, 138, 190); media.strokeWeight(2);
      for (let y = 6; y < h; y += 15) media.line(X(0), y, X(0.22), y);
      media.stroke(225, 236, 240, 95); media.strokeWeight(1);
      for (let i = 0; i < h * 0.55; i++) {
        const cx = p.random(X(0.29), X(0.58)), cy = p.random(h), r = p.random(8, depth * 0.24), a = p.random(p.TWO_PI);
        media.arc(cx, cy, r, r * p.random(0.6, 1.2), a, a + p.random(1.5, 4.5));
      }
      media.stroke(245, 248, 249, 235); media.strokeWeight(2.5); media.strokeJoin(p.ROUND);
      media.beginShape();
      for (let y = -10, k = 0; y < h + 20; y += 13, k++) media.vertex(k % 2 ? X(0.9) : X(0.66), y);
      media.endShape();
      media.noStroke(); media.fill(170, 182, 189);
      for (let y = 10; y < h; y += 26) media.circle(X(0.98), y, 5);
    }

    function layout() {
      w = host.clientWidth; h = host.clientHeight;
      depth = Math.max(86, Math.min(190, w * 0.14));
      x0 = w * (w < 700 ? 0.6 : 0.62);
    }

    reset = () => { parts = []; caught = total = 0; onCount(0, 0); drawMedia(); if (reduced) p.redraw(); };

    p.setup = () => {
      layout();
      p.createCanvas(w, h).attribute('aria-hidden', 'true');
      p.pixelDensity(Math.min(devicePixelRatio, 2));
      media = p.createGraphics(w, h);
      Object.assign(gun, { x: w * 0.14, y: h * 0.5 });
      reset();
      const el = p.canvas;
      const track = (e) => {
        const b = el.getBoundingClientRect();
        mouse.x = Math.min(e.clientX - b.left, x0 - 60); mouse.y = e.clientY - b.top; lastInput = p.millis();
      };
      el.addEventListener('pointermove', track);
      el.addEventListener('pointerdown', (e) => { track(e); firing = true; });
      for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { firing = false; });
      new IntersectionObserver(([e]) => (e.isIntersecting ? p.loop() : p.noLoop())).observe(el);
    };

    let sized = host.clientWidth;
    p.windowResized = () => {
      if (host.clientWidth === sized) return; // mobile browsers fire this when the address bar hides
      sized = host.clientWidth;
      layout(); p.resizeCanvas(w, h); media.resizeCanvas(w, h); reset();
    };

    function emit(n, spread) {
      for (let i = 0; i < n && parts.length < MAX; i++) {
        const a = p.randomGaussian(0, spread), v = p.random(5, 9.5);
        const roll = p.random(), layer = p.random() < 0.006 ? null : layers.find((l) => roll < l.stop) || layers[2];
        parts.push({ x: gun.x + 16, y: gun.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.pow(p.random(), 3) * 3.2 + 1, c: paint, stopAt: layer ? x0 + depth * p.random(layer.at, layer.to) : Infinity });
        total++;
      }
    }

    p.draw = () => {
      const t = p.millis();
      const idle = t - lastInput > 2600;
      if (idle && !reduced) { mouse.x = w * 0.16; mouse.y = h * (0.5 + 0.3 * Math.sin(t * 0.0007)); }
      if (idle && reduced) { mouse.x = w * 0.16; mouse.y = h * 0.5; }
      gun.x += (mouse.x - gun.x) * 0.14; gun.y += (mouse.y - gun.y) * 0.14;
      if (firing) emit(16, 0.17); else if (!reduced) emit(idle ? 5 : 7, 0.13);

      p.clear();
      // Booth airflow: turbulent before the filter, straight after it
      p.noFill(); p.strokeWeight(1);
      for (let y = 24; y < h; y += 34) {
        p.stroke(255, 26);
        p.beginShape();
        for (let x = 0; x <= x0; x += 22) p.vertex(x, y + Math.sin(x * 0.012 + y + (reduced ? 0 : t * 0.0011)) * 9 * (1 - x / x0));
        p.endShape();
        p.line(x0 + depth, y, w, y);
      }
      p.image(media, 0, 0, w, h);

      p.noStroke();
      const stuck = [];
      parts = parts.filter((q) => {
        q.vx += (3.4 - q.vx) * 0.014; q.vy *= 0.975;
        if (q.x > x0) { q.vx *= 0.93; q.vx = Math.max(q.vx, 1.6); q.vy *= 0.9; }
        q.x += q.vx; q.y += q.vy + (q.x < x0 ? Math.sin(q.x * 0.02 + t * 0.002) * 0.25 : 0);
        if (q.x >= q.stopAt) { stuck.push(q); caught++; return false; }
        if (q.x > w + 5 || q.y < -5 || q.y > h + 5) { if (q.y < -5 || q.y > h + 5) total--; return false; }
        p.fill(q.c); p.circle(q.x, q.y, q.r * 2);
        return true;
      });
      media.noStroke();
      for (const q of stuck) { media.fill(q.c); media.circle(q.stopAt, q.y, q.r * 2 + 0.6); }

      // Gun
      p.push(); p.translate(gun.x, gun.y);
      p.fill(236, 240, 242); p.rect(-34, -8, 40, 16, 4); p.rect(6, -5, 8, 10, 2);
      p.quad(-30, 6, -14, 6, -20, 42, -36, 42);
      p.fill(paint); p.rect(-24, -30, 18, 20, 3);
      p.pop();

      if (p.frameCount % 10 === 0) onCount(caught, total - parts.length);
    };
  };

  new IntersectionObserver(async ([e], io) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    try { const P5 = await loadP5(); new P5(sketch, host); host.classList.add('ready'); }
    catch { host.closest('section').classList.add('no-demo'); }
  }, { rootMargin: '600px' }).observe(host);

  return { setPaint(hex) { paint = hex; }, reset: () => reset() };
}
