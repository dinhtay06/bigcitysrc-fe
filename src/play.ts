// Trang /play: trạng thái server FiveM và nút kết nối.
import { api, loadContent, type SiteSettings } from './lib/api.js';
import { h, httpsLink } from './lib/dom.js';

type ServerState = {
  state: 'online' | 'offline' | 'unknown'; players?: number; maxPlayers?: number;
  serverAddress: string; joinUrl: string; checkedAt: string;
};

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Địa chỉ dùng để kết nối: ưu tiên cfx.re/join (không đổi khi đổi IP), sau đó IP. */
function target(site: Partial<SiteSettings>) {
  const join = httpsLink(site.joinUrl ?? '');
  if (join?.hostname === 'cfx.re') return `cfx.re${join.pathname.replace(/\/$/, '')}`;
  return (site.serverAddress ?? '').trim();
}

function renderStatus(status: ServerState | null) {
  const pill = $('status-pill');
  const text = $('status-text');
  const state = status?.state ?? 'unknown';
  pill.className = `status-pill ${state}`;
  text.textContent = state === 'online' ? 'ĐANG MỞ CỬA' : state === 'offline' ? 'BẢO TRÌ / NGOẠI TUYẾN' : 'CHƯA RÕ TRẠNG THÁI';
  const players = status?.players;
  const max = status?.maxPlayers;
  $('status-players').textContent = state === 'online' && players !== undefined ? String(players) : '–';
  $('status-max').textContent = state === 'online' && max ? String(max) : '–';
  const percent = state === 'online' && max ? Math.min(100, Math.round(((players ?? 0) / max) * 100)) : 0;
  $('status-bar').style.setProperty('--pct', `${Math.max(percent, state === 'online' ? 2 : 0)}%`);
}

async function refreshStatus() {
  try {
    renderStatus(await api<ServerState>('api/server/status'));
  } catch {
    renderStatus(null);
  }
}

async function init() {
  let site: Partial<SiteSettings> = {};
  try {
    site = await loadContent<SiteSettings>('site');
  } catch {
    // Vẫn hiện trang, các nút báo chưa có địa chỉ.
  }
  const address = target(site);
  const connect = $<HTMLAnchorElement>('play-connect');
  const copy = $<HTMLButtonElement>('play-copy');
  const hint = $('play-hint');
  const command = $('play-command');

  if (address) {
    connect.href = `fivem://connect/${address}`;
    command.textContent = `connect ${address}`;
    connect.addEventListener('click', () => {
      // Không kiểm tra được FiveM đã mở hay chưa: sau vài giây gợi ý cách khác.
      window.setTimeout(() => {
        hint.replaceChildren('Không thấy FiveM mở? Tải FiveM tại ',
          h('a', { href: 'https://fivem.net/', target: '_blank', rel: 'noopener' }, 'fivem.net'),
          ', hoặc mở FiveM, nhấn F8 rồi dán lệnh bên dưới.');
      }, 2500);
    });
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(`connect ${address}`);
        copy.textContent = 'ĐÃ SAO CHÉP ✓';
      } catch {
        copy.textContent = 'CHỌN LỆNH BÊN DƯỚI ĐỂ CHÉP';
      }
      window.setTimeout(() => { copy.textContent = 'SAO CHÉP LỆNH F8'; }, 2500);
    };
  } else {
    connect.removeAttribute('href');
    connect.classList.add('is-disabled');
    copy.disabled = true;
    command.textContent = 'Ban quản trị chưa công bố địa chỉ máy chủ.';
    hint.textContent = 'Theo dõi Discord và bản tin để nhận thông báo mở cửa.';
  }

  const discord = $<HTMLAnchorElement>('step-discord');
  const discordUrl = httpsLink(site.discordUrl ?? '');
  if (discordUrl) discord.href = discordUrl.href;
  else discord.replaceWith(h('span', { class: 'muted' }, 'Discord sắp có'));

  const cfx = httpsLink(site.joinUrl ?? '');
  if (cfx) $('play-cfx').replaceChildren(h('a', { href: cfx.href, target: '_blank', rel: 'noopener' }, `${cfx.host}${cfx.pathname} ↗`));

  await refreshStatus();
  window.setInterval(() => { if (!document.hidden) void refreshStatus(); }, 30_000);
}

void init();
