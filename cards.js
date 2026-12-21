/* Quick-revision flashcards with Leitner-style spaced repetition (concepts + quiz questions). */
const BOX_DAYS = [0, 0, 1, 3, 7, 14, 30];          // interval (days) by box 1..6
const cardStore = () => S.cards || (S.cards = {});
const addDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const isDue = key => { const c = cardStore()[key]; return !c || c.due <= today(); };
const boxOf = key => (cardStore()[key] || { box: 0 }).box;
const nextBox = (box, r) => r === "again" ? 1 : Math.min(6, Math.max(box, 1) + (r === "easy" ? 2 : 1));
const ivLabel = (box, r) => { const b = nextBox(box, r), n = BOX_DAYS[b]; return r === "again" ? "again soon" : n === 1 ? "1 day" : n + " days"; };

function buildDeck(c, o) {
  const nums = o.scope === "all" ? c.days.map(d => d.n) : o.scope === "path" ? dayList(c) : [Number(o.scope)];
  const deck = [];
  nums.forEach(n => {
    const d = dayOf(c, n); if (!d) return;
    d.concepts.forEach((k, i) => deck.push({ key: uk(d, i), type: "c", c, d, i, k }));
    if (o.quiz) (d.quiz || []).forEach((q, i) => deck.push({ key: `${d.cid}|d${d.n}q${i}`, type: "q", c, d, i, q }));
  });
  return deck.filter(x => (!o.due || isDue(x.key))
    && (!o.bm || isBm(bmKey(x.d)) || (x.type === "c" && isBm(x.key)))
    && (!o.notU || x.type !== "c" || !S.understood[x.key]));
}
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* small promo card shown on the course page */
function flashPromo(c) {
  const due = buildDeck(c, { scope: "all", due: true, quiz: true }).length, total = buildDeck(c, { scope: "all", due: false, quiz: true }).length;
  return `<h2>🃏 Quick revision</h2><div class="card row between"><div><b>${due} of ${total} cards due today</b><div class="muted small">Flip, recall, rate. Cards you struggle with come back sooner.</div></div>
    <a class="btn" href="#/cards/${c.id}">Start flashcards</a></div>`;
}

