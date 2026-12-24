import { parseArg } from '../../core/util.ts';
import type { Spec } from '../types.ts';

/*
 * Bibliothèque de blocs Lua. Chaque ligne décrit UN bloc qui produit UNE vraie construction Lua.
 *   b(catégorie, id, forme, texte, arguments, gabarit Lua, mots-clés, options)
 * formes : e = expression (valeur) · s = instruction · t = instruction finale (return, break, goto) · h = déclencheur
 * arguments : "NOM:type=défaut" avec type v (valeur) · s (instructions) · id (identifiant) · path (a.b:c)
 *             params (a, b, ...) · str (texte entre guillemets) · txt · ml (multiligne) · dd (a|b|c) · loc (case « local »)
 *             "?" après le type = entrée facultative.   $NOM dans le gabarit = valeur de l'argument.
 * Les blocs réellement natifs de Blockly (si/sinon, nombre, texte, table) sont réutilisés via bi().
 */
export const SPECS: Spec[] = [];
type Opt = Partial<Pick<Spec, 'v' | 'no' | 'out' | 'o' | 'i' | 'loop' | 'use' | 'tip' | 'ex' | 'also'>>;

// Versions : 5.1 · 5.2 · 5.3 · 5.4 · jit (LuaJIT, basé sur 5.1 + goto)
const G2 = '5.2 5.3 5.4 jit'; // goto, bit32/bit
const N2 = '5.2 5.3 5.4'; // PUC-Rio ≥ 5.2 (pas LuaJIT)
const N3 = '5.3 5.4';
const N4 = '5.4';
const O1 = '5.1 jit'; // setfenv / getfenv

function b(cat: string, id: string, kind: Spec['kind'], msg: string, args: string[], lua: Spec['lua'], kw: string, o: Opt = {}) {
  const pa = args.map(parseArg);
  const ex = o.ex ?? (typeof lua === 'string'
    ? lua.replace(/\$([A-Z][A-Z0-9_]*)/g, (_, n) => (pa.find((a) => a.n === n)?.t === 's' ? '…' : `‹${n}›`))
      .replace(/…(?=[a-z])/g, '… ').replace(/\s*\n\s*/g, ' ').trim() : '');
  SPECS.push({ id, type: 'lua_' + id, cat, kind, msg, args: pa, lua, kw, ex, ...o });
}
function bi(cat: string, bt: string, id: string, label: string, kw: string, tb?: Record<string, unknown>) {
  SPECS.push({ id, type: bt, bt, cat, kind: 's', msg: label, args: [], lua: '', kw, ex: '', tb });
}
const rf = (c: { n: number }, f: string) => (c.n >= 53 ? '' : '*') + f; // formats de io.read : "*l" jusqu'à 5.2, "l" ensuite

// ───────────── Événements ─────────────
// Lua n'a pas d'événements natifs : on génère un petit système en Lua pur (Events.on / Events.emit).
b('events', 'start', 'h', 'quand le script démarre', [], '-- Démarrage du script\n', 'démarrage début lancement main script événement start');
b('events', 'on', 's', 'quand l’événement %1 est déclenché avec %2 %3', ['E:str=message', 'P:params=data', 'DO:s'], 'Events.on($E, function($P)\n$DOend)\n', 'événement écouteur abonner handler on callback personnalisé', { no: 'luau', use: 'events' });
b('events', 'emit', 's', 'déclencher l’événement %1 avec %2 %3', ['E:str=message', 'A:v?', 'B:v?'], (c) => 'Events.emit(' + [c.q('E'), c.args('A', 'B')].filter(Boolean).join(', ') + ')\n', 'déclencher émettre emit trigger fire événement personnalisé fonction', { no: 'luau', use: 'events', ex: 'Events.emit("message", a, b)' });
b('events', 'off', 's', 'supprimer les écouteurs de l’événement %1', ['E:str=message'], 'Events.off($E)\n', 'supprimer retirer écouteurs off événement', { no: 'luau', use: 'events' });
const PLAYER = 'Lua n’a pas de notion de joueur : ce bloc écoute l’événement « %s » du système d’événements généré. C’est à ton jeu ou ton serveur de le déclencher (bloc « déclencher l’événement »).';
b('events', 'pjoin', 's', 'quand un joueur se connecte (%1) %2', ['P:id=joueur', 'DO:s'], 'Events.on("player_connected", function($P)\n$DOend)\n', 'joueur connexion connecter login player join', { no: 'luau', use: 'events', tip: PLAYER.replace('%s', 'player_connected') });
b('events', 'pleave', 's', 'quand un joueur se déconnecte (%1) %2', ['P:id=joueur', 'DO:s'], 'Events.on("player_disconnected", function($P)\n$DOend)\n', 'joueur déconnexion déconnecter logout player leave quitter', { no: 'luau', use: 'events', tip: PLAYER.replace('%s', 'player_disconnected') });

// ───────────── Variables ─────────────
b('vars', 'local', 's', 'créer la variable locale %1 = %2', ['N:id=score', 'V:v=0'], 'local $N = $V\n', 'variable locale local déclarer créer var définir');
b('vars', 'local0', 's', 'déclarer la variable locale %1 (sans valeur)', ['N:id=x'], 'local $N\n', 'variable locale déclarer vide nil sans valeur');
b('vars', 'multi', 's', 'créer les variables locales %1 = %2 , %3', ['N:params=a, b', 'A:v=1', 'B:v=2'], 'local $N = $A, $B\n', 'variables locales multiples plusieurs affectation');
b('vars', 'set', 's', 'donner à la variable %1 la valeur %2', ['N:id=score', 'V:v=0'], '$N = $V\n', 'modifier affecter assigner variable globale définir changer set', { tip: 'Modifie une variable existante (locale si elle a été déclarée avant), sinon crée une variable GLOBALE.' });
b('vars', 'incr', 's', 'ajouter %2 à la variable %1', ['N:id=score', 'V:v=1'], '$N = $N + $V\n', 'ajouter incrémenter augmenter plus add increment valeur');
b('vars', 'reset', 's', 'réinitialiser la variable %1 (nil)', ['N:id=score'], '$N = nil\n', 'réinitialiser effacer supprimer reset nil vider');
b('vars', 'get', 'e', 'variable %1', ['N:id=score'], '$N', 'lire variable valeur get nom', { o: 'ATOMIC' });
b('vars', 'const', 's', 'constante locale %1 = %2', ['N:id=PI2', 'V:v=6.28'], 'local $N <const> = $V\n', 'constante const immuable', { v: N4 });
b('vars', 'tbc', 's', 'variable locale à fermer %1 = %2', ['N:id=f', 'V:v'], 'local $N <close> = $V\n', 'close fermer to-be-closed ressource', { v: N4 });
b('vars', 'do', 's', 'bloc isolé (do … end) %1', ['DO:s'], 'do\n$DOend\n', 'bloc portée scope do end local isolé');
b('vars', 'vararg', 'e', 'arguments variables (...)', [], '...', 'vararg variadique arguments points ...', { o: 'ATOMIC' });
b('vars', 'type', 'e', 'type de %1', ['V:v'], 'type($V)', 'type typeof nature nombre texte');
b('vars', 'istype', 'e', '%1 est de type %2', ['V:v', 'T:dd=number|string|boolean|table|function|nil|thread|userdata'], '(type($V) == "$T")', 'est de type vérifier type', { out: 'Boolean', o: 'ATOMIC' });

