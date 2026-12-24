// Tests du module Roblox (Luau) : logique pure, sans navigateur ni Blockly
import assert from 'node:assert/strict';
import { SPECS as LUA } from '../src/languages/lua/blocks.ts';
import { RBX_SPECS } from '../src/languages/roblox/blocks.ts';
import { ROBLOX_CATS } from '../src/languages/roblox/categories.ts';
import { lintLua } from '../src/languages/lua/lint.ts';
import { render } from '../src/languages/lua/render.ts';
import type { Io } from '../src/languages/lua/render.ts';
import { VERSIONS, VN, supports } from '../src/languages/lua/versions.ts';
import { searchSpecs } from '../src/core/search.ts';
import { buildToolbox } from '../src/core/toolbox.ts';
import { STARTER, STARTER_ROBLOX } from '../src/storage.ts';
import type { LanguageModule, Spec } from '../src/languages/types.ts';

const ALL: Spec[] = [...RBX_SPECS, ...LUA];
const lang = { categories: ROBLOX_CATS, specs: ALL, supports, versions: [{ id: 'luau', label: 'Luau' }] } as unknown as LanguageModule;
let passed = 0;
const ok = (c: unknown, m: string) => { assert.ok(c, m); passed++; };
const eq = (a: unknown, b: unknown, m: string) => { assert.equal(a, b, m); passed++; };
const LUAU = { n: VN.luau, jit: false, luau: true };

// ── 1. Cohérence ──
const types = new Set<string>();
for (const s of ALL) {
  ok(ROBLOX_CATS.some((c) => c.id === s.cat), `${s.id} : catégorie inconnue ${s.cat}`);
  if (s.also) ok(ROBLOX_CATS.some((c) => c.id === s.also), `${s.id} : 'also' inconnu`);
  if (s.bt) continue;
  ok(!types.has(s.type), `type en double : ${s.type}`); types.add(s.type);
  const refs = [...s.msg.matchAll(/%(\d+)/g)].map((m) => +m[1]).sort((a, b) => a - b);
  assert.deepEqual(refs, s.args.map((_, i) => i + 1), `${s.id} : placeholders`); passed++;
  eq(new Set(s.args.map((a) => a.n)).size, s.args.length, `${s.id} : arguments en double`);
  if (typeof s.lua === 'string') for (const m of s.lua.matchAll(/\$([A-Z][A-Z0-9_]*)/g)) ok(s.args.some((a) => a.n === m[1]), `${s.id} : $${m[1]} inconnu`);
  for (const a of s.args) if (a.t === 'dd') ok((a.def ?? '').includes('|'), `${s.id} : menu ${a.n} sans options`);
}
ok(RBX_SPECS.length > 150, `bibliothèque Roblox : ${RBX_SPECS.length} blocs`);
for (const s of RBX_SPECS) ok(s.type.startsWith('rbx_'), `${s.id} : préfixe rbx_`);
for (const s of LUA) ok(!s.type.startsWith('rbx_'), `${s.id} : un bloc Lua ne doit pas avoir le préfixe rbx_`);

// ── 2. Chaque bloc disponible en Luau produit du Luau structurellement valide ──
const fakeIo = (s: Spec): Io => ({
  value: () => '1',
  stmt: () => '  x = 1\n',
  field: (n) => { const a = s.args.find((x) => x.n === n)!; return a.t === 'loc' ? 'TRUE' : a.t === 'dd' ? a.def!.split('|')[0] : (a.def ?? 'x').replace(/^"|"$/g, ''); },
  label: () => 'continue_1',
  empty: () => { throw new Error(`${s.id}: entrée vide inattendue`); },
});
let rendered = 0;
for (const s of ALL) {
  if (s.bt || !supports(s, 'luau')) continue;
  const code = render(s, fakeIo(s), LUAU);
  const src = s.kind === 'e' ? `local _ = ${code}\n` : code;
  ok(s.kind === 'e' || code.endsWith('\n'), `${s.id} : instruction sans saut de ligne final`);
  ok(!/\$[A-Z]/.test(code), `${s.id} : variable de gabarit non remplacée : ${code}`);
  const errs = lintLua(src, 'luau').filter(() => !['vararg', 'select', 'nargs'].includes(s.id));
  assert.deepEqual(errs, [], `${s.id} : ${JSON.stringify(errs)}\n${src}`); passed++;
  rendered++;
}

