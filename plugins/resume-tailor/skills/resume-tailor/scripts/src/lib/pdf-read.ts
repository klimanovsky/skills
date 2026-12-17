/**
 * Reading PDFs: text lines as an ATS would see them (pdf.js), plus structural facts (pdf-lib):
 * Title, DisplayDocTitle, embedded fonts, images, white text.
 */
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRef } from "pdf-lib";

export interface PdfLine {
  page: number;
  text: string;
  x0: number;
  x1: number;
  /** distance from the top edge, pt */
  top: number;
  bottom: number;
  size: number;
  fonts: string[];
}

export interface PdfTextInfo {
  pages: number;
  width: number;
  height: number;
  lines: PdfLine[];
  /** real font name -> fill colors (hex) its text was drawn in */
  fontColors: Record<string, string[]>;
  links: string[];
  whiteChars: number;
  /** raw text runs: text, real font name, size, top (pt from top edge), page */
  items: { str: string; font: string; size: number; top: number; page: number }[];
}

/** pdf.js expects DOMMatrix/ImageData/Path2D at load time (they exist in browsers; in Node they come
 *  from an optional native canvas package). We only extract text, never render, so minimal
 *  stand-ins are enough and keep the bundle free of native dependencies. */
function installCanvasStubs() {
  const g = globalThis as any;
  if (!g.DOMMatrix) {
    g.DOMMatrix = class DOMMatrix {
      a = 1; b = 0; c = 0; d = 1; e = 0; f = 0;
      constructor(init?: number[]) { if (Array.isArray(init) && init.length >= 6) [this.a, this.b, this.c, this.d, this.e, this.f] = init; }
      get m11() { return this.a; } get m12() { return this.b; } get m21() { return this.c; }
      get m22() { return this.d; } get m41() { return this.e; } get m42() { return this.f; }
      multiplySelf() { return this; } preMultiplySelf() { return this; } translate() { return this; }
      scale() { return this; } invertSelf() { return this; } multiply() { return this; } inverse() { return this; }
    };
  }
  if (!g.ImageData) g.ImageData = class ImageData { constructor(public data: unknown, public width = 0, public height = 0) {} };
  if (!g.Path2D) g.Path2D = class Path2D { rect() {} moveTo() {} lineTo() {} closePath() {} addPath() {} };
}

let pdfjsPromise: Promise<typeof import("pdfjs-dist/legacy/build/pdf.mjs")> | null = null;
async function pdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = (async () => {
      installCanvasStubs();
      // pdf.js warns at load time that the optional native canvas package is missing; we never
      // render, so silence exactly that message.
      const orig = { log: console.log, warn: console.warn };
      const quiet = (f: (...a: unknown[]) => void) => (...a: unknown[]) => { if (!String(a[0]).includes("@napi-rs/canvas")) f(...a); };
      console.log = quiet(orig.log);
      console.warn = quiet(orig.warn);
      let lib: typeof import("pdfjs-dist/legacy/build/pdf.mjs");
      try { lib = await import("pdfjs-dist/legacy/build/pdf.mjs"); } finally { Object.assign(console, orig); }
      if (typeof window === "undefined") {
        // Node: run the worker in-process (pdf.js "fake worker")
        const worker = await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
        (globalThis as any).pdfjsWorker = worker;
      }
      return lib;
    })();
  }
  return pdfjsPromise;
}

const toHex = (c: unknown): string => {
  if (typeof c === "string") return c.replace("#", "").toUpperCase();
  if (Array.isArray(c) || c instanceof Uint8ClampedArray) {
    const a = Array.from(c as ArrayLike<number>);
    const scale = a.some((v) => v > 1) ? 1 : 255;
    return a.slice(0, 3).map((v) => Math.round(v * scale).toString(16).padStart(2, "0")).join("").toUpperCase();
  }
  return "000000";
};

