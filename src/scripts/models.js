// Furniture built in code from the shapes in the brand's posts. Units are metres.
// Each part has a solid geometry and the line segments that become its glowing outline.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PI = Math.PI;

class Kit {
  constructor() { this.parts = []; this.lines = []; this.dims = []; this.m = new THREE.Matrix4(); }
  // run fn with everything it adds moved/rotated
  at(x, y, z, ry, fn) {
    const prev = this.m.clone();
    this.m.multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); fn(this); this.m = prev; return this;
  }
  add(geo, mat, segs, local = new THREE.Matrix4(), fill = true) {
    const m = this.m.clone().multiply(local);
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()); g.applyMatrix4(m);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    this.parts.push({ g, mat, fill });
    const v = V(); for (let i = 0; i < segs.length; i += 3) { v.set(segs[i], segs[i + 1], segs[i + 2]).applyMatrix4(m); this.lines.push(v.x, v.y, v.z); }
    return this;
  }
  static edges(geo, a = 30) { return Array.from(new THREE.EdgesGeometry(geo, a).attributes.position.array); }
  static poly(pts, closed) { const o = []; for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; o.push(a.x, a.y, a.z, b.x, b.y, b.z); } return o; }
  static mat(x, y, z, rx = 0, ry = 0, rz = 0) { return new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z); }
  box(w, h, d, x, y, z, mat, o = {}) {
    const r = Math.min(o.r ?? 0.008, w / 2.01, h / 2.01, d / 2.01);
    return this.add(new RoundedBoxGeometry(w, h, d, r > 0.02 ? 4 : 1, r), mat, o.line === false ? [] : Kit.edges(new THREE.BoxGeometry(w, h, d)), Kit.mat(x, y, z, o.rx, o.ry, o.rz));
  }
  cyl(r1, r2, h, x, y, z, mat, o = {}) {
    const g = new THREE.CylinderGeometry(r1, r2, h, o.seg ?? 28);
    return this.add(g, mat, o.line === false ? [] : Kit.edges(g), Kit.mat(x, y, z, o.rx, o.ry, o.rz));
  }
  tube(pts, r, mat, o = {}) {
    const c = new THREE.CatmullRomCurve3(pts, !!o.closed, 'catmullrom', o.tension ?? 0.4), n = o.n ?? 18;
    return this.add(new THREE.TubeGeometry(c, n, r, 8, !!o.closed), mat, Kit.poly(c.getPoints(n)), undefined, false); // thin tubes become a single line, no dark core
  }
  // soft cushion: rounded outline, thick middle, bent round the sitter
  pad(w, h, d, mat, o = {}) {
    const { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, k = 0.2, bend = 0, curl = 0, taper = 0, seams = [], n = 14, flat = 5 } = o;
    const P = (u, v, s) => {
      const sx = u * Math.sqrt(1 - k * v * v) * (1 + taper * v), sy = v * Math.sqrt(1 - k * u * u);
      const e = Math.max(Math.abs(u), Math.abs(v)), t = Math.pow(1 - Math.pow(e, flat), 0.5);
      return V(sx * w / 2, sy * h / 2, s * t * d / 2 + bend * sx * sx + curl * sy * sy);
    };
    const pos = [], uv = [], idx = [];
    // cosine spacing puts more vertices near the rim where the curve is tight
    const c = (i) => -Math.cos((i / n) * PI);
    for (const s of [1, -1]) {
      const base = pos.length / 3;
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const p = P(c(i), c(j), s); pos.push(p.x, p.y, p.z); uv.push(i / n, j / n); }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i, b = a + 1, q = a + n + 1, r = q + 1; s > 0 ? idx.push(a, b, r, a, r, q) : idx.push(a, r, b, a, q, r); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const rim = []; for (const [f, r] of [[(q) => [q, -1]], [(q) => [1, q]], [(q) => [-q, 1]], [(q) => [-1, -q]]]) for (let i = 0; i < 10; i++) rim.push(P(...f(-1 + i / 5), 0));
    let segs = Kit.poly(rim, true);
    for (const u of seams) { const l = []; for (let i = 0; i <= 12; i++) { const p = P(u, -0.94 + (i / 12) * 1.88, 1); p.z += 0.004; l.push(p); } segs = segs.concat(Kit.poly(l)); }
    return this.add(g, mat, segs, Kit.mat(x, y, z, rx, ry, rz));
  }
  // flat outline pulled upward, with a soft edge
  slab(shape, h, y, mat, bevel = 0.05) {
    const lay = new THREE.Matrix4().makeRotationX(-PI / 2).setPosition(0, y, 0);
    const soft = new THREE.ExtrudeGeometry(shape, { depth: h - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 5, curveSegments: 40 }); soft.translate(0, 0, bevel); soft.deleteAttribute('normal'); soft.deleteAttribute('uv');
    const smooth = mergeVertices(soft, 1e-4); smooth.computeVertexNormals(); smooth.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(smooth.attributes.position.count * 2), 2));
    const p = shape.getPoints(40); const ring = (z) => Kit.poly(p.map((q) => V(q.x, q.y, z)), true);
    const seams = h > 0.2 ? Array.from({ length: 10 }, (_, i) => p[Math.floor((i / 10) * p.length)]).flatMap((q) => [q.x, q.y, 0, q.x, q.y, h]) : [];
    return this.add(smooth, mat, [...ring(0.004), ...ring(h), ...seams], lay);
  }
  // width arrows, always lit
  dim(w, y, z) { this.dims.push(...Kit.poly([V(-w / 2, y, z), V(w / 2, y, z)])); for (const s of [-1, 1]) { const e = (s * w) / 2; this.dims.push(e, y - 0.07, z, e, y + 0.07, z, e, y, z, e - s * 0.07, y + 0.04, z, e, y, z, e - s * 0.07, y - 0.04, z); } return this; }
  build() {
    const by = {}; for (const p of this.parts) (by[p.mat] ??= []).push(p);
    const solids = Object.entries(by).map(([mat, gs]) => { const f = gs.filter((p) => p.fill).map((p) => p.g); return { mat, geo: mergeGeometries(gs.map((p) => p.g)), fill: f.length ? mergeGeometries(f) : null }; });
    const box = new THREE.Box3(); for (const s of solids) { s.geo.computeBoundingBox(); box.union(s.geo.boundingBox); }
    return { solids, lines: this.lines, dims: this.dims, box };
  }
}

