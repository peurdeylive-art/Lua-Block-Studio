// Tests de la logique pure (sans navigateur ni Blockly) : npm test
import assert from 'node:assert/strict';
import { SPECS } from '../src/languages/lua/blocks.ts';
import { CATS } from '../src/languages/lua/categories.ts';
import { lintLua } from '../src/languages/lua/lint.ts';
import { render } from '../src/languages/lua/render.ts';
import type { Io } from '../src/languages/lua/render.ts';
import { VERSIONS, VN, supports } from '../src/languages/lua/versions.ts';
import { searchSpecs } from '../src/core/search.ts';
import { buildToolbox } from '../src/core/toolbox.ts';
import type { LanguageModule, Spec } from '../src/languages/types.ts';

const lang = { categories: CATS, specs: SPECS, supports, versions: VERSIONS } as unknown as LanguageModule;
let passed = 0;
const ok = (c: unknown, m: string) => { assert.ok(c, m); passed++; };
const eq = (a: unknown, b: unknown, m: string) => { assert.equal(a, b, m); passed++; };

// ── 1. Cohérence de la bibliothèque ──
const types = new Set<string>(), ids = new Set<string>();
const ORDERS = ['ATOMIC', 'HIGH', 'EXPONENTIATION', 'UNARY', 'MULTIPLICATIVE', 'ADDITIVE', 'CONCATENATION', 'RELATIONAL', 'AND', 'OR', 'NONE'];
const VER = new Set(VERSIONS.map((v) => v.id));
for (const s of SPECS) {
  ok(!ids.has(s.id), `id unique : ${s.id}`); ids.add(s.id);
  ok(CATS.some((c) => c.id === s.cat), `${s.id} : catégorie inconnue ${s.cat}`);
  if (s.also) ok(CATS.some((c) => c.id === s.also), `${s.id} : catégorie 'also' inconnue`);
  if (s.v) for (const v of s.v.split(' ')) ok(VER.has(v), `${s.id} : version inconnue ${v}`);
  if (s.o) ok(ORDERS.includes(s.o), `${s.id} : priorité 'o' inconnue`);
  if (s.i) ok(ORDERS.includes(s.i), `${s.id} : priorité 'i' inconnue`);
  if (s.bt) continue;
  ok(!types.has(s.type), `type unique : ${s.type}`); types.add(s.type);
  const refs = [...s.msg.matchAll(/%(\d+)/g)].map((m) => +m[1]);
  assert.deepEqual([...refs].sort((a, b) => a - b), s.args.map((_, i) => i + 1), `${s.id} : le texte doit référencer chaque argument %1…%${s.args.length} une seule fois`); passed++;
  eq(new Set(s.args.map((a) => a.n)).size, s.args.length, `${s.id} : noms d'arguments en double`);
  if (typeof s.lua === 'string') for (const m of s.lua.matchAll(/\$([A-Z][A-Z0-9_]*)/g)) ok(s.args.some((a) => a.n === m[1]), `${s.id} : $${m[1]} n'est pas un argument`);
  for (const a of s.args) if (a.t === 'dd') ok((a.def ?? '').includes('|'), `${s.id} : menu ${a.n} sans options`);
}

// ── 2. Chaque bloc, dans chaque version compatible, produit du Lua structurellement valide ──
const fakeIo = (s: Spec): Io => ({
  value: () => '1',
  stmt: () => '  x = 1\n',
  field: (n) => { const a = s.args.find((x) => x.n === n)!; return a.t === 'loc' ? 'TRUE' : a.t === 'dd' ? a.def!.split('|')[0] : (a.def ?? 'x').replace(/^"|"$/g, ''); },
  label: () => 'continue_1',
  empty: () => { throw new Error(`${s.id}: entrée vide inattendue`); },
});
let rendered = 0;
for (const s of SPECS) {
  if (s.bt) continue;
  for (const v of VERSIONS) {
    if (!supports(s, v.id)) continue;
    const code = render(s, fakeIo(s), { n: VN[v.id], jit: v.id === 'jit' });
    const src = s.kind === 'e' ? `local _ = ${code}\n` : code;
    ok(s.kind === 'e' || code.endsWith('\n'), `${s.id} (${v.id}) : une instruction doit finir par un saut de ligne`);
    ok(!/\$[A-Z]/.test(code), `${s.id} (${v.id}) : variable de gabarit non remplacée : ${code}`);
    const errs = lintLua(src, v.id).filter((d) => !(s.id === 'vararg' || s.id === 'select' || s.id === 'nargs'));
    assert.deepEqual(errs, [], `${s.id} (${v.id}) : ${JSON.stringify(errs)}\n${src}`); passed++;
    rendered++;
  }
}

