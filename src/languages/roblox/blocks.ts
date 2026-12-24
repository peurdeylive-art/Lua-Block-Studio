import { dsl } from '../../core/dsl.ts';
import type { Spec } from '../types.ts';

/*
 * Blocs Roblox (Luau). Même principe que Lua : une ligne = un bloc = une vraie construction Luau / API Roblox.
 * Les noms de services, classes, propriétés, méthodes et événements ont été vérifiés dans la documentation Roblox.
 * Pour tout ce qui n'a pas de bloc dédié, les blocs génériques (propriété, méthode, événement, Enum, service ou classe
 * par son nom) permettent d'atteindre n'importe quel membre de l'API.
 */
export const RBX_SPECS: Spec[] = [];
const { b } = dsl('rbx_', RBX_SPECS);

const SERVICES = 'Players|Workspace|ReplicatedStorage|ServerStorage|ServerScriptService|ReplicatedFirst|StarterGui|StarterPack|StarterPlayer|Lighting|SoundService|RunService|UserInputService|TweenService|ContextActionService|CollectionService|DataStoreService|MarketplaceService|TeleportService|HttpService|Debris|TextService|PathfindingService|PhysicsService|ProximityPromptService|MessagingService|BadgeService|GroupService|Chat|TextChatService|Teams|SocialService|ContentProvider|GuiService|MemoryStoreService|AssetService|Stats|PolicyService|LocalizationService|UserService|HapticService|VRService';
const CLASSES = 'Part|WedgePart|CornerWedgePart|TrussPart|SpawnLocation|Seat|VehicleSeat|MeshPart|Model|Folder|Tool|Humanoid|Script|LocalScript|ModuleScript|Attachment|Weld|WeldConstraint|Motor6D|HingeConstraint|BallSocketConstraint|SpringConstraint|RopeConstraint|RodConstraint|PrismaticConstraint|LinearVelocity|AngularVelocity|VectorForce|AlignPosition|AlignOrientation|Sound|SoundGroup|ParticleEmitter|Beam|Trail|Fire|Smoke|Sparkles|PointLight|SpotLight|SurfaceLight|Highlight|Decal|Texture|SurfaceGui|BillboardGui|ScreenGui|Frame|TextLabel|TextButton|TextBox|ImageLabel|ImageButton|ScrollingFrame|ViewportFrame|UICorner|UIListLayout|UIGridLayout|UIPadding|UIStroke|UIGradient|UIScale|UIAspectRatioConstraint|ProximityPrompt|ClickDetector|RemoteEvent|RemoteFunction|BindableEvent|BindableFunction|StringValue|IntValue|NumberValue|BoolValue|ObjectValue|Color3Value|Vector3Value|CFrameValue|BrickColorValue|Animation|ForceField|Explosion|Camera|Team|Configuration|Atmosphere|Sky|BloomEffect|BlurEffect|ColorCorrectionEffect|SunRaysEffect|DepthOfFieldEffect';
const svc = (s: string) => `game:GetService("${s}")`;
const semi = (p: string) => (p[0] === '(' ? ';' : ''); // une ligne ne doit pas commencer par « ( »

// Appel de méthode obj:Methode(args) — receveur = entrée O ; les autres entrées sont les arguments
function meth(cat: string, id: string, kind: 'e' | 's', msg: string, args: string[], method: string, kw: string, o: Record<string, unknown> = {}) {
  const names = args.map((a) => a.split(':')[0]).filter((n) => n !== 'O');
  b(cat, id, kind, msg, args, (c) => {
    const p = c.prefix('O'), call = p + ':' + method + '(' + c.args(...names) + ')';
    return kind === 's' ? semi(p) + call + '\n' : call;
  }, kw, { ex: 'objet:' + method + '(…)', ...o });
}
// Appel de méthode d'un service : game:GetService("S"):Methode(args)
function sv(cat: string, id: string, kind: 'e' | 's', msg: string, args: string[], service: string, method: string, kw: string, o: Record<string, unknown> = {}) {
  const names = args.map((a) => a.split(':')[0]);
  b(cat, id, kind, msg, args, (c) => svc(service) + ':' + method + '(' + c.args(...names) + ')' + (kind === 's' ? '\n' : ''), kw, { ex: `${service}:${method}(…)`, ...o });
}
// Événement d'un service ou d'un objet global : <expr>.Evt:Connect(function(params) … end)
const ev = (id: string, msg: string, expr: string, event: string, params: string, kw: string, o: Record<string, unknown> = {}) =>
  b('r_ev', id, 's', msg, ['P:params=' + params, 'DO:s'], expr + '.' + event + ':Connect(function($P)\n$DOend)\n', kw, o);
// Événement d'un objet fourni par une entrée : obj.Evt:Connect(function(params) … end)
const evo = (cat: string, id: string, msg: string, event: string, params: string, kw: string, o: Record<string, unknown> = {}) =>
  b(cat, id, 's', msg, ['O:v', 'P:params=' + params, 'DO:s'], (c) => {
    const p = c.prefix('O');
    return semi(p) + p + '.' + event + ':Connect(function(' + c.f('P') + ')\n' + c.s('DO') + 'end)\n';
  }, kw, { ex: `objet.${event}:Connect(function(${params}) … end)`, ...o });
const num = (n: number) => ({ shadow: { type: 'math_number', fields: { NUM: n } } });
const vec3 = (x: number, y: number, z: number) => ({ block: { type: 'rbx_v3', inputs: { X: num(x), Y: num(y), Z: num(z) } } });
const L = 'Cet événement est côté client (LocalScript).';

// ───────────── Jeu & services ─────────────
b('r_game', 'service', 'e', 'service %1', ['S:dd=' + SERVICES], 'game:GetService("$S")', 'service getservice game players workspace replicatedstorage runservice');
b('r_game', 'service_any', 'e', 'service nommé %1', ['S:str=Players'], 'game:GetService($S)', 'service getservice nom autre n’importe quel', { tip: 'Pour un service absent de la liste : écris son nom exact.' });
b('r_game', 'svc_local', 's', 'utiliser le service %1 dans la variable %2', ['S:dd=' + SERVICES, 'N:id=Players'], 'local $N = game:GetService("$S")\n', 'service getservice variable local utiliser');
b('r_game', 'game', 'e', 'game (le jeu)', [], 'game', 'game jeu datamodel');
b('r_game', 'workspace', 'e', 'workspace (le monde 3D)', [], 'workspace', 'workspace monde 3d espace de travail');
b('r_game', 'script', 'e', 'script (ce script)', [], 'script', 'script ce script courant');
b('r_game', 'script_parent', 'e', 'parent du script (script.Parent)', [], 'script.Parent', 'parent script objet conteneur part');
b('r_game', 'camera', 'e', 'caméra (workspace.CurrentCamera)', [], 'workspace.CurrentCamera', 'camera caméra currentcamera vue');
b('r_game', 'isserver', 'e', 'on est côté serveur ?', [], svc('RunService') + ':IsServer()', 'serveur server runservice isserver', { out: 'Boolean', ex: 'RunService:IsServer()' });
b('r_game', 'isclient', 'e', 'on est côté client ?', [], svc('RunService') + ':IsClient()', 'client isclient runservice', { out: 'Boolean', ex: 'RunService:IsClient()' });
b('r_game', 'isstudio', 'e', 'on est dans Roblox Studio ?', [], svc('RunService') + ':IsStudio()', 'studio isstudio runservice test', { out: 'Boolean', ex: 'RunService:IsStudio()' });
b('r_game', 'ids', 'e', '%1 du jeu', ['P:dd=PlaceId|GameId|JobId|PlaceVersion|CreatorId'], 'game.$P', 'placeid gameid jobid identifiant place jeu version créateur');
b('r_game', 'servertime', 'e', 'heure du serveur (secondes)', [], 'workspace:GetServerTimeNow()', 'heure temps serveur getservertimenow synchronisé', { ex: 'workspace:GetServerTimeNow()' });
b('r_game', 'require', 'e', 'importer le ModuleScript %1', ['M:v'], 'require($M)', 'require importer module modulescript bibliothèque', { tip: 'Sur Roblox, require reçoit un ModuleScript (ex. un enfant de ReplicatedStorage), pas un chemin de fichier.' });
b('r_game', 'closing', 's', 'quand le serveur se ferme %1', ['DO:s'], 'game:BindToClose(function()\n$DOend)\n', 'bindtoclose fermeture serveur arrêt sauvegarde shutdown');

