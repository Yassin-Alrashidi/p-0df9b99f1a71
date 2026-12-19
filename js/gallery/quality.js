/* Which machine are we on, and what are we allowed to spend?
   Three tiers, plus the ?q= override for testing. */

export function detectQuality(search = window.location.search) {
  const params = new URLSearchParams(search);
  const forced = params.get('q');

  const coarse = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  const mem = navigator.deviceMemory ?? (coarse ? 3 : 8);
  const cores = navigator.hardwareConcurrency ?? 4;
  const dpr = window.devicePixelRatio || 1;
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;

  let tier = 'high';
  if (mem <= 2 || cores <= 2) tier = 'low';
  else if (mem <= 4 || cores <= 4) tier = 'medium';
  else if (coarse && small) tier = 'medium';

  const tiers = {
    high:   { dprCap: Math.min(dpr, 2),   antialias: true,  beams: true,  filmDpr: 1 },
    medium: { dprCap: Math.min(dpr, 1.5), antialias: false, beams: true,  filmDpr: 1 },
    low:    { dprCap: 1,                  antialias: false, beams: false, filmDpr: 0.75 },
  };

  if (forced !== null) {
    // ?q=0 is full quality, as the reference does it; 1..6 step down
    const n = Number(forced);
    if (!Number.isNaN(n)) tier = n === 0 ? 'high' : n <= 2 ? 'high' : n <= 4 ? 'medium' : 'low';
    else if (tiers[forced]) tier = forced;
  }

  return { tier, ...tiers[tier], mem, cores, dpr, coarse };
}

export function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return false;
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return true;
  } catch {
    return false;
  }
}
