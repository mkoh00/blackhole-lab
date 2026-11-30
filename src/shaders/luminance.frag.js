// 자동 노출용: 화면을 작게(128×64) 줄여서 '어둡지 않은 픽셀'의 밝기 합과 개수를 기록한다.
// 밉맵의 마지막 단계(1×1)에서 x / y 가 밝은 부분의 평균 밝기가 된다.
// (그냥 평균을 내면 블랙홀 그림자 같은 검은 영역 때문에 눈부신 장면도 평균이 낮게 나온다.)
export default /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uHdr;
uniform float uLod;
void main() {
  float lum = dot(textureLod(uHdr, vUv, uLod).rgb, vec3(0.2126, 0.7152, 0.0722));
  float lit = step(0.03, lum);
  fragColor = vec4(lum * lit, lit, 0.0, 1.0);
}
`;
