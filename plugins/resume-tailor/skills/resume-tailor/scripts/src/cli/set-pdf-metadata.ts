/** set-pdf-metadata: make a PDF's Title equal its file name (or --title) and show it in viewers. */
import { readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { parseArgs } from "node:util";
import { setPdfMetadata } from "../lib/pdf-meta.ts";
import { die } from "./node-util.ts";

const USAGE = `set-pdf-metadata: for PDFs exported elsewhere (e.g. from Word).
  node dist/set-pdf-metadata.mjs "Dana Levi - Backend Engineer.pdf" [--title T] [--author A] [--subject S] [--keywords "a, b"]
Default title: the file name without .pdf.`;
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { title: { type: "string" }, author: { type: "string" }, subject: { type: "string" }, keywords: { type: "string" }, help: { type: "boolean", short: "h" } },
});
const file = positionals[0];
if (values.help || !file) die(USAGE, values.help ? 0 : 1);
const title = values.title ?? basename(file).replace(/\.pdf$/i, "");
const out = await setPdfMetadata(new Uint8Array(readFileSync(file)), {
  title, author: values.author, subject: values.subject, keywords: values.keywords?.split(",").map((k) => k.trim()),
});
writeFileSync(file, out);
console.log(`Title set to: ${title}`);