// ── 3. Ce qui n'existe pas en Luau n'est pas proposé ──
const luauIds = new Set(ALL.filter((s) => !s.bt && supports(s, 'luau')).map((s) => s.type));
for (const t of ['lua_goto', 'lua_label', 'lua_continue', 'lua_const', 'lua_close', 'lua_bit', 'lua_write', 'lua_read', 'lua_err', 'lua_open', 'lua_lines',
  'lua_require', 'lua_requirel', 'lua_path', 'lua_wait', 'lua_on', 'lua_emit', 'lua_dofile', 'lua_load', 'lua_getenv', 'lua_exit', 'lua_gc'])
  ok(!luauIds.has(t), `${t} ne doit pas être proposé en Luau`);
for (const t of ['lua_local', 'lua_print', 'lua_def', 'lua_try', 'lua_each', 'lua_idiv', 'lua_unpack', 'lua_warn', 'rbx_continue', 'rbx_compound'])
  ok(luauIds.has(t), `${t} doit être proposé en Luau`);

// ── 4. Exemples exacts ──
const io = (vals: Record<string, string>, fields: Record<string, string> = {}, body = ''): Io => ({
  value: (n) => vals[n] ?? '', stmt: () => body, field: (n) => fields[n] ?? '', label: () => 'continue_1', empty: () => {},
});
const by = (id: string) => ALL.find((s) => s.id === id)!;
const R = (id: string, vals: Record<string, string>, fields: Record<string, string> = {}, body = '') => render(by(id), io(vals, fields, body), LUAU);
eq(R('pp_new', { PAR: 'script.Parent', A: '"Ouvrir"', T: '"Porte"', H: '0', D: '10' }, { N: 'prompt' }),
  'local prompt = Instance.new("ProximityPrompt")\nprompt.ActionText = "Ouvrir"\nprompt.ObjectText = "Porte"\nprompt.HoldDuration = 0\nprompt.MaxActivationDistance = 10\nprompt.Parent = script.Parent\n', 'ProximityPrompt');
eq(R('pp_triggered', { O: 'prompt' }, { P: 'player' }, '  print(player.Name)\n'), 'prompt.Triggered:Connect(function(player)\n  print(player.Name)\nend)\n', 'Triggered');
eq(R('pps_triggered', {}, { P: 'prompt, player' }, '  x()\n'), 'game:GetService("ProximityPromptService").PromptTriggered:Connect(function(prompt, player)\n  x()\nend)\n', 'PromptTriggered global');
eq(R('pa', {}, { P: 'player' }, '  x()\n'), 'game:GetService("Players").PlayerAdded:Connect(function(player)\n  x()\nend)\n', 'PlayerAdded');
eq(R('touched', { O: 'script.Parent' }, { P: 'otherPart' }, '  x()\n'), 'script.Parent.Touched:Connect(function(otherPart)\n  x()\nend)\n', 'Touched');
eq(R('touched', { O: 'f()' }, { P: 'hit' }, '  x()\n').startsWith(';(f()).Touched'), true, 'receveur entre parenthèses → point-virgule de sécurité');
eq(R('on', { O: 'btn' }, { E: 'MouseButton1Click', P: '' }, '  x()\n'), 'btn.MouseButton1Click:Connect(function()\n  x()\nend)\n', 'événement générique');
eq(R('on_store', { O: 'p' }, { E: 'Touched', P: 'hit', C: 'conn' }, '  x()\n'), 'local conn = p.Touched:Connect(function(hit)\n  x()\nend)\n', 'connexion gardée');
eq(R('get', { O: 'part' }, { P: 'Position.X' }), 'part.Position.X', 'propriété');
eq(R('set', { O: 'part', V: '5' }, { P: 'Transparency' }), 'part.Transparency = 5\n', 'modifier une propriété');
eq(R('newl', { PAR: 'workspace' }, { C: 'Part', N: 'p' }), 'local p = Instance.new("Part")\np.Parent = workspace\n', 'créer un objet avec parent');
eq(R('newl', { PAR: '' }, { C: 'Part', N: 'p' }), 'local p = Instance.new("Part")\n', 'créer un objet sans parent');
eq(R('child', { O: 'workspace', N: '"Door"' }), 'workspace:FindFirstChild("Door")', 'FindFirstChild');
eq(R('wait_child', { O: 'char', N: '"Humanoid"', T: '' }), 'char:WaitForChild("Humanoid")', 'WaitForChild sans délai');
eq(R('wait_child', { O: 'char', N: '"Humanoid"', T: '5' }), 'char:WaitForChild("Humanoid", 5)', 'WaitForChild avec délai');
eq(R('destroy', { O: 'part' }), 'part:Destroy()\n', 'Destroy');
eq(R('v3', { X: '1', Y: '2', Z: '3' }), 'Vector3.new(1, 2, 3)', 'Vector3');
eq(R('c3rgb', { R: '255', G: '0', B: '0' }), 'Color3.fromRGB(255, 0, 0)', 'Color3');
eq(R('tinfo', { T: '2' }, { S: 'Quad', D: 'Out' }), 'TweenInfo.new(2, Enum.EasingStyle.Quad, Enum.EasingDirection.Out)', 'TweenInfo');
eq(R('tween', { O: 'part', G: 'goals', T: '1' }, { S: 'Linear', D: 'In' }),
  'game:GetService("TweenService"):Create(part, TweenInfo.new(1, Enum.EasingStyle.Linear, Enum.EasingDirection.In), goals):Play()\n', 'Tween');
