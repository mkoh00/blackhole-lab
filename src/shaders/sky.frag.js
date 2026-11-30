// 배경 우주를 큐브맵 한 면씩 만든다 (시작할 때 한 번만 실행).
// 별 3겹 + 은하수 띠 + 옅은 성운. 밝은 별은 1보다 밝아서 블룸이 걸린다.
import common from './common.glsl.js';

export default /* glsl */ `#version 300 es
precision highp float;

out vec4 fragColor;
uniform int uFace;
uniform float uSize;

${common}

// OpenGL 큐브맵 규약: 면 번호 → 방향
vec3 faceDir(int face, vec2 st) {
  vec2 c = st * 2.0 - 1.0;
  if (face == 0) return vec3(1.0, -c.y, -c.x);
  if (face == 1) return vec3(-1.0, -c.y, c.x);
  if (face == 2) return vec3(c.x, 1.0, c.y);
  if (face == 3) return vec3(c.x, -1.0, -c.y);
  if (face == 4) return vec3(c.x, -c.y, 1.0);
  return vec3(-c.x, -c.y, -1.0);
}

const vec3 GALACTIC_POLE = vec3(0.24, 0.93, 0.28);
const vec3 GALACTIC_CORE = vec3(-0.81, 0.17, -0.56);

float galacticBand(vec3 dir) {
  float lat = dot(dir, normalize(GALACTIC_POLE));
  return exp(-lat * lat / 0.03);
}

// 셀마다 별을 하나 둘 수 있다. 주변 2×2×2 셀을 확인해서 셀 경계에서 별이 잘리지 않게 한다.
vec3 starLayer(vec3 dir, float scale, float density, float sizeTexels, float seed) {
  vec3 p = dir * scale;
  vec3 base = floor(p - 0.5);
  float texelAngle = 1.5707963 / uSize;
  float radius = texelAngle * sizeTexels;
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    vec3 cell = base + vec3(float(i & 1), float((i >> 1) & 1), float((i >> 2) & 1));
    vec3 h = hash33(cell + seed);
    if (h.x > density) continue;
    vec3 sdir = normalize(cell + 0.15 + 0.7 * hash33(cell + seed + 17.0));
    vec3 diff = dir - sdir;
    float d2 = dot(diff, diff) / (radius * radius);
    if (d2 > 9.0) continue;
    float temp = mix(2800.0, 14000.0, pow(h.y, 1.6));
    float mag = 0.12 + 7.0 * pow(h.z, 10.0);
    sum += blackbody(temp) * exp(-d2) * mag;
  }
  return sum;
}

vec3 galaxy(vec3 dir) {
  float band = galacticBand(dir);
  float coreDist = length(dir - normalize(GALACTIC_CORE));
  float core = exp(-coreDist * coreDist / 0.22);
  float clouds = fbm(dir * 2.6 + 3.0, 5);
  float dust = fbm(dir * 6.5 - 2.0, 5);
  vec3 tint = mix(vec3(0.38, 0.48, 0.8), vec3(1.0, 0.78, 0.55), core);
  vec3 col = tint * band * (0.35 + clouds) * (0.6 + 1.6 * core);
  col *= mix(1.0, smoothstep(0.32, 0.7, dust), band); // 먼지띠가 빛을 가린다
  float nebA = pow(fbm(dir * 1.7 + 11.0, 4), 3.0);
  float nebB = pow(fbm(dir * 1.3 - 7.0, 4), 3.0);
  col += vec3(0.55, 0.16, 0.32) * nebA * 0.5 + vec3(0.12, 0.28, 0.6) * nebB * 0.4;
  return col * 0.12;
}

void main() {
  vec3 dir = normalize(faceDir(uFace, gl_FragCoord.xy / uSize));
  float band = galacticBand(dir);
  vec3 col = galaxy(dir);
  col += starLayer(dir, 300.0, 0.02 + 0.10 * band, 0.8, 0.0) * 0.35; // 희미한 별 (은하수에 더 많이)
  col += starLayer(dir, 120.0, 0.05, 1.0, 41.0) * 0.8;               // 보통 별
  col += starLayer(dir, 40.0, 0.04, 1.4, 83.0) * 1.6;                // 드물고 밝은 별
  fragColor = vec4(col, 1.0);
}
`;
