// Khu điều hành #/admin: tổng quan, người chơi, duyệt hồ sơ, giao dịch, hỗ trợ, bản tin, cấu hình.
import {
  api, loadContent, post, type AdminAccount, type Application, type Deposit, type NewsArticle,
  type QueueItem, type ServerConfig, type Stats, type Ticket,
} from '../lib/api.js';
import { button, chip, dateTime, field, h, input, paragraph, select, textarea, vnd } from '../lib/dom.js';
import { wireForm } from '../lib/forms.js';
import { avatar } from '../lib/avatar.js';
import { applicationLabel, roleLabels, statusChip } from '../lib/labels.js';
import { applicationDetails } from './application.js';
import { passwordForm } from './auth.js';
import { googlePanel } from './profile.js';
import type { Page, PortalContext } from './context.js';
import { ticketCard } from './support.js';
import { depositRow } from './wallet.js';

export type AdminEntry = { key: string; label: string; page: Page; adminOnly?: boolean };

/** Menu khu điều hành. adminOnly: Hỗ trợ viên không thấy. */
export const adminPages: AdminEntry[] = [
  { key: '', label: 'TỔNG QUAN', page: dashboardPage },
  { key: 'players', label: 'NGƯỜI CHƠI', page: playersPage },
  { key: 'applications', label: 'DUYỆT HỒ SƠ', page: applicationsPage },
  { key: 'transactions', label: 'GIAO DỊCH', page: transactionsPage },
  { key: 'support', label: 'HỖ TRỢ', page: supportQueuePage },
  { key: 'news', label: 'BẢN TIN', page: newsPage, adminOnly: true },
  { key: 'settings', label: 'CẤU HÌNH', page: settingsPage },
];

function head(index: string, title: string, accent: string, note = '') {
  return h('div', { class: 'page-head' },
    h('div', { class: 'label' }, `${index} / ĐIỀU HÀNH`),
    h('h2', {}, `${title} `, h('em', {}, accent)),
    note ? paragraph(note, 'muted') : null);
}

function filterBar(ctx: PortalContext, route: string, fields: HTMLElement[]) {
  const form = h('form', { class: 'filters' }, ...fields, h('button', { class: 'outline', type: 'submit' }, 'LỌC'));
  form.onsubmit = (event) => {
    event.preventDefault();
    const params = new URLSearchParams();
    for (const [name, value] of new FormData(form)) if (String(value)) params.set(name, String(value));
    const qs = params.toString();
    ctx.go(`${route}${qs ? `?${qs}` : ''}`);
  };
  return form;
}

function query(ctx: PortalContext, keys: string[]) {
  const params = new URLSearchParams();
  for (const key of keys) {
    const value = ctx.params.get(key);
    if (value) params.set(key, value);
  }
  return params.toString();
}

// ---------- Tổng quan ----------

