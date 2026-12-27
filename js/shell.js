// Shared by the student portal and admin panel: side menu and page switching.
// Each page is an address like #applications, so Back and Refresh work.
$$('[data-icon]').forEach((el) => { el.innerHTML = icon(el.dataset.icon); });

const content = $('#content');
const side = $('#side');
const sideToggle = $('#sideToggle');

function setSide(open) {
  side.classList.toggle('open', open);
  sideToggle.setAttribute('aria-expanded', open);
  sideToggle.innerHTML = icon(open ? 'close' : 'menu');
}
setSide(false);
sideToggle.addEventListener('click', () => setSide(!side.classList.contains('open')));

let shown = 0;
function startViews(views, first) {
  async function show() {
    const name = views[location.hash.slice(1)] ? location.hash.slice(1) : first;
    const mine = ++shown;
    $$('[data-view]').forEach((a) => {
      if (a.dataset.view === name) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    setSide(false);
    content.innerHTML = html`<p class="loading">Loading…</p>`;
    window.scrollTo(0, 0);
    // A slow page must not draw over one opened after it.
    const current = () => mine === shown;
    try {
      await views[name](current);
    } catch (err) {
      if (!current()) return;
      if (err.status === 401) { location.href = signInPage; return; }
      content.innerHTML = html`<div class="empty"><h2>This page could not be loaded</h2><p>${err.message}</p><button class="btn btn-main" id="retry">Try again</button></div>`;
      $('#retry').addEventListener('click', show);
    }
  }
  window.addEventListener('hashchange', show);
  return show;
}
