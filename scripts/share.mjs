// Packs dist/ into dist-share/: a copy that works from any folder, for sharing as a preview page.
// Relative paths, fonts inlined, and the language link swaps the page in place.
import { mkdirSync, readFileSync, writeFileSync, copyFileSync, readdirSync } from 'node:fs';
mkdirSync('dist-share', { recursive: true });
const files = readdirSync('dist/_astro'), main = files.find((f) => f.startsWith('Site')), scenes = files.find((f) => f.startsWith('scenes'));
writeFileSync('dist-share/main.js', readFileSync(`dist/_astro/${main}`, 'utf8').replace(scenes, 'scenes.js'));
copyFileSync(`dist/_astro/${scenes}`, 'dist-share/scenes.js'); copyFileSync('dist/favicon.svg', 'dist-share/favicon.svg');
const swap = `<script>
document.addEventListener('click', async (e) => {
  const a = e.target.closest('a.lang'); if (!a) return; e.preventDefault();
  const next = new DOMParser().parseFromString(await (await fetch(a.getAttribute('href'))).text(), 'text/html');
  document.querySelectorAll('canvas').forEach((c) => c.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext());
  const r = document.documentElement; r.lang = next.documentElement.lang; r.dir = next.documentElement.dir; document.title = next.title;
  document.body.replaceChildren(...next.body.childNodes); scrollTo({ top: 0, behavior: 'instant' });
  const s = document.createElement('script'); s.type = 'module'; s.src = 'main.js?' + Date.now(); document.body.append(s);
});
</script>`;
const about = '<meta name="claude:search" content="Website preview for Furnishing Solutions, an office furniture company in Cairo that sells and rents. A Buy or Rent switch turns 3D furniture from glowing orange outlines on navy into solid daylight models. Visitors browse chairs and sofas, plan a workstation or desk size, and contact the company. In English and Arabic.">';
for (const [from, to] of [['dist/index.html', 'index.html'], ['dist/ar/index.html', 'ar.html']]) {
  let h = readFileSync(from, 'utf8');
  h = h.replace(/\/_astro\/([^"')]+\.woff2)/g, (_, f) => `data:font/woff2;base64,${readFileSync(`dist/_astro/${f}`).toString('base64')}`)
    .replace(/<link rel="preload"[^>]*>/, '').replace(/<link rel="(canonical|alternate)"[^>]*>/g, '').replace(/<meta property="og:image"[^>]*>/, '').replace(/<script type="application\/ld\+json">.*?<\/script>/s, '')
    .replaceAll(`/_astro/${main}`, 'main.js').replaceAll('/favicon.svg', 'favicon.svg').replace(/href="\/ar\/"/g, 'href="ar.html"').replace(/(class="lang"[^>]*?)href="\/"/, '$1href="index.html"').replace(/href="\/"(?=[^>]*class="lang")/, 'href="index.html"')
    .replace('</title>', `</title>${about}`).replace('</head>', `${swap}</head>`);
  writeFileSync(`dist-share/${to}`, h);
}