// ───────────── Instances & objets ─────────────
b('r_inst', 'new', 'e', 'nouvel objet %1', ['C:dd=' + CLASSES], 'Instance.new("$C")', 'instance new créer objet classe part model');
b('r_inst', 'new_any', 'e', 'nouvel objet de classe %1', ['C:str=Part'], 'Instance.new($C)', 'instance new créer objet classe nom autre');
b('r_inst', 'newl', 's', 'créer %1 dans la variable %2 puis le placer dans %3', ['C:dd=' + CLASSES, 'N:id=objet', 'PAR:v?'], (c) => {
  const par = c.v('PAR'), n = c.f('N');
  return 'local ' + n + ' = Instance.new("' + c.f('C') + '")\n' + (par ? n + '.Parent = ' + par + '\n' : '');
}, 'instance new créer objet variable parent classe', { ex: 'local objet = Instance.new("Part") ; objet.Parent = …', tip: 'Le parent est défini en dernier (bonne pratique Roblox). Laisse « placer dans » vide pour ne pas le définir.' });
b('r_inst', 'get', 'e', 'propriété %2 de %1', ['O:v', 'P:path=Name'], (c) => c.prefix('O') + '.' + c.f('P'), 'propriété property get lire valeur name position size color', { ex: 'objet.Propriété' });
b('r_inst', 'set', 's', 'mettre la propriété %2 de %1 à %3', ['O:v', 'P:path=Name', 'V:v'], (c) => { const p = c.prefix('O'); return semi(p) + p + '.' + c.f('P') + ' = ' + c.v('V') + '\n'; }, 'propriété property set modifier changer définir valeur name position size color', { ex: 'objet.Propriété = valeur' });
b('r_inst', 'parent', 's', 'placer %1 dans %2', ['O:v', 'V:v'], (c) => { const p = c.prefix('O'); return semi(p) + p + '.Parent = ' + c.v('V') + '\n'; }, 'parent placer mettre déplacer ranger dossier', { ex: 'objet.Parent = nouveauParent' });
meth('r_inst', 'destroy', 's', 'détruire %1', ['O:v'], 'Destroy', 'destroy détruire supprimer objet');
meth('r_inst', 'clone', 'e', 'copie de %1', ['O:v'], 'Clone', 'clone copie dupliquer objet');
meth('r_inst', 'clear', 's', 'supprimer tous les enfants de %1', ['O:v'], 'ClearAllChildren', 'clearallchildren vider enfants supprimer');
meth('r_inst', 'child', 'e', 'enfant nommé %2 de %1', ['O:v', 'N:v="Part"'], 'FindFirstChild', 'findfirstchild enfant chercher trouver nom');
b('r_inst', 'desc', 'e', 'descendant nommé %2 de %1', ['O:v', 'N:v="Part"'], (c) => c.prefix('O') + ':FindFirstChild(' + c.v('N') + ', true)', 'findfirstchild descendant récursif chercher trouver nom', { ex: 'objet:FindFirstChild(nom, true)' });
meth('r_inst', 'wait_child', 'e', 'attendre l’enfant %2 de %1 (délai max %3 s)', ['O:v', 'N:v="Part"', 'T:v?'], 'WaitForChild', 'waitforchild attendre enfant charger');
meth('r_inst', 'child_class', 'e', 'enfant de classe %2 de %1', ['O:v', 'C:v="Humanoid"'], 'FindFirstChildOfClass', 'findfirstchildofclass enfant classe humanoid');
meth('r_inst', 'child_isa', 'e', 'enfant de type %2 de %1 (héritage)', ['O:v', 'C:v="BasePart"'], 'FindFirstChildWhichIsA', 'findfirstchildwhichisa enfant type héritage basepart');
meth('r_inst', 'ancestor', 'e', 'ancêtre nommé %2 de %1', ['O:v', 'N:v="Workspace"'], 'FindFirstAncestor', 'findfirstancestor ancêtre parent chercher');
meth('r_inst', 'ancestor_class', 'e', 'ancêtre de classe %2 de %1', ['O:v', 'C:v="Model"'], 'FindFirstAncestorOfClass', 'findfirstancestorofclass ancêtre classe model');
meth('r_inst', 'children', 'e', 'enfants de %1', ['O:v'], 'GetChildren', 'getchildren enfants liste');
meth('r_inst', 'descendants', 'e', 'tous les descendants de %1', ['O:v'], 'GetDescendants', 'getdescendants descendants liste récursif');
meth('r_inst', 'isa', 'e', '%1 est de classe %2', ['O:v', 'C:v="BasePart"'], 'IsA', 'isa classe type est vérifier', { out: 'Boolean' });
meth('r_inst', 'isdesc', 'e', '%1 est dans %2', ['O:v', 'A:v'], 'IsDescendantOf', 'isdescendantof descendant dans contenu', { out: 'Boolean' });
meth('r_inst', 'fullname', 'e', 'chemin complet de %1', ['O:v'], 'GetFullName', 'getfullname chemin nom complet');
meth('r_inst', 'setattr', 's', 'attribut %2 de %1 = %3', ['O:v', 'N:v="Niveau"', 'V:v=1'], 'SetAttribute', 'setattribute attribut définir donnée');
meth('r_inst', 'getattr', 'e', 'attribut %2 de %1', ['O:v', 'N:v="Niveau"'], 'GetAttribute', 'getattribute attribut lire donnée');
sv('r_inst', 'addtag', 's', 'ajouter l’étiquette %2 à %1', ['O:v', 'T:v="Ennemi"'], 'CollectionService', 'AddTag', 'collectionservice addtag étiquette tag ajouter');
sv('r_inst', 'hastag', 'e', '%1 a l’étiquette %2', ['O:v', 'T:v="Ennemi"'], 'CollectionService', 'HasTag', 'collectionservice hastag étiquette tag', { out: 'Boolean' });
sv('r_inst', 'tagged', 'e', 'tous les objets avec l’étiquette %1', ['T:v="Ennemi"'], 'CollectionService', 'GetTagged', 'collectionservice gettagged étiquette tag objets');

