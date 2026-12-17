/** "First Last - Job Title", safe on every OS. The PDF/DOCX Title uses the same string,
 *  so the file name and the document title always match exactly. */
export function outputStem(fullName: string, jobTitle: string): string {
  return `${fullName.trim()} - ${jobTitle.trim()}`
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, "-")
    .replace(/\s+/g, " ")
    .replace(/^[ .]+|[ .]+$/g, "")
    .slice(0, 150);
}
