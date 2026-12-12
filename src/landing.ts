// Trang giới thiệu: cấu hình liên kết, bản tin, luật, menu và màn hình truy cập.
import { loadContent, type NewsArticle, type Rule, type SiteSettings } from './lib/api.js';
import { openDialog } from './lib/dialog.js';
import { button, h, httpsLink, paragraph } from './lib/dom.js';

const defaults: SiteSettings = {
  status: 'SẮP RA MẮT', launcherUrl: '', discordUrl: '', trailerUrl: '', tiktokUrl: '', youtubeUrl: '', members: [],
};

export function articleBody(article: NewsArticle) {
  return article.body.split(/\n{2,}/).map((part) => paragraph(part));
}

function renderNews(articles: NewsArticle[]) {
  const cards = document.querySelector('#news-list')!;
  cards.replaceChildren(...articles.slice(0, 6).map((article) => {
    const image = h('img', { alt: article.alt, loading: 'lazy' });
    const url = httpsLink(article.image);
    if (url) image.src = url.href;
    const read = button('ĐỌC BẢN TIN ↗', 'read-news', () => openDialog(article.title, ...articleBody(article)));
    return h('article', { class: 'card' }, image,
      h('div', { class: 'meta' }, article.category + (article.date ? ` · ${new Date(article.date).toLocaleDateString('vi-VN')}` : '')),
      h('h3', {}, article.title), read);
  }));
  if (articles.length === 0) cards.append(paragraph('Chưa có bản tin.'));
}

function configureLink(id: string, label: string, value: string, pending: string) {
  const trigger = document.querySelector<HTMLElement>(`#${id}`);
  if (!trigger) return;
  const url = httpsLink(value);
  if (!url) {
    trigger.onclick = () => openDialog(label, paragraph(pending));
    return;
  }
  const link = h('a', { href: url.href, class: trigger.className, target: '_blank', rel: 'noopener' }, `${label} ↗`);
  link.id = id;
  trigger.replaceWith(link);
}

function configureSite(settings: SiteSettings) {
  document.querySelector('#server-status')!.textContent = settings.status;
  const join = document.querySelector<HTMLElement>('#join-server');
  if (join && (httpsLink(settings.joinUrl ?? '') || settings.serverAddress)) {
    // Trang /play của BIG CITY: trạng thái server + nút kết nối.
    join.replaceWith(h('a', { id: 'join-server', class: join.className, href: 'play' }, 'VÀO SERVER ↗'));
  } else if (join) {
    join.onclick = () => openDialog('VÀO SERVER', paragraph('Máy chủ BIG CITY chưa mở cửa. Theo dõi Discord và bản tin để nhận thông báo.'));
  }
  configureLink('launcher', 'TẢI LAUNCHER', settings.launcherUrl, 'Launcher của BIG CITY đang được chuẩn bị.');
  configureLink('discord', 'VÀO DISCORD', settings.discordUrl, 'Link Discord sẽ được cập nhật khi cộng đồng mở cửa.');
  configureLink('discord-hero', 'DISCORD', settings.discordUrl, 'Link Discord sẽ được cập nhật khi cộng đồng mở cửa.');
  configureLink('tiktok', 'TIKTOK', settings.tiktokUrl, 'Kênh TikTok sẽ được cập nhật khi có link chính thức.');
  configureLink('youtube', 'YOUTUBE', settings.youtubeUrl, 'Kênh YouTube sẽ được cập nhật khi có link chính thức.');
  configureLink('trailer', 'XEM TRAILER', settings.trailerUrl, 'BIG CITY là thành phố của những cuộc gặp bất ngờ, những chuyến xe sau nửa đêm và những câu chuyện do chính người chơi tạo nên.');
  const roster = settings.members?.length ? settings.members : [{ name: 'BIG CITY', role: 'Thông tin đội ngũ đang được cập nhật' }];
  document.querySelector('#city-members')!.replaceChildren(...roster.map((member, index) => h('li', {},
    h('span', {}, String(index + 1).padStart(2, '0')),
    h('div', {}, h('strong', {}, member.name), h('small', {}, member.role)))));
}

export async function rulesList() {
  const rules = await loadContent<Rule[]>('rules');
  return h('ol', { class: 'rule-list' }, ...rules.map((rule) => h('li', {}, h('strong', {}, rule.title), paragraph(rule.body))));
}

export async function openRules() {
  const body = paragraph('Đang tải luật nhập vai…');
  openDialog('LUẬT NHẬP VAI', body);
  try {
    body.replaceWith(await rulesList());
  } catch {
    body.textContent = 'Không tải được luật nhập vai. Vui lòng thử lại.';
  }
}

export function initLanding(showSite: () => void) {
  const nav = document.querySelector<HTMLElement>('#nav')!;
  const menu = document.querySelector<HTMLButtonElement>('#menu')!;
  const entry = document.querySelector<HTMLElement>('#entry-screen')!;
  const site = document.querySelector<HTMLElement>('#site')!;
  const goPortal = (tab = '') => { location.hash = `#/portal${tab ? `/${tab}` : ''}`; };

  document.querySelector<HTMLButtonElement>('#resident')!.onclick = () => goPortal();
  document.querySelector<HTMLButtonElement>('#resident-start')!.onclick = () => goPortal('application');
  document.querySelector<HTMLButtonElement>('#wallet-start')!.onclick = () => goPortal('wallet');
  document.querySelector<HTMLButtonElement>('#rules')!.onclick = () => openRules();

  if (!location.hash && !history.state?.enteredBigCity) {
    entry.hidden = false;
    site.hidden = true;
  }
  document.querySelector<HTMLButtonElement>('#enter-site')!.onclick = () => {
    history.replaceState({ ...history.state, enteredBigCity: true }, '');
    entry.hidden = true;
    showSite();
    document.querySelector<HTMLElement>('.hero h1')!.focus({ preventScroll: true });
  };

  const membersToggle = document.querySelector<HTMLButtonElement>('#members-toggle')!;
  const aboutToggle = document.querySelector<HTMLButtonElement>('#about-toggle')!;
  const showCityPanel = (members: boolean) => {
    membersToggle.setAttribute('aria-pressed', String(members));
    aboutToggle.setAttribute('aria-pressed', String(!members));
    document.querySelector<HTMLElement>('#city-members')!.hidden = !members;
    document.querySelector<HTMLElement>('#city-about')!.hidden = members;
  };
  membersToggle.onclick = () => showCityPanel(true);
  aboutToggle.onclick = () => showCityPanel(false);
  menu.onclick = () => menu.setAttribute('aria-expanded', String(nav.classList.toggle('open')));
  nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
    nav.classList.remove('open');
    menu.setAttribute('aria-expanded', 'false');
  }));

  loadContent<SiteSettings>('site').then(configureSite, () => configureSite(defaults));
  loadContent<NewsArticle[]>('news').then(renderNews, () => {
    document.querySelector('#news-list')!.replaceChildren(paragraph('Không tải được bản tin.'));
  });
}