// ---- shapes ----
const spline = (pts) => new THREE.Shape(new THREE.SplineCurve([...pts, pts[0]].map((p) => new THREE.Vector2(...p))).getPoints(72));
const band = (pts, w) => { // a thick rounded stroke following a curve
  const c = new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p))), n = 30, L = [], R = [], cap = (p, a0) => Array.from({ length: 9 }, (_, i) => new THREE.Vector2(p.x + Math.cos(a0 - (i / 8) * PI) * w / 2, p.y + Math.sin(a0 - (i / 8) * PI) * w / 2));
  for (let i = 0; i <= n; i++) { const p = c.getPoint(i / n), t = c.getTangent(i / n); L.push(new THREE.Vector2(p.x - t.y * w / 2, p.y + t.x * w / 2)); R.push(new THREE.Vector2(p.x + t.y * w / 2, p.y - t.x * w / 2)); }
  const t0 = c.getTangent(0), t1 = c.getTangent(1);
  const end = cap(c.getPoint(1), Math.atan2(t1.x, -t1.y)), start = cap(c.getPoint(0), Math.atan2(-t0.x, t0.y));
  return new THREE.Shape([...L, ...end.slice(1, -1), ...R.reverse(), ...start.slice(1, -1)]);
};

const star = (k, mat, r = 0.33) => {
  for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2 + PI / 2, x = Math.cos(a), z = Math.sin(a);
    k.tube([V(0, 0.13, 0), V(x * r * 0.6, 0.11, z * r * 0.6), V(x * r, 0.075, z * r)], 0.019, mat, { n: 6 });
    k.cyl(0.032, 0.032, 0.045, x * r, 0.033, z * r, 'black', { rz: PI / 2, ry: -a, seg: 14 }); }
  k.cyl(0.03, 0.04, 0.09, 0, 0.14, 0, mat, { line: false }); k.cyl(0.022, 0.022, 0.26, 0, 0.29, 0, mat, { seg: 14 });
};

