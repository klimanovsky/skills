/**
 * The guardrail gate. Each check is pass / warn / fail; any fail means "don't deliver yet".
 *   page_count, filename_title, ats_text, provenance (no fabrication), keyword_stuffing,
 *   keyword_coverage, pii, layout (fill, font size, short last lines), sections.
 * Also returns a keyword map: JD term -> where it is in the resume / whether sources support it.
 */
import { readDocx, type DocxInfo } from "./docx-read.ts";
import { MARKETS } from "./generated.ts";
import { findTerms, loadLexicon } from "./lexicon.ts";
import { extractMetrics, metricSupported } from "./metrics.ts";
import { pdfFacts, readPdfText } from "./pdf-read.ts";
import { normalize, resumeSections } from "./text.ts";
import type { Resume } from "./types.ts";

export type Status = "pass" | "warn" | "fail";
export interface Check { id: string; status: Status; detail: string; items?: Record<string, string[]> }
export interface KeywordRow { keyword: string; jd_mentions: number; resume_mentions: number; where: string[]; status: string }
export interface CheckReport { file: string; market: string; ok: boolean; checks: Check[]; keyword_map?: KeywordRow[] }

export interface CheckInput {
  pdf: { name: string; bytes: Uint8Array };
  docx?: { name: string; bytes: Uint8Array } | null;
  /** Text of each source (original resume first, then LinkedIn, answers.md ...). */
  sources: string[];
  jdText?: string;
  resumeJson?: Resume;
  keywords?: string[];
  market?: string;
  pages?: number;
  maxRepeat?: number;
}

const EMAIL_RX = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const PHONE_RX = /(?<!\d)(?:\+?\d{1,3}[\s-]?)?(?:\(?0?\d{1,3}\)?[\s-]?)\d{3}[\s-]?\d{3,4}(?!\d)/g;
const URL_RX = /(?:https?:\/\/|www\.)[^\s|,]+|(?:linkedin\.com|github\.com)\/[^\s|,]+/gi;
const TOKEN_RX = /\b(?:[A-Z][a-z]+[A-Z][A-Za-z0-9]*|[A-Z]{2,}[a-z]?[0-9]*|[A-Za-z]+[0-9][A-Za-z0-9]*)\b/g;
const COMMON = new Set(("I API APIs UI UX IT QA HR CEO CTO VP R&D B2B B2C SaaS PoC POC MVP KPI KPIs OKR OKRs SDK SDLC " +
  "BSc MSc PhD MBA USA UK EU IDF BA MA AI ID PDF TBD NA US").split(" "));
