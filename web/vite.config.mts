import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // A política de segurança do conteúdo não aceita recursos embutidos como data:.
  build: { assetsInlineLimit: 0 },
});
