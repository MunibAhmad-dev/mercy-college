// Data layer. Every method returns a Promise. In demo mode the same calls are
// answered by js/demo.js in the browser and never reach the server.

class ApiError extends Error {
  constructor(message, status = 0) { super(message); this.status = status; }
}

async function apiRequest(path, { method = 'GET', body, who, isForm = false, query, headers = {} } = {}) {
  const params = new URLSearchParams(
    Object.entries(query || {}).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  );
  const token = who ? Tokens.get(who) : '';

  if (DEMO) return DemoApi.handle(path, { method, body, token, params });

  const all = { ...headers };
  if (token) all.Authorization = `Bearer ${token}`;
  if (body && !isForm) all['Content-Type'] = 'application/json';

  let res;
  try {
    const qs = params.toString();
    res = await fetch(API(path) + (qs ? `?${qs}` : ''), {
      method,
      headers: all,
      body: body && !isForm ? JSON.stringify(body) : body,
    });
  } catch (err) {
    throw new ApiError("Can't reach the server. Check your internet connection and try again.");
  }

  let json = null;
  try { json = await res.json(); } catch (e) { /* not JSON */ }

  if (!res.ok || (json && json.success === false)) {
    if (res.status === 401 && who) Tokens.clear(who);
    throw new ApiError((json && (json.error || json.message)) || `The server answered with an error (${res.status}). Try again in a moment.`, res.status);
  }
  return json || {};
}

// Uploaded files need the sign-in token, so an <img src> can't load them
// directly. Returns { url, isImage, filename }, or null if unavailable.
async function protectedFile(filename, who) {
  if (!filename) return null;
  try {
    let blob;
    if (DEMO) {
      blob = await DemoApi.file(filename);
    } else {
      const res = await fetch(API(`/uploads/${encodeURIComponent(filename)}`), {
        headers: { Authorization: `Bearer ${Tokens.get(who)}` },
      });
      if (!res.ok) return null;
      blob = await res.blob();
    }
    return { url: URL.createObjectURL(blob), isImage: blob.type.startsWith('image/'), filename };
  } catch (e) {
    return null;
  }
}

const toForm = (fields, files = {}) => {
  const fd = new FormData();
  Object.entries(fields).forEach(([k, v]) => { if (v !== undefined && v !== null) fd.append(k, v); });
  Object.entries(files).forEach(([k, list]) => (list || []).forEach((f) => fd.append(k, f)));
  return fd;
};

const Store = {
  // ── Student ────────────────────────────────────────────────────────────────
  async signUp(details) {
    const json = await apiRequest('/auth/register', { method: 'POST', body: details });
    Tokens.set('student', json.token);
    return json.user;
  },
  async signIn(email, password) {
    const json = await apiRequest('/auth/login', { method: 'POST', body: { email, password } });
    Tokens.set('student', json.token);
    return json.user;
  },
  async me() {
    return (await apiRequest('/student/me', { who: 'student' })).data;
  },
  async application() {
    return (await apiRequest('/student/application', { who: 'student' })).data || null;
  },
  // Creates the application, or updates it. Files not chosen again are kept.
  async submitApplication(fields, files) {
    return (await apiRequest('/student/application', { method: 'POST', body: toForm(fields, files), isForm: true, who: 'student' })).data;
  },
  studentFile: (filename) => protectedFile(filename, 'student'),

  // ── Posts ──────────────────────────────────────────────────────────────────
  async posts() {
    if (!DEMO && !SITE.postsApi) return STARTER_POSTS;
    return (await apiRequest('/posts')).data || [];
  },
  postsReady: () => DEMO || SITE.postsApi,
  async adminPosts() {
    return (await apiRequest('/admin/posts', { who: 'admin' })).data || [];
  },
  async savePost(post, imageFile) {
    const { id, ...fields } = post;
    return (await apiRequest(id ? `/admin/posts/${id}` : '/admin/posts', {
      method: id ? 'PUT' : 'POST', body: toForm(fields, { imageFile: imageFile ? [imageFile] : [] }), isForm: true, who: 'admin',
    })).data;
  },
  deletePost: (id) => apiRequest(`/admin/posts/${id}`, { method: 'DELETE', who: 'admin' }),

  // ── Admin ──────────────────────────────────────────────────────────────────
  async adminSignIn(email, password) {
    const json = await apiRequest('/auth/admin-login', { method: 'POST', body: { email, password } });
    Tokens.set('admin', json.token);
    return json.user;
  },
  async stats() {
    return (await apiRequest('/admin/stats', { who: 'admin' })).data;
  },
  // One page of applications plus the total. The server caps a page at 200.
  async applications({ status, program, search, limit = 25, offset = 0 } = {}) {
    const json = await apiRequest('/admin/applications', { who: 'admin', query: { status, program, search, limit, offset } });
    const items = json.data || [];
    return { items, total: json.total ?? items.length };
  },
  // Every application matching the filters, page by page.
  async allApplications(filters = {}) {
    const out = [];
    for (;;) {
      const { items, total } = await Store.applications({ ...filters, limit: 200, offset: out.length });
      out.push(...items);
      if (!items.length || out.length >= total) return out;
    }
  },
  async applicationById(id) {
    return (await apiRequest(`/admin/applications/${id}`, { who: 'admin' })).data;
  },
  async setStatus(id, status, note) {
    return (await apiRequest(`/admin/applications/${id}/status`, { method: 'PUT', body: { status, admin_note: note }, who: 'admin' })).data;
  },
  async statusHistory(id) {
    return (await apiRequest(`/admin/applications/${id}/status-history`, { who: 'admin' })).data || [];
  },
  async students({ search = '', limit = 25, offset = 0 } = {}) {
    const json = await apiRequest('/admin/students', { who: 'admin', query: { search, limit, offset } });
    const items = json.data || [];
    return { items, total: json.total ?? items.length };
  },
  resetPassword: (userId, password) => apiRequest(`/admin/students/${userId}/reset-password`, {
    method: 'POST', body: { new_password: password }, who: 'admin',
  }),
  async meritList(program, seats) {
    return (await apiRequest('/admin/merit-list', { who: 'admin', query: { program, seats } })).data || [];
  },
  adminFile: (filename) => protectedFile(filename, 'admin'),
  addAdmin: (details) => apiRequest('/admin/users', { method: 'POST', body: details, who: 'admin' }),
  async dataStats() {
    return (await apiRequest('/admin/data/stats', { who: 'admin' })).data;
  },
  deleteAllData: () => apiRequest('/admin/data', { method: 'DELETE', who: 'admin', headers: { 'x-confirm-delete': 'DELETE_ALL_MERCY' } }),
};
