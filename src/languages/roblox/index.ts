import { defineBlocks } from '../../core/factory.ts';
import type { LanguageModule } from '../types.ts';
import { SPECS as LUA_SPECS } from '../lua/blocks.ts';
import { generate, registerSpecs } from '../lua/generator.ts';
import { CLEAN, luaModule } from '../lua/index.ts';
import { lintLua } from '../lua/lint.ts';
import { supports } from '../lua/versions.ts';
import { RBX_SPECS } from './blocks.ts';
import { ROBLOX_CATS } from './categories.ts';

let ready = false;

/**
 * Roblox (Luau) : réutilise le cœur du langage (variables, boucles, fonctions, tables… : mêmes blocs que Lua,
 * filtrés pour ne garder que ce qui existe dans Luau) et ajoute les blocs de l'API Roblox (préfixe rbx_).
 */
export const robloxModule: LanguageModule = {
  id: 'roblox',
  name: 'Roblox (Luau)',
  ext: 'luau',
  monaco: 'lua',
  versions: [{ id: 'luau', label: 'Luau (Roblox)' }],
  defaultVersion: 'luau',
  categories: ROBLOX_CATS,
  specs: [...RBX_SPECS, ...LUA_SPECS],
  exports: [
    { label: 'Script serveur (.server.luau)', suffix: '.server.luau' },
    { label: 'Script client (.client.luau)', suffix: '.client.luau' },
    { label: 'ModuleScript (.luau)', suffix: '.luau' },
  ],
  register() {
    if (ready) return;
    ready = true;
    luaModule.register(); // blocs du cœur + générateurs communs
    defineBlocks(RBX_SPECS, ROBLOX_CATS, CLEAN);
    registerSpecs(RBX_SPECS);
  },
  generate,
  lint: lintLua,
  supports,
};
