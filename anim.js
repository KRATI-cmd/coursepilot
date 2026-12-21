/* Tiny animation engine: nodes + moving packets + captions, driven by async scripts. */
const ANIMS = {};
let _runId = 0;

function flowToDef(f) {
  return { nodes: f.nodes || [], edges: f.edges || [], scripts: { "Flow": async a => {
    for (const st of f.steps || []) {
      if (st.say) a.say(st.say);
      (st.flash || []).forEach(n => a.flash(n));
      if (st.send && st.send.length) await a.sendMany(st.send.map(([x, y, label, cls]) => [x, y, { label: label || "", cls: cls || "" }]));
      else await a.wait(700);
    }
  } } };
}

function mountAnim(host, key) {
  const def = (key && typeof key === "object") ? (key.steps ? flowToDef(key) : null) : ANIMS[key];
  _runId++;
  host.innerHTML = "";
  if (!def) { host.innerHTML = '<p class="muted">No animation for this topic.</p>'; return; }
  if (def.custom) { def.custom(host); return; }

  const names = Object.keys(def.scripts);
  let current = names[0], speed = 1, paused = false, autoPause = false, finished = false, texts = [], stepNo = 0;
  let waiters = []; const active = new Set();

  host.innerHTML = `
    <div class="anim-bar"><div class="seg" id="seg"></div>
      <div class="speedseg" id="spd">${[0.5, 1, 2].map(v => `<button data-v="${v}" class="${v === 1 ? "on" : ""}">${v}×</button>`).join("")}</div></div>
    <div class="stage" id="stage"></div>
    <div class="caption" id="cap"><span id="capt">Loading…</span></div>
    <div class="transport">
      <button class="tbtn" id="restart" title="Restart">⏮</button>
      <button class="tbtn main" id="play" title="Play / pause">⏸</button>
      <button class="tbtn" id="next" title="Play the next step">Step ⏭</button>
      <input type="range" id="scrub" min="1" max="1" value="1" title="Jump to a step"><span class="muted small" id="stepn"></span>
    </div>
    <ol class="steps" id="steps"></ol>`;
  const $$ = s => host.querySelector(s);
  const seg = $$("#seg"), stage = $$("#stage"), capt = $$("#capt"), stepsEl = $$("#steps"), playBtn = $$("#play"), scrub = $$("#scrub"), stepn = $$("#stepn");
  seg.innerHTML = names.map(n => `<button data-n="${n}" class="${n === current ? "on" : ""}">${n}</button>`).join("");
  if (names.length < 2) seg.style.display = "none";

  function center(el) { const sr = stage.getBoundingClientRect(), r = el.getBoundingClientRect(); return { x: r.left - sr.left + r.width / 2, y: r.top - sr.top + r.height / 2 }; }

  function build() {
    stage.innerHTML = '<svg class="edges"></svg>';
    const svg = stage.querySelector("svg"), nodes = {};
    def.nodes.forEach((n, i) => {
      const d = document.createElement("div");
      d.className = "node"; d.style.left = n.x + "%"; d.style.top = n.y + "%"; d.style.animationDelay = (i * 70) + "ms";
      d.innerHTML = `<span class="ni">${n.e || "•"}</span><b>${n.l}</b><small class="sub"></small><i class="badge"></i>`;
      stage.appendChild(d); nodes[n.id] = d;
    });
    requestAnimationFrame(() => {
      const sr = stage.getBoundingClientRect(); svg.setAttribute("viewBox", `0 0 ${sr.width} ${sr.height}`);
      (def.edges || []).forEach(([a, b]) => {
        const p = center(nodes[a]), q = center(nodes[b]);
        svg.insertAdjacentHTML("beforeend", `<line data-k="${a}>${b}" x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}"/>`);
      });
    });
    return nodes;
  }

  /* dry run: collect the caption of every step so we can show an outline, the scrubber and jump-to-step */
  async function outline(name) {
    const out = [], noop = () => {};
    const api = { wait: async () => {}, say: t => out.push(t), sub: noop, badge: noop, flash: noop, mark: noop, send: async () => {}, sendMany: async () => {} };
    try { await def.scripts[name](api); } catch (e) { /* ignore */ }
    return out;
  }

  const gate = async () => { while (paused) await new Promise(r => waiters.push(r)); };
  const setPlayUI = () => { playBtn.textContent = finished ? "↻" : paused ? "▶" : "⏸"; playBtn.title = finished ? "Replay" : paused ? "Play" : "Pause"; };
  function pause() { paused = true; active.forEach(a => { try { a.pause(); } catch (e) {} }); setPlayUI(); }
  function resume() { paused = false; active.forEach(a => { try { a.play(); } catch (e) {} }); const w = waiters; waiters = []; w.forEach(r => r()); setPlayUI(); }
  function setStep(c) {
    stepNo = c; scrub.value = Math.max(1, c); stepn.textContent = c ? `${c}/${texts.length}` : "";
    stepsEl.querySelectorAll("li").forEach((li, i) => { li.classList.toggle("on", i === c - 1); li.classList.toggle("done", i < c - 1); });
    const on = stepsEl.querySelector("li.on"); if (on) stepsEl.scrollTop = Math.max(0, on.offsetTop - stepsEl.offsetTop - 40);
  }

  async function run(startAt = 1) {
    const id = ++_runId;
    const w = waiters; waiters = []; w.forEach(r => r());
    paused = false; autoPause = false; finished = false; active.clear(); setPlayUI();
    const nodes = build(); let c = 0, fast = startAt > 1;
    capt.textContent = "…"; setStep(0);
    const alive = () => { if (id !== _runId) throw "cancel"; };
    const sleep = async ms => { let left = ms; while (left > 0) { await gate(); alive(); const t = Math.min(40, left); await new Promise(r => setTimeout(r, t)); left -= t; } alive(); };
    const edgeLine = (a, b) => stage.querySelector(`line[data-k="${a}>${b}"], line[data-k="${b}>${a}"]`);
    const arrive = nid => {
      const n = nodes[nid]; n.classList.remove("recv"); void n.offsetWidth; n.classList.add("recv");
      const r = document.createElement("span"); r.className = "ripple"; n.appendChild(r); setTimeout(() => r.remove(), 800);
    };
    const api = {
      async wait(ms) { alive(); if (fast) return; await gate(); await sleep(ms / speed); },
      say(t) {
        alive(); c++; fast = c < startAt;
        capt.textContent = t; const cap = capt.parentElement; cap.classList.remove("pop"); void cap.offsetWidth; cap.classList.add("pop");
        setStep(c);
        if (!fast && autoPause) { autoPause = false; paused = true; active.forEach(a => { try { a.pause(); } catch (e) {} }); setPlayUI(); }
      },
      sub(nid, t) { nodes[nid].querySelector(".sub").textContent = t; },
      badge(nid, t) { const b = nodes[nid].querySelector(".badge"); b.textContent = t; b.style.display = t === "" ? "none" : "block"; if (t !== "" && !fast) { b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); } },
      flash(nid, cls = "ok") { if (fast) return; const n = nodes[nid]; n.classList.add(cls); setTimeout(() => n.classList.remove(cls), 900 / speed); },
      mark(nid, cls, on = true) { nodes[nid].classList.toggle(cls, on); },
      async send(a, b, o = {}) {
        alive(); if (fast) return; await gate(); alive();
        const p = center(nodes[a]), q = center(nodes[b]), line = edgeLine(a, b), dur = (o.dur || 900);
        if (line) line.classList.add("live");
        const mk = (cls, extra) => { const d = document.createElement("div"); d.className = "pkt " + (o.cls || "") + " " + cls; d.textContent = extra || ""; stage.appendChild(d); return d; };
        const dot = mk("", o.label || ""), h = dot.offsetHeight / 2;
        const frames = [{ transform: `translate(${p.x}px,${p.y - h}px)` }, { transform: `translate(${q.x}px,${q.y - h}px)` }];
        const opts = { duration: dur / speed, easing: "cubic-bezier(.45,.05,.25,1)", fill: "forwards" };
        const anims = [dot.animate(frames, opts)];
        const ghosts = [0.35, 0.18].map((op, i) => { const g = mk("ghost"); g.style.opacity = op; g.style.setProperty("--w", dot.offsetWidth + "px");
          anims.push(g.animate(frames, { ...opts, delay: (i + 1) * 70 / speed })); return g; });
        anims.forEach(x => { active.add(x); if (paused) x.pause(); });
        await anims[0].finished.catch(() => {});
        anims.forEach(x => active.delete(x));
        if (!o.keep) { dot.remove(); ghosts.forEach(g => g.remove()); } else ghosts.forEach(g => g.remove());
        if (line) line.classList.remove("live");
        arrive(b); alive();
      },
      async sendMany(list) { await Promise.all(list.map(x => api.send(...x))); }
    };
    try { await def.scripts[current](api); finished = true; setPlayUI(); setStep(texts.length); capt.textContent += "   ✔ Done"; }
    catch (e) { if (e !== "cancel") console.error(e); }
  }

  async function load(name) {
    current = name; texts = await outline(name);
    stepsEl.innerHTML = texts.map((t, i) => `<li data-i="${i + 1}">${t}</li>`).join("");
    scrub.max = Math.max(1, texts.length); run(1);
  }

  seg.onclick = e => { const n = e.target.dataset.n; if (!n) return; seg.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.n === n)); load(n); };
  $$("#spd").onclick = e => { const v = +e.target.dataset.v; if (!v) return; speed = v; $$("#spd").querySelectorAll("button").forEach(b => b.classList.toggle("on", +b.dataset.v === v)); active.forEach(a => { try { a.playbackRate = v; } catch (x) {} }); };
  $$("#restart").onclick = () => run(1);
  playBtn.onclick = () => { if (finished) run(1); else if (paused) resume(); else pause(); };
  $$("#next").onclick = () => { if (finished) { run(1); return; } autoPause = true; resume(); };
  scrub.onchange = () => run(+scrub.value || 1);
  stepsEl.onclick = e => { const li = e.target.closest("li"); if (li) run(+li.dataset.i); };
  load(current);
}

