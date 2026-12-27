import { Stage } from './stage.js';
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function hero(host, i18n) {
  const tag = host.querySelector('.tag'); let auto = !still, last = 0, n = 0, shown;
  const set = (id) => { s.heat(id); if (id) { tag.textContent = i18n.tags[id === 'desk180' ? 'desk' : id]; } tag.classList.toggle('on', !!id); shown = id; };
  const s = new Stage(host, { radius: 2.05, dist: 9.8, ty: 0.55, spin: -0.32, tilt: 0.26, aspect: 1.12,
    onPick: (id, left) => { if (left) { auto = !still; last = performance.now(); return set(null); } auto = false; if (id !== shown) set(id); },
    onFrame: () => { const now = performance.now(); if (auto && now - last > 2600) { last = now; set(ids[n++ % ids.length]); }
      if (shown) { const [x, y] = s.project(shown), w = tag.offsetWidth, W = host.clientWidth; tag.style.transform = `translate(${Math.min(Math.max(x - w / 2, 8), W - w - 8)}px, ${Math.max(y - 38, 8)}px)`; } } });
  const put = { desk180: [-0.1, -0.75, 0], gl111: [-0.2, -1.52, 0], cabinet: [1.32, -0.75, -0.25], smart: [1.02, 0.72, -0.5], kuvo: [-0.72, 0.95, 0.35] }, ids = ['smart', 'kuvo', 'desk180', 'gl111', 'cabinet'];
  for (const [id, [x, z, ry]] of Object.entries(put)) { const p = s.get(id); p.group.position.set(x, 0, z); p.group.rotation.y = ry; }
  s.top = 1.55; addEventListener('scroll', () => { s.scroll = still ? 0 : (scrollY / innerHeight) * 0.9; }, { passive: true });
  return s;
}
// distance, eye height, podium radius
const VIEW = { gl111: [4.8, 0.64, 0.72], smart: [4.8, 0.62, 0.72], fs: [4.6, 0.6, 0.7], kuvo: [6, 0.36, 1.25], gl508: [6.7, 0.34, 1.45], gl503: [6.4, 0.36, 1.35], devices: [5.8, 0.62, 1.15] };
export function pieces(host) { const s = new Stage(host, { spin: -0.55, tilt: 0.27, aspect: 1 }); s.pick2 = (id) => { s.drag = 0; s.show(id, ...VIEW[id]); s.heat(id, 1); }; return s; }
export function planner(host, i18n) {
  const tag = host.querySelector('.tag');
  const s = new Stage(host, { spin: -0.5, tilt: 0.38, aspect: 1.32, onFrame: () => { if (s.now?.[0] !== 'd') return tag.classList.remove('on'); const [x, y] = s.project(s.now); tag.classList.add('on'); tag.style.transform = `translate(${x - tag.offsetWidth / 2}px, ${y - 62}px)`; } });
  s.pick2 = (id) => { s.drag = 0; const desk = id[0] === 'd'; const n = Number(id.slice(1)); if (desk) tag.textContent = `${n} ${i18n.cm}`;
    if (desk) s.show(id, 6.2, 0.42, 1.3); else s.show(id, 6 + n * 0.62, 0.35, 1.25 + n * 0.17); s.heat(id, 1); clearTimeout(s.cool); s.cool = setTimeout(() => s.heat(id, 0.0), 1800); }; return s; }
