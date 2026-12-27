// Admin panel.
const signInPage = 'login.html';
const PAGE = 25;
const filters = { search: '', status: '', program: '', offset: 0 };
const drawer = $('#drawer');
const postEditor = $('#postEditor');
closeOnBackdrop(drawer);
closeOnBackdrop(postEditor);

$('#signOut').addEventListener('click', () => { Tokens.clear('admin'); location.href = signInPage; });

// ─── Helpers ─────────────────────────────────────────────────────────────────
const statusOptions = (value) => html`<option value="">Every status</option>${Object.entries(STATUSES).map(([k, s]) => html`<option value="${k}" ${k === value ? 'selected' : ''}>${s.label}</option>`)}`;
const programOptions = (value, all) => html`${all && html`<option value="">${all}</option>`}${Object.entries(SITE.programs).map(([k, name]) => html`<option value="${k}" ${k === value ? 'selected' : ''}>${name}</option>`)}`;
const marks = (v) => (v === null || v === undefined || v === '' ? 'None' : `${v}%`);

function whatsappLink(phone, text) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = `92${d.slice(1)}`;
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}

function downloadCsv(name, header, rows) {
  // A leading = + - @ would run as a formula in Excel, so such text gets a quote mark.
  const cell = (v) => {
    let s = v === null || v === undefined ? '' : String(v);
    if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: 'text/csv' }));
  a.download = `${name}-${isoDay()}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function pager(total, offset, onMove) {
  const el = document.createElement('div');
  el.className = 'pager';
  if (total > PAGE) {
    el.innerHTML = html`<span>${offset + 1} to ${Math.min(offset + PAGE, total)} of ${total}</span>
      <button class="btn btn-quiet btn-small" data-to="${offset - PAGE}" ${offset ? '' : 'disabled'}>Previous</button>
      <button class="btn btn-quiet btn-small" data-to="${offset + PAGE}" ${offset + PAGE < total ? '' : 'disabled'}>Next</button>`;
    el.addEventListener('click', (e) => { if (e.target.dataset.to) onMove(Number(e.target.dataset.to)); });
  }
  return el;
}

function debounce(fn, ms = 300) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

function handleError(err) {
  if (err.status === 401) { location.href = signInPage; return; }
  toast(err.message, 'bad');
}

function setWaiting(n) {
  const b = $('[data-count="applications"]');
  b.textContent = n;
  b.hidden = !n;
  b.title = `${n} new`;
}

// ─── Overview ────────────────────────────────────────────────────────────────
function weeklyCounts(apps, weeks = 8) {
  const end = new Date();
  end.setHours(24, 0, 0, 0);
  return Array.from({ length: weeks }, (_, i) => {
    const to = new Date(end);
    to.setDate(to.getDate() - 7 * (weeks - 1 - i));
    const from = new Date(to);
    from.setDate(from.getDate() - 7);
    const last = new Date(to - 1);
    const short = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    return { label: short(from), range: `${short(from)} to ${short(last)}`, count: apps.filter((a) => { const t = new Date(a.submitted_at); return t >= from && t < to; }).length };
  });
}

async function overview(current) {
  const [stats, apps] = await Promise.all([Store.stats(), Store.allApplications()]);
  if (!current()) return;
  setWaiting(stats.pending);
  const weeks = weeklyCounts(apps);
  const top = Math.max(1, ...weeks.map((w) => w.count));
  const waiting = apps.filter((a) => ['pending', 'under_review'].includes(statusOf(a).key)).sort((a, b) => new Date(a.submitted_at) - new Date(b.submitted_at)).slice(0, 6);
  const byProgram = Object.keys(SITE.programs).map((k) => ({ k, n: apps.filter((a) => a.program === k).length }));

  content.innerHTML = html`
    <h1>Admissions overview</h1>
    <p class="page-lead">${plural(stats.total, 'application')} from ${plural(stats.total_students, 'registered student')}.</p>
    <ul class="pipeline">
      ${Object.entries(STATUSES).map(([k, s]) => html`<li><button type="button" data-status="${k}"><strong>${stats[k] ?? 0}</strong><span class="badge badge-${s.tone}">${s.label}</span><small>${s.hint}</small></button></li>`)}
    </ul>
    <div class="overview-grid">
      <section class="block">
        <h2>Waiting longest</h2>
        ${waiting.length ? html`<ul class="queue">${waiting.map((a) => {
          const missing = missingDocuments(a).length;
          const days = Math.max(0, Math.floor((Date.now() - new Date(a.submitted_at)) / 86400000));
          return html`<li><button type="button" data-open="${a.id}"><span><strong>${a.user?.name}</strong><small>${programName(a.program)}${missing ? `, ${plural(missing, 'document')} missing` : ', all documents in'}</small></span><span class="queue-age">${days ? plural(days, 'day') : 'Today'}</span></button></li>`;
        })}</ul>` : html`<p class="hint">Every application has been handled.</p>`}
      </section>
      <div>
        <section class="block">
          <h2>New applications each week</h2>
          <div class="columns" role="img" aria-label="Applications per week for the last eight weeks: ${weeks.map((w) => `${w.range}, ${w.count}`).join('; ')}">
            ${weeks.map((w) => html`<div class="column" data-tip="${w.range}: ${w.count}"><b>${w.count}</b><i style="--share:${w.count / top}"></i><span>${w.label}</span></div>`)}
          </div>
          <p class="hint">Each label is the first day of that week.</p>
        </section>
        <section class="block">
          <h2>By programme</h2>
          ${byProgram.map(({ k, n }) => html`<div class="bar-row"><span>${programName(k)}</span><b>${n}</b><div class="bar"><i style="width:${apps.length ? (n / apps.length) * 100 : 0}%"></i></div></div>`)}
        </section>
      </div>
    </div>`;
  $$('[data-status]', content).forEach((b) => b.addEventListener('click', () => {
    Object.assign(filters, { search: '', program: '', status: b.dataset.status, offset: 0 });
    location.hash = 'applications';
  }));
  $$('[data-open]', content).forEach((b) => b.addEventListener('click', () => openApplication(b.dataset.open, refreshView)));
}

// ─── Applications ────────────────────────────────────────────────────────────
async function applications(current) {
  const stats = await Store.stats();
  if (!current()) return;
  setWaiting(stats.pending);
  content.innerHTML = html`
    <div class="page-head"><h1>Applications</h1><div class="page-actions"><button class="btn btn-quiet" id="export">${icon('download')}Download list</button></div></div>
    <form class="filters" role="search">
      <label class="search"><span class="sr-only">Search by name, CNIC or email</span>${icon('search')}<input type="search" name="search" placeholder="Name, CNIC or email" value="${filters.search}"></label>
      <label><span class="sr-only">Status</span><select name="status">${statusOptions(filters.status)}</select></label>
      <label><span class="sr-only">Programme</span><select name="program">${programOptions(filters.program, 'Every programme')}</select></label>
    </form>
    <div id="list"></div>`;

  let ask = 0;
  const load = async () => {
    const mine = ++ask;
    const list = $('#list');
    list.classList.add('is-loading');
    try {
      const { items, total } = await Store.applications({ ...filters, limit: PAGE });
      if (mine !== ask || !current()) return;
      if (!items.length && filters.offset) { filters.offset = 0; load(); return; }
      const filtered = filters.search || filters.status || filters.program;
      list.innerHTML = items.length ? html`
        <table class="table">
          <thead><tr><th>Applicant</th><th>Programme</th><th class="num">Matric</th><th class="num">F.Sc</th><th>Documents</th><th>Status</th><th>Sent</th></tr></thead>
          <tbody>${items.map((a) => {
            const missing = missingDocuments(a).length;
            return html`<tr data-id="${a.id}">
              <td data-label="Applicant"><button type="button" class="row-open">${a.user?.name || 'No name'}</button><small>${a.user?.cnic}</small></td>
              <td data-label="Programme">${programName(a.program)}</td>
              <td data-label="Matric" class="num">${marks(a.marks_matric)}</td>
              <td data-label="F.Sc" class="num">${marks(a.marks_fsc)}</td>
              <td data-label="Documents">${missing ? html`<span class="doc-missing">${missing} missing</span>` : html`<span class="doc-ok">${icon('check')}Complete</span>`}</td>
              <td data-label="Status">${statusBadge(a)}</td>
              <td data-label="Sent">${fmtDate(a.submitted_at)}</td></tr>`;
          })}</tbody>
        </table>` : html`<div class="empty"><h2>${filtered ? 'No application matches' : 'No applications yet'}</h2><p>${filtered ? 'Try a different name, status or programme.' : 'They appear here as soon as a student sends the form.'}</p></div>`;
      if (items.length) list.append(pager(total, filters.offset, (to) => { filters.offset = to; load(); window.scrollTo(0, 0); }));
    } catch (err) { handleError(err); } finally { list.classList.remove('is-loading'); }
  };

  const form = $('.filters');
  const change = () => { Object.assign(filters, Object.fromEntries(new FormData(form)), { offset: 0 }); filters.search = filters.search.trim(); load(); };
  form.addEventListener('submit', (e) => { e.preventDefault(); change(); });
  form.addEventListener('change', change);
  form.search.addEventListener('input', debounce(change));
  $('#list').addEventListener('click', (e) => {
    const row = e.target.closest('tr[data-id]');
    if (row) openApplication(row.dataset.id, load);
  });
  $('#export').addEventListener('click', async (e) => {
    const button = e.currentTarget;
    setBusy(button, 'Preparing…');
    try {
      const all = await Store.allApplications({ status: filters.status, program: filters.program, search: filters.search });
      downloadCsv('applications',
        ['Name', "Father's name", 'CNIC', 'Phone', 'Email', 'Programme', 'Gender', 'Date of birth', 'Address', 'Qualification', 'Matric %', 'F.Sc %', 'Status', 'Missing documents', 'Sent'],
        all.map((a) => [a.user?.name, a.father_name, a.user?.cnic, a.user?.phone, a.user?.email, programName(a.program), a.gender, a.dob, a.address, a.qualification, a.marks_matric, a.marks_fsc, statusOf(a).label, missingDocuments(a).map((d) => d.label).join('; '), fmtDate(a.submitted_at)]));
      toast(`Downloaded ${plural(all.length, 'application')}`);
    } catch (err) { handleError(err); } finally { setBusy(button); }
  });
  await load();
}

// ─── One application ─────────────────────────────────────────────────────────
let opened = 0;
async function openApplication(id, onSaved) {
  const mine = ++opened;
  const head = (inner) => html`<header class="drawer-head">${inner}<button type="button" class="btn btn-icon" data-close aria-label="Close">${icon('close')}</button></header>`;
  const wireClose = () => $('[data-close]', drawer).addEventListener('click', () => drawer.close());
  drawer.innerHTML = html`${head(html`<h2>Loading…</h2>`)}`;
  wireClose();
  if (!drawer.open) drawer.showModal();

  let a;
  let history;
  try {
    [a, history] = await Promise.all([Store.applicationById(id), Store.statusHistory(id).catch(() => [])]);
  } catch (err) {
    if (mine !== opened) return;
    drawer.close();
    handleError(err);
    return;
  }
  if (mine !== opened) return;

  const user = a.user || {};
  const now = statusOf(a);
  const missing = missingDocuments(a);
  const rows = [
    ["Father's or guardian's name", a.father_name], ['CNIC or B-Form', a.cnic_number || user.cnic], ['Date of birth', fmtDate(a.dob)],
    ['Gender', a.gender], ['Address', a.address], ['Qualification', a.qualification],
    ['Matric', marks(a.marks_matric)], ['F.Sc', marks(a.marks_fsc)], ['Sent', fmtDate(a.submitted_at, true)],
  ];
  // The account and the form each carry a CNIC number. Point out a mismatch.
  const differs = a.cnic_number && user.cnic && a.cnic_number.replace(/\D/g, '') !== user.cnic.replace(/\D/g, '');

  drawer.innerHTML = html`
    ${head(html`<div class="drawer-title"><span class="photo" id="photo">${initials(user.name)}</span><div><h2>${user.name || 'No name'}</h2><p>${programName(a.program)} ${statusBadge(a)}</p></div></div>`)}
    <div class="drawer-body">
      <div>
        <p class="contact-row">
          ${user.phone && html`<a href="tel:${user.phone}">${icon('phone')}${user.phone}</a><a href="${whatsappLink(user.phone, `Assalam o alaikum ${user.name}. This is ${SITE.name}. Your application for ${programName(a.program)}: ${now.label}.`)}" target="_blank" rel="noopener">WhatsApp</a>`}
          ${user.email && html`<a href="mailto:${user.email}">${icon('mail')}${user.email}</a>`}
        </p>
        ${differs && html`<p class="note note-warn">The CNIC on the form does not match the account (${user.cnic}). Check it against the CNIC photo.</p>`}
        <dl class="details">${rows.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v || 'Not given'}</dd></div>`)}</dl>
        <h3>Documents</h3>
        ${missing.length ? html`<p class="note note-warn">Still missing: ${missing.map((d) => d.label).join(', ')}.</p>` : ''}
        <div class="files" id="files"></div>
      </div>
      <div>
        <form id="decision">
          <fieldset><legend>Decision</legend>
            ${Object.entries(STATUSES).map(([k, s]) => html`<label class="decision"><input type="radio" name="status" value="${k}" ${k === now.key ? 'checked' : ''} required><span><strong>${s.label}</strong><small>${s.hint}</small></span></label>`)}
          </fieldset>
          <label class="field"><span>Office note</span><textarea name="note" rows="3">${a.admin_note}</textarea><small>For staff. The student portal does not show it.</small></label>
          <button class="btn btn-main btn-wide">Save decision</button>
        </form>
        <h3>History</h3>
        <ol class="history">
          ${history.map((h) => html`<li><strong>${statusOf({ status: h.to_status }).label}</strong><small>${fmtDate(h.changed_at, true)}</small>${h.admin_note && html`<p>${h.admin_note}</p>`}</li>`)}
          <li><strong>Form sent</strong><small>${fmtDate(a.submitted_at, true)}</small></li>
        </ol>
      </div>
    </div>`;
  wireClose();
  showFiles($('#files'), a, Store.adminFile);
  Store.adminFile(a.profile_picture).then((f) => {
    if (f && mine === opened && $('#photo')) $('#photo').innerHTML = html`<img src="${f.url}" alt="Photo of ${user.name}">`;
  });
  $('#decision').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const button = $('button', form);
    setBusy(button, 'Saving…');
    try {
      await Store.setStatus(id, form.status.value, form.note.value.trim());
      drawer.close();
      toast(`${user.name}: ${STATUSES[form.status.value].label}`);
      onSaved?.();
    } catch (err) { setBusy(button); handleError(err); }
  });
}

