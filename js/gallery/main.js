/* Boot: renderer, room, scroll -> camera, and the honest numbers. */

import * as THREE from 'three';
import { detectQuality, hasWebGL } from './quality.js';
import { buildRoom } from './room.js';
import { createRig } from './camera-rig.js';
import { createOpening } from './opening.js';
import { CAMERA } from './layout.js';

const root = document.documentElement;
const params = new URLSearchParams(location.search);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const stats = {
  tier: null, fps: 0, frameMs: 0, calls: 0, triangles: 0, textures: 0, programs: 0,
};

function boot() {
  const quality = detectQuality();
  stats.tier = quality.tier;
  root.dataset.quality = quality.tier;

  if (!hasWebGL()) {
    fallBack('no-webgl');
    return;
  }

  const canvas = document.getElementById('scene');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas, antialias: quality.antialias, alpha: false,
      powerPreference: 'high-performance', stencil: false, depth: true,
    });
  } catch {
    fallBack('no-context');
    return;
  }

  renderer.setPixelRatio(quality.dprCap);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.setClearColor(0x080506, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x080506);
  scene.fog = new THREE.Fog(0x080506, 20, 68);

  const camera = new THREE.PerspectiveCamera(CAMERA.fov, window.innerWidth / window.innerHeight, 0.1, 90);
  const rig = createRig(camera);
  rig.resize();

  const room = buildRoom(scene, quality);
  window.__gallery = { scene, camera, room, renderer, rig };

  /* ---- the opening: the film is the entry, the room opens out of it ------ */
  const filmEl = document.getElementById('film');
  const filmLayer = document.getElementById('film-layer');
  const filmOn = params.get('film') !== '0';
  let opening = null;
  if (filmOn && filmEl && filmLayer) {
    const hero = room.frames.find((f) => f.isHero);
    if (hero) {
      opening = createOpening({
        video: filmEl, layer: filmLayer, camera, hero, root,
      });
      filmLayer.style.display = 'block';
      const soundBtn = document.getElementById('film-sound');
      if (soundBtn) {
        soundBtn.hidden = false;
        soundBtn.addEventListener('click', () => opening.toggleSound());
      }
    }
  }

  /* ---- scroll ---------------------------------------------------------- */
  const docEl = document.documentElement;
  let target = 0;
  let current = 0;

  function readScroll() {
    const max = docEl.scrollHeight - window.innerHeight;
    target = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
  }

  function jumpTo(p) {
    const max = docEl.scrollHeight - window.innerHeight;
    window.scrollTo(0, Math.max(0, Math.min(1, p)) * max);
    target = current = p;
  }

  readScroll();
  current = target;

  // ?p=0.42 puts the camera at that point, for stills
  const forcedP = params.get('p');
  if (forcedP !== null) {
    const p = Number(forcedP);
    if (!Number.isNaN(p)) { current = target = Math.min(1, Math.max(0, p)); }
  }

  if (reduced) {
    root.classList.add('reduced-motion');
    current = target = 0;
  }

  window.addEventListener('scroll', readScroll, { passive: true });
  window.addEventListener('resize', () => {
    renderer.setPixelRatio(quality.dprCap);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    rig.resize();
    room.resize?.();
    readScroll();
  });

  /* ---- the loop -------------------------------------------------------- */
  const timer = new THREE.Timer();
  timer.connect(document);

  let acc = 0, frames = 0;

  function frame() {
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.1);

    if (!reduced) {
      const k = 1 - Math.exp(-dt * 6.5);
      current += (target - current) * k;
      if (Math.abs(target - current) < 0.0002) current = target;
    }
    // the film drives the entry too: while it plays, the camera opens out of
    // it and keeps tracking in, so the move is never dead under a playing film
    let p = current;
    if (opening && !reduced && forcedP === null) p = Math.max(p, opening.track());
    rig.apply(reduced ? 0 : p);
    if (opening) opening.layout(reduced ? 1 : p);

    const past = current > 0.45;
    if (past !== root.classList.contains('past-intro')) root.classList.toggle('past-intro', past);

    renderer.render(scene, camera);

    // honest numbers, once a second
    acc += dt; frames++;
    if (acc >= 1) {
      stats.fps = Math.round(frames / acc);
      stats.frameMs = +(1000 / (frames / acc)).toFixed(2);
      stats.calls = renderer.info.render.calls;
      stats.triangles = renderer.info.render.triangles;
      stats.textures = renderer.info.memory.textures;
      stats.programs = renderer.info.programs?.length ?? 0;
      window.__galleryStats = { ...stats, progress: +p.toFixed(3), scroll: +current.toFixed(3) };
      const hud = document.getElementById('hud');
      if (hud) {
        hud.textContent = `${stats.fps} fps · ${stats.frameMs} ms · ${stats.calls} calls · ${(stats.triangles / 1000).toFixed(1)}k tris · ${stats.tier}`;
      }
      acc = 0; frames = 0;
    }
  }

  renderer.setAnimationLoop(frame);

  // the DOM overlay fades in once the first frame is drawn
  requestAnimationFrame(() => {
    root.classList.add('scene-ready');
    if (opening) opening.start();
  });

  // a hook for stills and for the measurements
  window.__galleryJump = jumpTo;
  if (forcedP !== null) jumpTo(current);
}

function fallBack(reason) {
  root.classList.add('no-webgl');
  root.dataset.fallback = reason;
  document.getElementById('fallback')?.removeAttribute('hidden');
  document.getElementById('scene')?.setAttribute('hidden', '');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => document.fonts.ready.then(boot));
} else {
  document.fonts.ready.then(boot);
}