eq(R('ray', { O: 'o', D: 'd', P: '' }), 'workspace:Raycast(o, d)', 'Raycast sans paramètres');
eq(R('ray', { O: 'o', D: 'd', P: 'rp' }), 'workspace:Raycast(o, d, rp)', 'Raycast avec paramètres');
eq(R('fire_server', { O: 'remote', A: '"hi"', B: '' }), 'remote:FireServer("hi")\n', 'FireServer');
eq(R('fire_client', { O: 'remote', P: 'player', A: '1', B: '' }), 'remote:FireClient(player, 1)\n', 'FireClient');
eq(R('wait', { A: '2' }), 'task.wait(2)\n', 'task.wait');
eq(R('spawn', {}, {}, '  x()\n'), 'task.spawn(function()\n  x()\nend)\n', 'task.spawn');
eq(R('delay', { T: '3' }, {}, '  x()\n'), 'task.delay(3, function()\n  x()\nend)\n', 'task.delay');
eq(R('every', { T: '1' }, {}, '  x()\n'), 'while true do\n  x()\n  task.wait(1)\nend\n', 'toutes les N secondes');
eq(R('compound', { V: '1' }, { N: 'score', OP: '+=' }), 'score += 1\n', 'affectation composée');
eq(R('compound', { V: '"x"' }, { N: 's', OP: '..=' }), 's ..= "x"\n', 'concaténation composée');
eq(R('ifexpr', { C: 'a > b', A: 'a', B: 'b' }), '(if a > b then a else b)', 'if-expression');
eq(R('interp', {}, { T: 'Bonjour {nom} !' }), '`Bonjour {nom} !`', 'texte interpolé');
eq(R('typed_local', { V: '5' }, { N: 'x', T: 'number' }), 'local x: number = 5\n', 'variable typée');
eq(R('typedef', {}, { N: 'Point', T: '{ x: number }' }), 'type Point = { x: number }\n', 'alias de type');
eq(R('strict', {}, { M: 'strict' }), '--!strict\n', 'mode strict');
eq(R('cast', { V: 'x' }, { T: 'string' }), '(x :: string)', 'cast');
eq(R('continue', {}), 'continue\n', 'continue natif');
eq(R('fdef_typed', {}, { N: 'add', P: 'a: number, b: number', R: 'number', L: 'TRUE' }, '  return a + b\n'), 'local function add(a: number, b: number): number\n  return a + b\nend\n', 'fonction typée');
eq(R('fdef_typed', {}, { N: 'f', P: '', R: '', L: 'TRUE' }), 'local function f()\nend\n', 'fonction typée sans retour');
eq(R('forgen', { T: 't' }, { K: 'k', V: 'v' }, '  x()\n'), 'for k, v in t do\n  x()\nend\n', 'itération généralisée');
eq(R('bit32', { A: 'a', B: 'b' }, { OP: 'band' }), 'bit32.band(a, b)', 'bit32');
eq(R('tfind', { T: 't', V: 'v' }), 'table.find(t, v)', 'table.find');
eq(R('ds_set', { O: 'store', K: '"k"', V: '1' }), 'store:SetAsync("k", 1)\n', 'DataStore SetAsync');
eq(R('service', {}, { S: 'Players' }), 'game:GetService("Players")', 'service');
eq(R('svc_local', {}, { S: 'RunService', N: 'RunService' }), 'local RunService = game:GetService("RunService")\n', 'service local');
// blocs Lua partagés, rendus en Luau
eq(render(by('idiv'), io({ A: 'a', B: 'b' }), LUAU), 'a // b', 'division entière native');
eq(render(by('unpack'), io({ T: 't' }), LUAU), 'table.unpack(t)', 'table.unpack');
eq(render(by('warn'), io({ V: 'm' }), LUAU), 'warn(m)\n', 'warn');
eq(render(by('atan2'), io({ Y: 'y', X: 'x' }), LUAU), 'math.atan2(y, x)', 'atan2 Luau');
eq(render(LUA.find((s) => s.id === 'local')!, io({ V: '1' }, { N: 'x' }), LUAU), 'local x = 1\n', 'variable locale');
eq(R('local', {}), 'game:GetService("Players").LocalPlayer', 'joueur local (bloc Roblox)');

