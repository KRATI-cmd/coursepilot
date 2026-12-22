/* Login gate. Login ID + password.
   - Cloud mode (Supabase configured in config.js): real authentication. A login ID without "@" is stored as <id>@preppulse.app.
   - Local mode (no cloud): a device lock. The password is hashed (PBKDF2) and kept in this browser. It keeps casual users out of the app,
     but it is NOT real security: anyone with access to the browser profile can read its data. */
const LOCAL_KEY = "pp.local", SESS_KEY = "pp.session", FAIL_KEY = "pp.fail";
const authCloud = () => syncReady();
const ID_OK = /^[A-Za-z0-9._-]{3,32}$/;
const toEmail = id => (id.includes("@") ? id : id.toLowerCase() + "@preppulse.app");
const shortId = e => (e || "").replace(/@preppulse\.app$/, "");

const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function pbkdf(pw, salt, iters) {
  if (!(window.crypto && crypto.subtle)) throw new Error("Secure login needs HTTPS (or localhost).");
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
  return b64(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iters }, k, 256));
}
const localCred = () => { try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || "null"); } catch (e) { return null; } };
async function localCreate(id, pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iters = 150000;
  localStorage.setItem(LOCAL_KEY, JSON.stringify({ id, salt: b64(salt), hash: await pbkdf(pw, salt, iters), iters }));
}
async function localCheck(id, pw) {
  const c = localCred(); if (!c) return false;
  const h = await pbkdf(pw, unb64(c.salt), c.iters);
  let diff = h.length ^ c.hash.length; for (let i = 0; i < h.length; i++) diff |= h.charCodeAt(i) ^ (c.hash.charCodeAt(i) || 0);
  return diff === 0 && c.id.toLowerCase() === id.toLowerCase();
}
const failState = () => { try { return JSON.parse(localStorage.getItem(FAIL_KEY) || "{}"); } catch (e) { return {}; } };

function setSession(id, keep) {
  const s = JSON.stringify({ id, until: Date.now() + 30 * 864e5 });
  sessionStorage.removeItem(SESS_KEY); localStorage.removeItem(SESS_KEY);
  (keep ? localStorage : sessionStorage).setItem(SESS_KEY, s);
}
function readSession() {
  for (const st of [sessionStorage, localStorage]) { try { const s = JSON.parse(st.getItem(SESS_KEY) || "null"); if (s && s.until > Date.now()) return s; } catch (e) { /* ignore */ } }
  return null;
}
const authUser = () => authCloud() ? (syncAuth ? shortId(syncAuth.user.email) : null) : (() => { const s = readSession(), c = localCred(); return s && c && s.id.toLowerCase() === c.id.toLowerCase() ? c.id : null; })();
const authOk = () => !!authUser();

async function authLogout() {
  window.__noSave = true;
  if (authCloud()) {
    try { window.__noSave = false; await syncNow(); window.__noSave = true; } catch (e) { /* offline */ }
    if (sy.status !== "ok" && !confirm("Your latest changes couldn't be uploaded (offline?). Log out anyway? Unsynced changes on this device will be lost.")) { window.__noSave = false; return; }
    syncLogout(); localStorage.removeItem(KEY);          /* remove this device's copy so the next person starts clean */
    sessionStorage.removeItem(SESS_KEY); location.hash = "#/"; location.reload();
  } else { window.__noSave = false; sessionStorage.removeItem(SESS_KEY); localStorage.removeItem(SESS_KEY); updateWho(); go(); }
}
function updateWho() {
  const b = document.getElementById("who"), u = authUser(); if (!b) return;
  b.hidden = !u; if (u) { b.textContent = "👤 " + u + " · Log out"; b.title = authCloud() ? "Signed in with your cloud account" : "Local device lock"; }
}

