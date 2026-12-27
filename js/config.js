// ─── College settings ────────────────────────────────────────────────────────
// Everything that changes from one college to the next, or one admission season
// to the next, lives here.
const SITE = {
  name: 'Mercy College of Nursing',
  place: 'Suddo, Timergara, Lower Dir, Khyber Pakhtunkhwa',
  whatsapp: '923429671520', // wa.me format: country code, no leading 0
  phoneDisplay: '+92 342 9671520',
  email: 'principal.mcn.edu@gmail.com',

  // Set to false when the season closes: every "Admissions are open" message
  // and Apply button on the public site changes with it.
  admissionsOpen: true,

  // Paste the full page address. A network left empty is not shown at all.
  social: { facebook: '', instagram: '', youtube: '', tiktok: '' },

  programs: {
    BSN: 'BSN Generic Nursing',
    LHV: 'Lady Health Visitor',
  },

  // News and events need these server routes, which the backend does not
  // have yet: GET /posts, and GET/POST/PUT/DELETE under /admin/posts.
  // Events also carry `time` (14:30) and `place`.
  // Until then the public site shows js/posts.js. Set to true once they exist.
  postsApi: false,

  // Allows ?demo=1 (sample data, nothing sent to the server) for presentations.
  demoAllowed: true,
};

// ─── Backend API ─────────────────────────────────────────────────────────────
const API_BASE = 'https://osatechcloud.cloud';

function API(path) {
  return `${API_BASE}/api/mercy${path}`;
}

// ─── Demo mode ───────────────────────────────────────────────────────────────
// Lives in sessionStorage, so it ends when the tab is closed and can never
// leak into a real student's visit.
const DEMO = (() => {
  const flag = new URLSearchParams(location.search).get('demo');
  if (flag === '1') sessionStorage.setItem('mcn_demo', '1');
  if (flag === '0') sessionStorage.removeItem('mcn_demo');
  return SITE.demoAllowed && sessionStorage.getItem('mcn_demo') === '1';
})();

// ─── Sign-in tokens ──────────────────────────────────────────────────────────
// Student and admin tokens are separate so both can be signed in on one browser.
// Demo tokens never touch the real ones.
const tokenStore = DEMO ? sessionStorage : localStorage;
const TOKEN_KEYS = DEMO
  ? { student: 'mcn_demo_token', admin: 'mcn_demo_admin_token' }
  : { student: 'mcn_token', admin: 'mcn_admin_token' };

const Tokens = {
  get: (who) => tokenStore.getItem(TOKEN_KEYS[who]) || '',
  set: (who, token) => { if (token) tokenStore.setItem(TOKEN_KEYS[who], token); },
  clear: (who) => tokenStore.removeItem(TOKEN_KEYS[who]),
};
