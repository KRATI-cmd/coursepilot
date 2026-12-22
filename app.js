/* PrepPulse app: course library, routing, state (localStorage), drill-down, quiz, doubts, reminders. */
const KEY = "preppulse.v1";
const S = Object.assign({ paths: {}, understood: {}, quiz: {}, doubts: [], cards: {}, bookmarks: {}, cnotes: {}, notes: [], activity: {}, customCourses: [], last: null,
  alarms: { on: false, times: ["07:00", "15:00"] }, fired: {} }, JSON.parse(localStorage.getItem(KEY) || "{}"));
/* migrate v1 (single course) keys to the "sd" course */
(function () {
  const mig = o => { const r = {}; Object.keys(o).forEach(k => { r[k.includes("|") ? k : "sd|" + k] = o[k]; }); return r; };
  S.understood = mig(S.understood); S.quiz = mig(S.quiz);
  if (S.path) { S.paths.sd = S.path; delete S.path; }
})();
const save = () => { if (window.__noSave) return; syncStamp(); localStorage.setItem(KEY, JSON.stringify(S)); syncSoon(); };
syncInit();
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const today = () => new Date().toISOString().slice(0, 10);
const touch = () => { S.activity[today()] = true; save(); };

let COURSE_LIST = allCourses();
const courseOf = id => COURSE_LIST.find(c => c.id === id);
const dayOf = (c, n) => c.days.find(d => d.n === n);
const uk = (d, i) => `${d.cid}|d${d.n}c${i}`, qk = d => `${d.cid}|${d.n}`;
const understoodCount = d => d.concepts.filter((_, i) => S.understood[uk(d, i)]).length;
const bestScore = d => (S.quiz[qk(d)] ? S.quiz[qk(d)].best : null);
const hasQuiz = d => d.quiz && d.quiz.length > 0;
const dayDone = d => understoodCount(d) === d.concepts.length && (!hasQuiz(d) || bestScore(d) >= 70);
const dayPct = d => hasQuiz(d)
  ? Math.round((understoodCount(d) / d.concepts.length) * 50 + (Math.min(bestScore(d) || 0, 100) / 100) * 50)
  : Math.round((understoodCount(d) / d.concepts.length) * 100);
const courseDays = (c, pathId) => { const p = c.paths.find(x => x.id === pathId) || c.paths[0]; return { p, days: p.days.map(n => dayOf(c, n)).filter(Boolean) }; };
const courseProgress = c => Math.round(c.days.reduce((s, d) => s + dayPct(d), 0) / c.days.length);

