import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { LETTERS, SWOOSH } from "./capitalOneMark";
import { Kit, label, merge, paint, type V } from "./kit";
import { offsetOnWall, rng, routeTheta, surface } from "./mountain";
import { poster } from "./poster";
import { STOPS, TAPE } from "./stops";

const { smoothstep, damp, clamp } = THREE.MathUtils;
const TAU = Math.PI * 2;
/** How far round from the climber the camera stands, in radians. */
export const VIEW_ANGLE = 0.6;

interface Beat {
  /** Scene seconds. */
  t: number;
  dt: number;
  /** 0 to 1, eased, while this ledge is the one being visited. */
  on: number;
  /** 0 to 1 over a few seconds after arriving: for things that happen in order. */
  act: number;
  climber: THREE.Vector3;
}

interface Prop {
  g: THREE.Object3D;
  update(b: Beat): void;
  /** Meshes that react to a click or tap. */
  hits?: THREE.Object3D[];
  tap?(hit: THREE.Intersection): void;
  key?(k: string): void;
}

/** Overshoots slightly, then settles. */
const pop = (x: number) => {
  const k = clamp(x, 0, 1) - 1;
  return Math.max(1 + 2.2 * k * k * k + 1.2 * k * k, 0.001);
};
const poly = (pts: number[][]) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));

function canvasMap(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

function decal(map: THREE.Texture, w: number, h: number, glow = 0) {
  const mat = poster({ clip: true, glow });
  mat.map = map;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.receiveShadow = true;
  return m;
}

/* ---------- 1. Hack4Impact: the globe from the logo, four flags planted ---------- */

const globe = (): Prop => {
  const k = new Kit();
  const world = new THREE.Group();
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.72, 48, 32),
    poster({
      clip: true,
      frag: `float land = vnoise(vO * 2.5 + 3.1) * .7 + vnoise(vO * 6. + 1.) * .3;
        ink = mix(vec3(.19,.50,.83), vec3(.57,.80,.70), smoothstep(.535,.55, land));
        ink = mix(ink, vec3(1.,.97,.90), smoothstep(.62,.64, abs(vO.y) + (land - .5) * .2));`,
    }),
  );
  ball.castShadow = ball.receiveShadow = true;
  world.add(ball);
  const flags = ["#ef4f6b", "#f7c325", "#ff7a2f", "#fff1da"].map((c, i) => {
    const f = new Kit();
    f.cyl(0.018, 0.018, 0.5, "#2a1712", [0, 0.25, 0]);
    const cloth = f.extrude(poly([[0, 0], [0.42, -0.13], [0, -0.26]]), 0.02, c, [0.01, 0.5, 0]);
    const a = (i / 4) * TAU + 0.4;
    const dir = new THREE.Vector3(Math.cos(a), 0.55 + (i % 2) * 0.35, Math.sin(a)).normalize();
    f.g.position.copy(dir).multiplyScalar(0.7);
    f.g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().lerp(new THREE.Vector3(0, 1, 0), 0.45).normalize());
    world.add(f.bake(cloth).g);
    return { g: f.g, cloth };
  });
  world.position.y = 1.02;
  world.rotation.z = 0.22;
  k.g.add(world);
  k.cyl(0.4, 0.52, 0.16, "#2b3a67", [0, 0.08, 0], undefined, 32);
  k.cyl(0.13, 0.2, 0.2, "#2b3a67", [0, 0.24, 0]);
  // The two brackets that frame it.
  const L = poly([[0, 0], [0.78, 0], [0.78, -0.14], [0.14, -0.14], [0.14, -0.78], [0, -0.78]]);
  const tl = k.extrude(L, 0.12, "#8fa3c4", [-1.08, 2.02, -0.3]);
  const br = k.extrude(L, 0.12, "#8fa3c4", [1.08, 0.06, -0.18], [0, 0, Math.PI]);
  k.bake(tl, br);
  return {
    g: k.g,
    update({ t, on, act }) {
      world.rotation.y = t * 0.45;
      flags.forEach((f, i) => {
        f.g.scale.setScalar(pop(act * 4.5 - i * 0.6));
        // Flags always fly side-on to the viewer, whichever way the world has turned.
        f.cloth.rotation.y = -world.rotation.y + Math.sin(t * 5 + i) * 0.3;
      });
      const s = on * 0.06 * (1 + Math.sin(t * 2.4));
      tl.position.set(-1.06 - s, 2.0 + s, -0.3);
      br.position.set(1.06 + s, 0.08 - s * 0.3, -0.18);
    },
  };
};

/* ---------- 2. Tennessee: checkerboard, a big T, and a camera that tracks ---------- */

