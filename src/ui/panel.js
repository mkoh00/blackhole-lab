// 설정 패널: 섹션/컨트롤 목록(schema)을 받아 DOM을 만든다.
// 컨트롤 종류: range, toggle, choice, buttons, file, note
import { getPath, setPath } from '../app/settings.js';

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

export class Panel {
  /**
   * @param {HTMLElement} root
   * @param {object} settings 설정 객체 (직접 바꾼다)
   * @param {Array} schema [{ title, controls: [...] }]
   * @param {(path: string, value: any) => void} onChange
   */
  constructor(root, settings, schema, onChange = () => {}) {
    this.root = root;
    this.settings = settings;
    this.onChange = onChange;
    this.bindings = []; // 설정값이 밖에서 바뀌었을 때 화면을 다시 맞추기 위한 함수들
    this.byId = new Map();
    for (const section of schema) this.#section(section);
  }

  /** 설정값을 다시 읽어 모든 컨트롤 표시를 맞춘다. */
  refresh() {
    for (const sync of this.bindings) sync();
  }

  get(id) {
    return this.byId.get(id);
  }

  setDisabled(id, disabled) {
    const node = this.byId.get(id);
    if (node) node.disabled = disabled;
  }

  setText(id, text) {
    const node = this.byId.get(id);
    if (node) node.textContent = text;
  }

  #set(path, value) {
    setPath(this.settings, path, value);
    this.onChange(path, value);
  }

  #section({ title, controls, id }) {
    const box = el('section', 'panel-section');
    if (id) box.id = id;
    box.append(el('h2', 'panel-title', title));
    for (const c of controls) box.append(this.#control(c));
    this.root.append(box);
  }

  #control(c) {
    switch (c.type) {
      case 'range': return this.#range(c);
      case 'toggle': return this.#toggle(c);
      case 'choice': return this.#choice(c);
      case 'buttons': return this.#buttons(c);
      case 'file': return this.#file(c);
      case 'note': {
        const p = el('p', 'panel-note', c.text);
        if (c.id) this.byId.set(c.id, p);
        return p;
      }
      default: throw new Error(`알 수 없는 컨트롤: ${c.type}`);
    }
  }

  #range({ label, path, min, max, step, format = (v) => String(v), id }) {
    const row = el('label', 'ctl ctl-range');
    const head = el('div', 'ctl-head');
    const out = el('output', 'ctl-value');
    head.append(el('span', 'ctl-label', label), out);
    const input = el('input');
    Object.assign(input, { type: 'range', min, max, step });
    input.addEventListener('input', () => {
      const v = Number(input.value);
      out.textContent = format(v);
      this.#set(path, v);
    });
    const sync = () => {
      const v = getPath(this.settings, path);
      input.value = v;
      out.textContent = format(v);
    };
    sync();
    this.bindings.push(sync);
    if (id) this.byId.set(id, input);
    row.append(head, input);
    return row;
  }

  #toggle({ label, path, id }) {
    const row = el('label', 'ctl ctl-toggle');
    const input = el('input');
    input.type = 'checkbox';
    input.addEventListener('change', () => this.#set(path, input.checked));
    const sync = () => { input.checked = Boolean(getPath(this.settings, path)); };
    sync();
    this.bindings.push(sync);
    if (id) this.byId.set(id, input);
    row.append(el('span', 'ctl-label', label), input, el('span', 'switch'));
    return row;
  }

  #choice({ label, path, options, id }) {
    const row = el('div', 'ctl ctl-choice');
    if (label) row.append(el('span', 'ctl-label', label));
    const group = el('div', 'segmented');
    const buttons = options.map((opt) => {
      const b = el('button', 'seg', opt.label);
      b.type = 'button';
      b.dataset.value = opt.value;
      if (opt.id) this.byId.set(opt.id, b);
      b.addEventListener('click', () => {
        this.#set(path, opt.value);
        sync();
      });
      group.append(b);
      return b;
    });
    const sync = () => {
      const v = getPath(this.settings, path);
      for (const b of buttons) b.classList.toggle('active', b.dataset.value === String(v));
    };
    sync();
    this.bindings.push(sync);
    if (id) this.byId.set(id, group);
    row.append(group);
    return row;
  }

  #buttons({ items }) {
    const row = el('div', 'ctl ctl-buttons');
    for (const item of items) {
      const b = el('button', item.primary ? 'btn btn-primary' : 'btn', item.label);
      b.type = 'button';
      b.addEventListener('click', item.onClick);
      if (item.id) this.byId.set(item.id, b);
      row.append(b);
    }
    return row;
  }

  #file({ label, accept, onFile, id }) {
    const row = el('label', 'ctl ctl-file btn');
    row.textContent = label;
    const input = el('input');
    Object.assign(input, { type: 'file', accept });
    input.addEventListener('change', () => {
      if (input.files?.[0]) onFile(input.files[0]);
      input.value = '';
    });
    if (id) this.byId.set(id, row);
    row.append(input);
    return row;
  }
}
