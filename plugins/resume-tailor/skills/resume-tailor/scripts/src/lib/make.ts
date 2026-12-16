/**
 * One call from resume.json to finished files, with auto-fit:
 * tighten spacing, then fonts (within the theme's limits) until the page count fits;
 * if the page is sparse, add a little air instead. Pure JS: runs in Node and browsers.
 */
import type { FontProvider } from "./fonts.ts";
import { buildModel, LOOSEN, TIGHTEN } from "./model.ts";
import { outputStem } from "./naming.ts";
import { renderDocx } from "./docx-render.ts";
import { renderPdf } from "./pdf-render.ts";
import type { FitLevel, Resume, Theme } from "./types.ts";

export interface MakeOptions {
  jobTitle: string;
  fonts: FontProvider;
  pages?: number;
  fit?: boolean;
  targetFill?: number;
}

export interface MakeResult {
  stem: string;
  meta: { title: string; author: string; subject: string; keywords: string[] };
  pdf: Uint8Array;
  docx: Uint8Array;
  pages: number;
  pageLimit: number;
  fill: number;
  fitLevel: string;
  fitSettings: FitLevel;
  ok: boolean;
  actionNeeded?: string;
}

export async function makeResume(resume: Resume, theme: Theme, opts: MakeOptions): Promise<MakeResult> {
  const pageLimit = opts.pages ?? 1;
  const stem = outputStem(resume.name, opts.jobTitle);
  const m = resume.meta ?? {};
  const meta = {
    title: stem,
    author: resume.name,
    subject: m.subject ?? `Resume - ${opts.jobTitle}${m.company ? ` at ${m.company}` : ""}`,
    keywords: m.keywords ?? [],
  };
  const attempt = (level: FitLevel) => renderPdf(buildModel(resume, theme, level), theme, opts.fonts, meta);

  const steps = opts.fit === false ? TIGHTEN.slice(0, 1) : TIGHTEN;
  let idx = 0;
  let level = steps[0];
  let res = await attempt(level);
  while (res.pages > pageLimit && idx < steps.length - 1) {
    idx += 1;
    level = steps[idx];
    res = await attempt(level);
  }
  let fitLevel = String(idx);

  // Sparse page: add air while it still fits.
  if (opts.fit !== false && idx === 0 && res.pages <= pageLimit && res.fill < (opts.targetFill ?? 0.93)) {
    for (let i = 0; i < LOOSEN.length; i++) {
      const r = await attempt(LOOSEN[i]);
      if (r.pages > pageLimit || r.fill > 0.985) break;
      res = r;
      level = LOOSEN[i];
      fitLevel = `+${i + 1}`;
    }
  }

  const docx = await renderDocx(buildModel(resume, theme, level), theme, meta);
  const ok = res.pages <= pageLimit;
  return {
    stem, meta, pdf: res.bytes, docx, pages: res.pages, pageLimit, fill: res.fill, fitLevel, fitSettings: level, ok,
    actionNeeded: ok ? undefined
      : "Still over the page limit at the tightest allowed layout. Cut or shorten the least relevant content (older roles, weak bullets), then rerun.",
  };
}
