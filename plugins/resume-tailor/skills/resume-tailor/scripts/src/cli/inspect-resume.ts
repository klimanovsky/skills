/** inspect-resume: text as an ATS sees it, page/margins, fonts/sizes/colors, ATS red flags. */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { inspectDocx, inspectPdf } from "../lib/inspect.ts";
import { die } from "./node-util.ts";

const USAGE = `inspect-resume: read a resume (PDF or DOCX) and print JSON with
  text, page (size, margins), styles (font/size/color + samples, in order of first use),
  link_color, ats_flags.   Use the styles to fill a theme (references/design-matching.md).
  node dist/inspect-resume.mjs resume.pdf [--text-only]`;
const { values, positionals } = parseArgs({ allowPositionals: true, options: { "text-only": { type: "boolean", default: false }, help: { type: "boolean", short: "h" } } });
const file = positionals[0];
if (values.help || !file) die(USAGE, values.help ? 0 : 1);
const bytes = new Uint8Array(readFileSync(file));
const r = /\.docx$/i.test(file) ? await inspectDocx(bytes) : await inspectPdf(bytes);
console.log(values["text-only"] ? r.text : JSON.stringify(r, null, 2));
