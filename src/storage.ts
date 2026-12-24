// Projets : sauvegarde dans le localStorage du navigateur + import/export en fichier .json.

export interface Project {
  id: string;
  name: string;
  language: string;
  version: string;
  workspace: any; // sérialisation Blockly (null = espace vide)
  manual: boolean; // true : le code est édité à la main (non relié aux blocs)
  code: string; // code manuel (utilisé seulement si manual)
  created: number;
  updated: number;
}

const KEY = 'lbs.projects.v1';
const CUR = 'lbs.current.v1';

export const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36);

export function newProject(name: string, language = 'lua', version = '5.4', workspace: any = null): Project {
  const now = Date.now();
  return { id: uid(), name, language, version, workspace, manual: false, code: '', created: now, updated: now };
}

/** Projet d'accueil : l'exemple du cahier des charges (local score = 100 / print(score)). */
export const STARTER = {
  blocks: {
    languageVersion: 0,
    blocks: [{
      type: 'lua_local', x: 60, y: 50, fields: { N: 'score' },
      inputs: { V: { block: { type: 'math_number', fields: { NUM: 100 } } } },
      next: { block: { type: 'lua_print', inputs: { V: { block: { type: 'lua_get', fields: { N: 'score' } } } } } },
    }],
  },
};

/** Projet d'accueil Roblox : un ProximityPrompt qui affiche le nom du joueur qui l'utilise. */
export const STARTER_ROBLOX = {
  blocks: {
    languageVersion: 0,
    blocks: [{
      type: 'rbx_pp_new', x: 60, y: 50, fields: { N: 'prompt' },
      inputs: {
        PAR: { block: { type: 'rbx_script_parent' } },
        A: { block: { type: 'text', fields: { TEXT: 'Ouvrir' } } },
        T: { block: { type: 'text', fields: { TEXT: 'Porte' } } },
        H: { block: { type: 'math_number', fields: { NUM: 0 } } },
        D: { block: { type: 'math_number', fields: { NUM: 10 } } },
      },
      next: {
        block: {
          type: 'rbx_pp_triggered', fields: { P: 'player' },
          inputs: {
            O: { block: { type: 'lua_get', fields: { N: 'prompt' } } },
            DO: { block: { type: 'lua_print', inputs: { V: { block: { type: 'rbx_pinfo', fields: { P: 'Name' }, inputs: { O: { block: { type: 'lua_get', fields: { N: 'player' } } } } } } } } },
          },
        },
      },
    }],
  },
};

export const starterFor = (language: string): any => (language === 'roblox' ? STARTER_ROBLOX : STARTER);

export function loadProjects(): Project[] {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(a) ? a.filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string') : [];
  } catch { return []; }
}

export function saveProjects(list: Project[]): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch { return false; }
}

export const loadCurrent = () => { try { return localStorage.getItem(CUR); } catch { return null; } };
export const saveCurrent = (id: string) => { try { localStorage.setItem(CUR, id); } catch { /* ignoré */ } };

export const exportProject = (p: Project) =>
  JSON.stringify({ app: 'lua-block-studio', format: 1, project: p }, null, 2);

export function importProject(text: string): Project {
  const d = JSON.parse(text);
  const p = d?.project ?? d;
  if (!p || typeof p.name !== 'string' || !('workspace' in p)) throw new Error('Ce fichier n’est pas un projet Lua Block Studio.');
  return { ...newProject(p.name, String(p.language || 'lua'), String(p.version || '5.4'), p.workspace ?? null), manual: !!p.manual, code: String(p.code ?? '') };
}

export const safeName = (name: string) =>
  name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '') || 'projet';

export function download(filename: string, text: string, mime = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