// ── 3. Exemples exacts attendus ──
const io = (vals: Record<string, string>, fields: Record<string, string> = {}, body = ''): Io => ({
  value: (n) => vals[n] ?? '', stmt: () => body, field: (n) => fields[n] ?? '', label: () => 'continue_1', empty: () => {},
});
const by = (id: string) => SPECS.find((s) => s.id === id)!;
const R = (id: string, vals: Record<string, string>, fields: Record<string, string> = {}, v = '5.4', body = '') =>
  render(by(id), io(vals, fields, body), { n: VN[v], jit: v === 'jit' });
eq(R('local', { V: '100' }, { N: 'score' }) + R('print', { V: 'score' }), 'local score = 100\nprint(score)\n', 'exemple du cahier des charges');
eq(R('for', { A: '1', B: '10', S: '1' }, { I: 'i' }, '5.4', '  print(i)\n'), 'for i = 1, 10, 1 do\n  print(i)\nend\n', 'boucle for');
eq(R('repeat', { N: '5' }, {}, '5.4', '  x = x + 1\n'), 'for _ = 1, 5 do\n  x = x + 1\nend\n', 'répéter N fois');
eq(R('each', { T: 't' }, { K: 'k', V: 'v', P: 'pairs' }, '5.4', '  print(v)\n'), 'for k, v in pairs(t) do\n  print(v)\nend\n', 'parcourir une table');
eq(R('idiv', { A: 'a', B: 'b' }, {}, '5.4'), 'a // b', 'division entière 5.4');
eq(R('idiv', { A: 'a', B: 'b' }, {}, '5.2'), 'math.floor(a / b)', 'division entière 5.2');
eq(R('unpack', { T: 't' }, {}, '5.4'), 'table.unpack(t)', 'unpack 5.4');
eq(R('unpack', { T: 't' }, {}, 'jit'), 'unpack(t)', 'unpack LuaJIT');
eq(R('bit', { A: 'a', B: 'b' }, { OP: 'xor' }, '5.3'), '(a ~ b)', 'xor 5.3');
eq(R('bit', { A: 'a', B: 'b' }, { OP: 'and' }, '5.2'), 'bit32.band(a, b)', 'band 5.2');
eq(R('bit', { A: 'a', B: 'b' }, { OP: 'shl' }, 'jit'), 'bit.lshift(a, b)', 'lshift LuaJIT');
eq(R('load', { S: 's' }, {}, '5.1'), 'loadstring(s)', 'load 5.1');
eq(R('load', { S: 's' }, {}, '5.4'), 'load(s)', 'load 5.4');
eq(R('read', {}, { F: 'l' }, '5.1'), 'io.read("*l")', 'read 5.1');
eq(R('read', {}, { F: 'l' }, '5.4'), 'io.read("l")', 'read 5.4');
eq(R('warn', { V: 'm' }, {}, '5.4'), 'warn(m)\n', 'warn 5.4');
ok(R('warn', { V: 'm' }, {}, '5.3').startsWith('io.stderr:write('), 'warn avant 5.4');
eq(R('call', { A: 'a', B: '', C: 'c' }, { N: 'f' }), 'f(a, nil, c)\n', 'appel : trou intermédiaire → nil');
eq(R('call', { A: 'a' }, { N: 'f' }), 'f(a)\n', 'appel : arguments finaux vides supprimés');
eq(R('call', {}, { N: 'f' }), 'f()\n', 'appel sans argument');
eq(R('tget', { T: 't', K: '"a"' }), 't["a"]', 'indexation');
eq(R('tget', { T: 'f()', K: '1' }), '(f())[1]', 'préfixe entre parenthèses si nécessaire');
eq(R('def', {}, { N: 'f', P: 'a, b', L: 'TRUE' }, '5.4', '  return a\n'), 'local function f(a, b)\n  return a\nend\n', 'fonction locale');
eq(R('def', {}, { N: 'M.f', P: '', L: 'TRUE' }, '5.4'), 'function M.f()\nend\n', 'fonction de module : pas de local');
eq(R('try', {}, { E: 'err' }, '5.4', '  x()\n'), 'local _ok, err = pcall(function()\n  x()\nend)\nif not _ok then\n  x()\nend\n', 'essayer / en cas d’erreur');
eq(R('on', {}, { E: 'salut', P: 'data' }, '5.4', '  print(data)\n'), 'Events.on("salut", function(data)\n  print(data)\nend)\n', 'événement');
eq(R('continue', {}, {}, '5.4'), 'goto continue_1\n', 'continue → goto');

