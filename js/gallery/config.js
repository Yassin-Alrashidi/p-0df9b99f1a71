/* One config file: which work hangs where, and which media file backs it.
   The scene reads this and nothing else. To swap the real footage in, point
   `video` at a file and drop `placeholder: true`. Nothing in the scene code
   needs to change.

   Until Yassin sends the work clips every entry is a marked placeholder:
   the frame draws its own label, and no client, project or result is invented. */

export const WORKS = [
  // ---- the far wall -------------------------------------------------------
  {
    id: 'hero',
    slot: 'hero',
    chapter: 'III',
    title: 'THE LAST FRAME',
    meta: 'Placeholder — hero work, 16:9',
    placeholder: true,
    video: null,       // e.g. 'assets/work/hero.mp4'
    poster: null,
  },

  // ---- left wall, entrance to far ----------------------------------------
  { id: 'l1', slot: 'left', index: 0, chapter: 'I',  title: 'WORK 01', meta: 'Placeholder — 9:16 clip', placeholder: true, video: null, poster: null },
  { id: 'l2', slot: 'left', index: 1, chapter: 'I',  title: 'WORK 02', meta: 'Placeholder — 9:16 clip', placeholder: true, video: null, poster: null },
  { id: 'l3', slot: 'left', index: 2, chapter: 'II', title: 'WORK 03', meta: 'Placeholder — 9:16 clip', placeholder: true, video: null, poster: null },
  { id: 'l4', slot: 'left', index: 3, chapter: 'II', title: 'WORK 04', meta: 'Placeholder — 9:16 clip', placeholder: true, video: null, poster: null },

  // ---- right wall, entrance to far ---------------------------------------
  { id: 'r1', slot: 'right', index: 0, chapter: 'I',  title: 'WORK 05', meta: 'Placeholder — 9:16 clip', placeholder: true, video: null, poster: null },
  { id: 'r2', slot: 'right', index: 1, chapter: 'I',  title: 'WORK 06', meta: 'Placeholder — 9:16 clip', placeholder: true, video: null, poster: null },
  { id: 'r3', slot: 'right', index: 2, chapter: 'II', title: 'WORK 07', meta: 'Placeholder — 9:16 clip', placeholder: true, video: null, poster: null },
  { id: 'r4', slot: 'right', index: 3, chapter: 'II', title: 'WORK 08', meta: 'Placeholder — 9:16 clip', placeholder: true, video: null, poster: null },
];

export const CHAPTERS = [
  { numeral: 'I',  title: 'THE QUIET WORK', year: '—', placeholder: true },
  { numeral: 'II', title: 'THE LOUD RESULTS', year: '—', placeholder: true },
  { numeral: 'III', title: 'YOUR MOVE', year: '—', placeholder: true },
];