function streak() {
  let n = 0; const d = new Date();
  if (!S.activity[d.toISOString().slice(0, 10)]) d.setDate(d.getDate() - 1);
  while (S.activity[d.toISOString().slice(0, 10)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/* ---------------- router ---------------- */
function go() {
  COURSE_LIST = allCourses();
  document.onkeydown = null;
  if (!authOk()) { document.body.classList.add("locked"); updateWho(); return viewLogin($("#main")); }
  document.body.classList.remove("locked"); updateWho();
  const [, r, cid, x, n, tab, ci] = location.hash.split("/");
  document.querySelectorAll("nav a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === (["doubts", "saved", "notes", "sync"].includes(r) ? "#/" + r : "#/")));
  const m = $("#main"); window.scrollTo(0, 0);
  if (r === "doubts") return viewDoubts(m);
  if (r === "sync") return viewSync(m);
  if (r === "cards") return viewCards(m, cid, x);
  if (r === "print") return viewPrint(m, cid, x);
  if (r === "saved") return viewSaved(m);
  if (r === "notes") return viewNotes(m);
  if (r === "build") return viewBuilder(m, cid);
  if (r === "c" && courseOf(cid)) {
    S.last = cid; save();
    return x === "day" ? viewDay(m, courseOf(cid), +n, tab || "learn", ci) : viewCourse(m, courseOf(cid));
  }
  return viewLibrary(m);
}
window.addEventListener("hashchange", go);

/* ---------------- library ---------------- */
function viewLibrary(m, q = "") {
  const list = COURSE_LIST.filter(c => (c.title + " " + c.desc).toLowerCase().includes(q.toLowerCase()));
  const last = S.last && courseOf(S.last);
  const open = S.doubts.filter(d => !d.resolved).length;
  m.innerHTML = `
  <section class="hero card"><div><h1>What do you want to learn?</h1>
    <p class="muted">Pick a course, choose a path inside it, drill into each concept, watch it animate, then pass the daily quiz. Need another subject? Add it below.</p>
    <div class="row">${last ? `<a class="btn" href="#/c/${last.id}">Continue: ${last.icon} ${esc(last.title)}</a>` : ""}<a class="btn ghost" href="#/doubts">${open} open doubt${open === 1 ? "" : "s"}</a></div></div>
    <div class="stats"><div><b>🔥 ${streak()}</b><span>day streak</span></div><div><b>${COURSE_LIST.length}</b><span>courses</span></div></div></section>
  ${planCard()}
  <div class="row"><input id="q" placeholder="🔎 Search courses…" value="${esc(q)}" style="max-width:340px"></div>
  <div class="grid courses">${list.map(c => `<a class="card path" href="#/c/${c.id}"><span class="big">${c.icon}</span><b>${esc(c.title)}</b>
      <span class="muted">${esc(c.desc)}</span><div class="bar"><i style="width:${courseProgress(c)}%"></i></div>
      <small class="muted">${c.days.length} days · ${courseProgress(c)}% · ${esc(c.level || "")}${c.custom ? " · yours" : ""}</small></a>`).join("") || '<p class="muted">No course matches. Add one below!</p>'}</div>
  <h2>🛠️ Create your own course</h2>
  <div class="card"><p class="muted">Build any subject yourself: add days, concepts with real-life examples, quiz questions and an animation. Nothing leaves your browser.</p>
    <div class="row"><a class="btn" href="#/build/new">➕ Create a new course</a></div>
    ${S.customCourses.length ? `<h3 style="margin-top:16px">Your courses</h3>${S.customCourses.map(r => { const t = String(r.title || "").trim() || "(untitled draft)"; let live = false; try { normalizeCourse(r, !!r.builder); live = true; } catch (e) {}
      return `<div class="row between"><span>${esc(r.icon || "📘")} ${esc(t)} ${live ? "" : '<span class="pill">draft</span>'}</span><span class="row"><a class="btn sm" href="#/build/${esc(String(r.id || r.title))}">✏️ Edit</a>${live ? `<a class="btn sm ghost" href="#/c/u-${slug(r.id || r.title)}">Open</a>` : ""}<button class="btn sm ghost del" data-key="${esc(String(r.id || r.title))}">Delete</button></span></div>`; }).join("")}` : ""}
    <details style="margin-top:14px"><summary class="muted small">Import a course from a .json file (or export one from the builder)</summary>
      <textarea id="json" rows="4" placeholder="Paste course JSON here…" style="margin-top:8px"></textarea>
      <div class="row"><button class="btn sm" id="imp">Add course</button><label class="btn ghost sm">Choose .json file<input type="file" id="file" accept=".json,application/json" hidden></label><span id="impmsg" class="muted small"></span></div></details></div>
  <h2>💾 Backup</h2>
  <div class="card"><p class="muted">Everything lives in this browser. Download a backup of your progress, notes, bookmarks, doubts and custom courses, and restore it on any device.</p>
    <div class="row"><button class="btn sm" id="bk">⬇ Download backup (.json)</button><label class="btn ghost sm">Restore from backup<input type="file" id="rs" accept=".json,application/json" hidden></label></div></div>
  ${reminderCard()}`;

  $("#q").oninput = e => { viewLibrary(m, e.target.value); const i = $("#q"); i.focus(); i.setSelectionRange(99, 99); };
  const doImport = text => {
    try {
      const raw = JSON.parse(text.replace(/^```(?:json)?|```$/g, "").trim());
      const c = normalizeCourse(raw);
      if (!raw.id) raw.id = slug(c.title);
      if (COURSES.some(b => b.id === c.id)) throw "A built-in course already uses this id";
      S.customCourses = S.customCourses.filter(x => "u-" + slug(x.id || x.title) !== c.id);
      S.customCourses.push(raw); save(); toast(`Added "${c.title}" (${c.days.length} days)`); COURSE_LIST = allCourses(); viewLibrary(m);
    } catch (e) { $("#impmsg").textContent = "⚠ " + (e.message || e); }
  };
  $("#imp").onclick = () => doImport($("#json").value);
  $("#file").onchange = e => { const f = e.target.files[0]; if (f) f.text().then(doImport); };
  m.querySelectorAll(".del[data-key]").forEach(b => b.onclick = () => {
    if (!confirm("Delete this course?")) return;
    S.customCourses = S.customCourses.filter(x => String(x.id || x.title) !== b.dataset.key); save(); viewLibrary(m); });
  $("#bk").onclick = backupAll; $("#rs").onchange = e => { if (e.target.files[0]) restoreAll(e.target.files[0]); };
  wireReminders(m); wirePlan(m);
}

/* ---------------- course home ---------------- */
function viewCourse(m, c) {
  const pid = S.paths[c.id] || c.paths[0].id;
  const { p, days } = courseDays(c, pid);
  const done = days.filter(dayDone).length;
  const pct = Math.round(days.reduce((s, d) => s + dayPct(d), 0) / days.length);
  const next = days.find(d => !dayDone(d));
  m.innerHTML = `<div class="crumbs"><a href="#/">Library</a> › ${esc(c.title)}</div>
  <section class="hero card"><div><h1>${c.icon} ${esc(c.title)}</h1><p class="muted">${esc(c.desc)}</p>
    <div class="row">${next ? `<a class="btn" href="#/c/${c.id}/day/${next.n}">Continue: Day ${next.n} · ${esc(next.title)}</a>` : '<span class="pill ok">🎉 Path complete!</span>'}</div></div>
    <div class="stats"><div><b>${pct}%</b><span>path progress</span></div><div><b>${done}/${days.length}</b><span>days done</span></div></div></section>
  <h2>Choose your path</h2>
  <div class="grid">${c.paths.map(x => `<button class="card path ${x.id === p.id ? "sel" : ""}" data-p="${x.id}"><span class="big">${x.icon}</span><b>${esc(x.title)}</b><span class="muted">${esc(x.desc)}</span><span class="pill">${x.days.length} day${x.days.length > 1 ? "s" : ""}</span></button>`).join("")}</div>
  <h2>${esc(p.title)}</h2>
  <div class="days">${days.map(d => `<a class="card day ${dayDone(d) ? "done" : ""}" href="#/c/${c.id}/day/${d.n}">
    <div class="dn">Day ${d.n}<span class="pill">${esc(d.phase)}</span></div><b>${esc(d.title)}</b><div class="bar"><i style="width:${dayPct(d)}%"></i></div>
    <small class="muted">${understoodCount(d)}/${d.concepts.length} concepts · quiz ${bestScore(d) == null ? "—" : bestScore(d) + "%"}</small></a>`).join("")}</div>`;
  m.insertAdjacentHTML("beforeend", flashPromo(c) + revisionCard(c)); wireRevision(m, c);
  m.querySelectorAll(".path[data-p]").forEach(b => b.onclick = () => { S.paths[c.id] = b.dataset.p; save(); viewCourse(m, c); });
}

/* ---------------- day ---------------- */
function viewDay(m, c, n, tab, ci) {
  const d = dayOf(c, n); if (!d) { location.hash = "#/c/" + c.id; return; }
  touch();
  const { p } = courseDays(c, S.paths[c.id] || c.paths[0].id);
  const idx = p.days.indexOf(n), prev = p.days[idx - 1], nxt = p.days[idx + 1], base = `#/c/${c.id}`;
  const tabs = [["learn", "1 · Learn (drill down)"], ["see", "2 · See it"], ...(hasQuiz(d) ? [["quiz", "3 · Daily quiz"]] : [])];
  m.innerHTML = `<div class="crumbs"><a href="#/">Library</a> › <a href="${base}">${esc(c.title)}</a> › Day ${d.n}</div>
  <div class="dayhead"><div><span class="pill">${esc(d.phase)}</span><h1>Day ${d.n}: ${esc(d.title)} <button class="star" id="bmDay" title="Bookmark this day">${isBm(bmKey(d)) ? "★" : "☆"}</button></h1>${abbrChips(d.title)}<div class="bar wide"><i style="width:${dayPct(d)}%"></i></div>
    <small class="muted">${understoodCount(d)}/${d.concepts.length} concepts understood · best quiz ${bestScore(d) == null ? "—" : bestScore(d) + "%"} ${dayDone(d) ? "· ✅ Day complete" : "· need all concepts + quiz ≥ 70% to complete"}</small></div></div>
  <div class="tabs">${tabs.map(t => `<a class="${t[0] === tab ? "on" : ""}" href="${base}/day/${n}/${t[0]}">${t[1]}</a>`).join("")}</div>
  <div id="pane"></div>
  <div class="row nav2 noprint"><a class="btn sm" href="#/cards/${c.id}/${d.n}">🃏 Flashcards for this day</a><button class="btn sm ghost" id="dlDay">⬇ Download this day (.md)</button><a class="btn sm ghost" href="#/print/${c.id}/${d.n}">🖨 Print / PDF</a></div>
  <div class="row between nav2">${prev ? `<a class="btn ghost" href="${base}/day/${prev}">← Day ${prev}</a>` : "<span></span>"}${nxt ? `<a class="btn ghost" href="${base}/day/${nxt}">Day ${nxt} →</a>` : "<span></span>"}</div>`;
  $("#dlDay").onclick = () => downloadCourse(c, [d.n]);
  $("#bmDay").onclick = e => { e.target.textContent = toggleBm(bmKey(d)) ? "★" : "☆"; };
  const pane = $("#pane");
  if (tab === "see") {
    pane.innerHTML = '<div class="card" id="animhost"></div><p class="muted small">Tip: switch variants above the diagram, change the speed, and replay until the flow feels obvious.</p>';
    mountAnim($("#animhost"), d.flow || d.anim);
  } else if (tab === "quiz" && hasQuiz(d)) startQuiz(pane, c, d);
  else drill(pane, c, d, ci);
}

const LEVELS = [["real", "🌍 Real-life picture"], ["how", "⚙️ How it works"], ["trade", "⚖️ Tradeoffs"], ["ask", "🎤 Interview check"]];
function drill(pane, c, d, focusI) {
  pane.innerHTML = d.concepts.map((k, i) => {
    const ok = S.understood[uk(d, i)];
    return `<div class="card concept ${ok ? "ok" : ""}" data-i="${i}" data-lv="0"><div class="chead"><span class="big">${k.icon}</span><h3>${esc(k.t)}</h3>${ok ? '<span class="pill ok">understood</span>' : ""}<button class="star" title="Bookmark">${isBm(uk(d, i)) ? "★" : "☆"}</button></div>${abbrChips(k.t)}
      <div class="layers"></div><div class="row"><button class="btn sm deeper">Go deeper ↓</button><button class="btn sm ghost got">${ok ? "Mark as not yet" : "Got it ✓"}</button><button class="btn sm ghost notebtn">📝 Note${(S.cnotes[uk(d, i)] || "").trim() ? " •" : ""}</button><button class="btn sm ghost doubt">❓ I have a doubt</button>${gLink(gConcept(c, k.t))}</div>
      <div class="notebox" ${(S.cnotes[uk(d, i)] || "").trim() ? "" : "hidden"}><textarea rows="3" placeholder="Your note on this concept (autosaves)…">${esc(S.cnotes[uk(d, i)] || "")}</textarea></div>
      <div class="doubtbox" hidden><textarea rows="2" placeholder="What is unclear?"></textarea><button class="btn sm savedoubt">Save to doubts</button><button class="btn sm askdoubt">🤖 Ask tutor now</button></div><div class="chatslot" hidden></div></div>`;
  }).join("");
  pane.querySelectorAll(".concept").forEach(card => {
    const i = +card.dataset.i, k = d.concepts[i], layers = $(".layers", card), deeper = $(".deeper", card);
    const show = () => {
      const lv = +card.dataset.lv, avail = LEVELS.filter(([key]) => k[key]);
      layers.innerHTML = avail.slice(0, lv + 1).map(([key, label]) => `<div class="layer"><small>${label}</small><p>${termify(k[key], c, k)}</p></div>`).join("");
      deeper.style.display = lv >= avail.length - 1 ? "none" : "";
      if (avail.length) deeper.textContent = "Go deeper ↓ (" + avail[Math.min(lv + 1, avail.length - 1)][1] + ")";
    };
    show();
    deeper.onclick = () => { card.dataset.lv = +card.dataset.lv + 1; show(); touch(); };
    $(".got", card).onclick = () => { const was = dayDone(d); S.understood[uk(d, i)] = !S.understood[uk(d, i)]; if (S.understood[uk(d, i)]) bump(); touch(); viewDay($("#main"), c, d.n, "learn"); if (!was && dayDone(d)) { confetti(); toast("🎉 Day " + d.n + " complete!"); } };
    $(".star", card).onclick = e => { e.target.textContent = toggleBm(uk(d, i)) ? "★" : "☆"; };
    $(".notebtn", card).onclick = () => { const b = $(".notebox", card); b.hidden = !b.hidden; if (!b.hidden) $("textarea", b).focus(); };
    $(".notebox textarea", card).oninput = e => { S.cnotes[uk(d, i)] = e.target.value; save(); };
    $(".doubt", card).onclick = () => { const b = $(".doubtbox", card); b.hidden = !b.hidden; if (!b.hidden) $("textarea", b).focus(); };
    $(".savedoubt", card).onclick = () => { const t = $(".doubtbox textarea", card).value.trim(); if (!t) return;
      addDoubt(t, `${c.title} · Day ${d.n} · ${k.t}`, false, uk(d, i)); $(".doubtbox textarea", card).value = ""; $(".doubtbox", card).hidden = true; toast("Saved to doubts"); };
    $(".askdoubt", card).onclick = () => { const t = $(".doubtbox textarea", card).value.trim(); if (!t) { toast("Type your doubt first"); return; }
      const dd = addDoubt(t, `${c.title} · Day ${d.n} · ${k.t}`, false, uk(d, i)); $(".doubtbox textarea", card).value = ""; openChat($(".chatslot", card), dd); };
  });
  pane.insertAdjacentHTML("beforeend", refsCard(c, d));
  if (focusI != null && pane.querySelectorAll(".concept")[+focusI]) {
    const card = pane.querySelectorAll(".concept")[+focusI]; card.classList.add("pulse"); card.scrollIntoView({ block: "center" });
  }
}

/* ---------------- quiz ---------------- */
function startQuiz(pane, c, d) {
  let i = 0, right = 0; const wrong = [], last = S.quiz[qk(d)];
  pane.innerHTML = `<div class="card"><h3>Daily quiz · ${d.quiz.length} questions</h3><p class="muted">${last ? `Best: ${last.best}% · attempts: ${last.attempts}` : "First attempt. Take it without peeking."} Wrong answers go to your doubts list automatically.</p><button class="btn" id="qs">Start quiz</button></div>`;
  $("#qs").onclick = ask;
  function ask() {
    const q = d.quiz[i];
    pane.innerHTML = `<div class="card quiz"><small class="muted">Question ${i + 1} of ${d.quiz.length}</small><h3>${esc(q.q)}</h3>
      <div class="opts">${q.opts.map((o, k) => `<button class="opt" data-k="${k}">${esc(o)}</button>`).join("")}</div><div id="fb"></div></div>`;
    pane.querySelectorAll(".opt").forEach(b => b.onclick = () => {
      const k = +b.dataset.k, ok = k === q.a;
      pane.querySelectorAll(".opt").forEach(x => { x.disabled = true; if (+x.dataset.k === q.a) x.classList.add("right"); });
      if (!ok) { b.classList.add("wrong"); wrong.push(q); } else right++;
      $("#fb").innerHTML = `<div class="fb ${ok ? "good" : "bad"}"><b>${ok ? "Correct ✔" : "Not quite ✖"}</b><p>${esc(q.why)}</p><button class="btn" id="nx">${i + 1 < d.quiz.length ? "Next →" : "See result"}</button></div>`;
      $("#nx").onclick = () => { i++; i < d.quiz.length ? ask() : finish(); };
    });
  }
  function finish() {
    const pct = Math.round((right / d.quiz.length) * 100), prev = S.quiz[qk(d)] || { best: 0, attempts: 0 };
    S.quiz[qk(d)] = { best: Math.max(prev.best, pct), attempts: prev.attempts + 1, last: pct };
    wrong.forEach(q => addDoubt(`Quiz: "${q.q}". I got this wrong. ${q.why}`, `${c.title} · Day ${d.n} quiz`, true));
    bump(); touch(); if (pct >= 70) confetti();
    pane.innerHTML = `<div class="card result"><div class="score ${pct >= 70 ? "good" : "bad"}">${pct}%</div><h3>${pct >= 70 ? "Nice, you passed!" : "Almost. Review and retry."}</h3>
      <p class="muted">${right}/${d.quiz.length} correct${wrong.length ? ` · ${wrong.length} question${wrong.length > 1 ? "s" : ""} added to doubts` : ""}.</p>
      <div class="row"><button class="btn" id="rt">Retake</button><a class="btn ghost" href="#/c/${c.id}/day/${d.n}/learn">Review concepts</a>${wrong.length ? '<a class="btn ghost" href="#/doubts">See doubts</a>' : ""}</div></div>`;
    $("#rt").onclick = () => startQuiz(pane, c, d);
    if (dayDone(d)) { toast("🎉 Day " + d.n + " complete!"); setTimeout(confetti, 350); }
  }
}

/* ---------------- doubts ---------------- */
function addDoubt(text, ctx, fromQuiz = false, ref = "") {
  if (fromQuiz && S.doubts.some(x => x.text === text && !x.resolved)) return;
  const d = { id: Date.now() + Math.random(), text, ctx, ref, note: "", resolved: false, created: today(), chat: [] };
  S.doubts.unshift(d); save(); return d;
}
function viewDoubts(m, filter = "open") {
  const list = S.doubts.filter(d => filter === "all" || (filter === "open" ? !d.resolved : d.resolved));
  m.innerHTML = `<h1>Doubts to resolve</h1>
  <div class="card"><div class="row"><input id="nd" placeholder="Add a doubt (any topic)…" style="flex:1"><button class="btn" id="add">Add</button><button class="btn" id="addask">🤖 Add & ask tutor</button></div></div>
  <div class="tabs"><a class="${filter === "open" ? "on" : ""}" data-f="open">Open (${S.doubts.filter(d => !d.resolved).length})</a><a class="${filter === "resolved" ? "on" : ""}" data-f="resolved">Resolved (${S.doubts.filter(d => d.resolved).length})</a><a class="${filter === "all" ? "on" : ""}" data-f="all">All</a></div>
  ${list.length ? list.map(d => `<div class="card doubt-item ${d.resolved ? "done" : ""}" data-id="${d.id}"><small class="muted">${esc(d.ctx || "General")} · ${d.created}</small><p>${esc(d.text)}</p>
      <textarea rows="2" placeholder="Write the answer in your own words once you understand it…">${esc(d.note)}</textarea>
      <div class="row"><button class="btn sm res">${d.resolved ? "Reopen" : "Mark resolved ✓"}</button><button class="btn sm ask">🤖 Ask tutor${(d.chat || []).length ? " (" + Math.ceil(d.chat.length / 2) + ")" : ""}</button>${gLink((d.ctx && d.ctx !== "General" ? d.ctx.split(" · ").filter((x,i)=>i!==1).join(" ") + " " : "") + d.text.replace(/^Quiz: /,"").slice(0,120), "🔎 Google it")}<button class="btn sm ghost cp">Copy as AI prompt</button><button class="btn sm ghost del">Delete</button></div><div class="chatslot" hidden></div></div>`).join("")
    : '<div class="card muted">Nothing here. Doubts you save from concept cards and wrong quiz answers show up here.</div>'}`;
  m.querySelectorAll(".tabs a").forEach(a => a.onclick = () => viewDoubts(m, a.dataset.f));
  $("#add").onclick = () => { const t = $("#nd").value.trim(); if (t) { addDoubt(t, "General"); viewDoubts(m, filter === "resolved" ? "open" : filter); } };
  $("#addask").onclick = () => { const t = $("#nd").value.trim(); if (!t) return; const nd = addDoubt(t, "General"); window.__autoChat = String(nd.id); viewDoubts(m, filter === "resolved" ? "open" : filter); };
  m.querySelectorAll(".doubt-item").forEach(el => {
    const d = S.doubts.find(x => String(x.id) === el.dataset.id);
    $("textarea", el).onchange = e => { d.note = e.target.value; save(); };
    $(".res", el).onclick = () => { d.note = $("textarea", el).value; d.resolved = !d.resolved; touch(); viewDoubts(m, filter); };
    $(".del", el).onclick = () => { S.doubts = S.doubts.filter(x => x !== d); save(); viewDoubts(m, filter); };
    $(".ask", el).onclick = () => { const slot = $(".chatslot", el); if (!slot.hidden && slot.innerHTML) { slot.hidden = true; return; } openChat(slot, d, why => { if (why === "resolved") viewDoubts(m, filter); }); };
    $(".cp", el).onclick = () => { navigator.clipboard.writeText(`I'm studying for interviews. Context: ${d.ctx}.\nMy doubt: ${d.text}\nPlease explain with a real-life analogy, a tiny example, and the key tradeoffs. Then ask me one check question.`); toast("Prompt copied. Paste it into Claude."); };
  });
  if (window.__autoChat) { const el = m.querySelector(`.doubt-item[data-id="${window.__autoChat}"]`); window.__autoChat = null; if (el) { $(".ask", el).click(); el.scrollIntoView({ block: "center" }); } }
}

/* ---------------- misc ---------------- */
function toast(t) { const e = $("#toast"); e.textContent = t; e.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("show"), 2200); }

setInterval(() => { checkReminders(); updateBadge(); }, 20000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) { checkReminders(); updateBadge(); } });
setTimeout(() => { checkReminders(); updateBadge(); }, 800);

syncBoot();

/* ---------------- PWA: offline + install ---------------- */
if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) window.addEventListener("load", () => {
  const hadController = !!navigator.serviceWorker.controller;   /* false on the very first install: nothing to refresh then */
  navigator.serviceWorker.register("sw.js").then(reg => {
    /* look for a new version whenever the app comes back to the screen, and every 20 minutes while open */
    const check = () => reg.update().catch(() => {});
    document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
    setInterval(check, 20 * 60 * 1000);
  }).catch(() => {});
  let handled = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || handled) return; handled = true;
    const el = document.activeElement, typing = el && /^(TEXTAREA|INPUT)$/.test(el.tagName) && el.value;
    const busy = typing || /\/quiz|^#\/cards|^#\/build/.test(location.hash);   /* don't wipe a quiz, flashcard run or half-typed text */
    if (!busy) { toast("Updated to the latest version ✨"); setTimeout(() => location.reload(), 700); return; }
    const bar = document.createElement("div"); bar.id = "updbar"; bar.innerHTML = '<span>✨ A new version is ready.</span><button class="btn sm" id="updgo">Refresh now</button><button class="btn sm ghost" id="updlater">Later</button>';
    document.body.appendChild(bar); $("#updgo").onclick = () => location.reload(); $("#updlater").onclick = () => bar.remove();
  });
});
let installEvt = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; $("#install").hidden = false; });
$("#who").onclick = authLogout;
$("#install").onclick = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $("#install").hidden = true; };
window.addEventListener("appinstalled", () => { $("#install").hidden = true; toast("Installed 🎉"); });

go();
