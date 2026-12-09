/* Oota user app: log food by photo or text, see calories and macros, send each meal to your trainer. */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const r0 = n => Math.round(n);
  const num = (v, max) => Math.min(max, Math.max(0, +v || 0));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const key = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const MEALS = ["Breakfast", "Lunch", "Snack", "Dinner"];

  /* storage: files in the app (Android), or this browser */
  const get = k => { try { return JSON.parse(window.OotaStore ? OotaStore.get(k) : localStorage.getItem("oota:" + k)); } catch (e) { return null; } };
  const set = (k, v) => { try { const s = JSON.stringify(v); window.OotaStore ? OotaStore.set(k, s) : localStorage.setItem("oota:" + k, s); } catch (e) {} };
  const del = k => { try { window.OotaStore ? OotaStore.remove(k) : localStorage.removeItem("oota:" + k); } catch (e) {} };

  let profile = Object.assign({ name: "", wt: 75, goal: "cut", act: 33, kcal: 0, p: 0 }, get("profile") || {});
  let day = new Date(); day.setHours(12, 0, 0, 0);
  let photo = null, draft = null, ctl = null;
  const imgs = {};

  /* ---------- targets ---------- */
  function targets() {
    const w = +profile.wt || 75, g = profile.goal, maint = w * (+profile.act || 33);
    const kcal = profile.kcal || r0(maint * (g === "cut" ? .8 : g === "bulk" ? 1.1 : 1) / 10) * 10;
    const p = profile.p || r0(w * (g === "cut" ? 2.2 : 1.8)), f = r0(w * .8);
    return { kcal, p, f, c: Math.max(50, r0((kcal - p * 4 - f * 9) / 4)) };
  }

  /* ---------- a day's entries ---------- */
  function load(k) {
    const d = get("d" + k);
    if (!d) return [];
    if (Array.isArray(d.entries)) return d.entries;
    if (Array.isArray(d.meals)) { // from earlier versions: one entry per meal and photo
      const out = [];
      d.meals.filter(m => !m.ex).forEach(m => {
        let e = out.find(x => x.meal === m.meal && x.pid === m.pid);
        if (!e) { e = { id: uid(), meal: m.meal, t: "", pid: m.pid, items: [] }; out.push(e); }
        e.items.push({ name: m.name, q: m.q || "", k: m.k, p: m.p, c: m.c, f: m.f });
      });
      return out;
    }
    return [];
  }
  const entries = () => load(key(day));
  const saveDay = list => set("d" + key(day), { entries: list });
  const sum = items => items.reduce((a, m) => ({ k: a.k + m.k, p: a.p + m.p, c: a.c + m.c, f: a.f + m.f }), { k: 0, p: 0, c: 0, f: 0 });
  const dayTotal = list => sum(list.flatMap(e => e.items));
  const mealNow = () => { const h = new Date().getHours(); return h < 11 ? "Breakfast" : h < 15 ? "Lunch" : h < 18 ? "Snack" : "Dinner"; };

  /* ---------- macro calculator ---------- */
  function drawTotals() {
    const t = targets(), tot = dayTotal(entries()), pct = (a, b) => Math.min(100, b ? a / b * 100 : 0) + "%";
    $("kEaten").textContent = r0(tot.k).toLocaleString();
    $("kTarget").textContent = "of " + t.kcal.toLocaleString() + " kcal";
    const left = t.kcal - tot.k;
    $("kLeft").textContent = left >= 0 ? r0(left).toLocaleString() + " kcal left" : r0(-left).toLocaleString() + " kcal over";
    $("kLeft").className = "left" + (left < 0 ? " over" : "");
    $("kBar").style.width = pct(tot.k, t.kcal); $("kBar").style.setProperty("--c", left < 0 ? "var(--bad)" : "var(--leaf)");
    [["P", "p"], ["C", "c"], ["F", "f"]].forEach(([id, k]) => { $("m" + id).textContent = r0(tot[k]) + " / " + t[k] + " g"; $("b" + id).style.width = pct(tot[k], t[k]); });
  }

  /* ---------- day list ---------- */
  function photoOf(pid) {
    if (!pid) return null;
    if (!(pid in imgs)) { imgs[pid] = (get("p" + pid) || {}).img || ""; }
    return imgs[pid] || null;
  }
  const itemsLine = items => items.map(i => i.name + (i.q ? " (" + i.q + ")" : "")).join(", ");
  function drawList() {
    const list = entries(), today = key(day) === key(new Date());
    $("lhead").textContent = today ? "Today's food" : "Food on " + day.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
    if (!list.length) { $("list").innerHTML = `<div class="empty">Nothing logged yet. Snap a photo or type what you ate.</div>`; return; }
    $("list").innerHTML = list.map(e => {
      const s = sum(e.items), img = photoOf(e.pid);
      return `<div class="entry">${img ? `<img src="${img}" data-view="${e.pid}" alt="Food photo">` : `<div class="ph">🍽</div>`}
        <div class="body"><div class="t">${esc(e.meal)}${e.t ? ` <span>${esc(e.t)}</span>` : ""}</div>
        <div><b>${r0(s.k)} kcal</b> · P ${r0(s.p)} · C ${r0(s.c)} · F ${r0(s.f)} g</div>
        <div class="what">${esc(itemsLine(e.items))}</div>${e.sent ? `<div class="sent">✓ Sent to trainer</div>` : ""}</div>
        <div class="acts"><button data-send="${e.id}">Send</button><button data-del="${e.id}" aria-label="Delete">Delete</button></div></div>`;
    }).join("");
  }
  function render() {
    const k = key(day), tk = key(new Date());
    $("dlabel").textContent = k === tk ? "Today" : day.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
    $("next").disabled = k >= tk;
    drawTotals(); drawList();
    $("foot").textContent = "Saved on this phone only. " + (window.OotaAI && OotaAI.hasKey() ? "Food estimates come from Claude, using your API key. " : "Food estimates come from Oota's built-in food list. ") + "Estimates are approximate, not medical advice.";
  }

  /* ---------- photo in ---------- */
  function gotPhoto(inp) {
    const f = inp.files[0]; if (!f) return;
    photo = f; $("pimg").src = URL.createObjectURL(f); $("prev1").hidden = false;
    $("addcard").scrollIntoView({ block: "start", behavior: "smooth" });
    if (OotaAI.hasKey()) calculate();
    else { stat("Photo added. Type what's in it (for example: 2 chapati and a bowl of dal), then tap Calculate. To have Oota read photos itself, add an API key in Settings ⚙."); $("text").focus(); }
  }
  function clearPhoto() { photo = null; $("cfile").value = ""; $("gfile").value = ""; $("prev1").hidden = true; $("pimg").removeAttribute("src"); }
  $("cfile").addEventListener("change", () => gotPhoto($("cfile")));
  $("gfile").addEventListener("change", () => gotPhoto($("gfile")));
  $("pclear").onclick = clearPhoto;
  function stat(t, err) { $("stat").textContent = t; $("stat").className = "status" + (err ? " err" : ""); }

  function resize(file, max, q) {
    return new Promise((ok, no) => {
      const u = URL.createObjectURL(file), im = new Image();
      im.onload = () => { const sc = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement("canvas");
        c.width = r0(im.width * sc); c.height = r0(im.height * sc); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u); ok(c.toDataURL("image/jpeg", q)); };
      im.onerror = () => { URL.revokeObjectURL(u); no(); };
      im.src = u;
    });
  }

  /* ---------- working out the food ---------- */
  function localParse(text) {
    const DB = window.FOOD_DB, UNITS = window.FOOD_UNITS, out = [];
    const parts = text.toLowerCase().replace(/\bwith\b|\band\b|\+|&|\n|;/g, ",").split(",").map(s => s.trim()).filter(Boolean);
    for (const p of parts) {
      let best = null;
      for (const f of DB) for (const a of f[1]) if (new RegExp("\\b" + a + "s?\\b").test(p) && (!best || a.length > best.a.length)) best = { f, a };
      if (!best) continue;
      const f = best.f, m = p.match(/(\d+(?:\.\d+)?)\s*(kg|gms?|grams?|g|ml|l)?\b/), words = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, half: .5 };
      let serv = 1, q = "1 " + f[2];
      if (m) { const n = +m[1], u = UNITS[m[2] || ""];
        if (u && f[3]) { const g = u === "kg" || u === "l" ? n * 1000 : n; serv = g / f[3]; q = g + (u === "ml" || u === "l" ? " ml" : " g"); } else { serv = n; q = n + " × " + f[2]; } }
      else { const w = p.split(/\s+/).find(x => words[x]); if (w) { serv = words[w]; q = (serv === .5 ? "half" : serv) + " × " + f[2]; } }
      out.push({ name: f[0], q, k: f[4] * serv, p: f[5] * serv, c: f[6] * serv, f: f[7] * serv, sure: "medium" });
    }
    return out;
  }
  async function aiParse(text, img) {
    const prompt = `You estimate food for a gym nutrition app. Its users eat Indian food (home-style and restaurant, North and South Indian) and continental food.
Identify every food and drink in this meal${img ? " photo" : ""}${text ? (img ? ". The person also wrote: " : ": ") + JSON.stringify(text.slice(0, 800)) : ""}.
For each item, estimate the quantity eaten and its nutrition for that quantity. Assume typical home recipes including cooking oil or ghee. If no quantity is given or visible, assume one normal adult serving and say so in the quantity.
"sure" is high, medium or low. "note" is one short sentence about your main assumption, or empty. If there is no food, return no items and the note "No food found".`;
    ctl = new AbortController();
    const r = await OotaAI.estimate(prompt, img, ctl.signal);
    const items = Array.isArray(r && r.items) ? r.items.slice(0, 15) : [];
    return { items: items.filter(i => i && i.name).map(i => ({ name: String(i.name).slice(0, 80), q: String(i.quantity || "").slice(0, 60), k: num(i.kcal, 5000), p: num(i.protein, 400), c: num(i.carbs, 800), f: num(i.fat, 400), sure: ["high", "medium", "low"].includes(i.sure) ? i.sure : "medium" })), note: typeof r.note === "string" ? r.note.slice(0, 200) : "" };
  }
  const ERR = { auth: "Your API key was not accepted. Check it in Settings ⚙.", offline: "No internet connection. Try again when you're online.", rate_limited: "Too many requests just now. Try again in a minute.", refused: "Couldn't estimate that one. Describe it differently.", image_rejected: "That photo couldn't be read. Try another one." };

  async function calculate() {
    const text = $("text").value.trim();
    if (!text && !photo) { stat("Snap a photo or type what you ate first.", true); return; }
    if (!OotaAI.hasKey()) {
      if (!text) { stat("Type what's in the photo, then tap Calculate. (Oota reads photos itself only with an API key in Settings ⚙.)", true); $("text").focus(); return; }
      const items = localParse(text);
      if (!items.length) { stat("Oota didn't recognise those foods. Try simpler names like chapati, dal, rice, chicken, egg.", true); return; }
      draft = { items, note: "Estimated from Oota's built-in food list.", photo, meal: $("meal").value };
      stat(""); drawResult(); return;
    }
    $("calc").disabled = true; $("calc").textContent = "Working it out…";
    stat(photo ? "Looking at your photo. This can take up to a minute." : "Estimating portions and macros.");
    try {
      const r = await aiParse(text, photo);
      if (!r.items.length) { stat(r.note || "No food found. Try describing it in words.", true); return; }
      draft = { items: r.items, note: r.note, photo, meal: $("meal").value }; stat(""); drawResult();
    } catch (e) {
      if (e && e.code !== "cancelled") stat(ERR[e && e.code] || "Couldn't estimate that one. Try again.", true);
    } finally { $("calc").disabled = false; $("calc").textContent = "Calculate"; }
  }
  $("calc").onclick = calculate;

  /* ---------- result: nutrition, save, send ---------- */
  function drawResult() {
    if (!draft) { $("result").hidden = true; return; }
    const s = sum(draft.items);
    $("result").hidden = false;
    $("result").innerHTML = `<div class="rhead">${draft.photo ? `<img id="rimg" alt="Your food photo">` : ""}<div><h2>${r0(s.k)} kcal</h2><div class="note" style="margin:2px 0 0">Protein ${r0(s.p)} g · Carbs ${r0(s.c)} g · Fat ${r0(s.f)} g</div></div></div>
      <table class="items"><tbody>${draft.items.map((m, i) => `<tr><td>${esc(m.name)}${m.sure === "low" ? '<span class="guess">rough guess</span>' : ""}<small>${esc(m.q)} · P ${r0(m.p)} · C ${r0(m.c)} · F ${r0(m.f)} g</small></td><td class="r">${r0(m.k)}</td><td style="width:30px"><button data-drop="${i}" aria-label="Remove ${esc(m.name)}">✕</button></td></tr>`).join("")}</tbody></table>
      ${draft.note ? `<p class="note">${esc(draft.note)}</p>` : ""}
      <div class="row"><button class="btn" id="saveSend" type="button">Save and send to trainer</button><button class="btn ghost" id="saveOnly" type="button">Save only</button></div>
      <div class="row" style="margin-top:6px"><button class="btn ghost" id="discard" type="button">Discard</button></div>`;
    if (draft.photo) $("rimg").src = $("pimg").src;
    $("result").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  $("result").addEventListener("click", async e => {
    const d = e.target.closest("[data-drop]");
    if (d) { draft.items.splice(+d.dataset.drop, 1); if (!draft.items.length) draft = null; drawResult(); return; }
    if (e.target.id === "discard") { draft = null; drawResult(); return; }
    if (e.target.id === "saveOnly" || e.target.id === "saveSend") {
      const send = e.target.id === "saveSend";
      if (send && !profile.name) { toast("Add your name first, so your trainer knows who it is."); openSettings(); return; }
      const entry = { id: uid(), meal: draft.meal, t: key(day) === key(new Date()) ? new Date().toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "", items: draft.items.map(m => ({ name: m.name, q: m.q, k: r0(m.k), p: r0(m.p), c: r0(m.c), f: r0(m.f) })) };
      if (draft.photo) { try { const img = await resize(draft.photo, 1024, .8); entry.pid = uid(); set("p" + entry.pid, { img }); imgs[entry.pid] = img; } catch (err) {} }
      const list = entries(); list.push(entry); saveDay(list);
      draft = null; drawResult(); clearPhoto(); $("text").value = ""; $("meal").value = mealNow();
      render();
      if (send) sendEntry(entry.id); else toast("Saved");
    }
  });

  /* ---------- sending to the trainer (WhatsApp or any app) ---------- */
  function sendEntry(id) {
    const list = entries(), e = list.find(x => x.id === id); if (!e) return;
    const s = sum(e.items), t = targets(), tot = dayTotal(list);
    const when = day.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }) + (e.t ? ", " + e.t : "");
    const text = `Oota · ${profile.name || "Trainee"} · ${e.meal}, ${when}\n` +
      e.items.map(i => `• ${i.name}${i.q ? " (" + i.q + ")" : ""}: ${i.k} kcal · P ${i.p} · C ${i.c} · F ${i.f} g`).join("\n") +
      `\nMeal: ${r0(s.k)} kcal · Protein ${r0(s.p)} g · Carbs ${r0(s.c)} g · Fat ${r0(s.f)} g` +
      `\nDay so far: ${r0(tot.k)} of ${t.kcal} kcal · Protein ${r0(tot.p)} of ${t.p} g · Carbs ${r0(tot.c)} g · Fat ${r0(tot.f)} g`;
    const img = photoOf(e.pid);
    if (window.OotaShare) { if (img) OotaShare.images(text, JSON.stringify([img])); else OotaShare.text(text); }
    else if (navigator.share) navigator.share({ text }).catch(() => {});
    else { window.__lastShare = { text, img: !!img }; toast("Sharing works in the Android app."); }
    e.sent = true; saveDay(list); drawList();
  }
  $("list").addEventListener("click", e => {
    const s = e.target.closest("[data-send]"); if (s) { if (!profile.name) { toast("Add your name first, so your trainer knows who it is."); openSettings(); return; } sendEntry(s.dataset.send); return; }
    const d = e.target.closest("[data-del]");
    if (d) { const list = entries(), x = list.find(y => y.id === d.dataset.del); if (!x) return;
      saveDay(list.filter(y => y !== x)); if (x.pid) { del("p" + x.pid); delete imgs[x.pid]; } render(); toast("Deleted"); return; }
    const v = e.target.closest("[data-view]"); if (v) { $("vimg").src = photoOf(v.dataset.view); $("viewer").hidden = false; }
  });
  $("vclose").onclick = () => { $("viewer").hidden = true; };

  /* ---------- settings ---------- */
  function openSettings() {
    $("sName").value = profile.name || ""; $("sWt").value = profile.wt || ""; $("sGoal").value = profile.goal;
    $("sKcal").value = profile.kcal || ""; $("sP").value = profile.p || ""; $("sKey").value = OotaAI.key();
    $("settings").showModal();
  }
  $("setbtn").onclick = openSettings;
  $("settings").addEventListener("close", () => {
    if ($("settings").returnValue !== "save") return;
    profile.name = $("sName").value.trim().slice(0, 40);
    profile.wt = num($("sWt").value, 250) || 75; profile.goal = $("sGoal").value;
    profile.kcal = num($("sKcal").value, 6000); profile.p = num($("sP").value, 400);
    set("profile", profile); OotaAI.setKey($("sKey").value); render(); toast("Saved");
  });

  /* ---------- day navigation ---------- */
  $("prev").onclick = () => { day.setDate(day.getDate() - 1); draft = null; drawResult(); render(); };
  $("next").onclick = () => { if (key(day) < key(new Date())) { day.setDate(day.getDate() + 1); draft = null; drawResult(); render(); } };

  let tt;
  function toast(m) { $("toast").textContent = m; $("toast").classList.add("on"); clearTimeout(tt); tt = setTimeout(() => $("toast").classList.remove("on"), 3500); }

  $("meal").value = mealNow();
  render();
  if (!profile.name) setTimeout(() => { toast("Welcome to Oota. Set your name, weight and goal first."); openSettings(); }, 400);
})();
