import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import { nitro } from 'nitro/vite'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const config = defineConfig({
  // `@/*` → `./src/*`, from tsconfig.json.
  resolve: { tsconfigPaths: true },
  plugins: [
    devtools(),
    tailwindcss(),
    tanstackStart({
      // Posts and the résumé come from Tessera per request, so a publish shows without a
      // rebuild: only the other pages are prerendered.
      prerender: {
        enabled: true,
        crawlLinks: true,
        filter: ({ path }) => !path.startsWith('/blog') && path !== '/resume',
      },
    }),
    // Server output for the host: `.vercel/output` when built on Vercel, `.output` (Node) locally.
    nitro(),
    viteReact(),
  ],
})

export default config
