// Student portal.
const signInPage = 'signin.html';
let me = null;
let myApp = null;

const draftKey = () => `mcn_draft_${DEMO ? 'demo_' : ''}${me.id}`;
const loadDraft = () => { try { return JSON.parse(localStorage.getItem(draftKey())) || {}; } catch (e) { return {}; } };
const canEdit = () => !myApp || ['pending', 'under_review'].includes(statusOf(myApp).key);

$('#signOut').addEventListener('click', () => {
  if (me) localStorage.removeItem(draftKey()); // phones are often shared
  Tokens.clear('student');
  location.href = signInPage;
});

// ─── Overview ────────────────────────────────────────────────────────────────
const JOURNEY = ['Account created', 'Form sent', 'Under review', 'Verified', 'Result'];
function journeyStep() { // index of the last finished step
  if (!myApp) return 0;
  return { pending: 1, under_review: 2, verified: 3, allocated: 4, rejected: 4 }[statusOf(myApp).key] ?? 1;
}
function nextStep() {
  const missing = missingDocuments(myApp);
  const program = programName((myApp || {}).program);
  switch (myApp ? statusOf(myApp).key : 'none') {
    case 'none': return { title: 'Next: fill in the admission form', text: 'It takes three short steps. Your answers are kept on this device, so you can stop and come back.', action: Object.keys(loadDraft()).length ? 'Continue the form' : 'Start the form' };
    case 'allocated': return { tone: 'good', title: `You have a seat in ${program}`, text: 'Congratulations. The admissions office will contact you about joining. Bring your original documents when you come.' };
    case 'rejected': return { tone: 'bad', title: 'Your application was not accepted this time', text: 'Contact the admissions office to ask about the reason and your options.' };
    case 'verified': return { title: 'Your documents are verified', text: 'You are ready for the merit list. The result will appear here when it is decided.' };
    default:
      if (missing.length) return { tone: 'warn', title: `Next: add ${plural(missing.length, 'missing document')}`, text: `Your form for ${program} has arrived. The office needs every document before it can verify you.`, action: 'Add documents' };
      return { title: 'Nothing to do right now', text: `Your form for ${program} has arrived, with all the needed documents. The office is checking it.` };
  }
}
function documentRows() {
  return DOCUMENTS.map((d) => {
    const n = documentFiles(myApp, d).length;
    const state = n ? html`<span class="doc-ok">${icon('check')}${d.multiple ? plural(n, 'file') : 'Received'}</span>`
      : html`<span class="${d.needed ? 'doc-missing' : 'doc-optional'}">${d.needed ? 'Missing' : 'Not sent'}</span>`;
    return html`<li><span>${d.label}${!d.needed && html`<small>${d.note}</small>`}</span>${state}</li>`;
  });
}
function overview() {
  const step = journeyStep();
  const next = nextStep();
  const rejected = myApp && statusOf(myApp).key === 'rejected';
  content.innerHTML = html`
    <h1>Assalam o alaikum, ${me.name.split(' ')[0]}</h1>
    <section class="next next-${next.tone || 'plain'}">
      <h2>${next.title}</h2>
      <p>${next.text}</p>
      <div class="next-actions">
        ${next.action && html`<a class="btn btn-main" href="#application">${next.action}</a>`}
        <a class="btn btn-quiet" href="https://wa.me/${SITE.whatsapp}" target="_blank" rel="noopener">Message the office</a>
      </div>
    </section>
    <section class="block">
      <h2>Your progress</h2>
      <ol class="journey">
        ${JOURNEY.map((label, i) => html`<li class="${i <= step ? 'done' : i === step + 1 ? 'now' : ''}" ${i === step + 1 ? html`aria-current="step"` : ''}><i>${i <= step ? icon(rejected && i === 4 ? 'close' : 'check') : i + 1}</i><span>${label}</span></li>`)}
      </ol>
    </section>
    ${myApp && html`<section class="block"><h2>Your documents</h2><ul class="doc-list">${documentRows()}</ul></section>`}`;
}

