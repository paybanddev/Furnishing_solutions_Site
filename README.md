# Furnishing Solutions website

One switch runs the site: **Buy** is night with glowing outlined furniture, **Rent** is daylight with solid furniture.

    npm install
    npm run dev       # work on it
    npm run build     # static site in dist/
    npm run preview

Needs Node 22.23.4 or newer.

- `src/data/content.js`: all English and Arabic copy, contact details, partner names
- `src/styles/site.css`: colours (top of file) and the `.glow` outline
- `src/scripts/models.js`: the 3D furniture, built in code
- `src/scripts/stage.js`: podium, ring sweep, neon lines
- `src/scripts/scenes.js`: hero, furniture and planner set-ups
- Live at https://furnishing-solutions.vercel.app; every push to `main` redeploys it. After adding a custom domain in Vercel, redeploy so the site URLs follow it
