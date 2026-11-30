// 단위계: 슈바르츠실트 반지름 r_s = 1, 광속 c = 1 (질량 M = r_s / 2)
// 모든 거리는 r_s 단위, 모든 시간은 r_s / c 단위다.

/** 사건의 지평선 반지름 */
export const RS = 1;

/** 질량 (기하 단위, M = r_s / 2) */
export const MASS = 0.5;

/** 광자구: 빛이 (불안정한) 원궤도를 도는 반지름, 1.5 r_s */
export const PHOTON_SPHERE = 1.5;

/** 최내곽 안정 원궤도(ISCO): 강착 원반의 안쪽 경계, 3 r_s */
export const ISCO = 3;

/** 그림자 경계의 충돌 변수 b_c = 3√3/2 r_s ≈ 2.598. 이보다 가까이 지나가는 빛은 빨려 들어간다. */
export const CRITICAL_IMPACT = 1.5 * Math.sqrt(3);

/** 궁수자리 A*(우리 은하 중심 블랙홀)의 r_s / c, 초 단위. 화면에 '실제 시간'을 보여줄 때 쓴다. */
export const SGR_A_TIME_UNIT_SEC = 39.4;
