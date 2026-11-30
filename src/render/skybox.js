// 시작할 때 배경 우주 큐브맵을 GPU에서 한 번 만든다.
import { Program } from '../gl/shader.js';
import { createCubeTarget } from '../gl/targets.js';
import vertexSource from '../shaders/fullscreen.vert.js';
import skySource from '../shaders/sky.frag.js';

/**
 * @returns {WebGLTexture} 밉맵까지 만들어진 큐브맵
 */
export function generateSky(gl, caps, fullscreen, size = 1024) {
  const program = new Program(gl, vertexSource, skySource, 'sky');
  const cube = createCubeTarget(gl, size, {
    internal: caps.hdr ? gl.RGBA16F : gl.RGBA8,
    type: caps.hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
  });
  program.use().set('uSize', size);
  for (let face = 0; face < 6; face++) {
    cube.bindFace(face);
    program.set('uFace', face);
    fullscreen.draw();
  }
  cube.finish();
  gl.deleteProgram(program.program);
  return cube.texture;
}
