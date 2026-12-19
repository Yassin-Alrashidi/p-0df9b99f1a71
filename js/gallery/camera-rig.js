/* The camera path: one straight dolly down the room's axis, no orbit, no
   roll. Progress 0 is the entrance, 1 is in front of the hero frame. */

import * as THREE from 'three';
import { CAMERA } from './layout.js';

const smoothstep = (t) => t * t * (3 - 2 * t);

export function createRig(camera) {
  const tmp = new THREE.Vector3();

  const narrow = () => camera.aspect < 0.85;

  function apply(p) {
    const t = Math.min(1, Math.max(0, p));
    const endZ = narrow() ? CAMERA.portrait.endZ : CAMERA.end.z;
    // the last third slows down: the approach to the frame is the moment
    const travel = t < 0.72 ? t / 0.72 * 0.82 : 0.82 + (t - 0.72) / 0.28 * 0.18;

    camera.position.set(
      THREE.MathUtils.lerp(CAMERA.start.x, CAMERA.end.x, travel),
      THREE.MathUtils.lerp(CAMERA.start.y, CAMERA.end.y, smoothstep(t)),
      THREE.MathUtils.lerp(CAMERA.start.z, endZ, travel),
    );
    // aim at the frames, not over them: a tall screen keeps the same pitch
    const lift = camera.aspect < 0.85 ? 1.05 : camera.aspect < 1.2 ? 0.82 : 0.62;
    camera.lookAt(tmp.set(0, camera.position.y + lift, CAMERA.end.z - 8));
  }

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    // keep the tall frames in view on a narrow screen
    const base = CAMERA.fov;
    // a narrow screen narrows the vertical field instead of widening it, so the
    // ceiling does not eat the top half of the phone
    camera.fov = camera.aspect < 0.85 ? CAMERA.portrait.fov : camera.aspect < 1.2 ? base - 2 : base;
    camera.updateProjectionMatrix();
  }

  return { apply, resize };
}