// ───────────── Mathématiques ─────────────
bi('math', 'math_number', 'number', 'nombre', 'nombre entier décimal constante valeur number chiffre');
const op = (id: string, sym: string, label: string, kw: string, ord: string) =>
  b('math', id, 'e', `%1 ${label} %2`, ['A:v=1', 'B:v=1'], `$A ${sym} $B`, kw, { o: ord, i: ord });
op('add', '+', '+', 'addition ajouter somme plus add', 'ADDITIVE');
op('sub', '-', '−', 'soustraction retrancher moins différence subtract', 'ADDITIVE');
op('mul', '*', '×', 'multiplication fois produit multiply', 'MULTIPLICATIVE');
op('div', '/', '÷', 'division diviser quotient divide', 'MULTIPLICATIVE');
b('math', 'mod', 'e', '%1 modulo %2', ['A:v=10', 'B:v=3'], '$A % $B', 'modulo reste division euclidienne mod pair impair', { o: 'MULTIPLICATIVE', i: 'MULTIPLICATIVE' });
b('math', 'pow', 'e', '%1 puissance %2', ['A:v=2', 'B:v=8'], '$A ^ $B', 'puissance exposant carré power pow', { o: 'EXPONENTIATION', i: 'EXPONENTIATION' });
b('math', 'idiv', 'e', '%1 division entière %2', ['A:v=7', 'B:v=2'], (c) => c.n >= 53 ? c.v('A') + ' // ' + c.v('B') : 'math.floor(' + c.v('A') + ' / ' + c.v('B') + ')', 'division entière quotient floor idiv //', { o: 'MULTIPLICATIVE', i: 'MULTIPLICATIVE', ex: 'a // b  (5.3+)  ·  math.floor(a / b)  (avant)' });
b('math', 'neg', 'e', 'opposé de %1', ['A:v=1'], '-$A', 'opposé négatif moins unaire négation', { o: 'UNARY', i: 'UNARY' });
const f1 = (id: string, label: string, fn: string, kw: string) => b('math', id, 'e', label + ' %1', ['A:v=9'], `math.${fn}($A)`, kw);
f1('sqrt', 'racine carrée de', 'sqrt', 'racine carrée sqrt radical');
f1('abs', 'valeur absolue de', 'abs', 'valeur absolue abs module');
f1('floor', 'arrondi inférieur de', 'floor', 'arrondi inférieur floor partie entière tronquer');
f1('ceil', 'arrondi supérieur de', 'ceil', 'arrondi supérieur ceil plafond');
b('math', 'round', 'e', 'arrondi de %1', ['A:v=2.5'], 'math.floor($A + 0.5)', 'arrondi arrondir round plus proche', { i: 'ADDITIVE', tip: 'Lua n’a pas de math.round : l’arrondi classique est math.floor(x + 0.5).' });
b('math', 'trig', 'e', 'fonction %1 de %2', ['F:dd=sin|cos|tan|asin|acos|atan|exp', 'A:v=0'], 'math.$F($A)', 'trigonométrie sinus cosinus tangente arc exponentielle sin cos tan exp');
b('math', 'atan2', 'e', 'angle de (%1 , %2) (atan2)', ['Y:v=1', 'X:v=1'], (c) => (c.n >= 53 && !c.luau ? 'math.atan(' : 'math.atan2(') + c.v('Y') + ', ' + c.v('X') + ')', 'atan2 angle arc tangente', { ex: 'math.atan(y, x)  (5.3+)  ·  math.atan2(y, x)' });
b('math', 'log', 'e', 'logarithme népérien de %1', ['A:v=10'], 'math.log($A)', 'logarithme népérien ln log');
b('math', 'logb', 'e', 'logarithme de %1 en base %2', ['A:v=100', 'B:v=10'], 'math.log($A, $B)', 'logarithme base log10 log2', { v: N2 });
b('math', 'fmod', 'e', 'reste (fmod) de %1 ÷ %2', ['A:v=10', 'B:v=3'], 'math.fmod($A, $B)', 'fmod reste flottant modulo');
b('math', 'pi', 'e', 'pi (π)', [], 'math.pi', 'pi π constante cercle');
b('math', 'huge', 'e', 'infini (math.huge)', [], 'math.huge', 'infini huge infinity plus grand');
b('math', 'max', 'e', 'maximum de %1 %2 %3', ['A:v=1', 'B:v=2', 'C:v?'], (c) => 'math.max(' + c.args('A', 'B', 'C') + ')', 'maximum max plus grand', { ex: 'math.max(a, b, c)' });
b('math', 'min', 'e', 'minimum de %1 %2 %3', ['A:v=1', 'B:v=2', 'C:v?'], (c) => 'math.min(' + c.args('A', 'B', 'C') + ')', 'minimum min plus petit', { ex: 'math.min(a, b, c)' });
b('math', 'random0', 'e', 'nombre aléatoire entre 0 et 1', [], 'math.random()', 'aléatoire hasard random nombre');
b('math', 'random', 'e', 'nombre aléatoire entre %1 et %2', ['A:v=1', 'B:v=10'], 'math.random($A, $B)', 'aléatoire hasard random nombre entier dé tirage');
b('math', 'seed', 's', 'initialiser le hasard avec %1', ['A:v=1'], 'math.randomseed($A)\n', 'graine seed randomseed hasard initialiser');
b('math', 'toint', 'e', 'entier de %1 (si possible)', ['A:v=3.0'], 'math.tointeger($A)', 'entier tointeger convertir integer', { v: N3 });
b('math', 'mtype', 'e', 'sous-type numérique de %1', ['A:v=1'], 'math.type($A)', 'type integer float entier flottant', { v: N3 });
b('math', 'bit', 'e', '%1 %2 bit à bit %3', ['A:v=6', 'OP:dd=and|or|xor|shl|shr', 'B:v=3'], (c) => {
  const o = c.f('OP'), a = c.v('A'), x = c.v('B');
  if (c.n >= 53) return '(' + a + ' ' + ({ and: '&', or: '|', xor: '~', shl: '<<', shr: '>>' } as any)[o] + ' ' + x + ')';
  return (c.jit ? 'bit.' : 'bit32.') + ({ and: 'band', or: 'bor', xor: 'bxor', shl: 'lshift', shr: 'rshift' } as any)[o] + '(' + a + ', ' + x + ')';
}, 'bit binaire opérateur and or xor décalage band bor bxor shift', { v: G2, o: 'ATOMIC', i: 'ADDITIVE', ex: 'a & b  (5.3+)  ·  bit32.band(a, b)  ·  bit.band(a, b)' });

