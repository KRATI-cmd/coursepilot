/* Reminders: custom times/days, service-worker notifications (work on phones), catch-up banner, app-icon badge,
   recurring calendar alarms (.ics) and a "Today's plan" card with a daily-goal ring. */
const DAYN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const alarms = () => {
  const a = S.alarms || {};
  a.on = !!a.on; a.times = Array.isArray(a.times) && a.times.length ? a.times.filter(Boolean) : ["07:00", "15:00"];
  a.days = Array.isArray(a.days) ? a.days : [0, 1, 2, 3, 4, 5, 6]; S.alarms = a; return a;
};
const bump = () => { S.daily = S.daily || {}; S.daily[today()] = (S.daily[today()] || 0) + 1; save(); };
const dailyGoal = () => S.goal || 5;

/* ---------- today's plan ---------- */
function planData() {
  const per = COURSE_LIST.map(c => ({ c, due: buildDeck(c, { scope: "all", due: true, quiz: true }).length }));
  const due = per.reduce((s, x) => s + x.due, 0), top = per.slice().sort((a, b) => b.due - a.due)[0];
  const cur = (S.last && courseOf(S.last)) || COURSE_LIST[0];
  const { days } = courseDays(cur, S.paths[cur.id] || cur.paths[0].id);
  const next = days.find(d => !dayDone(d));
  return { due, top, cur, next, streak: streak(), studied: !!S.activity[today()], done: (S.daily || {})[today()] || 0 };
}
function planCard() {
  const p = planData(), goal = dailyGoal(), frac = Math.min(1, p.done / goal), off = Math.round(264 * (1 - frac));
  const miss = S.missed && S.missed.date === today() ? S.missed : null;
  return `${miss ? `<div class="card banner row between"><span>⏰ You missed your <b>${esc(miss.t)}</b> session. A few minutes now keeps your streak alive.</span><button class="btn sm ghost" id="missx">Dismiss</button></div>` : ""}
  <div class="card plan"><div class="ring"><svg width="92" height="92" viewBox="0 0 92 92"><circle class="bg" cx="46" cy="46" r="42"/><circle class="fg" cx="46" cy="46" r="42" style="stroke-dashoffset:264" data-off="${off}"/></svg>
      <b>${p.done}/${goal}</b><small>today</small></div>
    <div style="flex:1;min-width:220px"><h3 style="margin:0 0 6px">Today's plan</h3><ul>
      <li class="${p.due ? "" : "ok"}"><span class="tick">${p.due ? "" : "✓"}</span>${p.due ? `<a href="#/cards/${p.top.c.id}"><b>Review ${p.due} due flashcard${p.due === 1 ? "" : "s"}</b></a>` : "No flashcards due 🎉"}</li>
      <li class="${p.next ? "" : "ok"}"><span class="tick">${p.next ? "" : "✓"}</span>${p.next ? `<a href="#/c/${p.cur.id}/day/${p.next.n}"><b>Continue Day ${p.next.n}</b> · ${esc(p.next.title)}</a>` : "Path complete 🎉"}</li>
      <li class="${p.studied ? "ok" : ""}"><span class="tick">${p.studied ? "✓" : ""}</span>${p.studied ? `🔥 ${p.streak}-day streak, nice work` : `Study today to ${p.streak ? `keep your 🔥 ${p.streak}-day streak` : "start a streak"}`}</li></ul>
      <small class="muted">Daily goal counts cards reviewed, concepts understood and quizzes taken. <a href="javascript:void 0" id="goalx">Goal: ${goal}</a></small></div></div>`;
}
function wirePlan(m) {
  const fg = m.querySelector(".ring .fg"); if (fg) requestAnimationFrame(() => setTimeout(() => { fg.style.strokeDashoffset = fg.dataset.off; }, 60));
  const x = $("#missx"); if (x) x.onclick = () => { S.missed = null; save(); x.closest(".banner").remove(); };
  const g = $("#goalx"); if (g) g.onclick = () => { const v = parseInt(prompt("Daily goal (number of study actions)", dailyGoal()), 10); if (v > 0 && v < 100) { S.goal = v; save(); viewLibrary(m); } };
}

