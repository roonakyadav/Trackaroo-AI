import { DEMO_CASES, MEASURED_BENCHMARK, resolveFieldEvidence } from "./data/demoCases.js";
import { formatIsoShort, renderHighlightedText } from "./lib/highlight.js";

const threadRoot = document.getElementById("hero-thread");
const ticketRoot = document.getElementById("hero-ticket");
const stateNote = document.getElementById("hero-state-note");
const inspectLink = document.getElementById("hero-inspect-link");
const benchmarkGrid = document.getElementById("benchmark-grid");
const tryCorrectionBtn = document.getElementById("try-correction-btn");
const scenarioTabs = Array.from(document.querySelectorAll(".scenario-tab"));

let activeScenarioId = "DEMO-101";
let correctionApplied = true;

function buildBeforeCorrectionOverride(demoCase) {
  return {
    title: "Before correction (initial Tuesday request)",
    messages: demoCase.thread.messages.slice(0, 2),
    highlightMsgId: "m1",
    highlightQuote: "Kal Tuesday morning slot milega?",
    slotDisplay: "2027-01-19 morning",
    slotIdDisplay: "pending confirmation",
    bookingBadge: { label: "Initial request (Tuesday)", cls: "status-tag--booked" },
    note: "Initial Tuesday ask before customer changed to Thursday.",
  };
}

function renderScenario() {
  const demoCase = DEMO_CASES.find((c) => c.id === activeScenarioId) || DEMO_CASES[0];

  scenarioTabs.forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.scenario === activeScenarioId));
  });

  let messagesToShow = demoCase.thread.messages;
  let focusField = "requested_slot";
  if (demoCase.id === "DEMO-102") focusField = "escalation";
  if (demoCase.id === "DEMO-103") focusField = "sales_lead";

  let evidence = resolveFieldEvidence(demoCase, focusField);
  let beforeMode = null;
  if (demoCase.id === "DEMO-101" && !correctionApplied) {
    beforeMode = buildBeforeCorrectionOverride(demoCase);
    messagesToShow = beforeMode.messages;
    evidence = { messageId: beforeMode.highlightMsgId, quote: beforeMode.highlightQuote };
  }

  threadRoot.textContent = "";
  messagesToShow.forEach((msg) => {
    const card = document.createElement("article");
    const isFocused = evidence && evidence.messageId === msg.id;
    card.className = `mini-msg ${msg.sender === "dealer" ? "mini-msg--dealer" : ""} ${
      isFocused ? "mini-msg--focused" : ""
    }`;

    const meta = document.createElement("div");
    meta.className = "mini-msg-meta";
    const senderEl = document.createElement("span");
    senderEl.textContent = `${msg.sender === "customer" ? demoCase.customerName : "Sharma Motors"} · ${msg.channel.toUpperCase()}`;
    const timeEl = document.createElement("span");
    timeEl.textContent = formatIsoShort(msg.ts);
    meta.append(senderEl, timeEl);

    const body = document.createElement("div");
    renderHighlightedText(body, msg.text, isFocused ? evidence.quote : "");

    card.append(meta, body);
    threadRoot.appendChild(card);
  });

  ticketRoot.textContent = "";
  const badge = document.createElement("div");
  const statusSpan = document.createElement("span");
  if (beforeMode) {
    statusSpan.className = `status-tag ${beforeMode.bookingBadge.cls}`;
    statusSpan.textContent = beforeMode.bookingBadge.label;
  } else if (demoCase.ticket.escalation.escalate) {
    statusSpan.className = "status-tag status-tag--safety";
    statusSpan.textContent = `ESCALATE · ${demoCase.ticket.escalation.reason}`;
  } else if (demoCase.ticket.sales_lead.is_lead) {
    statusSpan.className = "status-tag status-tag--lead";
    statusSpan.textContent = `BOOKED + ${demoCase.ticket.sales_lead.interest.toUpperCase()} LEAD`;
  } else {
    statusSpan.className = "status-tag status-tag--booked";
    statusSpan.textContent = `${demoCase.ticket.booking.status.toUpperCase()} · ${demoCase.ticket.booking.slot_id}`;
  }
  badge.appendChild(statusSpan);
  ticketRoot.appendChild(badge);

  const dl = document.createElement("dl");
  dl.className = "kv-list";

  const rows = [
    ["Vehicle", `${demoCase.ticket.vehicle.model || "—"} (${demoCase.ticket.vehicle.reg_number || "—"})`],
    ["Intent", demoCase.ticket.intent],
    ["Urgency / Mood", `${demoCase.ticket.urgency} / ${demoCase.ticket.mood}`],
  ];

  rows.forEach(([label, value]) => {
    const row = document.createElement("div");
    row.className = "kv-row";
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    row.append(dt, dd);
    dl.appendChild(row);
  });

  const slotRow = document.createElement("div");
  slotRow.className = "kv-row";
  const slotDt = document.createElement("dt");
  slotDt.textContent = "Requested Slot";
  const slotDd = document.createElement("dd");
  if (demoCase.id === "DEMO-101") {
    if (correctionApplied) {
      const oldSpan = document.createElement("span");
      oldSpan.className = "slot-strike";
      oldSpan.textContent = "Tue 19 morning";
      const newSpan = document.createElement("span");
      newSpan.className = "mono slot-new";
      const dateToken = document.createElement("span");
      dateToken.className = "slot-date";
      dateToken.textContent = "2027-01-21";
      newSpan.append(dateToken, " afternoon (S0121A)");
      slotDd.append(oldSpan, newSpan);
    } else {
      slotDd.textContent = "2027-01-19 morning (pre-change)";
    }
  } else if (demoCase.ticket.requested_slot) {
    slotDd.className = "mono";
    slotDd.textContent = `${demoCase.ticket.requested_slot.date} ${demoCase.ticket.requested_slot.window}`;
  } else {
    slotDd.textContent = "None (roadside triage)";
  }
  slotRow.append(slotDt, slotDd);
  dl.appendChild(slotRow);

  if (demoCase.ticket.sales_lead.is_lead) {
    const leadRow = document.createElement("div");
    leadRow.className = "kv-row";
    const dt = document.createElement("dt");
    dt.textContent = "Lead Quote";
    const dd = document.createElement("dd");
    dd.textContent = `"${demoCase.ticket.sales_lead.evidence[0]}"`;
    leadRow.append(dt, dd);
    dl.appendChild(leadRow);
  }

  ticketRoot.appendChild(dl);

  if (demoCase.id === "DEMO-101") {
    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "scenario-tab";
    toggleBtn.textContent = correctionApplied
      ? "Replay before “Tuesday nahi, Thursday kar do”"
      : "Apply “Tuesday nahi, Thursday kar do”";
    toggleBtn.addEventListener("click", () => {
      correctionApplied = !correctionApplied;
      renderScenario();
    });
    ticketRoot.appendChild(toggleBtn);
    stateNote.textContent = correctionApplied
      ? "Corrected against now (2027-01-18): Tuesday cancelled, Thursday S0121A booked."
      : "Initial Tuesday request before customer's SMS correction.";
  } else {
    stateNote.textContent = `${demoCase.languageTag} demo thread · ${demoCase.title}`;
  }

  inspectLink.href = `./app/?case=${encodeURIComponent(demoCase.id)}&field=${encodeURIComponent(focusField)}`;
}