const M = {
  gl111(k) {
    star(k, 'chrome'); k.box(0.2, 0.05, 0.22, 0, 0.42, 0, 'black');
    k.pad(0.52, 0.5, 0.13, 'black', { y: 0.5, rx: -PI / 2, k: 0.16, curl: -0.01 });
    k.tube([V(0, 0.42, -0.1), V(0, 0.45, -0.3), V(0, 0.75, -0.32), V(0, 1.18, -0.3)], 0.022, 'black');
    k.pad(0.5, 0.58, 0.045, 'mesh', { y: 0.86, z: -0.25, rx: -0.1, k: 0.2, bend: 0.055, curl: 0.03, taper: -0.06, seams: [-0.5, 0, 0.5] });
    k.pad(0.34, 0.15, 0.05, 'black', { y: 0.7, z: -0.2, bend: 0.03, rx: -0.1 });
    k.pad(0.32, 0.17, 0.06, 'black', { y: 1.27, z: -0.27, bend: 0.045, k: 0.24 });
    for (const s of [-1, 1]) { k.tube([V(s * 0.12, 0.42, 0), V(s * 0.31, 0.43, -0.02), V(s * 0.32, 0.55, -0.02), V(s * 0.32, 0.68, -0.01)], 0.017, 'chrome'); k.box(0.09, 0.03, 0.27, s * 0.32, 0.7, 0.02, 'black', { r: 0.014 }); }
  },
  smart(k) {
    star(k, 'chrome', 0.35); k.box(0.22, 0.05, 0.22, 0, 0.42, 0, 'black');
    k.pad(0.56, 0.54, 0.17, 'orange', { y: 0.52, rx: -PI / 2, k: 0.18, seams: [-0.45, 0, 0.45] });
    k.pad(0.58, 0.78, 0.13, 'orange', { y: 0.95, z: -0.25, rx: -0.14, k: 0.24, bend: 0.1, taper: -0.05, seams: [-0.66, -0.4, -0.14, 0.14, 0.4, 0.66], n: 18 });
    for (const s of [-1, 1]) { k.tube([V(s * 0.24, 0.45, 0.14), V(s * 0.36, 0.56, 0.17), V(s * 0.365, 0.7, 0.12), V(s * 0.35, 0.73, -0.12), V(s * 0.28, 0.72, -0.24)], 0.018, 'chrome', { n: 26 }); k.box(0.075, 0.035, 0.28, s * 0.362, 0.735, 0.0, 'orange', { r: 0.016 }); }
  },
  fs(k) {
    for (let i = 0; i < 4; i++) { const a = PI / 4 + (i * PI) / 2; k.tube([V(0, 0.2, 0), V(Math.cos(a) * 0.17, 0.13, Math.sin(a) * 0.17), V(Math.cos(a) * 0.34, 0.012, Math.sin(a) * 0.34)], 0.017, 'black', { n: 8 }); }
    k.cyl(0.028, 0.028, 0.24, 0, 0.31, 0, 'black', { seg: 14 });
    k.pad(0.6, 0.6, 0.15, 'orange', { y: 0.47, z: 0.06, rx: -PI / 2, k: 0.26, bend: 0.07, seams: [0] });
    k.pad(0.62, 0.5, 0.11, 'orange', { y: 0.7, z: -0.22, rx: -0.2, k: 0.2, bend: 0.2, taper: -0.04, seams: [0] });
    k.pad(0.6, 0.42, 0.1, 'orange', { y: 1.08, z: -0.31, rx: -0.1, k: 0.22, bend: 0.24, taper: 0.05, seams: [0] });
  },
  kuvo(k) {
    k.slab(spline([[-1.02, 0.05], [-0.9, 0.42], [-0.45, 0.46], [0.05, 0.38], [0.55, 0.46], [0.98, 0.34], [1.05, -0.08], [0.78, -0.42], [0.2, -0.36], [-0.3, -0.5], [-0.82, -0.42]]), 0.4, 0.03, 'sand', 0.1);
    k.slab(band([[-0.68, 0.32], [-0.2, 0.36], [0.2, 0.3], [0.7, 0.32]], 0.25), 0.44, 0.4, 'sand', 0.09);
  },
  gl508(k) {
    k.slab(band([[-1.05, -0.3], [-0.6, 0.02], [0, 0.12], [0.6, 0.02], [1.05, -0.3]], 0.78), 0.4, 0.04, 'taupe', 0.1);
    k.slab(band([[-1.18, 0.0], [-0.65, 0.36], [0, 0.47], [0.65, 0.36], [1.18, 0.0]], 0.2), 0.42, 0.38, 'taupe', 0.08);
    k.slab(band([[-1.0, -0.28], [-0.58, 0.02], [0, 0.11], [0.58, 0.02], [1.0, -0.28]], 0.6), 0.03, 0.005, 'gold', 0.004);
  },
  gl503(k) {
    k.box(1.9, 0.2, 0.8, 0, 0.23, 0, 'ivory', { r: 0.04 });
    for (const s of [-1, 1]) { k.box(0.85, 0.17, 0.66, s * 0.43, 0.41, 0.06, 'ivory', { r: 0.06 }); k.box(0.17, 0.5, 0.84, s * 0.98, 0.39, 0, 'ivory', { r: 0.06 }); for (const z of [-0.32, 0.32]) k.cyl(0.018, 0.014, 0.13, s * 0.9, 0.065, z, 'gold', { seg: 12 }); }
    k.box(2.1, 0.62, 0.19, 0, 0.46, -0.37, 'ivory', { r: 0.07 });
    for (const x of [-0.62, -0.31, 0, 0.31, 0.62]) k.box(0.3, 0.36, 0.1, x, 0.62, -0.25, 'ivory', { r: 0.045 });
  },
  devices(k) {
    k.at(-0.5, 0, 0, 0.18, () => {
      k.box(1.0, 0.04, 0.5, 0, 0.72, 0, 'walnut'); for (const s of [-1, 1]) k.box(0.04, 0.7, 0.44, s * 0.45, 0.35, 0, 'black');
      k.box(0.84, 0.5, 0.025, 0, 1.13, 0, 'black'); k.box(0.8, 0.455, 0.004, 0, 1.135, 0.014, 'screen'); k.box(0.05, 0.2, 0.03, 0, 0.84, -0.03, 'chrome'); k.box(0.28, 0.012, 0.2, 0, 0.747, 0, 'chrome');
    });
    k.at(0.62, 0, 0, -0.3, () => {
      k.box(0.34, 0.98, 0.34, 0, 0.5, 0, 'ivory', { r: 0.03 }); k.box(0.24, 0.24, 0.02, 0, 0.74, 0.168, 'black'); k.box(0.24, 0.32, 0.01, 0, 0.26, 0.17, 'ivory');
      for (const s of [-1, 1]) k.box(0.035, 0.05, 0.05, s * 0.05, 0.78, 0.195, s < 0 ? 'orange' : 'chrome');
      k.cyl(0.06, 0.06, 0.06, 0, 1.01, 0, 'water', { line: false }); k.cyl(0.135, 0.135, 0.3, 0, 1.2, 0, 'water'); k.cyl(0.1, 0.135, 0.04, 0, 1.37, 0, 'water');
    });
  },
  cabinet(k) { // the F in the logo
    k.box(0.5, 1.24, 0.52, 0, 0.64, 0, 'navy', { r: 0.02 });
    for (let i = 0; i < 3; i++) { const y = 0.24 + i * 0.4; k.box(0.45, 0.37, 0.02, 0, y, 0.265, 'white'); k.box(0.13, 0.045, 0.03, 0, y + 0.03, 0.29, 'navy'); }
  },
};
const desk = (cm) => (k) => {
  const w = cm / 100, d = cm > 150 ? 0.85 : 0.7, y = 0.74;
  k.box(w, 0.06, d, 0, y, 0, 'walnut'); k.box(w - 0.5, 0.42, 0.03, 0, 0.5, d / 2 - 0.12, 'walnut');
  k.box(w - 0.5, 0.02, 0.035, 0, 0.3, d / 2 - 0.12, 'gold', { line: false });
  for (const s of [-1, 1]) { const x = s * (w / 2 - 0.2); k.box(0.34, 0.68, d - 0.12, x, 0.37, 0, 'walnut'); k.box(0.36, 0.05, d - 0.1, x, 0.035, 0, 'black', { line: false }); k.box(0.015, 0.66, 0.012, x - s * 0.1, 0.37, d / 2 - 0.055, 'gold');
    for (let i = 0; i < 3; i++) { k.box(0.3, 0.19, 0.012, x, 0.17 + i * 0.21, -d / 2 + 0.056, 'walnut'); k.box(0.1, 0.02, 0.02, x, 0.2 + i * 0.21, -d / 2 + 0.045, 'gold', { line: false }); } }
  if (cm > 150) k.box(w * 0.42, 0.006, d * 0.5, 0, y + 0.034, -0.06, 'black');
};
const seat = (k) => { star(k, 'black', 0.27); k.pad(0.46, 0.44, 0.1, 'black', { y: 0.46, rx: -PI / 2, n: 8 }); k.pad(0.44, 0.52, 0.05, 'mesh', { y: 0.8, z: -0.21, rx: -0.1, bend: 0.05, n: 8 }); };
const beech = (n) => (k) => {
  const mods = n / 2, W = 1.2, total = mods * W;
  for (let i = 0; i < mods; i++) k.at(-total / 2 + W * (i + 0.5), 0, 0, 0, () => {
    for (const s of [1, -1]) { k.box(W - 0.01, 0.03, 0.66, 0, 0.74, s * 0.345, 'beech');
      k.at(0.05, 0, s * 0.98, s > 0 ? PI : 0, seat);
      k.at(0, 0.755, s * 0.2, s > 0 ? 0 : PI, () => { k.box(0.52, 0.31, 0.02, 0, 0.27, 0, 'black'); k.box(0.49, 0.28, 0.003, 0, 0.27, 0.012, 'screen', { line: false }); k.box(0.03, 0.14, 0.02, 0, 0.07, -0.01, 'black', { line: false }); k.box(0.2, 0.01, 0.13, 0, 0.005, 0, 'black', { line: false }); });
      k.box(0.32, 0.52, 0.42, s * (W / 2 - 0.2), 0.3, s * 0.36, 'beech'); }
    k.box(W - 0.02, 0.34, 0.025, 0, 0.92, 0, 'beech');
  });
  for (let i = 0; i <= mods; i++) { const x = -total / 2 + W * i + (i === 0 ? 0.03 : i === mods ? -0.03 : 0); for (const s of [-1, 1]) k.box(0.04, 0.72, 0.04, x, 0.36, s * 0.64, 'black'); k.box(0.04, 0.04, 1.3, x, 0.7, 0, 'black', { line: false }); }
};
for (const c of [120, 140, 180, 200]) { M['desk' + c] = desk(c); M['d' + c] = (k) => { desk(c)(k); k.dim(c / 100, 0.98, 0); }; }
for (const n of [2, 4, 6, 8]) M['b' + n] = beech(n);

const cache = {};
export const model = (id) => (cache[id] ??= (() => { const k = new Kit(); M[id](k); return k.build(); })());
export const poly = Kit.poly;
