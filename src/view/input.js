// 캔버스 위의 마우스/터치 입력을 모아 콜백으로 넘긴다.
//   onDrag(dx, dy): 드래그한 픽셀 수
//   onZoom(factor): 1보다 크면 멀어짐
export class PointerInput {
  constructor(element, { onDrag, onZoom }) {
    this.element = element;
    this.onDrag = onDrag;
    this.onZoom = onZoom;
    this.pointers = new Map();
    this.lastPinch = 0;
    this.lastInputTime = performance.now();
    this.position = null; // 마지막 포인터 위치 (캔버스 기준 0~1)

    element.addEventListener('pointerdown', (e) => this.#down(e));
    element.addEventListener('pointermove', (e) => this.#move(e));
    element.addEventListener('pointerup', (e) => this.#up(e));
    element.addEventListener('pointercancel', (e) => this.#up(e));
    element.addEventListener('wheel', (e) => this.#wheel(e), { passive: false });
    element.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** 마지막 입력 후 지난 시간(초) */
  idleSeconds(now = performance.now()) {
    return (now - this.lastInputTime) / 1000;
  }

  #touch() {
    this.lastInputTime = performance.now();
  }

  #down(e) {
    this.element.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.lastPinch = this.#pinchDistance();
    this.#touch();
  }

  #move(e) {
    const rect = this.element.getBoundingClientRect();
    this.position = [(e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height];
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (this.pointers.size === 1) {
      this.onDrag(dx, dy);
    } else if (this.pointers.size === 2) {
      const d = this.#pinchDistance();
      if (this.lastPinch > 0 && d > 0) this.onZoom(this.lastPinch / d);
      this.lastPinch = d;
    }
    this.#touch();
  }

  #up(e) {
    this.pointers.delete(e.pointerId);
    this.lastPinch = this.#pinchDistance();
  }

  #wheel(e) {
    e.preventDefault();
    const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    this.onZoom(Math.exp(delta * 0.0012));
    this.#touch();
  }

  #pinchDistance() {
    if (this.pointers.size !== 2) return 0;
    const [a, b] = [...this.pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
}
