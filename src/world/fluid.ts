import * as THREE from "three";

const VERT = /* glsl */ `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

type U = Record<string, THREE.IUniform>;

class Pair {
  read: THREE.WebGLRenderTarget;
  write: THREE.WebGLRenderTarget;
  constructor(size: number) {
    const make = () =>
      new THREE.WebGLRenderTarget(size, size, {
        type: THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: false,
      });
    this.read = make();
    this.write = make();
  }
  swap() {
    [this.read, this.write] = [this.write, this.read];
  }
  dispose() {
    this.read.dispose();
    this.write.dispose();
  }
}

/**
 * A small stable-fluids solver for the coffee. The milk is a dye carried by the
 * flow, and it is always slowly pulled back towards the poured lettering.
 */
export class Fluid {
  private vel: Pair;
  private prs: Pair;
  private div: Pair;
  private dye: Pair;
  private scene = new THREE.Scene();
  private cam = new THREE.Camera();
  private quad: THREE.Mesh;
  private mats: Record<string, THREE.ShaderMaterial>;
  private splats: { x: number; y: number; dx: number; dy: number; r: number }[] = [];
  /** 0 to 1: how much of the name has been poured. */
  pour = 0;
  /** How strongly the lettering re-forms, per second. */
  restore = 1;
  /** Outward push from the middle, as the peak breaks the surface. */
  swell = 0;
  /** Radius (uv) of the rock standing in the coffee. */
  rock = 0;

  constructor(
    private gl: THREE.WebGLRenderer,
    private target: THREE.WebGLRenderTarget,
    dyeSize: number,
  ) {
    const N = 160;
    this.vel = new Pair(N);
    this.prs = new Pair(N);
    this.div = new Pair(N);
    this.dye = new Pair(dyeSize);
    const px = { value: 1 / N };
    const mk = (frag: string, uniforms: U) =>
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: `varying vec2 v; uniform float px; ${frag}`,
        uniforms: { px, ...uniforms },
        depthTest: false,
        depthWrite: false,
      });
    const t = () => ({ value: null });
    const f = () => ({ value: 0 });
    this.mats = {
      advect: mk(
        `uniform sampler2D uV; uniform float dt, time, swell, rock;
         void main(){
           vec2 q = v - dt * texture2D(uV, v).xy;
           vec2 u = texture2D(uV, q).xy * exp(-dt * 1.1);
           vec2 c = v - .5; float r = length(c); vec2 n = c / max(r, 1e-3);
           // Barely-there convection, so the cup is never quite still.
           u += dt * .012 * vec2(sin(v.y*11.+time*.7)+cos(v.y*5.-time*.4), cos(v.x*9.-time*.6)+sin(v.x*6.+time*.5));
           u += dt * n * swell * exp(-pow((r - rock) * 9., 2.));
           u += dt * vec2(-n.y, n.x) * swell * .55 * exp(-pow((r - rock - .05) * 7., 2.));
           u *= smoothstep(.5, .46, r) * mix(1., smoothstep(rock - .06, rock, r), step(.01, rock));
           gl_FragColor = vec4(u, 0., 1.);
         }`,
        { uV: t(), dt: f(), time: f(), swell: f(), rock: f() },
      ),
      splat: mk(
        `uniform sampler2D uV; uniform vec2 at, force; uniform float rad;
         void main(){ vec2 d = v - at; gl_FragColor = vec4(texture2D(uV, v).xy + force * exp(-dot(d,d)/(rad*rad)), 0., 1.); }`,
        { uV: t(), at: { value: new THREE.Vector2() }, force: { value: new THREE.Vector2() }, rad: f() },
      ),
      div: mk(
        `uniform sampler2D uV;
         void main(){
           float d = texture2D(uV, v+vec2(px,0.)).x - texture2D(uV, v-vec2(px,0.)).x
                   + texture2D(uV, v+vec2(0.,px)).y - texture2D(uV, v-vec2(0.,px)).y;
           gl_FragColor = vec4(.5*d, 0., 0., 1.);
         }`,
        { uV: t() },
      ),
      prs: mk(
        `uniform sampler2D uP, uD;
         void main(){
           float s = texture2D(uP, v+vec2(px,0.)).x + texture2D(uP, v-vec2(px,0.)).x
                   + texture2D(uP, v+vec2(0.,px)).x + texture2D(uP, v-vec2(0.,px)).x;
           gl_FragColor = vec4((s - texture2D(uD, v).x) * .25, 0., 0., 1.);
         }`,
        { uP: t(), uD: t() },
      ),
      grad: mk(
        `uniform sampler2D uV, uP;
         void main(){
           vec2 g = .5 * vec2(texture2D(uP, v+vec2(px,0.)).x - texture2D(uP, v-vec2(px,0.)).x,
                              texture2D(uP, v+vec2(0.,px)).x - texture2D(uP, v-vec2(0.,px)).x);
           gl_FragColor = vec4(texture2D(uV, v).xy - g, 0., 1.);
         }`,
        { uV: t(), uP: t() },
      ),
      dye: mk(
        `uniform sampler2D uV, uC, uT; uniform float dt, restore, pour;
         void main(){
           float d = texture2D(uC, v - dt * texture2D(uV, v).xy).x;
           float front = v.x + .05 * sin(v.y * 22.) - .5;
           float poured = smoothstep(.0, .12, pour * 1.3 - .15 - (front + .5));
           d = mix(d, texture2D(uT, v).x * poured, 1. - exp(-dt * restore));
           gl_FragColor = vec4(d, 0., 0., 1.);
         }`,
        { uV: t(), uC: t(), uT: t(), dt: f(), restore: f(), pour: f() },
      ),
    };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mats.advect);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  /** Swaps in freshly drawn lettering, after the graphics context has been lost. */
  refill(target: THREE.WebGLRenderTarget) {
    this.target.dispose();
    this.target = target;
  }

  /** Compiles the solver's shaders without blocking. */
  async warmUp() {
    const all = new THREE.Scene();
    for (const m of Object.values(this.mats)) all.add(new THREE.Mesh(this.quad.geometry, m));
    await this.gl.compileAsync(all, this.cam);
    this.step(1 / 60, 0);
  }

  get texture() {
    return this.dye.read.texture;
  }

  stir(x: number, y: number, dx: number, dy: number, r = 0.045) {
    if (this.splats.length < 12) this.splats.push({ x, y, dx, dy, r });
  }

  private pass(name: string, to: Pair, set: Record<string, unknown>) {
    const m = this.mats[name];
    for (const k in set) m.uniforms[k].value = set[k];
    this.quad.material = m;
    this.gl.setRenderTarget(to.write);
    this.gl.render(this.scene, this.cam);
    to.swap();
  }

  step(dt: number, time: number) {
    const { vel, prs, div, dye } = this;
    const prev = this.gl.getRenderTarget();
    const shadows = this.gl.shadowMap.autoUpdate;
    this.gl.shadowMap.autoUpdate = false;
    this.pass("advect", vel, { uV: vel.read.texture, dt, time, swell: this.swell, rock: this.rock });
    for (const s of this.splats) {
      this.pass("splat", vel, {
        uV: vel.read.texture,
        at: new THREE.Vector2(s.x, s.y),
        force: new THREE.Vector2(s.dx, s.dy),
        rad: s.r,
      });
    }
    this.splats.length = 0;
    this.pass("div", div, { uV: vel.read.texture });
    for (let i = 0; i < 18; i++) this.pass("prs", prs, { uP: prs.read.texture, uD: div.read.texture });
    this.pass("grad", vel, { uV: vel.read.texture, uP: prs.read.texture });
    this.pass("dye", dye, {
      uV: vel.read.texture,
      uC: dye.read.texture,
      uT: this.target.texture,
      dt,
      restore: this.restore,
      pour: this.pour,
    });
    this.gl.setRenderTarget(prev);
    this.gl.shadowMap.autoUpdate = shadows;
  }

  dispose() {
    [this.vel, this.prs, this.div, this.dye].forEach((p) => p.dispose());
    Object.values(this.mats).forEach((m) => m.dispose());
    this.quad.geometry.dispose();
    this.target.dispose();
  }
}

const FIELD = 512;

/** Felzenszwalb and Huttenlocher's distance transform, one row or column at a time. */
function spread(grid: Float32Array, start: number, stride: number, n: number, f: Float32Array, v: Int16Array, z: Float32Array) {
  for (let q = 0; q < n; q++) f[q] = grid[start + q * stride];
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1, k = 0, s = 0; q < n; q++) {
    do {
      const r = v[k];
      s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2;
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  for (let q = 0, k = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const d = q - v[k];
    grid[start + q * stride] = f[v[k]] + d * d;
  }
}

function drawName(size: number) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  const k = size / 1024;
  x.fillStyle = "#000";
  x.fillRect(0, 0, size, size);
  x.fillStyle = "#fff";
  x.textAlign = "center";
  x.font = "800 200px 'National Park Variable', sans-serif";
  for (const { t, y, w } of [{ t: "Alan", y: 482, w: 480 }, { t: "Khalili", y: 718, w: 650 }]) {
    const s = Math.min((w * k) / x.measureText(t).width, 1.35 * k);
    x.setTransform(s, 0, 0, s, size / 2, y * k);
    x.fillText(t, 0, 0);
  }
  return c;
}

/** How far each point is from the lettering, in 1024ths of the cup. */
function distanceToName() {
  const n = FIELD;
  const px = drawName(n).getContext("2d")!.getImageData(0, 0, n, n).data;
  const grid = new Float32Array(n * n);
  for (let i = 0; i < grid.length; i++) {
    const a = px[i * 4] / 255;
    grid[i] = a === 0 ? 1e10 : Math.max(0, 0.5 - a) ** 2;
  }
  const f = new Float32Array(n);
  const v = new Int16Array(n);
  const z = new Float32Array(n + 1);
  for (let i = 0; i < n; i++) spread(grid, i, n, n, f, v, z);
  for (let i = 0; i < n; i++) spread(grid, i * n, 1, n, f, v, z);
  const half = new Uint16Array(n * n);
  for (let i = 0; i < grid.length; i++) half[i] = THREE.DataUtils.toHalfFloat(Math.sqrt(grid[i]) * (1024 / n));
  return half;
}

/**
 * The name as latte art, ringed with contour lines like a summit on a topo map.
 * The rings come from a distance field: stroking the letters with pens that wide
 * can hold a phone up for seconds.
 */
export function pourName(gl: THREE.WebGLRenderer) {
  const name = new THREE.CanvasTexture(drawName(1024));
  name.generateMipmaps = false;
  name.minFilter = THREE.LinearFilter;
  const field = new THREE.DataTexture(distanceToName(), FIELD, FIELD, THREE.RedFormat, THREE.HalfFloatType);
  field.minFilter = field.magFilter = THREE.LinearFilter;
  field.needsUpdate = true;
  const target = new THREE.WebGLRenderTarget(1024, 1024, { format: THREE.RedFormat, depthBuffer: false });
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { uName: { value: name }, uField: { value: field } },
      vertexShader: VERT,
      // The canvas is stored flipped and the field is not.
      fragmentShader: `varying vec2 v; uniform sampler2D uName, uField;
        void main(){
          float d = texture2D(uField, vec2(v.x, 1. - v.y)).x, a = texture2D(uName, v).x;
          for (float i = 1.; i < 7.5; i++) {
            float r = 13. + i * i * 1.05 + i * 17.;
            float w = i < 1.5 ? 4.5 : 3.5;
            a = max(a, clamp(d - r + .5, 0., 1.) * clamp(r + w - d + .5, 0., 1.));
          }
          gl_FragColor = vec4(a, 0., 0., 1.);
        }`,
    }),
  );
  quad.frustumCulled = false;
  gl.setRenderTarget(target);
  gl.render(quad, new THREE.Camera());
  gl.setRenderTarget(null);
  name.dispose();
  field.dispose();
  quad.geometry.dispose();
  quad.material.dispose();
  return target;
}
