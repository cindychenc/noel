# xmas cookies from Cindy

A Christmas cookie rhythm game for phones and computers. Untie the gift, then tap each cookie as it drops into the tin to play a carol.

**Play it at [noel.boringcase.com](https://noel.boringcase.com)**

## Levels

| Level | Song | What's new |
| --- | --- | --- |
| 1 | We Wish You a Merry Christmas | Light green, with the cat cookie |
| 2 | Joy to the World | Every cookie, quicker runs, dark green, with the dog cookie |
| 3 | Jingle Bell Rock | Glowing pairs to tap together for harmony, red, with the cat and dog cookie |

A missed cookie bounces off to the side. At the end of each level, the cookies you matched count towards your score.

## Run it on your computer

From this folder, run:

```
python3 -m http.server 8000
```

Then open http://localhost:8000/. The game uses JavaScript modules, so opening `index.html` directly from disk does not work.

## Publish changes

GitHub Pages serves the `main` branch, so merging to `main` updates the site. There is no build step. `CNAME` and `.nojekyll` must stay.

When you change `style.css`, raise the `?v=` number in `index.html` so that returning visitors get the new version.

## Files

| File | What it holds |
| --- | --- |
| `index.html` | Page markup |
| `style.css` | Layout for each stage of the game, the backgrounds and the CSS animations |
| `js/main.js` | Game flow: gift, packing, countdown, scoring, finale |
| `js/song.js` | The three songs, one per level, and the timing rules |
| `js/tin.js` | The cookies: positions, bounces, falling notes |
| `js/audio.js` | All sounds, synthesised in the browser |
| `js/effects.js` | Crumbs, sparkles, burst and snow, drawn on one canvas |
| `assets/` | Artwork and the font |

## Artwork

- The grain, soft edges and shadows on the cookies, tin and ribbon are baked into the images, because phones struggle to redraw them live.
- `cookies.webp` and `ribbon-bow.webp` are sprite sheets. Their coordinates are in `js/tin.js` and `style.css`.
- `cookie-dog.webp` and `cookie-cat-dog.webp` take the cat's place in levels 2 and 3. They must keep the same size as each other (566 × 372).
- The backgrounds are not pictures. `style.css` draws them with gradients, a small tiled grain and soft stars, so they stay sharp on any screen.
