/** check-resume: the guardrail gate. See lib/check.ts. */
import { existsSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import { parseArgs } from "node:util";
import { checkResume, formatReport } from "../lib/check.ts";
import { extractText } from "../lib/extract.ts";
import type { Resume } from "../lib/types.ts";
import { die, readJson } from "./node-util.ts";

const USAGE = `check-resume: run every guardrail on a finished resume. Exit 1 if any check FAILs.
  node dist/check-resume.mjs --pdf "out/Dana Levi - Backend Engineer.pdf" \\
       --sources original.pdf linkedin.pdf answers.md [--jd jd.txt] [--resume-json tailored.json]
       [--docx X.docx] [--market israel|us|uk-eu|generic] [--pages N] [--keywords kw.txt]
       [--max-repeat 3] [--json]
--sources: original resume FIRST (baseline for keyword repetition), then LinkedIn export and
answers.md (facts the user confirmed in chat). They define what may appear in the resume.`;

const { values } = parseArgs({
  allowPositionals: true,
  options: {
    pdf: { type: "string" }, docx: { type: "string" }, sources: { type: "string", multiple: true },
    jd: { type: "string" }, "resume-json": { type: "string" }, keywords: { type: "string" },
    allow: { type: "string" }, market: { type: "string", default: "israel" }, pages: { type: "string" },
    "max-repeat": { type: "string", default: "3" }, json: { type: "boolean", default: false },
    help: { type: "boolean", short: "h" },
  },
  strict: false,
});
// --sources a b c: parseArgs takes one value per flag, so collect the following bare args too
const argv = process.argv.slice(2);
const sources: string[] = [];
for (let i = argv.indexOf("--sources") + 1; argv.includes("--sources") && i < argv.length && !argv[i].startsWith("--"); i++) sources.push(argv[i]);
if (values.help || !values.pdf || !sources.length) die(USAGE, values.help ? 0 : 1);

const read = (p: string) => new Uint8Array(readFileSync(p));
const pdfPath = values.pdf as string;
const docxPath = (values.docx as string | undefined) ?? pdfPath.replace(/\.pdf$/i, ".docx");
const srcText = await Promise.all(sources.map((p) => extractText(p, read(p))));
if (values.allow) srcText.push(readFileSync(values.allow as string, "utf8"));
let keywords: string[] = [];
if (values.keywords) {
  const raw = readFileSync(values.keywords as string, "utf8");
  try { keywords = JSON.parse(raw); } catch { keywords = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean); }
}
const report = await checkResume({
  pdf: { name: basename(pdfPath), bytes: read(pdfPath) },
  docx: existsSync(docxPath) ? { name: basename(docxPath), bytes: read(docxPath) } : null,
  sources: srcText,
  jdText: values.jd ? await extractText(values.jd as string, read(values.jd as string)) : undefined,
  resumeJson: values["resume-json"] ? readJson<Resume>(values["resume-json"] as string) : undefined,
  keywords,
  market: values.market as string,
  pages: values.pages ? Number(values.pages) : undefined,
  maxRepeat: Number(values["max-repeat"]),
});
console.log(values.json ? JSON.stringify(report, null, 2) : formatReport(report));
process.exit(report.ok ? 0 : 1);