// ───────────── Événements Roblox ─────────────
b('r_ev', 'on', 's', 'quand %1 . %2 se produit avec (%3) %4', ['O:v', 'E:id=Touched', 'P:params=otherPart', 'DO:s'], (c) => {
  const p = c.prefix('O');
  return semi(p) + p + '.' + c.f('E') + ':Connect(function(' + c.f('P') + ')\n' + c.s('DO') + 'end)\n';
}, 'événement event connect connecter quand se produit signal touched changed générique', { ex: 'objet.Événement:Connect(function(…) … end)', tip: 'Bloc générique : fonctionne avec TOUS les événements Roblox (écris son nom exact, ex. Touched, Changed, ChildAdded).' });
b('r_ev', 'on_store', 's', 'se connecter à %1 . %2 avec (%3) et garder dans %4 %5', ['O:v', 'E:id=Touched', 'P:params=otherPart', 'C:id=connexion', 'DO:s'], (c) => {
  const p = c.prefix('O');
  return 'local ' + c.f('C') + ' = ' + p + '.' + c.f('E') + ':Connect(function(' + c.f('P') + ')\n' + c.s('DO') + 'end)\n';
}, 'événement connect connecter garder variable connexion disconnect', { ex: 'local connexion = objet.Événement:Connect(function(…) … end)', tip: 'Garde la connexion dans une variable pour pouvoir la déconnecter ensuite.' });
b('r_ev', 'once', 's', 'une seule fois, quand %1 . %2 se produit avec (%3) %4', ['O:v', 'E:id=Touched', 'P:params=otherPart', 'DO:s'], (c) => {
  const p = c.prefix('O');
  return semi(p) + p + '.' + c.f('E') + ':Once(function(' + c.f('P') + ')\n' + c.s('DO') + 'end)\n';
}, 'événement once une seule fois connect signal', { ex: 'objet.Événement:Once(function(…) … end)' });
b('r_ev', 'wait_ev', 's', 'attendre que %1 . %2 se produise', ['O:v', 'E:id=Touched'], (c) => { const p = c.prefix('O'); return semi(p) + p + '.' + c.f('E') + ':Wait()\n'; }, 'événement wait attendre signal', { ex: 'objet.Événement:Wait()' });
b('r_ev', 'disconnect', 's', 'déconnecter %1', ['C:v'], (c) => { const p = c.prefix('C'); return semi(p) + p + ':Disconnect()\n'; }, 'disconnect déconnecter connexion événement arrêter', { ex: 'connexion:Disconnect()' });
b('r_ev', 'prop_changed', 's', 'quand la propriété %2 de %1 change %3', ['O:v', 'P:str=Position', 'DO:s'], (c) => {
  const p = c.prefix('O');
  return semi(p) + p + ':GetPropertyChangedSignal(' + c.q('P') + '):Connect(function()\n' + c.s('DO') + 'end)\n';
}, 'getpropertychangedsignal propriété change changed surveiller', { ex: 'objet:GetPropertyChangedSignal("Propriété"):Connect(function() … end)' });
ev('pa', 'quand un joueur rejoint (%1) %2', svc('Players'), 'PlayerAdded', 'player', 'joueur rejoint connecte playeradded players connexion join');
ev('pr', 'quand un joueur quitte (%1) %2', svc('Players'), 'PlayerRemoving', 'player', 'joueur quitte déconnecte playerremoving players départ leave sauvegarde');
evo('r_ev', 'char_added', 'quand le personnage du joueur %1 apparaît (%2) %3', 'CharacterAdded', 'character', 'personnage apparaît spawn characteradded respawn réapparaît');
evo('r_ev', 'char_removing', 'quand le personnage du joueur %1 disparaît (%2) %3', 'CharacterRemoving', 'character', 'personnage disparaît characterremoving mort');
evo('r_ev', 'touched', 'quand %1 est touché par (%2) %3', 'Touched', 'otherPart', 'touched touché toucher collision contact part');
evo('r_ev', 'touch_ended', 'quand %1 n’est plus touché par (%2) %3', 'TouchEnded', 'otherPart', 'touchended fin contact toucher part');
evo('r_ev', 'died', 'quand l’Humanoid %1 meurt (%2) %3', 'Died', '', 'died mort meurt humanoid');
evo('r_ev', 'health', 'quand la vie de l’Humanoid %1 change (%2) %3', 'HealthChanged', 'health', 'healthchanged vie santé change humanoid dégâts');
evo('r_ev', 'child_added', 'quand un enfant est ajouté à %1 (%2) %3', 'ChildAdded', 'child', 'childadded enfant ajouté nouveau');
evo('r_ev', 'child_removed', 'quand un enfant est retiré de %1 (%2) %3', 'ChildRemoved', 'child', 'childremoved enfant retiré supprimé');
evo('r_ev', 'descendant_added', 'quand un descendant est ajouté à %1 (%2) %3', 'DescendantAdded', 'descendant', 'descendantadded descendant ajouté');
ev('heartbeat', 'à chaque frame physique (Heartbeat) (%1) %2', svc('RunService'), 'Heartbeat', 'deltaTime', 'heartbeat frame boucle chaque tick runservice update physique');
ev('stepped', 'à chaque pas de simulation (Stepped) (%1) %2', svc('RunService'), 'Stepped', 'time, deltaTime', 'stepped pas simulation runservice');
ev('renderstepped', 'à chaque image affichée (RenderStepped) (%1) %2', svc('RunService'), 'RenderStepped', 'deltaTime', 'renderstepped image affichage caméra client runservice', { tip: L });
ev('input_began', 'quand une touche ou un clic commence (%1) %2', svc('UserInputService'), 'InputBegan', 'input, gameProcessed', 'inputbegan touche clavier clic appui userinputservice', { tip: L });
ev('input_ended', 'quand une touche ou un clic se termine (%1) %2', svc('UserInputService'), 'InputEnded', 'input, gameProcessed', 'inputended relâcher touche clic userinputservice', { tip: L });
evo('r_ev', 'click_btn', 'quand le bouton %1 est cliqué (%2) %3', 'MouseButton1Click', '', 'mousebutton1click bouton clic gui textbutton imagebutton', { tip: L });
evo('r_ev', 'activated', 'quand %1 est activé (%2) %3', 'Activated', 'inputObject', 'activated activé bouton outil tool clic tactile', {});
evo('r_ev', 'equipped', 'quand l’outil %1 est équipé (%2) %3', 'Equipped', 'mouse', 'equipped outil tool équipé main');
evo('r_ev', 'unequipped', 'quand l’outil %1 est rangé (%2) %3', 'Unequipped', '', 'unequipped outil tool rangé');
evo('r_ev', 'sound_ended', 'quand le son %1 se termine (%2) %3', 'Ended', 'soundId', 'sound ended son fin terminé');

// ───────────── ProximityPrompt & clics ─────────────
b('r_prompt', 'pp_new', 's', 'créer un ProximityPrompt %1 dans %2 · action %3 · objet %4 · maintenir %5 s · distance %6', ['N:id=prompt', 'PAR:v', 'A:v="Ouvrir"', 'T:v="Porte"', 'H:v=0', 'D:v=10'], (c) => {
  const n = c.f('N');
  return 'local ' + n + ' = Instance.new("ProximityPrompt")\n' + n + '.ActionText = ' + c.v('A') + '\n' + n + '.ObjectText = ' + c.v('T') + '\n' +
    n + '.HoldDuration = ' + c.v('H') + '\n' + n + '.MaxActivationDistance = ' + c.v('D') + '\n' + n + '.Parent = ' + c.v('PAR') + '\n';
}, 'proximityprompt prompt interaction créer appuyer touche e actiontext objecttext holdduration porte', { inl: false, ex: 'local prompt = Instance.new("ProximityPrompt") ; prompt.ActionText = … ; prompt.Parent = …', tip: 'Crée un ProximityPrompt (touche E par défaut) avec son texte d’action, son texte d’objet, sa durée de maintien et sa distance, puis le place dans l’objet choisi.' });
evo('r_prompt', 'pp_triggered', 'quand le prompt %1 est déclenché par (%2) %3', 'Triggered', 'player', 'proximityprompt triggered déclenché interaction appuyé joueur');
evo('r_prompt', 'pp_trigger_ended', 'quand le joueur relâche le prompt %1 (%2) %3', 'TriggerEnded', 'player', 'proximityprompt triggerended relâche fin interaction');
evo('r_prompt', 'pp_hold_began', 'quand un joueur commence à maintenir le prompt %1 (%2) %3', 'PromptButtonHoldBegan', 'player', 'proximityprompt promptbuttonholdbegan maintenir début hold');
evo('r_prompt', 'pp_hold_ended', 'quand un joueur arrête de maintenir le prompt %1 (%2) %3', 'PromptButtonHoldEnded', 'player', 'proximityprompt promptbuttonholdended maintenir fin hold');
evo('r_prompt', 'pp_shown', 'quand le prompt %1 devient visible (%2) %3', 'PromptShown', 'inputType', 'proximityprompt promptshown visible affiché');
evo('r_prompt', 'pp_hidden', 'quand le prompt %1 se cache (%2) %3', 'PromptHidden', '', 'proximityprompt prompthidden caché masqué');
b('r_prompt', 'pps_triggered', 's', 'quand n’importe quel prompt est déclenché (%1) %2', ['P:params=prompt, player', 'DO:s'],
  svc('ProximityPromptService') + '.PromptTriggered:Connect(function($P)\n$DOend)\n', 'proximitypromptservice prompttriggered global tous les prompts déclenché', { ex: 'ProximityPromptService.PromptTriggered:Connect(function(prompt, player) … end)', tip: 'Détecte tous les prompts du jeu au même endroit (méthode recommandée par Roblox).' });
b('r_prompt', 'pp_set', 's', 'régler %2 du prompt %1 sur %3', ['O:v', 'P:dd=ActionText|ObjectText|HoldDuration|MaxActivationDistance|KeyboardKeyCode|GamepadKeyCode|RequiresLineOfSight|Enabled|ClickablePrompt|Exclusivity|Style|UIOffset|AutoLocalize', 'V:v'],
  (c) => { const p = c.prefix('O'); return semi(p) + p + '.' + c.f('P') + ' = ' + c.v('V') + '\n'; }, 'proximityprompt régler propriété enabled actiontext holdduration keyboardkeycode distance', { ex: 'prompt.Propriété = valeur' });
b('r_prompt', 'pp_get', 'e', '%2 du prompt %1', ['O:v', 'P:dd=ActionText|ObjectText|HoldDuration|MaxActivationDistance|KeyboardKeyCode|GamepadKeyCode|RequiresLineOfSight|Enabled|ClickablePrompt|Exclusivity|Style|UIOffset|AutoLocalize'],
  (c) => c.prefix('O') + '.' + c.f('P'), 'proximityprompt lire propriété enabled actiontext holdduration', { ex: 'prompt.Propriété' });
