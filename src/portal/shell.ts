// Khung giao diện sau đăng nhập, gồm hai khu:
//   #/portal/<trang>  — cổng cư dân (role player)
//   #/admin/<trang>   — khu điều hành (role support, admin)
// Role luôn lấy từ GET api/session do backend trả về; frontend chỉ dùng để chọn khu và menu.
// Backend vẫn kiểm tra quyền ở mọi API quản trị.
import { api, post, type Account, type Session } from '../lib/api.js';
import { button, errorMessage, h, paragraph } from '../lib/dom.js';
import { roleLabels } from '../lib/labels.js';
import { avatar } from '../lib/avatar.js';
import { adminPages } from './admin.js';
import { applicationPage } from './application.js';
import { authPanel, forcedPasswordPanel, googleMessages } from './auth.js';
import type { Area, Page, PortalContext } from './context.js';
import { homePage } from './home.js';
import { profilePage } from './profile.js';
import { supportPage } from './support.js';
import { walletPage } from './wallet.js';

type Entry = { key: string; label: string; page: Page };
const portalPages: Entry[] = [
  { key: '', label: 'TỔNG QUAN', page: homePage },
  { key: 'profile', label: 'CÁ NHÂN', page: profilePage },
  { key: 'application', label: 'HỒ SƠ NHẬP VAI', page: applicationPage },
  { key: 'wallet', label: 'NẠP TIỀN', page: walletPage },
  { key: 'support', label: 'HỖ TRỢ', page: supportPage },
];

const root = document.querySelector<HTMLElement>('#portal')!;
let session: Account | null = null;
let sessionLoaded = false;
let renderToken = 0;
let registerMode = false;

export function isAppRoute() {
  return /^#\/(portal|admin)(\/|\?|$)/.test(location.hash);
}