// ── 4. Vérificateur de syntaxe ──
const L = (c: string, v = '5.4') => lintLua(c, v);
eq(L('local score = 100\nprint(score)\n').length, 0, 'code valide');
eq(L('if x then\n  y()\nend\n').length, 0, 'if valide');
eq(L('repeat\n  x = x + 1\nuntil x > 3\n').length, 0, 'repeat/until valide');
eq(L('for i = 1, 3 do\n  print(i)\nend\n').length, 0, 'for valide');
eq(L('-- end if (((\nprint("end ( [")\nlocal s = [[ end ]]\n--[[ do ]]\n').length, 0, 'mots-clés dans commentaires et chaînes ignorés');
eq(L('if x then\n  y()\n').map((d) => d.line).join(), '1', 'end manquant → ligne du if');
eq(L('print("a"\n').length, 1, 'parenthèse non fermée');
eq(L('y()\nend\n')[0].line, 2, 'end en trop');
eq(L('repeat\n x()\nend\n').length >= 1, true, 'repeat fermé par end');
eq(L('x = "abc\ny = 1\n').length, 1, 'chaîne non fermée');
eq(L('--[[ jamais fermé\nx = 1\n').length, 1, 'commentaire long non fermé');
eq(L('goto fin\n::fin::\n', '5.1').length, 2, 'goto/étiquette refusés en 5.1');
eq(L('goto fin\n::fin::\n', '5.4').length, 0, 'goto accepté en 5.4');
eq(L('t = {1, 2\n').length, 1, 'accolade non fermée');
eq(L('local f = function()\n  return 1\nend\nprint(f())\n').length, 0, 'fonction anonyme');
eq(L('else\n').length, 1, 'else orphelin');

// ── 5. Recherche ──
const names = (q: string, v = '5.4') => searchSpecs(lang, q, v).map((s) => s.id);
eq(names('afficher')[0], 'print', '« afficher » → print en premier');
ok(names('afficher').includes('print2') && names('afficher').includes('err'), '« afficher » propose aussi les variantes');
for (const id of ['repeat', 'while', 'for', 'forin', 'each', 'until', 'forever']) ok(names('boucle').includes(id), `« boucle » → ${id}`);
ok(names('modulo').includes('mod'), 'modulo');
ok(names('evenement').includes('on'), 'sans accent');
ok(names('événement').includes('emit'), 'avec accent');
ok(names('coroutine').length >= 8, 'coroutine');
ok(names('afficer').includes('print'), 'tolère une faute de frappe');
ok(names('metatable').includes('mset'), 'métatable');
ok(names('string.format').includes('format'), 'recherche par code Lua');
ok(names('pcall').includes('pcall') && names('pcall').includes('try'), 'pcall');
ok(names('continue', '5.4').includes('continue'), 'continue en 5.4');
ok(!names('continue', '5.1').includes('continue'), 'continue absent en 5.1');
ok(names('si').length > 0, 'requête courte');
eq(names('zzzzqqqq').length, 0, 'aucun résultat');

// ── 6. Boîte à outils ──
const tb = buildToolbox(lang, '5.4') as any;
eq(tb.contents.length, CATS.length, 'toutes les catégories présentes en 5.4');
const tb51 = buildToolbox(lang, '5.1') as any;
const all51 = JSON.stringify(tb51);
ok(!all51.includes('lua_continue') && !all51.includes('lua_const'), 'blocs 5.2+/5.4 retirés en 5.1');
const withSearch = buildToolbox(lang, '5.4', searchSpecs(lang, 'afficher', '5.4')) as any;
ok(withSearch.contents[0].name.startsWith('Résultats'), 'catégorie de résultats en tête');
const printEntry = JSON.stringify(tb).match(/\{"kind":"block","type":"lua_print"[^}]*}[^}]*}[^}]*}/);
ok(printEntry && printEntry[0].includes('Bonjour'), 'valeur par défaut « Bonjour » (bloc fantôme)');

console.log(`✔ ${passed} vérifications — ${SPECS.length} blocs (${SPECS.filter((s) => !s.bt).length} personnalisés), ${rendered} rendus version par version, ${CATS.length} catégories`);
