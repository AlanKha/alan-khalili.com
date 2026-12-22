import * as THREE from "three";
import { SimplexNoise } from "three/addons/math/SimplexNoise.js";
import { poster } from "./poster";

export const H = 27;
export const TOP_Y = H - 0.8;

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}
export const rng = seeded(8848);
const simplex = new SimplexNoise({ random: seeded(3429) });
const n3 = (x: number, y: number, z: number) => simplex.noise3d(x, y, z);
const ridge = (x: number, y: number, z: number) => 1 - Math.abs(n3(x, y, z)) * 2;

const { lerp, smoothstep } = THREE.MathUtils;

/**
 * Radius of the peak at an angle and a height (0 to 1). Everything on the wall
 * (holds, ledges, the climber) samples this same function.
 */
export function radius(theta: number, h: number) {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const y = h * H;
  const warped = THREE.MathUtils.clamp(h + 0.035 * n3(c * 0.9 + 7, s * 0.9, h * 3), 0, 1);
  const k = 6;
  const t = warped * k;
  const step = (Math.floor(t) + smoothstep(t - Math.floor(t), 0.62, 1)) / k;
  const hh = lerp(warped, step, 0.62);
  const body = lerp(7.9, 2.3, Math.pow(hh, 0.6));
  const calm = 1 - smoothstep(h, 0.9, 1);
  const big = ridge(c * 1.15, y * 0.045, s * 1.15) * 1.25 * (1 - h * 0.6);
  const mid = ridge(c * 2.6 + 3, y * 0.13, s * 2.6) * 0.42;
  const fine = ridge(c * 6 + y * 0.12, y * 0.42, s * 6) * 0.13;
  return body + (big + mid + fine) * (0.12 + 0.88 * calm);
}

export function surface(theta: number, h: number, out = new THREE.Vector3()) {
  const r = radius(theta, h);
  return out.set(Math.cos(theta) * r, h * H - 0.8, Math.sin(theta) * r);
}

interface Frame {
  pos: THREE.Vector3;
  normal: THREE.Vector3;
}

/** Position and a softened outward direction, so nothing on the wall jitters. */
export function frame(theta: number, h: number): Frame {
  const pos = surface(theta, h);
  const e = 0.12;
  const l = surface(theta - e, h);
  const r = surface(theta + e, h);
  const tangent = r.sub(l).setY(0).normalize();
  const normal = new THREE.Vector3(tangent.z, 0, -tangent.x);
  if (normal.x * Math.cos(theta) + normal.z * Math.sin(theta) < 0) normal.negate();
  return { pos, normal };
}

const ROUTE_START = 0.7;
export const routeTheta = (u: number) => ROUTE_START + u * Math.PI * 1.55 + Math.sin(u * 14) * 0.07;
export const routeH = (u: number) => lerp(0.15, 0.975, u);

/** Move a point on the wall by a sideways and vertical distance. */
export function offsetOnWall(u: number, side: number, up: number) {
  const h = THREE.MathUtils.clamp(routeH(u) + up / H, 0.01, 1);
  const theta = routeTheta(u) + side / Math.max(radius(routeTheta(u), h), 1);
  return { theta, h };
}

/** The peak is drawn in tiles, so the camera and the shadows skip what they can't see. */
const TILES = [8, 6];

export async function buildMountain(detail: number, breathe: () => Promise<void>) {
  const cols = Math.round(420 * detail);
  const rows = Math.round(460 * detail);
  const cap = 10;
  const pos = new Float32Array(cols * (rows + 1 + cap) * 3);
  const v = new THREE.Vector3();
  let o = 0;
  for (let j = 0; j <= rows + cap; j++) {
    if (j % 12 === 0) await breathe();
    for (let i = 0; i < cols; i++) {
      const theta = (i / cols) * Math.PI * 2;
      surface(theta, Math.min(j / rows, 1), v);
      if (j > rows) {
        const k = 1 - (j - rows) / cap;
        v.x *= k;
        v.z *= k;
        v.y += (1 - k * k) * 0.14;
      }
      pos[o++] = v.x;
      pos[o++] = v.y;
      pos[o++] = v.z;
    }
  }
  const quads = (r0: number, r1: number, c0: number, c1: number) => {
    const idx = new Uint32Array((r1 - r0) * (c1 - c0) * 6);
    let n = 0;
    for (let j = r0; j < r1; j++) {
      for (let i = c0; i < c1; i++) {
        const a = j * cols + i;
        const b = j * cols + ((i + 1) % cols);
        idx.set([a, a + cols, b, b, a + cols, b + cols], n);
        n += 6;
      }
    }
    return new THREE.BufferAttribute(idx, 1);
  };
  const whole = new THREE.BufferGeometry();
  whole.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  whole.setIndex(quads(0, rows + cap, 0, cols));
  whole.computeVertexNormals();
  await breathe();

  const mat = poster({
    clip: true,
    // The wobble in the strata is broad enough to work out once per vertex.
    vertHead: "varying float wob;",
    vert: "wob = vnoise(vO * .55) * 1.6 + vnoise(vO * 1.7) * .4;",
    head: "varying float wob;",
    frag: /* glsl */ `
      float strata = fract((vO.y + wob) * .21);
      vec3 rockA = vec3(.80,.47,.33), rockB = vec3(.69,.36,.29), rockC = vec3(.90,.62,.43);
      ink = mix(rockA, rockB, smoothstep(.48,.52,strata));
      ink = mix(ink, rockC, smoothstep(.80,.83,strata) * (1. - smoothstep(.94,.97,strata)));
      // Contour lines, the same interval as the ones poured in the milk.
      float lv = vO.y / 1.15;
      float ln = abs(fract(lv - .5) - .5) / max(fwidth(lv), 1e-4);
      ink = mix(ink, ink * vec3(.62,.52,.60), (1. - smoothstep(.7, 1.5, ln)) * .7);
      // Coffee stain where it came up through the surface.
      float tide = smoothstep(2.4, 1.6, vO.y + wob * .8);
      ink = mix(ink, vec3(.55,.32,.19), tide);
      // Snow, or steamed milk.
      float up = inverseTransformDirection(normalize(vNormal), viewMatrix).y;
      float line = vO.y + wob * 1.3 + up * 7.;
      ink = mix(ink, vec3(1.,.965,.90), smoothstep(23.9, 24.2, line));`,
  });
  const peak = new THREE.Group();
  const [across, up] = TILES;
  const split = (n: number, i: number, of: number) => Math.round((n * i) / of);
  const box = new THREE.Box3();
  for (let r = 0; r < up; r++) {
    for (let c = 0; c < across; c++) {
      const tile = new THREE.BufferGeometry();
      tile.setAttribute("position", whole.attributes.position);
      tile.setAttribute("normal", whole.attributes.normal);
      const index = quads(split(rows + cap, r, up), split(rows + cap, r + 1, up), split(cols, c, across), split(cols, c + 1, across));
      tile.setIndex(index);
      // The attributes are shared, so the bounds have to come from this tile's own corners.
      box.makeEmpty();
      for (let i = 0; i < index.count; i += 6) box.expandByPoint(v.fromBufferAttribute(whole.attributes.position, index.array[i]));
      tile.boundingSphere = box.expandByScalar(0.6).getBoundingSphere(new THREE.Sphere());
      const mesh = new THREE.Mesh(tile, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      peak.add(mesh);
    }
  }
  return peak;
}
