// 렌더 순서: 블랙홀(HDR, 낮춘 해상도) → 블룸 → 화면 합성(톤매핑)
import { createContext } from '../gl/context.js';
import { Program } from '../gl/shader.js';
import { RenderTarget, bindScreen, createTexture } from '../gl/targets.js';
import { createFullscreenTriangle } from '../gl/fullscreen.js';
import vertexSource from '../shaders/fullscreen.vert.js';
import blackholeSource from '../shaders/blackhole.frag.js';
import compositeSource from '../shaders/composite.frag.js';
import luminanceSource from '../shaders/luminance.frag.js';
import { generateSky } from './skybox.js';
import { Bloom } from './bloom.js';

export class Renderer {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    const { gl, caps } = createContext(canvas);
    this.canvas = canvas;
    this.gl = gl;
    this.caps = caps;
    this.fullscreen = createFullscreenTriangle(gl);
    this.blackhole = new Program(gl, vertexSource, blackholeSource, 'blackhole');
    this.composite = new Program(gl, vertexSource, compositeSource, 'composite');
    this.hdr = new RenderTarget(gl, 2, 2, { internal: caps.hdrInternal, type: caps.hdrType, mipmaps: true });
    this.luminance = new Program(gl, vertexSource, luminanceSource, 'luminance');
    this.lum = new RenderTarget(gl, 128, 64, { internal: caps.hdrInternal, type: caps.hdrType, mipmaps: true });
    this.bloom = new Bloom(gl, caps, this.fullscreen);
    this.sky = generateSky(gl, caps, this.fullscreen, 1024);
    this.blank = createTexture(gl, 1, 1, { data: new Uint8Array([0, 0, 0, 255]) });
  }

  /** 캔버스의 실제 픽셀 크기를 맞춘다. */
  setSize(cssWidth, cssHeight, dpr) {
    const w = Math.max(1, Math.round(cssWidth * dpr));
    const h = Math.max(1, Math.round(cssHeight * dpr));
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
  }

  /**
   * @param {object} s 한 프레임을 그리는 데 필요한 값 전부 (main.js의 buildFrame 참고)
   * @returns {{width: number, height: number}} 실제로 계산한 내부 해상도
   */
  render(s) {
    const gl = this.gl;
    const width = Math.max(16, Math.round(this.canvas.width * s.renderScale));
    const height = Math.max(16, Math.round(this.canvas.height * s.renderScale));
    this.hdr.resize(width, height);
    this.hdr.bind();

    const photoOn = Boolean(s.photo.enabled && s.photo.texture);
    this.blackhole.use()
      .set('uRayOrigin', s.ray.origin)
      .set('uPlaneCenter', s.ray.planeCenter)
      .set('uPlaneRight', s.ray.planeRight)
      .set('uPlaneUp', s.ray.planeUp)
      .set('uObserverBeta', s.observer.beta)
      .set('uObserverShift', s.observer.shift)
      .set('uMaxSteps', s.trace.maxSteps)
      .set('uStepScale', s.trace.stepScale)
      .set('uEscapeRadius', s.trace.escapeRadius)
      .set('uTime', s.time)
      .set('uDoppler', s.doppler)
      .set('uDiskEnabled', s.disk.enabled)
      .set('uDiskInner', s.disk.inner)
      .set('uDiskOuter', s.disk.outer)
      .set('uDiskTemp', s.disk.temperature)
      .set('uDiskTempNorm', s.disk.temperatureNorm)
      .set('uDiskBrightness', s.disk.brightness)
      .set('uDiskSpin', s.disk.spin)
      .texture('uSky', this.sky, gl.TEXTURE_CUBE_MAP)
      .set('uSkyBrightness', s.sky.brightness)
      .set('uPhotoEnabled', photoOn)
      .texture('uPhoto', photoOn ? s.photo.texture : this.blank)
      .set('uPhotoCenter', s.photo.center)
      .set('uPhotoNormal', s.photo.normal)
      .set('uPhotoRight', s.photo.right)
      .set('uPhotoUp', s.photo.up)
      .set('uPhotoMirror', s.photo.mirror)
      .set('uPhotoBrightness', s.photo.brightness)
      .set('uGuide', s.guide.enabled)
      .set('uShadowCos', s.guide.shadowCos);
    this.fullscreen.draw();
    this.hdr.generateMipmaps();

    // 자동 노출: 밝은 부분의 평균 밝기를 GPU에서 구한다 (CPU로 읽어오지 않으므로 멈춤이 없다)
    if (s.post.autoExposure) {
      this.lum.bind();
      this.luminance.use()
        .texture('uHdr', this.hdr.texture)
        .set('uLod', Math.max(0, this.hdr.maxLod - 7));
      this.fullscreen.draw();
      this.lum.generateMipmaps();
    }

    const bloomOn = s.post.bloomEnabled && this.caps.hdr;
    const bloomTexture = bloomOn
      ? this.bloom.render(this.hdr.texture, width, height, { threshold: s.post.bloomThreshold, knee: 0.6 })
      : this.blank;

    bindScreen(gl);
    this.composite.use()
      .texture('uHdr', this.hdr.texture)
      .texture('uBloom', bloomTexture)
      .set('uBloomEnabled', bloomOn)
      .set('uBloomStrength', s.post.bloomStrength)
      .set('uExposure', s.post.exposure)
      .set('uAutoExposure', s.post.autoExposure ? 1 : 0)
      .texture('uLum', this.lum.texture)
      .set('uLumMaxLod', this.lum.maxLod)
      .set('uTime', s.time);
    this.fullscreen.draw();

    return { width, height };
  }
}
