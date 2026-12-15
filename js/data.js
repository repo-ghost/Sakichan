/*
 * Sakichan · The Marvel Vault — movie data
 * ----------------------------------------
 * HOW FILE NAMES WORK
 *   Each entry's `id` is used as the file name (slug):
 *     movie  →  assets/movies/<id>.mkv
 *     poster →  assets/posters/<id>.png
 *   Example: id "iron-man"  →  assets/movies/iron-man.mkv + assets/posters/iron-man.png
 *
 *   The player is forgiving: it also tries .MKV/.mp4/.webm, the exact title
 *   (e.g. "Iron Man.mkv"), and finally the assets/ root folder itself.
 *   Posters fall back to .PNG/.jpg/.jpeg/.webp. If nothing is found, the site
 *   shows a designed error / fallback card instead of breaking.
 *
 * WANT TO EDIT THE LIST?
 *   Add or reorder objects below. `order` is assigned automatically from position.
 *   `c1` and `c2` are the two accent colours of the typographic fallback poster.
 */
window.SAKICHAN_CONFIG = {
  movieDir: 'assets/movies/',
  posterDir: 'assets/posters/',
  // Extra fallback folder: if a file isn't in the folders above, the player
  // also looks straight in assets/. Set to '' to disable.
  extraDir: 'assets/',
  // Extensions tried, in order, when looking for a movie / poster file.
  movieExts: ['mkv', 'MKV', 'mp4', 'webm'],
  posterExts: ['png', 'PNG', 'jpg', 'jpeg', 'webp'],
  // Three ids shown as the tilted poster stack in the hero (left, centre, right).
  featured: ['loki-s1-and-s2', 'the-avengers', 'spider-man-no-way-home'],
};

window.SAKICHAN_SAGAS = [
  { id: 'legacy', index: '01', title: 'The Pre-MCU Era', short: 'Pre-MCU', range: '2002 — 2014' },
  { id: 'infinity', index: '02', title: 'The Infinity Saga', short: 'Infinity', range: '2008 — 2019' },
  { id: 'multiverse', index: '03', title: 'The Multiverse Saga', short: 'Multiverse', range: '2021 — 2025' },
];

