# Sakichan · The Marvel Vault

A private, offline-first movie vault for the Marvel films and series — built as a plain static site for **GitHub Pages**. No frameworks, no build step, no backend. It reads straight from the `assets/` folder in this repo, and every missing file gets a designed fallback instead of a broken page.

**46 titles** · 43 films · 3 series · 3 sagas (Pre-MCU Era, Infinity Saga, Multiverse Saga)

---

## Quick start

1. Put each movie in **`assets/movies/`** and its poster in **`assets/posters/`**.
2. Commit and push to `main`.
3. In GitHub: **Settings → Pages → Source: Deploy from a branch → Branch: `main` / `(root)`** → Save.
4. Open `https://<your-username>.github.io/Sakichan/` (the very first publish can take a minute or two).

> **Prefer no folders?** Files dropped straight into `assets/` are found too — the player checks `assets/movies/` first, then `assets/`.

## File naming

Use the **slug** from `js/data.js` as the file name:

| Title kind | Where | Example |
| --- | --- | --- |
| Movie | `assets/movies/iron-man.mkv` | slug + `.mkv` |
| Poster | `assets/posters/iron-man.png` | slug + `.png` |

The full slug list is shown on the site itself under **Setup → “Show all 46 file slugs”** (click any slug to copy it). Example:

```
assets/
├─ movies/
│  ├─ iron-man.mkv
│  ├─ the-avengers.mkv
│  └─ loki-s1-and-s2.mkv
└─ posters/
   ├─ iron-man.png
   ├─ the-avengers.png
   └─ loki-s1-and-s2.png
```

### The player is forgiving

For every title it tries, in order:

1. `assets/movies/<slug>.mkv`, `<slug>.MKV`, `<slug>.mp4`, `<slug>.webm`
2. the same in `assets/` (root fallback)
3. the exact title — so `Iron Man.mkv` also works
4. posters: `assets/posters/<slug>.png` → `.PNG` → `.jpg` → `.jpeg` → `.webp` → `assets/` root → exact title

## What happens when something is missing

| Situation | What the site does |
| --- | --- |
| **No movie file** | The card gets a small “No movie file” badge. Clicking it opens a designed error state: *“This one isn’t in the vault yet”*, the exact expected file path, **Try again**, **Copy path**, and a “What was checked” list of every path tried. |
| **No poster** | A one-of-a-kind typographic poster is generated from the title, year, type and saga colours. The grid never shifts. |
| **Corrupt or unsupported file** | *“This browser can’t decode that file”* with plain-language advice (re-encode to MP4 H.264 + AAC, or open in VLC) and an **Open file directly** link. |
| **Slow / huge file** | A timeout error that explains what happened, with **Try again**. |
| **Added the file later** | Press **Try again** in the player — no refresh or code change needed. |

There is also a **Check my files** button under Setup: it scans what is actually in `assets/` right now and reports how many movie files and posters were found, plus the slugs that are still missing.

## Playback compatibility (important for `.mkv`)

`.mkv` is a container — whether it plays depends on the codecs inside:

| Browser | `.mkv` support |
| --- | --- |
| Chrome / Edge | Yes — H.264 or H.265 video with AAC / Opus audio |
| Firefox 145+ | Yes |
| Safari | No native MKV — drop a same-named `.mp4` next to it and the player will pick it up automatically |
| Any browser | `.mp4` (H.264 + AAC) and `.webm` are universally safe |

- **AC-3 / DTS / TrueHD audio** (common in disc rips) usually does **not** decode in browsers: the picture plays but stays silent. Fix: `ffmpeg -i in.mkv -c:v copy -c:a aac out.mkv`.
- If a film won't play in Safari, this one-liner makes a browser-safe copy: `ffmpeg -i iron-man.mkv -c:v libx264 -crf 20 -c:a aac iron-man.mp4`.
- Internal MKV subtitle tracks are not shown by browsers — use a separate `.vtt` if you need subtitles.

## GitHub Pages limits (heads-up)

- **100 MB per file** is GitHub's hard limit — files above it are rejected on push. Full-length films normally need a 720p H.264 re-encode to fit.
- Keep the whole site under **1 GB** (Pages' recommended size).
- For bigger libraries, upload the movies somewhere that serves files with byte-range support (a release asset, Cloudflare R2, etc.) and change `movieDir` in `js/data.js` to that URL (absolute URLs are supported).

## Customising

Everything lives in **`js/data.js`**:

```js
window.SAKICHAN_CONFIG = {
  movieDir: 'assets/movies/',
  posterDir: 'assets/posters/',
  extraDir: 'assets/',          // last-resort fallback folder ('' disables)
  movieExts: ['mkv', 'MKV', 'mp4', 'webm'],
  posterExts: ['png', 'PNG', 'jpg', 'jpeg', 'webp'],
  featured: ['loki-s1-and-s2', 'the-avengers', 'spider-man-no-way-home'], // hero stack
};
```

- **Add a movie:** append `{ id: 'my-film', title: 'My Film', year: '2026', type: 'movie', saga: 'multiverse', c1: '#ff7a3d', c2: '#5b21b6' }` to `SAKICHAN_MOVIES` (and drop `my-film.mkv` + `my-film.png` in `assets/`). `type` can be `'movie'` or `'series'`.
- **`c1` / `c2`** are the two accent colours of the typographic fallback poster.
- **Change the look:** `css/styles.css` — design tokens are at the top (`--red`, `--amber`, `--saga-*`, fonts, radii).

## Files

```
index.html            page structure (hero, library, setup, <dialog> player)
css/styles.css        all styles — tokens, typographic posters, responsive, reduced-motion
js/data.js            config + sagas + the 46-title list
js/app.js             rendering, search/filter, file probing, player + error states
assets/fonts/         Bebas Neue + Inter (bundled locally, SIL OFL — licenses included)
assets/movies/        ← your .mkv / .mp4 / .webm files go here
assets/posters/       ← your .png posters go here
.nojekyll             tells GitHub Pages to serve files as-is
```

Nothing leaves the browser: search, file checks and playback all happen against your own `assets/` folder.
