/* In-app course builder: create/edit courses (days, concepts, quiz, animation boxes+steps, paths). Autosaves to localStorage. */
let bDay = 0;

const blankConcept = () => ({ t: "", icon: "💡", real: "", how: "", trade: "", ask: "" });
const blankQ = () => ({ q: "", opts: ["", "", "", ""], a: 0, why: "" });
const blankDay = () => ({ phase: "Basics", title: "", concepts: [blankConcept()], quiz: [], flow: { nodes: [], steps: [] } });
const newRaw = () => ({ id: "c" + Date.now().toString(36), builder: true, title: "", icon: "📘", desc: "", level: "Custom", days: [blankDay()], paths: [] });
const rawById = id => S.customCourses.find(r => String(r.id || r.title) === id);

function setByPath(obj, path, val) {
  const ks = path.split("."); let o = obj;
  for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]];
  o[ks[ks.length - 1]] = val;
}

function viewBuilder(m, id) {
  let raw;
  if (id === "new") { raw = newRaw(); S.customCourses.push(raw); save(); location.replace("#/build/" + raw.id); return; }
  raw = rawById(id);
  if (!raw) { location.hash = "#/"; return; }
  raw.builder = true; raw.days = raw.days || []; raw.paths = raw.paths || [];
  if (!raw.days.length) raw.days.push(blankDay());
  bDay = Math.min(bDay, raw.days.length - 1);

  const input = (p, v, ph, extra = "") => `<input data-p="${p}" value="${esc(v || "")}" placeholder="${esc(ph)}" ${extra}>`;
  const area = (p, v, ph, rows = 2) => `<textarea data-p="${p}" rows="${rows}" placeholder="${esc(ph)}">${esc(v || "")}</textarea>`;
  const saved = () => { const s = $("#bsaved"); if (s) s.textContent = "Saved ✓"; };

  function draw() {
    const d = raw.days[bDay], P = `days.${bDay}`;
    const nodes = d.flow.nodes;
    const opt = (sel) => `<option value="">— pick —</option>` + nodes.map(n => `<option value="${n.id}" ${n.id === sel ? "selected" : ""}>${esc((n.e || "") + " " + (n.l || n.id))}</option>`).join("");
    d.flow.steps.forEach(s => { s.send = s.send || []; if (!s.send.length) s.send.push(["", "", ""]); });
    let ok = true, why = ""; try { normalizeCourse(raw, true); } catch (e) { ok = false; why = e.message || e; }

    m.innerHTML = `
    <div class="crumbs"><a href="#/">Library</a> › Course builder</div>
    <div class="row between"><h1>🛠️ Build your course</h1><span class="muted small" id="bsaved">Autosaves as you type</span></div>
    <div class="card">
      <div class="brow"><label>Icon${input("icon", raw.icon, "📘", 'style="width:70px"')}</label><label style="flex:1">Course title *${input("title", raw.title, "e.g. DBMS, Computer Networks, Docker")}</label><label>Level${input("level", raw.level, "Beginner", 'style="width:140px"')}</label></div>
      <label>One-line description${input("desc", raw.desc, "What will someone learn?")}</label>
      <div class="row"><a id="bopen" class="btn sm ${ok ? "" : "disabled"}" ${ok ? `href="#/c/u-${slug(raw.id || raw.title)}"` : ""}>▶ Open course</a>
        <button class="btn sm ghost" data-act="export">⬇ Export JSON</button><button class="btn sm ghost" data-act="delete">Delete course</button>
        <span id="bstat" class="small ${ok ? "muted" : "warn"}">${ok ? "Course is live in the library." : "Not in the library yet: " + esc(why) + " (need a title and at least 1 day with a titled concept that has some text)."}</span></div>
    </div>

    <h2>Days</h2>
    <div class="tabs">${raw.days.map((x, i) => `<a data-act="day" data-i="${i}" class="${i === bDay ? "on" : ""}">Day ${i + 1}${x.title ? ": " + esc(x.title.slice(0, 14)) : ""}</a>`).join("")}<a data-act="add-day">+ Add day</a></div>
    <div class="card">
      <div class="brow"><label style="flex:1">Day title${input(P + ".title", d.title, "e.g. Normalization")}</label><label>Group / phase${input(P + ".phase", d.phase, "e.g. Basics", 'style="width:170px"')}</label>
        <button class="btn sm ghost" data-act="del-day">Delete this day</button></div>
    </div>

    <h3>1 · Concepts <small class="muted">(learners drill down: real-life → how it works → tradeoffs → interview check)</small></h3>
    ${d.concepts.map((c, i) => `<div class="card bcard"><div class="brow"><label>Icon${input(`${P}.concepts.${i}.icon`, c.icon, "💡", 'style="width:70px"')}</label>
        <label style="flex:1">Concept name *${input(`${P}.concepts.${i}.t`, c.t, "e.g. Primary key")}</label><button class="btn sm ghost" data-act="del-concept" data-i="${i}">✕</button></div>
      <label>🌍 Real-life example / analogy${area(`${P}.concepts.${i}.real`, c.real, "Explain it like a story from everyday life")}</label>
      <label>⚙️ How it works${area(`${P}.concepts.${i}.how`, c.how, "The technical explanation")}</label>
      <label>⚖️ Tradeoffs / pitfalls${area(`${P}.concepts.${i}.trade`, c.trade, "When does it break or cost you?")}</label>
      <label>🎤 Interview check question${input(`${P}.concepts.${i}.ask`, c.ask, "A question to test yourself")}</label></div>`).join("")}
    <button class="btn sm" data-act="add-concept">+ Add concept</button>

    <h3>2 · Daily quiz <small class="muted">(pick the correct option with the radio button)</small></h3>
    ${d.quiz.map((q, i) => `<div class="card bcard"><div class="brow"><label style="flex:1">Question ${i + 1}${input(`${P}.quiz.${i}.q`, q.q, "Type the question")}</label><button class="btn sm ghost" data-act="del-q" data-i="${i}">✕</button></div>
      ${q.opts.map((o, k) => `<div class="optrow"><input type="radio" name="ans-${bDay}-${i}" data-p="${P}.quiz.${i}.a" data-num="1" value="${k}" ${+q.a === k ? "checked" : ""} title="Correct answer">${input(`${P}.quiz.${i}.opts.${k}`, o, "Option " + "ABCD"[k])}</div>`).join("")}
      <label>Why is it correct? (shown after answering)${input(`${P}.quiz.${i}.why`, q.why, "Short explanation")}</label></div>`).join("")}
    <button class="btn sm" data-act="add-q">+ Add question</button>

    <h3>3 · Animation <small class="muted">(optional: boxes that send messages to each other)</small></h3>
    <div class="card">
      <p class="muted small">Step A: add boxes (e.g. Client, Server, Database). Step B: add steps; each step moves one message from one box to another with a caption.</p>
      <div class="chips">${nodes.map((n, i) => `<span class="chip">${input(`${P}.flow.nodes.${i}.e`, n.e, "🙂", 'style="width:54px"')}${input(`${P}.flow.nodes.${i}.l`, n.l, "Box name", 'style="width:130px"')}<button class="btn sm ghost" data-act="del-node" data-i="${i}">✕</button></span>`).join("")}
        <button class="btn sm" data-act="add-node">+ Add box</button></div>
      ${d.flow.steps.map((s, i) => `<div class="step"><b>${i + 1}.</b>${input(`${P}.flow.steps.${i}.say`, s.say, "Caption shown to the learner, e.g. Client asks the server for the page")}
        ${s.send.map((p, k) => `<div class="brow"><select data-p="${P}.flow.steps.${i}.send.${k}.0">${opt(p[0])}</select><span>→</span><select data-p="${P}.flow.steps.${i}.send.${k}.1">${opt(p[1])}</select>${input(`${P}.flow.steps.${i}.send.${k}.2`, p[2], "message label", 'style="width:150px"')}</div>`).join("")}
        <button class="btn sm ghost" data-act="del-step" data-i="${i}">✕ remove step</button></div>`).join("")}
      <div class="row"><button class="btn sm" data-act="add-step" ${nodes.length < 2 ? "disabled" : ""}>+ Add step</button><button class="btn sm ghost" data-act="prev">▶ Preview animation</button></div>
      <div id="bprev"></div>
    </div>

    <h2>Paths <small class="muted">(optional: let learners study a subset of days)</small></h2>
    ${raw.paths.map((p, i) => `<div class="card bcard"><div class="brow"><label style="flex:1">Path name${input(`paths.${i}.title`, p.title, "e.g. Quick revision")}</label><button class="btn sm ghost" data-act="del-path" data-i="${i}">✕</button></div>
      <div class="row">${raw.days.map((x, k) => `<label class="sw"><input type="checkbox" data-act="pday" data-i="${i}" data-n="${k + 1}" ${(p.days || []).includes(k + 1) ? "checked" : ""}> Day ${k + 1}</label>`).join("")}</div></div>`).join("")}
    <button class="btn sm" data-act="add-path">+ Add path</button>
    <p class="muted small">A "Full course" path with all days is always included.</p>`;
  }
  draw();

  const rerender = () => { draw(); };
  function refreshStatus() {
    let ok = true, why = ""; try { normalizeCourse(raw, true); } catch (e) { ok = false; why = e.message || e; }
    const st = $("#bstat"), op = $("#bopen"); if (!st || !op) return;
    st.className = "small " + (ok ? "muted" : "warn");
    st.textContent = ok ? "Course is live in the library." : "Not in the library yet: " + why + " (need a title and at least 1 day with a titled concept that has some text).";
    op.classList.toggle("disabled", !ok);
    if (ok) op.href = "#/c/u-" + slug(raw.id || raw.title); else op.removeAttribute("href");
  }
  m.oninput = e => {
    const el = e.target, p = el.dataset.p; if (!p) return;
    if (el.type === "radio" && !el.checked) return;
    setByPath(raw, p, el.dataset.num ? +el.value : el.value); save(); saved(); refreshStatus();
  };
  m.onchange = e => {
    const el = e.target;
    if (el.dataset.act === "pday") {
      const p = raw.paths[+el.dataset.i], n = +el.dataset.n; p.days = p.days || [];
      p.days = el.checked ? [...new Set([...p.days, n])].sort((x, y) => x - y) : p.days.filter(x => x !== n); save(); saved();
    }
  };

  m.onclick = e => {
    const b = e.target.closest("[data-act]"); if (!b || b.type === "checkbox") return;
    const act = b.dataset.act, i = +b.dataset.i, d = raw.days[bDay];
    const done = () => { save(); rerender(); };
    if (act === "day") { bDay = i; rerender(); }
    else if (act === "add-day") { raw.days.push(blankDay()); bDay = raw.days.length - 1; done(); }
    else if (act === "del-day") {
      if (raw.days.length < 2) { toast("A course needs at least one day"); return; }
      if (!confirm("Delete this day?")) return;
      const n = bDay + 1; raw.days.splice(bDay, 1);
      raw.paths.forEach(p => { p.days = (p.days || []).filter(x => x !== n).map(x => x > n ? x - 1 : x); });
      bDay = Math.max(0, bDay - 1); done();
    }
    else if (act === "add-concept") { d.concepts.push(blankConcept()); done(); }
    else if (act === "del-concept") { d.concepts.splice(i, 1); done(); }
    else if (act === "add-q") { d.quiz.push(blankQ()); done(); }
    else if (act === "del-q") { d.quiz.splice(i, 1); done(); }
    else if (act === "add-node") {
      const used = d.flow.nodes.map(n => +String(n.id).replace(/\D/g, "") || 0);
      d.flow.nodes.push({ id: "n" + (Math.max(0, ...used) + 1), l: "", e: ["🙂", "🖥️", "🗄️", "⚡", "📦", "🌐"][d.flow.nodes.length % 6] }); done();
    }
    else if (act === "del-node") {
      const id = d.flow.nodes[i].id; d.flow.nodes.splice(i, 1);
      d.flow.steps.forEach(s => { s.send = (s.send || []).filter(p => p[0] !== id && p[1] !== id); }); done();
    }
    else if (act === "add-step") { d.flow.steps.push({ say: "", send: [["", "", ""]] }); done(); }
    else if (act === "del-step") { d.flow.steps.splice(i, 1); done(); }
    else if (act === "prev") {
      const f = normFlow(d.flow);
      if (!f) { toast("Add at least 1 named box and 1 step with a caption or message first"); return; }
      mountAnim($("#bprev"), f);
    }
    else if (act === "add-path") { raw.paths.push({ id: "p" + Date.now().toString(36), title: "", icon: "🧭", days: [] }); done(); }
    else if (act === "del-path") { raw.paths.splice(i, 1); done(); }
    else if (act === "export") {
      try {
        const c = normalizeCourse(raw, true);
        const out = { id: slug(raw.id || raw.title), title: c.title, icon: c.icon, desc: c.desc, level: c.level, days: c.days.map(x => ({ phase: x.phase, title: x.title, concepts: x.concepts, quiz: x.quiz, flow: x.flow })), paths: c.paths.filter(p => p.id !== "full") };
        const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: "application/json" }));
        a.download = (slug(c.title) || "course") + ".json"; a.click();
      } catch (err) { toast("Nothing to export yet: " + (err.message || err)); }
    }
    else if (act === "delete") {
      if (!confirm("Delete this whole course?")) return;
      S.customCourses = S.customCourses.filter(r => r !== raw); save(); location.hash = "#/";
    }
  };
}
