// Trang Tổng quan của cư dân (#/portal): thẻ cư dân, tiến trình gia nhập, ví, thông báo, hỗ trợ, bản tin.
import { api, post, type Application, type Dashboard, type Notice } from '../lib/api.js';
import { avatar } from '../lib/avatar.js';
import { openDialog } from '../lib/dialog.js';
import { append, button, chip, dateTime, h, httpsLink, paragraph, vnd } from '../lib/dom.js';
import { applicationLabel, categoryLabel, statusChip } from '../lib/labels.js';
import { articleBody, openRules } from '../landing.js';
import type { PortalContext } from './context.js';

type Stage = 'none' | 'pending' | 'rejected' | 'approved';

function stageOf(application: Application | null): Stage {
  if (!application) return 'none';
  if (application.status === 'approved') return 'approved';
  if (application.status === 'rejected') return 'rejected';
  return 'pending';
}

const stageChip: Record<Stage, [string, string]> = {
  none: ['Chưa gửi hồ sơ', 'muted'], pending: ['Chờ duyệt', 'warn'], rejected: ['Cần bổ sung', 'bad'], approved: ['Đã duyệt', 'ok'],
};

function dateOnly(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('vi-VN');
}

/** Nút liên kết ngoài. Thiếu URL thì không tạo link chết mà hiện ghi chú. */
function externalLink(label: string, url: string, missing: string, style = 'outline small') {
  const safe = httpsLink(url);
  if (safe) return h('a', { class: style, href: safe.href, target: '_blank', rel: 'noopener' }, `${label} ↗`);
  const placeholder = h('span', { class: `${style} is-disabled`, title: missing }, label);
  placeholder.setAttribute('aria-disabled', 'true');
  return placeholder;
}

function skeleton() {
  const block = (cls: string) => h('div', { class: `panel skeleton ${cls}` });
  return h('div', { class: 'home', ariaBusy: 'true' },
    h('div', { class: 'home-head' }, h('span', { class: 'avatar avatar-md skeleton-dot' }), h('div', { class: 'skeleton-line w40' })),
    h('div', { class: 'home-grid' },
      h('div', { class: 'home-main' }, block('h-card'), block('h-journey')),
      h('aside', { class: 'home-side' }, block('h-side'), block('h-side'), block('h-side'))),
    paragraph('Đang tải dữ liệu cư dân…', 'muted small'));
}

export async function homePage(ctx: PortalContext) {
  ctx.main.replaceChildren(skeleton());
  const data = await api<Dashboard>('api/resident/dashboard');
  if (!ctx.isCurrent()) return;
  const stage = stageOf(data.application);
  ctx.main.replaceChildren(h('div', { class: 'home' },
    header(ctx, data, stage),
    h('div', { class: 'home-grid' },
      h('div', { class: 'home-main' }, residentCard(ctx, data, stage), journey(ctx, data, stage)),
      h('aside', { class: 'home-side' }, walletPanel(ctx, data), noticesPanel(ctx, data), supportPanel(ctx, data))),
    newsPanel(data)));
}

// ---------- Đầu trang ----------

function header(ctx: PortalContext, data: Dashboard, stage: Stage) {
  const account = data.account;
  const character = data.application?.title;
  const [label, tone] = stageChip[stage];
  return h('section', { class: 'home-head' },
    avatar(character || account.displayName, account.username, 'md', account.avatarUrl),
    h('div', { class: 'home-hello' },
      h('span', { class: 'label' }, 'CƯ DÂN BIG CITY'),
      h('h2', { class: 'glitch', data: { text: `Chào, ${account.displayName}` } }, 'Chào, ', h('em', {}, account.displayName)),
      h('div', { class: 'home-meta' },
        h('span', {}, character ? `Nhân vật: ${character}` : 'Chưa có nhân vật'),
        chip(label, tone),
        h('span', { class: 'muted' }, `Tham gia ${dateOnly(account.createdAt)}`))),
    h('div', { class: 'home-shortcuts' },
      externalLink('TẢI LAUNCHER', data.site.launcherUrl, 'Launcher chưa phát hành. Theo dõi Discord hoặc bản tin để nhận thông báo.'),
      externalLink('DISCORD', data.site.discordUrl, 'Ban quản trị chưa công bố link Discord.'),
      stage === 'approved' && (httpsLink(data.site.joinUrl ?? '') || data.site.serverAddress)
        ? h('a', { class: 'btn small', href: 'play', target: '_blank', rel: 'noopener' }, 'VÀO SERVER ↗') : null,
      h('span', { class: 'server-status' }, data.site.status || 'SẮP RA MẮT')));
}

