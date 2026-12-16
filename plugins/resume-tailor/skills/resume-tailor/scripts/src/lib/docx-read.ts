/** Reading DOCX files (text, page setup, run styles, ATS red flags) with JSZip. */
import JSZip from "jszip";

const attr = (xml: string, name: string) => new RegExp(`${name}="([^"]*)"`).exec(xml)?.[1];
const decode = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

export interface DocxRun { text: string; font?: string; size?: number; color?: string; bold: boolean; hidden: boolean }
export interface DocxInfo {
  title?: string;
  paragraphs: { text: string; runs: DocxRun[] }[];
  page: { width_pt: number; height_pt: number; margins_pt: Record<string, number> } | null;
  tables: number;
  images: number;
  textboxes: boolean;
  headerFooterText: boolean;
  defaults: { font?: string; size?: number };
}

function runProps(rpr: string) {
  const fonts = /<w:rFonts[^>]*>/.exec(rpr)?.[0] ?? "";
  const sz = /<w:sz w:val="(\d+)"/.exec(rpr)?.[1];
  return {
    font: attr(fonts, "w:ascii") ?? attr(fonts, "w:hAnsi"),
    size: sz ? Number(sz) / 2 : undefined,
    color: /<w:color w:val="([0-9A-Fa-f]{6}|auto)"/.exec(rpr)?.[1]?.toUpperCase(),
    bold: /<w:b(\s*\/>|\s+w:val="(1|true|on)")/.test(rpr),
    hidden: /<w:vanish(\s*\/>|\s+w:val="(1|true|on)")/.test(rpr),
  };
}

export async function readDocx(bytes: Uint8Array): Promise<DocxInfo> {
  const zip = await JSZip.loadAsync(bytes);
  const doc = (await zip.file("word/document.xml")?.async("string")) ?? "";
  const styles = (await zip.file("word/styles.xml")?.async("string")) ?? "";
  const core = (await zip.file("docProps/core.xml")?.async("string")) ?? "";
  const paragraphs: DocxInfo["paragraphs"] = [];
  for (const p of doc.match(/<w:p[ >][\s\S]*?<\/w:p>/g) ?? []) {
    const runs: DocxRun[] = [];
    for (const r of p.match(/<w:r[ >][\s\S]*?<\/w:r>/g) ?? []) {
      const text = decode((r.match(/<w:t[^>]*>[\s\S]*?<\/w:t>/g) ?? []).map((t) => t.replace(/<[^>]+>/g, "")).join(""));
      const rpr = /<w:rPr>[\s\S]*?<\/w:rPr>/.exec(r)?.[0] ?? "";
      runs.push({ text, ...runProps(rpr) });
    }
    paragraphs.push({ text: runs.map((r) => r.text).join(""), runs });
  }
  const sect = /<w:sectPr[\s\S]*?<\/w:sectPr>/.exec(doc)?.[0] ?? "";
  const pgSz = /<w:pgSz[^>]*>/.exec(sect)?.[0];
  const pgMar = /<w:pgMar[^>]*>/.exec(sect)?.[0];
  const pt = (v?: string) => (v ? Math.round((Number(v) / 20) * 10) / 10 : 0);
  let headerFooterText = false;
  for (const name of Object.keys(zip.files).filter((n) => /word\/(header|footer)\d*\.xml$/.test(n))) {
    const x = await zip.file(name)!.async("string");
    if ((x.match(/<w:t[^>]*>([^<]*)</g) ?? []).some((t) => t.replace(/<[^>]+>/g, "").trim())) headerFooterText = true;
  }
  const defRpr = /<w:rPrDefault>[\s\S]*?<\/w:rPrDefault>/.exec(styles)?.[0] ?? "";
  const d = runProps(defRpr);
  return {
    title: decode(/<dc:title>([\s\S]*?)<\/dc:title>/.exec(core)?.[1] ?? "") || undefined,
    paragraphs,
    page: pgSz ? {
      width_pt: pt(attr(pgSz, "w:w")), height_pt: pt(attr(pgSz, "w:h")),
      margins_pt: { top: pt(attr(pgMar ?? "", "w:top")), bottom: pt(attr(pgMar ?? "", "w:bottom")), left: pt(attr(pgMar ?? "", "w:left")), right: pt(attr(pgMar ?? "", "w:right")) },
    } : null,
    tables: (doc.match(/<w:tbl>/g) ?? []).length,
    images: (doc.match(/<w:drawing>|<w:pict>/g) ?? []).length,
    textboxes: doc.includes("txbxContent"),
    headerFooterText,
    defaults: { font: d.font, size: d.size },
  };
}

export async function docxText(bytes: Uint8Array): Promise<string> {
  return (await readDocx(bytes)).paragraphs.map((p) => p.text).join("\n");
}
