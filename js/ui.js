// Shared interface helpers: safe HTML, icons, formatting, dialogs, messages.

// ─── Safe HTML ───────────────────────────────────────────────────────────────
// html`<p>${value}</p>` escapes every value, so text typed by an applicant can
// never run as code in the admin panel. Nested html`` results pass through.
class SafeHTML {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}
function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}
function html(strings, ...values) {
  const render = (v) => {
    if (v === null || v === undefined || v === false) return '';
    if (v instanceof SafeHTML) return v.value;
    if (Array.isArray(v)) return v.map(render).join('');
    return esc(v);
  };
  return new SafeHTML(strings.reduce((out, s, i) => out + s + (i < values.length ? render(values[i]) : ''), ''));
}

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

// Pages in /admin need ../ in front of site files.
const ROOT = location.pathname.includes('/admin/') ? '../' : '';
function assetUrl(src) {
  if (!src) return '';
  return /^(https?:|data:|blob:)/.test(src) ? src : ROOT + src;
}

// ─── Icons ───────────────────────────────────────────────────────────────────
const ICONS = {
  home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',
  file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.500 4-6 8-6s7 1.500 8 6"/>',
  users: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.7-4 3-5.500 6.500-5.500s5.800 1.500 6.500 5.500M16 4.800a3.500 3.500 0 0 1 0 6.400M18 15c2 .7 3.200 2.300 3.600 5"/>',
  rank: '<path d="M4 21v-7h5v7M9 21V6h6v15M15 21V11h5v10M3 21h18"/>',
  news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v8a2 2 0 0 1-2 2h-1M7.500 9h6M7.500 12.500h6M7.500 16h4"/>',
  settings: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/>',
  logout: '<path d="M14 4H5v16h9M10 12h11M17.500 8.500 21 12l-3.500 3.500"/>',
  search: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>',
  download: '<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M4 20h16"/>',
  upload: '<path d="M12 16V5M7.500 9 12 4.500 16.500 9M4 20h16"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  alert: '<path d="M12 4 2.500 20h19zM12 10v4.500M12 17.200v.3"/>',
  phone: '<path d="M6 3h3.500l1.500 5-2 1.500a12 12 0 0 0 5.500 5.500l1.500-2 5 1.500V18a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/>',
  mail: '<path d="M3 6h18v12H3z"/><path d="m3 7 9 6.500L21 7"/>',
  calendar: '<rect x="4" y="5" width="16" height="16" rx="1.5"/><path d="M4 10h16M8.500 3v4M15.500 3v4"/>',
  pin: '<path d="M12 21c5-5.500 7-8.500 7-11.500a7 7 0 1 0-14 0C5 12.500 7 15.500 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L20 8l-4-4L4 16zM13.500 6.500l4 4"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13M10 11v5M14 11v5"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.500-5.800M20 3v4.500h-4.500"/>',
  print: '<path d="M7 9V3h10v6M7 17H4V9h16v8h-3M7 14h10v7H7z"/>',
  camera: '<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
};
function icon(name) {
  return new SafeHTML(`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`);
}