b('r_prompt', 'cd_new', 's', 'créer un ClickDetector %1 dans %2 · distance %3', ['N:id=clic', 'PAR:v', 'D:v=32'], (c) => {
  const n = c.f('N');
  return 'local ' + n + ' = Instance.new("ClickDetector")\n' + n + '.MaxActivationDistance = ' + c.v('D') + '\n' + n + '.Parent = ' + c.v('PAR') + '\n';
}, 'clickdetector clic souris cliquer créer détecteur', { ex: 'local clic = Instance.new("ClickDetector") ; clic.Parent = …' });
evo('r_prompt', 'cd_click', 'quand le ClickDetector %1 est cliqué par (%2) %3', 'MouseClick', 'player', 'clickdetector mouseclick clic cliqué joueur');
evo('r_prompt', 'cd_hover', 'quand la souris entre dans %1 (%2) %3', 'MouseHoverEnter', 'player', 'clickdetector mousehoverenter survol souris entre');
evo('r_prompt', 'cd_leave', 'quand la souris quitte %1 (%2) %3', 'MouseHoverLeave', 'player', 'clickdetector mousehoverleave survol souris quitte');

// ───────────── Joueurs & personnages ─────────────
b('r_player', 'local', 'e', 'joueur local', [], svc('Players') + '.LocalPlayer', 'localplayer joueur local client moi', { ex: 'Players.LocalPlayer', tip: 'Seulement disponible côté client (LocalScript).' });
sv('r_player', 'all', 'e', 'liste des joueurs', [], 'Players', 'GetPlayers', 'getplayers joueurs liste tous');
sv('r_player', 'from_char', 'e', 'joueur du personnage %1', ['C:v'], 'Players', 'GetPlayerFromCharacter', 'getplayerfromcharacter joueur personnage');
sv('r_player', 'by_id', 'e', 'joueur avec le UserId %1', ['I:v=1'], 'Players', 'GetPlayerByUserId', 'getplayerbyuserid joueur userid identifiant');
sv('r_player', 'id_of_name', 'e', 'UserId du joueur nommé %1', ['N:v="Roblox"'], 'Players', 'GetUserIdFromNameAsync', 'getuseridfromnameasync userid nom pseudo identifiant', { tip: 'Appel réseau : peut échouer, utilise « essayer ».' });
b('r_player', 'char', 'e', 'personnage de %1', ['O:v'], (c) => c.prefix('O') + '.Character', 'character personnage joueur', { ex: 'joueur.Character' });
b('r_player', 'char_wait', 'e', 'personnage de %1 (attendre s’il n’existe pas encore)', ['O:v'], (c) => { const p = c.prefix('O'); return '(' + p + '.Character or ' + p + '.CharacterAdded:Wait())'; }, 'character characteradded wait personnage attendre joueur', { o: 'ATOMIC', ex: '(joueur.Character or joueur.CharacterAdded:Wait())' });
b('r_player', 'humanoid', 'e', 'Humanoid de %1', ['O:v'], (c) => c.prefix('O') + ':FindFirstChildOfClass("Humanoid")', 'humanoid personnage vie findfirstchildofclass', { ex: 'personnage:FindFirstChildOfClass("Humanoid")' });
b('r_player', 'root', 'e', 'HumanoidRootPart de %1', ['O:v'], (c) => c.prefix('O') + ':FindFirstChild("HumanoidRootPart")', 'humanoidrootpart racine position personnage', { ex: 'personnage:FindFirstChild("HumanoidRootPart")' });
b('r_player', 'pinfo', 'e', '%2 du joueur %1', ['O:v', 'P:dd=Name|DisplayName|UserId|Team|TeamColor|AccountAge|MembershipType|Character|RespawnLocation|CharacterAppearanceLoaded'], (c) => c.prefix('O') + '.' + c.f('P'), 'joueur player nom name displayname userid équipe team accountage âge compte', { ex: 'joueur.Propriété' });
meth('r_player', 'kick', 's', 'expulser %1 avec le message %2', ['O:v', 'M:v="Au revoir !"'], 'Kick', 'kick expulser bannir joueur message');
meth('r_player', 'respawn', 's', 'faire réapparaître %1', ['O:v'], 'LoadCharacter', 'loadcharacter respawn réapparaître personnage joueur');
meth('r_player', 'pivot', 's', 'téléporter %1 vers le CFrame %2', ['O:v', 'V:v'], 'PivotTo', 'pivotto téléporter déplacer modèle personnage position cframe', { tip: 'Déplace un Model (par exemple le personnage) vers un CFrame.' });
b('r_player', 'hum_set', 's', 'régler %2 de l’Humanoid %1 sur %3', ['O:v', 'P:dd=Health|MaxHealth|WalkSpeed|JumpPower|JumpHeight|UseJumpPower|HipHeight|DisplayName|Sit|PlatformStand|AutoRotate|NameDisplayDistance|HealthDisplayDistance', 'V:v'],
  (c) => { const p = c.prefix('O'); return semi(p) + p + '.' + c.f('P') + ' = ' + c.v('V') + '\n'; }, 'humanoid régler vie health walkspeed vitesse jumppower saut hauteur', { ex: 'humanoid.Propriété = valeur' });
b('r_player', 'hum_get', 'e', '%2 de l’Humanoid %1', ['O:v', 'P:dd=Health|MaxHealth|WalkSpeed|JumpPower|JumpHeight|MoveDirection|FloorMaterial|Sit|DisplayName|RigType'], (c) => c.prefix('O') + '.' + c.f('P'), 'humanoid lire vie health walkspeed vitesse movedirection', { ex: 'humanoid.Propriété' });
meth('r_player', 'hum_dmg', 's', 'infliger %2 dégâts à l’Humanoid %1', ['O:v', 'N:v=10'], 'TakeDamage', 'takedamage dégâts blesser vie humanoid');
meth('r_player', 'hum_move', 's', 'faire marcher l’Humanoid %1 vers %2', ['O:v', 'V:v'], 'MoveTo', 'moveto marcher déplacer humanoid pnj destination');
b('r_player', 'hum_jump', 's', 'faire sauter l’Humanoid %1', ['O:v'], (c) => { const p = c.prefix('O'); return semi(p) + p + '.Jump = true\n'; }, 'jump sauter saut humanoid', { ex: 'humanoid.Jump = true' });
b('r_player', 'leaderstat', 's', 'ajouter au tableau des scores de %1 : %2 (type %3) = %4', ['P:v', 'NAME:v="Pièces"', 'T:dd=IntValue|NumberValue|StringValue|BoolValue', 'INIT:v=0'], (c) =>
  'do\n  local _stats = ' + c.prefix('P') + ':FindFirstChild("leaderstats")\n  if not _stats then\n    _stats = Instance.new("Folder")\n    _stats.Name = "leaderstats"\n    _stats.Parent = ' + c.v('P') + '\n  end\n' +
  '  local _v = Instance.new("' + c.f('T') + '")\n  _v.Name = ' + c.v('NAME') + '\n  _v.Value = ' + c.v('INIT') + '\n  _v.Parent = _stats\nend\n',
  'leaderstats scores tableau score classement pièces monnaie statistique', { inl: false, ex: 'dossier « leaderstats » + IntValue dans le joueur', tip: 'Crée le dossier « leaderstats » (affiché automatiquement dans la liste des joueurs) s’il n’existe pas, puis une valeur dedans.' });

