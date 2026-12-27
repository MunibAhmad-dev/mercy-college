// Public website: gate, menu, posts, photo viewer.

$('#year').textContent = new Date().getFullYear();
$$('[data-icon]').forEach((el) => { el.innerHTML = icon(el.dataset.icon); });
$$('[data-when]').forEach((el) => { el.hidden = (el.dataset.when === 'open') !== SITE.admissionsOpen; });

const socials = Object.entries(SITE.social).filter(([, url]) => url);
if (socials.length) {
  const names = { facebook: 'Facebook', instagram: 'Instagram', youtube: 'YouTube', tiktok: 'TikTok' };
  $('#socialLinks').innerHTML = html`${socials.map(([k, url]) => html`<a href="${url}" target="_blank" rel="noopener">${names[k] || k}</a>`)}`;
  $('#socialLinks').hidden = false;
}

// ─── Menu ────────────────────────────────────────────────────────────────────
const navToggle = $('.nav-toggle');
const siteNav = $('#siteNav');
function setNav(open) {
  siteNav.classList.toggle('open', open);
  navToggle.setAttribute('aria-expanded', open);
  navToggle.innerHTML = icon(open ? 'close' : 'menu');
}
setNav(false);
navToggle.addEventListener('click', () => setNav(!siteNav.classList.contains('open')));
siteNav.addEventListener('click', (e) => { if (e.target.closest('a')) setNav(false); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && siteNav.classList.contains('open')) { setNav(false); navToggle.focus(); }
});

// ─── Gate ────────────────────────────────────────────────────────────────────
// The doors open once the first photo is ready. Choosing a room closes them,
// changes the photo behind, and opens them again.
const gate = $('#gate');
if (gate) {
  const image = $('#gateImage');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, calm ? 0 : ms));
  const open = () => { gate.dataset.state = 'open'; };

  Promise.race([image.decode().catch(() => {}), wait(2500)]).then(() => wait(450)).then(open);

  let turn = 0;
  $$('.look button').forEach((btn) => btn.addEventListener('click', async () => {
    if (btn.getAttribute('aria-pressed') === 'true') return;
    const mine = ++turn;
    $$('.look button').forEach((b) => b.setAttribute('aria-pressed', b === btn));
    gate.dataset.state = 'closing';
    const next = new Image();
    next.src = btn.dataset.src;
    await Promise.all([next.decode().catch(() => {}), wait(520)]);
    if (mine !== turn) return; // another room was chosen meanwhile
    image.src = btn.dataset.src;
    image.alt = btn.dataset.alt;
    image.style.objectPosition = btn.dataset.pos;
    await wait(80);
    open();
  }));
}

// ─── Posts ───────────────────────────────────────────────────────────────────
const postMeta = (p) => html`<p class="post-meta">${postSummary(p)}</p>`;
const firstLine = (p) => (p.body || '').split('\n')[0];
const postCard = (p) => html`
  <article class="post">
    ${p.image && html`<img src="${assetUrl(p.image)}" alt="" loading="lazy">`}
    <div>
      ${postMeta(p)}
      <h3><a href="news.html?post=${p.id}">${p.title}</a></h3>
      <p>${firstLine(p)}</p>
    </div>
  </article>`;

// Upcoming events, soonest first, as a dated list.
const upcoming = (posts) => posts.filter(isUpcoming).sort((a, b) => `${a.date}${a.time || ''}`.localeCompare(`${b.date}${b.time || ''}`));
const eventRow = (p) => {
  const day = new Date(`${p.date.slice(0, 10)}T00:00:00`);
  return html`
    <li class="event">
      <time class="event-date" datetime="${p.date.slice(0, 10)}"><strong>${day.getDate()}</strong>${day.toLocaleDateString('en-GB', { month: 'long' })}</time>
      <div><h3><a href="news.html?post=${p.id}">${p.title}</a></h3><p>${[day.toLocaleDateString('en-GB', { weekday: 'long' }), fmtTime(p.time), p.place].filter(Boolean).join(', ')}</p></div>
    </li>`;
};
const eventList = (events) => events.length ? html`<section class="events" aria-label="Coming up"><h2>Coming up</h2><ol>${events.map(eventRow)}</ol></section>` : '';