// ───────────── Logique ─────────────
bi('logic', 'controls_if', 'if', 'si … alors', 'si condition if then conditionnelle');
bi('logic', 'controls_if', 'ifelse', 'si … alors … sinon', 'si sinon else condition if', { extraState: { hasElse: true } });
bi('logic', 'controls_if', 'ifelseif', 'si … sinon si … sinon', 'sinon si elseif else if condition', { extraState: { elseIfCount: 1, hasElse: true } });
b('logic', 'true', 'e', 'vrai', [], 'true', 'vrai true booléen boolean oui', { out: 'Boolean', o: 'ATOMIC' });
b('logic', 'false', 'e', 'faux', [], 'false', 'faux false booléen boolean non', { out: 'Boolean', o: 'ATOMIC' });
b('logic', 'nil', 'e', 'nil (aucune valeur)', [], 'nil', 'nil rien aucun null vide absence', { o: 'ATOMIC' });
b('logic', 'and', 'e', '%1 ET %2', ['A:v', 'B:v'], '$A and $B', 'et and logique conjonction', { out: 'Boolean', o: 'AND', i: 'AND' });
b('logic', 'or', 'e', '%1 OU %2', ['A:v', 'B:v'], '$A or $B', 'ou or logique disjonction', { out: 'Boolean', o: 'OR', i: 'OR' });
b('logic', 'not', 'e', 'NON %1', ['A:v'], 'not $A', 'non not négation inverse contraire', { out: 'Boolean', o: 'UNARY', i: 'UNARY' });
const cmp = (id: string, sym: string, label: string, kw: string) =>
  b('logic', id, 'e', `%1 ${label} %2`, ['A:v=0', 'B:v=0'], `$A ${sym} $B`, kw + ' comparer comparaison condition', { out: 'Boolean', o: 'RELATIONAL', i: 'RELATIONAL', also: 'math' });
cmp('eq', '==', 'est égal à', 'égal égale identique equal ==');
cmp('ne', '~=', 'est différent de', 'différent inégal pas égal not equal ~=');
cmp('gt', '>', 'est supérieur à', 'supérieur plus grand greater >');
cmp('ge', '>=', 'est supérieur ou égal à', 'supérieur égal plus grand >=');
cmp('lt', '<', 'est inférieur à', 'inférieur plus petit less <');
cmp('le', '<=', 'est inférieur ou égal à', 'inférieur égal plus petit <=');
b('logic', 'ternary', 'e', 'si %1 alors %2 sinon %3 (expression)', ['C:v', 'A:v=1', 'B:v=2'], '($C and $A or $B)', 'ternaire opérateur condition expression choix and or', { o: 'ATOMIC', i: 'AND', tip: 'Idiome Lua « c and a or b ». Attention : si a vaut false ou nil, c’est b qui est retourné.' });

// ───────────── Boucles ─────────────
b('loops', 'repeat', 's', 'répéter %1 fois %2', ['N:v=10', 'DO:s'], 'for _ = 1, $N do\n$DOend\n', 'répéter boucle fois repeat times itération', { loop: true });
b('loops', 'while', 's', 'tant que %1 faire %2', ['C:v', 'DO:s'], 'while $C do\n$DOend\n', 'tant que boucle while condition', { loop: true });
b('loops', 'forever', 's', 'répéter indéfiniment %1', ['DO:s'], 'while true do\n$DOend\n', 'boucle infinie toujours forever loop répéter', { loop: true });
b('loops', 'until', 's', 'répéter %1 jusqu’à ce que %2', ['DO:s', 'C:v'], 'repeat\n$DOuntil $C\n', 'répéter jusqu’à boucle repeat until condition', { loop: true });
b('loops', 'for', 's', 'compter avec %1 de %2 à %3 par pas de %4 %5', ['I:id=i', 'A:v=1', 'B:v=10', 'S:v=1', 'DO:s'], 'for $I = $A, $B, $S do\n$DOend\n', 'pour for numérique compteur boucle de à pas incrément', { loop: true });
b('loops', 'forin', 's', 'pour chaque %1 , %2 dans %3 %4', ['K:id=k', 'V:id=v', 'IT:v', 'DO:s'], 'for $K, $V in $IT do\n$DOend\n', 'pour chaque for in itérateur générique boucle iterator', { loop: true, also: 'iter' });
b('loops', 'each', 's', 'pour chaque clé %1 valeur %2 de la table %3 avec %4 %5', ['K:id=k', 'V:id=v', 'T:v', 'P:dd=pairs|ipairs', 'DO:s'], 'for $K, $V in $P($T) do\n$DOend\n', 'pour chaque parcourir table pairs ipairs boucle foreach liste', { loop: true, also: 'tables' });
b('loops', 'break', 't', 'arrêter la boucle (break)', [], 'break\n', 'arrêter break stop sortir boucle quitter interrompre');
b('loops', 'continue', 't', 'passer à l’itération suivante (continue)', [], (c) => 'goto ' + c.label() + '\n', 'continuer continue suivant passer boucle goto ignorer', { v: G2, ex: 'goto continue_1', tip: 'Lua n’a pas de « continue » : on utilise « goto » vers une étiquette placée en fin de boucle (générée automatiquement). Indisponible en Lua 5.1.' });
b('loops', 'goto', 't', 'aller à l’étiquette %1', ['N:id=fin'], 'goto $N\n', 'goto aller étiquette saut', { v: G2 });
b('loops', 'label', 's', 'étiquette %1', ['N:id=fin'], '::$N::\n', 'label étiquette goto repère', { v: G2 });

