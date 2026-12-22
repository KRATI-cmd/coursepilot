/* Runs on Vercel at build time (see vercel.json "buildCommand").
   Gives the service worker a new cache name for every deploy, so installed copies of the app
   drop the old files and update by themselves. Locally (no env var) it leaves sw.js unchanged. */
const fs = require("fs"), path = require("path");
const file = path.join(__dirname, "..", "sw.js");
const id = (process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || "").slice(0, 12);
if (!id) { console.log("stamp-sw: no deploy id in the environment, leaving sw.js unchanged"); process.exit(0); }
const src = fs.readFileSync(file, "utf8"), re = /const VERSION = "[^"]*";/;
if (!re.test(src)) { console.error("stamp-sw: VERSION line not found in sw.js"); process.exit(1); }
fs.writeFileSync(file, src.replace(re, `const VERSION = "preppulse-${id}";`));
console.log("stamp-sw: cache name is now preppulse-" + id);