// ---------- Thẻ cư dân ----------

function residentCard(ctx: PortalContext, data: Dashboard, stage: Stage) {
  const account = data.account;
  const app = data.application;
  const fix = (text: string, route: string) => h('span', { class: 'missing' }, text, ' ', button('CẬP NHẬT', 'link-button inline', () => ctx.go(route)));
  const row = (label: string, value: Node | string) => h('div', { class: 'card-field' }, h('dt', {}, label), h('dd', {}, value));
  const [label, tone] = stageChip[stage];
  return h('section', { class: 'panel resident-card' },
    h('div', { class: 'card-top' },
      h('span', { class: 'label' }, 'THẺ CƯ DÂN // BIG CITY'),
      chip(label, tone)),
    h('div', { class: 'card-body' },
      h('div', { class: 'card-photo' }, avatar(app?.title || account.displayName, account.username, 'lg', account.avatarUrl),
        h('code', { class: 'card-id' }, `#${account.username.toUpperCase()}`)),
      h('dl', { class: 'card-fields' },
        row('Tên hiển thị', account.displayName),
        row('Nhân vật', app ? app.title : fix('Chưa có', 'application')),
        row('Tuổi · Nghề', app ? [app.characterAge || '—', app.occupation || '—'].join(' · ') : '—'),
        row('Mã FiveM', account.gameId || fix('Chưa gắn', 'profile')),
        row('Discord', account.discord || fix('Chưa có', 'profile')),
        row('Tham gia', dateOnly(account.createdAt)))),
    badges(ctx, data, stage),
    h('div', { class: 'card-scan', ariaHidden: 'true' }),
    h('div', { class: 'card-strip', ariaHidden: 'true' }, 'BIG CITY RESIDENT ID //', h('span', {}, account.username)));
}

/**
 * Huy hiệu tính từ dữ liệu thật của tài khoản. Huy hiệu chưa mở khóa dẫn tới đúng trang để hoàn thành.
 */
function badges(ctx: PortalContext, data: Dashboard, stage: Stage) {
  const account = data.account;
  const list: { icon: string; name: string; done: boolean; hint: string; route: string }[] = [
    { icon: '◆', name: 'Cư dân mới', done: true, hint: 'Đã tạo tài khoản BIG CITY.', route: '' },
    { icon: '⬢', name: 'Hồ sơ đầy đủ', done: account.displayName !== account.username && Boolean(account.email) && Boolean(account.discord),
      hint: 'Điền tên hiển thị, email và Discord ở mục Cá nhân.', route: 'profile' },
    { icon: '⚡', name: 'Liên kết FiveM', done: Boolean(account.gameId), hint: 'Gắn mã định danh FiveM ở mục Cá nhân.', route: 'profile' },
    { icon: '★', name: 'Công dân', done: stage === 'approved', hint: 'Được ban quản trị duyệt hồ sơ nhập vai.', route: 'application' },
    { icon: '₫', name: 'Nạp lần đầu', done: data.wallet.balance > 0, hint: 'Nạp tiền thành công lần đầu qua payOS.', route: 'wallet' },
  ];
  const unlocked = list.filter((badge) => badge.done).length;
  return h('div', { class: 'badges' },
    h('span', { class: 'badges-label' }, `THÀNH TỰU ${unlocked}/${list.length}`),
    h('div', { class: 'badge-row' }, ...list.map((badge) => {
      const item = h('button', { class: `badge${badge.done ? ' unlocked' : ''}`, type: 'button',
        title: badge.done ? `${badge.name}: ${badge.hint}` : `Chưa mở khóa. ${badge.hint}` },
      h('span', { class: 'badge-icon', ariaHidden: 'true' }, badge.done ? badge.icon : '🔒'), h('span', {}, badge.name));
      item.disabled = badge.done || !badge.route;
      item.onclick = () => ctx.go(badge.route);
      return item;
    })));
}

// ---------- Tiến trình gia nhập ----------