// ─── Students ────────────────────────────────────────────────────────────────
async function students(current) {
  const state = { search: '', offset: 0 };
  content.innerHTML = html`
    <h1>Students</h1>
    <p class="page-lead">Everyone with an account, including those who have not sent a form yet.</p>
    <form class="filters" role="search"><label class="search"><span class="sr-only">Search students</span>${icon('search')}<input type="search" name="search" placeholder="Name, CNIC, email or phone"></label></form>
    <div id="list"></div>`;
  let ask = 0;
  let shownStudents = [];
  const load = async () => {
    const mine = ++ask;
    const list = $('#list');
    list.classList.add('is-loading');
    try {
      const { items, total } = await Store.students({ ...state, limit: PAGE });
      if (mine !== ask || !current()) return;
      shownStudents = items;
      list.innerHTML = items.length ? html`
        <table class="table">
          <thead><tr><th>Student</th><th>CNIC</th><th>Phone</th><th>Application</th><th>Joined</th><th><span class="sr-only">Actions</span></th></tr></thead>
          <tbody>${items.map((s) => html`<tr>
            <td data-label="Student"><strong>${s.name}</strong><small>${s.email}</small></td>
            <td data-label="CNIC">${s.cnic}</td><td data-label="Phone">${s.phone}</td>
            <td data-label="Application">${s.application ? html`${statusBadge(s.application)}` : html`<span class="badge badge-none">No form yet</span>`}</td>
            <td data-label="Joined">${fmtDate(s.created_at)}</td>
            <td class="row-actions">${s.application && html`<button type="button" class="btn-text" data-app="${s.application.id}">Open</button>`}<button type="button" class="btn-text" data-reset="${s.id}">Set password</button></td></tr>`)}</tbody>
        </table>` : html`<div class="empty"><h2>${state.search ? 'No student matches' : 'No students yet'}</h2><p>${state.search ? 'Check the spelling, or search by CNIC or phone.' : 'Accounts appear here when students sign up on the website.'}</p></div>`;
      if (items.length) list.append(pager(total, state.offset, (to) => { state.offset = to; load(); window.scrollTo(0, 0); }));
    } catch (err) { handleError(err); } finally { list.classList.remove('is-loading'); }
  };
  const form = $('.filters');
  form.addEventListener('submit', (e) => e.preventDefault());
  form.search.addEventListener('input', debounce(() => { state.search = form.search.value.trim(); state.offset = 0; load(); }));
  $('#list').addEventListener('click', (e) => {
    const { app, reset } = e.target.dataset;
    if (app) openApplication(app, load);
    if (reset) setPassword(shownStudents.find((s) => String(s.id) === reset));
  });
  await load();
}

