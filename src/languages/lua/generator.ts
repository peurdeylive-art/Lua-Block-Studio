import { luaGenerator as G, Order } from 'blockly/lua';
import { SPECS } from './blocks.ts';
import { render, quote } from './render.ts';
import type { Io } from './render.ts';
import { VN } from './versions.ts';
import type { Generated, Spec } from '../types.ts';

const EVENTS_PRELUDE = `-- Système d'événements minimal (Lua pur) : Events.on / Events.emit / Events.off
local Events = { handlers = {} }
function Events.on(name, fn)
  Events.handlers[name] = Events.handlers[name] or {}
  table.insert(Events.handlers[name], fn)
end
function Events.emit(name, ...)
  for _, fn in ipairs(Events.handlers[name] or {}) do fn(...) end
end
function Events.off(name)
  Events.handlers[name] = nil
end`;

// État d'une génération (réinitialisé à chaque appel de generate)
const st = {
  ver: { n: 54, jit: false, luau: false },
  empty: {} as Record<string, string[]>,
  used: new Set<string>(),
  labels: new Map<string, string>(),
  hit: new Set<string>(),
};
const LOOPS = new Set(SPECS.filter((s) => s.loop).map((s) => s.type));
const labelFor = (id: string) => {
  let l = st.labels.get(id);
  if (!l) { l = 'continue_' + (st.labels.size + 1); st.labels.set(id, l); }
  return l;
};
const note = (id: string, msg: string) => { (st.empty[id] ??= []).push(msg); };

/** Enregistre les générateurs d'une liste de blocs (Lua, ou Roblox qui réutilise le même moteur de gabarits). */
export function registerSpecs(specs: Spec[]) {
  const forBlock = G.forBlock as Record<string, any>;
  for (const s of specs) {
    if (s.bt) continue; // blocs natifs Blockly : leur générateur Lua est fourni par blockly/lua
    forBlock[s.type] = (b: any) => {
      const io: Io = {
        value: (n) => G.valueToCode(b, n, s.i ? (Order as any)[s.i] : Order.NONE),
        stmt: (n) => {
          let c = G.statementToCode(b, n);
          // « continue » demandé quelque part dans cette boucle : on ajoute l'étiquette à la fin du corps
          if (s.loop && st.hit.has(b.id)) c += G.INDENT + '::' + labelFor(b.id) + '::\n';
          return c;
        },
        field: (n) => String(b.getFieldValue(n) ?? ''),
        label: () => {
          let p = b.getSurroundParent();
          while (p && !LOOPS.has(p.type)) p = p.getSurroundParent();
          if (!p) { note(b.id, '« continuer » doit se trouver dans une boucle.'); return 'continue_0'; }
          st.hit.add(p.id);
          return labelFor(p.id);
        },
        empty: (n) => note(b.id, `Entrée n°${s.args.findIndex((a) => a.n === n) + 1} vide : elle est remplacée par nil.`),
      };
      const code = render(s, io, st.ver);
      if (s.use) st.used.add(s.use);
      return s.kind === 'e' ? [code, (Order as any)[s.o ?? 'HIGH']] : code;
    };
  }
}

export function registerGenerators() {
  registerSpecs(SPECS);
  // Texte : guillemets doubles et échappements Lua
  (G.forBlock as Record<string, any>)['text'] = (b: any) => [quote(String(b.getFieldValue('TEXT') ?? '')), Order.ATOMIC];
}

export function generate(ws: any, version: string): Generated {
  st.ver = { n: VN[version] ?? 54, jit: version === 'jit', luau: version === 'luau' };
  st.empty = {};
  st.used = new Set();
  st.labels = new Map();
  st.hit = new Set();
  let code = '';
  try {
    code = G.workspaceToCode(ws);
  } catch (e) {
    code = '-- Erreur de génération : ' + (e as Error).message + '\n';
  }
  code = code.replace(/^\s+/, '').replace(/\n{3,}/g, '\n\n').trimEnd();
  if (st.used.has('events')) code = EVENTS_PRELUDE + (code ? '\n\n' + code : '');
  return { code: code ? code + '\n' : '', empty: st.empty };
}