const PII_RX: Record<string, RegExp> = {
  id_number: /\b(?:ID|I\.D\.|T\.?Z\.?|teudat zehut|passport)\b[^\n]{0,15}\d{6,9}|\b[1-9]\d{8}\b/gi,
  date_of_birth: /\b(date of birth|d\.?o\.?b\.?|birth ?date|born (in|on)\s+\d)/gi,
  age: /\bage\s*:?\s*\d{2}\b|\b\d{2}\s*years old\b/gi,
  marital_status: /\b(marital status|married|divorced|widowed|\d children|father of|mother of)\b/gi,
  full_address: /\b\d{1,4}\s+[A-Z][\w']+\s+(st|street|rd|road|ave|avenue|blvd|boulevard|lane)\b|\b(rehov|rechov)\s+[A-Z]\w+\s+\d/gi,
  nationality: /\b(nationality|citizenship)\s*:/gi,
  gender: /\b(gender|sex)\s*:/gi,
};
const stem = (name: string) => name.replace(/^.*[\\/]/, "").replace(/\.(pdf|docx)$/i, "");
const all = (rx: RegExp, s: string) => [...s.matchAll(new RegExp(rx.source, rx.flags.includes("g") ? rx.flags : rx.flags + "g"))].map((m) => m[0]);

export async function checkResume(input: CheckInput): Promise<CheckReport> {
  const marketKey = input.market ?? "israel";
  const market = MARKETS[marketKey] ?? MARKETS.generic;
  const pageLimit = input.pages ?? market.page_limit;
  const maxRepeat = input.maxRepeat ?? 3;
  const checks: Check[] = [];
  const add = (id: string, status: Status, detail: string, items?: Record<string, string[]>) =>
    checks.push(items && Object.keys(items).length ? { id, status, detail, items } : { id, status, detail });

  const info = await readPdfText(input.pdf.bytes);
  const resumeText = normalize(info.lines.map((l) => l.text).join("\n"));
  const sourceText = normalize(input.sources.join("\n"));
  const lex = loadLexicon(undefined, input.keywords ?? []);
  const facts = await pdfFacts(input.pdf.bytes);
  const s = stem(input.pdf.name);

  // ---- page count, names and titles
  add("page_count", facts.pages <= pageLimit ? "pass" : "fail", `${facts.pages} page(s), limit ${pageLimit}`);
  const problems: string[] = [];
  if (facts.title !== s) problems.push(`PDF Title is ${JSON.stringify(facts.title)}, file name is ${JSON.stringify(s)}`);
  if (!facts.displayDocTitle) problems.push("PDF does not set DisplayDocTitle: viewers will show the file name, not the Title");
  if (!s.includes(" - ")) problems.push("file name is not in the form 'First Last - Job Title'");
  let dx: DocxInfo | null = null;
  if (input.docx) {
    dx = await readDocx(input.docx.bytes);
    if (dx.title !== s) problems.push(`DOCX Title is ${JSON.stringify(dx.title)}`);
    if (stem(input.docx.name) !== s) problems.push("DOCX and PDF file names differ");
  } else problems.push("no DOCX next to the PDF");
  add("filename_title", problems.length ? "fail" : "pass", problems.join("; ") || `'${s}' everywhere`);

  // ---- ATS
  const issues: string[] = [];
  const warns: string[] = [];
  if (resumeText.split(/\s+/).length < 80) issues.push("almost no extractable text (image-only PDF?)");
  const first = info.lines[0]?.text ?? "";
  const name = s.split(" - ")[0];
  if (name && !first.toLowerCase().includes(name.toLowerCase())) warns.push(`first extracted line is ${JSON.stringify(first.slice(0, 50))}, expected the name`);
  if (all(EMAIL_RX, sourceText).length && !all(EMAIL_RX, resumeText).length) issues.push("email from the sources is missing or not extractable");
  if (facts.unembeddedFonts.length) warns.push("fonts not embedded: " + facts.unembeddedFonts.join(", "));
  if (facts.images) warns.push(`${facts.images} image(s) in the PDF`);
  if (dx) {
    if (dx.tables) issues.push(`${dx.tables} table(s) in DOCX`);
    if (dx.textboxes) issues.push("text boxes in DOCX");
    if (dx.headerFooterText) warns.push("text in header/footer (many ATS skip it)");
    const hidden = dx.paragraphs.flatMap((p) => p.runs).filter((r) => r.text.trim() && (r.hidden || r.color === "FFFFFF" || (r.size !== undefined && r.size < 6)));
    if (hidden.length) issues.push("hidden/white/tiny text (keyword stuffing trick): " + hidden.slice(0, 5).map((r) => r.text.slice(0, 60)).join("; "));
  }
  if (info.whiteChars) issues.push(`${info.whiteChars} white characters in the PDF (hidden text)`);
  add("ats_text", issues.length ? "fail" : warns.length ? "warn" : "pass", [...issues, ...warns].join("; ") || "text extracts cleanly; simple structure");

  // ---- provenance
  const resTerms = findTerms(resumeText, lex);
  const srcTerms = findTerms(sourceText, lex);
  const concepts = new Set(lex.filter((t) => t.concept).map((t) => t.canonical));
  const unsupportedTerms = Object.keys(resTerms).filter((t) => !(t in srcTerms) && !concepts.has(t)).sort();
  const unsupportedConcepts = Object.keys(resTerms).filter((t) => !(t in srcTerms) && concepts.has(t)).sort();
  // drop contact details before looking for numbers; a phone has 9+ digits (a "2019-2025" range doesn't)
  const strip = (t: string) => t.replace(EMAIL_RX, " ").replace(URL_RX, " ")
    .replace(PHONE_RX, (m) => (m.replace(/\D/g, "").length >= 9 ? " " : m));
  const rm = extractMetrics(strip(resumeText));
  const sm = extractMetrics(strip(sourceText));
  const unsupportedMetrics = [...rm.metrics].filter((m) => !metricSupported(m, sm.metrics, sourceText)).sort();
  const unsupportedYears = [...rm.years].filter((y) => !sm.years.has(y)).sort();
  const srcLower = sourceText.toLowerCase();
  const contacts = [...new Set([...all(EMAIL_RX, resumeText), ...all(URL_RX, resumeText)])]
    .filter((c) => !srcLower.includes(c.toLowerCase().replace(/[/.]+$/, "")));
  const srcDigits = sourceText.replace(/\D/g, "");
  for (const ph of new Set(all(PHONE_RX, resumeText))) {
    const d = ph.replace(/\D/g, "");
    if (d.length >= 9 && !srcDigits.includes(d.slice(-9))) contacts.push(ph.trim());
  }
  const srcAliases = new Set(lex.filter((t) => t.canonical in srcTerms).flatMap((t) => t.aliases.map((a) => a.toLowerCase())));
  const tokens = [...new Set(all(TOKEN_RX, resumeText))].filter((t) => !COMMON.has(t));
  const unverified = tokens.filter((t) => !srcLower.includes(t.toLowerCase()) && !srcAliases.has(t.toLowerCase())).sort();
  const items: Record<string, string[]> = {};
  if (unsupportedTerms.length) items.technologies_not_in_sources = unsupportedTerms;
  if (unsupportedMetrics.length) items.numbers_not_in_sources = unsupportedMetrics;
  if (unsupportedYears.length) items.years_not_in_sources = unsupportedYears;
  if (contacts.length) items.contacts_not_in_sources = contacts;
  if (unsupportedConcepts.length) items.concepts_to_verify = unsupportedConcepts;
  if (unverified.length) items.other_names_to_verify = unverified.slice(0, 30);
  const hard = unsupportedTerms.length + unsupportedMetrics.length + unsupportedYears.length + contacts.length;
  add("provenance", hard ? "fail" : unverified.length || unsupportedConcepts.length ? "warn" : "pass",
    Object.keys(items).length
      ? "remove these, or confirm them with the user and record that in answers.md; concepts/other names are warnings: keep them only if they fairly describe sourced work"
      : "every technology, number, year and contact is backed by a source", items);

  // ---- keywords
  let keywordMap: KeywordRow[] | undefined;
  if (input.jdText) {
    const jdTerms = findTerms(normalize(input.jdText), lex);
    const base = findTerms(normalize(input.sources[0] ?? ""), lex);
    const sections = input.resumeJson ? resumeSections(input.resumeJson) : [];
    const stuffed: string[] = [];
    keywordMap = Object.entries(jdTerms).sort((a, b) => b[1] - a[1]).map(([term, jdN]) => {
      const n = resTerms[term] ?? 0;
      const t = lex.find((x) => x.canonical === term)!;
      if (n > maxRepeat && n > (base[term] ?? 0)) stuffed.push(`${term} x${n}`);
      return {
        keyword: term, jd_mentions: jdN, resume_mentions: n,
        where: sections.filter(([, txt]) => t.count(normalize(txt))).map(([l]) => l),
        status: n ? "used" : term in srcTerms ? "in sources, not used" : "gap: not in sources",
      };
    });
    add("keyword_stuffing", stuffed.length ? "warn" : "pass", stuffed.length
      ? `repeated more than ${maxRepeat} times (and more than in the original): ${stuffed.join(", ")}`
      : `no JD keyword repeated more than ${maxRepeat} times`);
    const used = keywordMap.filter((k) => k.status === "used").length;
    const avail = keywordMap.filter((k) => k.status !== "gap: not in sources").length;
    add("keyword_coverage", !avail || used / avail >= 0.7 ? "pass" : "warn",
      `${used} of ${avail} JD technologies that the sources support are in the resume (${keywordMap.length - avail} are real gaps)`);
  }

  // ---- PII
  const found: string[] = [];
  for (const kind of market.discouraged_pii) {
    if (kind === "photo") { if (facts.images || dx?.images) found.push("photo/image"); continue; }
    const rx = PII_RX[kind];
    if (!rx) continue;
    for (const hit of all(rx, resumeText)) {
      if (kind === "id_number" && new RegExp(`^${PHONE_RX.source}$`).test(hit.trim())) continue;
      found.push(`${kind}: ${hit.trim().slice(0, 40)}`);
    }
  }
  add("pii", found.length ? "warn" : "pass", found.length ? `the ${market.label} market discourages: ${found.join("; ")}` : "nothing the market discourages");

  // ---- layout
  const last = info.lines.filter((l) => l.page === info.pages);
  const fill = last.length ? Math.max(...last.map((l) => l.bottom)) / info.height : 0;
  const minSize = Math.min(...info.lines.map((l) => l.size));
  const widows: string[] = [];
  for (let p = 1; p <= info.pages; p++) {
    const ls = info.lines.filter((l) => l.page === p);
    if (!ls.length) continue;
    const full = Math.max(...ls.map((l) => l.x1)) - Math.min(...ls.map((l) => l.x0));
    for (let i = 1; i < ls.length; i++) {
      const prev = ls[i - 1], cur = ls[i];
      const words = cur.text.split(/\s+/);
      if (words.length <= 2 && !/^[•\-·]/.test(cur.text) && prev.x1 - prev.x0 > 0.75 * full
        && cur.top - prev.bottom < 6 && cur.x1 - cur.x0 < 0.25 * full) widows.push(cur.text);
    }
  }
  const notes = [`page fill ${Math.round(fill * 100)}%`, `smallest font ${Math.round(minSize * 10) / 10}pt`];
  let lst: Status = "pass";
  if (facts.pages === pageLimit && fill < 0.75) { lst = "warn"; notes.push("page looks half-empty: add relevant content or air"); }
  if (fill > 0.985) { lst = "warn"; notes.push("text runs into the bottom margin"); }
  if (widows.length) { lst = "warn"; notes.push("lines ending with 1-2 words (rephrase shorter to save a line): " + widows.slice(0, 8).map((w) => JSON.stringify(w)).join("; ")); }
  if (minSize < 9) { lst = "warn"; notes.push("text under 9pt is hard to read"); }
  add("layout", lst, notes.join("; "));

  // ---- sections
  const missing = market.sections.filter((x) => !["Summary", "Profile"].includes(x) && !resumeText.toLowerCase().includes(x.toLowerCase()));
  add("sections", missing.length ? "warn" : "pass", missing.length ? `missing headings: ${missing.join(", ")}` : "standard headings present");

  const report: CheckReport = { file: input.pdf.name, market: marketKey, ok: !checks.some((c) => c.status === "fail"), checks };
  if (keywordMap) report.keyword_map = keywordMap;
  return report;
}

export function formatReport(r: CheckReport): string {
  const out: string[] = [];
  for (const c of r.checks) {
    out.push(`[${c.status.toUpperCase()}] ${c.id}: ${c.detail}`);
    for (const [k, v] of Object.entries(c.items ?? {})) out.push(`        ${k}: ${v.join(", ")}`);
  }
  if (r.keyword_map) {
    out.push("", "Keyword map (JD term -> resume):");
    for (const k of r.keyword_map) {
      out.push(`  ${k.keyword.padEnd(22)} JD x${String(k.jd_mentions).padEnd(2)} resume x${String(k.resume_mentions).padEnd(2)} ${k.status.padEnd(22)} ${k.where.join(", ")}`);
    }
  }
  out.push("", "RESULT: " + (r.ok ? "OK" : "FAILED (fix the FAIL lines before delivering)"));
  return out.join("\n");
}