const turret = (): Prop => {
  const k = new Kit();
  const floor = new THREE.Mesh(
    new RoundedBoxGeometry(2.5, 0.08, 1.35, 2, 0.02),
    poster({
      clip: true,
      frag: "vec2 ck = floor(vO.xz / .225 + 20.); ink = mix(vec3(1.,.51,.0), vec3(1.,.97,.92), mod(ck.x + ck.y, 2.));",
    }),
  );
  floor.position.y = 0.04;
  floor.receiveShadow = floor.castShadow = true;
  k.g.add(floor);
  const T = poly([
    [-0.56, 1.3], [0.56, 1.3], [0.56, 0.9], [0.42, 0.9], [0.38, 1.0], [0.18, 1.0], [0.18, 0.28], [0.32, 0.28],
    [0.32, 0], [-0.32, 0], [-0.32, 0.28], [-0.18, 0.28], [-0.18, 1.0], [-0.38, 1.0], [-0.42, 0.9], [-0.56, 0.9],
  ]);
  const t0 = k.extrude(T, 0.26, "#ff8200", [0.62, 0.08, -0.52], [0, -0.12, 0]);
  t0.scale.setScalar(1.12);

  k.cyl(0.26, 0.34, 0.14, "#2b3a67", [-0.5, 0.14, 0.12], undefined, 28);
  k.cyl(0.07, 0.09, 0.62, "#8fa3c4", [-0.5, 0.5, 0.12]);
  const head = new Kit();
  head.box(0.42, 0.42, 0.62, "#2b3a67", [0, 0, 0]);
  head.box(0.16, 0.12, 0.3, "#2b3a67", [0, 0.26, -0.04]);
  head.cyl(0.18, 0.18, 0.22, "#2a1712", [0, 0, 0.38], [Math.PI / 2, 0, 0], 28);
  head.cyl(0.135, 0.135, 0.02, "#7fd6e8", [0, 0, 0.495], [Math.PI / 2, 0, 0], 28);
  const led = head.ball(0.045, "#d9ff4a", [0.15, 0.15, 0.31], 1);
  head.g.position.set(-0.5, 0.98, 0.12);
  k.g.add(head.bake(led).g);
  k.bake();

  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(1, 1, 4, 1, true).rotateY(Math.PI / 4).translate(0, -0.5, 0).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uOn: { value: 0 }, uT: { value: 0 } },
      vertexShader: "varying vec3 q; void main(){ q = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: "varying vec3 q; uniform float uOn, uT; void main(){ float s = step(.86, fract(q.z * 6. - uT * 1.6)); gl_FragColor = vec4(.85, 1., .29, (.12 + s * .28) * uOn); }",
    }),
  );
  beam.position.z = 0.5;
  beam.renderOrder = 9;
  head.g.add(beam);

  const aim = new THREE.Object3D();
  const from = new THREE.Vector3();
  return {
    g: k.g,
    update({ t, on, climber }) {
      head.g.getWorldPosition(from);
      aim.position.copy(from);
      aim.lookAt(climber);
      const parent = head.g.parent!.getWorldQuaternion(new THREE.Quaternion()).invert();
      const track = parent.clone().multiply(aim.quaternion);
      const scan = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.sin(t * 0.8) * 0.7, 0));
      head.g.quaternion.copy(scan.slerp(track, on));
      const reach = Math.max(from.distanceTo(climber) - 0.75, 0.2);
      beam.scale.set(0.62, 0.62, reach);
      beam.visible = on > 0.02;
      const u = (beam.material as THREE.ShaderMaterial).uniforms;
      u.uOn.value = on;
      u.uT.value = t;
      led.visible = Math.sin(t * 7) > -0.3;
    },
  };
};

/* ---------- 3. Walmart: claims in, decisions out, boosted trees on the roof ---------- */

const claims = (): Prop => {
  const k = new Kit();
  k.box(2.7, 0.14, 0.62, "#2b3a67", [0, 0.27, 0.3]);
  k.box(2.62, 0.03, 0.5, "#3c4d80", [0, 0.35, 0.3]);
  const rollers = [-1.2, -0.8, 0.8, 1.2].map((x) => {
    k.box(0.08, 0.24, 0.5, "#2a1712", [x, 0.1, 0.3]);
    return k.cyl(0.075, 0.075, 0.66, "#f7c325", [x, 0.27, 0.3], [Math.PI / 2, 0, 0], 6);
  });
  k.box(1.12, 1.12, 0.95, "#0f5be0", [0, 0.56, 0.02]);
  k.box(1.18, 0.1, 1.0, "#0a3d9e", [0, 1.13, 0.02]);
  for (const s of [-1, 1]) k.box(0.04, 0.5, 0.6, "#0a1f55", [s * 0.555, 0.6, 0.2]);
  const spark = new Kit();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 2;
    const petal = spark.add(new THREE.CapsuleGeometry(0.052, 0.14, 4, 10), "#ffc220", [Math.cos(a) * 0.21, Math.sin(a) * 0.21, 0], [0, 0, a - Math.PI / 2], 0.5);
    petal.scale.set(1, 1, 0.6);
  }
  spark.g.position.set(0, 0.78, 0.53);
  k.g.add(spark.bake().g);

  const trees = [[-0.36, 0.5], [-0.02, 0.72], [0.36, 0.98]].map(([x, s], i) => {
    const t = new Kit();
    t.cyl(0.07, 0.09, 0.26, "#6b3a24", [0, 0.13, 0]);
    for (let j = 0; j < 3; j++) t.add(new THREE.ConeGeometry(0.36 - j * 0.08, 0.44, 16), ["#4fa06f", "#3b8b62", "#2c755a"][i], [0, 0.4 + j * 0.26, 0]);
    t.g.position.set(x, 1.17, -0.05 - (i % 2) * 0.1);
    k.g.add(t.bake().g);
    return { g: t.g, s };
  });

  const tick = poly([[-0.1, 0.0], [-0.03, -0.09], [0.12, 0.11], [0.08, 0.14], [-0.03, -0.01], [-0.07, 0.04]]);
  const N = 7;
  const sheets = Array.from({ length: N }, () => {
    const s = new Kit();
    s.box(0.32, 0.4, 0.03, "#fff8ea", [0, 0, 0]);
    for (let j = 0; j < 3; j++) s.box(0.2 - j * 0.04, 0.025, 0.012, "#a99ba0", [-0.01, 0.12 - j * 0.07, 0.02]);
    const stamp = new Kit();
    stamp.cyl(0.115, 0.115, 0.02, "#1fa39a", [0, 0, 0], [Math.PI / 2, 0, 0], 24);
    stamp.extrude(tick, 0.015, "#ffffff", [-0.005, -0.015, 0.012]).scale.setScalar(0.72);
    stamp.g.position.set(0.05, -0.08, 0.03);
    s.g.add(stamp.bake().g);
    k.g.add(s.bake().g);
    return { g: s.g, stamp: stamp.g };
  });
  k.bake(...rollers);
  return {
    g: k.g,
    update({ t, act }) {
      sheets.forEach((s, i) => {
        const u = (i / N + t * 0.075) % 1;
        const x = -1.3 + u * 2.6;
        s.g.position.set(x, 0.57 + Math.abs(Math.sin(t * 6 + i * 2)) * 0.012, 0.32);
        s.g.rotation.set(-0.12, 0.12, Math.sin(t * 3 + i) * 0.03);
        s.g.scale.setScalar(smoothstep(u, 0, 0.05) * (1 - smoothstep(u, 0.95, 1)) + 0.001);
        s.g.visible = Math.abs(x) > 0.42;
        s.stamp.visible = x > 0;
      });
      rollers.forEach((r) => (r.rotation.y = t * 2.6));
      trees.forEach((tr, i) => tr.g.scale.setScalar(tr.s * pop(act * 3.4 - i * 0.65)));
      spark.g.rotation.z = Math.floor(t * 0.8) * (TAU / 6) + smoothstep((t * 0.8) % 1, 0.7, 1) * (TAU / 6);
    },
  };
};

