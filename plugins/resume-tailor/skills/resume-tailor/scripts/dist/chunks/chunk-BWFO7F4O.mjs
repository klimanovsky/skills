import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);
import{b as l}from"./chunk-4TOXXZNI.mjs";import{e as i}from"./chunk-KBA6BCQK.mjs";var s=i(l(),1),a=r=>r.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");function c(r,t,e,o){let d=`<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/">
<dc:title><rdf:Alt><rdf:li xml:lang="x-default">${a(t)}</rdf:li></rdf:Alt></dc:title>
<dc:creator><rdf:Seq><rdf:li>${a(e)}</rdf:li></rdf:Seq></dc:creator>
<dc:description><rdf:Alt><rdf:li xml:lang="x-default">${a(o)}</rdf:li></rdf:Alt></dc:description>
<xmp:CreatorTool>resume-tailor skill</xmp:CreatorTool>
</rdf:Description></rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`,n=r.context.stream(new TextEncoder().encode(d),{Type:"Metadata",Subtype:"XML"});r.catalog.set(s.PDFName.of("Metadata"),r.context.register(n))}async function p(r,t){let e=await s.PDFDocument.load(r,{updateMetadata:!1});return e.setTitle(t.title,{showInWindowTitleBar:!0}),t.author&&e.setAuthor(t.author),e.setSubject(t.subject??"Resume"),t.keywords?.length&&e.setKeywords(t.keywords),e.setCreator("resume-tailor skill"),c(e,t.title,t.author??"",t.subject??"Resume"),e.save({useObjectStreams:!1})}export{c as a,p as b};