/* ---------- notifications ---------- */
function notifState() {
  if (!("Notification" in window)) return { ok: false, msg: "This browser can't show notifications. Use the calendar alarms below." };
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (ios && !standalone) return { ok: false, msg: "On iPhone, first install the app (Share → Add to Home Screen), then enable notifications from inside it." };
  if (Notification.permission === "granted") return { ok: true, msg: "Notifications are allowed ✓" };
  if (Notification.permission === "denied") return { ok: false, msg: "Notifications are blocked. Enable them in your browser's site settings." };
  return { ok: false, msg: "Notifications are not enabled yet.", ask: true };
}
async function pushNotify(title, body, tag = "preppulse") {
  try {
    if ("Notification" in window && Notification.permission === "granted") {
      const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null;
      const opt = { body, icon: "icons/icon-192.png", badge: "icons/icon-192.png", tag, renotify: true, vibrate: [80, 40, 80], data: { url: "./index.html#/" } };
      if (reg && reg.showNotification) { await reg.showNotification(title, opt); return true; }
      new Notification(title, opt); return true;
    }
  } catch (e) { /* fall through */ }
  return false;
}
function reminderText() {
  const p = planData(), bits = [];
  if (p.due) bits.push(`${p.due} flashcard${p.due === 1 ? "" : "s"} due`);
  if (p.next) bits.push(`Day ${p.next.n}: ${p.next.title}`);
  if (!p.studied && p.streak) bits.push(`keep your ${p.streak}-day 🔥 streak`);
  return bits.length ? bits.join(" · ") : "Time for a quick revision session.";
}
async function updateBadge() {
  try { const n = COURSE_LIST.reduce((s, c) => s + buildDeck(c, { scope: "all", due: true, quiz: true }).length, 0);
    if (navigator.setAppBadge) { n ? await navigator.setAppBadge(n) : await navigator.clearAppBadge(); } } catch (e) { /* unsupported */ }
}
async function checkReminders() {
  const a = alarms(); if (!a.on) return;
  const now = new Date(), dow = now.getDay(); if (!a.days.includes(dow)) return;
  const mins = now.getHours() * 60 + now.getMinutes();
  S.fired = S.fired || {};
  for (const t of a.times) {
    const [h, m] = t.split(":").map(Number), at = h * 60 + m, key = today() + t;
    if (mins < at || S.fired[key]) continue;
    S.fired[key] = 1;
    if (mins - at <= 5) { const ok = await pushNotify("📚 PrepPulse study time", reminderText()); if (!ok) toast("⏰ " + reminderText()); }
    else S.missed = { date: today(), t };
    save();
  }
  Object.keys(S.fired).forEach(k => { if (k.slice(0, 10) < addDays(-3)) delete S.fired[k]; });
}

/* ---------- calendar (.ics) ---------- */
function buildICS() {
  const a = alarms(), pad = n => String(n).padStart(2, "0"), d = new Date(), ymd = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, ""), BY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
  const url = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : "";
  const rule = a.days.length >= 7 || !a.days.length ? "FREQ=DAILY" : `FREQ=WEEKLY;BYDAY=${a.days.map(x => BY[x]).join(",")}`;
  const fold = l => { const c = Array.from(l); if (c.length <= 70) return l; let out = c.slice(0, 70).join(""), i = 70; while (i < c.length) { out += "\r\n " + c.slice(i, i + 69).join(""); i += 69; } return out; };
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//PrepPulse//Reminders//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:PrepPulse study"];
  a.times.forEach((t, i) => {
    const [h, m] = t.split(":");
    L.push("BEGIN:VEVENT", `UID:preppulse-${i}-${h}${m}@preppulse.app`, `DTSTAMP:${stamp}`, `DTSTART:${ymd}T${h}${m}00`, "DURATION:PT30M", `RRULE:${rule}`,
      "SUMMARY:📚 PrepPulse study session", `DESCRIPTION:Time for your daily revision.${url ? " Open " + url : ""}`);
    if (url) L.push(`URL:${url}`);
    L.push("BEGIN:VALARM", "TRIGGER:PT0M", "ACTION:DISPLAY", "DESCRIPTION:PrepPulse study session", "END:VALARM", "END:VEVENT");
  });
  L.push("END:VCALENDAR");
  return L.map(fold).join("\r\n") + "\r\n";
}

