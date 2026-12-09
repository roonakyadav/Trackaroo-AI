import { DEMO_CASES, EVIDENCE_FIELDS, resolveFieldEvidence } from "./data/demoCases.js";
import { formatIsoShort, renderHighlightedText } from "./lib/highlight.js";
import { buildLiveCase, probeLocalApi, submitLiveThread, validateThreadPayload } from "./lib/workbench.js";

const STORAGE_KEY = "trackaroo_demo_review_state_v1";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "escalated", label: "Urgent" },
  { id: "awaiting", label: "Needs Time" },
  { id: "leads", label: "Car Buyers" },
  { id: "needs_human", label: "Needs Check" },
];

const PLAIN_FIELD_LABELS = {
  booking: "Appointment Status",
  requested_slot: "Customer Asked For",
  vehicle: "Car & Number",
  intent: "What They Want",
  urgency: "Priority & Mood",
  escalation: "Manager Help",
  sales_lead: "New Car / Exchange Interest",
  injection_detected: "Message Safety Check",
};

const INTENT_LABELS = {
  service_booking: "Book a service",
  reschedule: "Change appointment time",
  cancel: "Cancel appointment",
  pickup_drop: "Car pickup & drop",
  complaint: "Service complaint",
  insurance_renewal: "Insurance renewal",
  payment_query: "Bill / payment question",
  status_query: "Check car status",
  other: "General inquiry",
};

const ISSUE_LABELS = {
  periodic_service: "Regular servicing",
  brakes: "Brakes",
  ac: "AC / cooling",
  engine: "Engine",
  electrical: "Electrical",
  battery: "Battery",
  tyres: "Tyres / alignment",
  body_paint: "Body / paint",
  noise_vibration: "Noise / vibration",
  other: "Other repair",
  none: "",
};

const URGENCY_LABELS = {
  high: "High priority (today)",
  medium: "Normal priority",
  low: "Low priority",
};

const MOOD_LABELS = {
  positive: "Happy",
  neutral: "Calm",
  frustrated: "Worried / upset",
  angry: "Very angry",
};

const ESCALATION_LABELS = {
  safety_risk: "Safety issue while driving",
  legal_threat: "Legal / police threat",
  angry: "Very upset customer",
  none: "Not needed",
};

const SALES_LABELS = {
  new_car: "Looking to buy a new car",
  exchange: "Interested in car exchange",
  accessories: "Asking about accessories",
  extended_warranty: "Asking about extended warranty",
  none: "None",
};

const CHANNEL_LABELS = {
  whatsapp: "WhatsApp",
  sms: "SMS",
};

const MSG_TYPE_LABELS = {
  text: "",
  voice_note_transcript: "Voice note",
  forwarded: "Forwarded message",
};

const state = {
  search: "",
  filter: "all",
  selectedId: DEMO_CASES[0].id,
  activeField: null,
  mobilePanel: "queue",
  demoOverrides: loadOverrides(),
  liveCases: [],
  apiInfo: { checked: false, available: false, provider: "", model: "" },
  workbenchInFlight: false,
  workbenchTickerId: null,
  workbenchInitialized: false,
};

function getAllCases() {
  return [...state.liveCases, ...DEMO_CASES];
}

const els = {
  apiStatusPill: document.getElementById("api-status-pill"),
  queueCount: document.getElementById("queue-count"),
  queueSearch: document.getElementById("queue-search"),
  filterRow: document.getElementById("filter-row"),
  queueList: document.getElementById("queue-list"),
  queueEmpty: document.getElementById("queue-empty"),
  clearFiltersBtn: document.getElementById("clear-filters-btn"),
  threadHeader: document.getElementById("thread-header"),
  messageList: document.getElementById("message-list"),
  threadEmpty: document.getElementById("thread-empty"),
  actionsScroll: document.getElementById("actions-scroll"),
  openWorkbenchBtn: document.getElementById("open-workbench-btn"),
  resetDemoBtn: document.getElementById("reset-demo-btn"),
  workbenchDialog: document.getElementById("workbench-dialog"),
  closeWorkbenchBtn: document.getElementById("close-workbench-btn"),
  workbenchApiStatus: document.getElementById("workbench-api-status"),
  workbenchForm: document.getElementById("workbench-form"),
  workbenchJson: document.getElementById("workbench-json"),
  workbenchState: document.getElementById("workbench-state"),
  validateThreadBtn: document.getElementById("validate-thread-btn"),
  submitThreadBtn: document.getElementById("submit-thread-btn"),
  workbenchFileInput: document.getElementById("workbench-file-input"),
  templateBtns: Array.from(document.querySelectorAll("[data-template]")),
  srStatus: document.getElementById("sr-status"),
  mobileTabs: Array.from(document.querySelectorAll(".mobile-tab")),
  panels: {
    queue: document.getElementById("panel-queue"),
    thread: document.getElementById("panel-thread"),
    actions: document.getElementById("panel-actions"),
  },
};

