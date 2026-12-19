/* Every texture in the gallery is drawn here, on a canvas, at build time.
   No image files to download, no external assets to license, and the whole
   look can be retuned by changing a number in this file. */

import * as THREE from 'three';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function toTexture(c, { srgb = true, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

function noise(ctx, w, h, amount = 6, alpha = 0.05) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amount;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  ctx.globalAlpha = alpha;
  ctx.globalAlpha = 1;
}

/* Wall: near-black plaster with a warm pool of light behind every frame and a
   shadow under it. Baked, so it costs nothing at runtime. */
export function wallTexture({ wPx = 2048, hPx = 512, pools = [], tint = '#0a0708', relief = null } = {}) {
  const c = canvas(wPx, hPx);
  paintWall(c, { pools, tint, relief });
  return toTexture(c);
}

/* The end wall carries the mark itself, carved rather than framed: the real
   brand asset, drawn twice with a light offset and a shadow offset so the wall
   reads as relief. Nothing is constructed, the file is the shape. */
function paintRelief(ctx, wPx, hPx, relief, uOverride) {
  const img = relief.image;
  if (!img || !img.width) return;

  // sized in metres, then converted with the wall's own pixel density, so the
  // mark keeps its proportions on a texture that is not square in world space
  const pxPerM = relief.pxPerM || { x: wPx / 36, y: hPx / 6.4 };
  const mH = relief.meters ?? 4;
  const mW = mH * (img.width / img.height);
  const w = mW * pxPerM.x;
  const h = mH * pxPerM.y;
  const x = wPx * (uOverride ?? relief.u ?? 0.5) - w / 2;
  const y = hPx * (relief.v ?? 0.5) - h / 2;

  // The asset is recoloured into the wall's tone but keeps its own light and
  // shade, so the eyes and the beak survive as shapes. The outline comes from
  // the file's alpha: nothing here draws an owl, it only chooses the colours.
  const tw = Math.max(2, Math.round(w));
  const th = Math.max(2, Math.round(h));
  const tmp = canvas(tw, th);
  const tc = tmp.getContext('2d');
  tc.drawImage(img, 0, 0, tw, th);

  const imgData = tc.getImageData(0, 0, tw, th);
  const d = imgData.data;
  const light = relief.tone || '#3a2620';
  const dark = relief.deep || '#120b09';
  const lr = parseInt(light.slice(1, 3), 16), lg = parseInt(light.slice(3, 5), 16), lb = parseInt(light.slice(5, 7), 16);
  const dr = parseInt(dark.slice(1, 3), 16), dg = parseInt(dark.slice(3, 5), 16), db = parseInt(dark.slice(5, 7), 16);

  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 40) { d[i + 3] = 0; continue; }
    const lum = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
    const k = Math.min(1, Math.max(0, (lum - 0.06) / 0.7));
    d[i] = dr + (lr - dr) * k;
    d[i + 1] = dg + (lg - dg) * k;
    d[i + 2] = db + (lb - db) * k;
    d[i + 3] = 255;
  }
  tc.putImageData(imgData, 0, 0);

  const edge = Math.max(1.5, w * 0.0035);

  // the lit edge first, offset toward the light...
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.5;
  const lit = canvas(tw, th);
  const lc = lit.getContext('2d');
  lc.drawImage(tmp, 0, 0);
  lc.globalCompositeOperation = 'source-in';
  lc.fillStyle = relief.edge || '#4c332b';
  lc.fillRect(0, 0, tw, th);
  ctx.drawImage(lit, x - edge, y - edge, w, h);
  ctx.restore();

  // ...then the mark itself, so only a rim of that light survives
  ctx.drawImage(tmp, x, y, w, h);
}

