const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, i18n = JSON.parse($('#i18n').textContent), stages = {};
const touch = matchMedia('(hover: none)');
let piece = $('[data-piece][aria-pressed=true]'), plan = $('[data-plan][aria-pressed=true]');

// ---- WhatsApp links always carry the current choice ----
const wa = (text) => `https://wa.me/${i18n.wa}?text=${encodeURIComponent(text)}`;
function links() {
  const verb = `${i18n.msg.hello} ${i18n.msg[root.dataset.mode]}`;
  $$('[data-wa=general]').forEach((a) => { a.href = wa(`${verb} ${i18n.msg.general}.`); });
  $('[data-wa=piece]').href = wa(`${verb}: ${piece.dataset.name}.`); $('[data-wa=piece] bdi').textContent = piece.dataset.name;
  $('[data-wa=plan]').href = wa(`${verb} ${plan.dataset.msg}.`);
}

// ---- buy / rent ----
function mode(m, save = true) {
  root.dataset.mode = m; if (save) try { localStorage.setItem('fs-mode', m); } catch {}
  $$('[data-set]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.set === m)); $('meta[name=theme-color]').content = m === 'buy' ? '#0A1726' : '#E3EBF3';
  Object.values(stages).forEach((s) => s.setMode(m)); links();
}
$$('[data-set]').forEach((b) => b.addEventListener('click', () => { endDemo(); mode(b.dataset.set); }));

// ---- furniture rows: hover, focus, tap, or simply scroll to them ----
function pick(row) { if (row === piece && stages.pieces?.now) return; piece.setAttribute('aria-pressed', 'false'); row.setAttribute('aria-pressed', 'true'); piece = row; stages.pieces?.pick2(row.dataset.piece); links(); }
const rows = $$('[data-piece]'); let hovering = false;
rows.forEach((r) => { r.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hovering = true; pick(r); } }); r.addEventListener('pointerleave', () => { hovering = false; }); r.addEventListener('focus', () => { if (r.matches(':focus-visible')) pick(r); }); r.addEventListener('click', () => pick(r)); });
let queued = false;
addEventListener('scroll', () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; if (!rows[0].isConnected || (hovering && !touch.matches)) return;
  const small = innerWidth <= 820, line = innerHeight * (small ? 0.68 : 0.5), list = rows[0].parentElement.parentElement.getBoundingClientRect(); if (list.top > innerHeight || list.bottom < 0) return;
  let best, d = 1e9; for (const r of rows) { const b = r.getBoundingClientRect(), q = Math.abs((b.top + b.bottom) / 2 - line); if (q < d) { d = q; best = r; } } pick(best); }); }, { passive: true });

// ---- planner ----
$$('[data-plan]').forEach((b) => { const go = () => { if (b === plan) return; plan.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-pressed', 'true'); plan = b; $('[data-note-out]').textContent = b.dataset.note; stages.planner?.pick2(b.dataset.plan); links(); };
  b.addEventListener('click', go); });

// ---- drawers: one open at a time ----
const drawers = $$('.drawer');
const open = (d) => drawers.forEach((x) => { const on = x === d; x.classList.toggle('open', on); $('.front', x).setAttribute('aria-expanded', on); });
drawers.forEach((d) => $('.front', d).addEventListener('click', () => open(d.classList.contains('open') ? null : d)));

// ---- partners: each name lights up as it passes the middle of the ribbon ----
const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('lit', e.isIntersecting)), { root: $('.ribbon'), rootMargin: '0px -49% 0px -49%' }); $$('.partners li').forEach((l) => io.observe(l));

$('.pause').addEventListener('click', (e) => e.currentTarget.setAttribute('aria-pressed', $('.partners').classList.toggle('paused')));

mode(root.dataset.mode, false);

// ---- opening demo: once the 3D is up, the switch flips the office and flips it back, while an arrow points at it from the first moment ----
const sw = $('.switch'), wait = (ms) => new Promise((r) => setTimeout(r, ms)); let demo = 'waiting';
function endDemo() { demo = 'over'; sw.classList.remove('invite'); }
function press(m) { $$(`[data-set=${m}]`).forEach((b) => { b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 650); }); setTimeout(() => demo === 'playing' && mode(m, false), 200); }
async function playDemo() {
  if (window.fsDemoSeen) return endDemo(); window.fsDemoSeen = true; // not again when only the language changes
  const away = () => { if (scrollY > innerHeight * 0.35) { endDemo(); removeEventListener('scroll', away); } }; addEventListener('scroll', away, { passive: true }); away();
  const host = $('[data-stage=hero]'), t0 = performance.now();
  while (document.hidden || (!host.matches('.ready, .flat') && performance.now() - t0 < 5000)) await wait(150);
  await wait(900); if (demo === 'over' || !sw.isConnected) return;
  if (scrollY < innerHeight * 0.4 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const mine = root.dataset.mode, other = mine === 'rent' ? 'buy' : 'rent'; demo = 'playing';
    press(other); await wait(2700); if (demo === 'playing') { press(mine); await wait(1700); }
  }
}
playDemo();

// ---- 3D loads after first paint, each stage only when it is close ----
const start = { hero: (m, h) => m.hero(h, i18n), pieces: (m, h) => { const s = m.pieces(h); s.pick2(piece.dataset.piece); return s; }, planner: (m, h) => { const s = m.planner(h, i18n); s.pick2(plan.dataset.plan); return s; } };
const near = new IntersectionObserver((es) => es.forEach(async (e) => { if (!e.isIntersecting) return; near.unobserve(e.target); const k = e.target.dataset.stage;
  try { const m = await import('./scenes.js'); stages[k] = start[k](m, e.target); stages[k].setMode(root.dataset.mode); } catch (err) { e.target.classList.add('flat'); console.warn('3D unavailable', err); } }), { rootMargin: '500px' });
const boot = () => $$('[data-stage]').forEach((s) => near.observe(s));
'requestIdleCallback' in window ? requestIdleCallback(boot, { timeout: 1200 }) : setTimeout(boot, 200);
