import { useEffect, useRef } from 'react';
import * as monaco from 'monaco-editor';
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import type { Diag } from '../languages/types.ts';

(self as any).MonacoEnvironment = { getWorker: () => new EditorWorker() };

monaco.editor.defineTheme('lbs-night', {
  base: 'vs-dark',
  inherit: true,
  rules: [],
  colors: {
    'editor.background': '#141722',
    'editorGutter.background': '#141722',
    'editor.lineHighlightBackground': '#1b1f31',
    'editorLineNumber.foreground': '#4d5476',
    'editorLineNumber.activeForeground': '#c9cde4',
  },
});

interface Props {
  value: string;
  language: string;
  readOnly: boolean;
  diags: Diag[];
  reveal: { line: number; n: number } | null;
  onChange(v: string): void;
}

export default function CodeEditor({ value, language, readOnly, diags, reveal, onChange }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const ed = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const silent = useRef(false);
  const cb = useRef(onChange);
  cb.current = onChange;

  useEffect(() => {
    const e = monaco.editor.create(host.current!, {
      value, language, theme: 'lbs-night', readOnly,
      automaticLayout: true, minimap: { enabled: false }, fontSize: 13, tabSize: 2,
      fontFamily: '"JetBrains Mono","Cascadia Code","Fira Code",Consolas,monospace',
      scrollBeyondLastLine: false, padding: { top: 10, bottom: 10 }, renderLineHighlight: 'line',
    });
    ed.current = e;
    const sub = e.onDidChangeModelContent(() => { if (!silent.current) cb.current(e.getValue()); });
    return () => { sub.dispose(); e.dispose(); ed.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const e = ed.current;
    if (e && e.getValue() !== value) { silent.current = true; e.setValue(value); silent.current = false; }
  }, [value]);

  useEffect(() => { ed.current?.updateOptions({ readOnly }); }, [readOnly]);

  useEffect(() => {
    const m = ed.current?.getModel();
    if (!m) return;
    monaco.editor.setModelMarkers(m, 'lbs', diags.map((d) => ({
      startLineNumber: d.line, startColumn: d.col, endLineNumber: d.line, endColumn: d.endCol, message: d.msg,
      severity: d.sev === 'error' ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning,
    })));
  }, [diags]);

  useEffect(() => {
    if (!reveal || !ed.current) return;
    ed.current.revealLineInCenter(reveal.line);
    ed.current.setPosition({ lineNumber: reveal.line, column: 1 });
    ed.current.focus();
  }, [reveal]);

  return <div className="editor" ref={host} />;
}
