import * as THREE from "three";
import { Climber } from "./climber";
import { Fluid, pourName } from "./fluid";
import { buildLedges } from "./ledges";
import { buildMountain, routeTheta, TOP_Y } from "./mountain";
import { type Brew, buildCoffee, buildDetector, buildEspressoMachine, buildMug, buildTable, MUG_BOTTOM, MUG_R } from "./props";
import { buildClouds, buildGroundShadow, buildSky, buildSteam } from "./sky";

export const HERO_AZ = -0.35;
export const END_AZ = routeTheta(1);

/** Longest the page may go without a chance to paint or respond, in ms. */
const SLICE = 10;

/** Hands the thread back to the browser whenever a slice of time is used up. */
export function pacer() {
  let since = performance.now();
  return async () => {
    if (performance.now() - since < SLICE) return;
    await new Promise((r) => setTimeout(r));
    since = performance.now();
  };
}

/**
 * Builds everything in the scene, a slice at a time, so the page stays alive on
 * slow phones. The order matters: several builders draw from the same seeded
 * random sequence. `progress` runs from 0 to 1.
 */
export async function assemble(gl: THREE.WebGLRenderer, small: boolean, progress: (x: number) => void) {
  const breathe = pacer();
  const step = async (x: number) => {
    progress(x);
    await breathe();
  };
  const right = new THREE.Vector2(Math.sin(HERO_AZ), -Math.cos(HERO_AZ));
  const up = new THREE.Vector2(-Math.cos(HERO_AZ), -Math.sin(HERO_AZ));
  const dye: THREE.IUniform = { value: null };
  const brew: Brew = { uMilk: { value: 2 }, uPour: { value: 0 } };

  const sky = buildSky(gl);
  const ground = buildGroundShadow(MUG_R, MUG_BOTTOM);
  const steam = buildSteam(3.2, 5.2);
  const detector = buildDetector();
  await step(0.05);
  const ledges = await buildLedges(breathe);
  await step(0.45);
  const machine = buildEspressoMachine();
  await step(0.55);
  const table = buildTable(HERO_AZ - Math.PI / 2);
  const mug = buildMug(HERO_AZ - Math.PI / 2 + 0.42);
  await step(0.6);
  const fluid = new Fluid(gl, pourName(gl), small ? 768 : 1024);
  const coffee = buildCoffee(dye, right, up, brew);
  await step(0.7);
  const clouds = buildClouds(small ? 14 : 22);
  const peak = await buildMountain(small ? 0.6 : 1, breathe);
  await step(0.95);

  const facing = new THREE.Vector3(Math.cos(END_AZ), 0, Math.sin(END_AZ));
  const screenRight = new THREE.Vector3(Math.sin(END_AZ), 0, -Math.cos(END_AZ));
  const spot = new THREE.Vector3(0, TOP_Y + 0.1, 0).addScaledVector(screenRight, -1.42).addScaledVector(facing, 0.75);
  const climber = new Climber({ pos: spot, facing });
  machine.g.position.addScaledVector(screenRight, 0.85).addScaledVector(facing, -0.35);
  machine.g.rotation.y = Math.atan2(facing.x, facing.z) - 0.25;
  steam.mesh.position.copy(machine.g.position).setY(TOP_Y + 2.9);
  /** Everything that rises out of the coffee together. */
  const rock = new THREE.Group();
  rock.add(peak, climber.holds, climber.group, ledges.group, machine.g, steam.mesh);
  await step(1);

  return { right, up, dye, brew, sky, ground, steam, detector, ledges, machine, table, mug, fluid, coffee, clouds, peak, climber, rock };
}

export type Parts = Awaited<ReturnType<typeof assemble>>;
