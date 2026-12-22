import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { poster } from "./poster";

export type V = [number, number, number];

/**
 * Every plain solid shares one of these two materials. Its colour travels with
 * the vertices, and its glow in the colour's alpha, so parts can be merged.
 */
const solids = new Map<boolean, THREE.Material>();
function solid(clip: boolean) {
  if (!solids.has(clip)) solids.set(clip, poster({ clip, solid: true }));
  return solids.get(clip)!;
}

const boxes = new Map<string, THREE.BufferGeometry>();
function roundedBox(w: number, h: number, d: number) {
  const key = `${w},${h},${d}`;
  if (!boxes.has(key)) boxes.set(key, new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.18));
  return boxes.get(key)!.clone();
}

const ink = new THREE.Color();
export function paint(geo: THREE.BufferGeometry, color: string, glow = 0) {
  ink.set(color);
  const n = geo.attributes.position.count;
  const rgba = new Uint8Array(n * 4);
  const px = [ink.r, ink.g, ink.b, glow].map((x) => Math.round(x * 255));
  for (let i = 0; i < n; i++) rgba.set(px, i * 4);
  geo.setAttribute("color", new THREE.BufferAttribute(rgba, 4, true));
  geo.deleteAttribute("uv");
  return geo;
}

/** Joins meshes, in their parent's space, into one geometry. */
export function merge(parts: THREE.Mesh[]) {
  const names = Object.keys(parts[0].geometry.attributes);
  const geos = parts.map((m) => {
    m.updateMatrix();
    return m.geometry.clone().applyMatrix4(m.matrix);
  });
  const out = new THREE.BufferGeometry();
  for (const name of names) {
    const first = geos[0].attributes[name] as THREE.BufferAttribute;
    const total = geos.reduce((n, g) => n + g.attributes[name].array.length, 0);
    const array = new (first.array.constructor as Float32ArrayConstructor)(total);
    let at = 0;
    for (const g of geos) {
      array.set(g.attributes[name].array, at);
      at += g.attributes[name].array.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(array, first.itemSize, first.normalized));
  }
  const index: number[] = [];
  let base = 0;
  for (const g of geos) {
    const n = g.attributes.position.count;
    if (g.index) for (let i = 0; i < g.index.count; i++) index.push(base + g.index.array[i]);
    else for (let i = 0; i < n; i++) index.push(base + i);
    base += n;
  }
  out.setIndex(index);
  return out;
}

/** Small helper for assembling props out of flat-coloured solids. */
export class Kit {
  g = new THREE.Group();
  private material: THREE.Material;

  constructor(clip = true) {
    this.material = solid(clip);
  }

  add(geo: THREE.BufferGeometry, c: string, p: V, r: V = [0, 0, 0], glow = 0) {
    const m = new THREE.Mesh(paint(geo, c, glow), this.material);
    m.position.set(...p);
    m.rotation.set(...r);
    m.castShadow = m.receiveShadow = true;
    this.g.add(m);
    return m;
  }
  box(w: number, h: number, d: number, c: string, p: V, r?: V, glow?: number) {
    return this.add(roundedBox(w, h, d), c, p, r, glow);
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

  /** Call once assembled: everything but the `moving` parts becomes one draw call. */
  bake(...moving: THREE.Object3D[]) {
    const still = this.g.children.filter(
      (o): o is THREE.Mesh => o instanceof THREE.Mesh && o.material === this.material && !moving.includes(o),
    );
    if (still.length > 1) {
      const m = new THREE.Mesh(merge(still), this.material);
      m.castShadow = m.receiveShadow = true;
      this.g.remove(...still);
      still.forEach((s) => s.geometry.dispose());
      this.g.add(m);
    }
    return this;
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
