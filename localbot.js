/* Offline course chatbot: answers questions from the content already in the app (concepts, quiz explanations,
   your notes). No account, no AI service, no network. It retrieves the best-matching pieces and arranges them;
   it does not invent text, so when nothing matches it says so and points to a Google search instead. */
const LB_STOP = new Set(("a an the and or but if then so of to in on at by for from with without as is are was were be been being do does did done can could should would will shall may might must " +
  "i me my we our you your it its this that these those there here what which who whom whose why how when where whats explain tell give show please define meaning mean means about into over under than too very " +
  "just also not no yes any some more most much many get got have has had make made use used using like want need know understand help " +
  "difference differ differs different versus vs compare comparison better best pros cons advantage advantages disadvantage disadvantages tradeoff tradeoffs example examples analogy simple easy eli5 layman intuition interview work works working").split(/\s+/));
const lbStem = w => w.length > 5 && /(ing|ies)$/.test(w) ? w.replace(/ies$/, "y").replace(/ing$/, "") : w.length > 4 && /(ed|es)$/.test(w) ? w.replace(/(ed|es)$/, "") : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w;
const lbTok = s => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ").filter(w => w && !LB_STOP.has(w) && (w.length > 1 || /\d/.test(w))).map(lbStem);

let LB_IDX = null, LB_SIG = "";
function lbSig() { return COURSE_LIST.map(c => c.id + c.days.length).join(",") + "|" + S.notes.length + "|" + Object.keys(S.cnotes).length; }
function lbBuild() {
  const docs = [];
  const add = (o, title, body, w) => { const tt = lbTok(title), bt = lbTok(body), tf = {}; bt.forEach(t => tf[t] = (tf[t] || 0) + 1); const tt2 = {}; tt.forEach(t => tt2[t] = (tt2[t] || 0) + 1); docs.push(Object.assign(o, { tf, tt: tt2, w })); };
  COURSE_LIST.forEach(c => c.days.forEach(d => {
    (d.concepts || []).forEach((k, i) => add({ kind: "c", c, d, k, i }, k.t, [k.real, k.how, k.trade, k.ask, S.cnotes[uk(d, i)]].filter(Boolean).join(" "), 1));
    (d.quiz || []).forEach((q, i) => add({ kind: "q", c, d, q, i }, q.q, q.opts[q.a] + " " + q.why, 0.75));
  }));
  S.notes.forEach(n => add({ kind: "n", n }, n.title, n.body, 0.9));
  const df = {}; docs.forEach(x => new Set([...Object.keys(x.tf), ...Object.keys(x.tt)]).forEach(t => df[t] = (df[t] || 0) + 1));
  const N = docs.length; LB_IDX = { docs, idf: t => Math.log(1 + N / (df[t] || 0.5)) }; LB_SIG = lbSig();
}

