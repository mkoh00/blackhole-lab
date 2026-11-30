// 테스트용 가짜 카메라 (주소에 ?fakecam=1). 실제 카메라 없이 웹캠 경로를 확인할 때 쓴다.
// 움직이는 얼굴 모양을 캔버스에 그린다.

export class FakeCamera {
  constructor(width = 640, height = 480) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext('2d');
    this.frame = 0;
  }

  get width() {
    return this.canvas.width;
  }

  get height() {
    return this.canvas.height;
  }

  draw(now) {
    const { ctx, width: w, height: h } = this;
    const t = now / 1000;
    this.frame++;
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#1d4e89');
    g.addColorStop(1, '#f28f3b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2 + Math.sin(t * 0.8) * w * 0.15;
    const cy = h / 2 + Math.cos(t * 0.6) * h * 0.08;
    ctx.fillStyle = '#ffd7a8';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 90, 115, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#222';
    for (const dx of [-34, 34]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy - 20, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#a33';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy + 25, 40, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 36px system-ui, sans-serif';
    ctx.fillText('FAKE CAM', 20, 50);
  }

  stop() {}
}