window.SAKICHAN_MOVIES = [
  /* ── The Pre-MCU Era ─────────────────────────────────────────────── */
  { id: 'hulk', title: 'Hulk', year: '2003', type: 'movie', saga: 'legacy', c1: '#5AD66A', c2: '#123A20' },
  { id: 'spider-man', title: 'Spider-Man', year: '2002', type: 'movie', saga: 'legacy', c1: '#F0443E', c2: '#17388F' },
  { id: 'spider-man-2', title: 'Spider-Man 2', year: '2004', type: 'movie', saga: 'legacy', c1: '#FF5A3C', c2: '#14307A' },
  { id: 'spider-man-3', title: 'Spider-Man 3', year: '2007', type: 'movie', saga: 'legacy', c1: '#E23D28', c2: '#14141F' },
  { id: 'the-amazing-spider-man', title: 'The Amazing Spider-Man', year: '2012', type: 'movie', saga: 'legacy', c1: '#3B82F6', c2: '#7A1F2B' },
  { id: 'the-amazing-spider-man-2', title: 'The Amazing Spider-Man 2', year: '2014', type: 'movie', saga: 'legacy', c1: '#FF5E3A', c2: '#101B3B' },

  /* ── The Infinity Saga ───────────────────────────────────────────── */
  { id: 'iron-man', title: 'Iron Man', year: '2008', type: 'movie', saga: 'infinity', c1: '#F5B02F', c2: '#8A1A12' },
  { id: 'the-incredible-hulk', title: 'The Incredible Hulk', year: '2008', type: 'movie', saga: 'infinity', c1: '#7ED957', c2: '#123A20' },
  { id: 'iron-man-2', title: 'Iron Man 2', year: '2010', type: 'movie', saga: 'infinity', c1: '#FF6A2E', c2: '#5A1210' },
  { id: 'thor', title: 'Thor', year: '2011', type: 'movie', saga: 'infinity', c1: '#7FB8FF', c2: '#1F3A7A' },
  { id: 'captain-america-the-first-avenger', title: 'Captain America: The First Avenger', year: '2011', type: 'movie', saga: 'infinity', c1: '#3F6FD8', c2: '#9C2229' },
  { id: 'the-avengers', title: 'The Avengers', year: '2012', type: 'movie', saga: 'infinity', c1: '#E23636', c2: '#1C2B4A' },
  { id: 'iron-man-3', title: 'Iron Man 3', year: '2013', type: 'movie', saga: 'infinity', c1: '#FF4D2E', c2: '#5A1010' },
  { id: 'thor-the-dark-world', title: 'Thor: The Dark World', year: '2013', type: 'movie', saga: 'infinity', c1: '#7C5CFF', c2: '#1A1240' },
  { id: 'captain-america-the-winter-soldier', title: 'Captain America: The Winter Soldier', year: '2014', type: 'movie', saga: 'infinity', c1: '#5C86FF', c2: '#1A2433' },
  { id: 'guardians-of-the-galaxy', title: 'Guardians of the Galaxy', year: '2014', type: 'movie', saga: 'infinity', c1: '#FF7A3D', c2: '#4B1E78' },
  { id: 'avengers-age-of-ultron', title: 'Avengers: Age of Ultron', year: '2015', type: 'movie', saga: 'infinity', c1: '#FF3B3B', c2: '#2F3B45' },
  { id: 'ant-man', title: 'Ant-Man', year: '2015', type: 'movie', saga: 'infinity', c1: '#E5383B', c2: '#3C4B5C' },
  { id: 'captain-america-civil-war', title: 'Captain America: Civil War', year: '2016', type: 'movie', saga: 'infinity', c1: '#3E6BD0', c2: '#7A1F2B' },
  { id: 'doctor-strange', title: 'Doctor Strange', year: '2016', type: 'movie', saga: 'infinity', c1: '#FF8A3D', c2: '#3B1E6E' },
  { id: 'guardians-of-the-galaxy-vol-2', title: 'Guardians of the Galaxy Vol. 2', year: '2017', type: 'movie', saga: 'infinity', c1: '#FFB03A', c2: '#5B2A86' },
  { id: 'spider-man-homecoming', title: 'Spider-Man: Homecoming', year: '2017', type: 'movie', saga: 'infinity', c1: '#F0523A', c2: '#16264A' },
  { id: 'thor-ragnarok', title: 'Thor: Ragnarok', year: '2017', type: 'movie', saga: 'infinity', c1: '#FF5E3A', c2: '#4B2E83' },
  { id: 'black-panther', title: 'Black Panther', year: '2018', type: 'movie', saga: 'infinity', c1: '#8E5BFF', c2: '#12081F' },
  { id: 'avengers-infinity-war', title: 'Avengers: Infinity War', year: '2018', type: 'movie', saga: 'infinity', c1: '#F2B84B', c2: '#33175E' },
  { id: 'ant-man-and-the-wasp', title: 'Ant-Man and the Wasp', year: '2018', type: 'movie', saga: 'infinity', c1: '#EE4266', c2: '#2E4A7D' },
  { id: 'captain-marvel', title: 'Captain Marvel', year: '2019', type: 'movie', saga: 'infinity', c1: '#F5B02F', c2: '#1E3A8A' },
  { id: 'avengers-endgame', title: 'Avengers: Endgame', year: '2019', type: 'movie', saga: 'infinity', c1: '#F2B84B', c2: '#1B1F3B' },
  { id: 'spider-man-far-from-home', title: 'Spider-Man: Far From Home', year: '2019', type: 'movie', saga: 'infinity', c1: '#E63946', c2: '#1C3F7A' },

  /* ── The Multiverse Saga ─────────────────────────────────────────── */
  { id: 'black-widow', title: 'Black Widow', year: '2021', type: 'movie', saga: 'multiverse', c1: '#E5383B', c2: '#1A1A1D' },
  { id: 'shang-chi-and-the-legend-of-the-ten-rings', title: 'Shang-Chi and the Legend of the Ten Rings', year: '2021', type: 'movie', saga: 'multiverse', c1: '#F2B84B', c2: '#8C1D18' },
  { id: 'eternals', title: 'Eternals', year: '2021', type: 'movie', saga: 'multiverse', c1: '#E7C873', c2: '#1C2541' },
  { id: 'spider-man-no-way-home', title: 'Spider-Man: No Way Home', year: '2021', type: 'movie', saga: 'multiverse', c1: '#E63946', c2: '#5B21B6' },
  { id: 'wandavision', title: 'WandaVision', year: '2021', type: 'series', saga: 'multiverse', c1: '#F04A5A', c2: '#6A1B9A' },
  { id: 'doctor-strange-in-the-multiverse-of-madness', title: 'Doctor Strange in the Multiverse of Madness', year: '2022', type: 'movie', saga: 'multiverse', c1: '#FF5A3C', c2: '#5B1E8A' },
  { id: 'thor-love-and-thunder', title: 'Thor: Love and Thunder', year: '2022', type: 'movie', saga: 'multiverse', c1: '#F25F5C', c2: '#26418F' },
  { id: 'black-panther-wakanda-forever', title: 'Black Panther: Wakanda Forever', year: '2022', type: 'movie', saga: 'multiverse', c1: '#7C4DFF', c2: '#0F1A2B' },
  { id: 'ant-man-and-the-wasp-quantumania', title: 'Ant-Man and the Wasp: Quantumania', year: '2023', type: 'movie', saga: 'multiverse', c1: '#FF4D8D', c2: '#2A2F8F' },
  { id: 'guardians-of-the-galaxy-vol-3', title: 'Guardians of the Galaxy Vol. 3', year: '2023', type: 'movie', saga: 'multiverse', c1: '#FF9F43', c2: '#6C2BD9' },
  { id: 'the-marvels', title: 'The Marvels', year: '2023', type: 'movie', saga: 'multiverse', c1: '#F5B02F', c2: '#1E40AF' },
  { id: 'deadpool-and-wolverine', title: 'Deadpool & Wolverine', year: '2024', type: 'movie', saga: 'multiverse', c1: '#E63946', c2: '#F5A623' },
  { id: 'captain-america-brave-new-world', title: 'Captain America: Brave New World', year: '2025', type: 'movie', saga: 'multiverse', c1: '#C62828', c2: '#274C77' },
  { id: 'thunderbolts', title: 'Thunderbolts*', year: '2025', type: 'movie', saga: 'multiverse', c1: '#F5C518', c2: '#16161A' },
  { id: 'the-fantastic-four-first-steps', title: 'The Fantastic Four: First Steps', year: '2025', type: 'movie', saga: 'multiverse', c1: '#4F9DFF', c2: '#14265C' },
  { id: 'loki-s1-and-s2', title: 'Loki S1 & S2', year: '2021–2023', type: 'series', saga: 'multiverse', c1: '#3ECF8E', c2: '#1F2A44' },
  { id: 'moon-knight', title: 'Moon Knight', year: '2022', type: 'series', saga: 'multiverse', c1: '#CBD5E1', c2: '#1E3A8A' },
];
