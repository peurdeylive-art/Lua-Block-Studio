import type { LanguageModule } from './types.ts';
import { luaModule } from './lua/index.ts';
import { robloxModule } from './roblox/index.ts';

// Pour ajouter un langage : importer son module ici. Chaque langage garde ses propres
// blocs, catégories, couleurs et générateur : rien n'est partagé entre les langages.
export const languages: Record<string, LanguageModule> = {
  [luaModule.id]: luaModule,
  [robloxModule.id]: robloxModule,
};

export const getLanguage = (id: string): LanguageModule => languages[id] ?? luaModule;
