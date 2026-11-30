// 앱 전체를 연결한다: 렌더러, 시점(궤도/낙하), 입력, 배경, 설정 패널, 정보판, 매 프레임 루프
import { Renderer } from '../render/renderer.js';
import { AdaptiveQuality } from '../render/quality.js';
import { OrbitCamera } from '../view/orbitCamera.js';
import { Plunge } from '../view/plunge.js';
import { PointerInput } from '../view/input.js';
import { lookBasis, perspectiveRay, turnBasis } from '../view/rays.js';
import { DEFAULT_PRESET } from '../view/presets.js';
import { PhotoSource } from '../background/photoSource.js';
import { drawTestPattern } from '../background/testPattern.js';
import { createSettings } from './settings.js';
import { NO_PHOTO, buildFrame, photoPlane, shadowEdgeCos } from './frame.js';
import { CameraModes } from './cameraModes.js';
import { Panel } from '../ui/panel.js';
import { CAMERA_INTRO, buildSchema } from '../ui/schema.js';
import { Hud } from '../ui/hud.js';
import { showToast } from '../ui/toast.js';
import { clockRate, formatDuration, properTimeToHorizon, toSgrASeconds } from '../physics/info.js';
import { clamp, length, scale } from '../math/vec3.js';

export class App {
  constructor() {
    this.canvas = document.getElementById('view');
    this.settings = createSettings();
    this.renderer = new Renderer(this.canvas);
    this.quality = new AdaptiveQuality({ initial: 0.5 });
    this.orbit = new OrbitCamera(DEFAULT_PRESET);
    this.plunge = new Plunge();
    this.savedOrbit = null;
    this.input = new PointerInput(this.canvas, {
      onDrag: (dx, dy) => (this.plunge.active ? this.plunge.rotate(dx, dy) : this.orbit.rotate(dx, dy)),
      onZoom: (f) => { if (!this.plunge.active) this.orbit.zoom(f); },
    });

    const gl = this.renderer.gl;
    this.photo = new PhotoSource(gl);
    this.pattern = new PhotoSource(gl);
    this.pattern.setImage(drawTestPattern(), '격자');

    // 테스트용 주소 옵션: ?fakecam=1 (가짜 카메라 영상), ?fakehead=1 (마우스 위치를 머리 위치로)
    const params = new URLSearchParams(location.search);
    this.camera = new CameraModes(gl, this.settings, {
      fakeCam: params.has('fakecam'),
      fakeHeadInput: params.has('fakehead') ? this.input : null,
    });
    this.lastStatusUpdate = 0;

    this.panel = new Panel(
      document.getElementById('panel-body'),
      this.settings,
      buildSchema({
        preset: (p) => this.#preset(p),
        plunge: () => this.togglePlunge(),
        photo: (file) => this.#loadPhoto(file),
        windowMode: () => this.toggleWindowMode(),
        calibrate: () => this.#calibrate(),
      }),
      (path, value) => this.#onSetting(path, value),
    );
    this.hud = new Hud(document.getElementById('hud'));
    this.time = 0;
    this.lastFrame = performance.now();
    this.fps = 0;
    this.#bindKeys();
  }

  start() {
    requestAnimationFrame((now) => this.#frame(now));
  }

  togglePlunge() {
    if (this.plunge.active) {
      this.plunge.stop();
      this.#afterPlunge(false);
      return;
    }
    this.savedOrbit = { ...this.orbit.current };
    this.plunge.start(this.orbit.position());
    this.panel.setText('plunge', '그만하기');
    showToast('떨어지는 중… 드래그해서 뒤를 돌아보세요');
  }

  #afterPlunge(reachedHorizon) {
    if (this.savedOrbit) this.orbit.jumpTo(this.savedOrbit);
    this.panel.setText('plunge', '블랙홀로 뛰어들기');
    if (reachedHorizon) {
      showToast('사건의 지평선을 넘었어요. 이제부터 나오는 빛은 바깥으로 나갈 수 없어요.', 5000);
    }
  }

