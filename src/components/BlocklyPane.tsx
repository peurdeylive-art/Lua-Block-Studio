import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as Blockly from 'blockly/core';
import type { Generated, LanguageModule, Spec } from '../languages/types.ts';
import { buildToolbox } from '../core/toolbox.ts';
import { searchSpecs } from '../core/search.ts';

export interface PaneApi {
  undo(): void; redo(): void; center(): void; tidy(): void;
  zoomIn(): void; zoomOut(): void; zoomReset(): void;
  selectAll(): void; duplicate(): void; remove(): void;
}

interface Props {
  lang: LanguageModule;
  version: string;
  initial: any;
  query: string;
  grid: boolean;
  onChange(state: any, g: Generated): void;
  onResults(n: number): void;
}

const shade = (c: string) => Blockly.utils.colour.blend('#000000', c, 0.28) as string;
const bs = (c: string) => ({ colourPrimary: c, colourSecondary: c, colourTertiary: shade(c) });

const THEME = Blockly.Theme.defineTheme('lbsNight', {
  name: 'lbsNight',
  base: Blockly.Themes.Classic,
  blockStyles: {
    logic_blocks: bs('#17B3A3'), math_blocks: bs('#6BCB5B'), text_blocks: bs('#E2589E'), list_blocks: bs('#3D7DE0'),
  },
  componentStyles: {
    workspaceBackgroundColour: '#141722', toolboxBackgroundColour: '#181b27', toolboxForegroundColour: '#e6e8f2',
    flyoutBackgroundColour: '#20243a', flyoutForegroundColour: '#e6e8f2', flyoutOpacity: 0.97,
    scrollbarColour: '#5b6285', scrollbarOpacity: 0.5, insertionMarkerColour: '#ffffff', insertionMarkerOpacity: 0.3,
    markerColour: '#f1e9c8', cursorColour: '#f1e9c8',
  },
  fontStyle: { family: '"Avenir Next","Segoe UI Variable Text","Segoe UI",system-ui,sans-serif', weight: '600', size: 11 },
} as any);

function applyWarnings(ws: Blockly.WorkspaceSvg, bySpec: Map<string, Spec>, lang: LanguageModule, version: string, g: Generated) {
  const label = lang.versions.find((v) => v.id === version)?.label ?? version;
  for (const b of ws.getAllBlocks(false)) {
    if (b.isShadow()) continue;
    const s = bySpec.get(b.type);
    const msgs: string[] = [];
    if (s && !lang.supports(s, version)) msgs.push(`Ce bloc n’est pas disponible en ${label}.`);
    if (g.empty[b.id]) msgs.push(...g.empty[b.id]);
    const txt = msgs.length ? msgs.join('\n') : null;
    if ((b as any).__w !== txt) { (b as any).__w = txt; b.setWarningText(txt); }
  }
}

