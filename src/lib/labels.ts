import type { AnyRecord, Deposit, RecordStatus, Role } from './api.js';
import { chip } from './dom.js';

export const roleLabels: Record<Role, string> = { player: 'Cư dân', support: 'Hỗ trợ viên', admin: 'Quản trị viên' };

export const ticketCategories: [string, string][] = [
  ['account', 'Tài khoản'], ['payment', 'Nạp tiền'], ['application', 'Hồ sơ nhập vai'],
  ['report', 'Báo cáo vi phạm'], ['bug', 'Báo lỗi'], ['other', 'Khác'],
];

const applicationStatuses: Partial<Record<RecordStatus, string>> = {
  pending: 'Chờ duyệt', approved: 'Đã duyệt', rejected: 'Cần gửi lại',
};
const ticketStatuses: Partial<Record<RecordStatus, string>> = {
  pending: 'Chờ hỗ trợ', answered: 'Đã phản hồi', closed: 'Đã đóng',
};
const depositStatuses: Partial<Record<RecordStatus, string>> = {
  pending: 'Chờ thanh toán', approved: 'Đã cộng số dư', rejected: 'Không thành công', failed: 'Không thành công',
  cancelled: 'Đã hủy', expired: 'Hết hạn', payment_review: 'Cần đối soát',
};
const manualDepositStatuses: Partial<Record<RecordStatus, string>> = { ...depositStatuses, pending: 'Chờ đối soát' };

const tones: Partial<Record<RecordStatus, string>> = {
  pending: 'warn', approved: 'ok', answered: 'info', rejected: 'bad', failed: 'bad', payment_review: 'bad',
  cancelled: 'muted', expired: 'muted', closed: 'muted',
};

export function statusLabel(record: Pick<AnyRecord, 'kind' | 'status'> & Partial<Pick<Deposit, 'provider'>>) {
  const map = record.kind === 'application' ? applicationStatuses
    : record.kind === 'support' ? ticketStatuses
      : record.provider === 'payos' ? depositStatuses : manualDepositStatuses;
  return map[record.status] ?? record.status;
}

export function statusChip(record: Pick<AnyRecord, 'kind' | 'status'> & Partial<Pick<Deposit, 'provider'>>) {
  return chip(statusLabel(record), tones[record.status] ?? '');
}

export function applicationLabel(status: string) {
  return status ? applicationStatuses[status as RecordStatus] ?? status : 'Chưa gửi';
}

export function categoryLabel(value: string) {
  return ticketCategories.find(([key]) => key === value)?.[1] ?? 'Khác';
}