function calendarLink(p) {
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = (d, withTime) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${withTime ? `T${pad(d.getHours())}${pad(d.getMinutes())}00` : ''}`;
  const start = new Date(`${p.date.slice(0, 10)}T${p.time || '00:00'}:00`);
  const end = new Date(start);
  if (p.time) end.setHours(end.getHours() + 1); else end.setDate(end.getDate() + 1);
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: 'TEMPLATE', text: `${p.title}, ${SITE.name}`, dates: `${stamp(start, p.time)}/${stamp(end, p.time)}`,
    ctz: 'Asia/Karachi', location: [p.place, SITE.place].filter(Boolean).join(', '),
  })}`;
}

const homePosts = $('#homePosts');
if (homePosts) {
  Store.posts()
    .then((posts) => {
      $('#homeEvents').innerHTML = eventList(upcoming(posts).slice(0, 3));
      if (posts.length) homePosts.innerHTML = posts.filter((p) => !isUpcoming(p)).slice(0, 3).map(postCard).join('');
      else $('#news').hidden = true;
    })
    .catch(() => { $('#news').hidden = true; });
}

const newsPage = $('#newsPage');
if (newsPage) {
  const wanted = new URLSearchParams(location.search).get('post');
  Store.posts().then((posts) => {
    const post = wanted && posts.find((p) => String(p.id) === wanted);
    if (post) {
      document.title = `${post.title} | ${SITE.name}`;
      const share = `https://wa.me/?text=${encodeURIComponent(`${post.title}\n${location.href}`)}`;
      newsPage.innerHTML = html`
        <article class="article">
          <a href="news.html">All posts</a>
          <h1>${post.title}</h1>
          ${postMeta(post)}
          ${post.image && html`<img src="${assetUrl(post.image)}" alt="">`}
          ${(post.body || '').split(/\n+/).filter(Boolean).map((p) => html`<p>${p}</p>`)}
          <p class="article-actions">${isUpcoming(post) && html`<a class="btn btn-main" href="${calendarLink(post)}" target="_blank" rel="noopener">Add to Google Calendar</a>`}<a class="btn btn-quiet" href="${share}" target="_blank" rel="noopener">Share on WhatsApp</a></p>
        </article>`;
      return;
    }
    newsPage.innerHTML = html`
      <h1>News and events</h1>
      ${wanted && html`<p class="section-lead">That post is no longer here. These are the current ones.</p>`}
      ${eventList(upcoming(posts))}
      ${posts.length ? html`<div class="filter-row" role="group" aria-label="Show"></div><div class="news-grid news-all"></div>` : html`<p class="section-lead">There are no posts yet. Check back soon.</p>`}`;
    if (!posts.length) return;
    // Upcoming events are already listed above, so the grid holds everything else.
    const rest = posts.filter((p) => !isUpcoming(p));
    const types = ['All', ...new Set(rest.map((p) => p.category))];
    const draw = (type) => {
      $('.filter-row').innerHTML = types.length > 2 ? types.map((t) => html`<button type="button" aria-pressed="${t === type}" data-type="${t}">${t}</button>`).join('') : '';
      $('.news-all').innerHTML = rest.filter((p) => type === 'All' || p.category === type).map(postCard).join('');
    };
    draw('All');
    $('.filter-row').addEventListener('click', (e) => {
      const { type } = e.target.dataset;
      if (!type) return;
      draw(type);
      $(`.filter-row [data-type="${CSS.escape(type)}"]`).focus();
    });
  }).catch((err) => {
    newsPage.innerHTML = html`<h1>News and events</h1><p class="section-lead">The posts could not be loaded. ${err.message}</p>`;
  });
}

// ─── Photo viewer ────────────────────────────────────────────────────────────
const lightbox = $('#lightbox');
if (lightbox) {
  const rooms = $$('.room');
  let at = 0;
  const show = (i) => {
    at = (i + rooms.length) % rooms.length;
    const img = $('img', rooms[at]);
    $('#lightboxImage').src = rooms[at].dataset.full;
    $('#lightboxImage').alt = img.alt;
    $('#lightboxCaption').textContent = $('strong', rooms[at]).textContent;
  };
  const buttons = { close: 'close', prev: 'left', next: 'right' };
  Object.entries(buttons).forEach(([act, name]) => { $(`[data-act="${act}"]`, lightbox).innerHTML = icon(name); });
  rooms.forEach((room, i) => room.addEventListener('click', () => { show(i); lightbox.showModal(); }));
  lightbox.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'prev') show(at - 1);
    else if (act === 'next') show(at + 1);
    else if (act === 'close' || e.target === lightbox) lightbox.close();
  });
  lightbox.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(at - 1);
    if (e.key === 'ArrowRight') show(at + 1);
  });
}
