import * as THREE from "three";
import { Climber } from "./climber";
import { drawName, Fluid } from "./fluid";
import { Intro, NAME_AT } from "./intro";
import { buildLedges, VIEW_ANGLE } from "./ledges";
import { buildMountain, H, routeH, routeTheta, TOP_Y } from "./mountain";
import { setDay, shared } from "./palette";
import { mixPose, type Pose } from "./pose";
import { buildCoffee, buildDetector, buildEspressoMachine, buildMug, buildTable, MUG_BOTTOM, MUG_R } from "./props";
import { buildClouds, buildGroundShadow, buildSky, buildSteam } from "./sky";
import { STOPS } from "./stops";

const { clamp, lerp, smoothstep, damp } = THREE.MathUtils;

const HERO_AZ = -0.35;
const END_AZ = routeTheta(1);
const FINALE_AZ = END_AZ + 0.55;

export interface WorldEvents {
  /** Called every frame the journey moves. */
  onProgress(p: number): void;
  /** The opening film finished or was skipped. */
  onIntroEnd(): void;
}

export class World {
  private gl: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(34, 1, 0.5, 700);
  private sun = new THREE.DirectionalLight(0xffffff, Math.PI);
  private rock = new THREE.Group();
  private climber: Climber;
  private fluid: Fluid;
  private dye: THREE.IUniform = { value: null };
  private brew = { uMilk: { value: 2 }, uPour: { value: 0 } };
  private intro: Intro | null = null;
  private sky = buildSky();
  private clouds: ReturnType<typeof buildClouds>;
  private ground = buildGroundShadow(MUG_R, MUG_BOTTOM);
  private steam = buildSteam(3.2, 5.2);
  private detector = buildDetector();
  private ledges = buildLedges();
  private machine = buildEspressoMachine();
  private table = buildTable(HERO_AZ - Math.PI / 2);
  private peak: THREE.Mesh;
  private coffee: THREE.Mesh;
  private chalk: { pts: THREE.Points; vel: Float32Array; life: Float32Array; next: number };

  private stops: { y: number; p: number }[] = [];
  private p = 0;
  private lastP = -1;
  private idle = 0;
  private time = 0;
  private last = 0;
  private raf = 0;
  private ndc = new THREE.Vector2();
  private look = new THREE.Vector2();
  private ray = new THREE.Raycaster();
  private stirAt: THREE.Vector2 | null = null;
  private right = new THREE.Vector2(Math.sin(HERO_AZ), -Math.cos(HERO_AZ));
  private up = new THREE.Vector2(-Math.cos(HERO_AZ), -Math.sin(HERO_AZ));
  private w = 1;
  private h = 1;
  private dpr: number;
  private slow = 0;
  private watched = 0;
  private narrow = false;
  private reduce: boolean;
  private abort = new AbortController();
  private observer: ResizeObserver;
  private born = -1;
  private typedAt = -10;

  constructor(
    private canvas: HTMLCanvasElement,
    private events: WorldEvents,
    withIntro = false,
  ) {
    this.reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const small = Math.min(innerWidth, innerHeight) < 700;
    this.dpr = Math.min(devicePixelRatio, small ? 1.75 : 2);
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;

    this.fluid = new Fluid(this.gl, drawName(1024), small ? 768 : 1024);
    this.coffee = buildCoffee(this.dye, this.right, this.up, this.brew);
    this.clouds = buildClouds(small ? 14 : 22);
    this.peak = buildMountain(small ? 0.6 : 1);

    const facing = new THREE.Vector3(Math.cos(END_AZ), 0, Math.sin(END_AZ));
    const screenRight = new THREE.Vector3(Math.sin(END_AZ), 0, -Math.cos(END_AZ));
    const spot = new THREE.Vector3(0, TOP_Y + 0.1, 0).addScaledVector(screenRight, -1.42).addScaledVector(facing, 0.75);
    this.climber = new Climber({ pos: spot, facing });
    const machine = this.machine.g;
    machine.position.addScaledVector(screenRight, 0.85).addScaledVector(facing, -0.35);
    machine.rotation.y = Math.atan2(facing.x, facing.z) - 0.25;
    this.steam.mesh.position.copy(machine.position).setY(TOP_Y + 2.9);
    this.rock.add(this.peak, this.climber.holds, this.climber.group, this.ledges.group, machine, this.steam.mesh);

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    this.chalk = this.buildChalk();
    this.scene.add(
      this.sky.mesh, this.ground.mesh, this.table.g, buildMug(HERO_AZ - Math.PI / 2 + 0.42), this.coffee,
      this.rock, this.clouds.mesh, this.detector.g, this.chalk.pts, this.sun, this.sun.target,
    );

    if (withIntro) {
      this.intro = new Intro(HERO_AZ, this.coffee, this.brew, this.table.dark);
      this.scene.add(this.intro.g);
      // Every shot is ready before the first, so the cuts land on time.
      this.gl.compile(this.scene, this.cam);
    }

    this.listen();
    this.observer = new ResizeObserver(() => this.measure());
    this.observer.observe(document.body);
    this.resize();
    this.p = this.targetP();
    this.raf = requestAnimationFrame(this.tick);
  }

