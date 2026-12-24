import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In dev, the browser talks to Vite (5173) and Vite forwards API calls to the Node server (5000).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:5000',
      '/uploads': 'http://localhost:5000',
    },
  },
});
