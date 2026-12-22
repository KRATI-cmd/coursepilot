/* AI tutor client: streams an answer from /api/ask into a chat panel attached to a doubt. */
async function askTutor({ question, context, history }, onToken, signal) {
  if (!(typeof syncAuth !== "undefined" && syncAuth)) throw new Error("The online AI tutor is not set up");
  const tk = await syncToken();
  const r = await fetch("/api/ask", { method: "POST", signal, headers: { "Content-Type": "application/json", Authorization: "Bearer " + tk },
    body: JSON.stringify({ question, context, history }) });
  if (!r.ok) {
    let m = ""; try { m = (await r.json()).error; } catch (e) { /* not json */ }
    throw new Error(m || (r.status === 404 ? "The AI tutor isn't enabled on this server (it needs the Vercel deployment with api/ask.js)." : `The tutor is unavailable (${r.status}).`));
  }
  const reader = r.body.getReader(), dec = new TextDecoder(); let buf = "", full = "";
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    let i; while ((i = buf.indexOf("\n\n")) >= 0) {
      const line = buf.slice(0, i).split("\n").find(l => l.startsWith("data:")); buf = buf.slice(i + 2); if (!line) continue;
      const p = line.slice(5).trim(); if (p === "[DONE]") return full;
      let j; try { j = JSON.parse(p); } catch (e) { continue; }
      if (j.error) throw new Error(j.error);
      if (j.t) { full += j.t; onToken(full); }
    }
  }
  return full;
}

