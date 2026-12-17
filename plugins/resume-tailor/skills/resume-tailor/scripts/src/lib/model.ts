/**
 * resume.json + theme + fit level -> a flat list of paragraphs with fully resolved styles.
 * Both renderers (PDF and DOCX) draw this same model, so they agree on content and styling.
 */
import type { FitLevel, Resume, Style, Theme } from "./types.ts";
import { roleHeader } from "./text.ts";

export interface RunSpec {
  text: string;
  font: string;
  bold: boolean;
  size: number;
  color: string;
  url?: string;
}

export interface ParaSpec {
  runs: RunSpec[];
  spaceBefore: number;
  spaceAfter: number;
  /** Line height as a multiple of the font's natural line height (1 = single). */
  lineSpacing: number;
  bullet?: { char: string; font: string; size: number; color: string };
  indentLeft: number;
  hanging: number;
  keepNext: boolean;
  role: string;
}

export const TIGHTEN: FitLevel[] = [
  [1.0, 0, 0], [0.85, 0, 0], [0.7, 0, 0], [0.7, -0.03, 0], [0.6, -0.05, 0],
  [0.6, -0.05, -0.5], [0.5, -0.05, -0.5], [0.5, -0.05, -1.0],
].map(([spaceScale, lineSpacingDelta, fontDelta]) => ({ spaceScale, lineSpacingDelta, fontDelta }));
export const LOOSEN: FitLevel[] = [
  { spaceScale: 1.15, lineSpacingDelta: 0.03, fontDelta: 0 },
  { spaceScale: 1.3, lineSpacingDelta: 0.06, fontDelta: 0 },
];

export function buildModel(resume: Resume, theme: Theme, level: FitLevel): ParaSpec[] {
  const S = theme.styles;
  const fit = theme.fit;
  const fd = Math.max(level.fontDelta, -fit.max_font_reduction_pt);
  const bodyFd = Math.max(fd, fit.min_body_size - (S.body.size ?? 11));
  const summFd = Math.max(fd, fit.min_summary_size - (S.summary.size ?? 11));
  const scale = Math.max(level.spaceScale, fit.min_space_scale);
  const labelFont = S.label.font ?? "Open Sans";
  const linkColor = theme.colors.link ?? "1155CC";
  const textColor = theme.colors.text ?? "000000";

  const size = (st: Style, delta: number) => {
    const base = st.size ?? S.body.size ?? 11;
    return Math.max(Math.min(base, fit.min_any_size), base + delta);
  };
  const ls = (st: Style) => {
    const base = st.line_spacing ?? 1;
    if (level.lineSpacingDelta < 0) return Math.max(Math.min(base, fit.min_line_spacing), base + level.lineSpacingDelta);
    return base + level.lineSpacingDelta;
  };
  const run = (text: string, st: Style, delta: number, over: Partial<RunSpec> = {}): RunSpec => ({
    text,
    font: st.font ?? S.body.font ?? "Open Sans",
    bold: !!st.bold,
    size: size(st, delta),
    color: st.color ?? textColor,
    ...over,
  });
  /** Text with **bold** segments set in the label font. */
  const rich = (text: string, st: Style, delta: number): RunSpec[] =>
    text.split(/\*\*(.+?)\*\*/).flatMap((part, i) =>
      part ? [run(part, st, delta, i % 2 ? { font: labelFont } : {})] : []);
  const para = (role: string, st: Style, runs: RunSpec[], spaceBefore?: number): ParaSpec => ({
    runs,
    spaceBefore: (spaceBefore ?? st.space_before ?? 0) * scale,
    spaceAfter: (st.space_after ?? 0) * scale,
    lineSpacing: ls(st),
    indentLeft: 0,
    hanging: 0,
    keepNext: false,
    role,
  });
  const b = theme.bullet;
  const bulletPara = (role: string, st: Style, delta: number, runs: RunSpec[]): ParaSpec => ({
    ...para(role, st, runs),
    bullet: { char: b.char, font: b.font ?? st.font ?? "Open Sans", size: size(st, delta), color: textColor },
    indentLeft: b.left_indent_pt,
    hanging: b.hanging_pt,
  });

  const out: ParaSpec[] = [];
  out.push(para("name", S.name, [run(resume.name, S.name, 0)]));
  if (resume.headline) out.push(para("headline", S.headline, [run(resume.headline, S.headline, 0)]));
  if (resume.contact?.length) {
    const sep = S.contact.separator ?? " | ";
    const runs: RunSpec[] = [];
    resume.contact.forEach((c, i) => {
      const cc = typeof c === "string" ? { text: c } : c;
      if (i) runs.push(run(sep, S.contact, 0));
      runs.push(run(cc.text, S.contact, 0, cc.url ? { url: cc.url, color: linkColor } : {}));
    });
    out.push(para("contact", S.contact, runs));
  }
  if (resume.summary) {
    const lines = Array.isArray(resume.summary) ? resume.summary : [resume.summary];
    lines.forEach((line, i) => {
      const p = para("summary", S.summary, rich(line, S.summary, summFd));
      if (i < lines.length - 1) p.spaceAfter = 0; // lines of one summary: no gap between them
      out.push(p);
    });
  }

  const body = S.body;
  for (const section of resume.sections ?? []) {
    const h = para("section_heading", S.section_heading, [run(section.title, S.section_heading, 0)]);
    h.keepNext = true;
    out.push(h);
    const kind = section.type ?? "bullets";
    const st = S[section.style ?? "body"] ?? body;
    const sfd = st === body ? bodyFd : fd;

    if (kind === "paragraph") {
      out.push(para("paragraph", st, rich(section.text ?? "", st, sfd)));
    } else if (kind === "bullets") {
      for (const item of section.items ?? []) {
        const runs = typeof item === "string"
          ? rich(item, st, sfd)
          : [run(item.label + ": ", st, sfd, { font: labelFont }), ...rich(item.text, st, sfd)];
        out.push(bulletPara("item", st, sfd, runs));
      }
    } else if (kind === "experience") {
      let prevCompact = true;
      (section.roles ?? []).forEach((role, i) => {
        const header = roleHeader(role);
        if (role.compact) {
          const cs = S.compact_role;
          const runs = [run(header, cs, sfd)];
          if (role.detail) {
            runs.push(run((cs.separator ?? " - ") + role.detail, cs, sfd, { font: cs.detail_font ?? body.font ?? "Open Sans", bold: false }));
          }
          out.push(para("compact_role", cs, runs, prevCompact ? undefined : cs.space_before_group));
          prevCompact = true;
          return;
        }
        prevCompact = false;
        const rh = S.role_header;
        const runs = [run(header, rh, sfd)];
        if (role.stack) {
          const rs = S.role_stack;
          runs.push(run((rs.separator ?? " | ") + role.stack, rs, sfd));
        }
        const p = para("role_header", rh, runs, i === 0 ? 0 : undefined);
        p.keepNext = true;
        out.push(p);
        for (const bl of role.bullets ?? []) out.push(bulletPara("bullet", body, sfd, rich(bl, body, sfd)));
      });
    }
    if (section.trailer) {
      const t = section.trailer;
      out.push(para("trailer", st, [run(t.label + ": ", st, sfd, { font: labelFont }), ...rich(t.text, st, sfd)], 4));
    }
  }
  if (resume.summary) {
    // the last summary line carries the summary's space_after
    const last = [...out].reverse().find((p) => p.role === "summary");
    if (last) last.spaceAfter = (S.summary.space_after ?? 0) * scale;
  }
  return out;
}
