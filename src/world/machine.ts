import * as THREE from "three";
import { Kit, type V } from "./kit";

const { lerp } = THREE.MathUtils;

const ENAMEL = "#e2473f";
const STEEL = "#d5dbe6";
const STEEL_LOW = "#aab4c6";
const DARK = "#2a2238";
const WOOD = "#b9743d";
const PAPER = "#fff6df";

/** Heights that matter to anything put under the group. */
export const TRAY_Y = -16;
export const SPOUT_Y = 7.2;
export const SPOUT_X = 2.2;
export const FEET_Y = -29;

/**
 * A modern single-group machine in the spirit of the Linea Mini. The group hangs
 * over the origin, +z faces whoever is making the coffee, and a mug standing on
 * the tray has its base at TRAY_Y.
 */
export function buildMachine() {
  const k = new Kit(false);
  const lathe = (pts: number[][], c: string, p: V) =>
    k.add(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 48), c, p);

  // Steel body: boiler housing on top, splashback, and the drip tray base.
  k.box(62, 28, 42, STEEL, [0, 29, -30]);
  k.box(60, 34, 28, STEEL_LOW, [0, -1, -37]);
  k.box(62, 9, 65, STEEL, [0, -20.8, -17.5]);
  k.box(55, 0.6, 34, DARK, [0, -16.35, -3], undefined, 0);
  for (let i = 0; i < 15; i++) k.box(1.3, 0.5, 33, STEEL, [lerp(-25.5, 25.5, i / 14), -16.2, -3]);

  // Enamel side panels, with the cut-away that makes the profile.
  const side = new THREE.Shape();
  side.moveTo(17, -26);
  side.lineTo(17, -18.5);
  side.quadraticCurveTo(17, -16, 14, -16);
  side.lineTo(-12, -16);
  side.quadraticCurveTo(-21, -16, -21, -7);
  side.lineTo(-21, 3);
  side.quadraticCurveTo(-21, 12, -12, 13);
  side.quadraticCurveTo(-6, 14, -6, 19);
  side.lineTo(-8.5, 41);
  side.quadraticCurveTo(-9, 45, -13, 45);
  side.lineTo(-49, 45);
  side.quadraticCurveTo(-53, 45, -53, 41);
  side.lineTo(-53, -23);
  side.quadraticCurveTo(-53, -26, -50, -26);
  side.closePath();
  const panel = new THREE.ExtrudeGeometry(side, { depth: 2.4, bevelEnabled: true, bevelSize: 0.5, bevelThickness: 0.5, bevelSegments: 3, curveSegments: 14 });
  // The profile is drawn as (z, y), so turn it to face sideways.
  panel.rotateY(-Math.PI / 2);
  for (const x of [-31, 33.4]) k.add(panel, ENAMEL, [x, 0, 0]);
  for (const x of [-25, 25]) for (const z of [-44, 9]) k.cyl(3, 2.5, 4, DARK, [x, -27, z]);

  // Cup rail and a few warm cups.
  const rail = new THREE.CatmullRomCurve3(
    [[-29, -12], [29, -12], [29, -48], [-29, -48]].map(([x, z]) => new THREE.Vector3(x, 49, z)), true, "catmullrom", 0.08,
  );
  k.add(new THREE.TubeGeometry(rail, 120, 0.65, 10, true), STEEL, [0, 0, 0]);
  for (const x of [-28.5, 0, 28.5]) for (const z of [-12, -48]) k.cyl(0.55, 0.55, 6, STEEL, [x, 46, z], undefined, 10);
  const cup = [[3, 0], [4.4, 3], [5, 7.4], [4.5, 7.4], [0, 7.4]];
  ([[-20, -20, "#ffffff"], [-8.5, -21, "#ffffff"], [3, -20, "#2456a6"], [14.5, -21, "#ffffff"], [-14, -32, "#ffffff"], [9, -32, "#f7c325"]] as const).forEach(([x, z, c]) => {
    lathe(cup, c, [x, 43.2, z]);
  });

  // Gauges: pump on the left, boiler on the right.
  const needles = [-19, 19].map((x) => {
    k.cyl(6, 6, 2.4, STEEL_LOW, [x, 31, -8.6], [Math.PI / 2, 0, 0], 44);
    k.add(new THREE.CircleGeometry(5, 44), PAPER, [x, 31, -7.35], [0, 0, 0], 1);
    for (let i = 0; i < 7; i++) {
      const a = lerp(-2.2, 2.2, i / 6);
      k.box(0.42, 1.1, 0.1, i > 4 ? ENAMEL : DARK, [x + Math.sin(a) * 4, 31 + Math.cos(a) * 4, -7.3], [0, 0, -a], 1);
    }
    k.cyl(0.8, 0.8, 0.5, DARK, [x, 31, -7.1], [Math.PI / 2, 0, 0]);
    return k.add(new THREE.BoxGeometry(0.5, 4, 0.1).translate(0, 1.4, 0), ENAMEL, [x, 31, -7.2], [0, 0, 0], 1);
  });
  const lamp = k.ball(0.95, "#7dffb0", [0, 38, -8.8], 1);

  // Saturated group: one solid piece of steel growing out of the front.
  k.cyl(6.6, 7.4, 12, STEEL, [0, 21, -6], [Math.PI / 2, 0, 0], 44);
  k.cyl(7.2, 7.2, 10.5, STEEL, [0, 21, 0], undefined, 48);
  k.cyl(7.9, 7.9, 1.8, STEEL_LOW, [0, 16, 0], undefined, 48);
  k.cyl(5.6, 7.2, 1.6, STEEL, [0, 27, 0], undefined, 48);
  k.cyl(3.4, 3.4, 2.4, DARK, [0, 28.8, 0], undefined, 36);
  const paddle = new Kit(false);
  paddle.box(9, 1.3, 2.6, STEEL_LOW, [3.4, 0, 0]);
  paddle.box(11, 2.2, 4, WOOD, [12, 0.1, 0]);
  paddle.g.position.set(0, 30.4, 0);
  k.g.add(paddle.bake().g);

  // Portafilter with a wooden handle, and a twin spout.
  k.cyl(6.9, 6.1, 4, STEEL, [0, 13.2, 0], undefined, 48);
  k.cyl(1.1, 1.5, 6, STEEL, [8.6, 13.2, 1.6], [0, -0.18, Math.PI / 2], 24);
  k.cyl(1.6, 2.2, 14, WOOD, [18, 13.2, 3.3], [0, -0.18, Math.PI / 2], 24);
  k.ball(2.2, WOOD, [24.9, 13.2, 4.56]);
  k.cyl(1.7, 1.4, 2.6, DARK, [0, 10.4, 0], undefined, 24);
  for (const s of [-1, 1]) k.cyl(0.95, 0.75, 3.8, DARK, [s * 1.5, 8.7, 0], [0, 0, s * 0.42], 20);

  // Steam wand on the left, hot water on the right, a knob for each.
  const tube = (pts: V[], r: number) =>
    k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 40, r, 12), STEEL, [0, 0, 0]);
  tube([[-24, 17, -7], [-24.5, 15, -2], [-25, 6, 1], [-26, -9, 4]], 0.85);
  k.cyl(1.25, 1.25, 6, DARK, [-25.15, 3, 1.8], [-0.2, 0, -0.06], 16);
  k.ball(1.1, STEEL_LOW, [-26, -9, 4]);
  tube([[21, 17, -7], [21, 15, -3], [21, 9, -2]], 0.8);
  for (const x of [-24, 24]) k.cyl(3, 3.3, 3.4, DARK, [x, 21, -7.6], [Math.PI / 2, 0, 0], 28);

  k.bake(...needles, lamp);

  /** 0 to 1: the paddle swings across and the pump gauge comes up. */
  const pull = (amount: number, t: number) => {
    paddle.g.rotation.y = lerp(-0.35, -2.55, amount);
    needles[0].rotation.z = lerp(2.1, -0.9, amount) + Math.sin(t * 31) * 0.05 * amount;
    needles[1].rotation.z = 0.5 + Math.sin(t * 1.7) * 0.04;
    lamp.visible = amount > 0.5;
  };
  pull(0, 0);
  return { g: k.g, pull };
}
