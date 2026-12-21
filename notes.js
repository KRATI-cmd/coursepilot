/* Bookmarks + notes: ★ on concepts/days, concept notes, free-form notes, saved & notes pages. */
const bmKey = (d, i) => (i == null ? `${d.cid}|d${d.n}` : uk(d, i));
const isBm = key => !!S.bookmarks[key];
function toggleBm(key) {
  if (S.bookmarks[key]) delete S.bookmarks[key]; else S.bookmarks[key] = { t: Date.now() };
  save(); return !!S.bookmarks[key];
}
/* "cid|d3c1" -> { c, d, k, i } (k only for concept keys) */
function resolveKey(key) {
  const m = /^(.+)\|d(\d+)(?:c(\d+))?$/.exec(key); if (!m) return null;
  const c = courseOf(m[1]); if (!c) return { gone: true, key };
  const d = dayOf(c, +m[2]); if (!d) return { gone: true, key };
  const i = m[3] == null ? null : +m[3], k = i == null ? null : d.concepts[i];
  if (i != null && !k) return { gone: true, key };
  return { c, d, i, k };
}
const linkFor = r => `#/c/${r.c.id}/day/${r.d.n}/learn${r.i != null ? "/" + r.i : ""}`;
const fmtDate = ts => new Date(ts).toISOString().slice(0, 10);