/* ---------- 4. Talent development: thirty people, one chalkboard, one wave ---------- */

const classroom = (): Prop => {
  const k = new Kit();
  const board = decal(
    canvasMap(1024, 520, (x) => {
      x.fillStyle = "#22483f";
      x.fillRect(0, 0, 1024, 520);
      x.lineWidth = 11;
      x.lineCap = "round";
      const line = (c: string, pts: number[][]) => {
        x.strokeStyle = c;
        x.beginPath();
        x.moveTo(pts[0][0], pts[0][1]);
        x.bezierCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1]);
        x.stroke();
      };
      line("#fff1da", [[70, 330], [300, 330], [700, 330], [950, 330]]);
      line("#ffb347", [[190, 330], [270, 330], [250, 170], [360, 170]]);
      line("#ffb347", [[360, 170], [500, 170], [580, 170], [620, 170]]);
      line("#ffb347", [[620, 170], [730, 170], [700, 330], [790, 330]]);
      line("#8fd6e8", [[330, 330], [400, 330], [390, 440], [480, 440]]);
      line("#8fd6e8", [[480, 440], [590, 440], [560, 330], [640, 330]]);
      const dot = (c: string, a: number, b: number) => {
        x.fillStyle = c;
        x.beginPath();
        x.arc(a, b, 21, 0, TAU);
        x.fill();
      };
      [90, 190, 330, 640, 790, 930].forEach((a) => dot("#fff1da", a, 330));
      [370, 490, 610].forEach((a) => dot("#ffb347", a, 170));
      dot("#8fd6e8", 480, 440);
      x.fillStyle = "#fff1da";
      x.font = "800 84px 'National Park Variable', sans-serif";
      x.fillText("git merge", 60, 112);
    }),
    2.0,
    1.02,
  );
  board.position.set(0, 1.34, -0.42);
  k.g.add(board);
  k.box(2.16, 1.18, 0.08, "#a8643a", [0, 1.34, -0.47]);
  for (const x of [-0.85, 0.85]) k.box(0.07, 0.9, 0.07, "#6b3a24", [x, 0.42, -0.48]);

  // Whoever is running this workshop has a familiar hat.
  const lead = new Kit();
  lead.add(new THREE.CapsuleGeometry(0.12, 0.26, 4, 12), "#fff1da", [0, 0.3, 0]);
  lead.ball(0.115, "#c98a63", [0, 0.64, 0]);
  lead.add(new THREE.SphereGeometry(0.13, 16, 10, 0, TAU, 0, 1.4), "#f0692e", [0, 0.67, 0]);
  lead.ball(0.04, "#fff1da", [0, 0.82, 0]);
  lead.cyl(0.012, 0.018, 0.62, "#2a1712", [-0.2, 0.68, 0.05], [0, 0, 0.62]);
  lead.g.position.set(1.22, 0.36, -0.12);
  lead.box(0.42, 0.36, 0.36, "#a8643a", [0, -0.18, 0]);
  k.g.add(lead.bake().g);
  k.bake();

  const n = 30;
  const mk = (g: THREE.BufferGeometry) => {
    const m = new THREE.InstancedMesh(g, poster({ clip: true }), n);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    k.g.add(m);
    return m;
  };
  const body = mk(new THREE.CapsuleGeometry(0.062, 0.13, 4, 10));
  const face = mk(new THREE.SphereGeometry(0.058, 10, 8));
  const hat = mk(new THREE.SphereGeometry(0.066, 12, 8, 0, TAU, 0, 1.7));
  const arms = mk(new THREE.CapsuleGeometry(0.017, 0.15, 3, 6).translate(0, 0.09, 0));
  const armsR = mk(new THREE.CapsuleGeometry(0.017, 0.15, 3, 6).translate(0, 0.09, 0));
  const skins = ["#8a5636", "#c98a63", "#e6b48c", "#5f3a26"];
  const c = new THREE.Color();
  const seats = Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / 10);
    const shirt = TAPE[Math.floor(rng() * 8)];
    body.setColorAt(i, c.set(shirt));
    arms.setColorAt(i, c.set(shirt));
    armsR.setColorAt(i, c.set(shirt));
    face.setColorAt(i, c.set(skins[i % 4]));
    hat.setColorAt(i, c.set(TAPE[(i * 3) % 8]));
    return { x: -1.02 + (i % 10) * 0.215 + (row % 2) * 0.1, z: 0.78 - row * 0.26, s: 0.9 + rng() * 0.25 };
  });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  return {
    g: k.g,
    update({ t, on }) {
      seats.forEach((s, i) => {
        const w = Math.pow(Math.max(Math.sin(t * 3.2 - s.x * 2.4), 0), 3) * on;
        const y = w * 0.17;
        q.identity();
        sc.setScalar(s.s);
        body.setMatrixAt(i, m.compose(v.set(s.x, 0.14 * s.s + y, s.z), q, sc));
        face.setMatrixAt(i, m.compose(v.set(s.x, 0.31 * s.s + y, s.z), q, sc));
        hat.setMatrixAt(i, m.compose(v.set(s.x, 0.335 * s.s + y, s.z), q, sc));
        const lift = 2.75 - w * 2.45;
        arms.setMatrixAt(i, m.compose(v.set(s.x - 0.06 * s.s, 0.2 * s.s + y, s.z), q.setFromEuler(e.set(0, 0, lift)), sc));
        armsR.setMatrixAt(i, m.compose(v.set(s.x + 0.06 * s.s, 0.2 * s.s + y, s.z), q.setFromEuler(e.set(0, 0, -lift)), sc));
      });
      for (const x of [body, face, hat, arms, armsR]) x.instanceMatrix.needsUpdate = true;
      lead.g.rotation.z = Math.sin(t * 2) * 0.05;
    },
  };
};

