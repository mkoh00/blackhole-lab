// 창문 모드: 모니터를 '블랙홀이 뒤에 있는 창문'으로 만든다.
// 눈 위치에서 화면(창문)의 실제 위치로 광선을 쏘므로, 고개를 움직이면 창문 너머를 보는 것처럼 원근이 바뀐다.
//
// 장면 배치 (r_s 단위):
//   - 창문은 궤도 카메라가 블랙홀을 바라보는 방향(n)에 수직으로 서 있다.
//   - 정면 기준 거리(nominal)에서 보면 궤도 시점과 같은 구도가 되도록 눈-블랙홀 거리 Rw를 정한다.
//   - 블랙홀 중심은 화면 뒤 depthMm에 있다. 그래서 1 r_s = k mm, k = (nominal + depthMm) / Rw.
import { add, length, normalize, scale } from '../math/vec3.js';
import { lookBasis } from './rays.js';

/** 정면 기준 거리 기본값 (mm). 보정 전까지 쓴다. */
export const NOMINAL_DISTANCE_MM = 550;

/**
 * @param {object} p
 * @param {number[]} p.orbitPos 궤도 카메라 위치 (방향과 구도의 기준)
 * @param {number[]} p.eye 눈 위치 (mm, 화면 중심 기준)
 * @param {object} p.geometry viewportGeometry() 결과
 * @param {number} p.nominal 정면 기준 거리 (mm)
 * @param {number} p.depthMm 블랙홀 중심이 화면 뒤로 들어간 깊이 (mm)
 * @param {number} p.fovY 궤도 시점 세로 시야각 (라디안)
 */
export function windowRay({ orbitPos, eye, geometry, nominal, depthMm, fovY }) {
  const R = length(orbitPos);
  const n = normalize(orbitPos);
  const { right, up } = lookBasis(scale(n, -1));
  const halfH = geometry.halfHeight;
  const Rw = (R * Math.tan(fovY / 2)) / (halfH / nominal);
  const k = (nominal + depthMm) / Rw;
  const windowCenter = scale(n, (Rw * depthMm) / (nominal + depthMm));
  const toWorld = (v) => add(add(scale(right, v[0] / k), scale(up, v[1] / k)), scale(n, v[2] / k));

  const safeEye = [eye[0], eye[1], Math.max(eye[2], 100)];
  return {
    origin: add(windowCenter, toWorld(safeEye)),
    planeCenter: add(windowCenter, toWorld([geometry.center[0], geometry.center[1], 0])),
    planeRight: scale(right, geometry.halfWidth / k),
    planeUp: scale(up, halfH / k),
    basis: { forward: scale(n, -1), right, up },
    mmPerUnit: k,
  };
}

/**
 * 측정된 머리 위치 → 실제로 쓸 눈 위치 (mm).
 * 보정(calibration)한 자리를 화면 정면으로 보고, 그 자리에서 움직인 만큼에 gain을 곱한다.
 * @param {number[]} head 측정된 머리 위치
 * @param {number[] | null} calibrated 보정할 때의 머리 위치 (없으면 실제 위치를 그대로 쓴다)
 */
export function eyeFromHead(head, calibrated, geometry, gain) {
  const base = calibrated ?? [geometry.center[0], geometry.center[1], NOMINAL_DISTANCE_MM];
  const nominal = calibrated ? calibrated[2] : NOMINAL_DISTANCE_MM;
  return {
    eye: [
      geometry.center[0] + (head[0] - base[0]) * gain,
      geometry.center[1] + (head[1] - base[1]) * gain,
      nominal + (head[2] - base[2]) * gain,
    ],
    nominal,
  };
}
