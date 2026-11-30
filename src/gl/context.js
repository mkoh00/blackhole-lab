// WebGL2 컨텍스트를 만들고, HDR(실수형) 렌더 타깃을 쓸 수 있는지 확인한다.

export class WebGLUnavailableError extends Error {}

/**
 * @param {HTMLCanvasElement} canvas
 * @returns {{gl: WebGL2RenderingContext, caps: {hdr: boolean, hdrInternal: number, hdrType: number, gpu: string}}}
 */
export function createContext(canvas) {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
  });
  if (!gl) {
    throw new WebGLUnavailableError('이 브라우저에서는 WebGL2를 쓸 수 없습니다.');
  }

  // RGBA16F 렌더 타깃: 데스크톱은 EXT_color_buffer_float, 일부 기기는 half_float 확장으로 열린다.
  const hdr = Boolean(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  gl.getExtension('OES_texture_float_linear');

  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);

  return {
    gl,
    caps: {
      hdr,
      hdrInternal: hdr ? gl.RGBA16F : gl.RGBA8,
      hdrType: hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
      gpu: String(gpu),
    },
  };
}
