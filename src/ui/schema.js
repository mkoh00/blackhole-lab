// 설정 패널 구성. actions에는 버튼을 눌렀을 때 할 일이 들어온다.
import { PRESETS } from '../view/presets.js';

export const CAMERA_INTRO =
  '창문 모드: 웹캠으로 머리 위치를 따라가요. 고개를 움직이면 모니터 너머의 블랙홀을 다른 각도에서 들여다볼 수 있어요. 전체화면(F)에서 가장 정확해요.';

const pct = (v) => `${Math.round(v * 100)}%`;
const times = (v) => `×${v.toFixed(2)}`;

export function buildSchema(actions) {
  return [
    {
      title: '보기',
      controls: [
        { type: 'buttons', items: PRESETS.map((p) => ({ label: p.label, onClick: () => actions.preset(p) })) },
        { type: 'toggle', label: '가만히 두면 천천히 회전', path: 'view.autoRotate' },
        { type: 'range', label: '시야각', path: 'view.fovDeg', min: 25, max: 110, step: 1, format: (v) => `${v}°` },
      ],
    },
    {
      title: '뛰어들기',
      controls: [
        { type: 'buttons', items: [{ id: 'plunge', label: '블랙홀로 뛰어들기', primary: true, onClick: actions.plunge }] },
        { type: 'note', text: '떨어지는 동안 드래그해서 뒤를 돌아보세요. 바깥 우주가 어떻게 보이는지 달라져요.' },
      ],
    },
    {
      title: '카메라',
      controls: [
        { type: 'buttons', items: [{ id: 'window-toggle', label: '창문 모드 켜기', primary: true, onClick: actions.windowMode }] },
        { type: 'note', id: 'camera-status', text: CAMERA_INTRO },
        { type: 'buttons', items: [{ id: 'calibrate', label: '지금 자리를 정면으로 (C)', onClick: actions.calibrate }] },
        { type: 'range', label: '화면 크기 (대각선)', path: 'camera.diagonalInch', min: 10, max: 34, step: 0.1, format: (v) => `${v.toFixed(1)}″` },
        { type: 'range', label: '블랙홀 깊이 (화면 뒤)', path: 'camera.depthMm', min: 0, max: 1500, step: 10, format: (v) => `${(v / 10).toFixed(0)} cm` },
        { type: 'range', label: '효과 강도', path: 'camera.gain', min: 0.3, max: 3, step: 0.05, format: times },
        { type: 'range', label: '웹캠 화각 (보정)', path: 'camera.fovDeg', min: 40, max: 100, step: 1, format: (v) => `${v}°` },
        { type: 'toggle', label: '카메라 미리보기', path: 'camera.preview' },
        { type: 'note', text: '카메라 영상은 이 PC 안에서만 처리되고, 저장하거나 어디로 보내지 않아요. 배경을 "웹캠"으로 바꾸면 내 모습이 블랙홀 뒤에서 휘어 보여요 (거울 모드).' },
      ],
    },
    {
      title: '강착 원반',
      controls: [
        { type: 'toggle', label: '원반 보이기', path: 'disk.enabled' },
        { type: 'range', label: '온도', path: 'disk.temperature', min: 2500, max: 20000, step: 100, format: (v) => `${v.toLocaleString()} K` },
        { type: 'range', label: '밝기', path: 'disk.brightness', min: 0, max: 3, step: 0.05, format: times },
        { type: 'range', label: '회전 속도', path: 'disk.spin', min: 0, max: 5, step: 0.1, format: times },
        { type: 'range', label: '바깥 반지름', path: 'disk.outer', min: 5, max: 30, step: 0.5, format: (v) => `${v} r_s` },
      ],
    },
    {
      title: '물리',
      controls: [
        {
          type: 'choice',
          path: 'physics.doppler',
          options: [{ value: 1, label: '물리 정확' }, { value: 0, label: '영화 스타일' }],
        },
        { type: 'range', label: '도플러·중력 편이', path: 'physics.doppler', min: 0, max: 1, step: 0.05, format: pct },
        { type: 'note', text: '물리 정확: 다가오는 쪽은 밝고 푸르게, 멀어지는 쪽은 어둡고 붉게 보여요. 영화 인터스텔라는 이 효과를 일부러 뺐어요.' },
        { type: 'toggle', label: '설명 모드 (이론상 그림자 경계)', path: 'physics.guide' },
      ],
    },
    {
      title: '배경',
      id: 'section-background',
      controls: [
        {
          type: 'choice',
          id: 'bg-choice',
          path: 'background.mode',
          options: [
            { value: 'stars', label: '우주' },
            { value: 'pattern', label: '격자' },
            { value: 'photo', label: '내 사진' },
            { value: 'webcam', label: '웹캠' },
          ],
        },
        { type: 'file', id: 'photo-file', label: '사진 고르기…', accept: 'image/*', onFile: actions.photo },
        { type: 'range', label: '배경 크기', path: 'background.photoSize', min: 0.3, max: 3, step: 0.05, format: times },
        { type: 'range', label: '별 밝기', path: 'background.skyBrightness', min: 0, max: 3, step: 0.05, format: times },
      ],
    },
    {
      title: '화면',
      controls: [
        { type: 'range', label: '노출', path: 'post.exposure', min: 0.2, max: 3, step: 0.05, format: times },
        { type: 'toggle', label: '자동 노출 (너무 밝을 때만 줄임)', path: 'post.autoExposure' },
        { type: 'toggle', label: '빛 번짐(블룸)', path: 'post.bloomEnabled' },
        { type: 'range', label: '번짐 세기', path: 'post.bloomStrength', min: 0, max: 2.5, step: 0.05, format: times },
      ],
    },
    {
      title: '품질',
      controls: [
        {
          type: 'choice',
          path: 'quality.mode',
          options: [
            { value: 'balanced', label: '선명하게' },
            { value: 'smooth', label: '부드럽게' },
            { value: 'manual', label: '직접' },
          ],
        },
        { type: 'range', label: '해상도 비율 (직접)', path: 'quality.manualScale', min: 0.2, max: 1, step: 0.05, format: pct },
        { type: 'range', label: '광선 계산 횟수', path: 'quality.maxSteps', min: 100, max: 800, step: 10, format: (v) => `${v}` },
        { type: 'note', text: '선명하게: 30fps를 지키며 해상도를 최대한 올려요. 부드럽게: 60fps를 우선해요.' },
      ],
    },
  ];
}