/* ---------------- animation definitions ---------------- */

ANIMS.netpath = {
  nodes: [
    { id: "c", l: "Browser", e: "💻", x: 8, y: 50 }, { id: "dns", l: "DNS", e: "📒", x: 35, y: 14 },
    { id: "cdn", l: "CDN edge", e: "🏪", x: 35, y: 86 }, { id: "lb", l: "Load balancer", e: "⚖️", x: 62, y: 50 },
    { id: "s1", l: "Server 1", e: "🖥️", x: 92, y: 22 }, { id: "s2", l: "Server 2", e: "🖥️", x: 92, y: 78 }],
  edges: [["c", "dns"], ["c", "cdn"], ["c", "lb"], ["lb", "s1"], ["lb", "s2"]],
  scripts: {
    "Request path": async a => {
      a.say("1. Browser asks DNS: where is shop.com?"); await a.send("c", "dns", { label: "shop.com?" });
      await a.send("dns", "c", { label: "IP 1.2.3.4", cls: "g" });
      a.say("2. Images and JS come from the nearest CDN edge."); await a.send("c", "cdn", { label: "logo.png" });
      a.flash("cdn"); await a.send("cdn", "c", { label: "cached ✔", cls: "g" });
      a.say("3. API calls go to the load balancer."); await a.send("c", "lb", { label: "GET /cart" });
      a.say("4. Round robin: request 1 → Server 1."); await a.send("lb", "s1", { label: "req1" }); a.flash("s1");
      await a.send("s1", "c", { label: "200 OK", cls: "g", dur: 1100 });
      a.say("5. Next request → Server 2, so no single server gets overloaded."); await a.send("c", "lb", { label: "GET /cart" });
      await a.send("lb", "s2", { label: "req2" }); a.flash("s2");
      await a.send("s2", "c", { label: "200 OK", cls: "g", dur: 1100 });
    }
  }
};

