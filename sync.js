/* Cross-device sync (Supabase: email+password auth, one JSON row per user, protected by row-level security).
   Merge model: every record is stamped with the time it last changed on this device; when two devices meet, the newer
   change wins per record (so phone + PC edits to different items are both kept). Quiz bests, streak days and daily counts use max/union. */
const SYNC_KEY = "preppulse.auth";
const SYNC_MAPS = ["understood", "bookmarks", "cnotes", "cards", "paths"];
const SYNC_LISTS = { doubts: d => String(d.id), notes: n => String(n.id), customCourses: c => String(c.id || c.title) };
const SYNC_SCALARS = ["last", "goal", "cardOpts", "exportOpts", "alarms"];
const SYNC_VALUE = ["quiz", "activity", "daily"];

const syncCfg = () => window.PP_CONFIG || {};
const syncReady = () => !!(syncCfg().SUPABASE_URL && syncCfg().SUPABASE_ANON_KEY);
let syncAuth = null; try { syncAuth = JSON.parse(localStorage.getItem(SYNC_KEY) || "null"); } catch (e) { /* ignore */ }
const sy = { status: syncAuth ? "idle" : "off", last: null, busy: false, again: false, msg: "", timer: null };

/* ---------- change stamping (diff against last snapshot) ---------- */
function syncCollect() {
  const o = {};
  SYNC_MAPS.forEach(m => { o[m] = S[m] || {}; });
  Object.keys(SYNC_LISTS).forEach(l => { o[l] = {}; (S[l] || []).forEach(x => { o[l][SYNC_LISTS[l](x)] = x; }); });
  o.scalars = {}; SYNC_SCALARS.forEach(k => { if (S[k] !== undefined && S[k] !== null) o.scalars[k] = S[k]; });
  return o;
}
function syncSnap(cur) { const s = {}; Object.keys(cur).forEach(c => { s[c] = {}; Object.keys(cur[c]).forEach(id => { s[c][id] = JSON.stringify(cur[c][id]); }); }); return s; }
function syncStamp() {
  S._ts = S._ts || {};
  const cur = syncCollect();
  if (!S._snap) { S._snap = syncSnap(cur); return; }        /* first run: existing data counts as "old" (time 0) */
  const now = Date.now();
  Object.keys(cur).forEach(c => {
    const snap = S._snap[c] || (S._snap[c] = {}), seen = new Set();
    Object.keys(cur[c]).forEach(id => { const s = JSON.stringify(cur[c][id]); seen.add(id); if (snap[id] !== s) { snap[id] = s; S._ts[c + "|" + id] = now; } });
    Object.keys(snap).forEach(id => { if (!seen.has(id)) { delete snap[id]; S._ts[c + "|" + id] = now; } });   /* deletion */
  });
}
function syncStampAll() { S._snap = {}; syncStamp(); }          /* after a restore: treat everything as just changed */
function syncInit() { if (!S._snap) syncStamp(); }

/* ---------- state <-> remote document ---------- */
function syncExport() {
  const o = { v: 1, _ts: S._ts || {} };
  SYNC_MAPS.concat(SYNC_VALUE).forEach(k => { o[k] = S[k] || {}; });
  Object.keys(SYNC_LISTS).forEach(k => { o[k] = S[k] || []; });
  o.scalars = {}; SYNC_SCALARS.forEach(k => { if (S[k] !== undefined && S[k] !== null) o.scalars[k] = S[k]; });
  return o;
}
const syncStable = o => JSON.stringify(o, (k, v) => (v && typeof v === "object" && !Array.isArray(v)) ? Object.keys(v).sort().reduce((a, x) => (a[x] = v[x], a), {}) : v);

