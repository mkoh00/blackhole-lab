// 셰이더 컴파일/링크와 uniform 설정을 감싼다.
// 컴파일 에러가 나면 에러가 난 줄 주변 소스를 콘솔에 함께 출력한다.

function annotate(source, log) {
  const lines = source.split('\n');
  const wanted = new Set();
  for (const m of log.matchAll(/ERROR:\s*\d+:(\d+)/g)) wanted.add(Number(m[1]));
  const out = [];
  for (const n of wanted) {
    for (let i = Math.max(1, n - 2); i <= Math.min(lines.length, n + 2); i++) {
      out.push(`${i === n ? '>>' : '  '} ${String(i).padStart(4)} | ${lines[i - 1]}`);
    }
    out.push('');
  }
  return out.join('\n');
}

function compile(gl, type, source, name) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? '';
    console.error(`[셰이더 컴파일 실패] ${name}\n${log}\n${annotate(source, log)}`);
    gl.deleteShader(shader);
    throw new Error(`셰이더 컴파일 실패: ${name}`);
  }
  return shader;
}

export class Program {
  /**
   * @param {WebGL2RenderingContext} gl
   * @param {string} vertexSource
   * @param {string} fragmentSource
   * @param {string} name 에러 메시지에 쓸 이름
   */
  constructor(gl, vertexSource, fragmentSource, name) {
    this.gl = gl;
    this.name = name;
    const vs = compile(gl, gl.VERTEX_SHADER, vertexSource, `${name} (vertex)`);
    const fs = compile(gl, gl.FRAGMENT_SHADER, fragmentSource, `${name} (fragment)`);
    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error(`[셰이더 링크 실패] ${name}\n${gl.getProgramInfoLog(program)}`);
      throw new Error(`셰이더 링크 실패: ${name}`);
    }
    this.program = program;
    this.uniforms = new Map();
    this.textureUnits = new Map();
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(program, i);
      const uname = info.name.replace(/\[0\]$/, '');
      this.uniforms.set(uname, { location: gl.getUniformLocation(program, info.name), type: info.type });
      if (info.type === gl.SAMPLER_2D || info.type === gl.SAMPLER_CUBE) {
        this.textureUnits.set(uname, this.textureUnits.size);
      }
    }
  }

  use() {
    this.gl.useProgram(this.program);
    return this;
  }

  /** 셰이더에서 쓰지 않아 최적화로 사라진 uniform은 조용히 무시한다. */
  set(name, value) {
    const u = this.uniforms.get(name);
    if (!u) return this;
    const gl = this.gl;
    const loc = u.location;
    switch (u.type) {
      case gl.FLOAT: gl.uniform1f(loc, value); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(loc, value); break;
      case gl.FLOAT_VEC3: gl.uniform3fv(loc, value); break;
      case gl.FLOAT_VEC4: gl.uniform4fv(loc, value); break;
      case gl.INT: gl.uniform1i(loc, value); break;
      case gl.BOOL: gl.uniform1i(loc, value ? 1 : 0); break;
      case gl.FLOAT_MAT3: gl.uniformMatrix3fv(loc, false, value); break;
      case gl.FLOAT_MAT4: gl.uniformMatrix4fv(loc, false, value); break;
      default: throw new Error(`지원하지 않는 uniform 타입: ${name}`);
    }
    return this;
  }

  /** 텍스처를 이 프로그램 전용 유닛에 묶는다. target 기본값은 TEXTURE_2D */
  texture(name, tex, target = this.gl.TEXTURE_2D) {
    const unit = this.textureUnits.get(name);
    if (unit === undefined) return this;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(target, tex);
    gl.uniform1i(this.uniforms.get(name).location, unit);
    return this;
  }
}
