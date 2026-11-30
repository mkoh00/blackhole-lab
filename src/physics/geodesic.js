// 슈바르츠실트 시공간에서 빛(영 측지선)의 경로를 적분한다.
//
// 공간 좌표를 유클리드 공간처럼 다루면, 광선 궤도 방정식
//     u'' + u = 1.5 u²      (u = 1/r, r_s = 1)
// 과 똑같은 궤도를 주는 가속도는
//     a = -1.5 h² x / r⁵    (h = |x × v|, 적분 동안 보존됨)
// 이다. 셰이더(src/shaders/geodesic.glsl.js)도 같은 알고리즘을 쓰고,
// 이 파일은 Node에서 교과서 값과 비교하는 수치 검증용이다.

import { PHOTON_SPHERE } from './constants.js';

/** 셰이더와 같은 기본 적분 설정 */
export const DEFAULT_TRACE = {
  stepScale: 0.06, // 한 스텝 길이 = stepScale × r
  minStep: 0.005,
  maxStep: 50,
  maxSteps: 400,
  escapeRadius: 100, // 이보다 멀리서 바깥으로 향하면 탈출로 본다
};

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

/** 위치 x에서의 가속도. h2 = |x × v|² */
export function accel(x, h2) {
  const r2 = dot(x, x);
  const r = Math.sqrt(r2);
  const k = (-1.5 * h2) / (r2 * r2 * r);
  return [x[0] * k, x[1] * k, x[2] * k];
}

export function stepSize(r, opts = DEFAULT_TRACE) {
  return Math.min(Math.max(opts.stepScale * r, opts.minStep), opts.maxStep);
}

/** 4차 룽게-쿠타 한 스텝. [x, v]를 새 배열로 돌려준다. */
export function rk4Step(x, v, h2, dt) {
  const add = (p, q, s) => [p[0] + q[0] * s, p[1] + q[1] * s, p[2] + q[2] * s];
  const a1 = accel(x, h2);
  const x2 = add(x, v, dt / 2);
  const v2 = add(v, a1, dt / 2);
  const a2 = accel(x2, h2);
  const x3 = add(x, v2, dt / 2);
  const v3 = add(v, a2, dt / 2);
  const a3 = accel(x3, h2);
  const x4 = add(x, v3, dt);
  const v4 = add(v, a3, dt);
  const a4 = accel(x4, h2);
  const nx = [0, 1, 2].map((i) => x[i] + (dt / 6) * (v[i] + 2 * v2[i] + 2 * v3[i] + v4[i]));
  const nv = [0, 1, 2].map((i) => v[i] + (dt / 6) * (a1[i] + 2 * a2[i] + 2 * a3[i] + a4[i]));
  return [nx, nv];
}

/**
 * 광선 하나를 끝까지 추적한다.
 * @returns {{fate: 'captured'|'escaped'|'maxed', x: number[], v: number[], steps: number, minR: number}}
 */
export function traceRay(x0, v0, options = {}) {
  const opts = { ...DEFAULT_TRACE, ...options };
  const L = cross(x0, v0);
  const h2 = dot(L, L);
  let x = x0.slice();
  let v = v0.slice();
  let minR = Math.sqrt(dot(x, x));

  for (let i = 0; i < opts.maxSteps; i++) {
    const r = Math.sqrt(dot(x, x));
    const radial = dot(x, v);
    // 지평선 안이거나, 광자구 안쪽에서 안으로 향하면 다시 나올 수 없다.
    if (r < 1.0 || (r < PHOTON_SPHERE && radial < 0)) {
      return { fate: 'captured', x, v, steps: i, minR };
    }
    // 바깥으로 향하는 빛은 광자구 밖에서 다시 돌아오지 않는다.
    if (r > opts.escapeRadius && radial > 0) {
      return { fate: 'escaped', x, v, steps: i, minR };
    }
    [x, v] = rk4Step(x, v, h2, stepSize(r, opts));
    minR = Math.min(minR, Math.sqrt(dot(x, x)));
  }
  return { fate: 'maxed', x, v, steps: opts.maxSteps, minR };
}

/** 두 방향 벡터 사이의 각도(라디안) */
export function angleBetween(a, b) {
  const c = dot(a, b) / Math.sqrt(dot(a, a) * dot(b, b));
  return Math.acos(Math.min(1, Math.max(-1, c)));
}