function journey(ctx: PortalContext, data: Dashboard, stage: Stage) {
  const ready = stage === 'approved' && Boolean(data.account.gameId);
  const steps: [string, 'done' | 'current' | 'todo' | 'alert'][] = [
    ['Tạo tài khoản', 'done'],
    ['Gửi hồ sơ nhập vai', stage === 'none' ? 'current' : 'done'],
    ['Ban quản trị duyệt', stage === 'none' ? 'todo' : stage === 'pending' ? 'current' : stage === 'rejected' ? 'alert' : 'done'],
    ['Vào thành phố', stage === 'approved' ? (ready ? 'done' : 'current') : 'todo'],
  ];
  const stepper = h('ol', { class: 'stepper' }, ...steps.map(([label, state], index) =>
    h('li', { class: `step-${state}` }, h('span', { class: 'step-dot' }, state === 'done' ? '✓' : state === 'alert' ? '!' : String(index + 1)), h('span', {}, label))));
  const level = steps.filter(([, state]) => state === 'done').length;
  const percent = Math.round((level / steps.length) * 100);
  const fill = h('div', { class: 'exp-fill' });
  fill.style.setProperty('--pct', `${percent}%`);
  const bar = h('div', { class: `exp${stage === 'rejected' ? ' exp-alert' : ''}${percent === 100 ? ' exp-max' : ''}` },
    h('div', { class: 'exp-head' },
      h('span', { class: 'exp-level' }, `LV ${level}/${steps.length}`),
      h('span', { class: 'exp-title' }, percent === 100 ? 'SẴN SÀNG VÀO THÀNH PHỐ' : 'TIẾN ĐỘ GIA NHẬP'),
      h('span', { class: 'exp-pct digits' }, `${percent}%`)),
    h('div', { class: 'exp-track' }, fill));
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-valuemin', '0');
  bar.setAttribute('aria-valuemax', '100');
  bar.setAttribute('aria-valuenow', String(percent));
  bar.setAttribute('aria-label', 'Tiến độ gia nhập');
  return h('section', { class: 'panel journey' },
    h('div', { class: 'record-head' }, h('h3', {}, 'Tiến trình gia nhập'), h('span', { class: 'muted small' }, applicationLabel(data.application?.status ?? ''))),
    bar, stepper, guidance(ctx, data, stage));
}

function guidance(ctx: PortalContext, data: Dashboard, stage: Stage) {
  const app = data.application;
  const box = h('div', { class: `guide guide-${stage}` });
  const actions = h('div', { class: 'actions-row' });
  const tips = (...items: string[]) => h('ul', { class: 'tips' }, ...items.map((item) => h('li', {}, item)));
  const staffReply = app?.reply ? h('div', { class: 'staff-note' },
    h('span', { class: 'label' }, `PHẢN HỒI BAN QUẢN TRỊ · ${dateTime(app.reviewedAt)}`), paragraph(app.reply, 'prewrap')) : null;

  if (stage === 'none') {
    box.append(h('h4', {}, 'Bước tiếp theo: gửi hồ sơ nhập vai'),
      paragraph('Hồ sơ gồm tên nhân vật và tiểu sử từ 40 ký tự. Ban quản trị đọc hồ sơ trước khi cho phép vào thành phố.'),
      tips('Đọc luật nhập vai trước khi viết.', 'Nêu xuất thân, tính cách và mục tiêu của nhân vật.', 'Tránh tên người nổi tiếng hoặc tên phản cảm.'));
    actions.append(button('GỬI HỒ SƠ ↗', 'btn', () => ctx.go('application')), button('ĐỌC LUẬT', 'outline', () => void openRules()));
  } else if (stage === 'pending') {
    box.append(h('h4', {}, 'Hồ sơ đang chờ duyệt'),
      paragraph(`Gửi lúc ${dateTime(app!.createdAt)}. Bạn sẽ thấy thông báo tại đây khi có kết quả.`),
      tips(data.account.gameId ? 'Mã FiveM đã gắn, sẵn sàng khi được duyệt.' : 'Trong lúc chờ, hãy gắn mã định danh FiveM ở mục Cá nhân.',
        'Tham gia Discord để nhận tin mở cửa và lịch phỏng vấn (nếu có).'));
    actions.append(button('XEM HỒ SƠ ↗', 'btn', () => ctx.go('application')));
    if (!data.account.gameId) actions.append(button('GẮN MÃ FIVEM', 'outline', () => ctx.go('profile')));
  } else if (stage === 'rejected') {
    box.append(h('h4', {}, 'Hồ sơ cần bổ sung'),
      paragraph('Đọc phản hồi bên dưới, chỉnh lại hồ sơ rồi gửi lại. Hồ sơ cũ vẫn được giữ để bạn sửa tiếp.'), staffReply ?? paragraph('Ban quản trị chưa ghi chú chi tiết. Mở ticket nếu cần hỏi thêm.', 'muted'));
    actions.append(button('CHỈNH SỬA & GỬI LẠI ↗', 'btn', () => ctx.go('application')),
      button('HỎI BAN QUẢN TRỊ', 'outline', () => ctx.go('support?category=application&title=H%E1%BB%8Fi%20v%E1%BB%81%20h%E1%BB%93%20s%C6%A1%20nh%E1%BA%ADp%20vai')));
  } else {
    append(box, h('h4', {}, `Chào mừng ${app!.title} đến BIG CITY`), staffReply, gameGuide(ctx, data));
  }
  if (actions.childElementCount) box.append(actions);
  return box;
}

