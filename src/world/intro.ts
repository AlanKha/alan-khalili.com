import * as THREE from "three";
import { Kit } from "./kit";
import { buildMachine, FEET_Y, SPOUT_X, SPOUT_Y } from "./machine";
import { mixPose, type Pose } from "./pose";
import type { Brew } from "./props";
import { poster } from "./poster";
import { buildSteam } from "./sky";

const { clamp, lerp, smoothstep } = THREE.MathUtils;

/** Seconds at which each shot starts. The last one lands on the hero. */
const PULL = 0.35;
const SHOT = 1.0;
const FILL = 2.0;
const MILK = 3.7;
/** The name starts to pour while the camera is still rising. */
export const NAME_AT = 5.0;
const END = 5.8;

const STEEL = "#cfd6e4";

/**
 * The opening: a flick of the paddle, a double shot into the mug, then a cut to the table
 * where the milk goes in and the camera rises into the hero. It uses the hero's
 * own mug and coffee, so the last frame of the film is the first of the site.
 */
export class Intro {
  g = new THREE.Group();
  t = 0;
  private machine = buildMachine();
  private shadow = new THREE.Group();
  private shots: THREE.Mesh[];
  private jug = new Kit(false);
  private milk: THREE.Mesh;
  private steam = buildSteam(17, 26);

