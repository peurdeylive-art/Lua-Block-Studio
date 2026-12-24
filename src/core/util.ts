import type { Arg, Spec } from '../languages/types.ts';

/** "N:id=score" → { n:'N', t:'id', def:'score' }.  "A:v?" = entrée facultative. */
export function parseArg(s: string): Arg {
  const c = s.indexOf(':');
  let r = s.slice(c + 1);
  let def: string | undefined;
  const e = r.indexOf('=');
  if (e >= 0) { def = r.slice(e + 1); r = r.slice(0, e); }
  const opt = r.endsWith('?');
  if (opt) r = r.slice(0, -1);
  return { n: s.slice(0, c), t: r as Arg['t'], def, opt };
}

export const labelOf = (s: Spec) => s.msg.replace(/%\d+/g, '…').replace(/\s+/g, ' ').replace(/ \./g, '.').trim();
export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
