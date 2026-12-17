/** Node-only helpers shared by the command-line tools. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { faceFileName, googleFontProvider, themeFaces, type FontProvider } from "../lib/fonts.ts";
import type { Theme } from "../lib/types.ts";

/** The skill folder (works from src/cli/*.ts and from the bundled dist/*.mjs). */
export function skillRoot(): string {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 5; i++) {
    if (existsSync(join(dir, "SKILL.md"))) return dir;
    dir = dirname(dir);
  }
  return resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
}

export const readJson = <T>(p: string): T => JSON.parse(readFileSync(p, "utf8")) as T;

export function defaultTheme(): string {
  return join(skillRoot(), "assets", "themes", "classic-serif.json");
}

export function fontCacheDir(): string {
  return process.env.RESUME_TAILOR_FONT_DIR || join(homedir(), ".cache", "resume-tailor", "fonts");
}

/** Fonts shipped with the skill (SIL OFL), so the default theme needs no network. */
export function bundledFontDir(): string {
  return join(skillRoot(), "assets", "fonts");
}

/** Where a face's file is, if it is already on disk: the skill's own fonts first, then the cache. */
export function localFontFile(f: { family: string; bold: boolean }): string | undefined {
  const name = faceFileName(f);
  return [bundledFontDir(), fontCacheDir()].map((d) => join(d, name)).find((p) => existsSync(p));
}

/** Fonts from the skill's assets/fonts or the local cache; downloads missing faces from Google Fonts once. */
export function nodeFontProvider(theme: Theme): FontProvider {
  const dir = fontCacheDir();
  const remote = googleFontProvider(theme);
  return async (family, bold) => {
    const local = localFontFile({ family, bold });
    if (local) return new Uint8Array(readFileSync(local));
    const file = join(dir, faceFileName({ family, bold }));
    let bytes: Uint8Array;
    try {
      bytes = await remote(family, bold);
    } catch (e) {
      throw new Error(`Font "${family}"${bold ? " bold" : ""} is not in ${bundledFontDir()} or ${dir}, and downloading it ` +
        `from Google Fonts failed (${(e as Error).message}). Put ${faceFileName({ family, bold })} into one of those folders.`);
    }
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, bytes);
    return bytes;
  };
}

export async function ensureFonts(theme: Theme): Promise<string[]> {
  const p = nodeFontProvider(theme);
  const files: string[] = [];
  for (const f of themeFaces(theme)) {
    await p(f.family, f.bold);
    files.push(localFontFile(f)!);
  }
  return files;
}

export function die(msg: string, code = 1): never {
  process.stderr.write(msg + "\n");
  process.exit(code);
}
