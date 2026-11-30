// 카메라 → 셰이더 광선 정의(눈 위치 + 화면 평면)로 바꾼다.
import { add, cross, normalize, rotateAround, scale } from '../math/vec3.js';

const WORLD_UP = [0, 1, 0];

/** 바라보는 방향으로 좌표축(앞/오른쪽/위)을 만든다. */
export function lookBasis(forward, upHint = WORLD_UP) {
  const f = normalize(forward);
  let right = cross(f, upHint);
  if (right[0] ** 2 + right[1] ** 2 + right[2] ** 2 < 1e-8) right = cross(f, [0, 0, 1]);
  right = normalize(right);
  const up = cross(right, f);
  return { forward: f, right, up };
}

/** 좌우(yaw), 위아래(pitch)로 고개를 돌린 좌표축 */
export function turnBasis(basis, yaw, pitch) {
  let { forward, right, up } = basis;
  forward = rotateAround(forward, up, -yaw);
  right = rotateAround(right, up, -yaw);
  forward = rotateAround(forward, right, pitch);
  up = rotateAround(up, right, pitch);
  return { forward: normalize(forward), right: normalize(right), up: normalize(up) };
}

/** 일반 원근 카메라: 눈 앞 거리 1에 화면 평면이 있다고 본다. */
export function perspectiveRay(origin, basis, fovY, aspect) {
  const t = Math.tan(fovY / 2);
  return {
    origin,
    planeCenter: add(origin, basis.forward),
    planeRight: scale(basis.right, t * aspect),
    planeUp: scale(basis.up, t),
  };
}
