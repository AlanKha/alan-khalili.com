import * as THREE from "three";
import { shared } from "./palette";

export const GLSL_NOISE = /* glsl */ `
float hash21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec3 hash33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float vnoise(vec3 p){
  vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  #define H(o) hash33(i+o).x
  return mix(mix(mix(H(vec3(0,0,0)),H(vec3(1,0,0)),f.x),mix(H(vec3(0,1,0)),H(vec3(1,1,0)),f.x),f.y),
             mix(mix(H(vec3(0,0,1)),H(vec3(1,0,1)),f.x),mix(H(vec3(0,1,1)),H(vec3(1,1,1)),f.x),f.y),f.z);
}
`;

interface PosterOptions {
  color?: THREE.ColorRepresentation;
  /** GLSL that may modify `vec3 ink`; vW is world position, vO is local. */
  frag?: string;
  head?: string;
  uniforms?: Record<string, THREE.IUniform>;
  /** GLSL for the vertex shader: may move `transformed`, or set varyings from `head`. */
  vert?: string;
  vertHead?: string;
  /**
   * Keep out of sight under the coffee. Points below the surface are tucked in
   * against it rather than discarded per pixel, which phones pay dearly for.
   */
  clip?: boolean;
  /** Colour comes from the vertices, with glow in its alpha. See Kit. */
  solid?: boolean;
  side?: THREE.Side;
  /** 0 to 1: ignores the light, for things that glow. */
  glow?: number;
}

/**
 * Screen-print shading: real lights and shadow maps, collapsed to three flat
 * tones with a grainy edge, like ink pulled through a mesh.
 */
export function poster(o: PosterOptions = {}) {
  const m = new THREE.MeshLambertMaterial({ color: o.color ?? "#ffffff", side: o.side ?? THREE.FrontSide, vertexColors: o.solid ?? false });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, o.uniforms);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vW; varying vec3 vO;\n${o.vert ? GLSL_NOISE : ""}\n${o.vertHead ?? ""}`)
      .replace(
        "#include <project_vertex>",
        `vO = transformed;
        ${o.vert ?? ""}
        vec4 wPos = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wPos = instanceMatrix * wPos;
        #endif
        wPos = modelMatrix * wPos;
        ${o.clip ? "if (wPos.y < -.12) { wPos.xz *= min(1., 9.4 / max(length(wPos.xz), .001)); wPos.y = -.3; }" : ""}
        vW = wPos.xyz;
        vec4 mvPosition = viewMatrix * wPos;
        gl_Position = projectionMatrix * mvPosition;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vW; varying vec3 vO;
        uniform vec3 uShade, uLight, uMist; uniform float uMistTop, uTime;
        ${GLSL_NOISE}
        ${o.head ?? ""}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec3 ink = diffuseColor.rgb;
        ${o.frag ?? ""}
        diffuseColor.rgb = vec3(1.0);`,
      )
      .replace(
        "#include <opaque_fragment>",
        `float lit = reflectedLight.directDiffuse.r;
        float grain = hash21(floor(gl_FragCoord.xy)) - .5;
        float a = smoothstep(.10, .18, lit + grain * .10);
        float b = smoothstep(.45, .53, lit + grain * .14);
        vec3 deep = ink * uShade;
        vec3 mid = ink * mix(uShade, uLight, .62);
        vec3 toned = mix(mix(deep, mid, a), ink * uLight, b);
        toned = mix(toned, ink, ${o.solid ? "vColor.a" : (o.glow ?? 0).toFixed(2)});
        float mist = smoothstep(uMistTop, uMistTop - 9.0, vW.y);
        toned = mix(toned, uMist, mist * .92);
        gl_FragColor = vec4(toned, 1.0);`,
      );
  };
  const key = [o.frag, o.head, o.vert, o.vertHead, o.clip, o.glow, o.solid].join("|");
  m.customProgramCacheKey = () => key;
  return m;
}
