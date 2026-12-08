// Asman, ýagtylyk we şöhlelenme gurşawy (environment map) — günüň wagtyna görä:
// gündiz, agşam (gün ýaşanda) we gije.
import * as THREE from 'three';

export const TIME_PRESETS = {
  day: {
    top: 0x3f7fd0, horizon: 0xc9e2f5, ground: 0x9c8f78, sunColor: 0xfff1d6, sunI: 2.6,
    sunDir: [0.42, 0.78, 0.46], hemiSky: 0xdfeeff, hemiGround: 0x6b6252, hemiI: 0.9,
    fog: 0xc4dcef, fogDensity: 0.0012, envI: 0.9, exposure: 1.0, lampI: 0.2, windowI: 0.0, signI: 0.22,
  },
  evening: {
    top: 0x34417a, horizon: 0xf2a466, ground: 0x6c5446, sunColor: 0xffb070, sunI: 2.0,
    sunDir: [-0.75, 0.2, 0.62], hemiSky: 0xf5c9a8, hemiGround: 0x4a3a35, hemiI: 0.75,
    fog: 0xd9a48a, fogDensity: 0.0014, envI: 0.75, exposure: 1.0, lampI: 1.2, windowI: 0.55, signI: 0.3,
  },
  night: {
    top: 0x04070f, horizon: 0x1b2846, ground: 0x0a0c10, sunColor: 0x9fb4ff, sunI: 0.35,
    sunDir: [0.3, 0.8, -0.5], hemiSky: 0x5a6f9c, hemiGround: 0x1a1c22, hemiI: 0.42,
    fog: 0x0e1424, fogDensity: 0.0016, envI: 0.35, exposure: 1.15, lampI: 3.2, windowI: 1.6, signI: 0.6,
  },
};

function skyMaterial(p) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color(p.top) },
      horizon: { value: new THREE.Color(p.horizon) },
      ground: { value: new THREE.Color(p.ground) },
      sunDir: { value: new THREE.Vector3(...p.sunDir).normalize() },
      sunColor: { value: new THREE.Color(p.sunColor) },
      night: { value: p === TIME_PRESETS.night ? 1 : 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
        gl_Position.z = gl_Position.w; // uzaklykda
      }`,
    fragmentShader: `
      uniform vec3 top, horizon, ground, sunDir, sunColor;
      uniform float night;
      varying vec3 vDir;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
      void main() {
        float h = vDir.y;
        vec3 col = h > 0.0 ? mix(horizon, top, pow(clamp(h, 0.0, 1.0), 0.55)) : mix(horizon, ground, clamp(-h * 6.0, 0.0, 1.0));
        float s = max(dot(vDir, sunDir), 0.0);
        col += sunColor * (pow(s, 900.0) * 6.0 + pow(s, 12.0) * 0.25) * (1.0 - night * 0.6);
        if (night > 0.5 && h > 0.05) {
          vec3 q = floor(vDir * 420.0);
          float st = step(0.9965, hash(q));
          col += vec3(st) * 0.9 * smoothstep(0.05, 0.4, h);
        }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** Asman gümmezi (kamera bilen bile hereket edýär) */
export class Sky {
  constructor(scene) {
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(2800, 32, 16), skyMaterial(TIME_PRESETS.day));
    this.mesh.renderOrder = -10;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  apply(preset) {
    this.mesh.material.dispose();
    this.mesh.material = skyMaterial(preset);
  }
}

/** Şöhlelenme üçin gurşaw teksturasy (PMREM) */
export function makeEnvironment(renderer, preset) {
  const envScene = new THREE.Scene();
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMaterial(preset));
  envScene.add(sphere);
  // ýerdäki ak binalar we ýollar şöhlelenmede görünsin
  const ring = new THREE.Mesh(
    new THREE.CylinderGeometry(90, 90, 14, 32, 1, true),
    new THREE.MeshBasicMaterial({ color: preset === TIME_PRESETS.night ? 0x1c2233 : 0xd8d6d0, side: THREE.BackSide }),
  );
  ring.position.y = 2;
  envScene.add(ring);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(envScene, 0.02);
  pmrem.dispose();
  return rt.texture;
}
