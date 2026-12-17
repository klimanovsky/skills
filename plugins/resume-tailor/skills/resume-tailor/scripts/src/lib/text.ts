import type { Resume } from "./types.ts";

/** Unicode-normalize and undo PDF artifacts so text from different sources compares well. */
export function normalize(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[–—‑]/g, "-")
    .replace(/’/g, "'")
    .replace(/ /g, " ")
    .replace(/(\w)-\n(\w)/g, "$1$2");
}

export function roleHeader(r: { header?: string; title?: string; company?: string; dates?: string }): string {
  return r.header || [r.title, r.company, r.dates].filter(Boolean).join(", ");
}

/** Plain text of a resume.json, in reading order. */
export function resumeJsonText(d: Resume): string {
  const parts: string[] = [d.name, d.headline ?? ""];
  for (const c of d.contact ?? []) parts.push(typeof c === "string" ? c : c.text);
  const s = d.summary ?? "";
  parts.push(...(Array.isArray(s) ? s : [s]));
  for (const sec of d.sections ?? []) {
    parts.push(sec.title, sec.text ?? "");
    for (const it of sec.items ?? []) parts.push(typeof it === "string" ? it : `${it.label}: ${it.text}`);
    for (const r of sec.roles ?? []) parts.push(roleHeader(r), r.stack ?? "", r.detail ?? "", ...(r.bullets ?? []));
    if (sec.trailer) parts.push(`${sec.trailer.label}: ${sec.trailer.text}`);
  }
  return parts.filter(Boolean).join("\n").replace(/\*\*/g, "");
}

/** [label, text] per resume part, for "where is this keyword" maps. */
export function resumeSections(d: Resume): [string, string][] {
  const s = d.summary ?? "";
  const out: [string, string][] = [["headline", d.headline ?? ""], ["summary", Array.isArray(s) ? s.join(" ") : s]];
  for (const sec of d.sections ?? []) {
    if (sec.type === "experience") {
      for (const r of sec.roles ?? []) {
        const label = "role: " + [r.title, r.company].filter(Boolean).join(", ");
        out.push([label, [r.header ?? "", r.stack ?? "", r.detail ?? "", ...(r.bullets ?? [])].join(" ")]);
      }
    } else {
      const items = (sec.items ?? []).map((i) => (typeof i === "string" ? i : `${i.label}: ${i.text}`));
      out.push([sec.title.toLowerCase(), [...items, sec.text ?? ""].join(" ")]);
    }
  }
  return out;
}

export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
