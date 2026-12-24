import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/Lua-Block-Studio/',
  server: { port: 5173, open: true },
  build: { chunkSizeWarningLimit: 6000 },
});