function gameGuide(ctx: PortalContext, data: Dashboard) {
  const address = data.site.serverAddress?.trim() ?? '';
  const join = httpsLink(data.site.joinUrl ?? '');
  const connect = address ? `connect ${address}` : '';
  const copy = button('SAO CHÉP', 'outline small', async (event) => {
    const target = event.currentTarget as HTMLButtonElement;
    try {
      await navigator.clipboard.writeText(connect);
      target.textContent = 'ĐÃ CHÉP';
    } catch {
      target.textContent = 'Chọn và sao chép thủ công';
    }
  });
  const step = (done: boolean, title: string, body: Node | string, action?: Node | null) =>
    h('li', { class: done ? 'done' : '' }, h('strong', {}, title), typeof body === 'string' ? paragraph(body) : body, action ?? null);
  return h('ol', { class: 'game-guide' },
    step(Boolean(httpsLink(data.site.launcherUrl)), 'Cài GTA V và launcher',
      httpsLink(data.site.launcherUrl) ? 'Cần bản GTA V hợp lệ trên PC. Tải launcher BIG CITY và cài theo hướng dẫn.'
        : 'Launcher chưa phát hành. Trong lúc chờ, cài FiveM từ fivem.net và theo dõi Discord.',
      externalLink('TẢI LAUNCHER', data.site.launcherUrl, 'Launcher chưa phát hành.')),
    step(Boolean(data.account.gameId), 'Gắn mã định danh FiveM',
      data.account.gameId ? `Đã gắn ${data.account.gameId}. Máy chủ dùng mã này để nhận diện bạn.`
        : 'Điền mã Discord (discord:<ID người dùng>) hoặc license do ban quản trị cung cấp vào mục Cá nhân.',
      data.account.gameId ? null : button('GẮN MÃ FIVEM ↗', 'btn small', () => ctx.go('profile'))),
    step(false, 'Kết nối máy chủ',
      address || join
        ? h('div', { class: 'connect-box' },
          paragraph(join ? 'Bấm VÀO SERVER để mở FiveM và kết nối. Hoặc mở FiveM, nhấn F8 rồi dán lệnh:' : 'Mở FiveM, nhấn F8 rồi dán lệnh:'),
          address ? h('div', { class: 'connect' }, h('code', {}, connect), copy) : null)
        : paragraph('Ban quản trị chưa công bố địa chỉ máy chủ. Thông báo sẽ có trên Bản tin và Discord.', 'muted'),
      join || address ? h('a', { class: 'btn small', href: 'play', target: '_blank', rel: 'noopener' }, 'VÀO SERVER ↗') : null),
    step(false, 'Tham gia cộng đồng', 'Theo dõi lịch sự kiện, luật mới và hỗ trợ trực tiếp trên Discord.',
      externalLink('DISCORD', data.site.discordUrl, 'Ban quản trị chưa công bố link Discord.')));
}

// ---------- Cột bên ----------

function walletPanel(ctx: PortalContext, data: Dashboard) {
  const wallet = data.wallet;
  const list = wallet.recent.length
    ? h('ul', { class: 'mini-list' }, ...wallet.recent.map((item) => h('li', {},
      h('div', {}, h('strong', {}, vnd.format(Number(item.amount))), h('small', { class: 'block muted' }, `${item.reference} · ${dateTime(item.createdAt)}`)),
      statusChip(item))))
    : paragraph(wallet.enabled ? 'Chưa có giao dịch. Nạp từ 10.000 đ qua payOS.' : 'Chưa có giao dịch.', 'muted small');
  return h('section', { class: 'panel side-panel' },
    h('div', { class: 'record-head' }, h('h3', {}, 'Ví cư dân'), h('span', { class: 'muted small' }, `${wallet.count} giao dịch`)),
    h('strong', { class: 'balance digits' }, vnd.format(wallet.balance)),
    wallet.enabled ? null : paragraph('Nạp tiền tự động chưa mở. Ban quản trị sẽ thông báo khi sẵn sàng.', 'warn-text small'),
    h('div', { class: 'actions-row' },
      wallet.enabled ? button('NẠP TIỀN ↗', 'btn small', () => ctx.go('wallet')) : null,
      button('LỊCH SỬ', 'outline small', () => ctx.go('wallet'))),
    list);
}

