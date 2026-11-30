// 카메라 영상 속 두 눈의 위치 → 실제 공간에서 머리(두 눈 가운데)의 위치 (mm).
// 좌표계: 화면 중심이 원점, x = 사용자가 볼 때 오른쪽, y = 위, z = 화면에서 사용자 쪽으로의 거리.

/** 평균 동공 간 거리 (mm). 거리 추정의 기준이 된다. */
export const IPD_MM = 63;

/** 노트북 웹캠은 보통 화면 위쪽 테두리 가운데, 화면 끝에서 이만큼 위에 있다 (mm) */
export const CAMERA_ABOVE_SCREEN_MM = 8;

/** 브라우저 보기 영역이 모니터 위 어디에 있는지 (CSS px). 전체화면일 때 가장 정확하다. */
export function readViewport() {
  const sw = screen.width;
  const sh = screen.height;
  const fullscreen = Boolean(document.fullscreenElement) || (innerWidth >= sw - 2 && innerHeight >= sh - 2);
  if (fullscreen) {
    return { screenW: sw, screenH: sh, left: 0, top: 0, width: innerWidth, height: innerHeight, fullscreen };
  }
  const border = Math.max(0, (outerWidth - innerWidth) / 2);
  return {
    screenW: sw,
    screenH: sh,
    left: screenX - (screen.availLeft ?? 0) + border,
    top: screenY - (screen.availTop ?? 0) + Math.max(0, outerHeight - innerHeight - border),
    width: innerWidth,
    height: innerHeight,
    fullscreen,
  };
}

/**
 * 보기 영역의 물리적 위치와 크기 (mm, 화면 중심 기준)
 * @param vp readViewport() 결과
 * @param diagonalInch 모니터 대각선 크기 (인치)
 */
export function viewportGeometry(vp, diagonalInch) {
  const mmPerPx = (diagonalInch * 25.4) / Math.hypot(vp.screenW, vp.screenH);
  return {
    mmPerPx,
    center: [(vp.left + vp.width / 2 - vp.screenW / 2) * mmPerPx, -(vp.top + vp.height / 2 - vp.screenH / 2) * mmPerPx],
    halfWidth: (vp.width / 2) * mmPerPx,
    halfHeight: (vp.height / 2) * mmPerPx,
    cameraY: (vp.screenH / 2) * mmPerPx + CAMERA_ABOVE_SCREEN_MM,
    fullscreen: vp.fullscreen,
  };
}

/**
 * 두 눈의 영상 좌표(0~1, 좌우 반전 안 된 원본 기준) → 머리 위치 [x, y, z] (mm)
 * 카메라는 사용자를 마주 보므로 영상의 왼쪽이 사용자 기준 오른쪽(+x)이다.
 * @returns {number[] | null}
 */
export function eyesToHead(eyeA, eyeB, imageW, imageH, hfovDeg, cameraY) {
  const f = imageW / 2 / Math.tan((hfovDeg * Math.PI) / 360);
  const ax = eyeA.x * imageW;
  const ay = eyeA.y * imageH;
  const bx = eyeB.x * imageW;
  const by = eyeB.y * imageH;
  const eyeDistPx = Math.hypot(ax - bx, ay - by);
  if (eyeDistPx < 2) return null;
  const z = (f * IPD_MM) / eyeDistPx;
  const mx = (ax + bx) / 2 - imageW / 2;
  const my = (ay + by) / 2 - imageH / 2;
  return [-(mx / f) * z, cameraY - (my / f) * z, z];
}
