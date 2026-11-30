// 현재 상태(설정, 시점, 배경)를 렌더러가 한 프레임 그리는 데 필요한 값 묶음으로 바꾼다.
import { cross, dot, length, normalize, scale, sub } from '../math/vec3.js';
import { diskTemperatureNorm } from '../physics/disk.js';
import { gravitationalBlueshift } from '../physics/observer.js';
import { shadowHalfAngle } from '../physics/info.js';
import { ISCO } from '../physics/constants.js';
import { DEFAULT_TRACE } from '../physics/geodesic.js';

const TEMP_NORM = diskTemperatureNorm(ISCO);
const PHOTO_DISTANCE = 30;   // 배경 평면: 블랙홀 뒤 30 r_s
const PHOTO_HALF_HEIGHT = 16;

export const NO_PHOTO = {
  enabled: false,
  texture: null,
  center: [0, 0, 0],
  normal: [0, 0, 1],
  right: [1, 0, 0],
  up: [0, 1, 0],
  mirror: false,
  brightness: 1,
};

/** 카메라에서 보아 블랙홀 바로 뒤에, 카메라를 마주 보는 배경 평면을 세운다. */
export function photoPlane(origin, screenRight, aspect, size) {
  const n = normalize(origin);
  const right = normalize(sub(screenRight, scale(n, dot(screenRight, n))));
  const up = normalize(cross(right, scale(n, -1)));
  const halfH = PHOTO_HALF_HEIGHT * size;
  return {
    center: scale(n, -PHOTO_DISTANCE),
    normal: n,
    right: scale(right, halfH * aspect),
    up: scale(up, halfH),
  };
}

/**
 * 설명 모드에서 그릴 그림자 경계의 cos (블랙홀 방향 기준).
 * 떨어지는 관측자는 광행차 때문에 그림자를 더 작게 본다: cos α' = (cos α + β) / (1 + β cos α)
 */
export function shadowEdgeCos(r, betaMag) {
  const c = Math.cos(shadowHalfAngle(r));
  return (c + betaMag) / (1 + betaMag * c);
}

export function buildFrame({ settings, ray, beta, time, renderScale, photo }) {
  const r = length(ray.origin);
  return {
    renderScale,
    time,
    ray,
    observer: { beta, shift: gravitationalBlueshift(r) },
    trace: {
      maxSteps: settings.quality.maxSteps,
      stepScale: DEFAULT_TRACE.stepScale,
      escapeRadius: Math.max(DEFAULT_TRACE.escapeRadius, r * 1.5),
    },
    doppler: settings.physics.doppler,
    disk: {
      enabled: settings.disk.enabled,
      inner: ISCO,
      outer: settings.disk.outer,
      temperature: settings.disk.temperature,
      temperatureNorm: TEMP_NORM,
      brightness: settings.disk.brightness,
      spin: settings.disk.spin,
    },
    sky: { brightness: settings.background.skyBrightness },
    photo,
    guide: { enabled: settings.physics.guide, shadowCos: shadowEdgeCos(r, length(beta)) },
    post: { ...settings.post },
  };
}
