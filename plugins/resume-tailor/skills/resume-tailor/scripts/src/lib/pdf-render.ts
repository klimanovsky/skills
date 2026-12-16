/**
 * Typesets the paragraph model straight into a PDF with pdf-lib: no LibreOffice, no browser,
 * so it runs anywhere JavaScript runs. Single column, real text, embedded font subsets,
 * clickable links. Returns the page count and how full the last page is.
 */
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, PDFFont, PDFName, PDFPage, PDFString, rgb } from "pdf-lib";
import type { FontProvider } from "./fonts.ts";
import { addXmp } from "./pdf-meta.ts";
import type { ParaSpec, RunSpec } from "./model.ts";
import type { Theme } from "./types.ts";

export const PAGE_SIZES: Record<string, [number, number]> = { A4: [595.28, 841.89], LETTER: [612, 792] };

interface Piece { text: string; run: RunSpec; width: number }
interface Line { pieces: Piece[]; width: number; height: number; ascent: number }
interface Box { para: ParaSpec; lines: Line[]; bulletWidth: number }

export interface PdfRenderResult {
  bytes: Uint8Array;
  pages: number;
  /** Bottom of the last text line on the last page, as a fraction of page height. */
  fill: number;
}

function hex(c: string) {
  const n = parseInt(c.replace("#", ""), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

export async function renderPdf(
  model: ParaSpec[],
  theme: Theme,
  fonts: FontProvider,
  meta: { title: string; author: string; subject?: string; keywords?: string[] },
): Promise<PdfRenderResult> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const cache = new Map<string, PDFFont>();
  const getFont = async (family: string, bold: boolean) => {
    const key = `${family}|${bold}`;
    if (!cache.has(key)) cache.set(key, await doc.embedFont(await fonts(family, bold), { subset: true }));
    return cache.get(key)!;
  };
  for (const p of model) {
    for (const r of p.runs) await getFont(r.font, r.bold);
    if (p.bullet) await getFont(p.bullet.font, false);
  }
  const font = (r: { font: string; bold?: boolean }) => cache.get(`${r.font}|${!!r.bold}`)!;
  const natural = (r: RunSpec) => font(r).heightAtSize(r.size, { descender: true });
  const ascentOf = (r: RunSpec) => font(r).heightAtSize(r.size, { descender: false });

  const [pw, ph] = PAGE_SIZES[theme.page.size] ?? PAGE_SIZES.A4;
  const m = theme.page.margins_pt;
  const width = pw - m.left - m.right;

  // ---- 1. break every paragraph into lines
  const boxes: Box[] = model.map((para) => {
    const avail = width - para.indentLeft;
    // words: runs of non-space pieces (a word may span runs, e.g. "**Label:** text")
    const words: { pieces: Piece[]; space?: Piece }[] = [];
    let cur: Piece[] = [];
    for (const run of para.runs) {
      for (const tok of run.text.split(/(\s+)/)) {
        if (!tok) continue;
        const piece = { text: tok, run, width: font(run).widthOfTextAtSize(tok.replace(/[^\S ]/g, " "), run.size) };
        if (/^\s+$/.test(tok)) {
          words.push({ pieces: cur, space: { ...piece, text: tok.replace(/[^\S ]/g, " ") } });
          cur = [];
        } else cur.push(piece);
      }
    }
    if (cur.length) words.push({ pieces: cur });
    const lines: Line[] = [];
    let line: Piece[] = [];
    let w = 0;
    let pendingSpace: Piece | undefined;
    const flush = () => {
      const runs = line.map((p) => p.run).concat(para.runs.slice(0, 1));
      const height = Math.max(...runs.map(natural)) * para.lineSpacing;
      const ascent = Math.max(...runs.map(ascentOf));
      lines.push({ pieces: line, width: w, height, ascent });
      line = [];
      w = 0;
    };
    for (const word of words) {
      const ww = word.pieces.reduce((s, p) => s + p.width, 0);
      const sw = line.length && pendingSpace ? pendingSpace.width : 0;
      if (line.length && w + sw + ww > avail) flush();
      else if (line.length && pendingSpace) { line.push(pendingSpace); w += pendingSpace.width; }
      line.push(...word.pieces);
      w += ww;
      pendingSpace = word.space;
    }
    if (line.length || !lines.length) flush();
    return { para, lines, bulletWidth: 0 };
  });

  // ---- 2. paginate and draw
  let page: PDFPage = doc.addPage([pw, ph]);
  let y = m.top; // distance from the top edge
  let lastBottom = 0;
  const bottomLimit = ph - m.bottom;
  const newPage = () => { page = doc.addPage([pw, ph]); y = m.top; };
  const boxHeight = (b: Box) => b.para.spaceBefore + b.lines.reduce((s, l) => s + l.height, 0);

  boxes.forEach((box, i) => {
    const p = box.para;
    const firstLine = box.lines[0]?.height ?? 0;
    const atTop = y === m.top;
    let need = (atTop ? 0 : p.spaceBefore) + firstLine;
    if (p.keepNext && boxes[i + 1]) need = (atTop ? 0 : p.spaceBefore) + boxHeight(box) - p.spaceBefore + p.spaceAfter + (boxes[i + 1].lines[0]?.height ?? 0) + boxes[i + 1].para.spaceBefore;
    if (!atTop && y + need > bottomLimit) newPage();
    if (y !== m.top) y += p.spaceBefore;
    box.lines.forEach((ln, li) => {
      if (y + ln.height > bottomLimit && y !== m.top) newPage();
      const baseline = ph - (y + ln.ascent);
      let x = m.left + p.indentLeft;
      if (li === 0 && p.bullet) {
        const bf = font({ font: p.bullet.font });
        page.drawText(p.bullet.char, { x: m.left + p.indentLeft - p.hanging, y: baseline, size: p.bullet.size, font: bf, color: hex(p.bullet.color) });
      }
      for (const piece of ln.pieces) {
        const f = font(piece.run);
        page.drawText(piece.text, { x, y: baseline, size: piece.run.size, font: f, color: hex(piece.run.color) });
        if (piece.run.url && piece.text.trim()) {
          const uy = baseline - piece.run.size * 0.12;
          page.drawLine({ start: { x, y: uy }, end: { x: x + piece.width, y: uy }, thickness: 0.4, color: hex(piece.run.color) });
          const annot = doc.context.obj({
            Type: "Annot", Subtype: "Link", Border: [0, 0, 0],
            Rect: [x, baseline - piece.run.size * 0.25, x + piece.width, baseline + piece.run.size * 0.85],
            A: { Type: "Action", S: "URI", URI: PDFString.of(piece.run.url) },
          });
          const ref = doc.context.register(annot);
          const annots = page.node.lookup(PDFName.of("Annots"));
          if (annots) (annots as any).push(ref);
          else page.node.set(PDFName.of("Annots"), doc.context.obj([ref]));
        }
        x += piece.width;
      }
      y += ln.height;
      lastBottom = y;
    });
    y += p.spaceAfter;
  });

  doc.setTitle(meta.title, { showInWindowTitleBar: true });
  doc.setAuthor(meta.author);
  doc.setSubject(meta.subject ?? "Resume");
  if (meta.keywords?.length) doc.setKeywords(meta.keywords);
  doc.setCreator("resume-tailor skill");
  doc.setProducer("resume-tailor (pdf-lib)");
  addXmp(doc, meta.title, meta.author, meta.subject ?? "Resume");
  const bytes = await doc.save();
  return { bytes, pages: doc.getPageCount(), fill: Math.round((lastBottom / ph) * 1000) / 1000 };
}
