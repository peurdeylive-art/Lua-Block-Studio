import type { LanguageModule, Spec } from '../languages/types.ts';

function entry(s: Spec) {
  const e: any = { kind: 'block', type: s.bt ?? s.type, ...(s.tb ?? {}) };
  const inputs: any = {};
  for (const a of s.args) {
    if (a.t !== 'v' || a.def === undefined) continue;
    inputs[a.n] = {
      shadow: /^-?\d/.test(a.def)
        ? { type: 'math_number', fields: { NUM: Number(a.def) } }
        : { type: 'text', fields: { TEXT: a.def.replace(/^"|"$/g, '') } },
    };
  }
  if (Object.keys(inputs).length || (s.tb as any)?.inputs) e.inputs = { ...inputs, ...((s.tb as any)?.inputs ?? {}) };
  return e;
}

/** Boîte à outils : catégories compatibles avec la version choisie, précédées des résultats de recherche. */
export function buildToolbox(lang: LanguageModule, version: string, results?: Spec[] | null) {
  const contents: any[] = [];
  if (results) {
    contents.push({
      kind: 'category',
      name: results.length ? `Résultats (${results.length})` : 'Aucun résultat',
      colour: '#f1e9c8',
      contents: results.length ? results.map(entry) : [{ kind: 'label', text: 'Aucun bloc trouvé' }],
    });
  }
  for (const c of lang.categories) {
    const items = lang.specs.filter((s) => (s.cat === c.id || s.also === c.id) && lang.supports(s, version));
    if (items.length) contents.push({ kind: 'category', name: c.name, colour: c.color, contents: items.map(entry) });
  }
  return { kind: 'categoryToolbox', contents };
}
