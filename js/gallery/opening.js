/* The opening: the film is the entry, and the room opens out of it.

   The film is one real <video> element, decoded by the browser, and the camera
   is driven from its timeline. The handover is not a fade over a guess: every
   frame the film's rectangle is the hero frame's projected rectangle, taken
   from the live camera, so when the scroll hands over the two are the same
   place on screen and the swap cannot jump. */

import * as THREE from 'three';

const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function createOpening({ video, layer, camera, hero, root, openEnd = 0.14 }) {
  const corner = new THREE.Vector3();
  const local = [
    [-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5],
  ];
  let handedOver = false;
  let started = false;

  /* the rectangle the film must occupy at this scroll position */
  function rects(p) {
    // the hero frame, projected through the camera that is moving right now
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [u, v] of local) {
      corner
        .set(u * hero.width, v * hero.height, 0)
        .applyMatrix4(hero.face.matrixWorld)
        .project(camera);
      const x = (corner.x * 0.5 + 0.5) * window.innerWidth;
      const y = (-corner.y * 0.5 + 0.5) * window.innerHeight;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const frame = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };

    // full bleed at the start: the film covers the viewport without distortion
    const vw = window.innerWidth, vh = window.innerHeight;
    const coverH = Math.max(vh, vw * (16 / 9));
    const coverW = coverH * (9 / 16);
    const cover = { x: (vw - coverW) / 2, y: (vh - coverH) / 2, w: coverW, h: coverH };

    return { cover, frame, t: smooth(0, openEnd, p) };
  }

  function layout(p) {
    if (!video || !layer) return;
    const { cover, frame, t } = rects(p);

    const x = cover.x + (frame.x - cover.x) * t;
    const y = cover.y + (frame.y - cover.y) * t;
    const w = cover.w + (frame.w - cover.w) * t;
    const h = cover.h + (frame.h - cover.h) * t;

    layer.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    layer.style.width = `${w.toFixed(2)}px`;
    layer.style.height = `${h.toFixed(2)}px`;

    // past the handover the film does not leave: it keeps playing inside the
    // frame it landed in, and the work is revealed only when it ends
    const landed = p >= openEnd;
    const ended = video.ended;
    layer.style.opacity = landed && ended ? '0' : '1';
    layer.style.pointerEvents = p > 0.02 ? 'none' : 'auto';

    if (landed && ended && !handedOver) {
      handedOver = true;
      root.classList.add('film-handed-over');
    }
    if (!landed && handedOver) {
      handedOver = false;
      root.classList.remove('film-handed-over');
    }
  }

  /* play it: sound first, and if the browser refuses, play silent and offer a
     quiet way to bring the sound back. Never a dead screen. */
  async function start() {
    if (!video || started) return;
    started = true;
    video.muted = false;
    try {
      await video.play();
      root.classList.add('film-audible');
    } catch {
      video.muted = true;
      try {
        await video.play();
        root.classList.add('film-muted');
      } catch {
        root.classList.add('film-blocked');
      }
    }
  }

  function toggleSound() {
    if (!video) return;
    if (video.muted) {
      video.muted = false;
      root.classList.add('film-audible');
      root.classList.remove('film-muted');
      if (video.paused) video.play().catch(() => {});
    } else {
      video.muted = true;
      root.classList.add('film-muted');
      root.classList.remove('film-audible');
    }
  }

  return { layout, start, toggleSound, get time() { return video ? video.currentTime : 0; } };
}
