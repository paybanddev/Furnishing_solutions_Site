// One 3D podium. A ring of light sweeps up it to turn solid furniture into outline
// (buy), outline into solid (rent), or one piece into another.
import * as THREE from 'three';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { model, poly } from './models.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FAR = 99;
// buy = navy with glowing outline, rent = daylight with solid furniture
const THEME = { buy: { fill: '#0E2034', base: '#122840', ring: [1, 0.45, 0.2] }, rent: { fill: '#E3EBF3', base: '#F4F8FB', ring: [0.93, 0.35, 0.14] } };
// core line, then soft wider passes that read as neon without a bloom pass
const LAYERS = [[1.9, 1], [4, 0.42], [7, 0.27], [11, 0.17], [16, 0.1], [23, 0.052], [32, 0.024]];

let grain;
const wood = () => { if (grain) return grain;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(40,20,8,${0.04 + ((i * 37) % 17) / 110})`; x.lineWidth = 0.6 + ((i * 13) % 5) / 2; x.beginPath(); const y = (i * 2.9) % 256; x.moveTo(0, y); x.bezierCurveTo(80, y + Math.sin(i) * 7, 170, y - Math.cos(i * 2) * 7, 256, y); x.stroke(); }
  grain = new THREE.CanvasTexture(c); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.colorSpace = THREE.SRGBColorSpace; return grain; };
const MATS = { orange: ['#D65A26', 0.42, 0], black: ['#1C2128', 0.6, 0.1], mesh: ['#30363F', 0.85, 0], chrome: ['#C9CFD6', 0.18, 0.95], walnut: ['#7A5238', 0.5, 0, 1], beech: ['#E2BD91', 0.6, 0, 1], gold: ['#C79A4B', 0.3, 0.85], sand: ['#A68C6C', 0.92, 0], taupe: ['#94836F', 0.9, 0], ivory: ['#ECE6DA', 0.6, 0], navy: ['#152C47', 0.5, 0.1], white: ['#F5F3EF', 0.5, 0], screen: ['#2B4C70', 0.25, 0.2], water: ['#8DBBE0', 0.12, 0.1] };

class Glow { // neon line set; `level` 0..1
  constructor(positions, planes, theme) {
    this.group = new THREE.Group(); this.level = 1; this.theme = theme;
    const g = new LineSegmentsGeometry().setPositions(positions);
    this.mats = LAYERS.map(([w], i) => { const m = new LineMaterial({ linewidth: w, transparent: true, depthWrite: false, clipping: true }); m.clippingPlanes = planes; m.toneMapped = false; const l = new LineSegments2(g, m); l.renderOrder = 3 + i; l.frustumCulled = false; this.group.add(l); return m; });
    this.paint();
  }
  paint() {
    const night = this.theme() === 'buy', [r, g, b] = THEME[this.theme()].ring;
    this.group.visible = this.level > 0.01;
    this.mats.forEach((m, i) => { const a = LAYERS[i][1] * this.level; m.opacity = a;
      if (night) { // "max" blending keeps overlapping segments from beading
        m.blending = THREE.CustomBlending; m.blendEquation = THREE.MaxEquation; m.blendSrc = m.blendDst = THREE.OneFactor; m.depthWrite = false; m.depthFunc = THREE.LessEqualDepth; m.color.setRGB(r * a, g * a, b * a, THREE.SRGBColorSpace);
      } else { m.blending = THREE.NormalBlending; m.depthWrite = true; m.depthFunc = THREE.LessDepth; // each pixel is painted once, so joints don't bead
        m.color.setRGB(r, g, b, THREE.SRGBColorSpace); } });
  }
  to(level, d = 0.45) { if (this.goal === level) return; this.goal = level; gsap.to(this, { level, duration: still ? 0 : d, overwrite: true, onUpdate: () => this.paint() }); }
}

class Piece {
  constructor(id, stage) {
    const m = model(id); this.id = id; this.box = m.box; this.group = new THREE.Group(); this.solid = new THREE.Group(); this.outline = new THREE.Group(); this.group.add(this.solid, this.outline);
    this.clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), FAR);
    const solid = [stage.solidPlane, this.clip], wire = [stage.wirePlane, this.clip];
    for (const s of m.solids) { const [color, roughness, metalness, w] = MATS[s.mat];
      const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness, map: w ? wood() : null, clippingPlanes: solid, clipShadows: true, side: THREE.DoubleSide, shadowSide: THREE.BackSide, transparent: false });
      const mesh = new THREE.Mesh(s.geo, mat); mesh.castShadow = mesh.receiveShadow = true; this.solid.add(mesh);
      if (s.fill) this.outline.add(new THREE.Mesh(s.fill, stage.fillMat(wire))); }
    this.wire = new Glow(m.lines, wire, () => 'buy'); this.wire.level = 0.62; this.wire.paint(); this.hot = new Glow(m.lines, [this.clip], stage.theme); this.hot.level = 0; this.hot.goal = 0; this.hot.paint();
    this.outline.add(this.wire.group); this.group.add(this.hot.group);
    if (m.dims.length) { this.dims = new Glow(m.dims, [this.clip], stage.theme); this.group.add(this.dims.group); }
  }
}

export class Stage {
  constructor(host, opts) {
    this.host = host; this.o = opts; this.mode = document.documentElement.dataset.mode; this.theme = () => this.mode;
    const r = (this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 820 ? 1.75 : 2)); r.localClippingEnabled = true; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping;
    r.domElement.setAttribute('aria-hidden', 'true'); host.prepend(r.domElement);
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(opts.fov ?? 26, 1, 0.1, 60); this.view = { dist: opts.dist ?? 7, ty: opts.ty ?? 0.6 };
    const pm = new THREE.PMREMGenerator(r); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.55; pm.dispose();
    this.sun = new THREE.DirectionalLight('#fff3e6', 2.6); this.sun.position.set(-3, 6, 4); this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.radius = 5; this.sun.shadow.normalBias = 0.03; Object.assign(this.sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); this.scene.add(this.sun);
    this.lamp = new THREE.PointLight('#ff6a2c', 3, 7); this.lamp.position.set(0, 1.3, 2.4); this.scene.add(this.lamp);

    this.solidPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); this.wirePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); this.fills = [];
    this.turn = new THREE.Group(); this.scene.add(this.turn); this.pieces = {}; this.setPlanes(FAR);

    const R = opts.radius ?? 1; this.base = new THREE.Group(); this.scene.add(this.base); this.sizeOf = { r: 1 };
    this.baseMat = new THREE.MeshStandardMaterial({ color: THEME[this.mode].base, roughness: 0.75 });
    for (const [rad, h, y] of [[R, 0.1, -0.05], [R * 1.13, 0.12, -0.16]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, h, 96), this.baseMat); m.position.y = y; m.receiveShadow = true; this.base.add(m); }
    const circle = (rad) => poly(Array.from({ length: 96 }, (_, i) => new THREE.Vector3(Math.cos((i / 96) * Math.PI * 2) * rad, 0, Math.sin((i / 96) * Math.PI * 2) * rad)), true);
    this.foot = new Glow(circle(R * 1.135), [], this.theme); this.foot.group.position.y = -0.12; this.ring = new Glow(circle(R * 1.02), [], this.theme); this.ring.level = 0; this.ring.paint(); this.base.add(this.foot.group, this.ring.group);

    this.spin = opts.spin ?? -0.5; this.drag = 0; this.px = 0; this.py = 0; this.scroll = 0; this.dirty = true; this.crossing = true; // first frame draws both looks so every shader is compiled up front
    this.input(); new ResizeObserver(() => this.size()).observe(host); this.size();
    new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; }, { rootMargin: '60px' }).observe(host);
    gsap.ticker.add((t) => this.frame(t));
  }
  fillMat(planes) { const m = new THREE.MeshBasicMaterial({ color: THEME.buy.fill, clippingPlanes: planes, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2, side: THREE.DoubleSide, toneMapped: false }); this.fills.push(m); return m; }
  get(id) { if (!this.pieces[id]) { const p = (this.pieces[id] = new Piece(id, this)); this.turn.add(p.group); } return this.pieces[id]; }
  // everything below height h is in the current mode, everything above in the other one
  setPlanes(h) { const below = this.mode === 'rent' ? this.solidPlane : this.wirePlane, above = this.mode === 'rent' ? this.wirePlane : this.solidPlane; below.normal.set(0, -1, 0); below.constant = h; above.normal.set(0, 1, 0); above.constant = -h; }
  sweep(top, onH, done) {
    this.tw?.progress(1); const s = { h: -0.02 };
    if (still) { onH(FAR); done?.(); this.dirty = true; return; }
    gsap.killTweensOf(this.ring); this.ring.level = this.ring.goal = 1; this.ring.paint();
    this.tw = gsap.to(s, { h: top, duration: 1.05, ease: 'power2.inOut', onUpdate: () => { onH(s.h); this.ring.group.position.y = s.h;  }, onComplete: () => { this.tw = null; onH(FAR); done?.(); this.ring.to(0, 0.35); } });
  }
  setMode(mode) {
    if (mode === this.mode) return; this.tw?.progress(1); this.mode = mode; const c = THEME[mode];
    gsap.to(this.baseMat.color, { ...new THREE.Color(c.base), duration: still ? 0 : 0.9 }); gsap.to(this.lamp, { intensity: mode === 'buy' ? 3 : 1, duration: 0.6 });
    [this.foot, this.ring, ...Object.values(this.pieces).flatMap((p) => [p.hot, p.dims])].forEach((g) => g?.paint());
    this.crossing = true; this.sweep(this.top ?? 1.6, (h) => this.setPlanes(h), () => { this.crossing = false; }); this.dirty = true;
  }
  show(id, dist, ty, radius) {
    if (this.now === id) return; const next = this.get(id), prev = this.pieces[this.now]; this.tw?.progress(1); this.now = id; this.top = next.box.max.y + 0.15; next.group.visible = true;
    gsap.to(this.sizeOf, { r: radius, duration: still || !prev ? 0 : 0.9, ease: 'power3.inOut', onUpdate: () => { this.base.scale.set(this.sizeOf.r, 1, this.sizeOf.r); } });
    gsap.to(this.view, { dist, ty, duration: still || !prev ? 0 : 0.9, ease: 'power3.inOut', onUpdate: () => { this.dirty = true; } });
    const top = Math.max(this.top, prev ? prev.box.max.y + 0.15 : 0); if (prev) { prev.clip.normal.set(0, 1, 0); prev.hot.to(0); }
    this.sweep(top, (h) => { next.clip.normal.set(0, -1, 0); next.clip.constant = h; if (prev) prev.clip.constant = -h; }, () => { if (prev) { prev.group.visible = false; prev.clip.normal.set(0, -1, 0); prev.clip.constant = FAR; } });
    this.dirty = true;
  }
  heat(id, level = 1) { for (const [k, p] of Object.entries(this.pieces)) p.hot.to(k === id ? level : 0); this.hotId = id; this.dirty = true; }
  input() {
    let down = null; const el = this.host, ray = new THREE.Raycaster(), v = new THREE.Vector2(), hit = new THREE.Vector3(), box = new THREE.Box3();
    this.pick = (e) => { const b = el.getBoundingClientRect(); v.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(v, this.cam); let best, d = 1e9;
      for (const [id, p] of Object.entries(this.pieces)) { if (!p.group.visible) continue; p.group.updateWorldMatrix(true, false); const inv = p.group.matrixWorld.clone().invert(), lr = ray.ray.clone().applyMatrix4(inv); if (lr.intersectBox(box.copy(p.box), hit)) { const q = hit.applyMatrix4(p.group.matrixWorld).distanceTo(ray.ray.origin); if (q < d) { d = q; best = id; } } } return best; };
    el.addEventListener('pointerdown', (e) => { down = e.clientX; if (e.pointerType !== 'mouse') this.o.onPick?.(this.pick(e)); });
    addEventListener('pointerup', () => { down = null; }); addEventListener('pointercancel', () => { down = null; });
    el.addEventListener('pointermove', (e) => { if (down !== null) { this.drag += (e.clientX - down) * 0.008; down = e.clientX; this.dirty = true; } else if (e.pointerType === 'mouse') { const b = el.getBoundingClientRect(); this.px = (e.clientX - b.left) / b.width - 0.5; this.py = (e.clientY - b.top) / b.height - 0.5; this.o.onPick?.(this.pick(e)); } });
    el.addEventListener('pointerleave', () => { this.px = this.py = 0; this.o.onPick?.(null, true); });
  }
  size() { const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.dirty = true; }
  frame(t) {
    if (!this.seen || document.hidden || (still && !this.dirty)) return; this.dirty = false;
    const sway = still ? 0 : Math.sin(t * 0.35) * 0.16, goal = this.spin + this.drag + sway + this.px * 0.35 + this.scroll; this.turn.rotation.y += (goal - this.turn.rotation.y) * (still ? 1 : 0.08);
    const fit = Math.max(1, (this.o.aspect ?? 1.15) / this.cam.aspect), d = this.view.dist * fit, el = (this.o.tilt ?? 0.24) - this.py * 0.1;
    this.cam.position.set(0, this.view.ty + Math.sin(el) * d, Math.cos(el) * d); this.cam.lookAt(0, this.view.ty, 0);
    // outside a sweep only one of solid/outline is on screen, so only draw that one
    for (const p of Object.values(this.pieces)) { p.solid.visible = this.crossing || this.mode === 'rent'; p.outline.visible = this.crossing || this.mode === 'buy'; }
    this.pace(); this.r.render(this.scene, this.cam); this.o.onFrame?.(this); if (!this.ready) { this.ready = true; if (!this.tw) this.crossing = false; this.host.classList.add('ready'); }
  }
  pace() { // slow device: step the resolution down until it is smooth
    const n = performance.now(), dt = n - (this.last ?? n); this.last = n; if (dt > 200 || still) return; this.avg = (this.avg ?? 16) * 0.95 + dt * 0.05; this.count = (this.count ?? 0) + 1;
    if (this.count > 90 && this.avg > 26 && this.r.getPixelRatio() > 0.9) { this.r.setPixelRatio(Math.max(0.9, this.r.getPixelRatio() * 0.75)); this.size(); this.count = 0; }
  }
  project(id) { const p = this.pieces[id], v = new THREE.Vector3((p.box.min.x + p.box.max.x) / 2, p.box.max.y + 0.08, 0).applyMatrix4(p.group.matrixWorld).project(this.cam); return [(v.x * 0.5 + 0.5) * this.host.clientWidth, (-v.y * 0.5 + 0.5) * this.host.clientHeight]; }
}
