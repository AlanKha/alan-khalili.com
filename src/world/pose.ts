import * as THREE from "three";

const { lerp } = THREE.MathUtils;

/** A camera set-up, described by what it looks at and from where. */
export interface Pose {
  target: THREE.Vector3;
  az: number;
  el: number;
  dist: number;
  /** Where the subject sits: fraction of the screen away from centre. */
  sx: number;
  sy: number;
}

export function mixPose(a: Pose, b: Pose, t: number): Pose {
  return {
    target: a.target.clone().lerp(b.target, t),
    az: lerp(a.az, b.az, t),
    el: lerp(a.el, b.el, t),
    dist: Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), t)),
    sx: lerp(a.sx, b.sx, t),
    sy: lerp(a.sy, b.sy, t),
  };
}