/* ---------- 5. Capital One: check the ID, open the vault ---------- */

const bank = (): Prop => {
  const k = new Kit();
  const stone = "#fff4e2";
  k.box(2.6, 0.1, 1.5, "#e8d8c4", [0, 0.05, 0.1]);
  k.box(2.4, 0.1, 1.3, stone, [0, 0.14, 0.04]);
  k.box(2.2, 0.1, 1.1, "#e8d8c4", [0, 0.23, -0.02]);
  // Side and back walls leave the vault hollow.
  k.box(2.0, 1.12, 0.08, "#c9b8ac", [0, 0.82, -0.5]);
  for (const s of [-1, 1]) k.box(0.62, 1.12, 0.5, "#dccbbb", [s * 0.69, 0.82, -0.22]);
  k.box(0.8, 0.22, 0.5, "#dccbbb", [0, 1.28, -0.22]);
  const columns = [-0.98, -0.6, 0.6, 0.98];
  const shafts = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.088, 0.105, 0.94, 24),
    poster({ color: stone, clip: true, frag: "ink *= mix(.80, 1., smoothstep(-.2, .1, sin(atan(vO.z, vO.x) * 12.)));" }),
    columns.length,
  );
  shafts.castShadow = shafts.receiveShadow = true;
  k.g.add(shafts);
  columns.forEach((x, i) => {
    k.box(0.27, 0.07, 0.27, stone, [x, 0.3, 0.3]);
    shafts.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0.8, 0.3));
    k.box(0.27, 0.08, 0.27, stone, [x, 1.31, 0.3]);
  });
  // Dark fascia and raised letters, like the sign on a real branch.
  k.box(2.44, 0.46, 1.0, "#2b2c3d", [0, 1.58, -0.05]);
  k.extrude(poly([[-1.3, 0], [1.3, 0], [0, 0.5]]), 0.98, stone, [0, 1.81, -0.54]);
  const outline = (pts: number[]) => pts.flatMap((_, i) => (i % 2 ? [] : [new THREE.Vector2(pts[i], pts[i + 1])]));
  const sign = new Kit();
  // The swoosh runs behind the lettering and comes out under the O.
  for (const part of SWOOSH) sign.extrude(new THREE.Shape(outline(part)), 34, "#e5202b", [0, 0, 0], undefined, 0.75);
  for (const [edge, ...holes] of LETTERS) {
    const letter = new THREE.Shape(outline(edge));
    letter.holes.push(...holes.map((h) => new THREE.Path(outline(h))));
    sign.extrude(letter, 40, "#ffffff", [0, 0, 26], undefined, 0.75);
  }
  sign.g.scale.setScalar(0.00108);
  sign.g.position.set(0, 1.46, 0.452);
  k.g.add(sign.bake().g);

  // Vault: gold inside, round door on a hinge.
  k.box(0.72, 0.9, 0.05, "#f7c325", [0, 0.72, -0.42], undefined, 0.9);
  const gold = new Kit();
  ([[-0.2, 0, 5], [0.02, 0.06, 8], [0.22, -0.02, 4]] as const).forEach(([x, z, n]) => {
    for (let i = 0; i < n; i++) gold.cyl(0.1, 0.1, 0.045, i % 2 ? "#ffd75a" : "#eeb02a", [x, 0.31 + i * 0.05, -0.16 + z], undefined, 20);
  });
  k.g.add(gold.bake().g);
  const hinge = new THREE.Group();
  hinge.position.set(-0.4, 0.74, 0.08);
  const door = new Kit();
  door.cyl(0.42, 0.42, 0.13, "#9fb0c6", [0.4, 0, 0], [Math.PI / 2, 0, 0], 40);
  door.add(new THREE.TorusGeometry(0.37, 0.035, 10, 40), "#5e7392", [0.4, 0, 0.07]);
  for (let i = 0; i < 8; i++) door.ball(0.026, "#f7c86a", [0.4 + Math.cos((i / 8) * TAU) * 0.37, Math.sin((i / 8) * TAU) * 0.37, 0.1]);
  const wheel = new Kit();
  for (let i = 0; i < 3; i++) wheel.cyl(0.018, 0.018, 0.44, "#f7c86a", [0, 0, 0], [0, 0, (i / 3) * Math.PI], 10);
  wheel.add(new THREE.TorusGeometry(0.16, 0.022, 8, 28), "#f7c86a", [0, 0, 0]);
  wheel.ball(0.05, "#f7c86a", [0, 0, 0.02]);
  wheel.g.position.set(0.4, 0, 0.12);
  door.g.add(wheel.bake().g);
  hinge.add(door.bake().g);
  k.g.add(hinge);

  const card = new Kit();
  card.box(0.66, 0.43, 0.035, "#ffffff", [0, 0, 0]);
  card.box(0.66, 0.09, 0.037, "#2456a6", [0, 0.15, 0.002]);
  card.box(0.17, 0.2, 0.02, "#f3b38a", [-0.2, -0.04, 0.014]);
  card.ball(0.045, "#2a1712", [-0.2, -0.01, 0.026]).scale.z = 0.3;
  card.ball(0.075, "#2a1712", [-0.2, -0.11, 0.024]).scale.set(1, 0.5, 0.16);
  [0.28, 0.2, 0.24].forEach((w, i) => card.box(w, 0.026, 0.014, "#8d7f86", [-0.05 + w / 2, 0.04 - i * 0.065, 0.018]));
  const ok = new Kit();
  ok.cyl(0.13, 0.13, 0.035, "#1fa39a", [0, 0, 0], [Math.PI / 2, 0, 0], 28);
  ok.extrude(poly([[-0.1, 0.0], [-0.03, -0.09], [0.12, 0.11], [0.08, 0.14], [-0.03, -0.01], [-0.07, 0.04]]), 0.02, "#ffffff", [-0.005, -0.015, 0.018]).scale.setScalar(0.8);
  ok.g.position.set(0.28, -0.18, 0.05);
  card.g.add(ok.bake().g);
  k.g.add(card.bake().g);
  k.bake();

  // Once it has played through, it loops: the vault stands open, shuts, and a new card comes.
  const SHUT = 4.6;
  const RUN = 3.6;
  let opened = 0;

  return {
    g: k.g,
    update({ t, act: first }) {
      if (first < 1) opened = t;
      const since = (t - opened) % (SHUT + RUN);
      const act = first < 1 ? first : since > SHUT ? (since - SHUT) / RUN : 1;
      const closing = since > SHUT ? 0 : 1;
      const leave = smoothstep(since, 2.4, 3.5) * closing;
      const shut = smoothstep(since, 2.2, 3.5) * closing;
      const lock = smoothstep(since, 3.3, 4.3) * closing;
      const arrive = smoothstep(act, 0.02, 0.28) - leave;
      const open = smoothstep(act, 0.62, 0.95) - shut;
      const aside = smoothstep(act, 0.5, 0.68) - leave;
      card.g.position.set(1.25 - arrive * 1.2 + aside * 0.62, 0.62 + Math.sin(t * 2) * 0.02, 0.72);
      card.g.rotation.set(-0.1, (1 - arrive) * -1.4 + aside * -0.35 + Math.sin(t * 1.3) * 0.05, 0.05);
      card.g.scale.setScalar((0.35 + arrive * 0.65) * smoothstep(arrive, 0, 0.2) + 0.001);
      ok.g.scale.setScalar(pop((act - 0.36) * 9) * (1 - leave) + 0.001);
      ok.g.visible = act > 0.36;
      wheel.g.rotation.z = (lock - smoothstep(act, 0.44, 0.66)) * 5;
      hinge.rotation.y = -open * 1.95;
      gold.g.position.y = Math.sin(t * 4) * 0.004 * open;
    },
  };
};