/* ---------- settings card ---------- */
function reminderCard() {
  const a = alarms(), ns = notifState();
  return `<h2>⏰ Reminders</h2><div class="card" id="remcard">
    <div class="row between"><label class="sw"><input type="checkbox" id="alOn" ${a.on ? "checked" : ""}> <b>Daily study reminders</b></label><span class="muted small" id="nstat">${esc(ns.msg)}</span></div>
    <label>Times</label><div class="row" id="times">${a.times.map((t, i) => `<span class="tchip"><input type="time" data-ti="${i}" value="${t}"><button class="btn sm ghost" data-tdel="${i}" title="Remove">✕</button></span>`).join("")}<button class="btn sm ghost" id="tadd">+ Add time</button></div>
    <label>Days</label><div class="row" id="days">${DAYN.map((n, i) => `<button class="chipday ${a.days.includes(i) ? "on" : ""}" data-d="${i}">${n}</button>`).join("")}</div>
    <div class="row"><button class="btn" id="nen">🔔 ${ns.ok ? "Notifications on" : "Enable notifications"}</button><button class="btn ghost" id="ntest">Send test</button><button class="btn ghost" id="ics">📅 Add to phone calendar</button></div>
    <p class="muted small"><b>Most reliable on phones:</b> “Add to phone calendar” creates repeating alarms in your calendar app, which ring even when PrepPulse is closed. Notifications from the app arrive while it's open or installed and recently used. Your app icon also shows a badge with the number of cards due.</p></div>`;
}
function wireReminders(m) {
  const a = alarms(), rerender = () => { $("#remcard").outerHTML = reminderCard().replace(/^<h2>.*?<\/h2>/, ""); wireReminders(m); };
  $("#alOn").onchange = async e => { a.on = e.target.checked; save(); if (a.on && "Notification" in window && Notification.permission === "default") await enable(); toast(a.on ? "Reminders on" : "Reminders off"); };
  m.querySelectorAll("[data-ti]").forEach(i => i.onchange = () => { a.times[+i.dataset.ti] = i.value; a.times = a.times.filter(Boolean); S.fired = {}; save(); });
  m.querySelectorAll("[data-tdel]").forEach(b => b.onclick = () => { if (a.times.length < 2) { toast("Keep at least one time"); return; } a.times.splice(+b.dataset.tdel, 1); S.fired = {}; save(); rerender(); });
  $("#tadd").onclick = () => { a.times.push("20:00"); save(); rerender(); };
  m.querySelectorAll("[data-d]").forEach(b => b.onclick = () => { const d = +b.dataset.d; a.days = a.days.includes(d) ? a.days.filter(x => x !== d) : [...a.days, d].sort(); save(); b.classList.toggle("on"); });
  async function enable() {
    if (!("Notification" in window)) { toast("Notifications aren't supported here"); return; }
    const r = await Notification.requestPermission(); const s = notifState(); const st = $("#nstat"); if (st) st.textContent = s.msg;
    if (r === "granted") { a.on = true; save(); const c = $("#alOn"); if (c) c.checked = true; toast("Notifications enabled"); }
  }
  $("#nen").onclick = enable;
  $("#ntest").onclick = async () => { if (!(await pushNotify("📚 PrepPulse test", reminderText()))) toast(notifState().msg); };
  $("#ics").onclick = () => { download("preppulse-reminders.ics", buildICS(), "text/calendar"); toast("Open the downloaded file to add the alarms"); };
}
