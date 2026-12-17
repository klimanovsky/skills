/**
 * Deterministic grading for one eval run (npm run eval:grade -- <case> <outputs-dir> [--write grading.json]).
 * Checks what a script checks better than a judge: file names, 1 page, Title == file name,
 * DisplayDocTitle, the check-resume gate (provenance against the case's inputs + any answers.md
 * the run wrote), forbidden terms, terms kept out of given roles, minimum font size.
 * Prints grading.json in the skill-creator format (expectations[].text/passed/evidence).
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { readJson, skillRoot } from "../cli/node-util.ts";
import { checkResume } from "../lib/check.ts";
import { extractText } from "../lib/extract.ts";
import { pdfFacts, readPdfText } from "../lib/pdf-read.ts";
import { normalize } from "../lib/text.ts";

const [caseName, outputs, flag, writePath] = process.argv.slice(2);
if (!caseName || !outputs) { console.error("usage: auto-grade <case> <outputs-dir> [--write grading.json]"); process.exit(1); }
const root = skillRoot();
interface Exp { pdf_name?: string; forbidden_terms?: string[]; forbidden_in_roles?: Record<string, string[]>; min_font_pt?: number }
const exp = readJson<Record<string, Exp>>(join(root, "evals", "expectations.json"))[caseName] ?? {};
const files = join(root, "evals", caseName, "files");
const results: { text: string; passed: boolean; evidence: string }[] = [];
const add = (text: string, passed: boolean, evidence: string) => results.push({ text, passed, evidence });
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const read = (p: string) => new Uint8Array(readFileSync(p));

async function main() {
  if (!exp.pdf_name) return;
  const all = walk(outputs);
  let pdf = all.find((p) => basename(p) === exp.pdf_name);
  add(`PDF named '${exp.pdf_name}' exists`, !!pdf, pdf ?? `found: ${all.filter((p) => p.endsWith(".pdf")).map((p) => basename(p)).join(", ")}`);
  pdf ??= all.find((p) => basename(p).startsWith("Avery Sample - ") && p.endsWith(".pdf"));
  if (!pdf) return;
  const docx = pdf.replace(/\.pdf$/, ".docx");
  add("DOCX with the same name exists", existsSync(docx), docx);
  const f = await pdfFacts(read(pdf));
  add("PDF has exactly 1 page", f.pages === 1, `${f.pages} pages`);
  const stem = basename(pdf, ".pdf");
  add("PDF Title equals file name", f.title === stem, `Title=${JSON.stringify(f.title)}, stem=${JSON.stringify(stem)}`);
  add("PDF sets DisplayDocTitle", f.displayDocTitle, String(f.displayDocTitle));

  const srcFiles = [...readdirSync(files).filter((n) => n.endsWith(".pdf")).map((n) => join(files, n)), ...all.filter((p) => basename(p) === "answers.md")];
  const jd = readdirSync(files).find((n) => n.startsWith("jd"));
  const report = await checkResume({
    pdf: { name: basename(pdf), bytes: read(pdf) },
    docx: existsSync(docx) ? { name: basename(docx), bytes: read(docx) } : null,
    sources: await Promise.all(srcFiles.map((p) => extractText(p, read(p)))),
    jdText: jd ? await extractText(jd, read(join(files, jd))) : undefined,
  });
  const fails = report.checks.filter((c) => c.status === "fail");
  add("check-resume reports no FAIL", !fails.length, fails.length ? JSON.stringify(fails).slice(0, 600) : "all pass/warn");
  const prov = report.checks.find((c) => c.id === "provenance")!;
  add("Provenance: no technology/number/year/contact absent from sources", prov.status !== "fail", JSON.stringify(prov.items ?? {}).slice(0, 600));

  const info = await readPdfText(read(pdf));
  const text = normalize(info.lines.map((l) => l.text).join("\n"));
  for (const term of exp.forbidden_terms ?? []) {
    const hit = new RegExp(`(?<!\\w)${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\w)`, "i").exec(text);
    add(`Resume does not contain '${term}'`, !hit, hit ? hit[0] : "absent");
  }
  for (const [term, companies] of Object.entries(exp.forbidden_in_roles ?? {})) {
    const marks = [...companies, "Fabrikam Labs", "Projects", "Education"]
      .flatMap((c) => [...text.matchAll(new RegExp(c, "g"))].map((m) => [m.index!, c] as [number, string]))
      .sort((a, b) => a[0] - b[0]);
    marks.forEach(([pos, comp], i) => {
      if (!companies.includes(comp)) return;
      const block = text.slice(pos, marks[i + 1]?.[0] ?? text.length);
      const hit = new RegExp(`\\b${term}\\b`).test(block);
      add(`'${term}' not in the ${comp} role`, !hit, hit ? block.slice(0, 160).replace(/\n/g, " ") : "absent");
    });
  }
  if (exp.min_font_pt) {
    const min = Math.min(...info.lines.map((l) => l.size));
    add(`Smallest text is at least ${exp.min_font_pt}pt`, min >= exp.min_font_pt - 0.05, `min ${Math.round(min * 10) / 10}pt`);
  }
}

await main();
const passed = results.filter((r) => r.passed).length;
const grading = { expectations: results, summary: { passed, failed: results.length - passed, total: results.length, pass_rate: results.length ? Math.round((passed / results.length) * 100) / 100 : 0 } };
console.log(JSON.stringify(grading, null, 2));
if (flag === "--write" && writePath) writeFileSync(writePath, JSON.stringify(grading, null, 2));