ANIMS.cap = {
  nodes: [
    { id: "w", l: "Writer", e: "✍️", x: 8, y: 50 }, { id: "A", l: "Node A", e: "🗄️", x: 33, y: 50 },
    { id: "B", l: "Node B", e: "🗄️", x: 67, y: 50 }, { id: "r", l: "Reader", e: "👀", x: 92, y: 50 }],
  edges: [["w", "A"], ["A", "B"], ["B", "r"]],
  scripts: {
    "CP: choose consistency": async a => {
      a.sub("A", "x = 1"); a.sub("B", "x = 1");
      a.say("Both nodes hold x = 1."); await a.wait(700);
      a.say("💥 Network partition: A and B cannot talk."); a.mark("A", "bad"); a.mark("B", "bad"); await a.wait(900);
      a.say("Writer sets x = 2 on A."); await a.send("w", "A", { label: "x=2" }); a.sub("A", "x = 2");
      a.say("A cannot copy to B. Reader asks B."); await a.send("r", "B", { label: "read x" });
      a.say("CP choice: B refuses to answer (stays correct, loses availability)."); a.flash("B", "bad");
      await a.send("B", "r", { label: "⛔ error", cls: "r" });
    },
    "AP: choose availability": async a => {
      a.sub("A", "x = 1"); a.sub("B", "x = 1");
      a.say("Both nodes hold x = 1."); await a.wait(700);
      a.say("💥 Network partition: A and B cannot talk."); a.mark("A", "bad"); a.mark("B", "bad"); await a.wait(900);
      a.say("Writer sets x = 2 on A."); await a.send("w", "A", { label: "x=2" }); a.sub("A", "x = 2");
      a.say("Reader asks B."); await a.send("r", "B", { label: "read x" });
      a.say("AP choice: B answers with its old value x = 1 (available, but stale)."); await a.send("B", "r", { label: "x = 1 (stale)", cls: "y" });
      a.say("Partition heals → nodes sync and converge on x = 2 (eventual consistency)."); a.mark("A", "bad", false); a.mark("B", "bad", false);
      await a.send("A", "B", { label: "x=2", cls: "g" }); a.sub("B", "x = 2"); a.flash("B");
    }
  }
};

