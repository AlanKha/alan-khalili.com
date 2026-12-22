import * as THREE from "three";
import { Kit, label } from "./kit";
import { buildMachine, FEET_Y, SPOUT_X, SPOUT_Y, TRAY_Y } from "./machine";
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

/** How far along the drink is. */
export interface Brew {
  /** How far the milk has spread from the middle: 0 is espresso, 2 is a latte. */
  uMilk: THREE.IUniform<number>;
  /** 0 to 1: espresso landing in the cup. */
  uPour: THREE.IUniform<number>;
}

export function buildCoffee(dye: THREE.IUniform, right: THREE.Vector2, up: THREE.Vector2, brew: Brew) {
  const mat = poster({
    uniforms: { uDye: dye, uRight: { value: right }, uUp: { value: up }, ...brew },
    head: "uniform sampler2D uDye; uniform vec2 uRight, uUp; uniform float uMilk, uPour;",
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
      // Before the milk: espresso, tiger-striped, rippling where it lands.
      if (uMilk < 1.7) {
        float str = vnoise(vec3(cu * vec2(9., 22.) + vnoise(vec3(cu * 7., uTime * .3)) * 3., uTime * .25));
        vec3 esp = mix(vec3(.33,.155,.075), vec3(.52,.265,.115), smoothstep(.40,.46, str));
        esp = mix(esp, vec3(.70,.40,.19), smoothstep(.66,.71, str));
        float hit = min(length(cu - vec2(.105, 0.)), length(cu + vec2(.105, 0.)));
        float rip = smoothstep(.55,.75, sin(hit * 115. - uTime * 17.)) * smoothstep(.17, .02, hit);
        esp = mix(esp, vec3(.80,.50,.26), rip * uPour);
        float reach = uMilk - r * 2. - (vnoise(vec3(cu * 8., uTime * .6)) - .5) * .62;
        esp = mix(esp, vec3(1.,.97,.915), smoothstep(-.05,-.03, reach) * step(.001, uMilk));
        ink = mix(esp, mix(ink, vec3(1.,.97,.915), smoothstep(.20,.17, reach) * step(uMilk, 1.65)), smoothstep(.0,.02, reach) * step(.001, uMilk));
      }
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

const MACHINE_SCALE = 0.042;

/** The espresso machine that somebody, regrettably, carried up here. */
export function buildEspressoMachine() {
  const { g: body, pull } = buildMachine();
  const k = new Kit(false);
  const cup = k.add(
    new THREE.LatheGeometry([[0, 0], [3.4, 0], [4.8, 4], [5.4, 9], [4.9, 9], [4.3, 5]].map(([a, b]) => new THREE.Vector2(a, b)), 32),
    "#ffffff", [0, TRAY_Y, 0],
  );
  k.cyl(4.6, 4.6, 0.4, "#a45f35", [0, TRAY_Y + 7, 0], undefined, 32);
  const top = cup.position.y + 7;
  const shots = [-SPOUT_X, SPOUT_X].map((x) => k.cyl(0.45, 0.38, SPOUT_Y - top, "#7a4022", [x, (SPOUT_Y + top) / 2, 0], undefined, 10));
  // Steel jug, for the milk.
  k.add(new THREE.LatheGeometry([[0, 0], [5.2, 0], [5.6, 1], [4, 8], [4.4, 11], [4, 11], [3.6, 8]].map(([a, b]) => new THREE.Vector2(a, b)), 32), "#cfd6e4", [-17, TRAY_Y, 7]);
  k.cyl(3.7, 3.7, 0.4, "#fff8ec", [-17, TRAY_Y + 9, 7], undefined, 28);
  k.add(new THREE.TorusGeometry(3, 0.6, 8, 20), "#cfd6e4", [-22.3, TRAY_Y + 5.6, 7]);

  k.bake(...shots);

  const g = new THREE.Group();
  const inner = new THREE.Group();
  inner.add(body, k.g);
  inner.scale.setScalar(MACHINE_SCALE);
  // Stand it on its feet, centred on its footprint.
  inner.position.set(0, -FEET_Y * MACHINE_SCALE, 18 * MACHINE_SCALE);
  g.add(inner);
  g.position.y = TOP_Y + 0.08;
  /** Paddle across, pour, paddle back, on a seven second loop. */
  const update = (t: number) => {
    const c = (t % 7) / 7;
    const on = THREE.MathUtils.smoothstep(c, 0.05, 0.14) * (1 - THREE.MathUtils.smoothstep(c, 0.72, 0.82));
    pull(on, t);
    shots.forEach((s) => (s.visible = on > 0.6));
  };
  update(3);
  return { g, update };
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
