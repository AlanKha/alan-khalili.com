import * as THREE from "three";
import { frame, offsetOnWall, rng, routeH, routeTheta, surface } from "./mountain";
import { poster } from "./poster";

const STEP = 0.56;
/** The climb ends here; the rest of the route is the top-out. */
export const TOP_OUT = 0.955;
/** Hold colours change by circuit on the way up, like a gym. */
const CIRCUITS = ["#ef4f6b", "#1fa39a", "#f7c325", "#5a63d8", "#ff7a2f", "#2f8fe0", "#e84fa0", "#7cbf3a"];

const { clamp, smoothstep, lerp } = THREE.MathUtils;
const Y = new THREE.Vector3(0, 1, 0);

interface Hold {
  pos: THREE.Vector3;
  normal: THREE.Vector3;
}

/** Arc-length table, so every reach covers the same distance. */
function buildRoute() {
  const n = 600;
  const len = [0];
  const a = surface(routeTheta(0), routeH(0));
  const b = new THREE.Vector3();
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    surface(routeTheta(u), routeH(u), b);
    // Ledges would otherwise count as distance climbed.
    len.push(len[i - 1] + Math.min(a.distanceTo(b), 0.09));
    a.copy(b);
  }
  const total = len[n];
  const toU = (s: number) => {
    const d = s * STEP;
    if (d <= 0) return d / total;
    if (d >= total) return d / total;
    let i = 1;
    while (len[i] < d) i++;
    return (i - 1 + (d - len[i - 1]) / Math.max(len[i] - len[i - 1], 1e-6)) / n;
  };
  const toS = (u: number) => {
    const x = clamp(u, 0, 1) * n;
    const i = Math.min(Math.floor(x), n - 1);
    return lerp(len[i], len[i + 1], x - i) / STEP;
  };
  return { toU, toS, steps: Math.ceil(total / STEP) };
}

export class Climber {
  group = new THREE.Group();
  holds = new THREE.Group();
  center = new THREE.Vector3();
  private smooth = new THREE.Vector3();
  private route = buildRoute();
  private handHolds: Hold[] = [];
  private footHolds: Hold[] = [];
  private bones: THREE.Mesh[] = [];
  private torso: THREE.Mesh;
  private hips: THREE.Mesh;
  private neck: THREE.Mesh;
  private head = new THREE.Group();
  private bag: THREE.Group;
  private cup: THREE.Group;
  private ends: THREE.Mesh[] = [];
  private shake = 0;