  constructor(
    private az: number,
    private coffee: THREE.Mesh,
    private brew: Brew,
    dark: THREE.Material,
  ) {
    // Local z faces the camera and local x is screen right.
    this.g.rotation.y = Math.atan2(Math.cos(az), Math.sin(az));
    // Liquids hang from their spout, so they can be stretched downwards.
    const hang = (r: number, c: string, glow: number) => {
      const s = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r * 0.8, 1, 16, 12).translate(0, -0.5, 0),
        poster({ color: c, glow, frag: "ink *= .92 + .16 * vnoise(vec3(vO.x * 3., vW.y * .5 + uTime * 14., 2.));" }),
      );
      s.castShadow = true;
      return s;
    };
    this.shots = [-SPOUT_X, SPOUT_X].map((x) => {
      const s = hang(0.42, "#8a4a22", 0.35);
      s.position.set(x, SPOUT_Y, 0);
      this.machine.g.add(s);
      return s;
    });

    // Milk jug. Its origin is the lip, so it pours from a fixed point.
    const j = this.jug;
    const body: [number, number, number] = [-5.6, -12.4, 0];
    const spin = (pts: number[][]) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 72);
    j.add(spin([[0, 0], [6.4, 0], [6.8, 0.8], [6.5, 4], [4.7, 9], [4.9, 12.6], [5.2, 13], [4.8, 12.8], [4.5, 9]]), STEEL, body);
    const lip = new THREE.Shape([[-2.2, 0], [2.2, 0], [0.7, 2.7], [-0.7, 2.7]].map(([a, b]) => new THREE.Vector2(a, b)));
    j.extrude(lip, 0.35, STEEL, [-1.9, -0.3, 0], [Math.PI / 2, 0, -Math.PI / 2]);
    j.add(new THREE.TorusGeometry(4, 0.7, 12, 32, Math.PI * 1.15), STEEL, [-10.4, -6.4, 0], [0, 0, Math.PI * 0.43]);
    this.milk = hang(0.75, "#fff8ec", 0.8);

    // The machine's shadow is the machine itself, pressed flat onto the table.
    this.machine.g.children.forEach((c) => {
      const flat = c.clone();
      flat.traverse((o) => {
        if (o instanceof THREE.Mesh) o.material = dark;
        o.castShadow = o.receiveShadow = false;
      });
      if (!this.shots.includes(c as THREE.Mesh)) this.shadow.add(flat);
    });
    this.shadow.matrixAutoUpdate = false;

    this.g.add(this.machine.g, this.shadow, j.g, this.milk, this.steam.mesh);
    this.update(0);
  }

  get done() {
    return this.t >= END;
  }

  /** The table is laid only once the film has cut away from the machine. */
  get atTable() {
    return this.t >= MILK;
  }

  update(dt: number) {
    this.t += dt;
    const t = this.t;
    const pull = smoothstep(t, PULL, SHOT);
    this.machine.g.visible = this.shadow.visible = !this.atTable;
    this.machine.pull(pull, t);

    // Espresso to a little over half, milk to the top.
    const level = lerp(-11, -3.4, clamp((t - SHOT - 0.15) / (MILK - SHOT - 0.15), 0, 1)) + 3.4 * smoothstep(t, MILK + 0.2, NAME_AT);
    this.coffee.position.y = level;
    // The mug narrows towards the bottom.
    this.coffee.scale.setScalar(level < -0.6 ? 1 + 0.047 * level * 0.4 : 1);

    const fall = clamp((t - SHOT) / 0.22, 0, 1) ** 2;
    this.shots.forEach((s, i) => {
      s.visible = fall > 0;
      s.scale.set(1 + Math.sin(t * 23 + i) * 0.08, Math.max(fall * (SPOUT_Y - level), 0.01), 1);
    });

    const tip = smoothstep(t, MILK - 0.25, MILK + 0.2) * (1 - smoothstep(t, NAME_AT - 0.35, NAME_AT + 0.05));
    const away = smoothstep(t, NAME_AT - 0.3, NAME_AT + 0.35);
    const lipY = 12.5 + away * 16;
    this.jug.g.visible = this.atTable && away < 1;
    this.jug.g.position.set(-1.6 - away * 34, lipY, 0);
    this.jug.g.rotation.z = lerp(-0.35, -1.12, tip);
    const start = clamp((t - MILK - 0.02) / 0.2, 0, 1) ** 2;
    const stop = clamp((t - (NAME_AT - 0.3)) / 0.18, 0, 1) ** 2;
    const top = lerp(12.3, level, stop);
    this.milk.visible = start > 0 && stop < 1;
    this.milk.position.set(-1.4, top, 0);
    this.milk.scale.set(1, Math.max((top - level) * start, 0.01), 1);

    this.brew.uMilk.value = 1.75 * clamp((t - MILK - 0.2) / 1.15, 0, 1) ** 1.4;
    this.brew.uPour.value = this.atTable ? 0 : fall;
    this.steam.mesh.position.y = level + 1.5;
    this.steam.uAmt.value = 0.45 * smoothstep(t, SHOT + 0.3, SHOT + 1.2) * (1 - smoothstep(t, MILK + 0.2, NAME_AT - 0.3));
  }

  /** Casts the flat shadow away from the light, given its bearing and height. */
  light(bearing: number, high: number) {
    const reach = -1 / Math.tan(high);
    const [wx, wz] = [Math.cos(bearing) * reach, Math.sin(bearing) * reach];
    const [c, d] = [Math.cos(this.g.rotation.y), Math.sin(this.g.rotation.y)];
    const [x, z] = [wx * c - wz * d, wx * d + wz * c];
    this.shadow.matrix.set(1, x, 0, -FEET_Y * x, 0, 0, 0, FEET_Y - 0.1, 0, z, 1, -FEET_Y * z, 0, 0, 0, 1);
  }

  /** `fit` gives the distance at which a width and height fill the screen. */
  pose(hero: Pose, fit: (w: number, h: number) => number, narrow: boolean): Pose {
    const t = this.t;
    const at = (y: number) => new THREE.Vector3(0, y, 0);
    if (t < FILL) {
      const k = smoothstep(t, 0, FILL + 0.6);
      return {
        target: new THREE.Vector3(0, lerp(9, 12, k), 0), az: this.az + lerp(0.62, 0.46, k), el: lerp(0.2, 0.16, k),
        dist: fit(narrow ? 50 : 96, 84) * lerp(1.06, 0.84, k), sx: narrow ? 0 : 0.06, sy: 0,
      };
    }
    if (t < MILK) {
      const k = (t - FILL) / (MILK - FILL);
      return {
        target: at(2.4), az: this.az + lerp(0.3, 0.12, k), el: lerp(0.5, 0.58, k),
        dist: fit(narrow ? 23 : 34, 25) * lerp(1, 0.9, k), sx: 0, sy: 0,
      };
    }
    const table: Pose = { target: at(2), az: this.az - 0.32, el: 0.56, dist: fit(narrow ? 27 : 46, 36), sx: 0, sy: 0 };
    return mixPose(table, hero, smoothstep(t, MILK + 0.35, END));
  }

  /** Leaves the mug exactly as the hero expects it. */
  finish() {
    this.t = END;
    this.coffee.position.y = 0;
    this.coffee.scale.setScalar(1);
    this.brew.uMilk.value = 2;
    this.brew.uPour.value = 0;
    this.g.removeFromParent();
    this.g.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    });
  }
}