const BlocklyPane = forwardRef<PaneApi, Props>(function BlocklyPane(props, ref) {
  const host = useRef<HTMLDivElement>(null);
  const wsRef = useRef<Blockly.WorkspaceSvg | null>(null);
  const runRef = useRef<() => void>(() => {});
  const multi = useRef(new Set<string>());
  const latest = useRef(props);
  latest.current = props;
  const first = useRef(true);

  useEffect(() => {
    const { lang, initial } = latest.current;
    lang.register();
    const ws = Blockly.inject(host.current!, {
      toolbox: buildToolbox(lang, latest.current.version) as any,
      renderer: 'zelos',
      theme: THEME,
      grid: { spacing: 28, length: 3, colour: '#2b3047', snap: false },
      zoom: { controls: false, wheel: true, startScale: 0.9, maxScale: 2.2, minScale: 0.3, scaleSpeed: 1.15, pinch: true },
      move: { scrollbars: true, drag: true, wheel: false },
      trashcan: true,
      sounds: false,
    });
    wsRef.current = ws;
    const bySpec = new Map(lang.specs.filter((s) => !s.bt).map((s) => [s.type, s]));
    let alive = true;

    try {
      if (initial?.blocks) Blockly.serialization.workspaces.load(initial, ws);
    } catch (e) { console.error('Projet illisible, espace vide utilisé :', e); }
    ws.clearUndo();

    const run = () => {
      if (!alive) return;
      const { version, onChange } = latest.current;
      const g = lang.generate(ws, version);
      applyWarnings(ws, bySpec, lang, version, g);
      onChange(Blockly.serialization.workspaces.save(ws), g);
    };
    runRef.current = run;

    // Sélection multiple : Maj / Ctrl / ⌘ + clic ajoute un bloc à la sélection
    let additive = false;
    host.current!.addEventListener('pointerdown', (e) => { additive = e.shiftKey || e.ctrlKey || e.metaKey; }, true);
    const paint = () => {
      for (const b of ws.getAllBlocks(false)) b.getSvgRoot()?.classList.toggle('multi', multi.current.size > 1 && multi.current.has(b.id));
    };

    let timer: number | undefined;
    ws.addChangeListener((e: any) => {
      if (e.type === Blockly.Events.SELECTED) {
        if (!additive) multi.current.clear();
        if (e.newElementId) multi.current.add(e.newElementId);
        paint();
        return;
      }
      if (e.isUiEvent) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(run, 120); // régénère le code après chaque déplacement ou modification
    });

    const ro = new ResizeObserver(() => Blockly.svgResize(ws));
    ro.observe(host.current!);

    return () => { alive = false; window.clearTimeout(timer); ro.disconnect(); ws.dispose(); wsRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Boîte à outils : filtrée par version, précédée des résultats de recherche
  useEffect(() => {
    const ws = wsRef.current;
    if (!ws) return;
    const { lang, version, query, onResults } = latest.current;
    const q = query.trim();
    if (!q && first.current) { first.current = false; return; }
    first.current = false;
    const res = q ? searchSpecs(lang, q, version) : null;
    ws.updateToolbox(buildToolbox(lang, version, res) as any);
    onResults(res ? res.length : -1);
    const tb: any = ws.getToolbox();
    if (res) tb?.selectItemByPosition?.(0); else tb?.clearSelection?.();
  }, [props.query, props.version]);

  useEffect(() => { runRef.current(); }, [props.version]);
  useEffect(() => { host.current?.classList.toggle('no-grid', !props.grid); }, [props.grid]);

  useImperativeHandle(ref, () => {
    const W = () => wsRef.current!;
    const selectedId = () => ((Blockly as any).common?.getSelected?.() ?? (Blockly as any).getSelected?.())?.id as string | undefined;
    const ids = () => (multi.current.size ? [...multi.current] : selectedId() ? [selectedId()!] : []);
    return {
      undo: () => W().undo(false),
      redo: () => W().undo(true),
      zoomIn: () => W().zoomCenter(1),
      zoomOut: () => W().zoomCenter(-1),
      zoomReset: () => { W().setScale(1); W().scrollCenter(); },
      tidy: () => W().cleanUp(),
      center: () => {
        const ws = W();
        if (ws.getTopBlocks(false).length) {
          const bb = ws.getBlocksBoundingBox(), m = ws.getMetrics();
          const w = Math.max(1, bb.right - bb.left), h = Math.max(1, bb.bottom - bb.top);
          ws.setScale(Math.min(1.4, Math.max(0.35, 0.85 * Math.min(m.viewWidth / w, m.viewHeight / h))));
        } else ws.setScale(0.9);
        ws.scrollCenter();
      },
      selectAll: () => {
        multi.current = new Set(W().getTopBlocks(false).map((b) => b.id));
        for (const b of W().getAllBlocks(false)) b.getSvgRoot()?.classList.toggle('multi', multi.current.has(b.id) && multi.current.size > 1);
      },
      duplicate: () => {
        const ws = W();
        Blockly.Events.setGroup(true);
        try {
          for (const id of ids()) {
            const b = ws.getBlockById(id);
            if (!b) continue;
            const st: any = Blockly.serialization.blocks.save(b, { addCoordinates: true });
            if (!st) continue;
            st.x = (st.x ?? 0) + 36; st.y = (st.y ?? 0) + 36;
            Blockly.serialization.blocks.append(st, ws);
          }
        } finally { Blockly.Events.setGroup(false); }
      },
      remove: () => {
        const ws = W(), list = ids(), several = list.length > 1;
        Blockly.Events.setGroup(true);
        try { for (const id of list) ws.getBlockById(id)?.dispose(!several); } finally { Blockly.Events.setGroup(false); }
        multi.current.clear();
      },
    };
  }, []);

  return <div className="blockly-host" ref={host} />;
});

export default BlocklyPane;
