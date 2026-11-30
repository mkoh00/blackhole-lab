// 빛의 경로 적분과 관측자 변환. src/physics/geodesic.js, observer.js 와 같은 알고리즘이다.
// 단위: r_s = 1. 가속도 a = -1.5 h² x / r⁵ (h = |x × v|).
export default /* glsl */ `
vec3 bhAccel(vec3 x, float h2) {
  float r2 = dot(x, x);
  float r = sqrt(r2);
  return x * (-1.5 * h2 / (r2 * r2 * r));
}

float bhStepSize(float r, float stepScale) {
  return clamp(stepScale * r, 0.005, 50.0);
}

void bhRk4(inout vec3 x, inout vec3 v, float h2, float dt) {
  vec3 a1 = bhAccel(x, h2);
  vec3 v2 = v + a1 * (dt * 0.5);
  vec3 a2 = bhAccel(x + v * (dt * 0.5), h2);
  vec3 v3 = v + a2 * (dt * 0.5);
  vec3 a3 = bhAccel(x + v2 * (dt * 0.5), h2);
  vec3 v4 = v + a3 * dt;
  vec3 a4 = bhAccel(x + v3 * dt, h2);
  x += (dt / 6.0) * (v + 2.0 * v2 + 2.0 * v3 + v4);
  v += (dt / 6.0) * (a1 + 2.0 * a2 + 2.0 * a3 + a4);
}

// 정지 관측자가 본 방향 → 적분 시작 속도 (접선 성분을 1/√(1 - 1/r) 배)
vec3 staticDirToVelocity(vec3 pos, vec3 dir) {
  float r = length(pos);
  vec3 rHat = pos / r;
  vec3 radial = rHat * dot(dir, rHat);
  return radial + (dir - radial) / sqrt(max(1.0 - 1.0 / r, 1e-6));
}

// 광행차: 속도 beta로 움직이는 관측자가 본 방향 → 정지 관측자 기준 방향.
// doppler = 움직이는 관측자가 잰 빛 에너지 / 정지 관측자가 잰 빛 에너지
vec3 aberrate(vec3 dir, vec3 beta, out float doppler) {
  float b = length(beta);
  if (b < 1e-6) {
    doppler = 1.0;
    return dir;
  }
  vec3 w = beta / b;
  float par = dot(dir, w);
  vec3 perp = dir - w * par;
  float denom = 1.0 - b * par;
  float invGamma = sqrt(1.0 - b * b);
  doppler = invGamma / denom;
  return normalize(w * ((par - b) / denom) + perp * (invGamma / denom));
}
`;
