import { h } from './dom.js';

/** Ảnh đại diện dạng chữ cái đầu trong khung cyberpunk; màu cố định theo tên tài khoản. */
export function avatar(name: string, seed: string, size: 'sm' | 'md' | 'lg' = 'md') {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const initials = (words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0] ?? '?').slice(0, 2)).toUpperCase();
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const hue = [352, 4, 338, 192, 16][hash % 5];
  const element = h('span', { class: `avatar avatar-${size}`, ariaHidden: 'true' }, initials);
  element.style.setProperty('--avatar-hue', String(hue));
  return element;
}
