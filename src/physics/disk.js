// 얇은 강착 원반: 원반 면(y = 0)에서 각 반지름마다 케플러 원궤도로 돈다. 셰이더도 같은 식을 쓴다.

import { ISCO, MASS } from './constants.js';

/** 원궤도 각속도 Ω = √(M / r³) (좌표 시간 기준) */
export function diskOmega(r) {
  return Math.sqrt(MASS / (r * r * r));
}

/** 원궤도 물질의 u^t = 1/√(1 − 3M/r) (중력 시간 지연 + 운동에 의한 시간 지연) */
export function diskUt(r) {
  return 1 / Math.sqrt(1 - (3 * MASS) / r);
}

/**
 * 원반에서 나온 빛이 무한히 먼 곳에 도착했을 때의 진동수 비율 g = ν_관측 / ν_방출.
 * Lz = 빛의 각운동량(원반 회전축 방향 성분) / 에너지. 다가오는 쪽은 Lz > 0 → g > 1 (청색편이).
 */
export function diskRedshift(r, Lz) {
  return 1 / (diskUt(r) * (1 - diskOmega(r) * Lz));
}

/** 온도 분포의 모양 T ∝ r^(-3/4) (1 − √(r_in/r))^(1/4). 최댓값은 r = (49/36) r_in 에서 나온다. */
export function diskTemperatureProfile(r, rIn = ISCO) {
  if (r <= rIn) return 0;
  return Math.pow(r, -0.75) * Math.pow(1 - Math.sqrt(rIn / r), 0.25);
}

/** 온도 분포의 최댓값이 1이 되도록 곱할 값 */
export function diskTemperatureNorm(rIn = ISCO) {
  return 1 / diskTemperatureProfile((49 / 36) * rIn, rIn);
}

/** 원반 물질의 공전 속도 (그 자리에 정지한 관측자가 잰 값, 광속 비율) */
export function diskOrbitalSpeed(r) {
  return Math.sqrt(MASS / (r - 2 * MASS));
}
