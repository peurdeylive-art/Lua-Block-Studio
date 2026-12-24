// Point d'extension pour exécuter le code. Aucun moteur n'est installé par défaut :
// le bouton « Exécuter » le dit clairement au lieu de simuler une exécution.
// Voir le README (section « Ajouter un moteur Lua ») pour brancher wasmoon ou un serveur isolé.

export interface EngineIO { print(s: string): void; error(s: string): void }

export interface Engine {
  id: string;
  name: string;
  language: string;
  versions: string[]; // versions de Lua prises en charge
  run(code: string, version: string, io: EngineIO): Promise<void>;
  stop?(): void;
}

const engines: Engine[] = [];

export const registerEngine = (e: Engine) => { engines.push(e); };
export const findEngine = (language: string, version: string) =>
  engines.find((e) => e.language === language && e.versions.includes(version));
