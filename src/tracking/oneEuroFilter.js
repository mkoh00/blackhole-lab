// One Euro Filter (Casiez, Roussel, Vogel 2012)
// 천천히 움직일 때는 떨림을 강하게 잡고, 빠르게 움직일 때는 지연을 줄이는 저역 통과 필터.

function smoothing(cutoffHz, dt) {
  const tau = 1 / (2 * Math.PI * cutoffHz);
  return 1 / (1 + tau / dt);
}

export class OneEuroFilter {
  constructor({ minCutoff = 1.0, beta = 0.01, dCutoff = 1.0 } = {}) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.reset();
  }

  reset() {
    this.value = null;
    this.speed = 0;
  }

  /** @param {number} x 새 측정값  @param {number} dt 지난 측정 후 시간(초) */
  filter(x, dt) {
    if (this.value === null || dt <= 0) {
      this.value = x;
      this.speed = 0;
      return x;
    }
    const rawSpeed = (x - this.value) / dt;
    this.speed += smoothing(this.dCutoff, dt) * (rawSpeed - this.speed);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.speed);
    this.value += smoothing(cutoff, dt) * (x - this.value);
    return this.value;
  }
}

/** 3차원 벡터용 (축마다 따로 거른다). opts를 배열로 주면 축마다 다른 설정을 쓴다. */
export class OneEuroFilter3 {
  constructor(opts) {
    const per = Array.isArray(opts) ? opts : [opts, opts, opts];
    this.axes = per.map((o) => new OneEuroFilter(o));
  }

  reset() {
    this.axes.forEach((f) => f.reset());
  }

  filter(v, dt) {
    return this.axes.map((f, i) => f.filter(v[i], dt));
  }
}
