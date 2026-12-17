import type { FontSource, Theme } from "./types.ts";

/** Returns the bytes of a font face: (family as used in the theme, bold?) -> TTF/OTF/WOFF bytes. */
export type FontProvider = (family: string, bold: boolean) => Promise<Uint8Array>;

export interface FaceRequest {
  family: string;
  bold: boolean;
  source: FontSource;
  weight: number;
}

/** Every font face a theme uses, resolved against its font_sources. */
export function themeFaces(theme: Theme): FaceRequest[] {
  const want = new Map<string, FaceRequest>();
  const add = (family: string | undefined, bold: boolean) => {
    if (!family) return;
    const source = theme.font_sources.find((f) => f.family === family);
    if (!source) throw new Error(`Font "${family}" is used by the theme but missing from font_sources`);
    const weight = bold ? (source.bold_weight ?? Math.min(900, source.weight + 300)) : source.weight;
    want.set(`${family}|${bold}`, { family, bold, source, weight });
  };
  for (const st of Object.values(theme.styles)) {
    add(st.font, !!st.bold);
    add(st.detail_font, false);
  }
  add(theme.bullet.font, false);
  return [...want.values()];
}

/** URL of a static TTF from the Google Fonts CSS API. In Node we can ask for TTF by sending an
 *  old User-Agent; browsers can't set it and get WOFF2, which fontkit also reads. */
export async function googleFontUrl(family: string, weight: number, fetchImpl: typeof fetch = fetch): Promise<string> {
  const q = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, "+")}:wght@${weight}`;
  const headers: Record<string, string> = typeof window === "undefined" ? { "User-Agent": "Mozilla/4.0" } : {};
  const res = await fetchImpl(q, { headers });
  if (!res.ok) throw new Error(`Google Fonts: ${res.status} for ${family} ${weight}`);
  const css = await res.text();
  const m = css.match(/url\((https:[^)]+)\)/);
  if (!m) throw new Error(`Google Fonts: no font URL for ${family} ${weight}`);
  return m[1];
}

/** A provider that downloads faces from Google Fonts (works in Node and browsers). */
export function googleFontProvider(theme: Theme, fetchImpl: typeof fetch = fetch): FontProvider {
  const faces = themeFaces(theme);
  return async (family, bold) => {
    const f = faces.find((x) => x.family === family && x.bold === bold);
    if (!f) throw new Error(`No font source for ${family}${bold ? " bold" : ""}`);
    const url = await googleFontUrl(f.source.google, f.weight, fetchImpl);
    return new Uint8Array(await (await fetchImpl(url)).arrayBuffer());
  };
}

export function faceFileName(f: { family: string; bold: boolean }): string {
  return `${f.family.replace(/\s+/g, "")}-${f.bold ? "Bold" : "Regular"}.ttf`;
}