  async toggleWindowMode() {
    const on = !this.camera.windowOn;
    this.panel.setDisabled('window-toggle', true);
    if (on) this.panel.setText('camera-status', '카메라 켜는 중… 브라우저가 권한을 물어보면 허용해주세요.');
    try {
      await this.camera.setWindowMode(on);
      if (on) {
        showToast('창문 모드: 고개를 천천히 좌우·위아래로 움직여 보세요. 편하게 앉아서 C를 누르면 그 자리가 정면이 돼요.', 7000);
      }
    } catch (err) {
      console.error(err);
      showToast(err.message ?? String(err), 7000);
    } finally {
      this.panel.setDisabled('window-toggle', false);
      this.panel.setText('window-toggle', this.camera.windowOn ? '창문 모드 끄기' : '창문 모드 켜기');
      if (!this.camera.windowOn) this.panel.setText('camera-status', CAMERA_INTRO);
    }
  }

  #calibrate() {
    if (!this.camera.windowOn) {
      showToast('먼저 창문 모드를 켜주세요.');
      return;
    }
    showToast(this.camera.calibrate() ? '지금 자리를 정면으로 맞췄어요.' : '아직 얼굴을 찾지 못했어요. 화면 정면에 앉아주세요.');
  }

  async #setWebcamBackground(on) {
    try {
      await this.camera.setWebcamBackground(on);
      if (on && this.camera.backgroundOn) {
        showToast('거울 모드: 내 모습이 블랙홀 뒤에 서 있어요. 블랙홀 바로 뒤에 오면 아인슈타인 링이 돼요.', 6000);
      }
    } catch (err) {
      console.error(err);
      showToast(err.message ?? String(err), 7000);
      this.settings.background.mode = 'stars';
      this.panel.refresh();
    }
  }

  #preset(p) {
    if (this.plunge.active) {
      this.plunge.stop();
      this.#afterPlunge(false);
    }
    this.orbit.setView(p);
  }

  async #loadPhoto(file) {
    try {
      await this.photo.loadFile(file);
      this.settings.background.mode = 'photo';
      this.panel.refresh();
      showToast(`배경: ${file.name}. 블랙홀 바로 뒤에 놓여서 휘어 보여요.`);
    } catch (err) {
      console.error(err);
      showToast('이미지를 열 수 없어요. 다른 파일을 골라주세요.');
    }
  }

  #onSetting(path, value) {
    if (path === 'background.mode' && value === 'photo' && !this.photo.texture) {
      // 사진이 아직 없으면 파일 고르기 창을 연다 (클릭 이벤트 안이라 브라우저가 허용한다)
      this.panel.get('photo-file')?.querySelector('input')?.click();
    }
    if (path === 'quality.mode') this.quality.reset(performance.now());
  }

  #bindKeys() {
    window.addEventListener('keydown', (e) => {
      const t = e.target;
      // 슬라이더를 만진 뒤에도 단축키가 먹도록, 막는 것은 글자 입력칸과 '포커스된 컨트롤 위의 Space'뿐이다
      if (t instanceof HTMLInputElement && ['text', 'search', 'number'].includes(t.type)) return;
      if (e.key === ' ' && (t instanceof HTMLInputElement || t instanceof HTMLButtonElement)) return;
      if (e.key === 'h' || e.key === 'H') document.body.classList.toggle('ui-hidden');
      else if (e.key === 'f' || e.key === 'F') this.#toggleFullscreen();
      else if (e.key === 'c' || e.key === 'C') this.#calibrate();
      else if (e.key === ' ') {
        e.preventDefault();
        this.togglePlunge();
      }
    });
  }

  #toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  }

  #photoUniforms(origin, basis) {
    const { mode, photoSize, photoBrightness } = this.settings.background;
    let source = null;
    if (mode === 'pattern') source = this.pattern;
    else if (mode === 'photo' && this.photo.texture) source = this.photo;
    else if (mode === 'webcam' && this.camera.video.ready) source = this.camera.video;
    if (!source) return NO_PHOTO;
    return {
      enabled: true,
      texture: source.texture,
      ...photoPlane(origin, basis.right, source.aspect, photoSize),
      mirror: mode === 'webcam', // 웹캠은 거울처럼 좌우를 뒤집어야 자연스럽다
      brightness: photoBrightness,
    };
  }

  #frame(now) {
    const frameMs = now - this.lastFrame;
    const dt = Math.min(frameMs / 1000, 0.1);
    this.lastFrame = now;
    this.time += dt;
    if (frameMs > 0 && frameMs < 250) this.fps = this.fps ? this.fps * 0.95 + (1000 / frameMs) * 0.05 : 1000 / frameMs;

    const s = this.settings;
    const renderScale = this.quality.update(frameMs, now, s.quality.mode, s.quality.manualScale);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight, dpr);

    if (this.plunge.active && this.plunge.update(dt)) this.#afterPlunge(true);

    // 웹캠 배경은 설정값(background.mode)만 믿는다: 어떤 경로로 배경이 바뀌어도 여기서 카메라를 맞춘다
    const wantWebcam = s.background.mode === 'webcam';
    if (wantWebcam !== this.camera.wantBackground) this.#setWebcamBackground(wantWebcam);
    this.camera.update(now);

    const fovY = (s.view.fovDeg * Math.PI) / 180;
    const aspect = this.canvas.width / this.canvas.height;
    let ray;
    let basis;
    let beta = [0, 0, 0];
    let fade = 1;
    if (this.plunge.active) {
      basis = turnBasis(lookBasis(this.plunge.forward()), this.plunge.yaw, this.plunge.pitch);
      ray = perspectiveRay(this.plunge.position(), basis, fovY, aspect);
      beta = this.plunge.beta();
      fade = this.plunge.fade();
    } else {
      this.orbit.autoRotate = s.view.autoRotate;
      this.orbit.update(dt, this.input.idleSeconds(now));
      const orbitPos = this.orbit.position();
      if (this.camera.windowOn) {
        // 창문 모드: 궤도 카메라는 창문의 방향과 구도만 정하고, 눈 위치는 머리 추적으로 정한다
        ray = this.camera.windowRay(orbitPos, fovY);
        basis = ray.basis;
      } else {
        basis = lookBasis(scale(orbitPos, -1));
        ray = perspectiveRay(orbitPos, basis, fovY, aspect);
      }
    }
    const origin = ray.origin;

    const frame = buildFrame({
      settings: s,
      ray,
      beta,
      time: this.time,
      renderScale,
      photo: this.#photoUniforms(origin, basis),
    });
    frame.post.exposure *= fade;
    const size = this.renderer.render(frame);

    this.#updateHud(now, origin, beta, size);
    if (this.camera.windowOn && now - this.lastStatusUpdate > 250) {
      this.lastStatusUpdate = now;
      this.panel.setText('camera-status', this.camera.statusText());
    }
    requestAnimationFrame((t) => this.#frame(t));
  }

  #updateHud(now, origin, beta, size) {
    const r = length(origin);
    const b = length(beta);
    const falling = this.plunge.active;
    const shadowDeg = (2 * Math.acos(clamp(shadowEdgeCos(r, b), -1, 1)) * 180) / Math.PI;
    const entries = [
      { key: 'r', label: '블랙홀까지', value: `${r.toFixed(r < 10 ? 2 : 1)} r_s`, hint: 'r_s = 사건의 지평선 반지름' },
      { key: 'shadow', label: '그림자 크기', value: `${shadowDeg.toFixed(1)}°`, hint: '하늘에서 블랙홀 그림자가 차지하는 각도' },
      { key: 'clock', label: '시계 속도', value: `바깥 1시간 = 여기 ${(60 * clockRate(r, falling)).toFixed(1)}분` },
    ];
    if (falling) {
      entries.push(
        { key: 'speed', label: '낙하 속도', value: `광속의 ${(b * 100).toFixed(1)}%` },
        {
          key: 'eta',
          label: '지평선까지',
          value: `${formatDuration(toSgrASeconds(properTimeToHorizon(r)))}`,
          hint: '우리 은하 중심 블랙홀(궁수자리 A*) 크기일 때, 떨어지는 사람의 시계 기준',
        },
      );
    }
    const head = this.camera.windowOn ? this.camera.tracker.head : null;
    if (head) {
      entries.push({
        key: 'head',
        label: '머리 위치',
        value: `${(head[0] / 10).toFixed(0)}, ${(head[1] / 10).toFixed(0)}, ${(head[2] / 10).toFixed(0)} cm`,
        hint: '화면 중심 기준 (오른쪽, 위, 화면에서의 거리)',
      });
    }
    entries.push({ key: 'perf', label: '렌더', value: `${this.fps.toFixed(0)} fps · ${size.width}×${size.height}` });
    this.hud.update(now, entries);
  }
}
