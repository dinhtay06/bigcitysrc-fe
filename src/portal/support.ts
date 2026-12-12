// Ticket hỗ trợ có lịch sử trao đổi giữa cư dân và ban quản trị.
import { api, post, type Ticket } from '../lib/api.js';
import { button, dateTime, field, h, input, paragraph, select, textarea } from '../lib/dom.js';
import { wireForm } from '../lib/forms.js';
import { categoryLabel, statusChip, ticketCategories } from '../lib/labels.js';
import type { PortalContext } from './context.js';

const path = 'api/resident/support';

export function thread(ticket: Ticket) {
  return h('ol', { class: 'thread' }, ...ticket.messages.map((message) => h('li', { class: `message ${message.role}` },
    h('div', { class: 'message-meta' },
      h('strong', {}, message.role === 'staff' ? `BIG CITY · ${message.author}` : message.author),
      h('small', {}, dateTime(message.at))),
    paragraph(message.body, 'prewrap'))));
}

/** Ô trả lời ticket. staff=true gửi tới API quản trị kèm revision để tránh ghi đè. */
export function replyForm(ticket: Ticket, staff: boolean, done: () => void) {
  const form = h('form', { class: 'resident-form reply-form' });
  const message = textarea('message', { maxLength: 1500, rows: 3, placeholder: staff ? 'Phản hồi cho cư dân…' : 'Bổ sung thông tin…' });
  form.append(field(staff ? 'Phản hồi' : 'Tin nhắn mới', message));
  const target = staff ? 'api/staff/requests' : `${path}/reply`;
  const extra: Record<string, string> = staff ? { id: ticket.id, revision: ticket.revision } : { id: ticket.id };
  wireForm(form, staff ? 'GỬI PHẢN HỒI' : 'GỬI TIN NHẮN', async (values) => {
    await post(target, { ...values, ...extra, action: 'reply' });
    done();
  }, { validate: (values) => values.message.trim().length < 2 ? 'Hãy nhập nội dung tin nhắn.' : null });
  const close = button('ĐÓNG TICKET', 'outline', async () => {
    if (!confirm('Đóng ticket này? Bạn có thể mở ticket mới nếu cần hỗ trợ thêm.')) return;
    close.disabled = true;
    try {
      await post(target, { ...extra, action: 'close', message: message.value });
      done();
    } catch (error) {
      close.disabled = false;
      alert(error instanceof Error ? error.message : 'Không đóng được ticket.');
    }
  });
  form.append(close);
  return form;
}

export function ticketCard(ticket: Ticket, staff: boolean, done: () => void, open = false) {
  const details = h('details', { class: 'panel record ticket', open },
    h('summary', { class: 'record-head' },
      h('div', {}, h('h3', {}, ticket.title),
        h('small', { class: 'muted' }, `${categoryLabel(ticket.category)} · ${staff ? `${ticket.username} · ` : ''}cập nhật ${dateTime(ticket.updatedAt || ticket.createdAt)}`)),
      statusChip(ticket)),
    thread(ticket));
  if (ticket.status !== 'closed') details.append(replyForm(ticket, staff, done));
  return details;
}

export async function supportPage(ctx: PortalContext) {
  const tickets = await api<Ticket[]>(path);
  if (!ctx.isCurrent()) return;
  const open = tickets.filter((ticket) => ticket.status !== 'closed');
  const form = h('form', { class: 'resident-form panel' }, h('h3', {}, 'Mở ticket mới'));
  form.append(
    h('div', { class: 'grid-2 tight' },
      field('Chủ đề', select('category', ticketCategories, ctx.params.get('category') ?? 'other')),
      field('Tiêu đề', input('title', { required: true, minLength: 3, maxLength: 80, value: ctx.params.get('title') ?? '' }))),
    field('Mô tả chi tiết', textarea('body', { required: true, minLength: 10, maxLength: 1500, rows: 5 }),
      'Ghi rõ thời gian, mã đơn payOS hoặc tên nhân vật liên quan để được hỗ trợ nhanh hơn.'),
  );
  wireForm(form, 'GỬI TICKET', async (values) => {
    await post(path, values);
    ctx.go('support');
    ctx.refresh();
  });
  ctx.main.replaceChildren(
    h('div', { class: 'page-head' }, h('div', { class: 'label' }, '04 / HỖ TRỢ'), h('h2', {}, 'TRUNG TÂM ', h('em', {}, 'HỖ TRỢ.')),
      paragraph('Mỗi tài khoản mở tối đa 3 ticket cùng lúc. Ticket tự chuyển về “Chờ hỗ trợ” khi bạn gửi thêm tin nhắn.', 'muted')),
    open.length < 3 ? form : paragraph('Bạn đang có 3 ticket chưa đóng. Đóng bớt để mở ticket mới.', 'panel'),
    h('h3', { class: 'section-title' }, `Ticket của bạn (${tickets.length})`),
    ...(tickets.length ? tickets.map((ticket, index) => ticketCard(ticket, false, ctx.refresh, index === 0 && ticket.status !== 'closed'))
      : [paragraph('Chưa có ticket nào.', 'muted')]),
  );
}
