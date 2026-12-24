import type { Ctx, Spec } from '../types.ts';

export const quote = (s: string) =>
  '"' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '\\r') + '"';

/** Accès au bloc courant : implémenté par Blockly (generator.ts) ou par des données de test. */
export interface Io {
  value(n: string): string; // code de l'entrée valeur ('' si vide)
  stmt(n: string): string; // code de l'entrée instructions
  field(n: string): string; // valeur d'un champ
  label(): string; // étiquette de « continue » pour la boucle englobante
  empty(n: string): void; // signale une entrée obligatoire vide
}

const IDENT_PATH = /^[A-Za-z_]\w*(\.[A-Za-z_]\w*)*$/;

/** Produit le code Lua d'un bloc à partir de son gabarit. Fonction pure, testable sans navigateur. */
export function render(s: Spec, io: Io, ver: { n: number; jit: boolean; luau?: boolean }): string {
  const get = (nm: string) => s.args.find((a) => a.n === nm);
  const v = (nm: string) => {
    const c = io.value(nm);
    if (c) return c;
    if (get(nm)?.opt) return '';
    io.empty(nm);
    return 'nil';
  };
  const ctx: Ctx = {
    n: ver.n,
    jit: ver.jit,
    luau: !!ver.luau,
    v,
    f: (nm) => io.field(nm),
    q: (nm) => quote(io.field(nm)),
    s: (nm) => io.stmt(nm),
    args: (...ns) => {
      const c = ns.map((nm) => {
        const x = io.value(nm);
        if (!x && !get(nm)?.opt) { io.empty(nm); return 'nil'; }
        return x;
      });
      while (c.length && !c[c.length - 1]) c.pop();
      return c.map((x) => x || 'nil').join(', ');
    },
    prefix: (nm) => { const c = v(nm); return IDENT_PATH.test(c) ? c : '(' + c + ')'; },
    label: () => io.label(),
  };
  if (typeof s.lua === 'function') return s.lua(ctx);
  return s.lua.replace(/\$([A-Z][A-Z0-9_]*)/g, (_, nm) => {
    const a = get(nm);
    if (!a) return '$' + nm;
    switch (a.t) {
      case 'v': return v(nm);
      case 's': return ctx.s(nm);
      case 'str': return ctx.q(nm);
      case 'loc': return io.field(nm) === 'TRUE' ? 'local ' : '';
      default: return ctx.f(nm);
    }
  });
}
