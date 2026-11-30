// 블랙홀 주위를 도는 카메라. 드래그로 회전, 휠/핀치로 거리 조절, 가만히 두면 천천히 돈다.
// 위치는 정지 관측자 기준이다 (그 자리에 멈춰 떠 있는 관측자).
import { clamp } from '../math/vec3.js';

export class OrbitCamera {
  constructor({ distance = 20, azimuth = 0.35, elevation = 0.07 } = {}) {
    this.current = { distance, azimuth, elevation };
    this.target = { ...this.current };
    this.minDistance = 2.0;
    this.maxDistance = 150;
    this.autoRotate = true;
  }

  /** 장면을 잡고 돌리는 느낌: 오른쪽으로 끌면 장면이 오른쪽으로 돈다. */
  rotate(dx, dy) {
    this.target.azimuth -= dx * 0.005;
    this.target.elevation = clamp(this.target.elevation + dy * 0.005, -1.52, 1.52);
  }

  zoom(factor) {
    this.target.distance = clamp(this.target.distance * factor, this.minDistance, this.maxDistance);
  }

  /** 프리셋 시점으로 부드럽게 이동. 방위각은 가까운 쪽으로 돈다. */
  setView({ distance, azimuth, elevation }) {
    if (distance !== undefined) this.target.distance = clamp(distance, this.minDistance, this.maxDistance);
    if (elevation !== undefined) this.target.elevation = elevation;
    if (azimuth !== undefined) {
      const cur = this.current.azimuth;
      const diff = Math.atan2(Math.sin(azimuth - cur), Math.cos(azimuth - cur));
      this.target.azimuth = cur + diff;
    }
  }

  /** 즉시 그 위치로 (낙하가 끝나고 돌아올 때 등) */
  jumpTo(view) {
    this.setView(view);
    Object.assign(this.current, this.target);
  }

  update(dt, idleSeconds) {
    if (this.autoRotate && idleSeconds > 4) this.target.azimuth += dt * 0.04;
    const k = 1 - Math.exp(-dt * 6);
    const c = this.current;
    const t = this.target;
    c.azimuth += (t.azimuth - c.azimuth) * k;
    c.elevation += (t.elevation - c.elevation) * k;
    c.distance = Math.exp(Math.log(c.distance) + (Math.log(t.distance) - Math.log(c.distance)) * k);
  }

  position() {
    const { distance: d, azimuth: a, elevation: e } = this.current;
    return [d * Math.cos(e) * Math.sin(a), d * Math.sin(e), d * Math.cos(e) * Math.cos(a)];
  }
}
