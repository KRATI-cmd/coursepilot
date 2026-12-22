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


/* ---- answer modes: typed answers are compared to key terms; multiple choice is generated from the course ---- */
const STOPW = new Set("the and for with that this these those from into than then such can will would should could may might not are was were been has have had its their there they them you your our but also more most less very just only each any all one two about over under between across per via how what why when which who does did being use used using like when where while both either other another some many much make makes made".split(" "));
const stemK = w => w.replace(/[^a-z0-9]/g, "").slice(0, 6);
function keyTerms(text, max = 8) {
  const seen = new Set(), out = [];
  (String(text).toLowerCase().match(/[a-z][a-z0-9+#-]{3,}/g) || []).forEach(w => { const k = stemK(w); if (!STOPW.has(w) && k.length >= 4 && !seen.has(k)) { seen.add(k); out.push({ w, k }); } });
  return out.sort((a, b) => b.w.length - a.w.length).slice(0, max);
}
function gradeTyped(answer, reference, max) {
  const ref = keyTerms(reference, max), mine = new Set((String(answer).toLowerCase().match(/[a-z][a-z0-9+#-]{2,}/g) || []).map(stemK));
  const hit = ref.filter(t => mine.has(t.k)), miss = ref.filter(t => !mine.has(t.k)), cov = ref.length ? hit.length / ref.length : 0;
  return { hit, miss, cov, suggest: !String(answer).trim() ? "again" : cov >= 0.6 ? "easy" : cov >= 0.3 ? "good" : "again" };
}
/* first sentence, in full (never truncated). Doesn't split after e.g. / i.e. / vs. / etc. */
const firstSentence = s => {
  s = String(s || "").trim().replace(/\b(e\.g|i\.e|vs|etc|approx)\./gi, m => m.replace(/\./g, "\u2024"));
  const m = /^[\s\S]*?[.!?](?=\s|$)/.exec(s); return (m ? m[0] : s).replace(/\u2024/g, ".").trim();
};
function conceptChoices(x) {
  const right = firstSentence(x.k.how || x.k.real); if (!right) return null;
  const pool = [];
  x.c.days.forEach(d => d.concepts.forEach((k, i) => { const t = firstSentence(k.how || k.real); if (t && t !== right && !(d.n === x.d.n && i === x.i)) pool.push(t); }));
  const wrong = shuffle([...new Set(pool)]).slice(0, 3); if (!wrong.length) return null;
  const opts = shuffle([right, ...wrong]); return { opts, a: opts.indexOf(right) };
}

/* small promo card shown on the course page */
function flashPromo(c) {
  const due = buildDeck(c, { scope: "all", due: true, quiz: true }).length, total = buildDeck(c, { scope: "all", due: false, quiz: true }).length;
  return `<h2>🃏 Quick revision</h2><div class="card row between"><div><b>${due} of ${total} cards due today</b><div class="muted small">Flip, recall, rate. Cards you struggle with come back sooner.</div></div>
    <a class="btn" href="#/cards/${c.id}">Start flashcards</a></div>`;
}

function viewCards(m, cid, dayArg) {
  const c = courseOf(cid); if (!c) { location.hash = "#/"; return; }
  const o = Object.assign({ scope: "path", due: true, bm: false, notU: false, quiz: true, shuffle: true, mode: "flip" }, S.cardOpts || {});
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
      <label>How do you want to practise?</label>
      <div class="modes">${[["flip", "🔁 Flip & rate", "See the answer, rate yourself"], ["type", "⌨️ Type answer", "Write it, then compare to key points"], ["mc", "🔘 Multiple choice", "Pick the right option"]].map(([v, t, d2]) => `<button class="mode ${o.mode === v ? "on" : ""}" data-mode="${v}"><b>${t}</b><small>${d2}</small></button>`).join("")}</div>
      <div class="row"><label class="sw"><input type="checkbox" data-k="due" ${o.due ? "checked" : ""}> Due only</label><label class="sw"><input type="checkbox" data-k="bm" ${o.bm ? "checked" : ""}> ★ Bookmarked only</label>
        <label class="sw"><input type="checkbox" data-k="notU" ${o.notU ? "checked" : ""}> Not-yet-understood concepts</label><label class="sw"><input type="checkbox" data-k="quiz" ${o.quiz ? "checked" : ""}> Include quiz questions</label>
        <label class="sw"><input type="checkbox" data-k="shuffle" ${o.shuffle ? "checked" : ""}> Shuffle</label></div>
      <p class="${n ? "muted" : "warn"}"><b>${n}</b> card${n === 1 ? "" : "s"} in this deck.${n ? "" : " Nothing matches: untick “Due only” to practise anyway."}</p>
      <div class="row"><button class="btn" id="go" ${n ? "" : "disabled"}>▶ Start</button></div></div>`;
    $("#sc").onchange = e => { o.scope = e.target.value; S.cardOpts = { ...o }; save(); setup(); };
    m.querySelectorAll("[data-mode]").forEach(bn => bn.onclick = () => { o.mode = bn.dataset.mode; S.cardOpts = { ...o }; save(); setup(); });
    m.querySelectorAll("[data-k]").forEach(i => i.onchange = () => { o[i.dataset.k] = i.checked; S.cardOpts = { ...o }; save(); setup(); });
    $("#go").onclick = () => run(buildDeck(c, o).filter(Boolean));
  }

  function run(deck0) {
    let q = o.shuffle ? shuffle(deck0) : deck0.slice(), idx = 0, flipped = false, cur = null;
    const total = deck0.length, missed = new Set(), done = new Set(); let again = 0;
    const faceFront = x => x.type === "c"
      ? `<div class="fc-ico">${x.k.icon}</div><h2>${esc(x.k.t)}</h2>${abbrChips(x.k.t)}${x.k.ask ? `<p class="muted">🎤 ${esc(x.k.ask)}</p>` : ""}<small class="muted">${esc(x.c.title)} · Day ${x.d.n}</small>`
      : `<small class="muted">Quiz · Day ${x.d.n}: ${esc(x.d.title)}</small><h2>${esc(x.q.q)}</h2>`;
    const faceBack = x => x.type === "c"
      ? `<h3>${x.k.icon} ${esc(x.k.t)}</h3>${abbrChips(x.k.t)}${[["real", "🌍 Real-life"], ["how", "⚙️ How it works"], ["trade", "⚖️ Tradeoffs"]].filter(([k]) => x.k[k]).map(([k, l]) => `<div class="layer"><small>${l}</small><p>${termify(x.k[k], x.c, x.k)}</p></div>`).join("")}${(S.cnotes[x.key] || "").trim() ? `<p class="notepreview">📝 ${esc(S.cnotes[x.key])}</p>` : ""}<div class="row">${gLink(gConcept(x.c, x.k.t))}</div>`
      : `<h3>${esc(x.q.q)}</h3><div class="fb good"><b>✔ ${esc(x.q.opts[x.q.a])}</b><p>${esc(x.q.why)}</p></div><div class="row">${gLink(`${x.c.title} ${x.q.q}`)}</div>`;
    const modeFor = x => o.mode === "type" ? "type" : o.mode === "mc" ? (x.type === "q" ? "mc" : (conceptChoices(x) ? "mc" : "flip")) : "flip";
    const refText = x => x.type === "c" ? (x.k.how || x.k.real) : `${x.q.opts[x.q.a]} ${x.q.opts[x.q.a]} ${x.q.why}`;   /* analogy words (real-life) are not required in a technical answer */

    function show() {
      document.onkeydown = e => {
        if (e.target.tagName === "TEXTAREA" || e.target.tagName === "INPUT") return;
        if (e.key === "Escape") return setup();
        if (e.key === "ArrowLeft") return goPrev(); if (e.key === "ArrowRight") return goSkip();
        if (!flipped) {
          if (cur.mode === "flip" && (e.key === " " || e.key === "Enter")) { e.preventDefault(); revealFlip(); }
          else if (cur.mode === "mc" && /^[1-4]$/.test(e.key) && cur.opts[+e.key - 1] !== undefined) choose(+e.key - 1);
        } else if (e.key === "1") rate("again"); else if (e.key === "2") rate("good"); else if (e.key === "3") rate("easy");
      };
      if (idx >= q.length) return finish();
      const x = q[idx], pct = Math.round((done.size / total) * 100), mode = modeFor(x);
      flipped = false; cur = { x, mode };
      let body = "", act = "";
      if (mode === "flip") act = `<button class="btn" id="flip">Show answer <small>(Space)</small></button>`;
      if (mode === "type") {
        body = `<textarea id="typed" rows="4" placeholder="Explain it in your own words…" autocomplete="off"></textarea>`;
        act = `<button class="btn" id="check">Check my answer <small>(Ctrl+Enter)</small></button><button class="btn ghost" id="idk">I don't know</button>`;
      }
      if (mode === "mc") {
        const ch = x.type === "q" ? (() => { const idxs = shuffle(x.q.opts.map((_, i) => i)); return { opts: idxs.map(i => x.q.opts[i]), a: idxs.indexOf(x.q.a) }; })() : conceptChoices(x);
        cur.opts = ch.opts; cur.a = ch.a;
        if (x.type === "c") body = `<p class="muted">Which best describes <b>${esc(x.k.t)}</b>?</p>`;
        body += `<div class="opts fcopts">${ch.opts.map((t, i) => `<button class="opt" data-i="${i}"><kbd>${i + 1}</kbd> ${esc(t)}</button>`).join("")}</div>`;
      }
      m.innerHTML = `<div class="row between noprint"><a href="javascript:void 0" id="exit">← Exit</a><small class="muted">${done.size} of ${total} done · ${q.length - idx} left in queue · ${mode === "type" ? "⌨️ typing" : mode === "mc" ? "🔘 choice" : "🔁 flip"}</small></div>
        <div class="bar wide"><i style="width:${pct}%"></i></div>
        <div class="fc" id="fc"><div class="fc-face">${x.type === "c" && mode === "mc" ? `<div class="fc-ico">${x.k.icon}</div>` : ""}${mode === "mc" && x.type === "c" ? "" : faceFront(x)}${mode === "mc" && x.type === "c" ? `<small class="muted">${esc(x.c.title)} · Day ${x.d.n}</small>` : ""}${body}</div></div>
        <div class="fcbar"><div class="row fc-actions" id="act">${act}${x.type === "c" ? `<button class="star" id="fcstar" title="Bookmark">${isBm(x.key) ? "★" : "☆"}</button>` : ""}</div>
        <div class="row between fcnav noprint"><button class="btn sm ghost" id="prevc" ${idx === 0 ? "disabled" : ""}>← Previous <small class="kbhint">(←)</small></button><button class="btn sm ghost" id="skipc">Skip, don't rate → <small class="kbhint">(→)</small></button></div></div>`;
      $("#exit").onclick = setup; $("#prevc").onclick = goPrev; $("#skipc").onclick = goSkip;
      /* phone: swipe the card right = previous, left = skip (mostly-horizontal, long enough; ignored while typing) */
      let t0 = null; const fcEl = $("#fc");
      fcEl.ontouchstart = e => { const t = e.changedTouches[0]; t0 = { x: t.clientX, y: t.clientY }; };
      fcEl.ontouchend = e => { if (!t0 || e.target.closest("textarea,input")) return; const t = e.changedTouches[0], dx = t.clientX - t0.x, dy = t.clientY - t0.y; t0 = null;
        if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) dx > 0 ? goPrev() : goSkip(); };
      if (x.type === "c") $("#fcstar").onclick = e => { e.target.textContent = toggleBm(x.key) ? "★" : "☆"; };
      if (mode === "flip") $("#flip").onclick = revealFlip;
      if (mode === "type") {
        const ta = $("#typed"); setTimeout(() => ta.focus(), 30);
        ta.onkeydown = e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); checkTyped(); } };
        $("#check").onclick = checkTyped; $("#idk").onclick = () => { ta.value = ""; checkTyped(); };
      }
      if (mode === "mc") m.querySelectorAll(".fcopts .opt").forEach(bn => bn.onclick = () => choose(+bn.dataset.i));
    }
    function goPrev() { if (idx > 0) { idx--; show(); } }
    function goSkip() { idx++; show(); }
    function rateRow(suggest) {
      const x = q[idx], b = boxOf(x.key);
      $("#act").innerHTML = ["again", "good", "easy"].map((r, i) => `<button class="btn rate ${r} ${suggest === r ? "sug" : ""}" data-r="${r}">${r[0].toUpperCase() + r.slice(1)}<small>${suggest === r ? "suggested · " : ""}${ivLabel(b, r)} (${i + 1})</small></button>`).join("");
      m.querySelectorAll(".rate").forEach(b2 => b2.onclick = () => rate(b2.dataset.r));
    }
    function swapFace(html) {
      const x = q[idx], fc = $("#fc"); if (fc.firstElementChild) fc.firstElementChild.classList.add("flipout");
      setTimeout(() => { if (q[idx] === x && $("#fc")) $("#fc").innerHTML = `<div class="fc-face back flipin">${html}</div>`; }, 160);
    }
    function revealFlip() { flipped = true; swapFace(faceBack(q[idx])); rateRow(); }
    function checkTyped() {
      if (flipped) return; flipped = true;
      const x = q[idx], ans = ($("#typed") || { value: "" }).value, g = gradeTyped(ans, refText(x), x.type === "c" ? 8 : 6);
      const chips = g.hit.map(t => `<span class="kw ok">✔ ${esc(t.w)}</span>`).concat(g.miss.map(t => `<span class="kw miss">✘ ${esc(t.w)}</span>`)).join("");
      const verdict = !ans.trim() ? "No answer written" : g.cov >= 0.6 ? "Great: you covered most key points" : g.cov >= 0.3 ? "Partly there: some key points missing" : "Few key points matched";
      swapFace(`<div class="yours"><small class="muted">Your answer</small><p>${ans.trim() ? esc(ans) : "<i>(blank)</i>"}</p></div>
        <div class="kwrow"><b>${verdict}</b> <span class="muted small">(${g.hit.length}/${g.hit.length + g.miss.length} key terms)</span><div>${chips}</div>
        <small class="muted">This is a keyword check, not a grader. Judge honestly, and compare with the model answer below.</small></div>${faceBack(x)}`);
      rateRow(g.suggest);
    }
    function choose(i) {
      if (flipped) return; flipped = true;
      const x = q[idx], good = i === cur.a;
      m.querySelectorAll(".fcopts .opt").forEach(bn => { bn.disabled = true; const k = +bn.dataset.i; if (k === cur.a) bn.classList.add("right"); else if (k === i) bn.classList.add("wrong"); });
      const face = $(".fc-face"); face.insertAdjacentHTML("beforeend", `<div class="mcback"><div class="fb ${good ? "good" : "bad"}"><b>${good ? "Correct ✔" : "Not quite ✖"}</b></div>${faceBack(x)}</div>`);
      rateRow(good ? "good" : "again"); $(".mcback").scrollIntoView({ block: "nearest" });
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
