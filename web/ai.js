// Oota Android: stands in for the Claude-in-artifact features the prototype expects.
// - "sample" (AI meal estimates) calls the Claude API with the person's own API key, saved on the phone.
// - "user" makes the Trainer tab visible as a demo. There is no "db": all data stays on this phone.
import Anthropic from "@anthropic-ai/sdk";

const MODEL = "claude-opus-5-5"; // change to "claude-haiku-5-5" for much cheaper (less accurate) estimates
const store = {
  get(k) { try { return window.OotaStore ? OotaStore.get(k) : localStorage.getItem("oota:" + k); } catch (e) { return null; } },
  set(k, v) { try { window.OotaStore ? OotaStore.set(k, v) : localStorage.setItem("oota:" + k, v); } catch (e) {} },
  del(k) { try { window.OotaStore ? OotaStore.remove(k) : localStorage.removeItem("oota:" + k); } catch (e) {} },
};
const apiKey = () => (store.get("apiKey") || "").trim();

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["items", "note"],
  properties: {
    note: { type: "string" },
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "quantity", "kcal", "protein", "carbs", "fat", "sure"],
        properties: {
          name: { type: "string" }, quantity: { type: "string" },
          kcal: { type: "number" }, protein: { type: "number" }, carbs: { type: "number" }, fat: { type: "number" },
          sure: { type: "string", enum: ["high", "medium", "low"] },
        },
      },
    },
  },
};

function fail(code, cause) { const e = new Error(code); e.code = code; e.cause = cause; return e; }

// Shrink a photo before sending it: faster upload and fewer tokens.
function toJpegBase64(file, max = 1568) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const sc = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement("canvas");
      c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc);
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c.toDataURL("image/jpeg", 0.85).split(",")[1]);
    };
    im.onerror = () => { URL.revokeObjectURL(url); no(fail("image_rejected")); };
    im.src = url;
  });
}

async function ask(prompt, { signal, images } = {}) {
  const client = new Anthropic({ apiKey: apiKey(), dangerouslyAllowBrowser: true });
  const content = [];
  for (const f of images || []) content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: await toJpegBase64(f) } });
  content.push({ type: "text", text: prompt });
  const base = {
    model: MODEL,
    max_tokens: 8000,
    output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
    messages: [{ role: "user", content }],
  };
  let msg;
  try {
    // Server-side fallback: if the model declines, the API retries on another model in the same call.
    msg = await client.beta.messages.create({ ...base, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }, { signal });
  } catch (e) {
    if (!(e instanceof Anthropic.BadRequestError)) throw e;
    msg = await client.messages.create(base, { signal }); // same request without the beta, in case it is not available
  }
  if (msg.stop_reason === "refusal") throw fail("refused");
  const text = msg.content.filter(b => b.type === "text").map(b => b.text).join("");
  try { return JSON.parse(text); } catch (e) { throw fail("bad_reply", e); }
}

const sample = {
  async limits() { return { images: true }; },
  async json(prompt, opts) {
    try { return await ask(prompt, opts); }
    catch (e) {
      if (e && e.code) throw e;
      if (e instanceof Anthropic.APIUserAbortError) throw fail("cancelled", e);
      if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw fail("auth", e);
      if (e instanceof Anthropic.RateLimitError) throw fail("rate_limited", e);
      if (e instanceof Anthropic.APIConnectionError) throw fail("offline", e);
      if (e instanceof Anthropic.APIError && e.status === 529) throw fail("rate_limited", e);
      throw fail("error", e);
    }
  },
};

window.claude = {
  async use(name) {
    if (name === "sample") return apiKey() ? sample : null;
    if (name === "user") return { id: async () => null, canEdit: async () => true };
    return null;
  },
};

// Settings: a tab that opens a small panel for the AI key.
function settings() {
  const tabs = document.getElementById("tabs");
  if (!tabs) return;
  const a = document.createElement("a");
  a.href = "#settings"; a.textContent = "Settings";
  a.addEventListener("click", e => { e.preventDefault(); open(); });
  tabs.appendChild(a);

  const d = document.createElement("dialog");
  d.id = "osettings";
  d.innerHTML = `<form method="dialog" style="display:grid;gap:12px;max-width:440px">
    <h3>AI meal estimates</h3>
    <p class="mut" style="margin:0">Without a key, Oota uses its built-in food list: type foods by name, no photos.
    With a Claude API key, Oota reads meal photos and free text. Each estimate costs a small amount on your Anthropic account.
    The key is kept on this phone only.</p>
    <label for="okey"><b>Claude API key</b></label>
    <input id="okey" type="password" autocomplete="off" placeholder="sk-ant-..." style="font:inherit;padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink)">
    <p class="mut" style="margin:0;font-size:14px">Get one at console.anthropic.com, under API keys.</p>
    <div class="row" style="display:flex;gap:10px;flex-wrap:wrap">
      <button class="btn" value="save" id="osave">Save</button>
      <button class="btn ghost" value="clear" id="oclear">Remove key</button>
      <button class="btn ghost" value="cancel">Close</button>
    </div></form>`;
  d.style.cssText = "border:none;border-radius:16px;padding:22px;background:var(--bg);color:var(--ink);width:min(92vw,480px)";
  document.body.appendChild(d);
  const key = d.querySelector("#okey");
  function open() { key.value = apiKey(); d.showModal(); }
  d.addEventListener("close", () => {
    if (d.returnValue === "save") { const v = key.value.trim(); if (v) store.set("apiKey", v); else store.del("apiKey"); location.reload(); }
    if (d.returnValue === "clear") { store.del("apiKey"); location.reload(); }
  });
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", settings); else settings();
