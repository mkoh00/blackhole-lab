// 최종 합성: HDR 이미지 + 블룸 → 노출 → ACES 톤매핑 → 감마 → 디더링
export default /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uHdr;
uniform sampler2D uBloom;
uniform bool uBloomEnabled;
uniform float uBloomStrength;
uniform float uExposure;
uniform float uAutoExposure; // 1이면 화면이 너무 밝을 때만 노출을 줄인다 (눈이 적응하듯)
uniform sampler2D uLum;      // luminance.frag: (밝은 픽셀 밝기 합, 밝은 픽셀 수)의 밉맵
uniform float uLumMaxLod;
uniform float uTime;

vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec3 hdr = texture(uHdr, vUv).rgb;
  if (uBloomEnabled) hdr += texture(uBloom, vUv).rgb * uBloomStrength;
  vec2 lm = textureLod(uLum, vec2(0.5), uLumMaxLod).rg;
  float brightMean = lm.x / max(lm.y, 1e-5);
  // 기준 0.28: 평소 궤도 화면(밝은 부분 평균 ≈ 0.13)은 그대로 두고, 눈부신 장면만 어둡게 한다.
  float autoGain = lm.y > 1e-5 ? min(1.0, 0.28 / max(brightMean, 1e-4)) : 1.0;
  vec3 col = aces(hdr * uExposure * mix(1.0, autoGain, uAutoExposure));
  vec2 q = vUv - 0.5;
  col *= 1.0 - dot(q, q) * 0.4;
  col = pow(col, vec3(1.0 / 2.2));
  col += (hash12(gl_FragCoord.xy + fract(uTime) * 97.0) - 0.5) / 255.0;
  fragColor = vec4(col, 1.0);
}
`;
