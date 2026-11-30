// 화면 전체를 덮는 삼각형 하나. 정점 좌표는 버텍스 셰이더가 gl_VertexID로 만든다.

export function createFullscreenTriangle(gl) {
  const vao = gl.createVertexArray();
  return {
    draw() {
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
