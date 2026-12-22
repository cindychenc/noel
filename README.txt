JINGLE BITES
A cookie rhythm game. Live at https://noel.boringcase.com

DEPLOY
GitHub Pages serves the main branch of this repository, so merging to main
publishes the site. There is no build step. CNAME and .nojekyll must stay.

LOCAL PREVIEW
From this folder run:
  python3 -m http.server 8000
Then open http://localhost:8000/. The game uses JavaScript modules, so opening
index.html directly from disk does not work.

FILES
index.html     Page markup.
style.css      Layout for each stage of the game, and the CSS animations.
               When you change it, raise the ?v= number in index.html so that
               returning visitors get the new version.
js/main.js     Game flow: gift, packing, countdown, scoring, finale.
js/song.js     The three songs (one per level) and the timing rules.
js/tin.js      The cookies: positions, bounces, falling notes.
js/audio.js    All sounds, synthesised in the browser.
js/effects.js  Crumbs, sparkles, burst and snow, drawn on one canvas.
assets/        Artwork and the Jingle Ink font.

ARTWORK
The grain, soft edges and shadows are baked into the images, because phones
struggle to redraw them live. cookies.webp and ribbon-bow.webp are sprite
sheets: their coordinates are in js/tin.js and style.css. The full-size
originals are in this repository's first commit.
