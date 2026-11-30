// 웹캠 스트림 관리. 카메라 기능(창문 모드, 웹캠 배경)을 켤 때만 권한을 요청하고,
// 쓰는 기능이 하나도 없으면 바로 카메라를 끈다.
import { FakeCamera } from './fakeCamera.js';

export class CameraError extends Error {}

function explain(err) {
  switch (err?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return '카메라 권한이 거부되었어요. 주소창 왼쪽 아이콘에서 카메라를 허용한 뒤 다시 켜주세요.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return '연결된 카메라를 찾을 수 없어요.';
    case 'NotReadableError':
      return '다른 프로그램이 카메라를 쓰고 있어요. 그 프로그램을 닫고 다시 시도해주세요.';
    default:
      return `카메라를 켜지 못했어요 (${err?.message ?? err}).`;
  }
}

export class Webcam {
  /** @param {{fake?: boolean}} opts fake = 테스트용 가짜 카메라 */
  constructor({ fake = false } = {}) {
    this.useFake = fake;
    this.video = document.createElement('video');
    this.video.muted = true;
    this.video.playsInline = true;
    this.stream = null;
    this.fake = null;
    this.users = new Set();
    this.starting = null;
  }

  get active() {
    return Boolean(this.stream || this.fake);
  }

  /** 텍스처 업로드·얼굴 검출에 넘길 원본 (video 또는 가짜 카메라 캔버스) */
  get source() {
    return this.fake ? this.fake.canvas : this.video;
  }

  get width() {
    return this.fake ? this.fake.width : this.video.videoWidth;
  }

  get height() {
    return this.fake ? this.fake.height : this.video.videoHeight;
  }

  /** 실제 영상 데이터가 들어왔는가 (켠 직후에는 잠깐 비어 있다) */
  get hasFrame() {
    return this.fake ? true : this.video.readyState >= 2 && this.video.videoWidth > 0;
  }

  /** 새 프레임 판별용 값: 바뀌었으면 새 프레임이다 */
  frameId() {
    return this.fake ? this.fake.frame : this.video.currentTime;
  }

  /** 매 프레임 호출 (가짜 카메라는 여기서 그린다) */
  update(now) {
    this.fake?.draw(now);
  }

  /** user: 카메라를 쓰는 기능 이름. 처음 쓰는 기능이면 카메라를 켠다. */
  async acquire(user) {
    this.users.add(user);
    if (this.active) return;
    this.starting ??= this.#start().finally(() => {
      this.starting = null;
    });
    try {
      await this.starting;
    } catch (err) {
      this.users.delete(user);
      throw err;
    }
    // 켜지는 사이에 모든 기능이 꺼졌으면 바로 끈다
    if (this.users.size === 0) this.#stop();
  }

  release(user) {
    this.users.delete(user);
    if (this.users.size === 0) this.#stop();
  }

  async #start() {
    if (this.useFake) {
      // 실제 카메라의 권한 창처럼 잠깐 기다렸다가 켜진다 (켜지는 사이에 끄는 경우를 시험할 수 있게)
      await new Promise((resolve) => setTimeout(resolve, 400));
      this.fake = new FakeCamera();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new CameraError('이 브라우저에서는 카메라를 쓸 수 없어요.');
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      });
    } catch (err) {
      throw new CameraError(explain(err));
    }
    this.video.srcObject = this.stream;
    await this.video.play();
  }

  #stop() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.srcObject = null;
    this.fake?.stop();
    this.fake = null;
  }
}
