// 웹캠 영상(또는 가짜 카메라 캔버스)을 매 프레임 텍스처로 올린다. 새 프레임이 있을 때만 올린다.

export class VideoTexture {
  constructor(gl) {
    this.gl = gl;
    this.texture = gl.createTexture();
    this.aspect = 4 / 3;
    this.lastFrame = null;
    this.ready = false;
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /**
   * @param {TexImageSource} source video 또는 canvas
   * @param {any} frameId 바뀌었을 때만 새로 올린다
   */
  update(source, frameId, width, height) {
    if (!width || !height || frameId === this.lastFrame) return;
    const gl = this.gl;
    this.lastFrame = frameId;
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.aspect = width / height;
    this.ready = true;
  }

  reset() {
    this.lastFrame = null;
    this.ready = false;
  }
}
