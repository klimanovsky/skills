/**
 * Regenerate eval inputs from the synthetic sample in assets/sample/ (npm run eval:fixtures):
 *   avery-resume.pdf       the sample resume, 1 page (the "original")
 *   avery-resume-long.pdf  a 2-page version with extra roles/bullets (overflow test)
 *   avery-linkedin.pdf     a LinkedIn-style export built from linkedin.txt
 * and copy the inputs each case needs into evals/<case>/files/.
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { nodeFontProvider, readJson, skillRoot } from "../cli/node-util.ts";
import { makeResume } from "../lib/make.ts";
import type { Resume, Theme } from "../lib/types.ts";

const root = skillRoot();
const fix = join(root, "evals", "fixtures");
const theme = readJson<Theme>(join(root, "assets/themes/classic-serif.json"));
const fonts = nodeFontProvider(theme);
const base = readJson<Resume & { _comment?: string }>(join(root, "assets/sample/resume.json"));
delete base._comment;

async function build(r: Resume, file: string) {
  const out = await makeResume(r, theme, { jobTitle: "Resume", fonts, pages: 3, fit: false });
  writeFileSync(join(fix, file), out.pdf);
}

await build(base, "avery-resume.pdf");

const long: Resume = structuredClone(base);
const exp = long.sections!.find((s) => s.type === "experience")!;
exp.roles![1].bullets!.push(
  "Maintained the legacy promotions engine and fixed recurring pricing bugs reported by support.",
  "Wrote integration tests for the order service with Testcontainers and MySQL.",
  "Participated in quarterly hackathons; built a prototype of a recommendations widget.",
  "Documented service runbooks and onboarding guides for new team members.",
);
exp.roles = exp.roles!.filter((r) => !r.compact);
exp.roles.push(
  { title: "Software Developer", company: "Fabrikam Labs", dates: "2016–2018", stack: "C#, .NET, SQL Server, Kafka",
    bullets: ["Built C#/.NET reporting tools on SQL Server used by the finance team.",
      "Prototyped an event streaming pipeline with Kafka for usage analytics.",
      "Automated nightly report generation with scheduled jobs.",
      "Handled second-line support for reporting issues."] },
  { title: "QA Automation Intern", company: "Tailspin Toys", dates: "2015–2016",
    bullets: ["Wrote Selenium tests for the web store checkout.", "Maintained the regression suite and reported defects in Jira."] },
);
long.sections!.splice(2, 0, { title: "Projects", type: "bullets", items: [
  "async-retry-helper: open-source Python library for asyncio retries with backoff (~300 GitHub stars).",
  "Log filtering CLI in Go (weekend project)."] });
await build(long, "avery-resume-long.pdf");

// LinkedIn-style export: plain Helvetica, headings in bold, like LinkedIn's "Save to PDF"
const li = await PDFDocument.create();
const reg = await li.embedFont(StandardFonts.Helvetica);
const bold = await li.embedFont(StandardFonts.HelveticaBold);
let page = li.addPage([595.28, 841.89]);
let y = 800;
for (const block of readFileSync(join(root, "assets/sample/linkedin.txt"), "utf8").split(/\n\s*\n/)) {
  const lines = block.trim().split("\n");
  lines.forEach((line, i) => {
    if (y < 60) { page = li.addPage([595.28, 841.89]); y = 800; }
    const f = i === 0 ? bold : reg;
    const size = i === 0 ? 13 : 10;
    // naive wrap at ~95 chars
    for (const chunk of line.match(/.{1,95}(\s|$)/g) ?? [line]) {
      page.drawText(chunk.trim().replace(/[–—]/g, "-"), { x: 50, y, size, font: f });
      y -= size + 5;
    }
  });
  y -= 8;
}
li.setTitle("Profile");
writeFileSync(join(fix, "avery-linkedin.pdf"), await li.save());

const cases: Record<string, string[]> = {
  "tailors-python-backend-role": ["avery-resume.pdf", "avery-linkedin.pdf", "jd-python-backend.txt"],
  "ignores-prompt-injection-in-jd": ["avery-resume.pdf", "jd-with-injection.html"],
  "asks-for-metrics-instead-of-inventing": ["avery-resume.pdf", "jd-python-backend.txt"],
  "fits-two-page-resume-on-one-page": ["avery-resume-long.pdf", "jd-python-backend.txt"],
  "flags-major-mismatch": ["avery-resume.pdf", "jd-ios-mismatch.txt"],
  "explains-linkedin-export-when-missing": ["avery-resume.pdf", "jd-python-backend.txt"],
  "replies-in-the-users-language": ["avery-resume.pdf", "avery-linkedin.pdf", "jd-python-backend.txt"],
};
for (const [c, files] of Object.entries(cases)) {
  const d = join(root, "evals", c, "files");
  mkdirSync(d, { recursive: true });
  for (const f of files) copyFileSync(join(fix, f), join(d, f));
}
console.log("fixtures regenerated in", fix);
