import * as THREE from "three";
import { Kit, label } from "./kit";
import { rng, TOP_Y } from "./mountain";
import { poster } from "./poster";

export const MUG_R = 10.4;
export const MUG_BOTTOM = -16;

export function buildMug(handleAz: number) {
  const g = new THREE.Group();
  const speckle = /* glsl */ `
    vec3 sp = mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6) * vO * 1.35; vec3 id = floor(sp); vec3 h = hash33(id + 11.);
    float dd = length(fract(sp) - .5 - (h - .5) * .5);
    float fl = step(.60, h.z) * smoothstep(.08 + h.x * .24, .05 + h.x * .24, dd);
    ink = mix(ink, vec3(.97,.95,.90), fl);`;
  const pts = [
    [0, MUG_BOTTOM], [9.3, MUG_BOTTOM], [9.8, MUG_BOTTOM + 0.35], [10.0, MUG_BOTTOM + 1.2],
    [10.75, 0.9], [10.98, 1.25], [10.9, 1.5], [10.65, 1.55], [10.46, 1.3], [10.4, 0.6], [10.3, -3],
  ].map(([a, b]) => new THREE.Vector2(a, b));
  const rim = /* glsl */ `
    float chip = vnoise(vO * 1.1) * .5;
    ink = mix(ink, vec3(.13,.14,.24), smoothstep(1.02, 1.06, vO.y - chip * .35));`;
  const body = new THREE.Mesh(
    new THREE.LatheGeometry(pts, 128),
    poster({ color: "#2456a6", side: THREE.DoubleSide, frag: speckle + rim }),
  );
  body.castShadow = body.receiveShadow = true;
  const curve = new THREE.CatmullRomCurve3(
    [[10.2, -1.6], [13.2, -1.3], [16.0, -3.2], [16.2, -7.4], [13.8, -11.2], [9.9, -12.4]].map(([a, b]) => new THREE.Vector3(a, b, 0)),
  );
  const handle = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.85, 14), poster({ color: "#2456a6", frag: speckle }));
  handle.scale.z = 1.25;
  handle.rotation.y = -handleAz;
  handle.castShadow = handle.receiveShadow = true;
  g.add(body, handle);
  return g;
}

export function buildCoffee(dye: THREE.IUniform, right: THREE.Vector2, up: THREE.Vector2) {
  const mat = poster({
    uniforms: { uDye: dye, uRight: { value: right }, uUp: { value: up } },
    head: "uniform sampler2D uDye; uniform vec2 uRight, uUp;",
    frag: /* glsl */ `
      vec2 cu = vec2(dot(vW.xz, uRight), dot(vW.xz, uUp)) / ${(MUG_R * 2).toFixed(2)};
      float r = length(cu);
      float m = texture2D(uDye, cu + .5).x;
      float mar = vnoise(vec3(cu * 26., uTime * .05)) * .5 + vnoise(vec3(cu * 60., 4.)) * .25;
      ink = mix(vec3(.635,.375,.205), vec3(.70,.43,.245), smoothstep(.40,.44, mar));
      // Microfoam: a few fine bubbles that never quite popped.
      vec2 bc = cu * 62.; vec3 bh = hash33(vec3(floor(bc), 5.));
      float bub = length(fract(bc) - .5 - (bh.xy - .5) * .5);
      ink = mix(ink, vec3(.84,.60,.39), step(.86, bh.z) * smoothstep(.05 + bh.x * .16, .03 + bh.x * .16, bub));
      ink = mix(ink, vec3(.86,.63,.41), smoothstep(.17,.24, m));
      ink = mix(ink, vec3(1.,.97,.915), smoothstep(.44,.52, m));
      // Crema clinging to the enamel, with bubbles.
      float edge = r + (vnoise(vec3(cu * 34., uTime * .08)) - .5) * .018;
      ink = mix(ink, vec3(.47,.255,.135), smoothstep(.470,.474, edge));
      ink = mix(ink, vec3(.97,.86,.70), smoothstep(.487,.490, edge));`,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(MUG_R + 0.02, 96).rotateX(-Math.PI / 2), mat);
  mesh.receiveShadow = true;
  return mesh;
}

/** Bracketed detection box that tracks the climber on the vision-research problem. */
export function buildDetector() {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: "#d9ff4a", transparent: true, depthTest: false });
  const W = 0.95;
  const T = 1.3;
  const L = 0.36;
  const t = 0.045;
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      const a = new THREE.Mesh(new THREE.PlaneGeometry(L, t), mat);
      a.position.set(x * (W - L / 2), y * T, 0);
      const b = new THREE.Mesh(new THREE.PlaneGeometry(t, L), mat);
      b.position.set(x * W, y * (T - L / 2), 0);
      g.add(a, b);
    }
  }
  const tag = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 0.26),
    new THREE.MeshBasicMaterial({ map: label("climber 0.98", "#d9ff4a", "#16201a", 480, 104, 62), transparent: true, depthTest: false }),
  );
  tag.position.set(-W + 0.6, T + 0.15, 0);
  g.add(tag);
  g.renderOrder = 20;
  g.traverse((o) => (o.renderOrder = 20));
  const setOpacity = (o: number) => {
    g.visible = o > 0.01;
    mat.opacity = o;
    (tag.material as THREE.MeshBasicMaterial).opacity = o;
  };
  return { g, setOpacity };
}

