// 웹캠 + 얼굴 검출 + 떨림 보정 → 머리 위치 (mm)
// 상태: off → starting(카메라 켜는 중) → loading(검출기 받는 중) → searching(얼굴 찾는 중) ↔ tracking
import { loadFaceDetector } from './mediapipe.js';
import { OneEuroFilter3 } from './oneEuroFilter.js';
import { eyesToHead } from './headPose.js';

const LOST_AFTER_MS = 700;

export class HeadTracker {
  constructor(webcam) {
    this.webcam = webcam;
    this.detector = null;
    this.status = 'off';
    // 거리(z)는 두 눈 사이 픽셀 거리로 추정해서 더 흔들리므로 더 강하게 거른다.
    this.filter = new OneEuroFilter3([
      { minCutoff: 1.5, beta: 0.01, dCutoff: 1.0 },
      { minCutoff: 1.5, beta: 0.01, dCutoff: 1.0 },
      { minCutoff: 0.8, beta: 0.004, dCutoff: 1.0 },
    ]);
    this.head = null;
    this.eyes = null;
    this.lastSeen = 0;
    this.lastTime = 0;
    this.lastFrame = null;
    this.fakeInput = null;
  }

  get running() {
    return this.status !== 'off';
  }

  /** 테스트용(?fakehead=1): 카메라 대신 마우스 위치로 머리 위치를 흉내 낸다. */
  useFakeHead(pointerInput) {
    this.fakeInput = pointerInput;
  }

  async start() {
    if (this.running) return;
    this.status = 'starting';
    try {
      if (!this.fakeInput) {
        await this.webcam.acquire('tracker');
        this.status = 'loading';
        this.detector = await loadFaceDetector();
      }
      if (this.status !== 'off') this.status = 'searching';
    } catch (err) {
      this.stop();
      throw err;
    }
  }

  stop() {
    if (!this.fakeInput && this.status !== 'off') this.webcam.release('tracker');
    this.status = 'off';
    this.head = null;
    this.eyes = null;
    this.lastTime = 0;
    this.lastFrame = null;
    this.filter.reset();
  }

  /**
   * 새 카메라 프레임이 있으면 얼굴을 찾아 머리 위치를 갱신한다.
   * @returns {number[] | null} 머리 위치 (mm)
   */
  update(now, geometry, fovDeg) {
    if (this.status !== 'searching' && this.status !== 'tracking') return this.head;
    if (this.fakeInput) return this.#fake(geometry);

    if (!this.webcam.hasFrame) return this.head;
    const frame = this.webcam.frameId();
    if (frame === this.lastFrame) return this.head;
    this.lastFrame = frame;
    const w = this.webcam.width;
    const h = this.webcam.height;
    if (!w || !h) return this.head;

    let result;
    try {
      result = this.detector.detectForVideo(this.webcam.source, now);
    } catch (err) {
      console.error('[얼굴 검출 실패]', err);
      return this.head;
    }
    const det = result?.detections?.[0];
    if (!det || !det.keypoints || det.keypoints.length < 2) {
      if (now - this.lastSeen > LOST_AFTER_MS) this.status = 'searching';
      return this.head;
    }
    const raw = eyesToHead(det.keypoints[0], det.keypoints[1], w, h, fovDeg, geometry.cameraY);
    if (!raw) return this.head;
    const dt = this.lastTime ? Math.min((now - this.lastTime) / 1000, 0.5) : 0;
    this.lastTime = now;
    this.head = this.filter.filter(raw, dt);
    this.eyes = [det.keypoints[0], det.keypoints[1]];
    this.lastSeen = now;
    this.status = 'tracking';
    return this.head;
  }

  #fake(geometry) {
    const p = this.fakeInput.position ?? [0.5, 0.5];
    this.head = [
      geometry.center[0] + (p[0] - 0.5) * 2 * geometry.halfWidth * 1.2,
      geometry.center[1] + (0.5 - p[1]) * 2 * geometry.halfHeight * 1.2,
      550,
    ];
    this.status = 'tracking';
    return this.head;
  }
}