function paintWall(c, { pools = [], tint = '#0a0708', relief = null, marks = null } = {}) {
  const ctx = c.getContext('2d');
  const wPx = c.width, hPx = c.height;

  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, wPx, hPx);

  // the cove light at the top of the wall, falling to black at the floor
  const v = ctx.createLinearGradient(0, 0, 0, hPx);
  v.addColorStop(0, 'rgba(255,214,178,0.10)');
  v.addColorStop(0.16, 'rgba(226,170,140,0.045)');
  v.addColorStop(0.45, 'rgba(0,0,0,0)');
  v.addColorStop(0.78, 'rgba(0,0,0,0.30)');
  v.addColorStop(1, 'rgba(0,0,0,0.70)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, wPx, hPx);

  for (const p of pools) {
    const cx = p.u * wPx, cy = p.v * hPx;
    const rx = p.rx * wPx, ry = p.ry * hPx;

    // shadow the frame casts on the wall
    ctx.save();
    ctx.translate(cx, cy + ry * 0.55);
    ctx.scale(rx * 0.62, ry * 0.5);
    const sh = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    sh.addColorStop(0, 'rgba(0,0,0,0.5)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh;
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // the pool of light itself, warmer at the top where the beam lands
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx, ry);
    const [r0, g0, b0] = p.rgb ?? [255, 206, 164];
    const [r1, g1, b1] = p.rgb ? [Math.round(r0 * 0.8), Math.round(g0 * 0.8), Math.round(b0 * 0.8)] : [226, 150, 120];
    const g = ctx.createRadialGradient(0, -0.15, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(${r0},${g0},${b0},${0.22 * (p.strength ?? 1)})`);
    g.addColorStop(0.35, `rgba(${r1},${g1},${b1},${0.085 * (p.strength ?? 1)})`);
    g.addColorStop(0.7, `rgba(${r1},${g1},${b1},${0.018 * (p.strength ?? 1)})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // the hot spot where the beam meets the wall, just above the frame
    ctx.save();
    ctx.translate(cx, cy - ry * 0.92);
    ctx.scale(rx * 0.55, ry * 0.26);
    const hs = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    hs.addColorStop(0, `rgba(255,236,214,${0.16 * (p.strength ?? 1)})`);
    hs.addColorStop(1, 'rgba(255,236,214,0)');
    ctx.fillStyle = hs;
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  if (marks && marks.length) { for (const m of marks) paintRelief(ctx, wPx, hPx, m); }
  else if (relief) paintRelief(ctx, wPx, hPx, relief);

  noise(ctx, wPx, hPx, 5);
}

export function repaintWall(texture, opts) {
  paintWall(texture.image, opts);
  texture.needsUpdate = true;
}

/* The chapter numeral under each frame, with its crimson rail above it. */
export function numeralTexture({ chapter = 'I', name = '', wPx = 512, hPx = 320 } = {}) {
  const c = canvas(wPx, hPx);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, wPx, hPx);

  // the rail
  ctx.fillStyle = 'rgba(225,24,39,0.80)';
  ctx.fillRect(wPx * 0.5 - wPx * 0.20, hPx * 0.09, wPx * 0.40, Math.max(1, hPx * 0.008));

  // the numeral, read from across the room
  ctx.fillStyle = 'rgba(240,236,236,0.80)';
  ctx.font = `300 ${Math.round(hPx * 0.44)}px Archivo, Helvetica, Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(chapter), wPx * 0.5, hPx * 0.40);

  // and the chapter's name, in the site's mono voice
  if (name) {
    ctx.fillStyle = 'rgba(225,24,39,0.72)';
    ctx.font = `500 ${Math.round(hPx * 0.145)}px "SFMono-Regular", ui-monospace, Menlo, Consolas, monospace`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(wPx * 0.010)}px`;
    ctx.fillText(String(name).toUpperCase(), wPx * 0.5, hPx * 0.72);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  }

  return toTexture(c);
}
function paintFloor(c, { wPx = 1024, hPx = 2048, smears = [] } = {}) {
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#0a0708';
  ctx.fillRect(0, 0, wPx, hPx);

  // the polished stone catches the slot light down the middle of the room
  const sheen = ctx.createLinearGradient(0, 0, wPx, 0);
  sheen.addColorStop(0.00, 'rgba(0,0,0,0.62)');
  sheen.addColorStop(0.34, 'rgba(120,92,80,0.10)');
  sheen.addColorStop(0.50, 'rgba(206,166,140,0.20)');
  sheen.addColorStop(0.66, 'rgba(120,92,80,0.10)');
  sheen.addColorStop(1.00, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, wPx, hPx);

  // the slot itself, mirrored in the floor: one long narrow streak
  const streak = ctx.createLinearGradient(wPx * 0.5 - wPx * 0.05, 0, wPx * 0.5 + wPx * 0.05, 0);
  streak.addColorStop(0, 'rgba(255,236,214,0)');
  streak.addColorStop(0.5, 'rgba(255,236,214,0.07)');
  streak.addColorStop(1, 'rgba(255,236,214,0)');
  ctx.fillStyle = streak;
  ctx.fillRect(wPx * 0.45, 0, wPx * 0.10, hPx);

  // a reflection under every lit frame: a narrow streak running out from the wall
  for (const s of smears) {
    const cx = s.u * wPx, cy = s.v * hPx;
    const rx = s.rx * wPx, ry = s.ry * hPx;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx, ry);
    const g = ctx.createLinearGradient(0, -1, 0, 1);
    g.addColorStop(0, `rgba(255,206,168,${0.34 * (s.strength ?? 1)})`);
    g.addColorStop(0.45, `rgba(206,132,104,${0.13 * (s.strength ?? 1)})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, 1, 1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // the walls sit the floor in shadow
  const edge = ctx.createLinearGradient(0, 0, wPx, 0);
  edge.addColorStop(0, 'rgba(0,0,0,0.55)');
  edge.addColorStop(0.12, 'rgba(0,0,0,0)');
  edge.addColorStop(0.88, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, wPx, hPx);

  noise(ctx, wPx, hPx, 4);
}

export function floorTexture(opts = {}) {
  const c = canvas(opts.wPx ?? 1024, opts.hPx ?? 2048);
  paintFloor(c, { ...opts, wPx: c.width, hPx: c.height });
  return toTexture(c);
}

/* The face inside a frame. With no footage yet this is a marked placeholder:
   a dark plate, the chapter numeral, the word PLACEHOLDER. It must look
   deliberate and must never look like a finished piece of work. */
export function placeholderTexture({ wPx = 900, hPx = 1600, chapter = 'I', title = 'WORK', meta = '' } = {}) {
  const c = canvas(wPx, hPx);
  const ctx = c.getContext('2d');

  // lit from above: the plate is brightest at the top edge
  const plate = ctx.createLinearGradient(0, 0, 0, hPx);
  plate.addColorStop(0, '#191315');
  plate.addColorStop(0.32, '#120d0e');
  plate.addColorStop(1, '#070506');
  ctx.fillStyle = plate;
  ctx.fillRect(0, 0, wPx, hPx);

  const spot = ctx.createRadialGradient(wPx * 0.5, hPx * 0.16, 0, wPx * 0.5, hPx * 0.16, wPx * 0.75);
  spot.addColorStop(0, 'rgba(255,232,208,0.06)');
  spot.addColorStop(1, 'rgba(255,232,208,0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, wPx, hPx);

  // a crimson field rising from the lower left: the stand-in for a frame of film
  const field = ctx.createRadialGradient(wPx * 0.26, hPx * 0.84, 0, wPx * 0.26, hPx * 0.84, wPx * 0.8);
  field.addColorStop(0, 'rgba(145,8,20,0.24)');
  field.addColorStop(0.45, 'rgba(120,10,18,0.07)');
  field.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = field;
  ctx.fillRect(0, 0, wPx, hPx);

  // a low crimson glow, bottom left, so the plate is not dead flat
  const g = ctx.createRadialGradient(wPx * 0.16, hPx * 0.9, 0, wPx * 0.16, hPx * 0.9, wPx * 0.95);
  g.addColorStop(0, 'rgba(145,8,20,0.16)');
  g.addColorStop(0.5, 'rgba(145,8,20,0.04)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, wPx, hPx);

  // hairline the light catches inside the frame edge
  ctx.strokeStyle = 'rgba(225,24,39,0.11)';
  ctx.lineWidth = Math.max(2, wPx * 0.004);
  ctx.strokeRect(wPx * 0.055, hPx * 0.035, wPx * 0.89, hPx * 0.93);

  // chapter numeral, outlined
  ctx.font = `300 ${Math.round(hPx * 0.20)}px Archivo, Helvetica, Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(247,245,245,0.20)';
  ctx.lineWidth = Math.max(2, wPx * 0.003);
  ctx.strokeText(chapter, wPx / 2, hPx * 0.44);

  // label block
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(225,24,39,0.85)';
  ctx.font = `700 ${Math.round(wPx * 0.030)}px Archivo, Helvetica, Arial, sans-serif`;
  ctx.fillText('PLACEHOLDER', wPx * 0.075, hPx * 0.80);

  ctx.fillStyle = 'rgba(247,245,245,0.62)';
  ctx.font = `600 ${Math.round(wPx * 0.042)}px Archivo, Helvetica, Arial, sans-serif`;
  ctx.fillText(title, wPx * 0.075, hPx * 0.845);

  if (meta) {
    ctx.fillStyle = 'rgba(175,170,175,0.55)';
    ctx.font = `400 ${Math.round(wPx * 0.026)}px Archivo, Helvetica, Arial, sans-serif`;
    ctx.fillText(meta, wPx * 0.075, hPx * 0.885);
  }

  noise(ctx, wPx, hPx, 7);
  return toTexture(c);
}

/* Soft vertical gradient, used for the light shafts. */
export function beamTexture() {
  const c = canvas(4, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,222,190,0.55)');
  g.addColorStop(0.35, 'rgba(255,206,170,0.16)');
  g.addColorStop(1, 'rgba(255,190,150,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 128);
  return toTexture(c);
}

/* The long ceiling slot. */
export function slotTexture() {
  const c = canvas(64, 512);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.5, 'rgba(255,246,232,1)');
  g.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 512);
  // the tube is not perfectly even: fade at both ends
  const e = ctx.createLinearGradient(0, 0, 0, 512);
  e.addColorStop(0, 'rgba(6,4,5,1)');
  e.addColorStop(0.18, 'rgba(6,4,5,0)');
  e.addColorStop(0.82, 'rgba(6,4,5,0)');
  e.addColorStop(1, 'rgba(6,4,5,1)');
  ctx.fillStyle = e;
  ctx.fillRect(0, 0, 64, 512);
  return toTexture(c);
}