// ─── Formatting ──────────────────────────────────────────────────────────────
// "14:30" becomes "2:30 pm".
function fmtTime(value) {
  const [h, m] = (value || '').split(':').map(Number);
  if (!value || isNaN(h) || isNaN(m)) return '';
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
// Events are posts of type Event. They count as coming up until their day is over.
const isUpcoming = (p) => p.category === 'Event' && !!p.date && p.date.slice(0, 10) >= isoDay();
const postSummary = (p) => [p.category, fmtDate(p.date), p.category === 'Event' && fmtTime(p.time), p.category === 'Event' && p.place].filter(Boolean).join(', ');

function fmtDate(value, withTime = false) {
  if (!value) return '';
  // A plain date such as a birthday has no time zone, so keep it as written.
  const plain = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const d = plain ? new Date(`${value}T00:00:00`) : new Date(value);
  if (isNaN(d)) return String(value);
  const opts = { day: 'numeric', month: 'short', year: 'numeric' };
  if (withTime) Object.assign(opts, { hour: 'numeric', minute: '2-digit' });
  return d.toLocaleString('en-GB', opts);
}
// Today as YYYY-MM-DD in local time (toISOString would give yesterday before 5 am in Pakistan).
const isoDay = (d = new Date()) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
const programName = (code) => SITE.programs[code] || code || '';
const plural = (n, one, many = `${one}s`) => `${Number(n).toLocaleString('en')} ${n === 1 ? one : many}`;
const initials = (name) => (name || '?').split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

// The five states the server accepts, with one wording used everywhere.
const STATUSES = {
  pending: { label: 'New', tone: 'new', hint: 'Received, not opened yet' },
  under_review: { label: 'Under review', tone: 'review', hint: 'Details and documents are being checked' },
  verified: { label: 'Verified', tone: 'verified', hint: 'Checked and ready for the merit list' },
  allocated: { label: 'Seat allocated', tone: 'good', hint: 'Offered a seat in the programme' },
  rejected: { label: 'Not accepted', tone: 'bad', hint: 'Will not go forward this session' },
};
function statusOf(app) {
  const key = String((app && app.status) || 'pending').toLowerCase().trim().replace(/[\s-]+/g, '_');
  if (STATUSES[key]) return { key, ...STATUSES[key] };
  return { key, label: key.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()), tone: 'review', hint: '' };
}
function statusBadge(app) {
  const s = statusOf(app);
  return html`<span class="badge badge-${s.tone}">${s.label}</span>`;
}

// ─── Documents ───────────────────────────────────────────────────────────────
// `field` is the form/upload name, `column` is where the server stores it.
const DOCUMENTS = [
  { field: 'cnicFront', column: 'cnic_front', label: 'CNIC or Form-B, front', needed: true },
  { field: 'cnicBack', column: 'cnic_back', label: 'CNIC or Form-B, back', needed: true },
  { field: 'domicile', column: 'domicile_doc', label: 'Domicile certificate', needed: true },
  { field: 'matricDocs', column: 'matric_docs', label: 'Matric DMC and certificate', multiple: true, needed: true },
  { field: 'fscDocs', column: 'fsc_docs', label: 'F.Sc DMC and certificate', multiple: true, note: 'If you have completed F.Sc' },
  { field: 'kmuCat', column: 'kmu_cat_doc', label: 'KMU CAT result', note: 'If you have taken the test' },
];
function documentFiles(app, doc) {
  const value = app && app[doc.column];
  if (!value) return [];
  if (!doc.multiple) return [value];
  if (Array.isArray(value)) return value;
  try {
    const list = JSON.parse(value);
    return Array.isArray(list) ? list : [value];
  } catch (e) {
    return [value];
  }
}
const missingDocuments = (app) => DOCUMENTS.filter((d) => d.needed && documentFiles(app, d).length === 0);

const MAX_FILE_MB = 10;
const FILE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
function fileProblem(file, imagesOnly = false) {
  const types = imagesOnly ? FILE_TYPES.filter((t) => t !== 'application/pdf') : FILE_TYPES;
  if (!types.includes(file.type)) return `${file.name} can't be used. Choose a ${imagesOnly ? 'JPG or PNG photo' : 'JPG, PNG or PDF file'}.`;
  if (file.size > MAX_FILE_MB * 1024 * 1024) return `${file.name} is larger than ${MAX_FILE_MB} MB. Choose a smaller file.`;
  return '';
}

// ─── Messages and dialogs ────────────────────────────────────────────────────
function toast(message, tone = 'good') {
  let host = $('#toasts');
  if (!host) {
    host = document.createElement('div');
    host.id = 'toasts';
    host.setAttribute('role', 'status');
    document.body.append(host);
  }
  // A modal dialog hides everything outside it, so show the message inside.
  const open = $$('dialog[open]').pop();
  (open || document.body).append(host);
  const el = document.createElement('p');
  el.className = `toast toast-${tone}`;
  el.innerHTML = html`${icon(tone === 'bad' ? 'alert' : 'check')}<span>${message}</span>`;
  host.replaceChildren(el); // the newest message replaces an older one
  setTimeout(() => el.remove(), tone === 'bad' ? 7000 : 4000);
}

