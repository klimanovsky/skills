/**
 * resume-tailor library. Everything here is plain JavaScript with no Node-only APIs, so it runs
 * in Node, browsers, React Native/Expo, Electron, Deno/Bun and editor plugins. Bring your own
 * fonts with a FontProvider (googleFontProvider downloads them; or load bundled files).
 */
export * from "./types.ts";
export { buildModel, TIGHTEN, LOOSEN, type ParaSpec, type RunSpec } from "./model.ts";
export { renderPdf } from "./pdf-render.ts";
export { renderDocx } from "./docx-render.ts";
export { makeResume, type MakeOptions, type MakeResult } from "./make.ts";
export { setPdfMetadata } from "./pdf-meta.ts";
export { outputStem } from "./naming.ts";
export { googleFontProvider, themeFaces, type FontProvider } from "./fonts.ts";
export { readPdfText, pdfText, pdfFacts } from "./pdf-read.ts";
export { readDocx, docxText } from "./docx-read.ts";
export { extractText } from "./extract.ts";
export { scanJd, htmlVisibleText } from "./jd-scan.ts";
export { checkResume, formatReport, type CheckReport, type CheckInput } from "./check.ts";
export { inspectPdf, inspectDocx, cleanFontName } from "./inspect.ts";
export { loadLexicon, findTerms, Term } from "./lexicon.ts";
export { extractMetrics, metricSupported } from "./metrics.ts";
export { MARKETS, TECH_TERMS } from "./generated.ts";
