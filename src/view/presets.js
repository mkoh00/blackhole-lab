// 시점 프리셋 (거리: r_s 단위, 각도: 라디안)
export const PRESETS = [
  { id: 'cinematic', label: '영화 각도', distance: 20, azimuth: 0.35, elevation: 0.07 },
  { id: 'edge', label: '옆에서', distance: 24, azimuth: 0.35, elevation: 0.015 },
  { id: 'top', label: '위에서', distance: 28, azimuth: 0.35, elevation: 1.3 },
  { id: 'close', label: '광자구 근처', distance: 4.2, azimuth: 0.35, elevation: 0.12 },
  { id: 'far', label: '멀리서', distance: 70, azimuth: 0.35, elevation: 0.22 },
];

export const DEFAULT_PRESET = PRESETS[0];
