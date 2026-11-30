// 텍스처와 프레임버퍼(렌더 타깃) 유틸리티

/** 2D 텍스처를 만든다. data를 주지 않으면 빈 텍스처. */
export function createTexture(gl, width, height, opts = {}) {
  const {
    internal = gl.RGBA8,
    format = gl.RGBA,
    type = gl.UNSIGNED_BYTE,
    filter = gl.LINEAR,
    wrap = gl.CLAMP_TO_EDGE,
    data = null,
  } = opts;
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, internal, width, height, 0, format, type, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return tex;
}

function checkComplete(gl, label) {
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (status !== gl.FRAMEBUFFER_COMPLETE) {
    throw new Error(`프레임버퍼가 불완전합니다 (${label}): 0x${status.toString(16)}`);
  }
}

/** 화면 밖에 그리는 2D 렌더 타깃. 크기를 바꾸면 텍스처를 새로 만든다. */
export class RenderTarget {
  constructor(gl, width, height, opts = {}) {
    this.gl = gl;
    this.opts = opts;
    this.framebuffer = gl.createFramebuffer();
    this.texture = null;
    this.width = 0;
    this.height = 0;
    this.resize(width, height);
  }

  resize(width, height) {
    width = Math.max(1, Math.round(width));
    height = Math.max(1, Math.round(height));
    if (width === this.width && height === this.height) return;
    const gl = this.gl;
    if (this.texture) gl.deleteTexture(this.texture);
    this.texture = createTexture(gl, width, height, this.opts);
    if (this.opts.mipmaps) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }
    this.width = width;
    this.height = height;
    this.maxLod = Math.floor(Math.log2(Math.max(width, height)));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texture, 0);
    checkComplete(gl, `${width}x${height}`);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  bind() {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.viewport(0, 0, this.width, this.height);
  }

  /** 밉맵 옵션으로 만든 타깃: 그린 뒤 호출하면 가장 작은 단계(1×1)가 화면 전체 평균이 된다. */
  generateMipmaps() {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
}

/** 기본 화면(캔버스)에 그리도록 되돌린다. */
export function bindScreen(gl) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
}

/** 큐브맵 텍스처와, 각 면에 그리기 위한 프레임버퍼 */
export function createCubeTarget(gl, size, { internal = gl.RGBA8, type = gl.UNSIGNED_BYTE } = {}) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, texture);
  for (let face = 0; face < 6; face++) {
    gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, 0, internal, size, size, 0, gl.RGBA, type, null);
  }
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const framebuffer = gl.createFramebuffer();

  return {
    texture,
    size,
    /** face번째 면(0~5: +X −X +Y −Y +Z −Z)에 그리도록 묶는다 */
    bindFace(face) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, texture, 0);
      checkComplete(gl, `cube face ${face}`);
      gl.viewport(0, 0, size, size);
    },
    finish() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, texture);
      gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
    },
  };
}
