import * as THREE from "three";

// Colours are authored as finished inks, so nothing should convert them.
THREE.ColorManagement.enabled = false;

/**
 * The day, as ink. Each stop is one screen-print: a handful of flat colours.
 * `p` is journey progress: 0 mug, 1 foot of the wall, 2 summit, 3 pulled back.
 */
interface DayStop {
  p: number;
  skyTop: string;
  skyLow: string;
  ground: string;
  ridgeFar: string;
  ridgeNear: string;
  sun: string;
  cloud: string;
  shade: string;
  light: string;
  mist: string;
  sunEl: number;
  stars: number;
}

const DAY: DayStop[] = [
  { p: 0, skyTop: "#f6c65b", skyLow: "#f8dc9a", ground: "#f0b03f", ridgeFar: "#f2b866", ridgeNear: "#e8964f", sun: "#fff3cf", cloud: "#fff1d0", shade: "#6d5a80", light: "#ffffff", mist: "#f5c878", sunEl: 0.05, stars: 0 },
  { p: 0.55, skyTop: "#f7c96a", skyLow: "#fbe3ae", ground: "#eda143", ridgeFar: "#f3bd74", ridgeNear: "#e59357", sun: "#fff6dc", cloud: "#fff3d8", shade: "#6d5880", light: "#ffffff", mist: "#f5c878", sunEl: 0.16, stars: 0 },
  { p: 1.08, skyTop: "#f3cf8e", skyLow: "#fbe9c4", ground: "#e2a25c", ridgeFar: "#eec08c", ridgeNear: "#d99a72", sun: "#fffaf0", cloud: "#fff8ea", shade: "#66587f", light: "#fffaf0", mist: "#f3cf9c", sunEl: 0.3, stars: 0 },
  { p: 1.36, skyTop: "#86c5c9", skyLow: "#d9eee2", ground: "#7fb7a8", ridgeFar: "#aed6d0", ridgeNear: "#7db6b4", sun: "#fffdf0", cloud: "#ffffff", shade: "#4d6289", light: "#ffffff", mist: "#c3e3da", sunEl: 0.55, stars: 0 },
  { p: 1.64, skyTop: "#8fc4d0", skyLow: "#f6e6c6", ground: "#8fb9a4", ridgeFar: "#bcd5cb", ridgeNear: "#86b0b4", sun: "#fff6d8", cloud: "#fffaf0", shade: "#565f8d", light: "#fffaf0", mist: "#dfe5cf", sunEl: 0.4, stars: 0 },
  { p: 1.83, skyTop: "#f4a98c", skyLow: "#fbd3a0", ground: "#d8705f", ridgeFar: "#ee9a80", ridgeNear: "#d6716a", sun: "#fff0c4", cloud: "#ffdcc0", shade: "#6a4a7c", light: "#fff0dc", mist: "#f2a98a", sunEl: 0.14, stars: 0 },
  { p: 1.9, skyTop: "#f4a98c", skyLow: "#fbd3a0", ground: "#d8705f", ridgeFar: "#ee9a80", ridgeNear: "#d6716a", sun: "#fff0c4", cloud: "#ffdcc0", shade: "#6a4a7c", light: "#fff0dc", mist: "#f2a98a", sunEl: 0.1, stars: 0 },
  { p: 2, skyTop: "#1c2350", skyLow: "#5a3f7c", ground: "#2a2a5a", ridgeFar: "#3f3570", ridgeNear: "#29295a", sun: "#ff9f6b", cloud: "#6a4f8c", shade: "#3f4684", light: "#ffd9c2", mist: "#4a3a78", sunEl: -0.02, stars: 0.8 },
  { p: 3, skyTop: "#121838", skyLow: "#2f3268", ground: "#1b2148", ridgeFar: "#282d60", ridgeNear: "#1d234e", sun: "#ff9f6b", cloud: "#454a85", shade: "#3c4684", light: "#e6e2ff", mist: "#2f3268", sunEl: -0.3, stars: 1 },
];

const COLOR_KEYS = ["skyTop", "skyLow", "ground", "ridgeFar", "ridgeNear", "sun", "cloud", "shade", "light", "mist"] as const;
type ColorKey = (typeof COLOR_KEYS)[number];

const parsed = DAY.map((d) => {
  const c = {} as Record<ColorKey, THREE.Vector3>;
  for (const k of COLOR_KEYS) {
    const n = parseInt(d[k].slice(1), 16);
    c[k] = new THREE.Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  }
  return c;
});

const v3 = () => ({ value: new THREE.Vector3() });

/** Uniforms shared, by reference, with every material in the scene. */
export const shared = {
  uTime: { value: 0 },
  uSkyTop: v3(),
  uSkyLow: v3(),
  uGround: v3(),
  uRidgeFar: v3(),
  uRidgeNear: v3(),
  uSun: v3(),
  uCloud: v3(),
  uShade: v3(),
  uLight: v3(),
  uMist: v3(),
  uSunEl: { value: 0 },
  uStars: { value: 0 },
  uMistTop: { value: -40 },
};

export function setDay(p: number) {
  let i = 0;
  while (i < DAY.length - 2 && p > DAY[i + 1].p) i++;
  const a = DAY[i];
  const b = DAY[i + 1];
  const t = THREE.MathUtils.smoothstep(p, a.p, b.p);
  for (const k of COLOR_KEYS) {
    const u = shared[`u${k[0].toUpperCase()}${k.slice(1)}` as keyof typeof shared] as { value: THREE.Vector3 };
    u.value.lerpVectors(parsed[i][k], parsed[i + 1][k], t);
  }
  shared.uSunEl.value = THREE.MathUtils.lerp(a.sunEl, b.sunEl, t);
  shared.uStars.value = THREE.MathUtils.lerp(a.stars, b.stars, t);
}