function syncMerge(L, R) {
  const Lt = L._ts || {}, Rt = R._ts || {}, M = { v: 1, _ts: {} };
  Object.keys(Lt).concat(Object.keys(Rt)).forEach(k => { M._ts[k] = Math.max(Lt[k] || 0, Rt[k] || 0); });
  const pick = (coll, lm, rm) => {
    const out = {}, A = lm || {}, B = rm || {};
    new Set([...Object.keys(A), ...Object.keys(B)]).forEach(k => {
      const ck = coll + "|" + k, tl = Lt[ck] || 0, tr = Rt[ck] || 0;
      const v = tl > tr ? A[k] : tr > tl ? B[k] : (A[k] !== undefined ? A[k] : B[k]);   /* newer wins; deletions carry a time too */
      if (v !== undefined) out[k] = v;
    });
    return out;
  };
  SYNC_MAPS.forEach(m => { M[m] = pick(m, L[m], R[m]); });
  Object.keys(SYNC_LISTS).forEach(l => { const toMap = a => { const o = {}; (a || []).forEach(x => { o[SYNC_LISTS[l](x)] = x; }); return o; }; M[l] = Object.values(pick(l, toMap(L[l]), toMap(R[l]))); });
  M.doubts.sort((a, b) => b.id - a.id); M.notes.sort((a, b) => (b.updated || 0) - (a.updated || 0));
  M.scalars = pick("scalars", L.scalars, R.scalars);
  M.activity = { ...(R.activity || {}), ...(L.activity || {}) };
  M.daily = {}; new Set([...Object.keys(L.daily || {}), ...Object.keys(R.daily || {})]).forEach(k => { M.daily[k] = Math.max((L.daily || {})[k] || 0, (R.daily || {})[k] || 0); });
  M.quiz = {};
  new Set([...Object.keys(L.quiz || {}), ...Object.keys(R.quiz || {})]).forEach(k => {
    const a = (L.quiz || {})[k], b = (R.quiz || {})[k]; if (!a || !b) { M.quiz[k] = a || b; return; }
    M.quiz[k] = { best: Math.max(a.best, b.best), attempts: Math.max(a.attempts, b.attempts), last: a.attempts >= b.attempts ? a.last : b.last };
  });
  return M;
}
function syncApply(M) {
  SYNC_MAPS.concat(SYNC_VALUE).forEach(k => { S[k] = M[k]; });
  Object.keys(SYNC_LISTS).forEach(k => { S[k] = M[k]; });
  Object.keys(M.scalars || {}).forEach(k => { S[k] = M.scalars[k]; });
  S._ts = M._ts; S._snap = syncSnap(syncCollect());
  localStorage.setItem(KEY, JSON.stringify(S));              /* direct write: must not re-stamp or re-trigger sync */
}

/* ---------- Supabase REST (no library needed) ---------- */
const syncApi = (path, opt = {}) => fetch(syncCfg().SUPABASE_URL.replace(/\/$/, "") + path,
  { ...opt, headers: { apikey: syncCfg().SUPABASE_ANON_KEY, "Content-Type": "application/json", ...(opt.headers || {}) } });
