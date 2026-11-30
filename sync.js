// Sync between devices with Firebase (email + password sign-in, Firestore database).
// The app works without this: if Firebase isn't set up or can't load, it just saves on this device.
const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
const App = window.TodoApp;
const box = document.getElementById('syncbox');
const btn = document.getElementById('syncbtn');

const el = (tag, attrs = {}, text) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  return e;
};

async function readConfig() {
  // firebase-config.txt can hold the whole snippet Firebase shows you; we only pick out the values.
  let txt;
  try { txt = await (await fetch('firebase-config.txt', { cache: 'no-cache' })).text(); }
  catch (e) { try { const c = await caches.match('firebase-config.txt'); txt = c ? await c.text() : ''; } catch (e2) { txt = ''; } }
  const cfg = {};
  for (const m of txt.matchAll(/(\w+)\s*:\s*["']([^"']*)["']/g)) cfg[m[1]] = m[2];
  if (!cfg.apiKey || !cfg.projectId || /PASTE/i.test(cfg.apiKey)) return null;
  return cfg;
}

const MSG = {
  'auth/invalid-email': 'That email address doesn’t look right.',
  'auth/missing-password': 'Type a password.',
  'auth/weak-password': 'Use a password of at least 6 characters.',
  'auth/email-already-in-use': 'There’s already an account with this email — tap “Sign in” instead.',
  'auth/invalid-credential': 'Wrong email or password.',
  'auth/wrong-password': 'Wrong email or password.',
  'auth/user-not-found': 'No account with this email yet — tap “Create account”.',
  'auth/too-many-requests': 'Too many tries — wait a few minutes and try again.',
  'auth/network-request-failed': 'No internet connection — try again when you’re online.',
  'auth/operation-not-allowed': 'Email sign-in isn’t switched on in Firebase yet (Authentication → Sign-in method).',
};
const say = e => MSG[e && e.code] || ('Something went wrong' + (e && e.code ? ' (' + e.code + ')' : '') + '.');

(async () => {
  if (!App || !box) return;
  const cfg = await readConfig();
  if (!cfg) return; // sync not set up yet: nothing changes

  let fbApp, fbAuth, fbStore;
  try {
    [fbApp, fbAuth, fbStore] = await Promise.all([
      import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-firestore.js')]);
  } catch (e) {
    App.status('Offline — saved on this device. Sync starts when you’re back online.');
    return;
  }
  const { initializeApp } = fbApp;
  const { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, onAuthStateChanged,
    signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut } = fbAuth;
  const { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, memoryLocalCache,
    collection, doc, setDoc, deleteDoc, onSnapshot, getDocsFromServer, getDocFromServer } = fbStore;

  const app = initializeApp(cfg);
  const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
  let db;
  try { db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
  catch (e) { db = initializeFirestore(app, { localCache: memoryLocalCache() }); }

  let unsubs = [], user = null, mode = 'in';

  function stop() { unsubs.forEach(u => u()); unsubs = []; App.setRemote(null); }

  function draw() {
    box.hidden = false; box.replaceChildren();
    box.append(el('h3', {}, 'Sync'));
    if (user) {
      btn.hidden = true;
      box.append(el('p', {}, 'Signed in as ' + (user.email || 'you') + '. Your list syncs across every device where you sign in with this account.'));
      const out = el('button', { type: 'button', class: 'btn' }, 'Sign out');
      out.onclick = async () => { stop(); try { await signOut(auth); } catch (e) {} };
      box.append(out);
      return;
    }
    btn.hidden = false;
    const f = el('form', { class: 'sync', autocomplete: 'on' });
    f.append(el('p', { class: 'ok' }, mode === 'in'
      ? 'Sign in to keep the same list on your phone and computer.'
      : 'Create an account (any email and a password of 6+ characters). Use the same one on your other devices.'));
    const em = el('input', { type: 'email', name: 'email', placeholder: 'Email', autocomplete: 'email', required: '', 'aria-label': 'Email' });
    const pw = el('input', { type: 'password', name: 'password', placeholder: 'Password', autocomplete: mode === 'in' ? 'current-password' : 'new-password', required: '', 'aria-label': 'Password' });
    const err = el('div', { class: 'err', role: 'alert' });
    const row = el('div', { class: 'edrow' });
    const go = el('button', { type: 'submit', class: 'btn' }, mode === 'in' ? 'Sign in' : 'Create account');
    const sw = el('button', { type: 'button', class: 'link' }, mode === 'in' ? 'New here? Create an account' : 'Have an account? Sign in');
    sw.onclick = () => { mode = mode === 'in' ? 'up' : 'in'; draw(); };
    row.append(go, sw);
    f.append(em, pw, err, row);
    if (mode === 'in') {
      const fp = el('button', { type: 'button', class: 'link' }, 'Forgot password?');
      fp.onclick = async () => {
        if (!em.value) { err.textContent = 'Type your email first, then tap “Forgot password?”.'; return; }
        try { await sendPasswordResetEmail(auth, em.value.trim()); err.textContent = ''; App.status('Password reset email sent — check your inbox.'); }
        catch (e) { err.textContent = say(e); }
      };
      f.append(fp);
    }
    f.onsubmit = async ev => {
      ev.preventDefault(); err.textContent = ''; go.disabled = true;
      try {
        if (mode === 'in') await signInWithEmailAndPassword(auth, em.value.trim(), pw.value);
        else await createUserWithEmailAndPassword(auth, em.value.trim(), pw.value);
      } catch (e) { err.textContent = say(e); }
      go.disabled = false;
    };
    box.append(f);
  }

  async function start(u) {
    stop();
    const tasksCol = collection(db, 'users', u.uid, 'tasks');
    const secRef = doc(db, 'users', u.uid, 'meta', 'sections');
    const ref = id => id === App.SEC ? secRef : doc(tasksCol, id);
    App.status('Connecting…');

    // First sign-in from a device with tasks and an empty cloud: upload what's on this device.
    try {
      const [ts, ss] = await Promise.all([getDocsFromServer(tasksCol), getDocFromServer(secRef)]);
      if (ts.empty && !ss.exists()) {
        const st = App.state();
        setDoc(secRef, { list: st.sections }).catch(() => {});
        st.tasks.forEach(t => setDoc(doc(tasksCol, t.id), App.body(t)).catch(() => {}));
      }
    } catch (e) { /* offline: just use what's cached */ }

    App.setRemote({ doc: id => ({ set: b => setDoc(ref(id), b), delete: () => deleteDoc(ref(id)) }) });

    let first = true;
    unsubs.push(onSnapshot(tasksCol, { includeMetadataChanges: true }, snap => {
      if (first && snap.metadata.fromCache && snap.empty) return; // don't blank the list before the cloud answers
      first = false;
      App.applyRemote({ tasks: snap.docs.map(d => ({ ...d.data(), id: d.id })) });
      App.status(snap.metadata.hasPendingWrites ? 'Syncing…'
        : snap.metadata.fromCache ? 'Offline — changes will sync when you’re back online.'
        : 'Synced across your devices.');
    }, e => App.status('Sync stopped: ' + say(e), 1)));
    unsubs.push(onSnapshot(secRef, s => {
      if (s.exists() && s.data().list) App.applyRemote({ sections: s.data().list });
    }, () => {}));
  }

  onAuthStateChanged(auth, u => {
    user = u; draw();
    if (u) start(u);
    else { stop(); App.status('Saved on this device — sync is off.'); }
  });
})();