function loadOverrides() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveOverrides() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.demoOverrides));
  } catch {
    // Ignore storage quota errors in restricted private browsing modes.
  }
}

function getEffectiveNeedsHuman(demoCase) {
  const ov = state.demoOverrides[demoCase.id];
  if (ov && typeof ov.needs_human === "boolean") return ov.needs_human;
  return demoCase.ticket.needs_human;
}

function getAdvisorNote(demoCase) {
  return state.demoOverrides[demoCase.id]?.note || "";
}

function hasLocalReviewChange(demoCase) {
  const ov = state.demoOverrides[demoCase.id];
  return Boolean(ov && (typeof ov.needs_human === "boolean" || (ov.note && ov.note.trim())));
}

function formatReadableDate(isoDate) {
  if (!isoDate) return "";
  const dt = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

function formatSlotPlain(slot) {
  if (!slot) return "Not mentioned";
  const win = slot.window ? slot.window.charAt(0).toUpperCase() + slot.window.slice(1) : "";
  return `${formatReadableDate(slot.date)} (${win})`;
}

function formatBookingPlain(ticket) {
  const b = ticket.booking;
  if (b.status === "booked") {
    return `Booked for ${formatSlotPlain(ticket.requested_slot)}`;
  }
  if (b.status === "awaiting_customer") {
    return "Waiting for customer to pick a free time";
  }
  return "No appointment slot needed";
}

function buildNextStepGuidance(demoCase) {
  const t = demoCase.ticket;
  if (t.escalation.escalate) {
    if (t.escalation.reason === "safety_risk") {
      return {
        tone: "urgent",
        heading: "Call customer & send roadside technician now",
        body: "Car has an urgent driving safety issue (brakes or steering). Tell the customer not to drive it.",
        primaryField: "escalation",
        primaryLabel: "See customer's complaint",
      };
    }
    if (t.escalation.reason === "legal_threat") {
      return {
        tone: "urgent",
        heading: "Hand over to Service Manager today",
        body: "Customer mentioned a police or consumer court complaint. Have the manager call them back immediately.",
        primaryField: "escalation",
        primaryLabel: "See customer's warning",
      };
    }
    return {
      tone: "urgent",
      heading: "Have Service Manager call this customer",
      body: "Customer is very upset and needs an immediate follow-up call.",
      primaryField: "escalation",
      primaryLabel: "See customer's message",
    };
  }

  if (t.booking.status === "awaiting_customer") {
    return {
      tone: "warn",
      heading: "Message or call to confirm an open time",
      body: t.requested_slot
        ? `${formatSlotPlain(t.requested_slot)} is full. Offer the customer another open time before booking.`
        : "Customer has not given a clear day and time yet. Ask them which morning, afternoon, or evening works.",
      primaryField: "booking",
      primaryLabel: "Check why time isn't booked",
    };
  }

  if (t.sales_lead.is_lead) {
    return {
      tone: "lead",
      heading: "Confirm service booking & notify Sales team",
      body: `${formatSlotPlain(t.requested_slot)} is booked. Customer also asked about ${
        SALES_LABELS[t.sales_lead.interest]?.toLowerCase() || "buying or exchanging"
      } — pass this to Sales.`,
      primaryField: "sales_lead",
      primaryLabel: "See sales inquiry",
    };
  }

  if (t.booking.status === "booked") {
    return {
      tone: "ok",
      heading: `Ready for ${formatSlotPlain(t.requested_slot)}`,
      body: "Appointment is booked cleanly. No extra call needed unless the customer replies again.",
      primaryField: "requested_slot",
      primaryLabel: "Verify booked time in chat",
    };
  }

  return {
    tone: "neutral",
    heading: "Review message and reply to customer",
    body: "No workshop bay booking required. Check details below and respond.",
    primaryField: "intent",
    primaryLabel: "See main message",
  };
}

function matchesFilter(demoCase, filterId) {
  if (filterId === "escalated") return demoCase.ticket.escalation.escalate;
  if (filterId === "leads") return demoCase.ticket.sales_lead.is_lead;
  if (filterId === "needs_human") return getEffectiveNeedsHuman(demoCase);
  if (filterId === "awaiting") return demoCase.ticket.booking.status === "awaiting_customer";
  return true;
}

function getFilteredCases() {
  const q = state.search.trim().toLowerCase();
  return getAllCases().filter((c) => {
    if (!matchesFilter(c, state.filter)) return false;
    if (!q) return true;
    const haystack = [
      c.id,
      c.customerName,
      c.title,
      c.languageTag,
      INTENT_LABELS[c.ticket.intent] || c.ticket.intent,
      c.ticket.vehicle.model || "",
      c.ticket.vehicle.reg_number || "",
      ...c.thread.messages.map((m) => m.text),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

function announce(message) {
  els.srStatus.textContent = message;
}

function setMobilePanel(panelKey) {
  state.mobilePanel = panelKey;
  els.mobileTabs.forEach((tab) => {
    tab.setAttribute("aria-selected", String(tab.dataset.mobilePanel === panelKey));
  });
  Object.entries(els.panels).forEach(([key, panelEl]) => {
    panelEl.setAttribute("data-mobile-hidden", String(key !== panelKey));
  });
}

function scrollMessageIntoView(msgId) {
  const msgEl = document.getElementById(`msg-${msgId}`);
  if (!msgEl) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  msgEl.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
}

function selectCase(caseId, fieldKey = null, switchMobileTo = null) {
  state.selectedId = caseId;
  state.activeField = fieldKey;
  if (switchMobileTo) setMobilePanel(switchMobileTo);
  renderAll();
  if (fieldKey) {
    const c = getAllCases().find((item) => item.id === caseId);
    const ev = resolveFieldEvidence(c, fieldKey);
    const label = PLAIN_FIELD_LABELS[fieldKey] || fieldKey;
    if (ev) {
      scrollMessageIntoView(ev.messageId);
      announce(`Highlighted ${label} in message ${ev.messageId}.`);
    } else {
      announce(`No direct quote in chat for ${label}.`);
    }
  }
}

function inspectField(fieldKey) {
  const c = getAllCases().find((item) => item.id === state.selectedId);
  if (!c) return;
  state.activeField = state.activeField === fieldKey ? null : fieldKey;
  const ev = state.activeField ? resolveFieldEvidence(c, state.activeField) : null;
  if (state.activeField && window.matchMedia("(max-width: 960px)").matches) {
    setMobilePanel("thread");
  }
  renderThread();
  renderActions();
  const label = PLAIN_FIELD_LABELS[fieldKey] || fieldKey;
  if (state.activeField) {
    if (ev) {
      scrollMessageIntoView(ev.messageId);
      announce(`Highlighted ${label} in message ${ev.messageId}.`);
    } else {
      announce(`No direct quote in chat for ${label}.`);
    }
  } else {
    announce("Cleared highlight.");
  }
}

function toggleHumanReview() {
  const c = getAllCases().find((item) => item.id === state.selectedId);
  if (!c) return;
  const nextVal = !getEffectiveNeedsHuman(c);
  state.demoOverrides[c.id] = {
    ...(state.demoOverrides[c.id] || {}),
    needs_human: nextVal,
    updated_at: new Date().toISOString(),
  };
  saveOverrides();
  renderQueue();
  renderActions();
  announce(
    nextVal
      ? `Flagged ${c.customerName} for follow-up in this browser.`
      : `Cleared follow-up flag for ${c.customerName}.`
  );
}

function renderFilters() {
  els.filterRow.textContent = "";
  const allCases = getAllCases();
  FILTERS.forEach((f) => {
    const count = allCases.filter((c) => matchesFilter(c, f.id)).length;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "filter-pill";
    btn.textContent = `${f.label} (${count})`;
    btn.setAttribute("aria-pressed", String(state.filter === f.id));
    btn.addEventListener("click", () => {
      state.filter = f.id;
      const filtered = getFilteredCases();
      if (filtered.length && !filtered.some((c) => c.id === state.selectedId)) {
        state.selectedId = filtered[0].id;
        state.activeField = null;
      }
      renderAll();
    });
    els.filterRow.appendChild(btn);
  });
}

function renderQueue() {
  const filtered = getFilteredCases();
  els.queueCount.textContent = String(filtered.length);
  els.queueList.textContent = "";
  els.queueEmpty.hidden = filtered.length > 0;

  filtered.forEach((c) => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "queue-btn";
    btn.dataset.caseId = c.id;
    btn.setAttribute("aria-current", String(c.id === state.selectedId));

    const top = document.createElement("div");
    top.className = "queue-top";
    const nameEl = document.createElement("span");
    nameEl.className = "queue-title";
    nameEl.textContent = c.customerName;
    const langTag = document.createElement("span");
    langTag.className = `queue-lang ${c.isLive ? "queue-lang--live" : ""}`;
    langTag.textContent = c.isLive ? `LIVE · ${c.elapsedMs} ms` : c.languageTag;
    top.append(nameEl, langTag);

    const carLine = document.createElement("div");
    carLine.className = "queue-car";
    carLine.textContent = `${c.ticket.vehicle.model || "Car pending"}${
      c.ticket.vehicle.reg_number ? ` · ${c.ticket.vehicle.reg_number}` : ""
    }`;

    const summary = document.createElement("div");
    summary.className = "queue-meta";
    summary.textContent = INTENT_LABELS[c.ticket.intent] || c.ticket.intent;

    const badges = document.createElement("div");
    badges.className = "badge-row";

    const status = c.ticket.booking.status;
    const bookBadge = document.createElement("span");
    bookBadge.className = `badge ${
      status === "booked" ? "badge--booked" : status === "awaiting_customer" ? "badge--awaiting" : "badge--not-needed"
    }`;
    if (status === "booked") {
      bookBadge.textContent = `✓ Booked · ${formatSlotPlain(c.ticket.requested_slot)}`;
    } else if (status === "awaiting_customer") {
      bookBadge.textContent = "⏳ Needs time confirmation";
    } else {
      bookBadge.textContent = "No slot needed";
    }
    badges.appendChild(bookBadge);

    if (c.ticket.escalation.escalate) {
      const esc = document.createElement("span");
      esc.className = "badge badge--urgent";
      esc.textContent =
        c.ticket.escalation.reason === "safety_risk"
          ? "! Urgent · Safety"
          : c.ticket.escalation.reason === "legal_threat"
          ? "! Urgent · Legal threat"
          : "! Urgent · Angry";
      badges.appendChild(esc);
    }

    if (c.ticket.sales_lead.is_lead) {
      const lead = document.createElement("span");
      lead.className = "badge badge--lead";
      lead.textContent = "★ Car exchange inquiry";
      badges.appendChild(lead);
    }

    if (getEffectiveNeedsHuman(c)) {
      const rev = document.createElement("span");
      rev.className = "badge badge--review";
      rev.textContent = "⚑ Advisor follow-up";
      badges.appendChild(rev);
    }

    btn.append(top, carLine, summary, badges);
    btn.addEventListener("click", () => {
      const nextPanel = window.matchMedia("(max-width: 960px)").matches ? "thread" : null;
      selectCase(c.id, null, nextPanel);
    });
    li.appendChild(btn);
    els.queueList.appendChild(li);
  });
}

function renderThread() {
  const filtered = getFilteredCases();
  const active = filtered.find((c) => c.id === state.selectedId) || null;

  els.threadHeader.textContent = "";
  els.messageList.textContent = "";
  els.threadEmpty.hidden = Boolean(active);
  if (!active) return;

  const metaRow = document.createElement("div");
  metaRow.className = "thread-meta-row";

  const titleWrap = document.createElement("div");
  const h2 = document.createElement("h2");
  h2.className = "thread-customer";
  h2.textContent = active.customerName;
  const sub = document.createElement("div");
  sub.className = "thread-sub";
  const carInfo = `${active.ticket.vehicle.model || "Car pending"}${
    active.ticket.vehicle.reg_number ? ` · ${active.ticket.vehicle.reg_number}` : ""
  }`;
  sub.textContent = active.isLive
    ? `${carInfo} · ${formatIsoShort(active.thread.now)} · Live POST /process (HTTP ${active.httpStatus} · ${active.elapsedMs} ms)`
    : `${carInfo} · ${formatIsoShort(active.thread.now)} · Sample case`;
  titleWrap.append(h2, sub);

  const phoneChip = document.createElement("span");
  phoneChip.className = "badge badge--not-needed";
  phoneChip.textContent = active.thread.messages[0]?.phone || "Phone on file";
  metaRow.append(titleWrap, phoneChip);
  els.threadHeader.appendChild(metaRow);

  const activeEv = state.activeField ? resolveFieldEvidence(active, state.activeField) : null;
  if (state.activeField) {
    const label = PLAIN_FIELD_LABELS[state.activeField] || state.activeField;
    const banner = document.createElement("div");
    banner.className = `evidence-banner ${activeEv ? "" : "evidence-banner--unavailable"}`;
    const msg = document.createElement("span");
    msg.textContent = activeEv
      ? `Showing why “${label}” was picked (${activeEv.messageId}): ${activeEv.note}`
      : active.isLive
      ? `No verbatim span in chat for “${label}” — derived from ${active.ticket.customer_id ? "customer profile or " : ""}ticket classification.`
      : `No exact quote in the chat for “${label}” — matched from customer profile.`;

    const bannerActions = document.createElement("div");
    bannerActions.className = "evidence-banner-actions";

    const nextStepJumpBtn = document.createElement("button");
    nextStepJumpBtn.type = "button";
    nextStepJumpBtn.className = "clear-btn mobile-only-btn";
    nextStepJumpBtn.textContent = "Next Step & Handover →";
    nextStepJumpBtn.addEventListener("click", () => {
      setMobilePanel("actions");
      announce("Switched to What To Do Next and handover panel.");
    });

    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "clear-btn";
    clearBtn.textContent = "Clear highlight";
    clearBtn.addEventListener("click", () => {
      state.activeField = null;
      renderThread();
      renderActions();
    });
    bannerActions.append(nextStepJumpBtn, clearBtn);
    banner.append(msg, bannerActions);
    els.threadHeader.appendChild(banner);
  }

  active.thread.messages.forEach((m) => {
    const li = document.createElement("li");
    const isTarget = Boolean(activeEv && activeEv.messageId === m.id);
    li.id = `msg-${m.id}`;
    li.className = `msg-card ${m.sender === "dealer" ? "msg-card--dealer" : "msg-card--customer"} ${
      isTarget ? "msg-card--active" : ""
    }`;

    const head = document.createElement("div");
    head.className = "msg-card-header";
    const who = document.createElement("strong");
    const senderName = m.sender === "customer" ? active.customerName : "Dealership Desk";
    const via = CHANNEL_LABELS[m.channel] || m.channel;
    const typeNote = MSG_TYPE_LABELS[m.type] ? ` · ${MSG_TYPE_LABELS[m.type]}` : "";
    who.textContent = `${senderName} · ${via}${typeNote}`;
    const ts = document.createElement("span");
    ts.textContent = `${m.id} · ${formatIsoShort(m.ts)}`;
    head.append(who, ts);

    const p = document.createElement("p");
    p.className = "msg-text";
    renderHighlightedText(p, m.text, isTarget ? activeEv.quote : "");

    li.append(head, p);
    els.messageList.appendChild(li);
  });
}

function formatPlainFieldValue(ticket, key) {
  if (key === "booking") return formatBookingPlain(ticket);
  if (key === "requested_slot") return formatSlotPlain(ticket.requested_slot);
  if (key === "vehicle") {
    return `${ticket.vehicle.model || "Not found"}${
      ticket.vehicle.reg_number ? ` · ${ticket.vehicle.reg_number}` : ""
    }`;
  }
  if (key === "intent") {
    const intentTxt = INTENT_LABELS[ticket.intent] || ticket.intent;
    const issueTxt = ISSUE_LABELS[ticket.issue_category] || "";
    return issueTxt ? `${intentTxt} — ${issueTxt}` : intentTxt;
  }
  if (key === "urgency") {
    const u = URGENCY_LABELS[ticket.urgency] || ticket.urgency;
    const m = MOOD_LABELS[ticket.mood] || ticket.mood;
    return `${u} · Customer seems ${m.toLowerCase()}`;
  }
  if (key === "escalation") {
    return ticket.escalation.escalate
      ? `Yes — ${ESCALATION_LABELS[ticket.escalation.reason] || ticket.escalation.reason}`
      : "Not needed";
  }
  if (key === "sales_lead") {
    return ticket.sales_lead.is_lead
      ? `Yes — ${SALES_LABELS[ticket.sales_lead.interest] || ticket.sales_lead.interest}`
      : "None";
  }
  if (key === "injection_detected") {
    return ticket.injection_detected
      ? "Suspicious promo instruction ignored — no changes made"
      : "Normal customer message";
  }
  return "";
}

function renderActions() {
  const filtered = getFilteredCases();
  const active = filtered.find((c) => c.id === state.selectedId) || null;
  els.actionsScroll.textContent = "";

  if (!active) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    const strong = document.createElement("strong");
    strong.textContent = "No customer selected";
    const p = document.createElement("p");
    p.className = "queue-meta";
    p.textContent = "Pick a customer from the left list to see their next step.";
    empty.append(strong, p);
    els.actionsScroll.appendChild(empty);
    return;
  }

  const t = active.ticket;
  const guide = buildNextStepGuidance(active);

  const nextCard = document.createElement("section");
  nextCard.className = `next-step-card next-step-card--${guide.tone}`;
  nextCard.setAttribute("aria-label", "Recommended next step");

  const eyebrow = document.createElement("div");
  eyebrow.className = "next-step-eyebrow";
  eyebrow.textContent = "RECOMMENDED NEXT STEP";

  const heading = document.createElement("h3");
  heading.className = "next-step-heading";
  heading.textContent = guide.heading;

  const body = document.createElement("p");
  body.className = "next-step-body";
  body.textContent = guide.body;

  const jumpBtn = document.createElement("button");
  jumpBtn.type = "button";
  jumpBtn.className = "clear-btn";
  jumpBtn.textContent = guide.primaryLabel;
  jumpBtn.addEventListener("click", () => inspectField(guide.primaryField));

  nextCard.append(eyebrow, heading, body, jumpBtn);
  els.actionsScroll.appendChild(nextCard);

  if (active.isLive) {
    const tel = document.createElement("section");
    tel.className = "live-telemetry-card";
    tel.setAttribute("aria-label", "Live POST /process execution telemetry");
    const telHead = document.createElement("div");
    telHead.className = "live-telemetry-head";
    const telTitle = document.createElement("strong");
    telTitle.textContent = `Live Request · HTTP ${active.httpStatus} OK`;
    const telTime = document.createElement("span");
    telTime.className = "mono";
    telTime.textContent = `${active.elapsedMs.toLocaleString("en-IN")} ms (${(active.elapsedMs / 1000).toFixed(2)} s)`;
    telHead.append(telTitle, telTime);

    const totalTok = t.usage.prompt_tokens + t.usage.completion_tokens;
    const telMeta = document.createElement("p");
    telMeta.className = "live-telemetry-meta";
    telMeta.textContent = `LLM calls: ${t.usage.llm_calls} · Tokens: ${totalTok.toLocaleString("en-IN")} (${t.usage.prompt_tokens} in + ${t.usage.completion_tokens} out) · Ticket: ${t.booking.ticket_id || "none"} · Slot: ${t.booking.slot_id || "none"}`;

    tel.append(telHead, telMeta);
    if (active.providerLabel) {
      const provLine = document.createElement("p");
      provLine.className = "live-telemetry-provider mono";
      provLine.textContent = `Backend: ${active.providerLabel}`;
      tel.appendChild(provLine);
    }
    els.actionsScroll.appendChild(tel);
  }

  const reviewBox = document.createElement("div");
  reviewBox.className = "review-box";

  const needsHuman = getEffectiveNeedsHuman(active);
  const revBtn = document.createElement("button");
  revBtn.type = "button";
  revBtn.className = "review-btn";
  revBtn.setAttribute("aria-pressed", String(needsHuman));
  revBtn.textContent = needsHuman
    ? "Flagged for Follow-up — Click to Clear"
    : "Flag for Follow-up / Manager";
  revBtn.addEventListener("click", toggleHumanReview);

  const noteLabel = document.createElement("label");
  noteLabel.className = "search-label";
  noteLabel.setAttribute("for", "advisor-note");
  noteLabel.textContent = "Handover note for your team";

  const noteArea = document.createElement("textarea");
  noteArea.id = "advisor-note";
  noteArea.className = "note-input";
  noteArea.placeholder = "e.g. Called customer, confirmed afternoon drop-off...";
  noteArea.value = getAdvisorNote(active);

  const statusTag = document.createElement("div");
  statusTag.className = "demo-state-tag";
  statusTag.textContent = active.isLive
    ? "Live API ticket — local notes stay in this browser."
    : hasLocalReviewChange(active)
    ? "Saved in this browser (sample demo)."
    : "Sample demo — changes stay in this browser.";

  noteArea.addEventListener("input", () => {
    state.demoOverrides[active.id] = {
      ...(state.demoOverrides[active.id] || {}),
      note: noteArea.value,
      updated_at: new Date().toISOString(),
    };
    saveOverrides();
    statusTag.textContent = hasLocalReviewChange(active)
      ? "Saved in this browser (sample demo)."
      : "Sample demo — changes stay in this browser.";
  });

  reviewBox.append(revBtn, noteLabel, noteArea, statusTag);
  els.actionsScroll.appendChild(reviewBox);

  const fieldCards = document.createElement("div");
  fieldCards.className = "field-cards";

  EVIDENCE_FIELDS.forEach(({ key }) => {
    // Keep normal messages uncluttered; show safety check only when a suspicious instruction occurred.
    if (key === "injection_detected" && !t.injection_detected) return;

    const label = PLAIN_FIELD_LABELS[key] || key;
    const card = document.createElement("div");
    card.className = "field-card";

    const top = document.createElement("div");
    top.className = "field-card-top";

    const lbl = document.createElement("span");
    lbl.className = "field-label";
    lbl.textContent = label;

    const ev = resolveFieldEvidence(active, key);
    const evBtn = document.createElement("button");
    evBtn.type = "button";
    evBtn.className = `evidence-chip ${ev ? "" : "evidence-chip--none"}`;
    evBtn.setAttribute("aria-pressed", String(state.activeField === key));
    evBtn.textContent = ev ? `See in chat (${ev.messageId})` : "No quote in chat";
    evBtn.addEventListener("click", () => inspectField(key));
    top.append(lbl, evBtn);

    const val = document.createElement("div");
    val.className = "field-val";
    val.textContent = formatPlainFieldValue(t, key);
    card.append(top, val);

    if (ev) {
      const q = document.createElement("p");
      q.className = "evidence-quote-preview";
      q.textContent = `“${ev.quote}”`;
      card.appendChild(q);
    } else if (active.isLive && key === "sales_lead" && t.sales_lead.is_lead && t.sales_lead.evidence?.length) {
      t.sales_lead.evidence.forEach((quoteText) => {
        const q = document.createElement("p");
        q.className = "evidence-quote-preview";
        q.textContent = `“${quoteText}”`;
        card.appendChild(q);
      });
    }

    fieldCards.appendChild(card);
  });

  els.actionsScroll.appendChild(fieldCards);

  const details = document.createElement("details");
  details.className = "schema-details";
  if (active.isLive) details.open = true;
  const summary = document.createElement("summary");
  summary.textContent = "Technical details (booking ID, AI usage & ticket JSON)";
  const techMeta = document.createElement("p");
  techMeta.className = "queue-meta";
  techMeta.style.marginBlock = "0.5rem 0.25rem";
  techMeta.textContent = `Ticket ${t.booking.ticket_id || "none"} · Slot ${t.booking.slot_id || "none"} · ${t.usage.llm_calls} AI call · ${t.usage.prompt_tokens + t.usage.completion_tokens} tokens`;
  const pre = document.createElement("pre");
  pre.textContent = JSON.stringify({ ...t, needs_human: needsHuman }, null, 2);
  details.append(summary, techMeta, pre);
  els.actionsScroll.appendChild(details);
}

function renderAll() {
  renderFilters();
  renderQueue();
  renderThread();
  renderActions();
}

function applyUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const requestedCase = params.get("case");
  const requestedField = params.get("field");
  if (requestedCase && getAllCases().some((c) => c.id === requestedCase)) {
    state.selectedId = requestedCase;
  }
  if (requestedField && EVIDENCE_FIELDS.some((f) => f.key === requestedField)) {
    state.activeField = requestedField;
    if (window.matchMedia("(max-width: 960px)").matches) {
      setMobilePanel("thread");
    }
  }
}

function updateApiBadges() {
  if (!state.apiInfo.checked) return;
  if (state.apiInfo.available) {
    const modelSummary = state.apiInfo.model
      ? `${state.apiInfo.provider} / ${state.apiInfo.model}`
      : state.apiInfo.provider || "ready";
    if (els.apiStatusPill) {
      els.apiStatusPill.textContent = `LOCAL API READY · ${modelSummary}`;
      els.apiStatusPill.classList.add("demo-banner-pill--live");
      els.apiStatusPill.title = "Same-origin POST /process endpoint is active";
    }
    if (els.workbenchApiStatus) {
      els.workbenchApiStatus.dataset.mode = "live";
      els.workbenchApiStatus.textContent = `Connected to same-origin POST /process (${modelSummary}).`;
    }
  } else {
    if (els.apiStatusPill) {
      els.apiStatusPill.textContent = "SAMPLE DEMO · SAVED IN BROWSER";
      els.apiStatusPill.classList.remove("demo-banner-pill--live");
    }
    if (els.workbenchApiStatus) {
      els.workbenchApiStatus.dataset.mode = "static";
      els.workbenchApiStatus.textContent =
        "Static GitHub Pages demo — same-origin POST /process requires running the local Docker / Podman container (http://localhost:8000/app/). Schema check works offline.";
    }
  }
}

function setWorkbenchState(kind, message) {
  if (!els.workbenchState) return;
  els.workbenchState.dataset.state = kind;
  els.workbenchState.textContent = message;
  if (els.workbenchJson) {
    if (kind === "error") {
      els.workbenchJson.setAttribute("aria-invalid", "true");
    } else {
      els.workbenchJson.removeAttribute("aria-invalid");
    }
  }
}

function loadTemplateIntoWorkbench(caseId) {
  const src = DEMO_CASES.find((c) => c.id === caseId) || DEMO_CASES[0];
  const clone = structuredClone(src.thread);
  clone.thread_id = `WB-${src.id.replace("DEMO-", "")}`;
  els.workbenchJson.value = JSON.stringify(clone, null, 2);
  els.workbenchJson.setSelectionRange?.(0, 0);
  els.workbenchJson.scrollTop = 0;
  setWorkbenchState("idle", `Loaded ${src.id} template as ${clone.thread_id}. Edit freely or submit to POST /process.`);
}

function openWorkbench() {
  if (!els.workbenchDialog) return;
  if (!state.workbenchInitialized) {
    loadTemplateIntoWorkbench("DEMO-101");
    state.workbenchInitialized = true;
  }
  updateApiBadges();
  els.workbenchDialog.showModal();
  els.workbenchJson.setSelectionRange?.(0, 0);
  els.workbenchJson.scrollTop = 0;
}

function stopWorkbenchTicker() {
  if (state.workbenchTickerId !== null) {
    window.clearInterval(state.workbenchTickerId);
    state.workbenchTickerId = null;
  }
}

els.openWorkbenchBtn?.addEventListener("click", openWorkbench);

els.closeWorkbenchBtn?.addEventListener("click", () => {
  els.workbenchDialog?.close();
});

els.templateBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    loadTemplateIntoWorkbench(btn.dataset.template);
    els.workbenchJson?.focus();
  });
});