export async function readPdfText(bytes: Uint8Array): Promise<PdfTextInfo> {
  const lib = await pdfjs();
  const doc = await lib.getDocument({ data: bytes.slice(), useSystemFonts: false, verbosity: 0 }).promise;
  const out: PdfTextInfo = { pages: doc.numPages, width: 0, height: 0, lines: [], fontColors: {}, links: [], whiteChars: 0, items: [] };
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const vp = page.getViewport({ scale: 1 });
    if (n === 1) { out.width = vp.width; out.height = vp.height; }
    const ops = await page.getOperatorList();
    // colors per font, and white text
    let fill = "000000";
    let fontId = "";
    const fontName = (id: string): string => {
      try { return (page.commonObjs.get(id) as any)?.name ?? id; } catch { return id; }
    };
    for (let i = 0; i < ops.fnArray.length; i++) {
      const fn = ops.fnArray[i];
      const args = ops.argsArray[i] as any[];
      if (fn === lib.OPS.setFillRGBColor) fill = toHex(args.length === 1 ? args[0] : args);
      else if (fn === lib.OPS.setFillGray) fill = toHex([args[0], args[0], args[0]]);
      else if (fn === lib.OPS.setFont) fontId = args[0];
      else if (fn === lib.OPS.showText) {
        const glyphs = (args[0] as any[]).filter((g) => g && typeof g === "object" && g.unicode?.trim());
        if (!glyphs.length) continue;
        const name = fontName(fontId);
        (out.fontColors[name] ??= []);
        if (!out.fontColors[name].includes(fill)) out.fontColors[name].push(fill);
        if (fill === "FFFFFF") out.whiteChars += glyphs.length;
      }
    }
    for (const a of await page.getAnnotations()) if (a.url) out.links.push(a.url);
    const tc = await page.getTextContent();
    type Item = { str: string; x: number; y: number; w: number; size: number; font: string };
    const items: Item[] = [];
    for (const it of tc.items as any[]) {
      if (!("str" in it) || !it.str) continue;
      const [a, b, , , e, f] = it.transform;
      items.push({ str: it.str, x: e, y: vp.height - f, w: it.width, size: Math.hypot(a, b), font: fontName(it.fontName) });
    }
    for (const it of items) if (it.str.trim()) out.items.push({ str: it.str, font: it.font, size: it.size, top: it.y, page: n });
    items.sort((p, q) => p.y - q.y || p.x - q.x);
    const rows: Item[][] = [];
    for (const it of items) {
      const row = rows.find((r) => Math.abs(r[0].y - it.y) < 2);
      if (row) row.push(it); else rows.push([it]);
    }
    for (const row of rows) {
      row.sort((p, q) => p.x - q.x);
      let text = "";
      let end = -1;
      for (const it of row) {
        if (end >= 0 && it.x - end > it.size * 0.15 && !/\s$/.test(text) && !/^\s/.test(it.str)) text += " ";
        text += it.str;
        end = it.x + it.w;
      }
      if (!text.trim()) continue;
      const size = Math.max(...row.map((r) => r.size));
      out.lines.push({
        page: n, text: text.replace(/\s+/g, " ").trim(), x0: row[0].x, x1: end,
        top: row[0].y - size * 0.8, bottom: row[0].y + size * 0.25, size,
        fonts: [...new Set(row.map((r) => r.font))],
      });
    }
  }
  await doc.destroy();
  return out;
}

export async function pdfText(bytes: Uint8Array): Promise<string> {
  const info = await readPdfText(bytes);
  return info.lines.map((l) => l.text).join("\n");
}

export async function pdfPageCount(bytes: Uint8Array): Promise<number> {
  return (await PDFDocument.load(bytes, { updateMetadata: false })).getPageCount();
}

export interface PdfFacts {
  pages: number;
  title?: string;
  author?: string;
  displayDocTitle: boolean;
  unembeddedFonts: string[];
  images: number;
}

export async function pdfFacts(bytes: Uint8Array): Promise<PdfFacts> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const vp = doc.catalog.lookupMaybe(PDFName.of("ViewerPreferences"), PDFDict);
  const display = vp?.get(PDFName.of("DisplayDocTitle"))?.toString() === "true";
  const unembedded = new Set<string>();
  let images = 0;
  const ctx = doc.context;
  const deref = <T>(o: unknown) => (o instanceof PDFRef ? ctx.lookup(o) : o) as T;
  for (const page of doc.getPages()) {
    const res = deref<PDFDict | undefined>(page.node.Resources());
    const fonts = deref<PDFDict | undefined>(res?.get(PDFName.of("Font")));
    for (const [, v] of fonts?.entries() ?? []) {
      const f = deref<PDFDict>(v);
      let desc = deref<PDFDict | undefined>(f.get(PDFName.of("FontDescriptor")));
      const desc2 = deref<PDFArray | undefined>(f.get(PDFName.of("DescendantFonts")));
      if (!desc && desc2) desc = deref<PDFDict>(deref<PDFDict>(desc2.get(0)).get(PDFName.of("FontDescriptor")));
      const sub = f.get(PDFName.of("Subtype"))?.toString();
      const embedded = desc && ["FontFile", "FontFile2", "FontFile3"].some((k) => desc!.has(PDFName.of(k)));
      if (!embedded && sub !== "/Type3") unembedded.add(String(f.get(PDFName.of("BaseFont"))));
    }
    const xo = deref<PDFDict | undefined>(res?.get(PDFName.of("XObject")));
    for (const [, v] of xo?.entries() ?? []) {
      const x = deref<any>(v);
      if (x?.dict?.get?.(PDFName.of("Subtype"))?.toString() === "/Image") images++;
    }
  }
  return {
    pages: doc.getPageCount(), title: doc.getTitle(), author: doc.getAuthor(), displayDocTitle: display,
    unembeddedFonts: [...unembedded].sort(), images,
  };
}