// ───────────── Types Roblox ─────────────
b('r_types', 'v3', 'e', 'Vector3 ( %1 , %2 , %3 )', ['X:v=0', 'Y:v=0', 'Z:v=0'], 'Vector3.new($X, $Y, $Z)', 'vector3 vecteur position taille direction xyz 3d');
b('r_types', 'v3c', 'e', 'Vector3 constant : %1', ['C:dd=zero|one|xAxis|yAxis|zAxis'], 'Vector3.$C', 'vector3 constante zero one axe xaxis yaxis zaxis');
b('r_types', 'v2', 'e', 'Vector2 ( %1 , %2 )', ['X:v=0', 'Y:v=0'], 'Vector2.new($X, $Y)', 'vector2 vecteur 2d xy');
b('r_types', 'dist', 'e', 'distance entre %1 et %2', ['A:v', 'B:v'], '($A - $B).Magnitude', 'distance magnitude longueur entre positions vector3', { ex: '(a - b).Magnitude' });
b('r_types', 'vprop', 'e', '%2 du vecteur %1', ['V:v', 'P:dd=Magnitude|Unit|X|Y|Z'], (c) => c.prefix('V') + '.' + c.f('P'), 'vector3 magnitude unit longueur normalisé x y z', { ex: 'vecteur.Magnitude' });
b('r_types', 'vlerp', 'e', 'interpoler de %1 vers %2 à %3 (Lerp)', ['A:v', 'B:v', 'T:v=0.5'], (c) => c.prefix('A') + ':Lerp(' + c.v('B') + ', ' + c.v('T') + ')', 'lerp interpoler vector3 cframe mélange entre', { ex: 'a:Lerp(b, t)' });
b('r_types', 'cf', 'e', 'CFrame en position ( %1 , %2 , %3 )', ['X:v=0', 'Y:v=0', 'Z:v=0'], 'CFrame.new($X, $Y, $Z)', 'cframe position repère orientation');
b('r_types', 'cfv', 'e', 'CFrame à la position %1', ['V:v'], 'CFrame.new($V)', 'cframe position vector3');
b('r_types', 'cfang', 'e', 'CFrame tourné de ( %1° , %2° , %3° )', ['X:v=0', 'Y:v=90', 'Z:v=0'], 'CFrame.Angles(math.rad($X), math.rad($Y), math.rad($Z))', 'cframe angles rotation tourner degrés radians');
b('r_types', 'cflook', 'e', 'CFrame en %1 regardant vers %2', ['A:v', 'B:v'], 'CFrame.lookAt($A, $B)', 'cframe lookat regarder orienter direction');
b('r_types', 'cfpos', 'e', 'position du CFrame %1', ['V:v'], (c) => c.prefix('V') + '.Position', 'cframe position lire', { ex: 'cframe.Position' });
b('r_types', 'c3rgb', 'e', 'couleur RVB ( %1 , %2 , %3 ) de 0 à 255', ['R:v=255', 'G:v=0', 'B:v=0'], 'Color3.fromRGB($R, $G, $B)', 'color3 couleur rgb rvb rouge vert bleu');
b('r_types', 'c3', 'e', 'couleur ( %1 , %2 , %3 ) de 0 à 1', ['R:v=1', 'G:v=0', 'B:v=0'], 'Color3.new($R, $G, $B)', 'color3 couleur rgb flottant');
b('r_types', 'c3hsv', 'e', 'couleur TSV ( %1 , %2 , %3 ) de 0 à 1', ['H:v=0.6', 'S:v=1', 'V:v=1'], 'Color3.fromHSV($H, $S, $V)', 'color3 couleur hsv tsv teinte saturation');
b('r_types', 'c3hex', 'e', 'couleur hexadécimale %1', ['H:v="#FF8800"'], 'Color3.fromHex($H)', 'color3 couleur hex hexadécimale');
b('r_types', 'brick', 'e', 'BrickColor nommée %1', ['N:v="Bright red"'], 'BrickColor.new($N)', 'brickcolor couleur brique nom');
b('r_types', 'udim2', 'e', 'UDim2 ( échelle X %1 , décalage X %2 , échelle Y %3 , décalage Y %4 )', ['A:v=0.5', 'B:v=0', 'C:v=0.5', 'D:v=0'], 'UDim2.new($A, $B, $C, $D)', 'udim2 interface taille position gui échelle décalage scale offset');
b('r_types', 'udim2s', 'e', 'UDim2 en échelle ( %1 , %2 )', ['X:v=0.5', 'Y:v=0.5'], 'UDim2.fromScale($X, $Y)', 'udim2 fromscale échelle interface pourcentage');
b('r_types', 'udim2o', 'e', 'UDim2 en pixels ( %1 , %2 )', ['X:v=100', 'Y:v=50'], 'UDim2.fromOffset($X, $Y)', 'udim2 fromoffset pixels interface décalage');
b('r_types', 'enum', 'e', 'Enum . %1 . %2', ['T:id=KeyCode', 'I:id=E'], 'Enum.$T.$I', 'enum énumération keycode material easingstyle userinputtype', { tip: 'Écris le nom du type puis de la valeur : Enum.KeyCode.E, Enum.Material.Neon, Enum.EasingStyle.Quad…' });
b('r_types', 'tinfo', 'e', 'TweenInfo : durée %1 s · style %2 · direction %3', ['T:v=1', 'S:dd=Linear|Sine|Quad|Cubic|Quart|Quint|Exponential|Circular|Back|Bounce|Elastic', 'D:dd=In|Out|InOut'], 'TweenInfo.new($T, Enum.EasingStyle.$S, Enum.EasingDirection.$D)', 'tweeninfo durée style easing animation courbe');
b('r_types', 'random', 'e', 'générateur aléatoire (Random) graine %1', ['S:v=42'], 'Random.new($S)', 'random aléatoire générateur graine seed');
meth('r_types', 'rnd_int', 'e', 'entier aléatoire de %1 entre %2 et %3', ['O:v', 'A:v=1', 'B:v=10'], 'NextInteger', 'random nextinteger entier aléatoire');
b('r_types', 'typeof', 'e', 'typeof %1 (type Roblox)', ['V:v'], 'typeof($V)', 'typeof type roblox vector3 instance cframe');
b('r_types', 'numrange', 'e', 'NumberRange de %1 à %2', ['A:v=0', 'B:v=1'], 'NumberRange.new($A, $B)', 'numberrange intervalle plage particule');

// ───────────── Physique & raycast ─────────────
b('r_phys', 'part_new', 's', 'créer une Part %1 · taille %2 · position %3 · ancrée %4', ['N:id=part', 'S:v', 'P:v', 'A:dd=true|false'], (c) => {
  const n = c.f('N');
  return 'local ' + n + ' = Instance.new("Part")\n' + n + '.Size = ' + c.v('S') + '\n' + n + '.Position = ' + c.v('P') + '\n' + n + '.Anchored = ' + c.f('A') + '\n' + n + '.Parent = workspace\n';
}, 'part créer bloc brique plateforme taille position anchored ancré', { inl: false, ex: 'local part = Instance.new("Part") ; part.Size = … ; part.Parent = workspace',
  tb: { inputs: { S: vec3(4, 1, 4), P: vec3(0, 10, 0) } } });
b('r_phys', 'ray_params', 's', 'préparer un rayon %1 · %2 les objets %3', ['N:id=params', 'T:dd=Exclude|Include', 'L:v'], (c) => {
  const n = c.f('N');
  return 'local ' + n + ' = RaycastParams.new()\n' + n + '.FilterType = Enum.RaycastFilterType.' + c.f('T') + '\n' + n + '.FilterDescendantsInstances = ' + c.v('L') + '\n';
}, 'raycastparams filtre rayon exclure inclure filterdescendantsinstances', { ex: 'local params = RaycastParams.new() ; params.FilterType = … ; params.FilterDescendantsInstances = …', tip: 'Exclude ignore les objets de la liste ; Include ne regarde que ceux-là. Mets une table (bloc « table avec éléments »).' });
b('r_phys', 'ray', 'e', 'rayon depuis %1 dans la direction %2 (paramètres %3)', ['O:v', 'D:v', 'P:v?'], (c) => 'workspace:Raycast(' + c.args('O', 'D', 'P') + ')', 'raycast rayon lancer toucher détecter ligne de vue collision', { ex: 'workspace:Raycast(origine, direction, params)', tip: 'Retourne un résultat, ou nil si rien n’est touché. La direction est un vecteur (position d’arrivée − origine), pas une position.' });
b('r_phys', 'ray_res', 'e', '%2 du résultat du rayon %1', ['R:v', 'P:dd=Instance|Position|Normal|Material|Distance'], (c) => c.prefix('R') + '.' + c.f('P'), 'raycastresult résultat rayon instance position normal material distance touché', { ex: 'résultat.Instance' });
sv('r_phys', 'in_radius', 'e', 'objets dans le rayon %2 autour de %1', ['P:v', 'R:v=10'], 'Workspace', 'GetPartBoundsInRadius', 'getpartboundsinradius objets rayon autour zone détecter proches', { ex: 'workspace:GetPartBoundsInRadius(position, rayon)' });
sv('r_phys', 'in_box', 'e', 'objets dans la boîte de centre %1 et de taille %2', ['C:v', 'S:v'], 'Workspace', 'GetPartBoundsInBox', 'getpartboundsinbox objets boîte zone détecter', { ex: 'workspace:GetPartBoundsInBox(cframe, taille)' });
meth('r_phys', 'impulse', 's', 'appliquer l’impulsion %2 à %1', ['O:v', 'V:v'], 'ApplyImpulse', 'applyimpulse impulsion pousser force physique part');
b('r_phys', 'set_vel', 's', 'vitesse de %1 = %2', ['O:v', 'V:v'], (c) => { const p = c.prefix('O'); return semi(p) + p + '.AssemblyLinearVelocity = ' + c.v('V') + '\n'; }, 'assemblylinearvelocity vitesse velocity mouvement physique', { ex: 'part.AssemblyLinearVelocity = vecteur' });
b('r_phys', 'gravity', 'e', 'gravité du monde', [], 'workspace.Gravity', 'gravity gravité workspace physique');

