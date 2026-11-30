// 잠깐 떴다 사라지는 안내 문구와, 실행이 불가능할 때의 오류 화면

let timer = 0;

export function showToast(text, ms = 3500) {
  const node = document.getElementById('toast');
  if (!node) return;
  node.textContent = text;
  node.classList.add('show');
  clearTimeout(timer);
  timer = setTimeout(() => node.classList.remove('show'), ms);
}

export function showFatal(title, detail) {
  const node = document.getElementById('fatal');
  if (!node) return;
  node.querySelector('h1').textContent = title;
  node.querySelector('p').textContent = detail;
  node.hidden = false;
}

export function hideLoading() {
  document.getElementById('loading')?.classList.add('done');
}