  private listen() {
    const o = { passive: true, signal: this.abort.signal };
    addEventListener("resize", () => this.resize(), o);
    addEventListener("pointermove", (e) => this.pointer(e.clientX, e.clientY), o);
    addEventListener("touchmove", (e) => this.pointer(e.touches[0].clientX, e.touches[0].clientY), o);
    addEventListener("keydown", (e) => {
      if (e.key === "Escape") this.skipIntro();
      if (e.metaKey || e.altKey || e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement) return;
      // Mid-sentence on the keyboard ledge, space is a letter and not a scroll.
      if (e.key === " " && this.time - this.typedAt < 4) e.preventDefault();
      if (!e.repeat && this.ledges.key(this.p, e.key) && e.key.length === 1 && e.key !== " ") this.typedAt = this.time;
    }, { signal: this.abort.signal });
    addEventListener("touchend", () => (this.stirAt = null), o);
    addEventListener("pointerdown", (e) => {
      if (e.target instanceof Element && e.target.closest("a, button, iframe")) return;
      this.stirAt = null;
      this.pointer(e.clientX, e.clientY);
      this.tap();
    }, o);
  }

  private pointer(x: number, y: number) {
    this.ndc.set((x / this.w) * 2 - 1, 1 - (y / this.h) * 2);
    if (this.intro || (this.p > 0.9 && this.p < 2.3)) return;
    const at = this.coffeeUv();
    if (at && this.stirAt) {
      const d = at.clone().sub(this.stirAt);
      if (d.length() < 0.3) this.fluid.stir(at.x, at.y, d.x * 11, d.y * 11);
    }
    this.stirAt = at;
  }

  private coffeeUv() {
    this.ray.setFromCamera(this.ndc, this.cam);
    const hit = this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    if (!hit || Math.hypot(hit.x, hit.z) > MUG_R) return null;
    const q = new THREE.Vector2(hit.x, hit.z);
    return new THREE.Vector2(q.dot(this.right), q.dot(this.up)).divideScalar(MUG_R * 2).addScalar(0.5);
  }