// ───────────── Animation, son & effets ─────────────
b('r_fx', 'tween', 's', 'animer %1 vers %2 · durée %3 s · style %4 · direction %5', ['O:v', 'G:v', 'T:v=1', 'S:dd=Linear|Sine|Quad|Cubic|Quart|Quint|Exponential|Circular|Back|Bounce|Elastic', 'D:dd=In|Out|InOut'], (c) =>
  svc('TweenService') + ':Create(' + c.v('O') + ', TweenInfo.new(' + c.v('T') + ', Enum.EasingStyle.' + c.f('S') + ', Enum.EasingDirection.' + c.f('D') + '), ' + c.v('G') + '):Play()\n',
  'tween animer animation transition tweenservice déplacer fondu', { inl: false, ex: 'TweenService:Create(objet, TweenInfo.new(…), { Propriété = valeur }):Play()', tip: 'Le 2e champ est une table de propriétés : « table avec éléments » + blocs « clé = valeur » (ex. Position = Vector3).' });
b('r_fx', 'tween_make', 's', 'créer le tween %1 : %2 vers %3 · durée %4 s', ['N:id=tween', 'O:v', 'G:v', 'T:v=1'], (c) =>
  'local ' + c.f('N') + ' = ' + svc('TweenService') + ':Create(' + c.v('O') + ', TweenInfo.new(' + c.v('T') + '), ' + c.v('G') + ')\n',
  'tween créer variable animation tweenservice', { inl: false, ex: 'local tween = TweenService:Create(objet, TweenInfo.new(t), propriétés)' });
meth('r_fx', 'tween_play', 's', 'lancer le tween %1', ['O:v'], 'Play', 'tween play lancer jouer animation son');
meth('r_fx', 'tween_pause', 's', 'mettre en pause %1', ['O:v'], 'Pause', 'tween pause pause animation son');
meth('r_fx', 'tween_cancel', 's', 'annuler le tween %1', ['O:v'], 'Cancel', 'tween cancel annuler stopper animation');
evo('r_fx', 'tween_done', 'quand le tween %1 est terminé (%2) %3', 'Completed', 'playbackState', 'tween completed terminé fini fin animation');
b('r_fx', 'sound_new', 's', 'créer un son %1 · id %2 · volume %3 · dans %4', ['N:id=son', 'ID:v="rbxassetid://0"', 'V:v=0.5', 'PAR:v'], (c) => {
  const n = c.f('N');
  return 'local ' + n + ' = Instance.new("Sound")\n' + n + '.SoundId = ' + c.v('ID') + '\n' + n + '.Volume = ' + c.v('V') + '\n' + n + '.Parent = ' + c.v('PAR') + '\n';
}, 'sound son musique audio créer soundid volume rbxassetid', { inl: false, ex: 'local son = Instance.new("Sound") ; son.SoundId = … ; son.Parent = …' });
meth('r_fx', 'sound_play', 's', 'jouer le son %1', ['O:v'], 'Play', 'sound play jouer son musique');
meth('r_fx', 'sound_stop', 's', 'arrêter le son %1', ['O:v'], 'Stop', 'sound stop arrêter son musique');
sv('r_fx', 'debris', 's', 'détruire %1 dans %2 secondes', ['O:v', 'T:v=5'], 'Debris', 'AddItem', 'debris additem détruire après délai nettoyer temporaire');
b('r_fx', 'explosion', 's', 'créer une explosion en %1 · rayon %2', ['P:v', 'R:v=10'], (c) =>
  'do\n  local _e = Instance.new("Explosion")\n  _e.Position = ' + c.v('P') + '\n  _e.BlastRadius = ' + c.v('R') + '\n  _e.Parent = workspace\nend\n',
  'explosion explose boum bombe blastradius effet', { ex: 'Explosion avec Position et BlastRadius' });
b('r_fx', 'light_set', 's', 'régler %1 de l’éclairage sur %2', ['P:dd=ClockTime|TimeOfDay|Brightness|Ambient|OutdoorAmbient|FogStart|FogEnd|FogColor|GlobalShadows|ExposureCompensation', 'V:v'], (c) => svc('Lighting') + '.' + c.f('P') + ' = ' + c.v('V') + '\n', 'lighting éclairage lumière heure jour nuit brightness clocktime brouillard fog', { ex: 'Lighting.Propriété = valeur' });
b('r_fx', 'anim_play', 's', 'jouer l’animation %1 sur l’Humanoid %2', ['ID:v="rbxassetid://0"', 'H:v'], (c) =>
  'do\n  local _anim = Instance.new("Animation")\n  _anim.AnimationId = ' + c.v('ID') + '\n  local _h = ' + c.v('H') + '\n  local _track = (_h:FindFirstChildOfClass("Animator") or _h):LoadAnimation(_anim)\n  _track:Play()\nend\n',
  'animation animer jouer humanoid animator loadanimation track personnage', { inl: false, ex: 'Animator:LoadAnimation(animation):Play()', tip: 'Utilise l’Animator de l’Humanoid s’il existe (méthode recommandée).' });

// ───────────── Interface (GUI) ─────────────
b('r_gui', 'playergui', 'e', 'PlayerGui du joueur local', [], svc('Players') + '.LocalPlayer:WaitForChild("PlayerGui")', 'playergui interface gui joueur local écran', { ex: 'Players.LocalPlayer:WaitForChild("PlayerGui")', tip: L });
b('r_gui', 'text', 's', 'texte de %1 = %2', ['O:v', 'V:v="Bonjour"'], (c) => { const p = c.prefix('O'); return semi(p) + p + '.Text = ' + c.v('V') + '\n'; }, 'text texte label bouton textlabel textbutton textbox afficher', { ex: 'objet.Text = texte' });
b('r_gui', 'visible', 's', '%1 visible : %2', ['O:v', 'V:dd=true|false'], (c) => { const p = c.prefix('O'); return semi(p) + p + '.Visible = ' + c.f('V') + '\n'; }, 'visible afficher cacher masquer gui frame', { ex: 'objet.Visible = true' });
b('r_gui', 'size', 's', 'taille de %1 = %2', ['O:v', 'V:v'], (c) => { const p = c.prefix('O'); return semi(p) + p + '.Size = ' + c.v('V') + '\n'; }, 'size taille gui frame udim2', { ex: 'objet.Size = UDim2' });
b('r_gui', 'pos', 's', 'position de %1 = %2', ['O:v', 'V:v'], (c) => { const p = c.prefix('O'); return semi(p) + p + '.Position = ' + c.v('V') + '\n'; }, 'position gui frame udim2 placer', { ex: 'objet.Position = UDim2' });

// ───────────── Entrées du joueur ─────────────
b('r_input', 'key_down', 'e', 'la touche %1 est enfoncée', ['K:id=E'], svc('UserInputService') + ':IsKeyDown(Enum.KeyCode.$K)', 'iskeydown touche enfoncée clavier appuyée userinputservice', { out: 'Boolean', ex: 'UserInputService:IsKeyDown(Enum.KeyCode.E)', tip: L });
sv('r_input', 'mouse', 'e', 'position de la souris (écran)', [], 'UserInputService', 'GetMouseLocation', 'getmouselocation souris position écran curseur', { tip: L });
b('r_input', 'is_key', 'e', '%1 est la touche %2', ['I:v', 'K:id=E'], (c) => '(' + c.prefix('I') + '.KeyCode == Enum.KeyCode.' + c.f('K') + ')', 'keycode touche input inputobject comparer clavier', { out: 'Boolean', o: 'ATOMIC', ex: '(input.KeyCode == Enum.KeyCode.E)' });
b('r_input', 'is_type', 'e', '%1 est de type %2', ['I:v', 'T:id=MouseButton1'], (c) => '(' + c.prefix('I') + '.UserInputType == Enum.UserInputType.' + c.f('T') + ')', 'userinputtype clic souris touch tactile gamepad input', { out: 'Boolean', o: 'ATOMIC', ex: '(input.UserInputType == Enum.UserInputType.MouseButton1)' });
b('r_input', 'bind', 's', 'lier l’action %1 à la touche %2 (%3) %4', ['A:v="Sauter"', 'K:id=F', 'P:params=actionName, inputState, inputObject', 'DO:s'], (c) =>
  svc('ContextActionService') + ':BindAction(' + c.v('A') + ', function(' + c.f('P') + ')\n' + c.s('DO') + 'end, false, Enum.KeyCode.' + c.f('K') + ')\n',
  'contextactionservice bindaction lier action touche clavier manette', { inl: false, ex: 'ContextActionService:BindAction(nom, function(…) … end, false, Enum.KeyCode.F)', tip: L });
