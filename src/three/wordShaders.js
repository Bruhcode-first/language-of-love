// One quad per sentence. The GPU moves each one from the swarm → bud → bloom.

export const wordVertexShader = /* glsl */ `
attribute vec3 aSwarm;
attribute vec3 aBud;   attribute vec3 aBudT;   attribute vec3 aBudN;
attribute vec3 aBloom; attribute vec3 aBloomT; attribute vec3 aBloomN;
attribute vec4 aUV;    // atlas rect: x, y, w, h
attribute vec2 aSize;  // world width, height
attribute vec4 aData;  // part, rand, delay, visibleInSwarm

uniform float uTime;
uniform float uAsm[5];   // assembly progress per part: petal, stem, leaf, core, sepal
uniform float uBloom;
uniform float uIntro;
uniform float uGain;
uniform float uCoreClear; // 0..1: hide petals around the core for the close-up
uniform vec3 uCore;
uniform int uPick;

varying vec2 vUv;
varying vec4 vColor;

vec3 rotY(vec3 p, float a) {
  float c = cos(a), s = sin(a);
  return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
}
float easeInOut(float x) {
  return x < 0.5 ? 4.0 * x * x * x : 1.0 - pow(-2.0 * x + 2.0, 3.0) * 0.5;
}

void main() {
  int part = int(aData.x + 0.5);
  float rnd = aData.y;
  float delay = aData.z;

  float a = easeInOut(clamp((uAsm[part] - delay) / 0.4, 0.0, 1.0));
  float b = part == 0 ? smoothstep(rnd * 0.35, rnd * 0.35 + 0.65, uBloom) : 1.0;

  vec3 target = mix(aBud, aBloom, b);
  vec3 T = normalize(mix(aBudT, aBloomT, b) + 1e-5);
  vec3 N = normalize(mix(aBudN, aBloomN, b) + 1e-5);

  // drifting swarm, streaming sideways
  vec3 sw = aSwarm;
  sw.x += sin(uTime * 0.7 + rnd * 40.0) * 0.8 + (uTime * (0.6 + rnd)) ;
  sw.y += cos(uTime * 0.5 + rnd * 25.0) * 0.25;

  vec3 p = mix(sw, target, a);
  p = rotY(p, (1.0 - a) * (rnd - 0.5) * 2.4);
  p.y += sin(a * 3.14159) * (rnd - 0.5) * 1.4;

  vec3 Tw = normalize(mix(vec3(1.0, 0.0, 0.0), T, a) + vec3(0.0, 1e-4, 1e-4));
  vec3 Nw = normalize(mix(vec3(0.0, 0.0, 1.0), N, a) + vec3(1e-4, 1e-4, 0.0));
  vec3 Bw = normalize(cross(Nw, Tw));

  // never show text mirrored: flip the reading direction when seen from behind
  vec3 toCam = normalize(cameraPosition - p);
  float facing = dot(Nw, toCam);
  if (facing < 0.0) Tw = -Tw;
  // and never upside down on screen: turn it 180° if its 'up' points down in view
  if ((viewMatrix * vec4(Bw, 0.0)).y < 0.0) { Tw = -Tw; Bw = -Bw; }

  float pick = gl_InstanceID == uPick ? 1.0 : 0.0;
  vec2 size = aSize * mix(1.25, 1.0, a) * (1.0 + pick * 2.4);
  vec3 world = p + Tw * position.x * size.x + Bw * position.y * size.y + Nw * pick * 0.02;

  vec4 mv = modelViewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mv;
  vUv = aUV.xy + uv * aUV.zw;

  // colour
  vec3 pink = mix(vec3(0.78, 0.2, 0.42), vec3(0.95, 0.46, 0.64), rnd * rnd);
  vec3 swarmPink = vec3(0.95, 0.35, 0.88);
  vec3 green = mix(vec3(0.25, 0.8, 0.52), vec3(0.42, 0.95, 0.7), rnd);
  vec3 sage = vec3(0.42, 0.78, 0.58);
  vec3 col;
  float alpha = 0.55;
  if (part == 0) {
    col = mix(swarmPink, pink, a);
    alpha = 0.92 * (1.0 - uCoreClear * (1.0 - smoothstep(1.0, 1.8, distance(p, uCore))));
  }
  else if (part == 3) { col = sage; alpha = 0.95 * mix(0.25, 1.0, uBloom) * smoothstep(-0.15, 0.35, facing); }
  else { col = green; alpha = 0.95; }
  col = mix(col, vec3(1.0), pick * 0.85);
  alpha = mix(alpha, 1.0, pick);

  float camFade = smoothstep(0.03, 0.3, -mv.z);
  float vis = mix(aData.w, 1.0, a);
  vColor = vec4(col * uGain, alpha * vis * camFade * uIntro);
}
`;

export const wordFragmentShader = /* glsl */ `
uniform sampler2D uAtlas;
varying vec2 vUv;
varying vec4 vColor;
void main() {
  float ink = texture2D(uAtlas, vUv).a;
  float a = ink * vColor.a;
  if (ink < 0.35 || a < 0.02) discard;
  gl_FragColor = vec4(vColor.rgb, a);
}
`;
