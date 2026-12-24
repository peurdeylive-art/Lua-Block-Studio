import type { Spec, Version } from '../types.ts';

export const VERSIONS: Version[] = [
  { id: '5.1', label: 'Lua 5.1' },
  { id: '5.2', label: 'Lua 5.2' },
  { id: '5.3', label: 'Lua 5.3' },
  { id: '5.4', label: 'Lua 5.4' },
  { id: 'jit', label: 'LuaJIT' },
];

/** Numéro de version utilisé par les gabarits (LuaJIT = sémantique 5.1 + goto). */
export const VN: Record<string, number> = { '5.1': 51, '5.2': 52, '5.3': 53, '5.4': 54, jit: 51, luau: 53 };

export const supports = (s: Spec, version: string) =>
  (!s.v || s.v.split(' ').includes(version)) && !(s.no && s.no.split(' ').includes(version));