sv('r_input', 'unbind', 's', 'délier l’action %1', ['A:v="Sauter"'], 'ContextActionService', 'UnbindAction', 'contextactionservice unbindaction délier action', { tip: L });

// ───────────── Réseau (Remote / Bindable) ─────────────
b('r_net', 'rep_wait', 'e', 'objet %1 de ReplicatedStorage (attendre)', ['N:v="MonEvenement"'], svc('ReplicatedStorage') + ':WaitForChild($N)', 'replicatedstorage waitforchild remoteevent remotefunction trouver attendre', { ex: 'ReplicatedStorage:WaitForChild(nom)' });
meth('r_net', 'fire_server', 's', 'envoyer au serveur via %1 : %2 %3', ['O:v', 'A:v?', 'B:v?'], 'FireServer', 'remoteevent fireserver envoyer serveur client', { tip: L });
meth('r_net', 'fire_client', 's', 'envoyer au joueur %2 via %1 : %3 %4', ['O:v', 'P:v', 'A:v?', 'B:v?'], 'FireClient', 'remoteevent fireclient envoyer joueur serveur');
meth('r_net', 'fire_all', 's', 'envoyer à tous les joueurs via %1 : %2 %3', ['O:v', 'A:v?', 'B:v?'], 'FireAllClients', 'remoteevent fireallclients envoyer tous joueurs serveur');
evo('r_net', 'on_server', 'quand le serveur reçoit un message de %1 (%2) %3', 'OnServerEvent', 'player, data', 'remoteevent onserverevent recevoir serveur message client joueur');
evo('r_net', 'on_client', 'quand le client reçoit un message de %1 (%2) %3', 'OnClientEvent', 'data', 'remoteevent onclientevent recevoir client message serveur', { tip: L });
meth('r_net', 'invoke_server', 'e', 'demander au serveur via %1 : %2', ['O:v', 'A:v?'], 'InvokeServer', 'remotefunction invokeserver demander serveur réponse', { tip: L });
meth('r_net', 'invoke_client', 'e', 'demander au joueur %2 via %1 : %3', ['O:v', 'P:v', 'A:v?'], 'InvokeClient', 'remotefunction invokeclient demander joueur réponse');
b('r_net', 'on_invoke', 's', 'quand %1 (RemoteFunction) est appelée par un client (%2) %3', ['O:v', 'P:params=player, data', 'DO:s'], (c) => {
  const p = c.prefix('O');
  return semi(p) + p + '.OnServerInvoke = function(' + c.f('P') + ')\n' + c.s('DO') + 'end\n';
}, 'remotefunction onserverinvoke répondre serveur client appelée', { ex: 'remote.OnServerInvoke = function(player, …) … end', tip: 'Utilise « retourner » dans le corps pour renvoyer la réponse.' });
meth('r_net', 'bind_fire', 's', 'déclencher %1 (BindableEvent) : %2 %3', ['O:v', 'A:v?', 'B:v?'], 'Fire', 'bindableevent fire déclencher événement local');
evo('r_net', 'bind_on', 'quand %1 (BindableEvent) est déclenché (%2) %3', 'Event', 'data', 'bindableevent event recevoir événement local');

// ───────────── Données & services en ligne ─────────────
sv('r_data', 'ds', 'e', 'DataStore nommé %1', ['N:v="Joueurs"'], 'DataStoreService', 'GetDataStore', 'datastore datastoreservice sauvegarde données stockage', { tip: 'Serveur uniquement. Les appels peuvent échouer (limites, réseau) : entoure-les de « essayer ».' });
meth('r_data', 'ds_get', 'e', 'lire %2 dans le DataStore %1', ['O:v', 'K:v="clé"'], 'GetAsync', 'getasync lire datastore charger sauvegarde', { tip: 'Retourne nil si la clé n’existe pas encore.' });
meth('r_data', 'ds_set', 's', 'écrire %3 sous %2 dans le DataStore %1', ['O:v', 'K:v="clé"', 'V:v'], 'SetAsync', 'setasync écrire datastore sauvegarder enregistrer');
meth('r_data', 'ds_incr', 'e', 'ajouter %3 à %2 dans le DataStore %1', ['O:v', 'K:v="clé"', 'N:v=1'], 'IncrementAsync', 'incrementasync incrémenter datastore compteur');
meth('r_data', 'ds_remove', 's', 'supprimer %2 du DataStore %1', ['O:v', 'K:v="clé"'], 'RemoveAsync', 'removeasync supprimer effacer datastore');
sv('r_data', 'json_enc', 'e', 'convertir %1 en JSON', ['V:v'], 'HttpService', 'JSONEncode', 'jsonencode json convertir texte table httpservice');
sv('r_data', 'json_dec', 'e', 'convertir le JSON %1 en table', ['V:v'], 'HttpService', 'JSONDecode', 'jsondecode json convertir table texte httpservice');
b('r_data', 'guid', 'e', 'identifiant unique (GUID)', [], svc('HttpService') + ':GenerateGUID(false)', 'generateguid guid uuid identifiant unique httpservice', { ex: 'HttpService:GenerateGUID(false)' });
sv('r_data', 'http_get', 'e', 'télécharger le contenu de %1', ['U:v="https://example.com"'], 'HttpService', 'GetAsync', 'getasync http télécharger requête web httpservice', { tip: 'Serveur uniquement et HttpService doit être activé dans les paramètres du jeu. Peut échouer.' });
sv('r_data', 'http_post', 'e', 'envoyer %2 à %1 (POST)', ['U:v="https://example.com"', 'D:v'], 'HttpService', 'PostAsync', 'postasync http envoyer post requête web httpservice', { tip: 'Serveur uniquement et HttpService doit être activé. Peut échouer.' });
sv('r_data', 'buy_product', 's', 'proposer à %1 d’acheter le produit %2', ['P:v', 'I:v=0'], 'MarketplaceService', 'PromptProductPurchase', 'promptproductpurchase acheter produit developer product robux boutique');
sv('r_data', 'buy_pass', 's', 'proposer à %1 d’acheter le game pass %2', ['P:v', 'I:v=0'], 'MarketplaceService', 'PromptGamePassPurchase', 'promptgamepasspurchase acheter game pass robux boutique');
sv('r_data', 'owns_pass', 'e', '%1 possède le game pass %2', ['U:v', 'I:v=0'], 'MarketplaceService', 'UserOwnsGamePassAsync', 'userownsgamepassasync possède game pass acheté', { out: 'Boolean', tip: 'Le premier argument est un UserId (joueur.UserId).' });
sv('r_data', 'badge_award', 's', 'donner le badge %2 au UserId %1', ['U:v', 'I:v=0'], 'BadgeService', 'AwardBadge', 'awardbadge badge récompense donner badgeservice');
sv('r_data', 'badge_has', 'e', 'le UserId %1 a le badge %2', ['U:v', 'I:v=0'], 'BadgeService', 'UserHasBadgeAsync', 'userhasbadgeasync badge possède badgeservice', { out: 'Boolean' });
b('r_data', 'teleport', 's', 'téléporter %2 vers le lieu %1', ['ID:v=0', 'P:v'], (c) => svc('TeleportService') + ':TeleportAsync(' + c.v('ID') + ', {' + c.v('P') + '})\n', 'teleportasync téléporter lieu place serveur joueur monde', { ex: 'TeleportService:TeleportAsync(placeId, { joueur })', tip: 'Le 2e champ est un seul joueur ; pour plusieurs joueurs, utilise « instruction Lua ».' });
sv('r_data', 'msg_publish', 's', 'publier %2 sur le sujet %1', ['T:v="annonce"', 'M:v="Bonjour"'], 'MessagingService', 'PublishAsync', 'publishasync messagingservice message sujet serveurs diffuser');
b('r_data', 'msg_subscribe', 's', 'quand un message arrive sur le sujet %1 (%2) %3', ['T:v="annonce"', 'P:params=message', 'DO:s'], (c) =>
  svc('MessagingService') + ':SubscribeAsync(' + c.v('T') + ', function(' + c.f('P') + ')\n' + c.s('DO') + 'end)\n', 'subscribeasync messagingservice recevoir message sujet serveurs', { ex: 'MessagingService:SubscribeAsync(sujet, function(message) … end)' });