/* where the user is asking from: the concept a doubt came from, or the course/day named in its context */
function lbContext(d) {
  const out = {};
  const r = d && d.ref && typeof resolveKey === "function" ? resolveKey(d.ref) : null;
  if (r && !r.gone && r.k) { out.cid = r.c.id; out.dayN = r.d.n; out.key = r.k; return out; }
  const ctx = (d && d.ctx) || "", c = COURSE_LIST.find(c => ctx.startsWith(c.title)), m = /Day (\d+)/.exec(ctx);
  if (c) out.cid = c.id; if (c && m) out.dayN = +m[1];
  if (c && m) { const dd = c.days.find(x => x.n === +m[1]), k = dd && dd.concepts.find(k => ctx.endsWith(" · " + k.t)); if (k) out.key = k; }
  if (!c) { const h = /#\/c\/([^/]+)(?:\/day\/(\d+))?/.exec(location.hash); if (h) { out.cid = h[1]; if (h[2]) out.dayN = +h[2]; } }
  return out;
}

function lbSearch(query, ctx) {
  if (!LB_IDX || LB_SIG !== lbSig()) lbBuild();
  const qt = [...new Set(lbTok(query))]; if (!qt.length) return { hits: [], cover: 0 };
  const { docs, idf } = LB_IDX, total = qt.reduce((s, t) => s + idf(t), 0), ql = " " + lbTok(query).join(" ") + " ";
  const hits = [];
  docs.forEach(x => {
    let sc = 0, got = 0;
    qt.forEach(t => { const a = x.tt[t] || 0, b = x.tf[t] || 0; if (!a && !b) return; got += idf(t); sc += idf(t) * (a ? 2.2 : 0) + idf(t) * (b / (b + 1.5)) * 1.3; });
    if (!sc) return;
    const cover = got / total;
    if (x.kind !== "n" && ctx) { if (x.c.id === ctx.cid) sc *= 1.25; if (x.c.id === ctx.cid && x.d.n === ctx.dayN) sc *= 1.2; if (x.k && ctx.key && x.k === ctx.key) sc *= 1.5; }
    if (x.kind === "c" && ql.includes(" " + lbTok(x.k.t).join(" ") + " ")) sc *= 1.4;   /* the whole concept title is in the question */
    hits.push({ x, sc: sc * x.w * (0.6 + cover), cover });
  });
  hits.sort((a, b) => b.sc - a.sc);
  return { hits, cover: hits[0] ? hits[0].cover : 0 };
}

const lbLink = x => x.kind === "c" ? `[${x.k.icon} ${x.k.t}](#/c/${x.c.id}/day/${x.d.n}/learn/${x.i})` : x.kind === "q" ? `[Quiz · ${x.c.title} Day ${x.d.n}](#/c/${x.c.id}/day/${x.d.n}/quiz)` : `[📝 ${x.n.title}](#/notes)`;
const lbClean = s => String(s).replace(/[\[\]()]/g, m => ({ "[": "‹", "]": "›", "(": "(", ")": ")" }[m])).replace(/\n+/g, " ");

function lbAnswerCore(question, d, history) {
  const ctx = lbContext(d); let q = question;
  /* short follow-up ("why?", "give an example") borrows the previous question's topic */
  if (lbTok(q).length < 2 && history) { const prev = [...history].reverse().find(m => m.role === "user"); if (prev) q = prev.content + " " + q; else if (d && d.text && d.text !== question) q = d.text + " " + q; }
  const low = question.toLowerCase();
  const order = /\b(vs|versus|difference|differ|compare|better|trade-?offs?|pros|cons|advantages?|disadvantages?)\b|when (should|to)/.test(low) ? ["trade", "how", "real"]
    : /example|analogy|real.?life|simple|eli5|easy|layman|intuition/.test(low) ? ["real", "how", "trade"]
    : /interview|asked|ask me/.test(low) ? ["ask", "how", "trade"] : ["how", "real", "trade"];
  const label = { real: "🌍 Real-life picture", how: "⚙️ How it works", trade: "⚖️ Tradeoffs", ask: "🎤 Interview check" };
  const { hits, cover } = lbSearch(q, ctx), top = hits[0];
  /* small terms inside concepts (resolver, TLD, TTL, PCB ...) come from the glossary */
  const gtoks = lbTok(lbTok(question).length ? question : q).length || 1, gm = glossaryFind(lbTok(question).length ? question : q, ctx).filter(o => o.sc >= 3).slice(0, 4);
  const gcov = gm.reduce((s, o) => s + o.used, 0) / gtoks, gUse = gm.length && (gcov >= 0.3 || gm.some(o => o.here));
  const intent = /\b(vs|versus|difference|differ|compare|better)\b/.test(low) ? "compare" : /example|analogy|real.?life|eli5|layman|intuition/.test(low) ? "example" : /\bwhy\b/.test(low) ? "why" : /\bhow\b/.test(low) ? "how" : "what";
  const partOf = g => { if (!g.in) return ""; const c = COURSE_LIST.find(c => c.id === g.in[0]), dd = c && c.days.find(d => d.concepts.some(k => k.t === g.in[1])), i = dd ? dd.concepts.findIndex(k => k.t === g.in[1]) : -1;
    return dd ? `\nPart of: ${lbLink({ kind: "c", c, d: dd, k: dd.concepts[i], i })} (${c.title}, Day ${dd.n})` : ""; };
  let gParts = [];
  if (gUse && intent === "compare" && gm.length >= 2) {   /* "A vs B": side-by-side, one line each, then the details */
    const two = gm.slice(0, 2);
    gParts = [`**⚖️ ${two[0].g.t} vs ${two[1].g.t}**\n` + two.map(o => `- **${o.g.t}:** ${kbParts(o.g).def}`).join("\n"), ...two.map(o => kbFrame(o.g, "how") + partOf(o.g))];
  } else if (gUse) gParts = gm.map(o => kbFrame(o.g, intent) + partOf(o.g));
  const gq = `${(COURSE_LIST.find(c => c.id === ctx.cid) || {}).title || ""} ${q}`.trim();
  const google = `[🔎 Search Google for this](https://www.google.com/search?q=${encodeURIComponent(gq + " interview questions")})`;
  const foot = "\n\n📚 Offline answer built from your own course content and notes. No account or AI needed.";
  if (gParts.length && (!top || top.sc < 1.6 || cover < 0.34)) return { text: gParts.join("\n\n") + "\n\n" + google + foot, gl: gm.map(o => o.g), main: null, found: true, intent };
  if (!top || top.sc < 1.6 || cover < 0.34) {
    const near = hits.filter(h => h.x.kind !== "q").slice(0, 3);
    return { found: false, near, text: "I couldn't find that in your courses or notes, so I won't guess." +
      (near.length ? "\n\nClosest things I do have:\n" + near.map(h => `- ${lbLink(h.x)}`).join("\n") : "") +
      `\n\nTry different keywords (the concept's name works best), or ${google}. You can also write your own answer in the box below the doubt once you find it.` + foot };
  }
  const parts = [], used = new Set();
  if (gParts.length) parts.push(...gParts, "**In context:**");
  const concepts = hits.filter(h => h.x.kind === "c");
  const main = top.x.kind === "c" ? top.x : (concepts[0] && concepts[0].sc > top.sc * 0.5 ? concepts[0].x : null);
  const secs = [];
  if (main) {
    secs.push(main); used.add(main);
    const second = concepts.find(h => h.x !== main && h.sc >= concepts[0].sc * 0.5);
    if (second && order[0] === "trade") secs.push(second.x);
  }
  secs.forEach(x => {
    const body = (x.k.trade && order[0] === "trade" && secs.length > 1 ? [order[0], order[1]] : order).filter(k => x.k[k]).slice(0, secs.length > 1 ? 2 : 3);
    parts.push(`**${x.k.icon} ${x.k.t}** · ${x.c.title}, Day ${x.d.n}\n` + body.map(k => `**${label[k]}:** ${lbClean(x.k[k])}`).join("\n\n"));
  });
  if (!main) {   /* best match was a quiz question or a note */
    const x = top.x;
    if (x.kind === "q") parts.push(`**Quiz question from ${x.c.title}, Day ${x.d.n}:** ${lbClean(x.q.q)}\n**Answer:** ${lbClean(x.q.opts[x.q.a])}\n${lbClean(x.q.why)}`);
    else parts.push(`**From your note "${lbClean(x.n.title)}":**\n${lbClean(x.n.body).slice(0, 600)}`);
    used.add(x);
  }
  const qz = hits.find(h => h.x.kind === "q" && !used.has(h.x) && h.sc > top.sc * 0.45);
  if (qz && main) parts.push(`**Related quiz question:** ${lbClean(qz.x.q.q)}\n**Answer:** ${lbClean(qz.x.q.opts[qz.x.q.a])}. ${lbClean(qz.x.q.why)}`);
  const more = hits.filter(h => !used.has(h.x) && h !== qz && h.x.kind !== "q" && h.sc > top.sc * 0.35).slice(0, 3);
  parts.push("**Go deeper:** " + [lbLink(top.x.kind === "c" ? top.x : (main || top.x)), ...more.map(h => lbLink(h.x))].filter((v, i, a) => a.indexOf(v) === i).join(" · ") + "\n\n" + google);
  return { text: parts.join("\n\n") + foot, gl: gUse ? gm.map(o => o.g) : [], main, found: true, intent, order };
}

/* ---------- "Did you mean": fix typos against the words the app actually knows ---------- */
let LB_VOCAB = null, LB_VSIG = "";
function lbVocab() {
  const sig = lbSig(); if (LB_VOCAB && LB_VSIG === sig) return LB_VOCAB;
  const freq = new Map(), addText = t => String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ").forEach(w => { if (w.length > 2) freq.set(w, (freq.get(w) || 0) + 1); });
  COURSE_LIST.forEach(c => { addText(c.title); c.days.forEach(d => { addText(d.title); (d.concepts || []).forEach(k => [k.t, k.real, k.how, k.trade, k.ask].forEach(addText)); (d.quiz || []).forEach(q => { addText(q.q); q.opts.forEach(addText); addText(q.why); }); }); });
  if (typeof GLOSSARY !== "undefined") GLOSSARY.forEach(g => { addText(g.t); g.a.forEach(a => addText(a.replace(/^~/, ""))); addText(g.d); });
  S.notes.forEach(n => { addText(n.title); addText(n.body); });
  const stems = new Set([...freq.keys()].map(lbStem));
  LB_VSIG = sig; return (LB_VOCAB = { freq, stems, words: [...freq.keys()] });
}
function lbDist(a, b, max) {   /* Damerau-Levenshtein (adjacent swaps count as 1), gives up above max */
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p2 = null, p = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const c = [i]; let best = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
      c.push(v); if (v < best) best = v;
    }
    if (best > max) return max + 1; p2 = p; p = c;
  }
  return p[b.length];
}
function lbCorrect(question) {
  const V = lbVocab(), changes = []; let unknown = 0;
  const fixed = question.replace(/[A-Za-z][A-Za-z0-9]*/g, w => {
    const lw = w.toLowerCase();
    if (lw.length < 4 || LB_STOP.has(lw) || V.freq.has(lw) || V.stems.has(lbStem(lw))) return w;
    const max = lw.length <= 5 ? 1 : 2; let best = null, bd = max + 1, bf = 0;
    for (const v of V.words) { if (v[0] !== lw[0] && lw.length < 7) continue; const dd = lbDist(lw, v, max); if (dd < bd || (dd === bd && V.freq.get(v) > bf)) { best = v; bd = dd; bf = V.freq.get(v); } }
    if (!best || bd > max) { unknown++; return w; }
    changes.push([w, best]); return best;
  });
  /* a word we can't place at all ("sourdough") means the question is probably off-topic: don't force-correct it */
  return unknown ? { fixed: question, changes: [] } : { fixed, changes };
}