function setPassword(student) {
  const dlg = document.createElement('dialog');
  dlg.className = 'dialog';
  dlg.innerHTML = html`<form>
    <h2>Set a new password</h2>
    <p>For ${student.name}. The old password stops working. Tell the student the new one yourself.</p>
    <label class="field"><span>New password</span><input name="password" minlength="6" required autocomplete="off"><small>At least 6 characters</small></label>
    <div class="dialog-actions"><button type="button" class="btn btn-quiet">Cancel</button><button class="btn btn-main">Set password</button></div></form>`;
  document.body.append(dlg);
  dlg.addEventListener('close', () => dlg.remove());
  $('.btn-quiet', dlg).addEventListener('click', () => dlg.close());
  $('form', dlg).addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = $('.btn-main', dlg);
    setBusy(button, 'Saving…');
    try {
      await Store.resetPassword(student.id, e.target.password.value.trim());
      dlg.close();
      toast(`New password set for ${student.name}`);
    } catch (err) { setBusy(button); handleError(err); }
  });
  dlg.showModal();
}

// ─── Merit list ──────────────────────────────────────────────────────────────
const merit = { program: Object.keys(SITE.programs)[0], seats: 30 };
async function meritList(current) {
  content.innerHTML = html`
    <h1>Merit list</h1>
    <p class="page-lead">Ranks verified applicants. The score is 60% F.Sc and 40% Matric, or Matric alone for applicants with no F.Sc marks.</p>
    <form class="filters filters-labelled">
      <label class="field"><span>Programme</span><select name="program">${programOptions(merit.program)}</select></label>
      <label class="field"><span>Seats to fill</span><input name="seats" type="number" min="1" max="500" value="${merit.seats}"></label>
    </form>
    <div id="list"></div>`;
  let ask = 0;
  const load = async () => {
    const mine = ++ask;
    const list = $('#list');
    list.classList.add('is-loading');
    try {
      const [rows, given] = await Promise.all([
        Store.meritList(merit.program, merit.seats),
        Store.applications({ program: merit.program, status: 'allocated', limit: 1 }),
      ]);
      if (mine !== ask || !current()) return;
      const chosen = rows.slice(0, merit.seats);
      const already = given.total ? `${plural(given.total, 'seat')} already allocated in this programme. ` : '';
      if (!rows.length) {
        list.innerHTML = html`<div class="empty"><h2>No one to rank yet</h2><p>${already}Mark applications as Verified and they join this list.</p></div>`;
        return;
      }
      list.innerHTML = html`
        <div class="merit-bar"><p>${already}${plural(rows.length, 'verified applicant')} for ${plural(merit.seats, 'seat')}.</p>
          <div class="page-actions"><button class="btn btn-quiet" id="meritCsv">${icon('download')}Download</button><button class="btn btn-quiet" id="meritPrint">${icon('print')}Print</button><button class="btn btn-main" id="allocate">Allocate ${plural(chosen.length, 'seat')}</button></div></div>
        <h2 class="print-only">${SITE.name}: merit list, ${programName(merit.program)}, ${fmtDate(new Date())}</h2>
        <table class="table merit">
          <thead><tr><th class="num">Rank</th><th>Name</th><th>CNIC</th><th class="num">Matric</th><th class="num">F.Sc</th><th class="num">Score</th><th>Result</th></tr></thead>
          <tbody>${rows.map((r, i) => html`${i === merit.seats && html`<tr class="cut"><td colspan="7">Seats end here. The applicants below are waiting.</td></tr>`}<tr>
            <td data-label="Rank" class="num"><strong>${r.rank}</strong></td><td data-label="Name">${r.name}</td><td data-label="CNIC">${r.cnic}</td>
            <td data-label="Matric" class="num">${marks(r.marks_matric)}</td><td data-label="F.Sc" class="num">${marks(r.marks_fsc)}</td>
            <td data-label="Score" class="num"><strong>${Number(r.score).toFixed(2)}</strong></td><td data-label="Result">${i < merit.seats ? 'Selected' : 'Waiting'}</td></tr>`)}</tbody>
        </table>`;
      $('#meritPrint').addEventListener('click', () => window.print());
      $('#meritCsv').addEventListener('click', () => downloadCsv(`merit-list-${merit.program}`, ['Rank', 'Name', 'CNIC', 'Phone', 'Matric %', 'F.Sc %', 'Score', 'Result'],
        rows.map((r, i) => [r.rank, r.name, r.cnic, r.phone, r.marks_matric, r.marks_fsc, r.score, i < merit.seats ? 'Selected' : 'Waiting'])));
      $('#allocate').addEventListener('click', async (e) => {
        const button = e.currentTarget;
        const yes = await confirmDialog({
          title: `Allocate ${plural(chosen.length, 'seat')}?`,
          body: `The top ${plural(chosen.length, 'applicant')} for ${programName(merit.program)} will see "Seat allocated" in their portal and leave this list. Download or print the list first if you need a copy.`,
          confirm: `Allocate ${plural(chosen.length, 'seat')}`,
        });
        if (!yes) return;
        let done = 0;
        try {
          for (const r of chosen) {
            button.disabled = true;
            button.textContent = `Allocating ${done + 1} of ${chosen.length}…`;
            // No note is sent, so an existing office note stays as it is.
            await Store.setStatus(r.application_id, 'allocated');
            done += 1;
          }
          toast(`${plural(done, 'seat')} allocated`);
        } catch (err) {
          if (err.status === 401) { handleError(err); return; }
          toast(`Stopped after ${done} of ${chosen.length}. ${err.message}`, 'bad');
        }
        load();
      });
    } catch (err) { handleError(err); } finally { list.classList.remove('is-loading'); }
  };
  const form = $('.filters');
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', debounce(() => {
    merit.program = form.program.value;
    merit.seats = Math.min(500, Math.max(1, parseInt(form.seats.value, 10) || 1));
    load();
  }, 350));
  await load();
}

