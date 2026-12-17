/** Plain text of any input the skill accepts, by file name: PDF, DOCX, resume.json, HTML, text. */
import { docxText } from "./docx-read.ts";
import { htmlVisibleText } from "./jd-scan.ts";
import { pdfText } from "./pdf-read.ts";
import { resumeJsonText } from "./text.ts";

export async function extractText(name: string, bytes: Uint8Array): Promise<string> {
  const ext = name.toLowerCase().split(".").pop();
  if (ext === "pdf") return pdfText(bytes);
  if (ext === "docx") return docxText(bytes);
  const s = new TextDecoder().decode(bytes);
  if (ext === "json") return resumeJsonText(JSON.parse(s));
  if (ext === "html" || ext === "htm") return htmlVisibleText(s).text;
  return s;
}
