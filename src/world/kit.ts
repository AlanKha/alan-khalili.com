import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { poster } from "./poster";

export type V = [number, number, number];

/** Small helper for assembling props out of flat-coloured solids. */
export class Kit {
  g = new THREE.Group();
  constructor(private clip = true) {}
  private mats = new Map<string, THREE.Material>();
  mat(c: string, glow = 0) {
    const k = c + glow;
    if (!this.mats.has(k)) this.mats.set(k, poster({ color: c, clip: this.clip, glow }));
    return this.mats.get(k)!;
  }
  add(geo: THREE.BufferGeometry, c: string, p: V, r: V = [0, 0, 0], glow = 0) {
    const m = new THREE.Mesh(geo, this.mat(c, glow));
    m.position.set(...p);
    m.rotation.set(...r);
    m.castShadow = m.receiveShadow = true;
    this.g.add(m);
    return m;
  }
  box(w: number, h: number, d: number, c: string, p: V, r?: V, glow?: number) {
    const rad = Math.min(w, h, d) * 0.18;
    return this.add(new RoundedBoxGeometry(w, h, d, 2, rad), c, p, r, glow);
  }
  cyl(a: number, b: number, h: number, c: string, p: V, r?: V, seg = 20) {
    return this.add(new THREE.CylinderGeometry(a, b, h, seg), c, p, r);
  }
  extrude(s: THREE.Shape, depth: number, c: string, p: V, r?: V, glow?: number) {
    return this.add(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 20 }), c, p, r, glow);
  }
  ball(r: number, c: string, p: V, glow?: number) {
    return this.add(new THREE.SphereGeometry(r, 16, 12), c, p, undefined, glow);
  }
}

export function label(text: string, bg: string, fg: string, w = 128, h = 128, size = 92) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d")!;
  x.fillStyle = bg;
  x.fillRect(0, 0, w, h);
  x.fillStyle = fg;
  x.font = `800 ${size}px 'National Park Variable', sans-serif`;
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillText(text, w / 2, h / 2 + size * 0.05);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}