// ─── News and events ─────────────────────────────────────────────────────
const CATEGORIES = ['Event', 'Activity', 'Class', 'Campus', 'Notice', 'Admissions', 'Health days'];
const LIBRARY = ['anatomy-lab', 'skills-lab', 'library', 'computer-lab', 'classroom', 'lecture-hall', 'manikin', 'skeleton', 'care-plan', 'campus', 'gate'].map((n) => `img/site/${n}.webp`);

async function news(current) {
  if (!Store.postsReady()) {
    content.innerHTML = html`<h1>News and events</h1>
      <div class="empty"><h2>Posting is not switched on yet</h2><p>The college server needs an update before posts can be saved. Until then the website shows the starter posts. You can try the editor in the demo.</p><a class="btn btn-main" href="dashboard.html?demo=1#news">Try it in the demo</a></div>`;
    return;
  }
  const posts = await Store.adminPosts();
  if (!current()) return;
  content.innerHTML = html`
    <div class="page-head"><div><h1>News and events</h1><p>Published posts appear on the college website.</p></div><div class="page-actions"><button class="btn btn-quiet" id="newEvent">${icon('calendar')}New event</button><button class="btn btn-main" id="newPost">${icon('plus')}New post</button></div></div>
    ${posts.length ? html`<ul class="post-list">${posts.map((p) => html`<li>
      ${p.image ? html`<img src="${assetUrl(p.image)}" alt="">` : html`<span class="no-image">${icon('news')}</span>`}
      <div><strong>${p.title}</strong><small>${postSummary(p)}</small></div>
      <span class="badge ${p.status === 'published' ? 'badge-good' : 'badge-none'}">${p.status === 'published' ? 'Published' : 'Draft'}</span>
      <div class="row-actions"><button type="button" class="btn-text" data-edit="${p.id}">Edit</button><button type="button" class="btn-text btn-text-bad" data-delete="${p.id}">Delete</button></div></li>`)}</ul>`
      : html`<div class="empty"><h2>No posts yet</h2><p>Announce an event, or share a class or a notice.</p></div>`}`;
  $('#newPost').addEventListener('click', () => editPost({ category: 'Activity', date: isoDay(), status: 'draft' }));
  $('#newEvent').addEventListener('click', () => editPost({ category: 'Event', date: '', status: 'draft' }));
  $('.post-list')?.addEventListener('click', async (e) => {
    const { edit, delete: del } = e.target.dataset;
    const post = posts.find((p) => String(p.id) === (edit || del));
    if (edit) editPost(post);
    if (del && await confirmDialog({ title: 'Delete this post?', body: `"${post.title}" will be removed from the website for good.`, confirm: 'Delete post', danger: true })) {
      try { await Store.deletePost(post.id); toast('Post deleted'); refreshView(); } catch (err) { handleError(err); }
    }
  });
}

