import { TECH_TERMS as DEFAULT_LEXICON } from "./generated.ts";
import { escapeRegExp, normalize } from "./text.ts";

/** One concept with aliases. Concepts ("~" lines) are soft: a missing one is a warning. */
export class Term {
  readonly rx: RegExp;
  constructor(
    readonly canonical: string,
    readonly aliases: string[],
    readonly caseSensitive: boolean,
    readonly concept = false,
  ) {
    const alts = [...aliases].sort((a, b) => b.length - a.length).map(escapeRegExp).join("|");
    // word-ish boundaries that tolerate symbols like C++, C#, .NET, CI/CD
    this.rx = new RegExp(`(?<![\\w.+#/-])(?:${alts})(?![\\w+#]|\\.\\w|/\\w)`, caseSensitive ? "g" : "gi");
  }
  count(text: string): number {
    return (text.match(this.rx) ?? []).length;
  }
}

export function loadLexicon(text: string = DEFAULT_LEXICON, extraTerms: string[] = []): Term[] {
  const terms: Term[] = [];
  for (let line of text.split(/\r?\n/)) {
    line = line.trim();
    if (!line || line.startsWith("#")) continue;
    const concept = line.startsWith("~");
    line = line.replace(/^~/, "");
    const cs = line.startsWith("=");
    const names = line.replace(/^=/, "").split("|").map((n) => n.trim()).filter(Boolean);
    terms.push(new Term(names[0], names, cs, concept));
  }
  const known = new Set(terms.flatMap((t) => t.aliases.map((a) => a.toLowerCase())));
  for (const t of extraTerms) if (!known.has(t.toLowerCase())) terms.push(new Term(t, [t], false));
  return terms;
}

/** {canonical: count} for every lexicon term found in text. */
export function findTerms(text: string, lexicon: Term[]): Record<string, number> {
  const t = normalize(text);
  const out: Record<string, number> = {};
  for (const term of lexicon) {
    const n = term.count(t);
    if (n) out[term.canonical] = n;
  }
  return out;
}