// ───────────── Fonctions ─────────────
b('funcs', 'def', 's', 'fonction %1 ( %2 ) locale %3 %4', ['N:path=maFonction', 'P:params=a, b', 'L:loc=1', 'DO:s'], (c) => {
  const n = c.f('N');
  return (c.f('L') === 'TRUE' && !/[.:]/.test(n) ? 'local ' : '') + 'function ' + n + '(' + c.f('P') + ')\n' + c.s('DO') + 'end\n';
}, 'fonction créer définir function def méthode paramètres procédure', { ex: 'local function nom(a, b) … end', tip: 'Le nom peut être un chemin (Module.nom) ou une méthode (Classe:nom). La case « locale » est ignorée pour ces noms.' });
b('funcs', 'return', 't', 'retourner %1', ['V:v'], 'return $V\n', 'retourner return valeur renvoyer résultat');
b('funcs', 'return0', 't', 'retourner (rien)', [], 'return\n', 'retourner return rien sortir fonction');
b('funcs', 'return2', 't', 'retourner %1 et %2', ['A:v', 'B:v'], 'return $A, $B\n', 'retourner plusieurs valeurs multiples return');
b('funcs', 'call', 's', 'appeler %1 avec %2 %3 %4 %5', ['N:path=maFonction', 'A:v?', 'B:v?', 'C:v?', 'D:v?'], (c) => c.f('N') + '(' + c.args('A', 'B', 'C', 'D') + ')\n', 'appeler fonction call exécuter lancer invoquer déclenchement', { ex: 'maFonction(a, b)' });
b('funcs', 'callv', 'e', 'résultat de %1 avec %2 %3 %4 %5', ['N:path=maFonction', 'A:v?', 'B:v?', 'C:v?', 'D:v?'], (c) => c.f('N') + '(' + c.args('A', 'B', 'C', 'D') + ')', 'résultat appel fonction valeur retour call', { ex: 'maFonction(a, b)' });
b('funcs', 'method', 's', 'appeler la méthode %2 de %1 avec %3 %4', ['O:v', 'M:id=methode', 'A:v?', 'B:v?'], (c) => {
  const p = c.prefix('O'); return (p[0] === '(' ? ';' : '') + p + ':' + c.f('M') + '(' + c.args('A', 'B') + ')\n';
}, 'méthode objet colon oop appeler classe', { ex: 'objet:methode(a, b)' });
b('funcs', 'methodv', 'e', 'résultat de la méthode %2 de %1 avec %3 %4', ['O:v', 'M:id=methode', 'A:v?', 'B:v?'], (c) => c.prefix('O') + ':' + c.f('M') + '(' + c.args('A', 'B') + ')', 'méthode objet résultat colon oop classe', { ex: 'objet:methode(a, b)' });
b('funcs', 'anon', 'e', 'fonction anonyme ( %1 ) %2', ['P:params=a', 'DO:s'], (c) => 'function(' + c.f('P') + ')\n' + c.s('DO') + 'end', 'fonction anonyme lambda closure fermeture callback function', { ex: 'function(a) … end', tip: 'Fonction sans nom. Si elle utilise des variables locales extérieures, c’est une closure (fermeture).' });
b('funcs', 'invoke', 'e', 'résultat de la fonction %1 avec %2 %3', ['F:v', 'A:v?', 'B:v?'], (c) => c.prefix('F') + '(' + c.args('A', 'B') + ')', 'exécuter appeler fonction valeur variable résultat call', { ex: 'f(a, b)' });
b('funcs', 'invokes', 's', 'exécuter la fonction %1 avec %2 %3', ['F:v', 'A:v?', 'B:v?'], (c) => {
  const p = c.prefix('F'); return (p[0] === '(' ? ';' : '') + p + '(' + c.args('A', 'B') + ')\n';
}, 'exécuter appeler fonction variable callback call', { ex: 'f(a, b)' });
b('funcs', 'select', 'e', 'arguments à partir du n° %1 (...)', ['N:v=1'], 'select($N, ...)', 'select argument variable vararg n-ième');
b('funcs', 'nargs', 'e', 'nombre d’arguments (...)', [], 'select("#", ...)', 'nombre arguments variables vararg compter select');

