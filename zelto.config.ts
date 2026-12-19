import { defineConfig } from '@zelto/cli'

// Only typegen's settings: the schema lives in the Zelto project "blog" (edited in the Studio,
// first applied by scripts/import-markdown-to-zelto.mjs).
export default defineConfig({
  typegen: {
    documents: ['src/**/*.{ts,tsx}'],
    out: 'src/lib/zelto.gen.ts',
  },
})
