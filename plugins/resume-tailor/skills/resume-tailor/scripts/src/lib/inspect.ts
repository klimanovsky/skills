/**
 * What a resume looks like, so the tailored version can keep the design:
 * page size and margins, each distinct (font, size, color) with sample text, ATS red flags.
 */
import { readDocx } from "./docx-read.ts";
import { readPdfText } from "./pdf-read.ts";

export interface StyleEntry { font: string; size: number | null; color: string; bold?: boolean; first: number; count: number; samples: string[] }
export interface Inspection {
  page: Record<string, unknown>;
  styles: StyleEntry[];
  link_color: string | null;
  links: string[];
  ats_flags: string[];
  text: string;
  word_count: number;
}

/** "ABCDEF+OpenSans-SemiBold-123" -> "Open Sans SemiBold" */
export function cleanFontName(name: string): string {
  const bare = name.replace(/^[A-Z]{6}\+/, "").replace(/-\d+$/, "");
  const [fam, style = ""] = bare.split("-");
  const family = fam.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/\b(Semi|Extra|Ultra|Demi) (Bold|Light)\b/g, "$1$2");
  const st = ["", "Regular", "Roman"].includes(style) ? "" : style;
  return (family + (st ? " " + st : "")).trim();
}

const sizeName = (w: number, h: number) =>
  Math.abs(w - 595) < 3 && Math.abs(h - 842) < 3 ? "A4" : Math.abs(w - 612) < 3 && Math.abs(h - 792) < 3 ? "LETTER" : `${Math.round(w)}x${Math.round(h)}pt`;

export async function inspectPdf(bytes: Uint8Array): Promise<Inspection> {
  const info = await readPdfText(bytes);
  const flags: string[] = [];
  const page: Record<string, unknown> = { size: sizeName(info.width, info.height), width_pt: Math.round(info.width * 10) / 10, height_pt: Math.round(info.height * 10) / 10, pages: info.pages };
  if (!info.lines.length) flags.push("no text layer: scanned/image PDF. Ask for a text PDF or DOCX, or OCR it.");
  const p1 = info.lines.filter((l) => l.page === 1);
  if (p1.length) {
    page.text_box_pt = {
      left: Math.round(Math.min(...p1.map((l) => l.x0)) * 10) / 10,
      right: Math.round((info.width - Math.max(...p1.map((l) => l.x1))) * 10) / 10,
      top: Math.round(Math.min(...p1.map((l) => l.top)) * 10) / 10,
      bottom: Math.round((info.height - Math.max(...p1.map((l) => l.bottom))) * 10) / 10,
    };
    page.note = "text_box_pt approximates the margins (glyphs sit a little inside them)";
  }
  const map = new Map<string, StyleEntry>();
  for (const it of info.items) {
    if (/^[•·\-–\s|]+$/.test(it.str)) continue;
    const font = cleanFontName(it.font);
    const size = Math.round(it.size * 10) / 10;
    const colors = info.fontColors[it.font] ?? ["000000"];
    const color = colors.find((c) => c !== "000000") && colors.length === 1 ? colors[0] : "000000";
    const key = `${font}|${size}|${color}`;
    const e = map.get(key) ?? { font, size, color, first: Math.round(it.top), count: 0, samples: [] };
    e.count++;
    if (e.samples.length < 3 && !e.samples.includes(it.str.trim().slice(0, 70))) e.samples.push(it.str.trim().slice(0, 70));
    map.set(key, e);
  }
  const nonBlack = Object.values(info.fontColors).flat().filter((c) => c !== "000000" && c !== "FFFFFF");
  const text = info.lines.map((l) => l.text).join("\n");
  // multi-column heuristic: many lines starting right of the middle
  const right = p1.filter((l) => l.x0 > info.width / 2 + 20).length;
  if (p1.length && right / p1.length > 0.25 && right > 10) flags.push("looks multi-column: many ATS read columns in the wrong order");
  return {
    page, styles: [...map.values()].sort((a, b) => a.first - b.first), link_color: info.links.length && nonBlack.length ? nonBlack[0] : null,
    links: info.links, ats_flags: flags, text, word_count: text.split(/\s+/).filter(Boolean).length,
  };
}

export async function inspectDocx(bytes: Uint8Array): Promise<Inspection> {
  const d = await readDocx(bytes);
  const flags: string[] = [];
  if (d.tables) flags.push(`${d.tables} table(s): ATS may scramble table layouts`);
  if (d.images) flags.push(`${d.images} image(s)`);
  if (d.headerFooterText) flags.push("text in header/footer: many ATS skip it; move contact info into the body");
  if (d.textboxes) flags.push("text boxes: ATS often skip them");
  const map = new Map<string, StyleEntry>();
  d.paragraphs.forEach((p, i) => {
    for (const r of p.runs) {
      if (!r.text.trim()) continue;
      const font = r.font ?? d.defaults.font ?? "(default)";
      const size = r.size ?? d.defaults.size ?? null;
      const color = r.color && r.color !== "AUTO" ? r.color : "000000";
      const key = `${font}|${size}|${color}|${r.bold}`;
      const e = map.get(key) ?? { font, size, color, bold: r.bold, first: i, count: 0, samples: [] };
      e.count++;
      if (e.samples.length < 3) e.samples.push(r.text.trim().slice(0, 70));
      map.set(key, e);
    }
  });
  const text = d.paragraphs.map((p) => p.text).join("\n");
  const page = d.page ? { size: sizeName(d.page.width_pt, d.page.height_pt), ...d.page } : {};
  return { page, styles: [...map.values()].sort((a, b) => a.first - b.first), link_color: null, links: [], ats_flags: flags, text, word_count: text.split(/\s+/).filter(Boolean).length };
}