els.workbenchFileInput?.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const text = await file.text();
  els.workbenchJson.value = text;
  const check = validateThreadPayload(text);
  if (check.ok) {
    setWorkbenchState("idle", `Loaded ${file.name} (${check.thread.thread_id}, ${check.thread.messages.length} message(s)).`);
  } else {
    setWorkbenchState("error", `${file.name}: ${check.error}`);
  }
  e.target.value = "";
});

els.workbenchJson?.addEventListener("input", () => {
  if (els.workbenchState?.dataset.state === "error") {
    els.workbenchJson.removeAttribute("aria-invalid");
  }
});

els.validateThreadBtn?.addEventListener("click", () => {
  const check = validateThreadPayload(els.workbenchJson.value);
  if (check.ok) {
    setWorkbenchState(
      "valid",
      `Valid thread.schema.json payload: ${check.thread.thread_id} (${check.thread.messages.length} message(s)).`
    );
  } else {
    setWorkbenchState("error", check.error);
    els.workbenchJson.focus();
  }
});

els.workbenchForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (state.workbenchInFlight) return;

  const check = validateThreadPayload(els.workbenchJson.value);
  if (!check.ok) {
    setWorkbenchState("error", check.error);
    els.workbenchJson.focus();
    return;
  }

  if (!state.apiInfo.available) {
    const probed = await probeLocalApi();
    state.apiInfo = { checked: true, ...probed };
    updateApiBadges();
    if (!probed.available) {
      setWorkbenchState(
        "error",
        "No local POST /process backend detected at this static URL. Start the container with docker compose up and open http://localhost:8000/app/."
      );
      return;
    }
  }

  state.workbenchInFlight = true;
  els.submitThreadBtn.disabled = true;
  els.submitThreadBtn.textContent = "Processing...";
  const tStart = performance.now();
  setWorkbenchState("loading", `Sending POST /process for ${check.thread.thread_id}... Elapsed: 0.0s`);
  stopWorkbenchTicker();
  state.workbenchTickerId = window.setInterval(() => {
    const sec = ((performance.now() - tStart) / 1000).toFixed(1);
    setWorkbenchState("loading", `Sending POST /process for ${check.thread.thread_id}... Elapsed: ${sec}s`);
  }, 100);

  const result = await submitLiveThread(check.thread);
  stopWorkbenchTicker();
  state.workbenchInFlight = false;
  els.submitThreadBtn.disabled = false;
  els.submitThreadBtn.textContent = "Process Thread (POST /process)";

  if (!result.ok) {
    setWorkbenchState(
      "error",
      `Request failed (HTTP ${result.httpStatus || "network"}) in ${result.elapsedMs} ms: ${result.error}`
    );
    return;
  }

  const providerLabel = state.apiInfo.model
    ? `${state.apiInfo.provider} (${state.apiInfo.model})`
    : state.apiInfo.provider || "";
  const liveCase = buildLiveCase(check.thread, result.ticket, {
    elapsedMs: result.elapsedMs,
    httpStatus: result.httpStatus,
    providerLabel,
  });
  state.liveCases = [liveCase, ...state.liveCases.filter((c) => c.id !== liveCase.id)];
  state.filter = "all";
  state.search = "";
  els.queueSearch.value = "";

  const totalTok = result.ticket.usage.prompt_tokens + result.ticket.usage.completion_tokens;
  setWorkbenchState(
    "success",
    `HTTP 200 OK in ${result.elapsedMs} ms · Ticket ${result.ticket.booking.ticket_id || "none"} · ${result.ticket.usage.llm_calls} call(s), ${totalTok} tokens.`
  );
  els.workbenchDialog?.close();
  const nextMobilePanel = window.matchMedia("(max-width: 960px)").matches ? "actions" : null;
  selectCase(liveCase.id, null, nextMobilePanel);
  announce(`Processed ${liveCase.id} in ${result.elapsedMs} ms.`);
});

