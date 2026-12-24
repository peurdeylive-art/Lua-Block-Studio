import * as Blockly from 'blockly/core';
import 'blockly/blocks';
import * as Fr from 'blockly/msg/fr';
import { defineBlocks } from '../../core/factory.ts';
import type { LanguageModule } from '../types.ts';
import { SPECS } from './blocks.ts';
import { CATS } from './categories.ts';
import { generate, registerGenerators } from './generator.ts';
import { lintLua } from './lint.ts';
import { VERSIONS, supports } from './versions.ts';

const RESERVED = new Set('and break do else elseif end false for function goto if in local nil not or repeat return then true until while'.split(' '));

/** Nettoyeurs appliqués aux champs texte : le code généré reste toujours un identifiant Lua valide. */
export const cleanId = (s: string) => {
  let r = s.replace(/[^A-Za-z0-9_]/g, '_');
  if (!r) r = '_';
  if (/^\d/.test(r)) r = '_' + r;
  return RESERVED.has(r) ? r + '_' : r;
};
export const cleanPath = (s: string) => s.split(/([.:])/).map((p, i) => (i % 2 || !p ? p : cleanId(p))).join('');
export const cleanParams = (s: string) => s.replace(/[^A-Za-z0-9_.,\s]/g, '_');

export const CLEAN = { id: cleanId, path: cleanPath, params: cleanParams };

let ready = false;

export const luaModule: LanguageModule = {
  id: 'lua',
  name: 'Lua',
  ext: 'lua',
  monaco: 'lua',
  versions: VERSIONS,
  defaultVersion: '5.4',
  categories: CATS,
  specs: SPECS,
  register() {
    if (ready) return;
    ready = true;
    Blockly.setLocale(Fr as any);
    defineBlocks(SPECS, CATS, CLEAN);
    registerGenerators();
  },
  generate,
  lint: lintLua,
  supports,
};