// ───────────── Texte ─────────────
bi('text', 'text', 'text', 'texte (chaîne)', 'texte chaîne string guillemets message mot phrase');
b('text', 'join', 'e', 'assembler %1 et %2', ['A:v="Bonjour "', 'B:v="monde"'], '$A .. $B', 'assembler concaténer joindre concat texte ..', { o: 'CONCATENATION', i: 'CONCATENATION' });
b('text', 'len', 'e', 'longueur du texte %1', ['A:v="Bonjour"'], '#$A', 'longueur taille length len nombre caractères', { o: 'UNARY', i: 'UNARY' });
b('text', 'upper', 'e', 'majuscules %1', ['A:v="Bonjour"'], 'string.upper($A)', 'majuscules upper maj casse');
b('text', 'lower', 'e', 'minuscules %1', ['A:v="Bonjour"'], 'string.lower($A)', 'minuscules lower min casse');
b('text', 'rep', 'e', 'répéter le texte %1 %2 fois', ['A:v="ab"', 'N:v=3'], 'string.rep($A, $N)', 'répéter rep texte multiplier');
b('text', 'reverse', 'e', 'inverser le texte %1', ['A:v="Bonjour"'], 'string.reverse($A)', 'inverser reverse miroir retourner');
b('text', 'substr', 'e', 'extraire de %1 du caractère %2 au caractère %3', ['A:v="Bonjour"', 'B:v=1', 'C:v=3'], 'string.sub($A, $B, $C)', 'extraire sous-chaîne partie texte sub substring couper tranche');
b('text', 'find', 'e', 'position de %2 dans %1', ['A:v="Bonjour"', 'B:v="jou"'], 'string.find($A, $B)', 'position trouver chercher find indice index recherche');
b('text', 'match', 'e', 'extraire de %1 le motif %2', ['A:v="a1b2"', 'B:v="%d+"'], 'string.match($A, $B)', 'motif pattern match extraire expression régulière');
b('text', 'gmatch', 'e', 'tous les motifs %2 de %1 (itérateur)', ['A:v="a1b2"', 'B:v="%d+"'], 'string.gmatch($A, $B)', 'motif pattern gmatch itérateur tous parcourir', { also: 'iter' });
b('text', 'gsub', 'e', 'remplacer %2 par %3 dans %1', ['A:v="Bonjour"', 'B:v="o"', 'C:v="0"'], '(string.gsub($A, $B, $C))', 'remplacer replace gsub substitution texte changer', { o: 'ATOMIC', tip: 'Le 2e argument est un motif Lua (pas du texte brut) : % échappe les caractères spéciaux. Seul le texte résultant est conservé.' });
b('text', 'format', 'e', 'formater %1 avec %2 %3 %4', ['F:v="Score : %d"', 'A:v=10', 'B:v?', 'C:v?'], (c) => 'string.format(' + c.args('F', 'A', 'B', 'C') + ')', 'formater format printf sprintf texte nombre', { ex: 'string.format("Score : %d", n)' });
b('text', 'byte', 'e', 'code du caractère %2 de %1', ['A:v="A"', 'B:v=1'], 'string.byte($A, $B)', 'code ascii byte caractère octet');
b('text', 'char', 'e', 'caractère de code %1', ['A:v=65'], 'string.char($A)', 'caractère char code ascii');
b('text', 'tostr', 'e', 'convertir %1 en texte', ['A:v=1'], 'tostring($A)', 'convertir texte chaîne tostring string');
b('text', 'tonum', 'e', 'convertir %1 en nombre', ['A:v="42"'], 'tonumber($A)', 'convertir nombre tonumber number entier');
b('text', 'tonumb', 'e', 'convertir %1 en nombre en base %2', ['A:v="ff"', 'B:v=16'], 'tonumber($A, $B)', 'convertir nombre base binaire hexadécimal tonumber');
b('text', 'nl', 'e', 'saut de ligne', [], '"\\n"', 'saut ligne retour newline \\n', { o: 'ATOMIC' });
b('text', 'ulen', 'e', 'nombre de caractères UTF-8 de %1', ['A:v="é"'], 'utf8.len($A)', 'utf8 unicode longueur caractères accents', { v: N3 });
b('text', 'uchar', 'e', 'caractère UTF-8 de code %1', ['A:v=233'], 'utf8.char($A)', 'utf8 unicode caractère code', { v: N3 });

// ───────────── Tables ─────────────
b('tables', 'empty', 'e', 'table vide {}', [], '{}', 'table vide créer nouvelle tableau array dictionnaire', { o: 'HIGH' });
bi('tables', 'lists_create_with', 'list', 'table avec éléments', 'créer table liste tableau array éléments constructeur', { extraState: { itemCount: 3 } });
b('tables', 'pair', 'e', 'clé %1 = %2', ['K:id=nom', 'V:v=0'], '$K = $V', 'clé valeur paire champ dictionnaire record', { o: 'NONE', tip: 'À glisser dans « table avec éléments » : { nom = valeur }.' });
b('tables', 'pair2', 'e', 'clé [%1] = %2', ['K:v="clé"', 'V:v=0'], '[$K] = $V', 'clé valeur paire expression dictionnaire', { o: 'NONE', tip: 'À glisser dans « table avec éléments » : { [expression] = valeur }.' });
b('tables', 'tget', 'e', 'élément %2 de la table %1', ['T:v', 'K:v=1'], (c) => c.prefix('T') + '[' + c.v('K') + ']', 'récupérer élément lire obtenir index clé get valeur table', { ex: 't[k]' });
b('tables', 'tset', 's', 'dans la table %1 mettre l’élément %2 à %3', ['T:v', 'K:v=1', 'V:v=0'], (c) => { const p = c.prefix('T'); return (p[0] === '(' ? ';' : '') + p + '[' + c.v('K') + '] = ' + c.v('V') + '\n'; }, 'modifier élément affecter changer mettre set index clé table', { ex: 't[k] = valeur' });
b('tables', 'field', 'e', 'champ %2 de %1', ['T:v', 'F:id=nom'], (c) => c.prefix('T') + '.' + c.f('F'), 'champ propriété attribut field membre récupérer', { ex: 't.nom' });
b('tables', 'setfield', 's', 'dans %1 mettre le champ %2 à %3', ['T:v', 'F:id=nom', 'V:v=0'], (c) => { const p = c.prefix('T'); return (p[0] === '(' ? ';' : '') + p + '.' + c.f('F') + ' = ' + c.v('V') + '\n'; }, 'champ propriété attribut modifier affecter membre', { ex: 't.nom = valeur' });
b('tables', 'ins', 's', 'ajouter %2 à la fin de la table %1', ['T:v', 'V:v=0'], 'table.insert($T, $V)\n', 'ajouter élément insérer push append fin table insert');
b('tables', 'insat', 's', 'insérer %3 à la position %2 de %1', ['T:v', 'P:v=1', 'V:v=0'], 'table.insert($T, $P, $V)\n', 'insérer position élément insert table');
b('tables', 'rm', 's', 'supprimer le dernier élément de %1', ['T:v'], 'table.remove($T)\n', 'supprimer retirer dernier élément pop remove table');
b('tables', 'rmat', 's', 'supprimer l’élément n° %2 de %1', ['T:v', 'P:v=1'], 'table.remove($T, $P)\n', 'supprimer retirer élément position remove table');
b('tables', 'rmv', 'e', 'retirer et obtenir le dernier élément de %1', ['T:v'], 'table.remove($T)', 'retirer obtenir dernier élément pop remove');
b('tables', 'tlen', 'e', 'longueur de la table %1', ['T:v'], '#$T', 'longueur taille nombre éléments length len count table', { o: 'UNARY', i: 'UNARY' });
b('tables', 'concat', 'e', 'joindre les éléments de %1 avec %2', ['T:v', 'S:v=", "'], 'table.concat($T, $S)', 'joindre concaténer éléments texte séparateur concat implode');
b('tables', 'sort', 's', 'trier la table %1', ['T:v'], 'table.sort($T)\n', 'trier ordonner sort table croissant');
b('tables', 'sortf', 's', 'trier %1 avec la fonction de comparaison %2', ['T:v', 'F:v'], 'table.sort($T, $F)\n', 'trier ordonner sort comparaison fonction personnalisé');
b('tables', 'isempty', 'e', 'la table %1 est vide', ['T:v'], '(next($T) == nil)', 'vide empty table test', { out: 'Boolean', o: 'ATOMIC' });
b('tables', 'unpack', 'e', 'déplier la table %1', ['T:v'], (c) => (c.n >= 52 && !c.jit ? 'table.unpack(' : 'unpack(') + c.v('T') + ')', 'déplier unpack valeurs table', { ex: 'table.unpack(t)  ·  unpack(t) (5.1/LuaJIT)' });
b('tables', 'pack', 'e', 'empaqueter %1 %2 %3 dans une table', ['A:v=1', 'B:v?', 'C:v?'], (c) => 'table.pack(' + c.args('A', 'B', 'C') + ')', 'empaqueter pack arguments table', { v: N2, ex: 'table.pack(a, b, c)' });
b('tables', 'move', 's', 'copier de %2 à %3 de la table %1 vers la position %4', ['T:v', 'A:v=1', 'B:v=2', 'C:v=3'], 'table.move($T, $A, $B, $C)\n', 'copier déplacer move table plage', { v: N3 });

