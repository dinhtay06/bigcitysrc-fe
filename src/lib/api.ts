// Kết nối API backend Java. Cookie phiên được gửi tự động (cùng origin).

export type Role = 'player' | 'support' | 'admin';

export type Account = {
  username: string; role: Role; admin: boolean; staff: boolean; superAdmin: boolean;
  locked: boolean; lockReason: string; displayName: string; email: string; discord: string; gameId: string;
  createdAt: string; passwordChangedAt: string; mustChangePassword: boolean;
  /** Khu giao diện do backend quyết định theo quyền: 'admin' cho nhân sự, 'portal' cho cư dân. */
  home: 'admin' | 'portal';
  notificationsSeenAt: string;
  /** Email Google đã liên kết, rỗng nếu chưa. */
  googleEmail: string;
  /** Tài khoản tạo bằng Google, chưa đặt mật khẩu riêng. */
  passwordless: boolean;
  /** Đường dẫn ảnh đại diện (api/avatar?u=…&v=…), rỗng nếu chưa có. */
  avatarUrl: string;
};
export type Session = Partial<Account>;
export type Overview = Account & {
  balance: number; applicationStatus: string; characterName: string; openTickets: number; paymentsEnabled: boolean;
};
export type AdminAccount = Account & { balance: number; applicationStatus: string; temporaryPassword?: string };

export type RecordStatus = 'pending' | 'approved' | 'rejected' | 'answered' | 'closed' | 'cancelled' | 'expired'
  | 'payment_review' | 'failed';

type BaseRecord = {
  id: string; username: string; title: string; body: string; status: RecordStatus;
  createdAt: string; updatedAt: string; reviewedAt: string; revision: string; reply: string; reviewer?: string;
};
export type Application = BaseRecord & {
  kind: 'application'; characterAge: string; occupation: string;
  history: { title: string; status: string; reply: string; at: string }[];
};
export type Message = { author: string; role: 'player' | 'staff'; body: string; at: string };
export type Ticket = BaseRecord & { kind: 'support'; category: string; messages: Message[] };
export type Deposit = BaseRecord & {
  kind: 'deposit'; amount: string; reference: string; bank: string; account: string; holder: string;
  provider: string; checkoutUrl: string; amountPaid: string; cancelRequested: string; expiresAt: string;
  creditedAmount: string; error: string; credited: number; transaction?: string;
};
export type AnyRecord = Application | Ticket | Deposit;
export type Wallet = { enabled: boolean; balance: number; min: number; max: number; items: Deposit[] };
export type QueueItem = { id: string; kind: 'application' | 'support'; username: string; title: string; status: RecordStatus; createdAt: string; updatedAt: string };
export type Stats = {
  accounts: number; players: number; staff: number; pendingApplications: number; pendingTickets: number;
  deposits: number; approvedDeposits: number; pendingDeposits: number; paymentReview: number; depositTotal: number;
  paymentsEnabled: boolean; latestApplications: QueueItem[]; latestTickets: QueueItem[];
};
export type ServerConfig = {
  server: { origin: string; superAdmins: string[]; trustProxy: boolean; paymentsEnabled: boolean; gameApiEnabled: boolean; secureCookies: boolean };
  site: SiteSettings;
};
export type SiteSettings = {
  status: string; launcherUrl: string; serverAddress?: string; joinUrl?: string; discordUrl: string; trailerUrl: string; tiktokUrl: string; youtubeUrl: string;
  members: { name: string; role: string }[];
};
export type NewsArticle = { category: string; title: string; image: string; alt: string; body: string; date?: string };
export type Rule = { title: string; body: string };

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, { credentials: 'same-origin', ...options });
  } catch {
    throw new ApiError('Không kết nối được máy chủ BIG CITY. Kiểm tra mạng hoặc thử lại sau.', 0);
  }
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new ApiError('Tính năng này cần máy chủ Java của BIG CITY.', response.status);
  }
  const data = await response.json();
  if (!response.ok) throw new ApiError(data.error ?? 'Không thể kết nối.', response.status);
  return data as T;
}

export function post<T>(path: string, values: Record<string, string>) {
  return api<T>(path, { method: 'POST', body: new URLSearchParams(values) });
}

/** Nội dung công khai: ưu tiên API, nếu chỉ có bản tĩnh thì đọc data/*.json. */
export function loadContent<T>(file: 'site' | 'news' | 'rules') {
  return api<T>(`api/${file}`).catch(() => api<T>(`data/${file}.json`));
}

export function formValues(form: HTMLFormElement): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [name, value] of new FormData(form)) values[name] = String(value);
  return values;
}

export type TicketSummary = {
  id: string; title: string; status: RecordStatus; category: string; createdAt: string; updatedAt: string;
  lastRole: 'player' | 'staff' | ''; lastMessage: string; lastAt: string;
};
export type Notice = {
  type: 'application' | 'support' | 'deposit'; title: string; body: string; at: string;
  route: string; tone: 'ok' | 'warn' | 'bad' | 'info'; unread: boolean;
};
/** GET api/resident/dashboard — dữ liệu trang Tổng quan cư dân. */
export type Dashboard = {
  account: Account;
  application: Application | null;
  wallet: { enabled: boolean; balance: number; count: number; recent: Deposit[] };
  tickets: { open: number; total: number; recent: TicketSummary[] };
  notifications: Notice[];
  news: NewsArticle[];
  site: { status: string; launcherUrl: string; discordUrl: string; serverAddress: string; joinUrl: string };
};
