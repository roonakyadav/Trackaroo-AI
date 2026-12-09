/**
 * Safely renders `text` into `element` using text nodes and wraps the first
 * case-insensitive occurrence of `quote` in a `<mark class="evidence-mark">`.
 */
export function renderHighlightedText(element, text, quote) {
  element.textContent = "";
  if (!quote) {
    element.textContent = text;
    return false;
  }
  const lowerText = text.toLowerCase();
  const lowerQuote = quote.toLowerCase();
  const idx = lowerText.indexOf(lowerQuote);
  if (idx === -1) {
    element.textContent = text;
    return false;
  }

  if (idx > 0) {
    element.appendChild(document.createTextNode(text.slice(0, idx)));
  }
  const mark = document.createElement("mark");
  mark.className = "evidence-mark";
  mark.textContent = text.slice(idx, idx + quote.length);
  element.appendChild(mark);

  if (idx + quote.length < text.length) {
    element.appendChild(document.createTextNode(text.slice(idx + quote.length)));
  }
  return true;
}

export function formatIsoShort(isoStr) {
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return isoStr;
  return dt.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
}
