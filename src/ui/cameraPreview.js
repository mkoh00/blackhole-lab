// 왼쪽 아래 작은 카메라 미리보기: 거울처럼 좌우 반전해서 보여주고, 찾은 눈 위치를 점으로 찍는다.

export class CameraPreview {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.last = 0;
  }

  /**
   * @param {number} now
   * @param {{visible: boolean, source: CanvasImageSource, width: number, height: number, eyes: Array<{x:number,y:number}>|null, tracking: boolean}} s
   */
  update(now, s) {
    this.canvas.hidden = !s.visible;
    if (!s.visible || now - this.last < 66) return; // 약 15fps면 충분하다
    this.last = now;
    const { ctx } = this;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.save();
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    if (s.width && s.height) ctx.drawImage(s.source, 0, 0, w, h);
    else ctx.clearRect(0, 0, w, h);
    if (s.eyes) {
      ctx.fillStyle = s.tracking ? '#5ad1ff' : '#ff8a3d';
      for (const e of s.eyes) {
        ctx.beginPath();
        ctx.arc(e.x * w, e.y * h, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
