// 시작점: 앱을 만들고, 실패하면 이유를 화면에 보여준다.
import { App } from './app/app.js';
import { WebGLUnavailableError } from './gl/context.js';
import { hideLoading, showFatal } from './ui/toast.js';

function setupPanelToggle() {
  const button = document.getElementById('panel-toggle');
  if (window.matchMedia('(max-width: 720px)').matches) document.body.classList.add('panel-closed');
  const sync = () => {
    const open = !document.body.classList.contains('panel-closed');
    button.setAttribute('aria-expanded', String(open));
    button.textContent = open ? '닫기' : '설정';
  };
  button.addEventListener('click', () => {
    document.body.classList.toggle('panel-closed');
    sync();
  });
  sync();
}

function boot() {
  try {
    const app = new App();
    window.blackholeLab = app; // 개발자 도구에서 상태를 살펴볼 수 있게
    setupPanelToggle();
    hideLoading();
    app.start();
  } catch (err) {
    console.error(err);
    hideLoading();
    if (err instanceof WebGLUnavailableError) {
      showFatal('WebGL2를 쓸 수 없어요', '최신 Chrome, Edge, Firefox에서 열어주세요. 브라우저의 그래픽 가속이 꺼져 있다면 켜주세요.');
    } else {
      showFatal('시작하지 못했어요', `${err.message} — 자세한 내용은 개발자 도구 콘솔에 있어요.`);
    }
  }
}

// 로딩 문구가 먼저 그려진 뒤 시작한다 (배경 우주를 만드는 동안 잠깐 멈출 수 있다)
requestAnimationFrame(() => setTimeout(boot, 30));