ANIMS.index = {
  nodes: [{ id: "q", l: "Query: id = 7", e: "🔎", x: 12, y: 14 }, { id: "idx", l: "Index", e: "📖", x: 70, y: 14 }]
    .concat([...Array(10).keys()].map(i => ({ id: "r" + i, l: "row " + i, e: "▤", x: 6 + i * 9.8, y: 78 }))),
  edges: [["q", "idx"]],
  scripts: {
    "Full table scan": async a => {
      a.say("No index: the database must read rows one by one until it finds id = 7.");
      for (let i = 0; i <= 7; i++) { a.mark("r" + i, "ok", true); a.badge("q", "checked " + (i + 1)); await a.wait(350); }
      a.say("Found after 8 reads. With 10M rows this is O(n), which means millions of reads.");
    },
    "With an index": async a => {
      a.say("With an index the database looks up id 7 in a sorted structure (B-tree).");
      await a.send("q", "idx", { label: "7?" }); a.flash("idx");
      a.say("The index points straight to the row: O(log n)."); await a.send("idx", "r7", { label: "→ row 7", cls: "g", dur: 1200 });
      a.mark("r7", "ok", true); a.badge("q", "1 lookup");
      a.say("Cost: every INSERT/UPDATE must also update the index.");
    }
  }
};

ANIMS.shard = {
  nodes: [{ id: "app", l: "App", e: "📱", x: 8, y: 50 }, { id: "h", l: "hash(key) % N", e: "#️⃣", x: 36, y: 50 },
    { id: "s0", l: "Shard 0", e: "🗄️", x: 80, y: 16 }, { id: "s1", l: "Shard 1", e: "🗄️", x: 80, y: 50 }, { id: "s2", l: "Shard 2", e: "🗄️", x: 80, y: 84 }],
  edges: [["app", "h"], ["h", "s0"], ["h", "s1"], ["h", "s2"]],
  scripts: {
    "Route by hash % 3": async a => {
      a.say("Each key is hashed, then mod 3 picks the shard.");
      for (const k of [10, 11, 12, 14, 17]) {
        await a.send("app", "h", { label: "key " + k, dur: 600 });
        const s = k % 3; a.say(`key ${k} % 3 = ${s} → Shard ${s}`);
        await a.send("h", "s" + s, { label: "" + k, dur: 600 }); a.flash("s" + s);
      }
      a.say("Same key always lands on the same shard, so reads find it. Spread is even if keys are well distributed.");
    },
    "Add a shard: mod N vs ring": async a => {
      const keys = [...Array(12).keys()].map(i => i + 1);
      const moved = keys.filter(k => k % 3 !== k % 4).length;
      a.say("Now the cluster grows from 3 to 4 shards, so the formula becomes hash % 4.");
      await a.wait(900);
      a.say(`With mod N, ${moved} of 12 keys now map to a different shard. That means huge data movement and cache misses.`);
      a.badge("h", moved + "/12 moved"); a.flash("h", "bad"); await a.wait(1500);
      a.say("With consistent hashing, a new node takes over only an arc of the ring, about 1/N (~3 of 12) of the keys.");
      a.badge("h", "~3/12 moved"); a.flash("h", "ok");
    }
  }
};

ANIMS.cache = {
  nodes: [{ id: "c", l: "Client", e: "💻", x: 8, y: 50 }, { id: "app", l: "App server", e: "🖥️", x: 36, y: 50 },
    { id: "cache", l: "Cache (Redis)", e: "⚡", x: 68, y: 20 }, { id: "db", l: "Database", e: "🗄️", x: 90, y: 80 }],
  edges: [["c", "app"], ["app", "cache"], ["app", "db"]],
  scripts: {
    "Cache-aside: miss then hit": async a => {
      a.say("Request 1: client asks for product 42."); await a.send("c", "app", { label: "GET /p/42" });
      a.say("App checks the cache first."); await a.send("app", "cache", { label: "p42?" });
      a.say("MISS: not cached yet."); a.flash("cache", "bad"); await a.send("cache", "app", { label: "miss", cls: "r" });
      a.say("App reads the slow database."); await a.send("app", "db", { label: "SELECT", dur: 1000 }); await a.send("db", "app", { label: "row", cls: "g", dur: 1000 });
      a.say("App stores the result in cache for next time."); await a.send("app", "cache", { label: "SET p42", cls: "g" }); a.sub("cache", "p42 ✔");
      await a.send("app", "c", { label: "200", cls: "g" });
      a.say("Request 2: same product."); await a.send("c", "app", { label: "GET /p/42" });
      await a.send("app", "cache", { label: "p42?" }); a.say("HIT: served from memory, and the DB is never touched."); a.flash("cache", "ok");
      await a.send("cache", "app", { label: "hit ✔", cls: "g" }); await a.send("app", "c", { label: "200 fast", cls: "g" });
    }
  }
};