function syncSetAuth(j) {
  syncAuth = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600), user: { id: j.user.id, email: j.user.email } };
  localStorage.setItem(SYNC_KEY, JSON.stringify(syncAuth));
}
async function syncToken() {
  if (!syncAuth) throw new Error("Not signed in");
  if (syncAuth.expires_at * 1000 - Date.now() < 60000) {
    const r = await syncApi("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: JSON.stringify({ refresh_token: syncAuth.refresh_token }) });
    if (!r.ok) { if (r.status === 400 || r.status === 401) { syncAuth = null; localStorage.removeItem(SYNC_KEY); sy.status = "off"; } throw new Error("Session expired, please log in again"); }
    syncSetAuth(await r.json());
  }
  return syncAuth.access_token;
}
async function syncAuthCall(kind, email, password) {
  const r = await syncApi(kind === "up" ? "/auth/v1/signup" : "/auth/v1/token?grant_type=password", { method: "POST", body: JSON.stringify({ email, password }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.msg || j.error_description || j.message || j.error || "Request failed");
  if (!j.access_token) throw new Error("Account created. Check your email to confirm it, then log in.");
  syncSetAuth(j);
}
function syncLogout() { syncAuth = null; localStorage.removeItem(SYNC_KEY); sy.status = "off"; sy.last = null; syncChip(); }

/* ---------- the sync loop ---------- */
async function syncNow() {
  if (!syncReady() || !syncAuth) return;
  if (sy.busy) { sy.again = true; return; }
  sy.busy = true; sy.status = "syncing"; sy.msg = ""; syncChip();
  let changed = false;
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      const tk = await syncToken(), uid = syncAuth.user.id, H = { Authorization: "Bearer " + tk };
      const r = await syncApi(`/rest/v1/user_data?select=data,updated_at&user_id=eq.${uid}`, { headers: H });
      if (!r.ok) throw new Error("Could not read your data (" + r.status + "). Did you run the SQL setup?");
      const row = (await r.json())[0], L = syncExport();
      let M = L;
      if (row) { M = syncMerge(L, row.data || {}); if (syncStable(M) !== syncStable(L)) { syncApply(M); changed = true; } }
      if (row && syncStable(M) === syncStable(row.data || {})) break;                 /* remote already identical */
      const body = JSON.stringify({ data: M, updated_at: new Date().toISOString() });
      let ok;
      if (row) {
        const w = await syncApi(`/rest/v1/user_data?user_id=eq.${uid}&updated_at=eq.${encodeURIComponent(row.updated_at)}`, { method: "PATCH", headers: { ...H, Prefer: "return=representation" }, body });
        ok = w.ok && (await w.json()).length > 0;                                      /* 0 rows = another device wrote first, so retry */
      } else {
        const w = await syncApi("/rest/v1/user_data", { method: "POST", headers: { ...H, Prefer: "return=minimal" }, body: JSON.stringify({ user_id: uid, data: M, updated_at: new Date().toISOString() }) });
        ok = w.ok;
      }
      if (ok) break;
    }
    sy.status = "ok"; sy.last = Date.now();
    if (changed) syncRefreshView();
  } catch (e) { sy.status = syncAuth ? (navigator.onLine ? "error" : "offline") : "off"; sy.msg = e.message || String(e); if (!syncAuth && typeof go === "function") go(); }
  finally { sy.busy = false; syncChip(); if (sy.again) { sy.again = false; syncSoon(); } }
}
function syncSoon() { if (!syncReady() || !syncAuth) return; clearTimeout(sy.timer); sy.timer = setTimeout(syncNow, 2500); }
function syncRefreshView() {
  const a = document.activeElement; if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
  if (/^#?\/?$|^#\/(c\/[^/]+|saved|doubts)$/.test(location.hash)) go(); else toast("☁️ Updated from your other device");
}
function syncChip() {
  const el = document.getElementById("syncdot"); if (!el) return;
  const map = { off: ["", ""], idle: ["•", "Signed in"], syncing: ["⟳", "Syncing…"], ok: ["✓", "Synced"], error: ["!", sy.msg], offline: ["–", "Offline, will sync when you're back"] };
  const [t, tip] = map[sy.status] || ["", ""]; el.textContent = t; el.title = tip; el.className = "sd " + sy.status;
}
function syncBoot() {
  syncChip(); if (!syncReady() || !syncAuth) return;
  if (sy.booted) { syncNow(); return; } sy.booted = true;
  syncNow();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) syncNow(); });
  window.addEventListener("online", syncNow); window.addEventListener("focus", syncNow);
  setInterval(syncNow, 60000);
}

/* ---------- Sync page ---------- */
const SYNC_SQL = `create table if not exists public.user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.user_data enable row level security;
create policy "read own data"   on public.user_data for select using (auth.uid() = user_id);
create policy "insert own data" on public.user_data for insert with check (auth.uid() = user_id);
create policy "update own data" on public.user_data for update using (auth.uid() = user_id) with check (auth.uid() = user_id);`;

