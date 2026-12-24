# Stuart Games website

The official single-page website for Stuart Games, focused on [Water Physics](https://www.roblox.com/games/6128441278/Water-Physics).

This is a static GitHub Pages site. The existing GitHub Action is scheduled at minute 17 of each hour and can also be run manually. It reads the public game listing, votes, and group data into `data/roblox.json`. The title, description, game icon and last game update appear under **From Roblox**. No API key is required.

The page reads the same-origin snapshot on load and checks for changes every ten minutes while visible. The snapshot time is available on hover and to screen readers. Scheduled runs can be delayed, so the player count is hidden once the snapshot is two hours old. A failed data refresh preserves the last valid snapshot, and a failed artwork refresh does not block the statistics.

The slideshow uses the curated images in `assets/screens/player/`, including a square first slide on phones. The refresh script keeps Roblox icons and numbered thumbnails separate so listing changes cannot overwrite those photos or the SG favicon.

Stuart’s original logos are in `assets/logos/`. The versions in `assets/logos/centred/` centre the letters and waves horizontally while preserving their original vertical position. The navbar uses the transparent `seafoamNoBackground.svg` variant for light backgrounds. The favicon in `assets/icons/sg.svg` uses just the Seafoam letters, centred on a dark circle with transparent corners.

To preview locally, serve the repository root with any static file server (for example `python3 -m http.server 8080`) and open `http://localhost:8080`.

To manually refresh data and imagery from the repository root with Node.js 22 or newer, run:

```sh
node scripts/refresh-roblox-data.mjs
```
