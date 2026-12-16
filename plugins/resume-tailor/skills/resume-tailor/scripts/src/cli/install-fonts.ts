/** install-fonts: download a theme's fonts (Google Fonts, OFL) and install them for Word/LibreOffice. */
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";
import { homedir, platform } from "node:os";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import type { Theme } from "../lib/types.ts";
import { defaultTheme, die, ensureFonts, fontCacheDir, readJson } from "./node-util.ts";

const USAGE = `install-fonts: fetch the theme's fonts into the cache (${"~/.cache/resume-tailor/fonts"}) and copy them
into your user font folder, so the DOCX opens with the right fonts in Word/LibreOffice.
The PDF builder needs only the cache (it downloads on first use anyway).
  node dist/install-fonts.mjs [--theme assets/themes/classic-serif.json] [--cache-only] [--dest DIR]`;
const { values } = parseArgs({ options: { theme: { type: "string" }, "cache-only": { type: "boolean", default: false }, dest: { type: "string" }, help: { type: "boolean", short: "h" } } });
if (values.help) die(USAGE, 0);
const theme = readJson<Theme>(values.theme ?? defaultTheme());
const files = await ensureFonts(theme);
console.log(`Fonts cached in ${fontCacheDir()}: ${files.map((f) => basename(f)).join(", ")}`);
if (!values["cache-only"]) {
  const os = platform();
  const dest = values.dest ?? (os === "darwin" ? join(homedir(), "Library", "Fonts")
    : os === "win32" ? join(process.env.LOCALAPPDATA ?? homedir(), "Microsoft", "Windows", "Fonts")
    : join(homedir(), ".local", "share", "fonts"));
  mkdirSync(dest, { recursive: true });
  for (const f of files) copyFileSync(f, join(dest, basename(f)));
  if (os === "linux") spawnSync("fc-cache", ["-f", dest]);
  console.log(`Installed into ${dest}` + (os === "win32" ? ". If Word doesn't list them, double-click each .ttf there and choose Install." : ""));
}
