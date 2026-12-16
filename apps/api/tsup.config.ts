import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/server.ts'],
  format: ['esm'],
  clean: true,
  outDir: 'build',
  sourcemap: true,
  // The workspace package ships TypeScript source: bundle it, so the build runs without the workspace.
  noExternal: ['@launchpad/shared-types'],
})