/* tiny, safe markdown: escape first, then **bold**, `code`, ``` blocks, lists, paragraphs */
function mdLite(src) {
  const blocks = []; let s = esc(src).replace(/```(?:\w+)?\n?([\s\S]*?)```/g, (m, c) => { blocks.push(c); return `\u0000${blocks.length - 1}\u0000`; });
  s = s.replace(/`([^`\n]+)`/g, "<code>$1</code>").replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>")
    .replace(/\[([^\]\n]+)\]\((#\/[^)\s]+)\)/g, '<a href="$2">$1</a>').replace(/\[([^\]\n]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  const out = []; let list = null;
  s.split("\n").forEach(l => {
    const li = /^\s*(?:[-*]|\d+\.)\s+(.*)/.exec(l);
    if (li) { if (!list) { list = []; } list.push(li[1]); return; }
    if (list) { out.push("<ul>" + list.map(x => `<li>${x}</li>`).join("") + "</ul>"); list = null; }
    out.push(l.trim() ? `<p>${l}</p>` : "");
  });
  if (list) out.push("<ul>" + list.map(x => `<li>${x}</li>`).join("") + "</ul>");
  return out.join("").replace(/\u0000(\d+)\u0000/g, (m, i) => `<pre>${blocks[+i].replace(/\n$/, "")}</pre>`);
}

function doubtContext(d) {
  let t = d.ctx || "";
  const r = d.ref && typeof resolveKey === "function" ? resolveKey(d.ref) : null;
  if (r && !r.gone && r.k) t += `\nCourse: ${r.c.title}. Day ${r.d.n}: ${r.d.title}. Concept: ${r.k.t}.\nReal-life: ${r.k.real}\nHow it works: ${r.k.how}\nTradeoffs: ${r.k.trade}`;
  return t;
}

/* Renders the chat for one doubt into `box`. Auto-asks the doubt text the first time. */
function openChat(box, d, onChange) {
  d.chat = d.chat || [];
  let ctrl = null;
  box.hidden = false;
  box.innerHTML = `<div class="chatbox"><div class="msgs"></div>
    <div class="row"><textarea rows="2" placeholder="Ask a follow-up… (Enter to send, Shift+Enter for a new line)"></textarea><button class="btn sm send">Send</button><button class="btn sm ghost stop" hidden>■ Stop</button></div>
    <div class="row"><button class="btn sm ghost usenote">✓ Save answer as my note & resolve</button><span class="muted small status"></span></div></div>`;
  const msgs = box.querySelector(".msgs"), ta = box.querySelector("textarea"), send = box.querySelector(".send"), stop = box.querySelector(".stop"), status = box.querySelector(".status");
  const bubble = (role, html) => { const b = document.createElement("div"); b.className = "bub " + role; b.innerHTML = html; msgs.appendChild(b); msgs.scrollTop = msgs.scrollHeight; return b; };
  d.chat.forEach(m => bubble(m.role, m.role === "user" ? esc(m.content) : mdLite(m.content)));
  /* suggested follow-ups: tappable chips under the latest answer */
  const chipsFor = q => { try { const r = localAnswerFull(q, d, d.chat); return r.core.found ? r.chips : []; } catch (e) { return []; } };
  function renderChips(chips) {
    msgs.querySelectorAll(".chips").forEach(x => x.remove()); if (!chips || !chips.length) return;
    const w = document.createElement("div"); w.className = "chips";
    chips.forEach(cp => { const b = document.createElement("button"); b.className = "chip"; b.textContent = cp.label; b.title = cp.q; b.onclick = () => ask(cp.q); w.appendChild(b); });
    msgs.appendChild(w); msgs.scrollTop = msgs.scrollHeight;
  }
  const lastA = [...d.chat].reverse().find(m => m.role === "assistant"); if (lastA && lastA.chips) renderChips(lastA.chips);

  async function ask(q) {
    q = q.trim(); if (!q || ctrl) return;
    msgs.querySelectorAll(".chips").forEach(x => x.remove());
    const history = d.chat.slice(); d.chat.push({ role: "user", content: q }); bubble("user", esc(q));
    const b = bubble("assistant typing", '<span class="dots"><i></i><i></i><i></i></span>');
    ctrl = new AbortController(); send.disabled = true; stop.hidden = false; status.textContent = "";
    let full = "";
    try {
      full = await askTutor({ question: q, context: doubtContext(d), history }, t => { b.classList.remove("typing"); b.innerHTML = mdLite(t) + '<span class="caret"></span>'; msgs.scrollTop = msgs.scrollHeight; }, ctrl.signal);
      b.classList.remove("typing"); b.innerHTML = mdLite(full);
      const ch = chipsFor(q); d.chat.push({ role: "assistant", content: full, chips: ch }); save(); touch(); if (typeof bump === "function") bump(); renderChips(ch);
    } catch (e) {
      b.classList.remove("typing");
      if (e.name === "AbortError") { if (b.textContent.trim()) { full = b.textContent; d.chat.push({ role: "assistant", content: full }); save(); } b.querySelector(".caret") && b.querySelector(".caret").remove(); status.textContent = "Stopped."; }
      else {
        /* no cloud login / AI unavailable: answer from the course content instead of failing */
        try {
          const why = typeof syncAuth !== "undefined" && syncAuth ? `AI tutor unavailable (${e.message || e}). ` : "";
          const r = localAnswerFull(q, d, history);
          full = (why ? why + "Answering from your course content instead.\n\n" : "") + r.text;
          b.innerHTML = mdLite(full); d.chat.push({ role: "assistant", content: full, chips: r.chips }); save(); touch(); if (typeof bump === "function") bump(); renderChips(r.chips);
        } catch (e2) { /* last resort: still never show a login/setup error; point to the course and Google */ full = "I couldn't build an answer for that. Try the concept's name as keywords, or search Google: https://www.google.com/search?q=" + encodeURIComponent(q); b.textContent = full; d.chat.push({ role: "assistant", content: full }); save(); }
      }
    } finally { ctrl = null; send.disabled = false; stop.hidden = true; if (onChange) onChange(); }
  }
  send.onclick = () => { const q = ta.value; ta.value = ""; ask(q); };
  ta.onkeydown = e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send.click(); } };
  stop.onclick = () => ctrl && ctrl.abort();
  box.querySelector(".usenote").onclick = () => {
    const last = [...d.chat].reverse().find(m => m.role === "assistant"); if (!last) { status.textContent = "Ask something first."; return; }
    d.note = last.content; d.resolved = true; save(); toast("Saved as your note and marked resolved ✓"); if (onChange) onChange("resolved");
  };
  if (!d.chat.length) ask(d.text);
}
