// Oota Android: AI meal estimates through the Claude API, with the person's own API key saved on the phone.
// The app calls window.OotaAI (defined at the end of this file).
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

function codeOf(e) {
  if (e && e.code) return e.code;
  if (e instanceof Anthropic.APIUserAbortError) return "cancelled";
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return "auth";
  if (e instanceof Anthropic.RateLimitError) return "rate_limited";
  if (e instanceof Anthropic.APIConnectionError) return "offline";
  if (e instanceof Anthropic.APIError && e.status === 529) return "rate_limited";
  return "error";
}

// The app calls OotaAI.estimate(prompt, photoFile, signal) and gets back {items, note}.
window.OotaAI = {
  hasKey: () => !!apiKey(),
  key: apiKey,
  setKey(v) { v = (v || "").trim(); if (v) store.set("apiKey", v); else store.del("apiKey"); },
  async estimate(prompt, file, signal) {
    try { return await ask(prompt, { signal, images: file ? [file] : [] }); }
    catch (e) { throw fail(codeOf(e), e); }
  },
};