/* ---------- suggested follow-ups (tappable chips under an answer) ---------- */
const lbShort = t => t.replace(/\s*\(.*?\)\s*/g, " ").trim();
function lbChips(core, question) {
  const out = [], add = (label, q) => { if (out.length < 5 && !out.some(o => o.q.toLowerCase() === q.toLowerCase())) out.push({ label, q }); };
  if (!core.found) {   /* "did you mean": closest known terms and concepts */
    const ql = question.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(w => w.length > 3 && !LB_STOP.has(w));
    const cands = [];
    if (typeof GLOSSARY !== "undefined") GLOSSARY.forEach(g => g.a.forEach(a => { a = a.replace(/^~/, ""); const at = a.toLowerCase(); ql.forEach(w => { const dd = lbDist(w, at, 2); if (dd <= 2 && dd / at.length <= 0.34 && at.length > 3) cands.push({ name: lbShort(g.t), dd: dd / at.length }); }); }));
    COURSE_LIST.forEach(c => c.days.forEach(d => (d.concepts || []).forEach(k => lbTok(k.t).forEach(t => ql.forEach(w => { const dd = lbDist(w, t, 2); if (dd <= 2 && t.length > 3) cands.push({ name: k.t, dd: dd / t.length }); })))));
    cands.sort((a, b) => a.dd - b.dd).forEach(cn => add("❔ " + cn.name + "?", "What is " + cn.name + "?"));
    (core.near || []).forEach(h => h.x.kind === "c" && add("📖 " + h.x.k.t, "What is " + h.x.k.t + "?"));
    return out;
  }
  const g = core.gl && core.gl[0], k = core.main && core.main.k;
  if (g) {
    const name = lbShort(g.t);
    if (core.intent !== "example") add("💡 Example", `Give an example of ${name}`);
    if (core.intent !== "how") add("⚙️ How it works", `How does ${name} work?`);
    const sib = typeof GLOSSARY !== "undefined" && g.in ? GLOSSARY.filter(o => o !== g && o.in && o.in[0] === g.in[0] && o.in[1] === g.in[1] && !core.gl.includes(o)) : [];
    if (sib[0]) add(`⚖️ vs ${lbShort(sib[0].t)}`, `${name} vs ${lbShort(sib[0].t)}`);
    sib.slice(0, 2).forEach(o => add("📖 " + lbShort(o.t), `What is ${lbShort(o.t)}?`));
    if (g.in) add("🎤 Interview question", `Interview question on ${g.in[1]}`);
  } else if (k) {
    if (!core.order || core.order[0] !== "real") add("💡 Real-life example", `Give an example of ${k.t}`);
    if (!core.order || core.order[0] !== "trade") add("⚖️ Tradeoffs", `What are the tradeoffs of ${k.t}?`);
    if (k.ask && (!core.order || core.order[0] !== "ask")) add("🎤 Interview question", `Interview question on ${k.t}`);
    if (typeof GLOSSARY !== "undefined") GLOSSARY.filter(o => o.in && o.in[0] === core.main.c.id && o.in[1] === k.t).slice(0, 3).forEach(o => add("📖 " + lbShort(o.t), `What is ${lbShort(o.t)}?`));
  }
  return out;
}

/* full answer: typo fix + core answer + follow-up chips */
function localAnswerFull(question, d, history) {
  /* try the question as typed; only if nothing is found, try it with typos fixed */
  let core = lbAnswerCore(question, d, history), q = question, note = "";
  if (!core.found) {
    const fx = lbCorrect(question);
    if (fx.changes.length) { const c2 = lbAnswerCore(fx.fixed, d, history);
      if (c2.found) { core = c2; q = fx.fixed; note = `🔤 Did you mean **${fx.fixed}**? Showing results for that (you typed: ${fx.changes.map(c => c[0]).join(", ")}).\n\n`; } }
  }
  return { text: note + core.text, chips: lbChips(core, q), core };
}
function localAnswer(question, d, history) { return localAnswerFull(question, d, history).text; }