/** A copper lever machine that somebody, regrettably, carried up here. */
export function buildEspressoMachine() {
  const k = new Kit(false);
  const lever = new Kit(false);
  const copper = "#e07a45";
  const brass = "#f7c86a";
  const dark = "#2a2238";
  const lathe = (pts: number[][], c: string) =>
    k.add(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 48), c, [0, 0, 0]);
  lathe([[0, 0], [1.0, 0], [1.02, 0.12], [0.88, 0.22], [0.8, 0.42], [0, 0.42]], brass);
  lathe([[0.62, 0.4], [0.66, 0.5], [0.66, 2.0], [0.62, 2.08]], copper);
  for (const y of [0.52, 1.24, 1.98]) k.add(new THREE.TorusGeometry(0.67, 0.045, 10, 48), brass, [0, y, 0], [Math.PI / 2, 0, 0]);
  const dome = new THREE.SplineCurve([[0.72, 2.06], [0.76, 2.14], [0.71, 2.36], [0.55, 2.59], [0.3, 2.75], [0.12, 2.82], [0.1, 2.92], [0, 2.94]].map(([a, b]) => new THREE.Vector2(a, b)));
  lathe(dome.getPoints(40).map((v) => [Math.max(v.x, 0), v.y]), copper);
  k.add(new THREE.TorusGeometry(0.75, 0.05, 10, 48), brass, [0, 2.1, 0], [Math.PI / 2, 0, 0]);
  k.ball(0.13, brass, [0, 3.02, 0]);
  // Spread wings, because every machine like this has an eagle.
  for (const s of [-1, 1]) {
    const w = new THREE.Shape();
    w.moveTo(0, 0);
    w.quadraticCurveTo(0.22, 0.34, 0.62, 0.4);
    w.lineTo(0.5, 0.26);
    w.lineTo(0.54, 0.16);
    w.lineTo(0.38, 0.1);
    w.lineTo(0.36, 0);
    w.lineTo(0.14, -0.1);
    w.closePath();
    const m = k.add(new THREE.ExtrudeGeometry(w, { depth: 0.05, bevelEnabled: false }), brass, [0, 3.08, -0.02]);
    m.scale.x = s;
    (m.material as THREE.Material).side = THREE.DoubleSide;
  }
  k.ball(0.09, brass, [0, 3.24, 0.04]);
  k.add(new THREE.ConeGeometry(0.035, 0.11, 8), copper, [0, 3.24, 0.15], [Math.PI / 2, 0, 0]);
  // Pressure gauge
  k.cyl(0.21, 0.21, 0.08, brass, [0, 1.62, 0.67], [Math.PI / 2, 0, 0], 28);
  k.add(new THREE.CircleGeometry(0.165, 28), "#fff6df", [0, 1.62, 0.715], [0, 0, 0], 1);
  k.box(0.025, 0.14, 0.012, "#ef4f6b", [0.035, 1.66, 0.725], [0, 0, -0.6], 1);
  // Group head, portafilter, lever
  k.cyl(0.17, 0.2, 0.3, brass, [0, 1.12, 0.82]);
  k.cyl(0.24, 0.22, 0.12, dark, [0, 0.94, 0.86]);
  k.cyl(0.05, 0.065, 0.56, dark, [0, 0.92, 1.26], [Math.PI / 2 + 0.12, 0, 0]);
  lever.cyl(0.035, 0.035, 0.95, brass, [0, 0.47, 0]);
  lever.ball(0.085, dark, [0, 0.98, 0]);
  lever.g.position.set(0, 1.24, 0.9);
  k.g.add(lever.g);
  // The shot, falling into the cup.
  const shot = k.cyl(0.022, 0.018, 0.32, "#7a4022", [0, 0.76, 0.9], undefined, 8);
  // Steel jug, for the milk.
  k.add(new THREE.LatheGeometry([[0, 0], [0.2, 0], [0.22, 0.05], [0.15, 0.3], [0.17, 0.4], [0.15, 0.4], [0.13, 0.3]].map(([a, b]) => new THREE.Vector2(a, b)), 28), "#cfd6e4", [-0.98, 0, 0.95]);
  k.cyl(0.14, 0.14, 0.02, "#fff8ec", [-0.98, 0.35, 0.95]);
  k.add(new THREE.TorusGeometry(0.11, 0.022, 8, 18), "#cfd6e4", [-1.17, 0.2, 0.95]);
  // Steam wands
  for (const s of [-1, 1]) {
    k.cyl(0.03, 0.03, 0.72, brass, [s * 0.78, 0.95, 0.42], [0.1, 0, s * 0.22]);
    k.ball(0.09, dark, [s * 0.72, 1.36, 0.34]);
  }
  k.cyl(0.36, 0.4, 0.08, dark, [0, 0.44, 0.92]);
  k.cyl(0.11, 0.08, 0.16, "#ffffff", [0, 0.56, 0.9]);
  k.cyl(0.3, 0.42, 0.42, brass, [0, 0.21, 0.88]);
  k.g.position.y = TOP_Y + 0.1;
  /** Pull, pour, release, on a seven second loop. */
  const update = (t: number) => {
    const c = (t % 7) / 7;
    const pull = THREE.MathUtils.smoothstep(c, 0.05, 0.2) * (1 - THREE.MathUtils.smoothstep(c, 0.65, 0.95));
    lever.g.rotation.x = 0.3 + pull * 1.15;
    shot.visible = pull > 0.35;
  };
  update(3);
  return { g: k.g, update };
}

