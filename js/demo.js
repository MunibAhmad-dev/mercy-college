// Demo backend: answers the same requests as the real server, from sample data
// kept in this browser tab. Every person in here is invented.
const DemoApi = (() => {
  if (!DEMO) return null;

  const KEY = 'mcn_demo_db';
  const DAY = 86400000;

  // ── Sample data ────────────────────────────────────────────────────────────
  const PEOPLE = [
    ['Hina Gul', 'Female'], ['Sana Bibi', 'Female'], ['Adnan Yousaf', 'Male'], ['Bilal Ahmad', 'Male'],
    ['Maryam Noor', 'Female'], ['Zeeshan Ali', 'Male'], ['Nadia Rehman', 'Female'], ['Kashif Ullah', 'Male'],
    ['Rabia Karim', 'Female'], ['Usama Jan', 'Male'], ['Shazia Begum', 'Female'], ['Fahad Hussain', 'Male'],
    ['Laiba Shah', 'Female'], ['Waqas Khan', 'Male'], ['Amina Zahir', 'Female'], ['Ihtisham Haq', 'Male'],
    ['Saima Akbar', 'Female'], ['Noman Saeed', 'Male'], ['Gulalai Afridi', 'Female'], ['Haris Mehmood', 'Male'],
    ['Asma Wahab', 'Female'], ['Junaid Iqbal', 'Male'], ['Fatima Sher', 'Female'], ['Tariq Aziz Khan', 'Male'],
    ['Mehwish Anwar', 'Female'], ['Sajid Rahim', 'Male'], ['Kainat Umar', 'Female'], ['Danish Farooq', 'Male'],
    ['Iqra Hameed', 'Female'], ['Shahzad Gul', 'Male'], ['Palwasha Khan', 'Female'], ['Yasin Habib', 'Male'],
    ['Bushra Nawaz', 'Female'], ['Aizaz Malik', 'Male'],
  ];
  const FATHERS = ['Abdul Wahab', 'Gul Zaman', 'Fazal Karim', 'Rehmat Ullah', 'Sher Bahadar'];
  const TOWNS = ['Timergara', 'Balambat', 'Khall', 'Munda', 'Samar Bagh', 'Chakdara', 'Talash', 'Lal Qila'];
  const FLOW = ['pending', 'pending', 'under_review', 'verified', 'verified', 'verified', 'allocated', 'rejected'];

  function seed() {
    const now = Date.now();
    const users = [{ id: 1, name: 'Sample Student', cnic: '00000-0000001-0', phone: '0300-0000001', email: 'student@example.com', created_at: new Date(now - DAY).toISOString() }];
    const apps = [];
    const logs = [];
    PEOPLE.forEach(([name, gender], i) => {
      const id = i + 2;
      const n = String(id).padStart(7, '0');
      const age = i * 1.55 + ((i * 7) % 5) * 0.4 + 0.2; // days ago, spread over about eight weeks
      users.push({
        id, name, cnic: `00000-${n}-0`, phone: `0300-${n}`,
        email: `${name.toLowerCase().replace(/\s+/g, '.')}@example.com`,
        created_at: new Date(now - (age + 0.6) * DAY).toISOString(),
      });
      if (i % 11 === 5) return; // registered, never applied
      // Newer applications are still new; older ones have moved along.
      const status = i < 5 ? 'pending' : FLOW[(i * 3 + 2) % FLOW.length];
      const program = gender === 'Female' && i % 3 !== 0 ? 'LHV' : 'BSN';
      const file = (doc, skip) => (i % skip === 1 ? null : `sample__${doc}__${id}.svg`);
      apps.push({
        id: 100 + id, user_id: id, father_name: FATHERS[i % FATHERS.length],
        dob: `${2004 + (i % 4)}-${String((i % 12) + 1).padStart(2, '0')}-${String((i * 5) % 27 + 1).padStart(2, '0')}`,
        gender, address: `${TOWNS[i % TOWNS.length]}, Lower Dir`, qualification: 'FSc Pre-Medical', program,
        marks_matric: 62 + ((i * 13) % 31), marks_fsc: program === 'LHV' && i % 2 ? null : 58 + ((i * 11 + 9) % 35),
        cnic_number: `00000-${n}-0`,
        profile_picture: `sample__Photo__${id}.svg`,
        cnic_front: file('CNIC front', 6), cnic_back: file('CNIC back', 6), domicile_doc: file('Domicile', 5),
        matric_docs: i % 9 === 1 ? null : JSON.stringify([`sample__Matric DMC__${id}.svg`, `sample__Matric certificate__${id}.svg`]),
        fsc_docs: program === 'LHV' && i % 2 ? null : JSON.stringify([`sample__FSc DMC__${id}.svg`]),
        kmu_cat_doc: program === 'BSN' ? file('KMU CAT result', 4) : null,
        status, admin_note: '', submitted_at: new Date(now - age * DAY).toISOString(),
      });
      const path = { under_review: ['under_review'], verified: ['under_review', 'verified'], allocated: ['under_review', 'verified', 'allocated'], rejected: ['under_review', 'rejected'] }[status] || [];
      let from = 'pending';
      path.forEach((to, k) => {
        logs.push({ id: logs.length + 1, application_id: 100 + id, from_status: from, to_status: to, admin_note: '', changed_at: new Date(now - age * DAY * (1 - (k + 1) / 5)).toISOString() });
        from = to;
      });
    });
    const posts = STARTER_POSTS.map((p, i) => ({ ...p, status: 'published', date: isoDay(new Date(now - (i * 9 + 3) * DAY)) }));
    posts.unshift({ id: 9, title: 'Sample notice: bring original documents', category: 'Notice', image: '', status: 'draft', date: isoDay(), body: 'This is a draft. Only the admin panel shows it until you publish it.' });
    const event = (id, inDays, time, place, title, image, body) => ({ id, title, category: 'Event', image, status: 'published', date: isoDay(new Date(now + inDays * DAY)), time, place, body });
    posts.push(
      event(10, 9, '10:00', 'College campus', 'Open day for new applicants', 'img/site/campus.webp', 'Come with your family, see the labs and ask about admission.\n\nStaff will be there to check your documents and help you fill in the online form. Bring your originals and one set of copies.'),
      event(11, 20, '09:30', 'Skills lab', 'Blood donation camp', 'img/site/skills-lab.webp', 'Students and staff are invited to give blood.\n\nEat breakfast before you come and bring your CNIC.'),
      event(12, 34, '11:00', 'Lecture hall', 'Welcome ceremony for first-year students', 'img/site/lecture-hall.webp', 'New students meet their teachers, collect their timetable and tour the college.\n\nParents are welcome.'),
      event(13, -12, '10:30', 'Skills lab', 'First aid workshop', 'img/site/manikin.webp', 'Second-year students showed new students how to check a patient, call for help and begin chest compressions on the manikin.'),
    );
    return { users, apps, logs, posts, files: {}, next: 1000 };
  }

  let db = JSON.parse(sessionStorage.getItem(KEY) || 'null') || seed();
  const save = () => {
    try { sessionStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* tab storage full: keep going in memory */ }
  };
  save();

  // ── Files ──────────────────────────────────────────────────────────────────
  // Photos are shrunk so they fit in tab storage. PDFs become a placeholder.
  async function storeFile(file, max = 700) {
    const name = `${db.next++}-${file.name}`;
    if (file.type.startsWith('image/')) {
      const bmp = await createImageBitmap(file);
      const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k);
      c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      db.files[name] = c.toDataURL('image/jpeg', 0.72);
    }
    return name;
  }

  async function file(name) {
    if (db.files[name]) return (await fetch(db.files[name])).blob();
    const [, label = name, id = '0'] = name.replace(/\.svg$/, '').split('__');
    const user = db.users.find((u) => u.id === Number(id));
    const safe = (s) => String(s).replace(/[&<>"]/g, '');
    const svg = label === 'Photo'
      ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 360" width="300" height="360"><rect width="300" height="360" fill="hsl(${(id * 47) % 360} 32% 82%)"/><circle cx="150" cy="140" r="62" fill="hsl(${(id * 47) % 360} 28% 58%)"/><path d="M30 360c8-100 60-132 120-132s112 32 120 132z" fill="hsl(${(id * 47) % 360} 28% 58%)"/></svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" width="600" height="400"><rect width="600" height="400" fill="#eef4fc"/><rect x="24" y="24" width="552" height="352" fill="#fff" stroke="#b9cbe4" stroke-width="2"/><g font-family="sans-serif" fill="#17247f"><text x="56" y="92" font-size="34" font-weight="700">${safe(label)}</text><text x="56" y="136" font-size="24">${safe(user ? user.name : '')}</text><text x="56" y="340" font-size="22" fill="#5a6785">Sample document for demonstration</text></g><g fill="#d6e2f2"><rect x="56" y="176" width="420" height="14"/><rect x="56" y="208" width="360" height="14"/><rect x="56" y="240" width="390" height="14"/></g></svg>`;
    return new Blob([svg], { type: 'image/svg+xml' });
  }

  // ── Requests ───────────────────────────────────────────────────────────────
  const fail = (status, message) => { throw new ApiError(message, status); };
  const publicUser = ({ id, name, cnic, phone, email, created_at }) => ({ id, name, cnic, phone, email, created_at });
  const withUser = (a) => ({ ...a, user: publicUser(db.users.find((u) => u.id === a.user_id)) });
  const has = (text, q) => String(text || '').toLowerCase().includes(q);
  const page = (list, p, def) => {
    const limit = Number(p.get('limit') || def);
    const offset = Number(p.get('offset') || 0);
    return { success: true, data: list.slice(offset, offset + limit), total: list.length };
  };

  async function handle(path, { method, body, token, params }) {
    await new Promise((r) => setTimeout(r, 140)); // so loading states are visible
    const route = `${method} ${path}`;
    const id = Number((path.match(/\/(\d+)/) || [])[1]);

    if (route === 'POST /auth/register') {
      if (db.users.some((u) => u.email === body.email.toLowerCase())) fail(409, 'Email already registered');
      if (db.users.some((u) => u.cnic === body.cnic)) fail(409, 'CNIC already registered');
      const user = { id: db.next++, name: body.name, cnic: body.cnic, phone: body.phone, email: body.email.toLowerCase(), created_at: new Date().toISOString() };
      db.users.push(user);
      save();
      return { token: `demo-student-${user.id}`, user: publicUser(user) };
    }
    if (route === 'POST /auth/login') {
      // The demo does not store passwords, so any known sample email signs in.
      const user = db.users.find((u) => u.email === body.email.toLowerCase());
      if (!user) fail(401, 'Invalid email or password');
      return { token: `demo-student-${user.id}`, user: publicUser(user) };
    }
    if (route === 'POST /auth/admin-login') return { token: 'demo-admin', user: { name: 'Demo admin' } };
    if (route === 'GET /posts') return { data: db.posts.filter((p) => p.status === 'published').sort((a, b) => b.date.localeCompare(a.date)) };

    if (path.startsWith('/student/')) {
      const user = db.users.find((u) => `demo-student-${u.id}` === token);
      if (!user) { Tokens.clear('student'); fail(401, 'Please sign in again'); }
      if (route === 'GET /student/me') return { data: publicUser(user) };
      const existing = db.apps.find((a) => a.user_id === user.id);
      if (route === 'GET /student/application') return { data: existing || null };
      if (route === 'POST /student/application') {
        const get = (k) => (body.get(k) || '').toString().trim();
        const up = async (k) => Promise.all(body.getAll(k).map((f) => storeFile(f)));
        const one = async (k, old) => (await up(k))[0] || old || null;
        const many = async (k, old) => { const l = await up(k); return l.length ? JSON.stringify(l) : old || null; };
        const e = existing || {};
        const app = {
          id: e.id || db.next++, user_id: user.id, father_name: get('father'), dob: get('dob'), gender: get('gender'),
          address: get('address'), qualification: get('qualification'), program: get('program'),
          marks_matric: parseFloat(get('marksMatric')), marks_fsc: get('marksFsc') ? parseFloat(get('marksFsc')) : null,
          cnic_number: get('cnicNumber'),
          profile_picture: await one('profilePicture', e.profile_picture),
          cnic_front: await one('cnicFront', e.cnic_front), cnic_back: await one('cnicBack', e.cnic_back),
          domicile_doc: await one('domicile', e.domicile_doc),
          matric_docs: await many('matricDocs', e.matric_docs), fsc_docs: await many('fscDocs', e.fsc_docs),
          kmu_cat_doc: await one('kmuCat', e.kmu_cat_doc),
          status: e.status || 'pending', admin_note: e.admin_note || '', submitted_at: e.submitted_at || new Date().toISOString(),
        };
        db.apps = [app, ...db.apps.filter((a) => a.user_id !== user.id)];
        save();
        return { data: app };
      }
    }

    if (path.startsWith('/admin/')) {
      if (token !== 'demo-admin') { Tokens.clear('admin'); fail(401, 'Please sign in again'); }
      const count = (s) => db.apps.filter((a) => a.status === s).length;

      if (route === 'GET /admin/stats') {
        return { data: { total: db.apps.length, pending: count('pending'), under_review: count('under_review'), verified: count('verified'), rejected: count('rejected'), allocated: count('allocated'), total_students: db.users.length } };
      }
      if (route === 'GET /admin/applications') {
        const q = (params.get('search') || '').toLowerCase();
        const list = db.apps.map(withUser)
          .filter((a) => (!params.get('status') || a.status === params.get('status'))
            && (!params.get('program') || a.program === params.get('program'))
            && (!q || has(a.user.name, q) || has(a.user.cnic, q) || has(a.user.email, q)))
          .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));
        return page(list, params, 50);
      }
      if (path.startsWith('/admin/applications/')) {
        const app = db.apps.find((a) => a.id === id);
        if (!app) fail(404, 'Application not found');
        if (path.endsWith('/status-history')) return { data: db.logs.filter((l) => l.application_id === id).sort((a, b) => b.changed_at.localeCompare(a.changed_at)) };
        if (method === 'PUT') {
          if (!STATUSES[body.status]) fail(400, 'Unknown status');
          db.logs.push({ id: db.next++, application_id: id, from_status: app.status, to_status: body.status, admin_note: body.admin_note || '', changed_at: new Date().toISOString() });
          app.status = body.status;
          if (body.admin_note !== undefined) app.admin_note = body.admin_note;
          save();
          return { data: app };
        }
        return { data: withUser(app) };
      }
      if (route === 'GET /admin/students') {
        const q = (params.get('search') || '').toLowerCase();
        const list = db.users
          .filter((u) => !q || has(u.name, q) || has(u.cnic, q) || has(u.email, q) || has(u.phone, q))
          .sort((a, b) => b.created_at.localeCompare(a.created_at))
          .map((u) => ({ ...publicUser(u), application: db.apps.find((a) => a.user_id === u.id) || null }));
        return page(list, params, 100);
      }
      if (path.endsWith('/reset-password')) return { message: 'Password updated' };
      if (route === 'GET /admin/merit-list') {
        const seats = Math.max(1, Number(params.get('seats')) || 30);
        const ranked = db.apps.filter((a) => a.program === params.get('program') && a.status === 'verified').map(withUser)
          .map((a) => ({ a, score: a.marks_fsc != null ? a.marks_fsc * 0.6 + a.marks_matric * 0.4 : a.marks_matric }))
          .sort((x, y) => y.score - x.score)
          .map(({ a, score }, i) => ({ rank: i + 1, status: i < seats ? 'Selected' : 'Waiting', name: a.user.name, cnic: a.user.cnic, phone: a.user.phone, program: a.program, marks_matric: a.marks_matric, marks_fsc: a.marks_fsc, score: Math.round(score * 100) / 100, application_id: a.id }));
        return { data: ranked };
      }
      if (path.startsWith('/admin/posts')) {
        if (method === 'GET') return { data: [...db.posts].sort((a, b) => b.date.localeCompare(a.date)) };
        if (method === 'DELETE') { db.posts = db.posts.filter((p) => p.id !== id); save(); return {}; }
        const post = db.posts.find((p) => p.id === id) || { id: db.next++ };
        ['title', 'category', 'body', 'date', 'time', 'place', 'status', 'image'].forEach((k) => { post[k] = (body.get(k) || '').toString(); });
        const upload = body.get('imageFile');
        if (upload && upload.size) post.image = db.files[await storeFile(upload, 1000)];
        if (!db.posts.includes(post)) db.posts.push(post);
        save();
        return { data: post };
      }
      if (route === 'POST /admin/users') return { data: { name: body.name, email: body.email } };
      if (route === 'GET /admin/data/stats') return { data: { applications: db.apps.length, students: db.users.length, admins: 1, uploaded_files: db.apps.length * 6 } };
      if (route === 'DELETE /admin/data') { db.apps = []; db.logs = []; db.users = []; save(); return {}; }
    }
    return fail(404, 'Not available in the demo');
  }

  return { handle, file, reset() { sessionStorage.removeItem(KEY); db = seed(); save(); } };
})();
