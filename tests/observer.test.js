// 관측자 변환(정지 관측자 보정, 광행차)과 원반 적색편이를 검증한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { traceRay } from '../src/physics/geodesic.js';
import { aberrate, cameraRay, freeFallBeta, normalize } from '../src/physics/observer.js';
import { diskRedshift, diskTemperatureProfile, diskOrbitalSpeed } from '../src/physics/disk.js';
import { CRITICAL_IMPACT } from '../src/physics/constants.js';

const close = (a, b, eps) => Math.abs(a - b) < eps;

/** 정지 관측자(위치 +x 축의 r)가 블랙홀 방향에서 각도 α 만큼 벗어나 본 광선이 빨려 들어가는가 */
function capturedAt(r, alpha, beta = [0, 0, 0]) {
  const pos = [r, 0, 0];
  const dir = [-Math.cos(alpha), Math.sin(alpha), 0];
  const { v } = cameraRay(pos, dir, beta);
  return traceRay(pos, v, { maxSteps: 20000 }).fate !== 'escaped';
}

function shadowHalfAngle(r, beta) {
  let lo = 0;
  let hi = Math.PI;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (capturedAt(r, mid, beta)) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

test('정지 관측자가 보는 그림자 크기가 sin α = (b_c/r)√(1 − r_s/r) 와 맞는다', (t) => {
  for (const r of [3, 10, 30]) {
    const measured = shadowHalfAngle(r);
    const expected = Math.asin((CRITICAL_IMPACT / r) * Math.sqrt(1 - 1 / r));
    t.diagnostic(`r = ${r}: 측정 ${(measured * 180 / Math.PI).toFixed(3)}°, 이론 ${(expected * 180 / Math.PI).toFixed(3)}°`);
    assert.ok(close(measured, expected, 0.003));
  }
});

test('r = 3 r_s 에서는 그림자 반각이 정확히 45°다', () => {
  assert.ok(close(shadowHalfAngle(3), Math.PI / 4, 0.003));
});

test('광행차: 정지 상태면 그대로, 진행 방향은 그대로, 옆 방향은 뒤로 −β 만큼 기운다', () => {
  const d = normalize([0.3, -0.5, 0.8]);
  const same = aberrate(d, [0, 0, 0]);
  d.forEach((c, i) => assert.ok(close(same.dir[i], c, 1e-12)));
  assert.equal(same.doppler, 1);

  const beta = [0, 0, 0.6];
  const fwd = aberrate([0, 0, 1], beta);
  assert.ok(close(fwd.dir[2], 1, 1e-12));
  assert.ok(close(fwd.doppler, Math.sqrt((1 + 0.6) / (1 - 0.6)), 1e-12)); // 앞쪽 빛은 청색편이

  const side = aberrate([1, 0, 0], beta);
  assert.ok(close(side.dir[2], -0.6, 1e-12));
  assert.ok(close(Math.hypot(...side.dir), 1, 1e-12));
});

test('자유낙하 속도는 β = √(r_s/r), 안쪽 방향이다', () => {
  const b = freeFallBeta([4, 0, 0]);
  assert.ok(close(b[0], -0.5, 1e-12));
  assert.ok(close(b[1], 0, 1e-12));
});

test('떨어지는 관측자는 같은 자리의 정지 관측자보다 그림자를 작게 본다', (t) => {
  const r = 3;
  const stat = shadowHalfAngle(r);
  const fall = shadowHalfAngle(r, freeFallBeta([r, 0, 0]));
  t.diagnostic(`r = 3: 정지 ${(stat * 180 / Math.PI).toFixed(2)}°, 자유낙하 ${(fall * 180 / Math.PI).toFixed(2)}°`);
  assert.ok(fall < stat);
  // 광행차 공식 cos α' = (cos α + β) / (1 + β cos α), β = √(1/3), α = 45° → α' ≈ 24.20°
  const beta = Math.sqrt(1 / r);
  const c = Math.cos(Math.PI / 4);
  const expected = Math.acos((c + beta) / (1 + beta * c));
  assert.ok(close(fall, expected, 0.003), `측정 ${fall}, 이론 ${expected}`);
});

test('원반: 정면(Lz = 0)에서 본 진동수 비율은 √(1 − 1.5/r), ISCO 공전 속도는 광속의 절반', () => {
  assert.ok(close(diskRedshift(6, 0), Math.sqrt(1 - 1.5 / 6), 1e-12));
  assert.ok(diskRedshift(6, 3) > 1); // 다가오는 쪽은 청색편이
  assert.ok(diskRedshift(6, -3) < diskRedshift(6, 0)); // 멀어지는 쪽은 더 붉다
  assert.ok(close(diskOrbitalSpeed(3), 0.5, 1e-12));
});

test('원반 온도는 r = (49/36)·r_in 에서 가장 높다', () => {
  const peak = diskTemperatureProfile((49 / 36) * 3);
  for (let r = 3.01; r < 30; r += 0.05) {
    assert.ok(diskTemperatureProfile(r) <= peak + 1e-12);
  }
});