/* ---------- 6. GeekHack: a keyboard you can actually type on ---------- */

const keyboard = (): Prop => {
  const g = new THREE.Group();
  const deck = new THREE.Group();
  deck.position.set(0, 0.52, 0.02);
  deck.rotation.x = 0.72;
  g.add(deck);
  const k = new Kit();
  k.box(2.74, 0.2, 1.24, "#2a2238", [0, -0.12, 0]);
  deck.add(k.g);
  const glow = new THREE.Mesh(
    new RoundedBoxGeometry(2.8, 0.07, 1.3, 2, 0.03),
    poster({
      clip: true,
      glow: 1,
      frag: "float h = vO.x * .28 + vO.z * .2 - uTime * .22; ink = .60 + .40 * cos(6.2831 * (h + vec3(0., .33, .67))); ink = floor(ink * 6. + .5) / 6.;",
    }),
  );
  glow.position.y = -0.17;
  deck.add(glow);
  const legs = new Kit();
  for (const x of [-1, 1]) legs.box(0.16, 0.86, 0.12, "#2a2238", [x, 0.42, -0.42]);
  g.add(legs.bake().g);

  // All the caps are one mesh. Each vertex knows its cap, and the shader presses it.
  const caps: { ch: string; down: number }[] = [];
  const parts: THREE.Mesh[] = [];
  const CELL = 96;
  const [across, down] = [8, 4];
  const sheet = document.createElement("canvas");
  sheet.width = CELL * across;
  sheet.height = CELL * down;
  const pen = sheet.getContext("2d")!;
  pen.font = "700 82px 'Courier New', Courier, monospace";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  // Cell 0 stays blank, for every surface without a letter on it.
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, CELL, CELL);
  let cells = 1;
  const part = (geo: THREE.BufferGeometry, color: string, cell: number, p: V) => {
    const from = geo.attributes.uv;
    const uv = new Float32Array(from.count * 2);
    for (let i = 0; i < from.count; i++) {
      const u = cell ? from.getX(i) : 0.5;
      const v = cell ? from.getY(i) : 0.5;
      uv[i * 2] = ((cell % across) + u) / across;
      uv[i * 2 + 1] = 1 - (Math.floor(cell / across) + 1 - v) / down;
    }
    paint(geo, color);
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geo.setAttribute("aCap", new THREE.BufferAttribute(new Float32Array(from.count).fill(caps.length), 1));
    const m = new THREE.Mesh(geo);
    m.position.set(...p);
    parts.push(m);
  };
  const cap = (ch: string, x: number, z: number, w: number, bg: string, fg: string) => {
    const geo = new RoundedBoxGeometry(w, 0.2, 0.225, 2, 0.03);
    const a = geo.attributes.position;
    for (let i = 0; i < a.count; i++) {
      if (a.getY(i) > 0) {
        a.setX(i, a.getX(i) * (1 - 0.05 / w));
        a.setZ(i, a.getZ(i) * 0.8);
      }
    }
    geo.computeVertexNormals();
    part(geo, bg, 0, [x, 0.09, z]);
    if (ch.length === 1 && ch !== " ") {
      // Typewriter lettering, after the forum's old g and h.
      const cx = (cells % across) * CELL;
      const cy = Math.floor(cells / across) * CELL;
      pen.fillStyle = bg;
      pen.fillRect(cx, cy, CELL, CELL);
      pen.fillStyle = fg;
      pen.fillText(ch, cx + 48, cy + 46);
      part(new THREE.PlaneGeometry(0.15, 0.15).rotateX(-Math.PI / 2), "#ffffff", cells++, [x, 0.1925, z]);
    }
    caps.push({ ch, down: 0 });
  };
  ["qwertyuiop", "asdfghjkl", "zxcvbnm"].forEach((row, r) => {
    const x0 = [-1.12, -1.05, -0.92][r];
    [...row].forEach((ch, i) => {
      const hot = ch === "g" || ch === "h";
      cap(ch, x0 + i * 0.249, -0.4 + r * 0.25, 0.225, hot ? "#ff7a2f" : (i + r) % 9 === 4 ? "#8fd6e8" : "#fff1da", hot ? "#fff8ea" : "#2a1712");
    });
  });
  cap("enter", 1.255, -0.15, 0.15, "#ef4f6b", "#fff");
  cap("shift", 0.99, 0.1, 0.62, "#5a63d8", "#fff");
  cap("ctrl", -1.12, 0.38, 0.3, "#5a63d8", "#fff");
  cap(" ", 0.02, 0.38, 1.7, "#fff1da", "#2a1712");
  cap("fn", 1.1, 0.38, 0.36, "#1fa39a", "#fff");

  const pressed = { value: caps.map(() => 0) };
  const board = poster({
    solid: true,
    clip: true,
    uniforms: { uDown: pressed },
    vertHead: `attribute float aCap; uniform float uDown[${caps.length}];`,
    vert: "transformed.y -= uDown[int(aCap + .5)];",
  });
  board.map = new THREE.CanvasTexture(sheet);
  board.map.anisotropy = 4;
  const keys = new THREE.Mesh(merge(parts), board);
  parts.forEach((p) => p.geometry.dispose());
  keys.castShadow = keys.receiveShadow = true;
  deck.add(keys);

  const press = (ch: string) => caps.forEach((c) => c.ch === ch && (c.down = 1));
  const script = "geekhack ";
  let beat = -1;
  let quiet = 0;
  return {
    g,
    hits: [keys],
    tap(hit) {
      if (hit.face) caps[keys.geometry.attributes.aCap.getX(hit.face.a)].down = 1;
      quiet = 0;
    },
    key(ch) {
      press(ch === "Enter" ? "enter" : ch === "Shift" ? "shift" : ch === "Control" ? "ctrl" : ch.toLowerCase());
      quiet = 0;
    },
    update({ t, dt, on }) {
      // Types its own name until somebody else takes over.
      quiet += dt;
      const b = Math.floor(t * 4.5);
      if (b !== beat && quiet > 2.5 && on > 0.4) press(script[b % script.length]);
      beat = b;
      caps.forEach((c, i) => {
        c.down = damp(c.down, 0, 7, dt);
        pressed.value[i] = smoothstep(c.down, 0, 0.6) * 0.085;
      });
    },
  };
};

