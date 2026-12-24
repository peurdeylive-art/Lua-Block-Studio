# Lua Block Studio

Éditeur de programmation visuelle par blocs (façon Scratch) qui génère du **vrai code Lua**, et du **vrai Luau pour Roblox**.
React + TypeScript + [Blockly](https://developers.google.com/blockly) (renderer Zelos) + Monaco Editor + Vite.

## Lancer le projet

Prérequis : [Node.js](https://nodejs.org) 18 ou plus récent (20 conseillé).

```bash
cd lua-block-studio
npm install
npm run dev        # ouvre http://localhost:5173
```

Autres commandes : `npm run build` (version de production dans `dist/`), `npm run preview`,
`npm run typecheck` (vérification TypeScript), `npm test` (tests de la logique pure Lua + Roblox, Node 22+).

## Utilisation

| Besoin | Où |
|---|---|
| Trouver un bloc | Barre de recherche en haut de la barre latérale (nom, mot-clé, catégorie ou code Lua : « afficher », « boucle », « pcall »…). Tolère accents et fautes de frappe |
| Assembler | Glisser les blocs depuis une catégorie ; ils s'emboîtent. Champs modifiables directement dans les blocs |
| Copier / dupliquer / supprimer | Clic droit sur un bloc, ou boutons de l'espace de travail |
| Sélection multiple | Maj (ou Ctrl/⌘) + clic, ou bouton « Tout sélectionner », puis Dupliquer / Supprimer |
| Zoom, centrer, ranger, grille | Colonne d'outils en haut à droite de l'espace de travail ; molette = zoom, glisser le fond = déplacer |
| Langage | « Projets » → liste de langages à côté de « Nouveau projet » : **Lua** ou **Roblox (Luau)**. Chaque projet garde son langage ; les commandes des deux langages ne se mélangent jamais |
| Version de Lua | Liste « Version » (5.1, 5.2, 5.3, 5.4, LuaJIT) : les blocs indisponibles disparaissent de la boîte à outils et signalent un avertissement s'ils sont déjà posés ; le code généré s'adapte |
| Code | Panneau de droite (en bas sur mobile, bouton « Code »). Copier, télécharger `.lua`, coloration syntaxique, erreurs avec numéro de ligne |
| Modifier le code à la main | Case « Édition manuelle » : le code n'est alors plus relié aux blocs (« Revenir au code des blocs » pour annuler) |
| Projets | Bouton « Projets » : créer, renommer, ouvrir, dupliquer, supprimer, exporter, importer. Sauvegarde automatique dans le navigateur (`localStorage`), Ctrl+S pour forcer |
| Exporter | Menu « Exporter » : `.lua` (ou `.luau`) et projet `.lbs.json`. Pour Roblox : aussi `.server.luau` (Script), `.client.luau` (LocalScript) et `.luau` (ModuleScript), les noms utilisés par Rojo |

## Roblox (Luau)

Roblox n'a qu'un seul langage : **Luau** (un Lua étendu). Le projet « Roblox (Luau) » propose :

- **Tout le cœur du langage** (variables, boucles, fonctions, tables, texte, math, coroutines, métatables, erreurs), filtré pour ne garder que ce qui existe dans Luau (pas de `goto`, ni `io`, ni opérateurs bit à bit : `bit32` à la place).
- **Syntaxe propre à Luau** : `continue`, `+=` `-=` `..=`…, `if … then … else` en expression, texte interpolé `` `Bonjour {nom}` ``, itération généralisée, types (`local x: number`, `type`, `::`), `--!strict`.
- **API Roblox** (~220 blocs) : services, instances (créer, chercher, propriétés, attributs, étiquettes), événements (`Touched`, `PlayerAdded`, `Heartbeat`, `InputBegan`, clic de bouton, `Died`…), **ProximityPrompt** (création, `Triggered`, maintien, `ProximityPromptService`, propriétés), ClickDetector, joueurs et Humanoid (vie, vitesse, saut, dégâts, `leaderstats`), types (`Vector3`, `CFrame`, `Color3`, `UDim2`, `Enum`, `TweenInfo`), raycast, physique, Tween, sons, animations, éclairage, GUI, entrées clavier/souris, RemoteEvent / RemoteFunction / BindableEvent, DataStore, HttpService, boutique (produits, game passes), badges, téléportation, MessagingService, et la bibliothèque `task` (`wait`, `spawn`, `defer`, `delay`, `cancel`).

**« Tout » n'est pas possible bloc par bloc** : l'API Roblox compte des milliers de classes et de membres. Pour tout ce qui n'a pas de bloc dédié,
des **blocs génériques** permettent d'atteindre n'importe quel membre : service par son nom, objet de n'importe quelle classe, propriété,
méthode, **événement** (`quand objet.Événement se produit`), `Enum`, et « instruction / expression Lua » pour le reste.

Non inclus volontairement : les API obsolètes (`wait()`, `spawn()`, `delay()`, `Velocity`, `BodyVelocity`…) au profit de leurs remplaçantes (`task.*`, `AssemblyLinearVelocity`, `LinearVelocity`).
Les noms d'API ont été vérifiés dans la documentation Roblox, mais **le code généré n'a pas été exécuté dans Roblox Studio** : colle-le dans un Script, LocalScript ou ModuleScript pour l'essayer.
Les info-bulles précisent le côté client ou serveur quand c'est important (ex. `LocalPlayer`, `RenderStepped`, `InputBegan` = client ; `DataStore`, `HttpService` = serveur).

## Honnêteté sur l'exécution

**Aucun moteur Lua n'est installé.** Le bouton « Exécuter » vérifie la structure du code (blocs `end`/`until`,
parenthèses, chaînes…) puis le dit clairement : il ne simule rien. Voir ci-dessous pour brancher un vrai moteur.

Autres limites connues :
- Le code manuel n'est **pas** reconverti en blocs (sens unique blocs → code).
- En Lua standard, il n'y a ni événements, ni joueurs, ni `sleep`, ni `continue` : les blocs correspondants génèrent des idiomes Lua réels
  (petit système `Events.on/emit` en Lua pur, attente active avec `os.clock()`, `goto continue_N`). Leur info-bulle l'explique.
  En Lua standard, « Joueur connecté / déconnecté » écoute les événements `player_connected` / `player_disconnected` : c'est à ton jeu ou serveur de les déclencher. Dans un projet Roblox, utilise les vrais événements `PlayerAdded` / `PlayerRemoving`.
- Le linter vérifie la structure, pas la sémantique complète de Lua (variables inconnues, types…).
- Les erreurs de ligne sont affichées dans le code ; elles ne sont pas encore reliées au bloc fautif. Les blocs avec une entrée vide ou
  indisponible dans la version choisie portent une icône d'avertissement.

## Architecture

```
src/
  languages/
    types.ts            contrat d'un langage (LanguageModule, Spec…)
    registry.ts         liste des langages disponibles
    roblox/             Roblox (Luau) : blocs de l'API Roblox (rbx_…), catégories, module
    lua/                TOUT ce qui est propre à Lua (le cœur Luau de Roblox réutilise ces blocs)
      blocks.ts           192 blocs décrits en une ligne chacun (texte, arguments, gabarit Lua, mots-clés, versions)
      categories.ts       catégories et couleurs
      render.ts           gabarit → code Lua (fonction pure, testée)
      generator.ts        branche render.ts sur Blockly (priorités d'opérateurs, labels continue, prélude Events)
      lint.ts             vérification de structure + lignes d'erreur
      versions.ts         5.1 / 5.2 / 5.3 / 5.4 / LuaJIT
      index.ts            LanguageModule Lua
  core/                 indépendant du langage : fabrique de blocs (dsl, factory), boîte à outils, recherche
  components/           BlocklyPane, CodeEditor (Monaco), Projects
  engine/registry.ts    point d'extension pour exécuter le code
  storage.ts            projets, import/export
tests/                 logic.test.ts (Lua) et roblox.test.ts : logique pure, sans navigateur
```

### Ajouter un langage (Python, JavaScript, C#, C++, Java)

`roblox/` est l'exemple à suivre. Les étapes :

1. Créer `src/languages/python/` avec ses propres `blocks.ts`, `categories.ts`, générateur et `index.ts` qui exporte un `LanguageModule`.
   Les types de blocs sont préfixés par langage (`lua_…`), rien n'est partagé : les commandes ne se mélangent pas.
2. L'ajouter dans `src/languages/registry.ts`.
3. Réutiliser `core/factory.ts` (description → bloc), `core/toolbox.ts` et `core/search.ts` tels quels.

Les projets enregistrent déjà leur `language` ; il restera à ajouter un sélecteur de langage dans la barre d'outils quand un deuxième langage existera.

### Ajouter un moteur Lua (WebAssembly ou serveur isolé)

Implémenter l'interface `Engine` de `src/engine/registry.ts` et l'enregistrer au démarrage. Exemple avec
[wasmoon](https://github.com/ceifa/wasmoon) (Lua 5.4 en WebAssembly) — **non inclus et non testé** :

```ts
import { LuaFactory } from 'wasmoon';
import { registerEngine } from './engine/registry.ts';

registerEngine({
  id: 'wasmoon', name: 'Lua 5.4 (WASM)', language: 'lua', versions: ['5.4'],
  async run(code, _version, io) {
    const lua = await new LuaFactory().createEngine();
    lua.global.set('print', (...a: unknown[]) => io.print(a.join('\t')));
    try { await lua.doString(code); } finally { lua.global.close(); }
  },
});
```

Pour un usage sûr : exécuter dans un Web Worker avec délai maximal (code utilisateur = boucles infinies possibles) et retirer `os`, `io`, `package`,
`debug`. Alternative : un petit serveur qui lance Lua dans un conteneur sans réseau ni disque.
