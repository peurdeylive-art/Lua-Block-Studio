/// <reference types="vite/client" />
declare module 'blockly/msg/fr';
declare module 'monaco-editor/esm/vs/editor/editor.worker?worker' {
  const W: { new (): Worker };
  export default W;
}
