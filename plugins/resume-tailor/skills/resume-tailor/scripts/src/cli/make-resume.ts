/**
 * make-resume: resume.json + theme -> "<Name> - <Job Title>".docx and .pdf (+ optional PNG preview).
 *
 *   node dist/make-resume.mjs tailored.json --job-title "Senior Backend Engineer" \
 *        [--theme assets/themes/classic-serif.json] [--outdir out] [--pages 1] [--no-fit]
 *        [--engine native|libreoffice] [--preview]
 *
 * engine=native (default) typesets the PDF in pure JS (pdf-lib). engine=libreoffice converts the
 * DOCX with LibreOffice instead (pixel-identical to the DOCX, needs soffice) and then sets the
 * title. --preview writes a PNG of page 1 (needs pdftoppm from poppler).
 * Prints a JSON report. Exit 2 if the content can't fit the page limit: cut content and rerun.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { makeResume } from "../lib/make.ts";
import { setPdfMetadata } from "../lib/pdf-meta.ts";
import { pdfPageCount } from "../lib/pdf-read.ts";
import type { Resume, Theme } from "../lib/types.ts";
import { defaultTheme, die, nodeFontProvider, readJson } from "./node-util.ts";

const USAGE = `make-resume: resume.json + theme -> "<Name> - <Job Title>".docx and .pdf
  node dist/make-resume.mjs tailored.json --job-title "Senior Backend Engineer"
       [--theme assets/themes/classic-serif.json] [--outdir out] [--pages 1] [--no-fit]
       [--engine native|libreoffice] [--preview]
Exit 2: content can't fit the page limit at the tightest allowed layout; cut content and rerun.`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    "job-title": { type: "string" }, theme: { type: "string" }, outdir: { type: "string", default: "." },
    pages: { type: "string", default: "1" }, "no-fit": { type: "boolean", default: false },
    engine: { type: "string", default: "native" }, preview: { type: "boolean", default: false },
    help: { type: "boolean", short: "h" },
  },
});
if (values.help || !positionals[0] || !values["job-title"]) die(USAGE, values.help ? 0 : 1);

const resume = readJson<Resume>(positionals[0]);
const theme = readJson<Theme>(values.theme ?? defaultTheme());
const outdir = values.outdir!;
mkdirSync(outdir, { recursive: true });

const r = await makeResume(resume, theme, {
  jobTitle: values["job-title"]!, fonts: nodeFontProvider(theme), pages: Number(values.pages), fit: !values["no-fit"],
});
const pdfPath = join(outdir, `${r.stem}.pdf`);
const docxPath = join(outdir, `${r.stem}.docx`);
writeFileSync(docxPath, r.docx);
let pages = r.pages;
if (values.engine === "libreoffice") {
  const soffice = ["soffice", "libreoffice", "/Applications/LibreOffice.app/Contents/MacOS/soffice"]
    .find((b) => spawnSync(b, ["--version"]).status === 0);
  if (!soffice) die("LibreOffice not found; use --engine native");
  const prof = mkdtempSync(join(tmpdir(), "lo-"));
  const opts = JSON.stringify({ DisplayPDFDocumentTitle: { type: "boolean", value: "true" }, UseTaggedPDF: { type: "boolean", value: "true" } });
  execFileSync(soffice, [`-env:UserInstallation=file://${prof}`, "--headless", "--convert-to", `pdf:writer_pdf_Export:${opts}`, "--outdir", outdir, docxPath], { stdio: "ignore" });
  rmSync(prof, { recursive: true, force: true });
  const fixed = await setPdfMetadata(new Uint8Array(readFileSync(pdfPath)), r.meta);
  writeFileSync(pdfPath, fixed);
  pages = await pdfPageCount(fixed);
} else {
  writeFileSync(pdfPath, r.pdf);
}
let preview: string | null = null;
if (values.preview) {
  const base = join(outdir, `${r.stem}.preview`);
  if (spawnSync("pdftoppm", ["-r", "80", "-png", "-singlefile", pdfPath, base]).status === 0 && existsSync(base + ".png")) preview = base + ".png";
}
const ok = pages <= r.pageLimit;
console.log(JSON.stringify({
  docx: docxPath, pdf: pdfPath, preview_png: preview, title: r.stem, pages, page_limit: r.pageLimit,
  fit_level: r.fitLevel, fit_settings: r.fitSettings, fill_ratio: r.fill, engine: values.engine, ok,
  ...(ok ? {} : { action_needed: r.actionNeeded }),
}, null, 2));
process.exit(ok ? 0 : 2);
