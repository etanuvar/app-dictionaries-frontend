/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { federation } from '@module-federation/vite';

// Aplikacja działa samodzielnie (index.html) i jednocześnie wystawia komponenty jako mikro-frontend.
export default defineConfig(({ mode }) => ({
  // Ścieżki względne: ten sam build działa pod dowolnym podkatalogiem (/, /dev/aplikacja/ …),
  // a remoteEntry.js ładuje chunki względem własnego adresu – także gdy host jest w innej domenie.
  base: './',
  plugins: [
    react(),
    mode !== 'test' &&
      federation({
        name: 'dictionaries',
        filename: 'remoteEntry.js',
        exposes: {
          './DictionaryManager': './src/mfe/DictionaryManagerMfe.tsx',
          './DictionaryList': './src/mfe/DictionaryListMfe.tsx',
        },
        shared: {
          react: { singleton: true },
          'react-dom': { singleton: true },
        },
      }),
  ].filter(Boolean),
  server: { port: 5173, origin: 'http://localhost:5173' },
  build: { target: 'es2022' },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'cobertura'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/standalone/main.tsx', 'src/**/*.d.ts'],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
}));
