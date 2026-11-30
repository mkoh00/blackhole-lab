// 카메라를 쓰는 두 기능을 관리한다.
//   창문 모드(B): 머리 위치를 따라가서 모니터를 블랙홀이 뒤에 있는 창문으로 만든다.
//   거울 모드(A): 웹캠 영상을 블랙홀 뒤 배경으로 세워 실시간으로 휘게 한다.
// 두 기능은 같은 웹캠을 나눠 쓰고, 둘 다 꺼지면 카메라도 꺼진다.
import { Webcam, CameraError } from '../tracking/webcam.js';
import { HeadTracker } from '../tracking/headTracker.js';
import { readViewport, viewportGeometry } from '../tracking/headPose.js';
import { VideoTexture } from '../background/videoTexture.js';
import { NOMINAL_DISTANCE_MM, eyeFromHead, windowRay } from '../view/windowCamera.js';
import { CameraPreview } from '../ui/cameraPreview.js';

export class CameraModes {
  /**
   * @param {WebGL2RenderingContext} gl
   * @param {object} settings 앱 설정 (camera 항목을 읽는다)
   * @param {{fakeCam?: boolean, fakeHeadInput?: object|null}} test 테스트용 가짜 카메라/가짜 머리
   */
  constructor(gl, settings, { fakeCam = false, fakeHeadInput = null } = {}) {
    this.settings = settings;
    this.webcam = new Webcam({ fake: fakeCam });
    this.tracker = new HeadTracker(this.webcam);
    if (fakeHeadInput) this.tracker.useFakeHead(fakeHeadInput);
    this.video = new VideoTexture(gl);
    this.preview = new CameraPreview(document.getElementById('camera-preview'));
    this.windowOn = false;
    this.backgroundOn = false;
    this.wantBackground = false;
    this.acquiringBackground = false;
    this.calibrated = null;
    this.geometry = viewportGeometry(readViewport(), settings.camera.diagonalInch);
  }

  async setWindowMode(on) {
    if (on === this.windowOn) return;
    if (!on) {
      this.tracker.stop();
      this.windowOn = false;
      this.calibrated = null;
      return;
    }
    try {
      await this.tracker.start();
    } catch (err) {
      if (err instanceof CameraError) throw err;
      console.error(err);
      throw new Error('얼굴 인식기를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 시도해주세요.');
    }
    this.windowOn = true;
  }

  /**
   * 웹캠 배경을 켜고 끈다. 앱이 매 프레임 설정값과 wantBackground를 비교해서 부른다.
   * 권한 창이 떠 있는 동안 다른 배경으로 바꿔도, 카메라가 켜지는 즉시 다시 끈다.
   */
  async setWebcamBackground(on) {
    this.wantBackground = on;
    if (!on) {
      if (this.backgroundOn) {
        this.webcam.release('background');
        this.backgroundOn = false;
        this.video.reset();
      }
      return; // 켜는 중이었다면 아래의 대기가 끝난 뒤 정리된다
    }
    if (this.backgroundOn || this.acquiringBackground) return;
    this.acquiringBackground = true;
    try {
      await this.webcam.acquire('background');
    } finally {
      this.acquiringBackground = false;
    }
    if (!this.wantBackground) {
      this.webcam.release('background');
      return;
    }
    this.backgroundOn = true;
  }

  /** 지금 머리 위치를 화면 정면(기준 거리)으로 삼는다. */
  calibrate() {
    if (!this.tracker.head) return false;
    this.calibrated = this.tracker.head.slice();
    return true;
  }

  /** 매 프레임: 보기 영역 크기, 카메라 프레임, 머리 추적, 미리보기 갱신 */
  update(now) {
    const s = this.settings.camera;
    this.geometry = viewportGeometry(readViewport(), s.diagonalInch);
    this.webcam.update(now);
    if (this.backgroundOn && this.webcam.active && this.webcam.hasFrame) {
      this.video.update(this.webcam.source, this.webcam.frameId(), this.webcam.width, this.webcam.height);
    }
    if (this.windowOn) this.tracker.update(now, this.geometry, s.fovDeg);
    this.preview.update(now, {
      visible: s.preview && this.webcam.active && this.webcam.hasFrame,
      source: this.webcam.source,
      width: this.webcam.width,
      height: this.webcam.height,
      eyes: this.windowOn ? this.tracker.eyes : null,
      tracking: this.tracker.status === 'tracking',
    });
  }

  /** 창문 모드 광선. 얼굴을 아직 못 찾았으면 정면 기준 위치에서 본다. */
  windowRay(orbitPos, fovY) {
    const s = this.settings.camera;
    const g = this.geometry;
    const head = this.tracker.head ?? this.calibrated ?? [g.center[0], g.center[1], NOMINAL_DISTANCE_MM];
    const { eye, nominal } = eyeFromHead(head, this.calibrated, g, s.gain);
    return windowRay({ orbitPos, eye, geometry: g, nominal, depthMm: s.depthMm, fovY });
  }

  /** 패널에 보여줄 상태 문구 */
  statusText() {
    const t = this.tracker;
    switch (t.status) {
      case 'starting': return '카메라 켜는 중… 브라우저가 권한을 물어보면 허용해주세요.';
      case 'loading': return '얼굴 인식기 불러오는 중… (처음 한 번, 약 15MB)';
      case 'searching': return '얼굴을 찾는 중… 화면 정면에 앉아주세요.';
      case 'tracking': {
        const tip = this.geometry.fullscreen ? '' : ' · 전체화면(F)이면 더 정확해요';
        const cal = this.calibrated ? ' · 보정됨' : ' · 편하게 앉아서 C를 누르면 그 자리가 정면이 돼요';
        return `추적 중 · 화면에서 ${(t.head[2] / 10).toFixed(0)}cm${cal}${tip}`;
      }
      default: return '';
    }
  }
}
