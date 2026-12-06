// Copies the web prototype into the Android app and adjusts it for the phone.
// Each change must match exactly once, so a prototype edit that breaks one is caught at build time.
import fs from "node:fs";
const [src, out] = process.argv.slice(2);
let h = fs.readFileSync(src, "utf8");
const swaps = [
  ['<title>Oota prototype</title>', '<title>Oota</title>\n<script src="ai.js"></script>'],
  ['<link rel="preconnect" href="https://fonts.googleapis.com">\n', ''],
  [/<link href="https:\/\/fonts\.googleapis\.com[^>]*>/, '<link href="fonts.css" rel="stylesheet">'],
  ['localStorage.getItem("oota:"+k)', '(window.OotaStore?OotaStore.get(k):localStorage.getItem("oota:"+k))'],
  ['localStorage.setItem("oota:"+k,JSON.stringify(v))', '(window.OotaStore?OotaStore.set(k,JSON.stringify(v)):localStorage.setItem("oota:"+k,JSON.stringify(v)))'],
  ['"Your log is saved in this browser only. "', '"Your log is saved on this phone only. "'],
  ['"Meal estimates come from Claude and use your own Claude usage. "', '"Meal estimates come from Claude, using the API key in Settings. "'],
  ['"Photos need Oota open inside Claude. Describe the meal in words instead."', '"Photo estimates need a Claude API key. Add one in Settings, or describe the meal in words."'],
  ['"Saved in this browser only in this preview."', '"Saved on this phone only."'],
  ['setStat(c==="rate_limited"', 'setStat(c==="auth"?"Your Claude API key was not accepted. Check it in Settings.":c==="offline"?"No internet connection. Try again when you are online.":c==="refused"?"Claude could not estimate that one. Describe it differently.":c==="rate_limited"'],
];
for (const [a, b] of swaps) {
  const n = typeof a === "string" ? h.split(a).length - 1 : (h.match(new RegExp(a, "g")) || []).length;
  if (n !== 1) { console.error(`patch: expected 1 match, found ${n}: ${a}`); process.exit(1); }
  h = h.replace(a, b);
}
fs.writeFileSync(out, h);
console.log("patched", out);