ANIMS.queue = {
  nodes: [{ id: "p", l: "Producer", e: "🛒", x: 10, y: 50 }, { id: "q", l: "Queue", e: "📮", x: 46, y: 50 },
    { id: "c1", l: "Consumer 1", e: "⚙️", x: 88, y: 22 }, { id: "c2", l: "Consumer 2", e: "⚙️", x: 88, y: 78 }],
  edges: [["p", "q"], ["q", "c1"], ["q", "c2"]],
  scripts: {
    "Spike absorbed": async a => {
      a.say("A traffic spike: the producer fires 4 orders in a second.");
      let d = 0;
      for (let i = 1; i <= 4; i++) { await a.send("p", "q", { label: "order " + i, dur: 450 }); a.badge("q", "depth " + (++d)); }
      a.say("The queue holds them safely. The producer is already free to do other work.");
      await a.wait(700);
      a.say("Consumers pull at their own pace.");
      for (let i = 1; i <= 4; i++) { const c = i % 2 ? "c1" : "c2"; await a.send("q", c, { label: "order " + i, dur: 600 }); a.badge("q", "depth " + (--d)); a.flash(c); }
    },
    "Consumer crash → retry": async a => {
      a.say("Producer sends an order."); await a.send("p", "q", { label: "order 1" }); a.badge("q", "depth 1");
      a.say("Consumer 1 takes it and crashes before acknowledging."); await a.send("q", "c1", { label: "order 1" }); a.flash("c1", "bad");
      a.say("No ack received, so after a timeout the queue re-delivers to another consumer."); await a.wait(900);
      await a.send("q", "c2", { label: "order 1 (retry)", cls: "y" }); a.flash("c2"); a.badge("q", "");
      a.say("Delivered at least once. That is why consumers must be idempotent: the order might be processed twice.");
    }
  }
};

ANIMS.bucket = {
  nodes: [{ id: "c", l: "Client", e: "💻", x: 10, y: 50 }, { id: "lim", l: "Limiter", e: "🚇", x: 50, y: 50 }, { id: "s", l: "Service", e: "🖥️", x: 90, y: 50 }],
  edges: [["c", "lim"], ["lim", "s"]],
  scripts: {
    "Token bucket": async a => {
      let t = 3; a.badge("lim", "🪙 " + t);
      a.say("Bucket capacity 3 tokens, refills 1 per second. Client bursts 5 requests.");
      for (let i = 1; i <= 5; i++) {
        await a.send("c", "lim", { label: "req " + i, dur: 500 });
        if (t > 0) { t--; a.badge("lim", "🪙 " + t); a.say(`req ${i}: token available → allowed`); await a.send("lim", "s", { label: "ok", cls: "g", dur: 500 }); }
        else { a.say(`req ${i}: bucket empty → 429 Too Many Requests`); a.flash("lim", "bad"); await a.send("lim", "c", { label: "429", cls: "r", dur: 500 }); }
      }
      a.say("One second later a token has refilled."); await a.wait(1200); t++; a.badge("lim", "🪙 " + t);
      await a.send("c", "lim", { label: "req 6", dur: 500 }); a.badge("lim", "🪙 0"); await a.send("lim", "s", { label: "ok", cls: "g", dur: 500 });
      a.say("Bursts are allowed, but the sustained rate is capped.");
    },
    "Circuit breaker": async a => {
      a.sub("lim", "CLOSED"); a.badge("lim", "");
      a.say("The service is failing. Breaker is CLOSED, so calls pass through.");
      for (let i = 1; i <= 3; i++) { await a.send("c", "lim", { label: "call " + i, dur: 450 }); await a.send("lim", "s", { label: "…", dur: 450 }); a.flash("s", "bad"); await a.send("s", "c", { label: "error", cls: "r", dur: 700 }); }
      a.say("3 failures reached the threshold → breaker OPENS."); a.sub("lim", "OPEN"); a.mark("lim", "bad");
      await a.send("c", "lim", { label: "call 4", dur: 450 }); a.say("OPEN: it fails fast without even calling the service, which protects the struggling service."); await a.send("lim", "c", { label: "fast fail", cls: "y", dur: 450 });
      await a.wait(900); a.say("After a cool-down: HALF-OPEN. One probe call is allowed."); a.sub("lim", "HALF-OPEN");
      await a.send("c", "lim", { label: "probe", dur: 450 }); await a.send("lim", "s", { label: "probe", dur: 450 }); await a.send("s", "c", { label: "ok ✔", cls: "g", dur: 700 });
      a.sub("lim", "CLOSED"); a.mark("lim", "bad", false); a.say("Probe succeeded → breaker CLOSES. Normal traffic resumes.");
    }
  }
};