// ───────────── Itérateurs ─────────────
b('iter', 'pairs', 'e', 'toutes les paires de %1 (pairs)', ['T:v'], 'pairs($T)', 'pairs paires parcourir table itérateur dictionnaire');
b('iter', 'ipairs', 'e', 'éléments indexés de %1 (ipairs)', ['T:v'], 'ipairs($T)', 'ipairs liste indexé parcourir table itérateur tableau');
b('iter', 'next', 'e', 'élément suivant de %1 après la clé %2', ['T:v', 'K:v?'], (c) => 'next(' + c.args('T', 'K') + ')', 'next suivant prochain itérateur clé', { ex: 'next(t, k)' });
b('iter', 'lines', 'e', 'lignes du fichier %1', ['P:v="fichier.txt"'], 'io.lines($P)', 'lignes fichier lines itérateur lire', { no: 'luau' });

// ───────────── Entrées / Sorties ─────────────
b('io', 'print', 's', 'afficher %1 dans la console', ['V:v="Bonjour"'], 'print($V)\n', 'afficher print console écrire sortie imprimer log message');
b('io', 'print2', 's', 'afficher %1 et %2 dans la console', ['A:v="a"', 'B:v="b"'], 'print($A, $B)\n', 'afficher print console deux valeurs plusieurs');
b('io', 'write', 's', 'écrire %1 (sans retour à la ligne)', ['V:v="texte"'], 'io.write($V)\n', 'écrire write sortie sans retour ligne', { no: 'luau' });
b('io', 'read', 'e', 'lire une entrée (%1)', ['F:dd=l|n|a|L'], (c) => 'io.read("' + rf(c, c.f('F')) + '")', 'lire entrée read saisie clavier input utilisateur stdin', { no: 'luau', ex: 'io.read("l")  ·  l = ligne, n = nombre, a = tout' });
b('io', 'err', 's', 'afficher l’erreur %1', ['V:v="problème"'], 'io.stderr:write("[ERREUR] ", tostring($V), "\\n")\n', 'afficher erreur error stderr message sortie', { no: 'luau' });
b('io', 'warn', 's', 'afficher l’avertissement %1', ['V:v="attention"'], (c) => c.n >= 54 || c.luau ? 'warn(' + c.v('V') + ')\n' : 'io.stderr:write("[AVERTISSEMENT] ", tostring(' + c.v('V') + '), "\\n")\n', 'afficher avertissement warning warn alerte attention', { ex: 'warn(msg)  (5.4)  ·  io.stderr:write(…)' });
b('io', 'open', 'e', 'ouvrir le fichier %1 en mode %2', ['P:v="fichier.txt"', 'M:dd=r|w|a|rb|wb|r+'], 'io.open($P, "$M")', 'ouvrir fichier open lire écrire', { no: 'luau' });
b('io', 'fread', 'e', 'lire (%2) dans le fichier %1', ['F:v', 'M:dd=l|n|a|L'], (c) => c.prefix('F') + ':read("' + rf(c, c.f('M')) + '")', 'lire fichier read contenu', { no: 'luau', ex: 'f:read("l")' });
b('io', 'fwrite', 's', 'écrire %2 dans le fichier %1', ['F:v', 'V:v="texte"'], (c) => { const p = c.prefix('F'); return (p[0] === '(' ? ';' : '') + p + ':write(' + c.v('V') + ')\n'; }, 'écrire fichier write', { no: 'luau', ex: 'f:write(texte)' });
b('io', 'fclose', 's', 'fermer le fichier %1', ['F:v'], (c) => { const p = c.prefix('F'); return (p[0] === '(' ? ';' : '') + p + ':close()\n'; }, 'fermer fichier close', { no: 'luau', ex: 'f:close()' });

