// The Strata filter as a Three.js model, plus the stage (camera, light, mist, render loop) both pages use.
import * as THREE from '../vendor/three.min.js';

const DEPTH = 0.8;
// Resting z of each part, and how far it travels when the filter comes apart. +z is the intake face.
export const LAYERS = {
  front: { z: 0.34, apart: 2.7 },
  baffle: { z: 0.21, apart: 1.6 },
  loft: { z: 0.02, apart: 0.5 },
  pleat: { z: -0.17, apart: -0.6 },
  grid: { z: -0.32, apart: -1.65 },
  rear: { z: -0.34, apart: -2.6 },
};

// Seeded so the filter looks the same on every load.
function randomizer(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function frameHalf(w, h, material) {
  const lip = 0.23, wall = 0.05, half = DEPTH / 2;
  const ring = (inset) => {
    const s = new THREE.Shape();
    const x = w / 2, y = h / 2;
    s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
    const o = new THREE.Path();
    o.moveTo(-x + inset, -y + inset); o.lineTo(-x + inset, y - inset); o.lineTo(x - inset, y - inset); o.lineTo(x - inset, -y + inset); o.closePath();
    s.holes.push(o);
    return s;
  };
  const bevel = { bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 };
  const g = new THREE.Group();
  const face = new THREE.Mesh(new THREE.ExtrudeGeometry(ring(lip), { depth: 0.03, ...bevel }), material);
  const side = new THREE.Mesh(new THREE.ExtrudeGeometry(ring(wall), { depth: half - 0.07, ...bevel }), material);
  side.position.z = -(half - 0.07);
  g.add(face, side);
  // Corner rivets
  const rivet = new THREE.CylinderGeometry(0.035, 0.042, 0.03, 20).rotateX(Math.PI / 2);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const r = new THREE.Mesh(rivet, material);
    r.position.set(sx * (w / 2 - lip / 2), sy * (h / 2 - lip / 2), 0.05);
    g.add(r);
  }
  return g;
}