ANIMS.shortener = {
  nodes: [{ id: "u", l: "User", e: "🙂", x: 8, y: 50 }, { id: "api", l: "API", e: "🖥️", x: 35, y: 50 },
    { id: "cache", l: "Cache", e: "⚡", x: 66, y: 18 }, { id: "db", l: "DB", e: "🗄️", x: 90, y: 62 }],
  edges: [["u", "api"], ["api", "cache"], ["api", "db"]],
  scripts: {
    "Create short URL": async a => {
      a.say("POST /shorten with a long URL."); await a.send("u", "api", { label: "long URL" });
      a.say("API gets a unique ID (125) and encodes it in base62 → 'cb'."); a.sub("api", "id 125 → cb"); await a.wait(900);
      await a.send("api", "db", { label: "cb → URL", cls: "g" }); a.flash("db");
      a.say("The mapping is stored. Return the short link."); await a.send("api", "u", { label: "sho.rt/cb", cls: "g" });
    },
    "Open short URL": async a => {
      a.say("GET /cb"); await a.send("u", "api", { label: "GET /cb" });
      a.say("Check the cache first, because reads vastly outnumber writes."); await a.send("api", "cache", { label: "cb?" });
      a.say("Miss → read DB and fill cache."); a.flash("cache", "bad"); await a.send("cache", "api", { label: "miss", cls: "r" });
      await a.send("api", "db", { label: "cb?" }); await a.send("db", "api", { label: "URL", cls: "g" }); await a.send("api", "cache", { label: "SET cb", cls: "g" });
      a.say("Reply 302 redirect to the long URL (302 lets us count every click)."); await a.send("api", "u", { label: "302 → URL", cls: "g" });
    }
  }
};

ANIMS.observer = {
  nodes: [{ id: "ch", l: "Channel (Subject)", e: "📺", x: 18, y: 50 }, { id: "a", l: "Asha", e: "🙂", x: 84, y: 16 },
    { id: "b", l: "Ben", e: "🙂", x: 84, y: 50 }, { id: "c", l: "Chen", e: "🙂", x: 84, y: 84 }],
  edges: [["ch", "a"], ["ch", "b"], ["ch", "c"]],
  scripts: {
    "Notify all subscribers": async a => {
      a.say("Asha, Ben and Chen subscribed. The channel keeps a list of observers.");
      await a.wait(700); a.say("New video uploaded → channel calls notify() on everyone.");
      await a.sendMany([["ch", "a", { label: "🔔 new video" }], ["ch", "b", { label: "🔔 new video" }], ["ch", "c", { label: "🔔 new video" }]]);
      ["a", "b", "c"].forEach(n => a.flash(n));
      a.say("The channel never needs to know what each subscriber does with the notification (loose coupling).");
    },
    "Unsubscribe": async a => {
      a.say("Chen unsubscribes, and the observer is removed from the list."); a.mark("c", "off");
      await a.wait(800); a.say("Next upload notifies only the remaining subscribers.");
      await a.sendMany([["ch", "a", { label: "🔔" }], ["ch", "b", { label: "🔔" }]]); a.flash("a"); a.flash("b");
    }
  }
};

