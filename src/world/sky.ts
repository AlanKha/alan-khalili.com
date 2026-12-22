import * as THREE from "three";
import { shared } from "./palette";
import { GLSL_NOISE } from "./poster";
import { rng, routeTheta } from "./mountain";

/** The skyline never changes, so its noise is worked out once: one texel per bearing. */
function bakeRidges(gl: THREE.WebGLRenderer) {
  const target = new THREE.WebGLRenderTarget(4096, 1, {
    type: THREE.HalfFloatType,
    format: THREE.RGFormat,
    wrapS: THREE.RepeatWrapping,
    depthBuffer: false,
  });
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      vertexShader: "varying float a; void main(){ a = uv.x * 6.28318531; gl_Position = vec4(position.xy, 0., 1.); }",
      fragmentShader: /* glsl */ `
        varying float a;
        ${GLSL_NOISE}
        float range(vec2 c, float k, float s){
          return vnoise(vec3(c * k, s)) * .6 + vnoise(vec3(c * k * 2.7, s + 4.)) * .27 + vnoise(vec3(c * k * 7., s + 9.)) * .1;
        }
        void main(){
          vec2 az = vec2(cos(a), sin(a));
          gl_FragColor = vec4(-.10 + .30 * range(az, 3.2, 1.), -.20 + .30 * range(az, 4.1, 7.), 0., 1.);
        }`,
    }),
  );
  quad.frustumCulled = false;
  gl.setRenderTarget(target);
  gl.render(quad, new THREE.Camera());
  gl.setRenderTarget(null);
  quad.geometry.dispose();
  quad.material.dispose();
  return target;
}

/** Gradient, sun, stars and two printed layers of far-off ridges. */
export function buildSky(gl: THREE.WebGLRenderer) {
  let ridges = bakeRidges(gl);
  const uniforms = { ...shared, uSunAz: { value: 0 }, uRidges: { value: ridges.texture } };
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(300, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position.z = gl_Position.w * .999999; }`,
      fragmentShader: /* glsl */ `
        varying vec3 d;
        uniform vec3 uSkyTop, uSkyLow, uGround, uRidgeFar, uRidgeNear, uSun;
        uniform float uSunEl, uSunAz, uStars, uTime;
        uniform sampler2D uRidges;
        ${GLSL_NOISE}
        void main(){
          vec3 n = normalize(d);
          float grain = hash21(floor(gl_FragCoord.xy)) - .5;
          // Banded, not smooth: a split-fountain print has visible steps.
          float g = clamp((n.y + .02) / .52, 0., 1.);
          float bands = 7.;
          float gb = (floor(g * bands) + smoothstep(.35, .65, fract(g * bands) + grain * .5)) / bands;
          vec3 c = mix(uSkyLow, uSkyTop, gb);

          vec2 cell = vec2(atan(n.z, n.x) * 40., n.y * 46.);
          vec3 h = hash33(vec3(floor(cell), 3.));
          float tw = .75 + .25 * sin(uTime * (1. + h.x * 2.) + h.y * 40.);
          float star = step(.80, h.z) * smoothstep(.10 * h.x + .05, .03, length(fract(cell) - .3 - h.xy * .4));
          c = mix(c, vec3(1., .96, .86), star * uStars * tw * smoothstep(.0, .12, n.y));

          vec3 sd = vec3(cos(uSunAz) * cos(uSunEl), sin(uSunEl), sin(uSunAz) * cos(uSunEl));
          float a = acos(clamp(dot(n, sd), -1., 1.));
          float ring = (1. - uStars);
          c = mix(c, mix(c, uSun, .28), smoothstep(.262, .259, a) * ring);
          c = mix(c, mix(c, uSun, .38), smoothstep(.192, .189, a) * ring);
          c = mix(c, uSun, smoothstep(.127, .125, a));

          vec2 ridge = texture2D(uRidges, vec2(atan(n.z, n.x) / 6.28318531, .5)).xy;
          float far = ridge.x, near = ridge.y;
          float aa = fwidth(n.y) * 1.2;
          c = mix(c, uRidgeFar, smoothstep(aa, -aa, n.y - far));
          c = mix(c, mix(uRidgeFar, uRidgeNear, .5), smoothstep(aa, -aa, n.y - (far + near) * .5 + .02));
          c = mix(c, uRidgeNear, smoothstep(aa, -aa, n.y - near));
          c = mix(c, uGround, smoothstep(-.10, -.34, n.y + grain * .03));
          gl_FragColor = vec4(c, 1.);
        }`,
    }),
  );
  mesh.frustumCulled = false;
  // After everything solid, so it is only worked out where it shows.
  mesh.renderOrder = 10;
  return {
    mesh,
    uniforms,
    bake() {
      ridges.dispose();
      ridges = bakeRidges(gl);
      uniforms.uRidges.value = ridges.texture;
    },
    dispose: () => ridges.dispose(),
  };
}

/** The mug's long, hard-edged morning shadow on the ground. */
export function buildGroundShadow(radius: number, y: number) {
  const uDir = { value: new THREE.Vector2(1, 0) };
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...shared, uDir },
      vertexShader: `varying vec2 q; void main(){ q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `
        varying vec2 q; uniform vec2 uDir; uniform vec3 uShade;
        ${GLSL_NOISE}
        void main(){
          vec2 b = uDir * 19.;
          float t = clamp(dot(q, b) / dot(b, b), 0., 1.);
          float d = length(q - b * t) - ${radius.toFixed(1)};
          float grain = hash21(floor(gl_FragCoord.xy)) - .5;
          float a = smoothstep(.1, -.1, d + grain * .5);
          gl_FragColor = vec4(uShade * .55, a * .34);
        }`,
    }),
  );
  m.position.y = y;
  m.renderOrder = -5;
  return { mesh: m, uDir };
}