// ── 5. Recherche ──
const names = (q: string) => searchSpecs(lang, q, 'luau').map((s) => s.id);
for (const id of ['pp_new', 'pp_triggered', 'pps_triggered', 'pp_set', 'pp_get']) ok(names('proximity').includes(id), `« proximity » → ${id}`);
ok(names('prompt').length >= 6, 'prompt');
ok(names('touched').includes('touched'), 'touched');
ok(names('remote').includes('fire_server') && names('remote').includes('on_server'), 'remote');
ok(names('datastore').includes('ds_get'), 'datastore');
ok(names('raycast').includes('ray'), 'raycast');
ok(names('tween').includes('tween'), 'tween');
ok(names('leaderstats').includes('leaderstat'), 'leaderstats');
ok(names('joueur').includes('pa'), 'joueur');
ok(names('afficher').includes('print'), 'afficher (cœur Luau)');
ok(names('continue').includes('continue') && names('continue').every((id) => id !== 'goto'), 'continue (Luau)');
ok(!names('goto').includes('goto'), 'goto absent en Luau');
ok(names('humanoid').length >= 5, 'humanoid');
ok(names('vector3').includes('v3'), 'vector3');
ok(names('task').includes('wait') && names('task').includes('spawn'), 'task');

// ── 6. Boîte à outils ──
const tb = buildToolbox(lang, 'luau') as any;
const catNames: string[] = tb.contents.map((c: any) => c.name);
ok(catNames.includes('ProximityPrompt & clics') && catNames.includes('Joueurs & personnages') && catNames.includes('Variables'), 'catégories Roblox + cœur Luau');
ok(!JSON.stringify(tb).includes('lua_goto'), 'pas de goto dans la boîte à outils Luau');
const partEntry = JSON.stringify(tb).match(/\{"kind":"block","type":"rbx_part_new"[\s\S]*?"inputs":\{"S":\{"block":\{"type":"rbx_v3"/);
ok(partEntry, 'valeurs par défaut imbriquées (Vector3) pour « créer une Part »');

// ── 7. Les projets d'accueil référencent de vrais blocs, champs et entrées ──
function validate(state: any, specs: Spec[], label: string) {
  const byType = new Map(specs.map((s) => [s.type, s]));
  const builtin: Record<string, { fields: string[]; inputs: string[] }> = { math_number: { fields: ['NUM'], inputs: [] }, text: { fields: ['TEXT'], inputs: [] } };
  const walk = (b: any) => {
    const s = byType.get(b.type);
    const def = s && !s.bt ? { fields: s.args.filter((a) => !['v', 's'].includes(a.t)).map((a) => a.n), inputs: s.args.filter((a) => ['v', 's'].includes(a.t)).map((a) => a.n) } : builtin[b.type];
    ok(def, `${label} : bloc inconnu ${b.type}`);
    for (const f of Object.keys(b.fields ?? {})) ok(def.fields.includes(f), `${label} : champ ${f} inexistant sur ${b.type}`);
    for (const [k, v] of Object.entries<any>(b.inputs ?? {})) { ok(def.inputs.includes(k), `${label} : entrée ${k} inexistante sur ${b.type}`); walk(v.block ?? v.shadow); }
    if (b.next) walk(b.next.block);
  };
  for (const b of state.blocks.blocks) walk(b);
}
validate(STARTER, LUA, 'projet Lua');
validate(STARTER_ROBLOX, ALL, 'projet Roblox');

console.log(`✔ Roblox : ${passed} vérifications — ${RBX_SPECS.length} blocs Roblox, ${rendered} blocs rendus et vérifiés en Luau (${ALL.filter((s) => !s.bt && supports(s, 'luau')).length} disponibles), ${ROBLOX_CATS.length} catégories`);
