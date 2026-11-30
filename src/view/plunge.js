// 블랙홀로 뛰어들기: 무한히 먼 곳에서 정지 상태로 떨어지기 시작한 관측자가 반지름 방향으로 떨어진다.
// 화면에 보이는 모습(광행차, 편이)은 각 반지름에서의 자유낙하 속도로 정확히 계산하고,
// 진행 속도(연출용 시간)만 보기 좋게 늘려서 지평선 근처에 더 오래 머문다.
import { clamp, length, normalize, scale } from '../math/vec3.js';
import { freeFallBeta } from '../physics/observer.js';

const R_END = 1.03;   // 여기까지 떨어진 뒤 멈춘다 (지평선 = 1)
const OFFSET = 0.5;   // log(r - OFFSET)을 고르게 진행시켜 가까워질수록 천천히 보여준다
const HOLD_SEC = 1.6;
const FADE_SEC = 1.6;

const smoothstep = (s) => s * s * (3 - 2 * s);

export class Plunge {
  constructor() {
    this.active = false;
    this.phase = 'idle';
  }

  /** @param {number[]} fromPos 출발 위치 (보통 궤도 카메라 위치) */
  start(fromPos, durationSec = 16) {
    const dir = normalize(fromPos);
    // 원반 바로 위를 스치면 화면이 원반으로 하얗게 덮이므로 최소 8도 위(또는 아래)에서 떨어진다.
    const minY = Math.sin(0.14);
    if (Math.abs(dir[1]) < minY) {
      const sign = dir[1] < 0 ? -1 : 1;
      const horiz = Math.hypot(dir[0], dir[2]) || 1;
      const k = Math.sqrt(1 - minY * minY) / horiz;
      dir[0] *= k;
      dir[2] *= k;
      dir[1] = sign * minY;
    }
    this.dir = normalize(dir);
    this.r0 = Math.max(length(fromPos), 1.5);
    this.duration = durationSec;
    this.t = 0;
    this.phase = 'fall';
    this.phaseTime = 0;
    this.yaw = 0;
    this.pitch = 0;
    this.active = true;
  }

  stop() {
    this.active = false;
    this.phase = 'idle';
  }

  /** 떨어지는 동안 드래그로 주위를 둘러본다 (장면을 잡고 돌리는 느낌) */
  rotate(dx, dy) {
    this.yaw -= dx * 0.004;
    this.pitch = clamp(this.pitch + dy * 0.004, -1.5, 1.5);
  }

  /** @returns {boolean} 이번 업데이트에서 낙하가 끝났으면 true */
  update(dt) {
    if (!this.active) return false;
    this.phaseTime += dt;
    if (this.phase === 'fall') {
      this.t = Math.min(this.t + dt, this.duration);
      if (this.t >= this.duration) this.#enter('hold');
    } else if (this.phase === 'hold' && this.phaseTime >= HOLD_SEC) {
      this.#enter('fade');
    } else if (this.phase === 'fade' && this.phaseTime >= FADE_SEC) {
      this.stop();
      return true;
    }
    return false;
  }

  #enter(phase) {
    this.phase = phase;
    this.phaseTime = 0;
  }

  get progress() {
    return this.duration ? this.t / this.duration : 0;
  }

  get radius() {
    const a = Math.log(this.r0 - OFFSET);
    const b = Math.log(R_END - OFFSET);
    return OFFSET + Math.exp(a + (b - a) * smoothstep(clamp(this.progress, 0, 1)));
  }

  position() {
    return scale(this.dir, this.radius);
  }

  /** 관측자 속도 (정지 관측자 기준, 광속 비율) */
  beta() {
    return freeFallBeta(this.position());
  }

  /** 기본 시선: 블랙홀 쪽 */
  forward() {
    return scale(this.dir, -1);
  }

  /** 화면 밝기 배율: 마지막에 어두워진다 */
  fade() {
    return this.phase === 'fade' ? 1 - smoothstep(clamp(this.phaseTime / FADE_SEC, 0, 1)) : 1;
  }
}
