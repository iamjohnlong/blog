import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'
import { tanstackStart } from '@tanstack/solid-start/plugin/vite'
import { nitro } from 'nitro/vite'
import solid from '@solidjs/vite-plugin'
import tailwindcss from '@tailwindcss/vite'

const config = defineConfig({
  // `@/*` → `./src/*`, from tsconfig.json.
  resolve: { tsconfigPaths: true },
  plugins: [
    devtools(),
    tailwindcss(),
    tanstackStart({
      // Each page carries its CSS, so its first paint waits for nothing but the HTML.
      server: { build: { inlineCss: true } },
      // Posts and the résumé come from Zelto per request, so a publish shows without a
      // rebuild: only the other pages are prerendered.
      prerender: {
        enabled: true,
        crawlLinks: true,
        filter: ({ path }) => !path.startsWith('/blog') && path !== '/resume',
      },
    }),
    // Server output for the host: `.vercel/output` when built on Vercel, `.output` (Node) locally.
    nitro(),
    solid({ ssr: true }),
  ],
})

export default config
