/* Revision packs: download course content / notes / bookmarks as Markdown, print or save as PDF, and full backup/restore. */
const exportOpts = () => Object.assign({ notes: true, quiz: true, onlyBm: false }, S.exportOpts || {});

function download(name, text, mime = "text/markdown") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: mime + ";charset=utf-8" })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const fileSlug = s => (slug(s) || "preppulse");

/* ---- blocks: {t:'h1'|'h2'|'h3'|'p'|'b'|'note'|'li'|'hr', x, l} ---- */
function courseBlocks(c, dayNums, o) {
  const B = [{ t: "h1", x: `${c.icon} ${c.title}` }];
  if (c.desc) B.push({ t: "p", x: c.desc });
  B.push({ t: "p", x: `Revision pack · exported ${today()}` });
  dayNums.forEach(n => {
    const d = dayOf(c, n); if (!d) return;
    const ks = d.concepts.map((k, i) => ({ k, i })).filter(({ i }) => !o.onlyBm || isBm(uk(d, i)) || isBm(bmKey(d)));
    if (!ks.length && o.onlyBm) return;
    B.push({ t: "h2", x: `Day ${d.n}: ${d.title}${isBm(bmKey(d)) ? " ★" : ""}` });
    ks.forEach(({ k, i }) => {
      B.push({ t: "h3", x: `${k.icon} ${k.t}${isBm(uk(d, i)) ? " ★" : ""}` });
      [["real", "Real-life"], ["how", "How it works"], ["trade", "Tradeoffs"], ["ask", "Interview check"]].forEach(([key, label]) => { if (k[key]) B.push({ t: "b", l: label, x: k[key] }); });
      const nt = (S.cnotes[uk(d, i)] || "").trim();
      if (o.notes && nt) B.push({ t: "note", x: nt });
    });
    if (o.quiz && d.quiz && d.quiz.length) {
      B.push({ t: "h3", x: "Quiz yourself" });
      d.quiz.forEach((q, i) => { B.push({ t: "b", l: `Q${i + 1}`, x: q.q }); q.opts.forEach((op, k) => B.push({ t: "li", x: `${"ABCDEFGH"[k]}. ${op}${k === q.a ? "  ✔" : ""}` })); if (q.why) B.push({ t: "p", x: "Why: " + q.why }); });
    }
  });
  return B;
}
function notesBlocks() {
  const B = [{ t: "h1", x: "📝 My PrepPulse notes" }, { t: "p", x: `Exported ${today()}` }];
  S.notes.slice().sort((a, b) => b.updated - a.updated).forEach(n => {
    B.push({ t: "h2", x: n.title || "Untitled" });
    if (n.cid && courseOf(n.cid)) B.push({ t: "p", x: courseOf(n.cid).title });
    B.push({ t: "p", x: n.body });
  });
  const ks = Object.keys(S.cnotes).filter(k => (S.cnotes[k] || "").trim());
  if (ks.length) B.push({ t: "h1", x: "Notes on concepts" });
  ks.forEach(k => { const r = resolveKey(k); if (r && !r.gone) { B.push({ t: "h2", x: r.k.t }); B.push({ t: "p", x: `${r.c.title} · Day ${r.d.n}` }); B.push({ t: "p", x: S.cnotes[k] }); } });
  return B;
}
function savedBlocks() {
  const B = [{ t: "h1", x: "⭐ Saved items" }, { t: "p", x: `Exported ${today()}` }];
  Object.keys(S.bookmarks).sort((a, b) => S.bookmarks[b].t - S.bookmarks[a].t).forEach(key => {
    const r = resolveKey(key); if (!r || r.gone) return;
    if (r.k) {
      B.push({ t: "h2", x: `${r.k.icon} ${r.k.t}` }); B.push({ t: "p", x: `${r.c.title} · Day ${r.d.n}: ${r.d.title}` });
      [["real", "Real-life"], ["how", "How it works"], ["trade", "Tradeoffs"], ["ask", "Interview check"]].forEach(([k2, l]) => { if (r.k[k2]) B.push({ t: "b", l, x: r.k[k2] }); });
      if ((S.cnotes[key] || "").trim()) B.push({ t: "note", x: S.cnotes[key] });
    } else B.push({ t: "h2", x: `📅 ${r.c.title} · Day ${r.d.n}: ${r.d.title}` });
  });
  return B;
}