  constructor(private summit: { pos: THREE.Vector3; facing: THREE.Vector3 }) {
    this.placeHolds();
    const skin = poster({ color: "#c98a63", clip: true });
    const shirt = poster({ color: "#fff1da", clip: true });
    const pants = poster({ color: "#2b3a67", clip: true });
    const shoe = poster({ color: "#ef4f6b", clip: true });
    const hat = poster({ color: "#f0692e", clip: true });
    const hair = poster({ color: "#2a1712", clip: true });

    const cap = (r: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, 1, 4, 12), mat);
      m.castShadow = true;
      this.group.add(m);
      return m;
    };
    // upper arm, forearm, upper arm, forearm, thigh, shin, thigh, shin
    for (let i = 0; i < 2; i++) this.bones.push(cap(0.078, shirt), cap(0.058, skin));
    for (let i = 0; i < 2; i++) this.bones.push(cap(0.105, pants), cap(0.08, pants));
    this.torso = cap(0.2, shirt);
    this.hips = cap(0.17, pants);
    this.neck = cap(0.075, skin);

    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(i < 2 ? 0.078 : 0.1, 12, 10), i < 2 ? skin : shoe);
      if (i > 1) m.scale.set(0.85, 0.7, 1.35);
      m.castShadow = true;
      this.ends.push(m);
      this.group.add(m);
    }

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.185, 20, 16), skin);
    const hairMesh = new THREE.Mesh(new THREE.SphereGeometry(0.193, 20, 12, 0, Math.PI * 2, 0, 1.75), hair);
    hairMesh.rotation.x = 0.66;
    const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.212, 20, 12, 0, Math.PI * 2, 0, 1.5), hat);
    beanie.rotation.x = 0.3;
    beanie.position.y = 0.03;
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.203, 0.035, 8, 24), hat);
    cuff.rotation.x = Math.PI / 2 + 0.3;
    cuff.position.set(0, 0.045, 0.005);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), poster({ color: "#fff1da", clip: true }));
    pom.position.y = 0.27;
    for (const x of [-0.062, 0.062]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 8), hair);
      eye.position.set(x, 0.005, -0.178);
      this.head.add(eye);
    }
    this.head.add(skull, hairMesh, beanie, cuff, pom);
    this.group.add(this.head);

    this.bag = new THREE.Group();
    const bagBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.2, 14), poster({ color: "#1fa39a", clip: true }));
    const chalk = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.03, 14), poster({ color: "#ffffff", clip: true }));
    chalk.position.y = 0.1;
    this.bag.add(bagBody, chalk);
    this.group.add(this.bag);

    this.cup = new THREE.Group();
    const cupBody = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.075, 0.15, 16), poster({ color: "#ffffff" }));
    const crema = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.01, 16), poster({ color: "#c08a58" }));
    crema.position.y = 0.075;
    const ear = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 6, 14), poster({ color: "#ffffff" }));
    ear.position.x = 0.11;
    this.cup.add(cupBody, crema, ear);
    this.group.add(this.cup);
    this.group.traverse((o) => (o.castShadow = true));
  }

  private placeHolds() {
    const n = this.route.steps + 6;
    const geos = [
      new THREE.SphereGeometry(0.13, 14, 10),
      new THREE.DodecahedronGeometry(0.13, 1),
      new THREE.TorusGeometry(0.1, 0.05, 8, 16),
    ];
    const buckets: { m: THREE.Matrix4; c: THREE.Color }[][] = [[], [], []];
    const q = new THREE.Quaternion();
    const spin = new THREE.Quaternion();
    const add = (list: Hold[], k: number, side: number, up: number, size: number) => {
      const u = this.route.toU(k);
      const at = offsetOnWall(u, side, up);
      const f = frame(at.theta, at.h);
      list.push({ pos: f.pos.clone().addScaledVector(f.normal, 0.09), normal: f.normal });
      if (u > TOP_OUT + 0.02) return;
      const kind = size > 0.8 ? Math.floor(rng() * 3) : 1;
      q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), f.normal);
      spin.setFromAxisAngle(new THREE.Vector3(0, 0, 1), rng() * 6.28);
      const s = size * (0.85 + rng() * 0.4);
      buckets[kind].push({
        m: new THREE.Matrix4().compose(
          f.pos.clone().addScaledVector(f.normal, 0.02),
          q.clone().multiply(spin),
          new THREE.Vector3(s * 1.25, s * 0.9, s * 0.8),
        ),
        c: new THREE.Color(CIRCUITS[Math.min(Math.floor(clamp(u, 0, 0.999) * CIRCUITS.length), CIRCUITS.length - 1)]),
      });
    };
    for (let k = 0; k < n; k++) {
      const s = k % 2 ? 1 : -1;
      add(this.handHolds, k, s * 0.27, 0.86, 1);
      add(this.footHolds, k, -s * 0.2, -0.8, 0.62);
    }
    const mat = poster({ clip: true });
    buckets.forEach((b, i) => {
      const mesh = new THREE.InstancedMesh(geos[i], mat, b.length);
      b.forEach((h, j) => {
        mesh.setMatrixAt(j, h.m);
        mesh.setColorAt(j, h.c);
      });
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      this.holds.add(mesh);
    });
  }

  private limb(list: Hold[], s: number, parity: number, out: THREE.Vector3) {
    const q = (s - parity) / 2;
    const b = Math.floor(q);
    const pick = (i: number) => list[clamp(i, parity, list.length - 2 + parity)];
    const from = pick(b * 2 + parity);
    const to = pick(b * 2 + 2 + parity);
    const e = smoothstep(q - b, 0.56, 0.98);
    out.lerpVectors(from.pos, to.pos, e).addScaledVector(from.normal, Math.sin(e * Math.PI) * 0.3);
    return e;
  }

  private bone(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
    const d = b.clone().sub(a);
    const l = d.length();
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(Y, d.divideScalar(Math.max(l, 1e-5)));
    m.scale.set(1, l, 1);
  }

  private solve(i: number, a: THREE.Vector3, b: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3) {
    const d = b.clone().sub(a);
    const reach = (l1 + l2) * 0.995;
    if (d.length() > reach) {
      d.setLength(reach);
      b = a.clone().add(d);
    }
    const L = Math.max(d.length(), 0.05);
    d.divideScalar(L);
    const x = clamp((l1 * l1 - l2 * l2 + L * L) / (2 * L), -l1, l1);
    const y = Math.sqrt(Math.max(l1 * l1 - x * x, 0));
    const bend = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
    const mid = a.clone().addScaledVector(d, x).addScaledVector(bend, y);
    this.bone(this.bones[i], a, mid);
    this.bone(this.bones[i + 1], mid, b);
    this.ends[i / 2].position.copy(b);
  }

  /** `idle` is seconds since the last scroll; `look` is the cursor, -1 to 1. */
  update(u: number, time: number, dt: number, idle: number, look: THREE.Vector2, still: boolean) {
    const s = this.route.toS(Math.min(u, TOP_OUT)) + 1;
    const stand = smoothstep(u, TOP_OUT, 0.992);
    const pts = [0, 1, 2, 3].map(() => new THREE.Vector3());
    const e0 = this.limb(this.handHolds, s, 0, pts[0]);
    this.limb(this.handHolds, s, 1, pts[1]);
    this.limb(this.footHolds, s + 0.12, 0, pts[2]);
    this.limb(this.footHolds, s + 0.12, 1, pts[3]);

    const bodyU = this.route.toU(Math.max(s - 0.35, 0));
    const f = frame(routeTheta(bodyU), routeH(bodyU));
    const normal = f.normal.clone();
    const up = pts[0].clone().add(pts[1]).sub(pts[2]).sub(pts[3]).normalize().lerp(Y, 0.4).normalize();
    const body = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(0.25);
    // Stay outside the rock, hips a little away from the wall.
    const depth = body.clone().sub(f.pos).dot(normal);
    body.addScaledVector(normal, Math.max(0.42 - depth, 0.3));

    // Resting: let go with one hand and shake it out.
    const resting = !still && idle > 1.6 && u > 0.02 && stand === 0;
    this.shake += ((resting ? 1 : 0) - this.shake) * (1 - Math.exp(-dt * 3.5));
    const free = e0 > 0 ? 0 : 1;

    if (stand > 0) {
      const g = this.summit;
      const side = new THREE.Vector3().crossVectors(Y, g.facing);
      const arc = Math.sin(stand * Math.PI) * 0.7;
      const bob = still ? 0 : Math.sin(time * 1.6) * 0.012;
      body.lerp(g.pos.clone().addScaledVector(Y, 0.98 + bob), stand).addScaledVector(Y, arc);
      up.lerp(Y, stand).normalize();
      // Turns around at the top to face whoever climbed with them.
      normal.lerp(g.facing.clone().negate(), stand);
      if (normal.lengthSq() < 0.05) normal.copy(side);
      normal.setY(0).normalize();
      const s2 = new THREE.Vector3().crossVectors(up, normal);
      const pose = [
        body.clone().addScaledVector(s2, -0.42).addScaledVector(Y, 0.95 + bob * 2).addScaledVector(normal, -0.1),
        body.clone().addScaledVector(s2, 0.42).addScaledVector(Y, -0.02).addScaledVector(normal, -0.02),
        g.pos.clone().addScaledVector(s2, -0.17).addScaledVector(Y, 0.07),
        g.pos.clone().addScaledVector(s2, 0.17).addScaledVector(Y, 0.07),
      ];
      pts.forEach((p, i) => p.lerp(pose[i], stand));
    }

    const side = new THREE.Vector3().crossVectors(up, normal).normalize();
    const back = new THREE.Vector3().crossVectors(side, up).normalize();
    const shoulder = body.clone().addScaledVector(up, 0.36);
    const hip = body.clone().addScaledVector(up, -0.16);
    const lefts = side.dot(pts[0].clone().sub(pts[1])) > 0 ? 1 : -1;

    if (this.shake > 0.01) {
      const p = pts[free];
      const sg = free === 0 ? lefts : -lefts;
      const rest = shoulder
        .clone()
        .addScaledVector(side, sg * (0.42 + Math.sin(time * 17) * 0.05))
        .addScaledVector(up, -0.62 + Math.cos(time * 17) * 0.03)
        .addScaledVector(back, 0.3);
      p.lerp(rest, this.shake);
    }

    this.bone(this.torso, shoulder.clone().addScaledVector(up, -0.03), hip.clone().addScaledVector(up, 0.16));
    this.torso.scale.x = this.torso.scale.z = 1;
    this.bone(this.hips, hip.clone().addScaledVector(up, 0.1), hip.clone().addScaledVector(up, -0.02));

    const pole = back.clone().multiplyScalar(stand > 0.5 ? 0.3 : 1);
    for (let i = 0; i < 2; i++) {
      const sg = i === 0 ? lefts : -lefts;
      const a = shoulder.clone().addScaledVector(side, sg * 0.21);
      this.solve(i * 2, a, pts[i], 0.42, 0.42, pole.clone().addScaledVector(side, sg * 0.9).addScaledVector(up, -0.7));
    }
    const legSide = side.dot(pts[2].clone().sub(pts[3])) > 0 ? 1 : -1;
    for (let i = 0; i < 2; i++) {
      const sg = i === 0 ? legSide : -legSide;
      const a = hip.clone().addScaledVector(side, sg * 0.11);
      const knee = stand > 0.5 ? back.clone().negate() : back.clone().multiplyScalar(0.7).addScaledVector(side, sg);
      this.solve(4 + i * 2, a, pts[2 + i], 0.47, 0.47, knee);
    }

    this.bone(this.neck, shoulder.clone().addScaledVector(up, 0.08), shoulder.clone().addScaledVector(up, 0.3));

    const basis = new THREE.Matrix4().makeBasis(side, up, back);
    const rot = new THREE.Quaternion().setFromRotationMatrix(basis);
    for (let i = 2; i < 4; i++) this.ends[i].quaternion.copy(rot);
    this.head.position.copy(shoulder).addScaledVector(up, 0.36).addScaledVector(back, -0.02);
    this.head.quaternion
      .copy(rot)
      .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.3 * (1 - stand) - look.y * 0.3, -look.x * 0.7, 0)));
    this.bag.position.copy(hip).addScaledVector(back, 0.26).addScaledVector(up, 0.02);
    this.bag.quaternion.copy(rot);
    this.cup.visible = stand > 0.55;
    this.cup.position.copy(this.ends[0].position).addScaledVector(Y, 0.1);

    this.smooth.copy(body);
    this.center.copy(this.smooth);
  }
}