// ───────────── Modules ─────────────
b('modules', 'require', 'e', 'importer le module %1', ['M:str=json'], 'require($M)', 'importer require module bibliothèque charger import', { no: 'luau' });
b('modules', 'requirel', 's', 'importer le module %2 dans la variable %1', ['N:id=json', 'M:str=json'], 'local $N = require($M)\n', 'importer require local module bibliothèque utiliser', { no: 'luau' });
b('modules', 'module', 's', 'créer le module %1 %2', ['N:id=M', 'DO:s'], 'local $N = {}\n$DOreturn $N\n', 'créer module return table bibliothèque exporter', { tip: 'Déclare une table, exécute le contenu puis la retourne : c’est le fichier d’un module. Ajoute des fonctions « fonction M.nom(…) » à l’intérieur.' });
b('modules', 'path', 's', 'ajouter le chemin %1 à package.path', ['P:v="./?.lua"'], 'package.path = package.path .. ";" .. $P\n', 'chemin package path recherche modules', { no: 'luau' });
b('modules', 'loaded', 'e', 'module déjà chargé %1', ['N:v="json"'], 'package.loaded[$N]', 'package loaded module chargé', { no: 'luau' });

// ───────────── Temps ─────────────
b('time', 'wait', 's', 'attendre %1 secondes', ['A:v=1'], 'do local _t = os.clock() while os.clock() - _t < $A do end end\n', 'attendre pause sleep délai wait temps secondes patienter', { no: 'luau', tip: 'Lua n’a pas de fonction sleep : ce bloc fait une attente active avec os.clock() (bloque le script et consomme du CPU).' });
b('time', 'time', 'e', 'heure actuelle (secondes depuis 1970)', [], 'os.time()', 'temps heure timestamp actuel now maintenant');
b('time', 'clock', 'e', 'temps CPU du programme (secondes)', [], 'os.clock()', 'clock cpu temps programme durée');
b('time', 'date', 'e', 'date formatée %1', ['F:v="%Y-%m-%d %H:%M:%S"'], 'os.date($F)', 'date heure format strftime formater');
b('time', 'diff', 'e', 'secondes entre %2 et %1', ['A:v', 'B:v'], 'os.difftime($A, $B)', 'différence temps secondes difftime écart');
b('time', 'sw', 's', 'démarrer le chronomètre %1', ['N:id=chrono'], 'local $N = os.clock()\n', 'chronomètre timer démarrer start stopwatch');
b('time', 'sw_get', 'e', 'temps écoulé du chronomètre %1 (secondes)', ['N:id=chrono'], '(os.clock() - $N)', 'chronomètre écoulé elapsed durée timer', { o: 'ATOMIC' });

// ───────────── Coroutines ─────────────
b('coro', 'create', 'e', 'créer une coroutine à partir de %1', ['F:v'], 'coroutine.create($F)', 'coroutine créer create thread tâche');
b('coro', 'wrap', 'e', 'coroutine appelable à partir de %1', ['F:v'], 'coroutine.wrap($F)', 'coroutine wrap générateur appelable');
b('coro', 'resume', 'e', 'reprendre la coroutine %1 avec %2 %3', ['C:v', 'A:v?', 'B:v?'], (c) => 'coroutine.resume(' + c.args('C', 'A', 'B') + ')', 'reprendre resume coroutine démarrer relancer', { ex: 'coroutine.resume(co, a, b)' });
b('coro', 'resumel', 's', 'local %1 , %2 = reprendre la coroutine %3 avec %4', ['OK:id=ok', 'R:id=valeur', 'C:v', 'A:v?'], (c) => 'local ' + c.f('OK') + ', ' + c.f('R') + ' = coroutine.resume(' + c.args('C', 'A') + ')\n', 'reprendre resume coroutine résultat succès', { ex: 'local ok, valeur = coroutine.resume(co, a)' });
b('coro', 'yield', 's', 'suspendre la coroutine (yield) en renvoyant %1', ['A:v?'], (c) => 'coroutine.yield(' + c.args('A') + ')\n', 'suspendre yield coroutine pause céder', { ex: 'coroutine.yield(valeur)' });
b('coro', 'yielde', 'e', 'suspendre (yield) %1 et obtenir la valeur de reprise', ['A:v?'], (c) => 'coroutine.yield(' + c.args('A') + ')', 'suspendre yield coroutine valeur reprise', { ex: 'coroutine.yield(valeur)' });
b('coro', 'status', 'e', 'état de la coroutine %1', ['C:v'], 'coroutine.status($C)', 'état status coroutine suspended running dead');
b('coro', 'running', 'e', 'coroutine en cours d’exécution', [], 'coroutine.running()', 'coroutine courante running en cours');
b('coro', 'yieldable', 'e', 'on peut suspendre ici ?', [], 'coroutine.isyieldable()', 'isyieldable suspendre coroutine possible', { out: 'Boolean', v: N3 });
b('coro', 'close', 'e', 'fermer la coroutine %1', ['C:v'], 'coroutine.close($C)', 'fermer close coroutine terminer', { v: N4 });

// ───────────── Métatables ─────────────
b('meta', 'class', 's', 'créer la classe %1 (modèle objet)', ['N:id=Classe'], 'local $N = {}\n$N.__index = $N\n', 'classe class oop objet orienté héritage prototype modèle', { tip: 'Idiome Lua de la programmation orientée objet : une table + __index qui pointe sur elle-même.' });
b('meta', 'mset', 's', 'définir la métatable de %1 avec %2', ['T:v', 'M:v'], 'setmetatable($T, $M)\n', 'métatable setmetatable définir objet classe');
b('meta', 'sete', 'e', '%1 avec la métatable %2', ['T:v', 'M:v'], 'setmetatable($T, $M)', 'métatable setmetatable objet classe instance héritage');
b('meta', 'mget', 'e', 'métatable de %1', ['T:v'], 'getmetatable($T)', 'métatable getmetatable lire');
b('meta', 'metafield', 's', 'métaméthode %1 de la table %2 = %3', ['E:dd=__index|__newindex|__call|__tostring|__len|__eq|__lt|__le|__concat|__unm|__add|__sub|__mul|__div|__mod|__pow|__idiv|__close|__gc|__mode|__metatable|__pairs', 'T:v', 'V:v'], (c) => { const p = c.prefix('T'); return (p[0] === '(' ? ';' : '') + p + '.' + c.f('E') + ' = ' + c.v('V') + '\n'; }, 'métaméthode metamethod index newindex call tostring add eq lt concat opérateur surcharge', { ex: 'mt.__index = valeur', tip: 'Certaines métaméthodes dépendent de la version : __idiv (5.3+), __close (5.4), __pairs (5.2+, supprimée en 5.4).' });
b('meta', 'rawget', 'e', 'lecture brute de %2 dans %1 (rawget)', ['T:v', 'K:v'], 'rawget($T, $K)', 'rawget brut sans métatable lire');
b('meta', 'rawset', 's', 'écriture brute de %2 = %3 dans %1 (rawset)', ['T:v', 'K:v', 'V:v'], 'rawset($T, $K, $V)\n', 'rawset brut sans métatable écrire');
b('meta', 'rawequal', 'e', '%1 et %2 sont identiques (rawequal)', ['A:v', 'B:v'], 'rawequal($A, $B)', 'rawequal identique brut égalité', { out: 'Boolean' });
b('meta', 'rawlen', 'e', 'longueur brute de %1 (rawlen)', ['T:v'], 'rawlen($T)', 'rawlen longueur brute', { v: N2 });

