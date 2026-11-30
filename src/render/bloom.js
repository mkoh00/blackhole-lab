// 블룸 후처리: 밝은 부분 추출 → 단계별 축소 → 단계별 확대하며 더하기 (dual filter 방식)
import { Program } from '../gl/shader.js';
import { RenderTarget } from '../gl/targets.js';
import vertexSource from '../shaders/fullscreen.vert.js';
import { prefilter, down, up } from '../shaders/bloom.frag.js';

const MAX_LEVELS = 6;

export class Bloom {
  constructor(gl, caps, fullscreen) {
    this.gl = gl;
    this.caps = caps;
    this.fullscreen = fullscreen;
    this.prefilter = new Program(gl, vertexSource, prefilter, 'bloom-prefilter');
    this.down = new Program(gl, vertexSource, down, 'bloom-down');
    this.up = new Program(gl, vertexSource, up, 'bloom-up');
    this.levels = [];
    this.baseWidth = 0;
    this.baseHeight = 0;
  }

  /** 원본(HDR) 크기에 맞춰 단계별 타깃을 준비한다. 첫 단계는 원본의 절반 크기. */
  resize(srcWidth, srcHeight) {
    const w = Math.max(1, Math.floor(srcWidth / 2));
    const h = Math.max(1, Math.floor(srcHeight / 2));
    if (w === this.baseWidth && h === this.baseHeight) return;
    this.baseWidth = w;
    this.baseHeight = h;
    const opts = { internal: this.caps.hdrInternal, type: this.caps.hdrType };
    let lw = w;
    let lh = h;
    for (let i = 0; i < MAX_LEVELS; i++) {
      if (!this.levels[i]) this.levels[i] = new RenderTarget(this.gl, lw, lh, opts);
      else this.levels[i].resize(lw, lh);
      lw = Math.max(1, Math.floor(lw / 2));
      lh = Math.max(1, Math.floor(lh / 2));
    }
  }

  /** @returns {WebGLTexture} 블룸 결과 (원본의 절반 크기) */
  render(srcTexture, srcWidth, srcHeight, { threshold, knee }) {
    const gl = this.gl;
    this.resize(srcWidth, srcHeight);
    const levels = this.levels.filter((t, i) => i === 0 || Math.min(t.width, t.height) >= 4);

    levels[0].bind();
    this.prefilter.use()
      .texture('uSrc', srcTexture)
      .set('uTexel', [1 / srcWidth, 1 / srcHeight])
      .set('uThreshold', threshold)
      .set('uKnee', knee);
    this.fullscreen.draw();

    this.down.use();
    for (let i = 1; i < levels.length; i++) {
      const src = levels[i - 1];
      levels[i].bind();
      this.down.texture('uSrc', src.texture).set('uTexel', [1 / src.width, 1 / src.height]);
      this.fullscreen.draw();
    }

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    this.up.use();
    for (let i = levels.length - 1; i > 0; i--) {
      const src = levels[i];
      levels[i - 1].bind();
      this.up.texture('uSrc', src.texture).set('uTexel', [0.5 / src.width, 0.5 / src.height]);
      this.fullscreen.draw();
    }
    gl.disable(gl.BLEND);

    return levels[0].texture;
  }
}
