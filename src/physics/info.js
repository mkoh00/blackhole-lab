// 화면 정보판(HUD)에 보여줄 물리량
import { CRITICAL_IMPACT, SGR_A_TIME_UNIT_SEC } from './constants.js';

/**
 * 정지 관측자가 보는 그림자 반각 (블랙홀 방향 기준, 라디안).
 * 광자구(1.5 r_s) 안쪽에서는 그림자가 하늘의 절반보다 넓어진다.
 */
export function shadowHalfAngle(r) {
  const s = Math.min(1, (CRITICAL_IMPACT / r) * Math.sqrt(Math.max(0, 1 - 1 / r)));
  const a = Math.asin(s);
  return r < 1.5 ? Math.PI - a : a;
}

/** 바깥(무한히 먼 곳) 시간 1초 동안 관측자의 시계가 가는 시간 */
export function clockRate(r, falling) {
  return falling ? 1 - 1 / r : Math.sqrt(Math.max(0, 1 - 1 / r));
}

/** 자유낙하로 지평선까지 남은 고유시간 (r_s/c 단위) */
export function properTimeToHorizon(r) {
  return (2 / 3) * (Math.pow(r, 1.5) - 1);
}

/** 궁수자리 A* 크기의 블랙홀이라면 실제로 몇 초인가 */
export function toSgrASeconds(t) {
  return t * SGR_A_TIME_UNIT_SEC;
}

/** 초 → '3분 20초' 같은 문자열 */
export function formatDuration(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '-';
  if (sec < 1) return `${(sec * 1000).toFixed(0)}ms`;
  if (sec < 60) return `${sec.toFixed(1)}초`;
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  if (m < 60) return `${m}분 ${s}초`;
  return `${Math.floor(m / 60)}시간 ${m % 60}분`;
}
