// Đăng nhập, đăng ký và đổi mật khẩu bắt buộc.
import { post, type Account } from '../lib/api.js';
import { button, field, h, input, paragraph } from '../lib/dom.js';
import { wireForm } from '../lib/forms.js';

const usernameRule = '3–24 ký tự: chữ không dấu, số hoặc dấu gạch dưới';

export function authPanel(register: boolean, onSignIn: (account: Account) => void, toggle: (register: boolean) => void) {
  const form = h('form', { class: 'resident-form auth-form' });
  const username = input('username', {
    autocomplete: 'username', required: true, pattern: '[A-Za-z0-9_]{3,24}', title: usernameRule, maxLength: 24,
  });
  const password = input('password', {
    type: 'password', autocomplete: register ? 'new-password' : 'current-password', required: true,
    minLength: register ? 10 : 1, maxLength: 128,
  });
  form.append(field('Tên tài khoản', username, register ? usernameRule : ''));
  form.append(field('Mật khẩu', password, register ? '10–128 ký tự, không chứa tên tài khoản' : ''));
  const confirmation = input('confirm', { type: 'password', autocomplete: 'new-password', required: true, maxLength: 128 });
  if (register) {
    form.append(field('Nhập lại mật khẩu', confirmation));
    form.append(field('Email (không bắt buộc)', input('email', { type: 'email', autocomplete: 'email', maxLength: 120 }),
      'Dùng để ban quản trị liên hệ khi cần xác minh tài khoản.'));
  }
  wireForm(form, register ? 'TẠO TÀI KHOẢN' : 'ĐĂNG NHẬP', async (values) => {
    const body: Record<string, string> = { username: values.username, password: values.password };
    if (register) body.email = values.email ?? '';
    const account = await post<Account>(`api/${register ? 'register' : 'login'}`, body);
    if (form.isConnected && account.username) onSignIn(account);
  }, { validate: (values) => register && values.confirm !== values.password ? 'Hai mật khẩu chưa khớp.' : null });
  form.append(button(register ? 'ĐÃ CÓ TÀI KHOẢN' : 'TẠO TÀI KHOẢN MỚI', 'outline', () => toggle(!register)));

  const panel = h('div', { class: 'auth-panel panel' },
    h('div', { class: 'label' }, register ? 'BIG CITY / ĐĂNG KÝ CƯ DÂN' : 'BIG CITY / XÁC THỰC'),
    h('h2', {}, register ? 'TẠO ' : 'CỔNG ', h('em', {}, register ? 'TÀI KHOẢN.' : 'CƯ DÂN.')),
    paragraph(register
      ? 'Tài khoản dùng để gửi hồ sơ nhập vai, nạp tiền và liên hệ ban quản trị.'
      : 'Đăng nhập để quản lý hồ sơ, số dư và yêu cầu hỗ trợ.'),
    form,
    !register ? paragraph('Quên mật khẩu? Liên hệ ban quản trị qua Discord để được đặt lại mật khẩu tạm.', 'muted small') : null,
  );
  queueMicrotask(() => username.focus());
  return panel;
}

/** Hiện khi quản trị viên vừa đặt lại mật khẩu tạm cho tài khoản. */
export function forcedPasswordPanel(account: Account, done: () => void) {
  const form = passwordForm(done, 'ĐẶT MẬT KHẨU MỚI');
  return h('div', { class: 'auth-panel panel' },
    h('div', { class: 'label' }, 'BIG CITY / BẢO MẬT'),
    h('h2', {}, 'ĐỔI ', h('em', {}, 'MẬT KHẨU.')),
    paragraph(`Tài khoản ${account.username} đang dùng mật khẩu tạm do ban quản trị cấp. Hãy đặt mật khẩu mới để tiếp tục.`),
    form);
}

export function passwordForm(done: () => void, label = 'ĐỔI MẬT KHẨU') {
  const form = h('form', { class: 'resident-form' });
  form.append(
    field('Mật khẩu hiện tại', input('current', { type: 'password', autocomplete: 'current-password', required: true, maxLength: 128 })),
    field('Mật khẩu mới', input('password', { type: 'password', autocomplete: 'new-password', required: true, minLength: 10, maxLength: 128 }),
      '10–128 ký tự, không chứa tên tài khoản'),
    field('Nhập lại mật khẩu mới', input('confirm', { type: 'password', autocomplete: 'new-password', required: true, maxLength: 128 })),
  );
  const { status } = wireForm(form, label, async (values) => {
    await post('api/account/password', { current: values.current, password: values.password });
    form.reset();
    status.textContent = 'Đã đổi mật khẩu. Các phiên đăng nhập khác đã được đăng xuất.';
    done();
  }, { validate: (values) => values.confirm !== values.password ? 'Hai mật khẩu mới chưa khớp.' : null });
  return form;
}
