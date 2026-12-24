import type { LanguageModule, Spec } from '../languages/types.ts';
import { labelOf, norm } from './util.ts';

function dist1(a: string, b: string): boolean {
  // vrai si la distance d'édition (Levenshtein) est ≤ 1
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/** Recherche par nom, fonction, mot-clé, catégorie ou code Lua. Tolère les accents et une faute de frappe. */
export function searchSpecs(lang: LanguageModule, query: string, version: string): Spec[] {
  const toks = norm(query).split(/[^a-z0-9_.]+/).filter(Boolean);
  if (!toks.length) return [];
  const catName = Object.fromEntries(lang.categories.map((c) => [c.id, norm(c.name)]));
  const run = (fuzzy: boolean) => {
    const hits: [number, string, Spec][] = [];
    for (const s of lang.specs) {
      if (!lang.supports(s, version)) continue;
      const label = norm(labelOf(s));
      const fields: [string, number][] = [[label, 4], [norm(s.kw), 3], [norm(s.ex), 2], [catName[s.cat] ?? '', 1], [norm(s.id), 1]];
      let total = 0;
      for (const t of toks) {
        let best = 0;
        for (const [h, w] of fields) {
          const i = h.indexOf(t);
          if (i >= 0) best = Math.max(best, w * (i === 0 || /[^a-z0-9]/.test(h[i - 1]) ? 2 : 1));
          else if (fuzzy && t.length >= 4) for (const word of h.split(/[^a-z0-9_]+/)) if (word.length >= 4 && dist1(t, word)) best = Math.max(best, w);
        }
        if (!best) { total = 0; break; }
        total += best;
      }
      if (total) hits.push([total, label, s]);
    }
    return hits.sort((a, b) => b[0] - a[0] || a[1].localeCompare(b[1])).map((h) => h[2]);
  };
  const exact = run(false);
  return exact.length ? exact : run(true);
}