// ───────────── Tâches (task) ─────────────
b('r_task', 'wait', 's', 'attendre %1 seconde(s) (task.wait)', ['A:v=1'], 'task.wait($A)\n', 'task wait attendre pause délai seconde patienter sleep');
b('r_task', 'spawn', 's', 'exécuter en parallèle (task.spawn) %1', ['DO:s'], 'task.spawn(function()\n$DOend)\n', 'task spawn parallèle thread lancer en même temps asynchrone');
b('r_task', 'defer', 's', 'exécuter à la fin du cycle (task.defer) %1', ['DO:s'], 'task.defer(function()\n$DOend)\n', 'task defer différer fin de cycle plus tard');
b('r_task', 'delay', 's', 'après %1 secondes, exécuter (task.delay) %2', ['T:v=1', 'DO:s'], 'task.delay($T, function()\n$DOend)\n', 'task delay après délai minuteur timer plus tard');
b('r_task', 'delay_keep', 's', 'garder dans %3 : après %1 secondes, exécuter (task.delay) %2', ['T:v=1', 'DO:s', 'N:id=minuteur'], 'local $N = task.delay($T, function()\n$DOend)\n', 'task delay garder variable thread annuler minuteur timer');
b('r_task', 'cancel', 's', 'annuler la tâche %1 (task.cancel)', ['T:v'], 'task.cancel($T)\n', 'task cancel annuler arrêter thread minuteur');
b('r_task', 'every', 's', 'toutes les %1 secondes, répéter %2', ['T:v=1', 'DO:s'], 'while true do\n$DO  task.wait($T)\nend\n', 'boucle toutes les secondes répéter intervalle timer chaque while true task wait', { loop: false, tip: 'Boucle infinie qui attend entre deux tours. À placer dans « exécuter en parallèle » pour ne pas bloquer le reste du script.' });

// ───────────── Luau (syntaxe) ─────────────
b('r_luau', 'continue', 't', 'passer à l’itération suivante (continue)', [], 'continue\n', 'continue continuer suivant passer boucle ignorer itération', { tip: 'Instruction native de Luau (pas besoin de goto). Doit être la dernière du bloc.' });
b('r_luau', 'compound', 's', 'modifier %1 : %2 %3', ['N:path=score', 'OP:dd=+=|-=|*=|/=|//=|%=|^=|..=', 'V:v=1'], '$N $OP $V\n', 'compound assignment += -= *= incrémenter ajouter modifier opérateur raccourci augmenter diminuer', { ex: 'score += 1' });
b('r_luau', 'ifexpr', 'e', 'si %1 alors %2 sinon %3 (expression Luau)', ['C:v', 'A:v=1', 'B:v=2'], '(if $C then $A else $B)', 'if expression ternaire condition choisir valeur si alors sinon', { o: 'ATOMIC', tip: 'Vrai opérateur ternaire de Luau, sans le piège de « a and b or c » quand b vaut false.' });
b('r_luau', 'interp', 'e', 'texte avec valeurs insérées %1', ['T:txt=Bonjour {nom} !'], (c) => '`' + c.f('T').replace(/`/g, '\\`') + '`', 'interpolation texte string insérer variable backtick accolades format', { o: 'ATOMIC', ex: '`Bonjour {nom} !`', tip: 'Écris les valeurs entre accolades : {nom}, {score + 1}… (chaîne interpolée Luau).' });
b('r_luau', 'forgen', 's', 'pour chaque %1 , %2 dans %3 (itération généralisée) %4', ['K:id=k', 'V:id=v', 'T:v', 'DO:s'], 'for $K, $V in $T do\n$DOend\n', 'pour chaque for in itération généralisée table pairs ipairs boucle parcourir', { also: 'tables', ex: 'for k, v in table do … end', tip: 'Luau permet de parcourir une table directement, sans pairs ni ipairs.' });
b('r_luau', 'typed_local', 's', 'créer la variable locale %1 de type %2 = %3', ['N:id=x', 'T:txt=number', 'V:v=0'], 'local $N: $T = $V\n', 'type typé variable annotation number string boolean strict local typage');
b('r_luau', 'typedef', 's', 'définir le type %1 = %2', ['N:id=Point', 'T:txt={ x: number, y: number }'], 'type $N = $T\n', 'type alias définir typage table struct');
b('r_luau', 'typedef_export', 's', 'définir le type exporté %1 = %2', ['N:id=Point', 'T:txt={ x: number, y: number }'], 'export type $N = $T\n', 'export type alias exporter typage modulescript');
b('r_luau', 'cast', 'e', '%1 considéré comme de type %2 (::)', ['V:v', 'T:txt=number'], '($V :: $T)', 'cast type assertion forcer typage ::', { o: 'ATOMIC', ex: '(valeur :: type)' });
b('r_luau', 'strict', 's', 'mode de vérification des types : %1', ['M:dd=strict|nonstrict|nocheck'], '--!$M\n', 'strict nonstrict nocheck mode types vérification typage directive', { ex: '--!strict', tip: 'À placer tout en haut du script.' });
b('r_luau', 'fdef_typed', 's', 'fonction typée %1 ( %2 ) retourne %3 · locale %4 %5', ['N:path=additionner', 'P:txt=a: number, b: number', 'R:txt=number', 'L:loc=1', 'DO:s'], (c) => {
  const n = c.f('N'), r = c.f('R').trim();
  return (c.f('L') === 'TRUE' && !/[.:]/.test(n) ? 'local ' : '') + 'function ' + n + '(' + c.f('P') + ')' + (r ? ': ' + r : '') + '\n' + c.s('DO') + 'end\n';
}, 'fonction typée types paramètres retour annotation typage', { ex: 'local function f(a: number): number … end', tip: 'Laisse « retourne » vide pour ne pas annoter le type de retour.' });

// Compléments Luau pour les catégories communes (absents de Lua standard ou de ses blocs)
b('math', 'clamp', 'e', 'limiter %1 entre %2 et %3', ['A:v=5', 'B:v=0', 'C:v=10'], 'math.clamp($A, $B, $C)', 'clamp limiter borner entre minimum maximum', { no: '5.1 5.2 5.3 5.4 jit' });
b('math', 'sign', 'e', 'signe de %1 (−1, 0 ou 1)', ['A:v=-3'], 'math.sign($A)', 'sign signe positif négatif', { no: '5.1 5.2 5.3 5.4 jit' });
b('math', 'round_l', 'e', 'arrondi (math.round) de %1', ['A:v=2.5'], 'math.round($A)', 'round arrondi arrondir plus proche', { no: '5.1 5.2 5.3 5.4 jit' });
b('math', 'noise', 'e', 'bruit de Perlin en ( %1 , %2 )', ['A:v=0.5', 'B:v=0.5'], 'math.noise($A, $B)', 'noise perlin bruit terrain aléatoire lisse', { no: '5.1 5.2 5.3 5.4 jit' });
b('math', 'bit32', 'e', '%1 %2 bit à bit (bit32) %3', ['A:v=6', 'OP:dd=band|bor|bxor|lshift|rshift|arshift|btest', 'B:v=3'], 'bit32.$OP($A, $B)', 'bit32 binaire band bor bxor lshift rshift décalage', { no: '5.1 5.2 5.3 5.4 jit' });
b('text', 'split', 'e', 'découper %1 selon %2', ['A:v="a,b,c"', 'B:v=","'], 'string.split($A, $B)', 'split découper séparer texte table virgule', { no: '5.1 5.2 5.3 5.4 jit' });
b('tables', 'tfind', 'e', 'position de %2 dans la table %1', ['T:v', 'V:v'], 'table.find($T, $V)', 'table find trouver position chercher élément index', { no: '5.1 5.2 5.3 5.4 jit' });
b('tables', 'tclear', 's', 'vider la table %1', ['T:v'], 'table.clear($T)\n', 'table clear vider effacer', { no: '5.1 5.2 5.3 5.4 jit' });
b('tables', 'tclone', 'e', 'copie de la table %1', ['T:v'], 'table.clone($T)', 'table clone copier dupliquer', { no: '5.1 5.2 5.3 5.4 jit' });
b('tables', 'tfreeze', 's', 'figer la table %1 (lecture seule)', ['T:v'], 'table.freeze($T)\n', 'table freeze figer geler lecture seule constante', { no: '5.1 5.2 5.3 5.4 jit' });
b('tables', 'tcreate', 'e', 'table de %1 éléments valant %2', ['N:v=10', 'V:v=0'], 'table.create($N, $V)', 'table create créer taille préremplir', { no: '5.1 5.2 5.3 5.4 jit' });
b('tables', 'tpack_l', 'e', 'empaqueter %1 %2 %3 dans une table', ['A:v=1', 'B:v?', 'C:v?'], (c) => 'table.pack(' + c.args('A', 'B', 'C') + ')', 'table pack empaqueter arguments', { no: '5.1 5.2 5.3 5.4 jit', ex: 'table.pack(a, b, c)' });
