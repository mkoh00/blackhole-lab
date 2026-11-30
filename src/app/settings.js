// 사용자가 바꿀 수 있는 설정값과 기본값. 'disk.temperature' 같은 경로 문자열로 읽고 쓴다.

export const DEFAULT_SETTINGS = {
  view: {
    fovDeg: 55,
    autoRotate: true,
  },
  disk: {
    enabled: true,
    temperature: 6500, // 가장 뜨거운 곳의 온도 (K)
    brightness: 1.0,
    spin: 1.0,
    outer: 14,
  },
  physics: {
    doppler: 1.0, // 0 = 영화 스타일, 1 = 물리 정확
    guide: false, // 이론상 그림자 경계 표시
  },
  camera: {
    diagonalInch: 14, // 모니터 대각선 (인치)
    depthMm: 400, // 블랙홀 중심이 화면 뒤로 들어간 깊이
    gain: 1.0, // 머리 움직임 배율 (1 = 실제 그대로)
    fovDeg: 62, // 웹캠 가로 화각
    preview: true,
  },
  background: {
    mode: 'stars', // stars | pattern | photo | webcam
    skyBrightness: 1.0,
    photoBrightness: 1.0,
    photoSize: 1.0,
  },
  post: {
    exposure: 1.0,
    autoExposure: true,
    bloomEnabled: true,
    bloomStrength: 0.55,
    bloomThreshold: 1.4,
  },
  quality: {
    mode: 'balanced', // balanced | smooth | manual
    manualScale: 0.6,
    maxSteps: 300,
  },
};

export function createSettings() {
  return structuredClone(DEFAULT_SETTINGS);
}

export function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

export function setPath(obj, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  const target = keys.reduce((o, k) => o[k], obj);
  target[last] = value;
}
