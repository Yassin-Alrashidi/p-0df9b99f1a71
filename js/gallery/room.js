/* The room: floor, walls, ceiling, mouldings, frames, light.
   Built once at boot. Nothing here animates — the camera does the moving. */

import * as THREE from 'three';
import { ROOM, HERO, SIDE, SIDE_Z } from './layout.js';
import { CHAPTERS } from './config.js';
import { WORKS } from './config.js';
import {
  wallTexture, floorTexture, placeholderTexture, ringTexture,
  beamTexture, slotTexture, haloTex, sheenTexture, numeralTexture, repaintWall,
} from './textures.js';

const BLACK = 0x080506;
const CRIMSON = 0x910814;
const ACCENT = 0xe11827;

function matte(color, extra = {}) {
  return new THREE.MeshBasicMaterial({ color, ...extra });
}

export function buildRoom(scene, quality) {
  const { width: W, height: H, depth: D, zFront, zBack } = ROOM;
  const midZ = (zFront + zBack) / 2;

  /* ---- where every frame hangs ---------------------------------------- */
  const slots = [];
  for (const work of WORKS) {
    if (work.slot === 'hero') {
      slots.push({
        work, w: HERO.width, h: HERO.height, y: HERO.y,
        pos: new THREE.Vector3(0, HERO.y, zBack + 0.02),
        rotY: 0, wall: 'back', z: zBack,
      });
    } else {
      const z = SIDE_Z[work.index] ?? 0;
      const left = work.slot === 'left';
      slots.push({
        work, w: SIDE.width, h: SIDE.height, y: SIDE.y,
        pos: new THREE.Vector3((left ? -1 : 1) * (W / 2 - 0.02), SIDE.y, z),
        rotY: left ? Math.PI / 2 : -Math.PI / 2,
        wall: left ? 'left' : 'right', z,
      });
    }
  }

  /* ---- baked light: the walls ------------------------------------------ */
  const uForSide = (z) => (D / 2 - z) / D;          // left wall: entrance 0, far 1
  const uForSideR = (z) => (z + D / 2) / D;         // right wall: mirrored

  const sidePoolsL = [], sidePoolsR = [];
  for (const s of slots) {
    if (s.wall === 'back') continue;
    const pool = {
      u: s.wall === 'left' ? uForSide(s.z) : uForSideR(s.z),
      v: 1 - s.y / H,
      rx: (s.w * 0.95) / D,
      ry: (s.h * 1.0) / H,
      strength: 1.0,
    };
    (s.wall === 'left' ? sidePoolsL : sidePoolsR).push(pool);
  }

  const wallL = new THREE.Mesh(
    new THREE.PlaneGeometry(D, H),
    new THREE.MeshBasicMaterial({ map: wallTexture({ pools: sidePoolsL, tint: '#0c0809' }) }),
  );
  wallL.rotation.y = Math.PI / 2;
  wallL.position.set(-W / 2, H / 2, midZ);
  scene.add(wallL);

  const wallR = new THREE.Mesh(
    new THREE.PlaneGeometry(D, H),
    new THREE.MeshBasicMaterial({ map: wallTexture({ pools: sidePoolsR, tint: '#0c0809' }) }),
  );
  wallR.rotation.y = -Math.PI / 2;
  wallR.position.set(W / 2, H / 2, midZ);
  scene.add(wallR);

  const backPool = {
    u: 0.5, v: 1 - HERO.y / H,
    rx: (HERO.width * 0.92) / W, ry: (HERO.height * 1.0) / H,
    strength: 0.75, rgb: [255, 168, 142],
  };
  // the end wall carries the mark: the frame hangs in front of it, and the
  // owl reads in the surface either side of the frame
  // a pair, one either side of the frame on the same centre line: the wall is
  // symmetrical about the hero, so the mark is too. Same asset, same scale,
  // same tone and same bake for both - they are one decision, not two.
  /* Two sizes, because the two screens need different walls. On a wide screen
     the pair is large and sits far out. On a phone the view is narrow: at that
     size the pair would be sliced by the screen edges, so the marks come in
     closer and smaller, which is the only way both read as whole owls beside
     the frame without shrinking the film to a postage stamp. */
  const MARK_WIDE = { meters: 2.6, offset: 3.5 };   // metres, from the centre line
  const MARK_NARROW = { meters: 1.15, offset: 2.05 };
  const markBase = {
    image: null, v: 0.50,
    pxPerM: { x: 2048 / W, y: 512 / H },
    tone: '#3d2822', deep: '#100a08', edge: '#5a3a2d',
  };
  const marks = [
    { ...markBase, meters: MARK_WIDE.meters, u: 0.5 - MARK_WIDE.offset / W },
    { ...markBase, meters: MARK_WIDE.meters, u: 0.5 + MARK_WIDE.offset / W },
  ];
  const wallBOpts = { pools: [backPool], tint: '#0c0809', marks };
  const wallBTex = wallTexture(wallBOpts);
  const markImg = new Image();
  let marksNarrow = null;
  const applyMarks = () => {
    const narrow = window.innerWidth / window.innerHeight < 0.85;
    if (marksNarrow === narrow) return;
    marksNarrow = narrow;
    const cfg = narrow ? MARK_NARROW : MARK_WIDE;
    marks.forEach((m, i) => {
      m.meters = cfg.meters;
      m.u = i === 0 ? 0.5 - cfg.offset / W : 0.5 + cfg.offset / W;
    });
    if (marks[0].image) repaintWall(wallBTex, wallBOpts);
  };
  markImg.onload = () => {
    for (const m of marks) m.image = markImg;
    applyMarks();
  };
  markImg.src = 'assets/owl-head.webp';

  const wallB = new THREE.Mesh(
    new THREE.PlaneGeometry(W, H),
    new THREE.MeshBasicMaterial({ map: wallBTex }),
  );
  wallB.position.set(0, H / 2, zBack);
  scene.add(wallB);

  const wallF = new THREE.Mesh(new THREE.PlaneGeometry(W, H), matte(0x060405));
  wallF.rotation.y = Math.PI;
  wallF.position.set(0, H / 2, zFront);
  scene.add(wallF);

  /* ---- floor ------------------------------------------------------------ */
  const smears = [];
  for (const s of slots) {
    if (s.wall === 'back') {
      smears.push({ u: 0.5, v: (D / 2 - (zBack + 0.9)) / D, rx: (HERO.width * 0.34) / W, ry: 0.018, strength: 2.0 });
    } else {
      const left = s.wall === 'left';
      smears.push({
        u: left ? 0.018 : 0.982,
        v: (D / 2 - s.z) / D,
        rx: 0.022, ry: 0.055, strength: 1.6,
      });
    }
  }
  const floorTex = floorTexture({ smears });
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshBasicMaterial({ map: floorTex }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, midZ);
  scene.add(floor);

  /* ---- ceiling, slot light, mouldings ----------------------------------- */
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, D), matte(0x060405));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, H, midZ);
  scene.add(ceiling);

  const slot = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, D * 0.86),
    new THREE.MeshBasicMaterial({ map: slotTexture(), transparent: true, depthWrite: false }),
  );
  slot.rotation.x = Math.PI / 2;
  slot.position.set(0, H - 0.015, midZ);
  // a phone sees the slot as a bright column crossing the top rail, so it is
  // turned down there: the room still glows, the type stays readable
  const tall = window.innerWidth / window.innerHeight < 0.85;
  slot.material.opacity = tall ? 0.55 : 1;
  scene.add(slot);

  // the slot's glow spilling onto the ceiling
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, D * 0.9),
    new THREE.MeshBasicMaterial({
      map: beamTexture(), transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, opacity: 0.35,
    }),
  );
  glow.rotation.x = Math.PI / 2;
  glow.position.set(0, H - 0.03, midZ);
  scene.add(glow);

  const mouldMat = matte(0x1b1315);
  const corniceH = 0.34, corniceD = 0.26;
  for (const side of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(corniceD, corniceH, D), mouldMat);
    c.position.set(side * (W / 2 - corniceD / 2), H - corniceH / 2, midZ);
    scene.add(c);
    const sk = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, D), mouldMat);
    sk.position.set(side * (W / 2 - 0.09), 0.11, midZ);
    scene.add(sk);
  }
  const cBack = new THREE.Mesh(new THREE.BoxGeometry(W, corniceH, corniceD), mouldMat);
  cBack.position.set(0, H - corniceH / 2, zBack + corniceD / 2);
  scene.add(cBack);
  const skBack = new THREE.Mesh(new THREE.BoxGeometry(W, 0.22, 0.18), mouldMat);
  skBack.position.set(0, 0.11, zBack + 0.09);
  scene.add(skBack);

  // a coffered ceiling: cross ribs and two long ones, so the ceiling reads
  const ribMat = matte(0x0e0a0b);
  for (let z = zBack + 2.4; z < zFront - 1; z += 3.2) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(W - 0.5, 0.16, 0.12), ribMat);
    rib.position.set(0, H - 0.08, z);
    scene.add(rib);
  }
  for (const side of [-1, 1]) {
    const longRib = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, D - 1), ribMat);
    longRib.position.set(side * 3.1, H - 0.08, midZ);
    scene.add(longRib);
  }

  // one bench, empty, in the middle of the room
  const bench = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.62), matte(0x160f11));
  seat.position.y = 0.44;
  const legMat = matte(0x0e0a0b);
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 0.5), legMat);
    leg.position.set(sx * 1.1, 0.22, 0);
    bench.add(leg);
  }
  bench.add(seat);
  bench.position.set(0, 0, -1.5);
  // on a tall viewport the bench lands right behind the headline: the phone
  // gets clean floor instead of a stray dark block under the type
  if (window.innerWidth / window.innerHeight >= 0.85) scene.add(bench);

  /* ---- the frames -------------------------------------------------------- */
  const beamTex = beamTexture();
  const frames = [];

  for (const s of slots) {
    const group = new THREE.Group();
    group.position.copy(s.pos);
    group.rotation.y = s.rotY;

    const isHero = s.wall === 'back';
    const border = isHero ? 0.17 : 0.11;

    const box = new THREE.Mesh(
      new THREE.BoxGeometry(s.w + border * 2, s.h + border * 2, 0.16),
      matte(0x0c0809),
    );
    box.position.z = 0.08;
    group.add(box);

    const faceTex = placeholderTexture({
      wPx: isHero ? 1400 : 720,
      hPx: Math.round((isHero ? 1400 : 720) * (s.h / s.w)),
      chapter: s.work.chapter,
      title: s.work.title,
      meta: s.work.meta,
    });
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(s.w, s.h),
      new THREE.MeshBasicMaterial({ map: faceTex }),
    );
    face.position.z = 0.165;
    group.add(face);

    // the pool of light on the wall, so the frame sits in it
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(s.w * 2.6, s.h * 2.0),
      new THREE.MeshBasicMaterial({
        map: haloTex({ rgb: isHero ? [255, 186, 150] : [255, 172, 138] }),
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        opacity: isHero ? 1.0 : 0.88,
      }),
    );
    halo.position.z = 0.004;
    group.add(halo);

    // glass in front of the plate: what makes it a lit panel, not paint
    const sheen = new THREE.Mesh(
      new THREE.PlaneGeometry(s.w, s.h),
      new THREE.MeshBasicMaterial({
        map: sheenTexture({ angle: isHero ? -0.3 : -0.42 }),
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      }),
    );
    sheen.position.z = 0.17;
    group.add(sheen);

    // the numeral that names the chapter, under a crimson rail: sized in metres
    // so it stays legible from across the room and still fits under the frame
    const numH = isHero ? 0.92 : 0.62;
    const numW = numH * 1.6;
    const num = new THREE.Mesh(
      new THREE.PlaneGeometry(numW, numH),
      new THREE.MeshBasicMaterial({
        map: numeralTexture({
          chapter: s.work.chapter,
          name: CHAPTERS.find((c) => c.numeral === s.work.chapter)?.title ?? '',
          wPx: isHero ? 768 : 512, hPx: isHero ? 480 : 320,
        }),
        transparent: true, depthWrite: false,
      }),
    );
    num.position.set(0, s.y - s.h / 2 - numH / 2 - 0.12 - s.y, 0.02);
    group.add(num);

    const ring = new THREE.Mesh(
      new THREE.PlaneGeometry(s.w + border * 2, s.h + border * 2),
      new THREE.MeshBasicMaterial({
        map: ringTexture({
          wPx: isHero ? 1024 : 512,
          hPx: Math.round((isHero ? 1024 : 512) * ((s.h + border * 2) / (s.w + border * 2))),
          border: border / (s.w + border * 2),
        }),
        transparent: true, depthWrite: false,
      }),
    );
    ring.position.z = 0.168;
    group.add(ring);

    // the beam of light that finds the frame
    if (quality.beams) {
      const top = s.y + s.h / 2 + border;
      const hgt = H - top;
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(s.w * (isHero ? 0.72 : 0.85), hgt, 20, 1, true),
        new THREE.MeshBasicMaterial({
          map: beamTex, transparent: true, depthWrite: false,
          blending: THREE.AdditiveBlending, opacity: isHero ? 0.30 : 0.22,
          side: THREE.DoubleSide,
        }),
      );
      beam.position.set(0, top + hgt / 2, 0.5);
      group.add(beam);

      // the fixture in the ceiling
      const fix = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.1, 0.34),
        matte(0x100b0c),
      );
      fix.position.set(0, H - s.y - 0.06, 0.5);
      group.add(fix);
    }

    scene.add(group);
    frames.push({
      id: s.work.id, work: s.work, group, face,
      width: s.w, height: s.h, isHero,
      worldPos: s.pos.clone(),
    });
  }

  return { frames, resize: applyMarks, walls: { wallL, wallR, wallB, wallF, floor, ceiling } };
}
