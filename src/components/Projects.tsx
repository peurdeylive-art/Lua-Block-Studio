import { useState } from 'react';
import type { Project } from '../storage.ts';
import { languages } from '../languages/registry.ts';

interface Props {
  projects: Project[];
  currentId: string;
  currentLanguage: string;
  onOpen(id: string): void;
  onNew(languageId: string): void;
  onRename(id: string, name: string): void;
  onDelete(id: string): void;
  onDuplicate(id: string): void;
  onExport(id: string): void;
  onImport(): void;
  onClose(): void;
}

const fmt = (t: number) => new Date(t).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

export default function Projects(p: Props) {
  const sorted = [...p.projects].sort((a, b) => b.updated - a.updated);
  const [lang, setLang] = useState(p.currentLanguage);
  return (
    <div className="modal-back" onClick={p.onClose}>
      <div className="modal" role="dialog" aria-label="Projets" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Mes projets</h2>
          <div className="row">
            <select className="langsel" value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Langage du nouveau projet">
              {Object.values(languages).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
            <button className="btn" onClick={() => p.onNew(lang)}>Nouveau projet</button>
            <button className="btn" onClick={p.onImport}>Importer…</button>
            <button className="btn ghost" onClick={p.onClose} aria-label="Fermer">Fermer</button>
          </div>
        </div>
        <ul className="plist">
          {sorted.map((pr) => (
            <li key={pr.id} className={pr.id === p.currentId ? 'cur' : ''}>
              <div className="pinfo">
                <input
                  value={pr.name}
                  aria-label="Nom du projet"
                  onChange={(e) => p.onRename(pr.id, e.target.value)}
                />
                <small>{languages[pr.language]?.name ?? pr.language}{languages[pr.language]?.versions.length > 1 ? ` ${pr.version === 'jit' ? '(LuaJIT)' : pr.version}` : ''} · modifié le {fmt(pr.updated)}{pr.manual ? ' · code manuel' : ''}</small>
              </div>
              <div className="row">
                <button className="btn" onClick={() => { p.onOpen(pr.id); p.onClose(); }} disabled={pr.id === p.currentId}>
                  {pr.id === p.currentId ? 'Ouvert' : 'Ouvrir'}
                </button>
                <button className="btn" onClick={() => p.onDuplicate(pr.id)}>Dupliquer</button>
                <button className="btn" onClick={() => p.onExport(pr.id)}>Exporter</button>
                <button className="btn danger" onClick={() => p.onDelete(pr.id)}>Supprimer</button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
