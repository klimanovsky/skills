# resume-tailor scripts

TypeScript. The skill runs the bundled CLIs in `dist/` with plain `node` (v20+), no install:

```bash
node dist/make-resume.mjs tailored.json --job-title "Senior Backend Engineer" --outdir out --preview
node dist/check-resume.mjs --pdf "out/Avery Sample - Senior Backend Engineer.pdf" --sources resume.pdf
```

## As a library (web, mobile, plugins)

`src/lib` has no Node-only APIs: the PDF is typeset with pdf-lib, the DOCX built with `docx`,
PDFs read with pdf.js, DOCX read with JSZip. Bring fonts with a `FontProvider`.

```ts
import { makeResume, googleFontProvider, checkResume } from "resume-tailor-scripts";

const out = await makeResume(resume, theme, { jobTitle: "Senior Backend Engineer", fonts: googleFontProvider(theme) });
// out.pdf, out.docx: Uint8Array; out.stem: "First Last - Job Title"; out.pages, out.fill
const report = await checkResume({ pdf: { name: out.stem + ".pdf", bytes: out.pdf }, sources: [originalResumeText] });
```

In a browser, set `GlobalWorkerOptions.workerSrc` for pdf.js before reading PDFs; in React
Native, pass a `FontProvider` that loads bundled font files.

## Develop

```bash
npm ci
npm test            # node:test via tsx
npm run typecheck
npm run build       # regenerates src/lib/generated.ts from assets/ and bundles dist/*.mjs
npm run eval:fixtures
npm run eval:grade -- <case> <outputs-dir>
```

Commit `dist/` after `npm run build`: the skill runs from it. CI fails if it is stale.