const BILLBOARD = /* glsl */ `
  attribute vec4 aSeed; varying vec2 q; varying vec4 seed; varying float vFade;
  uniform float uTime, uBehind;
  void main(){
    q = uv * 2. - 1.; seed = aSeed;
    vec4 c = modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
    float sway = sin(uTime * .05 + aSeed.x * 20.) * .10;
    c.xz = mat2(cos(sway), -sin(sway), sin(sway), cos(sway)) * c.xz;
    vec4 mv = viewMatrix * c;
    float mid = -(viewMatrix * vec4(0., c.y, 0., 1.)).z;
    vFade = smoothstep(9., 13., -mv.z) * mix(1., step(mid, -mv.z), uBehind);
    mv.xy += position.xy * vec2(aSeed.y, aSeed.z);
    gl_Position = projectionMatrix * mv;
  }`;

/** Flat-bottomed poster clouds, kept off the climber's line. */
export function buildClouds(count: number) {
  const g = new THREE.PlaneGeometry(2, 2);
  const seeds = new Float32Array(count * 4);
  const uOpacity = { value: 0 };
  /** 1 hides clouds passing in front of the peak. */
  const uBehind = { value: 0 };
  const mesh = new THREE.InstancedMesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...shared, uOpacity, uBehind },
      vertexShader: BILLBOARD,
      fragmentShader: /* glsl */ `
        varying vec2 q; varying vec4 seed; varying float vFade;
        uniform vec3 uCloud, uMist; uniform float uOpacity;
        ${GLSL_NOISE}
        void main(){
          vec2 p = q * vec2(3.2, 1.1); float d = 9.;
          for (int i = 0; i < 6; i++) {
            vec3 h = hash33(vec3(float(i), seed.x * 91., seed.w * 17.));
            float x = (float(i) - 2.5) * .82;
            float r = .52 + .40 * h.x * (1. - abs(x) / 2.6);
            d = min(d, length(p - vec2(x, -.72 + r * .2)) - r);
          }
          d = max(d, -p.y - .72);
          float aa = fwidth(d);
          float a = smoothstep(aa, -aa, d);
          vec3 c = mix(uCloud, uMist, smoothstep(-.42, -.46, p.y) * .55);
          a *= vFade * uOpacity;
          if (a < .01) discard;
          gl_FragColor = vec4(c, a);
        }`,
    }),
    count,
  );
  const m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const h = (i + 0.5) / count;
    const y = 3 + h * 26;
    const away = (i % 2 ? 1 : -1) * (1.25 + rng() * 1.3);
    const az = routeTheta(h) + away;
    const r = 11 + rng() * 9;
    mesh.setMatrixAt(i, m.makeTranslation(Math.cos(az) * r, y, Math.sin(az) * r));
    const w = 3.2 + rng() * 3.4;
    seeds.set([rng(), w, w * 0.34, rng()], i * 4);
  }
  g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return { mesh, uOpacity, uBehind };
}

/** One curling ribbon of steam, always facing the camera. */
export function buildSteam(width: number, height: number) {
  const uAmt = { value: 1 };
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height).translate(0, height / 2, 0),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { ...shared, uAmt },
      vertexShader: `varying vec2 q; void main(){ q = uv; vec4 c = modelMatrix * vec4(0.,0.,0.,1.); vec3 r = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); gl_Position = projectionMatrix * viewMatrix * vec4(c.xyz + r * position.x + vec3(0., position.y, 0.), 1.); }`,
      fragmentShader: /* glsl */ `
        varying vec2 q; uniform float uTime, uAmt;
        ${GLSL_NOISE}
        void main(){
          float t = uTime * .5;
          float x = (q.x - .5) * 2.;
          x += sin(q.y * 7. - t * 2.2) * .22 * q.y + (vnoise(vec3(q.y * 3. - t, 2., t * .3)) - .5) * .8 * q.y;
          float w = mix(.09, .42, q.y);
          float curl = vnoise(vec3(x * 3.2 / (w + .3), q.y * 4.5 - t * 1.7, t * .35));
          float a = smoothstep(w, w - .04, abs(x)) * smoothstep(.20 + q.y * .46, .30 + q.y * .46, curl);
          a *= smoothstep(0., .05, q.y) * smoothstep(1., .45, q.y) * .62 * uAmt;
          if (a < .01) discard;
          gl_FragColor = vec4(1., .96, .90, a);
        }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  return { mesh, uAmt };
}
