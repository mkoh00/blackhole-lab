// 블랙홀 본체: 픽셀마다 눈에서 광선을 거꾸로 쏴서 휘는 경로를 따라간다.
// 광선은 '눈(uRayOrigin) → 화면 평면 위 점'으로 정의한다. 일반 카메라와 머리 추적 창문 모드가 같은 식을 쓴다.
import common from './common.glsl.js';
import geodesic from './geodesic.glsl.js';
import disk from './disk.glsl.js';

export default /* glsl */ `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec3 uRayOrigin;      // 눈 위치
uniform vec3 uPlaneCenter;    // 화면 평면 중심
uniform vec3 uPlaneRight;     // 화면 가로 절반 길이 벡터
uniform vec3 uPlaneUp;        // 화면 세로 절반 길이 벡터
uniform vec3 uObserverBeta;   // 관측자 속도 (정지 관측자 기준, 광속 비율)
uniform float uObserverShift; // 관측자 위치의 중력 청색편이 1/√(1 - 1/r)

uniform int uMaxSteps;
uniform float uStepScale;
uniform float uEscapeRadius;
uniform bool uDiskEnabled;

uniform samplerCube uSky;
uniform float uSkyBrightness;

uniform bool uPhotoEnabled;   // 배경 사진(또는 웹캠) 평면
uniform sampler2D uPhoto;
uniform vec3 uPhotoCenter;
uniform vec3 uPhotoNormal;    // 카메라 쪽을 향하는 법선
uniform vec3 uPhotoRight;     // 가로 절반 길이 벡터
uniform vec3 uPhotoUp;        // 세로 절반 길이 벡터
uniform bool uPhotoMirror;
uniform float uPhotoBrightness;

uniform bool uGuide;          // 설명 모드: 이론상 그림자 경계 표시
uniform float uShadowCos;     // 그림자 반각의 cos (블랙홀 방향 기준)

${common}
${geodesic}
${disk}

// 무한히 먼 곳에서 온 빛을 관측자 기준으로 편이시킨다 (밝기 g³, 색은 6500K 기준으로 이동).
// 낙하 중에는 g가 3을 넘어 밝기가 수십 배가 되므로, 화면이 하얗게 타지 않도록 밝기 배율만 4배로 제한한다.
vec3 shiftLight(vec3 c, float g) {
  g = clamp(mix(1.0, g, uDoppler), 0.05, 6.0);
  vec3 tint = blackbody(6500.0 * g) / blackbody(6500.0);
  return c * tint * min(g * g * g, 4.0);
}

void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  vec3 target = uPlaneCenter + uPlaneRight * ndc.x + uPlaneUp * ndc.y;
  vec3 dirSeen = normalize(target - uRayOrigin);

  float doppler;
  vec3 dirStatic = aberrate(dirSeen, uObserverBeta, doppler);
  float obsShift = doppler * uObserverShift;

  vec3 x = uRayOrigin;
  vec3 v = staticDirToVelocity(x, dirStatic);
  vec3 L = cross(x, v);
  float h2 = dot(L, L);
  float Lz = -L.y; // 실제 빛은 광선과 반대로 진행하므로 부호를 뒤집는다

  vec3 color = vec3(0.0);
  float transmit = 1.0;
  bool escaped = false;
  bool hitPhoto = false;
  vec2 photoUv = vec2(0.0);

  for (int i = 0; i < 2000; i++) {
    if (i >= uMaxSteps) break;
    float r = length(x);
    float radial = dot(x, v);
    if (r < 1.0 || (r < 1.5 && radial < 0.0)) break;            // 빨려 들어감
    if (r > uEscapeRadius && radial > 0.0) { escaped = true; break; } // 탈출

    vec3 xPrev = x;
    bhRk4(x, v, h2, bhStepSize(r, uStepScale));

    if (uDiskEnabled && xPrev.y * x.y < 0.0) {
      vec3 p = mix(xPrev, x, xPrev.y / (xPrev.y - x.y));
      vec4 d = diskSample(p, Lz, obsShift);
      color += transmit * d.rgb;
      transmit *= 1.0 - d.a;
      if (transmit < 0.01) break;
    }

    if (uPhotoEnabled) {
      float s0 = dot(xPrev - uPhotoCenter, uPhotoNormal);
      float s1 = dot(x - uPhotoCenter, uPhotoNormal);
      if (s0 > 0.0 && s1 <= 0.0) {
        vec3 q = mix(xPrev, x, s0 / (s0 - s1)) - uPhotoCenter;
        vec2 uv = vec2(dot(q, uPhotoRight) / dot(uPhotoRight, uPhotoRight),
                       dot(q, uPhotoUp) / dot(uPhotoUp, uPhotoUp)) * 0.5 + 0.5;
        if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) {
          hitPhoto = true;
          photoUv = uPhotoMirror ? vec2(1.0 - uv.x, uv.y) : uv;
          break;
        }
      }
    }
  }

  // 텍스처 샘플은 분기 밖에서 해야 밉맵 선택(미분)이 정상 동작한다.
  // 다만 이웃 픽셀이 그림자 안이거나 다른 것을 맞은 경계에서는 미분이 터져서 엉뚱한 흐린 색이
  // 점선처럼 보이므로, 그런 경계 픽셀은 가장 선명한 단계(LOD 0)를 쓴다.
  vec3 skyDir = normalize(v);
  bool skyEdge = fwidth(escaped ? 1.0 : 0.0) > 0.0;
  vec3 skyAuto = texture(uSky, skyDir).rgb;
  vec3 skySharp = textureLod(uSky, skyDir, 0.0).rgb;
  vec3 sky = (skyEdge ? skySharp : skyAuto) * uSkyBrightness;
  bool photoEdge = fwidth(hitPhoto ? 1.0 : 0.0) > 0.0;
  vec3 photoAuto = texture(uPhoto, photoUv).rgb;
  vec3 photoSharp = textureLod(uPhoto, photoUv, 0.0).rgb;
  vec3 photo = (photoEdge ? photoSharp : photoAuto) * uPhotoBrightness;
  vec3 background = hitPhoto ? photo : (escaped ? sky : vec3(0.0));
  color += transmit * shiftLight(background, obsShift);

  if (uGuide) {
    float c = dot(dirSeen, -normalize(uRayOrigin));
    float w = fwidth(c) * 1.5;
    float line = 1.0 - smoothstep(0.0, w, abs(c - uShadowCos));
    color = mix(color, vec3(0.2, 0.9, 1.0), line * 0.8);
  }

  fragColor = vec4(color, 1.0);
}
`;
