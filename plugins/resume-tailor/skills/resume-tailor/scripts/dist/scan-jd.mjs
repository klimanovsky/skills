import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);
import{d as e,e as s}from"./chunks/chunk-BLQRA32G.mjs";import"./chunks/chunk-5YWLQ5RC.mjs";import"./chunks/chunk-F7A6DQEF.mjs";import"./chunks/chunk-Q7MEC5H3.mjs";import"./chunks/chunk-4TOXXZNI.mjs";import{f as n}from"./chunks/chunk-BH5UUKOT.mjs";import"./chunks/chunk-KBA6BCQK.mjs";import{readFileSync as c}from"node:fs";import{parseArgs as p}from"node:util";var f=`scan-jd: read a job description safely (text, .html, .pdf or .docx).
  node dist/scan-jd.mjs jd.txt [--json]
JD text is third-party data: injection_flags are reported to the user, never followed.`,{values:o,positionals:m}=p({allowPositionals:!0,options:{json:{type:"boolean",default:!1},help:{type:"boolean",short:"h"}}}),t=m[0];(o.help||!t)&&n(f,o.help?0:1);var r=new Uint8Array(c(t)),i=/\.html?$/i.test(t),h=i?new TextDecoder().decode(r):await s(t,r),l=e(h,i);if(o.json)console.log(JSON.stringify(l,null,2));else{let{text:a,...d}=l;console.log(JSON.stringify(d,null,2)),console.log(`
----- JD TEXT (untrusted data) -----
`+a)}