function viewSync(m) {
  const ago = t => { const s = Math.round((Date.now() - t) / 1000); return s < 10 ? "just now" : s < 90 ? s + " s ago" : Math.round(s / 60) + " min ago"; };
  if (!syncReady()) {
    m.innerHTML = `<h1>☁️ Sync across devices</h1><div class="card"><p><b>Optional.</b> You don't need this to use PrepPulse: doubts, the tutor, quizzes, notes and flashcards all work on this device already. Set up cloud sync only if you want the same progress on your phone and PC (about 5 minutes, free).</p>
      <ol class="setup"><li>Create a free project at <b>supabase.com</b>.</li>
      <li>Open <b>SQL Editor</b>, paste this, and click <b>Run</b>: <pre id="sql">${esc(SYNC_SQL)}</pre><button class="btn sm ghost" id="cpsql">Copy SQL</button></li>
      <li>Optional: <b>Authentication → Providers → Email</b> → turn off <b>Confirm email</b> so sign-up works instantly.</li>
      <li><b>Project Settings → API</b>: copy the <b>Project URL</b> and the <b>anon public</b> key into <code>config.js</code>.</li>
      <li>Commit and push, wait for Vercel to redeploy, then open this page again.</li></ol>
      <p class="muted small">The anon key is designed to be public. Row-level security means each account can only ever read and write its own row. Full guide: <b>SYNC_SETUP.md</b>.</p></div>`;
    $("#cpsql").onclick = () => navigator.clipboard.writeText(SYNC_SQL).then(() => toast("SQL copied"));
    return;
  }
  if (!syncAuth) {
    m.innerHTML = `<h1>☁️ Sync across devices</h1><div class="card"><p>Log in with the <b>same account on every device</b> and your progress, notes, bookmarks, flashcards and courses follow you.</p>
      <label>Email<input id="se" type="email" autocomplete="email" placeholder="you@example.com"></label>
      <label>Password (min 6 characters)<input id="sp" type="password" autocomplete="current-password"></label>
      <div class="row"><button class="btn" id="sin">Log in</button><button class="btn ghost" id="sup">Create account</button></div><p id="smsg" class="warn small"></p>
      <p class="muted small">Anything already on this device is merged into your account. Nothing is deleted.</p></div>`;
    const go2 = kind => async () => {
      const email = $("#se").value.trim(), pw = $("#sp").value;
      if (!/^\S+@\S+\.\S+$/.test(email) || pw.length < 6) { $("#smsg").textContent = "Enter a valid email and a password of at least 6 characters."; return; }
      $("#smsg").textContent = "Please wait…";
      try { await syncAuthCall(kind, email, pw); toast("Signed in ✓"); sy.status = "idle"; syncBoot(); await syncNow(); viewSync(m); }
      catch (e) { $("#smsg").textContent = e.message; }
    };
    $("#sin").onclick = go2("in"); $("#sup").onclick = go2("up");
    return;
  }
  const st = { ok: "✅ All synced", syncing: "⟳ Syncing…", idle: "Signed in", error: "⚠ " + sy.msg, offline: "Offline. Will sync when you're back online." }[sy.status] || "";
  m.innerHTML = `<h1>☁️ Sync across devices</h1><div class="card"><div class="row between"><div><b>${esc(syncAuth.user.email)}</b><div class="muted small">${st}${sy.last ? " · last synced " + ago(sy.last) : ""}</div></div>
      <div class="row"><button class="btn" id="snow">Sync now</button><button class="btn ghost" id="sout">Log out</button></div></div>
    <p class="muted small" style="margin-top:12px">Synced: course progress, quiz results, notes, bookmarks, flashcard schedule, doubts, custom courses, streak and settings. It syncs automatically a few seconds after each change, and when you open or return to the app.</p></div>`;
  $("#snow").onclick = async () => { await syncNow(); viewSync(m); };
  $("#sout").onclick = () => { if (confirm("Log out? Your data stays on this device.")) { syncLogout(); viewSync(m); } };
}