/* ---------- 7. St. Christopher: a long-haul truck with a healthy heart ---------- */

const semi = (): Prop => {
  const g = new THREE.Group();
  const move = { value: 0 };
  const road = new THREE.Mesh(
    new RoundedBoxGeometry(3.0, 0.14, 1.15, 2, 0.04),
    poster({
      clip: true,
      uniforms: { uMove: move },
      head: "uniform float uMove;",
      frag: "ink = vec3(.27,.25,.33); ink = mix(ink, vec3(1.,.83,.25), step(abs(vO.z - .40), .028) * step(.45, fract(vO.x * 1.7 + uMove))); ink = mix(ink, vec3(.93,.90,.86), step(abs(abs(vO.z) - .53), .018));",
    }),
  );
  road.position.y = 0.07;
  road.receiveShadow = road.castShadow = true;
  g.add(road);
  const navy = "#1d3a78";
  const b = new Kit();
  b.box(1.72, 0.1, 0.42, "#2a1712", [0.28, 0.42, 0]);
  const side = new THREE.Mesh(
    new RoundedBoxGeometry(1.62, 0.94, 0.66, 2, 0.05),
    poster({
      clip: true,
      uniforms: { uMove: move },
      head: "uniform float uMove;",
      // The trace: flat, then a heartbeat, forever.
      frag: `ink = mix(vec3(1.,.965,.90), vec3(.115,.23,.47), step(vO.y, -.33));
        if (vO.z > .30) {
          float x = fract((vO.x + .81) * .86 - uMove * .16) ;
          float e = .20 * exp(-pow((x - .50) * 42., 2.)) - .11 * exp(-pow((x - .545) * 44., 2.)) - .05 * exp(-pow((x - .455) * 50., 2.)) + .035 * exp(-pow((x - .66) * 22., 2.)) + .02 * exp(-pow((x - .36) * 26., 2.));
          float slope = abs(dFdx(e)) / max(length(vec2(dFdx(vO.x), dFdy(vO.x))), 1e-4);
          float ln = abs(vO.y + .06 - e * 1.15) / sqrt(1. + slope * slope);
          ink = mix(ink, vec3(.93,.25,.36), smoothstep(.026, .018, ln) * step(-.33, vO.y));
        }`,
    }),
  );
  side.position.set(0.42, 0.96, 0);
  side.castShadow = side.receiveShadow = true;
  b.g.add(side);
  b.box(0.5, 0.78, 0.6, navy, [-0.66, 0.82, 0]);
  b.box(0.46, 0.16, 0.56, navy, [-0.62, 1.26, 0]);
  b.box(0.54, 0.4, 0.5, navy, [-1.08, 0.62, 0]);
  b.box(0.05, 0.32, 0.42, "#cfd6e4", [-1.36, 0.6, 0]);
  b.box(0.3, 0.25, 0.62, "#9adbe6", [-0.72, 0.98, 0]);
  b.box(0.08, 0.09, 0.56, "#cfd6e4", [-1.37, 0.4, 0]);
  for (const z of [-0.2, 0.2]) b.ball(0.055, "#ffe9a0", [-1.37, 0.62, z], 1);
  for (const z of [-0.33, 0.33]) {
    b.cyl(0.035, 0.035, 0.92, "#cfd6e4", [-0.38, 1.06, z]);
    b.box(0.5, 0.05, 0.12, navy, [-1.1, 0.5, z * 0.9]);
  }
  const heart = new THREE.Shape();
  heart.moveTo(0, -0.2);
  heart.bezierCurveTo(-0.36, 0.05, -0.2, 0.3, 0, 0.13);
  heart.bezierCurveTo(0.2, 0.3, 0.36, 0.05, 0, -0.2);
  const h = b.extrude(heart, 0.05, "#ef4f6b", [0.42, 1.68, -0.03]);
  g.add(b.bake(h).g);
  const wheels = [-1.08, -0.52, 0.72, 1.06].flatMap((x) =>
    [-0.27, 0.27].map((z) => {
      const w = new Kit();
      w.cyl(0.19, 0.19, 0.13, "#221a26", [0, 0, 0], [Math.PI / 2, 0, 0], 24);
      w.cyl(0.1, 0.1, 0.145, "#cfd6e4", [0, 0, 0], [Math.PI / 2, 0, 0], 20);
      for (let i = 0; i < 5; i++) w.ball(0.018, "#221a26", [Math.cos((i / 5) * TAU) * 0.066, Math.sin((i / 5) * TAU) * 0.066, 0.075]);
      w.g.position.set(x, 0.33, z);
      g.add(w.bake().g);
      return w.g;
    }),
  );
  const smoke = new Kit();
  const puffs = Array.from({ length: 5 }, () => smoke.ball(0.1, "#fff8ec", [0, 0, 0], 0.6));
  g.add(smoke.g);
  let run = 0;
  return {
    g,
    update({ t, dt, on }) {
      run += dt * (0.25 + on * 1.9);
      move.value = -run;
      wheels.forEach((w) => (w.rotation.z = run * 3.1));
      b.g.position.y = Math.abs(Math.sin(run * 6)) * 0.018 * on;
      b.g.rotation.z = Math.sin(run * 3.7) * 0.006 * on;
      const beat = Math.pow(Math.max(Math.sin(t * 5.4), 0), 6) + 0.6 * Math.pow(Math.max(Math.sin(t * 5.4 - 0.9), 0), 8);
      h.scale.setScalar(1.15 + beat * 0.22);
      puffs.forEach((p, i) => {
        const u = (i / 5 + run * 0.32) % 1;
        p.position.set(-0.38 + u * 0.95, 1.56 + u * 0.55, 0.33 - (i % 2) * 0.66);
        p.scale.setScalar(Math.sin(u * Math.PI) * 1.15 * on + 0.001);
      });
    },
  };
};