// ───────────── Gestion des erreurs ─────────────
b('errors', 'try', 's', 'essayer %1 en cas d’erreur (%2) faire %3', ['TR:s', 'E:id=err', 'CA:s'], 'local _ok, $E = pcall(function()\n$TRend)\nif not _ok then\n$CAend\n', 'essayer try catch attraper erreur pcall exception gérer protéger', { tip: 'Utilise pcall : « return » et « break » dans la partie « essayer » s’appliquent à la fonction interne, pas au code autour.' });
b('errors', 'error', 's', 'lever l’erreur %1', ['V:v="erreur"'], 'error($V)\n', 'erreur error lever lancer throw raise exception');
b('errors', 'errorl', 's', 'lever l’erreur %1 au niveau %2', ['V:v="erreur"', 'L:v=1'], 'error($V, $L)\n', 'erreur error niveau level lever lancer');
b('errors', 'assert', 's', 'vérifier que %1 sinon erreur %2', ['C:v', 'M:v?'], (c) => 'assert(' + c.args('C', 'M') + ')\n', 'assert vérifier assertion condition garantir', { ex: 'assert(condition, message)' });
b('errors', 'pcall', 'e', 'appel protégé de %1 avec %2 %3', ['F:v', 'A:v?', 'B:v?'], (c) => 'pcall(' + c.args('F', 'A', 'B') + ')', 'pcall protégé try essayer erreur', { ex: 'pcall(f, a, b)' });
b('errors', 'xpcall', 'e', 'appel protégé de %1 avec le gestionnaire %2', ['F:v', 'H:v'], 'xpcall($F, $H)', 'xpcall protégé gestionnaire erreur traceback handler');
b('errors', 'traceback', 'e', 'trace d’appels %1', ['M:v?'], (c) => 'debug.traceback(' + c.args('M') + ')', 'traceback trace pile appels debug', { ex: 'debug.traceback(message)' });

// ───────────── Environnement ─────────────
b('env', 'g', 'e', 'table des variables globales (_G)', [], '_G', 'globales _G environnement table');
b('env', 'gget', 'e', 'variable globale nommée %1', ['N:v="score"'], '_G[$N]', 'globale _G nom dynamique lire variable');
b('env', 'gset', 's', 'définir la variable globale nommée %1 = %2', ['N:v="score"', 'V:v=0'], '_G[$N] = $V\n', 'globale _G nom dynamique définir variable');
b('env', 'version', 'e', 'version de Lua (_VERSION)', [], '_VERSION', 'version _VERSION lua');
b('env', 'envv', 'e', 'environnement courant (_ENV)', [], '_ENV', '_ENV environnement portée sandbox', { v: N2 });
b('env', 'setfenv', 's', 'définir l’environnement de la fonction %1 sur %2', ['F:v', 'E:v'], 'setfenv($F, $E)\n', 'setfenv environnement fonction sandbox', { v: O1 });
b('env', 'getfenv', 'e', 'environnement de la fonction %1', ['F:v'], 'getfenv($F)', 'getfenv environnement fonction', { v: O1 });
b('env', 'load', 'e', 'compiler le code %1 en fonction', ['S:v="return 1 + 1"'], (c) => (c.n >= 52 && !c.jit ? 'load(' : 'loadstring(') + c.v('S') + ')', 'charger compiler load loadstring code dynamique eval', { no: 'luau', ex: 'load(code)  ·  loadstring(code) (5.1/LuaJIT)' });
b('env', 'dofile', 's', 'exécuter le fichier %1', ['P:v="script.lua"'], 'dofile($P)\n', 'exécuter fichier dofile lancer script', { no: 'luau' });
b('env', 'gc', 'e', 'ramasse-miettes : %1', ['O:dd=count|collect|step|stop|restart'], 'collectgarbage("$O")', 'ramasse-miettes mémoire garbage collectgarbage gc count', { no: 'luau' });
b('env', 'gcs', 's', 'lancer le ramasse-miettes : %1', ['O:dd=collect|step|stop|restart'], 'collectgarbage("$O")\n', 'ramasse-miettes mémoire garbage collectgarbage gc libérer', { no: 'luau' });
b('env', 'getenv', 'e', 'variable d’environnement système %1', ['N:v="HOME"'], 'os.getenv($N)', 'variable environnement système getenv os', { no: 'luau' });
b('env', 'exit', 't', 'quitter le programme (code %1)', ['C:v=0'], 'os.exit($C)\n', 'quitter exit arrêter terminer programme', { no: 'luau' });

// ───────────── Avancé ─────────────
b('adv', 'raw', 's', 'instruction Lua : %1', ['X:ml=print("Salut")'], '$X\n', 'code brut raw instruction lua avancé écrire manuel libre', { tip: 'Écris n’importe quelle instruction Lua. Le code est inséré tel quel.' });
b('adv', 'rawe', 'e', 'expression Lua : %1', ['X:txt=1 + 1'], '$X', 'expression brute raw lua avancé écrire manuel libre', { o: 'NONE', tip: 'Écris n’importe quelle expression Lua. Le code est inséré tel quel.' });
b('adv', 'comment', 's', 'commentaire : %1', ['T:txt=note'], '-- $T\n', 'commentaire note remarque comment documenter');
