/* Vercel serverless function: streams an AI tutor answer to the app.
   Keeps the Anthropic API key on the server. Only logged-in (Supabase) users can call it, with a per-user hourly limit.
   Env vars (Vercel -> Settings -> Environment Variables): ANTHROPIC_API_KEY, SUPABASE_URL, SUPABASE_ANON_KEY,
   optional ANTHROPIC_MODEL (default claude-sonnet-5-5) and AI_HOURLY_LIMIT (default 30). */
const hits = new Map();           /* best-effort limiter: resets whenever the serverless instance is recycled */

const SYSTEM = `You are PrepPulse's friendly interview-prep tutor for software engineers (system design, operating systems and similar CS topics).
When the learner asks a doubt:
1. Start with a short real-life analogy.
2. Then explain the technical idea clearly and correctly.
3. Add a tiny concrete example (numbers, a short snippet, or a step-by-step trace) when it helps.
4. Mention the key tradeoff or common interview pitfall in one line.
5. End with ONE short check question so they can test themselves.
Keep it under about 250 words unless they ask for more. If their understanding is off, correct it kindly. Use simple markdown only: **bold**, short bullet lists, \`inline code\`, and fenced code blocks.
If you are not sure about a fact, say so instead of guessing. Stay on the learning topic.`;

module.exports = async (req, res) => {
  const fail = (code, error) => { if (!res.headersSent) { res.statusCode = code; res.setHeader("Content-Type", "application/json"); } res.end(JSON.stringify({ error })); };
  if (req.method !== "POST") return fail(405, "POST only");
  const { ANTHROPIC_API_KEY, SUPABASE_URL, SUPABASE_ANON_KEY } = process.env;
  if (!ANTHROPIC_API_KEY || !SUPABASE_URL || !SUPABASE_ANON_KEY) return fail(501, "The AI tutor isn't configured on this deployment yet.");

  /* 1) who is asking? verify the Supabase session token */
  let user;
  try {
    const u = await fetch(SUPABASE_URL.replace(/\/$/, "") + "/auth/v1/user", { headers: { apikey: SUPABASE_ANON_KEY, Authorization: req.headers.authorization || "" } });
    if (!u.ok) return fail(401, "Please log in again.");
    user = await u.json();
  } catch (e) { return fail(502, "Couldn't verify your login."); }

  /* 2) rate limit */
  const limit = parseInt(process.env.AI_HOURLY_LIMIT || "30", 10), now = Date.now();
  const mine = (hits.get(user.id) || []).filter(t => now - t < 3600e3);
  if (mine.length >= limit) return fail(429, `Hourly limit reached (${limit} questions). Try again in a bit.`);
  mine.push(now); hits.set(user.id, mine);

  /* 3) validate input */
  let body = req.body; if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = {}; } } body = body || {};
  const question = String(body.question || "").trim().slice(0, 1500), context = String(body.context || "").slice(0, 3500);
  if (!question) return fail(400, "Ask a question first.");
  let history = Array.isArray(body.history) ? body.history.filter(m => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string").slice(-6).map(m => ({ role: m.role, content: m.content.slice(0, 2500) })) : [];
  while (history.length && history[0].role !== "user") history.shift();
  const messages = [];
  history.forEach(m => { const last = messages[messages.length - 1]; if (last && last.role === m.role) last.content += "\n" + m.content; else messages.push(m); });
  if (messages.length && messages[messages.length - 1].role === "user") messages.pop();       /* the new question is added below */
  messages.push({ role: "user", content: question });

  /* 4) call the model and stream the text back */
  const ac = new AbortController(); req.on && req.on("close", () => ac.abort());
  let r;
  try {
    r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", signal: ac.signal,
      headers: { "content-type": "application/json", "x-api-key": ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5", max_tokens: 800, stream: true,
        system: SYSTEM + (context ? "\n\nWhat the learner is currently studying:\n" + context : ""), messages }) });
  } catch (e) { return fail(502, "Couldn't reach the AI service."); }
  if (!r.ok) { console.error("anthropic", r.status, (await r.text()).slice(0, 300)); return fail(502, `The AI service returned an error (${r.status}).`); }

  res.statusCode = 200;
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8"); res.setHeader("Cache-Control", "no-cache, no-transform"); res.setHeader("X-Accel-Buffering", "no");
  const send = o => res.write("data: " + JSON.stringify(o) + "\n\n");
  const reader = r.body.getReader(), dec = new TextDecoder(); let buf = "";
  try {
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      let i; while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith("data:")) continue;
        let j; try { j = JSON.parse(line.slice(5)); } catch (e) { continue; }
        if (j.type === "content_block_delta" && j.delta && j.delta.type === "text_delta") send({ t: j.delta.text });
        else if (j.type === "error") send({ error: "The AI service interrupted the answer." });
      }
    }
  } catch (e) { if (!ac.signal.aborted) send({ error: "The connection dropped. Please try again." }); }
  res.write("data: [DONE]\n\n"); res.end();
};
