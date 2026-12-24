import * as Blockly from 'blockly/core';
import type { Arg, Category, Spec } from '../languages/types.ts';

function argJson(a: Arg) {
  switch (a.t) {
    case 'v': return { type: 'input_value', name: a.n };
    case 's': return { type: 'input_statement', name: a.n };
    case 'dd': return { type: 'field_dropdown', name: a.n, options: (a.def ?? '').split('|').map((x) => [x, x]) };
    case 'loc': return { type: 'field_checkbox', name: a.n, checked: !!a.def };
    case 'ml': return { type: 'field_multilinetext', name: a.n, text: a.def ?? '' };
    default: return { type: 'field_input', name: a.n, text: a.def ?? '' };
  }
}

/** Convertit une description (Spec) en définition JSON de bloc Blockly. */
export function blockJson(s: Spec, color: string, ext?: string) {
  const json: any = { type: s.type, colour: color, tooltip: s.tip ?? (s.ex ? 'Code généré : ' + s.ex : s.msg), inputsInline: s.inl !== false };
  let line = { m: '', a: [] as any[] };
  const lines = [line];
  for (const p of s.msg.split(/(%\d+)/)) {
    const m = /^%(\d+)$/.exec(p);
    if (!m) { line.m += p; continue; }
    const a = s.args[+m[1] - 1];
    line.a.push(argJson(a));
    line.m += '%' + line.a.length;
    if (a.t === 's') { line = { m: '', a: [] }; lines.push(line); } // une entrée « instructions » termine la ligne
  }
  let k = 0;
  for (const l of lines) if (l.m.trim() || l.a.length) {
    json['message' + k] = l.m.trim();
    if (l.a.length) json['args' + k] = l.a;
    k++;
  }
  if (s.kind === 'e') json.output = s.out ?? null;
  else {
    if (s.kind !== 'h') json.previousStatement = null;
    if (s.kind !== 't') json.nextStatement = null;
  }
  if (ext) json.extensions = [ext];
  return json;
}

/** Enregistre tous les blocs d'un langage. `clean` = nettoyeurs de champs (identifiants, chemins…). */
export function defineBlocks(specs: Spec[], cats: Category[], clean: Record<string, (s: string) => string>) {
  const color = Object.fromEntries(cats.map((c) => [c.id, c.color]));
  const jsons: any[] = [];
  for (const s of specs) {
    if (s.bt) continue;
    const fixed = s.args.filter((a) => clean[a.t]);
    let ext: string | undefined;
    if (fixed.length || s.kind === 'h') {
      ext = 'lbs_' + s.type;
      try {
        Blockly.Extensions.register(ext, function (this: any) {
          if (s.kind === 'h') this.hat = 'cap'; // forme « chapeau » du renderer Zelos
          for (const a of fixed) this.getField(a.n)?.setValidator(clean[a.t]);
        });
      } catch { /* déjà enregistrée (rechargement à chaud) */ }
    }
    jsons.push(blockJson(s, color[s.cat] ?? '#7A8499', ext));
  }
  Blockly.common.defineBlocksWithJsonArray(jsons);
}
