// 창문 모드 수학: 눈 위치 추정, 창문 투영, 떨림 보정 필터
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eyesToHead, viewportGeometry } from '../src/tracking/headPose.js';
import { windowRay, eyeFromHead } from '../src/view/windowCamera.js';
import { OneEuroFilter } from '../src/tracking/oneEuroFilter.js';
import { length, normalize, sub, dot } from '../src/math/vec3.js';

const close = (a, b, eps) => Math.abs(a - b) < eps;
const FOV = 60;
const W = 640;
const H = 480;
const f = W / 2 / Math.tan(Math.PI / 6);

/** 머리가 (x, y, z) mm에 있을 때 카메라에 찍히는 두 눈 위치 (카메라 높이 camY) */
function project(x, y, z, camY) {
  const toImg = (ex) => ({ x: (-(ex / z) * f + W / 2) / W, y: (-((y - camY) / z) * f + H / 2) / H });
  return [toImg(x - 31.5), toImg(x + 31.5)];
}

test('눈 두 점에서 머리 위치를 되돌려 구한다 (정면·옆·위)', () => {
  const camY = 120;
  for (const [x, y, z] of [[0, 120, 600], [150, 60, 500], [-200, 200, 750]]) {
    const [a, b] = project(x, y, z, camY);
    const head = eyesToHead(a, b, W, H, FOV, camY);
    assert.ok(close(head[0], x, 1e-6) && close(head[1], y, 1e-6) && close(head[2], z, 1e-6), JSON.stringify(head));
  }
});

test('카메라 영상의 왼쪽에 보이면 사용자 기준 오른쪽(+x)이다', () => {
  const head = eyesToHead({ x: 0.2, y: 0.5 }, { x: 0.28, y: 0.5 }, W, H, FOV, 0);
  assert.ok(head[0] > 0);
});

test('전체화면 보기 영역은 화면 중심에 있고, 14인치 16:10이면 높이가 약 188mm', () => {
  const g = viewportGeometry({ screenW: 1920, screenH: 1200, left: 0, top: 0, width: 1920, height: 1200, fullscreen: true }, 14);
  assert.ok(close(g.center[0], 0, 1e-9) && close(g.center[1], 0, 1e-9));
  assert.ok(close(g.halfHeight * 2, 188.4, 0.5), `높이 ${g.halfHeight * 2}`);
});

test('창문 투영: 정면 기준 위치에서는 궤도 시점과 같은 구도가 된다', () => {
  const geometry = { center: [0, 0], halfWidth: 150, halfHeight: 94 };
  const orbitPos = [0, 2, 20];
  const fovY = (55 * Math.PI) / 180;
  const nominal = 550;
  const ray = windowRay({ orbitPos, eye: [0, 0, nominal], geometry, nominal, depthMm: 400, fovY });

  // 화면 중심을 지나는 광선은 블랙홀 중심을 향한다
  const toCenter = normalize(sub(ray.planeCenter, ray.origin));
  assert.ok(close(dot(toCenter, normalize(orbitPos)), -1, 1e-9));

  // 화면 위쪽 끝까지의 각도 / 블랙홀 반지름 1 r_s의 겉보기 각도 비율이 궤도 시점과 같다
  const Rw = length(ray.origin);
  const windowRatio = (1 / Rw) / (geometry.halfHeight / nominal);
  const orbitRatio = (1 / length(orbitPos)) / Math.tan(fovY / 2);
  assert.ok(close(windowRatio, orbitRatio, 1e-9));

  // 블랙홀은 화면 뒤 400mm에 있다
  const behind = length(ray.planeCenter) * ray.mmPerUnit;
  assert.ok(close(behind, 400, 1e-6));
});

test('창문 투영: 고개를 오른쪽으로 옮기면 눈도 장면에서 오른쪽으로 옮겨진다', () => {
  const geometry = { center: [0, 0], halfWidth: 150, halfHeight: 94 };
  const args = { orbitPos: [0, 0, 20], geometry, nominal: 550, depthMm: 400, fovY: 1 };
  const a = windowRay({ ...args, eye: [0, 0, 550] });
  const b = windowRay({ ...args, eye: [100, 0, 550] });
  const moved = sub(b.origin, a.origin);
  assert.ok(dot(moved, a.basis.right) > 0);
  assert.ok(close(length(moved) * a.mmPerUnit, 100, 1e-6));
});

test('보정: 보정한 자리가 화면 정면이 되고, 효과 강도만큼 움직임이 커진다', () => {
  const geometry = { center: [0, 0], halfWidth: 150, halfHeight: 94 };
  const cal = [40, 100, 600];
  const same = eyeFromHead(cal, cal, geometry, 2);
  assert.deepEqual(same.eye, [0, 0, 600]);
  const moved = eyeFromHead([50, 100, 600], cal, geometry, 2);
  assert.equal(moved.eye[0], 20);
});

test('떨림 보정 필터: 일정한 값은 그대로, 튀는 값은 누그러뜨린다', () => {
  const flt = new OneEuroFilter({ minCutoff: 1, beta: 0 });
  for (let i = 0; i < 30; i++) flt.filter(10, 1 / 30);
  assert.ok(close(flt.value, 10, 1e-9));
  const out = flt.filter(20, 1 / 30);
  assert.ok(out > 10 && out < 15);
});