const toMd = B => B.map(b => ({ h1: `# ${b.x}\n`, h2: `\n## ${b.x}\n`, h3: `\n### ${b.x}\n`, p: `${b.x}\n`, b: `**${b.l}:** ${b.x}\n`, note: `> 📝 My note: ${String(b.x).replace(/\n/g, "\n> ")}\n`, li: `- ${b.x}`, hr: "---" }[b.t])).join("\n") + "\n";
const toHtml = B => B.map(b => ({ h1: `<h1>${esc(b.x)}</h1>`, h2: `<h2>${esc(b.x)}</h2>`, h3: `<h3>${esc(b.x)}</h3>`, p: `<p>${esc(b.x)}</p>`,
  b: `<p><b>${esc(b.l)}:</b> ${esc(b.x)}</p>`, note: `<blockquote>📝 My note: ${esc(b.x).replace(/\n/g, "<br>")}</blockquote>`, li: `<div class="li">${esc(b.x)}</div>`, hr: "<hr>" }[b.t])).join("\n");

function dayList(c) { const pid = S.paths[c.id] || c.paths[0].id; return courseDays(c, pid).days.map(d => d.n); }
function downloadCourse(c, nums) { download(fileSlug(c.title) + (nums && nums.length === 1 ? "-day" + nums[0] : "") + ".md", toMd(courseBlocks(c, nums || dayList(c), exportOpts()))); }

/* ---- printable page: #/print/<cid>/<all|N>  or #/print/notes  or #/print/saved ---- */
function viewPrint(m, a, b) {
  let B;
  if (a === "notes") B = notesBlocks();
  else if (a === "saved") B = savedBlocks();
  else { const c = courseOf(a); if (!c) { location.hash = "#/"; return; } B = courseBlocks(c, b && b !== "all" ? [+b] : dayList(c), exportOpts()); }
  m.innerHTML = `<div class="noprint row between"><a href="javascript:history.back()">← Back</a><div class="row"><button class="btn" id="pr">🖨 Print / Save as PDF</button></div></div>
    <p class="noprint muted small">In the print dialog choose "Save as PDF" as the destination.</p><article class="sheet">${toHtml(B)}</article>`;
  $("#pr").onclick = () => window.print();
}

/* ---- revision card on the course page ---- */
function revisionCard(c) {
  const o = exportOpts();
  return `<h2>📥 Download for revision</h2><div class="card">
    <div class="row"><label class="sw"><input type="checkbox" data-o="notes" ${o.notes ? "checked" : ""}> Include my notes</label>
      <label class="sw"><input type="checkbox" data-o="quiz" ${o.quiz ? "checked" : ""}> Include quiz with answers</label>
      <label class="sw"><input type="checkbox" data-o="onlyBm" ${o.onlyBm ? "checked" : ""}> Only ★ bookmarked</label></div>
    <div class="row"><button class="btn" id="dlmd">⬇ Download (.md)</button><a class="btn ghost" href="#/print/${c.id}/all">🖨 Print / Save as PDF</a></div>
    <p class="muted small">Covers the days in your current path. Markdown opens in any text editor, Notion or Obsidian.</p></div>`;
}
function wireRevision(m, c) {
  m.querySelectorAll("[data-o]").forEach(i => i.onchange = () => { S.exportOpts = { ...exportOpts(), [i.dataset.o]: i.checked }; save(); });
  $("#dlmd").onclick = () => downloadCourse(c);
}

/* ---- full backup / restore ---- */
function backupAll() { const copy = { ...S }; delete copy.fired; download("preppulse-backup-" + today() + ".json", JSON.stringify(copy, null, 2), "application/json"); }
function restoreAll(file) {
  file.text().then(t => {
    let o; try { o = JSON.parse(t); } catch (e) { toast("Not a valid backup file"); return; }
    if (!o || typeof o !== "object" || !("understood" in o || "doubts" in o || "customCourses" in o)) { toast("This doesn't look like a PrepPulse backup"); return; }
    if (!confirm("Replace ALL current progress, notes, bookmarks and custom courses with this backup?")) return;
    Object.keys(S).forEach(k => delete S[k]); Object.assign(S, { paths: {}, understood: {}, quiz: {}, doubts: [], cards: {}, bookmarks: {}, cnotes: {}, notes: [], activity: {}, customCourses: [], last: null, alarms: { on: false, times: ["07:00", "15:00"] }, fired: {} }, o);
    syncStampAll(); save(); toast("Backup restored"); location.hash = "#/"; go();
  });
}