function editPost(post) {
  let image = post.image || '';
  let file = null;
  postEditor.innerHTML = html`
    <header class="drawer-head"><h2>${post.id ? 'Edit post' : post.category === 'Event' ? 'New event' : 'New post'}</h2><button type="button" class="btn btn-icon" data-close aria-label="Close">${icon('close')}</button></header>
    <div class="drawer-body">
      <form id="postForm" class="stack">
        <label class="field"><span>Title</span><input name="title" value="${post.title}" maxlength="120" required></label>
        <div class="grid-2">
          <label class="field"><span>Type</span><select name="category">${CATEGORIES.map((c) => html`<option ${c === post.category ? 'selected' : ''}>${c}</option>`)}</select></label>
          <label class="field"><span id="dateLabel">Date</span><input name="date" type="date" value="${post.date}" required></label>
        </div>
        <div class="grid-2" id="eventFields">
          <label class="field"><span>Start time</span><input name="time" type="time" value="${post.time}"></label>
          <label class="field"><span>Place</span><input name="place" value="${post.place}" maxlength="120" placeholder="Lecture hall"></label>
        </div>
        <label class="field"><span>Text</span><textarea name="body" rows="7" required>${post.body}</textarea><small>The first paragraph is shown in the list of posts</small></label>
        <fieldset><legend>Photo</legend>
          <div class="photo-picks">
            <label class="btn btn-quiet btn-small">${icon('upload')}Upload a photo<input class="sr-only" type="file" name="upload" accept=".jpg,.jpeg,.png,.webp"></label>
            <button type="button" class="btn-text" id="noPhoto">No photo</button>
          </div>
          <p class="hint">Or choose one already on the website:</p>
          <div class="library">${LIBRARY.map((src) => html`<button type="button" data-src="${src}" aria-label="${src.split('/').pop().replace('.webp', '').replace('-', ' ')}"><img src="${assetUrl(src)}" alt="" loading="lazy"></button>`)}</div>
        </fieldset>
        <div class="dialog-actions"><button class="btn btn-quiet" value="draft">Save as draft</button><button class="btn btn-main" value="published">Publish</button></div>
      </form>
      <div><h3>Preview</h3><article class="preview" id="preview"></article></div>
    </div>`;
  const form = $('#postForm');
  const values = () => {
    const event = form.category.value === 'Event';
    return { category: form.category.value, date: form.date.value, time: event ? form.time.value : '', place: event ? form.place.value.trim() : '' };
  };
  const preview = () => {
    const event = form.category.value === 'Event';
    $('#eventFields').hidden = !event;
    $('#dateLabel').textContent = event ? 'Event date' : 'Date';
    $('#preview').innerHTML = html`${image && html`<img src="${assetUrl(image)}" alt="">`}<p class="preview-meta">${postSummary(values())}</p><h4>${form.title.value || 'Your title'}</h4>${(form.body.value || 'Your text').split(/\n+/).map((t) => html`<p>${t}</p>`)}`;
    $$('.library button', form).forEach((b) => b.setAttribute('aria-pressed', b.dataset.src === image));
  };
  form.addEventListener('input', preview);
  form.upload.addEventListener('change', () => {
    const f = form.upload.files[0];
    if (!f) return;
    const issue = fileProblem(f, true);
    if (issue) { toast(issue, 'bad'); form.upload.value = ''; return; }
    file = f;
    image = URL.createObjectURL(f);
    preview();
  });
  form.addEventListener('click', (e) => {
    const pick = e.target.closest('[data-src]');
    if (pick || e.target.id === 'noPhoto') { image = pick ? pick.dataset.src : ''; file = null; form.upload.value = ''; preview(); }
  });
  $('[data-close]', postEditor).addEventListener('click', () => postEditor.close());
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = e.submitter || $('[value="draft"]', form);
    const status = button.value;
    setBusy(button, 'Saving…');
    try {
      await Store.savePost({ id: post.id, title: form.title.value.trim(), ...values(), body: form.body.value.trim(), status, image: file ? '' : image }, file);
      postEditor.close();
      toast(status === 'published' ? 'Post published' : 'Draft saved');
      refreshView();
    } catch (err) { setBusy(button); handleError(err); }
  });
  preview();
  postEditor.showModal();
}

