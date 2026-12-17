/**
 * The same paragraph model as an editable Word document: real paragraphs, a real bullet list,
 * no tables, text boxes or header/footer content (all ATS-safe). Title/Author in core properties.
 */
import {
  AlignmentType, Document, ExternalHyperlink, LevelFormat, LineRuleType, Packer, Paragraph, TextRun,
} from "docx";
import type { ParaSpec, RunSpec } from "./model.ts";
import { PAGE_SIZES } from "./pdf-render.ts";
import type { Theme } from "./types.ts";

const tw = (pt: number) => Math.round(pt * 20); // points -> twentieths of a point
const hp = (pt: number) => Math.round(pt * 2); // points -> half-points

function textRun(r: RunSpec) {
  return new TextRun({
    text: r.text, font: r.font, size: hp(r.size), bold: r.bold || undefined, color: r.color,
    underline: r.url ? {} : undefined,
  });
}

export async function renderDocx(
  model: ParaSpec[],
  theme: Theme,
  meta: { title: string; author: string; subject?: string; keywords?: string[] },
): Promise<Uint8Array> {
  // one bullet definition per bullet size, so the glyph matches its text
  const sizes = [...new Set(model.filter((p) => p.bullet).map((p) => p.bullet!.size))];
  const ref = (size: number) => `bullet-${String(size).replace(".", "_")}`;
  const b = theme.bullet;
  const numbering = {
    config: sizes.map((size) => ({
      reference: ref(size),
      levels: [{
        level: 0, format: LevelFormat.BULLET, text: b.char, alignment: AlignmentType.LEFT,
        style: {
          paragraph: { indent: { left: tw(b.left_indent_pt), hanging: tw(b.hanging_pt) } },
          run: { font: b.font ?? "Open Sans", size: hp(size) },
        },
      }],
    })),
  };

  const children = model.map((p) => {
    const kids = p.runs.map((r) =>
      r.url ? new ExternalHyperlink({ link: r.url, children: [textRun(r)] }) : textRun(r));
    return new Paragraph({
      children: kids,
      spacing: {
        before: tw(p.spaceBefore), after: tw(p.spaceAfter),
        line: Math.round(240 * p.lineSpacing), lineRule: LineRuleType.AUTO,
      },
      keepNext: p.keepNext || undefined,
      numbering: p.bullet ? { reference: ref(p.bullet.size), level: 0 } : undefined,
    });
  });

  const [w, h] = PAGE_SIZES[theme.page.size] ?? PAGE_SIZES.A4;
  const m = theme.page.margins_pt;
  const doc = new Document({
    title: meta.title,
    creator: meta.author,
    lastModifiedBy: meta.author,
    subject: meta.subject ?? "Resume",
    keywords: (meta.keywords ?? []).join(", "),
    numbering,
    styles: {
      default: {
        document: {
          run: { font: theme.styles.body.font, size: hp(theme.styles.body.size ?? 11) },
          paragraph: { spacing: { before: 0, after: 0 } },
        },
      },
    },
    sections: [{
      properties: {
        page: {
          size: { width: tw(w), height: tw(h) },
          margin: { top: tw(m.top), bottom: tw(m.bottom), left: tw(m.left), right: tw(m.right), header: 0, footer: 0 },
        },
      },
      children,
    }],
  });
  return new Uint8Array(await Packer.toArrayBuffer(doc));
}
