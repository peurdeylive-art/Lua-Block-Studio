import type { Category } from '../types.ts';
import { CATS } from '../lua/categories.ts';

// Catégories propres à Roblox. Les catégories du langage Luau (variables, boucles, fonctions…) sont reprises de Lua.
export const RBX_CATS: Category[] = [
  { id: 'r_game', name: 'Jeu & services', color: '#00A2FF' },
  { id: 'r_ev', name: 'Événements Roblox', color: '#FFB020' },
  { id: 'r_prompt', name: 'ProximityPrompt & clics', color: '#B46EF0' },
  { id: 'r_player', name: 'Joueurs & personnages', color: '#E85D75' },
  { id: 'r_inst', name: 'Instances & objets', color: '#2F9E8F' },
  { id: 'r_types', name: 'Types Roblox', color: '#4FA3FF' },
  { id: 'r_phys', name: 'Physique & raycast', color: '#9C8350' },
  { id: 'r_fx', name: 'Animation, son & effets', color: '#F06CA0' },
  { id: 'r_gui', name: 'Interface (GUI)', color: '#33B5C9' },
  { id: 'r_input', name: 'Entrées du joueur', color: '#D98C3A' },
  { id: 'r_net', name: 'Réseau (Remote)', color: '#7C6CF0' },
  { id: 'r_data', name: 'Données & services en ligne', color: '#3BA55D' },
  { id: 'r_task', name: 'Tâches (task)', color: '#E0603C' },
  { id: 'r_luau', name: 'Luau (syntaxe)', color: '#2D8CFF' },
];

export const ROBLOX_CATS: Category[] = [...RBX_CATS, ...CATS];