  /** Coffee: a drop falls in. Rock: a clap of chalk. */
  private tap() {
    if (this.intro) return;
    this.ray.setFromCamera(this.ndc, this.cam);
    if (this.p < 0.4) {
      const at = this.coffeeUv();
      if (at) for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        this.fluid.stir(at.x + Math.cos(a) * 0.04, at.y + Math.sin(a) * 0.04, Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.03);
      }
      return;
    }
    if (this.ledges.tap(this.p, this.ray)) return;
    const hit = this.ray.intersectObject(this.peak, false)[0];
    if (hit) this.puff(hit.point, 46);
  }

  private buildChalk() {
    const n = 260;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("life", new THREE.BufferAttribute(new Float32Array(n), 1));
    const pts = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uScale: { value: 1 } },
        vertexShader: `attribute float life; varying float l; uniform float uScale; void main(){ l = life; vec4 m = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * m; gl_PointSize = life > 0. ? uScale * mix(.52, .14, life) / -m.z : 0.; }`,
        fragmentShader: `varying float l; void main(){ float d = length(gl_PointCoord - .5); if (d > .5 || l <= 0.) discard; gl_FragColor = vec4(1., .985, .95, smoothstep(0., .6, l) * .8); }`,
      }),
    );
    pts.frustumCulled = false;
    pts.renderOrder = 10;
    return { pts, vel: new Float32Array(n * 3), life: g.attributes.life.array as Float32Array, next: 0 };
  }

  private puff(at: THREE.Vector3, n: number) {
    const { pts, vel, life } = this.chalk;
    const pos = pts.geometry.attributes.position.array as Float32Array;
    const out = this.cam.position.clone().sub(at).normalize();
    for (let i = 0; i < n; i++) {
      const j = this.chalk.next++ % life.length;
      const d = new THREE.Vector3().randomDirection().multiplyScalar(0.5 + Math.random() * 1.7).addScaledVector(out, 1);
      at.clone().addScaledVector(out, 0.15).toArray(pos, j * 3);
      d.toArray(vel, j * 3);
      life[j] = 0.7 + Math.random() * 0.3;
    }
  }

  private stepChalk(dt: number) {
    const { pts, vel, life } = this.chalk;
    const pos = pts.geometry.attributes.position.array as Float32Array;
    for (let j = 0; j < life.length; j++) {
      if (life[j] <= 0) continue;
      life[j] -= dt * 0.75;
      for (let k = 0; k < 3; k++) {
        vel[j * 3 + k] *= Math.exp(-dt * 3.4);
        pos[j * 3 + k] += vel[j * 3 + k] * dt;
      }
      pos[j * 3 + 1] -= dt * 0.22;
    }
    pts.geometry.attributes.position.needsUpdate = true;
    pts.geometry.attributes.life.needsUpdate = true;
  }

  private resize() {
    // The canvas is sized in CSS (100lvh), so phone toolbars don't make it jump.
    this.w = this.canvas.clientWidth || innerWidth;
    this.h = this.canvas.clientHeight || innerHeight;
    this.narrow = this.w < 900;
    this.gl.setPixelRatio(this.dpr);
    this.gl.setSize(this.w, this.h, false);
    this.cam.aspect = this.w / this.h;
    const pts = this.chalk.pts.material as THREE.ShaderMaterial;
    pts.uniforms.uScale.value = (this.h * this.dpr) / (2 * Math.tan((this.cam.fov * Math.PI) / 360));
    this.measure();
  }

  /** Every element with data-p pins its own centre to a point on the journey. */
  private measure() {
    this.stops = [...document.querySelectorAll<HTMLElement>("[data-p]")]
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { y: r.top + scrollY + r.height / 2 - innerHeight / 2, p: Number(el.dataset.p) };
      })
      .sort((a, b) => a.y - b.y);
    const max = document.documentElement.scrollHeight - innerHeight;
    for (const s of this.stops) s.y = clamp(s.y, 0, max);
  }

  private targetP() {
    const s = this.stops;
    if (!s.length) return 0;
    if (this.reduce) return s.reduce((a, b) => (Math.abs(b.y - scrollY) < Math.abs(a.y - scrollY) ? b : a)).p;
    if (scrollY <= s[0].y) return s[0].p;
    for (let i = 0; i < s.length - 1; i++) {
      if (scrollY < s[i + 1].y) {
        const t = (scrollY - s[i].y) / Math.max(s[i + 1].y - s[i].y, 1);
        // Linger a little at each stop.
        const e = lerp(t, t * t * (3 - 2 * t), 0.55);
        return lerp(s[i].p, s[i + 1].p, e);
      }
    }
    return s[s.length - 1].p;
  }

  /** Cuts straight to the hero. */
  skipIntro() {
    if (!this.intro) return;
    this.intro.finish();
    this.intro = null;
    this.table.g.visible = this.ground.mesh.visible = true;
    if (this.born < 0) this.born = this.time;
    this.events.onIntroEnd();
  }

  private stepIntro(dt: number) {
    const film = this.intro;
    if (!film) return;
    film.update(dt);
    this.table.g.visible = this.ground.mesh.visible = film.atTable;
    if (this.born < 0 && film.t >= NAME_AT) this.born = this.time;
    // Scrolling is a perfectly good way to say "get on with it".
    if (film.done || scrollY > 4) this.skipIntro();
  }

  private pose(p: number): Pose {
    const a = this.cam.aspect;
    const n = this.narrow;
    const tan = Math.tan((this.cam.fov * Math.PI) / 360) * 2;
    const fit = (w: number, h: number) => Math.max(h / tan, w / (tan * a));
    const v = (y: number) => new THREE.Vector3(0, y, 0);

    const hero: Pose = { target: v(0), az: HERO_AZ, el: 1.42, dist: fit(n ? 21.5 : 25, 26), sx: 0, sy: n ? 0.07 : 0 };
    if (this.intro) return this.intro.pose(hero, fit, n);
    const intro: Pose = { target: v(4.5), az: 0.25, el: 0.36, dist: fit(n ? 27 : 46, n ? 60 : 44), sx: n ? 0 : 0.2, sy: n ? 0.16 : 0 };
    const c = this.climber.center;
    const u = clamp(p - 1, 0, 1);
    const { at, weight: w } = this.ledges.focus(p);
    const wall: Pose = {
      target: new THREE.Vector3(c.x * 0.94, c.y + 0.2, c.z * 0.94).lerp(at, 0.52 * w),
      az: routeTheta(u) + this.side(p) * -lerp(n ? 0.2 : VIEW_ANGLE, VIEW_ANGLE, w),
      el: 0.13,
      dist: n ? lerp(18, 22, w) : lerp(14, 14.6, w),
      sx: (n ? (this.side(p) < 0 ? -0.06 : 0) : lerp(0.165, this.side(p) > 0 ? 0.2 : 0.235, w)) * this.side(p),
      sy: n ? 0.26 : 0,
    };
    const summit: Pose = { target: v(TOP_Y + 1.3), az: END_AZ, el: 0.1, dist: n ? 21 : 12.5, sx: n ? 0 : 0.2, sy: n ? 0.27 : -0.06 };
    const finale: Pose = { target: v(7.5), az: FINALE_AZ, el: 0.13, dist: fit(n ? 29 : 40, n ? 82 : 57), sx: 0, sy: n ? 0.115 : 0.055 };

    if (p < STOPS.intro) return mixPose(hero, intro, smoothstep(p, 0.02, STOPS.intro));
    if (p < 1.05) return mixPose(intro, wall, smoothstep(p, STOPS.intro, 1.05));
    if (p < 2) return mixPose(wall, summit, smoothstep(p, 1.9, 2));
    return mixPose(summit, finale, smoothstep(p, 2.02, 3));
  }

  /** Text sits left for jobs and right for projects; the wall takes the other side. */
  private side(p: number) {
    return 1 - 2 * smoothstep(p, 1.55, 1.64) + 2 * smoothstep(p, 1.9, 1.99);
  }

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick);
    const raw = this.last ? (now - this.last) / 1000 : 1 / 60;
    this.last = now;
    this.adapt(raw);
    this.frame(Math.min(raw, 1 / 20));
  };

  private adapt(dt: number) {
    if (dt > 0.2) return;
    this.watched++;
    if (dt > 0.024) this.slow++;
    if (this.watched >= 90) {
      if (this.slow > 50 && this.dpr > 0.8) {
        this.dpr = Math.max(this.dpr * 0.8, 0.8);
        this.resize();
      }
      this.watched = this.slow = 0;
    }
  }

  private frame(dt: number) {
    const target = this.targetP();
    const before = this.p;
    if (this.reduce) {
      if (target !== this.p) {
        this.p = target;
        this.canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350 });
      }
    } else {
      this.p = damp(this.p, target, 5.5, dt);
      if (Math.abs(this.p - target) < 1e-5) this.p = target;
    }
    const p = this.p;
    if (!this.reduce) this.time += dt;
    this.idle = Math.abs(p - before) > 0.00025 ? 0 : this.idle + dt;
    shared.uTime.value = this.time;
    this.stepIntro(dt);
    if (this.born < 0 && !this.intro) this.born = this.time;

    setDay(p);
    const rise = smoothstep(p, 0.1, 0.78);
    this.rock.position.y = this.reduce && p > 0 ? 0 : lerp(-(H + 4.5), 0, rise);
    this.rock.visible = p > 0.08;
    this.look.lerp(this.reduce ? new THREE.Vector2() : this.ndc, 1 - Math.exp(-dt * 4));
    this.climber.update(clamp(p - 1, 0, 1), this.time, dt, this.idle, this.look, this.reduce);

    this.rock.updateMatrixWorld();
    this.ledges.update(p, this.time, dt, this.climber.center, this.reduce);
    if (!this.reduce && p > 1.8) this.machine.update(this.time);

    this.updateCamera(p);
    this.updateCoffee(p, dt, rise);

    shared.uMistTop.value = p > 2 ? lerp(TOP_Y - 11, -60, smoothstep(p, 2, 2.35)) : lerp(-22, routeH(clamp(p - 1, 0, 1)) * H - 6.5, smoothstep(p, 1, 1.3));
    this.clouds.uOpacity.value = smoothstep(p, 0.62, 0.95);
    this.clouds.uBehind.value = smoothstep(p, 2.05, 2.5);
    this.steam.uAmt.value = smoothstep(p, 1.8, 1.95);
    this.steam.mesh.visible = p > 1.8;
    this.detector.setOpacity(smoothstep(p, 1.14, 1.165) * (1 - smoothstep(p, 1.21, 1.235)));
    this.detector.g.position.copy(this.climber.center);
    this.detector.g.quaternion.copy(this.cam.quaternion);
    this.stepChalk(dt);

    this.gl.render(this.scene, this.cam);
    if (p !== this.lastP) {
      this.lastP = p;
      this.events.onProgress(p);
    }
  }

  private updateCamera(p: number) {
    const s = this.pose(p);
    const drift = this.reduce ? 0 : 1;
    const az = s.az - this.look.x * 0.045 * drift;
    const el = clamp(s.el + this.look.y * -0.03 * drift, 0.02, 1.5);
    this.cam.position
      .set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el))
      .multiplyScalar(s.dist)
      .add(s.target);
    this.cam.lookAt(s.target);
    this.cam.setViewOffset(this.w, this.h, -s.sx * this.w, s.sy * this.h, this.w, this.h);
    this.cam.updateMatrixWorld();

    // Key light rides over the viewer's shoulder so the wall is always modelled.
    const lit = az + lerp(this.intro && !this.intro.atTable ? -0.62 : -0.95, 0.52 * this.side(p), smoothstep(p, 0.6, 1));
    const high = lerp(0.95, 0.72, smoothstep(p, 0.3, 1));
    const wide = this.intro && !this.intro.atTable ? 64 : p < 1 ? lerp(34, 11, smoothstep(p, 0.6, 1)) : lerp(11, 34, smoothstep(p, 2, 2.5));
    this.sun.target.position.copy(s.target);
    this.sun.position
      .set(Math.cos(lit) * Math.cos(high), Math.sin(high), Math.sin(lit) * Math.cos(high))
      .multiplyScalar(70)
      .add(s.target);
    const sc = this.sun.shadow.camera;
    if (sc.right !== wide) {
      sc.left = sc.bottom = -wide;
      sc.right = sc.top = wide;
      sc.near = 10;
      sc.far = 140;
      sc.updateProjectionMatrix();
    }
    this.intro?.light(lit, high);
    this.ground.uDir.value.set(-Math.cos(lit), -Math.sin(lit));
    this.table.shadows.position.set(-Math.cos(lit) * 1.1, -0.03, -Math.sin(lit) * 1.1);
    const g = shared.uGround.value;
    const d = shared.uShade.value;
    // Same mix as the mug's shadow, so they read as one light.
    this.table.dark.color.setRGB(lerp(g.x, d.x * 0.55, 0.34), lerp(g.y, d.y * 0.55, 0.34), lerp(g.z, d.z * 0.55, 0.34));
    this.sky.uniforms.uSunAz.value = az + Math.PI + 0.24 * (this.narrow ? 0.8 : this.side(p));
  }

  private updateCoffee(p: number, dt: number, rise: number) {
    const f = this.fluid;
    f.pour = this.reduce ? 1 : this.born < 0 ? 0 : clamp((this.time - this.born) / 2.6, 0, 1);
    if (p < 1.4 || p > 2.2) {
      f.restore = this.reduce ? (p < 0.1 ? 60 : 0) : 1.5 * (1 - smoothstep(p, 0.08, 0.2));
      f.rock = 0.38 * smoothstep(rise, 0.05, 0.75);
      f.swell = this.reduce ? 0 : 1.5 * smoothstep(p, 0.1, 0.2) * (1 - smoothstep(p, 0.6, 1)) + (p > 2.2 ? 0.12 : 0);
      f.step(Math.min(dt, 1 / 40), this.time);
    }
    this.dye.value = f.texture;
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.abort.abort();
    this.observer.disconnect();
    this.fluid.dispose();
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
        o.geometry.dispose();
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m: THREE.Material) => m.dispose());
      }
    });
    this.gl.dispose();
  }
}
