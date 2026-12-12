import type { Account } from '../lib/api.js';

/** Khu giao diện: cổng cư dân hoặc khu điều hành dành cho nhân sự. */
export type Area = 'portal' | 'admin';

/** Thông tin truyền cho mỗi trang. */
export type PortalContext = {
  area: Area;
  session: Account;
  main: HTMLElement;
  /** Phần đường dẫn sau tên trang. */
  sub: string;
  params: URLSearchParams;
  /** false khi người dùng đã chuyển trang khác trong lúc chờ API. */
  isCurrent: () => boolean;
  refresh: () => void;
  /** Chuyển trang trong cùng khu, ví dụ go('players?q=abc') → #/admin/players?q=abc. */
  go: (route: string) => void;
  reloadSession: () => Promise<void>;
};

export type Page = (ctx: PortalContext) => Promise<void> | void;
