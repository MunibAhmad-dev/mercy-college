// Sign in, create account and staff sign in.
const formError = $('#formError');

function wireAuthForm(id, busyText, submit, next) {
  const form = $(id);
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showFormError(formError, '');
    const button = $('.btn-main', form);
    const values = Object.fromEntries(new FormData(form));
    Object.keys(values).forEach((k) => { if (k !== 'password') values[k] = values[k].trim(); });
    try {
      setBusy(button, busyText);
      await submit(values);
      location.href = next;
    } catch (err) {
      setBusy(button);
      showFormError(formError, err.message);
    }
  });
}

wireAuthForm('#signinForm', 'Signing in…', (v) => Store.signIn(v.email, v.password), 'dashboard.html');
wireAuthForm('#adminLoginForm', 'Signing in…', (v) => Store.adminSignIn(v.email, v.password), 'dashboard.html');
wireAuthForm('#signupForm', 'Creating account…', (v) => {
  if (v.cnic.replace(/\D/g, '').length !== 13) throw new Error('A CNIC or B-Form number has 13 digits. Check yours and try again.');
  if (v.phone.replace(/\D/g, '').length < 10) throw new Error('That phone number looks too short. Enter it with the code, like 0342-1234567.');
  return Store.signUp(v);
}, 'dashboard.html');

if ($('#demoOffer')) $('#demoOffer').hidden = !SITE.demoAllowed || DEMO;
