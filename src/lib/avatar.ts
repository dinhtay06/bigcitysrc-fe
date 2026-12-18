import { h } from './dom.js';

/**
 * Ảnh đại diện trong khung cyberpunk. Có url thì hiện ảnh người chơi tải lên;
 * chưa có ảnh (hoặc ảnh lỗi) thì hiện chữ cái đầu với màu cố định theo tên tài khoản.
 */
export function avatar(name: string, seed: string, size: 'sm' | 'md' | 'lg' = 'md', url = '') {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const initials = (words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0] ?? '?').slice(0, 2)).toUpperCase();
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const hue = [352, 4, 338, 192, 16][hash % 5];
  const element = h('span', { class: `avatar avatar-${size}`, ariaHidden: 'true' }, initials);
  element.style.setProperty('--avatar-hue', String(hue));
  if (url) {
    const img = h('img', { src: url, alt: '', loading: 'lazy', decoding: 'async' });
    img.onerror = () => { img.remove(); element.classList.remove('has-img'); };
    element.classList.add('has-img');
    element.append(img);
  }
  return element;
}

/**
 * Cắt ảnh thành hình vuông ở giữa, thu về 256×256 và nén (WebP, nếu trình duyệt không hỗ trợ thì JPEG)
 * để gửi lên máy chủ. Ảnh động (GIF) chỉ lấy khung đầu.
 */
export async function squareAvatar(file: File, size = 256): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('Hãy chọn một tệp ảnh (JPG, PNG, WebP…).');
  if (file.size > 15 * 1024 * 1024) throw new Error('Ảnh gốc quá lớn (tối đa 15 MB).');
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('Không đọc được ảnh này. Thử ảnh JPG hoặc PNG khác.');
  }
  const side = Math.min(bitmap.width, bitmap.height);
  if (side < 64) throw new Error('Ảnh quá nhỏ (cần ít nhất 64×64 pixel).');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close();
  const encode = (type: string, quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  for (const quality of [0.86, 0.72, 0.55]) {
    let blob = await encode('image/webp', quality);
    if (!blob || blob.type !== 'image/webp') blob = await encode('image/jpeg', quality);
    if (blob && blob.size <= 400 * 1024) return blob;
  }
  throw new Error('Không nén được ảnh xuống dưới 400 KB.');
}