// ─── Application: summary ────────────────────────────────────────────────────
function summary() {
  const a = myApp;
  const rows = [
    ['Programme', programName(a.program)], ['Name', me.name], ["Father's or guardian's name", a.father_name],
    ['Date of birth', fmtDate(a.dob)], ['Gender', a.gender], ['CNIC or B-Form', a.cnic_number || me.cnic],
    ['Phone', me.phone], ['Email', me.email], ['Address', a.address], ['Qualification', a.qualification],
    ['Matric', a.marks_matric != null ? `${a.marks_matric}%` : ''], ['F.Sc', a.marks_fsc != null ? `${a.marks_fsc}%` : 'Not given'],
  ];
  content.innerHTML = html`
    <div class="page-head">
      <div><h1>My application</h1><p>Sent on ${fmtDate(a.submitted_at)} ${statusOf(a).key === 'pending' ? html`<span class="badge badge-new">Received</span>` : statusBadge(a)}</p></div>
      <div class="page-actions">
        <button class="btn btn-quiet" id="print">${icon('print')}Print</button>
        ${canEdit() && html`<button class="btn btn-main" id="edit">${icon('edit')}Edit or add documents</button>`}
      </div>
    </div>
    ${!canEdit() && html`<p class="note">Your details are checked and locked. To correct something, message the office.</p>`}
    <section class="block summary">
      <img id="myPhoto" alt="Your photo" hidden>
      <dl class="details">${rows.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v || 'Not given'}</dd></div>`)}</dl>
    </section>
    <section class="block"><h2>Documents</h2><div class="files" id="files"></div><ul class="doc-list">${documentRows()}</ul></section>`;
  $('#print').addEventListener('click', () => window.print());
  $('#edit')?.addEventListener('click', () => { applicationForm(); window.scrollTo(0, 0); });
  Store.studentFile(a.profile_picture).then((f) => {
    const img = $('#myPhoto');
    if (f && img) { img.src = f.url; img.hidden = false; }
  });
  showFiles($('#files'), a, Store.studentFile);
}

// ─── Application: form ───────────────────────────────────────────────────────
const QUALIFICATIONS = ['FSc Pre-Medical', 'Matric (Science)', 'FSc Pre-Engineering', 'ICS / ICOM', 'FA', 'Other'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const options = (list, value, empty) => html`${empty && html`<option value="">${empty}</option>`}${list.map((o) => {
  const [v, label] = Array.isArray(o) ? o : [o, o];
  return html`<option value="${v}" ${String(v) === String(value ?? '') ? 'selected' : ''}>${label}</option>`;
})}`;

function applicationForm() {
  const editing = !!myApp;
  const v = editing
    ? { father: myApp.father_name, dob: myApp.dob, gender: myApp.gender, address: myApp.address, qualification: myApp.qualification, program: myApp.program, marksMatric: myApp.marks_matric, marksFsc: myApp.marks_fsc, cnicNumber: myApp.cnic_number }
    : { cnicNumber: me.cnic, ...loadDraft() };
  const [dy, dm, dd] = (v.dob || '').slice(0, 10).split('-').map(Number);
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 41 }, (_, i) => thisYear - 14 - i);
  if (dy && !years.includes(dy)) years.push(dy);

  const upload = (d) => {
    const have = documentFiles(myApp, d).length;
    return html`<div class="upload">
      <div><strong>${d.label}</strong><small>${[d.note, d.multiple && 'Up to 5 files', have && `${plural(have, 'file')} already received`].filter(Boolean).join('. ')}</small><ul class="chosen" data-chosen="${d.field}"></ul></div>
      <label class="btn btn-quiet btn-small">${icon('upload')}<span>${have ? 'Replace' : 'Choose'}</span><input class="sr-only" type="file" name="${d.field}" accept=".jpg,.jpeg,.png,.webp,.pdf" ${d.multiple ? 'multiple' : ''} aria-label="${d.label}"></label>
    </div>`;
  };

  content.innerHTML = html`
    <h1>${editing ? 'Edit your application' : 'Admission form'}</h1>
    <ol class="wizard-steps" id="wizardSteps">${['Your details', 'Education', 'Photo and documents'].map((s, i) => html`<li><button type="button" data-go="${i}">${i + 1}. ${s}</button></li>`)}</ol>
    <p class="form-error" id="formError" role="alert" hidden></p>
    <form id="appForm" class="block wizard" novalidate>
      <fieldset data-step="0">
        <legend>Your details</legend>
        <div class="grid-2">
          <label class="field"><span>Father's or guardian's name</span><input name="father" value="${v.father}" required data-name="your father's or guardian's name"></label>
          <label class="field"><span>CNIC or B-Form number</span><input name="cnicNumber" value="${v.cnicNumber}" inputmode="numeric" placeholder="15302-1234567-1"></label>
          <div class="field" role="group" aria-labelledby="dobLabel"><span id="dobLabel">Date of birth</span>
            <div class="dob">
              <select name="dobDay" aria-label="Day" required data-name="your date of birth">${options(Array.from({ length: 31 }, (_, i) => i + 1), dd, 'Day')}</select>
              <select name="dobMonth" aria-label="Month" required data-name="your date of birth">${options(MONTHS.map((m, i) => [i + 1, m]), dm, 'Month')}</select>
              <select name="dobYear" aria-label="Year" required data-name="your date of birth">${options(years, dy, 'Year')}</select>
            </div></div>
          <label class="field"><span>Gender</span><select name="gender" required data-name="your gender">${options(['Female', 'Male'], v.gender, 'Choose')}</select></label>
          <label class="field span-2"><span>Full address</span><textarea name="address" rows="3" required data-name="your address">${v.address}</textarea><small>House, street, village or town, tehsil and district</small></label>
        </div>
      </fieldset>
      <fieldset data-step="1" hidden>
        <legend>Education</legend>
        <div class="choice-row" role="radiogroup" aria-label="Programme">
          ${[['BSN', 'Bachelor of Science in Nursing, four years'], ['LHV', 'Care of mothers and children']].map(([code, text]) => html`<label class="choice"><input type="radio" name="program" value="${code}" ${v.program === code ? 'checked' : ''} required data-name="a programme"><span><strong>${programName(code)}</strong>${text}</span></label>`)}
        </div>
        <div class="grid-2">
          <label class="field span-2"><span>Last qualification</span><select name="qualification" required data-name="your last qualification">${options(QUALIFICATIONS, v.qualification, 'Choose')}</select></label>
          <label class="field"><span>Matric percentage</span><input name="marksMatric" value="${v.marksMatric}" inputmode="decimal" required data-name="your Matric percentage" data-marks><small>Or type marks as 870/1100 and we work it out</small></label>
          <label class="field"><span>F.Sc percentage</span><input name="marksFsc" value="${v.marksFsc}" inputmode="decimal" data-marks><small>Leave empty if you have not completed F.Sc</small></label>
        </div>
      </fieldset>
      <fieldset data-step="2" hidden>
        <legend>Photo and documents</legend>
        <p class="hint">JPG, PNG or PDF, up to ${MAX_FILE_MB} MB each. Only the photo is needed today. You can come back and add the rest.</p>
        <div class="upload upload-photo">
          <img id="photoPreview" alt="" hidden><span class="photo-empty" id="photoEmpty">${icon('camera')}</span>
          <div><strong>Passport-size photo</strong><small>${editing ? 'Already received. Choose another only to replace it.' : 'A recent photo with your face clearly visible'}</small></div>
          <label class="btn btn-quiet btn-small">${icon('upload')}<span>${editing ? 'Replace' : 'Choose'}</span><input class="sr-only" type="file" name="profilePicture" accept=".jpg,.jpeg,.png,.webp" aria-label="Passport-size photo"></label>
        </div>
        ${DOCUMENTS.map(upload)}
      </fieldset>
      <div class="wizard-actions">
        <button type="button" class="btn btn-quiet" id="back">Back</button>
        <button type="submit" class="btn btn-main" id="forward"></button>
      </div>
    </form>`;

  const form = $('#appForm');
  const errorEl = $('#formError');
  let step = 0;

  const go = (n) => {
    step = n;
    $$('fieldset', form).forEach((f, i) => { f.hidden = i !== n; });
    $$('#wizardSteps button').forEach((b, i) => { if (i === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    $('#back').textContent = n ? 'Back' : 'Cancel';
    $('#forward').textContent = n < 2 ? 'Continue' : editing ? 'Save changes' : 'Send application';
    showFormError(errorEl, '');
  };

  const percent = (raw) => {
    const m = raw.replace(/[%\s]/g, '').match(/^(\d+(?:\.\d+)?)(?:\/(\d+(?:\.\d+)?))?$/);
    if (!m) return NaN;
    return m[2] ? Math.round((m[1] / m[2]) * 10000) / 100 : Number(m[1]);
  };
  const dob = () => {
    const [y, m, d] = [form.dobYear.value, form.dobMonth.value, form.dobDay.value].map(Number);
    if (!y || !m || !d) return '';
    if (new Date(y, m - 1, d).getMonth() !== m - 1) return null; // such as 31 February
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  };

  // Returns { message, input } for the first problem in a step.
  const problem = (n) => {
    const fields = $$(`fieldset[data-step="${n}"] [required]`, form);
    const empty = fields.find((f) => (f.type === 'radio' ? !form.program.value : !f.value.trim()));
    if (empty) return { message: `Enter ${empty.dataset.name}.`.replace('Enter a programme', 'Choose a programme'), input: empty };
    if (n === 0) {
      if (dob() === null) return { message: 'That date of birth does not exist. Check the day and month.', input: form.dobDay };
      const digits = form.cnicNumber.value.replace(/\D/g, '').length;
      if (digits && digits !== 13) return { message: 'A CNIC or B-Form number has 13 digits.', input: form.cnicNumber };
    }
    if (n === 1) {
      const bad = $$('[data-marks]', form).find((f) => f.value.trim() && !(percent(f.value) >= 0 && percent(f.value) <= 100));
      if (bad) return { message: 'Enter marks as a percentage from 0 to 100, or as 870/1100.', input: bad };
    }
    if (n === 2 && !editing && !form.profilePicture.files.length) return { message: 'Choose a passport-size photo to send your application.', input: form.profilePicture };
    return null;
  };
  const stopAt = (n) => {
    const p = problem(n);
    if (!p) return false;
    go(n);
    showFormError(errorEl, p.message);
    p.input.focus({ preventScroll: true });
    return true;
  };

  form.cnicNumber.addEventListener('input', (e) => { e.target.value = formatCnic(e.target.value); });
  $$('[data-marks]', form).forEach((f) => f.addEventListener('change', () => {
    const p = percent(f.value);
    if (!isNaN(p)) f.value = p;
  }));

  // Keep typed answers on this device until the form is sent.
  if (!editing) {
    form.addEventListener('input', () => {
      const d = {};
      ['father', 'cnicNumber', 'gender', 'address', 'program', 'qualification', 'marksMatric', 'marksFsc'].forEach((k) => { if (form[k].value) d[k] = form[k].value; });
      if (dob()) d.dob = dob();
      localStorage.setItem(draftKey(), JSON.stringify(d));
    });
  }

  form.addEventListener('change', (e) => {
    const input = e.target;
    if (input.type !== 'file') return;
    const isPhoto = input.name === 'profilePicture';
    const files = Array.from(input.files);
    const issue = files.map((f) => fileProblem(f, isPhoto)).find(Boolean) || (files.length > 5 ? 'Choose up to 5 files.' : '');
    if (issue) { input.value = ''; toast(issue, 'bad'); }
    if (isPhoto) {
      const file = input.files[0];
      $('#photoPreview').hidden = !file;
      $('#photoEmpty').hidden = !!file;
      if (file) $('#photoPreview').src = URL.createObjectURL(file);
    } else {
      $(`[data-chosen="${input.name}"]`, form).innerHTML = Array.from(input.files).map((f) => html`<li>${icon('check')}${f.name}</li>`).join('');
    }
  });

  $('#wizardSteps').addEventListener('click', (e) => {
    const n = Number(e.target.dataset.go);
    if (!e.target.dataset.go) return;
    for (let i = 0; i < n; i++) if (stopAt(i)) return;
    go(n);
  });
  $('#back').addEventListener('click', () => {
    if (step) go(step - 1);
    else if (editing) summary();
    else location.hash = 'overview';
    window.scrollTo(0, 0);
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (stopAt(step)) return;
    if (step < 2) { go(step + 1); window.scrollTo(0, 0); return; }
    for (let i = 0; i < 2; i++) if (stopAt(i)) return;

    const marks = (f) => (f.value.trim() ? percent(f.value) : '');
    const fields = {
      father: form.father.value.trim(), dob: dob(), gender: form.gender.value, address: form.address.value.trim(),
      qualification: form.qualification.value, program: form.program.value,
      marksMatric: marks(form.marksMatric), marksFsc: marks(form.marksFsc), cnicNumber: form.cnicNumber.value.trim(),
    };
    const files = {};
    ['profilePicture', ...DOCUMENTS.map((d) => d.field)].forEach((k) => { files[k] = Array.from(form[k].files); });
    const button = $('#forward');
    try {
      setBusy(button, editing ? 'Saving…' : 'Sending…');
      myApp = await Store.submitApplication(fields, files);
      localStorage.removeItem(draftKey());
      toast(editing ? 'Changes saved' : 'Application sent');
      if (editing) { summary(); window.scrollTo(0, 0); } else location.hash = 'overview';
    } catch (err) {
      setBusy(button);
      if (err.status === 401) { location.href = signInPage; return; }
      showFormError(errorEl, err.message);
    }
  });
  go(0);
}

// ─── Account ─────────────────────────────────────────────────────────────────
function account() {
  content.innerHTML = html`
    <h1>Account</h1>
    <section class="block">
      <dl class="details">${[['Name', me.name], ['CNIC or B-Form', me.cnic], ['Phone', me.phone], ['Email', me.email], ['Joined', fmtDate(me.created_at)]].map(([k, v]) => html`<div><dt>${k}</dt><dd>${v || 'Not given'}</dd></div>`)}</dl>
    </section>
    <p class="note">To change these details or your password, <a href="https://wa.me/${SITE.whatsapp}" target="_blank" rel="noopener">message the office on WhatsApp</a>.</p>`;
}

// ─── Start ───────────────────────────────────────────────────────────────────
if (!Tokens.get('student')) {
  location.href = signInPage;
} else {
  const load = async () => {
    if (!me) {
      me = await Store.me();
      myApp = await Store.application();
      $('#whoami').textContent = me.name;
    }
  };
  startViews({
    overview: async (current) => { await load(); if (current()) overview(); },
    application: async (current) => { await load(); if (current()) (myApp ? summary() : applicationForm()); },
    account: async (current) => { await load(); if (current()) account(); },
  }, 'overview')();
}