function parseRoute() {
  const match = location.hash.match(/^#\/(portal|admin)\/?(.*)$/);
  const area: Area = match?.[1] === 'admin' ? 'admin' : 'portal';
  const [pathPart, queryPart = ''] = (match?.[2] ?? '').split('?');
  const [page = '', ...rest] = pathPart.split('/').filter(Boolean);
  return { area, page, sub: rest.join('/'), params: new URLSearchParams(queryPart) };
}

/** Khu mặc định theo role do backend trả về. */
function homeOf(account: Account): Area {
  return account.home === 'admin' || account.staff ? 'admin' : 'portal';
}

function navigate(hash: string, replace = false) {
  if (location.hash === hash) {
    void renderPortal();
  } else if (replace) {
    // Không để lại lịch sử cho bước chuyển hướng, nút Back không quay về trang bị chặn.
    history.replaceState(history.state, '', hash);
    void renderPortal();
  } else {
    location.hash = hash;
  }
}

async function loadSession() {
  const data = await api<Session>('api/session');
  session = data.username ? data as Account : null;
  sessionLoaded = true;
}

function bar(area: Area) {
  const home = h('a', { class: 'logo', href: '#top' }, h('img', { src: 'assets/big-city.png', alt: '' }),
    h('span', {}, h('b', { class: 'glitch', data: { text: 'BIG CITY' } }, 'BIG CITY'), h('small', {}, area === 'admin' && session ? 'ĐIỀU HÀNH' : 'CỔNG CƯ DÂN')));
  const right = h('div', { class: 'portal-user' });
  if (session) {
    right.append(
      h('span', { class: 'user-chip' },
        avatar(session.displayName || session.username, session.username, 'sm', session.avatarUrl ?? ''),
        h('span', {}, h('strong', {}, session.displayName || session.username), h('small', {}, roleLabels[session.role]))),
      button('ĐĂNG XUẤT', 'outline small', async (event) => {
        (event.currentTarget as HTMLButtonElement).disabled = true;
        try {
          await post('api/logout', {});
        } catch {
          // Vẫn xóa phiên phía giao diện.
        }
        session = null;
        sessionLoaded = true;
        registerMode = false;
        navigate('#/portal', true);
      }));
  }
  right.append(h('a', { class: 'outline small', href: '#top' }, 'TRANG CHỦ'));
  return h('header', { class: `portal-bar bar-${area}` }, home, right);
}

/** Thông báo nổi góc màn hình, tự ẩn. */
function toast(text: string, tone: string) {
  document.querySelector('.toast')?.remove();
  const element = h('div', { class: `toast ${tone}` }, text, button('×', 'toast-close', () => element.remove()));
  element.setAttribute('role', 'status');
  document.body.append(element);
  window.setTimeout(() => element.remove(), 7000);
}

/** Lấy rồi xóa ?google=… khỏi đường dẫn để tải lại trang không hiện lại thông báo. */
function takeGoogleNotice(route: ReturnType<typeof parseRoute>) {
  const code = route.params.get('google');
  if (!code) return undefined;
  route.params.delete('google');
  const rest = route.params.toString();
  const path = `#/${route.area}${route.page ? `/${route.page}` : ''}${route.sub ? `/${route.sub}` : ''}${rest ? `?${rest}` : ''}`;
  history.replaceState(history.state, '', `${location.pathname}${path}`);
  return googleMessages[code] ?? googleMessages.failed;
}

export async function renderPortal() {
  const token = ++renderToken;
  const route = parseRoute();
  const googleNotice = takeGoogleNotice(route);
  root.hidden = false;
  document.body.classList.add('portal-open');
  if (!root.firstChild) root.append(bar(route.area), h('div', { class: 'portal-body' }, paragraph('Đang kết nối…', 'muted')));
  try {
    if (!sessionLoaded) await loadSession();
  } catch (error) {
    if (token !== renderToken) return;
    root.replaceChildren(bar(route.area), h('div', { class: 'portal-body center' }, h('div', { class: 'panel auth-panel' },
      h('h2', {}, 'MẤT ', h('em', {}, 'KẾT NỐI.')), paragraph(errorMessage(error)),
      paragraph('Cổng cư dân cần máy chủ Java của BIG CITY đang chạy (xem README).', 'muted'),
      button('THỬ LẠI', 'btn', () => { sessionLoaded = false; void renderPortal(); }))));
    return;
  }
  if (token !== renderToken) return;

  if (!session) {
    // Đăng nhập xong: chuyển thẳng tới khu theo role, bỏ qua đường dẫn đang mở nếu khác khu.
    const onSignIn = (account: Account) => {
      session = account;
      registerMode = false;
      const target = homeOf(account);
      navigate(target === route.area ? location.hash : `#/${target}`, true);
    };
    const toggle = (register: boolean) => { registerMode = register; void renderPortal(); };
    root.replaceChildren(bar(route.area), h('div', { class: 'portal-body center' }, authPanel(registerMode, onSignIn, toggle, googleNotice)));
    return;
  }
  if (googleNotice) toast(googleNotice.text, googleNotice.tone);
  if (session.mustChangePassword) {
    root.replaceChildren(bar(route.area), h('div', { class: 'portal-body center' },
      forcedPasswordPanel(session, () => { sessionLoaded = false; void renderPortal(); })));
    return;
  }

  // Sai khu so với role → chuyển về khu đúng (áp dụng cả khi tải lại trang hoặc gõ đường dẫn).
  const home = homeOf(session);
  if (route.area !== home) {
    navigate(`#/${home}`, true);
    return;
  }

  const entries: Entry[] = home === 'admin'
    ? adminPages.filter((entry) => !entry.adminOnly || session!.admin)
    : portalPages;
  const entry = entries.find((item) => item.key === route.page) ?? entries[0];
  if (entry.key !== route.page && route.page) {
    // Trang không tồn tại hoặc không đủ quyền: về trang tổng quan của khu.
    navigate(`#/${home}`, true);
    return;
  }
  const nav = h('nav', { class: 'portal-nav', ariaLabel: home === 'admin' ? 'Khu điều hành' : 'Cổng cư dân' }, ...entries.map((item) => {
    const link = h('a', { href: `#/${home}${item.key ? `/${item.key}` : ''}`, class: item === entry ? 'active' : '' }, item.label);
    if (item === entry) link.setAttribute('aria-current', 'page');
    return link;
  }));
  const main = h('main', { class: 'portal-main', tabIndex: -1 }, paragraph('Đang tải…', 'muted'));
  root.replaceChildren(bar(home), h('div', { class: `portal-body area-${home}` }, nav, main));
  nav.querySelector('.active')?.scrollIntoView({ block: 'nearest', inline: 'center' });

  const ctx: PortalContext = {
    area: home,
    session,
    main,
    sub: route.sub,
    params: route.params,
    isCurrent: () => token === renderToken && main.isConnected,
    refresh: () => void renderPortal(),
    go: (target) => navigate(`#/${home}${target ? `/${target}` : ''}`),
    reloadSession: async () => { await loadSession(); },
  };
  try {
    await entry.page(ctx);
  } catch (error) {
    if (!ctx.isCurrent()) return;
    const status = (error as { status?: number }).status;
    if (status === 401) {
      // Phiên hết hạn hoặc bị đăng xuất ở thiết bị khác.
      session = null;
      sessionLoaded = false;
      void renderPortal();
      return;
    }
    if (status === 403) {
      // Quyền có thể vừa bị đổi hoặc tài khoản bị khóa: hỏi lại backend.
      const before = `${session.role}|${session.locked}`;
      try {
        await loadSession();
      } catch {
        // Giữ nguyên, hiện lỗi bên dưới.
      }
      if (!ctx.isCurrent()) return;
      if (!session || `${session.role}|${session.locked}` !== before) {
        void renderPortal();
        return;
      }
    }
    main.replaceChildren(h('div', { class: 'panel' }, paragraph(errorMessage(error), 'warn-text'),
      button('THỬ LẠI', 'outline', () => void renderPortal())));
  }
}

export function closePortal() {
  renderToken++;
  root.hidden = true;
  document.body.classList.remove('portal-open');
}