function viewLogin(m, mode) {
  const cloud = authCloud(), hasLocal = !!localCred();
  mode = mode || (cloud || hasLocal ? "in" : "up");
  const up = mode === "up";
  m.innerHTML = `<div class="auth"><div class="authcard"><div class="authlogo">⚡</div><h1>PrepPulse</h1>
    <p class="muted">${up ? "Create your login to get started" : "Welcome back. Log in to continue"}</p>
    <label>Login ID<input id="aid" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="${cloud ? "yourname or you@email.com" : "e.g. krati"}"></label>
    <label>Password<div class="pw"><input id="apw" type="password" autocomplete="${up ? "new-password" : "current-password"}" placeholder="${up ? "At least 6 characters" : ""}"><button type="button" class="eye" id="eye" title="Show / hide">👁</button></div></label>
    ${up ? '<label>Confirm password<input id="apw2" type="password" autocomplete="new-password"></label>' : ""}
    <label class="sw"><input type="checkbox" id="akeep" checked> Keep me signed in on this device</label>
    <button class="btn wide" id="agoBtn">${up ? "Create account" : "Log in"}</button><p id="amsg" class="warn small" role="alert"></p>
    <p class="small">${up ? `Already have an account? <a href="javascript:void 0" id="aswap">Log in</a>` : `${cloud || !hasLocal ? "New here?" : "Forgot your login? You can only reset it by clearing site data."} ${cloud || !hasLocal ? `<a href="javascript:void 0" id="aswap">Create account</a>` : ""}`}</p>
    <p class="muted small">${cloud ? "☁️ Your account syncs your progress across devices." : "🔒 Everything works on this device without cloud sync, including doubts, the tutor, notes and quizzes. Cloud sync is optional and only needed to share progress between devices."}</p></div></div>`;
  const msg = t => { $("#amsg").textContent = t; };
  $("#eye").onclick = () => { const i = $("#apw"); i.type = i.type === "password" ? "text" : "password"; };
  const sw = $("#aswap"); if (sw) sw.onclick = () => viewLogin(m, up ? "in" : "up");
  const submit = async () => {
    const id = $("#aid").value.trim(), pw = $("#apw").value, keep = $("#akeep").checked;
    if (!(ID_OK.test(id) || /^\S+@\S+\.\S+$/.test(id))) return msg("Login ID: 3–32 letters, numbers, dot, dash or underscore (or a valid email).");
    if (pw.length < 6) return msg("Password must be at least 6 characters.");
    if (up && pw !== $("#apw2").value) return msg("The two passwords don't match.");
    const btn = $("#agoBtn"); btn.disabled = true; btn.textContent = "Please wait…"; msg("");
    try {
      if (cloud) {
        await syncAuthCall(up ? "up" : "in", toEmail(id), pw);
        sy.status = "idle"; syncBoot(); syncNow();
      } else if (up) {
        if (hasLocal && !confirm("An account already exists on this device. Replace it?")) { btn.disabled = false; btn.textContent = "Create account"; return; }
        await localCreate(id, pw); setSession(id, keep);
      } else {
        const f = failState(); if (f.until && f.until > Date.now()) throw new Error(`Too many attempts. Try again in ${Math.ceil((f.until - Date.now()) / 1000)} s.`);
        if (!(await localCheck(id, pw))) { const n = (f.n || 0) + 1; localStorage.setItem(FAIL_KEY, JSON.stringify(n >= 5 ? { n: 0, until: Date.now() + 30000 } : { n })); throw new Error("Wrong login ID or password."); }
        localStorage.removeItem(FAIL_KEY); setSession(id, keep);
      }
      if (cloud) { if (keep) { /* session already persisted by sync layer */ } }
      toast("Welcome" + (up ? "" : " back") + ", " + shortId(id) + " 👋"); updateWho(); go();
    } catch (e) { msg(e.message || String(e)); btn.disabled = false; btn.textContent = up ? "Create account" : "Log in"; const card = $(".authcard"); card.classList.remove("shake"); void card.offsetWidth; card.classList.add("shake"); }
  };
  $("#agoBtn").onclick = submit;
  m.querySelectorAll("input").forEach(i => i.onkeydown = e => { if (e.key === "Enter") submit(); });
  setTimeout(() => $("#aid") && $("#aid").focus(), 50);
}
