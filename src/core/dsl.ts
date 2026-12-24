import { parseArg } from './util.ts';
import type { Spec } from '../languages/types.ts';

export type Opt = Partial<Pick<Spec, 'v' | 'no' | 'out' | 'o' | 'i' | 'loop' | 'inl' | 'use' | 'tip' | 'ex' | 'also' | 'tb'>>;

/** Fabrique de descriptions de blocs pour un langage : b() = bloc personnalisé, bi() = bloc natif Blockly. */
export function dsl(prefix: string, out: Spec[]) {
  function b(cat: string, id: string, kind: Spec['kind'], msg: string, args: string[], lua: Spec['lua'], kw: string, o: Opt = {}) {
    const pa = args.map(parseArg);
    const ex = o.ex ?? (typeof lua === 'string'
      ? lua.replace(/\$([A-Z][A-Z0-9_]*)/g, (_, n) => (pa.find((a) => a.n === n)?.t === 's' ? '…' : `‹${n}›`))
        .replace(/…(?=[a-z])/g, '… ').replace(/\s*\n\s*/g, ' ').trim() : '');
    out.push({ id, type: prefix + id, cat, kind, msg, args: pa, lua, kw, ex, ...o });
  }
  function bi(cat: string, bt: string, id: string, label: string, kw: string, tb?: Record<string, unknown>) {
    out.push({ id, type: bt, bt, cat, kind: 's', msg: label, args: [], lua: '', kw, ex: '', tb });
  }
  return { b, bi };
}
