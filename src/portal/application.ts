// Hồ sơ nhập vai: xem trạng thái, lịch sử duyệt và gửi/gửi lại.
import { api, loadContent, post, type Application, type Rule } from '../lib/api.js';
import { dateTime, field, h, input, paragraph, textarea } from '../lib/dom.js';
import { wireForm } from '../lib/forms.js';
import { statusChip } from '../lib/labels.js';
import type { PortalContext } from './context.js';

const path = 'api/resident/application';

export function applicationDetails(record: Application) {
  return h('div', { class: 'record-body' },
    h('dl', { class: 'facts' },
      h('dt', {}, 'Nhân vật'), h('dd', {}, record.title),
      record.characterAge ? h('dt', {}, 'Tuổi') : null, record.characterAge ? h('dd', {}, record.characterAge) : null,
      record.occupation ? h('dt', {}, 'Dự định') : null, record.occupation ? h('dd', {}, record.occupation) : null,
      h('dt', {}, 'Gửi lúc'), h('dd', {}, dateTime(record.createdAt))),
    paragraph(record.body, 'prewrap'));
}

export async function applicationPage(ctx: PortalContext) {
  const records = await api<Application[]>(path);
  if (!ctx.isCurrent()) return;
  const record = records[0];
  const head = h('div', { class: 'page-head' },
    h('div', { class: 'label' }, '02 / NHẬP VAI'), h('h2', {}, 'HỒ SƠ ', h('em', {}, 'NHẬP VAI.')),
    paragraph('Ban quản trị đọc tiểu sử và mục tiêu nhân vật trước khi cấp quyền vào thành phố.', 'muted'));
  const parts: Node[] = [head];
  if (record) {
    const card = h('section', { class: 'panel record' },
      h('div', { class: 'record-head' }, h('h3', {}, record.title), statusChip(record)),
      applicationDetails(record));
    if (record.reply) card.append(h('div', { class: 'staff-note' }, h('span', { class: 'label' }, 'PHẢN HỒI BAN QUẢN TRỊ'), paragraph(record.reply, 'prewrap')));
    if (record.status === 'approved') card.append(paragraph('Hồ sơ đã được duyệt. Gắn mã định danh FiveM trong Trang cá nhân để máy chủ nhận diện bạn.', 'ok-text'));
    parts.push(card);
    if (record.history?.length) {
      parts.push(h('section', { class: 'panel' }, h('h3', {}, 'Lịch sử duyệt'),
        h('ol', { class: 'timeline' }, ...record.history.map((item) => h('li', {},
          h('strong', {}, `${item.title} · ${item.status === 'rejected' ? 'Cần gửi lại' : item.status}`),
          h('small', {}, dateTime(item.at)), item.reply ? paragraph(item.reply, 'prewrap') : null)))));
    }
  }
  if (!record || record.status === 'rejected') parts.push(await applicationForm(ctx, record));
  ctx.main.replaceChildren(...parts);
}

async function applicationForm(ctx: PortalContext, previous?: Application) {
  const form = h('form', { class: 'resident-form panel' }, h('h3', {}, previous ? 'Gửi lại hồ sơ' : 'Gửi hồ sơ mới'));
  const body = textarea('body', { required: true, minLength: 40, maxLength: 1500, rows: 8, value: previous?.body ?? '' });
  const counter = h('small', { class: 'field-hint' }, '');
  const count = () => { counter.textContent = `${body.value.trim().length}/1.500 ký tự (tối thiểu 40)`; };
  body.oninput = count;
  count();
  form.append(
    field('Tên nhân vật', input('title', { required: true, minLength: 3, maxLength: 80, value: previous?.title ?? '' })),
    h('div', { class: 'grid-2 tight' },
      field('Tuổi nhân vật', input('characterAge', { type: 'number', min: '16', max: '90', value: previous?.characterAge ?? '' })),
      field('Nghề nghiệp / con đường dự định', input('occupation', { maxLength: 80, value: previous?.occupation ?? '' }))),
    field('Tiểu sử và mục tiêu nhân vật', body), counter,
  );
  const rules = h('details', { class: 'rules' }, h('summary', {}, 'Đọc luật nhập vai'));
  const agree = input('rules', { type: 'checkbox', value: 'yes', required: true, disabled: true });
  try {
    const items = await loadContent<Rule[]>('rules');
    rules.append(h('ol', { class: 'rule-list' }, ...items.map((rule) => h('li', {}, h('strong', {}, rule.title), paragraph(rule.body)))));
    agree.disabled = false;
  } catch {
    rules.append(paragraph('Không tải được luật. Hãy tải lại trang.'));
  }
  form.append(rules, h('label', { class: 'rules-check' }, agree, 'Tôi đã đọc và đồng ý với luật nhập vai.'));
  wireForm(form, previous ? 'GỬI LẠI HỒ SƠ' : 'GỬI HỒ SƠ', async (values) => {
    await post(path, values);
    ctx.refresh();
  });
  return form;
}