// ─── Settings ────────────────────────────────────────────────────────────────
async function settings() {
  content.innerHTML = html`
    <h1>Settings</h1>
    <section class="block narrow">
      <h2>Add a staff account</h2>
      <p class="hint">Staff can see every application, set decisions and delete data. Add only people who need this.</p>
      <form id="staffForm" class="stack">
        <label class="field"><span>Name</span><input name="name" required autocomplete="off"></label>
        <label class="field"><span>Email</span><input name="email" type="email" required autocomplete="off"></label>
        <label class="field"><span>Password</span><input name="password" type="password" minlength="8" required autocomplete="new-password"><small>At least 8 characters</small></label>
        <button class="btn btn-main">Add staff account</button>
      </form>
    </section>
    <section class="block narrow danger">
      <h2>Delete all student data</h2>
      <p>For starting a new session from empty. This deletes every student account, every application and every uploaded file. Staff accounts stay. It cannot be undone, so download the applications list first.</p>
      <button class="btn btn-danger" id="deleteAll">Delete all student data</button>
    </section>`;
  $('#staffForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const button = $('button', form);
    setBusy(button, 'Adding…');
    try {
      const v = Object.fromEntries(new FormData(form));
      await Store.addAdmin(v);
      toast(`${v.name} can now sign in`);
      form.reset();
    } catch (err) { handleError(err); } finally { setBusy(button); }
  });
  $('#deleteAll').addEventListener('click', async (e) => {
    const button = e.currentTarget;
    setBusy(button, 'Counting…');
    let s;
    try { s = await Store.dataStats(); } catch (err) { handleError(err); return; } finally { setBusy(button); }
    const yes = await confirmDialog({
      title: 'Delete all student data?', danger: true, confirm: 'Delete everything', typeWord: 'DELETE',
      body: `This removes ${plural(s.students, 'student account')}, ${plural(s.applications, 'application')} and ${plural(s.uploaded_files, 'uploaded file')} for good.`,
    });
    if (!yes) return;
    setBusy(button, 'Deleting…');
    try { await Store.deleteAllData(); toast('All student data deleted'); setWaiting(0); } catch (err) { handleError(err); } finally { setBusy(button); }
  });
}

// ─── Start ───────────────────────────────────────────────────────────────────
// In demo mode the panel opens without a sign-in, since there is nothing real in it.
if (DEMO && !Tokens.get('admin')) Tokens.set('admin', 'demo-admin');
let refreshView = () => {};
if (!Tokens.get('admin')) {
  location.href = signInPage;
} else {
  $('#whoami').textContent = DEMO ? 'Demo admin' : 'Admissions office';
  refreshView = startViews({ overview, applications, students, merit: meritList, news, settings }, 'overview');
  refreshView();
}
