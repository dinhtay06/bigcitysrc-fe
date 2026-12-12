// Trang Cá nhân: cập nhật thông tin cư dân và đổi mật khẩu.
import { api, post, type Overview } from '../lib/api.js';
import { avatar } from '../lib/avatar.js';
import { button, chip, dateTime, field, h, input, paragraph } from '../lib/dom.js';
import { wireForm } from '../lib/forms.js';
import { applicationLabel, roleLabels } from '../lib/labels.js';
import { passwordForm } from './auth.js';
import type { PortalContext } from './context.js';

let savedNotice = false;

export async function profilePage(ctx: PortalContext) {
  ctx.main.replaceChildren(h('div', { class: 'panel skeleton h-card' }), paragraph('Đang tải thông tin cá nhân…', 'muted small'));
  const data = await api<Overview>('api/account');
  if (!ctx.isCurrent()) return;

  const missing: string[] = [];
  if (data.displayName === data.username) missing.push('tên hiển thị');
  if (!data.email) missing.push('email');
  if (!data.discord) missing.push('Discord');
  if (!data.gameId) missing.push('mã FiveM');

  const preview = h('div', { class: 'profile-card' },
    avatar(data.characterName || data.displayName, data.username, 'lg'),
    h('div', {},
      h('strong', { class: 'profile-name' }, data.displayName),
      h('small', { class: 'block muted' }, `@${data.username} · ${roleLabels[data.role]}`),
      h('div', { class: 'home-meta' },
        chip(data.characterName ? `Nhân vật: ${data.characterName}` : 'Chưa có nhân vật', data.characterName ? 'info' : 'muted'),
        chip(applicationLabel(data.applicationStatus), data.applicationStatus === 'approved' ? 'ok' : data.applicationStatus === 'rejected' ? 'bad' : 'warn'))));

  const form = h('form', { class: 'resident-form' });
  form.append(
    field('Tên hiển thị', input('displayName', { value: data.displayName, required: true, minLength: 2, maxLength: 40 }),
      'Tên ngoài vai, hiện trên cổng cư dân và khi trao đổi với ban quản trị.'),
    field('Email', input('email', { type: 'email', value: data.email, maxLength: 120, autocomplete: 'email', placeholder: 'ban@example.com' }),
      'Chỉ ban quản trị thấy. Dùng để xác minh khi bạn cần đặt lại mật khẩu.'),
    field('Discord', input('discord', { value: data.discord, maxLength: 32, pattern: '[A-Za-z0-9_.]{2,32}', placeholder: 'ten.discord' }),
      'Tên người dùng Discord (không phải tên hiển thị), 2–32 ký tự.'),
    field('Mã định danh FiveM', input('gameId', {
      value: data.gameId, maxLength: 80, pattern: '(license|license2|steam|discord|fivem):[A-Za-z0-9]{1,64}', placeholder: 'license:xxxxxxxx',
    }), 'Mở FiveM, nhấn F8 để xem license, hoặc nhờ đội hỗ trợ. Máy chủ dùng mã này để cho bạn vào thành phố sau khi hồ sơ được duyệt.'),
  );
  const { status } = wireForm(form, 'LƯU THÔNG TIN', async (values) => {
    await post('api/account/profile', values);
    await ctx.reloadSession();
    savedNotice = true;
    ctx.refresh();
  });
  status.setAttribute('aria-live', 'polite');
  if (savedNotice) {
    savedNotice = false;
    status.textContent = 'Đã lưu thông tin cá nhân.';
  }

  const facts = h('dl', { class: 'facts' },
    h('dt', {}, 'Tài khoản'), h('dd', {}, data.username),
    h('dt', {}, 'Ngày tham gia'), h('dd', {}, dateTime(data.createdAt)),
    h('dt', {}, 'Đổi mật khẩu lần cuối'), h('dd', {}, data.passwordChangedAt ? dateTime(data.passwordChangedAt) : 'Chưa đổi kể từ khi tạo'));

  ctx.main.replaceChildren(
    h('div', { class: 'page-head' }, h('div', { class: 'label' }, '01 / CÁ NHÂN'), h('h2', {}, 'THÔNG TIN ', h('em', {}, 'CƯ DÂN.'))),
    h('div', { class: 'profile-grid' },
      h('section', { class: 'panel' }, preview,
        missing.length ? paragraph(`Còn thiếu: ${missing.join(', ')}. Bổ sung để ban quản trị liên hệ và máy chủ nhận diện bạn.`, 'warn-text small')
          : paragraph('Thông tin đã đầy đủ.', 'ok-text small'),
        facts,
        h('div', { class: 'actions-row' }, button('HỒ SƠ NHẬP VAI ↗', 'outline small', () => ctx.go('application')))),
      h('div', { class: 'profile-forms' },
        h('section', { class: 'panel' }, h('h3', {}, 'Cập nhật thông tin'), form),
        h('section', { class: 'panel' }, h('h3', {}, 'Đổi mật khẩu'),
          paragraph('Sau khi đổi, các thiết bị khác sẽ phải đăng nhập lại.', 'muted small'), passwordForm(() => undefined)))),
  );
}
