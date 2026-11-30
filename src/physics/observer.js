// 관측자가 '보는 방향'을 적분용 좌표 속도로 바꾼다. 셰이더도 같은 식을 쓴다.
//
// 1) 정지 관측자(블랙홀 근처에 멈춰 떠 있는 관측자)의 국소 좌표계 방향 n:
//      v = (n·r̂) r̂ + (n − (n·r̂) r̂) / √(1 − r_s/r)
//    이렇게 하면 h = |x × v| 가 정확히 충돌 변수 b 가 된다 (sin α = (b/r)·√(1 − r_s/r)).
// 2) 움직이는 관측자(예: 자유낙하): 상대론적 광행차로 먼저 정지 관측자 기준 방향으로 바꾼다.
//
// 여기서 '방향'은 눈에서 장면 쪽으로 거꾸로 쏘는 광선의 방향이다 (실제 빛은 반대로 온다).

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

export function normalize(a) {
  const len = Math.sqrt(dot(a, a));
  return len > 0 ? scale(a, 1 / len) : [0, 0, 0];
}

/** 정지 관측자가 본 방향 dir(단위 벡터) → 적분 시작 속도 */
export function staticDirToVelocity(pos, dir) {
  const r = Math.sqrt(dot(pos, pos));
  const rHat = scale(pos, 1 / r);
  const radial = scale(rHat, dot(dir, rHat));
  const tangential = sub(dir, radial);
  return add(radial, scale(tangential, 1 / Math.sqrt(Math.max(1 - 1 / r, 1e-6))));
}

/**
 * 광행차: 정지 관측자 기준 속도 beta(벡터, |beta| < 1)로 움직이는 관측자가 본 방향 dir을
 * 정지 관측자 기준 방향으로 바꾼다.
 * doppler = (움직이는 관측자가 잰 빛 에너지) / (정지 관측자가 잰 빛 에너지)
 */
export function aberrate(dir, beta) {
  const b = Math.sqrt(dot(beta, beta));
  if (b < 1e-9) return { dir: dir.slice(), doppler: 1 };
  const w = scale(beta, 1 / b);
  const par = dot(dir, w);
  const perp = sub(dir, scale(w, par));
  const denom = 1 - b * par;
  const invGamma = Math.sqrt(1 - b * b);
  const out = add(scale(w, (par - b) / denom), scale(perp, invGamma / denom));
  return { dir: normalize(out), doppler: invGamma / denom };
}

/** 무한히 먼 곳에서 정지 상태로 떨어지기 시작한 관측자의 속도 (정지 관측자 기준): β = √(r_s/r), 안쪽 방향 */
export function freeFallBeta(pos) {
  const r = Math.sqrt(dot(pos, pos));
  return scale(pos, -Math.sqrt(1 / r) / r);
}

/** 정지 관측자가 받는 중력 청색편이: 무한히 먼 곳에서 온 빛의 에너지가 1/√(1 − r_s/r) 배가 된다 */
export function gravitationalBlueshift(r) {
  return 1 / Math.sqrt(Math.max(1 - 1 / r, 1e-6));
}

/**
 * 카메라 광선 하나를 준비한다.
 * @param pos 관측자 위치
 * @param dirSeen 관측자 눈 기준 방향 (단위 벡터)
 * @param beta 관측자 속도 (정지 관측자 기준). 정지 관측자면 [0,0,0]
 * @returns {{v: number[], shift: number}} shift = 무한히 먼 곳에서 온 빛의 에너지 배율
 */
export function cameraRay(pos, dirSeen, beta = [0, 0, 0]) {
  const { dir, doppler } = aberrate(dirSeen, beta);
  const r = Math.sqrt(dot(pos, pos));
  return { v: staticDirToVelocity(pos, dir), shift: doppler * gravitationalBlueshift(r) };
}
