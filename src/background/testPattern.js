// 빛이 어떻게 휘는지 잘 보이도록 만든 격자 무늬 배경 (캔버스로 그린다)

export function drawTestPattern(width = 1600, height = 1000) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#0b1d3a');
  bg.addColorStop(0.5, '#2a0f3d');
  bg.addColorStop(1, '#3a1a0b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // 바둑판 칸마다 다른 색을 살짝 칠해 어느 부분이 어디로 휘었는지 구분되게 한다
  const cell = 80;
  for (let y = 0; y < height; y += cell) {
    for (let x = 0; x < width; x += cell) {
      if (((x + y) / cell) % 2 === 0) {
        const hue = Math.round((x / width) * 300);
        ctx.fillStyle = `hsla(${hue}, 80%, 55%, 0.18)`;
        ctx.fillRect(x, y, cell, cell);
      }
    }
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= width; x += cell) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = 0; y <= height; y += cell) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // 가운데 표적: 블랙홀 바로 뒤에 오는 부분이 아인슈타인 링으로 바뀐다
  const cx = width / 2;
  const cy = height / 2;
  for (let i = 5; i >= 1; i--) {
    ctx.beginPath();
    ctx.arc(cx, cy, i * 34, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 ? '#ffcc33' : '#ff3366';
    ctx.fill();
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 120px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BLACK HOLE', cx, height * 0.18);
  ctx.fillText('LAB', cx, height * 0.84);
  return canvas;
}