function showFormError(el, message) {
  el.textContent = message || '';
  el.hidden = !message;
  if (message) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function setBusy(button, busyText) {
  if (busyText) {
    button.dataset.label = button.innerHTML;
    button.textContent = busyText;
    button.disabled = true;
  } else {
    if (button.dataset.label) button.innerHTML = button.dataset.label;
    button.disabled = false;
  }
}

// Resolves true if confirmed. `typeWord` makes the person type a word first.
function confirmDialog({ title, body, confirm, danger = false, typeWord = '' }) {
  return new Promise((resolve) => {
    const dlg = document.createElement('dialog');
    dlg.className = 'dialog';
    dlg.innerHTML = html`
      <form method="dialog">
        <h2>${title}</h2>
        <p>${body}</p>
        ${typeWord && html`<label class="field"><span>Type ${typeWord} to confirm</span><input name="word" autocomplete="off"></label>`}
        <div class="dialog-actions">
          <button class="btn btn-quiet" value="no" formnovalidate>Cancel</button>
          <button class="btn ${danger ? 'btn-danger' : 'btn-main'}" value="yes" ${typeWord ? 'disabled' : ''}>${confirm}</button>
        </div>
      </form>`;
    document.body.append(dlg);
    const yes = $('[value="yes"]', dlg);
    if (typeWord) $('[name="word"]', dlg).addEventListener('input', (e) => { yes.disabled = e.target.value.trim() !== typeWord; });
    dlg.addEventListener('close', () => { dlg.remove(); resolve(dlg.returnValue === 'yes' && !yes.disabled); });
    dlg.showModal();
  });
}

function closeOnBackdrop(dialog) {
  dialog.addEventListener('mousedown', (e) => { if (e.target === dialog) dialog.close(); });
}

// ─── Show/hide password ──────────────────────────────────────────────────────
$$('[data-reveal]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.reveal);
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.textContent = show ? 'Hide' : 'Show';
    btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });
});

// CNIC as 15302-1234567-1 while typing.
function formatCnic(value) {
  const d = value.replace(/\D/g, '').slice(0, 13);
  return [d.slice(0, 5), d.slice(5, 12), d.slice(12)].filter(Boolean).join('-');
}
$$('[data-cnic]').forEach((input) => input.addEventListener('input', () => { input.value = formatCnic(input.value); }));

// ─── Demo ribbon ─────────────────────────────────────────────────────────────
if (DEMO) {
  const bar = document.createElement('div');
  bar.className = 'demo-bar';
  bar.innerHTML = html`
    <p><strong>Demo</strong> Sample data only. Nothing is sent to the college.</p>
    <nav aria-label="Demo">
      <a href="${ROOT}index.html">Website</a>
      <button type="button" data-demo="student">Student portal</button>
      <button type="button" data-demo="admin">Admin panel</button>
      <button type="button" data-demo="reset">Start over</button>
      <a href="${ROOT}index.html?demo=0">Leave demo</a>
    </nav>`;
  document.body.prepend(bar);
  bar.addEventListener('click', (e) => {
    const what = e.target.dataset.demo;
    if (what === 'student') { Tokens.set('student', 'demo-student-1'); location.href = `${ROOT}dashboard.html`; }
    if (what === 'admin') { Tokens.set('admin', 'demo-admin'); location.href = `${ROOT}admin/dashboard.html`; }
    if (what === 'reset') { DemoApi.reset(); location.reload(); }
  });
}

// ─── Uploaded files as thumbnails ────────────────────────────────────────────
async function showFiles(host, app, getFile) {
  const list = DOCUMENTS.flatMap((d) => documentFiles(app, d).map((filename, i, all) => ({
    filename, label: all.length > 1 ? `${d.label} (${i + 1})` : d.label,
  })));
  host.hidden = !list.length;
  host.innerHTML = list.map((f, i) => html`<div class="file" data-i="${i}"><span class="file-thumb"></span><span>${f.label}</span></div>`).join('');
  await Promise.all(list.map(async (f, i) => {
    const res = await getFile(f.filename);
    const el = $(`[data-i="${i}"]`, host);
    if (!el) return;
    if (!res) { $('.file-thumb', el).textContent = 'Could not load'; return; }
    el.innerHTML = html`
      <a class="file-thumb" href="${res.url}" target="_blank" rel="noopener" aria-label="Open ${f.label}">${res.isImage ? html`<img src="${res.url}" alt="">` : html`${icon('file')}PDF`}</a>
      <span>${f.label}</span><a href="${res.url}" download="${f.filename}">Download</a>`;
  }));
}
