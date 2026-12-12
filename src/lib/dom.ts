// Tiện ích tạo phần tử DOM. Không dùng innerHTML với dữ liệu người dùng.

type Child = Node | string | number | null | undefined | false;
type Props<K extends keyof HTMLElementTagNameMap> = Partial<Omit<HTMLElementTagNameMap[K], 'className' | 'dataset' | 'style'>> & {
  class?: string;
  data?: Record<string, string>;
};

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props<K> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  const { class: className, data, ...rest } = props;
  if (className) element.className = className;
  if (data) Object.assign(element.dataset, data);
  Object.assign(element, rest);
  append(element, ...children);
  return element;
}

export function append(parent: Node, ...children: Child[]) {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    parent.appendChild(typeof child === 'string' || typeof child === 'number' ? document.createTextNode(String(child)) : child);
  }
}

export function paragraph(message: string, className = '') {
  return h('p', { class: className }, message);
}

export function button(label: string, style = 'btn', onclick?: (event: MouseEvent) => void) {
  const element = h('button', { class: style, type: 'button' }, label);
  if (onclick) element.onclick = onclick;
  return element;
}

export function field(label: string, input: HTMLElement, hint = '') {
  return h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), input, hint ? h('small', { class: 'field-hint' }, hint) : null);
}

export function input(name: string, props: Props<'input'> = {}) {
  return h('input', { name, ...props });
}

export function textarea(name: string, props: Props<'textarea'> = {}) {
  return h('textarea', { name, rows: 5, ...props });
}

export function select(name: string, options: [string, string][], value = '') {
  const element = h('select', { name });
  for (const [optionValue, label] of options) element.add(new Option(label, optionValue, false, optionValue === value));
  return element;
}

export function status() {
  const element = h('p', { class: 'form-status' });
  element.setAttribute('role', 'status');
  return element;
}

export function chip(label: string, tone = '') {
  return h('span', { class: `chip ${tone}`.trim() }, label);
}

export function httpsLink(value: string): URL | null {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

export const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

export function dateTime(value: string | number) {
  if (value === '' || value === undefined || value === null) return '—';
  const date = typeof value === 'number' ? new Date(value * 1000) : new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('vi-VN');
}

export function errorMessage(error: unknown, fallback = 'Có lỗi xảy ra. Vui lòng thử lại.') {
  return error instanceof Error && error.message ? error.message : fallback;
}