async function dashboardPage(ctx: PortalContext) {
  const stats = await api<Stats>('api/admin/stats');
  if (!ctx.isCurrent()) return;
  const tile = (label: string, value: string, note: string, route: string, tone = '') =>
    h('div', { class: `stat panel ${tone}`.trim() }, h('span', { class: 'label' }, label), h('strong', {}, value),
      h('small', { class: 'muted' }, note), button('XEM ↗', 'link-button', () => ctx.go(route)));
  const queue = (title: string, items: QueueItem[], route: string, empty: string) =>
    h('section', { class: 'panel' },
      h('div', { class: 'record-head' }, h('h3', {}, title), button('TẤT CẢ ↗', 'link-button', () => ctx.go(route))),
      items.length ? h('ul', { class: 'queue' }, ...items.map((item) => h('li', {},
        h('div', {}, h('strong', {}, item.title), h('small', { class: 'block muted' }, `${item.username} · ${dateTime(item.updatedAt || item.createdAt)}`)),
        statusChip(item))))
        : paragraph(empty, 'muted'));
  ctx.main.replaceChildren(
    head('00', 'TỔNG QUAN', 'THÀNH PHỐ.', `Đăng nhập với quyền ${roleLabels[ctx.session.role]}.`),
    h('div', { class: 'stats' },
      tile('NGƯỜI CHƠI', String(stats.players), `${stats.staff} nhân sự · ${stats.accounts} tài khoản`, 'players'),
      tile('HỒ SƠ CHỜ DUYỆT', String(stats.pendingApplications), 'Hồ sơ nhập vai mới hoặc gửi lại', 'applications?status=pending',
        stats.pendingApplications ? 'attention' : ''),
      tile('GIAO DỊCH', String(stats.deposits), `${stats.approvedDeposits} đã cộng · ${vnd.format(stats.depositTotal)}`,
        stats.paymentReview ? 'transactions?status=payment_review' : 'transactions', stats.paymentReview ? 'attention' : ''),
      tile('TICKET CHỜ PHẢN HỒI', String(stats.pendingTickets), 'Cư dân đang chờ nhân sự trả lời', 'support?status=pending',
        stats.pendingTickets ? 'attention' : '')),
    ...(stats.paymentReview || stats.pendingDeposits
      ? [paragraph(`Giao dịch: ${stats.paymentReview} cần đối soát, ${stats.pendingDeposits} đang chờ thanh toán.`,
        stats.paymentReview ? 'panel warn-text' : 'panel muted')]
      : []),
    h('div', { class: 'grid-2' },
      queue('Hồ sơ chờ duyệt', stats.latestApplications, 'applications?status=pending', 'Không có hồ sơ đang chờ.'),
      queue('Ticket chờ phản hồi', stats.latestTickets, 'support?status=pending', 'Không có ticket đang chờ.')),
    paragraph(stats.paymentsEnabled ? 'payOS đang hoạt động. Java đối soát giao dịch mỗi 10 giây.'
      : 'payOS chưa cấu hình. Người chơi chưa tạo được đơn nạp.', stats.paymentsEnabled ? 'ok-text small' : 'warn-text small'),
  );
}

// ---------- Người chơi ----------

async function playersPage(ctx: PortalContext) {
  const accounts = await api<AdminAccount[]>(`api/admin/accounts?${query(ctx, ['q', 'role'])}`);
  if (!ctx.isCurrent()) return;
  const body = h('div', {});
  const filters = filterBar(ctx, 'players', [
    input('q', { placeholder: 'Tên, email, Discord, mã FiveM…', value: ctx.params.get('q') ?? '' }),
    select('role', [['', 'Mọi quyền'], ['player', 'Cư dân'], ['support', 'Hỗ trợ viên'], ['admin', 'Quản trị viên'], ['locked', 'Đang khóa']], ctx.params.get('role') ?? ''),
  ]);
  const rows = accounts.map((account) => h('tr', {},
    h('td', {}, h('div', { class: 'player-cell' }, avatar(account.displayName, account.username, 'sm', account.avatarUrl),
      h('div', {}, h('strong', {}, account.username), h('small', { class: 'block muted' }, account.displayName)))),
    h('td', {}, roleLabels[account.role], account.superAdmin ? h('small', { class: 'block muted' }, 'quản trị gốc') : null),
    h('td', {}, account.locked ? chip('Đã khóa', 'bad') : chip('Hoạt động', 'ok')),
    h('td', {}, applicationLabel(account.applicationStatus)),
    h('td', { class: 'num' }, vnd.format(account.balance)),
    h('td', {}, h('small', {}, [account.email, account.discord, account.gameId].filter(Boolean).join(' · ') || '—')),
    h('td', {}, ctx.session.admin && !account.superAdmin && account.username !== ctx.session.username
      ? button('QUẢN LÝ', 'outline small', () => accountDrawer(ctx, body, account)) : '')));
  body.append(filters,
    accounts.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'data' },
      h('thead', {}, h('tr', {}, ...['Tài khoản', 'Quyền', 'Trạng thái', 'Hồ sơ', 'Số dư', 'Liên hệ', ''].map((label) => h('th', {}, label)))),
      h('tbody', {}, ...rows))) : paragraph('Không có tài khoản phù hợp.', 'muted'),
    paragraph(`Hiển thị ${accounts.length} tài khoản.`, 'muted small'));
  ctx.main.replaceChildren(head('01', 'NGƯỜI', 'CHƠI.', ctx.session.admin ? '' : 'Hỗ trợ viên chỉ xem; thay đổi quyền và khóa tài khoản cần Quản trị viên.'), body);
}

