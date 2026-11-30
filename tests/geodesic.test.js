// 빛 경로 적분기를 교과서 값과 비교한다. 실행: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { traceRay, angleBetween } from '../src/physics/geodesic.js';
import { CRITICAL_IMPACT } from '../src/physics/constants.js';

const FAR = 1000;
const LONG = { maxSteps: 20000, escapeRadius: 2 * FAR };

/** x = −FAR 에서 +x 방향으로, 충돌 변수 b 만큼 비켜서 쏜 광선 */
function shoot(b, far = FAR, extra = {}) {
  return traceRay([-far, b, 0], [1, 0, 0], { ...LONG, escapeRadius: 2 * far, ...extra });
}

/** 슈바르츠실트 최근접 거리: r³ − b² r + b² = 0 의 가장 큰 근 (b > b_c) */
function closestApproach(b) {
  let lo = 1.5;
  let hi = b + 1;
  const f = (r) => r * r * r - b * b * r + b * b;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}

function findCaptureThreshold() {
  let lo = 2.0; // 빨려 들어감
  let hi = 3.5; // 탈출
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (shoot(mid).fate === 'escaped') hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}

test('빨려 들어가는 경계(충돌 변수)가 3√3/2 r_s ≈ 2.598 과 맞는다', (t) => {
  const bc = findCaptureThreshold();
  t.diagnostic(`측정 b_c = ${bc.toFixed(6)}, 이론 = ${CRITICAL_IMPACT.toFixed(6)}`);
  assert.ok(Math.abs(bc - CRITICAL_IMPACT) < 0.003, `b_c = ${bc}`);
});

test('경계 바로 바깥을 지나는 빛은 광자구(1.5 r_s) 근처까지 다가간다', (t) => {
  const b = CRITICAL_IMPACT * 1.001;
  const res = shoot(b);
  const expected = closestApproach(b);
  t.diagnostic(`최근접 측정 = ${res.minR.toFixed(4)}, 이론 = ${expected.toFixed(4)}`);
  assert.equal(res.fate, 'escaped');
  assert.ok(Math.abs(res.minR - expected) < 0.02, `minR = ${res.minR}`);
  assert.ok(Math.abs(res.minR - 1.5) < 0.1);
});

test('중간 거리(b = 4, 6)의 최근접 거리가 이론값과 맞는다', (t) => {
  for (const b of [4, 6]) {
    const res = shoot(b);
    const expected = closestApproach(b);
    t.diagnostic(`b = ${b}: 측정 ${res.minR.toFixed(4)}, 이론 ${expected.toFixed(4)}`);
    assert.ok(Math.abs(res.minR - expected) < 0.01);
  }
});

test('약한 중력장에서 휘는 각도가 2r_s/b + (15π/16)(r_s/b)² 와 맞는다', (t) => {
  for (const b of [100, 1000]) {
    const far = 1e6;
    // 아주 먼 곳에서 출발하므로 스텝 길이 상한(셰이더용 50)을 푼다.
    const res = shoot(b, far, { maxStep: 1e9 });
    assert.equal(res.fate, 'escaped');
    const deflection = angleBetween([1, 0, 0], res.v);
    const expected = 2 / b + (15 * Math.PI) / 16 / (b * b);
    t.diagnostic(`b = ${b}: 측정 ${deflection.toExponential(6)}, 이론 ${expected.toExponential(6)}`);
    assert.ok(Math.abs(deflection - expected) / expected < 2e-3);
  }
});

test('기본 설정(셰이더와 같은 예산)으로도 대부분의 광선이 끝까지 추적된다', () => {
  // 화면 대부분을 차지하는 b 범위에서 스텝 예산(400)을 넘지 않아야 한다.
  for (const b of [0.5, 1.5, 2.4, 2.7, 3, 5, 10, 30]) {
    const res = traceRay([-30, b, 0], [1, 0, 0]);
    assert.notEqual(res.fate, 'maxed', `b = ${b}`);
  }
});