export function createFilter({ width = 4, height = 4 } = {}) {
  const rand = randomizer(20204);
  const group = new THREE.Group();
  const parts = {};
  const tinted = []; // { base, depth, points: [threshold], write(i, color), done() }
  const iw = width - 0.16, ih = height - 0.16;

  const steel = new THREE.MeshStandardMaterial({ color: 0xdde4e8, metalness: 0.68, roughness: 0.42, envMapIntensity: 2.2 });
  const wire = new THREE.MeshStandardMaterial({ color: 0xc2cbd0, metalness: 0.85, roughness: 0.38, envMapIntensity: 1.8 });

  // Paint reaches the middle of the face first, then spreads outward and deeper.
  const threshold = (x, y, depth) => {
    const r = Math.hypot(x / width, y / height) * 1.25;
    const blot = 0.5 + 0.25 * Math.sin(x * 2.3 + 1.1) + 0.25 * Math.sin(y * 2.9 - x * 1.4);
    return depth + r * 0.45 + blot * 0.22 + rand() * 0.16;
  };

  const instanced = (mesh, points, base, depth) => {
    mesh.castShadow = mesh.receiveShadow = true;
    tinted.push({
      base: new THREE.Color(base),
      points: points.map(([x, y]) => threshold(x, y, depth)),
      write: (i, c) => mesh.setColorAt(i, c),
      done: () => { mesh.instanceColor.needsUpdate = true; },
    });
    return mesh;
  };

  parts.front = frameHalf(width, height, steel);
  parts.rear = frameHalf(width, height, steel);
  parts.rear.rotation.y = Math.PI;

  // Baffle: open hexagonal cells
  {
    const R = 0.142, r = 0.128, hex = new THREE.Shape(), hole = new THREE.Path();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      hex[i ? 'lineTo' : 'moveTo'](Math.cos(a) * R, Math.sin(a) * R);
      hole[i ? 'lineTo' : 'moveTo'](Math.cos(-a) * r, Math.sin(-a) * r);
    }
    hex.closePath(); hole.closePath(); hex.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(hex, { depth: 0.2, bevelEnabled: false }).translate(0, 0, -0.1);
    const pts = [], dx = R * Math.sqrt(3), dy = R * 1.5;
    for (let row = 0, y = -ih / 2 + R; y <= ih / 2 - R; y += dy, row++)
      for (let x = -iw / 2 + (row % 2 ? dx / 2 : dx * 0.25); x <= iw / 2 - dx * 0.2; x += dx) pts.push([x, y]);
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.82 }), pts.length);
    const m = new THREE.Matrix4();
    pts.forEach(([x, y], i) => mesh.setMatrixAt(i, m.makeTranslation(x, y, 0)));
    parts.baffle = instanced(mesh, pts, 0xd2b184, 0);
  }

  // Loft: tangled glass fiber
  {
    parts.loft = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.55 });
    const variants = 6, each = Math.round((190 * width * height) / 16);
    for (let v = 0; v < variants; v++) {
      const phase = rand() * 6, loops = 1.1 + rand() * 1.3, rad = 0.2 + rand() * 0.2;
      const curve = new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, i) => {
        const t = i / 11, a = phase + t * loops * Math.PI * 2, k = rad * (0.6 + 0.5 * Math.sin(t * 5 + phase));
        return new THREE.Vector3(Math.cos(a) * k + (t - 0.5) * 0.35, Math.sin(a) * k, (rand() - 0.5) * 0.16);
      }));
      const geo = new THREE.TubeGeometry(curve, 30, 0.0085, 5);
      const mesh = new THREE.InstancedMesh(geo, mat, each);
      const pts = [], o = new THREE.Object3D();
      for (let i = 0; i < each; i++) {
        const x = (rand() - 0.5) * (iw - 1.15), y = (rand() - 0.5) * (ih - 1.15);
        o.position.set(x, y, (rand() - 0.5) * 0.12);
        o.rotation.set((rand() - 0.5) * 0.4, (rand() - 0.5) * 0.4, rand() * 6.28);
        o.scale.setScalar(0.8 + rand() * 0.35);
        o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); pts.push([x, y]);
      }
      parts.loft.add(instanced(mesh, pts, 0xf2f6f7, 0.16));
    }
  }

  // Pleat: folded synthetic media
  {
    const folds = Math.round(width * 4), nx = folds * 8, ny = 26;
    const geo = new THREE.PlaneGeometry(iw, ih, nx, ny), pos = geo.attributes.position, pts = [];
    for (let i = 0; i < pos.count; i++) {
      const u = ((i % (nx + 1)) / nx) * folds, tri = Math.abs((u % 1) * 2 - 1) * 2 - 1;
      pos.setZ(i, Math.sin((tri * Math.PI) / 2) * 0.13);
      pts.push([pos.getX(i), pos.getY(i)]);
    }
    geo.computeVertexNormals();
    const colors = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
    geo.setAttribute('color', colors);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }));
    mesh.castShadow = mesh.receiveShadow = true;
    parts.pleat = mesh;
    tinted.push({
      base: new THREE.Color(0xdde4e7),
      points: pts.map(([x, y]) => threshold(x, y, 0.42)),
      write: (i, c) => colors.setXYZ(i, c.r, c.g, c.b),
      done: () => { colors.needsUpdate = true; },
    });
  }

  // Grid: welded wire backing
  {
    const nx = Math.round(iw / 0.27), ny = Math.round(ih / 0.27);
    const rod = new THREE.CylinderGeometry(0.013, 0.013, 1, 8);
    const mesh = new THREE.InstancedMesh(rod, wire, nx + ny + 2), o = new THREE.Object3D();
    let k = 0;
    const put = (x, y, rz, len, z) => { o.position.set(x, y, z); o.rotation.z = rz; o.scale.y = len; o.updateMatrix(); mesh.setMatrixAt(k++, o.matrix); };
    for (let i = 0; i <= nx; i++) put(-iw / 2 + (i * iw) / nx, 0, 0, ih, 0.013);
    for (let i = 0; i <= ny; i++) put(0, -ih / 2 + (i * ih) / ny, Math.PI / 2, iw, -0.013);
    mesh.castShadow = true;
    parts.grid = mesh;
  }

  for (const p of Object.values(parts)) group.add(p);
  parts.front.traverse((o) => { o.castShadow = o.receiveShadow = true; });
  parts.rear.traverse((o) => { o.castShadow = o.receiveShadow = true; });

  let last = '';
  const color = new THREE.Color();
  return {
    group,
    // explode 0..1; focus is the z of the layer to clear space around; part is how much space
    pose(explode, focus = 0, part = 0) {
      for (const [name, { z, apart }] of Object.entries(LAYERS)) {
        const gap = Math.max(-1, Math.min(1, (apart - focus) / 0.9)) * part;
        parts[name].position.z = z + apart * explode + gap;
      }
    },
    // load 0..1 is how full of paint the media is
    tint(load, paint) {
      const key = load.toFixed(3) + paint.getHexString();
      if (key === last) return;
      last = key;
      const level = load * 1.45;
      for (const t of tinted) {
        t.points.forEach((th, i) => t.write(i, color.copy(t.base).lerp(paint, load > 0 ? smooth(th - 0.12, th + 0.12, level) * 0.96 : 0)));
        t.done();
      }
    },
    dispose() {
      group.removeFromParent();
      group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); if (o.isInstancedMesh) o.dispose(); });
    },
  };
}

