// 블랙홀 뒤에 세울 배경 이미지(업로드한 사진, 격자 무늬)를 텍스처로 만든다.
// sRGB 텍스처로 올려서 셰이더에서는 선형 색으로 읽힌다.

const MAX_SIZE = 2048;

/** 이미지/캔버스를 최대 MAX_SIZE로 줄여 캔버스로 돌려준다. */
function fitToCanvas(source, width, height) {
  const k = Math.min(1, MAX_SIZE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * k));
  canvas.height = Math.max(1, Math.round(height * k));
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('이미지를 읽을 수 없습니다.'));
    img.src = url;
  });
}

export class PhotoSource {
  constructor(gl) {
    this.gl = gl;
    this.texture = null;
    this.aspect = 1;
    this.label = '';
  }

  /** 캔버스나 이미지 요소를 그대로 텍스처로 올린다. */
  setImage(source, label = '') {
    const gl = this.gl;
    const w = source.naturalWidth ?? source.width;
    const h = source.naturalHeight ?? source.height;
    const canvas = fitToCanvas(source, w, h);
    if (!this.texture) this.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.aspect = w / h;
    this.label = label;
  }

  /** <input type="file">로 고른 이미지 파일 */
  async loadFile(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      this.setImage(img, file.name);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}