/* The moulding around a frame: a dark ring with a lit top edge, so the frame
   reads as carved rather than as a CSS border. Transparent in the middle. */
export function ringTexture({ wPx = 512, hPx = 1024, border = 0.07 } = {}) {
  const c = canvas(wPx, hPx);
  const ctx = c.getContext('2d');
  const b = Math.max(3, Math.round(Math.min(wPx, hPx) * border));
  ctx.fillStyle = '#0a0708';
  ctx.fillRect(0, 0, wPx, hPx);
  ctx.clearRect(b, b, wPx - b * 2, hPx - b * 2);
  const top = ctx.createLinearGradient(0, 0, 0, b * 2.2);
  top.addColorStop(0, 'rgba(255,236,214,0.16)');
  top.addColorStop(1, 'rgba(255,236,214,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, wPx, b * 2.2);
  const bot = ctx.createLinearGradient(0, hPx, 0, hPx - b * 2.2);
  bot.addColorStop(0, 'rgba(0,0,0,0.75)');
  bot.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bot;
  ctx.fillRect(0, hPx - b * 2.2, wPx, b * 2.2);
  ctx.strokeStyle = 'rgba(225,24,39,0.30)';
  ctx.lineWidth = Math.max(1.5, b * 0.12);
  ctx.strokeRect(b, b, wPx - b * 2, hPx - b * 2);
  return toTexture(c);
}

/* A soft halo, drawn additively just in front of the wall, so each frame sits
   in its own pool of light instead of being pasted on a black surface. */
export function haloTex({ size = 256, rgb = [255, 176, 140] } = {}) {
  const c = canvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  const [r, gg, b] = rgb;
  g.addColorStop(0, `rgba(${r},${gg},${b},0.30)`);
  g.addColorStop(0.45, `rgba(${r},${gg},${b},0.10)`);
  g.addColorStop(1, `rgba(${r},${gg},${b},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return toTexture(c);
}

/* A pane of glass in front of a frame: one soft vertical falloff and a single
   diagonal streak where the slot light catches it. Additive, so the plate
   underneath still reads. */
export function sheenTexture({ wPx = 512, hPx = 512, angle = -0.35 } = {}) {
  const c = canvas(wPx, hPx);
  const ctx = c.getContext('2d');

  const v = ctx.createLinearGradient(0, 0, 0, hPx);
  v.addColorStop(0, 'rgba(255,226,200,0.045)');
  v.addColorStop(0.18, 'rgba(255,226,200,0.022)');
  v.addColorStop(0.62, 'rgba(255,226,200,0)');
  v.addColorStop(1, 'rgba(255,226,200,0.03)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, wPx, hPx);

  // a sheen that only lives near the frame edge, where glass would catch light
  const edgeMask = ctx.createRadialGradient(wPx * 0.5, hPx * 0.5, Math.min(wPx, hPx) * 0.34,
                                            wPx * 0.5, hPx * 0.5, Math.max(wPx, hPx) * 0.62);
  edgeMask.addColorStop(0, 'rgba(255,238,222,0)');
  edgeMask.addColorStop(1, 'rgba(255,238,222,0.05)');
  ctx.fillStyle = edgeMask;
  ctx.fillRect(0, 0, wPx, hPx);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