/* ---------- 8. Mission of Hope: donations by rainbow ---------- */

const rainbow = (): Prop => {
  const k = new Kit();
  const grow = { value: 0 };
  const arcs = ["#ef3b3b", "#ff8a1f", "#ffd21f", "#2fb457", "#2f7fe0", "#7a45c9"].map(
    (c, i) => new THREE.Mesh(paint(new THREE.TorusGeometry(1.26 - i * 0.095, 0.05, 10, 72, Math.PI), c)),
  );
  const bow = new THREE.Mesh(
    merge(arcs),
    poster({
      solid: true,
      clip: true,
      uniforms: { uGrow: grow },
      head: "uniform float uGrow;",
      frag: "if (atan(vO.y, -vO.x) > uGrow * 3.1416) discard;",
    }),
  );
  bow.scale.z = 2.6;
  bow.castShadow = true;
  bow.position.set(0, 0.3, -0.25);
  k.g.add(bow);
  const hill = (x: number, z: number, r: number, h: number, c: string) => {
    const m = k.ball(1, c, [x, 0.02, z]);
    m.scale.set(r, h, r * 0.6);
  };
  hill(-0.42, -0.42, 0.72, 0.78, "#4fb24a");
  hill(0.44, -0.46, 0.66, 0.6, "#5cc457");
  hill(0, -0.2, 1.3, 0.24, "#1f6b3a");
  for (const [x, z, s] of [[-0.98, 0.18, 0.9], [-0.72, 0.02, 1.15], [0.86, 0.06, 1.1], [1.1, 0.22, 0.8]]) {
    for (let j = 0; j < 3; j++) k.add(new THREE.ConeGeometry((0.15 - j * 0.035) * s, 0.2 * s, 12), "#1f6b3a", [x, (0.2 + j * 0.12) * s, z]);
  }
  for (const s of [-1, 1]) {
    for (const [dx, dy, r] of [[0, 0.24, 0.24], [0.22, 0.19, 0.18], [-0.22, 0.18, 0.17], [0.05, 0.38, 0.17]]) k.ball(r, "#ffffff", [s * 1.1 + dx, dy + 0.08, -0.2], 0.35);
  }
  const crate = (open: boolean) => {
    const c = new Kit();
    c.box(0.36, 0.27, 0.3, "#c9824a", [0, 0.135, 0]);
    for (const h of [0.05, 0.135, 0.22]) c.box(0.38, 0.06, 0.32, "#e0a062", [0, h, 0]);
    if (open) {
      c.ball(0.08, "#ef4f6b", [-0.09, 0.3, 0.03]);
      c.cyl(0.05, 0.05, 0.15, "#1fa39a", [0.07, 0.32, 0.05]);
      c.box(0.12, 0.16, 0.06, "#f7c325", [0.01, 0.32, -0.07], [0, 0.4, 0.1]);
    }
    k.g.add(c.bake().g);
    return c.g;
  };
  [[-0.32, 0, 0.42, 0.15], [0.12, 0, 0.5, -0.2], [-0.1, 0.27, 0.45, 0.1]].forEach(([x, y, z, r], i) => {
    const c = crate(i > 0);
    c.position.set(x, y + 0.02, z);
    c.rotation.y = r;
    c.scale.setScalar(1.15);
  });
  const riders = [0, 1, 2].map((i) => crate(i !== 1));
  k.bake();
  return {
    g: k.g,
    update({ t, act }) {
      grow.value = smoothstep(act, 0.02, 0.45);
      riders.forEach((r, i) => {
        const u = (i / 3 + t * 0.085) % 1;
        const a = Math.PI * (1 - u);
        r.position.set(Math.cos(a) * 1.31, 0.3 + Math.sin(a) * 1.31, -0.25);
        r.rotation.z = a - Math.PI / 2;
        r.scale.setScalar(smoothstep(u, 0.04, 0.14) * (1 - smoothstep(u, 0.86, 0.96)) * smoothstep(act, 0.45, 0.6) * 0.85 + 0.001);
      });
    },
  };
};

