// Nạp tiền qua payOS và lịch sử giao dịch.
import { api, post, type Deposit, type Wallet } from '../lib/api.js';
import { button, dateTime, field, h, httpsLink, input, paragraph, vnd } from '../lib/dom.js';
import { wireForm } from '../lib/forms.js';
import { statusChip } from '../lib/labels.js';
import type { PortalContext } from './context.js';

const path = 'api/resident/deposits';

export function depositRow(item: Deposit, staff: boolean, actions?: HTMLElement) {
  const amount = Number(item.amount);
  const paid = Number(item.amountPaid || 0);
  return h('tr', {},
    h('td', {}, h('code', {}, item.reference || item.id), h('small', { class: 'muted block' }, item.provider === 'payos' ? 'payOS' : 'Chuyển khoản')),
    staff ? h('td', {}, item.username) : null,
    h('td', { class: 'num' }, vnd.format(amount),
      paid > 0 && paid !== amount ? h('small', { class: 'block warn-text' }, `Đã trả ${vnd.format(paid)}`) : null,
      item.credited > 0 && item.credited !== amount ? h('small', { class: 'block ok-text' }, `Cộng ${vnd.format(item.credited)}`) : null),
    h('td', {}, statusChip(item), item.error ? h('small', { class: 'block muted' }, item.error) : null),
    h('td', {}, dateTime(item.createdAt), item.reviewedAt ? h('small', { class: 'block muted' }, `Xong: ${dateTime(item.reviewedAt)}`) : null),
    h('td', {}, actions ?? (item.reply ? h('small', {}, item.reply) : '')));
}

function pendingCard(item: Deposit, ctx: PortalContext) {
  const card = h('section', { class: 'panel record pending-payment' },
    h('div', { class: 'record-head' }, h('h3', {}, `Đơn ${item.reference}`), statusChip(item)),
    h('dl', { class: 'facts' },
      h('dt', {}, 'Số tiền'), h('dd', {}, vnd.format(Number(item.amount))),
      h('dt', {}, 'Tạo lúc'), h('dd', {}, dateTime(item.createdAt)),
      item.expiresAt ? h('dt', {}, 'Hết hạn') : null, item.expiresAt ? h('dd', {}, dateTime(Number(item.expiresAt))) : null));
  if (item.provider !== 'payos') {
    card.append(paragraph(`Chuyển khoản thủ công tới ${item.bank} · ${item.account} · ${item.holder} với nội dung ${item.reference}. Ban quản trị sẽ đối soát.`));
    return card;
  }
  if (item.error) card.append(paragraph(item.error, 'warn-text'));
  if (item.cancelRequested === 'true') {
    card.append(paragraph('Đang chờ payOS xác nhận hủy. Trạng thái sẽ tự cập nhật.'));
    return card;
  }
  const checkout = httpsLink(item.checkoutUrl);
  const actions = h('div', { class: 'actions-row' });
  if (checkout?.hostname === 'pay.payos.vn') {
    actions.append(h('a', { class: 'btn', href: checkout.href }, 'THANH TOÁN TRÊN PAYOS ↗'));
  } else {
    card.append(paragraph('Đang tạo link thanh toán payOS… Trang sẽ tự cập nhật.'));
  }
  if (Number(item.amountPaid || 0) === 0) {
    actions.append(button('HỦY YÊU CẦU', 'outline', async (event) => {
      const target = event.currentTarget as HTMLButtonElement;
      target.disabled = true;
      try {
        await post(`${path}/cancel`, { id: item.id });
        ctx.refresh();
      } catch (error) {
        target.disabled = false;
        alert(error instanceof Error ? error.message : 'Không hủy được yêu cầu.');
      }
    }));
  }
  card.append(actions, paragraph('Chỉ thanh toán qua trang pay.payos.vn. Số dư cộng tự động khi payOS xác nhận đủ tiền.', 'muted small'));
  return card;
}

export async function walletPage(ctx: PortalContext) {
  const sync = ctx.params.get('sync') ?? '';
  const wallet = await api<Wallet>(`${path}${/^payos-\d{13}$/.test(sync) ? `?sync=${sync}` : ''}`);
  if (!ctx.isCurrent()) return;
  const pending = wallet.items.filter((item) => item.status === 'pending');
  const parts: Node[] = [
    h('div', { class: 'page-head' }, h('div', { class: 'label' }, '03 / VÍ'), h('h2', {}, 'NẠP TIỀN ', h('em', {}, '& SỐ DƯ.'))),
    h('div', { class: 'stats' },
      h('div', { class: 'stat panel big' }, h('span', { class: 'label' }, 'SỐ DƯ WEB'), h('strong', {}, vnd.format(wallet.balance))),
      h('div', { class: 'stat panel' }, h('span', { class: 'label' }, 'GIAO DỊCH'), h('strong', {}, String(wallet.items.length)))),
  ];
  if (!wallet.enabled) parts.push(paragraph('BIG CITY chưa mở nạp tiền tự động qua payOS. Vui lòng quay lại sau.', 'panel'));
  for (const item of pending) parts.push(pendingCard(item, ctx));
  if (wallet.enabled && !pending.length) {
    const form = h('form', { class: 'resident-form panel' }, h('h3', {}, 'Tạo yêu cầu nạp'));
    const amount = input('amount', {
      type: 'number', inputMode: 'numeric', min: String(wallet.min), max: String(wallet.max), step: '1000', required: true,
    });
    const presets = h('div', { class: 'presets' }, ...[50_000, 100_000, 200_000, 500_000].map((value) =>
      button(vnd.format(value), 'chip-button', () => { amount.value = String(value); })));
    form.append(field(`Số tiền (${vnd.format(wallet.min)} – ${vnd.format(wallet.max)})`, amount), presets);
    wireForm(form, 'TẠO LINK THANH TOÁN', async (values) => {
      await post(path, values);
      ctx.refresh();
    });
    parts.push(form);
  }
  parts.push(h('h3', { class: 'section-title' }, 'Lịch sử giao dịch'));
  parts.push(wallet.items.length
    ? h('div', { class: 'table-wrap' }, h('table', { class: 'data' },
      h('thead', {}, h('tr', {}, ...['Mã đơn', 'Số tiền', 'Trạng thái', 'Thời gian', 'Ghi chú'].map((label) => h('th', {}, label)))),
      h('tbody', {}, ...wallet.items.map((item) => depositRow(item, false)))))
    : paragraph('Chưa có giao dịch nạp tiền.', 'muted'));
  if (wallet.items.some((item) => item.status === 'payment_review')) {
    parts.push(paragraph('Có giao dịch cần đối soát. Ban quản trị sẽ kiểm tra; bạn có thể mở ticket chủ đề “Nạp tiền” kèm mã đơn.', 'panel warn-text'));
  }
  ctx.main.replaceChildren(...parts);

  // Tự cập nhật khi đang có đơn chờ thanh toán.
  if (wallet.enabled && pending.length) {
    const snapshot = JSON.stringify(wallet);
    const poll = async () => {
      if (!ctx.isCurrent()) return;
      try {
        const latest = await api<Wallet>(path);
        if (!ctx.isCurrent()) return;
        if (JSON.stringify(latest) !== snapshot) {
          ctx.refresh();
          return;
        }
      } catch {
        // Giữ màn hình hiện tại trong lúc mất kết nối.
      }
      window.setTimeout(poll, 5000);
    };
    window.setTimeout(poll, 5000);
  }
}