function accountDrawer(ctx: PortalContext, body: HTMLElement, account: AdminAccount) {
  body.querySelector('.drawer')?.remove();
  const role = h('form', { class: 'resident-form' }, field('Quyền', select('role', [['player', 'Cư dân'], ['support', 'Hỗ trợ viên'], ['admin', 'Quản trị viên']], account.role)));
  wireForm(role, 'LƯU QUYỀN', async (values) => {
    await post('api/admin/accounts', { username: account.username, action: 'role', role: values.role });
    ctx.refresh();
  }, { style: 'outline' });
  const lock = h('form', { class: 'resident-form' });
  if (account.locked) {
    lock.append(paragraph(`Đang khóa: ${account.lockReason || 'không ghi lý do'}`, 'warn-text'));
    wireForm(lock, 'MỞ KHÓA', async () => {
      await post('api/admin/accounts', { username: account.username, action: 'unlock' });
      ctx.refresh();
    }, { style: 'outline' });
  } else {
    lock.append(field('Lý do khóa', input('reason', { required: true, minLength: 3, maxLength: 200 })));
    wireForm(lock, 'KHÓA TÀI KHOẢN', async (values) => {
      await post('api/admin/accounts', { username: account.username, action: 'lock', reason: values.reason });
      ctx.refresh();
    }, { style: 'outline danger' });
  }
  const reset = h('form', { class: 'resident-form' },
    paragraph('Tạo mật khẩu tạm và đăng xuất mọi thiết bị. Chỉ gửi mật khẩu tạm sau khi đã xác minh chủ tài khoản.', 'muted small'));
  const { status } = wireForm(reset, 'ĐẶT LẠI MẬT KHẨU', async () => {
    if (!confirm(`Đặt lại mật khẩu cho ${account.username}?`)) return;
    const result = await post<AdminAccount>('api/admin/accounts', { username: account.username, action: 'reset' });
    status.replaceChildren('Mật khẩu tạm: ', h('code', { class: 'secret' }, result.temporaryPassword ?? ''), ' — người chơi phải đổi sau khi đăng nhập.');
  }, { style: 'outline' });
  const avatarBox = h('div', { class: 'drawer-avatar' }, avatar(account.displayName, account.username, 'lg', account.avatarUrl));
  if (account.avatarUrl) {
    avatarBox.append(button('XÓA ẢNH ĐẠI DIỆN', 'outline small danger', async (event) => {
      if (!confirm(`Xóa ảnh đại diện của ${account.username}?`)) return;
      const target = event.currentTarget as HTMLButtonElement;
      target.disabled = true;
      try {
        await post('api/admin/accounts', { username: account.username, action: 'remove_avatar' });
        ctx.refresh();
      } catch (error) {
        target.disabled = false;
        alert(error instanceof Error ? error.message : 'Không xóa được ảnh.');
      }
    }));
  }
  const drawer = h('section', { class: 'panel drawer' },
    h('div', { class: 'record-head' }, h('h3', {}, `Quản lý ${account.username}`), button('×', 'close', () => drawer.remove())),
    avatarBox,
    h('div', { class: 'grid-3' }, role, lock, reset));
  body.prepend(drawer);
  drawer.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ---------- Duyệt hồ sơ ----------

async function applicationsPage(ctx: PortalContext) {
  const status = ctx.params.get('status') ?? 'pending';
  const items = await api<Application[]>(`api/staff/requests?kind=application&${new URLSearchParams({ status, q: ctx.params.get('q') ?? '' })}`);
  if (!ctx.isCurrent()) return;
  const filters = filterBar(ctx, 'applications', [
    input('q', { placeholder: 'Tài khoản hoặc tên nhân vật', value: ctx.params.get('q') ?? '' }),
    select('status', [['pending', 'Chờ duyệt'], ['approved', 'Đã duyệt'], ['rejected', 'Cần gửi lại'], ['', 'Tất cả']], status),
  ]);
  ctx.main.replaceChildren(head('02', 'DUYỆT', 'HỒ SƠ.'), filters, ...(items.length ? items.map((item) => {
    const card = h('section', { class: 'panel record' },
      h('div', { class: 'record-head' }, h('div', {}, h('h3', {}, item.title), h('small', { class: 'muted' }, `Tài khoản ${item.username}`)), statusChip(item)),
      applicationDetails(item));
    if (item.reply) card.append(h('div', { class: 'staff-note' }, h('span', { class: 'label' }, `PHẢN HỒI${item.reviewer ? ` · ${item.reviewer}` : ''}`), paragraph(item.reply, 'prewrap')));
    if (item.history.length) card.append(paragraph(`Đã gửi lại ${item.history.length} lần.`, 'muted small'));
    if (item.status === 'pending') {
      const form = h('form', { class: 'resident-form' });
      const decision = select('status', [['approved', 'Duyệt hồ sơ'], ['rejected', 'Yêu cầu gửi lại']]);
      const reply = textarea('reply', { maxLength: 1000, rows: 3, placeholder: 'Bắt buộc khi yêu cầu gửi lại' });
      form.append(h('div', { class: 'grid-2 tight' }, field('Kết quả', decision), field('Phản hồi cho người chơi', reply)));
      wireForm(form, 'LƯU KẾT QUẢ', async (values) => {
        await post('api/staff/requests', { ...values, id: item.id, revision: item.revision });
        ctx.refresh();
      }, { validate: (values) => values.status === 'rejected' && values.reply.trim().length < 3 ? 'Ghi rõ điều cần sửa khi yêu cầu gửi lại.' : null });
      card.append(form);
    }
    return card;
  }) : [paragraph('Không có hồ sơ phù hợp.', 'muted')]));
}

// ---------- Hỗ trợ ----------

async function supportQueuePage(ctx: PortalContext) {
  const status = ctx.params.get('status') ?? 'pending';
  const items = await api<Ticket[]>(`api/staff/requests?kind=support&${new URLSearchParams({ status, q: ctx.params.get('q') ?? '' })}`);
  if (!ctx.isCurrent()) return;
  const filters = filterBar(ctx, 'support', [
    input('q', { placeholder: 'Tài khoản hoặc tiêu đề', value: ctx.params.get('q') ?? '' }),
    select('status', [['pending', 'Chờ phản hồi'], ['answered', 'Đã phản hồi'], ['closed', 'Đã đóng'], ['', 'Tất cả']], status),
  ]);
  ctx.main.replaceChildren(head('04', 'HỖ TRỢ', 'CƯ DÂN.'), filters,
    ...(items.length ? items.map((item, index) => ticketCard(item, true, ctx.refresh, index === 0))
      : [paragraph('Không có ticket phù hợp.', 'muted')]));
}

// ---------- Giao dịch ----------

async function transactionsPage(ctx: PortalContext) {
  const status = ctx.params.get('status') ?? '';
  const items = await api<Deposit[]>(`api/staff/requests?kind=deposit&${new URLSearchParams({ status, q: ctx.params.get('q') ?? '' })}`);
  if (!ctx.isCurrent()) return;
  const body = h('div', {});
  const filters = filterBar(ctx, 'transactions', [
    input('q', { placeholder: 'Tài khoản hoặc mã đơn', value: ctx.params.get('q') ?? '' }),
    select('status', [['', 'Mọi trạng thái'], ['pending', 'Chờ thanh toán'], ['payment_review', 'Cần đối soát'], ['approved', 'Đã cộng'],
      ['cancelled', 'Đã hủy'], ['expired', 'Hết hạn'], ['failed', 'Không thành công']], status),
  ]);
  const total = items.reduce((sum, item) => sum + item.credited, 0);
  const rows = items.map((item) => depositRow(item, true, depositActions(ctx, body, item)));
  body.append(filters,
    paragraph(`${items.length} giao dịch · đã cộng ${vnd.format(total)}`, 'muted'),
    items.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'data' },
      h('thead', {}, h('tr', {}, ...['Mã đơn', 'Tài khoản', 'Số tiền', 'Trạng thái', 'Thời gian', 'Xử lý'].map((label) => h('th', {}, label)))),
      h('tbody', {}, ...rows))) : paragraph('Không có giao dịch phù hợp.', 'muted'));
  ctx.main.replaceChildren(head('03', 'GIAO', 'DỊCH.', ctx.session.admin ? '' : 'Hỗ trợ viên chỉ xem; đối soát tiền cần Quản trị viên.'), body);
}

