import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getLanguage } from './languages/registry.ts';
import BlocklyPane from './components/BlocklyPane.tsx';
import type { PaneApi } from './components/BlocklyPane.tsx';
import CodeEditor from './components/CodeEditor.tsx';
import Projects from './components/Projects.tsx';
import { findEngine } from './engine/registry.ts';
import {
  STARTER, download, exportProject, importProject, loadCurrent, loadProjects, newProject, safeName, saveCurrent, saveProjects, uid,
} from './storage.ts';
import type { Project } from './storage.ts';

type Log = { k: 'info' | 'out' | 'warn' | 'error'; s: string };

function boot() {
  const saved = loadProjects();
  const list = saved.length ? saved : [newProject('Mon premier projet', 'lua', '5.4', STARTER)];
  const cur = loadCurrent();
  return { list, cur: list.find((p) => p.id === cur)?.id ?? list[0].id };
}

export default function App() {
  const init = useRef<ReturnType<typeof boot> | null>(null);
  if (!init.current) init.current = boot();
  const [projects, setProjects] = useState<Project[]>(init.current.list);
  const [curId, setCurId] = useState(init.current.cur);
  const project = projects.find((p) => p.id === curId) ?? projects[0];
  const lang = getLanguage(project.language);

  const [gen, setGen] = useState('');
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState(-1);
  const [grid, setGrid] = useState(true);
  const [tab, setTab] = useState<'code' | 'console'>('code');
  const [sideOpen, setSideOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [logs, setLogs] = useState<Log[]>([]);
  const [toast, setToast] = useState('');
  const [reveal, setReveal] = useState<{ line: number; n: number } | null>(null);
  const pane = useRef<PaneApi>(null);
  const fileIn = useRef<HTMLInputElement>(null);
  const curRef = useRef(curId);
  curRef.current = curId;

  const say = useCallback((m: string) => { setToast(m); window.setTimeout(() => setToast((t) => (t === m ? '' : t)), 2600); }, []);
  const patch = useCallback((id: string, p: Partial<Project>) =>
    setProjects((ps) => ps.map((x) => (x.id === id ? { ...x, ...p, updated: Date.now() } : x))), []);
  const log = (k: Log['k'], s: string) => setLogs((l) => [...l, { k, s }]);

  // Sauvegarde automatique (différée pour ne pas écrire à chaque frappe)
  useEffect(() => {
    const t = window.setTimeout(() => { if (!saveProjects(projects)) say('Sauvegarde impossible : stockage du navigateur plein. Exporte tes projets.'); }, 400);
    return () => window.clearTimeout(t);
  }, [projects, say]);
  useEffect(() => saveCurrent(curId), [curId]);

  const code = project.manual ? project.code : gen;
  const diags = useMemo(() => lang.lint(code, project.version), [lang, code, project.version]);

  const onWorkspace = useCallback((state: any, g: { code: string }) => {
    setGen(g.code);
    setProjects((ps) => ps.map((p) =>
      p.id === curRef.current && JSON.stringify(p.workspace) !== JSON.stringify(state) ? { ...p, workspace: state, updated: Date.now() } : p));
  }, []);

  const saveNow = () => { saveProjects(projects) ? say('Projet enregistré') : say('Enregistrement impossible : stockage plein'); };
  const addProject = (p: Project) => { setProjects((ps) => [...ps, p]); setCurId(p.id); setGen(''); setQuery(''); };
  const newProj = (langId: string = lang.id) => {
    const l = getLanguage(langId);
    addProject(newProject(`Projet ${projects.length + 1}`, l.id, l.id === lang.id ? project.version : l.defaultVersion));
    say(`Nouveau projet ${l.name} créé`);
  };

  const deleteProject = (id: string) => {
    const p = projects.find((x) => x.id === id);
    if (!p || !window.confirm(`Supprimer « ${p.name} » ? Cette action est définitive.`)) return;
    const rest = projects.filter((x) => x.id !== id);
    if (!rest.length) { const n = newProject('Mon premier projet', lang.id, project.version); setProjects([n]); setCurId(n.id); }
    else { setProjects(rest); if (id === curId) setCurId(rest[0].id); }
    say('Projet supprimé');
  };
  const duplicateProject = (id: string) => {
    const p = projects.find((x) => x.id === id);
    if (p) addProject({ ...p, id: uid(), name: p.name + ' (copie)', created: Date.now(), updated: Date.now() });
  };
  const exportJson = (p: Project) => { download(safeName(p.name) + '.lbs.json', exportProject(p), 'application/json'); say('Projet exporté'); };
  const exportLua = (suffix = '.' + lang.ext) => { download(safeName(project.name) + suffix, code); say(`Fichier ${suffix} téléchargé`); };

  const importFile = async (f?: File) => {
    if (!f) return;
    try { addProject(importProject(await f.text())); say('Projet importé'); }
    catch (e) { say((e as Error).message || 'Import impossible'); }
    if (fileIn.current) fileIn.current.value = '';
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(code); say('Code copié'); }
    catch {
      const t = document.createElement('textarea'); t.value = code; document.body.appendChild(t); t.select();
      document.execCommand('copy'); t.remove(); say('Code copié');
    }
  };

  const run = async () => {
    setTab('console'); setSideOpen(true);
    const vlabel = lang.versions.find((v) => v.id === project.version)?.label ?? project.version;
    log('info', `▶ Exécution demandée (${vlabel})`);
    const errs = diags.filter((d) => d.sev === 'error');
    if (errs.length) {
      errs.forEach((d) => log('error', `ligne ${d.line} : ${d.msg}`));
      log('error', 'Exécution annulée : corrige d’abord les erreurs ci-dessus.');
      return;
    }
    const engine = findEngine(lang.id, project.version);
    if (!engine) {
      log('warn', 'Aucun moteur Lua n’est installé : le code n’a PAS été exécuté. La structure du code est correcte (vérification syntaxique de base uniquement).');
      log('info', 'Pour exécuter, ajoute un moteur (WebAssembly ou serveur isolé) : voir README, « Ajouter un moteur Lua ».');
      return;
    }
    try {
      await engine.run(code, project.version, { print: (s) => log('out', s), error: (s) => log('error', s) });
      log('info', '■ Terminé');
    } catch (e) { log('error', String((e as Error)?.message ?? e)); }
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveNow(); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const toggleManual = () => {
    if (project.manual) patch(project.id, { manual: false });
    else patch(project.id, { manual: true, code: gen });
  };
  const nbErr = diags.filter((d) => d.sev === 'error').length;

  return (
    <div className="app">
      <header className="bar">
        <div className="brand" title="Lua Block Studio">
          <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><path d="M22 4a12 12 0 1 0 6 21A10 10 0 0 1 22 4z" fill="#f1e9c8" /></svg>
          <span>Lua Block Studio</span>
        </div>
        <input className="pname" value={project.name} aria-label="Nom du projet"
          onChange={(e) => patch(project.id, { name: e.target.value })} onBlur={(e) => !e.target.value.trim() && patch(project.id, { name: 'Sans titre' })} />
        <button className="btn" onClick={() => setDialog(true)}>Projets</button>
        <span className="sep" />
        <button className="btn" onClick={() => newProj()} title="Nouveau projet">Nouveau</button>
        <button className="btn" onClick={saveNow} title="Enregistrer (Ctrl+S)">Enregistrer</button>
        <button className="btn" onClick={() => pane.current?.undo()} title="Annuler (Ctrl+Z)">Annuler</button>
        <button className="btn" onClick={() => pane.current?.redo()} title="Rétablir (Ctrl+Y)">Rétablir</button>
        <span className="sep" />
        <span className="langtag" title="Langage du projet">{lang.name}</span>
        <label className="ver">
          <span>Version</span>
          <select value={project.version} onChange={(e) => patch(project.id, { version: e.target.value })} aria-label="Version de Lua">
            {lang.versions.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
          </select>
        </label>
        <span className="grow" />
        <button className="btn primary" onClick={run} title="Exécuter le code">▶ Exécuter</button>
        <div className="menu-wrap">
          <button className="btn" onClick={() => setMenu((m) => !m)} aria-haspopup="menu" aria-expanded={menu}>Exporter ▾</button>
          {menu && (
            <>
              <div className="backdrop" onClick={() => setMenu(false)} />
              <div className="menu" role="menu" onClick={() => setMenu(false)}>
                <button role="menuitem" onClick={() => exportLua()}>Fichier .{lang.ext}</button>
                {lang.exports?.map((e) => <button key={e.suffix} role="menuitem" onClick={() => exportLua(e.suffix)}>{e.label}</button>)}
                <button role="menuitem" onClick={() => exportJson(project)}>Projet (.lbs.json)</button>
                <button role="menuitem" onClick={() => fileIn.current?.click()}>Importer un projet…</button>
              </div>
            </>
          )}
        </div>
        <button className="btn code-toggle" onClick={() => setSideOpen((o) => !o)}>{sideOpen ? 'Blocs' : 'Code'}</button>
      </header>

      <main>
        <section className="ws">
          <div className="search">
            <input type="search" value={query} placeholder="Rechercher un bloc : afficher, boucle…" aria-label="Rechercher un bloc"
              onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setQuery('')} />
            {hits >= 0 && <span className="hits">{hits === 0 ? 'aucun' : hits}</span>}
          </div>
          <BlocklyPane key={project.id} ref={pane} lang={lang} version={project.version} initial={project.workspace}
            query={query} grid={grid} onChange={onWorkspace} onResults={setHits} />
          <div className="tools" role="toolbar" aria-label="Espace de travail">
            <button onClick={() => pane.current?.zoomIn()} title="Zoom avant" aria-label="Zoom avant">＋</button>
            <button onClick={() => pane.current?.zoomOut()} title="Zoom arrière" aria-label="Zoom arrière">−</button>
            <button onClick={() => pane.current?.zoomReset()} title="Zoom 100 %" aria-label="Zoom 100 %">1:1</button>
            <button onClick={() => pane.current?.center()} title="Centrer les blocs" aria-label="Centrer les blocs">◎</button>
            <button onClick={() => pane.current?.tidy()} title="Ranger les blocs" aria-label="Ranger les blocs">☰</button>
            <button className={grid ? 'on' : ''} onClick={() => setGrid((g) => !g)} title="Afficher / masquer la grille" aria-pressed={grid} aria-label="Grille">▦</button>
            <button onClick={() => pane.current?.selectAll()} title="Tout sélectionner (Maj + clic pour ajouter un bloc)" aria-label="Tout sélectionner">☑</button>
            <button onClick={() => pane.current?.duplicate()} title="Dupliquer la sélection" aria-label="Dupliquer la sélection">⧉</button>
            <button className="danger" onClick={() => pane.current?.remove()} title="Supprimer la sélection" aria-label="Supprimer la sélection">✕</button>
          </div>
        </section>

        <aside className={'side' + (sideOpen ? ' open' : '')}>
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'code'} className={tab === 'code' ? 'on' : ''} onClick={() => setTab('code')}>
              Code {lang.name}{nbErr ? <b className="badge">{nbErr}</b> : null}
            </button>
            <button role="tab" aria-selected={tab === 'console'} className={tab === 'console' ? 'on' : ''} onClick={() => setTab('console')}>
              Console{logs.length ? <b className="badge soft">{logs.length}</b> : null}
            </button>
          </div>

          <div className="pane" hidden={tab !== 'code'}>
            <div className="actions">
              <button className="btn" onClick={copy}>Copier</button>
              <button className="btn" onClick={() => exportLua()}>Télécharger .{lang.ext}</button>
              <label className="switch" title="Modifier le code à la main (il n’est alors plus relié aux blocs)">
                <input type="checkbox" checked={project.manual} onChange={toggleManual} /> Édition manuelle
              </label>
            </div>
            {project.manual && (
              <div className="banner">
                Le code n’est plus relié aux blocs.
                <button className="link" onClick={toggleManual}>Revenir au code des blocs</button>
              </div>
            )}
            <CodeEditor value={code} language={lang.monaco} readOnly={!project.manual} diags={diags} reveal={reveal}
              onChange={(v) => patch(project.id, { code: v })} />
            <div className="problems" aria-live="polite">
              {diags.length === 0
                ? <p className="ok">{code.trim() ? 'Aucune erreur de structure détectée.' : 'Assemble des blocs : le code apparaît ici.'}</p>
                : <ul>{diags.map((d, i) => (
                  <li key={i}><button onClick={() => setReveal({ line: d.line, n: Date.now() })}>
                    <b>ligne {d.line}</b> {d.msg}</button></li>))}</ul>}
            </div>
          </div>

          <div className="pane console" hidden={tab !== 'console'}>
            <div className="actions"><button className="btn" onClick={() => setLogs([])}>Effacer</button></div>
            <div className="log" role="log">
              {logs.length === 0 && <p className="muted">Clique sur « Exécuter » pour vérifier ton code. Aucune exécution n’est simulée.</p>}
              {logs.map((l, i) => <div key={i} className={'l ' + l.k}>{l.s}</div>)}
            </div>
          </div>
        </aside>
      </main>

      {dialog && (
        <Projects projects={projects} currentId={project.id} currentLanguage={lang.id} onOpen={setCurId} onNew={newProj}
          onRename={(id, name) => patch(id, { name })} onDelete={deleteProject} onDuplicate={duplicateProject}
          onExport={(id) => { const p = projects.find((x) => x.id === id); if (p) exportJson(p); }}
          onImport={() => fileIn.current?.click()} onClose={() => setDialog(false)} />
      )}
      <input ref={fileIn} type="file" accept=".json,application/json" hidden onChange={(e) => importFile(e.target.files?.[0])} />
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