ANIMS.state = {
  nodes: [{ id: "idle", l: "Idle", e: "💤", x: 12, y: 50 }, { id: "money", l: "HasMoney", e: "🪙", x: 42, y: 18 },
    { id: "disp", l: "Dispensing", e: "🥤", x: 78, y: 50 }, { id: "sold", l: "SoldOut", e: "🚫", x: 42, y: 84 }],
  edges: [["idle", "money"], ["money", "disp"], ["disp", "idle"], ["idle", "sold"]],
  scripts: {
    "Vending machine": async a => {
      a.mark("idle", "ok"); a.say("Machine starts in Idle. Pressing a button does nothing here.");
      await a.wait(800);
      a.say("Event: insertCoin() → Idle moves to HasMoney."); await a.send("idle", "money", { label: "coin", cls: "y", dur: 1000 }); a.mark("idle", "ok", false); a.mark("money", "ok");
      a.say("Event: selectItem() in HasMoney → Dispensing."); await a.send("money", "disp", { label: "select", cls: "y", dur: 1000 }); a.mark("money", "ok", false); a.mark("disp", "ok");
      a.say("Item dropped → back to Idle."); await a.send("disp", "idle", { label: "done", cls: "g", dur: 1000 }); a.mark("disp", "ok", false); a.mark("idle", "ok");
      a.say("Each state class decides how to respond to an event. That replaces a giant if/else on a status field.");
    }
  }
};

ANIMS.parking = {
  nodes: [{ id: "car", l: "Vehicle", e: "🚗", x: 8, y: 50 }, { id: "gate", l: "Entry gate", e: "🚧", x: 30, y: 50 },
    { id: "lot", l: "ParkingLot", e: "🏢", x: 58, y: 20 }, { id: "spot", l: "Spot A-12", e: "🅿️", x: 90, y: 20 }, { id: "tk", l: "Ticket", e: "🎫", x: 58, y: 80 }],
  edges: [["car", "gate"], ["gate", "lot"], ["lot", "spot"], ["lot", "tk"], ["tk", "car"]],
  scripts: {
    "Park": async a => {
      a.say("Car arrives at the gate."); await a.send("car", "gate", { label: "car" });
      a.say("Gate asks ParkingLot for a spot for this vehicle type."); await a.send("gate", "lot", { label: "findSpot(CAR)" });
      a.say("SpotAssignmentStrategy picks the nearest free car spot: A-12."); a.flash("lot"); await a.send("lot", "spot", { label: "reserve" }); a.mark("spot", "bad");
      a.say("A Ticket (spot + entry time) is issued."); await a.send("lot", "tk", { label: "create" }); await a.send("tk", "car", { label: "🎫", cls: "g" });
    },
    "Exit & pay": async a => {
      a.mark("spot", "bad"); a.say("Car returns with its ticket."); await a.send("car", "tk", { label: "ticket" });
      a.say("PricingStrategy.calculate(entryTime, exitTime) computes the fee."); a.badge("tk", "₹60"); a.flash("tk"); await a.wait(900);
      a.say("Payment succeeds → spot A-12 is released."); await a.send("tk", "lot", { label: "paid", cls: "g" }); await a.send("lot", "spot", { label: "free" }); a.mark("spot", "bad", false); a.flash("spot");
    }
  }
};

ANIMS.seatrace = {
  nodes: [{ id: "u1", l: "User 1", e: "🙂", x: 8, y: 22 }, { id: "u2", l: "User 2", e: "🙂", x: 8, y: 78 },
    { id: "svc", l: "Booking service", e: "🖥️", x: 42, y: 50 }, { id: "seat", l: "Seat A5", e: "💺", x: 85, y: 50 }],
  edges: [["u1", "svc"], ["u2", "svc"], ["svc", "seat"]],
  scripts: {
    "Without a lock (bug)": async a => {
      a.sub("seat", "FREE");
      a.say("Both users press 'book A5' at the same moment."); await a.sendMany([["u1", "svc", { label: "book A5" }], ["u2", "svc", { label: "book A5" }]]);
      a.say("Both requests READ the seat: it is FREE for both."); await a.sendMany([["svc", "seat", { label: "read" }], ["svc", "seat", { label: "read", dur: 1000 }]]);
      a.say("Both then WRITE 'booked'."); await a.sendMany([["svc", "seat", { label: "book u1", cls: "g" }], ["svc", "seat", { label: "book u2", cls: "g", dur: 1100 }]]);
      a.sub("seat", "BOOKED ×2 ❌"); a.flash("seat", "bad"); a.say("Double booking! The check-then-write was not atomic.");
    },
    "With a lock / atomic update": async a => {
      a.sub("seat", "FREE");
      a.say("Both users press 'book A5'."); await a.sendMany([["u1", "svc", { label: "book A5" }], ["u2", "svc", { label: "book A5" }]]);
      a.say("Service runs: UPDATE seat SET status='BOOKED' WHERE id='A5' AND status='FREE'. The DB serialises it, so User 1 wins.");
      await a.send("svc", "seat", { label: "UPDATE", cls: "g" }); a.sub("seat", "BOOKED (u1)"); a.flash("seat");
      await a.send("seat", "svc", { label: "1 row", cls: "g" }); await a.send("svc", "u1", { label: "✔ confirmed", cls: "g" });
      a.say("User 2's identical update matches 0 rows → told 'seat already taken'."); await a.send("svc", "seat", { label: "UPDATE" });
      await a.send("seat", "svc", { label: "0 rows", cls: "r" }); await a.send("svc", "u2", { label: "✖ taken", cls: "r" });
    }
  }
};

