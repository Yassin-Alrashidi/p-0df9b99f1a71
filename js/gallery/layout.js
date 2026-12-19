/* Shadows gallery — the room.
   Palette and type come from the site tokens in css/gallery.css. */

export const ROOM = {
  width: 12,      // x
  height: 6.4,    // y
  depth: 36,      // z
  zFront: 18,     // wall behind the camera at the start
  zBack: -18,     // wall the hero frame hangs on
};

/* Camera travels this far down the axis. Progress 0 -> 1 maps start -> end. */
export const CAMERA = {
  fov: 42,
  start: { x: 0, y: 1.62, z: 12.0 },
  end:   { x: 0, y: 2.28, z: -9.2 },
  /* A phone is too narrow to hold the frame and the pair of owls at once, and
     the wall mark is the whole point of that wall. On portrait only, the dolly
     stops further back and the lens opens slightly, so both marks stay in the
     frame either side of the hero. The film is smaller in that moment; that is
     the trade, and the desktop path is untouched. */
  portrait: { fov: 40, endZ: -4.0 },
};

/* Frames are described by the work config, but their placement lives here. */
/* The end wall carries a portrait frame: 9:16, the shape of the work and the
   shape of the film, so the opening never crops. */
export const HERO = { width: 2.475, height: 4.4, y: 3.3 };
export const SIDE_Z = [4.0, -1.0, -5.6, -9.6];
export const SIDE = { width: 1.62, height: 2.88, y: 2.98 };