const PROPS = [globe, turret, claims, classroom, bank, keyboard, semi, rainbow];

/** A ledge at every stop: rock shelf, taped number, and a small scene. */
export async function buildLedges(breathe: () => Promise<void>) {
  const group = new THREE.Group();
  const stone = poster({ color: "#b8694b", clip: true, frag: "ink = mix(ink, vec3(.90,.62,.43), smoothstep(.27,.29, vO.y));" });
  const stops = [...STOPS.experience, ...STOPS.projects];
  const build = (p: number, i: number) => {
    const work = i < STOPS.experience.length;
    const at = work ? offsetOnWall(p - 1, -2.6, 0.3) : offsetOnWall(p - 1, 2.8, -1.0);
    const g = new THREE.Group();
    const out = new THREE.Vector3(Math.cos(at.theta), 0, Math.sin(at.theta));
    g.position.copy(surface(at.theta, at.h)).addScaledVector(out, i === stops.length - 1 ? 1.4 : 1.25);
    // Mostly faces where the camera will be standing, a little along the wall.
    const view = routeTheta(p - 1) + (work ? -VIEW_ANGLE : VIEW_ANGLE);
    const face = THREE.MathUtils.lerp(at.theta, view, 0.8);
    g.rotation.y = Math.PI / 2 - face;

    const shelf = new THREE.CylinderGeometry(1.72, 0.85, 0.78, 56, 8);
    const a = shelf.attributes.position;
    for (let j = 0; j < a.count; j++) {
      const x = a.getX(j);
      const z = a.getZ(j);
      const an = Math.atan2(z, x);
      const w = 1 + 0.06 * Math.sin(an * 3 + i) + 0.045 * Math.sin(an * 7 + i * 2 + a.getY(j) * 4);
      a.setX(j, x * w);
      a.setZ(j, z * w * 0.82);
    }
    shelf.computeVertexNormals();
    const rock = new THREE.Mesh(shelf, stone);
    rock.position.y = -0.4;
    rock.castShadow = rock.receiveShadow = true;

    const tag = decal(label(String(i + 1), TAPE[i], i === 2 ? "#2a1712" : "#ffffff"), 0.46, 0.46, 0.6);
    tag.position.set(work ? 0.1 : -0.1, -0.3, 1.36);
    tag.rotation.set(0.12, 0, 0.07);

    const prop = PROPS[i]();
    prop.g.position.set(0, 0, 0.05);
    g.add(rock, tag, prop.g);
    group.add(g);
    return { p, prop, on: 0, act: 0, at: g.position.clone().setY(g.position.y + 0.75) };
  };
  const items: ReturnType<typeof build>[] = [];
  for (const [i, p] of stops.entries()) {
    items.push(build(p, i));
    await breathe();
  }

  const active = (p: number) => items.find((x) => Math.abs(p - x.p) < 0.05);
  return {
    group,
    /** How much the camera should share its attention with a ledge, and where that ledge is. */
    focus(p: number) {
      const near = items.reduce((a, b) => (Math.abs(b.p - p) < Math.abs(a.p - p) ? b : a));
      return { at: near.at, weight: 1 - smoothstep(Math.abs(near.p - p), 0.008, 0.05) };
    },
    update(p: number, t: number, dt: number, climber: THREE.Vector3, still: boolean) {
      for (const x of items) {
        const here = Math.abs(p - x.p) < 0.05;
        x.on = still ? Number(here) : damp(x.on, here ? 1 : 0, 3.5, dt);
        // Runs forward while visited, and quietly resets once out of sight.
        if (still) x.act = 1;
        else if (here) x.act = Math.min(x.act + dt / 3.6, 1);
        else if (Math.abs(p - x.p) > 0.3) x.act = p > 1.95 ? 1 : 0;
        if (Math.abs(p - x.p) < 0.3 || p > 1.95) x.prop.update({ t, dt, on: x.on, act: x.act, climber });
      }
    },
    /** Returns true if something on the current ledge reacted. */
    tap(p: number, ray: THREE.Raycaster) {
      const x = active(p);
      if (!x?.prop.hits) return false;
      const hit = ray.intersectObjects(x.prop.hits, true)[0];
      if (hit) x.prop.tap?.(hit);
      return Boolean(hit);
    },
    /** Returns true if the current ledge is one you can type on. */
    key(p: number, k: string) {
      const x = active(p);
      x?.prop.key?.(k);
      return Boolean(x?.prop.key);
    },
  };
}