// Paint travels from the gun to the intake face and stops. A few clear specks carry on out of the back.
function createMist(count) {
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, amount: { value: 1 }, paint: { value: new THREE.Color() }, scale: { value: 1 } },
    vertexShader: `
      attribute vec4 seed; uniform float time, amount, scale; varying float alpha; varying float clean;
      void main() {
        clean = step(0.94, seed.w);
        float t = fract(seed.x + time * mix(0.07, 0.16, seed.y));
        float far = 7.5;
        float z = mix(mix(far, 0.45, t), mix(-0.5, -6.5, t), clean);
        float spread = mix(mix(0.5, 1.0, t), 1.0, clean);
        float a = seed.z * 6.2831, r = sqrt(fract(seed.w * 57.31)) * 1.75 * spread;
        vec3 p = vec3(cos(a) * r, sin(a) * r, z);
        float curl = (1.0 - t) * (1.0 - clean);
        p.x += sin(z * 1.1 + time * 0.5 + seed.y * 5.0) * 0.42 * curl;
        p.y += cos(z * 0.9 + time * 0.4 + seed.x * 5.0) * 0.5 * curl;
        alpha = amount * smoothstep(0.0, 0.18, t) * mix(smoothstep(1.0, 0.985, t), smoothstep(1.0, 0.4, t) * 0.5, clean);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float big = pow(fract(seed.y * 91.7), 6.0);
        gl_PointSize = scale * (0.022 + 0.075 * big) / -mv.z;
      }`,
    fragmentShader: `
      uniform vec3 paint; varying float alpha; varying float clean;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.28, d) * alpha * 0.85;
        if (a < 0.01) discard;
        gl_FragColor = vec4(mix(paint, vec3(1.0), clean), a);
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return points;
}

/** Throws when WebGL is unavailable, so callers can keep the still image. */
export function createStage(canvas, { mist: mistCount = 0, size, paint = '#cf3476' } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new THREE.RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 0.62;
  pmrem.dispose();

  const key = new THREE.DirectionalLight(0xffffff, 2.6);
  key.position.set(-3, 7, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 5;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 22 });
  const rim = new THREE.DirectionalLight(0xdfeeff, 1.4);
  rim.position.set(7, 2, -5);
  scene.add(key, rim);

  const camera = new THREE.PerspectiveCamera(17, 1, 0.1, 100);
  const pivot = new THREE.Group();
  scene.add(pivot);
  let filter = createFilter(size);
  pivot.add(filter.group);
  const mist = mistCount ? createMist(mistCount) : null;
  if (mist) pivot.add(mist);

  const color = new THREE.Color(paint);
  // Everything animatable lives here; GSAP tweens it and the loop reads it.
  const state = {
    rx: 0, ry: -0.95, rz: 0, // orientation
    fitW: 9, fitH: 5.6, // world size that must fit in view
    panX: 0, panY: 0, // shifts the model in view, in fractions of the view
    explode: 0, focus: 0, part: 0, load: 0.35, mist: 1, sway: 1,
  };
  const target = new THREE.Vector3();

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (mist) mist.material.uniforms.scale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
  }

  function render(time = 0) {
    pivot.rotation.set(state.rx + Math.sin(time * 0.5) * 0.025 * state.sway, state.ry + Math.sin(time * 0.37) * 0.05 * state.sway, state.rz);
    filter.pose(state.explode, state.focus, state.part);
    filter.tint(state.load, color);
    if (mist) {
      mist.visible = state.mist > 0.01;
      mist.material.uniforms.time.value = time;
      mist.material.uniforms.amount.value = state.mist;
      mist.material.uniforms.paint.value.copy(color);
    }
    const viewH = Math.max(state.fitH, state.fitW / camera.aspect);
    const dist = viewH / (2 * Math.tan((camera.fov * Math.PI) / 360));
    pivot.updateMatrixWorld();
    target.set(0, 0, state.focus * state.explode).applyMatrix4(pivot.matrixWorld);
    target.x -= state.panX * viewH * camera.aspect;
    target.y -= state.panY * viewH;
    camera.position.set(target.x, target.y, target.z + dist);
    camera.lookAt(target);
    renderer.render(scene, camera);
  }

  let visible = false;
  const start = performance.now();
  const loop = () => render((performance.now() - start) / 1000);
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    renderer.setAnimationLoop(visible ? loop : null);
  }).observe(canvas);
  resize();

  return {
    state, render, renderer,
    setPaint(hex) { return color.set(hex); },
    color,
    setSize(next) { filter.dispose(); filter = createFilter(next); pivot.add(filter.group); },
  };
}
