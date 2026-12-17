/** PDF Title/Author/Subject + XMP + DisplayDocTitle, for any PDF (ours or one exported from Word). */
import { PDFDocument, PDFName, PDFRawStream } from "pdf-lib";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Write an XMP packet whose dc:title matches the Info Title (some tools read only XMP). */
export function addXmp(doc: PDFDocument, title: string, author: string, subject: string) {
  const xml = `<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/">
<dc:title><rdf:Alt><rdf:li xml:lang="x-default">${esc(title)}</rdf:li></rdf:Alt></dc:title>
<dc:creator><rdf:Seq><rdf:li>${esc(author)}</rdf:li></rdf:Seq></dc:creator>
<dc:description><rdf:Alt><rdf:li xml:lang="x-default">${esc(subject)}</rdf:li></rdf:Alt></dc:description>
<xmp:CreatorTool>resume-tailor skill</xmp:CreatorTool>
</rdf:Description></rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`;
  const stream = doc.context.stream(new TextEncoder().encode(xml), { Type: "Metadata", Subtype: "XML" });
  doc.catalog.set(PDFName.of("Metadata"), doc.context.register(stream as unknown as PDFRawStream));
}

/** Set the document Title (default for callers: the file name without .pdf) and ask viewers
 *  to show it in the window/tab instead of the file name. Keeps everything else. */
export async function setPdfMetadata(
  bytes: Uint8Array,
  meta: { title: string; author?: string; subject?: string; keywords?: string[] },
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  doc.setTitle(meta.title, { showInWindowTitleBar: true });
  if (meta.author) doc.setAuthor(meta.author);
  doc.setSubject(meta.subject ?? "Resume");
  if (meta.keywords?.length) doc.setKeywords(meta.keywords);
  doc.setCreator("resume-tailor skill");
  addXmp(doc, meta.title, meta.author ?? "", meta.subject ?? "Resume");
  return doc.save({ useObjectStreams: false });
}