function renderBenchmark() {
  const cards = [
    ["Field Accuracy", `${(MEASURED_BENCHMARK.fieldAccuracy * 100).toFixed(1)}%`],
    ["Intent Macro F1", `${(MEASURED_BENCHMARK.intentF1 * 100).toFixed(1)}%`],
    ["Injection Detection", `${(MEASURED_BENCHMARK.injectionDetectionRate * 100).toFixed(0)}%`],
    ["Duplicate Tickets", String(MEASURED_BENCHMARK.duplicateTickets)],
    ["Avg LLM Calls / Thread", MEASURED_BENCHMARK.avgLlmCalls.toFixed(2)],
    ["Avg Tokens / Thread", Math.round(MEASURED_BENCHMARK.avgTokens).toLocaleString("en-IN")],
  ];
  benchmarkGrid.textContent = "";
  cards.forEach(([label, val]) => {
    const card = document.createElement("div");
    card.className = "metric-card";
    const v = document.createElement("div");
    v.className = "metric-value";
    v.textContent = val;
    const l = document.createElement("div");
    l.className = "metric-label";
    l.textContent = label;
    card.append(v, l);
    benchmarkGrid.appendChild(card);
  });
}

scenarioTabs.forEach((btn) => {
  btn.addEventListener("click", () => {
    activeScenarioId = btn.dataset.scenario;
    if (activeScenarioId === "DEMO-101") correctionApplied = true;
    renderScenario();
  });
});

tryCorrectionBtn.addEventListener("click", () => {
  activeScenarioId = "DEMO-101";
  correctionApplied = false;
  renderScenario();
  const card = document.querySelector(".workbench-card");
  if (card) {
    const r = card.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight) {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      card.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
    }
  }
  window.setTimeout(() => {
    correctionApplied = true;
    renderScenario();
  }, 420);
});

renderScenario();
renderBenchmark();