els.queueSearch.addEventListener("input", () => {
  state.search = els.queueSearch.value;
  const filtered = getFilteredCases();
  if (filtered.length && !filtered.some((c) => c.id === state.selectedId)) {
    state.selectedId = filtered[0].id;
    state.activeField = null;
  }
  renderAll();
});

els.clearFiltersBtn.addEventListener("click", () => {
  state.search = "";
  state.filter = "all";
  els.queueSearch.value = "";
  state.selectedId = DEMO_CASES[0].id;
  state.activeField = null;
  renderAll();
  els.queueSearch.focus();
});

els.resetDemoBtn.addEventListener("click", () => {
  state.demoOverrides = {};
  saveOverrides();
  state.activeField = null;
  renderAll();
  announce("Reset sample cases to default state.");
});

els.mobileTabs.forEach((tab) => {
  tab.addEventListener("click", () => setMobilePanel(tab.dataset.mobilePanel));
});

document.addEventListener("keydown", (e) => {
  if (els.workbenchDialog?.open) return;

  const tag = document.activeElement?.tagName;
  const inInput = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

  if (e.key === "Escape" && state.activeField) {
    e.preventDefault();
    state.activeField = null;
    renderThread();
    renderActions();
    announce("Cleared highlight.");
    return;
  }

  if (inInput) return;

  if (e.key === "/") {
    e.preventDefault();
    if (window.matchMedia("(max-width: 960px)").matches) setMobilePanel("queue");
    window.requestAnimationFrame(() => els.queueSearch.focus());
    return;
  }

  if (e.key === "r" || e.key === "R") {
    e.preventDefault();
    toggleHumanReview();
    return;
  }

  if (e.key === "ArrowDown" || e.key === "j" || e.key === "ArrowUp" || e.key === "k") {
    const filtered = getFilteredCases();
    if (!filtered.length) return;
    e.preventDefault();
    const curIdx = filtered.findIndex((c) => c.id === state.selectedId);
    const delta = e.key === "ArrowDown" || e.key === "j" ? 1 : -1;
    const nextIdx = (curIdx + delta + filtered.length) % filtered.length;
    const nextCase = filtered[nextIdx];
    selectCase(nextCase.id, null, null);
    const nextBtn = els.queueList.querySelector(`[data-case-id="${nextCase.id}"]`);
    nextBtn?.focus();
  }
});

applyUrlParams();
renderAll();
probeLocalApi().then((info) => {
  state.apiInfo = { checked: true, ...info };
  updateApiBadges();
});
if (state.activeField) {
  const initialCase = getAllCases().find((c) => c.id === state.selectedId);
  const ev = resolveFieldEvidence(initialCase, state.activeField);
  if (ev) scrollMessageIntoView(ev.messageId);
}
