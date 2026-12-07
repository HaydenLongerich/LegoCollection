import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  platform: 'node',
  target: 'node22',
  outDir: 'dist',
  clean: true,
  sourcemap: true,
  // The shared workspace package ships TypeScript source, so bundle it in.
  noExternal: ['@brickledger/shared'],
  // node:sqlite only exists with the node: prefix, so keep prefixes as written.
  removeNodeProtocol: false,
  define: { __BUILD_MODE__: '"production"' },
});
