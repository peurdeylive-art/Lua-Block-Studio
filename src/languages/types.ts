// Contrat qu'un langage doit respecter pour être branché dans l'éditeur.
// Ajouter Python, JavaScript, C#, C++ ou Java = écrire un nouveau dossier
// src/languages/<langage>/ qui exporte un LanguageModule, puis l'ajouter à registry.ts.

export interface Arg {
  n: string; // nom de l'entrée ou du champ Blockly
  t: 'v' | 's' | 'id' | 'path' | 'params' | 'str' | 'txt' | 'ml' | 'dd' | 'loc';
  def?: string; // valeur par défaut (ou options "a|b|c" pour un menu déroulant)
  opt?: boolean; // entrée facultative : jamais signalée comme vide
}

/** Outils mis à disposition des gabarits de génération de code. */
export interface Ctx {
  n: number; // version numérique : 51, 52, 53, 54 (LuaJIT = 51 avec jit = true)
  jit: boolean;
  luau: boolean; // dialecte Roblox (Luau)
  v(n: string): string; // code d'une entrée valeur ('nil' si vide et obligatoire)
  f(n: string): string; // valeur brute d'un champ
  q(n: string): string; // champ texte, entre guillemets et échappé
  s(n: string): string; // code d'une entrée instructions (déjà indenté)
  args(...n: string[]): string; // liste d'arguments facultatifs, sans trous finaux
  prefix(n: string): string; // expression utilisable avant . [ : ou (
  label(): string; // étiquette goto de la boucle englobante
}

export interface Spec {
  id: string;
  type: string; // type de bloc Blockly
  bt?: string; // si défini : bloc Blockly natif réutilisé (pas de définition ni de générateur propres)
  cat: string;
  also?: string; // seconde catégorie où le bloc est aussi proposé
  kind: 'e' | 's' | 't' | 'h'; // expression, instruction, instruction finale, déclencheur
  msg: string; // texte du bloc, %1 %2 … = arguments dans l'ordre
  args: Arg[];
  lua: string | ((c: Ctx) => string); // gabarit ($NOM = argument) ou fonction
  kw: string; // mots-clés de recherche (français + anglais)
  ex: string; // exemple de code généré (info-bulle + recherche)
  tip?: string;
  v?: string; // versions compatibles, séparées par des espaces (vide = toutes)
  no?: string; // versions où le bloc n'existe PAS (ex. 'luau')
  out?: string; // type de sortie Blockly (ex. Boolean) pour la forme du bloc
  o?: string; // priorité de l'expression produite
  i?: string; // priorité demandée aux entrées
  loop?: boolean;
  inl?: boolean; // false = entrées en colonne (gros blocs)
  use?: string; // prélude nécessaire (ex. 'events')
  tb?: Record<string, unknown>; // surcharge de l'entrée de boîte à outils (blocs natifs)
}

export interface Category { id: string; name: string; color: string }
export interface Version { id: string; label: string }
export interface Diag { line: number; col: number; endCol: number; msg: string; sev: 'error' | 'warning' }
export interface Generated { code: string; empty: Record<string, string[]> }

export interface LanguageModule {
  id: string;
  name: string;
  ext: string;
  monaco: string; // identifiant de langage Monaco
  versions: Version[];
  defaultVersion: string;
  categories: Category[];
  specs: Spec[];
  exports?: { label: string; suffix: string }[]; // formats d'export .lua supplémentaires (ex. scripts Roblox)
  register(): void; // définit les blocs et les générateurs (appelé une fois)
  generate(ws: any, version: string): Generated;
  lint(code: string, version: string): Diag[];
  supports(s: Spec, version: string): boolean;
}
