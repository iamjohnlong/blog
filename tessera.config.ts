import { defineConfig } from '@tessera-cms/cli'

// Only typegen's settings: the schema lives in the Tessera project "blog" (edited in the Studio,
// first applied by scripts/import-markdown-to-tessera.mjs).
export default defineConfig({
  typegen: {
    documents: ['src/**/*.{ts,tsx}'],
    out: 'src/lib/tessera.gen.ts',
  },
})
