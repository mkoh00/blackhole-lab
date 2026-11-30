// 강착 원반: 얇은 원반(y = 0 평면), 각 반지름이 케플러 속도로 +y 축 둘레를 돈다.
// src/physics/disk.js 와 같은 식이다. (common.glsl의 fbm, blackbody가 먼저 있어야 한다)
export default /* glsl */ `
uniform float uDiskInner;     // 안쪽 경계 (ISCO = 3)
uniform float uDiskOuter;     // 바깥 경계
uniform float uDiskTemp;      // 가장 뜨거운 곳의 온도 (K)
uniform float uDiskTempNorm;  // 온도 분포 최댓값을 1로 만드는 값
uniform float uDiskBrightness;
uniform float uDiskSpin;      // 회전 애니메이션 속도 배율
uniform float uDoppler;       // 0 = 영화 스타일(편이 없음), 1 = 물리 정확
uniform float uTime;

// 원반 무늬. 두 겹을 시간차로 섞어서, 안팎 회전 속도 차이로 무늬가 끝없이 감기는 것을 막는다.
float diskPatternLayer(float r, float phi, float t, float seed) {
  float phase = phi + sqrt(0.5 / (r * r * r)) * t;
  vec2 cs = vec2(cos(phase), sin(phase));
  float lr = log(r);
  float n = fbm(vec3(cs * 2.3 + seed, lr * 7.0 + seed * 3.0), 4);
  float streaks = fbm(vec3(cs * 9.0 - seed, lr * 28.0), 2);
  float rings = 0.5 + 0.5 * sin(lr * 46.0 + n * 7.0);
  float d = clamp(n * 1.5 - 0.2, 0.0, 1.0) * mix(0.6, 1.0, rings) * mix(0.7, 1.15, streaks);
  return d;
}

float diskDensity(float r, float phi) {
  const float PERIOD = 40.0;
  float tt = uTime * uDiskSpin / PERIOD;
  float f0 = fract(tt);
  float f1 = fract(tt + 0.5);
  float w0 = 1.0 - abs(2.0 * f0 - 1.0);
  float w1 = 1.0 - w0;
  return w0 * diskPatternLayer(r, phi, f0 * PERIOD, floor(tt) * 1.37)
       + w1 * diskPatternLayer(r, phi, f1 * PERIOD, floor(tt + 0.5) * 1.37 + 5.1);
}

// 원반 면을 지나는 점 p에서 보이는 빛. rgb = 이미 alpha가 곱해진 색, a = 불투명도.
// Lz: 빛의 각운동량(+y 성분)/에너지, obsShift: 관측자 쪽 에너지 배율
vec4 diskSample(vec3 p, float Lz, float obsShift) {
  float r = length(p.xz);
  if (r < uDiskInner || r > uDiskOuter) return vec4(0.0);

  float omega = sqrt(0.5 / (r * r * r));
  float ut = 1.0 / sqrt(1.0 - 1.5 / r);
  float g = obsShift / (ut * (1.0 - omega * Lz));
  g = mix(1.0, g, uDoppler);

  float profile = pow(r, -0.75) * pow(max(1.0 - sqrt(uDiskInner / r), 0.0), 0.25) * uDiskTempNorm;
  float tObs = uDiskTemp * profile * g;

  float edge = smoothstep(uDiskInner, uDiskInner * 1.06, r) * (1.0 - smoothstep(uDiskOuter * 0.7, uDiskOuter, r));
  float alpha = clamp((0.15 + 1.2 * diskDensity(r, atan(p.z, p.x))) * edge, 0.0, 0.98);

  // 방출 세기 ∝ T⁴. 관측 밝기: 전체 에너지는 g⁴ 배지만 눈에 보이는 대역만 보면 이보다 완만해서
  // 흔히 쓰는 g³ 근사를 쓴다 (색은 위에서 관측 온도 gT로 따로 바꾼다).
  float gI = min(g, 2.0); // 낙하 중 극단적인 청색편이로 화면이 하얗게 타는 것을 막는다 (색 변화는 그대로)
  float intensity = 1.4 * profile * profile * profile * profile * gI * gI * gI * uDiskBrightness;
  return vec4(blackbody(tObs) * intensity * alpha, alpha);
}
`;
