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
  // Meal photos: a camera button that is always there, a gallery button, and a floating camera button.
  // With an AI key the photo is read straight away; without one the photo is kept and the person types what it shows.
  ['<label class="btn ghost photo" id="pbtn" for="afile">Add photo<input id="afile" type="file" accept="image/jpeg,image/png,image/webp,image/gif"></label>',
   '<label class="btn photo" id="cbtn" for="cfile">📷 Snap meal<input id="cfile" type="file" accept="image/*" capture="environment"></label><label class="btn ghost photo" id="pbtn" for="afile">Gallery<input id="afile" type="file" accept="image/jpeg,image/png,image/webp,image/gif"></label>'],
  ['function pbtnShow(){$("pbtn").hidden=!(sample&&canImg)}', 'function pbtnShow(){}'],
  ['$("afile").addEventListener("change",()=>{const f=$("afile").files[0];if(!f)return;photo=f;$("timg").src=URL.createObjectURL(f);$("tname").textContent=f.name.slice(0,40);$("thumb").hidden=false;setStat("")});',
   'function gotPhoto(inp){const f=inp.files[0];if(!f)return;photo=f;$("timg").src=URL.createObjectURL(f);$("tname").textContent="Meal photo";$("thumb").hidden=false;$("askf").scrollIntoView({block:"center"});\n'+
   '  if(sample&&canImg){$("askf").requestSubmit()}else{setStat("Photo added. Now type what is on the plate (for example: 2 chapati and a bowl of dal), then tap Work it out. Add an AI key in Settings to have Oota read photos for you.");$("atext").focus()}}\n'+
   '$("afile").addEventListener("change",()=>gotPhoto($("afile")));$("cfile").addEventListener("change",()=>gotPhoto($("cfile")));'],
  ['function clearPhoto(){photo=null;$("afile").value="";', 'function clearPhoto(){photo=null;$("afile").value="";$("cfile").value="";'],
  ['if(photo){setStat("Photos need Oota open inside Claude. Describe the meal in words instead.",true);return}',
   'if(photo&&!text){setStat("Oota can only read photos with an AI key (Settings). Type what is on the plate, then tap Work it out.",true);$("atext").focus();return}'],
  ['draft={meal,items,note:items.length?"Estimated from Oota\'s built-in food list.":""};', 'draft={meal,items,note:items.length?"Estimated from Oota\'s built-in food list.":"",photo};'],
  ['.thumb img{width:64px;height:64px;', '.fab{position:fixed;right:18px;bottom:22px;width:64px;height:64px;border-radius:50%;background:var(--leaf);color:#fff;font-size:30px;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(0,0,0,.3);z-index:20;cursor:pointer}\nbody:has(#v-day[hidden]) .fab{display:none}\n.thumb img{width:96px;height:96px;'],
  ['</body>', '<label class="fab" for="cfile" aria-label="Snap a meal photo">📷</label>\n</body>'],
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
