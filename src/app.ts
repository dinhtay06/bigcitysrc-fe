// Điểm vào: trang giới thiệu + cổng cư dân (#/portal) + khu điều hành (#/admin).
import { initLanding } from './landing.js';
import { closePortal, isAppRoute, renderPortal } from './portal/shell.js';

const site = document.querySelector<HTMLElement>('#site')!;
const entry = document.querySelector<HTMLElement>('#entry-screen')!;

// Quay về từ payOS: ?wallet=<mã đơn> (hoặc ?wallet=1 với link cũ) → mở ví và đối soát đơn đó.
const walletReturn = new URLSearchParams(location.search).get('wallet');
if (walletReturn) {
  const sync = /^payos-\d{13}$/.test(walletReturn) ? `?sync=${walletReturn}` : '';
  history.replaceState({ ...history.state, enteredBigCity: true }, '', `${location.pathname}#/portal/wallet${sync}`);
}

function showSite() {
  site.hidden = false;
}

function route() {
  if (isAppRoute()) {
    entry.hidden = true;
    site.hidden = true;
    history.replaceState({ ...history.state, enteredBigCity: true }, '');
    void renderPortal();
  } else {
    closePortal();
    if (entry.hidden) showSite();
  }
}

initLanding(showSite);
window.addEventListener('hashchange', route);
route();