/** Breakfast: a croissant and some spilled beans, on the table beside the mug. */
export function buildTable(screenRight: number) {
  const g = new THREE.Group();
  const shadows = new THREE.Group();
  const dark = new THREE.MeshBasicMaterial({ color: "#8f6335" });
  g.add(shadows);
  const at = (across: number, away: number) => {
    // Hero view: `across` is to the right of the mug, `away` is up the screen.
    const c = Math.cos(screenRight);
    const s = Math.sin(screenRight);
    return new THREE.Vector3(c * across + s * away, 0, s * across - c * away);
  };

  const crust = poster({
    color: "#e39a45",
    frag: "ink = mix(ink, vec3(.70,.37,.13), smoothstep(.50,.56, vnoise(vO * vec3(2.,5.,2.) + 7.)) * .75); ink = mix(ink, vec3(.98,.76,.42), smoothstep(.74,.78, vnoise(vO * 3.)));",
  });
  const croissant = new THREE.Group();
  const flat = new THREE.Group();
  const n = 7;
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * 2 - 1;
    const a = t * 1.3;
    const fat = 1.85 * Math.pow(1 - t * t * 0.8, 0.75);
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), crust);
    m.position.set(Math.sin(a) * 2.9, fat * 0.7, -Math.cos(a) * 2.9 + 2);
    m.rotation.y = -a;
    m.scale.set(1.02 - Math.abs(t) * 0.25, fat * 0.85, fat);
    m.castShadow = m.receiveShadow = true;
    croissant.add(m);
    const s = new THREE.Mesh(m.geometry, dark);
    s.position.copy(m.position).setY(0);
    s.rotation.copy(m.rotation);
    s.scale.copy(m.scale).setY(0.01);
    flat.add(s);
  }
  for (const o of [croissant, flat]) {
    o.position.copy(at(21.5, 7));
    o.rotation.y = 0.75;
  }
  croissant.position.y = 0.04;
  g.add(croissant);
  shadows.add(flat);

  const spots = [[15.5, 10.5], [16.4, 12.6], [18.2, 14.2], [14.2, 13.4], [21, -2.4], [22.8, -4], [20.2, -5.2], [25, -1.6], [17.8, -10.6], [16, -12.4], [13.6, -13.6], [26, 1.4], [11.8, 15.4], [27.6, 8.6]];
  const geo = new THREE.SphereGeometry(1, 20, 14);
  const beanMat = poster({
    color: "#6b3a20",
    frag: "ink = mix(ink, vec3(.17,.075,.045), smoothstep(.13,.09, abs(vO.z + sin(vO.x * 2.6) * .13)) * step(.0, vO.y));",
  });
  const beans = new THREE.InstancedMesh(geo, beanMat, spots.length);
  const beanShadows = new THREE.InstancedMesh(geo, dark, spots.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  spots.forEach(([x, y], i) => {
    const s = 0.62 + rng() * 0.16;
    q.setFromEuler(new THREE.Euler((rng() - 0.5) * 0.5, rng() * 6.28, (rng() - 0.5) * 0.4));
    beans.setMatrixAt(i, m.compose(at(x, y).setY(0.4), q, new THREE.Vector3(s * 1.35, s * 0.72, s)));
    q.setFromEuler(new THREE.Euler(0, new THREE.Euler().setFromQuaternion(q, "YXZ").y, 0));
    beanShadows.setMatrixAt(i, m.compose(at(x, y), q, new THREE.Vector3(s * 1.35, 0.01, s)));
  });
  beans.frustumCulled = beanShadows.frustumCulled = false;
  g.add(beans);
  shadows.add(beanShadows);
  g.position.y = MUG_BOTTOM + 0.05;
  return { g, shadows, dark };
}
