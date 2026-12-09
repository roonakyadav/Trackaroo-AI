/**
 * Pure validation, API detection, live submission, and verbatim evidence helpers
 * for the local Docker/Podman Bayline cockpit workbench.
 */

const THREAD_KEYS = new Set(["thread_id", "dealership", "now", "messages"]);
const MESSAGE_KEYS = new Set(["id", "channel", "sender", "phone", "ts", "type", "text"]);
const CHANNELS = new Set(["whatsapp", "sms"]);
const SENDERS = new Set(["customer", "dealer"]);
const MSG_TYPES = new Set(["text", "voice_note_transcript", "forwarded"]);
const ISO_DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

function isPlainObject(val) {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}

function isValidIsoDateTime(val) {
  return typeof val === "string" && ISO_DATETIME_RE.test(val.trim()) && !Number.isNaN(Date.parse(val));
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Validates raw JSON text or parsed object strictly against schema/thread.schema.json.
 */
export function validateThreadPayload(rawOrObj) {
  let obj = rawOrObj;
  if (typeof rawOrObj === "string") {
    const trimmed = rawOrObj.trim();
    if (!trimmed) {
      return { ok: false, error: "Paste or load a thread JSON object before submitting." };
    }
    try {
      obj = JSON.parse(trimmed);
    } catch (err) {
      return { ok: false, error: `Invalid JSON syntax: ${err.message}` };
    }
  }

  if (!isPlainObject(obj)) {
    return { ok: false, error: "Thread payload must be a JSON object." };
  }

  for (const key of Object.keys(obj)) {
    if (!THREAD_KEYS.has(key)) {
      return { ok: false, error: `Unexpected property "${key}" on thread object.` };
    }
  }

  for (const req of THREAD_KEYS) {
    if (!(req in obj)) {
      return { ok: false, error: `Missing required property "${req}".` };
    }
  }

  if (typeof obj.thread_id !== "string" || !obj.thread_id.trim()) {
    return { ok: false, error: '"thread_id" must be a non-empty string.' };
  }
  if (typeof obj.dealership !== "string" || !obj.dealership.trim()) {
    return { ok: false, error: '"dealership" must be a non-empty string.' };
  }
  if (!isValidIsoDateTime(obj.now)) {
    return {
      ok: false,
      error: '"now" must be an ISO 8601 date-time with timezone (e.g. 2027-01-18T11:40:00+05:30).',
    };
  }
  if (!Array.isArray(obj.messages) || obj.messages.length === 0) {
    return { ok: false, error: '"messages" must be a non-empty array.' };
  }

  for (let i = 0; i < obj.messages.length; i += 1) {
    const m = obj.messages[i];
    if (!isPlainObject(m)) {
      return { ok: false, error: `messages[${i}] must be an object.` };
    }
    for (const key of Object.keys(m)) {
      if (!MESSAGE_KEYS.has(key)) {
        return { ok: false, error: `Unexpected property "${key}" in messages[${i}].` };
      }
    }
    for (const req of MESSAGE_KEYS) {
      if (!(req in m)) {
        return { ok: false, error: `Missing required property "${req}" in messages[${i}].` };
      }
    }
    if (typeof m.id !== "string" || !m.id.trim()) {
      return { ok: false, error: `messages[${i}].id must be a non-empty string.` };
    }
    if (!CHANNELS.has(m.channel)) {
      return { ok: false, error: `messages[${i}].channel must be "whatsapp" or "sms".` };
    }
    if (!SENDERS.has(m.sender)) {
      return { ok: false, error: `messages[${i}].sender must be "customer" or "dealer".` };
    }
    if (typeof m.phone !== "string" || !m.phone.trim()) {
      return { ok: false, error: `messages[${i}].phone must be a non-empty string.` };
    }
    if (!isValidIsoDateTime(m.ts)) {
      return { ok: false, error: `messages[${i}].ts must be a valid ISO 8601 date-time with timezone.` };
    }
    if (!MSG_TYPES.has(m.type)) {
      return {
        ok: false,
        error: `messages[${i}].type must be "text", "voice_note_transcript", or "forwarded".`,
      };
    }
    if (typeof m.text !== "string") {
      return { ok: false, error: `messages[${i}].text must be a string.` };
    }
  }

  return { ok: true, thread: obj };
}

function findVerbatimSubstring(messages, candidate, preferCustomer = false) {
  if (!candidate || typeof candidate !== "string") return null;
  const ordered = preferCustomer
    ? [...messages.filter((m) => m.sender === "customer"), ...messages.filter((m) => m.sender !== "customer")]
    : messages;
  const needle = candidate.toLowerCase();
  for (const msg of ordered) {
    const idx = msg.text.toLowerCase().indexOf(needle);
    if (idx !== -1) {
      return { messageId: msg.id, quote: msg.text.slice(idx, idx + candidate.length) };
    }
  }
  return null;
}

/**
 * Extracts only genuinely verbatim evidence present in the thread for a live POST /process ticket.
 * Never fabricates spans for fields not directly anchored in message text.
 */
export function extractVerbatimEvidence(thread, ticket, fieldKey) {
  if (!thread?.messages || !ticket) return null;

  if (fieldKey === "sales_lead") {
    const quotes = ticket.sales_lead?.evidence || [];
    for (const q of quotes) {
      const hit = findVerbatimSubstring(thread.messages, q, true);
      if (hit) {
        return {
          messageId: hit.messageId,
          quote: hit.quote,
          note: `Verbatim ${ticket.sales_lead.interest.replace("_", " ")} quote returned by POST /process.`,
          verifiedQuote: true,
        };
      }
    }
    return null;
  }

  if (fieldKey === "vehicle") {
    const reg = ticket.vehicle?.reg_number;
    if (reg) {
      const chars = reg.replace(/[\s-]/g, "").split("").map(escapeRegExp);
      if (chars.length >= 4) {
        const regPattern = new RegExp(chars.join("[\\s-]*"), "i");
        for (const msg of [...thread.messages].reverse()) {
          const match = msg.text.match(regPattern);
          if (match) {
            return {
              messageId: msg.id,
              quote: match[0],
              note: "Verbatim registration number found in chat.",
              verifiedQuote: true,
            };
          }
        }
      }
    }

    const model = ticket.vehicle?.model;
    if (model) {
      const fullHit = findVerbatimSubstring(thread.messages, model, true);
      if (fullHit) {
        return {
          messageId: fullHit.messageId,
          quote: fullHit.quote,
          note: "Verbatim vehicle model mention found in chat.",
          verifiedQuote: true,
        };
      }
      const tokens = model.split(/\s+/).filter((t) => t.length >= 3);
      for (const tok of [...tokens].reverse()) {
        const re = new RegExp(`\\b${escapeRegExp(tok)}\\b`, "i");
        for (const msg of thread.messages.filter((m) => m.sender === "customer")) {
          const match = msg.text.match(re);
          if (match) {
            return {
              messageId: msg.id,
              quote: match[0],
              note: "Verbatim vehicle model mention found in chat.",
              verifiedQuote: true,
            };
          }
        }
      }
    }
    return null;
  }

  if (fieldKey === "booking" && ticket.booking?.slot_id) {
    const hit = findVerbatimSubstring(thread.messages, ticket.booking.slot_id, false);
    if (hit) {
      return {
        messageId: hit.messageId,
        quote: hit.quote,
        note: "Booked slot ID mentioned in chat.",
        verifiedQuote: true,
      };
    }
  }

  return null;
}

/**
 * Wraps a real POST /process response into the cockpit's case model.
 */
export function buildLiveCase(thread, ticket, meta) {
  return {
    id: ticket.thread_id,
    isDemo: false,
    isLive: true,
    customerName: ticket.customer_id
      ? `Customer ${ticket.customer_id} (${ticket.thread_id})`
      : `Live Thread ${ticket.thread_id}`,
    title: `Live POST /process (${ticket.intent})`,
    languageTag: "Live API",
    thread,
    ticket,
    elapsedMs: meta.elapsedMs,
    httpStatus: meta.httpStatus,
    providerLabel: meta.providerLabel || "",
    cockpitEvidence: {},
  };
}

/**
 * Probes same-origin /health (relative ../health from /app/) to detect live container backend.
 */
export async function probeLocalApi(fetchImpl = globalThis.fetch) {
  if (!fetchImpl) return { available: false };
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 2500) : null;
  try {
    const resp = await fetchImpl("../health", {
      headers: { Accept: "application/json" },
      signal: controller?.signal,
    });
    const ct = resp.headers?.get?.("content-type") || "";
    if (!resp.ok || !ct.includes("application/json")) {
      return { available: false };
    }
    const data = await resp.json();
    if (data?.status !== "ok") {
      return { available: false };
    }
    return {
      available: true,
      provider: data.provider || "",
      model: data.model || "",
      fallbackProvider: data.fallback_provider || "",
      fallbackModel: data.fallback_model || "",
    };
  } catch {
    return { available: false };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Calls same-origin POST /process (relative ../process from /app/) and records honest elapsed time & errors.
 */
export async function submitLiveThread(thread, fetchImpl = globalThis.fetch) {
  const nowFn = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
  const t0 = nowFn();
  try {
    const resp = await fetchImpl("../process", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(thread),
    });
    const elapsedMs = Math.max(1, Math.round(nowFn() - t0));
    const data = await resp.json().catch(() => null);
    if (!resp.ok) {
      const detail =
        typeof data?.detail === "string"
          ? data.detail
          : Array.isArray(data?.detail)
          ? data.detail.map((d) => d?.msg || JSON.stringify(d)).join("; ")
          : resp.statusText || `HTTP ${resp.status}`;
      return { ok: false, httpStatus: resp.status, elapsedMs, error: detail };
    }
    if (!data || typeof data !== "object" || !data.thread_id || !data.usage || !data.booking) {
      return {
        ok: false,
        httpStatus: resp.status,
        elapsedMs,
        error: "Server returned an unexpected response shape (expected ticket JSON).",
      };
    }
    return { ok: true, httpStatus: resp.status, elapsedMs, ticket: data };
  } catch (err) {
    const elapsedMs = Math.max(1, Math.round(nowFn() - t0));
    return { ok: false, httpStatus: 0, elapsedMs, error: err?.message || "Network error" };
  }
}
