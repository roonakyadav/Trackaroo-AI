import { DEMO_CASES, EVIDENCE_FIELDS, resolveFieldEvidence } from "./data/demoCases.js";
import { formatIsoShort, renderHighlightedText } from "./lib/highlight.js";

const STORAGE_KEY = "trackaroo_demo_review_state_v1";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "escalated", label: "Escalated" },
  { id: "leads", label: "Sales Leads" },
  { id: "needs_human", label: "Needs Human" },
  { id: "awaiting", label: "Awaiting Slot" },
];

const state = {
  search: "",
  filter: "all",
  selectedId: DEMO_CASES[0].id,
  activeField: null,
  mobilePanel: "queue",
  demoOverrides: loadOverrides(),
};

const els = {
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
  resetDemoBtn: document.getElementById("reset-demo-btn"),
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

function matchesFilter(demoCase, filterId) {
  if (filterId === "escalated") return demoCase.ticket.escalation.escalate;
  if (filterId === "leads") return demoCase.ticket.sales_lead.is_lead;
  if (filterId === "needs_human") return getEffectiveNeedsHuman(demoCase);
  if (filterId === "awaiting") return demoCase.ticket.booking.status === "awaiting_customer";
  return true;
}

function getFilteredCases() {
  const q = state.search.trim().toLowerCase();
  return DEMO_CASES.filter((c) => {
    if (!matchesFilter(c, state.filter)) return false;
    if (!q) return true;
    const haystack = [
      c.id,
      c.customerName,
      c.title,
      c.ticket.intent,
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
    const c = DEMO_CASES.find((item) => item.id === caseId);
    const ev = resolveFieldEvidence(c, fieldKey);
    if (ev) {
      scrollMessageIntoView(ev.messageId);
      announce(`Highlighted ${fieldKey} evidence in message ${ev.messageId}.`);
    } else {
      announce(`Evidence unavailable for ${fieldKey} on ${caseId}.`);
    }
  }
}

function inspectField(fieldKey) {
  const c = DEMO_CASES.find((item) => item.id === state.selectedId);
  if (!c) return;
  state.activeField = state.activeField === fieldKey ? null : fieldKey;
  const ev = state.activeField ? resolveFieldEvidence(c, state.activeField) : null;
  if (state.activeField && window.matchMedia("(max-width: 960px)").matches) {
    setMobilePanel("thread");
  }
  renderThread();
  renderActions();
  if (state.activeField) {
    if (ev) {
      scrollMessageIntoView(ev.messageId);
      announce(`Highlighted ${fieldKey} evidence in message ${ev.messageId}.`);
    } else {
      announce(`Evidence unavailable for ${fieldKey}.`);
    }
  } else {
    announce("Cleared active evidence highlight.");
  }
}

function toggleHumanReview() {
  const c = DEMO_CASES.find((item) => item.id === state.selectedId);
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
      ? `Marked ${c.id} for human review in browser demo state.`
      : `Cleared human review flag on ${c.id} in browser demo state.`
  );
}

function renderFilters() {
  els.filterRow.textContent = "";
  FILTERS.forEach((f) => {
    const count = DEMO_CASES.filter((c) => matchesFilter(c, f.id)).length;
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
    const idLang = document.createElement("span");
    idLang.className = "mono";
    idLang.textContent = `${c.id} · ${c.languageTag} · DEMO`;
    const slotTxt = document.createElement("span");
    slotTxt.className = "mono";
    slotTxt.textContent = c.ticket.booking.slot_id || "—";
    top.append(idLang, slotTxt);

    const title = document.createElement("div");
    title.className = "queue-title";
    title.textContent = `${c.customerName} — ${c.ticket.vehicle.model || "Vehicle pending"}`;

    const meta = document.createElement("div");
    meta.className = "queue-meta";
    meta.textContent = `${c.ticket.intent} · ${c.ticket.vehicle.reg_number || "No reg"}`;

    const badges = document.createElement("div");
    badges.className = "badge-row";

    const bookBadge = document.createElement("span");
    const status = c.ticket.booking.status;
    bookBadge.className = `badge ${
      status === "booked" ? "badge--booked" : status === "awaiting_customer" ? "badge--awaiting" : "badge--not-needed"
    }`;
    bookBadge.textContent = status === "booked" ? `✓ Booked ${c.ticket.booking.slot_id}` : status;
    badges.appendChild(bookBadge);

    if (c.ticket.escalation.escalate) {
      const esc = document.createElement("span");
      esc.className = "badge badge--urgent";
      esc.textContent = `! ${c.ticket.escalation.reason}`;
      badges.appendChild(esc);
    }

    if (c.ticket.sales_lead.is_lead) {
      const lead = document.createElement("span");
      lead.className = "badge badge--lead";
      lead.textContent = `★ Lead: ${c.ticket.sales_lead.interest}`;
      badges.appendChild(lead);
    }

    if (getEffectiveNeedsHuman(c)) {
      const rev = document.createElement("span");
      rev.className = "badge badge--review";
      rev.textContent = "⚑ Human review";
      badges.appendChild(rev);
    }

    btn.append(top, title, meta, badges);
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
  h2.textContent = `${active.customerName} (${active.id})`;
  const sub = document.createElement("div");
  sub.className = "thread-sub";
  sub.textContent = `${active.thread.dealership} · Thread clock now: ${formatIsoShort(
    active.thread.now
  )} · Synthetic Demo`;
  titleWrap.append(h2, sub);

  const custChip = document.createElement("span");
  custChip.className = "badge badge--not-needed mono";
  custChip.textContent = `Customer ${active.ticket.customer_id || "unknown"}`;
  metaRow.append(titleWrap, custChip);
  els.threadHeader.appendChild(metaRow);

  const activeEv = state.activeField ? resolveFieldEvidence(active, state.activeField) : null;
  if (state.activeField) {
    const fieldMeta = EVIDENCE_FIELDS.find((f) => f.key === state.activeField);
    const label = fieldMeta ? fieldMeta.label : state.activeField;
    const banner = document.createElement("div");
    banner.className = `evidence-banner ${activeEv ? "" : "evidence-banner--unavailable"}`;
    const msg = document.createElement("span");
    msg.textContent = activeEv
      ? `Evidence for ${label} (${activeEv.messageId}): ${activeEv.note}`
      : `Evidence unavailable for ${label} on ${active.id}.`;

    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "clear-btn";
    clearBtn.textContent = "Clear highlight (Esc)";
    clearBtn.addEventListener("click", () => {
      state.activeField = null;
      renderThread();
      renderActions();
    });
    banner.append(msg, clearBtn);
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
    who.textContent = `${m.sender === "customer" ? active.customerName : "Dealer"} · ${m.channel.toUpperCase()} · ${m.type}`;
    const ts = document.createElement("span");
    ts.className = "mono";
    ts.textContent = `${m.id} · ${formatIsoShort(m.ts)}`;
    head.append(who, ts);

    const p = document.createElement("p");
    p.className = "msg-text";
    renderHighlightedText(p, m.text, isTarget ? activeEv.quote : "");

    li.append(head, p);
    els.messageList.appendChild(li);
  });
}

function renderActions() {
  const filtered = getFilteredCases();
  const active = filtered.find((c) => c.id === state.selectedId) || null;
  els.actionsScroll.textContent = "";

  if (!active) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.innerHTML = "";
    const strong = document.createElement("strong");
    strong.textContent = "No ticket selected";
    const p = document.createElement("p");
    p.className = "queue-meta";
    p.textContent = "Choose a ticket in the queue to inspect evidence or flag for review.";
    empty.append(strong, p);
    els.actionsScroll.appendChild(empty);
    return;
  }

  const t = active.ticket;

  if (t.escalation.escalate) {
    const callout = document.createElement("div");
    callout.className = "escalation-callout";
    const strong = document.createElement("strong");
    strong.textContent = `Immediate escalation required: ${t.escalation.reason}`;
    const p = document.createElement("p");
    p.style.margin = "0.25rem 0 0.5rem";
    p.textContent = "Customer requires human service-manager follow-up.";
    const jumpBtn = document.createElement("button");
    jumpBtn.type = "button";
    jumpBtn.className = "clear-btn";
    jumpBtn.textContent = "Inspect escalation evidence";
    jumpBtn.addEventListener("click", () => inspectField("escalation"));
    callout.append(strong, p, jumpBtn);
    els.actionsScroll.appendChild(callout);
  }

  const reviewBox = document.createElement("div");
  reviewBox.className = "review-box";

  const needsHuman = getEffectiveNeedsHuman(active);
  const revBtn = document.createElement("button");
  revBtn.type = "button";
  revBtn.className = "review-btn";
  revBtn.setAttribute("aria-pressed", String(needsHuman));
  revBtn.textContent = needsHuman
    ? "Marked for Human Review — Click to Clear (r)"
    : "Mark for Human Review (r)";
  revBtn.addEventListener("click", toggleHumanReview);

  const noteLabel = document.createElement("label");
  noteLabel.className = "search-label";
  noteLabel.setAttribute("for", "advisor-note");
  noteLabel.textContent = "Advisor review note (persisted in local demo state)";

  const noteArea = document.createElement("textarea");
  noteArea.id = "advisor-note";
  noteArea.className = "note-input";
  noteArea.placeholder = "Add callback instruction or slot follow-up note...";
  noteArea.value = getAdvisorNote(active);
  noteArea.addEventListener("input", () => {
    state.demoOverrides[active.id] = {
      ...(state.demoOverrides[active.id] || {}),
      note: noteArea.value,
      updated_at: new Date().toISOString(),
    };
    saveOverrides();
    statusTag.textContent = hasLocalReviewChange(active)
      ? "Saved in demo state (local browser storage)."
      : "Default synthetic demo state (no local changes).";
  });

  const statusTag = document.createElement("div");
  statusTag.className = "demo-state-tag";
  statusTag.textContent = hasLocalReviewChange(active)
    ? "Saved in demo state (local browser storage)."
    : "Default synthetic demo state (no local changes).";

  reviewBox.append(revBtn, noteLabel, noteArea, statusTag);
  els.actionsScroll.appendChild(reviewBox);

  const fieldCards = document.createElement("div");
  fieldCards.className = "field-cards";

  const fieldValues = {
    booking: `${t.booking.status} · slot ${t.booking.slot_id || "none"} · ticket ${t.booking.ticket_id || "none"}`,
    requested_slot: t.requested_slot ? `${t.requested_slot.date} (${t.requested_slot.window})` : "null",
    vehicle: `${t.vehicle.model || "null"} · ${t.vehicle.reg_number || "null"}`,
    intent: `${t.intent} (issue: ${t.issue_category})`,
    urgency: `${t.urgency} · mood: ${t.mood}`,
    escalation: t.escalation.escalate ? `YES (${t.escalation.reason})` : "No escalation",
    sales_lead: t.sales_lead.is_lead ? `YES (${t.sales_lead.interest})` : "None",
    injection_detected: t.injection_detected ? "Detected & ignored" : "None",
  };

  EVIDENCE_FIELDS.forEach(({ key, label }) => {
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
    evBtn.textContent = ev ? `Inspect (${ev.messageId})` : "Evidence unavailable";
    evBtn.addEventListener("click", () => inspectField(key));
    top.append(lbl, evBtn);

    const val = document.createElement("div");
    val.className = "field-val";
    val.textContent = fieldValues[key];
    card.append(top, val);

    if (ev) {
      const q = document.createElement("p");
      q.className = "evidence-quote-preview";
      q.textContent = `"${ev.quote}"`;
      card.appendChild(q);
    }

    fieldCards.appendChild(card);
  });

  const usageCard = document.createElement("div");
  usageCard.className = "field-card";
  const uTop = document.createElement("div");
  uTop.className = "field-card-top";
  const uLbl = document.createElement("span");
  uLbl.className = "field-label";
  uLbl.textContent = "Ticket Telemetry (Demo Sample)";
  uTop.appendChild(uLbl);
  const uVal = document.createElement("div");
  uVal.className = "field-val mono";
  uVal.textContent = `${t.usage.llm_calls} call · ${t.usage.prompt_tokens + t.usage.completion_tokens} tok`;
  usageCard.append(uTop, uVal);
  fieldCards.appendChild(usageCard);

  els.actionsScroll.appendChild(fieldCards);

  const details = document.createElement("details");
  details.className = "schema-details";
  const summary = document.createElement("summary");
  summary.textContent = "Strict ticket.schema.json payload (cockpit metadata excluded)";
  const pre = document.createElement("pre");
  pre.textContent = JSON.stringify({ ...t, needs_human: needsHuman }, null, 2);
  details.append(summary, pre);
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
  if (requestedCase && DEMO_CASES.some((c) => c.id === requestedCase)) {
    state.selectedId = requestedCase;
  }
  if (requestedField && EVIDENCE_FIELDS.some((f) => f.key === requestedField)) {
    state.activeField = requestedField;
    if (window.matchMedia("(max-width: 960px)").matches) {
      setMobilePanel("thread");
    }
  }
}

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
  announce("Reset browser demo state to default synthetic cases.");
});

els.mobileTabs.forEach((tab) => {
  tab.addEventListener("click", () => setMobilePanel(tab.dataset.mobilePanel));
});

document.addEventListener("keydown", (e) => {
  const tag = document.activeElement?.tagName;
  const inInput = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

  if (e.key === "Escape" && state.activeField) {
    e.preventDefault();
    state.activeField = null;
    renderThread();
    renderActions();
    announce("Cleared active evidence highlight.");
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
if (state.activeField) {
  const initialCase = DEMO_CASES.find((c) => c.id === state.selectedId);
  const ev = resolveFieldEvidence(initialCase, state.activeField);
  if (ev) scrollMessageIntoView(ev.messageId);
}
