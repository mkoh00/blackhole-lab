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
import { Panel } from '../ui/panel.js';
import { buildSchema } from '../ui/schema.js';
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

    this.panel = new Panel(
      document.getElementById('panel-body'),
      this.settings,
      buildSchema({
        preset: (p) => this.#preset(p),
        plunge: () => this.togglePlunge(),
        photo: (file) => this.#loadPhoto(file),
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
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === 'h' || e.key === 'H') document.body.classList.toggle('ui-hidden');
      else if (e.key === 'f' || e.key === 'F') this.#toggleFullscreen();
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
    const source = mode === 'pattern' ? this.pattern : mode === 'photo' && this.photo.texture ? this.photo : null;
    if (!source) return NO_PHOTO;
    return {
      enabled: true,
      texture: source.texture,
      ...photoPlane(origin, basis.right, source.aspect, photoSize),
      mirror: false,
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

    let origin;
    let basis;
    let beta = [0, 0, 0];
    let fade = 1;
    if (this.plunge.active) {
      origin = this.plunge.position();
      basis = turnBasis(lookBasis(this.plunge.forward()), this.plunge.yaw, this.plunge.pitch);
      beta = this.plunge.beta();
      fade = this.plunge.fade();
    } else {
      this.orbit.autoRotate = s.view.autoRotate;
      this.orbit.update(dt, this.input.idleSeconds(now));
      origin = this.orbit.position();
      basis = lookBasis(scale(origin, -1));
    }

    const aspect = this.canvas.width / this.canvas.height;
    const ray = perspectiveRay(origin, basis, (s.view.fovDeg * Math.PI) / 180, aspect);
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
    entries.push({ key: 'perf', label: '렌더', value: `${this.fps.toFixed(0)} fps · ${size.width}×${size.height}` });
    this.hud.update(now, entries);
  }
}
