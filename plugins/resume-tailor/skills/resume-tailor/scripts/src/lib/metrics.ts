import { escapeRegExp, normalize } from "./text.ts";

const METRIC_RX =
  /(?<![\w.])~?\$?\d[\d,]*(?:\.\d+)?\s*(?:%|x\b|[kKmMbB]\b|\+)?(?:\s*(?:years?|yrs?|months?))?/g;
const YEAR_RX = /\b(19[6-9]\d|20[0-4]\d)\b/g;

function canon(s: string): string {
  return s.trim().toLowerCase().replace(/[,~$ ]/g, "").replace(/(years?|yrs?|months?)$/, "");
}

/** Numbers that carry meaning (percentages, multipliers, counts), and years separately. */
export function extractMetrics(text: string): { metrics: Set<string>; years: Set<string> } {
  const t = normalize(text);
  const years = new Set(t.match(YEAR_RX) ?? []);
  const metrics = new Set<string>();
  for (const m of t.matchAll(METRIC_RX)) {
    const c = canon(m[0]);
    const core = c.replace(/[^\d.]/g, "");
    if (!core || years.has(core)) continue;
    if (/^\d$/.test(core) && !/[%xkmb+]/.test(c)) continue; // single digits alone are noise
    metrics.add(c);
  }
  return { metrics, years };
}

/** True if the same number with the same unit appears in the sources.
 *  50k == 50K == 50,000; "60%" needs "60%" (or "60 percent"), not just "60". */
export function metricSupported(metric: string, sourceMetrics: Set<string>, sourceText: string): boolean {
  if (sourceMetrics.has(metric)) return true;
  const last = metric.slice(-1);
  const unit = "%xkmb+".includes(last) ? last : "";
  const core = metric.replace(/[^\d.]/g, "");
  if (!core) return true;
  const src = normalize(sourceText).replace(/,/g, "").toLowerCase();
  if (unit === "k" && new RegExp(`(?<![\\d.])${Math.round(parseFloat(core) * 1000)}(?!\\d)`).test(src)) return true;
  const unitRx: Record<string, string> = {
    "%": "\\s*(?:%|percent)", x: "\\s*(?:x|times)\\b", k: "\\s*k\\b", m: "\\s*m\\b", b: "\\s*b\\b",
    "+": "\\s*\\+", "": "(?![\\d.])",
  };
  return new RegExp(`(?<![\\d.])${escapeRegExp(core)}${unitRx[unit]}`).test(src);
}
