JINGLE BITES — standalone website

DEPLOY
1. Extract the ZIP archive.
2. Upload index.html, style.css, game.js and all included assets into the same folder on your web host.
3. Open that folder's URL. For example, if you upload into /jingle-bites/, visit https://your-domain.com/jingle-bites/.

This is a static HTML/CSS/JavaScript website. No build step, server-side code, API keys, database, or external account is required. It can be hosted in a subfolder or at the site root. The asset paths are relative. Serve over HTTPS where possible; browsers generally require a real user interaction to unlock audio, which the game's Open your gift / Start buttons handle.

LOCAL PREVIEW
From the extracted directory, if Python 3 is installed, run:
  python3 -m http.server 8000
Then open http://localhost:8000/ in your browser. Using a local server is preferable to opening index.html directly, especially for audio.

FILES
index.html — page markup and ribbon design.
style.css — layout, styling, responsive rules, and animations.
game.js — game logic, scoring, music playback and interactions.
Image, font, and audio files — all referenced local assets.

The website code and referenced assets are unchanged from the current published Jingle Bites version. Unused drafts of the cookie illustrations are excluded. Keep filenames and all referenced assets together when deploying.