function viewCards(m, cid, dayArg) {
  const c = courseOf(cid); if (!c) { location.hash = "#/"; return; }
  const o = Object.assign({ scope: "path", due: true, bm: false, notU: false, quiz: true, shuffle: true }, S.cardOpts || {});
  if (dayArg) o.scope = String(dayArg);
  const stat = () => { const all = buildDeck(c, { scope: "all", due: false, quiz: true }); return { total: all.length, due: all.filter(x => isDue(x.key)).length, master: all.filter(x => boxOf(x.key) >= 4).length }; };

  function setup() {
    document.onkeydown = null;
    const st = stat(), n = buildDeck(c, o).length;
    m.innerHTML = `<div class="crumbs"><a href="#/">Library</a> › <a href="#/c/${c.id}">${esc(c.title)}</a> › Flashcards</div>
    <h1>🃏 Flashcards · ${esc(c.title)}</h1>
    <div class="stats card"><div><b>${st.due}</b><span>due today</span></div><div><b>${st.total}</b><span>total cards</span></div><div><b>${st.master}</b><span>mastered</span></div></div>
    <div class="card"><div class="brow"><label>Which days?<select id="sc"><option value="path" ${o.scope === "path" ? "selected" : ""}>Current path</option><option value="all" ${o.scope === "all" ? "selected" : ""}>All days</option>
        ${c.days.map(d => `<option value="${d.n}" ${String(o.scope) === String(d.n) ? "selected" : ""}>Day ${d.n}: ${esc(d.title)}</option>`).join("")}</select></label></div>
      <div class="row"><label class="sw"><input type="checkbox" data-k="due" ${o.due ? "checked" : ""}> Due only</label><label class="sw"><input type="checkbox" data-k="bm" ${o.bm ? "checked" : ""}> ★ Bookmarked only</label>
        <label class="sw"><input type="checkbox" data-k="notU" ${o.notU ? "checked" : ""}> Not-yet-understood concepts</label><label class="sw"><input type="checkbox" data-k="quiz" ${o.quiz ? "checked" : ""}> Include quiz questions</label>
        <label class="sw"><input type="checkbox" data-k="shuffle" ${o.shuffle ? "checked" : ""}> Shuffle</label></div>
      <p class="${n ? "muted" : "warn"}"><b>${n}</b> card${n === 1 ? "" : "s"} in this deck.${n ? "" : " Nothing matches: untick “Due only” to practise anyway."}</p>
      <div class="row"><button class="btn" id="go" ${n ? "" : "disabled"}>▶ Start</button></div></div>`;
    $("#sc").onchange = e => { o.scope = e.target.value; S.cardOpts = { ...o }; save(); setup(); };
    m.querySelectorAll("[data-k]").forEach(i => i.onchange = () => { o[i.dataset.k] = i.checked; S.cardOpts = { ...o }; save(); setup(); });
    $("#go").onclick = () => run(buildDeck(c, o).filter(Boolean));
  }

  function run(deck0) {
    let q = o.shuffle ? shuffle(deck0) : deck0.slice(), idx = 0, flipped = false;
    const total = deck0.length, missed = new Set(), done = new Set(); let again = 0;
    const faceFront = x => x.type === "c"
      ? `<div class="fc-ico">${x.k.icon}</div><h2>${esc(x.k.t)}</h2>${x.k.ask ? `<p class="muted">🎤 ${esc(x.k.ask)}</p>` : ""}<small class="muted">${esc(x.c.title)} · Day ${x.d.n}</small>`
      : `<small class="muted">Quiz · Day ${x.d.n}: ${esc(x.d.title)}</small><h2>${esc(x.q.q)}</h2>`;
    const faceBack = x => x.type === "c"
      ? `<h3>${x.k.icon} ${esc(x.k.t)}</h3>${[["real", "🌍 Real-life"], ["how", "⚙️ How it works"], ["trade", "⚖️ Tradeoffs"]].filter(([k]) => x.k[k]).map(([k, l]) => `<div class="layer"><small>${l}</small><p>${esc(x.k[k])}</p></div>`).join("")}${(S.cnotes[x.key] || "").trim() ? `<p class="notepreview">📝 ${esc(S.cnotes[x.key])}</p>` : ""}`
      : `<h3>${esc(x.q.q)}</h3><div class="fb good"><b>✔ ${esc(x.q.opts[x.q.a])}</b><p>${esc(x.q.why)}</p></div>`;

    function show() {
      document.onkeydown = e => {
        if (e.target.tagName === "TEXTAREA" || e.target.tagName === "INPUT") return;
        if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!flipped) flip(); }
        else if (flipped && e.key === "1") rate("again"); else if (flipped && e.key === "2") rate("good"); else if (flipped && e.key === "3") rate("easy");
        else if (e.key === "Escape") setup();
      };
      if (idx >= q.length) return finish();
      const x = q[idx], pct = Math.round((done.size / total) * 100);
      flipped = false;
      m.innerHTML = `<div class="row between noprint"><a href="javascript:void 0" id="exit">← Exit</a><small class="muted">${done.size} of ${total} done · ${q.length - idx} left in queue</small></div>
        <div class="bar wide"><i style="width:${pct}%"></i></div>
        <div class="fc" id="fc"><div class="fc-face">${faceFront(x)}</div></div>
        <div class="row fc-actions" id="act"><button class="btn" id="flip">Show answer <small>(Space)</small></button>${x.type === "c" ? `<button class="star" id="fcstar" title="Bookmark">${isBm(x.key) ? "★" : "☆"}</button>` : ""}</div>`;
      $("#exit").onclick = setup; $("#flip").onclick = flip;
      if (x.type === "c") $("#fcstar").onclick = e => { e.target.textContent = toggleBm(x.key) ? "★" : "☆"; };
    }
    function flip() {
      flipped = true; const x = q[idx], b = boxOf(x.key);
      const fc = $("#fc"); if (fc.firstElementChild) fc.firstElementChild.classList.add("flipout");
      setTimeout(() => { if (q[idx] === x && $("#fc")) $("#fc").innerHTML = `<div class="fc-face back flipin">${faceBack(x)}</div>`; }, 160);
      $("#act").innerHTML = `<button class="btn rate again" data-r="again">Again<small>${ivLabel(b, "again")} (1)</small></button><button class="btn rate good" data-r="good">Good<small>${ivLabel(b, "good")} (2)</small></button><button class="btn rate easy" data-r="easy">Easy<small>${ivLabel(b, "easy")} (3)</small></button>`;
      m.querySelectorAll(".rate").forEach(b2 => b2.onclick = () => rate(b2.dataset.r));
    }
    function rate(r) {
      const x = q[idx], b = boxOf(x.key), nb = nextBox(b, r);
      cardStore()[x.key] = { box: nb, due: r === "again" ? today() : addDays(BOX_DAYS[nb]) }; bump(); touch(); updateBadge();
      if (r === "again") { again++; missed.add(x); const at = Math.min(idx + 4, q.length); q.splice(at, 0, x); }
      else done.add(x.key);
      idx++; show();
    }
    function finish() {
      document.onkeydown = null; if (done.size) confetti(90);
      const st = stat();
      m.innerHTML = `<div class="card result"><div class="score good">🎉</div><h2>Session complete</h2>
        <p class="muted">${done.size} card${done.size === 1 ? "" : "s"} reviewed · ${again} “Again” press${again === 1 ? "" : "es"} · ${st.due} still due today</p>
        <div class="row"><button class="btn" id="redo">Practise missed (${missed.size})</button><button class="btn ghost" id="back">Back to setup</button><a class="btn ghost" href="#/c/${c.id}">Course</a></div></div>`;
      $("#redo").disabled = !missed.size; $("#redo").onclick = () => run([...missed]); $("#back").onclick = setup;
    }
    show();
  }
  setup();
}