function depositActions(ctx: PortalContext, body: HTMLElement, item: Deposit) {
  const cell = h('div', { class: 'cell-actions' });
  if (item.reply) cell.append(h('small', { class: 'block' }, item.reply));
  if (!ctx.session.admin) return cell;
  if (item.provider === 'payos' && item.status === 'pending') {
    cell.append(button('ĐỐI SOÁT NGAY', 'outline small', async (event) => {
      const target = event.currentTarget as HTMLButtonElement;
      target.disabled = true;
      try {
        await post('api/staff/sync', { id: item.id });
        ctx.refresh();
      } catch (error) {
        target.disabled = false;
        alert(error instanceof Error ? error.message : 'Không đối soát được.');
      }
    }));
  }
  const reviewable = item.status === 'payment_review' || (item.provider !== 'payos' && item.status === 'pending');
  if (reviewable) cell.append(button('XỬ LÝ', 'outline small', () => reviewDrawer(ctx, body, item)));
  return cell;
}

function reviewDrawer(ctx: PortalContext, body: HTMLElement, item: Deposit) {
  body.querySelector('.drawer')?.remove();
  const payos = item.provider === 'payos';
  const form = h('form', { class: 'resident-form' });
  form.append(field('Kết quả', select('status', [['approved', payos ? 'Cộng số dư' : 'Xác nhận đã nhận tiền'], ['rejected', 'Không cộng số dư']])));
  if (payos) {
    form.append(paragraph(`payOS ghi nhận đã trả ${vnd.format(Number(item.amountPaid || 0))} cho đơn ${vnd.format(Number(item.amount))}. Kiểm tra trên trang quản lý payOS trước khi cộng.`, 'warn-text'),
      field('Số tiền cộng vào ví (VNĐ)', input('creditedAmount', { inputMode: 'numeric', pattern: '[0-9]+', value: item.amountPaid || '' })));
  } else {
    form.append(field('Số tiền thực nhận (VNĐ)', input('receivedAmount', { inputMode: 'numeric', pattern: '[0-9]+' })),
      field('Mã giao dịch trên sao kê', input('transaction', { minLength: 3, maxLength: 100 })));
  }
  form.append(field('Ghi chú đối soát', textarea('reply', { maxLength: 1000, rows: 3 })));
  wireForm(form, 'LƯU KẾT QUẢ', async (values) => {
    await post('api/staff/requests', { ...values, id: item.id, revision: item.revision });
    ctx.refresh();
  });
  const drawer = h('section', { class: 'panel drawer' },
    h('div', { class: 'record-head' }, h('h3', {}, `Đối soát ${item.reference} · ${item.username}`), button('×', 'close', () => drawer.remove())), form);
  body.prepend(drawer);
  drawer.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ---------- Bản tin ----------

async function newsPage(ctx: PortalContext) {
  const news = await loadContent<NewsArticle[]>('news');
  if (!ctx.isCurrent()) return;
  const body = h('div', {});
  const editor = (article?: NewsArticle, index?: number) => {
    const form = h('form', { class: 'resident-form panel drawer' },
      h('div', { class: 'record-head' }, h('h3', {}, article ? 'Sửa bản tin' : 'Bản tin mới'), button('×', 'close', () => form.remove())));
    form.append(
      h('div', { class: 'grid-2 tight' },
        field('Chuyên mục', input('category', { required: true, minLength: 2, maxLength: 60, value: article?.category ?? 'CẬP NHẬT', placeholder: 'SỰ KIỆN / 01' })),
        field('Tiêu đề', input('title', { required: true, minLength: 3, maxLength: 120, value: article?.title ?? '' }))),
      h('div', { class: 'grid-2 tight' },
        field('Ảnh bìa (URL HTTPS)', input('image', { type: 'url', maxLength: 500, value: article?.image ?? '' })),
        field('Mô tả ảnh', input('alt', { maxLength: 160, value: article?.alt ?? '' }))),
      field('Nội dung', textarea('body', { required: true, minLength: 10, maxLength: 6000, rows: 8, value: article?.body ?? '' }), 'Để trống một dòng giữa các đoạn.'),
    );
    wireForm(form, article ? 'LƯU THAY ĐỔI' : 'ĐĂNG BẢN TIN', async (values) => {
      await post('api/admin/news', { ...values, action: 'save', index: index === undefined ? '' : String(index) });
      ctx.refresh();
    });
    body.querySelector('.drawer')?.remove();
    body.prepend(form);
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  body.append(
    h('div', { class: 'actions-row' }, button('+ BẢN TIN MỚI', 'btn', () => editor())),
    paragraph('Bản tin lưu vào backend/data/news.json (bản trước giữ ở news.backup.json). Trang chủ hiện 6 bản mới nhất.', 'muted small'),
    ...(news.length ? news.map((article, index) => h('section', { class: 'panel record news-row' },
      h('div', { class: 'record-head' },
        h('div', {}, h('small', { class: 'label' }, article.category), h('h3', {}, article.title),
          h('small', { class: 'muted' }, article.date ? dateTime(article.date) : 'Bản tin mẫu')),
        h('div', { class: 'actions-row' },
          button('SỬA', 'outline small', () => editor(article, index)),
          button('XÓA', 'outline small danger', async (event) => {
            if (!confirm(`Xóa bản tin “${article.title}”?`)) return;
            const target = event.currentTarget as HTMLButtonElement;
            target.disabled = true;
            try {
              await post('api/admin/news', { action: 'delete', index: String(index), title: article.title });
              ctx.refresh();
            } catch (error) {
              target.disabled = false;
              alert(error instanceof Error ? error.message : 'Không xóa được.');
            }
          }))),
      paragraph(article.body.length > 220 ? `${article.body.slice(0, 220)}…` : article.body, 'muted')))
      : [paragraph('Chưa có bản tin.', 'muted')]));
  ctx.main.replaceChildren(head('05', 'BẢN', 'TIN.'), body);
}

// ---------- Cấu hình ----------

async function settingsPage(ctx: PortalContext) {
  const account = h('section', { class: 'panel' }, h('h3', {}, 'Tài khoản của tôi'),
    paragraph(`${ctx.session.username} · ${roleLabels[ctx.session.role]}`, 'muted'),
    passwordForm(() => { if (ctx.session.passwordless) void ctx.reloadSession().then(ctx.refresh); },
      ctx.session.passwordless ? 'ĐẶT MẬT KHẨU' : 'ĐỔI MẬT KHẨU', ctx.session.passwordless),
    googlePanel(ctx, ctx.session));
  if (!ctx.session.admin) {
    ctx.main.replaceChildren(head('06', 'CẤU', 'HÌNH.'), account);
    return;
  }
  const config = await api<ServerConfig>('api/admin/config');
  if (!ctx.isCurrent()) return;
  const flag = (on: boolean, yes: string, no: string) => chip(on ? yes : no, on ? 'ok' : 'warn');
  const server = h('section', { class: 'panel' }, h('h3', {}, 'Máy chủ'),
    paragraph('Các mục này đặt bằng biến môi trường hoặc backend/bigcity.properties, cần khởi động lại Java sau khi đổi.', 'muted small'),
    h('dl', { class: 'facts' },
      h('dt', {}, 'Địa chỉ web'), h('dd', {}, config.server.origin, ' ', flag(config.server.secureCookies, 'HTTPS', 'Chưa HTTPS')),
      h('dt', {}, 'Quản trị gốc'), h('dd', {}, config.server.superAdmins.join(', ') || '—'),
      h('dt', {}, 'payOS'), h('dd', {}, flag(config.server.paymentsEnabled, 'Đã bật', 'Chưa cấu hình')),
      h('dt', {}, 'API FiveM'), h('dd', {}, flag(config.server.gameApiEnabled, 'Đã bật', 'Tắt')),
      h('dt', {}, 'Reverse proxy'), h('dd', {}, config.server.trustProxy ? 'Tin X-Forwarded-For' : 'Không')));
  const site = config.site;
  const form = h('form', { class: 'resident-form' });
  form.append(
    field('Trạng thái hiển thị', input('status', { required: true, minLength: 2, maxLength: 40, value: site.status ?? '' }), 'Ví dụ: SẮP RA MẮT, ĐANG MỞ CỬA, BẢO TRÌ'),
    h('div', { class: 'grid-2 tight' },
      field('Link launcher', input('launcherUrl', { type: 'url', value: site.launcherUrl ?? '' })),
      field('Link trailer', input('trailerUrl', { type: 'url', value: site.trailerUrl ?? '' }))),
    h('div', { class: 'grid-2 tight' },
      field('Discord', input('discordUrl', { type: 'url', value: site.discordUrl ?? '' })),
      field('TikTok', input('tiktokUrl', { type: 'url', value: site.tiktokUrl ?? '' }))),
    h('div', { class: 'grid-2 tight' },
      field('YouTube', input('youtubeUrl', { type: 'url', value: site.youtubeUrl ?? '' })),
      field('Địa chỉ máy chủ FiveM', input('serverAddress', { maxLength: 120, value: site.serverAddress ?? '', placeholder: '103.186.66.202' }),
        'Dùng cho lệnh connect trong F8, ví dụ 103.186.66.202.')),
    field('Link vào server (cfx.re)', input('joinUrl', { type: 'url', maxLength: 120, value: site.joinUrl ?? '', placeholder: 'https://cfx.re/join/abc123' }),
      'Bấm Copy Server URL trên trang server FiveM. Dùng cho nút VÀO SERVER ở trang chủ và cổng cư dân.'),
    field('Thành viên trên trang chủ', textarea('members', {
      rows: 5, maxLength: 2000, value: (site.members ?? []).map((member) => `${member.name} | ${member.role}`).join('\n'),
    }), 'Mỗi dòng: Tên | Vai trò. Tối đa 12 dòng.'),
  );
  const { status } = wireForm(form, 'LƯU CẤU HÌNH TRANG', async (values) => {
    await post('api/admin/config', values);
    status.textContent = 'Đã lưu. Trang chủ cập nhật ngay.';
  });
  ctx.main.replaceChildren(head('06', 'CẤU', 'HÌNH.'),
    h('div', { class: 'grid-2' }, server, account),
    h('section', { class: 'panel' }, h('h3', {}, 'Trang giới thiệu'),
      paragraph('Lưu vào backend/data/site.json. Liên kết phải là HTTPS; để trống sẽ hiện thông báo “đang cập nhật”.', 'muted small'), form));
}
