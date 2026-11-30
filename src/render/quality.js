// 프레임 시간을 보고 내부 렌더 해상도 비율을 자동으로 조절한다.
//   balanced: 화면 주사율의 절반(보통 30fps)을 지키면서 최대한 선명하게
//   smooth:   화면 주사율(보통 60fps)을 지키도록
//   manual:   사용자가 정한 비율 고정

export class AdaptiveQuality {
  constructor({ min = 0.25, max = 1.0, initial = 0.5 } = {}) {
    this.min = min;
    this.max = max;
    this.scale = initial;
    this.ema = 0;
    this.baseInterval = 16.7;
    this.recent = [];
    this.lastChange = 0;
    this.blockUpUntil = 0;
  }

  /** 측정값 초기화 (창 크기 변경, 모드 전환 직후 등) */
  reset(now) {
    this.ema = 0;
    this.lastChange = now;
  }

  /**
   * @param {number} frameMs 이번 프레임 간격(ms)
   * @param {number} now performance.now()
   * @param {'balanced'|'smooth'|'manual'} mode
   * @param {number} manualScale manual 모드일 때의 비율
   */
  update(frameMs, now, mode, manualScale) {
    if (mode === 'manual') {
      this.scale = manualScale;
      return this.scale;
    }
    if (frameMs <= 0 || frameMs > 250) return this.scale; // 탭 전환 등 비정상 간격은 무시

    // 화면 주사율 추정: 최근 2초 동안 가장 짧았던 간격
    this.recent.push([now, frameMs]);
    while (this.recent.length && now - this.recent[0][0] > 2000) this.recent.shift();
    this.baseInterval = Math.max(6, Math.min(...this.recent.map((e) => e[1])));

    this.ema = this.ema === 0 ? frameMs : this.ema * 0.9 + frameMs * 0.1;
    if (now - this.lastChange < 400) return this.scale;

    const target = mode === 'smooth' ? this.baseInterval : this.baseInterval * 2;
    const tooSlow = this.ema > target * (mode === 'smooth' ? 1.25 : 1.15);
    const roomy = this.ema < target * (mode === 'smooth' ? 1.06 : 0.8);

    if (tooSlow && this.scale > this.min) {
      this.scale = Math.max(this.min, this.scale * 0.88);
      this.lastChange = now;
      this.blockUpUntil = now + 3000; // 바로 다시 올렸다가 느려지는 진동을 막는다
      this.ema = 0;
    } else if (roomy && now > this.blockUpUntil && this.scale < this.max) {
      this.scale = Math.min(this.max, this.scale * 1.04);
      this.lastChange = now;
    }
    return this.scale;
  }
}
