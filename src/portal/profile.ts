// Trang Cá nhân: cập nhật thông tin cư dân và đổi mật khẩu.
import { api, post, type Overview } from '../lib/api.js';
import { avatar, squareAvatar } from '../lib/avatar.js';
import { button, chip, dateTime, field, h, input, paragraph } from '../lib/dom.js';
import { wireForm } from '../lib/forms.js';
import { applicationLabel, roleLabels } from '../lib/labels.js';
import { googleButton, passwordForm } from './auth.js';
import type { PortalContext } from './context.js';

let savedNotice = false;
let avatarNotice = '';

export async function profilePage(ctx: PortalContext) {
  ctx.main.replaceChildren(h('div', { class: 'panel skeleton h-card' }), paragraph('Đang tải thông tin cá nhân…', 'muted small'));
  const data = await api<Overview>('api/account');
  if (!ctx.isCurrent()) return;

  // Đổi ảnh đại diện: chọn tệp → cắt vuông, nén trong trình duyệt → gửi lên.
  const avatarStatus = h('p', { class: 'form-status small' });
  avatarStatus.setAttribute('role', 'status');
  const picker = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', class: 'visually-hidden' });
  picker.setAttribute('aria-label', 'Chọn ảnh đại diện');
  const choose = button(data.avatarUrl ? 'ĐỔI ẢNH' : 'TẢI ẢNH LÊN', 'outline small', () => picker.click());
  picker.onchange = async () => {
    const file = picker.files?.[0];
    picker.value = '';
    if (!file) return;
    choose.disabled = true;
    avatarStatus.classList.remove('error');
    avatarStatus.textContent = 'Đang xử lý ảnh…';
    try {
      const blob = await squareAvatar(file);
      await api('api/account/avatar', { method: 'POST', body: blob, headers: { 'Content-Type': blob.type } });
      await ctx.reloadSession();
      avatarNotice = 'Đã cập nhật ảnh đại diện.';
      ctx.refresh();
    } catch (error) {
      avatarStatus.textContent = error instanceof Error ? error.message : 'Không tải được ảnh.';
      avatarStatus.classList.add('error');
      choose.disabled = false;
    }
  };
  const avatarActions = h('div', { class: 'avatar-actions' }, choose, picker,
    data.avatarUrl ? button('XÓA ẢNH', 'outline small danger', async (event) => {
      const target = event.currentTarget as HTMLButtonElement;
      target.disabled = true;
      try {
        await post('api/account/avatar/remove', {});
        await ctx.reloadSession();
        avatarNotice = 'Đã xóa ảnh đại diện.';
        ctx.refresh();
      } catch (error) {
        target.disabled = false;
        avatarStatus.textContent = error instanceof Error ? error.message : 'Không xóa được ảnh.';
      }
    }) : null);
  if (avatarNotice) {
    avatarStatus.textContent = avatarNotice;
    avatarNotice = '';
  }

  const missing: string[] = [];
  if (data.displayName === data.username) missing.push('tên hiển thị');
  if (!data.email) missing.push('email');
  if (!data.discord) missing.push('Discord');
  if (!data.gameId) missing.push('mã FiveM');

  const preview = h('div', { class: 'profile-card' },
    avatar(data.characterName || data.displayName, data.username, 'lg', data.avatarUrl),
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
    }), 'FiveM không cho người chơi tự xem license. Cách nhanh: dùng mã Discord (bật Chế độ nhà phát triển → chuột phải tên mình → Sao chép ID, điền discord:<dãy số>), hoặc nhờ ban quản trị xem trong txAdmin.'),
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
      h('section', { class: 'panel' }, preview, avatarActions,
        paragraph('Ảnh vuông, JPG/PNG/WebP. Ảnh được tự cắt vào giữa và thu nhỏ. Không dùng ảnh phản cảm hoặc giả mạo người khác.', 'muted small'),
        avatarStatus,
        missing.length ? paragraph(`Còn thiếu: ${missing.join(', ')}. Bổ sung để ban quản trị liên hệ và máy chủ nhận diện bạn.`, 'warn-text small')
          : paragraph('Thông tin đã đầy đủ.', 'ok-text small'),
        facts,
        h('div', { class: 'actions-row' }, button('HỒ SƠ NHẬP VAI ↗', 'outline small', () => ctx.go('application')))),
      h('div', { class: 'profile-forms' },
        h('section', { class: 'panel' }, h('h3', {}, 'Cập nhật thông tin'), form),
        googlePanel(ctx, data),
        h('section', { class: 'panel' }, h('h3', {}, data.passwordless ? 'Đặt mật khẩu' : 'Đổi mật khẩu'),
          paragraph('Sau khi đổi, các thiết bị khác sẽ phải đăng nhập lại.', 'muted small'),
          passwordForm(() => { if (data.passwordless) void ctx.reloadSession().then(ctx.refresh); },
            data.passwordless ? 'ĐẶT MẬT KHẨU' : 'ĐỔI MẬT KHẨU', data.passwordless)))),
  );
}

/** Liên kết / hủy liên kết Google. Dùng chung cho trang Cá nhân và trang Cấu hình của admin. */
export function googlePanel(ctx: PortalContext, data: { googleEmail: string; passwordless: boolean }) {
  const panel = h('section', { class: 'panel google-panel' }, h('h3', {}, 'Đăng nhập Google'));
  if (!data.googleEmail) {
    panel.append(paragraph('Liên kết tài khoản Google để đăng nhập nhanh, không cần nhớ mật khẩu.', 'muted small'),
      googleButton('LIÊN KẾT GOOGLE', 'link'));
    // Ẩn nút nếu máy chủ chưa bật Google.
    void api<{ google: boolean }>('api/auth/providers').then((providers) => {
      if (!providers.google) panel.replaceChildren(h('h3', {}, 'Đăng nhập Google'), paragraph('Máy chủ chưa bật đăng nhập Google.', 'muted small'));
    }, () => undefined);
    return panel;
  }
  panel.append(h('div', { class: 'google-linked' }, h('span', { class: 'g-mark', ariaHidden: 'true' }, 'G'),
    h('div', {}, h('strong', {}, data.googleEmail), h('small', { class: 'block ok-text' }, 'Đã liên kết'))));
  if (data.passwordless) {
    panel.append(paragraph('Đặt mật khẩu bên dưới trước khi hủy liên kết, nếu không sẽ không đăng nhập lại được.', 'muted small'));
  } else {
    panel.append(button('HỦY LIÊN KẾT', 'outline small danger', async (event) => {
      if (!confirm(`Hủy liên kết Google ${data.googleEmail}?`)) return;
      const target = event.currentTarget as HTMLButtonElement;
      target.disabled = true;
      try {
        await post('api/account/google/unlink', {});
        await ctx.reloadSession();
        ctx.refresh();
      } catch (error) {
        target.disabled = false;
        alert(error instanceof Error ? error.message : 'Không hủy được liên kết.');
      }
    }));
  }
  return panel;
}
