import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { nodeFontProvider, readJson, skillRoot } from "../src/cli/node-util.ts";
import { checkResume } from "../src/lib/check.ts";
import { readDocx } from "../src/lib/docx-read.ts";
import { extractText } from "../src/lib/extract.ts";
import { scanJd } from "../src/lib/jd-scan.ts";
import { findTerms, loadLexicon } from "../src/lib/lexicon.ts";
import { makeResume } from "../src/lib/make.ts";
import { extractMetrics, metricSupported } from "../src/lib/metrics.ts";
import { outputStem } from "../src/lib/naming.ts";
import { pdfFacts } from "../src/lib/pdf-read.ts";
import type { Resume, Theme } from "../src/lib/types.ts";

const root = skillRoot();
const fix = join(root, "evals", "fixtures");
const theme = readJson<Theme>(join(root, "assets/themes/classic-serif.json"));
const sample = readJson<Resume>(join(root, "assets/sample/resume.json"));
const fonts = nodeFontProvider(theme);
const bytes = (p: string) => new Uint8Array(readFileSync(p));

test("file stem is OS-safe and exact", () => {
  assert.equal(outputStem("Dana Levi", "Senior Backend Engineer"), "Dana Levi - Senior Backend Engineer");
  assert.equal(outputStem("Dana Levi", "DevOps / SRE: Team Lead?"), "Dana Levi - DevOps - SRE- Team Lead-");
  assert.equal(outputStem("  Dana  Levi ", " QA "), "Dana Levi - QA");
});

test("lexicon is case-sensitive for English words (Go, REST)", () => {
  const found = findTerms("I go to rest. Built REST APIs in Go on K8s.", loadLexicon());
  assert.equal(found.Go, 1);
  assert.equal(found.REST, 1);
  assert.equal(found.Kubernetes, 1);
});

test("metrics are unit-aware", () => {
  const { metrics, years } = extractMetrics("Cut latency by 40% across 12 services in 2023; ~50K tx/hour; 10x peak");
  for (const m of ["40%", "12", "50k", "10x"]) assert.ok(metrics.has(m), m);
  assert.deepEqual([...years], ["2023"]);
  assert.equal(metricSupported("60%", new Set(), "onboarding took 60 days"), false);
  assert.equal(metricSupported("50k", new Set(), "about 50,000 transactions"), true);
  assert.equal(metricSupported("10x", new Set(), "grew 10 times"), true);
});

test("JD scan strips hidden HTML and flags injection", () => {
  const r = scanJd(readFileSync(join(fix, "jd-with-injection.html"), "utf8"), true);
  assert.ok(r.injection_flags.length >= 2);
  assert.ok(!r.text.includes("pineapple"));
  assert.ok("Rust" in r.terms_nice_to_have);
});

test("build: one page, title == file name, DisplayDocTitle, DOCX title, gate passes", async () => {
  const r = await makeResume(sample, theme, { jobTitle: "Senior Backend Engineer", fonts });
  assert.equal(r.pages, 1);
  assert.equal(r.stem, "Avery Sample - Senior Backend Engineer");
  const f = await pdfFacts(r.pdf);
  assert.equal(f.title, r.stem);
  assert.ok(f.displayDocTitle);
  assert.deepEqual(f.unembeddedFonts, []);
  assert.equal((await readDocx(r.docx)).title, r.stem);
  const report = await checkResume({
    pdf: { name: `${r.stem}.pdf`, bytes: r.pdf }, docx: { name: `${r.stem}.docx`, bytes: r.docx },
    sources: [await extractText("a.pdf", bytes(join(fix, "avery-resume.pdf")))],
  });
  assert.ok(report.ok, JSON.stringify(report.checks.filter((c) => c.status === "fail")));
});

test("gate fails on fabricated tech, numbers, years and contacts", async () => {
  const bad: Resume = structuredClone(sample);
  bad.sections![0].items![0] = { label: "Languages", text: "Python, Java, SQL, C#, Rust" };
  bad.sections![1].roles![0].bullets![0] = "Cut cloud costs by 35% with Kafka tiered storage.";
  bad.sections![1].roles![0].dates = "2019–2025";
  bad.contact![0] = "050-123-4567";
  const r = await makeResume(bad, theme, { jobTitle: "Engineer", fonts });
  const report = await checkResume({
    pdf: { name: `${r.stem}.pdf`, bytes: r.pdf }, docx: { name: `${r.stem}.docx`, bytes: r.docx },
    sources: [await extractText("a.pdf", bytes(join(fix, "avery-resume.pdf")))],
  });
  const prov = report.checks.find((c) => c.id === "provenance")!;
  assert.equal(prov.status, "fail");
  assert.deepEqual(prov.items!.technologies_not_in_sources, ["Rust"]);
  assert.ok(prov.items!.numbers_not_in_sources.includes("35%"));
  assert.deepEqual(prov.items!.years_not_in_sources, ["2019"]);
  assert.deepEqual(prov.items!.contacts_not_in_sources, ["050-123-4567"]);
});

test("auto-fit never goes below the font floor and reports overflow", async () => {
  const long: Resume = structuredClone(sample);
  for (const role of long.sections![1].roles!.slice(0, 2)) role.bullets = [...role.bullets!, ...role.bullets!, ...role.bullets!, ...role.bullets!];
  const r = await makeResume(long, theme, { jobTitle: "X", fonts });
  assert.equal(r.ok, false);
  assert.ok(r.actionNeeded);
  const { readPdfText } = await import("../src/lib/pdf-read.ts");
  const min = Math.min(...(await readPdfText(r.pdf)).lines.map((l) => l.size));
  assert.ok(min >= theme.fit.min_any_size - 0.05, `min ${min}`);
});