/* ---------- custom (non-stage) ---------- */
ANIMS.estimation = { custom(host) {
  host.innerHTML = `<div class="calc">
    <p class="muted">Drag the sliders. This is the back-of-envelope math from the concept card, live.</p>
    <label>Daily active users: <b id="v1"></b><input id="s1" type="range" min="4" max="9" step="0.1" value="7"></label>
    <label>Requests per user per day: <b id="v2"></b><input id="s2" type="range" min="1" max="200" value="10"></label>
    <label>Peak multiplier: <b id="v3"></b><input id="s3" type="range" min="1" max="5" step="0.5" value="3"></label>
    <label>Bytes stored per write: <b id="v4"></b><input id="s4" type="range" min="100" max="100000" step="100" value="1000"></label>
    <label>Writes as % of requests: <b id="v5"></b><input id="s5" type="range" min="1" max="100" value="10"></label>
    <div class="out" id="out"></div></div>`;
  const $ = i => host.querySelector("#" + i);
  const fmt = n => n >= 1e12 ? (n / 1e12).toFixed(1) + " T" : n >= 1e9 ? (n / 1e9).toFixed(1) + " G" : n >= 1e6 ? (n / 1e6).toFixed(1) + " M" : n >= 1e3 ? (n / 1e3).toFixed(1) + " K" : n.toFixed(0);
  function upd() {
    const dau = Math.pow(10, +$("s1").value), r = +$("s2").value, pk = +$("s3").value, b = +$("s4").value, w = +$("s5").value / 100;
    const total = dau * r, qps = total / 86400, writes = total * w, perDay = writes * b, perYear = perDay * 365;
    $("v1").textContent = fmt(dau); $("v2").textContent = r; $("v3").textContent = "×" + pk; $("v4").textContent = fmt(b) + "B"; $("v5").textContent = Math.round(w * 100) + "%";
    $("out").innerHTML = `<div><span>Requests/day</span><b>${fmt(total)}</b></div><div><span>Average QPS</span><b>${fmt(qps)}</b></div>
      <div><span>Peak QPS</span><b>${fmt(qps * pk)}</b></div><div><span>Writes QPS</span><b>${fmt(qps * w)}</b></div>
      <div><span>Storage / day</span><b>${fmt(perDay)}B</b></div><div><span>Storage / year</span><b>${fmt(perYear)}B</b></div>`;
  }
  host.querySelectorAll("input").forEach(i => i.oninput = upd); upd();
} };

ANIMS.mock = { custom(host) {
  const steps = [["Clarify requirements", 5], ["Estimate scale", 5], ["API & data model", 8], ["High-level design", 12], ["Deep-dive bottleneck", 10], ["Tradeoffs & failures", 5]];
  host.innerHTML = `<p class="muted">45-minute HLD time boxes. Start the timer and narrate aloud.</p>
    <ul class="boxes">${steps.map((s, i) => `<li id="bx${i}"><b>${s[0]}</b><span>${s[1]} min</span></li>`).join("")}</ul>
    <div class="timer"><b id="tm">45:00</b><button class="btn sm" id="tgo">▶ Start</button><button class="btn sm ghost" id="trs">Reset</button></div>`;
  let left = 45 * 60, iv = null;
  const draw = () => {
    host.querySelector("#tm").textContent = String(Math.floor(left / 60)).padStart(2, "0") + ":" + String(left % 60).padStart(2, "0");
    const used = 45 * 60 - left; let acc = 0;
    steps.forEach((s, i) => { acc += s[1] * 60; host.querySelector("#bx" + i).className = used < acc && used >= acc - s[1] * 60 ? "now" : used >= acc ? "past" : ""; });
  };
  host.querySelector("#tgo").onclick = e => { if (iv) { clearInterval(iv); iv = null; e.target.textContent = "▶ Resume"; return; }
    e.target.textContent = "⏸ Pause"; iv = setInterval(() => { if (--left <= 0) { clearInterval(iv); iv = null; left = 0; } draw(); }, 1000); };
  host.querySelector("#trs").onclick = () => { clearInterval(iv); iv = null; left = 45 * 60; host.querySelector("#tgo").textContent = "▶ Start"; draw(); };
  draw();
} };
