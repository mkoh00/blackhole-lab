// 화면 왼쪽 위 정보판. 너무 자주 바꾸면 읽기 어려우니 0.2초에 한 번만 갱신한다.

export class Hud {
  constructor(root) {
    this.root = root;
    this.rows = new Map();
    this.lastUpdate = 0;
  }

  /**
   * @param {number} now
   * @param {Array<{key: string, label: string, value: string, hint?: string}>} entries
   */
  update(now, entries) {
    if (now - this.lastUpdate < 200) return;
    this.lastUpdate = now;
    const seen = new Set();
    for (const e of entries) {
      seen.add(e.key);
      let row = this.rows.get(e.key);
      if (!row) {
        row = document.createElement('div');
        row.className = 'hud-row';
        row.innerHTML = '<span class="hud-label"></span><span class="hud-value"></span>';
        this.root.append(row);
        this.rows.set(e.key, row);
      }
      row.children[0].textContent = e.label;
      row.children[1].textContent = e.value;
      row.title = e.hint ?? '';
    }
    for (const [key, row] of this.rows) {
      if (!seen.has(key)) {
        row.remove();
        this.rows.delete(key);
      }
    }
  }
}
