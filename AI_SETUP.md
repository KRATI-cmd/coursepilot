# AI tutor setup (real-time doubt answers)

The tutor streams answers into the Doubts page (and into concept cards). The AI key stays on the server (a Vercel function), never in the browser.

**Prerequisites:** cloud sync/login must already be set up (see SYNC_SETUP.md). Only logged-in users can call the tutor, so strangers can't spend your credits.

1. Get an Anthropic API key at https://console.anthropic.com (usage is billed per question, typically a fraction of a cent to a few cents).
2. In Vercel: your project → **Settings → Environment Variables**. Add (for Production and Preview):

| Name | Value |
|---|---|
| `ANTHROPIC_API_KEY` | your key |
| `SUPABASE_URL` | the same Project URL you put in `config.js` |
| `SUPABASE_ANON_KEY` | the same anon public key you put in `config.js` |
| `ANTHROPIC_MODEL` | optional, default `claude-sonnet-5-5` (use `claude-haiku-5-5` for cheaper and faster) |
| `AI_HOURLY_LIMIT` | optional, default `30` questions per user per hour |

3. **Redeploy** (Deployments → ⋯ → Redeploy). Environment variables only apply to new deployments.
4. Open the app, log in, go to **Doubts**, and click **🤖 Add & ask tutor**.

Notes
- The hourly limit is best-effort (kept in memory per server instance). For hard limits, also set a spend limit in the Anthropic console.
- Never put the API key in `config.js` or any file in the repo.
- Conversations are saved with each doubt and sync across devices.