function noticesPanel(ctx: PortalContext, data: Dashboard) {
  const unread = data.notifications.filter((item) => item.unread).length;
  const item = (notice: Notice) => {
    const element = h('li', { class: `notice tone-${notice.tone}${notice.unread ? ' unread' : ''}` },
      h('button', { class: 'notice-link', type: 'button' },
        h('strong', {}, notice.title), h('span', {}, notice.body), h('small', { class: 'muted' }, dateTime(notice.at))));
    element.querySelector('button')!.onclick = () => ctx.go(notice.route);
    return element;
  };
  const panel = h('section', { class: 'panel side-panel' },
    h('div', { class: 'record-head' }, h('h3', {}, 'Thông báo'), unread ? chip(`${unread} mới`, 'warn') : null),
    data.notifications.length ? h('ul', { class: 'notice-list' }, ...data.notifications.map(item))
      : paragraph('Chưa có thông báo. Kết quả duyệt hồ sơ, phản hồi ticket và giao dịch sẽ hiện ở đây.', 'muted small'));
  if (unread) {
    panel.append(button('ĐÁNH DẤU ĐÃ XEM', 'link-button', async (event) => {
      const target = event.currentTarget as HTMLButtonElement;
      target.disabled = true;
      try {
        await post('api/resident/notifications/seen', {});
        ctx.refresh();
      } catch {
        target.disabled = false;
        target.textContent = 'KHÔNG LƯU ĐƯỢC, THỬ LẠI';
      }
    }));
  }
  return panel;
}

function supportPanel(ctx: PortalContext, data: Dashboard) {
  const tickets = data.tickets;
  return h('section', { class: 'panel side-panel' },
    h('div', { class: 'record-head' }, h('h3', {}, 'Hỗ trợ'), h('span', { class: 'muted small' }, `${tickets.open} đang mở`)),
    tickets.recent.length ? h('ul', { class: 'mini-list' }, ...tickets.recent.map((ticket) => {
      const row = h('li', { class: 'clickable' },
        h('div', {}, h('strong', {}, ticket.title),
          h('small', { class: 'block muted' }, `${categoryLabel(ticket.category)} · ${ticket.lastRole === 'staff' ? 'BIG CITY đã trả lời' : 'Bạn gửi'} ${dateTime(ticket.lastAt || ticket.updatedAt)}`)),
        statusChip({ kind: 'support', status: ticket.status }));
      row.onclick = () => ctx.go('support');
      return row;
    })) : paragraph('Chưa có ticket. Gặp lỗi tài khoản, nạp tiền hay hồ sơ? Mở ticket để ban quản trị hỗ trợ.', 'muted small'),
    h('div', { class: 'actions-row' }, button('MỞ TICKET ↗', 'outline small', () => ctx.go('support'))));
}

// ---------- Bản tin ----------

function newsPanel(data: Dashboard) {
  const cards = data.news.map((article) => {
    const image = h('div', { class: 'news-thumb' });
    const url = httpsLink(article.image);
    if (url) {
      const img = h('img', { src: url.href, alt: article.alt, loading: 'lazy' });
      img.onerror = () => img.remove(); // Ảnh lỗi: giữ nền thay vì biểu tượng ảnh hỏng.
      image.append(img);
    }
    const open = button('ĐỌC ↗', 'link-button', () => openDialog(article.title, ...articleBody(article)));
    return h('article', { class: 'news-mini' }, image,
      h('div', {}, h('small', { class: 'label' }, article.category), h('h4', {}, article.title),
        paragraph(article.body.length > 110 ? `${article.body.slice(0, 110)}…` : article.body, 'muted small'), open));
  });
  return h('section', { class: 'panel home-news' },
    h('div', { class: 'record-head' }, h('h3', {}, 'Bản tin thành phố'), h('a', { class: 'link-button', href: '#news' }, 'XEM TẤT CẢ ↗')),
    cards.length ? h('div', { class: 'news-row' }, ...cards) : paragraph('Chưa có bản tin. Ban quản trị sẽ đăng thông báo mở cửa tại đây.', 'muted small'));
}