/* ---------------- saved (bookmarks) ---------------- */
function viewSaved(m, f = { c: "all", kind: "all" }) {
  const items = Object.keys(S.bookmarks).map(key => ({ key, r: resolveKey(key), t: S.bookmarks[key].t })).filter(x => x.r && !x.r.gone)
    .filter(x => (f.c === "all" || x.r.c.id === f.c) && (f.kind === "all" || (f.kind === "concept") === (x.r.i != null)))
    .sort((a, b) => b.t - a.t);
  const used = [...new Set(Object.keys(S.bookmarks).map(resolveKey).filter(r => r && !r.gone).map(r => r.c.id))];
  m.innerHTML = `<div class="row between"><h1>⭐ Saved</h1><div class="row"><button class="btn sm ghost" id="sdl">⬇ Download (.md)</button><a class="btn sm ghost" href="#/print/saved">🖨 Print / PDF</a></div></div><p class="muted">Concepts and days you bookmarked. Tap ★ on any concept card or day heading.</p>
  <div class="row"><select id="fc"><option value="all">All courses</option>${used.map(id => `<option value="${id}" ${f.c === id ? "selected" : ""}>${esc(courseOf(id).title)}</option>`).join("")}</select>
    <select id="fk">${[["all", "Concepts & days"], ["concept", "Concepts only"], ["day", "Days only"]].map(([v, l]) => `<option value="${v}" ${f.kind === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
  ${items.length ? items.map(({ key, r }) => `<div class="card saved" data-key="${esc(key)}"><div class="row between"><div>
      <small class="muted">${esc(r.c.title)} · Day ${r.d.n}: ${esc(r.d.title)}</small>
      <h3>${r.k ? esc(r.k.icon + " " + r.k.t) : "📅 Day " + r.d.n + ": " + esc(r.d.title)}</h3></div>
      <div class="row"><a class="btn sm" href="${linkFor(r)}">Open</a><button class="btn sm ghost unsave">★ Remove</button></div></div>
      ${r.k ? `<p class="muted">${esc((r.k.real || r.k.how || "").slice(0, 180))}${(r.k.real || r.k.how || "").length > 180 ? "…" : ""}</p>` : `<p class="muted">${r.d.concepts.length} concepts</p>`}
      ${r.k && S.cnotes[key] ? `<p class="notepreview">📝 ${esc(S.cnotes[key].slice(0, 140))}</p>` : ""}</div>`).join("")
    : '<div class="card muted">Nothing saved yet. Open a course and tap ☆ on a concept to keep it here.</div>'}`;
  $("#sdl").onclick = () => download("preppulse-saved.md", toMd(savedBlocks()));
  $("#fc").onchange = e => viewSaved(m, { ...f, c: e.target.value });
  $("#fk").onchange = e => viewSaved(m, { ...f, kind: e.target.value });
  m.querySelectorAll(".unsave").forEach(b => b.onclick = () => { toggleBm(b.closest(".saved").dataset.key); viewSaved(m, f); });
}

/* ---------------- notes ---------------- */
function viewNotes(m) {
  let q = "";
  m.innerHTML = `<div class="row between"><h1>📝 Notes</h1><div class="row"><button class="btn sm ghost" id="nexp">⬇ Download (.md)</button><a class="btn sm ghost" href="#/print/notes">🖨 Print / PDF</a></div></div>
  <p class="muted">Write your own notes on any topic. Notes you add on concept cards show up here too.</p>
  <div class="card"><div class="brow"><label style="flex:1">Title<input id="nt" placeholder="e.g. Why indexes slow down writes"></label>
      <label>Course (optional)<select id="nc"><option value="">General</option>${COURSE_LIST.map(c => `<option value="${c.id}">${esc(c.title)}</option>`).join("")}</select></label></div>
    <label>Note<textarea id="nb" rows="4" placeholder="Write in your own words…"></textarea></label>
    <div class="row"><button class="btn" id="nadd">Save note</button></div></div>
  <div class="row"><input id="nq" placeholder="🔎 Search notes…" style="max-width:340px"></div>
  <div id="nlist"></div>`;

  function list() {
    const has = t => (t || "").toLowerCase().includes(q);
    const free = S.notes.filter(n => has(n.title) || has(n.body)).sort((a, b) => b.updated - a.updated);
    const ck = Object.keys(S.cnotes).filter(k => S.cnotes[k] && S.cnotes[k].trim()).map(k => ({ key: k, r: resolveKey(k) })).filter(x => x.r && !x.r.gone && (has(S.cnotes[x.key]) || has(x.r.k && x.r.k.t)));
    $("#nlist").innerHTML = `<h2>My notes (${free.length})</h2>` + (free.length ? free.map(n => `<div class="card" data-id="${n.id}">
        <div class="row between"><input class="ntitle" data-f="title" value="${esc(n.title)}" placeholder="Title" style="flex:1;font-weight:700"><button class="btn sm ghost ndel">Delete</button></div>
        <small class="muted">${n.cid && courseOf(n.cid) ? esc(courseOf(n.cid).title) + " · " : ""}updated ${fmtDate(n.updated)}</small>
        <textarea data-f="body" rows="4">${esc(n.body)}</textarea></div>`).join("") : '<div class="card muted">No notes yet.</div>')
      + `<h2>Notes on concepts (${ck.length})</h2>` + (ck.length ? ck.map(({ key, r }) => `<div class="card" data-ck="${esc(key)}">
        <small class="muted">${esc(r.c.title)} · Day ${r.d.n}</small><h3>${esc(r.k.icon + " " + r.k.t)}</h3>
        <textarea rows="3">${esc(S.cnotes[key])}</textarea><div class="row"><a class="btn sm ghost" href="${linkFor(r)}">Open concept</a></div></div>`).join("") : '<div class="card muted">Add notes from a concept card with the 📝 button.</div>');
  }
  list();

  $("#nq").oninput = e => { q = e.target.value.toLowerCase(); list(); };
  $("#nadd").onclick = () => {
    const title = $("#nt").value.trim(), body = $("#nb").value.trim(); if (!title && !body) { toast("Write something first"); return; }
    S.notes.unshift({ id: "n" + Date.now().toString(36), title: title || "Untitled", body, cid: $("#nc").value || "", created: Date.now(), updated: Date.now() });
    save(); touch(); $("#nt").value = ""; $("#nb").value = ""; list(); toast("Note saved");
  };
  $("#nlist").oninput = e => {
    const card = e.target.closest(".card"); if (!card) return;
    if (card.dataset.ck) { S.cnotes[card.dataset.ck] = e.target.value; save(); return; }
    const n = S.notes.find(x => x.id === card.dataset.id); if (!n) return;
    n[e.target.dataset.f] = e.target.value; n.updated = Date.now(); save();
  };
  $("#nlist").onclick = e => {
    if (!e.target.classList.contains("ndel")) return;
    if (!confirm("Delete this note?")) return;
    S.notes = S.notes.filter(x => x.id !== e.target.closest(".card").dataset.id); save(); list();
  };
  $("#nexp").onclick = () => download("preppulse-notes.md", toMd(notesBlocks()));
}
